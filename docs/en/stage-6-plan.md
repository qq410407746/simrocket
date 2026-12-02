# Stage 6 Implementation Plan

[简体中文](../阶段六实施计划.md)

Date: 2026-11-16. Starting point: 0e47e06 on feature/001 (after the user's hand-over at 0331884, the language UI and the hand-over document were committed).
Baseline: type-check, ESLint and 763 unit tests in 39 files pass. Old end-to-end results were not counted as results of this run.

## Implementation order

1. Orbit-computation foundations: manoeuvre nodes, transfers and inclination changes, ground tracks, synchronous/geostationary orbit diagnostics; independent physics tests.
2. Analytic coasting on the host: keep the 0.02 s time grid, merge physics steps in unpowered, uncontrolled vacuum intervals; stop early at the atmosphere, manoeuvre nodes and separated-body boundaries. High warp factors 10000× and 100000×. Finite thrust still uses the existing RK4.
3. Manoeuvre commands and interface: node time, prograde/radial/normal Δv, preview orbit, direction hold, countdown and remaining Δv; the player burns and cuts off manually. Add target orbits and ground track.
4. Satellite mission: Zenith 3 from launch, several orbital objectives confirmed in order, GEO verified after deployment; new metrics and flight steps.
5. Complete test-pilot flight, at least one browser end-to-end mission, all pre-commit checks, the seven documents synchronised, stage report.

Every step stays runnable, with small commits to feature/001; no PR is created. Until feedback is received, existing rocket performance, automatic roll and the freedom of mission configuration are not changed. Shock-layer radiative heating is optional and not part of the required acceptance for this stage.

## Physical definitions and derivations

- The existing universal-variable Kepler propagation is reused. Analytic propagation handles only two-body vacuum translation; it is not treated as an integrator for drag or thrust. The model's top of the atmosphere is 1000 km; when an ellipse crosses radius R+h, the descending intersection is found from cosν=(p/r−1)/e, and the time to the next boundary from M=E−e sinE and n=√(μ/a³).
- The manoeuvre basis vectors follow the existing pointing convention: P=v/|v|, N=(r×v)/|r×v|, R=P×N. Δv=ΔvP·P+ΔvR·R+ΔvN·N. The preview propagates to the node and then adds an impulse to the velocity; real flight integrates thrust, mass flow and attitude and must show the finite-burn error.
- Vis-viva: v²=μ(2/r−1/a). Hohmann transfer a=(r1+r2)/2; first Δv=√(μ(2/r1−1/a))−√(μ/r1); second is the target circular-orbit speed minus the transfer-apoapsis speed. Combined inclination-change burn Δv=√(v1²+v2²−2v1v2 cosΔi); inclination can only be removed on the intersection line of the target orbital plane.
- Synchronous radius r_sync=(μ/ω_Earth²)^(1/3), period 2π/ω_Earth; the solar day of 86400 s must not be used. GSO checks only the period; GEO also checks a prograde equatorial orbit, small eccentricity and the sub-satellite longitude swing over one sidereal day, to avoid period aliasing from looking only at the two ends.
- Ground track: each predicted point uses the ECI→ECEF transformation at its own time θ(t)=θ0+ωt, then latitude and longitude are computed; the line is broken at the ±180° meridian.
- Deployment keeps conservation of mass, centre of mass and separation impulse; a mission may not be completed by editing the orbit directly.

## Test plan

Physics: hand-calculated Hohmann transfer, vector and energy checks for combined manoeuvres; elliptical/equatorial/polar ground tracks and the date line; GSO-but-not-GEO counter-examples, sidereal vs. solar day; long-term conservation of analytic propagation, continuity at switch-over, crossing the atmosphere boundary, boundaries of ignition/separation/pause/node.

Missions: several objectives each with its own continuous cut-off hold; wrong order and early deployment, wrong inclination/period/eccentricity fail; scoring and regression of old missions. The test pilot may change state only through public commands: it never writes position or velocity and never adds propellant.

Interface: planning and burning on a real page, orbit preview, ground track, deployment and results; Playwright with the existing browser, SwiftShader, --trace off, screenshots at deviceScaleFactor 2. No CPU-heavy work runs at the same time as end-to-end tests. There is no real GPU, so no real-GPU frame rate is reported.

Before every commit: npm run typecheck, npm run lint, npm test, npm run build. If a push is rejected, fetch/pull --rebase, run npm ci if the lock file changed, then run the complete checks again; retry the network up to four times.
