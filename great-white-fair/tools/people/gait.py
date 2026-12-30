"""
Turn a recording of someone walking into one clean, looping step cycle for the 1907 figures.

    python gait.py <folder of .bvh files>      writes gait.json

The recordings are from the Carnegie Mellon University motion capture database (mocap.cs.cmu.edu), which is free to
use, in the .bvh copies at github.com/una-dinosauria/cmu-mocap. Only angles are kept, so any body can wear them.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.signal import find_peaks, savgol_filter

N = 24                                      # frames in one cycle, left heel to left heel
# name: recording, which cycle to take
# two people in the same conversation, one explaining while the other listens: recording, start and end in seconds
CHAT = {'tell': ('19_08', 3.6, 13.2), 'listen': ('18_08', 2.6, 10.8)}; M = 72
PICK = {'stroll': ('104_35', 1), 'easy': ('08_04', 1), 'brisk': ('35_01', 1), 'lady': ('113_25', 0), 'child': ('16_15', 1)}


def load(fn):
    """Read a .bvh file: where every joint is, and which way it is turned, in each frame."""
    t = Path(fn).read_text().split('\n'); names, par, off, ch, st, i = [], [], [], [], [], 0
    while not t[i].startswith('MOTION'):
        w = t[i].split()
        if w and w[0] in ('ROOT', 'JOINT', 'End'):
            names.append(w[1] if w[0] != 'End' else names[st[-1]] + '_end'); par.append(st[-1] if st else -1); st.append(len(names) - 1); off.append(None); ch.append([])
        elif w and w[0] == 'OFFSET': off[st[-1]] = [float(x) for x in w[1:4]]
        elif w and w[0] == 'CHANNELS': ch[st[-1]] = w[2:]
        elif w and w[0] == '}': st.pop()
        i += 1
    n, ft = int(t[i + 1].split()[1]), float(t[i + 2].split()[2]); M = np.array([[float(x) for x in l.split()] for l in t[i + 3:i + 3 + n]]); c = 0; off = np.array(off); G, P = [], []
    for j in range(len(names)):
        R, p = np.tile(np.eye(3), (n, 1, 1)), np.tile(off[j], (n, 1))
        for k in ch[j]:
            v = M[:, c]; c += 1
            if k[1:] == 'position': p[:, 'XYZ'.index(k[0])] = v
            else:
                a = np.radians(v); s, co, o, z = np.sin(a), np.cos(a), np.ones(n), np.zeros(n)
                R = R @ np.moveaxis(np.array({'X': [[o, z, z], [z, co, -s], [z, s, co]], 'Y': [[co, z, s], [z, o, z], [-s, z, co]], 'Z': [[co, -s, z], [s, co, z], [z, z, o]]}[k[0]]), 2, 0)
        q = par[j]; G.append(R if q < 0 else G[q] @ R); P.append(p if q < 0 else P[q] + np.einsum('nij,nj->ni', G[q], p))
    return {n: i for i, n in enumerate(names)}, np.stack(P, 1), np.stack(G, 1), ft


def turns(R):
    """A rotation as how far it is turned, tipped forward and leaned over, in degrees."""
    return np.degrees(np.stack([np.arctan2(R[:, 0, 2], R[:, 2, 2]), np.arcsin(-R[:, 1, 2]), np.arctan2(R[:, 1, 0], R[:, 1, 1])], 1))


def cycle(fn, which):
    ix, P, G, ft = load(fn); P = savgol_filter(P, 11, 2, axis=0); at = lambda n: P[:, ix[n]]
    leg = np.linalg.norm(at('LeftLeg')[0] - at('LeftUpLeg')[0]) + np.linalg.norm(at('LeftFoot')[0] - at('LeftLeg')[0]); hip = at('Hips')
    d = hip[-1] - hip[0]; h = np.arctan2(d[0], d[2]); rel = (at('LeftFoot') - hip) @ np.array([np.sin(h), 0, np.cos(h)])
    pk = find_peaks(rel, distance=int(.7 / ft), prominence=leg * .25)[0]; good = [(a, b) for a, b in zip(pk[:-1], pk[1:]) if np.linalg.norm((hip[b] - hip[a])[[0, 2]]) > leg]
    a, b = good[which]; d = hip[b] - hip[a]; h = np.arctan2(d[0], d[2]); W = np.array([[np.cos(h), 0, -np.sin(h)], [0, 1, 0], [np.sin(h), 0, np.cos(h)]])
    x = np.arange(N) / N

    def loop(s):                            # take one cycle, take out any drift so the end meets the start, then even out the frames
        s = s[a:b + 1]; u = np.linspace(0, 1, len(s)); s = s - np.outer(u - .5, s[-1] - s[0]).reshape(s.shape); return np.stack([np.interp(x, u, s[:, k]) for k in range(s.shape[1])], 1)

    def limb(p, q, sg):                     # a bone as its forward swing and how far it leans out to the side
        v = (at(q) - at(p)) @ W.T; v /= np.linalg.norm(v, axis=1)[:, None]; g = np.unwrap(np.arctan2(v[:, 2], -v[:, 1])) * 180 / np.pi; return loop(np.stack([g - 360 * np.round(np.mean(g) / 360), np.degrees(np.arcsin(v[:, 0] * sg))], 1))
    o = dict(leg=[], time=(b - a) * ft, stride=float(np.linalg.norm(d[[0, 2]]) / leg))
    for s, S, sg in (('L', 'Left', 1), ('R', 'Right', -1)):
        o['TH' + s] = limb(S + 'UpLeg', S + 'Leg', sg); o['SH' + s] = limb(S + 'Leg', S + 'Foot', sg); o['UA' + s] = limb(S + 'Arm', S + 'ForeArm', sg); o['FA' + s] = limb(S + 'ForeArm', S + 'Hand', sg)
        v = (at(S + 'ToeBase') - at(S + 'Foot')) @ W.T; p = loop(np.degrees(np.arctan2(-v[:, 1], v[:, 2]))[:, None])[:, 0]; st = (np.arange(N) / N - (0 if s == 'L' else .5)) % 1
        o['foot' + s] = p - np.median(p[(st > .15) & (st < .4)])     # flat is wherever it rests in the middle of the step
    for b2, n in (('PEL', 'Hips'), ('SP', 'LowerBack'), ('CH', 'Spine1'), ('NK', 'Neck'), ('HD', 'Head')): o[b2] = loop(turns(W @ G[:, ix[n]] ))
    del o['leg']; return {k: np.round(v, 2).tolist() if isinstance(v, np.ndarray) else round(v, 3) for k, v in o.items()}


def chat(fn, a, b):
    """A stretch of talk, joined end to start so it can run for ever."""
    ix, P, G, ft = load(fn); a, b, f = int(a / ft), int(b / ft), int(1.2 / ft); h = np.radians(np.median(turns(G[a:b, ix['Hips']])[:, 0])); W = np.array([[np.cos(h), 0, -np.sin(h)], [0, 1, 0], [np.sin(h), 0, np.cos(h)]]); at = lambda n: savgol_filter(P[:, ix[n]], 25, 2, axis=0)

    def loop(s):                            # the last second or so melts into the run-up to the first frame
        c = s[a:b].copy(); u = np.linspace(0, 1, f)[:, None]; u = u * u * (3 - 2 * u); c[-f:] = c[-f:] * (1 - u) + s[a - f:a] * u; return np.stack([np.interp(np.arange(M) / M, np.arange(b - a) / (b - a), c[:, k]) for k in range(c.shape[1])], 1)
    o = dict(time=(b - a) * ft, sway=loop((at('Hips') @ W.T)[:, :1] / 15)[:, 0]); o['sway'] -= o['sway'].mean()
    for s, S, sg in (('L', 'Left', 1), ('R', 'Right', -1)):
        for k, p, q in (('UA', 'Arm', 'ForeArm'), ('FA', 'ForeArm', 'Hand'), ('HA', 'Hand', 'HandIndex1' if S + 'HandIndex1' in ix else 'FingerBase')):
            v = (at(S + q) - at(S + p)) @ W.T; v /= np.linalg.norm(v, axis=1)[:, None] + 1e-9; v[:, 0] *= sg; o[k + s] = loop(v)
    for b2, n in (('PEL', 'Hips'), ('SP', 'LowerBack'), ('CH', 'Spine1'), ('NK', 'Neck'), ('HD', 'Head')): o[b2] = loop(turns(W @ G[:, ix[n]]))
    return {k: np.round(v, 2).tolist() if isinstance(v, np.ndarray) else round(v, 3) for k, v in o.items()}


if __name__ == '__main__':
    src = Path(sys.argv[1]); out = {k: dict(cycle(src / f'{f}.bvh', w), source=f) for k, (f, w) in PICK.items()} | {k: dict(chat(src / f'{f}.bvh', a, b), source=f) for k, (f, a, b) in CHAT.items()}
    Path(__file__).with_name('gait.json').write_text(json.dumps(out, separators=(',', ':')))
    for k, g in out.items():
        if k in CHAT: print(k, g['source'], g['time'], 's; head turn', np.ptp(np.array(g['HD'])[:, 0]).round(), 'hands move', np.ptp(np.array(g['FAR']), 0), np.ptp(np.array(g['FAL']), 0), 'upper arm rest', np.mean(g['UAR'], 0).round(2), np.mean(g['UAL'], 0).round(2)); continue
        print(k, g['source'], g['time'], 's, stride', g['stride'], 'leg lengths; hip', [round(min(q[0] for q in g['THL'])), round(max(q[0] for q in g['THL']))], 'arm', [round(min(q[0] for q in g['UAL'])), round(max(q[0] for q in g['UAL']))], 'pelvis turn', [round(min(q[0] for q in g['PEL']), 1), round(max(q[0] for q in g['PEL']), 1)], 'chest', [round(min(q[0] for q in g['CH']), 1), round(max(q[0] for q in g['CH']), 1)], 'foot', [round(min(g['footL'])), round(max(g['footL']))], 'knee', round(max(a[0] - b[0] for a, b in zip(g['THL'], g['SHL']))))
