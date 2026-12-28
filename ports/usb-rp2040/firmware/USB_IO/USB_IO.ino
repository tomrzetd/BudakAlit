#include <Arduino.h>
#include <hardware/gpio.h>
#include <hardware/adc.h>
#include <hardware/pwm.h>
#include <hardware/clocks.h>
#include <hardware/i2c.h>
#include <hardware/spi.h>
#include "protocol.h"
#include "config.h"
using namespace ba;
static constexpr uint32_t EXTERNAL=0x1c7fffffu, BUS_PINS=(3u<<4)|(15u<<16);
static uint32_t owned=0,deadline=0,pulseEnd=0;
static int pulsePin=-1;
static bool armed=false;
static Parser parser;
static bool allowed(uint8_t p){return p<29 && ((1u<<p)&EXTERNAL&~BUS_PINS&BA_GPIO_MASK);}
static bool due(uint32_t now,uint32_t end){return int32_t(now-end)>=0;}
static void safe(){
 if(!armed)return;
 for(unsigned p=0;p<29;p++)if(owned&(1u<<p)){gpio_init(p);gpio_disable_pulls(p);gpio_set_dir(p,GPIO_IN);}
 owned=0;pulsePin=-1;armed=false;
#if BA_ENABLE_I2C
 i2c_deinit(i2c0);for(unsigned p=4;p<=5;p++){gpio_init(p);gpio_disable_pulls(p);}
#endif
#if BA_ENABLE_SPI
 spi_deinit(spi0);for(unsigned p=16;p<=19;p++){gpio_init(p);gpio_disable_pulls(p);}
#endif
}
static void arm(){
 if(!armed){
#if BA_ENABLE_I2C
  i2c_init(i2c0,100000);gpio_set_function(4,GPIO_FUNC_I2C);gpio_set_function(5,GPIO_FUNC_I2C);
#endif
#if BA_ENABLE_SPI
  spi_init(spi0,1000000);spi_set_format(spi0,8,SPI_CPOL_0,SPI_CPHA_0,SPI_MSB_FIRST);
  gpio_init(17);gpio_put(17,1);gpio_set_dir(17,GPIO_OUT);
  gpio_set_function(16,GPIO_FUNC_SPI);gpio_set_function(18,GPIO_FUNC_SPI);gpio_set_function(19,GPIO_FUNC_SPI);
#endif
 }
 armed=true;deadline=millis()+3000;
}
static void output(uint8_t p,bool v){gpio_init(p);gpio_put(p,v);gpio_set_dir(p,GPIO_OUT);owned|=1u<<p;}
static uint8_t run(uint8_t op,const uint8_t *x,uint8_t n,uint8_t *out,uint8_t &m){
 m=0;
 if(op==HELLO && !n){memcpy(out,"BA-USB1",7);m=7;return OK;}
 if(op==SAFE && !n){safe();return OK;}
 if(op==ARM && !n){arm();return OK;}
 if(!armed)return DENIED;
 if(op>=GPIO_WRITE&&op<=PULSE){
  if(!n)return BAD;
  uint8_t p=x[0];if(!allowed(p))return DENIED;
  if(pulsePin==p)return BUSY;
  if(op==GPIO_WRITE&&n==2&&x[1]<=1){output(p,x[1]);return OK;}
  if(op==GPIO_READ&&n==1){gpio_init(p);gpio_disable_pulls(p);owned|=1u<<p;out[0]=gpio_get(p);m=1;return OK;}
  if(op==ADC&&n==1&&p>=26&&p<=28){owned|=1u<<p;adc_gpio_init(p);adc_select_input(p-26);uint16_t v=adc_read();out[0]=v;out[1]=v>>8;m=2;return OK;}
  if(op==PWM&&n==2&&x[1]<=100){
   gpio_set_function(p,GPIO_FUNC_PWM);owned|=1u<<p;unsigned s=pwm_gpio_to_slice_num(p);
   pwm_set_clkdiv(s,float(clock_get_hz(clk_sys))/1000000.f);pwm_set_wrap(s,999);pwm_set_gpio_level(p,uint16_t(x[1])*10);pwm_set_enabled(s,true);return OK;
  }
  if(op==PULSE&&n==3){
   uint16_t ms=uint16_t(x[1])|(uint16_t(x[2])<<8);
   if(!ms||ms>1000)return BAD;
   if(pulsePin>=0)return BUSY;
   output(p,true);pulsePin=p;pulseEnd=millis()+ms;return OK;
  }
  return BAD;
 }
#if BA_ENABLE_I2C
 if(op==I2C_SCAN&&n==1){ // one explicit address per transaction; avoid long blocking scan
  if(x[0]<8||x[0]>119)return BAD;
  uint8_t b;int r=i2c_read_timeout_us(i2c0,x[0],&b,1,false,1800);
  out[0]=r==1;m=1;return OK;
 }
 if(op==I2C_XFER&&n>=3){
  uint8_t a=x[0],w=x[1],r=x[2];if(a<8||a>119||w>53||r>55||n!=3+w||(!w&&!r))return BAD;
  if(w&&i2c_write_timeout_us(i2c0,a,x+3,w,r!=0,5000)!=w){i2c_init(i2c0,100000);return IO_ERROR;}
  if(r&&i2c_read_timeout_us(i2c0,a,out,r,false,5000)!=r){i2c_init(i2c0,100000);return IO_ERROR;}
  m=r;return OK;
 }
#endif
#if BA_ENABLE_SPI
 if(op==SPI_XFER&&n>0&&n<=55){gpio_put(17,0);int r=spi_write_read_blocking(spi0,x,out,n);gpio_put(17,1);if(r!=n)return IO_ERROR;m=n;return OK;}
#endif
 return UNSUPPORTED;
}
void setup(){Serial.begin(115200);adc_init();}
void loop(){
 uint32_t now=millis();
 if(pulsePin>=0&&due(now,pulseEnd)){gpio_put(pulsePin,0);pulsePin=-1;}
 if(armed&&(!Serial||due(now,deadline)))safe();
 for(unsigned i=0;i<128&&Serial.available();i++){
  if(!parser.feed(uint8_t(Serial.read())))continue;
  uint8_t result[56]={},response[64],count=0;
  const uint8_t *f=parser.data;
  if((f[3]&0x80)||Serial.availableForWrite()<64)continue;
  result[0]=run(f[3],f+6,f[5],result+1,count);
  if(armed&&result[0]==OK)deadline=millis()+3000;
  frame(response,f[3]|0x80,f[4],result,count+1);
  Serial.write(response,sizeof response);
 }
}
