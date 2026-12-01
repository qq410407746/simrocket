# Task List

[简体中文](../../TASKS.md)

> Stage 7 in progress (2026-11-17): group 1 (rocket design and saves) has been accepted; 824 unit tests and 11 related browser tests pass. See the [group 1 report](./stage-7-group-1-report.md) and the [implementation plan](./stage-7-plan.md).

## Current stage

**Stage 7 in progress: rocket design and saves first.**

## Done (stage 5)

### Game logic (`game/missions`, pure logic, no React dependency)
- [x] `tracker`: mission evaluation — reach an altitude, reach orbit (requirements satisfied continuously for 10 s after cut-off), capsule landing; bonus objectives; failure reasons; early detection of propellant exhaustion
- [x] `scoring`: scores converted linearly from flight metrics, grades S / A / B / C / F
- [x] `career` / `logbook`: mission progress, unlock relations, flight-log entries, validation when a save is read back
- [x] `guidance`: launch azimuth → key combinations; steering to lower / raise / left / right / increase / decrease inclination
- [x] `physics/orbital/launch`: relation between launch azimuth and inclination, correction for Earth rotation
- [x] `telemetry/flightRecorder`: fixed-capacity flight recorder whose sampling interval doubles when full
- [x] `data/missions`: seven missions, scoring thresholds calibrated on measured flights of the test pilot

### Interface and save
- [x] Three main-menu tabs: Missions (list + briefing), Free flight, Flight log; "Unlock all missions" switch
- [x] In-flight mission strip: objective status and current readings, expandable flight steps
- [x] Result panel: grade, total score, individual scoring items, statistics, flight-recorder curves; "Next mission / Fly again / Continue flying"
- [x] Operation hints that change with the mission: launch direction, inclination correction, when to cut off, orbit confirmation, de-orbit
- [x] Career save (LocalStorage): mission progress, best results, flight log

### Test pilots (for testing, not game features)
- [x] `HandFlownPilot`: any launch direction (eight keyboard directions), corrects inclination with the heading in flight
- [x] `SuborbitalPilot`, `ReturnPilot`: suborbital flight and return from orbit

### Tests and documents
- [x] Unit tests 490 → 569 (mission evaluation, scoring, unlocks, log, save validation, launch azimuth, recorder, success and failure paths of seven missions, mission hints)
- [x] End-to-end tests 22 → 26 (mission menu, complete game loop, mission failure and re-flight, free-flight log)
- [x] Seven documents updated

## Done (addition after stage 4: trimmed re-entry and heat-shield jettison)

- [x] `physics/aerodynamics/trim`: trim angle of attack from the lateral centre-of-mass offset (Newtonian spherical-cap model)
- [x] Pointing mode "trimmed re-entry" (`Y`); bank angle (`Q` / `E`, `setBankAngle`); trajectory prediction follows
- [x] Capsule side wall heated as a cone: when the angle of attack is smaller than the half-cone angle, the side wall is in the lee of the shield
- [x] Heat-shield jettison (`H`): weight reduction, centre of mass moves up, capsule floor structure exposed, shield becomes a separated body
- [x] Unit tests 451 → 490; end-to-end tests 21 → 22

## Done (stage 4)

### Physics
- [x] `physics/aerodynamics`: axial + normal body forces, lift derived from them; normal-force correction for blunt bodies at small angles of attack
- [x] `physics/thermodynamics/heating`: Sutton–Graves stagnation heat flux, rarefied-flow cap, hot-wall correction, radiation, distribution of heat flux over three thermal zones
- [x] `physics/thermodynamics/thermalZone`: two-node lumped heat-capacity model (convection, radiation, conduction, ablation), failure criteria, automatic subdivision of large steps
- [x] `data/materials`: surface materials; thermal parameters, structural limits, parachutes and touchdown limits of each component

### Simulator
- [x] Force model changed to the aerodynamic resultant (drag + lift + parachute)
- [x] Ownership and state continuity of three thermal zones as the configuration changes; thermal state advanced each step
- [x] Thermal failure and structural failure (g-load, dynamic pressure, lateral aerodynamic load) → in-air break-up, with the cause in the result
- [x] Parachutes: drogue → main, deployment conditions, tearing and burning, attitude under the canopy
- [x] Time-warp limits during re-entry heating and after parachute deployment

### Rendering and interface
- [x] Re-entry plasma glow, glowing heat shield, parachutes (all driven by physical quantities)
- [x] Thermal-protection monitor panel; parachute button and `G` key; operation hints covering the whole return; flight result panel with causes explained

### Tests and documents
- [x] Unit tests 357 → 451; end-to-end tests 18 → 21

## Done (stage 3)

