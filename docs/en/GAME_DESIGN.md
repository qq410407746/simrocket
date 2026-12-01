# Game Design

[简体中文](../../GAME_DESIGN.md)

> Stage 7 in progress (2026-11-17): group 1 (rocket design and saves) has been accepted; 824 unit tests and 11 related browser tests pass. See the [group 1 report](./stage-7-group-1-report.md) and the [implementation plan](./stage-7-plan.md).

This document describes the gameplay, missions, controls and interface design of Orbital Frontier. Every section states its current implementation status:
**[Implemented]**, **[Partly implemented]** or **[Planned]**. Content marked as planned does not exist in the current version.

## 1. Design goals

A browser-based space-flight simulation game built on real physical laws, balancing scientific accuracy with playability. Core promises:

- Every action of the player really changes the physical state of the vehicle; the outcome is decided by physics, not by preset animations or scripts.
- Failure has a cause, and the game tells the player the cause (g-load, overheating, dynamic pressure, propellant exhaustion, wrong re-entry angle, …).
- All difficulty levels share the same core physics; easy mode provides assistance, not false laws of motion.

## 2. Core game loop

```
Choose mission → Choose/design rocket → Set launch parameters → Enter launch pad → Ignite and lift off → Control the ascent
   ↑                                                                                                         ↓
Unlock new missions and technology ← Mission evaluation ← Return or keep flying ← Orbital mission ← Orbit insertion ← Staging
```

| Step | Status |
| --- | --- |
| Choose a rocket, choose a launch site, choose a starting point (launch pad / low Earth orbit), enter flight | [Implemented] |
| Ignite and lift off, control throttle and attitude, staging, fairing jettison | [Implemented] |
| Orbit insertion | [Implemented] Orbit instruments, orbit map, prograde hold and staged hints; completed manually, no automatic insertion |
| In-orbit manoeuvres (raise/lower the orbit, circularise, de-orbit) | [Implemented] Auto-pointing + manual burns; single-node planning with manual execution is supported |
| Results and statistics at the end of a flight | [Implemented] (landed/destroyed, maximum altitude/speed/g-load/dynamic pressure, downrange, impact point) |
| Missions with specified orbits (specified inclination, polar orbit) | [Implemented] See the mission list in section 3 |
| GTO / GEO missions, manoeuvre-node planning | [Implemented] |
| Re-entry and return (thermal protection, parachutes) | [Implemented] De-orbit, separate the propulsion stage, re-enter with the shield forward (ballistic or trimmed), deploy the parachute and land; every wrong action has its own physical consequence |
| Choose a mission, mission evaluation, unlock the next mission | [Implemented] Eight missions; grades S / A / B / C / F; progress saved |
| Choosing the rocket and setting launch parameters in mission mode | [Not implemented] The rocket and launch site of each mission are fixed; free choice is in "Free flight" |
| Design a rocket | [Partly implemented] Recombination of complete modules, performance preview, blueprint saving and free test flight |
| Unlock technology | [Planned] There is no part tech tree |

## 3. Game modes [Partly implemented]

| Mode | Contents | Status |
| --- | --- | --- |
| Mission mode | Complete missions in order and get scored, gradually unlocking later missions | [Implemented] Eight missions |
| Sandbox mode ("Free flight") | Freely choose rocket, launch site and starting point, with no objectives or scoring | [Implemented]; customising launch time, payload and target orbit is planned |
| Tutorial mode | Automatic launch guidance, gravity turn, reaching orbit, explanation of orbital parameters, re-entry teaching, failure analysis | [Partly implemented] There is no separate tutorial mode or automatic launch guidance; teaching content is placed in mission mode as mission briefings, flight steps and operation hints |

### 3.1 Missions [Implemented]

| # | Mission | Rocket / launch site | Main objective | Unlock condition |
| --- | --- | --- | --- | --- |
| 1 | Break the Kármán line | Mercury-Redstone / Cape Canaveral | Maximum altitude 100 km; bonus: recover the Mercury capsule | — |
| 2 | Suborbital flight and recovery | Mercury-Redstone / Cape Canaveral | Maximum altitude 120 km, capsule splashes down safely (re-fly Freedom 7) | Mission 1 |
| 3 | First orbit | Soyuz-2.1a / Baikonur | Periapsis ≥ 150 km, apoapsis ≤ 600 km | Mission 2 |
| 4 | Crewed capsule return | Soyuz MS, starting from a 200 km orbit | Return capsule lands safely | Mission 3 |
| 5 | Crewed orbital flight | Soyuz-2.1a / Baikonur | Reach orbit and confirm, then return and land | Mission 4 |
| 6 | Orbit at a given inclination | Soyuz-2.1a / Baikonur | Same as mission 3, plus inclination 51.6° ± 2° (the orbital plane of the International Space Station) | Mission 3 |
| 7 | Polar orbit | Atlas V 401 / Vandenberg | Same as mission 3, plus inclination 90° ± 3° | Mission 6 |
| 8 | Synchronous communications satellite | Atlas V 401 / Cape Canaveral | Parking orbit → GTO → GEO → deployment → GEO after deployment | Mission 3 |

