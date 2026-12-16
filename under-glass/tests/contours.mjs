// Image-space measurements made on independent rendered PNGs, never on
// model coordinates. These tests are deliberately sensitive to near-side
// occlusion by plants and shrimp that cannot be detected by a point fit.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const sharp=createRequire(import.meta.url)('sharp')
const root=fileURLToPath(new URL('./survey/',import.meta.url))
const green=(r,g,b)=>g>65&&g>b+43&&g>=.86*r
const dark=(r,g,b)=>r<45&&g<47&&b<42
const wood=(r,g,b)=>r>1.124*g&&g>1.08*b&&b<134&&r-g>=12
const shadow=(r,g,b)=>r<29&&g<33&&b<32
const lemon=(r,g,b)=>g>b+58&&g>157&&r>g*.81
const white=(r,g,b)=>r>188&&g>183&&b>138&&Math.abs(r-g)<32
const red=(r,g,b)=>r>g*1.18&&g>56
// label, colour test, start & end of transverse scan, starting and
// stopping ordinate of each ray, spacing between rays, sampling footprint.
const samples=[
  [
    ['Front canopy',green,365,869,197,419,22,6,.195],
    ['Fan tips',lemon,221,674,102,299,21,4,.17],
    ['Left shelf',dark,92,536,675,761,20,5,.39],
    ['Moss lip',dark,395,920,442,768,24,5,.54],
    ['Arch upper',dark,548,701,656,544,8,4,.52],
    ['Lower edge',shadow,110,622,862,720,23,7,.69],
    ['Foam',dark,906,1299,169,238,18,4,.38],
    ['White stones',white,1021,1231,611,737,13,5,.18],
    ['Coloured bed',red,1000,1480,909,728,23,9,.14],
    ['Leaf wall',green,53,335,354,617,20,6,.32]
  ],
  [
    ['Fan tips',lemon,66,633,102,431,27,6,.21],
    ['Right canopy',green,677,1190,246,533,26,6,.14],
    ['Ceramic',dark,750,1210,448,738,24,4,.57],
    ['Lobes',green,825,1190,526,714,21,6,.37],
    ['Undercut',dark,794,1205,904,1083,20,7,.59],
    ['Side shelf',green,805,1205,993,1109,20,7,.16]
  ],
  [
    ['Canopy',green,64,574,284,618,22,5,.19],
    ['Canopy right',green,347,698,658,400,21,6,.42,'x'],
    ['Front leaves',green,318,774,607,818,26,6,.35],
    ['White stones',white,383,858,888,1063,24,5,.18],
    ['Foam',dark,865,1222,179,388,18,6,.54],
    ['Coloured bed',red,191,1180,1208,959,30,9,.14]
  ],
  [
    ['Left sponge',dark,138,356,194,315,18,6,.71],
    ['Right sponge',dark,458,659,194,315,18,6,.71],
    ['Canopy',green,676,1109,199,486,22,6,.164],
    ['Upper fork',wood,703,1246,325,485,26,6,.31],
    ['Lower fork',wood,703,1246,589,509,26,6,.31],
    ['Cave',shadow,1011,1120,573,723,11,5,.49],
    ['Fan tips',lemon,916,1451,80,415,25,6,.265],
    ['Slope',dark,828,1501,629,950,29,9,.46]
  ]
]
function line(img,test,a,b,from,to,step,half,fraction,axis){
  const {data,info:{width:w}}=img
  const distance=Math.sign(to-from),result=[]
  const span=2*half+1
  for(let x=a;x<=b;x+=step){
    const matches=new Int32Array(span)
    let sum=0,found=false
    for(let y=from,j=0;y!==to;y+=distance,j=(j+1)%span){
      let n=0
      for(let z=x-half;z<=x+half;z++){
        const pos=(axis==='x'?y+w*z:z+w*y)*3
        if(test(data[pos],data[pos+1],data[pos+2]))n++
      }
      sum+=n-matches[j];matches[j]=n
      if(sum>=fraction*span*span&&Math.abs(y-from)>=span-1){result.push([x,y-half*distance]);found=true;break}
    }
    if(!found)result.push([x,null])
  }
  return result
}
const prefix=process.argv[2]
if(!prefix)throw Error('Pass the basename of the four captures, without numbers or extension')
const ids=Array.from(process.argv[3]||'1234',Number)
const read=path=>sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true})
for(const i of ids){
  const [a,b]=await Promise.all([read(root+i+'.png'),read(prefix+i+'.png')])
  if(a.info.width!==b.info.width||a.info.height!==b.info.height)throw Error('View size '+i)
  console.log('View',i)
  for(const [name,...args] of samples[i-1]){
    const ref=line(a,...args),actual=line(b,...args)
    const pairs=ref.map(([x,y],j)=>[x,y,actual[j][1]])
    const common=pairs.filter(([,y,z])=>y!=null&&z!=null)
    const errors=common.map(([,y,z])=>Math.abs(y-z)).sort((x,y)=>x-y)
    const p=f=>errors[Math.round(f*(errors.length-1))]
    const missing=pairs.filter(([,y,z])=>(y==null)!==(z==null)).length
    const summary=[common.length+'/'+ref.length,'Δ50',p(.5),'Δ90',p(.9),'missing',missing].join(' ')
    console.log(name.padEnd(16)+summary)
    if(process.argv.includes('--detail'))console.log(pairs.map(([x,y,z])=>x+'/'+(y??'·')+'/'+(z??'·')).join(' '))
  }
}
