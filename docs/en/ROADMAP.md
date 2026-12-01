# Development Roadmap

[简体中文](../../ROADMAP.md)

> Stage 7 in progress (2026-11-20): group 1 (rocket design and saves) has been accepted; the game catalogue has been replaced with three real rockets (Mercury-Redstone, Soyuz-2.1a, Atlas V 401) and parallel boosters were added. See the [group 1 report](./stage-7-group-1-report.md), the [implementation plan](./stage-7-plan.md) and section 27 of PHYSICS.md.

Status marks: ✅ implemented and tested　🟡 partially implemented　⬜ not implemented

> Last updated: stage 7 group 1 accepted, stage 7 as a whole in progress. This file describes only the true state; features marked ⬜ do not exist in the code, and the corresponding controls in the interface are disabled or show "—".

## Stage overview

| Stage | Goal | Status |
| --- | --- | --- |
| 1 | Project initialisation and basic scene | ✅ Done |
| 2 | Basic rocket physics: lift-off, thrust, drag, staging, basic flight control | ✅ Done |
| 3 | Orbital dynamics: orbital elements, prediction, orbit map, reaching orbit | ✅ Done |
| 4 | Atmosphere and thermal protection: heat flux, temperature, ablation, structural failure, re-entry | ✅ Done |
| 5 | Mission system: suborbital / low Earth orbit / polar orbit / return, scoring, tutorials | ✅ Done |
| 6 | Advanced orbital missions: GTO / GSO / GEO, manoeuvre planning | ✅ Implemented and accepted |
| 7 | Game polish: rocket design, autopilot, saves, settings, performance | 🟡 Rocket design and saves first |

## Stage 1: Project initialisation and basic scene ✅

Acceptance criterion: after running the project, the Earth, a rocket and basic flight instruments can be seen in the browser. — Achieved.

Project setup, physical constants and maths library, four reference frames, time and ephemeris, two-body gravity, engine performance equations, vehicle data structures and performance analysis,
simulator skeleton (fixed step, Web Worker, protocol, interpolation), 3D Earth and atmosphere, starfield, procedural rocket and launch site,
four cameras, floating origin, main menu and flight HUD, time control, local save (selected rocket / launch site / graphics quality).

## Stage 2: Basic rocket physics ✅

Acceptance criteria:

- The player can ignite manually and make the rocket lift off the ground. — **Achieved** (end-to-end test "ignite and lift off")
- The flight trajectory is determined by physics. — **Achieved** (RK4 integration; the scripted pilot can put two of the three rockets into low Earth orbit)
- After the engine is shut down, the rocket keeps moving under gravity and drag. — **Achieved** (unit tests and the end-to-end test "after cut-off … finally crashes")

| Item | Status | Notes |
| --- | --- | --- |
| Earth gravity (varying with altitude) | ✅ | Two-body point-mass gravity |
| Atmosphere model | ✅ | USSA76, 0–1000 km |
| Rocket mass, propellant consumption, centre-of-mass change | ✅ | One-dimensional centre-of-mass model |
| Engine thrust (varying with ambient pressure), throttle, minimum throttle | ✅ | Steady-state model, no start-up transient |
| Air drag | ✅ | Velocity relative to the rotating atmosphere; Mach correction; angle-of-attack dependent effective area |
| RK4 integration, fixed step | ✅ | Fourth-order convergence and energy conservation are tested |
| Hold-down release and lift-off decision | ✅ | Stays on the pad when thrust is insufficient |
| Event detection for propellant depletion and ground contact | ✅ | Results independent of step size |
| Rocket attitude and basic flight control | 🟡 | **Simplified model**: angular-rate command + first-order response + attitude hold; no torques, no aerodynamic stability |
| Staging, fairing jettison | ✅ | Momentum conserving; separated bodies keep being simulated and rendered |
| Control commands (keyboard + HUD) | ✅ | Ignition/staging, throttle, attitude, fairing jettison |
| Time-warp limits | ✅ | 5× with engine burning/control input, 10× in dense atmosphere |
| Telemetry: thrust, thrust-to-weight, remaining Δv, dynamic pressure, Mach number, angle of attack, downrange | ✅ | |
| Navball | ✅ | Attitude + prograde/retrograde/normal/radial markers (completed in stage 3); the manoeuvre-node marker belongs to stage 6 |
| Engine exhaust plume | 🟡 | Appearance model driven by thrust and ambient pressure; no smoke/particles |
| Staging animation | 🟡 | Separated bodies move by physics; no pyrotechnic-separation effects |
| Flight result panel, event log, operation hints | ✅ | |
| Moment of inertia, aerodynamic moments | ⬜ | Not needed by the simplified attitude model; moved to stage 7 (expert difficulty) |
| Lift, structural failure, parachutes | ✅ | Implemented in stage 4, see below |

