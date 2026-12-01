# Stage 6: Advanced Orbital Missions Report

[简体中文](../阶段六报告.md)

Date: 2026-11-17. Branch: `feature/001`. Stage 6 is complete; stage 7 has not started.

## What was done

1. **Analytic coasting and high warp**: safe vacuum intervals use Kepler propagation and support 10000× and 100000×. The top of the atmosphere is still 1000 km; thrust, manual control, separated bodies, parachutes and the node-preparation interval prevent fast coasting or force a lower rate. Physics time still lands on the 0.02 s grid.
2. **Single-node manoeuvre planning**: double-click the orbit to pick a point, or enter a delay and prograde / radial / normal increments; the node, the preview orbit after the burn, the estimated burn duration and the remaining Δv are shown. The navball has a manoeuvre marker, and the vehicle can hold the manoeuvre direction. The player performs the burn and cut-off.
3. **Map**: the next revolution's ground track on the sphere and the latitude–longitude grid, correctly accounting for Earth rotation; mission target reference orbits; the view re-frames automatically to include the preview orbit when a node is created or modified. Unconstrained orbital-plane angles follow the current orbit and add no hidden mission restrictions.
4. **GTO, circularisation and inclination change**: four kinds of draft are offered — GTO injection, equatorial-node circularisation, apoapsis circularisation and synchronous-altitude correction. Equatorial-node circularisation combines the speed change and the inclination change into one vector manoeuvre.
5. **Synchronous checks and mission**: GSO checks the sidereal-day period; GEO also checks eccentricity, inclination and the sub-satellite longitude swing over the next sidereal day. Zenith 3 launches from Kourou and confirms, in order, the parking orbit, GTO, GEO, deployment and the GEO after deployment; each orbit objective is held independently for 10 s.
6. **Fine control**: the upper stage has a minimum throttle of 100%, and player-triggered 0.1 s and 0.02 s short pulses are added; they consume propellant per real physics step and then cut off, so a low-throttle command cannot pretend to lower the thrust. Separating the last stage directly is also correctly recorded as satellite deployment.

The original rocket parameters, the 4500 kg satellite mass and the scoring of the old seven missions were not changed. The new mission scores period and longitude stability; completing all objectives is worth 70 points.

## Acceptance

| Item | Current evidence |
| --- | --- |
| Type-check | Pass |
| ESLint and layering constraints | Pass; the game layer imports no React, Three or state library |
| Unit tests | 785 tests in 43 files, all pass |
| Production build | Pass |
| Full physics pilot | Flies from the launch pad to the GEO after deployment; asserts success, all objectives complete and at least 85 points; the development benchmark flight scored 92, grade S |
| Browser tests | All 32 have a passing record: 27 passed in the first round, and after fixing test issues another 5 passed on re-run; pre-installed Playwright, SwiftShader, trace off |
| Screenshots | deviceScaleFactor=2; manoeuvre planning, ground track and mission-complete screenshots reviewed |

The physics tests cover the actual propagation of a Hohmann transfer, vectors of combined manoeuvres, synchronous counter-examples that are not GEO (inclined, eccentric, retrograde), the difference between solar and sidereal days, ground tracks crossing the date line, a GTO descent crossing the atmosphere boundary, 100000× host stepping and pause, mixed-propagation interpolation, continuous confirmation of short burns, conservation of momentum on deployment, real propellant pulses, and failure of the advanced mission with the wrong order or wrong deployment.

The full browser pilot reads only the instruments and a read-only debug interface and acts through the existing buttons and keyboard; it does not inject an initial on-orbit state and never rewrites position, velocity, propellant or mission state.

The complete browser mission obtained **100 points, grade S** (99.5546 unrounded), a period error of **13.266 s**, a longitude swing over the next sidereal day of **0.06767°**, with all five objectives complete. The actual GEO flight took 17.9 minutes by itself. After two test-helper problems of the first full run were fixed, the 5 related tests passed in 2.3 minutes; for round-by-round results see [TESTING](./TESTING.md).

