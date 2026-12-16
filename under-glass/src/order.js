import {anchors} from './anchors.js'
import {asset} from './archive.js'
import {fork,sectionOf,owner,joinBeds} from './sections.js'
import {THREE} from './core.js'
import {supports} from './leaf-buffer.js'
import {reshape,sparseMotion,openCanopy} from './space.js'
import {grow,buildPlants,plantMotion} from './flora.js'
import {readMesh,readShoots} from './plant-transfer.js'
import {visitStems} from './shoals.js'
import {guideLeaf} from './clearance.js'

export async function loadOrder(){
  if(!globalThis.DecompressionStream)return null
  const file=await asset('assets/order.bin')
  if(!file.ok)return null
  return new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).json()
}

// The order is an optional allocation hint, with no positions, textures,
// colours or triangles. Build one bank at a time. As each shoot finishes,
// send its generated data to its final place in the spatial partition.
// Keep the original order only for the lighting and visibility signatures.
function plan(rows,base,compact,section){
  const destinations=[],groups=[]
  let count=0,cursor=0,total=0,needed=0,limit=0
  for(const row of rows){
    if(row.length%5||!row.length)throw Error('Invalid batch layout')
    const group={geom:new THREE.BufferGeometry(),ids:new Uint16Array(row.length/5)}
    const whole=!section||section===owner(row)
    let points=0,tri=0,alt=0,original=0
    for(let i=0;i<row.length;i+=5){
      const id=row[i+1],n=row[i+2],t=row[i+3],r=row[i+4]
      const keep=!section||sectionOf(id)===section
      if(keep){
        destinations[row[i]]={id,n,t,r,group,points,tri,alt,original}
        needed+=n;limit++
      }else if(section===2){
        total+=n;cursor++
      }
      group.ids[i/5]=id
      if(keep||whole){points+=n;tri+=t;alt+=r}
      original+=n
    }
    if(original<=0||original>65535||points>original||tri<0||tri>points*12||alt<0||alt>points*12)throw Error('Invalid mesh dimensions')
    group.points=points;group.original=original;group.tri=tri;group.alt=alt
    groups.push(group)
    count+=original
  }
  needed+=total
  limit+=cursor
  const samples=new Float32Array(Math.ceil(count/107)*3)

  function begin(g){
    const {geom,points}=g
    geom.boundingBox=new THREE.Box3()
    geom.setIndex(new THREE.BufferAttribute(new Uint16Array(g.tri),1))
    g.aux=g.alt?new Uint16Array(g.alt):null
    const Pos=compact?Int16Array:Float32Array
    const Normal=compact?Int8Array:Int16Array
    geom.setAttribute('position',new THREE.BufferAttribute(new Pos(3*points),3))
    geom.setAttribute('pigment',new THREE.BufferAttribute(new Uint8Array(4*points),4))
    geom.setAttribute('params',new THREE.BufferAttribute(new Pos(4*points),4))
    geom.setAttribute('normal',new THREE.BufferAttribute(new Normal(3*points),3,true))
    if(compact)geom.userData.samples=new Int32Array(Math.ceil((g.original*3-13)/451))
  }
  // The dense and sparse lots occupy the same order of stems, but have
  // independent vertex addresses. Save the survey samples before rounding
  // and write each run only once, directly into its final batch.
  function accept(s,raw){
    const dest=destinations[cursor++]
    if(!dest||dest.id!==s.id||dest.n!==s.count||dest.t!==s.length||dest.r!==s.size)
      throw Error('A planting recipe changed')
    const {group,points,tri,alt,original}=dest,{geom}=group
    if(!geom.index)begin(group)
    dest.start=total
    const first=s.first,end=s.first+s.count
    for(let i=(3-(base+total)%107+107)%107;i<s.count;i+=107){
      const j=(first+i)*3,k=Math.floor((total+i)/107)*3
      samples[k]=raw[j];samples[k+1]=raw[j+1];samples[k+2]=raw[j+2]
    }
    total+=s.count
    const src=s.g.attributes,out=geom.attributes,delta=original-first
    out.pigment.array.set(src.pigment.array.subarray(4*first,4*end),4*points)
    const {min:lo,max:hi}=geom.boundingBox
    const p=out.position.array,n=out.normal.array,t=out.params.array
    const uv=src.params.array,normal=src.normal.array
    for(let j=3*first,k=3*points;j<end*3;j+=3,k+=3){
      const x=raw[j],y=raw[j+1],z=raw[j+2]
      if(x<lo.x)lo.x=x;if(y<lo.y)lo.y=y;if(z<lo.z)lo.z=z
      if(x>hi.x)hi.x=x;if(y>hi.y)hi.y=y;if(z>hi.z)hi.z=z
      if(compact){
        p[k]=Math.round(x*2048)
        p[k+1]=Math.round((y-10)*2048)
        p[k+2]=Math.round(z*2048)
        n[k]=Math.round(normal[j]*(127/32767))
        n[k+1]=Math.round(normal[j+1]*(127/32767))
        n[k+2]=Math.round(normal[j+2]*(127/32767))
      }
    }
    if(compact){
      for(let j=first*4,k=points*4;j<end*4;j+=4,k+=4){
        t[k]=Math.round(uv[j]*2048)
        t[k+1]=Math.round(uv[j+1]*32767)
        t[k+2]=uv[j+2]
        t[k+3]=Math.round(uv[j+3]*32767)
      }
      const mark=geom.userData.samples
      for(let k=Math.ceil((original*3-13)/451);13+k*451<3*(original+s.count);k++)
        mark[k]=Math.round(raw[13+k*451-delta*3]*1024)
    }else{
      p.set(raw.subarray(first*3,end*3),points*3)
      n.set(normal.subarray(first*3,end*3),points*3)
      t.set(uv.subarray(first*4,end*4),points*4)
    }
    const index=geom.index.array,ix=s.g.index.array
    for(let j=0;j<s.length;j++)index[tri+j]=ix[s.start+j]+delta
    const second=s.g.userData.secondary
    for(let j=0;j<s.size;j++)group.aux[alt+j]=second[s.offset+j]+delta
  }
  // Scatter the two visibility and four colour channels only after
  // the unrounded world-space signature has matched the light bake.
  function attribute(data,w,name,offset){
    for(const {geom,points} of groups)geom.setAttribute(name,
      new THREE.BufferAttribute(new Uint8Array(w*points),w,true))
    for(const {group,points,start,n} of destinations){
      group.geom.attributes[name].array.set(data.subarray((start+offset)*w,(start+offset+n)*w),points*w)
    }
  }
  function scatter(light,offset){
    attribute(light.data,2,'visibility',offset)
    if(light.incident)attribute(light.incident,4,'bounce',offset)
  }
  function finish(planting,packet){
    if(packet){
      if(groups.length!==packet.groups.length||samples.length!==packet.samples.length)throw Error('Stale geometry packet')
      samples.set(packet.samples)
      for(const destination of destinations){
        destination.start=total
        total+=destination.n
        cursor++
      }
      for(let i=0;i<groups.length;i++){
        const group=groups[i],mesh=packet.groups[i]
        group.geom=readMesh(mesh)
        group.aux=mesh.aux
        if(group.geom.attributes.position.count!==group.points||
            group.geom.index.count!==group.tri||(group.aux?.length||0)!==group.alt)
          throw Error('Inconsistent geometry counts')
      }
    }
    if(total!==needed||cursor!==limit)throw Error('Incomplete planting')
    for(const {geom} of groups)if(geom.index)geom.boundingSphere=geom.boundingBox.getBoundingSphere(new THREE.Sphere())
    planting.chart={count,samples,scatter}
    planting.grouped=groups
  }
  return {accept,finish}
}

