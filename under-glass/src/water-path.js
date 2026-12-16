// Distances along a ray in tank units. Place the most samples near the
// helmet, where the cone of the lamp and a passing shrimp change quickly.
// The far plane covers even the longest possible water diagonal.
export const distances=[0,.45,1.18,2.31,4.17,7.52,13.41,23.69,41.4]
export const slots=['waterNear','waterMid','waterFar','waterEnd']
const path=distances.map(d=>d.toFixed(2))
const pair=i=>'interval('+path[i]+','+path[i+1]+')'

export const bands=slots.map((_,i)=>'layout(location='+i+') out vec4 layer'+i+';').join('\n')
export const integrate=slots.map((_,i)=>'  layer'+i+'=vec4('+pair(2*i)+','+pair(2*i+1)+');').join('\n')
export const alongRay=/* glsl */`
uniform float column;
uniform sampler2D ${slots.join(',')};
vec2 portion(vec4 terms,float d,vec3 edges){
  vec2 overlap=clamp((vec2(d)-edges.xy)/(edges.yz-edges.xy),0.,1.);
  return terms.xy*overlap.x+terms.zw*overlap.y;
}
vec2 volumeAlong(vec2 coord,float d){
  vec2 light=vec2(0.);
${slots.map((name,i)=>'  light+=portion(texture2D('+name+',coord),d,vec3('+path.slice(2*i,2*i+3).join(',')+'));').join('\n')}
  return light*(vec2(8.,12.)/max(.001,d));
}
`
