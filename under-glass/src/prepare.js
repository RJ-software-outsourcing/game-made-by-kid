import {readMesh} from './plant-transfer.js'
import {queueFields} from './relief.js'

export function compactLeaves(){
  return matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0
}

// Overlap the distance fields with downloads and lighting decompression.
// The lattice and both sets of plants use one worker. A second worker
// builds the fixed scenery in parallel when there are enough cores.
function job(grids,order,section=0){
  let ready,done
  const fields=new Promise(resolve=>{ready=resolve})
  const planting=new Promise(resolve=>{done=resolve})
  let worker,embedded=null,stopped=false
  function stop(result=null){
    if(stopped)return
    stopped=true
    worker?.terminate()
    if(embedded)URL.revokeObjectURL(embedded)
    ready()
    done(result)
  }
  try{
    if(typeof __FIELD_PROGRAM__==='string'){
      embedded=URL.createObjectURL(new Blob([__FIELD_PROGRAM__],{type:'text/javascript'}))
    }
    const url=embedded||new URL('src/mould-worker.js',document.baseURI)
    worker=new Worker(url,{type:'module'})
    worker.onmessage=e=>{
      if(e.data.fields){
        queueFields(e.data.fields)
        ready()
        if(!order)stop()
      }else if(e.data.tank){
        try{stop(e.data.tank.map(readMesh))}
        catch{stop()}
      }else stop(e.data.planting)
    }
    worker.onerror=e=>{e.preventDefault();stop()}
    worker.onmessageerror=()=>stop()
    worker.postMessage(grids?{grids,grow:!!order}:{tank:true})
    if(order)order.then(recipe=>{
      if(stopped)return
      if(recipe?.version===1&&recipe.offset>0){
        worker.postMessage({recipe,compact:compactLeaves(),section})
      }else fields.then(()=>stop())
    }).catch(()=>stop())
  }catch{
    // Local files and restrictive content policies still have the
    // synchronous builders. Both paths generate the same cells and shoots.
    stop()
  }
  return {fields,planting}
}
export function prepareFields(order){
  const small=(navigator.hardwareConcurrency||4)<4
  const split=!small&&(navigator.deviceMemory||8)>=6
  const a=job(small?[0,1,2]:[0],order,split?1:0)
  const tank=small?null:job().planting
  if(!split)return {ready:a.fields,planting:a.planting,tank}
  const b=job([],order,2)
  const planting=Promise.all([a.planting,b.planting]).then(pair=>pair.every(Boolean)?pair:null)
  return {ready:a.fields,planting,tank}
}
