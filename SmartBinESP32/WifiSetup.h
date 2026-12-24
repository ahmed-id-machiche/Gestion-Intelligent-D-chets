#pragma once
#include <Preferences.h>
#include <WebServer.h>
#include "setup_key.h"

namespace WifiSetup {
static_assert(sizeof(SETUP_KEY) >= 13 && sizeof(SETUP_KEY) <= 64, "Use 12-63 characters for setup");
constexpr int BUTTON = 0; // BOOT on the ESP32 Dev Module
struct Profile {
  char name[33];
  char pass[64];
  char host[16];
};
constexpr char HOME_HOST[] = "192.168.1.167";
Profile saved{}, candidate{};
Preferences store;
WebServer server(IPAddress(192,168,4,1), 80);
String endpoint, options, notice, token;
enum State { SAVED, HOME, ONLINE, PORTAL, TESTING };
State state;
uint32_t since, pressed;
bool ready;

bool online() { return state == ONLINE && WiFi.status() == WL_CONNECTED; }

void connectTo(State target) {
  WiFi.disconnect();
  state = target;
  if (target == HOME) {
    WiFi.begin(ssid, password);
  } else {
    const Profile &p = target == TESTING ? candidate : saved;
    WiFi.begin(p.name, p.pass);
  }
  since = millis();
}

void reconnect() {
  connectTo(saved.name[0] ? SAVED : HOME);
}

void scan() {
  options = "";
  int count = WiFi.scanNetworks(false, false, false, 120);
  for (int i = 0; i < count && i < 32; ++i) {
    String name = WiFi.SSID(i);
    name.replace("&", "&amp;");
    name.replace("<", "&lt;");
    name.replace(">", "&gt;");
    name.replace("\"", "&quot;");
    if (name.length()) options += "<option value=\"" + name + "\">" + name + "</option>";
  }
  WiFi.scanDelete();
}

void page() {
  server.sendHeader("Cache-Control", "no-store");
  if (state == TESTING) {
    server.send(200, "text/html", "<meta http-equiv=refresh content=4>Connecting... Keep this page open.");
    return;
  }
  String html = R"HTML(<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SmartBin Wi-Fi</title><style>
body{font:16px/1.5 system-ui;background:#eff5f1;color:#103429;margin:0;padding:16px}
main{max-width:390px;margin:3vh auto;background:white;border-radius:18px;padding:24px}
h1{font-size:25px;margin:0}label{display:block;margin-top:16px;font-weight:600}
input,button,select{box-sizing:border-box;width:100%;font:inherit;padding:11px;border:1px solid #9ab7ab;border-radius:8px}
button{background:#155744;color:white;margin:20px 0 10px}a{color:#155744}
</style><main><h1>SmartBin Wi-Fi</h1><p>)HTML";
  html += notice;
  html += R"HTML(</p><form method="post" action="/save">
<input type="hidden" name="token" value=")HTML";
  html += token;
  html += R"HTML("><label for="net">2.4 GHz network</label>
<select id="net" name="net"><option value="">Other network</option>)HTML";
  html += options;
  html += R"HTML(</select><a href="/scan">Scan again</a>
<label for="other">Network name if you chose Other</label>
<input id="other" name="other" maxlength="32" autocapitalize="none" autocomplete="off">
<label for="pass">Wi-Fi password</label>
<input id="pass" type="password" name="pass" minlength="8" maxlength="63" required autocomplete="new-password">
<label for="ip">Laptop IPv4 address</label>
<input id="ip" name="ip" maxlength="15" required placeholder="192.168.1.167" value=")HTML";
  html += saved.name[0] ? saved.host : HOME_HOST;
  html += R"HTML("><small>Use the Wi-Fi IPv4 address from ipconfig on the laptop connected to this network.</small>
<button>Connect and save</button></form><small>Setup closes after a successful connection. On failure, reconnect to SmartBin-Setup and try again.</small></main></html>)HTML";
  server.send(200, "text/html; charset=utf-8", html);
}

void submit() {
  if (state != PORTAL || server.arg("token") != token) {
    server.send(403, "text/plain", "Reopen the setup page.");
    return;
  }
  String name = server.arg("net"), pass = server.arg("pass"), host = server.arg("ip");
  if (!name.length()) name = server.arg("other");
  IPAddress ip;
  if (!name.length() || name.length() > 32 || pass.length() < 8 || pass.length() > 63 ||
      !ip.fromString(host) || ip.toString() != host || host.length() > 15 ||
      !(ip[0] == 10 || (ip[0] == 172 && ip[1] >= 16 && ip[1] <= 31) ||
        (ip[0] == 192 && ip[1] == 168))) {
    server.send(400, "text/plain", "Check the network name, password and private laptop IPv4 address. Go back to retry.");
    return;
  }
  candidate = {};
  name.toCharArray(candidate.name, sizeof(candidate.name));
  pass.toCharArray(candidate.pass, sizeof(candidate.pass));
  host.toCharArray(candidate.host, sizeof(candidate.host));
  server.send(200, "text/html", "<meta name=viewport content='width=device-width,initial-scale=1'><p>Testing Wi-Fi. If SmartBin-Setup disappears, reconnect to your usual network and check the dashboard. Otherwise <a href='/'>check status</a> in 20 seconds.</p>");
  connectTo(TESTING);
}

void openPortal() {
  WiFi.disconnect();
  scan();
  if (!WiFi.softAP("SmartBin-Setup", SETUP_KEY)) {
    Serial.println("Setup AP failed");
    reconnect();
    return;
  }
  token = String(esp_random(), HEX) + String(esp_random(), HEX);
  notice = "Connect the bin and laptop to the same network.";
  server.begin();
  Serial.println("SmartBin-Setup http://192.168.4.1/");
  state = PORTAL;
  since = millis();
}

void closePortal() {
  server.stop();
  WiFi.softAPdisconnect(true);
  options = "";
}

void begin() {
  pinMode(BUTTON, INPUT_PULLUP);
  ready = store.begin("smartbin", false);
  if (ready && store.getBytesLength("network") == sizeof(saved))
    store.getBytes("network", &saved, sizeof(saved));
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);
  server.on("/", HTTP_GET, page);
  server.on("/scan", HTTP_GET, [] { if (state == PORTAL) scan(); page(); });
  server.on("/save", HTTP_POST, submit);
  reconnect();
}

