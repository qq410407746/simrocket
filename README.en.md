# Orbital Frontier

**English** · [简体中文](./README.md)

> Stage 7 in progress (2026-11-17): the first group (rocket design and saves) has been accepted; 824 unit tests and 11 related browser tests pass. See the [group 1 report](docs/en/stage-7-group-1-report.md) and the [implementation plan](docs/en/stage-7-plan.md).

A browser-based rocket launch and orbital flight simulator. It aims to build on real orbital dynamics, aerodynamics and simplified thermal physics so that players can launch rockets from the surface of the Earth and complete suborbital, low-Earth-orbit, polar-orbit and geosynchronous-orbit missions, as well as re-entry and recovery.

> **Current status: development stage 7 of 7 in progress (rocket design and saves).**
> There is now a complete game loop: choose a mission → launch → complete the objectives → get scored → save → unlock the next mission.
> Eight missions: break the Kármán line, suborbital flight and recovery, first orbit, crewed capsule return, crewed orbital flight, orbit at a given inclination, polar orbit, geosynchronous communications satellite deployment.
> Flight trajectories are determined entirely by physics (gravity + thrust + aerodynamics, RK4 integration; Kepler propagation is used for safe vacuum coasting). Re-entry aerodynamic heating, heat-shield ablation, g-load and dynamic pressure are all computed by the physics model;
> mission success and scoring only read those physical results.
> **Included in this stage so far**: modular rocket design, blueprint backup, persistent telemetry review. Autopilot, expert physics and resuming a flight mid-way are not implemented yet.
> See [ROADMAP.md](./docs/en/ROADMAP.md) for the true completion status of each feature.

![Main menu: mission list and mission briefing](./docs/screenshots/main-menu.jpg)

| Mission flight: objectives and hints at the top of the screen | Mission result: grade, individual scores and flight-recorder curves |
| --- | --- |
| ![Mission flight](./docs/screenshots/mission-flight.jpg) | ![Mission result](./docs/screenshots/mission-result.jpg) |

| Launch pad | Lift-off | Gravity turn |
| --- | --- | --- |
| ![Launch pad](./docs/screenshots/flight-chase.jpg) | ![Lift-off](./docs/screenshots/flight-liftoff.jpg) | ![Gravity turn](./docs/screenshots/flight-gravity-turn.jpg) |

| After first/second-stage separation | In a 200 km orbit |
| --- | --- |
| ![Staging](./docs/screenshots/flight-staging.jpg) | ![In orbit](./docs/screenshots/orbit-chase.jpg) |

| Orbit map: 200 × 912 km elliptical orbit | Orbit map: predicted trajectory and impact point after a retrograde burn |
| --- | --- |
| ![Orbit map](./docs/screenshots/orbit-map.jpg) | ![De-orbit prediction](./docs/screenshots/orbit-map-deorbit.jpg) |

| Re-entry (73 km): heat shield forward, plasma glow | Deceleration (36 km): about 8 g, heat shield still hot | Main parachute open (camera pulled back) |
| --- | --- | --- |
| ![Re-entry](./docs/screenshots/reentry-plasma.jpg) | ![Deceleration](./docs/screenshots/reentry-deceleration.jpg) | ![Parachute descent](./docs/screenshots/parachute-descent.jpg) |

The screenshots were taken in a development environment without a GPU (software rendering). The picture matches the real thing; the frame rate shown in the top-right corner is not representative.

## What is implemented

**Physics and simulation** (pure TypeScript, independent of React / Three.js, testable on its own)

