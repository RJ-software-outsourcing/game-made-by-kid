// Bake a 3 x 2 x 2 array of full-sphere reflection captures from the
// same triangulated model as the diffuse cache. Positive Y points up.
#include "resume.hpp"
#include <cstring>
constexpr int count=12;

V selectPosition(int id,const Tree& tree,const V* candidates){
  const V anchor=V(10.f*(id%3-1),6.6f+8.5f*(id/3%2),-5.f+10.f*(id/6));
  V best=anchor;
  float bestScore=-1e9f;

  // Avoid an eye inside the black ceramic, foliage or sponge. Prefer a
  // site with open water in many directions to one long view down a slit.
  for(int k=0;k<256;k++){
    const V p=candidates[k],delta=p-anchor;
    float score=-.071f*dot(delta,delta);
    for(int i=0;i<96;i++){
      const float y=2.f*((i+.5f)/96.f)-1.f,a=2.39996323f*i,r=std::sqrt(1.f-y*y);
      const V d(r*std::cos(a),y,r*std::sin(a));
      const float dist=tree.intersect(p,d,5.f).distance;
      score+=(min(3.f,dist)+(.5f-1.f/(.21f+dist))*.513f)/96.f;
    }
    if(score>bestScore){bestScore=score;best=p;}
  }
  return best;
}

int main(int argc,char **argv){
  if(argc<7){
    std::cerr<<"Usage: gloss scene.tri env.bin height samples threads sites.bin\n";
    return 1;
  }
  const int h=std::atoi(argv[3]),w=h*2,spp=std::atoi(argv[4]),threads=std::atoi(argv[5]);
  if(h<8||h>1024||spp<1||threads<1||threads>128)return 2;
  const Tree tree(argv[1]);
  const Tank tank{tree,6};
  std::array<V,count*256> sites;
  std::ifstream input(argv[6],std::ios::binary);
  if(!input.read(reinterpret_cast<char*>(sites.data()),sizeof(sites)))throw std::runtime_error("Invalid capture sites");
  std::array<V,count> centres;
  for(int id=0;id<count;id++){
    const V c=selectPosition(id,tree,sites.data()+256*id);
    centres[id]=c;
    std::cout<<"probe "<<id<<" ("<<c.x<<", "<<c.y<<", "<<c.z<<")"<<std::endl;
  }
  const int start=16+sizeof(centres);
  std::vector<uint8_t> output(start+w*h*count*4);
  const uint32_t header[4]={0x53534c47,h*1u,spp*1u,count};
  std::memcpy(output.data(),header,16);
  std::memcpy(output.data()+16,centres.data(),sizeof(centres));
  const auto stamp=bake::key(argv,{76,h,spp,count},argv[6]);
  bake::run(argv[2],stamp,h*count,4*w,threads,8,
    [&](int row,uint8_t *data){
      const V p=centres[row/h];
      if(!(row%h))std::cout<<"rendering layer "<<row/h<<std::endl;
      for(int x=0;x<w;x++){
        const int i=x+w*row;
        RNG random(hash(17379103u+i));
        V rgb;float direct=0.f;
        float shift=random(),u=random();
        for(int j=0;j<spp;j++){
          float v=(j+shift)/spp;
          const float lon=((x+u)/w-.5f)*2*pi,lat=(((row%h)+v)/h-.5f)*pi;
          const V dir(std::cos(lon)*std::cos(lat),std::sin(lat),std::sin(lon)*std::cos(lat));
          const auto s=tank.radiance(p,dir,random,true);
          rgb+=s.bounced;
          direct+=s.sky;
          u+=.61803399f;if(u>=1.f)u-=1.f;
        }
        auto convert=[&](float v,float energy){
          return uint8_t(std::sqrt(min(1.f,max(0.f,v/(energy*spp))))*255.f+.5f);
        };
        auto pixel=data+x*4;
        for(int k=0;k<3;k++)pixel[k]=convert(rgb[k],4.f);
        pixel[3]=convert(direct,16.f);
      }
    },[&](int first,int n,const uint8_t *data){
      std::memcpy(output.data()+start+first*4*w,data,n*w*4);
    });
  store(argv[2],output);
}
