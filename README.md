# KICKBACK – Low-Poly FPS

## Play

Online: **https://xardasproot.github.io/KICKBACK/**

Locally: double-click `index.html`. No build, no install. Three.js (CDN) needs an internet connection.

## Play vs bots

The start screen asks which game you want: **MOVEMENT SHOOTER** or **WAR SIMULATION** (all realistic modes, Conquest, Breakthrough and their maps). Each has its own menu with only its own modes and maps; the host can switch games in the lobby. In the war simulation the gear screen has tabs: weapon (by type), sidearm, attachments, role, controls.

**PLAY VS BOTS** on the start screen plays every game mode against 1–25 bots (easy, normal, hard) without a connection. The lobby picks map, mode, rules, number and difficulty. The game pauses while the menu is open. Bots walk, climb, take jump pads, fetch medipacks, use the fixed MGs and the artillery, throw grenades, advance under smoke, revive fallen mates, and in Conquest and Breakthrough they capture flags, drive tanks and jeeps and fly helicopters. A bot is a fake guest: it sends the same packets as a real player (`src/bots.js`), and finds its way on a grid built from the map's collision boxes (`src/nav.js`), so it works on every map.

## Multiplayer

One player clicks **CREATE ROOM** and shares the 5-character code, the others enter it and click **JOIN**. Everyone lands in the **lobby**: player list, chat, map and game mode (the host picks) and **START MATCH** (host only). With **BOTS** the host can add up to 25 bots to the room (0 = only friends); they run on the host's computer and the guests see them like other players. While a match runs, the host can restart or end it there. **FREE ROAM** just runs around without a match. Browsers connect directly (WebRTC via PeerJS); the host relays everything.

Game modes (100 HP; all weapons allowed – Supernova and Ragnarök blasts kill everyone in range):
- **Deathmatch** – free for all, first to 50 kills wins.
- **King of the Hill** – stand in the glowing ring (OUTPOST: on top of the hill) to score, first to 180 seconds wins.
- **Team Deathmatch** – Red vs Blue (the host shuffles the teams), first team to 80 kills wins, no friendly fire.
- **Gun Game** – every third kill gives you the next weapon (AR-15 → Super Shotgun → Sniper → Rail-Cannon → Super Shotgun → Sniper), first through the ladder wins.
- **Hot Potato** – one player carries a bomb with a 15 s fuse. Kick or touch someone to pass it on; when it blows, everyone else scores. First to 20. Guns only push.
- **Realistic** – Red vs Blue, slow movement: no hook, dash, slide, double jump, slam or wallrun, no recoil jumps. Damage × 1.7, 7 s respawn (**Space** deploys earlier), hold **F** next to a fallen mate to revive them, no crosshair, inaccurate from the hip, killstreaks only for support points, no power-ups, enemy names hidden. Only AR-15, LMG, Super Shotgun, Sniper, Rocket Launcher and Deagle. Same grenades, spotting and support as Conquest. 20 minutes, the team with more kills wins. Values: `realistic` and `realism` in `src/config.js`.
- **Conquest** – Red vs Blue with the Realistic rules, made for IRON VALLEY: see below.
- **Breakthrough** – the flags of Conquest, one sector after the other: Red attacks from the south, Blue defends. Taken flags stay taken, and most of a sector's flags (2 of 3) open the next one. Red wins with the last flag, Blue wins when Red has no tickets left (140, plus 24 per flag) or 25 minutes are over (IRON VALLEY and COLD SUMMIT have their own values). On FRONTLINE defenders wait 8 s longer to redeploy, so a won fight opens a gap. Made for FRONTLINE, great on IRON VALLEY. Values: `breakthrough` in `src/config.js`.
- **Infected** – one player (one in six) starts infected: no gun, but claws (left click) and the hook. Whoever dies twice joins the hunt. Survive 5 minutes to win.

Party rules (host ticks them in the lobby): **Big heads**, **Low gravity**, **Instagib**, **Short match** (half the score limit, tickets and time) and **CHAOS**: every 35 seconds a new random rule (giants, tiny players, kicks only, bouncy bullets, exploding bodies …; not in the serious modes). At the end the winner, the final ranking and awards (MVP, On fire, Eagle eye, Kickboxer, Punching bag) are shown. Players who join while a match is running jump straight in.

**Killcam** (movement modes only): after your death you see the last seconds over the shoulder of your killer, with a short slow motion on the hit. **Space** skips it. The war modes have none on purpose, there you should not learn where the shot came from.

