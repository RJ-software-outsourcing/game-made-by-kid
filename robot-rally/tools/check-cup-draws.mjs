// Enumerate every chassis, slot (including stock), weapon and tactic. Each
// legal build draws one of the six published opponents per round. --all runs
// every bout. The quick audit runs a repeatable sample from each plan group.
import assert from 'node:assert/strict'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { slots, parts, frames, modes, ability, cupRound, scoutPlan } from '../js/catalog.js'
import { tacticFit, fitLabel } from '../js/counterplay.js'
import { createMatch, roundSeed, step } from '../js/match.js'

const all = isMainThread ? process.argv.includes('--all') : workerData.all
const stageOption = process.argv.find(arg=>arg.startsWith('--stages='))
const stages = isMainThread ? (stageOption ? stageOption.slice(9).split(',').map(n => Number(n)-1) : [0,1,2,3]) : workerData.stages
if (isMainThread) assert.ok(stages.length && stages.every(s => Number.isInteger(s) && s>=0 && s<4))
const sampleRate = Number(process.env.RALLY_SAMPLE_RATE || 400)
function examine(chassis, mode) {
  const stats = Array.from({length:4}, () => Array.from({length:6}, () =>
    [{legal:0, played:0, won:0}, {legal:0, played:0, won:0}]))
  const opponents = stats.map((_,stage) => frames.map((__,variant) => cupRound({draw:1 + variant * 6 ** stage},stage)))
  const build = {chassis,mode}
  let roll = 17271 + chassis * 18117 + mode * 137
  function visit(i, cost) {
    if (i < slots.length) {
      const id = slots[i].id
      for (let n = -1; n < parts[id].length; n++) {
        const spend = cost + (parts[id][n]?.price ?? 0)
        if (spend > opponents.at(-1)[0].budget) continue
        build[id] = n
        visit(i + 1,spend)
      }
      return
    }
    for (let stage=0;stage<4;stage++) {
      roll = (Math.imul(roll,1664525)+1013904223) >>> 0
      const v = Math.floor(roll / 4294967296 * 6), rival = opponents[stage][v]
      if (!stages.includes(stage) || cost > rival.budget) continue
      const ready = scoutPlan(build,rival,stage).ready && fitLabel(tacticFit(build)) === 'Good fit'
      const group = stats[stage][v][Number(ready)]
      group.legal++
      // Hash a separate sample key so low LCG bits do not exclude
      // particular chassis / style pairs from an entire round.
      const sample = Math.imul(roll ^ (roll >>> 16), 0x21f0aaad) >>> 0
      const rate = ready ? Math.min(sampleRate,8) : sampleRate
      if (!all && sample >= 4294967296 / rate) continue
      // Keep the published rival draw, and distribute the other three cup
      // digits independently so we exercise seeds that a real cup can have.
      const place=6**stage, other=(roll>>>8)%216
      const draw=1+other%place+v*place+Math.floor(other/place)*place*6
      const m=createMatch(build,rival.build,roundSeed(stage,draw))
      while (m.winner===null) step(m)
      group.played++
      group.won+=Number(m.winner===0)
    }
  }
  visit(0,0)
  return stats
}
if (!isMainThread) {
  for(const [chassis,mode] of workerData.jobs) parentPort.postMessage(examine(chassis,mode))
} else {
  for(let stage=0;stage<4;stage++) for(let v=0;v<6;v++){
    const r=cupRound({draw:1+v*6**stage},stage)
    assert.equal(slots.filter(s=>ability(r.build,s.id)>=65).length,r.strong.length)
    assert.equal(slots.filter(s=>ability(r.build,s.id)<=42).length,r.weak.length)
  }
  const jobs=frames.flatMap((_,i)=>modes.map((__,j)=>[i,j]))
  const n=Math.min(8,availableParallelism())
  const result=[]
  await Promise.all(Array.from({length:n},(_,i)=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{all,stages,jobs:jobs.filter((_,j)=>j%n===i)}})
    w.on('message',s=>{result.push(s); if(all)console.log('Finished',result.length,'of',jobs.length,'chassis/style pairs')}).on('error',reject).on('exit',code=>code?reject(Error('Worker '+code)):resolve())
  })))
  const issues=[]
  for(const stage of stages){
    const total=[{legal:0,played:0,won:0},{legal:0,played:0,won:0}]
    const byRival=[]
    for(let v=0;v<6;v++){
      let wins=0,bouts=0
      for(const sample of result) for(let g=0;g<2;g++){
        const cell=sample[stage][v][g]
        for(const key of Object.keys(cell))total[g][key]+=cell[key]
        if(g){wins+=cell.won;bouts+=cell.played}
      }
      byRival.push(Math.round(100*wins/bouts))
    }
    if(byRival.some(rate => rate < 45)) issues.push('Round '+(stage+1)+' has a rival below 45% with all goals and a Good fit style')
    if(total[1].won / total[1].played < .65) issues.push('Round '+(stage+1)+' has prepared wins below 65%')
    if (all) assert.ok(total.every(cell => cell.legal === cell.played))
    console.log('Round',stage+1,JSON.stringify(total),'fully prepared win % by rival',byRival.join('/'))
  }
  assert.deepEqual(issues,[])
}
