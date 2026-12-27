# Testing

[简体中文](../../TESTING.md)

> Stage 7 in progress (2026-11-17): group 1 (rocket design and saves) has been accepted; 824 unit tests and 11 related browser tests pass. See the [group 1 report](./stage-7-group-1-report.md) and the [implementation plan](./stage-7-plan.md).

Note: Chinese-language test names, file paths and some quoted UI strings are kept as they are in the source. Mission and rocket names of historical records (Frontier 1, Zenith 3, Meteor-S, Egret) refer to the fictional reference vehicles used before the real rockets were introduced (see the 2026-11-20 section).

## 1. How to run

```bash
npm test
```

```bash
npm run test:e2e -- --trace off
```

```bash
npm run check
```

- `npm test`: Vitest unit tests (Node environment, no browser needed).
- `npm run test:e2e`: Playwright end-to-end tests. It first runs a production build and starts `vite preview`,
  then opens the real page with Chromium. Playwright 1.63 is pre-installed in this working environment, so no install command is run; use `--trace off`, and do not run other CPU-heavy tasks at the same time.
  The environment variable `PW_CHROMIUM_PATH` can specify the browser executable.
- `npm run check`: type-check + ESLint + unit tests.

Unit tests live next to the modules they test (`src/**/*.test.ts`); end-to-end tests are in `tests/e2e/`.

### Chinese/English interface regression (stage-5 increment)

- `npm run check`: type-check, ESLint and **39 files / 761 tests** pass.
- `npm run build`: production build passes; the physics Worker, physics parameters, mission evaluation and rendering code were not modified.
- `npm run test:e2e -- --max-failures=1`: **all 26 pass** (Chromium, SwiftShader, about 10.6 minutes).
- `npm run test:e2e -- tests/e2e/language.spec.ts`: re-verified on the final build with **4 language regressions**, covering choosing English, persistence after refresh, the seven mission briefings, mission teaching, lift-off/events/result/log, orbit map, and switching back to Chinese. Checks of English body text, tooltips and aria labels find no remaining Chinese characters (the "简体中文" switch button is kept).
- The English menus and HUD were inspected visually at 1280×720 and 1280×800; interactive buttons do not exceed the viewport and text does not overflow horizontally. Side panels in short windows still scroll as originally designed; this is not a GPU performance benchmark.
- The old flight smoke tests now explicitly open the "Free flight" tab, compatible with the stage-5 default mission page; the two full-return simulation hint tests use a separate 20-second time budget so as not to exceed the default 5 seconds under parallel running. Physics and text assertions were not loosened.
- Extra observation: after a crash and returning to the main menu, the flight log once showed a duplicate entry; it was not independently reproduced at the time. The stage-7 re-test traced it to a late snapshot from the old Worker entering the new flight after a restart; the client is now isolated and a regression test was added.

Section 2 below keeps the historical measured data of stage 5 and does not represent the current number of tests.

## 2. Latest measured results (at the completion of stage 5)

| Check | Result |
| --- | --- |
| `tsc -b` (strict, `noUncheckedIndexedAccess`) | Pass, 0 errors |
| ESLint | Pass, 0 errors 0 warnings |
| Unit tests | **All 569 pass** (31 files, about 15–20 s) |
| End-to-end tests | **All 26 pass** (Chromium, SwiftShader software rendering, about 13 minutes) |
| Production build | Success; app code 255 kB, React 209 kB, Three + R3F 951 kB, physics Worker 44 kB (uncompressed); about 420 kB total after gzip, plus about 3.9 MB of Earth textures |

Test environment: Linux container, 4-core CPU, no GPU, Node 22, Chromium (Playwright 1.63).

## 3. Unit-test coverage

### Physics modules

| File | What it verifies |
| --- | --- |
| `physics/math/math.test.ts` | Vectors and quaternions: handedness, normalising the zero vector, small-angle precision, rotation composition, all branches of `fromBasis`, spherical interpolation |
| `physics/frames/frames.test.ts` | Geographic coordinates ↔ ECEF; ECI ↔ ECEF position and velocity round trip; inertial velocity of a ground point; velocity relative to the atmosphere; ENU basis; launch-pad attitude; pitch/heading angles |
| `physics/gravity/pointMass.test.ts` | Gravitational acceleration at various altitudes; inverse square; the circular-orbit period at GEO radius equals the sidereal day |
| `physics/ephemeris/ephemeris.test.ts` | Julian date; GMST reference values; solar declination at the equinoxes and solstices; local noon Sun lies in the local meridian plane (end to end) |
| `physics/atmosphere/standardAtmosphere.test.ts` | **Comparison with USSA76 table values** (11 altitudes from 1–80 km, deviation of T, p, ρ < 0.02%); sea-level values; isothermal layers; continuity between layers; ideal-gas equation; continuity between the analytic and tabulated segments at 86 km; nodes at 100/200/400/1000 km; log-linear interpolation; monotonicity; vacuum above the upper bound; negative altitude and NaN input |
| `physics/aerodynamics/trim.test.ts` | **Trim angle of attack**: the analytic expression of the resultant direction of a Newtonian spherical cap agrees with numerical integration over the cap surface; the resultant at zero angle of attack is along the axis and monotonic with angle of attack; the flatter the shield, the closer the resultant is to the axis; **an Apollo-scale centre-of-mass offset gives a trim angle of about 20° and a lift-to-drag ratio of about 0.35**; the solution satisfies moment balance; 0 when the centre of mass is on the axis; capped when outside the range of validity |
| `physics/orbital/launch.test.ts` | **Launch azimuth**: launching due east gives the minimum inclination (equal to the latitude); inclinations below the latitude cannot be reached directly; the northward and southward azimuths are symmetric and substituting back gives the same inclination; Cape Canaveral → 51.6° has an inertial azimuth of about 45° and about 43° relative to the ground; Vandenberg → a polar orbit needs about 3° west |
| `physics/aerodynamics/drag.test.ts` | Mach-correction curve (transonic peak, continuity, end points); zero angle of attack = C_d·A; cross-flow drag; monotonic with angle of attack; dynamic pressure. **Lift**: zero at zero angle of attack / sideways / tail first; the lift of a slender body first increases and then decreases with angle of attack; **a capsule with the shield forward at 20° angle of attack has a lift-to-drag ratio of 0.25–0.36**; drag and lift are projections of the axial and normal forces (D² + L² = F_A² + F_N²) |
| `physics/thermodynamics/thermodynamics.test.ts` (30 tests) | **Sutton–Graves agrees with hand calculation**, scaling relations (v³, √ρ, 1/√R_n); order of magnitude of peak heat flux for low-Earth-orbit re-entry; **rarefied-flow cap** (never above ½ρv³ at any altitude, about 60 W/m² for a 200 km orbit), the two curves hand over at 100–125 km; hot-wall correction (cold wall ≈ 1, 0 at the total temperature, negative when hotter); radiation; distribution of heat flux over three thermal zones (continuous, monotonic); lumped heat-capacity model: initial heating rate, approach to radiative equilibrium, **energy conservation (relative error < 10⁻⁹, including ablation)**, inward conduction and re-warming, airflow cooling, the three failures of surface limit exceeded / structure heat soak / burn-through, ablation rate = net heat flux / effective heat of ablation, **insensitive to step size and stable at large steps**; thermal margin |
| `physics/integration/rk4.test.ts` | Analytic solutions for uniform acceleration, time-varying acceleration, linear drag and harmonic oscillation; circular-orbit speed and period; **energy and angular-momentum drift over one low-orbit revolution at a 0.02 s step < 10⁻¹¹**; large elliptical GTO orbit; **fourth-order convergence** (halving the step reduces the error about 16 times); long-term stability over 10 revolutions |
| `physics/attitude/attitude.test.ts` | Turning direction of pitch/yaw/roll inputs; first-order response (time constant, independent of step division, decay after release); integration of body-frame angular rate; unit quaternion preserved. **Auto-pointing**: six reference directions; on an elliptical orbit radial ≠ geocentric radial; switching of the reference velocity at low/high altitude; returns null when the direction is undefined; shortest path, rate limit, no roll; **feed-forward removes the steady-state lag**; closed-loop convergence |
| `physics/orbital/orbital.test.ts` (42 tests) | **Textbook examples** (Vallado example 2-5, Curtis examples 4.3, 3.7); circular-orbit speed/period, escape speed; elements ↔ state vector round trip (ellipse, retrograde, near-polar, hyperbola, parabola); **singular cases** (circular orbit, equatorial orbit, circular equatorial orbit, retrograde equatorial orbit, the state on the launch pad); time to apsides; Stumpff functions; Kepler propagation (conserved quantities, forward and backward round trip, multiple revolutions, hyperbolic asymptotic speed, degenerate input); **numerical error standard** (RK4 0.02 s vs. the analytic solution; the standard and measured values are in PHYSICS.md section 15); orbit-curve sampling |
| `physics/propulsion/engine.test.ts` | Vacuum/sea-level thrust; mass flow; specific impulse; throttle clamping; rocket equation |

