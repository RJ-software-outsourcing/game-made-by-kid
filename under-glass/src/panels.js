import {gate,makeFile} from './photograph.js'

const $=id=>document.getElementById(id)
export function label(id,text){
  if($(id).textContent!==text)$(id).textContent=text
}
export function pressed(id,on){
  if($(id).getAttribute('aria-pressed')!==String(on))$(id).setAttribute('aria-pressed',String(on))
}
const faces=[['正面','Front'],['左側','Left'],['右側','Right'],['背面','Back']]
export const side=i=>words(...faces[i])
const setLanguage=lang=>document.documentElement.lang=lang
const english=()=>document.documentElement.lang==='en'
export const words=(zh,en)=>english()?en:zh
function localize(){
  for(const el of document.querySelectorAll('[data-en]')){
    el.dataset.zh??=el.textContent
    el.textContent=words(el.dataset.zh,el.dataset.en)
  }
  for(const el of document.querySelectorAll('[data-label]')){
    el.dataset.original??=el.getAttribute('aria-label')
    const title=words(el.dataset.original,el.dataset.label)
    el.setAttribute('aria-label',title)
    const key=el.dataset.key
    if(el.tagName==='BUTTON'){
      el.title=title+(key?' ('+key+')':'')
      if(key)el.setAttribute('aria-keyshortcuts',key)
    }
  }
  document.title=words('Under Glass · 微觀潛水','Under Glass · Aquarium dive')
  label('language',words('English','繁體中文'))
  $('language').lang=words('en','zh-Hant')
}

const preference='under-glass.language'
export function readLanguage(){
  try{if(localStorage.getItem(preference)==='en')setLanguage('en')}catch{}
  localize()
}

