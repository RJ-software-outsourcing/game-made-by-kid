import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {Colony,shellPose} from '../src/colony.js'
import {Diver} from '../src/diver.js'
import {View} from '../src/camera.js'

// Stances taken from the grazing simulation at two different grains.
// Both shell samples clear the floor. Their midpoint can still be too
// close to the top of the grain for the camera's clearance radius.
const ridges=[
  [39,[-1.0688737,5.03812185,-5.08640706],[-.13465112,.84864067,-.08016441,.50522447],253.06479621],
  [43,[-1.97180803,3.96202299,6.0893119],[.00382834,.46179538,.01841488,.88678705],32.95829847]
]
test('the macro camera can orbit a shrimp straddling a sharp grain',()=>{
 const world=new Habitat(),player=new Diver(world),colony=new Colony(world,player)
 const camera=new THREE.PerspectiveCamera(55,1.62,.03,160)
 const view=new View({camera},world,player,colony,{}),ray=vec(),old=vec()
 for(const [i,p,q,phase] of ridges){
   const a=colony.animals[i]
   a.p.fromArray(p);a.q.fromArray(q).normalize();a.gait=phase
   shellPose(a)
   view.lens(i)
   for(let j=0;j<300;j++){
     const {focus}=view.frame(1/60,false)
     const eye=camera.position
     assert.ok(focus>a.size*.7,'camera is too close to fill the frame')
     assert.ok(world.distance(eye)>.032,'camera crossed a hard surface')
     for(const b of a.shell)assert.ok(eye.distanceTo(b.pos)>b.radius+.06,'camera entered the shell')
     if(j)assert.ok(old.distanceTo(eye)<.43,'arm jumped')
     old.copy(eye)
     ray.subVectors(eye,view.hinge).normalize()
     assert.ok(world.ray(view.hinge,ray,focus,.029)>=focus-.04,'view is obstructed')
     view.rotate(.023,.002*Math.cos(j*.04))
   }
 }
})

test('a damped focus arm ending on a steep bank stops at its near side',()=>{
  const world=new Habitat(),p=new Diver(world),colony=new Colony(world,p)
  const view=new View({camera:new THREE.PerspectiveCamera()},world,p,colony,{})
  view.hinge.set(-12.523411,5.335302,.590918)
  const axis=vec(.651376,.636359,-.413226).normalize()
  const at=d=>world.distance(view.hinge.clone().addScaledVector(axis,d))
  const desired=2.92031108,maximum=2.96587479
  assert.ok(at(desired)<0)
  assert.ok(at(maximum)>.046)
  const distance=view.safeFocus(axis,desired,view.lensClear(axis,maximum))
  assert.ok(at(distance)>.046&&distance>2.8&&distance<desired)
})
