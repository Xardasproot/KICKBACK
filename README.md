# KICKBACK – Low-Poly FPS

## Play

Online: **https://xardasproot.github.io/KICKBACK/**

Locally: double-click `index.html`. No build, no install. Three.js (CDN) needs an internet connection.

## Solo vs bots

**SOLO VS BOTS** on the start screen plays every game mode against 1–12 bots (easy, normal, hard) without a connection. The lobby picks map, mode, rules, number and difficulty. The game pauses while the menu is open. Bots walk, climb, fetch medipacks, use the fixed MGs and the artillery on FRONTLINE. A bot is a fake guest: it sends the same packets as a real player (`src/bots.js`), and finds its way on a grid built from the map's collision boxes (`src/nav.js`), so it works on every map.

## Multiplayer

One player clicks **CREATE ROOM** and shares the 5-character code, the others enter it and click **JOIN**. Everyone lands in the **lobby**: player list, chat, map and game mode (the host picks) and **START MATCH** (host only). **FREE ROAM** just runs around without a match. Browsers connect directly (WebRTC via PeerJS); the host relays everything.

Game modes (100 HP; all weapons allowed – Supernova and Ragnarök blasts kill everyone in range):
- **Deathmatch** – free for all, first to 10 kills wins.
- **King of the Hill** – stand in the glowing ring (OUTPOST: on top of the hill) to score, first to 60 seconds wins.
- **Team Deathmatch** – Red vs Blue (the host shuffles the teams), first team to 15 kills wins, no friendly fire.
- **Gun Game** – every kill gives you the next weapon (AR-15 → Super Shotgun → Sniper → Rail-Cannon → Super Shotgun → Sniper), first through the ladder wins.
- **Hot Potato** – one player carries a bomb with a 15 s fuse. Kick or touch someone to pass it on; when it blows, everyone else scores. First to 5. Guns only push.
- **Realistic** – Red vs Blue, slow movement: no hook, dash, slide, double jump, slam or wallrun, no recoil jumps. Damage × 1.7, 5 s respawn, no crosshair, inaccurate from the hip, no killstreaks or power-ups, enemy names hidden. Only AR-15, Super Shotgun, Sniper and Deagle. First team to 20 kills. Values: `realistic` and `realism` in `src/config.js`.

Party rules (host ticks them in the lobby): **Big heads**, **Low gravity**, **Instagib**, **Short match** (half the score limit). At the end the winner, the final ranking and awards (MVP, On fire, Eagle eye, Kickboxer, Punching bag) are shown. Players who join while a match is running jump straight in.

You see other players' tracers and hear their shots. Rail-Cannon explosions and the slam hurt other players and launch them through the air – the launching works in free roam too. An announcer calls FIRST BLOOD, DOUBLE/TRIPLE/MULTI KILL, RAMPAGE and UNSTOPPABLE. Killed players (and dummies) fall as ragdolls that explosions throw around, a scoreboard sits top right, and after a respawn you are protected for 2 seconds. Press **T** to honk: your figure spins and everyone hears it. Other players' figures show their weapon and crouch, and when you die the camera shows who killed you for 2 seconds. In a match, player kills count double towards the gunship (5 kills) – and its shells hit other players. A red arrow at the crosshair shows where hits come from, the kill feed keeps the last 4 kills, and medipacks (+50 HP, back after 20 s) wait behind cover walls. Every 3 kills without dying trigger **WALLHACK**: for 8 seconds enemies show up red through walls.

**Power-ups** float on fixed spots during a match and rotate: double damage, speed (12 s each) and +100 shield. The sole leader wears a **crown**. Pick a **hat and color** on the start screen; they are saved in the browser. **Enter** opens the text chat.

Maps: **OUTPOST** (desert, hill, mines), **OVERDRIVE** (huge speed map, see below), **RUSH** (big 130 × 130 m speed map: wallrun alleys and fins, launch pads that shoot you through the alleys, walkways at 6 m, corner halls, an underpass and a roofed plateau in the middle – cover against air strikes), **FRONTLINE** (trenches, made for Realistic, see below) and **TEST PLACE**.

The shooter reports the hit, the victim takes the damage and reports the kill; the host decides the winner. Everyone then returns to the lobby. Code: `src/net.js`, `src/match.js`.

## Controls

