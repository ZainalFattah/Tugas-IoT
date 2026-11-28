#include "Config.h" // Blynk macros must be defined before the library header.
#include <ESP8266WiFi.h>
#include <BlynkSimpleEsp8266_SSL.h>
#include <DHT.h>
#include <EEPROM.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include <time.h>
#include <stdio.h>
#include <string.h>
#include "SensorLogic.h"

// Pinout terbaru untuk versi breadboard + LCD TFT 1,44" SPI (MCUDEV_TFT1.44):
// - DHT11 DATA: D2 (GPIO4)
// - LED hijau : D1 (GPIO5)  [dipindah dari D5 agar tidak bentrok SPI SCK]
// - LED merah : D8 (GPIO15) [dipindah dari D6; resistor+LED ke GND menjaga boot aman]
// - TFT SPI   : SC/SCK=D5 (GPIO14), DI/MOSI=D7 (GPIO13), CS=D3 (GPIO0),
//               RS/DC=D4 (GPIO2), RST=D0 (GPIO16), VCC & BLK=3V3
constexpr uint8_t DHT_PIN = 4, GREEN_PIN = 5, RED_PIN = 15;
constexpr uint8_t TFT_CS_PIN = 0, TFT_DC_PIN = 2, TFT_RST_PIN = 16;
constexpr uint32_t CONDITION_MAGIC = 0x4B374331;
constexpr unsigned long TFT_REFRESH_MS = 1000UL;

// Palet RGB565 untuk layar 128x128
constexpr uint16_t COL_BG      = 0x08C4; // Biru tua gelap (#071923)
constexpr uint16_t COL_CARD    = 0x1146; // Kartu gelap (#102B34)
constexpr uint16_t COL_BORDER  = 0x2A29; // Garis pembatas halus
constexpr uint16_t COL_TEXT    = 0xEF7D; // Putih lembut
constexpr uint16_t COL_MUTED   = 0x8D76; // Teks sekunder
constexpr uint16_t COL_OK      = 0x1C89; // Hijau status normal
constexpr uint16_t COL_ALERT   = 0xC147; // Merah status gas meningkat
constexpr uint16_t COL_WARN    = 0xB3A0; // Kuning/amber persiapan
constexpr uint16_t COL_INFO    = 0x0BD1; // Toska kalibrasi

DHT dht(DHT_PIN, DHT11);
Adafruit_ST7735 tft(TFT_CS_PIN, TFT_DC_PIN, TFT_RST_PIN);
SensorLogic logic;

float temperature = NAN, humidity = NAN, adc = NAN;
bool conditioned = false, dhtValid = false, mqValid = false, configured = false;
uint32_t bootAt, lastAdc = 0, lastDht = 0, lastReconnect = 0, lastSend = 0, lastTft = 0;
uint32_t adcSum = 0, adcCount = 0, lastConditionCommand = 0, lastBaselineCommand = 0;
bool conditionCommandSeen = false, baselineCommandSeen = false;
const char* notice = "Konfirmasi conditioning awal >48 jam lewat tombol V5.";

// Snapshot tampilan TFT agar hanya menggambar ulang saat ada perubahan data.
char prevState[20] = "", prevTemp[12] = "", prevHum[12] = "", prevGas[24] = "", prevRatio[24] = "", prevHint[24] = "";
bool prevOnline = false, tftInitialized = false;

bool warmed() { return uint32_t(millis() - bootAt) >= WARMUP_MS; }
bool sensorsValid() { return dhtValid && mqValid; }

const char* state() {
  if (!conditioned) return "conditioning";
  if (!warmed()) return "warming";
  if (!sensorsValid()) return "sensor_error";
  if (logic.collecting) return "calibrating";
  if (logic.baseline < 3) return "baseline_required";
  return logic.elevated ? "elevated" : "normal";
}

uint32_t warmupRemaining() {
  uint32_t elapsed = uint32_t(millis() - bootAt);
  return elapsed >= WARMUP_MS ? 0 : (WARMUP_MS - elapsed + 999) / 1000;
}

uint32_t baselineRemaining(uint32_t now) {
  uint32_t elapsed = uint32_t(now - logic.started);
  return elapsed >= BASELINE_MS ? 0 : (BASELINE_MS - elapsed + 999) / 1000;
}

uint16_t stateColor(const char* st) {
  if (strcmp(st, "normal") == 0) return COL_OK;
  if (strcmp(st, "elevated") == 0) return COL_ALERT;
  if (strcmp(st, "calibrating") == 0) return COL_INFO;
  if (strcmp(st, "sensor_error") == 0) return COL_ALERT;
  return COL_WARN;
}

