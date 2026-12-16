import {cmPerUnit,sat,TOP,hypot,min,max} from './core.js'
import {panels,words as say,side,label,pressed} from './panels.js'

function location(p){
  if(p.y>16.44)return say('水面','Waterline')
  if(p.x<-10&&p.z>4&&p.y>10)return say('隔離盒','Nursery')
  if(p.z<-3&&p.x>1)return say('海綿過濾器','Sponge filters')
  if(p.x>9.6&&p.z>3)return say('網格塔','Moss pyramid')
  if(p.x>4.1&&p.z>1)return say('白石灘','White stones')
  if(p.x>1.9)return say('鐵皇冠','Java fern')
  if(p.x<-7&&p.z<0)return say('扇葉草叢','Fanwort grove')
  if(p.z<-1.24)return say('沉木','Driftwood')
  if(p.y>8.52)return say('莫絲草坡','Moss canopy')
  return say('莫絲拱門','Moss arch')
}
const activities={
  graze:['覓食','Grazing'],filter:['濾食','Filter feeding'],return:['折返','Returning'],
  swim:['游動','Swimming'],settle:['下潛','Descending'],escape:['彈尾閃避','Tail flip'],moss:['啃食莫絲','Moss grazing']
}
const $=id=>document.getElementById(id)
const orbitKeys=['KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyZ']
const motion=['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','Space','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyZ','Comma','Period']
export function controls(view,diver,sound,fx){
  const hud=$('hud'),canvas=$('ocean')
  const keys=new Set(),tap=new Set(),points=new Map()
  let stickX=0,stickZ=0,stickId=null,priorTap=0,pinch=0,remaining=0,announced=false
  let light=false,waiting=false
  const buttons={panes:'tank',inspect:'lens',camera:'helmet'}
  const state={x:0,z:0,boost:false,climb:false,down:false,slow:false,pan:0,tilt:0}
  function tell(text,seconds=2.4){
    $('notice').textContent=text
    $('notice').classList.add('show')
    remaining=seconds
  }
  function clear(){
    keys.clear();tap.clear();points.clear()
    stickX=stickZ=pinch=0;stickId=null;view.dragging=false
    $('stick').firstElementChild.style.transform=''
    for(const b of document.querySelectorAll('[data-hold]'))b.classList.remove('pressed')
  }
  const panel=panels(fx,sound,clear,reset,tell)
  const {help,shoot,toggleNight,bounce}=panel
  function reset(){
    clear()
    diver.reset()
    view.reset()
    if(panel.paused)panel.close()
    tell(say('已回到莫絲拱門','Back at the moss arch'),1.5)
  }
  function full(){
    if(!document.fullscreenEnabled)return
    const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
    action.catch(()=>tell(say('目前無法開啟全螢幕','Full screen is unavailable here')))
  }
  if(!document.fullscreenEnabled)$('fullscreen').hidden=true
  document.addEventListener('fullscreenchange',()=>{
    $('fullscreen').querySelector('use').setAttribute('href',document.fullscreenElement?'#collapse':'#expand')
  })
  $('fullscreen').onclick=full
  function audio(){
    sound.toggle()
    pressed('audio',sound.on)
    $('audio').querySelector('use').setAttribute('href',sound.on?'#volume':'#muted')
  }
  function headlight(){
    light=!light
    pressed('light',light)
  }
  function drift(){
    keys.delete('Space')
    tap.delete('Space')
    document.querySelector('[data-hold="boost"]').classList.remove('pressed')
    diver.flying=false
  }
  $('coast').onclick=drift
  function panorama(){if(view.mode==='tank')view.dive();else view.pane(view.index)}
  function lens(){
    if(view.mode!=='lens')view.lens(view.lastLens)
    else if(!view.subject.amano)view.lens(50)
    else view.dive()
  }
  $('camera').onclick=()=>view.switchHelmet()
  $('audio').onclick=audio
  $('light').onclick=headlight
  $('panes').onclick=panorama
  $('inspect').onclick=lens
  $('other').onclick=()=>view.lens(view.subject.amano?view.lastLens:50)
  for(const b of document.querySelectorAll('[data-face]'))b.onclick=()=>view.pane(+b.dataset.face)
  $('return').onclick=()=>view.dive()
  $('previous').onclick=()=>view.cycle(-1)
  $('nextAnimal').onclick=()=>view.cycle(1)
  const toggle=()=>document.body.classList.toggle('clean')
  const actions={
    KeyH:toggle,KeyU:shoot,KeyN:toggleNight,KeyG:bounce,KeyV:lens,KeyT:panorama,KeyM:audio,KeyL:headlight,KeyF:full,
    KeyC:()=>view.switchHelmet(),KeyR:reset,Slash:help,KeyP:help,
    KeyX:drift,Home:()=>{if(view.mode==='lens')view.lens(view.lensId);else diver.pitch=0},
    Minus:()=>view.scale(1.12),Equal:()=>view.scale(1/1.12),
    NumpadSubtract:()=>view.scale(1.12),NumpadAdd:()=>view.scale(1/1.12),
    Escape:()=>{if(view.observing)view.dive();else if(document.body.classList.contains('clean'))toggle();else help()},
    BracketLeft:()=>view.cycle(-1),BracketRight:()=>view.cycle(1)
  }
  function push(key){
    if(view.observing)view.dive()
    keys.add(key);tap.add(key)
  }
  addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||panel.paused)return
    const key=e.code
    if(e.target.tagName==='BUTTON'&&(key==='Enter'||key==='Space')&&e.target.matches(':focus-visible'))return
    if(view.mode==='lens'&&orbitKeys.includes(key)){
      if(!e.repeat){keys.add(key);tap.add(key)}
    }else if(view.mode==='tank'&&['ArrowLeft','ArrowRight'].includes(key)){
      if(!e.repeat)view.cycle(key==='ArrowLeft'?-1:1)
    }else if(motion.includes(key)){
      if(!e.repeat)push(key)
    }else if(/^Digit[1-4]$/.test(key))view.pane(+key.slice(-1)-1)
    else if(actions[key]){if(!e.repeat)actions[key]()}
    else return
    e.preventDefault()
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  document.addEventListener('click',e=>{
    if(!panel.paused&&e.detail>0&&e.target.closest('button'))canvas.focus({preventScroll:true})
  })
  const actionsMap={boost:'Space',climb:'KeyE',down:'KeyQ'}
  for(const b of document.querySelectorAll('[data-hold]')){
    const key=actionsMap[b.dataset.hold]
    b.onpointerdown=e=>{
      b.setPointerCapture(e.pointerId)
      b.classList.add('pressed')
      push(key)
      e.preventDefault()
    }
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{
      keys.delete(key)
      b.classList.remove('pressed')
    }
  }
  const stick=$('stick')
  function moveStick(e){
    if(e.pointerId!==stickId)return
    const box=stick.getBoundingClientRect(),w=box.width
    let x=e.clientX-box.left-w*.5,z=box.top+w*.5-e.clientY
    const f=max(1,hypot(x,z)/(w*.345))
    x/=f;z/=f
    stickX=x/(w*.345);stickZ=z/(w*.345)
    stick.firstElementChild.style.transform='translate('+x+'px,'+(-z)+'px)'
  }
  stick.onpointerdown=e=>{
    if(stickId!==null)return
    stickId=e.pointerId
    stick.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  stick.onpointermove=moveStick
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
    if(e.pointerId!==stickId)return
    stickId=null;stickX=stickZ=0
    stick.firstElementChild.style.transform=''
  }
  function separation(){
    const [a,b]=points.values()
    return hypot(a.x-b.x,a.y-b.y)
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,length:0})
    if(points.size>=2){
      pinch=separation()
      for(const touch of points.values())touch.length=99
    }
    view.dragging=true
  }
  canvas.onpointermove=e=>{
    const p=points.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.length+=hypot(dx,dy);p.x=e.clientX;p.y=e.clientY
    if(points.size>=2){
      const d=max(1,separation())
      view.scale(pinch/d);pinch=d
    }else if(p.length>3){
      const gain=3.8/max(510,min(1180,canvas.clientWidth))
      view.rotate(gain*dx,gain*dy)
    }
  }
  canvas.onpointerup=e=>{
    const p=points.get(e.pointerId)
    points.delete(e.pointerId)
    view.dragging=points.size>0
    if(!p||p.length>6)return
    const now=performance.now()
    if(now-priorTap<313){toggle();priorTap=0;return}
    priorTap=now
    view.pick(p.x/canvas.clientWidth*2-1,1-p.y/canvas.clientHeight*2)
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    points.delete(e.pointerId)
    view.dragging=points.size>0
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    view.scale(Math.exp(sat(e.deltaY,-130,130)*.00194))
  },{passive:false})
  function read(dt=1/60){
    const held=k=>keys.has(k)||tap.has(k)
    const axis=v=>Math.sign(v)*max(0,(Math.abs(v)-.094)/.906)
    state.x=+held('Period')-held('Comma')
    state.z=sat(+held('KeyW')-held('KeyS')+axis(stickZ),-1,1)
    const right=held('KeyD')||held('ArrowRight')
    const left=held('KeyA')||held('ArrowLeft')
    state.pan=sat(+right-left+axis(stickX),-1,1)
    state.tilt=+held('ArrowUp')-held('ArrowDown')
    state.climb=held('KeyE')
    state.boost=held('Space')
    state.down=held('ShiftRight')||held('ShiftLeft')||held('KeyQ')
    state.slow=held('KeyZ')
    if(view.mode==='lens'&&(state.pan||state.tilt)){
      // With the animal in focus, orbit in camera space without
      // steering the diver. Brackets switch animals independently.
      const speed=dt*(state.slow?.59:1.64)
      view.rotate(-view.lensSide*state.pan*speed,state.tilt*speed*.82)
      state.pan=state.tilt=0
    }
    state.light=light&&!view.observing
    state.moving=state.x||state.z||state.pan||state.tilt||state.boost||state.down||state.climb
    if(state.moving&&view.observing)view.dive()
    tap.clear()
    return state
  }
  function refresh(dt){
    remaining-=dt
    if(remaining<=0)$('notice').classList.remove('show')
    if(panel.paused)return
    panel.idle(view.observing)
    if(hud.dataset.view!==view.mode)hud.dataset.view=view.mode
    for(const id in buttons)pressed(id,view.mode===buttons[id])
    const p=view.mode==='lens'?view.subject.p:diver.p
    const tank=view.mode==='tank'
    label('depth',tank?side(view.index):((TOP-p.y)*cmPerUnit).toFixed(1)+' cm')
    label('zone',tank?say('拖曳環視','Drag to orbit'):location(p))
    if(view.mode==='tank'){
      for(const b of document.querySelectorAll('[data-face]')){
        const active=String(+b.dataset.face===view.index)
        if(b.getAttribute('aria-current')!==active)b.setAttribute('aria-current',active)
      }
    }
    if(view.mode==='lens'){
      const a=view.subject
      label('other',a.amano?say('金背蝦','Golden-back'):say('大和藻蝦','Amano'))
      label('animal',a.amano?say('大和藻蝦','Amano shrimp'):say('金背蝦 ','Golden-back ')+String(a.id+1).padStart(2,'0'))
      label('activity',say(...activities[a.mode]))
    }
    const phase=diver.flying?'flight':'ready'
    if($('power').dataset.phase!==phase){
      if(diver.flying)tell(say('放開升空鍵即可懸停','Release thrust to hover'),1.7)
      $('power').dataset.phase=phase
    }
    label('energy',diver.flying?(state.boost?say('上升','Rising'):state.down?say('下潛','Diving'):
      state.z||state.x?say('飛行','Flying'):say('懸停','Hovering')):say('噴射背包','Jetpack'))
    if(state.climb&&!diver.climbing&&!diver.near){
      if(!waiting)tell(say('靠近並面向可攀爬的表面','Move closer and face a climbable surface'))
      waiting=true
    }else waiting=false
    if(diver.near&&!announced&&!diver.climbing&&!view.observing){
      if(remaining<=0){
        const touch=matchMedia('(pointer: coarse)').matches
        tell(say(touch?'按住「攀爬」向上':'按住 E 攀爬',touch?'Hold Climb to climb':'Hold E to climb'),1.6)
      }
      announced=true
    }
    if(!diver.near)announced=false
    label('verb',diver.flying?say('前後飛行','Fly'):say('前進後退','Walk'))
    $('drop').hidden=!diver.flying
  }
  return {read,refresh,clear,panel,get paused(){return panel.paused},get lamp(){return light}}
}
