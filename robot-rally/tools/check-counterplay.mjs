// Paired, reproducible experiments using the actual 30 Hz battle simulation.
// node robot-rally/tools/check-counterplay.mjs --samples=48 --seed=70191
import assert from 'node:assert/strict'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { ability, cost, cupRound, frames, framePercent, parts, rounds, scoutPlan, slots, weaponRange } from '../js/catalog.js'
import { fightProfile, tacticFit } from '../js/counterplay.js'
import { createMatch, MATCH_RULES, step } from '../js/match.js'

const options=Object.fromEntries(process.argv.slice(2).map(arg=>arg.slice(2).split('=')))
const {samples,seed,rules}=workerData ?? {samples:Number(options.samples ?? 48),seed:Number(options.seed ?? 70191),rules:Number(options.rules ?? MATCH_RULES)}
const purses=[80,100,120,140,160,180,200]
const ids=slots.map(s=>s.id)
const price=(id,tier)=>parts[id][tier]?.price ?? 0
let state=seed
function roll(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
function pick(pool){assert.ok(pool.length,'empty cohort');return pool[Math.floor(roll()*pool.length)]}
const ranks=b=>[0,1,2,3].sort((i,j)=>tacticFit(b,j)-tacticFit(b,i))
const dressed=(kit,chassis,mode)=>({...kit,chassis,mode})
const usualMode = [0,1,1,2,3,3]
const bosses=rounds.map((_,s)=>frames.map((__,v)=>cupRound({draw:1+v*6**s},s,rules)))
const data=new Map(), bins=new Map()
let bouts=0
function trial(a,b,matchSeed){
  const m=createMatch(a,b,matchSeed,rules)
  while(m.winner===null) step(m)
  bouts++
  return m.winner===0 ? 1 : m.winner===2 ? .5 : 0
}
function count(key,score){
  const cell=data.get(key) ?? [0,0,0]
  cell[0]++;cell[1]+=Number(score===1);cell[2]+=Number(score===.5)
  data.set(key,cell)
}
function duel(key,a,b,s){
  count(key,trial(a,b,s));count(key,1-trial(b,a,s))
}
function enumerate(){
  const wanted=new Set([...purses,...rounds.map(r=>r.budget)])
  const b={}
  function fill(i,total){
    if(i===ids.length){
      if(wanted.has(total) && b.weapon>=0) bins.get(total).push({...b})
      return
    }
    const id=ids[i]
    for(let tier=-1;tier<parts[id].length;tier++){
      const spend=total+price(id,tier)
      if(spend>rounds.at(-1).budget)continue
      b[id]=tier;fill(i+1,spend)
    }
  }
  for(const n of wanted)bins.set(n,[])
  fill(0,0)
}
function specialtyPool(chassis,role) {
  const kits=bins.get(120).filter(b=>role===1 ? weaponRange(b.weapon)==='long' : weaponRange(b.weapon)==='close')
  return kits.map(b=>({b,strength:fightProfile(dressed(b,chassis,0))[role]})).sort((a,b)=>b.strength-a.strength)
    .slice(0,Math.max(1,Math.ceil(kits.length*.15))).map(x=>x.b)
}
function specialtyPanel(){
  const bodies=[[0,4],[1,2],[3,5]]
  return bodies.map((pair,role)=>pair.map(chassis=>({chassis,kits:specialtyPool(chassis,role)})))
}
function drawRole(panel,role,index){
  const {chassis,kits}=panel[role][index%2]
  const b=dressed(pick(kits),chassis,0)
  b.mode=ranks(b)[0]
  return b
}
function matrix(){
  const panel=specialtyPanel()
  for(let i=0;i<3;i++)for(let j=i;j<3;j++)for(let n=0;n<samples*12;n++){
    const a=drawRole(panel,i,n%2),b=drawRole(panel,j,Math.floor(n/2)),s=Math.floor(roll()*1e7)
    const left=trial(a,b,s),right=trial(b,a,s)
    for (const [prefix, first, second] of [['', i, j], ['body/', a.chassis, b.chassis]]) {
      count(prefix+first+'/'+second,left)
      count(prefix+first+'/'+second,1-right)
      count(prefix+second+'/'+first,1-left)
      count(prefix+second+'/'+first,right)
    }
  }
}
function mix(){
  const kitPool=bins.get(120).filter(b=>weaponRange(b.weapon)==='close' && price('motor',b.motor)+price('lens',b.lens)>=20 &&
    price('motor',b.motor)+price('lens',b.lens)<=42)
  const fractions=[.1,.3,.5,.7,.9]
  const share=b=>{const power=price('weapon',b.weapon)+price('brain',b.brain);return power/(120-price('motor',b.motor)-price('lens',b.lens))}
  const mixes=fractions.map(f=>kitPool.filter(b=>Math.abs(share(b)-f)<=.08))
  const panel=specialtyPanel()
  for(let c=0;c<6;c++)for(let n=0;n<samples;n++){
    const rivals=[drawRole(panel,0,n),drawRole(panel,1,n)]
    const s=Math.floor(roll()*1e7),mode=usualMode[c],u=roll()
    for(const [j,group] of mixes.entries()){
      const b=dressed(group[Math.floor(u*group.length)],c,mode)
      for(const [k,rival] of rivals.entries())duel(j+'/'+k,b,rival,s)
    }
  }
}
function tactics(){
  for(let c=0;c<6;c++)for(let stage=0;stage<4;stage++)for(const rival of bosses[stage]){
    const eligible=bins.get(rival.budget).filter(b=>scoutPlan(dressed(b,c,0),rival,stage).ready)
    if(!eligible.length)continue
    for(let n=0;n<samples;n++){
      const b=dressed(pick(eligible),c,0),rank=ranks(b),s=Math.floor(roll()*1e7)
      for(let mode=0;mode<4;mode++){
        b.mode=mode
        const won=trial(b,rival.build,s)
        count(c+'/'+mode,won);count('rank/'+rank.indexOf(mode),won)
      }
    }
  }
}
function spending(){
  const panel=specialtyPanel()
  for(let c=0;c<6;c++){
    const cohorts=purses.map(budget=>{
      // Pair the exact same weapon in both groups. A ranged gun's price
      // buys reach as well as damage, which would confound this comparison.
      return parts.weapon.map((_,weapon)=>{
        const kits=bins.get(budget).filter(b=>b.weapon===weapon).map(b=>{
          const fit=ids.reduce((sum,id)=>sum+price(id,b[id])*(framePercent(id,c)-100),0)
          return {b,fit}
        }).sort((x,y)=>y.fit-x.fit)
        const take=Math.max(1,Math.floor(kits.length*.15))
        return [kits.slice(0,take),kits.slice(-take)]
      })
    })
    const mode = usualMode[c]
    const range = [1,2].includes(c) ? 'long' : 'close'
    const weapons = parts.weapon.map((_,i)=>i).filter(w =>
      weaponRange(w) === range && cohorts.every(sets => sets[w][0].length))
    for(let n=0;n<samples*6;n++){
      const rival=drawRole(panel,n%3,Math.floor(n/3)),s=Math.floor(roll()*1e7),u=roll()
      const weapon=weapons[(Math.floor(n/6)+n%6)%weapons.length]
      for(const [index,sets] of cohorts.entries())for(const [fit,group] of sets[weapon].entries()){
        const b=dressed(group[Math.floor(u*group.length)].b,c,mode)
        duel(c+'/'+purses[index]+'/'+fit,b,rival,s)
      }
    }
  }
}
function singleWeakness(){
  for(let c=0;c<6;c++)for(const [v,rival] of bosses[0].entries()){
    let accepted=0
    for(let tries=0;accepted<samples && tries<samples*800;tries++){
      const base=dressed(pick(bins.get(80)),c,Math.floor(roll()*4))
      if (rules >= 20) base.mode = ranks(base)[0]
      if(scoutPlan(base,rival,0).ready)continue
      const offers=new Map()
      for(const id of ids)for(const tier of parts[id].keys()){
        const delta=price(id,tier)-price(id,base[id])
        if(delta<=0 || delta>rival.budget-80 || id==='weapon' && weaponRange(tier)!==weaponRange(base.weapon))continue
        const build={...base,[id]:tier},plan=scoutPlan(build,rival,0)
        const pair=offers.get(delta) ?? [[],[]]
        pair[Number(plan.ready)].push(build);offers.set(delta,pair)
      }
      const pairs=[...offers.values()].filter(p=>p.every(group=>group.length))
      if(!pairs.length)continue
      const [off,on]=pick(pairs).map(pick),s=Math.floor(roll()*1e7)
      assert.equal(cost(off),cost(on))
      const a=trial(off,rival.build,s),b=trial(on,rival.build,s)
      const [gap] = scoutPlan(on,rival,0).leads
      count('off',a);count('on',b)
      count('changedToWin',Number(a!==1 && b===1))
      count('changedFromWin',Number(a===1 && b!==1))
      count('rival/'+v+'/off',a);count('rival/'+v+'/on',b)
      count('stat/'+gap+'/off',a);count('stat/'+gap+'/on',b)
      accepted++
    }
    assert.equal(accepted,samples,'no matched upgrade pairs for '+c+'/'+v)
  }
}
function verify(result) {
  // Use wins only. A draw earns no win. Run on a sizeable independent panel.
  const rate = (suite,key) => {
    const [played,won] = result[suite].rows[key]
    return won/played
  }
  if (result.singleWeakness) {
    const on = rate('singleWeakness','on'), off = rate('singleWeakness','off')
    assert.ok(on >= (rules >= 20 ? .65 : .75) && on-off >= (rules >= 20 ? .30 : .15), 'One correctly targeted purchase should help a new player')
  }
  if (result.tactics) {
    assert.ok(rate('tactics','rank/0')-rate('tactics','rank/3')>=.25,
      'A poor tactic should cost at least 25 percentage points on the premium panel')
  }
  if (result.matrix) for (const counter of ['0/1','1/2','2/0']) {
    const wins=rate('matrix',counter)
    assert.ok(wins>=.55 && wins<=.90, 'A counter should win often and still allow an upset: '+counter)
  }
  if (result.mix) for (const rival of [0,1]) {
    const y=[0,1,2,3,4].map(i=>rate('mix',i+'/'+rival))
    const mean=y.reduce((a,b)=>a+b)/5
    const slope=y.reduce((sum,n,i)=>sum+(i-2)*(n-mean),0)/10
    const errors=y.map((n,i)=>n-(mean+slope*(i-2)))
    assert.ok((rival===0 ? -slope : slope)>.04 && errors.every(e=>Math.abs(e)<.12),
      'An even reallocation should change the odds gradually: '+rival)
  }
}

const suites={singleWeakness,tactics,matrix,mix,spending}
if(!isMainThread){
  enumerate()
  suites[workerData.suite]()
  parentPort.postMessage({bouts,rows:Object.fromEntries(data)})
}else{
  assert.ok(Number.isSafeInteger(samples) && samples>0 && Number.isInteger(seed))
  const names=options.only ? options.only.split(',') : Object.keys(suites)
  const result={rules,samples,seed}
  await Promise.all(names.map(suite=>new Promise((resolve,reject)=>{
    assert.ok(suites[suite],suite)
    const w=new Worker(new URL(import.meta.url),{workerData:{suite,samples,seed,rules}})
    w.on('message',r=>{result[suite]=r}).on('error',reject).on('exit',code=>code?reject(Error('worker '+code)):resolve())
  })))
  if (process.argv.includes('--verify')) {
    assert.ok(samples>=48, 'Use at least 48 samples per fixture when checking release thresholds')
    verify(result)
  }
  console.log(JSON.stringify(result,null,2))
}
