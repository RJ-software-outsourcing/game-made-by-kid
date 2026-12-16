import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {THREE,vec} from '../src/core.js'
import {layout,chart,decodeOcclusion,assignOcclusion} from '../src/occlusion.js'
import {decodeLighting,decodeGloss} from '../src/transport.js'
import {Shape,pebbleSurface} from '../src/shape.js'

const asset=name=>readFileSync(new URL('../assets/'+name+'.bin',import.meta.url))

test('directional transport and the entire specular atlas decode without aliasing slices',()=>{
  const volume=decodeLighting(gunzipSync(asset('transport')))
  assert.ok(volume.bounces>=5&&volume.samples>=1024)
  assert.equal(volume.volume.image.depth,6*volume.size)
  assert.equal(volume.volume.image.width,1.5*volume.size)
  assert.equal(volume.bed.image.width,480)
  assert.equal(volume.bed.image.height,320)
  const texture=volume.volume.image.data
  assert.equal(texture.length,volume.size**3*36)
  assert.ok(texture.some((x,i)=>i%4===0&&x>50))
  // The roof faces the bright light bank. A transposed slice or an
  // accidentally decoded colour channel in alpha reverses this order.
  const n=texture.length/6
  let above=0,below=0
  for(let i=3;i<n;i+=4){
    above+=texture[2*n+i]**2
    below+=texture[3*n+i]**2
  }
  assert.ok(above>3*below&&below>0)
  const gloss=decodeGloss(asset('gloss'))
  assert.equal(gloss.centres.length,12)
  assert.equal(gloss.map.image.width,2*gloss.map.image.height)
  assert.ok(gloss.samples>=64)
  assert.ok(gloss.centres.every(v=>Number.isFinite(v.length())&&v.length()>0))
})

test('local bounce colours and openness use separate delta predictors and the same chart index',()=>{
  const shape=new Shape()
  shape.oval(vec(2,1,-3),[.5,.6,.3],[120,80,32],11,7)
  const g=shape.finish()
  const pebble=pebbleSurface(3,.8,new THREE.Euler())
  const m=new THREE.InstancedMesh(pebble,new THREE.MeshBasicMaterial(),19)
  const id=layout([g],[m])
  const header=Buffer.alloc(20)
  header.write('LEAF')
  header.writeUInt32LE(id.count,4)
  header.writeUInt32LE(id.key,8)
  header.writeUInt16LE(256,12)
  header.writeUInt16LE(2,14)
  header.writeUInt16LE(512,16)
  header.writeUInt16LE(8,18)
  const sequence=(count,width,seed)=>Buffer.from(Array.from({length:count*width},(_,i)=>((i*17+seed*71)^i>>5)&255))
  const delta=(input,k)=>Buffer.from(input.map((x,i)=>i<k?x:x-input[i-k]))
  const openness=sequence(id.count,2,147),bounce=sequence(id.count,4,249)
  const bytes=Buffer.concat([header,delta(openness,2),delta(bounce,4)])
  assert.throws(()=>decodeOcclusion(bytes.subarray(0,-1)),/Invalid/)
  const cache=decodeOcclusion(bytes)
  assert.equal(cache.paths,512)
  assert.equal(cache.depth,8)
  assert.equal(cache.key,id.key)
  assert.deepEqual(cache.incident,bounce)
  assert.deepEqual(cache.data,openness)
  const uniforms={stoneVisibility:{},stoneBounce:{},perVertex:{}}
  assert.equal(assignOcclusion(cache,[g],[m],uniforms),true)
  assert.equal(uniforms.perVertex.value,1)
  assert.equal(g.attributes.bounce.count,id.surfaces)
  assert.deepEqual(Buffer.from(g.attributes.bounce.array),bounce.subarray(0,id.surfaces*4))
  for(const [sampler,channels,source] of [['stoneVisibility',2,openness],['stoneBounce',4,bounce]]){
    const texels=uniforms[sampler].value.image.data
    const step=chart*channels
    assert.equal(texels.slice(0,step).some(Boolean),false)
    assert.deepEqual(Buffer.from(texels.subarray(step,step*(1+19))),source.subarray(id.surfaces*channels))
  }
  const matrix=new THREE.Matrix4().makeTranslation(1,2,3)
  for(let i=0;i<m.count;i++)m.setMatrixAt(i,matrix)
  assert.notEqual(layout([g],[m]).key,cache.key)
})

