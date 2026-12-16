import {THREE} from './core.js'
import {slots,bands,integrate} from './water-path.js'
import {common,screen} from './shaders.js'

// Integrate along camera rays, independently of the depth of the opaque
// surfaces. Each channel pair contains unattenuated sky and lamp light
// for one interval. Derive the fraction of the last interval from the
// final depth at full display resolution, even along a one-pixel antenna.
const code='#define FOG 1\n'+common+/* glsl */`
uniform mat4 invVP;
in vec2 st;
${bands}
vec3 direction;
float endOfRay;
vec2 interval(float a,float b){
  if(a>=endOfRay)return vec2(0.);
  float width=b-a;
  // In the last occupied interval sample only the water. Its full
  // width is factored out by the overlap calculation in the lens pass.
  float span=min(endOfRay,b)-a;
  vec2 sum=vec2(0.);
  for(int i=0;i<11;i++){
    float t=a+span*(float(i)+.5)/11.;
    vec3 p=eye+direction*t;
    vec3 map=fromSun(p);
    float lit=smoothstep(-.001,0.,min(texture2D(blocker,map.xy).r,texture2D(actors,map.xy).r)-map.z);
    float sky=gi(p).a*lit;
    sum.x+=sky*(.15+waterLight(p));
    if(lamp>.0)sum.y+=flash(p).r*.021;
  }
  return sum*(width/11.);
}
void main(){
  vec4 target=invVP*vec4(st*2.-1.,0.,1.);
  direction=normalize(target.xyz/target.w-eye);
  vec3 room=vec3(15.,10.,10.)-sign(direction)*(eye-vec3(0.,10.,0.));
  vec3 farPlane=room/max(abs(direction),vec3(.00001));
  endOfRay=min(min(farPlane.x,farPlane.y),farPlane.z)+.73;
${integrate}
}
`
export function hazeGrid(renderer,uniforms,ortho){
  const gl=renderer.getContext()
  if(gl.getParameter(gl.MAX_DRAW_BUFFERS)<4||gl.getParameter(gl.MAX_COLOR_ATTACHMENTS)<4)return null
  const grid=new THREE.WebGLMultipleRenderTargets(2,2,4,{
    type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false,
    minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter
  })
  const shader=new THREE.ShaderMaterial({
    vertexShader:screen,fragmentShader:code,glslVersion:THREE.GLSL3,uniforms,
    depthWrite:false,depthTest:false
  })
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader)
  quad.frustumCulled=false
  let valid=false,failed=false
  function reset(){
    if(valid)grid.dispose()
    valid=false
    for(const name of slots)uniforms[name].value=null
  }
  function draw(width,height){
    if(failed)return false
    const w=Math.ceil(width/8),h=Math.ceil(height/8)
    if(w!==grid.width||h!==grid.height){
      grid.setSize(w,h)
      valid=false
    }
    renderer.setRenderTarget(grid)
    if(!valid){
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
        renderer.setRenderTarget(null)
        failed=true
        grid.dispose()
        return false
      }
      valid=true
      for(let i=0;i<4;i++)uniforms[slots[i]].value=grid.texture[i]
    }
    renderer.render(quad,ortho)
    return true
  }
  return {draw,reset,shader}
}
