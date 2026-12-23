import {test} from 'node:test'
import assert from 'node:assert/strict'
import {load, prepare, validate, parseLines} from '../tools/data.mjs'
import {score} from '../tools/score.mjs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const data=validate()
const {requests, keys}=data
const perfect=()=>[...keys].map(([id,k])=>({id, ranked:[...k.required], abstain:k.type==='unknown'}))
const run=rows=>score(rows,data)
const first=[...requests.values()].find(q=>q.sessions.length<12)
test('文件校验与数量，问答不提前',()=>{
  assert.equal(requests.size,200)
  assert.equal(data.repeated.length,42)
  assert.equal(data.repeated.flat().length,91)
  assert.equal(data.changes.length,19)
  for(const q of requests.values()){
    assert.deepEqual(Object.keys(q).sort(),['asOf','id','question','sessions','world'])
    assert.equal(q.sessions.at(-1).turns.at(-1).at,q.asOf)
    assert(q.sessions.every(s=>s.world===q.world && s.turns.every(t=>t.at<=q.asOf)))
  }
})
test('导出单题不含标签或答案',()=>{
  const proc=spawnSync(process.execPath,[fileURLToPath(new URL('../tools/run.mjs',import.meta.url)),'input',first.id],{encoding:'utf8'})
  assert.equal(proc.status,0)
  assert.deepEqual(parseLines(proc.stdout),[first])
})
test('拦截倒序、无效日历日和多余信息',()=>{
  for (const at of ['2025-02-30T01:01:00+08:00','2025-01-01T00:00:00+08:00']){
    const s=load('sessions')
    s[0].turns[1].at=at
    assert.throws(()=>prepare(s))
  }
  const q=load('questions')
  q[0].answer='提前泄漏'
  assert.throws(()=>prepare(undefined,q))
})
test('拦截伪造的标准证据',()=>{
  const k=load('key')
  const row=k.find(x=>x.type==='now')
  row.evidence=['another-s01-t01']
  assert.throws(()=>validate(requests,k))
})
test('核对计分上限和分母',()=>{
  const result=run(perfect())
  assert.deepEqual(result.retrieval.allAt5,{count:160,total:160,fraction:1})
  assert.equal(result.retrieval.anyAt5.fraction,1)
  assert.equal(result.allDatesAt5.count,19)
  assert.equal(result.abstention.correct.count,40)
  assert.equal(result.abstention.mistaken.count,0)
})
test('空列表不自动算拒答，拒答与误拒分开',()=>{
  const rows=perfect().map(({id})=>({id,ranked:[]}))
  const empty=run(rows)
  assert.equal(empty.retrieval.allAt5.fraction,0)
  assert.equal(empty.retrieval.anyAt5.total,160)
  assert.equal(empty.abstention,null)
  assert.equal(run(rows.map(r=>({...r,abstain:true}))).abstention.mistaken.fraction,1)
  rows[0].abstain=true
  assert.throws(()=>run(rows))
})
test('同题各时点缺一不可',()=>{
  const rows=perfect()
  rows.find(r=>r.id===data.changes[0][0]).ranked=[]
  assert.equal(run(rows).allDatesAt5.count,18)
})
test('多条证据只返回部分，或把关键证据排到第六',()=>{
  const rows=perfect()
  const r=rows.find(row=>row.ranked.length>=2 && requests.get(row.id).sessions.length>=9)
  const tail=r.ranked.pop()
  for(const s of requests.get(r.id).sessions){
    if(r.ranked.length===5)break
    if(!r.ranked.includes(s.id)&&s.id!==tail)r.ranked.push(s.id)
  }
  r.ranked.push(tail)
  assert.equal(run(rows).retrieval.anyAt5.count,160)
  assert.equal(run(rows).retrieval.allAt5.count,159)
})
test('拦截缺题、重复提交、无效排名',()=>{
  const rows=perfect()
  assert.throws(()=>run(rows.slice(1)))
  assert.throws(()=>run([rows[1],...rows.slice(1)]))
  const r=rows.find(x=>x.ranked.length)
  r.ranked.push(r.ranked[0])
  assert.throws(()=>run(rows))
})
test('拦截跨故事和未来会话，包括第五名以外',()=>{
  for(const sid of ['other-s01',first.world+'-s25']){
    const rows=perfect()
    const r=rows.find(x=>x.id===first.id)
    r.ranked=[...first.sessions.slice(0,5).map(s=>s.id),sid]
    assert.throws(()=>run(rows))
  }
})
test('不把无依据的判断计为答对',()=>{
  const a=run(perfect().map(r=>({...r,abstain:false})))
  assert.equal(a.abstention.correct.count,0)
  assert.equal(a.abstention.correct.total,40)
})