You see other players' tracers and hear their shots. Rail-Cannon explosions and the slam hurt other players and launch them through the air – the launching works in free roam too. An announcer calls FIRST BLOOD, DOUBLE/TRIPLE/MULTI KILL, RAMPAGE and UNSTOPPABLE. Killed players (and dummies) fall as ragdolls that explosions throw around, a scoreboard sits top right, and after a respawn you are protected for 2 seconds. Press **T** to honk: your figure spins and everyone hears it. Other players' figures show their weapon and crouch, and when you die the camera shows who killed you for 2 seconds. In a match, player kills count double towards the gunship (5 kills) – and its shells hit other players. A red arrow at the crosshair shows where hits come from, the kill feed keeps the last 4 kills, and medipacks (+50 HP, back after 20 s) wait behind cover walls. Every 3 kills without dying trigger **WALLHACK**: for 8 seconds enemies show up red through walls.

**Power-ups** float on fixed spots during a match and rotate: double damage, speed (12 s each) and +100 shield. The sole leader wears a **crown**. Pick a **hat and color** on the start screen; they are saved in the browser, and so is your career (kills, wins, level). **Enter** opens the text chat.

Maps: **OUTPOST** (desert, hill, mines), **OVERDRIVE**, **SKYLINE** and **SLIPSTREAM** (huge speed maps, see below), **RUSH** (big 130 × 130 m speed map: wallrun alleys and fins, launch pads that shoot you through the alleys, walkways at 6 m, corner halls, an underpass and a roofed plateau in the middle – cover against air strikes), **FRONTLINE** (trenches, made for Realistic, see below), **IRON VALLEY** (400 × 400 m of hills with vehicles, made for Conquest) and **TEST PLACE**.

The shooter reports the hit, the victim takes the damage and reports the kill; the host decides the winner. Everyone then returns to the lobby. Code: `src/net.js`, `src/match.js`.

## Conquest

Five flags on IRON VALLEY (other maps get three). Stand in the ring to capture; more people are faster, both teams inside = contested. Every death costs a ticket, and the team with fewer flags bleeds tickets. The team that runs out first loses; after 20 minutes the team with more tickets wins. While dead, the number keys pick where to deploy: HQ or a flag your team owns.

- **Vehicles** – two tanks and two jeeps per side, two neutral jeeps in the village. **E** gets in and out, **F** swaps between driver and MG. One helicopter per side: the mouse steers, **Space** climbs, **C** sinks, left click fires rockets, the second seat has a belly MG. Jump out any time – without a pilot it crashes. Everyone's bullets hurt it, so do fixed MGs. Tank: left click fires the cannon, right click looks through the sight; the ring on the screen shows where the barrel points (green = loaded). Bullets don't hurt a tank and barely a jeep: use the rocket launcher (best from behind), another tank, or an air strike. Tanks crush trees and house walls. A lost vehicle comes back at the HQ.
- **Spotting (Q)** – marks the enemy you look at for the whole team, on the map too.
- **Grenades** – two frags (G) and one smoke (X) per life. Bots can't see through smoke either.
- **Support** – kills give 1 point, flags and vehicles 2. **3** recon (2 points, all enemies on the map for 25 s), **4** barrage (4), **5** air strike along your view (6).
- House walls and trees break; everything is rebuilt for the next match.

Values: `conquest`, `support`, `vehicles` and `projectiles` in `src/config.js`.

## Realistic: war simulation

All war modes except Conquest and Breakthrough share their own rules, weapons and bots. Nothing of it touches the other modes: everything hangs on the flag `sim` of the mode, and `FPS.gun(id)` returns the simulation values from `src/milsim-config.js` only while such a mode runs.

- **Bullets** fly, slow down, drop and go through wood, plaster, brick and sheet metal. Helmet, plate, belly, arms and legs count separately; wounds bleed.
- **No crosshair, no hit markers, no ammo counter, no automatic reload.** Magazines are counted one by one.
- **Matches last about 20 minutes** (`time` in `MODES`, `src/match.js`): when the clock runs out the leading team wins, a draw goes into overtime. ONE LIFE and SABOTAGE finish the running round first. In BREAKTHROUGH Blue wins if it holds out for 25 minutes. CONVOY and ARMS RACE have no clock, their goals are set to take about as long.
- **Your gear is locked while you are alive**, in every mode: what you pick in the menu counts from your next life. On the death screen the mouse wheel picks the next weapon, **Q** / **E** the weapon type, **TAB** opens all gear.
- **War killstreaks**: heavy MG (**I**, 5 support points), guided missile (**U**, 5) and gunship (**P**, 9). Weaker than in the movement shooter, roofs and walls protect, enemies get a warning, and kills made with them earn no points. If you die on the ground, you lose control. Values: `support` in `src/config.js`.
- **Modes**: TEAM BATTLE, MAYHEM (every weapon plus a war event every half minute), ARMS RACE (free for all through 13 weapons), ONE LIFE, SABOTAGE, CONVOY; solo only: LAST STAND, NIGHT OF THE DEAD, FIRING RANGE.
- **Maps** only for these modes: DEAD CITY, BLACK BEACH, WHITEOUT, GREEN HELL, BLACK GOLD (oil rig), LAST STOP (subway), LAST EXPRESS (two moving trains), IRON KEEP (castle), VIENNA (Stephansplatz: cathedral, open square and 18 town houses you can enter from shop to attic), FIRING RANGE. COLD SUMMIT (mountains and a fortress below) also runs Conquest and Breakthrough.

