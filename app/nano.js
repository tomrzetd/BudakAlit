/* Shared BN1 source pack; hardware classification is separate from runtime choice. */
(function(root){
"use strict";
const KEY=new TextEncoder().encode("BudakAlit:pack:v1:7f3c9a2e5b1d");
const BOARDS=Object.freeze({uno:"arduino:avr:uno",nano:"arduino:avr:nano:cpu=atmega328","nano-old":"arduino:avr:nano:cpu=atmega328old"});
const PORTS=Object.freeze({
 ch592f:{name:"CH592F",guide:"SDK resmi openwch/ch592 bukan Arduino core. Untuk Arduino: install core CH592F yang sesuai modul (lihat docs/PORTS.md). Buka arduino/BudakAlit_Portable/BudakAlit_Portable.ino, pilih board persis, edit pins_local.h lalu Verify. Tidak ada FQBN yang ditebak."},
 bk7238:{name:"BK7238",guide:"Windows Arduino IDE: install SparkleIOT Beken dari URL https://github.com/Sparkleiot/BKduino/releases/download/global/package_Sparkleiot_BK_index.json, pilih BK7238, edit pins_local.h, Verify. Alternatif LibreTiny: pio run (jangan samakan nomor pin kedua core)."},
 bk7252n:{name:"BK7252N_A9",guide:"ArduBeken-Vision (Arduino core riset): pilih A9 BK7252N VERIFY ONLY.\narduino-cli compile --fqbn tomrzetd:bk7252:a9_bk7252n_compile arduino/BudakAlit_Portable\n# Jangan Upload: core kandidat U, bootloader N dan GPIO belum terbukti."},
 rp2040usb:{name:"RP2040_USB_BN1",guide:"Raspberry Pi Pico RP2040 dengan Arduino-Pico core.\narduino-cli compile --fqbn rp2040:rp2040:rpipico arduino/BudakAlit_Portable\n# Edit pins_local.h sesuai pin yang aman dahulu.\n# Upload Pico via BOOTSEL; buka editor Blockly dengan USB CDC.\n# Ini firmware BN1 CLI, bukan firmware BA-USB1 biner (lihat USB Host)."},
 mt6261da:{name:"MT6261DA",guide:"MT6261DA smartwatch · WizIO-MTK (PlatformIO Arduino, compile-only). Baca docs/MT6261DA.md.\ncd arduino/BudakAlit_Portable\npio run\n# Profil upstream mtk-m66 hanya probe kompilasi, bukan pinmap smartwatch.\n# Jangan upload sebelum full backup, recovery dan board-specific bootloader terbukti."},
 jl6965a:{name:"JL_AC6965A",guide:"Install Arduino core/SDK JL AC6965A dari ArduBoard (https://arduboard.nyaahibi.web.id/); pastikan versi / board yang benar. Edit pins_local.h, pilih board pada IDE dan Verify. API dan FQBN belum terverifikasi."}
});
const EDGE=Object.freeze({
 edison:{name:"EDISON",label:"Intel Edison",cpu:"x86 Intel Atom · 2 core · 500 MHz",ram:"1 GB",storage:"4 GB eMMC",os:"Yocto Linux",gpio:"sysfs / libmraa (opsional, belum diuji pada Edison)",guide:"cd linux\nmake\n./budakalit-bn1 --board EDISON\n\n# Jika libmraa + header yang cocok dengan Yocto tersedia:\n# make clean && make MRAA=1\n# Setelah verifikasi pinmux, tambahkan --pin N (nomor GPIO yang aman)."},
 uz801:{name:"UZ801",label:"FY_UZ801_V3.2 · Qualcomm MSM8916",cpu:"4× Cortex-A53 · ARMv8 (ABI Linux perlu dicek)",ram:"512 MB (referensi)",storage:"4 GB eMMC (referensi)",os:"Debian/OpenStick atau OpenWrt yang cocok",gpio:"GPIO character device · offset line, tanpa pin default; ukur level I/O",status:"Eksperimental · GPIO chardev",guide:"# Linux harus sudah berjalan; ini bukan image OS.\nsh linux/inventory.sh\ncd linux\nmake\n./budakalit-bn1 --board UZ801\n# Setelah pinmux/level/pad diverifikasi: --gpiochip /dev/gpiochipN --pin LINE\n# Telegram opsional: baca README.md; python3 telegram_bridge.py"},
 vocore:{name:"VOCORE",label:"VoCore 1.0 RT5350F",cpu:"MIPS32 little-endian · 360 MHz",ram:"32 MB",storage:"16 MB NOR",os:"OpenWrt",gpio:"sysfs GPIO (pinmux dan akses wajib diverifikasi)",guide:"# Gunakan SDK OpenWrt yang cocok dengan firmware board.\ncd linux\nmake CC=/path/to/target-mipsel-gcc\n# Salin executable ke board melalui SSH / media yang sesuai.\n./budakalit-bn1 --board VOCORE\n# Setelah verifikasi pinmux, tambahkan --pin N (nomor GPIO yang aman)."}
});
const MT_GUIDE=String.raw`# MT6261DA — Arduino/PlatformIO research (BN1)
Chip marking on sample: MT6261DA. WizIO documents ARM7EJ-S 260 MHz, 4 MB RAM / 4 MB flash
for reference MT6261/MT250x designs; the smartwatch capacity and pin map are not verified.
The upstream Arduino platform is based on reverse engineering, without GSM support;
its bare-metal C/C++ builder is described as unfinished.
Reference: https://github.com/Wiz-IO/wizio-mtk

1. Identify USB/UART pads, measure the I/O rail; use a matching level translator.
   Do not assume 3.3 V tolerance. Save and independently verify a full original flash
   backup including device-specific calibration/NVRAM with a compatible readback tool.
   Keep backups private. No generic BROM address, boot sequence or erase is provided.
2. Install PlatformIO and review the upstream platform and its tool dependencies.
   The included platformio.ini uses upstream mtk-m66 only as a **compile probe**,
   not a smartwatch board definition. Run pio run in arduino/BudakAlit_Portable.
   If the Arduino core API or compiler is incompatible, fix the port before flashing.
   Do not use the Upload button or M66/LinkIt firmware on this board.
3. The common portable sketch starts with an empty GPIO allowlist and ADC/PWM off.
   After verifying the board-specific bootloader/recovery, UART and exact pin map,
   use /info at 115200, then enable only one verified safe LED pin in pins_local.h.
4. Blockly editor: web/blok_nano.html. The optional ESP8266 gateway is separate;
   follow docs/BN1_TELEGRAM.md when exported. GSM/GPRS, Bluetooth, LCD, I2C and SPI
   are research milestones, not features of BN1 today. No Tiny3 model included.

A successful reference-board compile is not proof of smartwatch boot or peripherals.
`;
const UZ_MAIN=String.raw`/* UZ801 Linux BN1: GPIO character-device v1, explicit chip + line allowlist. */
#define _POSIX_C_SOURCE 200809L
#include "bn_cli.h"
#include <errno.h>
#include <fcntl.h>
#include <linux/gpio.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <time.h>
#include <unistd.h>

#define N 16
static int chip = -1, pins[N], handles[N], modes[N], count;
static volatile sig_atomic_t quit;
static void stop(int s){(void)s;quit=1;}
static uint32_t ms(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return (uint32_t)((uint64_t)t.tv_sec*1000u+t.tv_nsec/1000000u);}
static int idx(int32_t p){for(int i=0;i<count;i++)if(pins[i]==p)return i;return -1;}
static void drop(int i){if(handles[i]>=0)close(handles[i]);handles[i]=-1;modes[i]=0;}
static void release(void){for(int i=0;i<count;i++)drop(i);}
static int claim(int i,int mode,int value){
 if(i<0||chip<0)return 0;
 if(handles[i]>=0&&modes[i]==mode)return 1;
 drop(i);
 struct gpiohandle_request r={0};
 r.lineoffsets[0]=(unsigned)pins[i];r.lines=1;
 r.flags=mode==1?GPIOHANDLE_REQUEST_INPUT:GPIOHANDLE_REQUEST_OUTPUT;
 r.default_values[0]=(unsigned char)value;
 snprintf(r.consumer_label,sizeof r.consumer_label,"budakalit-bn1");
 /* Kernel refuses lines owned by another driver. No forced pinmux changes. */
 if(ioctl(chip,GPIO_GET_LINEHANDLE_IOCTL,&r)<0)return 0;
 handles[i]=r.fd;modes[i]=mode;return 1;
}
static int dout(int32_t p,int32_t v){
 int i=idx(p);if(v<0||v>1||!claim(i,2,v))return 0;
 struct gpiohandle_data d={0};d.values[0]=(unsigned char)v;
 return ioctl(handles[i],GPIOHANDLE_SET_LINE_VALUES_IOCTL,&d)==0;
}
static int din(int32_t p,uint8_t pull,int32_t *v){
 int i=idx(p);if(pull||!claim(i,1,0))return 0;
 struct gpiohandle_data d={0};
 if(ioctl(handles[i],GPIOHANDLE_GET_LINE_VALUES_IOCTL,&d)<0)return 0;
 *v=d.values[0]?1:0;return 1;
}
static int adc(int32_t p,int32_t *v){(void)p;(void)v;return 0;}
static int pwm(int32_t p,int32_t v){(void)p;(void)v;return 0;}
static const bn_hal_t hal={ms,dout,din,adc,pwm,release};
static void reply(const char *s){puts(s);fflush(stdout);}
static int usage(const char *exe){
 fprintf(stderr,"Usage: %s [--board UZ801] [--gpiochip /dev/gpiochipN --pin LINE]... [--program file.bn1 [--run]]\n",exe);
 return 2;
}
int main(int argc,char **argv){
 const char *device=NULL,*program=NULL;int run=0;
 for(int i=0;i<N;i++)handles[i]=-1;
 for(int i=1;i<argc;i++){
  if(!strcmp(argv[i],"--board")&&i+1<argc){if(strcmp(argv[++i],"UZ801"))return usage(argv[0]);}
  else if(!strcmp(argv[i],"--gpiochip")&&i+1<argc){if(device)return usage(argv[0]);device=argv[++i];}
  else if(!strcmp(argv[i],"--pin")&&i+1<argc){char *e;errno=0;const char *s=argv[++i];long n=strtol(s,&e,10);if(errno||e==s||*e||n<0||n>65535||count==N||idx(n)>=0)return usage(argv[0]);pins[count++]=(int)n;}
  else if(!strcmp(argv[i],"--program")&&i+1<argc)program=argv[++i];
  else if(!strcmp(argv[i],"--run"))run=1;
  else return usage(argv[0]);
 }
 if(count&&!device)return usage(argv[0]);
 if(device){
  const char *p="/dev/gpiochip";size_t n=strlen(p);
  if(strncmp(device,p,n)||!device[n]||strspn(device+n,"0123456789")!=strlen(device+n))return usage(argv[0]);
  chip=open(device,O_RDONLY|O_CLOEXEC);
  struct gpiochip_info info={0};
  if(chip<0||ioctl(chip,GPIO_GET_CHIPINFO_IOCTL,&info)<0){perror("gpiochip");if(chip>=0)close(chip);return 3;}
  for(int i=0;i<count;i++)if((unsigned)pins[i]>=info.lines){close(chip);return usage(argv[0]);}
 }
 bn_cli_t c;bn_cli_init(&c,&hal,"UZ801",reply);signal(SIGINT,stop);signal(SIGTERM,stop);
 int rc=2;
 if(program){uint8_t b[BN_CODE_MAX+1];FILE *f=fopen(program,"rb");if(!f)goto cleanup;size_t n=fread(b,1,sizeof b,f);int bad=ferror(f);fclose(f);if(bad||n>BN_CODE_MAX||!bn_load(&c.vm,b,(uint16_t)n))goto cleanup;}
 if(run&&(!program||!bn_start(&c.vm)))goto cleanup;
 reply("READY BudakAlit BN1");int input=1;
 while(!quit){bn_step(&c.vm);if(run&&!c.vm.running)break;
  struct pollfd p={STDIN_FILENO,POLLIN,0};int r=poll(input?&p:NULL,input?1:0,2);
  if(r>0&&(p.revents&(POLLIN|POLLHUP))){unsigned char b[32];ssize_t n=read(STDIN_FILENO,b,sizeof b);if(n<=0){input=0;if(!run)break;}else for(ssize_t i=0;i<n;i++)bn_cli_feed(&c,b[i]);}
  else if(r<0&&errno!=EINTR)break;
 }
 rc=c.vm.error?1:0;
cleanup:
 bn_stop(&c.vm);
 if(chip>=0)close(chip);
 return rc;
}
`;
const UZ_INVENTORY=String.raw`#!/bin/sh
# Read-only inventory; does not read modem credentials or flash contents.
for f in /proc/device-tree/model /proc/device-tree/compatible; do
  if [ -r "$f" ]; then echo "$f"; tr '\000' '\n' < "$f"; fi
done
uname -a
cat /proc/meminfo | head -n 4
cat /proc/partitions
for d in /dev/gpiochip* /dev/i2c-* /dev/spidev* /dev/ttyMSM* /dev/ttyUSB*; do
  [ ! -e "$d" ] || ls -l "$d"
done
if command -v gpiodetect >/dev/null 2>&1; then gpiodetect; fi
if command -v gpioinfo >/dev/null 2>&1; then gpioinfo; fi
if command -v i2cdetect >/dev/null 2>&1; then i2cdetect -l; fi
# No bus scans, GPIO requests, pinmux changes, or register writes.
`;
const UZ_TG=String.raw`#!/usr/bin/env python3
"""Optional local BN1 Telegram gateway: private chat, fixed command grammar, HTTPS."""
import argparse
import json
import os
import re
import selectors
import subprocess
import time
import urllib.parse
import urllib.request

def command(text, aliases):
    parts = text.strip().lower().split()
    if parts == ["/status"]:
        return "/blok status"
    if parts in (["run"], ["stop"]):
        return "/blok " + parts[0]
    if len(parts) == 2:
        op, name = parts
        if op == "event" and re.fullmatch(r"[0-9]{1,5}", name) and 1 <= int(name) <= 32767:
            return "/tg event " + str(int(name))
        if name in aliases:
            line = aliases[name]
            if op == "read":
                return f"/io read {line}"
            if op in ("on", "off"):
                return f"/io pin {line} {op}"
    return None

def authorized(msg, chat, now):
    return (msg.get("chat", {}).get("type") == "private"
            and msg.get("chat", {}).get("id") == chat
            and msg.get("from", {}).get("id") == chat
            and isinstance(msg.get("date"), int) and -10 <= now-msg["date"] <= 60
            and isinstance(msg.get("text"), str))

class Local:
    def __init__(self, argv):
        self.p = subprocess.Popen(argv, stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0,
                                  env={k:v for k,v in os.environ.items() if k not in ("BN_TG_TOKEN", "BN_TG_CHAT_ID")})
        self.sel = selectors.DefaultSelector()
        self.sel.register(self.p.stdout, selectors.EVENT_READ)
        self.buf = bytearray()
    def line(self):
        deadline = time.monotonic() + 3
        while b"\n" not in self.buf:
            if not self.sel.select(max(0, deadline-time.monotonic())):
                raise RuntimeError("BN1 response timeout")
            data = os.read(self.p.stdout.fileno(), 256)
            if not data or len(self.buf)+len(data)>2048:
                raise RuntimeError("BN1 disconnected or invalid response")
            self.buf.extend(data)
        line, _, tail = self.buf.partition(b"\n")
        self.buf = bytearray(tail)
        return line.decode("ascii", errors="strict").strip()
    def ask(self, cmd):
        try:
            self.p.stdin.write((cmd+"\n").encode("ascii"))
            return self.line()
        except (OSError, UnicodeError) as exc:
            raise RuntimeError("Local BN1 I/O failed") from exc
    def close(self):
        self.sel.close()
        if self.p.poll() is None:
            self.p.terminate()
            try:
                self.p.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.p.kill()
                self.p.wait()
        self.p.stdin.close()
        self.p.stdout.close()

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--gpiochip")
    p.add_argument("--alias", action="append", default=[], help="verified name=local_line; no default")
    p.add_argument("--program")
    args = p.parse_args()
    token = os.environ.get("BN_TG_TOKEN", "")
    chat = os.environ.get("BN_TG_CHAT_ID", "")
    if not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]+", token) or not re.fullmatch(r"[1-9][0-9]{0,18}", chat):
        p.error("Set BN_TG_TOKEN and positive private BN_TG_CHAT_ID locally")
    chat = int(chat)
    aliases = {}
    for entry in args.alias:
        name, sep, line = entry.partition("=")
        if (not sep or not re.fullmatch(r"[a-z][a-z0-9_-]{0,23}", name)
                or not re.fullmatch(r"[0-9]{1,5}", line) or int(line)>65535
                or name in aliases or int(line) in aliases.values() or len(aliases)>=16):
            p.error("Invalid or duplicate alias")
        aliases[name] = int(line)
    if aliases and not args.gpiochip:
        p.error("Aliases require verified --gpiochip")
    argv = ["./budakalit-bn1", "--board", "UZ801"]
    if args.gpiochip:
        argv += ["--gpiochip", args.gpiochip]
    for line in aliases.values():
        argv += ["--pin", str(line)]
    if args.program:
        argv += ["--program", args.program]
    def api(method, **params):
        request = urllib.request.Request(
            "https://api.telegram.org/bot"+token+"/"+method,
            data=urllib.parse.urlencode(params).encode("ascii"))
        # Default SSL context: normal certificate and hostname verification.
        with urllib.request.urlopen(request, timeout=15) as response:
            body = json.loads(response.read(1_000_000))
        if not body.get("ok"):
            raise OSError("Bot API rejected request")
        return body["result"]
    vm = Local(argv)
    offset = 0
    try:
        if vm.line() != "READY BudakAlit BN1":
            raise RuntimeError("Unexpected BN1 greeting")
        print("BN1 paired with local process; waiting for Telegram", flush=True)
        while True:
            try:
                updates = api("getUpdates", offset=offset, timeout=5, limit=20, allowed_updates='["message"]')
                for item in updates:
                    offset = max(offset, item["update_id"]+1)
                    msg = item.get("message", {})
                    if not authorized(msg, chat, time.time()):
                        continue
                    cmd = command(msg["text"], aliases)
                    result = vm.ask(cmd) if cmd else "Commands: /status, run, stop, event N, on/off/read ALIAS"
                    api("sendMessage", chat_id=chat, text=result)
                fields = vm.ask("/tg peek").split()
                if len(fields)==3 and fields[0]=="OK" and int(fields[1]) and int(fields[2]):
                    api("sendMessage", chat_id=chat, text="BN1 event "+fields[2])
                    vm.ask("/tg ack "+fields[1])
            except (OSError, ValueError, KeyError, TypeError):
                # Never log exceptions containing request URLs or credentials.
                print("Network/API failure; VM continues locally", flush=True)
                time.sleep(3)
    except KeyboardInterrupt:
        pass
    finally:
        vm.close()

if __name__ == "__main__":
    main()
`;
const UZ_GUIDE=String.raw`# Qualcomm MSM8916 — FY_UZ801_V3.2 (experimental)
Reference: Linux mainline device tree msm8916-yiming-uz801v3.dts describes UZ801 v3.0.
The v3.2 board in hand needs its own identification; do not assume v3.0 mappings.
https://github.com/torvalds/linux/blob/master/arch/arm64/boot/dts/qcom/msm8916-yiming-uz801v3.dts
https://github.com/iterminatorheart/UZ801-USB_MODEM
https://github.com/kinsamanka/OpenStick-Builder

## Before boot or flashing
Use a working Linux userspace (Debian/OpenStick or compatible OpenWrt), not the stock Android
shell unless its ABI and permissions have been verified. This package installs **no OS,
DTB, bootloader, modem firmware or partitions**. Verify exact revision and privately preserve
the complete original firmware, partition table, calibration and modem/NVRAM data before
any separately planned OS conversion; verify a recovery path. Never copy modem identity
or calibration from another unit. Do not short pads or guess voltage; 1.8 V I/O is expected
on many MSM8916 interfaces, but measure the actual rail and use suitable level translation.

## CLI and physical I/O
Run sh linux/inventory.sh from the ZIP on Linux to inspect device nodes without requesting
GPIO or probing buses. Verify kernel DT, occupied GPIO lines and physical pads first.
Compile in linux/ with make (Linux GPIO UAPI headers required); cross-build with a matching
AArch64 Linux toolchain/sysroot, or ARM32 only if the target userspace requires it.
Start ./budakalit-bn1 --board UZ801 with no pins, then /info and /blok status.
After identifying a free signal, use --gpiochip /dev/gpiochipN --pin LINE (N and LINE are
placeholders; LINE is an offset within selected chip, not a global GPIO number).
Multiple --pin options allow up to 16 distinct lines. Kernel GPIO character-device v1
ioctls are required (CONFIG_GPIO_CDEV and CONFIG_GPIO_CDEV_V1 where applicable).
Use /io read LINE or /io pin LINE on|off only on a verified LED/test circuit.
The kernel handles exclusive claims; stop/fault closes owned line handles.
No automatic enumeration-to-output, no sysfs fallback and no /dev/mem access.
Release is not a guarantee of the physical output level; use external failsafe circuitry.
The VM can run locally offline; no hard real-time guarantee, PWM/ADC/pull-up not implemented.
Export web/blok_bn1.html to create program.bn1; copy it to linux/ and use
./budakalit-bn1 --board UZ801 --program program.bn1 --run (plus verified GPIO options).

## Roadmap
I2C OLED and SPI sensors: verify exposed pads and DT/drivers; use /dev/i2c-* and /dev/spidev*
only after confirming electrical levels. No automatic scanning or binding of occupied lines.
Tiny3 S/M, I2C/SPI blocks, PWM and native modem control require separate implementation
and board tests. Linux handles networking; BN1 has no embedded TLS.

## Optional Telegram over existing Linux internet
Requires Python 3, valid system time, trusted CA certificates and an internet connection
through configured LTE/Wi-Fi/USB. No ESP8266 necessary. The gateway owns one BN1 process
and communicates over its stdin/stdout (no listening socket). From linux/:
  read -r -s BN_TG_TOKEN; export BN_TG_TOKEN
  export BN_TG_CHAT_ID=YOUR_PRIVATE_CHAT_ID
  python3 telegram_bridge.py --program program.bn1
Use a shell supporting silent read; never commit the token or private configuration.
Only if confirmed physically safe, add --gpiochip /dev/gpiochipN --alias led=LINE
with actual N and LINE. No default aliases; no arbitrary commands from Telegram.
Private chat: /status, run, stop, event N (1-32767), on/off/read ALIAS.
Blockly outgoing event IDs are polled and acknowledged after Bot API success.
The VM runs independently of network polling; network retry is not a realtime transport.
No delivery guarantee; duplicate/lost events possible after restart or connection failure.
Ctrl+C terminates the local process and releases its GPIO handles.
Do not use for safety-critical actuators. Live bot and board remain untested.
For hard timing, use a separate MCU with known safe wiring, not untested userspace PWM.
`;
const MT_PIO=`; Compile probe only: upstream M66 reference, NOT smartwatch pinmap.
; Review upstream dependencies, run pio run only. No upload recipe for MT6261DA.
[platformio]
src_dir = .
[env:mt6261da_compile_probe]
platform = https://github.com/Wiz-IO/wizio-mtk
board = mtk-m66
framework = arduino
build_src_filter = +<*.ino> +<*.c> +<*.cpp>
monitor_speed = 115200
upload_protocol = custom
upload_command = $PYTHONEXE verify_only.py
`;
let cache=null;
const has=(obj,b)=>Object.prototype.hasOwnProperty.call(obj,b);
const isAvr=b=>has(BOARDS,b);
const classifyBoard=b=>isAvr(b)||has(PORTS,b)?"nano":has(EDGE,b)?"edge":null;
function profileHtml(files,board,ff){
 if(!classifyBoard(board))throw Error("Board tidak dikenal");
 let html=ff.strFromU8(files["web/blok_nano.html"]).replace('data-profile="avr"', 'data-profile="'+(isAvr(board)?"avr":"portable")+'"');
 if(classifyBoard(board)==="edge")html=html.replace(/BudakAlit Nano · Blockly/g,"BudakAlit Edge Linux · Blockly");
 return ff.strToU8(html);
}

function decode(raw,ff){
 const b=new Uint8Array(raw);for(let i=0;i<b.length;i++)b[i]^=KEY[i%KEY.length];
 const files=ff.unzipSync(b);
 for(const name of ["arduino/BudakAlit_Nano/BudakAlit_Nano.ino","arduino/BudakAlit_Nano/nano_vm.c","arduino/BudakAlit_Nano/nano_vm.h","web/blok_nano.html","docs/NANO.md"])if(!files[name])throw new Error("Paket Nano tidak lengkap: "+name);
 return files;
}
function buildText(board){
 if(!isAvr(board)){if(!Object.prototype.hasOwnProperty.call(PORTS,board))throw Error("Board tidak dikenal");return PORTS[board].guide+"\n";}
 return "arduino-cli core install arduino:avr\narduino-cli compile --fqbn "+BOARDS[board]+" arduino/BudakAlit_Nano\narduino-cli upload --fqbn "+BOARDS[board]+" -p COMx arduino/BudakAlit_Nano\n";
}
function zipBytes(files,board,ff,options={}){
 if(classifyBoard(board)!=="nano")throw Error("Board bukan MCU Nano; gunakan Edge Linux");
 const gateway=!!options.gateway&&board!=="rp2040usb";
 const gatewayOnly=name=>name.startsWith("arduino/BudakAlit_BN1_Gateway/")||name==="docs/BN1_TELEGRAM.md"||name==="tests/test_bn_gateway.c";
 if(gateway&&!files["arduino/BudakAlit_BN1_Gateway/BudakAlit_BN1_Gateway.ino"])throw Error("Paket gateway belum tersedia; perbarui Configurator.");
 const out={};for(const name of Object.keys(files))if(/^(arduino|web|docs|tests|linux)\//.test(name)&&(gateway||!gatewayOnly(name)))out[name]=files[name];
 out["web/blok_nano.html"]=profileHtml(files,board,ff);
 if(!isAvr(board)){const path="arduino/BudakAlit_Portable/pins_local.h";if(!files[path])throw Error("Portable pack lama; refresh.");out[path]=ff.strToU8(ff.strFromU8(files[path]).replace('"PORTABLE"','"'+PORTS[board].name+'"'));}
 if(board==="bk7252n"||board==="rp2040usb"){
  const dir="arduino/BudakAlit_Portable/";
  delete out[dir+"platformio.ini"];
  if(board==="bk7252n"){
   out["docs/BK7252N_A9.md"]=ff.strToU8("# BK7252N A9 — VERIFY ONLY\n\nInstall ArduBeken-Vision (https://github.com/tomrzetd/ArduBeken-Vision) sesuai docs/INSTALL.md di repo tersebut. FQBN tomrzetd:bk7252:a9_bk7252n_compile. Core kandidat BK7252U, bukan port N yang teruji. Allowlist kosong; ADC/PWM nonaktif. Tidak ada kamera, Wi-Fi, upload atau flash recipe. Backup FAL tidak membuktikan recovery; verifikasi kapasitas dan bootloader sebelum perubahan firmware. ESP8266 gateway (bila dipilih) hanya bahan riset, belum diuji pada UART A9.\n");
  }else{
   out["docs/RP2040_USB_BN1.md"]=ff.strToU8("# RP2040 BN1 over USB CDC\nInstall Arduino-Pico (https://github.com/earlephilhower/arduino-pico). Pilih Raspberry Pi Pico (rp2040:rp2040:rpipico); edit pins_local.h, gunakan GPIO eksternal 3.3 V yang dipastikan aman. Default allowlist kosong. Uji /info, /blok status dan editor Blockly. Program BN1 dieksekusi lokal; USB power wajib tersedia. Alternatif BA-USB1 di ports/usb-rp2040 adalah firmware biner terpisah, tidak kompatibel dengan CLI/Blockly BN1. Telegram gateway memerlukan UART target terpisah; Serial pada Pico adalah USB CDC, jangan hubungkan UART ESP8266 ke USB.\n");
  }
 }
 if(board==="mt6261da"){
  const dir="arduino/BudakAlit_Portable/";
  out[dir+"platformio.ini"]=ff.strToU8(MT_PIO);
  out[dir+"verify_only.py"]=ff.strToU8("raise SystemExit('MT6261DA compile probe: upload disabled; verify recovery and board first')\n");
  out["docs/MT6261DA.md"]=ff.strToU8(MT_GUIDE);
  if(gateway)out["docs/BN1_TELEGRAM.md"]=ff.strToU8(ff.strFromU8(files["docs/BN1_TELEGRAM.md"])+"\nMT6261DA: port compile-probe saja; verifikasi UART, bootloader, level I/O dan pin sebelum gateway dipasang. Lihat MT6261DA.md.\n");
 }
 out["BUILD.txt"]=ff.strToU8(buildText(board)+(gateway?"\nGateway ESP8266: baca docs/BN1_TELEGRAM.md, buka arduino/BudakAlit_BN1_Gateway/BudakAlit_BN1_Gateway.ino (core ESP8266 3.1.2).\n":""));
 return ff.zipSync(out,{level:6});
}
function edgeBuildText(board){
 if(!has(EDGE,board))throw Error("Board bukan Edge Linux BN1");
 return EDGE[board].guide+"\n";
}
function edgeZipBytes(files,board,ff){
 if(!has(EDGE,board))throw Error("Board bukan Edge Linux BN1");
 const out={},source="arduino/BudakAlit_Portable/";
 for(const name of ["bn_cli.c","bn_cli.h","nano_vm.c","nano_vm.h"]){
  if(!files[source+name])throw Error("Sumber BN1 tidak lengkap: "+name);
  out["runtime/bn1/"+name]=files[source+name];
 }
 for(const name of ["linux/main.c","linux/Makefile"])if(!files[name])throw Error("Sumber Linux tidak lengkap: "+name);
 out["linux/main.c"]=board==="uz801"?ff.strToU8(UZ_MAIN):files["linux/main.c"];
 const make=ff.strFromU8(files["linux/Makefile"]),old="PORT := ../arduino/BudakAlit_Portable";
 if(!make.includes(old))throw Error("Lokasi sumber Linux berubah; perbarui eksportir");
 out["linux/Makefile"]=ff.strToU8(make.replace(old,"PORT := ../runtime/bn1"));
 out["web/blok_bn1.html"]=profileHtml(files,board,ff);
 out["BUILD.txt"]=ff.strToU8(edgeBuildText(board));
 const b=EDGE[board];
 if(board==="uz801"){
  out["linux/Makefile"]=ff.strToU8("CC ?= cc\nCFLAGS ?= -O2 -Wall -Wextra\nPORT := ../runtime/bn1\nbudakalit-bn1: main.c $(PORT)/bn_cli.c $(PORT)/nano_vm.c $(PORT)/bn_cli.h $(PORT)/nano_vm.h\n\t$(CC) $(CPPFLAGS) $(CFLAGS) -std=c99 -I$(PORT) main.c $(PORT)/bn_cli.c $(PORT)/nano_vm.c -o $@ $(LDLIBS) -lrt\nclean:\n\trm -f budakalit-bn1\n");
  out["linux/inventory.sh"]=ff.strToU8(UZ_INVENTORY);
  out["linux/telegram_bridge.py"]=ff.strToU8(UZ_TG);
  out["README.md"]=ff.strToU8(UZ_GUIDE);
  return ff.zipSync(out,{level:6});
 }
 out["README.md"]=ff.strToU8([
  "# BudakAlit Edge Linux — "+b.label,
  b.cpu+"; RAM "+b.ram+"; "+b.storage+"; "+b.os+".",
  "Runtime tersedia: BN1 deterministik, tanpa LLM. CI cross-compile generik MIPS32/i686 lolos; ABI firmware dan GPIO perangkat fisik BELUM diuji. Tiny3 S/M masih kandidat port, tidak disertakan.",
  "## Build dan uji",
  "Cek uname -m dan firmware board. Build di board jika gcc/make tersedia, atau cross-compile dengan toolchain dan sysroot versi firmware yang tepat. Jangan memakai binary glibc modern pada OpenWrt uClibc/musl atau Yocto lama. Baca BUILD.txt.",
  "Jalankan tanpa --pin terlebih dahulu untuk uji CLI; perintah /info, /blok status dan /blok stop. GPIO ditolak tanpa izin eksplisit; jangan menebak nomor pin. Gunakan --pin N berulang (maks 16) hanya setelah pinmux diverifikasi; sysfs memakai nomor GPIO Linux, libmraa memakai pemetaan MRAA. Akses sysfs/privilege wajib sesuai firmware.",
  "Editor offline: buka web/blok_bn1.html, ekspor program.bn1, pindahkan ke board dan jalankan dari linux/ dengan ./budakalit-bn1 --board "+b.name+" --program program.bn1 --run (tambahkan --pin N yang valid hanya jika membutuhkan GPIO).",
  "CLI lokal/SSH/serial stdio saja; GPIO digital; tidak ada network listener, PWM, ADC, atau pull-up internal. Gunakan LAN terisolasi untuk OS lama. STOP/fault melepas pin yang dimiliki, bukan jaminan keselamatan hardware.",
  "Sumber BN1 dibagi dengan Nano di paket distribusi internal, tetapi board ini adalah komputer Linux dan ZIP tidak menyertakan sketch Arduino."
 ].join("\n\n")+"\n");
 return ff.zipSync(out,{level:6});
}
async function load(){
 if(!cache)cache=fetch("core/budakalit-nano.pack").then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.arrayBuffer();}).then(b=>decode(b,root.fflate)).catch(e=>{cache=null;throw e;});
 return cache;
}
if(typeof module!=="undefined"&&module.exports){module.exports={decode,zipBytes,buildText,edgeZipBytes,edgeBuildText,classifyBoard,profileHtml};return;}
const $=id=>document.getElementById(id);
const edge=document.body.dataset.family==="edge";
const requested=new URLSearchParams(location.search).get("board");
if(requested&&classifyBoard(requested)==="edge"&&!edge){location.replace("edge.html?board="+encodeURIComponent(requested));return;}
if(requested&&classifyBoard(requested)===(edge?"edge":"nano"))$("board").value=requested;
function preview(){
 const b=$("board").value;
 if(edge){
  const e=EDGE[b];$("build").textContent=edgeBuildText(b);$("cpu").textContent=e.cpu;$("ram").textContent=e.ram;$("storage").textContent=e.storage;$("os").textContent=e.os;$("gpio").textContent=e.gpio;$("edgeRuntime").textContent=e.status||"Cross-build generik lolos";$("edgeNote").textContent=b==="uz801"?"BN1 + GPIO chardev + bridge Telegram Python opsional; RAM/storage referensi, ABI/DTB, modem dan I/O fisik belum diuji. Tidak ada image OS atau Tiny3.":"Ekspor hanya sumber Linux BN1. ABI Yocto/OpenWrt, GPIO fisik dan libmraa belum teruji pada board asli.";
  return;
 }
 $("mtGuide").hidden=b!=="mt6261da";$("bkGuide").hidden=b!=="bk7252n";$("rpGuide").hidden=b!=="rp2040usb";$("gateway").disabled=b==="rp2040usb";if(b==="rp2040usb")$("gateway").checked=false;$("build").textContent=buildText(b);$("facts").hidden=!isAvr(b);$("avrInfo").hidden=!isAvr(b);$("avrGuide").hidden=!isAvr(b);$("portGuide").hidden=isAvr(b);$("badge").textContent=isAvr(b)?"AVR · BN1":"Eksperimental · adapter BN1";
}
$("board").onchange=preview;preview();
let busy=false;
async function action(editor,b,gateway=false){
 if(busy)return;
 if(classifyBoard(b)!==(edge?"edge":"nano")){$("status").textContent="Galat: board tidak sesuai.";return;}
 busy=true;
 $("export").disabled=$("editor").disabled=$("board").disabled=true;if(!edge)$("gateway").disabled=true;
 $("status").textContent="Pilih lokasi simpan…";
 try{
  const name=editor?(edge?"blok_bn1.html":"blok_nano.html"):(edge?"budakalit_edge_":"budakalit_nano_")+b+(edge?"_bn1":gateway?"_telegram":"")+".zip";
  const result=await root.BudakAlitExportUI.saveFile(name,editor?"html":"zip",async()=>{
   $("status").textContent="Menyiapkan sumber BN1…";
   const f=await load();
   return editor?profileHtml(f,b,root.fflate):edge?edgeZipBytes(f,b,root.fflate):zipBytes(f,b,root.fflate,{gateway});
  });
  if(result.kind==="cancelled")$("status").textContent="Simpan dibatalkan.";
  else if(result.kind==="saved")$("status").textContent="✅ Tersimpan: "+result.path;
  else $("status").textContent="Permintaan unduh dikirim: "+result.path+". Periksa unduhan browser.";
 }catch(e){$("status").textContent="Gagal simpan: "+(e.message||e);}
 finally{busy=false;$("export").disabled=$("editor").disabled=$("board").disabled=false;if(!edge)$("gateway").disabled=b==="rp2040usb";}
}
$("editor").onclick=()=>action(true,$("board").value);
$("export").onclick=()=>{
 if(busy)return;
 const b=$("board").value,gateway=!edge&&!!$("gateway").checked;
 try{root.BudakAlitExportUI.confirmZip(()=>action(false,b,gateway));}
 catch(e){$("status").textContent="Gagal membuka modal dukungan: "+(e.message||e);}
};
if("serviceWorker" in navigator&&!root.__TAURI__&&location.protocol!=="tauri:"&&!/(^|\.)tauri\.localhost$/.test(location.hostname))navigator.serviceWorker.register("sw.js").catch(()=>{});
})(typeof globalThis!=="undefined"?globalThis:this);

