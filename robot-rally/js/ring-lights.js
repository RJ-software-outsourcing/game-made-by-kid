import * as T from '../vendor/three.module.js'

// The light and haze share an axis. Open tapered volumes cost one extra
// draw per truss and do not require shadow maps or a post-processing pass.
export function ringLights(scene) {
  const axis=new T.Vector3(0,1,0), delta=new T.Vector3()
  const trusses=[[-2.6,6.3,1.3,0xb6ddff],[2.8,6.5,-1.7,0xffc395]].map(([x,y,z,color])=>{
    const spot=new T.SpotLight(color,142,20,.26,.68,2)
    spot.position.set(x,y,z)
    scene.add(spot,spot.target)
    const haze=new T.Mesh(new T.CylinderGeometry(.055,1,1,24,1,true),
      new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,
        uniforms:{tint:{value:new T.Color(color)}},
        vertexShader:'varying vec2 vUv; varying vec3 n,v;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader:'varying vec2 vUv;varying vec3 n,v;uniform vec3 tint;void main(){float edge=abs(dot(normalize(n),normalize(v)));float a=(.035+.065*edge)*smoothstep(0.,.16,vUv.y)*(1.-smoothstep(.76,1.,vUv.y));gl_FragColor=vec4(tint,a);}' }))
    haze.renderOrder=1
    scene.add(haze)
    return {spot,haze}
  })
  return (a,b) => {
    trusses.forEach(({spot,haze},i)=>{
      const bot=i?b:a
      spot.target.position.set(bot.x,.15,bot.z)
      delta.subVectors(spot.position,spot.target.position)
      const length=delta.length()
      haze.position.copy(spot.target.position).addScaledVector(delta,.5)
      haze.quaternion.setFromUnitVectors(axis,delta.normalize())
      haze.scale.set(1.03,length,1.03)
      spot.angle=Math.atan2(1.55,length)
    })
  }
}