- Reference frames: ECI (Earth-centred inertial), ECEF (Earth-fixed), ENU (local horizontal), body frame, and the conversions between them
- Time and ephemeris: Greenwich sidereal time, Sun direction (real day/night and terminator)
- Two-body gravity; the USSA76 standard atmosphere (0–1000 km)
- Propulsion: thrust and specific impulse vary with ambient pressure, propellant consumption, minimum throttle; parallel boosters (they burn together with the core stage, run out independently and separate as independent bodies)
- Aerodynamics: axial force + normal force (drag and lift) on the body, Mach correction, using the velocity relative to the rotating atmosphere; a capsule at an angle of attack has a lift-to-drag ratio of about 0.27
- Capsule trim angle of attack: computed from the lateral offset of the centre of mass with a Newtonian spherical-cap model (about 17° for the Soyuz descent module); "trimmed re-entry" mode holds this angle, and the bank angle sets the direction of lift
- Aerodynamic heating: Sutton–Graves stagnation-point heat flux, with a rarefied-flow cap and hot-wall correction; ascent and re-entry use the same formula
- Thermal protection: one two-node lumped heat-capacity model per thermal zone (nose / side wall / base) — convection, radiation, inward conduction, ablation
- Failures: surface overheating, heat-shield burn-through, structure heat soak, g-load, dynamic pressure, lateral aerodynamic load at angle of attack — exceeding any limit breaks the vehicle up in the air
- Parachutes: drogue + main; they tear if deployed outside their limits; the capsule lands at about 8 m/s
- Heat-shield jettison: removes the shield mass (slower descent) and exposes the unprotected capsule floor — jettison too early and it burns up
- Free-flight dynamics: RK4 fixed-step integration; exact event detection for in-step propellant depletion and ground contact
- Simplified attitude model: first-order response to angular-rate commands, attitude held after release (no torques or aerodynamic stability)
- Auto-pointing: prograde / retrograde / normal / anti-normal / radial / trimmed re-entry (only holds attitude, never burns for the player)
- Staging and fairing jettison: momentum conserving; jettisoned stages keep being simulated as independent ballistic bodies
- Orbital elements (ellipse / parabola / hyperbola), apoapsis/periapsis, period, time to apsides
- Analytic Kepler propagation (universal variables), which also defines the numerical-error standard for RK4 on the two-body problem:
  position error over one low-orbit revolution is at most 1 mm (measured about 10⁻⁶ m)
- Trajectory prediction: propagated on a copy of the state (with atmospheric drag), giving the re-entry trajectory and impact point
- Time warp 1×–100000× (in safe vacuum), automatically limited while engines are burning, during manoeuvres and in dense atmosphere
- Physics runs in a Web Worker; rendering interpolates between snapshots

- Launch azimuth vs. orbital inclination (with Earth-rotation correction): from Cape Canaveral a 51.6° orbit needs a heading of 043°, and from Vandenberg a polar orbit needs 183°

**Mission system** (pure logic, reads only telemetry, statistics and flight results)

- Eight missions with five kinds of objective (geosynchronous orbit and satellite deployment are new): reach an altitude, reach orbit (periapsis/apoapsis and inclination requirements satisfied continuously for 10 s after engine cut-off), safe capsule landing; plus bonus objectives
- Scoring: 3–5 items per mission (orbit circularity, inclination accuracy, propellant margin, crew g-load, heat-shield margin, landing speed, downrange, …), 100 points maximum, grades S / A / B / C / F
- Mission briefing, flight steps, and operation hints that change with the mission; mission progress, unlocks and the flight log are saved in the browser
- Flight recorder: curves of altitude, speed, g-load and heat flux over time

**Vehicles**: three real rockets — mass, centre of mass, thrust-to-weight ratio, Δv and the 3D model are all generated from the same parameters.
Engine thrust, specific impulse, throttle range and stage masses are taken from English Wikipedia (and the user manuals it cites); quantities that could not be found are marked "estimate" in `src/data/vehicles.ts`. See section 27 of [PHYSICS.md](./docs/en/PHYSICS.md) for details.

| Rocket | Configuration | Behaviour in automated tests |
| --- | --- | --- |
| Mercury-Redstone | Single stage (A-7, constant thrust) + Mercury capsule | Vertical launch: apogee about 297 km; tilted 15° east at 300 m/s: peak 209 km, impact 528 km downrange (Freedom 7 actual: 187 km, 487 km); splashdown at about 9.1 m/s under the main parachute |
| Soyuz-2.1a | 4 parallel boosters + core stage + third stage + Soyuz MS | Manual procedure reaches an orbit of about 150×230 km with only 190–230 m/s of Δv left; trimmed re-entry about 5.3 g, ballistic re-entry about 8.2 g |
| Atlas V 401 | RD-180 core stage (throttleable 47–100%) + Centaur + fairing + satellite | Polar orbit from Vandenberg; GTO → GEO satellite deployment from Cape Canaveral |

