import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE} from '../src/core.js'
import {lenses} from '../src/optics.js'
import {lensTexture,unwarp} from '../src/calibration.js'

test('the accelerated four-pane grid matches individual pointer rays at every texel',()=>{
  const map=lensTexture()
  const {width:m,height,data}=map.image
  const n=height/4,toHalf=THREE.DataUtils.toHalfFloat
  for(let i=0;i<4;i++){
    const [w,h]=lenses[i]
    for(let y=0;y<n;y++)for(let x=0;x<m;x++){
      const u=w*x/(m-1),v=h*(1-y/(n-1))
      const [p,q]=unwarp(i,u,v)
      const k=2*(x+m*(y+i*n))
      if(data[k]!==toHalf(p-u)||data[k+1]!==toHalf(v-q)){
        assert.fail(`Ray mismatch in pane ${i+1}, column ${x} and row ${y}`)
      }
    }
  }
  map.dispose()
})
