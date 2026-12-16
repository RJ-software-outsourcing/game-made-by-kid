import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {lensTexture,overscan,frameScale,correctedPick} from '../src/calibration.js'
import {paneCamera,lenses} from '../src/optics.js'

const source=lensTexture().image,camera=new THREE.PerspectiveCamera(),gate=new THREE.Vector2()
const m=source.width,n=source.height/4
const at=(i,x,y,axis)=>THREE.DataUtils.fromHalfFloat(source.data[((i*n+y)*m+x)*2+axis])
test('zoomed and angled exterior views can sample the lens without stretching the last row or column',()=>{
  let worst=0
  for(let i=0;i<4;i++){
    const [w,h]=lenses[i]
    for(const aspect of [.56,1,4/3,1.5,2.14])for(const zoom of [1.3,1,.9999,.99,.91,.86,.72,.636,.52,.43]){
      paneCamera(camera,i,aspect,undefined,0,zoom)
      const [sx,sy]=frameScale(i,aspect,zoom)
      overscan(camera,i,zoom,1,gate)
      if(zoom>=1)assert.deepEqual(gate.toArray(),[1,1])
      for(const side of [-1,1]){
        // Bilinear samples along the crop edge, at every crossing of the lattice.
        const u=.5*(1+side/sx)*(m-1),v=.5*(1+side/sy)*(n-1)
        const col=Math.trunc(u),row=Math.trunc(v)
        if(sx>1)for(let j=0;j<n;j++){
          const a=at(i,col,j,0),b=at(i,col+1,j,0)
          worst=Math.max(worst,gate.x*side*(side+2*sx*(a+(b-a)*(u-col))/w)-1)
        }
        if(sy>1)for(let j=0;j<m;j++){
          const a=at(i,j,row,1),b=at(i,j,row+1,1)
          worst=Math.max(worst,gate.y*side*(side+2*sy*(a+(b-a)*(v-row))/h)-1)
        }
      }
      assert.ok(gate.x>.59&&gate.y>.59)
    }
  }
  assert.ok(worst<1e-6,`unavailable source pixels outside viewport ${worst}`)
})
test('overscan keeps rays through shrimp in the same place, including mobile portrait',()=>{
  const ray=new THREE.Raycaster(),eye=new THREE.PerspectiveCamera()
  for(let i=0;i<4;i++)for(const aspect of [1.51,.596,1.33333])for(const zoom of [.43,.57,.79,1])for(const correction of [0,.64,1]){
    paneCamera(camera,i,aspect,undefined,0,zoom)
    eye.copy(camera)
    overscan(camera,i,zoom,correction,gate)
    for(const ndc of [[-.9,-.994],[-.26,.41],[0,0],[.617,.81],[1,.975]]){
      const [x,y]=correctedPick(i,aspect,zoom,correction,...ndc)
      ray.setFromCamera({x,y},eye)
      const centre=ray.ray.at(72,vec())
      ray.setFromCamera({x:x*gate.x,y:y*gate.y},camera)
      assert.ok(ray.ray.at(72,vec()).distanceTo(centre)<1e-7)
    }
  }
})
