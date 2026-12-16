#pragma once
// Shared geometry and path transport for diffuse and glossy probes.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <thread>
#include <vector>
using std::max;
using std::min;
using Time = std::chrono::steady_clock;
constexpr float pi=3.14159265358979323846f;
constexpr float infinity=1e20f;
constexpr float water=19.42f;
struct V {
  float x=0,y=0,z=0;
  V()=default;
  V(float x,float y,float z):x(x),y(y),z(z){}
  explicit V(float t):V(t,t,t){}
  float operator[](int i)const{return i==0?x:i==1?y:z;}
  V operator+(V b)const{return V(x+b.x,y+b.y,z+b.z);}
  V operator-(V b)const{return V(x-b.x,y-b.y,z-b.z);}
  V operator-()const{return V(-x,-y,-z);}
  V operator*(V b)const{return V(x*b.x,y*b.y,z*b.z);}
  V operator*(float b)const{return V(x*b,y*b,z*b);}
  V operator/(float b)const{return *this*(1.f/b);}
  V &operator+=(V b){*this=*this+b;return *this;}
  float sum()const{return x+y+z;}
  float highest()const{return max(max(x,y),z);}
};
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
inline V unit(V a){return a*(1.f/std::sqrt(max(1e-20f,dot(a,a))));}
inline V lower(V a,V b){return V(min(a.x,b.x),min(a.y,b.y),min(a.z,b.z));}
inline V upper(V a,V b){return V(max(a.x,b.x),max(a.y,b.y),max(a.z,b.z));}
inline V inv(V a){
  const auto r=[](float b){return std::abs(b)<1e-13f?1e13f:1.f/b;};
  return {r(a.x),r(a.y),r(a.z)};
}
struct RNG {
  uint32_t s;
  explicit RNG(uint32_t s):s(s|1u){}
  float operator()(){
    s^=s<<13; s^=s>>17; s^=s<<5;
    return (s>>8)*(1.f/16777216.f);
  }
  V cosine(V n){
    V a=unit(cross(n,std::abs(n.x)>.83f?V(0,1,0):V(1,0,0)));
    V b=cross(n,a);
    float phi=2*pi*(*this)(),r=(*this)(),s=std::sqrt(r);
    return n*std::sqrt(1-r)+a*(s*std::cos(phi))+b*(s*std::sin(phi));
  }
};
struct Triangle {
  V a,b,c;
  uint8_t r,g,bl,material;
  // b and c hold edge vectors once the hierarchy is built.
  V center()const{return (a+b+c)*(1.f/3.f);}
  bool leaf()const{return (material>=8&&material<=10)||material==24||material==29;}
  V reflectance()const{
    V a=V(r,g,bl)*(1.f/255);
    V linear=a*a;
    if(leaf())return lower(V(.86f),linear*V(1.06f,1.17f,.92f)+V(.031f,.045f,.012f));
    return lower(V(.88f),linear);
  }
};
static_assert(sizeof(Triangle)==40);
struct Box {
  V lo=V(infinity),hi=V(-infinity);
  void include(V p){lo=lower(lo,p);hi=upper(hi,p);}
  void include(const Box &b){lo=lower(lo,b.lo);hi=upper(hi,b.hi);}
  void include(const Triangle &t){include(t.a);include(t.b);include(t.c);}
  float area()const{V s=upper(V(0),hi-lo);return s.x*s.y+s.y*(s.x+s.z);}
  float entry(V p,V d,float until)const{
    V a=(lo-p)*d,b=(hi-p)*d;
    V t=lower(a,b),u=upper(a,b);
    float near=max(max(0.f,t.x),max(t.y,t.z));
    float far=min(min(until,u.x),min(u.y,u.z));
    return near<=far?near:infinity;
  }
};
struct Node {
  Box bounds;
  uint32_t first=0,count=0;
};
struct Hit{
  const Triangle *face=nullptr;
  float distance;
  explicit Hit(float d):distance(d){}
};
// Contiguous sibling pairs and a binned surface area heuristic. Very small
// and coplanar elements (moss, filter pores) stop before the depth limit.
struct Tree{
  std::vector<Triangle> tris;
  std::vector<Node> nodes;
  explicit Tree(const char* path){
    std::ifstream file(path,std::ios::binary|std::ios::ate);
    const std::streamoff bytes=file.tellg();
    if(bytes<=0||bytes%sizeof(Triangle))throw std::runtime_error("Invalid triangle stream");
    tris.resize(bytes/sizeof(Triangle));
    file.seekg(0);
    if(!file.read(reinterpret_cast<char*>(tris.data()),bytes))throw std::runtime_error("Incomplete triangle stream");
    nodes.reserve(tris.size());
    nodes.resize(1);
    build(0,0,tris.size(),0);
    for(auto &t:tris){t.b=t.b-t.a;t.c=t.c-t.a;}
    std::cout<<tris.size()<<" triangles, "<<nodes.size()<<" nodes"<<std::endl;
  }
  void build(uint32_t node,uint32_t start,uint32_t end,int depth){
    Box bounds,centres;
    for(uint32_t i=start;i<end;i++){bounds.include(tris[i]);centres.include(tris[i].center());}
    const uint32_t count=end-start;
    nodes[node]={bounds,start,count};
    if(count<=5||depth>=39)return;
    V spread=centres.hi-centres.lo;
    int axis=spread.x>=spread.y&&spread.x>=spread.z?0:spread.y>spread.z?1:2;
    if(spread[axis]<1e-6f)return;
    const int bins=14;
    float scale=(bins-.0001f)/spread[axis],low=centres.lo[axis];
    auto bin=[=](const Triangle &t){return min(bins-1,max(0,int((t.center()[axis]-low)*scale)));};
    Box boxes[bins];
    uint32_t counts[bins]={};
    for(uint32_t i=start;i<end;i++){
      int k=bin(tris[i]);boxes[k].include(tris[i]);++counts[k];
    }
    Box left,right;
    uint32_t n=0;
    float cost[bins];
    for(int k=0;k<bins-1;k++){left.include(boxes[k]);n+=counts[k];cost[k]=left.area()*n;}
    float best=bounds.area()*(count-.7f);
    int split=-1;
    n=0;
    for(int k=bins-1;k>0;k--){
      right.include(boxes[k]);n+=counts[k];
      float c=cost[k-1]+n*right.area();
      if(c<best&&n>0&&n<count){best=c;split=k;}
    }
    if(split<0&&count<24)return;
    uint32_t mid=split<0?start:std::partition(tris.begin()+start,tris.begin()+end,
      [&](const Triangle &t){return bin(t)<split;})-tris.begin();
    if(mid==start||mid==end)mid=start+count/2;
    uint32_t index=nodes.size();
    nodes[node].count=0;
    nodes[node].first=index;
    nodes.resize(index+2);
    build(index,start,mid,depth+1);
    build(index+1,mid,end,depth+1);
  }
  template<bool any=false>
  Hit intersect(V p,V d,float limit)const{
    V reciprocal=inv(d);
    Hit hit(limit);
    struct Item{uint32_t id;float t;};
    Item stack[48];
    stack[0]={0,0.f};
    int size=1;
    while(size>0){
      const Item item=stack[--size];
      if(item.t>hit.distance)continue;
      const Node &n=nodes[item.id];
      if(n.count){
        auto end=n.first+n.count;
        for(uint32_t j=n.first;j<end;j++){
          const Triangle &t=tris[j];
          V h=cross(d,t.c);
          float det=dot(t.b,h);
          if(std::abs(det)<1e-12f)continue;
          V s=p-t.a;
          const float invdet=1.f/det;
          float u=dot(s,h)*invdet;
          if(u<0||u>1)continue;
          V q=cross(s,t.b);
          float v=dot(d,q)*invdet;
          if(v<0||v+u>1)continue;
          float depth=dot(t.c,q)*invdet;
          if(depth>.00034f&&depth<hit.distance){
            hit.distance=depth;
            hit.face=&t;
            if constexpr(any)return hit;
          }
        }
      }else{
        uint32_t a=n.first,b=a+1;
        float l=nodes[a].bounds.entry(p,reciprocal,hit.distance);
        float r=nodes[b].bounds.entry(p,reciprocal,hit.distance);
        if(l<r){std::swap(a,b);std::swap(l,r);}
        if(l<hit.distance)stack[size++]={a,l};
        if(r<hit.distance)stack[size++]={b,r};
      }
    }
    return hit;
  }
};


