#include "../ports/usb-rp2040/firmware/USB_IO/protocol.h"
#include <cassert>
#include <cstdio>
int main(){
 using namespace ba;
 const uint8_t standard[]="123456789";assert(crc(standard,9)==0x29b1);
 uint8_t f[SIZE],payload[3]={15,100,0};
 frame(f,PULSE,42,payload,3);assert(valid(f));assert(f[5]==3);
 Parser p;assert(!p.feed(99));assert(!p.feed(0x42));assert(!p.feed(0x42));
 for(unsigned i=1;i<SIZE;i++)assert(p.feed(f[i])==(i==SIZE-1));
 f[12]^=1;for(auto c:f)assert(!p.feed(c));f[12]^=1;
 for(unsigned i=0;i<SIZE;i++)assert(p.feed(f[i])==(i==SIZE-1));
 puts("C++ BA-USB1 protocol/parser PASS");
}