**Rendering**: an Earth drawn by analytic ray intersection (imagery, clouds, day/night, atmospheric scattering), floating origin, procedural rockets and launch sites,
exhaust plumes driven by thrust and ambient pressure, separated stages and fairings, five cameras,
an orbit map (current orbit, predicted trajectory, apoapsis/periapsis, predicted impact point, correctly occluded by the Earth),
re-entry glow driven by heat flux, a heat shield that glows with its surface temperature, parachutes

**Interface**: main menu (mission list and briefing, free flight, rocket design, flight log, launch windows, knowledge base), flight instruments (altitude / speed / g-load / dynamic pressure / Mach / thrust / Δv, orbital parameters),
mission strip (objectives and current readings), thermal-protection monitor (heat flux, surface/internal temperature, heat load, ablator remaining, risk, time curves), navball and pointing modes,
throttle, staging, parachute and heat-shield controls, operation hints covering the whole flight from launch to landing, event log,
result panel (grade and individual scores, failure reason, statistics, flight-recorder curves),
local save (mission progress, flight log, selected rocket, launch site, graphics quality)

**Stage 5 acceptance (historical)**: 569 unit tests (including complete flights from the launch pad to orbit, orbital manoeuvres, results under various re-entry conditions, and success and failure paths of seven missions)
+ 26 browser end-to-end tests (including the complete loop from choosing a mission in the main menu to receiving a score)

## Running

Requires Node.js ≥ 20.19.

```bash
npm install
```

```bash
npm run dev
```

Then open the address shown in the terminal (default `http://localhost:5173`) in a browser. A modern desktop browser with WebGL 2 is required
(Chrome, Edge, Firefox; Safari 16+ should work in theory but has not been tested).

### Other commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Type-check and build the production version into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Type-check only |
| `npm run lint` | ESLint (including the architectural rule "the physics layer must not depend on the rendering/UI layers") |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright; builds and starts a preview server automatically) |
| `npm run check` | Type-check + lint + unit tests |
| `npm run bench` | Performance benchmarks (physics stepping, trajectory prediction, launch-window and gravity-assist route search; medians, results in TESTING.md) |

Before running the end-to-end tests for the first time, install the browser:

```bash
npx playwright install chromium
```

### Deployment

The output of `npm run build` is plain static files using relative paths (`base: './'`), so it can be deployed to Vercel, Netlify,
GitHub Pages or any static hosting service without a backend.
`.github/workflows/deploy.yml` in the repository builds and publishes to GitHub Pages automatically when the `feature/001` branch is pushed.

## Controls

**Language**: the top of the main menu switches between "简体中文 / English". Menus, mission briefings, flight instruments, hints, results and the flight log use the chosen language. The choice is saved in the current browser and survives a refresh; the default is Simplified Chinese. It does not change the flight, mission progress or physics parameters. All screens, including the launch-window calculator, knowledge base, manoeuvre planner, rocket design workshop and telemetry review, are available in both languages.

**The main menu** has six tabs:

- **Missions**: the mission list on the left (locked / unfinished / grade), the briefing of the selected mission on the right — background, objectives, scoring items, flight steps.
  Click "Start mission". Missions unlock in order; there is an "Unlock all missions" switch at the bottom of the page.