| Key | Action in the simulation |
|---|---|
| C / Z (German keyboards: Y or Z) | Crouch / prone (prone works in every mode) |
| Q / E | Lean |
| Shift while aiming | Hold breath |
| R / R (hold) | Reload / check the magazine |
| B | Fire mode |
| H (hold) | Bandage |
| T | Report a contact |
| G / X | Grenade / smoke |
| F | Machine gun, artillery, revive, charge |
| V | Knife, bayonet out of a sprint |
| 3 – 5 / 6 / 7 | Support calls / claymore / drone |
| O | Squad orders |
| L | Night vision (WHITEOUT) |

Numbers of all weapons: `SCHOOL_REPORT.md`.

## Controls

| Key | Action |
|---|---|
| WASD | Move |
| Shift (hold) | Sprint |
| C | On the ground with speed: slide · slow: crouch · in the air: slam |
| Q | Dash (2 charges) · Realistic/Conquest: spot an enemy |
| E | Get into or out of a vehicle · otherwise grappling hook: pulls you to walls and roofs (Space = jump off, E = let go), yanks players towards you |
| V | Kick: flings enemies away; in the air at a wall: push off |
| Mouse | Aim |
| Space | Jump, in the air double jump; on a wall: jump off the wallrun; hold = bunny hop |
| Left click | Fire (Supernova / RAGNARÖK: hold = charge, release = fire) |
| Right click (hold) | ADS / scope |
| R | Reload |
| 1 / 2 / mouse wheel | Main weapon / Deagle / swap (not in Gun Game) |
| X | Remote-controlled missile (after 6 kills, once per run to the gunship) · Realistic/Conquest: smoke |
| B | Place a heavy MG (after 8 kills, once per run to the gunship) |
| F | Use or leave an MG or an artillery gun |
| G | Call the gunship (after 10 kills) · Realistic/Conquest: grenade |
| H | Boing grenade: launches everyone, including you (Realistic/Conquest: normal grenade) |
| 3 / 4 / 5 | Recon, barrage, air strike (Realistic/Conquest) |
| M / N (hold) | Big map / full scoreboard |
| T / Enter | Honk / chat (multiplayer) |
| Tab / ESC | Back to weapon select |

## Settings

**⚙ Settings** in the main menu and on the weapon screen (also reachable in game via TAB/ESC): mouse sensitivity, aim (ADS) sensitivity, invert mouse Y, field of view, volume, announcer voice, toggle aim/crouch, resolution, shadows, FPS counter, camera shake and crosshair color. **All keys can be changed** there too. Values are saved in the browser. To add one, add an entry to `SETTINGS` in `src/menu.js`.

**Test tools** on the same screen work alone and against bots: invincible, endless ammo, fly, freeze bots, slow motion, all killstreaks, spawn a tank or jeep, kill all bots, win the match.

## Structure

