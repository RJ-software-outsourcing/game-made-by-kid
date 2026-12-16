import {THREE,vec,rng,sin,cos,abs,min,max,smooth,mix,sat,tint,blend,terrain,PI,TAU,materials as M} from './core.js'
import {foamTop} from './habitat.js'
import {sampleLobe} from './springs.js'

// A crest is the continuation of one pleated blade. The leaflet forks
// once or twice into a narrow green or copper growing tip. All forks
// share the displacement of their junction, even under a lateral push.
export function ferns(shape,flush,stem){
  const random=rng(5528301)
  function leaf(x,z,points,width,yaw,angle,spread,hue,tuft=1,detail=0,epiphyte=false){
    const g=shape()
    const root=vec(x,epiphyte?foamTop:terrain(x,z)-.139,z)
    const knots=[root,...points.map(q=>vec(...q))]
    const curve=new THREE.CatmullRomCurve3(knots)
    const length=curve.getLength()
    const rows=detail||Math.ceil(length*8.1)
    // Corrugations on the free edges of the exposed blades are
    // shorter and closer together than the deep pleats in the thicket.
    const exposed=x>11.372&&z< -3.16
    // Blades inside the sheltered fan have fewer ripples along the edge.
    const upright=x>=8&&x<11.392&&z> -4.16&&z< -2.014&&points.at(-1)[1]>12
    const waveScale=x===5.63?.736:upright?.428:exposed?.706:1
    const phase=random(0,TAU),wave=random(0,TAU),cycles=random(2.83,5.27)
    const lobes=[]
    const displace=(p,t)=>{
      const amp=waveScale*smooth(.031,.671,t)*(.449+.431*smooth(1.,.76,t))
      p.x+=amp*(.103*sin(t*length*3.234+phase)+.07*cos(5.24*length*t+wave))
      p.z+=amp*(.082*sin(t*length*4.041+wave)+.069*cos(t*length*5.17+phase))
      return p
    }
    const central=Array.from({length:rows+1},(_,j)=>displace(curve.getPointAt(j/rows),j/rows))
    const id=stem(root,central[rows],.82*width,1.57,central.filter((p,j)=>j%4===0||j===rows),lobes)
    const facing=t=>yaw+angle*t+(epiphyte?.939*sin(7.19*t+.213):0)+(upright?.636:waveScale)*(.477*sin(t*cycles*2.+phase)+.194*sin(t*length*1.439+wave))
    const pigment=blend([57,106,8],[157,195,17],hue)
    const color=t=>tint(pigment,(epiphyte?.407:.417)+.778*smooth(.01,.896,t)+.063*sin(6.81*t+wave))
    function blade(path,scale,roll,first,last,twig,light,patina){
      const n=path.length-1
      const cols=twig?6:14
      const p=vec(),d=vec(),e=vec(),f=vec()
      let breadth,cupping,corrugation,bend,weight,shade
      g.kind=M.blade
      g.patch(cols,n,(u,t,i,j)=>{
        if(!i){
          weight=mix(first,last,t)
          d.subVectors(path[min(n,j+1)],path[max(0,j-1)]).normalize()
          const rot=roll(t)
          e.set(cos(rot),0,sin(rot))
          f.crossVectors(d,e).normalize()
          e.crossVectors(f,d)
          bend=twig?t*5.77+wave:t*length*cycles*(epiphyte?1.821:exposed?2.16:1.594)+phase
          const profile=twig?(.081+.73*(1.-t)+.27*sin(PI*t)):(.053+.609*smooth(.014,.41,t)+.388*sin(PI*t)**.624)*(1.-.714*smooth(.777,1.,t))
          breadth=scale*profile*(1.+waveScale*(.134*sin(bend+phase)+.092*sin(2.241*bend+wave)))
          cupping=(twig?.11:.249+.174*cos(bend*.178))
          corrugation=waveScale*(twig?.22:.412+.083*sin(bend*.319))
          shade=blend(color(weight),light,smooth(.596,1.,t)*patina)
          if(j%4===2)sampleLobe(lobes,path[j],weight,breadth+.037)
        }
        const w=u*2-1
        const waviness=sin(bend*1.34+3.417*w)+.437*sin(bend*2.127-2.11*w+phase)+.211*sin(3.97*bend+5.1*w+wave)
        const distance=w*breadth*(1.+((upright?.096:exposed?.118:.153)+.037*sin(bend)) * waviness * w*w)
        const height=breadth*(cupping*abs(w)+corrugation*w*w*waviness+.077*sin(4.68*w+3.76*t)+.028*sin(3*bend-w))
        p.copy(path[j]).addScaledVector(e,distance).addScaledVector(f,height)
        if((i===1||i===cols-1)&&j%3===1)sampleLobe(lobes,p,weight,.082)
        const chroma=.941+.099*sin(1.37*bend+4.32*w)+.039*cos(3.44*bend-2.44*w)+.091*abs(w)
        g.point(p,tint(shade,chroma),[w,t,id,weight])
      })
    }
    blade(central,width,facing,0,.912,false,[172,191,20],.326)
    g.kind=M.frond
    g.hose(central,t=>.021+.038*(1.-smooth(.02,.287,t))-.009*t,
      t=>tint(color(t),exposed?0.436:.711),5,t=>[0,t,id,t*.912])
    // Tiny brown sori sit on the older lamina, well below the forks.
    for(let k=0;k<13;k++){
      const j=Math.floor(rows*random(.351,.766)),t=j/rows
      const r=random(.011,.026)
      const c=central[j].clone().addScaledVector(vec(cos(facing(t)),0,sin(facing(t))),width*random(.086,.273)*random.sign())
      g.kind=M.frond
      g.data=[0,t,id,t*.912]
      g.oval(c,[r*.801,r,r*.731],[93,66,16],5,4)
    }
    const gold=epiphyte?[254,182,21]:[192,203,32],dry=[247,137,31]
    function branch(start,dir,reach,size,roll,first,last,stage,dried){
      const n=stage?9:18
      if(x===5.63)size*=stage?.436:1.479
      if(x===5.61)size*=1.297
      if(x===5.166)size*=.931
      if(exposed)size*=epiphyte?1.286:x===13.884?.979:x===13.66?1.551:.748
      const a=random(0,TAU),b=random(0,TAU)
      const s=vec(cos(roll),0,sin(roll))
      const side=vec(-sin(roll),0,cos(roll))
      const backbone=dir.clone().normalize()
      const points=Array.from({length:n+1},(_,j)=>{
        const t=j/n
        const p=start.clone().addScaledVector(backbone,t*reach)
        const u=(.131*sin(t*PI)+.031*t)*reach*(x===13.884?.638:1.)
        p.addScaledVector(s,u*(sin(a+4.22*t)+.39*sin(14.83*t+b)))
        p.addScaledVector(side,u*(.81*cos(b+4.93*t)+.37*cos(a+11.41*t)))
        p.y+=reach*(.206*t*t+.045*t*sin(12.4*t+b))
        return p
      })
      const tip=dried?dry:gold
      blade(points,size,t=>roll+sin(a+4.71*t),first,last,true,tip,dried?.993:.612)
      g.kind=M.frond
      g.hose(points,t=>max(.009,size*(.359-.199*t+.029*sin(t*31.+b))),
        t=>blend(pigment,tip,t*t),4,t=>[0,t,id,mix(first,last,t)])
      g.data=[0,1,id,last]
      let r=size*(stage?.633:.355)
      g.oval(points[n],[r,r*1.64,r],tip,5,4)
      if(stage===0){
        let hand=random.sign()
        for(let j=5;j<n-1;j+=4){
          const direct=backbone.clone().multiplyScalar(.697).addScaledVector(s,hand*random(.518,1.64)).addScaledVector(side,random(-.468,.611))
          const u=mix(first,last,j/n)
          branch(points[j],direct,random(.207,.496)*reach,size*random(.344,.517),roll+random(-.732,.512),u,min(1.,u+.042),1,dried||random()<.113)
          hand=-hand
        }
      }
    }
    if(tuft){
      const i0=Math.round(.943*rows)
      const origin=central[i0]
      const axis=central[rows].clone().sub(central[i0-3]).normalize()
      const s=vec(cos(yaw+angle),0,sin(yaw+angle))
      const normal=vec(-s.z,0,s.x)
      for(const hand of [-1,0,1]){
        const dir=axis.clone().multiplyScalar(.68)
        dir.y+=random(.09,.327)
        dir.addScaledVector(s,hand*random(.68,1.411)).addScaledVector(normal,random(-.437,.459))
        let reach=spread*random(.819,1.164)
        if(x===5.63){
          dir.set(...[[-.792,.419,.038],[-.227,.721,.308],[.659,.994,.307]][hand+1])
          reach=dir.length()
        }
        if(x===13.884){
          // Three unequal forks on the upright spear. The youngest
          // is still rolled over the tip. The oldest turns upstream.
          const forks=[[-.176,.59,-.191],[-.163,.737,.078],[-.204,1.201,.414]]
          dir.set(...forks[hand+1])
          reach=dir.length()*.927
        }
        if(x===13.66){
          dir.z-=1.412
          dir.y*=.736
          reach*=1.074
        }
        if(epiphyte){
          dir.set(...[[-1.098,.692,.157],[.156,.843,.039],[1.055,.973,.254]][hand+1])
          reach=dir.length()
        }
        branch(origin,dir,reach,width*random(.239,.395),yaw+angle+random(-.314,.351),.912*i0/rows,1,0,tuft===2&&hand===1)
      }
    }
    if(g.length>58600)flush()
  }

  // The tallest trio is just beyond the light tube. Each turns
  // toward a different plane, leaving an open channel by the foam.
  leaf(5.63,-2.61,[[5.021,7.3,-2.157],[3.981,9.325,-2.182],[4.16,10.161,-2.447],
    [4.258,11.12,-2.588],[4.107,12.077,-2.79],[3.774,13.105,-2.926]],.344,.048,-.095,1.131,.859,1,86)
  leaf(5.166,-2.307,[[5.325,7.363,-1.986],[5.221,9.367,-2.139],[5.774,10.541,-2.188],
    [5.401,11.8,-1.991],[5.121,12.843,-2.551],[5.07,13.767,-3.124]],.23,.13,-.168,1.081,.771,1,89)
  leaf(6.728,-2.22,[[6.796,7.802,-1.753],[6.693,9.82,-1.391],[6.987,11.342,-1.882],
    [7.796,13.343,-2.097],[8.22,13.8,-2.655]],.33,-.32,.872,1.13,.768,2,94)
  leaf(7.421,-3.2,[[7.827,8.128,-2.556],[7.855,10.265,-2.91],[7.549,12.101,-3.039],
    [8.355,13.942,-2.556]],.261,1.49,-.231,1.42,.487,1,98)
  leaf(8.231,-3.716,[[8.55,8.932,-2.056],[8.764,10.498,-1.733],[8.987,11.984,-1.407],
    [8.925,13.747,-1.063]],.193,2.028,-.65,.367,.428,2,93)
  leaf(10.11,-3.13,[[10.176,9.015,-2.159],[10.153,10.858,-2.033],[9.789,12.327,-1.722],
    [9.473,13.272,-1.631],[9.149,13.88,-1.024]],.388,1.534,.482,.519,.491,1,85)
  // Leaves over the low white pebbles.
  leaf(11.11,-3.739,[[10.487,9.333,-2.681],[10.126,11.308,-2.441],[9.741,12.319,-2.421],
    [9.566,13.838,-2.322],[9.164,14.779,-2.236]],.36,1.424,-.225,1.018,.549,1,89)
  leaf(11.39,-3.421,[[10.361,9.697,-3.261],[10.077,11.844,-3.126],[9.734,13.619,-2.785],
    [9.444,14.882,-2.755]],.31,1.159,.424,1.227,.714,2,78)
  leaf(11.413,-3.295,[[11.635,7.138,-3.168],[11.417,8.703,-2.892],[11.546,9.323,-2.418],[11.932,9.369,-2.319]],.153,1.061,-.732,.238,.397,1,66)
  leaf(11.893,-3.438,[[11.836,6.782,-4.239],[12.097,8.317,-4.454],[12.572,8.519,-4.739],[12.947,8.812,-5.073]],.206,1.443,-.579,.417,.403,1,60)
  leaf(11.381,-3.171,[[12.014,6.42,-4.562],[12.681,8.083,-4.986],[13.337,8.327,-5.411],[13.636,8.785,-5.739]],.283,2.184,-.481,.482,.367,1,63)
  // The two fans behind the sponge crowns.
  leaf(11.314,-4.13,[[11.205,8.011,-4.869],[9.978,10.783,-4.327],[8.752,13.169,-3.812],
    [8.391,13.886,-3.181],[8.122,14.267,-3.08],[8.322,14.97,-2.913],
    [8.231,15.217,-2.672]],.285,1.275,.601,.493,.665,1,116)
  leaf(5.61,-3.993,[[5.397,8.16,-3.924],[6.374,10.854,-3.296],[6.901,13.446,-3.124],
    [6.387,14.403,-3.077],[5.943,15.175,-3.825],[5.271,16.243,-4.319]],.383,.397,-.326,1.29,.776,1,121)
  leaf(5.89,-3.968,[[6.287,9.508,-3.873],[6.425,11.533,-2.932],[6.924,13.322,-2.143],
    [6.673,14.148,-3.124],[6.315,15.131,-3.83],[6.138,15.846,-4.179]],.211,-.52,1.14,1.031,.617,1,117)
  leaf(4.941,-3.899,[[4.577,7.662,-4.568],[4.814,9.354,-4.735],[4.566,11.474,-4.888],
    [5.132,12.581,-4.771],[5.381,13.503,-4.72]],.192,.2,.24,.661,.681,1,87)
  // Narrow clearances along the rear glass.
  leaf(1.458,-7.937,[[1.649,7.565,-8.855],[1.619,10.087,-9.142],[1.602,12.62,-8.808],
    [1.613,13.903,-8.841],[1.748,14.473,-8.972],[2.201,15.482,-8.924],
    [2.509,15.821,-9.032]],.178,.157,-.32,.568,.781,1,108)
  leaf(1.617,-6.424,[[1.805,8.358,-6.52],[1.852,10.264,-5.856],[1.944,11.035,-5.231],
    [1.547,12.318,-4.763],[1.58,13.245,-4.923],[1.67,13.897,-5.316]],.166,.433,-.578,.622,.573,1,93)
  leaf(1.324,-7.856,[[1.978,5.883,-8.959],[2.181,7.096,-9.114],[2.139,7.941,-9.328]],.249,.376,-.741,.935,.305)
  leaf(13.867,-7.31,[[13.235,6.74,-8.51],[12.861,8.868,-8.886],[12.767,11.31,-9.016],[13.254,13.321,-9.274],[13.693,14.536,-9.323]],.213,.116,.142,.339,.783,1,94)
  leaf(13.631,-8.181,[[13.812,5.932,-8.142],[13.796,7.778,-7.878],[13.704,8.112,-7.743],[13.889,8.481,-7.634]],.267,1.32,-.29,.41,.434,1,66)
  leaf(13.873,-6.461,[[13.397,5.673,-6.671],[13.598,7.543,-6.877],[13.373,8.71,-6.625],[13.684,9.183,-6.275]],.283,.941,.676,.42,.44,1,64)
  leaf(13.724,-6.722,[[13.713,5.832,-6.686],[14.07,7.75,-6.391],[14.122,8.378,-6.48]],.288,1.418,-.31,.472,.437,1,59)
  leaf(13.917,-6.297,[[14.138,5.482,-6.268],[14.07,7.078,-6.252],[13.71,8.3,-5.67]],.291,1.963,-.326,1.243,.385)
  leaf(13.761,-7.482,[[13.651,5.837,-7.694],[13.79,7.212,-7.354],[13.638,8.46,-7.73]],.393,1.772,-.341,1.41,.614,2)
  leaf(13.88,-7.537,[[13.787,5.51,-7.827],[14.05,6.439,-8.459],[13.92,7.835,-8.29]],.321,1.553,.78,1.038,.47)
  leaf(11.448,-3.174,[[11.494,6.654,-3.956],[10.771,10.173,-3.866],[9.046,12.479,-3.799],
    [9.013,13.298,-4.025],[9.074,14.308,-3.738]],.281,1.446,-.219,1.27,.683,1,99)
  leaf(13.151,-5.227,[[13.427,5.036,-6.399],[13.195,6.526,-5.479],[13.147,7.969,-4.775],
    [13.163,8.356,-4.117],[12.831,8.84,-3.861]],.187,1.274,.284,.212,.757,1,67)
  leaf(13.97,-6.313,[[13.681,5.383,-6.996],[13.878,7.52,-6.85],[13.731,8.361,-7.544],[14.058,8.812,-8.362]],.323,1.26,.692,.266,.496,1,64)
  leaf(13.67,-9.254,[[13.312,6.19,-9.117],[13.069,8.776,-9.281],[13.488,11.674,-9.291],[14.064,13.916,-9.267],[14.294,15.107,-9.322]],.239,.147,.031,.36,.768,1,106)
  // A short epiphyte roots on the top sponge. Its rolled tip forks just
  // below the reflection. The frame and the springs share this stalk.
  leaf(11.589,-8.976,[[11.657,15.094,-9.076],[11.764,15.356,-9.304],[11.879,15.887,-9.417],
    [11.927,16.23,-9.478],[11.986,16.432,-9.456],[11.889,16.635,-9.427]],.315,-.986,1.37,1.306,.661,1,32,true)
  // An older, bowed spear overarches the younger rosette at the
  // right. A few burnt tips catch the light where it meets the crest.
  leaf(13.519,-6.872,[[14.06,5.31,-6.275],[14.239,7.401,-5.596],[14.327,8.817,-4.83],
    [14.347,9.247,-4.227],[14.321,9.586,-3.603],[14.341,10.287,-2.831],
    [14.28,10.43,-2.097]],.309,1.139,.873,.284,.786,1,83)
  leaf(12.117,-3.81,[[12.005,4.554,-3.613],[12.537,5.531,-3.156],[13.557,7.493,-1.821],
    [14.618,9.022,-1.588],[14.502,10.164,-1.363],[14.348,11.127,-1.155],
    [13.958,11.976,-1.294]],.298,-.02,.268,.617,.676,2,70)
  leaf(13.66,-6.307,[[13.788,6.069,-6.191],[13.895,8.234,-6.202],[13.97,9.164,-6.012],
    [14.242,10.376,-6.044]],.207,1.242,.486,1.033,.791,2,66)
  leaf(10.756,-2.631,[[11.368,6.674,-2.288],[11.775,8.279,-1.852],[11.815,9.3,-1.425],
    [11.483,10.132,-1.385],[10.819,10.547,-.97],[10.34,10.681,-.58],
    [10.073,10.482,-.042],[9.87,10.011,.454]],.198,.921,-1.093,.115,.881,1,84)
  leaf(8.016,-3.443,[[7.246,8.544,-2.286],[7.689,10.549,-1.509],[8.05,12.427,-1.56],
    [8.402,13.378,-1.468]],.234,1.052,.17,.413,.586,1,93)
  leaf(8.466,-2.788,[[7.478,7.991,-2.157],[7.569,9.697,-1.443],[8.2,11.789,-1.624],
    [8.711,12.846,-2.038]],.253,1.054,-.497,.572,.269,2,91)
  leaf(8.362,-2.697,[[8.637,8.593,-1.366],[8.865,10.074,-1.124],[8.932,11.559,-.669],
    [8.763,12.923,-.341]],.118,1.737,-.503,.143,.453,2,83)
  leaf(9.742,-2.978,[[8.725,7.626,-3.614],[9.878,9.211,-3.051],[9.343,9.953,-2.875],
    [8.923,10.782,-2.745]],.272,1.431,-.248,.891,.49,1,71)
  if(shape().length)flush()
  // Older Windelov stems carry small plantlets and bare copper pinnae.
  // Set out the branch hierarchy in three dimensions. An attachment is
  // a knot on its parent, so bending never opens a gap at the junction.
  function rachis(x,z,knots,children,width=.116){
    const g=shape(),root=vec(x,terrain(x,z)-.117,z)
    const axis=[root,...knots.map(a=>vec(...a))]
    const samples=[],curve=new THREE.CatmullRomCurve3(axis)
    const id=stem(root,axis.at(-1),width,.987,curve.getPoints(46),samples)
    function limb(ps,r,weight,high,level,copper,offset){
      const points=new THREE.CatmullRomCurve3(ps).getPoints((ps.length-1)*8)
      const w=points.length-1,phase=random(0,TAU)
      const fresh=[181,193,27],dead=[212,112,21],old=[96,127,5]
      const bright=copper?dead:fresh
      const start=level?old:[93,127,6]
      g.kind=M.frond
      const tintAt=t=>blend(start,bright,smooth(level?.07:.371,1,t))
      g.hose(points,t=>max(.011,r*(level?.369:.41)*(.816+.235*sin(8.71*t+phase)-.408*t)),tintAt,7,t=>[0,t,id,mix(weight,high,t)])
      const tangent=vec(),side=vec(),normal=vec(),q=vec()
      g.kind=M.blade
      g.patch(6,w,(u,v,i,j)=>{
        if(!i){
          tangent.subVectors(points[min(j+1,w)],points[max(j-1,0)]).normalize()
          side.set(.17,.029,-.53)
          normal.crossVectors(tangent,side).normalize()
          if(normal.lengthSq()<.00001)normal.set(.13,.74,.04).normalize()
          side.crossVectors(normal,tangent).normalize()
          const tilt=offset+cos(phase+6.1*v)*1.06+.282*sin(phase*3.+13.89*v)
          side.applyAxisAngle(tangent,tilt)
          normal.crossVectors(tangent,side)
        }
        const f=2*u-1
        const curl=sin(phase+v*(level?13:36)+f*.74)
        const panel=smooth(level?.0:.183,level?.2:.473,v)*smooth(1.,.703,v)
        const dieBack=level===0&&x>11.22?1.-.586*smooth(.391,.629,v)+1.359*smooth(.498,.774,v):1.
        const size=r*dieBack*(.13+.898*panel)*(.861+.226*curl)
        q.copy(points[j]).addScaledVector(side,f*size).addScaledVector(normal,f*f*size*(.48*curl+.15))
        const bend=mix(weight,high,v)
        if(i===3&&j%3===0)sampleLobe(samples,q,bend,max(.046,size))
        g.point(q,tint(tintAt(v),.807+.314*f*f+.027*sin(27*v)),[f,v,id,bend])
      })
      const bud=min(.046,max(.017,r*.52))
      g.kind=M.frond
      g.data=[0,1,id,high]
      g.oval(points[w],[bud,bud*1.436,bud],bright,8,6)
      g.data=[0,0,0,0]
      return points
    }
    const main=limb(axis,width,0,1,0,false,.36)
    for(const [k,scale,brown,...line] of children){
      const first=main[k*8],t=k/(axis.length-1)
      const end=min(1,t+.193)
      const side=limb([first,...line.map(a=>vec(...a))],width*scale,t,end,1,brown,1.004)
      for(let j=6;j<side.length-3;j+=6){
        const p=side[j],angle=random(0,TAU),reach=random(.106,.427)
        const off=vec(cos(angle)*reach,random(-.12,.31),sin(angle)*reach)
        const delta=mix(t,end,j/(side.length-1))
        const tone=brown||random()<.22?[207,128,38]:[173,192,28]
        const b=p.clone().addScaledVector(off,.67);b.y+=.061
        const c=p.clone().add(off)
        g.kind=M.frond
        g.hose([p,b,c],[.014,.021,.009],tone,5,u=>[0,u,id,mix(delta,min(1,delta+.046),u)])
        g.data=[0,1,id,min(1,delta+.046)]
        g.oval(c,[.026,.039,.027],tone,7,4)
        g.data=[0,0,0,0]
      }
    }
    if(g.length>49300)flush()
  }
  rachis(11.343,-2.61,[[10.411,6.168,-2.921],[9.335,8.416,-2.352],[9.151,10.176,-2.638],
    [8.901,11.735,-2.245],[9.103,12.098,-2.296],[9.152,12.367,-2.6],
    [9.522,12.201,-3.08],[9.761,11.973,-3.61],[10.046,11.875,-3.896],
    [10.181,11.95,-3.976],[10.385,12.387,-4.258],[10.308,12.725,-4.589]],[
    [5,.508,false,[8.999,12.508,-1.858],[9.055,12.997,-1.893],[8.865,13.257,-2.078]],
    [5,.398,false,[9.314,11.691,-2.082],[9.146,11.615,-2.49],[9.11,11.873,-2.698]],
    [6,.467,true,[9.344,12.688,-2.75],[9.293,13.25,-2.75],[9.559,13.664,-3.051]],
    [7,.469,false,[9.671,12.527,-3.442],[9.987,12.711,-3.5],[10.115,13.099,-3.452]],
    [8,.388,false,[9.856,11.484,-3.307],[9.782,11.51,-2.968],[10.016,11.208,-3.106]],
    [9,.423,true,[10.234,11.722,-4.035],[10.364,11.594,-4.693],[10.499,11.715,-5.122],[10.615,11.884,-5.518],[10.674,12.556,-5.931]],
    [9,.381,true,[10.152,11.98,-4.205],[10.225,12.445,-4.483]],
    [10,.39,false,[9.897,12.376,-4.255],[9.828,12.779,-4.251]]
  ],.13)
  rachis(11.087,-1.632,[[11.227,6.561,-1.895],[10.589,8.452,-1.865],[9.244,10.04,-2.059],
    [8.943,10.714,-2.258],[8.316,11.709,-2.208],[8.32,12.39,-2.105],
    [8.62,13.186,-2.16],[8.513,13.534,-2.366],[8.165,14.306,-2.69],
    [8.275,14.802,-3.177],[8.039,15.851,-3.251]],[
    [4,.316,false,[8.183,11.098,-2.389],[7.521,12.142,-2.833],[7.438,12.583,-3.476]],
    [5,.421,false,[8.599,12.187,-2.791],[8.312,12.511,-3.317],[8.377,13.367,-3.531]],
    [6,.313,true,[7.555,13.016,-1.932],[7.358,13.444,-1.873],[6.99,13.662,-1.548]],
    [7,.321,false,[8.717,13.381,-1.759],[8.588,13.988,-1.356],[8.664,14.243,-1.133]],
    [8,.338,true,[7.965,13.836,-2.012],[7.343,13.76,-1.862],[7.193,13.887,-1.309]],
    [9,.413,false,[8.074,14.502,-3.424],[8.243,14.79,-3.683],[8.244,15.001,-4.002]],
    [10,.286,false,[8.171,15.184,-2.97],[7.749,15.491,-2.789],[7.829,15.931,-2.721]],
    [10,.298,true,[8.332,14.916,-3.749],[8.001,15.435,-4.073],[8.29,15.702,-4.512]]
  ],.183)
  // Long basal blades arch over the new growth at the short pane.
  // Their tips have yet to split. The upright leaves behind them
  // already carry plantlets.
  leaf(13.872,-5.892,[[14.222,4.439,-5.326],[14.411,5.628,-4.547],[14.664,6.749,-3.624],
    [14.733,7.476,-2.981],[14.748,7.861,-2.407],[14.724,8.047,-1.919],[14.843,8.309,-1.337]],.304,1.368,.193,.44,.916,0)
  leaf(13.794,-6.423,[[14.257,4.947,-5.654],[14.577,6.435,-5.11],[14.673,7.593,-4.119],
    [14.764,8.062,-3.346],[14.743,8.708,-2.349],[14.782,8.994,-1.854]],.192,1.571,-.083,.21,.868,0)
  leaf(13.884,-6.278,[[14.331,5.779,-6.268],[14.536,7.417,-5.419],[14.605,8.842,-5.488],
    [14.56,9.921,-5.114],[14.539,10.579,-5.39],[14.479,10.916,-5.564]],.313,1.56,.071,.979,.917,2,76)
  leaf(14.094,-6.714,[[14.321,5.241,-6.34],[14.641,7.37,-6.135],[14.629,8.683,-6.052],
    [14.448,9.356,-7.09],[14.423,10.373,-7.833]],.244,1.226,-.294,.131,.816,1,67)
  // A bent rachis in front of the biofilter. A rust-coloured fork
  // remains on the right while the smaller pinnae are still unfurling.
  rachis(6.497,-1.577,[[6.391,7.289,-1.075],[6.47,8.222,-1.044],[6.48,9.978,-1.448],
    [6.85,10.641,-1.459],[7.277,11.293,-1.912],[7.559,11.751,-1.903],
    [8.088,12.103,-2.198],[8.538,12.136,-2.334],[8.956,11.836,-2.537],
    [9.283,11.702,-2.768],[9.718,11.607,-2.977],[9.935,11.938,-3.235],
    [10.062,12.337,-3.392]],[
    [4,.329,false,[6.901,11.202,-2.042],[6.775,11.418,-2.437],[7.004,11.714,-2.375]],
    [4,.626,false,[7.297,11.138,-1.709],[7.431,11.597,-1.756],[7.543,12.35,-1.906],[7.366,12.775,-2.124],[7.443,13.45,-2.207]],
    [5,.423,false,[7.652,11.647,-2.252],[8.024,11.529,-2.285],[8.245,11.787,-2.532]],
    [6,.497,true,[7.926,12.332,-2.193],[8.432,12.516,-2.054],[8.565,12.442,-1.908]],
    [9,.623,false,[9.219,12.017,-2.35],[9.6,12.049,-2.498],[9.953,12.302,-2.538]],
    [10,.593,false,[9.195,11.317,-2.804],[9.474,11.099,-2.849],[9.727,11.043,-3.046]],
    [11,.514,true,[10.139,11.68,-2.908],[10.385,11.852,-3.079],[10.731,12.297,-2.96]]
  ],.144)
  if(shape().length)flush()
}