- **Free flight**: choose the rocket, launch site and starting point yourself (the launch pad, or start directly in a 200 km low Earth orbit); no objectives or scoring.
- **Rocket design**: full module assembly, performance preview, blueprint saving and backup.
- **Flight log**: recent flights and results; expand a saved telemetry curve to review it.
- **Launch windows**: computes launch windows for direct flights from a 200 km Earth parking orbit to Mercury, Venus, Mars, Jupiter, Saturn, Uranus and Neptune: best launch date, window width, arrival date, C3, departure asymptote declination, departure Δv, arrival excess speed and orbit-insertion Δv (flyby / large elliptical capture / low circular orbit). It comes with a clickable porkchop plot (Δv over departure date × flight time) and a top-down view of the heliocentric trajectory. You can also choose a **gravity-assist** route (presets such as Saturn via Jupiter and Mercury via Venus, or add up to 3 flyby planets one after another): it gives the date, incoming and outgoing v∞, turn angle, periapsis altitude and required burn of every flyby. Planet positions use the JPL approximate ephemeris (Standish & Williams); each leg solves a Lambert problem and is computed with patched conics. It has been compared point by point with JPL Horizons (DE441) and checked against the real Voyager 1/2 flybys (see TESTING.md). It does not include deep-space manoeuvres or resonant orbits (consecutive flybys of the same planet). This is a planning tool; the game cannot yet actually fly to other planets.
- **Knowledge base**: basic physics, the rocket equation, orbital elements, the three cosmic velocities, and the Earth, Moon and Mars. It has a rocket-equation calculator, a circular-orbit calculator and an ideal-Δv table for the three rockets in the game; every article has an "In the game" note (the model the game actually uses, and what is not modelled). The numbers in the text are computed live with the same constants and formulas the game uses; data for the Moon and Mars come from Wikipedia with sources cited. The "Orbital showcase" category introduces gravity assists, Voyager's Grand Tour (recomputed with the game model and compared with JPL Horizons), multi-revolution Lambert solutions and resonant orbits, and deep-space manoeuvres — the last two are deliberately not implemented in the launch-window calculator and are only explained here. The Moon and Mars exist only in the knowledge base for now, not in the simulation.

Drag the view to rotate the Earth. During a mission the objectives and their status are shown at the top of the screen; click the mission name to read the flight steps again.
When the flight ends (or the mission has a result), the result panel appears: grade, individual scores, statistics and flight-recorder curves.

**Flight**

| Key | Function |
| --- | --- |
| `Space` | Next step of the flight sequence: ignite and lift off → separate the current stage and ignite the next → spacecraft engine ignition (when starting from orbit, the upper stage is started first) |
| `W` `S` | Pitch (on the pad: `W` tilts north, `S` south) |
| `A` `D` | Yaw (on the pad: `D` tilts east, `A` west) |
| `Q` `E` | Roll; in trimmed re-entry it changes the bank angle (the direction of lift) |
| `↑` `↓` | Increase / decrease throttle; `Z` full thrust; `X` engine cut-off |
| `R` `T` | Prograde hold / retrograde hold (press again to return to manual) |
| `Y` | Trimmed re-entry: heat shield forward, holding the trim angle of attack to produce lift (after the capsule has separated from the propulsion stage) |
| `F` | Jettison fairing |
| `G` | Deploy parachute (after the capsule has separated from the propulsion stage) |
| `H` | Jettison heat shield (after the main parachute has opened) |
| `M` | Open / close the orbit map |
| `P` | Pause / resume |
| `,` `.` | Decrease / increase time warp |
| `1` `2` `3` `4` `5` / `C` | Follow / free / launch pad / orbit / map camera, or cycle through them |
| Mouse drag / wheel | Rotate / zoom the view |

Attitude keys take effect while held; the rocket keeps its attitude after release. The throttle, staging, fairing jettison and the other pointing modes (normal, radial) are operated with on-screen buttons.
A line of operating advice appears at the top of the screen according to the flight state.

### First orbit (Soyuz-2.1a, launched east from Baikonur)

1. Press `Space` to ignite and lift off; climb vertically. The four boosters and the core stage burn together; the engines cannot be throttled.
2. At about 60 m/s hold `D` until the pitch reading is 87–88° (2–3° tilted east), then release.
3. Wait about 5 seconds, then press `R` to enable **prograde hold**: the rocket follows its velocity direction and performs the gravity turn in the atmosphere automatically.
4. The four boosters burn out at about 2 minutes: press `Space` to jettison them (the core stage keeps burning), then press `R` to return to manual.
5. Use `A` / `D` to adjust the pitch angle (2–5° at a time) to control the **vertical speed**: let it decrease gradually to 0 as the altitude approaches 200 km.
   If you climb too fast, lower the nose; if you are not climbing enough or start to descend, raise it. The core stage burns out at about 4 min 45 s: press `Space` to separate and ignite the third stage.