### Vehicles and simulator

| File | What it verifies |
| --- | --- |
| `vehicles/analysis.test.ts` | Plausibility of the rocket catalogue parameters; stage-to-stage mass consistency; Δv agrees with hand calculation; fairing mass handling; centre-of-mass change |
| `simulation/simulation.test.ts` | Fixed-step clock; launch-pad state (position, velocity, attitude, specific force); state-validity detection; telemetry derivation; simulation host (1× and 1000× synchronisation, pause, snapshot frequency, illegal commands) |
| `simulation/interpolation.test.ts` | Hermite interpolation accuracy (< 1 mm at 1000×); snapshot buffer; render clock; **staging discontinuities are not interpolated across**; separated-body interpolation and alignment |
| `simulation/startConditions.test.ts` | Starting from low Earth orbit: which rockets can use it; initial orbits at the six launch sites (circular, inclination = latitude); directly above the launch site; attitude; remaining propellant consistent with the Δv budget; still in orbit after coasting one revolution |
| `simulation/flight.test.ts` | See the table below |
| `simulation/reentry.test.ts` (39 tests) | See the table below |
| `simulation/returnAids.test.ts` (25 tests) | **Trimmed re-entry**: the trim angle is decided by the centre-of-mass offset (Egret about 20°, the capsule of Meteor-S 0); catalogue data are within the range of validity of the model; geometry of the nose direction (exactly one trim angle off the flow, bank 0 / ±90° / 180°); unavailable with the propulsion stage attached; **angle of attack kept at 180° − trim angle during the whole re-entry (deviation < 0.3°), lift-to-drag ratio 0.29–0.33, lift up**; the roll keys change the bank angle without interrupting trim, only the pitch keys take over manually; the bank command is rate limited and takes the shortest path; exits after parachute deployment. **Lift changes the result**: g-load 8 g → below 3 g, over 1000 km farther; ballistic break-up at re-entry angles of 5°, 6° while trimmed re-entry survives; lift down breaks up from g-load; bank 60° lies between the two; left/right bank shifts the impact point sideways symmetrically; thermal margin of each location > 0.45; above circular-orbit speed lift up skips out; **trajectory prediction agrees with the actual downrange within 3%**. **Heat-shield jettison**: cannot be dropped on the pad or with the propulsion stage; mass, centre of mass, momentum conservation, separated body; the base thermal zone is replaced by the capsule floor structure; landing speed reduced by √(mass ratio); dropped before re-entry, the capsule floor burns up |

`flight.test.ts` (63 tests) by topic:

| Topic | What it verifies |
| --- | --- |
| Ignition and lift-off | Lift-off acceleration = F/m − g; propellant consumed at ṁ; **with insufficient thrust it stays on the pad and lifts off only once lighter**; throttle 0 produces no thrust; invalid commands ignored |
| Unpowered flight | After cut-off it first rises, then falls and hits the ground; drag = ½ρv²C_dA, opposite to the velocity relative to the atmosphere; **an object co-rotating with the ground feels no drag**; free fall approaches the analytic terminal speed; energy conservation over one vacuum revolution (full simulator); a 150 km orbit decays with drag |
| Event detection | Propellant reaches zero exactly, burn time = m_p/ṁ; **burnout speed independent of step size** (0.01 s vs. 0.25 s); hitting the ground at 2 km/s with a 1 s step does not tunnel through; **touchdown time and impact speed independent of step size**; landed/destroyed decision; fixed to the ground after contact |
| Staging | Mass and active-stage update, automatic ignition of the next stage; **momentum conservation, system centre of mass continuous**; separated bodies keep flying and are removed after landing; spacecraft engine ignition and Δv; unpowered payload |
| Fairing | Mass reduction, two halves, momentum unchanged, rocket body not moved; cannot be jettisoned on the pad |
| Attitude control | Yaw → tilts east at the set angular rate; attitude held after release; pitch → north; horizontal velocity gained after tilting |
| Time-warp limits | Limit in each state; **the host drops the rate on the step that crosses 70 km**; commands are clamped |
| Complete ascent flight | Meteor-S crosses the Kármán line and falls back; **Frontier 1 reaches orbit (periapsis > 180 km, inclination ≈ 28.5°, maximum dynamic pressure 25–50 kPa)**; coasting one revolution after reaching orbit stays stable; reaches orbit even with limited g-load; **Zenith 3 reaches orbit in three stages with > 4.3 km/s remaining**; **launch sites at lower latitudes leave more propellant**; an over-aggressive turn crashes |
| Manual procedure | **A pilot that reads only the instruments and performs only crude keyboard-style control reaches orbit by the README procedure** (periapsis ≥ 150 km, no decay after one more revolution); turn angles of 1.5°–4°, adjustments every 2–8 s, and 8 combinations of pitch steps of 5°/10° all reach orbit; Zenith 3 reaches orbit with a 1° turn and crashes with 2° |
| Auto-pointing | Prograde hold turns from vertical to the velocity direction and keeps tracking; retrograde/normal/anti-normal/radial; **low-altitude prograde hold during ascent drives the angle of attack toward zero**; manual input overrides temporarily; does not limit the rate; **circularisation manoeuvre agrees with Hohmann theory** |
| Trajectory prediction | No prediction on the pad and in stable orbit; **ballistic impact point agrees with the actual flight (< 3 s, < 3 km)**; **prediction does not change the real state (bit-identical)**; with the engine burning it assumes "cut off now"; a de-orbit orbit is predicted to re-entry in milliseconds; **de-orbit under retrograde hold: prediction and actual differ by about 0.02 s and a few metres, without drifting over time**; the host publishes at about 2 Hz and clears it once the orbit is stable |
| Orbital telemetry | No orbital parameters on the pad; suborbital after lift-off; classification and readings correct after reaching orbit; classification of periapsis inside the atmosphere and of escape orbits |

`reentry.test.ts` (39 tests, all run through the complete simulator; values in PHYSICS.md 22.4):