| File | Contents |
|---|---|
| `src/config.js` | All values: weapons, recoil, spread, movement |
| `src/util.js` | Math helpers, spring, flat-shading material |
| `src/audio.js` | Synthesized sounds (Web Audio) |
| `src/input.js` | Keyboard, mouse, pointer lock |
| `src/space.js` | Grid over all collision boxes: ground height, line of sight, what is near |
| `src/terrain.js`, `src/breakables.js` | Hills (height field) · house walls and trees that break |
| `src/world.js` | Building blocks (floor, walls, crates, huts, jump pads), lights, collision boxes, Test Place course |
| `src/speedmaps.js` | SKYLINE and SLIPSTREAM |
| `src/maps.js` | Map pool: OUTPOST, RUSH, OVERDRIVE, FRONTLINE, IRON VALLEY and TEST PLACE (spawns, layout, enemy lanes) |
| `src/frontline.js` | FRONTLINE: height grid (trenches, craters), bunkers, nests, villages |
| `src/valley.js` | IRON VALLEY: hills, village, farms, forest, flags, HQs |
| `src/effects.js` | Particles, smoke, tracers, bullet holes, muzzle flash |
| `src/viewmodels.js` | Weapon models |
| `src/scope-optic.js` | 3D sniper scope (tube, lenses, mil-dot reticle) |
| `src/glass.js` | Sight glass: reflex sight pane and refracting scope lens (shaders) |
| `src/shotgun.js` | Super Shotgun viewmodel and break-open reload |
| `src/deagle.js` | Deagle viewmodel (secondary weapon) |
| `src/heavy-weapons.js` | LMG and rocket launcher viewmodels |
| `src/attachments.js` | Attachments: stat factors, saved choice, visible parts |
| `src/figure.js` | Animated figure for players and dummies, hats, crown, colors |
| `src/ragdoll.js` | Ragdolls: joint physics for fallen figures |
| `src/rail-cannon.js` | Rail-cannon viewmodel and reload mechanism |
| `src/explosion.js` | Shockwave, debris and fire at the impact |
| `src/supernova.js` | Supernova viewmodel (gyro rings, black core, charge animation) |
| `src/singularity.js` | Supernova projectile: flight, pull, collapse, detonation |
| `src/ragnarok.js` | RAGNARÖK viewmodel (satellite dish, antenna, claws around the red lens) |
| `src/orbital.js` | Orbital strike: target laser, uplink, orbital lance, meteors, finale |
| `src/bigbang.js` | BIG BANG: viewmodel (universe in a jar), countdown, blackout, explosion |
| `src/moonfall.js` | MOONFALL: viewmodel and the falling moon (chain, countdown, impact, ground wave) |
| `src/gunship.js` | Gunship killstreak: circling flight, thermal view, three onboard guns |
| `src/missile.js` | Missile killstreak: steer a rocket from high above in thermal view into the enemies |
| `src/figure-parts.js` | Player models: armoured fighter and war simulation soldier |
| `src/gunrun.js` | A-10 gun run: aircraft, approach, cannon |
| `src/turret.js` | Heavy MG killstreak: placing, mounting, firing, sync |
| `src/artillery.js` | Howitzers and mortars of the map: aiming from above, shells, impact |
| `src/mountain.js` | Cable cars and lifts, blizzard, dust and flickering lamps underground |
| `src/frost.js` | Tracks (boots, skis, vehicles, crawling) and breath on snow maps |
| `src/gun-pictures.js` | Weapon pictures in the war menu, taken from the real models |
| `src/avalanche.js` | Avalanches: a shell on a marked slope releases them |
| `src/projectiles.js` | Shells, rockets, grenades, smoke |
| `src/blast-doors.js` | Blast doors in the tunnels of COLD SUMMIT |
| `src/alpine.js` | Clouds and snow plumes around the peaks of COLD SUMMIT |
| `src/ammo-dump.js` | Shell stores of COLD SUMMIT |
| `src/ice.js` | Frozen lake: shells and tanks break the ice, the water kills |
| `src/skis.js` | Skis on COLD SUMMIT |
| `src/summit-signs.js` | Signs in the tunnels of COLD SUMMIT |
| `src/power.js` | Generators and tunnel lights of COLD SUMMIT |
| `src/searchlights.js` | Searchlights: sweep, beam, lens to shoot out |
| `src/night-sky.js` | Stars, moon and northern lights |
| `src/thermal.js` | Thermal sight (attachment) |
| `src/vehicles.js` | Tanks, jeeps, helicopters and snowmobiles: driving, seats, guns, damage |
| `src/rearm.js` | Weapon choice on the death screen |
| `src/killcam.js` | Killcam: recording and replay of your own death |
| `src/conquest.js` | Conquest and Breakthrough: flags, sectors, tickets, deploying |
| `src/tactics.js` | Spotting, grenades, recon, barrage, air strike |
| `src/medic.js` | Reviving fallen team mates in the realistic modes |
| `src/tacmap.js` | Minimap and big map |
| `src/party.js` | CHAOS rules and Infected |
| `src/nav.js`, `src/bots.js`, `src/bot-drivers.js` | Path finding, bots, bots in vehicles |
| `src/camera-rig.js` | Camera kick, shake, FOV punch |
| `src/milsim-config.js` | War simulation: all weapon values, materials, roles, `FPS.gun` |
| `src/milsim-guns.js`, `src/milsim-arsenal.js`, `src/milsim-armory.js`, `src/milsim-ww2.js`, `src/milsim-east.js` | Weapon models of the simulation |
| `src/ballistics.js`, `src/body.js`, `src/soldier.js` | Bullets · wounds and armor · stamina, prone, lean, bandaging, reduced HUD |
| `src/senses.js`, `src/crows.js`, `src/night.js` | Footsteps and direction of sounds · birds · night, flares, night vision |
| `src/bot-tactics.js`, `src/squad.js` | Bots of the simulation: noticing, cover, flanking · squad orders |
| `src/missions.js`, `src/equipment.js`, `src/hazards.js`, `src/fire.js` | Intel and supply drops · claymore and drone · fuel drums, sea · flames |
| `src/mayhem.js` | War events of MAYHEM |
| `src/laststand.js`, `src/undead.js`, `src/onelife.js`, `src/sabotage.js`, `src/convoy.js`, `src/range.js` | Modes and the firing range |
| `src/warkit.js`, `src/warmaps.js`, `src/warmap-details.js` | Building kit · DEAD CITY, BLACK BEACH, WHITEOUT · their scenery |
| `src/masonry.js` | surfaces painted by code (ashlar, stucco, paving, parquet, roof tiles …) for maps with `skins`, laid on in world metres by the shader |
| `src/jungle.js`, `src/rig.js`, `src/metro.js`, `src/express.js`, `src/castle.js`, `src/vienna.js` with `src/townhouse.js` (enterable houses), `src/summit.js`, `src/summit-plan.js` (tunnels and terrain) | GREEN HELL, BLACK GOLD, LAST STOP, LAST EXPRESS, IRON KEEP, VIENNA, COLD SUMMIT |
| `src/player.js` | Movement: slide, dash, double jump, slam, climbing, wallrun, collision, knockback |
| `src/weapons.js` | Magazine, fire rate, reloading, weapon animation |
| `src/targets.js` | Enemies and target boards |
| `src/net.js` | Multiplayer: rooms, connections, other players' figures |
| `src/match.js` | Game modes: HP, hits on players, scores, King-of-the-Hill zone, bomb, power-ups, awards |
| `src/gadgets.js` | Kick and grappling hook |
| `src/frontline-fun.js` | Toys on FRONTLINE (fun modes only): human cannons, zeppelin, football, giant mines, gramophones |
| `src/weather.js` | Rain and distant gunfire on FRONTLINE |
| `src/career.js` | Saved career: kills, wins, level and rank |
| `src/chat.js` | Text chat |
| `src/hud.js`, `src/menu.js` | User interface |
| `src/cheats.js` | Test tools in the settings |
| `src/selftest.js` | Only with `?debug`: runs matches against bots |
| `src/game.js` | Wiring and game loop |

