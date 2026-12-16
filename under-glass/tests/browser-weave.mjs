import {vec,rng} from '../src/core.js'
import {mould,weaveDistance,weaveTexture,growAroundWeave} from '../src/weave.js'
import {Shape} from '../src/shape.js'
import {weaveSweep} from '../src/shaders.js'

// Run the very same shader function with transform feedback, away from
// Three's active GL context. Read the post-contact points back from the GPU.
export function checkWeave(){
  const gl=document.createElement('canvas').getContext('webgl2')
  if(!gl)throw Error('WebGL2 required')
  const shader=(type,src)=>{
    const stage=gl.createShader(type)
    gl.shaderSource(stage,src)
    gl.compileShader(stage)
    if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage))
    return stage
  }
  try{
    const program=gl.createProgram()
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    layout(location=0) in vec3 origin;
    layout(location=1) in vec3 destination;
    out vec3 contact;
    ${weaveSweep}
    void main(){
      contact=sweepLattice(origin,destination);
      gl_Position=vec4(0.,0.,0.,1.);
    }`))
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    out vec4 pixel;
    void main(){pixel=vec4(1.);}`))
    gl.transformFeedbackVaryings(program,['contact'],gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const {width,height,depth,data}=weaveTexture().image
    gl.bindTexture(gl.TEXTURE_3D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])
      gl.texParameteri(gl.TEXTURE_3D,p,gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,width,height,depth,0,gl.RED,gl.UNSIGNED_BYTE,data)
    gl.uniform1i(gl.getUniformLocation(program,'weave'),0)

    const r=rng(441868),g=new Shape(),p=vec(),n=vec(),a=vec(),b=vec(),q=vec()
    mould().emit(g,[53,52,53])
    const input=new Float32Array(2*g.xyz.length)
    const output=new Float32Array(g.xyz.length)
    const count=g.xyz.length/3
    let clear=0
    for(let i=0;i<count;i++){
      p.fromArray(g.xyz,3*i)
      weaveDistance(p,n)
      a.copy(p).addScaledVector(n,r(.018,.213))
      growAroundWeave(a)
      b.copy(p).addScaledVector(n,-r(.004,.411))
      if(weaveDistance(b)>.04)clear++
      a.toArray(input,6*i)
      b.toArray(input,6*i+3)
    }
    gl.bindVertexArray(gl.createVertexArray())
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,input,gl.STATIC_DRAW)
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)
    }
    const dst=gl.createBuffer()
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,gl.createTransformFeedback())
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,dst)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,output.byteLength,gl.DYNAMIC_READ)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS,0,count)
    gl.endTransformFeedback()
    gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,dst)
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,output)

    let missed=0,through=0,moved=0,invalid=0,worst=0,total=0
    for(let i=0;i<count;i++){
      a.fromArray(input,6*i)
      b.fromArray(output,3*i)
      const distance=b.distanceTo(a)
      if(!Number.isFinite(distance)||distance>.85){invalid++;continue}
      if(distance>.005)moved++
      total+=distance
      const gap=weaveDistance(b)
      if(gap<-.001)missed++
      worst=Math.min(worst,gap)
      for(let t=.002;t<distance;t+=.004){
        if(weaveDistance(q.copy(a).lerp(b,t/distance))<-.001){through++;break}
      }
    }
    return {count,clear,moved,missed,through,invalid,mean:total/count,worst,glError:gl.getError()}
  }finally{
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
