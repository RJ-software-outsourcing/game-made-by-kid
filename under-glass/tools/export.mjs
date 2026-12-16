// Export the exact rest pose of the planted tank for offline transport.
// Consecutive 40-byte records: three float3 positions and sRGB + material.
// Animals, the diver and the top layer of mobile stones remain dynamic.
import {openSync,writeFileSync,writeSync,closeSync} from 'node:fs'
import {THREE,vec,materials} from '../src/core.js'
import {buildTank} from '../src/landscape.js'
import {openCanopy} from '../src/space.js'
import {grow} from '../src/flora.js'
import {Habitat} from '../src/habitat.js'
import {bedMeshes,chart,layout} from '../src/occlusion.js'

const output=process.argv[2]
if(!output)throw Error('Pass a path for the temporary triangle file')
const scene=new THREE.Scene(),world=new Habitat()
const fx={clear:new THREE.MeshBasicMaterial(),solid:new THREE.MeshBasicMaterial(),aggregate:new THREE.MeshBasicMaterial(),plant:new THREE.MeshBasicMaterial(),uniforms:{bends:{}}}
const hardware=buildTank(scene,world,fx)
const plants=process.argv.includes('--dive')?
  openCanopy(scene,world,fx,grow(new THREE.Scene(),world,fx)):grow(scene,world,fx)
const fd=openSync(output,'w')
const buffer=Buffer.alloc(40960*40)
const floating=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.length/4)
let offset=0,count=0
const points=[vec(),vec(),vec()],matrix=new THREE.Matrix4(),color=new THREE.Color()
function flush(){
  if(offset>0)writeSync(fd,buffer,0,offset*4)
  offset=0
}
function exportTriangles(object,instance){
  const g=object.geometry,p=g.attributes.position.array,a=g.attributes.pigment.array,index=g.index.array
  if(object.isInstancedMesh){
    object.getMatrixAt(instance,matrix)
    object.getColorAt(instance,color)
  }else{
    matrix.copy(object.matrixWorld)
    color.setRGB(1,1,1)
  }
  const rgb=color.toArray()
  for(let j=0;j<index.length;j+=3){
    const i=index[j],m=a[4*i+3]
    if(m===materials.pearl||m===materials.glass)continue
    for(let k=0;k<3;k++){
      const v=points[k].fromArray(p,index[j+k]*3).applyMatrix4(matrix)
      // Keep the particle skin inside the glass exactly as in the vertex shader.
      if(object.isInstancedMesh){
        v.x=Math.min(14.999,Math.max(-14.999,v.x))
        v.z=Math.min(9.999,Math.max(-9.999,v.z))
        v.y=Math.max(.015,v.y)
      }
      floating[offset++]=v.x
      floating[offset++]=v.y
      floating[offset++]=v.z
    }
    for(let k=0;k<3;k++)buffer[offset*4+k]=Math.round(rgb[k]*(a[i*4+k]+a[index[j+1]*4+k]+a[index[j+2]*4+k])/3)
    buffer[offset*4+3]=m
    offset++
    if(offset===floating.length)flush()
    count++
  }
}
scene.updateMatrixWorld()
scene.traverse(o=>{
  if(!o.isMesh||o.material===fx.clear)return
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++)exportTriangles(o,i)
})
flush()
closeSync(fd)
writeFileSync(output+'.floor',Buffer.from(world.floor.buffer))
console.log('Exported',count,'triangles including',plants.plants.length,'independent plant shoots.')

if(process.argv.includes('--surfaces')){
  // Positions and normals in the exact order in which grow() and
  // buildTank() produced them, before the runtime splits the large meshes.
  const contact=openSync(output+'.vtx','w')
  const geometries=[...hardware,...plants.shapes]
  let v=0
  for(const g of geometries){
    const {position,normal,pigment}=g.attributes
    const buffer=Buffer.alloc(position.count*20)
    const p=new Float32Array(buffer.buffer),n=new Int16Array(buffer.buffer)
    for(let i=0;i<position.count;i++){
      for(let j=0;j<3;j++){
        p[5*i+j]=position.array[3*i+j]
        n[10*i+6+j]=normal.array[3*i+j]
      }
      n[10*i+9]=pigment.array[4*i+3]
    }
    writeSync(contact,buffer)
    v+=position.count
  }
  const piles=bedMeshes(scene)
  const normalMatrix=new THREE.Matrix3()
  const point=vec(),axis=vec()
  for(const m of piles){
    const {position,normal,pigment}=m.geometry.attributes
    if(position.count!==chart)throw Error('Unexpected stone surface')
    const buffer=Buffer.alloc(m.count*chart*20)
    const p=new Float32Array(buffer.buffer),n=new Int16Array(buffer.buffer)
    for(let k=0;k<m.count;k++){
      m.getMatrixAt(k,matrix)
      normalMatrix.getNormalMatrix(matrix)
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(matrix)
        axis.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize()
        point.x=Math.min(14.999,Math.max(-14.999,point.x))
        point.z=Math.min(9.999,Math.max(-9.999,point.z))
        point.y=Math.max(.015,point.y)
        const a=k*chart+i
        for(let j=0;j<3;j++){
          p[5*a+j]=point.getComponent(j)
          n[10*a+6+j]=Math.round(axis.getComponent(j)*32767)
        }
        n[10*a+9]=128|pigment.array[4*i+3]
      }
      v+=chart
    }
    writeSync(contact,buffer)
  }
  closeSync(contact)
  const id=layout(geometries,piles)
  if(id.count!==v)throw Error('Unexpected surface count')
  writeFileSync(output+'.vtx.json',JSON.stringify(id))
  console.log(id.stones,'fixed minerals')
  console.log('Exported',v,'vertices with normals in',geometries.length,'meshes.')
}
