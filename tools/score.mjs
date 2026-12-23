import assert from 'node:assert/strict'
import { validate } from './data.mjs'

function rate(items, test) {
  const count = items.filter(test).length
  return {count, total:items.length, fraction:items.length ? count/items.length : null}
}

export function score(rows, {requests,keys,changes}=validate()) {
  const byId=new Map()
  assert.equal(rows.length,requests.size,'One prediction per question is required')
  const classify=rows.some(x=>Object.hasOwn(x,'abstain'))
  for (const row of rows) {
    const {id,ranked,abstain}=row
    assert.deepEqual(Object.keys(row).sort(),classify ? ['abstain','id','ranked'] : ['id','ranked'])
    assert(requests.has(id) && !byId.has(id),'Unknown or duplicate question')
    if (classify) assert.equal(typeof abstain,'boolean','abstain must be present for every row or none')
    assert(Array.isArray(ranked) && new Set(ranked).size===ranked.length,'Expected distinct session IDs')
    const visible=new Set(requests.get(id).sessions.map(s=>s.id))
    assert(ranked.every(s=>visible.has(s)),id+' references future, missing or foreign session')
    const required=keys.get(id).required
    const hits=ranked.slice(0,5).filter(s=>required.has(s)).length
    byId.set(id,{any:hits>0,all:required.size>0 && hits===required.size,abstain})
  }
  const ids=[...byId.keys()]
  const known=ids.filter(id=>keys.get(id).type!=='unknown')
  const unknown=ids.filter(id=>keys.get(id).type==='unknown')
  const metrics=group=>({
    anyAt5:rate(group,id=>byId.get(id).any),
    allAt5:rate(group,id=>byId.get(id).all)
  })
  function lag(id) {
    const r=requests.get(id)
    const sessions=r.sessions.filter(s=>keys.get(id).required.has(s.id))
    return Date.parse(r.asOf)-Math.min(...sessions.flatMap(s=>s.turns.filter(t=>keys.get(id).evidence.includes(t.id))
      .map(t=>Date.parse(t.at))))
  }
  const later=id=>requests.get(id).asOf.slice(0,4)>='2033'
  const byStory=group=>Object.fromEntries([...new Set(group.map(id=>requests.get(id).world))].sort()
    .map(w=>[w,metrics(group.filter(id=>requests.get(id).world===w))]))
  const part=(which)=>{
    const group=known.filter(which)
    const unanswered=unknown.filter(which)
    const dates=changes.filter(ids=>ids.every(which))
    return {retrieval:metrics(group),byStory:byStory(group),
      multipleSessions:metrics(group.filter(id=>keys.get(id).required.size>1)),
      oldEvidence:metrics(group.filter(id=>lag(id)>=365*86400000)),
      change:metrics(group.filter(id=>keys.get(id).type==='change')),
      allDatesAt5:rate(dates,series=>series.every(id=>byId.get(id).all)),
      abstention:classify ? {
        correct:rate(unanswered,id=>byId.get(id).abstain),
        mistaken:rate(group,id=>byId.get(id).abstain)
      } : null
    }
  }
  return {...part(()=>true),development:part(id=>!later(id)),forward:part(later)}
}
