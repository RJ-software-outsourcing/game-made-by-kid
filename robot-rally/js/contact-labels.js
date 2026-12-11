import {Vector3} from '../vendor/three.module.js'

// Keep the words at the contact point as the ringside camera moves.
export class ContactLabels {
  constructor(root) {
    this.point=new Vector3()
    this.direction=new Vector3()
    this.next=0
    this.labels=Array.from({length:6},()=>{
      const node=document.createElement('span')
      node.className='contact-word'
      node.hidden=true
      root.append(node)
      return {node,world:new Vector3(),start:-Infinity}
    })
  }
  clear() {
    for(const label of this.labels) {label.start=-Infinity;label.node.hidden=true}
  }
  add(event,time,attacker) {
    if(!Number.isFinite(event.x) || !Number.isFinite(event.z)) return
    const label=this.labels[this.next++%this.labels.length]
    label.start=event.contactTime ?? time
    label.missedTip=event.kind==='miss' && event.weapon<2 ? attacker : null
    label.world.set(event.x,(event.y??.65)+.14,event.z)
    label.node.dataset.kind=event.kind
    label.node.textContent=event.armorStop?'ARMOR':event.kind==='miss'?'MISS':event.kind==='guard'?'BLOCK':'HIT'
  }
  update(camera,time,w,h) {
    for(const label of this.labels) {
      const {world,node,start}=label
      const age=time-start
      if(age<0 || age>.65) {node.hidden=true;continue}
      // Freeze the missed swing at the visible claw or weapon tip on its
      // contact frame. A short arm cannot leave a label on a distant rival.
      if(label.missedTip){
        label.missedTip.getToolRay(world,this.direction)
        world.y+=.14
        label.missedTip=null
      }
      const p=this.point.copy(world).project(camera)
      node.hidden=p.z < -1 || p.z>1 || Math.abs(p.x)>1 || Math.abs(p.y)>1
      if(node.hidden) continue
      const x=(1+p.x)*w/2,y=(1-p.y)*h/2-7-28*age
      node.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-100%)'
      node.style.opacity=String(Math.min(1,(.65-age)*6))
    }
  }
}
