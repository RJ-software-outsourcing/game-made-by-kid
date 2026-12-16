// The tablet stores a two-byte lighting index per vertex. Very bright
// samples and outliers carry all six original channels. Restore the
// original vertex attributes before uploading, sharing the index buffer
// with the decoded visibility to limit startup memory.
export const entries=65535
export const tableBegin=24
export const codeBegin=tableBegin+entries*6
export const invalid='Invalid canopy lighting'

export function expandPalette(bytes,meta){
  if(bytes.length<codeBegin||meta.getUint32(4,true)!==bytes.length)throw Error(invalid)
  const count=meta.getUint32(20,true),key=meta.getUint32(8,true)
  const samples=meta.getUint16(12,true),paths=meta.getUint16(16,true),depth=meta.getUint16(18,true)
  let exact=codeBegin+count*2
  if(!count||!samples||!paths||!depth||exact>bytes.length||(bytes.length-exact)%6)throw Error(invalid)
  const tableSize=entries+(bytes.length-exact)/6
  const data=bytes.subarray(codeBegin,exact),incident=new Uint8Array(count*4)
  for(let j=0;j<count*2;j+=2){
    const code=data[j]|(data[j+1]<<8)
    let i=tableBegin+6*code
    if(code===entries){i=exact;exact+=6}
    data[j]=bytes[i];data[j+1]=bytes[i+1]
    const k=j*2
    incident[k]=bytes[i+2];incident[k+1]=bytes[i+3]
    incident[k+2]=bytes[i+4];incident[k+3]=bytes[i+5]
  }
  if(exact!==bytes.length)throw Error(invalid)
  return {count,key,samples,data,incident,paths,depth,tableSize}
}
