# The Great White Fair, Dublin 1907

A 3D rebuild of the Irish International Exhibition, the white city that stood in Ballsbridge for six months in 1907. It drew 2.75 million visits, then nearly all of it was taken down and sold. The lake is now the duck pond in Herbert Park.

![The fair lit up at dusk](preview.jpg)

**[Visit the fair](https://philipburtenshaw.github.io/Project-Workspace/great-white-fair/)**

## What you can do

- **Take the tour:** scroll from the gate to the present day.
- **Walk in:** explore at eye level, go inside three of the halls and talk to people. A short lesson shows you how.
- **Fly over:** circle the grounds and tap a place to read about it.
- **Ride the water chute** down into the lake.
- Switch between day and evening, and between 1907 and today.

## What is real and what is a guess

| From the record | Guessed |
|---|---|
| The layout, from the exhibition's own block plan | Heights, most colours and the trees |
| The recorded sizes of the big halls | The backs of buildings and the carved panels |
| The dome, chute, lake, bandstand and lighthouse, from photographs and postcards | Everything inside the halls: no photographs of the interiors were found |
| The facts people tell you, each linked to its source | The people themselves, who are invented |

The Somali village is left as an empty plot on purpose.

## Sources

- [The block plan](https://digital.library.villanova.edu/Item/vudl:658769) and postcards, Falvey Library, Villanova University ([about the collection](https://blog.library.villanova.edu/2021/12/01/new-digital-collection-irish-international-exhibition-1907/))
- [The Great White Fair](https://www.bramstokerestate.com/work/articles/the-great-white-fair) by Bram Stoker
- [Hall sizes and building methods](https://www.archiseek.com/1907-irish-international-exhibition-dublin/), Archiseek
- [An Irishman's Diary](https://www.irishtimes.com/opinion/an-irishman-s-diary-1.977128), The Irish Times
- [The opening](https://dublinpeople.com/news/dublin/articles/2021/05/04/otd-in-dublin-the-irish-international-exhibition-was-opened-at-herbert-park/), Dublin People
- [Costs and losses](https://bobdenton.com/1907-dublin-ie/), Bob Denton
- [The baby incubators](https://neonatology.net/gallery/exhibitions/irish-international-exhibition-of-1907/), Neonatology.net

## How it works

Plain JavaScript and three.js. All the buildings, trees and people are made in code or by the scripts here. The light bouncing around the grounds and the rooms is worked out in advance by the Python scripts and saved as small pictures, so it runs in a browser.

- `index.html` and `a/` are the finished page and everything it loads.
- `src/` holds the working files. Edit those, then run `bash src/build.sh` to rebuild `index.html`.
- `tools/` makes the files in `a/`. `bake.py` and `bake_room.py` work out the light, `people.py` makes the crowd, `prep.py` packs the textures, `pics.py` makes the gallery pictures and `shot.py` takes test pictures. They need Python packages such as numpy, OpenCV, trimesh, embreex and Playwright. `prep.py` and `pics.py` also need the original scans.

## Run it on your own computer

The page loads other files, so it needs a small web server. Opening `index.html` directly won't work. From the Project-Workspace folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/great-white-fair/

## Credits

- Skies, stone, gravel, leaves and the scenes behind the gallery pictures: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0 (public domain)
- [three.js](https://threejs.org), MIT licence
- Fonts: Federo and Alegreya Sans, from Google Fonts
- The waltz was written for this page
