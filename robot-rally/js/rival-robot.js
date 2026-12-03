import { aimCarriage, carriageRails } from './gun-carriage.js'
import * as T from '../vendor/three.module.js'
import { Parts } from './robot.js'
import { buildGoldback } from './goldback.js'
import { pressing } from './pressed-steel.js'
import { finishes, shield, ram, hose, rivet } from './metalwork.js'
import { acquireSurfaceMaterial, releaseSurfaceMaterial } from './surface-batch.js'
import { assembleWeapon, slideTravel, toolReach } from './foundry-hardware.js'
import { ImpactScars } from './impact-scars.js'
import { weaponKind } from './catalog.js'

const {metal,lit} = finishes
const gunmetal='#30383d', silver='#a2abac', brass='#996848', hot='#ff5328'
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
  function casting(name,at,width,height,depth,color=tint,sweep=0) {
    pressing(p,name,at,[
      [-height*.5,width*.68,depth*.72,0],[-height*.29,width,depth,0],
      [height*.23,width*.90,depth*.82,sweep*.45],[height*.5,width*.48,depth*.46,sweep]
    ],color,{segments:8,exponent:.70})
  }
  function eye(at,r=.06,slope=0) {
    plate(at,[r*3.8,r*1.2,r],gunmetal,[0,0,slope])
    p.block([at[0],at[1],at[2]+r*.5],[r*3.2,r*.42,r*.28],.006,hot,lit,[0,0,slope])
  }
  // Rolled lips and hard creases read under a moving ring light even at tablet resolution.
  function fold(at,w,h,depth,color=tint,tilt=0) {
    const outline=[[-.49,.14],[-.37,.50],[.31,.43],[.5,.16],[.32,-.26],[.06,-.51],[-.38,-.32]]
    const coords=outline.map(([x,y])=>[w*(x*Math.cos(tilt)-y*Math.sin(tilt)),h*(x*Math.sin(tilt)+y*Math.cos(tilt))])
    shield(p,'boss',coords,at,depth,[0,h*.09,depth*.48],color,metal)
  }
  function neck(a,b,c) {
    ram(p,a,b,.083,gunmetal); joint(b,.090); ram(p,b,c,.094,tint)
    const offset=a[0]<0?-.067:.067
    pin([a[0]+offset,a[1],a[2]], [b[0]+offset,b[1],b[2]],.026)
    joint(c,.084)
  }
  function jaws(x,y,z,size) {
    casting("jaw",[x,y,z],.19*size,.22*size,.27*size,tint,-.062*size)
    plate([x,y-.13*size,z-.012],[.27*size,.055*size,.34*size],brass,[.16,0,0])
    for (const side of [-1,1]) {
      fold([x+side*.115*size,y+.018*size,z+.157*size],.145*size,.113*size,.039*size,gunmetal,side*.18)
      eye([x+side*.13*size,y+.055*size,z+.15*size],.036*size,side*.28)
      spike([x+side*.13*size,y+.074*size,z-.065*size],[x+side*.24*size,y+.21*size,z-.24*size],.078*size,gunmetal)
      for (const f of [-.078,-.002,.074,.15,.218]) {
        const at=[x+side*.12*size,y-.064*size,z+f*size]
        spike(at,[at[0],at[1]-(f>.20?.107:.073)*size,at[2]],.028*size,silver)
      }
    }
  }
  const reaper=shape==='jester'
  let hull, shrimp
  if(shape==='shrimp') {
    shrimp=buildGoldback(p,body,head,mount)
    hull=shrimp.hull
  } else {
    casting('keel',[0,0,0],reaper?.33:.40,reaper?.62:.40,isAir?.60:.46,gunmetal)
    for (const side of [-1,1]) {
      for(let rib=0;rib<3;rib++){
        const z=.22-rib*.21
        plate([side*.195,.14,z],[.36,.13,.24],rib===1?gunmetal:tint,[-.26,side*.08,side*-.28])
        p.cylinder([side*.33,.14,z],.024,.035,silver,'x',metal,8)
      }
      pin([side*.24,-.16,.33],[side*.27,.13,-.30],.036)
    }
    for(const side of [-1,1]){
      fold([side*.209,.06,.343],.37,reaper?.34:.25,.075,side<0?tint:gunmetal,side*-.20)
      rivet(p,side*.30,.13,.359,.024)
      for(let i=0;i<3;i++) plate([side*(.11+i*.045),.02,.377],[.021,.104,.018],silver,[.05,0,side*.26])
    }
    hull=mount(body,'Overlapping hull and keel')
    if (shape==='jester') {
      for(const side of [-1,1]){
        casting('pauldron',[side*.39,.23,-.07],.24,.31,.24,tint)
        fold([side*.405,.22,.117],.40,.32,.085,gunmetal,side*-.22)
        for(let k=0;k<3;k++) plate([side*(.27+.057*k),.30,.135],[.028,.074,.023],brass,[0,0,-.38])
        hose(p,[[side*.24,.24,.13],[side*.31,.05,.15],[side*.39,-.06,.08]],.024)
        p.cylinder([side*.26,.27,-.23],.074,.43,gunmetal,'y',metal,10)
        p.ring([side*.26,.49,-.23],.064,.017,silver,'y')
      }
    } else if (shape==='rex'||shape==='scorpion') {
      neck([0,.05,-.27],[0,.22,-.61],[0,shape==='rex'?.18:.62,-.80])
      if(shape==='rex') {
        spike([0,.18,-.78],[0,.04,-1.09],.11,gunmetal)
        for(let k=0;k<4;k++) casting('tail armor',[0,.11+.025*k,-.33-.137*k],.20-k*.027,.17,.133,tint)
      }
      else {
        for(let k=0;k<4;k++) casting('tail knuckles',[0,.14+k*.13,-.45-k*.10],.16-k*.012,.19,.123,tint)
        neck([0,.62,-.80],[0,.85,-.55],[0,.84,-.25])
        casting('stinger head',[0,.84,-.30],.165,.17,.20,gunmetal)
        spike([0,.84,-.25],[0,.49,-.055],.13,silver)
      }
    } else if (isAir) {
      for (let k=0;k<4;k++) {
        const r=.24-k*.036
        casting('abdomen',[0,.02,-.32-k*.15],r,r*1.46,.21,k%2?gunmetal:tint,-.03)
      }
      spike([0,0,-.79],[0,-.045,-1.08],.077,silver)
    }
    if(p.pieces.length) mount(body,'Spine, stinger or exhaust assembly')
    head.position.set(0,.15,.19)
    if (shape==='jester') {
      casting('warden helmet',[0,.24,.035],.224,.38,.225,gunmetal)
      fold([0,.35,.171],.31,.20,.052,silver)
      plate([0,.222,.235],[.044,.087,.061],gunmetal,[-.32,0,0])
      for(const side of [-1,1]){
        eye([side*.084,.27,.207],.045,side*.23)
        plate([side*.092,.32,.17],[.19,.059,.13],silver,[.28,0,side*.24])
        plate([side*.124,.16,.15],[.082,.15,.13],tint,[.28,0,-side*.2])
      }
      for(let i=-2;i<=2;i++) plate([i*.037,.157,.218],[.017,.112,.023],silver)
    } else if (shape==='hydra') {
      for(const s of [-1,0,1]) {
        const y=s<0?.46:s>0?.59:.76,x=s*.47
        neck([0,.04,-.16],[x*.73,y*.55,-.13],[x,y,.01]); jaws(x,y,.15,.93)
        fold([x,y*.66,-.01],.24,.30,.052,gunmetal,s*.21)
        spike([x,y+.07,.05],[x+s*.13,y+.38,-.16],.084,brass)
        mount(head,'Armored dragon neck')
      }
    } else if (shape==='rex') {
      neck([0,-.13,-.12],[0,.32,-.12],[0,.48,.12]); jaws(0,.47,.27,1.55)
      fold([0,.22,.073],.31,.31,.061,tint)
      for(const z of [-.43,-.23,-.03]) spike([0,.12,z],[0,.36,z-.09],.09)
    } else if(shape==='kraken'){
      casting('siege shell',[0,.20,-.11],.44,.56,.46,gunmetal,-.14)
      for(let band=0;band<3;band++) fold([0,.12+band*.073,.32-band*.060],.68-band*.049,.22,.071,band===1?gunmetal:tint)
      for(const side of [-1,1]){
        for(let i=0;i<3;i++) spike([side*.30,.25,-.28+i*.20],[side*(.65-i*.028),.46,-.44+i*.20],.092,gunmetal)
        spike([side*.19,.12,.18],[side*.29,-.08,.54],.097,silver)
        eye([side*.14,.28,.233],.057,side*.24)
      }
    } else {
      const mantis=shape==='frog'
      casting('sensor cowl',[0,.09,.15],mantis?.31:.24,.25,mantis?.22:.36,gunmetal,-.1)
      for(const side of [-1,1]){
        eye([side*.13,.12,mantis?.32:.42],.039,side*.30)
        if(mantis){
          const elbow=[side*.56,.39,.15],hook=[side*.68,.10,.54]
          neck([side*.18,.01,0],elbow,hook)
          fold([elbow[0],.33,.22],.19,.25,.067,tint,side*.37)
          for(let j=0;j<4;j++) spike([side*(.60+j*.020),.27-j*.048,.32+j*.055],[side*(.52+j*.023),.16-j*.051,.39+j*.055],.044,silver)
          spike(hook,[side*.48,-.10,.64],.094,silver)
          mount(head,'Sickle forearm')
        } else {
          spike([side*.13,.16,-.08],[side*.36,.40,-.47],.079,tint)
        }
      }
    }
    if(p.pieces.length) mount(head,'Crest and recessed optics')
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
          if(manta) {
            // One broad swept wing, with a triangular leading edge, sawtooth trailing edge and two skin seams.
            const outline=[[0,.28],[s*.31,.21],[s*1.13,-.66],[s*.60,-.49],[s*.63,-.62],[s*.26,-.42],[0,-.43]]
            const start=p.pieces.length
            shield(p,'delta wing',outline,[0,0,0],.052,[s*.32,-.10,.075],tint,metal)
            const tilt=new T.Matrix4().makeRotationX(-Math.PI/2)
            p.pieces[start].matrix.premultiply(tilt)
            pin([s*.15,.090,-.16],[s*.76,.069,.40],.017)
          }
          else {
            p.ring([s*.48,.142,-.09],.238,.045,gunmetal,'y')
            spike([s*.26,.06,-.29],[s*.42,.18,-.77],.095,tint)
          }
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
          fold([mid[0],mid[1]+.045,mid[2]+.088],multi?.145:.25,multi?.18:.25,.061,gunmetal,s*.22)
          if(!multi){
            fold([s*(x+.035),-.38,.015],.205,.33,.068,tint,s*.14)
            ram(p,[s*.08,-.01,.05],[s*(x-.04),-.35,.06],.062,gunmetal)
          } else {
            const knee=[s*(x-.05),.10,-.07]
            fold([s*.26,.035,-.025],.28,.18,.061,tint,s*.28)
            pin([s*.10,.04,.06],knee,.033)
          }
          plate([foot[0],-.55,foot[2]],[multi?.16:.24,.09,.32],tint)
          if(shape==='scorpion' && !k) {
            casting('pincer',[s*.36,.045,.36],.21,.24,.24,gunmetal)
            fold([s*.36,.064,.51],.33,.19,.060,tint)
            for(const j of [-1,1]) spike([s*.32+j*.092,.04,.42],[s*.35+j*.07,.05,.79],.119)
          }
          for(const f of [-1,1]) spike([foot[0]+f*.05,-.54,foot[2]+.08],[foot[0]+f*.09,-.59,foot[2]+.26],.053)
          if(reaper) casting('greave',[s*.24,-.35,-.04],.13,.30,.135,tint)
          mount(limb,'Pistons, greaves and claws')
        }
        limbs.push({limb,s,k})
      }
    }
  }
  gun.position.set(shape==='hydra'||shape==='rex'||shape==='jester'?.36:0,.11,.48)
  const carriage=new T.Group(), reach=shape==='manta'?.81:.69
  const grip=new T.Group()
  if(reaper) {
    grip.position.set(.39,.21,.04)
    body.add(grip)
    neck([0,0,0],[.14,-.20,.14],[.13,-.12,.40])
    casting('bracer',[.135,-.14,.31],.10,.14,.15,tint)
    plate([.13,-.10,.40],[.15,.12,.14],gunmetal)
    mount(grip,'Firing arm and grip')
    for(const side of [-1,1]) plate([-.82+side*.052,-.12,.30],[.053,.14,.22],silver)
    neck([-.76,.02,-.03],[-.89,-.22,.03],[-.82,-.13,.28])
    mount(body,'Grappling arm')
  } else if(!shrimp && kind>=2 && !isAir) {
    const anchor=({
      rex:[0,.36,.68],hydra:[0,.625,.40],scorpion:[0,.04,.49],
      kraken:[0,.10,.41],frog:[-.46,.11,.49]
    })[shape]
    head.add(grip)
    grip.position.fromArray(anchor)
    p.block([0,-.01,-.09],[.20,.14,.23],.025,gunmetal,metal)
    for(const side of [-1,1]) p.cylinder([side*.094,0,0],.055,.032,silver,'x',metal,10)
    mount(grip,'Jaw and limb weapon lug')
  } else if(!shrimp && kind>=2) {
    const height=-.26
    carriage.position.set(0,height,-.12)
    p.cylinder([0,height+.08,-.12],.104,.16,gunmetal,'y',metal,12)
    mount(body,'Ventral turret bearing')
    body.add(carriage)
    mount(carriage,'Rotating gun cradle',carriageRails(p,reach))
  }
  gun.scale.setScalar(.83)
  function strikingHead() {
    const casing=gunmetal
    ram(p,[0,0,.065],[0,0,.42],.072,gunmetal)
    if(kind===1) {
      // Forked sledge head on the same articulated crank as the shop hammer.
      for(const side of [-1,1]){
        const x=side*.12
        p.cylinder([x,0,.47],.125,.175,casing,'x',metal,10)
        plate([side*.211,0,.47],[.048,.17,.18],silver,[.16,0,0])
        spike([x,.05,.45],[x,.095,.657],.077,casing)
      }
      fold([0,-.013,.51],.26,.20,.068,casing)
    } else {
      p.cylinder([0,0,.37],.12,.28,gunmetal,'x',metal,12)
      for(const side of [-1,1]){
        p.cylinder([side*.144,0,.37],.092,.026,silver,'x',metal,10)
        spike([side*.086,.02,.401],[side*.074,.04,.538],.060,silver)
        fold([side*.065,-.061,.42],.14,.10,.043,casing)
      }
    }
  }
  const weapon=shrimp ? null : mount(gun,'Rival weapon',assembleWeapon(p,build.weapon,strikingHead))
  const shutters=[]
  if(champion) for(const side of [-1,1]){
    casting('shutter',[0,0,0],.115,.19,.35,gunmetal)
    for(const z of [-.18,0,.18]) p.block([side*.111,.006,z],[.021,.076,.039],.004,hot,lit)
    const shutter=mount(body,'Locking armor shutter')
    shutter.position.set(side*.37,.13,0)
    shutters.push({side,shutter})
  }
  const local=new T.Vector3(), world=new T.Vector3()
  const scars=new ImpactScars(body)
  for(const geo of cache.values()) geo.dispose()
  const getPartPosition=(id,out=new T.Vector3()) => {
    if(id==='chassis') return group.worldToLocal(body.localToWorld(out.set(0,.08,.12)))
    if(id==='weapon' && shrimp) return group.worldToLocal(shrimp.tip(out))
    if(id==='weapon') return group.worldToLocal(weapon.localToWorld(out.set(0,0,toolReach[kind])))
    return group.worldToLocal(head.localToWorld(out.set(0,id==='brain'?.32:.1,.22)))
  }
  function update({time=0,move=0,wheelLeft=0,look=0,toolAim,toolContact,fire=0,windup=0,hit=0,damage=0,wreck=0,locked=false,curl=0,hand=1}={}) {
    scars.swing(time,damage)
    const groundMotion=Math.min(1,move*2)
    body.position.y=.67+.035*Math.sin(time*9)*groundMotion
    body.rotation.z=.065*hit
    body.scale.set(1+wreck*.14,1-.13*damage-.36*wreck,1-damage*.06)
    if(shrimp) {
      body.position.y=.707+.088*curl
      body.scale.multiplyScalar(1.20)
      body.rotation.x=-.09*curl
      shrimp.update(time,move,curl,fire,windup,hand,toolContact)
    }
    head.rotation.y=(shrimp?.10:.32)*Math.sin(look)
    head.rotation.x=.09*windup-.12*fire
    for(const {limb,s,k} of limbs) {
      const phase=wheelLeft*6+(s>0?Math.PI:0)+k*1.9
      if(isAir) limb.rotation.z=s*(.045+.08*Math.sin(time*6))
      else {
        limb.rotation.x=Math.sin(phase)*.36*groundMotion
        limb.position.y=-.06+Math.max(0,Math.cos(phase))*.12*groundMotion
      }
    }
    for(const {side,shutter} of shutters) {
      shutter.rotation.z=side*(locked?.06:.72)
      shutter.position.y=locked?.015:.13
    }
    for(const rotor of rotors) rotor.rotation.y=time*28
    if(shrimp) return
    const aim=kind<2?toolContact:toolAim
    gun.rotation.set(0,0,0)
    if(reaper) {
      grip.rotation.x=-.15-.12*windup+.12*fire
      grip.updateMatrix()
      gun.position.set(.13,-.042,.40).applyMatrix4(grip.matrix)
    } else if(!shrimp && kind>=2 && !isAir) {
      body.worldToLocal(grip.localToWorld(gun.position.set(0,0,0)))
    } else if(kind>=2) {
      aimCarriage(carriage,gun,reach,aim && body.worldToLocal(local.copy(aim)),look)
      gun.scale.z=.83
    }
    if(aim){
      body.worldToLocal(local.copy(aim)).sub(gun.position)
      if(kind>=2) gun.scale.z=Math.max(.05,Math.min(.83,(local.length()-.018)/toolReach[kind]))
      gun.rotation.set(-Math.atan2(local.y,Math.hypot(local.x,local.z)),T.MathUtils.clamp(Math.atan2(local.x,local.z),!isAir&&kind>=2?-1.12:-Math.PI,!isAir&&kind>=2?1.12:Math.PI),0,'YXZ')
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
      if(shrimp){shrimp.tip(origin);shrimp.direction(dir);return}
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
