import {eyeAt,nearEye} from './cornea.js'
import {THREE,vec,max,min,sat,mix,smooth,exp} from './core.js'

// Keep a narrow viewing corridor open by moving whole shoots to one side.
// This is a camera aid. The displacement is independent of the physical
// spring, so orbiting a shrimp cannot accidentally frighten its neighbours.
export function sightLines(fx,plants,cells,world){
  if(!fx.uniforms.sight)return ()=>{}
  const data=new Float32Array(4*256*128)
  const texture=new THREE.DataTexture(data,256,128,THREE.RGBAFormat,THREE.FloatType)
  fx.uniforms.sight.value=texture
  texture.needsUpdate=true
  const nearby=new Set(),bins=new Set()
  const origin=vec(),path=vec(),a=vec(),delta=vec(),root=vec(),offset=vec(),prior=vec()
  const head=frameShrimp()
  let frame=0,last=-2
  function update(view,dt){
    const tag=view.mode==='lens'?view.lensId:view.mode==='follow'?-1:view.mode==='helmet'?-3:-2
    const restart=tag!==last||view.camera.position.distanceToSquared(prior)>1.44
    prior.copy(view.camera.position)
    last=tag
    if(tag===-2){
      if(nearby.size){
        data.fill(0);nearby.clear()
        texture.needsUpdate=true
      }
      return
    }
    frame++
    origin.copy(view.camera.position)
    if(tag===-3||tag===-1&&!view.model.visible){
      view.camera.getWorldDirection(path).multiplyScalar(.68)
    }else if(tag===-1)path.subVectors(view.diver.p,origin)
    else path.subVectors(view.subject.p,origin)
    const length=max(.01,path.length())
    path.divideScalar(length)
    const width=tag>=0?view.subject.size*1.13:tag===-1?.947:.376
    const macro=tag>=0&&!!view.subject.q
    if(macro)head.frame(view,origin,path,length)
    bins.clear()
    const samples=Math.ceil(length*1.6)+1
    for(let i=0;i<=samples;i++){
      root.copy(origin).addScaledVector(path,i*length/samples)
      const id=world.key(root.x,root.y,root.z)
      if(bins.has(id))continue
      bins.add(id)
      const list=cells.get(id)
      if(!list)continue
      for(const stem of list){
        stem.frame=frame
        nearby.add(stem)
      }
    }
    const support=tag>=0&&view.subject.mode==='moss'?view.subject.perch?.stem:null
    const ease=restart?1:1-exp(-21*dt)
    for(const s of nearby){
      const k=s.id*4
      // A ridden stem carries the whole leaf and its side branches.
      // Moving only a section would stretch the blade under the feet.
      if(s===support){
        data.fill(0,k,k+4)
        nearby.delete(s)
        continue
      }
      offset.setScalar(0)
      let weight=0
      if(s.frame===frame&&macro&&s.len>.621){
        weight=head.solve(s,offset,data,k,restart)
      }else if(s.frame===frame){
        // Closest pair on two finite segments. A frond's different
        // lobes receive the same translation at a given height.
        root.subVectors(s.base,origin)
        a.addVectors(s.axis,s.bend)
        const aa=max(.001,a.lengthSq()),ab=a.dot(path)
        const x=root.dot(a),y=root.dot(path)
        let u=sat((y*ab-x)/max(.0001,aa-ab*ab))
        const v=sat(y+ab*u,0,length)
        u=sat((v*ab-x)/aa)
        delta.copy(root).addScaledVector(a,u).addScaledVector(path,-v)
        const d=delta.length(),t=v/length
        const radius=.436+width*t*.71+min(1.41,s.radius*1.12+.099)
        if(d<radius){
          const push=(radius-d)*smooth(0,.25,radius-d)
          if(d<.001)delta.set(.5,.2,.36)
          // A carpet of short moss only parts a little. Spreading the
          // offset over enough of the shoot prevents a nearby root from
          // pulling the first pair of leaves into a long, straight line.
          const travel=min(1.87,push,.926*s.len)
          offset.copy(delta).normalize().multiplyScalar(travel)
          weight=min(1/max(.093,u),.926*s.len/max(.001,travel))
        }
      }
      if(weight===0&&Math.abs(data[k])+Math.abs(data[k+1])+Math.abs(data[k+2])<.001){
        nearby.delete(s)
        data.fill(0,k,k+4)
      }else{
        data[k]=mix(data[k],offset.x,ease)
        data[k+1]=mix(data[k+1],offset.y,ease)
        data[k+2]=mix(data[k+2],offset.z,ease)
        const previous=data[k+3]
        data[k+3]=!weight?previous:!previous?weight:mix(previous,weight,ease)
        const slope=data[k+3]**2*(data[k]**2+data[k+1]**2+data[k+2]**2)
        const limit=.926*s.len
        if(slope>limit*limit)data[k+3]*=limit/Math.sqrt(slope)
      }
    }
    texture.needsUpdate=true
  }
  // Only the top of a shoot can move freely. When the viewing angle
  // is still being chosen, leave a clear path past thick rooted stems
  // near the eye. Use the same spatial bins as physical leaf contacts.
  const toCamera=vec(),q=vec()
  update.obscured=(camera,cornea,size,tail=false)=>{
    const list=cells.get(world.key(cornea.x,cornea.y,cornea.z))
    if(!list)return 0
    toCamera.subVectors(camera,cornea)
    const length=max(.01,toCamera.length())
    toCamera.divideScalar(length)
    let loss=0
    for(const s of list){
      if(s.radius<(tail?.037:.053)||s.base.distanceToSquared(cornea)>(tail?15.21:10.24))continue
      if(tail?s.len<.51:!s.spine||s.len<1.19)continue
      const last=s.spine?s.spine.length-1:8
      // A low whorl may reach farther than its central stalk. Reserve
      // space for the first branches when ranking grazing angles.
      const plume=tail&&s.lobes?.length>80?min(.163,s.len*.038):0
      const radius=min(.369,s.radius+plume)+.098*size
      const span=tail?min(.609,.206+.521/s.len):.22
      for(let j=0;j<=last*span;j++){
        if(s.spine)q.subVectors(s.spine[j],cornea)
        else q.subVectors(s.base,cornea).addScaledVector(s.axis,j/last)
        q.addScaledVector(s.bend,j/last)
        const z=q.dot(toCamera)
        if(z<.017||z>min(tail?2.391:1.47,length))continue
        const d=Math.sqrt(max(0,q.lengthSq()-z*z))
        if(d>radius+.18)continue
        const penalty=smooth(radius+.18,radius*.46,d)*(1.-smooth(.089,tail?span+.052:.23,j/last))
        loss=max(loss,penalty)
      }
      if(loss>.96)break
    }
    return loss
  }
  return update
}

