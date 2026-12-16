<p align="center"><b>BudakAlit</b> — mesin AI mungil <i>"Tiny Machine Learning"</i> + blok pemrograman <i>realtime</i> untuk mikrokontroler.</p>

---

**BudakAlit** ("budak alit" = anak kecil, dalam bahasa Sunda) adalah sebuah model bahasa mungil yang benar‑benar **berjalan di dalam mikrokontroler** — tanpa internet, tanpa cloud, tanpa GPU — ditambah kanvas **blok pemrograman realtime** supaya anak bisa menyalakan LED, membaca sensor, menggerakkan motor, dan "ngobrol" dengan papannya sendiri.

Repo ini berisi **konfigurator**‑nya: sebuah halaman web yang jalan di browser (atau GitHub Pages) untuk memilih board, mencolok modul, membagi pin otomatis, memeriksa bentrok & memori, lalu **mengekspor seluruh sumber build** yang tinggal kamu *compile* di komputermu.

> Konfigurator jalan **tanpa Python**. Yang perlu kamu punya hanya browser untuk menata, dan *toolchain* build (arduino‑cli / Arduino IDE untuk MCU, atau gcc untuk board Linux) saat hendak memasang ke perangkat.

## Coba sekarang

Tiga cara memakai, dari satu konfigurator yang sama:

