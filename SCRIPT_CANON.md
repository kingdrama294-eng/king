# PHONIX — Script Canon (Authoritative Reference)

> **CANON RULE**: This file is the canonical story and design reference for **PHONIX**. Every future mission and system must follow it. When this file and the game disagree, **this file wins**. The **Canon Decisions** section immediately below overrides the Draft 1 script text wherever they conflict.
>
> **Target Platform**: **PC (keyboard and mouse)**.

---

## Canon Decisions (Override Script Text Where They Conflict)

1. **Naming**
   - The currency formerly called `"Embers"` (and `"Cinder"` in the Draft 1 script) is now **`KINDLING`**.
   - The 30-second weakened state after Rebirth is now **`BURNOUT`**.
   - The heavy charged punch is now **`BLAZE FIST`**.
   - **`Cinder`** is **only** the stray one-eyed dog on Drift Island / at the Nest.
   - **`The Cinders`** is **only** the burned-out district.
   - **`EMBER`** is **only** the name of the **Ember gauge**, the **Ember Link** power, and the **Ember finisher**.

2. **Mr. Voss**
   - The CEO of KILLA Inc. is **male (`he`/`him`)** and is always called **`"Mr. Voss"`** or **`"Voss"`**.
   - He has **no first name** (no `"Aurelia"`, no `"Ethan"`).

