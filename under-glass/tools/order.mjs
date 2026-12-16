// Store the destination order of stems, never vertices or an image.
// This lets a browser write to the final buffers as each plant grows.
import {gzipSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {THREE} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {buildTank} from '../src/landscape.js'
import {grow} from '../src/flora.js'
import {sampleBeds,openCanopy} from '../src/space.js'
import {splitShoots} from '../src/shoals.js'

const world=new Habitat()
const fx={secondary:true,uniforms:{bends:{},sight:{}},plant:new THREE.MeshBasicMaterial()}
const dense=grow(new THREE.Scene(),world,fx)
const sparse=openCanopy(new THREE.Scene(),world,fx,dense)
const scales=sampleBeds(dense.plants,dense.shapes).map(({stem,scale})=>[stem.id,scale])
function plan(growth){
  const groups=[]
  splitShoots(growth.shapes,growth.byID,entries=>{
    const list=[]
    for(const {ordinal,id,count,length,size} of entries)list.push(ordinal,id,count,length,size)
    groups.push(list)
  })
  return groups
}
// Sampling phase of the mesh fingerprint at the first plant vertex.
const material=new THREE.MeshBasicMaterial()
const parts=buildTank(new THREE.Scene(),world,{...fx,solid:material,clear:material,aggregate:material})
const offset=parts.reduce((n,g)=>n+g.attributes.position.count,0)
const layout={version:1,offset,scales,dense:plan(dense),sparse:plan(sparse)}
const packed=gzipSync(JSON.stringify(layout),{level:9})
writeFileSync(process.argv[2]||'assets/order.bin',packed)
console.log(packed.length,'bytes',layout.dense.length,layout.sparse.length,'groups',scales.length,'retained stems')
