# PHONIX — Meridian City World Master Plan

> **Single Source of Truth**: This document mirrors `src/game/world/WorldPlan.ts`. Every new district, landmark, road, bridge, or mission location must be recorded here and assigned to a district (or reserved plot) **before** it is built.

---

## 1. World Scale & Natural Edge
- **Previous playable area**: `4480m × 4480m` (`±2240m`, **~20.07 km²**)
- **Expanded playable area**: `7680m × 7680m` (`±3840m`, **~58.98 km²** — **~2.94× larger in area**)
- **Scale invariant**: `1 Three.js world unit = 1.0 meter`
- **Natural world boundary**: Instead of an invisible wall, the outer perimeter merges into:
  - **South & West**: Deep open **Meridian Bay / Ocean horizon** extending well past the playable edge.
  - **North**: Continuous **Alpine Mountain Range** rising behind Observatory Hill and Highfall.
  - **East & Far SW**: **Fog-covered Salt Flats & Industrial Frontier**.

---

## 2. Active Districts (15)

| ID | Name | Zone | Height (m) | Density | Blend (m) | Landmark | Mood |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `founders_square` | Founders Square | `park` | 12–48 | 0.35 | 160 | KILLA Tower (120F) | Memorial plaza beneath KILLA Tower |
| `killa_campus` | KILLA Campus | `downtown` | 45–165 | 0.85 | 190 | Grand Meridian Spire | Sterile biotech plazas & glass sky-bridges |
| `arena_quarter` | Arena Quarter | `nightlife` | 18–62 | 0.72 | 180 | Meridian Arena | Neon soundstages & violet floodlights |
| `halcyon_financial` | Halcyon Financial | `financial` | 55–195 | 0.88 | 200 | Halcyon Tower | Glass curtain walls & sky-lane towers |
| `biomed_heights` | Bio-Med Heights | `medical` | 24–72 | 0.65 | 180 | Bio-Med Central Hospital | Clinical towers & trauma helipads |
| `lowell_district` | Lowell District | `old_town` | 10–34 | 0.78 | 175 | Lowell Clocktower | Brick walk-ups & market lanterns |
| `harbor_rail_yards` | Harbor Rail Yards | `industrial` | 12–42 | 0.62 | 210 | Gantry Yard Cranes | Steel freight gantries & maglev sheds |
| `meridian_skyway_corridor` | Meridian Skyway | `industrial` | 16–44 | 0.52 | 165 | Skyway Bridge Pylons | Elevated 12-lane expressway & gantries |
| `sapphire_bayfront` | Sapphire Bayfront | `waterfront` | 8–32 | 0.40 | 200 | Beacon Point Lighthouse | Open piers, sea breeze & coastal beacon |
| `storm_drains` | The Storm Drains | `waterfront` | 4–14 | 0.25 | 150 | Bay Culvert Outfall | Concrete culverts opening onto the bay |
| `commercial_galleria` | West Galleria | `nightlife` | 14–52 | 0.74 | 220 | West Galleria Atrium | Magenta holo-malls & night markets |
| `oakwood_suburbs` | Oakwood Suburbs | `residential` | 6–16 | 0.56 | 240 | Oakwood Academy Spire | Tree-lined crescents & modular homes |
| `oakridge_belt` | Oakridge Eco-Belt | `rural` | 5–18 | 0.28 | 210 | Redwood Valley Silos | Green pastures, silos & creek bridges |
| `solar_skyport` | Solar Basin & Skyport | `industrial` | 8–28 | 0.32 | 220 | Skyport ATC Tower | Runway aprons, ATC & radar dishes |
| `alpine_peaks` | Alpine Relay Peaks | `park` | 6–18 | 0.16 | 240 | Eagle Crest Relay | Mountain passes, pines & relay spires |

**The Nest entrance**: Abandoned Line 4 subway entrance at `(-98, 0.2, 56)` inside **Founders Square / Lowell fringe**.

---

## 3. Reserved Expansion Districts (8)
Shown on the minimap and full map as fogged **UNEXPLORED** plots, with road-graph entry spurs ending at striped **FUTURE EXPANSION** barrier junctions and distant low-poly silhouette landmarks:

| ID | Name | Zone | Placeholder Landmark |
| --- | --- | --- | --- |
| `res_apex_heights` | Apex Heights | `financial` | Apex Pinnacle Spire |
| `res_observatory_hill` | Observatory Hill | `park` | Observatory Dome (high ground) |
| `res_highfall_dam` | Highfall Reservoir & Dam | `industrial` | Highfall Concrete Dam (high ground) |
| `res_the_foundry` | The Foundry | `industrial` | Foundry Smokestacks |
| `res_the_static` | The Static | `nightlife` | Static Neon Arch |
| `res_the_cinders` | The Cinders | `old_town` | Cinders Watchtower |
| `res_cold_harbor` | Salt Flats & Cold Harbor | `waterfront` | Ouroboros Research Hull |
| `res_saint_elias` | Saint Elias Medical | `medical` | Saint Elias Tower |

