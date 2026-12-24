#include <WiFi.h>
#include <HTTPClient.h>
#include <TinyGPS++.h>

#include "wifi_secrets.h"

#include "WifiSetup.h"

// Classic ESP32-WROOM DevKit. Reduce 5 V signals before ECHO and AO.
struct Bin {
  unsigned id;
  int trig, echo, led, mq2;
};

// One shared GPS. Connect TX to GPIO14 and leave GPS RX disconnected.
TinyGPSPlus gps;
constexpr int GPS_RX_PIN = 14;
// GPIO12 -> 330 ohm -> LED -> GND. Keep GPIO12 low at reset.
constexpr unsigned ACTIVE_BINS = 2;
Bin bins[] = {
  {1, 25, 26, 27, 34},
  {2, 32, 33, 12, 35}
};
static_assert(ACTIVE_BINS >= 1 && ACTIVE_BINS <= sizeof(bins)/sizeof(bins[0]));
constexpr int COLLECTION_PERCENT = 80;
constexpr int GPS_BAUD = 9600;
constexpr uint32_t GPS_MAX_AGE_MS = 5000;

constexpr int EMPTY_CM = 13; // Measured from the sensor face to the empty bin floor.
constexpr int FULL_CM = 2;   // Remaining gap at 100% fill.
constexpr int GAS_THRESHOLD = 400;  // Raw ADC example, not a safety limit
static_assert(FULL_CM >= 2 && FULL_CM < EMPTY_CM && EMPTY_CM <= 400,
              "Check bin reference distances");

void setup() {
  Serial.begin(115200);
  Serial2.setRxBufferSize(8192);
  Serial2.begin(GPS_BAUD, SERIAL_8N1, GPS_RX_PIN, -1);
  for (unsigned i = 0; i < ACTIVE_BINS; ++i) {
    auto &bin = bins[i];
    pinMode(bin.led, OUTPUT);
    digitalWrite(bin.led, LOW);
    pinMode(bin.trig, OUTPUT);
    digitalWrite(bin.trig, LOW);
    pinMode(bin.echo, INPUT);
  }
  analogReadResolution(10);
  WifiSetup::begin();
}

int distanceCm(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long us = pulseIn(echo, HIGH, 30000UL);
  if (us < 116 || us > 23200) return 0;
  return (us + 29) / 58;
}

int fillPercent(int cm) {
  // DIST=0 marks an unavailable reading. Keep numeric fields for older servers.
  if (!cm) return 0;
  const int span = EMPTY_CM - FULL_CM;
  return ((EMPTY_CM - constrain(cm, FULL_CM, EMPTY_CM)) * 100 + span / 2) / span;
}

const char *gpsStatus() {
  static uint32_t lastBytes = 0, lastSentences = 0, lastErrors = 0;
  const uint32_t bytes = gps.charsProcessed();
  const uint32_t sentences = gps.passedChecksum();
  const uint32_t errors = gps.failedChecksum();
  const bool fresh = gps.location.isValid() && gps.location.age() < GPS_MAX_AGE_MS;
  const char *state = fresh ? "fix" :
                      bytes == lastBytes ? "no_data" :
                      sentences == lastSentences ? "unparsed" : "no_fix";
  Serial.printf("GPS %s | bytes=%lu valid sentences=%lu checksum errors=%lu\n", state,
                (unsigned long)(bytes-lastBytes), (unsigned long)(sentences-lastSentences),
                (unsigned long)(errors-lastErrors));
  lastBytes = bytes;
  lastSentences = sentences;
  lastErrors = errors;
  return state;
}

void publish(unsigned index, int cm, int fill, int gas) {
  // Share one fix per sampling cycle and never report a stale position.
  static const char *state = "no_data";
  static uint32_t fixTime = 0;
  static char position[64] = "GPS=0;";
  if (index == 0) {
    state = gpsStatus();
    if (strcmp(state, "fix") == 0) {
      fixTime = millis() - gps.location.age();
      snprintf(position, sizeof(position), "GPS=1;LAT=%.6f;LON=%.6f;",
               gps.location.lat(), gps.location.lng());
    } else {
      strcpy(position, "GPS=0;");
    }
  } else if (strcmp(state, "fix") == 0 && millis() - fixTime >= GPS_MAX_AGE_MS) {
    state = "no_fix";
    strcpy(position, "GPS=0;");
  }
  char body[224];
  snprintf(body, sizeof(body),
           "{\"source\":\"wifi\",\"frame\":\"BIN_ID=%u;DIST=%d;FILL=%d;GAS=%d;ODOR=%d;GPS_STATE=%s;%s\"}",
           bins[index].id, cm, fill, gas, gas > GAS_THRESHOLD ? 1 : 0, state, position);
  if (!WifiSetup::online()) {
    Serial.println("Wi-Fi disconnected");
    return;
  }
  WiFiClient client;
  HTTPClient http;
  if (!http.begin(client, WifiSetup::endpoint)) {
    Serial.println("Check endpoint URL");
    return;
  }
  http.setTimeout(3000);
  http.setConnectTimeout(2000);
  http.addHeader("Content-Type", "application/json");
  int status = http.POST(String(body));
  Serial.printf("HTTP %d\n", status);
  http.end();
}

void loop() {
  static unsigned long lastSample = 0;
  static unsigned index = 0;
  while (Serial2.available()) gps.encode(Serial2.read());
  WifiSetup::tick();
  if (millis() - lastSample < 3000 / ACTIVE_BINS) {
    delay(5);
    return;
  }
  lastSample = millis();
  auto &bin = bins[index];
  Serial.printf("Bin %u ", bin.id);
  int gas = analogRead(bin.mq2);
  int cm = distanceCm(bin.trig, bin.echo);
  int fill = fillPercent(cm);
  if (cm) {
    digitalWrite(bin.led, fill >= COLLECTION_PERCENT ? HIGH : LOW);
  } else {
    Serial.println("Invalid echo, fill unavailable, LED unchanged");
  }
  publish(index, cm, fill, gas);
  index = (index + 1) % ACTIVE_BINS;
}
