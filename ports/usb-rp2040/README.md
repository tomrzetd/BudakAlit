# BudakAlit USB Host — RP2040 (experimental BA-USB1)

Reuse a mini PC / stick PC (Windows or Linux x86/x64) or Android USB OTG host.
The RP2040 handles the electrical I/O, not the host motherboard. No root on
Android, no network needed, no direct modem or smartphone register access.
This is the initial native USB I/O companion, not a native Tiny3 inference port.

## Two distinct firmware choices

- **BA-USB1:** this folder. Fixed 64-byte binary protocol over native USB CDC
  with version, operation, request sequence, length and CRC16-CCITT-FALSE.
  Direct GPIO (input/output), 12-bit ADC, hardware PWM (nominal 1 kHz),
  cooperative local timed pulse, I2C and SPI transactions.
- **BN1:** Configurator Nano → RP2040 Pico (USB BN1). ASCII CLI, offline Blockly
  VM on the Pico and the existing editor. GPIO only when explicitly allowed;
  edit pins_local.h, enable ADC/PWM only with verified capabilities.
  Do not use the binary host app with BN1 firmware or vice versa.
  USB CDC timing is host-scheduled; neither mode guarantees hard real-time.
  PIO/DMA and a vendor-specific TinyUSB bulk backend remain future work.

## Bench preparation (Raspberry Pi Pico non-W RP2040)

1. Unplug all sensors/actuators. Use a USB data cable or OTG adapter.
2. Install [Arduino-Pico](https://github.com/earlephilhower/arduino-pico).
   Select Raspberry Pi Pico, FQBN `rp2040:rp2040:rpipico`.
   Open firmware/USB_IO/USB_IO.ino. Default GPIO mask and both bus enables are
   zero. For external LED testing set `BA_GPIO_MASK (1u<<15)` in config.h.
   Connect GP15 -> 330 ohm resistor -> LED -> GND. Do not use 5 V logic.
   Compile, enter BOOTSEL and upload the UF2 to the Pico, not to the host.
3. Input/output pins must be verified logical GPIO numbers, not header pin
   numbers. The addon intentionally excludes GP23-25, GP29 and the reserved
   bus pins. Never drive VBUS, 3V3, RUN or power pins. Use level translation
   and a suitable driver for external loads.
4. To enable I2C set BA_ENABLE_I2C=1: GP4 SDA, GP5 SCL, 100 kHz,
   external pullups to 3.3 V. Scan sends an actual one-byte read to each
   address; some sensors can have read side effects. Only scan isolated,
   known sensor buses, not a live proprietary device bus.
5. To enable SPI set BA_ENABLE_SPI=1: GP16 MISO, GP17 CS (active low),
   GP18 SCK, GP19 MOSI, mode 0 at 1 MHz. Add CS pull-up to 3.3 V.
   Raw transfers can modify connected peripherals; check their datasheets.
   No automatic write/erase or flash-programming sequence is provided.
6. ARM only after confirming wiring. A 3-second idle lease returns owned pins
   to input and disables the buses. SAFE or USB detach also releases them.
   External pulls / actuator fail-safe hardware are still necessary.
   Local pulse is cooperative (1–1000 ms); latency is not measured and may
   vary with USB or bus work. PWM is hardware-generated; pins sharing a PWM
   slice share its timing settings. Do not use for safety-critical control.

## x86 / x64 Windows, Linux

In Windows UCRT64, from this directory:
```bash
py -3 -m pip install -r requirements.txt
py -3 host.py COM11 info
py -3 host.py COM11 blink 15 --arm
py -3 host.py COM11 adc 26 --arm
py -3 host.py COM11 scan --arm
py -3 host.py COM11 i2c 0x76 00 1 --arm
py -3 host.py COM11 spi 9f000000 --arm
```
Only do the latter bus commands with those explicitly enabled and connected.
For Linux use python3, /dev/ttyACM0 (actual port), and appropriate serial
group permissions. Stop other serial monitors before connecting. The
Configurator USB Host page exports this kit; regular Chromium Web Serial
can also run smoke tests; the Python API works independently of a browser.

Python API example (interactive host script):
```python
from host import Device
with Device("COM11") as d:
    d.arm()
    d.pulse(15, 100)
    # Keep the session alive while needed; close() sends SAFE.
    import time
    time.sleep(0.2)
```
No automatic reconnect or command retry is performed, because repeating
non-idempotent sensor transactions can be unsafe. Host.py closes SAFE at exit.

## Native Android (OTG)

Open android/ in Android Studio with JDK 17, Android SDK 35 and Gradle 8.9.
Build APK (debug) or run `gradle :app:assembleDebug` from android/.
Connect Pico's USB DATA port to an OTG-capable phone; use a powered OTG hub
if current budget is insufficient. Choose its CDC interface, grant USB
permission, check HELLO, then confirm wiring and use ARM + commands.
Native Activity uses Android UsbManager/UsbDeviceConnection CDC endpoints
(USB Host permission, no root or Internet permission), not a web wrapper.
It does not access another app's files, run Tiny3, or use Android GPIO directly.
For each new burst after idle expiry, ARM again. Tap SAFE before disconnect.

## Framing (BA-USB1)

Fixed 64 bytes: 42 41 01 | op | seq | payload length 0..56 |
56-byte zero-padded payload | CRC16 little-endian over first 62 bytes.
Response op = request op OR 0x80, same seq, first payload byte status.
Status 0 OK, 1 bad arguments, 2 denied, 3 I/O error, 4 busy, 5 unsupported.
Ops: 01 HELLO -> ASCII BA-USB1; 02 ARM; 03 SAFE; 04 write pin,value;
05 read pin; 06 ADC pin -> u16 LE; 07 PWM pin,percent;
08 pulse pin,u16 ms LE; 10 scan single 7-bit address -> 0/1;
11 I2C addr,wlen,rlen,write bytes -> read bytes; 12 SPI tx bytes -> rx bytes.
All I/O requires ARM and the firmware configuration. CRC is integrity checking,
not authentication; use only local USB. No untrusted host access.

## Validation

CI checks the protocol (C++, Python, Java), builds Arduino firmware with default
deny and explicitly enabled buses, compiles RP2040 BN1, and builds Android APK.
Manual Actions runs may upload the UF2/APK when storage quota permits.
Physical pin, electrical behavior, latency, Android OTG compatibility and
native Tiny3 x86/Android runtime are not yet validated.