## Stage 3: Orbital dynamics ✅

Acceptance criteria:

- The player can reach a stable low Earth orbit by operating the rocket. — **Achieved**: a test pilot that reads only the instruments and performs only crude keyboard-style control
  flew the rocket into an orbit with periapsis above 150 km following the procedure in the README (at that time with the fictional Frontier 1 and Zenith 3; since 2026-11-20 with real rockets — Soyuz-2.1a and Atlas V 401 also reach orbit, see PHYSICS.md 22.5), and it is insensitive to control errors
  (PHYSICS.md 22.2); after reaching orbit, one more revolution shows no periapsis decay. After stage 3 the project owner flew it on real hardware and reported good handling
  (no specific flight data were recorded).
- The orbit map shows the orbit shape correctly. — **Achieved**: the orbit on the map is drawn analytically from the osculating elements of the current (r, v) (unit tests verify that sampled points satisfy the orbit equation and lie in the orbital plane);
  end-to-end tests verify that the map opens, draws content, and that the readings agree with theory.
  In the development environment the picture was only inspected visually under GPU-less software rendering (see docs/screenshots); on the project owner's hardware the frame rate was 144 FPS.
- The two-body model without thrust or drag meets the pre-defined numerical error standard. — **Achieved** (PHYSICS.md section 15:
  position error over one low-Earth-orbit revolution at most 1 mm, measured about 10⁻⁶ m).

| Item | Status | Notes |
| --- | --- | --- |
| 3D orbit computation | ✅ | RK4 translational integration from stage 2; stage 3 adds comparison against analytic solutions |
| State vector ↔ orbital elements (a, e, i, Ω, ω, ν) | ✅ | Ellipse, parabola, hyperbola; singular cases of circular and equatorial orbits have explicit conventions and tests |
| Periapsis, apoapsis, period, time to apsides | ✅ | Shown in the telemetry panel (with inclination and eccentricity); a, e, i, Ω, ω, ν shown in the map legend; orbit-state classification (suborbital / periapsis inside the atmosphere / in orbit / escape) |
| Kepler analytic propagation | ✅ | Universal-variable method; used to verify the integrator and to compute times. It now also advances the simulation state during safe vacuum coasting |
| Numerical error standard for the two-body problem | ✅ | `orbital/accuracy.ts` + tests |
| Orbit prediction | ✅ | The physics thread propagates numerically (with drag) on a copy of the state, giving the predicted trajectory and impact point; assumes no further burns and unchanged pointing mode |
| Orbit map | 🟡 | Earth, current orbit, predicted trajectory, apoapsis/periapsis, impact point, vehicle position, readings of the six orbital elements; the Earth occludes the orbit correctly. Target reference orbit, manoeuvre preview, nodes, ground track and double-click picking now exist; predicted encounters are not implemented |
| Gravity turn | ✅ | Prograde hold follows the relative airflow (zero angle of attack) below 50 km; the player only supplies the initial tilt |
| Orbit insertion | ✅ | Manual (pitch controls the vertical speed); staged operation hints. No automatic insertion |
| Orbit circularisation | ✅ | Enable prograde hold before the apoapsis and burn; tests agree with Hohmann theory |
| Auto-pointing: prograde / retrograde / normal / anti-normal / radial out / radial in | ✅ | Only holds attitude, never burns or cuts off for the player; stage 6 adds the manoeuvre direction |
| Orbit-direction markers on the navball | ✅ | Six markers, using the same direction definitions as auto-pointing |
| Basic time warp | ✅ | 1×–1000× (already present in stages 1 and 2); auto-pointing does not limit the rate. At 1000× a low-Earth-orbit revolution takes about 5 s |
| Start from low Earth orbit | ✅ | A starting point selectable in the main menu (200 km circular orbit), for practising orbital manoeuvres; not in the original plan, added as a beginner's aid |
| High-warp coasting in orbit via analytic propagation | ✅ | Up to 100000× in safe vacuum intervals; conservative rate reduction at atmosphere, thrust, control, separated-body and node boundaries |
| Ground track | ✅ | Earth surface and latitude–longitude grid plane map; next revolution, including rotation |
| J2 and other orbital perturbations | ⬜ | Stage 7 (expert difficulty). At present the orbital plane is fixed in inertial space |

