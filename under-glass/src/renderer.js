import {marks} from './leaf-marks.js'
import {hazeGrid} from './haze-grid.js'
import {leafRanges} from './leaf-ranges.js'
import {leafPass} from './leaf-pass.js'
import {footprint} from './tarsi.js'
import {linkStrips} from './strips.js'
import {restingShadows} from './resting.js'
import {asset,embedded} from './archive.js'
import {airlift} from './airlift.js'
import {compactLeaves} from './prepare.js'
import {fitField,immutable} from './transport.js'
import {spotMeter} from './meter.js'
import {pixelRatio} from './resolution.js'
import {weaveTexture} from './weave.js'
import {THREE,vec,up,TOP,sin,cos,PI,min,max,sat,stations,abs} from './core.js'
import {waterTexture,irradiance} from './light.js'
import {lenses} from './optics.js'
import {stationPass} from './coverage.js'
import {reflectedPlants} from './returns.js'
import {closeGrains} from './grain-lod.js'
import {reflectedGravel} from './indirect-mesh.js'
import {finishes} from './finishes.js'
import {interior} from './interior.js'
import {packRelief} from './relief-upload.js'
import {leafLights} from './leaf-lights.js'
import {interleaveLeaves} from './leaf-upload.js'
import {refineSprigs} from './branchlets.js'
import {groupShoots} from './shoals.js'
import {mirrors} from './mirrors.js'
import {frameScale,lensTexture} from './calibration.js'
import * as code from './shaders.js'
import {probeDepth} from './picking.js'
import {stills} from './photograph.js'
import {lensFilm} from './lens-film.js'
import {temporal} from './temporal.js'
import {presentation} from './display.js'
import {captureFragment,reflectiveLamp} from './reflective.js'

export function device(canvas){
  const renderer=new THREE.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
  if(!renderer.capabilities.isWebGL2)throw new Error('WebGL 2 is required')
  renderer.debug.onShaderError=(gl,p,v,f)=>{throw new Error(gl.getShaderInfoLog(v)+'\n'+gl.getShaderInfoLog(f)+'\n'+gl.getProgramInfoLog(p))}
  return renderer
}

