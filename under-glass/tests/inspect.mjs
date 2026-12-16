// Quantitative checks on full-size, HUD-free browser captures.
// No test photo is loaded by the game. These statistics are diagnostics
// for colour, local contrast and focus, never a photo-equivalence score.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const sharp=createRequire(import.meta.url)('sharp')
const root=fileURLToPath(new URL('./survey/',import.meta.url))
const windows=[
 {
  'Rim':[20,0,1495,33],'Water':[175,34,1191,68],'Glass':[0,40,23,916],
  'Background':[705,144,173,100],'Fanwort':[176,141,218,180],
  'Moss':[482,320,342,171],'Fronds':[49,494,255,215],
  'Corner':[848,437,81,111],'Stubble':[869,563,56,75],'Amber':[659,519,124,45],
  'Tips':[543,286,201,64],'Return lip':[373,371,45,114],
  'Upper light':[850,173,96,135],'Exit':[947,566,94,77],
  'Ceramic':[210,745,294,70],'Arch':[721,652,106,97],
  'Fern':[983,336,265,245],'Pebbles':[1036,666,196,55],
  'Soil':[307,863,514,105],'Lava':[1008,752,443,82],'Lattice':[1296,572,148,144],
 },
 {'Crown':[95,148,395,288],'Plumes':[77,468,321,299],'Moss':[740,376,242,99],
  'Lobes':[691,687,449,209],'Box':[1020,42,211,443],'Brush':[764,436,202,56],'Shelf':[862,994,266,77],'Gravel':[44,864,369,286]},
 {'Moss':[119,460,300,251],'Reflected':[67,54,891,92],'Foam':[1015,245,187,182],
 'Anubias':[473,631,228,242],'White':[451,970,408,69],'Tower':[115,916,211,162],'Reeds':[203,367,229,110],'Nook':[96,509,72,211],'Low bank':[239,712,142,70],'Canal':[768,726,176,123],
 'Gravel':[525,1102,623,92]},
 {'Air lift':[371,148,55,594],'Sponge':[136,269,204,506],'Split wood':[759,444,363,112],'Carpet':[678,684,260,104],'Young tips':[759,327,173,96],
 'Crown':[1208,214,258,355],'Shadow':[1031,656,68,49],'Bed':[734,892,706,86]}
]
function measure(file,[x,y,w,h]){
 const {data,info}=file,z=info.width
 const n=w*h
 let r=0,g=0,b=0,l=0,s=0,edge=0,light=0,black=0
 const counts=new Int32Array(256)
 for(let i=y;i<y+h;i++)for(let j=x;j<x+w;j++){
   const k=3*(i*z+j)
   r+=data[k];g+=data[k+1];b+=data[k+2]
   const a=Math.round(.2126*data[k]+.7152*data[k+1]+.0722*data[k+2])
   s+=a*a;l+=a;counts[a]++
   if(a>217)light++
   if(a<24)black++
   if(j>x&&i>y){
     const green=k+1
     const grad=2*data[green]-data[green-3]-data[green-3*z]
     edge+=Math.abs(grad)
   }
 }
 let hi=255,start=0
 while(start<n*.01&&hi>0)start+=counts[hi--]
 return [r/n,g/n,b/n,Math.sqrt(Math.max(0,s/n-(l/n)**2)),hi+1,edge/n,100*light/n,100*black/n].map(v=>Math.round(v))
}
const prefix=process.argv[2]
if(!prefix)throw Error('Run node tests/inspect.mjs /path/to/capture-prefix [view numbers]')
const ids=Array.from(process.argv[3]||'1234',Number)
const read=path=>sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true})
for(const i of ids){
 const [target,actual]=await Promise.all([read(root+i+'.png'),read(prefix+i+'.png')])
 if(target.info.width!==actual.info.width||target.info.height!==actual.info.height)throw Error('Image dimensions differ for station '+i)
 console.log('View',i,'           R G B · SD · P99 · edges · bright % · dark %   /   render')
 for(const [name,box] of Object.entries(windows[i-1])){
   console.log(name.padEnd(15),[target,actual].map(f=>measure(f,box).map(v=>String(v).padStart(3)).join(' ')).join('   /   '))
 }
}
