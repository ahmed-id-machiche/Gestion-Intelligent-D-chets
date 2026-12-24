import json
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import app

FRAME = "BIN_ID=1;DIST=32;FILL=75;GAS=205;ODOR=0;"


class TelemetryTest(unittest.TestCase):
    def test_wifi_without_echo(self):
        frame = "BIN_ID=1;DIST=0;FILL=0;GAS=510;ODOR=1;"
        for state in ("no_data", "unparsed", "no_fix"):
            row = app.parse(frame + f"GPS_STATE={state};GPS=0;", {"source":"wifi"})
            self.assertIsNone(row["FILL"])
            self.assertEqual((row["gps_state"], row["GAS"], row["ODOR"]), (state, 510, 1))
        row = app.parse(frame + "GPS_STATE=fix;GPS=1;LAT=34;LON=-7;", {"source":"wifi"})
        self.assertIsNone(row["FILL"])
        self.assertEqual((row["gps"], row["lat"], row["lon"]), (1, 34, -7))

    def test_wifi_only(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(
            app, "DATABASE", Path(tmp) / "test.db"
        ), app.ThreadingHTTPServer(("127.0.0.1", 0), app.Handler) as server:
            with closing(sqlite3.connect(app.DATABASE)) as db:
                db.execute("CREATE TABLE readings(id INTEGER PRIMARY KEY, payload TEXT)")
                threading.Thread(target=server.serve_forever, daemon=True).start()
                url = f"http://127.0.0.1:{server.server_port}/api/"
                try:
                    for source in ('serial', 'demo'):
                        body = json.dumps(dict(source=source, frame=FRAME)).encode()
                        with self.assertRaises(HTTPError) as error:
                            urlopen(Request(url + "telemetry", body, {"Content-Type":"application/json"}))
                        self.assertEqual(error.exception.code, 400)
                    for frame, extra in [
                        (FRAME + "LAT=33;LON=-8;GPS=0;", {}),
                        (FRAME + "GPS=1;LAT=bad;", {}),
                        (FRAME.replace("205", "512"), dict(gps=1, lat=34, lon=-7)),
                        (FRAME.replace("205", "1023") + "LAT=35;LON=-6;GPS=1;", {}),
                    ]:
                        body = json.dumps(dict(source="wifi", frame=frame, **extra)).encode()
                        request = Request(url + "telemetry", body, {"Content-Type": "application/json"})
                        with urlopen(request) as response:
                            self.assertEqual(response.status, 201)
                    with urlopen(url + "readings") as response:
                        rows = json.load(response)
                finally:
                    server.shutdown()
                stored = db.execute("SELECT payload FROM readings ORDER BY id DESC")
                self.assertEqual(rows, [json.loads(payload) for payload, in stored])
                self.assertEqual([(r["gps"], r["lat"], r["lon"], r["gas_pct"]) for r in rows], [
                    (1, 35, -6, 100), (1, 34, -7, 50), (0, None, None, 20),
                    (0, None, None, 20),
                ])
                self.assertTrue(all(r["DIST"] == 32 and r["FILL"] == 75 for r in rows))