void formatTftStateText(const char* st, uint32_t now, char* out, size_t n) {
  if (strcmp(st, "conditioning") == 0) snprintf(out, n, "CONDITIONING");
  else if (strcmp(st, "warming") == 0) snprintf(out, n, "PEMANASAN %lus", (unsigned long)warmupRemaining());
  else if (strcmp(st, "sensor_error") == 0) snprintf(out, n, "SENSOR ERROR");
  else if (strcmp(st, "calibrating") == 0) snprintf(out, n, "BASELINE %lus", (unsigned long)baselineRemaining(now));
  else if (strcmp(st, "baseline_required") == 0) snprintf(out, n, "PERLU BASELINE");
  else if (strcmp(st, "elevated") == 0) snprintf(out, n, "GAS MENINGKAT");
  else snprintf(out, n, "NORMAL");
}

void formatTftHintText(const char* st, char* out, size_t n) {
  if (strcmp(st, "conditioning") == 0) snprintf(out, n, "Konfirmasi V5 >48j");
  else if (strcmp(st, "warming") == 0) snprintf(out, n, "Tunggu stabilisasi");
  else if (strcmp(st, "sensor_error") == 0) snprintf(out, n, "Cek kabel DHT / MQ");
  else if (strcmp(st, "calibrating") == 0) snprintf(out, n, "Jaga udara stabil");
  else if (strcmp(st, "baseline_required") == 0) snprintf(out, n, "Tekan tombol V6");
  else if (strcmp(st, "elevated") == 0) snprintf(out, n, "Buka ventilasi!");
  else snprintf(out, n, "Udara dekat baseline");
}

void drawTftStaticFrame() {
  tft.fillScreen(COL_BG);
  tft.fillRoundRect(3, 41, 60, 38, 4, COL_CARD);
  tft.drawRoundRect(3, 41, 60, 38, 4, COL_BORDER);
  tft.fillRoundRect(65, 41, 60, 38, 4, COL_CARD);
  tft.drawRoundRect(65, 41, 60, 38, 4, COL_BORDER);
  tft.fillRoundRect(3, 82, 122, 30, 4, COL_CARD);
  tft.drawRoundRect(3, 82, 122, 30, 4, COL_BORDER);

  tft.setTextSize(1);
  tft.setTextColor(COL_MUTED);
  tft.setCursor(7, 45);
  tft.print("SUHU (C)");
  tft.setCursor(69, 45);
  tft.print("LEMBAP");
}

void updateTftDisplay(uint32_t now, bool force = false) {
  if (!tftInitialized) return;
  const char* st = state();
  bool online = configured && WiFi.status() == WL_CONNECTED && Blynk.connected();
  uint16_t accent = stateColor(st);

  char stText[20], tText[12], hText[12], gText[24], rText[24], hintText[24];
  formatTftStateText(st, now, stText, sizeof(stText));
  formatTftHintText(st, hintText, sizeof(hintText));

  if (dhtValid) {
    snprintf(tText, sizeof(tText), "%.1f", temperature);
    snprintf(hText, sizeof(hText), "%.0f%%", humidity);
  } else {
    snprintf(tText, sizeof(tText), "--.-");
    snprintf(hText, sizeof(hText), "--%%");
  }

  if (mqValid) snprintf(gText, sizeof(gText), "GAS ADC: %d", int(adc + 0.5f));
  else snprintf(gText, sizeof(gText), "GAS ADC: ---");

  if (mqValid && logic.baseline >= 3) {
    snprintf(rText, sizeof(rText), "RASIO:%.2fx BL:%d", adc / logic.baseline, int(logic.baseline + 0.5f));
  } else {
    snprintf(rText, sizeof(rText), "RASIO: --  BL: --");
  }

  if (force || strcmp(stText, prevState) != 0 || online != prevOnline) {
    tft.fillRect(0, 0, 128, 20, accent);
    tft.setTextSize(1);
    tft.setTextColor(COL_TEXT);
    tft.setCursor(4, 6);
    tft.print("UDARAKITA");
    tft.setCursor(86, 6);
    tft.print(online ? "BLYNK" : "LOKAL");

    tft.fillRoundRect(3, 22, 122, 16, 3, COL_CARD);
    tft.drawRoundRect(3, 22, 122, 16, 3, accent);
    tft.setTextColor(COL_TEXT);
    tft.setCursor(8, 26);
    tft.print(stText);
    snprintf(prevState, sizeof(prevState), "%s", stText);
    prevOnline = online;
  }

  if (force || strcmp(tText, prevTemp) != 0) {
    tft.fillRect(6, 56, 54, 20, COL_CARD);
    tft.setTextSize(2);
    tft.setTextColor(dhtValid ? COL_TEXT : COL_MUTED);
    tft.setCursor(7, 58);
    tft.print(tText);
    snprintf(prevTemp, sizeof(prevTemp), "%s", tText);
  }

  if (force || strcmp(hText, prevHum) != 0) {
    tft.fillRect(68, 56, 54, 20, COL_CARD);
    tft.setTextSize(2);
    tft.setTextColor(dhtValid ? COL_TEXT : COL_MUTED);
    tft.setCursor(69, 58);
    tft.print(hText);
    snprintf(prevHum, sizeof(prevHum), "%s", hText);
  }

  if (force || strcmp(gText, prevGas) != 0 || strcmp(rText, prevRatio) != 0) {
    tft.fillRect(6, 85, 116, 24, COL_CARD);
    tft.setTextSize(1);
    tft.setTextColor(mqValid ? COL_TEXT : COL_MUTED);
    tft.setCursor(7, 86);
    tft.print(gText);
    tft.setTextColor((mqValid && logic.baseline >= 3) ? COL_TEXT : COL_MUTED);
    tft.setCursor(7, 98);
    tft.print(rText);
    snprintf(prevGas, sizeof(prevGas), "%s", gText);
    snprintf(prevRatio, sizeof(prevRatio), "%s", rText);
  }

  if (force || strcmp(hintText, prevHint) != 0) {
    tft.fillRect(0, 114, 128, 14, COL_BG);
    tft.setTextSize(1);
    tft.setTextColor(COL_MUTED);
    tft.setCursor(4, 117);
    tft.print(hintText);
    snprintf(prevHint, sizeof(prevHint), "%s", hintText);
  }
}

