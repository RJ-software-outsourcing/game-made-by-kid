import {THREE,vec,flow,up,rng,tint,blend,sin,cos,PI,TOP,min,max,sat,spline} from './core.js'
import {Shape} from './shape.js'

// The little broken piece of moss caught in the surface film. Small
// buoyant air pockets sit at the fork. The darker tips hang into the
// water and can be reached by a passing shrimp.
function sprig(){
  const shape=new Shape(10),r=rng(4542),nodes=[]
  const branches=[
    [[-.14,-.04,-.033],[.21,-.071,.041],[.464,-.159,.165],[.712,-.32,.204],[.86,-.471,.31]],
    [[.127,-.047,.024],[-.174,-.062,-.149],[-.485,-.214,-.279],[-.74,-.361,-.167],[-.827,-.516,-.271]],
    [[-.23,-.108,-.19],[-.143,-.185,-.284],[-.066,-.283,-.396],[.04,-.348,-.428]],
    [[.258,-.096,.137],[.22,-.143,.264],[.28,-.18,.45]],
    [[.059,-.04,-.072],[.181,-.099,-.174],[.459,-.18,-.197]],
    [[-.34,-.155,-.18],[-.399,-.216,-.04],[-.45,-.25,.27]]
  ]
  const normal=vec(),path=vec(),side=vec(),q=vec()
  for(let i=0;i<branches.length;i++){
    const major=i<2,stem=spline(branches[i],major?24:12)
    const thick=major?.059:.029
    shape.hose(stem,t=>thick*(1.1-.85*t*t),t=>blend([51,59,11],[140,148,16],t),9)
    for(let k=0;k<stem.length;k+=4)nodes.push({anchor:stem[k],r:thick*1.49})
    for(let j=2;j<stem.length;j++){
      const start=stem[j-1]
      path.subVectors(stem[j],start).normalize()
      side.crossVectors(path,up).normalize().applyAxisAngle(path,r(-.85,.73))
      if(j%2)side.negate()
      const length=r(.113,.223)*(major?1:.74)
      const reach=r(.38,1.13)
      const width=length*r(.136,.348)
      const root=tint([66,77,16],r(.52,1.33)),tip=tint([135,165,19],r(.49,1.126))
      normal.crossVectors(path,side).normalize()
      shape.patch(4,6,(u,t)=>{
        const offset=(u*2-1)*width*(.057+sin(t*PI))
        q.copy(start).addScaledVector(path,length*t-offset*.62)
        q.addScaledVector(side,length*reach*t*(1.35-.78*t)+offset)
        q.addScaledVector(normal,.44*Math.abs(offset)-.016*sin(t*PI))
        q.y-=.047*t*t
        shape.point(q,tint(blend(root,tip,t),.72+.41*u))
      })
    }
  }
  // A pad of submerged bracts and trapped air reaches the meniscus.
  for(let j=0;j<8;j++){
    const a=2*PI*j/8
    shape.oval(vec(.081*cos(a),.009,.084*sin(a)),[.087,.068,.061],tint([64,78,13],r(.711,1.436)),10,7)
  }
  for(let k=0;k<15;k++){
    const s=r(.008,.028)
    shape.oval(vec(r(-.263,.311),-.015,r(-.109,.1)),[s,s,s],[163,168,46],8,6)
  }
  return {geometry:shape.finish(),nodes}
}
export class Raft{
  constructor(world){
    this.world=world
    const {geometry,nodes}=sprig()
    this.geometry=geometry;this.nodes=nodes
    this.center=vec(-1.668,TOP-.04,4.68)
    this.velocity=vec();this.water=vec();this.arm=vec()
    this.axis=vec();this.q=vec();this.crowd=[]
    this.yaw=.012;this.spin=this.cool=this.roll=0
    this.basis=new THREE.Quaternion()
    this.angle=new THREE.Euler(0,0,0,'YXZ')
  }
  mount(fx){
    const mesh=this.mesh=new THREE.Mesh(this.geometry,fx.material({AFLOAT:1}))
    mesh.name='Surface moss'
    mesh.position.copy(this.center)
    mesh.layers.set(6)
    mesh.layers.enable(1)
    fx.camera.layers.enable(6)
    fx.scene.add(mesh)
    fx.uniforms.drift.value=this.center
    this.disturb=fx.disturb
  }
  advance(dt,time,diver,animals){
    const {center,velocity,arm,q,axis,water,world,basis,crowd}=this
    const near=diver.p.distanceToSquared(center)<6.5
    const wake=flow(center,time,water,world.currents)
    const drag=1-Math.exp(-2.82*dt)
    velocity.lerp(wake,drag)
    velocity.y+=dt*18.61*(TOP-.017-center.y)
    velocity.y*=Math.exp(-2.75*dt)
    this.spin+=dt*(.093*sin(time*.91+center.z)+.22*wake.x)
    this.spin*=Math.exp(-1.43*dt)
    this.yaw+=this.spin*dt
    this.roll+=(.053*water.x+.024*sin(time*2.58)-this.roll)*drag
    this.angle.set(.041*sin(time*.83)+.067*water.z,this.yaw,this.roll)
    basis.setFromEuler(this.angle)
    center.addScaledVector(velocity,dt)
    crowd.length=0
    if(near)crowd.push(...diver.touch)
    for(const a of animals)if(center.distanceToSquared(a.p)<(1.142+a.size)**2)crowd.push(...a.shell)
    let force=0
    for(let step=0;step<5;step++){
      let largest=0
      for(const node of this.nodes){
        arm.copy(node.anchor).applyQuaternion(basis)
        q.addVectors(center,arm)
        let depth=node.r-world.distance(q,false,node.r+.001)
        axis.copy(world.normal)
        for(const part of crowd){
          const d=q.distanceToSquared(part.pos),r=part.radius+node.r
          if(d>=r*r)continue
          const overlap=r-Math.sqrt(d)
          if(overlap>depth){
            axis.subVectors(q,part.pos).normalize()
            depth=overlap
          }
        }
        if(depth<=.0001)continue
        largest=max(largest,depth)
        const twist=arm.z*axis.x-arm.x*axis.z
        const amount=(depth+.001)/(1+3.73*twist*twist)
        center.addScaledVector(axis,amount)
        const angle=twist*amount*3.73
        this.yaw+=angle
        this.angle.y=this.yaw
        basis.setFromEuler(this.angle)
        const knock=min(1.15,amount/max(dt,.004))
        velocity.addScaledVector(axis,max(0,-axis.dot(velocity))+.52*knock)
        this.spin=sat(this.spin+angle*.26/max(dt,.004),-3.2,3.2)
        force=max(force,knock)
      }
      if(largest<.001)break
    }
    velocity.clampLength(0,2.7)
    this.cool-=dt
    if(this.cool<=0&&force>.26&&center.y>TOP-.27){
      this.cool=.28
      this.disturb?.(center,time,.45*force)
    }
    if(this.mesh){
      this.mesh.position.copy(center)
      this.mesh.quaternion.copy(basis)
    }
  }
}