| Topic | What it verifies |
| --- | --- |
| Lift | No lift at zero angle of attack; with the capsule top 20° toward the sky/ground the lift-to-drag ratio is about 0.3 and the direction opposite; drag agrees with the formula; **the g-load of lift-up re-entry drops from about 9.5 g to about 5 g and the flight is longer**; lift down breaks up from g-load |
| Reasonable re-entry can return | **Low-Earth-orbit ballistic re-entry lands safely** (g-load 7–10 g, peak heat flux 0.35–0.75 MW/m², ablator remaining 60–95%, touchdown 5–10 m/s); Meteor-S suborbital return; **the complete procedure from de-orbit from a 200 km orbit → separate the second stage → retrograde → deploy the parachute** |
| Speed, angle, thermal-protection parameters | Monotonic relation over re-entry angles 0.8°–4° (shallower means a lower peak and a larger total heat); 6° breaks up from g-load; **skips out above circular-orbit speed**; insufficient de-orbit burn lands farther and heats longer; at speeds 7.8/9.0/10.3 km/s heat flux and ablation consumption increase; **11 km/s burns through**; different results for ablator 0.4/4/12 kg/m²; reducing the curvature radius to 1/4 doubles the heat flux; a suborbital-class thermal-protection layer cannot withstand orbital speed |
| Insufficient thermal protection | Capsule top first, sideways, not separating the second stage, satellite — each fails in which thermal zone and at what altitude; after in-air break-up the state is frozen at the break-up position |
| Ascent and in orbit | Normal ascent has limited nose temperature rise and no thermal zone near its limit; for one revolution in a 200 km orbit all surfaces stay at ambient temperature; **jettisoning the fairing too early destroys the satellite, jettisoning it at 110 km is safe**; after fairing jettison the nose thermal zone is replaced by the satellite body and restarts |
| Structural failure | Meteor-S falling back as a whole breaks up from dynamic pressure; **the rocket body snaps when passing through the maximum-dynamic-pressure region at an angle of attack**; the same control is safe at low dynamic pressure |
| Parachutes | Only a separated capsule can use them; drogue → main → landing at about 7.8 m/s, opening shock < 6 g; attitude under the canopy does not respond to control; supersonic deployment tears and crashes; deploying outside the atmosphere burns it up; rate ≤ 10× after deployment; host protocol; **the parachute parameters of every capsule in the catalogue are self-consistent** |
| Time warp | Also limited to 10× when heating is significant above 70 km |

The complete ascent flights are performed by the two test pilots in `simulation/testing/`, which call only public control commands,
and thereby cover the same control path the player actually uses:

- `ascentPilot.ts`: closed-loop guidance (continuous adjustment of the pitch angle), used to verify the physics chain and rocket performance;
- `handFlownPilot.ts`: simulates a player operating by the hints — reads the interface telemetry every 0.1 s, only presses/releases keys, toggles prograde hold,
  and changes the pitch angle by one step every few seconds. Used to verify that "crude manual control is enough to reach orbit" (results in PHYSICS.md 22.2).

### Mission system

| File | What it verifies |
| --- | --- |
| `missions/missions.test.ts` (34 tests) | **Evaluation**: maximum altitude takes the accumulated statistic (counts even if sampling missed the peak); bonus objectives do not affect success or failure, and a mission ends only when all objectives have a conclusion; reaching orbit requires a continuous 10 s after cut-off (not counted during the burn, reset by re-ignition or an orbit change, still confirmed at 1000× with large sampling gaps); the landing must be a separated capsule; minimum ablator margin (no longer updated after the shield is dropped); combined missions of reaching orbit first and then returning; early detection of propellant exhaustion; no change after a conclusion, the same object returned when unchanged. **Scoring**: both directions and the boundaries of the linear conversion; grade thresholds; individual scores and total; failure is 0 points F. **Progress**: unlock chain, best result, count, next mission. **Log**: entry contents, overwrite for the same flight, cap. **Save validation**: bad data discarded or returned to defaults. **Launch guidance**: keys for eight directions, left/right steering, guidance of each mission. **Catalogue self-consistency**: unique identifiers, scoring items sum to 100, unlock relations acyclic and traversable from start to end, target inclination reachable from the launch site |
| `missions/missionFlights.test.ts` (18 tests) | **All seven missions are flown to a conclusion by the test pilot** (data flow identical to the runtime: physics step → snapshot → 10 Hz telemetry → evaluation → scoring), with both success and failure paths: Kármán line (full score / not recovered 75 points / cut off midway fails); suborbital (tilt 10°, 15° at 300 m/s succeeds, vertical also completes but scores 0 for downrange, tilting too far does not reach 120 km, tilting 5° right after lift-off breaks up from dynamic pressure); first orbit (crude flight A, throttling down S, early cut-off fails); specified inclination and polar orbit (succeed with heading correction, without correction they stop at about 47° and 84° respectively); crewed return (trimmed re-entry + shield jettison S, ballistic B, not separating the propulsion stage burns up); crewed orbital flight (complete procedure; reaching orbit without returning does not end the mission) |
| `telemetry/flightRecorder.test.ts` | Flight recorder: sampling interval, invalid data rejected, every other point dropped and interval doubled when full, flights of several hours fully covered, event cap, sampling from telemetry |
| `components/hud/missionHints.test.ts` (14 tests) | **The hints the player sees in turn along the flight of each kind of mission**: Kármán line (stay vertical, no "tilt east" or "burn at apoapsis" appears); suborbital (first wait for 300 m/s, then hint the tilt angle, after separation hint retrograde hold); first orbit (when the periapsis is above 140 km but below 150 km it does not say "you can cut off", orbit confirming); specified inclination / polar orbit (keys for the launch direction, keys for inclination correction); when the orbit does not meet the requirements, periapsis, apoapsis and inclination are each explained; return (retrograde hold → burn → cut-off and separation → re-entry → parachute → shield jettison). Text of the mission interface: objective progress, metric values, log display |

New test pilots (`simulation/testing/`): `HandFlownPilot` supports lift-off tilt in eight keyboard directions and in-flight inclination correction;
`SuborbitalPilot` (suborbital); `ReturnPilot` (de-orbit → separation → trimmed or retrograde → parachute → shield jettison). They read only the interface telemetry and do only what the keyboard can do.

### Rendering and interface

| File | What it verifies |
| --- | --- |
| `rendering/core/rendering.test.ts` | ECI → render-space mapping; camera-relative coordinate precision; visual atmosphere model; camera pose and transitions; **orbit-map framing** (north-side view, distance varying with the apoapsis with lower and upper limits, degenerate input); **Earth-occlusion test** (far side, near the horizon, points on the ground) |
| `rendering/rockets/rocketLayout.test.ts` | Model size agrees with the physical definition; number of nozzles and plume exits per stage; interstage ownership; fairing halves complementary; nozzle layout does not overlap |
| `rendering/effects/reentryVisuals.test.ts` | Re-entry glow intensity is determined by heat flux (zero below the onset value, monotonic, saturating); **not "altitude only"** (no glow subsonic at 60 km, glow only at 6.5 km/s; none at 200 km orbital speed either); continuous colour; emissive glow of a hot surface varies with temperature; canopy radius back-computed from the drag area |
| `components/hud/flightHints.test.ts` | Operation hints: various situations on the pad; **along a manual orbit flight, hints for each phase appear in the correct order** with no false warnings; starting from orbit; suborbital coasting; **hint order over the whole return (de-orbit → separation → attitude adjustment → re-entry → parachute → landing)**; hints for trimmed re-entry and shield jettison; warning when the shield is dropped before re-entry; no parachute hint while supersonic; the waiting-for-parachute phase; an unpowered capsule rising along a ballistic arc is hinted the apex rather than a burn; passing through the high-dynamic-pressure region at an angle of attack warns first and then snaps |
| `components/hud/thermalLabels.test.ts` | Thermal-zone names; risk levels; **the explanatory text for every destruction cause** (impact states the exceeded touchdown tolerance and parachute state; thermal failure gives altitude, speed, location, material; structural failure gives the limit) |
| `game/telemetry/thermalHistory.test.ts` | Thermal-history ring buffer: maximum over each thermal zone, minimum sampling interval, oldest dropped on overflow, cleared when time goes backward, invalid values rejected; choice of the most dangerous thermal zone |
| `utils/format.test.ts` | Unit switching; pressure and mission time; countdown and apsis altitude; heat flux, temperature (K → °C), heat load; invalid values shown as "—" |

The lines and markers of the orbit map, and the re-entry glow and parachute themselves (WebGL drawing) have no unit tests: what is verified are their inputs
(sample points, framing, occlusion test, heat-flux-to-brightness mapping); the pictures were only inspected visually.

## 4. End-to-end tests (`tests/e2e/smoke.spec.ts`)

