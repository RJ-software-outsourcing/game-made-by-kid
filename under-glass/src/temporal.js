import {THREE} from './core.js'
import {screen} from './shaders.js'

// Eight subpixel phases with zero mean. The camera, world-space lens rays,
// hit tests and photographic exposures all use the unshifted optical axis.
const phases=[
  [-.0625,-.1875],[.3125,.0625],[-.3125,.1875],[.1875,-.4375],
  [-.4375,-.0625],[.0625,.4375],[.4375,-.3125],[-.1875,.3125]
]

// The history holds linear radiance and positive eye depth. Reproject
// through both full perspective matrices and reject newly uncovered pixels
// before accumulating. Neighbourhood limits on radiance keep independently
// moving shrimp from leaving a golden rim on the plants behind them.
const resolve=/* glsl */`
uniform sampler2D current,previous,depth;
uniform vec2 px,clip;
uniform mat4 past;
uniform float historyWeight;
varying vec2 st;
vec3 sampleRGB(vec2 offset){
  return sqrt(max(vec3(0.),texture2D(current,st+px*offset).rgb));
}
void main(){
  float z=texture2D(depth,st).r;
  float distanceNow=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
  vec3 raw=texture2D(current,st).rgb;
  vec4 q=past*vec4(st*2.-1.,2.*z-1.,1.);
  vec2 h=.5+.5*q.xy/max(.00001,q.w);
  if(historyWeight<.001||q.w<=0.||any(lessThan(h,vec2(0.)))||any(greaterThan(h,vec2(1.)))){
    gl_FragColor=vec4(raw,distanceNow);
    return;
  }
  vec3 center=sqrt(max(raw,vec3(0.)));
  vec3 x=sampleRGB(vec2(1.,0.)),y=sampleRGB(vec2(-1.,0.));
  vec3 z1=sampleRGB(vec2(0.,1.)),w=sampleRGB(vec2(0.,-1.));
  vec3 hi=max(center,max(max(x,y),max(z1,w)));
  vec3 lo=min(center,min(min(x,y),min(z1,w)));
  vec4 last=texture2D(previous,h);
  float speed=length((h-st)/px);
  float expected=q.w*distanceNow;
  float delta=abs(last.w-expected);
  float wrong=smoothstep(.028+expected*.002,.125+expected*.014,delta);
  float motion=smoothstep(.06,2.24,speed);
  float limit=mix(.017,.002,motion);
  vec3 old=clamp(sqrt(max(vec3(0.),last.rgb)),lo-limit,hi+limit);
  vec3 change=abs(old-center)/(.15+hi);
  float mismatch=smoothstep(.216,.784,max(change.r,max(change.g,change.b)));
  float movingEdge=smoothstep(3.,18.,speed)*smoothstep(.035,.306,length(hi-lo));
  float rejection=mix(.152,.987,motion)*wrong+.274*motion+.351*mismatch+.34*movingEdge;
  float weight=historyWeight*clamp(1.-rejection,0.,1.);
  // Pull bright microfacets back toward an energy-preserving average.
  vec3 c=mix(center,old,weight);
  gl_FragColor=vec4(mix(c*c,mix(raw,old*old,weight),.74),distanceNow);
}`

export function temporal(renderer,source,ortho){
  const history=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,depthBuffer:false})
  let front=history,back=history.clone()
  const uniforms={
    current:{value:source.texture},previous:{value:null},depth:{value:source.depthTexture},
    px:{value:new THREE.Vector2()},clip:{value:new THREE.Vector2()},
    past:{value:new THREE.Matrix4()},historyWeight:{value:0}
  }
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms,vertexShader:screen,fragmentShader:resolve,depthWrite:false,depthTest:false
  }))
  quad.frustumCulled=false
  const last=new THREE.Matrix4(),projection=new THREE.Matrix4(),inverse=new THREE.Matrix4()
  const jitter=new THREE.Vector2()
  let prior=-3,count=0,enabled=false,exposure=-1
  function resize(active){
    count=0
    enabled=active
    for(const target of [front,back])target.setSize(active?source.width:2,active?source.height:2)
    uniforms.px.value.set(1/source.width,1/source.height)
  }
  function begin(camera,frame){
    if(!enabled||frame.photo||frame.full){count=0;return false}
    const id=frame.macro?-2:frame.index
    if(id!==prior||Math.abs(frame.daylight-exposure)>.18)count=0
    exposure=frame.daylight
    prior=id
    const weight=count?Math.min(.815,count/(count+1)):0
    uniforms.historyWeight.value=weight
    projection.copy(camera.projectionMatrix)
    inverse.copy(camera.projectionMatrixInverse)
    uniforms.past.value.multiplyMatrices(last,camera.matrixWorld).multiply(inverse)
    last.multiplyMatrices(projection,camera.matrixWorldInverse)
    uniforms.clip.value.set(camera.near,camera.far)
    jitter.fromArray(phases[count++%phases.length]).multiply(uniforms.px.value)
    const m=camera.projectionMatrix.elements
    m[8]-=jitter.x*2
    m[9]-=jitter.y*2
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    return true
  }
  function finish(camera){
    camera.projectionMatrix.copy(projection)
    camera.projectionMatrixInverse.copy(inverse)
    uniforms.previous.value=back.texture
    renderer.setRenderTarget(front)
    renderer.render(quad,ortho)
    const tmp=front;front=back;back=tmp
    return back.texture
  }
  return {resize,begin,finish,jitter,get spare(){return enabled?front:null},reset(){count=0}}
}