| Key | Action |
|---|---|
| WASD | Move |
| Shift (hold) | Sprint |
| C | On the ground with speed: slide · slow: crouch · in the air: slam |
| Q | Dash (2 charges) |
| E | Grappling hook: pulls you to walls and roofs (Space = jump off, E = let go), yanks players towards you |
| V | Kick: flings enemies away; in the air at a wall: push off |
| Mouse | Aim |
| Space | Jump, in the air double jump; on a wall: jump off the wallrun; hold = bunny hop |
| Left click | Fire (Supernova / RAGNARÖK: hold = charge, release = fire) |
| Right click (hold) | ADS / scope |
| R | Reload |
| 1 / 2 / mouse wheel | Main weapon / Deagle / swap (not in Gun Game) |
| X | Remote-controlled missile (after 6 kills, once per run to the gunship) |
| B | Place a heavy MG (after 8 kills, once per run to the gunship) |
| F | Use or leave an MG or an artillery gun |
| G | Call the gunship (after 10 kills) |
| T / Enter | Honk / chat (multiplayer) |
| Tab / ESC | Back to weapon select |

## Settings

**⚙ Settings** in the main menu and on the weapon screen (also reachable in game via TAB/ESC): mouse sensitivity, aim (ADS) sensitivity, invert mouse Y, field of view, volume and crosshair color. Values are saved in the browser. To add one, add an entry to `SETTINGS` in `src/menu.js`.

## Structure

| File | Contents |
|---|---|
| `src/config.js` | All values: weapons, recoil, spread, movement |
| `src/util.js` | Math helpers, spring, flat-shading material |
| `src/audio.js` | Synthesized sounds (Web Audio) |
| `src/input.js` | Keyboard, mouse, pointer lock |
| `src/world.js` | Building blocks (floor, walls, crates, huts, jump pads), lights, collision boxes, Test Place course |
| `src/maps.js` | Map pool: OUTPOST, RUSH, OVERDRIVE, FRONTLINE and TEST PLACE (spawns, layout, enemy lanes) |
| `src/frontline.js` | FRONTLINE: height grid (trenches, craters), bunkers, nests, villages |
| `src/effects.js` | Particles, smoke, tracers, bullet holes, muzzle flash |
| `src/viewmodels.js` | Weapon models |
| `src/scope-optic.js` | 3D sniper scope (tube, lenses, mil-dot reticle) |
| `src/glass.js` | Sight glass: reflex sight pane and refracting scope lens (shaders) |
| `src/shotgun.js` | Super Shotgun viewmodel and break-open reload |
| `src/deagle.js` | Deagle viewmodel (secondary weapon) |
| `src/attachments.js` | Attachments: stat factors, saved choice, visible parts |
| `src/figure.js` | Animated figure for players and dummies, hats, crown, colors |
| `src/ragdoll.js` | Ragdolls: joint physics for fallen figures |
| `src/rail-cannon.js` | Rail-cannon viewmodel and reload mechanism |
| `src/explosion.js` | Shockwave, debris and fire at the impact |
| `src/supernova.js` | Supernova viewmodel (gyro rings, black core, charge animation) |
| `src/singularity.js` | Supernova projectile: flight, pull, collapse, detonation |
| `src/ragnarok.js` | RAGNARÖK viewmodel (satellite dish, antenna, claws around the red lens) |
| `src/orbital.js` | Orbital strike: target laser, uplink, orbital lance, meteors, finale |
| `src/gunship.js` | Gunship killstreak: circling flight, thermal view, three onboard guns |
| `src/missile.js` | Missile killstreak: steer a rocket from high above in thermal view into the enemies |
| `src/turret.js` | Heavy MG killstreak: placing, mounting, firing, sync |
| `src/artillery.js` | Artillery guns of the map: aiming from above, shells, impact |
| `src/nav.js`, `src/bots.js` | Path finding and bots |
| `src/camera-rig.js` | Camera kick, shake, FOV punch |
| `src/player.js` | Movement: slide, dash, double jump, slam, climbing, wallrun, collision, knockback |
| `src/weapons.js` | Magazine, fire rate, reloading, weapon animation |
| `src/targets.js` | Enemies and target boards |
| `src/net.js` | Multiplayer: rooms, connections, other players' figures |
| `src/match.js` | Game modes: HP, hits on players, scores, King-of-the-Hill zone, bomb, power-ups, awards |
| `src/gadgets.js` | Kick and grappling hook |
| `src/chat.js` | Text chat |
| `src/hud.js`, `src/menu.js` | User interface |
| `src/game.js` | Wiring and game loop |

The files are deliberately classic scripts (namespace `FPS`) instead of ES modules, because browsers don't load modules over `file://`.

## Tuning recoil

In `src/config.js` under `weapons.*.recoil` (camera) and `viewKick` (weapon in hand).

## Test mode

`index.html?debug` starts without pointer lock and exposes `FPS.debug` in the console.

## Rail-Cannon

