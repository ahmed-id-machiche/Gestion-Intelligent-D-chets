def gps_fields(fields):
    """Return decimal coordinates only when the sender reports a valid fix."""
    if str(fields.get("GPS")) == "1":
        try:
            lat, lon = float(fields["LAT"]), float(fields["LON"])
            if -90 <= lat <= 90 and -180 <= lon <= 180:
                return {"gps": 1, "lat": lat, "lon": lon}
        except (KeyError, TypeError, ValueError, OverflowError):
            pass
    return {"gps": 0, "lat": None, "lon": None}


def frame_fields(frame):
    fields = {}
    for field in frame.strip().rstrip(";").split(";"):
        key, value = (part.strip() for part in field.split("=", 1))
        if key in fields:
            raise ValueError("Duplicate field: " + key)
        fields[key] = value
    return fields
