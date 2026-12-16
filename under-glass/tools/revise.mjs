// Local rerenders after sculpting. The ray tracers consume the exact same
// surface record for a whole field or a list of changed samples. Indexing
// by all 20 bytes preserves coincidence at seams with different normals.
// Run 'select' on the two surface exports, trace the returned .vtx against
// the NEW triangle soup, then 'merge' once per lighting channel.
// Reuse in the far field is approximate. A full bake remains available.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

function digest(bytes){
  return createHash('sha256').update(bytes).digest('hex')
}
function words(a){
  return new Uint32Array(a.buffer,a.byteOffset,a.length/4)
}
function record(a,i){
  let h=2166136261
  for(let j=0;j<5;j++)h=Math.imul(h^a[5*i+j],16777619)
  return h^(h>>>16)
}
function equal(a,i,b,j){
  for(let k=0;k<5;k++)if(a[5*i+k]!==b[5*j+k])return false
  return true
}

export function select(previous,current,radius=.51){
  if(!previous.length||!current.length||previous.length%20||current.length%20)throw Error('Invalid surface record')
  if(!Number.isFinite(radius)||radius<0||radius>5)throw Error('Invalid influence radius')
  const old=words(previous),fresh=words(current)
  const n=old.length/5,m=fresh.length/5
  const capacity=2**Math.ceil(Math.log2(n*1.4))
  const slots=new Uint32Array(capacity),mask=capacity-1
  const map=new Int32Array(m),used=new Uint8Array(n)
  for(let i=0;i<n;i++){
    let h=record(old,i)&mask
    while(slots[h])h=(h+1)&mask
    slots[h]=i+1
  }
  // Mark a neighbourhood around both the previous silhouette and the
  // revised one. For thin leaves both sides contribute to the contact.
  const step=Math.max(.106,radius*.51)
  const centres=Math.ceil(radius/step)
  const oldPoints=new Float32Array(old.buffer,old.byteOffset,old.length)
  const xyz=new Float32Array(fresh.buffer,fresh.byteOffset,fresh.length)
  const stride=512,plane=stride*stride
  const cells=new Set(),affected=new Set()
  const key=(array,i)=>Math.floor(array[5*i]/step)+stride*Math.floor(array[5*i+1]/step)+plane*Math.floor(array[5*i+2]/step)
  let moved=0
  for(let i=0;i<m;i++){
    let h=record(fresh,i)&mask
    while(slots[h]&&(used[slots[h]-1]||!equal(old,slots[h]-1,fresh,i)))h=(h+1)&mask
    const id=slots[h]-1
    map[i]=id
    if(id>=0)used[id]=1
    else{cells.add(key(xyz,i));moved++}
  }
  for(let i=0;i<n;i++)if(!used[i])cells.add(key(oldPoints,i))
  if(radius)for(const c of cells){
    for(let x=-centres;x<=centres;x++)for(let y=-centres;y<=centres;y++)
    for(let z=-centres;z<=centres;z++)affected.add(c+x+stride*y+plane*z)
  }
  let total=0
  for(let i=0;i<m;i++){
    if(map[i]<0||affected.has(key(xyz,i)))map[i]=~total++
  }
  const subset=Buffer.alloc(total*20)
  for(let i=0;i<m;i++)if(map[i]<0)current.copy(subset,20*(~map[i]),i*20,(i+1)*20)
  return {subset,map,moved,n,total}
}

export function combine(map,prior,refresh,width){
  if(![2,4].includes(width)||prior.length%width||refresh.length%width)throw Error('Invalid response width')
  const out=Buffer.alloc(map.length*width)
  let next=0
  for(let i=0;i<map.length;i++){
    const j=map[i],source=j<0?refresh:prior
    if(j<0&&~j!==next++)throw Error('Surface order mismatch')
    const k=(j<0?~j:j)*width
    if(k+width>source.length)throw Error('Lighting index out of range')
    for(let c=0;c<width;c++)out[width*i+c]=source[k+c]
  }
  if(next*width!==refresh.length)throw Error('Extra lighting data')
  return out
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [,,task,a,b,c,d]=process.argv
  if(task==='select'&&c){
    const old=readFileSync(a),fresh=readFileSync(b)
    const {map,subset,n,total,moved}=select(old,fresh,d===undefined?undefined:Number(d))
    const indices=Buffer.from(map.buffer)
    const info={n,m:map.length,moved,total,previous:digest(old),fresh:digest(fresh),index:digest(indices),subset:digest(subset)}
    writeFileSync(c+'.vtx',subset)
    writeFileSync(c+'.index',indices)
    writeFileSync(c+'.json',JSON.stringify(info))
    console.log({n,m:map.length,moved,total})
  }else if(task==='merge'&&d){
    const {index,subset,n,total}=JSON.parse(readFileSync(a+'.json'))
    const indices=readFileSync(a+'.index')
    if(digest(indices)!==index||digest(readFileSync(a+'.vtx'))!==subset)throw Error('Invalid selection')
    const prior=readFileSync(b),fresh=readFileSync(c),width=prior.length/n
    if(total*width!==fresh.length)throw Error('Expected '+total+' refreshed responses')
    const result=combine(new Int32Array(indices.buffer,indices.byteOffset,indices.length/4),prior,fresh,width)
    writeFileSync(d,result)
    console.log(result.length/width+' samples, '+total+' retraced')
  }else throw Error('select old.vtx new.vtx path [radius] | merge path original.raw retraced.raw result.raw')
}
