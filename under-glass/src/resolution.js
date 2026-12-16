// Internal raster size is independent of CSS and the export camera.
// Touch screens often have much higher native density than a desktop
// with the same visible area. Bound the *pixel count* before scaling.
export function pixelRatio(width,height,density,quality,mode,touch){
  const native=Math.max(1,density||1)
  const long=Math.max(width,height,1)
  const area=Math.max(1,width*height)
  if(mode==='auto'||mode==='smooth'){
    const smooth=mode==='smooth'
    const pixels=smooth?967680:touch?1580000:2580000
    const ideal=Math.min(Math.max(native,smooth?1:1.17),smooth?1.33:2)
    return Math.min(ideal,3072/long,Math.sqrt(pixels/area))*quality
  }
  return Math.min(mode==='ultra'?Math.max(2.25,native*1.5):native,4096/long,Math.sqrt(8294400/area))
}

// Displayed frames, including the asynchronous HDR path. Two faster
// intervals are needed to raise resolution, so a resize spike does not
// bounce back and forth between two tiers. Fixed resolutions stay fixed.
export function pressureScale(scale,mode,rate,fast){
  if(mode!=='auto'&&mode!=='smooth')return [1,0]
  const high=mode==='smooth'
  const target=high?47:36
  let next=scale
  if(rate<target-2)next-=rate<target*.73?.12:.065
  if(rate>(high?56:54))fast++
  else fast=0
  if(fast>=2){next+=.04;fast=0}
  return [Math.max(high?.61:.69,Math.min(1,Math.round(1000*next)*.001)),fast]
}
