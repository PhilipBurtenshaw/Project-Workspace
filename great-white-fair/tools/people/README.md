# The crowd

These scripts make `a/crowd.json`: 19 people in 1907 dress, their poses and their walk.

1. Clone [MakeHuman](https://github.com/makehumancommunity/makehuman) and set `MAKEHUMAN` to that folder. Only its CC0 base mesh, targets and default rig are used.
2. Install numpy, scipy, trimesh, embreex and fast-simplification.
3. From this folder run `python people.py`, then `python p07.py`, then `python p07pose.py`.

`people.py` has the shared tools, `p07.py` is the wardrobe and `p07pose.py` has the poses. `band.py` makes the bandstand players: the instruments, and arms worked out from where each hand has to be. `p07pose.py` runs it for you. Working files go to `/tmp`.