| Test | What it verifies |
| --- | --- |
| Page load | Title, main menu, canvas; physics runs in a Web Worker; no `console.error` / uncaught exceptions |
| The scene is not a black screen | Textures loaded, several frames rendered; a screenshot of the Earth area contains enough information |
| Enter the launch pad | Readings physically sensible; no `NaN`/`Infinity`/`undefined`; ignition button available; navball and throttle displayed; thermal-protection panel shows ambient temperature and "Normal"; parachute button disabled with the propulsion stage attached |
| Pause and resume | Time freezes and resumes; `P` shortcut |
| Time warp | At 1000× measured rate 700–1100×, the rocket is stationary relative to the ground |
| Camera switching | Camera heights/distances of the five cameras as expected; map button and `M` key; map content fades in |
| Robustness to common input | After large drags, extreme zoom and repeated key presses (including ignition, all attitude keys, pointing-mode keys) in every camera (including the map), the state values are finite, the camera is above the ground, no errors |
| Choosing rocket and launch site | Telemetry changes with the choice; reset after returning to the main menu |
| Local save | The selected rocket and launch site are restored after a refresh |
| **Ignite and lift off** | After pressing space the flight phase is entered and the altitude rises; thrust 7.0–8.2 MN, g-load 1.3–2.0 g; events are "ignition, lift-off"; the 100× button is disabled; the interface shows "Powered flight", "T+" |
| **Attitude and throttle control** | Holding `D` brings the pitch angle below 85° with heading ≈ 90°, and it is held after release; then prograde hold is enabled (otherwise flying into the high-dynamic-pressure region at an angle of attack snaps the rocket); the cut-off button zeroes the thrust and shows "Unpowered coast"; `Z` restores; `↓` lowers the throttle |
| **Motion after cut-off and flight result** | After cut-off it keeps flying and finally crashes; the flight result panel and cause are shown; "Relaunch" returns to the initial launch-pad state |
| **Staging** | After separation the active stage becomes the second stage, mass decreases, number of separated bodies is 1; the interface shows "Separated" and the event |
| **Fairing** | On the pad the fairing button is disabled; in flight pressing `F` produces two separated bodies and the interface shows "Fairing jettisoned" |
| **Starting from low Earth orbit** | Orbital readings agree with theory (200 × 200 km, inclination 28.5°, period 88.4 min, speed ≈ 7788 m/s, g-load ≈ 0); the interface shows "Coasting in orbit", "In orbit", "Start second stage"; after coasting half a revolution at 1000× the orbit is unchanged |
| **Orbit map** | `M` opens it; the legend is visible; the camera pulls back to about 5.4 orbit radii; a stable orbit has no predicted impact point; content is actually drawn in the Earth and orbit area; the state is valid after dragging and zooming on the map |
| **Prograde hold + burn** | The pointing button takes effect and aims at the velocity direction; with the second stage started and throttle 0 there is no thrust; after giving thrust with `Z` the apoapsis rises above 450 km while the periapsis stays near 200 km and the inclination is unchanged; pressing `R` again returns to manual |
| **Retrograde de-orbit landing at the predicted location** | After turning with `T` and burning, the periapsis drops below the ground; the hint says to separate the second stage, and after separation the parachute is armed; "Suborbital" and a predicted impact point appear; fast-forward at 1000×, which automatically drops to 10× at re-entry; deliberately not deploying: the capsule survives re-entry and hits the ground, **the touchdown time differs from the prediction by < 5 s and the point by < 10 km**; the result panel shows "Ground impact", "Parachute not deployed" |
| **Complete return and parachute landing** | De-orbit, separation, retrograde hold; during re-entry heat flux rises to hundreds of kW/m², the phase shows "Re-entering the atmosphere", the thermal-protection panel is dominated by the heat shield and its readings agree with the physical state; after the hint "Subsonic reached" press `G`; drogue → main; **lands at 5–10 m/s**; statistics: peak g-load 7–10 g, peak heat flux 0.35–0.8 MW/m², surface reaches ablation temperature, ablator remaining 60–95%; the result panel shows "Landed" |
| **Capsule-top-first re-entry** | After switching to prograde hold the interface first warns "The heat shield is not forward"; at an altitude of 60–100 km it is destroyed by overheating of the nose surface; the shield is intact; the result panel shows "Surface overheating" and the explanation; reset after relaunch |
| **Supersonic parachute deployment** | Below 50 km back to 1×, the button hint says "Deploying now will tear it"; after clicking the parachute is destroyed, the button disabled, and the event log shows "Parachute torn" |
| **Trimmed re-entry and shield jettison** | With the propulsion stage attached the "Trim" and "Jettison shield" buttons are disabled; after separation `Y` enters trim mode and the angle of attack converges to 180° − trim angle; `E` / `Q` change the bank angle without interrupting trim; during re-entry lift-to-drag ratio 0.27–0.34; after the main parachute opens the hint says the shield can be dropped, after `H` mass decreases by 650 kg, one more separated body appears, the base thermal zone becomes the capsule floor structure; lands at 6.5–7.7 m/s; maximum g-load over the whole flight < 5.5 g |
| **Mission menu** | The default tab is Missions; only the first mission is open; objectives, scoring items and flight steps of the briefing; a locked mission cannot start and explains why; launch-azimuth note of the oblique-launch mission (183°, 043°, keys); the flight log is empty; after "Unlock all", starting "Crewed capsule return": in a 200 km orbit, mission strip and mission hints in place, flight steps expandable; a mission without a conclusion is not counted in progress; settings persist after refresh |
| **Complete game loop** | Start "Break the Kármán line" from the main menu → the rocket and launch site set by the mission → ignite, hint "Stay vertical" → after burnout separate the capsule → crossing 100 km ticks the objective while the mission goes on → fall back, deploy the parachute → land: grade S, 100 points, three scoring items, two charts → the save has progress and one log entry → "Next mission" starts "Suborbital flight and recovery" directly → the mission list and flight log of the main menu reflect the progress → still there after refresh |
| **Mission failure and re-flight** | Cut off before reaching 100 km → crash → the result panel shows "Mission failed", "Vehicle destroyed", grade F; no "Next mission"; the save records an unfinished attempt; "Fly again" returns to the launch pad of the same mission |
| **Free-flight record** | Free flight has no mission strip; the result panel has no scoring; after the flight ends the log has one more entry "Free flight" and mission progress is unchanged |

### A complete ascent flight in the browser (one-off verification, not in the automated suite)

To confirm that "from the launch pad to orbit" works on the real page, a script was also used to fly once through **keyboard events** on the production build following the README procedure
(Frontier 1, Cape Canaveral; the script reads only the interface telemetry and presses keys, with the same rules as `HandFlownPilot`):

| Item | Result |
| --- | --- |
| Reaching orbit | Cut-off at T+464 s, 156 × 512 km, inclination 28.5°, remaining Δv 2771 m/s |
| Maximum dynamic pressure / maximum g-load | 38.6 kPa / 6.2 g |
| Flying about one more revolution at 1000× after cut-off | Still 156 × 512 km |
| Hints along the way | Ignition → tilt east → enable prograde hold → first stage exhausted → control vertical speed with pitch angle → in orbit, can cut off → orbit stable |
| Console errors | None |

It was not put into the automated suite: under software rendering the page responds only a few times per second, and the jitter in key timing is large (this time the turn angle at lift-off was actually pressed down to about 6°,
much larger than the planned 2.5°, so the orbit is rather elliptical). The flight also exposed a hint-timing problem (the pitch hint for the upper stage appeared before the first stage had finished burning),
which was fixed with an added unit test. (This is the stage-3 record; this segment was not re-flown after stage 4 added lift and structural limits.)

In stage 4 several complete returns were also flown in the browser through keyboard events (from a 200 km orbit: retrograde burn → separate the second stage → re-entry → parachute),
and "Complete return and parachute landing" has been solidified as the end-to-end test in the table above. Typical result: main parachute open at about T+31 minutes, landing at 7.8 m/s,
peak g-load 8.0 g, peak heat flux 470 kW/m², heat shield up to 1227 °C, about 82% ablator remaining, no console errors.

