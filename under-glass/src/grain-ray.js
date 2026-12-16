// Evaluate a separating plane in the direction of closest approach.
// Its transpose takes a world normal into the coordinates of the grain.
// This works for the eroded, rotated silicates as well as rolling chips,
// and needs no allocation per vertex or per camera candidate.
export function reliefGap(p,m,k,x,y,z,d2){
  if(d2<1e-10)return -1
  const a=x*m[k]+y*m[k+1]+z*m[k+2]
  const b=x*m[k+4]+y*m[k+5]+z*m[k+6]
  const c=x*m[k+8]+y*m[k+9]+z*m[k+10]
  let r=0
  for(let j=0;j<p.length;j+=3)r=Math.max(r,a*p[j]+b*p[j+1]+c*p[j+2])
  return (d2-r)/Math.sqrt(d2)
}
