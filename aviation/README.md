# Aviation: Irish ATC and flight simulators

Browser-based air traffic simulations for Irish airspace. Nothing to install: open an HTML
file in a browser.

| File | What it is |
|---|---|
| `irish_atc_simulator.html` | Radar controller game. Keep simulated traffic apart over Ireland during a two-hour shift, with converging-aircraft warnings and a score. |
| `flight_data_simulator.html` | Flight-data board for Irish routes: departures and arrivals, alerts, sortable strips, JSON export. |
| `flight-calculator.html` | Pilot-style calculators: wind/ground speed, TAS, density altitude, fuel, top of descent, takeoff roll. |
| `atc_core.js` | The same kind of simulation as a standalone engine with no dependencies, for Node.js or a Raspberry Pi. The HTML pages do not load it; they embed their own simulation code. |

## Irish ATC simulator

- **Opening**: two aircraft are on course to get too close. Send one up, watch the radar tip over to show the height
  between them, then start the shift. **Skip** or **Esc** goes straight to the radar.
- **Airport tabs** (ALL, DUB, ORK, SNN, CFN, WAT, KIR, NOC) zoom the radar to one airport's area.
- Click an aircraft, then use **ATC Instructions**:
  - **Quick buttons**: 2,000 ft up or down, or 30° left or right, in one tap.
  - **HDG**: heading 001–360.
  - **ALT**: altitude in feet (1,000–41,000). An assigned altitude is held even on the final
    leg; the aircraft orbits its destination until you clear it lower (below 1,000 ft above the
    field it lands).
  - **SPD**: speed in knots (150–500).
  - **HOLD** puts the aircraft in a left-hand orbit; releasing it clears the heading override.
  - **HANDOFF** passes it on. **EMRG** declares an emergency.
- Side panel tabs: **COMMS** (radio log), **FLIGHT** (selected aircraft), **STATS**.
- **Separation**: amber means two aircraft in the sector (dashed line) will come within 5 nm and
  1,000 ft in the next 3 minutes; red means they have. Aircraft below 3,000 ft are ignored.
- **Score** per shift: landing +10, a warning you cleared +25, too close −50. **Traffic** sets how busy it is.
- **Sim ×** slider: simulation speed, 1× to 120× (default 10×). The clock and the traffic run
  at the same rate.
- **PAUSE** button or the **P** key. The sim also pauses automatically when you switch tabs.
- With "reduce motion" turned on in your operating system, the radar sweep and blinking
  alerts are switched off.

## Flight data simulator

Filter by ALL / DEP / ARR, sort by callsign, altitude, airport or aircraft type, spawn a random
flight, trigger an emergency, clear alerts, pause (**P**), and export the current fleet as JSON.
Each flight follows its own route from its Irish origin to its destination and is retired when it
lands. **SPEED** runs from 1× to 120×.

## How the simulation works

- Aircraft follow phases of flight (climb, cruise, descent, approach) between real Irish
  airports and waypoints, with a performance profile per aircraft type. They plan a ~3°
  (300 ft/nm) descent to the destination, slow down for the approach, and are removed once
  they reach the field below 1,000 ft above it.
- Movement, turns (3°/s), climb/descent rates and acceleration (~2 kt/s) all use real units on
  one sim clock; the speed slider is the only time compression.
- In the HTML sims each landed aircraft is replaced by a new departure, so the picture stays busy.
- Mach uses the ISA speed of sound for the aircraft's altitude (e.g. 450 kt is about M0.78 at
  FL350 and M0.68 at sea level). Longitude distances are scaled by the cosine of latitude, so
  headings are correct at Irish latitudes.
- Squawk codes are valid octal and avoid 0000 and the emergency codes 7500, 7600 and 7700
  (7700 is only set when you declare an emergency).

## Using the standalone engine

```js
// Node.js / Raspberry Pi
const { ATCEngine } = require('./atc_core.js');
const atc = new ATCEngine({ headless: true });
atc.start();
setInterval(() => { atc.tick(1); console.log(atc.getFleet()); }, 1000);
```

It also exports `Aircraft`, `AIRPORTS`, `WAYPOINTS`, `ROUTES`, `AIRCRAFT_TYPES`, `AIRLINES`
and `SECTORS`. Instructions and pilot readbacks are delayed in sim time (they wait for `tick()`,
so they pause with the sim), and a `landed` event fires when an aircraft lands.

## Limitations

- This is a toy simulation, not a training tool. Procedures, sectors and separation rules are
  simplified, and there is no real traffic data.
- `atc_core.js` does not replenish its fleet, so a headless run thins out as flights land.
- Radar coastlines are simplified outlines of Ireland, Great Britain and the French coast.
- Some sim logic is duplicated between the two HTML sims and `atc_core.js`.

## Ideas

- Feed real aircraft positions from a receiver into the radar.
- Respawn traffic in `atc_core.js` and add conflict (separation) alerts.
- Make the HTML pages use `atc_core.js` so there is one copy of the logic.
