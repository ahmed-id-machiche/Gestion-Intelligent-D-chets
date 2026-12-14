import argparse
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("port", help="COM port on the PC, or DEMO")
    parser.add_argument("--baud", default=9600, type=int)
    parser.add_argument("--url", default="http://127.0.0.1:8000/api/telemetry")
    args = parser.parse_args()
    if args.port == "DEMO":
        publish(args.url, "BIN_ID=1;DIST=21;FILL=87;GAS=890;ODOR=1;", "demo")
        return
    import serial
    with serial.Serial(args.port, args.baud, timeout=1) as connection:
        buffer = bytearray()
        discarding = False
        while True:
            chunk = connection.read_until(b"\n", 512)
            if not discarding:
                buffer.extend(chunk)
                if len(buffer) > 512:
                    buffer.clear()
                    discarding = True
            if not chunk.endswith(b"\n"):
                continue
            if buffer and not discarding:
                try:
                    frame = buffer.decode("ascii").strip()
                    if frame:
                        publish(args.url, frame, "serial")
                except UnicodeDecodeError:
                    print("Skipped non-ASCII frame", flush=True)
            buffer.clear()
            discarding = False

def publish(url, frame, source):
    data = json.dumps({"frame": frame, "source": source}).encode()
    request = Request(url, data=data, headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=5) as response:
            print(response.read().decode(), flush=True)
    except HTTPError as error:
        print(error.code, error.read().decode(), flush=True)
    except (URLError, TimeoutError) as error:
        print(f"Reading could not be sent: {error}", flush=True)

if __name__ == "__main__":
    main()