void sendStatus() {
  if (!Blynk.connected()) return;
  // V4 is always published, even when invalid numeric readings are withheld.
  String status = String(state()) + " | " + notice;
  status += dhtValid ? " | DHT OK" : " | DHT INVALID";
  status += mqValid ? " | MQ OK" : " | MQ INVALID";
  if (!warmed()) status += " | warmup " + String(warmupRemaining()) + "s";
  if (logic.collecting) {
    status += " | baseline " + String(baselineRemaining(millis())) + "s";
  }
  Blynk.virtualWrite(V4, status);
}

void sendMeasurements() {
  if (!Blynk.connected()) return;
  if (dhtValid) { Blynk.virtualWrite(V0, temperature); Blynk.virtualWrite(V1, humidity); }
  if (mqValid) Blynk.virtualWrite(V2, adc);
  // -1 is an explicit sentinel for unavailable ratio/baseline, not a reading.
  Blynk.virtualWrite(V3, mqValid && logic.baseline >= 3 ? adc / logic.baseline : -1.0f);
  sendStatus();
  Blynk.virtualWrite(V7, logic.baseline >= 3 ? logic.baseline : -1.0f);
  Blynk.virtualWrite(V8, uint32_t(millis() - bootAt) / 1000);
}

BLYNK_CONNECTED() {
  // Never sync V5/V6: old cloud commands must not confirm conditioning or
  // restart a baseline after reconnect. Controls are momentary PUSH buttons.
  Blynk.virtualWrite(V5, 0); Blynk.virtualWrite(V6, 0);
  // Measurements are sent by the loop, outside this callback.
  lastSend = millis() - BLYNK_SEND_MS;
}

BLYNK_WRITE(V5) {
  if (param.asInt() != 1) return;
  Blynk.virtualWrite(V5, 0);
  uint32_t now = millis();
  if (conditionCommandSeen && uint32_t(now - lastConditionCommand) < 2000) return;
  conditionCommandSeen = true; lastConditionCommand = now;
  if (!conditioned) {
    EEPROM.put(0, CONDITION_MAGIC);
    if (!EEPROM.commit()) { notice = "Gagal menyimpan konfirmasi conditioning."; sendStatus(); return; }
    conditioned = true;
  }
  notice = "Conditioning dikonfirmasi pengguna. Tunggu pemanasan dan stabilisasi.";
  sendStatus();
  updateTftDisplay(now, true);
}

BLYNK_WRITE(V6) {
  if (param.asInt() != 1) return;
  Blynk.virtualWrite(V6, 0);
  uint32_t now = millis();
  if (baselineCommandSeen && uint32_t(now - lastBaselineCommand) < 2000) return;
  baselineCommandSeen = true; lastBaselineCommand = now;
  if (!conditioned || !warmed() || !sensorsValid() || logic.collecting) {
    notice = "Baseline ditolak: cek conditioning, pemanasan, sensor, atau proses aktif.";
  } else {
    logic.startBaseline(now);
    notice = "Mengambil baseline 60 detik. Jaga kondisi referensi stabil.";
  }
  sendStatus();
  updateTftDisplay(now, true);
}