### Physics
- [x] `physics/orbital/elements`: state vector ↔ orbital elements (ellipse / parabola / hyperbola, conventions for singular cases), apsides, period, time to apsides
- [x] `physics/orbital/kepler`: analytic propagation of the universal-variable Kepler equation (Stumpff functions, Newton iteration with bracketing)
- [x] `physics/orbital/accuracy`: numerical error standard for the two-body problem; tests comparing RK4 (0.02 s) with the analytic solution
- [x] `physics/orbital/sampling`: orbit-curve sampling (closed ellipse, suborbital arc, open orbit)
- [x] `physics/attitude/pointing`: six auto-pointing directions, angular-rate commands with feed-forward

### Simulator
- [x] Auto-pointing connected to the attitude channel (`setAttitudeMode`); manual input has priority; returns to manual after the flight ends
- [x] Trajectory prediction: adaptive-step propagation on a copy of the state (with drag), impact point; follows the current pointing mode; published at about 2 Hz
- [x] `startConditions`: initial state starting from a 200 km low Earth orbit
- [x] Staging command: if the current stage carries propellant but is not enabled, enable it first
- [x] Telemetry: orbital readings and orbit-state classification

### Rendering
- [x] `map` camera mode and automatic framing
- [x] The planet shader outputs depth (written only in map mode), so orbit lines are correctly occluded by the Earth
- [x] Orbit map: current orbit, predicted trajectory, apoapsis/periapsis and impact markers
- [x] Navball: normal / anti-normal / radial-out / radial-in markers

### Interface
- [x] Orbital readings in the telemetry panel (state, apoapsis/periapsis, time to apsides, inclination, eccentricity, period)
- [x] Pointing-mode buttons and shortcuts (`R` / `T`); map shortcuts (`M`, `5`); map legend and predicted impact point
- [x] Main-menu "Starting point": launch pad / low Earth orbit
- [x] Staged operation hints (turn, prograde hold, upper-stage pitch, reaching orbit, coasting to apoapsis, orbit stable, de-orbit warning)
- [x] Flight phase shows "Coasting in orbit / Escape orbit"

### Tests and documents
- [x] Unit tests 262 → 357 (orbital elements, Kepler propagation, error standard, pointing, prediction, start conditions, manual flight procedure, operation hints, map framing, occlusion)
- [x] End-to-end tests 14 → 18 (starting from orbit, orbit map, prograde burn, retrograde de-orbit landing at the predicted location)
- [x] Seven documents updated

## Done (stage 2)

### Physics
- [x] `physics/atmosphere`: USSA76 standard atmosphere (analytic 0–86 km, table interpolation 86–1000 km)
- [x] `physics/aerodynamics`: Mach-correction curve, angle-of-attack dependent effective drag area, dynamic pressure
- [x] `physics/integration`: RK4 integrator (scalar, zero allocation)
- [x] `physics/attitude`: simplified attitude model (angular-rate command, first-order response, exponential-map integration)
- [x] `vehicles/configuration`: mass/centre of mass of the current configuration, active propulsion units, aerodynamic properties, remaining Δv

### Simulator
- [x] Free flight: gravity + thrust (varying with ambient pressure) + drag, propellant consumption
- [x] Hold-down release and lift-off decision; when thrust is insufficient it stays on the pad and keeps burning
- [x] Split integration when propellant runs out within a step; bisection to find the ground-contact time; landing/destruction decision
- [x] Staging, payload-engine ignition, fairing jettison (momentum conserving, centre of mass continuous)
- [x] Ballistic simulation of separated bodies
- [x] Time-warp limits with per-step checks
- [x] Flight statistics, flight results, flight events
- [x] `initialState`: start from any flight state (for tests and later missions)
- [x] Protocol extensions: `setThrottle` / `setAttitudeInput` / `stage` / `jettisonFairing` / `flightEvents`

### Rendering
- [x] Models organised in separable units: upper-stage nozzle, interstage, fairing halves, satellite
- [x] Unified vehicle / separated-body assembly (`VehicleAssembly`)
- [x] Exhaust plume (driven by thrust and ambient pressure) and plume lighting
- [x] Snapshot interpolation does not cross staging discontinuities; separated-body interpolation
- [x] Flight-view principal point moved up (projection offset synchronised with the planet shader)

### Interface
- [x] Keyboard flight control and key reference
- [x] Navball (attitude, prograde/retrograde markers, switch between surface/orbital velocity)
- [x] Flight control bar: ignition/staging, throttle, fairing jettison; time-warp limit hint
- [x] Telemetry: thrust, thrust-to-weight, remaining Δv, dynamic pressure, Mach number, angle of attack, downrange, mission time
- [x] Operation hints, event log, flight result panel, relaunch

### Tests and documents
- [x] Unit tests 158 → 262 (atmosphere, drag, RK4, attitude, flight dynamics, events, staging, rate limits, complete ascent flight)
- [x] End-to-end tests 9 → 14 (ignite and lift off, attitude and throttle, cut-off crash and relaunch, staging, fairing jettison)
- [x] Seven documents updated