The files are deliberately classic scripts (namespace `FPS`) instead of ES modules, because browsers don't load modules over `file://`.

## Tuning recoil

In `src/config.js` under `weapons.*.recoil` (camera) and `viewKick` (weapon in hand).

## Test mode

`index.html?debug` starts without pointer lock and exposes `FPS.debug` in the console. `await FPS.selftest.all()` plays every mode and map with bots in fast motion and lists errors; `await FPS.selftest.match('conq', 'valley', { bots: 16, seconds: 120 })` plays one.

## Rail-Cannon

The third weapon: 2 rounds, 4.6 s reload (automatic after the last shot). Every impact explodes and flings everything nearby away, and the recoil launches you through the air. Shooting diagonally down while jumping gives the longest flight.

The extreme values are in `src/config.js` under `weapons.rail`: `recoil` (camera), `launch` (self-launch) and `explosion` (radius, hitstop, debris, launch speed).

## Super Shotgun

Four barrels, two shots, 16 pellets each: deadly up to about 9 m, almost harmless beyond 34 m. Hits fling enemies away, and every shot launches you the other way (aim at the floor to fly). Values: `weapons.shotgun`.

## Secondary weapon and attachments

Everyone carries a **Deagle** next to the main weapon: 7 rounds, two body shots or one headshot kill.

In the **ATTACHMENTS** tab each weapon has up to four columns (sight, muzzle, magazine, stock). The war simulation adds **slugs** for shotguns, a **tracer belt**, a **flash hider** and a **cheek rest**, plus a fifth column, **underbarrel** (foregrip, bipod, tactical light on **L**, an M203 grenade launcher that you select with the fire mode key **B**), and a rangefinder, a thermal sight that shows body heat through blizzard, smoke and darkness, a bayonet, AP and hollow point rounds. Each war weapon can also be painted in one of five camouflage patterns (looks only). Every card says what the attachment improves (green) and worsens (red); the bars below show the finished weapon compared to the standard one. The choice is saved per weapon in the browser. AR-15, Super Shotgun, Sniper and Deagle show their attachments on the model; the super weapons only get magazine and stock. To add one, add an entry to `PARTS` in `src/attachments.js`: `mods` are factors on paths in `src/config.js`.

