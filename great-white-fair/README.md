# The Great White Fair, Dublin 1907

A 3D rebuild of the Irish International Exhibition, the white city that stood in Ballsbridge for six months in 1907. It drew 2.75 million visits, then most of it was taken down and sold. The lake is now the duck pond in Herbert Park.

![The fair lit up at dusk](preview.jpg)

**[Visit the fair](https://philipburtenshaw.com/great-white-fair/)** · [How it was built, with the maths in plain words](https://philipburtenshaw.com/great-white-fair/how-it-was-built.html)

## What you can do

- **Arrive by tram:** walk in from the street outside, under the great arch.
- **Take the tour:** scroll from the gate to the present day.
- **Walk in:** explore at eye level, go inside four of the halls and talk to people. A short lesson shows you how.
- **Fly over:** circle the grounds and tap a place to read about it.
- **Look closer** at the pictures in the art gallery. They are stand-ins made for this page, not the paintings that hung there.
- **Read it in words:** every place and person, written out with the same links, for anyone who can't use or doesn't want the 3D.
- **Ride the water chute** down into the lake.
- Switch between day and evening, and between 1907 and today.

## What is real and what is a guess

| From the record | Guessed |
|---|---|
| The layout, from the exhibition's own block plan | Heights, most colours and the trees |
| The recorded sizes of the big halls | The backs of buildings and the carved panels |
| The main entrance, dome, Palace of Fine Arts front, chute, lake, bandstand, lighthouse, concert hall, Palace Restaurant, French Pavilion and Canadian Pavilion, from photographs and postcards | The colours on tinted postcards, which the printers added, including the trams |
| The Machinery Hall's plain outside and its power house, from postcards ([outside](https://www.archiseek.com/wp-content/gallery/ireland-dublin/1721.jpg), [power house](https://digital.library.villanova.edu/Item/vudl:658685)) | Where its doors were, and the machines, engines and trams beyond the power house |
| The French Pavilion's front, from its [photograph](https://www.archiseek.com/1907-french-pavilion-irish-international-exhibition-dublin/) | Its exact spot, judged from a postcard view, and the colour of its signs |
| What was shown in each hall, where the programme says | The insides of the Grand Central Palace and Fine Arts, and the front doors of the Palace of Industries |
| The inside of the concert hall, from a [postcard](https://digital.library.villanova.edu/Item/vudl:658697) and a [photograph of the opening](https://digital.library.villanova.edu/Item/vudl:658781) | Its height and which flags hung there |
| The facts people tell you, each linked to its source | The people themselves, who are invented |

The Somali Village, where people from British Somaliland were put on show, is left as an empty plot on purpose. Its position comes from a plan in the Irish Times of 6 May 1907, because the official block plan only marks "Side Shows" there.

## Sources

- [The block plan](https://digital.library.villanova.edu/Item/vudl:658769) and postcards, Falvey Library, Villanova University ([about the collection](https://blog.library.villanova.edu/2021/12/01/new-digital-collection-irish-international-exhibition-1907/))
- [The Great White Fair](https://www.bramstokerestate.com/work/articles/the-great-white-fair) by Bram Stoker, with photographs of the Fine Arts front, the arch into the grounds and the open-air tea room
- [Hall sizes, building methods and about 40 pictures](https://www.archiseek.com/1907-irish-international-exhibition-dublin/), and [the French Pavilion](https://www.archiseek.com/1907-french-pavilion-irish-international-exhibition-dublin/), Archiseek
- [An Irishman's Diary](https://www.irishtimes.com/opinion/an-irishman-s-diary-1.977128), The Irish Times
- [The opening](https://dublinpeople.com/news/dublin/articles/2021/05/04/otd-in-dublin-the-irish-international-exhibition-was-opened-at-herbert-park/), Dublin People
- [Costs and losses](https://bobdenton.com/1907-dublin-ie/), Bob Denton
- [The baby incubators](https://neonatology.net/gallery/exhibitions/irish-international-exhibition-of-1907/), Neonatology.net
- [The official programme, 1907](https://digital.library.villanova.edu/Item/vudl:672216), Falvey Library, Villanova University
- Postcards of the [main entrance](https://digital.library.villanova.edu/Item/vudl:658505), the [Palace Restaurant](https://digital.library.villanova.edu/Item/vudl:658541) and the Canadian Pavilion ([one](https://digital.library.villanova.edu/Item/vudl:658709), [two](https://digital.library.villanova.edu/Item/vudl:658703))
- The Somali Village: [plan from the Irish Times, 6 May 1907](https://humphrysfamilytree.com/Flanagan/IT/1907.show.jpg), [postcard of four of the women](https://digital.library.villanova.edu/Item/vudl:658589), [the Irish Times health notice, 14 May 1907](https://comeheretome.com/2013/02/17/the-somali-village-1907/) and [History Ireland](https://www.historyireland.com/colleens-cottages-and-kraalsthe-politics-of-native-village-exhibitions/)

## Accessibility

Checked with axe-core (WCAG 2.1 AA rules) on eight screens at phone and desktop size, with no violations found, and used from start to finish with only a keyboard. That is not the same as a test by someone who uses a screen reader, which has not been done yet.

- Everything the 3D view says is also in the written version, which opens even where the 3D cannot run.
- Every button and link works from the keyboard. Escape closes whatever is open. W A S D or the arrow keys walk.
- It follows the reduced motion setting, and the sound can be switched off under About.
- Links that leave the page say so, and the fair remembers your spot for when you come back.

## How it works

Plain JavaScript and three.js. All the buildings, trees and people are made in code or by the scripts here. The light bouncing around the grounds and the rooms is worked out in advance by the Python scripts and saved as small pictures, so it runs in a browser.

- `index.html` and `a/` are the finished page and everything it loads. The crowd and the paintings are fetched last, so they never hold up the gate.
- `how-it-was-built.html` is written by hand and isn't part of the build.
- `hero/` holds the opening pictures: day, dusk with the bulbs off, and dusk with them on, in a tall and a wide shape. All six are stills of this 3D fair, and each shape has its own spot: the camera is at 59, 27, -175 for the wide ones and 22.8, 27.8, -191.3 for the tall ones
- `src/` holds the working files. Edit those, then run `bash src/build.sh` to rebuild `index.html`.
- `tools/` makes the files in `a/`. `bake.py` and `bake_room.py` work out the light, `people/` makes the crowd (body, 1907 wardrobe, poses), `trees/` grows and packs the trees, `prep.py` packs the textures, `pics.py` makes the gallery pictures and `shot.py` takes test pictures. They need Python packages such as numpy, OpenCV, trimesh, embreex and Playwright. `prep.py` and `pics.py` also need the original scans.

## Run it on your own computer

The page loads other files, so it needs a small web server. Opening `index.html` directly won't work. From the Project-Workspace folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000/great-white-fair/

## Credits

- Skies, stone, gravel, shrub leaves and the scenes behind the gallery pictures: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0 (public domain)
- People: built on the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, its targets and its default rig, CC0 (public domain). The clothes, hats and standing poses are made by the scripts in `tools/people/`
- Walks and conversation gestures: real recordings from the [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/), Carnegie Mellon University, free to use. The .bvh copies are from [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap)
- Trees and their leaf pictures: grown with [EZ-Tree](https://github.com/dgreenheck/ez-tree), MIT licence
- [three.js](https://threejs.org), MIT licence
- Fonts: Federo and Alegreya Sans, from Google Fonts
- The waltz and the organ piece were written for this page

The 1907 postcards and photographs are linked, not copied. They belong to the collections named under each link.
