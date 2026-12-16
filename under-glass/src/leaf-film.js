// WebGL 2. Opaque exterior leaves only. A thin frond can cover a
// fraction of a pixel but cost an entire 2x2 quad to shade. Keep
// derivatives and contact deformations on the original triangle.
// Resolve the light transport and specular response once per pixel.
//
// Two 128-bit attachments. Shape stores local UV, the perturbed normal,
// square-root albedo, a 15-bit shoot ID, interpolation residual and
// material. Light stores irradiance, sky visibility, the panel integral,
// stem height, displacement weight, caustics and leaf-specific detail.
// Both the depth and these attachments are recycled across screen bands.
export const writeHeader=/* glsl */`
layout(location=0) out highp uvec4 shapeOut;
layout(location=1) out highp uvec4 transportOut;
vec2 foldNormal(vec3 n) {
 n/=abs(n.x)+abs(n.y)+abs(n.z)+1.e-10;
 if(n.z<0.)n.xy=(1.-abs(n.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy));
 return n.xy;
}
uint packLightBytes(vec4 data) {
 uvec4 p=uvec4(floor(clamp(data,0.,1.)*255.+.5));
 return p.r|(p.g<<8)|(p.b<<16)|(p.a<<24);
}
`
export const writeLeaf=/* glsl */`

  float shootKey=floor(uvs.z+.5);
  uint key=uint(shootKey)|(uint(clamp(2048.5+(uvs.z-shootKey)*65536.,0.,4095.))<<15)|(uint(m)<<27);
  uvec3 rgb=uvec3(sqrt(clamp(albedo*.5,vec3(0.),vec3(1.)))*1023.+.5);
  uint paint=rgb.r|(rgb.g<<10)|(rgb.b<<20);
  // A negative alpha requests the moving-field fallback. Preserve the
  // sentinel even though the stored irradiance bytes are unsigned.
  if(incident.a<0.)paint|=0x40000000u;
  float gain=1.-smoothstep(.032,.464,length(p-rest));
  vec4 extra=vec4(0.);
  float lateral=0.,aux=0.;
  if(m==9.){
    lateral=step(.071,ink.b);
  }
  if(m==9.||m==10.){
    if(uvs.x< -1.9)aux=wave(vec2(uvs.y*7.31,uvs.x*1.48)+.21*p.yz);
  }
  if(m==10.){
    extra.x=wave(vec2(.483*rest.x+.38*rest.y,.623*rest.z));
    extra.y=wave(rest.xz*2.821+rest.y*1.114);
    extra.z=stipple(vec2(floor(uvs.z+.5)*1.438,uvs.y*41.67),vec2(dFdx(uvs.y),dFdy(uvs.y))*41.67);
    extra.w=stipple(rest.xy*vec2(3.44,5.121)+.723*rest.z,vec2(0.));
    lateral=smoothstep(.121,.435,ink.r-ink.g);
  }
  if(m==8.||m==24.){
    lateral=m==8.?1./(1.+2.36*fwidth(uvs.x)):1.-smoothstep(.018,.064+fwidth(uvs.x)*.47,abs(uvs.x));
    if(m==8.){
      float u=abs(uvs.x),s=uvs.y;
      float rib=s*49.83-5.341*u-4.877*u*u+.48*sin(s*15.85+.55*uvs.x);
      float area=length(vec2(dFdx(rib),dFdy(rib)));
      extra.x=1./(1.+area);
      extra.y=wave(p.xy*3.122+vec2(.5386,1.211)*p.z);
      extra.z=wave(vec2(.271*p.x+3.593*p.z,1.791*p.y+.336*p.z));
    }else{
      extra.x=wave(vec2(uvs.y*51.73+.68*abs(uvs.x),rest.x*2.7));
      extra.y=fbm(vec2((rest.x-rest.z)*2.9,rest.y*3.651));
      extra.w=pow(.5+.5*sin(156.*uvs.y-1.78*u+uvs.z*44.77),2.);
      extra.z=wave(p.xy*2.116+vec2(p.z,-p.z));
    }
  }
  if(m==29.)lateral=uvs.x<0.?smoothstep(.614,.989,abs((uvs.x+1.086)/.92)):smoothstep(.226,.694,1.-texture2D(lobe,uvs.xy).a);
  shapeOut=uvec4(packHalf2x16(uvs.xy),packHalf2x16(foldNormal(n)),paint,key);
  transportOut=uvec4(packLightBytes(incident),packLightBytes(vec4(surfaceResponse,uvs.w,gain)),packLightBytes(vec4(tip*2.,waterLight(p)/1.31,lateral,aux)),packLightBytes(extra));
`
export const readHeader=/* glsl */`
uniform int bandX;
vec4 extra,detail,filmData;
uniform highp usampler2D leafA,leafB;
uniform highp sampler2D leafZ;
uniform mat4 invVP;
uniform vec2 texel;
vec3 unfoldNormal(vec2 a){
 float z=1.-abs(a.x)-abs(a.y);
 return vec3(a+mix(vec2(max(-z,0.)),vec2(min(z,0.)),step(vec2(0.),a)),z);
}
vec4 lightBytes(uint a) {return vec4(uvec4(a,a>>8,a>>16,a>>24)&255u)/255.;}
`
export const readLeaf=/* glsl */`

  ivec2 cell=ivec2(gl_FragCoord.xy)-ivec2(bandX,0);
  float depth=texelFetch(leafZ,cell,0).r;
  if(depth>=1.)discard;
  gl_FragDepth=depth;
  vec4 point=invVP*vec4(2.*(gl_FragCoord.xy*texel)-1.,2.*depth-1.,1.);
  worldPos=point.xyz/point.w;
  uvec4 a=texelFetch(leafA,cell,0),b=texelFetch(leafB,cell,0);
  N=unfoldNormal(unpackHalf2x16(a.g));
  vec3 packedInk=vec3(uvec3(a.b,a.b>>10,a.b>>20)&1023u)/1023.;
  ink=vec4(packedInk*packedInk*2.,float(a.a>>27));
  incident=(a.b&0x40000000u)!=0u?vec4(-1.):lightBytes(b.r);
  filmData=lightBytes(b.g);surfaceResponse=filmData.xy;
  float identity=float(a.a&32767u)+(float((a.a>>15)&4095u)-2048.)/65536.;
  uvs=vec4(unpackHalf2x16(a.r),identity,filmData.z);
  rest=worldPos;
  extra=lightBytes(b.a);detail=lightBytes(b.b);
`