6. When the periapsis is above 150 km (the orbit state reads "In orbit"), press `X` to cut the engine. Soyuz has very little margin: if the third stage burns out slightly short,
   press `Space` to jettison it and top up with the main engine of the service module.

After lift-off the horizon on the navball is vertical (the vehicle has not been rolled). To make it horizontal, hold `Q` for about 6 seconds after step 3 to roll the vehicle by 90°;
then in step 5 use `S` to pitch up and `W` to pitch down.

This procedure has been verified by automated testing: a test pilot with read-only instruments, adjusting the pitch angle every two seconds, flew it and reached orbit with turn angles of 2–3°.
It has **not been verified by a human playtest**. The Atlas V 401 has a lift-off thrust-to-weight ratio of only about 1.2: wait until about 100 m/s and then tilt about 1–1.5°;
tilting too early or too much leaves the trajectory too low, and the vehicle breaks up from excessive dynamic pressure in the dense atmosphere; near the end of the core stage use `↓` to reduce the throttle and keep the g-load below 5 g.

### In orbit

In the main menu choose the starting point "Low Earth orbit 200 km" to skip the ascent and practise directly:

- `M` opens the orbit map. Cyan is the current orbit; ▲ / ▼ are the apoapsis / periapsis.
- **Raise the orbit**: press `R` (prograde hold), `Space` to start the engine, `Z` to burn (the KTDU-80 of the Soyuz service module produces only 2.95 kN, so the burn lasts tens of seconds), `X` to cut off. The apoapsis rises and the periapsis stays — 
  accelerating prograde raises the **opposite** side of the orbit.
- **Circularise**: coast to near the apoapsis (use `.` to speed up time and watch the "time to apoapsis" reading), then burn prograde to raise the periapsis as well.
- **De-orbit**: press `T` (retrograde hold), wait for the vehicle to turn around, then burn until the periapsis drops below the ground. An orange predicted trajectory and a red predicted impact point appear on the map.

### Returning to Earth (Soyuz MS)

1. In orbit press `T` for retrograde hold; after the turn-around press `Space` to start the service-module main engine and `Z` to burn, lowering the periapsis to 0–50 km, then `X` to cut off.
   The KTDU-80 main engine produces only 2.95 kN, so this burn takes a minute or two (you can use 5× time warp).
2. Press `Space` to **jettison the service module and orbital module**. They have no thermal protection at all; re-entering with them burns them up at about 70 km.
3. Point the heat shield forward in one of two ways (entering the atmosphere top-first or sideways burns the vehicle up):
   - Keep **retrograde hold** (`T`): the shield faces the flow, no lift — ballistic re-entry, peak g-load about 8 g;
   - Press `Y` for **trimmed re-entry**: the capsule's centre of mass is offset from the axis (an estimated 5.6 cm in the game), so it trims at an angle of attack of about 17° during re-entry, lift-to-drag ratio about 0.27.
     With lift up (bank 0°) the g-load is about 5 g, but you fly farther and are heated longer.
     `Q` / `E` change the bank angle: banking left / right shifts the impact point sideways; beyond about 100° of bank the lift points down and the g-load exceeds the structural limit.
4. Use `.` to speed time up while coasting to the atmosphere. Once re-entry starts the time warp is limited to 10× automatically; the "Thermal protection" panel on the right shows heat flux, temperatures and the ablator remaining.
5. When you have descended to about 10 km and the hint says "Subsonic reached", press `G` to deploy the parachute: first the drogue, then the main parachute opens automatically, and you land at about 7 m/s.
   Deploying while supersonic tears the parachute; without a parachute the capsule hits the ground at over a hundred metres per second. The real Soyuz fires its soft-landing engines 1 m above the ground; this is not modelled in the game.
6. After the main parachute has opened you can press `H` to **jettison the heat shield**: the capsule becomes about 300 kg lighter and the landing speed drops from about 7.0 to 6.7 m/s.
   The shield can only be jettisoned after re-entry is over — if it is dropped too early, the exposed capsule floor structure has no thermal protection at all and burns up in the upper atmosphere.

