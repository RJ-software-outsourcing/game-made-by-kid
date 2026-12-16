import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,smooth} from '../src/core.js'
import {sightLines} from '../src/sight.js'

test('a macro shot parts short moss without stretching the roots or moving a ridden branch',()=>{
  const sight={}
  const camera=new THREE.PerspectiveCamera()
  camera.position.set(0,0,3)
  const row=[.08,.56,2,6].map((h,id)=>({
    id,base:vec(.032,-.088,1.59),axis:vec(0,h,0),bend:vec(),len:h,radius:.078
  }))
  const world={key:()=>0}
  const clear=sightLines({uniforms:{sight}},row,new Map([[0,row]]),world)
  const view={camera,mode:'lens',lensId:0,subject:{p:vec(),size:1,mode:'moss',perch:{stem:row[1]}}}
  const offsets=sight.value.image.data
  let active=false
  for(let i=0;i<80;i++){
    camera.position.y=Math.sin(i*.1)
    clear(view,.016)
    for(const s of row){
      const k=s.id*4
      const travel=Math.hypot(offsets[k],offsets[k+1],offsets[k+2])
      assert.ok(travel*offsets[k+3]<=s.len+1e-6)
      assert.ok(travel<=s.len+1e-6)
      if(s.id===1)assert.equal(travel,0)
      if(s.id===0&&travel>.01)active=true
      assert.equal(s.bend.length(),0)
    }
  }
  assert.ok(active)
  view.mode='tank'
  clear(view,.016)
  assert.ok(offsets.every(x=>x===0))
  sight.value.dispose()
})

test('a rooted blade alongside the brow cannot trade an eye obstruction for a hidden tail',()=>{
  // A grazing pose beside the standpipe. The former minimax bend swung
  // the lower third of this blade directly across an unobstructed fan.
  const camera=new THREE.PerspectiveCamera(34,1.5,.03,160)
  camera.position.set(...[9.02539,4.09414,-4.64451])
  camera.quaternion.set(...[-0.19114,0.7117,0.21193,0.6419]).normalize()
  camera.updateMatrixWorld()
  const shell=[
    [7.34075,2.63114,-5.03677,0.03363],
    [7.30048,2.65488,-4.94312,0.03363],
    [7.26062,2.69886,-4.86246,0.04186],
    [7.21013,2.75934,-4.76314,0.06675],
    [7.16136,2.79446,-4.65346,0.09404],
    [7.10569,2.80595,-4.51145,0.10395],
    [7.04954,2.82413,-4.3721,0.11033],
    [6.99603,2.84802,-4.24314,0.10881],
    [6.94784,2.86001,-4.12141,0.09274],
    [6.91006,2.8814,-4.03305,0.04869],
    [6.86512,2.92497,-3.93857,0.03363]
  ].map(([x,y,z,radius])=>({pos:vec(x,y,z),radius}))
  const subject={mode:'graze',p:vec(...[7.07559,2.76143,-4.40482]),size:0.76423,
    q:new THREE.Quaternion(...[0.01246,-0.81943,0.1147,0.56145]).normalize(),stalks:{x:0,y:.23931},shell}
  const spine=[
    [6.98272,2.50566,-4.005],
    [6.96691,2.85279,-4.04141],
    [6.96337,3.19992,-4.0808],
    [6.99682,3.54704,-4.12877],
    [7.06697,3.89417,-4.16689],
    [7.16838,4.24129,-4.20662],
    [7.28279,4.58842,-4.24032],
    [7.36425,4.92619,-4.12334],
    [7.41844,5.24959,-3.94623],
    [7.38787,5.5646,-3.72616],
    [7.34506,5.87718,-3.60055],
    [7.2467,6.1933,-3.62858],
    [7.21976,6.51893,-3.66583]
  ].map(p=>vec(...p))
  const base=vec(...[6.98272,2.50566,-4.005]),axis=vec(...[0.23704,4.01327,0.33917])
  const shoot={id:0,axis,base,spine,bend:vec(...[0,0,0]),len:axis.length(),radius:0.14871}
  const sight={},plants=[shoot]
  const clear=sightLines({uniforms:{sight}},plants,new Map([[0,plants]]),{key:()=>0})
  clear({camera,mode:'lens',lensId:1,subject},1/60)
  const values=sight.value.image.data
  const bend=vec().fromArray(values)
  const sightline=new THREE.Line3(camera.position,shell[0].pos)
  function clearance(shift,slope){
    let gap=Infinity
    const test=vec(),closest=vec()
    for(let i=0;i<spine.length-1;i++)for(let j=0;j<=12;j++){
      const t=j/12,w=(i+t)/(spine.length-1)
      test.copy(spine[i]).lerp(spine[i+1],t).addScaledVector(shoot.bend,w)
      test.addScaledVector(shift,smooth(0,.93,w*slope))
      sightline.closestPointToPoint(test,true,closest)
      gap=Math.min(gap,closest.distanceTo(test)-shoot.radius)
    }
    return gap
  }
  assert.ok(clearance(vec(.62887,-1.06529,-.80752),2.46)<0)
  assert.ok(clearance(bend,values[3])>shell[0].radius)
  assert.ok(bend.length()*values[3]<=.926*shoot.len+1e-5)
  sight.value.dispose()
})
