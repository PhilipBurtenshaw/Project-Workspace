"""Irish Sea live ship tracker: backend.

Subscribes to AISStream (one websocket, API key stays on the server),
keeps the latest report per vessel, and serves it to the web page.

Run:  AISSTREAM_API_KEY=your_key python server.py   ->  http://localhost:8080
"""
import asyncio
import json
import os
import time
from pathlib import Path

from aiohttp import ClientSession, WSMsgType, web

API_KEY = os.environ.get("AISSTREAM_API_KEY")
BBOX = [[[51.5, -7.5], [55.5, -2.5]]]   # [[lat, lon], [lat, lon]] corners
STALE_SECS = 15 * 60                     # hide vessels silent for 15 minutes
CLEANUP_INTERVAL = 5 * 60               # purge stale vessels from memory every 5 min
HOST = os.environ.get("HOST", "127.0.0.1")   # set HOST=0.0.0.0 to expose on the LAN
PORT = int(os.environ.get("PORT", "8080"))
# Read-only public AIS data, so cross-origin reads are allowed by default
# (lets the Ireland Atlas page call /api/vessels). Set CORS_ORIGIN to restrict.
CORS_ORIGIN = os.environ.get("CORS_ORIGIN", "*")
HERE = Path(__file__).parent

vessels: dict = {}   # MMSI -> latest known state


def valid_position(lat, lon) -> bool:
    """AIS uses lat 91 / lon 181 for 'not available'; reject those and any junk."""
    return (
        isinstance(lat, (int, float)) and isinstance(lon, (int, float))
        and not isinstance(lat, bool) and not isinstance(lon, bool)
        and -90 <= lat <= 90 and -180 <= lon <= 180
    )


def handle(msg: dict) -> None:
    """Merge one AIS message into the vessel table."""
    meta = msg.get("MetaData", {})
    mmsi = meta.get("MMSI")
    kind = msg.get("MessageType")
    if not mmsi or not kind:
        return
    body = msg.get("Message", {}).get(kind, {})
    if kind == "PositionReport" and not valid_position(body.get("Latitude"), body.get("Longitude")):
        return   # position not available: ignore rather than plot it at 91N 181E
    v = vessels.setdefault(mmsi, {"mmsi": mmsi})
    v["heard"] = time.time()   # any message keeps the entry alive (static data may precede a position)

    if kind == "PositionReport":
        hdg = body.get("TrueHeading")
        v.update(
            lat=body.get("Latitude"),
            lon=body.get("Longitude"),
            sog=body.get("Sog"),                        # speed over ground, knots
            cog=body.get("Cog"),                        # course over ground, degrees
            hdg=hdg if isinstance(hdg, (int, float)) and hdg < 360 else body.get("Cog"),  # 511 = n/a
            seen=time.time(),
        )
        if meta.get("ShipName", "").strip():
            v["name"] = meta["ShipName"].strip()

    elif kind == "ShipStaticData":
        v["type"] = body.get("Type")                    # AIS ship type code
        v["dest"] = (body.get("Destination") or "").strip()
        if (body.get("Name") or "").strip():
            v["name"] = body["Name"].strip()


async def ais_reader(app: web.Application) -> None:
    """Stay connected to AISStream forever, reconnecting with exponential backoff."""
    delay = 1
    async with ClientSession() as session:
        while True:
            try:
                async with session.ws_connect(
                    "wss://stream.aisstream.io/v0/stream", heartbeat=30
                ) as ws:
                    await ws.send_json({
                        "APIKey": API_KEY,
                        "BoundingBoxes": BBOX,
                        "FilterMessageTypes": ["PositionReport", "ShipStaticData"],
                    })
                    print("Connected to AISStream.")
                    delay = 1
                    async for m in ws:
                        # AISStream may send JSON as TEXT or BINARY frames.
                        if m.type in (WSMsgType.TEXT, WSMsgType.BINARY):
                            try:
                                handle(json.loads(m.data))
                            except (ValueError, TypeError, AttributeError):
                                continue  # one bad message must not drop the connection
                        elif m.type in (WSMsgType.CLOSED, WSMsgType.ERROR):
                            break
            except asyncio.CancelledError:
                raise
            except Exception as e:
                print(f"Stream error: {e}")
            print(f"Reconnecting in {delay}s…")
            await asyncio.sleep(delay)
            delay = min(delay * 2, 60)


async def purge_stale_vessels(app: web.Application) -> None:
    """
    Periodically remove vessels that haven't been heard from in STALE_SECS.
    Prevents the vessels dict growing without bound over days of uptime.
    """
    while True:
        await asyncio.sleep(CLEANUP_INTERVAL)
        cutoff = time.time() - STALE_SECS
        # Use "heard" (any message), not "seen" (position only), so a vessel whose
        # static data arrived before its first position isn't purged prematurely.
        stale = [mmsi for mmsi, v in vessels.items()
                 if max(v.get("heard", 0), v.get("seen", 0)) < cutoff]
        for mmsi in stale:
            del vessels[mmsi]
        if stale:
            print(f"Purged {len(stale)} stale vessel(s). Active: {len(vessels)}")


async def vessels_api(request: web.Request) -> web.Response:
    cutoff = time.time() - STALE_SECS
    fresh = [
        v for v in vessels.values()
        if valid_position(v.get("lat"), v.get("lon")) and v.get("seen", 0) > cutoff
    ]
    return web.json_response(fresh, headers={
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": CORS_ORIGIN,
    })


async def index(request: web.Request) -> web.FileResponse:
    return web.FileResponse(HERE / "index.html")


async def start_background_tasks(app: web.Application):
    ais_task = asyncio.create_task(ais_reader(app))
    purge_task = asyncio.create_task(purge_stale_vessels(app))
    yield
    ais_task.cancel()
    purge_task.cancel()
    await asyncio.gather(ais_task, purge_task, return_exceptions=True)


app = web.Application()
app.cleanup_ctx.append(start_background_tasks)
app.add_routes([web.get("/", index), web.get("/api/vessels", vessels_api)])

if __name__ == "__main__":
    if not API_KEY:
        raise SystemExit("Set AISSTREAM_API_KEY (get one at https://aisstream.io).")
    web.run_app(app, host=HOST, port=PORT)
