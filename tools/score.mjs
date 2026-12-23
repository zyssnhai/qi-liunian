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
  return {
    retrieval:metrics(known),
    byStory:Object.fromEntries([...new Set(known.map(id=>requests.get(id).world))].sort()
      .map(w=>[w,metrics(known.filter(id=>requests.get(id).world===w))])),
    allDatesAt5:rate(changes,group=>group.every(id=>byId.get(id).all)),
    abstention:classify ? {
      correct:rate(unknown,id=>byId.get(id).abstain),
      mistaken:rate(known,id=>byId.get(id).abstain)
    } : null
  }
}
