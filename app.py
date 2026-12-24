import argparse
import json
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from telemetry import frame_fields, gps_fields

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "web" / "dist"
PAGES = {"/", "/bins", "/map", "/routes", "/notifications", "/reports"}
DATABASE = ROOT / "readings.db"
LIMITS = {"BIN_ID": (1, 65535), "DIST": (0, 65535), "FILL": (0, 100),
          "GAS": (0, 1023), "ODOR": (0, 1)}

def adc_to_percent(raw_adc: int) -> int:
    clamped = max(0, min(1023, int(raw_adc)))
    return round((clamped / 1023) * 100)

def parse(frame, body=None):
    fields = frame_fields(frame)
    reading = {}
    for key, (low, high) in LIMITS.items():
        value = int(fields[key])
        if not low <= value <= high:
            raise ValueError("Out of range: " + key)
        reading[key] = value
    reading["gas_pct"] = adc_to_percent(reading["GAS"])
    if "GPS" not in fields and body is not None:
        fields.update(GPS=body.get("gps"), LAT=body.get("lat"), LON=body.get("lon"))
    reading.update(gps_fields(fields))
    if fields.get("GPS_STATE") in ("no_data", "unparsed", "no_fix") and not reading["gps"]:
        reading["gps_state"] = fields["GPS_STATE"]
    if reading["DIST"] == 0 and body and body.get("source") == "wifi":
        reading["FILL"] = None
    if reading["gps"]:
        reading.update(LAT=reading["lat"], LON=reading["lon"])
    return reading

class Handler(BaseHTTPRequestHandler):
    def respond(self, status, data, content_type="application/json"):
        body = json.dumps(data).encode() if content_type == "application/json" else data
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/classic":
            self.send_response(302)
            self.send_header("Location", "/")
            self.end_headers()
        elif path in PAGES:
            if not (DIST / "index.html").is_file():
                return self.respond(503, {"error": "Build the dashboard with npm --prefix web run build"})
            self.respond(200, (DIST / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif re.fullmatch(r"/assets/[a-zA-Z0-9_.-]+\.(js|css|png|svg)", path):
            asset = DIST / path[1:]
            if not asset.is_file():
                return self.respond(404, {"error": "Missing asset"})
            types = {".js":"text/javascript", ".css":"text/css", ".png":"image/png", ".svg":"image/svg+xml"}
            self.respond(200, asset.read_bytes(), types[asset.suffix])
        elif path in ("/api/readings", "/api/dashboard"):
            with closing(sqlite3.connect(DATABASE)) as db:
                if path == "/api/dashboard":
                    # Keep quieter bins visible when one device sends frequently.
                    rows = db.execute("""
                        SELECT payload FROM (
                            SELECT id, payload, row_number() OVER (
                                PARTITION BY json_extract(payload, '$.source'), json_extract(payload, '$.BIN_ID')
                                ORDER BY id DESC
                            ) AS seq FROM readings WHERE json_extract(payload, '$.source') = 'wifi'
                        ) WHERE seq <= 50 ORDER BY id DESC
                    """).fetchall()
                else:
                    rows = db.execute("SELECT payload FROM readings WHERE json_extract(payload, '$.source') = 'wifi' ORDER BY id DESC LIMIT 100").fetchall()
            readings = [json.loads(row[0]) for row in rows]
            for reading in readings:
                if "gas_pct" not in reading:
                    reading["gas_pct"] = adc_to_percent(reading["GAS"])
                if "gps" not in reading:
                    reading.update(gps_fields({"GPS": 1, **reading}))
            self.respond(200, readings)
        else:
            self.respond(404, {"error": "Unknown endpoint"})

    def do_POST(self):
        if self.path != "/api/telemetry":
            self.respond(404, {"error": "Unknown endpoint"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 2048:
                raise ValueError("Expected a JSON body of up to 2048 bytes")
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict) or body.get("source") != "wifi":
                raise ValueError("Expected Wi-Fi telemetry")
            if not isinstance(body.get("frame"), str):
                raise ValueError("Expected a serial frame string")
            reading = parse(body["frame"], body)
        except (KeyError, ValueError) as error:
            self.respond(400, {"error": str(error)})
            return
        reading.update(source=body["source"], received_at=datetime.now(timezone.utc).isoformat())
        with closing(sqlite3.connect(DATABASE)) as db, db:
            db.execute("INSERT INTO readings (payload) VALUES (?)", (json.dumps(reading),))
        self.respond(201, reading)

if __name__ == "__main__":
    arguments = argparse.ArgumentParser()
    arguments.add_argument("--host", default="127.0.0.1", help="Listen address for the dashboard and telemetry")
    arguments.add_argument("--port", default=8014, type=int)
    options = arguments.parse_args()
    with closing(sqlite3.connect(DATABASE)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)")
    with ThreadingHTTPServer((options.host, options.port), Handler) as server:
        print(f"Dashboard: http://{options.host}:{options.port}", flush=True)
        server.serve_forever()
