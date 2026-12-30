#!/usr/bin/env python3
"""Checks the lights in lighthouses.html against Irish Lights, and makes the Ireland Atlas's copy.

    pip install numpy pillow
    python3 ireland-lighthouses/build_lights.py

The light list came from OpenStreetMap (ODbL). On 30 December 2026 every light with its own page on
irishlights.ie was compared with that page. FIX holds what differed, NEW the lights
that were missing. Both are written into lighthouses.html, then ../ireland-atlas/data/lighthouses.js is made
from the result. It also downloads ground heights (about 25 map tiles, kept in a temporary folder) to work out
which hills block which beams, and to shade the land. Safe to run again: it always gives the same answer.
"""
import base64, io, json, math, re, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
PAGE = HERE / "lighthouses.html"
OUT = HERE.parent / "ireland-atlas" / "data" / "lighthouses.js"
CHECKED = "30 December 2026"

# Each light's page on irishlights.ie/tourism/our-lighthouses/
PAGES = {
    "Achillbeg": "achillbeg", "Aranmore": "aranmore", "Ardnakinna Point": "ardnakinna", "Baily": "baily",
    "Ballinacourty Point": "ballinacourty-point", "Ballycotton": "ballycotton", "Blackhead Co. Antrim": "black-head-(antrim)",
    "Black Head (Clare)": "black-head-(clare)", "Blackrock (Co. Sligo)": "black-rock-(sligo)", "Blacksod": "blacksod",
    "Bull Rock": "bull-rock", "Castletownbere": "castletown-directional-light", "Corlis Point Front": "corlis-point-front",
    "Corlis Point (Querrin Quay) Rear": "corlis-point-rear", "Cromwell Point": "cromwell-point", "Crookhaven": "crookhaven",
    "Donaghadee": "donaghadee", "Dunmore East": "dunmore-east", "Dunree": "dunree", "Eagle Island": "eagle-island",
    "Eeragh": "eeragh", "Fanad Head": "fanad-head", "Fastnet": "fastnet", "Galley Head": "galley-head",
    "Green Island": "green-island", "Haulbowline": "haulbowline", "Hook Head": "hook-head", "Inisheer": "inisheer",
    "Inishgort": "inishgort", "Inishowen": "inishowen", "Inishtearaght": "inishtearaght", "Inishtrahull": "inishtrahull",
    "Kish Bank": "kish-bank", "Loop Head": "loop-head", "Maidens": "maidens", "Mew Island": "mew-island",
    "Mine Head": "mine-head", "Mizen Head": "mizen-head", "Muglins": "muglins", "Old Head of Kinsale": "old-head-of-kinsale",
    "Rathlin East (Altacarry Head)": "rathlin-east", "Rathlin O'Birne": "rathlin-obirne", "Rathlin West": "rathlin-west",
    "Roancarrigmore": "roancarrigmore", "Rockabill": "rockabill", "Roches Point": "roches-point", "Rotten Island": "rotten-island",
    "Rue Point": "rue-point", "Sheep's Head": "sheeps-head", "Skelligs": "skelligs-rock", "Slyne Head": "slyne-head",
    "St John's Point (Donegal)": "st-johns-(donegal)", "St John's Point (Down)": "st-john%E2%80%99s-point-(down)",
    "Straw Island": "straw-island", "Tory Island": "tory-island", "Tuskar": "tuskar-rock",
    "Valentia Front": "valentia-directional-light", "Vidal Bank": "vidal-bank", "Wicklow Head": "wicklow-head",
    "Ballagh Rocks": "ballagh-rocks", "Black Rock (Mayo)": "black-rock-(mayo)", "Broadhaven": "broadhaven",
    "Buncrana": "buncrana", "Cashla Bay": "cashla-bay", "Copper Point": "copper-point",
}

# What Irish Lights gives where OpenStreetMap differed. s: [from, to, colour, nautical miles], bearings from the ship
FIX = {
    "Achillbeg": dict(s=[[262, 281, "r", 11], [281, 342, "w", 16], [342, 60, "r", 11], [60, 92, "w", 16], [92, 99, "r", 18], [99, 118, "w", 16]]),
    "Aranmore": dict(s=[[7, 234, "w", 27]]),
    "Ardnakinna Point": dict(s=[[319, 348, "r", 14], [348, 66, "w", 17], [66, 180, "r", 14]]),   # "R066-shore"
    "Baily": dict(s=[[0, 360, "w", 18]]),
    "Blackrock (Co. Sligo)": dict(s=[[130, 107, "w", 10], [107, 130, "r", 8]]),
    "Bull Rock": dict(s=[[220, 186, "w", 18]], h=91),
    "Castletownbere": dict(s=[[19.5, 23, "g", 12], [23, 23.5, "w", 15], [23.5, 27, "r", 12]], h=7),
    "Corlis Point (Querrin Quay) Rear": dict(big=1),
    "Crookhaven": dict(s=[[131, 281, "w", 13], [281, 348, "r", 11], [348, 111, "w", 13]]),
    "Eagle Island": dict(s=[[0, 360, "w", 18]], q=[0.1, 2.5, 0.1, 2.5, 0.1, 14.7]),
    "Fastnet": dict(s=[[0, 360, "w", 18]], h=54),
    "Haulbowline": dict(s=[[0, 360, "w", 10]]),
    "Inishowen": dict(s=[[197, 211, "g", 16], [211, 249, "w", 18], [249, 0, "r", 14]], h=29),
    "Rathlin East (Altacarry Head)": dict(s=[[110, 6, "w", 26], [36, 58, "w", 26]]),
    "Rathlin O'Birne": dict(s=[[195, 307, "r", 10], [307, 195, "w", 12]]),
    "Rathlin West": dict(s=[[15, 225, "r", 22]]),
    "Roancarrigmore": dict(s=[[312, 50, "w", 11], [50, 122, "r", 9], [122, 207, "r", 5]]),
    "Roches Point": dict(s=[[266, 292, "r", 16], [292, 16, "w", 20], [16, 33, "r", 16], [33, 159, "w", 20], [159, 206, "r", 16]]),
    "Rockabill": dict(s=[[178, 329, "w", 18], [329, 178, "r", 14]]),
    "Straw Island": dict(s=[[0, 360, "w", 15]]),
    "Tory Island": dict(s=[[302, 277, "w", 18]]),
}

