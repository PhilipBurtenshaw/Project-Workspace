# The crowd

These scripts make `a/crowd.json`: 19 people in 1907 dress, their poses and their walks.

1. Clone [MakeHuman](https://github.com/makehumancommunity/makehuman) and set `MAKEHUMAN` to that folder. Only its CC0 base mesh, targets and default rig are used.
2. Install numpy, scipy, trimesh, embreex and fast-simplification.
3. From this folder run `python people.py`, then `python p07.py`, then `python p07pose.py`.
4. For the walks, download the recordings named at the top of `gait.py` from [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) into one folder. Run `python gait.py that-folder`, then `python motion.py`. Run `motion.py` once only, straight after step 3, because it replaces the simpler walks that step 3 makes.

`people.py` has the shared tools, `p07.py` is the wardrobe and `p07pose.py` has the poses. `band.py` makes the bandstand players: the instruments, and arms worked out from where each hand has to be. `p07pose.py` runs it for you. `gait.py` reads one stride from each recording and saves the angles in `gait.json`. `motion.py` puts them on all 19 people, keeps each shoe still while it carries weight, and measures how far one stride really goes. The page (`src/people.js`) uses that length so feet don't slide. Working files go to `/tmp`.
