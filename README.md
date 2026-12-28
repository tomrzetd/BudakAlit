<p align="center"><b>BudakAlit</b> — mesin AI mungil <i>"Tiny Machine Learning"</i> + blok pemrograman <i>realtime</i> untuk MCU dan SBC/Linux.</p>

---

**BudakAlit** ("budak alit" = anak kecil, dalam bahasa Sunda) adalah platform **AI mungil + pemrograman blok langsung di perangkat**. Tujuannya bukan memaksakan LLM ke semua chip, melainkan membangunkan board baru maupun lawas sesuai sumber dayanya: model bahasa Tiny3 pada MCU/SBC yang mampu, dan runtime deterministik BN1 pada perangkat yang lebih terbatas. Inferensi lokal dan eksekusi blok tidak memerlukan cloud atau GPU; fitur jaringan seperti Telegram memerlukan internet.

Repo ini berisi **konfigurator** untuk memilih board dan runtime, mengatur modul/pin pada profil Tiny3, memeriksa konflik dan perkiraan memori, lalu **mengekspor sumber build**. Profil BN1 mengekspor runtime C/Arduino dan editor Blockly yang lebih ringan; bukan firmware Tiny3 yang diperkecil secara otomatis.

> Konfigurator jalan **tanpa Python**. Yang perlu kamu punya hanya browser untuk menata, dan *toolchain* build (arduino‑cli / Arduino IDE untuk MCU, atau gcc untuk board Linux) saat hendak memasang ke perangkat.

## Coba sekarang

Tiga cara memakai konfigurator yang sama, ditambah aplikasi pendamping Android USB OTG:

