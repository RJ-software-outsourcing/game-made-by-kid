import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng} from '../src/core.js'
import {Shape} from '../src/shape.js'
import {strips,linkStrips} from '../src/strips.js'
import {release} from '../src/storage.js'

const block=384*3
function expand(data,read,start=0,last=data.length){
  const stop=data instanceof Uint32Array?4294967295:65535
  let j=0,a,b
  for(let i=start;i<last;i++){
    const c=data[i]
    if(c===stop){j=0;continue}
    if(j>=2&&a!==b&&b!==c&&c!==a){
      if(j%2)read(b,a,c)
      else read(a,b,c)
    }
    j++;a=b;b=c
  }
}
function check(source,mesh,begin=0,last=mesh.offsets.length-1){
  let a=mesh.ranges?mesh.ranges[begin].start:begin*block
  const end=mesh.ranges?mesh.ranges[last]?.start??source.length:Math.min(last*block,source.length)
  function skip(){
    while(a<end&&(source[a]===source[a+1]||source[a+1]===source[a+2]||source[a]===source[a+2]))a+=3
  }
  expand(mesh.data,(x,y,z)=>{
    skip()
    const i=source[a],j=source[a+1],k=source[a+2]
    if(!(i===x&&j===y&&k===z||i===y&&j===z&&k===x||i===z&&j===x&&k===y))
      assert.fail('different face at '+a/3+' from '+[i,j,k]+' to '+[x,y,z])
    a+=3
  },mesh.offsets[begin],mesh.offsets[last])
  skip()
  assert.equal(a,end)
}

test('strip restart boundaries retain the face sequence, orientation and draw intervals',()=>{
  const r=rng(724)
  for(let pass=0;pass<12;pass++){
    const g=new Shape()
    for(let j=0;j<32;j++){
      const n=4+Math.floor(r(0,11))
      g.patch(n+1,n,(x,y)=>g.point(vec(x,y,j),[3,64,22]),j%2===0)
      const a=g.length-4
      g.index.push(a,a+1,a+2,a+2,a+1,a+3)
      if(j%4===0)g.index.push(0,2,1,0,0,0)
    }
    const data=new Uint16Array(g.index)
    const spin=(i)=>{const x=data[i];data[i]=data[i+1];data[i+1]=data[i+2];data[i+2]=x}
    for(let j=0;j<data.length;j+=3){
      if(r()<.65)spin(j)
      if(r()<.33)spin(j)
    }
    const encoded=strips(data)
    assert.ok(encoded&&encoded.data.length<data.length*.7)
    check(data,encoded)
    for(let i=1;i<encoded.offsets.length;i++)check(data,encoded,i-1,i)
  }
})

function bank(){
  const rows=97,cols=36,g=new Shape()
  g.patch(cols,rows,(x,y)=>g.point(vec(x,y,0),[3,64,22]))
  const data=Uint32Array.from(g.index,x=>x+65532)
  const lengths=[3,51,132,36,3105,564,462,5616,210,1053]
  const regions=[]
  let start=0
  for(const count of lengths){
    regions.push({start,count})
    start+=count
  }
  regions.push({start,count:data.length-start})
  return {data,regions}
}

test('the 32-bit restart marker is distinct from vertex 65535, even with irregular cells',()=>{
  const {data,regions}=bank(),result=strips(data,regions)
  assert.ok(result.data.includes(65535))
  assert.ok(result.data.includes(4294967295))
  assert.ok(result.data.length<data.length*.47)
  result.ranges=regions
  check(data,result)
  for(let i=0;i<regions.length;i++)check(data,result,i,i+1)
  const marker=new Uint16Array(384)
  marker.set([1,2,3,3,2,65535])
  assert.equal(strips(marker),null)
  const scatter=Uint16Array.from({length:384},(_,i)=>i)
  assert.equal(strips(scatter),null)
})

test('a strip draw clips a material to the frustum and restores the renderer on an exception',()=>{
  const {data,regions}=bank(),r=regions[3],end=regions[7].start
  const observed=[],gl={TRIANGLES:4,TRIANGLE_STRIP:5,drawElements(...values){observed.push(values)}}
  const info={render:{triangles:0}}
  let fail=false
  const renderer={info,getContext:()=>gl,
    renderBufferDirect(camera,scene,g){
      const {start,count}=g.drawRange
      info.render.triangles+=count/3
      gl.drawElements(gl.TRIANGLES,count,5125,start*4)
      if(fail)throw Error('draw interrupted')
    }}
  const index=new THREE.BufferAttribute(data,1)
  index.regions=regions
  const geometry=new THREE.BufferGeometry(),object=new THREE.Mesh(geometry)
  geometry.setIndex(index).setDrawRange(r.start,end-r.start)
  const state=linkStrips(renderer)
  state.prepare(index)
  assert.equal(index.array,data)
  const expected=strips(data,regions)
  const first=regions[4].start,group={start:first,count:90000}
  function draw(){renderer.renderBufferDirect(null,null,geometry,{},object,group)}
  draw()
  const a=expected.offsets[4],b=expected.offsets[7]
  assert.deepEqual(observed[0],[gl.TRIANGLE_STRIP,b-a,5125,a*4])
  assert.ok(Math.abs((end-first)/3-info.render.triangles)<1e-8)
  fail=true
  assert.throws(draw,/draw interrupted/)
  assert.equal(geometry.index,index)
  assert.deepEqual(geometry.drawRange,{start:r.start,count:end-r.start})
  gl.drawElements(gl.TRIANGLES,3,5125,0)
  assert.equal(observed[2][0],gl.TRIANGLES)
  const disposable=new THREE.BufferAttribute(data.slice(),1)
  disposable.onUpload(release)
  state.prepare(disposable)
  assert.equal(disposable.array,null)
  assert.equal(state.stats.count,2)
})
