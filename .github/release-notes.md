## BudakAlit — platform expansion

- Tiny3 and BN1 configurators: new board profiles for Qualcomm MSM8916 / FY_UZ801_V3.2, MediaTek MT6261DA, and BK7252N A9 camera.
- USB Host mode for x86 mini/stick PCs and Android USB OTG, using an RP2040 companion for GPIO, I2C and SPI.
- QRIS and PayPal support is voluntary. Export works without payment.
- PWA and desktop use the same configurator sources.

### Downloads
- Windows x86_64: installer or portable EXE.
- Linux x86_64: AppImage or DEB.
- Android: native USB companion debug APK (not Play Store signed; OTG-capable device required).
- RP2040: default-deny UF2. GPIO and buses are disabled until configured and rebuilt for confirmed wiring.

### Hardware status
Firmware compile/host tests are not physical board validation. BK7252N is **verify-only**; no upload enabled. MT6261DA is research-only; UZ801 requires a compatible Linux system. Do not flash unverified hardware. See the board notes in the README and USB Host guide. Android USB OTG and RP2040 I/O require bench testing.
