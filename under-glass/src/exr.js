// Uncompressed single-part scanline OpenEXR. The input is the actual
// bottom-up, scene-linear RGBA16F readback. Store the RGB half words
// verbatim, with neither a transfer function nor an 8-bit intermediary.
// https://openexr.com/en/latest/OpenEXRFileLayout.html
export function encodeEXR(width,height,rgba){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0||
     !(rgba instanceof Uint16Array)||rgba.length!==4*width*height||width*height>64000000){
    throw new RangeError('Expected a half-float image')
  }
  const header=new ArrayBuffer(1024),head=new DataView(header)
  let at=0
  function int(n){head.setUint32(at,n,true);at+=4}
  function real(n){head.setFloat32(at,n,true);at+=4}
  function word(text){
    for(const s of text)head.setUint8(at++,s.charCodeAt(0))
    head.setUint8(at++,0)
  }
  function attribute(name,type,write){
    word(name);word(type)
    const size=at
    at+=4
    write()
    head.setUint32(size,at-size-4,true)
  }
  int(20000630);int(2)
  attribute('channels','chlist',()=>{
    for(const channel of ['B','G','R']){
      word(channel);int(1);int(0);int(1);int(1)
    }
    word('')
  })
  attribute('compression','compression',()=>word(''))
  for(const key of ['dataWindow','displayWindow']){
    attribute(key,'box2i',()=>{int(0);int(0);int(width-1);int(height-1)})
  }
  attribute('lineOrder','lineOrder',()=>word(''))
  attribute('pixelAspectRatio','float',()=>real(1))
  attribute('screenWindowCenter','v2f',()=>{real(0);real(0)})
  attribute('screenWindowWidth','float',()=>real(1))
  attribute('chromaticities','chromaticities',()=>{
    for(const f of [.64,.33,.30,.60,.15,.06,.3127,.329])real(f)
  })
  word('')
  const record=8+6*width,table=at,first=table+height*8
  const buffer=new ArrayBuffer(first+record*height)
  new Uint8Array(buffer,0,at).set(new Uint8Array(header,0,at))
  const data=new DataView(buffer)
  for(let y=0;y<height;y++){
    const row=first+y*record
    data.setUint32(table+y*8,row,true)
    data.setUint32(row,y,true)
    data.setUint32(row+4,6*width,true)
    const input=4*width*(height-y-1)
    let pos=row+8
    for(let channel=2;channel>=0;channel--){
      for(let x=0;x<width;x++){
        data.setUint16(pos,rgba[input+4*x+channel],true)
        pos+=2
      }
    }
  }
  return new Uint8Array(buffer)
}