- 🌐 **Web** — buka langsung di browser: **[tomrzetd.github.io/BudakAlit](https://tomrzetd.github.io/BudakAlit/)**
- 📲 **Pasang sebagai aplikasi (PWA)** — buka tautan di atas di Chrome/Edge, klik ikon **Install** / tombol **⬇ Pasang**. Jalan **luring**.
- 🖥️ **Aplikasi desktop (Windows / Linux)** — unduh dari **[Releases terbaru](https://github.com/tomrzetd/BudakAlit/releases/latest)** (installer atau versi portable). Versi desktop bisa **mendeteksi build/flash tools di komputermu lalu build & flash firmware** langsung, lengkap dengan **terminal serial** untuk memantau dan mengobrol dengan papan (tidak bisa dilakukan versi web).

### Alur konfigurator

1. Buka konfigurator lewat salah satu cara di atas (web / PWA / desktop).
2. **Pilih board** → **centang modul/sensor** → pin dibagi otomatis, bentrok & memori dicek langsung.
3. Buka tab **🔌 Papan Rangkai** untuk melihat kabel pin bergaya *breadboard* dan memindah‑mindah komponen.
4. Klik **Ekspor .zip**. Kamu dapat `budakalit_<board>_<waktu>.zip` berisi sketch lengkap + model + `config_local.h` + skrip build.
5. Ekstrak, lalu `build.bat COM8` (Windows) / `sh build.sh /dev/ttyACM0` (Linux/Mac), atau buka sketch‑nya di **Arduino IDE**. Untuk board Linux (Orange Pi / Jetson): salin folder ke board lalu `sh build.sh`. *(Atau pakai aplikasi desktop: tombol **🛠 Build & Flash** melakukan ini untukmu.)*

## Kenapa model bahasa bisa muat di mikrokontroler?

LLM besar butuh belasan gigabyte. BudakAlit memilih jalan lain: **kecilkan modelnya, dan jangan paksa model menghafal yang bisa dihitung atau dicari.**

- **Model mungil format `TNY3`.** Bobot disimpan sebagai berkas biner teraligned yang dibaca **langsung dari flash** (sebagai array C di Arduino, atau `.BIN` di Linux). Ukurannya hanya **±1,1 MB (model M)** atau **±700 KB (model S)** — cukup untuk flash MCU biasa.
- **Inferensi murni C, arena statis.** Tidak ada OS, tidak ada *heap* besar, tidak ada *framework*. Jalan di **arena memori tetap** (mis. ±192 KB di STM32), jadi bisa hidup berdampingan dengan LCD, Wi‑Fi, dan sensor di RAM yang sempit.
- **Router deterministik — inovasi inti.** Sebelum model bahasa dipakai, pertanyaan dilewatkan ke penjawab **pasti** dulu. Model kecil tidak perlu "menghafal" dunia (dan tidak berhalusinasi soal fakta), karena hal‑hal yang bisa dipastikan ditangani aturan:
  - 🧮 **Matematika** — dihitung, bukan ditebak.
  - 🧪 **Fisika · Biologi · Kimia** — rute pengetahuan pasti dari kamus fakta kurikulum.
  - 🌍 **Pengetahuan umum** & 🪪 identitas ("siapa BudakAlit").
  - 🕌 **Al‑Qur'an** — rute khusus untuk 12 surah (teks diambil utuh, bukan dikarang).
  - 🪴 **Sunda ringan** — sapaan dan pertanyaan ringan berbahasa Sunda.
  
  Barulah sisanya — obrolan bebas dan parafrase ringan — ditangani model bahasa mungil.
- **Evolusi (ES) di RAM.** Sebuah *adapter* kecil yang bisa di‑*tune* dengan *evolution strategy* **tanpa melatih ulang** seluruh model, bahkan sebagian bisa jalan di papan. Jadi BudakAlit bisa pelan‑pelan menyesuaikan diri (mis. mengenali kata/suara baru) dengan biaya memori sangat kecil.

Hasilnya: "ruh" sebuah LLM — mengerti pertanyaan, menjawab dengan bahasa — tapi **jujur pada fakta** dan **muat di kepingan seharga jajan**.

## Perintah yang bisa dicoba

Ketik di **Serial Monitor** (115200), tab **Ngobrol** di halaman web Tiny, atau aplikasi desktop.

> ### ▶ [Jelajahi semua perintah — penjelajah interaktif (cari & salin)](https://tomrzetd.github.io/BudakAlit/perintah.html)

🟢 **PASTI** = dihitung kode (0 token model, selalu tepat) · 🟡 **model** = dijawab model mungil (bisa keliru — justru bagus untuk belajar batas AI kecil).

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

Kanvas blok bergaya *Scratch/Blockly* yang langsung mengendalikan papan **saat itu juga** (realtime), bukan hanya simulasi:

- **Alur program** — `saat mulai`, perulangan, kondisi (`jika … maka`), variabel, tunggu.
- **GPIO realtime** — baca/tulis pin, PWM, nyala/redup LED, tombol.
- **Sensor** — warna (TCS34725), jarak laser (VL53L0X), gestur (PAJ7620), kompas (QMC5883L), suhu/lembap/tekanan (BME280), suhu IR (MLX90614), ultrasonik (HC‑SR04), radar (HLK‑LD2450).
- **Aktuator** — 2 motor DC (L298N/DRV8833), 2 servo SG90, buzzer.
- **Telegram 📨** — bot Telegram di ESP32-S3/P4, Pico 2 W, dan board Linux: ngobrol dengan Tiny dari HP, kirim notifikasi dari blok, dan reaksi terhadap pesan (mis. *lampu nyala*).
- **Stik 🎮** — stik DS4 (PS4) lewat Bluetooth di Pico 2 W: baca analog & tombol dari blok, atau mode setir langsung untuk robot 2 motor + servo.
- **Waktu** — jeda, selang berkala, pewaktu.
- **Tampilan & suara** — wajah Tiny & teks di LCD bulat GC9A01, nada lewat DAC PCM5102, dengar suara lewat mic INMP441.
- **AI** — blok memanggil BudakAlit untuk menjawab/berkomentar atas bacaan sensor.

## Papan & modul yang didukung

| Board | Catatan |
|---|---|
| **ESP32‑P4** (DFRobot FireBeetle 2) | paling lengkap: kamera, AI suara, DAC |
| **ESP32‑S3** DevKitC‑1 (N16R8) | Wi‑Fi bawaan, halaman web Tiny |
| **WeAct STM32H562VGT6** | hemat, pakai jembatan Wi‑Fi ESP8266 untuk web |
| **Raspberry Pi Pico 2 W** | RP2350, Wi‑Fi + Bluetooth CYW43439, stik DS4 (PS4) |
| **Orange Pi Lite2** (Allwinner H6) | Linux (Armbian) |
| **NVIDIA Jetson TK1** | Linux (Ubuntu 14.04 armhf) |

Mux **TCA9548A** didukung penuh: sensor beralamat sama (mis. TCS34725 & VL53L0X di `0x29`) bisa dipakai bersama di kanal berbeda — bisa dihidupkan/dimatikan dari konfigurator maupun sumber.

## Untuk siapa ini?

Guru, siswa, dan penghobi yang ingin mengenalkan **AI + elektronika** dengan perangkat murah dan **sepenuhnya luring**. Cocok untuk kelas Informatika/Prakarya: aman, tidak meminta data siswa, dan jalan tanpa langganan apa pun.

## Dukung pengembang

BudakAlit gratis untuk dicoba dan dipelajari. Kalau bermanfaat dan kamu ingin membantu biaya riset (board uji, komponen, LCD, listrik, hosting), dukungan sekecil apa pun sangat berarti dan mempercepat fitur berikutnya.

<p align="center"><img src="docs/gambar/qris-dukungan.png" alt="QRIS dukungan BudakAlit" width="260"></p>

Penerima di aplikasi pembayaran harus **Kamonesan, Apps & Embedde** (Kuningan), **NMID `ID1026641975259`**. Bisa dibayar dari GoPay / OVO / DANA / ShopeePay / m‑banking. Kalau nama yang muncul berbeda, jangan lanjutkan dan kabari lewat Issue.

Tidak bisa berdonasi? Beri ⭐ pada repo ini dan bagikan ke guru/teman — itu pun sangat membantu.

## Pembuat

Dibuat oleh: `rizalabdurrahman05@guru.smp.belajar.id`

## Lisensi

Repo ini **belum memakai lisensi terbuka**. Sumber BudakAlit (mesin Tiny, model, blok, rute fakta) adalah hak cipta pembuat dan disediakan untuk **dicoba dan dipelajari**, bukan untuk dipakai ulang atau didistribusikan ulang di luar itu. Bila ingin memakai ulang atau mengembangkan, silakan **hubungi pembuat lebih dulu**. Rencananya seluruh sumber akan dibuka setelah proyek balik modal. Lihat [`LICENSE`](LICENSE).

Komponen pihak ketiga tetap pada lisensinya masing‑masing (fflate — MIT; aset gambar dari PILAR Rangkai Lab — MIT).


## BudakAlit Nano (eksperimental)

Profil tanpa LLM untuk Arduino Uno / Nano klasik ATmega328P: buka **[Nano / MCU](nano.html)** dari Configurator. Bytecode BN1 dieksekusi langsung di MCU, dengan CLI GPIO/PWM/ADC, Blockly offline, validasi CRC saat upload dan opsi EEPROM autorun. Paket model utama tidak berubah; Nano memakai `core/budakalit-nano.pack` terpisah.

Status: uji VM/port mock/kompiler host (termasuk Blockly 13.5 asli secara headless); CI Arduino AVR Boards 1.8.6 lolos untuk Uno dan Nano (termasuk Old Bootloader): 9.612 B flash, 1.041 B SRAM statis. Uji board fisik/USB masih diperlukan. Firmware Nano bukan port TB1 lengkap. CH592F, BK7238 dan JL AC6965A tersedia sebagai profil **eksperimental** di Nano / MCU, dengan adapter Arduino dan allowlist GPIO kosong secara default; lihat docs/PORTS.md di ZIP. BLE/Wi-Fi/audio khusus chip belum terintegrasi. Bytecode dapat diekspor sebagai program.bn1. Untuk maintenance paket: `python tools/pack_nano.py unpack --output nano-src`, edit sumber, lalu `python tools/pack_nano.py pack --src nano-src`. Blockly standalone dihasilkan ulang dari editor utama dengan vendor yang sama.

### STM32 + ESP8266 Telegram (eksperimental)
Pilih Jembatan ESP8266 dan Bot Telegram bersama-sama. Exporter menambahkan overlay terpisah, bukan mengubah paket utama. ESP8266 menjalankan TLS dan Wi-Fi STA; STM32 menjalankan blok. Isi gateway_local.h secara lokal; jangan commit token/password. Tidak ada server web di mode ini, editor USB tetap ada. Free-form Tiny reply opt-in (TG_BRIDGE_ASK). Lihat docs/STM32_TELEGRAM.md di paket. Perkiraan memori bersifat provisional dan uji kedua hardware diperlukan.
Maintenance: python tools/pack_gateway.py --unpack --src gateway-src; edit, kemudian python tools/pack_gateway.py --src gateway-src.

### BudakAlit Edge Linux

Buka **[Edge Linux](edge.html)**. Klasifikasi berdasar perangkat keras, terpisah dari pilihan runtime. Orange Pi Lite2 dan Jetson TK1 tetap mempunyai profil Tiny3 pada Configurator utama. Intel Edison (x86) dan VoCore 1.0 RT5350F (MIPS32) kini berada di keluarga Edge Linux, bukan MCU Nano.

| Board | Runtime saat ini | Tiny3 |
|---|---|---|
| Intel Edison | BN1 Linux CLI/Blockly; sysfs, opsi libmraa | Kandidat port, belum tersedia |
| VoCore 1.0 | BN1 Linux CLI/Blockly; sysfs | Kandidat port, belum tersedia |

Cross-build BN1 Linux generik x86 32-bit dan MIPS32 little-endian sudah lolos CI. ABI Yocto/OpenWrt yang terpasang, GPIO/pinmux fisik dan libmraa belum teruji. Ekspor Linux BN1 membuat ZIP khusus berisi runtime C, Makefile, CLI POSIX, editor Blockly dan panduan tanpa sketch Arduino maupun bobot model. Sumber BN1 tetap dibagi dengan Nano melalui paket internal yang sama, bukan firmware/klasifikasi yang sama.
