# Stage 7 Group 1: Rocket Design and Saves

[简体中文](../阶段七第一组报告.md)

Date: 2026-11-17. Branch: `feature/001`. The user confirmed entering stage 7 and chose rocket design and saves first. This report covers the group-1 increment; stage 7 as a whole is still in progress.

## What was done

- A new rocket design workshop: copy a template from one of the three built-in rockets, choose complete propulsion stages, add, remove and reorder them, configure the payload, name, save and duplicate blueprints. 1–4 stages are supported; incompatible interfaces are rejected; no zero-mass adapters are conjured out of nothing.
- Total mass, height, sea-level thrust-to-weight ratio, per-stage burn time and vacuum ideal Δv are shown in real time. The engines, masses, thermal and structural parameters of the original modules are reused; a low thrust-to-weight ratio gives a warning and never raises thrust automatically.
- Up to 20 blueprints are saved and can be used for free flight after a refresh; JSON backup import/export is supported. Unknown versions, bad data, different contents under the same identifier and exceeding capacity are all explicitly rejected. A storage failure does not modify the saved in-memory state.
- The same definition compiled from a custom blueprint is used by the Worker, the 3D model, the HUD and the flight hints. Mission mode still uses the fixed original vehicle and launch site; the scoring of the original eight missions was not changed.
- Flight curves and events are saved in IndexedDB, corresponding to the most recent 50 log entries. Opening a historical log lets you drag the time axis, play back at 1×/10×/100×, or export the telemetry JSON. Old logs without curves explain so; corrupted archives never reach the readout interface. Clearing the records also clears the curves.

## Acceptance

- Type-check, ESLint, 824 unit tests in 47 files and the production build pass.
- Unit tests verify equivalent performance of a copied template, isolation of built-in definitions, mass and staging after recombination, unique identifiers for repeated modules, bad blueprints and backups, fixed mission vehicles, storage failure, telemetry boundaries and interpolation. A custom rocket consumes propellant and lifts off in the real Simulation.
- All 11 related browser tests passed in the first round (3.8 minutes): the full flow with a new blueprint, error paths, the original mission system, four language regressions and paused manoeuvre planning. An intermediate re-test found and fixed a session race; in the final run the same 11 all passed (3.9 minutes), including checks for log uniqueness, a non-zero time range and non-overlapping settings bar.
- In the browser the blueprint "Morning Light Test 1" was saved, refreshed, selected and flown using buttons, with a lift-off mass of 14900 kg and the actual mass dropping during flight; the engine was cut off early on purpose, and after the flight ended and the page was refreshed the curves could still be reviewed. This test verifies the save loop; it is not a successful orbit or return mission.
- Screenshots use SwiftShader and deviceScaleFactor=2. There is no GPU performance benchmark; this group did not repeat the 17.9-minute full GEO flight of stage 6 and did not count historical results as passing this round.

[Rocket design screenshot](../screenshots/阶段七火箭设计.png) · [Telemetry review screenshot](../screenshots/阶段七遥测回看.png)

## Problems found and fixed

- The browser re-test reproduced the race in which a late message from an old Worker leaked into a new flight: after a restart an extra single-point-curve log entry was created. Each new flight now releases the old client first, a session-isolation unit test was added, and the browser requires exactly one log entry and a non-zero review time range.
- Three lookup points of the old HUD knew only the built-in vehicles and showed a custom rocket as the default rocket; they now all use the blueprint-resolution entry point.
- The complete physics definition cannot be deep-copied through JSON: the infinite lateral-load threshold of the old capsule would be lost. A blueprint stores identifiers only, and compilation structured-clones the modules and keeps the original physics parameters.
- The long content of the expanded telemetry was squeezed by the menu's flexible layout, so the settings bar covered the readouts. Content and settings bar now keep their natural height, the outer area scrolls, and an overlap assertion was added.
- The old language test required the whole page to contain no Chinese characters, which conflicted with the requirement that new features be in Chinese. The new Chinese areas are explicitly excluded, and the English of old missions, instruments and log metadata is still checked; no old language assertion was deleted.
- Archive writing, reading and clearing are now serialised so a queued older write cannot reappear after a clear has finished.

## Not completed or not verified

- The designer combines existing complete modules; it does not freely draw tanks or swap engines independently; only the same interface diameter is supported, with no adapter structures, more hardware parameters or tech tree yet.
- Telemetry review is not a 3D flight replay and cannot continue the physics integration. Mid-flight physics saves and 3D replay are still not implemented; samples are read off by linear interpolation, and exact peaks follow the physics statistics.
- Blueprints can be imported to restore; telemetry JSON can only be exported for analysis, with no curve import and no cloud sync. Settings and mission progress are still LocalStorage, and telemetry is IndexedDB.
- Clearing browser data loses the local save; storage permission and quota are decided by the browser. Blueprint quota failure has been fault-injected; IndexedDB cross-tab upgrade and quota failure have not been specially injected.
- Human play-testing, a real GPU, Safari and touch devices have not been verified. Autopilot, expert attitude/J2, more visual effects and complete settings are still not done.

## Items needing the user's confirmation

There are no new answers on the earlier items — automatic roll, changing rocket/launch site inside a mission, tightening the Δv of old rockets — so this group keeps the status quo. The module granularity, interface constraints and review controls of the designer await real play-test feedback; these do not block the authorised stage-7 development.

## Next plan

Continue according to the stage-7 roadmap with a complete save protocol and control aids, then expert physics, more modules and visual polish. Resuming mid-flight must verify the continuity of internal thermal state, event boundaries, and the restoration of manoeuvres and separated bodies; the existing telemetry archive must not be renamed to pass as a complete save. Stage 7 will not be marked complete or lead into later stages before all of it is done.
