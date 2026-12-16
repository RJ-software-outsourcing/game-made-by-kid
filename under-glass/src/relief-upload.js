import {THREE} from './core.js'
import {release,retire} from './storage.js'

// Only the fixed hardscape uses this encoding. Positions and indices are
// unchanged so the CPU camera and feet test the same triangles as the GPU.
// Per-channel grids cover the end grain and seams without the large ULPs
// of a half float at the far end of the log.
export function packRelief(g,drop=true){
  const a=g.attributes
  const uv=a.params.array,dir=a.normal.array,count=a.params.count
  if(!(uv instanceof Float32Array)||!(dir instanceof Int16Array))return false
  const q=new Uint16Array(4*count),oct=new Int16Array(2*count)
  for(let i=0,k=0,h=0;i<count;i++,k+=4,h+=3){
    const u=Math.round(uv[k]*3072+3456),v=Math.round(uv[k+1]*8192+9216)
    const w=Math.round(uv[k+2]*24576+32768),t=uv[k+3]
    // Fall back for all vertices if future decor exceeds this domain.
    if((u|v|w)>>>16||!(t>=0&&t<1024&&Number.isInteger(t)))return false
    q[k]=u;q[k+1]=v;q[k+2]=w;q[k+3]=1024+t
    const x=dir[h],y=dir[h+1],z=dir[h+2],nx=Math.abs(x),ny=Math.abs(y)
    const s=32767/Math.max(1,nx+ny+Math.abs(z))
    oct[2*i]=Math.round(z>=0?x*s:(32767-ny*s)*(x<0?-1:1))
    oct[2*i+1]=Math.round(z>=0?y*s:(32767-nx*s)*(y<0?-1:1))
  }
  const pairs=new THREE.BufferAttribute(oct,2,true)
  const chart=new THREE.BufferAttribute(q,4)
  if(drop){
    retire(uv);retire(dir)
    pairs.onUpload(release)
    chart.onUpload(release)
  }
  g.setAttribute('params',chart)
  g.setAttribute('normal',pairs)
  return true
}
