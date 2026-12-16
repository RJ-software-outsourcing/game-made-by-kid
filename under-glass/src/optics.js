import {THREE,vec,PI,abs,cos,sin,max,min,mix,smooth,stations} from './core.js'

// One world unit = 1.5 cm. Rectilinear, shifted lenses. (0,0) in the tank is
// the centre of the bed, not the centre of a photograph. Scale is measured
// at the water / front pane interface. cx and cy are the optical centres.
// Each lens can be measured outside the browser by the survey tests.
export const lenses=[
  // image w,h, pixels per world unit, zero-height baseline, focal distance, offsets
  [1536,1024,49.66,49.46,991,60,3.91,12.22],
  [1254,1254,60.45,62.16,1230,96, .14,11.61],
  [1254,1254,60.45,62.16,1230,43,-8.38,10.85],
  [1536,1024,49.66,49.46,991,83,-.11,9.68],
]

export function paneCamera(c,i,aspect,theta=stations[i].theta,tilt=0,zoom=1){
  const [width,height,sx,sy,base,focal,cx,cy]=lenses[i]
  const ct=cos(theta),st=sin(theta)
  const a=theta-stations[i].theta
  const offset=abs(Math.atan2(sin(a),cos(a)))
  const w=1-smooth(0,.65,offset+abs(tilt)*2.5)
  const d=mix(72,focal,w)
  const half=10*abs(ct)+15*abs(st)
  const distance=d+half
  const horizon=mix(9.7,(base-height*.5)/sy,w)
  const shift=cx*w,eye=mix(horizon,cy,w)
  // Keep the front plane framing constant across different window sizes.
  const h=mix(20.62,height/sy,w)+abs(tilt)*40
  const ratio=mix(1,sx/sy,w)
  const glass=mix(.92,width/sx-(i%3===0?30:20),w)
  const span=30*abs(ct)+20*abs(st)+glass
  const aperture=max(h,span*ratio/aspect)*zoom
  c.near=d*.61
  c.far=distance+36
  c.aspect=aspect
  c.fov=360/PI*Math.atan(.5*aperture/d)
  c.position.set(st*distance*cos(tilt)+ct*shift,eye+distance*sin(tilt),ct*distance*cos(tilt)-st*shift)
  c.rotation.set(-tilt,theta,0,'YXZ')
  c.updateProjectionMatrix()
  const m=c.projectionMatrix.elements
  m[0]*=ratio
  m[8]=-2*shift*ratio/(aperture*aspect)
  m[9]=-2*(eye-horizon)/aperture
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
  c.updateMatrixWorld()
  return distance
}

export function project(i,x,y,z){
  const [width,height]=lenses[i]
  const c=new THREE.PerspectiveCamera()
  paneCamera(c,i,width/height)
  const p=vec(x,y,z).project(c)
  return [(1+p.x)*.5*width,(1-p.y)*.5*height]
}


// Intersect a measured pixel with a plane perpendicular to the relevant
// camera. Only used for modelling. No bitmap is consulted by the renderer.
export function trace(i,u,v,depth){
  const [width,,sx,sy,base,f,cx,cy]=lenses[i]
  const k=1+((i===0||i===3?10:15)-depth)/f
  const a=cx+((u-width/2)/sx-cx)*k,y=cy+((base-v)/sy-cy)*k
  switch(i){
    case 0:return vec(a,y,depth)
    case 1:return vec(-depth,y,a)
    case 2:return vec(depth,y,-a)
    case 3:return vec(-a,y,-depth)
  }
}
