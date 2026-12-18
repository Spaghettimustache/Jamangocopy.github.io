# 🌱 Push-Up Gardens Simulator

A colorful, smooth-shaded **3D simulator game** that runs in any modern browser on **PC, iPad and phones**.
Play with up to 6 people per server. Do push-ups to get stronger, drop eggs deep into the ground for luck, hatch and collect **280 pets** (Common → Godly, Cosmic, Celestial, Divine, **Eternal** ($T/s), **Omega** ($Qa/s) and **Infinity** ($Qi/s), plus Gold 🥇 and Diamond 💎 versions),
unlock **8 gardens** and climb the leaderboards.

**Play it now:** open `index.html` in a browser. It is a single, self-contained file with Three.js built in:
no install, no internet and no server needed.

---

## How to play

| | PC | Touch (phone / iPad) |
|---|---|---|
| Move (run) | `W A S D` / arrow keys | Drag on the left side of the screen (joystick) |
| Walk | Hold `Shift` while moving | Push the joystick only part of the way |
| Look around | Drag with the mouse | Drag on the right side |
| Zoom | Mouse wheel | Pinch |
| Jump | `Space` | **JUMP** button |
| Interact (push-up mat, unlock, shops) | `E` or the blue button | Blue action button |
| Buy a pad upgrade | Stand on the green button, **hold `E`** | Stand on it, **hold** the blue button |
| Drop an egg | `Q` or **DROP!** | **DROP!** |
| Do a push-up | `Space` / hold **PUSH!** | Tap or hold **PUSH!** |
| Menus | `P` pets, `X` dex, `M` gardens, `B` shop, `U` push-up styles, `L` leaderboard, `Esc` close | Side buttons |
| Chat | `T` or `/`, type, `Enter` | 💬 button |
| Emotes / trading | `G` (or `H`) emote bar: 24 free emotes, `A`/`D` or ◀ ▶ switch pages, `1`–`8` play; `Y` trade | 💃 EMOTE / 🤝 TRADE buttons |

### The game loop
1. **Spawn on your plot.** Every server has 6 players, one per plot. You spawn on your plot with your name floating
   above it, and you can see everyone else walk, jump, do push-ups and show off their pets. Rare hatches are announced to the server.
2. **Push-ups → strength.** Walk onto a garden's push-up pad and press *Do Push-ups*. Each rep earns XP and cash.
   Every level gives **+3 💪 Strength** (shown top left) and a cash reward. Strength makes your egg throws go deeper.
3. **Upgrade the pad.** Next to each pad is a glowing button with the price above it. Stand on it and **hold E**
   (or hold the action button) to open the upgrade menu. There are **50 pads per garden** (Yoga Mat → Ultimate Pad); each gives more XP and cash per rep.
   **Rebirth** (in the same menu): once a pad is high enough, pay to reset money and pads for a permanent push-up XP and cash multiplier (up to 50 rebirths).
   Push-up *styles* are free and only change the look; new ones unlock as you get stronger.
4. **DROP! → pets.** Drops are free and eggs can't be bought: **your egg levels up every 3 levels** (more luck and a fancier shell).
   Stop the power meter in the gold **PERFECT** zone; the egg digs through 5 soil layers. Each dig hides
   **no gift (25%), one gift (50%) or two gifts (25%)**: tap them for **2x luck** each. Then the **RNG reel** spins: pitch-black
   pets shuffle past, slow down and land on yours, showing its name, rarity and "1 in X" odds. Good pets are rare: a Divine is 1 in 100 trillion and an Infinity 1 in 1 quintillion.
   Luck above 1,000x grows much slower, so even huge players don't get the best pet every throw.
   Every **100,000 m** underground is a new **LEVEL** (Ruby Depths, Amber Core, Emerald Caves…): the tunnel changes colour and each level adds +1x luck.
   Good pulls (Legendary+ or Gold/Diamond) get a big show: light beam, camera orbit, fireworks and an AMAZING / INSANE / IMPOSSIBLE PULL banner,
   and everyone on the server sees a card with the pet and a beam over your head.
5. **Pets → money.** Equipped pets follow you, earn **$ every second** (even a little while offline) and add **luck**.
6. **Trade and dress up.** Trade pets with other players on your server (both press Ready). Buy clothes, hats and wings in the Shop (emotes are free): everyone sees your outfit.
7. **Save up → unlock** new gardens, potions and perks. Buy more **pet slots (up to 12)** at the PET SLOTS sign next to the plots (hold E on its button).

## What's included

- **8 gardens**, all built on **one shared layout**: the same 6 player plots (same size and spacing), paths, push-up mat,
  drop zone, pet pen, gate, lamps, flower beds and tree ring sit in exactly the same places in every garden.
  Only the theme changes: ground, trees, bushes, flowers, lamps, colors, centrepiece, landmark and soil layers:
  Sunny Meadow · Candy Cane Grove · Mushroom Hollow · Desert Oasis · Coral Lagoon · Lava Gardens · Crystal Cavern · Cosmic Garden.
