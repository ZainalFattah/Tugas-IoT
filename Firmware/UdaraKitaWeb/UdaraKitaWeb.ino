#include "Config.h"
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecureBearSSL.h>
#include <DHT.h>
#include <EEPROM.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include <stdio.h>
#include <string.h>
#include "SensorLogic.h"

// Rencana 2: Firmware UdaraKita untuk Web Dashboard 3D + Firebase Realtime Database (REST HTTPS)
// Pinout IDENTIK dengan Rencana 1 (Blynk) agar tidak perlu mengubah kabel breadboard:
// - DHT11 DATA: D2 (GPIO4)
// - LED hijau : D1 (GPIO5)
// - LED merah : D8 (GPIO15)
// - MQ-135 AO : A0 (melalui pembagi 47 kOhm / 10 kOhm)
// - TFT 1,44" : SC/SCK=D5 (14), DI/MOSI=D7 (13), CS=D3 (0), RS/DC=D4 (2), RST=D0 (16), VCC & BLK=3V3
constexpr uint8_t DHT_PIN = 4, GREEN_PIN = 5, RED_PIN = 15;
constexpr uint8_t TFT_CS_PIN = 0, TFT_DC_PIN = 2, TFT_RST_PIN = 16;
constexpr uint32_t CONDITION_MAGIC = 0x4B374331;
constexpr unsigned long TFT_REFRESH_MS = 1000UL;

// Palet RGB565 calm untuk layar 128x128
constexpr uint16_t COL_BG      = 0x10E4; // Deep slate calm
constexpr uint16_t COL_CARD    = 0x1967; // Slate card
constexpr uint16_t COL_BORDER  = 0x326A; // Soft border
constexpr uint16_t COL_TEXT    = 0xEF7D; // Warm ivory
constexpr uint16_t COL_MUTED   = 0x9DB6; // Muted sage-gray
constexpr uint16_t COL_OK      = 0x5D6F; // Calm sage
constexpr uint16_t COL_ALERT   = 0xCBEA; // Soft terracotta
constexpr uint16_t COL_WARN    = 0xCD8E; // Warm sand
constexpr uint16_t COL_INFO    = 0x6D57; // Mist teal

DHT dht(DHT_PIN, DHT11);
Adafruit_ST7735 tft(TFT_CS_PIN, TFT_DC_PIN, TFT_RST_PIN);
SensorLogic logic;

float temperature = NAN, humidity = NAN, adc = NAN;
bool conditioned = false, dhtValid = false, mqValid = false, configured = false, cloudOk = false;
uint32_t bootAt = 0, lastAdc = 0, lastDht = 0, lastSend = 0, lastHistory = 0, lastTft = 0;
uint32_t adcSum = 0, adcCount = 0;
const char* notice = "Konfirmasi conditioning awal >48 jam lewat dashboard web.";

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
  if (strcmp(st, "elevated") == 0 || strcmp(st, "sensor_error") == 0) return COL_ALERT;
  if (strcmp(st, "calibrating") == 0) return COL_INFO;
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
  if (strcmp(st, "conditioning") == 0) snprintf(out, n, "Konfirmasi di Web");
  else if (strcmp(st, "warming") == 0) snprintf(out, n, "Tunggu stabilisasi");
  else if (strcmp(st, "sensor_error") == 0) snprintf(out, n, "Cek kabel DHT / MQ");
  else if (strcmp(st, "calibrating") == 0) snprintf(out, n, "Jaga udara stabil");
  else if (strcmp(st, "baseline_required") == 0) snprintf(out, n, "Klik Baseline Web");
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
  bool online = configured && WiFi.status() == WL_CONNECTED && cloudOk;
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
    tft.print(online ? "CLOUD" : "LOKAL");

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

String buildEndpoint(const char* leaf) {
  String url = String(FIREBASE_DB_URL) + "/" + String(DEVICE_PATH) + "/" + String(leaf) + ".json";
  if (strlen(FIREBASE_AUTH) > 0) {
    url += "?auth=" + String(FIREBASE_AUTH);
  }
  return url;
}

