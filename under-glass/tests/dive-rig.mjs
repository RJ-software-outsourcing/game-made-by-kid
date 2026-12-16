// Shared by long-running, renderer-free motion tests. The optional planted
// run uses the same current grid, feeding twigs and contact springs as a dive.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {readStrata} from '../src/strata.js'
import {Habitat} from '../src/habitat.js'
import {Diver} from '../src/diver.js'
import {Gravel} from '../src/gravel.js'
import {Colony} from '../src/colony.js'
import {Currents} from '../src/currents.js'
import {Raft} from '../src/raft.js'
import {buildPlants} from '../src/flora.js'
import {sparseMotion,suitScale} from '../src/space.js'

function makePlants(world){
  const fx={secondary:true,uniforms:{bends:{},sight:{}}}
  const shapes=[]
  // Read the same thinning plan as the browser. Only feeding sprigs need
  // original vertices after assembly. The other plants use contact lobes.
  const {plants}=buildPlants(null,world,fx,(g,stems)=>{
    if(stems[g.attributes.params.getZ(0)]?.perch)shapes.push(g)
  })
  const {scales:rows}=JSON.parse(gunzipSync(readFileSync(new URL('../assets/order.bin',import.meta.url))))
  const scales=new Float64Array(plants.length)
  for(const [id,k] of rows)scales[id]=k
  const sparse=sparseMotion(world,fx,plants,scales)
  sparse.activate()
  return {sparse,perches:{shapes,byID:plants}}
}
export function diveRig(planted=process.argv.includes('--planted')){
  const world=new Habitat()
  const player=new Diver(world,suitScale)
  if(planted)world.currents=new Currents(world)
  const {sparse,perches}=planted?makePlants(world):{}
  if(!process.argv.includes('--coarse-bed')){
    world.strata=readStrata(gunzipSync(readFileSync(new URL('../assets/strata.bin',import.meta.url))))
  }
  const gravel=new Gravel(world)
  const colony=new Colony(world,player,perches,gravel)
  const sprig=planted?new Raft(world):null
  function interact(dt,t){
    const actors=colony.animals
    if(planted)world.currents.tick(dt,t,player,actors)
    gravel.tick(dt,player,actors)
    colony.tick(dt,t,player,gravel)
    if(planted){
      sparse.update(dt,t,player,actors)
      sprig.advance(dt,t,player,actors)
    }
  }
  return {world,player,colony,gravel,interact,plants:sparse}
}