// For a long bent shoot the line joining root and tip can be several
// centimetres from the actual blade. Work on the spring's sampled ribs
// and pinnae. Project the silhouette of the shell, including the eyes,
// onto a small set of planes tangent to the cone of rays from the lens.
function frameShrimp(){
  const count=12
  const right=vec(),up=vec(),p=vec()
  const planes=Array.from({length:count},(_,i)=>{
    const a=2*Math.PI*i/count
    return {x:Math.cos(a),y:Math.sin(a),slope:0,travel:0}
  })
  let near,far,limit,stem,root,axis
  let dx,dy,dz,disk,maximum,tip,fx,fy,fz,fan
  function include(center,r){
    const z=max(.03,p.subVectors(center,root).dot(axis))
    const x=p.dot(right),y=p.dot(up)
    for(const a of planes)a.slope=max(a.slope,(x*a.x+y*a.y+r)/z)
  }
  const point=vec()
  function frame(view,camera,path,length){
    const subject=view.subject
    root=camera;axis=path
    right.setFromMatrixColumn(view.camera.matrixWorld,0)
    right.addScaledVector(axis,-right.dot(axis)).normalize()
    up.crossVectors(right,axis)
    for(const a of planes)a.slope=0
    const scale=subject.size
    for(const i of [0,3,6,8,10]){
      const sample=subject.shell?.[i]
      if(sample)include(sample.pos,sample.radius+.067*scale)
    }
    for(const z of [-1,1]){
      eyeAt(point,subject,z)
      include(point,.164*scale)
    }
    nearEye(point,subject,camera)
    p.subVectors(point,camera)
    dz=max(.01,p.dot(path));dx=p.dot(right)/dz;dy=p.dot(up)/dz
    disk=.158*scale
    p.subVectors(subject.shell?.[0].pos||subject.p,camera)
    fz=max(.01,p.dot(path));fx=p.dot(right)/fz;fy=p.dot(up)/fz
    fan=.126*scale
    near=-.26
    far=max(length,max(fz,dz))+.152*scale
    limit=0
    for(const a of planes)limit=max(limit,a.slope)
  }
  // The tip of a short branching plant is mobile, its lowest leaflets
  // are not. Keep only samples close enough to cross a critical ray.
  // For a saturated bend the point of closest approach can occur part
  // way up the shoot, even with the base and tip both in clear water.
  let tests=new Float32Array(5*384),used=0
  function keep(x,y,w,r,priority){
    if(used===tests.length){
      const old=tests
      tests=new Float32Array(old.length*2)
      tests.set(old)
    }
    tests[used++]=x;tests[used++]=y;tests[used++]=w
    tests[used++]=r*r;tests[used++]=priority
  }
  function risk(x,y,mult,limit=Infinity){
    // Two modest grazes at opposite ends of the body can hide both
    // the eye and the fan. Score their worst overlaps separately so
    // an immobile root on one side cannot mask a new obstruction.
    let head=0,tail=0
    for(let j=0;j<used;j+=5){
      const w=smooth(0,.93,tests[j+2]*mult)
      const u=tests[j]+x*w,v=tests[j+1]+y*w
      const h=u*u+v*v
      if(h>=tests[j+3])continue
      const mark=(1-h/tests[j+3])*tests[j+4]
      if(tests[j+4]>1)head=max(head,mark)
      else tail=max(tail,mark)
      if(head+tail>limit)break
    }
    return head+tail
  }
  const step=vec()
  let found
  function test(q,w,r){
    if(w<.042)return
    p.set(q.x-root.x,q.y-root.y,q.z-root.z).addScaledVector(stem.bend,w)
    const z=p.dot(axis)
    if(z<near-r||z>far+r)return
    const x=p.dot(right),y=p.dot(up)
    const pad=.159+.087*w+r
    const reach=pad+limit*max(0,z)
    const d=x*x+y*y
    // A sample below the subject can be raised into its silhouette by
    // moving the tip. Count the entire arc swept by the proposed move.
    const wide=reach+maximum
    if(d>wide*wide)return
    if(d<reach*reach)found=true
    const scale=1/max(.137,smooth(0,.93,w*2.46))
    // Some roots are too close to clear the entire body. Check the
    // reachable bend, with the same attenuation as the actual vertex,
    // before choosing which side of the eye the tip will pass on.
    const rx=x-dx*z,ry=y-dy*z,span=disk+r
    const shift=maximum*smooth(0,.93,w*tip)
    const tx=x-fx*z,ty=y-fy*z,hull=fan+r
    // A short displacement can have *higher* gain than a long one.
    // Keep the whole reachable range for the final candidate check.
    const sweep=maximum*smooth(0,.93,w*2.46)
    const tail=z<fz+hull&&tx*tx+ty*ty<(sweep+hull)**2
    const check=z<dz+span&&rx*rx+ry*ry<(sweep+span)**2
    // The low branches of a tall stem can sweep into the silhouette
    // even as its crown moves away. Evaluate the actual bend near the
    // root as well as the short shoots whose tip travel is limited.
    if(stem.spine&&(!stem.lobes||tip<2.46||w*tip<.78)){
      if(check)keep(rx,ry,w,span,2.6)
      if(tail)keep(tx,ty,w,hull,1)
    }
    for(const a of planes){
      if(check){
        const sx=rx+a.x*shift,sy=ry+a.y*shift
        a.cover=max(a.cover,1-(sx*sx+sy*sy)/(span*span))
      }
      if(tail){
        const sx=tx+a.x*shift,sy=ty+a.y*shift
        a.fan=max(a.fan,1-(sx*sx+sy*sy)/(hull*hull))
      }
      const gap=pad+z*a.slope-x*a.x-y*a.y
      if(gap>0)a.travel=max(a.travel,gap*scale)
    }
  }
  // Every part of the same stem moves along a common normal. Retain
  // the previous side of the shell across small changes in direction.
  function solve(s,offset,data,k,restart){
    stem=s;found=false;used=0
    maximum=min(1.87,.926*s.len);tip=min(2.46,.926*s.len/maximum)
    for(const a of planes){a.travel=0;a.cover=0;a.fan=0}
    if(s.spine){
      const last=s.spine.length-1
      for(let i=1;i<=last;i++)test(s.spine[i],i/last,s.radius+.043)
    }else{
      const last=min(18,Math.ceil(6*s.len))
      for(let i=1;i<=last;i++)test(step.copy(s.base).addScaledVector(s.axis,i/last),i/last,s.radius+.052)
    }
    if(s.lobes)for(const q of s.lobes)test(q,q.w,q.r+.025)
    if(!found){offset.setScalar(0);return 0}
    p.set(data[k],data[k+1],data[k+2])
    const tx=p.dot(right),ty=p.dot(up)
    // Move a shoot across its axis. Pulling the tip straight back down
    // the stem folds the blade over itself and through the focal plane.
    const ax=s.axis.dot(right)/s.len,ay=s.axis.dot(up)/s.len
    let best=Infinity,chosen
    for(const a of planes){
      const d=a.travel,dx=d*a.x-tx,dy=d*a.y-ty
      const along=a.x*ax+a.y*ay
      const stretch=along+.5*min(maximum,d)/s.len
      const cost=min(d,maximum)+.157*max(0,d-maximum)
      const loss=cost*cost*(1+6.72*stretch*stretch+9.1*a.cover+4.89*a.fan)+(restart?0:.812*(dx*dx+dy*dy))
      if(loss<best){chosen=a;best=loss}
    }
    let travel=min(maximum,chosen.travel)
    if(used){
      const initial=risk(chosen.x*travel,chosen.y*travel,min(2.46,.926*s.len/max(.01,travel)))
      if(initial>.33){
        const x0=chosen.x*travel,y0=chosen.y*travel
        let grade=initial
        for(const plan of planes){
          const along=plan.x*ax+plan.y*ay
          for(let i=1;i<=3;i++){
            const d=maximum*(i===1?.43:i===2?.79:1)
            const x=d*plan.x,y=d*plan.y
            const delta=(x-x0)*(x-x0)+(y-y0)*(y-y0)
            const length=along+.5*d/s.len
            const cost=delta*.017+length*length*.084
            if(cost>=grade)continue
            const score=cost+risk(x,y,min(2.46,.926*s.len/d),grade-cost)
            if(score<grade){grade=score;travel=d;chosen=plan}
          }
        }
      }
    }
    offset.copy(right).multiplyScalar(chosen.x*travel).addScaledVector(up,chosen.y*travel)
    return travel>0?min(2.46,.926*s.len/travel):0
  }
  return {frame,solve}
}
