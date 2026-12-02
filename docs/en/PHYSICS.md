# Physics Models

[简体中文](../../PHYSICS.md)

> Stage 7 in progress (2026-11-17): group 1 (rocket design and saves) has been accepted; 824 unit tests and 11 related browser tests pass. See the [group 1 report](./stage-7-group-1-report.md) and the [implementation plan](./stage-7-plan.md).

This document records the physics models that are **already implemented** in Orbital Frontier: formulas, parameters, sources, range of validity and accuracy limits,
and explicitly lists what is not implemented yet. The document is kept consistent with the code; code locations are relative to `src/game/physics/`.

> **Scope at the completion of stage 5**: reference frames, time and ephemeris, gravity, standard atmosphere, aerodynamics (drag and lift), trim angle of attack of the capsule, propulsion, mass properties,
> RK4 translational integration, simplified attitude model and auto-pointing (including trimmed re-entry), lift-off/burnout/ground-contact events, staging and separated bodies,
> orbital elements, Kepler analytic propagation, trajectory prediction, numerical error standard for the two-body problem, launch azimuth and inclination,
> aerodynamic heating, lumped-heat-capacity thermal-protection model (radiation, conduction, ablation), thermal and structural failures, parachutes, heat-shield jettison.
> Aerodynamic moments, shock-layer radiative heating and orbital perturbations are **not implemented yet** (see section 23).
> The stage-5 mission system contains no new physics: mission evaluation and scoring only read the results given by the models here (measured flights in 22.5).

## 1. Units and numerical strategy

- Core computation always uses SI units: m, s, kg, m/s, N, Pa, K, J, W/m², rad. Using km or degrees in core computation is forbidden.
- Only the display layer (`src/utils/format.ts`) converts to km, t, kN, MN, kPa, °.
- Physical state uses JavaScript `number` (IEEE 754 double precision, about 15–16 significant digits).
  At the scale of the Earth's radius (6.4×10⁶ m) the position resolution is about 10⁻⁹ m.
- Simulation time is obtained as "integer step count × fixed step", with no floating-point accumulation (`Simulation.time`).
- All physical constants are centralised in `constants.ts`; other modules must not hard-code them.

| Constant | Symbol | Value | Source |
| --- | --- | --- | --- |
| Earth gravitational parameter | μ | 3.986004418×10¹⁴ m³/s² | WGS-84 / IERS |
| Earth mean radius | R | 6 371 000 m | Mean radius (the "sea level" of the spherical Earth model) |
| Earth rotation rate | ω | 7.292115×10⁻⁵ rad/s | WGS-84 |
| Standard gravity | g₀ | 9.80665 m/s² | CGPM defined value (used only for specific-impulse conversion) |
| Sea-level standard atmosphere | p₀, ρ₀, T₀ | 101 325 Pa, 1.225 kg/m³, 288.15 K | ISA |
| Sidereal day | 2π/ω | 86 164.10 s | Derived from ω |
| Kármán line | — | 100 000 m | FAI definition (used by mission evaluation, stage 5) |
| Equatorial radius, J2 | — | 6 378 137 m, 1.08262668×10⁻³ | WGS-84; **defined but not yet used** |

## 2. Reference frames (`frames/frames.ts`)

| Frame | Origin | Axes | Use |
| --- | --- | --- | --- |
| **ECI** Earth-centred inertial | Earth's centre | +Z along the rotation axis to the north; +X toward the equinox of epoch; +Y right-handed | All dynamic states and integration |
| **ECEF** Earth-fixed | Earth's centre | +Z same as ECI; +X through (0°N, 0°E); rotates with the Earth | Geographic positions, launch sites, impact points |
| **ENU** Local horizontal | A given position | East, north, up (up = geocentric radial) | Altitude, vertical/horizontal speed, pitch/heading, camera |
| **Body** Body frame | Vehicle centre of mass | +X along the long axis toward the nose; +Y, +Z lateral, right-handed | Thrust direction, angle of attack, attitude control |

Let the Earth rotation angle be θ(t) = θ₀ + ω·t (θ₀ is the Greenwich mean sidereal angle at the epoch) and Rz(α) the rotation by α about the +Z axis:

- Position: `r_ecef = Rz(−θ)·r_eci`, `r_eci = Rz(θ)·r_ecef`
- Velocity: `v_ecef = Rz(−θ)·(v_eci − ω×r_eci)`, `v_eci = Rz(θ)·(v_ecef + ω×r_ecef)`
- **Velocity relative to the atmosphere** (ECI axes): `v_air = v_eci − ω×r_eci` (the atmosphere co-rotates rigidly with the Earth, no wind).
  Drag, Mach number, dynamic pressure and angle of attack all use this velocity, not the inertial velocity.
- Geographic coordinates → ECEF (spherical Earth): `r = (R+h)·(cos φ cos λ, cos φ sin λ, sin φ)`
- ENU basis vectors: `up = r̂`, `east = ẑ × up` (normalised), `north = up × east`.
- Attitude: a quaternion q (Hamilton convention, scalar last) transforms body-frame vectors to ECI: `v_eci = q v_body q⁻¹`.
- Vertical attitude on the launch pad: body +X = up, +Y = east, +Z = north.
- Pitch = elevation of the nose above the local horizontal plane; heading = azimuth of the horizontal projection of the nose measured from north toward east
  (when the nose is less than about 0.3° from vertical the heading is undefined and `null` is returned).

**Simplifications and limitations**: spherical Earth (geodetic latitude = geocentric latitude, the WGS-84 ellipsoid is not used); precession, nutation and polar motion are ignored;
no terrain (all launch sites are treated as being at 0 m altitude); when the east/north directions are undefined directly above the poles, `east = +Y` by convention.

## 3. Time and ephemeris (`ephemeris/`)

- UTC / UT1 / TT are not distinguished (the difference is < 70 s, with negligible effect on day/night and launch windows).
- **Greenwich mean sidereal time** (Meeus, *Astronomical Algorithms*, equation 12.4, IAU 1982):
  `θ = 280.46061837° + 360.98564736629°·(JD − 2451545.0) + 0.000387933°·T² − T³/38710000°`.
  Computed only once at the epoch; afterwards the rotation angle advances as θ₀ + ω·t.
- **Sun direction** (low-precision formula of The Astronomical Almanac, accuracy about 0.01° for the years 1950–2050). Currently used only for lighting in rendering.
- **Default launch time**: 2026-04-12, 09:30 local mean solar time at the launch site.

## 4. Gravity (`gravity/pointMass.ts`)

Two-body point-mass gravity: `a = −μ·r / |r|³`. J2 and higher zonal harmonics, and lunisolar gravity are ignored (J2 is planned for expert difficulty).
Reference values: sea level 9.8203 m/s²; 400 km altitude 8.694 m/s²; geosynchronous orbit radius 0.2242 m/s².

## 5. Atmosphere (`atmosphere/standardAtmosphere.ts`)

US Standard Atmosphere 1976 (USSA76). Input is geometric altitude; output is density, pressure, temperature and speed of sound.

- **0–86 km**: seven layers of linear temperature profile + the analytic solution of the hydrostatic equation (a complete implementation of USSA76 part 1).
  - Geopotential altitude `H = r₀·z/(r₀+z)`, `r₀ = 6 356 766 m`
  - `T = T_b + L·(H − H_b)`
  - `L ≠ 0`: `p = p_b·(T_b/T)^(g₀M/(R*L))`; `L = 0`: `p = p_b·exp(−g₀M(H−H_b)/(R*T_b))`
  - `ρ = pM/(R*T)`, `a = √(γR*T/M)`, `R* = 8.31432 J/(mol·K)`, `M = 0.0289644 kg/mol`, `γ = 1.4`
  - The base pressure of each layer is recursed from the sea-level value layer by layer (no hand-written intermediate numbers).
- **86–1000 km**: interpolation of USSA76 table values (temperature linear, pressure and density log-linear), i.e. a piecewise exponential atmosphere.
- **Above 1000 km**: density and pressure are 0.

Verification: deviation from USSA76 table values (11 points at geometric altitudes of 1–80 km) < 0.02%; continuous at 86 km between the two segments.

Limitations: a globally averaged "standard day", with no effect of weather, season, latitude or solar activity (real thermosphere density can differ by an order of magnitude with solar activity);
above 86 km the speed of sound is still computed with the sea-level molecular weight and is only approximate — Mach numbers above that altitude are for reference only (the interface does not display them when the air is extremely thin).

## 6. Aerodynamics: drag and lift (`aerodynamics/drag.ts`)