## Stage 4: Atmosphere and thermal protection ✅

Acceptance criteria:

- Different re-entry speeds, angles and thermal-protection parameters should produce different physical results. — **Achieved**: comparison tests over re-entry angles of 0.8°–6°, speeds of 7.8–11 km/s,
  ablator thickness and heat-shield curvature radius (PHYSICS.md 22.4); outcomes include safe landing, break-up from g-load, heat-shield burn-through and skipping out of the atmosphere.
- The player can observe real-time heat flux and temperature changes. — **Achieved**: the thermal-protection panel shows heat flux, surface/internal temperature, accumulated heat load, ablator remaining,
  failure risk, and time curves of heat flux and temperature; an end-to-end test checked that panel readings agree with the physical state.
- Reasonable re-entry conditions can return successfully. — **Achieved**: de-orbit → separate the propulsion stage → re-enter with the shield forward → deploy the parachute → land at about 8 m/s;
  a unit test and a browser end-to-end test each run through it once.
- Dangerous re-entry conditions can cause thermal-protection failure. — **Achieved**: wrong attitude (capsule top first, sideways), not separating the propulsion stage, or too high a speed all burn the vehicle up;
  a browser end-to-end test covers "capsule top first burns up".

Correspondence with the seven outcomes listed in design document 3.5:

| Outcome | Status | Notes |
| --- | --- | --- |
| Normal re-entry and safe landing | ✅ | Ballistic re-entry about 8 g, parachute landing about 8 m/s |
| Too high a re-entry speed causes thermal-protection failure | ✅ | At 11 km/s a low-Earth-orbit-class shield burns through. No shock-layer radiative heating, so high-speed results are optimistic |
| Too steep a re-entry angle causes excessive g-load | ✅ | Above 5° the 14 g structural limit is exceeded and the vehicle breaks up. This is a structural limit; crew g tolerance is not judged separately |
| Too shallow a re-entry angle: skip re-entry or failing to descend as expected | 🟡 | Skips out above circular-orbit speed; a ballistic capsule at low-Earth-orbit speed only "lands farther and is heated longer" and does not skip out (that requires lift) |
| Excessive dynamic pressure damages the structure | ✅ | Two limits: dynamic pressure and lateral aerodynamic load |
| Insufficient thermal protection burns up the vehicle | ✅ | Three failures: surface overheating, ablator burn-through, structure heat soak |
| Insufficient deceleration crashes into the ground | ✅ | No parachute, torn parachute, deployed too late |

