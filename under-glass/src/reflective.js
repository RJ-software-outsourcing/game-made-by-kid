// Reflective shadow map for the moving suit lamp. Only the aquarium
// lights are preintegrated. Every sampled patch below follows the actual
// current surface, including deflected plants, foam and shrimp.
import {THREE,vec} from './core.js'

// Use two colour attachments. The first holds linear pigment and a
// leaf-transmission coefficient, the other the emitter-facing normal.
export const captureFragment=/* glsl */`
centroid in vec4 ink;
centroid in vec3 worldPos,N;
layout(location=0) out vec4 pigmentOut;
layout(location=1) out vec4 normalOut;
void main(){
 vec3 n=normalize(N);
 if(dot(n,cameraPosition-worldPos)<0.)n=-n;
 vec3 r=pow(clamp(ink.rgb,vec3(0.),vec3(.934)),vec3(2.18));
 #ifdef FLORA
   float leaf=.42;
   r*=vec3(.793,.871,.663);
 #else
   float leaf=0.;
 #endif
 pigmentOut=vec4(r,leaf);
 normalOut=vec4(n*.5+.5,1.);
}
`

const gather=/* glsl */`
uniform sampler2D albedoMap,normalMap,lampDepth;
uniform mat4 lampInv,lampVP;
uniform vec3 lightPos,beam,volumeCenter;
uniform float lamp;
layout(location=0) out vec4 bouncing;
layout(location=1) out vec4 axis;
const float dim=24., extent=15.;
const int count=96;
const float radius=.694;
float visible(vec4 q){
 if(q.w<.057)return 1.;
 vec3 v=q.xyz*(.5/q.w)+.5;
 if(any(greaterThan(abs(v.xy-.5),vec2(.5))))return 1.;
 float z=textureLod(lampDepth,v.xy,0.).r;
 float d=(v.z-z)*q.w*q.w/.057;
 // Give subcell geometry a soft penumbra.
 return 1.-.92*smoothstep(.149,.72,d);
}
void main(){
 vec3 cell=vec3(mod(gl_FragCoord.x,dim),gl_FragCoord.y,floor(gl_FragCoord.x/dim)+.5);
 vec3 p=volumeCenter+(cell/dim-.5)*extent;
 vec4 projected=lampVP*vec4(p,1.);
 vec3 irradiance=vec3(0.),moment=vec3(0.);
 float power=0.;
 if(abs(p.x)<15.7 && abs(p.z)<10.7 && p.y>0. && p.y<19.76){
   // A fixed equal-area spiral in lamp space. dA times incident cosine
   // cancels the projected-area factor. Finite emitter footprint keeps
   // a probe on the reflector from seeing an unbounded point light.
   vec2 ray=vec2(.576,.817445);
   for(int k=0;k<count;k++){
     vec2 offset=ray*sqrt((float(k)+.5)/float(count))*radius;
     ray=mat2(-.7373689,.6754903,-.6754903,-.7373689)*ray;
     vec2 uv=offset*(.5/.72654253)+.5;
     float z=textureLod(lampDepth,uv,0.).x;
     if(z>=.999999)continue;
     vec4 q=lampInv*vec4(uv*2.-1.,z*2.-1.,1.);
     vec3 point=q.xyz/q.w;
     vec3 w=point-p;
     float r2=max(.002,dot(w,w));
     vec3 wi=w*inversesqrt(r2);
     vec3 n=textureLod(normalMap,uv,0.).rgb*2.-1.;
     vec4 rho=textureLod(albedoMap,uv,0.);
     float emitter=dot(n,-wi);
     float shape=max(0.,emitter)+rho.w*max(0.,-emitter);
     if(shape<.0005)continue;
     float c=inversesqrt(1.+dot(offset,offset));
     float d=1./(q.w*c);
     float da=radius*radius*c*c*c*d*d/float(count);
     float cone=smoothstep(.82,.975,c);
     float flux=7.8*cone*da/(1.+.36*d*d);
     vec4 source=vec4(uv*2.-1.,z*2.-1.,1.)/q.w;
     float vis=visible(mix(source,projected,.51));
     vis*=visible(mix(source,projected,.84));
     float factor=shape*vis*flux/(.071+r2+da);
     vec3 light=rho.rgb*factor;
     float weight=dot(light,vec3(.213,.715,.072));
     moment+=wi*weight;
     power+=weight;
     irradiance+=light;
   }
 }
 // Square-root encoding also works on GPUs limited to UNORM targets.
 bouncing=vec4(sqrt(max(vec3(0.),irradiance*vec3(1.,.935,.775)*lamp*.25)),1.);
 axis=vec4(.5+.5*moment/max(.0001,power),1.);
}
`

export const receive=/* glsl */`
uniform sampler2D lampBounce,lampDirection;
uniform vec3 volumeCenter;
vec3 volumeSample(sampler2D atlas,vec3 q){
 float z=q.z*24.-.5;
 vec2 uv=vec2((q.x+floor(z))/24.,q.y);
 vec3 a=textureLod(atlas,uv,0.).rgb;
 vec3 b=textureLod(atlas,uv+vec2(1./24.,0.),0.).rgb;
 return mix(a,b,fract(z));
}
vec3 lampIndirect(vec3 p,vec3 n,float transmission){
 if(lamp<=0.||indirect<.5)return vec3(0.);
 vec3 q=(p+.117*n-volumeCenter)/15.+.5;
 vec3 d=min(q,1.-q);
 float fade=smoothstep(.023,.163,min(d.x,min(d.y,d.z)));
 if(fade<=.0)return vec3(0.);
 vec3 rgb=volumeSample(lampBounce,q);
 vec3 l=volumeSample(lampDirection,q)*2.-1.;
 float direct=dot(n,l);
 // First angular moment with an isotropic residual, including the
 // backwards lobe of translucent leaves.
 float directional=max(0.,direct)+transmission*max(0.,-direct);
 float isotropic=.25*(1.+transmission)*(1.-min(length(l),1.));
 return 4.*rgb*rgb*fade*(directional+isotropic);
}
`

export function reflectiveLamp(type){
  const map=new THREE.WebGLMultipleRenderTargets(768,768,2,{
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
    depthTexture:new THREE.DepthTexture(768,768,THREE.UnsignedIntType)
  })
  const field=new THREE.WebGLMultipleRenderTargets(24*24,24,2,{
    type,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter
  })
  const center=vec()
  const inverse=new THREE.Matrix4()
  const values={
    lampDepth:map.depthTexture,lampBounce:field.texture[0],lampDirection:field.texture[1],volumeCenter:center
  }
  const cam=new THREE.Camera()
  let plane=null
  function inject(renderer,uniforms){
    if(!plane){
      const {lampVP,lampDepth,lightPos,beam,lamp,volumeCenter}=uniforms
      const material=new THREE.ShaderMaterial({
        uniforms:{lampVP,lampDepth,lightPos,beam,lamp,volumeCenter,
          albedoMap:{value:map.texture[0]},normalMap:{value:map.texture[1]},lampInv:{value:inverse}},
        glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:gather
      })
      plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material)
      plane.frustumCulled=false
    }
    inverse.copy(uniforms.lampVP.value).invert()
    center.copy(uniforms.lightPos.value).addScaledVector(uniforms.beam.value,5.06)
    renderer.setRenderTarget(field)
    renderer.render(plane,cam)
  }
  return {map,values,inject}
}