The aerodynamic force is decomposed on the body axes into two components (α is the angle of attack: the angle between the vehicle's long axis and the relative airflow, 0…180°):

```
Axial force   F_A = q · C_A(M)·A_ref · cos α            along the long axis
Normal force  F_N = q · C_N·A_lat · k(α) · sin α         perpendicular to the long axis
```

- `C_A(M) = C_d0 × Mach-correction curve`, and `A_ref` is the maximum cross-section area of the current configuration;
- `C_N = 1.2` (cross-flow drag coefficient of a cylinder), and `A_lat` is the lateral projected area (sum of diameter × length of the components);
- `k(α)`: 1 for slender bodies; `sin²α` for blunt bodies — a spherical-cap heat shield has almost no normal force at small angles of attack, and reaches the order of the cross-flow drag only near transverse flow.

Projecting them onto the flow direction and the direction perpendicular to it gives drag and lift:

```
Drag  D = q·(C_A·A_ref·cos²α + C_N·A_lat·k·sin²α)
Lift  L = q·sin α·cos α·(C_N·A_lat·k − C_A·A_ref)
```

The drag part is exactly the same as the stage-2 formula (slender body); lift was added in stage 4 and follows naturally from the same set of axial and normal forces, not as a separately added term.
Lift lies in the plane formed by the "long axis and the flow" and points to the side toward which the nose deviates from the relative velocity direction:

| Case | Result |
| --- | --- |
| Zero angle of attack (α = 0 or 180°), transverse flow (90°) | No lift |
| Slender rocket body nose-first at an angle of attack | `C_N·A_lat ≫ C_A·A_ref`: like a very poor wing, lift points to the side toward which the nose deviates |
| Capsule shield forward, capsule top 20° off the retrograde direction | Axial force dominates: lift-to-drag ratio about 0.3, lift points to the side the capsule top leans toward (leaning toward the zenith means lift up) |

A lift-to-drag ratio of about 0.3 for the capsule is comparable to real capsules flying at their trim angle of attack (Soyuz about 0.3, Apollo about 0.3–0.37).

The Mach-correction curves are engineering empirical curves for typical shapes (piecewise linear, not wind-tunnel data of a particular vehicle):

| Shape | Baseline | Curve features |
| --- | --- | --- |
| `slender` slender launch vehicle | Subsonic value (0.30 in the catalogue) | A drag peak appears at M ≈ 1.05–1.2, about 1.9 times the baseline; it falls back to about 0.75 times at hypersonic speeds |
| `blunt` blunt capsule | Hypersonic value (1.3 in the catalogue) | About 0.62 times the baseline at subsonic speeds |

Aerodynamic properties of the current configuration (`vehicles/configuration.ts`): with the propulsion stage still attached a slender body is used, with the baseline coefficient taken from the lowest attached stage; with only the payload left the payload's own parameters are used.
After the parachute opens, a pure drag term `q·(C_d·A)_chute` along the flow direction is added (section 21).

**Limitations**: no aerodynamic moments — the attitude is a simplified kinematic model, the vehicle does not converge to an angle of attack by itself and never becomes aerodynamically unstable,
the angle of attack is entirely determined by the attitude given by the player or by auto-pointing (the capsule's trim angle of attack is held by the "trimmed re-entry" pointing mode, see 6.1);
no distinction between the axial drag coefficients of nose-first and tail-first; rarefied-gas effects, variation of base drag with engine operation and Reynolds-number effects are not included.

### 6.1 Trim angle of attack of the capsule (`aerodynamics/trim.ts`)

Real capsules (Apollo, Soyuz, Shenzhou) place the centre of mass a small distance off the symmetry axis. During re-entry it settles at a non-zero angle of attack
(the trim angle of attack), the shield faces the flow obliquely and produces lift; the direction of lift can only be controlled by rolling the whole capsule about the velocity direction (changing the bank angle).

**The trim angle of attack is computed from the centre-of-mass offset** (not a hand-written number). In the Newtonian approximation the pressure on every surface element of a spherical-cap heat shield acts along the local normal,
toward the centre of the sphere, so the resultant must pass through the sphere's centre. Integrating over the spherical cap (half-angle `θ_c`, `sin θ_c = R_b/R_n`), the angle δ of the resultant from the shield axis is

```
tan δ = 2·sin α·cos α·sin²θ_c / ( 2·cos²α·(1 + cos²θ_c) + sin²α·sin²θ_c )        (α + θ_c ≤ 90°)
```

The condition of no aerodynamic moment is that the resultant also passes through the centre of mass:

```
tan δ(α_trim) = z_cg / (R_n − x_cg)
```

`x_cg` is the axial distance from the centre of mass to the shield vertex, and `z_cg` the distance of the centre of mass from the axis. Lift points to the side of the centre-of-mass offset, and the lift-to-drag ratio is `tan(α − δ)`.
The analytic expression agrees with numerical integration over the cap surface (tested); substituting values of the Apollo command-module scale (`R_n = 4.69 m`, `R_b = 1.96 m`,
`x_cg ≈ 1.0 m`, `z_cg ≈ 0.14 m`) gives a trim angle of about 22° and a lift-to-drag ratio of about 0.36, in line with the order of magnitude of public data.

| Capsule | R_n / R_b | Centre of mass x_cg / z_cg | Trim angle of attack | Half-cone angle of the side wall |
| --- | --- | --- | --- | --- |
| Egret | 4.6 / 1.9 m | 1.3 m / 0.11 m | 19.8° | 21.9° |
| Egret-S (the capsule of Meteor-S) | 2.6 / 1.1 m | 0.75 m / 0 (on the axis) | 0 (ballistic capsule) | 21.6° |

(These are the fictional reference capsules used in physics regression tests; the real catalogue values are in section 27.)

**Stated honestly**:

- Only the pressure on the spherical cap is counted: when the angle of attack does not exceed the half-cone angle of the conical side wall, the side wall lies in the lee, and this approximation holds (Egret 19.8° < 21.9°);
- Newtonian flow applies only to hypersonic speeds; the trim angles of attack in the transonic and subsonic regimes are different (by then the parachute has taken over);
- The attitude is still a kinematic model: only "what the trim angle is" is computed here, and the "trimmed re-entry" pointing mode holds the capsule at that angle (10.1),
  rather than it converging naturally under aerodynamic moments — oscillation, damping and dynamic stability are not simulated;
- The aerodynamic force in flight is still given by the axial/normal-force coefficient model above, which is not exactly the same as the resultant of the Newtonian spherical cap
  (at 19.8° their lift-to-drag ratios are 0.31 and 0.32 respectively).

## 7. Propulsion (`propulsion/engine.ts`)

The steady-state thrust equation of a one-dimensional ideal nozzle:

- **`F(p_a, τ) = τ·F_vac − p_a·A_e`** (not less than 0); **`ṁ(τ) = τ·F_vac/(g₀·Isp_vac)`**
- An engine is defined by three parameters: vacuum thrust, vacuum specific impulse and nozzle exit area; sea-level thrust and specific impulse are derived from the above.
- Throttle: a command of 0 shuts down; a command between 0 and the engine's minimum throttle runs at the minimum throttle (the interface shows the actual value).
- The thrust direction is along the vehicle's long axis (body +X). The effect of thrust-vector gimbaling on the thrust direction is ignored.
- In flight the ambient pressure comes from the atmosphere model, so the thrust of the same engine increases with altitude.

Limitations: steady-state operation, no start-up/shut-down transients, unlimited restarts; vacuum-optimised engines suffer flow separation at low altitude, and the above gives only a lower bound of thrust.

**The Tsiolkovsky equation** `Δv = g₀·Isp·ln(m₀/m_f)` is used for the "remaining Δv" in the interface (vacuum specific impulse, computed by burning out and dropping stages from the bottom up).

## 8. Mass model (`vehicles/analysis.ts`, `vehicles/configuration.ts`)

- Serial staging: each stage has a dry mass, a propellant mass, an engine model and count, and cylindrical dimensions.
- **Centre of mass (one-dimensional model)**: the dry mass is at the geometric centre of the stage; the propellant sits at the bottom of the tank and the liquid column shortens linearly with the remainder;
  the satellite and the fairing are at their own geometric centres; the centre of mass of the capsule takes the design value (near the shield: Egret 1.3 m from the capsule floor, capsule height 3.9 m).
  The height reference is the bottom of the lowest attached stage. (So during the burn of the first stage the centre of mass first moves down slightly, and toward burnout it moves to the upper stage.)
- **The mass of the heat shield** is included in the dry mass of the capsule (Egret 650 kg, about 10%; Egret-S 150 kg). After the shield is dropped the vehicle loses this mass,
  and the centre of mass moves up accordingly (the centre of mass of the shield is at the capsule floor).
- The **lateral offset** of the capsule's centre of mass does not enter the translational equations; it is used only to compute the trim angle of attack (6.1).
- The centre of mass affects only model placement and ground-contact geometry; **there is no moment of inertia** — the attitude is a kinematic model (see section 10).

## 9. Translational equations of motion and integration (`integration/rk4.ts`, `simulation/Simulation.ts`)

In ECI:

`r̈ = −μ·r/|r|³ + [F(p_a(h), τ)·n̂ + F_aero(ρ(h), v_air, α)] / m(t)`, `ṁ = −ṁ(τ)`

where `F_aero` is the sum of the axial and normal forces of section 6 (i.e. drag + lift), plus the parachute drag once the parachute has opened.

- **Integrator**: classical fourth-order Runge–Kutta, fixed step `dt = 0.02 s`. Atmosphere, thrust and aerodynamic force are re-evaluated at every RK4 substep.
- **Thermal state** is not inside RK4: after each physics step, the three thermal zones are each advanced one step with the end-of-step atmospheric conditions and angle of attack (section 19), and then thermal and structural failures are checked.
- **Mass**: within one integration segment the flow rate is constant, and the mass is given analytically as `m(t) = m₀ − ṁ·(t − t₀)`.
- Numerical verification (unit tests):
  - halving the step reduces the position error about 16 times (fourth-order convergence);
  - at a 0.02 s step the relative drift of energy and angular momentum over one low-orbit revolution is < 10⁻¹¹, and the orbital radius drift after 10 revolutions is < 1 mm;
  - analytic solutions for uniform acceleration, linear drag, harmonic oscillation; apoapsis error of a large elliptical GTO orbit after half a period < 50 m (step 1 s);
  - the point-by-point comparison with the Kepler analytic solution is in the error standard of section 15.
- RK4 is not a symplectic integrator, so orbit propagation over very long times (thousands of revolutions) has a slow energy drift. On the time scales the game uses
  (section 15: 10-revolution position error about 10⁻⁵ m) it is negligible. Safe vacuum intervals already use Kepler analytic propagation; inside the atmosphere it still integrates step by step.

## 10. Attitude: simplified model (`attitude/attitude.ts`)

> **This is a simplified model**, not rigid-body rotational dynamics.

- Control inputs (pitch / yaw / roll, each −1…1) give a body-frame angular-rate command:
  `ω_cmd = (roll·Ω_roll, −pitch·Ω, yaw·Ω)`, `Ω = 8°/s`, `Ω_roll = 15°/s`.
- First-order response of angular rate: `ω̇ = (ω_cmd − ω)/τ`, `τ = 0.45 s` (updated analytically, stable at any step).
- Attitude integration: `q ← q ⊗ exp(½·ω·dt)` (exponential map, keeps the quaternion unit).
- Coupling with translation uses operator splitting: turn half a step first, do the translational RK4 with the midpoint attitude, then turn the second half step.
- With no input `ω_cmd = 0` and the rocket keeps its current **inertial** attitude.
  (Corollary: during vertical ascent the local vertical turns east with the Earth's rotation at 15°/h, so an inertially held vehicle slowly drifts "west" relative to the local vertical — a real physical effect of the order of 0.25° per minute.)

Not modelled: torques, moment of inertia, control-authority limits of thrust vectoring/RCS, aerodynamic stability and aerodynamic moments, propellant slosh.
Control authority is independent of thrust and dynamic pressure, and the vehicle does not tumble from aerodynamic instability. Torque-driven rigid-body rotation is planned for expert difficulty.

### 10.1 Auto-pointing (`attitude/pointing.ts`)

Auto-pointing is not a separate attitude physics: it only generates angular-rate commands for the player, which then go through the simplified attitude model above
(the same first-order response, the same 8°/s limit). With manual input, manual has priority, and after release the vehicle returns to the target direction.

| Mode | Target direction (inertial unit vector) |
| --- | --- |
| Prograde / retrograde | `±v̂_ref` |
| Normal / anti-normal | `±ĥ`, `h = r × v` (direction of orbital angular momentum) |
| Radial out / radial in | `±(v̂ × ĥ)`: in the orbital plane, perpendicular to velocity, pointing away from / toward the Earth |
| Trimmed re-entry | `−cos α_t·v̂_air + sin α_t·l̂`, `l̂ = cos σ·û + sin σ·ŵ` |

- **Reference velocity** `v_ref`: below 50 km altitude the velocity relative to the (co-rotating) atmosphere is used, and above it the inertial velocity.
  So inside the atmosphere "prograde hold" is zero-angle-of-attack flight (gravity turn), and in orbit it is along the orbital velocity. The navball markers use the same convention.
- **Control law**: `ω_cmd = axis·min(Ω, K·θ) + ω_target`, where θ is the angle between the nose and the target direction, the axis is `nose × target` (shortest path),
  `K = 1 s⁻¹`; `ω_target` is the target direction's own angular rate (difference of adjacent steps), used as feed-forward.
  Without feed-forward, tracking a target rotating at 1°/s (the velocity direction during a gravity turn) has a steady-state lag of about 1°; with feed-forward the lag disappears (tested).
- When the direction is undefined (velocity near zero, purely radial motion leaving the orbital plane undefined) no command is generated and the attitude stays unchanged.
- Auto-pointing generates no roll commands (except trimmed re-entry, see below).
- This is "attitude hold", not guidance: it does not decide for the player when to burn, cut off or turn.

**Trimmed re-entry** (effective only for a capsule that has separated from the propulsion stage and whose centre of mass has a lateral offset): the heat shield points forward, and the capsule axis is offset from the flow by a trim angle of attack
`α_t` (6.1), with the plane of the offset determined by the bank angle σ. `v̂_air` is the direction of the velocity relative to the atmosphere (at all altitudes, always the velocity relative to the atmosphere),
`û` is the direction perpendicular to `v̂_air` and leaning toward the zenith, and `ŵ = v̂_air × û` (to the right of the flight direction). σ = 0 lift up, σ > 0 banking right,
σ = 180° lift down.

- The bank angle is changed by the roll keys (`Q` / `E`) at 15°/s, or given by the `setBankAngle` command (executed at the same rate along the shortest path).
  The roll keys then do not count as a "manual takeover"; the pitch / yaw keys are still a manual takeover and after release the vehicle returns to the trim direction.
- Changing the bank angle is equivalent to rotating the whole capsule about `v̂_air`: the swing of the nose is followed by the difference feed-forward, and a roll rate of `−σ̇·cos α_t` is added for the capsule's axis direction.
- When the velocity is along the vertical, "up" is undefined, and it degenerates to the shield directly facing the flow (no lift).
- It exits automatically after parachute deployment (the capsule is straightened by the lines). Trajectory prediction follows the current trim angle of attack and bank angle.
- This is not re-entry guidance: it does not adjust the bank angle by itself to aim at the impact point or control g-load.

## 11. Launch pad, lift-off and ground contact

**Pad standby** (analytic solution): `r(t) = Rz(θ(t))·r_ecef`, `v = ω × r`, vertical attitude.
Specific force (accelerometer reading) `f = ω×(ω×r) − g(r)`, g-load about 0.998–1.000 g.

**Hold-down release**: the hold-down mechanism provides whatever supporting force is needed to stay at rest. After ignition, when `F/m` exceeds the component of the supporting specific force along the vertical
(≈ `g − ω²R·cos²φ`), the vehicle is released at the start of that physics step and switches to free flight. When thrust is insufficient the rocket stays on the pad and keeps consuming propellant,
and lifts off only after its mass has dropped low enough (tested).

**Ground-contact decision**: ground contact is declared when the lower of the two end points of the vehicle's axis is below the ground by more than 1 mm and descending.
The time of the integration segment is bisected 24 times to locate the instant of contact (time resolution about 10⁻⁹ s), so impact speed and impact point do not depend on the step size
— even if several kilometres are covered within one step the ground is not passed through.

| Outcome | Condition (all satisfied means landed, otherwise destroyed) | Capsule under a parachute |
| --- | --- | --- |
| Vertical speed | ≤ 4 m/s | ≤ 10 m/s |
| Horizontal speed | ≤ 2 m/s | ≤ 8 m/s |
| Long-axis tilt | ≤ 15° | ≤ 45° |

Rocket bodies and satellites have no landing gear at all, so the tolerance is small; a capsule separated from the propulsion stage uses its own limits (parachutes in section 21).

After ground contact the vehicle is fixed in the Earth-fixed frame and the flight ends. There is no simulation of landing gear, bouncing or toppling.

## 12. Events, staging and separated bodies

- **Propellant exhaustion**: if the propellant would run out within this step, the step is split into a "powered segment + unpowered segment" integrated separately.
  The burnout time and the velocity increment gained do not depend on the step size (test: results at steps of 0.01 s and 0.25 s differ by < 0.05 m/s).
- **Staging** (`stage` command): separate the current lowest stage and ignite the propulsion stage above it; with only the payload left, enable the payload's own engine.
  If the current stage carries propellant but has not been enabled (the upper stage when starting from orbit), the command enables it first instead of jettisoning it.
  - Separation impulse conserves momentum: the two separate along the vehicle axis at a relative velocity of 1.5 m/s, distributed inversely to mass. Deploying a satellite (separating the last stage from the satellite) uses 0.5 m/s (estimate: typical order of a separation spring).
  - The state point of the vehicle (centre of mass) moves to the centre of mass of the remaining part; the position of the system's total centre of mass is continuous (tested).
- **Parallel boosters** (`StageDefinition.parallel`, the four strap-on boosters of Soyuz): when the booster group is the "lowest stage", the core stage above it works at the same time.
  - Thrust is combined: `F_vac = Σ F_i·n_i`, nozzle exit area `A_e = Σ A_i·n_i` (so the ambient-pressure loss `p·A_e` adds correctly),
    mass flow `ṁ = Σ F_i·n_i /(g₀·Isp_i)`, equivalent specific impulse `Isp = F_vac /(g₀·ṁ)`; the throttle command is the same for all units.
  - Each unit consumes its own propellant at its own mass flow. If a unit burns out within a step, the step is split: burn until it runs out,
    the remaining time is covered by the other units (the core stage is not interrupted when the boosters burn out first), and a "propellant exhausted" event is emitted only for the unit that ran out.
  - Boosters are flush with the bottom of the core stage: they add no vehicle height and leave the centre-of-mass reference unchanged; windward and lateral areas are added to the core stage by count.
  - Jettisoning the booster group: each booster becomes its own separated body, located around the core stage (distance to the axis = core radius + booster radius),
    pushed apart radially at 2 m/s in addition to the separation impulse along the axis; total momentum is conserved (tested). The core stage stays ignited and is not re-ignited.
  - Remaining Δv and per-stage performance are computed in two segments: the parallel segment burns with the combined specific impulse until one of them runs out, then the boosters are dropped and the core stage burns the rest of its propellant.
- **Fairing jettison**: the two halves separate laterally at 3 m/s each (total momentum unchanged).
- **Separated bodies**: jettisoned rocket bodies and fairing halves keep being integrated as independent objects with an RK4 of gravity + drag.
  Drag uses a constant effective area (the average of axial and cross-flow areas, equivalent to averaging a tumbling attitude), and the attitude tumbles slowly at a constant angular rate.
  At most 8 are tracked at the same time, removed after landing or after 30 minutes. No collision detection.

## 13. Time warp

The step of the numerical path is fixed at 0.02 s; the vacuum analytic path merges integer steps on the same time grid. The warp never enlarges the RK4 step.
The warp is limited so that the player has time to act and critical processes do not flash by:

| State | Maximum warp |
| --- | --- |
| Pad standby (not ignited), unpowered coasting above 70 km, flight ended | 1000× |
| Unpowered coasting below 70 km; during aerodynamic heating; after the parachute has opened | 10× |
| Engine burning, or attitude control input; manoeuvre-node preparation interval | 5× |
| Safe vacuum analytic coasting | 100000× |

When conditions get stricter the rate drops immediately on the very physics step where the change happens, and does not climb back by itself.
Auto-pointing (prograde hold, etc.) does not count as control input and does not limit the rate: one can coast at 1000× with retrograde hold on.
Above 70 km, as long as there is noticeable aerodynamic heating (convective heat flux of any thermal zone above 20 kW/m²) or the parachute has opened, the rate is likewise limited to 10×.

At 1000× a low-Earth-orbit revolution takes about 5.3 seconds. Vacuum analytic coasting goes up to 100000×; the specific guards and approximations are in section 25.

## 14. Orbital elements and Kepler propagation (`orbital/`)

Two-body problem, the central body being a point mass (consistent with the gravity model of section 4).

### 14.1 State vector ↔ orbital elements (`elements.ts`)

`elementsFromState(r, v)` gives the classical elements a, e, i, Ω, ω, ν, as well as the semi-latus rectum `p = h²/μ`, specific mechanical energy `ε = v²/2 − μ/r`,
specific angular momentum, periapsis/apoapsis geocentric distances `r_p = p/(1+e)`, `r_a = p/(1−e)`, and period `T = 2π√(a³/μ)`.
The algorithm is Vallado's RV2COE / COE2RV, and angles are always computed with `atan2` (avoiding the loss of precision of `acos` near 0 and π).

| Orbit type | Criterion | Notes |
| --- | --- | --- |
| Ellipse | e < 1 | a > 0, with apoapsis and period |
| Parabola | \|e − 1\| < 10⁻⁹ | a, apoapsis and period are ∞ |
| Hyperbola | e > 1 | a < 0; apoapsis and period are ∞ |

Conventions for singular cases (guaranteeing that "elements → state vector" can recover the state and the output is always finite):

- Equatorial orbit (i ≈ 0 or π): the ascending node is undefined, take Ω = 0 and let ω become the longitude of periapsis;
- Circular orbit (e < 10⁻⁸): periapsis is undefined, take ω = 0 and let ν become the argument of latitude;
- Circular equatorial orbit: Ω = ω = 0 and ν becomes the true longitude.

Verification: textbook values of Vallado example 2-5 and Curtis example 4.3; round-trip conversion of ellipse/retrograde/near-polar/hyperbola/parabola (relative position and velocity error < 10⁻¹²);
circular orbit, equatorial orbit, circular equatorial orbit (geostationary), retrograde equatorial orbit; the state on the launch pad (values finite).

In the interface: apoapsis/periapsis, time to apsides, inclination, eccentricity and period are in the telemetry panel; the six elements a, e, i, Ω, ω, ν are in the legend of the orbit map.

Auxiliary quantities: mean anomaly, time to periapsis/apoapsis (an ellipse uses Kepler's equation `M = E − e·sin E`, a hyperbola `M = e·sinh F − F`;
an open orbit that has left periapsis has no "time to periapsis"), intersections of the orbit with a given geocentric distance.

### 14.2 Analytic propagation (`kepler.ts`)

`propagateKepler(r₀, v₀, Δt)` directly solves for the state after Δt with the universal-variable form of Kepler's equation (Curtis algorithms 3.3 / 3.4),
valid uniformly for ellipse, parabola and hyperbola with no singularity problems of elements:

```
α = 2/r₀ − v₀²/μ
Solve for χ:  (r₀·v_r0/√μ)·χ²·C(z) + (1 − α·r₀)·χ³·S(z) + r₀·χ = √μ·Δt ,  z = α·χ²
r = f·r₀ + g·v₀ ,  v = ḟ·r₀ + ġ·v₀      (f, g are Lagrange coefficients)
```

- The Stumpff functions C(z), S(z) use a five-term series for |z| < 10⁻² (the closed form subtracts two nearby numbers as z → 0).
- Root finding: Newton iteration with bracketing, relative tolerance 10⁻¹³; for ellipses Δt is first reduced modulo the period; for hyperbolas Vallado's logarithmic initial guess is used (avoiding cosh overflow).
  The logarithmic guess is an asymptotic form for long time spans: for short Δt it has the opposite sign of Δt, in which case a linear initial guess is used instead; with a one-sided bound, doubling is toward the side without a bound.
  (Fixed 2026-11-24: before this, these two places made some heliocentric hyperbolic orbits diverge to Infinity, found when drawing the Voyager 2 trajectory in the knowledge base; the geocentric-orbit prediction was not affected and all tests passed as usual.)
- Verification: Curtis example 3.7; a quarter period of a circular orbit turns 90°; forward then backward propagation returns to the initial value; 100.25 revolutions and 0.25 revolutions give the same result;
  after a hyperbolic flyby the speed approaches `v∞ = √(2ε)`; degenerate input produces no NaN.

It is the exact solution of the two-body problem (limited only by the iteration tolerance and floating-point rounding). It is used for: **checking the numerical integrator** (next section), computing the time to apsides,
and constructing initial conditions in tests. State advance in the simulator is done entirely by RK4.

### 14.3 Orbit-curve sampling (`sampling.ts`)

The "current orbit" drawn on the orbit map is the osculating orbit obtained from the current (r, v): the eccentric anomaly (ellipse) or hyperbolic eccentric anomaly is sampled uniformly,
and only the part above the ground and not beyond 60 Earth radii is kept. A suborbital orbit draws only the arc through the apoapsis; a hyperbola whose periapsis is underground draws only the outgoing branch.

## 15. Numerical error standard for the two-body problem (`orbital/accuracy.ts`)

The acceptance of stage 3 requires that "in the two-body model without thrust or drag, the orbit meets a pre-defined numerical error standard". The standard is as follows, verified by `orbital.test.ts`:
propagate with the integrator and step the game actually uses (RK4, 0.02 s) and compare point by point with the Kepler analytic solution.

| Metric | Upper limit (standard) | Measured |
| --- | --- | --- |
| Position error after 1 low-orbit revolution | 10⁻³ m | about 6×10⁻⁷ m |
| Position error after 10 low-orbit revolutions | 10⁻² m | about 1.6×10⁻⁵ m |
| Position error after 1 revolution of GTO (200 × 35 786 km) | 10⁻² m | about 1.8×10⁻⁴ m |
| Relative drift of specific mechanical energy per revolution | 10⁻¹¹ | about 10⁻¹³ |
| Relative drift of specific angular momentum per revolution | 10⁻¹¹ | about 10⁻¹³ |
| Drift of periapsis/apoapsis altitude after 10 low-orbit revolutions | 10⁻³ m | below the limit |

Test orbits: a 200 km circular orbit, a 300 × 800 km ellipse (inclination 51.6°), GTO. The limits are 2–3 orders of magnitude wider than the measured values,
to accommodate differences in floating-point rounding between platforms.

This standard applies only to the **ideal two-body problem**. In real flight there is still rarefied atmosphere at 200 km altitude: the second stage plus spacecraft of Frontier 1 in a 200 km circular orbit
descends about 100 m per revolution (measured with inertial attitude hold) — a physical effect, not a numerical error.

## 16. Trajectory prediction (`Simulation.predictTrajectory`)

It answers "where will it go if I stop burning from now on". Numerical propagation is done in the physics thread on a **copy of the state** and never reads or writes the real state
(test: with or without prediction the subsequent trajectory is bit-identical).

- **Forces**: gravity + aerodynamic force (drag, lift, and an already open parachute), using the same force model as real flight; thrust is zero; mass is unchanged.
- **Attitude assumption**: the pointing mode is unchanged. In manual mode the inertial attitude is unchanged; in auto-pointing modes the vehicle follows the reference direction
  (for example always tail-first during re-entry under retrograde hold). This matters a great deal for the impact point: the drag area when broadside to the flow is more than ten times the axial one.
- **Step**: outside the atmosphere 1% of the orbital characteristic time `r/|v|` (at most 120 s); not more than 1 s below 150 km; 0.5 s below 90 km. RK4.
- **Range**: at most 8000 steps, 1.05 times one orbital period, 12 hours; stops on ground contact (linearly interpolated to the ground) or beyond 80 Earth radii.
- **When predicted**: only in flight and when the periapsis of the osculating orbit is below 150 km. An orbit with a higher periapsis is stable, and the map directly draws the analytic conic.
- **Output**: a polyline of at most 400 points (inertial frame) and the impact point (time, latitude, longitude, speed relative to the ground), updated about every 0.5 s.
  The latitude/longitude of the impact point already includes the angle the Earth rotates during the flight.

Accuracy (unit tests, prediction compared with the result of the real flight that follows):

| Case | Difference between prediction and actual |
| Ballistic arc of Meteor-S after burnout (lands after about 8 minutes) | Time < 3 s, impact point < 3 km, impact speed < 5% |
| Frontier 1 second stage de-orbiting retrograde from a 200 km orbit (lands after about 19 minutes, covering nearly 8000 km, retrograde hold throughout) | Time about 0.02 s, impact point a few metres |

Limitations: the prediction does not know the player's future actions — it does not assume for the player that "the parachute will be deployed then" or that "the propulsion stage will be separated"; nor does it predict thermal or structural failures.
So when de-orbiting with the propulsion stage attached, the prediction still gives an impact point, while the real flight burns up at high altitude; the "predicted impact point" of a capsule is the impact point without a parachute (after deployment the impact point differs by only a few kilometres).

## 17. Starting from low Earth orbit (`simulation/startConditions.ts`)

The "Low Earth orbit 200 km" starting point of the main menu supplies a set of initial conditions, after which the motion is exactly the same as when flying up from the launch pad, computed by the same simulator:

- Position: 200 km directly above the launch site; velocity: local circular-orbit speed `√(μ/r)`, direction due east → inclination equals the launch-site latitude;
- Configuration: only the last stage and payload left, fairing already jettisoned, nose forward, engine not enabled, throttle 0;
- Propellant of the last stage: back-computed with the rocket equation from `ideal Δv of the whole rocket − Δv of the payload itself − 9400 m/s` (not exceeding a full load).
  9400 m/s is the typical cost of reaching low Earth orbit (including gravity and drag losses) and is a **set value**, not the result of computing some ascent.
  Frontier 1 therefore starts with 11.7 t of second-stage propellant, and together with the spacecraft's own propellant has about 2.8 km/s of Δv left;
  Meteor-S cannot reach orbit and does not offer this starting point.

### 17.1 Launch azimuth and orbital inclination (`orbital/launch.ts`)

Entering orbit horizontally from a launch site of latitude φ with inertial azimuth β (clockwise from north), the orbital inclination i satisfies

```
cos i = cos φ · sin β
```

- Launching due east (β = 90°) gives the smallest inclination `i = |φ|`: the inclination reached directly cannot be smaller than the launch-site latitude;
- The same inclination has two azimuths: β (northward, ascending leg) and 180° − β (southward, descending leg).

At lift-off the rocket already carries the velocity `ω·R·cos φ` (eastward) of the launch site rotating with the Earth. For the **inertial** velocity at orbit insertion to be along azimuth β,
the direction of velocity the rocket must supply relative to the ground (the heading the player sees on the pad) is

```
v_east = v·sin β − ω·R·cos φ ,  v_north = v·cos β ,  azimuth = atan2(v_east, v_north)
```

| Launch site → target inclination | Inertial azimuth | Azimuth relative to the ground |
| --- | --- | --- |
| Cape Canaveral (28.5°N) → 28.5° | 90° | 90° |
| Cape Canaveral → 51.6° | 45.0° | 42.7° |
| Vandenberg (34.7°N) → 90° (southward) | 180° | 182.8° (to the west, cancelling a rotation speed of 382 m/s) |

**This is a geometric relation under the impulse approximation**; the real ascent lasts several minutes, so the result deviates from it (measurements in 22.5):

- The keyboard can only produce eight directions. `W + D` is due north-east (45°), not 42.7°;
- The latitude changes during ascent; prograde hold switches at 50 km from "velocity relative to the ground" to "inertial velocity", the nose turns toward the direction carrying the rotation component,
  and the thrust afterwards keeps this eastward component proportionally.

So pressing one group of keys at lift-off and not correcting afterwards gives inclinations of 46.9° (target 51.6°) and 83.9° (target 90°);
while flying the upper stage the heading must be corrected by referring to the inclination reading. Changing inclination after reaching orbit is far more expensive: `Δv ≈ 2·v·sin(Δi/2)`, about 136 m/s per degree in low Earth orbit.

## 18. Aerodynamic heating (`thermodynamics/heating.ts`)

Aerodynamic heating at high speed is mainly not "frictional heating": the oncoming flow is strongly compressed and decelerated behind the nose shock, kinetic energy is converted to the internal energy of the gas,
and the hot shock layer then transfers heat to the wall through the boundary layer. Only a few percent of the energy flux of the oncoming flow is transferred to the wall.

### 18.1 Stagnation-point convective heat flux

```
q̇_SG    = k·√(ρ / R_n)·v³             k = 1.7415×10⁻⁴ kg^½/m      (Sutton–Graves, Earth atmosphere, cold wall)
q̇_cold  = min(q̇_SG, ½·ρ·v³)                                        (rarefied-flow cap)
q̇_conv  = q̇_cold·(1 − h_w/h_0)        h_0 = c_p·T_∞ + v²/2, h_w = c_p·T_w   (hot-wall correction)
```

- **Range of validity.** Sutton–Graves is an engineering approximation for hypersonic (roughly v > 2 km/s), continuum, laminar stagnation-point flow
  (Sutton & Graves, NASA TR R-376). It **cannot** be applied unconditionally at all altitudes and speeds, so two more treatments are added:
- **Rarefied flow.** `q̇_SG ∝ √ρ`; as density tends to zero it would exceed the energy flux carried by the oncoming flow itself, `½ρv³`, which is physically impossible.
  In free-molecular flow the wall can absorb at most all the incident kinetic energy, so the smaller of the two is taken. The two curves hand over at about 100–125 km;
  the heat flux on a 200 km orbit is therefore about 60 W/m², not about 1 kW/m² without the cap. This is the simplest joining of the two limits, not an exact solution of transitional flow.
- **Low speed and hot wall.** Convective heat transfer is driven by the difference between total enthalpy and wall enthalpy. The hotter the wall the less heat comes in; when the wall is hotter than the recovery temperature of the flow this term is negative,
  i.e. the flow cools the wall instead. At low speed `q̇_cold ∝ v³ → 0` and `h_0 → h_∞`, so the formula naturally degenerates to zero and no separate "low-speed mode" is needed.
  `c_p` is taken as the constant 1004.7 J/(kg·K); real-gas effects at high enthalpy are not included.

Ascent and re-entry use the same formula: during ascent the speed is low and the nose heat flux is only tens of kW/m²; during re-entry it reaches several hundred kW/m² up to more than 1 MW/m².

### 18.2 Distribution of heat flux over the surface

The vehicle surface is divided into three thermal zones, and the heat flux of each zone = the stagnation-point heat flux computed with that zone's radius of curvature × a ratio determined by the angle of attack:

| Thermal zone | Radius of curvature | Ratio (α is the angle of attack) |
| --- | --- | --- |
| Nose (fairing tip / capsule top / satellite) | The nose radius of the component | 1 when windward, decreasing with `cos^1.5 α`, 0.03 when leeward |
| Side wall | Tank radius | Taking the angle `i` between the windward generatrix and the flow: 0.05 when parallel, 0.71 when perpendicular (cylinder stagnation line ≈ 1/√2 of a spherical nose), in between as `sin^1.5 i`; when facing away from the flow it falls from 0.05 to 0.03 |
| Base (engine bay / heat shield) | Tank diameter for a propulsion stage; spherical-cap radius of the shield for a capsule | The opposite of the nose: 1 when tail-first |

For cylindrical side walls (propulsion stage, satellite) `i = α`. The side wall of a capsule is a cone tapering toward the capsule top (half-cone angle θ ≈ 22°, computed from the shape proportions shared with the model),
`i = α + θ`: with the capsule top first the side wall faces the flow; with the shield first `sin i = sin(α' − θ)`, where `α'` is the deviation from "shield directly facing the flow" —
**when `α'` is smaller than the half-cone angle, the side wall is entirely hidden in the lee of the shield**. This is exactly why the trim angle of attack of a real capsule is smaller than the half-cone angle.

The exponent 1.5 and the leeward ratios are engineering estimates. The result: **only when the capsule has the shield forward (retrograde hold or trimmed re-entry) does the heat fall on the heat shield**;
with the capsule top first or sideways, it is the capsule top or side wall with only insulation tiles that bears the stagnation heat flux.

### 18.3 Not modelled

- **Shock-layer radiative heating**: significant only for re-entry speeds above about 9–10 km/s. It can be ignored for low-Earth-orbit re-entry; at 10.3 km/s (return from geosynchronous transfer orbit)
  the heat flux is underestimated by ten to twenty percent; at lunar-return scale (11 km/s) it is underestimated more.
- Turbulent transition, catalytic wall effects; the blockage of the boundary layer by ablation products is included only roughly in the form of an "effective heat of ablation".
- Engine-plume heating of the base; solar irradiation and Earth infrared (the equivalent radiative temperature of the space environment is taken as the constant 270 K).
- Heating of separated bodies (jettisoned rocket bodies and fairings): they do not burn up.

## 19. Thermal protection: lumped heat-capacity model (`thermodynamics/thermalZone.ts`)

Each thermal zone is a two-node model, per unit area:

```
Flow ──q̇_conv──▶ [ Surface layer  C_s, T_s ] ──G·(T_s − T_i)──▶ [ Internal structure  C_i, T_i ]
                      │ ε·σ·(T_s⁴ − T_env⁴)
                      ▼ radiation to the environment

C_s·dT_s/dt = q̇_conv − q̇_rad − q̇_cond − q̇_abl
C_i·dT_i/dt = q̇_cond
```

This is the energy balance in the requirements: heat input − radiative cooling − convective cooling (q̇_conv can be negative under the hot-wall correction) − internal conduction − energy carried away by ablation = change of structural thermal energy.
The five quantities the player sees on the instruments correspond to it one to one: heating rate `q̇_conv`, accumulated heat load `∫q̇_conv dt`, surface temperature `T_s`, internal temperature `T_i`, ablator remaining.

- **Ablation**: when the surface layer reaches the ablation temperature `T_abl` and the net heat flux is positive, the surface temperature stays at `T_abl`, and the excess heat is carried away by ablation:
  `ṁ″ = q̇_net / H_abl`. `H_abl` is the effective heat of ablation, combining pyrolysis, gasification and boundary-layer blockage in one number.
- **Failure criteria** (any one satisfied): surface temperature exceeds the maximum working temperature of the material (non-ablative materials); the ablator is used up (burn-through); the internal structure temperature exceeds its limit (heat soak).
- **Numerics**: the surface node is stiff (radiation ∝ T⁴). The stable step of explicit integration is about the surface time constant `C_s/(4εσT_s³ + G + …)`, usually greater than 0.3 s,
  so the game's 0.02 s step is fine in one go; when the step is larger it is automatically subdivided, stable at any step (tested). Energy conserved to 10⁻⁹ (tested).
- **Ownership**: the three thermal zones are each borne by a component of the current configuration (nose: fairing or payload; side wall and base: lowest attached stage, or the payload alone).
  When staging, fairing jettison or heat-shield jettison changes the ownership, the newly exposed surface restarts from ambient temperature.
  After the shield is jettisoned, the base thermal zone of the capsule is borne by the exposed capsule-floor structure (no thermal protection at all).

Material parameters (`src/data/materials.ts`):

| Material | ε | C_s / C_i [kJ/(m²·K)] | G [W/(m²·K)] | Surface / internal limit [K] | Used for |
| --- | --- | --- | --- | --- | --- |
| Aluminium-alloy tank wall | 0.8 | 9.7 / 12 | 400 | 750 / 520 | Side walls of the propulsion stages |
| Engine bay | 0.7 | 14 / 25 | 60 | 1350 / 650 | Bases of the propulsion stages |
| Fairing (cork thermal-protection layer) | 0.85 | 5.5 / 9 | 25 | 900 / 450 | Zenith 3 fairing |
| Insulation tiles | 0.85 | 5 / 18 | 4 | 1500 / 480 | Capsule top and side wall |
| Capsule-floor structure (unprotected) | 0.8 | 6 / 15 | 30 | 600 / 420 | The capsule floor exposed after the heat shield is dropped |
| Ablative thermal-protection layer | 0.85 | 6 / 60 | 5 | ablation temperature 1500 / 500 | Capsule heat shield; `H_abl = 28 MJ/kg` |
| Satellite body | 0.8 | 2.5 / 8 | 5 | 520 / 350 | Communications satellite |

Ablator areal density: Egret (low-Earth-orbit class) 4 kg/m², Meteor-S capsule (suborbital class) 0.6 kg/m².

**These parameters are representative values chosen for this two-node model**, with orders of magnitude taken from similar materials and structures, not measured data of any vehicle.
Especially the ablator areal density: the model tracks only the "consumable ablator", calibrated so that low-Earth-orbit ballistic re-entry consumes about a fifth and clearly faster re-entry uses it up;
the mass of a real heat shield is far greater, and its failure modes (char depth, bond-line temperature) are also more complex than "burning through".

**Limitations**: a zero-dimensional model — no temperature distribution through the thickness, no lateral conduction between thermal zones, ablative recession does not change the shape or radius of curvature,
and the ablated mass is not deducted from the vehicle mass (of the order of tens of kilograms, under 1% of the capsule mass).

## 20. Structural strength limits (`Simulation.checkStructure`)

Three overall limits; if any one is exceeded continuously for 0.2 s the vehicle breaks up in the air:

| Limit | Launch-vehicle stack (Frontier 1, Zenith 3) | Meteor-S stack | Egret spacecraft | Meteor-S capsule | Satellite |
| --- | --- | --- | --- | --- | --- |
| G-load [g] | 10 | 12 | 14 | 25 | 10 |
| Dynamic pressure [kPa] | 80 | 120 | 150 | 200 | 3 |
| Lateral aerodynamic load q·sin α [kPa] | 3.5 | 8 | — | — | — |

- G-load takes the magnitude of the specific force (resultant force other than gravity / mass).
- `q·sin α` is the bending load of a slender rocket flying at an angle of attack: 3.5 kPa corresponds to an angle of attack of no more than about 5° in the 40 kPa maximum-dynamic-pressure region.
  A capsule is insensitive to the flow direction and has no such limit (the problem of flying at a large angle of attack is overheating of the side wall).
- With only the payload left, the payload's own limits are used; otherwise those of the stack.

These are engineering limits, not stress analyses of individual parts. After break-up the flight ends and the debris is no longer simulated.

## 21. Parachutes and landing (`Simulation.updateParachute`)

Only a capsule that has separated from all propulsion stages has a parachute. After one deployment command it works automatically in sequence:

1. **Drogue parachute**: fully open linearly within 2 s (Egret `C_d·A = 60 m²`, Meteor-S capsule 14 m²);
2. **Main parachute**: opens when the drogue is fully open and the dynamic pressure has dropped below 1.5 kPa, inflating in reefed fashion as `(t/T)²` (Egret 2000 m², 12 s; Meteor-S capsule 480 m², 10 s).

| Rule | Value |
| --- | --- |
| Deployment allowed | Dynamic pressure ≤ 12 kPa and Mach number ≤ 0.9; otherwise the parachute is torn and can no longer be used |
| Opened drogue / main parachute torn | Dynamic pressure above 18 kPa / 6 kPa |
| Opened parachute burned | Reference stagnation heat flux above 20 kW/m² (for example re-entering after deploying early outside the atmosphere) |
| Attitude under the canopy | Not controllable: the capsule top is pulled opposite to the flow direction, at most 25°/s |
| Touchdown conditions a capsule can withstand | Vertical ≤ 10 m/s, horizontal ≤ 8 m/s, tilt ≤ 45° |
| Touchdown conditions of other configurations (rocket body, satellite) | Vertical ≤ 4 m/s, horizontal ≤ 2 m/s, tilt ≤ 15° (the same as stage 2) |

The terminal speed follows naturally from force balance: `v = √(2mg / (ρ·C_d·A))`; Egret (7.7 t) under the main parachute is about 7.8 m/s.
The measured opening shock is about 4.4 g (the effect of reefed inflation; instantaneous full opening would exceed 20 g).

**Simplifications**: no wind, no line dynamics or swinging, no distinction between splashdown and landing on land, no landing-cushion engine.

### 21.1 Heat-shield jettison (`Simulation.jettisonHeatShield`)

Only a capsule that has separated from the propulsion stage and still has its shield can drop it (with the propulsion stage attached the shield is shielded inside). After the drop:

- The vehicle loses the shield mass (Egret 7700 → 7050 kg) and the centre of mass moves up; the state point moves to the new centre of mass (the capsule itself does not move);
- The shield is ejected along the capsule axis toward the capsule floor, at a relative velocity of 2 m/s, with momentum conserved; the shield becomes an independent ballistic body
  (`C_d·A = 0.7 × reference area`, equivalent to a tumbling shallow dish) and moves with the separated bodies on screen;
- The base thermal zone is now borne by the capsule-floor structure: an aluminium honeycomb load-bearing plate, with a surface limit of 600 K and no ablator.

The physical consequences follow naturally from the same model: the terminal speed under the main parachute `∝ √m`, and the measured landing speed drops from 7.83 to 7.49 m/s
(`√(7050/7700) = 0.957`, tested); **if the shield is dropped before re-entry ends, the capsule floor burns up above 70 km** (tested).
The game does not prevent the player from dropping the shield at the wrong moment and only warns in the button description and hints.

## 22. Measured flight results (`flight.test.ts`, `reentry.test.ts`, `returnAids.test.ts`, `missionFlights.test.ts`)

> The physics regression tests of 22.1–22.4 use three **fictional reference configurations** (Meteor-S, Frontier 1 with Egret, Zenith 3,
> defined in `src/data/testing/referenceVehicles.ts`, used only for tests and not appearing in the game). The game catalogue switched to real rockets on 2026-11-20 (section 27);
> these physics tests still use the fixed reference configurations, so that the regression results of the physics model do not change with adjustments of game content. 22.5 covers the missions flown with real rockets.

### 22.1 Closed-loop guidance test pilot

Using a test pilot that calls only public control commands (programmed turn → gravity turn → closed-loop vertical-speed guidance):

| Flight | Result |
| --- | --- |
| Meteor-S vertical launch | Burnout at 121.5 s (73.9 km, 1985 m/s); apogee 286 km; falls back after 594 s about 19 km west of the launch site (Coriolis shift caused by Earth rotation); maximum re-entry g-load about 15 g |
| Frontier 1 → 200 km orbit (turn angle 4°) | Maximum dynamic pressure 38.9 kPa (about 60 s, Mach 1.4, 10 km); first stage exhausted at 152.6 s (78 km); reaches orbit at 444 s, 186×203 km; second stage has 13.4 t left; orbital inclination 28.5° |
| Zenith 3 → 200 km orbit (turn angle 2°) | Maximum dynamic pressure 29.4 kPa; reaches orbit after third-stage ignition; upper stage has about 15 t left, equivalent to about 5.0 km/s |
| Frontier 1 launched east from six launch sites (turn angle 3°) | After reaching orbit the second-stage propellant left decreases monotonically with latitude: Kourou 12.84 t, Wenchang 12.66 t, Cape Canaveral 12.46 t, Vandenberg 12.26 t, Jiuquan 12.03 t, Baikonur 11.82 t (the contribution of Earth rotation) |
| Over-aggressive turn (Zenith 3, 6°) | The trajectory is too low and the vehicle crashes in the atmosphere |

These values agree with typical data of real launch vehicles of the same class (maximum dynamic pressure 30–40 kPa, first-stage cut-off altitude 60–80 km).
The rocket catalogue parameters leave a large Δv margin to tolerate the losses of manual piloting.

### 22.2 The "manual flight" test pilot

The acceptance of stage 3 requires that "the player can reach a stable low Earth orbit by operating the rocket". Besides the closed-loop guidance above, a deliberately crude pilot
(`testing/handFlownPilot.ts`) was also used for verification: every 0.1 s it reads the **telemetry shown in the interface** and does only what the keyboard can do —
hold/release attitude keys, `R` prograde hold, space to stage, `F` to jettison the fairing, `X` to cut off — and while flying the upper stage it changes the target pitch angle by 5° only every few seconds.
The procedure is the same as the "First orbit" section of the README:

1. Ignite and climb vertically to 60 m/s; hold `D` to tilt a small angle east; after 5 s press `R`, leaving the gravity turn in the atmosphere to prograde hold;
2. After the first stage is exhausted, stage and return to manual; afterwards only adjust the pitch angle so that the vertical speed tends to `(target altitude − current altitude)/60 s`;
3. Cut off when the periapsis reading reaches 150 km.

| Flight (Cape Canaveral, target altitude 200 km) | Result (periapsis × apoapsis) | Remaining Δv |
| --- | --- | --- |
| Frontier 1, turn angle 2.5°, adjusting every 3 s | Reaches orbit at 443 s, 150 × 221 km, inclination 28.48°, maximum dynamic pressure 41.4 kPa | 3.04 km/s |
| Frontier 1, turn angle 1.5° / 2° / 3° / 4° | 154 × 386, 151 × 387, 151 × 314, 156 × 224 km | 2.81–3.08 km/s |
| Frontier 1, turn angle 2°, adjusting every 2 s / 5 s | 150 × 229, 150 × 849 km | 2.75–2.97 km/s |
| Frontier 1, turn angle 3°, pitch step 10° | 151 × 328 km | 2.99 km/s |
| Zenith 3, turn angle 1° | Reaches orbit at 902 s, 151 × 234 km | 4.63 km/s |
| Zenith 3, turn angle 2° | Trajectory too low and too fast: the fairing overheats at T+148 s (maximum dynamic pressure 73 kPa), vehicle destroyed | — |

(These numbers were re-measured after lift was added in stage 4: the small lift on the rocket body when tilted at lift-off changes the trajectory slightly.)

Conclusion: Frontier 1 is quite forgiving of control errors — a turn angle off by more than a factor of two, or adjusting only every 5 seconds, still reaches orbit, only with a more elliptical orbit.
But this tolerance has limits: stretching the adjustment interval to 8 seconds makes this simple rule oscillate; although it still reaches orbit, the apoapsis may be as high as ten thousand kilometres with propellant almost exhausted,
and the result is sensitive to small disturbances, so it is not counted as "able to reach orbit stably".
Zenith 3 has a lift-off thrust-to-weight ratio of only 1.23, so the turn must be gentler; a slightly sharper turn makes it fly too low and too fast in the dense atmosphere and be destroyed.
After reaching orbit, flying one more full revolution shows no noticeable periapsis decay (stable).
The g-load at the end of the first stage of Frontier 1 is about 6.2 g (without throttling down), below the 10 g structural limit of the stack; during ascent the nose (capsule top) reaches about 240–920 °C at most,
the sharper the turn (the lower the trajectory) the hotter, and the limit of the insulation tiles is 1227 °C.

The same rule was also executed completely once in a real browser through keyboard events (production build, software rendering): cut-off at T+464 s, 156 × 512 km,
remaining Δv 2.77 km/s (the slow page response pressed the lift-off turn angle to about 6°, making the orbit rather elliptical; see TESTING.md section 4).

This is still a programme operating by rules, not a human play-test; what it verifies is that "crude operation using only the instruments and only what the keyboard can do is physically enough to reach orbit".

### 22.3 Orbital manoeuvres

| Test | Result |
| --- | --- |
| 200 × 400 km orbit, enable prograde hold 60 s before apoapsis and burn with the spacecraft engine | Periapsis raised above 390 km, consuming 120–200 kg of propellant (the theoretical second Hohmann impulse is about 57 m/s ≈ 150 kg) |
| 200 km circular orbit, retrograde burn of about 150 m/s, separate the second stage, capsule holds retrograde | Periapsis drops below the ground, lands after about 19 minutes; without a parachute it hits at about 120 m/s; the predicted impact point agrees with the actual (section 16) |
| Browser end-to-end: starting from orbit, prograde hold + burn | Apoapsis rises, periapsis essentially unchanged, inclination unchanged |

| Rocket | Lift-off mass | Lift-off thrust-to-weight | Ideal Δv of each stage [m/s] | Total |
| --- | --- | --- | --- | --- |
| Meteor-S | 14.9 t | 1.50 | 3 529 | 3 529 |
| Frontier 1 | 532.2 t | 1.40 | 4 302 / 7 374 / spacecraft 498 | 12 175 |
| Zenith 3 | 607.2 t | 1.23 | 3 804 / 4 801 / 6 160 | 14 765 |

### 22.4 Re-entry and return (`reentry.test.ts`)

The acceptance of stage 4 requires that "different re-entry speeds, angles and thermal-protection parameters should produce different physical results", "reasonable re-entry conditions can return successfully"
and "dangerous re-entry conditions can cause thermal-protection failure". The tables below are all measured results of the simulator: the Egret capsule (7.7 t) enters at 120 km altitude with the given
inertial speed and flight-path angle, holds retrograde (heat shield forward, zero angle of attack, ballistic re-entry), and deploys the parachute below 6 km and subsonic.

**Re-entry angle (7.8 km/s, return from low Earth orbit)**

| Flight-path angle | Result | Peak g-load | Peak heat flux | Accumulated heat load | Ablator remaining | Touchdown time |
| --- | --- | --- | --- | --- | --- | --- |
| 0.8° | Safe landing (7.8 m/s) | 8.0 g | 0.46 MW/m² | 84 MJ/m² | 83% | 1253 s |
| 1.5° | Safe landing | 8.3 g | 0.52 MW/m² | 71 MJ/m² | 81% | 1066 s |
| 2.5° | Safe landing | 9.5 g | 0.63 MW/m² | 60 MJ/m² | 80% | 945 s |
| 4° | Safe landing (g-load far beyond the crew's comfort range) | 12.6 g | 0.77 MW/m² | 49 MJ/m² | 81% | 860 s |
| 5° | **G-load break-up** (at 37 km altitude, exceeding the 14 g structural limit) | 14.1 g | 0.87 MW/m² | — | — | — |
| 6° | **G-load break-up** (at 39 km altitude) | 14.1 g | 0.95 MW/m² | — | — | — |

The shallower the angle, the lower the peak heat flux and g-load, but the longer the heating, with larger accumulated heat load and internal temperature rise — these are the two sides of the re-entry corridor:
too steep is a problem of g-load and peak heat flux, too shallow a problem of total heat and impact point.
A peak g-load of about 8 g, peak heat flux of about 0.5 MW/m² and maximum dynamic pressure of about 40 kPa agree in order of magnitude with Vostok and Soyuz ballistic re-entry.
For shallow ballistic re-entry from a circular orbit, the peak g-load hardly changes with angle (about 8 g), a classic conclusion with which the simulation agrees.

**Too shallow a re-entry angle**

| Case | Result |
| --- | --- |
| 9 km/s, 3° (speed above circular-orbit speed) | **Skips out**: descends to a minimum of 83 km and flies out of the atmosphere again, still in an orbit with a very high apoapsis; at the same speed 4.5° enters once and lands |
| De-orbit from a 200 km orbit with periapsis 90 km (vs. 40 km) | Does not descend where expected: lands more than 5 minutes later, flies more than two thousand kilometres farther, with larger heat load and internal temperature rise |

A **ballistic** capsule at low-Earth-orbit speed never truly "skips out" — any periapsis below 90 km is held by the atmosphere on the first pass; skipping out needs a speed above circular-orbit speed
(and is easier with lift up, see trimmed re-entry below).

**Re-entry speed (same low-Earth-orbit-class shield, ablator 4 kg/m²)**

| Speed / flight-path angle | Result | Peak heat flux | Accumulated heat load | Ablator remaining |
| --- | --- | --- | --- | --- |
| 7.8 km/s / 2.5° | Safe landing | 0.63 MW/m² | 60 MJ/m² | 80% |
| 9.0 km/s / 4.5° | Safe landing | 0.92 MW/m² | 86 MJ/m² | 58% |
| 10.3 km/s / 5.5° (return speed from geosynchronous transfer orbit) | Safe landing, but the margin is already very small | 1.34 MW/m² | 125 MJ/m² | 28% |
| 11.0 km/s / 5.5° (return speed from the Moon) | **Heat-shield burn-through** (at 51 km altitude) | 1.31 MW/m² | 234 MJ/m² | 0 |

The range of feasible angles for high-speed re-entry is narrow: shallower skips out, steeper breaks up from g-load. These high-speed results do not include shock-layer radiative heating (18.3), and the real situation would be harsher.

**Thermal-protection parameters**

| Changed parameter (7.8 km/s, 1.5°) | Result |
| --- | --- |
| Ablator 0.4 / 4 / 12 kg/m² | Burn-through / landing / landing. The latter two consume the same ablator mass (about 0.75 kg/m²), so the thicker the higher the remaining fraction |
| Shield radius of curvature 4.6 m → 1.15 m | Peak heat flux doubles (`q̇ ∝ 1/√R_n`) |
| Meteor-S capsule (suborbital class, 0.6 kg/m²) re-entering at orbital speed | Heat-shield burn-through (54 km). On its own mission (steep fall at 2.2 km/s) the heat load is only about 1 MJ/m² and no ablator is consumed at all, but the g-load reaches 17 g |

**Attitude and configuration errors (7.8 km/s, 1.5°)**

| Case | Result |
| --- | --- |
| Capsule top first (prograde) | The capsule top overheats at 84 km altitude: the insulation tiles, not the heat shield, bear the stagnation heat flux |
| Sideways | The side wall overheats at 69 km altitude |
| Not separating the second stage (engine bay first) | The engine bay overheats at 68 km altitude: the rocket body has no re-entry thermal protection at all |
| Satellite with no thermal protection | Already fails at 108 km altitude |

**Lift: trimmed re-entry** (`returnAids.test.ts`; 7.8 km/s, trim angle of attack 19.8°, measured lift-to-drag ratio 0.31; g-load is the maximum before parachute deployment)

| Flight-path angle / bank angle | Result | Re-entry g-load | Peak heat flux | Accumulated heat load | Ablator remaining | Downrange |
| --- | --- | --- | --- | --- | --- | --- |
| 1.5°, ballistic (retrograde hold, for comparison) | Safe landing | 8.3 g | 0.52 MW/m² | 71 MJ/m² | 81% | 3060 km |
| 0.8°, lift up (σ = 0) | Safe landing | 2.4 g | 0.27 MW/m² | 117 MJ/m² | 98% | 6240 km |
| 1.5°, lift up | Safe landing | 2.6 g | 0.36 MW/m² | 101 MJ/m² | 91% | 4510 km |
| 2.5°, lift up | Safe landing | 2.9 g | 0.48 MW/m² | 84 MJ/m² | 86% | 3330 km |
| 4° / 6° / 7°, lift up | Safe landing | 4.8 / 9.1 / 11.5 g | 0.63–0.89 MW/m² | 66–46 MJ/m² | 83% | 2450–1620 km |
| 8°, lift up | **G-load break-up** | 14 g | — | — | — | — |
| 1.5°, σ = 60° | Safe landing, impact point shifted to the banked side | 3.6 g | 0.42 MW/m² | 82 MJ/m² | 85% | 3590 km |
| 1.5°, σ = 90° (all lift used laterally) | Safe landing | 8.7 g | 0.50 MW/m² | 69 MJ/m² | 83% | 3070 km |
| 1.5°, σ = 120° / 180° (lift down) | **G-load break-up** | 14 g | — | — | — | — |

Lift up reduces the g-load of low-Earth-orbit re-entry from about 8 g to 2.4–2.9 g (lifting re-entry of Soyuz and Shenzhou is about 3–4 g), at the price of flying farther and
longer heating (low peak heat flux, high total heat load). It also widens the re-entry corridor: ballistic breaks up from g-load at 5°, while trimmed re-entry still survives at 7°.
Lift down is the opposite and pushes the capsule into the dense atmosphere. In normal trimmed re-entry the side wall is in the lee of the shield, and the minimum thermal margin of every location is above 0.45.

| Above circular-orbit speed (trimmed re-entry) | Lift up | σ = 90° | Lift down |
| --- | --- | --- | --- |
| 9.0 km/s, 4.5° | Lands, 2.6 g, ablator 67% left | Lands, 9.2 g, 61% left | G-load break-up |
| 10.3 km/s, 5.5° | **Skips out of the atmosphere** (minimum 59 km, apoapsis 3300 km after leaving) | Lands, 7.5 g, 30% left | G-load break-up |
| 11.0 km/s, 5.5° | Skips out (apoapsis 20 000 km) | Skips out (apoapsis 1800 km) | G-load break-up |

For high-speed re-entry a fixed bank angle is not enough: lift up skips out and lift down overloads, so one must first press down and then pull up (the re-entry guidance of Apollo did exactly this).
There is no automatic re-entry guidance in the game; the player can adjust manually with `Q` / `E`; whether manual re-entry at 11 km/s can succeed has not been verified.

**Lift: manually holding the inertial attitude** (`reentry.test.ts`; 7.8 km/s, 2.5°, without trim mode)

| Case | Peak g-load | Touchdown time |
| --- | --- | --- |
| Ballistic (zero angle of attack) | 9.5 g | 945 s |
| Initially tilt the capsule top 20° / 30° toward the sky (lift up) | 5.5 g / 4.7 g | 986 s / 1104 s, impact point farther |
| Initially tilt the capsule top 8° toward the ground (lift down) | The trajectory is steeper, the angle of attack grows, g-load break-up at 38 km altitude | — |

When the inertial attitude is held fixed, the angle of attack drifts as the flight path turns (1° for every 1° of geocentric angle covered), so lifting re-entry without trim mode needs continuous attitude correction.

**Heat-shield jettison**

| Case | Result |
| --- | --- |
| Dropped after the main parachute opens (7700 → 7050 kg) | Landing speed 7.83 → 7.49 m/s |
| Dropped before re-entry | The capsule-floor structure overheats and burns up above 70 km |

**Parachute**

| Case | Result |
| --- | --- |
| Deployed subsonic at 6 km altitude | Drogue → main (at about 3–5 km altitude) → lands at 7.8 m/s; opening shock about 4.4 g |
| No parachute | Hits the ground at a terminal speed of about 120 m/s |
| Supersonic deployment at 30 km altitude | The parachute is torn, same as above |
| Deployed early outside the atmosphere | Both stages open and are burned above 100 km during re-entry |

**Heating during ascent and in orbit** (same thermal model)

| Case | Result |
| --- | --- |
| Frontier 1 normal ascent (turn angle 2.5°) | Capsule-top peak heat flux 45 kW/m², maximum 469 °C (limit 1227 °C) |
| Zenith 3 normal ascent (turn angle 1°) | Fairing-tip peak heat flux 51 kW/m², maximum 397 °C (limit 627 °C) |
| Fairing jettisoned as early as 35 km altitude | The satellite is destroyed by aerodynamic load or heating; jettisoning at 110 km is safe |
| One revolution in a 200 km circular orbit | Heat flux < 100 W/m² (free-molecular flow), all surfaces stay near ambient temperature |

**Structure**

| Case | Result |
| --- | --- |
| Frontier 1 steering hard near the maximum-dynamic-pressure region | At an angle of attack of a dozen degrees or so the lateral aerodynamic load exceeds 3.5 kPa and the rocket body snaps |
| Meteor-S without separating the capsule, the whole rocket falling back into the atmosphere | Dynamic pressure exceeds 120 kPa at 23 km altitude, break-up |

### 22.5 Mission flights (`missions/missionFlights.test.ts`)

The acceptance of stage 5 requires that "the player can complete the full game loop from launch to the end of a mission". All eight missions are flown to a conclusion by test pilots.
The pilots read only the interface telemetry (10 Hz), do only what the keyboard can do, and fly deliberately crudely; mission evaluation and scoring go through the same path as the game runtime.
The table below shows measured values after the switch to real rockets on 2026-11-20.

**Suborbital (Mercury-Redstone, Cape Canaveral)**

| Way of flying | Maximum altitude | Downrange | Maximum g-load | Result |
| --- | --- | --- | --- | --- |
| Vertical throughout | 297 km | 22 km | 15.4 g | Kármán-line mission 100 points (S); splashdown 9.1 m/s |
| Tilt 5° east at 300 m/s | 266 km | 332 km | 14.3 g | Suborbital mission 87 points (A) |
| Tilt 10° east at 300 m/s | 238 km | 455 km | 13.4 g | Suborbital mission 95 points (S) |
| Tilt 15° east at 300 m/s | 209 km | 528 km | 12.4 g | Suborbital mission 97 points (S) |
| Tilt 20° or more east at 300 m/s | 8.6 km | — | — | Angle of attack too large, lateral aerodynamic load exceeded, the rocket body **snaps** |

The real Freedom 7 (MR-3): apogee 187 km, impact 487 km downrange, cut-off speed about 2.3 km/s, re-entry about 11 g, 30 ft/s (about 9.1 m/s) under the main parachute.
The 15° trajectory is about 12% higher and about 8% farther; the vacuum specific impulse of the A-7 is an estimate (235 s), which is the main source of uncertainty.

**Reaching orbit (Soyuz-2.1a, Baikonur)**

| Mission and way of flying | Confirmed orbit | Inclination | Remaining Δv | Score |
| --- | --- | --- | --- | --- |
| First orbit: east, turn angle 2° / 2.5° / 3° | 150 × 257 / 330 / 229 km | 45.9° | 190 / 229 / 218 m/s | 78–84 (B / A) |
| Specified inclination: hold `D`, tap `W` intermittently to aim at 062°, correct in flight (turn angle 2° / 2.5°) | 150 × 354 / 281 km | 51.2° / 51.3° | 89 / 46 m/s | 82 / 84 (A) |
| Specified inclination: lift off due east with `D` only | Does not reach orbit | 46.0° | — | Cannot be corrected, the orbit is not confirmed |

Soyuz puts a 7.2 t spacecraft (including the service module) into orbit with only one or two hundred m/s of Δv left — the published capability to 51.6° is 7,430 kg,
and the model in the game agrees with it. The remaining Δv includes 349 m/s of the service module: a crude pilot often has to use part of the service-module propellant.
In the sources the capability of Soyuz-2.1a to a 98° polar orbit is only 5,830 kg and cannot carry a crewed spacecraft, so the polar-orbit mission uses the Atlas V 401 instead.

**Polar orbit (Atlas V 401, Vandenberg)**

| Way of flying | Confirmed orbit | Inclination | Remaining Δv | Maximum g-load | Result |
| --- | --- | --- | --- | --- | --- |
| Tilt 1.5° south at 100 m/s, throttle down at the end of the core stage to keep g-load at 5 g, correct with `A` in flight | 151 × 416 km | 88.7° | 4068 m/s | 5.2 g | 81 points (A) |
| Same, tilt 1° | 153 × 639 km | 88.3° | — | 5.2 g | Apoapsis above 600 km, not confirmed |
| No heading correction | — | 80.6° | — | 5.2 g | Inclination outside 90° ± 3° |
| No throttling down | — | — | — | 9.2 g | G-load at the end of the core stage exceeds 9 g |
| Tilt 2.5° at 60 m/s (how a high-thrust-to-weight rocket is flown) | — | — | — | — | The trajectory is flattened and dynamic pressure exceeds the limit at about 9 km, **break-up** |

**Return (Soyuz MS)**

| Mission and way of flying | Maximum g-load | Ablator remaining | Landing speed | Score |
| --- | --- | --- | --- | --- |
| Crewed capsule return: trimmed re-entry, shield jettison | 5.3 g | 58% | 6.67 m/s | 99 (S) |
| Crewed capsule return: ballistic, no shield jettison | 8.2 g | 50% | 7.04 m/s | 74 (B) |
| Crewed capsule return: service module not jettisoned | — | — | — | Burns up, mission failed |
| Crewed orbital flight: orbit → de-orbit → trimmed re-entry → shield jettison | 5.3 g | 55% | 6.67 m/s | 93 (S) |

The actual re-entry g-load of Soyuz is about 4–5 g (trimmed) and 8–9 g (ballistic failure mode), the same order of magnitude as the results here.
The capsule's centre-of-mass offset, ablator areal density and parachute area are all estimates, see section 27.

**Synchronous satellite (Atlas V 401, Cape Canaveral)**: the test pilot of `geoFlight.test.ts` flies from the launch pad to the GEO after deployment, with a score ≥ 85.

## 23. Not implemented yet

| Model | Planned stage |
| --- | --- |
| Re-entry guidance (adjusting the bank angle automatically to control impact point and g-load); landing-cushion engines; roll programme | Depending on feedback |
| Shock-layer radiative heating (high-speed re-entry); heat shields for higher speeds | 6 (when GTO/GEO returns need it) |
| J2, lunisolar gravity and long-term station keeping | 7 or longer term |
| Torque-driven attitude dynamics, moment of inertia, RCS, J2 perturbation, ellipsoidal Earth, terrain | 7 |
| Lunisolar gravity, solar radiation pressure, the Moon and planets | Longer term |

Also still not modelled: aerodynamic moments and aerodynamic stability (see sections 6 and 10), heating and break-up of separated bodies, debris after break-up, wind, multi-layer thermal protection,
engine-plume heating. Orbits are affected only by point-mass gravity and atmospheric drag: there is no J2-induced precession of the ascending node or rotation of periapsis, so the orbital plane here is fixed in inertial space.

## 24. A note on the "visual atmosphere model"

`src/rendering/earth/atmosphereModel.ts` contains an atmosphere model used for **rendering** (Rayleigh/Mie scattering, ozone absorption, exponential density),
which determines the sky colour, the glow at the atmosphere edge and the colour of lighting, and is **unrelated** to flight physics. The physics uses the USSA76 of section 5.

The parts of rendering that are "presentation rather than physics": clouds are a shell without thickness that fades at low altitude; the starfield is procedurally generated;
the brightness of night city lights is enhanced; the close-range ground at launch sites is a procedural texture; the shape and brightness of the exhaust plume is an empirical appearance driven by thrust and ambient pressure, not a flow-field computation;
the plume of the spacecraft's manoeuvring engine is drawn from the centre of the bottom (the mounting position is simplified).

The visual effects of re-entry are likewise appearance models, but their inputs are all physical quantities (`rendering/effects/reentryVisuals.ts`):
the intensity and colour of the plasma glow depend only on the reference stagnation heat flux (computed from density and speed; it starts to appear at about 30 kW/m² and intensifies on a logarithmic scale to about 1.5 MW/m²),
so it never appears "just because the altitude is low"; the glowing colour of the heat shield is taken from the surface temperature computed by the thermal model (dull red starts at about 800 K);
the size of the parachute canopy is taken from the current parachute drag area. They are not computations of shock-layer radiation or canopy inflation.

## 25. Advanced orbital missions (stage 6)

### 25.1 Nodes and transfers

A node stores an absolute simulation time and three velocity increments; the current state is first propagated to the node and then the orthogonal-basis transformation is applied:
`P = v/|v|`, `N = (r×v)/|r×v|`, `R = P×N`; `Δv = ΔvP·P + ΔvR·R + ΔvN·N`.
The "radial" here agrees with the existing navball and is the direction in the orbital plane perpendicular to the velocity; on an eccentric orbit it is not strictly equal to the geocentric radial.
The preview takes `v_after = v_node + Δv` and does not change the real state. A real burn still integrates thrust step by step, and the remaining increment is reduced by `v_exhaust·ln(m_before/m_after)·nose`; the effective exhaust velocity takes the actual thrust/flow at the end of that numerical segment, equal to Isp·g₀ in vacuum.

For circular-orbit radii r₁, r₂ the transfer semi-major axis is `aₜ=(r₁+r₂)/2`; the vis-viva equation `v²=μ(2/r−1/a)` gives the two burns,
and the half-revolution coasting time is `π√(aₜ³/μ)`. When circularisation and inclination change are combined, `|Δv|=√(v₁²+v₂²−2v₁v₂cosΔi)`, and they cannot simply be added.
The quick drafts choose the equatorial node so that circularisation at the far end and inclination removal can be combined. At present it is a single-node system, with no multi-node optimisation or automatic execution.

The estimated full-thrust duration is `m₀[1−exp(−|Δv|/(Isp·g₀))]/ṁ`. It ignores the turning of the orbit during a finite burn; a long GTO burn may under-raise the apoapsis,
so the player must check the actual readings and burn more prograde. The preview must not be taken as an exact prediction of a finite burn.

### 25.2 Analytic coasting

The universal-variable Kepler solution is reused, with batches ≤ 60 s. It is allowed only when the vehicle is currently in vacuum above 1000 km, unpowered, with no manual control, attitude stabilised, no separated bodies and no deployed parachute.
For a GTO whose periapsis is below the top of the atmosphere, the true anomaly of the descending crossing of the top of the atmosphere is solved, and the remaining time is obtained from the difference of mean anomalies; even if a full revolution of fast-forward is requested the atmosphere cannot be skipped.
The node-preparation boundary is `max(120 s, estimated burn duration/2 + 60 s)` before the node; after arriving the rate drops to 5× and waits for the player to act.
Open orbits are not analytically fast-forwarded for now. When separated bodies exist, numerical integration conservatively continues, so no landing event of a separated body is missed.
At high warp an already stabilised attitude follows the final reference direction by the shortest rotation, a fast-coasting approximation of the existing kinematic attitude, with no torque or RCS propellant consumption.
The thermal state still advances with the thermal model. The maximum altitude is credited analytically when an apoapsis is crossed; extremes such as speed are sampled at batch end points, and a 0.02 s extreme resolution is not claimed.

### 25.3 Ground track and geostationary checks

For each future time the ECI state is propagated, then transformed to ECEF with the Earth rotation angle at that time to give latitude and longitude. The plane map breaks the line across ±180°;
the sphere view marks these future latitudes and longitudes on the Earth in its current rotation. The next revolution is sampled in 180 segments, and J2, lunisolar gravity and long-term drift are not considered.

The synchronous radius `r_sync=(μ/ω²)^(1/3)` and synchronous period `T_sid=2π/ω` use the project's existing Earth constants and give an altitude of about 35793 km.
The value differs from the commonly quoted 35786 km because this project uses a mean spherical radius of 6371 km, and the equatorial radius must not be swapped in silently.
GSO requires an elliptical-orbit period error ≤ 120 s; GEO additionally requires e ≤ 0.002, i ≤ 0.2°, and unwraps the longitude point by point over one sidereal day, requiring that maximum minus minimum ≤ 1°.
These are the game's acceptance tolerances, not natural constants or real station-keeping licences. A synchronous orbit that is retrograde, eccentric or inclined cannot pass as GEO on the period alone.
Deployment reuses the mass, centre-of-mass and linear-momentum handling of upper-stage separation; the payload has no propulsion, and the state after the deployment impulse is confirmed separately.

Fine ignition offers two manual pulses of 0.1 s and 0.02 s. Only one full-thrust command is sent, and Simulation cuts off automatically after an integer number of physics steps; it consumes real propellant and applies no instantaneous velocity. The pulse time does not advance while paused. Manual throttle and staging can cancel a pulse. The existing engine model without start-up transient is still used, and it is not claimed that real engines can start so quickly.

## 26. Module design and telemetry review (stage 7 group 1)

A blueprint references existing complete propulsion stages and payloads; the dry mass of every module already includes the engine, tank and interstage structure. Recombination does not change thrust, specific impulse, dimensions or material parameters. Structural limits take the minimum over the source modules, which is a conservative game approximation, not a stress analysis of the connectors. The interface diameters of adjacent modules must agree, or the two must already stack that way in the prototype rockets (real interstages); parallel boosters can be attached only below the original core stage. The payload keeps its original mounting interface; no zero-mass adapter is conjured out of nothing.

Lift-off mass is the sum of all wet masses; the lift-off thrust-to-weight ratio is the total sea-level thrust divided by the product of lift-off mass and standard gravity. The ideal staged velocity budget reuses Δv=g₀Isp ln(m₀/m₁) with the mass jettisoned at staging taken into account; actual gravity/aerodynamic losses are not deducted. Module parameters come from the real rockets of section 27 (including the quantities there marked as estimates).

The telemetry archive contains only finite samples and events. Review interpolates linearly between neighbouring points, with the boundaries clamped; it does not re-solve the equations of motion, does not restore the internal state of thermal zones, and cannot be used to restore Simulation. Neither module recombination nor review changed the physics and scoring baseline of the original eight missions.

## 27. Parameters of the real rockets (2026-11-20)

The game catalogue now uses three real rockets. The data are taken from the English Wikipedia articles consulted on 2026-11-20 (and the user manuals they cite) and are written in the comments of `src/data/vehicles.ts`;
quantities that could not be found are explicitly marked "estimate".

| Rocket | Source values | Derived values | Estimated values |
| --- | --- | --- | --- |
| Mercury-Redstone | A-7 sea-level thrust 78,000 lbf, specific impulse 215 s, burn 143.5 s; lift-off mass 66,000 lb; diameter 5.83 ft; Mercury capsule launch mass 4,040 lb, landing mass 2,316 lb; descent speed under the drogue and main parachute of MR-3 | Propellant = sea-level mass flow × burn time (23.6 t); the parachute drag area back-computed from the measured descent speed | A-7 vacuum specific impulse 235 s; rocket-body length, capsule diameter and height, heat shield, centre of mass, structural limits; main-parachute deployment dynamic pressure 4.5 kPa |
| Soyuz-2.1a | Fully loaded mass of each stage, LOX and kerosene masses, lengths, diameters, burn times (Arianespace user manual); sea-level and vacuum thrust and specific impulse of RD-107A / RD-108A; vacuum thrust and specific impulse of RD-0110; Soyuz MS module masses and dimensions, usable service-module propellant 800 kg; KTDU-80 thrust 2.95 kN, specific impulse 302 s | Dry mass = fully loaded − LOX − kerosene; nozzle exit area = (F_vac − F_SL)/p₀ | Nozzle areas of RD-0110 and KTDU-80; capsule centre-of-mass offset 5.6 cm (trim about 17°, lift-to-drag ratio about 0.27), thermal-protection layer, parachute area; structural limits |
| Atlas V 401 | Common core dry mass 21,054 kg, propellant 284,089 kg, dimensions; RD-180 thrust, specific impulse, throttle 47–100%; Centaur III propellant 20,830 kg, dry mass 2,247 kg, dimensions; RL10C-1 thrust 101.8 kN, specific impulse 449.7 s; fairing diameter 4.2 m | Nozzle exit area | Fairing mass 2,100 kg; fictional satellite 1.8 t (set from the capability of delivering directly to GEO) |

Engines for which the sources give no throttle range are treated as non-throttleable: the minimum throttle of the A-7, RD-107A, RD-108A, RD-0110, KTDU-80 and RL10C-1 is 100%,
and only the RD-180 can throttle down to 47%.

Checks against the sources (`parallelStaging.test.ts`, `analysis.test.ts`):
- Soyuz-2.1a lift-off mass 312.4 t (source 312 t); boosters burn 120 s at full thrust (source 118 s), core stage 285 s (source 286 s);
  lift-off thrust-to-weight ratio about 1.35. The third stage burns 272 s at full thrust, about 9% longer than the source's 250 s (the source's propellant quantity may include a part that does not burn in the main engine).
- Atlas V 401 lift-off thrust-to-weight ratio about 1.18; the core stage burns 227 s at full thrust (source 253 s; in real flight the RD-180 throttles for a period).

Simplifications in the game:
- The service module and orbital module of Soyuz MS are combined into the "fourth stage" of the spacecraft, and the descent capsule is the payload. In the real spacecraft the orbital module is above the descent capsule; here it is placed with the service module, which affects only shape and centre of mass.
- The nose fairing and escape tower covering the Soyuz spacecraft at launch, and the escape tower and retro-rocket pack of the Mercury capsule, are not modelled separately
  (the difference of about 780 kg between the Mercury capsule's launch mass and landing mass is counted in the rocket body, and the escape tower is jettisoned 2 s after cut-off, almost simultaneously with separation from the rocket body).
- The soft-landing engines of the Soyuz capsule, fired 1 m above the ground, are not modelled; the Mercury capsule's landing bag is approximated by a high splashdown-speed limit (12 m/s).
- In the rocket design workshop, when two adjacent modules have different diameters, only combinations that already stack that way in the prototype rockets are allowed (real interstages); parallel boosters can be attached only below the original core stage.