// Assembly is identical in a module worker and on the main thread.
export function orderedBeds(world,fx,base,recipe,packet=null,worker=false,section=0){
  if(Array.isArray(packet))packet=joinBeds(recipe,packet)
  if(packet&&(packet.offset!==base||packet.compact!==fx.storage.compact))
    throw Error('The planting and tank use different layouts')
  const full=plan(recipe.dense,base,fx.storage.compact,section)
  const open=plan(recipe.sparse,base,fx.storage.compact,section)
  const scales=new Float64Array(32768)
  for(const [id,scale] of recipe.scales)scales[id]=scale
  const roots=new Array(section===2?fork:0),shapes=[]

  const p=new THREE.Vector3()
  function batch(g,stems){
    for(let i=roots.length;i<stems.length;i++){
      const root=stems[i].base
      roots.push(scales[i]?guideLeaf(root.clone(),root):null)
    }
    // Keep the twelve feeding sprigs in their original coordinates for
    // tarsal contacts. Other temporary positions can be reused for the
    // thinned bed immediately after their full-size run has been recorded.
    if(stems[g.attributes.params.getZ(0)]?.perch)shapes.push(g.clone())
    const raw=g.attributes.position.array
    visitStems(g,s=>{
      full.accept(s,raw)
      const scale=scales[s.id]
      if(!scale)return
      if(scale!==1){
        const root=roots[s.id],offset=anchors[s.id]
        for(let j=s.first*3;j<(s.first+s.count)*3;j+=3)
          reshape(p.fromArray(raw,j),root,scale,offset).toArray(raw,j)
      }
      open.accept(s,raw)
    })
  }
  let plants
  if(packet){
    plants=readShoots(packet.stems)
    for(const mesh of packet.perches)shapes.push(readMesh(mesh))
  }else plants=buildPlants(fx.scene,world,fx,batch,section).plants
  const dense=worker?{plants}:plantMotion(world,fx,plants,[])
  const sparse=worker?{}:sparseMotion(world,fx,plants,scales)
  full.finish(dense,packet?.dense)
  open.finish(sparse,packet?.sparse)
  if(!worker)dense.activate()
  return {dense,sparse,feedingSites:{shapes,byID:plants}}
}

export function plantScene(world,fx,solids,recipe,packet=null){
  if(recipe?.version===1&&fx.secondary){
    const base=solids.reduce((n,g)=>n+g.attributes.position.count,0)
    if(packet){
      try{return orderedBeds(world,fx,base,recipe,packet)}
      catch(error){console.warn('Discarding the stale plant buffers.',error)}
    }
    try{return orderedBeds(world,fx,base,recipe)}
    catch(error){console.warn('Rebuilding the planting order.',error)}
  }
  const dense=grow(fx.scene,world,fx)
  const sparse=openCanopy(new THREE.Scene(),world,fx,dense)
  return {dense,sparse,feedingSites:supports(dense)}
}
