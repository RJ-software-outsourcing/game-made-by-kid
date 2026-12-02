import * as T from '../vendor/three.module.js'

// Four contact decals share one draw call. A ray is cast only on impact.
// The face normal and local hit point keep the scrape on its armor plate.
export class ImpactScars {
  constructor(chest) {
    this.chest = chest
    this.ray = new T.Raycaster()
    this.direction = new T.Vector3()
    this.target = new T.Vector3()
    this.stamp = new T.Object3D()
    this.normal = new T.Vector3(0,0,1)
    const material = new T.ShaderMaterial({
      transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2,
      vertexShader: 'varying vec2 mark; void main(){mark=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 mark;
        void main(){
          float r=length(mark), grit=fract(sin(dot(floor(mark*42.),vec2(17.1,67.7)))*1327.3);
          float burn=(1.-smoothstep(.18,.88,r+.15*grit))*.82;
          float cuts=(1.-smoothstep(.012,.062,abs(sin(mark.y*11.+mark.x*3.)*.19+mark.y*.25)))
            *(1.-smoothstep(.28,.91,abs(mark.x)))*(1.-smoothstep(.15,.72,abs(mark.y)));
          gl_FragColor=vec4(mix(vec3(.035,.019,.014),vec3(.84,.77,.64),cuts),max(burn,cuts)*(.72+.28*grit));
          #include <colorspace_fragment>
        }`
    })
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(1,1),material,4)
    this.mesh.name = 'Scored armor'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    chest.add(this.mesh)
    this.clear()
  }
  clear() {
    this.next = this.mesh.count = 0
    this.mesh.visible = false
  }
  strike(body,heading,damage) {
    body.updateWorldMatrix(true,false)
    this.target.set(0,.04+(this.next%3)*.028,0).applyMatrix4(this.chest.matrixWorld)
    this.direction.set(-Math.sin(heading),-.16,-Math.cos(heading)).normalize()
    this.ray.set(this.target.addScaledVector(this.direction,-1.9),this.direction)
    const hit = this.ray.intersectObject(body,false)[0]
    if (!hit?.face) return
    const node = this.stamp
    node.position.copy(this.chest.worldToLocal(hit.point)).addScaledVector(hit.face.normal,.005)
    node.quaternion.setFromUnitVectors(this.normal,hit.face.normal)
    node.rotateZ(this.next*2.39)
    node.scale.setScalar(Math.min(.29,.14+damage*.003))
    node.updateMatrix()
    this.mesh.setMatrixAt(this.next++ % 4,node.matrix)
    this.mesh.count = Math.min(4,this.next)
    this.mesh.instanceMatrix.needsUpdate = this.mesh.visible = true
  }
  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mesh.dispose()
  }
}
