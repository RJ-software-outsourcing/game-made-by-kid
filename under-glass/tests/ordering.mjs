// Run separately from the unit tests, since this builds both complete
// plantings each way. Separate processes keep the memory peaks independent.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {THREE} from '../src/core.js'
import {buildTank,tankGeometry} from '../src/landscape.js'
import {Habitat} from '../src/habitat.js'
import {orderedBeds,plantScene} from '../src/order.js'
import {packBeds,recordShoots,packTank,readMesh} from '../src/plant-transfer.js'
import {catalogue} from '../src/coverage.js'
import {bedMeshes,layout,decodeOcclusion} from '../src/occlusion.js'
import {plantingLight} from '../src/light-sets.js'
import {refineSprigs} from '../src/branchlets.js'
import {owner} from '../src/sections.js'
import {groupShoots} from '../src/shoals.js'

function processScene(kind,compact){
  const useOrder=kind!=='direct'
  const asset=name=>gunzipSync(readFileSync(new URL('../assets/'+name+'.bin',import.meta.url)))
  const source=useOrder?JSON.parse(asset('order')):null
  const mat=()=>new THREE.MeshBasicMaterial()
  const scene=new THREE.Scene()
  const fx={scene,secondary:true,solid:mat(),aggregate:mat(),clear:mat(),plant:mat(),
    storage:{compact,release:false},uniforms:{bends:{},sight:{},stoneVisibility:{},stoneBounce:{},perVertex:{},bakeWeight:{}}}
  let mesh
  if(kind==='worker'||kind==='parallel'){
    const {data,buffers}=packTank(tankGeometry(true))
    mesh=structuredClone(data,{transfer:buffers}).map(readMesh)
    assert.ok(buffers.length&&buffers.every(b=>!b.byteLength))
  }
  const world=new Habitat(),solids=buildTank(scene,world,fx,mesh)
  let packet
  function section(id){
    const growth=orderedBeds(id===1?null:new Habitat(),{secondary:true,storage:{compact}},source.offset,source,null,true,id)
    const {data,buffers}=packBeds(growth,source.offset,compact,id)
    const ready=structuredClone(data,{transfer:buffers})
    assert.ok(buffers.length&&buffers.every(b=>!b.byteLength))
    return ready
  }
  if(kind==='worker')packet=section(0)
  if(kind==='parallel')packet=[section(1),section(2)]
  const first=packet?(kind==='parallel'?packet[owner(source.dense[0])-1]:packet).dense.groups[0].index:null
  const {dense,sparse,feedingSites}=plantScene(world,fx,solids,source,packet)
  if(packet)assert.equal(dense.grouped[0].geom.index.array,first)
  assert.equal(!!dense.chart,useOrder)
  assert.equal(!!sparse.grouped,useOrder)
  const hash=createHash('sha256')
  const accumulate=g=>{
    for(const name of Object.keys(g.attributes).sort()){
      hash.update(name)
      hash.update(g.attributes[name].array)
    }
    hash.update(g.index.array)
  }
  for(const {geometry:g,material} of scene.children){
    if(material===fx.plant)continue
    accumulate(g)
    if(g.userData.secondary)hash.update(g.userData.secondary)
  }
  for(const g of feedingSites.shapes){
    assert.ok(g.boundingSphere?.radius>0)
    hash.update(JSON.stringify([g.boundingBox,g.boundingSphere]))
    accumulate(g)
  }
  for(const p of [dense,sparse])hash.update(recordShoots(p.plants))
  const keys=[dense,sparse].map(p=>{
    const {key,count}=layout([...solids,...p.shapes],bedMeshes(scene),p.chart)
    return [key,count]
  })
  const full=decodeOcclusion(asset('canopy')),thin=decodeOcclusion(asset('open-canopy'))
  const light=plantingLight(fx,solids,dense,sparse,full,thin)
  for(const [p,inside] of [[dense,false],[sparse,true]]){
    light(inside)
    for(const g of solids)accumulate(g)
    const batches=groupShoots(inside?new THREE.Scene():scene,fx.plant,p,fx.storage)
    if(inside)refineSprigs(batches,p.byID,fx.storage)
    for(const b of batches.batches){
      accumulate(b.object.geometry)
      hash.update(b.ids)
      if(b.light)hash.update(b.light.array)
      hash.update(JSON.stringify(b.box))
    }
  }
  const pvs=catalogue(scene,fx,1)
  return {keys,pvs:[pvs.hash,pvs.count],digest:hash.digest('hex'),compact}
}
const kind=process.argv[2]
if(['packed','direct','worker','parallel'].includes(kind)){
  console.log(JSON.stringify(processScene(kind,process.argv[3]==='mobile')))
}else{
  for(const profile of ['mobile','desktop']){
    const run=choice=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),choice,profile],{encoding:'utf8'}))
    const original=run('direct')
    const compiled=run('packed')
    assert.deepEqual(compiled,original)
    console.log('direct vs packed',profile,compiled)
    assert.deepEqual(run('worker'),original)
    console.log('worker transfer matched',profile)
    assert.deepEqual(run('parallel'),original)
    console.log('parallel transfer matched',profile)
  }
}
