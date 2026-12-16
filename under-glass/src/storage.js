// Drop the staging memory as soon as WebGL has copied an immutable
// buffer. Only an owning typed array may be detached. Shared views (for
// example the slice of a light cache) keep their other consumers alive.
// Older browsers can reclaim the unreferenced array on the next GC.
export function retire(array){
  const buffer=array?.buffer
  if(buffer?.byteLength&&buffer.byteLength===array.byteLength)
    buffer.transfer?.(0)
}

export function release(){
  retire(this.array)
  this.array=null
}

// A whole mesh can miss a pass and receive no upload. Keep the dirty
// interval until WebGL has consumed it, including a tail that is currently
// outside mesh.count. Start and end here refer to instances, not bytes.
export function markInstances(buffer,from,to){
  if(to<=from)return
  const pending=buffer.updateRanges[0]
  const left=from*buffer.itemSize,right=to*buffer.itemSize
  if(pending){
    const end=Math.max(pending.start+pending.count,right)
    pending.start=Math.min(left,pending.start)
    pending.count=end-pending.start
  }else buffer.addUpdateRange(left,right-left)
  buffer.needsUpdate=true
}
