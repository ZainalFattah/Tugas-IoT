# Cara Menjalankan UdaraKita 3D Web Dashboard (Rencana 2)

Panduan ini adalah **Rencana Kedua** proyek Kelompok 7: memantau sensor NodeMCU ESP8266 (`MQ-135` + `DHT11` + `LCD TFT 1,44" SPI` + 2 LED `D1/D8`) lewat **Dashboard Web 3D interaktif** bergaya *calm* (`web-dashboard/`) yang terhubung gratis ke **Firebase Realtime Database (Spark Plan)** dan dapat di-host gratis di **GitHub Pages** atau **Netlify**.

> **Tanpa ubah kabel:** Firmware `Firmware/UdaraKitaWeb/UdaraKitaWeb.ino` memakai pinout **persis sama** dengan versi Blynk (`Firmware/UdaraKitaBlynk/`), sehingga Anda bisa berpindah antara Rencana 1 (Blynk) dan Rencana 2 (Web 3D) cukup dengan meng-upload firmware yang diinginkan.

---

## 1. Mengapa Memilih Firebase Realtime Database + GitHub Pages?

Berdasarkan pemeriksaan halaman harga resmi per 28 November 2026:

| Layanan (Gratis) | Kuota / Limitasi Utama | Kelebihan & Catatan |
|---|---|---|
| **Firebase Realtime Database (Spark Plan)** *(Dipilih)* | **1 GB** storage, **10 GB/bln** download, **100** koneksi serentak | **Tanpa kartu kredit**, **tidak auto-pause**, mendukung HTTPS REST API (sangat ringan untuk ESP8266 tanpa library berat) & *Server-Sent Events* (`EventSource`) real-time di browser |
| Supabase (Free Plan) | 500 MB DB, 5 GB egress, 200 concurrent | Proyek Free **di-pause setelah 7 hari tidak aktif** (*inactivity*) |
| HiveMQ Cloud Serverless | *End of Life* (cluster Serverless Free baru tidak bisa dibuat) | Hanya broker MQTT tanpa database histori bawaan |
| **GitHub Pages (Free)** *(Hosting Dipilih)* | **100 GB/bln** *soft bandwidth*, ukuran situs maks. 1 GB, HTTPS otomatis | Langsung terhubung ke repositori `Tugas-IoT` Anda tanpa akun baru |
| Netlify (Free Plan) | **300 credits/bln** *hard limit* (20 credits/GB ≈ maks. 15 GB/bln; 15 credits/deploy) | Cocok sebagai alternatif *drag-and-drop*, tetapi seluruh situs di-pause jika 300 kredit habis |

---

## 2. Setup Database Gratis (Firebase Realtime Database — ~3 Menit)

1. Buka [Firebase Console](https://console.firebase.google.com) dan masuk dengan akun Google.
2. Klik **Add project / Buat proyek**, beri nama misalnya `udarakita-kelompok7` (Google Analytics boleh dimatikan agar lebih cepat).
3. Di menu kiri, pilih **Build → Realtime Database → Create Database**.
4. Pilih lokasi terdekat: **`Singapore (asia-southeast1)`**.
5. Pilih **Start in locked mode** lalu buka tab **Rules** dan atur aturan terbatas khusus untuk jalur `udarakita` saat pengujian:

```json
{
  "rules": {
    "udarakita": {
      "$deviceId": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

> Untuk pemakaian jangka panjang/publik, tambahkan autentikasi atau batasi tulis menggunakan token/secret agar tidak bisa ditulis pihak luar.

6. Klik tab **Data**, lalu salin **Database URL** di bagian atas, misalnya:
   `https://udarakita-kelompok7-default-rtdb.asia-southeast1.firebasedatabase.app`

---

## 3. Upload Firmware Rencana 2 ke NodeMCU ESP8266

1. Buka `Firmware/UdaraKitaWeb/Config.h` di komputer sendiri (jangan commit password/token ke GitHub):

```cpp
constexpr char WIFI_SSID[] = "NAMA_WIFI_2_4_GHZ";
constexpr char WIFI_PASSWORD[] = "PASSWORD_WIFI";
constexpr char FIREBASE_DB_URL[] = "https://udarakita-kelompok7-default-rtdb.asia-southeast1.firebasedatabase.app";
constexpr char FIREBASE_AUTH[] = "";
constexpr char DEVICE_PATH[] = "udarakita/device07";
```

2. **Via Arduino IDE:**
   - Pastikan board **NodeMCU 1.0 (ESP-12E Module)** (`esp8266 3.1.2`, flash 4 MB, 80 MHz) dan pustaka **DHT sensor library 1.4.6**, **Adafruit Unified Sensor 1.1.15**, **Adafruit GFX Library 2.0.0**, **Adafruit ST7735 and ST7789 Library 1.12.0**, **Adafruit BusIO 1.17.4** sudah terpasang. *(Tidak perlu menginstal library Firebase tambahan karena memakai `ESP8266HTTPClient` bawaan core!)*
   - Buka `Firmware/UdaraKitaWeb/UdaraKitaWeb.ino` lalu klik **Upload**.
3. **Via PlatformIO:**

```powershell
pio run -c platformio_web.ini
pio run -c platformio_web.ini -t upload --upload-port COM3
```

---

## 4. Menjalankan & Menghubungkan Web Dashboard 3D

1. **Coba lokal di laptop:**

```powershell
python -m http.server 8767
```

Buka **`http://127.0.0.1:8767/web-dashboard/`** di browser.

2. Pada **Halaman Login Admin**, masuk memakai akun demo bawaan: username **`admin`** dan kata sandi **`udarakita7`** (atau klik tombol **Isi Demo**). Kata sandi lokal dapat diubah dari menu profil **Admin** di kanan atas setelah masuk.
3. Setelah masuk, dashboard berjalan pada **Mode Simulasi Tenang** secara bawaan. Anda dapat **mengklik langsung komponen 3D** di ruangan (**NodeMCU + LCD TFT**, **MQ-135**, **DHT11**, **LED D1/D8**, atau **Ventilasi**) untuk membuka dashboard detail komponennya, lalu klik **← Kembali ke 3D** (atau `Esc`) untuk kembali ke tampilan ruangan.
4. Untuk menyambungkan ke NodeMCU asli, klik tombol **Koneksi Cloud** di pojok kanan atas → tempel **Database URL** Firebase Anda → klik **Uji Koneksi** → klik **Simpan & Hubungkan**. Data tersimpan lokal di `localStorage` browser Anda.

---

## 5. Hosting Web Gratis

### Opsi A — GitHub Pages (Paling Mudah & Kuota 100 GB/bln)
1. Buka repositori `https://github.com/ZainalFattah/Tugas-IoT` di GitHub.
2. Masuk ke **Settings → Pages**.
3. Pada **Build and deployment → Source**, pilih **Deploy from a branch**.
4. Pilih branch **`main`** dan folder **`/ (root)`**, lalu klik **Save**.
5. Tunggu 1–2 menit, lalu buka:
   **`https://zainalfattah.github.io/Tugas-IoT/web-dashboard/`**

### Opsi B — Netlify Drop (Alternatif Cepat)
1. Buka [app.netlify.com/drop](https://app.netlify.com/drop) dan masuk dengan akun gratis.
2. Tarik (*drag & drop*) folder **`web-dashboard`** ke halaman tersebut untuk langsung mendapatkan tautan HTTPS `*.netlify.app`.
