import {vec,abs,max,min,mix,smooth,sqrt,cos,sat,foamR,filterZ,X,Z,TOP,pumps} from './core.js'
import {growAroundWeave} from './weave.js'
import {foamTop,holder,intakeY,intakes,intakeR} from './habitat.js'

// A blade growing into a vertical obstruction curls along the boundary.
// Use a smooth lower bound so the curvature stays continuous. Applying it
// to both the leaf and its contact spine also keeps the spring in reach.
function room(d,r,e=.18){
  const q=d-r
  if(q>=e)return d
  if(q<=-e)return r
  return r+.25*(q+e)*(q+e)/e
}
function pane(a,b){
  const q=abs(a)
  return q<b-.137?a:Math.sign(a)*(b-room(b-q,.012,.125))
}
export function rootOnSponge(root){
  return abs(root.y-foamTop)<.012&&root.z<filterZ&&root.x>pumps[1]
}
export function guideLeaf(p,root){
  let {x,y,z}=p
  // The fine fan behind the short-side shelf curves inwards. Its
  // leading edge leaves the pale tips of the shorter stalk exposed.
  if(x< -14.423&&z> -5.987&&z< -3.423&&y>8.393&&y<9.989&&root.z< -5.789){
    const outside=smooth(-5.987,-5.162,z)*smooth(-3.423,-4.297,z)
    const crease=smooth(8.393,8.863,y)*smooth(9.989,9.316,y)
    x=mix(x,room(x,-14.556,.127),outside*crease)
  }
  if(z<filterZ+2.65&&x>1.32&&x<13.82){
    const cx=x<7.55?pumps[0]:pumps[1],u=x-cx,v=z-filterZ
    const floor=smooth(3.317,4.296,y)
    const r=(1.036+(foamR-1.006)*floor)*smooth(foamTop+.416,foamTop,y)
    // Keep the epiphyte's basal ring flush with the top surface.
    // The other ferns grow around the outside of the discs.
    const attached=rootOnSponge(root)
    if(attached)y=max(y,foamTop)
    if(!attached&&abs(u)<r+.27&&abs(v)<r+.27&&u*u+v*v<(r+.224)**2){
      // Keep the same growth direction for the entire shoot. In
      // particular a leaf should not split at the axis of a column.
      const outer=root.x<2.78||root.x>12.33
      const behind=root.z< -7.72
      if(outer&&abs(v)<r){
        const hand=cx>7.55?1:-1
        const s=sqrt(max(0,r*r-v*v))
        if(hand*u<0)z=filterZ+(behind?-1:1)*room(abs(v),sqrt(max(0,r*r-u*u)))
        else x=cx+hand*room(hand*u,s)
      }else if(abs(u)<r){
        const hand=behind?-1:1
        z=filterZ+hand*room(hand*v,sqrt(max(0,r*r-u*u)))
      }
    }
    // The return tube and the horizontal joint at its foot.
    if(abs(x-7.55)<1.17&&abs(z-filterZ)<1.217){
      const radius=mix(.899,.783,smooth(4.79,5.196,y))
      const dx=x-7.55
      if(abs(dx)<radius)z=filterZ+room(z-filterZ,sqrt(radius*radius-dx*dx))
    }
    if(y<4.121&&y>2.08&&abs(z-filterZ)<1.117){
      const u=x-sat(x,intakes[0],intakes[1])
      const reach=abs(7.55-x)<1.144?.884:intakeR+.042
      const lim=reach**2-(y-intakeY)**2-u*u
      if(lim>0){
        const hand=root.z<filterZ?-1:1
        z=filterZ+hand*room(hand*(z-filterZ),sqrt(lim),.063)
      }
    }
  }
  // The outward side of the low bank turns in the current by the
  // front pane. Keep the tall fans in the lee of the rolled edge.
  if(x<-9.953&&z>6.924&&y>4.92&&root.x<-9.21&&root.y<6.11){
    const slope=smooth(4.92,6.788,y)*smooth(-9.953,-12.736,x)
    const side=smooth(6.924,10.488,z)
    z-=slope*side*(1.561+.096*cos(1.971*y+.38*x))
    x+=slope*side*.197
  }
  if(z>8.52&&x< -4.46&&y<6.319&&root.y>4.761){
    const lip=5.292+.204*smooth(-11.651,-13.61,x)
    z-=(1-smooth(lip-.173,lip+.653,y))*(z-8.52)*.614
  }
  // The exposed toe of the colony curves around the end of the
  // planter. The bare rolled rim widens down the slope. Keep the
  // contact spines, new growth and fine rhizoids together on that bank.
  // The Anubias crowns grow outward from the top of the adjacent
  // lava. They are free to arch over the lower edge of the moss.
  const crown=root.x>4.61&&root.z>6.065&&root.y>6.215
  if(!crown&&z>4.31&&x> -6.327&&x<6.851&&y>4.57&&root.y>4.416&&root.x> -6.841&&!(root.z>8.858&&root.x< -4.736)){
    const turn=smooth(-6.327,-3.87,x)*smooth(6.69,4.147,x)
    const side=smooth(-2.772,1.739,x)
    const bottom=smooth(9.04,6.671,y)
    const start=8.715-.143*smooth(11.013,8.642,y)-3.249*bottom*side
    z-=turn*max(0,z-start)*.799*smooth(4.57,5.021,y)
    if(root.x>4.041&&root.z<3.88&&root.z>2.19){
      z-=max(0,z-3.666)*.714*smooth(5.341,6.733,y)
    }
  }
  if(x< -5.111&&z>8.213&&root.y<6.111&&y>6.317){
    const fold=smooth(-5.111,-6.08,x)*smooth(6.317,8.024,y)
    const limit=(root.z>8.858&&root.x> -6.856?9.313:9.246)-.181*smooth(-6.213,-9.74,x)
    z-=max(0,z-limit)*fold*.896
  }
  if(x<holder.x+.22&&z>holder.far-.19&&y>holder.y-.23){
    const side=holder.x-sat((holder.near-z)/(holder.near-holder.far))*holder.taper
    const dx=side-x,dz=z-holder.far,dy=y-holder.y+.06
    if(dx>-.075&&dy>-.075&&dz>-.075&&z<holder.near+.066){
      if(dy<min(dx,dz))y=holder.y-.06-room(-dy,.023,.055)
      else if(dz<dx)z=holder.far-room(-dz,.023,.055)
      else x=side+room(-dx,.023,.055)
    }
  }
  if(x>9.32&&z>3.61&&y<8.61){
    growAroundWeave(p)
    x=p.x;y=p.y;z=p.z
  }
  p.x=pane(x,X)
  p.z=pane(z,Z)
  p.y=y>TOP-.124?TOP-room(TOP-y,.016,.108):y
  return p
}
const temp=vec()
export function trainLeaves(g,plants){
  for(let j=0,k=0;j<3*g.length;j+=3,k+=4){
    const x=g.xyz[j],y=g.xyz[j+1],z=g.xyz[j+2]
    if(abs(x)<14.84&&!(x< -14.423&&z> -5.987&&z< -3.423&&y>8.393&&y<9.989)&&abs(z)<9.84&&y<19.29&&(x<1.31||x>13.84||z> -4.61)
      &&(x> -11.92||z<5.93||y<12.13)&&(x> -9.953||z<6.924||y<4.92)&&(x> -4.46||z<8.52||y>6.319)&&(x<9.32||z<3.61||y>8.61)&&(x< -6.327||x>6.851||z<4.31||y<4.57)&&(x> -5.111||z<8.213||y<6.317))continue
    const s=plants[g.aux[k+2]]
    if(!s)continue
    guideLeaf(temp.set(x,y,z),s.base)
    temp.toArray(g.xyz,j)
  }
}
export function trainStem(s){
  const root=s.base
  s.base=guideLeaf(root.clone(),root)
  s.tip=guideLeaf(s.tip.clone(),root)
  s.axis.subVectors(s.tip,s.base)
  s.len=s.axis.length()
  if(s.spine)s.spine=s.spine.map(p=>guideLeaf(p.clone(),root))
  if(s.lobes)for(const node of s.lobes)guideLeaf(node,root)
}
