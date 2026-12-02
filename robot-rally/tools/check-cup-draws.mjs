// Enumerate every chassis, slot (including stock), weapon and tactic. Each
// legal build draws one of the six published opponents per round. --all runs
// every bout. The quick audit runs a repeatable sample from each plan group.
import assert from 'node:assert/strict'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { slots, parts, frames, modes, ability, cupRound, scoutPlan } from '../js/catalog.js'
import { createMatch, roundSeed, step } from '../js/match.js'

const all = isMainThread ? process.argv.includes('--all') : workerData.all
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
      if (cost > rival.budget) continue
      const group=stats[stage][v][Number(scoutPlan(build,rival,stage).ready)]
      group.legal++
      if (!all && roll % sampleRate !== 0) continue
      const m=createMatch(build,rival.build,roundSeed(stage))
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
    const w=new Worker(new URL(import.meta.url),{workerData:{all,jobs:jobs.filter((_,j)=>j%n===i)}})
    w.on('message',s=>{result.push(s); if(all)console.log('Finished',result.length,'of',jobs.length,'chassis/style pairs')}).on('error',reject).on('exit',code=>code?reject(Error('Worker '+code)):resolve())
  })))
  for(let stage=0;stage<4;stage++){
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
    assert.ok(byRival.every(rate => rate >= 60), 'Every rival must have a practical counter')
    assert.ok(total[1].won / total[1].played >= .70, 'Meeting the plan should usually win')
    if (all) assert.ok(total.every(cell => cell.legal === cell.played))
    console.log('Round',stage+1,JSON.stringify(total),'plan win % by rival',byRival.join('/'))
  }
}