test('the shipped lighting matches the ordered vertices and mineral transforms of the live habitat',async()=>{
  const {Habitat}=await import('../src/habitat.js')
  const {grow,crowns}=await import('../src/flora.js')
  const {buildTank}=await import('../src/landscape.js')
  const {bedMeshes}=await import('../src/occlusion.js')
  const scene=new THREE.Scene(),world=new Habitat()
  const fx={scene,secondary:true,uniforms:{bends:{},stoneVisibility:{},stoneBounce:{},perVertex:{},bakeWeight:{}},solid:new THREE.MeshBasicMaterial(),plant:new THREE.MeshBasicMaterial(),aggregate:new THREE.MeshBasicMaterial(),clear:new THREE.MeshBasicMaterial()}
  const parts=buildTank(scene,world,fx),plants=grow(scene,world,fx)
  const cache=decodeOcclusion(gunzipSync(asset('canopy')))
  const {plantingLight}=await import('../src/light-sets.js')
  const {openCanopy,plantings}=await import('../src/space.js')
  const sparse=openCanopy(new THREE.Scene(),world,fx,plants)
  const reduced=decodeOcclusion(gunzipSync(asset('open-canopy')))
  const lightID=layout([...parts,...sparse.shapes],bedMeshes(scene))
  assert.equal(reduced.key,lightID.key)
  assert.equal(reduced.count,lightID.count)
  assert.equal(reduced.count,3948319)
  assert.ok(reduced.samples>=192)
  assert.equal(sparse.plants.length,4680)
  assert.equal(plants.plants.length,26209)

  // Check the actual spring splines, not just the analytic survey.
  // The terminal leaflets grow another 0.218 above each main shaft.
  const plumes=plants.plants.filter(s=>s.spine?.length===33&&s.radius===.159&&s.lobes?.length)
  assert.equal(plumes.length,22)
  for(const [i,s] of plumes.entries()){
    if(i<7){
      const [x,z,y,dx,dz]=crowns[i]
      assert.ok(s.tip.distanceTo(vec(x+dx,y-.218,z+dz))<1e-5,'crown '+i)
    }
    const q=vec()
    for(let j=1;j<s.spine.length;j++)for(let k=0;k<=10;k++){
      q.lerpVectors(s.spine[j-1],s.spine[j],k/10)
      if(q.y>s.base.y+1)assert.ok(world.distance(q)>s.radius,'stalk '+i+' at segment '+j)
    }
  }
  const occupied=plants.plants.filter(s=>s.perch)
  assert.equal(occupied.length,12)
  let total=0
  for(const sprig of sparse.plants){
    const full=plants.byID[sprig.id]
    if(sprig.perch)assert.equal(full,sprig)
    else total+=sprig.len/Math.max(full.len,.001)
  }
  assert.ok(total/sparse.plants.length<.625)
  for(const s of occupied)assert.equal(s,sparse.byID[s.id])
  let inside=false
  fx.selectOpen=value=>{inside=value}
  const switchLight=plantingLight(fx,parts,plants,sparse,cache,reduced)
  const beds=plantings(fx,plants,sparse,switchLight)
  const table=parts[0].attributes.visibility
  const texture=fx.uniforms.bends.value
  for(let j=0;j<4;j++){
    const open=!(j%2)
    beds.choose(open)
    assert.equal(inside,open)
    assert.equal(fx.uniforms.bakeWeight.value,1)
    assert.equal(parts[0].attributes.visibility===table,!open)
    assert.equal(fx.uniforms.bends.value===texture,!open)
    assert.equal(parts[0].hasAttribute('bounce'),!!(open?reduced.incident:cache.incident))
    assert.equal(beds.plants,open?sparse.plants:plants.plants)
  }
  const id=layout([...parts,...plants.shapes],bedMeshes(scene))
  assert.equal(id.key,cache.key)
  assert.equal(id.count,cache.count)
  assert.equal(id.count,id.surfaces+chart*id.stones)
  assert.equal(id.stones,12520)
  assert.equal(id.count,10571713)
  assert.ok(cache.data.length===id.count*2)
  const {stationPass,decodeCoverage,catalogue}=await import('../src/coverage.js')
  const {groupShoots}=await import('../src/shoals.js')
  assert.equal(assignOcclusion(cache,[...parts,...plants.shapes],bedMeshes(scene),{stoneVisibility:{},stoneBounce:{},perVertex:{}}),true)
  if(cache.incident){
    assert.equal(cache.incident.length,id.count*4)
    assert.ok(cache.paths>=4&&cache.depth>=3)
    let sky=0,green=0
    for(let i=0;i<id.count;i+=17){
      green+=cache.incident[4*i+1]
      sky+=cache.incident[4*i+3]
    }
    assert.ok(green>0&&sky>0)
  }
  const foliage=groupShoots(scene,fx.plant,plants,{compact:true,release:false})
  const {reflectedPlants,decodeReturns,directions}=await import('../src/returns.js')
  const {reflectedCamera}=await import('../tools/reflected.mjs')
  const masks=decodeReturns(gunzipSync(asset('returns')))
  assert.equal(masks.views,(1<<directions)-1)
  const trim=reflectedPlants(foliage,fx.plant,plants,masks,false)
  assert.ok(trim?.bytes>0)
  foliage.secondary(true)
  for(let id=0;id<directions;id++){
    let draws=0
    trim.draw({render(){draws++}},scene,reflectedCamera(id),{index:id%4,correction:1},id)
    assert.equal(draws,1)
    const [total,selected]=trim.stats[id]
    assert.ok(selected>0&&selected<total,'reflection '+id)
  }
  foliage.secondary(false)
  const visibility=decodeCoverage(gunzipSync(asset('coverage')))
  const {hash,count,entries}=catalogue(scene,fx,visibility.packetSize)
  assert.equal(visibility.hash,hash)
  assert.equal(visibility.mask.length,count)
  const pass=stationPass(scene,fx,visibility,plants)
  const clear={index:0,correction:1,zoom:1}
  for(const disabled of [{index:-1},{zoom:.5},{full:true},{diver:{foliage:.36}},{correction:.99}]){
    assert.equal(pass.select({...clear,...disabled}),null)
    assert.equal(pass.active,false)
  }
  const pushed={bend:vec(.6,.1,.05)}
  plants.active.add(pushed)
  assert.equal(pass.select(clear),null)
  plants.active.delete(pushed)
  const camera=new THREE.PerspectiveCamera(55,1.5,.03,130)
  camera.position.set(0,10,30)
  camera.updateMatrixWorld()
  for(const s of plants.plants.slice(0,61)){s.bend.set(.5,0,0);plants.active.add(s)}
  pass.select({...clear,diver:{p:vec(2,7,5),scale:.6667,foliage:.29}},camera)
  assert.equal(pass.stats.holes,62)
  assert.ok(pass.active&&pass.stats.selected<pass.stats.total)
  pass.restore()
  plants.active.clear()
  for(const index of [0,1,2,3,2,1,0]){
    const route=pass.select({...clear,index})
    assert.ok(pass.active&&route.selected<route.total&&route.selected>0)
    for(const [mesh,{full}] of route.grains){
      const ids=mesh.geometry.attributes.grainIndex
      for(let k=0;k<mesh.count;k++){
        const j=ids.getY(k)-1
        assert.equal(ids.getX(k),full.geometry.attributes.grainIndex.getX(j))
        assert.equal(ids.getZ(k),full.geometry.attributes.grainIndex.getZ(j))
        assert.equal(mesh.instanceMatrix.array[16*k+12],full.instanceMatrix.array[16*j+12])
        assert.equal(mesh.instanceColor.array[3*k],full.instanceColor.array[3*j])
      }
    }
    pass.restore()
    for(const {mesh,g,index:indices,count,pile} of entries){
      assert.equal(mesh.geometry,g)
      assert.equal(g.index.array,indices)
      if(pile)assert.equal(mesh.count,count)
    }
    assert.equal(pass.active,false)
  }
})

