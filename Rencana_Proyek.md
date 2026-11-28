# Rencana Proyek IoT — Kelompok 7 Udara

> **Revisi 28 November 2026:** ditambahkan komponen **LCD TFT 1,44" SPI (ST7735)** ke daftar komponen serta disusun **RAB lengkap dengan link pembelian terverifikasi** di [RAB_Pembelian.md](RAB_Pembelian.md). Implementasi tetap memakai **Blynk** dan dirakit **tanpa PCB** menggunakan breadboard.

**Judul:** UdaraKita — Pemantauan Respons Gas, Suhu, dan Kelembapan Berbasis Blynk

**Anggota:** Zainal Fattah, Naufal Adani, Aisyha N A.

**Batas anggaran awal:** Rp150.000 *(setelah dikurangi NodeMCU V3, kabel jumper, kabel USB data, dan adaptor charger yang sudah dimiliki/dibeli pengguna, **sisa belanja aktual hanya Rp119.700** untuk komponen elektronik [atau Rp127.700–Rp131.725 termasuk cable ties dan alas], tetap di bawah batas Rp150.000).*

## 1. Tujuan dan cara kerja

NodeMCU ESP8266 membaca MQ-135 dan DHT11, mengendalikan LED hijau/merah serta menampilkan status lokal pada LCD TFT 1,44" SPI, lalu mengirim data melalui Wi-Fi 2,4 GHz ke dashboard Blynk. Dashboard menampilkan suhu, kelembapan, respons gas, status alat, grafik, serta tombol conditioning dan pengambilan baseline.

MQ-135 pada proyek ini digunakan untuk melihat **perubahan respons gas relatif terhadap baseline**. Alat ini bukan pengukur AQI/ISPU, PM2.5, CO2 ppm, atau alarm keselamatan yang tervalidasi.

## 2. Rencana belanja tanpa PCB (Diperbarui dengan LCD TFT & Status Pembelian)

Harga di bawah mengacu pada survei toko terpercaya di **Tokopedia (Kota Bandung)** tanggal 28 November 2026 (rating toko 4,9–5,0). Rincian varian produk, status pembelian, link pembelian, serta file Excel/Word tersedia di [RAB_Pembelian.md](RAB_Pembelian.md), [RAB_Pembelian_UdaraKita.xlsx](RAB_Pembelian_UdaraKita.xlsx), dan [RAB_Pembelian_UdaraKita.docx](RAB_Pembelian_UdaraKita.docx).

| Komponen | Status | Qty Beli (Min. Order) | Sisa Belanja | Toko & Keterangan |
|---|---|---:|---:|---|
| NodeMCU V3 ESP8266 ESP-12E, CH340, flash 4 MB | **Sudah Dibeli** | — | Rp0 | Sudah dibeli pengguna *(ref. Rp31.400 di CNC STORE BANDUNG)* |
| Kabel jumper male–male & male–female | **Sudah Dibeli** | — | Rp0 | Sudah dibeli pengguna *(ref. Rp12.300 + Rp10.200)* |
| Kabel USB data sesuai NodeMCU | **Sudah Punya** | — | Rp0 | Sudah dimiliki pengguna *(tidak perlu beli)* |
| Adaptor USB 5 V 1–2 A | **Sudah Punya** | — | Rp0 | Sudah dimiliki pengguna *(tidak perlu beli)* |
| Modul MQ-135 dengan pin AO | **Belum Dibeli** | 1 pcs | Rp18.600 | **CNC STORE BANDUNG** (4,9★) — Sensor respons gas |
| **LCD TFT 1,44" SPI ST7735 (128×128, logika 3,3 V)** | **Belum Dibeli** | 1 pcs | Rp32.500 | **CNC STORE BANDUNG** (4,9★) — Layar indikator lokal *(baru)* |
| Breadboard MB-102 830 titik | **Belum Dibeli** | 2 pcs *(min. 2)* | Rp25.800 | **CNC STORE BANDUNG** (4,9★) — 1 dipakai + 1 cadangan |
| LED hijau 5 mm & LED merah 3 mm (diffused) | **Belum Dibeli** | 2 pack (@10 pcs) | Rp3.000 | **CNC STORE BANDUNG** (4,9★) — Indikator kondisi |
| Resistor `47 kΩ 1%`, `10 kΩ 1%` ×2, `1 kΩ` ×2 | **Belum Dibeli** | 1 paket (600 pcs 1/4W 1%) | Rp3.000 | **CNC STORE BANDUNG** (4,9★) — Pembagi A0, pull-up, LED |
| Kapasitor `100 nF` (kode 104, 50 V) | **Belum Dibeli** | 2 pack (@10 pcs, min. 2) | Rp6.000 | **CNC STORE BANDUNG** (4,9★) — Filter ADC & 3,3 V |
| Elko `100 µF ≥10 V` (25 V) | **Belum Dibeli** | 8 pcs *(min. 8)* | Rp4.800 | **CNC STORE BANDUNG** (4,9★) — Stabilisasi suplai 5 V |
| Modul DHT11 3 pin (mendukung 3,3 V + kabel jumper) | **Belum Dibeli** | 2 pcs *(min. 2)* | Rp26.000 | **EasyWare Electronics** (5,0★, Bandung) — Suhu & kelembapan |
| **Total sisa belanja komponen elektronik (sebelum ongkir)** | | | **Rp119.700** | *(CNC Store Rp93.700 + EasyWare Rp26.000)* |
| Alas sederhana dan cable tie *(beli lokal / toko terpisah)* | **Belum Dibeli** | Opsional | ±Rp5.000–Rp12.025 | Karton tebal/plastik bekas + cable tie lokal / Istana Sinar Rp7.025 |

