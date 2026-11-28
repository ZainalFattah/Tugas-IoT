#pragma once
// Isi hanya di komputer sendiri. Jangan unggah Wi-Fi atau secret Firebase ke repo publik.
constexpr char WIFI_SSID[] = "";       // Wi-Fi 2,4 GHz dengan internet
constexpr char WIFI_PASSWORD[] = "";

// Contoh: "https://udarakita-k7-default-rtdb.asia-southeast1.firebasedatabase.app"
// Tanpa tanda garis miring (/) di akhir URL.
constexpr char FIREBASE_DB_URL[] = "";
constexpr char FIREBASE_AUTH[] = "";   // Opsional (kosongkan jika rules tanpa token auth)
constexpr char DEVICE_PATH[] = "udarakita/device07";

constexpr unsigned long CLOUD_SEND_MS = 5000UL;
constexpr unsigned long HISTORY_PUSH_MS = 30000UL;
constexpr unsigned long WARMUP_MS = 10UL * 60UL * 1000UL;
constexpr unsigned long BASELINE_MS = 60UL * 1000UL;
constexpr unsigned long ALARM_HOLD_MS = 10000UL;
constexpr float ALARM_ON_RATIO = 1.30f;
constexpr float ALARM_OFF_RATIO = 1.15f;
