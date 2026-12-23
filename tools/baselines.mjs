// Deterministic offline controls. This module never imports the answer key.
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {once} from 'node:events'

export function tokens(line) {
  const parts=line.toLowerCase().match(/\p{Script=Han}+|[a-z0-9]+/gu) ?? []
  const out=[]
  for(const part of parts) {
    const chars=Array.from(part)
    if (chars.length<2 || !/\p{Script=Han}/u.test(part)) out.push(part)
    else for(let i=1;i<chars.length;i++) out.push(chars[i-1]+chars[i])
  }
  return out
}
export function rank(req,method) {
  const {sessions,question}=req
  if(method==='recent') return sessions.slice(-5).reverse().map(s=>s.id)
  if(method!=='bm25') throw Error('Choose recent or bm25')
  const k1=1.2, b=0.75
  const words=[...new Set(tokens(question))]
  const df=new Map(words.map(w=>[w,0]))
  const docs=sessions.map(({id,turns},i)=>{
    const freq=new Map()
    let size=0
    for(const t of turns) for(const w of tokens(t.from+'：'+t.text)){
      size++
      if(df.has(w)) freq.set(w,(freq.get(w)??0)+1)
    }
    for(const w of freq.keys()) df.set(w,df.get(w)+1)
    return {id,freq,size,i}
  })
  const N=docs.length
  const avg=docs.reduce((n,d)=>n+d.size,0)/N || 1
  for(const doc of docs) {
    let score=0
    for(const [w,tf] of doc.freq){
      const n=df.get(w)
      const idf=Math.log(1+(N-n+0.5)/(n+0.5))
      score+=idf*tf*(k1+1)/(tf+k1*(1-b+b*doc.size/avg))
    }
    doc.score=score
  }
  return docs.filter(d=>d.score>0).sort((a,b)=>b.score-a.score || b.i-a.i).slice(0,5).map(d=>d.id)
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
    const req=JSON.parse(line)
    const row={id:req.id,ranked:rank(req,process.argv[2])}
    if(!process.stdout.write(JSON.stringify(row)+'\n')) await once(process.stdout,'drain')
  }
}
