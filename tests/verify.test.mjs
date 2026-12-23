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
const first=[...requests.values()].find(q=>q.sessions.length>=6 && q.sessions.length<12)
test('文件校验与数量，问答不提前',()=>{
  assert.equal(requests.size,1000)
  assert.equal(data.repeated.length,142)
  assert.equal(data.repeated.flat().length,301)
  assert.equal(data.changes.length,44)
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
  assert.deepEqual(result.retrieval.allAt5,{count:800,total:800,fraction:1})
  assert.equal(result.retrieval.anyAt5.fraction,1)
  assert.equal(result.allDatesAt5.count,44)
  assert.equal(result.abstention.correct.count,200)
  assert.equal(result.abstention.mistaken.count,0)
})
test('空列表不自动算拒答，拒答与误拒分开',()=>{
  const rows=perfect().map(({id})=>({id,ranked:[]}))
  const empty=run(rows)
  assert.equal(empty.retrieval.allAt5.fraction,0)
  assert.equal(empty.retrieval.anyAt5.total,800)
  assert.equal(empty.abstention,null)
  assert.equal(run(rows.map(r=>({...r,abstain:true}))).abstention.mistaken.fraction,1)
  rows[0].abstain=true
  assert.throws(()=>run(rows))
})
test('同题各时点缺一不可',()=>{
  const rows=perfect()
  rows.find(r=>r.id===data.changes[0][0]).ranked=[]
  assert.equal(run(rows).allDatesAt5.count,44-1)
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
  assert.equal(run(rows).retrieval.anyAt5.count,800)
  assert.equal(run(rows).retrieval.allAt5.count,799)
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
  assert.equal(a.abstention.correct.total,200)
})


import {tokens,rank} from '../tools/baselines.mjs'
test('第一年与最初开发集一致',()=>{
  const expected={sessions:'e23745616f2164443423283c280dad4e9a0cbca20f990a8395d17b149faef239',
    questions:'f3b66b8999987733557d73967e99a585c0c1572823f8d99c4dc4f12d3a9bc9a0',
    key:'1bcc0323dc311650f738b80e6b6d5f21ad38a5b81b8855abb96678075e59592b'}
  for (const name of Object.keys(expected)){
    const rows=load(name).filter(r=>(name==='sessions'?r.turns[0].at:requests.get(r.id).asOf).startsWith('2025-'))
    const content=rows.map(x=>JSON.stringify(x)).join('\n')+'\n'
    assert.equal(createHash('sha256').update(content).digest('hex'),expected[name])
  }
})
import {createHash} from 'node:crypto'
test('每题时间截止含最后一句，后一天不可见',()=>{
  const chrono=[...requests.values()].filter(q=>q.world==='sky')
  assert.equal(chrono.find(q=>q.id==='q-0ae29ca71c4f'),undefined)
  assert.equal(requests.get('q-0ae29ca71c4f').sessions.length,11)
  assert.equal(requests.get('q-6421a0217465').sessions.length,16)
  for (const q of chrono) {
    assert(q.sessions.length<251)
    assert.equal(q.sessions.length,q.sessions.at(-1).id.split('-s')[1]*1)
  }
})
test('2033–2034 只按提问时间划分，早年证据仍可见',()=>{
  const result=run(perfect())
  assert.equal(result.forward.retrieval.allAt5.total,136)
  assert.equal(result.forward.abstention.correct.total,48)
  assert.equal(result.development.retrieval.allAt5.total,664)
  assert(result.forward.oldEvidence.allAt5.total>0)
  assert(result.forward.multipleSessions.anyAt5.total>0)
})
test('日期非法、角色遗漏或提问编号篡改时停止',()=>{
  const s=load('sessions')
  s[0].turns[1].from=''
  assert.throws(()=>prepare(s))
  const q=load('questions')
  q[1].question+='。'
  assert.throws(()=>prepare(undefined,q))
})
test('排序控制组对未匹配词返回空，平分时近的在前',()=>{
  assert.deepEqual(tokens('林禾：小纸船，山! DAY05'),['林禾','小纸','纸船','山','day05'])
  const sessions=Array.from({length:9},(_,i)=>({id:String(i),turns:[{from:'岚',text:'榕树和橡树'}]}))
  const q={sessions,question:'榕树'}
  assert.deepEqual(rank(q,'recent'),['8','7','6','5','4'])
  assert.deepEqual(rank(q,'bm25'),['8','7','6','5','4'])
  assert.deepEqual(rank({...q,question:'苹果'},'bm25'),[])
  assert.throws(()=>rank(q,'other'))
})
test('不让后来知情改变最初的拒答依据',()=>{
  const before=keys.get('q-360f752a5bca'),after=keys.get('q-e47601b5d402')
  assert.equal(before.type,'unknown')
  assert.equal(before.required.size,0)
  assert(after.required.has('sky-s20'))
  assert.equal(requests.get(before.id).question,requests.get(after.id).question)
  assert(!requests.get(before.id).sessions.some(s=>s.id==='sky-s20'))
})
