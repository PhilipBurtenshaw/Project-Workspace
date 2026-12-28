/* Your exact spot, worked out on your own device. The page downloads open terrain maps for the area and measures the hills itself,
   so the location is never sent anywhere. It is remembered in this browser only. */
const Spot = (() => {
  const D = Math.PI / 180, KEY = 'sky-spot', tiles = {};
  const tile = (z, x, y) => tiles[[z, x, y]] ??= (async () => {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error('terrain ' + r.status);
    const i = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }).getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0); return c.getImageData(0, 0, 256, 256).data;
  })();
  async function height(z, lat, lon) {             // metres above the sea, smoothed between the four nearest points
    const n = 2 ** z * 256, px = (lon + 180) / 360 * n - .5, py = (1 - Math.asinh(Math.tan(lat * D)) / Math.PI) / 2 * n - .5, x = Math.floor(px), y = Math.floor(py), u = px - x, v = py - y;
    const at = async (a, b) => { const t = await tile(z, a >> 8, b >> 8), i = ((b & 255) * 256 + (a & 255)) * 4; return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768; }, [a, b, c, d] = await Promise.all([at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)]);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  async function measure(lat, lon, tell) {         // walk outwards in 180 directions and keep the highest thing in the way
    const high = await height(12, lat, lon), steps = [], up = [], far = []; for (let d = .3; d < 32; d *= 1.055) steps.push(d);
    for (let b = 0; b < 360; b += 2) {
      const h = await Promise.all(steps.map(d => height(d < 6 ? 12 : 10, lat + d / 111.2 * Math.cos(b * D), lon + d / (111.32 * Math.cos(lat * D)) * Math.sin(b * D)))); let best = -9, at = 1;
      h.forEach((v, i) => { const d = steps[i], a = Math.atan2(v - d * d * .0675 - high - 2, d * 1000) / D; if (a > best) { best = a; at = d; } });          // .0675: the Earth curving away, less what the air bends back
      up.push(+best.toFixed(2)); far.push(+at.toFixed(1)); if (b % 30 === 0) tell?.(b / 360);
    }
    return { lat, lon, high: Math.round(high), line: { up: up.map((v, i) => (up[(i + 179) % 180] + 2 * v + up[(i + 1) % 180]) / 4), far } };
  }
  const here = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: true, timeout: 20000, maximumAge: 6e5 }) : no(Error('none')));
  const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, keep = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
  return { here, measure, kept, keep };
})();
