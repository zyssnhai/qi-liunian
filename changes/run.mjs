import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const lines = text => text.trim().split(/\r?\n/).map(line => JSON.parse(line))
const validDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  new Date(s).toISOString().slice(0, 10) === s
const stories = JSON.parse(read('letters.json'))
const questions = new Map()
const fields = obj => Object.keys(obj).sort().join(',')
for (const {ids, title, letters, question, asOf, other} of stories) {
  assert.equal(ids.length, 2)
  assert(['asOf','question','letter,text'].includes(fields(other)), title)
  if (other.letter !== undefined) {
    assert(Number.isInteger(other.letter) && other.letter >= 1 && other.letter <= letters.length)
    assert.notEqual(other.text, letters[other.letter-1][2])
  }
  for (const [side,id] of ids.entries()) {
    assert(/^r-[a-f0-9]{4}$/.test(id) && !questions.has(id))
    const edit = side ? other : {}
    const day = edit.asOf ?? asOf
    assert(validDay(day))
    const visible = letters.map(([at,from,text], i) => {
      assert(validDay(at) && (!i || at > letters[i-1][0]))
      return {id:i+1, at, from, text:i+1 === edit.letter ? edit.text : text}
    }).filter(x => x.at <= day)
    assert(visible.length && visible.every(x => x.text && x.from))
    questions.set(id, {id, asOf:day, question:edit.question ?? question, letters:visible})
  }
  const [a,b] = ids.map(id => questions.get(id))
  assert(a.question !== b.question || JSON.stringify(a.letters) !== JSON.stringify(b.letters))
}

function validate(row, key = false) {
  assert.equal(fields(row), key ? 'answer,evidence,id,why' : 'answer,evidence,id')
  const {id, answer, evidence} = row
  assert(questions.has(id), 'Unknown question ID')
  assert(['yes','no','unknown'].includes(answer), id+' invalid answer')
  assert(Array.isArray(evidence) && evidence.length === new Set(evidence).size, id+' duplicate or missing references')
  const q = questions.get(id)
  assert(evidence.every(n => q.letters.some(l => n === l.id)), id+' invisible letter')
  if (key) assert(row.why.trim() && evidence.length)
}

function index(rows, key = false) {
  const result = new Map()
  for (const row of rows) {
    validate(row,key)
    assert(!result.has(row.id),'Duplicate question ID')
    result.set(row.id,row)
  }
  assert.equal(result.size, questions.size, 'Missing predictions')
  return result
}

function score(rows, key) {
  const predicted = index(rows)
  const outcomes = new Map()
  for (const [id, expected] of key) {
    const actual = predicted.get(id)
    const decision = actual.answer === expected.answer
    const citations = actual.evidence.length === expected.evidence.length &&
      actual.evidence.every(n => expected.evidence.includes(n))
    outcomes.set(id,{decision,citations,full:decision && citations})
  }
  const count = (ids, field) => ids.filter(id => outcomes.get(id)[field]).length
  function pairs(group) {
    const both = field => group.filter(({ids}) => count(ids,field) === 2).length
    return {total:group.length, bothDecisions:both('decision'), bothFull:both('full')}
  }
  const same = ({ids:[a,b]}) => key.get(a).answer === key.get(b).answer
  const ids = [...key.keys()]
  return {
    questions:{total:ids.length, decisions:count(ids,'decision'), citations:count(ids,'citations'), full:count(ids,'full')},
    pairs:pairs(stories), changed:pairs(stories.filter(p => !same(p))), unchanged:pairs(stories.filter(same)),
    misses:ids.filter(id => !outcomes.get(id).full).map(id => ({id,...outcomes.get(id)}))
  }
}

function check(key) {
  assert.equal(stories.length,11)
  const perfect = [...key.values()].map(({id,answer,evidence}) => ({id,answer,evidence:[...evidence].reverse()}))
  const max = score(perfect,key)
  assert.equal(max.pairs.bothFull,11)
  assert.equal(max.unchanged.total,2)
  assert.equal(questions.get('r-e3a2').letters.length,2)
  assert.equal(questions.get('r-7d20').letters.length,3)
  const change = (id, patch) => perfect.map(r => r.id === id ? {...r,...patch} : r)
  // An unsupported "no" breaks a pair even with correct letter IDs.
  assert.equal(score(change('r-5f88',{answer:'no'}),key).pairs.bothDecisions,10)
  // Discarding the original source but keeping a copy is not independent support.
  const incomplete = score(change('r-392e',{evidence:[2]}),key)
  assert.equal(incomplete.pairs.bothDecisions,11)
  assert.equal(incomplete.pairs.bothFull,10)
  assert.equal(score(change('r-373d',{answer:'unknown'}),key).unchanged.bothFull,1)
  assert.equal(score(change('r-812b',{evidence:[1,2,3]}),key).questions.full,21)
  assert.throws(() => score(change('r-e3a2',{evidence:[3]}),key))
  assert.throws(() => score(change('r-e3a2',{evidence:[1,1]}),key))
  assert.throws(() => score(change('r-e3a2',{answer:false}),key))
  assert.throws(() => score(change('r-e3a2',{id:'missing'}),key))
  assert.throws(() => score(perfect.slice(1),key))
  assert.throws(() => score([...perfect, perfect[0]],key))
  console.log('OK · 22 题 / 11 对 · 9 对改变，2 对保持 · 时间、引文、评分与反例检查通过')
}

const [cmd, arg, ...extra] = process.argv.slice(2)
if (cmd === 'input' && !extra.length) {
  // This branch never opens the answer file.
  if (arg !== undefined) assert(questions.has(arg), 'Unknown question ID')
  for (const id of [...questions.keys()].sort()) {
    if (arg === undefined || id === arg) console.log(JSON.stringify(questions.get(id)))
  }
} else if (!extra.length && (cmd === 'score' || (cmd === 'check' && arg === undefined))) {
  const key = index(lines(read('key.jsonl')),true)
  if (cmd === 'check') check(key)
  else console.log(JSON.stringify(score(lines(readFileSync(arg ?? 0,'utf8')),key),null,2))
} else {
  console.error('node changes/run.mjs check | input [id] | score [predictions.jsonl]')
  process.exitCode = 1
}
