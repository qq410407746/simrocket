# System Architecture

[简体中文](../../ARCHITECTURE.md)

> Stage 7 in progress (2026-11-17): group 1 (rocket design and saves) has been accepted; 824 unit tests and 11 related browser tests pass. See the [group 1 report](./stage-7-group-1-report.md) and the [implementation plan](./stage-7-plan.md).

This document describes the actual current architecture of Orbital Frontier, and the extension points it reserves for later stages.

## 1. Design principles

1. **There is a single authoritative source of physical state**: the simulator (running in a Web Worker). Rendering and the UI only read the snapshots it publishes
   and never modify the physical state in the reverse direction.
2. **The physics layer is pure TypeScript**: it depends on no React, Three.js, DOM or state library and can be tested on its own in Node.
   This rule is enforced by ESLint's `no-restricted-imports` (see `eslint.config.js`).
3. **Rendering frame rate is decoupled from the physics step**: physics advances with a fixed step; rendering interpolates between snapshots.
4. **All core computation is double precision and in SI units**: only the camera-relative coordinates finally handed to the GPU are float32;
   conversion to km, t, kN, ° happens only in the display layer.
5. **Invalid numbers do not spread**: NaN / Infinity are intercepted at three gates — before the simulation host publishes a snapshot, after frame-driver interpolation, and in display formatting.

## 2. Layers and dependency direction

```
┌──────────────────────────────────────────────────────────────────────┐
│ User interface layer    src/components  src/app                      │
│ (React DOM + Tailwind: main menu, flight HUD)                        │
├──────────────────────────────────────────────────────────────────────┤
│ 3D rendering layer      src/rendering                                │
│ (React Three Fiber: planet, launch site, rocket, camera, lighting)   │
├──────────────────────────────────────────────────────────────────────┤
│ State management layer  src/stores                                   │
│ (Zustand stores + the simRuntime runtime hub)                        │
├──────────────────────────────────────────────────────────────────────┤
│ Thread boundary         src/workers                                  │
│ (Worker entry point, main-thread client)                             │
├──────────────────────────────────────────────────────────────────────┤
│ Game logic layer        src/game/simulation  src/game/telemetry      │
│ (simulator, clock, protocol, interpolation, trajectory prediction,   │
│  start conditions, telemetry derivation, flight recorder)            │
│                         src/game/missions                            │
│ (mission evaluation, scoring, progress and unlocks, flight log,      │
│  launch guidance — read-only on telemetry, pure logic)               │
├──────────────────────────────────────────────────────────────────────┤
│ Physics layer           src/game/physics  src/game/vehicles          │
│ (constants, maths, reference frames, gravity, ephemeris, atmosphere, │
│  aerodynamics, propulsion, integration, attitude and pointing,       │
│  orbital elements and Kepler propagation, launch azimuth, trim angle │
│  of attack, aerodynamic heating and thermal protection, mass         │
│  properties)                                                         │
├──────────────────────────────────────────────────────────────────────┤
│ Content data     src/data (rocket catalogue, launch sites, surface   │
│                  materials, mission catalogue)                       │
│ Data storage     LocalStorage (settings/progress/blueprints) +       │
│                  IndexedDB (telemetry)                               │
└──────────────────────────────────────────────────────────────────────┘
```

Dependencies are only allowed to point downwards. `src/game/**` must not import `react`, `three`, `zustand` or `@react-three/*`,
and must not import `rendering` / `components` / `app` / `stores`. `src/data` depends only on the types and constants in `game`.

### 2.1 Where the mission system sits (`src/game/missions`)

The mission system is a **read-only consumer of physical state**. It is not in the physics thread and sends no commands to it:

```
Physics thread ──snapshot──▶ simRuntime ──(10 Hz)──▶ deriveTelemetry ──▶ updateMission(mission, state, {telemetry, statistics, result})
                                                                    │
                          useSimStore.mission / missionScore ◀──────┤
                          useCareerStore (progress, flight log) ◀───┘ (when the mission has a conclusion, or the flight ends)
```

| Module | Responsibility |
| --- | --- |
| `tracker.ts` | State reduction: `updateMission(mission, old state, input) → new state`. Returns the same object when nothing changes |
| `scoring.ts` | Metrics → score → grade |
| `career.ts`, `logbook.ts` | Progress and unlocks, flight-log entries; validation when a save is read back |
| `guidance.ts` | Launch azimuth → key combinations. Shared by the interface hints and the test pilots, so that "what the hint says" and "how the test flies" agree |
| `testing/flyMission.ts` | Test helper: pilot + simulator + 10 Hz mission evaluation, with the same data flow as the runtime |