export function studio(renderer,textures,lighting,gloss){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const half=hdr?THREE.HalfFloatType:THREE.UnsignedByteType
  const gl=renderer.getContext()
  const volumeLimit=gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)
  fitField(lighting,volumeLimit)
  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(55,1,.03,160)
  const storage={compact:compactLeaves(),release:true}
  const chain=storage.compact?linkStrips(renderer):null
  const leafVertex=storage.compact?{PACKED_LEAF:1,TIGHT_LEAF:1}:{}
  let foliage,grains,coverage,returns,planted,open,sectors,farGravel
  function visibility(camera,station=false){
    foliage?.cull(camera)
    sectors?.cull(camera,station)
  }
  function cluster(plants,cache,room,masks){
    foliage=planted=groupShoots(scene,plant,plants,storage)
    farGravel=reflectedGravel(scene,aggregate)
    returns=reflectedPlants(planted,plant,plants,masks,storage.release,chain?.prepare)
    coverage=stationPass(scene,{solid,aggregate,plant},cache,plants,storage.release,chain?.prepare)
    planted.springs=plants.springs
    planted.lightBound=plants.lightBound
    if(room){
      open=groupShoots(new THREE.Scene(),plant,room,storage)
      open.springs=room.springs
      open.lightBound=room.lightBound
      refineSprigs(open,room.byID,storage)
      open.trim=leafRanges(open.batches)
      for(const {object} of open.batches){
        object.visible=false
        scene.add(object)
      }
    }
  }
  function selectOpen(interior){
    const next=interior?open:planted
    if(!next||next===foliage)return
    for(const {object} of foliage.batches)object.visible=false
    foliage=next
    uniforms.leafTable.value=next.lightTable||null
    uniforms.marks.value=next.marks||null
    foliage.all()
    leafStamp=-Infinity
    reflections.invalidate()
  }
  const reflections=mirrors(renderer,scene,half,camera=>{
    visibility(camera)
    farGravel?.cull(camera)
  })
  const target=new THREE.WebGLRenderTarget(2,2,{
    samples:min(renderer.capabilities.maxSamples,4),
    type:half,depthTexture:new THREE.DepthTexture(2,2,THREE.UnsignedIntType)
  })
  const selectVisible=probeDepth(renderer,target.depthTexture)
  const acrylicTarget=new THREE.WebGLRenderTarget(2,2,{
    samples:min(renderer.capabilities.maxSamples,4),type:half,depthBuffer:true
  })
  let acrylic
  // These three passes sample depth only. A single-channel attachment
  // saves three bytes of colour storage per shadow texel.
  const shadowType=storage.compact?THREE.UnsignedShortType:THREE.UnsignedIntType
  const sunTarget=new THREE.WebGLRenderTarget(2304,1664,{format:THREE.RedFormat,depthTexture:new THREE.DepthTexture(2304,1664,shadowType)})
  const actorTarget=new THREE.WebGLRenderTarget(1728,1248,{format:THREE.RedFormat,depthTexture:new THREE.DepthTexture(1728,1248,shadowType)})
  // Leaves move much more slowly than a flicking tail. Render their
  // silhouettes independently and retain full precision between frames.
  const foliageTarget=actorTarget.clone()
  foliageTarget.depthTexture=new THREE.DepthTexture(1728,1248,shadowType)
  const copyDepth=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{leafMap:{value:foliageTarget.depthTexture}},
    vertexShader:code.screen,
    fragmentShader:'uniform sampler2D leafMap; void main(){gl_FragDepth=texelFetch(leafMap,ivec2(gl_FragCoord.xy),0).r;gl_FragColor=vec4(1.);}',
    depthFunc:THREE.AlwaysDepth,colorWrite:false
  }))
  copyDepth.frustumCulled=false
  let leafStamp=-10
  const reflector=reflectiveLamp(half),lampTarget=reflector.map
  const lampCamera=new THREE.PerspectiveCamera(72,1,.057,18)
  lampCamera.layers.set(2)
  const sunCamera=new THREE.OrthographicCamera(-19.5,19.5,14.2,-14.2,.2,64)
  sunCamera.position.set(10.85,44,4.9)
  sunCamera.lookAt(0,9,0)
  sunCamera.updateMatrixWorld()
  const footprints=new WeakMap()
  const pixels=new Uint8Array(480*320*4)
  const shadow=new THREE.DataTexture(pixels,480,320)
  shadow.minFilter=shadow.magFilter=THREE.LinearFilter
  const rings=Array.from({length:10},()=>new THREE.Vector4(0,0,-100,0))
  let next=0
  function disturb(p,t,size){
    rings[next].set(p.x,p.z,t,size)
    next=(next+1)%rings.length
  }
  const values={
    sunVP:new THREE.Matrix4().multiplyMatrices(sunCamera.projectionMatrix,sunCamera.matrixWorldInverse),
    blocker:sunTarget.depthTexture,actors:actorTarget.depthTexture,grain:immutable(waterTexture()),radiance:null,clipPlanes:new THREE.Vector2(),
    lensGrid:immutable(lensTexture()),frameSize:new THREE.Vector4(),sensorGate:new THREE.Vector2(1,1),lensIndex:0,strength:0,
    ...reflections.uniforms,shade:shadow,weave:immutable(weaveTexture()),bends:null,sight:null,ripples:rings,drift:vec(),currentTop:null,portrait:textures[0],biotope:textures[1],lobe:textures[2],minerals:textures[3],
    marks:null,leafTable:null,stoneVisibility:null,stoneBounce:null,bakeWeight:0,perVertex:0,fieldSize:lighting?.size||0,stackDepth:lighting?.stackDepth||0,bedLight:lighting?.bed||null,indirect:1,
    clockTime:0,environment:gloss.map,probePosition:gloss.centres,
    lampVP:new THREE.Matrix4(),...reflector.values,
    contactCentre:new THREE.Vector4(),contactTips:Array.from({length:10},()=>vec()),
    supportStem:-1,padShoot:-1,grip:new THREE.Vector4(0,0,0,0),subject:vec(),dentAxis:Array.from({length:18},()=>vec(0,0,1)),sponges:Array.from({length:18},()=>new THREE.Vector4()),suit:vec(),beam:vec(),lightPos:vec(),eye:camera.position,
    sideView:0,openTube:0,lid:0,fingers:new THREE.Vector2(),pack:0,daylight:1,lamp:0,
    primaryVP:new THREE.Matrix4(),acrylicLayer:acrylicTarget.texture,
    lensLayer:null,lensWindow:new THREE.Vector4(0,0,0,0),
    column:0,waterNear:null,waterMid:null,waterFar:null,waterEnd:null,
    sceneColor:target.texture,sceneDepth:target.depthTexture,invVP:new THREE.Matrix4(),
    interactive:0,rasterHeight:1,extended:0,compactDisplay:0,invert:0,adapting:0,meter:null,texel:new THREE.Vector2(),focus:4,macro:0,shake:0,
  }
  const uniforms=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
  function material(defines={},transparent=false,additional={}){
    return new THREE.ShaderMaterial({defines,uniforms:{...uniforms,...additional},vertexShader:code.vertex,fragmentShader:code.surface,
      side:THREE.DoubleSide,transparent,depthWrite:!transparent,forceSinglePass:true})
  }
  // The built-in instance define is vertex-only. Share the mineral
  // switch explicitly with the fragment pass for both mobile and fixed grains.
  const solid=material({SOFTBOX:1}),aggregate=material({AGGREGATE:1}),plant=material({FLORA:1,SOFTBOX:1,...leafVertex}),suit=material({CREATURE:1}),clear=material({},true)
  // In exterior views every leaf is opaque. Avoiding dynamic discards lets
  // tile-based GPUs reject occluded fragments before their lighting runs.
  const closePlants=material({FLORA:1,OPEN_SIGHT:1,SOFTBOX:1,...leafVertex})
  solid.defaultAttributeValues.visibility=[1,.18]
  plant.defaultAttributeValues.visibility=closePlants.defaultAttributeValues.visibility=[1,.18]
  for(const m of [plant,closePlants,solid])m.defaultAttributeValues.bounce=[-1,-1,-1,-1]
  closePlants.alphaToCoverage=true
  let exterior=storage.compact?leafPass(renderer,material,plant):null
  const refraction=new THREE.ShaderMaterial({
    uniforms,vertexShader:code.vertex,fragmentShader:code.acrylic,
    side:THREE.DoubleSide,transparent:true,depthTest:false,depthWrite:false,forceSinglePass:true
  })
  const surfaces=finishes(solid,material)
  const lift=airlift(uniforms,material)
  const visor=material({CREATURE:1},true)
  // Keep the vertex deformation in the visibility passes. In particular
  // leaves, tail fans and the filter have to cast the pose seen on screen.
  const depthPasses=new Map()
  const resting=restingShadows()
  const dynamic=[],leaves=[],coats=[],shells=[]
  const all=[]
  function indexCasters(){
    scene.traverse(object=>{
      if(!object.isMesh)return
      const surface=object.material
      if(surface===clear)acrylic=object
      if(surface===plant){object.layers.enable(3);object.layers.enable(7)}
      // The sun receives batched depth only. The diver's lamp still sees
      // the actual body layers and their material-specific reflectance.
      if(surface.defines?.SHELL_SHADOW)return
      const moving=object.layers.isEnabled(1)
      const lampBody=surface.defines?.SHRIMP&&object.layers.isEnabled(2)
      if(!moving&&!lampBody&&surface!==plant&&surface!==solid&&surface!==aggregate)return
      if(surface!==suit)object.layers.enable(2)
      if(!depthPasses.has(surface)){
        const depth=new THREE.ShaderMaterial({
          defines:{...surface.defines,PASS_DEPTH:1},uniforms:surface.uniforms,
          vertexShader:code.vertex,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
          side:THREE.DoubleSide,colorWrite:false
        })
        const lamp=new THREE.ShaderMaterial({defines:{...surface.defines,PASS_DEPTH:1,PASS_LAMP:1},uniforms:surface.uniforms,vertexShader:code.vertex,fragmentShader:captureFragment,side:THREE.DoubleSide,glslVersion:THREE.GLSL3})
        depthPasses.set(surface,{depth,lamp})
      }
      const entry={object,surface,...depthPasses.get(surface)}
      all.push(entry)
      if(lampBody)coats.push(entry)
      if(moving){dynamic.push(entry);resting.track(object)}
      else if(surface===plant)leaves.push(entry)
    })
  }
  const boundary=new THREE.BoxGeometry(30,TOP,20,48,2,36)
  const walls=new THREE.Mesh(boundary,new THREE.ShaderMaterial({
    vertexShader:code.wallVertex,fragmentShader:code.wall,uniforms,side:THREE.DoubleSide
  }))
  walls.position.y=TOP/2
  walls.renderOrder=4
  scene.add(walls)
  const lip=new THREE.Group()
  for(const [y,dy] of [[19.723,.602],[-.159,.34]]) {
    const layer=new THREE.Mesh(new THREE.BoxGeometry(30.72,dy,20.72),walls.material)
    layer.position.y=y
    lip.add(layer)
  }
  scene.add(lip)
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms,vertexShader:code.displayVertex,fragmentShader:code.post,depthTest:false,depthWrite:false
  }))
  quad.frustumCulled=false
  const ortho=new THREE.Camera()
  const meter=spotMeter(uniforms,ortho,half)
  const output=presentation(renderer,quad,ortho,hdr)
  const columns=hdr?hazeGrid(renderer,uniforms,ortho):null
  const resolve=temporal(renderer,target,ortho)
  const aperture=lensFilm(renderer,uniforms,ortho,half)
  const photos=stills(renderer,camera,ortho,quad,[target,acrylicTarget],draw,reflections,hdr)
  let lastFrame,interactive=0,mirrorMode='native'
  const capture=options=>photos.capture(lastFrame,options)
  const dir=vec(),look=vec()
  // Link the expensive surface programs while the foliage worker is
  // building the tank. No triangle buffers or textures are uploaded here.
  // A one-point proxy suffices for Three to choose its instance variants.
  function preheat(){
    if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
    const programs=new THREE.Scene(),geometry=new THREE.BufferGeometry()
    function include(m,instanced=false){
      if(instanced){
        const o=new THREE.InstancedMesh(geometry,m,1)
        o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(3),3)
        programs.add(o)
      }else programs.add(new THREE.Mesh(geometry,m))
    }
    const ash=material({SHRIMP:1},true),wet=material({SHRIMP:1,CARAPACE:1})
    wet.side=ash.side=THREE.FrontSide
    const temporary=[material({SHRIMP:1}),material({SHRIMP:1},true),ash,wet,
      material({AFLOAT:1}),material({AGGREGATE:1,SELECTED:1}),material({AGGREGATE:1,SELECTED:1,FINE:1})]
    for(const m of [solid,plant,closePlants,suit,visor,clear,refraction,lift.surface,lift.resolve,walls.material,...surfaces.programs,...(exterior?.programs||[]),...(columns?[columns.shader]:[]),aperture.shader,...temporary])
      include(m,!!m.defines?.AGGREGATE)
    include(aggregate,true)
    const previous=renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    try{
      return renderer.compileAsync(programs,camera).then(()=>()=>{
        for(const m of temporary)m.dispose()
        geometry.dispose()
        for(const proxy of programs.children)if(proxy.isInstancedMesh)proxy.dispose()
      })
    }finally{renderer.setRenderTarget(previous)}
  }
  function light(sceneGeometry,terrain){
    if(storage.compact)packRelief(sceneGeometry[0],storage.release)
    surfaces.bind(scene)
    lift.bind(sceneGeometry[0],scene.getObjectByName('Glass bevels'))
    uniforms.radiance.value=lighting?.volume||irradiance(sceneGeometry,terrain)
    // Stable high resolution visibility for the static portions of the scene.
    // Dynamic contacts are accumulated separately every frame.
    const depth=new THREE.MeshDepthMaterial({side:THREE.DoubleSide})
    const visible=scene.children.filter(o=>(o.material===solid||o.material===aggregate)&&!o.layers.isEnabled(1))
    const casters=new THREE.Scene()
    for(const item of visible)casters.add(item.clone(false))
    casters.overrideMaterial=depth
    renderer.setRenderTarget(sunTarget)
    sectors=interior(scene,scene.getObjectByName('Hardscape'),storage.release,chain?.prepare)
    sectors.borrow()
    try{renderer.render(casters,sunCamera)}finally{sectors.restore()}
    renderer.setRenderTarget(null)
    depth.dispose()
    if(storage.compact){
      for(const bank of [planted,open])if(bank){
        const table=leafLights(bank.lightBound)
        const ink=marks(bank.springs,storage.release)
        for(const b of bank.batches){
          interleaveLeaves(b.object.geometry,storage.release,table)
          ink.add(b.object.geometry)
          chain?.prepare(b.full)
          if(b.relaxed.max.y<=13.91)chain?.prepare(b.light)
        }
        bank.marks=immutable(ink.finish())
        if(table)bank.lightTable=immutable(table.finish())
      }
      uniforms.leafTable.value=foliage?.lightTable||null
      uniforms.marks.value=foliage?.marks||null
    }
  }
  function resize(width,height,quality=1,mode='auto'){
    mirrorMode=mode
    interactive=mode==='auto'||mode==='smooth'?1:0
    if(!interactive){
      exterior?.reset()
      columns?.reset()
    }
    const dpr=devicePixelRatio||1
    const ratio=pixelRatio(width,height,dpr,quality,mode,storage.compact)
    const w=max(1,Math.round(width*ratio)),h=max(1,Math.round(height*ratio))
    camera.aspect=width/height
    output.resize(w,h)
    uniforms.rasterHeight.value=h
    const samples=interactive?0:min(renderer.capabilities.maxSamples,4)
    for(const layer of [target,acrylicTarget]){
      if(layer.samples!==samples&&w===layer.width&&h===layer.height)layer.dispose()
      layer.samples=samples
      layer.setSize(w,h)
    }
    aperture.reset()
    resolve.resize(hdr&&!!interactive)
    values.texel.set(1/w,1/h)
    camera.updateProjectionMatrix()
  }
  function contact(p,r,weight,height=p.y){
    const x=(p.x+15)*16,y=(p.z+10)*16,l=r*16
    for(let j=max(0,Math.floor(y-l));j<min(320,y+l);j++){
      const h=(y-j)**2
      for(let i=max(0,Math.floor(x-l));i<min(480,x+l);i++){
        const f=1-((x-i)**2+h)/(l*l),b=(j*480+i)*4
        if(f<=0)continue
        const value=255*weight*f*f
        if(pixels[b]<value){pixels[b]=value;pixels[b+1]=sat(height*12.75,0,255)}
      }
    }
  }
  function draw(frame){
    const {t,index=-1,diver,model,animals=[],focus,macro=false,world,daylight=1,lamp=0}=frame
    const pane=index>=0
    uniforms.interactive.value=frame.photo?0:interactive
    uniforms.clockTime.value=t
    if(abs(uniforms.daylight.value-daylight)>.24)reflections.invalidate()
    uniforms.daylight.value=daylight
    const lit=lamp>.005
    uniforms.lamp.value=lit?lamp:0


    uniforms.sideView.value=+pane

    uniforms.focus.value=focus||4.1
    uniforms.macro.value=+macro
    uniforms.pack.value=diver?.thrust||0
    uniforms.lid.value=diver?.blink||0
    if(model?.userData.fingers)values.fingers.copy(model.userData.fingers)
    else values.fingers.set(0,0)
    uniforms.shake.value=.33+(diver?.thrust||0)
    values.clipPlanes.set(camera.near,camera.far)
    uniforms.strength.value=pane?frame.correction:0
    if(pane){
      const [w,h]=lenses[index]
      const [xs,ys]=frameScale(index,camera.aspect,frame.zoom)
      const sx=frame.gate?.x??1,sy=frame.gate?.y??1
      values.sensorGate.set(sx,sy)
      values.frameSize.set(w,h,xs*sx,ys*sy)
      uniforms.lensIndex.value=index
    }
    values.subject.copy(frame.subject||diver?.p||values.suit)
    footprint(frame.animal,footprints.get(frame.animal),values.contactCentre,values.contactTips)
    const grip=frame.perch
    uniforms.supportStem.value=grip?.perch.stem.id??-1
    if(grip)values.grip.set(grip.up.x,grip.up.y,grip.up.z,grip.size)
    else values.grip.w=0
    pixels.fill(0)
    for(const a of animals){
      for(const b of a.shell)contact(b.pos,b.radius*2.01,.74)
    }
    if(diver){
      values.suit.copy(diver.p)
      values.beam.copy(diver.aim)
      values.lightPos.copy(diver.p).addScaledVector(up,.779*diver.scale).addScaledVector(diver.aim,.083*diver.scale)
      contact(diver.p,.97*diver.scale,.91,diver.p.y-diver.boots)
      for(const b of diver.body)contact(b.pos,b.radius*1.33,.78,b.pos.y-b.radius)
      for(const b of diver.contacts||[])contact(b.pos,b.radius*1.73,.9,b.pos.y-b.radius)
    }
    let dented=false
    for(let i=0;i<2;i++)for(let j=0;j<9;j++){
      const s=world.pads[i].rings[j]
      if(s.depth>0)dented=true
      values.dentAxis[i*9+j].copy(s.axis)
      values.sponges[i*9+j].set(s.hit.x,s.hit.y,s.hit.z,s.depth)
    }
    shadow.needsUpdate=true
    camera.updateMatrixWorld()
    camera.getWorldDirection(dir)
    values.primaryVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    values.invVP.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    if(!frame.reuse){
      // Moving silhouettes cast onto the stones, plants and filter foam.
      // A separate map avoids rerendering the planted tank for every step.
      if(!all.length)indexCasters()
      foliage?.update(values.suit,uniforms.sight.value?.image.data)
      const casting=lit?all:dynamic
      const secondary=frame.secondary??(interactive&&!frame.full&&!frame.photo)
      const trim=secondary&&foliage===planted?returns:null
      if(secondary)foliage?.secondary(true)
      const visible=model?.visible
      if(model)model.visible=true
      for(const e of casting)e.object.material=e.depth
      const moving=diver&&(diver.thrust>.01||diver.foliage>.092||diver.vel.lengthSq()>.524)
      const renew=resting.begin(t,dented,!!frame.photo||t-leafStamp>(moving?.097:.267))
      try{
        if(renew){
          if(!lit)for(const e of leaves)e.object.material=e.depth
          sunCamera.layers.set(3)
          foliage?.all()
          renderer.setRenderTarget(foliageTarget)
          if(trim)trim.draw(renderer,scene,sunCamera,frame,12)
          else renderer.render(scene,sunCamera)
          if(!lit)for(const e of leaves)e.object.material=e.surface
          leafStamp=t
        }
        sunCamera.layers.set(1)
        renderer.setRenderTarget(actorTarget)
        renderer.render(copyDepth,ortho)
        renderer.autoClear=false
        renderer.render(scene,sunCamera)
      }finally{
        resting.end()
        renderer.autoClear=true
      }
      if(lit){
        lampCamera.position.copy(values.lightPos)
        lampCamera.lookAt(look.copy(values.lightPos).add(values.beam))
        lampCamera.updateMatrixWorld()
        values.lampVP.multiplyMatrices(lampCamera.projectionMatrix,lampCamera.matrixWorldInverse)
        const scatter=uniforms.indirect.value>.5
        if(scatter)for(const e of all)e.object.material=e.lamp
        visibility(lampCamera)
        renderer.setRenderTarget(lampTarget)
        renderer.render(scene,lampCamera)
        if(scatter)reflector.inject(renderer,uniforms)
      }
      for(const e of casting)e.object.material=e.surface
      sunCamera.layers.set(0)
      if(secondary){sectors?.secondary(true);farGravel?.(true)}
      try{reflections.update(camera,frame,walls,lip,uniforms.indirect.value,renew,trim,mirrorMode,storage.compact)}
      finally{
        // In first person the mask is outside the main view but
        // the diver still appears in the water and the four panes.
        if(model)model.visible=visible
        if(secondary){
          foliage?.secondary(false)
          sectors?.secondary(false)
          farGravel?.(false)
        }
      }
    }
    const accumulate=resolve.begin(camera,frame)
    if(accumulate){
      values.primaryVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      values.invVP.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    }
    lip.visible=pane
    renderer.setRenderTarget(target)
    renderer.setClearColor(0x0a191b)
    visibility(camera,pane)
    const route=pane?coverage?.select(frame,camera):null
    if(!pane){
      grains??=closeGrains(scene,aggregate,material,world)
      grains.select(camera,frame.full||frame.photo)
    }
    if(!pane)for(const e of leaves)e.object.material=closePlants
    shells.length=0
    if(!pane)for(const e of coats){
      const o=e.object
      if(!o.userData.wet)continue
      e.mask=o.layers.mask
      o.layers.set(5)
      shells.push(e)
    }
    const fillLift=lift.prepare(camera.position,pane)
    acrylic.visible=false
    if(pane)sectors?.borrow()
    surfaces.apply(sectors.pieces,pane)
    try{
      if(!pane||!exterior||!interactive||frame.photo||frame.full||!planted){
        renderer.render(scene,camera)
      }else if(!exterior.draw(scene,camera,target,planted.batches)){
        exterior.reset()
        exterior=null
        renderer.render(scene,camera)
      }
    }finally{
      surfaces.restore()
      if(pane)sectors?.restore()
      acrylic.visible=true
      lift.restore()
      if(route)coverage.restore()
      if(!pane)grains.restore(camera)
      if(!pane)for(const e of leaves)e.object.material=e.surface
    }
    if(fillLift)lift.draw(renderer,camera,target,acrylicTarget)
    // Keep the scene resolve intact when reading through the holder.
    // The premultiplied layer is composited in linear space, before film.
    acrylic.material=refraction
    renderer.setRenderTarget(acrylicTarget)
    renderer.setClearColor(0x000000,0)
    // Resolve the optically clear carapaces against the muscles and
    // background. Share the existing refraction target with the holder.
    if(shells.length){
      const mask=camera.layers.mask
      camera.layers.set(5)
      for(const e of shells)e.object.material=e.object.userData.wet
      try{renderer.render(scene,camera)}finally{
        camera.layers.mask=mask
        for(const e of shells){e.object.material=e.surface;e.object.layers.mask=e.mask}
      }
      renderer.autoClear=false
    }
    try{renderer.render(acrylic,camera)}finally{
      renderer.autoClear=true
      acrylic.material=clear
    }
    if(!frame.photo){
      meter(renderer,frame,camera)
      if(accumulate){
        uniforms.sceneColor.value=resolve.finish(camera)
        values.invVP.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
      }
      try{
        if(!frame.prime){
          if(interactive&&!pane&&!frame.full&&columns?.draw(target.width,target.height))uniforms.column.value=1
          if(index===2||macro)aperture.draw(target.width,target.height,accumulate?resolve.spare:null)
          output.present()
        }
      }finally{
        uniforms.sceneColor.value=target.texture
        uniforms.column.value=0
        uniforms.lensLayer.value=null
        values.lensWindow.setScalar(0)
      }
      lastFrame=frame
    }
  }
  return {scene,camera,renderer,get exterior(){return exterior},footprints,output,preheat,storage,volumeLimit,secondary:true,capture,get busy(){return photos.busy},get lastFrame(){return lastFrame},selectVisible,lighting,solid,aggregate,plant,closePlants,clear,suit,visor,material,uniforms,draw,light,resize,disturb,hdr,cluster,selectOpen,get coverage(){return coverage},get returns(){return returns}}
}
export function loadPictures(urls){
  const loader=new THREE.TextureLoader()
  return Promise.all(urls.map(async url=>{
    if(!embedded(url))return loader.loadAsync(url)
    const data=await asset(url,'image/png')
    const local=URL.createObjectURL(await data.blob())
    try{return await loader.loadAsync(local)}finally{URL.revokeObjectURL(local)}
  }))
}