# On Irish Lights' list but not in OpenStreetMap's. How long each flash lasts is not published, so that part is a guess.
NEW = [
    dict(n="Ballagh Rocks", la=54.99938, lo=-8.48065, h=13, q=[0.5, 2.0], s=[[0, 360, "w", 5]]),
    dict(n="Black Rock (Mayo)", la=54.06758, lo=-10.3205, h=86, q=[0.3, 11.7], s=[[276, 212, "w", 20], [212, 276, "r", 16]]),
    dict(n="Broadhaven", la=54.26775, lo=-9.88883, h=27, q=[2.0, 2.0], s=[[110, 133, "r", 12], [133, 355, "w", 17], [355, 21, "r", 12]]),
    dict(n="Buncrana", la=55.12673, lo=-7.46468, h=11, q=[2.0, 2.0], s=[[0, 52, "r", 10], [52, 139, "w", 13], [139, 180, "r", 10]]),  # "R shore-052, R139-shore"
    dict(n="Cashla Bay", la=53.2639, lo=-9.56637, h=6, q=[2.5, 2.5], s=[[5, 8.5, "g", 6], [8.5, 11.5, "w", 8], [11.5, 15, "r", 6]]),
    dict(n="Copper Point", la=51.50417, lo=-9.53438, h=16, q=[0.3, 0.7, 0.3, 0.7, 0.3, 7.7], s=[[0, 360, "w", 8]]),
]

# Where you can sleep, from greatlighthouses.com
G = "https://www.greatlighthouses.com/lighthouses/"
STAY = {"Wicklow Head": "wicklow-head/", "Galley Head": "galley-head/", "Loop Head": "loop-head/", "St John's Point (Donegal)": "st-johns-point-2/",
        "Fanad Head": "fanad-head/", "Blackhead Co. Antrim": "blackhead/", "St John's Point (Down)": "st-johns-point/"}


# Ground heights: Terrain Tiles on AWS. Each pixel hides a height in its colour: red*256 + green + blue/256 - 32768
WEST, EAST, SOUTH, NORTH = -11.3, -5.0, 51.05, 55.75             # the edges of the night map
ZOOM = 9                                                          # a pixel is about 180 m of ground
CACHE = Path(tempfile.gettempdir()) / "ireland-height-tiles"


