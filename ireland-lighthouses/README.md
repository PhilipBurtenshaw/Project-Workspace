# Lighthouses of Ireland

A night map where 155 lights around the Irish coast flash on their real timing, with beams drawn to scale. Tap one to see its pattern, or plan a road trip between the eight lighthouses you can sleep in.

**Run it:** open `lighthouses.html` in a browser. It is one file and needs no internet, except for its links. `lighthouses.html#Fastnet` opens on one light, and `#trip` on the trip planner.

**How it is made:** the lights, coastline and shaded land are stored inside the page. `build_lights.py` works out which hills block which beams, applies the corrections from Irish Lights and makes the Ireland Atlas's copy, `../ireland-atlas/data/lighthouses.js`. Change a light there, then run `python3 ireland-lighthouses/build_lights.py`.

**What it can't tell you:** 65 lights were checked against Irish Lights on 30 December 2026. The other 90 come from OpenStreetMap unchecked. Hills block the beams using ground heights about 180 m apart, so a small headland can be missed. Drive times are estimates. Not for navigation.

**Sources**
- Lights: © OpenStreetMap contributors, Open Database Licence (ODbL)
- Coastline: © OpenStreetMap contributors (ODbL), simplified
- Ground heights: Terrain Tiles on AWS, by Mapzen. SRTM and GMTED2010 data courtesy of the U.S. Geological Survey; EU-DEM layers produced using Copernicus data and information funded by the European Union; ETOPO1 from NOAA; UK terrain © Environment Agency 2015. [Full credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- Corrections and missing lights: facts from the Commissioners of Irish Lights, irishlights.ie
- Places to stay: Great Lighthouses of Ireland, linked and not copied
