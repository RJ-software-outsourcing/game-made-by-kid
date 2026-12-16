#pragma once
#include "transport.hpp"
#include <filesystem>
#include <mutex>
#include <cstring>

// Work is repeatable per sample id. Record full tiles only. Changing the
// thread count, deleting an incomplete tile or restarting mid-bake does
// not change the sequence of rays for a point. Fingerprint scene data,
// the sampling settings and the executable independently of the output.
namespace bake {
namespace fs=std::filesystem;
using Byte=uint8_t;
inline uint64_t digest(uint64_t key,const void *data,size_t count){
  auto p=static_cast<const Byte*>(data);
  while(count--)key=(key^*p++)*1099511628211ULL;
  return key;
}
inline uint64_t source(uint64_t key,const char *path){
  std::ifstream file(path,std::ios::binary);
  if(!file)throw std::runtime_error(std::string("Cannot fingerprint ")+path);
  std::vector<Byte> buffer(262144);
  uint64_t size=0;
  while(file.read(reinterpret_cast<char*>(buffer.data()),buffer.size())||file.gcount()){
    key=digest(key,buffer.data(),file.gcount());
    size+=file.gcount();
  }
  if(!file.eof())throw std::runtime_error("Cannot read bake inputs");
  return digest(key,&size,sizeof(size));
}
inline uint64_t key(char **argv,std::initializer_list<int> settings,const char *aux=nullptr){
  uint64_t seed=14695981039346656037ULL;
  if(fs::exists(argv[0]))seed=source(seed,argv[0]);
  seed=source(seed,argv[1]);
  if(aux)seed=source(seed,aux);
  return digest(seed,settings.begin(),settings.size()*sizeof(int));
}
struct Tile {
  uint64_t key,first,size,check;
};
static_assert(sizeof(Tile)==32);
inline bool restore(const fs::path &name,Tile id,Byte *out){
  std::ifstream input(name,std::ios::binary);
  Tile file;
  return input.read(reinterpret_cast<char*>(&file),sizeof(file))
    && file.key==id.key && file.first==id.first && file.size==id.size
    && input.read(reinterpret_cast<char*>(out),file.size)
    && file.check==digest(file.key^file.first,out,file.size)
    && input.peek()==std::ifstream::traits_type::eof();
}
inline void save(const fs::path &name,Tile id,const Byte *data){
  id.check=digest(id.key^id.first,data,id.size);
  const auto temp=name.string()+".writing";
  std::ofstream file;
  file.exceptions(std::ios::failbit|std::ios::badbit);
  file.open(temp,std::ios::binary|std::ios::trunc);
  file.write(reinterpret_cast<const char*>(&id),sizeof(id));
  file.write(reinterpret_cast<const char*>(data),id.size);
  file.close();
  fs::rename(temp,name);
}
template<class Compute,class Collect>
void run(const char *output,uint64_t key,int count,int stride,int workers,int group,Compute compute,Collect collect){
  const fs::path dir=std::string(output)+".parts";
  fs::create_directories(dir);
  const auto started=Time::now();
  const int tiles=(count+group-1)/group;
  std::atomic<int> next{0},done{0},hit{0};
  std::atomic<bool> stop{false};
  std::mutex lock;
  std::exception_ptr error;
  std::cout<<tiles<<" tiles of up to "<<group<<" samples, "<<workers<<" threads, id "<<key<<std::endl;
  auto worker=[&](){
    try{
      std::vector<Byte> buffer(size_t(group)*stride);
      while(!stop){
        const int k=next.fetch_add(1,std::memory_order_relaxed);
        if(k>=tiles)break;
        const int first=k*group,n=min(group,count-first);
        const Tile id{key,uint64_t(first),uint64_t(n)*stride,0};
        const auto name=dir/(std::to_string(first)+".part");
        if(restore(name,id,buffer.data()))hit+=n;
        else{
          for(int i=0;i<n;i++)compute(first+i,buffer.data()+i*stride);
          save(name,id,buffer.data());
        }
        collect(first,n,buffer.data());
        const int total=done.fetch_add(1)+1;
        if(total%max(1,tiles/200)==0||total==tiles){
          const double elapsed=std::chrono::duration<double>(Time::now()-started).count();
          std::printf("%6.2f%%   %.2fs  %d / %d tiles, %d cached samples\n",100.*total/tiles,elapsed,total,tiles,int(hit));
          std::fflush(stdout);
        }
      }
    }catch(...){
      stop=true;
      std::lock_guard<std::mutex> guard(lock);
      if(!error)error=std::current_exception();
    }
  };
  std::vector<std::thread> pool;
  for(int i=0;i<min(workers,tiles);i++)pool.emplace_back(worker);
  for(auto &thread:pool)thread.join();
  if(error)std::rethrow_exception(error);
}
}
