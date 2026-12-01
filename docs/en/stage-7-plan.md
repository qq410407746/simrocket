# Stage 7 Implementation Plan

[简体中文](../阶段七实施计划.md)

2026-11-17: the user confirmed entering stage 7 and chose "rocket design and saves" first. Baseline 59560d5; type-check, ESLint, 785 unit tests in 43 files and the production build pass.

## Group 1: rocket design and saves

1. Pure-data blueprints: 1–4 stages in series and one payload, reusing complete modules of the existing catalogue; a blueprint stores only module identifiers and accepts no custom physics parameters. It can be replaced, added to, removed from, reordered, named and saved. It uses the design parameters of the existing fictional equipment and cannot be called measured hardware data. The designer adds no engine swapping or scaling without a basis in mass.
2. When a blueprint is compiled, the version, name, identifiers and number of stages are validated; unique stage identifiers and independent definitions are generated. Thermal properties, geometry, engines and mass of each module are kept, and the structural limits of the combination take the most conservative value among the sources. A size mismatch is reported as "no adapter structure model yet", and saving and flight are blocked; the native wide-shoulder configuration of a payload fairing is allowed.
3. Performance reuses the physics layer: masses are summed; sea-level thrust-to-weight ratio F/(mg₀); per-stage Δv=g₀Isp ln(m₀/m₁), with the jettisoned mass subtracted at staging. Ideal Δv is not a guarantee of reaching orbit; an insufficient thrust-to-weight ratio gives a warning and never raises thrust on its own.
4. Free flight can choose a saved blueprint; the Worker and the renderer share the same definition; missions still use the fixed original vehicles and launch sites. Blueprints use versioned, validated local storage, can be imported and exported as backup, have limited capacity, and failures must be reported clearly.
5. Telemetry samples and events are saved to IndexedDB together with the flight log, up to 50 flights; after opening a historical record you can drag the time axis to review sampled readings and curves. Old logs without curves say so clearly. This is telemetry review, not 3D state replay, and it cannot resume the physics integration to keep flying.
6. Documents, browser acceptance, screenshots and a Chinese stage progress report; commit and synchronise feature/001.

## Acceptance

- Unit tests: illegal blueprints / corrupted saves / missing modules / duplicate stage identifiers / incompatible sizes; recombining modules does not change the built-in rockets; performance and staging masses agree; the real Simulation can lift off with a custom rocket.
- Persistence validation: unknown version, non-finite samples, reversed time, capacity boundary; review boundaries and interpolation; storage failure gives feedback and never produces a false success.
- Browser: design → save → refresh → select → lift off; blueprint import and export; end flight → refresh → log review; regression of the old mission menu and language switching.
- Before every commit: type-check, ESLint, all unit tests, production build; browser tests run serially with trace off, screenshots with SwiftShader and deviceScaleFactor=2.

## Later groups (this group does not pretend to complete them)

Automatic ascent / automatic execution of manoeuvres / re-entry guidance; mid-flight physics saves and 3D replay; richer modules with a basis in real parameters; expert attitude and J2; visual and real-device performance polish. Real-GPU and Safari acceptance need the corresponding devices.

Automatic roll, freely changing rocket/launch site inside a mission, and tightening the Δv of the old rockets keep the earlier decisions. Stage 7 as a whole stays marked "in progress" until all explicitly defined scope is complete, and every runnable increment is reported honestly.
