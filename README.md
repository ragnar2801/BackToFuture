# Operation: Medieval Ages

A 2.5D hand-illustrated cartoon battlefield action shooter where a modern soldier scavenges air-dropped firearms, earns Armory Credits across runs, and calls in Special Weapons like a drivable Battle Tank to help a medieval Blue Army hold off endless escalating waves of Red medieval enemies.

**Play Live:** https://ragnar2801.github.io/BackToFuture/

## Features

- **Modern Firepower vs. Medieval Armies**: Fight alongside allied Blue footmen, archers, spearmen, and knights against waves of Red swordsmen, longbow archers, pikemen, heavy plate knights, veteran elites, warhorse cavalry, siege battering rams, and the Iron Warlord.
- **Pistol + 2 Heavy Weapon Slots & Un-Gated Random Drops**:
  - **M1911 Pistol** (`Slot 1`) — Reliable sidearm with unlimited ammo
  - **2 Heavy Weapon Slots** (`Slots 2 & 3`) — Scavenge un-gated, rarity-weighted parachute crates from Wave 1 (**Trench Shotgun**, **Assault Rifle**, **Rotary Minigun**, **RPG Launcher**), each with a strict per-slot `maxAmmo` cap and `[F]` ground crate swapping
  - **Frag Grenades** (`Right-Click` or `G`) — Arced bouncing frag grenades
  - **Smart Battlefield Supply Director** — Frontline-aware weapon drops, mercy medkits & munitions crates, elite veteran loot, and guaranteed Boss jackpots
- **Post-Game Tactical Armory & 5 Call-In Slots**:
  - Convert run score into persistent **Armory Credits (`CR`)** after each battle
  - Purchase single-run **Firearms** and **Special Weapons** (starting with the **M4 Battle Tank** under `Armored Vehicles`, featuring finite `75mm` HE shells, finite coaxial MG belt, landing shockwave crush, and roadkill treads)
  - Pack up to **5 Call-In Slots** (`Keys 4–8` / tap to deploy) before deploying — un-deployed items stay safely in your Armory stockpile!
- **Endless Escalating Sectors & Scoring**: Every kill earns points amplified by combo streaks, multi-kill callouts, tank crushes, and frontline push bonuses. High scores and Armory stock persist locally.
- **Desktop & Mobile Ready (2 Touch Aim Modes in Settings)**: Crisp `1:1` mouse aim on desktop, plus switchable mobile touch modes (**Touch to Shoot** and **Twin-Stick**) with Aim Weight & Magnetism tuning.
- **Zero-Dependency Procedural Audio & Canvas Art**: Crisp 2.5D cartoon vector rendering, tactical aim reticle, drop beacons, and synthesized Web Audio API sound effects.

## Controls

| Action | Desktop | Mobile (Portrait & Landscape) |
| --- | --- | --- |
| Move & Kite / Drive Tank | `WASD` or `Arrow Keys` | Left Virtual Joystick (kite backward while firing freely) |
| Shoot / Tank Cannon | `Mouse` (`1:1` Aim) + `Left-Click` | **Touch to Shoot**: Touch & hold directly on battlefield<br>**Twin-Stick**: Hold `FIRE` for Auto-Lock, or **Drag** to aim 360° |
| Frag Grenade / Tank Coax MG | Hold/Release `Right-Click` or `G` (`Space` in Tank) | Tap `FRAG` for Smart Lob, or **Drag** to place Blast Ring (`MG` in Tank) |
| Switch Weapon Slots | `1`–`3`, `Q`, or `Mouse Wheel` | `SWAP` button or tap weapon slot (`1–3`) on bottom bar |
| Swap Ground Weapon Crate | `F` (when `2/2` Heavy Slots full) | Contextual `TAKE` button |
| Deploy Tactical Call-Ins | `4`–`8` (5 Call-In Slots) | Tap Call-In slot badge (`4–8`) on HUD |
| Enter / Exit Tank | `E` | `TANK` / `EXIT` button |
| Combat Dodge Roll | `Shift` or `Space` | `ROLL` button |
| Pause / Settings / Mute | `P` or `Esc` / `M` | `PAUSE` / `SFX` |

## Development

```bash
npm install
npm run dev
```

Build standard production bundle or single-file standalone HTML:

```bash
npm run build
npm run build:single
```