## Done (stage 1)

Project setup, physics core skeleton, simulator and Worker, basic 3D scene, main menu and HUD. See the git history and ROADMAP.md.

## Stage 6 implementation and acceptance

- [x] Analytic propagation integrated into SimulationHost, supporting 10000× / 100000×; safe boundaries fall back to numerical integration
- [x] Single-node three-component planning, double-click picking, preview, navball marker and manoeuvre-direction hold
- [x] Sphere and plane ground tracks, target orbits
- [x] GTO, apoapsis circularisation, equatorial inclination change and synchronous-altitude correction drafts
- [x] GSO and GEO judged separately, including the longitude swing over the next sidereal day
- [x] Satellite deployment, using the conservative separation process; GEO confirmed before and after deployment separately
- [x] Full physics-pilot flight; continuous confirmation of short burns and protection against illegal values
- [x] Full browser mission and regression acceptance, screenshot review, final Chinese report
- [x] Stage 6 code and report committed to feature/001 (remote synchronisation is whatever git state shows)
- [ ] Optional shock-layer radiative heating (not part of the required acceptance of this stage)

## To confirm / decisions needed

- **Missions and scoring thresholds need a human play-test.** All eight missions have only been flown by programmatic pilots (they read only the instruments and press only keyboard keys, but they are still not human);
  the full GEO browser flow of stage 6 passed with a score of 100 S. Please play through them and tell me: which missions are too hard or too easy, whether the scoring is reasonable,
  whether the hints are sufficient. The scoring thresholds are currently set so that a crude programmatic flight gets around an A.
- **Keys for oblique launches are "oblique".** The game has no roll programme, so the vehicle does not roll by itself to align with the launch azimuth: flying north-east, lowering the nose is `W + D`
  and turning the heading north is `W + A`. The "orbit at a given inclination" mission is therefore more awkward than the others. Possible improvement: roll automatically to the launch azimuth after lift-off
  (you said earlier not to add automatic roll for now, so it was not done), or choose a target inclination whose key directions are natural. Your decision.
- **The rocket and launch site are fixed in mission mode.** The core loop in the design document has "choose or design a rocket → set launch parameters";
  at present this step exists only in "Free flight". Whether missions should also allow changing rocket / launch site (the scoring thresholds would need adjusting) is your decision.
- **Crew g-load as a scoring item** (not a failure condition), implemented as proposed last time. A ballistic re-entry (about 8 g) scores 0 on the g-load item in "Crewed capsule return".
- ~~The Δv margins of the rocket catalogue are too large~~: after replacing the rockets with real ones at your request on 2026-11-20, the margin is determined by real parameters — Soyuz-2.1a has only one or two hundred m/s left after reaching orbit,
  and the "propellant margin" scoring thresholds were reset to the new measured values (PHYSICS.md 22.5). The synchronous satellite was changed to 1.8 t, set according to the capability of the Atlas V 401.
- Quantities that could not be found for the real rockets are estimated (A-7 vacuum specific impulse, Soyuz capsule centre-of-mass offset, parachute area, fairing mass, etc.; see PHYSICS.md section 27).
  If you have more reliable data you can replace these estimates; the scoring thresholds then need to be re-calibrated by test flights.
- Real-hardware performance: the mission UI (mission strip, the two curve charts on the result panel) has not been tested on a real GPU. The curve charts are drawn only once when the result appears.

## Technical debt

- [ ] WebGL context-loss recovery
- [ ] Real-world Safari compatibility testing
- [ ] Touch gestures
- [ ] Share one WebGL context between the navball and the main scene (decide from real performance data)
- [ ] The launch-pad tracking camera is reduced to a small dot once the rocket flies away; needs telephoto tracking
- [ ] The night launch site has no lighting
- [ ] After lift-off the navball horizon is vertical (no roll programme); for now the player rolls 90° manually or controls pitch with A/D directly; for oblique launches the keys are oblique too
- [ ] Orbit map: on near-circular orbits the apoapsis/periapsis marker positions are unstable; markers may overlap
- [ ] The orbit map reallocates the sampling array every frame (about 6 KB); could reuse a buffer
- [ ] In-air break-up has no imagery (the vehicle simply disappears); jettisoned stages do not burn up
- [ ] The follow camera is too close under the parachute and the canopy cannot be seen; could pull the camera back automatically after deployment
- [ ] The thermal-protection panel needs scrolling to see the curves in windows shorter than 800 px (more so with a three-stage rocket)
- [ ] The manually flown test pilot oscillates at a reaction interval of 8 s (a limitation of the test rule, no effect on the game)
- [ ] "Continue flying" on the result panel (mission completed mid-flight) has no browser end-to-end test, only unit tests of mission state
- [ ] After returning from a mission to the main menu, the "Free flight" tab has the rocket and launch site used by the mission selected
- [x] Flight curves saved to IndexedDB with telemetry review; log summaries stay in LocalStorage
- [ ] Mid-flight physics save and 3D replay
- [ ] The navball has no target marker for trimmed re-entry and no launch-azimuth marker

