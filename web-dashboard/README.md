# UdaraKita 3D — Web Dashboard (Rencana 2)

Dashboard web 3D interaktif (*digital twin* ruangan + perangkat UdaraKita) yang dirancang mengikuti kaidah desain **Material Design 3**, **Apple HIG**, **Radix Colors**, **Laws of UX**, dan **Nielsen Norman Group** — menggunakan palet netral murni bebas bentrok warna (**Warm Porcelain** di Mode Terang dan **Pure Neutral Obsidian-Graphite** di Mode Gelap), tata letak spasial **2-pane** (panggung 3D ~70% tanpa garis kisi/grid + inspektor 3 tab), terhubung langsung ke **Firebase Realtime Database (Spark Plan gratis)** dan siap di-host gratis di **GitHub Pages** atau **Netlify**.

## Fitur Utama

- **Halaman Login Admin Minimalis Siap Produksi:** Kartu otentikasi tunggal terpusat yang bersih (tanpa teks pemasaran berlebihan), tombol ikon mata sandi, toggle Mode Terang/Gelap, serta tautan discreet `Akses default` (`admin` / `udarakita7`).
- **3 Tampilan Kerja Eksekutif (`Studio 3D`, `Analitik & Grafik`, `Kendali & Perangkat`):**
  - **Studio 3D:** Diorama ruangan 3D bersih tanpa garis kisi (`Three.js` Raycaster — klik langsung **NodeMCU + LCD TFT**, **MQ-135**, **DHT11**, **LED D1/D8**, atau **Ventilasi** untuk membuka dashboard detailnya dan tekan **Kembali ke 3D** / `Esc`), didampingi panel ringkasan kanan berisi 4 kartu KPI dengan *mini-sparkline* live, *arc gauge* Indeks Kualitas Udara, dan grafik tren HiDPI dengan *hover tooltip*.
  - **Analitik & Grafik:** 6 visualisasi data real-time resolusi Retina (4 kartu KPI + *sparkline*, grafik area respons gas + garis referensi *baseline* 1,00× & ambang alarm 1,30× dengan *crosshair tooltip*, donut distribusi kondisi sesi, grafik dua sumbu korelasi Suhu & Kelembapan, diagram batang intensitas gas per interval, tabel log telemetri terbaru, serta ekspor CSV & JSON).
  - **Kendali & Perangkat:** Pengaturan sumber data (**Simulasi Demo** / **Firebase Live**), alur kalibrasi 3 langkah, matriks diagnostik 5 modul hardware, profil & log aktivitas admin, serta tombol **Keluar**.

## Menjalankan Lokal

Dari folder akar proyek, jalankan:

```powershell
python -m http.server 8767
```

Lalu buka `http://127.0.0.1:8767/web-dashboard/`.

Panduan setup Firebase gratis, upload firmware `Firmware/UdaraKitaWeb/`, dan hosting gratis di GitHub Pages tersedia di [CARA_RUN_WEB_3D.md](../CARA_RUN_WEB_3D.md).
