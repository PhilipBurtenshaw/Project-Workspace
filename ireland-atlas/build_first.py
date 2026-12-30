"""Makes first.js: a small outline of Ireland that is on screen before the real map has downloaded.
Run it from this folder after data/coast.js changes:  python3 build_first.py"""
import json
import math
import re

ZOOM = 256 * 2 ** 7          # map pixels across the world at about the opening zoom
KEEP = {'ireland': (.8, 4), 'lakes': (1, 8), 'beyond': (4, 30)}      # how far a line may stray, and the smallest shape kept, in pixels


def flat(lat, lng):
    s = math.sin(math.radians(lat))
    return (lng + 180) / 360 * ZOOM, (.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * ZOOM


def thin(points, stray):
    """Douglas-Peucker: drop every point the line can do without."""
    keep, todo = {0, len(points) - 1}, [(0, len(points) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = points[a], points[b]
        dx, dy = bx - ax, by - ay
        far, at = 0, None
        for i in range(a + 1, b):
            px, py = points[i][0] - ax, points[i][1] - ay
            k = max(0, min(1, (px * dx + py * dy) / (dx * dx + dy * dy))) if dx or dy else 0
            d = math.hypot(px - k * dx, py - k * dy)
            if d > far:
                far, at = d, i
        if far > stray:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return sorted(keep)


coast = json.loads(re.search(r'window\.COAST = (\{.*\})', open('data/coast.js', encoding='utf-8').read(), re.S).group(1))
small = {}
for name, (stray, least) in KEEP.items():
    small[name] = []
    for steps in coast[name]:
        lat = lng = 0
        places = []
        for i in range(0, len(steps), 2):
            lat, lng = lat + steps[i], lng + steps[i + 1]
            places.append((lat / 1e4, lng / 1e4))
        points = [flat(*p) for p in places]
        if min(lng for _, lng in places) > 3:                             # Norway and Denmark: off the edge of the opening view
            continue
        xs, ys = zip(*points)
        if max(max(xs) - min(xs), max(ys) - min(ys)) < least:
            continue
        out, was = [], (0, 0)
        for i in thin(points, stray):
            now = round(places[i][0] * 1e3), round(places[i][1] * 1e3)
            out += [now[0] - was[0], now[1] - was[1]]
            was = now
        small[name].append(out)

page = open('first.js', encoding='utf-8').read()
page = re.sub(r'const COAST = .*;', lambda _: 'const COAST = ' + json.dumps(small, separators=(',', ':')) + ';', page, count=1)
open('first.js', 'w', encoding='utf-8').write(page)
print({k: len(v) for k, v in small.items()}, len(page) // 1024, 'KB')