---

## 4. Road Hierarchy & Graph Rules
- **Hierarchy**: Highway (`Meridian Skyway`) → Boulevards between districts → Avenues inside districts → Side streets & alleys.
- Every active district connects to at least two neighbors via boulevards/avenues.
- **Skyway integration**: Ground-level on/off-ramps merge cleanly at intersections; the **Skyway Bridge** stays intact with its repaired collision and traffic, connected to land approaches on both sides and bayfront roads.
- **Maglev & Storm Drains**: Stations sit adjacent to real road edges; Storm Drain outlets open directly onto Sapphire Bay culverts.
- **Reserved entry spurs**: Terminate at clearly marked **FUTURE EXPANSION** barrier junctions (`terminus` nodes flagged with `futureExpansion: true`).
- **Validator**: `validateRoadGraph()` and `runWorldValidator()` run on startup and from the Dev Menu, reporting disconnected components, dead ends, overlapping segments, buildings in roads, and misplaced content anchors.

---

## 5. Blending, Terrain & Streaming
- **Transition zones**: `150m–250m` wide gradients step building heights down, thin density, and shift palettes between neighboring districts (`sampleBlendedDistrictStyle()`).
- **Terrain**: Gentle continuous heightfield with flat urban cores/airports/Skyway approaches, consistent shoreline around Sapphire Bay, and elevated highlands for **Observatory Hill** (North) and **Highfall** (North-East).
- **Streaming**: `256 × 256m` chunks (`CHUNK_SIZE = 256`) loaded/unloaded dynamically around the player with Graphics Quality-scaled radii and bounded recipe caching so memory stays flat on full-map flights. Distant landmark silhouettes stay visible outside chunk radius.

---

## 6. Standing Expansion Rules
Every new location added to PHONIX must:
1. Be assigned to a district (or reserved plot) in `WORLD_PLAN.md` and `src/game/world/WorldPlan.ts` before it is built.
2. Connect to `PHONIX_ROAD_GRAPH` with real roads, ramps, or paths.
3. Respect the corridor rules for roads, the Skyway (`width + 6m` side margin, `15m` vertical clearance), rail tracks, and flight lanes.
4. Blend with neighboring districts using a `150–250m` transition zone.
5. Include a visible landmark and an entry on the minimap / full map.
6. Be registered in the City Locations registry (`DISCOVERY_LOCATIONS` in `src/game/world/WorldRegions.ts`).

*Any new road, bridge or walkway must be defined as route data first, and collision is generated from it.*


---

## 7. THE NEST Interior Schematic

- **World Entrance Anchor**: Remains at its existing Meridian City subway entrance anchor; exiting restores the player's saved open-world return position cleanly.
- **Interior Map**: `WorldMapModal.tsx` displays a compact SVG schematic of THE NEST (`Crew Quarters`, `The Platform`, `Hale's Lab`, `Ticket Hall`, `Training Ground`, `Memory Wall`) colored by live Crew Quarter door statuses and showing the player marker when inside.
- **THE VAULT Marker**: Once the Confession interlude finishes, a glowing `"THE VAULT"` objective marker sits at the base of KILLA Tower (`BALANCE.nest.confession.vaultMarkerX/Y/Z`) and launches **Mission 7 Part A**.


---

## 8. THE VAULT (Sealed Underground Location)

- **Registry Entry**: Registered in `DISCOVERY_LOCATIONS` (`src/game/world/WorldRegions.ts`) as **`loc-the-vault`** — **`THE VAULT (Sublevels -10 to -30)`**, sealed beneath KILLA Tower / KILLA Campus (`x:[-340..60], z:[-385..15], y:[-210..-38]`, **400×400m**). Not built into open-world chunks; lazy-loaded as a separate interior scene and fully disposed on exit.
- **Marker Move (`THE_VAULT_POS` & `vaultMarker`)**: Moved out of the downtown crosswalk intersection `(0, 0.28, -18)` to the permanent **KILLA Tower Service Annex** loading dock on the KILLA Campus side at **`(-26, 0.28, -165)`**, connected to the road graph via `killa-srv-road` → `killa-srv-bay` (cul-de-sac, radius `6.2m`).
- **Shortcut Link — `ARENA QUARTER SERVICE`**: Sublevel `-16` (`r_scratched16`) now contains a sealed bulkhead door leading into the lazy-loaded **Arena Quarter Service Tunnel** (`ArenaServiceTunnelBuilder.ts`, `136m`), linking directly north to the **Meridian Arena Stage Shaft** sealed door (`-62, 0.28, -272.6`).

