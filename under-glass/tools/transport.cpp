// Offline, deterministic, multi-bounce diffuse transport in centimetres.
// Only the standard library is needed. Input is the browser's rest mesh.
// Compile: c++ -O3 -ffast-math -std=c++17 -pthread transport.cpp -o trace
#include "resume.hpp"
int main(int argc,char **argv){
  if(argc<7){
    std::cerr<<"Usage: trace geometry.tri probes.raw height samples bounces threads [bed.f32]"<<std::endl;
    return 1;
  }
  const auto start=Time::now();
  const Tree tree(argv[1]);
  auto elapsed=[&](){return std::chrono::duration<double>(Time::now()-start).count();};
  std::cout<<"BVH built in "<<elapsed()<<" s"<<std::endl;
  const int ny=std::atoi(argv[3]),nz=ny,nx=ny*3/2,spp=std::atoi(argv[4]),depth=std::atoi(argv[5]),threads=std::atoi(argv[6]);
  if(ny<4||ny>256||ny%2||depth<1||spp<1||threads<1||threads>128)return 2;
  const Tank tank{tree,depth};
  const int probes=nx*ny*nz,texels=argc==8?480*320:0;
  std::vector<float> floor(texels);
  if(texels>0){
    std::ifstream f(argv[7],std::ios::binary);
    if(!f.read(reinterpret_cast<char*>(floor.data()),texels*sizeof(float)))throw std::runtime_error("Bad bed data");
  }
  std::vector<uint8_t> output(4*(probes*6+texels));
  const auto stamp=bake::key(argv,{17,ny,spp,depth,texels},texels?argv[7]:nullptr);
  bake::run(argv[2],stamp,probes+texels,24,threads,2048,
    [&](int i,uint8_t *dest){
      const bool bed=i>=probes;
      V p;
      if(bed){
        const int k=i-probes;
        p=V((k%480)/16.f-14.999f,floor[k]+.062f,(k/480)/16.f-9.999f);
      }else{
        const float step=20.f/ny;
        p=V(((i%nx)+.5f)*step-15.f,((i/nx%ny)+.5f)*step,((i/(nx*ny))+.5f)*step-10.f);
        p.y=min(p.y,water-.009f);
      }
      RNG random(hash(i+1243));
      Irradiance cube[6];
      float shift=random(),theta=random()*2*pi;
      const int count=bed?max(4,spp/2):spp;
      for(int j=0;j<count;j++){
        // Fibonacci lattice with Cranley-Patterson rotation per location.
        float t=(j+shift)/count,y=bed?std::sqrt(t):1-2*t;
        float r=std::sqrt(max(0.f,1.f-y*y));
        const V d=V(r*std::cos(theta),y,r*std::sin(theta));
        theta+=2.39996323f;if(theta>=2*pi)theta-=2*pi;
        auto light=tank.radiance(p,d,random);
        if(bed)cube[0].add(light,1.f);
        else{
          cube[d.x>0?0:1].add(light,std::abs(d.x));
          cube[d.y>0?2:3].add(light,std::abs(d.y));
          cube[d.z>0?4:5].add(light,std::abs(d.z));
        }
      }
      if(bed){
        cube[0].save(dest,1.f/count);
        std::memset(dest+4,0,20);
      }else for(int j=0;j<6;j++)cube[j].save(dest+4*j,4.f/count);
    },
    [&](int first,int n,const uint8_t *data){
      for(int row=0;row<n;row++){
        const int i=first+row;
        const auto sample=data+24*row;
        if(i>=probes)std::memcpy(output.data()+4*(5*probes+i),sample,4);
        else for(int j=0;j<6;j++)std::memcpy(output.data()+4*(i+j*probes),sample+4*j,4);
      }
    });
  store(argv[2],output);
  return 0;
}