void setup() {
  Serial.begin(115200);
  pinMode(GREEN_PIN, OUTPUT); pinMode(RED_PIN, OUTPUT);
  digitalWrite(GREEN_PIN, LOW); digitalWrite(RED_PIN, LOW);
  dht.begin();
  EEPROM.begin(16);
  uint32_t saved = 0; EEPROM.get(0, saved); conditioned = saved == CONDITION_MAGIC;
  bootAt = millis();

  // Inisialisasi LCD TFT 1,44" SPI (ST7735, 128x128).
  // Atur setRotation(0..3) bila orientasi layar di breadboard terbalik.
  tft.initR(INITR_144GREENTAB);
  tft.setRotation(0);
  tftInitialized = true;
  drawTftStaticFrame();
  updateTftDisplay(bootAt, true);

  configured = strlen(WIFI_SSID) > 0 && strlen(BLYNK_AUTH_TOKEN) > 0 &&
    strcmp(BLYNK_TEMPLATE_ID, "TMPL_GANTI_DARI_BLYNK") != 0;
  WiFi.persistent(false); WiFi.mode(WIFI_STA);
  if (configured) {
    WiFi.setAutoReconnect(true); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    // Avoid Blynk.begin's blocking Wi-Fi loop; sampling continues offline.
    Blynk.config(BLYNK_AUTH_TOKEN);
    // The SDK's TLS adapter waits for NTP; start it asynchronously and gate
    // connection attempts below so blocked NTP never freezes sensor sampling.
    configTime(0, 0, "pool.ntp.org", "time.nist.gov");
    lastReconnect = millis() - 30000UL;
    Serial.println("UdaraKita Blynk + TFT: menghubungkan Wi-Fi dan Blynk.Cloud.");
  } else {
    Serial.println("Isi Template ID, Auth Token, dan Wi-Fi pada Config.h lalu upload ulang.");
  }
}

void loop() {
  uint32_t now = millis();
  if (uint32_t(now - lastAdc) >= 50) {
    lastAdc = now; adcSum += analogRead(A0); ++adcCount;
    if (adcCount >= 20) {
      adc = float(adcSum) / adcCount; adcSum = adcCount = 0;
      mqValid = isfinite(adc) && adc >= 3 && adc < 1000;
      if (logic.collecting) {
        if (!sensorsValid()) {
          logic.collecting = false; logic.baseline = 0;
          notice = "Baseline dibatalkan: pembacaan sensor tidak valid.";
        } else {
          logic.sample(adc);
          if (uint32_t(now - logic.started) >= BASELINE_MS) {
            notice = logic.finishBaseline() ? "Baseline tersimpan untuk sesi ini." : "Baseline gagal: respons belum stabil; ulangi.";
          }
        }
      }
    }
  }
  if (uint32_t(now - lastDht) >= 2500) {
    lastDht = now; float t = dht.readTemperature(), h = dht.readHumidity();
    dhtValid = isfinite(t) && isfinite(h) && t >= 0 && t <= 50 && h >= 0 && h <= 100;
    if (dhtValid) { temperature = t; humidity = h; }
  }
  logic.update(now, conditioned && warmed() && sensorsValid(), adc, ALARM_ON_RATIO, ALARM_OFF_RATIO, ALARM_HOLD_MS);
  bool ready = conditioned && warmed() && sensorsValid() && logic.baseline >= 3 && !logic.collecting;
  digitalWrite(GREEN_PIN, ready && !logic.elevated ? HIGH : LOW);
  digitalWrite(RED_PIN, ready && logic.elevated ? HIGH : LOW);

  if (uint32_t(now - lastTft) >= TFT_REFRESH_MS) {
    lastTft = now;
    updateTftDisplay(now);
  }

  if (configured && WiFi.status() == WL_CONNECTED) {
    if (!Blynk.connected() && uint32_t(now - lastReconnect) >= 30000) {
      lastReconnect = now;
      if (time(nullptr) >= 100000) {
        if (Blynk.connect(1000)) Serial.println("Blynk connected.");
        else Serial.println("Blynk belum terhubung. Periksa internet, token dan template.");
      } else Serial.println("Menunggu sinkronisasi waktu NTP untuk TLS. Periksa akses internet/NTP.");
    }
    if (Blynk.connected()) {
      Blynk.run();
      // Refresh time: a connection attempt/TLS handshake may take time.
      now = millis();
      if (uint32_t(now - lastSend) >= BLYNK_SEND_MS) { lastSend = now; sendMeasurements(); }
    }
  }
  yield();
}
