import {THREE,vec,TOP,X,Z,min,max} from './core.js'
import {screen} from './shaders.js'

// Only run on a click. Sample a few subregions across the requested shell.
// This uses the actual depth of the bent leaves, terrain and moving actors
// from the last complete frame. No world-size ID buffer or CPU BVH needed.
export function probeDepth(renderer,depth){
  const width=32,bytes=new Uint8Array(4*width)
  const target=new THREE.WebGLRenderTarget(width,1,{depthBuffer:false})
  const items=Array.from({length:width},()=>new THREE.Vector4())
  const material=new THREE.ShaderMaterial({
    uniforms:{depth:{value:depth},probe:{value:items}},
    vertexShader:screen,depthTest:false,depthWrite:false,
    fragmentShader:`
      uniform sampler2D depth;
      uniform vec4 probe[32];
      void main(){
        vec4 q=probe[int(gl_FragCoord.x)];
        vec2 radius=vec2(q.w)/vec2(textureSize(depth,0));
        float visible=0.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 uv=q.xy+radius*vec2(float(i),float(j));
          if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
            visible+=step(q.z,texture2D(depth,uv).r);
          }
        }
        gl_FragColor=vec4(step(1.5,visible),0.,0.,1.);
      }
    `
  })
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material),ortho=new THREE.Camera()
  quad.frustumCulled=false
  const point=vec(),dir=vec()
  return (hits,camera)=>{
    const scale=camera.projectionMatrix.elements[5]*depth.image.height*.5
    const previous=renderer.getRenderTarget()
    for(let start=0;start<hits.length;start+=width){
      const count=min(hits.length-start,width)
      for(let i=0;i<count;i++){
        const {pos,radius}=hits[i+start].part
        const distance=dir.subVectors(camera.position,pos).length()
        point.copy(pos).addScaledVector(dir,(radius+.025)/distance).project(camera)
        const z=point.z
        point.copy(pos).project(camera)
        items[i].set(.5+.5*point.x,.5+.5*point.y,.5+.5*z,max(.6,.46*radius*scale/distance))
      }
      try{
        renderer.setRenderTarget(target)
        renderer.render(quad,ortho)
        renderer.readRenderTargetPixels(target,0,0,width,1,bytes)
      }finally{renderer.setRenderTarget(previous)}
      for(let j=0;j<count;j++)if(bytes[4*j])return hits[start+j].id
    }
    return -1
  }
}
// Headless physics fallback. A ray cast from a point outside the aquarium
// terminates immediately at the glass, so start on the animal instead.
export function visible(world,origin,part){
  const delta=vec().subVectors(origin,part.pos)
  let reach=delta.length()
  delta.normalize()
  for(const [k,lo,hi] of [['x',-X,X],['y',0,TOP],['z',-Z,Z]]){
    if(Math.abs(delta[k])>1e-7)reach=min(reach,((delta[k]>0?hi:lo)-part.pos[k])/delta[k])
  }
  return world.ray(part.pos,delta,reach,0)>=reach-.016
}