| Item | Status | Notes |
| --- | --- | --- |
| Atmospheric density model, dynamic pressure, Mach number | ✅ | Already in stage 2 (USSA76) |
| Lift | ✅ | Composed of the axial and normal body forces; a capsule at its trim angle of attack has a lift-to-drag ratio of about 0.27 (Soyuz, estimated centre-of-mass offset). No aerodynamic moments; the angle of attack is entirely determined by attitude |
| Trim angle of attack and trimmed re-entry | ✅ | Added after stage 4: the trim angle is computed from the lateral offset of the capsule's centre of mass with a Newtonian spherical-cap model (about 17° for the Soyuz capsule); the "trimmed re-entry" pointing mode holds it, and `Q` / `E` change the bank angle. The g-load drops from about 8 g to about 5 g. This is not re-entry guidance: it does not adjust the bank angle by itself |
| Heat-shield jettison | ✅ | Added after stage 4: removes the shield mass, exposes the unprotected capsule floor, and the shield becomes a separated body. There is no landing-cushion engine |
| Aerodynamic heat flux | ✅ | Sutton–Graves stagnation-point heat flux + rarefied-flow cap + hot-wall correction; distributed to three thermal zones by location and angle of attack. **No** shock-layer radiative heating |
| Heat accumulation, radiative cooling, surface temperature, internal conduction | ✅ | One two-node lumped heat-capacity model per thermal zone; energy conservation is tested |
| Thermal protection system, ablation | ✅ | Six surface materials; the ablator is consumed according to the effective heat of ablation. The parameters are representative values chosen for this model, not measured data |
| Thermal damage | 🟡 | Only the two states "intact / failed", with no progressive damage (for example degraded performance after local ablation) |
| Structural failure | ✅ | G-load, dynamic pressure, lateral aerodynamic load; breaks up in the air after exceeding limits continuously for 0.2 s. Overall limits, not a stress analysis |
| Parachutes | ✅ | Drogue + main; they tear if deployed outside limits; the capsule has its own touchdown limit |
| Re-entry visual effects | 🟡 | Plasma glow, glowing heat shield, parachutes, all driven by physical quantities. **No** break-up imagery (the vehicle simply disappears); the canopy inflation animation is simple |
| Thermal-protection monitor panel and curves | ✅ | All six readings from design document 7.4 exist; the "predicted failure risk" is a three-level hint based on thermal margin, not a probability prediction |
| Time-warp limit during re-entry | ✅ | Up to 10× during heating and after parachute deployment |
| Re-entry hints | ✅ | Separate the propulsion stage, shield forward, g-load and thermal-margin warnings, parachute timing |
| Re-entry guidance (adjusting the bank angle automatically to control impact point and g-load) | ⬜ | Trimmed re-entry only holds a fixed bank angle; re-entry above circular-orbit speed needs manual adjustment |
| Evaluation of crew g tolerance | ✅ | Stage 5: a scoring item of crewed missions (not a failure condition); the structural limit is still 14 g |
| Heating and break-up of separated bodies, debris after break-up | ⬜ | Jettisoned stages do not burn up; after the vehicle breaks up it is no longer simulated |
| Shock-layer radiative heating, heat shields for higher speeds | ⬜ | Stage 6 (when GTO/GEO returns need it) |
| Aerodynamic moments and aerodynamic stability | ⬜ | Stage 7 (expert difficulty) |

## Stage 5: Mission system ✅

Acceptance criterion: the player can complete the full game loop from launch to the end of a mission. — **Achieved**:
choose a mission → read the briefing → launch → see objective progress and hints in flight → the mission reaches a conclusion → grade and individual scores → written to the save → unlock and start the next mission.
A browser end-to-end test flies "Break the Kármán line" from the main menu to the result panel with the keyboard and then enters the next mission (`tests/e2e` "complete game loop");
all seven missions are flown to a conclusion in unit tests by a test pilot that "reads only the instruments and presses only keyboard keys" (`missionFlights.test.ts`).

| Item | Status | Notes |
| --- | --- | --- |
| Mission definition and evaluation | ✅ | Three kinds of objective: reach an altitude, reach orbit (periapsis/apoapsis and inclination requirements held continuously for 10 s after cut-off), capsule landing; bonus objectives; failure reasons |
| Suborbital missions | ✅ | Break the Kármán line; suborbital flight and recovery (Mercury-Redstone, Cape Canaveral) |
| Low-Earth-orbit missions | ✅ | First orbit; orbit at a given inclination 51.6° ± 2° (Soyuz-2.1a, Baikonur) |
| Polar-orbit mission | ✅ | 90° ± 3° (Atlas V 401, Vandenberg, launched south). Launch-azimuth correction for Earth rotation has formulas and hints; stage 6 adds the ground track and target orbit |
| Return missions | ✅ | Crewed capsule return (starting from a 200 km orbit); crewed orbital flight (complete mission: launch → orbit → return) |
| Mission scoring | ✅ | 3–5 scoring items per mission, 100 points maximum, grades S / A / B / C / F. Score thresholds are calibrated on measured flights of the test pilot. No impact-accuracy item |
| Tutorial hints | 🟡 | Mission briefing, flight steps, operation hints that change with the mission (launch direction, inclination correction, de-orbit, when to cut off), failure explanations. **No** automatic launch guidance from the "tutorial mode" of design document 5.3, and no step-locked tutorial levels |
| Flight record | 🟡 | Altitude / speed / g-load / heat-flux curves on the result panel; flight log (most recent 50, LocalStorage). Stage 7 added IndexedDB telemetry persistence and time-axis review; no 3D replay yet |
| Mission progress save, unlocks | ✅ | LocalStorage; validated item by item when read back. "Unlock all missions" switch |
| Mission selection screen, mission result screen | ✅ | Six tabs in the main menu: Missions / Free flight / Rocket design / Flight log / Launch windows / Knowledge base |
| Interplanetary launch-window calculator | ✅ | Windows, Δv, arrival time, porkchop plots and trajectory diagrams for direct flights and gravity-assist routes (JPL approximate ephemeris + Lambert + powered flyby); compared point by point with JPL Horizons. No deep-space manoeuvres or resonant orbits; interplanetary flight itself is not in the simulation yet |
| Knowledge base | ✅ | Seven articles — basic physics, rocket equation, orbital elements, cosmic velocities, Earth, Moon, Mars — with calculators; numbers are computed live from game constants. The Moon and Mars are not in the simulation yet |
| Choosing the rocket and launch parameters in mission mode | ⬜ | The rocket, launch site and starting point of each mission are fixed; free choice exists only in "Free flight" |
| The remaining missions listed in design document 5.3 | ⬜ | Reusable-rocket landing (longer term); synchronous orbit and satellite deployment are in stage 6 |
| Three physics difficulty levels | ⬜ | Stage 7 |
| Unlocking "technology" | ⬜ | Only unlocks between missions; no rocket parts or tech tree (stage-7 rocket design system) |

