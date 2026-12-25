# The Bunker

An underground city bored into a moon, lit by a captive star. Walk its seven terraces in first person, meet the residents and find out what was sealed under the lake.

![The Bunker cut open to show every floor](preview.jpg)

**[Step inside](https://philipburtenshaw.github.io/Project-Workspace/the-bunker/)**

## What's in it

- A six-chapter story with cutscenes and three endings
- Conversations with choices, side quests, companions and shops
- Seven rooms to step into, seven beacons to wake, and the moon's surface to cross
- A sealed level under the lake, reached by diving bell
- A cutaway view that slices the moon open. Tap a floor to walk in.

The place, story and characters are original. Progress is saved in your browser.

## Controls

- **Phone:** left thumb to walk, right thumb to look.
- **Keyboard:** W A S D or the arrow keys to walk, drag to look, Shift to hurry, Space to jump, E for the first button and J for the journal.

## Files

Plain JavaScript and three.js. `index.html` holds the whole game. The `c` files are the residents' 3D models, the `p` and `n` pictures are their skin and clothes, and the `s` and `t` pictures are steel, concrete, plaster and rock.

## Run it on your own computer

It loads other files, so it needs a small web server. From the Project-Workspace folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/the-bunker/

## Credits

- Residents: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars, MIT licence, adapted for the web. The full licence is in [THIRD-PARTY-LICENCES.md](THIRD-PARTY-LICENCES.md).
- Surface photographs: [ambientCG](https://ambientcg.com), CC0 (public domain)
- [three.js](https://threejs.org), MIT licence
- Fonts: Saira Condensed and Figtree, from Google Fonts
