import {THREE,vec,TOP,X,Z,abs,max,min} from './core.js'
import {frameScale} from './calibration.js'

// Size the mirror buffers to the projected film, independently of
// the backing resolution of the canvas. Keep them stable across small
// dynamic resolution changes. Native stills always use the large set.
const mirrorSizes={
  auto:[[1656,432,328,1016],[1272,554,512,352]],
  smooth:[[1280,388,304,912],[1056,528,512,352]],
  native:[[2056,598,521,1304],[2056,598,512,352]]
}
export function mirrorSize(frame,mode,compact){
  const key=frame.photo||frame.full?'native'
    :mode==='smooth'?'smooth':mode==='auto'&&compact?'auto':'native'
  return mirrorSizes[key][frame.index>=0?0:1]
}

// The physical panes and water reflect the real scene. Each surface
// retains the matrix of its last sample. Project using that matrix if
// the camera moves before the next update.
export function mirrors(renderer,scene,format,visibility){
  const make=(w,h)=>({
    target:new THREE.WebGLRenderTarget(w,h,{type:format}),
    vp:new THREE.Matrix4(),eye:vec(),dir:vec(),fov:0,stamp:-100,score:0
  })
  const top=make(2056,598),left=make(521,1304),right=make(521,1304)
  // Near and far objects have different apparent distances below the
  // surface film. Sample the floating fragment separately at 1:1.
  const floating=make(352,288)
  // Under water the camera can see three panes at once. Keep a
  // stationary cache on each wall so crossing a diagonal never
  // changes a pane into a featureless grey background.
  const back=make(512,352),front=make(512,352),zNormal=vec(0,0,1)
  top.target.texture.generateMipmaps=true
  top.target.texture.minFilter=THREE.LinearMipMapLinearFilter
  const uniforms={
    reflection:top.target.texture,mirrorVP:top.vp,
    floatMirror:floating.target.texture,floatVP:floating.vp,
    leftGlass:left.target.texture,rightGlass:right.target.texture,
    backGlass:back.target.texture,frontGlass:front.target.texture,backVP:back.vp,frontVP:front.vp,
    leftVP:left.vp,rightVP:right.vp,glassAxis:vec(1,0,0),mirrorSide:vec()
  }
  let rim,fragment,acrylic
  const mirror=new THREE.PerspectiveCamera()
  const a=vec(),b=vec(),n=vec(0,1,0),eye=vec(),corner=vec()
  const vp=new THREE.Matrix4(),frustum=new THREE.Frustum()
  const planeBox=new THREE.Box3()
  const ceiling=new THREE.Box3(vec(-X,TOP-.2,-Z),vec(X,TOP+.01,Z))
  let station=-5,indirect=-1,aspect=0,vertical=1
  const render=(surface,camera,axis,plane,cropX,cropY,t,frame,trim)=>{
    mirror.copy(camera)
    mirror.position.addScaledVector(axis,2*(plane-axis.dot(camera.position)))
    camera.getWorldDirection(a).reflect(axis)
    b.set(0,1,0).applyQuaternion(camera.quaternion).reflect(axis)
    mirror.up.copy(b)
    mirror.lookAt(a.add(mirror.position))
    mirror.updateMatrixWorld()
    // Reflecting the basis changes handedness. Restore the shifted lens
    // and fit the side viewport around the four corners of the pane.
    const m=mirror.projectionMatrix.elements
    m[8]*=-1
    // Include a narrow guard band in the live reflection. Turning
    // across the diagonal can then reuse the preceding perspective.
    if(frame.index<0&&surface!==top&&!frame.photo&&!frame.full){
      m[0]*=.846
      m[5]*=.86
    }
    if(cropX){
      const offset=cropX*.182*.934
      let lo=Infinity,hi=-Infinity
      for(const sign of [-1,1])for(const y of [0,TOP]){
        if(axis.x)corner.set(plane,y,sign*Z)
        else corner.set(sign*X,y,plane)
        corner.project(mirror)
        lo=min(lo,corner.x+offset)
        hi=max(hi,corner.x+offset)
      }
      const center=.5*(hi+lo)
      const half=max(.109,.5*(hi-lo)+.079)
      m[0]/=half
      m[8]=(m[8]+center)/half
      uniforms.mirrorSide[surface===left?'x':'y']=offset*.5/half
    }else if(surface===left||surface===right)uniforms.mirrorSide[surface===left?'x':'y']=0
    if(cropY){
      m[5]/=.646*vertical
      m[9]=(m[9]/vertical+cropY+.23)/.646
    }
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    surface.vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    renderer.setRenderTarget(surface.target)
    renderer.setClearColor(surface===top?0x707b79:0x898f81,0)
    visibility(mirror)
    if(surface===top&&fragment)mirror.layers.disable(6)
    // No water/air return at the contact between the hanger and the
    // pane. Avoid a second, shifted silhouette of its polished edges.
    const attached=surface===left&&axis.x&&acrylic?.visible
    if(attached)acrylic.visible=false
    try{
      if(trim){
        const pass=surface===top?0:surface===left?4:8
        trim.draw(renderer,scene,mirror,frame,pass+frame.index)
      }else renderer.render(scene,mirror)
    }finally{if(attached)acrylic.visible=true}
    if(surface===top&&fragment){
      mirror.layers.set(6)
      a.copy(fragment.position).project(mirror)
      const halfX=min(1.73,max(.026,1.31*m[0]/max(.3,fragment.position.distanceTo(mirror.position))))
      const halfY=min(1.73,max(.061,1.07*m[5]/max(.3,fragment.position.distanceTo(mirror.position))))
      m[0]/=halfX
      m[5]/=halfY
      m[8]=(m[8]+a.x)/halfX
      m[9]=(m[9]+a.y)/halfY
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
      floating.vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
      renderer.setRenderTarget(floating.target)
      renderer.setClearColor(0x000000,0)
      renderer.render(scene,mirror)
    }
    surface.stamp=t
    surface.eye.copy(camera.position)
    camera.getWorldDirection(surface.dir)
    surface.fov=camera.fov
  }
  function update(camera,frame,walls,lip,enabled,heavy,trim,mode='native',compact=false){
    const {index,t}=frame,pane=index>=0
    const direction=camera.getWorldDirection(eye)
    const zAxis=pane&&abs(direction.x)>abs(direction.z)
    const [w,h,sw,sh]=mirrorSize(frame,mode,compact)
    const resize=w!==top.target.width||h!==top.target.height||sw!==left.target.width||sh!==left.target.height
    if(resize){
      top.target.setSize(w,h)
      left.target.setSize(sw,sh)
      right.target.setSize(sw,sh)
    }
    const changed=resize||aspect!==camera.aspect||index!==station||indirect!==enabled||uniforms.glassAxis.z!==+zAxis
    station=index;indirect=enabled;aspect=camera.aspect
    vertical=pane?frameScale(index,aspect,frame.zoom)[1]*(frame.gate?.y??1):1
    uniforms.glassAxis.set(zAxis?0:1,0,zAxis?1:0)
    const plane=zAxis?Z:X,axis=uniforms.glassAxis
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const score=(s,visible)=>{
      if(!visible){s.stamp=-100;return -1}
      if(changed||s.stamp<0||t<s.stamp)return Infinity
      const moving=s.eye.distanceToSquared(camera.position)>(pane?.021:.006)||
        s.dir.dot(direction)<.99957||abs(s.fov-camera.fov)>.056
      let period=s===top?(moving?.039:.161):(moving?.074:.373)
      if(!pane&&!frame.full&&!frame.photo&&s!==top){
        const lateral=s===left||s===right
        const d=lateral?X-camera.position.x*(s===left?-1:1):Z-camera.position.z*(s===front?1:-1)
        const normal=abs(lateral?direction.x:direction.z)
        // Oblique returns carry much more detail. Direct views only
        // retain the faint image of a few animals in the room light.
        const face=max(0,(normal-.694)*3.)
        const nearby=Math.min(1.,Math.max(0.,(4.-d)*.33))
        period=moving?.102+.041*face-.042*nearby:.322+.131*face-.137*nearby
      }
      return (t-s.stamp)/period
    }
    const side=(d,depth=zAxis)=>{
      if(depth)planeBox.set(a.set(-X,0,d*Z-.05),b.set(X,TOP,d*Z+.05))
      else planeBox.set(a.set(d*X-.05,0,-Z),b.set(d*X+.05,TOP,Z))
      return frustum.intersectsBox(planeBox)
    }
    top.score=score(top,frustum.intersectsBox(ceiling))
    left.score=score(left,side(-1))
    right.score=score(right,side(1))
    back.score=score(back,!pane&&side(-1,true))
    front.score=score(front,!pane&&side(1,true))
    const highest=max(top.score,left.score,right.score,back.score,front.score)
    // Synchronous first capture on a cut. Otherwise serve the most
    // overdue visible surface and avoid stacking two expensive passes.
    if(highest<(heavy?2.46:1))return
    rim??=scene.getObjectByName('Glass bevels')
    fragment??=scene.getObjectByName('Surface moss')
    acrylic??=scene.getObjectByName('Acrylic surfaces')
    rim.visible=false
    walls.visible=lip.visible=false
    if(top.score===highest)render(top,camera,n,TOP,0,pane?.867:0,t,frame,trim)
    const facing=a.set(1,0,0).applyQuaternion(camera.quaternion).dot(axis)
    const crop=pane?Math.sign(facing)*.765:0
    if(left.score===highest)render(left,camera,axis,-plane,crop,0,t,frame,trim)
    if(right.score===highest)render(right,camera,axis,plane,-crop,0,t,frame,trim)
    if(back.score===highest)render(back,camera,zNormal,-Z,0,0,t,frame,null)
    if(front.score===highest)render(front,camera,zNormal,Z,0,0,t,frame,null)
    rim.visible=true
    walls.visible=true
    lip.visible=pane
  }
  return {uniforms,update,invalidate(){station=-5}}
}
