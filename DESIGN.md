# PHONIX — Design & Architecture Document

> **Living Document Rule**: Before adding or modifying any feature, read `DESIGN.md` first to ensure changes integrate cleanly without breaking existing systems. After every feature addition or change, update `DESIGN.md` so it stays accurate to the codebase.

---

## 1. High-Level Overview

**PHONIX** is a 3D third-person superhero action and living-city sandbox built with **React**, **TypeScript**, **Tailwind CSS**, and **Three.js** (Vite SPA).  
The game alternates between handcrafted story missions inside **KILLA Tower**, **Hale's Hideout**, and the open-world **Meridian City** (2030) featuring enterable interiors, dynamic weather & blackout nights, autonomous NPC drivers, MCPD police & crime AI, MCFD fire/rescue stations, an international skyport, transit networks, shops, and open-world progression.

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
  - `phonix_story_save_v1`: story checkpoint, completed missions, `openWorldUnlocked`, `rebirthUnlocked`, `unlockedPowers`, hero choices/flags, mission stats, `embers`, `upgrades`, `collectedKillaFiles`, `hideoutVisited`, `act2Completed`, `flightChallengeBestMs`, `filesRevealedOnMap`, `updatedAt`.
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

### 2.8 Embers & Suit Upgrades
- **Code**: `src/game/mission/StorySave.ts`, `src/components/HideoutOverlayModal.tsx`, `src/components/ShopOverlayModal.tsx`, `src/game/PhonixEngine.ts`
- **Embers** are earned from KILLA Files (`+40`), street events (`+75`–`+85`), flight challenges (`+90`–`+105`), Express Courier Runs (`+1`–`+2`), and thwarting Shop Hold-Ups (`+2`).
- **8 Suit Upgrades** (3 tiers each, purchasable at **Hale's Hideout** AND **Volt & Circuit Tech** city shop; synced through `StorySave.ts`):

| Upgrade ID | Name | Costs (T1/T2/T3 Embers) | Tier Effects |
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
- Each file rewards **`+40 Embers`** on pickup (walk close `≤2.6m` or press `E` within `4.2m`).
- Can be toggled visible on minimap/world map via `filesRevealedOnMap` from Hale's Hideout Files Terminal or World Map.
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
  1. **`mugging` — Back-Alley Mugging**: Knock out 2 armed KILLA enforcers threatening a citizen (`+75 Embers`, red beacon).
  2. **`bridge_car` — Stranded Armored Transport**: Hold `E` or blast near the overturned transport to stabilize it (`+85 Embers`, orange beacon).
  3. **`mind_control` — KILLA Mind-Relay Drone**: Destroy the hovering purple relay freeing entranced civilians (`+80 Embers`, purple beacon).

### 2.11 Flight Ring Challenges
- **Code**: `src/game/world/OpenWorldActivities.ts` (`FLIGHT_CHALLENGE_DEFS`)
- 3 timed aerial courses (8 rings each) launchable from the World Map or by flying through the start ring:
  1. `fc-skyline-slalom` — **Downtown Skyline Slalom** (Gold `26s` / Silver `34s` / Bronze `44s`, `+90 Embers`)
  2. `fc-maglev-sprint` — **Maglev Viaduct Sprint** (Gold `25s` / Silver `33s` / Bronze `42s`, `+95 Embers`)
  3. `fc-skyway-dive` — **South Skyway Dive Run** (Gold `27s` / Silver `35s` / Bronze `46s`, `+105 Embers`)
- Best times persist in `flightChallengeBestMs` inside `StorySaveData`.

### 2.12 Minimap & Interactive World Map
- **Code**: `src/components/MinimapHUD.tsx`, `src/components/WorldMapModal.tsx`
- **Minimap** (`116×116` canvas, `210m` view radius): renders regional tint, nearby building silhouettes from `CollisionWorld`, roads, Maglev rail line, KILLA Tower diamond (`-42, -44`), Hale's Hideout entrance (`-93.6, 56`), Act II mission beacons, discovery landmarks, uncollected Data-Nodes / Resistance Terminals, revealed KILLA Files, active street event pulse, next flight challenge ring, ownable houses, **8 enterable city shops** (color-coded by category + red ring on hold-up), **Express Courier destination beacon**, live transit/MCPD/MCFD/911/rescue markers, and player heading chevron.
- **World Map** (`KeyM`): full interactive Meridian City canvas with zoom/pan, fast travel to landmarks & owned houses, active home selection, time-of-day advance, night mode & weather overrides, flight challenge warp/start, KILLA file reveal toggle, shop markers & hold-up alerts, courier destination countdown label, and MCPD/MCFD/transit tracking.

### 2.13 Developer Testing Menu
- **Code**: `src/components/DevMenuModal.tsx` (toggle with `` ` `` Backquote key)
- **Mission Jumps**: `mission1_part_a`, `mission1_part_b`, `mission2_part_a`, `mission2_part_a_boss`, `mission2_part_b`, `mission3_part_a`, `mission3_part_b`.
- **World Jumps**: `open_city` (Meridian City sandbox) and `hales_hideout` (Subway hub).
- **Progression Tools**: `+500 Embers`, `All Files` (collects all 15 KILLA files), per-mission Act II completion toggles (`dead_air`, `hollow_city`, `zero_second`, `blinkstorm`).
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
  - Accept from any shop counter to deliver a parcel to another open shop (`110m+` away when available) with a sky beacon/ring and countdown timer for Cash (`$350+`) and Embers (`+1` or `+2`).
- **Shop Hold-Up Events**:
  - Spawns an armed robber (`120 HP`, `75s` timer) inside an open shop, broadcasts alert/crime dispatch, and rewards `+$650`, `+2 Embers`, and a **25% store discount** for `180s` when thwarted.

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
| **Open World Sandbox** | `open_world` | Meridian City (8 regions, `PhonixEngine.ts`) | Completing Mission 2, Continue from `open_world`, or Dev Jump | Full living city, 8 enterable shops, 6 buyable houses, 15 KILLA Files, 3 flight trials, street events, MCPD/MCFD, Skyport, plus city markers to replay Mission 1, enter Mission 2, or enter **Hale's Hideout** |
| **Hale's Hideout (Act II Hub)** | `hales_hideout` | Abandoned Subway Hub (`HalesHideoutBuilder.ts`, `HideoutOverlayModal.tsx`) | City marker at subway entrance (`-93.6, 56`, green `0x22c55e`) or Dev Jump | Dr. Hale intro & advice, **Mission Board** (Act II leads), **Upgrade Station** (8 suit mods), **Files Terminal** (15 KILLA files & map reveal toggle), **Exit to City** |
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

### Desktop (Keyboard & Mouse)
| Input | Action |
| --- | --- |
| `W / A / S / D` | Move (or steer/accelerate when driving a vehicle) |
| `Mouse` | Orbit camera / aim (pointer lock on viewport click) |
| `Shift` | **Ground Dash / Dodge** (initial press, `0.24s` burst, `0.72s` cooldown) · Hold to Sprint (ground) / Boost (flight) |
| `Space` | Jump (ground) / Ascend (flight) / **Double-tap (`≤290ms`)** toggles Flight |
| `Ctrl` | Descend (flight) |
| `C` | Crouch (ground) / Cycle camera mode: Follow → Wide → Cockpit (riding vehicle/transit) |
| `Tab` | Cycle camera mode: Follow → Wide → Cockpit (riding vehicle/transit) |
| `Middle Mouse` | Recentre camera smoothly behind active target / heading |
| `1` / `2` / `3` / `4` | Select Ability (`1` Flight, `2` Telekinesis, `3` Lightning, `4` Fire). Once **Phoenix Cry** is unlocked, `1` triggers Phoenix Cry (double-tap `Space`, `F`, or clicking Flight still controls Flight) |
| `Left Click` | Primary attack / Fire Lightning / Fireball / Throw held Telekinesis object |
| `F` | Exit flight (when airborne) / Honk horn (when driving) |
| `X` | Flash Travel dash (while flying) |
| `[` / `]` | Decrease / Increase flight speed scale (`±0.15`) |
| `T` | Flame Nova / Burst (when Fire selected) or Telekinesis Force Pulse |
| `Q` / `V` | Melee strike (**hold `Q` 2s** during Boss Choice to **ABSORB**) |
| `G` | Kinetic Guard |
| `E` | Context Interact (collect KILLA files, talk to Hale/Drake, shop counter, open doors, buy/enter house, board/exit transit, enter car when TK not active, hold for non-lethal takedown / stabilize overturned transport, Telekinesis lift/drop; **hold 2s** during Boss Choice to **SPARE**) |
| `Enter` | Advance dialogue cutscene / Enter nearest car (open world) |
| `Z` | Use portable Nano-Medkit (`+65 HP`) |
| `R` | Respawn / reset player |
| `B` | Cycle emote |
| `5` / `6` / `7` / `8` | Play emotes: Wave / Dance / Victory / Taunt |
| `M` | Toggle World Map (open world) |
| `K` | Toggle Hero Customization (open world / hideout) |
| `P` | Toggle Controls & Settings drawer |
| `H` | Toggle touch controls visibility |
| `F3` | Toggle FPS / frame-time / draw-call performance counter |
| `` ` `` (Backquote) | Toggle Developer Testing Menu |
| `Escape` | Close active modal (Dev / Hideout / Shop / Map / Customize / Settings) or toggle Pause Menu |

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
| **VOSS** | Director Ethan Voss · KILLA Inc. | `#ff2446` (Crimson Red) | Suit Shirt `0x090b10`, Jacket `0x18181b`, Pants `0x09090b`, Skin `0xe6c8b6`, Hair `0x111111`, Accent `0xef233c` |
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
- `HideoutOverlayModal.tsx`: Hale's Hideout console (Mission Board, 8 Suit Upgrades, 15 KILLA Files Terminal).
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
- `StorySave.ts`: Save schema (`phonix_story_save_v1`), 18 checkpoints, 8 `UPGRADE_DEFS`, `getUpgradeMultipliers`, `setHeroChoiceInSave`, `getSparedAllies`, Embers, KILLA files, flight best times.
- `MissionProgress.ts`: Legacy Mission 1 flag.
- `DialogueTypes.ts`, `DialogueData.ts`: Speaker palette (`SPEAKER_CONFIG`), camera shots, event IDs, full Mission 1–3 & Hideout script lines.
- `CityMissionMarkers.ts`: Open-world glowing beacons for Mission 1, Mission 2, and Hale's Hideout.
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
| **The Skyway** | South Expressway `(38, 320)` | Elevated sweeping multi-lane futuristic overpass crossing South Downtown toward the Skyport. | Mission 6 (*Zero Second*, upcoming) |
| **Hale's Hideout** | Underground Line 4 Subway (sealed off) | Abandoned subway platform with rusted train car, warm industrial lamps, Mission Board, Upgrade Rig, and Files Terminal. | Post-Mission 2 Hub, Post-Mission 3 & 4 ally beats |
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
    - **Spare**: Golden spark enters Phonix; Emily says `"Don't make it weird."` and stays at Hale's Hideout.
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
    - **Spare**: Golden spark enters Phonix; `KAI`: `"...Thank you. I don't know what to do with that."` Kai stays at Hale's Hideout.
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


