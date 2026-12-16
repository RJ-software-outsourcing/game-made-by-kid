// Node-only. The survey is kept outside the game and its distribution.
// Preserve each original PNG and the untouched browser capture in full.
import {readFileSync,writeFileSync} from 'node:fs'
import {frames} from '../tests/registration.mjs'
import {meter} from '../tests/raster.mjs'
const lens=meter()

const [prefix,dest,note='Chromium · WebGL 2 · 原始解析度']=process.argv.slice(2)
if(!prefix||!dest)throw Error('node tools/compare.mjs <capture prefix> <output.html> [capture note]')
function png(path,w,h){
  const b=readFileSync(path)
  if(b.readUInt32BE(0)!==0x89504e47||b.readUInt32BE(16)!==w||b.readUInt32BE(20)!==h)throw Error('Check native resolution of '+path)
  return 'data:image/png;base64,'+b.toString('base64')
}
const pages=frames.map(({i,width,height,points,name})=>({
  w:width,h:height,points:points.map(lens[i].reading).map(({label,target,output})=>({label,target,output})),name,
  source:png(new URL('../tests/survey/'+(i+1)+'.png',import.meta.url),width,height),
  shot:png(prefix+(i+1)+'.png',width,height)
}))
const template=readFileSync(new URL('compare.html',import.meta.url),'utf8')
const data=JSON.stringify({note,pages}).replaceAll('<','\\u003c')
writeFileSync(dest,template.replace('/* CAPTURES */null',()=>data))
console.log(dest)
