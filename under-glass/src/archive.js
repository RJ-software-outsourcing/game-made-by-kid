// Portable builds store independent, bounded base64 blocks outside the
// JavaScript source. Consume a block once and drop its DOM node before
// asking for the next one. On the website these are plain HTTP assets.
const local='#under-glass-'
export function embedded(file){return file.startsWith(local)}
// One-time alternative resources exist only in the portable tablet page.
// A successful native load can immediately release the fallback (and vice versa).
export function discardAsset(file){
  if(!embedded(file))return
  const prefix=file.slice(1)+'-'
  for(let i=0;;i++){
    const el=document.getElementById(prefix+i)
    if(!el)break
    el.remove()
  }
}
function bytes(encoded){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
  const value=atob(encoded),data=new Uint8Array(value.length)
  for(let i=0;i<data.length;i++)data[i]=value.charCodeAt(i)
  return data
}

export async function asset(file,type='application/octet-stream'){
  if(!embedded(file))return fetch(file)
  const prefix=file.slice(1)+'-'
  let i=0
  const block=()=>document.getElementById(prefix+i)
  function discard(){
    let el
    while((el=block())){el.remove();i++}
  }
  const stream=new ReadableStream({
    pull(controller){
      const el=block()
      if(!el)throw Error('Missing packed asset')
      const last=el.hasAttribute('data-last')
      const encoded=el.textContent
      el.remove()
      i++
      try{controller.enqueue(bytes(encoded))}
      catch(error){discard();throw error}
      if(last)controller.close()
    },
    cancel:discard
  })
  return new Response(stream,{headers:{'Content-Type':type}})
}

// The first 16 bytes of each compressed table identify its uncompressed
// size. Stream straight into one backing store instead of building a
// second copy of the entire response while the meshes are under construction.
export async function table(stream,size){
  const reader=stream.getReader(),prefix=new Uint8Array(16)
  let data,offset=0
  try{
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      let chunk=value
      if(!data){
        const n=Math.min(16-offset,chunk.length)
        prefix.set(chunk.subarray(0,n),offset)
        offset+=n
        if(offset<16)continue
        const length=size(new DataView(prefix.buffer))
        if(!Number.isSafeInteger(length)||length<16||length>256*1024*1024)
          throw Error('Invalid light table length')
        data=new Uint8Array(length)
        data.set(prefix)
        chunk=chunk.subarray(n)
      }
      if(chunk.length+offset>data.length)throw Error('Oversized light table')
      data.set(chunk,offset)
      offset+=chunk.length
    }
    if(!data||offset!==data.length)throw Error('Incomplete light table')
    return data
  }catch(error){
    await reader.cancel().catch(()=>{})
    throw error
  }finally{reader.releaseLock()}
}

export function unpack(response,size){
  return table(response.body.pipeThrough(new DecompressionStream('gzip')),size)
}
