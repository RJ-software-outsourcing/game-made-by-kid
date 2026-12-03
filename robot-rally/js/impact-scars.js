import * as T from '../vendor/three.module.js'

// Contact decals share one draw call. A ray is cast only on impact.
// The face normal and local hit point keep the scrape on its armor plate.
export class ImpactScars {
  constructor(chest) {
    this.chest = chest
    this.bent = new Map()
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
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(1,1),material,8)
    this.mesh.name = 'Scored armor'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.torn = new T.Group()
    this.hinge = new T.Group()
    this.torn.add(this.hinge)
    const steel=new T.MeshStandardMaterial({color:0x899298,metalness:.76,roughness:.37})
    const char=new T.MeshStandardMaterial({color:0x261d19,metalness:.64,roughness:.65})
    const edge=new T.Shape()
    edge.moveTo(-.13,0);edge.lineTo(.116,-.018);edge.lineTo(.145,-.15)
    edge.lineTo(.059,-.126);edge.lineTo(.037,-.232);edge.lineTo(-.071,-.192)
    edge.lineTo(-.132,-.211);edge.closePath()
    const flap=new T.Mesh(new T.ExtrudeGeometry(edge,{depth:.019,bevelEnabled:true,bevelSegments:1,bevelSize:.007,bevelThickness:.005}),steel)
    this.hinge.add(flap)
    for(const x of [-.086,.083]){
      const tether=new T.Mesh(new T.CylinderGeometry(.014,.009,.19,5),char)
      tether.position.set(x,-.069,-.02);tether.rotation.z=.23
      this.torn.add(tether)
    }
    chest.add(this.mesh,this.torn)
    this.clear()
  }
  clear() {
    for (const [geometry,original] of this.bent) {
      for (const id of ['position','color','normal']) {
        const live=geometry.attributes[id]
        if(live.array.length !== original[id].length) continue
        live.array.set(original[id])
        live.needsUpdate=true
      }
    }
    this.bent.clear()
    this.next = this.mesh.count = 0
    this.mesh.visible = this.torn.visible = false
  }
  dent(geometry,point,normal,damage) {
    const {position,color}=geometry.attributes
    if(!this.bent.has(geometry)) this.bent.set(geometry,{position:position.array.slice(),color:color.array.slice(),normal:geometry.attributes.normal.array.slice()})
    const radius=Math.min(.46,.32+damage*.004)
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i), y=position.getY(i), z=position.getZ(i)
      const dist=(x-point.x)**2+(y-point.y)**2+(z-point.z)**2
      if(dist>=radius*radius) continue
      const weight=1-dist/(radius*radius)
      const original=this.bent.get(geometry).position
      const pushed=(original[i*3]-x)*normal.x+(original[i*3+1]-y)*normal.y+(original[i*3+2]-z)*normal.z
      const depth=Math.max(0,Math.min(.145-pushed,(.075+Math.min(.048,damage*.003))*weight*weight))
      position.setXYZ(i,x-normal.x*depth,y-normal.y*depth,z-normal.z*depth)
      const soot=1-weight*.46
      color.setXYZ(i,color.getX(i)*soot,color.getY(i)*soot,color.getZ(i)*soot)
    }
    geometry.computeVertexNormals()
    color.needsUpdate=position.needsUpdate=true
  }
  strike(body,heading,damage) {
    body.updateWorldMatrix(true,false)
    this.target.set(Math.sin(this.next*2.4)*.12,.045+(this.next%3)*.046,0).applyMatrix4(this.chest.matrixWorld)
    this.direction.set(-Math.sin(heading),-.16,-Math.cos(heading)).normalize()
    this.ray.set(this.target.addScaledVector(this.direction,-1.9),this.direction)
    const hit = this.ray.intersectObject(body,false)[0]
    if (!hit?.face) return
    const node = this.stamp
    node.position.copy(this.chest.worldToLocal(hit.point))
    this.dent(body.geometry,node.position,hit.face.normal,damage)
    const crater=this.ray.intersectObject(body,false)[0]
    if(crater) node.position.copy(this.chest.worldToLocal(crater.point))
    node.position.addScaledVector(hit.face.normal,.009)
    node.quaternion.setFromUnitVectors(this.normal,hit.face.normal)
    if(!this.torn.visible && this.next>=1){
      this.torn.position.copy(node.position)
      this.torn.quaternion.copy(node.quaternion)
      this.torn.visible=true
    }
    node.rotateZ(this.next*2.39)
    node.scale.setScalar(Math.min(.53,.26+damage*.009))
    node.updateMatrix()
    this.mesh.setMatrixAt(this.next++ % 8,node.matrix)
    this.mesh.count = Math.min(8,this.next)
    this.mesh.instanceMatrix.needsUpdate = this.mesh.visible = true
  }
  swing(time,damage) {
    if(this.torn.visible) this.hinge.rotation.x=-.49-1.16*damage+Math.sin(time*8)*(.09+.15*damage)
  }
  dispose() {
    this.torn.removeFromParent()
    const materials=new Set()
    this.torn.traverse(n=>{if(n.isMesh){n.geometry.dispose();materials.add(n.material)}})
    for(const m of materials) m.dispose()
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mesh.dispose()
  }
}