## Movement

KICKBACK is a movement shooter. Speed is carried, not braked:

- **Slide (C with speed):** forward boost, barely any friction, steerable. **Slide jump** (Space while sliding) carries all the speed into the air.
- **Bunny hop:** Jump right after landing (or hold Space) and you lose no speed.
- **Air strafing:** At high speed in the air, hold A/D and turn with the mouse – like in Quake, you gain speed.
- **Double jump:** one extra jump in the air, redirects toward the held direction. Refreshed on the ground and on walls.
- **Dash (Q):** hard push in the movement direction (no input: view direction), also in the air. Two charges that recharge.
- **Slam (C in the air):** straight down, the shockwave on impact flings enemies away. Keep C held to go straight into a slide with extra boost.
- **Climbing:** Push W against a ledge up to about 2 m high while in the air – you pull yourself up automatically. In the war simulation only while you hold **Space**.
- **Crouch (C slowly):** smaller and slower; under obstacles you stay crouched.

Field of view, speed lines and speedometer react to speed. All values are in `src/config.js` under `player.move`.

## Maps

Pick the map in the lobby, for a practice run on the start screen (in a room the host's map is used, guests spawn on the opposite side).

**OUTPOST** – a point-symmetric low-poly desert outpost: roofed spawn shelters, four huts, roofed arcades on both flanks, a terraced hill in the middle with a tunnel through it, a few cover walls in the midfield, and a network of underground mine shafts: a back shaft behind each spawn, shafts along both flanks, a wide shaft under the hill and one through the middle, with 12 stair ramps up to the spawns, flanks and midfield. A few crates and a low wall give cover underground. No dummies or target boards: OUTPOST is for PvP. Every roof, the tunnel and the mines block the gunship.

**OVERDRIVE** – 180 × 180 m, the same in all four directions, with levels at 0, 6, 12 and 18 m: wallrun canyons on the axes with sky bridges above, a ring road at 6 m, stacked corner platforms, big roofed halls and towers. **Updrafts** carry you up, **boost rings** speed you up in your direction of travel, launch pads connect the levels.

**SKYLINE** – 220 × 220 m night city, the same in all four directions: high roads at 8 m lead from every side into a building shell with open floors at 8 (King of the Hill), 16 and 24 m and a crane on top. Glass towers with roofs at 12 and 20 m, four hollow towers with an updraft in the shaft, bridges at 20 m, wallrun walls, catapults and boost rings on the ring road. Falling never kills: updrafts and pads throw you back up.

**SLIPSTREAM** – 240 × 240 m canyon made for sliding: hold **C** downhill to gain speed, coast up the next hill and take off over the crest. A plateau in the middle under a stone roof, a ring of hills with four walled passes (boost ring below, bridge above), geysers up to hot-air balloons and catapults. Values: `player.move.slide` (`downhill`, `uphill`, `glide`, `crest`).

**FRONTLINE toys** – only in the fun modes MAYHEM and ARMS RACE, never in the serious war modes. All marked on the big map (**M**):

- **Human cannon** (✪, two per side): **F** shoots you 40–125 m where you look, look up or down to set the distance, the ring shows the landing spot
- **Giant mine** (☠): **F** at the plunger in your own trench blows up the charge under the enemy's front trench after 4.5 s, once every 80 s
- **Zeppelin**: drops a bomb every 8 s. 1500 health, everybody can shoot at it, the last hit brings +3 points in MAYHEM. It crashes burning and returns after 75 s
- **Football** in no man's land: run into the ball or kick it with **V**. A goal is worth +3 points in MAYHEM and gives the scoring team ammo and health
- **Gramophone** (♫): **F** plays the Can-Can, everybody nearby dances, dancing bots don't shoot

**FRONTLINE** – 240 × 240 m: zigzag front trenches with fire steps and sandbags, a second line and communication trenches, no man's land with craters, wire and tank wrecks, a sunken road and a ruined village on each flank. Per side two fixed **MGs** (F, no time limit) and two **artillery guns** (F): seen from above, the mouse moves the target, left click fires, the shell lands 3.4 s later (6 shells, then the crew brings more), 11 s reload, at least 45 m away. Walls, dugout roofs and other trenches protect from the blast. Teams start on fixed sides.

**IRON VALLEY** – 400 × 400 m: two radio hills, a village with houses you can enter and blow up, two farms, forest, roads, and an HQ with vehicles and artillery on each end.

**COLD SUMMIT** – 640 × 640 m, the biggest map: jagged mountains with a fortress inside. The tunnels wind through the rock on four levels: a sap at −6 m that comes out behind the front line, the main tunnels with a 40 m hall at 0 m, a gallery at 12 m and an upper gallery at 24 m, plus a stairwell to the summit at 46 m. **Casemates** in the rock face hold 75 mm fortress guns, flak and MGs that fire out over the valley and both passes. Per side: two howitzers, three mortars, a tank, three jeeps, three snowmobiles and a helicopter. **Snowmobiles** climb steep slopes and take off over ridges – hard landings hurt; two wait on the summit for the ride down. **Cable cars** run between the valley and the summit, **lifts** in the hall, two **mine trains** from the hall under the passes to the generators (170 m, step off the track or get bumped) and **ropes** from the summit down to the valley (**F**). A teammate on the summit spots for the guns: howitzers and mortars then scatter only a third as much. Ten **blast doors** close the tunnels (**F**): they stop bullets and sight, bots open them, a heavy blast tears them open for 45 seconds, and the tunnel plan shows them in green or red. **Signs** with arrows hang at every junction. Each side has a **shell store** in the depot below its pass (red east, blue west, marked on the tunnel map): set fire to the enemy's with **F** and run – it blows up after 9 s and their artillery has no shells for 90 s. Explosions next to it do the same. Everybody carries **skis** (**K**): look downhill and go, **W** pushes with the poles, **S** brakes, crouching makes you faster – up to 95 km/h, and hitting a rock hurts. In the middle of the fortress hall stands the **railway gun** (**F**): one shell that reaches the whole map, then 75 s of loading; everybody hears the siren. At howitzers and mortars **X** switches between high explosive, smoke and star shells that light up the night. After a death, reinforcements arrive at a position of their own side near the current heavy fighting instead of the HQ. Soldiers wear **white winter uniforms** here. Two **generators** (west and east) feed the tunnel lamps: cut one with **F** or a blast and its half of the tunnels goes dark until somebody restarts it or 90 seconds have passed; night goggles (**L**), the tactical light and the thermal sight help. In the infantry modes **day turns to night** after about four minutes, with stars, moon and northern lights. Six **searchlights** sweep the slopes at night and in blizzards; bots notice you at once in the beam, and you can shoot out the lens. A **blizzard** comes every few minutes and cuts the view to about 85 m. A shell near the snow cornices starts an **avalanche**; in the tunnels only dust falls and the lamps flicker. The big map (**M**) names every place and shows fixed weapons with their field of fire; underground it shows the plan of your level. In team modes a marked hot spot moves every 100 seconds, and most bots go there.

### TEST PLACE

The Test Place is 90 × 90 m. In the middle is the shooting range with the enemies, around it a circuit (yellow arrows on the ground):

1. **Slide tunnel** (southwest): roof at 1.3 m – only passable sliding or crouched.
2. **Climbing blocks** (west): four blocks, each 1.2 m higher, to jump and pull yourself up.
3. **Catwalk** at 4.8 m with growing gaps: 1.5 m, 5 m (jump), 8 m (double jump or dash).
4. **Tower and bridge** (north) with a 6 m gap, enemies walk along the top.
5. **Stairs** (40 cm steps, you walk up without jumping) down to the east.
6. **Wallrun alley** (east): five 10 m high walls alternating left and right – jump from wall to wall.
7. **Slide beams** (southeast): four crossbeams at 1.3 m, slide under them.

In the middle field there's also a **chimney** of two parallel walls, a row of **hurdles** with a platform at the end and five **jump pads** (glowing blue), one of them right above the shooting range for slams onto the enemies. Size and spawn point are in `src/config.js` under `arena`, the course in `src/world.js` (`addCourse`).

## Wallrunning

Jump at a wall in the air (arena wall, containers, crates from about 1.5 m high), hold **W** and look roughly parallel to the wall: you run along the wall, the camera tilts, the field of view widens and a bar shows the time left. **Space** jumps off the wall; a jump-off combines well with Rail-Cannon or Supernova shots. All values are in `src/config.js` under `player.wallrun`.

## Supernova

Even more massive than the Rail-Cannon. **Hold left click** to charge (rings spin up, the screen shakes, the field of view narrows, pull vignette), release to fire a flying singularity. Holding too briefly cancels, holding too long fires on its own. On impact it pulls in everything within 48 m for 1.7 s (targets spiral in, debris falls in, the sky goes dark, the player gets pulled too), collapses and detonates as a supernova with a pillar of light, three shockwaves, hitstop and a white flash across the whole arena. Anyone standing close gets flung away. All extreme values are in `src/config.js` under `weapons.nova`.

## RAGNARÖK

Beyond the Supernova. **Hold left click** to align the satellites: a red target laser points at the ground, a target marker contracts, a beep gets faster and faster, the sky turns red. At full charge it says "TARGET LOCKED". Releasing shoots an uplink beam straight into the sky and throws you backward. Then the apocalypse plays out in four phases:

1. **Orbital lance:** A pillar of light strikes the marked point and burns for a good 4 s. After half a second it follows your crosshair (up to 30 m/s). Everything near it flies away, it leaves a black scorched trail, and every 0.4 s the ground explodes. Get too close yourself and it throws you away.
2. **Meteor shower:** 18 glowing rocks crash across the arena, half of them around the end of the lance.
3. **Final strike:** A blinding thread, a shrill tone and then the biggest detonation in the game: 46 m radius, three shockwaves, mushroom cloud, white flash.
4. **Slow motion:** For 1.4 s the world runs at 28 % speed. Looking around stays at normal speed.

While the strike is running, there's no second one. Afterwards the weapon swaps its target module on its own. All values are in `src/config.js` under `weapons.ragnarok`.

## MOONFALL

The second strongest weapon, movement shooter only. **Hold left click** for 3 s (it only fires fully charged), release: a chain hooks the moon and pulls it onto the marked point. Everybody sees a 6 s countdown, gravity gets weaker, then it hits. Within 66 m nobody survives. Beyond that a ground wave runs out to 140 m, and only players who are more than about 6 m above the impact point live through it: jump, wallrun, hook. The shooter is thrown away but survives. There is only one moon at a time, reloading takes 11 s. Values: `src/config.js`, `weapons.moon`.

## BIG BANG

The strongest weapon, movement shooter only. **Hold left click** for 3.5 s, release: the universe folds into one point above the target. After 8 s everything goes black for a moment, then it explodes and kills everybody on the map, wherever they hide. **The only way out is to kill the shooter before the countdown ends** (or the shooter leaving); everybody sees the name and a thread leading to them. The shooter is thrown into the air and survives. Moon and Big Bang never run at the same time, reloading takes 14 s. Values: `weapons.bigbang` in `src/config.js`.

## Missile killstreak
 **6 kills** (on the way to the gunship) **X** launches a remote-controlled missile 110 m above the arena, in the same thermal view. Steer with the mouse, hold **left click** to boost, **X** detonates early. It explodes on contact with walls, the ground or an enemy and kills everyone close by. Supernova and Ragnarök of other players are shown to everyone (black hole, orbital lance, meteors).

## Heavy MG killstreak

After **8 kills** **B** shows a preview (green = fits), **left click** places the MG and puts you behind it. 45 damage at 15 rounds per second, no ammo limit, but it overheats after about 6 seconds of continuous fire. The shield stops bullets, your head sticks out. **F** gets you off – after that **anyone** can use it, enemies too. Kicks, hooks, shotgun blasts and explosions throw the gunner off. It disappears after 60 seconds. Kills with it don't count toward the next killstreak. Values: `turret` in `src/config.js`.

## A-10 gun run

**J**, aim, **left click** to confirm (right click cancels). An A-10 dives in along your line of sight and rakes a 60 m lane with its 30 mm cannon: deadly in the open and for tanks, walls protect. Movement shooter: after **7 kills**, once on the way to the gunship. War modes: 5 support points. Values: `gunrun` in `src/config.js`.

## Gunship killstreak

Below the score, a bar counts your kills. After **10 kills** it says "READY – PRESS G". **G** calls the gunship: the camera circles 80 m above the arena for 15 seconds and the image turns into a thermal camera (enemies glow white-hot, the world is cold and grey, plus image noise, scanlines and telemetry). The mouse moves the aim point, which stays fixed on the ground despite the circling flight.

| Key | Function |
|---|---|
| Left click | Fire |
| Right click (hold) | Zoom |
| 1 / 2 / 3 | 25 mm (full auto) / 40 mm / 105 mm (huge explosion, long reload) |
| F | White-hot / black-hot |
| G | Abort |

A diamond marks your own player. Kills from the gunship don't count toward the next killstreak. All values are in `src/config.js` under `gunship`.