## Stage 6: Advanced orbital missions ✅

- ✅ Independent orbit computation: three-component manoeuvres, Hohmann transfer, combined inclination change, GSO / GEO diagnostics.
- ✅ Analytic coasting: 100000× in safe vacuum intervals, 0.02 s time grid, batches of at most 60 s; critical boundaries fall back to RK4.
- ✅ Single manoeuvre node: double-click the orbit to pick a point, create a node by delay, edit three components, post-burn orbit preview, navball marker and manoeuvre pointing.
- ✅ Planning drafts for GTO injection, equatorial-node circularisation, apoapsis circularisation and synchronous-altitude correction. None executes automatically.
- ✅ Ground track (sphere and latitude–longitude grid); target reference orbit. No land base map and no encounter prediction.
- ✅ Synchronous communications satellite mission (now the Atlas V 401 launched from Cape Canaveral), confirming in order the parking orbit, GTO, GEO, deployment and the GEO after deployment.
- ✅ Full physics pilot and the full browser flow pass; 785 unit tests and 32 browser tests all have passing records, round-by-round results in TESTING.
- ⬜ Optional shock-layer radiative heating is not implemented; no high-speed return mission was added this time.

## Stage 7: Game polish 🟡

- ✅ Real rocket catalogue: Mercury-Redstone, Soyuz-2.1a + Soyuz MS, Atlas V 401; engine thrust, specific impulse, throttle range and stage masses come from public sources, with estimates marked separately (PHYSICS.md section 27)
- ✅ Parallel boosters: they work together with the core stage, run out independently and separate individually into several separated bodies; Δv is computed in segments; the 3D model arranges them around the core stage
- 🟡 Rocket design: recombination of existing complete modules, performance preview, save/import/export and free test flights are in place; the original interstage can connect different diameters; more independent engines, payloads and adapter structures remain to be implemented
- ⬜ Autopilot: automatic ascent, automatic execution of manoeuvres, re-entry guidance (the test `AscentPilot` / `HandFlownPilot` / `ReturnPilot` can serve as a starting point)
- ⬜ Roll programme (automatically aligning the pitch plane with the launch azimuth after lift-off, so that keys need not be pressed "diagonally" for oblique launches)
- ⬜ Three physics difficulty levels; torque-driven attitude dynamics; J2 perturbation
- 🟡 Saves: IndexedDB flight curves and time-axis telemetry review are in place; mid-flight resume, 3D replay and a complete settings interface remain to be implemented
- ⬜ Real star catalogue, terrain height, launch-site detail and night lighting, volumetric clouds, exhaust smoke
- ⬜ Telephoto tracking of the launch-pad tracking camera
- ⬜ Performance optimisation and performance benchmarks on a real GPU

## Longer term

Lunar missions, interplanetary flight, rocket recovery, space stations, multi-satellite deployment, cloud saves, multiplayer.
