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

1. Buka [CARA_RUN_BLYNK.md](CARA_RUN_BLYNK.md) untuk menyiapkan template, datastream, dan dashboard Blynk.
2. Buka `Firmware/UdaraKitaBlynk/Config.h` di komputer sendiri.
3. Isi Wi-Fi dan Auth Token Blynk secara lokal, lalu upload firmware ke NodeMCU.
4. Jangan commit Auth Token atau kata sandi Wi-Fi ke repositori.

Firmware Blynk menggunakan pin berikut: DHT11 pada `D2/GPIO4`, LED hijau pada `D1/GPIO5`, LED merah pada `D8/GPIO15`, MQ-135 pada `A0`, serta LCD TFT 1,44" SPI pada `D5` (`SC/SCK`), `D7` (`DI/MOSI`), `D3` (`CS`), `D4` (`RS/DC`), dan `D0` (`RST`) dengan suplai `3V3`.

## Simulator web

Buka [simulator UdaraKita](simulator/index.html) untuk mencoba rangkaian dan alur indikator tanpa membeli perangkat terlebih dahulu. [Panduan menjalankan simulator](simulator/README.md) menjelaskan tiap langkah. Simulator menggunakan komponen dan jalur rangkaian asli, tetapi merupakan model perilaku lokal; pratinjau datastream tidak mengirim data ke Blynk.Cloud.

Versi web siap pakai: [UdaraKita Simulator](https://udarakita-kelompok7-simulator.jovialrose1.chatgpt.site/) (akses pemilik melalui masuk dengan ChatGPT).

## Lisensi

Lihat [LICENSE](LICENSE) dan [THIRD_PARTY.md](THIRD_PARTY.md).
