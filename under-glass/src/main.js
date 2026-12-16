import {prepareFields,compactLeaves} from './prepare.js'
import {pressureScale} from './resolution.js'
import {THREE,damp} from './core.js'
import {device,studio,loadPictures} from './renderer.js'
import {lightingFor,canUseBlocks} from './atlas.js'
import {loadGloss} from './transport.js'
import {loadCoverage} from './coverage.js'
import {loadReturns} from './returns.js'
import {plantScene,loadOrder} from './order.js'
import {airLight,plantingLight} from './light-sets.js'
import {loadStrata,grainHash} from './strata.js'
import {loadOcclusion,bedMeshes} from './occlusion.js'
import {Habitat} from './habitat.js'
import {buildTank} from './landscape.js'
import {plantings,suitScale} from './space.js'
import {Currents} from './currents.js'
import {Diver} from './diver.js'
import {buildDiver} from './suit.js'
import {Colony} from './colony.js'
import {makeShrimp} from './shrimp.js'
import {Raft} from './raft.js'
import {Gravel} from './gravel.js'
import {particles} from './particles.js'
import {View} from './camera.js'
import {controls} from './controls.js'
import {words,readLanguage} from './panels.js'
import {acoustics} from './sound.js'

readLanguage()
const canvas=document.querySelector('#ocean'),loading=document.querySelector('#loading')
function status(text,failed=false){
  loading.classList.remove('done')
  loading.querySelector('span').textContent=text
  loading.querySelector('progress').hidden=failed
}
const assetURLs=['assets/aquanaut.png','assets/biotope.png','assets/thallus.png','assets/minerals.png']
function breathe(){
  return globalThis.scheduler?.yield?.()??new Promise(done=>setTimeout(done,0))
}
async function start(){
  const orderTask=loadOrder().catch(()=>null)
  const construction=prepareFields(orderTask)
  // The server sends just one family of probe grids. Portable pages
  // resolve this flag at build time so they too embed only one family.
  const small=compactLeaves()
  const field=typeof __FIELD_FILE__==='string'?__FIELD_FILE__
    :small?'assets/mobile-transport.bin':'assets/transport.bin'
  const indoor=typeof __OPEN_FILE__==='string'?__OPEN_FILE__
    :small?'assets/mobile-open-transport.bin':'assets/open-transport.bin'
  const renderer=device(canvas)
  const copies=typeof __NATIVE_LIGHT__==='boolean'&&!__NATIVE_LIGHT__?[]
    :['assets/gpu-transport.bin','assets/gpu-open-transport.bin']
  const gpu=small&&copies.length>0&&canUseBlocks(renderer)
  const [textures,lighting,gloss,occlusion,coverage,inside,water,mirror,order,returns,strata]=await Promise.all([
    loadPictures(assetURLs),
    lightingFor(renderer,gpu,field,copies[0]),
    loadGloss(small?'assets/mobile-gloss.bin':'assets/gloss.bin'),
    loadOcclusion(),loadCoverage().catch(()=>null),
    loadOcclusion(small?'assets/mobile-open-canopy.bin':'assets/open-canopy.bin'),
    lightingFor(renderer,gpu,indoor,copies[1]),
    loadGloss(small?'assets/mobile-open-gloss.bin':'assets/open-gloss.bin'),orderTask,loadReturns().catch(()=>null),
    loadStrata().catch(()=>null),construction.ready
  ])
  status(words("正在建造缸體與底床…","Shaping the aquarium…"))
  const fx=studio(renderer,textures,lighting,gloss)
  const shaders=fx.preheat()
  await breathe()
  const world=new Habitat()
  world.currents=new Currents(world)
  fx.uniforms.currentTop.value=world.currents.surface
  await breathe()
  const shell=await construction.tank
  const scenery=buildTank(fx.scene,world,fx,shell)
  status(words("正在展開水草…","Growing the plants…"))
  await breathe()
  const packet=await construction.planting
  const {dense,sparse,feedingSites}=plantScene(world,fx,scenery,order,packet)
  status(words("正在調整水下光線…","Lighting the aquarium…"))
  await breathe()
  const switchLight=plantingLight(fx,scenery,dense,sparse,occlusion,inside)
  fx.cluster(dense,coverage,sparse,returns)
  // Each of these tables was fetched into its own ArrayBuffer. The
  // drawing batches, visibility routes and mineral textures now own
  // their copies. Release the inputs before allocating the GPU copies.
  if(fx.storage.release){
    const staging=[occlusion?.data,occlusion?.incident,inside?.data,inside?.incident,coverage?.mask,returns?.mask]
    // The indexed mobile format unpacks incident radiance separately.
    // Visibility and radiance share one allocation in full precision.
    for(const a of staging)if(a?.buffer.byteLength)a.buffer.transfer?.(0)
  }
  await breathe()
  fx.light([...scenery,...dense.shapes],world.grains)
  const switchField=airLight(fx,water,mirror)
  const plants=plantings(fx,dense,sparse,open=>{switchLight(open);switchField(open)})
  await breathe()
  if(strata&&strata.key===grainHash(bedMeshes(fx.scene)))world.strata=strata
  const gravel=new Gravel(world)
  gravel.mount(fx.scene,fx)
  const sprig=new Raft(world)
  sprig.mount(fx)
  const player=new Diver(world,suitScale)
  const human=buildDiver(fx.scene,fx.suit,fx.visor)
  const colony=new Colony(world,player,feedingSites,gravel)
  const shrimp=makeShrimp(fx.scene,fx,colony.animals,scenery,world,gravel)
  const current=particles(fx,world)
  const view=new View(fx,world,player,colony,human.model,gravel,sparse.clearSight,scenery[0],shrimp.footholds.cover)
  // Bring the interior into GPU memory before handing control to the
  // explorer. This is a hidden draw at a tiny resolution. No time passes,
  // no actors move and no simulation events are consumed.
  const release=await shaders
  await breathe()
  fx.resize(96,64,1,'smooth')
  plants.choose(true)
  const preparation=view.frame(0,false)
  shrimp.update(fx.camera,0)
  fx.draw({...preparation,t:0,diver:player,model:human.model,world,animals:colony.animals,prime:true})
  view.pane(0)
  plants.choose(false)
  release?.()
  await breathe()
  const sound=acoustics()
  const input=controls(view,player,sound,fx)
  let scale=1,previous=0,t=0,daylight=1,headlight=0,lastStats=0,delivered=0,clocks=0,active=0,fast=0,quality=''
  let needsSize=true,first=true,paused=false
  function resize(){needsSize=true}
  function event(name,p,power){
    current.event(name,p,power)
    sound.event(name,p,power)
  }
  function draw(frame){
    const full=input.panel.quality==='ultra'
    fx.draw({...frame,t,diver:player,model:human.model,world,animals:colony.animals,lamp:headlight,daylight,full})
    if(input.paused)input.panel.status()
  }
  function tick(elapsed){
    const dt=Math.min(elapsed,.12)
    const keys=input.read(dt)
    plants.choose(view.mode!=='tank')
    // Bound the longest step, not the number of frames. Slightly late
    // frames should not force a second full solver pass and make the
    // following frame even later. The wake has its own 30 Hz fixed clock.
    const moving=keys.moving||player.vel.lengthSq()>.6||player.climbing
    const rate=view.observing&&!moving?30:42
    const steps=Math.max(1,Math.ceil(dt*rate-.015))
    const h=dt/steps
    for(let i=0;i<steps;i++){
      t+=h
      for(const pad of world.pads)pad.advance(h)
      player.integrate(h,t,keys,event)
      human.animate(h,t,player,colony.animals)
      world.currents.tick(h,t,player,colony.animals)
      gravel.tick(h,player,colony.animals)
      colony.tick(h,t,player,gravel)
      plants.update(h,t,player,colony.animals)
      sprig.advance(h,t,player,colony.animals)
    }
    current.update(dt,t,player,colony.animals)
    headlight=damp(headlight,input.lamp?1:0,11,dt)
    daylight=damp(daylight,input.panel.night?0:1,4.7,dt)
    const frame=view.frame(dt,keys.moving)
    plants.clearSight(view,dt)
    shrimp.update(fx.camera,t)
    sound.update(player.thrust)
    input.refresh(dt)
    draw(frame)
  }
  function render(now){
    const elapsed=previous?Math.max(0,(now-previous)*.001):0
    previous=now
    if(fx.busy){paused=true;requestAnimationFrame(render);return}
    if(quality!==input.panel.quality){
      quality=input.panel.quality
      scale=1
      fast=clocks=0
      needsSize=true
    }
    if(needsSize||paused){delivered=fx.output.delivered;active=clocks=0}
    const redraw=needsSize
    if(needsSize){
      fx.resize(window.visualViewport?.width||innerWidth,window.visualViewport?.height||innerHeight,scale,input.panel.quality)
      needsSize=false
    }
    if(!document.hidden&&(!input.paused||redraw)){
      if(input.paused&&!first){
        // Recompose a paused frame without advancing bodies, jetpack or AI.
        daylight=input.panel.night?0:1
        const frame=view.frame(0,false)
        plants.clearSight(view,0)
        shrimp.update(fx.camera,t)
        draw(frame)
      }else tick(paused?0:elapsed)
      if(first){
        first=false
        loading.classList.add('done')
      }else if(!input.paused&&!paused&&elapsed>0){
        clocks+=elapsed
        // Report the entire interval. Keep a single background pause
        // from reducing the raster size when frame pacing has recovered.
        active+=Math.min(elapsed,.24)
        if(active>2.5){
          const current=fx.output.delivered
          lastStats=(current-delivered)/clocks
          fx.output.fps=lastStats
          const [next,streak]=pressureScale(scale,quality,(current-delivered)/active,fast)
          delivered=current
          fast=streak
          if(scale!==next){scale=next;resize()}
          active=clocks=0
        }
      }
    }
    paused=input.paused||document.hidden
    requestAnimationFrame(render)
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    sound.pause(true)
    status(words('正在恢復蝦缸…','Restoring the aquarium…'))
  })
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
  window.addEventListener('resize',resize)
  window.visualViewport?.addEventListener('resize',resize)
  document.addEventListener('visibilitychange',()=>{
    previous=0
    sound.pause(document.hidden||input.paused)
  })
  fx.output.changed=resize
  fx.output.detect()
  render(0)
}
start().catch(error=>{
  console.error(error)
  status(words('無法啟動。請確認瀏覽器已啟用 WebGL 2，再重新載入。','Could not start the dive. Check that WebGL 2 is enabled and reload.'),true)
})
