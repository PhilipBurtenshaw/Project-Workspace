"""
Give the crowd real walks. Run it last:

    python motion.py        reads gait.json and ../../a/crowd.json, and writes crowd.json back

It swaps the walking frames for recorded ones and leaves the people themselves alone. For every figure it also works out:
  y     how far to lift them so the lowest shoe touches the ground
  sx,sz the small sway that keeps the planted shoe exactly where it landed (millimetres)
  step  how far one cycle of steps really carries them, so the page never has to guess
"""
import base64, json
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d

HERE = Path(__file__).resolve().parent; FILE = HERE.parents[1] / 'a' / 'crowd.json'; GAIT = json.loads((HERE / 'gait.json').read_text()); N = 24
B = ['PEL', 'SP', 'CH', 'NK', 'HD'] + [a + s for s in 'LR' for a in ('CL', 'UA', 'FA', 'HA', 'F1', 'F2', 'TH', 'SH', 'FO')]; BI = {b: i for i, b in enumerate(B)}
CHILD = {'UA': 'FA', 'FA': 'HA', 'HA': 'F1', 'TH': 'SH', 'SH': 'FO'}
d = json.loads(FILE.read_text()); raw = base64.b64decode(d['data']); NB = len(B); PAR = d['par']; J = np.array([w['j'] for w in d['who']]); JM = J[:6].mean(0)
nz = lambda v: np.array(v, float) / np.linalg.norm(v); D = np.radians


