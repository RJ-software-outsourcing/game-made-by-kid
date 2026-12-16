import {buildField} from './relief.js'
import {mould} from './weave.js'
import {Habitat} from './habitat.js'
import {orderedBeds} from './order.js'
import {packTank,packBeds} from './plant-transfer.js'
import {footGrid} from './foot-grid.js'
import {tankGeometry} from './landscape.js'

self.onmessage=({data:task})=>{
  if(task.tank){
    const tank=tankGeometry(true)
    for(let i=0;i<2;i++)tank[i].userData.foothold=footGrid(tank[i])
    const {data,buffers}=packTank(tank)
    self.postMessage({tank:data},buffers)
    return
  }
  if(task.grids){
    // One lattice query is also needed to guide leaves between the
    // struts. Keep the original for that work and transfer a single copy.
    const fields=task.grids.map(i=>[i,i===0&&task.grow?mould().data.slice():buildField(i).data])
    self.postMessage({fields},fields.map(([,values])=>values.buffer))
    return
  }
  const {recipe,compact,section}=task
  const bed=orderedBeds(section===1?null:new Habitat(),{secondary:true,storage:{compact}},recipe.offset,recipe,null,true,section)
  const {data,buffers}=packBeds(bed,recipe.offset,compact,section)
  self.postMessage({planting:data},buffers)
}
