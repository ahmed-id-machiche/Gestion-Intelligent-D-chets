# Smart Waste Monitor

**Two bins, one ESP32, one shared GPS**

Each bin measures its own fill and gas levels and controls its own red LED. The ESP32 sends readings over Wi-Fi to the Python server, which stores them in SQLite and serves the React dashboard.

## Quick Start

1. **Find your laptop's Wi-Fi IPv4 address** (on the same 2.4 GHz network as the ESP32):
   ```powershell
   ipconfig
   ```
2. **Start the dashboard server** from the project root:
   ```powershell
   py app.py --host 0.0.0.0 --port 8014
   ```
3. **Open the dashboard**: [http://127.0.0.1:8014/](http://127.0.0.1:8014/)

### Updating ESP32 Wi-Fi / Server IP (without re-uploading)
1. While the sketch is running, hold **BOOT** for 3 seconds and release.
2. Connect to the **SmartBin-Setup** Wi-Fi network (password in `SmartBinESP32/setup_key.h`).
3. Open [http://192.168.4.1/](http://192.168.4.1/), select your Wi-Fi network, enter its password and your laptop's IPv4 address, then click **Connect and save**.

## How It Works

![Smart Waste Monitor Architecture](docs/architecture.jpg)

- The ESP32 alternates between Bin 1 and Bin 2 every 1.5s (~3s per bin) and checks the 80% fill threshold locally for the LEDs.
- React polls every 3s; a bin is marked offline after 60s without an update.

## Hardware Reference

Use `SmartBinESP32/SmartBinESP32.ino` with the Arduino ESP32 board package and `TinyGPSPlus` (1.0.3).

| ESP32-WROOM GPIO | Bin 1 | Bin 2 |
|---|---|---|
| HC-SR04 TRIG | 25 | 32 |
| HC-SR04 ECHO | 26 | 33 |
| MQ-2 AO | 34 | 35 |
| Red LED | 27 | 12 |
| Shared GPS TX | 14 | Same receiver |

- Use a 10 kΩ / 15 kΩ voltage divider on every 5 V signal (`ECHO` and `AO`) to drop it to 3.0 V before connecting to ESP32 GPIO.
- Wire each LED through a 330 Ω resistor; keep GPIO12 low during reset.
- Copy `SmartBinESP32/wifi_secrets.h.example` to `wifi_secrets.h` and `setup_key.h.example` to `setup_key.h` with your credentials.

## Troubleshooting

| Symptom | Check |
|---|---|
| `py` not found | Use `python` (Python 3.11+ required). |
| Bins offline | Verify the Wi-Fi IPv4 in the setup portal, ensure both devices are on the same network without client isolation, and allow Python through the firewall on port 8014. |
| Port 8014 in use | Stop the old process or check with `Get-NetTCPConnection -LocalPort 8014 -State Listen`. |
| No fill reading | Check `TRIG`/`ECHO` wiring and target alignment. |
| No GPS fix | Place the antenna with a clear view of the sky; check GPS TX to GPIO14 (9600 baud). |

## Build & Test

Frontend (Node.js 24):
```powershell
npm.cmd --prefix web ci
npm.cmd --prefix web run build
npm.cmd --prefix web run lint
node --test web/*.test.js
```

Backend:
```powershell
py -m unittest -v test_telemetry
```
