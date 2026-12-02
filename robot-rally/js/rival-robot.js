import { aimCarriage, carriageRails } from './gun-carriage.js'
import * as T from '../vendor/three.module.js'
import { Parts } from './robot.js'
import { finishes } from './metalwork.js'
import { acquireSurfaceMaterial, releaseSurfaceMaterial } from './surface-batch.js'
import { assembleWeapon, slideTravel, toolReach } from './foundry-hardware.js'
import { ImpactScars } from './impact-scars.js'
import { weaponKind } from './catalog.js'

const {metal,lit,soft,lacquer} = finishes
const gunmetal='#283844', silver='#b7c5c7', brass='#d49547', hot='#ffad48'
const up = new T.Vector3(0,1,0)

// Batch each rigid assembly separately. The wings, claws, head and weapon
// can move independently while bolts and teeth ride in the parent's draw.
export function createRivalRobot(build, style) {
  const {shape} = style, tint = new T.Color(style.color)
  tint.coat = new T.Color('#4e575a')
  const cache = new Map(), p = new Parts(cache,tint,true)
  const group = new T.Group(), body = new T.Group()
  const parts = [], limbs = [], rotors = []
  const material = acquireSurfaceMaterial()
  group.name = style.name
  group.add(body)
  body.position.y=.67
  const head = new T.Group(), gun = new T.Group()
  body.add(head,gun)
  const kind=weaponKind(build.weapon), isAir=shape==='wasp'||shape==='manta'
  const champion=['hydra','kraken','scorpion'].includes(shape)
  function mount(parent, name, geometry=p.geometry()) {
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.castShadow=true
    parent.add(mesh)
    parts.push({node:mesh,geometry})
    return mesh
  }
  function spike(a,b,r,color=brass) {
    const line=new T.Vector3(...b).sub(new T.Vector3(...a))
    const length=line.length()
    p.add(p.template('point',()=>new T.ConeGeometry(1,1,8)),color,metal,
      a.map((v,i)=>(v+b[i])/2),[r,length,r],new T.Quaternion().setFromUnitVectors(up,line.normalize()))
  }
  function plate(at,size,color=tint,rot=[0,0,0]) { p.block(at,size,.032,color,metal,rot) }
  function joint(at,r=.07) { p.ball(at,[r,r,r],silver,metal) }
  function pin(a,b,r=.034) { p.rod(a,b,r,silver,metal) }
  function eye(at,r=.06) {
    p.ball(at,[r*1.5,r*1.35,r],gunmetal,metal)
    p.ball([at[0],at[1],at[2]+r*.55],[r,r*.75,r*.73],hot,lit)
  }
  function neck(a,b,c) {
    p.rod(a,b,.078,gunmetal); joint(b,.095); p.rod(b,c,.084,tint)
    pin([a[0]+.07,a[1],a[2]], [b[0]+.07,b[1],b[2]],.024)
    joint(c,.094)
  }
  function jaws(x,y,z,size) {
    plate([x,y,z],[.32*size,.17*size,.39*size])
    plate([x,y-.13*size,z-.012],[.27*size,.055*size,.34*size],brass,[.16,0,0])
    for (const side of [-1,1]) {
      eye([x+side*.13*size,y+.055*size,z+.08*size],.052*size)
      for (const f of [-.03,.08,.16]) {
        const at=[x+side*.12*size,y-.064*size,z+f*size]
        spike(at,[at[0],at[1]-.065*size,at[2]],.028*size,silver)
      }
    }
  }
  p.ball([0,0,0],[isAir?.30:.39,isAir?.19:.29,.49],gunmetal,metal)
  plate([0,.13,-.02],[.54,.17,.63])
  for (const side of [-1,1]) {
    plate([side*.29,.02,-.02],[.12,.24,.54],champion?brass:tint,[0,0,side*.18])
    for (const z of [-.18,.04,.24]) p.cylinder([side*.35,.06,z],.027,.03,silver,'x',metal,8)
  }
  if (shape==='jester') {
    for (let n=0;n<9;n++) {
      const a=n*Math.PI*2/9
      pin([.28*Math.cos(a),-.14,.28*Math.sin(a)],[.39*Math.cos(a),.30,.39*Math.sin(a)],.03)
    }
    p.ring([0,.29,0],.39,.047,brass,'y')
    p.cylinder([0,-.26,0],.47,.14,tint,'y',metal,16)
  } else if (shape==='rex'||shape==='scorpion') {
    neck([0,.05,-.27],[0,.22,-.61],[0,shape==='rex'?.18:.62,-.80])
    if(shape==='rex') spike([0,.18,-.78],[0,.04,-1.09],.10,tint)
    else {
      neck([0,.62,-.80],[0,.85,-.55],[0,.84,-.25])
      spike([0,.84,-.25],[0,.54,-.10],.13,brass)
    }
  } else if (isAir) {
    for (let k=0;k<4;k++) {
      const r=.24-k*.036
      p.ball([0,.02,-.32-k*.15],[r,r*.85,.20],k%2?brass:tint,metal)
    }
    spike([0,0,-.79],[0,-.045,-1.08],.077,silver)
  }
  const hull=mount(body,'Riveted pressure hull')
  head.position.set(0,.15,.19)
  if (shape==='jester') {
    p.ball([0,.22,.03],[.33,.27,.25],'#c0c4bb',metal)
    p.ball([0,.18,.28],[.093,.086,.081],'#dd4b39',lacquer)
    for (const side of [-1,1]) {
      eye([side*.14,.28,.23]); plate([side*.135,.36,.215],[.18,.04,.056],gunmetal,[0,0,side*.33])
      neck([side*.13,.43,0],[side*.31,.63,-.04],[side*.48,.44,.02])
      p.ball([side*.48,.42,.02],[.075,.075,.075],brass)
    }
    for(let n=-2;n<=2;n++) plate([n*.056,.093+n*n*.009,.245],[.045,.056,.031],gunmetal)
  } else if (shape==='hydra') {
    for(const s of [-1,0,1]) {
      const y=s?.49:.72,x=s*.41
      neck([0,.04,-.16],[x*.73,y*.55,-.13],[x,y,.01]); jaws(x,y,.15,.93)
      spike([x,y+.07,.05],[x+s*.11,y+.32,-.07],.069,brass)
    }
  } else if (shape==='rex') {
    neck([0,-.13,-.12],[0,.32,-.12],[0,.48,.12]); jaws(0,.47,.27,1.55)
    for(const z of [-.43,-.23,-.03]) spike([0,.12,z],[0,.36,z-.09],.09)
  } else if(shape==='kraken'){
    p.ball([0,.20,-.10],[.39,.46,.31],tint,metal)
    p.ring([0,.48,-.10],.31,.036,brass,'y')
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7,x=.27*Math.cos(a),z=-.1+.22*Math.sin(a)
      spike([x,.49,z],[x*1.25,.76,z],.087)
    }
    for(const s of [-1,1]) eye([s*.15,.22,.17],.079)
  } else {
    const frog=shape==='frog'
    p.ball([0,.07,.13],[frog?.39:.25,frog?.17:.20,.26],tint,metal)
    for(const s of [-1,1]) {
      eye([s*(frog?.26:.15),frog?.22:.12,.29],frog?.082:.068)
      if(isAir) { pin([s*.10,.20,.16],[s*.19,.43,.34],.016); joint([s*.19,.43,.34],.029) }
    }
    if(frog) plate([0,.004,.34],[.52,.039,.078],brass)
  }
  mount(head,'Face, crest and optics')
  for(const s of [-1,1]) {
    const count=shape==='kraken'?4:shape==='scorpion'?3:1
    for(let k=0;k<count;k++) {
      const limb=new T.Group()
      limb.position.set(s*.24,-.06,.19-k*.23)
      body.add(limb)
      if(isAir) {
        const manta=shape==='manta'
        // A swept leading spar and tapered overlapping wing panels.
        for(let n=0;n<4;n++) plate([s*(.12+n*.17),.035*n,-n*(manta?.115:.047)],
          [.27,.064,(manta?.74:.41)-n*.08],n%2?gunmetal:tint,[0,s*-.33,s*.08])
        pin([0,.03,.25],[s*.80,.13,-.20],.038)
        const rotor=new T.Group()
        rotor.position.set(s*.48,.14,-.09)
        limb.add(rotor)
        mount(limb,'Wing spar and plates')
        for(let n=0;n<3;n++) {
          const a=n*Math.PI*2/3
          plate([.14*Math.cos(a),0,.14*Math.sin(a)],[.31,.018,.077],silver,[0,-a,0])
        }
        p.cylinder([0,0,0],.052,.060,brass)
        mount(rotor,'Turbine blades')
        rotors.push(rotor)
      } else {
        const multi=count>1, x=multi?.46:.24
        const mid=[s*x,multi?-.04:-.20,-.18], foot=[s*(x+.085),-.54,multi?.16:.06]
        neck([0,0,0],mid,foot)
        plate([foot[0],-.55,foot[2]],[multi?.16:.24,.09,.32],tint)
        if(shape==='scorpion' && !k) {
          p.ball([s*.32,.04,.32],[.18,.13,.21],tint,metal)
          for(const j of [-1,1]) spike([s*.32+j*.092,.04,.42],[s*.32+j*.06,.05,.69],.082)
        }
        for(const f of [-1,1]) spike([foot[0]+f*.05,-.54,foot[2]+.08],[foot[0]+f*.09,-.59,foot[2]+.26],.053)
        if(shape==='jester') p.cylinder([foot[0],-.46,0],.15,.17,gunmetal,'x',soft)
        mount(limb,'Pistons, greaves and claws')
      }
      limbs.push({limb,s,k})
    }
  }
  gun.position.set(shape==='hydra'||shape==='rex'||shape==='jester'?.36:0,.11,.48)
  const carriage=new T.Group(), reach=.54
  if(kind>=2) {
    carriage.position.set(0,.20,.05)
    body.add(carriage)
    mount(carriage,'Breech carriage',carriageRails(p,reach))
  }
  gun.scale.setScalar(.83)
  const weapon=mount(gun,'Rival weapon',assembleWeapon(p,build.weapon))
  const local=new T.Vector3(), world=new T.Vector3()
  const scars=new ImpactScars(body)
  for(const geo of cache.values()) geo.dispose()
  const getPartPosition=(id,out=new T.Vector3()) => {
    if(id==='chassis') return group.worldToLocal(body.localToWorld(out.set(0,.08,.12)))
    if(id==='weapon') return group.worldToLocal(weapon.localToWorld(out.set(0,0,toolReach[kind])))
    return group.worldToLocal(head.localToWorld(out.set(0,id==='brain'?.32:.1,.22)))
  }
  function update({time=0,move=0,wheelLeft=0,look=0,toolAim,toolContact,fire=0,windup=0,hit=0,damage=0,wreck=0}={}) {
    const groundMotion=Math.min(1,move*2)
    body.position.y=.67+.035*Math.sin(time*9)*groundMotion
    body.rotation.z=.065*hit
    body.scale.set(1+wreck*.14,1-.13*damage-.36*wreck,1-damage*.06)
    head.rotation.y=.32*Math.sin(look)
    head.rotation.x=.09*windup-.12*fire
    for(const {limb,s,k} of limbs) {
      const phase=wheelLeft*6+(s>0?Math.PI:0)+k*1.9
      if(isAir) limb.rotation.z=s*(.045+.08*Math.sin(time*6))
      else {
        limb.rotation.x=Math.sin(phase)*.36*groundMotion
        limb.position.y=-.06+Math.max(0,Math.cos(phase))*.12*groundMotion
      }
    }
    for(const rotor of rotors) rotor.rotation.y=time*28
    const aim=kind<2?toolContact:toolAim
    gun.rotation.set(0,0,0)
    if(kind>=2) {
      aimCarriage(carriage,gun,reach,aim && body.worldToLocal(local.copy(aim)),look)
      gun.scale.z=.83
    }
    if(aim){
      body.worldToLocal(local.copy(aim)).sub(gun.position)
      if(kind>=2) gun.scale.z=Math.max(.05,Math.min(.83,(local.length()-.018)/toolReach[kind]))
      gun.rotation.set(-Math.atan2(local.y,Math.hypot(local.x,local.z)),Math.atan2(local.x,local.z),0,'YXZ')
    } else if(kind===1) gun.rotation.x=-.45-.72*windup
    if(kind<2 && weapon.morphTargetInfluences) {
      const travel=aim ? local.length()/.83-toolReach[kind] : slideTravel[kind]*.33
      const reach=Math.max(0,Math.min(1,travel/slideTravel[kind]))
      weapon.morphTargetInfluences[0]=reach*Math.min(1,fire)
      weapon.position.z=Math.max(-toolReach[kind],Math.min(0,travel))*fire
      if(kind===1) weapon.morphTargetInfluences[1]=Math.min(1,windup+fire)
    }
  }
  return {group,update,getPartPosition,weaponAssembly:gun,shadowParts:()=>parts,
    getToolRay(origin,dir) {
      weapon.localToWorld(origin.set(0,0,toolReach[kind]+(kind<2?(weapon.morphTargetInfluences?.[0]||0)*slideTravel[kind]:0)))
      dir.set(0,0,1).transformDirection(gun.matrixWorld)
    },
    lensView(origin,target,subject) {
      head.localToWorld(origin.set(0,.23,.54))
      subject.group.localToWorld(subject.getPartPosition('lens',world))
      target.copy(world)
    },
    scar:(angle,amount)=>scars.strike(hull,angle,amount),
    clearScars:()=>scars.clear(),
    setFinishMaterial(finish=material){for(const {node} of parts) node.material=finish},
    setArenaDetail(){},releaseArenaSkin(){},
    dispose(){scars.dispose();group.removeFromParent();for(const {geometry} of parts) geometry.dispose();releaseSurfaceMaterial()}
  }
}
