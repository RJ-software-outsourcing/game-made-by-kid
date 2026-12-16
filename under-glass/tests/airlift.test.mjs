import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,materials} from '../src/core.js'
import {liftIndex,airlift} from '../src/airlift.js'

function fixture(){
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute([
    -10,12,4,  .3,1,-.03,  -.1,.8,.41,
     0,-.2,-.02,  1,2,4,   -3,1,0
  ],3))
  const tag=[0,32,32,32,6,6].flatMap(i=>[0,0,0,i])
  assert.equal(tag[7],materials.amber)
  g.setAttribute('pigment',new THREE.Float32BufferAttribute(tag,4))
  g.setIndex([0,4,5,3,1,2,5,4,0])
  return g
}

test('airlift shares lighting and poses but uses the exact tube faces and bounds',()=>{
  const g=fixture(),h=liftIndex(g)
  assert.equal(h.attributes,g.attributes)
  assert.deepEqual([...h.index.array],[3,1,2])
  assert.equal(g.index.array.length,9)
  assert.ok(h.boundingBox.containsPoint(vec()))
  assert.ok(h.boundingBox.getSize(vec()).length()<1.4)
  // Per-vertex light is attached after indexing.
  const light=new THREE.Float32BufferAttribute(Array(6*4).fill(1),4)
  g.setAttribute('bounce',light)
  assert.equal(h.attributes.bounce,light)
})

function scene(){
  const vp=new THREE.Matrix4(),uniforms={primaryVP:{value:vp},openTube:{value:0}}
  const vent=airlift(uniforms,defines=>new THREE.ShaderMaterial({defines,uniforms}))
  const edge=new THREE.Mesh(fixture(),new THREE.ShaderMaterial())
  vent.bind(fixture(),edge)
  return {vp,uniforms,vent,edge}
}

test('the primary pass yields only the in-view tube and oblique glass edges',()=>{
  const {vp,uniforms,vent,edge}=scene()
  const outside=vec(0,10,70),side=vec(33,11,58)
  assert.equal(vent.prepare(outside,true),true)
  assert.equal(uniforms.openTube.value,1)
  assert.equal(edge.visible,true)
  vent.restore()
  assert.equal(uniforms.openTube.value,0)
  vp.makeTranslation(5,0,0)
  assert.equal(vent.prepare(outside,true),false)
  assert.equal(uniforms.openTube.value,0)
  assert.equal(vent.prepare(side,true),true)
  assert.equal(edge.visible,false)
  assert.equal(uniforms.openTube.value,0)
  vent.restore()
  assert.equal(edge.visible,true)
  edge.visible=false
  assert.equal(vent.prepare(side,true),false)
  vent.restore()
  assert.equal(edge.visible,false)
})

test('the same vertices restore the original depth without clearing foreground silhouettes',()=>{
  const {vent}=scene(),passes=[]
  const background={},layer={},renderer={
    autoClear:true,setRenderTarget(t){this.target=t},setClearColor(){},
    render(group){
      passes.push([this.target,this.autoClear,group.children.map(item=>item.material)])
      if(this.target===background)throw Error('device interrupted')
    }
  }
  vent.prepare(vec(44,11,45),true)
  vent.restore()
  assert.throws(()=>vent.draw(renderer,{},background,layer),/interrupted/)
  assert.equal(passes[0][0],layer)
  assert.equal(passes[1][0],background)
  assert.equal(passes[0][1],true)
  assert.equal(passes[1][1],false)
  assert.ok(passes[0][2].every(m=>m===vent.surface))
  assert.ok(passes[1][2].every(m=>m===vent.resolve))
  assert.equal(vent.resolve.vertexShader,vent.surface.vertexShader)
  assert.equal(renderer.autoClear,true)
  assert.throws(()=>vent.draw(renderer,{},background,layer),/interrupted/)
  assert.ok(passes[2][2].every(m=>m===vent.surface))
})