- **Opsi 100% satu toko:** Jika dosen mengizinkan penggantian DHT11 ke **DHT22 (AM2302)** (`Rp23.600` di CNC STORE BANDUNG), seluruh sisa komponen elektronik dapat dibeli dalam **1 toko saja** dengan total **Rp117.300** (1× ongkir).

## 3. Sambungan breadboard

Gunakan rel merah untuk 5 V, rel biru untuk GND, dan buat jalur 3,3 V terpisah. Semua GND harus tersambung menjadi satu.

| Dari | Melalui | Ke |
|---|---|---|
| NodeMCU VIN/VU* | — | rel 5 V dan VCC MQ-135 |
| NodeMCU GND | — | rel GND dan GND semua modul |
| MQ-135 AO | resistor 47 kΩ | titik ADC |
| titik ADC | resistor 10 kΩ | GND |
| titik ADC | C1 kapasitor 100 nF | GND |
| titik ADC | — | A0 NodeMCU |
| NodeMCU 3V3 | — | VCC DHT11 |
| DHT11 DATA | — | D2 / GPIO4 |
| DHT11 DATA | resistor 10 kΩ | 3V3, bila modul belum memiliki pull-up |
| NodeMCU D1 / GPIO5 | resistor 1 kΩ | anoda LED hijau |
| NodeMCU D8 / GPIO15 | resistor 1 kΩ | anoda LED merah |
| Katoda kedua LED | — | GND |
| rel 5 V | C2 elko 100 µF (+ ke 5 V, − ke GND) | rel GND |
| rel 3V3 | C3 kapasitor 100 nF | rel GND |

\*Saat memakai USB, gunakan pin 5 V yang memang berlabel **VIN/VU/5V** pada board aktual. Klon NodeMCU berbeda-beda; cek tulisan silkscreen. Jangan memasukkan 5 V ke pin 3V3.

Pin DO MQ-135 tidak digunakan. Pembagi 47 kΩ/10 kΩ wajib dipasang agar tegangan AO tidak langsung masuk ke A0. Hasil ideal saat AO 5 V adalah sekitar 0,88 V.

### Sambungan LCD TFT 1,44" SPI (`MCUDEV_TFT1.44` / ST7735)

Modul PCB hijau `MCUDEV_TFT1.44` memiliki 8 pin (label PCB: `BLK`, `RS`, `RST`, `CS`, `SC`, `DI`, `GND`, `VCC`) dan bekerja pada **3,3 V (tanpa regulator 5 V)**. Karena antarmuka SPI hardware ESP8266 memakai `D5 (GPIO14 / SCK)`, `D6 (GPIO12 / MISO)`, dan `D7 (GPIO13 / MOSI)`, pin LED hijau dan merah menggunakan `D1 (GPIO5)` dan `D8 (GPIO15)`:

