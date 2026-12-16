// Optional portable build. The normal site runs directly from source.
import {readFileSync,writeFileSync,appendFileSync,renameSync,statSync} from 'node:fs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const {buildSync}=createRequire(import.meta.url)('esbuild')
const root=fileURLToPath(new URL('../',import.meta.url))
const tablet=process.argv.includes('--tablet')
const bank=tablet?'assets/mobile-':'assets/'
const output=resolve(process.argv.slice(2).find(s=>s!=='--tablet')||'Under-Glass.html')
if(output===resolve(root,'index.html'))throw Error('Choose an output path other than index.html')
const read=name=>readFileSync(resolve(root,name),'utf8')
const uri=(name,type)=>'data:'+(type.includes('/')?type:'image/'+type)+';base64,'+readFileSync(resolve(root,name)).toString('base64')
const embeddedFiles=new Map()
const fieldProgram=buildSync({
  absWorkingDir:root,entryPoints:['src/mould-worker.js'],bundle:true,format:'iife',
  write:false,platform:'browser',minify:true,target:'es2021',legalComments:'inline'
}).outputFiles[0].text
const result=buildSync({
  define:{__NATIVE_LIGHT__:String(tablet),__FIELD_PROGRAM__:JSON.stringify(fieldProgram),__FIELD_FILE__:JSON.stringify(bank+'transport.bin'),
    __OPEN_FILE__:JSON.stringify(bank+'open-transport.bin')},
  absWorkingDir:root,entryPoints:['src/main.js'],bundle:true,format:'iife',
  write:false,platform:'browser',minify:true,target:'es2021',legalComments:'inline'
})
const script=result.outputFiles[0].text.replace(/"(assets\/[\w-]+\.(?:png|bin))"/g,(_,name)=>{
  // Module defaults and device branches must share the same embedded blocks.
  name=name.replace(/^assets\/(?:mobile-)?((?:open-)?(?:transport|gloss|open-canopy)\.bin)$/,bank+'$1')
  if(!embeddedFiles.has(name))embeddedFiles.set(name,'under-glass-'+embeddedFiles.size)
  return JSON.stringify('#'+embeddedFiles.get(name))
})
const names=[...embeddedFiles.keys()]
const gpu=names.filter(name=>name.startsWith('assets/gpu-'))
if(gpu.length!==(tablet?2:0))throw Error('Wrong native texture set')
const probeFiles=names.filter(name=>!gpu.includes(name)).filter(name=>name.endsWith('transport.bin'))
if(!probeFiles.length||probeFiles.some(name=>name.includes('mobile-')!==tablet))
  throw Error('Unexpected light fields in the portable file')
const style=read('style.css')
const html=read('index.html')
  .replace('href="icon.svg"','href="'+uri('icon.svg','svg+xml')+'"')
  .replace(/<link rel="stylesheet" href="style\.css"\s*\/?>/,()=>'<style>'+style+'</style>')
  .replace('<script type="module" src="src/main.js"></script>','<!-- BUNDLE -->')
  .replace('</body>',()=>'<!--\n'+read('vendor/THREE-LICENSE.txt')+'-->\n</body>')
const [head,tail]=html.split('<!-- BUNDLE -->')
if(!head||!tail||names.filter(s=>s.endsWith('.png')).length!==4||embeddedFiles.size<10||
  /assets\/[\w-]+\.(?:bin|png)|src="src\/|href="style\.css"|url\(["']?assets\//.test(html+script)){
  throw Error('The portable build must embed each asset once and have no external dependencies.')
}
// Keep data out of the JavaScript compiler and bound temporary allocations
// on both sides. Each block can be decoded and freed independently.
const temporary=output+'.building'
writeFileSync(temporary,head)
const stride=192*1024
for(const [name,id] of embeddedFiles){
  const data=readFileSync(resolve(root,name))
  for(let j=0,i=0;j<data.length;j+=stride,i++){
    const end=j+stride
    const encoded=data.subarray(j,end).toString('base64')
    const last=end>=data.length?' data-last':''
    appendFileSync(temporary,'<script type="application/octet-stream" id="'+id+'-'+i+'"'+last+'>'+encoded+'</script>\n')
  }
}
appendFileSync(temporary,'<script>'+script+'</script>'+tail)
renameSync(temporary,output)
console.log('Wrote '+output+' ('+(statSync(output).size/1048576).toFixed(2)+' MiB)')