Why it sits in the main thread, evaluated at 10 Hz, rather than inside the physics step: evaluation uses only quantities that **cannot be missed by sampling** —
maximum altitude is the statistic accumulated step by step by the physics thread; reaching orbit requires "satisfied continuously for 10 seconds after cut-off" (a persistent state); landing and destruction come from the flight result (which no longer changes once it appears).
At 1000× two consecutive evaluations are about 100 seconds of simulated time apart, and the result is unaffected (tested). Mission evaluation does not modify the physical state; synchronous diagnostics on the main thread have an independent computation cost.

The mission catalogue (`src/data/missions.ts`) is pure data: objectives, scoring items, text, unlock relations. Adding a mission needs no change to the evaluation code
unless a new objective type (`ObjectiveSpec`) or a new scoring metric (`MetricId`) is required.

## 3. Threading model and data flow

```
                 Main thread                                   Web Worker
┌─────────────────────────────────────────┐        ┌──────────────────────────────┐
│  React UI ──commands──▶ simRuntime       │        │  simulation.worker.ts        │
│                       │                  │ SimCommand │    │                     │
│                       └── SimulationClient ═══════════▶ SimulationHost          │
│                                          │        │      │  FixedStepClock       │
│  simRuntime.snapshots (SnapshotBuffer) ◀═══════════      │  (wall clock × rate → steps)│
│        │                  ▲   SimEvent   │ snapshots ≈60 Hz   ▼                  │
│        │ every render frame │            │        │   Simulation.step()         │
│        ▼                  │ throttled 10 Hz        │   (authoritative physical state)│
│  FrameDriver ─▶ frameState│              │        └──────────────────────────────┘
│   (RenderClock + interpolation) └─▶ useSimStore ─▶ React HUD
│        │
│        ▼
│  CameraRig ─▶ scene-object placement / shader uniforms ─▶ WebGL
└─────────────────────────────────────────┘
```

### 3.1 Message protocol (`src/game/simulation/types.ts`)

Main thread → simulator (`SimCommand`):

| Command | Meaning |
| --- | --- |
| `init { config }` | Start a new simulation session with the given vehicle, launch site and epoch (optional `initialState`: start directly from some flight state) |
| `setPaused { paused }` | Pause / resume |
| `setTimeWarp { warp }` | Set the time warp (1, 2, 5, 10, 100, 1000); clamped when above the currently allowed limit |
| `setThrottle { throttle }` | Throttle command 0–1 |
| `setAttitudeInput { input }` | Attitude control input (pitch / yaw / roll, each −1…1) |
| `setAttitudeMode { mode }` | Auto-pointing mode: manual / prograde / retrograde / normal / anti-normal / radial out / radial in / trimmed re-entry |
| `stage` | Next step of the flight sequence: ignite → separate the current stage and ignite the next → payload engine ignition; when the current stage has propellant but is not enabled, enable it first |
| `jettisonFairing` | Jettison the fairing |
| `deployParachute` | Deploy parachute: drogue → main (only effective for a capsule that has separated from the propulsion stage) |
| `jettisonHeatShield` | Jettison the heat shield (only effective for a capsule that has separated from the propulsion stage) |
| `setBankAngle` | Bank-angle command for trimmed re-entry [rad]: 0 lift up, positive to the right, π lift down |
| `dispose` | End the session |

Simulator → main thread (`SimEvent`):

| Event | Meaning |
| --- | --- |
| `ready` | Initialisation complete; carries the epoch Julian date, the epoch Earth rotation angle and the physics step |
| `snapshot` | State snapshot (about 60 Hz, with one more sent immediately after a command is executed) |
| `flightEvents` | Discrete flight events: ignition, lift-off, propellant exhaustion, separation, fairing jettison, drogue/main parachute open, parachute destroyed, landing, destruction |
| `prediction` | Trajectory prediction (about 2 Hz): polyline points, time of each point, predicted impact point; when not applicable a single `null` is sent to clear it |
| `error` | Simulation error (for example an invalid number appears in the state); the simulation has stopped |

Contents of a snapshot (`SimSnapshot`): simulation time, commanded warp and currently allowed maximum warp, actual rate, Earth rotation angle,
vehicle state (kinematic state, attachment and propellant of each stage, throttle, pointing mode, force diagnostics, thermal state of the three thermal zones, parachute state),
lift-off time, flight statistics (including maximum heat flux, highest surface temperature, maximum heat load), flight result (including destruction cause and the failed thermal zone), list of separated bodies.