def ax(a, t):
    a = nz(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def align(a, b):
    a, b = nz(a), nz(b); v = np.cross(a, b); s = np.linalg.norm(v); return np.eye(3) if s < 1e-7 else ax(v, np.arctan2(s, a @ b))


rx, ry, rz = (lambda t: ax([1, 0, 0], D(t))), (lambda t: ax([0, 1, 0], D(t))), (lambda t: ax([0, 0, 1], D(t)))
rest = lambda b: JM[BI[CHILD[b[:-1]] + b[-1]]] - JM[BI[b]]


def solve(p):
    """The same joints as poses.py, but the trunk is given as it stands in the world, the way a recording has it."""
    R = {}
    for b in B:
        q = PAR[BI[b]]; Rp = R[B[q]] if q >= 0 else np.eye(3); k, s = b[:-1], b[-1]; sg = 1 if s == 'L' else -1
        if b in ('PEL', 'SP', 'CH', 'NK', 'HD'): R[b] = p[b]
        elif k in ('UA', 'FA', 'HA', 'TH', 'SH') and b in p:
            v = np.array(p[b], float) * [sg, 1, 1]; r = align(Rp @ rest(b), v) @ Rp
            if k in ('FA', 'HA'): r = ax(v, D(sg * p.get('roll' + s, 0)) * (.55 if k == 'FA' else .45)) @ r
            R[b] = r
        elif k == 'HA': R[b] = ax(Rp @ rest('FA' + s), D(sg * p.get('roll' + s, 0)) * .45) @ Rp
        elif k in ('F1', 'F2'): h = nz(rest('HA' + s)); R[b] = Rp @ ax(nz(np.cross(h, [-sg * .62, -.62, .10])), D(p.get('curl' + s, 28)) * (.8 if k == 'F1' else 1))
        elif k == 'FO': R[b] = ry(sg * 8) @ rx(p['foot' + s])
        else: R[b] = Rp
    return np.stack([R[b] for b in B])


sag = lambda a, out: [np.tan(D(out)), -np.cos(D(a)), np.sin(D(a))]


HOLD = lambda s: np.clip(np.minimum(((np.arange(N) / N - (0 if s == 'L' else .5)) % 1) / .1, (.6 - (np.arange(N) / N - (0 if s == 'L' else .5)) % 1) / .1), 0, 1)     # how much weight each foot carries through the cycle


def walk(g, legs=1., arms=1., turn=1., tip=1., extra=None, who=3, knee=None, clear=.012):
    """legs shortens the step (a long skirt allows about two thirds) and knee stops a skirt being kicked up behind. The
    stance is upright, as people held themselves in 1907; the life in it is recorded. Then lift any foot that would scuff the ground as it swings through, a little at a time."""
    up = {s: np.zeros(N) for s in 'LR'}
    for _ in range(40):
        R = stride(g, legs, arms, turn, tip, extra, up, legs + (1 - legs) * .35 if knee is None else knee); S, foot = place(R, who, *shoes(who)), shoes(who)[1][:, 0]; low = {s: np.stack([S[i][np.isin(shoe(who), BI['FO' + s])][:, 1].min() for i in range(N)]) for s in 'LR'}; ground = np.array([min(low[s][i] for s in 'LR' if HOLD(s)[i] > .3) for i in range(N)]); more = 0
        for s in 'LR':
            sw = HOLD(s) < .05; gap = low[s] - ground - clear; bad = sw & (gap < 0); up[s] = up[s] + np.where(bad, np.minimum(3, -gap * 260), 0); more += bad.sum()
        for s in 'LR': up[s] = np.maximum(up[s], gaussian_filter1d(up[s], 1, mode='wrap') * (HOLD(s) < .3))
        if not more: break
    return R


def stride(g, legs, arms, turn, tip, extra, up, knee):
    g = {k: np.array(v) if isinstance(v, list) else v for k, v in GAIT[g].items()}; out = []
    swing = {b: g[b] - g[b].mean(0) for b in ('PEL', 'SP', 'CH', 'NK', 'HD')}
    for i in range(N):
        T = lambda b, k=1., up=0., m=1.: ry(swing[b][i][0] * turn * k) @ rx(up + swing[b][i][1] * m) @ rz(swing[b][i][2] * m); p = dict(PEL=T('PEL', 1, 2, .9), SP=T('SP', 1, 1.5, .9), CH=T('CH', 1, tip, .9), NK=T('NK', .8, 2, .8), HD=T('HD', .8, tip - 1, .8))
        for s in 'LR':
            th, sh, ua, fa = g['TH' + s][i], g['SH' + s][i], g['UA' + s], g['FA' + s]; mid = g['TH' + s][:, 0].mean() * .5
            h = mid + (th[0] - mid) * legs + up[s][i] * .7; kn = (th[0] - sh[0]) * knee + up[s][i] * 1.5; p['TH' + s] = sag(h, 1.2 + (th[1] - g['TH' + s][:, 1].mean()) * .8 * legs); p['SH' + s] = sag(h - kn, .2 + (sh[1] - g['SH' + s][:, 1].mean()) * .8 * legs)
            f = g['foot' + s][i] * (legs if g['foot' + s][i] > 0 else .8); st = (i / N - (0 if s == 'L' else .5)) % 1; p['foot' + s] = float(np.clip(f - up[s][i] * .5, -24, 66)) if not .12 < st < .42 else float(np.clip(f, -1, 1.5))
            a, e = ua[i][0] - ua[:, 0].mean(), fa[i][0] - fa[:, 0].mean(); u = -4 + a * arms; p['UA' + s] = sag(u, 9.5 + (ua[i][1] - ua[:, 1].mean()) * .6); p['FA' + s] = sag(max(u + 7, 13 + e * arms), 3.5 + (fa[i][1] - fa[:, 1].mean()) * .5); p['roll' + s] = -30; p['curl' + s] = 36
        if extra: p.update(extra(2 * np.pi * i / N))
        out.append(solve(p))
    return np.stack(out)


sn = np.sin
PARASOL = lambda t: dict(UAR=[.30, -1, .30 + .03 * sn(t)], FAR=[-.16, .80, .62], HAR=[-.10, 1, .22], rollR=30, curlR=74)
CANE = lambda t: dict(UAR=[.24, -1, .10 + .10 * sn(t)], FAR=[.16, -1, .62 + .12 * sn(t)], HAR=[.10, -.72, 1], rollR=62, curlR=74)
BEHIND = lambda t: dict(UAL=[.30, -1, -.42], FAL=[-.52, -1, -.38], HAL=[-1, -.5, -.12], UAR=[.30, -1, -.42], FAR=[-.56, -1, -.34], HAR=[-1, -.6, -.05], rollL=70, rollR=70, curlL=40, curlR=40)
# arm in arm: he bends his right arm, she rests her left hand in the crook of it
HIS = lambda t: dict(UAR=[.16, -1, .06 + .02 * sn(t)], FAR=[-.42, .10, 1], HAR=[-.60, .16, .80], rollR=10, curlR=50)
HERS = lambda t: dict(UAL=[.20, -1, .16 + .02 * sn(t)], FAL=[.34, .20, 1], HAL=[.30, -.16, 1], rollL=-60, curlL=34)


def talk(g, k=1., turn=1.):
    """Standing in conversation: the arms, back and head are recorded, and the weight moves from one leg to the other with the hips.
    k tones the hands down towards a quiet pose, because the recording is modern and people in 1907 kept their hands closer."""
    quiet = dict(UA=[.20, -1, .12], FA=[-.12, -.22, 1], HA=[-.35, -.1, 1])
    g = {a: np.array(v) if isinstance(v, list) else v for a, v in GAIT[g].items()}; out = []; w = np.clip(g['sway'] * 9, -1, 1)
    for i in range(len(w)):
        T = lambda b, up=0., m=1.: ry((g[b][i][0] - g[b][:, 0].mean()) * m) @ rx(up + (g[b][i][1] - g[b][:, 1].mean()) * m * .8) @ rz((g[b][i][2] - g[b][:, 2].mean()) * m)
        p = dict(PEL=T('PEL', 0, .5 * turn), SP=T('SP', 0, .7 * turn), CH=T('CH', -1, .9 * turn), NK=T('NK', 2, turn), HD=T('HD', 0, turn)); q = .5 * w[i]
        p.update(THL=[.07 + q * .05, -1, .02], SHL=[.035 + q * .04, -1, -.05], THR=[.07 - q * .05, -1, .06], SHR=[.035 - q * .04, -1, -.10], footL=0, footR=0)
        for s in 'LR':
            for b in ('UA', 'FA', 'HA'): v = nz(g[b + s][i]) * k + nz(quiet[b]) * (1 - k); v[0] = max(v[0], .16) if b == 'UA' else v[0]; p[b + s] = v
            p['roll' + s] = 20; p['curl' + s] = 24
        out.append(solve(p))
    return np.stack(out)


def quat(M):
    t = np.trace(M)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(M[2, 1] - M[1, 2]) / s, (M[0, 2] - M[2, 0]) / s, (M[1, 0] - M[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(M))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + M[i, i] - M[j, j] - M[k, k]) * 2; q = [0] * 4; q[i] = s / 4; q[3] = (M[k, j] - M[j, k]) / s; q[j] = (M[j, i] + M[i, j]) / s; q[k] = (M[k, i] + M[i, k]) / s
    return q


def shoes(w):
    """The corners of a figure's shoes, and which bones they hang from."""
    L = d['who'][w]['lod'][1]; v = np.frombuffer(raw, '<i2', L['nv'] * 3, L['p']).reshape(-1, 3) / 12000; b = np.frombuffer(raw, 'u1', L['nv'] * 4, L['b']).reshape(-1, 4)[:, :3]; q = np.frombuffer(raw, 'u1', L['nv'] * 4, L['w']).reshape(-1, 4)[:, :2] / 255; q = np.hstack([q, np.maximum(0, 1 - q.sum(1, keepdims=True))])
    k = ((np.isin(b, (BI['FOL'], BI['FOR']))) * q).sum(1) > .5; return v[k], b[k], q[k]


def shoe(w):
    """Left or right shoe, for each of those corners."""
    v, b, q = shoes(w); return np.where(((b == BI['FOL']) * q).sum(1) > ((b == BI['FOR']) * q).sum(1), BI['FOL'], BI['FOR'])


def place(R, w, v, b, q):
    """Where those corners go in each frame."""
    O = np.zeros((len(R), NB, 3)); O[:, 0] = [J[w][0][0], J[w][0][1], 0]
    for i, p in enumerate(PAR):
        if p >= 0: O[:, i] = O[:, p] + np.einsum('nij,j->ni', R[:, p], J[w][i] - J[w][p])
    return sum(q[None, :, k, None] * (np.einsum('nvij,vj->nvi', R[:, b[:, k]], v - J[w][b[:, k]]) + O[:, b[:, k]]) for k in range(3))


def grip(R, w):
    """Follow whichever shoe is on the ground. The body moves over it; the shoe does not move."""
    S = place(R, w, *shoes(w)); side = {s: shoe(w) == BI['FO' + s] for s in 'LR'}; low = {s: S[:, side[s], 1].min(1) for s in 'LR'}; W = {s: HOLD(s) for s in 'LR'}; tot = W['L'] + W['R']
    y = -(np.minimum(low['L'] + (1 - np.minimum(1, W['L'] * 4)) * .5, low['R'] + (1 - np.minimum(1, W['R'] * 4)) * .5)); y = gaussian_filter1d(y, .5, mode='wrap'); S[:, :, 1] += y[:, None]; step = np.zeros((N, 2))
    for i in range(N):
        j = (i + 1) % N; ws = 0
        for s in 'LR':
            q = W[s][i] + W[s][j]; h = (S[i, side[s], 1] + S[j, side[s], 1]) / 2; k = np.exp(-(h - h.min()) / .006); step[i] -= q * ((S[j] - S[i])[side[s]][:, [0, 2]] * k[:, None]).sum(0) / k.sum(); ws += q
        step[i] /= ws
    total = step.sum(0); at = np.vstack([[0, 0], np.cumsum(step, 0)[:-1]]) - np.outer(np.arange(N) / N, total); at -= at.mean(0); at = gaussian_filter1d(at, .6, axis=0, mode='wrap')
    hold = np.linalg.norm(np.diff(np.vstack([at, at[:1]]), axis=0) + total / N - step, axis=1); return y, at, total[1], hold.mean() * N


SKIRT = dict(who=0, knee=.40, clear=-.012)
NEW = {'walk': walk('easy', .92, .75), 'walkB': walk('brisk', .95, 1.1), 'walkH': walk('stroll', .92, extra=BEHIND), 'walkC': walk('stroll', .74, .8, extra=CANE, who=9), 'walkA': walk('stroll', .80, .7, .8, extra=HIS),
       'walkL': walk('lady', .68, 1.3, **SKIRT), 'walkP': walk('lady', .68, 1, .9, extra=PARASOL, **SKIRT), 'walkE': walk('lady', .68, .9, .8, extra=HERS, **SKIRT), 'walkQ': walk('lady', .68, 1, .8, extra=lambda t: {**HERS(t), **PARASOL(t)}, **SKIRT), 'walkK': walk('child', .95, 1.15, 1.1, who=6)}
CHATS = {'tell': talk('tell', .42, .5), 'listen': talk('listen')}


if __name__ == '__main__':
    # the frames that stay, in their old order, then the new walks, then the band
    F, bn = d['F'], sum(n for _, n in d['band'].values()); Q = np.frombuffer(raw, '<i2', (F + bn) * NB * 4, d['q']).reshape(F + bn, NB, 4); keep = [k for k in d['anim'] if not k.startswith('walk')]; start, q2, src = {}, [], []
    for k in keep: s, n = d['anim'][k]; start[k] = [len(src), n]; src += range(s, s + n)
    T0 = len(src) + N * len(NEW); F2 = T0 + sum(map(len, CHATS.values())); q2 = [Q[src]]
    for i, (k, R) in enumerate(NEW.items()): start[k] = [len(src) + i * N, N]; q2.append(np.round(np.array([[quat(b) for b in f] for f in R]) * 32767).astype('<i2'))
    for k, R in CHATS.items(): start[k] = [T0, len(R)]; T0 += len(R); q2.append(np.round(np.array([[quat(b) for b in f] for f in R]) * 32767).astype('<i2'))
    q2 = np.concatenate(q2 + [Q[F:]]); old, new = Q.nbytes, q2.nbytes; shift = new - old; assert d['q'] == 0 and shift % 4 == 0
    slip = {k: [] for k in NEW}
    for w, m in enumerate(d['who']):
        y = [m['y'][i] for i in src]; m['step'] = {}; sx, sz = [], []
        for k, R in NEW.items(): a, at, s, h = grip(R, w); y += np.round(a, 3).tolist(); sx += np.round(at[:, 0] * 1000).astype(int).tolist(); sz += np.round(at[:, 1] * 1000).astype(int).tolist(); m['step'][k] = round(float(s), 3); slip[k].append(h)
        for R in CHATS.values(): y += np.round(-place(R, w, *shoes(w))[:, :, 1].min(1), 3).tolist()
        m['y'] = y + m['y'][F:]; m['sx'], m['sz'] = sx, sz; m.pop('stride', None)
        for L in m['lod']:
            for k in 'prbwi': L[k] += shift
    for g in d['gear'].values():
        g['t'] += shift
        for L in g['lod']:
            for k in 'prbwi': L[k] += shift
    move = F2 - F; d['band'] = {k: [s + move, n] for k, (s, n) in d['band'].items()}; d['seated'] = [start[k] for k in ('sitM', 'sitL')]; d['anim'] = start; d['F'] = F2; d['walks'] = [start['walk'][0], N]
    d['data'] = base64.b64encode(q2.tobytes() + raw[old:]).decode(); FILE.write_text(json.dumps(d, separators=(',', ':')))
    print('frames', F, '->', F2, 'rows', F2 * len(d['who']) + bn * 2, 'size', round(FILE.stat().st_size / 1e6, 2), 'MB'); W = d['who']
    for k in NEW: print(f"{k:6} step", [W[i]['step'][k] for i in (3, 4, 0, 8, 6)], 'slip in a cycle, mm', round(np.mean(slip[k]) * 1000))
