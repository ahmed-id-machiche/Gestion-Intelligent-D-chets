# Smart Waste Monitor

## Run the dashboard on Windows

Extract the ZIP and open its smart-bin folder in PowerShell. Run `py app.py` and
open http://127.0.0.1:8000. Click **Send demo reading**. The server saves readings
in a local SQLite database (`readings.db`). Keep the server terminal open.

## Connect Proteus

1. Confirm that the Virtual Terminal shows a complete frame per line. The bridge
   accepts LF or CRLF. A sample from the project is
   `BIN_ID=1;DIST=21;FILL=87;GAS=890;ODOR=1;`.
2. Configure a virtual COM pair and select one end in COMPIM. Match the baud rate
   to the actual telemetry routine. The documented starting value is 9600.
3. In a second PowerShell window, run `py -m pip install pyserial` then
   `py bridge.py COM7 --baud 9600`, replacing COM7 with the other end of your pair.
4. Check the bridge terminal for accepted readings, then select **Bin 1 · serial**
   in the dashboard. The label **serial** can refer to Proteus or the physical bin.

Optional coordinates are displayed when a frame includes GPS=1 plus LAT and LON
in decimal degrees. The dashboard uses the firmware's ODOR flag and flags fill
levels at 80% or above. GAS is the raw ADC count. The device can continue sending
its existing five fields. The dashboard shows up to 20 recent readings per
selection from the last 100 received.

## Prepare the physical maquette

- Share the Proteus project and MikroC source to confirm the actual pin map,
  serial implementation and threshold logic. The PDF mentions both MQ-2 and
  MQ136. Check which physical gas module the project should use.
- Inventory the PIC16F887 and its programmer, ultrasonic module, gas module,
  16×2 LCD, GPS if required, LEDs, buzzer, and bench wiring and power hardware.
  Confirm voltage levels and power requirements from the exact part numbers
  before selecting adapters and driver components.
- Start on a breadboard. Verify power and programming, then test the LCD,
  ultrasonic readings, gas ADC and local alerts. Test GPS and telemetry after
  those checks. The COM connection used by Proteus is simulated. For the
  physical bench demo a compatible USB-to-TTL serial link is a candidate.
  A standalone wireless demo needs a network gateway and matching interfaces.
- Build the model around the tested circuit. Mount the ultrasonic sensor at the
  top facing down, route wiring away from the fill area, and place the electronics
  where they can be accessed. Measure empty and full reference distances in the
  actual container, then test both endpoints and an intermediate fill level.

This server is for a single-PC demo and binds to localhost. Serial input from
Proteus and hardware requires verification on the Windows machine.