export function panels(fx,sound,clear,reset,tell){
  const {output}=fx
  const guide=$('guide'),photo=$('photo'),canvas=$('ocean')
  const quality=$('quality'),range=$('range')
  let night=false,autohide=true,controller=null,photoAspect=0
  let lastUse=performance.now()
  const paused=()=>guide.open||photo.open
  const redraw=()=>output.changed?.()
  const wake=()=>{
    lastUse=performance.now()
    document.body.classList.remove('idle')
  }
  function idle(observing){
    const hidden=autohide&&observing&&!paused()&&
      performance.now()-lastUse>5100&&!$('hud').querySelector(':focus-visible')
    if(document.body.classList.contains('idle')!==hidden)document.body.classList.toggle('idle',hidden)
  }
  for(const name of ['pointermove','pointerdown','keydown','wheel','focusin']){
    addEventListener(name,wake,{capture:true,passive:true})
  }
  function open(target){
    if(paused())return
    clear()
    wake()
    document.body.classList.add('paused')
    target.showModal()
    target.scrollTop=0
    sound.pause(true)
  }
  function close(){
    if(controller){controller.abort();return}
    if(photo.open)photo.close()
    if(guide.open)guide.close()
    document.body.classList.remove('paused')
    canvas.focus({preventScroll:true})
    sound.pause(document.hidden)
    wake()
  }
  for(const dialog of [guide,photo]){
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
    // A click on a native dialog's backdrop targets the dialog itself.
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog||controller)return
      const box=dialog.getBoundingClientRect()
      if(e.clientX<box.left||e.clientY<box.top||e.clientX>box.right||e.clientY>box.bottom)close()
    })
    dialog.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
      if(e.code===(dialog===photo?'KeyU':'KeyP')&&e.target.tagName!=='SELECT'){
        e.preventDefault()
        close()
      }
    })
  }
  $('reset').onclick=reset
  $('closeGuide').onclick=$('resume').onclick=$('closePhoto').onclick=close
  for(const button of document.querySelectorAll('[data-panel]')){
    button.onclick=()=>{
      for(const b of document.querySelectorAll('[data-panel]')){
        $(b.dataset.panel).hidden=b!==button
        b.setAttribute('aria-pressed',String(b===button))
      }
    }
  }
  function status(){
    if(guide.open){
      const w=Math.round(1/fx.uniforms.texel.value.x),h=Math.round(1/fx.uniforms.texel.value.y)
      const hint=quality.value==='auto'?words('依播放流暢度調整','Adapts to frame rate')
        :quality.value==='smooth'?words('優先保持移動順暢，最高約 97 萬像素','Prioritizes motion, up to 0.97 MP')
        :quality.value==='native'?words('依螢幕像素密度，最高約 830 萬像素','Display density, up to 8.3 MP')
        :words('完整模型，最高約 830 萬像素','Full model, up to 8.3 MP')
      const rate=output.fps>0?' · '+Math.round(output.fps)+' fps':''
      label('pixels',w+' × '+h+rate+' · '+hint)
      let text=words('SDR 輸出，保留內部 HDR 光照。','SDR output with HDR lighting.')
      if(!fx.hdr)text=words('此裝置僅支援 SDR。','This device supports SDR only.')
      else if(output.active){
        text=output.high?
          words('HDR 輸出已啟用。','HDR output is active.'):
          words('已輸出 HDR，螢幕尚未回報 HDR 支援。','HDR output is active. The display has not reported HDR support.')
      }else if(output.mode!=='standard'&&(output.mode==='extended'||output.high)){
        text=output.blocked?words('此尺寸超過 HDR 上限，改用 SDR。','This size exceeds the HDR limit. Using SDR.'):
          output.failed?words('瀏覽器不支援 HDR 輸出，改用 SDR。','This browser cannot present HDR. Using SDR.'):
          words('正在檢查 HDR 支援…','Checking HDR support…')
      }
      label('screenState',text)
    }
    if(photo.open&&!controller&&photoAspect!==fx.camera.aspect)photoNote()
  }
  $('language').onclick=()=>{
    setLanguage(english()?'zh-Hant':'en')
    try{localStorage.setItem(preference,document.documentElement.lang)}catch{}
    localize()
    status()
  }
  function help(){open(guide);status()}
  $('help').onclick=help
  quality.onchange=redraw
  range.onchange=()=>output.select(range.value).then(redraw)
  function toggleNight(){
    night=!night
    pressed('night',night)
    if(guide.open)redraw()
    else tell(night?words('夜間照明 · L 開啟頭燈','Night light · L for headlamp'):words('日間照明','Daylight'))
  }
  function bounce(){
    const state=fx.uniforms.indirect
    state.value=state.value?0:1
    pressed('indirect',state.value===1)
    if(guide.open)redraw()
    else tell(state.value?words('間接光開啟','Indirect light on'):words('間接光關閉','Indirect light off'))
  }
  $('night').onclick=toggleNight
  $('indirect').onclick=bounce
  $('fade').onclick=()=>{autohide=!autohide;pressed('fade',autohide)}
  const size=$('size'),type=$('filetype'),save=$('save'),cancel=$('cancelPhoto')
  const samples=$('samples'),iris=$('iris'),progress=$('progress')
  function photoNote(){
    if(!fx.lastFrame)return
    const frame=fx.lastFrame
    photoAspect=fx.camera.aspect
    for(const option of size.options){
      const {width,height}=gate(frame,fx.camera.aspect,+option.value)
      option.textContent=width+' × '+height
    }
    const spec=gate(frame,fx.camera.aspect,+size.value)
    const name=spec.station?side(frame.index):words('目前視角','Current view')
    const text=type.value==='exr'?words('16 位元浮點，保留場景線性光。','16-bit float, scene-linear light.'):
      words('無介面，套用遊戲色調。','Game colors without the controls.')
    label('photoNote',name+' · '+text)
  }
  type.onchange=photoNote
  function shoot(){
    if(!fx.lastFrame)return
    open(photo)
    photoNote()
  }
  $('shutter').onclick=shoot
  function togglePhotoUI(active){
    for(const el of [type,size,samples,iris])el.disabled=active
    if(!fx.hdr){
      type.options[1].disabled=true
      iris.disabled=samples.disabled=true
      iris.value='0'
      samples.replaceChildren(new Option('1','1'))
    }
    progress.hidden=cancel.hidden=!active
    save.hidden=active
    if(active){progress.value=0;cancel.focus({preventScroll:true})}
  }
  togglePhotoUI(false)
  cancel.onclick=()=>controller?.abort()
  save.onclick=async()=>{
    if(controller||!fx.lastFrame)return
    controller=new AbortController()
    const signal=controller.signal
    const format=type.value
    const tag=fx.lastFrame.index>=0?['Front','Left','Right','Back'][fx.lastFrame.index]:
      fx.lastFrame.macro?'Macro':'Dive'
    togglePhotoUI(true)
    try{
      const out=await fx.capture({
        signal,scale:+size.value,format,amount:+iris.value,samples:+samples.value,
        progress(n,count){
          progress.max=count
          progress.value=n
          label('photoNote',n<count?words('取樣中','Exposing')+' · '+n+' / '+count:words('正在編碼…','Encoding…'))
        }
      })
      const file=await makeFile(out)
      if(signal.aborted)throw new DOMException('Cancelled','AbortError')
      const button=document.createElement('a')
      const url=URL.createObjectURL(file)
      button.href=url
      button.download='Under-Glass-'+tag+'-'+out.width+'x'+out.height+'.'+format
      photo.append(button)
      button.click()
      button.remove()
      setTimeout(()=>URL.revokeObjectURL(url),60000)
      label('photoNote',words('照片已送出下載','Download requested')+' · '+(file.size/1048576).toFixed(1)+' MiB')
    }catch(error){
      if(signal.aborted)label('photoNote',words('已取消拍攝','Exposure cancelled'))
      else{
        console.error(error)
        label('photoNote',words('無法儲存這張照片，請降低解析度再試。','Unable to save. Try a smaller resolution.'))
      }
    }finally{
      controller=null
      togglePhotoUI(false)
      save.focus({preventScroll:true})
      // A photograph uses a separate lens and invalidates the pick depth.
      redraw()
    }
  }
  return {
    help,close,shoot,bounce,toggleNight,idle,status,
    get paused(){return paused()},get quality(){return quality.value},get night(){return night}
  }
}