- **The player avatar** (`assets/avatar.glb`, the uploaded modular avatar) for every player, driven by the game's blended
  idle, walk, run, jump and push-up animations (with IK so hands and feet stay planted), plus 24 emotes.
  **22 clothing items** to buy: 5 shirts, 4 pants, 2 shoes, 2 hairstyles, hats, shades, scarf, backpack, cape and angel wings.
- **Chat** with speech bubbles over heads, and **pet trading** between players.
- **280 pets** with unique blocky-but-smooth 3D models (rounded blocks, toy style) that move in their own way (trot, hop, squish, waddle, scurry, swim, stomp, fly),
  blink, wag their tails and have one of 5 **personalities** (Playful, Sleepy, Proud, Shy, Hyper) that decides their idle tricks.
  **14 rarities** (Common → Secret, Godly, Cosmic, Celestial, Divine, Eternal, Omega, Infinity) and Gold / Diamond variants,
  luck bonuses, income, inventory, equip/unequip, *Equip Best*, selling, a hatch animation and a **Pet Dex**.
- **50 pad upgrades per garden** (Yoga Mat → Ultimate Pad), each with its own pattern (planks, scales, stars, lava veins, circuits, gems…), bought at an in-world button, **rebirths**, plus **40 free push-up styles**, each with its own animation (knee, wide, diamond, incline, decline, clap, spiderman, archer,
  pike, hindu, superman, typewriter, one-arm, fingertip, double/triple clap, handstand, planche, cosmic one-finger).
  Pads decide XP and cash per rep; styles unlock with strength and only change the look.
- **Economy:** money counter with income per second, free drops with an egg that levels up with you, 2x XP/Luck/Money potions, perks (Speed Sneakers,
  Auto Push-ups, Pet Treats, Gift Magnet, Spring Boots), pet slots 3 → 12 (at the sign by the plots), offline earnings.
- **Leaderboards:** Strongest, Most Money, Most Pets and Most XP, with your rank and tier. There is also a 3D leaderboard board in the plaza.
- **Settings:** name, sound, music, shadows, graphics quality, camera sensitivity, invert Y, save now,
  copy/load save code (backup between devices), reset progress.
- **Automatic saving** to `localStorage` every 5 seconds and whenever the tab is hidden or closed.
- Sound effects and music are generated in code (Web Audio), so there are no audio files.
- **3D egg throw:** the player winds up and throws the egg in an arc. It lands with a crater, drills into the ground and
  the camera follows it down a 3D tunnel through each soil layer (roots, gems, fossils). The pet then bursts out of the crater.

### Owner panel (admin)
Add `?=owner` to the end of the game link, for example:

```
https://spaghettimustache.github.io/push-up-gardens/?=owner
```

`?owner`, `?role=owner` and `#owner` work too. The secret part is removed from the address bar, and a 👑 **ADMIN**
button appears in the HUD.