void tick() {
  if (state == PORTAL || state == TESTING) server.handleClient();
  uint32_t now = millis();
  if (state != PORTAL && state != TESTING && digitalRead(BUTTON) == LOW) {
    if (!pressed) pressed = now;
    if (now - pressed >= 3000) {
      pressed = 0;
      openPortal();
      return;
    }
  } else pressed = 0;

  if (state == PORTAL) {
    if (WiFi.softAPgetStationNum()) since = now;
    if (now - since >= 120000) {
      closePortal();
      reconnect();
    }
    return;
  }
  if (state == ONLINE) {
    if (!online()) reconnect();
    return;
  }
  if (WiFi.status() == WL_CONNECTED) {
    if (state == TESTING) {
      if (!ready || store.putBytes("network", &candidate, sizeof(candidate)) != sizeof(candidate)) {
        WiFi.disconnect();
        notice = "Storage failed. Previous settings retained.";
        state = PORTAL;
        since = now;
        return;
      }
      saved = candidate;
      closePortal();
    }
    endpoint = String("http://") + (state == HOME ? HOME_HOST : saved.host) + ":8014/api/telemetry";
    state = ONLINE;
    Serial.println("Wi-Fi connected");
  } else if (now - since >= 18000) {
    if (state == SAVED) connectTo(HOME);
    else if (state == HOME) openPortal();
    else {
      WiFi.disconnect();
      notice = "Connection failed. Check the name and password. Previous settings retained.";
      state = PORTAL;
      since = now;
    }
  }
}
}
