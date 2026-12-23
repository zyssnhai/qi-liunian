import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'

const root = process.argv[2] || '.'
const load = file => readFileSync(join(root,'data',file+'.jsonl'),'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x))
const sessions = load('sessions'), questions = load('questions')
const key = new Map(load('key').map(x=>[x.id,x]))
const books = Object.entries({garden:'屋顶四季',sky:'望远镜以外',cinema:'银幕以南',radio:'潮声来信'}).map(([world,title])=>{
  const ss = sessions.filter(x=>x.world===world).sort((a,b)=>Date.parse(a.turns[0].at)-Date.parse(b.turns[0].at))
  const turns = ss.flatMap(x=>x.turns)
  const groups = new Map()
  for (const q of questions.filter(x=>x.world===world)) {
    if (!groups.has(q.question)) groups.set(q.question,[])
    groups.get(q.question).push(q)
  }
  const series = [...groups].filter(([,qs])=>qs.length>1).map(([prompt,qs])=>{
    const cuts = qs.map(({id,asOf})=>{
      const end = turns.findIndex(t=>t.at===asOf)
      const {answer,type,evidence} = key.get(id)
      const refs = evidence.map(ref=>turns.findIndex(t=>t.id===ref))
      if(end<0 || refs.some(r=>r<0 || r>end)) throw Error('Check cutoff or evidence for '+id)
      return {end,answer,unknown:type==='unknown',refs}
    }).sort((a,b)=>a.end-b.end)
    if(cuts.some((c,i)=>i && c.end===cuts[i-1].end)) throw Error('Repeated cutoff for '+prompt)
    return {prompt,cuts}
  })
  if(!series.length) throw Error('No pairs for '+world)
  return {title,turns,series}
})

function viewer(books) {
  const $ = id=>document.getElementById(id)
  function add(box,tag,text,cls='') {
    const el=document.createElement(tag)
    el.textContent=text
    el.className=cls
    box.append(el)
    return el
  }
  function button(box,text,action,selected) {
    const b=add(box,'button',text)
    b.onclick=action
    b.setAttribute('aria-pressed',selected)
    return b
  }
  const date=t=>t.at.slice(5,10).replace('-',' / ')
  let w=0,n=0,k=0,visible=false
  function story(i) {
    w=i
    $('worlds').replaceChildren()
    books.forEach(({title},j)=>button($('worlds'),title,()=>story(j),j===i))
    question(0)
  }
  function question(i) {
    const {series}=books[w]
    n=(i+series.length)%series.length
    $('count').textContent='第 '+(n+1)+' 问  /  共 '+series.length+' 问'
    $('prompt').textContent=series[n].prompt
    cut(0)
  }
  function cut(i) {
    k=i
    visible=false
    const {turns,series}=books[w]
    const {cuts}=series[n]
    const {end}=cuts[k]
    $('dates').replaceChildren()
    cuts.forEach(({end},j)=>button($('dates'),date(turns[end]),()=>cut(j),j===k))
    $('until').textContent='截至 '+turns[end].at.slice(0,10).replaceAll('-','.')+'  ·  共 '+(end+1)+' 条'
    const log=$('log')
    log.replaceChildren()
    for(let r=0;r<=end;r++){
      const t=turns[r]
      if(!r || date(t)!==date(turns[r-1])) add(log,'h3',date(t))
      const row=add(log,'div','','row')
      row.id='r'+r
      add(row,'b',t.from,t.from===turns[0].from?'':'second')
      add(row,'span',t.text)
      add(row,'small',t.at.slice(11,16))
    }
    answer()
    log.scrollTop=log.scrollHeight
  }
  function answer(){
    const {turns,series}=books[w]
    const {answer,refs,unknown}=series[n].cuts[k]
    const panel=$('answer')
    panel.replaceChildren()
    panel.hidden=!visible
    $('show').textContent=visible?'收起答案':'揭开此时的答案'
    $('show').setAttribute('aria-expanded',visible)
    refs.forEach(r=>$('r'+r).classList.toggle('marked',visible))
    if(!visible)return
    add(panel,'b',unknown?'此时还不能确定':'此时的参考答案')
    add(panel,'p',answer)
    for(const r of refs){
      const t=turns[r]
      const link=add(panel,'button',date(t)+'  '+t.from+'　'+t.text+'  ↗','quote')
      link.onclick=()=>$('r'+r).scrollIntoView({block:'center'})
    }
  }
  $('back').onclick=()=>question(n-1)
  $('next').onclick=()=>question(n+1)
  $('show').onclick=()=>{visible=!visible;answer()}
  $('first').onclick=()=>{$('log').scrollTop=0}
  $('last').onclick=()=>{$('log').scrollTop=$('log').scrollHeight}
  story(0)
}
const main = '('+viewer.toString()+')('+JSON.stringify(books).replaceAll('<','\\u003c')+')'
new Script(main)
const page = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>栖 · 流年｜同一问，不同日子</title>
<style>
*{box-sizing:border-box}
body{--ink:#204844;--rose:#a14e3d;--line:#dbded1;margin:0 auto;padding:26px clamp(14px,4vw,50px);max-width:1240px;background:linear-gradient(145deg,#f6f5ea,#fffaf2 65%,#edf2ed);min-height:100vh;color:var(--ink);font:16px/1.7 system-ui,sans-serif;overflow-wrap:anywhere}
h1,h2,nav,#answer p{font-family:Georgia,"Songti SC",STSong,SimSun,serif}
h1{margin:0;font-size:clamp(34px,5vw,52px);letter-spacing:.12em}
header,nav,.bar,#dates{display:flex;align-items:center;gap:8px}
header,.bar{justify-content:space-between}
header{position:relative;isolation:isolate}
svg{position:absolute;right:0;top:0;width:min(35%,360px);max-height:100%;z-index:-1}header div{max-width:64%}
nav{margin:22px 0;display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-block:1px solid var(--line)}
footer a{color:inherit}button{color:inherit;font:inherit;border:0;background:none;cursor:pointer;padding:7px 12px;border-radius:7px}
button:hover,.marked{background:#f6e8d9}
:focus-visible{outline:3px solid #bd613d;outline-offset:1px}
nav button{border-radius:0;padding:12px 2px;font-weight:bold;font-size:18px}
nav [aria-pressed=true]{box-shadow:inset 0 -3px var(--rose);color:var(--rose)}
main{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,6fr);gap:22px;align-items:start}
section{border:1px solid var(--line);border-radius:16px;background:#fffdf8;padding:clamp(15px,2.2vw,30px)}
.bar,#dates,header div,footer{font-size:14px;flex-wrap:wrap}
.bar,#dates button,#answer b{color:var(--rose)}
.bar button,#dates button{border:1px solid var(--line);padding:5px 10px}
h2{font-size:clamp(22px,2.4vw,30px);margin:24px 0 30px}
#dates{margin:10px 0 22px}
#dates button{font-variant-numeric:tabular-nums}
#dates [aria-pressed=true]{background:#f6e5d9;border-color:var(--rose)}
#show{background:var(--ink);color:white;width:100%;padding:11px}
#show:hover{background:#37645d}
#answer{margin-top:20px}
#answer p{font-size:20px;margin:5px 0 14px}
.quote{display:block;text-align:left;font-size:14px;border-left:3px solid #b7c8b9;margin:8px 0;border-radius:0}
#log{height:clamp(300px,54vh,670px);overflow:auto;margin-top:16px;border-top:1px solid var(--line);scrollbar-color:#adbbaf transparent}
h3{font:14px Georgia;text-align:center;color:#776556;margin:20px}
.row{display:grid;grid-template-columns:3em 1fr auto;padding:8px 6px;gap:6px;font-size:15px;color:#2f403c;border-radius:7px}
.row b{color:#35695e}.row .second{color:var(--rose)}
small{color:#68746d}
footer{margin:18px 0;color:#5f6f68}
@media(max-width:800px){main{grid-template-columns:1fr;gap:14px}svg{top:0;max-height:60px}nav button{font-size:15px}header div{max-width:100%}svg{max-height:52px}nav{margin:16px 0}h2{margin:16px 0}#dates{margin:8px 0 14px}}
@media(max-width:440px){nav{grid-template-columns:1fr 1fr}.bar button{padding:5px 7px}.row{grid-template-columns:3em 1fr}.row small{display:none}}
</style>
<header><div><h1>栖 · 流年</h1>换一个日子，再答同一个问题。只读截至当天的对话。</div>
<svg viewBox="0 0 360 110" aria-hidden="true">
<circle cx="236" cy="43" r="34" fill="#e8b398"/>
<path fill="#dce5dc" d="M0 92 Q50 87 87 62 T176 66 T280 59 T360 54 V94 Z"/>
<path fill="#a1bfae" d="M46 94 Q120 58 178 79 T300 74 T360 80 V94Z"/>
<path stroke="#bb7d5d" d="M207 98h61m-39 5h28m-38 5h22"/>
<path fill="none" stroke="#3d6057" stroke-width="2" d="M98 31q9-1 15 5q4-9 13-11m11-9q8 0 11 4q4-6 10-7"/>
</svg></header>
<nav id="worlds" aria-label="故事"></nav>
<main><section><div class="bar"><span id="count"></span><div><button id="back">上一问</button> <button id="next">下一问</button></div></div>
<h2 id="prompt" aria-live="polite"></h2>
选择截止日期 <small>2025 年</small>
<div id="dates" role="group" aria-label="截止日期"></div>
<button id="show" aria-controls="answer"></button>
<div id="answer" aria-live="polite"></div></section>
<section><div class="bar"><span id="until" aria-live="polite"></span><div><button id="first">最早</button> <button id="last">最近</button></div></div>
<div id="log" role="region" aria-label="截至所选日期的对话" tabindex="0"></div></section></main>
<footer>四篇虚构故事 · 同题试读　／　揭晓后可点引文回到原话。所有内容都在本页，可离线阅读。<br>数据 · <a href="https://github.com/zyssnhai/qi-liunian">zyssnhai</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>　代码 · MIT</footer>
<!--
${readFileSync(join(root,'LICENSE'),'utf8')}
-->
<script>${main}</script></html>`
writeFileSync(join(root,'demo.html'),page)