Orbital elements are **not** in the snapshot: they are pure functions of (r, v) and are computed on demand by the consumer (`telemetry.deriveOrbit` for the instruments,
and the orbit map recomputes them every frame from the interpolated (r, v)), which keeps the snapshot minimal and keeps the drawn orbit always consistent with the drawn vehicle position.

All messages are plain data objects that can be structured-cloned.

### 3.2 Why the logic lives in `SimulationHost` and not in the Worker file

`simulation.worker.ts` is only a dozen lines of "glue". All protocol and scheduling logic is in `SimulationHost`, which depends only on two injected functions
(send a message, get the time), so that:

- it can be driven by a fake clock in Node tests (see `simulation.test.ts`);
- when a Worker cannot be created, `SimulationClient` runs the same class on the main thread as a fallback, and the interface honestly shows "Main thread (degraded)".

### 3.3 Fixed step and time warp

`FixedStepClock` uses an accumulator to convert "wall-clock time × rate" into an integer number of physics steps (step `PHYSICS_DT = 0.02 s`).
Simulation time = step count × step size (integer count, no floating-point accumulation drift). The number of steps in one tick is capped; the excess is discarded and counted in
`simRate`, so when computation cannot keep up with the commanded rate, the interface shows the **actual** rate.

The step size of the numerical path is unchanged; the analytic path merges integer steps and never speeds up by enlarging the RK4 step. The per-step CPU times measured in stage 3 are a historical baseline and do not represent stage-6 performance. `Simulation.maxTimeWarp` gives the allowed limit from the physical state (5× with the engine burning or control input,
10× when coasting below 70 km). The host checks the limit **after every numerical step or analytic batch**: for example when coasting into the atmosphere at 1000×,
the rate drops from the very step that crosses 70 km rather than at the next scheduling period.

### 3.4 Inside the simulator (`Simulation.ts`)

```
step()
 ├─ prelaunch: the launch pad (analytic solution). After ignition thrust is computed; thrust > supporting force → release at the start of this step and switch to flight
 ├─ flight:
 │    0. Parachute: phase advance (drogue → main), current drag area, destroyed when limits are exceeded
 │    1. Attitude: first-order response of angular rate, turning half a step first (operator splitting); under a canopy it is straightened by the lines and does not respond to control
 │    2. Propulsion: burnable time this step = min(dt, remaining propellant / flow rate)
 │    3. Powered segment RK4 (thrust + aerodynamics + gravity, mass decreasing linearly) → emits an event if the propellant runs out
 │    4. Unpowered segment RK4 (remaining time of this step)
 │    5. After each segment check ground contact; if in contact, bisect the time within the segment → landed / destroyed (by the touchdown limits of the current configuration)
 │    6. Turn attitude another half step; compute the force diagnostics at the end of the step (drag, lift, lateral load, reference heat flux)
 │    7. Thermal: advance each of the three thermal zones one step (convection, radiation, conduction, ablation) → thermal failure breaks the vehicle up in the air
 │    8. Structure: g-load, dynamic pressure or lateral aerodynamic load exceeding limits for 0.2 s continuously → in-air break-up
 ├─ landed / destroyed: fixed in the Earth-fixed frame (the touchdown point, or the place of the in-air break-up)
 └─ Separated bodies: each does an RK4 of gravity + drag (no heating or break-up)
```

The force computation (`VehicleForceModel`) and the integrator (`Rk4Integrator`) use scalar operations and reuse scratch objects, so no memory is allocated inside a physics step.

**Source of attitude commands** (`bodyRateCommand`): with manual input or in manual mode the keyboard input is used; otherwise auto-pointing computes the target direction from (r, v)
and generates an angular-rate command (`physics/attitude/pointing.ts`). Both output the same quantity (a body-frame angular-rate command),
and the subsequent attitude response and integration are identical — auto-pointing is not a separate physical channel.

**Thermal zones and structural limits change with the configuration** (`refreshStructure`): after staging or fairing jettison it re-determines which component each of the three thermal zones belongs to
(`configurationThermalZones` in `vehicles/configuration.ts`), the current structural limits, touchdown limits, and whether a parachute is available.
A thermal zone whose ownership changes restarts from ambient temperature; one whose ownership is unchanged continues its state. The thermal model itself is a pure-function module (`physics/thermodynamics`);
the simulator only hands it the density, speed and angle of attack of each step and reacts to the failures it reports.