The stage-5 mission flow was likewise first walked through in the browser with a keyboard script (main menu → Break the Kármán line → result panel → flight log),
and three generic hints unsuitable for an unpowered capsule were corrected accordingly ("burn at apoapsis", "to stay in orbit burn prograde", "altitude insufficient" before parachute deployment).
**Orbital and return missions have no browser end-to-end tests** — they need several minutes of manual flight, and key-timing jitter is too large under software rendering;
these missions are flown through by the test pilots in unit tests (data flow identical to the runtime), so "Continue flying" on the result panel also has no end-to-end coverage.

End-to-end tests read the actual state of the rendering and simulation layers through the read-only debug interface `window.__orbitalFrontier` (`src/app/debug.ts`).
Physics runs in real time on the wall clock in the physics thread, independently of the rendering frame rate, so the low frame rate of software rendering does not affect these tests' verification of the flight.

## 5. Performance: what was measured and what was not

**Measured (this development environment, Node 22, single thread):**

| Item | Result |
| --- | --- |
| One physics step in free flight (RK4 + atmosphere + aerodynamics + thrust + thermal state of three zones + structure check) | About 2.5 µs (about 2.0 µs in stage 3; the extra is the thermal model) |
| One physics step on the launch pad | About 0.5 µs |
| Physics computation needed for 1000× time warp | 50 000 steps/s ≈ 0.13 s CPU per second (physics thread about 13%) |
| Complete ascent-to-orbit simulation (444 s, about 22 000 steps, including the test pilot) | About 0.13 s |
| One low-Earth-orbit revolution (88.4 min, 265 050 steps, including rarefied-air drag) | About 0.5–0.6 s |
| One trajectory prediction (de-orbit orbit, adaptive-step propagation to the ground) | In the order of milliseconds (test limit 100 ms) |
| Generating the atmospheric transmittance lookup table (once at start-up) | About 70 ms |

**Rendering frame rate:**

| Environment | Result |
| --- | --- |
| The project owner's machine (flight after stage 3; exact hardware not recorded) | **144 FPS** — probably limited by the monitor refresh rate, indicating ample headroom at the time |
| This development environment (no GPU, SwiftShader software rasterisation, 1280×720) | About 2.3–2.6 FPS (launch-pad close-up; same in stages 3 and 4) |

The numbers of this development environment cannot represent any real graphics card and are used only for before/after comparison. After the completion of stage 4 the project owner flew it again and reported "the frame rate is very stable"
(no specific numbers given). The mission interface added in stage 5 (mission strip, the two charts of the result panel) **has not been measured on a real GPU yet**;
the charts use a CPU canvas and are drawn once when the result appears, and mission evaluation runs about 10 times per second with a few dozen floating-point comparisons each.

**A performance problem found and fixed during stage 4** (recorded honestly): the curves of the thermal-protection panel were originally redrawn 10 times per second with an ordinary 2D canvas.
In this environment without a graphics card, a GPU-accelerated 2D canvas competes with the two WebGL views for the same software-rasterisation channel,
and the main thread was blocked for about 7 seconds every few seconds (the average frame rate did not change, so the frame-rate reading did not show it; it was exposed by the failure of the end-to-end item "telemetry advance rate at 1000×").
It was located to this canvas by comparing against the stage-3 build on the same machine and then switching off interface features one by one. Fix: the canvas is now drawn on the CPU (`willReadFrequently`)
and redrawn only when a new sample point arrives; after the fix the longest frame went from about 7 s back to about 0.9 s (the same as stage 3).
On a machine with a graphics card the problem is probably not obvious, but the version before the fix was never measured there. A "trailing update" was also added to telemetry updates,
so that after a main-thread stall the interface does not stay on the oldest of a batch of backlogged snapshots.

Performance design already adopted:

- Physics runs in a Web Worker and the inner loop of the integrator allocates no memory;
- High-frequency data does not enter React state; the HUD refreshes at about 10 Hz;
- The light-path integral from the atmosphere to the Sun uses a lookup table instead of per-pixel stepping; view-ray integration uses 8 / 12 / 16 steps (low / medium / high quality);
- The three quality levels also limit the device pixel ratio and turn off shadows and antialiasing at low quality;
- The thermal model does only a few dozen floating-point operations per step for three thermal zones; the re-entry glow and parachutes do not take part in drawing when invisible; the thermal-protection curves are redrawn only when there is a new sample point.

## 6. Known issues and limitations

| Issue | Impact | Plan |
| --- | --- | --- |
| Missions and scoring thresholds have no human play-test | The seven missions have only been flown by programmatic pilots; thresholds are calibrated on their results and may be too loose or too tight | Needs your play-test feedback |
| Orbital and return missions have no browser end-to-end tests | Covered by the test pilots in unit tests; "Continue flying" on the result panel has no end-to-end test | Can be added in a test environment with a GPU |
| Oblique launches need "oblique" key presses | No roll programme: flying north-east, lowering the nose is `W + D` and correcting inclination is `W + A` / `S + D` | Add a roll programme depending on feedback |
| Trimmed re-entry is not re-entry guidance | The bank angle is fixed; for re-entry above circular-orbit speed (over 10 km/s) lift up skips out and lift down overloads, requiring manual adjustment, and whether it can succeed has not been verified | Stage 7 (autopilot) |
| Ground track | Hiding Earth also hides its ground track | Orbit map |
| Crew g-load is only a scoring item | A 12 g re-entry still counts as a "safe landing" (structural limit 14 g), only the g-load item scores 0 | You decide whether to make it a failure condition |
| No shock-layer radiative heating | Heat flux of re-entry above 10 km/s is low, and high-speed re-entry results are optimistic | Later high-speed return missions |
| Thermal-protection parameters are model-calibrated values | Ablator areal density and material limits are not measured data; the ablated mass is not deducted from the vehicle mass | Keep as is and state it honestly |
| In-air break-up has no imagery and debris is no longer simulated | The vehicle simply disappears and the result panel explains the cause | Later polish |
| Jettisoned stages do not burn up | Separated bodies only fly ballistically, with no heating or break-up | Later polish |
| Trimmed re-entry and shield jettison have no human play-test | The content of stages 3 and 4 was flown by the project owner (feedback: handling good, frame rate stable); the later-added trimmed re-entry and shield jettison have been verified only by test pilots and browser scripts | Needs your flight feedback |
| After lift-off from the pad the navball horizon is vertical | The vehicle has no roll programme: after tilting east pitch must be controlled with A/D, or roll 90° manually first | Add automatic roll depending on feedback |
| High-pixel-density screens have only been seen as static pictures under software rendering | At 2× pixel ratio markers and line widths are already corrected to CSS pixels; look and frame rate on real devices are unverified | Confirm on real hardware |
| Conservative guards on analytic coasting | Low orbits, open orbits and the presence of separated bodies are still at most 1000× | Keep the correct event boundaries |
| Orbits are affected only by point-mass gravity and drag | No J2 precession, the orbital plane is fixed in inertial space; missions such as Sun-synchronous orbits cannot be represented | Stage 7 (expert difficulty) |
| Manoeuvre preview uses an impulse approximation | A finite-duration burn needs orbit checking and correction; nodes and ground tracks exist | Finite-burn prediction can be added later |
| Apoapsis/periapsis marker positions are unstable on near-circular orbits | When eccentricity approaches 0 the apsides are not well defined and the markers jump along the orbit | Handle depending on feedback (for example hide markers when e is very small) |
| The predicted trajectory does not predict failures and future actions | De-orbiting with the propulsion stage still gives an impact point (in reality it would burn up at high altitude); the impact point of a capsule is computed without a parachute | Could annotate on the map "failure expected at X km altitude" (later) |
| Attitude is a simplified kinematic model | Control authority is independent of thrust and dynamic pressure; the vehicle never becomes aerodynamically unstable | Stage 7 (expert difficulty) |
| The launch-pad tracking camera is reduced to a small dot once the rocket climbs | That camera is suited only to the lift-off phase | Telephoto tracking (stage 7) |
| No collision detection between separated bodies or with the vehicle | In theory they could pass through each other | Not handled for now |
| Safari not tested | Compatibility unknown | Later testing |
| WebGL context loss not handled | In rare cases the page has to be refreshed | Stage 7 |
| The night launch site has no lighting | At night the rocket has only a faint outline (the exhaust plume lights its surroundings) | Stage 7 |
| Atmosphere rendering is single scattering | The twilight zone is dark and the lower edge of the atmosphere is reddish | Optional multiple-scattering approximation |
| The console has a `THREE.Clock` deprecation warning | No functional impact (from inside React Three Fiber) | Wait for upstream |
| End-to-end tests are slow under software rendering (the full stage-5 suite about 13 minutes; the full stage-6 GEO single item about 18 minutes) and sensitive to machine load | When other tasks that fill the CPU run at the same time, several timing-related items fail | Run alone |