// The softbox and the more directional LED bank are sampled separately.
// The direct LED term remains a dynamic shadow map in the browser.
struct Sample { V bounced; float sky=0; };
struct Tank {
  const Tree &tree;
  const int depth;
  Sample radiance(V p,V d,RNG &random,bool glossy=false)const{
    V beta=V(1.f);
    Sample result;
    int hits=0,mirrors=0;
    for(int segment=0;segment<depth+5;segment++){
      V wall=V(d.x>0?15.f:-15.f,d.y>0?water:0,d.z>0?10.f:-10.f);
      const V reach=(wall-p)*inv(d);
      int axis=reach.x<reach.y&&reach.x<reach.z?0:reach.y<reach.z?1:2;
      const float end=max(0.f,reach[axis]);
      const auto hit=tree.intersect(p,d,end);
      const float dist=hit.distance;
      p+=d*dist;
      // Water transmittance over one segment (slightly higher in amber).
      beta=beta*V(1/(1+.012f*dist),1/(1+.007f*dist),1/(1+.009f*dist));
      if(!hit.face){
        float cosine=std::abs(d[axis]);
        if(axis==1&&d.y<0.f)break;
        // Total internal reflection at the glass-air or water-air boundary.
        if(cosine<.659f&&mirrors++<4){
          if(axis==0)d.x=-d.x;
          if(axis==1)d.y=-d.y;
          if(axis==2)d.z=-d.z;
          p+=d*.001f;
          beta=beta*V(.963f,.987f,.981f);
          continue;
        }
        float light=axis==1?1.34f+.45f*max(0.f,1.f-std::abs(p.z)*.1f):.32f+.41f*p.y/water;
        if(glossy && !hits){
          if(axis==1){
            // Two long LED strips above the rim. Their integrated diffuse
            // energy is accounted for separately by next-event estimation.
            const float q=p.z+1.23f*d.z;
            const float span=std::abs(p.x+1.23f*d.x);
            if(span<13.83f){
              float off=std::abs(std::abs(q-1.27f)-2.92f);
              if(off<.43f)light+=9.71f;
              if(off<.079f)light+=3.5f;
            }
          }else{
            light*=.63f;
          }
        }
        if(!hits)result.sky=light*beta.y;
        else result.bounced+=beta*(axis==1?V(1.f,.98f,.927f):V(.96f,1.f,1.021f))*light;
        break;
      }
      const Triangle &face=*hit.face;
      V n=unit(cross(face.b,face.c));
      if(dot(n,d)>0)n=-n;
      beta=beta*face.reflectance();
      const float pass=face.leaf()?.432f:0.f;
      ++hits;
      if(hits>=2){
        const float chance=min(.94f,max(.14f,beta.highest()*3.7f));
        if(random()>chance)break;
        beta=beta/chance;
      }
      // Next-event estimation toward the panel, with a real visibility ray.
      const V sunlight=unit(V(.285f+random()*.88f-.44f,1.f,.12f+random()*.66f-.33f));
      const float facing=dot(n,sunlight);
      const float projected=facing>0?facing*(1-pass):-facing*pass;
      if(projected>.0001f){
        const float path=(water-p.y)/sunlight.y;
        if(path>0&&!tree.intersect<true>(p+sunlight*.0012f,sunlight,path).face)
          result.bounced+=beta*V(1.f,.982f,.881f)*(projected*2.38f/(1+.009f*path));
      }
      if(hits==depth)break;
      if(pass>0&&random()<pass)n=-n;
      d=random.cosine(n);
      p+=n*.001f;
    }
    return result;
  }
};
static uint32_t hash(uint32_t n){
  n=(n^(n>>16))*0x7feb352du;n=(n^(n>>15))*0x846ca68bu;
  return n^(n>>16);
}
inline void store(const char *path,const std::vector<uint8_t>& data){
  std::ofstream file(path,std::ios::binary);
  if(!file.write(reinterpret_cast<const char*>(data.data()),data.size()))throw std::runtime_error("Cannot write lighting data");
}
struct Irradiance {
  V indirect;
  float direct=0;
  void add(const Sample &s,float weight){
    indirect+=s.bounced*weight;
    direct+=s.sky*weight;
  }
  void save(uint8_t *dest,float factor)const{
    auto encode=[](float x){return uint8_t(255.f*std::sqrt(min(1.f,max(0.f,x)))+.5f);};
    for(int j=0;j<3;j++)dest[j]=encode(indirect[j]*factor/1.6f);
    dest[3]=encode(direct*factor/2.f);
  }
};
