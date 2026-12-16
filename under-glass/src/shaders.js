import {alongRay} from './water-path.js'
import {TOP,cmPerUnit} from './core.js'
import {writeLeaf,writeHeader,readLeaf,readHeader} from './leaf-film.js'
import {followEyes,turnShell} from './shell-shadow.js'
import {receive} from './reflective.js'
// Scene lighting is linear. The film curve and display conversion run once,
// after atmospheric extinction, forward scattering and the lens pass.
export const common = /* glsl */`
precision highp sampler3D;
uniform sampler3D radiance;
uniform sampler2D grain,blocker,actors,lampDepth;
uniform mat4 sunVP,lampVP;
vec3 fromSun(vec3 p){
 return .5+.5*(sunVP*vec4(p,1.)).xyz;
}
float transmission(vec3 p){
 vec3 q=fromSun(p);
 float s=0.;
 vec2 delta=vec2(.00072,0.);
 for(int i=0;i<9;i++){
   float depth=texture2D(blocker,q.xy+delta).r;
   s+=smoothstep(-.0017,-.00022,depth-q.z);
   delta=mat2(-.79,.73,-.73,-.79)*delta;
 }
 return s/9.;
}
float actorShadow(vec3 p){
  vec3 uv=fromSun(p);
  float light=0.;
  vec2 d=vec2(.00081,0.);
  for(int i=0;i<7;i++){
    float sampleDepth=texture2D(actors,uv.xy+d).r;
    light+=smoothstep(-.002,-.0001,sampleDepth-uv.z);
    d=mat2(-.81,.74,-.74,-.81)*d;
  }
  return light/7.;
}
uniform vec3 eye, suit, lightPos, beam, subject;
uniform vec4 grip;
uniform float supportStem,interactive;
uniform float clockTime, daylight, lamp, pack, sideView;

float saturate(float a){return clamp(a,0.,1.);}
float wave(vec2 q){
  vec2 p=floor(q),w=fract(q);
  w=w*w*(3.-2.*w);
  #ifdef READ_LEAF
  return textureLod(grain,(p+w+.5)/512.,0.).r;
  #else
  return texture2D(grain,(p+w+.5)/512.).r;
  #endif
}
float fbm(vec2 p){
  return wave(p)*.53+wave(p*2.07)*.27+wave(p*4.26)*.14+wave(p*8.9)*.06;
}
vec3 cells(vec3 p,vec3 n){
  vec3 axes=abs(n);axes*=axes;
  return texture2D(grain,p.yz).rgb*axes.x+texture2D(grain,p.xz).rgb*axes.y+texture2D(grain,p.xy).rgb*axes.z;
}
float waterLight(vec3 p){
  vec2 uv=(p.xz-p.y*vec2(.31,.14))*.114;
  vec2 drift=clockTime*vec2(.011,-.008);
  uv+=.019*sin(uv.yx*6.4+clockTime*.48)+.015*cos(uv*4.3-clockTime*.61);
  vec2 c=texture2D(grain,uv+drift).ba;
  return .64*c.x+.19*c.y+.48*texture2D(grain,uv.yx*.74+drift*1.91).a;
}
uniform float fieldSize,stackDepth,indirect;
uniform sampler2D bedLight;
vec4 decodeTransport(vec4 t){
  return t*t*vec4(1.6,1.6,1.6,2.);
}
vec4 directionAt(vec3 uv,float slice){
  if(stackDepth>0.){
    vec2 border=.501/vec2(fieldSize,stackDepth);
    uv.yz=clamp(uv.yz,border,1.-border);
    uv.y=(uv.y+mod(slice,2.))*.5;
    uv.z=(uv.z+floor(slice*.5))/3.;
  } else uv.z=(uv.z+slice)/6.;
  return decodeTransport(texture(radiance,uv));
}
vec4 field(vec3 p,vec3 n){
  vec3 q=(p+vec3(15.,0.,10.))/vec3(30.,20.,20.);
  if(fieldSize<1.){
    vec4 v=texture(radiance,q);
    return vec4(v.rgb*v.rgb*indirect,.17+.55*v.a);
  }
  // Trilinear samples of three of the six preintegrated hemispheres.
  q=clamp(q,vec3(.501/fieldSize),vec3(1.-.501/fieldSize));
  vec3 axes=n*n;
  vec4 l=directionAt(q,n.x>=0.?0.:1.)*axes.x
        +directionAt(q,n.y>=0.?2.:3.)*axes.y
        +directionAt(q,n.z>=0.?4.:5.)*axes.z;
  l.rgb*=indirect;
  return l;
}
vec4 gi(vec3 p){
  vec3 q=(p+vec3(15.,0.,10.))/vec3(30.,20.,20.);
  if(fieldSize<1.)return texture(radiance,q);
  q.z=clamp(q.z,.501/fieldSize,1.-.501/fieldSize);
  return directionAt(q,2.);
}
vec3 skyLight(){return mix(vec3(.021,.063,.115),vec3(1.,.979,.926),daylight);}
vec3 flash(vec3 p){
  if(lamp<=0.)return vec3(0.);
  vec3 rel=p-lightPos;
  float d=length(rel),v=dot(beam,rel)/max(.001,d);
  if(v<.82||d<.057||d>18.)return vec3(0.);
  float cone=smoothstep(.82,.975,v);
  vec4 clip=lampVP*vec4(p,1.);
  vec3 q=.5+.5*clip.xyz/clip.w;
  float bias=.057*(.012+.0028*d)/(clip.w*clip.w);
  float a=smoothstep(-bias,-bias*.1,texture2D(lampDepth,q.xy).r-q.z);
  #ifndef FOG
    vec2 off=vec2(.00151,.00055);
    for(int i=0;i<4;i++){
      a+=smoothstep(-bias,-bias*.1,texture2D(lampDepth,q.xy+off).r-q.z);
      off=vec2(-off.y,off.x);
    }
    a*=.2;
  #endif
  return lamp*vec3(1.,.935,.775)*cone*7.8*a/(1.+d*d*.36);
}
vec3 skyReflection(vec3 r){
  vec3 env=mix(vec3(.093,.17,.09),vec3(.56,.61,.56),smoothstep(-.28,.51,r.y));
  vec3 bar=vec3(4.2,4.37,4.09)*smoothstep(.903,.976,r.y)
    *(.17+.83*smoothstep(.82,.97,cos(18.*r.z)));
  return env*env*.86+bar+vec3(.69,.76,.82)*smoothstep(.66,.97,r.y);
}
`
const mitre=/* glsl */`
float endCorrection(vec3 p){
 // Apparent width of the two return panes through the thick front
 // pane. Interpolate between the measured near and far glass mitres.
 float shiftX=0.;
 if(strength>.001){
   bool shortPane=lensIndex==1.||lensIndex==2.;
   float across=shortPane?p.z/10.:p.x/15.;
   if(lensIndex>1.5)across=-across;
   float axis=shortPane?p.x/15.:p.z/10.;
   float end=shortPane?cameraPosition.x:cameraPosition.z;
   float reach=.5-.5*axis*sign(end);
   vec2 shift=lensIndex==0.?vec2(-55.,-76.):lensIndex==1.?vec2(-6.,-60.)
      :lensIndex==2.?vec2(0.,11.):vec2(-17.,26.);
   float lateral=mix(shift.x,shift.y,.5+.5*across);
   shiftX=2.*lateral*clamp(reach,0.,1.)*min(1.,abs(across))*frameSize.z*strength/frameSize.x;
 }
 return shiftX;
}
`
export const foamSweep=/* glsl */`
uniform float padShoot;
vec3 sweepPorousSurfaces(vec3 origin,vec3 p,float key){
  // The epiphyte shares the top disc's material frame. Transfer the
  // displacement to the base, fading into free motion above the collar.
  if(key==padShoot&&origin.y<15.547){
    vec4 hit=sponges[17];
    vec3 v=origin-hit.xyz;
    vec3 pin=origin-dentAxis[17]*(hit.w*exp(-1.54*dot(v,v)));
    if(origin.y<=14.895)return pin;
    p=mix(pin,p,smoothstep(14.895,15.547,origin.y));
  }
  // The spring confines the tip. Constrain the intervening blade as
  // well, including the fine branches and camera-clearance deflection.
  // Invert the same dent that deforms each ring, then project in the
  // uncompressed tangent frame. Preserve motion along the surface.
  if(p.z< -4.96&&p.x>1.98&&p.x<13.12){
    float right=step(7.55,p.x);
    vec2 centre=vec2(mix(4.35,10.75,right),-7.27);
    vec2 ray=p.xz-centre;
    if(dot(ray,ray)<5.157&&p.y>2.29&&p.y<14.908){
      float row=clamp(floor((p.y-4.69)/1.183+.5),0.,8.);
      int slot=int(row+9.*right+.5);
      vec4 touch=sponges[slot];
      vec3 normal=dentAxis[slot];
      vec3 q=p;
      if(touch.w>.0001){
        for(int j=0;j<3;j++){
          vec3 v=q-touch.xyz;
          q=p+normal*touch.w*exp(-1.54*dot(v,v));
        }
      }
      float radius=.761+1.507*smoothstep(3.31,4.258,q.y);
      ray=q.xz-centre;
      float l=max(.00001,length(ray));
      float above=14.892-q.y;
      if(above>0.&&l<radius){
        if(origin.y>=14.87||above<radius-l)q.y=14.892;
        else q.xz+=ray*((radius-l)/l);
        vec3 v=q-touch.xyz;
        p=q-normal*touch.w*exp(-1.54*dot(v,v));
      }
    }
    vec2 tube=p.xz-vec2(7.55,-7.27);
    if(dot(tube,tube)<.788){
      float l=max(.001,length(tube));
      p.xz+=tube*max(0.,mix(.886,.761,smoothstep(4.8,5.2,p.y))/l-1.);
    }
    if(p.y<3.74&&p.y>2.26&&p.x>3.613&&p.x<11.482){
      vec3 joint=p-vec3(clamp(p.x,4.35,10.75),3.,-7.27);
      p+=joint*max(0.,.729/max(.001,length(joint))-1.);
    }
  }
  return p;
}
`
export const weaveSweep=/* glsl */`
uniform highp sampler3D weave;
vec3 sweepLattice(vec3 position,vec3 p){
  // Sweep the entire leaf displacement. Contact can happen halfway
  // through a step even when the moving tip has already cleared a rod.
  vec3 lo=min(position,p),hi=max(position,p);
  if(hi.x>9.41&&lo.y<8.48&&hi.z>3.686&&hi.y>2.27){
    vec3 motion=p-position;
    float travel=length(motion);
    vec3 pace=motion/max(1.e-7,travel);
    float free=0.;
    vec3 span=vec3(textureSize(weave,0));
    vec3 lower=vec3(9.32,2.26,3.617);
    for(int j=0;j<14;j++){
      vec3 st=((position+free*pace-lower)/.031+.5)/span;
      float gap=(texture(weave,st).r-.5)*.348;
      // A trilinear sample at a silhouette can over-estimate the
      // clearance. Leave an allowance for that and 8-bit filtering.
      float stride=max(0.,gap-.0036)*.72;
      free=min(free+stride,travel);
      if(free>=travel||stride<.0012)break;
    }
    p=position+pace*free;
  }
  return p;
}
`
export const vertex = /* glsl */`
attribute vec4 params;
#ifdef TIGHT_LEAF
uniform sampler2D marks;
vec4 leafWord(int key){
  return floor(255.*texelFetch(marks,ivec2(key&2047,key>>11),0)+.5);
}
#else
attribute vec4 pigment;
#endif
uniform float openTube;
#ifdef TIGHT_LEAF
attribute float shoot;
attribute vec4 coating;
#ifndef PASS_DEPTH
uniform sampler2D leafTable;
#endif
vec3 unfold(vec2 q){
  vec2 xy=(q-128.)/127.;
  float z=1.-abs(xy.x)-abs(xy.y);
  float t=max(0.,-z);
  return normalize(vec3(xy+mix(vec2(t),vec2(-t),step(vec2(0.),xy)),z));
}
#endif
#if defined(SOFTBOX) && !defined(PASS_DEPTH)
attribute vec4 bounce;
attribute vec2 visibility;
centroid varying vec2 surfaceResponse;
#endif
#ifdef SELECTED
  attribute vec3 selection;
  #ifdef FINE
    attribute vec3 simpleP,simpleN,simpleTint;
  #endif
#endif
#if defined(AGGREGATE) && !defined(PASS_DEPTH)
  centroid varying vec3 pore;
  uniform sampler2D stoneVisibility,stoneBounce;
  uniform float perVertex;
  uniform float bakeWeight;
  #ifndef SELECTED
    attribute vec3 grainIndex;
  #endif
  vec4 mineralResponse(sampler2D atlas,ivec2 base,int k){
    return texelFetch(atlas,base+ivec2(k,0),0);
  }
  vec4 mineralChart(sampler2D atlas,float index,vec4 fallback){
    if(index<.5||bakeWeight<.5)return fallback;
    int stone=int(index);
    ivec2 base=ivec2((stone&15)*80,stone>>4);
    #ifdef FINE
      ivec2 uv=ivec2(gl_VertexID%30,gl_VertexID/30);
      ivec2 cell=min(ivec2(9,6),uv/3);
      vec2 a=vec2(uv-3*cell)*(1./3.);
      int x=cell.x+cell.y*10;
      int y=(cell.x+1)%10+cell.y*10;
      vec4 b=mineralResponse(atlas,base,y);
      vec4 c=mineralResponse(atlas,base,x+10);
      return (a.x+a.y<=1.)?
        mineralResponse(atlas,base,x)*(1.-a.x-a.y)+b*a.x+c*a.y:
        mineralResponse(atlas,base,y+10)*(a.x+a.y-1.)+b*(1.-a.y)+c*(1.-a.x);
    #else
      return mineralResponse(atlas,base,gl_VertexID);
    #endif
  }
#endif
#if (defined(SOFTBOX) || defined(AGGREGATE)) && !defined(PASS_DEPTH)
  centroid varying vec4 incident;
#endif
uniform float clockTime,pack,lid;
uniform vec2 fingers;
uniform float lensIndex,strength;
uniform vec4 frameSize;
`+mitre+/* glsl */`
uniform vec4 sponges[18];
uniform vec3 dentAxis[18];
uniform sampler2D bends,sight;
#ifdef FLORA
`+foamSweep+weaveSweep+/* glsl */`
#endif
uniform vec3 eye;
uniform vec3 suit;
#if defined(PASS_DEPTH) && !defined(PASS_LAMP)
vec4 ink,uvs;
vec3 worldPos,N,P,rest;
#else
centroid varying vec4 ink,uvs;
centroid varying vec3 worldPos,N;
#ifdef FLORA
vec3 P;
#else
centroid varying vec3 P;
#endif
#if defined(SHRIMP) || defined(CREATURE)
vec3 rest;
#else
centroid varying vec3 rest;
#endif
#endif
#ifdef CARAPACE
varying float alongBody;
#endif
#ifdef SHRIMP
attribute vec4 pose;
uniform float flip,gait,scuttle;
uniform vec2 stalks;
uniform vec3 whiskers[54];
uniform vec3 toes[10],hinges[60],resting[30];
#endif
void main(){
  #ifdef PACKED_LEAF
  vec3 origin=position*(1./2048.)+vec3(0.,10.,0.);
  #else
  vec3 origin=position;
  #endif
  vec3 p=origin;
  #ifdef TIGHT_LEAF
  vec3 n=unfold(coating.xy);
  int sprig=int(shoot);
  vec4 spring=texelFetch(bends,ivec2(sprig&255,sprig>>8),0);
  int page=int(spring.w);
  vec4 pigment=leafWord(page+int(params.x));
  vec4 bytes=leafWord(page+int(params.y));
  vec2 leafUV=bytes.xz+256.*bytes.yw;
  #else
  vec3 n=normal;
  #endif
  float id=pigment.w;
  #ifdef TIGHT_LEAF
    float block=floor(id/32.);
    id-=block*32.;
  #endif
  ink=vec4(pigment.xyz/255.,id);
  uvs=params;
  #if defined(SOFTBOX) && !defined(FLORA)
  if(params.w>=1024.){
    uvs.xyz=(params.xyz-vec3(3456.,9216.,32768.))*vec3(1./3072.,1./8192.,1./24576.);
    uvs.w-=1024.;
    vec2 uv=normal.xy;
    float z=1.-abs(uv.x)-abs(uv.y);
    float t=max(0.,-z);
    n=normalize(vec3(uv+mix(vec2(t),vec2(-t),step(vec2(0.),uv)),z));
  }
  #endif
  #ifdef TIGHT_LEAF
    vec2 t=floor(leafUV*(1./64.));
    vec2 bits=leafUV-64.*t;
    float x=(bits.x+bits.y*64.-2048.)*(1./192.);
    uvs=vec4(x,t.x*(1./1023.),shoot,t.y*(1./1023.));
  #elif defined(PACKED_LEAF)
    uvs*=vec4(1./2048.,1./32767.,1.,1./32767.);
  #endif
  #if defined(SOFTBOX) && !defined(PASS_DEPTH)
    #ifdef TIGHT_LEAF
      if(block>.5){
        int code=int(coating.z+256.*coating.w+(block-1.)*65536.);
        ivec2 cell=ivec2((code&511)*2,code>>9);
        incident=texelFetch(leafTable,cell,0);
        surfaceResponse=texelFetch(leafTable,cell+ivec2(1,0),0).rg;
      }else{
        surfaceResponse=coating.zw*(1./255.);
        incident=bounce;
      }
    #else
      surfaceResponse=visibility;
      incident=bounce;
    #endif
  #endif
  #ifdef FINE
    p=mix(simpleP,p,selection.y);
    n=mix(simpleN,n,selection.y);
    ink.rgb=mix(simpleTint/255.,ink.rgb,selection.y);
  #endif
  #ifdef CREATURE
    if(id==26.)p.yz+=params.zw*lid;
    if(id==13.&&params.w<-.5){
      float s=params.x;
      float force=s<0.?fingers.x:fingers.y;
      if(params.w< -1.5){
        float a=-force*smoothstep(.03,.74,params.y)*.48;
        mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
        vec2 centre=vec2(-.316,-.061);
        p.yz=centre+r*(p.yz-centre);
        n.yz=r*n.yz;
      }else{
        // Apply the outer hinge before the knuckle so their centres
        // follow one another and the dry glove stays continuous.
        float d=-force*s;
        float a=d*smoothstep(.37,.69,params.y)*.684;
        float b=d*smoothstep(.055,.28,params.y)*.426;
        mat2 distal=mat2(cos(a),sin(a),-sin(a),cos(a));
        mat2 base=mat2(cos(b),sin(b),-sin(b),cos(b));
        vec2 pivot=vec2(.005*s,params.z);
        vec2 root=vec2(.009*s,-.348);
        p.xy=pivot+distal*(p.xy-pivot);
        p.xy=root+base*(p.xy-root);
        n.xy=base*distal*n.xy;
      }
    }
  #endif
  P=p;
  rest=(modelMatrix*vec4(origin,1.)).xyz;
  #ifdef USE_INSTANCING
    p=(instanceMatrix*vec4(p,1.)).xyz;
    p.xz=clamp(p.xz,vec2(-14.999,-9.999),vec2(14.999,9.999));
    p.y=max(.015,p.y);
    mat3 scaled=mat3(instanceMatrix);
    // The contact layer is compacted along gravity after rotations.
    n=normalize(transpose(inverse(scaled))*n);
    rest=p;
    ink.rgb*=instanceColor;
    // Mineral coordinates travel with a rolling chip.
    #ifdef SELECTED
      float stone=selection.x;
      #ifndef PASS_DEPTH
        float chart=selection.z;
      #endif
    #else
      float stone=float(gl_InstanceID);
      #ifndef PASS_DEPTH
        if(grainIndex.y>.5)stone=grainIndex.y-1.;
        float chart=grainIndex.x;
      #endif
    #endif
    #ifndef PASS_DEPTH
      pore.xy=mineralChart(stoneVisibility,chart,vec4(1.,.489,0.,0.)).rg;
      #ifdef SELECTED
        pore.z=0.;
      #else
        pore.z=grainIndex.z/4096.;
      #endif
      incident=perVertex>.001?mineralChart(stoneBounce,chart,vec4(-1.)):vec4(-1.);
    #endif
    uvs.xyz=fract((stone+.71)*vec3(.2360679,.7320508,.41421356));
    uvs.w=.3333*(length(scaled[0])+length(scaled[1])+length(scaled[2]));
  #endif
  if(id==5.){
    int disc=int(params.x*9.+params.w+.5);
    vec4 hit=sponges[disc];
    vec3 q=p-hit.xyz;
    vec3 outwards=dentAxis[disc];
    float press=hit.w*exp(-1.54*dot(q,q));
    p-=outwards*press;
    n=normalize(n-3.08*q*press*dot(n,outwards)/(1.+3.08*press*dot(q,outwards)));
  }
  #ifdef FLORA
    float w=uvs.w,key=floor(uvs.z+.5);
    vec2 pivot=(vec2(mod(key,256.),floor(key/256.))+.5)/vec2(256.,128.);
    #ifdef TIGHT_LEAF
    vec3 bent=spring.xyz;
    #else
    vec3 bent=texture2D(bends,pivot).xyz;
    #endif
    #ifndef PASS_DEPTH
    if(distance(cameraPosition,eye)<.001){
      vec4 move=texture2D(sight,pivot);
      p+=move.xyz*smoothstep(0.,.93,w*move.w);
    }
    #endif
    float flow=sin(1.28*clockTime+.73*p.x+.3*p.z+.34*p.y);
    vec3 wave=vec3(.053*flow,.017*cos(p.x+clockTime),.025*cos(.73*clockTime+p.z));
    float plume=exp(-.24*(p.x-7.55)*(p.x-7.55)-.37*(p.y-18.)*(p.y-18.));
    wave.z+=plume*(.32+.15*flow);
    p+=(bent+wave)*w;
    // Local contact takes precedence over flow. Keep the roots attached.
    vec3 d=p-suit;
    d.y-=clamp(d.y,-.52,.59);
    float dist=length(d);
    p+=d/max(.0001,dist)*max(0.,.57-dist)*smoothstep(.0,.19,w);
    p=sweepPorousSurfaces(origin,p,key);
    if(p.x< -12.132&&p.y>12.302&&p.z>6.106&&p.z<9.817){
      float plane=-12.144-.96*clamp((9.78-p.z)/3.64,0.,1.);
      if(p.x<plane){
        if(origin.y<=12.34)p.y=12.302;
        else if(origin.z<=6.14)p.z=6.106;
        else p.x=plane;
      }
    }
    p=sweepLattice(origin,p);
    p=clamp(p,vec3(-14.992,.014,-9.992),vec3(14.992,19.398,9.992));
    n=normalize(n+vec3(-bent.y,bent.x*.17,-bent.z*.11)*w);
  #endif
  #ifdef SHRIMP
    ${followEyes}
    if(pose.x>.5&&pose.x<1.5){
      float index=(-.092-pose.z)/.114;
      // Phase advances from the rear pair forward. The two lobes
      // fan out during the power stroke and fold on the return.
      float phase=gait*2.302+index*.977;
      float power=.5+.5*cos(phase);
      float effort=.092+.819*scuttle;
      float fold=(1.-smoothstep(.07,.61,power))*effort;
      float distal=smoothstep(.212,.887,pose.y);
      float theta=-.661*sin(phase)*effort+distal*fold*.391-.262*flip;
      vec2 q=p.xy-pose.zw;
      mat2 rotate=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
      p.xy=pose.zw+rotate*q;
      n.xy=rotate*n.xy;
      float spread=distal*(.077+.231*effort*power-.21*fold);
      p.z*=1.+spread;
      n.z/=1.+spread;
    }
    if(pose.x>1.5&&pose.x<2.5){
      if(pose.z<.5) {
        p.x+=.069*pose.y*sin(gait+pose.w);
        p.y+=.04*pose.y*cos(gait+pose.w);
      } else p+=toes[5+int(pose.z+.5)]*pose.y;
    }
    if(pose.x>2.5&&pose.x<3.5){
      float k=8.*pose.y;
      int i=int(pose.z)*9+min(7,int(k));
      p+=mix(whiskers[i],whiskers[i+1],k-min(7.,floor(k)));
    }
    if(pose.x>3.5&&pose.x<4.5){
      int joint=2*int(pose.z+.5)+(pose.w>3.14?1:0);
      float t=clamp(5.*pose.y,0.,5.);
      int j=min(4,int(t));
      int base=joint*6+j;
      p+=mix(hinges[base],hinges[base+1],t-float(j));
    }
    if(pose.x>5.5){
      int link=int(pose.w+.5);
      int id=int(pose.z+.5);
      int pivot=6*id+link,restBase=6*(id/2)+link;
      vec3 mirror=vec3(1.,1.,(id&1)==0?-1.:1.);
      vec3 a=resting[restBase]*mirror;
      vec3 span=resting[restBase+1]*mirror-a;
      vec3 bend=span+hinges[pivot+1]-hinges[pivot];
      vec3 f=normalize(span),g=normalize(bend);
      vec4 rotation=normalize(vec4(cross(f,g),max(.00001,1.+dot(f,g))));
      vec3 radial=p-a-span*pose.y;
      radial+=2.*cross(rotation.xyz,cross(rotation.xyz,radial)+rotation.w*radial);
      n+=2.*cross(rotation.xyz,cross(rotation.xyz,n)+rotation.w*n);
      p=a+hinges[pivot]+bend*pose.y+radial;
    }
    if(pose.x>4.5&&pose.x<5.5){
      float spread=pose.y*(.711*flip+.174*scuttle+.073*sin(1.23*gait));
      p.z*=1.+spread;
      p.y+=.019*pose.y*pose.y*scuttle*sin(gait*1.417);
    }
    float socket=(pose.x>.5&&pose.x<1.5)?pose.z:p.x;
    ${turnShell}
  #endif
  worldPos=(modelMatrix*vec4(p,1.)).xyz;
  #ifdef AFLOAT
    worldPos.y=min(19.419,worldPos.y);
  #endif
  N=normalize(mat3(modelMatrix)*n);
  #ifdef CARAPACE
    alongBody=dot(normalize(modelMatrix[0].xyz),normalize(cameraPosition-worldPos));
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
  #if defined(SOFTBOX) && !defined(FLORA) && !defined(PASS_DEPTH)
  if(id==32.&&openTube>.5)gl_Position=vec4(0.,0.,2.,1.);
  if(id==30.||(id==31.&&abs(p.x)>14.97&&abs(p.z)>9.97))
    gl_Position.x+=endCorrection(worldPos)*gl_Position.w;
  #endif
}
`
const probes=/* glsl */`
// Local, box-projected HDR environments. A tetrahedron within the
// enclosing probe cell gives continuous interpolation with four samples.
// The alpha channel stores the directly visible overhead/room lighting.
precision highp sampler2DArray;
uniform sampler2DArray environment;
uniform vec3 probePosition[12];
vec3 spherical(int index,vec3 hit,vec3 dir,float lod){
  vec3 q=normalize(mix(dir,normalize(hit-probePosition[index]),.79));
  vec2 xy=vec2(atan(q.z,q.x)*.15915494309,asin(clamp(q.y,-1.,1.))*.31830988618)+.5;
  vec4 s=textureLod(environment,vec3(xy,float(index)),lod);
  return s.rgb*s.rgb*4.+vec3(1.,.993,.932)*(16.*s.a*s.a);
}
vec3 localLight(vec3 p,vec3 r,float rough){
  vec3 b=vec3(15.,9.71,10.);
  vec3 dist=(b-sign(r)*(p-vec3(0.,9.71,0.)))/max(vec3(.0001),abs(r));
  vec3 hit=p+r*max(.11,min(min(dist.x,dist.y),dist.z));
  vec3 g=clamp((p-vec3(-10.,6.6,-5.))/vec3(10.,8.5,10.),vec3(0.),vec3(1.99999,.99999,.99999));
  int i=int(g.x);
  vec3 f=fract(g);
  ivec3 j=ivec3(1,3,6);
  if(f.y>f.x){f.xy=f.yx;j.xy=j.yx;}
  if(f.z>f.y){f.yz=f.zy;j.yz=j.zy;}
  if(f.y>f.x){f.xy=f.yx;j.xy=j.yx;}
  // The portable maps start at mip one of the original 512 x 256
  // probe. Keep the same angular blur for a given material roughness.
  float base=textureSize(environment,0).y==128?1.:0.;
  float mip=max(0.,min(7.35*rough-.47,6.)-base);
  return spherical(i,hit,r,mip)*(1.-f.x)
    +spherical(i+j.x,hit,r,mip)*(f.x-f.y)
    +spherical(i+j.x+j.y,hit,r,mip)*(f.y-f.z)
    +spherical(i+10,hit,r,mip)*f.z;
}
`
export const surface=common+receive+/* glsl */`
#ifdef READ_LEAF
vec4 ink,uvs,incident;
vec3 worldPos,N,rest;
vec2 surfaceResponse;
`+readHeader+/* glsl */`
#define LEAF_VALUE(saved, source) saved
#else
#define LEAF_VALUE(saved, source) source
centroid varying vec4 ink,uvs;
centroid varying vec3 worldPos,N;
#ifndef FLORA
centroid varying vec3 P;
#endif
#if !defined(CREATURE) && !defined(SHRIMP)
centroid varying vec3 rest;
#endif
#endif
#ifdef WRITE_LEAF
`+writeHeader+/* glsl */`
#endif
`+probes+/* glsl */`
uniform sampler2D shade;
uniform vec4 contactCentre;
uniform vec3 contactTips[10];
#if defined(SOFTBOX) || defined(AGGREGATE)
uniform float perVertex;
#ifndef READ_LEAF
centroid varying vec4 incident;
#endif
#endif
#ifdef AGGREGATE
centroid varying vec3 pore;
uniform float bakeWeight;
#endif
#ifdef SOFTBOX
uniform float bakeWeight;
#ifndef READ_LEAF
centroid varying vec2 surfaceResponse;
#endif
#endif
#ifdef CREATURE
uniform sampler2D portrait;
uniform float lid;
#endif
#if defined(CARAPACE)||defined(AIRLIFT)
uniform sampler2D sceneColor,sceneDepth;
uniform mat4 primaryVP;
uniform vec2 texel;
#endif
#ifdef CARAPACE
varying float alongBody;
#endif
#ifdef SHRIMP
uniform float animalSize,variation;
#else
const float animalSize=1.,variation=.5;
#endif
uniform sampler2D biotope,lobe,minerals;
// Atlas samples use mirrored periods and explicit derivatives. Mip levels
// must not jump to the entire atlas at a wrap or at a quadrant seam.
vec3 swatch(vec2 p,vec2 q){
  vec2 uv=1.-abs(mod(p,2.)-1.);
  vec2 h=q*.5+.012+.476*uv;
  return textureGrad(biotope,h,.476*dFdx(p),.476*dFdy(p)).rgb;
}
float luma(vec3 col){return dot(col,vec3(.216,.715,.069));}
vec3 grainMap(vec3 p, vec3 n,vec2 offset){
  vec3 w=pow(abs(n),vec3(4.));
  w/=max(.0001,w.x+w.y+w.z);
  return swatch(p.zy+vec2(.141,.467),offset)*w.x+swatch(p.xz+vec2(.832,.65),offset)*w.y+swatch(p.xy,offset)*w.z;
}
vec3 mineral(vec2 p,vec2 offset){
  vec2 xy=offset*.5+.014+.472*(1.-abs(mod(p,2.)-1.));
  return textureGrad(minerals,xy,.472*dFdx(p),.472*dFdy(p)).rgb;
}
vec3 quartz(vec3 p,vec3 n,vec2 tile){
  vec3 w=n*n;w*=w;
  w/=max(.00001,w.x+w.y+w.z);
  return mineral(p.yz+.57,tile)*w.x+mineral(p.zx+.17,tile)*w.y+mineral(p.xy,tile)*w.z;
}
// Very small, isolated reflective inclusions and trapped air. Integrate
// the area of grains narrower than a pixel to avoid distant flicker.
float flecks(vec2 coord,float density,float size){
  vec2 id=floor(coord);
  vec2 seed=texture2D(grain,(mod(id,512.)+.5)/512.).rg;
  float on=fract(seed.x*83.86+seed.y*17.82);
  vec2 diff=fract(coord)-(.15+seed*.7);
  float r=size*(.47+.84*fract(seed.y*41.21));
  float pixel=max(.015,length(fwidth(coord))*.57);
  float fade=1.-smoothstep(max(.0,r-pixel),r+pixel,length(diff));
  return step(1.-density,on)*fade*min(1.,r*r/(pixel*pixel+.0001));
}
// Open vessels in the torn ends of hardwood. Polar grain coordinates
// would pinch at the exposed medulla. Evaluate the irregular cell walls
// in the physical section instead, regardless of camera direction.
float heartwood(vec2 z){
  vec2 id=floor(z),q=fract(z);
  float first=8.,next=8.;
  for(int j=-1;j<2;j++)
    for(int i=-1;i<2;i++){
      vec2 off=vec2(float(i),float(j));
      vec2 seed=textureLod(grain,(mod(id+off,512.)+.5)/512.,.0).rg;
      vec2 d=q-off-.134-.722*fract(seed*19.448);
      float t=dot(d,d);
      next=min(next,max(first,t));
      first=min(first,t);
    }
  return (sqrt(next)-sqrt(first));
}
float dggx(float n2,float a2){
  float k=n2*(a2-1.)+1.;
  return a2/max(.00001,3.14159*k*k);
}
// The light is a strip, not a point. Smith masking with Schlick Fresnel,
// using the relative indices of refraction of the water and the finish.
vec3 glint(vec3 n,vec3 v,vec3 l,float roughness,vec3 f0){
  vec3 h=normalize(v+l);
  float nl=max(.0,dot(n,l)),nv=max(.0001,dot(n,v));
  float nh=max(0.,dot(n,h)),hv=max(0.,dot(h,v));
  float a=roughness*roughness;
  float a2=max(.0004,a*a);
  float visibility=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+.0001);
  vec3 f=mix(f0,vec3(1.),pow(1.-hv,5.));
  return f*dggx(nh*nh,a2)*visibility*nl;
}
vec3 perturb(vec3 n,vec3 p,float h){
  vec3 a=dFdx(p),b=dFdy(p),x=cross(b,n),y=cross(n,a);
  float area=dot(a,x);
  vec3 slope=sign(area)*(x*dFdx(h)+y*dFdy(h));
  return normalize(n-slope/max(abs(area)+.00000001,length(slope)*1.34));
}
// A shoot ID is a label, not a spatial texture coordinate. Only the
// lengthwise coordinate of the stipple has a texture footprint.
#if defined(FLORA) && defined(TIGHT_LEAF) && !defined(OPEN_SIGHT)
float stipple(vec2 q,vec2 footprint){
  vec2 p=floor(q),w=fract(q);
  w=w*w*(3.-2.*w);
  return textureLod(grain,(p+w+.5)/512.,.5*log2(max(1.,dot(footprint,footprint)))).r;
}

#define MOSS_SAMPLE(filtered, original) filtered
#else
#define MOSS_SAMPLE(filtered, original) original
#endif
void main(){
  #ifdef READ_LEAF
  `+readLeaf+/* glsl */`
  #endif
  #ifdef FINISH
  const float m=float(FINISH);
  #else
  float m=floor(ink.w+.5);
  #endif
  vec3 p=worldPos,v=normalize(cameraPosition-p);
  float coverage=1.;
  #ifdef OPEN_SIGHT
  // Smooth residual close-focus occlusions at the MSAA sample level.
  if(sideView<.5 && distance(cameraPosition,eye)<.002){
    vec3 line=subject-eye;
    float t=clamp(dot(p-eye,line)/max(.004,dot(line,line)),0.,1.);
    float d=length(p-eye-t*line);
    float w=.259+.274*t;
    coverage=smoothstep(w*.69,w*1.37,d);
    if(grip.w>0.){
      vec3 rel=(p-subject)/grip.w;
      float footprint=1.-smoothstep(.548,.921,length(rel));
      float behind=smoothstep(-.084,.119,dot(rel,normalize(line)));
      float lower=1.-smoothstep(-.211,-.113,dot(rel,grip.xyz));
      coverage=max(coverage,max(behind,footprint*lower));
      if(abs(uvs.z-supportStem)<.5)coverage=1.;
    }
    if(coverage<.001)discard;
  }
  #endif
  vec3 n=normalize(N);
  #ifndef READ_LEAF
  if(dot(n,v)<0.)n=-n;
  #endif
  vec3 lightDir=normalize(vec3(.31,1.,.14));
  vec3 reflected=reflect(-v,n);
  vec4 energy=field(p+n*.178+vec3(0.,.043,0.),n);
  vec2 q=vec2(p.x+.68*p.z,p.y-.57*p.z);
  vec3 albedo=ink.rgb;
  float spec=.045,sharp=35.,through=0.,opacity=1.;
  vec3 emit=vec3(0.);
  float micro=0.,tip=0.;
  #ifdef READ_LEAF
  tip=detail.x*.5;
  sharp=29.;through=.834;spec=.061;
  if(m==8.||m==24.){
    sharp=63.;through=m==8.?.564:.65;
    spec=m==8.?.154:.153;
  }else if(m==29.){
    sharp=107.;through=uvs.x<0.?.829:.798;
    spec=.161;
  }else if((m==9.||m==10.)&&uvs.x< -1.9){
    sharp=83.;through=.762;spec=.118;
  }else if(m==10.)spec=.066;
  #elif defined(FLORA)
    float u=abs(uvs.x),t=uvs.y;
    float variation=fbm(q*9.7);
    through=.55;
    if(m==8.||m==24.){
      vec3 chlorophyll=swatch(vec2(.5+.5*uvs.x,t),vec2(0,0));
      float cambium=wave(vec2(t*23.,u*1.97));
      float veinCourse=t*68.-u*8.17-u*u*5.72+.613*cambium+.539*sin(t*14.);
      float span=length(vec2(dFdx(veinCourse),dFdy(veinCourse)));
      float stroke=max(.013,fwidth(uvs.x));
      float central=exp(-57.*u/(1.+28.*stroke))/(1.+21.*stroke);
      float ribs=pow(.5+.5*cos(veinCourse),11./(1.+.653*span));
      float fan=(1.-smoothstep(.298,1.,u))*(1.-exp(-7.74*u));
      float veins=.652*central+.288*ribs*fan/(1.+.918*span);
      float lamina=3.46*veinCourse+1.018*sin(t*39.+uvs.x*6.)+2.71*cambium;
      veins+=.074*pow(.5+.5*cos(lamina),6.)*fan/(1.+2.6*span);
      float fine=wave(vec2(t*155.+u*6.,u*22.));
      float edge=smoothstep(.84,1.,u);
      float spots=smoothstep(.79,.96,variation+.128*fine)*(.39+edge);
      albedo*=vec3(.83,.9,.69)+variation*vec3(.27,.28,.25);
      albedo+=vec3(.121,.156,.039)*(veins+edge*.129);
      albedo=mix(albedo,vec3(.235,.125,.027),spots*.66);
      albedo*=mix(vec3(1.),chlorophyll*vec3(2.41,1.96,3.02)+vec3(.44,.01,.81),m==8.?.337:.292);
      micro=.0057*veins+.000274*fine+.000931*variation+.0036*chlorophyll.g;
      if(m==8.)micro*=.691;
      through=m==8.?.564:.65;
      spec=m==8.?.154:.153;sharp=63.;
      tip=edge*.17;
    }else if(m==29.){
      bool folded=uvs.x<0.;
      float span=folded?abs((uvs.x+1.086)/.92):0.;
      vec4 leaf=texture2D(lobe,folded?vec2(.248+.021*span,.786-.174*uvs.y):uvs.xy);
      float edge=folded?smoothstep(.63,.996,span):1.-smoothstep(.18,.98,leaf.a);
      vec3 tissue=mix(vec3(.691,.803,.29),leaf.rgb,smoothstep(.22,.82,leaf.a));
      albedo*=vec3(.218,.231,.51)+tissue*vec3(1.135,1.075,.772)+.092*variation;
      through=folded?.733:.798;sharp=107.;spec=.161;tip=.46*edge;
      if(folded){
        albedo*=vec3(1.056,.963,.221)+.021*edge;
        through=.829;
        tip=.164*edge;
      }
      micro=.011*luma(tissue)+.003*edge+.00069*variation;
    }else{
      albedo*=.9+.22*variation;
      through=.834;sharp=29.;spec=.061;
      if(m==10.){
        float shoot=.5+.5*cos(17.226*uvs.z);
        float region=fbm(p.xz*.96+.13*vec2(p.y));
        albedo*=.744+.149*variation+.125*uvs.y+.234*region+.109*shoot;
        micro=.00041*variation;
        spec=.066;
      }
      if((m==9.||m==10.)&&uvs.x< -1.9){
        float w=abs(uvs.x+3.);
        float seam=exp(-16.*w);
        float lip=smoothstep(.72,.98,w);
        float cells=wave(vec2(uvs.y*74.,w*6.)+.039*uvs.z);
        float sheen=sin(3.14159*uvs.y);
        albedo*=vec3(.724,.763,.409)*(.88+.317*cells+.123*sheen);
        albedo+=vec3(.073,.124,.016)*lip+vec3(.159,.137,.047)*seam;
        through=.762;tip=.151*lip;spec=.118;sharp=83.;
        micro=.0018*seam+.00046*cells+.00078*lip;
      }
    }
  #else
    vec2 local=vec2(P.x-.49*P.z,P.y+P.z*.732);
    #ifdef AGGREGATE
      float poreDepth=pore.z;
      vec3 sampleP=P*uvs.w+uvs.xyz*3.317;
      vec3 sampleN=normalize(P+vec3(.0001));
    #else
      vec3 sampleP=p;
      vec3 sampleN=n;
    #endif
    #if !defined(SHRIMP) && !defined(CREATURE)
    if(m<=2. || m==3. || m==4. || m==5.){
      vec3 grain1=cells(sampleP*.128,sampleN),grain2=cells(sampleP*.34,sampleN);
      float spots=fbm(q*10.);
      if(m<=2.){
        float pore=smoothstep(.64,.88,grain1.x+.21*grain2.r);
        float vein=smoothstep(.55,.58,spots)*(1.-smoothstep(.59,.68,spots));
        albedo*=.7+.47*spots+.19*grain2.r-.23*pore;
        albedo+=vec3(.056,.047,.021)*vein;
        micro=.004*grain2.g+.012*spots+.003*pore;
        sharp=73.;spec=m==2.?.128:.07;
        if(m==1.){
          #ifdef AGGREGATE
            vec3 dirt=quartz(sampleP*.427,sampleN,vec2(0,1));
          #else
            vec3 dirt=quartz(sampleP*1.94,sampleN,vec2(0,1));
          #endif
          float pore=luma(dirt);
          float sand=smoothstep(.68,.92,grain1.x+.24*grain2.x);
          albedo*=clamp(.488+2.516*pore,.341,1.49);
          albedo+=vec3(.064,.059,.047)*sand;
          micro=micro*.124+.009*pore+.00092*sand;
          #ifdef AGGREGATE
            float glisten=flecks(sampleP.xy*17.831+sampleP.zz*4.561,.112,.236);
            albedo+=vec3(.17,.152,.104)*glisten;
            #ifndef SELECTED
              // Compressed silt clings to the waterlogged clay. Each
              // granule keeps a few larger pores and sparse bright flecks.
              float crust=smoothstep(.548,.944,grain1.x+.339*grain2.r);
              float silt=smoothstep(.28,.57,pore)-smoothstep(.47,.89,pore);
              float pits=flecks((sampleP.xy+.62*sampleP.yz)*11.53,.574,.233);
              vec3 skin=ink.rgb*(.765+.213*spots-.324*crust+.139*grain2.y+.123*silt-.374*pits)+vec3(.27,.228,.148)*glisten;
              albedo=mix(albedo,skin,.652*sideView);
              micro=mix(micro,.00163*pore+.001*grain2.g-.0017*pits,sideView);
              // Iron oxide and pale sand occupy gaps in the upper
              // course of the black soil on the outcrop by the tower.
              // Overburden is a per-grain quantity, independent of view.
              float fan=smoothstep(2.8,5.69,p.x)*max(smoothstep(6.31,8.79,p.z),
                smoothstep(12.04,14.48,p.x)*smoothstep(-8.67,-1.31,p.z));
              float fleck=uvs.y+.11*(uvs.x-.5);
              float depth=poreDepth+.389*(uvs.z-.5);
              float coat=fan*(1.-smoothstep(.746,1.852,depth))*
                (.138+1.246*smoothstep(-.027,.211,poreDepth));
              float shelf=smoothstep(6.73,9.54,p.z);
              float shore=smoothstep(12.381,14.119,p.x);
              float edge=smoothstep(2.061,3.757,p.y);
              coat*=mix(.327,2.061,edge)*shelf+(1.-shelf)*mix(.971,2.538,smoothstep(1.512,2.981,p.y)*shore);
              coat*=.831+.392*uvs.x;
              float pale=smoothstep(.54,.917,fleck);
              vec3 ochre=mix(vec3(.406,.183,.056),vec3(.613,.478,.192),pale);
              vec3 sediment=vec3(.139,.153,.085)+ochre*(.451+1.423*uvs.x);
              albedo+=coat*sediment*(.497+.641*pore+.169*grain1.g-.143*pits);
            #endif
          #endif
          sharp=41.;spec=.022;
        }else{
          vec3 calcite=quartz(sampleP*.811,sampleN,vec2(1,1));
          vec3 matrix=vec3(1.061,1.084,1.12);
          albedo*=max(vec3(.0),mix(vec3(.967,.941,.914),calcite*matrix,.477));
          float rust=max(.0,calcite.r-calcite.b-.113);
          albedo-=rust*vec3(.283,.639,.74);
          #ifdef AGGREGATE
            float amber=uvs.y*uvs.z;
            albedo=mix(albedo,ink.rgb*vec3(1.131,1.013,.893),.517);
            float ochre=smoothstep(.621,.808,grain1.r+.164*grain2.y);
            albedo*=vec3(1.095,1.073,.991)-vec3(.132,.294,.41)*ochre*(.36+.552*amber);
            // Close calcite. The scale of the oxide inclusions follows
            // crystal growth, separate from the size of the clast.
            #ifdef SELECTED
              vec3 flakes=quartz(sampleP*1.287+calcite*.027,sampleN,vec2(1,1));
              float rustFilm=max(0.,flakes.x-flakes.z-.08);
              float facets=dot(flakes,vec3(.27,.566,.164));
              float plate=smoothstep(.444,.792,facets);
              vec3 shape=sampleP*1.63;
              float dust=flecks(vec2(shape.x+.61*shape.z,shape.y+.27*shape.z)*32.63,.41,.236);
              float blot=smoothstep(.437,.891,spots+grain2.r*.164);
              float quartzFace=clamp(.58*calcite.g+.67*facets,.13,1.);
              float markings=(.082+.593*rustFilm)*blot+(.253+.617*rustFilm)*dust;
              albedo*=vec3(.429,.453,.51)+vec3(.76,.648,.554)*quartzFace;
              albedo*=vec3(1.)-vec3(.51,.954,1.267)*min(.598,markings);
              float amberVein=smoothstep(.182,.377,calcite.r-calcite.b+.16*rustFilm);
              albedo=mix(albedo,ink.rgb*vec3(1.06,1.09,.996),.227);
              albedo*=mix(vec3(1.),vec3(.667,.33,.164),amberVein*(.25+.42*uvs.x));
              float moss=step(.831,uvs.y);
              albedo*=mix(vec3(.74,.769,.85),vec3(.38,.456,.391),moss*.86);
              albedo+=vec3(.037,.044,.052)*plate;
              micro=micro*.102+.00331*facets+.00117*calcite.g-.0016*rustFilm-.00034*markings;
              sharp=99.;spec=.218;
            #else
            // Iron oxides caught in pits in the wet calcite. These
            // clusters follow each stone, including when it rolls.
            vec2 section=sampleP.xy+vec2(.617,.383)*sampleP.z;
            vec3 planes=sampleN*sampleN;
            float islands=flecks(sampleP.xy*8.461,.512,.237)*planes.z
                         +flecks(sampleP.yz*8.461,.512,.237)*planes.x
                         +flecks(sampleP.zx*8.461,.512,.237)*planes.y;
            float rustPits=flecks(section*14.74,.233,.212);
            float clusters=smoothstep(.29,.767,spots+.14*grain1.r);
            float tail=(1.-smoothstep(.85,1.79,p.y))*(.183+.78*uvs.y);
            float oxide=clamp((islands+rustPits)*(.23+.774*clusters)*(.685+.896*tail),0.,1.);
            albedo*=vec3(1.)-oxide*vec3(.577,.716,.791);
            albedo*=1.-.287*tail*ochre;
            micro+=oxide*.005;
            // Some chips contain iron, particularly in the mixed
            // scoria apron, where the orange clasts grade into clay.
            float apron=smoothstep(2.836,4.798,p.x)*smoothstep(-3.94,3.67,p.z)*smoothstep(.63,1.633,p.y);
            float red=smoothstep(.346,.651,uvs.z)*apron;
            albedo*=mix(vec3(1.),vec3(.897,.529,.29),sideView*red);
            // A coarse mixture of chalky quartz and translucent feldspar.
            float milky=smoothstep(.633,.79,uvs.x)*apron;
            vec3 chalk=vec3(.833,.734,.616)*(.87+.104*calcite.r+.146*grain1.g);
            albedo=mix(albedo,chalk*(1.-oxide*.678),milky*.841*sideView);
            float stain=sideView*(1.-smoothstep(1.39,2.67,poreDepth))*apron;
            float top=smoothstep(3.161,3.86,p.y)*stain;
            albedo*=mix(vec3(1.),vec3(.786,.886,.867),top);
            vec3 dome=abs(sampleN);
            float facet=1./max(max(dome.x,dome.y),dome.z);
            float chip=smoothstep(.338,.539,uvs.y);
            micro+=uvs.w*stain*(.237+.286*chip)*(min(1.31,facet)-1.);
            albedo*=mix(vec3(1.),vec3(1.106,1.019,.842),stain);
            micro*=1.-.62*stain;
            spec+=.021;
            #endif
          #else
            float jade=smoothstep(.009,.068,ink.g-ink.r);
            vec3 jadeStone=ink.rgb*vec3(.838,.944,.684)*(.827+.201*spots+.133*grain1.r);
            float seam=uvs.y+.071*sin(uvs.x*4.12)+.027*grain2.r+.017*grain1.b;
            float line=smoothstep(-.256,-.138,seam)*(1.-smoothstep(-.064,.079,seam));
            float foil=fbm(vec2(uvs.x*43.281,uvs.y*11.42)+spots*.417);
            float flakes=smoothstep(.602,.737,foil);
            float drip=smoothstep(.094,.327,seam)*(1.-smoothstep(.32,.752,seam));
            jadeStone=jadeStone*vec3(.734,.78,.623)*(.81+.29*grain1.g+.173*spots);
            jadeStone+=vec3(.434,.349,.108)*line*(.512+.832*spots+.28*grain1.g);
            jadeStone+=vec3(.411,.341,.176)*flakes*(.33+.853*drip);
            jadeStone+=vec3(.199,.244,.187)*smoothstep(.31,.674,seam);
            float clay=pow(smoothstep(.57,.85,grain2.g+.039*spots),3.);
            vec3 chalk=mix(albedo,ink.rgb,.54);
            float freckles=fbm(sampleP.zy*32.84+.522*sampleP.xx);
            float loam=smoothstep(.789,.914,freckles+.093*grain1.y);
            chalk*=vec3(1.021,1.009,.984)-vec3(.169,.213,.313)*clay-vec3(.491,.692,.702)*loam;
            albedo=mix(chalk,jadeStone*vec3(.84,.87,.847),jade);
          #endif
          micro=.081*micro+.0017*luma(calcite)+.0011*rust;
          sharp=89.;spec=.121;through=.121;
        }
      }
      #ifndef AGGREGATE
      else if(m==3.){
        if(sideView<.5){
          // Project small torn fibres across the bark as well as along
          // the stem. Split ribs only occupy a sliver of the polar UV.
          vec2 strand=vec2(uvs.x,.71*p.y+.546*p.z+.038*uvs.y);
          vec2 meander=vec2(.052*sin(3.51*p.x-.61*p.y)+.061*wave(q*2.2),
               .013*sin(5.32*uvs.x+3.4*p.z)+.062*wave(q*1.6));
          vec3 splinters=swatch(strand*vec2(.297,.865)+meander,vec2(0,1));
          float pit=fbm(vec2(.52*uvs.x+11.7*p.z,3.37*p.y-.43*p.x)*3.19);
          float f=luma(splinters);
          float pulp=wave(strand*vec2(8.91,35.11)+.68*pit);
          float vein=smoothstep(.549,.884,pulp);
          float openPore=smoothstep(.093,.413,f+.086*pulp);
          vec3 cuticle=splinters*vec3(.78,.79,.851)*(.776+.448*pit);
          albedo=albedo*(.373+.93*pulp)*vec3(.94,.96,1.13)+vec3(.046,.023,.014)*vein;
          albedo=mix(albedo,cuticle,.842)*(.517+.501*openPore);
          albedo+=vec3(.066,.046,.019)*smoothstep(.641,.819,pit+.373*vein);
          micro=.00096*pulp+.00471*f+.00154*pit+.00061*grain2.g;
        }else{
          float ridges=fbm(vec2(q.x*3.,q.y*43.+sin(q.x*5.)+spots*2.6));
          vec2 warp=vec2(.062*wave(q*1.77),.022*sin(3.13*p.x)+.033*wave(q*2.));
          vec2 coordinate=mix(vec2(p.x*.26+p.z*.08,p.y*.48),vec2(uvs.x*.268,uvs.y*.635),uvs.w);
          vec3 wood=swatch(coordinate+warp,vec2(0,1));
          float pulp=fbm(vec2(uvs.x*2.7,uvs.y*23.+1.08*sin(uvs.x*2.81)+.59*sin(uvs.x*4.6+1.4)));
          float bark=fbm(vec2(uvs.x,uvs.y*3.91));
          float seam=smoothstep(.417,.712,pulp*.61+.512*ridges);
          albedo=mix(albedo*(.151+1.36*ridges+.13*grain1.g),wood*vec3(.997,1.173,1.233),.586);
          albedo*=.872+.43*(ridges-.5)+.67*(luma(wood)-.223)+.479*(pulp-.383)+.604*(bark-.51);
          float split=fbm(vec2(.91*uvs.x,6.11*uvs.y+.922*sin(uvs.x*1.68)));
          albedo*=.811+.415*smoothstep(.273,.609,split);
          albedo+=vec3(.091,.078,.055)*pow(seam,4.);
          albedo*=1.-.58*pow(saturate(1.-seam*2.),2.);
          float exposed=smoothstep(8.682,10.369,-p.x)*smoothstep(-4.39,-2.843,p.z);
          float section=smoothstep(.2,.837,-n.x)*exposed;
          float raised=smoothstep(.496,.901,uvs.z+saturate(.22*(p.y-12.)));
          float tear=pow(saturate(1.-abs(p.z+2.021+sin(p.y*2.67)*.27)*.83),2.);
          float fibre=fbm(vec2(uvs.x*1.71,uvs.y*14.94+1.37*sin(uvs.x*3.1)+1.97*pulp));
          float vein=pow(smoothstep(.418,.751,fibre),4.);
          albedo*=vec3(.972,.909,.891)*(.683+.337*smoothstep(.262,.749,fibre));
          albedo+=vec3(.18,.101,.066)*vein;
          float barkFlat=smoothstep(1.,4.114,-p.z);
          albedo*=1.+barkFlat*.129;
          albedo=mix(albedo,ink.rgb,.214*barkFlat);
          albedo*=1.-.239*exposed*(1.-raised);
          micro=(.029*luma(wood)+.011*pulp+.0059*ridges+.00139*grain1.r+.0084*fibre+.0031*vein)*(1.-.294*barkFlat);
          if(exposed>.001){
            vec2 plane=p.zy*vec2(7.56,5.91)+vec2(.671*sin(p.x*4.+p.y*4.),.13*p.x);
            vec2 shift=vec2(fbm(.367*plane),fbm(.476*plane+13.));
            float pocket=heartwood(plane+shift*2.67+.16*spots);
            float cavity=smoothstep(.032,.192,pocket);
            float face=smoothstep(9.941,11.91,p.y+fibre);
            float crust=max(section,smoothstep(.233,.632,-p.z)*(1.-smoothstep(-.375,.713,n.z))*.287)*max(.19,tear*1.167)*(.173+.827*face);
            vec3 rings=mix(vec3(.437,.264,.146),vec3(.067,.034,.021),cavity)*(.622+1.21*bark);
            albedo=mix(albedo,rings,saturate(crust));
            micro+=.0112*(.5-cavity)*crust;
            albedo+=vec3(.138,.065,.055)*raised*exposed*(.417+.583*vein);
            micro*=1.-.52*exposed;
          }
        }
        spec=.033;
      }else if(m==5.){
        vec2 axis=p.xz-vec2(mix(4.35,10.75,uvs.x),-7.27);
        // Use undistorted local distances on the cut faces. Keep texture
        // coordinates attached to the pores as the foam is compressed.
        vec2 foamUv=vec2(uvs.y*14.136,rest.y);
        float h=uvs.w>7.5?.556:.394;
        float level=4.69+uvs.w*1.183+(uvs.w>7.5?.161:0.);
        float rim=exp(-max(.0,level+h-rest.y)*6.83);
        float top=uvs.w>7.5?1.:0.;
        float cap=smoothstep(.52,.88,abs(n.y));
        vec2 grainUv=foamUv+.13*vec2(uvs.w,uvs.x);
        vec3 sampleA=swatch(grainUv*.402,vec2(1,1));
        vec3 sampleB=swatch(rest.xz*.486,vec2(1,1));
        vec3 pores=mix(sampleA,sampleB,cap);
        float hole=luma(pores);
        // The polar coordinates have zero vertical derivative on the
        // flat caps. Project even the microscopic inclusions onto the
        // corresponding cut face, in undeformed sponge coordinates.
        vec2 planeUv=rest.xz+vec2(uvs.x*2.,uvs.w*.371);
        float pin=mix(flecks(foamUv*13.71,.126,.113),flecks(planeUv*13.71,.15,.101),cap);
        float glimmer=mix(flecks(foamUv*8.72,.146,.108),flecks(planeUv*8.72,.092,.091),cap);
        float seed=mix(fbm(grainUv*vec2(2.35,3.7)),fbm(planeUv*2.83),cap);
        float web=smoothstep(.093,.251,hole);
        // Thin, broken ligaments catch the LED along the edges of a
        // pore. A second, stretched section breaks up the round cells.
        vec2 strand=vec2(grainUv.x+.264*grainUv.y,.86*grainUv.y-.119*grainUv.x);
        vec3 filaments=swatch(strand*vec2(.439,.719),vec2(1,1));
        float line=smoothstep(.149,.262,luma(filaments))*(1.-cap);
        float rimlight=exp(-7.97*max(0.,level+h-rest.y))*(1.-.87*cap);
        float hollow=1.-smoothstep(.016,.095,hole);
        float sheen=.51+.562*seed+.32*grain2.x;
        albedo=vec3(.039,.046,.041)*(.426+.614*seed)+pores*vec3(.307,.327,.272);
        albedo+=vec3(.046,.047,.041)*(rim*.801+.312*grain2.x-.18+.437*web);
        albedo*=1.-.22*hollow;
        albedo+=vec3(.049,.039,.03)*line;
        albedo+=vec3(.648,.609,.408)*pin*sheen;
        emit+=vec3(.0024,.0028,.0019)*smoothstep(.33,.516,seed)*sheen*skyLight();
        emit+=vec3(.0068,.0067,.0058)*(.246+.36*web+1.89*line)*sheen*(1.-cap*.66)*skyLight();
        emit+=vec3(.84,.791,.647)*(glimmer*.721+pin*.472)*(.133+1.03*smoothstep(4.12,14.5,p.y))*(.09+1.65*seed)*skyLight();
        emit+=vec3(.091,.07,.043)*rim*top*(.147+.831*seed)*(.24+4.8*hole)*skyLight();
        emit+=vec3(.342,.272,.142)*rimlight*(.35+12.4*glimmer)*(.514+1.493*line)*top*skyLight();
        micro=grain1.r*.0018+grain2.g*.0014+hole*.063+.004*web;
        spec=.017;
      }else{
        vec3 patina=quartz(sampleP*.624,sampleN,vec2(1,0));
        float wear=smoothstep(.41,.91,spots);
        float erosion=luma(patina);
        albedo=albedo*(.594+.084*grain1.r+.076*wear)+patina*.134;
        albedo*=vec3(.91,.985,1.032);
        micro=.0023*grain1.r+.032*erosion;
        spec=.034;
      }
      #endif
    }
    #if !defined(AGGREGATE)
    if(m==6.){
      micro=(p.z>3.32?.00199:.0012)*wave(local*94.);
      float f=fbm(local*17.);
      float scratches=fbm(vec2(p.x*.611+p.z*65.,p.y*161.));
      spec=.157;sharp=73.;
      albedo+=vec3(.034,.035,.032)*(.35*f+.39*scratches+.353*wave(local*329.));
      if(p.z>3.32){
        float grain=wave(local*170.);
        float chalk=smoothstep(.802,.937,.36*f+.64*grain);
        albedo*=.488+.476*f+.48*grain;
        albedo+=.063*vec3(1.,.95,.742)*chalk;
        spec=.253;
        sharp=46.;
      }
      if(p.z< -4.1){
        vec3 env=localLight(p,reflected,.498);
        float gleam=exp(-5.3*abs(reflected.y-.44))*.716;
        emit+=vec3(.034,.044,.043)*(.206+gleam+.27*f)*(.51+.53*env)*skyLight();
        if(p.y>4.1){
          albedo*=.628;
          emit*=.094;
          spec=.061;
        }else{
          if(sideView<.5){
            // At grazing distance the black return sees the sponge
            // above it rather than an unobstructed strip of white sky.
            float bead=wave(local*328.);
            float scuff=fbm(vec2(p.x*32.15+p.z*6.81,p.y*67.+p.z*44.83+1.32*f));
            float film=smoothstep(.632,.79,.113*f+.542*scuff+.414*bead);
            float gloss=exp(-11.*abs(reflected.y-.387-.069*f));
            float edge=exp(-42.*abs(abs(p.x-7.55)-1.039));
            albedo*=.47+.479*f+.116*scratches+.19*film;
            emit*=.221;
            emit+=skyLight()*((.0041+.028*gloss)*(.117+scuff+.729*edge)*vec3(.841,.907,.989)
              +vec3(.254,.229,.151)*film*(.017+.147*gloss));
            micro+=.00062*bead+.00026*scuff;
            spec=.094;
            sharp=76.;
          }else{
            // Worn black polymer around the lower elbow. The soft image
            // of the overhead strip runs around, then along, the bend.
            float x=abs(p.x-7.55);
            float cap=smoothstep(.278,.871,abs(n.x));
            float band=exp(-5.8*abs(reflected.y-.467-.159*f));
            float close=1.-smoothstep(.852,1.126,x);
            float polish=exp(-1.06*abs(x-1.63))+.316*(1.-close);
            float delta=abs(x-1.029);
            float join=exp(-22.*delta);
            float rim=exp(-53.*abs(delta-.019));
            float mark=exp(-96.*abs(x-2.151));
            float angle=abs(p.y-3.427);
            float seam=smoothstep(1.895,1.933,x)*(1.-smoothstep(1.955,1.994,x))
                     +smoothstep(2.104,2.149,x)*(1.-smoothstep(2.174,2.199,x))
                     +smoothstep(2.234,2.264,x)*(1.-smoothstep(2.293,2.318,x));
            float spot=exp(-.92*abs(x-1.387));
            float arc=exp(-6.94*angle)*(.117+1.04*spot);
            float joint=exp(-14.2*abs(delta-.022));
            float gloss=smoothstep(-.064,.437,n.y)*(1.-smoothstep(.536,.979,n.y));
            float wear=.114+.992*scratches+.58*f;
            float pearlescent=flecks(p.xy*17.,.115,.123);
            albedo*=.707-.556*join-.344*mark;
            spec=.224;
            sharp=54.;
            emit*=.38;
            emit+=skyLight()*wear*(1.-.716*seam)*(
               vec3(.018,.022,.025)*band*polish*(.97-.42*close)+
               vec3(.012,.014,.015)*cap*(.138+.226*band)+
               vec3(.137,.146,.148)*arc*gloss*(.613+.674*spot)+
               vec3(.869,.722,.354)*(.179*joint+.703*rim)*(.008+.917*arc*gloss)+
               vec3(.196,.186,.12)*pearlescent*(.143+.667*arc)*spot);
          }
        }
      }
    }
    #endif
    if(m==25.){
      // Irregular pits in volcanic rock, with a pale mineral lip.
      vec2 pores=vec2(fbm(q*11.3),fbm(q*28.4-63.));
      float strata=fbm(q*3.17+.53*pores.yx);
      float density=pores.x+.38*pores.y+.15*strata;
      float pits=1.-smoothstep(.57,.735,density);
      float rim=exp(-52.*abs(density-.726));
      float ash=wave(q*86.);
      micro=.063*pores.x-.047*pits+.012*ash+.01*rim;
      albedo*=.74+.46*strata+.31*ash-.68*pits+.21*rim;
      albedo+=vec3(.078,.085,.038)*smoothstep(.56,.68,strata);
      vec3 basalt=grainMap(sampleP*.93,sampleN,vec2(1,0));
      #ifdef AGGREGATE
        vec3 pumice=quartz(sampleP*.217,sampleN,vec2(0,0));
        vec3 mineralColor=albedo*vec3(1.884,2.876,3.613)*pumice;
        albedo=mix(.613*albedo+.387*ink.rgb,mineralColor,.439);
        albedo*=vec3(.973,1.104,.934);
        albedo+=vec3(.1,.061,.047)*smoothstep(.537,.671,luma(pumice));
        float pit=smoothstep(.191,.448,luma(pumice));
        albedo*=vec3(.996,1.063,1.144)*(.778+.369*pit);
        albedo+=vec3(.081,.068,.051)*smoothstep(.464,.633,luma(pumice));
        micro=micro*.069+.026*luma(pumice);
        #ifndef SELECTED
          // Air pockets intercepted by each broken surface with pale,
          // worn lips. Use the surface gradient at the facet scale.
          float foam=luma(quartz(sampleP*.219,sampleN,vec2(0,0)));
          float lip=smoothstep(.239,.53,foam);
          float shadow=1.-smoothstep(.214,.377,foam);
          vec3 umber=mix(ink.rgb*vec3(1.114,.959,.68),vec3(.611,.442,.246),.216+.29*uvs.y);
          vec3 terra=umber*(.746+.504*lip-.226*shadow)+vec3(.08,.068,.048)*lip;
          float clinker=smoothstep(.18,.37,uvs.y)*smoothstep(.167,.476,1.-uvs.y);
          float umbra=smoothstep(.422,.866,foam);
          terra*=mix(vec3(1.131,.781,.71),vec3(1.016,1.114,1.312),clinker);
          terra+=vec3(.164,.163,.103)*umbra;
          albedo=mix(albedo,terra,.896*sideView);
          micro=mix(micro,.0057*lip-.0054*shadow+.0048*foam,sideView);
        #endif
      #else
        vec3 pumice=quartz(sampleP*.72,sampleN,vec2(0,0));
        float hill=smoothstep(.22,.414,ink.r);
        albedo=mix(albedo,basalt*vec3(.814,1.05,1.152),.482)*(.68+.987*luma(pumice));
        albedo*=.53+.68*hill;
        albedo+=vec3(.127,.114,.081)*hill*hill;
        micro=micro*.177+.075*luma(basalt)+.049*luma(pumice);
        if(uvs.w>2.5){
          float clinker=luma(pumice);
          albedo=ink.rgb*(.698+.947*clinker)+vec3(.169,.115,.067)*smoothstep(.421,.68,clinker);
          albedo*=vec3(.967,.981,1.032)*(.982+.126*ash);
          albedo+=vec3(.108,.082,.05)*smoothstep(.447,.611,clinker+.117*ash);
          micro=.013*clinker+.0023*ash;
          spec=.139;
        }else if(uvs.w>1.5){
          albedo=mix(ink.rgb,vec3(.594,.441,.321),.134)*(.926+.138*ash);
          micro=.005*ash+.001*pits;
        }
      #endif
      spec=.034;
    }
    #endif
    #if defined(CREATURE)
    if(m==12.||m==13.){
      vec2 thread=vec2(local.x+local.y,local.x-local.y)*538.;
      vec2 footprint=fwidth(thread);
      float loom=1.-smoothstep(.79,3.7,max(footprint.x,footprint.y));
      float stitch=sin(thread.x)*cos(thread.y)*loom;
      float grit=wave(local*372.);
      float dye=fbm(local*61.+P.z*4.);
      float fabric=m==12.?1.:.25;
      albedo*=.923+.052*stitch+.037*grit+.106*dye;
      micro=fabric*(.00028*grit+.000211*stitch+.000637*dye);
      if(uvs.w>.5){
        // Double-stitched ripstop panels. Lapped seams are indexed
        // to the limb's local circumference and taper with the cuff.
        float mark=abs(uvs.y)-.628+.044*sin(27.*P.y);
        float dist=abs(mark)*uvs.z;
        float aa=clamp(.65*fwidth(mark)*uvs.z,.0006,.014);
        float piping=1.-smoothstep(.0033-aa,.0033+aa,dist);
        float web=1.-smoothstep(.00087,.00154+aa,abs(dist-.004));
        float crossbar=smoothstep(-.7,.25,sin(P.y*853.))*loom;
        albedo*=1.-.39*piping-.154*web;
        albedo+=vec3(.186,.153,.114)*web*(.39+.726*crossbar);
        micro+=.00076*web-.00073*piping;
      }
      sharp=m==12.?24.:82.;
      spec=m==12.?.063:.079;
    }
    #endif
    #if !defined(AGGREGATE) && !defined(SHRIMP)
    if(m==14.){
      spec=.65;sharp=138.;
      #ifdef CREATURE
        // Lacquered cylinders and turned metal retain a continuous
        // highlight. Integrate the grain over the pixel footprint as
        // it recedes, so sub-pixel scratches cannot flash like LEDs.
        float cone=length(fwidth(local));
        float grain=1.-smoothstep(.00082,.0049,cone);
        float enamel=step(.84,ink.r);
        float brushed=sin(1353.*P.y+1.06*wave(local*vec2(36.,98.)));
        float wear=fbm(local*56.);
        float stain=wave(local*290.);
        albedo*=.952+.075*wear+.048*grain*(stain-.436)+.026*(1.-enamel)*brushed*grain;
        micro=.00023*wear+grain*(.00007*stain+(1.-enamel)*.000033*brushed);
        // Pressure scale, band and inset etched plate turn with the tank.
        if(uvs.w>.5){
          vec2 q=vec2((P.x-uvs.x)*uvs.z,P.y);
          float aa=clamp(.594*length(fwidth(q)),.00045,.012);
          float edge=smoothstep(.03,.061,P.z-uvs.y);
          float plate=max(abs(q.x+.027)-.0183,abs(q.y-.318)-.051);
          float label=edge*(1.-smoothstep(-aa,aa,plate));
          float slot=abs(fract((q.y-.211)/.029)-.5)*.029;
          float scale=1.-smoothstep(.0012-aa,.0012+aa,slot);
          float wide=step(.5,fract((q.y-.211)/.058));
          scale*=1.-smoothstep(.0046+.004*wide-aa,.0046+.004*wide+aa,abs(q.x-.031));
          float ruler=scale+1.-smoothstep(.0012-aa,.0012+aa,abs(q.x-.04));
          float seal=1.-smoothstep(.005-aa,.005+aa,abs(P.y-.233));
          albedo=mix(albedo,vec3(.25,.291,.279),.92*label);
          float writing=(1.-smoothstep(-aa,aa,plate+.0059))*smoothstep(-.24,.41,sin(P.y*710.));
          albedo+=vec3(.58,.501,.439)*label*writing*(1.-smoothstep(.0025,.009,aa));
          albedo*=1.-.727*edge*min(1.,ruler)*smoothstep(.217,.245,q.y)*(1.-smoothstep(.372,.387,q.y));
          albedo=mix(albedo,vec3(.873,.302,.086),seal*.91);
        }
        spec=.266+.282*(1.-enamel);
        emit=localLight(p,reflected,.29)*ink.rgb*(.177-.062*enamel)*skyLight();
      #else
        micro=.00096*wave(local*340.);
        emit=localLight(p,reflected,.26)*ink.rgb*.38*skyLight();
      #endif
    }
    #endif
    #if defined(CREATURE) || defined(SHRIMP)
    if(m==15.||m==18.){
      float rim=pow(1.-saturate(dot(v,n)),2.);
      vec3 env=localLight(p,reflected,m==18.?.096:.137);
      emit=(env*(.097+rim*.56)+vec3(.001,.019,.032))*skyLight();
      if(m==18.){
        // Fine ommatidial grain under a smooth wet cornea. The two
        // glints are images of the bar lamp and a vertical glass edge.
        vec2 facet=vec2(P.x+.37*abs(P.z),P.y-.593*abs(P.z))*339.8;
        float cells=wave(facet);
        float lamp=pow(saturate(dot(reflected,lightDir)),29.);
        float pane=exp(-19.*abs(reflected.x+.417*reflected.z));
        albedo+=vec3(.084,.066,.024)*cells*(.4+.6*rim);
        emit*=.129+.062*cells;
        emit+=vec3(1.,.994,.937)*(lamp+.137*pane*rim)*skyLight();
      }
      else opacity=.23+.57*rim+.28*smoothstep(.5,.95,reflected.y);
      emit+=vec3(.81,.87,.84)*exp(-155.*abs(reflected.y-.71+.093*reflected.x))*(.29+.42*rim)*skyLight();
      spec=1.42;sharp=165.;
    }
    #ifdef CREATURE
      if(m==26.){
        vec3 skin=texture2D(portrait,uvs.xy).rgb;
        if(uvs.z<-.00001&&ink.r>.65){
          // Newly exposed lid has unlined skin, not a second set of
          // lashes pulled down over the iris. Sample adjacent cheek skin
          // with the same undertone and shade the crease at the root.
          float h=clamp((1.-ink.r)/.093,0.,1.);
          vec3 lidSkin=texture2D(portrait,vec2(uvs.x,.557-.059*h)).rgb;
          float fullness=sin(h*3.14159);
          lidSkin*=vec3(.891,.797,.759)*(.893+.223*fullness);
          lidSkin*=1.-.21*exp(-158.*(h-.108)*(h-.108));
          skin=mix(skin,lidSkin,smoothstep(.02,.242,lid)*smoothstep(.0,.0022,-uvs.z));
        }
        float shade=smoothstep(.12,.47,length(uvs.xy-.5));
        albedo=skin*ink.rgb*vec3(.98,.987,1.)*(1.-.44*shade);
        emit=albedo*albedo*(vec3(.09,.137,.162)+vec3(.48,.463,.46)*skyLight());
        spec=.054;sharp=28.;
      }
      if(m==27.){
        emit=vec3(4.1,4.,3.48)*lamp;
        albedo*=.58;
        spec=.87;sharp=152.;
      }
      if(m==28.){
        if(uvs.z>.5){
          // The wrist unit and depth readout use the same waterline and
          // physical scale. The digits are geometry on the curved cuff.
          float value=floor(max(0.,(${TOP}-suit.y)*${cmPerUnit}*10.)+.5);
          int digit=int(mod(floor(value/uvs.y),10.));
          int bars=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
                   digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
          bool on=(bars&int(uvs.x+.5))!=0;
          emit=on?albedo*albedo*1.42:vec3(0.,.005,.007);
          albedo*=on?.47:.031;
          spec=.015;
        }else{
          // Jet indicators show the current drive power.
          float activeBar=smoothstep(uvs.x-.081,uvs.x+.049,.173+.871*pack);
          emit=albedo*albedo*activeBar*(1.7+pack);
          albedo*=.21+.58*activeBar;
        }
      }
    #endif
    if(m==16.){
      emit=albedo*albedo*(1.5+pack*4.);
      #ifdef SHRIMP
        emit*=skyLight();
      #endif
    }
    #endif
    #ifdef SHRIMP
      if(m==33.){
        float x=uvs.y,y=uvs.x;
        float fibre=.5+.5*sin(37.7*y+5.4*sin(x*4.7)+14.*x+uvs.w);
        float striae=pow(fibre,4.)*(.54+.46*wave(local*164.));
        float mid=sin(3.14159265*x);
        albedo*=.893+.119*striae+.084*mid;
        spec=.042;through=.81;
        opacity=(uvs.z>.5?.214:.395)*(.598+.418*mid+.226*striae);
        micro=.00025*striae;
      }

    if(m>=17.&&m<=22.&&m!=18.){
      float mottling=fbm(local*29.1+variation*29.);
      float pigment=wave(local*211.1+variation*13.01);
      float side=abs(uvs.x);
      float line=smoothstep(.63,.94,cos(uvs.y*6.283185));
      float speck=smoothstep(.76,.97,pigment+.134*mottling);
      albedo*=.81+.245*mottling+.071*pigment;
      float sides=cos(uvs.y*6.2831853);
      float crown=smoothstep(.43,.94,sides);
      albedo.g*=.86+.17*variation;
      through=.67;
      spec=.365;sharp=104.;
      micro=mottling*.0011+.00038*pigment;
      if(m==17.||m==22.){
        float fresnel=pow(1.-saturate(dot(v,n)),2.);
        vec2 pigmentUV=vec2(P.x*.95, P.y-.528*P.z)+variation;
        float spotMask=wave(pigmentUV*vec2(28.1,47.7));
        // Thin cuticle follows the raised chromatophores and refracts the
        // light across each separate convex plate. Break up the catchlight
        // in the shell's own coordinates so it travels with the animal.
        float plateRipple=wave(pigmentUV*vec2(91.3,88.7));
        float growth=.5+.5*sin((P.x+.083*P.y+.008*spotMask)*309.);
        float fleck=flecks(pigmentUV*52.48,.37,.144);
        float grain=wave(126.3*pigmentUV+vec2(-.5,.27)*growth);
        micro=animalSize*(micro*.28+.00023*growth+.00062*plateRipple+.000296*grain+.00014*fleck);
        n=perturb(n,p,micro);
        micro=0.;
        reflected=reflect(-v,n);
        float edges=smoothstep(.903,.99,side);
        // Pigment is concentrated in the crown and in islands around
        // the gill shield. Leave the tips of the overlapping plates clear.
        float flakes=smoothstep(.39,.835,spotMask*.56+mottling*.69);
        float band=smoothstep(.925,.966,sides+(spotMask-.5)*.031+(mottling-.53)*.138+.018*growth);
        float belly=1.-smoothstep(-.82,.27,sides);
        float head=1.-smoothstep(.1,.177,length(vec2(P.x-.308,(P.y-.106)*2.62)));
        float joint=smoothstep(-.99,-.842,uvs.x)*(1.-smoothstep(-.927,-.763,uvs.x));
        float seam=exp(-43.*abs(1.-side));
        vec3 glaze=m==17.?vec3(.97,.837,.427):vec3(.698,.703,.546);
        albedo=mix(albedo,glaze,.61*belly+.318*edges);
        float sand=smoothstep(.48,.854,plateRipple*.42+grain*.32+mottling*.31);
        if(m==17.){
          // Pale stripe with broken borders over an irregular ochre base.
          float warm=.853+.124*spotMask+.116*variation+.068*sand;
          albedo.g*=warm;
          albedo=mix(albedo,vec3(.997,.909,.591),band*(.592+.29*flakes));
          albedo=mix(albedo,vec3(.503,.459,.171),head*(.13+.36*spotMask));
          albedo*=1.-.17*joint;
          albedo+=vec3(.111,.134,.17)*edges;
          albedo+=speck*vec3(.086,.074,.096)+vec3(.425,.367,.233)*fleck;
        }else{
          albedo+=vec3(.112,.127,.103)*band+vec3(.071,.089,.048)*edges;
          albedo+=speck*vec3(.21,.176,.096)+vec3(.447,.368,.167)*fleck;
        }
        albedo*=mix(.935,1.046,plateRipple);
        spec=.143+.149*plateRipple;
        albedo*=1.-.146*seam;
        opacity=m==17.?.256+.169*flakes+.124*crown+.142*band+.06*variation:.132+.086*spotMask+.062*crown;
        opacity*=1.-.538*belly;
        opacity+=.173*fresnel+.123*edges;
        emit=localLight(p,reflected,.191)*(.021+.115*fresnel)*skyLight();
        float ledImage=smoothstep(.921,1.,reflected.y);
        float sheen=mix(.061,.564,smoothstep(.25,.83,spotMask))+.697*fleck;
        emit+=vec3(.447,.464,.445)*ledImage*sheen*skyLight();
        emit+=vec3(.19,.194,.181)*edges*(.165+.492*fresnel)*skyLight();
        emit+=vec3(.114,.089,.027)*band*daylight;
      }else if(m==19.){
        float rim=pow(1.-saturate(dot(n,v)),2.);
        opacity=.321+.167*line+.125*rim;
        if(uvs.z==4.)opacity+=.132*(1.-uvs.y);
        albedo=mix(albedo,vec3(.938,.909,.7),.208+.25*rim);
        spec=.231;
        if(uvs.z==4.&&uvs.w>.5){
          // Each clear ring surrounds a narrow strip of muscle. The
          // stain and joint creases stay in that segment's rest frame.
          float up=abs(uvs.x),t=uvs.y;
          float shaft=1.-smoothstep(.21,.857,up);
          float end=exp(-abs(t-.881)/.049)+.461*exp(-abs(t-.114)/.063);
          float freckles=smoothstep(.689,.911,pigment+.11*mottling);
          float patina=.279+.24*shaft+.327*end;
          albedo*=mix(vec3(.672,.461,.219),vec3(.853,.763,.561),patina+.43*mottling);
          albedo+=vec3(.32,.27,.244)*up*up;
          albedo*=1.-.281*freckles-.219*end;
          opacity=.316+.17*line+.179*rim+.163*shaft+.129*freckles;
          spec=.437;
        }else if(uvs.z==6.){
          albedo*=vec3(.819,.778,.598);
          opacity=.432+.18*rim;
          spec=.529;
        }else if(uvs.z==7.){
          opacity=.138+.157*rim;
          albedo*=.827;
        }else if(uvs.z==1.){
          opacity=.17+.17*rim+.1*line;
          albedo*=vec3(.627,.484,.411);
          spec=.072;
        }
      }else if(m==20.){
        // Ribs taper toward a comb of fine setae on each blade.
        float rib=.5+.5*cos(uvs.x*(39.6+2.71*uvs.y)+.64*uvs.y);
        float veins=pow(rib,7.)*(.52+.48*pigment);
        opacity=(.186+.277*veins+.128*side)*(.97-.134*uvs.y);
        if(uvs.z==5.)opacity+=.121*pow(1.-uvs.y,2.);
        albedo=mix(albedo,vec3(.919,.902,.709),.182+.394*veins);
        if(uvs.z==1.){
          float mid=exp(-13.*abs(uvs.x-.04));
          float leaf=exp(-12.*abs(side-.974));
          float comb=cos(uvs.x*(17.1+7.27*uvs.y)+uvs.y*2.12+.628*uvs.w+mottling);
          float barb=pow(saturate(.5+.5*comb),5.)*(1.-leaf);
          opacity=(.243+.089*veins+.116*mid+.061*leaf+.082*barb)*(.793+.631*mottling-.197*uvs.y);
          albedo*=vec3(.936,.921,.784)*(.819+.301*mottling+.137*barb);
          spec=.126;
        }
      }else if(m==21.){
        albedo*=.824+.292*mottling;
        spec=.044;
      }
    }
    #endif
  #endif
  #ifndef READ_LEAF
  if(micro!=0.)n=perturb(n,p,micro);
  #endif
  #ifdef WRITE_LEAF
  `+writeLeaf+/* glsl */`
  #else
  float ndl=dot(n,lightDir),nv=saturate(dot(n,v));
  float r=pow(1.-nv,3.);
  reflected=reflect(-v,n);
  float shadowRay=transmission(p+n*.019);
  float actorExposure=actorShadow(p+n*.02);
  float sun=(.02+.98*shadowRay)*(.066+.934*actorExposure);
  float openness=1.,panel=sun;
  #ifdef SOFTBOX
    if(bakeWeight>.0){
      // Openness is normal-relative in crevices. The second moment
      // integrates a broad bank with transmission through thin leaves.
      openness=mix(1.,clamp(surfaceResponse.x,.0,1.),bakeWeight);
      panel=mix(sun,surfaceResponse.y*surfaceResponse.y,bakeWeight);
      float weight=bakeWeight*(m==8.||m==29.?.291:.217);
      sun=mix(sun,panel*(.79+.21*actorExposure),weight);
    }
  #endif
  #ifdef AGGREGATE
    openness=pore.x;
    panel=pore.y*pore.y;
  #endif
  float caustic=LEAF_VALUE(detail.y*1.31,waterLight(p));
  float key=2.04*sun*(.788+1.22*caustic);
  vec3 led=vec3(1.,.978,.883);
  float floorSurface=0.;
  #ifdef AGGREGATE
    if(fieldSize>.0 && m<=2. && p.y<7.8){
      vec4 bed=decodeTransport(texture2D(bedLight,.5+p.xz/vec2(30.,20.)));
      bed.rgb*=indirect;
      floorSurface=.44*smoothstep(-.46,.68,n.y);
      energy=mix(energy,bed,floorSurface);
    }
  #endif
  #if defined(SOFTBOX) || defined(AGGREGATE)
    // A solid in its original pose receives its own high-frequency,
    // path-integrated irradiance. Moving leaves and compressed foam fall
    // back continuously to the surrounding directional probe volume.
    if(perVertex>0. && incident.a>=0. && m!=11. && m<30.){
      vec4 surfaceLight=decodeTransport(incident);
      surfaceLight.rgb*=indirect;
      float w=LEAF_VALUE(perVertex*filmData.w,perVertex*(1.-smoothstep(.032,.464,length(p-rest))));
      #ifdef FLORA
        w*=.631;
      #else
        w*=.824;
      #endif
      energy=mix(energy,surfaceLight,w);
    }
  #endif
  vec3 base=pow(max(albedo,vec3(.0001)),vec3(2.18));
  vec3 diffuse=led*key*(max(ndl,0.)+through*max(0.,-ndl));
  vec3 sky=vec3(.965,.99,1.)*energy.a;
  vec3 fill=sky+1.37*energy.rgb;
  // A very broad studio fill from the four glass sides. It leaves the
  // cavity dark, catches vertical foliage and lights the soil cutaway.
  float paneDistance=min(15.-abs(p.x),10.-abs(p.z));
  float rimWindow=exp(-.83*max(.0,paneDistance));
  float edgeWeight=1.-n.y*n.y;
  vec3 room=vec3(.13,.149,.137)*(.4+.6*max(0.,n.y));
  room+=vec3(.361,.317,.269)*rimWindow*(.39+.61*edgeWeight);
  float backlit=through*(.09+.41*sun+.46*energy.a);
  #ifdef FLORA
    vec4 back=field(p-n*.23,-n);
    fill+=through*(back.rgb*1.31+vec3(1.,.976,.79)*back.a*.86);
    room+=vec3(.215,.284,.133)*through*(.53+.47*smoothstep(2.,13.,p.y));
    float newGrowth=smoothstep(5.3,16.7,p.y);
    if(m==10.||m==29.)room+=vec3(.14,.189,.075)*newGrowth;
    diffuse+=vec3(1.,.98,.49)*(tip*.31+r*.11)*sun;
    diffuse+=led*through*(.14+.31*sun+.12*newGrowth);
  #endif
  vec3 light=fill+diffuse+room;
  light+=vec3(.76,1.,.47)*backlit*.25;
  #ifdef FLORA
  if(m==9.){
    float lower=1.-smoothstep(12.,16.1,p.y);
    light*=mix(vec3(.383,.385,.416),vec3(.573,.62,.099),lower);
    float rear=1.-smoothstep(-9.,-5.,p.z);
    float petals=smoothstep(.33,.997,uvs.y);
    light*=.855+.131*petals+.091*sin(uvs.z*82.27);
    if(uvs.x>2.)light*=1.-.27*rear-.043*petals;
    light+=vec3(.089,.13,.008)*lower;
    light*=1.-.33*(1.-smoothstep(-9.8,-8.,p.z));
    if(uvs.x>2.)light*=mix(vec3(.907,.889,.51),vec3(.972,.869,1.03),1.-lower);
    if(uvs.x>4.5){
      light+=vec3(.298,.391,.024)*(.21+.57*max(.0,ndl));
      light*=1.24;
    }
    if(uvs.x>3.5&&uvs.x<5.5){
      light*=1.063+.176*petals;
      float tuft=smoothstep(5.52,7.3,-p.z)*smoothstep(6.44,7.58,-p.x)
          *(1.-smoothstep(10.,11.42,-p.x));
      light*=1.+.836*tuft;
      light+=vec3(.302,.321,.037)*tuft*(.66+.516*petals);
    }
    // The lower whorls are lit laterally. Their thin pinnae are
    // almost transparent against the short pane.
    float left=smoothstep(9.25,14.17,-p.x);
    float side=smoothstep(.47,.94,abs(v.x));
    float soft=left*side;
    light*=1.+soft*(.171+.401*lower);
    if(uvs.x>2.)light*=mix(vec3(1.),vec3(1.036,1.051,.153),soft*lower);
    else light+=vec3(.261,.213,.095)*lower*soft;
    if(uvs.x>6.93){
      float radiance=smoothstep(.246,.994,uvs.y);
      float young=smoothstep(10.86,15.61,p.y);
      float bloom=uvs.x>9.5?1.:0.;
      float stem=uvs.x<7.5?1.:0.;
      float sky=.237+.763*max(.0,dot(n,normalize(vec3(.57,.73,.63))));
      light+=vec3(.246,.218,.016)*young*(.67+.83*sky);
      light+=vec3(.198,.194,.023)*stem*(.47+.753*sky);
      light+=vec3(.541,.628,.468)*bloom*(.726+.89*sky);
      light*=1.+.196*bloom+.118*radiance;
      // The cylindrical stalk is considerably less translucent than its
      // leaves. The outer vascular bundle has a narrow, warm highlight.
      float wrap=dot(n,normalize(vec3(-.83,.53,-.26)));
      float key=dot(n,normalize(vec3(.42,.72,.44)));
      float slim=pow(saturate(.58+.42*max(key,wrap)),3.);
      float strip=pow(saturate(dot(n,normalize(vec3(-.625,.423,-.655)))),12.);
      float pole=pow(saturate(dot(n,normalize(vec3(-.59,.51,.628)))),9.);
      float rimLight=pow(saturate(1.-nv),3.);
      float top=smoothstep(13.47,16.77,p.y);
      vec3 opaque=vec3(.21,.176,.029)*(1.+.43*top)
            +vec3(.11,.137,.058)*(.76*strip+pole);
      opaque+=vec3(.64,.534,.087)*slim+.092*rimLight;
      light=mix(light*(.939+.118*radiance-.078*lower),light*opaque,stem);
      float waterColumn=1.-smoothstep(11.07,16.19,p.y);
      float transmitted=saturate(dot(n,vec3(.16,.883,.17)));
      light+=vec3(.167,.114,.001)*(1.-stem)*(.761+.162*waterColumn);
      // Transmission from the high, offset strip across the stem bed.
      // The outer leaves catch more light against the open water.
      float passing=pow(saturate(dot(v,normalize(vec3(-.685,.119,.644)))*.5+.5),2.);
      light*=1.+waterColumn*mix(.167,.313,transmitted)
        +mix(.266,-.214,young)*smoothstep(.577,.926,-v.z)
        +young*(1.-bloom)*(.253*soft+.173*passing);
      light*=1.+(.317-.216*soft)*stem;
      light*=1.-.128*top-.035*soft;
      // Sunlit strands have a green core and a much paler rim.
      // The thin flanks pick up the wide return from the near glass.
      float nearPane=smoothstep(7.05,12.36,-p.x)*smoothstep(.59,.948,-v.x);
      float facing=smoothstep(.53,.87,v.z)*smoothstep(7.558,10.535,-p.x);
      light*=1.+.437*nearPane*waterColumn-.347*top*facing*(1.-bloom);
      float wrapTip=smoothstep(.24,.94,key);
      float endSpray=top*(1.-smoothstep(5.57,9.122,-p.x))*smoothstep(.25,.829,v.z);
      light+=vec3(.492,.462,.065)*endSpray*(1.-stem);
      light*=mix(1.,.824+.553*wrapTip,young*(1.-stem));
      // The light is filtered by neighbouring blades before it
      // reaches the low outer rings of densely packed pinnae.
      float outerRing=nearPane*(1.-stem)*(1.-.884*top);
      light*=mix(vec3(1.),vec3(1.103,1.062,.62)*(.79+.664*wrapTip+.179*petals),outerRing);
      light+=vec3(.173,.139,.016)*outerRing*waterColumn*petals;
      light+=vec3(.489,.352,.065)*top*(1.-bloom)*nearPane*young*wrapTip;
      light.g*=1.+.121*(1.-bloom);
      light.b*=1.-.56*(1.-bloom);
      light+=vec3(.069,.123,.024)*top*(.21+.79*sky);
      // The short internodes on the shaded rear bank transmit the broad
      // reflection from the rear glass. Light is scattered along each
      // cylindrical strand and concentrated in the new growing tips.
      float bank=smoothstep(7.931,11.12,-p.x)*smoothstep(4.62,8.141,-p.z);
      float foot=smoothstep(6.81,8.549,p.y)*(1.-smoothstep(11.026,13.688,p.y));
      float lowerGlass=smoothstep(.511,.965,-v.z)*foot*bank;
      float whorl=smoothstep(.447,.984,uvs.w);
      float glint=smoothstep(.27,.932,n.y*.515+.493);
      float lit=.489+.333*whorl+.388*glint+.31*stem+.153*petals;
      light*=vec3(1.)+vec3(.568,.41,.264)*lowerGlass*lit;
      light+=vec3(.282,.237,.031)*lowerGlass*(.174+whorl*whorl)*(.29+.618*sky);
      float endWall=(1.-smoothstep(6.42,8.241,-p.z))*smoothstep(9.17,14.43,-p.x)*smoothstep(.48,.965,-v.x);
      light*=1.-endWall*.531*smoothstep(8.756,11.617,p.y)*(1.-smoothstep(14.097,17.21,p.y));
    }
    float curtain=smoothstep(6.699,8.965,-p.z)*smoothstep(8.42,11.159,-p.x);
    float height=smoothstep(5.984,9.067,p.y);
    float lowerBank=curtain*smoothstep(.56,.962,-v.z);
    if(uvs.w<2.8){
      float tipLight=smoothstep(.51,.937,uvs.w);
      float shoot=smoothstep(.526,.931,uvs.y);
      float cap=height*(1.-smoothstep(9.064,13.938,p.y));
      float near=smoothstep(8.127,9.462,-p.z)*(.532+.413*tipLight);
      light*=vec3(1.)+vec3(.655,.497,.282)*lowerBank*cap;
      light+=vec3(.504,.381,.071)*lowerBank*cap*(.263+.846*near+.516*shoot);
      light*=mix(vec3(1.),vec3(.707,.629,1.34),lowerBank*smoothstep(12.89,15.66,p.y));
      // Lateral return along the roots beneath the left-hand crowns.
      float lateral=smoothstep(.65,.925,-v.x)*smoothstep(12.157,14.582,-p.x)*(1.-smoothstep(7.92,10.927,p.y))*(.257+.743*smoothstep(4.12,7.738,-p.z));
      light+=vec3(.711,.486,.003)*lateral*(.438+.786*shoot);
      light*=1.+.108*lateral;
      // Near the water glass the backlit whorls have a dull green
      // lower surface. The pale growing tips transmit the strip above.
      float fray=lowerBank*(1.-smoothstep(11.913,14.543,p.y));
      float whorl=1.-smoothstep(7.22,7.7,uvs.x);
      float stem=step(6.86,uvs.x)*whorl;
      float newLeaves=smoothstep(8.264,8.947,uvs.x);
      float dull=smoothstep(6.921,9.317,-p.z);
      light*=1.-fray*(.161+.138*newLeaves);
      light+=vec3(.681,.703,.066)*stem*fray*(.365+.438*dull);
      float tip=fray*newLeaves*smoothstep(8.13,9.646,-p.z);
      light+=vec3(.136,.202,.13)*tip;
      light.b+=.272*tip;
      float node=exp(-.871*abs(p.y-8.02))*fray;
      light+=vec3(.449,.353,.037)*stem*node;
      float edgeLight=smoothstep(.67,.934,-v.z)*smoothstep(9.758,13.112,-p.x)*smoothstep(11.,13.839,p.y);
      light+=vec3(.145,.16,.261)*edgeLight*newLeaves;
      float copper=smoothstep(.51,.911,v.z)*smoothstep(10.285,13.759,-p.x)*smoothstep(12.11,14.82,p.y);
      light+=vec3(.251,.169,.093)*copper;
      light*=mix(vec3(1.),vec3(.873,.846,1.191),smoothstep(14.31,17.615,p.y)*smoothstep(.561,.939,v.z));
    }
  }
  if(m==10.){
    float highlight=smoothstep(.63,.963,uvs.y);
    float hue=LEAF_VALUE(extra.x,wave(vec2(.483*rest.x+.38*rest.y,.623*rest.z)));
    float deep=1.-smoothstep(4.75,7.19,p.y);
    light*=vec3(.349,.336,.019)*(.834+.284*hue)*(1.-.427*deep);
    light+=vec3(.086,.093,.004)*(1.-smoothstep(.221,.893,sun))*(.624+.376*hue);
    light+=vec3(.125,.112,.009)*(.36+.8*highlight)*smoothstep(10.97,14.54,p.y);
    float shelter=1.-smoothstep(1.29,2.84,length((p.xz-vec2(12.28,7.12))*vec2(1.05,.981)));
    light*=1.-.527*shelter;
    float drift=smoothstep(9.28,12.936,p.y);
    float flank=smoothstep(.69,.97,-v.x);
    light=mix(light,vec3(1.034,1.237,.042)*(.761+.239*highlight),.184*drift);
    light*=1.+.206*flank*drift;
    light+=vec3(.123,.112,.002)*flank*drift;
    light*=vec3(.959,.971,.39);
    light+=vec3(.094,.123,.001)*smoothstep(.601,.962,v.x)*smoothstep(5.217,8.21,p.y);
    float carpet=smoothstep(-.14,.57,v.z)*(1.-smoothstep(1.52,3.28,abs(p.x+3.226)))*smoothstep(1.15,2.67,-p.z)*(1.-smoothstep(3.9,5.6,-p.z));
    light+=vec3(.896,.851,.068)*carpet*(.55+.613*highlight);
    light*=1.+.593*carpet;
    float backlit=smoothstep(-.049,.819,v.z);
    float newLeaf=smoothstep(.412,1.926,p.x)*smoothstep(6.513,7.949,p.y)*(.041+.959*backlit);
    light*=1.-(.471+.277*hue)*smoothstep(7.73,8.791,p.z)*smoothstep(6.42,9.75,p.y)*(1.-.878*newLeaf);
    // The cut edge is exposed on two sides. The much darker growth
    // behind it keeps its directionally occluded response.
    float exposed=newLeaf*smoothstep(5.837,8.415,p.z);
    light+=vec3(.121,.217,.002)*exposed*(.312+.417*highlight+.67*hue);
    float leftMargin=smoothstep(4.29,6.838,-p.x)*smoothstep(9.347,12.437,p.y);
    light+=vec3(.389,.411,.082)*leftMargin*flank*(.83+.17*highlight);
    float bank=smoothstep(-7.87,-6.2,p.x)*(1.-smoothstep(-1.,1.2,p.x))*smoothstep(4.3,6.1,-p.z);
    light+=bank*vec3(.077,.107,.001)*(.566+.651*highlight);
    light*=1.+.11*bank;
    float lip=smoothstep(.422,2.73,p.x)*smoothstep(.89,3.056,p.z);
    float slope=smoothstep(6.741,10.032,p.y);
    float variegation=LEAF_VALUE(extra.y,wave(rest.xz*2.821+rest.y*1.114));
    float flyaway=wave(vec2(uvs.z*.77,.17));
    float nutrients=(.247+1.117*slope)*(.502+.621*variegation+.327*flyaway);
    light*=mix(vec3(1.),vec3(.924,.992,.903)*nutrients,lip);
    float woody=smoothstep(6.737,8.323,p.z)*smoothstep(1.32,2.643,p.x)*(1.-smoothstep(6.66,8.92,p.y));
    light+=vec3(.415,.213,.05)*woody*smoothstep(.43,.819,v.z)*(1.-smoothstep(3.692,4.617,p.x));
    float sprigs=smoothstep(4.181,5.646,p.y)*shelter;
    light+=vec3(.318,.348,.02)*sprigs*(.517+.617*highlight);
    if(uvs.x>-3.)light*=1.-shelter*(.223+.293*(1.-highlight));
    light+=vec3(.151,.198,.021)*shelter*highlight;
    light+=smoothstep(9.237,10.232,p.x)*smoothstep(3.477,4.863,p.z)*smoothstep(4.079,5.254,p.y)*vec3(.135,.194,.014);
    if(uvs.x<-3.)light+=vec3(1.071,1.162,.146)*smoothstep(4.496,6.137,p.y);
    float nursery=smoothstep(9.37,10.111,p.x)*smoothstep(4.289,5.181,p.z);
    light+=vec3(.417,.538,.028)*nursery*max(0.,2.*highlight-.893)*smoothstep(3.441,6.393,p.y);
    float shadedBed=smoothstep(5.317,6.693,-p.z)*(1.-smoothstep(8.577,9.3,-p.z))*(1.-smoothstep(.53,1.933,abs(p.x+6.15)));
    light+=vec3(.251,.383,.046)*shadedBed;
    if(uvs.x< -8.){
      float cuticle=.319+.534*uvs.y+.194*flyaway+.317*abs(uvs.x+8.5);
      light=.315*light+vec3(1.496,1.426,.243)*cuticle*(.842+.644*sun+.166*hue);
    }
    if(uvs.x>4.)light=mix(vec3(.453,.479,.12),vec3(1.131,1.289,.366),.568*highlight+.373*flyaway)*(.692+.539*sun+.276*hue);
    // The lower canopy inside the dark lattice receives little direct
    // overhead light. Its shoots show a warm transmitted rim at the tips.
    float fold=sideView*max(shelter,.676*nursery)*(1.-smoothstep(5.49,7.017,p.y));
    float spore=smoothstep(.84,.998,uvs.y)*smoothstep(4.785,5.62,p.y);
    light*=mix(vec3(1.),vec3(.347,.226,.431)*(1.+.55*highlight),fold);
    light+=vec3(.41,.37,.066)*spore*fold;
  }
  if(m==29.){
    // Side-lit cups are translucent, with a shadowed lobe on the far side.
    float window=smoothstep(11.73,14.85,-p.x);
    float shade=smoothstep(7.83,10.72,p.y);
    float slope=smoothstep(.024,.771,.5+.5*ndl);
    light*=vec3(1.014,.984,.312)*(.986+.178*slope-.287*shade);
    light+=vec3(.134,.192,.017)*(.639+window*1.21)*(1.-.58*shade);
    light*=.969-.037*window-.053*smoothstep(7.21,9.56,p.z);
    light+=vec3(.119,.111,.011)*(1.-shade);
    float rooted=smoothstep(3.84,7.05,-p.z);
    light*=1.-(.401+.088*(1.-shade))*rooted;
    light+=vec3(.139,.182,.013)*rooted*smoothstep(.67,.97,uvs.w);
    float front=smoothstep(3.94,7.833,p.z);
    float lean=smoothstep(6.787,9.732,p.y);
    float side=smoothstep(.548,.947,-v.x);
    float under=smoothstep(-10.44,-6.143,p.x)*front*(1.-smoothstep(-3.7,-.37,p.x));
    float contrast=mix(.667,1.174,smoothstep(.23,.9,ndl*.473+.51));
    float farSide=(1.-smoothstep(2.54,4.716,p.z))*window*(1.-smoothstep(6.71,9.816,-p.z));
    float top=1.-smoothstep(8.39,10.31,p.y);
    float sunPatch=.864+.227*cos(.77*p.y+.817*p.z-.649*p.x)+.111*sin(p.x*1.317+p.z*.739);
    light*=1.-under*(.768-.167*lean)-.326*farSide;
    light*=mix(vec3(1.),vec3(.92,.939,.328)*contrast*sunPatch,max(front,window));
    light*=1.+side*(.12+.28*top)*window;
    float ravine=smoothstep(11.66,14.229,-p.x)*(1.-smoothstep(1.44,3.44,abs(p.z+.737)));
    light*=1.-.404*ravine*(1.-smoothstep(3.972,5.477,p.y));
    if(uvs.x<0.){
      light*=vec3(.974,.946,.417)*(.586+.691*smoothstep(.28,.78,.5+.5*ndl));
      float centre=1.-smoothstep(1.42,3.61,length((p.yz-vec2(8.125,5.475))*vec2(.762,1.09)));
      light*=1.+window*(.46*centre-.12*shade);
      light*=1.-under*.165;
      light+=vec3(.034,.062,.002)*(.43+.566*abs(uvs.x+1.086));
    }
  }
  // Diffuse bounce off the back of the cave and the wet white grains.
  if(m==29.){
    float window=smoothstep(-.008,.62,v.z)*(1.-smoothstep(1.41,2.99,abs(p.x+3.287)))
      *smoothstep(1.09,2.024,-p.z)*(1.-smoothstep(3.147,4.068,-p.z));
    light*=1.+.317*window;
    light+=vec3(.282,.315,.008)*window*(.733+.368*sun);
    float floorPatch=smoothstep(6.319,8.916,-p.z)*(1.-smoothstep(4.01,5.132,-p.x))*(1.-smoothstep(-1.43,-.11,p.x));
    light*=1.+.637*floorPatch;
    light+=vec3(.261,.393,.02)*floorPatch;
  }
  if(m==24.){
    float underside=1.-smoothstep(-.4,.97,ndl);
    float ribs=LEAF_VALUE(extra.x,wave(vec2(uvs.y*51.73+.68*abs(uvs.x),rest.x*2.7)));
    float cells=LEAF_VALUE(extra.y,fbm(vec2((rest.x-rest.z)*2.9,rest.y*3.651)));
    float slope=smoothstep(6.711,12.71,p.y);
    float glow=(.473+.674*cells+.381*ribs)*(1.+.198*underside)*(.924+.169*slope);
    light*=vec3(.477,.539,.154)*glow;
    light+=vec3(.059,.167,.009)*cells*(.71+.541*slope);
  }
  if(m==8.){
    float understory=1.-smoothstep(.28,.935,sun*.55+panel*.45);
    light*=vec3(.319,.382,.083)*(.91-.52*understory);
    light+=vec3(.058,.121,.007)*(.23+.77*through)*smoothstep(4.17,7.108,p.y);
    light*=vec3(.817,.923,.62)*(.67+.427*smoothstep(5.46,8.981,p.y));
    float bank=smoothstep(5.1,7.33,-p.z)*(1.-smoothstep(1.,4.,p.x));
    light+=vec3(.455,.656,.168)*bank*(.34+saturate(n.y));
    light*=1.+1.323*bank;
    float forwardBed=smoothstep(3.487,5.291,p.z)*smoothstep(2.322,3.221,p.x)*(1.-smoothstep(5.62,6.711,p.x));
    float isle=smoothstep(11.119,12.668,p.x)*smoothstep(.486,1.422,p.z)*(1.-smoothstep(3.126,5.17,p.z));
    float pool=smoothstep(8.17,9.311,p.y)*(1.-smoothstep(6.663,7.68,p.x));
    light*=1.+.314*forwardBed+.325*pool;
    light+=vec3(.684,.812,.166)*(.446+.814*saturate(n.y))*(forwardBed+.41*isle+.336*pool);
    float rosette=smoothstep(7.3,10.28,p.x)*(1.-smoothstep(3.4,5.34,-p.z));
    float flank=smoothstep(2.1,5.991,p.x)*(1.-smoothstep(3.71,5.12,-p.z));
    float crown=smoothstep(5.992,7.636,p.y);
    light*=1.-.387*rosette*(1.-crown);
    light+=vec3(.263,.344,.026)*flank*(.26+.424*saturate(n.y))*(.23+.523*crown);
    float outflow=smoothstep(11.361,13.221,p.x)*smoothstep(7.511,9.033,-p.z);
    float window=outflow*(.385+.72*smoothstep(3.413,6.887,p.y));
    light+=vec3(1.137,1.29,.356)*window*(.391+saturate(n.y));
    light*=1.+.427*window;
    light*=1.-.336*window*(1.-smoothstep(4.11,5.46,p.y));
  }
  #endif
  #if !defined(AGGREGATE) && !defined(FLORA) && !defined(SHRIMP) && !defined(CREATURE)
  if(m==3.){
    light+=vec3(.948,.884,.921)*(.081+1.82*saturate(n.y));
    light*=vec3(.896,.93,1.117)*(.541+.68*smoothstep(-.54,.284,n.y));
    light*=.428+.655*smoothstep(6.79,9.577,p.y);
    light*=vec3(.983,1.049,1.075);
    // The exposed upper grain catches narrow bands of light. Sheltered
    // wood below the fork receives the much dimmer green sky through
    // the canopy. The height is relative to each cross section.
    float split=mix(1.,.316+.745*smoothstep(-.391,.736,uvs.z),uvs.w);
    float low=.373+.648*smoothstep(7.39,9.27,p.y);
    float hollow=smoothstep(8.6,9.59,p.y)*(1.-smoothstep(9.79,10.47,p.y))
         *smoothstep(1.,3.58,-p.x)*(1.-smoothstep(7.92,9.21,-p.x));
    light*=split*low*mix(vec3(1.),vec3(.151,.166,.196),hollow*smoothstep(-5.64,-4.673,p.z));
    float shelf=smoothstep(-.62,1.72,-p.x)*(1.-smoothstep(6.61,8.513,-p.x))*smoothstep(8.334,9.393,p.y)*(1.-smoothstep(9.621,9.941,p.y));
    light*=1.+.291*shelf;
    light*=vec3(1.125,1.216,1.36);
    float cut=smoothstep(9.58,11.612,-p.x)*smoothstep(-3.93,-1.721,p.z);
    float shadow=(1.-smoothstep(-.48,.42,uvs.z));
    light*=1.-cut*(.292+.287*shadow);
    float crotch=smoothstep(8.293,9.71,-p.x)*smoothstep(-3.821,-2.061,p.z)*(1.-smoothstep(11.19,12.74,p.y));
    light*=1.-.637*crotch;
    light*=1.+.573*smoothstep(.523,.906,uvs.z)*cut;
    light+=vec3(.97,.951,.859)*smoothstep(.184,.836,-n.x)*smoothstep(-3.84,-2.742,p.z)*.443;
  }
  if(m==4.)light*=.707;
  if(m==5.)light*=1.131-.326*smoothstep(.61,.94,abs(v.x));
  if(m==6.&&p.z>3.32){
    float window=smoothstep(12.246,14.372,p.x)*smoothstep(.46,.938,v.x);
    float face=smoothstep(7.647,9.084,p.z)*smoothstep(.383,.781,v.z);
    light*=.608+.241*window+.362*face;
    light+=vec3(.573,.563,.587)*smoothstep(-.13,.912,n.y);
  }
  #endif
  #if !defined(FLORA) && !defined(SHRIMP) && !defined(CREATURE)
  if(m==2.){
    float jade=smoothstep(.02,.148,ink.g-ink.b)*(1.-smoothstep(-.07,.006,ink.r-ink.g));
    light+=vec3(.305,.38,.366)*(1.-.58*jade);
    #ifndef AGGREGATE
      light+=vec3(.083,.098,.074)*smoothstep(.023,.807,n.y);
      light*=mix(vec3(.727,.817,.824),vec3(.811,.831,.793),jade);
      float lateral=smoothstep(8.9,13.1,p.x);
      light*=1.+.246*lateral;
      float shade=smoothstep(-.625,.92,n.y);
      float daylight=smoothstep(3.026,6.381,p.x)*(1.-.556*jade);
      float front=smoothstep(.514,.958,v.z)*sideView;
      // The forward face lies in the partial shadow of the planted arch.
      float bend=smoothstep(8.71,12.66,p.x);
      vec3 backlight=mix(vec3(.99,.828,.762),vec3(1.024,.962,.771),bend);
      light*=mix(vec3(1.),backlight*(1.-front*(.387-.221*bend)),daylight);
      light*=mix(vec3(1.),vec3(.46,.417,.431),jade*(1.-sideView));
      light*=mix(vec3(1.),vec3(1.197,1.087,.875),sideView*jade);
      light*=mix(vec3(1.),vec3(1.,.987,1.056)*(.557+.275*shade),lateral);
      // Warm light diffuses through the calcite on the bank. It is
      // strongest under the curved equator, just above the contact.
      float returned=sideView*smoothstep(5.4,10.2,p.x)*(1.-jade);
      light+=vec3(.49,.57,.646)*returned*(.924-.724*shade);
      light+=vec3(.33,.262,.093)*sideView*jade*max(.0,n.y);
      if(p.x< -4.13&&p.y>4.6)light+=vec3(.826,.442,.193)*(.61+.722*smoothstep(-.59,.48,n.y));
    #endif
  }
  #endif
  #ifdef AGGREGATE
    // The water-polished sand and porous scoria at the exposed lip
    // receive the studio softbox through the glass above the dark bank.
    float exposed=exp(-1.65*max(0.,paneDistance));
    float upper=smoothstep(-.39,.87,n.y);
    float beach=smoothstep(2.5,6.,p.x)*smoothstep(-4.,7.,p.z);
    float bright=beach+(1.-smoothstep(-14.5,-9.,p.x))*smoothstep(-4.4,-.66,p.z);
    if(m==25.||m==2.){
      vec3 reflector=vec3(.671,.603,.596)*(.261+1.64*upper);
      float bank=smoothstep(1.91,3.62,p.y)*beach;
      float river=(1.-smoothstep(-14.24,-11.,p.x))*smoothstep(-5.43,-.96,p.z);
      float baseBand=smoothstep(.58,1.37,p.y);
      light+=reflector*exposed*(.11+.581*bright+.598*bank+1.426*river)*baseBand;
      light*=mix(vec3(.79,.867,.887),vec3(1.028,1.094,.962),upper);
      light*=.912+.169*river-.24*(1.-baseBand);
      light+=vec3(.081,.136,.085)*beach;
      if(m==25.)light+=vec3(.162,.147,.101)*beach*exposed;
      float pebble=smoothstep(-.47,.868,n.y);
      float archSide=smoothstep(12.13,14.66,p.x);
      float facing=smoothstep(6.631,9.539,p.z)*smoothstep(2.1,5.7,p.x);
      if(m==2.){
        float sandbar=(1.-smoothstep(-10.761,-7.633,p.x))*smoothstep(-3.174,-1.816,p.z)*(1.-smoothstep(-.562,.51,p.z))*smoothstep(4.336,7.173,p.y);
        light+=sandbar*vec3(1.283,1.204,.666)*(.618+.63*upper);
        light+=vec3(.371,.298,.232)*(.253+1.163*archSide)*exposed*(.37+.737*upper)*baseBand;
        light*=vec3(.961,.933,.974)*(.539+.687*pebble);
        #ifndef SELECTED
          float load=smoothstep(.291,1.428,pore.z);
          float weight=(.308+.543*pebble)*(1.-.491*load);
          weight+=.469*(1.-baseBand);
          weight*=1.-.589*smoothstep(6.43,9.61,p.z)*(1.-smoothstep(-12.31,-8.41,p.x));
          light*=mix(vec3(1.),vec3(1.,.991,.948)*weight,sideView);
        #endif
      }else{
        light*=vec3(1.169,1.219,1.172)*mix(.718+.657*pebble,.431+.996*pebble,sideView);
        #ifndef SELECTED
          float exposedFace=1.-smoothstep(.387,1.926,pore.z);
          float cap=.238+1.17*exposedFace+.458*archSide;
          light*=mix(vec3(1.),vec3(1.44,1.838,1.042)*cap,sideView);
        #endif
      }
      light*=1.-.237*archSide;
      float inset=smoothstep(6.267,7.248,-p.z)*(1.-smoothstep(8.534,9.324,-p.z))*
        (1.-smoothstep(.57,1.736,abs(p.x+6.15)));
      light*=mix(vec3(1.),vec3(.418,.534,.386),inset);
      float kiln=smoothstep(2.373,5.88,p.x)*smoothstep(6.238,9.81,p.z);
      light*=mix(vec3(1.),vec3(.919,1.047,1.116),kiln);
      float foot=facing*(1.-smoothstep(2.367,2.842,p.y));
      float mixedStone=facing*smoothstep(2.6,3.041,p.y)*(1.-smoothstep(3.126,3.854,p.y));
      float glass=archSide*exposed*(1.-facing)*smoothstep(1.419,2.513,p.y);
      float grainContrast=(.844+.322*uvs.x)*(.682+.534*pebble);
      light*=mix(vec3(1.),vec3(.388,.366,.487),sideView*foot);
      light*=mix(vec3(1.),vec3(1.321,1.343,1.751)*grainContrast,sideView*mixedStone);
      light*=mix(vec3(1.),vec3(.843,1.177,.981)*grainContrast,sideView*glass);
      light*=mix(vec3(1.),vec3(.852,1.003,1.46),sideView*facing*step(2.5,m));
      light*=mix(vec3(1.),vec3(.928,1.439,1.154),sideView*archSide*step(2.5,m)*smoothstep(2.158,3.081,p.y));
      light*=1.+sideView*glass*(.629+.541*upper)*smoothstep(2.463,3.085,p.y);
      light*=1.-.177*(1.-smoothstep(-14.73,-13.1,p.x))*(1.-smoothstep(2.52,4.17,p.y));
      float baseCourse=1.-smoothstep(.843,1.693,p.y);
      #ifndef SELECTED
        float riverSide=smoothstep(13.636,14.829,-p.x)*(1.-smoothstep(-1.84,-.31,-p.z))*(1.-smoothstep(2.4,3.3,p.y));
        light+=vec3(.426,.247,.142)*riverSide*sideView;
      #endif
      float edgeGlow=smoothstep(.07,.977,nv);
      light*=mix(vec3(1.),vec3(1.147,1.237,1.331)*(.633+.94*edgeGlow),baseCourse);
      light*=mix(vec3(1.),vec3(.869,.856,.874),smoothstep(7.13,9.79,p.z)*baseCourse);
      light+=vec3(.071,.058,.057)*baseCourse*upper*exposed;
      #ifndef SELECTED
        light*=1.-sideView*baseCourse*(.098+.056*edgeGlow);
      #endif
    }else{
      light+=vec3(.224,.264,.199)*upper*exposed;
      light+=vec3(.817,.863,.56)*exposed*upper*(1.-smoothstep(-15.,-13.84,p.x));
      light*=vec3(.746,.901,1.087);
      light+=vec3(.019,.024,.026)*exposed;
      light*=1.+1.167*smoothstep(2.21,4.78,p.y)*(1.-smoothstep(-14.92,-13.22,p.x));
      light*=1.-.39*(1.-smoothstep(.29,2.73,p.y))*smoothstep(13.93,14.99,abs(p.x));
      float gravelCap=smoothstep(4.331,7.744,-p.z)*(1.-smoothstep(-9.144,-5.932,p.x));
      light*=1.+.25*gravelCap;
      light+=vec3(.077,.047,.036)*smoothstep(6.13,9.93,-p.z);
      light+=vec3(.118,.113,.114)*exposed*(.394+.873*upper)*smoothstep(13.39,14.913,abs(p.x));
      light*=mix(.694,.857,sideView)+mix(.543,.139,sideView)*smoothstep(.156,1.,nv);
      float shift=beach*smoothstep(1.31,2.921,p.y);
      light+=vec3(.677,.573,.483)*exposed*shift*(.119+.823*upper);
      #ifndef SELECTED
        float surface=1.-smoothstep(.046,1.076,pore.z);
        float bank=(1.-smoothstep(-14.98,-12.524,p.x));
        float slope=bank*smoothstep(-.47,.439,n.y);
        float endCap=smoothstep(1.3,5.654,p.x)*smoothstep(3.14,9.824,p.z);
        float rimPile=smoothstep(13.74,14.96,p.x);
        float rear=smoothstep(6.91,9.442,-p.z)*smoothstep(-10.73,-3.778,p.x);
        float diffuse=.83-.201*bank+.473*endCap+.124*rimPile+.46*rear;
        float compaction=.444+2.161*slope+3.437*(endCap+rimPile)*upper;
        light*=mix(vec3(1.),vec3(1.176,1.149,1.023)*(diffuse+surface*compaction),sideView);
        light*=mix(vec3(1.),vec3(.949,1.014,1.07)*(.764+.561*smoothstep(.036,.918,n.y)+.356*rear),sideView);
        light+=vec3(.087,.081,.065)*sideView*(1.-surface)*(.638+.538*upper);
        light*=mix(vec3(1.),vec3(1.017,1.026,1.154),sideView*bank);
      #endif
    }
    #ifndef SELECTED
      // Side illumination at the bank falls into the filter shadow
      // at the inlet. The porous clasts transmit less than the quartz.
      float lip=sideView*smoothstep(12.691,14.841,p.x)*smoothstep(.431,.895,v.x);
      float falloff=smoothstep(1.467,6.27,-p.z);
      float inlet=smoothstep(5.671,8.31,-p.z);
      float shoal=smoothstep(4.313,8.3,p.z);
      float mica=smoothstep(-.44,.73,n.y);
      if(m==1.){
        float mantle=smoothstep(1.941,2.82,p.y);
        float deep=1.-smoothstep(.427,1.452,p.y);
        light*=1.-lip*(.403*falloff+.394*shoal)*(1.-.17*mantle)*(1.-.36*deep);
      }else{
        vec3 diffuse=mix(vec3(1.),vec3(.589,.458,.434),falloff)*mix(1.,.64,inlet);
        float fractured=smoothstep(.35,.856,uvs.x+.162*uvs.z);
        diffuse*=mix(.817,1.243,fractured);
        diffuse*=1.-.451*shoal;
        light*=mix(vec3(1.),diffuse,lip);
        light+=lip*vec3(.189,.102,.021)*(.76+.462*mica)*(1.-inlet);
      }
    #endif
  #endif
  #ifdef SOFTBOX
    float poreShade=clamp(.104+openness*1.157,.187,1.);
    float shutter=mix(.871,1.163,panel);
    float reinforced=1.;
    if(m==9.&&uvs.w>3.5){
      // Light through the pane catches the outer filaments. Only
      // fibres in contact with the glass receive the narrow highlight.
      float mica=1.-smoothstep(.026,.137,paneDistance);
      float whisker=smoothstep(4.016,4.907,uvs.w);
      light=mix(light,vec3(.787,.761,.712)*(.797+.16*whisker)*(.281+.859*mica),.996);
    }
    #if !defined(FLORA)
    if(m==25.&&uvs.w>2.5){
      float porous=smoothstep(.13,.536,ink.r);
      light+=vec3(.894,.749,.612)*(.147+.826*porous)*(.31+.869*smoothstep(-.386,.972,n.y));
      light*=vec3(1.067,1.21,1.223);
      light+=vec3(.356,.391,.317)*(.471+max(-.312,n.y))*smoothstep(9.9,14.74,p.x);
    }
    if(m==4.&&p.x< -14.4&&p.y<3.13&&p.z<1.784){
      light+=vec3(.991,1.157,1.29)*(.418+.739*smoothstep(-.416,.919,n.y));
    }
    if(m==4.||m==6.)reinforced=.988+.594*panel;
    if(m==5.)reinforced=1.19;
    if(m==2.)reinforced=1.068;
    if(m==3.)reinforced=1.084;
    #endif
    if(m==10.)reinforced=1.141;
    #ifdef FLORA
      float transmit=smoothstep(.089,.95,through);
      poreShade+=transmit*.161*(1.-openness);
      reinforced*=1.101;
      if(m==8.)reinforced*=1.063;
      if(m==29.)reinforced*=.926;
    #endif
    light*=mix(1.,poreShade*shutter*reinforced,bakeWeight);
  #endif
  #ifdef AGGREGATE
    // Ambient radiance can enter between the grains from the side.
    // The direct sky gets narrower in a deep crack along the pane.
    float bank=mix(.195,.968,smoothstep(.031,.894,openness));
    float edgeWindow=1.-smoothstep(.053,.621,paneDistance);
    float facing=smoothstep(.12,.954,nv);
    float aperture=(.19+1.137*bank)*(.95+.29*panel);
    aperture=mix(aperture,aperture*(.79+.26*facing),edgeWindow);
    if(m==1.)aperture=.213+(.706-.097*smoothstep(7.41,9.91,p.z))*aperture;
    else aperture=.198+.74*aperture;
    light*=mix(1.,aperture,bakeWeight);
  #endif
  #ifdef SHRIMP
    // Light transmitted across the convex shell reaches the shadowed
    // cheek and the swimmerets, including the semitransparent joints.
    float translucence=smoothstep(-.78,.68,-ndl);
    float soft=.235+.36*energy.a+.27*sun;
    if(m==21.||m==33.||m==17.||m==22.){
      light=mix(light,vec3(.738,.716,.542)*(.52+soft),.133);
      light+=vec3(.414,.312,.162)*translucence*soft;
      light*=1.-.113*smoothstep(1.37,3.25,light.g)*(1.-sideView);
    }else if(m==19.||m==20.)light+=vec3(.39,.361,.208)*soft;
    // Light reaches grazing animals directly through the lower panes.
    // The gold dorsal band scatters it down the flank.
    float pane=1.-smoothstep(.29,2.643,min(15.-abs(p.x),10.-abs(p.z)));
    float sidelight=pane*(.813+.458*smoothstep(-.27,.818,n.y));
    float under=(1.-smoothstep(3.87,7.35,p.y));
    if(m==17.||m==21.){
      light+=vec3(.39,.531,.113)*sidelight*(.273+.907*under);
      light*=vec3(1.,1.046,.893);
    }
    if(m==19.||m==20.){
      light+=vec3(.847,.899,.596)*sidelight;
      opacity+=.081*pane;
    }
    if(m==17.){
      float window=pow(smoothstep(.44,.99,reflected.y),3.1);
      float line=exp(-15.*abs(reflected.x-.512))*smoothstep(.26,.976,reflected.y);
      emit+=vec3(.323,.314,.276)*(window+.93*line)*sidelight*skyLight();
    }
  #endif
  vec3 col=base*light;
  float rough=clamp(sqrt(2./(sharp+2.))*2.72,.179,.94);
  #if !defined(AGGREGATE) && !defined(FLORA) && !defined(SHRIMP) && !defined(CREATURE)
    if(m==2.&&uvs.w>.5){
      float polish=pow(saturate(dot(reflected,normalize(vec3(.293,1.,.195)))),3.);
      float strip=exp(-9.08*abs(uvs.y-.574-.038*sin(uvs.x*5.16)));
      float window=exp(-6.*abs(uvs.y-.643))*smoothstep(.355,.85,abs(uvs.z));
      float catchLight=sideView*smoothstep(.41,.868,v.x)*(1.-.287*wave(uvs.xy*vec2(17.6,6.58)));
      col+=vec3(.695,.773,.689)*(strip+.671*window)*catchLight*skyLight();
      col+=skyLight()*(.354+.59*sideView)*(vec3(.411,.464,.317)*strip+vec3(.069,.131,.132)*window)*(.44+.68*polish+.12*sun);
      col+=vec3(.088,.108,.089)*pow(saturate(reflected.y),19.)*skyLight();
    }
  #endif
  float specScale=spec;
  if(m==3.)rough=.48;
  if(m==4.){rough=.86-.16*uvs.w;specScale=.011+.039*uvs.w;}
  if(m==5.)rough=.87;
  if(m==6.)rough=.458;
  if(m==8.)rough=.509;
  if(m==10.)rough=.368;
  if(m==29.)rough=.248;
  if(m==14.)rough=.23;
  #ifdef SHRIMP
  if(m==17.||m==22.)rough=.204+.081*wave(P.xy*34.7);
  #endif
  vec3 f0=vec3(.0011+.057*specScale);
  if(m==14.){
    #ifdef CREATURE
      float paint=step(.84,ink.r);
      f0=mix(albedo*.314,vec3(.053),paint);
      rough=.278+.062*paint;
    #else
      f0=albedo*.44;
    #endif
  }
  float occ=clamp(.12+.69*sun+.83*energy.a+.23*rimWindow,0.,1.)*(.21+.79*openness);
  vec3 halfSpec=glint(n,v,lightDir,rough,f0);
  col+=led*halfSpec*key*2.83*(.38+.62*openness);
  vec3 second=normalize(vec3(-.41,.85,-.29));
  col+=vec3(.858,.955,1.)*glint(n,v,second,rough,f0)*occ*2.61;
  float strip=exp(-9.*abs(reflected.z+.17)/max(.11,rough))*smoothstep(.39,.92,reflected.y);
  col+=vec3(1.,.98,.82)*specScale*strip*occ*.48;
  #ifdef AGGREGATE
    #ifdef SELECTED
      if(m==2.) {
        float daylight=smoothstep(-.556,.9,n.y)*(.294+.71*sun);
        float box=exp(-26.*abs(reflected.x+.21))*smoothstep(.18,.85,reflected.y);
        float sheen=pow(saturate(dot(n,normalize(v+vec3(.188,.974,.273)))),51.);
        float rim=pow(1.-nv,3.)*smoothstep(.22,.96,reflected.y);
        float grain=flecks((P.xy+.56*P.yz)*(52.*uvs.w+8.)+uvs.xy,.067,.146);
        float broad=exp(-13.*abs(reflected.x+.11))*smoothstep(.28,.85,reflected.y);
        float slit=exp(-36.*abs(reflected.z-.06))*smoothstep(.486,.931,reflected.y);
        col+=vec3(.834,.82,.692)*(broad*.143+box*.183+sheen*.271+rim*.23)*(.124+daylight);
        col+=vec3(.637,.679,.589)*(.063+.45*sheen+1.327*broad)*grain*daylight;
        col+=vec3(.973,.942,.914)*slit*occ*(.308+.62*uvs.x);
      }
    #endif
    #ifndef SELECTED
      if(m==1.){
        float dotLed=pow(max(0.,dot(n,normalize(v+vec3(-.227,1.,.061)))),57.);
        float edge=pow(smoothstep(.27,1.,n.y),3.);
        float shade=1.-smoothstep(.077,1.483,pore.z);
        col+=vec3(.034,.026,.013)*skyLight()*(dotLed+.731*edge)*sideView*(.074+.656*shade)*openness;
      }
    #endif
    // Broad reflected light bank across the clasts and a narrower
    // glass highlight along their water-polished edges.
    if(p.y>1.211&&(p.x>3.441||p.x<-9.887)){
      float band=smoothstep(1.313,2.821,p.y);
      float roll=smoothstep(.108,.897,n.y);
      float h=pow(saturate(dot(n,normalize(v+vec3(.114,1.,.06)))),19.);
      float litFace=saturate(.233+1.21*roll);
      float lobe=smoothstep(.251,.72,ink.r);
      float side=exp(-.591*max(.0,paneDistance));
      float k=band*(.062+.93*lobe)*side;
      if(m==2.)k*=1.-.54*sideView;
      if(m==1.)k*=1.-.77*sideView;
      col+=vec3(.273,.203,.116)*k*(.185*litFace+.359*h);
      col+=vec3(.353,.316,.197)*k*pow(saturate(1.-nv),3.)*.174*roll;
    }
  #endif
  col+=specScale*(.049+.35*r)*occ*max(0.,reflected.y)*vec3(.73,.87,1.);
  #if defined(SOFTBOX) && !defined(FLORA)
    if(m==1.&&sideView<.5){
      // Fine minerals in the soil binding the larger rolling grains.
      float river=smoothstep(7.1,12.3,-p.x)*(1.-smoothstep(1.04,3.37,abs(p.z+.667)));
      river=max(river,smoothstep(4.6,9.62,p.x)*smoothstep(1.31,5.17,p.z));
      river=max(river,(1.-smoothstep(1.03,2.86,abs(p.x+6.)))*smoothstep(6.06,7.82,-p.z));
      float coarse=fbm(vec2(p.x+.712*p.z,p.y-.475*p.z)*31.81);
      vec3 grain=quartz(p*1.017,n,vec2(0,1));
      float kaolin=clamp(1.9*luma(grain)+coarse*.97-.43,.062,1.25);
      vec3 clay=mix(vec3(.013,.0097,.0068),vec3(.089,.05,.024),river);
      float lip=smoothstep(-.49,.67,dot(n,lightDir));
      col+=clay*(.314+lip*.396+openness*.61)*kaolin*(.71+.334*coarse);
      col+=vec3(.064,.047,.024)*pow(kaolin,3.)*occ;
    }
    if(m==3.&&sideView<.5){
      // Preserve the warm grain at close range as the brightest
      // fibres roll off. Keep the hue stable across the split.
      float l=luma(col);
      float sheen=pow(saturate(1.-nv),2.21)*(.067+.189*occ);
      col=col*vec3(.82,.873,.91)/(1.+.914*l);
      col+=vec3(.12,.141,.094)*sheen;
    }
    if(m==25.&&uvs.w>2.5){
      float rim=smoothstep(-.749,.79,n.y);
      float grain=smoothstep(.126,.483,ink.r);
      float keel=.093+.655*rim;
      col+=vec3(.101,.077,.051)*grain*keel*(.431+.742*abs(nv-.41));
    }
    if(m==6.&&p.z>3.32){
      float film=smoothstep(4.437,7.661,p.y);
      float polish=pow(saturate(1.-nv),1.78)*smoothstep(-.376,.481,n.y);
      float ash=wave((p.xy+vec2(-.49,.732)*p.z)*28.131)+.327*wave(p.xy*57.1);
      float fillet=exp(-7.614*abs(reflected.y-.37));
      col+=vec3(.038,.035,.038)*(.212+.782*film)*(.057+2.327*pow(ash,2.))*smoothstep(-.184,.787,n.y);
      col+=vec3(.297,.278,.249)*(polish+.103*fillet)*(.429+.72*film);
    }
    if(m==4.){
      float lip=smoothstep(.114,.747,n.y);
      col+=vec3(.009,.012,.014)*lip*panel*openness*bakeWeight;
      col+=vec3(.004,.005,.006)*uvs.w*(.116+lip*.884);
      float toe=smoothstep(-.912,1.363,p.x)*smoothstep(6.69,8.013,p.z);
      float ash=wave(vec2(dot(p.xz,vec2(43.8,71.3)),p.y*56.12))
                 +.41*wave(vec2(.821*p.x+p.z,p.y)*83.71);
      float grit=pow(saturate(.31+ash*.763),5.);
      float bevel=pow(saturate(dot(n,normalize(vec3(.621,.852,.381)))),3.);
      col+=vec3(.031,.033,.037)*toe*(.128+.443*grit)*(.189+.946*bevel);
      col+=vec3(.003,.004,.003)*grit*max(.0,n.y+.13);
      if(p.x> -8.151&&p.x< -4.621&&p.z< -3.463){
        vec2 axis=p.xy-vec2(-6.15,6.006);
        float r=length(axis);
        float returnLight=smoothstep(6.452,7.447,-p.z);
        float rim=smoothstep(1.017,1.183,r);
        float wear=exp(-6.1*abs(reflected.y-.773));
        float height=smoothstep(5.582,7.311,p.y);
        float outer=smoothstep(-.28,.858,n.y);
        float sheen=height*(.37+.611*outer+.493*wear);
        col+=vec3(.022,.025,.019)*rim*returnLight*(.138+.751*sheen)*(.646+.75*grit);
        col+=vec3(.009,.013,.006)*(.162+.443*grit)*returnLight;
        col+=vec3(.048,.055,.027)*height*returnLight*rim*wear;
      }
      // The long opening in the black arch sees two small patches of
      // open water. At grazing incidence their images are a soft blue
      // line on the wet ceramic. Use the two ends as area emitters.
      vec2 axis=p.xy-vec2(-3.084,6.898);
      float vault=(1.-smoothstep(1.937,2.391,length(axis)))*
          (1.-smoothstep(3.746,4.278,abs(p.z-5.19)));
      if(vault>.001){
        vec3 haze=vec3(0.);
        for(int e=0;e<2;e++){
          vec3 aim=vec3(-axis,(e==0?.643:9.618)-p.z);
          float r=dot(aim,aim);
          vec3 dir=normalize(aim);
          float falloff=3.36/(r+3.36);
          float access=max(0.,dot(n,dir));
          float cone=pow(saturate(dot(dir,reflected)),mix(13.,3.31,falloff));
          vec3 water=e==0?vec3(.846,.862,.794):vec3(.701,.778,.828);
          float fresnel=.301+.714*pow(1.-nv,2.73);
          haze+=water*falloff*access*(.034+.143*cone*fresnel);
        }
        float sparkle=.542+.233*ash+.29*grit;
        float fleck=smoothstep(.847,.965,wave(vec2(61.37*p.z,57.4*atan(axis.y,axis.x))));
        float bounce=dot(col,vec3(.213,.715,.072));
        col=mix(col,vec3(bounce)*vec3(.827,.962,.981),.418*vault);
        col+=haze*vault*indirect*(sparkle+.218*fleck)*(.563+.52*openness);
      }
      if(sideView<.5){
        // Immersed, wet stoneware. Look across the tiny rounded rims
        // of the pores to see a blurred patch of the planted bank.
        vec2 q=vec2(p.x+.698*p.z,p.y-.326*p.z-.194*p.x);
        float bed=fbm(vec2(q.x*3.17,q.y*3.36));
        float fleck=wave(vec2(84.5*q.x,72.419*q.y));
        float pores=wave(vec2(q.x*13.682,q.y*19.21)+.097*ash);
        float salt=smoothstep(.858,.97,fleck*.453+.531*pores+.102*bed);
        float dry=smoothstep(.34,.811,bed+.103*pores);
        float sheen=.497+.512*bed+.244*ash+.213*grit;
        vec3 softBox=localLight(p,reflected,.35+.15*dry);
        vec3 env=softBox/(vec3(1.)+.82*softBox);
        float film=.016+.063*pow(1.-nv,2.21);
        float access=.39+.616*openness;
        vec3 clay=vec3(.012,.0142,.0143)*(.23+.82*dry+.26*ash+.296*pores);
        float fade=1.-smoothstep(9.6,17.1,distance(eye,p));
        col+=indirect*fade*access*(sheen*env*film+clay*(.517+.53*energy.a)+vec3(.126,.122,.109)*salt*dry);
      }
      float left=smoothstep(12.23,14.76,-p.x)*smoothstep(3.41,4.73,p.y);
      float topSurface=pow(saturate(n.y),1.321);
      float fold=smoothstep(6.919,8.984,-p.x)*smoothstep(7.183,9.452,p.y);
      col+=vec3(.034,.039,.047)*fold*(.083+.976*lip)*(.397+.766*occ)*(.428+.562*smoothstep(.023,.841,-n.x));
      col+=vec3(.093,.101,.109)*left*(.04+.957*topSurface)*(.273+.76*openness);
    }
  #endif
  #ifdef FLORA
  float cove=smoothstep(11.31,13.941,-p.x)*smoothstep(3.424,5.296,p.z)*(1.-smoothstep(2.12,4.911,p.y));
  col*=mix(vec3(1.),vec3(.326,.319,.414),cove);
  float undercut=(1.-smoothstep(3.269,4.623,p.y))*smoothstep(8.342,9.61,p.z)*(1.-smoothstep(-10.824,-9.142,p.x));
  col*=mix(vec3(1.),vec3(.478,.441,.786),undercut);
  if(m==8.||m==24.){
    // One broad aquarium light high over the open tank. The highlight
    // spreads across the waxy cuticle and breaks up at the curled tip.
    vec3 source=normalize(vec3(.57,1.,.69));
    float opposed=dot(source,reflected);
    float panel=smoothstep(.485,.976,opposed);
    float upLight=pow(saturate(reflected.y),2.1);
    float spread=exp(-3.2*abs(reflected.z-.2))*sqrt(upLight);
    float energy=smoothstep(.583,1.49,occ+.371*sun);
    float wax=(.352*pow(panel,6.)+.105*upLight*upLight+.039*spread)*(.024+.986*energy);
    wax*=smoothstep(.21,.978,occ);
    float skin=pow(saturate(1.-nv),3.26)*(.052+.087*upLight);
    col+=vec3(.578,.941,.164)*(wax+.714*skin*occ)*(m==8.?.263:.338);
    float sheen=smoothstep(.727,.989,reflected.y)*occ;
    col+=vec3(.157,.192,.047)*sheen*pow(saturate((1.-nv)*1.63),3.);
    if(m==8.){
      // The edge of the wax film reflects the overhead diffuser. The
      // light transmitted through the blade carries its pigment, while
      // the reflection off its upper face stays nearly colourless.
      float u=abs(uvs.x),s=uvs.y;
      float span=LEAF_VALUE((1./max(.001,detail.z)-1.)/2.36,fwidth(uvs.x));
      float seam=1.-smoothstep(.012,.038+span*.54,u);
      float back=smoothstep(4.38,8.931,-p.z);
      float crown=smoothstep(6.63,7.91,p.y);
      float slope=smoothstep(.088,.847,n.y+.114*n.z);
      float mottle=LEAF_VALUE(extra.y,wave(p.xy*3.122+vec2(.5386,1.211)*p.z));
      float exposure=smoothstep(.072,.916,panel*.625+sun*.49+occ*.234);
      float access=(.18+.49*exposure+.33*occ)*(.963+.12*mottle);
      float coated=smoothstep(-.14,.41,n.y)*(.98+.24*(1.-nv));
      float fresh=smoothstep(.19,.93,s);
      float band=smoothstep(.459,.964,reflected.y)*exp(-2.43*abs(reflected.x+.16));
      float strip=smoothstep(.616,.985,reflected.y)*exp(-4.55*abs(reflected.z-.17));
      float spread=dot(n,normalize(v+vec3(-.24,.871,.11)));
      float key=pow(saturate(spread),38.);
      float pin=pow(saturate(spread),124.);
      float specular=(.172*strip+.168*band+.325*key+.197*pin)*(.548+.34*crown+.63*back);
      float crest=smoothstep(8.374,9.415,p.y)*(1.-smoothstep(6.041,9.68,p.x));
      float bar=smoothstep(.54,.974,n.y+.109*n.z)*(.325+.675*smoothstep(.233,.918,reflected.y));
      float curl=smoothstep(.76,.997,u)*(.141+.714*slope);
      // The exposed tips have thinner cuticles. A gently rolled leaf
      // shoulders the broad light at its very end. The flatter, older
      // leaves below it pick up only the slit of light past the canopy.
      float aging=mix(.491,1.,crown);
      float transmission=smoothstep(-.25,.643,-ndl+.26*(1.-slope));
      float canopy=mix(1.-.417*back,1.,crown);
      col*=mix(vec3(.821,.806,.354),vec3(.969,.902,.543),slope)*(.91+.142*mottle);
      col*=canopy*mix(.582,1.,aging)*(.91+.217*transmission);
      col+=vec3(.066,.121,.01)*(.311+.572*access)*(.81*curl+(.26+.313*fresh)*seam/(1.+2.36*span));
      float lower=smoothstep(4.27,6.328,p.y);
      float pane=smoothstep(10.69,13.96,p.x)*smoothstep(6.09,8.599,-p.z);
      col+=vec3(.471,.676,.178)*(.013+.188*lower)*(.365+.582*slope)*pane;
      float rimLight=crest*(.146+.551*bar)*(.578+.33*access);
      col+=vec3(.791,.981,.523)*rimLight;
      float film=coated*access*specular*(1.-.514*seam)*(.37+.536*crown);
      col+=mix(vec3(.46,.686,.183),vec3(.829,.941,.698),crown)*film;
      // Slender new lobes mostly transmit green. The tips curling
      // towards the lamp have a wider and paler reflection. Preserve
      // the full slit of light where a leaf catches it edge on.
      float lightGap=smoothstep(.354,.923,slope*.547+sun*.403+.307*panel);
      float healthy=smoothstep(4.175,5.78,p.y)*(1.-smoothstep(7.6,9.17,p.y));
      float crowd=(1.-smoothstep(9.989,12.05,p.x))*(1.-smoothstep(7.28,9.39,-p.z));
      float cut=pow(saturate(dot(n,normalize(v+vec3(.183,.93,.246)))),36.);
      float bud=smoothstep(5.313,6.949,p.y)*smoothstep(10.36,12.37,p.x);
      float stripLight=pow(saturate(dot(n,normalize(v+vec3(-.45,.604,.396)))),24.);
      float sheen=(.344*cut+.375*stripLight)*(1.-.756*seam)*coated;
      float tint=smoothstep(.282,.833,col.g+.189*access);
      col*=mix(vec3(.783,1.017,.191),vec3(1.087,1.061,.671),tint);
      col*=1.-.32*crowd*(1.-.734*access);
      col*=.84+.186*smoothstep(.177,.903,access)+.141*lightGap;
      col*=1.-.272*healthy*(1.-access);
      col+=vec3(.289,.607,.124)*sheen*(.336+.664*access)*(.21+.748*bud);
      col+=vec3(.759,.942,.728)*(.28+.72*exposure)*(.34*bud+.52*crest)*film;
      // At the top of a rosette the veins take the gloss off the wet
      // surface. Secondary veins grow outwards obliquely from the midrib.
      float rib=s*49.83-5.341*u-4.877*u*u+.48*sin(s*15.85+.55*uvs.x);
      float area=LEAF_VALUE(1./max(.001,extra.x)-1.,length(vec2(dFdx(rib),dFdy(rib))));
      float crease=pow(.5+.5*cos(rib),8.)/(1.+1.63*area);
      float score=pow(.5+.5*cos(2.7*rib+2.61*mottle),5.)/(1.+7.93*area);
      float width=(.88+.12*sin(uvs.z))*(1.-smoothstep(.832,.984,u));
      float ribbing=(.442*crease+.438*score)*width;
      float tip=(.381+.617*fresh)*(.51+.431*access);
      col*=1.-.208*seam-ribbing;
      float beam=pow(saturate(dot(n,normalize(v+vec3(.144,.806,-.383)))),16.);
      float right=pow(saturate(dot(n,normalize(v+vec3(.62,.955,.237)))),27.);
      col+=vec3(.342,.556,.071)*tip*(.013+.496*(.784*right+.614*beam))*(1.-seam*.518);
      col+=vec3(.796,.958,.919)*(.389+.814*crest)*pow(1.-saturate(u-.183),3.8)*
           smoothstep(.789,.979,n.y+.258*n.z)*access*smoothstep(.573,.979,s);
      float sheenTip=smoothstep(.42,.89,s+u*.23)*coated;
      float focus=pow(saturate(dot(n,normalize(v+vec3(.112,.58,.123)))),66.);
      col+=vec3(.493,.561,.589)*focus*sheenTip*access*(.612+.317*mottle)*(1.-.7*seam);
      col*=mix(vec3(.883,.87,.36),vec3(1.037,1.043,1.014),smoothstep(.063,.583,col.g));
      col+=vec3(.012,.013,.003)*saturate(.217+.346*n.y+.411*occ);
      // Through a thick blade the blue and red bands are attenuated
      // most strongly. The long edge of the LED remains achromatic
      // at grazing angles where light reflects off the wax layer.
      float side=smoothstep(.44,.943,v.x)*(1.-back)*smoothstep(1.413,4.126,p.x);
      float roll=smoothstep(.759,.99,abs(n.y+.19*n.x));
      float clearcoat=smoothstep(.152,.682,film+.49*sheen+.511*focus);
      float returnLight=saturate(.078*clearcoat+.122*crown*roll+.062*lightGap);
      float attenuation=side*(1.-returnLight);
      col*=mix(vec3(1.),vec3(.199,.346,.066),attenuation);
      float glisten=(.289*bar+.197*strip+.347*sqrt(right)+.436*sqrt(cut))*coated*access;
      float sweep=pow(saturate(dot(n,normalize(v+vec3(.368,.856,.418)))),8.);
      float diffuseFilm=(.191+.841*roll)*(.191+.809*coated)*smoothstep(.33,.812,panel+.276*occ);
      vec3 silver=vec3(.518,.741,.674)*diffuseFilm*(.054+.588*sweep+.318*sqrt(right));
      float streak=pow(saturate(.91*roll+.14*film),2.);
      float channel=exp(-7.1*abs(.61*s+u-.53));
      float hem=.74+.22*mottle+.3*score+.134*seam;
      float wet=clamp(.421+.678*streak-.211*channel,.124,1.);
      col+=side*(silver*hem+vec3(.309,.429,.391)*wet*glisten*clearcoat*(1.-seam*.731));
      // Uneven thickness between the central rib and the reticulate veins.
      float veinFog=1.-smoothstep(.604,1.321,area);
      float capillary=cos(.24*rib+2.27*mottle+u*6.11);
      float spots=LEAF_VALUE(extra.z,wave(vec2(.271*p.x+3.593*p.z,1.791*p.y+.336*p.z)));
      col*=1.-veinFog*(.039+.111*smoothstep(.494,.826,spots))*(.53+.47*capillary);
      col+=vec3(.031,.057,.006)*(.32+.68*spots)*side*(1.-roll)*coated;
      float high=smoothstep(8.75,9.639,p.y);
      float bankGlint=pow(saturate(dot(n,normalize(v+vec3(.08,.991,.017)))),13.);
      float grey=bankGlint*(.024+.758*high)*(.18+.82*occ)*(.614+.56*spots);
      col+=side*vec3(.978,1.174,1.06)*grey*(.918+.25*crest)*(1.-seam*.318);
      col*=1.+.142*smoothstep(.48,.957,v.z)*(1.-slope);
      // At the outer pane, return light enters the cuticle from the side.
      // Wax reflects a smaller, colourless portion that is brightest
      // across the turned shoulder. The raised rib breaks up this light.
      float rimFill=smoothstep(14.138,14.489,p.x)*smoothstep(2.77,4.542,p.y);
      float sideRoom=(.581+.435*occ+.193*access+.383*slope)*(.872+.233*mottle);
      vec3 sideLamp=base*vec3(1.211,1.528,.159)*(.876+.329*coated)*(.973+.061*capillary);
      float shoulder=pow(saturate(dot(n,normalize(v+vec3(.48,.563,.091)))),22.);
      float shine=pow(saturate(dot(n,normalize(v+vec3(.82,.419,-.239)))),52.);
      vec3 lustre=vec3(.258,.309,.318)*(.507*shoulder+.714*shine)*(.68+.36*spots);
      col*=mix(vec3(1.),vec3(.73,.793,.21),rimFill);
      col+=(sideLamp*sideRoom+lustre)*rimFill*(.836+.19*smoothstep(4.995,6.124,p.y))
             *(.928+.257*clearcoat)*(1.-seam*.332);
      col*=1.-.13*rimFill*crease;

    }
    if(m==24.){
      float u=abs(uvs.x);
      float vein=LEAF_VALUE(detail.z,1.-smoothstep(.018,.064+fwidth(uvs.x)*.47,u));
      float curl=dot(n,normalize(vec3(.39,.912,.364)));
      float pale=smoothstep(.391,1.,abs(curl));
      float foil=LEAF_VALUE(extra.z,wave(p.xy*2.116+vec2(p.z,-p.z)));
      float thickness=1.-smoothstep(.817,1.,u);
      float undulation=LEAF_VALUE(extra.w,pow(.5+.5*sin(156.*uvs.y-1.78*u+uvs.z*44.77),2.));
      col*=vec3(.874,1.01,.626)*(.848+.356*pale)*(.646+.289*foil+.263*undulation);
      col*=1.-.364*vein;
      col+=vec3(.148,.331,.034)*smoothstep(.222,.988,uvs.y)*(1.-thickness)*(.59+.71*pale);
      // The rippled fern turns its sides away from the surface
      // light. Transmitted green fades more quickly than the glints.
      float gap=smoothstep(.36,.913,.187*sun+.375*pale+.274*occ+.391*panel);
      float tilt=smoothstep(.282,.761,abs(n.z));
      float litPath=smoothstep(.036,.609,col.g+.091*sun);
      float growth=smoothstep(6.833,13.28,p.y);
      float thin=smoothstep(.119,.848,uvs.y);
      col*=mix(vec3(.592,.354,.767),vec3(1.11,.846,.951),litPath);
      col*=.711+.271*gap+.163*growth+.036*tilt;
      col*=mix(vec3(1.),vec3(.936,.753,1.172),smoothstep(.42,.893,v.z));
      // The low leaves on the exposed pane pick up the yellow-green
      // light from the sand. Their older faces are stippled with sori.
      float edgeLight=smoothstep(11.681,14.782,p.x);
      float lower=1.-smoothstep(6.831,10.833,p.y);
      float bank=thin*edgeLight*lower;
      col+=vec3(.139,.187,.004)*bank*(.686+.511*pale+.24*foil);
      col*=mix(vec3(1.),vec3(1.096,1.133,.45),bank);
      col+=vec3(.003,.006,.002)*(.24+.68*thin);
      col+=vec3(.061,.082,.017)*pow(panel,5.)*(.16+.836*gap)*thin;

      // Transmission varies across folds of the mature, thicker fan.
      float banked=smoothstep(4.56,6.93,-p.z)*edgeLight;
      float fibre=smoothstep(.19,.773,pale*.64+foil*.30+.156*occ);
      float browning=.69*smoothstep(.32,.86,foil)*smoothstep(.11,.814,-n.z+.316);
      col*=mix(vec3(1.),vec3(.289,.465,.153)*(.686+.759*fibre),banked);
      col*=1.-banked*.267*browning;
      // Waxy cuticle catches the broad overhead strip on outward folds.
      vec3 key=normalize(vec3(.22,.86,.55));
      float filament=pow(saturate(dot(n,normalize(v+key))),29.);
      float blister=pow(saturate(foil*1.374-.18),3.);
      col+=vec3(.79,.891,.638)*thin*filament*(.083+.673*blister)*(.52+.48*occ);
      // A thin blade transmits the overhead strip most readily between
      // the cross veins. Sample in leaf space to keep each pocket seated
      // on the same fold as the frond bends.
      float fan=smoothstep(.39,.733,uvs.y)*(1.-smoothstep(.91,1.,uvs.y));
      float frill=smoothstep(.097,.326,u)*(1.-smoothstep(.739,1.,u));
      float drift=mod(floor(uvs.z+.5),191.);
      float pore=wave(vec2(6.89*uvs.x+drift,109.34*uvs.y-1.18*u+.301*foil));
      float pocket=smoothstep(.568,.819,pore)*(.421+.49*frill);
      float veinlet=pow(.5+.5*cos(179.33*uvs.y-4.2*u+1.393*foil),9.)*frill;
      float sunlit=smoothstep(.18,.751,.393*occ+.272*foil+.466*pale);
      float crown=smoothstep(4.55,5.231,-p.z)*(1.-smoothstep(6.163,7.216,-p.z));
      float shade=smoothstep(5.048,8.283,p.y);
      float frosted=smoothstep(9.042,10.137,p.y)*(1.-smoothstep(4.48,5.11,-p.z));
      vec3 diffuse=col;
      diffuse*=vec3(.722,.91,.134)*(.364+.862*sunlit+.451*gap);
      float strip=crown*fan*(.142+.222*sunlit+.134*undulation)*(1.-.435*growth);
      float backlit=.474*frosted+banked*thin*(.116+.56*(1.-shade))*(.486+.461*pore);
      diffuse+=vec3(.639,.96,.012)*(strip+backlit);
      diffuse*=1.-.512*pocket-.211*veinlet-.368*vein;
      float relief=veinlet+.14*vein+.539*(1.-thickness);
      float sparkle=.24*relief+.242*undulation+.284*panel;
      float glitter=pow(saturate(.712*filament+sparkle+.341*smoothstep(.535,.932,pore)),6.);
      diffuse+=vec3(.928,.973,.571)*fan*glitter*(.098+.741*relief+.236*pocket)*(.269+.738*occ);
      col=mix(col,diffuse,edgeLight);
      // Along the long axis of the tank, light reaching the stand of
      // older blades has already crossed the flanking leaves. The
      // lamina is translucent between its dark midrib and cross veins.
      float through=smoothstep(.347,.923,dot(v,normalize(vec3(.99,.14,-.12))));
      float trunk=(1.-edgeLight)*through;
      float leafDepth=smoothstep(.062,.363,u)*(1.-smoothstep(.715,1.,u));
      float pulp=smoothstep(.18,.861,foil*.518+undulation*.281+pale*.286);
      float tissue=mix(.71,1.19,pulp)*(.89+.207*leafDepth);
      float fed=1.-smoothstep(5.373,7.899,p.y);
      vec3 chlorophyll=vec3(.603,.756,.046)*tissue;
      chlorophyll*=1.-.381*vein-.176*veinlet-.156*pocket;
      col*=mix(vec3(1.),chlorophyll,trunk);
      col*=mix(vec3(1.),vec3(.613,.776,.168)*(1.+fed*1.27),through*edgeLight);
      col*=mix(vec3(1.),vec3(1.037,1.164,.42),(1.-through)*(1.-edgeLight));
      float margin=1.-smoothstep(.014,.047,abs(u-.051));
      float top=smoothstep(11.656,14.43,p.y);
      col*=1.-.316*trunk*top;
      col+=vec3(.156,.283,.037)*sunlit*trunk*(.34*margin+.163*frill)*thin;
      col+=vec3(.547,.734,.051)*trunk*pow(saturate(.783*pocket+.572*undulation+.318*pale),6.)*thin*.296;
    }
  }else if(m==29.){
    float edge=LEAF_VALUE(detail.z,uvs.x<0.?smoothstep(.614,.989,abs((uvs.x+1.086)/.92)):smoothstep(.226,.694,1.-texture2D(lobe,uvs.xy).a));
    float sunward=smoothstep(.53,.98,reflected.y);
    float tissue=smoothstep(.018,.938,panel+.56*sun);
    float polish=pow(sunward,3.126);
    float film=(.19+.81*tissue)*(.429+.571*occ);
    if(uvs.x<0.)col+=vec3(1.143,1.177,.477)*film*(.23+.769*smoothstep(7.02,9.878,-p.x))*(.021*edge+(.391+.278*edge)*polish);
    else col+=vec3(1.18,1.23,.654)*film*(.103*edge+(.367+.273*edge)*polish);
  }else if(m==9.){
    if(uvs.x>1.411&&uvs.x<1.542){
      float lightWell=smoothstep(3.463,5.798,p.z)*smoothstep(3.079,3.782,p.x)*(1.-smoothstep(6.06,7.741,p.x));
      float perch=smoothstep(11.312,12.462,p.x)*smoothstep(.877,1.813,p.z)*(1.-smoothstep(3.376,4.014,p.z));
      float outflow=smoothstep(6.934,9.43,-p.z)*(1.-smoothstep(1.58,2.811,abs(p.x)));
      float stem=.131*occ+.641*perch+.537*lightWell+.469*outflow;
      col+=vec3(.409,.713,.047)*stem*(.454+.788*saturate(n.y*.8+.46*n.x+.28));
    }
    // At the far side of the tank thin pinnae take the colour of the
    // intervening column. The upper internodes seen end on absorb less
    // light, showing more of the neutral reflection of the water.
    float along=smoothstep(.476,.928,v.x);
    float distant=along*smoothstep(4.73,11.674,-p.x);
    float plume=smoothstep(10.,14.97,p.y);
    float crest=smoothstep(14.937,17.423,p.y);
    float endOn=smoothstep(1.28,4.184,-p.z)*(1.-smoothstep(5.062,8.47,-p.z));
    float scattering=plume*distant*(.283+.536*endOn+.183*crest);
    float warmSprig=step(9.5,uvs.x);
    col=mix(col,vec3(.177,.213,.221),scattering*(1.-.823*warmSprig));
    float closeStem=(1.-smoothstep(6.161,8.163,-p.x))*plume*along;
    col+=closeStem*vec3(.122,.146,.01)*(.183+.881*(1.-crest));
    float paleTip=along*plume*smoothstep(5.716,7.581,-p.x)*(1.-smoothstep(.055,.863,-p.z));
    col+=vec3(1.27,.746,.868)*paleTip*(.644+.793*warmSprig)*(1.-smoothstep(15.5,16.606,p.y));
    float warm=LEAF_VALUE(detail.z,step(.071,ink.b))*smoothstep(13.8,17.3,p.y);
    float edge=smoothstep(.774,1.,uvs.y);
    col+=vec3(.177,.18,.124)*edge*(.67+.32*warm)*occ*(.18+.44*r);
    if(uvs.x>9.5)col+=vec3(.417,.369,.441)*(.19+.81*occ)*(.17+.83*edge);
    if(uvs.x>7.1){
      float lit=smoothstep(10.32,15.12,p.y);
      float rind=pow(saturate(1.-nv),1.34);
      float transmission=pow(saturate(dot(n,normalize(v+vec3(.54,.571,.31)))),6.);
      float age=uvs.x<8.64?.557:1.;
      col+=vec3(.468,.359,.393)*(.117+.883*lit)*(.079*rind+.756*transmission)*age*mix(.143,1.,lit);
      float glint=pow(saturate(dot(n,normalize(v+vec3(-.54,.889,.41)))),24.);
      float exposed=lit*age*(.39+.52*occ);
      col+=vec3(.149,.196,.045)*edge*exposed;
      col+=vec3(1.31,1.34,1.07)*exposed*glint;
      if(uvs.x>9.5){
        col+=vec3(.927,1.254,1.032)*exposed*transmission;
      }else{
        col.b*=.636;
        float yellow=smoothstep(.47,.881,-v.z)*lit*(.43+.57*occ);
        col+=yellow*vec3(.067,.094,.002);
        col*=1.-.149*smoothstep(.47,.881,-v.z);
      }
    }
    if(uvs.x>6.95&&uvs.x<7.1){
      float cuticle=pow(saturate(dot(n,normalize(v+vec3(-.494,.156,.706)))),6.);
      float glancing=pow(1.-nv,1.53);
      col+=vec3(.087,.124,.011)*glancing*smoothstep(10.95,16.89,p.y);
      col*=vec3(.731,.716,.497);
      col+=vec3(.393,.369,.047)*cuticle*mix(.53,1.06,smoothstep(10.,17.,p.y))*(.277+.723*occ);
    }
    // Young terminal filaments transmit yellow-green light looking
    // back through the water. Woody stalks remain visible between the
    // more translucent pinnae.
    float returnPath=along*plume*smoothstep(3.861,7.241,-p.x);
    float internode=1.-smoothstep(6.938,7.24,uvs.x);
    float spray=smoothstep(.163,.761,uvs.y);
    float tint=returnPath*(1.-warmSprig);
    col*=mix(vec3(1.),vec3(.973,1.035,.795),tint);
    col+=vec3(.068,.074,.004)*tint*spray*(1.-internode)*(.561+.649*occ);
    col*=1.-.316*returnPath*internode;
    float lower=1.-smoothstep(13.047,15.21,p.y);
    col*=1.-.283*along*lower*smoothstep(9.832,11.477,p.y);
    col*=mix(vec3(1.),vec3(1.11,.823,.909),warmSprig*returnPath);
  }else if(m==10.){
    float shallow=smoothstep(13.21,14.497,p.x)*(1.-smoothstep(3.622,5.934,p.y));
    float sandLip=shallow*smoothstep(2.411,3.102,p.y)*(1.-smoothstep(3.768,4.297,p.y));
    col+=sandLip*vec3(.368,.225,.149)*(.031+1.17*uvs.y)*(.369+.817*nv);
    col*=mix(vec3(1.),vec3(1.191,.939,1.123),sandLip);
    float apron=smoothstep(8.6,9.44,p.z)*smoothstep(3.497,5.143,p.x)*(1.-smoothstep(4.26,5.017,p.y));
    col=mix(col,col*vec3(1.091,.524,1.067)+vec3(.012,.002,.033),apron);
    float gold=smoothstep(.68,.99,uvs.y);
    float edge=smoothstep(.381,.988,nv);
    if(uvs.x<4.){
    col+=vec3(.046,.058,.005)*gold*occ*(.11+.48*edge);
    float margin=smoothstep(.698,2.944,p.x)*smoothstep(1.3,2.349,p.z);
    float shoulder=smoothstep(.41,1.866,p.x)*smoothstep(5.441,8.317,p.z);
    float softEdge=smoothstep(5.69,7.661,p.y)*shoulder*(.072+.928*smoothstep(.045,.836,v.z));
    col*=1.-.468*margin*(1.-.41*gold)*(1.-.62*softEdge);
    float sideLight=smoothstep(.29,.781,v.z);
    float luminous=softEdge*(.341+.659*sideLight);
    float upright=smoothstep(.591,2.857,p.x)*smoothstep(.982,4.114,p.z);
    col*=vec3(.944,.948,.434);
    col*=1.-.13*upright*(1.-sideLight);
    float thread=MOSS_SAMPLE(stipple(vec2(floor(uvs.z+.5)*5.277,.491),vec2(0.)),wave(vec2(uvs.z*5.277,.491)));
    float stalk=smoothstep(.362,.846,thread);
    col*=1.+luminous*(.069+.449*stalk);
    col+=vec3(.027,.054,.001)*luminous*(.084+.414*stalk);
    float chlorophyll=smoothstep(.259,.728,dot(col,vec3(.224,.701,.075)));
    col*=1.-.225*luminous*chlorophyll;
    col*=1.-.14*smoothstep(2.14,3.413,p.x)*smoothstep(10.71,12.12,p.y);
    float rhizoid=LEAF_VALUE(detail.z,smoothstep(.121,.435,ink.r-ink.g))*smoothstep(7.891,8.471,p.z);
    col+=vec3(.196,.117,.021)*rhizoid*(.114+.886*nv)*smoothstep(.114,.68,v.z);
    float amber=smoothstep(6.737,8.428,p.z)*smoothstep(.921,2.116,p.x)*(1.-smoothstep(6.944,9.218,p.y));
    col+=vec3(.074,.062,.003)*amber*(.091+.909*nv)*(.154+1.795*wave(vec2(uvs.z,37.6)))*smoothstep(.348,.977,v.z);
    col+=vec3(.121,.156,.013)*margin*smoothstep(.52,1.,abs(uvs.x))*gold*occ;
    // At the exposed toe of the mound the side light passes between
    // old rhizoids. The fresh, opposite leaflets glint independently.
    float upper=1.-smoothstep(-.44,1.784,p.x);
    float toe=smoothstep(-1.974,.813,p.x)*(1.-smoothstep(3.952,4.713,p.x));
    toe*=smoothstep(4.051,6.013,p.z)*(1.-smoothstep(7.816,9.984,p.y+.101*upper));
    if(toe>.001){
      float pin=LEAF_VALUE(extra.z,MOSS_SAMPLE(stipple(vec2(floor(uvs.z+.5)*1.438,uvs.y*41.67),vec2(dFdx(uvs.y),dFdy(uvs.y))*41.67),wave(vec2(uvs.z*1.438,uvs.y*41.67))));
      float knot=LEAF_VALUE(extra.w,MOSS_SAMPLE(stipple(rest.xy*vec2(3.44,5.121)+.723*rest.z,vec2(0.)),wave(rest.xy*vec2(3.44,5.121)+.723*rest.z)));
      float old=1.-smoothstep(5.875,7.677,p.y-2.768*upper+.855*(thread-.369)+.443*(knot-.47));
      float tip=smoothstep(.061,.689,abs(uvs.x));
      vec3 bark=mix(vec3(.169,.287,.00011),vec3(.22,.138,.015),old);
      float tissue=(.371+.486*pin+.673*tip)*(.221+2.078*thread*thread)*(.106+1.652*knot);
      float rim=.179+1.648*nv*nv+.215*abs(n.y);
      float bankLight=.11+1.042*smoothstep(5.681,6.492,p.y);
      float bead=pow(saturate(1.-abs(n.y-.321)),11.);
      vec3 glint=vec3(2.301,2.094,.548)*tip*pow(pin,4.3)*(.061+3.58*bead);
      col+=toe*bankLight*(.51+.49*smoothstep(-.41,.61,v.z))*(bark*tissue*rim+glint);
    }
    }else{
      float fluted=abs(uvs.x-5.75)*2.;
      col+=vec3(.067,.065,.013)*(.26+.74*edge)*(.51+.49*gold)*(.481+.519*fluted);
    }
  }
  if((m==9.||m==10.)&&uvs.x< -1.9){
    float lip=smoothstep(.61,1.,abs(uvs.x+3.));
    float wax=pow(saturate(reflected.y),6.)*occ;
    float vein=exp(-19.*abs(uvs.x+3.));
    float diatom=LEAF_VALUE(detail.w,wave(vec2(uvs.y*7.31,uvs.x*1.48)+.21*p.yz));
    float silk=.09*vein+.24*lip+.13*diatom;
    col+=vec3(.074,.121,.006)*(.42+uvs.y*.644+silk);
    col+=vec3(.239,.268,.169)*wax*(.29+.63*silk);
    col*=m==9.?vec3(.763,.774,.794):vec3(.948,1.04,.799);
  }
  #endif
  #if !defined(AGGREGATE) && !defined(SHRIMP) && !defined(CREATURE)
  if(m==7.||m==11.){
    float glint=smoothstep(.949,.989,dot(n,normalize(vec3(.42,.84,.32))));
    vec3 bar=localLight(p,reflected,.15);
    col=vec3(.064,.104,.124)+bar*(.29+.59*r)+vec3(1.46)*glint;
    col+=vec3(.66,.74,.71)*r;
    opacity=m==7.?.061+.497*r+.31*glint:.71;
    #ifdef FLORA
      if(m==11.){
        float gleam=pow(saturate(dot(n,normalize(vec3(.481,.709,.551)))),14.)
              +.885*pow(saturate(dot(n,normalize(vec3(.619,.626,-.498)))),10.);
        float catchlight=pow(saturate(dot(n,normalize(v+vec3(.21,.54,.31)))),8.);
        float sparkle=mix(.144,.823,smoothstep(6.32,9.13,p.y));
        col=(col*vec3(.176,.188,.086)+vec3(.055,.104,.014))*sparkle
              +(vec3(2.01,2.13,.56)*gleam+vec3(1.89,2.171,.878)*catchlight)*sparkle;
        // Tiny oxygen bubbles collect on the newest pinnae. Refraction
        // concentrates the strip light around the critical angle. Save
        // the high energy in the linear buffer until the lens integrates it.
        float ring=pow(saturate(1.-4.08*abs(nv-.661)),2.);
        float clearPath=smoothstep(3.236,6.792,-p.x)*smoothstep(11.36,14.75,p.y);
        float forward=clearPath*smoothstep(.576,.946,v.x);
        float hot=catchlight+.476*gleam+.387*ring;
        col+=vec3(20.43,21.32,11.37)*forward*hot;
        opacity=min(1.,opacity+.111+.669*gleam);
      }
    #endif
    if(m==7.&&p.z< -9.1){
      float a=distance(p.xy,vec2(7.55,9.69));
      float edge=smoothstep(.8,1.18,a);
      col=mix(col,vec3(.372,.428,.461),.66)+skyLight()*.281*edge;
      opacity=.211+.063*edge+.32*r;
    }
  }
  #endif
  col*=skyLight();
  vec3 head=flash(p)*(base+.021)*(.35+.72*max(0.,dot(n,-beam)));
  head+=base*lampIndirect(p,n,through);
  #if !defined(CREATURE) && !defined(SHRIMP)
    vec4 shadow=texture2D(shade,p.xz/vec2(30.,20.)+.5);
    float shadeAmount=shadow.r*(1.-smoothstep(.15,1.4,abs(p.y-20.*shadow.g)));
    col*=1.-.82*shadeAmount;
  #endif
  #if !defined(FLORA) && !defined(AGGREGATE) && !defined(FINISH)
  if(sideView>.5&&m<30.&&(p.y<.014||p.y>20.07||abs(p.x)>15.01||abs(p.z)>10.01))discard;
  #endif
  #if !defined(AGGREGATE) && !defined(FLORA) && !defined(SHRIMP) && !defined(CREATURE)
  if(m==30.||(m==31.&&abs(p.x)>14.983&&abs(p.z)>9.985)){
    // Thicker, pale soda-lime glass seen end on. The inner polished
    // arris catches a broad white reflection while the core stays green.
    bool longView=abs(v.z)>abs(v.x);
    float u=longView?abs(p.x)-15.:abs(p.z)-10.;
    float seed=sign(p.x)*12.6+sign(p.z)*21.69;
    float f=fbm(vec2(u*6.47,p.y*.717+seed));
    float fine=fbm(vec2(u*14.68-seed,p.y*2.391+seed));
    float d=u+.0142*(f-.5)+.0063*(fine-.5);
    float corner=min(20.-p.y,p.y+.34);
    float top=exp(-1.47*max(.0,corner));
    float warm=longView?smoothstep(-.41,.74,v.z):1.-smoothstep(-.85,.817,v.x);
    float bead=longView?-.005:.033;
    float width=max(.005,fwidth(u)*.33);
    float spread=exp(-pow(abs((d-bead)/.081),2.));
    float lip=exp(-abs(d-bead)/max(.041,width));
    float diamond=exp(-abs(d-.336)/.033);
    vec3 core=mix(vec3(.043,.318,.321),vec3(.126,.36,.34),warm);
    core+=vec3(.112,.143,.169)*(f-.51)+vec3(.072,.071,.096)*(fine-.521);
    core+=vec3(.038,.05,.047)*smoothstep(.172,.321,u);
    core-=vec3(.021,.036,.042)*exp(-137.*(d-.229)*(d-.229));
    vec3 clear=mix(vec3(.497,.767,.806),vec3(.357,.647,.682),warm);
    col=mix(core,clear,.521*spread+.42*lip);
    col+=vec3(.093,.102,.108)*diamond*(.427+1.324*f);
    // A long refractive path in the butt joint. The camera sees
    // the aquarium in narrow streaks through the green body of the
    // polished glass. The inner arris has a much shorter light path.
    vec2 cut=vec2((u+.007*f)*29.831,p.y*.432+seed);
    float pit=wave(cut*vec2(.731,.194)+vec2(21.,34.));
    float fog=fbm(cut*vec2(.17,.872)+13.71);
    float wet=fbm(cut*vec2(.341,3.83)+.12*pit);
    float lustre=pow(saturate(wet*1.54-.53),3.);
    float near=exp(-abs(d-.031)/.095);
    float prisms=pow(saturate(.67+.361*cos(d*141.381+f+fog*3.81)),6.);
    float pass=pow(saturate(wave(vec2(p.y*.326+seed,8.333))+.09*f),3.);
    vec3 interior=vec3(-sign(p.x),.09,-sign(p.z));
    vec3 along=longView?vec3(0.,0.,-sign(p.z)):vec3(-sign(p.x),0.,0.);
    vec3 through=normalize(mix(along,interior,.3+.242*pit)+vec3(0.,.177*(wet-.5),0.));
    vec3 mirage=localLight(p,through,.217);
    col=col*(.49+.586*fog+.36*wet)+(.074+.101*prisms)*mirage;
    col+=vec3(.73,.911,1.)*(lustre*.304+pass*.121*prisms);
    col+=vec3(.033,.041,.078)*(fog-.49);
    col+=vec3(.087,.151,.182)*near*pass;
    col+=vec3(.018,.013,.014)*cos(u*108.1+f*2.63);
    col+=vec3(.051,.052,.049)*exp(-abs(d-bead-.037)/.021);
    // Local facets in the silicone, most visible where the four
    // three-way mitres intersect. The two panes have different depths.
    float caustic=wave(vec2(u*7.+seed,p.y*2.13));
    float facet=exp(-abs(corner-.253-1.546*u+.214*(wet-.52))/.044);
    facet+=.93*exp(-abs(.84*corner+1.31*u-.507-.153*f)/.024);
    facet+=.61*exp(-abs(.921*corner-2.63*u-.19*f)/.029);
    facet+=.48*exp(-abs(corner-.347-.21*f+.107*u)/.031)*(.13+prisms);
    float halo=exp(-6.71*abs(corner-.273-.276*f));
    float spot=pow(saturate((fine-.464)*2.),6.);
    col+=vec3(.91,1.035,1.123)*(facet*(.339+.998*caustic)+.24*halo+top*(.069+.044*caustic));
    col+=vec3(.351,.617,.647)*exp(-abs(top-.36)/.29)*lustre;
    col-=vec3(.012,.057,.059)*(1.-smoothstep(.3,.81,wet))*(1.-top);
    col*=vec3(.779,.827,.797);
    col+=vec3(.46,.51,.54)*spread*spot*(.426+7.91*top);
    if(u<.002)col*=.745+.339*caustic;
    if((longView?v.z*p.z:v.x*p.x)<0.)col=mix(vec3(.261,.304,.307),col,.51);
    col*=skyLight();
    #ifdef AIRLIFT
      // Two glass thicknesses and the silicone joint are visible at a
      // corner. Sample the submerged scene on the far side of the seam.
      vec2 nearSide=sign(p.xz)*cameraPosition.xz-vec2(15.5,10.5);
      float frontal=smoothstep(.0,12.4,min(nearSide.x,nearSide.y));
      float diagonal=smoothstep(.0,.241,min(abs(v.x),abs(v.z)));
      float height=smoothstep(.12,.623,corner);
      float exposure=frontal*diagonal*height;
      if(exposure>.0001){
        vec3 normal=normalize(n);
        vec3 inside=refract(-v,normal,.884);
        float path=.408/max(.272,-dot(inside,normal));
        vec4 image=primaryVP*vec4(p+inside*path,1.);
        vec2 here=gl_FragCoord.xy*texel;
        vec2 offset=.5+.5*image.xy/image.w-here;
        vec2 pos=here+clamp(offset,vec2(-.021),vec2(.021));
        vec3 submerged=texture2D(sceneColor,pos).rgb;
        float bead=exp(-abs(.368-u)/.016)+exp(-abs(.024-u)/.027);
        float baffle=clamp(1.-.76*bead-.42*pow(1.-nv,4.),.203,1.);
        vec3 green=exp(-vec3(.304,.087,.093)*path);
        vec3 quartz=submerged*green;
        quartz+=vec3(.01,.024,.027)*skyLight();
        quartz+=vec3(.164,.243,.264)*skyLight()*bead*(.44+.52*f);
        col=mix(col,quartz,exposure*(.6+.354*baffle));
      }
    #endif
  }
  if(m==34.||(m==31.&&(abs(p.x)<14.983||abs(p.z)<9.985))){
    // Secondary reflections of the box and the tabs on the suction cup.
    vec3 env=localLight(p,reflected,.17);
    float t=fbm(vec2((p.x+p.z)*2.13,p.y*1.13));
    float glimmer=exp(-14.*abs(reflected.y-.62+.137*t));
    col=vec3(.184,.238,.269)*(.44+.63*t)+env*(.13+.49*r)+vec3(1.91)*(glimmer*.629+r*.68);
    col+=vec3(.179,.21,.244)*exp(-38.*abs(nv-.673-.06*t));
    opacity=clamp(.259+.481*glimmer+.32*r,0.,.91);
    if(p.z< -9.26){
      col=mix(col,vec3(.42,.459,.487),.36)+vec3(.316,.349,.38)*abs(n.y);
    }
    col*=skyLight();
  }
  if(m==6.&&p.z< -6.31&&p.y<4.96){
    float d=abs(p.x-7.55);
    float y=p.y-3.038;
    float seam=exp(-33.*abs(d-1.04));
    float crown=exp(-36.*abs(p.y-4.701))*step(d,.851);
    float band=exp(-8.*abs(reflected.y-.821));
    float panel=.37+.56*wave(p.xy*6.731+.49*p.zz);
    float grit=smoothstep(.672,.921,wave(p.xy*31.114+.29*p.zz));
    float hard=exp(-18.*abs(reflected.x-.027-.315*reflected.z));
    vec3 lacquer=vec3(.063,.059,.054)*(.156+panel)*(.23+.771*max(.0,n.y));
    lacquer+=vec3(.818,.544,.253)*seam*(.14+.318*band+.117*grit);
    lacquer+=vec3(.363,.331,.246)*(band*.318+hard*.133)*crown;
    lacquer+=vec3(.169,.168,.169)*grit*(.031+.162*band+.127*hard);
    col+=skyLight()*lacquer*mix(0.165,1.,sideView)*(.16+.75*smoothstep(2.318,3.429,p.y));
  }
  if(m==14.&&p.z< -8.6){
    // Machined fastener, exposed to the room through the short water path.
    vec2 xy=p.xy-vec2(7.55,9.69);
    float radius=length(xy);
    vec2 radial=xy/max(radius,.00002);
    float polish=smoothstep(9.919,9.966,-p.z);
    float rim=exp(-22.*abs(radius-.416));
    float boss=exp(-28.*abs(radius-.167));
    float inner=exp(-16.*abs(radius-.223));
    float facing=dot(radial,vec2(.237,.971));
    float roll=wave(xy*35.);
    float relief=pow(saturate(.517+.487*facing),4.);
    float band=exp(-10.*abs(reflected.y-.76-.066*roll));
    float spot=exp(-4.9*abs(reflected.x+.38)-2.6*abs(reflected.y-.69));
    vec3 brushed=mix(vec3(.139,.128,.106),vec3(.253,.248,.241),smoothstep(.22,.412,radius));
    brushed*=.364+.012*roll+.219*relief+.192*inner+.36*rim;
    brushed+=vec3(.137,.138,.134)*(.58+1.47*relief)*boss;
    brushed*=1.-.56*exp(-15.*abs(radius-.26));
    brushed+=vec3(.38,.34,.31)*exp(-44.*abs(radius-.104));
    brushed+=vec3(.274,.304,.334)*(.11+.807*relief)*rim;
    brushed+=vec3(1.027,1.01,.887)*(spot*(.43+roll)+band*.228);
    brushed+=vec3(.127,.121,.112)*pow(abs(facing),9.)*smoothstep(.28,.439,radius);
    col+=skyLight()*brushed*(.291+.39*polish);
  }
  if(m==32.){
    vec3 centre=vec3(7.55,p.y,-7.27);
    vec3 radial=p-centre;
    float wall=length(radial);
    float nd=abs(dot(normalize(radial+.0001),v));
    float edge=1.-smoothstep(.14,.69,nd);
    float castingRadius=length(radial.xz-vec2(.007,-.006));
    float collar=smoothstep(.663,.716,castingRadius);
    float body=smoothstep(5.947,6.183,p.y)*(1.-smoothstep(15.44,15.65,p.y));
    float extension=smoothstep(15.88,16.286,p.y)*(1.-smoothstep(17.737,18.61,p.y));
    // The fused seams along the lower barrel share a continuous bore.
    collar*=1.-.94*body;
    vec3 mantle=normalize(radial+vec3(.00001,0.,.00001));
    n=normalize(mix(n,mantle,body));
    reflected=reflect(-v,n);
    nv=abs(dot(n,v));
    float phase=atan(radial.x,radial.z);
    vec2 st=vec2(5.62*mantle.x+1.378*mantle.z,p.y*1.013+.649*mantle.z);
    float f=fbm(st);
    float grain=fbm(st*vec2(5.3,10.17));
    float a=fbm(st*vec2(.4,.61));
    vec3 env=localLight(p,reflected,.23);
    vec3 bend=refract(-v,n,.891);
    float rise=smoothstep(6.38,15.61,p.y);
    float clear=smoothstep(14.32,16.79,p.y);
    float slit=exp(-23.*abs(reflected.x-.325*reflected.z+.049*a));
    float led=exp(-32.*abs(reflected.x+.12*reflected.z+.346-.042*f));
    float rim=exp(-41.*abs(nd-.39-.028*f));
    float thickness=.713+.37*collar+.609*edge+.164*(f-.56);
    vec3 beer=exp(-vec3(.711,1.081,1.922)*thickness);
    vec3 scattered=localLight(p,bend,.354)*beer;
    float bounce=1.-smoothstep(.05,.56,abs(p.y-17.1));
    float hot=smoothstep(.678,.821,grain+.281*(f-.44));
    float particle=flecks(st*vec2(4.9,18.08),.058,.081);
    float caustics=waterLight(p);
    vec3 middle=vec3(.113,.082,.012)*(.63+.38*f+.36*grain+.14*caustics);
    middle=mix(middle,vec3(.104,.053,.02)*(.631+.372*f+.86*caustics),clear);
    middle*=.376+.652*rise+.44*bounce;
    middle*=1.-.63*edge-.28*collar;
    col=middle+scattered*(.384+.236*rise);
    col+=env*(.026+.143*pow(1.-nv,3.)+.039*slit);
    col+=vec3(.83,.623,.328)*(.013+.17*hot)*(.56*rim+.849*led+.6*slit);
    col+=vec3(.087,.069,.041)*hot*(.281+1.26*led);
    col+=vec3(.225,.166,.081)*rim*(.168+.174*a);
    col+=vec3(.123,.129,.112)*(.13+.54*slit)*(1.-rise);
    col+=vec3(.871,.744,.412)*particle;
    if(wall>.695)col=mix(col*(.34+.81*n.y*n.y)+vec3(.32,.25,.16)*glint(n,v,lightDir,.31,vec3(.031)),col,body);
    float seam=exp(-7.41*abs(p.y-14.16))+.841*exp(-17.82*abs(p.y-5.52));
    float bark=fbm(st*.462+.26*vec2(sin(phase*7.+p.y*.91),a));
    float dust=flecks(st*vec2(4.9,8.11),.033,.178);
    col*=.619-.231*edge+.56*(bark-.49)+.041*smoothstep(4.8,12.5,p.y);
    col*=.748+.269*smoothstep(.08,.97,nd);
    col+=vec3(.43,.358,.206)*slit*(.083+1.84*hot);
    col+=vec3(.133,.118,.061)*exp(-18.*abs(nd-.807-.1*grain-.087*a))*pow(bark,2.);
    col+=vec3(.951,.788,.496)*pow(saturate(1.87*(grain-.41)),5.)*led;
    col+=vec3(.542,.421,.178)*(seam*(.101+.291*hot)+dust);
    // A refracted ray through the amber airlift. Intersect the nearest
    // rising air bead from each staggered train inside the curved bore.
    // Beads share a speed and position at the top with the filter plume.
    float inward=dot(radial.xz,bend.xz);
    float ratio=max(.001,dot(bend.xz,bend.xz));
    float disk=inward*inward-ratio*(dot(radial.xz,radial.xz)-.558*.558);
    float travel=max(0.,(-inward-sqrt(max(.0,disk)))/ratio);
    vec3 entry=radial+bend*travel;
    vec3 insideNormal=normalize(vec3(entry.x,0.,entry.z)+.00001);
    vec3 rayInside=refract(bend,insideNormal,1.122);
    float openTube=step(.00001,disk)*step(.001,dot(rayInside,rayInside));
    float chord=clamp(-2.*dot(entry.xz,rayInside.xz)/max(.001,dot(rayInside.xz,rayInside.xz)),.04,2.37);
    float flicker=0.,weak=0.;
    for(int i=0;i<12;i++){
      float j=float(i)+.77;
      float offset=sin(j*64.691);
      float interval=1.91+.617*sin(j*7.1);
      float speed=1.989+.47*sin(j*3.772);
      float wave=j*7.617+clockTime*.97;
      vec2 track=(.119+.224*sin(j*1.138))*vec2(cos(j*2.4),sin(j*2.4));
      track+=.073*vec2(sin(wave),cos(.924*wave));
      vec3 bead=vec3(track.x,0.,track.y)-entry;
      float level=p.y+entry.y+dot(bead.xz,rayInside.xz)*rayInside.y;
      float z=mod(level-4.192-speed*clockTime+3.56*offset+.5*interval,interval)-.5*interval;
      bead.y=level-p.y-entry.y-z;
      float nearHit=dot(bead,rayInside);
      vec3 at=nearHit*rayInside-bead;
      at.y*=1.089;
      float radius=.014+.014*(1.+offset);
      float sd=length(at)-radius;
      float pass=openTube*smoothstep(.011,.163,nearHit)*(1.-smoothstep(.81*chord,chord,nearHit));
      float line=exp(-abs(sd)/.0087);
      vec2 span=normalize(vec2(-rayInside.z,rayInside.x)+1e-5);
      vec2 face=vec2(dot(at.xz,span),at.y);
      float spec=exp(-length(face-vec2(-.34,.54)*radius)/.0134);
      flicker+=pass*(line*(.19+.56*saturate(at.y*14.+.41))+2.31*spec);
      weak+=pass*(1.-smoothstep(.0,.009,sd));
    }
    col*=1.-min(.37,.39*weak);
    col+=vec3(.828,.589,.272)*flicker*(.079+.673*rise)*(1.-.77*collar)*(1.-.643*edge);
    vec3 bar=vec3(.923,.697,.36);
    float glow=exp(-28.*abs(phase-.027*sin(p.y*12.)-sign(phase)*2.24));
    float glint=exp(-86.*abs(nd-.834-.029*grain));
    float barlight=.457+.588*wave(vec2(.071*p.x+.41,p.y*.59));
    col+=bar*(glow*.174+glint*.269)*barlight*(.25+.64*rise);
    col+=vec3(.91,.889,.69)*smoothstep(.32,.851,abs(n.y))*collar*barlight*(.22+.16*f);
    float flank=smoothstep(.343,.941,nd);
    float amberFilm=.147+(.72+.167*grain)*flank;
    vec2 veinUv=vec2((nd+.057*a)*4.761+p.y*.071,p.y*1.4);
    float reed=fbm(veinUv+.61*vec2(f,bark));
    float growth=smoothstep(.443,.721,reed+.068*grain);
    float horizon=smoothstep(12.71,15.681,p.y)*smoothstep(.18,.516,1.-nd);
    float sleeve=exp(-38.*abs(p.y-15.673))+.53*exp(-19.*abs(p.y-16.492));
    col*=vec3(.702,.526,.309)*amberFilm;
    col*=1.-.36*horizon-.316*sleeve;
    col*=1.-.44*growth*body;
    col+=vec3(.119,.083,.013)*growth*(.76*edge+.257*rise)*body;
    col+=vec3(.514,.307,.171)*(1.-body)*(extension+.47)*(sleeve*.46);
    float flare=exp(-18.*abs(nd-.783-.028*f))+.316*exp(-59.*abs(nd-.988+.017*bark));
    col+=vec3(.433,.396,.329)*flare*(.016+.79*hot)*barlight;
    col*=1.-.27*edge*body;
    float band=exp(-27.*abs(nd-.782+.017*sin(.431*p.y+phase)));
    float gleam=exp(-94.*abs(nd-.786+.009*grain));
    float cut=exp(-48.*abs(nd-.972+.009*f));
    col+=vec3(.617,.497,.274)*(.16*band+.582*gleam+.112*cut)*(.31+.772*bark)*barlight;
    col*=1.-.43*collar*(1.-abs(n.y));
    col+=vec3(1.,.81,.473)*pow(saturate(1.39*weak*grain),5.)*.43*body;
    col*=1.-.24*smoothstep(14.72,17.29,p.y)-.38*smoothstep(17.27,18.97,p.y);
    col*=skyLight();
    #ifdef AIRLIFT
      // Refract a second time into the water-filled bore, pass the
      // bubbles, then solve the two exit intersections on the far wall.
      vec3 other=entry+chord*rayInside;
      vec3 innerNormal=-normalize(vec3(other.x,.00001,other.z));
      vec3 acryl=refract(rayInside,innerNormal,.891);
      float axisLength=max(.0001,dot(acryl.xz,acryl.xz));
      float dotAR=dot(other.xz,acryl.xz);
      float pathOut=(sqrt(max(.0,dotAR*dotAR+axisLength*(wall*wall-dot(other.xz,other.xz))))-dotAR)/axisLength;
      vec3 back=other+pathOut*acryl;
      vec3 backNormal=-normalize(vec3(back.x,.000001,back.z));
      vec3 rayOut=refract(acryl,backNormal,1.122);
      float transmit=openTube*step(.81,dot(rayOut,rayOut))*smoothstep(.12,.59,nd);
      if(transmit>.001){
        vec3 exitPoint=centre+back;
        vec4 clip=primaryVP*vec4(exitPoint,1.);
        vec4 pace=primaryVP*vec4(rayOut,0.);
        // Search the resolved background in clip space. A surface
        // in front of the pipe cannot be visible through the pipe.
        vec2 where=vec2(0.);
        float found=0.;
        float stepSize=.116;
        float depth=0.;
        float through=0.;
        for(int it=0;it<15;it++){
          vec4 sampleClip=clip+pace*depth;
          vec3 uv=.5+.5*sampleClip.xyz/max(.001,sampleClip.w);
          if(any(lessThan(uv.xy,vec2(.001)))||any(greaterThan(uv.xy,vec2(.999)))||sampleClip.w<=.01)break;
          float nearest=texture2D(sceneDepth,uv.xy).r;
          if(nearest>gl_FragCoord.z+.000003){
            where=uv.xy;
            through=depth;
            found=.43;
            if(nearest<uv.z+.000002){
              found=1.;
              break;
            }
          }
          depth+=stepSize;
          stepSize*=1.27;
        }
        vec2 dist=min(where,1.-where);
        found*=smoothstep(.0,.014,min(dist.x,dist.y));
        vec3 filtered=texture2D(sceneColor,where).rgb;
        vec2 offset=texel*vec2(.74+.162*through,.94);
        filtered=.432*filtered+.284*texture2D(sceneColor,where+offset).rgb+
          .284*texture2D(sceneColor,where-offset).rgb;
        filtered=min(filtered,vec3(2.621));
        filtered=mix(localLight(exitPoint,rayOut,.163)*skyLight(),filtered,found);
        vec3 dye=exp(-vec3(2.746,5.429,10.32)*(travel+pathOut));
        vec3 sheet=filtered*dye*(.324+.196*rise)*(.35+.65*body);
        float strength=transmit*(.861-.728*collar)*(.979-.676*saturate(weak));
        col=col*(1.-strength*.58)+sheet*strength;
      }
    #endif
    // Overlap of the moulded outer sleeves. The bright, round
    // arrises reflect the light rails across the top of the tank.
    float lower=step(4.768,p.y)*(1.-step(5.767,p.y));
    float upper=step(15.63,p.y)*(1.-step(18.725,p.y));
    float lowY=min(abs(p.y-4.89),abs(p.y-5.719));
    float capY=min(min(abs(p.y-16.588),abs(p.y-17.296)),abs(p.y-18.68));
    float sleeveY=min(min(lowY,capY),abs(p.y-15.759));
    float bandY=min(min(abs(p.y-16.494),abs(p.y-15.654)),min(abs(p.y-17.193),abs(p.y-4.812)));
    float optical=exp(-23.*abs(reflected.x-.098+.155*a));
    float stripSide=exp(-9.*abs(reflected.x-.48-.26*reflected.z+.12*f));
    float wrap=exp(-8.*abs(nd-.91-.01*grain))+.684*exp(-6.7*abs(nd-.578+.049*bark));
    float brush=.8+.073*(grain-.54)+.143*bark;
    float upLight=smoothstep(12.11,17.38,p.y);
    float silver=exp(-9.74*abs(p.y-5.297));
    float sleeveHeight=smoothstep(16.44,16.59,p.y)*(1.-smoothstep(17.09,17.233,p.y));
    vec3 bands=vec3(.496,.316,.144)*(.058*lower+.09*upper+.082*sleeveHeight);
    bands+=vec3(.266,.251,.199)*silver*(.128+.319*nd);
    bands*=brush*(.52+.48*wrap);
    bands+=vec3(.859,.819,.724)*exp(-65.*sleeveY)*(.031+2.981*optical+1.37*stripSide+.039*wrap);
    bands+=vec3(.932,.811,.627)*exp(-16.*sleeveY)*(.011+.043*wrap+.076*stripSide);
    bands+=vec3(.697,.741,.922)*exp(-26.*abs(p.y-18.403))*(.037+.981*stripSide+.82*optical);
    float backlit=.12+.67*rise;
    bands+=vec3(.862,.823,.679)*(.081*stripSide+.093*optical)*(.31+.68*upLight)*(.24+brush*brush);
    bands+=vec3(.254,.192,.101)*(.036+.25*stripSide)*body*(.286+.714*backlit)*brush;
    col*=1.-.679*exp(-32.*bandY);
    col+=bands*skyLight()*(.25+.75*flank);
    float barrelFace=dot(normalize(v.xz+vec2(.00001)),vec2(-mantle.z,mantle.x));
    float sash=barrelFace-.31+.036*a+.023*f;
    float bridge=exp(-27.*abs(sash))*(.216+.784*rise);
    float secondBridge=exp(-25.*abs(sash+.69));
    float crown=exp(-8.*abs(p.y-15.258));
    float tip=exp(-14.*abs(p.y-16.018));
    float flood=smoothstep(16.716,17.283,p.y);
    float tri=abs(fract(p.y*6.321+.02*a+.1*nd)-.5);
    float rails=exp(-9.8*tri)*flood*(.183+.663*exp(-3.1*abs(p.y-17.644))+.093*barlight);
    vec3 glassLit=vec3(.96,.924,.824)*(.13*bridge+.081*secondBridge)*rise*brush;
    glassLit+=vec3(1.,.931,.847)*(bridge+secondBridge)*(.482*crown+.35*tip);
    glassLit+=vec3(.978,.657,.273)*.6*exp(-9.*abs(barrelFace-.089))*(tip+.47*crown);
    glassLit+=vec3(.934,.924,1.018)*rails*(.084*wrap+.846*optical+.476*stripSide);
    float jointCast=smoothstep(16.33,16.52,p.y)*(1.-smoothstep(17.059,17.32,p.y));
    float notch=exp(-16.*abs(barrelFace+.932));
    glassLit+=vec3(.216,.148,.094)*(.048+.49*jointCast)*notch;
    float droplet=exp(-15.*abs(barrelFace+.09))*exp(-23.*abs(p.y-15.965));
    glassLit+=vec3(3.756,1.492,.273)*droplet;
    col+=glassLit*skyLight();
    if(p.y<4.77)col*=.173;
  }
  #endif
  #ifdef SHRIMP
    // Thin shell features fall below a pixel at pane distances. Carry
    // the average amber absorption into that footprint, reserving the
    // strongest sheen for a few curved patches of the dorsal stripe.
    float distant=smoothstep(7.4,24.,distance(cameraPosition,p));
    if(m==18.){
      col*=mix(.72,.297,distant);
      emit*=mix(1.,.287,distant);
    }else if(m==17.||m==21.){
      float curve=uvs.y*6.2831853;
      float ridge=pow(saturate(cos(curve)),21.);
      float crest=smoothstep(.16,.893,cos(curve));
      float cheek=1.-smoothstep(.11,.683,cos(curve));
      float sunstripe=exp(-26.*abs(cos(curve)-.771));
      float fleck=.5+.5*cos(23.12*P.x+uvs.y*4.+variation);
      float window=smoothstep(.293,.791,n.y)*smoothstep(.197,.661,nv);
      float gold=1.-.48*variation;
      col*=mix(vec3(1.),mix(vec3(.547,.546,.171),vec3(.735,.68,.237),crest),distant);
      col.g*=1.+.217*gold*gold*distant;
      emit*=1.-.793*distant;
      if(m==17.){
        float scatter=soft*(.428+.53*sun+.655*energy.a);
        col+=vec3(.388,.237,.01)*cheek*(.286+scatter)*distant;
        col+=vec3(.127,.079,.023)*ridge*distant;
        col+=vec3(1.,.94,.741)*window*(.037+.207*sunstripe+1.71*pow(fleck,21.)*smoothstep(-.07,.618,cos(curve)))*distant;
        float gut=length(vec2(P.x+.39,P.y-.127)*vec2(9.47,22.07));
        float vitellus=length(vec2(P.x-.274,P.y-.145)*vec2(8.24,18.7));
        float patches=smoothstep(.11,.69,cos(curve))*(1.-smoothstep(.2,1.09,min(gut,vitellus)));
        col=mix(col,vec3(.402,.361,.158)*(.72+.47*scatter),.671*patches*distant);
        opacity=mix(opacity,min(.962,opacity+.26),distant);
      }
    }else if(m==19.||m==20.){
      if(m==19.&&uvs.z==4.&&uvs.w>.5){
        float stripe=pow(abs(uvs.x),6.);
        float glisten=exp(-11.*abs(reflected.y-.837));
        float pigment=smoothstep(.012,.083,ink.r-ink.g);
        col*=mix(vec3(.873,.946,.937),vec3(.908,.764,.573),pigment)*(.811+.19*nv-.204*smoothstep(.67,.92,uvs.y));
        col+=vec3(.081,.086,.061)*skyLight()*(1.-pigment)*(.653+.214*stripe);
        col+=skyLight()*vec3(.539,.486,.331)*(.182+.652*stripe)*glisten;
      }
      col*=mix(vec3(1.),vec3(.775,.829,.766),distant);
      opacity+=((uvs.z==3.||uvs.z==4.)?.12:-.126)*distant;
    }
  #endif
  #if !defined(CREATURE) && !defined(SHRIMP)
    // A very short range contact shadow. World distance also gives
    // separation along the surface normal, so a lifted foot fades.
    if(contactCentre.w>0.){
      vec3 rel=(p-contactCentre.xyz)*contactCentre.w;
      if(dot(rel,rel)<.914){
        float joint=0.;
        for(int i=0;i<10;i++){
          vec3 r=(p-contactTips[i])*contactCentre.w;
          float d=dot(r,r);
          joint+=.681/(1.+4216.*d)*(1.-smoothstep(.0004,.0049,d));
        }
        float occlusion=1.-min(.789,joint);
        col*=occlusion;
        head*=occlusion;
        emit*=occlusion;
      }
    }
  #endif
  #ifdef CARAPACE
    // The front cuticle is a curved entrance to a volume of tissue.
    // Estimate its chord from the elliptical cross section and viewing
    // angle. Refract only the light from behind the animal, never a
    // nearer leaf, hand or tendril. A short absorption path keeps the
    // thin margins and undersides transparent.
    vec2 uv=gl_FragCoord.xy*texel;
    float sceneZ=texture2D(sceneDepth,uv).r;
    if(sceneZ+.000004<gl_FragCoord.z)discard;
    float crown=cos(uvs.y*6.2831853);
    float rad=mix(uvs.w,uvs.z,crown*crown)*animalSize;
    float eta=m==17.?.957:.966;
    float angle=sqrt(max(0.,1.-eta*eta*(1.-nv*nv)));
    float path=clamp(1.78*rad*angle*inversesqrt(max(.144,1.-.83*alongBody*alongBody)),0.,.57);
    vec3 inside=refract(-v,n,eta);
    vec4 projected=primaryVP*vec4(p+path*inside,1.);
    vec2 offset=clamp(.5+.5*projected.xy/projected.w-uv,vec2(-.023),vec2(.023));
    vec2 ray=uv+offset;
    if(texture2D(sceneDepth,ray).r<gl_FragCoord.z-.000004)ray=uv;
    vec3 background=texture2D(sceneColor,ray).rgb;
    vec3 absorption=m==17.?vec3(.26,1.29,6.38):vec3(.732,.643,1.295);
    background*=exp(-absorption*path);
    float skin=clamp(opacity*(.697+min(.28,path*1.58)),.077,.89);
    float reflectance=.012+.572*pow(1.-nv,3.1);
    vec3 tissue=mix(background,col+head,skin);
    vec3 surface=tissue+emit*(.36+.64*reflectance+.42*skin);
    gl_FragColor=vec4(max(vec3(0.),surface),1.);
  #else
    gl_FragColor=vec4(max(vec3(0.),col+emit+head),clamp(opacity*coverage,0.,1.));
  #endif
  #endif
}
`
export const lens=/* glsl */`
uniform sampler2D lensGrid;
uniform vec4 frameSize;
uniform float lensIndex,strength;
vec2 offsetAt(vec2 f){
   vec2 dim=vec2(textureSize(lensGrid,0))*vec2(1.,.25);
   vec2 j=(clamp(f,0.,1.)*(dim-1.)+.5)/dim;
   return texture2D(lensGrid,vec2(j.x,(j.y+lensIndex)*.25)).rg;
}
`
export const wallVertex=lens+mitre+/* glsl */`
centroid varying vec3 p;
varying float tide,optic,crest;
flat varying float plane;
uniform float clockTime;
uniform vec3 drift;
void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 vec3 q=p;
 // Box faces share positions at the joint, but have separate
 // normals. Keep the face ID constant at multisample edges.
 plane=normal.y>.5&&abs(p.y-19.42)<.001?2.:abs(normal.x);
 tide=0.;crest=0.;
 // Keep the contact line of a floating object continuous through the
 // glass. Let the distant vanishing-line adjustment taper away there.
 float freeSurface=smoothstep(.86,6.94,length(p.xz-drift.xz));
 if(p.y>19.419 && p.y<19.421){
   float f=clockTime*.87;
   float slope=.032*sin(p.x*2.68+f+p.z*.63)+.051*sin(1.41*p.z+.95*p.x-f);
   float a=smoothstep(.09,1.22,min(15.-sign(cameraPosition.x)*p.x,10.-sign(cameraPosition.z)*p.z));
   q.y+=(slope-.085)*a*freeSurface;
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
 optic=(p.y<=19.421&&p.y>=0.)?.5*endCorrection(p):0.;
 gl_Position.x+=2.*optic*gl_Position.w;
 if(p.y>19.419 && p.y<19.421 && strength>.001){
   // The free surface is level. Use its own measured vanishing line
   // through the glass, independent of the submerged subjects.
   vec2 size=frameSize.xy;
   vec2 f=.5+.5*gl_Position.xy/(gl_Position.w*frameSize.zw);
   bool side=lensIndex==1.||lensIndex==2.;
   float nearZ=side?1.-sign(cameraPosition.x)*p.x/15.:1.-sign(cameraPosition.z)*p.z/10.;
   float along=clamp(nearZ*.5,0.,1.);
   float span=lensIndex==0.?115.:lensIndex==1.?124.:lensIndex==2.?119.:106.;
   float rim=side?26.:29.;
   float height=span*along;
   if(lensIndex==0.)height+=5.*along;
   if(lensIndex==1.)height+=23.*along*smoothstep(.737,.833,f.x);
   if(lensIndex==2.)height+=21.*along;
   if(lensIndex==1.){
     float left=smoothstep(.478,.686,f.x)*(1.-smoothstep(.744,.933,f.x));
     float rise=135.*(1.-exp(-2.26*along))/.89565;
     height=mix(height,rise,left);
     tide=(height-124.*along)*.23077*strength;
   }
   float yy=1.-(rim+height+2.9*sin(.732*(p.x+p.z)+.3*clockTime)*along)/size.y;
   vec2 desired=vec2(f.x,yy);
   for(int k=0;k<3;k++){
     float delta=desired.x+offsetAt(desired).x/size.x-f.x;
     desired.x-=clamp(delta,-.04,.04);
   }
   float y=yy+offsetAt(desired).y/size.y;
   // Optical depth of the ripple. Interpolate at the very short ray
   // to the drifting snip, where the normal vanishing line breaks down.
   float physical=1.-f.y+offsetAt(f).y/size.y;
   float depth=mix(physical*size.y-rim,height,freeSurface);
   crest=((depth/span)-along)*(side?30.:20.)*strength;
   gl_Position.y+=2.*(y-f.y)*strength*frameSize.w*gl_Position.w*freeSurface;
 }
}
`
export const wall=common+/* glsl */`
uniform sampler2D reflection,leftGlass,rightGlass,currentTop,floatMirror;
uniform sampler2D backGlass,frontGlass;
uniform mat4 mirrorVP,leftVP,rightVP,floatVP,backVP,frontVP;
uniform vec3 glassAxis,mirrorSide,drift;
uniform vec4 ripples[10];
centroid varying vec3 p;
varying float tide,optic,crest;
flat varying float plane;
float lineProfile(float r,float width){return exp(-abs(r)/width);}
vec2 projectMirror(mat4 vp,vec3 pos){
 vec4 hit=vp*vec4(pos,1.);
 return hit.xy/hit.w*.5+.5;
}
float insideMirror(vec2 uv){
 vec2 d=min(uv,1.-uv);
 return smoothstep(0.,.023,min(d.x,d.y));
}
// Small gas beads and diatoms on the inner wall, fixed to the
// glass. Integrate the rim when its diameter falls below a pixel.
vec3 wetPane(vec3 col,vec2 q,float angle){
  vec2 chart=vec2(q.x+.158*q.y,q.y)*4.6;
  vec2 coord=floor(chart);
  vec2 seed=textureLod(grain,(mod(coord,512.)+.5)/512.,0.).rg;
  vec2 d=fract(chart)-(.22+seed*.56);
  float shape=fract(dot(seed,vec2(29.79,97.12)));
  float r=.022+.076*shape*shape*shape;
  float pixel=max(.0008,.54*length(fwidth(chart)));
  float fade=smoothstep(.876,.991,fract(seed.x*79.+seed.y*14.38))*min(1.,r*r/(pixel*pixel));
  float radius=length(d);
  float dark=1.-smoothstep(max(0.,r-pixel),r+pixel,radius);
  float edge=1.-smoothstep(.0,pixel+.27*r,abs(radius-.83*r));
  float high=1.-smoothstep(0.,.48*r+pixel,length(d-vec2(-.31,.44)*r));
  float lower=1.-smoothstep(0.,.31*r+pixel,length(d-vec2(.26,-.673)*r));
  float ring=edge*(.19+.147*angle);
  col*=1.-.62*dark*fade;
  return col+skyLight()*vec3(.931,.983,1.)*fade*(ring+1.51*high+.39*lower);
}
vec3 backing(vec3 point){
  vec2 q=vec2(point.x+point.z,point.y);
  float a=fbm(q*.29);
  float b=fbm(.28*q+.144*a);
  // Filter housing and frame cast soft shade across the panels.
  // Blend across corners so the caustics run round without a jump.
  float endWall=smoothstep(10.65,15.,-point.x);
  float frontWall=smoothstep(5.27,10.,point.z);
  float backWall=smoothstep(4.43,10.,-point.z);
  float east=smoothstep(8.85,15.,point.x);
  float light=smoothstep(.38,15.,point.y);
  float lateral=max(15.-abs(point.x),10.-abs(point.z));
  vec3 paper=mix(vec3(.037,.049,.026),vec3(.277,.304,.317),light);
  paper*=1.-.245*(1.-smoothstep(.28,6.42,lateral));
  paper+=vec3(.153,.184,.196)*(b-.5);
  // Ripples focus a band on the background. The caustics soften away
  // from this focal plane and split into faint cyan and warm fringes.
  vec2 uv=vec2(q.x,q.y*.643)*.138;
  uv+=vec2(.0091,-.0058)*clockTime+.031*sin(uv.yx*6.2+.41*clockTime)+.018*vec2(b,a);
  vec2 axis=vec2(.0021,.001);
  vec3 bands=vec3(textureLod(grain,uv+axis,2.83).b,textureLod(grain,uv,2.78).b,textureLod(grain,uv-axis,2.88).b);
  bands+=.455*textureLod(grain,uv.yx*.87-.005*clockTime,2.94).a;
  bands+=.21*textureLod(grain,uv.yx*1.69+.076*a-.01*clockTime,3.67).b;
  float focal=15.274-.68*endWall+.23*east-.18*frontWall;
  float band=exp(-.389*pow(abs(point.y-focal+.254*sin(q.x*.39)),2.));
  paper+=vec3(.301,.339,.348)*bands*(.069+(1.234+.42*frontWall)*band)*smoothstep(.214,4.8,lateral);
  paper+=vec3(.157,.168,.203)*band*(.108+.23*b);
  // Dye is applied to both direct and scattered returns, weighted by
  // the fraction of the path that exits through the tinted panel.
  vec3 dye=vec3(1.);
  dye+=backWall*vec3(.161,.136,.105);
  dye-=east*vec3(.157,.134,.146);
  dye-=frontWall*vec3(.391,.302,.354);
  vec3 westTint=mix(vec3(.482,.571,.55),vec3(.653,.781,.74),smoothstep(.11,8.76,-point.z));
  westTint+=vec3(.104,.121,.119)*smoothstep(16.751,18.219,point.y);
  dye=mix(dye,westTint,endWall);
  dye+=vec3(.201,.268,.24)*frontWall*endWall;
  dye-=vec3(.07,.095,.088)*backWall*east;
  paper*=mix(vec3(1.),dye*(.921+.20*a+.079*(b-.5)),sideView);
  paper*=.845+.155*smoothstep(0.,1.72,19.41-point.y);
  paper+=vec3(.1,.132,.107)*smoothstep(19.33,19.412,point.y);
  return paper;
}
// Direction from the water into the air. The boundary of Snell's
// window carries a steep Fresnel ramp. Average it over the pixel cone
// so a moving capillary wave does not switch the outside world on/off.
vec3 upward(vec3 point,vec3 ray,vec3 n,vec3 mirror,vec2 ripple){
  const float index=1.333;
  float incoming=clamp(-dot(ray,n),0.,1.);
  float transmitted=1.-index*index*(1.-incoming*incoming);
  float width=clamp(fwidth(transmitted)*.661+.096,.092,.224);
  float window=smoothstep(-width,width,transmitted);
  float cap=sqrt(max(.0007,.5*(transmitted+sqrt(transmitted*transmitted+.29*width*width))));
  float rs=(index*incoming-cap)/(index*incoming+cap);
  float rp=(incoming-index*cap)/(incoming+index*cap);
  float fresnel=.5*(rs*rs+rp*rp);
  vec3 exiting=index*ray+(index*incoming-cap)*n;

  // Two recessed strips in a long anodised housing. Match the span,
  // separation, emitting width and optical height in transport.hpp.
  vec2 q=point.xz+.923*exiting.xz/max(exiting.y,.049);
  q.y-=1.27;
  vec2 foot=clamp(.61*fwidth(q),.002,.48);
  vec3 air=vec3(0.);
  if(window>.0001){
    vec2 ab=abs(q);
    float axial=ab.x;
    float crosswise=abs(ab.y-2.92);
    float finish=1.-smoothstep(13.83-foot.x,13.83+foot.x,axial);
    float exterior=crosswise-.756;
    float corner=length(max(vec2(axial-14.01,exterior+.113),0.))-.113;
    float housing=1.-smoothstep(-foot.y,foot.y,corner);
    float support=1.-smoothstep(.058,.093+foot.x,abs(axial-13.96));
    vec3 aluminium=vec3(0.);
    if(housing>.0001){
      float well=1.-smoothstep(.457-foot.y,.457+foot.y,crosswise);
      float gap=.56;
      float slot=abs(fract(q.x/gap+.5)-.5)*gap;
      float spot=length(vec2(slot,crosswise));
      float chip=1.-smoothstep(.076-foot.x,.16+foot.x,spot);
      chip=mix(chip,.212,smoothstep(.09,.347,foot.x));
      float prism=1.-smoothstep(.377-foot.y,.431+foot.y,crosswise);
      float core=exp(-10.94*crosswise);
      float hairline=exp(-abs(crosswise-.614)/(.009+foot.y));
      float bead=exp(-abs(crosswise-.486)/(.016+foot.y));
      aluminium=vec3(.106,.149,.166)*(.81+.213*ripple.y+.22*cap);
      aluminium*=1.-.568*hairline;
      aluminium+=vec3(.372,.467,.489)*(bead+.482*support);
      aluminium*=1.-.636*well;
      float edgeLight=exp(-2.214*abs(crosswise-.472))*.144;
      aluminium+=vec3(.538,.645,.723)*edgeLight;
      // The prismatic lens breaks up the centre line. Chips behind
      // the silicone fill are brighter and a little warmer than gaps.
      float dots=1.-smoothstep(.19,.256+foot.x,slot);
      float lens=exp(-16.41*abs(crosswise-.271));
      float chipLight=9.71*chip+3.5*core*(.143+.857*dots);
      float lamp=finish*prism*(.179+chipLight+.331*lens);
      aluminium+=vec3(.413,.516,.54)*exp(-93.16*abs(crosswise-.538));
      aluminium*=.891+.132*textureLod(grain,(vec2(q.x*7.3,q.y*49.72)+.5)/512.,0.).r;
      aluminium+=mix(vec3(.838,1.015,1.121),vec3(1.09,1.021,.861),step(.0,q.y))*lamp;
    }

    // Behind the suspension bars is the luminous ceiling of the room.
    // Long, softened skylights have a much lower luminance than the LEDs.
    vec2 roof=point.xz+13.64*exiting.xz/max(exiting.y,.054);
    float skylight=1.-smoothstep(3.59,4.835,abs(roof.x+6.32));
    float opening=1.-smoothstep(11.97,14.08,abs(roof.y+.71));
    float glow=skylight*opening;
    vec3 room=mix(vec3(.191,.263,.271),vec3(.513,.684,.755),cap);
    float rib=exp(-1.63*abs(roof.y-2.36))+.76*exp(-1.41*abs(roof.y+8.52));
    room+=vec3(.631,.743,.758)*glow*(1.-.889*rib);
    room+=.052*(textureLod(grain,(q*.72+.5)/512.,0.).r-.474);
    room*=.914+.152*textureLod(grain,(roof*.173+.5)/512.,0.).r;
    room*=1.-.087*exp(-1.71*abs(roof.y-10.31));
    float endBevel=1.-smoothstep(.09,.11+foot.x,abs(axial-13.96));
    vec3 bracket=vec3(.157,.211,.21)+vec3(.239,.267,.311)*support;
    room=mix(room,bracket,endBevel*(1.-smoothstep(2.93,3.37,ab.y)));
    room+=vec3(.131,.191,.212)*finish*exp(-1.037*abs(exterior));
    air=mix(room,aluminium,housing)*skyLight();
  }
  // The long path through the far pane takes a slight green cast.
  vec3 colour=mix(mirror*vec3(.939,.986,1.),air,window*(1.-fresnel));
  float ring=exp(-3.3*abs(transmitted));
  colour+=vec3(.048,.114,.108)*ring*skyLight();
  // Grazing waves catch the opposite housing as paired bright rims.
  float narrow=abs(ripple.y+.216*ripple.x);
  float spread=clamp(.42*fwidth(narrow),.003,.38);
  float ridge=exp(-abs(narrow-.47)/(.018+spread))*(.018/(.018+spread));
  float glint=exp(-17.13*abs(ripple.x-.16));
  float light=wave(.916*point.xz+vec2(.086,-.127)*clockTime);
  float returnLight=smoothstep(.29,.91,light);
  float glimmer=.237*ridge+.836*glint+ring*.361;
  float sun=glimmer*glimmer*returnLight;
  colour+=vec3(.391,.471,.431)*skyLight()*ridge*(.033+.093*ring+.623*sun);
  colour+=vec3(.286,.331,.284)*skyLight()*sun;
  colour+=vec3(.251,.327,.301)*skyLight()*glint*ring*(.22+.817*returnLight);
  colour*=.922+.155*smoothstep(-.432,.417,ripple.y);
  float seam=min(15.-abs(point.x),10.-abs(point.z));
  float rim=lineProfile(seam-.171+.19*ripple.x,.034);
  colour+=vec3(.126,.217,.198)*rim*skyLight();
  colour+=vec3(.028,.036,.029)*pow(saturate(.641+.811*ripple.x-.404*ripple.y),4.)*skyLight();
  vec2 drift=point.xz+vec2(.069,-.028)*clockTime+.024*ripple;
  return wetPane(colour,drift,1.-incoming);
}
void main(){
  vec3 ray=normalize(p-cameraPosition);
  float t=clockTime;
  // The polished glass rim is hollow. Its lower face never spans
  // the open water, even at the oblique limit of a calibrated lens.
  if(p.y>19.421&&p.y<19.424)discard;
  // The upper bevel is an open rectangle. The construction box has
  // a cap, which becomes visible through steep off-axis objectives.
  if(p.y>20.022&&abs(p.x)<14.999&&abs(p.z)<9.999)discard;
  // The eye is below the water line. A shifted perspective can project
  // the far edge of the upper pane through the submerged wall.
  if(sideView>.5&&p.y>19.421&&dot(cameraPosition.xz,p.xz)<0.)discard;
  if(p.y>19.421||p.y<.012){
    // Both interfaces of the thick polished top and bottom panes.
    float top=step(19.,p.y);
    float s=top>.5?p.y-19.42:p.y+.329;
    float x=p.x+p.z;
    float wav=fbm(vec2(x*1.68,s*10.9));
    float led=fbm(vec2(x*.419,s*1.4));
    float err=wave(vec2(x*17.1,s*33.1));
    s+=(wav-.5)*.061+.018*sin(2.27*x)*led+.008*sin(x*.39);
    float bands=wave(vec2(x*.93,s*26.11));
    float rimRipple=wave(vec2(.691*x+.171*led,2.867*s-.13*x));
    vec3 col;
    if(top>.5){
      float m=smoothstep(.16,.228,s);
      vec3 tint=mix(vec3(.085,.103,.033),vec3(.219,.272,.321),m);
      col=tint*(.382+.512*led+.523*wav+.203*rimRipple+.188*(err-.5));
      col+=vec3(.19,.271,.317)*(bands-.47)*(.18+.7*led);
      float glint=pow(max(.0,led-.203),1.72);
      col+=vec3(1.71,1.85,2.07)*lineProfile(s-.135,.031)*(.024+.58*wav+.827*rimRipple);
      col+=vec3(.63,.75,1.03)*lineProfile(s-.202,.039)*(.011+.084*led+4.13*glint);
      col+=vec3(.93,.947,.94)*lineProfile(s-.087,.012)*(.194+1.264*bands);
      col+=vec3(.83,1.04,.967)*lineProfile(s-.5,.021)*(.061+1.57*glint+.22*err);
      col+=vec3(.69,.714,.478)*lineProfile(s-.052,.031)*(.062+1.217*rimRipple);
      col+=vec3(.78,.802,.889)*lineProfile(s-.169,.11)*pow(saturate(1.317*rimRipple-.21),3.);
      col+=vec3(.931,1.011,1.213)*pow(saturate(1.196*bands-.101),4.)*pow(saturate(1.362*wav-.068),6.);
      col+=vec3(.197,.22,.237)*pow(saturate(1.7*err-.54),4.)*mix(.18,.614,m);
      col*=.397+.69*led+.138*wav;
      float slant=.035*sin(.714*x+.32*wav);
      float line=.136+slant+.026*(rimRipple-.5);
      float ribbon=exp(-pow(abs((s-line)/.034),2.));
      col*=.471+.56*smoothstep(.074,.147,s);
      col+=vec3(1.574,1.887,2.32)*ribbon*(.31+1.413*led);
      col+=vec3(.058,.067,.078)*pow(saturate(1.92*err-.617),4.)*(.48+led);
      col+=vec3(.011,.077,.041)*smoothstep(.47,.542,s);
      col*=1.-.62*lineProfile(s-.044,.033);
      col*=1.+.75*smoothstep(.52,.93,abs(ray.x));
      col+=vec3(1.67)*pow(max(.0,err-.16),6.)*lineProfile(s-.26,.057);
      // At the front end the polished lip of the holder rests directly
      // against this pane. Its air gap splits the reflected light strip.
      if(p.x< -11.822&&p.z>9.972){
        float run=p.x+14.94;
        float facing=smoothstep(.718,.93,abs(ray.z));
        float face=(1.-smoothstep(2.736,3.109,run))*facing;
        float rim=min(abs(run-.012),abs(run-2.776));
        float air=s+.027*(err-.485)+.017*(wav-.5);
        float neck=lineProfile(rim,.062);
        float gap=lineProfile(air-.404,.046+.029*led);
        vec3 c=mix(col*.19,vec3(.071,.086,.077),.152);
        c+=vec3(.324,.377,.405)*(.183+.51*led)+vec3(.359,.413,.463)*lineProfile(s-.511,.017);
        c*=1.-.978*gap;
        c+=vec3(.84,.96,1.16)*(.434+.783*bands)*lineProfile(air-.268,.033);
        c+=vec3(.286,.344,.143)*lineProfile(air-.119,.03);
        c=mix(c,vec3(.031,.047,.006),.89*(1.-smoothstep(.046,.163,s)));
        c*=1.-.874*neck;
        c+=vec3(1.317,1.433,1.659)*(.231+err)*lineProfile(rim-.069,.022);
        col=mix(col,c,face);
      }
    }else{
      col=vec3(.004,.109,.097)*(.42+.92*led+.53*wav);
      col+=vec3(.343,.913,.719)*lineProfile(s-.278,.026)*(.27+1.041*led);
      col+=vec3(.009,.14,.093)*lineProfile(s-.122,.047);
      col+=vec3(.043,.416,.381)*lineProfile(s-.062,.012);
      col+=vec3(.327,.883,.741)*lineProfile(s-.169-.061*(wav-.5),.027)*led;
      col+=vec3(.113,.137,.178)*pow(saturate(bands*1.427-.327),3.);
      col+=vec3(.231,.34,.282)*lineProfile(s-.322,.008);
    }
    gl_FragColor=vec4(max(vec3(.0),col*skyLight()),1.);
    return;
  }
  vec3 col;
  if(plane>1.5){
    vec2 s=p.xz;
    vec2 surface=s+vec2(tide,0.);
    // Superposed short waves and the wake of ejected air. Perturb the
    // reflected ray rather than shifting an image by a constant offset.
    vec2 w=vec2(wave(surface*.61+t*.33),wave(surface.yx*.81-t*.38))-.5;
    w+=.27*sin(vec2(2.51,4.13)*surface+t+sin(1.38*surface.yx-t*.57));
    w+=.11*cos(6.6*surface.yx+.52*surface-1.12*t);
    vec3 flow=(texture2D(currentTop,s/vec2(30.,20.)+.5).rgb*255.-128.)/127.;
    w+=flow.xy*.76+.6*flow.z*sin(s.yx*5.41+t*2.3);
    float d=length(s-vec2(7.55,-7.27));
    w+=.21*sin(9.41*d-5.81*t)*exp(-.234*d);
    for(int i=0;i<10;i++){
      vec4 e=ripples[i];
      float age=t-e.z;
      vec2 a=s-e.xy;
      float r=length(a);
      float u=r-age*2.21;
      float f=exp(-13.*u*u)*max(0.,1.-age)*e.w;
      w+=a/max(r,.001)*sin(u*21.)*f;
    }
    if(sideView<.5){
      vec2 crests=sin(mat2(13.73,-1.95,2.66,16.93)*s+vec2(1.837,-2.427)*t+w.yx*1.328);
      vec2 capillary=cos(mat2(-6.417,14.221,11.714,9.011)*s+vec2(1.527,-1.659)*t);
      w=1.43*w+.094*crests+.0671*capillary;
    }
    vec3 waveNormal=normalize(vec3(.086*w.x,-1.,.088*w.y));
    vec3 v=reflect(ray,waveNormal);

    vec2 uv=projectMirror(mirrorVP,p+v*mix(4.,12.,sideView));
    float second=0.,layer=0.;
    if(sideView>.5){
      // At a grazing angle the aquarium lid and its meniscus magnify
      // the last few centimetres of the mirror. Calibrate the angular
      // span against the crowns, foam and air outlet. Warp the real
      // mirror projection so that moving subjects are reflected too.
      vec2 extent=abs(normalize(cameraPosition.xz));
      float xfac=smoothstep(.24,.92,extent.x);
      float right=smoothstep(-.65,.65,cameraPosition.x/65.);
      float back=1.-smoothstep(-.61,.61,cameraPosition.z/62.);
      float sponge=smoothstep(-2.,4.,s.x);
      float along=clamp(.5-.5*mix(s.y*sign(cameraPosition.z)*.1,s.x*sign(cameraPosition.x)/15.,xfac),0.,1.);

      vec2 a=mix(vec2(.477,.297),vec2(.632,.487),sponge);
      vec2 b=mix(vec2(.543,.359),vec2(.824,.613),sponge);
      float leftCrown=smoothstep(-8.12,-5.34,s.y)*(1.-smoothstep(-4.,-1.82,s.y));
      vec2 c=mix(vec2(.431,.251),vec2(.527,.428),smoothstep(-5.33,-1.87,s.y));
      c=mix(c,vec2(.695,.281),leftCrown);
      vec2 straight=projectMirror(mirrorVP,p);
      float endShade=smoothstep(.54,.831,straight.x);
      float outletZone=1.-smoothstep(.402,.491,straight.x);
      vec2 d=mix(vec2(.339,.188),vec2(.214,.09),endShade);
      d=mix(d,vec2(.736,.471),outletZone);
      vec2 optics=mix(mix(a,b,back),mix(c,d,right),xfac);
      float fixedLens=smoothstep(.831,.98,max(extent.x,extent.y));
      // The short capillary train shears the reflection along the
      // waterline. The direction relative to the viewer matters. At a
      // shallow angle, transverse waves warp it far more than the swell.
      vec2 facing=normalize(cameraPosition.xz);
      float shear=dot(facing,w.yx*vec2(-1.,1.));
      float pitch=dot(facing,w);
      float tune=sin(along*63.71+dot(s,vec2(.38,.44))-t*2.13);
      float curl=wave(vec2(dot(s,facing.yx*vec2(1.,-1.))*.58,along*42.8-t*.384));
      float still=1.-smoothstep(-.13,.31,along);
      float leftEdge=(1.-smoothstep(-7.9,-3.1,s.y))*(1.-right)*xfac;
      uv.x-=.064*leftEdge*fixedLens;
      float cleanEnd=smoothstep(.627,.742,straight.x)*(1.-smoothstep(.742,.891,straight.x));
      uv.x-=.016*cleanEnd*fixedLens*(1.-right)*xfac;
      float brim=wave(vec2(dot(s,facing.yx*vec2(1.,-1.))*.37,along*22.-t*.78));
      float roughness=wave(vec2(33.23*along-t*.414,.073*(s.x+s.y)));
      float flicker=(brim-.5)*.461+.531*(roughness-.5);
      float amplitude=.085+.411*still+.213*sponge+.566*xfac+.145*back;
      amplitude*=1.-.42*xfac*right*(1.-outletZone);
      amplitude*=1.-.55*leftCrown*xfac*(1.-right);
      amplitude*=1.-.324*(1.-xfac);
      uv.y=mix(uv.y+.141,mix(optics.x,optics.y,along),fixedLens);
      uv.y+=(.0068*sin(.97*(s.x+s.y*.37)+t*.44)+.0051*shear+.019*pitch+.0043*tune+.047*flicker)*amplitude;
      uv.x+=(.0178*shear+.0072*pitch+.0189*(curl-.5)+.0047*tune+.046*flicker)*amplitude;
      // At the rear airlift, an aerated film returns two distinct
      // glints. The steeper wave slopes reflect the tops of the ferns.
      // The plume is just below the rippling film. It returns on a
      // shorter path than the sponge, with much less horizontal shear.
      vec2 vent=projectMirror(mirrorVP,vec3(7.55,19.34,-7.27));
      vec3 rail=vec3(7.55,19.34,-7.27)+vec3(.65*facing.y,0.,-.65*facing.x);
      float tubeWidth=abs(projectMirror(mirrorVP,rail).x-vent.x);
      vec2 direct=straight;
      // Match the correction of the pane edges at both end faces.
      direct.x-=optic;
      uv.x-=optic*(1.-xfac)*.682;
      float lens=abs(direct.x-vent.x)/max(.0001,tubeWidth);
      float shortVent=xfac*right;
      float cover=(1.-xfac+shortVent)*fixedLens;
      uv.x-=.032*shortVent*fixedLens*exp(-91.*(direct.x-.426)*(direct.x-.426));
      float outlet=1.-smoothstep(1.032,1.226,lens+.116*flicker+.063*tune);
      float nearWave=1.-smoothstep(1.105,2.316,lens);
      // Two traveling trains with different propagation speeds. Their
      // short wavelengths bunch where they cross above the outlet.
      float longitude=dot(s,facing.yx*vec2(1.,-1.));
      float surge=sin(38.26*along-3.518*t+.523*longitude+.274*shear);
      float thrum=sin(57.4*along-3.01*t+1.43*flicker+.57*surge);
      float train=wave(vec2(along*81.3+t*1.126,dot(s,facing.yx)*.231+.17*shear))-.5;
      float slope=mix(.741*thrum+.217*tune,.792*train-.184*surge+.167*thrum,xfac);
      float tremor=.516*train+.214*tune+.347*thrum;
      float aerated=cover*mix(sponge,1.-endShade,shortVent)*smoothstep(1.089,2.76,lens);
      uv.x+=aerated*(.0063*tremor+.0013*thrum);
      uv.y+=aerated*(.042*train+.046*slope);
      float cool=xfac*(1.-right)*(1.-.693*leftCrown);
      uv.x+=.021*cool*slope;
      uv.y+=.081*cool*slope+.074*cool*train;
      float glint=.122*tune+.37*thrum+.59*shear+.418*flicker;
      float folded=(1.-smoothstep(.098,.116,direct.x))*fixedLens*(1.-xfac)*(1.-back);
      uv.x=mix(uv.x,.213-.615*direct.x+.005*slope,folded);
      uv.y=mix(uv.y,.649-.145*along+.039*slope,folded);
      uv.x+=.019*cool*tremor;
      float seam=vent.y+mix(.162,.034,along)+.013*thrum+.014*shear+.026*flicker;
      uv.x=mix(uv.x,direct.x+tubeWidth*(.047*glint+.015*tune+.089*train),cover*nearWave);
      uv.y=mix(uv.y,seam,cover*outlet);
      second=back*cover*sponge*(1.-nearWave)*.887*(1.-xfac);
      layer=.665-.137*along+.014*pitch+.063*flicker+.037*slope;
      float farReed=xfac*(1.-right)*fixedLens*(1.-smoothstep(-9.341,-5.211,p.z));
      if(farReed>.001){
        layer=mix(layer,.631-.116*along+.079*slope,farReed);
        second=max(second,(.19+.481*brim)*farReed);
      }
    }
    // A folded ray sweeps a wide strip of the planar mirror in one
    // screen pixel. Resolve short wavelengths at their actual scale.
    // Limit the major axis so fine, lengthwise glints stay distinct.
    vec2 size=vec2(textureSize(reflection,0));
    vec2 width=dFdx(uv)*size;
    vec2 lengthwise=dFdy(uv)*size;
    float projectedArea=abs(width.x*lengthwise.y-width.y*lengthwise.x);
    float lateralWidth=.5*log2(max(1.0,dot(width,width)));
    float footprint=.5*log2(max(1.,projectedArea));
    float lod=clamp(mix(lateralWidth,footprint,.48)-.286,.533,2.396);
    float grazingLod=mix(.615,lod,sideView);
    vec4 reflected=textureLod(reflection,uv,grazingLod);
    if(second>.01){
      vec4 crowns=textureLod(reflection,vec2(uv.x+.008*w.y,layer),max(1.512,grazingLod));
      float gloss=smoothstep(.026,.686,crowns.a)*smoothstep(.004,.069,crowns.g-max(crowns.r*.68,crowns.b));
      reflected=mix(reflected,crowns,second*gloss);
    }
    if(length(drift.xz-p.xz)<7.1){
      // At the contact line the floating fragment and its image meet.
      // Keep this short optical path independent of the deeper crowns.
      float contact=smoothstep(.7,1.92,length(p.xz-drift.xz));
      vec2 local=projectMirror(floatVP,p+v*(.115+.594*contact));
      vec4 film=texture2D(floatMirror,local);
      reflected=mix(reflected,film,smoothstep(.02,.74,film.a)*insideMirror(local)*(1.-.47*contact));
    }
    vec3 ceiling=vec3(.207,.232,.248)*skyLight();
    vec3 echo=mix(ceiling,reflected.rgb,insideMirror(uv)*reflected.a);
    if(sideView<.5){
      gl_FragColor=vec4(upward(p,ray,waveNormal,echo,w),1.);
      return;
    }
    float grey=.026+.029*smoothstep(.0,.27,reflected.r-reflected.g);
    echo=mix(echo,ceiling,sideView*reflected.a*grey);
    float incidence=abs(dot(ray,waveNormal));
    float fresnel=.021+.979*pow(1.-incidence,5.);
    float tir=1.-smoothstep(.645,.676,incidence);
    vec3 sky=vec3(.89,1.05,1.16)*skyLight();
    sky+=vec3(5.38,5.26,4.42)*skyLight()*exp(-2.63*pow(abs(p.z+v.z*3.2-1.),2.));
    col=mix(sky,echo*vec3(.964,.978,1.08),max(tir,fresnel));
    col+=vec3(.086,.093,.103)*skyLight()*pow(saturate(1.-abs(w.y+.615)*3.54),6.);
    col+=vec3(.192,.227,.225)*skyLight()*pow(saturate(w.y+.31),4.);
    col+=vec3(.045,.047,.052)*sideView*wave(.53*surface+t*.07)*skyLight();
    float edge=min(15.-abs(p.x),10.-abs(p.z));
    float shortSide=smoothstep(.71,.975,-ray.x);
    float inward=mix(10.-p.z*sign(cameraPosition.z),15.-p.x*sign(cameraPosition.x),smoothstep(.47,.91,abs(ray.x)));
    float aft=mix(20.,30.,smoothstep(.47,.91,abs(ray.x)))-inward;
    float rim=edge+.27*wave(s*1.93+t*.16)+.22*w.x;
    float grazing=smoothstep(.4,2.61,rim);
    float tint=smoothstep(3.61,7.43,abs(p.z))*shortSide;
    float under=1.-smoothstep(.21,5.67,inward+tide);
    float horizon=smoothstep(.12,1.76,aft);
    float plant=smoothstep(.014,.12,echo.g-echo.b)*smoothstep(.024,.188,echo.g);
    float sides=smoothstep(.47,.94,abs(ray.x));
    float reverse=smoothstep(.49,.917,ray.z);
    col*=mix(vec3(1.),vec3(.863,.881,.726),sideView);
    col*=mix(vec3(1.),vec3(.994,.992,.342),sideView*plant);
    // Yellow-green waxy leaves return warm highlights at grazing
    // angles, distinct from the cooler grey of the empty room.
    float herb=smoothstep(.014,.135,echo.g-echo.b)*smoothstep(.012,.097,echo.g-echo.r);
    col+=herb*skyLight()*sideView*vec3(.179,.142,0.)*(.19+reverse+.476*sides);
    // The top light forms long glancing ribbons on the rippled ceiling.
    vec2 lateral=vec2(mix(s.x,s.y,sides),inward+.99*crest);
    float rail=wave(lateral*vec2(.16,.93)-t*.36);
    float caustic=wave(vec2(lateral.x*.34+t*.07,2.172*lateral.y+.644*rail-t*.71));
    float clearWater=1.-smoothstep(.0,.63,reflected.a);
    col+=vec3(.23,.265,.292)*skyLight()*pow(saturate(1.479*caustic-.453),4.)*(.23+rail)*(.23+clearWater);
    float contrast=sides+.55*reverse;
    col*=1.-sideView*(.536*reverse+.389*sides+.081*shortSide)*(.24+.76*clearWater);
    col+=sideView*clearWater*vec3(.06,.077,.071)*(rail-.5)*skyLight();
    col*=1.+.391*sideView*contrast*(caustic-.41);
    col*=1.-sideView*(.123+.163*plant)*(1.-.67*reverse);
    float darkCorner=smoothstep(4.489,6.92,-s.y)*shortSide;
    col*=1.-.531*sideView*darkCorner;
    float polarize=sides*(1.-shortSide);
    float clearEnd=polarize*smoothstep(-7.47,-4.419,p.z)*(1.-smoothstep(-3.502,-1.197,p.z));
    col*=1.-sideView*(.166*polarize+.28*reverse+.186*reverse*plant);
    col+=sideView*clearEnd*vec3(.261,.308,.007)*skyLight()*plant;
    col+=sideView*clearEnd*vec3(.02,.026,.014)*skyLight()*(1.-plant);
    col*=1.-sideView*.434*sides*(1.-shortSide)*(1.-smoothstep(-8.641,-4.59,p.z));
    col*=1.-sideView*(.236*under+.184*shortSide+.096*tint);
    col=max(vec3(0.),(col-.111*skyLight())*mix(1.,1.334+.329*contrast*clearWater*sideView,sideView)+.117*skyLight());
    col+=sideView*.005*skyLight()*vec3(.81,.879,.75);
    float meniscus=sideView*(1.-grazing)*smoothstep(.0,.74,ray.y*21.)*(1.-.79*smoothstep(.16,4.77,inward));
    vec3 shallow=vec3(.062,.083,.008)*(.57+.41*waterLight(p)+.45*wave(s*1.64));
    shallow+=vec3(.392,.483,.024)*pow(saturate(.51+w.y),4.);
    col=mix(col,shallow*skyLight(),.74*meniscus);
    float leak=1.-smoothstep(.0,4.67+2.36*reverse,inward+tide);
    float nearPane=smoothstep(.56,.95,abs(ray.z))+smoothstep(.58,.93,ray.x);
    vec2 streak=vec2((s.y+s.x)*.877+.23*w.x,4.17*(inward+tide)-.26*t);
    float algae=wave(streak);
    vec3 fringe=vec3(.349,.402,.012)*(.392+.913*pow(saturate(algae+.317*w.x),2.2));
    float amount=sideView*leak*nearPane*(1.-.52*reverse);
    col=mix(col,fringe*skyLight(),amount*(.7+.179*algae));
    col*=1.-.65*sideView*exp(-1.96*abs(inward-.827+.427*w.x));
    float white=pow(saturate(1.37*wave(.782*surface+t*.26)-.374),3.);
    col+=vec3(.263,.317,.286)*white*pow(saturate(.684-w.y),6.)*skyLight()*horizon;
    col+=vec3(.271,.282,.051)*exp(-15.3*abs(inward-1.418+.393*w.x))*skyLight()*sideView;
    col+=vec3(.44,.47,.013)*pow(saturate(algae+.328*w.y),3.)*skyLight()*amount;
    col+=vec3(.51,.676,.611)*skyLight()*lineProfile(rim-.227,.038);
        // An elongated softbox above the tank hits pairs of opposite
    // facets. Integrate the narrowest reflection over its pixel
    // footprint. This matters most when the water is seen edge-on.
    vec2 q=lateral;
    float bed=sin(q.x*1.321+.826*q.y-.521*t);
    float wide=cos(.823*q.x-2.32*q.y+.881*t+.74*bed);
    float a=sin(q.x*2.417+q.y*2.431-1.731*t+.486*wide);
    float b=sin(-1.817*q.x+q.y*2.834+1.617*t+.479*bed);
    float c=sin(q.x*1.439+q.y*1.85-1.51*t+.447*a);
    float facet=.357*a+.34*b+.237*c+.143*wide;
    float lip=abs(facet-.517);
    float area=clamp(.56*fwidth(facet),.035,.754);
    float feather=.117+area;
    float strip=.178/feather*(1.-smoothstep(0.,feather,lip));
    float fill=pow(saturate(.664+.696*facet),3.);
    float lum=fill*.29+.37*strip;
    float cover=.42+.463*rail;
    float reflectedLight=sideView*clearWater;
    vec3 whiteLamp=skyLight()*vec3(.876,.952,1.);
    col+=whiteLamp*(.048+.063*bed)*lum*(.371+cover);
    vec3 shade=vec3(.132,.166,.146)*skyLight();
    shade*=1.-.432*reverse-.192*sides-.238*shortSide;
    shade*=.949+.16*rail+.108*wide-.211*under;
    shade*=1.-.38*polarize*(1.-smoothstep(-7.61,-2.82,p.z));
    vec2 optics=vec2(1.246*q.x+.861*q.y-.238*t,1.522*q.y-.67*t);
    vec2 fractal=textureLod(grain,optics*.02117+.004*a,1.7).ba;
    float sparkle=.86*fractal.x+.527*fractal.y;
    float scatter=.811*fill+.413*strip+.876*sparkle;
    shade+=whiteLamp*(.172-.067*reverse+.138*rail)*scatter;
    float inlet=sideView*smoothstep(.83,.97,-ray.z);
    float mirrored=inlet*smoothstep(11.4,14.6,s.x);
    shade*=vec3(1.)+vec3(.147,.106,.131)*inlet;
    shade*=vec3(1.)-vec3(.312,.268,.213)*mirrored;
    shade*=vec3(1.)-vec3(.052,.021,.096)*shortSide;
    col=mix(col,shade,.802*reflectedLight*(1.-.918*leak));
    col*=1.-mirrored*vec3(.517,.469,.274)*(.22+.78*plant);
    float fringeLight=sideView*(1.-clearWater);
    float spread=.584+.378*reverse+.311*sides;
    float wax=plant*.67;
    col*=1.-.243*spread*fringeLight*pow(saturate(.56-.833*facet),2.);
    col+=vec3(1.,1.,1.-wax)*skyLight()*(.026*fill+.049*strip)*spread*fringeLight;
    col*=1.-(.334*sideView*reverse)*(1.-clearWater)*(1.-plant);
    float end=1.-smoothstep(.021,3.161,aft);
    float gold=sideView*smoothstep(.88,.979,ray.z)*smoothstep(.0,.88,plant);
    col+=gold*skyLight()*vec3(.084,.101,.001)*(.553+.587*facet);
    col+=skyLight()*vec3(.416,.457,.011)*pow(saturate(fringe.y*3.08),4.)*leak*sideView*(.337+.314*wide)*(1.-.87*reverse);
    col*=1.-.221*sideView*sides*plant*vec3(.126,.064,.981);
    vec3 dusk=vec3(.20,.236,.226)*skyLight();
    dusk*=1.-.204*reverse-.288*shortSide;
    col=mix(col,dusk,end*sideView*(.52+.183*rail));
    float whiteGlint=pow(saturate(.707-w.y),4.);
    float normalRange=clamp(.45*fwidth(w.x),.033,.647);
    col+=vec3(.41,.436,.482)*skyLight()*(.028/normalRange)*lineProfile(w.x+.524,normalRange)*whiteGlint;
  }else{
    bool isX=plane>.5;
    if(sideView>.5 &&
       ((isX&&p.x*cameraPosition.x>225.)||(!isX&&p.z*cameraPosition.z>100.)))discard;
    vec3 normal=isX?vec3(sign(p.x),0.,0.):vec3(0.,0.,sign(p.z));
    float angle=abs(dot(ray,normal));
    vec3 backdrop=backing(p);
    vec3 lateral=backdrop;
    float reflected=0.;
    float seam=isX?10.-abs(p.z):15.-abs(p.x);
    if(sideView<.5){
      // Two water/glass and glass/air interfaces. Above the critical
      // angle the transmitted ray vanishes. The two internal images
      // merge where the incidence is close to normal.
      bool farSide=isX?p.x>0.:p.z>0.;
      vec2 st=isX?projectMirror(farSide?rightVP:leftVP,p)
                 :projectMirror(farSide?frontVP:backVP,p);
      vec4 a=isX?(farSide?texture2D(rightGlass,st):texture2D(leftGlass,st))
                :(farSide?texture2D(frontGlass,st):texture2D(backGlass,st));
      float cosine=sqrt(max(0.,1.-1.7778*(1.-angle*angle)));
      float grazing=1.-smoothstep(.61,.703,angle);
      float fresnel=.052+.92*pow(1.-.72*cosine-.28*angle,3.46);
      float shade=insideMirror(st)*max(grazing,fresnel);
      vec3 over=mix(backdrop,vec3(.21,.242,.253),.314)*skyLight();
      lateral=mix(over,a.rgb*vec3(.882,.946,.911),a.a);
      reflected=shade;
      vec2 qp=vec2(p.x+p.z,p.y);
      vec2 st2=.123*qp+vec2(t*.009,-.014*t);
      st2+=.026*vec2(sin(.41*t+4.9*st2.y),cos(5.3*st2.x-.39*t));
      vec2 b=textureLod(grain,st2,2.23).ba;
      backdrop+=vec3(.096,.137,.102)*(.28*b.x+.78*b.y)*(1.-smoothstep(10.1,14.26,p.y));
      backdrop*=vec3(.847,.913,.902)+.163*smoothstep(.18,.86,fbm(qp*.978));
      backdrop-=.018*exp(-.61*seam);
      float height=smoothstep(.33,4.39,p.y);
      float smudge=wave(qp*2.92+vec2(.37,.218)*wave(qp*15.681));
      backdrop*=.922+.11*smudge+.051*wave(qp*42.219);
      backdrop+=vec3(.011,.023,.009)*(1.-height)*smoothstep(.47,.73,smudge);
    }else if(abs(dot(normal,glassAxis))>.8){
      bool pos=dot(p,glassAxis)>0.;
      vec2 st=projectMirror(pos?rightVP:leftVP,p);
      st.x+=pos?mirrorSide.y:mirrorSide.x;
      // Extend the view through the right return pane as the reflected
      // filter recedes from the glass. Retain parallax at oblique angles.
      float frontal=smoothstep(.846,.988,-ray.z);
      float bend=pos? .224:-.049;
      st.x+=sideView*frontal*bend;
      float leftReturn=(pos?0.:1.)*smoothstep(.764,.993,-ray.z)*sideView;
      st.y+=.071*leftReturn*smoothstep(6.6,11.91,p.y);
      if(pos)st.y-=.014*sideView*frontal;
      else st.x+=frontal*.027;
      float shortReturn=sideView*smoothstep(.763,.986,ray.x)*smoothstep(.71,.963,normal.z)
        *(1.-smoothstep(6.013,8.514,p.y));
      st.x+=.162*shortReturn;
      float frontSide=sideView*smoothstep(.807,.981,ray.x)*smoothstep(.812,.964,normal.z);
      float bevel=frontSide*smoothstep(8.51,10.57,p.y)*(1.-smoothstep(12.329,13.481,p.y));
      st.x-=.189*bevel;
      float backReturn=sideView*smoothstep(.817,.987,ray.z)*smoothstep(12.11,14.89,-p.x);
      st.x+=.383*backReturn;
      float eastReturn=sideView*smoothstep(.82,.983,ray.x)*smoothstep(8.56,9.979,-p.z);
      st.x+=.128*eastReturn;
      vec4 side=pos?texture2D(rightGlass,st):texture2D(leftGlass,st);
      float reflectedAngle=1.-smoothstep(.643,.677,angle);
      reflected=insideMirror(st)*max(reflectedAngle,.025+.975*pow(1.-angle,5.));
      vec3 room=mix(backdrop,vec3(.223,.271,.263),.48*smoothstep(.54,.93,-ray.z));
      room*=vec3(1.)+vec3(.271,.174,.254)*leftReturn+vec3(.132,.114,.127)*frontSide;
      room*=vec3(1.)-vec3(.119,.152,.395)*eastReturn-vec3(.179,.152,.317)*backReturn;
      lateral=mix(room*skyLight(),side.rgb*vec3(.873,.948,.899),side.a)+vec3(.005,.009,.01)*skyLight();
      // On the far side of a corner, the plane of the water is still
      // visible in the glass. Reverse the horizontal ray a second
      // time at the joint, preserving motion in the live reflection.
      if(pos&&frontal>.01&&p.y>16.61){
        float down=max(0.,19.42-p.y);
        float track=clamp(.5-.05*p.z+down*.321,0.,1.);
        float wavelet=wave(vec2(p.z*.322,track*33.-t*.79));
        float tip=sin(51.1*track-3.42*t+.39*p.z+wavelet);
        vec2 face=projectMirror(mirrorVP,p);
        float across=face.x-optic;
        vec2 folded=vec2(.213-.615*across+.0041*tip,
          .649-.145*track+.036*(wavelet-.5)+.037*tip);
        vec4 ghost=textureLod(reflection,folded,1.52);
        float end=1.-smoothstep(.098,.116,across);
        float height=1.-smoothstep(1.381,2.01,down+.079*tip+.063*(wavelet-.5));
        float film=height*ghost.a*end*frontal;
        vec3 lamp=skyLight()*vec3(.011,.016,.015);
        lateral=mix(lateral,ghost.rgb*vec3(.53,.572,.487)+lamp,film*.982);
        reflected=max(reflected,film);
      }
      // A second view of the filter cap through the adjacent joint.
      // Attenuate the airlift behind the oblique return. The longer
      // path through the water has a cooler diffuse component.
      float pumpCorner=smoothstep(.79,.968,-ray.x)*smoothstep(.7,.942,-normal.z);
      if(pumpCorner>.01&&p.y>14.69){
        float down=max(0.,19.42-p.y);
        float track=clamp(.5-p.x/30.+.214*down,0.,1.);
        float longWave=wave(vec2(p.x*.247,track*28.-.8*t));
        float surge=sin(38.42*track-t*3.28+.294*p.x+1.12*longWave);
        float altitude=down+.067*surge-.31*longWave;
        float turn=1.-smoothstep(.681,1.883,altitude);
        vec2 folded=vec2(.233-.068*(.5-p.x/30.)+.007*surge,
          .816-.121*track+.031*(longWave-.5)+.035*surge);
        vec4 ghost=textureLod(reflection,folded,1.48);
        vec3 lit=vec3(.201,.269,.233)*(1.01+.181*(longWave-.5))*skyLight();
        vec3 path=mix(lit,ghost.rgb*vec3(.61,.688,.413)+.013*skyLight(),turn*ghost.a);
        lateral=mix(lateral,path,pumpCorner*smoothstep(14.99,16.431,p.y));
      }
      // A return ray from the end of the undercut travels through
      // greenery for considerably longer than a direct camera ray.
      float planting=smoothstep(10.36,14.697,-p.x)*smoothstep(4.617,8.767,p.z)*(1.-smoothstep(6.84,12.839,p.y));
      float algae=fbm(2.714*vec2(p.z+p.x,p.y)+.131*wave(p.xy));
      float green=smoothstep(.235,.849,algae);
      vec3 dye=vec3(.38,.59,.127)*(.5+1.13*green);
      lateral*=mix(vec3(1.),dye,planting*(.413+.553*(1.-side.a)));
      lateral+=vec3(.021,.027,.001)*planting*green*skyLight();
      // The lower return panel faces the densely planted side of the
      // nursery. A longer grazing path picks up green scatter, and the
      // fine biofilm there softens specular images of the river stones.
      float grazing=frontal*sideView*smoothstep(13.611,14.98,p.x)*(1.-smoothstep(6.777,9.774,p.y));
      if(grazing>.001){
        vec2 d=vec2(.0071,.0097)*(1.43+.73*green);
        vec4 e=texture2D(rightGlass,st+d)+texture2D(rightGlass,st-d);
        e+=texture2D(rightGlass,st+d*vec2(-1,1))+texture2D(rightGlass,st+d*vec2(1,-1));
        vec3 blur=(.168*e.rgb+.328*lateral);
        vec3 extinction=vec3(.476,.679,.131)*(.577+.738*green);
        vec3 diffuse=vec3(.042,.098,.002)*skyLight()*(.116+1.247*green);
        float cover=.412+.062*green+.522*smoothstep(.041,.298,lateral.r-.521*lateral.g+.008);
        lateral=mix(lateral,diffuse+extinction*blur/(1.+4.54*max(blur.g,blur.r)),cover*grazing);
      }
      lateral=mix(lateral,room*skyLight(),.654*smoothstep(10.33,16.21,p.y)*max(backReturn,eastReturn));
      // The acrylic is rendered after the opaque mirrors. Reflect its two
      // chamfered lips on the return pane as well. The virtual image on
      // the other side of the water/glass interface has positive depth.
      if(backReturn>.001){
        vec3 r=reflect(ray,normal);
        float flash=wave(p.zy*1.12)*.47+.536;
        vec3 reflection=vec3(0.);
        float under=0.;
        for(int k=0;k<2;k++){
          float end=k==0?6.14:9.78;
          float t=(end-p.z)/max(.1,r.z);
          vec3 q=p+r*t;
          float x=q.x+12.18+(k==0?.96:0.);
          float y=q.y-12.401;
          float inside=smoothstep(-.148,-.012,t)*(1.-smoothstep(-.09,.036,x));
          float upright=lineProfile(x,.063)+.527*lineProfile(x+.103,.018);
          float rail=lineProfile(y,.056)+lineProfile(y-.161,.023)*.72+lineProfile(y-1.03,.061);
          float bevel=lineProfile(y-.063,.027)+lineProfile(y-1.136,.024);
          float masks=inside*(rail+.377*bevel)+upright*smoothstep(-.046,.06,y);
          under=max(under,smoothstep(-.26,.782,y)*inside);
          float dark=lineProfile(x-.148,.126)+lineProfile(y+.11,.046)*inside;
          reflection+=mix(vec3(.341,.351,.286),vec3(.572,.591,.485),flash)*masks-.054*dark;
        }
        lateral=mix(lateral,room*skyLight(),.58*under);
        lateral=mix(lateral,(.822-.207*under)*lateral+reflection*skyLight(),backReturn);
      }
      lateral*=1.-.49*eastReturn;
      lateral*=mix(vec3(1.),vec3(.796,.988,.821),eastReturn);
      lateral*=1.-shortReturn*.811*(1.-smoothstep(4.334,5.214,p.y));
      // The curved dark ceramic covers the lower part of the return
      // directly below the holder. Keep the green image of the tips in
      // the glass but attenuate the unreflected room behind that lip.
      float hood=frontSide*smoothstep(8.16,10.011,p.y)*(1.-smoothstep(12.188,12.596,p.y));
      float algaePatch=smoothstep(.092,.238,side.g-side.r)*side.a;
      if(hood>.001){
        vec3 dark=vec3(.012,.025,.009)*skyLight()*(.321+.793*green);
        lateral=mix(lateral,dark+lateral*(.143+.429*algaePatch),hood);
        reflected=mix(reflected,1.,hood);
      }
      lateral+=sideView*frontal*planting*vec3(.051,.059,.001)*green*skyLight();
    }
    float haze=1.-smoothstep(3.84,11.427,p.y);
    float cove=smoothstep(10.16,14.1,-p.x)*smoothstep(3.79,8.09,p.z)*(1.-smoothstep(5.31,12.946,p.y));
    col=mix(backdrop*skyLight()*mix(vec3(1.),vec3(.559,.898,.167),cove),lateral,reflected*(.951-.172*haze));
    if(sideView<.5)col=wetPane(col,vec2(p.x+p.z,p.y),angle);
    float path=1.-.48*sideView*smoothstep(.686,.944,abs(ray.x));
    col+=vec3(.159,.186,.181)*lineProfile(seam-.101,.102)*skyLight()*path;
    col+=vec3(.078,.095,.103)*lineProfile(seam-.38,.034)*skyLight()*path;
    col+=vec3(.013,.025,.028)*pow(1.-angle,4.)*skyLight();
    col+=vec3(.155,.193,.181)*flash(p);
    float graze=1.-smoothstep(.19,.62,angle);
    // The silicone joints have a broad frosted edge along the left
    // short glass. The long return pane has a narrower polished lip.
    float softEdge=sideView*smoothstep(.75,.97,abs(ray.x))*smoothstep(.67,.97,-normal.z);
    graze*=1.-.854*softEdge*smoothstep(.76,.96,ray.x)-.56*sideView*smoothstep(.67,.97,ray.z);
    float surface=(19.429-p.y)+.027*(wave(p.xz*3.17)-.5);
    float back=seam+.008*(wave(vec2(p.y*3.2,p.x+p.z))-.5);
    float wall=1.-smoothstep(.29,1.68,back);
    float bead=lineProfile(surface-.016,.068);
    float overhead=lineProfile(surface-.041,.054);
    float glint=wave(vec2((p.x+p.z)*.59,p.y*.17));
    col+=skyLight()*vec3(.879,1.17,1.29)*graze*overhead*(.18+1.65*glint);
    float light=graze*(.427+.77*glint)*sideView*skyLight().g;
    col*=1.-.32*graze*lineProfile(surface-.094,.044);
    col+=vec3(.626,1.16,1.19)*light*lineProfile(surface-.134,.036);
    float seamEdge=lineProfile(surface-.219-.11*glint,.064);
    col*=1.-.518*seamEdge*graze;
    col+=skyLight()*vec3(.29,.413,.542)*graze*lineProfile(surface-.354,.033);
    float returnSide=sideView*smoothstep(.71,.959,ray.x)*smoothstep(8.,9.7,p.z);
    col+=skyLight()*vec3(.41,.583,.659)*returnSide*lineProfile(surface-.354,.096);
    col+=skyLight()*vec3(.081,.121,.148)*graze*lineProfile(surface-.18,.028);
    bead+=.32*lineProfile(surface-.147,.036);
    bead+=.333*lineProfile(back-.136,.098);
    col+=vec3(.774,.878,1.144)*skyLight()*graze*(.316+1.53*wall)*bead;
    col+=vec3(.077,.096,.102)*sideView*skyLight()*lineProfile(19.25-p.y,.106)*(1.-softEdge);
    col+=vec3(.064,.081,.084)*lineProfile(p.y-19.315,.037)*skyLight();
  }
  // The offscreen colour buffer is opaque. Its spare channel marks
  // the free surface for the separately resolved clear acrylic.
  bool filmTag=sideView>.5&&plane>1.5;
  gl_FragColor=vec4(col,filmTag?.351:1.);
}
`
export const screen=/* glsl */`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`
// A half-float transfer into the display surface uses top-down rows.
// Only the final camera pass needs to reverse the raster orientation.
export const displayVertex=/* glsl */`
varying vec2 st;
uniform float invert;
void main(){st=vec2(uv.x,mix(uv.y,1.-uv.y,invert));gl_Position=vec4(position.xy,0.,1.);}
`
export const tone=/* glsl */`
uniform float extended,macro,adapting;
uniform sampler2D meter;
vec3 film(vec3 x){
 if(macro>.5||adapting>.5){
   float gain=4.*texture2D(meter,vec2(.5)).r-2.;
   if(adapting>.5){
     // Local highlight protection during adaptation. A neutral cutout
     // in the aperture still sees the bright scenery on the far side.
     float bright=max(x.r,max(x.g,x.b));
     gain/=1.+max(0.,gain)*3.27*bright;
   }
   x*=exp2(gain);
 }
 // Smooth camera toe below mid-gray and a longer, neutral shoulder.
 x=max(x,vec3(0.));
 vec3 t=max(vec3(.0),x-.607);
 float shoulder=mix(.393,3.37,extended);
 x=min(x,vec3(.607))+shoulder*(1.-exp(-t/shoulder));
 x=pow(x,vec3(.454545));
 x*=.629+.371*smoothstep(vec3(.0),vec3(.265),x);
 return clamp(x,0.,1.+extended);
}
`
export const post='#define FOG 1\n'+common+lens+tone+/* glsl */`
varying vec2 st;
uniform vec2 texel;
uniform float compactDisplay;
uniform sampler2D sceneColor,sceneDepth,acrylicLayer;
uniform sampler2D lensLayer;
uniform vec4 lensWindow;
uniform mat4 invVP;
${alongRay}
uniform float focus,shake;
uniform vec2 clipPlanes,sensorGate;
float viewZ(vec2 uv){
 float z=texture2D(sceneDepth,uv).r;
 return clipPlanes.x*clipPlanes.y/(clipPlanes.y-z*(clipPlanes.y-clipPlanes.x));
}
#ifdef PHOTOGRAPH
uniform float sampleWeight;
#endif
vec4 expose(vec3 col){
 #ifdef PHOTOGRAPH
   return vec4(max(col,vec3(0.)),1.)*sampleWeight;
 #else
   vec3 result=film(col);
   result+=.008*(texture2D(grain,gl_FragCoord.xy/512.).g-.5);
   if(compactDisplay>.5){
     // Encode the display-referred [0, 2] signal. The low R/G/B
     // bits share the spare alpha byte. Photographs bypass this.
     vec3 bits=vec3(8.,8.,4.);
     vec3 q=floor(clamp(result*.5,0.,1.)*(256.*bits-1.)+.5);
     return vec4(floor(q/bits),dot(mod(q,bits),vec3(1.,8.,64.)))/255.;
   }
   return vec4(max(result,vec3(0.)),1.);
 #endif
}
void main(){
 vec2 uv=st;
 vec2 imageCoord=st;
 if(sideView>.5 && strength>.0001){
   imageCoord=(st-.5)*sensorGate+.5;
   uv=imageCoord;
   vec2 f=(uv-.5)/frameSize.zw+.5;
   uv+=offsetAt(f)*strength*frameSize.zw/frameSize.xy;
 }else if(sideView<.5){
   uv+=texel*vec2(.38*sin(st.y*31.+clockTime),.23*cos(st.x*43.+clockTime*1.4))*shake;
 }
 float z=texture2D(sceneDepth,uv).r;
 vec4 P=invVP*vec4(uv*2.-1.,z*2.-1.,1.);
 vec3 p=P.xyz/P.w;
 // Pull the circular aperture on the film through the local lens
 // Jacobian. Using pre-calibration pixels here smears distant foliage
 // in the direction of the correction at the edge of the lens.
 // st is affine over the full-screen rectangle. Preserve the sign of
 // both nonzero derivatives when the display uses top-down scan lines.
 mat2 aperture=mat2(dFdx(uv)/dFdx(st.x),dFdy(uv)/dFdy(st.y));
 vec2 slabUV=uv;
 // A ray reaching the upper centimetre crosses the meniscus at an
 // increasingly oblique angle. Use the depth of the submerged object
 // for this displacement. The outside edges of the glass stay rigid.
 if(sideView>.5&&p.y>17.55&&p.y<=19.421){
   float edge=min(15.-abs(p.x),10.-abs(p.z));
   float factor=smoothstep(17.55,19.31,p.y)*smoothstep(.41,2.17,edge);
   factor*=1.-smoothstep(10.91,11.93,-p.x)*smoothstep(3.78,4.51,p.z);
   vec2 q=(imageCoord-.5)/frameSize.zw+.5;
   float t=clockTime;
   float w=wave(q*vec2(19.,202.)+vec2(t*.57,-t*.94));
   float r=wave(q*vec2(11.,93.)+vec2(0.,t*1.041));
   float dr=.0025*sin(542.*q.y+16.*q.x+t*1.52+4.51*r)+.0038*(r-.5);
   uv+=frameSize.zw*factor*vec2(dr+.0031*(w-.5),.0017*(w-.5));
 }
 vec3 line=p-eye;
 float dist=length(line);
 vec3 dir=line/max(.001,dist);
 vec3 center=texture2D(sceneColor,uv).rgb;
 if(z>=.9999999){
   gl_FragColor=expose(center);
   return;
 }
 float depth=viewZ(uv);
 float blur=abs(depth-focus)/max(.12,depth);
 float medium=depth-clipPlanes.x/.61;
 float lensBlur=lensIndex==2.?3.737*smoothstep(8.299,24.53,medium)
      :lensIndex==1.?1.486*smoothstep(4.4,24.43,medium)
      :lensIndex==0.? .363*smoothstep(7.46,19.,medium)
      :1.137*smoothstep(3.52,18.,medium);
 lensBlur*=mix(.571,1.,smoothstep(.01,.95,abs(p.y-19.42)));
 // The focus is deeper into the right and rear panes. CoC grows
 // again below the rim where the near glass meets the exposed soil.
 float nearBed=(1.-smoothstep(.247,1.137,medium))*(1.-smoothstep(3.74,6.64,p.y));
 lensBlur+=nearBed*(lensIndex==2.?mix(.368,.814,smoothstep(1.686,5.927,-p.z)):lensIndex==3.?.926:.042);
 // The plane of sharpest focus falls through the wood and sponge.
 // The nearer leaves are in front of it.
 float closeLeaves=(1.-smoothstep(1.35,3.94,medium))*smoothstep(4.58,6.62,p.y)*(1.-smoothstep(15.365,19.226,p.y));
 lensBlur+=closeLeaves*(lensIndex==3.?.387:lensIndex==1.?.114:.0);
 float radius=sideView>.5?.316+lensBlur*strength:clamp(.213+max(0.,blur-.112)*mix(1.83,11.28,macro),.213,9.2);
 #ifdef PHOTOGRAPH
   // The aperture and sub-pixel phases have already been sampled in 3D.
   radius=.0;
 #endif
 // Aperture taps integrate radiance. Once the whole neighbourhood
 // is out of focus a sharp contact rim would etch sparse fronds back
 // onto the image. Fade both its centre weight and the occlusion tap.
 float spread=smoothstep(.879,2.061,radius);
 float wide=step(.01,lensWindow.x)*smoothstep(1.046,2.47,radius);
 float weight=mix(1.6,.778,spread)*(1.-.91*wide);
 vec3 total=center*weight,glow=vec3(0.),low=vec3(0.);
 float ao=0.;
 vec2 offset=vec2(.71,.35);
 int filmSamples=interactive>.5?7:12;
 float stride=12./float(filmSamples);
 for(int i=0;i<filmSamples;i++){
   vec2 dx=texel*offset*sqrt((float(i)+.5)*stride+.5)*.42;
   vec2 sampleUV=uv+(aperture*dx)*radius;
   float neighbor=viewZ(sampleUV);
   float w=1.-smoothstep(.06,.41,(depth-neighbor)/depth);
   vec3 tap=vec3(0.);
   if(wide<1.)tap=texture2D(sceneColor,sampleUV).rgb;
   if(wide>.0){
     vec2 pos=clamp(sampleUV*lensWindow.xy,lensWindow.zw,lensWindow.xy-lensWindow.zw);
     tap=mix(tap,texture2D(lensLayer,pos).rgb,wide);
   }
   total+=tap*w;
   weight+=w;
   vec3 h=texture2D(sceneColor,uv+dx*(3.+float(i)*stride*.8)).rgb;
   glow+=max(vec3(0.),h-1.19);
   low+=sqrt(max(vec3(0.),h));
   float dd=depth-viewZ(uv+dx*9.);
   ao+=smoothstep(.007,.082,dd)*(1.-smoothstep(.1,.38,dd));
   offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
 }
 vec3 col=total/weight;
 // Reconstruct local contrast after the refractive lens and bilinear
 // readback. Limit the halo on bright silhouettes and keep the soft DOF.
 vec2 dx=vec2(texel.x*1.29,0.),dy=vec2(0.,texel.y*1.29);
 vec3 high=sqrt(max(vec3(0.),col));
 vec3 q=(sqrt(max(vec3(0.),texture2D(sceneColor,uv-dx).rgb))+
         sqrt(max(vec3(0.),texture2D(sceneColor,uv+dx).rgb))+
         sqrt(max(vec3(0.),texture2D(sceneColor,uv-dy).rgb))+
         sqrt(max(vec3(0.),texture2D(sceneColor,uv+dy).rgb)))*.25;
 vec3 cap=.067+.113*high;
 vec3 fine=clamp(high-q,-cap,cap),local=clamp(high-low/float(filmSamples),-cap,cap);
 float amount=mix(.397,.406,sideView)*(1.-smoothstep(.37,1.17,radius));
 #ifdef PHOTOGRAPH
   amount*=.396;
 #endif
 high=max(vec3(0.),high+amount*(fine*.868+.214*local));
 col=high*high;
 col*=1.-ao*.047*stride*(1.-.946*spread);
 col+=glow*.0087*stride*(1.-.66*spread);
 vec4 sheet=texture2D(acrylicLayer,slabUV);
 // The acrylic is resolved separately, but shares the focus distance of
 // the scene. The short lens looks through almost the entire tank.
 if(sideView>.5&&lensIndex==2.&&strength>.01){
   vec2 arm=vec2(.647,.422);
   vec4 veil=sheet*1.585;
   for(int i=0;i<10;i++){
     veil+=texture2D(acrylicLayer,slabUV+arm*texel*strength*1.19*sqrt(float(i)+.72));
     arm=mat2(-.73737,.67549,-.67549,-.73737)*arm;
   }
   sheet=veil/11.585;
 }
 col=col*(1.-sheet.a)+sheet.rgb;
 if(sideView<.5){
   float ray=0.;
   vec3 shaft=vec3(0.);
   if(column>.5){
     vec2 flux=volumeAlong(uv,dist);
     ray=flux.x;
     shaft=flux.y*vec3(1.,.935,.775);
   }else{
     float jitter=texture2D(grain,gl_FragCoord.xy/512.).g;
     int steps=interactive>.5?6:12;
     for(int i=0;i<steps;i++){
       vec3 q=eye+line*((float(i)+jitter)/float(steps));
       vec3 map=fromSun(q);
       float sky=gi(q).a*smoothstep(-.001,0.,min(texture2D(blocker,map.xy).r,texture2D(actors,map.xy).r)-map.z);
       ray+=sky*(.15+waterLight(q));
       if(lamp>.0)shaft+=flash(q)*.021;
     }
     ray*=8./float(steps);
     shaft*=12./float(steps);
   }
   float sun=pow(max(0.,dot(dir,normalize(vec3(.32,1.,.16)))),4.);
   // Integrate the directly lit part of this water column. Limit the
   // glow to the lost fraction of the beam so near legs retain contrast.
   vec3 lost=1.-exp(-vec3(.0267,.0123,.0089)*dist);
   float density=ray/(1.+.072*ray);
   vec3 water=vec3(.021,.104,.137)+density*vec3(.032,.074,.086);
   vec3 sky=water+sun*vec3(.564,.526,.389);
   col+=lost*(sky*mix(skyLight(),vec3(.791,.971,1.),daylight)-col)+shaft*.012*min(12.,dist);
   float edge=dot(st-.5,st-.5);
   col*=1.057-.666*edge;
   col=max(vec3(0.),col-.0041);

}else{
   col*=1.-.038*dot(st-.5,st-.5);
 }
 gl_FragColor=expose(col);
}
`