## Stage 7 group 1: rocket design and saves

- [x] Pure blueprint validation, module combination, conservative structural limits and per-stage performance
- [x] Design interface, reordering/adding/removing, blueprint saving and import/export, free test flight
- [x] App/rendering/HUD resolve custom models uniformly; mission vehicles stay unchanged
- [x] IndexedDB telemetry and event saving, validation of corrupted archives, time-axis review
- [x] Real-propellant-consumption lift-off test of a blueprint, storage failure and bad-backup checks
- [x] Browser acceptance, screenshots, report and commit for this group (remote synchronisation is whatever git state shows)
- [ ] Autopilot, expert physics, mid-flight physics save, 3D replay and other stage-7 items

## Knowledge base (2026-11-24)

- [x] Seven articles: basic physics, rocket equation, orbital elements, first/second/third cosmic velocities, Earth, Moon, Mars (Chinese and English)
- [x] Numbers in the text are computed live with the game's constants and formulas (`src/data/wiki.ts`); Moon and Mars reference data carry sources (`src/data/celestialBodies.ts`)
- [x] Rocket-equation calculator, circular-orbit calculator (Earth/Moon/Mars), ideal-Δv table of the game's rockets
- [x] Main-menu "Knowledge base" tab; the selected article is kept after a refresh
- [x] Unit tests (both languages complete, derived values agree with the sources) and browser tests
- [ ] Simulation of the Moon and Mars (gravity, landing, interplanetary transfers) is still not implemented

## Interplanetary launch-window calculator (2026-11-24)

- [x] `game/interplanetary`: JPL approximate ephemeris (Table 1 / Table 2a+2b), universal-variable Lambert solver, patched-conic departure and arrival Δv, departure asymptote declination
- [x] Window search (find the optimum in each synodic period and refine the grid), window width, flight-time cap and a "hugging the cap" flag; porkchop grid
- [x] Main-menu "Launch windows" tab: destination, start year, number of years to search, arrival mode, maximum flight time; window list, best trajectory, clickable porkchop plot; Chinese and English
- [x] Unit tests (textbook examples, dates of opposition, real mission launch dates, synodic periods) and browser tests
- [x] Gravity assist: powered-flyby model, multi-leg Lambert routes, preset and custom routes, random sampling + simplex optimisation (background thread), flyby table and heliocentric trajectory diagram
- [x] Point-by-point comparison with JPL Horizons (ephemeris 2000–2050; Mars/Venus/Jupiter 2026 window porkchop plots); checked against the real Voyager 1/2 flybys
- [x] Decided not to implement deep-space manoeuvres and multi-revolution Lambert solutions; they are introduced in the knowledge-base "Orbital showcase" instead (2026-11-24)
- [ ] Interplanetary flight itself (heliocentric integration, gravity and landing on other planets) is not implemented yet

## Knowledge-base "Orbital showcase" (2026-11-24)

- [x] New category "Orbital showcase": gravity assist, Voyager's Grand Tour, multi-revolution Lambert solutions and resonant orbits, deep-space manoeuvres (Chinese and English)
- [x] Voyager showcase: recomputed with real dates in the game model, shown side by side with JPL Horizons turn angles and closest-approach distances, with a heliocentric trajectory diagram
- [x] Real mission dates (Galileo, Cassini, MESSENGER, Juno) taken from Wikipedia with sources cited
- [x] Fixed `propagateKepler` diverging on heliocentric hyperbolas over short time spans, with a regression test

## Performance review (2026-11-25)

- [x] Benchmark `npm run bench` (`src/bench/`) and CPU profiling to locate hot spots
- [x] Lambert solving changed to Newton iteration with bracketing (iterations about 40 → 7)
- [x] The Earth ephemeris of the same departure day is computed once in window search and porkchop; flyby periapsis solving stops once the precision is reached
- [x] `length` / `distance` use √(x²+y²+z²) instead of Math.hypot; radiative heating uses multiplication instead of ** 4, ** 1.5
- [x] Burn steps refresh only the mass (aerodynamic properties and vehicle height depend only on which stages are attached); when a step burns completely without depletion the propulsion configuration is not fetched again
- [x] Direct window search moved to a background thread (sharing `interplanetary.worker.ts` with gravity-assist routes); a new request terminates the old computation
- [x] Tried and reverted: on-demand loading of launch windows and knowledge base (no measurable first-paint improvement, see TESTING.md)
