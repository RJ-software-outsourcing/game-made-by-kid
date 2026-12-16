// Sub-probe irradiance at the actual surface samples of the planted tank.
// Angular UVs use a rotated, cosine weighted Fibonacci lattice. Each side
// of a translucent leaf gets its own complete set of stratified directions.
// The first visible sky is kept separate so indirect illumination can be
// controlled in the game independently of the moving light and shadows.
#include "vertices.hpp"

using Output = std::array<uint8_t,4>;
static Output incident(const Tree &tree,const Vertex &v,int rays,uint32_t id,int depth){
  Output out{};
  const int m=v.surface&127;
  const bool mineral=v.surface&128;
  if(m==11||m>=30)return out;
  const bool thin=(m>=8&&m<=10)||m==24||m==29;
  const V n=unit(V(v.normal[0],v.normal[1],v.normal[2]));
  if(dot(n,n)<.8f)return out;
  const V u=unit(cross(n,std::abs(n.y)>.816f?V(1,0,0):V(0,1,0)));
  const V w=cross(n,u);
  const float delta=mineral?.00187f:thin?.0031f:.0054f;
  RNG random(hash(0x7d981a9bu+id));
  const Tank tank{tree,depth};
  Irradiance sum;
  const int sides=thin?2:1;
  for(int face=0;face<sides;face++){
    const V axis=face?-n:n;
    const V p=lower(V(14.999f,water-.001f,9.999f),
      upper(V(-14.999f,.001f,-9.999f),v.position+axis*delta));
    float phi=random()*2*pi,phase=random();
    const int count=rays/sides;
    for(int k=0;k<count;k++){
      const float t=(k+phase)/count;
      const V dir=axis*std::sqrt(1.f-t)+(u*std::cos(phi)+w*std::sin(phi))*std::sqrt(t);
      phi+=2.3999632297f;
      if(phi>=2*pi)phi-=2*pi;
      sum.add(tank.radiance(p,dir,random),1.f);
    }
  }
  sum.save(out.data(),1.f/rays);
  return out;
}
int main(int argc,char **argv){
  if(argc!=7){
    std::cerr<<"Usage: incident geometry.tri geometry.tri.vtx output.raw samples threads depth\n";
    return 1;
  }
  const int rays=std::atoi(argv[4]),workers=std::atoi(argv[5]),depth=std::atoi(argv[6]);
  if(workers<1||workers>128||rays<4||rays%2||rays>65534||depth<1||depth>64)
    throw std::runtime_error("Invalid sample, thread count or path length");
  integrate<Output>(argv,rays,workers,[depth](const Tree &tree,const Vertex &v,int samples,uint32_t id){
    return incident(tree,v,samples,id,depth);
  },depth);
}
