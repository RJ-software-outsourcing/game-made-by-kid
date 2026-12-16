// Resolve sub-probe contact shadows and visibility of the broad panel.
// Each mesh vertex retains its response when leaves bend in the current.
// The narrow, moving key light and the headlamp still trace the live pose.
#include "vertices.hpp"

struct Visibility {uint8_t openness, panel;};
static_assert(sizeof(Visibility)==2);
static float turn(float a){
  a+=2.3999632297f;
  return a>=2*pi?a-2*pi:a;
}
static Visibility sample(const Tree &tree,const Vertex &v,int count,uint32_t id){
  const bool sand=(v.surface&128)!=0;
  const int m=v.surface&127;
  const bool leaf=(m>=8&&m<=10)||m==24||m==29;
  if(m==11||m>=30)return {255,255};
  const V n=unit(V(v.normal[0],v.normal[1],v.normal[2]));
  if(dot(n,n)<.8f)return {170,100};
  const V x=unit(cross(n,std::abs(n.y)>.836f?V(1,0,0):V(0,1,0)));
  const V z=cross(n,x);
  const float scale=sand?.158f:leaf?.31f:m==3?.226f:m==25?.174f:.415f;
  const float maxDist=scale*3.4f;
  const float epsilon=sand?.00187f:leaf?.0031f:.0054f;
  const V p=v.position;
  RNG rand(hash(2181u+id));
  const float shift=rand();
  float a=2*pi*rand(),occluded=0,sky=0;
  for(int j=0;j<count;j++){
    // Stratified, cosine-weighted hemisphere. At a very thin leaf a
    // second side can receive light, so we integrate over both sides.
    const float t=(j+shift)/count,h=std::sqrt(1.f-t);
    const V side=leaf&&(j&1)?-n:n;
    const V ray=side*h+(x*std::cos(a)+z*std::sin(a))*std::sqrt(t);
    a=turn(a);
    const auto hit=tree.intersect(p+side*epsilon,ray,maxDist);
    if(hit.face){
      float d=hit.distance/scale;
      // A leaf intercepts part of the sky. Beer attenuation through
      // several leaves is accounted for in the main transport field.
      float amount=hit.face->leaf()?.836f:1.f;
      occluded+=amount*(1.f/(1.f+d*d)-.07961f)*1.0865f;
    }
  }
  // A blue-noise-shifted area sample for the broad rectangular bank.
  // A path may pass through two thin leaves before reaching the panel.
  int samples=count/2;
  const float off=rand();
  float u=rand();
  for(int j=0;j<samples;j++){
    const float v=(j+off)/samples;
    const V direction=unit(V((u-.41f)*1.034f,1.f,(v-.52f)*.75f));
    u+=.61803398875f;
    if(u>=1.f)u-=1.f;
    V origin=p+direction*.0031f;
    float weight=1.f;
    for(int k=0;k<3;k++){
      float limit=max(.001f,(water-origin.y)/direction.y);
      const auto hit=tree.intersect(origin,direction,limit);
      if(!hit.face){sky+=weight;break;}
      if(!hit.face->leaf())break;
      weight*=.382f;
      origin+=direction*(hit.distance+.0023f);
    }
  }
  const auto byte=[](float x){return uint8_t(.5f+255.f*min(1.f,max(0.f,x)));};
  return {byte(1-occluded/count),byte(std::sqrt(sky/samples))};
}

int main(int argc,char **argv){
  if(argc!=6){
    std::cerr<<"Usage: canopy world.tri world.tri.vtx output.raw rays threads\n";
    return 1;
  }
  const int rays=std::atoi(argv[4]),workers=std::atoi(argv[5]);
  if(workers<1||rays<4||rays%2!=0)throw std::runtime_error("Invalid sample or thread count");
  integrate<Visibility>(argv,rays,workers,sample);
}