| Label PCB TFT | Nama Fungsi | Ke NodeMCU / Breadboard | Keterangan |
|---|---|---|---|
| `VCC` | Catu daya | rel 3V3 | **Wajib 3,3 V** (jangan 5 V) |
| `GND` | Ground | rel GND | GND bersama |
| `BLK` | Backlight (BL) | rel 3V3 | Lampu latar layar |
| `SC` | SCK (CLK) | NodeMCU D5 / GPIO14 | Hardware SPI Clock |
| `DI` | MOSI (SDA) | NodeMCU D7 / GPIO13 | Hardware SPI Data |
| `CS` | Chip Select | NodeMCU D3 / GPIO0 | Input high-Z, aman saat boot |
| `RS` | DC (A0) | NodeMCU D4 / GPIO2 | Data/Command, aman saat boot |
| `RST` | Reset | NodeMCU D0 / GPIO16 | Reset layar |

## 4. Tata letak yang disarankan

- Letakkan NodeMCU melintang di celah tengah breadboard. Jika board V3 terlalu lebar, pasang NodeMCU di samping breadboard (atau manfaatkan breadboard kedua dari paket minimal beli 2 pcs) dan hubungkan memakai jumper male–female.
- Tempatkan pembagi tegangan 47 kΩ/10 kΩ dekat pin A0.
- Letakkan DHT11 minimal sekitar 10 cm dari MQ-135 karena pemanas MQ-135 dapat memengaruhi suhu.
- MQ-135 harus terbuka dan berventilasi; jangan ditutup casing rapat.
- Pakai warna kabel konsisten: merah 5 V, oranye 3,3 V, hitam GND, kuning sinyal, hijau LED, biru SPI.

Panduan langkah demi langkah terdapat di `PANDUAN_PERAKITAN_BREADBOARD.md`.
Skema kabel berwarna terdapat di `Skema_Perakitan_Breadboard.svg`.

## 5. Perangkat lunak dan Blynk

Firmware utama berada di `Firmware/UdaraKitaBlynk/UdaraKitaBlynk.ino` dan sudah terintegrasi dengan tampilan lokal **LCD TFT 1,44" SPI (`Adafruit_ST7735` + `Adafruit_GFX` + `Adafruit_BusIO`)** serta pin LED `D1/D8`. Datastream Blynk tetap V0–V8. Cara mengisi Auth Token, Wi-Fi, memasang pustaka, dan meng-upload program dijelaskan di `CARA_RUN_BLYNK.md`.

## 6. Pembagian kerja

| Anggota | Tanggung jawab | Hasil |
|---|---|---|
| Zainal Fattah | NodeMCU, firmware, dan Blynk | Perangkat online dan data tampil |
| Naufal Adani | Belanja, breadboard, kabel, dan pengujian daya | Rangkaian rapi dan tabel sambungan |
| Aisyha N A | Pengujian sensor, laporan, dan presentasi | Catatan hasil dan dokumentasi |

## 7. Jadwal ringkas

1. Hari 1: beli komponen sesuai [RAB_Pembelian.md](RAB_Pembelian.md), cek board dan kabel USB, mulai conditioning MQ-135.
2. Hari 2–3: lanjutkan conditioning MQ-135 lebih dari 48 jam dan susun rangkaian breadboard.
3. Hari 4: upload firmware, hubungkan Blynk, uji layar TFT, dan cek semua datastream.
4. Hari 5: ambil baseline, uji perubahan data, rapikan kabel, dan catat hasil.
5. Hari 6–7: dokumentasi, perbaikan, dan latihan demonstrasi.

## 8. Pemeriksaan sebelum dinyalakan

1. Pastikan tidak ada hubungan langsung antara 5 V dan GND.
2. Pastikan DHT11 dan LCD TFT 1,44" menerima 3,3 V dan MQ-135 menerima 5 V.
3. Pastikan AO MQ-135 melewati pembagi 47 kΩ/10 kΩ sebelum A0.
4. Pastikan polaritas LED dan elko benar.
5. Upload program dengan sumber eksternal dilepas; selama pengujian awal cukup gunakan USB.
6. Setelah alat menyala, lihat status pada Serial Monitor dan Blynk sebelum menilai angka sensor.

## 9. Batasan

Rangkaian dan firmware belum diuji pada perangkat fisik karena sebagian komponen masih dalam tahap pembelian. Nilai sensor akan berbeda antarmodul, sehingga baseline harus diambil pada perangkat yang sudah dirakit. File PCB lama tetap disimpan sebagai arsip desain dan bukan bagian dari implementasi akhir.
