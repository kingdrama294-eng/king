# PHONIX — Design & Architecture Document

> **Read `SCRIPT_CANON.md` before every change.**

> **Living Document Rule**: Before adding or modifying any feature, read `SCRIPT_CANON.md` and `DESIGN.md` first to ensure changes integrate cleanly without breaking existing systems. After every feature addition or change, update `DESIGN.md` so it stays accurate to the codebase.

> **Canon Decisions (Summary — Full Details in `SCRIPT_CANON.md`)**:
> - **Platform**: PC (keyboard and mouse).
> - **Naming**: Currency formerly called `"Embers"` / `"Cinder"` is **`KINDLING`** *(internal `localStorage` JSON key remains `embers` for save compatibility)*. 30s post-Rebirth weakened state is **`BURNOUT`**. Heavy charged punch is **`BLAZE FIST`**. **`Cinder`** is only the stray dog; **`The Cinders`** is only the district; **`EMBER`** is only the Ember gauge, Ember Link power, and Ember finisher.
> - **Mr. Voss**: Male (`he`/`him`), always called **`"Mr. Voss"`** or **`"Voss"`**, with **no first name**.
> - **Implemented Reworks (live in codebase)**:
>   - **Single Balance Config**: `src/game/config/BalanceConfig.ts` holds every Ember, Rebirth, Burnout, Ignite, Loadout, Call-In, and Spare/Absorb power number.
>   - **Ember Gauge, Auto-Rebirth, Burnout & Ashed**: `src/game/combat/EmberRebirthSystem.ts` — 3-segment ring (+1 dark-red segment per absorbed hero), event-driven (`damage_dealt`, `combo_hit`, `parry`, `civilian_saved`; zero idle fill), auto-Rebirth at 0 HP (`50%` HP, once per encounter; `20s` clear timer in open world), Burnout (`-25%` max HP, body cracks, ends when BOTH `30s` elapsed AND `1` segment refilled), open-world **Ashed** (reform at THE NEST, drop unspent Kindling at fall site, ticker `"BREAKING: SUBJECT 07 DESTROYED?"`).
>   - **Ignite (`Hold G`) & Flare Time**: Costs `50%` current HP (never kills), empties gauge, triggers Burnout and `4s` Flare Time (`20%` world time scale). Learned from Hale in the Nest right after Mission 2 (training drone + passphrase + faded phoenix wall mural). `rebirthUnbound` flag supported.
>   - **4-Slot Loadout (`1`–`4`), Genome Map & Quick Wheel**: 5 hero powers compete for 4 saved slots (`StorySave.equippedLoadout`, auto-migrated `powerMigrationVersion: 2`). Edited at the **Genome Map** double-helix station in Hale's lab or mid-fight via **Hold `Tab`** (`10%` world time scale).
>   - **Fusions & Ally Call-Ins**: `src/game/abilities/FusionRegistry.ts` (`1.0s` two-key window; `"Sonic Boom"` inactive, dev-only `"DEV: Solar Blink"` toggleable). **Hold `Left Alt` + `1`–`4`** calls in spared heroes (Drake, Emily, Kai) on long cooldown rings.
>   - **Rebuilt Spare vs Absorb Powers**: Drake (`Phoenix Cry` / `Klaxon Inferno`), Emily (`Flashpoint` / `Blink Pyre`), Kai (`Ember Link` / `Puppet Fire`), plus placeholder Brian/Mark definitions (`Afterburn`/`Stopped Clock`, `Titanfall`/`Meteor`).
>   - **THE NEST & Mission 1–2 Canon Refit**:
>     - **THE NEST**: Renamed `"Hale's Hideout"` → **`THE NEST`** across all player-facing UI, map markers, minimap, Mission Board, dialogue, Ashed toast, and flight lock text (`src/game/mission/CityMissionMarkers.ts`, `HideoutOverlayModal.tsx`, `WorldMapModal.tsx`, `GameHUD.tsx`, `DevMenuModal.tsx`, `PhonixEngine.ts`).
>     - **Three-Tone Dialogue Choices (`DialogueChoiceOverlay.tsx`)**: Pauses gameplay with color-coded `SPARK` (gold), `ASH` (grey-blue), and `FLAME` (red-orange) options selectable by click or keys `1`/`2`/`3` (never leaking into hero powers while open). Saved silently as `toneCounts` (shown/editable only in Dev Menu). Active on Mission 1 Hale naming choice, Mission 1 Atrium Brian frozen-time choice, and Mission 2 Mark `"Six years..."` choice.
>     - **Mission 1 Gradual Tutorial (`Mission1PartAController.ts`, `Mission1PartBController.ts`)**: Unlocks Starting Kit moves progressively via `moveUnlocks` (steps 1→10 + optional Atrium flight tricks: wing roll, hover-brake, ledge grab, dive) with non-blocking one-time prompts gated by `showTutorialPrompts` (Pause Menu → Settings, default ON) and `seenTutorials`. Includes first Guard Burn perfect parry slow-mo demo. Flight, Rebirth, and Ember remain locked in Labs; `Mr. Voss` remains male.
>     - **Mission 2 Vanguard Rules (`Mission2PartAController.ts`)**: Unwinnable fight (HP floor ≥ 75%), Rebirth & Ember locked until Part B, perfect Guard Burn parry staggers Mark `0.5s` without opening him up, Mark's grab is unparryable, Blaze Fist/Quake deal reduced `0.18s` stagger.
>     - **Open World Structure (`BossOrderSystem.ts`, `Act2CityLandmarks.ts`, `MarkSightingSystem.ts`)**: Missions 3–6 unlock together immediately after Mission 2 (no Dead Air prerequisite). Canon hero-colored district names & entry banners: `ARENA QUARTER` (`#a855f7`, Drake), `HARBOR RAIL YARDS` (`#14b8a6`, Emily), `LOWELL DISTRICT` (`#8b5cf6`, Kai), `MERIDIAN SKYWAY` (`#facc15`, Brian). Boss Order System saves defeat order + outcome (`spared`/`absorbed`) with scaling (`BALANCE.bossOrder`) and `foreshadowLevel` (1–4). 4 Vault Key Fragments (`0/4` on Mission Board) trigger `"COMING SOON"` **Confession** on next entry into THE NEST and spawn glowing `"THE VAULT"` marker at KILLA Tower base (`0, -18`). Rare pooled distant Mark sightings occur after Mission 2 (never during missions; tracked in `markSightingsCount`).
>   - **Mission 6, Part B: `"ZERO SECOND"` — Boss Fight: `TEMPO` (`Mission6PartBController.ts`, `Mission6PartBContent.ts`)**:
>     - Continues directly from Part A on the permanent **Skyway Bridge** (`MeridianSkywayBuilder.curve`), replacing `"TO BE CONTINUED"`. Uses `BossOrderSystem` reaction line + difficulty scaling; **Daybreak disabled** during fight; zero new real-time lights and zero CSS `backdrop-blur`.
>     - **Phase 1 (`Too Fast`)**: Brian is invisible (yellow streak + 12 pooled after-images), `0.3s` telegraph, undamageable; dodges/parries fill Ember quickly; Hale failsafe at `45s` pushes gauge and prompts `"HOLD G: IGNITE"` near crosshair only in Phase 1 when full.
>     - **The Sync (scripted Ignite)**: Half current HP cost (min 1 HP), empties gauge, **deferred Burnout** (starts on mission end), **Flare Time lasts entire duel** until end/defeat. Frozen world (instanced suspended cars, debris, sparks, heartbeat audio).
>     - **Phase 2 (`Frozen Duel`, 100%→50%)**: Frozen traffic, kicked fireballs, hanging Flame Dash trails, Sungaze light lines, **Pinpoint** cuts 8 suspension cables (`m6b_cable_*`), **Sunbeam** stuns briefly, deck drops every `20s`. Counter phase from `BOSS_COUNTER_TABLE` at ~50% HP (skipped if first boss).
>     - **Phase 3 (`The Collapse`, 50%→0%)**: Floating concrete chunks, leaning towers, shorter after-images, flickering yellow glow.
>     - **Choice Moment (`The Bridge`)**: `witnessType: 'unseen'` (no `LIVE` badge), `2.0s` hold `E` (Spare: `8s` ring-timer sprint carrying Brian to solid ground; failure restarts sprint only) or `Q` (Absorb: statue of light grinning, `"Tell 'em I was fast."`, dark red sparks). Both crash the bridge into the bay.
>     - **Powers, Fusion & Call-In**: **Afterburn** (spared: `3s` sprint boost + damaging fire trail + `40%` world time slow), **Stopped Clock** (absorbed: `5s` full time stop, stored melee burst orbs detonate on resume at `1.4×`, `+15%` passive speed, extra Ember segment), **Sonic Boom** fusion (`zero_freeze` → `phoenix_cry` within `1s`, active in `FusionRegistry.ts`, one-time tutorial toast), **Brian Call-In** (`"Don't blink."`, line rush + damage + slow).
>     - **Mission Complete, Bridge Status & Nest**: Summary (`"MISSION 6: ZERO SECOND - COMPLETE"` — time, parries, choice), awards `brian_manifest` vault fragment + `kf-brian-manifest` Files Terminal entry (`"Vessel compatibility: confirmed."`), returns to end of Skyway (`SKYWAY_BRIDGE_T_END`), updates billboards & news ticker (`CLOSED FOR REPAIRS` → `REOPENS`), records Brian in `bossOrder`, starts deferred Burnout, triggers Confession on next Nest entry if 4/4 fragments. In **THE NEST**, spared Brian runs track laps with 6 pooled after-images (`E` / `talk_brian`: 3 base lines + Drake bonus); absorbed Brian triggers Hale's absorbed lines; Hale appends manifest line once completed.
>     - **Save Fields Added**: `mission6Stats`, `skywayBridgeStatus` (`'open' | 'closed' | 'reopened'`), and checkpoints `mission6_part_b_boss`, `mission6_part_b_sync`, `mission6_part_b_phase3`, `mission6_part_b_choice`.
>     - **Save Migration (`powerMigrationVersion: 3`)**: Added `toneCounts`, `bossOrder`, `vaultFragments`, `confessionShown`, `markSightingsCount`, `seenTutorials`, `showTutorialPrompts`.
> - **Still Pending Future Missions**: Mission 8D / 10 / 11 / Dawn Epilogue story missions.

---

## 1. High-Level Overview

**PHONIX** is a 3D third-person superhero action and living-city sandbox built with **React**, **TypeScript**, **Tailwind CSS**, and **Three.js** (Vite SPA).  
The game alternates between handcrafted story missions inside **KILLA Tower**, **THE NEST**, and the open-world **Meridian City** (2030) featuring enterable interiors, dynamic weather & blackout nights, autonomous NPC drivers, MCPD police & crime AI, MCFD fire/rescue stations, an international skyport, transit networks, shops, and open-world progression.

**Core Engine Entry**: `src/game/PhonixEngine.ts` owns the Three.js `WebGLRenderer`, `Scene`, game loop (`requestAnimationFrame`), mode switching (`GameMode`), input routing, subsystem orchestration, telemetry snapshots pushed to React (`src/App.tsx`), and resource disposal.

---

## 2. Game Systems & How They Work in Code

### 2.1 Player Movement & Controls
- **Code**: `src/game/player/PlayerController.ts`, `src/game/player/PlayerCharacter.ts`, `src/game/camera/ThirdPersonCamera.ts`, `src/game/PhonixEngine.ts`
- **Movement constants** (`PlayerController.ts`):
  - Walk speed: `4.8 m/s`
  - Sprint speed: `9.4 m/s`
  - Handles ground movement, crouching (`KeyC`), jumping (`Space`), riding transit/player vehicles (`startRide` / `disembarkRide`), health management (`setMaxHealth`, `heal`), and collision resolution against `CollisionWorld`.
- **Camera** (`ThirdPersonCamera.ts`):
  - Orbit camera with pointer-lock mouse look (and touch drag look on mobile), sprint/fast-flight FOV/distance feel, camera raycast collision clamping, shake impulses, indoor distance tightening (`isIndoors` when inside houses or city shops), ride camera overrides, and cutscene camera overrides.
- **Customization & Emotes**:
  - `PlayerCharacter.ts` + `src/components/CharacterCustomizeModal.tsx` (`KeyK` in open world / hideout).
  - Appearance persists in `localStorage` under `phonix_player_customization_v1` (`src/game/QualitySettings.ts`).
  - Emotes: `wave` (`5`), `dance` (`6`), `victory` (`7`), `taunt` (`8`), cycle (`B`).

### 2.2 Flight & Superpowers (Ability Manager)
- **Code**: `src/game/abilities/AbilityManager.ts`, `FlightAbility.ts`, `TelekinesisAbility.ts`, `LightningAbility.ts`, `FireAbility.ts`, `AbilityTypes.ts`
- **Energy Pool** (`AbilityManager.ts`):
  - `MAX_ENERGY = 100`
  - `ENERGY_REGEN_PER_SEC = 14.5` (scaled by `energyRegenMultiplier` from shop Energy Surge buffs)
  - `ENERGY_REGEN_DELAY = 0.75s`
  - Supports Permanent Energy (`∞`) toggle from the HUD/settings.
- **Flight** (`FlightAbility.ts` / `PlayerController.ts`):
  - `FLIGHT_CRUISE_SPEED = 11.5 m/s`, `FLIGHT_FAST_SPEED = 23.0 m/s`, `FLIGHT_VERTICAL_SPEED = 9.0 m/s`, `FLIGHT_ACCEL = 9.5`, `FLIGHT_DECEL = 5.2`, `FLIGHT_MAX_ALTITUDE = 425.0 m`.
  - Double-tap `Space` (within `290 ms`) toggles flight in `open_world` and `mission2_part_b` when unlocked; `KeyF` exits flight when airborne; `Shift` boosts; `KeyX` triggers **Flash Travel**; `[` / `]` adjusts flight speed scale (`±0.15`).
  - Locked inside tight interior mission zones (`mission1_part_a`, `hales_hideout`).
  - Scaled by `flight_speed` and `boost_duration` suit upgrades.
- **Telekinesis** (`TelekinesisAbility.ts`):
  - `KeyE` lifts/drops dynamic props; Left Click throws held object; `KeyT` triggers **Force Pulse**.
  - Scaled by `tk_mastery` (`rangeMult`, `throwMult`).
- **Lightning** (`LightningAbility.ts`):
  - Slot `3`. Fires electric arcs and streaming lightning with chain jumps across targets.
  - Scaled by `arc_overload` (`chainHopBonus`, `chainRadiusMult`, `damageMult`).
- **Fire** (`FireAbility.ts`):
  - Slot `4`. Fires fireball projectiles / stream and `KeyT` **Flame Nova / Burst**. Ignites flammable props via `FireSystem`.
  - Scaled by `pyro_surge` (`radiusMult`, `damageMult`).

### 2.3 Combat & Non-Lethal Takedowns
- **Code**: `src/game/combat/CombatSystem.ts`, `src/game/enemies/EncounterManager.ts`, `src/game/enemies/EnemyEntity.ts`, `src/game/enemies/KillaSecurityDrones.ts`
- **Core mechanics**:
  - Melee strikes (`KeyQ` / `KeyV`), Kinetic Guard (`KeyG`), hit pause / screen-edge damage flash, camera shake, target lock telemetry.
  - Base health regeneration: `6.5 HP/s` after `4.5s` delay without damage (`CombatSystem.ts`).
  - Damage multiplier combines `basePunchDamageMult` (from `punch_damage` upgrade) × `cityShopSystem.getKineticDamageMultiplier()` (`1.25×` when Kinetic Boost buff is active).
  - `onMeleeStrikeAt(pos, radius, damage)` forwards melee hitboxes to `CityShopSystem.applyDamageAt` for Shop Hold-Up suspects and `OpenWorldActivities.handlePlayerPowerOrStrikeImpact` for street events.
  - In **Mission 1 Part A**, holding `E` (`1s`) behind guards executes a non-lethal takedown as instructed by Dr. Hale.
  - Defeating open-world encounter enemies awards `+$2,500` cash (`Combat Bounty`).

### 2.4 Rebirth System
- **Code**: `src/game/mission/Mission2PartBController.ts`, `src/game/combat/CombatSystem.ts`, `src/game/mission/StorySave.ts`, `src/game/PhonixEngine.ts`
- **How it works**:
  - Locked until the climactic ending of **Mission 2 · Part B** at Founders Plaza (`rebirth_black` → `rebirth_embers` → `rebirth_crater_ash` → `rebirth_fire_pillar` → `rebirth_mark_reveal` → `rebirth_crowd_pullback`).
  - Calls `onRebirthUnlocked()`, setting `rebirthUnlocked: true` permanently in `StorySaveData`.
  - When unlocked, hitting `0 HP` triggers Phoenix Rebirth once per encounter (with visual notice banner and fire restoration).
  - `rebirth_mastery` suit upgrade scales `rebirthRecoveryMult` (`0.82 / 0.68 / 0.52`) and defines `rebirthBonusShield` (`35 / 60 / 95`) in `StorySave.ts`.

### 2.5 Dialogue & Voiceover Hooks
- **Code**: `src/game/mission/DialogueTypes.ts`, `src/game/mission/DialogueData.ts`, `src/components/DialogueOverlay.tsx`
- **Modes**:
  - `cutscene`: bottom/cinematic overlay with speaker portrait frame, camera shot IDs (`cameraShotId`), and scripted beat triggers (`eventId`). Advance via `Enter` or click.
  - `comms`: compact top-left holographic caller card with optional auto-advance (`commsDurationSec`).
- Typewriter reveal runs at `48 chars/sec`; clicking mid-line completes it immediately.
- Every line includes optional `audioId` and `voiceClipUrl` plus `DialogueAudioAdapter` bridge for plugging in voice tracks cleanly.

### 2.6 Objectives & Breaking News
- **Code**: `src/components/ObjectiveHUD.tsx`, `src/components/NewsBroadcastOverlay.tsx`, mission controllers (`Mission1PartAController.ts`, `Mission1PartBController.ts`, `Mission2PartAController.ts`, `Mission2PartBController.ts`)
- Active mission controllers emit `objective` summaries (`title`, `detail`, progress) into `PlayerTelemetry.mission.objective`, rendered by `ObjectiveHUD` in mission modes.
- Breaking News broadcast overlays (`NewsBroadcastOverlay.tsx`) show stylized headlines and ticker text during major story beats.

### 2.7 Checkpoints & Saving (`localStorage`)
- **Code**: `src/game/mission/StorySave.ts`, `src/game/mission/MissionProgress.ts`, `src/game/world/HomeSystem.ts`, `src/game/world/CityShopSystem.ts`, `src/game/QualitySettings.ts`, `src/game/input/MobileInputSettings.ts`
- **All 15 valid `StoryCheckpointId` values** (`phonix_story_save_v1`):
  1. `mission1_part_a_cutscene`
  2. `mission1_part_a_labs`
  3. `mission1_part_a_security`
  4. `mission1_part_b_atrium`
  5. `mission1_part_b_climb`
  6. `mission1_complete`
  7. `mission2_part_a_entry`
  8. `mission2_part_a_boss`
  9. `mission2_part_a_complete`
  10. `mission2_part_b_freefall`
  11. `mission2_part_b_emily1`
  12. `mission2_part_b_emily2`
  13. `mission2_part_b_emily3`
  14. `mission2_part_b_founders`
  15. `open_world`
  16. `mission3_part_a_intro`, `mission3_part_a_t1`–`mission3_part_a_t4`
  17. `mission3_part_b_boss`
  18. `mission3_part_b_defeat`
  19. `mission4_part_a_intro`, `mission4_part_a_car3`, `mission4_part_a_car6`, `mission4_part_a_vault`
  20. `mission4_part_b_boss`
  21. `mission4_part_b_defeat`
