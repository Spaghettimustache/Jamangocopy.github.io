# 🌱 Push-Up Gardens Simulator

A colorful, low-poly **3D simulator game** that runs in any modern browser on **PC, iPad and phones**.
Do push-ups to level up, drop eggs deep into the ground for luck, hatch and collect **50 pets**,
unlock **8 gardens** and climb the leaderboards.

**Play it now:** open `index.html` in a browser. It is a single, self-contained file with Three.js built in:
no install, no internet and no server needed.

---

## How to play

| | PC | Touch (phone / iPad) |
|---|---|---|
| Move | `W A S D` / arrow keys | Drag on the left side of the screen (joystick) |
| Look around | Drag with the mouse | Drag on the right side |
| Zoom | Mouse wheel | Pinch |
| Jump | `Space` | **JUMP** button |
| Interact (push-up mat, harvest, unlock, shops) | `E` or the blue button | Blue action button |
| Drop an egg | `Q` or **DROP!** | **DROP!** |
| Do a push-up | `Space` / hold **PUSH!** | Tap or hold **PUSH!** |
| Menus | `P` pets, `X` dex, `G` gardens, `B` shop, `U` upgrades, `L` leaderboard, `Esc` close | Side buttons |

### The game loop
1. **Push-ups → XP and levels.** Walk onto a garden's push-up mat and press *Do Push-ups*. Each rep earns XP and cash.
   Later gardens have stronger stations (up to **12x XP**). Every level gives **+2 Power** and a cash reward.
2. **DROP! → pets.** Stop the power meter in the gold **PERFECT** zone. Your egg digs through 5 soil layers:
   the deeper it goes, the more luck it gets. Tap the 🎁 gifts while it falls for **2x luck** each.
   Then it hatches with a rarity reveal (Common → Secret).
3. **Pets → money.** Equipped pets follow you, earn **$ every second** (even a little while offline) and add **luck**.
   Your pets from each garden also live in that garden's pet pen.
4. **Save up → unlock.** Spend money on new gardens, push-up styles, eggs, potions, perks and pet slots.
5. **Crops.** Every garden has 4 crop plots. Harvest them when they're ripe for extra money.

## What's included

- **8 gardens**, each with its own theme, colors, decorations, centrepiece, crop, soil layers, pets, prices and XP station:
  Sunny Meadow · Candy Cane Grove · Mushroom Hollow · Desert Oasis · Coral Lagoon · Lava Gardens · Crystal Cavern · Cosmic Garden.
- **50 pets** with unique names and 3D models, **7 rarities** (Common, Uncommon, Rare, Epic, Legendary, Mythical, Secret),
  luck bonuses, income, inventory, equip/unequip, *Equip Best*, selling, a hatch animation and a **Pet Dex**.
- **20 push-up upgrades**, each with its own animation (knee, wide, diamond, incline, decline, clap, spiderman, archer,
  pike, hindu, superman, typewriter, one-arm, fingertip, double/triple clap, handstand, planche, cosmic one-finger).
  Each one has a level requirement and a price, and increases XP and cash per rep.
- **Economy:** money counter with income per second, eggs, golden eggs, 2x XP/Luck/Money potions, perks (Speed Sneakers,
  Auto Push-ups, Sprinkler Kit, Gift Magnet, Spring Boots), pet slots 3 → 8, offline earnings.
- **Leaderboards:** Highest Level, Most Money, Most Pets and Most XP, with your rank and tier. There is also a 3D leaderboard board in the plaza.
- **Settings:** name, sound, music, shadows, graphics quality, camera sensitivity, invert Y, save now,
  copy/load save code (backup between devices), reset progress.
- **Automatic saving** to `localStorage` every 5 seconds and whenever the tab is hidden or closed.
- Sound effects and music are generated in code (Web Audio), so there are no audio files.

## Project structure

```
index.html                 ← THE GAME (built, self-contained; this is what you publish)
src/
  template.html            ← page layout (HUD, menus, overlays)
  style.css                ← all styling, responsive for phone / tablet / PC
  js/data.js               ← ALL CONTENT: gardens, pets, exercises, shop, prices, config
  js/core.js               ← helpers, sound, save system, leaderboard service
  js/world.js              ← renderer, lights, sky, plaza, the 8 gardens
  js/character.js          ← player rig, walk/jump, 20 push-up animations (IK)
  js/pets.js               ← procedural 3D pets, hatch roll, menu thumbnails
  js/drop.js               ← particles, drop meter → dig → hatch sequence
  js/ui.js                 ← HUD + every menu
  js/main.js               ← game state, input, camera, economy, main loop
vendor/three.min.js        ← Three.js r158 (MIT, see vendor/three.LICENSE)
tools/build.mjs            ← bundles everything into index.html
tools/leaderboard-server.mjs ← optional online leaderboard server (no dependencies)
.github/workflows/pages.yml  ← auto-publish to GitHub Pages
```

### Changing or adding content
Edit `src/js/data.js`, then rebuild:
```bash
node tools/build.mjs
```
(Node.js 18+ is needed only to rebuild. Playing the game never needs Node.)

- **New pet:** add a line to `PETS` (`g` garden, `r` rarity 0–6, `t` body type, colors, features).
- **New push-up style:** add a line to `EXERCISES` and, for a new animation, a `case` in `Character.posePushup`.
- **New garden:** add an entry to `GARDENS` and a theme branch in `World.buildTheme`.

## Publishing

### A) GitHub Pages (recommended, free, works on phones and iPads)
1. Create a new repository on GitHub and upload **all files of this folder** (or `git push` them).
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push to `main`. The included workflow builds and publishes the game automatically.
   Your game will be at `https://<your-username>.github.io/<repo-name>/`.

The workflow is optional. Because `index.html` is already built, you can also pick **Source: Deploy from a branch → main / root**.

### B) Jamango
Jamango worlds are made with Jamango's own in-browser block editor. We could not find any documented
way to import an outside HTML/JavaScript game into Jamango. So publish the game on GitHub Pages (A)
or itch.io (C), and share that link on your Jamango profile, your worlds or the Jamango Discord.
If Jamango adds HTML or zip uploads (or already offers them to your account), upload
`push-up-gardens-simulator.zip` or just `index.html`: the file has no external dependencies.

### C) itch.io / other hosts
Upload `push-up-gardens-simulator.zip` as an **HTML** project and tick *"This file will be played in the browser"*.
Any static web host (Netlify, Vercel, Cloudflare Pages, your own server) works: just serve `index.html`.

### Add to an iPhone or iPad home screen
Open the published link in Safari → Share → **Add to Home Screen**. It then launches full screen.

## Online leaderboard (optional)
The game ships with a working **local** leaderboard with rival players. To go online:
1. Run the example server somewhere that can host Node.js: `node tools/leaderboard-server.mjs` (port 8787, or `PORT=...`).
2. In `src/js/data.js` set `LEADERBOARD_API_URL: 'https://your-server.example.com'`, then rebuild.

API: `POST /scores` with `{id,name,level,money,pets,xp}` and `GET /scores?cat=level|money|pets|xp`.
If the server can't be reached, the game falls back to the local board.
Scores are sent from the browser, so anyone could send fake numbers. Before running a public, competitive board, add accounts or server-side validation.

## Credits
Game code: written for this project. 3D engine: [three.js](https://threejs.org) r158 (MIT License).
All 3D models, sounds and music are generated in code, so there are no third-party art or audio assets.
