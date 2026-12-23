import { prepare, validate, parseLines, names } from './data.mjs'
import { score } from './score.mjs'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
const [cmd, arg, extra] = process.argv.slice(2)
const print=x=>console.log(JSON.stringify(x,null,2))
if (cmd==='check') {
  const {requests,keys,changes,repeated}=validate()
  print({stories:names.length,questions:requests.size,unanswerable:[...keys.values()].filter(x=>!x.required.size).length,
    repeated:repeated.length, repeatedDates:repeated.flat().length, answerableChangeGroups:changes.length})
} else if (cmd==='input' && !extra) {
  // No answer key is read in this mode. Shuffle by opaque question ID.
  const requests=prepare()
  if (arg && !requests.has(arg)) throw Error('Unknown question ID')
  for (const id of [...requests.keys()].sort()) {
    if (arg && id!==arg) continue
    if (!process.stdout.write(JSON.stringify(requests.get(id))+'\n')) await once(process.stdout,'drain')
  }
} else if (cmd==='score' && !extra) {
  print(score(parseLines(readFileSync(arg || 0,'utf8'))))
} else {
  console.error('node tools/run.mjs check | input [id] | score [predictions.jsonl]')
  process.exitCode=1
}