---

## 9. Mission 7 & 8 Location Build & Underground Layer

### Permanent Surface Landmarks
- **`loc-service-annex` — KILLA Tower Service Annex** (`(-26, 0.28, -165)`): Windowless concrete/steel loading dock on the East face of Campus Annex with canopy, sliding gate (locked until `confessionShown`), gatehouse (`(-24, -150)`), boom arm barrier, emissive floodlights + ground light pools, and warning signs (`"AUTHORIZED PERSONNEL ONLY"`, `"SUBLEVELS 10-30: SEALED"`). Launches the lazy-loaded Freight Elevator Hall (`ServiceAnnexBuilder.ts`).
- **`loc-campus-annex-roof` — CAMPUS ANNEX ROOF** (`(-68, 32.0, -166)`, `74×74m`, thick `2.2m` slab collider): Mid-rise KILLA Campus rooftop `59m` north of KILLA Tower's north face (`z = -129` vs `z = -70`). Includes parapet walls, twin water tanks, HVAC units, 24m antenna mast + blinking red beacon, painted `"H"` helipad (`(-48, 32, -180)`), and lit **Ascent Shaft Elevator Housing** (locked from surface until post-Mission 7).
- **Founders Square Landing Pad** (`(34, 0.24, -24)`, radius `16m`): Verified clear open-world landing pad for Mission 8.

### Underground Layer Table (`src/game/world/UndergroundPlan.ts`)

| ID | Name | X Range | Z Range | Y Range | Surface Link |
|---|---|---|---|---|---|
| `ug-storm-drains` | Storm Drains | `-160..160` | `336..480` | `-16..-1` | Storm Drains Grate |
| `ug-the-nest` | THE NEST Hub | `-140..-44` | `24..118` | `-18..-2` | `loc-hales-hideout` |
| `ug-metro-ns` | Metro N-S Tunnel | `81..102` | `-420..420` | `-10..-2` | Downtown Metro |
| `ug-metro-se` | Metro SE Spur | `81..410` | `140..200` | `-10..-2` | SE Transit Gate |
| `ug-foothills-underpass` | North Alpine Underpass | `-160..160` | `-460..-390` | `-8..-1` | North Highway |
| `ug-skyway-west-tunnel` | Skyway West Tunnel | `-460..-350` | `-140..140` | `-8..-1` | West Skyway Ramp |
| `ug-the-vault` | **THE VAULT (400×400m)** | `-340..60` | `-385..15` | `-210..-38` | `loc-service-annex` |
| `ug-arena-service-tunnel` | Arena Service Tunnel | `-66..-58` | `-286..-166` | `-30..-20` | Arena Stage ↔ Vault `-16` |
| `ug-ascent-shaft` | Ascent Shaft | `-74..-62` | `-172..-160` | `-38..32` | Vault `-30` ↔ Annex Roof |

*Clearance check*: `ug-the-vault` ceiling (`y=-38`) sits **28m+ below** Foothills Underpass (`y=-8`) and **26m+ below** Metro (`y=-10`). Validated automatically by `validateUndergroundLayer()` inside `runWorldValidator()`.

*Part B population note*: Mission 7 Part B populates existing skeleton rooms (`r_corridor21`, `r_cleaners_wing`, `r_corridor24`, `r_discard_archive`, `r_lower_atrium`, `r_sub30_sign`) in place with zero changes to coordinates, room IDs, or underground clearances.


*Part C population & post-mission note*: Mission 7 Part C populates existing skeleton rooms (`r_hollow_chamber`, `r_ascent_shaft`) and the permanent open-world **`loc-campus-annex-roof`** (`(-68, 32, -166)`) in place with zero changes to coordinates, room IDs, or underground clearances. After `vaultMission7Complete`, THE VAULT stays enterable from the Service Annex in `postMissionSafe` mode (quiet, non-hostile).

---

## 10. THE STRATOSPHERE (Permanent Open-World Altitude Band)

- **Registry Entry**: Registered in `DISCOVERY_LOCATIONS` (`src/game/world/WorldRegions.ts`) as **`loc-stratosphere`** (`y: 520.0`, `requiresSupernatural: 'flight'`).
- **Altitude Bands (`WORLD_ALTITUDE_BANDS` in `src/game/world/WorldPlan.ts`)**: `surface`, `rooftops`, `storm_layer`, `cloud_deck`, and **`stratosphere` (`360–790m`)**.
- **Atmosphere & Soft Ceiling**: Near-black sky gradient, pooled `THREE.Points` starfield, glowing horizon band, curved Earth arc, fog thinning, **Thin Air** speed/boost/heat scaling, and a soft drag/pull flight ceiling from `700m` to `790m` (no hard teleport).
- **Mission 8 Continuity**: Launches from **CAMPUS ANNEX ROOF**, ascends through the storm layer and cloud deck into **THE STRATOSPHERE**, and resolves in **Founders Square** (spared) or on **Campus Annex Roof** (absorbed). All temporary storm debris, lightning, and cloud pillars are removed when Mission 8 ends.

