import {Volume} from './isosurface.js'
import {clayDistance,denDistance} from './ceramic.js'
import {lattice} from './lattice.js'

// Each field is shared by all consumers. The lattice also stays available
// to the collision solver. The two pottery grids can be reclaimed as soon
// as their last crossed cells have been triangulated.
export const poles=lattice()
const grids=[
  [[9.32,2.26,3.617],[14.816,8.587,9.996],.031],
  [[-15.166,.95,.49],[4.51,13.52,9.9],.083],
  [[-7.89,3.7,-7.68],[-4.735,7.56,-3.49],.042]
]
const queued=new Map()

export function buildField(i){
  const grid=new Volume(...grids[i])
  return i===0?grid.weave(poles,.082):grid.fill(i===1?clayDistance:denDistance)
}

export function takeField(i){
  const data=queued.get(i)
  if(!data)return buildField(i)
  queued.delete(i)
  return new Volume(...grids[i],data)
}

export function queueFields(data){
  for(const [i,values] of data){
    const [lo,hi,h]=grids[i]
    const size=hi.reduce((n,x,j)=>n*(1+Math.ceil((x-lo[j])/h)),1)
    if(values instanceof Float32Array&&values.length===size)queued.set(i,values)
  }
}