- **`localStorage` keys used across the app**:
  - `phonix_story_save_v1`: story checkpoint, completed missions, `openWorldUnlocked`, `rebirthUnlocked`, `unlockedPowers`, hero choices/flags, mission stats, `embers` *(internal save key for **Kindling** currency)*, `upgrades`, `collectedKillaFiles`, `hideoutVisited`, `act2Completed`, `flightChallengeBestMs`, `filesRevealedOnMap`, `updatedAt`.
  - `phonix_mission1_complete_v1`: legacy Mission 1 completion flag (cleared on delete save).
  - `phonix_home_economy_v1`: Cash (`$`) credits balance (starts at `$150,000`), owned houses, active respawn home.
  - `phonix_shop_supplies_v1`: persisted portable Nano-Medkit charges.
  - `phonix_graphics_quality_v1`: graphics quality preference (`auto`/`low`/`medium`/`high`).
  - `phonix_destruction_level_v1`: destruction level (`low`/`medium`/`high`).
  - `phonix_character_quality_v1`: character quality level (`low`/`medium`/`high`).
  - `phonix_player_customization_v1`: saved hero appearance.
  - `phonix_audio_volumes_v1`: per-bus audio volume sliders.
  - `phonix_mouse_sensitivity_v1`: mouse sensitivity.
  - `phonix_camera_comfort_v1`: camera comfort settings (`followStrength`, `fovEffects`, `shakeLevel`, `rollWithBank`, `autoFollowOnFoot`, `recentreDelaySec`, `lookAhead`, `reducedMotion`).
  - `phonix_mobile_settings_v1`: mobile control mode, button scale, haptics, touch visibility.

### 2.8 Kindling & Suit Upgrades
- **Code**: `src/game/mission/StorySave.ts`, `src/components/HideoutOverlayModal.tsx`, `src/components/ShopOverlayModal.tsx`, `src/game/PhonixEngine.ts`
- **Kindling** *(formerly `"Embers"`; internal save key remains `embers`)* is earned from KILLA Files (`+40`), street events (`+75`–`+85`), flight challenges (`+90`–`+105`), Express Courier Runs (`+1`–`+2`), and thwarting Shop Hold-Ups (`+2`).
- **8 Suit Upgrades** (3 tiers each, purchasable at **THE NEST** AND **Volt & Circuit Tech** city shop; synced through `StorySave.ts`):

| Upgrade ID | Name | Costs (T1/T2/T3 Kindling) | Tier Effects |
| --- | --- | --- | --- |
| `punch_damage` | Strike Kinetics | `120 / 260 / 480` | `+28% / +58% / +95%` melee & slam damage |
| `health` | Cellular Resilience | `100 / 240 / 440` | `125 / 155 / 190` Max HP |
| `flight_speed` | Thermal Aerojets | `110 / 250 / 460` | `+16% / +32% / +50%` flight speed |
| `boost_duration` | Afterburner Reserve | `100 / 220 / 420` | Boost drain `0.74× / 0.59× / 0.47×` (`+35%/+70%/+110%` window) |
| `arc_overload` | Arc Overload Coils | `130 / 270 / 500` | `+1/+2/+3` chains, `+15%/+32%/+50%` radius, `1.18×/1.38×/1.62×` voltage |
| `pyro_surge` | Pyro Core Injector | `130 / 270 / 500` | `+16%/+32%/+50%` blast radius, `+18%/+38%/+65%` DMG |
| `tk_mastery` | Graviton Amplifier | `115 / 245 / 455` | `+16%/+32%/+50%` reach, `+18%/+38%/+60%` throw velocity |
| `rebirth_mastery` | Phoenix Core Lattice | `145 / 295 / 540` | `-18%/-32%/-48%` recovery CD, `+35/+60/+95` bonus shield table |

### 2.9 KILLA Files (15 Collectibles)
- **Code**: `src/game/world/OpenWorldActivities.ts` (`KILLA_FILE_DEFS`), `src/components/HideoutOverlayModal.tsx`, `src/components/WorldMapModal.tsx`
- Each file rewards **`+40 Kindling`** on pickup (walk close `≤2.6m` or press `E` within `4.2m`).
- Can be toggled visible on minimap/world map via `filesRevealedOnMap` from THE NEST Files Terminal or World Map.
- Files `kf-01` through `kf-15`:
  - `kf-01` (`KILLA-07-A`): Subject 07 Thermal Telemetry — Founders Plaza Overlook (`24, 1.4, -42`)
  - `kf-02` (`KILLA-02-V`): Project Vanguard Decommission Order — KILLA Bio-Med Trauma Helipad (`158, 19.4, -148`)
  - `kf-03` (`KILLA-03-D`): Sub-Harmonic PA Amplification Specs — Meridian Arena West Concourse (`-74, 1.5, -292`)
  - `kf-04` (`KILLA-04-K`): Lowell Precinct Silent Relay Log — Lowell Alley Behind Precinct (`-178, 1.4, 158`)
  - `kf-05` (`KILLA-05-B`): Chrono-Anchor Field Incidents — Meridian Skyway South Overpass (`38, 9.2, 320`)
  - `kf-06` (`KILLA-06-E`): Quantum Fold Freight Manifest — Eastgate Maglev Viaduct Pier (`102, 1.5, -32`)
  - `kf-07` (`KILLA-07-U`): Project Rebirth Contingency — Founders Square Rooftop Ledge (`-44, 14.5, -24`)
  - `kf-08` (`KILLA-08-R`): Resistance Drop Frequency — Meridian Tech University Clocktower Base (`160, 1.5, 174`)
  - `kf-09` (`KILLA-09-H`): Harbor Acoustic Damping Buoy — Sapphire Harbor Pier Headland (`-395, 2.2, 454`)
  - `kf-10` (`KILLA-10-Z`): Sublevel -30 Genesis Core — Grand Mall Atrium Terrace (`42, 10.6, -155`)
  - `kf-11` (`KILLA-11-S`): Skyport Diplomatic Charter Log — Meridian Skyport Upper Concourse (`124, 6.6, 650`)
  - `kf-12` (`KILLA-12-G`): East Basin Grid Siphon Report — Industrial Turbine Hall Roof (`458, 11.4, -195`)
  - `kf-13` (`KILLA-13-L`): Sapphire Signal Scrambler Key — Sapphire Headland Lighthouse Ridge (`-726, terrain+1.4, 545`)
  - `kf-14` (`KILLA-14-M`): Alpine Tunnel Seismic Readings — Mountain Pass Tunnel Crown (`0, 11.6, -460`)
  - `kf-15` (`KILLA-15-O`): Oakridge Safehouse Courier Ledger — Oakridge Homestead Barn Yard (`-722, terrain+1.4, 85`)

### 2.10 Dynamic Street Events
- **Code**: `src/game/world/OpenWorldActivities.ts`
- Spawns rotating open-world crimes/incidents with a `18s` cooldown after resolution and `75s` active timer:
  1. **`mugging` — Back-Alley Mugging**: Knock out 2 armed KILLA enforcers threatening a citizen (`+75 Kindling`, red beacon).
  2. **`bridge_car` — Stranded Armored Transport**: Hold `E` or blast near the overturned transport to stabilize it (`+85 Kindling`, orange beacon).
  3. **`mind_control` — KILLA Mind-Relay Drone**: Destroy the hovering purple relay freeing entranced civilians (`+80 Kindling`, purple beacon).

### 2.11 Flight Ring Challenges
- **Code**: `src/game/world/OpenWorldActivities.ts` (`FLIGHT_CHALLENGE_DEFS`)
- 3 timed aerial courses (8 rings each) launchable from the World Map or by flying through the start ring:
  1. `fc-skyline-slalom` — **Downtown Skyline Slalom** (Gold `26s` / Silver `34s` / Bronze `44s`, `+90 Kindling`)
  2. `fc-maglev-sprint` — **Maglev Viaduct Sprint** (Gold `25s` / Silver `33s` / Bronze `42s`, `+95 Kindling`)
  3. `fc-skyway-dive` — **South Skyway Dive Run** (Gold `27s` / Silver `35s` / Bronze `46s`, `+105 Kindling`)
- Best times persist in `flightChallengeBestMs` inside `StorySaveData`.

### 2.12 Minimap & Interactive World Map
- **Code**: `src/components/MinimapHUD.tsx`, `src/components/WorldMapModal.tsx`
- **Minimap** (`116×116` canvas, `210m` view radius): renders regional tint, nearby building silhouettes from `CollisionWorld`, roads, Maglev rail line, KILLA Tower diamond (`-42, -44`), THE NEST entrance (`-93.6, 56`), Act II mission beacons, discovery landmarks, uncollected Data-Nodes / Resistance Terminals, revealed KILLA Files, active street event pulse, next flight challenge ring, ownable houses, **8 enterable city shops** (color-coded by category + red ring on hold-up), **Express Courier destination beacon**, live transit/MCPD/MCFD/911/rescue markers, and player heading chevron.
- **World Map** (`KeyM`): full interactive Meridian City canvas with zoom/pan, fast travel to landmarks & owned houses, active home selection, time-of-day advance, night mode & weather overrides, flight challenge warp/start, KILLA file reveal toggle, shop markers & hold-up alerts, courier destination countdown label, and MCPD/MCFD/transit tracking.

