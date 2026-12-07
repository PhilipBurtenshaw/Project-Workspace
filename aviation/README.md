# Aviation: Irish ATC and flight simulators

Browser-based air traffic simulations for Irish airspace. Nothing to install: open an HTML
file in a browser.

| File | What it is |
|---|---|
| `irish_atc_simulator.html` | Radar-style controller screen. You direct simulated traffic around Dublin, Cork, Shannon, Donegal, Waterford and Kerry. |
| `flight_data_simulator.html` | Flight-data board for Irish routes: departures and arrivals, alerts, sortable strips, JSON export. |
| `flight-calculator.html` | Pilot-style calculators: wind/ground speed, TAS, density altitude, fuel, top of descent, takeoff roll. |
| `atc_core.js` | The same kind of simulation as a standalone engine with no dependencies, for Node.js or a Raspberry Pi. The HTML pages do not load it; they embed their own simulation code. |

## Irish ATC simulator

- **Airport tabs** (ALL, DUB, ORK, SNN, DLY, WAT, KIR) zoom the radar to one airport's area.
- Click an aircraft, then use **ATC Instructions**:
  - **HDG**: heading 001–360.
  - **ALT**: altitude in feet (1,000–41,000).
  - **SPD**: speed in knots (150–500).
  - **HOLD** puts the aircraft in a holding pattern and releasing it clears the heading override.
  - **HANDOFF** passes it on. **EMRG** declares an emergency.
- Side panel tabs: **COMMS** (radio log), **FLIGHT** (selected aircraft), **STATS**.
- **Sim ×** slider: simulation speed, 1× to 30×.
- **PAUSE** button or the **P** key. The sim also pauses automatically when you switch tabs.
- With "reduce motion" turned on in your operating system, the radar sweep and blinking
  alerts are switched off.

## Flight data simulator

Filter by ALL / DEP / ARR, sort by callsign, altitude, airport or aircraft type, spawn a random
flight, trigger an emergency, clear alerts, pause (**P**), and export the current fleet as JSON.

## How the simulation works

- Aircraft follow phases of flight (climb, cruise, descent, approach) between real Irish
  airports and waypoints, with a performance profile per aircraft type.
- Positions are updated using true-scale degrees per knot, multiplied by `SIM_POS_SCALE`
  (62.2) so that traffic visibly crosses the screen. Set it to `1` in the HTML for real-time
  movement.
- Speed of sound and Mach use standard-atmosphere values, and longitude distances are scaled by
  the cosine of latitude, so headings are correct at Irish latitudes.
- Squawk codes are valid octal and avoid the emergency codes 7500, 7600 and 7700.

## Using the standalone engine

```js
// Node.js / Raspberry Pi
const { ATCEngine } = require('./atc_core.js');
const atc = new ATCEngine({ headless: true });
atc.start();
setInterval(() => { atc.tick(1); console.log(atc.getFleet()); }, 1000);
```

It also exports `Aircraft`, `AIRPORTS`, `WAYPOINTS`, `ROUTES`, `AIRCRAFT_TYPES`, `AIRLINES`
and `SECTORS`.

## Limitations

- This is a toy simulation, not a training tool. Procedures, sectors and separation rules are
  simplified, and there is no real traffic data.
- The fleet is not replenished, so the picture thins out over a long session.
- Radar coastlines are simplified outlines of Ireland, Great Britain and the French coast.
- Some sim logic is duplicated between the two HTML sims and `atc_core.js`.

## Ideas

- Feed real aircraft positions from a receiver into the radar.
- Respawn traffic over time and add conflict (separation) alerts.
- Make the HTML pages use `atc_core.js` so there is one copy of the logic.