## 7. Tests to add in later stages (not yet existing)

- Full-mission browser tests for the remaining orbital and return missions (the full GEO mission is covered); an end-to-end test of "Continue flying" on the result panel
- Shock-layer radiative heating and high-speed return missions (not implemented yet)
- Image-comparison tests of the re-entry glow, parachutes and orbit-map pictures (need a stable rendering environment with a GPU)
- Performance benchmarks on a real GPU (frame-time distribution, not only the average frame rate — the stall problem this time shows that the average is not enough)

## Stage 6 acceptance record (2026-11-17)

Hand-over baseline 0e47e06: type-check, ESLint, 39 files / 763 tests, production build pass. Checks before the final commit: type-check, ESLint, 785 unit tests in 43 files, production build all pass.

New physics tests include: two Hohmann burns propagated to the synchronous circular orbit, combined inclination change, GSO counter-examples, longitude unwrapping, polar track, atmosphere descent boundary; host 100000× stepping and pause, whole-interval analytic interpolation, exit on thrust/control/separation, remaining node increment, momentum conservation on deployment; advanced-mission order and independent ten-second timers, short burns between samples, illegal values, failure of wrong deployment and real-propellant short pulses.

The full physics pilot flies from the launch pad to the GEO after deployment, reading only the instruments and using public commands; the development benchmark scored 92 points S, and the test requires all objectives complete and at least 85 points. The full browser pilot completes the same mission through real buttons and the keyboard, reading the read-only debug interface, without injecting an on-orbit initial state or rewriting position, velocity, propellant or mission state. A separate paused-planning test uses the 200 km initial state that free flight provides, verifying that editing a node does not change the physical state.

Browser acceptance covers all 32 items, with passing records from two serial runs rather than one all-green run:

- `npx playwright test --trace off`: 27 passed (including the full GEO, a single item of 17.9 minutes); 2 failed, 1 interrupted, 2 did not run. The two failures came from the new collapsible area making the summary locator non-unique, and from the old openApp helper wrongly switching to the free-flight page. The run was aborted after they were found, the test code was fixed, and no business assertion was loosened.
- `npx playwright test --trace off -g '暂停时规划|任务系统'`: the 5 related items all passed in 2.3 minutes; covering the failed, interrupted and not-run items above.
- Full GEO result: all five objectives complete, 100 points S (99.5546 total unrounded); period error 13.266 s, longitude swing over one sidereal day about 0.06767°. See the [raw acceptance data](../阶段六验收数据.json) and the [stage 6 report with screenshots](./stage-6-report.md).

Development flights also fixed two piloting-strategy problems: an over-aggressive initial turn overheated the fairing at about 45 km; repeated circularisation alone cannot remove the synchronous-altitude error. The initial turn was adjusted, and synchronous-altitude correction and short-pulse refinement are used; no thermal, structural or GEO limit was loosened.

Screenshots use SwiftShader and deviceScaleFactor=2, and the layout was reviewed by hand. This environment has no GPU, software rendering usually yields only 1–5 FPS, and higher values shown on individual static pictures cannot be taken as hardware performance data. Human-operated difficulty, real GPU, Safari and touch devices are still unverified.

## Stage 7 group 1 acceptance (2026-11-17)

On 2026-11-17 hand-over from 59560d5, baseline 43 files / 785 tests pass. This group currently has 47 files / 824 tests passing, with type-check, ESLint and production build passing.

New unit tests cover performance equivalence of a copied template, isolation of built-in data, separated mass after recombination, unique identifiers for repeated modules, interface rejection and low-thrust-to-weight warning, real-Simulation propellant-burning lift-off; bad blueprints, conflicting backups, custom selection across refreshes, fixed mission vehicles, storage-quota failure; validation of non-finite telemetry values / reversed order / capacity / version and boundary estimates on the time axis.

The final 11 related browser tests all pass in 3.9 minutes. Coverage: design → save/import/export → refresh → select → lift off → end → refresh → telemetry review; corrupted archives, storage failure, clearing curves; the original mission menu, language switching and manoeuvre-planning regression. The new Chinese interface is explicitly excluded from the old English plain-text assertions, while the old English metadata assertions are kept.

Final command: `npx playwright test --trace off -g '设计图纸|设计器拒绝|language selector|all seven|English flight|orbital map remains|任务系统|暂停时规划'`. After the first round of 11 passed, a screenshot revealed a log layout overlap; the layout re-test then exposed an old Worker message crossing sessions and creating duplicate single-point logs. After fixing session isolation and adding unit tests the same 11 were run again and all passed. Other browser tests not re-run this time are not counted as passing this time. Screenshots were reviewed; see the [group 1 report](./stage-7-group-1-report.md).

## Chinese/English for the interface added in stages 6 and 7 (2026-11-18)

The manoeuvre-planning panel, ground-track description, the synchronous-satellite mission (briefing, objectives, scoring, flight steps, mission strip and hints), the rocket design workshop, the telemetry-review entry in the flight log and the review interface, and the status messages of the blueprint library and flight-curve archive all gained English. The repository and the physics layer still store only the Chinese original text, and translation happens only at the interface boundary (`src/i18n/messages.ts`, `src/i18n/dataText.ts`, `src/i18n/catalog.ts`); physics parameters, mission evaluation and scoring were not changed.

- Type-check, ESLint, **48 files / 828 unit tests**, production build pass. New `src/i18n/messages.test.ts`: English of status messages, designer module names and custom propulsion-stage names, and no Chinese characters in the rocket design workshop and review interface in English. `catalog.test.ts` removed the exclusion of the synchronous-satellite mission and now checks all eight missions.
- `tests/e2e/language.spec.ts` removed the exclusion of the new Chinese areas; body text of the whole page and title / aria-label are all checked for no Chinese characters; English checks were added for the rocket design page, the eight mission briefings and nodes generated by the manoeuvre panel. **All 4 pass** (1.3 minutes).
- Regression: two items of `workshop.spec.ts` and the "paused planning" item of `geo.spec.ts` pass. The "cross-refresh test flight … review" item of `workshop.spec.ts` failed 2 of 4 runs with the error `locator.fill: Malformed value` when dragging the review time axis (Playwright filling a slider with `step="any"` with a floating-point maximum); the same test passed the other 2 times. This step involves only the slider and only text was changed this time, but it was not reproduced on the code before the change, so it cannot be confirmed whether it is a pre-existing problem.
- Not re-run: the 17.9-minute full GEO browser flight and the full `smoke.spec.ts`.

## Real rockets and parallel boosters (2026-11-20)

The game catalogue was changed from three fictional rockets to Mercury-Redstone, Soyuz-2.1a (four parallel boosters) + Soyuz MS and Atlas V 401; a physics model for parallel boosters was added.
The three original fictional rockets were moved to `src/data/testing/referenceVehicles.ts` and are used only by physics regression tests (assertions on re-entry, trim, staging, orbit propagation, etc. were derived for them).

