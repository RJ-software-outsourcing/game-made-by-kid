// All sound is synthesized locally, after the player unmutes the dive.
export function acoustics(){
  let context,master,jet,enabled=false
  function noise(filter,hz,level){
    const source=context.createBufferSource(),tone=context.createBiquadFilter(),gain=context.createGain()
    const clip=context.createBuffer(1,context.sampleRate*4,context.sampleRate)
    const wave=clip.getChannelData(0)
    for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1
    source.buffer=clip;source.loop=true
    tone.type=filter;tone.frequency.value=hz
    gain.gain.value=level
    source.connect(tone).connect(gain).connect(master)
    source.start()
    return gain
  }
  function toggle(){
    if(!context){
      try{
        context=new AudioContext()
        master=context.createGain()
        master.gain.value=.29
        master.connect(context.destination)
        noise('lowpass',212,.64)
        noise('bandpass',597,.096)
        jet=noise('bandpass',372,.001)
      }catch{enabled=false;return}
    }
    enabled=!enabled
    pause(false)
  }
  function pause(hold){
    if(!context)return
    if(hold||!enabled)context.suspend().catch(()=>{})
    else context.resume().catch(()=>{})
  }
  function event(kind,p,power){
    if(!enabled||!context||context.state!=='running')return
    const bubbles=kind==='foam'||kind==='breath'
    const n=bubbles?5:1
    for(let i=0;i<n;i++){
      const s=context.createOscillator(),g=context.createGain()
      const start=context.currentTime+i*.071
      const f=bubbles?410+Math.random()*370:kind==='step'?128:87
      s.frequency.setValueAtTime(f,start)
      s.frequency.exponentialRampToValueAtTime(f*(bubbles?1.81:.42),start+.12)
      g.gain.setValueAtTime(.0001,start)
      g.gain.exponentialRampToValueAtTime(Math.min(.26,.046*power+.046),start+.008)
      g.gain.exponentialRampToValueAtTime(.0001,start+.24)
      s.connect(g).connect(master)
      s.start(start);s.stop(start+.25)
    }
  }
  return {toggle,event,pause,get on(){return enabled},update(thrust){
    if(enabled)jet.gain.setTargetAtTime(thrust*.59,context.currentTime,.064)
  }}
}
