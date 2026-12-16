import {THREE,abs,max,min,mix,sat,smooth} from './core.js'
import {lenses} from './optics.js'
import {adjustments} from './lens-fit.js'

// The four source views do not have one pinhole solution (e.g. the rim of
// the hanging box). Fit one smooth optical correction per view, in measured
// pixels. Lateral and vertical curves are monotone. The entire image,
// including swimming animals, goes through the same lens. No image layers
// are added. The mapping tends to the rectilinear lens between stations.
// [position along strip, [displayed pixel, pinhole pixel], ...]
const profiles=[
  [
    [[0],[246],[391,[32,32],[178,178],[400,400]],[617],[1024]],
    [[0,[139,123],[380,380]],[236,[145,161],[247,259],[380,380]],
     [394,[112,145],[250,259],[380,380]],[536,[144,155],[174,194],[380,381]],[670,[137,130],[408,409]],
     [802,[101,114],[211,267],[423,463],[573,573],[599,599],[756,756]],
     [900,[112,142],[211,282],[262,340],[300,385],[374,457],[407,482],[444,510],[496,548],[613,627],[698,698],[755,755],[821,821]],
     [1134,[112,142],[208,280],[321,396],[439,499],[496,552],[656,697],[737,771],[931,931]],
     [1261,[112,142],[208,282],[262,340],[300,385],[367,454],[411,493],[504,571],[731,789],[951,957]],
     [1510,[112,142],[208,279],[504,570],[730,814],[945,964]]]
  ],
  [
    [[0,[1008,991],[1227,1219]],
     [137,[389,389],[559,559],[759,782],[906,885],[1008,991],[1227,1219]],
     [268,[309,319],[415,434],[556,598],[687,719],[866,861],[906,885],[1008,991],[1227,1219]],
     [415,[311,321],[483,488],[529,530],[698,717],[906,885],[1008,991],[1227,1219]],
     [515,[315,322],[483,486],[699,713],[906,885],[1008,991],[1097,1062],[1175,1132],[1226,1218]],
     [612,[311,319],[483,472],[697,694],[903,882],[1041,1008],[1182,1126],[1221,1192]],
     [850,[100,102],[404,404],[1165,1171]],[1254]],
    [[0,[206,211],[806,809]],[143,[212,175],[424,422],[808,814]],[389,[101,105],[334,341],[881,901]],[519,[140,140],[206,216],[400,398],[866,889]],
     [690,[342,326],[456,434],[644,633],[940,932],[1101,1090]],
     [820,[53,42],[112,81],[156,116],[266,263],[351,334],[512,482],[945,899],[1139,1136]],
     [914,[53,36],[122,82],[164,115],[266,262],[355,370],[512,478],[945,888],[1139,1136]],
     [980,[53,42],[110,87],[155,133],[266,249],[351,376],[439,414],[512,467],[945,887],[1139,1136]],
     [1053,[266,233],[351,353],[438,397],[512,464],[945,888],[1139,1136]],
     [1154,[265,204],[354,288],[439,398],[514,464],[946,886],[1139,1136]],
     [1240,[266,203],[354,274],[439,396],[515,464],[932,875],[955,892],[1139,1132]]]
  ],
  [
    [[0,[30,65.3],[209,203.1],[406,366.8],[642,548],[830,711.2],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [151,[30,65.3],[209,203.1],[404,380.8],[523,440.8],[642,532],[842,714.2],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [256,[30,65.3],[209,202.1],[377,367.8],[468,426.8],[552,484.8],[642,548],[838,706.2],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [369,[30,65.3],[209,202.1],[376,381.8],[472,448.8],[573,526],[642,563],[824,705.2],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [397,[30,65.3],[209,202.4],[376,381.8],[472,448.8],[573,526],[642,563],[824,705.2],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [445,[43,46.7],[86,85.3],[149,134.9],[209,186.3],[403,401.8],[562,531.8],[642,582],[824,708],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [553,[43,44.4],[101,89.2],[149,122.7],[223,194.8],[403,392.8],[562,516.8],[642,595],[824,718],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [648,[44,46.4],[91,86.9],[143,127.7],[205,177.7],[401,375.8],[611,562],[824,727],[989,857.7],[1024,889.6],[1072,926.8],[1119,963.7],[1228,1104.7]],
     [772,[42,47.7],[109,107.7],[202,182.8],[414,368.8],[715,623.5],[989,861.8],[1102,981.9],[1228,1107.8]],
     [941,[39,46.4],[194,182.1],[413,382.3],[515,455.3],[720,639.8],[746,660.8],[921,820.4],[1011,918.7],[1200,1123.4]],
     [1132,[39,41.1],[194,182.3],[380,354.2],[413,388.2],[554,496.2],[720,657.8],[921,855.7],[1011,947.1],[1200,1180.7]]],
    [[0,[77,213],[110,247],[316,406],[352,443],[395,499],[770,704],[1128,1021]],
     [210,[77,223],[110,253],[316,398],[352,438],[395,500],[635,641],[770,703],[1132,1074]],
     [331,[77,182],[161,235],[325,388],[397,484],[640,631],[770,695],[1120,1079]],
     [404,[161,213],[401,448],[611,587],[767,694],[1110,1072]],
     [515,[155,224],[411,452],[611,599],[762,711],[945,871],[1070,1044]],
     [642,[151,233],[421,446],[626,621],[764,732],[967,891],[1066,1036]],
     [683,[148,222],[394,428],[624,620],[763,728],[967,901],[1060,1033]],
     [746,[142,199],[362,418],[632,617],[759,722],[967,916],[1052,1031]],
     [847,[121,181],[301,391],[598,620],[782,766],[967,945],[1032,1018]],
     [892,[119,171],[255,366],[555,620],[804,805],[967,959],[1019,1020]],
     [989,[119,221],[223,328],[255,360],[315,418],[389,486],[455,558],[531,629],[611,689],[805,845],[997,1006]],
     [1128,[119,204],[223,317],[292,383],[316,406],[363,453],[387,477],[439,523],[461,547],[510,593],[533,617],[605,687],[805,845],[991,988]],
     [1254,[119,222],[223,318],[255,358],[315,407],[388,476],[461,547],[534,616],[605,687],[805,845],[978,970]]]
  ],
  [
    [[0,[126,143],[239,251],[354,359],[366,373],[398,402],[435,439],[447,450],[558,558],[695,692],[937,944],[1082,1119],[1189,1228],[1322,1328],[1423,1428]],[301,[126,143],[239,251],[354,359],[366,373],[398,402],[435,439],[447,450],[558,558],[695,692],[937,944],[1082,1119],[1189,1228],[1322,1328],[1423,1428]],[527,[126,143],[239,251],[354,359],[366,369],[398,394],[435,436],[447,450],[558,558]],[800,[126,143],[239,251],[354,359],[366,373],[398,402],[435,439],[447,450],[558,558]],
     [1010]],
    [[0,[141,126],[258,255],[286,284],[339,333],[452,449],[628,624],[769,761],[910,870]],
     [237,[141,126],[258,257],[316,309],[336,331],[394,389],[452,447],[512,505],[570,563],[629,622],[686,679],[744,737],[785,774],[876,872]],
     [397,[141,126],[258,257],[337,331],[439,437],[510,512],[571,562],[746,739],[785,775],[873,869]],
     [558,[141,126],[257,257],[316,309],[336,331],[393,389],[451,447],[510,505],[569,563],[627,622],[684,680],[742,738],[783,775],[874,872]],
     [664,[141,126],[258,257],[286,288],[336,333],[452,449],[536,531],[743,739],[784,776]],
     [776,[141,141],[328,348],[449,452],[534,533]],
     [937,[85,124],[321,324],[448,452]],
     [1082,[196,150],[385,361],[456,455],[536,543],[626,626],[824,819]],
     [1189,[118,107],[391,390],[680,669]],
     [1324,[128,122],[371,367],[686,691]],[1423,[142,156],[345,363],[694,675]],[1536,[145,148],[670,658]]]
  ]
]

// Shape-preserving interpolant. Harmonic tangents keep a strip from folding.
function curve(p,x){
  const n=p.length-1
  let j=0
  while(j<n-1&&p[j+1][0]<x)j++
  const slope=i=>(p[i+1][1]-p[i][1])/(p[i+1][0]-p[i][0])
  const m=slope(j)
  const left=j?2*m*slope(j-1)/(m+slope(j-1)):m
  const right=j<n-1?2*m*slope(j+1)/(m+slope(j+1)):m
  const span=p[j+1][0]-p[j][0],t=(x-p[j][0])/span
  return mix(p[j][1],p[j+1][1],t)+span*t*(1-t)*((left-m)*(1-t)+(m-right)*t)
}
const strips=profiles.map((p,i)=>p.map((rows,k)=>{
  const edge=k===1?23:i===2?10:20
  const high=lenses[i][k]-(i===2&&k===0?4:edge)
  return rows.map(([coordinate,...points])=>[coordinate,
    [[0,0],[edge,edge],...points,[high,high],[lenses[i][k],lenses[i][k]]]])
}))
function along(rows,x,y,continuous=false){
  let j=0
  while(j<rows.length-2&&rows[j+1][0]<y)j++
  const [a,u]=rows[j],[b,v]=rows[j+1]
  const left=curve(u,x),right=curve(v,x),p=smooth(a,b,y)
  const base=mix(left,right,p)
  if(!continuous)return base
  // Limit curvature where the long stones are seen through the front and right panes.
  // Estimate the cross-strip tangents on both sides of the interval.
  const t=(y-a)/(b-a),[c,s]=rows[j-1]||rows[j],[d,g]=rows[j+2]||rows[j+1]
  const u0=(right-curve(s,x))/(b-c),u1=(curve(g,x)-left)/(d-a)
  return base+(b-a)*t*(1-t)*((1-t)*u0-t*u1)*continuous
}
function curvature(i,x,y){
  return i===2?smooth(310,618,x)*smooth(1044,863,x)*smooth(786,905,y)*smooth(1180,1058,y):
    i===0?.95*smooth(942,1077,x)*smooth(1373,1210,x)*smooth(442,620,y)*smooth(811,701,y):0
}
function border(i,x,y){
  return smooth(0,18,min(x,(i===2?3.9:1)*(lenses[i][0]-x),y,lenses[i][1]-y))
}
export function principal(i,x,y){
  const arc=curvature(i,x,y)
  const sx=along(strips[i][0],x,y,arc),sy=along(strips[i][1],y,x,arc)
  const mask=border(i,x,y)
  return [mix(x,sx,mask),mix(y,sy,mask)]
}
// Residual lens calibration. Compact C2 radial functions smoothly match
// measured survey points between the low-frequency strips. The window
// keeps the exterior border fixed at all aspect ratios and zoom settings.
export function vignette(i,x,y){
  const [w,h]=lenses[i]
  return smooth(13,42,min(x,w-x,y,h-y))
}
const range=180
export function radial(x,y,a,b){
  const d=((x-a)*(x-a)+(y-b)*(y-b))/(range*range)
  if(d>=1)return 0
  const r=Math.sqrt(d),s=(1-r)*(1-r)
  return s*s*(1+4*r)
}
export function unwarp(i,x,y){
  const [u,v]=principal(i,x,y)
  const mask=vignette(i,x,y)
  if(mask<=0)return [u,v]
  let a=0,b=0
  const terms=adjustments[i]
  for(let k=0;k<terms.length;k+=4){
    const f=radial(x,y,terms[k],terms[k+1])
    a+=f*terms[k+2]
    b+=f*terms[k+3]
  }
  return [u+a*mask,v+b*mask]
}
// Inverse for measuring the position of a known world point on the display.
export function forward(i,s,t){
  let x=s,y=t
  for(let k=0;k<25;k++){
    const [a,b]=unwarp(i,x,y),[c,d]=unwarp(i,x+.01,y),[e,f]=unwarp(i,x,y+.01)
    const loss=(a-s)**2+(b-t)**2
    if(loss<1e-18)break
    const det=(c-a)*(f-b)-(d-b)*(e-a)
    if(abs(det)<1e-11)break
    // Backtrack rather than jumping across the steep rim of the lens.
    // A full Newton step can alternate between opposite sides of that rim.
    const dx=.01*((s-a)*(f-b)-(t-b)*(e-a))/det
    const dy=.01*((t-b)*(c-a)-(s-a)*(d-b))/det
    for(let w=1;w>=1/4096;w*=.5){
      const u=x+w*dx,v=y+w*dy,[gx,gy]=unwarp(i,u,v)
      if((gx-s)**2+(gy-t)**2<loss){x=u;y=v;break}
    }
  }
  return [x,y]
}

export function frameScale(index,aspect,zoom){
  const [width,height]=lenses[index],w=width/height
  return [min(1,w/aspect)/zoom,min(1,aspect/w)/zoom]
}
export function correctedPick(index,aspect,zoom,amount,x,y){
  const [w,h]=lenses[index]
  const [xs,ys]=frameScale(index,aspect,zoom)
  const [a,b]=unwarp(index,(.5+.5*x/xs)*w,(.5-.5*y/ys)*h)
  return [mix(x,(2*a/w-1)*xs,amount),mix(y,(1-2*b/h)*ys,amount)]
}
// The exterior lens can reach beyond a zoomed crop. Sample the outer
// envelope of each column and row while constructing the displacement
// field. Monotonicity puts the limits at the two sides of the display.
// Linear interpolation between two maxima conservatively bounds the
// filtered displacement at all intervening pixels.
const envelope=[]
function gateWidth(tab,extent,scale,amount,ripple){
  if(scale<=1||!tab||amount<=0)return 1
  const n=(tab.length>>1)-1,u=.5*n*(1-1/scale),i=Math.floor(u),f=u-i
  const lower=mix(tab[i],tab[i+1],f),upper=mix(tab[2*n+1-i],tab[2*n-i],f)
  const extra=max(0,lower,upper)+ripple*min(1,(scale-1)*28)
  return 1/(1+2*amount*scale*extra/extent)
}
export function overscan(camera,index,zoom,amount,out){
  const [w,h]=lenses[index],table=envelope[index]
  if(!table||zoom>=1||amount<.0001)return out.set(1,1)
  const [sx,sy]=frameScale(index,camera.aspect,zoom)
  const x=gateWidth(table.x,w,sx,amount,.0063*w)
  const y=gateWidth(table.y,h,sy,amount,.0011*h)
  const m=camera.projectionMatrix.elements
  m[0]*=x;m[8]*=x
  m[5]*=y;m[9]*=y
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return out.set(x,y)
}
// The regular grid visits the same coordinate on a curve hundreds
// of times. Evaluate each strip once at every independent coordinate,
// then use the same interpolation as a single pointer ray.
function axisGrid(rows,along,across){
  const knots=rows.map(([_,p])=>along.map(x=>curve(p,x)))
  return Array.from(across,y=>{
    let j=0
    while(j<rows.length-2&&rows[j+1][0]<y)j++
    const start=max(j-1,0),end=min(j+2,rows.length-1)
    const a=rows[j][0],b=rows[j+1][0],c=rows[start][0],d=rows[end][0]
    return {left:knots[j],right:knots[j+1],s:knots[start],g:knots[end],
      p:smooth(a,b,y),t:(y-a)/(b-a),width:b-a,leftSpan:b-c,rightSpan:d-a}
  })
}
function sampleAxis(row,x,continuous){
  const left=row.left[x],right=row.right[x]
  const base=mix(left,right,row.p)
  if(!continuous)return base
  const t=row.t,u0=(right-row.s[x])/row.leftSpan,u1=(row.g[x]-left)/row.rightSpan
  return base+row.width*t*(1-t)*((1-t)*u0-t*u1)*continuous
}
export function lensTexture(){
  // Two image pixels per column on the short pane resolve the steep
  // glass return at the outer edge. Four rows of 512 fit WebGL 2.
  const m=628,n=512,data=new Uint16Array(m*n*4*2)
  for(let i=0;i<4;i++){
    const [w,h]=lenses[i]
    const dx=new Float32Array(2*m),dy=new Float32Array(2*n)
    envelope[i]={x:dx,y:dy}
    const xs=Float64Array.from({length:m},(_,x)=>w*x/(m-1))
    const ys=Float64Array.from({length:n},(_,y)=>h*(1-y/(n-1)))
    const horizontal=axisGrid(strips[i][0],xs,ys)
    const vertical=axisGrid(strips[i][1],ys,xs)
    const terms=adjustments[i],a=new Float64Array(m),b=new Float64Array(m)
    for(let y=0;y<n;y++){
      const v=ys[y]
      // Each radial basis has compact support. Accumulate only the
      // spans its disc actually intersects, in the same order as unwarp.
      a.fill(0);b.fill(0)
      for(let j=0;j<terms.length;j+=4){
        const cx=terms[j],cy=terms[j+1],r2=range*range-(v-cy)*(v-cy)
        if(r2<=0)continue
        const span=Math.sqrt(r2)
        const start=max(0,Math.floor((cx-span)*(m-1)/w))
        const end=min(m,1+Math.ceil((cx+span)*(m-1)/w))
        for(let x=start;x<end;x++){
          const s=radial(xs[x],v,cx,cy)
          a[x]+=s*terms[j+2]
          b[x]+=s*terms[j+3]
        }
      }
      for(let x=0;x<m;x++){
        const u=xs[x],arc=curvature(i,u,v)
        const mask=border(i,u,v)
        let p=mix(u,sampleAxis(horizontal[y],x,arc),mask)
        let q=mix(v,sampleAxis(vertical[x],y,arc),mask)
        const feather=vignette(i,u,v)
        if(feather>0){
          p+=a[x]*feather
          q+=b[x]*feather
        }
        if(u>p)dx[x]=max(dx[x],u-p)
        else dx[m+x]=max(dx[m+x],p-u)
        if(v<q)dy[y]=max(dy[y],q-v)
        else dy[n+y]=max(dy[n+y],v-q)
        const k=2*(x+m*(y+i*n))
        data[k]=THREE.DataUtils.toHalfFloat(p-u)
        data[k+1]=THREE.DataUtils.toHalfFloat(v-q)
      }
    }
  }
  const result=new THREE.DataTexture(data,m,n*4,THREE.RGFormat,THREE.HalfFloatType)
  result.magFilter=result.minFilter=THREE.LinearFilter
  result.needsUpdate=true
  return result
}
