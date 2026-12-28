#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string.h>

namespace ba {
constexpr size_t SIZE=64, PAYLOAD=56;
enum Op : uint8_t {HELLO=1, ARM=2, SAFE=3, GPIO_WRITE=4, GPIO_READ=5,
 ADC=6, PWM=7, PULSE=8, I2C_SCAN=16, I2C_XFER=17, SPI_XFER=18};
enum Status : uint8_t {OK=0, BAD=1, DENIED=2, IO_ERROR=3, BUSY=4, UNSUPPORTED=5};
inline uint16_t crc(const uint8_t *p,size_t n) {
 uint16_t c=0xffff;
 while(n--){c^=uint16_t(*p++)<<8;for(unsigned i=0;i<8;i++)c=(c&0x8000)?uint16_t((c<<1)^0x1021):uint16_t(c<<1);}
 return c;
}
inline bool valid(const uint8_t *p) {
 return p[0]==0x42 && p[1]==0x41 && p[2]==1 && p[5]<=PAYLOAD &&
 crc(p,62)==(uint16_t(p[62])|uint16_t(p[63])<<8);
}
inline void frame(uint8_t *p,uint8_t op,uint8_t seq,const uint8_t *payload,size_t len) {
 memset(p,0,SIZE);p[0]=0x42;p[1]=0x41;p[2]=1;p[3]=op;p[4]=seq;
 if(len>PAYLOAD)len=0;
 p[5]=uint8_t(len);if(len)memcpy(p+6,payload,len);
 uint16_t c=crc(p,62);p[62]=uint8_t(c);p[63]=uint8_t(c>>8);
}
struct Parser {
 uint8_t data[SIZE];size_t used=0;
 bool feed(uint8_t b) {
  if(!used && b!=0x42)return false;
  if(used==1 && b!=0x41){used=(b==0x42)?1:0;return false;}
  data[used++]=b;
  if(used<SIZE)return false;
  if(valid(data)){used=0;return true;}
  size_t start=1;while(start+1<SIZE && !(data[start]==0x42&&data[start+1]==0x41))++start;
  if(start+1<SIZE){used=SIZE-start;memmove(data,data+start,used);}
  else {used=data[SIZE-1]==0x42?1:0;data[0]=0x42;}
  return false;
 }
};
}
