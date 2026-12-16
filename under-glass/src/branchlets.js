import {release} from './storage.js'
import {THREE,vec,up,rng,PI,sin,cos,max,tint,blend,materials as M} from './core.js'
import {Shape} from './shape.js'
import {visitStems} from './shoals.js'
import {packFronds} from './leaf-buffer.js'

// At a few millimetres the feeding sprigs resolve into paired leaflets.
// Read their actual branch rings, including the bow of each twig, after
// assigning incident light. Keep the contact scaffold and its original
// index for the secondary views. Only the near planting needs this pass.
function leaves(s,out,parents,remove){
  const {position,params,pigment}=s.g.attributes
  const end=s.first+s.count
  const packed=position.array instanceof Int16Array
  const fan=pigment.getW(s.first)===M.frond
  const random=rng(78155+s.id*13)
  const colour=i=>[pigment.getX(i),pigment.getY(i),pigment.getZ(i)]
  const center=(i,n)=>{
    const p=vec()
    for(let j=0;j<n;j++){
      p.x+=position.getX(i+j);p.y+=position.getY(i+j);p.z+=position.getZ(i+j)
    }
    if(packed){p.multiplyScalar(1/(n*2048));p.y+=10}
    else p.multiplyScalar(1/n)
    return p
  }
  const weight=i=>params.getW(i)/(packed?32767:1)
  // Rings on the central shoot have the same arc coordinate and
  // deflection weight. A lateral has one weight along its entire length.
  let i=s.first
  while(i<end&&params.getY(i)===params.getW(i))i++
  if(i>=end)return
  out.kind=fan?M.frond:M.moss
  remove.fill(1,i,end)
  let root,elbow,tip,side,bladeIndex,shade,flair
  while(i<end){
    let count=1
    while(i+count<end&&params.getY(i+count)===0)count++
    const lateral=params.getY(i+count)<(packed?20000:.72)
    const rows=lateral?3:2
    if((count!==5&&count!==4)||i+count*rows>end)throw Error('Invalid sprig cross section')
    const a=center(i,count),b=center(i+count,count)
    const f=weight(i)
    const old=colour(i)
    const fresh=blend(old,fan?[201,221,74]:[153,203,32],random(.29,.75))
    const at=(v,out)=>v<=.5?out.lerpVectors(root,elbow,2*v):out.lerpVectors(elbow,tip,2*v-1)
    if(lateral){
      root=a;elbow=b;tip=center(i+2*count,count)
      side=vec().subVectors(tip,a).cross(up).normalize()
      bladeIndex=0
      shade=random(.819,1.072)
      flair=random(-.62,.79)
      const ps=Array.from({length:7},(_,k)=>at(k/6,vec()).addScaledVector(side,.005*sin(PI*k/3)))
      const radius=fan?.012:.0084
      out.hose(ps,t=>radius*(1.28-.93*t),t=>tint(blend(old,fresh,t),shade),5,(v,j,u)=>{
        parents.push(i+count*Math.round(2*v)+Math.round(5*u)%count)
        return [fan?7:0,v,s.id,f]
      })
    }else{
      // Each petiole starts on the bent parent, close to the original
      // support point at its tip.
      const k=.177+.62*bladeIndex/5
      const origin=at(k,vec())
      const strand=vec().subVectors(b,origin)
      const length=strand.length()
      const axis=strand.clone().normalize()
      const roll=random(-1.27,1.29)+flair
      const broad=side.clone().applyAxisAngle(axis,roll)
      broad.addScaledVector(axis,-broad.dot(axis)).normalize()
      const normal=vec().crossVectors(axis,broad).normalize()
      const twist=random(-1.4,1.7)
      const sweep=random(-.217,.232)+.18*flair
      const width=(fan?.0146:.0196)*random(.726,1.219)
      const curl=random(-.138,.219)
      const edge=fan?.68:.56
      const flourish=random(.891,1.35)
      const p=vec(),centerline=vec(),cross=vec(),ridge=vec()
      out.patch(2,6,(u,t,j,row)=>{
        const w=2*u-1,middle=sin(PI*t)
        const span=width*max(.021,middle)**edge*(1.22-.58*t)
        const arc=twist*t
        centerline.copy(origin).addScaledVector(strand,t*flourish)
          .addScaledVector(normal,length*curl*middle)
          .addScaledVector(broad,length*sweep*t*t)
        cross.copy(broad).multiplyScalar(cos(arc)).addScaledVector(normal,sin(arc))
        ridge.crossVectors(axis,cross)
        p.copy(centerline).addScaledVector(cross,w*span)
          .addScaledVector(ridge,span*(.26-.58*w*w))
        parents.push(i+(row<3?0:count)+j)
        const c=tint(blend(old,fresh,.174+.826*t),shade)
        out.point(p,tint(c,.891+.182*middle+.092*w*w),[-3+w,t,s.id,f])
      })
      // Fine paired pinnae splay at the outer nodes of the fan.
      // Keeping each petiole and leaflet on the parent spring keeps
      // the connection closed through a full wake or a camera orbit.
      if(fan&&bladeIndex%2===0||!fan&&bladeIndex===1&&random()<.4){
        const sign=bladeIndex===1?1:-1
        const scale=random(.477,.893)
        out.patch(2,4,(u,t,j,row)=>{
          const w=2*u-1,h=max(.016,sin(PI*t))
          const span=width*.72*Math.sqrt(h)*(1.16-.46*t)
          p.copy(origin).addScaledVector(strand,t*scale)
           .addScaledVector(normal,length*t*(curl+.265*sign))
           .addScaledVector(broad,length*t*(sweep+.294*sign)+w*span)
           .addScaledVector(normal,.33*(1-w*w)*span)
          parents.push(i+(row<3?0:count)+j)
          out.point(p,tint(blend(old,fresh,t),.917+.147*h),[-3+w,t,s.id,f])
        })
      }
      bladeIndex++
    }
    i+=count*rows
  }
}