String buildTelemetryJson(uint32_t now) {
  char buf[340];
  float ratio = (mqValid && logic.baseline >= 3) ? (adc / logic.baseline) : -1.0f;
  float bl = (logic.baseline >= 3) ? logic.baseline : -1.0f;
  snprintf(
    buf, sizeof(buf),
    "{\"device\":\"k7-%06x\",\"state\":\"%s\",\"notice\":\"%s\","
    "\"temperature\":%.1f,\"humidity\":%.1f,\"adc\":%.1f,"
    "\"baseline\":%.1f,\"ratio\":%.3f,\"dht_valid\":%s,\"mq_valid\":%s,"
    "\"conditioned\":%s,\"uptime\":%lu}",
    ESP.getChipId(), state(), notice,
    dhtValid ? temperature : -1.0f,
    dhtValid ? humidity : -1.0f,
    mqValid ? adc : -1.0f,
    bl, ratio,
    dhtValid ? "true" : "false",
    mqValid ? "true" : "false",
    conditioned ? "true" : "false",
    (unsigned long)(uint32_t(now - bootAt) / 1000)
  );
  return String(buf);
}

bool sendFirebaseRequest(const char* method, const char* leaf, const String& body, String* responseOut = nullptr) {
  BearSSL::WiFiClientSecure client;
  // Prototipe pembelajaran: lewati verifikasi sertifikat CA agar tidak gagal saat root CA berubah.
  // Untuk produksi, pasang sertifikat root Google Trust Services (setTrustAnchors).
  client.setInsecure();
  client.setBufferSizes(1024, 512);

  HTTPClient http;
  http.setTimeout(3500);
  if (!http.begin(client, buildEndpoint(leaf))) return false;
  http.addHeader("Content-Type", "application/json");

  int code = -1;
  if (strcmp(method, "PUT") == 0) code = http.PUT(body);
  else if (strcmp(method, "POST") == 0) code = http.POST(body);
  else if (strcmp(method, "PATCH") == 0) code = http.PATCH(body);
  else if (strcmp(method, "GET") == 0) code = http.GET();

  if (code > 0 && responseOut) *responseOut = http.getString();
  http.end();
  return code >= 200 && code < 300;
}

void pollRemoteCommands(uint32_t now) {
  String res;
  if (!sendFirebaseRequest("GET", "commands", "", &res)) return;
  bool clearCond = false, clearBase = false;

  if (res.indexOf("\"confirmConditioning\":true") >= 0) {
    clearCond = true;
    if (!conditioned) {
      EEPROM.put(0, CONDITION_MAGIC);
      if (EEPROM.commit()) {
        conditioned = true;
        notice = "Conditioning dikonfirmasi lewat web dashboard.";
      }
    }
  }

  if (res.indexOf("\"startBaseline\":true") >= 0) {
    clearBase = true;
    if (!conditioned || !warmed() || !sensorsValid() || logic.collecting) {
      notice = "Baseline ditolak: cek conditioning, pemanasan, atau sensor.";
    } else {
      logic.startBaseline(now);
      notice = "Mengambil baseline 60 detik. Jaga kondisi referensi stabil.";
    }
  }

  if (clearCond || clearBase) {
    String patch = "{";
    if (clearCond) patch += "\"confirmConditioning\":false";
    if (clearCond && clearBase) patch += ",";
    if (clearBase) patch += "\"startBaseline\":false";
    patch += "}";
    sendFirebaseRequest("PATCH", "commands", patch);
    updateTftDisplay(now, true);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(GREEN_PIN, OUTPUT); pinMode(RED_PIN, OUTPUT);
  digitalWrite(GREEN_PIN, LOW); digitalWrite(RED_PIN, LOW);
  dht.begin();
  EEPROM.begin(16);
  uint32_t saved = 0; EEPROM.get(0, saved); conditioned = saved == CONDITION_MAGIC;
  bootAt = millis();

  tft.initR(INITR_144GREENTAB);
  tft.setRotation(0);
  tftInitialized = true;
  drawTftStaticFrame();
  updateTftDisplay(bootAt, true);

  configured = strlen(WIFI_SSID) > 0 && strlen(FIREBASE_DB_URL) > 0;
  WiFi.persistent(false); WiFi.mode(WIFI_STA);
  if (configured) {
    WiFi.setAutoReconnect(true); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    Serial.println("UdaraKita Web 3D + TFT: menghubungkan Wi-Fi dan Firebase RTDB.");
  } else {
    Serial.println("Isi WIFI_SSID dan FIREBASE_DB_URL pada Config.h lalu upload ulang.");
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
    if (uint32_t(now - lastSend) >= CLOUD_SEND_MS) {
      lastSend = now;
      String payload = buildTelemetryJson(now);
      cloudOk = sendFirebaseRequest("PUT", "latest", payload);
      if (cloudOk) {
        pollRemoteCommands(millis());
      }
    }
    if (cloudOk && sensorsValid() && uint32_t(now - lastHistory) >= HISTORY_PUSH_MS) {
      lastHistory = now;
      sendFirebaseRequest("POST", "history", buildTelemetryJson(now));
    }
  } else {
    cloudOk = false;
  }

  yield();
}