The harder the de-orbit burn, the steeper the re-entry angle and the greater the g-load (above about 14 g in a ballistic re-entry the spacecraft breaks up); an insufficient burn lands you farther away and heats you longer.

The Mercury capsule also has a parachute: after engine cut-off press `Space` to separate, and press `G` after it has fallen to subsonic speed. Its centre of mass is on the symmetry axis, so it is a ballistic capsule without a trimmed re-entry mode.

## Project structure

```
src/
  game/                 Physics and simulation (pure TypeScript, no React / Three dependency)
    physics/              Constants, maths, reference frames, gravity, ephemeris, atmosphere, aerodynamics and trim, propulsion, integration, attitude and pointing, orbits and launch azimuth, aerodynamic heating and thermal protection
    vehicles/             Vehicle type definitions, performance analysis, configuration-dependent computations
    simulation/           Simulator, fixed-step clock, message protocol, snapshot interpolation, trajectory prediction, start conditions, test pilots
    telemetry/            Telemetry derivation, thermal history, flight recorder
    interplanetary/       Approximate planetary ephemeris, Lambert solver, interplanetary transfers and launch-window search, gravity-assist routes; testing/horizons holds the JPL Horizons reference data
    missions/             Mission evaluation, scoring, progress and unlocks, flight log, launch guidance (pure logic that only reads telemetry)
  data/                 Game content data: rocket catalogue, launch sites, surface materials, mission catalogue, knowledge-base articles and celestial-body reference data
  workers/              Physics thread entry point and main-thread client
  stores/               Zustand state, career save and simulation runtime (connects the physics thread, mission evaluation, UI and rendering)
  rendering/            3D rendering (React Three Fiber)
    core/                 Render-space conversion, per-frame state, frame driver
    earth/                Planet shaders, visual atmosphere model, textures
    launchpad/            Launch-site ground and launch pad
    rockets/              Procedural rocket models, separated bodies, exhaust plumes
    sky/                  Starfield, lighting
    cameras/              Camera pose computation and control
    orbital-map/          Orbit map: orbit lines, predicted trajectory, apsis and impact markers
    effects/              Re-entry glow, parachutes, and the "physical quantity → appearance" mapping functions
  components/           DOM interface: main menu (missions, free flight, rocket design, flight log, launch windows, knowledge base), flight HUD (mission strip, navball, pointing modes, thermal-protection panel, map legend, hints, result panel), common controls
  app/                  Application root component
  utils/                Display formatting
tests/e2e/              Playwright end-to-end tests
docs/screenshots/       Documentation images
docs/en/                English documentation
```

Unit tests live next to the modules they test (`*.test.ts`).

## Documentation

All documents exist in Chinese (repository root) and English (`docs/en/`).

| Document | Contents |
| --- | --- |
| [ARCHITECTURE.md](./docs/en/ARCHITECTURE.md) ([中文](./ARCHITECTURE.md)) | System layers, module dependencies, threading model, data flow, rendering pipeline |
| [PHYSICS.md](./docs/en/PHYSICS.md) ([中文](./PHYSICS.md)) | Physics models, formulas, parameters, range of validity and accuracy limits |
| [GAME_DESIGN.md](./docs/en/GAME_DESIGN.md) ([中文](./GAME_DESIGN.md)) | Gameplay, missions, controls and interface design |
| [ROADMAP.md](./docs/en/ROADMAP.md) ([中文](./ROADMAP.md)) | The seven development stages and the implementation status of each feature |
| [TASKS.md](./docs/en/TASKS.md) ([中文](./TASKS.md)) | Current tasks, completed tasks and backlog |
| [TESTING.md](./docs/en/TESTING.md) ([中文](./TESTING.md)) | Test methods, measured results and known issues |

## Tech stack

React 19 · TypeScript 6 (strict) · Vite 8 · Three.js + React Three Fiber + Drei · Zustand · Tailwind CSS 4 ·
Vitest · Playwright

## Asset sources