The third weapon: 2 rounds, 4.6 s reload (automatic after the last shot). Every impact explodes and flings everything nearby away, and the recoil launches you through the air. Shooting diagonally down while jumping gives the longest flight.

The extreme values are in `src/config.js` under `weapons.rail`: `recoil` (camera), `launch` (self-launch) and `explosion` (radius, hitstop, debris, launch speed).

## Super Shotgun

Four barrels, two shots, 16 pellets each: deadly up to about 9 m, almost harmless beyond 34 m. Hits fling enemies away, and every shot launches you the other way (aim at the floor to fly). Values: `weapons.shotgun`.

## Secondary weapon and attachments

Everyone carries a **Deagle** next to the main weapon: 7 rounds, two body shots or one headshot kill.

On the weapon screen each weapon has up to four slots (sight, muzzle, magazine, stock). Every attachment has an upside and a downside; the table shows the changed values. The choice is saved per weapon in the browser. AR-15, Super Shotgun, Sniper and Deagle show their attachments on the model; the super weapons only get magazine and stock. To add one, add an entry to `PARTS` in `src/attachments.js`: `mods` are factors on paths in `src/config.js`.

## Movement

KICKBACK is a movement shooter. Speed is carried, not braked:

- **Slide (C with speed):** forward boost, barely any friction, steerable. **Slide jump** (Space while sliding) carries all the speed into the air.
- **Bunny hop:** Jump right after landing (or hold Space) and you lose no speed.
- **Air strafing:** At high speed in the air, hold A/D and turn with the mouse – like in Quake, you gain speed.
- **Double jump:** one extra jump in the air, redirects toward the held direction. Refreshed on the ground and on walls.
- **Dash (Q):** hard push in the movement direction (no input: view direction), also in the air. Two charges that recharge.
- **Slam (C in the air):** straight down, the shockwave on impact flings enemies away. Keep C held to go straight into a slide with extra boost.
- **Climbing:** Push W against a ledge up to about 2 m high while in the air – you pull yourself up automatically.
- **Crouch (C slowly):** smaller and slower; under obstacles you stay crouched.

Field of view, speed lines and speedometer react to speed. All values are in `src/config.js` under `player.move`.

## Maps

Pick the map on the start screen before choosing Solo, Create room or Join (in a room the host's map is used, guests spawn on the opposite side).

**OUTPOST** – a point-symmetric low-poly desert outpost: roofed spawn shelters, four huts, roofed arcades on both flanks, a terraced hill in the middle with a tunnel through it, a few cover walls in the midfield, and a network of underground mine shafts: a back shaft behind each spawn, shafts along both flanks, a wide shaft under the hill and one through the middle, with 12 stair ramps up to the spawns, flanks and midfield. A few crates and a low wall give cover underground. No dummies or target boards: OUTPOST is for PvP. Every roof, the tunnel and the mines block the gunship.

**OVERDRIVE** – 180 × 180 m, the same in all four directions, with levels at 0, 6, 12 and 18 m: wallrun canyons on the axes with sky bridges above, a ring road at 6 m, stacked corner platforms, big roofed halls and towers. **Updrafts** carry you up, **boost rings** speed you up in your direction of travel, launch pads connect the levels.

**FRONTLINE** – 240 × 240 m: zigzag front trenches with fire steps and sandbags, a second line and communication trenches, no man's land with craters, wire and tank wrecks, a sunken road and a ruined village on each flank. Per side two fixed **MGs** (F, no time limit) and two **artillery guns** (F): seen from above, the mouse moves the target, left click fires, the shell lands 2.6 s later, 7 s reload, at least 45 m away. Walls, dugout roofs and other trenches protect from the blast. Teams start on fixed sides.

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

## Missile killstreak
 **6 kills** (on the way to the gunship) **X** launches a remote-controlled missile 110 m above the arena, in the same thermal view. Steer with the mouse, hold **left click** to boost, **X** detonates early. It explodes on contact with walls, the ground or an enemy and kills everyone close by. Supernova and Ragnarök of other players are shown to everyone (black hole, orbital lance, meteors).

## Heavy MG killstreak

After **8 kills** **B** shows a preview (green = fits), **left click** places the MG and puts you behind it. 45 damage at 15 rounds per second, no ammo limit, but it overheats after about 6 seconds of continuous fire. The shield stops bullets, your head sticks out. **F** gets you off – after that **anyone** can use it, enemies too. Kicks, hooks, shotgun blasts and explosions throw the gunner off. It disappears after 60 seconds. Kills with it don't count toward the next killstreak. Values: `turret` in `src/config.js`.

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