**Trajectory prediction** (`predictTrajectory`): `SimulationHost` calls it about every 0.5 s. It propagates on a copy of the state with a second force-model instance and a second integrator
(thrust zero, step adapted to the environment), so it does not alter the real state and does not use the scratch objects of the real integration.
A prediction has at most 8000 steps and measures in the order of milliseconds. A stable orbit with a periapsis above 150 km is not numerically predicted.

### 3.5 Render interpolation

- `SnapshotBuffer` keeps the latest 16 snapshots.
- `RenderClock` maintains a continuous "simulation time for rendering", advancing at the actual rate and smoothly converging to "latest snapshot time − 25 ms × rate",
  so that rendering is normally between two snapshots (interpolation) rather than outside them (extrapolation).
- Positions use cubic Hermite interpolation (using the velocities at both ends), and attitudes use spherical quaternion interpolation.
  For the circular motion of the launch pad with Earth rotation, the interpolation error at 1000× and 60 Hz snapshots is < 1 mm (unit tested).
- **No interpolation across discontinuities**: staging or fairing jettison moves the "centre of mass" state point tens of metres within the rocket body. When two adjacent snapshots have different configurations,
  the whole interval is back-computed from the state of the later snapshot, and the discrete state such as the configuration is also taken from the same snapshot (`sampleForRender`),
  guaranteeing that "which segments" and "where" on screen always agree.
- Separated bodies are paired between snapshots by id for the same Hermite interpolation; a newly appeared separated body is back-computed from its velocity to the render time.

## 4. State management

| Location | Contents | Update frequency | Consumers |
| --- | --- | --- | --- |
| `simRuntime.snapshots` | Raw snapshot buffer (non-reactive) | ≈60 Hz | Rendering layer (interpolated every frame) |
| `frameState` | World state of the current render frame (non-reactive, mutable singleton) | Every render frame | Rendering components |
| `simRuntime.prediction` | Latest trajectory-prediction polyline (non-reactive) | ≈2 Hz | Orbit map |
| `simRuntime.thermalHistory` | Time history of heat flux and temperature: ring buffer, about one point per simulated second, at most 600 points (non-reactive) | With snapshots | Curves of the thermal-protection panel |
| `simRuntime.flightRecorder` | Altitude, speed, g-load, dynamic pressure and heat flux of the whole flight: at most 720 points; when full, every other point is dropped and the sampling interval doubles (non-reactive) | ≈10 Hz (sampled by mission time) | Curves of the result panel |
| `useSimStore` | Telemetry (including orbital readings, thermal-zone state, parachute, structural limits), pause, rate and limit, flight statistics and result, event log, predicted impact, errors; mission state and mission score | ≈10 Hz, immediately on discrete state changes | React HUD |
| `useGameStore` | Interface, selected rocket/launch site/starting point, camera, graphics quality; main-menu tab, selected mission, the mission the current flight belongs to | User actions | UI and rendering; partly persisted |
| `useCareerStore` | Mission progress (completion, best result, count), flight log (last 50 entries), "Unlock all" switch | When a mission has a conclusion, the flight ends, or the flight is left | Main menu, result panel; fully persisted (LocalStorage), validated when read back |
| `usePerfStore` | Measured frame rate | 2 Hz | Top status bar |

High-frequency data (snapshots, frame state) deliberately stays out of React state so as not to trigger component re-renders every frame.

## 5. Rendering pipeline

### 5.1 Coordinates and scale

- **Axes**: render space = ECI rotated by −90° about the X axis, i.e. `render = (eci.x, eci.z, −eci.y)` (north pole toward +Y).
- **Floating origin**: the camera is always at the origin of render space. The position of each object is computed on the CPU in double precision as `p − camera` and then converted to float32
  (`eciToRenderRelative`). Coordinates of objects near the camera are therefore small and do not jitter.
- **Units**: for close-range objects 1 unit = 1 m; the planet shader uses km internally.

### 5.2 Planet: analytic ray intersection

The Earth is not a mesh but a full-screen triangle + fragment shader (`planetShader.ts`). For each pixel:

1. the view direction is constructed from the camera basis vectors and field of view;
2. it is intersected with the "surface sphere", the "cloud sphere" and the "top-of-atmosphere sphere" using a numerically stable root formula. The subtraction of large numbers such as `|cam|² − R²` is
   done on the CPU in double precision as `(r − R)(r + R)` and passed in as a uniform;
