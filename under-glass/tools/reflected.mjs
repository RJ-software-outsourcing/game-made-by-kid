import {THREE,TOP,X,Z,vec} from '../src/core.js'
import {lenses,paneCamera} from '../src/optics.js'

// The mirrored eye is fixed for a given station. The live viewport
// crops, squeezes and offsets its image on the return pane. The baker
// instead fits all the corners of the entire habitat. There is no need
// to predict any specific screen ratio or the refracted water ripples.
export function reflectedCamera(id){
  if(id===12){
    const sun=new THREE.OrthographicCamera(-19.5,19.5,14.2,-14.2,.2,64)
    sun.position.set(10.85,44,4.9)
    sun.lookAt(0,9,0)
    sun.updateMatrixWorld()
    return sun
  }
  const i=id%4
  const cam=new THREE.PerspectiveCamera()
  paneCamera(cam,i,lenses[i][0]/lenses[i][1])
  if(id<4)cam.position.y=2*TOP-cam.position.y
  else {
    const sign=id<8?-1:1
    if(i===1||i===2)cam.position.z=2*sign*Z-cam.position.z
    else cam.position.x=2*sign*X-cam.position.x
  }
  cam.lookAt(0,9.9,0)
  cam.updateMatrixWorld()
  const point=vec(),scale=1.012
  let w=0,h=0
  for(const x of [-X,X])for(const z of [-Z,Z])for(const y of [0,TOP]){
    point.set(x,y,z).applyMatrix4(cam.matrixWorldInverse)
    w=Math.max(w,Math.abs(point.x/point.z))
    h=Math.max(h,Math.abs(point.y/point.z))
  }
  cam.projectionMatrix.makePerspective(-w*scale,w*scale,h*scale,-h*scale,1,256)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  return cam
}
