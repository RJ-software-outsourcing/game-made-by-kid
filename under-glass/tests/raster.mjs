import {THREE} from '../src/core.js'
import {lensTexture,forward} from '../src/calibration.js'
import {lenses} from '../src/optics.js'

// Sample the packed two-channel displacement map used at runtime.
// Do not use the exact positions of the calibration knots as evidence
// of the residual errors seen after half-float storage and filtering.
export function meter(){
  const {data,width:m,height:total}=lensTexture().image,n=total/4
  const unpack=THREE.DataUtils.fromHalfFloat
  return lenses.map(([width,height],i)=>{
    const dx=width/(m-1),dy=height/(n-1)
    function node(x,y){
      const k=2*(x+m*(n-1-y+n*i))
      return [x*dx+unpack(data[k]),y*dy-unpack(data[k+1])]
    }
    function sample(x,y){
      const a=Math.max(0,Math.min(m-2,Math.floor(x/dx)))
      const b=Math.max(0,Math.min(n-2,Math.floor(y/dy)))
      const s=x/dx-a,t=y/dy-b
      const c=node(a,b),d=node(a+1,b),e=node(a,b+1),f=node(a+1,b+1)
      return c.map((w,j)=>(1-t)*(w+s*(d[j]-w))+t*(e[j]+s*(f[j]-e[j])))
    }
    function display(u,v){
      let [x,y]=forward(i,u,v)
      for(let j=0;j<8;j++){
        const [a,b]=sample(x,y)
        if(Math.hypot(a-u,b-v)<1e-8)break
        const [c,d]=sample(x+.001,y),[e,f]=sample(x,y+.001)
        const k=.001/((c-a)*(f-b)-(d-b)*(e-a))
        x+=((u-a)*(f-b)-(v-b)*(e-a))*k
        y+=((v-b)*(c-a)-(u-a)*(d-b))*k
      }
      if(Math.hypot(...sample(x,y).map((r,j)=>r-(j?v:u)))>1e-5)throw Error('Unresolved calibration sample')
      return [x,y]
    }
    function reading(point){
      const output=display(...point.raw)
      const error=Math.hypot(...output.map((v,j)=>v-point.target[j]))
      return {...point,output,error}
    }
    return {m,n,dx,dy,node,sample,display,reading}
  })
}