def heights():
    n = 2 ** ZOOM
    X = lambda lon: (np.asarray(lon) + 180) / 360 * n
    Y = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(X(WEST)), int(X(EAST)), int(Y(NORTH)), int(Y(SOUTH))
    CACHE.mkdir(exist_ok=True)

    def tile(xy):
        f = CACHE / f"{ZOOM}_{xy[0]}_{xy[1]}.png"
        if not f.exists():
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{xy[0]}/{xy[1]}.png"
            f.write_bytes(urllib.request.urlopen(url, timeout=60).read())
        a = np.asarray(Image.open(f).convert("RGB")).astype(np.float32)
        return xy, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

    grid = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    with ThreadPoolExecutor(8) as pool:
        for (x, y), a in pool.map(tile, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
            grid[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a

    def at(lat, lon):
        r = np.clip((Y(lat) - y0) * 256 - .5, 0, grid.shape[0] - 1.001); c = np.clip((X(lon) - x0) * 256 - .5, 0, grid.shape[1] - 1.001)
        i, j = r.astype(int), c.astype(int); u, v = r - i, c - j
        return grid[i, j] * (1-u) * (1-v) + grid[i+1, j] * u * (1-v) + grid[i, j+1] * (1-u) * v + grid[i+1, j+1] * u * v
    return at


def terrain(data):
    height = heights()
    pw = 1000; ph = round(pw * (NORTH - SOUTH) / ((EAST - WEST) * math.cos(math.radians(53.5)))); f = 4
    mask = Image.new("L", (pw * f, ph * f)); draw = ImageDraw.Draw(mask)
    for ring in data["coast"]:
        steps = np.cumsum(np.array(ring).reshape(-1, 2), axis=0) / 1e4
        draw.polygon([((x - WEST) / (EAST - WEST) * pw * f, (NORTH - y) / (NORTH - SOUTH) * ph * f) for x, y in steps], fill=255)
    land = np.asarray(mask) > 127

    # the shaded land, lit from the north west
    lo, la = np.meshgrid(WEST + (np.arange(pw) + .5) / pw * (EAST - WEST), NORTH - (np.arange(ph) + .5) / ph * (NORTH - SOUTH))
    z = np.maximum(height(la, lo), 0) * (np.asarray(mask.resize((pw, ph), Image.LANCZOS)) / 255)
    gy, gx = np.gradient(z, (NORTH - SOUTH) / ph * 111320); k = 9
    shade = (1 + k * gx * .6 + k * gy * .6) / np.sqrt(1 + (k * gx) ** 2 + (k * gy) ** 2)
    v = np.clip(shade * .55 + np.sqrt(z / 1000) * .55, 0, 1.4) / 1.4
    buf = io.BytesIO(); Image.fromarray((v * 255).astype(np.uint8)).save(buf, "WEBP", quality=72)
    data["relief"] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()

    # v: how many km each light carries before a hill, for every 2 degrees round the compass
    dist = np.arange(.6, 56, .25)
    drop = dist ** 2 / (2 * 7433) * 1000                          # metres hidden by the curve of the Earth
    b = np.radians(np.arange(180) * 2)[:, None]
    for l in data["lights"]:
        rla = l["la"] + dist * np.cos(b) / 111.32; rlo = l["lo"] + dist * np.sin(b) / (111.32 * math.cos(math.radians(l["la"])))
        px = ((rlo - WEST) / (EAST - WEST) * pw * f).astype(int); py = ((NORTH - rla) / (NORTH - SOUTH) * ph * f).astype(int)
        ok = (px >= 0) & (px < pw * f) & (py >= 0) & (py < ph * f)
        on = np.zeros_like(ok); on[ok] = land[py[ok], px[ok]]
        hit = on & (height(rla, rlo) - drop > l["h"])
        l["v"] = [round(float(dist[i]), 1) if h else 56 for i, h in zip(hit.argmax(1), hit.any(1))]
    data["detail"] = "fine"


def main():
    page = PAGE.read_text(encoding="utf-8")
    block = re.search(r'(<script id="data" type="application/json">)(.*?)(</script>)', page, re.S)
    data = json.loads(block[2])
    have = {l["n"]: l for l in data["lights"] if l["n"]}
    for new in NEW:
        if new["n"] not in have:
            have[new["n"]] = {**new, "big": 1, "src": "cil"}
            data["lights"].append(have[new["n"]])
    for name, fix in FIX.items():
        have[name].update(fix)
    for name in PAGES:
        have[name]["ok"] = 1                             # checked against Irish Lights
    data["checked"] = CHECKED
    lights = data["lights"] = sorted(data["lights"], key=lambda l: (-l["big"], l["n"] or "~"))
    terrain(data)
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    PAGE.write_text(page[:block.start(2)] + text + page[block.end(2):], encoding="utf-8")

    rows = []
    for l in lights:
        # most of the circle first, so the main colour leads; an unrecorded range was stored as a plain 3
        width = lambda s: ((s[1] - s[0]) % 360) or 360
        cols = "".join(dict.fromkeys(s[2] for s in sorted(l["s"], key=width, reverse=True)))
        far = max(l["s"], key=lambda s: s[3])[3]
        unknown = not l.get("ok") and isinstance(far, int) and far == 3
        rows.append([l["n"], l["la"], l["lo"], l["q"], cols, 0 if unknown else round(far * 1.852), l["h"] if l["big"] else 0, l["big"],
                     PAGES.get(l["n"], ""), G + STAY[l["n"]] if l["n"] in STAY else ""])
    # its light went out in 1965, but it is one of the eight you can sleep in
    rows.append(["Clare Island", 53.8275, -9.9832, [], "", 0, 0, 1, "", G + "clare-island-lighthouse/"])
    OUT.write_text(
        "// Made by ireland-lighthouses/build_lights.py. © OpenStreetMap contributors (ODbL), checked against Irish Lights on " + CHECKED + "\n"
        "// name, lat, lng, seconds on/off/on/off…, colours (main first), reach in km (0: not recorded), height in m,\n"
        "// 1 a lighthouse / 0 a harbour light, its page on irishlights.ie, where to book a stay\n"
        "window.LIGHTHOUSES = [\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) +
        "\n].map(a => ({ name: a[0], lat: a[1], lng: a[2], beat: a[3], cols: a[4], km: a[5], h: a[6], big: a[7], page: a[8], stay: a[9] }));\n",
        encoding="utf-8")
    big = sum(l["big"] for l in lights)
    print(f"{len(lights)} lights: {big} lighthouses and main lights, {len(lights) - big} harbour lights. {len(PAGES)} checked.")


if __name__ == "__main__":
    main()