Each mission teaches one new thing: vertical flight and recovery → timing and trajectory of tilting → gravity turn and reaching orbit → de-orbit and re-entry → chaining them together →
launch azimuth → cancelling the Earth's rotation.

**Evaluation** (`game/missions/tracker.ts`):

- "Reach an altitude" takes the maximum altitude accumulated step by step by the physics thread;
- "Reach orbit" requires the orbit to satisfy the requirements continuously for 10 seconds **after engine cut-off** — instantaneous readings during the burn do not count;
- "Land safely" requires that what lands is a capsule that has separated from the propulsion stage;
- Bonus objectives do not affect success or failure; the mission ends only when every objective has a conclusion. Orbital missions complete at the moment of confirmation, and the flight may continue;
- The mission fails if the vehicle is destroyed, if the main objective is incomplete when the flight ends, or if the vehicle sits in a stable orbit that does not meet the requirements with its propellant exhausted.

**Scoring** (`game/missions/scoring.ts`): 3–5 scoring items per mission, 100 points maximum. "Complete the main objective" is worth 40–60 points,
and the other items are converted linearly from flight metrics — orbit circularity, inclination accuracy, propellant margin, crew g-load, heat-shield margin, landing speed, downrange, maximum altitude.
Grade S ≥ 90, A ≥ 80, B ≥ 65, otherwise C; a failed mission is F with 0 points. The scoring thresholds are calibrated on measured flights of the test pilot:
flying it roughly by following the hints gives about an A, and S requires doing one item better (for example throttling down at the end of the first stage, trimmed re-entry, jettisoning the shield after the main parachute opens).
**Crew g-load is a scoring item, not a failure condition**: the structural limit is still 14 g.

**Teaching hints**: mission briefing (background and key points), flight steps (click the mission name in flight to read them again), and a line of operation advice that changes with the flight state.
Mission hints know how this mission is flown: vertical-flight missions hint "stay vertical"; the suborbital mission hints "tilt once the speed reaches 300 m/s";
oblique-launch missions hint which group of keys to press and, for an inclination difference of a given size, which way to correct; the return missions start by hinting the de-orbit. Safety warnings always take priority.

**Unlocks**: mostly linear (1 → 2 → 3 → 4 → 5); "Orbit at a given inclination" opens after mission 3 at the same time as "Crewed capsule return".
The main menu has an "Unlock all missions" switch. Only missions are unlocked; there are no technologies or parts [Planned · stage 7].

**Not implemented**: reusable-rocket landing [longer term]; impact-accuracy scoring;
changing rocket and launch site in mission mode.

### Physics difficulty [Planned · stage 7]

| Difficulty | Characteristics |
| --- | --- |
| Easy | Orbit assistance, automatic attitude stabilisation, simplified thermal damage |
| Standard | Real orbital dynamics, drag, propellant consumption and thermal protection |
| Expert | Finer aerodynamics, structure, attitude dynamics and orbital perturbations (J2) |

## 4. Vehicles

### 4.1 Currently available rockets [Implemented]

| Rocket | Configuration | Role |
| --- | --- | --- |
| Mercury-Redstone | Single stage (A-7, constant thrust) + Mercury capsule | Suborbital: breaking the Kármán line, ballistic flight and re-entry training |
| Soyuz-2.1a | Four parallel boosters + core stage + third stage + Soyuz MS crewed spacecraft (service module and orbital module + descent capsule) | Crewed low-Earth-orbit missions |
| Atlas V 401 | RD-180 core stage (throttleable 47–100%) + Centaur upper stage + 4 m fairing + communications satellite | Polar orbit, geosynchronous transfer orbit and geostationary orbit |

The engine thrust, specific impulse, throttle range and stage masses of the three rockets come from public sources; quantities that could not be found are marked as estimates, see PHYSICS.md section 27.

