# Kelompok 7 — UdaraKita

Proyek IoT untuk memantau kondisi udara menggunakan NodeMCU ESP8266, sensor DHT11, sensor gas MQ-135, dan layar **LCD TFT 1,44" SPI (ST7735)**. Data dikirim ke Blynk melalui Wi-Fi serta ditampilkan langsung di layar TFT dan dua LED indikator.

## Anggota

- Zainal Fattah
- Naufal Adani
- Aisyha N A

## Versi perakitan

Versi final menggunakan **breadboard dan kabel jumper**, tanpa PCB khusus. Panduan kabel dan gambar rangkaian tersedia di:

- [Panduan perakitan breadboard](PANDUAN_PERAKITAN_BREADBOARD.md)
- [Skema perakitan berwarna](Skema_Perakitan_Breadboard.svg)
- [Daftar komponen dan rencana proyek](Rencana_Proyek.md)
- [RAB lengkap dan link pembelian komponen](RAB_Pembelian.md)

## Menjalankan proyek

### Rencana 1 — Blynk + LCD TFT 1,44" SPI
1. Buka [CARA_RUN_BLYNK.md](CARA_RUN_BLYNK.md) untuk menyiapkan template, datastream, dan dashboard Blynk.
2. Buka `Firmware/UdaraKitaBlynk/Config.h` di komputer sendiri.
3. Isi Wi-Fi dan Auth Token Blynk secara lokal, lalu upload firmware ke NodeMCU.
4. Jangan commit Auth Token atau kata sandi Wi-Fi ke repositori.

### Rencana 2 — Web Dashboard 3D + Firebase RTDB (Gratis & Siap Hosting)
1. Buka [CARA_RUN_WEB_3D.md](CARA_RUN_WEB_3D.md) untuk setup gratis **Firebase Realtime Database (Spark Plan)** (`setup_firebase.ps1`, `database.rules.json`) dan hosting gratis di **GitHub Pages** / **Netlify**.
2. Buka [Spesifikasi_Teknis_Sistem_UdaraKita_3D.docx](Spesifikasi_Teknis_Sistem_UdaraKita_3D.docx) untuk rincian spesifikasi teknis (protokol HTTPS REST/SSE, latensi `asia-southeast1`, estimasi storage 1 GB & egress 10 GB/bln, keamanan, dan hardware).
3. Buka [web-dashboard/index.html](web-dashboard/index.html) lewat server lokal (`python -m http.server 8767` → `http://127.0.0.1:8767/web-dashboard/`) untuk login admin (`admin` / `udarakita7`), klik langsung benda 3D, melihat 6 grafik analitik HiDPI, atau menghubungkan Firebase Live.
4. Untuk perangkat fisik, isi kredensial lokal di `Firmware/UdaraKitaWeb/Config.h` lalu upload `Firmware/UdaraKitaWeb/UdaraKitaWeb.ino` (pinout breadboard & LCD TFT identik dengan Rencana 1).

Firmware Blynk menggunakan pin berikut: DHT11 pada `D2/GPIO4`, LED hijau pada `D1/GPIO5`, LED merah pada `D8/GPIO15`, MQ-135 pada `A0`, serta LCD TFT 1,44" SPI pada `D5` (`SC/SCK`), `D7` (`DI/MOSI`), `D3` (`CS`), `D4` (`RS/DC`), dan `D0` (`RST`) dengan suplai `3V3`.

## Simulator web

Buka [simulator UdaraKita](simulator/index.html) untuk mencoba rangkaian dan alur indikator tanpa membeli perangkat terlebih dahulu. [Panduan menjalankan simulator](simulator/README.md) menjelaskan tiap langkah. Simulator menggunakan komponen dan jalur rangkaian asli, tetapi merupakan model perilaku lokal; pratinjau datastream tidak mengirim data ke Blynk.Cloud.

Versi web siap pakai: [UdaraKita Simulator](https://udarakita-kelompok7-simulator.jovialrose1.chatgpt.site/) (akses pemilik melalui masuk dengan ChatGPT).

## Lisensi

Lihat [LICENSE](LICENSE) dan [THIRD_PARTY.md](THIRD_PARTY.md).
