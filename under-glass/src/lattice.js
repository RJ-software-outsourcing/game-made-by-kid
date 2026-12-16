import {basket,vec,up,sin,PI,min,max,sat,mix} from './core.js'

// The two open faces share a mould. The split just under the crown is a
// Y, then a cross, two smaller forks and an irregular row of basal cells.
// Heights are measured down the face from the raised top of the shelter.
// Each face uses the common outside rails, so every knot joins in 3D.
export const peak=vec(basket.x,8.213,basket.z)
export const feet=[
  vec(10.754,3.996,9.799),vec(14.56,3.286,9.695),
  vec(14.56,2.456,3.817),vec(9.757,4.219,5.541)
]
const levels=[0,.213,.466,.583,.749,.881,1]
const rail=(k,f)=>{
  const p=peak.clone().lerp(feet[k],f)
  // A slight inward camber leaves a passage between the wall and
  // the eastern rib, at the height of a juvenile shrimp.
  if(k===1)p.z-=(.13+.592*f*f)*sin(PI*f)
  if(k===0)p.x+=.062*sin(PI*f)
  if(k===2)p.z+=.071*sin(PI*f)
  return p
}
export function lattice(){
  const bars=[]
  let serial=0
  // Crown fillets and rounded corners widen into adjacent rods. Linear
  // tapers between samples are used by both the field and the sweeps.
  function strand(a,b,w,arch=0,skew=0,frame=false){
    const span=a.distanceTo(b)
    const across=b.clone().sub(a).cross(up).normalize()
    const n=span>1.53?7:span<.572?4:6
    const collar=frame?.39:1.084
    const thickness=t=>w*(1+collar*(1-Math.pow(sin(PI*t),.871)))
    let prev=a
    for(let j=1;j<=n;j++){
      const t=j/n,s=4*t*(1-t)
      const p=a.clone().lerp(b,t).addScaledVector(across,skew*s)
      p.y+=arch*s
      bars.push([prev,p,thickness((j-1)/n),thickness(t),serial])
      prev=p
    }
    serial++
  }
  const rails=feet.map((_,i)=>levels.map(f=>rail(i,f)))
  for(const marks of rails)for(let k=1;k<levels.length;k++){
    strand(marks[k-1],marks[k],k<=2?.063:.079,0,0,true)
  }
  for(let face=0;face<4;face++){
    const next=(face+1)%4
    const [o,l1,l2,l3,l4,l5,L]=rails[face]
    const [,r1,r2,r3,r4,r5,R]=rails[next]
    const forward=face<2
    const scale=face===0?1.141:face===1?1.393:face===3?.982:1.021
    const nodes=(u,v)=>{
      const f=1-v
      return rail(face,f).lerp(rail(next,f),u)
    }
    const thread=(a,b,dy=0,w=.047,lean=0)=>strand(a,b,w*scale,dy,lean)
    const foot=[L,...[.207,.422,.661,.855].map(u=>nodes(u,0)),R]
    for(let k=1;k<foot.length;k++)strand(foot[k-1],foot[k],.061*scale,-.018,0,true)
    if(forward){
      // Splayed crown. No horizontal bar spans the top opening.
      const narrow=face===0
      // Measured junctions in the local coordinates of the two main
      // panels. The smaller openings lie on the sloping foot, below the Y.
      const fork=narrow?nodes(.577,.709):nodes(.508,.716)
      const stern=narrow?nodes(.542,.511):nodes(.459,.525)
      thread(o,fork,-.014,.042)
      thread(l1,fork,-.053,.046);thread(fork,r1,-.041,.046)
      thread(fork,stern,.014,.052)
      thread(l2,stern,-.043,.049);thread(stern,r2,-.039,.044)
      const low=narrow?nodes(.555,.322):nodes(.46,.326)
      const arm=narrow?nodes(.797,.432):nodes(.704,.43)
      const e=narrow?nodes(.341,.252):nodes(.325,.222)
      const middle=narrow?nodes(.481,.155):nodes(.448,.144)
      const h=narrow?nodes(.737,.278):nodes(.617,.23)
      const right=narrow?nodes(.873,.365):nodes(.773,.332)
      thread(stern,low,.061,.053)
      thread(low,e,-.032,.053);thread(low,h,.004,.044)
      thread(arm,r2,-.027,.041);thread(arm,right,.021,.039)
      thread(arm,low,.021,.042);thread(right,r3,-.022,.042)
      thread(h,right,-.011,.046)
      const knee=narrow?nodes(.176,.366):nodes(.179,.325)
      thread(l2,knee,-.034,.052);thread(knee,e,.016,.05)
      thread(knee,l3,-.087,.036)
      const elbow=narrow?nodes(.12,.213):nodes(.107,.216)
      const a=narrow?nodes(.075,.091):nodes(.122,.066)
      const b=narrow?nodes(.264,.136):nodes(.27,.067)
      const c=narrow?nodes(.628,.12):nodes(.704,.075)
      const wrist=narrow?nodes(.891,.215):nodes(.79,.131)
      if(!narrow){
        // The lower brace bows inwards. Leave space for the full
        // abdomen between the fillet and the pane when a diver lands.
        c.x-=.156
        b.x-=.047
        wrist.x-=.091
      }
      thread(e,elbow,-.028);thread(l4,elbow,-.054)
      thread(e,middle,-.048);thread(middle,h,-.036)
      thread(elbow,a,.001,.044);thread(middle,b,-.046,.044)
      thread(h,c,-.006,.04);thread(h,wrist,-.034,.044)
      thread(right,wrist,.023,.042);thread(wrist,r4,-.003)
      thread(a,foot[1],-.017);thread(a,l5,-.041,.039)
      thread(a,b,-.033,.042)
      thread(b,foot[2],.023,.044)
      thread(b,c,narrow?-.164:-.217,.034);thread(c,foot[3],-.019)
      thread(wrist,foot[4],-.027,.045)
      thread(r5,foot[4],-.017,.038)
    }else{
      // Openwork side panels leave room for grazing on moss that
      // grows through the principal faces.
      const a=nodes(.524,.746),b=nodes(.334,.572),c=nodes(.718,.501)
      const d=nodes(.231,.28),e=nodes(.498,.306),f=nodes(.769,.248)
      thread(o,a,-.009,.039)
      thread(l1,a,-.043);thread(a,r1,-.019)
      thread(a,b,.011);thread(a,c,-.023)
      thread(l2,b,-.076);thread(b,c,-.052);thread(c,r2,-.036)
      thread(b,d,.013);thread(c,f,-.021)
      thread(l4,d,-.036);thread(d,e,-.071);thread(e,f,-.054);thread(f,r4,-.062)
      thread(d,foot[1],-.039);thread(e,foot[2],.024)
      thread(e,foot[3],-.019);thread(f,foot[4],-.029)
      if(face===3){
        thread(b,e,-.011);thread(f,r5,-.016)
        const knee=nodes(.413,.407)
        thread(d,knee,-.024,.044);thread(knee,e,.019,.047)
        thread(knee,b,.007,.047)
      }else{
        thread(b,e,-.066,.041)
        thread(e,c,-.047,.043)
        thread(d,foot[2],-.056,.039)
      }
    }
  }
  return bars
}

// Closest generating sphere on a segment with linearly varying radius.
// The derivative along the segment vanishes on the tangent cone. Return
// the signed distance and leave the outward radial vector in q.
export function taperDistance(q,axis,lengthSq,r0,r1){
  const axial=q.dot(axis),dr=r1-r0
  const h2=max(0,q.lengthSq()*lengthSq-axial*axial)
  const shift=dr*Math.sqrt(h2/max(1e-16,lengthSq-dr*dr))
  const t=sat((axial+shift)/lengthSq)
  q.addScaledVector(axis,-t)
  return q.length()-mix(r0,r1,t)
}