Rockets are defined by data (dry mass, propellant mass, engine, dimensions, aerodynamic and thermal-protection parameters of each stage).
The 3D model, mass, thrust-to-weight ratio, Δv and flight performance are all derived from the same data; changing a parameter changes both shape and performance.
The design workshop reuses these complete modules and can assemble a rocket of 1–4 stages and one payload; it does not yet split engines and tanks, and does not modify the physics parameters of a module. When adjacent modules have different diameters, only combinations that already stacked that way in the prototypes are allowed (real interstages); parallel boosters can be attached only below the original core stage; the native wide-shoulder fairing configuration is kept.

The real rockets leave no margin for keyboard piloting: after a manual orbit insertion Soyuz-2.1a has only one or two hundred m/s left (including the propellant of the spacecraft's service module),
so the turn angle and heading must be flown fairly accurately; after putting a 1.8 t satellite into orbit the Atlas V 401 has about 4 km/s left, which is used for the GTO injection and GEO circularisation.
To practise manoeuvres in orbit freely, use the "Low Earth orbit 200 km" starting point, or assemble your own configuration in the rocket design workshop.

Heat resistance of each component [Implemented]:

| Component | Surface | What it can withstand |
| --- | --- | --- |
| Stage tank walls, engine bay | Aluminium alloy, steel | Aerodynamic heating during ascent; **cannot** re-enter |
| Fairing | Cork thermal-protection layer | Heating of the nose during ascent (protecting the satellite inside) |
| Satellite | No thermal protection | Can only pass through the atmosphere inside the fairing; a dynamic pressure of a few kPa or a heat flux of a few kW/m² damages it |
| Capsule top and side wall | Insulation tiles | Moderate heat flux on the leeward side during re-entry |
| Capsule heat shield | Ablative thermal-protection layer | Stagnation-point heat flux of re-entry. The Soyuz MS capsule is of low-Earth-orbit class; the Mercury heat shield is estimated only for suborbital class |

The capsule also carries parachutes (drogue + main).

### 4.2 Launch sites [Implemented]

Cape Canaveral (28.5°N), Wenchang (19.6°N), Kourou (5.2°N), Jiuquan (41.0°N), Baikonur (46.0°N), Vandenberg (34.7°N).
The latitude of a launch site determines the initial speed provided by Earth rotation and the smallest orbital inclination that can be reached directly. The former really acts in flight:
for the same rocket flying the same orbit, launching from Kourou (5°N) leaves about 1 tonne more propellant than launching from Baikonur (46°N) (see the measured results in PHYSICS.md).

### 4.3 Launch time

[Implemented] The default launch time is 2026-04-12, 09:30 local solar time at the launch site; day/night lighting is computed from the real Sun position.
[Planned] Choosing the launch time in sandbox mode.

### 4.4 Starting point [Implemented]

| Starting point | Description |
| --- | --- |
| Launch pad | Default. Launch from the ground |
| Low Earth orbit 200 km | Skips the ascent: the vehicle is already flying east on a 200 km circular orbit above the launch site, with only the last stage and payload left and the engine not enabled. For practising orbital manoeuvres and watching the orbit map |

"Start from orbit" only swaps in a different set of initial conditions; afterwards motion is computed by the same physics. The propellant of the last stage is estimated as
"ideal Δv of the whole rocket minus the ascent cost of 9.4 km/s" (Soyuz-2.1a has only the spacecraft service module left, with its propellant full at 800 kg). The single-stage Mercury-Redstone cannot reach orbit, so this option is unavailable for it. The starting point is not saved; every launch of the app defaults back to the launch pad.

## 5. Controls

### 5.1 Flight control [Implemented]

| Input | Function |
| --- | --- |
| `Space` | Next step of the flight sequence: ignite and lift off → separate the current stage and ignite the next → spacecraft engine ignition (when starting from orbit: start the upper stage first) |
| `W` / `S` | Pitch: move the nose to below / above on the navball (on the pad: tilt north / south) |
| `A` / `D` | Yaw: move the nose to the left / right on the navball (on the pad: tilt west / east) |
| `Q` / `E` | Roll; in trimmed re-entry changes the bank angle |
| `↑` / `↓` | Increase / decrease throttle (continuous while held) |
| `Z` / `X` | Full thrust / engine cut-off |
| `R` / `T` | Prograde hold / retrograde hold (press again to return to manual); the other pointing modes use the buttons under the navball |
| `Y` | Trimmed re-entry (only effective for a capsule that has separated from the propulsion stage and whose centre of mass has a lateral offset) |
| `F` | Jettison fairing |
| `G` | Deploy parachute: drogue → main (only effective for a capsule that has separated from the propulsion stage) |
| `H` | Jettison heat shield (only effective for a capsule that has separated from the propulsion stage; normally after the main parachute has opened) |
| `M` | Open / close the orbit map |
| `P` | Pause / resume |
| `,` / `.` | Decrease / increase time warp |
| `1`–`5` / `C` | Switch camera (follow / free / launch pad / orbit / map) |
| Mouse drag / wheel | Rotate / zoom the view |

Design notes:

- **Attitude keys take effect while held and the attitude is kept on release.** The rocket turns at a finite angular rate (pitch/yaw 8°/s, roll 15°/s),
  and keeps its current inertial attitude after release. This is a simplified attitude model: the control authority of a real rocket depends on thrust vectoring, RCS and aerodynamic loads, none of which is simulated here.
- **Keys agree with the navball**: pressing `D` moves the nose indicator on the navball to the right. The default follow camera looks north from the south side of the launch site,
  so `D` also tilts to the right on screen (east), and `W` tilts into the depth of the screen (north).
- **A throttle of 0 is cut-off**; a command below the engine's minimum stable thrust runs at minimum throttle, and the interface shows "command → actual".
- **Staging is a linear sequence on one key.** Engines belonging to the payload are not ignited automatically at separation; press space once more.
- Ctrl / Alt are not used as flight keys, to avoid conflicts with browser shortcuts (such as Ctrl+W closing the tab).
- **There is no roll programme**: the vehicle does not roll by itself to align with the launch azimuth. Whichever group of keys you use to push the nose toward the flight direction at lift-off remains the group for lowering the nose afterwards —
  east is `D`, south is `S`, north-east is `W + D`; raising the nose is the opposite direction, and turning the heading left / right are the two perpendicular groups.
  Oblique launches therefore require pressing keys "obliquely", which is currently the most awkward part of the controls (see the items to confirm in TASKS.md).

### 5.2 Time warp [Implemented]

Pause, 1× 2× 5× 10× 100× 1000× 10000× 100000×. The numerical path does not enlarge the 0.02 s step; safe vacuum intervals use analytic propagation instead.
So that the player has time to act: at most 5× while the engine is burning or there is attitude input, at most 10× when coasting below 70 km, during re-entry heating and after parachute deployment, and unrestricted otherwise.
Rates above the limit cannot be selected in the interface; when conditions get stricter the rate drops automatically (it does not climb back by itself).
Auto-pointing does not count as attitude input. At 1000× a low-Earth-orbit revolution takes about 5 seconds, enough to wait for the apoapsis or for re-entry after de-orbit;
stable vacuum coasting above 1000 km can use 100000×; with separated bodies, while turning or near a node the rate drops.

### 5.3 Auto-pointing [Implemented]

| Mode | Nose direction | Typical use |
| --- | --- | --- |
| Manual | The player steers; the inertial attitude is kept after release | Lift-off, pitch control of the upper stage |
| Prograde | Velocity direction | Gravity turn in the atmosphere (zero angle of attack); raising the opposite side of the orbit; circularisation |
| Retrograde | Opposite to velocity | Lowering the opposite side of the orbit; de-orbit |
| Normal / anti-normal | Perpendicular to the orbital plane | Changing the orbital inclination (burn at the ascending/descending node) |
| Radial out / radial in | In the orbital plane, perpendicular to velocity | Rotating the orbit (moving the position of the apsides) |
| Trimmed re-entry | Heat shield forward, axis offset from the flow by a trim angle of attack (about 17° for the Soyuz capsule) | Lifting re-entry: g-load drops from about 8 g to about 5 g; `Q` / `E` change the bank angle |

Design notes:

- **Only holds attitude and does not fly for the player**: it never ignites, cuts off or stages automatically. When to burn and for how long is still decided by the player watching the apoapsis/periapsis readings.
- Below 50 km "prograde" means the velocity relative to the ground (air), and above it means the orbital velocity, consistent with the markers on the navball.
  So after lift-off, tilt a little manually and then press `R`, and the rocket performs the gravity turn "by itself" along its velocity direction.
- The turn rate is the same as manual (8°/s maximum): a 180° turn takes over twenty seconds, so manoeuvres must be prepared in advance.
- Any attitude key temporarily takes over, and after release the vehicle returns to the chosen direction. Auto-pointing does not limit the time warp.

### 5.4 Return and re-entry [Implemented]

Return is not a button but several things the player must do correctly and in order, each corresponding to one physical constraint:

| Step | Why | Consequence of getting it wrong |
| --- | --- | --- |
| Burn retrograde to bring the periapsis into the atmosphere | You have to slow down to leave the orbit | Too little: lands far away and is heated longer; too much: re-entry angle too steep, breaks up from g-load |
| Separate the propulsion stage | The rocket body has no thermal protection, and the parachute belongs to the capsule only | Burns up at about 70 km |
| Hold retrograde (heat shield forward) | Only the shield can withstand the stagnation-point heat flux | The capsule top or side wall overheats and burns up |
| Deploy the parachute after reaching subsonic speed | A parachute can open only at low speed and low dynamic pressure | Too early: the parachute tears; not at all or too late: hits the ground |

Design notes:

- **The interface reminds before each step** but does not act for the player; after a mistake the result panel explains where it went wrong.
- The default procedure (retrograde hold) is a ballistic re-entry with about 8 g, and succeeds without any fine control.
- **Trimmed re-entry** (`Y`): the centre of mass of the Soyuz capsule is offset from the symmetry axis (an estimated 5.6 cm), so during re-entry it trims at an angle of attack of about 17°, with a lift-to-drag ratio of about 0.27. This angle is computed from the centre-of-mass offset
  and is not an adjustable parameter; the only thing the player controls is the bank angle (`Q` / `E`) — which way the lift points. Lift up: about 5 g and flying farther;
  banking left / right: the impact point shifts sideways; bank beyond about 100°: the lift points down and the g-load exceeds the structural limit.
  This is the same way real capsules (Soyuz, Shenzhou, Apollo) control re-entry, except that there is no automatic re-entry guidance here.
- **Heat-shield jettison** (`H`): drop it after the main parachute has opened; the capsule becomes about 300 kg lighter and the landing speed drops from about 7.0 to 6.7 m/s. Dropped too early, the capsule floor burns up —
  the game does not prevent it and only warns in the button description and the hints.
- During re-entry heating the time warp is at most 10×, and likewise after parachute deployment, so the critical process does not flash by.

### 5.5 Autopilot [Planned · stage 7]

Stage 6 implemented holding the pointing at the manoeuvre direction; automatic ascent and automatic execution of manoeuvres are not implemented yet.

## 6. Cameras

| Camera | Description | Status |
| --- | --- | --- |
| Follow | Orbits the rocket, with the local horizon as the picture reference; suited to launch and flight in the atmosphere | [Implemented] |
| Free | Orbits the rocket, with inertial space (north pole up) as the reference; suited to observation in orbit | [Implemented] |
| Launch pad | A tracking camera fixed on the ground of the launch site, always aimed at the rocket | [Implemented] |
| Orbit | A distant view centred on the Earth, with the rocket shown as a marker; does not rotate with the Earth | [Implemented] |
| Map | The orbit map (see 6.1) | [Implemented] |

Switching cameras transitions smoothly: the distance is interpolated logarithmically, so going from the launch pad to the orbit camera twenty thousand kilometres away is one continuous pull-back.

In the close-up cameras the rocket appears in the upper middle of the screen, leaving the lower part to the navball. The launch-pad camera is a tracking shot fixed on the ground, suited to watching lift-off;
as the rocket climbs it is reduced to a small dot in this view (telephoto tracking is left for later polish).

### 6.1 Orbit map [Implemented, except where noted]

Open with `M`. The view pulls back far enough to see the whole orbit, and the flight instruments, navball and all controls keep working — you can burn while watching the map
and see the orbit shape change in real time.

| Element | Meaning |
| --- | --- |
| Cyan curve | Current orbit: if the engine were cut off now and there were no atmosphere, the vehicle would follow it (two-body orbit) |
| Orange curve | Predicted trajectory: numerical prediction including atmospheric drag. Appears only when the orbit enters the atmosphere |
| ▲ Ap / ▼ Pe | Apoapsis / periapsis (only those above the ground are marked) |
| Red ✕ and the readings in the legend | Predicted impact point: time, latitude/longitude and speed of impact if no further burns are made |
| "Orbital elements" in the legend | Semi-major axis a, eccentricity e, inclination i, right ascension of the ascending node Ω, argument of periapsis ω, true anomaly ν |
| Orange circle | Current vehicle position |

- The orbit is drawn in inertial space with the Earth rotating beneath it; an orbit passing behind the Earth is hidden by the Earth.
- On entering the map the view frames automatically (the whole orbit lands in the upper centre of the screen); afterwards you can drag to rotate and scroll to zoom.
- A suborbital orbit draws only the arc above the ground; an escape orbit is drawn out to 60 Earth radii.
- The green target reference orbit, the purple manoeuvre preview and nodes, and the ground track of the next revolution are implemented. Double-click the cyan orbit to pick a point and then edit the velocity increments; no drag handles are provided.
- Predicted encounters are not implemented. The ground-track plane map has a graticule and no land base map.

## 7. Interface

Visual style: a modern space-mission control centre. Deep blue-black background, cyan-blue data, white body text, orange warnings, red danger, green normal.
Readings use monospaced digits; every instrument is labelled with both a Chinese name and an English code.

### 7.1 Main menu [Implemented]

The left panel has four tabs, with the graphics-quality setting and the "Unlock all missions" switch at the bottom:

| Tab | Contents |
| --- | --- |
| Missions (default) | Mission list: number, name, rocket and launch site, status (locked / unfinished / grade and best result). On the right is the briefing of the selected mission: background, objectives, scoring items and notes, flight steps, launch-azimuth note, "Start mission" |
| Free flight | Rocket card (stages, height, lift-off mass, ideal Δv), launch site, starting point (launch pad / low Earth orbit), enter the launch pad |
| Rocket design | Complete module assembly, performance preview, blueprint saving/import/export, use for free flight |
| Flight log | Telemetry review; the last 50 flights: date, mission or "Free flight", rocket and launch site, outcome, grade, maximum altitude and g-load, orbit or downrange |

The background is the live-rendered Earth, with the selected launch site shown as a marker, and it can be dragged to rotate.

### 7.1.1 Mission strip and result panel [Implemented]

- **Mission strip** (in flight, at the top of the screen): the mission name; one marker per objective (○ in progress, ✓ complete, ✕ failed) and the current reading
  ("Maximum altitude 86 / 100 km", "Periapsis 87 / 150 km · inclination 47.2° / 51.6°", "Confirming 6 s"). Click the mission name to expand the flight steps.
- **Result panel**: appears when the flight ends or the mission has a conclusion. A mission flight shows the grade, total score, best result, each objective, and the value and score of each scoring item;
  free flight shows only the outcome and cause. Both have statistics and two flight-recorder curves (altitude and speed, g-load and heat flux).
  Buttons: Next mission / Fly again / Main menu; when the mission completes mid-flight (orbit confirmed) there is also "Continue flying".

### 7.2 Main flight interface [Implemented, except where noted]

| Area | Contents |
| --- | --- |
| Top status bar | Flight phase (standby / ignited / powered flight / unpowered coast / coasting in orbit / escape orbit / landed / destroyed), mission clock T+, UTC, measured frame rate, physics-thread position, relaunch, main menu |
| Telemetry panel | Altitude, ground speed, vertical/horizontal speed, inertial speed, downrange, sub-satellite latitude/longitude; g-load, dynamic pressure, Mach number, angle of attack, lift-to-drag ratio |
| Telemetry panel · orbit | Orbit state (suborbital / periapsis inside the atmosphere / in orbit / escape orbit), apoapsis, periapsis, time to apoapsis/periapsis, inclination, eccentricity, period. Shows "—" before lift-off |
| Vehicle panel | Engine state, thrust, throttle (command → actual), thrust-to-weight ratio, total mass, remaining Δv; propellant and separation state of each stage |
| Thermal-protection panel | See 7.3 |
| Navball | Attitude sphere (blue sky / brown ground, pitch and heading scales), fixed body indicator, prograde/retrograde/normal/anti-normal/radial markers; pointing-mode buttons below |
| Orbit-map legend | Map camera only: meaning of lines and markers, predicted impact point (time, position, speed), the six orbital elements |
| Operation hint and event log | Top centre of the screen: the single currently most relevant hint + the last four flight events (with mission time) |
| Time control | Pause and eight rates; rates above the current limit are disabled with the reason explained |
| Flight controls | Ignition/staging button (text changes with state), throttle slider, full thrust, cut-off, fairing jettison, parachute (the button hint says whether it is safe to deploy now) |
| Camera control | Five cameras (including the orbit map) |
| Flight result panel | Landed / destroyed, destruction cause (a one-line title + specific explanation and how to avoid it), flight statistics (including maximum heat flux and highest surface temperature), relaunch |

Colour of readings: g-load > 4 g is orange and above 85% of the structural limit of the current configuration is red; dynamic pressure above 50% of the structural limit is orange and 85% red;
the angle-of-attack reading is coloured by the ratio of the lateral aerodynamic load (q·sin α) to its limit; negative vertical speed is orange; thrust-to-weight ratio ≤ 1 is orange;
a periapsis below 100 km (unstable orbit) is orange and above it green.
Red is no longer just a hint: if g-load, dynamic pressure or lateral aerodynamic load exceeds the structural limit, the vehicle breaks up in the air.

**How to read the navball**: the centre of the sphere is the direction the rocket nose points. On a vertical lift-off the centre is the zenith (all blue); after turning east the horizon enters from the right.
The yellow-green circular marker is the velocity direction (prograde). In dense atmosphere, keeping the body indicator close to the prograde marker is flying a zero-angle-of-attack gravity turn.
Below 50 km the marker shows the velocity relative to the ground, and above it the inertial (orbital) velocity. There are also normal/anti-normal (magenta) and radial out/in (cyan) markers;
a purple diamond marker shows the direction of the remaining manoeuvre increment.

**How to read the orbit readings**: apoapsis and periapsis are the highest and lowest points of the orbit "if the engine were cut off now with no atmosphere".
During ascent the apoapsis rises first while the periapsis is still a large negative number (the other end of the orbit is underground); keep accelerating horizontally and the periapsis rises out of the ground,
and above about 150 km it is a stable orbit. Accelerating prograde in orbit raises the **opposite** side, and decelerating retrograde lowers the opposite side too —
so circularisation has to be burned at the apoapsis, and after a de-orbit burn the impact point is about half a revolution away.

**Display rule for unimplemented instruments**: readings that depend on physics models that do not exist yet always show "—" and name the planned stage,
never a placeholder number; the corresponding controls are always disabled. (There are currently no such placeholder readings in the interface.)

### 7.3 Thermal-protection monitor panel [Implemented]

Located below the vehicle panel on the right; all readings come from the thermal model of the physics thread.

| Contents | Description |
| --- | --- |
| Most heated location | The thermal zone with the largest convective heat flux at present (when there is no heating, the one with the smallest thermal margin) |
| Heat flux | Convective heat flux into the surface of that location (kW/m² or MW/m²) |
| Surface temperature / internal temperature | Temperature of the surface layer and of the internal structure (°C); changes colour as the internal temperature approaches its limit |
| Accumulated heat load | Time integral of the incoming heat (MJ/m²) |
| Three thermal zones | Nose (or fairing), side wall, base (the heat shield when the capsule flies alone): material, surface temperature, used-up thermal margin; ablative materials also show the ablator remaining |
| Failure risk | "Normal / Caution / Danger / Failed" according to the location with the smallest thermal margin. This is a graded hint, not a probability prediction |
| Curves | Heat flux (cyan), surface temperature (orange), internal temperature (grey) over time, about one point per simulated second, keeping the last 600 |

Design note: the names of the thermal zones change with the configuration — with the fairing attached the nose is "Fairing", and with only the capsule left the base is "Heat shield" —
so the player can see directly "which material is being burned now".

## 8. Failure and feedback

[Implemented] All outcomes are determined by the physical state:

| Outcome | Condition |
| --- | --- |
| Landed | Touchdown within tolerance: for a capsule under a parachute vertical ≤ 10 m/s, horizontal ≤ 8 m/s, tilt ≤ 45°; for other configurations 4 m/s, 2 m/s, 15° |
| Ground impact | Touchdown outside tolerance: no parachute, parachute torn, deployed too late, or what falls is not the capsule at all |
| Surface overheating | The surface temperature of some location exceeds the material limit: capsule top first or sideways re-entry, re-entering with the propulsion stage, flying too low and fast during ascent, jettisoning the fairing too early |
| Heat-shield burn-through | Ablator exhausted: re-entry speed beyond the design class of the heat shield |
| Structure overheating | Heat soaks into the internal structure: heated for too long |
| G-load break-up | G-load exceeds the structural limit: re-entry angle too steep |
| Dynamic-pressure break-up | Flying too fast in dense atmosphere: for example not separating the capsule, the whole rocket falling back |
| Aerodynamic-load fracture | Flying at an angle of attack when dynamic pressure is high |

For every kind of destruction, the result panel gives a one-line title, the altitude and speed at the time, the limit that was exceeded, and how it could be avoided.

In addition, "staying in orbit" is not an outcome — the flight continues indefinitely. An orbit with a periapsis below about 150 km is slowly dragged lower by the atmosphere and finally re-enters;
the predicted trajectory and impact point on the map show this in advance.

The consequence of too shallow a re-entry angle is "not descending where expected": the impact point is far away and heating lasts longer; at speeds above circular-orbit speed the vehicle skims the atmosphere and flies out again.

[Implemented · stage 5] Success and failure evaluation at mission level (section 3.1); crew g-load as a scoring item; flight-recorder curves on the result panel.
[Implemented] Dragging the time axis or playing back saved telemetry curves; only the sampled readings are reviewed, the 3D state is not replayed, and flight cannot be continued.

## 9. Saves [Partly implemented]

[Implemented] Stored in the browser's LocalStorage and restored after a refresh:

- The selected rocket, launch site, graphics quality, main-menu tab and selected mission;
- Mission progress: whether each mission is completed, best result and grade, number of flights; the "Unlock all missions" switch;
- Flight log: summaries of the last 50 flights.

Everything is validated item by item when read back: log entries with the wrong structure are discarded, missions that do not exist in the catalogue are ignored, and fields of the wrong type return to their defaults.

[Implemented] Flight curves and events are stored in IndexedDB, up to 50 flights, validated on read; old logs without curves show an explanation. Time-axis review and telemetry-JSON export are supported.

[Planned] Mid-flight physics save, 3D replay, cloud save.

## Stage 6: new mission and interaction

"Orbital Frontier: synchronous communications satellite" uses the Atlas V 401 and Cape Canaveral and unlocks after completing "First orbit". The sequence is parking orbit → GTO injection → GEO circularisation and inclination correction → deployment → GEO confirmation after deployment.
Each orbit objective requires a 10 s hold after cut-off; the next step starts timing only after the previous one is complete. After deployment there is no propulsion; a wrong orbit that cannot be corrected fails the mission.
Completing all objectives is worth 70 points, period accuracy 15 points, sub-satellite stability 15 points.

The advanced panel of the map offers four kinds of drafts and custom three-component nodes, showing the node countdown, estimated full-thrust duration, suggested ignition time, remaining increment, predicted apsides and inclination.
The user can double-click the orbit to pick a point, fill in the three components and "Update selected node", or enter a delay to create a new one. Plan first, then point, then burn and cut off manually.
The plan is an instantaneous-impulse approximation, so the orbit must be checked after a finite-duration burn. There is no automatic execution of manoeuvres, automatic ascent or automatic roll.
The difference between GSO and GEO, the longitude swing and the constraint that no correction is possible after deployment are shown directly. The content added in stages 6 and 7 (manoeuvre panel, synchronous satellite mission, rocket design workshop, telemetry review) supports Chinese and English like the original seven missions.

When a node is created or modified, the map automatically re-frames to fit the current orbit and the manoeuvre preview; afterwards you can still drag and zoom manually.

## Stage 7: design workshop and telemetry review

The design workshop provides template copying, naming, adding/removing/reordering of 1–4 stage modules and payload selection; performance is always computed from the compiled definition. Up to 20 blueprints, backups of at most 64 KB, and importing a different content under an existing identifier is refused rather than overwritten. A failed save does not modify the saved version in memory. The game's module parameters are fixed, and no arbitrary thrust or mass editing is offered.

The flight log can expand a telemetry review with playback speeds of 1×/10×/100×, or the time axis can be dragged directly. When an archive is missing or corrupted the reason is shown. Curves have at most 720 points and events at most 200, following the down-sampling strategy of the recorder; the number of samples and the linear-interpolation limitation are displayed. The review speed here is independent of the physics time warp.

## Knowledge base

The "Knowledge base" tab of the main menu introduces the physics behind the game: basic physics, the rocket equation, orbital elements, the three cosmic velocities, and the Earth, Moon and Mars.
The numbers in the articles are computed live from the game's constants and formulas, so they agree with what you see in flight; every article has an "In the game" note explaining which model the game uses and what is not modelled.
Calculators (rocket equation, circular orbit) let players try numbers themselves. The Moon and Mars are only reference material for now; you cannot fly there yet.

## Launch-window calculator

The "Launch windows" tab of the main menu helps the player decide when to depart for other planets: choose a destination, a start year, an arrival mode (flyby, large elliptical capture, low circular orbit) and a maximum flight time;
it lists the best launch date of each synodic period, the window width (the dates on which the total Δv is within 0.5 km/s of the optimum), the arrival date and the various Δv; on the porkchop plot you can pick any departure day and flight time.
The route can be a direct flight, a preset gravity assist (for example Saturn via Jupiter), or up to 3 flyby planets added one after another; every flyby gives the date, incoming and outgoing v∞, turn angle, periapsis altitude and the burn that must be added, and a top-down heliocentric trajectory is drawn.
It is a planning tool: the game cannot actually fly to other planets yet; deep-space manoeuvres and resonant orbits are not included.