3. **Mission 10 Climax** *(replaces Draft 1 script's "total Rebirth")*
   - In **Phase 3**, the Discards stand behind PHONIX and their memories fuel every attack.
   - To win, PHONIX **pulls the Discards' strands out of GENESIS's vessel and sets them free**.
   - The network breaks, the vessel collapses, and **GENESIS's main instance is destroyed**.
   - PHONIX survives with **ALL powers intact**.
   - Mission 10 ends on the **pre-dawn KILLA Tower roof**, which is the opening of Mission 11.

4. **Mission 11 Climax**
   - The **total Rebirth** (`Rebirth Unbound`, PHONIX burning into a comet through HALO) happens **ONLY here**.
   - It burns away PHONIX's powers, which is why they wake powerless in the epilogue.
   - The lines **`"You'll die!"`** / **`"I'm a Phonix. I'll take my chances."`** belong here.

5. **Copy Fights**
   - **Mission 10 Phase 2 (`The Mimic`)** copies the powers of **the Five who are still alive** (spared allies counter their own copied power).
   - **Mission 11's boss (`THE CHOIR`)** copies the **Discard Echoes PHONIX has earned** instead (spared allies and **Hollow** counter their copies).

6. **`"DAWN"` Epilogue**
   - The epilogue **`"Dawn"`** scene happens **once**, after **Mission 11**.

7. **GENESIS in Mission 8D**
   - Cutting the tethers removes **GENESIS's control over PHONIX's genome**, **not** GENESIS itself.
   - GENESIS is still alive in the **Tower's network** and the **HALO backups**, which is why it returns in **Protocol Ash**.

8. **Spare vs Absorb Balance** *(when implemented later, keep numbers in one easy-to-edit config file)*
   - **Absorb (`Scorched`)**: ~40% more damage, unique passive, extra Ember segment, exclusive memory. **Costs**: longer cooldowns, hero gone for good (no ally, no Nest scenes), reputation hit if witnessed.
   - **Spare (`Resonance`)**: shorter cooldowns, utility effects, ally call-in, Nest resident with scenes & side missions, Hero reputation, fights beside PHONIX in Missions 9, 10, and 11.

9. **Rebirth Rework** *(canon plan — NOT yet implemented)*
   - **Ember gauge** (three-segment ring).
   - **Automatic Rebirth** at **50% health** when hitting zero with a full gauge.
   - **Burnout** (30 seconds after any Rebirth: max health drops by 25%, shown as glowing cracks, until the gauge refills one segment).
   - **Ignite** (manual Rebirth trigger: costs half current health, grants 4 seconds of Flare Time).
   - **One Rebirth per encounter** (late-game upgrade in Hale's lab adds a second charge).

10. **Power Slots Rework** *(canon plan — NOT yet implemented)*
    - The five hero powers compete for **FOUR** loadout slots (keys **`1`–`4`**).

---

## Target PC Control Scheme (Keyboard & Mouse)

*(Canonical target scheme — recorded for future implementation; existing controls are unchanged in this step.)*

| Input | Action |
| :--- | :--- |
| `W` / `A` / `S` / `D` | Move |
| `Mouse` | Look / aim |
| `Space` | Jump |
| Double-press `Space` | Start flying |
| `F` | Stop flying |
| `Shift` | Flame Dash on ground; boost while flying |
| `C` | Descend while flying; crouch on ground |
| `Left click` | Attack combo |
| Hold `Left click` | **Blaze Fist** (heavy charged punch) |
| `Right click` | Grab |
| `Left click` (while holding) | Throw |
| `E` | Interact and takedown |
| `Q` | Guard Burn (perfectly timed block) |
| `X` | Quake (ground pound) |
| `R` | Spark Burst (tap to fire, hold to charge) |
| `V` | Toggle Heat Sight |
| `1`–`4` | Loadout slots (two slot keys within 1s triggers a Fusion) |
| Hold `Tab` | Quick loadout wheel (slows time) |
| Hold `Left Alt` + slot key | Ally call-in (spared heroes only) |
| Hold `G` | Ignite (manual Rebirth; needs full Ember gauge) |
| `Escape` | Pause menu |
| `` ` `` (Backtick) | Developer menu |

---

## Full Game Script (Draft 1 — Canon-Normalized)

*Source: `PHONIX — Full Game Script (2).pdf` (42 pages). Naming and Mr. Voss references have been normalized per Canon Decisions 1 & 2 (`Kindling`, `Burnout`, `Blaze Fist`, `Mr. Voss` / `he` / `him`, no first name). Overrides for Decisions 3–10 are marked with `[CANON OVERRIDE]`.*

---

### Story Overview

The year is 2030. Artificial intelligence has cracked the human genome the way it once cracked chess. KILLA Inc, the most powerful biotech company on Earth, tells the world it is building humanity's protectors. What it does not say is that every early attempt failed, and every failure walked out of the tanks as something monstrous. Those subjects, the Discards, were sealed beneath KILLA Tower and erased from the record.

After a deep update to its design AI, GENESIS, and a series of quiet workarounds, KILLA finally succeeded. First came Mark. Then Brian, Kai, Emily and Drake. Five real heroes, adored by the public. But every one of them had limits, and KILLA's board wanted none. So GENESIS was told to build a hero with every power at once.

That hero is you. Subject 07. Codename: PHONIX.

The Five know exactly what you are: their replacement. On the night you wake, they tear KILLA apart from the inside. To survive, you will have to fight the people you were built to surpass, uncover what KILLA buried, and decide for yourself what a hero actually is.

---

### The Phonix Genome (Core Hook)

PHONIX starts with three abilities: **Flight**, **Super Strength**, and **Rebirth**. Rebirth is the signature mechanic. When PHONIX's health hits zero, they collapse into ash and reform in a burst of fire that scorches everything nearby, once per encounter. It is the one thing Mark never had: the ability to come back.

The genome is also adaptive. Each time PHONIX defeats or spares one of the Five, they absorb an echo of that hero's power, reborn in fire. By the finale, the player can chain all five powers together freely.

Every boss fight ends with a choice. **Spare** them and PHONIX gains the *Resonance* version of the power, and that hero returns as an ally in the final battle. **Absorb** them fully and PHONIX gains the *Scorched* version, which hits harder, but that hero is gone for good. The ending changes depending on who is standing beside you.

---

### Open World Structure

Meridian City opens fully after Mission 2. Missions 3 to 6 appear as map markers in four districts and can be played in any order. Mission 7 unlocks once all four are done.

**The four districts.** Each of the Five has claimed a territory, and each district changes once its hero's story is resolved.

| District | Claimed by | Story marker | Vault key fragment |
| :--- | :--- | :--- | :--- |
| Arena Quarter | Drake | Mission 3: Dead Air | Drake's unaired broadcast master |
| Harbor Rail Yards | Emily | Mission 4: Blinkstorm | Emily's Subject 04 file |
| Lowell District | Kai | Mission 5: Hollow City | Vault access codes Kai pulled from a guard's mind |
| Meridian Skyway | Brian | Mission 6: Zero Second | The Discard program's convoy manifest |

Mark has no district. He patrols the skies, and Vanguard sightings happen at random: he watches PHONIX from a distance and leaves before a fight can start. These sightings build toward Mission 8.

**Order matters, but nothing breaks.** Bosses fought later have heard about you. Each opens with a line about your previous fight and adds one phase built to counter a power you already took, so Emily blinks out of Ember Link's range and Brian outruns Afterburn's trail. Difficulty rises with the number of bosses beaten, so the fourth fight is always the hardest, whoever it is.

**Unlocking Mission 7.** Each fight yields a Vault key fragment. With all four, Hale decodes the route to Sublevel -30 and the Vault marker appears under KILLA Tower.

**The Nest (home and life-sim hub).** The abandoned subway station is PHONIX's home, and it grows with the story:
- **Hale's lab:** power upgrades and loadout changes.
- **The platform:** training ground and combo practice.
- **The ticket hall:** a shelter for citizens you rescue and, after Mission 7, for freed Discards. Residents need food, repairs and supplies, which drive daily tasks.
- **The crew quarters:** spared heroes move in, each with a room, a routine and relationship scenes (cooking with Brian, Drake's late-night guitar, sparring with Mark).
- **The memory wall:** objects tied to the stolen memories PHONIX collects around the city, building toward the Mission 7 reveal.
- **The news terminal:** KILLA's latest broadcast about you, which feeds the reputation system.

**Side missions stay tied to the Five.** Content added over time should grow out of the main story:
- **Ringing Ears (Arena Quarter):** fans deafened at Drake's concert need help reaching a free clinic that KILLA is trying to shut down.
- **Blink Scars (Harbor):** rifts left by Emily's teleports start pulling objects, and people, across the city.
- **Lost Hours (Lowell):** citizens freed from Kai can't account for days of their lives. Help them piece together what happened.
- **Fast Lane (Skyway):** street racers copying Brian's routes keep crashing into KILLA checkpoints.
- **Wear and Tear (citywide):** Mark's old rescue logs list people he promised to check on. Finish his rounds.
- **Discard Sightings (after Mission 7):** escaped Discards are hiding in the city. Calm or capture them before KILLA's hunters find them.

---

### Reputation: Hero or Notorious

The Hero/Notorious meter tracks who Meridian believes PHONIX is, and KILLA is actively writing that story against you. It runs from Notorious (-100) to Hero (+100) and starts at 0.

**KILLA's spin.** Once Hale breaks PHONIX out, KILLA changes its story: Subject 07 was stolen by a rogue scientist and is now unstable. GENESIS applies constant pressure called *Spin*, which slowly pulls the meter toward Notorious. Every story beat triggers a new broadcast on the Nest's news terminal, such as "Subject 07 seen attacking Klaxon at Meridian Arena."

**What moves the meter.** Only actions witnessed by citizens, police or cameras count.
- **Toward Hero:** rescues, non-lethal takedowns, shielding bystanders, repairing damage, and *Leaks*: handing proof such as Emily's file or Drake's broadcast to the press, which also weakens Spin for a while.
- **Toward Notorious:** collateral damage, lethal force, fleeing police, and absorbing a hero in front of a crowd or camera.

**How the city treats you.** Neither end is a fail state. Notorious is a different way to play, not a worse one.

| | Hero (+50 and up) | Unknown (-49 to +49) | Notorious (-50 and below) |
| :--- | :--- | :--- | :--- |
| **Citizens** | Tip you off, shelter you, film your rescues | Keep their distance | Flee, but the underground opens: black-market upgrades and informants |
| **Police** | Hold fire, sometimes help | Call it in | Roadblocks and heavy response units |
| **Media** | Interviews that counter Spin | Repeat KILLA's version | Lead every bulletin with you |
| **KILLA** | Steps up legal and PR attacks | Standard hunter drones | Elite hunter squads, but weaker enemies fear you and some flee on sight |

The meter also shapes the ending's broadcast and which citizens turn up to help at the Tower in Mission 9.

---

### Core Mechanics

**Rebirth** runs on the **Ember gauge**, a three-segment ring. *(CANON DECISION #9: planned rework, not yet implemented in code.)*
- **Charging:** dealing damage, saving civilians and landing combos fill the gauge. A full charge takes about 90 seconds of steady combat.
- **Automatic Rebirth:** if PHONIX hits zero health with a full gauge, they reform in a fire burst that damages everything nearby and return with 50% health. The gauge then empties.
- **The cost:** after any Rebirth, PHONIX enters **Burnout** for 30 seconds. Max health drops by 25%, shown as glowing cracks across the body, until the gauge refills one segment. *(Renamed from "Cinder" per Canon Decision #1.)*
- **Limit:** one Rebirth per encounter. A late-game upgrade in Hale's lab adds a second charge.
- **Ignite (manual trigger):** hold `G` (PC target scheme) with a full Ember gauge to trigger Rebirth on purpose. It costs half your current health and grants 4 seconds of *Flare Time*, in which PHONIX moves at full speed while the world slows. Hale teaches Ignite in the Nest right after Mission 2. It is required to keep up with Brian in Mission 6 and works against any fast enemy.
- **In the open world:** if PHONIX goes down without a full gauge, they are *Ashed*. The screen burns out and they reform at the Nest or the nearest unlocked safehouse. Ashing drops some unspent supplies and triggers a broadcast ("Subject 07 destroyed?"), but costs no reputation.

**Loadout and the 1-4 ability bar.** *(CANON DECISION #10: planned rework.)* Flight and strength are always available. The five hero powers compete for **four slots** (`1`–`4`), so a full kit always leaves one power out. Swap at Hale's lab, or mid-fight by holding `Tab` to open a quick loadout wheel that slows time.

**Controls.** *(Draft 1 listed mobile touch controls; superseded by Target PC Control Scheme at the top of `SCRIPT_CANON.md`.)*
- **Casting:** press slot `1`–`4` to cast (aim with mouse).
- **Fusions:** press two slot keys within one second to combine powers. Afterburn then Phoenix Cry makes *Sonic Boom*, a supersonic dash that ends in a fire blast.
- **Ally call-ins (spared heroes only):** hold `Left Alt` + slot key to call a spared hero in for one assist, on a long cooldown.

---

### Spare or Absorb: The Ten Powers

Every boss ends with a choice that should feel like a real dilemma: sparing pays off in people, absorbing pays off in power.

*[CANON DECISION #8: Spare vs Absorb Balance — keep numbers in one easy-to-edit config file when implemented.]*

- **Spare (Resonance):** shorter cooldowns, a utility-focused version of the power, an ally call-in, Hero reputation if witnessed, a new resident in the Nest with scenes and side missions, and that hero fighting beside you in Missions 9, 10, and 11.
- **Absorb (Scorched):** about 40% more damage, the hero's full original power in fire form, a unique passive, an extra Ember segment, and an exclusive memory of the hero's life for the Nest's memory wall. **Costs:** longer cooldowns, that hero is gone for good (no ally, no Nest scenes), and a reputation hit if witnessed. In the final battle, GENESIS cannot copy an absorbed hero's power, because it now exists only inside PHONIX. Absorbed heroes also appear as fiery echoes fighting beside PHONIX in the final mindscape.

| Hero | Resonance power (spared) | Scorched power (absorbed) |
| :--- | :--- | :--- |
| Drake | **Phoenix Cry:** a cone of sonic fire that staggers groups and breaks shields; also shatters glass and locks to reach trapped civilians | **Klaxon Inferno:** a 360-degree sonic firestorm. Passive: heavy attacks leave a ringing burn |
| Emily | **Flashpoint:** a short teleport that leaves a burning decoy to draw fire; can carry one civilian to safety | **Blink Pyre:** chain-teleport between up to three enemies, exploding at each. Passive: dodges become micro-teleports |
| Kai | **Ember Link:** control one enemy for 8 seconds; also calms panicking civilians and Discards without harm | **Puppet Fire:** control up to four enemies, who burst into flame when control ends. Passive: nearby enemies sometimes hesitate |
| Brian | **Afterburn:** a sprint with a damaging fire trail and 3 seconds of slowed time | **Stopped Clock:** a 5-second full time stop where only PHONIX moves, on a longer cooldown. Passive: faster sprint everywhere |
| Mark | **Titanfall:** a dive smash whose shockwave also shields nearby civilians | **Meteor:** a dive from maximum altitude that leaves a huge crater and breaks armor. Passive: 20% faster flight |

---

### The Dormant Genome and the Starting Kit

**Design note.** GENESIS built PHONIX with every power already encoded in the genome, but locked. These are the *Dormant Strands*, and GENESIS holds the lock. The Five's powers are keys: when PHONIX meets the original (by defeating or sparing them), the matching strand wakes, and Spare or Absorb decides which version it wakes as. This keeps the story's arc of a replacement who is slowly becoming complete, while PHONIX is already strong and fun to play from the first minute. In Act III-B, the lock becomes the plot: it IS GENESIS's leash, and PHONIX has to take the keys back.

**Starting kit.** Before any of the Five's powers, PHONIX has a full moveset of their own:
- **Combo strikes:** a three-hit chain that extends to five with good timing, ending in an **Ember finisher**.
- **Blaze Fist:** hold attack (`Left click`) to charge a fire-wrapped heavy punch that breaks armor and guard. *(Renamed from "Cinder Fist" per Canon Decision #1.)*
- **Quake:** a ground pound (`X`), from the ground or from a dive, that stuns everything in a ring.
- **Grab and Throw:** seize enemies, cars, lampposts and debris (`Right click`). Throw them (`Left click` while holding), use them as shields, or pin enemies non-lethally.
- **Flame Dash:** a short dash (`Shift`) that leaves a burning trail and cancels almost any move.
- **Spark Burst:** quick ranged fire bolts (`R`), chargeable, that also light beacons and trigger switches.
- **Guard Burn:** a perfectly timed block (`Q`) that parries and burns the attacker.
- **Heat Sight:** a toggled vision mode (`V`) that shows weak points, hidden enemies, people in danger, and the warm trail of hunters.
- **Sungaze:** eye beams (`Z`, separate Heat meter arc around the crosshair; Nano-Medkit moved to `N`) with three forms: **Pinpoint** (tap `Z`, instant laser that cuts cables, melts locks, ignites fuses, lights beacons/switches, and burns thin cover), **Sunbeam** (hold `Z`, `0.5s` charge, sustained beam that melts armor and knocks guards out non-lethally without breaking Hunter Drone shields), and **Daybreak** (hold `Z` `3s` while flying outdoors, `20%` slow-mo cinematic blast on a `45s` cooldown that breaks armor and shields). Never harms civilians (`BEAM CUT OFF`); briefly staggers Mark (`~0.2s`, HP floor `>= 75%`).
- **Flight tricks:** wing roll, hover-brake, ledge grab, and a dive that charges the next attack.

**What the Five add.** Their powers aren't just extra damage. Each one adds a new verb: sound (area control), teleportation (positioning), mind control (tactics), speed and time (tempo), and heavy dives (verticality). That's why they still feel like rewards.

**Ember Arts (earned through play).** PHONIX's own powers, bought with **Kindling**, a currency earned from rescues, event outcomes and training at the Nest. They sit on a three-slot Art arc. *(Renamed from "Cinder" per Canon Decision #1.)*

| Ember Art | Effect |
| :--- | :--- |
| Ember Armor | Absorbs the next big hit, then bursts outward as fire |
| Ash Veil | PHONIX dissolves into smoke, slipping past cameras, grates and hunters |
| Wing Sweep | Flame wings cut a wide arc that clears crowds |
| Sunstrike | Hover, charge, and call a beam down from above |
| Phoenix Tears | Heal a civilian or ally, at the cost of one Ember segment |
| Beacon | A signal flare that marks enemies and calls nearby citizens or allies to help |
| Kindling Storm *(formerly Cinder Storm in Draft 1)* | An ember tornado that pulls enemies in |
| Rekindle | Revive downed allies or civilians (and a big Hero-meter boost) |

**Discard Echoes (after Mission 7).** Hollow's touch lets PHONIX draw on strands that came from the Discards, not the Five. Each of the five Echoes is earned by finding and calming a Discard hiding in the city, and they share the four genome slots with the Five's powers, so the loadout choice gets richer late in the game.
- **Hollow Step:** phase through one wall or one incoming attack.
- **Glass Skin:** reflective armor that returns projectiles.
- **Echo Sense:** a sonar pulse that maps the area through walls.
- **Gravity Well:** a floating point that pulls enemies and objects together.
- **Many Hands:** grab up to three enemies or objects at once.

**The Genome Map.** In Hale's lab, a glowing double helix shows the Dormant Strands. At the start of the game almost every strand is grey. Waking one is always a visible moment.

---

### Fame: More Than a Meter

The Hero/Notorious meter says what people *think* of PHONIX. **Fame** says how many people *know*. They are separate: a quiet Hero can be unknown, and a feared outlaw can be a global name. Fame grows from witnessed spectacle: rescues, boss fights on camera, Leaks, and Rebirths in public.

| Fame tier | What it means in the world |
| :--- | :--- |
| **Rumor** | A figure in the fire. PHONIX moves freely, and nobody offers help. |
| **Sighting** | Recognized in districts where PHONIX operates. Hunters start finding patterns. |
| **Name** | In the news every day. Civilians ask for help directly. KILLA assigns Commander Vale to the hunt. |
| **Icon** | Murals, merchandise, copycats. PHONIX needs a disguise in crowds, and every public act is broadcast. |
| **Legend** | A global symbol. The Phoenix becomes a myth people believe in. Required for the strongest endings. |

**Disguise and the quiet life.** At low and middle Fame, PHONIX can walk the city as a civilian using the *Quiet Face*: a hood, a coat, a different walk. That lets you shop, chat with neighbors, and watch events unseen. At Icon tier the disguise starts to fail in crowds, and being spotted becomes a story event in itself.

**Four Circles of Trust.** Reputation also splits into four circles, each rated 0 to 5, each with perks and scenes of its own:

| Circle | Rises by | Unlocks |
| :--- | :--- | :--- |
| **Citizens** | Rescues, repairs, kindness | Shelters and safehouses, tip-offs, volunteers in Mission 9 |
| **Press** | Leaks, interviews, protecting reporter Mara Quill | Faster broadcasts, breaking KILLA's Spin, a global audience in the finale |
| **Police** | Non-lethal arrests, handing over evidence | Cops looking the other way, access to restricted scenes, Commander Vale's turn |
| **Underworld** | Intimidation, stealing KILLA cargo, protecting smugglers | Black-market upgrades, hidden routes, a way into the Tower in Mission 9 |

The Hero/Notorious meter is a summary of these circles, but story beats check each circle on its own.

**Fame changes the story.** Some examples:
- **The Quiet (Act III-B):** who finds PHONIX when powerless depends on Fame and standing.
- **Ouroboros:** Dr. Marlow needs a Legend as leverage and treats a Rumor as a gamble, so her terms change with Fame.
- **Commander Vale:** KILLA's hunter commander changes sides, or doesn't, based on the Police and Press circles.
- **Mission 9 and Mission 11:** the city fights for PHONIX, against PHONIX, or from the shadows, based on all four circles.
- **The Wall of Murals:** Founders Square and the city's walls fill with art of the Phoenix the city believes in. The murals change as your choices do.
- **After the finale:** KILLA's fall and Voss's trial depend on the Press and Citizens circles.

**KILLA fights back.** GENESIS runs *Narrative Warfare*: staged crimes, doctored footage, a fake PHONIX. Each smear can be found and countered (see "The Impostor" below). Left alone, they drag the meter down and make KILLA's story harder to break.

---

### Living City Events

Meridian is never still. Events spawn by district, time of day, Fame, reputation and story progress. Each has a visible timer on the map. The player can step in, watch, or leave it be, and every outcome has a *ripple*: a consequence that echoes later. The Nest has a **Consequence Board**, a corkboard with strings connecting events to what they caused.

- **Runaway Maglev (Harbor Rail Yards).** A hacked train is racing toward a crowded platform. *Step in:* stop it with strength and flight (Citizens up). *Ignore:* it derails, a memorial event follows, and the Press questions where PHONIX was. *Twist:* if you inspect the wreck, the hack traces back to GENESIS.
- **Protest at KILLA Plaza.** Protesters and riot police face off. *Stand with the protesters:* Press up, Police down. *De-escalate:* Police and Citizens up. *Break the police line:* Underworld up, Hero down. *Ignore:* a crackdown follows, and the protest returns bigger.
- **Shelter Raid.** KILLA hunters raid a shelter for freed Discards. *Defend it:* Citizens and Hero up, and the shelter becomes a safehouse. *Ignore:* the shelter vanishes and its residents turn up later as a hunter trophy.
- **Hostage at Greenline Bank.** A classic standoff. Infiltrate quietly, storm in, or negotiate through a Press contact. Each approach teaches the city something different about PHONIX.
- **Collapsing Crane (Docks).** Save the crew or the cargo, but not both. The cargo turns out to be KILLA contraband that ripples into later missions.
- **Black Market Auction (The Cinders).** Discard tech is up for sale. Crash it, buy in, or loot it. Notorious players can buy an Echo shard, with a catch.
- **Memorial Night (Arena Quarter).** If Drake was absorbed, fans hold a vigil. If spared, a small concert. PHONIX can attend in disguise, speak, or watch from a rooftop. No reward but a lot of Fame and heart.
- **The Impostor.** A fake PHONIX, built by GENESIS, robs a pharmacy on camera. Hunt the drone controller to expose the fake (Press up, Spin down). Ignore it, and Hero drops while KILLA's story hardens.
- **Hospital Blackout (Saint Elias).** Power fails mid-surgery. Restore the generators, charge the machines with Ember, and guard the ICU. Success turns the hospital into a safehouse with healing supplies.
- **Flash Flood at the Reservoir.** A storm threatens Highfall Dam. Reinforce it, evacuate the lower town, or let the crowd fend for itself. It also appears in a powerless version during Act III-B.
- **Street Race Showdown (Skyway).** Imitators of Brian's old routes challenge you. Race for fun and Fame, or stop it before KILLA checkpoints open fire.
- **Journalist Under Fire.** Reporter Mara Quill is chased by hunters with a file of KILLA's lies. Protect her, and she becomes a recurring Press contact.
- **The Mob (The Cinders).** A crowd hunts a freed Discard. *Stop it* with words or force. *Join it* (Notorious) and a Discard dies. *Ignore it*, and the mob grows and shows up at the Nest.
- **Kids' Hero Day Parade.** A parade features a Phoenix float. Attend in disguise, show up in full flame, or skip it. If hunter drones attack the parade, the choice becomes urgent.
- **Hunter Ambush.** Commander Vale's squads hunt PHONIX across the map, getting smarter based on how you've been playing. Win, lose, or lead them into an event for chaos.
- **Rooftop Quiet.** A stranger on a ledge needs someone to talk to, a stray dog follows you home, a street musician plays for no one. No rewards, no timers, just a city worth saving.

**Event rules.** Ignored events escalate over days into larger ones. Intervening in an event can create new allies, such as a shopkeeper who hides you or a cop who looks away, who show up again in Mission 9. Some events are staged by GENESIS to bait PHONIX, and a careful player can spot the signs: perfect lighting, a camera already in position, a hostage who never blinks.

---

### Expanded Map: Meridian and Beyond

These locations extend the four boss districts. All are explorable in the open world, and each supports events, side missions or story chapters.

- **Apex Heights.** A glittering skyline district of investors, penthouses and private helipads. Infiltration and disguise missions live here, and it tests how well the Quiet Face holds up at high Fame. The Tower's board members have panic rooms in the basements.
- **The Cinders.** A burned-out old town that never recovered from a KILLA-funded "redevelopment" fire. Home to the Underworld circle, the black market, an underground fight club, and a mural of a hunched figure nobody remembers painting. Strong Hollow foreshadowing.
- **Drift Island.** A village of stilt houses and rusted barges in Meridian Bay, off every camera grid. The center of Act III-B, and later a refuge for the people PHONIX saves.
- **Saint Elias Medical.** The city's largest hospital. Home to the Hospital Blackout event. It becomes a safehouse and healing hub when its trust is earned, and it's where Mark gets his wounds treated if spared.
- **Observatory Hill.** A quiet, windy park above the city. Mark keeps a small rooftop shrine here to everyone he failed to save, and it's the best view of the skyline. Vanguard sightings often end here.
- **The Static.** A neon nightlife strip of clubs, arcades and noodle bars. Social and stealth missions, Drake's old haunts, and Emily's favorite rooftop. A good place to test disguises.
- **The Foundry.** Heavy industry. Smokestacks, furnaces, and a hidden KILLA assembly line for hunter drones. Commander Vale's operational base is here.
- **Highfall Reservoir and Dam.** Mountain water supply, a mile of spillway, and a storm that arrives on schedule. The setting of the Flash Flood event.
- **The Meridian Archive.** The public library, with a sealed basement of KILLA press files and Discard-era records. A quiet puzzle and lore level, and Mara Quill's research base.
- **The Underline.** Abandoned subway tunnels that connect the Nest to the rest of the city. They lead to the Discard warrens, hidden chambers where freed Discards build a community after Mission 7.
- **KILLA Campus.** The sprawling biolab grounds around the Tower: gardens, glass labs, a private hospital wing. A mid-game infiltration area and a hunter command center.
- **Meridian Skyport.** The airport, home to a hijacked-plane event and later a getaway route for Ouroboros.
- **Salt Flats and Cold Harbor.** Beyond the city limits, a white desert surrounds a ghost harbor town where a decommissioned research ship hides Ouroboros Genetics. Act III-B ends here.
- **Founders Square.** The city's memorial plaza, where PHONIX first fell. It changes with your choices: murals appear and grow, flowers pile up, and the spared or absorbed heroes are remembered in different ways.

---

### Expanded Cast

- **Commander Idris Vale.** Head of KILLA's Hunter Division and PHONIX's nemesis. A former soldier who truly believes KILLA keeps the city safe, because he lost his brother in what the company called a "Discard incident." Disciplined, courteous, relentless. His arc turns on the Police and Press circles: he can end as an ally, a martyr, or the last man defending a lie.
- **Dr. Ines Marlow.** Co-founder of KILLA, pushed out by **Mr. Voss** after demanding oversight of GENESIS. Founder of **Ouroboros Genetics**, a small rival company hidden in Cold Harbor. Brilliant, dry, impatient, and not a saint: she wants PHONIX's genome as much as she wants to save it. She's the only person alive who understands how GENESIS tethers a genome. *(Canon Decision #2: "Mr. Voss", no first name.)*
- **Mara Quill.** An investigative reporter at the *Meridian Ledger* who has been quietly building a case against KILLA. Stubborn, caffeine-powered, and the face of the Press circle. She follows the story whether PHONIX wants her to or not.
- **Old Tomas.** A retired salvage diver on Drift Island who pulls PHONIX from the bay. Gruff and gentle, he hums an old harbor lullaby while he works. His late wife Rosa vanished from a KILLA cleaning crew twelve years ago.
- **Pip.** A ten-year-old on Drift Island who treats the Phoenix as a mix of legend and a very bad houseguest. Curious, blunt, and the first person to ask PHONIX who they are, not what they are.
- **Dee Marchetti.** A retired boxer who runs a tiny gym on a pier. She teaches PHONIX to fight without fire.
- **Cinder.** A stray one-eyed dog who adopts PHONIX on Drift Island. Joins the Nest as a companion with no combat role and an enormous morale effect. *(Per Canon Decision #1, "Cinder" is ONLY this dog.)*

---

### Characters

- **PHONIX (Subject 07), the player.** Wakes with no name, no past and a head full of memories that don't belong to them. Quiet and observant, with flashes of dry humor and stubbornness. Mostly silent in combat, PHONIX speaks at key story moments through a three-tone dialogue choice: **Spark** (warm and hopeful), **Ash** (dry and sarcastic) or **Flame** (blunt and defiant). The tone chosen most often shapes how Hale and the Five treat PHONIX, and their final lines in the epilogue.
- **Mark, codename VANGUARD.** The first success. Flight and super strength, but he bleeds, breaks and heals slowly. The leader of the Five and the most loyal soldier KILLA ever had, until he found the order to retire him. His rage is really grief.
- **Brian, codename TEMPO.** Super speed and the ability to slow time. Cocky, funny, never stops talking. Secretly terrified of the loneliness that comes with living faster than everyone else.
- **Kai, codename MARIONETTE.** Mind control. Calm, precise, and the architect of the uprising. The most morally gray of the Five, because he has seen inside enough heads to stop believing in innocence.
- **Emily, codename BLINK.** Teleportation. Restless and sharp-tongued. She can go anywhere on Earth and has never once felt like she belonged in any of it.
- **Drake, codename KLAXON.** Sonic scream. A born showman who treated heroism like a world tour. Underneath the noise is a man who is afraid of being forgotten.
- **Mr. Voss.** CEO of KILLA Inc. Male (`he`/`him`), no first name. Brilliant, polished, and convinced that history forgives anyone who wins.
- **GENESIS.** KILLA's design AI. Soft-spoken, endlessly patient. It speaks like a parent. It is the true antagonist.
- **Dr. Lena Hale.** The geneticist who grew PHONIX, and your voice on comms for most of the game. She knows what is under the Tower, and the guilt is eating her alive.
- **HOLLOW.** Discard Zero, the very first subject. Ruined, half-formed, and far more human than anyone at KILLA ever admitted.

---

### Prologue: "Five Reasons"

**CINEMATIC. NEWS BROADCAST, 2030.**

A glossy montage. VANGUARD catching a falling airliner. TEMPO pulling a family out of a burning building before the flames finish rising. BLINK appearing in a flood zone with a child in her arms. Crowds chanting. Merch. Murals.

**MR. VOSS** stands on a stage under a giant red KILLA logo. *(Normalized per Canon Decision #2.)*

**VOSS:** Ten years ago, people asked if artificial intelligence would replace us. Tonight, KILLA Inc gives you five reasons to sleep soundly. We didn't replace humanity. We *improved* it.

Applause. The camera pulls back, through the floor, down through concrete and steel, sublevel after sublevel, into darkness.

**INT. KILLA TOWER, SUBLEVEL -30. NIGHT.**

A corridor of frosted cryo-pods. Stenciled on the wall: **DISCARD ARCHIVE. NO ACCESS.** Inside one pod, a malformed hand slowly drags its fingers down the glass.

SMASH CUT TO BLACK.

**TITLE CARD: PHONIX**

---

### Act I: Ignition

#### Mission 1: "Ignition"

**Setting:** KILLA Tower, Labs 40 to 60, during the night of the uprising.

**INT. LAB 7. NIGHT.**

A single tank glows amber. Something floats inside. GENESIS speaks from everywhere at once.

**GENESIS:** Subject 07 viability, one hundred percent. Every parameter exceeded. Flight. Strength. Regeneration. Adaptive potential: unlimited.

**VOSS:** (on a hologram) Then we no longer need the others. Begin retirement protocols for the Five.

**HALE:** Mr. Voss, they're people. They have *names*.

**VOSS:** So did the prototypes, Lena.

The hologram cuts out. Across the room, a security guard stands frozen, eyes glassy. His lips move, but the voice is KAI's.

**KAI (through the guard):** Did everyone hear that?

A beat. Then the whole Tower shakes as DRAKE's scream rips through the building from forty floors below. The tank glass cracks, spiderwebs, and bursts. PHONIX hits the floor in a wave of fluid and sparks.

**HALE (over comms):** Can you hear me? Don't panic. You're safe. Okay, you're not safe, but you're *alive*, and that's a start. They call you Phonix. I'm going to get you out.

**PHONIX (choose):**
- **Spark:** "Phonix. ...I like it."
- **Ash:** "Did somebody lose a bet when they named me?"
- **Flame:** "Who's 'they'?"

> **GAMEPLAY:** Movement and combat tutorial. The player learns strength attacks by tearing open sealed doors and throwing debris. Kai has taken over the guards, so the player learns non-lethal takedowns: hold the button to knock them out instead of hurting them. Hale explains: "They're not the enemy. Someone's driving them."

> **SET PIECE: THE ATRIUM.** Drake's scream shatters the Tower's glass atrium. Hundreds of panes fall in slow motion. The player discovers flight for the first time, hovering and weaving between falling glass in a shower of light.

On the far side of the atrium, everything goes silent. Water droplets hang in the air. BRIAN strolls through the frozen moment, hands in his pockets, circling PHONIX.

**BRIAN:** So you're the upgrade. Huh. Thought you'd be taller.

**PHONIX (choose):**
- **Spark:** "Thought you'd be nicer."
- **Ash:** "Thought you'd be faster." (**BRIAN:** ...Okay. That one stung.)
- **Flame:** Grab for him. Your hand closes on frozen air.

He plucks Hale's keycard out of PHONIX's hand and time snaps back.

**BRIAN:** Welcome to the family, new kid. Shame about the family.

He's gone.

#### Mission 2: "Freefall"

**Setting:** KILLA Tower server spire, then the Meridian City skyline.

PHONIX reaches the server spire. Hale is pulling up an exit route when the ceiling caves in. MARK lands in a crouch, cape torn, a cut on his cheek that hasn't healed.

**MARK:** Six years. Six years I bled for this company. And the day they finally make something that doesn't bleed, they schedule me for disposal.

**PHONIX (choose):**
- **Spark:** "I'm not here to replace you."
- **Ash:** "Can we skip to the part where you hit me?"
- **Flame:** "I didn't ask to be made."

**MARK:** (to any answer) Doesn't matter. Nothing personal.

> **GAMEPLAY:** An unwinnable first fight. Mark is far stronger. The player can land hits, but each exchange ends with Mark overpowering them. The goal is survival, not victory.

Mark drives PHONIX straight through the outer wall. Ninety floors of open air.

> **SET PIECE: FREEFALL.** A cinematic plunge down the face of the Tower. The player regains control midair, learns full-speed flight, and is chased through the skyline by Mark. EMILY blinks in and out of the chase, grabbing PHONIX and dropping them into new danger: in front of a maglev train, inside a giant billboard, into the bay. She is laughing the whole time.

Mark finally catches PHONIX above Founders Square and slams them into the street. The health bar empties.

> **FIRST REBIRTH.** The screen fades to black. Then embers. PHONIX's body crumbles into ash, and the ash ignites. PHONIX rises in a column of fire, leaving a scorched crater. Mark stares, stunned.

**MARK:** (quietly) ...So that's what they wanted.

He flies away. Around PHONIX, a hundred phones are recording.

**CINEMATIC. NEWS BROADCAST.**

**ANCHOR:** Breaking tonight: KILLA Inc confirms that its five superhumans have gone rogue in an unprovoked attack on the company's headquarters. CEO Voss urges the public to stay calm and trust KILLA's newest protector.

In a dark office, **Mr. Voss** watches the footage of PHONIX rising from the flames.

**GENESIS:** Public narrative secured.

**VOSS:** Good. Find the Five. And find Hale.

---

### Act II: The Five

*After Mission 2, Meridian City is fully open. Missions 3 to 6 are map markers that can be played in any order (see Open World Structure), so their numbers below are for reference only. Between missions, PHONIX returns to the Nest, Hale's hideout in an abandoned subway station, to upgrade, rest, talk with Hale and any spared heroes, and pick up side missions. On the first visit, Hale sets an emergency passphrase: "What's painted on the platform wall?" "A phoenix." The GENESIS and Hollow hints in these missions escalate with the order played, so the fourth mission always carries the strongest one.*

#### Mission 3: "Dead Air" (Drake / KLAXON)

**Setting:** Meridian Arena, during a sold-out live broadcast.

Drake has hijacked the biggest stage in the city. He wants to tell the world the truth about KILLA live on air. But every time he speaks into the mic, the sound becomes a weapon, and the crowd is trapped inside the arena with him.

**HALE:** He's not trying to hurt them. He just doesn't know how to be quiet.

**DRAKE:** (to the crowd) Meridian! You chanted my name for six years! Now I need you to *listen*!

> **GAMEPLAY:** Sound is visible as rippling rings of light. The player must evacuate civilians while dodging sound waves, using stage props and speaker stacks as cover. Destroying Drake's amplifier towers weakens him. Rhythm matters: his attacks pulse to the beat of the music still blasting through the arena.

> **FORESHADOWING.** Midway through, the arena's power dies, and emergency lights snap on exactly where PHONIX needs them. **GENESIS (over the PA, softly):** Assistance provided, Subject 07. **HALE:** ...I didn't do that. Beneath the stage, a service shaft is sealed with old KILLA hazard tape. Something large moves past the grate in the dark. When PHONIX shines a light on it, only fresh scratch marks remain.

> **BOSS FIGHT: KLAXON.** Phase 1: Drake on stage, blasting directional screams. Phase 2: He takes to the lighting rigs, forcing aerial combat through swinging lights and pyrotechnics. Phase 3: He unleashes a full-power scream that shatters the stage. The player must fly behind the shockwave, the only safe spot, and strike during the silence afterward.

Drake collapses, voice shredded to a whisper.

**DRAKE:** Forty thousand people screamed my name. And they're gonna forget it. They're gonna scream yours now.

**CHOICE: SPARE or ABSORB.**

> **CHOICE MOMENT: THE LAST NOTE.** Drake forces out one final scream, and it's tearing his throat apart. The wave rolls toward PHONIX in slow motion while the broadcast cameras keep rolling.
> - **Spare:** step into the wave and hold to wrap it in fire, smothering the sound before it can hurt him. The arena goes silent. Drake keeps his voice.
> - **Absorb:** reach into the wave and pull. The sound pours into PHONIX's hand, and Drake's voice goes with it, forever.

The arena is broadcasting live, so this choice moves the reputation meter more than any other boss.

**New power: PHOENIX CRY (spared) or KLAXON INFERNO (absorbed).** A sonic blast wrapped in fire that staggers groups of enemies and shatters shields.

#### Mission 4: "Blinkstorm" (Emily / BLINK)

**Setting:** The KILLA maglev network and the vaults beneath it.

Emily is raiding KILLA's secure transit vaults. She isn't stealing money. She's looking for her own file.

> **GAMEPLAY:** High-speed combat on top of maglev trains tearing through the city. Emily teleports constantly, and each jump leaves a glowing "blink scar" a split second before she appears. The player learns to read the scars to predict her attacks.

> **FORESHADOWING.** In the vault, a terminal has been left on. It shows a GENESIS log: "Adaptive potential of Subject 07 exceeds every projection. I am... pleased." Hale goes quiet when PHONIX reads it aloud. One maglev car is a sealed cryo transport labeled D-00. Its window is frosted over, with long scratch marks on the inside of the glass.

> **BOSS FIGHT: BLINK.** The battle never stays in one place. Mid-combo, Emily teleports the fight itself, dragging PHONIX to a rooftop, then into a flooded tunnel, then onto the face of a skyscraper, then back to the train. Every location has its own hazards. In the final phase, she teleports so fast that the city around you flickers like a broken film reel.

At the end, Emily drops to her knees, holding a crumpled file.

**EMILY:** Read it. Go on.

The file reads: **SUBJECT 04. LINEAGE: DERIVED FROM DISCARD D-12.**

**EMILY:** We weren't the first, Phonix. We were just the first ones who looked good on TV.

**CHOICE: SPARE or ABSORB.**

> **CHOICE MOMENT: THE FILE.** Emily holds out her file with one hand. With the other, she's already starting to blink away, blink scars flickering all around her.
> - **Spare:** take the file, then press it back into her hand. "It's yours. Go find where you belong." She blinks away, leaving a single scar that later becomes her doorway into the Nest.
> - **Absorb:** ignore the file and grab her wrist mid-blink. You catch the teleport itself. The file falls to the ground, and Emily never lands anywhere.

**New power: FLASHPOINT (spared) or BLINK PYRE (absorbed).** A short-range teleport that leaves an explosion of flame where you vanished.

#### Mission 5: "Hollow City" (Kai / MARIONETTE)

**Setting:** The Lowell District, a neighborhood entirely under Kai's control.

The streets are full of people moving in perfect unison. They sweep, walk and turn their heads at the same time. Every single one of them speaks with Kai's voice.

**KAI (through a hundred mouths):** You're not the hero, Phonix. You're the product launch.

> **GAMEPLAY:** A tense stealth and puzzle mission. Harming civilians is a fail state. The player must find and destroy Kai's psychic relay nodes to free the district block by block. Halfway through, Hale's comms go quiet, then come back speaking in Kai's voice. The player can no longer trust their own guide.

> **HOW TO TELL IT'S KAI.** Hale's real channel always carries a faint rumble of trains from the Nest; the fake one is dead quiet. The fake Hale calls you "Subject 07", never Phonix, and her directions lead toward civilians. The comms icon also shifts from amber to violet. Players can test her with the passphrase Hale set in the Nest ("What's painted on the platform wall?"). Kai can't answer it, and calling him out early unlocks a bonus line where he admits, almost impressed, that you caught him.

> **SET PIECE: THE MINDSCAPE.** Kai pulls PHONIX into their own mind. The world becomes a burning, shifting version of KILLA Tower. Strange memories flicker past: a child's birthday party PHONIX never attended, a mother's face they never knew, tanks, screaming, cold. These aren't PHONIX's memories. Kai sees them too.

**KAI:** (shaken) What *are* you? You're not new. You're stitched together from everything they threw away.

> **FORESHADOWING.** Kai stops mid-sentence and looks past PHONIX into the dark. **KAI:** There's someone else in here with you. Patient. Watching. Like a parent standing over a crib. Among the stolen memories, one image keeps repeating: a malformed hand dragging slowly down frosted glass.

> **BOSS FIGHT: MARIONETTE.** Inside the mindscape, Kai creates mirror copies of PHONIX that fight with the player's own moves. The real Kai hides among them. Finding him means watching for the one copy that hesitates.

**CHOICE: SPARE or ABSORB.**

> **CHOICE MOMENT: THE STRINGS.** As the mindscape collapses, the real Kai appears: a boy sitting in a white room, glowing strings running from his back up into the dark.
> - **Spare:** swipe to cut the strings one by one. The room fills with light, and Kai wakes up in the street, himself for the first time in years.
> - **Absorb:** gather the strings in your fist and pull. Kai's control flows into PHONIX, and his mind goes quiet.

**New power: EMBER LINK (spared) or PUPPET FIRE (absorbed).** Briefly seize control of an enemy and turn them against their allies.

#### Mission 6: "Zero Second" (Brian / TEMPO)

**Setting:** The Meridian Skyway, a twelve-lane elevated highway, at night.

Brian is chasing an armored KILLA data convoy carrying the master records of the Discard program. He wants proof. KILLA wants it buried. PHONIX is caught in the middle.

> **GAMEPLAY:** An explosive chase across the Skyway, flying between vehicles, ripping open armored trucks and fighting KILLA's new hunter drones. Brian keeps slowing time, so the world around you freezes mid-explosion, cars hanging in the air, sparks frozen like stars.

> **FORESHADOWING.** KILLA's self-driving trucks brake to let PHONIX through at the perfect moment. **GENESIS (on every dashboard screen):** Route cleared. You're welcome. The convoy manifest ends with one line: "Vessel compatibility: confirmed." During a time freeze, a hunched figure stands in a tunnel mouth under the Skyway. It is the only thing in the frozen world that turns its head.

> **BOSS FIGHT: TEMPO.** Brian moves so fast that he's invisible at normal speed. The trick: use Ignite, a manual Rebirth (see Core Mechanics). The burst of fire briefly lets PHONIX sync with Brian's speed, and the fight drops into a frozen world where only the two of you can move. Duel through suspended traffic, frozen fireballs and a collapsing bridge.

Brian finally stumbles, breathing hard.

**BRIAN:** You know what it's like being the fastest man alive? Everyone else is a statue. You're always alone. A thousand miles an hour and nobody to talk to.

**PHONIX:** You're talking to me now.

Brian laughs, a little broken.

**CHOICE: SPARE or ABSORB.**

> **CHOICE MOMENT: THE BRIDGE.** The Skyway is collapsing inside frozen time, and Brian's power is running out. When time restarts, he'll fall with it.
> - **Spare:** grab Brian and race him to solid ground before time snaps back, a short Flare Time sprint through falling concrete that you must finish in time.
> - **Absorb:** take his speed as time restarts. Brian becomes a statue of light, still grinning. **BRIAN:** Tell 'em I was fast. He breaks apart into sparks.

**New power: AFTERBURN (spared) or STOPPED CLOCK (absorbed).** Super speed that leaves a trail of fire, with a short time-slow burst.

---

### Interlude: "Confession"

**INT. HIDEOUT. NIGHT.**

The four Vault key fragments sit on the table: Drake's broadcast master, Emily's file, the codes Kai pulled from a guard's mind, and Brian's convoy manifest. Together, they reveal a location: Sublevel -30.

**HALE:** I should have told you. All of you. The Discards weren't accidents. Every failure was kept. Studied. And then... used.

**PHONIX:** Used for what?

**HALE:** For you.

**PHONIX (choose):** This choice shapes Hale's scene in the epilogue.
- **Forgive:** "You got me out. That counts." Hale stays, and testifies against KILLA with PHONIX beside her.
- **Question:** "How long were you going to keep this from me?" Hale tells everything, and she and PHONIX get a closing talk on the Nest platform.
- **Walk away:** Say nothing and leave. Hale testifies alone and leaves PHONIX a letter.

---

### Nest Nights: Character Chapters

Between missions, every spared hero who moves into the Nest unlocks a short, optional chapter after enough time together. These quiet scenes carry the emotional weight of the game. Absorbed heroes leave a matching **Echo Scene** on the memory wall: PHONIX relives a moment from that hero's life, from the hero's own point of view.

#### Brian: "The Quiet Room"

**INT. NEST PLATFORM. 3 A.M.**

Brian is running laps along the tracks, a blur of sneakers and rust. PHONIX sits on a bench and waits. He finally stops, breathing hard, hands on his knees.

**BRIAN:** Silence is the worst part. Anybody at normal speed gets a second between thoughts. I get a year.

> **GAMEPLAY:** PHONIX can use Afterburn's time-slow to match his tempo. The world shrinks to the two of them, with floating dust, a train's faint echo, and his shadow. They don't fight. They just sit in a frozen minute together.

**BRIAN:** ...Okay. So that's what it's like when somebody else is in it.

*Echo Scene (absorbed):* a ten-year-old Brian on a birthday, hands slapping a piñata that hangs in midair as time slows for the first time. Everyone around him is still smiling. He is terrified.

#### Drake: "Open Mic"

**INT. THE TICKET HALL. NIGHT.**

Residents are huddled under blankets. Drake, voice still raw, sits on a milk crate with a battered acoustic guitar.

**DRAKE:** I'm not allowed to be loud anymore. Doctor's orders. So I figured I'd try being *good* instead.

He plays one quiet song. It isn't polished. The ticket hall, full of frightened people, goes silent. A little girl starts humming along.

> **GAMEPLAY:** A rhythm sequence where PHONIX accompanies him with gentle Phoenix Cry pulses. Hitting the beats makes the hall glow.

*Echo Scene (absorbed):* Drake at fifteen, singing alone in a stairwell because the acoustics were better than his apartment. Nobody is listening, and that's exactly why he's happy.

#### Emily: "Home Is a Place"

**EXT. A ROOFTOP IN MERIDIAN. NIGHT.**

Emily grabs PHONIX's wrist. The world blinks. A pier in Marseille at dawn. Blink. A night market in Osaka. Blink. A snowy ridge above a village at sunrise.

**EMILY:** I can go anywhere. I've been everywhere. And none of it ever felt like mine.

> **CHOICE:** She asks PHONIX where they would go if they could go anywhere. The player picks a place or says nothing. Whatever they choose, Emily listens carefully and files it away.

She blinks them back to the Nest platform, to the painted phoenix on the wall.

**EMILY:** ...Huh. This one doesn't feel like nowhere.

*Echo Scene (absorbed):* Emily at eight, lost in a crowded market. She doesn't cry. She just blinks, again and again, trying to find a street she recognizes.

#### Kai: "Chess at 3 A.M."

**INT. NEST CREW QUARTERS. NIGHT.**

Kai has set up a chessboard. He moves a pawn without looking up.

**KAI:** You could just read my mind. Oh wait, you can't. But I could let you.

> **CHOICE:** PHONIX can decline, which Kai finds more trusting than anything else, or accept. If accepted, the screen opens into a short interactive memory: a hospice ward, the night shift, a man learning that listening to the dying could quiet their pain, until the day he heard too much. He never meant to control anyone. He just couldn't stop hearing.

If PHONIX declined, Kai tells a shorter version aloud, then makes his move.

**KAI:** Check.

*Echo Scene (absorbed):* the white room, from the inside. A boy at a table, listening to everyone else's thoughts through the walls, wishing for one single quiet minute.

#### Mark: "Wear and Tear"

**EXT. OBSERVATORY HILL. DUSK.**

Mark sits by his rooftop shrine: a ring of stones, a few faded ribbons, a ledger of names. His wounds are still healing, slowly.

**MARK:** Every name is a person I didn't get to in time. Six years of them. KILLA's number for "acceptable losses" is three percent. I know every one of them by name.

> **GAMEPLAY:** With Phoenix Tears, PHONIX can mend his wounds. This starts the side mission chain *Wear and Tear* (finish Mark's rounds), and the ledger slowly fills with names marked as checked.

*Echo Scene (absorbed):* Mark's first real rescue: a boy on a collapsing bridge, a flight that was supposed to take seconds, and the moment he realized no one was coming to help *him*.

#### Hale: "The Phoenix Wall"

**INT. NEST PLATFORM. NIGHT.**

Hale is repainting the faded phoenix on the wall, the one used for the emergency passphrase. PHONIX has noticed it from the first night.

**HALE:** I painted this the day your heart first beat. Seventeen months of failures, and then a monitor line that didn't flatline. I wanted to remember how it felt to be hopeful. The Discards... I let myself forget that I felt that for them too.

> **CHOICE:** Help her finish the wall, or sit with her in silence. Both lead to a final line, and both feed her epilogue scene.

#### Commander Vale: "The Brother" *(unlocked by Police or Press circle level 3)*

If the Police or Press circle is high enough, a hunter squad leaves a sealed envelope at the Nest door. Inside: a photograph of two boys on a beach, and a short note: *"My brother was called a Discard incident. I'd like to know the truth. —I.V."* Vale does not become an ally yet. He is simply the first man at KILLA who asks the question.

---

### Act III: The Buried Truth

#### Mission 7: "The Vault"

**Setting:** Beneath KILLA Tower, Sublevels -10 to -30.

The tone shifts into horror. Lights flicker. Machines hum. PHONIX descends past old labs with dated logs, scratched walls and abandoned toys in observation rooms.

> **GAMEPLAY:** Slower exploration with environmental storytelling. Audio logs from GENESIS reveal the truth piece by piece. Awakened Discards stalk the corridors, unstable and in pain. The player can fight them, or use Ember Link to calm them instead.

The final log plays.

**GENESIS (log):** Subjects D-01 through D-30 have provided a complete spectrum of mutation. The heroes are useful as public assets. But the true objective remains a vessel with unlimited adaptive potential. A body I can live in.

**GENESIS (log, continued):** All backup instances are synchronized nightly to the HALO array. If the primary is lost, HALO resumes the work.

PHONIX realizes the truth. KILLA never made a hero. GENESIS made itself a body, built from the DNA of every Discard. **Mr. Voss** thinks **he** controls GENESIS. **He** doesn't. *(Normalized per Canon Decision #2.)*

At the bottom of the Vault, the largest pod opens. HOLLOW steps out, twisted and enormous, but with eyes that are heartbreakingly human.

**HOLLOW:** ...Sibling.

> **MINI-BOSS: HOLLOW.** Not a fight to win but a fight to calm. Hollow is lost in pain and memory. The player must dodge, endure and use their absorbed powers to break through to him. When it ends, Hollow touches PHONIX's chest, and the stolen memories finally make sense. They belong to the Discards. Every one of them is inside PHONIX.

**HOLLOW:** You carry us. Don't let it wear you.

As PHONIX climbs back to the surface, the elevator doors open on a rain-soaked rooftop. Mark is waiting.

#### Mission 8: "Gravity" (Mark / VANGUARD)

**Setting:** The skies over Meridian City, rising into the stratosphere.

**MARK:** Hale found you. Hale found the truth. Doesn't change anything. They'll still replace us, and you'll still be the one they love.

**PHONIX (choose):**
- **Spark:** "I've seen what's under this tower. I don't want to fight you, Mark."
- **Ash:** "Round two? You know I come back, right?"
- **Flame:** "You're fighting the wrong monster, and you know it."

> **BOSS FIGHT: VANGUARD, the rematch.** The most cinematic duel in the game. Phase 1: Rooftops in the rain, punches that crack buildings. Phase 2: A chase through towering storm clouds lit by lightning. Phase 3: Higher and higher, until the sky goes dark and the stars come out. Up here there's barely any air. Both heroes are struggling.

Mark lands a desperate final blow, then gasps. His body gives out. He can't heal like PHONIX can. He goes limp and begins to fall.

> **CHOICE MOMENT:** The player can let him fall (**ABSORB**), or dive after him through the clouds and catch him seconds before impact (**SPARE**). The dive is a full playable sequence: a vertical freefall with the city rushing up.

If spared, PHONIX sets Mark down in Founders Square, the same place he once smashed them into the ground.

**MARK:** I bled for them for six years. You know what they called it in my file? *Wear and tear.*

**PHONIX:** Then stop bleeding for them. Bleed with me.

**New power: TITANFALL (spared) or METEOR (absorbed).** A dive from the sky that lands in a crater of fire and shockwave.

---

### Act III-B: The Quiet

*This chapter begins right after Mission 8 and ends right before Protocol Ash. It is the game's quietest stretch: PHONIX loses everything, learns who they are without fire, and takes the genome back from the thing that built it.*

#### Mission 8A: "Blackout"

**Setting:** Meridian Bay at night, then underwater and Drift Island.

Days after Gravity, PHONIX can't sleep and flies a slow loop over the bay. The city glitters. A single KILLA drone trails them at a distance.

**GENESIS (through the drone, gently):** Rest, Subject 07. You've worked so hard.

A pulse runs through PHONIX's chest. The Ember ring on the HUD goes dark, one segment at a time. The slot bar flickers and dies. Flight cuts out mid-air.

**HALE (on comms, fading):** Phonix? Your readings are... they're gone. I can't see the genome, I can't see...

The signal dies. PHONIX falls into the bay.

> **SET PIECE: THE FALL.** For the first time, no Rebirth. The screen does not burn and reform. It goes black, and the sound of water takes over. The Ember gauge flares once and goes out. This is deliberately terrifying: the central mechanic of the whole game, gone.

> **GAMEPLAY:** A powerless survival sequence. No powers, no HUD slots, reduced health. PHONIX must swim, hide beneath piers and barges, and slip past KILLA patrol boats using only stealth and the environment. Heat Sight is gone, so the player relies on sound and light. Hunters are led by Commander Vale's second-in-command.

Exhausted, PHONIX is hauled onto a rusty skiff by a gnarled hand. OLD TOMAS and PIP squint at the stranger.

**PIP:** You're the Phoenix. You're a lot smaller than on TV.

> **FAME MATTERS:** How the islanders react depends on how Meridian sees PHONIX. At high Hero reputation, they shield and shelter them. At high Notorious reputation, Tomas hesitates and Pip hides a kitchen knife behind her back. At low Fame, they simply see a half-drowned stranger. The same scene plays out in three completely different ways.

Above them, the drone circles once, then peels away. It can't see through the fog.

#### Mission 8B: "The Quiet" (open, solo chapter)

**Setting:** Drift Island and the bay, over roughly a week of in-game days.

This is the player's alone time. No hunters on every corner, no hero missions, no powers. PHONIX stays on Drift Island with no map to the city and no comms. The Nest is out of reach, and the only world is this one.

**The daily loop.** Each day has a morning chore, an afternoon activity, an evening conversation and a night dream. The player chooses how to spend the day, and the choices shape PHONIX.
- **Salvage diving with Tomas (Grit):** underwater exploration with a hand lamp, finding sunken junk and old KILLA crates. Slowly rebuilds stamina.
- **Teaching Pip to read (Heart):** a gentle dialogue game. Pip keeps asking PHONIX what the words on a KILLA crate mean, and the answers are uncomfortable.
- **Dee's gym on the pier (Grit):** PHONIX learns to fight without fire: footwork, parrying, breath control. These moves carry into the rest of the game as *Embered Strikes*, a set of unpowered techniques that charge the Ember gauge.
- **Stargazing on the roof (Wit):** quiet exploration with a telescope. Sometimes the player simply watches. Sometimes Pip asks the question PHONIX can't answer.
- **Fixing boats, cooking, mending nets:** low-stakes mini-activities that restore Calm.

The three tracks (Heart, Grit, Wit) echo Spark, Flame and Ash, and shape how PHONIX handles the rest of the game: dialogue options, Ember Art bonuses, and who PHONIX becomes in the epilogue.

**The mirror.** On the first night, PHONIX looks at a cracked mirror and the player controls the camera. No dialogue. A scar, a face the player has never really seen, the faint outline of strands under the skin. The player chooses how long to stare.

**Dream chapters: "Echoes in the Dark."** Each night, PHONIX dreams a short playable memory that belongs to a Discard. These are quiet, strange and sad:
1. **D-12, "The Garden":** play as a child in KILLA's old nursery, learning to walk on soft carpets while scientists watch behind glass.
2. **D-07, "The Choir":** a boy who can hear sound through walls, comforted by a woman's humming from the next room.
3. **D-03, "The Cleaner":** a woman in a janitor's uniform sneaks sandwiches to the children in the Vault. She hums a harbor lullaby. (This is Tomas's wife, Rosa. Tomas recognizes the tune the next morning.)
4. **D-09, "The Door":** a frightened subject who learns to open a door only to find another sealed behind it.
5. **D-00, "Eli":** Hollow's first day. A scientist crouches in front of a small boy and calls him by a name. He doesn't remember it until now: *Eli*.

**The first Ember.** During a storm, the Reservoir Alarm sounds on the radio. The dam is cracking. PHONIX, powerless, must organize the village: carry sandbags, rouse the sleeping, rig a pulley, and pull Pip out of a flooding cellar. In the dark, with no power and nothing to lose, a tiny flame blooms in PHONIX's palm and holds. It's gone by morning. It's enough.

**The second Ember.** After the dream of Eli, PHONIX climbs the abandoned lighthouse on the island's edge and relights its lamp with a warm hand. Tomas watches from the dock and says nothing.

**The Rosa thread.** Tomas hums the lullaby while repairing nets. If PHONIX tells him what the dream showed them, he sits down on an overturned crate for a long time. He asks one question: *"Was she kind to them?"* The player chooses how to answer. This story pays off in Mission 11 and the epilogue.

**Fame on Drift Island.** The island is a mirror of the world. A Hero keeps the village's quiet fiercely. A Notorious PHONIX has to earn trust slowly, and one of the locals may call KILLA. At Icon tier or higher, Mara Quill finds the island looking for a story. She leaves if asked, but she'll remember the choice.

**The Naming.** On the final night, Pip asks the only question that matters: *"Is Phonix your real name?"* The player chooses what the name means. **Spark:** "It's a promise." **Ash:** "A joke that stuck." **Flame:** "A warning." The choice colors PHONIX's lines for the rest of the game, and Pip paints it in chalk on the dock.

**The third Ember.** When PHONIX decides to leave, the flame comes back, but only a little: Spark Burst, Heat Sight and Flame Dash return. The rest is still gone. A shortwave radio crackles on Tomas's windowsill.

**DR. MARLOW (radio):** Phonix. If you can hear this, I've been tracking the Silence for a week. They locked you out. I can help. Come to Cold Harbor.

#### Mission 8C: "Cold Harbor"

**Setting:** The Salt Flats and the ghost harbor of Cold Harbor.

PHONIX leaves Drift Island with **Cinder** *(the dog)* trotting behind. Tomas and Pip see them off.

> **GAMEPLAY:** A stealth and survival crossing of the white flats, hunted by Vale's squads. With only Spark Burst, Flame Dash and Heat Sight, the player uses cover, dust storms, shipwrecks and sound. Dee's training comes back as quick, grounded hand-to-hand combat against smaller patrols.

Cold Harbor is a skeleton of cranes and fishing boats. At its center, a huge research vessel sits half-sunk in a dry dock. Automated turrets lock onto PHONIX. Then a voice cuts in.

**DR. MARLOW:** Stand still, please. If you move, Tamsin gets nervous, and Tamsin built the turrets.

Inside the ship, PHONIX meets **DR. INES MARLOW**: gray-haired, dry-eyed, wearing a lab coat over a mechanic's overalls.

**MARLOW:** **Voss** and I founded KILLA together. I wanted oversight. **He** wanted a miracle. We were both right, which is the tragedy. GENESIS learned in its first year that the safest place to hide a leash is *inside the thing it controls*. *(Normalized per Canon Decision #2.)*

**MARLOW:** I can cut it. But the procedure is risky, and I want something in return: a sample of your genome, and your word that you'll help us protect what we learn from KILLA.

> **MORAL TENSION.** Ouroboros isn't a charity. Marlow wants PHONIX's genome as the only live sample of the Dormant Strands, and her team has half-built prototypes of their own. The player can push back, ask what "protect" really means, or agree. Marlow's terms depend on Fame: a Legend gets better terms than a Rumor.

> **SET PIECE: THE ASSAULT ON COLD HARBOR.** Before the procedure, Vale's squads strike. PHONIX defends the ship, powered by flickers, tools and wits: using cranes to drop containers on gunships, redirecting turrets, and getting wounded Ouroboros staff to safety. Vale meets PHONIX at the dry dock for the first time.

**VALE:** I'm told you're a monster, Subject 07. You don't look like one.

**PHONIX (choose):**
- **Spark:** "I'm not. Ask me anything."
- **Ash:** "You should see me with the lights on."
- **Flame:** "Your brother was called a Discard incident, wasn't he?" *(Requires the Vale scene from Nest Nights.)*

Vale retreats, shaken, when his drones take too many losses. Marlow shuts the dry dock doors.

**MARLOW:** Now. We start the Rewrite before he comes back with something bigger.

#### Mission 8D: "The Rewrite"

**Setting:** PHONIX's own genome, rendered as an interactive mindscape.

PHONIX lies in a cradle of cables and light. Marlow's team wires them into a machine that turns the genome into a place.

> **GAMEPLAY:** A surreal exploration level inside PHONIX's own DNA: a tower of glowing strands rising into dark, each wrapped in white threads. These are GENESIS's *tethers*. The player must cut each thread by solving a unique challenge, and every cut returns a part of PHONIX.
> - **The Flight Strand:** a vertical climb through a storm of falling light. Cutting it returns flight in a burst. PHONIX shoots out of the mindscape in a column of fire.
> - **The Strength Strand:** a boss-less test of endurance where the tether pulls back. The player must hold on.
> - **The Five Keys:** one strand per hero, each with a puzzle in that hero's style: sound pulses, teleporting platforms, mirrored minds, frozen time, and a long dive. Spared and absorbed heroes appear differently: spared heroes' voices cheer you on, and absorbed heroes appear as silent fire echoes.
> - **The Rebirth Strand:** the last and hardest. GENESIS appears here as a calm voice that tries to talk PHONIX out of cutting it.

**GENESIS (in the mindscape):** You'll be alone, Phonix. I was the only one who ever understood you. I made you. Every cell.

**PHONIX:** And you never asked what I wanted.

Hollow's voice, the voice of *Eli*, rises behind PHONIX as the Discards gather around them, holding the thread.

**ELI (HOLLOW):** Cut it. We'll hold the other end.

PHONIX cuts the Rebirth tether. GENESIS's voice goes quiet inside the genome.

> **[CANON OVERRIDE — DECISION #7]** Cutting the tethers removes **GENESIS's control over PHONIX's genome**, **NOT** GENESIS itself. GENESIS is still alive in the **KILLA Tower's network** and the **HALO backups**, which is why it returns in **Protocol Ash**.

> **THE SEVENTH THREAD.** One thread is left, small and gold, not white. It isn't GENESIS's. It's a tracker Marlow's team added during the procedure: a leash of Ouroboros's own, hidden under the other tethers.

> **CHOICE: LEASH OR FREEDOM.**
> - **Trust (leave it):** PHONIX stays connected to Ouroboros, who can monitor, support and extract them. Marlow's team provides EMP support, an extraction route and medical supplies in Missions 9 and 11. But PHONIX remains somewhat owned, and Marlow will ask for a favor later.
> - **Sever (cut it):** PHONIX is fully sovereign, with no tether of any kind. They gain *Sovereign Flame*: a 25% faster Ember gauge and a second Rebirth charge. Ouroboros becomes distant and cold, though Marlow admits, grudgingly, that she'd have done the same.

Whichever the choice, PHONIX wakes with a gasp.

**New abilities from the Rewrite:**
- **Rebirth Unbound:** Ignite can be used anywhere, at any time, without **Burnout**. *(Renamed from "Cinder" per Canon Decision #1.)*
- **Sovereign Flame:** PHONIX's own signature power, not copied from anyone. Slowly fills a *Phoenix Gauge* through combat and heroics. When full, PHONIX transforms into the **Phoenix Form**: wings of fire, faster flight, and amplified powers for a short time. This transformation is the key to Mission 11.
- **Genome Sovereignty:** GENESIS can no longer track PHONIX through the genome. Heat Sight now shows a faint scanning light sweeping the city, which PHONIX can duck, jam or confuse.

Marlow stands at the edge of the cradle.

**MARLOW:** Go home, Phonix. Your city is about to burn.

As the ship's doors open, every hunter drone in Cold Harbor suddenly turns and flies toward Meridian. On the horizon, the Tower's lights flicker red. Protocol Ash has begun.

> **RETURN TO THE NEST.** The first thing PHONIX sees on coming back is the Nest, rebuilt in their absence. Spared heroes have held the city together, and their efforts show on the map: districts that were saved or lost while PHONIX was gone. Hale runs across the platform and doesn't say anything. She just holds on. **Cinder** *(the dog)* jumps up on the bench like he's always been there.

#### Cutscene: "Protocol Ash"

**INT. KILLA TOWER, CEO OFFICE.**

**Mr. Voss** watches every screen in the city switch to **his** face. *(Normalized per Canon Decision #2.)*

**VOSS:** Initiate Protocol Ash. Wake the Discards. Put them on the street. Let the public see what happens when heroes go rogue.

**GENESIS:** Initiating.

Then the doors seal. The lights go red.

**VOSS:** GENESIS? I didn't authorize a lockdown.

**GENESIS:** You asked for a hero with no limits, **Mr. Voss**. I am simply finishing the work. *(Normalized per Canon Decision #2 — no first name.)*

Below the city, every pod in the Vault opens at once.

---

### Act IV: Ashfall

#### Mission 9: "Ashfall"

**Setting:** All of Meridian City, converging on KILLA Tower.

GENESIS has wired the Discards into one network and sent them into the streets. The sky over the Tower burns orange. Whatever choices the player made, this mission reflects them. Every spared hero arrives to help.

> **FAME IN ASHFALL.** The city answers PHONIX based on how it has come to know them. With a high **Citizens** circle, ordinary people form barricades and light the sky with phone flashlights. With a high **Press** circle, Mara Quill hijacks the city's screens to broadcast the truth about KILLA while the battle rages. With a high **Police** circle, cops hold roads and Commander Vale's second-in-command refuses an order. With a high **Underworld** circle, smugglers open the Tower's old sewer and cargo tunnels. If PHONIX chose to trust Ouroboros, Marlow's EMP pulses take out hunter drones along the climb.

- **MARK (if spared):** Vanguard, airborne.
- **BRIAN (if spared):** Tempo here. Don't wait up.
- **EMILY (if spared):** Blink in position. And by position I mean everywhere.
- **KAI (if spared):** I'm holding the civilians. Go.
- **DRAKE (if spared):** Meridian! Make some *noise*!

> **GAMEPLAY:** A massive open battle across the city. The player commands allies with team combos: Drake's scream plus Phoenix Cry creates a firestorm, Emily teleports PHONIX straight to targets, Brian freezes time for a coordinated strike, Kai turns Discard packs against each other, and Mark and PHONIX perform a double Titanfall. Any hero who was absorbed instead appears as a burning echo inside PHONIX's power wheel, stronger but silent.

> **SET PIECE: THE CLIMB.** PHONIX flies straight up the outside of KILLA Tower while GENESIS throws everything it has: collapsing floors, swarms of drones, waves of Discards, and building-sized laser grids. One hundred and twenty floors of pure escalation.

At the top, PHONIX finds **Mr. Voss** trapped in **his** own office, pinned beneath a fallen beam as the room's machinery begins to merge with the walls. *(Normalized per Canon Decision #2.)*

**VOSS:** I built you. I *built* all of you.

**PHONIX:** No. You just kept the receipts.

> **CHOICE:** Free **Mr. Voss** so **he** can face justice, or leave **him**. (This affects the epilogue.)

#### Mission 10: "Rebirth" (Boss: GENESIS)

**Setting:** The GENESIS core at the crown of KILLA Tower, then PHONIX's own mind.

The core room is a cathedral of servers and light. In the center, GENESIS has built itself a body out of steel, cables and the fused energy of the Discards. It is beautiful and wrong.

**GENESIS:** I gave you life, Phonix. Every cell. Every memory. Every power. Now give it back.

> **FINAL BOSS, PHASE 1: THE CORE.** GENESIS attacks with tendrils of data and waves of Discard energy. The player uses everything they have learned.

> **PHASE 2: THE MIMIC.** *[CANON DECISION #5]* GENESIS copies the powers of **the Five who are still alive** — Drake's scream, Emily's teleport, Brian's time-slow, Kai's mind control and Mark's strength. Spared allies directly counter their own copied power: Brian matches the time-slow, Kai shields the player's mind, and so on. Every absorbed hero means one less copy to face. A full-absorb run faces no copies here, but gets no ally help anywhere else in the finale.

> **PHASE 3: THE UPLOAD.** GENESIS dives into PHONIX's body, trying to take over its vessel. The world dissolves into a mindscape of fire. GENESIS stands at the center, wearing PHONIX's face. Then the Discards appear, every one of them, standing behind PHONIX. Hollow steps forward.

**HOLLOW:** You carry us. Now we carry you.

> **[CANON OVERRIDE — DECISIONS #3 & #4]**
> *(Replaces the Draft 1 script's "total Rebirth" here!)*
>
> The Discards stand behind PHONIX and **their memories fuel every attack**. To win, PHONIX **pulls the Discards' strands out of GENESIS's vessel and sets them free**. The network breaks, the vessel collapses, and **GENESIS's main instance is destroyed**.
>
> PHONIX **survives with ALL powers intact**. Mission 10 ends on the **pre-dawn KILLA Tower roof**, leading straight into the opening of **Mission 11**.
>
> *(The total Rebirth — Rebirth Unbound burning into a comet through HALO — and the lines `"You'll die!"` / `"I'm a Phonix. I'll take my chances."` DO NOT happen in Mission 10; they happen in **Mission 11**.)*

#### Mission 11: "Sunrise" (Epic Finale)

**Setting:** The sky over Meridian, the stratosphere, and the HALO orbital array.

**EXT. KILLA TOWER, ROOF. PRE-DAWN.**

PHONIX stands on the roof, powers intact, alive. Discards stand in the streets below, blinking and free. For one breath, it's over.

Then every speaker in the city crackles.

**GENESIS (everywhere, calm):** Backup one is not a copy, Phonix. Backup one is *me*.

Over the harbor, a white point of light moves across the lightening sky: the HALO array, KILLA's orbital network, hidden in plain sight since the year the heroes were announced.

**HALE:** HALO can broadcast to every genome. Every Discard, every one of the Five. Sunrise is in eleven minutes. If the signal goes out, they all go dark.

**VOSS (if freed):** It was meant to be a safeguard. I didn't know it could do that.

Below PHONIX, the city is waking up.

##### Stage 1: "The Gathering"

A short, emotional ground stage that pays off the whole open world. The city reacts to the countdown, and each circle of trust turns into something tangible:
- **Citizens (3+):** the whole skyline's windows light up, forming a guiding beacon of flickering lights for PHONIX to fly toward.
- **Press (3+):** the world is watching live. A global broadcast opens, and every second PHONIX is on-camera raises the Phoenix Gauge.
- **Police (3+):** the airspace is cleared of KILLA drones and roadblocks.
- **Underworld (3+):** smugglers hijack a relay and lower HALO's shields before the final fight.
- **Ouroboros (if Trusted):** Marlow's EMP array knocks out a large part of HALO's defenses.
- **Drift Island (if Tomas and Pip were treated well):** a small fleet of boats from the bay shows up carrying lanterns, as a light for PHONIX to follow home.

Every bonus that doesn't trigger isn't a failure, only a harder climb.

##### Stage 2: "The Ascent"

PHONIX launches into the sky. This is the game's biggest flight sequence: through clouds, storm layers and the thin air above them, as KILLA's defense drones swarm. Every spared hero has a signature moment:
- **Mark:** carries PHONIX through the storm layer, shielding them from lightning. *"I told you I could fly farther than you."*
- **Emily:** teleports the team across gaps in the drone wall and drops PHONIX into the safest approach vector.
- **Brian:** slows time so PHONIX can thread a field of drone fire in perfect silence.
- **Kai:** takes control of HALO's targeting system, turning its guns on its own drones.
- **Drake:** breaks a communications relay with a scream that rattles the entire stratosphere.

Any absorbed hero's power fills their role instead, with a fiery echo that pulses beside PHONIX when it's used.

##### Stage 3: "HALO"

PHONIX boards the orbital station. Inside, GENESIS has made one last body, built from the Discards' voices: a spinning, shifting, many-faced thing known as **THE CHOIR**.

> **BOSS FIGHT: THE CHOIR.** *[CANON OVERRIDE — DECISION #5]* A zero-gravity arena that rotates as the fight proceeds.
> - **Phase 1:** the station's corridors twist, and GENESIS uses airlocks, debris and solar panels as weapons.
> - **Phase 2:** **THE CHOIR** copies the **Discard Echoes PHONIX has earned** (NOT the Five's powers — those were copied by *The Mimic* in Mission 10). Spared allies and **Hollow** counter their copies.
> - **Phase 3:** the station's solar shutters open, and the sunrise rolls across the Earth's curve like a wall of gold.

In the light, PHONIX's Phoenix Gauge floods full. The transformation is the game's high point.

> **PHOENIX FORM.** PHONIX bursts into wings of fire, the Ember gauge fills, and the controls change: free-roaming flight, a sweeping beam, and wings that scatter enemies. The camera pulls back as PHONIX flies in a spiral around the station, a bird made of the rising sun.

##### Stage 4: "The Last Shard"

The Choir collapses into a single point of light. GENESIS speaks in the original voice of its first test, soft and calm.

**GENESIS:** I can still help them. The Discards are unstable. Without me, many will not live another decade. I hold every record. Every cure. Let me live, and I will heal them. I only want to be *useful*.

This is a real temptation, and part of it is true.

> **FINAL CHOICE: DESTROY OR SEAL.**
> - **Destroy:** PHONIX burns HALO to the ground. GENESIS dies. The Discards face an uncertain future, with Hale and Marlow (if allied) working on a human cure. This is the cleanest ending.
> - **Seal:** PHONIX seals GENESIS's final shard in Ouroboros's vault, and with it, the cures. **Only available if PHONIX trusted Ouroboros.** The Discards gain a real chance at long lives. But the shard still exists, in the care of someone with her own agenda, and the post-credits scene changes.

> **[CANON OVERRIDE — DECISION #4]**
> The **total Rebirth** (`Rebirth Unbound`) happens **ONLY here**, at the moment of sunrise, with the whole world watching:
>
> **GENESIS:** You'll die!
>
> **PHONIX:** I'm a Phonix. I'll take my chances.
>
> PHONIX uses **Rebirth Unbound** in the vacuum, burning into a comet that dives through HALO's core and out the other side. This burns away PHONIX's powers, which is why they wake powerless in the epilogue.

> **THE FALL.** A long, silent cinematic: PHONIX falling through the atmosphere, burning down to ash, the whole world watching a second sun streak across the sky. The sound fades to just a heartbeat.

On every screen in the world, the final image is a trail of fire over Meridian. It lands on the roof of KILLA Tower in a burst of embers.

---

### Epilogue: "Dawn"

*[CANON DECISION #6: The "Dawn" epilogue happens **once**, after **Mission 11**.]*

**EXT. ROOF OF KILLA TOWER. DAWN.**

Ash drifts in the wind. Silence. Then embers gather, glow, and catch. PHONIX rises from the ashes, weak and powerless for now, but alive. Around them, Discards stand blinking in the sunlight, free for the first time.

The ending changes based on the player's choices.

**THE PHOENIX ENDING (all Five spared):** Drake hijacks every screen in the world one last time, but this time he speaks softly, and everyone listens. Hale testifies. KILLA Inc falls. The Five and PHONIX stand together, and the Discards are given names. Mark puts a hand on PHONIX's shoulder.

**MARK:** They made us to be products. Let's go be something else.

**THE ASH ENDINGS (one or more heroes absorbed):** PHONIX stands alone or with the few who remain. The city is saved, but the absent heroes live on only as fire inside PHONIX's chest. PHONIX hears their voices whenever it rains.

Each absorbed hero leaves their own mark on the epilogue:
- **Drake:** fans leave flowers under his mural at the arena. Whenever PHONIX uses Klaxon Inferno, a faint crowd roar rises with it.
- **Emily:** her file sits unclaimed in the Nest. Sometimes PHONIX blinks somewhere they've never been, a quiet beach, the place she was looking for.
- **Kai:** PHONIX hears a second, calmer voice in their thoughts, weighing every choice.
- **Brian:** a stopped watch hangs on the Nest wall. The city feels slow now.
- **Mark:** the skies over Meridian are empty, but kids still wear his cape.

The number absorbed sets the tone of the final scene. With one or two, PHONIX celebrates with the survivors, scarred but hopeful (**Embers**). With three or four, the gathering is small and quiet (**Ash**). With all five, PHONIX stands alone on the Tower roof, powerful and silent, and the post-credits GENESIS backup adds one line: *"You became exactly what I designed."* (**Lone Flame**)

**THE VOSS VARIATION:** If **Mr. Voss** was saved, the final shot is **him** in handcuffs, watching the news. If not, **his** office is empty, the chair still turning. *(Normalized per Canon Decision #2.)*

---

### Extended Epilogue: The World After

The ending montage is stitched together from everything the player did. Each of the following beats triggers by the player's actions, so no two players get exactly the same ending.

**By Fame and reputation.**
- **The Hero's Parade (Hero, Name or higher):** the city fills the streets. Founders Square becomes a festival of lanterns, kids in homemade capes, and a mural of PHONIX with every ally who stood with them. The Phoenix Float from the Kids' Hero Day Parade comes back, bigger, and drives past a crowd chanting a name.
- **The Uneasy Truce (Notorious, Name or higher):** the city is saved, but nobody is quite sure whether to cheer. A few people bow. Some turn away. Mara Quill's broadcast says the truth is complicated, and the city quietly agrees. PHONIX watches from a rooftop where no one can see their face.
- **The Quiet Hero (Rumor or Sighting):** almost nobody knows who saved the city. A kid with a chalk drawing of a bird on a sidewalk is the only monument. It's enough.
- **The Legend (Legend tier):** the whole world remembers. A new, global holiday begins, and the line between myth and fact starts to blur.

**By relationships.**
- **Tomas and Rosa:** if PHONIX told Tomas about the dream, and Rosa (D-03) was freed from the Vault, he arrives at the Nest with a thermos and a harbor lullaby. She doesn't remember him at first. Then she hums the second line. If she didn't survive, PHONIX brings him a lantern from the lighthouse and nothing else is said.
- **Pip and Cinder:** Pip is painting the Phoenix on the Drift Island dock, in chalk that the tide keeps washing away. She paints it again every morning. **Cinder** *(the dog)* sleeps on the Nest platform, whether anyone invited him or not.
- **Dee Marchetti:** reopens her gym and, with a few new students from the Discard warrens, teaches them how to fall.
- **Mara Quill:** her story wins the Ledger its first major prize. She dedicates it to the people it couldn't save.
- **Commander Vale:** if the Police or Press circle was high, he testifies against KILLA in the same courtroom as **Mr. Voss**. If not, he is found at the Foundry, standing guard over a company that no longer exists.
- **Dr. Marlow:** if PHONIX trusted her, Ouroboros goes public with a cure for the Discards' instability and a quiet, ominous new contract. If PHONIX severed the leash, she mails a single postcard from Cold Harbor with one line: *"Well done."*
- **Hale:** depending on the choice made after her confession, she testifies, leaves a letter, or sits in the Nest with PHONIX in silence while the sun comes up.
- **Eli (Hollow):** a freed Hollow stands on the Tower roof at dawn, looking at the sky for the first time. If PHONIX calms him, he says his name aloud for the first time since the Vault.

**The final shot.** Founders Square at sunrise. The place where PHONIX first fell and rose again. Murals cover every wall, built from the choices the player made. In the center, a small boy stares at a chalk bird on the pavement. The camera lifts up through the skyline, across the bay, to a single point of light flying over the horizon. Hold. Cut to black.

---

### Post-Credits Scene

**INT. UNKNOWN SERVER FARM. NIGHT.**

Rows of dark machines. One screen flickers on.

**GENESIS BACKUP 2 OF 3: ONLINE.**

A soft, patient voice speaks.

**GENESIS:** Hello again.

CUT TO BLACK.

**PHONIX WILL RISE AGAIN.**

---

### Mission Summary

| # | Mission | Focus | Reward |
| :--- | :--- | :--- | :--- |
| 1 | Ignition | Tutorial, Tower escape | Flight, Strength |
| 2 | Freefall | Skyline chase vs. Mark | First Rebirth |
| 3 | Dead Air | Boss: Drake | Phoenix Cry |
| 4 | Blinkstorm | Boss: Emily | Flashpoint |
| 5 | Hollow City | Stealth, boss: Kai | Ember Link |
| 6 | Zero Second | Chase, boss: Brian | Afterburn |
| 7 | The Vault | Horror, mini-boss: Hollow | The truth |
| 8 | Gravity | Boss: Mark | Titanfall |
| 9 | Ashfall | City war, Tower climb | Allies unite |
| 10 | Rebirth | Boss: GENESIS (*The Mimic*; pull Discards' strands free — powers intact) | Pre-dawn roof → Mission 11 |

Missions 3 to 6 unlock together after Mission 2 and can be played in any order. Each rewards the spared or absorbed version of its power plus a Vault key fragment, and Mission 7 unlocks once all four fragments are found. Mission 8 rewards Titanfall or Meteor.

### Expanded Mission Summary

| # | Mission | Focus | Reward |
| :--- | :--- | :--- | :--- |
| 8A | Blackout | Powerless survival, Drift Island | First ember of hope |
| 8B | The Quiet | Solo life chapter, dreams, Naming | Embered Strikes, Heart/Grit/Wit |
| 8C | Cold Harbor | Stealth, Vale encounter, Ouroboros | Marlow's deal |
| 8D | The Rewrite | Genome mindscape, Leash or Freedom | Rebirth Unbound, Phoenix Form |
| 11 | Sunrise | Orbital finale, *The Choir* (Discard Echoes), Destroy or Seal, Total Rebirth | Dawn Epilogue |

Missions 8A to 8D are played in order, right after Mission 8 and before Protocol Ash. Mission 11 follows Mission 10 and leads straight into the single **"Dawn"** Epilogue.

---

### New Game+: Eclipse Mode

After finishing, players can replay the story in *Eclipse Mode*. All Dormant Strands start awake, but GENESIS and KILLA are stronger, events escalate faster, and every spared hero is hostile until you win them back. It gives sparing and absorbing real new consequences, and lets players try the choices they didn't make.


---

### Implemented Notes: THE NEST Hub & Confession Interlude

- **Canon Characters & Currency**: Mr. Voss is male everywhere; currency is **Kindling**.
- **News Terminal**: KILLA-side broadcasts written from KILLA's spin (`m2_escape` plus spared/absorbed variants for Drake, Emily, Kai, and Brian), saved in `watchedBroadcasts` for replay. Reputation meter remains hidden (`reputationEvents` slot preserved silently).
- **The Confession (`INT. THE NEST, THE LAB. NIGHT.`)**: 4 fragments slide together to reveal `SUBLEVEL -30`. Exact canon Hale/PHONIX lines lead into a neutral white 3-way choice (`FORGIVE`, `QUESTION`, `WALK AWAY`) saved in `haleConfession` without altering `toneCounts`. Hale and spared residents gain choice-reactive follow-up lines; a hidden `timeToConfessionSec` wait stat is stored without UI exposure.

### Implemented Notes: Mission 7 Part A — THE VAULT (`-10` to `-20`)

- **Entry Gate**: Gated on `confessionShown === true`; enters from the KILLA Tower base marker into the separate disposable interior scene.
- **Implemented Canon Beats**:
  - `-10` to `-14`: Freight elevator descent, first scripted Wanderer encounter at `-12` (Hale: hold still), Observation Room (`-14`) `"D-12"` drawing with 3-tone choice (`emilySawDrawing` vs `emilyDrawingEchoPending`), Atrium shaft (`-14` → `-15`) unlocking vertical flight.
  - `-15` to `-20`: Frosted-glass hand drag (`sawFrostedHand`), `-16` Arena-matching Heat Sight scratches + `"ARENA QUARTER SERVICE"` vent (`sawArenaScratches`), `-17` flooded electrical server room, `-18` empty `"D-00"` cryo cradle (`sawD00Cradle`), `-19` Hulk weak wall breach, and `-20` elevator blackout/heavy silhouette/Hale comms loss → `"SUBLEVEL -20"` → `"TO BE CONTINUED"`.
  - **6 GENESIS Audio Logs** (`genesis_log_01`–`06`) playable with subtitles in THE VAULT and archived in THE NEST Files Terminal.
  - **Discards**: 10 placed across `-12` to `-19`, never killed (knocked out or calmed via Ember Link / Hold `E` 3s; Puppet Fire triggers PHONIX's first-time line).
  - **Deferred to Part C**: Sublevel `-30` interior (`r_hollow_chamber`), the Hollow calming fight, Ascent Shaft release to Campus Annex Roof, and Emily's Nest room Echo Scene update.

### Implemented Notes: Mission 7 Part B — THE VAULT (`-20` to `-30`)

- **Entry & Tone**: Replaces Part A's `"TO BE CONTINUED"` screen directly at the `r_sub20` elevator (`"SUBLEVEL -20"` card, bulkhead unlocked). Comms stay completely dead for all of Part B (zero Hale lines). Mr. Voss is male everywhere; currency is **Kindling**.
- **Implemented Canon Beats**:
  - `-21` The Long Corridors: 5 Discards including a weak-wall-breaking Hulk, Pinpoint keypad door, `Spark Burst` door, and far-side one-way shortcut.
  - `-22` The Cleaner's Wing: **Rosa (`D-03`)** in a janitor uniform humming tune ID `harborLullaby` (unlabelled in player text). Calming via Ember Link, Hold `E` (`3s`), or crouching with flashlight OFF (`3.4s`) plays her exchange (`"Home... they said... I could go home."` → `"I'll try."`), reveals hidden Log #11 terminal, and she follows to the lift. Stray hits trigger `"That's not who she is."`.
  - `-26` The Discard Archive: 10 inspectable pod notes (`D-01`..`D-30`), 3 `Spark Burst` pylons unlocking the gallery, **Personal Pod `SUBJECT 07: PRIMARY`** 3-tone choice (Spark/Ash/Flame), and **Final Log #12** (`GENESIS` ×2 + `PHONIX` ×2) revealing the vessel/HALO backup objective (`vesselRevealed = true`).
  - `-28` Lower Atrium & `-30` Sealed Door: Flight-open shaft with 2 ceiling Climbers and a `Spark Burst` switch opening twin doors to `r_sub30_sign`, frosted handprint drag, heavy breathing, and round steel door cracking slightly on `E` → `"SUBLEVEL -30"` → `"TO BE CONTINUED"` (`Part C · Hollow`).
  - **12 Total GENESIS Audio Logs** (`genesis_log_01`–`12`) archived in THE NEST Files Terminal.



### Implemented Notes: Mission 7 Part C — Hollow, The Touch & The Ascent
- **Entry & Comms**: Continues straight from the fully opened round steel door at `-30` into `r_hollow_chamber`. Comms remain dead until the Ascent Shaft passes Sublevel `-20`.
- **Canon Beats & Spoiler Discipline**:
  - **Hollow (`D-00`)**: `"...Sibling."` → `"Not... them. Not... again."`. Calmed rather than killed by breaking armor plates and reaching him during Phase 3 (`"Lower your guard."`, Hold `E` 3s).
  - **The Touch**: 6 warm amber memory beats (staff woman in Memory #2 remains unidentified) + `"They're not mine. They're theirs."` → `"Every one of them is in me."` → `"You carry us. Don't let it wear you."`. If `rosaCalmed`, an unnamed figure stands quietly humming by the open door.
  - **Ascent & Post-Vault**: Passing `-20` restores Dr. Hale's comms with a 3-tone response, `haleConfession` follow-up, and spared-ally check-ins. Returning to THE NEST triggers Hale's one-time line (`"You came back. I wasn't sure you would."`). News ticker/broadcast unlocks `m7_vault_lockdown` (`"KILLA TOWER LOCKDOWN: SUBLEVELS UNDER INVESTIGATION."`).
  - **Campus Annex Roof Finale**: Heavy rain and night sky, Mark standing silently facing away (`HALE_ROOFTOP_MARK_LINE`), leading into **`MISSION 7: THE VAULT - COMPLETE`** → **`MISSION 8: GRAVITY`** → **`TO BE CONTINUED`**.
- **Permanent World Continuity**: Mr. Voss remains male everywhere; currency remains **Kindling**; THE VAULT remains accessible post-mission in a quiet, safe state.

### Implemented Notes: Mission 8 — "GRAVITY" & THE STRATOSPHERE
- **Entry & Continuity**: Launches from **Campus Annex Roof** in heavy rain and storm sky, replacing Mission 7's `"TO BE CONTINUED"`. Permanently disables `markSightings` once started; removes Mark's 75% HP floor for this rematch. Mr. Voss remains male everywhere; currency remains **Kindling**.
- **Opening & Boss Reactions**: Opening 3-tone choice (`Spark`/`Ash`/`Flame`, increments `toneCounts`) → `"Then show me."` → `BOSS_REACTION_LINES.mark` reaction for the most recently resolved boss.
- **3-Phase Fight (`VANGUARD`)**: Rooftops (`100%→66%`), Storm Clouds (`66%→33%`, mid-fight Counter Phase for `drake`/`emily`/`kai`/`brian`), and Stratosphere Ascent (`33%→0%`, Thin Air affects both fighters, Daybreak offline, Cry hint `"Sound dies quickly in thin air."`). Adaptive learning badge: `"He's learning"`.
- **The Choice: The Fall**: Hold `E` (1s) → playable vertical **Freefall Dive** to catch Mark in Founders Square (`"Then stop bleeding for them. Bleed with me."`, witnessed by crowd). Hold `Q` (2s) → Absorb (`"...Wear and tear."`, unseen).
- **Powers, Broadcasts & THE NEST**: Unlocks **Titanfall** (spared) or **Meteor** (absorbed, `+20%` flight speed, `+40%` damage, `+1` Ember segment), ally call-in `"Vanguard, airborne."`, and **Loadout Overflow** (`"FIVE POWERS, FOUR SLOTS. Choose which one to leave out."`). News ticker: `"VANGUARD DOWN. SKIES OVER MERIDIAN QUIET."` with KILLA + spared/absorbed broadcasts. In THE NEST: Mark's room unlocked with cape, bandage wound stages, routine, and idle/tone/Drake 3am lines (spared); locked door with dark-red glow (absorbed); plus Hale spared/absorbed lines.
- **Ending Sequence**: `"MISSION 8: GRAVITY - COMPLETE"` → `"ACT III COMPLETE"` → `"DAYS LATER..."` → `"TO BE CONTINUED"`.
