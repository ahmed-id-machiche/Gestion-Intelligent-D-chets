import argparse
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / "readings.db"
LIMITS = {"BIN_ID": (1, 65535), "DIST": (0, 65535), "FILL": (0, 100),
          "GAS": (0, 1023), "ODOR": (0, 1)}

def parse(frame):
    fields = {}
    for field in frame.strip().rstrip(";").split(";"):
        key, value = (part.strip() for part in field.split("=", 1))
        if key in fields:
            raise ValueError("Duplicate field: " + key)
        fields[key] = value
    reading = {}
    for key, (low, high) in LIMITS.items():
        value = int(fields[key])
        if not low <= value <= high:
            raise ValueError("Out of range: " + key)
        reading[key] = value
    gps = fields.get("GPS")
    if gps not in (None, "0", "1"):
        raise ValueError("GPS must be 0 or 1")
    if gps == "1":
        lat, lon = float(fields["LAT"]), float(fields["LON"])
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError("Invalid coordinates")
        reading.update(LAT=lat, LON=lon)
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
        if self.path == "/":
            self.respond(200, (ROOT / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif self.path == "/api/readings":
            with closing(sqlite3.connect(DATABASE)) as db:
                rows = db.execute("SELECT payload FROM readings ORDER BY id DESC LIMIT 100").fetchall()
            self.respond(200, [json.loads(row[0]) for row in rows])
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
            if not isinstance(body, dict) or body.get("source") not in ("demo", "serial"):
                raise ValueError("Expected source demo or serial")
            if not isinstance(body.get("frame"), str):
                raise ValueError("Expected a serial frame string")
            reading = parse(body["frame"])
        except (KeyError, ValueError) as error:
            self.respond(400, {"error": str(error)})
            return
        reading.update(source=body["source"], received_at=datetime.now(timezone.utc).isoformat())
        with closing(sqlite3.connect(DATABASE)) as db, db:
            db.execute("INSERT INTO readings (payload) VALUES (?)", (json.dumps(reading),))
        self.respond(201, reading)

if __name__ == "__main__":
    arguments = argparse.ArgumentParser()
    arguments.add_argument("--port", default=8000, type=int)
    options = arguments.parse_args()
    with closing(sqlite3.connect(DATABASE)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)")
    with ThreadingHTTPServer(("127.0.0.1", options.port), Handler) as server:
        print(f"Dashboard: http://127.0.0.1:{options.port}", flush=True)
        server.serve_forever()
