// Count transitions along the exposed bank. Score the whole column,
// so that an isolated root, animal or shadow cannot set the height.
// These are image diagnostics. Naturally occluded contours need review.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const sharp=createRequire(import.meta.url)('sharp')
const reference=fileURLToPath(new URL('./survey/',import.meta.url))
const read=f=>sharp(f).removeAlpha().raw().toBuffer({resolveWithObject:true})
const prefix=process.argv[2]
if(!prefix)throw Error('Pass a capture prefix')
const cases=[
  // station, left, right, upper limit, lower limit, spacing, material test
  [4,46,709,729,939,29,soil,'rear left'],
  [4,701,1491,624,901,28,soil,'rear rise'],
  [2,42,501,727,1150,22,soil,'short rise'],
  [2,458,1191,867,1203,25,soil,'short channel'],
  [1,968,1490,683,925,22,soil,'red bank'],
  [3,54,1211,894,1198,28,soil,'short bank'],
]
function soil(r,g,b){
  let c=Math.min(1,(r+.1*g-1.1*b+5)/16)
  if(g>r+3||g>b+64||g>94||r>123||b>76)return -1
  if(r<16&&g<16&&b<16)return .49
  if(1.15*r>g&&r>=b&&g+5>b&&r<2*g+5)return .32+.72*c
  return -.37
}
function edge({data,info},x,y0,y1,test){
  let min=Infinity,sum=0,height=0
  const bins=[]
  for(let y=y0;y<y1;y++){
    let score=0
    for(let i=x-10;i<=x+10;i++){
      const k=3*(i+info.width*y)
      score+=test(data[k],data[k+1],data[k+2])
    }
    bins.push(score/21)
  }
  for(let i=0;i<bins.length;i++){
    if(sum<min){min=sum;height=i}
    sum+=bins[i]
  }
  return y0+height
}
let cached=0,a,b
for(const [id,x1,x2,y0,y1,s,test,title] of cases){
  if(process.argv[3]&&!title.match(new RegExp(process.argv[3])))continue
  if(id!==cached){
    ;[a,b]=await Promise.all([read(reference+id+'.png'),read(prefix+id+'.png')])
    if(a.info.width!==b.info.width||a.info.height!==b.info.height)throw Error('Image sizes differ')
    cached=id
  }
  const lines=[]
  for(let x=x1;x<=x2;x+=s)lines.push([x,edge(a,x,y0,y1,test),edge(b,x,y0,y1,test)])
  const err=lines.map(([x,r,y])=>Math.abs(y-r)).sort((a,b)=>a-b),n=err.length
  console.log(title,'n',n,'Δ50',err[n>>1],'Δ90',err[Math.floor(n*.9)],'mean',(err.reduce((a,b)=>a+b,0)/n).toFixed(2))
  if(process.argv.includes('--detail'))console.log(lines.map(([x,r,y])=>x+'/'+r+'/'+(y-r)).join(' '))
}