- Type-check, ESLint and production build pass; **49 files / 836 unit tests** all pass.
  - New `parallelStaging.test.ts` (7 tests): combined thrust and specific impulse, no addition to rocket height, windward area accumulation, check of two-stage Δv against published burn time,
    the core stage continues working in the same step when the boosters burn out first, 4 separated bodies after jettison with total momentum conserved, remaining propellant carried away with the separated body when jettisoned early.
  - `missionFlights.test.ts` (18 tests) rewritten for the real rockets: suborbital vs. Freedom 7, Soyuz orbit and 51.6°, Atlas V polar orbit, Soyuz MS return; values in PHYSICS.md 22.5.
  - `geoFlight.test.ts`: the Atlas V 401 completes GTO → GEO → deployment from Cape Canaveral, score ≥ 85.
  - `design.test.ts`: copying a real rocket unchanged leaves its performance unchanged; the original interstage allows different diameters; parallel boosters can be attached only below the original core stage.
  - Tests for blueprints, language, HUD, hints and so on now use the real rockets or the reference configurations; no physics assertion was loosened.
- Browser tests (Chromium, SwiftShader, trace off):
  - 33 items other than the full GEO flight: 31 passed and 2 failed in the first round (two hard-coded old readings: lift-off thrust-to-weight ratio 1.40, the launch-azimuth note of the 51.6° mission).
    After correction these 2 passed on separate re-runs.
  - The 4 language regressions and the 1 "paused node planning" item passed again in the second round.
  - The telemetry review in `workshop.spec.ts` now drags the time axis to the end with the keyboard `End` instead of `fill()`, which triggers `Malformed value`; this item passed in the first round.
  - The full GEO browser flight (Atlas V 401, Cape Canaveral): it had failed several times before (two of those I stopped midway after noticing it was stuck), and the last run passed with **100 points (S)**,
    period error 13.5 s, longitude swing over the next sidereal day 0.06°, in 8.0 minutes, with 463 kg left in the Centaur. The causes of the earlier failures were all in the browser pilot's fine-tuning logic or in one physical constant:
    1. The cap of 8 manoeuvres was too small; during ascent with the Centaur working only 1× was used (changed to a 1.5° lift-off tilt, 5×, a cap of 16).
    2. Nodes smaller than 0.7 m/s were discarded outright, while one 0.02 s short pulse is about 0.5 m/s, so small nodes can in fact be executed (threshold lowered to 0.2 m/s).
    3. The satellite deployment impulse used to be a relative velocity of 1.5 m/s like stage separation; after the satellite changed to 1.8 t it received a larger velocity, and the period error after deployment went from 72 s to 141 s,
       exceeding the GEO limit of 120 s. It now uses a separate spring separation speed of 0.5 m/s for the satellite (an estimate, see PHYSICS.md section 12).
    4. In fine tuning, neither the "apoapsis circularisation" nor the "synchronous-altitude correction" draft targets the period, and using them alternately near synchronous altitude cancels each other out and even makes things worse;
       in addition burning while still turning gave the wrong pulse direction. Changed to: point the nose along the remaining-increment direction before burning; once in the equatorial plane and with eccentricity near the GEO range,
       if the period is too long burn a short retrograde pulse at periapsis and if too short a short prograde pulse at apoapsis; fix the period error to within 60 s before deployment.
    The same mission at unit level (`geoFlight.test.ts`) has always passed, and physics tests also confirm that a short pulse changes the orbit at GEO as expected (each 0.02 s raises the periapsis by about 25 km).
- Screenshot check (SwiftShader): the four boosters of the Soyuz are arranged around the core stage on the pad; after lift-off with the boosters jettisoned early, the core stage keeps working at 800 kN.
- Not verified: human play-test, real-GPU frame rate; the parameters marked "estimate" in the real rockets have not been checked against more reliable sources.

## Knowledge base (2026-11-24)

- Unit test `src/data/wiki.test.ts`: all seven articles present, related articles all exist; every paragraph is a Chinese/English pair, English contains no Han characters; computed numbers contain no NaN;
  cosmic velocities 7.91 / 11.19 / 16.65 km/s, gravity and escape speed of the Moon and Mars derived from μ and mean radius differ from the sources by < 0.5%;
  200 km→GEO Hohmann about 2.45 + 1.48 km/s, Earth–Moon transfer about 3.1 km/s and 5 days, Earth–Mars Hohmann about 259 days with a phase angle of about 44°.
- Browser test `tests/e2e/wiki.spec.ts`: opens the seven articles; rocket-equation calculator (300 s, 100 t→50 t gives 2,039 m/s, invalid input shows "—");
  Δv table of the three rockets; related-article navigation; circular-orbit calculator (Moon 100 km period 117.8 minutes); no Han characters in English; the selected article is kept after refresh.
  Run together with `language.spec.ts`, all 5 pass.
- Screenshot check (SwiftShader): article list, formula box, tables, the "In the game" box and the related-article layout are fine.

## Interplanetary launch-window calculator (2026-11-24)

- Unit tests `src/game/interplanetary/interplanetary.test.ts` (15 tests):
  - Ephemeris: the heliocentric direction of the Earth agrees with the project's independent Sun-direction formula (after removing precession < 0.03°); at the oppositions of Mars 2018-07-27, 2020-10-13, 2025-01-16,
    Jupiter 2023-11-03 and Saturn 2023-08-27 the ecliptic longitude differs from Earth's by < 1°; speeds agree with the vis-viva equation; Table 1 and Table 2 differ by < 0.5°.
  - Lambert: v₁, v₂ of Curtis example 5.2 to 0.001 km/s; the solved orbit propagated by Kepler over Δt returns to the end point (relative error < 1e-7).
  - Windows: the best Mars departure day in 2020 lies between 20 June and 1 September (Perseverance launched 07-30, Tianwen-1 07-23), departure Δv 3.4–3.9 km/s;
    the 2005 Venus window contains the Venus Express launch date 2005-11-09; spacing of consecutive windows for Mars, Venus, Jupiter, Saturn differs from the synodic period by < 8%;
    the C3 of Perseverance's actual dates (2020-07-30 → 2021-02-18) is within 10–20 km²/s².
  - Not yet compared point by point with JPL Horizons or porkchop plots in the mission-design literature; for the nominal accuracy see the JPL page (Mars longitude about 40″).
- Browser test `tests/e2e/launchWindows.spec.ts`: the Mars 2026 window (October–November, total Δv 4–5 km/s), porkchop hover and selection,
  the second window in 2028, the flight-time cap hint for Jupiter and relaxing it to 5 years, arrival Δv of 0 for a flyby, switching to Table 2 from 2049, no Han characters in English. Pass.
- Measured (printed by unit tests, captured into a large elliptical orbit): Mars 2026-10-31 → 2027-09-07, departure 3.64 + insertion 0.77 km/s;
  Jupiter from 2026-10-27, departure about 6.6 km/s; Saturn about 7.3–7.9 km/s; searching 5 years takes about 0.1–0.2 s per planet (Node, outside headless Chromium).

## Gravity assist and point-by-point comparison with JPL Horizons (2026-11-24)

Reference data: `scripts/fetch-horizons.mjs` downloads from the JPL Horizons API (DE441) and stores them in `src/game/interplanetary/testing/horizons/` (about 240 KB, committed with the repository, tests do not go online).

**Approximate ephemeris vs. Horizons** (`horizons.test.ts`, 2000–2050 every 60 days, maximum error; in parentheses the nominal error published by JPL):

| Body | Longitude | Latitude | Distance |
| --- | --- | --- | --- |
| Mercury | 27.8″ (15) | 3.4″ (1) | 1,800 km (1,000) |
| Venus | 26.2″ (20) | 1.4″ (1) | 6,100 km (4,000) |
| Earth–Moon barycentre | 21.0″ (20) | 2.3″ (8) | 7,500 km (6,000) |
| Mars | 100.2″ (40) | 3.0″ (2) | 39,500 km (25,000) |
| Jupiter | 516″ (400) | 10.5″ (10) | 622,000 km (600,000) |
| Saturn | 558″ (600) | 27.0″ (25) | 2,811,000 km (1,500,000) |
| Uranus | 113″ (50) | 3.3″ (2) | 1,170,000 km (1,000,000) |
| Neptune | 58″ (10) | 1.3″ (1) | 1,270,000 km (200,000) |

