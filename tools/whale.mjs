// node tools/whale.mjs <trusted whale-memory checkout> < requests.jsonl
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

if (process.argv.length !== 3 || !process.argv[2]) throw Error('Expected one whale-memory checkout path')
const file = resolve(process.argv[2], 'packages/core/lib/search-core.js')
const { rankAll } = await import(pathToFileURL(file).href)
if (typeof rankAll !== 'function') throw Error('Missing Whale rankAll export')

const present = s => typeof s === 'string' && s.trim().length > 0
const ordinal = i => String(i + 1).padStart(2, '0')
function check(ok, reason) {
  if (!ok) throw Error(reason)
}

function timestamp(s) {
  check(present(s) && /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(s), 'invalid timestamp')
  const ms = Date.parse(s)
  const day = s.slice(0, 10)
  check(Number.isFinite(ms) && new Date(day).toISOString().startsWith(day), 'invalid date')
  return ms
}

function retrieve({ id, world, asOf, question, sessions }) {
  check(present(id) && present(world) && present(question), 'missing id, world or question')
  check(Array.isArray(sessions) && sessions.length > 0, 'missing sessions')
  const cutoff = timestamp(asOf)
  const rows = []
  let previous = -Infinity
  for (const [i, session] of sessions.entries()) {
    const episode = world + '-s' + ordinal(i)
    check(session.world === world && session.id === episode && episode.length <= 200, 'wrong world or session order')
    check(Array.isArray(session.turns) && session.turns.length > 0, 'missing turns')
    for (const [j, turn] of session.turns.entries()) {
      const { id, at, from, text } = turn
      check(id === episode + '-t' + ordinal(j) && (!('world' in turn) || turn.world === world), 'wrong turn world or order')
      check(present(from) && present(text), 'missing speaker or text')
      const ms = timestamp(at)
      check(ms > previous && ms <= cutoff, 'out of order or beyond cutoff')
      previous = ms
      // Both speakers are people. Whale excludes assistant-tagged records from scoring.
      rows.push({ id, at, source: world, then: { text: from + '：' + text, state: { episode } } })
    }
  }
  const { groups, ranking } = rankAll(rows, question)
  const ranked = [...new Set(ranking.map(i => groups[i].episode))].slice(0, 5)
  return { id, ranked }
}

let lineNumber = 0
const seen = new Set()
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  lineNumber++
  try {
    const input = JSON.parse(line)
    check(!seen.has(input.id), 'duplicate id')
    const result = retrieve(input)
    seen.add(result.id)
    process.stdout.write(JSON.stringify(result) + '\n')
  } catch (error) {
    const reason = error instanceof SyntaxError ? 'invalid JSON' : error.message
    throw Error('Line ' + lineNumber + ' — ' + reason)
  }
}
