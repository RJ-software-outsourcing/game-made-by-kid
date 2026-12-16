import {vec,max,min} from './core.js'
import {springPoint} from './forage.js'

// A shrimp's own supporting branch may not be pushed aside. During
// acquisition, test the same moving high-resolution tips that carry its
// feet. This scratch list is built once for all candidate directions.
export function sprigView(){
  let points=new Float32Array(0),count=0
  const sample={stem:null,weight:0,anchor:vec()},p=vec()
  function prepare(animal,clock){
    count=0
    const stem=animal.mode==='moss'?animal.perch?.stem:null
    const surface=stem?.footing
    if(!surface)return
    sample.stem=stem
    const {position,weight}=surface.attributes
    if(points.length<position.count*3)points=new Float32Array(position.count*3)
    const span=(1.92*animal.size)**2
    for(let i=0;i<position.count;i++){
      sample.anchor.fromBufferAttribute(position,i)
      sample.weight=weight.getX(i)
      springPoint(sample,clock,p)
      if(p.distanceToSquared(animal.p)>span)continue
      p.toArray(points,count)
      count+=3
    }
  }
  function cover(start,end,radius){
    const x=end.x-start.x,y=end.y-start.y,z=end.z-start.z
    const inv=1/max(.00001,x*x+y*y+z*z)
    let minGap=radius*radius
    for(let i=0;i<count;i+=3){
      const u=points[i]-start.x,v=points[i+1]-start.y,w=points[i+2]-start.z
      const along=(u*x+v*y+w*z)*inv
      if(along<=0||along>=.99)continue
      const d=(u-x*along)**2+(v-y*along)**2+(w-z*along)**2
      minGap=min(d,minGap)
    }
    return 1-minGap/(radius*radius)
  }
  return {prepare,cover}
}