### 2.13 Developer Testing Menu
- **Code**: `src/components/DevMenuModal.tsx` (toggle with `` ` `` Backquote key)
- **Mission Jumps**: `mission1_part_a`, `mission1_part_b`, `mission2_part_a`, `mission2_part_a_boss`, `mission2_part_b`, `mission3_part_a`, `mission3_part_b`.
- **World Jumps**: `open_city` (Meridian City sandbox) and `hales_hideout` (Subway hub).
- **Progression Tools**: `+500 Kindling`, `All Files` (collects all 15 KILLA files), per-mission Act II completion toggles (`dead_air`, `hollow_city`, `zero_second`, `blinkstorm`).
- **Hero Fates (Testing)**: Set `drake`, `emily`, `kai`, `brian`, and `mark` individually to `Spared`, `Absorbed`, or `Unfought` (immediately updates the Hero Power Bar, Hideout Drake state, and `getSparedAllies()`).
- **Cheats / Toggles**: `Invincible ON/OFF`, `Unlock All Powers`.

### 2.14 Enterable City Shops, Buffs, Courier Runs & Hold-Ups
- **Code**: `src/game/world/CityShopSystem.ts`, `src/game/world/ShopInteriorBuilder.ts`, `src/components/ShopOverlayModal.tsx`
- **8 enterable storefronts** with walkable interiors, solid roofs, auto-opening swinging double glass doors (triggered by player proximity `<4.6m`, NPC drivers via `notifyNpcDoorApproach`, or `E`), clerks, browsing shoppers, and pooled interior lighting:
  1. `shop-mall` — **Meridian Grand Mall** (`mall`, North Downtown, `42, -155`)
  2. `shop-bistro` — **Redline Bistro** (`bistro`, North Plaza, `-54, -148`)
  3. `shop-cafe` — **Emerald Roastery** (`cafe`, South Boulevard, `-55, 148`)
  4. `shop-apparel` — **Apex Outfitters** (`apparel`, North Market Row, `-24, -148`)
  5. `shop-tech` — **Volt & Circuit Tech** (`tech`, West Midtown, `-172, -18`, `supportsUpgrades: true`)
  6. `shop-medmart` — **Eastbrook Med-Mart** (`medmart`, Eastbrook, `158, 92`)
  7. `shop-coast-bistro` — **Sapphire Coast Bistro** (`bistro`, Sapphire Boardwalk, `-480, 470`)
  8. `shop-oakridge` — **Oakridge General** (`general`, Oakridge Valley, `-526, -24`)
- **Cash (`$`) Catalog & Buffs**:
  - Instant healing, **Vitality Regen** (`3.5 HP/s`), **Energy Surge** (`1.65×` energy regen), **Kinetic Boost** (`1.25×` melee/slam damage), and portable **Nano-Medkit** charges (max `4`, press `Z` or click HUD button for `+65 HP`).
- **Express Courier Runs**:
  - Accept from any shop counter to deliver a parcel to another open shop (`110m+` away when available) with a sky beacon/ring and countdown timer for Cash (`$350+`) and Kindling (`+1` or `+2`).
- **Shop Hold-Up Events**:
  - Spawns an armed robber (`120 HP`, `75s` timer) inside an open shop, broadcasts alert/crime dispatch, and rewards `+$650`, `+2 Kindling`, and a **25% store discount** for `180s` when thwarted.

### 2.15 Living City Systems (Traffic, Homes, MCPD, MCFD, Airport, Weather, Audio & Perf)
- **Homes & Credits Economy** (`HomeSystem.ts`, `HouseInteriorBuilder.ts`): 6 ownable enterable houses across Meridian City (`phonix_home_economy_v1`, `$150,000` starting credits, active respawn point selection, fast travel from World Map). Credits earned from discovering sectors (`+$8,000`), syncing Data-Nodes/Terminals (`+$15,000`), combat bounties (`+$2,500`), courier runs, and hold-ups.
- **Traffic & NPC Drivers** (`TrafficManager.ts`, `TrafficDriverController.ts`, `PlayerVehicleSystem.ts`, `VehicleModels.ts`, `RoadNetwork.ts`, `RoadGraph.ts`): NPC drivers visibly occupy cars/vehicles, park at errand POIs, walk through shop doors (`setDoorApproachCallback`), browse/carry cups or bags, return, and drive off. Player can drive vehicles (`E`/`Enter`, `F` horn, `C`/`Tab` camera).
- **Transit & Skyport** (`AirportSystem.ts`, `AirportTerminalBuilder.ts`, `AirportSecurityFence.ts`, `AirportPassengerSystem.ts`, `BusSystem.ts`, `TrainSystem.ts`, `RailNetwork.ts`, `SkyTrafficSystem.ts`, `MarineTrafficSystem.ts`): Fenced PHONIX Meridian Skyport with proximity-opening gate, enterable multi-level terminal, passengers, active jets/helicopters, Maglev trains, city buses, and marine vessels.
- **MCPD HQ & Autonomous Crime AI** (`EmergencyResponseManager.ts`, `McpdStationBuilder.ts`, `NpcCrimeDirector.ts`, `RoadPathfinder.ts`): Explorable MCPD Precinct 01 headquarters with officers, holding cells, and autonomous crime dispatch — officers pursue and arrest NPC offenders independently of the player as well as tracking player wanted heat.
- **MCFD Stations & Rescue Events** (`McfdStationBuilder.ts`, `McfdEmergencyDirector.ts`): Explorable MCFD HQ (Station 01) & Station 02 with firefighter shifts, fire trucks, ambulances, tow/rescue dispatches, fires, stranded vehicles, tree rescues, and road blockages.
- **Dynamic Day/Night & Weather** (`AtmosphericController.ts`, `MeridianTheme.ts`, `NightGlowPool.ts`):
  - Full 24h cycle (`1 in-game hour / 36 real sec`).
  - Two distinct nights: **Normal Night** (`20:00–23:00` & `04:00–06:00`) and **Blackout Night** (`~23:15–03:45`, ultra-dark where streetlamps, building windows, shop signs, and headlights illuminate the world).
  - Dynamic weather: `clear`, `rain`, `foggy` (dense fog), and `hurricane` (high winds, storm lighting, rain particles). Overrides available in HUD/World Map.
- **Destruction & VFX** (`FireSystem.ts`, `ExplosionSystem.ts`, `DynamicObjectManager.ts`, `ParticleEffects.ts`, `DisturbanceBus.ts`): Dynamic props, scorch decals, screen flash, ignitable foliage/wood/vehicles, pooled particles, lightning arcs, shockwaves.
- **Audio** (`AudioEngine.ts`, `ProceduralBuffers.ts`, `SoundEffects.ts`, `SoundManifest.ts`): Multi-bus procedural Web Audio (`master`, `music`, `effects`, `vehicles`, `voices`, `ambience`, `ui`) with indoor muffling when inside houses or city shops.
- **World Regions & Streaming** (`WorldRegions.ts`, `DistrictDirectory.ts`, `WorldStreamManager.ts`, `ChunkMeshBuilder.ts`, `ChunkRecipe.ts`, `regions/*`): 8 regions (Downtown Core, Commercial District, Residential Suburbs, Industrial & Power Grid, Coastal Bayfront, Eco-Agritech Belt, Alpine Relay Peaks, Solar Basin & Skyport) with 35 named discovery locations (`loc-*`).
- **Performance Architecture**:
  - `InteriorLightPool.ts`: Fixed pool of 3 `THREE.PointLight`s dynamically reassigned to the closest active interior rooms (houses, shops, stations, garage, metro) to avoid per-room shader recompilations.
  - `GeometryBatcher.ts`: `mergeStaticGroupMeshes` merges static building/interior/prop meshes to slash draw calls.
  - `CharacterAssetPool.ts` + LOD throttling on clerks/shoppers/NPCs, shadow refresh gating in `PhonixEngine.ts`, and zero CSS `backdrop-blur-*` over the live WebGL canvas.

### 2.16 Visual Direction (2030 Near-Future Sci-Fi)
- **Setting**: Year **2030**, sleek modern near-future city where AI is woven into daily life. Polished, prosperous aesthetic (not dystopian ruins).
- **Architecture & Atmosphere**: Clean glass and steel silhouettes, holographic signs and ads, soft neon accent trims, smart street lights, sky drones, and flying cars alongside regular ground traffic.
- **Rule**: Every new district, interior, arena, and landmark built going forward must follow this 2030 direction.

### 2.17 Flying Car Traffic (`SkyTrafficSystem.ts`)
- 24 instanced sleek flying vehicles (`aero_taxi`, `aero_coupe`, `cargo_carrier`, `sky_bus`, `vtol_jet`) with glowing light strips traveling along **invisible sky lanes** (no floating bracket markers) at staggered heights between buildings.
- **Player Collision Bounce**: `checkPlayerCollision()` applies a damped spring bounce offset, velocity, and roll/pitch impulse when PHONIX collides with a flying car — the vehicle visibly bounces off, triggers spark particles/SFX and light player knockback, then smoothly rejoins its lane and carries on.

### 2.18 Visible Sound & Beat Systems (Reusable for Mission 3 Part A & B)
- **Visible Sound (`src/game/mission/VisibleSoundSystem.ts`)**:
  - Expanding rings (`TorusGeometry`) and spherical shells (`SphereGeometry`) of blue-white additive light emitted by Drake and Amplifier Towers.
  - Damages and knocks back the player on contact unless blocked by an unbroken `SoundCoverBox` (speaker stacks, stage props, destructible acoustic crates, walls). Destructible cover takes hits and shatters after `3` impacts.
- **The Beat (`src/game/audio/BeatMusicEngine.ts`)**:
  - Procedural **120 BPM** electronic Web Audio concert synth (4-on-the-floor kick, clap/snare, offbeat hi-hat, driving bassline, stadium lead arp) routed directly into `SoundEffects.getMusicBus()`.
  - Attacks fire synced to the beat; HUD shows a pulsing `BEAT · 120 BPM` indicator at bottom center. `stop()` cuts immediately to silence for dramatic moments.

### 2.19 Reusable Boss Choice, Hero Power Bar & Ally Tracking
- **Boss Choice (`src/components/BossChoiceOverlay.tsx`)**:
  - Reusable split-tone decision overlay (warm gold left, deep red right, **no timer**) used across all five boss fights.
  - **`HOLD E: SPARE`** (2s fill ring) → grants the **Resonance** version of the boss's power; hero lives and is tracked as a spared ally via `getSparedAllies(save?)`.
  - **`HOLD Q: ABSORB`** (2s fill ring) → grants the **Scorched** version of the boss's power; stronger damage, hero is permanently gone.
  - Saved permanently in `StorySaveData.choices.heroes[heroId]`.
- **Hero Power Bar (`src/components/HeroPowerBar.tsx` + `src/game/abilities/HeroPowerSystem.ts`)**:
  - Reusable **5-slot bar** numbered `1`–`5`: `phoenix_cry` (Drake), `blink_surge` (Emily), `hollow_pulse` (Kai), `zero_freeze` (Brian), `vanguard_slam` (Mark).
  - Locked slots show dark silhouettes; spared slots glow warm gold; absorbed slots burn dark red in flames; cooldown renders as a circular filling progress ring.
  - **Slot 1 — Phoenix Cry**: Wide forward sonic+fire cone that staggers groups and shatters shields (`Resonance`: golden-orange fire + blue-white sound rings, `28` DMG, `3.2s` stagger; `Scorched`: dark red/black flame, `64` DMG, wider cone, `1.1s` stagger). Tutorial banner on first unlock: `"PHOENIX CRY UNLOCKED: Press 1."`.
  - Pressing **`1`** fires Phoenix Cry when unlocked (in `open_world` and `mission3_part_b`); double-tap `Space`, `F`, or clicking Flight continues to control Flight.

---

## 3. Missions, Parts, Connections & Triggers

| Flow Step | Mode / ID | Location / Builder | Trigger | Connects To |
| --- | --- | --- | --- | --- |
| **Title Screen** | `title` | `TitleScreen.tsx` | App launch | New Game → `mission1_part_a`; Continue → saved `checkpoint` |
| **Mission 1 · Part A: Ignition (Labs)** | `mission1_part_a` | KILLA Tower Sublevel Labs (`KillaLabBuilder.ts`, `Mission1PartAController.ts`) | New Game, Title Continue, City marker (`-20, 0.22, -40`, orange `0xff7b00`), or Dev Jump | Opening cutscene (GENESIS / VOSS / HALE / KAI) → Wake comms → Non-lethal stealth/combat escape through Lab 7 & Security (`mission1_part_a_labs` → `mission1_part_a_security`) → Elevator/door exit transitions to **Mission 1 · Part B** |
| **Mission 1 · Part B: The Atrium** | `mission1_part_b` | KILLA Tower Atrium (`KillaAtriumBuilder.ts`, `Mission1PartBController.ts`) | Completing Part A, Continue from `mission1_part_b_*`, or Dev Jump | Retrieve Hale's keycard → Drake's scream/shockwave & collapsing walkways → Unlock flight comms & ascend glass atrium → **Brian (Tempo)** time-freeze cutscene takes keycard → `mission1_complete` overlay → Story Transition to Mission 2 |
| **Story Transition** | `story_transition` | `MissionCompleteOverlay.tsx` | Advancing from Mission 1 Complete or City Mission 2 marker (`34, 0.24, -17`, sky blue `0x38bdf8`) | Launches **Mission 2 · Part A** |
| **Mission 2 · Part A: Server Spire** | `mission2_part_a` | KILLA Tower Server Spire (`ServerSpireBuilder.ts`, `Mission2PartAController.ts`) | Story Transition, Continue from `mission2_part_a_*`, or Dev Jump | Use extraction console → **Mark (Vanguard)** crashes through & boss intro cutscene → Vanguard boss fight (`mission2_part_a_boss`, ends early below 15% HP so Mark never kills) → Mark overpowers & bullrushes Phonix through the north windows → **Mission 2 · Part B** |
| **Mission 2 · Part B: Freefall** | `mission2_part_b` | Meridian Skyline & Founders Plaza (`Mission2PartBController.ts`) | Completing Part A, Continue from `mission2_part_b_*`, or Dev Jump | 90-floor sky dive through aerial rings → 3 **Emily (Blink)** teal intercept beats (`emily1`, `emily2`, `emily3`) → **Voss office** beat → Crash at Founders Plaza → **First Rebirth cinematic sequence** (permanently unlocks Rebirth!) → `open_world` |
| **Open World Sandbox** | `open_world` | Meridian City (8 regions, `PhonixEngine.ts`) | Completing Mission 2, Continue from `open_world`, or Dev Jump | Full living city, 8 enterable shops, 6 buyable houses, 15 KILLA Files, 3 flight trials, street events, MCPD/MCFD, Skyport, plus city markers to replay Mission 1, enter Mission 2, or enter **THE NEST** |
| **THE NEST (Act II Hub)** | `hales_hideout` | Abandoned Subway Hub (`HalesHideoutBuilder.ts`, `HideoutOverlayModal.tsx`) | City marker at subway entrance (`-93.6, 56`, green `0x22c55e`) or Dev Jump | Dr. Hale intro & advice, **Mission Board** (Act II leads), **Upgrade Station** (8 suit mods), **Files Terminal** (15 KILLA files & map reveal toggle), **Exit to City** |
| **Mission 3 · Part A: Dead Air** | `mission3_part_a` | Meridian Arena (`MeridianArenaBuilder.ts`, `Mission3PartAController.ts`, centered at `0, 0, -5200`) | Entering `DEAD AIR` marker (`-62, -286`), Hideout Mission Board (`dead_air`), Continue from `mission3_part_a_*`, or Dev Jump (`mission3_part_a`) | Exterior night plaza cutscene → Interior concert arena (instanced 40k crowd, Drake stage speech + mic blast + exit barriers) → 120 BPM active fight: destroy **4 Amplifier Towers** & evacuate **10 groups × 20 = 200 civilians** → Shield explodes → hands off stats directly to **Mission 3 · Part B** |
| **Mission 3 · Part B: Klaxon Boss Fight** | `mission3_part_b` | Meridian Arena battlefield (`Mission3PartBController.ts`) | Automatically continues from Part A completion, Continue from `mission3_part_b_*`, or Dev Jump (`mission3_part_b`) | **Phase 1 (100–66%)**: directional cone screams w/ 1-beat warning, 2s breath window after every 3rd scream, destructible speaker stacks. **Phase 2 (66–33%)**: aerial fight on hanging lighting rig, swinging spotlights, beat-synced flame jets, punch 4 rig supports to drop & stun. **Phase 3 (33–0%)**: 3s charge climax, massive forward blast (safe behind Drake), 4s total silence damage window, progressive stage destruction. **Defeat**: single spotlight kneel whisper → **Reusable Choice** (Hold `E` Spare w/ golden spark / Hold `Q` Absorb w/ ash-to-red-fire + scorch mark) → unlocks **Phoenix Cry (Slot 1)** → `"MISSION 3: DEAD AIR - COMPLETE"` summary → returns outside Arena (`-62, 0.25, -280`), updates billboards/ticker (`"KLAXON DEFEATED AT MERIDIAN ARENA"`), unlocks `BLINKSTORM`, `HOLLOW CITY`, `ZERO SECOND` |
| **Mission 4 · Part A: Blinkstorm** | `mission4_part_a` | KILLA Maglev Network & Underground Vault Station (`MaglevVaultTrainBuilder.ts`, `Mission4PartAController.ts`, isolated at `0, 40, -10200` → `-12020`) | Entering `BLINKSTORM` marker at Eastgate Maglev Station (`96, -50`), Hideout Mission Board (`blinkstorm`), Continue from `mission4_part_a_*`, or Dev Jump (`mission4_part_a`) | Intro cutscene on speeding 8-car armored vault train (Hale comms, Emily teal flash raid scattering files, Phonix/Emily exchange) → **Train-Top & Aerial Combat**: double-tap `Space` flight unlocked with slipstream carry alongside the speeding train + boosted catch-up thrust behind the tail, roof delta carryover, wind streaks & camera rumble, overhead bridge/sign/gantry hazards with flashing warning strips (`C` duck, `Space` jump, or fly over), fall-behind catch-up & checkpoint restart, non-lethal white-armored KILLA Security Guards (stun batons) + flying Security Drones (stun bolts, weak to Phoenix Cry on `1`), reusable **Blink Scars** (single + decoy clusters, `0.6s` rising cue, `Shift` ground dash / flight boost dodge, `0.5s` Perfect Counter slow-mo + `"PERFECT COUNTER"` banner, first-time tutorial pause) → Car #08→#01 progress bar → Tunnel dive & braking into cavernous **KILLA Vault Station** → Front vault car interior ending cutscene (`"Not now. Not you."`) → Teal explosion → fade to black → `"TO BE CONTINUED"` |

### Post-Dead Air Hideout States (`HalesHideoutBuilder.ts`)
- **Drake Spared**: Drake sits on the rusted subway car wrapped in a blanket; press `E` (`talk_drake`) for 3 dialogue lines (Drake + Hale).
- **Drake Absorbed**: Hideout layout unchanged; talking to Hale (`talk_hale`) triggers her 2 quiet reaction lines.

### Checkpoints — Mission 3 & 4 (`StorySave.ts`)
- Mission 3 Part A: `mission3_part_a_intro`, `mission3_part_a_t1`–`mission3_part_a_t4`.
- Mission 3 Part B: `mission3_part_b_boss`, `mission3_part_b_defeat`.
- Mission 4 Part A: `mission4_part_a_intro`, `mission4_part_a_car3` (Mid-Train), `mission4_part_a_car6` (Front Vault Cars), `mission4_part_a_vault` (Vault Station).

### Act II Mission Leads (`Act2CityLandmarks.ts`)
- `dead_air` — **Dead Air** (Drake · Meridian Arena, `-62, -286`, **playable: launches `mission3_part_a` → `mission3_part_b`**)
- `blinkstorm` — **Blinkstorm** (Emily · Eastgate Maglev Station, `96, -50`, `#14b8a6`, unlocked after `dead_air`, **playable: launches `mission4_part_a`**)
- `hollow_city` — **Hollow City** (Kai · Lowell District Entrance, `-194, 129`, `#8b5cf6`, unlocked after `dead_air`, Coming Soon stub)
- `zero_second` — **Zero Second** (Brian · Meridian Skyway On-Ramp, `38, 288`, `#facc15`, unlocked after `dead_air`, Coming Soon stub)

---

## 4. Full Control Scheme

### Active Desktop Bindings (Zero-Conflict PC Scheme)
| Input | Action |
| --- | --- |
| `W / A / S / D` | Move (or steer/accelerate when driving a vehicle) |
| `Mouse` | Orbit camera / aim (pointer lock on viewport click) |
| `Space` | Jump (ground) / Ascend (flight) / **Ledge Pop-Up** / **Double-press (`≤290ms`)** to start flying |
| `F` | Stop flying (when airborne) / Honk horn (when driving) |
| `Shift` | **Flame Dash** on ground (2s damaging fire trail, cancels moves, dodges Blink Scars) · Boost while flying |
| `C` | Crouch on ground · Descend while flying · **Dive** (fast/high flight >7m, charges next Blaze Fist / Quake) |
| `2x A / D` (air) | **Wing Roll** dodge barrel-roll |
| `Left Click` (`LMB`) | **5-Hit Combo** (tap; hits 4–5 via timing window, hit 5 = Ember Finisher) · **Hold ~1s: Blaze Fist** (breaks armor/guard) · **Throw** when holding something |
| `Right Click` (`RMB`) | **Grab** (enemy, car, lamppost, or heavy debris); press again to drop |
| `E` | Context Interact (files, doors, shops, houses, transit, vehicles) · Non-lethal Takedown · **Hold `E` while holding an enemy** to pin non-lethally · **Hold `E` 2s** during Boss Choice to **SPARE** |
| `Q` (hold) | **Guard Burn** (`0.2s` perfect parry window burns & staggers attacker; normal block drains stamina/guard meter) · **Hold `Q` 2s** during Boss Choice to **ABSORB** |
| `X` | **Quake** (radial ground-pound stun ring; dive-boosted when diving) |
| `R` (tap / hold) | **Spark Burst** (quick or charged fire bolt; lights beacons & triggers switches) |
| `V` | Toggle **Heat Sight** (weak points, hidden enemies, people in danger, glowing Hunter Drone trails) |
| `1`–`5` | Hero powers (keys `1`–`5` stay working for now; Part 2 reduces to 4 slots) |
| `Tab` | Cycle camera mode when riding a vehicle/transit |
| `Middle Mouse` | Recentre camera smoothly behind active target / heading |
| `[` / `]` | Decrease / Increase flight speed scale (`±0.15`) |
| `Enter` | Advance dialogue cutscene / Enter nearest car (open world) |
| `Z` | Use portable Nano-Medkit (`+65 HP`) |
| `B` | Cycle emote (`5`–`8` removed conflicts reserved for hero power bar compatibility) |
| `M` | Toggle World Map (open world) |
| `K` | Toggle Hero Customization (open world / hideout) |
| `P` | Toggle Controls & Settings drawer |
| `H` | Toggle touch controls visibility |
| `F3` | Toggle FPS / frame-time / draw-call performance counter |
| `` ` `` (Backquote) | Toggle Developer Testing Menu |
| `Escape` | Close active modal or toggle Pause Menu |

> **Changes from legacy bindings**: `KeyR` no longer resets player (now Spark Burst). `KeyX` no longer triggers Flash Travel (now Quake). `KeyV` no longer triggers melee (now Heat Sight). `KeyQ` no longer triggers melee (now Guard Burn; Boss Choice `Hold Q: ABSORB` remains modal-scoped). `KeyE` no longer toggles Telekinesis grab (now RMB Grab). `KeyG` old Kinetic Guard removed. `KeyC` riding camera cycle removed (now `Tab`).

### Mobile Touch Controls (`src/components/MobileTouchControls.tsx`)
Automatically enabled on touch devices (configurable `auto` / `mobile` / `desktop` via settings):
- Left virtual move stick & right touch look pad
- Action buttons: Jump/Ascend, Descend, Sprint toggle, Flight toggle, Ability selector (`1–4`), Primary Attack (down/up), Melee, Guard, Interact (tap & hold for takedowns/events), Special (`T`), Flash Travel (`X`)
- Vehicle controls when riding/driving: Drive input pad, Horn, Ride Camera toggle
- Quick top buttons: Settings, Reset, Fullscreen, Hide/Show touch controls

---

## 5. Character Colors

| Character | Role | Dialogue / UI Accent Color | 3D Model / Suit Colors |
| --- | --- | --- | --- |
| **PHONIX** (Subject 07) | Player / Protagonist | `#ff7b00` (Phoenix Orange) | Default customization (`QualitySettings.ts`): Skin `0xe2a882`, Hair `0x1e1a18`, Jacket `0x2255a4`, Shirt `0xf1f5f9`, Accent follows active ability |
| **GENESIS** | KILLA Neural Core AI | `#d6eaff` (Ice Blue-White) | Lab core / holographic displays |
| **VOSS** | Mr. Voss · CEO, KILLA Inc. (`he`/`him`, no first name) | `#ff2446` (Crimson Red) | Suit Shirt `0x090b10`, Jacket `0x18181b`, Pants `0x09090b`, Skin `0xe6c8b6`, Hair `0x111111`, Accent `0xef233c` |
| **HALE** | Dr. Lena Hale · Comms / Ally | `#4ade80` (Emerald Green) | Hideout model: Green Suit `0x16a34a` (`0x15803d` emissive), White Lab Coat `0xe2e8f0`, Skin `0x86efac`, Hair `0x064e3b` |
| **KAI** | Neural Intrusion / Telepath | `#a855f7` (Purple; `#8b5cf6` Act II beacon) | Featured in Mission 1 opening & `hollow_city` Act II lead |
| **BRIAN** (Tempo) | Field Ally / Chronokinetic | `#facc15` (Electric Yellow) | Jacket `0xfacc15`, Shirt `0x0f172a`, Pants `0x1e293b`, Skin `0xe6b89c`, Hair `0x1c1917`, Accent `0xfde047` |
| **MARK** (Vanguard) | Prototype 01 / Mission 2 Boss | `#38bdf8` (Sky Blue) | Heavy Armor: Shirt `0x0e2347`, Jacket `0x1a468a`, Pants `0x0a162b`, Skin `0xc29175`, Hair `0x161b24`, Eyes `0x7dd3fc`, Cape `0x1e40af`, Cheek Cut `0xef233c`, Accent `0x38bdf8` |
| **EMILY** (Blink) | Prototype 04 / Teleporter | `#14b8a6` (Teal) | Shirt `0x0d9488`, Jacket `0x14b8a6`, Pants `0x0f172a`, Skin `0xdab49d`, Hair `0x0f766e`, Accent `0x5eead4` |
| **DRAKE** | Acoustic Striker (The Five / Dead Air) | `#e0f2fe` (Blue-White; `DRAKE` speaker in `DialogueTypes.ts`) | Flashy stage outfit: blue-white coat `0xe0f2fe`, cyan emissive shoulders/visor `0x38bdf8`, shimmering wireframe sound shield `0x7dd3fc` |
| **ANCHOR** | Meridian Evening Report TV Desk | `#60a5fa` (Broadcast Blue) | News broadcast overlay only |
| **Shop Hold-Up Robber** | Armed Store Suspect | `#ef4444` (Alert Red) | Shirt `0x7f1d1d`, Jacket `0x111827`, Pants `0x18181b`, Skin `0xc68a65`, Accent `0xef4444` |
| **Shop Clerks & Staff** | City Storefront Clerks | Shop category accent | Role `commuter`; Bistro `0x991b1b`, Cafe `0x065f46`, Med-Mart `0xf8fafc`/`0xe2e8f0`, Tech `0x0f172a`, Default `0x1e293b` |

---

## 6. Codebase File Responsibility Map

### Root & Entry
- `src/App.tsx`: Root React shell, mounts `PhonixEngine`, holds HUD/modal state, handles global UI hotkeys (`Escape`, `M`, `K`, `P`, `H`, `F3`, `` ` ``).
- `src/main.tsx`, `src/index.css`: Vite mount & Tailwind CSS (`@import "tailwindcss";`).
- `DESIGN.md`: This living architecture and design document.

### UI Components (`src/components/`)
- `GameHUD.tsx`: Primary HUD (top-left player card, buffs/Medkit strip, top-right vitals, center alerts for boss/banners/street events/courier runs/hold-ups/wanted level, contextual prompts, settings drawer).
- `MinimapHUD.tsx`: Circular/square `116×116` radar minimap canvas.
- `WorldMapModal.tsx`: Interactive Meridian City map modal (`KeyM`) with fast travel, weather/time controls, flight trials, houses, shops, courier/hold-up markers.
- `ShopOverlayModal.tsx`: City shop counter modal (Cash purchases, buffs, Medkits, Express Courier Run dispatch, Suit Mods tab at Volt & Circuit Tech).
- `HideoutOverlayModal.tsx`: THE NEST console (Mission Board, 8 Suit Upgrades, 15 KILLA Files Terminal).
- `DevMenuModal.tsx`: Developer testing/jump menu (`` ` ``), includes launcher for the 2030 Vehicle Showroom.
- `VehicleShowroomModal.tsx`: Interactive 3D turntable showroom inspecting all 19 ground classes, 5 flying cars, and 3 marine vessels with Day/Dusk/Night, Wireframe, LOD `0/1/2`, Doors/Canopy, Rain beading, Paint swatches, Variants, triangle counts, and live Scale Audit.
- `DialogueOverlay.tsx`: Cutscene & comms dialogue UI with portrait & typewriter effect.
- `ObjectiveHUD.tsx`: Mission objective readout.
- `NewsBroadcastOverlay.tsx`: Stylized breaking news ticker overlay.
- `MissionCompleteOverlay.tsx`: Mission completion & chapter transition screen.
- `GameOverOverlay.tsx`: Defeat & checkpoint restart modal.
- `PauseMenuModal.tsx`: Pause menu (`Escape`).
- `TitleScreen.tsx`: Landing screen (New Game, Continue, Delete Save, audio/sensitivity).
- `CharacterCustomizeModal.tsx`: Hero appearance customization drawer (`KeyK`).
- `BossChoiceOverlay.tsx`: Reusable split-tone Spare/Absorb boss decision overlay (hold `E`/`Q` 2s fill rings, no timer).
- `HeroPowerBar.tsx`: Reusable 5-slot Hero Power bar (locked silhouettes, golden spared glow, burning dark-red absorbed style, circular cooldown rings).
- `MobileTouchControls.tsx`: Multi-touch mobile controls overlay.

### Core Engine, Types & Settings (`src/game/`)
- `PhonixEngine.ts`: Master Three.js engine, game loop, mode state machine, subsystem wiring, telemetry emission, input dispatch, cleanup.
- `types.ts`: Shared TypeScript telemetry, mission, shop, upgrade, ability, weather, and world interfaces.
- `QualitySettings.ts`: Hardware GPU detection, quality/destruction/character presets, appearance/audio/sensitivity persistence.
- `input/MobileInputSettings.ts`: Touch detection, haptics, mobile UI settings persistence.
- `camera/CameraBalanceConfig.ts`: Single balance config holding all camera tuning values, per-class vehicle stiffness/FOV/drift/look-ahead configs, comfort defaults, and Reduced-Motion preset.
- `camera/ThirdPersonCamera.ts`: Unified zero-allocation gameplay chase camera controller (`foot`, `flight`, `ground_vehicle`, `transit`, `customize`, `cutscene`) with smooth scripted blend-backs, mouse override, collision/ceiling/water safety, and toggleable debug vectors/rays.
- `physics/CollisionWorld.ts`: Axis-aligned collider registry, camera raycasts, spatial queries, nearby building rects.
- `events/DisturbanceBus.ts`: Shared world disturbance event bus (explosions, gunshots, impacts).

### Player, Abilities & Combat
- `player/PlayerController.ts`: Ground/air/ride movement, stamina, health, collision physics.
- `player/PlayerCharacter.ts`: Player rig instantiation, customization sync, emotes, ability accent glow.
- `characters/FortniteHeroGeometry.ts`, `StylizedBodyGeometry.ts`, `StylizedCharacterMaterials.ts`: Stylized hero geometry & materials.
- `abilities/AbilityManager.ts`, `AbilityTypes.ts`, `FlightAbility.ts`, `TelekinesisAbility.ts`, `LightningAbility.ts`, `FireAbility.ts`: Power suite & energy system.
- `abilities/HeroPowerSystem.ts`: Reusable 5-slot Hero Power manager (`phoenix_cry`, `blink_surge`/Flashpoint, `hollow_pulse`, `zero_freeze`, `vanguard_slam`), Resonance vs Scorched variants, cooldown tracking, Phoenix Cry cone VFX, and wall-safe raycast Flashpoint teleport + flame blast.
- `combat/CombatSystem.ts`: Melee, Kinetic Guard, damage multipliers, health regen, Rebirth recovery multiplier, hold-up melee hook.
- `enemies/EncounterManager.ts`, `EnemyEntity.ts`, `KillaSecurityDrones.ts`: Open-world enemies & KILLA security drones.

### Missions & Narrative (`src/game/mission/`)
- `StorySave.ts`: Save schema (`phonix_story_save_v1`), 18 checkpoints, 8 `UPGRADE_DEFS`, `getUpgradeMultipliers`, `setHeroChoiceInSave`, `getSparedAllies`, Kindling (`embers` key), KILLA files, flight best times.
- `MissionProgress.ts`: Legacy Mission 1 flag.
- `DialogueTypes.ts`, `DialogueData.ts`: Speaker palette (`SPEAKER_CONFIG`), camera shots, event IDs, full Mission 1–3 & Hideout script lines.
- `CityMissionMarkers.ts`: Open-world glowing beacons for Mission 1, Mission 2, and THE NEST.
- `Mission1PartAController.ts`, `KillaLabBuilder.ts`: Mission 1 Part A (Labs opening & escape).
- `Mission1PartBController.ts`, `KillaAtriumBuilder.ts`: Mission 1 Part B (Atrium climb, Drake shockwave, Brian/Tempo freeze).
- `Mission2PartAController.ts`, `ServerSpireBuilder.ts`: Mission 2 Part A (Server Spire & Mark/Vanguard boss fight).
- `Mission2PartBController.ts`: Mission 2 Part B (Freefall chase, Emily beats, Voss office, First Rebirth cinematic).
- `Mission3PartAController.ts`, `MeridianArenaBuilder.ts`: Mission 3 Part A (`DEAD AIR` at Meridian Arena, instanced 40k crowd, 4 amplifier towers, 200 civilians, Drake taunts & shield).
- `Mission3PartBController.ts`: Mission 3 Part B (3-phase `KLAXON` boss fight, rig supports, swinging spotlights, flame jets, Phase 3 charge/silence, single-spotlight defeat, reusable Spare/Absorb choice).
- `VisibleSoundSystem.ts`: Reusable blue-white sound wave rings/shells with cover occlusion & destructible cover breaking.
- `BlinkScarSystem.ts`: Reusable teal dimensional rift ambush system for Mission 4 Part A & Part B (single + decoy clusters, `0.6s` rising Web Audio cue, dodge detection, `0.5s` Perfect Counter slow-mo window, tutorial pause).
- `MaglevVaultTrainBuilder.ts`: 2030 sleek KILLA maglev network, 8-car armored vault train (circular side vault doors, canvas KILLA logo + car numbers `01`–`08`, front car interior), parallel maglev traffic, rushing overhead hazards, wind streaks, scattering files, tunnel, underground KILLA Vault Station, Emily, white-armored KILLA Security Guards, and flying stun-bolt drones.
- `Mission4PartAController.ts`: Mission 4 Part A (`BLINKSTORM`) state machine, roof delta carryover, overhead hazard checks, fall-behind recovery, non-lethal security combat, Blink Scar ambushes, tunnel braking, and seamless handoff to Part B.
- `Mission4PartBController.ts`: Mission 4 Part B (`BLINK` boss fight), Travelling Fight cycling every `25s` (or post-combo) across 5 locations (`vault_station`, `halcyon_rooftop`, `storm_drains`, `halcyon_face`, `vault_train`), final phase (`<25%` HP) broken-film-reel teleport frenzy, Halcyon rooftop defeat + D-12 redacted file close-up, `emilys_vault_data` flag, and reusable Spare/Absorb choice.

### Living City World (`src/game/world/`)
- `CityShopSystem.ts`, `ShopInteriorBuilder.ts`: 8 enterable city shops, clerks/shoppers, auto-doors, catalog, buffs/Medkits, Courier Runs, Hold-Up events.
- `HomeSystem.ts`, `HouseInteriorBuilder.ts`: 6 ownable enterable houses & Cash (`$`) economy.
- `OpenWorldActivities.ts`: 16 KILLA Files (including `kf-emily-d12`), 3 dynamic street events, 3 flight ring challenges.
- `Act2CityLandmarks.ts`: Act II mission beacons (Arena, Lowell, Skyway Ramp, Maglev Station).
- `HalcyonTowerBuilder.ts`: Permanent 2030 glass skyscraper (2nd tallest, `192m`), rooftop helipad, gardens, antenna arrays, holographic weather display, swinging window-washing rigs, bursting glass pane pool, and upper-floor flying car lane.
- `StormDrainsBuilder.ts`: Permanent bay-edge concrete storm drain tunnel with walk-in grated entrance, shallow water slow, low ceiling (flight disabled), rusted pipes, hanging power cables, yellow work lights, and timed electrified water hazards.
- `HalesHideoutBuilder.ts`: Underground Line 4 Subway Hub, Dr. Hale NPC, spared Drake NPC, and spared blinking Emily NPC (cycles train car roof, monitors, and ceiling pipe).
- `AtmosphericController.ts`, `MeridianTheme.ts`, `NightGlowPool.ts`: 24h cycle, Normal vs Blackout Night, fog/rain/hurricane weather, pooled night halos/headlights.
- `InteriorLightPool.ts`: Fixed 3-`PointLight` pool preventing shader recompilations across interiors.
- `GeometryBatcher.ts`: Static mesh merging (`mergeStaticGroupMeshes`).
- `CityEnvironment.ts`, `CityBuildings.ts`, `CityProps.ts`, `CitySkylineAdditions.ts`, `DynamicObjectManager.ts`, `InteractiveWorld.ts`: Downtown architecture, props, skyline landmarks, Data-Nodes & Resistance Terminals.
- `RoadNetwork.ts`, `RoadGraph.ts`: Roads, highways, traffic signals, navigation graph.
- `WorldRegions.ts`, `DistrictDirectory.ts`, `WorldScale.ts`, `TerrainHeight.ts`, `WorldStreamManager.ts`, `ChunkMeshBuilder.ts`, `ChunkRecipe.ts`, `RegionBuilderTypes.ts`: 8-region map, chunk streaming, terrain elevation.
- `regions/CentralExpansionBuilder.ts`, `CoastalRegionBuilder.ts`, `DesertRegionBuilder.ts`, `IndustrialRegionBuilder.ts`, `MountainRegionBuilder.ts`, `RuralRegionBuilder.ts`: Regional geometry & colliders.
- `VehicleDesignConfig.ts`: Centralized 2030 vehicle design tokens, `VEHICLE_BALANCE` (LOD distances, animation speeds/emissives, weather multipliers, scale-audit tolerances), 8 `VEHICLE_PAINTS`, 5 `VEHICLE_BRANDS`, 4–5 `VEHICLE_VARIANTS_BY_CLASS` for all 19 ground classes, `VEHICLE_LOD_BUDGETS`, and deterministic `pickVehicleVariety()`.
- `VehicleGeometryHelpers.ts`: Shared tiny procedural textures (`4×64` paint/glass gradients, `64×64` rain beading & radial AO blob), bevelled `createSideProfileExtrude`, `createRoundedBarGeo`, `createLoftedHullGeo`, `createLightBarGeo`, `normalizeForMerge`, and `countObjectTriangles`.
- `VehicleModels.ts`: Redesigned 2030 ground vehicle builder covering 19 classes with 3 LOD levels (`lod0Group`/`lod1Group`/`lod2Group`), animated detail hooks (`updateVehicleVisualAnimations`), and `auditVehicleScale()` against `WorldScale.VEHICLE_DIMENSIONS`.

### NPCs, Traffic, Transit & Emergency Services
- `npc/CharacterAssetPool.ts`, `CharacterAppearance.ts`, `HumanoidRig.ts`, `PedestrianManager.ts`, `CityRobotManager.ts`: Pooled humanoid rigs, crowds, commuters, city robots.
- `traffic/TrafficManager.ts`, `TrafficDriverController.ts`, `SkyTrafficSystem.ts`: Autonomous cars with NPC drivers running shop errands, plus sky traffic.
- `vehicle/PlayerVehicleSystem.ts`: Drivable player vehicles.
- `transit/AirportSystem.ts`, `AirportTerminalBuilder.ts`, `AirportSecurityFence.ts`, `AirportPassengerSystem.ts`, `BusSystem.ts`, `TrainSystem.ts`, `RailNetwork.ts`, `MarineTrafficSystem.ts`, `TransitTypes.ts`: Fenced enterable airport, planes, passengers, buses, Maglev trains, boats.
- `emergency/EmergencyResponseManager.ts`, `EmergencyTypes.ts`, `McpdStationBuilder.ts`, `NpcCrimeDirector.ts`, `McfdStationBuilder.ts`, `McfdEmergencyDirector.ts`, `RoadPathfinder.ts`: Explorable MCPD HQ & autonomous police/crime AI, explorable MCFD stations 01 & 02 & fire/rescue dispatch.

### Destruction, VFX, Materials & Audio
- `destruction/DestructionTypes.ts`, `ExplosionSystem.ts`, `FireSystem.ts`: Explosions, spreading fires, charred materials, screen flashes.
- `vfx/ParticleEffects.ts`: Pooled particles, bursts, shockwaves, lightning arcs, speed streaks.
- `materials/MaterialLibrary.ts`, `ProceduralTextures.ts`: Shared PBR materials & canvas textures.
- `audio/AudioEngine.ts`, `ProceduralBuffers.ts`, `SoundEffects.ts`, `SoundManifest.ts`, `BeatMusicEngine.ts`: Multi-bus procedural Web Audio engine + reusable 120 BPM concert beat synthesizer.

---

## 7. Vehicle Design (2030 Visual Language)

All ground, flying, and marine vehicles share a sleek, near-future 2030 aerodynamic visual language while preserving existing handling, enter/exit, collision, damage, and mission hooks.

### Core Design Rules
- **Silhouettes**: Low, swept, bevelled/extruded and lofted forms (`6–12` segments per curve). No flat slab sides, sharp cube corners, or round headlights.
- **Glass & Reflections**: Wide tinted panoramic canopies and roofs using a tiny shared `4×64` vertical reflection gradient (`clearcoat: 1.0`).
- **Light as Design**: Full-width front/rear glowing light bars, body accent strips, glowing wheel rims or hover rings, and subtle underglow. Emissive intensity follows `dayFactor` (`VEHICLE_BALANCE.animation`).
- **Clean Surfaces & Details**: Flush body panels, hidden door handles, camera pods replacing wing mirrors, pulsing charge ports, turn-indicator sweeps, fake radial contact AO shadow blobs, dark recessed wheel wells, and cheap `64×64` rain-beading overlays in wet weather.
- **Zero Extra Real-Time Lights**: All vehicle lights and glows use emissive materials and pooled `NightGlowPool` decals/halos.

### Brands & Paints (`src/game/world/VehicleDesignConfig.ts`)
- **5 Brands**: `killa_city` (pale pearl/graphite, cyan light strip), `luxe_aurora` (extra-wide crystal light bar, silver flush trim), `utility_forge` (chunky bevelled bumpers, amber strips), `municipal_shield` (white/deep-blue/crimson civic response), and `delivery_pulse` (autonomous orange pulse rings & sensor domes).
- **8 Paint Finishes**: Pearl White, Graphite, Deep Blue, Signal Orange, Metallic Green, Burgundy, Liquid Silver, and Aero Two-Tone.

### Fleet Classes
- **19 Ground Classes** (`4–5` variants each, scaled to `WorldScale.VEHICLE_DIMENSIONS`): `compact`, `sedan`, `taxi`, `coupe`, `suv`, `pickup`, `van`, `truck`, `bus`, `motorbike`, `hover_scooter`, `police`, `killa_security`, `ambulance`, `firetruck`, `tow_rescue`, `delivery_pod`, `sanitation_truck`, `street_cleaner`. Autonomous pods/cleaners omit steering yokes.
- **5 Flying Classes** (`SkyTrafficSystem.ts`): `aero_taxi`, `aero_coupe`, `cargo_carrier`, `sky_bus` (streamlined glass pod with ring thrusters), and `vtol_jet` (swept delta-wing stealth VTOL). Features lofted airframes, swept winglets, spinning instanced ducted fan blades, and low-altitude underside ground glow halos.
- **3 Marine Classes** (`MarineTrafficSystem.ts`): `cargo_ship` (modern raked hull, sloped bridge, hull light strips), `ferry` (glass-wrap hydrofoil catamaran shuttle), and `patrol_boat` (sleek hydrofoil interceptor).

### LOD Levels & Budgets
Traffic instancing (`TrafficManager.ts`) switches across 3 LOD tiers using distance hysteresis (`VEHICLE_BALANCE.lod`):
- **LOD 0** (`0–42m`): Full bevelled body, interior dash/yoke/seats, animated details, spinning wheels.
- **LOD 1** (`42–98m`): Simplified body, glass, light bars, merged static wheels.
- **LOD 2** (`98–215m`): Ultra-light silhouette hull + emissive bar proxy.
- **Hysteresis**: `4.5m`; hard cull beyond `215m`.
- Per-class triangle budgets live in `VEHICLE_LOD_BUDGETS` and are displayed live inside the **Developer Vehicle Showroom** (open `` ` `` → **2030 Vehicle Showroom**).

### Developer Vehicle Showroom
Accessible from the Developer Menu (`` ` `` key), `VehicleShowroomModal.tsx` renders any ground (19), flying (5), or marine (3) vehicle on a lit `RoomEnvironment` turntable with Day/Dusk/Night, Wireframe, LOD `0/1/2`, Doors/Canopy Open, Rain beading, Pause Spin, 8 paint swatches, class variants, triangle-budget check, and live Scale Audit pass/fail readout.

---

## 8. Camera (Unified Gameplay Chase Camera)

All gameplay camera modes are driven by a single zero-allocation controller (`src/game/camera/ThirdPersonCamera.ts`) with every tuning number stored in `src/game/camera/CameraBalanceConfig.ts`.

### Modes & Transitions
- **Unified modes**: `foot`, `flight`, `ground_vehicle` (all 19 ground classes), `transit` (bus, train, jet, helicopter), `customize`, and `cutscene`.
- **Scripted handoff**: Mission cutscenes, dialogue cameras, and choice-moment cameras take over completely via `CutsceneCameraOverride`. Returning control smoothly cubic-blends position, rotation, and FOV from the last scripted pose (never snaps). Enter/exit vehicle and cockpit transitions also blend smoothly.
- **View mode cycling (`C` / `Tab`)**: Cycles `Follow → Wide → Cockpit` while driving or riding transit. Auto-follow applies to Follow/Wide only; Cockpit stays fixed to the seat pose.

### Vehicle Chase Camera
- **Per-class auto-follow stiffness**: Heavy vehicles (`bus`, `transit_train`, `truck`, `sanitation_truck`, `firetruck`) swing slowly (`1.35–2.05`); mid-size (`sedan`, `suv`, `van`, `taxi`, `pickup`, `ambulance`) respond moderately (`2.7–3.6`); sport & nimble classes (`coupe`, `police`, `compact`, `motorbike`, `hover_scooter`) follow quickly (`4.4–6.4`).
- **Speed effects**: Tighter high-speed follow, slight vertical pitch drop, subtle trailing lag, wider pull-back for speed and large vehicles, and speed/boost FOV widening (when `fovEffects` is enabled).
- **Look-ahead & drift blend**: Blends heading toward velocity direction during slides/handbrake turns (capped per class) and steers look-ahead into corners (when `lookAhead` is enabled).
- **Reversing & flipped safety**: Reversing disables auto-spin behind the rear and pulls back slightly for visibility. Upside-down/steeply flipped vehicles keep the horizon upright and follow position cleanly.

### Flight & On-Foot Behavior
- **Flight**: Gentle trailing heading damping, boost tightening + FOV widening + subtle shake, hover-brake relaxation so players can look around freely while hovering, and smooth dive pitch tracking.
- **On foot**: Default behavior is unchanged (manual mouse look). Optional `Auto-Follow on Foot` (off by default) gently recentres behind forward movement outdoors and pauses in interiors or while crouching/stealth.

### Mouse Override, Recentre & Comfort Settings
- **Mouse override**: Any mouse or touch look movement pauses auto-follow immediately. After `recentreDelaySec` (default `1.5s`), follow eases back toward heading (faster at high speed, capped by max turn rate).
- **Recentre binding**: **`Middle Mouse`** smoothly swings the camera behind the current heading (conflict-free across desktop controls).
- **Respects sensitivity & invert**: Applies `mouseSensitivity` and `invertCameraY` across both mouse and touch input.
- **Collision safety**: Raycasts against buildings, clamps above ground/water, probes low ceilings/tunnels, pulls in fast (`26`), eases out smoothly (`9`), and clamps pitch/roll so the horizon never flips.
- **Persisted Comfort Settings** (`phonix_camera_comfort_v1`, Pause Menu → **Settings & Camera** and `P` Settings Drawer): Follow Strength (`off`/`low`/`normal`/`high`), FOV Effects, Camera Shake (`off`/`low`/`normal`), Camera Roll with Bank (default **off**), Auto-Follow on Foot (default **off**), Recentre Delay (`0.4–5.0s`), Look-Ahead, and a **Reduced Motion** preset.

### Developer Camera Debug (`DevMenuModal`, `` ` ``)
Displays live `mode`, `vehicleClass`, `viewMode`, `yaw error (°)`, `effective stiffness`, `FOV`, and `distance`, with toggles for **Auto-Follow**, **Target/Heading/Velocity Vectors**, **Collision Ray**, **Force Mode** (`Auto`/`Foot`/`Flight`/`Car`/`Ride`), and a live **Stiffness Override** slider.

---

## 9. City Locations Registry

> **Standing Rule**: Any location a mission uses must be built as a permanent part of the open world (unless it is inside KILLA Tower or underground and sealed off), added to this registry, and visible on the city map (`WorldRegions.ts` / `DISCOVERY_LOCATIONS`).

| Location | Rough Position | Description (2030 Visual Style) | Missions Using It |
| :--- | :--- | :--- | :--- |
| **KILLA Tower** | Central Core `(0, 0)` | 120-floor dark glass corporate monolith overlooking Meridian Core Plaza. | Mission 1 (Parts A & B), Mission 2 (Parts A & B) |
| **Founders Square** | Central Core `(0, -68)` | Public civic plaza at the foot of KILLA Tower (scorch crater persists post-Mission 2). | Mission 2 (Part B ending), Open World |
| **The Bay (Sapphire Bay)** | South / Southwest Coast `(-350..-740, 420..560)` | Coastal waterfront, Sapphire Harbor docks, Crescent Beachfront, hydrofoil ferry lanes. | Open World, Storm Drains shoreline |
| **Maglev Network** | Citywide Elevated Viaduct (Hub at `(100, -42)`) | Sleek white elevated maglev trains with glowing teal light strips sweeping around Meridian City. | Mission 4 (Parts A & B), Open World transit |
| **Meridian Arena** | North Downtown `(-62, -280)` | Giant illuminated circular stadium with sweeping holographic screens and news drone air lanes. | Mission 3 (Parts A & B: *Dead Air* / *Klaxon*) |
| **Lowell District Entrance** | West Central `(-194, 142)` | Street-level arch and heritage corridor leading southwest into the Lowell District. | Mission 5 (*Hollow City*) |
| **The Lowell District** | West-Southwest `(-328, 282)` (`136m × 136m`) | Older, lived-in 2030 neighborhood divided into **4 blocks** — **The Market** (covered glass/steel stalls, hanging lanterns, holo signs), **The Apartments** (mid-rise brick/stucco blocks, balconies, fire escapes, swaying laundry lines, 2030 laundromat, cafés with holographic menus), **The Park** (stone fountain, bandstand gazebo, community garden, benches, sleek elevated monorail stop), and **Clocktower Square**. | Open World (permanent), Mission 5 Part A (*Hollow City*) |
| **Lowell Clocktower** | Center of Clocktower Square `(-328, 282)` | Restored old stone clocktower rising `46m` above the Lowell rooftops with modern glass atrium strips, 4 animated illuminated clock faces, observation balcony (`y = 35.4m`), and copper-teal spire. | Open World (permanent), Mission 5 Part A (*Hollow City* ending) |
| **The Meridian Skyway** | East Downtown → Bayfront `(38, 29, 328)` | Permanent 12-lane elevated highway curving high above the city on tall concrete pillars, with holographic lane markers, overhead digital gantries, acoustic barriers, flying car lanes above, and a tunnel bored through a glass office tower. | Open World (permanent), Mission 6 Part A (*Zero Second*) |
| **Skyway Bridge** | Sapphire Bay `(-495, 31, 588)` | Long suspension bridge carrying the Meridian Skyway across Sapphire Bay with towering illuminated pylons and glowing cyan cables. | Open World (permanent), Mission 6 Part A (*Zero Second* ending) |
| **THE NEST** | Underground Line 4 Subway (sealed off) | Abandoned subway platform with rusted train car, warm industrial lamps, Mission Board, Upgrade Rig, and Files Terminal. | Post-Mission 2 Hub, Post-Mission 3 & 4 ally beats |
| **Underground Vault Station** | Subterranean Maglev Terminus (sealed off) | Reinforced concrete vault terminal lined with numbered circular vault doors and harsh overhead lighting. | Mission 4 (Part A end & Part B Location #1) |
| **Halcyon Tower** | East Downtown `(258, -48)` | Second tallest building in Meridian City (`192m`). Sleek 2030 glass curtain wall with teal/cyan neon corner strips, flat rooftop helipad, rooftop gardens, antenna arrays, floating holographic weather display, hanging window-washing rigs, and an adjacent upper-floor flying car lane. | Open World (permanent), Mission 4 Part B (Locations #2 & #4, defeat ending) |
| **The Storm Drains** | Bay Edge `(-318, 422)` | Huge concrete storm drain tunnel system under the city with a wide grated entrance at the bay edge. Shallow murky water floor, raised dry side ledges, rusted outflow pipes, hanging broken power cables, low ceiling (disables flight), dim yellow work lights, and timed electrified water hazards. | Open World (explorable first section), Mission 4 Part B (Location #3) |

---

## 10. Mission 4, Part B: Boss Fight — "BLINK" & Flashpoint

- **Trigger**: Continues directly from the end of Mission 4 Part A (replaces the old `"TO BE CONTINUED"` screen). Also directly jumpable via Developer Menu (`` ` `` → **Mission 4 · Part B** or any of the **5 fight locations**).
- **Boss & Combat Mechanics** (`Mission4PartBController.ts`):
  - Boss health bar labelled **`BLINK`** (`1000` HP).
  - Reuses `BlinkScarSystem` for teal rift ambushes, fast combos, and decoy tears.
  - Normal punches deal reduced damage (`0.22×`) unless Emily is recovering after a combo (`1.1×`); **Perfect Counters** deal heavy damage (`140` dmg); **Phoenix Cry (Slot 1)** staggers her for `2.2s` when hitting while visible.
- **The Travelling Fight**: Every `25s` (or right after a 3-scar combo), Emily grabs Phonix in a bright teal flash and teleports the fight to the next location in order (repeating), showing the location banner on arrival:
  1. **The Vault Station**: Vault train slides back and forth through the station.
  2. **Halcyon Tower Rooftop**: Strong crosswind pushes player; flying cars rush past beside the north/west roof edge.
  3. **The Storm Drains**: Shallow water slows movement; **flight disabled** due to low ceiling; broken cables electrify water sections on a timer (side ledges stay safe).
  4. **Face of Halcyon Tower**: Aerial battle beside the glass facade (flight auto-enabled); swinging window-washing rigs and bursting glass panes.
  5. **On Top of the Moving Vault Train**: Speeding roof combat with overhead beams and signs.
- **Final Phase (`<25%` HP)**: Emily panics and teleports every `2–3s` with a flickering **broken film reel glitch overlay** (flashes, scanline grain, vertical jitter, brief freeze frame) and spawns more decoy scars.
- **Defeat, D-12 File & Choice**:
  - Ends on **Halcyon Tower rooftop** at night. Emily kneels holding the crumpled file (`"Read it. Go on."`).
  - Redacted KILLA file close-up displays **`"SUBJECT 04. LINEAGE: DERIVED FROM DISCARD D-12."`**, unlocks **`kf-emily-d12`** in the Files Terminal, and sets story flag **`emilys_vault_data = true`**.
  - `EMILY`: `"We weren't the first, Phonix. We were just the first ones who looked good on TV."`
  - Reuses `BossChoiceOverlay` (Hold `E` Spare / Hold `Q` Absorb for `2.0s`):
    - **Spare**: Golden spark enters Phonix; Emily says `"Don't make it weird."` and stays at THE NEST.
    - **Absorb**: Emily turns to ash & dark red fire; crumpled burned file stays on the rooftop.
- **New Power — Flashpoint (Slot 2, Press `2`)**:
  - Short-range `~15m` blink in aim/movement direction using `CollisionWorld.raycastWorld` so it cannot pass through walls; leaves a flame explosion at the vanished spot.
  - **Resonance** (spared): Teal & gold flames, `3.5s` cooldown, knocks back & stuns enemies.
  - **Scorched** (absorbed): Dark red flames, `7.5s` cooldown, much bigger radius & heavy damage.
  - First unlock banner: **`"FLASHPOINT UNLOCKED: Press 2."`**
- **Completion & World State**:
  - Shows **`"MISSION 4: BLINKSTORM - COMPLETE"`** summary (time, perfect counters, choice made) and returns the player to **Halcyon Tower rooftop**.
  - City billboards and news ticker update to **`"BLINK DEFEATED. KILLA VAULT NETWORK SECURE."`**
- **Hideout After Blinkstorm (`HalesHideoutBuilder.ts`)**:
  - **Emily Spared**: Blinks between 3 spots (rusted subway car roof, KILLA monitors, pipe near ceiling). Talking (`E`) cycles `"Nice place. Smells like a basement..."`, `"D-12. That's all I am to them..."`, and (if Drake was also spared) `"Drake keeps trying to write me a song... It's all mime."`
  - **Emily Absorbed**: Talking to Hale plays `"She was looking for her file..."` / `"I could have just told her."`
  - **Either outcome**: Hale also adds `"D-12. I... I need some time before we talk about that."`

---

## 11. Mission 5, Part A: "HOLLOW CITY" & Reusable Stealth System

- **Permanent Location (`src/game/world/LowellDistrictBuilder.ts`)**:
  - Built permanently into the flat urban pad in `TerrainHeight.ts` (`x: [-396..-260], z: [214..350]`, cleared of coastal bluff trees), registered in `WorldRegions.ts` as `loc-lowell-district` and `loc-lowell-clocktower`.
  - Divided into 4 distinct blocks: **The Market**, **The Apartments**, **The Park**, and **Clocktower Square** (crowned by the restored **Lowell Clocktower**).
- **Reusable Stealth System (`src/game/mission/StealthSystem.ts`)**:
  - Synchronized entranced civilians (shared master blink/sweep/patrol clock, glowing purple eyes).
  - Soft purple ground **vision cones** plus slanted upward cones for balcony/rooftop watchers; raycast line-of-sight occlusion (`CollisionWorld.raycastWorld`) and overhead stealth cover zones (covered market canopy, bandstand roof).
  - Billboard detection bars hovering above spotted civilians; nearby entranced civilians converge together when spotted to **grab & hold** Phonix without dealing damage (repeatedly tap **`E`** to gently pull free).
  - District **Alert Meter** (`0–100%`) rises when spotted/grabbed and slowly decays (`2.6/s`). Reaching `100%` triggers fail state (`"OVERWHELMED — KAI TOOK CONTROL"`) and restarts at the last checkpoint.
  - **Throwable Distractions**: small cans, bottles, and rocks scattered through each block. Press `E` to pick up, Left Click / `E` to throw; landing emits a visible sound ring that forces nearby civilians to turn toward the noise together.
  - **Hostage Rule**: `checkPlayerAttackHitsCivilian(...)` is enforced across punches, explosions, Phoenix Cry, and Flashpoint. Harming any civilian fails immediately with **`"YOU HURT A HOSTAGE"`** and restarts from the last checkpoint.
- **Psychic Relay Nodes & Pylons (`src/game/mission/Mission5PartAController.ts`)**:
  - Shimmering **purple dome** (`LOWELL_DOME_MAX_Y = 42m`) caps flight below the rooftops; purple haze covers each block until freed.
  - 4 **Psychic Relay Nodes** (Market center, Apartment courtyard, under Park bandstand, Clocktower base), each shielded by **3 hidden Pylons** linked by glowing purple ground cables (`TubeGeometry`). Destroying all 3 pylons drops the shield; destroying the node ripples a warm wave of light outward, lifts that block's haze, removes vision cones, and collapses/frees its civilians (who sit up confused with lines like `"Where am I?"`, `"Why am I holding a broom?"`, `"My head..."`).
- **Compromised Hale & Kai's Whispers**:
  - After freeing the **2nd block**, Hale's comms go silent with heavy static for `10s`, then return still labelled **`HALE`** with her color shifting smoothly from green (`#4ade80`) to purple (`#a855f7`) while giving deceptive decoy markers into crowds.
  - Walking into a false marker triggers `"You trusted her..."`; ignoring her to free a real node triggers `"Clever. You stopped listening..."`.
  - Kai whispers his 4 lines through crowds as Phonix passes near entranced civilians.
- **Ending & Checkpoints**:
  - Freeing **Clocktower Square (4/4)** bursts real Hale back through in green, freezes every civilian toward Phonix, reveals **Kai** atop the **Lowell Clocktower**, floods the screen in purple light into flame, and hands off directly into **Mission 5, Part B: "THE MINDSCAPE"**.
  - Checkpoints (`StorySave.ts`): `mission5_part_a_intro`, `mission5_part_a_b1`, `mission5_part_a_b2`, `mission5_part_a_b3`.
  - Developer Menu (`` ` ``): includes **Mission 5 · Part A** jump plus instant free buttons for all 4 blocks (**Market**, **Apartments**, **Park**, **Clocktower Square**).

---

## 12. Mission 5, Part B: "THE MINDSCAPE" & Ember Link

- **Direct Handoff (`Mission5PartAController.ts` → `Mission5PartBController.ts`)**:
  - Finishing Part A's `ending_flood` fires `onHandOffToPartB({ timesSpotted, blocksFreed })`, launching straight into the isolated **Mindscape** dream arena (`MINDSCAPE_ORIGIN = (0, 120, -16000)`).
- **Setting — The Mindscape**:
  - Burning, shifting dream version of KILLA Tower from Mission 1: tilted Lab 7 containment tank, twisted lab corridor arches, shattered overhead atrium ring, and drifting floor slabs suspended in a dark void.
  - Slow, silent dual-color flames: Phonix orange (`0xff7b00`) and Kai purple (`0xa855f7`), drifting void embers, muffled audio (`sound.setMuffled(true)`), subtle heartbeat camera pulse, and dreamlike floaty gravity between jumps.
  - Opening line (Kai invisible): **`KAI`**: `"Let's see what they put inside you."`
- **The 5 Stolen Memory Fragments**:
  - Translucent glowing scenes that flicker into existence along the dream corridor, play briefly, then fade:
    1. **A Child's Birthday Party** (warm yellow table, cake with lit candles, balloons, child silhouettes) → `PHONIX`: `"I've never been to a birthday party."`
    2. **A Mother's Face** (enormous soft warm silhouette looking down) → `PHONIX`: `"I don't have a mother."`
    3. **The Tanks** (rows of cold green glowing tanks with small floating shapes) → `KAI`: `"These aren't yours. Whose are these?"`
    4. **Screaming** (crimson screen distortion overlay + heavy camera shake).
    5. **Cold** (pale blue frost vignette creeping across screen edges) → `KAI`: `"What are you? You're not new. You're stitched together from everything they threw away."`
- **Boss Fight — `MARIONETTE` (`1000` HP)**:
  - Wide circular arena ringed by orange and purple flames. Purple-tinted glass copies of Phonix fight in unison.
  - **The Tell**: Every copy attacks together except the real Kai, who **hesitates `0.42s` before every attack** (and lags `0.38s` behind player motion in Phase 3).
  - Hitting a fake shatters it like glass and Kai immediately spawns a replacement. Hitting the real Kai deals heavy damage, briefly reveals his long purple coat figure, then scatters and reshuffles the copies.
  - **Phases**:
    - Phase 1 (`100–66%`): 3 copies. `"Look at them. They all have your face. Which one is real?"`
    - Phase 2 (`66–33%`): 5 copies + circular arena breaks into floating wedge pieces. `"I can hear them in here, Phonix. Dozens of them. They're all so young."`
    - Phase 3 (`33–0%`): 8 copies mirroring player movement in real time (real Kai lags behind). `"You hesitate too, you know. Just like me."`
- **Clocktower Defeat & The Choice**:
  - On defeat, the Mindscape shatters like glass (white/purple flash) and returns Phonix and Kai to the top of **Lowell Clocktower** at night (`(-328, 35.4, 282)`).
  - `KAI`: `"I've been inside ten thousand heads. Yours is the first one that was crowded."` / `"There were children in there, Phonix. Whatever you are, they built you out of children."`
  - Reuses `BossChoiceOverlay` (Hold `E` Spare / Hold `Q` Absorb for `2.0s`):
    - **Spare**: Golden spark enters Phonix; `KAI`: `"...Thank you. I don't know what to do with that."` Kai stays at THE NEST.
    - **Absorb**: Kai turns to ash and dark red fire flowing into Phonix.
- **New Power — `EMBER LINK` (Slot 3, Press `3`, `HeroPowerSystem.ts`)**:
  - Aim at an enemy and press `3` to seize control so it glows with fire and attacks its nearest ally.
  - **Resonance (spared)**: Purple & gold fire, `9.5s` duration (`8.0s` CD), releases target dazed and unharmed, AND carries `calmsCreatures = true` to calm frightened/enraged creatures (for future Discards).
  - **Scorched (absorbed)**: Dark red fire, `5.0s` duration (`10.5s` CD), explodes in damaging dark red flame (`85` dmg, `7.5m` radius) when it ends.
  - Unlock banner: **`"EMBER LINK UNLOCKED: Press 3 while aiming at an enemy."`**
- **Completion & Permanent World State**:
  - Displays **`"MISSION 5: HOLLOW CITY - COMPLETE"`** (time, times spotted, blocks freed, choice) and returns player to the top of **Lowell Clocktower** in open world.
  - Lowell District permanently returns to normal with strolling recovered civilians (`LowellDistrictBuilder.setRecoveredCiviliansVisible(true)`).
  - Billboards and news ticker update to **`"MARIONETTE DEFEATED. LOWELL DISTRICT RESIDENTS RECOVERING."`**
- **Hideout After Hollow City (`HalesHideoutBuilder.ts`)**:
  - **Hale first visit** (either choice): `"He had my voice..."` → `PHONIX`: `"A birthday party. A mother. Tanks."` → `HALE`: `"...Not yet. Please. I'll tell you, I promise. Just not yet."`
  - **Kai Spared**: Sits cross-legged on platform edge (`talk_kai`) cycling 3 lines (`"I owe Lena an apology..."`, `"I stopped reading minds for a while..."`, `"Those children in your head..."`).
  - **Kai Absorbed**: Hale reflects (`"He was the cleverest of them..."` / `"I wonder what he saw at the end."`).
- **Checkpoints & Dev Menu**:
  - Checkpoints (`StorySave.ts`): `mission5_part_b_mindscape`, `mission5_part_b_boss`, `mission5_part_b_defeat`.
  - Developer Menu (`` ` ``): **`Mission 5 · Part B`** (`mission5_part_b`) and **`M5B · Marionette Boss`** (`mission5_part_b_boss`).

---

## 13. The Meridian Skyway, KILLA Hunter Drones & Mission 6, Part A: "ZERO SECOND"

### Permanent Location — The Meridian Skyway & Skyway Bridge (`src/game/world/MeridianSkywayBuilder.ts`)
- **Expanded 12-Lane Elevated Highway**: Curves high above Meridian City from East Downtown (`(248, 23.5, 168)`) past the existing Skyway On-Ramp (`(38, 29, 328)`), through a **tunnel bored straight through a tall glass office tower** (`t ∈ [0.435, 0.535]`), and out across **Sapphire Bay** on the suspension **Skyway Bridge** (`t ∈ [0.58, 0.96]`, towering illuminated pylons & glowing cyan cables) to the west headland (`(-752, 24, 686)`).
- **2030 Details**: Glowing holographic lane markers, overhead digital gantry signs, sleek modern curved streetlights, translucent acoustic sound barriers, and tall twin concrete pillars grounded to terrain.
- **Performance Rules Compliance**: Zero extra `PointLight`s; instanced pillars, sound barriers, streetlights, lane dashes, bridge suspenders, `68` bidirectional road vehicles, and `28` elevated flying-car lane vehicles with **distance-throttled simulation** and `NightGlowPool` accents.
- **Map & Registry**: Registered in `DISCOVERY_LOCATIONS` (`loc-meridian-skyway`, `loc-skyway-bridge`) and `SUB_DISTRICT_ZONES` (`meridian-skyway`).

### Reusable Enemy System — KILLA Hunter Drones (`src/game/enemies/KillaHunterDrones.ts`)
- Sleek fast black drones with a single glowing red eye, red flank light strips, and hexagonal energy shields flying in packs of 3–5.
- **Lock-On Beam**: Traces player with a thin red targeting line for `1.0s`, then fires a heavy beam. Breaking line of sight or dashing cancels the lock.
- **Power Interactions**: Normal punches are blocked by shields; **Phoenix Cry (`1`)** shatters shields and staggers; **Flashpoint (`2`)** blasts through shields; **Ember Link (`3`)** converts a drone to fight its pack.
- **Destruction**: Explodes and tumbles down onto the Skyway deck.

### Mission 6, Part A: "ZERO SECOND" (`src/game/mission/Mission6PartAController.ts`)
- **Trigger**: Entering the `ZERO SECOND` beacon at the Skyway on-ramp (`(38, 0.28, 288)`) or Developer Menu (`` ` `` → **Mission 6 · Part A**).
- **Intro Cutscene**: Hale comms briefing, armored white-and-red KILLA convoy (4 trucks + escorts), and Brian streaking past waving beside the lead truck (`"New kid! You want in? It's a race. I'm winning."`).
- **The Chase & Hunter Drones**: High-speed flight along the Skyway weaving between traffic, overturned cars, explosions, fireballs, frozen-capable sparks, ramming escort cars, and KILLA Hunter Drone packs (first appearance Hale comms warning).
- **Brian's Time Freezes**: Every `~30s`, Brian freezes time for `4s` — yellow tint, ticking clock (`playClockTick()`), silence (`setTimeFrozenSound(true)`), frozen vehicles/explosions/sparks/drones, slow-motion player movement (`0.24×`), Brian zipping around with after-images performing scripted mischief (push car, turn drone, steal item, ruffle hair) and rotating his 4 lines before time snaps back with roaring sound.
- **The Convoy & Skyway Bridge Ending**: Rip open rear doors on each truck (**hold `E`**), knock out KILLA guards inside, and inspect locked cases. After 3 decoys (each with Brian's reaction line), the convoy speeds onto the **Skyway Bridge**. Ripping open the lead truck freezes time — Brian holds the glowing `"DISCARD PROGRAM: MASTER RECORDS"` drive, delivers his closing lines, vanishes, time snaps back, and cuts to black with **`"TO BE CONTINUED"`**.
- **Checkpoints (`StorySave.ts`)**: `mission6_part_a_intro`, `mission6_part_a_convoy`, `mission6_part_a_t1`, `mission6_part_a_t2`, `mission6_part_a_t3`.

---

## 14. PHONIX Starting Kit, Enemy Properties, Event Hooks & Training Yard

### Starting Kit Moveset (`CombatSystem.ts`, `StartingKitSystem.ts`, `PlayerController.ts`)
1. **5-Hit Combo (`LMB`)**: Hits 1–3 chain freely; hits 4–5 unlock inside a glowing timing window after hits 3 and 4, ending in the **Ember Finisher** (hit-pause, shock ring, burn DOT, heavy break).
2. **Blaze Fist (`Hold LMB ~1s`)**: Charged fire punch that breaks enemy `armor` and `guard`; boosted `1.55×` when **Dive Charged**.
3. **Quake (`X`)**: Radial stun ring (`8.5m` normal / `13.5m` dive-boosted). Also stuns nearby Mission 6 Hunter Drones and respects Lowell District civilian hostage safety.
4. **Grab & Throw (`RMB` grab / `LMB` throw / `Hold E` pin)**: Grabs enemies, cars, lampposts, or heavy debris. Holding an enemy uses them as a **human shield** against incoming projectiles; throwing applies non-lethal stun; holding `E` pins non-lethally.
5. **Flame Dash (`Shift`)**: Leaves a pooled 2s damaging fire trail (`32` flat planes), cancels attacks, and dodges Emily's Blink Scars.
6. **Spark Burst (`R` tap/hold)**: Pooled quick or charged fire bolts (`20` spheres) that damage enemies/drones and activate `SparkTarget` beacons & switches.
7. **Guard Burn (`Hold Q`)**: `0.2s` perfect parry window negates damage, burns and staggers the attacker, and emits `'parry'`; sustained block drains stamina and `guardMeter`.
8. **Heat Sight (`V`)**: Lightweight warm radial overlay + zero-allocation projected markers for enemy weak points, hidden enemies, people in danger, and glowing Mission 6 Hunter Drone trails (`KillaHunterDrones.setHeatSightActive`).
9. **Flight Tricks (`PlayerController.ts`)**: Double-tap `A`/`D` **Wing Roll** dodge, **Hover-Brake** damped stop, **Ledge Grab** with `Space` pop-up, and **Dive** (`C` when fast/high > `7m`) that charges the next Blaze Fist or Quake.

### Enemy Properties (`EnemyEntity.ts`)
- Added `armor` / `maxArmor`, `guardActive`, `shieldActive`, `weakPointOffset`, `grabbable`, `isHidden`, `isDiscardPlaceholder`, `burnTimer` (DOT), and `nonLethalThrowFlag` (non-lethal knockout).
- Guards are never killed and civilians are never harmed; Lowell District (`Mission5PartAController.applyPlayerAttackAt`) flags hostage damage on all new attacks.

### Event Hooks (`src/game/combat/CombatEvents.ts`)
- Singleton `combatEvents` (`CombatEventBus`) emits `'damage_dealt'`, `'combo_hit'`, `'parry'`, and `'civilian_saved'` — **no Ember gauge yet**.
- Singleton `moveUnlocks` tracks per-move unlock flags (`ALL_MOVE_IDS`, all enabled by default; Dev Menu toggle calls `unlockAll()`).

### Training Yard & Dev Menu Toggles (`src/game/world/TrainingYardBuilder.ts`, `DevMenuModal.tsx`)
- Isolated flat grid arena at `(0, 0, -22000)` reachable **only via the Developer Menu** (`` ` `` → **Training Yard**), using zero extra `PointLight`s.
- Includes 5 dummies (`unarmored`, `armored`, `shielded`, `attacking`, `hidden`), a "person in danger" Heat Sight marker, throwables (crates, parked car, lampposts), 2 Spark Burst beacons, 1 switch + sliding gate, low ledge (`4.2m`), and tall dive tower (`18m`).
- Dev Menu toggles: **Infinite HP**, **Unlock All Moves**, and **Show Hitboxes** (pooled wireframe boxes).

---

## 15. Choice Moment Framework, Boss Reactions, Counters & Foreshadowing (Canon Refit)

### Reusable Choice Moment Framework (`BossChoiceOverlay.tsx`, `BossReactionsContent.ts`)
- Every boss choice locks combat, triggers slow-motion (`BALANCE.choiceMoment.slowMoScale = 0.14`), moves the camera close, and displays the warm gold / deep red split tone (**zero CSS `backdrop-blur`**).
- **No timer**: releasing early cancels progress so the player can change their mind. Spare = **`E`** (or clicking 6 strings for Kai); Absorb = **`Q`**.
- Saves permanently in `bossOrder` and records a `reputationEvent` (`witnessType`: `'live_broadcast' | 'crowd' | 'camera' | 'unseen'`, with weight from `BALANCE.choiceMoment.witnessWeights`). Reputation meter UI is intentionally deferred.

### Boss Reaction Lines & 50% HP Counter Phases (`BossReactionsContent.ts`)
- Later bosses open with a canon line reacting to the previous defeated hero and outcome (**Mark** lines intentionally empty for now).
- Difficulty scales by `bossOrder.length` via `getBossDifficultyScale()`.
- At `<= 50%` HP (`BALANCE.bossCounters.triggerHealthRatio`), bosses activate a counter keyed to the previous hero:
  - **Drake (`drake_sound_rings` / `drake_anti_control`)**: Sweeping pooled arena floor shockwave rings; screams shatter mind control.
  - **Emily (`emily_blink_dodge_sound` / `emily_blink_dodge_link`)**: Blink-dodges sonic blasts and Ember Link locks.
  - **Kai (`kai_deaf_copies` / `kai_pullback_lattice`)**: Mirror copies go deaf to sonic blasts; violet pullback lattice snaps teleporting attackers back to origin.

### Mission-by-Mission Canon Additions
- **Mission 3 — *The Last Note* (`Mission3PartAController.ts` / `Mission3PartBController.ts`)**:
  - After destroying the 2nd amplifier tower, arena power cuts out with emergency guide lights and GENESIS/Hale foreshadowing scaled `1–4`.
  - Permanent under-stage service shaft sealed with hazard tape, a moving shadow (L3+), and fresh scratch marks revealed only under **Heat Sight (`V`)**.
  - Choice Moment *The Last Note* displays a glowing red **`LIVE`** badge (`live_broadcast`, weight `1.0`).
- **Mission 4 — *The File* (`Mission4PartAController.ts` / `Mission4PartBController.ts`, `HalesHideoutBuilder.ts`)**:
  - Vault Car #04 terminal (`Press E`) reveals a GENESIS log scaled `1–4` with Hale going quiet (`"Keep moving."`).
  - Sealed Car #02 labeled **`D-00`** features frosted glass with inner scratch marks (`HALE: "That car isn't on the manifest."`).
  - Choice Moment *The File* (`camera`, weight `0.55`). Sparing Emily leaves a permanent pulsing teal **blink scar** on a wall of **THE NEST** (`emilyNestScar: true`).
- **Mission 5 — Fake Hale, Passphrase (`H`) & *The Strings* (`Mission5PartAController.ts` / `Mission5PartBController.ts`)**:
  - Fake Hale's name and text remain green (`#4ade80`); **only the comms icon shifts** `amber → violet → dark`. Real Hale carries subtle low-pass WebAudio train rumble; fake channel is dead silent and opens with `"Subject 07? Sorry, lost you there..."`.
  - Pressing **`H`** asks `"What's painted on the platform wall?"` (hinted once on THE NEST Mission Board): real reply `"A phoenix. Good. Keep asking."`; fake Hale stalls `1.6s` in silence before Kai drops the act (sets `hollowCityPassphraseBonus: true` if tested before following a false route).
  - Part B adds `"There's someone else in here with you..."` and a 6th quiet repeating **hand-on-glass** memory scaled `1–4`, plus *The Strings* (`unseen`, weight `0.15`) with **6 clickable strings** to spare Kai (`cutString(index)`).
- **Mission 6, Part A — GENESIS Foreshadowing (`Mission6PartAController.ts`)**:
  - Self-driving KILLA trucks brake cleanly to yield on approach; holographic dashboard displays **`"Route cleared. You're welcome."`** (scaled `1–4`).
  - Convoy manifest ends with **`"Vessel compatibility: confirmed."`** (`mission6ConvoyManifestNote`).
  - During Brian's time freezes, a hunched figure stands in a shadowed tunnel mouth under the Skyway and is the **only thing slowly turning its head**, disappearing when time resumes.

### New Save Data Fields (`StorySave.ts`, `powerMigrationVersion: 4`)
- `reputationEvents`: `ReputationEventRecord[]` (`{ id, heroId, outcome, witnessType, witnessWeight, timestamp }`)
- `emilyNestScar`: `boolean`
- `hollowCityPassphraseBonus`: `boolean`
- `mission6ConvoyManifestNote`: `string | null`

### Developer Menu (`DevMenuModal.tsx`, `` ` ``)
- Added controls to **Trigger Choice Moment** (*Last Note* / *The File* / *Strings*), **Trigger Foreshadowing** (`M3`–`M6` at `L1`–`L4`), **Jump to M5 Fake Hale**, and launch the **Boss Sandbox** (choose Boss, Previous Boss, and Previous Choice).

---

## 16. Sungaze Eye Beams (`SungazeSystem.ts`, `BALANCE.sungaze`)

### Controls
- **`Z`**: Sungaze — **Tap** for **Pinpoint**, **Hold** (`0.5s` charge) for **Sunbeam**, **Hold `3s` while flying outdoors** for **Daybreak**.
- **`N`**: Nano-Medkit (rebound from `Z` so `Z` has zero conflicts in any context). Pause Menu Controls reference updated.

### Heat Meter & Overheat
- Separate SVG arc around the crosshair (does not touch the Ember gauge). No CSS `backdrop-blur`.
- Cools when not firing. At `100%` Heat, **OVERHEAT** locks Sungaze for `3s` with eye steam, hissing audio, and recovers to `50%`.
- During **Burnout**, max Heat capacity drops by `25%` (shorter arc).

### Three Forms & Safety Rules
1. **Pinpoint (tap `Z`)**: Thin instant laser along the crosshair. Cuts cables, melts locks, ignites fuses, lights beacons/triggers switches, and burns thin cover.
2. **Sunbeam (hold `Z`, `0.5s` charge)**: Sustained beam that melts enemy armor and knocks guards out non-lethally. Does **not** break Hunter Drone shields.
3. **Daybreak (hold `Z` `3s` while flying outdoors)**: `20%` slow-mo for `1s`, wide cinematic camera, breaks armor and Hunter Drone shields, `45s` cooldown; blocked indoors, inside tunnels, or under low ceilings.
- **Flare Time**: Beams fired during slow-mo leave pooled hanging light lines.
- **Civilians**: Never harms civilians; immediately stops with **`"BEAM CUT OFF"`** (safe in Lowell District Mission 5A).
- **Mark Boss Fight (Mission 2A)**: Brief `~0.2s` stagger only; never opens him up; HP floor `>= 75%`.
- **Visuals & Audio**: Zero new real-time lights (pooled additive beams, scorch decals, steam sprites, shockwave rings, eye glow). Procedural Web Audio synths for Pinpoint, rising charge hum, Sunbeam loop, Daybreak boom + echo, and overheat hiss.

### Mission 1 Unlocks & Training Yard
- **Mission 1A (`Mission1PartAController.ts`)**: Unlocks `sungaze_pinpoint` + `sungaze_sunbeam` after entering Lab 12 (locked shutter with glass window and glowing keypad lock behind it; prompt `"SUNGAZE: Tap Z for a precise beam. Hold Z for a sustained beam."`; armored guards follow).
- **Mission 1B (`Mission1PartBController.ts`)**: Optional non-forced `sungaze_daybreak` unlock after the falling-glass section (`"DAYBREAK: Hold Z while flying for 3 seconds."`). Both respect `moveUnlocks` and `showTutorialPrompts`.
- **Training Yard (`TrainingYardBuilder.ts`)**: East-side Sungaze Testing Station with keypad lock + shutter, thin cable, fuse, thin cover wall, 3 armored dummies, and 3 safe civilian rigs (`"CIVILIANS · BEAM CUT OFF"`).

### Upgrade Station & Save Data (`StorySave.ts`, `powerMigrationVersion: 5`)
- Three new 3-level Kindling upgrade tracks:
  - `sungaze_heat_capacity` — larger Heat meter capacity
  - `sungaze_heat_recovery` — faster cooling & shorter overheat lock recovery
  - `sungaze_daybreak_cooldown` — shorter Daybreak cooldown
- Bumped `powerMigrationVersion` from `4` → `5` and merged default `0` levels for the 3 new keys under `upgrades`.

### Developer Menu
- Added **Sungaze (Z)** controls: **Infinite Heat**, **Instant Overheat**, **Trigger Daybreak**, individual **Pinpoint / Sunbeam / Daybreak** unlock toggles, and **Heat Values** numeric readout toggle.

---

## 17. Meridian Skyway & Skyway Bridge Repair Pass

> **Standing Structural Rule:** Any new road, bridge or walkway must be defined as route data first, and collision is generated from it.

### Single Source of Truth (`src/game/world/SkywayRoute.ts`)
- `SHARED_SKYWAY_ROUTE` defines the Meridian Skyway and Skyway Bridge as 11 ordered route segments (`seg-0-onramp` through `seg-10-bridge-west`: ramp, curves, straights, bored office tower tunnel, and bridge spans), each carrying start/end points, optional control points, width (`42m`, 12 ground lanes), banking, and 6 flying-car lanes.
- `validateAndSnapSkywayRoute()` checks every consecutive segment junction against `SKYWAY_SNAP_TOLERANCE` (`0.1` units) and auto-snaps misaligned start points. All 11 built-in segments share exact start/end endpoints (`0` initial disconnections).
- Visible deck ribbons, oriented collision slabs, barriers, pillars, lane markers, gantries, tunnel bore, bridge towers, anchors, ground traffic lanes, flying-car lanes, and corridor checks are all generated directly from `SHARED_SKYWAY_ROUTE`.
- `MeridianSkywayBuilder.ts` re-exports `SKYWAY_TUNNEL_T_START/END`, `SKYWAY_BRIDGE_T_START/END`, and `SKYWAY_TOWER_1/2_T` from `SHARED_SKYWAY_ROUTE` so Missions 6A and 6B stay aligned automatically.

### Clearance Corridor Rule
- Corridor volume: road width (`42m`) + `6m` margin each side (`27m` half-width total) and `15m` vertical clearance above the deck (`17.5m` inside the bored office tower tunnel).
- `ChunkRecipe.ts` checks `isPointInSkywayCorridor()` inside `isBlockedPlacement()` so streamed city buildings, props, and trees cannot spawn inside the corridor.
- On startup (and when running the Dev Menu validator), `MeridianSkywayBuilder.validateAndClearCorridor(true)` scans existing colliders: Skyway-owned objects, flat ground pads, and the bored office tower's outer podium/upper storeys are exempt; movable props/billboards/lights overlapping the corridor are shifted outward, and larger blockers have their colliders disabled and flagged in the validation report.

### Solid Collision & Anti-Tunneling (`CollisionWorld.ts`, `PlayerController.ts`)
- Walkable Skyway tags registered in `WALKABLE_GROUND_TAGS`: `'skyway'`, `'skyway-deck'`, `'skyway-barrier'`, `'skyway-tunnel-floor'`, `'skyway-tunnel-roof'`, `'skyway-tower'`, `'skyway-anchor'`, and `'skyway-vehicle'`.
- `CollisionWorld` supports yaw-oriented boxes (`addOrientedBox`, `updateOrientedBox`, exact local-XZ OBB push-out in `resolveCharacter`, and `findGroundHeight` skipping `ignoreForGround` boxes).
- Deck collision consists of `76` overlapped `3.0m`-thick oriented slabs (`SKYWAY_DECK_COLLIDER_THICKNESS = 3.0`) matching road curve and slope.
- Solid colliders also cover edge barriers (`2.65m` tall, fly-overable), central median, lampposts, gantry legs/beams, bored tunnel floor/walls/ceiling, bridge towers, cable anchors, and thin forgiving flight-only cables (`ignoreForGround: true`).
- `PlayerController` caps downward fall/dive speed (`-30 m/s`), uses `12` swept substeps per frame for both flight and ground movement, and invokes `skywaySafetyNet` right after resolution to snap the player back onto the deck and log if a downward deck crossing ever slips through.

### Distance-Simulated Traffic (`MeridianSkywayBuilder.ts`)
- Ground cars and trucks within `NEAR_TRAFFIC_SIM_DIST` (`145m`) run active oriented box colliders (`skyway-vehicle`), follow the canonical 12-lane route offsets, keep safe gaps (`12m`), brake/change lanes around stopped cars and `setBlockedZones()` wreckage, and carry the player when standing on roofs.
- Colliding with moving traffic bounces PHONIX and deals damage (`6` for cars, `16` for trucks); elevated flying-car bumps bounce PHONIX damage-free.
- Players can grab nearby Skyway traffic vehicles (right-click) and throw them (left-click) as pooled physical projectiles that deal impact damage, despawn after `4.5s`, and respawn further back along the lane.

### Debug Tools (Dev Menu & Perf Overlay)
- **Top-right F3 Perf Panel (`GameHUD.tsx`)**: Displays compact `SKY <vehicles>v/<colliders>c` counter.
- **Dev Menu → Skyway Repair & Debug (`DevMenuModal.tsx`)**:
  - **Show collision** toggle (`CollisionDebugRenderer.ts` pooled `LineSegments` wireframes: green road/deck, blue vehicles, yellow props/gantries, red validator issues).
  - **Skyway validator** button (re-runs connection + corridor audit + permanent landmark audit, highlights problems in red in 3D, prints counts and locations).
  - **Teleport to Skyway segment N** & **Bridge middle** quick warps.
  - **Fall-through test** (drops PHONIX from `+26m` onto the bridge deck and reports `PASS`/`FAIL`).
  - **Traffic density** slider (`0%–150%`).

### Known issues
- Permanent landmark collision audit (`src/game/world/LandmarkCollisionAudit.ts`) runs automatically on startup and on Dev Menu validator runs across **Maglev Track**, **Lowell District**, **Halcyon Tower**, **Meridian Arena**, and **Founders Square** to flag any elevated slabs thinner than `1.0m` or overlapping static building boxes. Because the audit inspects live world colliders at runtime, check the Dev Menu validator list or browser console `[LandmarkAudit]` output for any flagged items in those landmarks; converting those landmarks to the route-data-first architecture is left for a dedicated future pass if any items appear.

---

## 18. World Layout Pass & Master Plan (`WORLD_PLAN.md`, `src/game/world/WorldPlan.ts`)

> **Standing Expansion Rules:** See `WORLD_PLAN.md` for full specifications.
> 1. Every new location must be assigned to a district (or reserved plot) in `WORLD_PLAN.md` and `WorldPlan.ts` **before** it is built.
> 2. Every new road, bridge, or ramp must connect to an existing `PHONIX_ROAD_GRAPH` node — zero isolated islands or unmarked dead ends.
> 3. New content must match its district's height range, density, palette, and ambient mood.
> 4. Keep `CHUNK_SIZE = 256` and never place tall buildings inside the Skyway clearance corridor.
> 5. Every new district needs one distant low-poly silhouette registered in `WORLD_DISTRICTS` (zero extra real-time lights).
> 6. Run the **World Validator** (Dev Menu → `Run world validator`) after adding any road, landmark, or anchor.

### Playable World Expansion
- **Dimensions**: Expanded from `4480m × 4480m` (`±2240m`, `20.07 km²`) to **`7680m × 7680m` (`±3840m`, `58.98 km²`)** — **`~2.94×` larger in area** — synced across `WORLD_MASTER_BOUNDS` (`WorldPlan.ts`) and `WORLD_COUNTRY_BOUNDS` (`WorldRegions.ts`).
- **Natural World Border**: Extended southern/western ocean plane (`±7200m`), low-contrast outer wasteland skirt, and northern alpine mountain ridge ring (zero invisible-wall voids, zero extra real-time lights).
- **Highlands Added (`TerrainHeight.ts`)**: Elevated **Observatory Hill** (`(-120, -1920)`, crest `~64m`) and **Highfall Reservoir & Dam** (`(1800, -1800)`, plateau `~42m`) plus outer northern mountain rim approaching `z = -3720`. Existing downtown, industrial, Lowell, commercial, and airport cores remain flat.

### Districts, Blending & Landmarks
- **`15` Active Districts** + **`9` Reserved Future-Expansion Districts** (`Apex Heights`, `Observatory Hill`, `Highfall Reservoir & Dam`, `The Foundry`, `The Static`, `The Cinders`, `Drift Island`, `Salt Flats & Cold Harbor`, `Saint Elias Medical`) defined in `WorldPlan.ts`.
- **Smooth Transition Blending (`150–250m`)**: `sampleBlendedDistrictStyle()` smoothly blends building height ranges, density, and wall/roof/accent palettes across adjacent district borders.
- **Distant Silhouettes & Expansion Gates (`WorldLandmarkSilhouettes.ts`)**: Always-visible low-poly silhouettes for every active landmark and reserved placeholder, plus striped amber **`FUTURE EXPANSION`** barrier gates at all 9 reserved road spurs.
- **District Entry Banners**: Extended in `PhonixEngine.ts` to trigger for every district in `WORLD_DISTRICTS` while keeping the 4 canon boss district colors (`#a855f7`, `#8b5cf6`, `#14b8a6`, `#facc15`).

### Unified Road Graph (`RoadGraph.ts`)
- Connected the repaired `SkywayRoute.ts` endpoints directly into `PHONIX_ROAD_GRAPH` via `9` new Skyway/bridge/bayfront nodes and `12` connecting edges (Eastgate on-ramp merge, main spans, bored tunnel, bridge West Headland approach at `(-752, 24, 686)`, toll plaza, and coastal waterfront ring), while keeping `SkywayRoute.ts` deck/collision/traffic untouched.
- Added `9` `futureExpansion` terminus nodes & spur avenues ending at marked barrier gates.
- Exported `validateRoadGraph()` checking disconnected edges, unmarked dead ends, BFS connected components (islands), and duplicate overlapping edges.

### Maps, Fast Travel & Streaming
- **Streaming (`ChunkRecipe.ts`, `QualitySettings.ts`)**: Bumped `CHUNK_SIZE` from `160` → `256` and scaled `near/mid/farChunkRadius` across `ultra_low` (`180/320/480`), `low` (`240/420/620`), `medium` (`320/540/780`), and `high` (`400/680/960`) with bounded recipe cache (`160`) and reserved-district building guards.
- **Minimap & World Map (`MinimapHUD.tsx`, `WorldMapModal.tsx`)**: Render `WORLD_DISTRICTS` polygons, names, and colors; draw reserved districts fogged as **`UNEXPLORED`**; draw unified road graph lines from `PHONIX_ROAD_GRAPH` (Skyway links highlighted in amber-gold) and future-expansion gate markers; include a **`THE NEST` Fast Travel** button (along with safehouses and landmarks, disabled whenever `gameMode !== 'open_world'`).
- **Debug & Validator Tools (`WorldPlanOverlay.ts`, `WorldValidator.ts`, `DevMenuModal.tsx`, `GameHUD.tsx`)**:
  - Dev Menu → **World Master Plan**: **`Show world plan overlay`** (3D wireframe polygons, reserved plots, road graph, `256m` chunk grid) and **`Run world validator`** (checks road graph, all mission markers, Act II Missions 3–6A, KILLA files, flight challenges, `THE NEST` entrance, and Mission 6B Skyway Bridge readiness).
  - Top-right F3 Perf Panel shows total collider count (`<n>col`) alongside loaded chunks and memory.


---

## 19. Mission 6 Part B — Bridge Rules Alignment

- **Real Bridge & Route Reuse**: Mission 6 Part B fights directly on the permanent `MeridianSkywayBuilder` Skyway Bridge span. Neither `SkywayRoute.ts` nor `RoadGraph.ts` is modified.
- **Temporary Collapse Layer**: During `phase3_collapse` and `spare_sprint`, bridge-span deck colliders (`skyway-deck-*` overlapping `[SKYWAY_BRIDGE_T_START, SKYWAY_BRIDGE_T_END]`) are temporarily disabled via `CollisionWorld.setBoxEnabled` and replaced with instanced concrete deck/debris chunks backed by thick oriented box colliders (`deckChunkColliderThickness = 2.6`, `debrisChunkColliderThickness = 2.4`, tag `'skyway-collapse-chunk'` in `WALKABLE_GROUND_TAGS`). Every temporary collider is removed and real bridge colliders are restored identically when the mission ends or disposes.
- **Traffic Reuse (Zero Duplicate Frozen Cars)**: Removed the duplicate `FROZEN_CAR_COUNT` instanced vehicle set. Entering Sync calls `MeridianSkywayBuilder.setTrafficFrozen(true, true)`, pausing lane-following/spawning and freezing real Skyway vehicles on the bridge span. Player grab/throw (`tryGrabVehicle` / `throwGrabbedVehicle`) and Brian's car-push attack (`pushNearestFrozenVehicle`) operate directly on real Skyway traffic vehicles, and `restoreBridgeAndTraffic()` restores the pre-mission snapshot seamlessly afterwards.
- **Safety Net & Bay-Fall Respawn**: `skywaySafetyNet` is disabled strictly during `phase3_collapse` and `spare_sprint` (`isSafetyNetDisabled()`). `Mission6PartBController.getGroundHeight` returns real `getTerrainHeight(x, z)`, so falling below `WATER_SURFACE_Y + 0.5` splashes down and respawns PHONIX at the last checkpoint (Phase 3 deck chunk or Spare Sprint start).
- **Real Land Connection Finish**: The Spare Sprint finishes on the West Headland Toll Plaza (`sky-bridge-toll` at `(-840, 1.4, 660)` in `RoadGraph.ts`, `spareSprintGoalRadius = 24`, marked by a pulsing golden ground beacon ring).
- **Chunk Pinning & Post-Mission Validation**: `WorldStreamManager.pinArea(-580, 620, 480)` keeps chunks around the bridge and West Headland loaded throughout the mission and clears on exit. Completing Mission 6 Part B calls `restoreBridgeAndTraffic()`, clears the chunk pin, updates the news ticker (`tickerClosed` / `tickerReopened`), and runs both `devRunSkywayValidator()` and `devRunWorldValidator()`.


---

## 20. THE NEST Hub Expansion & Confession Interlude

- **Lazy Interior Scene & Full Disposal**: `HalesHideoutController` is constructed only when entering `hales_hideout` and completely torn down (`dispose()` — removing all colliders, disposing every geometry, material, texture, and light, and clearing the reference to `null`) on exit back to Meridian City.
- **Connected Abandoned Subway Layout (No Dead Ends)**:
  1. **The Platform**: Rusted train car (walkable roof), faded phoenix passphrase mural, warm hanging work lights, animated station clock, high day/night windows, lit exit stairs.
  2. **Hale's Lab**: Mission Board, Kindling Upgrade Rig, Files Terminal, **News Terminal** (KILLA-side broadcasts with replay list), tall glowing **Genome Map** double helix (gold = spared, dark red = absorbed, grey = locked, wake-up pulse on unlock), cluttered workbench & city monitors, and Confession holo-table.
  3. **The Training Ground**: East wing reusing the 5 dummy archetypes (`unarmored`, `armored`, `shielded`, `attacker`, `fast`), live combo counter (`5`-hit timing window), parry counter, rolling DPS readout, and `E` reset switch.
  4. **The Ticket Hall**: South wing with instanced benches, cots, blankets, kitchen counter, supplies shelf, `"SHELTER: OPEN"` sign, and `E` **Rest** cot (skips Nest clock to morning, full HP & Ember gauge, clears Burnout).
  5. **The Crew Quarters**: West corridor with 5 office rooms (`DRAKE`, `EMILY`, `KAI`, `BRIAN`, `MARK`). Locked/dark by default; absorbed rooms stay locked with faint dark-red under-door glow; spared rooms unlock & light up with personal details (Drake's guitar case & notebooks, Emily's postcard pin-board, Kai's chessboard, Brian's running shoe wall & stopped clock, Mark's empty cape rack locked until Mission 8).
  6. **The Memory Wall**: North-east alcove with bare corkboard, empty shelves, and dynamic `"MEMORIES: X / 5"` plaque (ready for future absorbed-hero objects).
- **10-Minute Nest Day/Night Cycle & Routines**: Cycle (`BALANCE.nest.dayCycleDurationSec = 600`) runs inside THE NEST only and pauses during the Confession or dev toggle. Spared heroes follow lightweight proximity-gated routines (Drake: Ticket Hall morning / Platform evening; Emily: blinking around Platform + train roof; Kai: meditating platform edge / chessboard afternoon; Brian: track laps / train roof afternoon / crew rooms evening; Mark: unavailable until Mission 8).
- **The Confession Interlude**: Triggers on entering THE NEST with all 4 vault fragments collected (and not yet shown). Neutral white 3-way choice (`FORGIVE`, `QUESTION`, `WALK AWAY`) does **not** increment `toneCounts`. After completion, places the `"THE VAULT"` marker (`COMING SOON`) at KILLA Tower base and sets objective `"Descend to Sublevel -30"`.
- **Save Data Fields Added**: `nestUnlockedSpaces`, `nestMetResidents`, `watchedBroadcasts`, `wokenGenomeStrands`, `memoryWallItems`, `haleConfession`, `fourthFragmentCollectedAt` (hidden), `timeToConfessionSec` (hidden), `nestTimeOfDay`, `nestDayCyclePaused`.


---

## 21. Mission 7 Part A — THE VAULT (Sublevels -10 to -20)

- **Entry & Lazy Scene Lifecycle**: Replaces the `"COMING SOON"` card on the KILLA Tower base marker once `confessionShown === true` (cannot be entered earlier). Built as a separate lazy-loaded interior scene (`TheVaultController` at `BALANCE.vault.origin = (0, -120, -18000)`) that is fully disposed on exit (`dispose()` removes all colliders, disposes every geometry, material, texture, light, Discard entity, and `VaultAudio`).
- **Atmosphere & Minimal Real Lighting**: Non-gory horror tone blending clean-gone-to-dust labs (`-10` to `-14`) into decayed, flooded, cable-hung tunnels (`-15` to `-20`). Uses only **1 `HemisphereLight`**, **1 player chest flashlight `SpotLight`** (`L` toggle, saved in `vaultFlashlightOn`), and **2 pooled room `PointLight`s** reassigned to the current room. Procedural Web Audio (`VaultAudio.ts`) layers machinery hum, water drips, metal groans, escalating heartbeat (`-10` → `-20`), and Hale comms static.
- **Movement & Power Rules**:
  - Flight disabled in low corridors (`"Low ceilings. Flight disabled."` on double-tap Space) and enabled **only** inside the tall Atrium shaft (`-14` → `-15`).
  - **Daybreak** and **Phoenix Cry** glass-shattering disabled inside corridors.
  - **Sungaze Pinpoint** works normally and opens keypad locks. **Heat Sight (`V`)** reveals Discard hearing rings, sight cones, and the `-16` Arena-matching scratch marks.
- **Awakened Discards (`VaultDiscardEntity.ts`)**: 3 stylized, non-gory composite archetypes (`wanderer`, `climber` with ceiling drop, `hulk` with straight charge and `-19` weak-wall breach). **10 placed** across rooms/corridors (including pairs). **Never killed** — at 0 HP they collapse and curl up unconscious (`knocked_out`). AI states (`patrol`, `investigate`, `chase`, `search`, `stunned`, `calmed`, `knocked_out`) simulate only near the player's room.
- **Stealth, Noise & Calming**: Dynamic noise meter (`C` crouch silent, walk quiet, sprint/Flame Dash loud, combat/wall-break very loud, throwable distractions via LMB). Calming supports **Ember Link** (Kai spared — fast & safe) or always-available slow **Hold `E` (3s)** soothe; **Puppet Fire** (Kai absorbed) still controls with a first-time PHONIX reaction line. First calm triggers Hale's line and awards small Kindling.
- **Story, Logs & Foreshadowing**:
  - Observation Room (`-14`, `"D-12"` drawing): 3-tone PHONIX choice (`Spark` / `Ash` / `Flame`, increments `toneCounts`), setting `emilySawDrawing` (if Emily spared) or `emilyDrawingEchoPending` (if Emily absorbed).
  - **6 GENESIS Audio Logs** (`genesis_log_01`–`06`) with subtitles and quiet Hale reactions; collected logs are readable/replayable from **THE NEST Files Terminal**.
  - Foreshadowing payoffs: `-15` frosted-glass hand drag (`sawFrostedHand`), `-16` Heat Sight Arena scratch marks + `"ARENA QUARTER SERVICE"` vent (`sawArenaScratches`), `-18` empty cryo cradle `"D-00"` (`sawD00Cradle`).
  - Ending (`-20`): Freight elevator blackout, heavy silhouette behind glass, Hale comms die → `"SUBLEVEL -20"` card → `"TO BE CONTINUED"` summary (`Discards calmed`, `Discards knocked out`, `GENESIS Logs X/6`, `No kills`).
- **Save Data Fields Added**: `vaultLogsFound`, `vaultDiscardsCalmed`, `vaultDiscardsKnockedOut`, `vaultFlashlightOn`, `calmedFirstDiscard`, `sawArenaScratches`, `sawD00Cradle`, `sawD12Drawing`, `sawFrostedHand`, `observationRoomTone`, `emilySawDrawing`, `emilyDrawingEchoPending`, `vaultCheckpointPos`.
- **Dev Menu Controls**: `Mission 7 Part A` jump, per-sublevel jumps (`-10`, `-12`, `-14`, `-15`, `-16`, `-17`, `-18`, `-19`, `-20`), spawn `wanderer`/`climber`/`hulk` in Training Yard, toggle Discard AI, show sight/hearing debug, toggle noise meter, give/remove all 6 logs, calm/KO all Discards in room.


---

## 22. Mission 7 & 8 Location Build

- **Permanent Surface Landmarks (`CampusAnnexBuilder.ts`)**:
  - **KILLA Tower Service Annex** (`(-26, 0.28, -165)`): Windowless brutalist annex loading dock connected to `killa-srv-road` / `killa-srv-bay`. Includes sliding gate (unlocked after Confession or dev unlock), gatehouse (`(-24, -150)`), raising boom arm, floodlight masts + ground glow pools, and warning signs (`"AUTHORIZED PERSONNEL ONLY"`, `"SUBLEVELS 10-30: SEALED"`).
  - **CAMPUS ANNEX ROOF** (`(-68, 32.0, -166)`, `74×74m`, `2.2m` slab collider): Rooftop parapet walls, twin water tanks, HVAC units, 24m antenna mast + blinking red beacon, painted `"H"` helipad (`(-48, 32, -180)`), and locked **Ascent Shaft Elevator Housing**.
  - **Meridian Arena Stage Shaft Door** (`(-62, 0.28, -272.6)`): Sealed south exterior bulkhead leading into the Arena Quarter Service Tunnel.
- **Lazy-Loaded Isolated Interiors (Full `dispose()` on Exit)**:
  - **`ServiceAnnexBuilder.ts`** (`origin: (-4000, -80, -18000)`, `22×18×6.2m`): Freight elevator hall with Sublevels 10-30 car (`E` → launch THE VAULT), security desk, lockers, offline terminal, exit dock door (`1 Hemi` + `2 PointLights`).
  - **`ArenaServiceTunnelBuilder.ts`** (`origin: (4000, -90, -18000)`, `136m` long): Damp concrete maintenance tunnel with instanced arch ribs, pipe racks, amber cage light strips, and sealed bulkhead doors at both ends (`Meridian Arena Stage Shaft` ↔ `THE VAULT -16`). No enemy content yet.
- **THE VAULT Sublevels `-20` to `-30` Skeleton (`TheVaultBuilder.ts`)**:
  - Sealed behind the south bulkhead of `r_sub20` (and **`ARENA QUARTER SERVICE`** bulkhead in `r_scratched16`). Dev-only label planes show when `showDiscardDebug` or `sealedDoorsUnlocked` is active.
  - Room IDs (`VAULT_SKELETON_ROOM_IDS`): `r_corridor21` (`-21`), `r_cleaners_wing` (`-22`, break room + 14-candle shrine, `"PART B: ROSA ENCOUNTER"`), `r_corridor24` (`-24`), `r_discard_archive` (`-26`, 30 instanced frosted cryo-pods D-01..D-30 + gallery + catwalk, `"PART B: ARCHIVE PUZZLE / LOGS"`), `r_lower_atrium` (`-28`, tall flight-open shaft), `r_sub30_sign` (`-30`, `"DISCARD ARCHIVE. NO ACCESS"` prologue corridor), `r_hollow_chamber` (`-30`, round arena + giant `"D-00"` pod + 4 gantry rigs + 100 instanced wall scratch marks, `"PART C: HOLLOW CALMING FIGHT"`), and `r_ascent_shaft` (second elevator car rising to **CAMPUS ANNEX ROOF**).
- **Mission 8 Sky & Weather Prep (`AtmosphericController.ts`)**:
  - **Rooftop Rain**: `setLocalRooftopRain(active)` — cheap pooled `160`-particle sheet above Campus Annex Roof (OFF by default in free roam).
  - **Storm Sky & Cloud Deck**: `setMissionStormMode(active)` — dense storm clouds, rain, lightning, pooled instanced cloud deck (`y=310m`) and storm layer (`y=220m`), and raises flight ceiling to `750m` via `PlayerController.setMaxFlightAltitude()` (OFF by default in free roam).
- **Save Flags Added (`StorySave.ts`)**: `vaultEntered`, `arenaTunnelExplored`, `rooftopElevatorUnlocked`.
- **Map & Dev Menu**: `WorldMapModal.tsx` draws Service Annex, Campus Annex Roof, THE VAULT ghost dashed outline (once `vaultEntered` or underground overlay active), and Arena Service Tunnel route (dashed violet `"UNEXPLORED"` until used). `DevMenuModal.tsx` adds **Locations & Underground · M7–M8 Prep** panel with all teleports, skeleton room ID buttons, Underground Overlay toggle, Unlock All Sealed Doors toggle, Rooftop Rain toggle, Mission 8 Storm Sky toggle, and underground validator readout.

---

## 23. Mission 7 Part B — THE VAULT (`-20` to `-30`)

- **Seamless Continuation (`TheVaultBuilder.ts`, `PhonixEngine.ts`)**: Runs directly inside the existing disposable Vault scene under `gameMode: 'mission7_part_a'` with `partBActive = true` and comms fully dead (zero Hale lines). Unlocks the `r_sub20` south bulkhead and fills existing skeleton rooms (`r_corridor21`, `r_cleaners_wing`, `r_corridor24`, `r_discard_archive`, `r_lower_atrium`, `r_sub30_sign`) without altering layout or stable room IDs. Flight is restricted strictly to `r_atrium` (Part A) and `r_lower_atrium` (Part B).
- **Content & Balance**: All strings/constants live in `src/game/mission/Mission7PartBContent.ts`; all numeric parameters live in `BALANCE.vaultPartB` (`src/game/config/BalanceConfig.ts`).
- **Key Encounters & Systems**:
  - **The Long Corridors (`r_corridor21`)**: 5 Discards (Wanderers, Climber, and a Hulk breaking the weak wall at `z=-179`), Pinpoint keypad door, `Spark Burst` door, and one-way far-side shortcut door (`z=-190.4`).
  - **The Cleaner's Wing (`r_cleaners_wing`, `-22`)**: Mismatched mugs (instanced), staff schedule, radio, 18 paper stars (instanced), 3 drawings, and **Rosa (`D-03`)** humming tune ID `harborLullaby` (`HARBOR_LULLABY_TUNE_ID`, unlabelled in player-visible text). Calm via Ember Link, Hold `E` (`3s`), or crouching with flashlight OFF (`3.4s`). Calming reveals the hidden Log #11 wall terminal and Rosa follows to the lift. Stray hits trigger `"That's not who she is."`.
  - **The Discard Archive (`r_discard_archive`, `-26`)**: 10 inspectable sealed/cracked/empty pod notes (`VAULT_POD_NOTES`), 6 Discards (including 2 Hulks and a catwalk Climber), 3 `Spark Burst` pylons opening the Control Gallery door, and **Personal Pod `SUBJECT 07: PRIMARY`** with 3-tone Spark/Ash/Flame choice.
  - **Audio Logs #7–#12 & Final Log Cutscene**: Logs `genesis_log_07`–`12` added to THE NEST Files Terminal (`0 / 12`). Entering the unlocked gallery triggers Final Log #12 cutscene (lights dim, camera pullback, `GENESIS` ×2 + `PHONIX` ×2 subtitles), setting `vesselRevealed = true`.
  - **Lower Atrium (`-28`) & Sublevel `-30` Door**: 2 ceiling Climbers and a `Spark Burst` switch opening twin doors into `r_sub30_sign`, featuring the frosted handprint drag, heavy breathing ambience, and round steel door cracking slightly on `E` → `"SUBLEVEL -30"` card → `"TO BE CONTINUED"` Part C summary (`Discards calmed`, `Discards KO'd`, `Rosa (D-03)`, `GENESIS Logs X/12`, `No kills`).
- **HUD & Dev Menu**: `GameHUD.tsx` adds `-20`/`-30` blackout cards, Archive `Pylons X/3` badge, Rosa toast and crouch-calm progress bar, pod note card, Final Log letterbox subtitles, and Part B TBC summary. `DevMenuModal.tsx` adds `mission7_part_b` jump, `Give All 12 Logs`, `Play Final Log (#12)`, `Toggle Rosa State`, `Toggle Pod Note Beacons`, `Kai: Spared`, and `Kai: Absorbed`.
- **Save Data Fields Added (`StorySave.ts`)**: `rosaCalmed`, `rosaHurt`, `rosaEncounterResolved`, `rosaTerminalRevealed`, `harborLullabyHeard`, `vesselRevealed`, `personalPodTone`, `vaultPodsInspected`, `vaultPartBComplete`, plus checkpoints `mission7_part_b_entry`, `mission7_part_b_cleaners`, `mission7_part_b_archive`, `mission7_part_b_gallery`, `mission7_part_b_atrium`, `mission7_part_b_sub30`.


### Mission 7 Part C: Hollow, The Touch & The Ascent (`Sublevel -30` -> `Campus Annex Roof`)
- **Seamless Entry**: Replaces Part B's `"TO BE CONTINUED"` overlay. The round steel door at `r_sub30_sign` opens fully into **`r_hollow_chamber`** with comms remaining dead until the Ascent Shaft passes `-20`.
- **Hollow (`D-00`) Calming Encounter** (`HollowBossBuilder.ts`, `BALANCE.vaultPartC`):
  - Procedural composite boss (inner smaller human figure + wide eyes, cracked dark armor, breakable `shoulder`/`back`/`arm` glowing plates, chest crack, Phase 2 restraint rig club, bounce flash dome, Heat Sight agitation ring).
  - Pooled shockwave rings with `0.5s` red telegraph warning, `InstancedMesh` debris pool, and `InstancedMesh` ash/ember pool.
  - **AGITATION Bar (`100 -> 0`)**: Attacks bounce off armor (`"He isn't the enemy. Reach him."`); wall-stuns, `Phoenix Cry`/sound, `Flashpoint`/blink, `Ember Link`, `Afterburn`/time slow, parries, and debris catches drain agitation without killing. `Puppet Fire` triggers a reprimand line and raises agitation briefly.
  - **Phase 2** adds restraint-rig swings and passive hum drain + brief pauses when `rosaCalmed` is true.
  - **Phase 3 (The Reach)**: Flight and combat lock; Hollow kneels with slow blind swings. Holding `E` for `3.0s` places PHONIX's hand on his chest and launches **The Touch** (releasing early cancels and bumps agitation).
- **The Touch (Warm Amber Memory Reveal)**: 6 diorama vignettes + 3 dialogue lines (`"They're not mine. They're theirs."` → `"Every one of them is in me."` → `"You carry us. Don't let it wear you."`). Pod `D-00` warms, sets `hollowCalmed` and `memoriesExplained`, unlocks Files Terminal notes (`HOLLOW (D-00): a last note on a pod label` and Genome Map stolen-memories banner), and displays an unnamed silhouette humming by the door if `rosaCalmed`.
- **Ascent Shaft (`r_ascent_shaft`) & Campus Annex Roof**: `24s` warming ride with floor clicks and fading heartbeat. Comms return past `-20` with Dr. Hale's 3-tone choice (`haleReturnTone`), confession follow-up (`haleConfession`), and spared-ally comms lines (`drake`/`emily`/`kai`/`brian`). Exits to night-time heavy rain on **CAMPUS ANNEX ROOF** (`y=32m`) facing Mark's silhouette with wind-whipped cape (`buildRooftopMarkFigure()`), thunder, Hale rooftop line, **`MISSION 7: THE VAULT - COMPLETE`**, **`MISSION 8: GRAVITY`**, and **`TO BE CONTINUED`** → `"Continue Free Roam"`.
- **Post-Mission Safe Vault**: Re-entering THE VAULT stays accessible in `postMissionSafe` state (no Discard hostility; Hollow resting beside the warm open pod).
- **HUD & Dev Menu**: `GameHUD.tsx` adds the Hollow agitation bar, plate state pills, hints/prompts, Hold-`E` meter, `HOLLOW: CALMED` badge, warm amber letterbox memory reveal, Ascent indicator, and Rooftop summary/M8/TBC cards (zero `backdrop-blur-*`). `DevMenuModal.tsx` adds `mission7_part_c` jump, phase buttons (`Chamber`/`Phase 1`/`Phase 2`/`Phase 3`/`Play Touch`/`Play Ascent`/`Jump Rooftop`), `Fill`/`Drain Agitation`, `Toggle rosaCalmed`, `haleConfession` buttons, and hero `S`/`A` toggles.
- **Save Data Fields Added (`StorySave.ts`)**: `hollowCalmed`, `memoriesExplained`, `vaultMission7Complete`, `vaultPostMissionSafe`, `vaultMission7TimeSec`, `vaultHollowNoteUnlocked`, `vaultGenomeNoteUnlocked`, `halePostVaultFirstVisitShown`, `haleReturnTone`, plus checkpoints `mission7_part_c_chamber`, `mission7_part_c_phase2`, `mission7_part_c_reach`, `mission7_part_c_ascent`, `mission7_part_c_rooftop`.

---

## 24. THE STRATOSPHERE & Mission 8: "GRAVITY"

- **THE STRATOSPHERE (`WorldPlan.ts`, `WorldRegions.ts`, `AtmosphericController.ts`, `PlayerController.ts`)**:
  - Permanent open-world altitude band (`360–790m`) above storm/cloud decks, registered as `loc-stratosphere` (`y=520m`, requires flight).
  - Shader + pooled `THREE.Points` starfield (`uStratosphere` uniform): gradual darkening to near-black, bright crisp stars, glowing horizon atmosphere band, faint curved Earth arc, fog thinning, and zero new real-time lights.
  - **Thin Air Meter**: Drains above `BALANCE.stratosphere.thinAirStartY`, refills on descent; scales flight speed, boost, and Sungaze heat cap. Soft ceiling between `700–790m` applies heavy drag and gentle downward pull without hard teleporting.
  - **Perf Overlay**: F3 panel reports Stratosphere `memoryMb`, `peakMemoryMb`, `climbsCompleted`, and live altitude.
- **Mission 8: "GRAVITY" (`Mission8Controller.ts`, `Mission8Content.ts`, `BossReactionsContent.ts`)**:
  - Replaces Mission 7's rooftop `"TO BE CONTINUED"` on **CAMPUS ANNEX ROOF** in heavy storm sky/rain. Removes Mark's 75% HP floor for this fight only; permanently disables `markSightings` once started (`markSightingsDisabled`).
  - **Boss (`VANGUARD`)**: Reuses `buildRooftopMarkFigure()` with unhealed cut glow, attack warning ring, Heat Sight outline ring, counter aura, lightning warning/bolt, slam shockwave ring, instanced roof debris/cracks, and instanced storm cloud pillars. Adaptive learning triggers `"He's learning"` after >4 repeated player moves.
  - **3 Phases**: Phase 1 (Rooftops `100%→66%`, temp roof debris & lightning), Phase 2 (Storm Clouds `66%→33%`, wind shear + mid-fight Counter Phase ~50% HP for `drake`/`emily`/`kai`/`brian`), Phase 3 (Stratosphere Ascent `33%→0%`, Thin Air affects both fighters, Daybreak disabled, Cry quiet/weak hint `"Sound dies quickly in thin air."`).
  - **The Choice: The Fall (`10%` slow-mo, gold/red split tone)**: Hold `E` (1s) → playable vertical **Freefall Dive** (WASD/mouse steer, Shift boost, instanced debris hazards, distance ring & countdown; miss retries dive only) → catch Mark in Founders Square. Hold `Q` (2s) → Absorb.
  - **New Powers & Loadout Overflow**: **Titanfall** (spared) / **Meteor** (absorbed, `+20%` flight speed, `+40%` damage, `+1` Ember segment), Mark ally call-in (`"Vanguard, airborne."`), and **Loadout Overflow** modal (`"FIVE POWERS, FOUR SLOTS. Choose which one to leave out."` — never auto-equips a 5th power).
  - **Ending & THE NEST Aftermath**: `"MISSION 8: GRAVITY - COMPLETE"` (`time`, `parries`, `highestAltitude`, `choice`) → `"ACT III COMPLETE"` → `"DAYS LATER..."` → `"TO BE CONTINUED"`, ticker `"VANGUARD DOWN. SKIES OVER MERIDIAN QUIET."`, KILLA + spared/absorbed broadcasts. In THE NEST: `talk_mark` station, red cape rack, bandage wound stages, day-phase routine, 6 idle / 3 tone / Drake 3am lines (spared), or locked door with dark-red under-door glow (absorbed), plus Hale spared/absorbed lines.
  - **Dev Menu**: `Mission 8 · GRAVITY & Stratosphere` section with Start Mission 8, Stratosphere (540m), 5-Powers Loadout Screen, phase jumps (`opening`/`phase1`/`phase2`/`phase3`/`choice`/`dive`/`complete`), Counter Phase selector, and toggles for Thin Air, Air Values, Mark Learning Counter, and Set Mark Spared/Absorbed.
  - **Save Data Fields Added (`StorySave.ts`)**: `mission8Complete`, `mission8Stats`, `markRoomUnlocked`, `markWoundStage`, `markSightingsDisabled`, `loadoutOverflowShown`, plus `mission8_*` checkpoints.

---

## 25. Meridian Bay, Drift Island, Swimming & Patrol Boats (Location Build)

- **No Story Changes**: Permanent location and reusable systems build preparing Mission 8A and 8B. Every tuning value lives in `BALANCE.bay` (`BalanceConfig.ts`).
- **Drift Island (`DriftIslandBuilder.ts`, `drift_island` / `DRF-16`)**:
  - Warm timber stilt village and lashed rusted barges (~250×250m) anchored at `(-340, 2.2, 1900)` with 9 solid-collision places, 3 seabed salvage dive sites, 12 instanced background villagers (near-player simulation only), and one-eyed stray dog **Cinder** (idle/wander only).
  - Wrapped in a layered translucent swirling fog curtain; until `blackoutCompleted` is true, gentle swirling currents push the player back (no invisible wall) and the full map shows Drift Island fogged as `UNEXPLORED` until `driftIslandReached`.
- **Meridian Bay Streaming (`MeridianBaySystem.ts`, `WaterPlan.ts`)**:
  - Streams `256×256m` seabed chunks across `BALANCE.bay.bayBounds` (plus **The Barge Graveyard** with distant crane silhouettes when unloaded) with full geometry/material/collider disposal for flat memory across repeated bay trips.
  - Zero new real-time lights: uses scrolling fake-caustics `CanvasTexture`, additive surface light shafts, animated wave shader (`onBeforeCompile`), instanced kelp/debris/pilings, deep-chunk derelict wreck ribs & anchor chains, visible floating channel buoys at buoy hide clusters, and **KILLA Harbor Patrol Station** (`-268, 0.96, 522`) with rotating searchlight cone.
- **Swimming, Diving & Breath Meter (`PlayerController.ts`, `PhonixEngine.ts`, `GameHUD.tsx`)**:
  - `W/A/S/D` move in water, `Space` rises, `C` dives, `Shift` fast stroke (louder, uses more breath). Exits water onto docks/ledges using existing ledge grab & climb. Flight over water remains unchanged.
  - Breath Meter near crosshair mirrors Thin Air styling; emptying pushes PHONIX gently to the surface with a gasp (**non-fatal / zero damage**). Fire powers, streams, Flame Burst, and fireballs entering water fizzle cleanly with pooled bubbles.
- **KILLA Patrol Boats (`MeridianBaySystem.ts`)**:
  - Reusable AI (`patrol → investigate → chase → search`, max 5 boats, simulated only near player) with sweeping surface searchlight cone (ignored underwater), distance-attenuated continuous low-frequency engine hum, loudspeaker/sonar cues, and expanding sonar ping ring (reveals fast movers unless hidden still inside pier shadows, barge hull gaps, buoys, or kelp/debris). Thrown dynamic objects splashing into the bay automatically trigger boat investigation.
- **Dev Menu**: New `Meridian Bay & Drift Island` section with teleports to every Drift Island place by ID, Barge Graveyard, Harbor Patrol Station, all 3 dive sites, fog gate toggle, water/underwater overlay toggle, spawn patrol boat, boat sight/sonar radius toggle, and infinite breath toggle.
- **Save Data Fields Added (`StorySave.ts`)**: `blackoutCompleted`, `driftIslandReached`.