3. surface: equirectangular texture sampling (the mip level is computed analytically from the pixel footprint, with no screen-space derivatives, to avoid the seam at the ±180° meridian),
   Lambertian diffuse, cloud shadow, ocean specular highlight, night-side lights;
4. atmosphere: single scattering (Rayleigh + Mie + ozone absorption) integrated in segments along the view ray. Within each segment the exponential density is integrated analytically;
   the transmittance to the Sun comes from a 256×64 lookup table precomputed on the CPU;
5. output is premultiplied alpha: surface pixels fully cover the starfield, and at the atmosphere edge the starlight behind is attenuated by the transmittance.

The reasons: at the 6371 km scale the vertices of a sphere mesh have a float32 precision of only about 0.5 m (jitter near the ground),
a polygonal approximation makes the horizon not a smooth arc, and a depth range of 0.1 m–10⁸ m has to be handled. Analytic intersection solves all three problems.

### 5.3 Close-range objects

The rocket, separated bodies, exhaust plumes, launch pad, launch-site ground patch and shadow-receiving surface use ordinary meshes and the depth buffer. The near/far clip planes are determined dynamically from the camera altitude and the distance to the vehicle.
The ground patch is a spherical cap modelled with the launch site as origin (vertex coordinates only a few kilometres in size), providing close-range detail that the planet texture cannot give;
its edge fades into the planet surface and it fades out as a whole at high altitude.

### 5.4 Draw order and per-frame execution order

Drawing: starfield (`renderOrder −30`) → planet (`−20`) → opaque close-range objects → transparent objects (ground patch, shadows, orbit lines, markers).