test('small 3D textures preserve the six directions and resample depth in linear light',async()=>{
  const {fitField}=await import('../src/transport.js')
  const h=8,w=12,n=h*w*4
  const data=new Uint8Array(6*n*h)
  for(let face=0;face<6;face++)for(let k=0;k<h;k++){
    const j=(face*h+k)*n
    data.fill(32*face+k*9,j,j+n)
  }
  for(const limit of [16,24,48,256]){
    const volume=new THREE.Data3DTexture(data,w,h,h*6)
    const light={size:h,volume,bed:new THREE.DataTexture(data.subarray(0,16),2,2)}
    fitField(light,limit)
    if(limit>=48){
      assert.equal(volume.image.data,data)
      assert.equal(light.stackDepth,undefined)
      continue
    }
    const z=light.stackDepth
    assert.equal(z,Math.floor(limit/3))
    assert.deepEqual([volume.image.width,volume.image.height,volume.image.depth],[w,2*h,3*z])
    for(let face=0;face<6;face++)for(let k=0;k<z;k++){
      const src=(k+.5)*h/z-.5
      const t=src-Math.floor(src)
      const j=32*face+9*Math.floor(src)
      const value=Math.round(Math.sqrt(j*j*(1-t)+(j+9)**2*t))
      const p=n*((face%2)+2*(Math.floor(face/2)*z+k))
      assert.ok(volume.image.data.subarray(p,p+n).every(v=>v===value))
    }
    assert.notEqual(data.buffer,light.bed.image.data.buffer)
  }
})
