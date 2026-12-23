import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

export const names = ['sky', 'garden', 'cinema', 'radio']
const ordinal = n => String(n).padStart(2, '0')
const types = ['now', 'then', 'change', 'source', 'feeling', 'unknown']
export const validText = s => typeof s === 'string' && s && s === s.trim() && !/[\x00-\x1f]/u.test(s)
function fields(row, keys) {
  assert.deepEqual(Object.keys(row).sort(), keys.split(' ').sort(), 'Unexpected field or missing field')
}
export function load(name) {
  assert(['sessions', 'questions', 'key'].includes(name))
  const dir = new URL('../data/', import.meta.url)
  const file = name + '.jsonl'
  const bytes = readFileSync(new URL(file, dir))
  const sums = readFileSync(new URL('SHA256SUMS', dir), 'utf8').trim().split(/\r?\n/)
  const hash = createHash('sha256').update(bytes).digest('hex')
  assert(sums.includes(hash + '  ' + file), file + ' does not match SHA256SUMS')
  return parseLines(bytes.toString('utf8'))
}
export function parseLines(s) {
  return s.trimEnd().split(/\r?\n/).map((line,i) => {
    try { return JSON.parse(line) }
    catch { throw Error('Invalid JSON at line ' + (i + 1)) }
  })
}
export function prepare(sessions = load('sessions'), questions = load('questions')) {
  assert.equal(sessions.length, 100)
  assert.equal(questions.length, 200)
  const requests = new Map()
  for (const world of names) {
    const story = sessions.filter(s => s.world === world)
    assert.equal(story.length, 25)
    const cutoffs = new Map()
    const speakers = new Set()
    let prev = -Infinity
    for (const [i,s] of story.entries()) {
      fields(s, 'id world turns')
      assert.equal(s.id, world + '-s' + ordinal(i + 1))
      assert.equal(s.turns.length, 10)
      for (const [j,t] of s.turns.entries()) {
        fields(t, 'id at from text')
        assert.equal(t.id, s.id + '-t' + ordinal(j + 1))
        assert(validText(t.from) && validText(t.text))
        speakers.add(t.from)
        assert.match(t.at,/^2025-\d\d-\d\dT[0-2]\d:\d\d:\d\d\+08:00$/)
        const time = Date.parse(t.at)
        assert(time > prev && new Date(time + 28800000).toISOString().slice(0,19) === t.at.slice(0,19), t.id + ' invalid or unordered time')
        prev = time
      }
      cutoffs.set(s.turns.at(-1).at, i+1)
    }
    assert.equal(speakers.size, 2)
    assert(story[0].turns[0].at.startsWith('2025-01') && story.at(-1).turns.at(-1).at.startsWith('2025-12'))
    const distinct = new Set()
    for (const q of questions.filter(x => x.world === world)) {
      fields(q, 'id world question asOf')
      assert.match(q.id,/^q-[a-f0-9]{12}$/)
      assert(validText(q.question) && !requests.has(q.id))
      const stop = cutoffs.get(q.asOf)
      assert(stop, 'Cutoff must be at the end of a session')
      distinct.add(q.question + '\0' + q.asOf)
      requests.set(q.id, { ...q, sessions:story.slice(0,stop) })
    }
    assert.equal(distinct.size, 50)
  }
  assert.equal(requests.size, questions.length)
  return requests
}
export function validate(requests = prepare(), gold = load('key')) {
  assert.equal(gold.length,requests.size)
  const keys = new Map()
  const grouped = new Map()
  for (const k of gold) {
    fields(k,'id type answer evidence')
    const req = requests.get(k.id)
    assert(req && !keys.has(k.id) && validText(k.answer) && types.includes(k.type))
    assert(Array.isArray(k.evidence) && new Set(k.evidence).size === k.evidence.length)
    assert.equal(k.type === 'unknown', k.evidence.length === 0, k.id)
    const visible = new Set(req.sessions.flatMap(s=>s.turns.map(t=>t.id)))
    for (const id of k.evidence) assert(visible.has(id), k.id + ' inaccessible evidence ' + id)
    const required = new Set(k.evidence.map(id=>id.split('-t')[0]))
    assert(required.size <= 5 && (k.type !== 'change' || required.size >= 2), k.id)
    keys.set(k.id,{...k,required})
    const group = req.world + '\0' + req.question
    if (!grouped.has(group)) grouped.set(group,[])
    grouped.get(group).push(k.id)
  }
  for (const world of names) {
    const story = gold.filter(k=>requests.get(k.id).world===world)
    assert.equal(story.filter(k=>k.type==='unknown').length,10)
    assert(types.every(type=>story.some(k=>k.type===type)))
  }
  const repeated = [...grouped.values()].filter(ids=>ids.length>1)
  const changes = repeated.filter(ids=>ids.every(id=>keys.get(id).required.size>0)
    && new Set(ids.map(id=>keys.get(id).answer)).size>1)
  assert(changes.length>0)
  return {requests, keys, repeated, changes}
}