- 🌐 **Web** — buka langsung di browser: **[tomrzetd.github.io/BudakAlit](https://tomrzetd.github.io/BudakAlit/)**
- 📲 **Pasang sebagai aplikasi (PWA)** — buka tautan di atas di Chrome/Edge, klik ikon **Install** / tombol **⬇ Pasang**. Jalan **luring**.
- 🖥️ **Aplikasi desktop (Windows / Linux)** — unduh dari **[Releases terbaru](https://github.com/tomrzetd/BudakAlit/releases/latest)** (installer atau versi portable). Versi desktop bisa **mendeteksi build/flash tools di komputermu lalu build & flash firmware** langsung, lengkap dengan **terminal serial** untuk memantau dan mengobrol dengan papan (tidak bisa dilakukan versi web).
- 🤖 **Android USB OTG (eksperimental)** — APK debug pendamping BN1/USB GPIO dan firmware UF2 RP2040 default-deny tersedia melalui rilis v1.8.0 setelah build selesai. Bukan port Tiny3 untuk Android. Ikuti [panduan USB Host](ports/usb-rp2040/README.md) sebelum menyambungkan perangkat.

### Alur konfigurator

1. Buka konfigurator lewat salah satu cara di atas (web / PWA / desktop). Pilih keluarga **AI / Tiny3**, **[Nano / MCU](nano.html)**, **[Edge Linux](edge.html)**, atau **[USB Host](usb.html)** sesuai matriks di bawah.
2. Untuk Tiny3: **pilih board** → **centang modul/sensor** → pin dibagi otomatis, bentrok & memori dicek langsung.
3. Buka tab **🔌 Papan Rangkai** untuk melihat kabel pin bergaya *breadboard* dan memindah‑mindah komponen.
4. Klik **Ekspor .zip** → modal QRIS / PayPal dukungan → **Lanjut ekspor .zip** (donasi sukarela; tanpa pembayaran pun bisa lanjut). Nano dan Edge mendukung dialog Simpan di desktop, serta picker browser yang tersedia / unduhan standar di browser lain. Untuk Tiny3, hasilnya `budakalit_<board>_<waktu>.zip` berisi sumber + model + konfigurasi build. Untuk Nano/Edge, hasilnya ZIP BN1 khusus board, tanpa bobot model.
5. Ekstrak. Untuk ekspor Tiny3 MCU, ikuti skrip build di ZIP (`build.bat` / `build.sh`) atau Arduino IDE. Pada profil Tiny3 yang didukung bridge desktop, gunakan **🛠 Build & Flash**. Untuk Orange Pi / Jetson salin folder ke board dan ikuti `BUILD.txt`/Makefile; untuk BN1 Nano / Edge, ikuti `BUILD.txt` dari ekspor (toolchain board terpisah). Belum semua target BN1 memiliki build/flash satu klik di desktop.

## Kenapa model bahasa bisa muat di mikrokontroler?

Bagian ini berlaku untuk **runtime Tiny3**, bukan BN1. LLM besar umumnya membutuhkan sumber daya jauh lebih besar. BudakAlit memilih jalan lain: **kecilkan modelnya, dan jangan paksa model menghafal yang bisa dihitung atau dicari.**

- **Model mungil format `TNY3`.** Bobot disimpan sebagai berkas biner teraligned yang dibaca **langsung dari flash** (sebagai array C di Arduino, atau `.BIN` di Linux). Ukurannya hanya **±1,1 MB (model M)** atau **±700 KB (model S)** — cukup untuk flash MCU biasa.
- **Inferensi murni C, arena statis.** Pada MCU tidak memerlukan OS tambahan atau framework ML besar; pada SBC berjalan sebagai program Linux. Inferensi memakai **arena memori tetap** (mis. ±192 KB di STM32), jadi bisa hidup berdampingan dengan LCD, Wi‑Fi, dan sensor di RAM yang sempit.
- **Router deterministik — inovasi inti.** Sebelum model bahasa dipakai, pertanyaan dilewatkan ke penjawab **pasti** dulu. Model kecil tidak perlu "menghafal" semua fakta; rute yang cocok ditangani oleh aturan/data kurasi, bukan generasi model. Keduanya tetap bergantung pada cakupan, data dan implementasi:
  - 🧮 **Matematika** — dihitung, bukan ditebak.
  - 🧪 **Fisika · Biologi · Kimia** — rute pengetahuan pasti dari kamus fakta kurikulum.
  - 🌍 **Pengetahuan umum** & 🪪 identitas ("siapa BudakAlit").
  - 🕌 **Al‑Qur'an** — rute khusus untuk 12 surah (teks diambil utuh, bukan dikarang).
  - 🪴 **Sunda ringan** — sapaan dan pertanyaan ringan berbahasa Sunda.
  
  Barulah sisanya — obrolan bebas dan parafrase ringan — ditangani model bahasa mungil.
- **Evolusi (ES) di RAM.** Sebuah *adapter* kecil yang bisa di‑*tune* dengan *evolution strategy* **tanpa melatih ulang** seluruh model, bahkan sebagian bisa jalan di papan. Jadi BudakAlit bisa pelan‑pelan menyesuaikan diri (mis. mengenali kata/suara baru) dengan biaya memori sangat kecil.

Hasilnya: gabungan perintah/pengetahuan deterministik dan generasi bahasa lokal. Jawaban model bebas tetap dapat keliru; verifikasi fakta dan gunakan perintah deterministik untuk kendali perangkat.

## Perintah yang bisa dicoba

Contoh berikut untuk profil Tiny3 dengan fitur terkait diaktifkan. Ketik di **Serial Monitor** (115200), tab **Ngobrol** jika web tersedia, atau terminal aplikasi desktop. BN1 memiliki CLI dan set blok sendiri.

> ### ▶ [Jelajahi semua perintah — penjelajah interaktif (cari & salin)](https://tomrzetd.github.io/BudakAlit/perintah.html)

🟢 **PASTI** = ditangani kode/data (0 token model; sesuai cakupan dan implementasi) · 🟡 **model** = dijawab model mungil (bisa keliru — justru bagus untuk belajar batas AI kecil).

<details><summary>🧮 <b>Matematika & Fisika</b></summary>

| Ketik | Jawaban |
|---|---|
| `12*(3+4)` | 84 |
| `sqrt(144)+2^3` | 20 |
| `15% dari 80` | 12 |
| `2x+3=11` | x = 4 |
| `x^2-5x+6=0` | x = 2 atau x = 3 |
| `jika m=2 a=4 berapa F` | F = m·a = 8 N |
| `V=12 R=4 berapa I` | I = V/R = 3 A |
| `m=2 c=4200 dT=10 berapa Q` | Q = m·c·ΔT = 84000 J |
</details>

<details><summary>🧪 <b>Kimia</b></summary>

| Ketik | Jawaban |
|---|---|
| `berapa Mr H2SO4?` | 98.072 |
| `massa molar glukosa` | Mr C6H12O6 = 180.156 |
| `berapa mol dalam 18 gram air` | n = 0.999 mol |
| `setarakan C3H8 + O2 -> CO2 + H2O` | C3H8 + 5O2 → 3CO2 + 4H2O |
| `berapa nomor atom emas` | Au: Z=79 |
</details>

<details><summary>🧬 <b>Biologi</b></summary>

| Ketik | Jawaban |
|---|---|
| `silangkan AaBb x AaBb` | Fenotipe 9 : 3 : 3 : 1 |
| `komplemen ATGCCA` | TACGGT |
| `translasi AUG UUU GGC UGA` | Met-Phe-Gly-Stop |
| `hardy weinberg aa 0.16` | p=0.6, q=0.4 |
| `perbesaran okuler 10 objektif 40` | 400x |
</details>

<details><summary>🕌 <b>Al‑Qur'an</b> (12 surah tersimpan utuh) · 🕐 <b>Waktu</b></summary>

| Ketik | Jawaban |
|---|---|
| `yasin ayat 9` | QS Yasin 36:9 — Arab + terjemahan |
| `qs 2:255` | Al‑Baqarah 255 (Ayat Kursi) |
| `ayat tentang hujan` | kutipan ayat terkait air & cuaca |
| `hari apa tanggal 17 agustus 1945` | Jumat |
| `apakah 2028 tahun kabisat` | ya |
</details>

<details><summary>🔌 <b>I/O & Sensor</b> · 📶 <b>Wi‑Fi</b> · 🐣 <b>Tiny Pet</b></summary>

| Ketik | Hasil |
|---|---|
| `nyalakan pin 4` | GPIO4 = HIGH |
| `pwm pin 3 40%` | PWM GPIO3 = 40% |
| `servo pin 9 ke 90 derajat` | Servo GPIO9 = 90° |
| `lampu rgb warna biru` | LED RGB biru |
| `/i2c` | pindai sensor I2C |
| `/wifi mode ap` | Tiny jadi titik akses mandiri |
| `/pet kuis` | kuis unsur / perkalian |
</details>

## Blok pemrograman realtime

Kanvas blok bergaya *Scratch/Blockly* yang langsung mengendalikan papan, bukan hanya simulasi. Realtime di sini berarti eksekusi langsung, bukan jaminan hard real-time. Daftar berikut untuk Tiny3; dukungan tiap modul tergantung board:

- **Alur program** — `saat mulai`, perulangan, kondisi (`jika … maka`), variabel, tunggu.
- **GPIO realtime** — baca/tulis pin, PWM, nyala/redup LED, tombol.
- **Sensor** — warna (TCS34725), jarak laser (VL53L0X), gestur (PAJ7620), kompas (QMC5883L), suhu/lembap/tekanan (BME280), suhu IR (MLX90614), ultrasonik (HC‑SR04), radar (HLK‑LD2450).
- **Aktuator** — 2 motor DC (L298N/DRV8833), 2 servo SG90, buzzer.
- **Telegram 📨** — bot Telegram di ESP32-S3/P4, Pico 2 W, dan profil Tiny3 Linux (Orange Pi/TK1): ngobrol dengan Tiny dari HP, kirim notifikasi dari blok, dan reaksi terhadap pesan (mis. *lampu nyala*).
- **Stik 🎮** — stik DS4 (PS4) lewat Bluetooth di Pico 2 W: baca analog & tombol dari blok, atau mode setir langsung untuk robot 2 motor + servo.
- **Waktu** — jeda, selang berkala, pewaktu.
- **Tampilan & suara** — wajah Tiny & teks di LCD bulat GC9A01, nada lewat DAC PCM5102, pengenalan pola suara lewat mic INMP441 atau USB/ALSA sesuai profil. Bukan pengenal ujaran umum.
- **AI** — blok memanggil BudakAlit untuk menjawab/berkomentar atas bacaan sensor.

## Papan yang didukung dan penggunaan optimal

Status di sini membedakan **profil tersedia** (bisa dipilih/diekspor), **cross-build/CI lolos** (konfigurasi yang diuji), dan **eksperimental** (belum tervalidasi pada hardware/SDK yang dituju). Tidak berarti semua kombinasi sensor, konfigurasi flash, koneksi atau GPIO sudah diuji pada perangkat fisik.

### Tiny3 — AI + blok di MCU

| Board | Profil / sumber daya pada konfigurator | Optimal untuk | Batasan / status |
|---|---|---|---|
| **DFRobot FireBeetle 2 ESP32-P4** | M default; flash aplikasi 6 MB, PSRAM 32 MB, Wi-Fi lewat ESP32-C6 | Fitur terlengkap: Tiny3, LCD, sensor, pengenalan pola INMP441, DAC, kamera OV5647, Telegram dan robotika | Profil tersedia. Wi-Fi bergantung pada C6; pin, I2S dan buffer berbagi sumber daya. Tetap cek konflik dan build aktual. |
| **ESP32-S3 DevKitC-1 N16R8** | M default; flash aplikasi 6 MB, PSRAM 8 MB | Tiny3 + Wi-Fi bawaan, LCD, sensor, aktuator, Telegram, prototipe AI suara | INMP441 eksperimental; kamera OV5647 tidak didukung profil ini; SRAM internal/stack/task tetap terbatas meski PSRAM besar. |
| **WeAct STM32H562VGT6** | S default; flash aplikasi 992 KB, SRAM 640 KB | Kendali GPIO/sensor/robot deterministik + Tiny3 S; web melalui ESP8266, atau gateway Telegram eksperimental | Flash sangat ketat; pilih sedikit modul. INMP441, DAC, kamera, radar, buzzer dan WS2812 tidak didukung pada profil ini; PWM servo/motor perlu timer berbeda. Telegram memerlukan firmware gateway khusus, bukan klien TLS langsung STM32. |
| **Raspberry Pi Pico 2 W (RP2350)** | M default; flash aplikasi 3 MB, SRAM 520 KB tanpa PSRAM | Tiny3, robot dengan DS4 Bluetooth Classic, GPIO/PWM/ADC, Wi-Fi, Telegram, DAC | Mic INMP441 dan kamera tidak tersedia; batas RAM ketat saat beberapa fitur jaringan/robot aktif. Pilih S jika perlu ruang, lalu ukur build dan runtime. |

### Nano / MCU — deterministik BN1 (tanpa LLM)

Buka **[Nano / MCU](nano.html)**. Bytecode BN1 berjalan pada MCU melalui runtime ringkas: CLI, blok offline, kontrol pin yang diizinkan, dan pada AVR validasi CRC/opsi EEPROM autorun. Tidak menyertakan bobot Tiny3 atau seluruh blok/perute pengetahuan Tiny3.

| Board / profil | Optimal untuk | Batasan / status |
|---|---|---|
| **Arduino Uno ATmega328P** | Belajar logika, lampu, tombol, PWM, ADC, otomasi sederhana | BN1 AVR maks. 256 B bytecode, 2 KB SRAM fisik; ukur flash/SRAM hasil build. Tidak ada LLM. Uji hardware masih diperlukan. |
| **Arduino Nano klasik ATmega328P (termasuk Old Bootloader)** | Sama seperti Uno, lebih ringkas untuk proyek embedded | Dua pilihan bootloader ekspor; keterbatasan AVR sama. Bukan Nano Every/Nano ESP32. |
| **CH592F (QingKe RISC-V4C)** | Eksperimen kontrol deterministik modul murah | Adapter Arduino eksperimental; core/vendor dan pinmap unit aktual harus diverifikasi. GPIO allowlist kosong secara default. BLE khusus chip belum terintegrasi. |
| **BK7238** | CLI/BN1 dan GPIO modul murah | Build adapter dengan LibreTiny 1.14.0 lolos CI; sekitar 201.996 B flash / 56.044 B RAM statis termasuk core. Adapter BKduino/board fisik belum divalidasi; allowlist wajib diisi; Wi-Fi/BLE khusus belum terintegrasi. |
| **JieLi JL AC6965A** | Eksperimen CLI/BN1 dan GPIO modul Bluetooth murah | Adapter Arduino eksperimental; SDK/core yang sesuai dan pemetaan pin wajib diverifikasi. Audio, BLE dan fitur Bluetooth khusus belum terintegrasi. Allowlist kosong secara default. |
| **BK7252N A9 camera** | Eksperimen BN1 CLI dan pemanfaatan ulang kamera murah | [ArduBeken-Vision](https://github.com/tomrzetd/ArduBeken-Vision), FQBN `tomrzetd:bk7252:a9_bk7252n_compile` (Verify only). Backup FAL terbaca, loader/recovery dan eksekusi firmware baru belum terbukti. Tidak ada kamera/Wi-Fi/ADC/PWM/flash otomatis. |
| **RP2040 Pico (USB BN1)** | Blockly VM lokal dari PC/Android sebagai host | Arduino-Pico, native USB CDC. Allowlist kosong; uji fisik masih diperlukan. Bukan firmware BA-USB1 biner. |
| **MediaTek MT6261DA (smartwatch)** | BN1 CLI/Blockly, eksperimen perangkat wearable murah | WizIO-MTK Arduino PlatformIO compile probe (referensi M66, bukan board smartwatch); ARM7EJ-S 260 MHz menurut referensi, kapasitas memori/pinmap dan recovery wajib diverifikasi. GSM, LCD, I2C dan SPI belum diport. |

Untuk board eksperimental, jangan menebak pin atau menganggap seluruh fungsi PWM/ADC tersedia: ikuti `docs/PORTS.md` dari ZIP dan konfigurasi port. CI mock tidak membuktikan periferal fisik bekerja. Tidak ada Telegram native, kamera atau voice Tiny3 pada Nano; Telegram dapat memakai gateway ESP8266 opsional.

### Nano + ESP8266: IoT murah lewat Telegram (eksperimental)

**MCU seharga Rp10 ribuan dapat menjadi perangkat IoT tanpa LLM, Wi-Fi atau TLS sendiri**, sepanjang port BN1 dan UART pada modul bekerja. ESP8266 tambahan bertugas sebagai gateway Telegram dan menangani seluruh jaringan; MCU tetap menjalankan CLI, GPIO dan program Blockly secara lokal.

Di Configurator Nano, pilih board dan centang **Gateway ESP8266 + Bot Telegram** sebelum ekspor. ZIP berisi firmware target, firmware gateway yang dibuild terpisah, dan panduan `docs/BN1_TELEGRAM.md`. Pilihan ini mencakup Uno/Nano AVR, CH592F, BK7238, JL AC6965A, MT6261DA dan BK7252N (port modul murah tetap eksperimental; BK7252N Verify only, gateway belum diuji). Harga tersebut hanya konteks harga modul MCU, belum termasuk ESP8266, regulator dan komponen lain.

- Kontrol: `on led`, `off led`, `read led`, `adc sensor`, `pwm lamp 40`, `run`, `stop` — alias pin wajib diizinkan secara eksplisit dan fitur periferal bergantung port.
- Blockly: ambil ID Telegram (`event 1` … `event 32767`) dan kirim ID notifikasi. VM tetap otonom ketika jaringan terputus; kotak pesan RAM satu slot, tanpa jaminan pengiriman.
- Isi kredensial dan chat ID pribadi di `gateway_local.h` secara lokal; jangan bagikan. GPIO manual ditolak saat program berjalan. UART harus eksklusif, dengan level tegangan sesuai.
- Tidak ada klaim board fisik atau jaminan keselamatan aktuator. Uji dahulu LED/sensor aman.

### Edge Linux — SBC lawas maupun baru

Buka **[Edge Linux](edge.html)**. Klasifikasi perangkat Linux tidak bergantung pada apakah runtime saat ini Tiny3 atau BN1.

| Board | Runtime tersedia | Optimal untuk | Batasan / status |
|---|---|---|---|
| **Orange Pi Lite2 (Allwinner H6, ARM64)** | Tiny3 S/M; RAM 1 GB | Tiny3 lokal + CLI/Blockly Linux, sensor, audio USB/ALSA dan Telegram melalui jaringan | GUI web dapat digunakan; GPIO/I2C/PWM memerlukan device/overlay dan izin Linux. INMP441, DAC I2S, LCD GC9A01, kamera OV5647 tidak tersedia pada profil ini. Profil tersedia; jangan asumsikan akselerasi GPU. |
| **NVIDIA Jetson TK1 (Tegra K1, ARMv7/armhf)** | Tiny3 S/M; RAM 2 GB | Eksperimen AI mungil CPU + otomasi Linux, USB/ALSA, jaringan LAN/dongle | Ubuntu 14.04/GCC 4.8 lawas; toolchain dan driver harus cocok. Batasan modul serupa H6; tidak mengklaim CUDA atau benchmark GPU. |
| **Intel Edison (x86 32-bit Atom)** | BN1 Linux CLI/Blockly; RAM 1 GB; sysfs/opsional libmraa | Menghidupkan kembali SBC Yocto: CLI deterministik, GPIO digital, program blok | Cross-build x86 32-bit generik lolos. ABI Yocto, libmraa dan pinmux pada Edison fisik belum teruji. Tiny3 S/M masih kandidat, bukan port siap pakai. |
| **VoCore 1.0 RT5350F (MIPS32 little-endian)** | BN1 Linux CLI/Blockly; profil 32 MB RAM | Otomasi ringan OpenWrt dan GPIO digital; runtime kecil tanpa model | Cross-build MIPS32 generik lolos. Periksa ABI OpenWrt, libc, flash, pinmux/GPIO aktual. Tiny3 S/M belum tersedia; jangan menyamakan build generik dengan firmware OpenWrt siap flash. |
| **FY_UZ801_V3.2 (Qualcomm MSM8916)** | BN1 Linux CLI/Blockly, GPIO chardev, bridge Telegram Python opsional; RAM 512 MB / eMMC 4 GB referensi | Memanfaatkan modem USB 4G murah sebagai node IoT Linux dengan internet yang sudah dikonfigurasi | Eksperimental: board/DTB, kapasitas fisik, ABI, modem dan pin belum teruji; tidak ada Tiny3, PWM, ADC atau blok I2C/SPI. |

Pada Intel Edison dan VoCore, ZIP berisi runtime C, Makefile, CLI POSIX, editor Blockly serta panduan, bukan sketch Arduino atau bobot model. Port Linux BN1 saat ini berfokus pada GPIO digital melalui backend lokal/opsional libmraa; belum ada PWM, ADC, pull-up atau layanan jaringan native BN1 pada kedua profil ini. Program dan sumber BN1 berbagi format dengan Nano, tetapi Edison dan VoCore **bukan MCU Nano**.

### USB Host — x86 Mini / PC Stick & Android USB OTG (RP2040 add-on)

**Host yang sudah mempunyai CPU, RAM, layar, dan konektivitas tidak perlu dilengkapi GPIO di motherboard.** Tambahkan RP2040 lewat USB, pisahkan kendali listrik dan timing dari OS host.

| Host | Dukungan awal | Batasan |
|---|---|---|
| **x86 Mini PC / PC Stick (Windows / Linux x86/x64)** | BA-USB1 firmware + API/CLI Python, uji Web Serial; Configurator desktop x86_64 yang sudah ada | Tidak mengakses register GPIO motherboard; Tiny3 native khusus profil ini belum tersedia. |
| **Android USB OTG (native)** | Project Android Studio: Activity native, UsbManager + CDC bulk endpoints; izin USB tanpa root; kontrol GPIO, ADC/PWM, I²C/SPI | Build APK melalui CI/Android Studio; kompatibilitas OTG, daya, latensi dan hardware belum diuji. Bukan WebView atau Tiny3 native. |

Buka **[USB Host](usb.html)** untuk memilih x86 atau Android, ekspor kit lengkap dan uji HELLO/ARM/SAFE. [Panduan BA-USB1](ports/usb-rp2040/README.md) mencakup firmware RP2040, pinout, CLI/API Python dan sumber Android native. USB biner 64 byte memakai CRC, sequence serta lease 3 detik; GPIO/bus dikunci secara default. Aktifkan pin yang benar di `config.h`, gunakan logika 3,3 V. I²C GP4/5 dan SPI GP16–19 opsional; jangan scan bus perangkat aktif tanpa verifikasi. PWM berjalan pada hardware RP2040; pulsa lokal masih kooperatif, USB/OS bukan hard real-time.

Alternatif **[RP2040 USB BN1](nano.html?board=rp2040usb)** menjalankan VM/Blockly langsung di MCU dengan CLI USB CDC. Ini firmware berbeda dari BA-USB1, bukan gabungan dua protokol. PIO/DMA, vendor-specific TinyUSB/WinUSB, integrasi Tiny3 dan Telegram pada host USB merupakan pekerjaan lanjutan; belum diklaim tersedia.

### Wearable MT6261DA, kamera A9 dan modem UZ801

- **MT6261DA:** pilih di Nano, ekspor dengan atau tanpa ESP8266 Telegram. Panduan PlatformIO menggunakan [WizIO-MTK](https://github.com/Wiz-IO/wizio-mtk) sebagai rujukan kompilasi Arduino, bukan firmware siap flash. Backup original dan verifikasi pin/level terlebih dahulu.
- **BK7252N A9:** pilih Nano → BK7252N A9 (Verify only). Pakai core ArduBeken-Vision; jangan gunakan upload BK7252U untuk N. Unit aktual dan jalur flash/recovery belum terverifikasi.
- **UZ801:** pilih di Edge Linux, ekspor BN1 dengan inventaris hardware read-only dan bridge Telegram opsional melalui Python 3/TLS di Linux. Jalankan CLI tanpa GPIO dulu; setelah verifikasi fisik, gunakan GPIO character-device dengan chip dan line offset yang diizinkan secara eksplisit. Tidak menggunakan akses register langsung. Referensi [Linux DT UZ801 v3.0](https://github.com/torvalds/linux/blob/master/arch/arm64/boot/dts/qcom/msm8916-yiming-uz801v3.dts) tidak membuktikan kesesuaian revisi v3.2. Tidak ada instalasi OS atau flash partisi dari eksportir. Untuk realtime keras gunakan MCU pendamping; I2C/SPI dan Tiny3 masih tahap riset.

### Modul, memori dan kompatibilitas

- **Tiny3:** model M ±1,1 MB dan S ±700 KB adalah ukuran bobot, bukan total flash/RAM firmware. Angka konfigurator memperkirakan memori; hasil kompilasi/linker, alokasi runtime (stack, heap, TLS, PSRAM) serta uji beban menentukan kelayakan. Tidak ada jaminan laju token atau akurasi universal.
- TCA9548A mendukung pemisahan sensor I2C yang beralamat sama (misalnya TCS34725 dan VL53L0X di `0x29`) pada jalur yang didukung. Atur kanal tiap sensor, verifikasi dengan `/i2c`, dan cek hasil build/hardware; jangan menganggap semua kombinasi telah lolos.
- Telegram native tersedia pada profil ESP32-P4/S3, Pico 2 W dan Tiny3 Linux. Untuk STM32, pilih mode jembatan eksperimental di bawah. Fitur Telegram memerlukan jaringan/internet dan token; fitur offline tetap dapat berjalan tanpa Telegram.
- Sediakan catu daya aktuator yang sesuai, level tegangan yang benar dan ground bersama; pin GPIO tidak menggantikan driver motor. Pilih modul seperlunya, cek batas flash/RAM dan konflik pin/timer/I2C di konfigurator.
- Di profil Tiny3, modul bertanda **tidak didukung** tidak dapat diaktifkan; tanda eksperimental bukan jaminan kerja fisik. Ketentuan pin dan modul per board tersedia pada UI dan paket ekspor.

### STM32 + ESP8266 Telegram (eksperimental)

Pilih **Jembatan ESP8266** dan **Bot Telegram** bersama-sama. Exporter menambahkan overlay terpisah, bukan mengubah paket utama. ESP8266 menjalankan TLS dan Wi-Fi STA; STM32 menjalankan blok. Isi `gateway_local.h` secara lokal; jangan commit token/password. Tidak ada server web AP pada mode Telegram gateway; editor USB tetap ada. Free-form Tiny reply opt-in (`TG_BRIDGE_ASK`). Lihat `docs/STM32_TELEGRAM.md` di paket.

Konfigurasi baseline S, tanpa modul opsional, lolos build STM32: sekitar 978.660 B flash (dari anggaran aplikasi 1.015.808 B) dan 243.828 B SRAM statis; ESP8266 gateway sekitar 51.036 B SRAM statis sebelum kebutuhan dinamis TLS. Bukan hasil untuk semua kombinasi modul. Flash cadangan sangat kecil; mulai dari konfigurasi minimum dan ukur build/uji kedua hardware.

## Untuk siapa ini?

Guru, siswa, dan penghobi yang ingin mengenalkan **AI + elektronika** dengan perangkat murah dengan opsi **sepenuhnya luring** (kecuali fitur jaringan yang dipilih). Cocok untuk kelas Informatika/Prakarya: aman, tidak meminta data siswa, dan jalan tanpa langganan apa pun.

## Dukung pengembangan BudakAlit

BudakAlit hadir untuk guru, siswa, dan penghobi elektronika yang ingin belajar AI dan pemrograman perangkat dengan biaya terjangkau. Konfigurator dan ekspor sumber gratis untuk dicoba dan dipelajari. Dukungan bersifat sukarela, bukan syarat untuk menggunakan aplikasi atau mengekspor ZIP. Berbagi BudakAlit, mencoba board, dan menyampaikan masukan juga merupakan bentuk dukungan yang berarti.

Bagi yang berkenan mendukung pengembangan, donasi membantu pengadaan board uji, sensor, komponen elektronik, pengembangan firmware, dokumentasi, dan hosting. Tersedia dua kanal dukungan pribadi pengembang (bukan rekening sekolah atau dinas):

### 1. QRIS

<p align="center"><img src="docs/gambar/qris-dukungan.png" alt="QRIS dukungan BudakAlit" width="260"></p>

Pastikan nama penerima di aplikasi pembayaran adalah **Kamonesan, Apps & Embedde** (Kuningan), **NMID `ID1026641975259`**. Jika berbeda, mohon tidak melanjutkan transaksi dan sampaikan melalui [GitHub Issues](https://github.com/tomrzetd/BudakAlit/issues).

### 2. PayPal

- [Dukung pengembangan melalui PayPal](https://www.paypal.com/donate/?business=jatihisivalley%40gmail.com&currency_code=USD)
- Akun tujuan: `jatihisivalley@gmail.com`

Pembayaran diproses oleh layanan pihak ketiga dan memerlukan koneksi internet. BudakAlit tidak menyimpan data pembayaran. Klik **Lanjut ekspor .zip** tanpa transaksi jika ingin langsung mencoba.

## Pembuat

Dibuat oleh: `rizalabdurrahman05@guru.smp.belajar.id`

## Lisensi

Repo ini **belum memakai lisensi terbuka**. Sumber BudakAlit (mesin Tiny, model, blok, rute fakta) adalah hak cipta pembuat dan disediakan untuk **dicoba dan dipelajari**, bukan untuk dipakai ulang atau didistribusikan ulang di luar itu. Bila ingin memakai ulang atau mengembangkan, silakan **hubungi pembuat lebih dulu**. Rencananya seluruh sumber akan dibuka setelah proyek balik modal. Lihat [`LICENSE`](LICENSE).

Komponen pihak ketiga tetap pada lisensinya masing‑masing (fflate — MIT; aset gambar dari PILAR Rangkai Lab — MIT).