---

## 11. Meridian Bay, Drift Island, Underwater Layer & Water Routes (Permanent Locations)

- **District Promotion**: `res_drift_island` promoted to active district **`drift_island` (`DRF-16`)** centered at `(-340, 2.2, 1900)` (`~250×250m`) in Meridian Bay, wrapped in a permanent swirling fog bank with gentle current pushback until `blackoutCompleted` is true.
- **Drift Island Places (stable IDs, solid collision, warm lived-in timber/barge silhouette)**:
  - `drift_tomas_house` (`-340, 2.2, 1900`): kitchen, bunk, windowsill shortwave radio, and cracked mirror framed for camera.
  - `drift_dive_shed` (`-358, 2.2, 1894`): hand lamps, coiled rope, dive tanks, workbench.
  - `drift_dock` (`-340, 2.2, 1832`): bare chalk drawing planks, net-mending racks, bobbing moored skiff.
  - `drift_dees_gym` (`-292, 2.2, 1868`): sparring mat, heavy bag, speed bag, worn boxing gloves.
  - `drift_pips_roof` (`-378, 6.4, 1918`): elevated roof deck reached via stair ramp with mattress & brass telescope.
  - `drift_lighthouse` (`-432, 9.2, 1958`): rocky outcrop (`lm-drift-lighthouse`), spiral stair climb, relightable lamp room (`[E]`).
  - `drift_common_kitchen` (`-322, 2.2, 1918`): sailcloth awning, long timber tables, fire-barrel stove.
  - `drift_boat_yard` (`-272, 2.2, 1922`): two boats under repair, draped sails, spare timber, and a second bobbing fishing skiff.
  - `drift_cellar` (`-340, -0.9, 1900`): low under-house cellar blockout with sandbags, pulley beam, and rope rig.
  - **Connections**: Walkable rope bridges (`di_rope_bridge_w`, `di_rope_bridge_e`) link the central stilt village walkways directly to both outer lashed barges. All 9 places registered in `WorldRegions.ts` (`loc-dive-shed` split cleanly from `loc-tomas-house`).
  - **Ambient Life**: `12` instanced villagers (simulated near player only) + one-eyed stray dog **Cinder** (`drift_dog_cinder`, idle/wander only).
  - **Dive Sites**: `dive-site-1` (`-322, -7.8, 1762`), `dive-site-2` (`-478, -9.6, 1882`), `dive-site-3` (`-212, -9.2, 1956`) — sunken junk & empty KILLA crates.
- **KILLA Harbor Patrol Station (`loc-harbor-patrol-station`)**: Waterfront landmark at `(-268, 0.96, 522)` connected to the RoadGraph via `patrol-srv-jct` (`-268, 1.52, 448`) → `patrol-srv-bay` (`-268, 0.96, 512`), featuring command building, fuel depot tanks, rotating `17.5m` searchlight tower, and seabed-piling boat dock. `bay-approach-w` split into `bay-approach-w-1` / `bay-approach-w-2` (updated in `BusSystem.ts`).
- **The Barge Graveyard (`loc-barge-graveyard`)**: Anchored derelict barges centered at `(-360, 1180)` (`7` barges, `3` rusting crane landmarks, anchor chains down to seabed, hanging ropes, **passable underwater hide gaps beneath hulls**). Streamed in/out with full collider/geometry/material disposal and lightweight distant crane silhouettes when unloaded.
- **Underwater Layer (`uw-meridian-bay`, `WaterPlan.ts`)**: `x: -1020..240, z: 540..2240, y: -18..-0.35`, verified non-overlapping with Storm Drains (`z <= 424`), THE VAULT (`z <= 15`), and Skyway West Tunnel (`y = 24..34`). Uses scrolling fake-caustics `CanvasTexture`, surface light shafts, instanced kelp/debris, deep-chunk derelict wreck ribs & anchor chains, visible bobbing channel buoys at hide clusters, Harbor pier pilings grounded into seabed, and `256×256m` chunked streaming with full `.dispose()`.
- **Water Route Layer (`WATER_ROUTES`)**: `wr-smuggler-channel` (unlit City → Graveyard → Drift Island), `wr-harbor-graveyard`, `wr-island-approach-e`, and `3` KILLA patrol boat loops (`wr-patrol-inner`, `wr-patrol-graveyard`, `wr-patrol-outer-screen`). Validated by `validateWaterAndUnderwaterLayer()` inside `runWorldValidator()`.