// The acrylic and silicone see the resolved, linearly lit scene behind
// them. Each layer adds its own Fresnel reflection and projects the ray
// leaving a parallel slab. Rounded sections use a shorter, curved path.
export const acrylic=common+probes+/* glsl */`
centroid varying vec4 ink;
centroid varying vec3 worldPos,N;
uniform mat4 primaryVP;
uniform vec2 texel;
uniform sampler2D sceneColor,sceneDepth;
uniform float strength;
vec2 projected(vec3 q){
  vec4 clip=primaryVP*vec4(q,1.);
  return .5+.5*clip.xy/clip.w;
}
vec3 through(vec2 uv,vec2 offset){
  vec2 z=uv+offset;
  float block=step(gl_FragCoord.z-.000003,texture2D(sceneDepth,z).r);
  offset*=block;
  vec2 st=clamp(uv+offset,vec2(.0002),vec2(.9998));
  vec2 d=.024*offset/max(1.,.051*length(offset/texel));
  return vec3(texture2D(sceneColor,st-d).r,texture2D(sceneColor,st).g,texture2D(sceneColor,st+d).b);
}
float led(float d,float f){
  return exp(-abs(d)/f);
}
void main(){
  vec2 xy=gl_FragCoord.xy*texel;
  float z=texture2D(sceneDepth,xy).r;
  vec3 p=worldPos;
  float nearFilm=0.;
  if(z<gl_FragCoord.z-.000003){
    // Looking into the holder lengthwise, the submerged polished lip
    // returns a second image in the meniscus. Keep opaque occluders
    // in front even when swimming between this lip and the end pane.
    if(strength<.001||eye.x<15.1||p.x>-12.02||p.z<6.03||p.y<16.27)discard;
    float tag=texture2D(sceneColor,xy).a;
    nearFilm=1.-smoothstep(.074,.247,abs(tag-.351));
    if(nearFilm<.01)discard;
  }
  float m=floor(ink.w+.5);
  vec3 v=normalize(eye-p),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  bool cup=p.z< -9.1;
  bool channel=m==34.;
  bool edge=m==31.||channel;
  bool bubble=m==11.;
  vec2 q=vec2((p.x+p.z)*1.326,p.y*1.17);
  float slow=fbm(q),fast=fbm(q*9.13);
  float nv=saturate(dot(n,v));
  float eta=cup?.928:.893;
  vec3 T=refract(-v,n,eta);
  float thickness=bubble?.037:cup?.165:edge?.134:.084;
  float lengthInGlass=thickness/max(.21,-dot(n,T));
  vec3 back=p+T*lengthInGlass;
  vec2 off=projected(back)-xy;
  float f0=(1.-eta)/(1.+eta);
  float fresnel=f0*f0+(1.-f0*f0)*pow(1.-nv,5.);
  float grazing=pow(1.-nv,2.);
  float rim=0.;
  if(cup){
    float r=length(p.xy-vec2(7.55,9.69));
    rim=led(r-1.18,.022)+led(r-.48,.056);
    off*=2.7+3.*rim;
  }else if(edge||bubble){
    off*=(bubble?-2.3:2.13)*(1.+.47*slow);
  }
  // The two curved interfaces differ in curvature and optical path.
  // The long, tapered return has a prismatic effect when viewed
  // through the short pane. Trace the emergent ray to the planted
  // middle of the aquarium. The silhouette is the actual moving scene.
  float wedge=0.;
  if(!edge&&!bubble&&!cup&&p.z>6.11&&p.x> -13.39){
    float level=smoothstep(12.203,12.52,p.y)*(1.-smoothstep(16.29,19.73,p.y));
    float across=smoothstep(5.82,10.37,p.z);
    wedge=level*smoothstep(.67,.949,-v.x)*smoothstep(.63,.864,abs(n.x));
    vec3 exitRay=-v-vec3(0.,.037+.063*across+.036*(p.y-14.912),.513+.021*across);
    float depth=8.38+.79*(p.z-6.1);
    off+=wedge*(projected(p+exitRay*depth)-projected(p-v*depth));
  }
  vec3 refracted=through(xy,off);
  vec3 transmittance=exp(-lengthInGlass*vec3(.612,.193,.132));
  vec3 reflected=reflect(-v,n);
  vec3 env=localLight(p,reflected,edge?.142:.198)*skyLight();
  vec3 white=vec3(.93,.986,1.)*skyLight();
  float soft=skyReflection(reflected).g;
  float incident=.09+.238*slow+.39*fast;
  float strip=led(reflected.y-.935+.072*reflected.x+.045*(slow-.5),.033);
  float windowLight=led(dot(reflected,normalize(vec3(.717,.14,.621)))-.742+.12*slow,.039);
  float caustic=waterLight(p);
  float a;
  vec3 result;
  if(cup){
    vec2 local=p.xy-vec2(7.55,9.69);
    float lip=length(local);
    float returnRing=led(lip-1.179,.011)+led(lip-.43,.032);
    float centre=1.-smoothstep(.481,.672,lip);
    float polish=.238+1.15*pow(saturate(.47+.51*dot(normalize(local+vec2(.0001)),vec2(-.31,.95))),2.);
    result=refracted*transmittance*vec3(.57,.523,.697);
    result=mix(result,vec3(.074,.078,.084)*skyLight(),.412*(1.-centre));
    result+=(.023+.104*fresnel+.017*slow)*(env+vec3(.472,.588,.788)*skyLight());
    result+=white*((.036+.122*fast)*rim+(.086+.161*slow)*strip+.079*windowLight);
    float wings=smoothstep(.46,.53,abs(local.x))*(1.-smoothstep(1.056,1.114,abs(local.x)));
    float flap=wings*(1.-smoothstep(.156,.216,abs(local.y)));
    float polishLine=wings*led(abs(local.y)-.182,.018);
    result=mix(result,vec3(.252,.266,.272)*skyLight(),flap*(.561+.2*nv));
    result+=white*(.516*polishLine*(.326+.667*slow));
    result+=white*polish*(.387+.693*fast)*returnRing;
    a=.869+.097*rim;
  }else if(edge||bubble){
    float k=led(nv-.58-.13*slow,.052);
    float glint=(.032+.178*grazing+2.16*k+1.362*strip+.84*windowLight)*incident;
    float up=abs(n.y);
    glint+=.11*caustic+(.07+.22*slow)*smoothstep(.78,.983,nv);
    glint+=(.27+fast)*(.29*soft+.198*pow(up,6.));
    result=refracted*transmittance*(.484-.385*grazing)+(.056+.435*fresnel)*env;
    result+=white*(glint+.14*fresnel);
    if(bubble)result+=(.11+.97*grazing)*white;
    float bars=led(reflected.z-.797+.084*slow,.042)+led(reflected.x-.86-.09*slow,.029);
    result+=white*(pow(saturate(.36+fast),9.)*.407*nv+.794*bars*(.784+.216*fast));
    result+=white*.492*pow(1.-nv,3.);
    // Clear acrylic has a dark internal return between narrow reflected
    // LED strips. Vary their width with the angle of the moulded edge.
    float horizontal=smoothstep(.128,.53,up);
    float notch=led(nv-.88+.021*fast,.103);
    float bright=led(nv-.445+.092*slow,.053)+.72*led(nv-.969-.02*slow,.013);
    float band=led(nv-.763+.037*slow,.044);
    float warm=led(nv-.791-.125*slow,.056)*(.13+.82*fast);
    result*=.23+.47*horizontal+.142*fast+.115*soft;
    result+=white*vec3(.89,.916,1.11)*(bright*(.217+1.57*incident)+.174*band);
    result+=skyLight()*warm*vec3(.216,.221,.031);
    result+=white*vec3(.916,.959,1.11)*(.257+.643*horizontal)*pow(saturate(.197+.5*slow+.8*fast),7.);
    float ledge=led(nv-.746-.076*fast,.022);
    result+=white*(.654+incident)*ledge;
    result+=skyLight()*vec3(.32,.462,.082)*pow(saturate(warm*1.47),2.)*led(nv-.812,.061);
    result*=1.-.535*led(nv-.9,.043);
    result+=white*(.092+horizontal)*pow(saturate(.27+slow+.47*k),7.)*(.716+.27*fast);
    result*=1.-.591*notch;
    if(!bubble)result+=refracted*vec3(.14,.174,.214)*smoothstep(.023,.38,nv);
    a=bubble?.739:channel?.102+.702*smoothstep(.42,.94,abs(v.x)):.866;
  }else{
    vec3 transparent=refracted*transmittance;
    float edgeRays=smoothstep(.698,.978,grazing);
    vec3 mirror=.62*env+white*(.167+.493*soft+.213*slow+.168*windowLight);
    result=mix(transparent*vec3(.848,.879,.761),mirror,fresnel*.59)+.014*white*(.41+incident);
    result+=white*(.037+.418*fresnel)*strip+white*.055*edgeRays;
    result*=mix(vec3(.768,.805,.799),vec3(.981),smoothstep(-.872,.352,v.x));
    // Trace the polished far rim through the prismatic channel. The
    // two nonparallel faces return separated dark and bright arrises.
    vec3 across=vec3(sign(v.x),0.,0.);
    vec3 entry=refract(-v,across,eta);
    vec3 exit=refract(entry,n,1./eta);
    float face=smoothstep(.73,.964,abs(n.x))*smoothstep(.69,.95,abs(v.x));
    if(face>.004&&p.z>5.98){
      float dz=v.x<0.?exit.z:.148+exit.z;
      float distanceToEnd=(10.-p.z)/max(.009,dz);
      vec3 hit=p+exit*distanceToEnd;
      float span=mix(19.247,20.596,step(.0,v.x));
      float height=hit.y-span+.026*(fast-.5);
      float cut=1.-(v.x<0.?smoothstep(31.2,37.6,distanceToEnd):smoothstep(24.23,31.628,distanceToEnd));
      float peak=led(height,.038)*(.342+.711*fast)+.063*led(height+.073,.074);
      float halo=led(height-.142,.027)+1.04*led(height+.231,.026);
      float screen=led(height+.157,.072);
      float edge=face*cut*mix(1.,1.324,step(.0,v.x));
      result*=1.-edge*(.618*screen+.339*led(height-.116,.108));
      result+=(vec3(1.91,2.041,2.474)*peak+vec3(.211,.46,.537)*halo)*skyLight()*edge;
      if(v.x>.0){
        float seam=led(distanceToEnd-28.816,1.519)*smoothstep(.05,.25,-height);
        result=mix(result*vec3(.864,.932,.935),skyLight()*vec3(.016,.212,.234),seam);
        result+=white*led(distanceToEnd-29.23,.31)*.3;
      }
    }
    if(p.z>9.61&&v.z>.83){
      // The near wall of the holder bends a second ray around the
      // corner towards the meniscus of the left pane.
      float reach=(p.x+15.)/max(.069,v.x);
      float drop=p.y-v.y*reach*1.292-19.338+.079*(fast-.55);
      float arc=led(drop,.053)+.28*led(drop-.098,.045);
      float plate=smoothstep(.84,.98,n.z);
      result*=1.-plate*(.51*led(drop+.123,.078)+.43*led(drop-.141,.096));
      result+=white*plate*arc*(.418+.873*slow);
    }
    a=.51+.07*grazing+.241*wedge;
  }
  // Both polished end faces look through the curved interface at the
  // mouth of the holder. Intersect the shared face in aquarium space.
  if(p.z>6.014&&p.x< -11.91&&p.y>12.19&&v.z>.761&&!bubble){
    vec3 hit=p+v*((9.78-p.z)/v.z);
    float width=hit.x+14.986;
    float throat=saturate(width/2.812);
    float headOn=smoothstep(.761,.913,v.z)*(1.-smoothstep(2.768,2.916,width));
    float h=throat*(1.-throat)*4.;
    float crest=19.686-.496*pow(h,.79)-.38*throat+.082*(slow-.5);
    float dip=hit.y-crest;
    float foot=hit.y-12.41;
    if(edge){
      float roll=smoothstep(.773,.922,abs(n.x));
      float seam=led(nv-.662,.043)+.51*led(nv-.949,.027);
      vec3 mineral=mix(vec3(.019,.044,.026),vec3(.287,.339,.027),.317+.496*slow+.17*fast);
      float stain=.133+.084*fast+.11*roll;
      vec3 bend=mix(mineral*skyLight(),result,stain);
      bend+=white*(.048+.721*seam+.153*pow(saturate(fast+.21*nv),3.));
      float current=1.-smoothstep(12.477,12.661,p.y);
      float vertical=smoothstep(.17,1.,1.-abs(n.y));
      bend*=1.-.273*vertical-.188*current;
      bend+=white*(.571+.44*fast)*led(nv-.293-.267*slow,.033);
      a=mix(a,channel?.711:.89,headOn);
      result=mix(result,bend,headOn*(channel?.714:.613));
    }
    if(headOn>.001){
      vec3 body=mix(result*.917,skyLight()*vec3(.128,.136,.099),.061);
      // Compressed secondary image in the internal return. The displaced
      // ray samples the live colour/depth pair, including the animals.
      float lower=smoothstep(.923,1.83,foot)*(1.-smoothstep(2.341,3.662,foot));
      if(lower>.0){
        vec3 flank=hit;
        flank.x=-24.36-hit.x+.513+.87*(throat-.723);
        flank.y-=.247+.231*(foot-2.162)+.098*slow;
        flank.y-=.57*max(.0,2.31-foot);
        vec3 crown=through(xy,projected(flank)-xy);
        crown=mix(crown,skyLight()*vec3(.221,.244,.149),.137);
        float middle=smoothstep(.14,1.196,width);
        body=mix(body,crown*vec3(1.117,1.107,1.046),lower*(.386+.549*middle));
      }
      float insert=width-.714-.011*(slow-.5);
      float lip=min(abs(width-.392),abs(2.563-width));
      float outline=.934*led(insert,.029)+.862*led(lip,.036);
      float highlight=led(insert-.042,.013)+led(lip-.043,.008);
      float low=led(foot-.142,.027)+.56*led(foot-1.028,.022);
      float rim=led(foot-.253,.034)+led(foot-.977,.029);
      body*=1.-.883*outline;
      body+=skyLight()*vec3(.172,.185,.019)*outline+white*.272*highlight;
      body=body*(1.-.721*rim)+white*.437*low;
      body*=1.-(1.-smoothstep(.981,1.116,foot))*vec3(.318,.289,.607);
      body+=skyLight()*vec3(.027,.031,.006)*(1.-smoothstep(.36,1.664,foot));
      if(dip>-.869){
        float boat=smoothstep(-.682,-.22,dip);
        vec3 returnPoint=hit+vec3(2.648+1.43*throat,19.011-hit.y-dip*.53,0.);
        vec3 other=through(xy,projected(returnPoint)-xy);
        float plant=saturate(.36+2.41*(other.g-other.b)+.181*fast);
        vec3 water=other*(.104+.182*plant)+vec3(.026,.031,.007)*skyLight();
        float swell=dip+.048*(fast-.5);
        float glint=.41+.955*fast;
        float plate=led(swell-.136,.021)+.963*led(swell+.199,.028);
        float shade=led(swell+.025,.061)+.851*led(swell+.331,.079);
        water*=1.-.99*shade;
        water*=vec3(1.036,1.169,.553);
        water+=white*glint*(.982*plate+.312*led(swell+.417,.033));
        water+=vec3(.357,.273,.003)*plant*skyLight()*led(swell+.101,.068);
        float bevel=min(abs(width-.123),abs(2.551-width));
        water+=white*.732*led(bevel,.024);
        float sheen=led(hit.y-19.331+.082*(fast-.5),.022);
        water=mix(water,vec3(.077,.128,.002)*skyLight(),smoothstep(19.287,19.478,hit.y)*.93);
        water+=white*.41*sheen;
        body=mix(body,water,boat);
      }
      float facing=headOn*(edge?.417+.481*smoothstep(-.37,-.128,dip):1.);
      result=mix(result,body,facing);
      a=mix(a,.862,facing);
    }
  }
  result+=flash(p)*(.041+.157*fresnel);
  if(nearFilm>.001){
    float line=1.-smoothstep(.714,.864,nv);
    float weight=edge?.621:(.544+.137*line);
    float highlight=(.377+.79*fast)*(led(p.y-18.782,.062)+.48*led(p.y-19.69,.049));
    result=result*vec3(.512,.713,.597)+skyLight()*vec3(.463,.537,.349)*highlight;
    a*=weight*nearFilm;
  }
  gl_FragColor=vec4(max(vec3(0.),result),min(a,.98));
}
`
