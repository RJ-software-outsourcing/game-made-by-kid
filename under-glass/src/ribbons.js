import {sampleLobe} from './springs.js'
import {THREE,vec,rng,PI,TAU,min,max,sin,cos,smooth,sat,blend,tint,materials as M} from './core.js'
import {trayTop,traySurface} from './ceramic.js'

// Prominent fine, forked lobes along the top of the shelter. The
// continuous midrib and each outgrowth share one spring. Width, camber
// and torsion vary independently along the same three-dimensional curve.
export function ribbons(current,flush,stem){
  const random=rng(1479741)
  let g=current()
  function clump(x,y,z,tip,side,scale=1,shade=1,bend=0){
    const root=vec(x,y,z)
    const dz=side?vec(0,0,1):vec(1,0,0)
    const n=side?vec(-1,0,0):vec(0,0,1)
    const a=random(0,TAU)
    const curl=random(-.54,.58)
    const flat=side&&tip.y>7.601?Math.min(1,.32+Math.abs(bend)*.57):0
    if(side&&y>4){
      shade*=.952
      const edge=smooth(4.899,3.354,tip.z)
      const curl=smooth(7.431,8.322,tip.z)
      tip.z-=curl*.42
      tip.y-=max(0,tip.y-8.712)*edge*.774
      tip.y-=max(0,tip.y-8.164)*curl*.446
    }
    const points=Array.from({length:9},(_,i)=>{
      const t=i/8
      return root.clone().lerp(tip,t)
        .addScaledVector(dz,.211*scale*sin(PI*t)*sin(a+6.5*t)+(.346+flat*.332)*curl*smooth(.637,1,t)-bend*(t-smooth(.644,1,t)))
        .addScaledVector(n,.074*scale*sin(PI*t)*cos(a+7.88*t)+.119*scale*sin(PI*t)*sin(5.2*t))
        .addScaledVector(vec(0,1,0),flat*.694*sin(PI*t)*smooth(.472,.82,t))
    })
    const midrib=new THREE.CatmullRomCurve3(points)
    const lobes=[]
    const id=stem(root,tip,.168*scale,1.16,points,lobes)
    const hue=tint(blend([54,99,5],[155,194,18],random(.24,1.024)),shade)
    const length=midrib.getLength()
    const low=sat(1.-1.97*scale/length,0,.86)
    g.kind=M.frond
    if(low>.018)g.hose(Array.from({length:9},(_,i)=>midrib.getPoint(i*low/8)),.033*scale,tint(hue,.746),6,t=>[0,t,id,low*t])
    g.kind=M.thallus
    // A rounded end and curled margins catch a thin glint even when
    // the blade is broader than its parent branch.
    function blade(pos,begin,end,width,turn,tipHue,steps,cap=.224){
      const phi=random(0,TAU),amplitude=random(.012,.039),tilt=random(-.46,.54)
      const centre=vec(),s=vec(),q=vec(),ref=dz.clone(),normal=vec(),out=vec()
      g.patch(6,steps,(u,t,i,j)=>{
        if(i===0){
          centre.copy(pos(t))
          const tangent=pos(min(1,t+.021)).sub(pos(max(0,t-.021))).normalize()
          if(t===0&&Math.abs(n.dot(tangent))<.963)ref.crossVectors(tangent,n).normalize()
          normal.crossVectors(ref,tangent)
          if(normal.lengthSq()<.021)normal.crossVectors(n,tangent)
          normal.normalize()
          ref.crossVectors(tangent,normal).normalize()
          const angle=tilt*.91+turn*(t-.3)*.874+.591*sin(6.411*t+phi)
          s.copy(ref).multiplyScalar(cos(angle)).addScaledVector(normal,sin(angle))
          q.crossVectors(s,tangent).normalize()
        }
        const f=u*2-1
        const wav=.941+.181*sin(11.494*t+phi)+.218*sin(8.33*t+phi*.73)
        const endRound=Math.sqrt(max(.002,1-max(0,(t-1+cap)/cap)**2))
        const w=width*wav*endRound*(.47+.529*smooth(.0,.391,t)+.349*smooth(.624,.927,t))
        const cup=f*f*(.197+.228*sin(6.743*t+phi))+.071*f*sin(23.2*t-phi)
        out.copy(centre).addScaledVector(s,w*f).addScaledVector(q,w*cup+amplitude*sin(12.147*t+f+phi))
        out.x=max(-14.899,out.x)
        out.z=min(9.866,out.z)
        if(!side&&x> -7.5){
          const outside=smooth(-7.452,-6.42,out.x)*smooth(5.28,5.93,out.y)
          out.z+=outside*max(0,9.078+.043*sin(out.x*5.617+out.y*3.23)-out.z)
        }
        if(side&&y>4&&out.x< -13.86){
          out.y=max(out.y,traySurface(out.x,out.z)-.018)
          const skirt=smooth(6.39,5.318,out.y)*(1.-smooth(6.98,7.827,out.z))*smooth(5.34,6.118,out.z)
          out.x+=max(0,-14.325-out.x)*skirt
        }
        if(out.x< -12.17&&out.z>6.04)out.y=min(12.193,out.y)
        out.y=max(y+.018,out.y)
        const wt=begin+(end-begin)*t
        if(i===3&&(j%2===0||j===steps))sampleLobe(lobes,out,wt,max(.048,w))
        const c=tint(tipHue,.564+.357*wt+.137*t+.047*f)
        g.point(out,c,[-1.086-.92*f,t,id,wt])
      })
    }
    const stages=length<1.11?3:length<2?4:5
    const width=scale*random(.085,.162)*(1+.143*flat)
    blade(t=>midrib.getPoint(low+(1-low)*t),low,1,width,random(-1.19,1.43),hue,24,.093)
    for(let j=0;j<stages;j++){
      const t=.126+.729*(j+.041)/stages
      const v=low+(1-low)*t
      const origin=midrib.getPoint(v)
      const sign=((j+(a>PI?1:0))%2)*2-1
      const phase=random(-.53,.716)
      const away=dz.clone().multiplyScalar(sign*cos(phase)).addScaledVector(n,sin(phase))
      const forward=midrib.getTangent(v)
      const size=scale*random(.584,1.042)*(.813+.242*sin(PI*t))
      const high=random(.117,.726)-.331*flat
      const curl=random(-.341,.46)
      const limb=t=>origin.clone().addScaledVector(away,size*(1.08*t+.061*sin(4.13*t)))
        .addScaledVector(forward,size*(high*t-.116*sin(5.641*t)))
        .addScaledVector(n,size*curl*sin(2.919*t))
      const life=min(1,v+size*.894/length)
      const col=tint(hue,random(.871,1.157))
      blade(limb,v,life,width*.865,random(-1.41,1.51),col,16)
      if(j%2||j===stages-1){
        const start=random(.37,.61),bud=limb(start)
        const outer=limb(start+.08).sub(bud).normalize()
        const vector=forward.clone().addScaledVector(n,random(-.65,.64)).normalize()
        const l=size*random(.45,.846)
        const branch=u=>bud.clone().addScaledVector(outer,u*l*.344)
          .addScaledVector(vector,u*l).addScaledVector(away,-.167*l*sin(u*PI))
        blade(branch,v+start*(life-v),life,width*.718,random(-1.24,1.36),tint(col,1.041),11,.27)
      }
    }
    if(g.length>60900){flush();g=current()}
  }
  // The broad flat supporting the sand has short lobes at its base.
  for(let j=0;j<47;j++){
    const z=random(3.74,8.24)
    const x=random(-14.557,-14.093),p=traySurface(x,z),h=random(1.046,4.337)
    const offset=random(-1.043,1.229)
    const tip=vec(random(-14.814,-14.533),p+h,sat(z+offset,3.18,8.407))
    clump(x,p-.082,z,tip,true,random(.838,1.18),1.014,offset*.931)
  }
  // Individual stalks rise from the underside of the hanging channel.
  for(const [x,z,tx,ty,tz,s] of [
    [-13.618,5.64,-13.647,10.586,5.328,.749],
    [-13.727,5.862,-14.12,10.046,5.638,.663],
    [-13.674,7.806,-13.752,10.179,7.421,.765],
    [-13.314,8.236,-13.486,9.991,7.996,.794],
    [-13.419,7.871,-13.203,10.227,7.484,.581],
    [-13.581,7.638,-14.361,9.782,7.773,.988],
    [-13.879,6.155,-14.144,10.643,6.812,.886],
    [-13.85,4.591,-14.394,9.198,4.376,.671],
    [-13.91,4.663,-14.316,9.488,4.624,.772]
  ])clump(x,trayTop(z)-.041,z,vec(tx,ty,tz),true,s,1.04,(tz-z)*.671)
  for(let j=0;j<37;j++){
    const x=random(-13.516,-6.818),h=random(1.472,4.841)-1.32*smooth(-10.078,-6.72,x)
    const z=random(8.381,8.84)
    const shift=random(-1.06,1.197)
    clump(x,5.15,z,vec(x+shift,5.324+h,random(9.113,9.69)),false,random(.817,1.163),.991,.744*shift)
  }
  for(let j=0;j<18;j++){
    const x=random(-8.414,-6.491),h=random(.820,1.825)
    const z=random(8.267,8.69)
    const shift=random(-.673,.428)
    clump(x,5.124,z,vec(x+shift,5.214+h,random(9.006,9.57)),false,random(.633,.849),.761,.598*shift)
  }
  for(let k=0;k<13;k++){
    const z=random(4.603,7.925),x=random(-14.167,-13.769)
    const d=random(-1.776,1.601),h=random(7.939,10.112)
    clump(x,trayTop(z)-.083,z,vec(-14.716,h,sat(z+d,3.122,8.26)),true,random(.86,1.217),1.067,1.31*d)
  }
  // Stalks spreading around the foot of the arch. Roots sit in the
  // seam under the rolled lip. The last few millimetres turn outward.
  for(let k=0;k<28;k++){
    const x=random(-7.364,-5.331),z=random(8.582,8.871)
    const y=5.004+.096*smooth(-6.927,-5.513,x)
    const shift=random(-.43,.768)
    const height=random(1.29,3.231)-.626*smooth(-6.481,-5.26,x)
    clump(x,y,z,vec(min(-4.959,x+shift),y+height,random(9.244,9.559)),false,random(.607,.908),random(.76,1.073),shift*.771)
  }
  // Fine shadowed shoots on the floor beneath the undercut.
  for(let k=0;k<27;k++){
    const z=random(2.581,4.487),x=random(-14.636,-13.637)
    clump(x,1.808,z,vec(x+random(-.229,.233),random(2.27,3.758),z+random(-.412,.532)),true,random(.48,.821),.661)
  }
}
