import {THREE,vec} from './core.js'
import {screen} from './shaders.js'

// A focus spot follows each abdominal segment. Use a log average over
// the actual lit carapace rather than metering the neighbouring white
// stones, a black sponge or the glass behind a translucent tail.
const measure=/* glsl */`
uniform sampler2D sceneColor,sceneDepth,acrylicLayer,previous;
uniform vec4 spot[8];
uniform vec2 clipPlanes;
uniform float aspect,retain,daylight,macro;
void main(){
 float ev=0.,wt=0.;
 // Moving through the black ceramic arch into the lit white stones can
 // change luminance by several stops. Open up slowly for the dark end
 // and keep the reflected strip of light when crossing the threshold.
 float last=texture2D(previous,vec2(.5)).r;
 if(macro<.5){
   for(int j=0;j<9;j++)for(int i=0;i<14;i++){
     vec2 spot=(vec2(float(i),float(j))+.5)/vec2(14.,9.);
     vec3 c=texture2D(sceneColor,spot).rgb;
     float light=dot(c,vec3(.213,.715,.072));
     vec2 d=spot-.5;
     float w=.287+max(.0,1.-3.09*dot(d,d));
     ev+=w*log2(clamp(light,.008,.951));
     wt+=w;
   }
   float correction=log2(.081)-ev/wt;
   float value=clamp(correction*.716,-.361,1.911)*mix(.378,1.,daylight);
   gl_FragColor=vec4(mix(.5+.25*value,last,retain),0.,0.,1.);
   return;
 }
 for(int i=0;i<8;i++){
   vec4 q=spot[i];
   vec2 offset=vec2(.51,0.);
   for(int j=0;j<9;j++){
     vec2 uv=q.xy+(j==0?vec2(0.):offset*vec2(1./aspect,1.)*q.w);
     offset=mat2(.7071,.7071,-.7071,.7071)*offset;
     if(any(lessThan(uv,vec2(.008)))||any(greaterThan(uv,vec2(.992))))continue;
     float z=texture2D(sceneDepth,uv).r;
     float d=clipPlanes.x*clipPlanes.y/(clipPlanes.y-z*(clipPlanes.y-clipPlanes.x));
     float w=1.-smoothstep(.044,.134,abs(d-q.z)/max(.1,q.z));
     vec3 col=texture2D(sceneColor,uv).rgb;
     vec4 sheet=texture2D(acrylicLayer,uv);
     vec3 pigment=col*(1.-sheet.a)+sheet.rgb;
     float luma=dot(pigment,vec3(.213,.715,.072));
     ev+=w*log2(clamp(luma,.014,2.));
     wt+=w;
   }
 }
 float value=clamp((log2(.317)-ev/max(1.,wt))*.721,-1.22,1.873);
 value*=smoothstep(4.,19.,wt)*mix(.29,1.,daylight);
 gl_FragColor=vec4(mix(.5+.25*value,last,retain),0.,0.,1.);
}`

export function spotMeter(uniforms,ortho,type){
  const spot=Array.from({length:8},()=>new THREE.Vector4())
  const hold={value:0},aspect={value:1},previous={value:null}
  const pass=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    vertexShader:screen,fragmentShader:measure,depthWrite:false,depthTest:false,
    uniforms:{...uniforms,spot:{value:spot},retain:hold,previous,aspect}
  }))
  pass.frustumCulled=false
  const p=vec()
  let a=new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false}),b=a.clone()
  let subject=null,at=0
  return (renderer,frame,camera)=>{
    const animal=frame.animal
    const target=frame.macro?animal:frame.diver
    uniforms.adapting.value=0
    if(frame.index>=0||!target){
      subject=null
      uniforms.meter.value=null
      return
    }
    uniforms.adapting.value=+!frame.macro
    if(frame.macro)for(let i=0;i<spot.length;i++){
      const ball=animal.shell[i+2]
      p.copy(ball.pos).applyMatrix4(camera.matrixWorldInverse)
      const d=Math.max(.01,-p.z)
      p.applyMatrix4(camera.projectionMatrix)
      spot[i].set(.5+.5*p.x,.5+.5*p.y,d,.5*ball.radius*camera.projectionMatrix.elements[5]/d)
    }
    const elapsed=frame.t-at
    hold.value=subject===target&&elapsed>=0?Math.exp(-(frame.macro?6.8:2.93)*elapsed):0
    subject=target;at=frame.t
    aspect.value=camera.aspect
    previous.value=hold.value?b.texture:null
    renderer.setRenderTarget(a)
    renderer.render(pass,ortho)
    uniforms.meter.value=a.texture
    const temp=a;a=b;b=temp
  }
}