- **This visit only:** refresh or reopen the page and the panel is gone (everything you got stays). Open the owner link again to get it back.
- **Q** hides / shows the ADMIN and LK buttons (in owner mode Q doesn't drop; use the DROP button).
- **⚡ LK menu** (also its own link, below): *Shout* puts a giant rainbow "LK" (or your own text) on every player's screen on every server, and
  *Kick* removes a player (you can kick yourself too). Kicked players get disconnected and the game tries to close their tab;
  browsers only let a page close tabs it opened itself, so if the tab stays open they see a "You were kicked" screen instead.
  *Size* makes you or any player Tiny, Small, Normal, Big or Giant (also in the Admin panel's Give to).
  *🤖 Bots* spawns **Claude**, **pilot jr** and **luke jr** into your server (also in the Admin panel). They take free plots,
  walk around the garden you're in, do push-ups, emote, jump and chat, and answer when you say their name. Kick removes one;
  *Remove* takes them all away, and they leave when the last real player does.
- **Give to** any player on your server (or yourself): money, strength, luck for their next throws, their **next throw**
  (any rarity, Normal / Gold / Diamond), any pet (Normal / Gold / Diamond) and the **custom S chain**.
- Cheats for yourself: XP and luck multipliers, force every hatch (rarity and variant), walk speed, fly, unlock everything, free drops, complete the Dex.

**LK link:** `?=lk` (for example `https://spaghettimustache.github.io/push-up-gardens/?=lk`) gives only the ⚡ LK menu
(shout, kick, sizes), not the Admin panel. The owner link gives both. Same rules: this visit only, Q hides it.

> There are no accounts, so the owner and LK links are the passwords: anyone who has the link gets the panel. Keep it private.
> Owner players are kept off the shared leaderboard.

### Graphics and performance
- Rounded geometry everywhere, procedural textures (grass, cobbles, wood, bark, sand, snow, rock), filmic tone mapping,
  soft shadows that follow the player, a gradient sky with drifting clouds, sprite particles and dust puffs.
- Fast on iPad and phones: static scenery is batched into a few hundred instanced draw calls per frame, with
  culling by area. Small details use lower-detail geometry and skip shadows, and nothing past the fog is drawn.
- **Dynamic resolution:** when frames get slow, the game renders fewer pixels and raises it again when there is room.
- Phones start on *Medium* quality; change it any time in **Settings** (Low / Medium / High, shadows on/off).

## Project structure

```
index.html                 ← THE GAME (built, self-contained; this is what you publish)
src/
  template.html            ← page layout (HUD, menus, overlays)
  style.css                ← all styling, responsive for phone / tablet / PC
  js/data.js               ← ALL CONTENT: gardens, pets, exercises, shop, prices, config
  js/core.js               ← helpers, sound, save system, leaderboard service
  js/gfx.js                ← rounded geometry, procedural textures, materials, instanced batching
  js/world.js              ← renderer, lights, sky, plaza, shared garden LAYOUT + 8 THEMES
  js/character.js          ← player rig: blended locomotion, 40 push-up animations (IK)
  js/avatar.js             ← loads the avatar GLB, clothes, emotes, copies the rig's pose onto it
  js/pets.js               ← rigged 3D pets, movement styles, personalities, hatch roll, thumbnails
  js/drop.js               ← particles, drop meter → 3D throw → 3D dig tunnel → hatch sequence
  js/ui.js                 ← HUD + every menu
  js/admin.js              ← owner panel (?=owner link)
  js/net.js                ← multiplayer client (other players, plots, name tags)
  js/social.js             ← chat, trading, owner kick / LK shout
  js/main.js               ← game state, input, camera, economy, main loop
vendor/three.min.js        ← Three.js r158 (MIT, see vendor/three.LICENSE)
vendor/gltf-addons.min.js  ← GLTFLoader + SkeletonUtils (three.js, MIT) and the meshoptimizer decoder (MIT)
assets/avatar.glb          ← the avatar + all clothing items (compressed; embedded into index.html by the build)
tools/build.mjs            ← bundles everything into index.html
tools/server.mjs           ← multiplayer + online leaderboard server (no dependencies)
render.yaml, Dockerfile    ← one-click deploy files for the leaderboard server
.github/workflows/pages.yml  ← auto-publish to GitHub Pages
```

### Changing or adding content
Edit `src/js/data.js`, then rebuild:
```bash
node tools/build.mjs
```
(Node.js 18+ is needed only to rebuild. Playing the game never needs Node.)

- **New pet:** add a line to `PETS` (`g` garden, `r` rarity 0–13, `t` body type, colors, features).
- **New push-up style:** add a line to `EXERCISES` and, for a new animation, a `case` in `Character.posePushup`.
- **New garden:** add an entry to `GARDENS` (and a matching theme in `THEMES` in `world.js`). It automatically uses the shared `LAYOUT`.
- **Move something in every garden at once:** edit `LAYOUT` at the top of `world.js`.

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

## Multiplayer server (and online leaderboard)
`tools/server.mjs` is the game server: plain Node.js, no packages. It runs the multiplayer servers (6 players each,
one per plot) and the online leaderboard. The game connects to `CONFIG.SERVER_URL` in `src/js/data.js`
(`https://pushup-gardens-spaghetti.onrender.com`). If it can't reach the server it keeps working offline
(chip under the strength badge says *Offline*) and keeps retrying.

**Host it on Render (free), one click:**
[Deploy to Render](https://render.com/deploy?repo=https://github.com/Spaghettimustache/Jamangocopy.github.io)
→ sign in → **Apply**. `render.yaml` sets everything up. Then open `https://pushup-gardens-spaghetti.onrender.com/health`:
it should show `{"ok":true,...}`. If Render gives the service a different address, put it in `CONFIG.SERVER_URL`,
run `node tools/build.mjs` and publish the new `index.html`.
Free instances sleep after 15 minutes with nobody playing, and the first player then waits about a minute.
Their disk is wiped on redeploy, so leaderboard scores can reset (use a paid instance with a disk to keep them).

Other hosts: the `Dockerfile` runs the server on Fly.io, Railway or any Docker host (mount a volume at `/data`).
On your own machine: `node tools/server.mjs` (port 8787), then open the game with `?server=http://localhost:8787`.

API: WebSocket at `/ws` (see the top of `tools/server.mjs`), `POST /scores`, `GET /scores?cat=level|money|pets|xp`,
`GET /servers`, `GET /health`. Owner-mode players are kept off the shared leaderboard.
Everything is sent from browsers, so anyone could send fake numbers: treat the board as for fun.

## Credits
Game code: written for this project. 3D engine: [three.js](https://threejs.org) r158 (MIT License).
The player avatar and clothes come from the uploaded `Avatar.glb` / `Cosmetics.zip` pack (compressed with glTF-Transform).
Everything else (pets, gardens, sounds, music) is generated in code.
