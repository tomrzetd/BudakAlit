/* Host test of the actual packed Telegram gateway core with transport mock. */
#include "tiny_tg.h"
#include <stdio.h>
#include <assert.h>
#include <string.h>
#include <stdint.h>
static int (*enqueue)(const char *);
void tiny_blok_set_tg(int(*send)(const char*),int(*is)(const char*),float(*num)(void)){(void)is;(void)num;enqueue=send;}
int tiny_blok_running(void){return 1;}int tiny_blok_uses_tg(void){return 0;}
static uint32_t t;
static int answers,sends,update;
static int net(void){return 1;}static uint32_t ms(void){return t;}
static int answer(const char *q,char *o,size_t n){(void)o;(void)n;assert(!strcmp(q,"run"));answers++;return 2;}
static int http(const char *token,const char *path,const char *post,char *out,size_t cap){
 (void)token;
 if(!strcmp(path,"getMe"))snprintf(out,cap,"{\"ok\":true,\"result\":{\"username\":\"test\"}}");
 else if(strstr(path,"offset=-1"))snprintf(out,cap,"{\"ok\":true,\"result\":[{\"update_id\":1,\"message\":{\"chat\":{\"id\":123},\"text\":\"old\"}}]}");
 else if(!strcmp(path,"sendMessage")){assert(post);sends++;snprintf(out,cap,"{\"ok\":true,\"result\":{}}");}
 else if(update++==0){assert(strstr(path,"offset=2"));snprintf(out,cap,"{\"ok\":true,\"result\":[{\"update_id\":2,\"message\":{\"chat\":{\"id\":999},\"text\":\"run\"}},{\"update_id\":3,\"message\":{\"chat\":{\"id\":123},\"text\":\"run\"}}]}");}
 else snprintf(out,cap,"{\"ok\":true,\"result\":[]}");
 return 200;
}
int main(void){
 char resp[8192],out[192];tiny_tg_hal_t h={0};h.http=http;h.net_up=net;h.answer=answer;h.ms=ms;h.buf=resp;h.buf_cap=sizeof resp;h.board="TEST";
 tiny_tg_begin(&h);assert(enqueue);tiny_tg_cmd("token 123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789",out,sizeof out);tiny_tg_cmd("izinkan 123",out,sizeof out);
 tiny_tg_net_step();tiny_tg_logic_step();assert(answers==0);
 t+=3000;tiny_tg_net_step();tiny_tg_logic_step();assert(answers==1);
 t+=3000;tiny_tg_net_step();tiny_tg_logic_step();assert(sends==1); /* unauthorized ID notice only */
 t+=3000;tiny_tg_net_step();tiny_tg_logic_step();assert(sends==1); /* no automatic reply for H */
 assert(enqueue("LED on")==0);t+=3000;tiny_tg_net_step();assert(sends==2);
 puts("Gateway core: startup backlog, allowlist, Blockly reply suppression, queue PASS");
}