For most bodies the maximum error exceeds the nominal JPL error (by up to about 6 times, Neptune's distance): the nominal values are typical values given at the time from a fit to DE200, and here the comparison is with DE441 and takes the maximum over 50 years. The largest longitude error is about 0.16° (Saturn), which has very little effect on choosing a launch window.

**Point-by-point porkchop comparison**: for the same set of departure days × flight times, the Lambert problem is solved with the Horizons state (Earth taken as the geocentre 399) and with the approximate ephemeris (Earth–Moon barycentre) respectively.

| Window | Coloured cells | C3 error max / median | Within best +1 km/s: C3 max, total Δv max | Optimum |
| --- | --- | --- | --- | --- |
| Mars 2026 (departure every 3 days × 120–420 days every 5 days) | 1,980 | 1.09 / 0.071 km²/s² | 0.20 km²/s², 11 m/s | Same departure day, both fly 310 days; 4407.3 vs 4407.2 m/s |
| Venus 2026 (every 3 days × 70–230 days every 4 days) | 1,196 | 0.16 / 0.066 | 0.13, 5 m/s | Same day, both fly 182 days; 4571.0 vs 4571.4 m/s |
| Jupiter 2026 (every 2 days × 451–1241 days every 10 days) | 2,610 | 2.09 / 0.198 | 0.51, 17 m/s | Same day, both fly 1241 days; 8440.8 vs 8432.7 m/s |

The median C3 error mainly comes from the velocity difference between the geocentre and the Earth–Moon barycentre (about 12 m/s); the maximum error occurs in cells with very high C3 far from the optimum (the Mars cell has C3 of 37).
No point-by-point comparison was made with the porkchop plots in the mission-design literature (such as NASA's Mission Design Handbook): the hosts of that literature are not in the network allowlist of this environment.

**Gravity assist vs. the real Voyager trajectories** (`flyby.test.ts`): using the real launch dates and closest-approach times (obtained from the Voyager–planet distance in Horizons), the flybys calculated by this model compared with the real trajectories in Horizons:

| Flyby | Turn angle model / actual | Periapsis distance model / actual | v∞ in model / actual | Burn to add |
| --- | --- | --- | --- | --- |
| Voyager 1 Jupiter 1979-03-05 | 98.5° / 98.1° | 338,516 / 348,487 km | 10.94 / 10.83 km/s | 2 m/s |
| Voyager 2 Jupiter 1979-07-09 | 97.0° / 96.9° | 693,104 / 721,375 km | 7.89 / 7.67 km/s | 45 m/s |
| Voyager 2 Saturn 1981-08-26 | 84.9° / 84.9° | 157,967 / 160,787 km | 10.80 / 10.69 km/s | 43 m/s |
| Voyager 2 Uranus 1986-01-24 | 23.0° / 23.0° | 107,120 / 107,154 km | 14.75 / 14.74 km/s | 10 m/s |

Searching Earth–Jupiter–Saturn in 1976–1978, the optimiser gives the cheapest departure day as 1977-09-03 (Voyager 1 launched 1977-09-05).
Mercury via a Venus gravity assist (2026–2031) is best at 4.12 km/s, while a direct flight is best at about 5.1 km/s.
Earth–Venus–Earth–Jupiter: without resonant legs the Earth flyby needs about 2.5 km/s of extra burn, and the total Δv is similar to flying directly to Jupiter — this is a model limitation (the real VEEGA relies on the Earth–Earth two-year resonant leg), and the interface flags "flyby too low".

Browser test `launchWindows.spec.ts`, second item: the route to Saturn via Jupiter (background thread, about 1–2 s), the sum of all Δv items equals the total Δv, at least one gravity-assist solution is cheaper than the direct flight, adding and removing custom route stops, English interface. Pass.

## Knowledge-base "Orbital showcase" (2026-11-24)

- `wiki.test.ts`: all eleven articles present, both languages complete; the Voyager reference data (closest-approach times, distances) agrees with the Horizons reference files, and the turn angles recomputed by this model differ from the reference values by < 1°.
- New regression test in `orbital.test.ts`: heliocentric hyperbolas (of the scale of Voyager 2's Saturn–Uranus leg) converge when propagated over 10³–6.7×10⁷ s, energy and angular momentum are conserved, forward and backward propagation return to the starting point. Before the fix this test failed (the result was Infinity).
- `wiki.spec.ts`: opens all eleven articles; the Voyager Grand Tour table (3 flybys of Voyager 2, 1 of Voyager 1), trajectory diagram; related-article navigation; no Han characters in English; the article is kept after refresh. Pass.
- Screenshot check: the trajectory diagram of Voyager 2 Earth→Jupiter→Saturn→Uranus→Neptune displays correctly (it collapsed to a point before the fix).
- All 871 unit tests pass.

## Performance review (2026-11-25)

Benchmark: `npm run bench` (Node, single thread, median after one warm-up per scenario; same machine, two runs).

| Scenario | Before optimisation | After optimisation |
| --- | --- | --- |
| Ascent 150 s (Soyuz, 7500 steps) | 26–36 ms | 24 ms |
| Orbit 20000 steps (vacuum RK4) | 40–45 ms | 34–36 ms |
| Trajectory prediction ×40 | 14–16 ms | 13–14 ms |
| Snapshot ×2000 | 2.7–2.8 ms | 1.9–2.4 ms |
| Mars 10-year window + porkchop | 144–152 ms | 59–61 ms |
| Jupiter 10-year window | 240–255 ms | 92–106 ms |
| Earth–Jupiter–Saturn gravity-assist route | 510–531 ms | 254–263 ms |

Consistency of results (compared item by item with the commit before optimisation):
- Soyuz 600 s flight (with three stagings): relative differences of final position and velocity 5e-16 and 1e-15 (floating-point rounding), mass bit-identical.
- Lambert solving: 20 thousand random problems, the solvable/unsolvable decisions are completely identical, and the maximum relative difference of velocity is 3.4e-8 (the convergence criterion is still a relative flight-time error of 1e-9).
- Mars 10-year window: same dates (the optimum moves at most about 100 s, Δv difference 2e-6 m/s); the dates and Δv of the 9 solutions of the gravity-assist route are the same.
- All 871 unit tests, the JPL Horizons comparison and the Voyager check pass as usual.

Measured in the browser (SwiftShader, median of 5 runs each): switching to Mercury and searching 20 years —
before optimisation the result appeared after 2066 ms with a longest main-thread stall of 1506 ms; after optimisation the result appears after 828 ms with no main-thread long task over 50 ms (the computation is in a background thread).

Tried but reverted: making the launch windows and knowledge base load on demand reduced the main bundle from 494 KB to 378 KB (gzip 174 → 131 KB),
but with a simulated 4× CPU slowdown and a 20 Mbit/s network the time for the main menu to appear on first paint did not improve (median 894 vs 900 ms, 10 runs) — first paint mostly waits for Three.js;
with React.lazy the first time a tab was opened it was slower by more than a frame. With no measurable gain it was restored to direct loading.

Browser tests: of the 28 smoke and design-workshop tests 27 passed at once; the "1000× time warp" item failed when the whole suite ran continuously with a measured rate of 1140× (limit 1100×),
and passed 3 times when re-run alone. The cause is that the start and end readings come from telemetry refreshed only every 100 ms, which can be stale under heavy load; it was changed to record the start and end times at the moment telemetry is freshly refreshed (bounds unchanged), and 3 re-runs passed.
The 7 knowledge-base, launch-window and language tests passed.

Not tested: rendering frame rate on a real GPU and React rendering (telemetry is pushed to React only 10 times per second, and the flight picture reads snapshots directly; nothing needing change was found).

## Five-language interface regression

`src/i18n/translations.test.ts` and `src/stores/gameStore.test.ts` cover additional languages, runtime values, mission identifiers and saved preferences. The Spanish, French and Japanese case in `tests/e2e/language.spec.ts` checks menu switching, HTML language tags, reload persistence and mission briefings. Flight plans and key terms have separate reviewed text. Some machine-translated entries fall back to English when numeric values cannot be preserved reliably. Longer knowledge-base text still needs native-speaker review.