- Earth imagery (daytime, night lights, water mask, clouds): derived from the NASA Blue Marble / Black Marble series
  (NASA Earth Observatory, public domain), taken from the MIT-licensed example assets of
  [three-globe](https://github.com/vasturiano/three-globe), with the format and channels converted.
- The rocket, engine and spacecraft 3D models are procedural models generated by this project from real vehicle parameters (the satellite payloads are fictional); launch sites use approximate real-world latitudes and longitudes.

## License

[Apache License 2.0](./LICENSE)

## Advanced orbital mission: geosynchronous communications satellite

Unlocked after completing "First orbit", or by enabling "Unlock all missions" in the menu. It uses the Atlas V 401 from Cape Canaveral. The parking-orbit inclination is about 28.5°, which has to be removed at the apoapsis together with circularisation. The satellite (1.8 t, fictional) has no engine; its mass is set to what the Atlas V 401 plus Centaur can deliver directly to GEO.

1. At about 100 m/s tap D to tilt about 1° east, release, and use prograde hold. When the g-load exceeds 5 g near the end of the core stage, press ↓ to reduce the throttle; jettison the fairing above 100 km after staging. Adjust the pitch of the upper stage by the instruments and cut off once the periapsis is above 150 km; confirm the parking orbit.
2. Press M, expand "Maneuver planning" and choose "GTO injection". Purple is the instantaneous manoeuvre preview and green is the target reference orbit. You can also double-click the cyan orbit to pick a node, or enter a delay and prograde / radial / normal increments.
3. Click "Point at manoeuvre direction" and start the burn half of the predicted burn duration early. Time warp drops to 5× automatically near the node; use 1× for fine cut-off. A finite-duration GTO burn has errors: if the remaining Δv is near zero while the apoapsis is still low, burn a little more prograde until about 35793 km, then cut off and confirm the GTO.
4. Clear the old node and choose "Equatorial circularisation". It combines circularisation and the inclination change at the higher equatorial node. Burn the same way, and check the actual orbit after cut-off; continue to correct with apoapsis circularisation, synchronous-altitude correction or a custom node.
5. GEO requires a period error ≤ 120 s, eccentricity ≤ 0.002, inclination ≤ 0.2°, and a predicted sub-satellite longitude swing over one sidereal day ≤ 1°. Hold after cut-off for 10 s to confirm, then deploy, and confirm the GEO after the deployment impulse. The satellite has no engine and cannot be corrected after deployment.

10000× and 100000× are supported in vacuum with the engine off, a stable attitude and no separated bodies; the atmosphere model extends to 1000 km, and low orbits are still integrated step by step, up to 1000×.
The ground track on Earth includes its rotation. In Map views, select Hide Earth to see and double-click the far side of the cyan orbit. Select Show Earth to restore the globe and ground track.
Manoeuvres are only planned and pointed at; the player is responsible for burning, cutting off and correcting. Manoeuvre planning, the geosynchronous satellite mission, the rocket design workshop and telemetry review are available in both Chinese and English.

When a node is created or modified, the map automatically re-frames to fit the current orbit and the manoeuvre preview; afterwards you can still drag and zoom manually.

The RL10C-1 of the Centaur cannot be throttled (minimum throttle 100%). For fine tuning, click "Burn 0.1 s" or "Burn 0.02 s" repeatedly in the manoeuvre panel and check the remaining Δv and the actual period after each one; point at the manoeuvre direction before burning.

## Rocket design and historical telemetry (stage 7 in progress)

Enter "Rocket design", choose a built-in template, adjust the modules, count and order of the propulsion stages, choose a payload with the same interface, and name it. After saving, click "Use for free flight" and go to the launch pad. The designer shows mass, sea-level thrust-to-weight ratio, per-stage burn time and ideal Δv in real time. An insufficient thrust-to-weight ratio only triggers a warning; thrust is never raised automatically. Up to 20 blueprints, with JSON import/export for backup; missions still use the fixed built-in vehicles.

When a flight ends or you leave it, telemetry samples and events are saved separately. Go to "Flight log" → "View telemetry curves" and drag the time axis or play back; you can also export the data. Each curve is normalised on its own and points are read off by linear interpolation; this is not a 3D replay or a resume-mid-flight feature. Clearing the flight log also clears these curves. Disabled storage, insufficient space and corrupted saves all produce warnings.
