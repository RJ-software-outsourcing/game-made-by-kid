// node tests/resume.mjs /absolute/path/to/compiled-prefix
// Runs the real offline integrators on the same miniature scene several
// times. There is no dependency on a browser, a GPU, or the photograph set.
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

const dir=mkdtempSync(join(tmpdir(),'glass-tiles-'))
try{
  const prefix=resolve(process.argv[2]||'build/glass')
  const geometry=join(dir,'surfaces')
  const triangles=Buffer.alloc(40*6)
  const a=[-11,2,-9],b=[-11,2,9],c=[11,2,9],d=[11,2,-9]
  const faces=[[a,b,c],[c,d,a],[a,b,[-11,16,-5]],[d,c,[11,15,4]],[[4,5,7],[2,11,-4],[-7,14,-6]],[[4,5,7],[-1,5,-8],[2,11,-4]]]
  for(const [i,face] of faces.entries()){
    for(const [j,x] of face.flat().entries())triangles.writeFloatLE(x,40*i+j*4)
    triangles.set([161,142,69,1],40*i+36)
  }
  writeFileSync(geometry,triangles)
  const n=8281,surface=Buffer.alloc(20*n)
  for(let i=0;i<n;i++){
    surface.writeFloatLE((i%91-45)*.181,20*i)
    surface.writeFloatLE(3.4,20*i+4)
    surface.writeFloatLE(((i/91|0)-45)*.18,20*i+8)
    surface.writeInt16LE(32767,20*i+14)
    surface.writeInt16LE(8,20*i+18)
  }
  writeFileSync(geometry+'.vtx',surface)
  writeFileSync(geometry+'.sites',Buffer.alloc(12*256*3*4))
  writeFileSync(geometry+'.floor',Buffer.from(new Float32Array(480*320).fill(2).buffer))
  const jobs={
    canopy:[n*2,(r,t,p)=>[geometry+'.vtx',p,r,t]],
    incident:[n*4,(r,t,p)=>[geometry+'.vtx',p,r,t,5]],
    transport:[(16**3*9+480*320)*4,(r,t,p)=>[p,16,r,5,t,geometry+'.floor']],
    gloss:[(16*32*12*4)+160,(r,t,p)=>[p,16,r,t,geometry+'.sites']]
  }
  for(const [tool,[size,params]] of Object.entries(jobs)){
    const result=join(dir,tool)
    const run=(r,t,root=prefix)=>execFileSync(root+'-'+tool,[geometry,...params(r,t,result).map(String)],{encoding:'utf8'})
    const read=()=>readFileSync(result)
    run(12,3)
    const baseline=read()
    assert.equal(baseline.length,size)
    assert.ok(baseline.some(x=>x>0))
    assert.match(run(12,1),/[1-9]\d* cached samples\s*$/)
    assert.deepEqual(read(),baseline)
    const block=result+'.parts/0.part'
    const corrupt=readFileSync(block)
    corrupt[corrupt.length-1]^=255
    writeFileSync(block,corrupt)
    assert.match(run(12,4),/[1-9]\d* cached samples\s*$/)
    assert.deepEqual(read(),baseline)
    assert.match(run(8,2),/ 0 cached samples\s*$/)
    if(process.argv[3]){
      run(12,2,resolve(process.argv[3]))
      assert.deepEqual(read(),baseline)
    }
    console.log(tool, size, 'bytes verified')
  }
}finally{
  rmSync(dir,{recursive:true,force:true})
}