[Raw acceptance data](../阶段六验收数据.json) · [Manoeuvre planning screenshot](../screenshots/阶段六机动规划.png) · [Ground track screenshot](../screenshots/阶段六地面轨迹.png)

![Full GEO mission complete](../screenshots/阶段六任务完成.png)

## Problems found and fixed

- A normal drop to a lower warp rate at high warp was originally counted as "computation cannot keep up"; physical limits are now distinguished from performance frame drops.
- A short burn between two UI samples could slip past the orbit-hold timer; the physics thread now records the last time of actual thrust or separation, so high warp cannot skip the re-confirmation.
- Linear/cubic interpolation across thousands of seconds drew the orbit as a chord; Kepler interpolation is used only when the entire interval was propagated analytically, and mixed intervals and separation discontinuities keep their protection.
- Several orbit objectives of a mission cannot share one ten-second confirmation, and later objectives cannot reuse the parking-orbit teaching hint; progress and hints now follow each objective.
- The first browser flight overheated the fairing at about 45 km because of input delay and an over-aggressive turn. The test pilot's initial turn and control gain were adjusted; no thermal or structural limit was relaxed.
- The second browser flight completed the parking orbit, GTO and equatorial circularisation but the apoapsis was slightly high; repeating circularisation could not remove the synchronous-altitude error. The test pilot switched to the synchronous-altitude correction and another circularisation, and refined with short pulses.
- Screenshot review found that the manoeuvre description crowded out the first screen; the countdown and action buttons were moved to the front, and the editor and description were collapsed. The mission strip expands the readings of the current objective only, so long text for five objectives does not push the interface out.
- The new collapsible area made the summary locator in the tests match several elements; it now locates direct children only. The openApp helper of the old mission tests wrongly switched to free flight; the free-flight test now selects it itself; all 5 related regression tests pass.
- The manoeuvre preview is an instantaneous impulse; a long GTO burn has gravity and geometry losses. The interface and the briefing explicitly require checking the real apoapsis and, if necessary, burning more prograde; the preview is not dressed up as an exact finite-burn solution.

## Not completed or not verified

- Optional shock-layer radiative heating was not done; no high-speed GTO/GEO return mission was added.
- No human has completed this stage's missions, and there is no real-GPU performance, Safari or touch-device acceptance. Software rendering usually yields only 1–5 FPS, and higher instantaneous values on static screenshots do not represent hardware frame rates.
- Attitude following at high warp is still a kinematic approximation, with no real torque or RCS propellant consumption; short pulses reuse the engine model without a start-up transient.
- There is only one manoeuvre node; no multi-node optimisation, finite-burn trajectory optimisation, rendezvous and docking, automatic manoeuvre execution or long-term station keeping; J2 and lunisolar gravity are not modelled.
- The ground-track plane map has no land base map. The target orbit is a single reference curve, not a shaded tolerance region.
- A vacuum batch is at most 60 s, and the maximum altitude includes apoapses crossed within it; extremes such as speed are sampled at batch end points, with no guarantee of 0.02 s extreme resolution.
- The new interface, documents and commits were in Chinese; the English interface of the seven original missions committed by the user was kept. Flight curves still cannot be replayed persistently, and the log is still LocalStorage.

## Items needing the user's confirmation

- Feedback on mission difficulty, scoring and hints after real play.
- Whether to keep not adding automatic roll; for now the earlier decision is followed and none was added.
- Whether missions may change the rocket and launch site; currently fixed.
- Whether to tighten the Δv margins of the original rockets; for now the parameters and the old scoring are kept, and the GTO/GEO mission uses a larger velocity budget.
- Whether to go on to stage 7 after stage-6 acceptance; the next stage will not start before confirmation.

## Plan for the next stage (not started)

First decide priorities from play-test feedback, then do rocket design / more payloads, optional autopilot, save and settings improvements, and real-device performance and compatibility work in steps. Complex attitude dynamics and expert physics such as J2 need separately defined acceptance; the current kinematic attitude and two-body orbits must not be described as covered.
