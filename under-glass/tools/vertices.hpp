#pragma once
#include "resume.hpp"

// Exact world-space positions and signed 16-bit normal components,
// followed by the material and a flag for instanced minerals.
struct Vertex {
  V position;
  int16_t normal[3];
  int16_t surface;
};
static_assert(sizeof(Vertex)==20);

template<class Result, class Evaluate>
void integrate(char **argv, int rays, int workers, Evaluate evaluate,int depth=0){
  const auto stamp=bake::key(argv,{32,int(sizeof(Result)),rays,depth},argv[2]);
  std::ifstream stream(argv[2],std::ios::binary|std::ios::ate);
  const std::streamoff bytes=stream.tellg();
  if(bytes<1||bytes%sizeof(Vertex))throw std::runtime_error("Bad vertex buffer");
  stream.seekg(0);
  std::vector<Vertex> vertices(bytes/sizeof(Vertex));
  if(!stream.read(reinterpret_cast<char*>(vertices.data()),bytes))throw std::runtime_error("Short read");
  const int count=vertices.size();
  const Tree tree(argv[1]);
  std::vector<Result> out(vertices.size());
  bake::run(argv[3],stamp,count,sizeof(Result),workers,4096,
    [&](int i,uint8_t *dest){
      const auto result=evaluate(tree,vertices[i],rays,i);
      std::memcpy(dest,&result,sizeof(Result));
    },[&](int first,int n,const uint8_t *tile){
      std::memcpy(out.data()+first,tile,n*sizeof(Result));
    });
  std::ofstream file(argv[3],std::ios::binary);
  if(!file.write(reinterpret_cast<const char*>(out.data()),count*sizeof(Result)))throw std::runtime_error("Cannot write cache");
}
