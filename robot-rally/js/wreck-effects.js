import * as T from '../vendor/three.module.js'

export function wreckStyle(match, side) {
  const b=match.robots[side].build
  return (match.seed + match.tick + 11*b.chassis + 5*(b.shell+1) + 7*(b.weapon+1)) % 3
}

// Damage follows the live chassis, even when a damaged flyer drops out of
// the air. All fragments and smoke are drawn from four fixed-size batches.
export class WreckEffects {
  constructor(scene) {
    this.scene=scene
    const batch=(geo,mat,capacity) => {
      const mesh=new T.InstancedMesh(geo,mat,capacity)
      mesh.count=0
      mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      return mesh
    }
    const metal=new T.MeshStandardMaterial({metalness:.76,roughness:.47})
    this.scrap=batch(new T.BoxGeometry(1,1,1),metal,16)
    this.gears=batch(new T.TorusGeometry(.75,.25,5,10),metal,8)
    this.flame=batch(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({toneMapped:false}),32)
    this.smoke=batch(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({transparent:true,opacity:.48,depthWrite:false}),20)
    this.batches=[this.scrap,this.gears,this.flame,this.smoke]
    this.pose=new T.Object3D()
    this.tint=new T.Color()
    this.at=new T.Vector3()
  }
  clear() {
    if(this.dropped) {
      this.dropped.socket.visible=true
      this.dropped.mesh.removeFromParent()
      this.dropped=null
    }
    for(const mesh of this.batches) mesh.count=0
  }
  dropWeapon(model,time,angle) {
    if(!this.dropped) {
      const socket=model.weaponAssembly
      const source=socket.children.find(node=>node.isMesh && node.visible)
      if(!source) return
      source.updateWorldMatrix(true,false)
      const mesh=source.clone(false)
      source.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale)
      this.scene.add(mesh)
      socket.visible=false
      this.dropped={mesh,socket,start:mesh.position.clone(),orientation:mesh.quaternion.clone()}
    }
    const {mesh,start,orientation}=this.dropped
    const landing=(1.1+Math.sqrt(1.21+12*start.y))/6
    const travel=1.32*(1-Math.exp(-2.7*time)), spin=Math.min(time,landing)
    mesh.position.set(start.x+Math.cos(angle)*travel,Math.max(.16,start.y+1.1*time-3*time*time),start.z+Math.sin(angle)*travel)
    mesh.quaternion.copy(orientation)
    mesh.rotateZ(3.2*spin)
    mesh.rotateX(2.1*spin)
    if (time>=landing) {
      // A detached barrel lies on its side on the deck.
      mesh.rotation.set(0,angle,Math.PI/2)
    }
  }
  stamp(batch,tint,x,y,z,sx,sy,sz,spin=0,pitch=0) {
    const pose=this.pose
    pose.position.set(x,y,z)
    pose.rotation.set(pitch,spin,spin*.52)
    pose.scale.set(sx,sy,sz)
    pose.updateMatrix()
    batch.setColorAt(batch.count,this.tint.set(tint))
    batch.setMatrixAt(batch.count++,pose.matrix)
  }
  update(match,models,time,fall,reduced) {
    for(const mesh of this.batches) mesh.count=0
    for(const [side,bot] of match.robots.entries()){
      const lost=Boolean(bot.defeated), model=models[side]
      const ratio=bot.hp/bot.s.hp
      if(!lost && ratio>.72) continue
      model.group.localToWorld(model.getPartPosition('chassis',this.at))
      const x=this.at.x+.16*Math.cos(bot.heading), z=this.at.z-.16*Math.sin(bot.heading)
      const y=Math.max(.16,this.at.y+.13)
      const style=lost?wreckStyle(match,side):0
      const burn=ratio<.37 || lost
      for(let i=0;i<(reduced?3:7);i++){
        const phase=(time*.73+i/7)%1
        const r=.052+phase*(burn?.16:.10)
        this.stamp(this.smoke,phase>.45?'#46505b':'#292d32',x+phase*.20+Math.sin(i*4+time)*.04,
          y+phase*(burn?.98:.61),z+Math.cos(i*3+time)*.055,r,r*(1.2+phase),r)
      }
      if(burn) for(let i=0;i<(reduced?3:9);i++){
        const phase=(time*(reduced?1:2.25)+i/9)%1, r=.10*(1-phase)+.015
        this.stamp(this.flame,i%3===0?'#fff0a3':i%3===1?'#ff971c':'#e84a16',
          x+Math.sin(i*5)*.08,y+phase*(lost?.46:.32),z+Math.cos(i*4)*.074,r,r*(1.2+phase),r,phase+i)
      }
      if(!lost) continue
      const t=Math.max(0,fall-.07)
      if(!t) continue
      if(style!==1 && bot.build.weapon>=0) this.dropWeapon(model,t,bot.heading+1.26)
      const bits=style===0?9:style===1?4:7
      for(let i=0;i<bits;i++){
        const angle=i*2.39996+match.tick*.11, speed=.75+(i%4)*.32
        const travel=speed*(1-Math.exp(-2.4*t))
        const launch=(style===1?.62:1.5)+(i%3)*.38
        const base=.61+(bot.special==='flight'?1.2:0)
        const landing=(launch+Math.sqrt(launch*launch+12*base))/6
        const after=Math.max(0,t-landing)
        const rise=t<landing?base+launch*t-3*t*t:.10*Math.abs(Math.sin(after*13))*Math.exp(-after*6)
        const gear=i%3===1, sz=gear?.074:.19+(i%2)*.07
        this.stamp(gear?this.gears:this.scrap, i%3===0?'#bc7742':i%3===1?'#afbdc1':'#435563',
          bot.x+Math.cos(angle)*travel,.055+rise,bot.z+Math.sin(angle)*travel,
          sz,gear?sz:.045,gear?sz:.13,angle+Math.min(t,landing)*4,gear?1.53:Math.min(t,landing)*2)
      }
    }
    for(const mesh of this.batches) {
      mesh.visible=mesh.count>0
      if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
    }
  }
}