// Keep only the attributes needed to evaluate actual foot contact.
// The local index combines the high-resolution leaves and central stalk.
// The colour, light and vertex normals can be released after GL upload.
function keepSurface(g,stem,first,shaft,leaf,total,start,faces,packed){
  const surface=new THREE.BufferGeometry()
  const position=new Float32Array(3*(shaft+total)),weights=new Float32Array(shaft+total)
  const p=g.attributes.position,a=g.attributes.params
  const step=packed?1/2048:1
  for(let i=0;i<weights.length;i++){
    const v=i<shaft?i+first:leaf+i-shaft
    position[i*3]=p.getX(v)*step
    position[i*3+1]=p.getY(v)*step+(packed?10:0)
    position[i*3+2]=p.getZ(v)*step
    weights[i]=a.getW(v)/(packed?32767:1)
  }
  const index=g.index.array,ix=[]
  for(let i=start;i<index.length&&index[i]<first+shaft;i++)ix.push(index[i]-first)
  for(const i of faces)ix.push(shaft+i)
  surface.setAttribute('position',new THREE.BufferAttribute(position,3))
  surface.setAttribute('weight',new THREE.BufferAttribute(weights,1))
  surface.setIndex(ix)
  stem.footing=surface
}

export function refineSprigs(group,stems,storage={}){
  for(const b of group.batches){
    if(!b.ids.some(id=>stems[id]?.perch))continue
    const g=b.object.geometry
    const count=g.attributes.position.count
    const out=new Shape(),parents=[],remove=new Uint8Array(count),surfaces=[]
    visitStems(g,s=>{
      const stem=stems[s.id]
      if(!stem?.perch)return
      const base=out.length,q=out.index.length
      leaves(s,out,parents,remove)
      if(out.length===base)return
      const shaft=remove.indexOf(1,s.first)-s.first
      const faces=out.index.slice(q).map(i=>i-base)
      surfaces.push([stem,s.first,shaft,count+base,out.length-base,s.start,faces])
    })
    if(!out.length)continue
    const fine=out.finish()
    const packed=g.attributes.position.array instanceof Int16Array
    if(packed)packFronds(fine,true,false)
    // Only the new leaflet vertices need the parent ring's light. All other
    // attributes remain identical to those of the larger stems.
    for(const [name,a] of Object.entries(g.attributes)){
      const source=fine.getAttribute(name),width=a.itemSize
      const result=new a.array.constructor((count+out.length)*width)
      const n=count*width
      result.set(a.array)
      if(source)result.set(source.array,n)
      else for(let i=0;i<parents.length;i++){
        for(let j=0;j<width;j++)result[n+i*width+j]=a.array[parents[i]*width+j]
      }
      const attribute=new THREE.BufferAttribute(result,width,a.normalized)
      if(storage.release)attribute.onUpload(release)
      g.setAttribute(name,attribute)
    }
    for(const span of surfaces)keepSurface(g,...span,packed)
    const coarse=g.index.array
    let total=out.index.length
    for(let k=0;k<coarse.length;k+=3)if(!remove[coarse[k]])total+=3
    const Type=count+out.length>65535?Uint32Array:Uint16Array
    const index=new Type(total)
    let j=0
    for(let k=0;k<coarse.length;k+=3)if(!remove[coarse[k]]){
      index[j++]=coarse[k];index[j++]=coarse[k+1];index[j++]=coarse[k+2]
    }
    for(const i of out.index)index[j++]=count+i
    b.light??=g.index
    g.setIndex(new THREE.BufferAttribute(index,1))
    if(storage.release)g.index.onUpload(release)
    b.full=g.index
    b.relaxed.expandByScalar(.112)
    b.box.copy(b.relaxed)
    g.boundingSphere.radius+=.112
  }
}