The planet shader outputs the depth of the surface intersection at every pixel (`gl_FragDepth`, converted by the camera's near/far clip planes to the same depth value as mesh objects).
Depth writing is enabled only in orbit-map mode: this way orbit lines that go behind the Earth are correctly occluded by it, while in close-range flight
(where the ground patch and launch site handle occlusion themselves) the behaviour is exactly as before. The material uses "depth test always passes" rather than disabling the depth test,
because WebGL does not write depth when the depth test is disabled.

Each frame (`useFrame` priority, see `FRAME_PRIORITY`):

| Order | Component | Work |
| --- | --- | --- |
| −300 | `FrameDriver` | Advances the render clock, interpolates this frame's world state and writes it to `frameState` |
| −200 | `CameraRig` | Computes the camera pose (ECI), sets the camera orientation and clip planes |
| −100 | Scene objects | Position relative to the camera, update shader uniforms and lighting |
| 0 | R3F | Render |

### 5.5 Rocket model, separated bodies and exhaust plumes

`buildRocketLayout` (a pure function, testable) turns a `VehicleDefinition` into a description of parts organised in **separable units**:
each propulsion stage (including the interstage wrapping the engine of the previous stage), the capsule or satellite, and the two fairing halves.
Model height, diameter and number of nozzles agree with the physical definition.

`VehicleAssembly` keeps one node for each segment and decides each frame from the snapshot which state it is in:

| State | Source of position and attitude |
| --- | --- |
| Still attached | The interpolated pose of the vehicle (model centre of mass coincides with the physical centre of mass) |
| Separated and still tracked | The interpolated pose of the corresponding separated body |
| Otherwise (separated body landed/expired, vehicle destroyed) | Hidden |

The exhaust plume (`EnginePlume`) is attached only to the currently working propulsion units; its intensity is taken from the actual thrust in the snapshot, and its shape changes with ambient pressure
(expanding, longer and fainter in vacuum). It is not shown at zero thrust. It is an appearance model, not a plume flow-field computation.

### 5.6 Principal-point offset of the picture

The close-range flight cameras project the point straight ahead of the camera to a position above the screen centre (by modifying the off-centre term of the projection matrix), leaving room for the navball below.
The planet shader constructs its own view rays, so the same offset is also passed to it as a uniform, keeping the Earth and mesh objects aligned.

### 5.7 Navball

The navball is an independent small canvas (a second WebGL context, orthographic projection). Each frame it reads the attitude, position and velocity from `frameState`,
turns the sphere carrying pitch/heading scales to the correct orientation, and places six direction markers: prograde/retrograde, normal/anti-normal, radial out/radial in
(the directions are given by `physics/attitude/pointing.ts`, the same function auto-pointing uses, so "aligning with the marker" and "the target of auto-pointing" always agree).
Below 50 km the prograde/retrograde markers use the velocity relative to the ground, and above it the inertial velocity. Below the navball are the pointing-mode buttons.

### 5.8 Orbit map (`rendering/orbital-map/OrbitMap.tsx`)

The map is not a separate scene but the same 3D scene seen from a different camera position (`map`), with overlays:

| Content | Data source | Drawing |
| --- | --- | --- |
| Current orbit (cyan) | Osculating orbital elements computed every frame from the interpolated (r, v), conic sampled in 256 segments (`physics/orbital/sampling.ts`) | Thick line (`Line2`), vertex buffer allocated once and updated in place |
| Predicted trajectory (orange) | The `prediction` polyline published by the physics thread (with drag, ≤ 400 points) | Same |
| Apoapsis/periapsis markers | Osculating orbital elements; only apsides above the ground are marked | Sprites of constant screen size |
| Predicted impact point (red ✕) | `prediction.impact` | Same |
| Vehicle marker | Interpolated position | `VehicleMarker` |

- Everything is drawn in the **inertial frame**: the orbit does not move on screen and the Earth rotates beneath it. The impact marker is therefore drawn at "where that point is in inertial space at the moment of impact",
  which does not coincide with the same latitude/longitude on the Earth texture now (it differs by the angle the Earth rotates during the flight); for the exact latitude/longitude use the readings in the legend.
- Vertex coordinates are still "subtracted relative to the camera in double precision and then converted to float32", so orbit lines do not jitter at any zoom.
- Lines use the ordinary depth test and are occluded by the depth output by the planet (5.4); marker sprites do no depth test, and instead a CPU check decides whether the line of sight is blocked by the Earth
  (`core/occlusion.ts`), which avoids markers being "cut in half" by the surface.
- Map content fades in and out with `frameState.mapVisibility`; it appears only when the camera altitude exceeds 150 km, so that orbit lines do not pass through the rocket during the close-range transition.
- Marker sizes and line widths are given in CSS pixels (`frameState.pixelRatio`) and keep the same visual size on high-pixel-density screens.
- On entering the map the view frames the current orbit automatically (`fitMapView`): viewed obliquely from the north of the orbital plane, at a distance of 5.4 times the geocentric distance of the apoapsis
  (capped at 5.4 times 12 Earth radii), with the principal point moved up so that the whole orbit lies above the navball and between the side panels.

The current orbit is a **two-body osculating orbit** without drag: inside the atmosphere it is only an instantaneous reference, and what will really happen is shown by the orange predicted trajectory.

### 5.9 Re-entry effects and parachutes (`rendering/effects/`)

All three read only the state published by the physics thread and keep no "progress" of their own:

| Effect | Input (physical quantity) | Drawing |
| --- | --- | --- |
| Plasma glow `ReentryGlow` | Reference stagnation heat flux → intensity and colour (pure functions in `reentryVisuals.ts`, tested); velocity direction relative to the atmosphere; projected size of the vehicle along the flow | A halo sprite at the windward end + an additively blended conical shell trailing behind + one point light |
| Glow of the heat shield | Surface temperature of the base thermal zone → material emissive colour | In `VehicleAssembly` the emissive of the shield material is set every frame |
| Parachute `Parachute` | Current parachute drag area → canopy radius; parachute phase → colour and line length | Hemispherical shell + 12 lines, attached along the body's long axis above the capsule top |

Because the input is heat flux rather than altitude, the glow does not appear during subsonic parachute descent, ascent or in orbit; the switch from drogue to main parachute and the inflation process are also exactly synchronised with the forces.
In-air break-up has no dedicated imagery for now: the vehicle simply disappears and the result panel explains the cause.

## 6. Cameras

`cameraMath.ts` (pure functions) computes the pose from the mode and three parameters (azimuth, elevation, distance):

| Mode | Reference frame | Description |
| --- | --- | --- |
| Follow chase | Local horizontal frame at the vehicle | Local zenith is "up" |
| Free free | Inertial frame | Earth's north pole is "up", does not rotate with the Earth |
| Launch pad pad | Local horizontal frame of the launch site | Camera fixed on the ground, lens tracks the vehicle |
| Orbit orbit | Inertial frame, centred on the Earth's centre | Distant view around the Earth |
| Map map | Inertial frame, centred on the Earth's centre | Orbit map; frames the current orbit automatically on entry, then can be dragged to rotate and scrolled to zoom (1.3–400 Earth radii) |

When switching modes, the direction relative to the vehicle is interpolated spherically and the distance logarithmically, so that zooming from a 100 m close-up to a view tens of thousands of kilometres away
looks uniform. The camera is always constrained to be above the ground.

## 7. Extension points reserved for later stages

| Later requirement | Where it plugs in |
| --- | --- |
| Autopilot (automatic ascent, automatic execution of manoeuvres) | Add `game/autopilot` producing the same commands as the keyboard; the test `AscentPilot` and `HandFlownPilot` have verified this path. Auto-pointing (implemented in stage 3) is its attitude channel |
| Manoeuvre nodes (implemented) | `physics/orbital/advanced.ts` provides the impulse preview; the map shows nodes, and Simulation supports pointing along the manoeuvre direction |
| Ground track (implemented) | Analytic sampling with Earth rotation removed, shown on the sphere and on the latitude–longitude grid; no land base map yet |
| Aerodynamic moments, torque-driven attitude | Extend `physics/aerodynamics` (it already has axial and normal forces on the body axis; adding the centre-of-pressure position gives the moment) and `physics/attitude` |
| Re-entry guidance | The bank angle of trimmed re-entry is already a command channel (`setBankAngle`); the guidance law only needs to give the bank angle from impact-point error and g-load |
| Roll programme | Add a post-lift-off roll target in `Simulation.bodyRateCommand`; the key conversion in `game/missions/guidance.ts` then simplifies |
| Multi-layer thermal protection, shock-layer radiative heating | `physics/thermodynamics`: add nodes to `ThermalSurfaceProperties`; add a radiation term in `heating.ts` |
| Break-up imagery and debris | `failInFlight` currently just ends the flight; the components could be turned into separated bodies that keep being simulated |
| High-warp propagation in orbit | `Simulation.coastSteps` merges integer physics steps in safe vacuum intervals; scheduled by the host, already connected to state advance |
| New mission types (satellite deployment, GTO / GEO) | Already implemented in `game/missions` (section 2.1). New objective type: add a branch to `ObjectiveSpec` and evaluate it in `tracker.evaluateObjective`; new scoring metric: add an entry to `MetricId` and `missionMetrics` |
| Flight saves and replay (partly implemented) | FlightRecorder samples are already stored in IndexedDB and can be reviewed. SimSnapshot is not the complete internal integration state, so resuming mid-flight needs a separate state export/restore protocol |

## 8. Known architectural limitations

- Snapshots are passed by structured cloning (the objects are small and the cost is negligible). If the state grows significantly in future, `Float64Array` + Transferable could be used.
- WebGL context loss is not handled yet (an error-boundary page is shown and a refresh is needed).
- Switching graphics quality is implemented by rebuilding the canvas (parameters such as antialiasing can only be specified when the context is created).
- R3F 9 internally uses `THREE.Clock`, which Three.js has deprecated, so the console shows one deprecation warning; it does not affect functionality.
- The navball uses a second WebGL context (simple to implement and decoupled from the main scene; the price is the overhead of one more context).
- The angular rate of attitude control is measured in simulation time, so the time warp is limited to 5× while there is control input.
- Low orbits are still integrated step by step; safe vacuum intervals use Kepler propagation, up to 100000×. Old CPU timings are only historical measurements and do not represent the performance of the new version.
- The orbit map resamples the current orbit every frame (256 segments, allocating an array of about 6 KB); the predicted trajectory is recomputed by the physics thread every 0.5 s.
  Both are cheap, but the effect on frame rate has not been measured on a real GPU.
- The orbit map cannot pick a point on the orbit by itself; the apoapsis/periapsis marker positions are unstable on near-circular orbits
  (when the eccentricity approaches 0 the apsides themselves are not well defined). (Ground tracks, manoeuvre nodes and double-click picking exist since stage 6.)
- At most 8 separated bodies are tracked at the same time, for at most 30 minutes; no collision detection is done between them or with the vehicle, and their heating and break-up are not computed.
- Thermal state is advanced explicitly with the conditions at the end of the step (separately from the RK4 translational integration). For a step of 0.02 s the error is negligible; the thermal model subdivides large steps automatically.
- The curves of the thermal-protection panel keep only the last 600 or so sample points and are not saved with the save.
- Mission evaluation runs on the main thread at the interface's refresh rate: when the page is in the background (the browser pauses timers) evaluation pauses too and catches up with the latest snapshot after returning to the foreground.
  Evaluation depends only on persistent states and accumulated quantities, so nothing is missed; but the moment of "mission complete" may be later than the actual one.
- Mission progress and the flight log are in LocalStorage (synchronous, small capacity): the log keeps 50 summaries; the flight curves of the same batch are saved separately to IndexedDB and do not amount to a restorable physics save.
- Attitude keys are body-axis commands and there is no roll programme: for oblique launches "lowering the nose" is a combination of two keys (`game/missions/guidance.ts`).

## Stage 6: data flow and boundaries

- `physics/orbital/advanced.ts`: orthogonal node basis, impulse preview, Hohmann transfer, ground track, synchronous diagnostics and vacuum boundary, pure SI computation.
- `physics/orbital/planning.ts`: from double-click position to arrival time, four kinds of manoeuvre drafts. It only returns nodes and cannot change the vehicle.
- `Simulation` holds the only real state. `coastSteps` merges integer steps only in elliptical-orbit intervals with engine off, above 1000 km, stable attitude, no separated bodies and no deployed parachute; each batch ≤ 60 s, truncated before the descending crossing of the top of the atmosphere or the node-preparation time. Thermal state still advances, propellant is unchanged.
- `SimulationHost` converts the wall-clock request into a budget of physics steps, preferring batched coasting and otherwise using 0.02 s RK4. The rate is checked after every batch, and a normal rate drop does not count as a performance deficit. Thrust, control or separation commands take effect immediately; a planned node is never taken for an actual impulse.
- `SimSnapshot` carries the manoeuvre plan, remaining thrust increment, deployment time, the start of the continuous analytic interval and the latest thrust/separation time. Rendering uses Kepler interpolation only when the whole interpolation interval was analytically propagated, to avoid drawing chords across thousands of seconds or mis-interpolating across a burn.
- The remaining manoeuvre increment has the velocity-increment vector corresponding to the propellant actually consumed each step subtracted from it; it is not the target-orbit error and does not include gravity loss. The UI must also show the actual orbit.
- Mission reduction confirms advanced orbital objectives in turn, each objective holding for 10 s separately; the latest thrust/separation time recorded by the physics prevents high-warp sampling from missing short burns. Period error and one-day longitude swing are scoring inputs, and are re-confirmed after the deployment impulse.
- `ManeuverPanel` plans, points and deploys through the command protocol; `OrbitMap` only draws snapshots and purely computed previews, and double-clicking only sends node commands. The navball draws a purple marker in the direction of the remaining increment.
- The target orbit is one reference curve that satisfies the target, not the complete permitted region. Unconstrained angles such as RAAN follow the current orbit; the player does not need to align with an arbitrarily specified RAAN.

When a node is created or modified, the map automatically re-frames to fit the current orbit and the manoeuvre preview; afterwards you can still drag and zoom manually.

## Stage 7: blueprints and the telemetry archive

- `data/designParts.ts` provides the catalogue modules; `game/vehicles/design.ts` validates blueprints with pure functions and compiles a complete VehicleDefinition. A blueprint stores identifiers only, and physics values are not injected from user JSON; structuredClone preserves the Infinity in the capsule's structural limits, and physics definitions are not copied through JSON.
- `stores/designStore.ts` saves 20 blueprints and strictly parses backups; `useVehicleDefinition` is used uniformly by App, SceneRoot and the HUD. The mission entry still looks up the built-in catalogue. Editing an unsaved blueprint does not change the simulation.
- `game/storage/flightArchive.ts` defines/validates sample archives and linear interpolation; it depends on no browser, React or engine.
- `storage/flightArchiveDb.ts` uses the `telemetry` object store of the IndexedDB database `orbital-frontier/flights`; writing, cleaning and reading are serialised, and on saving it is trimmed by the IDs of the 50 log entries. Success is reported only after the transaction completes; open timeouts, quota and corrupted contents report clear errors.
- `simRuntime.logFlight` saves a copy of the curves at the existing log-writing point; `ArchiveViewer` reads the archive only, reviews on an independent time axis, and writes no state back to the Worker. The log keeps the name of the custom rocket at that time, so deleting a blueprint does not erase the historical name.

Every new flight releases the old SimulationClient and creates an independent client, and queued messages from the old Worker are discarded by a disposed guard; this prevents old snapshots, errors or end events from entering the new flightId. Switching the model and relaunching re-initialise the Worker; normal physics steps in flight are not affected by this change.
