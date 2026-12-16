// Exercise the production contact function in a separate WebGL context.
// Read vertices back with transform feedback before any rasterisation.
import {vec} from '../src/core.js'
import {foamTop} from '../src/habitat.js'
import {foamSweep} from '../src/shaders.js'
import {fernSamples} from './fern-fixture.mjs'

export function checkRoot(){
  const gl=document.createElement('canvas').getContext('webgl2')
  if(!gl)throw Error('This check requires WebGL 2')
  const {crown,points}=fernSamples()
  function compile(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    return shader
  }
  try{
    const program=gl.createProgram()
    gl.attachShader(program,compile(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    layout(location=0) in vec3 origin;
    layout(location=1) in vec3 moved;
    layout(location=2) in float stem;
    out vec3 result;
    uniform vec4 sponges[18];
    uniform vec3 dentAxis[18];
    ${foamSweep}
    void main(){
      result=sweepPorousSurfaces(origin,moved,stem);
      gl_Position=vec4(0.,0.,0.,1.);
    }`))
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    out vec4 colour;
    void main(){colour=vec4(0.);}
    `))
    gl.transformFeedbackVaryings(program,['result'],gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const full=points.length,count=2*full
    const src=new Float32Array(7*count),dst=new Float32Array(3*count)
    const buffer=gl.createBuffer(),feedback=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    for(const i of [0,1,2]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,i*12)
    }
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,gl.createTransformFeedback())
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,feedback)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,dst.byteLength,gl.DYNAMIC_READ)
    const pad=gl.getUniformLocation(program,'sponges[17]')
    const axis=gl.getUniformLocation(program,'dentAxis[17]')
    gl.uniform1f(gl.getUniformLocation(program,'padShoot'),crown.id)
    let anchors=0,total=0,worst=0,overlap=0,witness=0,below=0
    const a=vec(),b=vec(),c=vec(),root=crown.base
    gl.enable(gl.RASTERIZER_DISCARD)
    for(let k=0;k<32;k++){
      const t=k*Math.PI/16,depth=.19-.19*Math.cos(t)
      const hit=vec(root.x+.17*Math.sin(t),foamTop,root.z+.08*Math.cos(t))
      const n=vec(.281*Math.sin(3*t),1,.446*Math.cos(2*t)).normalize()
      const move=vec(.27*Math.sin(4*t),-.62+.37*Math.sin(t),.161*Math.cos(3*t))
      gl.uniform4f(pad,hit.x,hit.y,hit.z,depth)
      gl.uniform3f(axis,n.x,n.y,n.z)
      for(let i=0;i<count;i++){
        const {p,weight}=points[i%full]
        a.copy(p)
        if(i>=full)a.lerp(root,.4)
        a.toArray(src,i*7)
        // A contact can press the low leaves down and slide them sideways.
        b.copy(a).addScaledVector(move,weight).toArray(src,i*7+3)
        src[i*7+6]=crown.id
      }
      gl.bufferData(gl.ARRAY_BUFFER,src,gl.DYNAMIC_DRAW)
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS,0,count)
      gl.endTransformFeedback()
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,feedback)
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,dst)
      for(let i=0;i<count;i++){
        a.fromArray(src,7*i)
        b.fromArray(dst,3*i)
        if(!Number.isFinite(b.lengthSq()))throw Error('Non-finite plant vertex')
        if(a.y<foamTop+.019){
          c.copy(a).addScaledVector(n,-depth*Math.exp(-1.54*a.distanceToSquared(hit)))
          worst=Math.max(worst,b.distanceTo(c))
          anchors++
          if(depth>.3&&a.distanceTo(b)>.23)witness++
        }
        // Invert the analytic dent more accurately than the realtime
        // solver, then evaluate the uncompressed disc in its rest frame.
        c.copy(b)
        for(let j=0;j<12;j++){
          const pressure=depth*Math.exp(-1.54*c.distanceToSquared(hit))
          c.copy(b).addScaledVector(n,pressure)
        }
        const buried=Math.min(2.25-Math.hypot(c.x-10.75,c.z+7.27),foamTop-c.y)
        overlap=Math.max(overlap,buried)
        if(buried>.001)below++
        total++
      }
    }
    gl.disable(gl.RASTERIZER_DISCARD)
    const error=gl.getError()
    const report={total,anchors,witness,worst,below,overlap,error}
    if(!witness||worst>.0001||below||error)throw Error(JSON.stringify(report))
    return report
  }finally{
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
