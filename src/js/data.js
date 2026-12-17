/* =========================================================================
   DATA — all game content lives here so it is easy to extend.
   Add a garden, pet or exercise by appending to the arrays below.
   ========================================================================= */
'use strict';

const CONFIG = {
  SAVE_KEY: 'gardenPushupSim_save_v1',
  // Leave empty to use the built-in local leaderboard.
  // Set to your backend base URL (see README "Online leaderboard") to go online.
  LEADERBOARD_API_URL: '',
  // Multiplayer game server (tools/server.mjs). The same server also hosts the online leaderboard.
  // Override for testing with ?server=http://localhost:8787 at the end of the game link.
  SERVER_URL: 'https://pushup-gardens-spaghetti.onrender.com',
  MAX_PLAYERS: 6,               // one player per plot
  AUTOSAVE_SECONDS: 5,
  OFFLINE_EARN_RATE: 0.25,      // share of $/s earned while the game is closed
  OFFLINE_MAX_HOURS: 2,
  START_SLOTS: 3,
  MAX_INVENTORY: 120,
  WORLD_RADIUS: 128,
  GARDEN_RING: 74,              // distance of garden centres from the plaza
  GARDEN_RADIUS: 26,
};

/* ---------------- Rarities ---------------- */
const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#c9ced6', luck: 0.05, money: 1 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#5fe06a', luck: 0.10, money: 2 },
  { id: 'rare',      name: 'Rare',      color: '#3d9bff', luck: 0.20, money: 5 },
  { id: 'epic',      name: 'Epic',      color: '#b15cff', luck: 0.40, money: 12 },
  { id: 'legendary', name: 'Legendary', color: '#ffb92e', luck: 1.00, money: 40 },
  { id: 'mythical',  name: 'Mythical',  color: '#ff3d6e', luck: 2.50, money: 150 },
  { id: 'secret',    name: 'Secret',    color: 'rainbow', luck: 10.0, money: 1000 },
  { id: 'godly',     name: 'Godly',     color: '#ff2d55', luck: 15,   money: 4000 },
  { id: 'cosmic',    name: 'Cosmic',    color: '#8a5cff', luck: 22,   money: 15000 },
  { id: 'celestial', name: 'Celestial', color: '#7ff6ff', luck: 30,   money: 60000 },
];
// Base "1 in N" chance per rarity (before luck). Common is the fallback.
// Throws give a LOT of luck (hundreds of x), so the odds are big too.
const RARITY_ODDS = [1, 60, 450, 4000, 40000, 500000, 25000000, 250000000, 2500000000, 25000000000];

/* Pet variants: any hatch can come out Gold or Diamond (luck helps a little). */
const VARIANTS = [
  { n: '',        icon: '',   mult: 1,  chance: 0 },
  { n: 'Gold',    icon: '🥇', mult: 3,  chance: 1 / 25 },
  { n: 'Diamond', icon: '💎', mult: 10, chance: 1 / 250 },
];
function rollVariant(luck) {
  const k = 1 + Math.log10(Math.max(1, luck)) / 2;
  const r = Math.random();
  if (r < Math.min(0.05, VARIANTS[2].chance * k)) return 2;
  if (r < Math.min(0.3, VARIANTS[1].chance * k)) return 1;
  return 0;
}
// stats of an owned pet {p: id, v: variant}
const petIncome = inst => PETS[inst.p].income * VARIANTS[inst.v || 0].mult;
const petLuck = inst => PETS[inst.p].luck * VARIANTS[inst.v || 0].mult;
const petSell = inst => PETS[inst.p].sell * VARIANTS[inst.v || 0].mult;
// pet luck bonus as text: small ones in %, big ones as "+6.2Kx"
const luckText = l => l < 10 ? '+' + Math.round(l * 100) + '%' : '+' + U.num(Math.round(l)) + 'x';
const petName = inst => (inst.v ? VARIANTS[inst.v].n + ' ' : '') + PETS[inst.p].n;

/* ---------------- Gardens ----------------
   mult      : scales pet income, harvest value, egg price
   xpMult    : push-up station XP multiplier
   theme     : selects decorations in world.js                       */
const GARDENS = [
  { name: 'Sunny Meadow',     price: 0,         mult: 1,     xpMult: 1,   theme: 'meadow',
    ground: 0x7ed957, path: 0xe9d29a, fence: 0xb9824a, accent: 0xffd23f, sky: 0x9fd8ff,
    crop: 0xff5a5a, cropName: 'Strawberries',
    layers: [['Garden Soil', '#8a5a2b'], ['Clay', '#b06b3c'], ['Pebbles', '#8d8a80'], ['Stone', '#6c6c72'], ['Bedrock', '#3a3a44']] },
  { name: 'Candy Cane Grove', price: 400,       mult: 4,     xpMult: 1.5, theme: 'candy',
    ground: 0xf4f9ff, path: 0x9fd6ff, fence: 0xa86d3f, accent: 0xff4d6d, sky: 0xbfe6ff,
    crop: 0xff7bb0, cropName: 'Sugar Beets',
    layers: [['Snowpack', '#dfeefa'], ['Frozen Soil', '#7b8fa8'], ['Ice', '#8fd3ff'], ['Candy Rock', '#ff8fb1'], ['Peppermint Core', '#e8344f']] },
  { name: 'Mushroom Hollow',  price: 5000,      mult: 15,    xpMult: 2,   theme: 'mushroom',
    ground: 0x6fbf73, path: 0xc9a27a, fence: 0x6b4a2f, accent: 0xff5d8f, sky: 0xc8b6ff,
    crop: 0xff6f3c, cropName: 'Glow Pumpkins',
    layers: [['Mossy Soil', '#4f7a3a'], ['Spore Loam', '#6c4f8a'], ['Root Tangle', '#5a3b22'], ['Mycelium', '#d8d0f0'], ['Fungal Core', '#ff6fb5']] },
  { name: 'Desert Oasis',     price: 50000,     mult: 60,    xpMult: 3,   theme: 'desert',
    ground: 0xf2d38b, path: 0xd8a85b, fence: 0x9c6b3a, accent: 0x2fc6c9, sky: 0xffe2a8,
    crop: 0x7ed957, cropName: 'Cactus Fruit',
    layers: [['Sand', '#f0cf86'], ['Sandstone', '#d9a35d'], ['Red Rock', '#b85c38'], ['Fossil Bed', '#e8e0c8'], ['Sun Core', '#ffcf3f']] },
  { name: 'Coral Lagoon',     price: 500000,    mult: 250,   xpMult: 4,   theme: 'coral',
    ground: 0x7de3d0, path: 0xfff0c2, fence: 0xd9c08f, accent: 0xff7f6e, sky: 0x7fd6ff,
    crop: 0x6fe0ff, cropName: 'Sea Grapes',
    layers: [['Wet Sand', '#e8d39a'], ['Shell Bed', '#f5e6d3'], ['Reef Rock', '#ff8f7a'], ['Abyss Clay', '#2d5f8a'], ['Pearl Core', '#f2f7ff']] },
  { name: 'Lava Gardens',     price: 5000000,   mult: 1000,  xpMult: 6,   theme: 'lava',
    ground: 0x4a3b3b, path: 0x2b2222, fence: 0x1d1717, accent: 0xff6a00, sky: 0xff9b6b,
    crop: 0xffb000, cropName: 'Fire Peppers',
    layers: [['Ash', '#5b5050'], ['Basalt', '#2e2626'], ['Magma Crust', '#8a2b0f'], ['Molten Rock', '#ff5a1f'], ['Inferno Core', '#ffd23f']] },
  { name: 'Crystal Cavern',   price: 50000000,  mult: 4000,  xpMult: 8,   theme: 'crystal',
    ground: 0x3c4a7a, path: 0x9aa8d8, fence: 0x2a3358, accent: 0x7ff6ff, sky: 0x8f9fff,
    crop: 0xd77bff, cropName: 'Gem Berries',
    layers: [['Crystal Dust', '#6c7bb8'], ['Quartz', '#e9ecff'], ['Amethyst', '#9b5cff'], ['Sapphire', '#2f6bff'], ['Diamond Core', '#bffcff']] },
  { name: 'Cosmic Garden',    price: 500000000, mult: 16000, xpMult: 12,  theme: 'cosmic',
    ground: 0x2a1f4a, path: 0x6a5acd, fence: 0x15102a, accent: 0xff7af6, sky: 0x2b1b5a,
    crop: 0xfff17a, cropName: 'Star Fruit',
    layers: [['Moon Dust', '#9a92c0'], ['Meteorite', '#4a3f6a'], ['Nebula Clay', '#b14dff'], ['Dark Matter', '#140c2a'], ['Singularity', '#ffffff']] },
];
// Price of one DROP (dig) in each garden. Starter garden is free.
// Drops are free: you can't buy eggs. Your egg levels up as you level up (see eggLevel()).

/* ---------------- Pets (50) ----------------
   t: body type  quad | hopper | blob | bird | bug | fish | golem | fruit
   c: main colour  a: accent colour   f: features   s: size          */
const PETS = [
  // Sunny Meadow
  { g: 0, r: 0, n: 'Sprout Bunny',      t: 'hopper', c: 0xf5f1e8, a: 0x7ed957, f: ['ears_long', 'leaf'] },
  { g: 0, r: 1, n: 'Puddle Frog',       t: 'hopper', c: 0x6fbf3a, a: 0xffd23f, f: ['eyes_top'] },
  { g: 0, r: 2, n: 'Buzzy Bee',         t: 'bug',    c: 0xffd23f, a: 0x2b2b2b, f: ['stripes', 'wings', 'antennae'] },
  { g: 0, r: 3, n: 'Clover Fox',        t: 'quad',   c: 0xff8a3d, a: 0x7ed957, f: ['ears_cat', 'tail_fluffy', 'leaf'] },
  { g: 0, r: 4, n: 'Sunflower Lion',    t: 'quad',   c: 0xffc04d, a: 0xff8c00, f: ['mane', 'tail'] },
  { g: 0, r: 5, n: 'Meadow Dragon',     t: 'quad',   c: 0x4fd18b, a: 0xffe14d, f: ['wings', 'horns', 'tail', 'spikes'] },
  // Candy Cane Grove
  { g: 1, r: 0, n: 'Snow Pup',          t: 'quad',   c: 0xffffff, a: 0x9fd6ff, f: ['ears_round', 'tail'] },
  { g: 1, r: 1, n: 'Peppermint Penguin',t: 'bird',   c: 0x2b2f3a, a: 0xff4d6d, f: ['belly', 'beak'] },
  { g: 1, r: 2, n: 'Gingerbread Cat',   t: 'quad',   c: 0xc6803f, a: 0xffffff, f: ['ears_cat', 'tail', 'stripes'] },
  { g: 1, r: 3, n: 'Frost Owl',         t: 'bird',   c: 0xdff3ff, a: 0x5fb8ff, f: ['ears_cat', 'wings', 'beak'] },
  { g: 1, r: 4, n: 'Candy Reindeer',    t: 'quad',   c: 0xa8673a, a: 0xff3b3b, f: ['antlers', 'nose_red', 'tail'] },
  { g: 1, r: 5, n: 'Aurora Yeti',       t: 'golem',  c: 0xf2fbff, a: 0x7affd6, f: ['horns', 'aurora'] },
  // Mushroom Hollow
  { g: 2, r: 0, n: 'Spore Mouse',       t: 'quad',   c: 0xb9a7a0, a: 0xff5d8f, f: ['ears_round', 'tail_thin'] },
  { g: 2, r: 1, n: 'Toadstool Toad',    t: 'hopper', c: 0x8fbf5a, a: 0xff3d3d, f: ['cap', 'eyes_top'] },
  { g: 2, r: 2, n: 'Glowcap Snail',     t: 'blob',   c: 0xa6e07a, a: 0x6fffe9, f: ['shell', 'antennae'] },
  { g: 2, r: 3, n: 'Fungus Bat',        t: 'bird',   c: 0x6a4a8a, a: 0xff8fd8, f: ['ears_cat', 'wings_bat', 'cap'] },
  { g: 2, r: 4, n: 'Truffle Boar',      t: 'quad',   c: 0x6b4a33, a: 0xffe8b0, f: ['tusks', 'ears_cat', 'tail_thin'] },
  { g: 2, r: 5, n: 'Mycelium Wyrm',     t: 'quad',   c: 0xe0d6ff, a: 0xff6fb5, f: ['wings', 'cap', 'tail', 'spikes'] },
  // Desert Oasis
  { g: 3, r: 0, n: 'Sand Lizard',       t: 'quad',   c: 0xe0b060, a: 0x9c6b3a, f: ['tail', 'low'] },
  { g: 3, r: 1, n: 'Cactus Hedgehog',   t: 'blob',   c: 0x5fae4a, a: 0xffe9a8, f: ['spikes', 'ears_round'] },
  { g: 3, r: 2, n: 'Dune Camel',        t: 'quad',   c: 0xd9a35d, a: 0x8a5a2b, f: ['hump', 'ears_round', 'tall'] },
  { g: 3, r: 3, n: 'Scarab Beetle',     t: 'bug',    c: 0x1fa3a3, a: 0xffd23f, f: ['horn', 'shell_bug'] },
  { g: 3, r: 4, n: 'Mirage Sphinx',     t: 'quad',   c: 0xf0c060, a: 0x2f6bff, f: ['headdress', 'wings', 'tail'] },
  { g: 3, r: 5, n: 'Sunstone Phoenix',  t: 'bird',   c: 0xff7a1a, a: 0xffe14d, f: ['wings', 'crest', 'tail_long', 'beak'] },
  // Coral Lagoon
  { g: 4, r: 0, n: 'Bubble Fish',       t: 'fish',   c: 0xffa04d, a: 0xffffff, f: ['fins'] },
  { g: 4, r: 1, n: 'Shell Crab',        t: 'bug',    c: 0xff5a4a, a: 0xffe0d0, f: ['claws', 'eyes_top'] },
  { g: 4, r: 2, n: 'Coral Seahorse',    t: 'fish',   c: 0xff8fb1, a: 0xffd23f, f: ['crest', 'tall'] },
  { g: 4, r: 3, n: 'Pearl Turtle',      t: 'quad',   c: 0x5fcf8f, a: 0xf2f7ff, f: ['shell_turtle', 'low'] },
  { g: 4, r: 4, n: 'Tide Octopus',      t: 'blob',   c: 0xb35cff, a: 0xffb0f0, f: ['tentacles'] },
  { g: 4, r: 5, n: 'Leviathan Pup',     t: 'fish',   c: 0x2f6bff, a: 0x7ff6ff, f: ['fins', 'horns', 'spikes'] },
  // Lava Gardens
  { g: 5, r: 0, n: 'Ember Rat',         t: 'quad',   c: 0x5b4a4a, a: 0xff6a00, f: ['ears_round', 'tail_thin'] },
  { g: 5, r: 1, n: 'Magma Slime',       t: 'blob',   c: 0xff5a1f, a: 0xffd23f, f: ['drip'] },
  { g: 5, r: 2, n: 'Cinder Hound',      t: 'quad',   c: 0x2e2626, a: 0xff7a1a, f: ['ears_cat', 'tail', 'spikes'] },
  { g: 5, r: 3, n: 'Obsidian Golem',    t: 'golem',  c: 0x1d1717, a: 0xff6a00, f: ['cracks'] },
  { g: 5, r: 4, n: 'Inferno Drake',     t: 'quad',   c: 0xc0281a, a: 0xffb000, f: ['wings', 'horns', 'tail', 'spikes'] },
  { g: 5, r: 5, n: 'Volcano Titan',     t: 'golem',  c: 0x3a2a2a, a: 0xff3d00, f: ['horns', 'crown_fire', 'cracks'] },
  // Crystal Cavern
  { g: 6, r: 0, n: 'Quartz Beetle',     t: 'bug',    c: 0xe9ecff, a: 0x9aa8d8, f: ['shell_bug', 'antennae'] },
  { g: 6, r: 1, n: 'Geode Mole',        t: 'quad',   c: 0x6c5a8a, a: 0xd77bff, f: ['low', 'nose_red'] },
  { g: 6, r: 2, n: 'Prism Fox',         t: 'quad',   c: 0x9fe8ff, a: 0xff9ff3, f: ['ears_cat', 'tail_fluffy', 'crystals'] },
  { g: 6, r: 3, n: 'Amethyst Owl',      t: 'bird',   c: 0x9b5cff, a: 0xe0c8ff, f: ['ears_cat', 'wings', 'beak', 'crystals'] },
  { g: 6, r: 4, n: 'Diamond Wolf',      t: 'quad',   c: 0xdffcff, a: 0x5fb8ff, f: ['ears_cat', 'tail_fluffy', 'crystals', 'mane'] },
  { g: 6, r: 5, n: 'Crystal Unicorn',   t: 'quad',   c: 0xffffff, a: 0xff7af6, f: ['horn', 'mane', 'tail', 'wings', 'tall'] },
  { g: 6, r: 6, n: 'Shardling Monarch', t: 'bug',    c: 0x7ff6ff, a: 0xffffff, f: ['wings', 'crown', 'crystals', 'antennae'] },
  // Cosmic Garden
  { g: 7, r: 0, n: 'Star Puff',         t: 'blob',   c: 0xfff17a, a: 0xff7af6, f: ['star'] },
  { g: 7, r: 1, n: 'Comet Kitty',       t: 'quad',   c: 0x7a6cff, a: 0x7ff6ff, f: ['ears_cat', 'tail_long'] },
  { g: 7, r: 2, n: 'Nebula Jelly',      t: 'blob',   c: 0xff7af6, a: 0x7ff6ff, f: ['tentacles', 'float'] },
  { g: 7, r: 3, n: 'Moon Bunny',        t: 'hopper', c: 0xe8e6ff, a: 0xfff17a, f: ['ears_long', 'halo'] },
  { g: 7, r: 4, n: 'Galaxy Whale',      t: 'fish',   c: 0x2b1b5a, a: 0x7ff6ff, f: ['fins', 'stars', 'big'] },
  { g: 7, r: 5, n: 'Cosmic Dragon',     t: 'quad',   c: 0x140c2a, a: 0xff7af6, f: ['wings', 'horns', 'tail', 'spikes', 'stars'] },
  { g: 7, r: 6, n: 'Rainbow Mango',     t: 'fruit',  c: 0xffb000, a: 0x5fe06a, f: ['leaf', 'halo'] },

  /* ---- 50 more pets, including the new Godly, Cosmic and Celestial rarities ---- */
  { g: 0, r: 0, n: 'Dandelion Chick',   t: 'bird',   c: 0xfff17a, a: 0xffffff, f: ['beak'] },
  { g: 0, r: 1, n: 'Ladybug Pal',       t: 'bug',    c: 0xff3b3b, a: 0x1b1b24, f: ['shell_bug', 'antennae'] },
  { g: 0, r: 2, n: 'Mossy Turtle',      t: 'quad',   c: 0x7ed957, a: 0x8a5a2b, f: ['shell_turtle', 'low'] },
  { g: 0, r: 3, n: 'Honey Bear',        t: 'quad',   c: 0xd99a3d, a: 0xffd23f, f: ['ears_round', 'tail'] },
  { g: 0, r: 4, n: 'Rainbow Butterfly', t: 'bug',    c: 0xff8fd8, a: 0x7ff6ff, f: ['wings', 'antennae', 'stars'] },
  { g: 0, r: 7, n: 'Golden Stag',       t: 'quad',   c: 0xffd23f, a: 0xffffff, f: ['antlers', 'halo', 'mane', 'tall'] },
  { g: 1, r: 0, n: 'Gumdrop Slime',     t: 'blob',   c: 0xff7bb0, a: 0xffffff, f: [] },
  { g: 1, r: 1, n: 'Cocoa Bunny',       t: 'hopper', c: 0x7a4b2a, a: 0xfff6e6, f: ['ears_long'] },
  { g: 1, r: 2, n: 'Lollipop Bird',     t: 'bird',   c: 0xff4d6d, a: 0xffffff, f: ['crest', 'beak'] },
  { g: 1, r: 3, n: 'Ice Fox',           t: 'quad',   c: 0xcff3ff, a: 0x5fb8ff, f: ['ears_cat', 'tail_fluffy', 'crystals'] },
  { g: 1, r: 4, n: 'Snowflake Owl',     t: 'bird',   c: 0xffffff, a: 0x9fd6ff, f: ['ears_cat', 'wings', 'beak', 'crystals'] },
  { g: 1, r: 7, n: 'Frost Titan',       t: 'golem',  c: 0xbfe9ff, a: 0xffffff, f: ['crown', 'aurora', 'crystals'] },
  { g: 2, r: 0, n: 'Puffball Pig',      t: 'quad',   c: 0xffb3c6, a: 0xff5d8f, f: ['ears_round', 'tail_thin', 'low'] },
  { g: 2, r: 1, n: 'Snail Sprout',      t: 'blob',   c: 0xc8e07a, a: 0x8a5a2b, f: ['shell', 'antennae'] },
  { g: 2, r: 2, n: 'Mushroom Moth',     t: 'bug',    c: 0xc8b6ff, a: 0xff8fd8, f: ['wings', 'antennae'] },
  { g: 2, r: 3, n: 'Spore Fox',         t: 'quad',   c: 0xff6f3c, a: 0xffffff, f: ['ears_cat', 'cap', 'tail_fluffy'] },
  { g: 2, r: 4, n: 'Lantern Frog',      t: 'hopper', c: 0x6fffe9, a: 0xfff17a, f: ['eyes_top', 'star'] },
  { g: 2, r: 7, n: 'Elder Shroom',      t: 'golem',  c: 0xe0d6ff, a: 0xff6fb5, f: ['cap', 'crown', 'aurora'] },
  { g: 3, r: 0, n: 'Dune Beetle',       t: 'bug',    c: 0xc6803f, a: 0x2b2b2b, f: ['shell_bug'] },
  { g: 3, r: 1, n: 'Fennec Fox',        t: 'quad',   c: 0xf0cf86, a: 0xffffff, f: ['ears_long', 'tail_fluffy'] },
  { g: 3, r: 2, n: 'Desert Tortoise',   t: 'quad',   c: 0xb88a4a, a: 0xd9a35d, f: ['shell_turtle', 'low'] },
  { g: 3, r: 3, n: 'Sun Scorpion',      t: 'bug',    c: 0xffb000, a: 0xff5a1f, f: ['claws', 'tail_long'] },
  { g: 3, r: 4, n: 'Pharaoh Cat',       t: 'quad',   c: 0x2b2b2b, a: 0xffd23f, f: ['ears_cat', 'headdress', 'tail'] },
  { g: 3, r: 8, n: 'Solar Sphinx',      t: 'quad',   c: 0xfff06a, a: 0xff7af6, f: ['headdress', 'wings', 'halo', 'stars'] },
  { g: 4, r: 0, n: 'Clownfish',         t: 'fish',   c: 0xff8a3d, a: 0xffffff, f: ['fins', 'stripes'] },
  { g: 4, r: 1, n: 'Starfish Pal',      t: 'blob',   c: 0xff7f6e, a: 0xfff17a, f: ['star'] },
  { g: 4, r: 2, n: 'Puffer Fish',       t: 'fish',   c: 0xfff17a, a: 0xff8a3d, f: ['spikes', 'big'] },
  { g: 4, r: 3, n: 'Narwhal Pup',       t: 'fish',   c: 0x9fd6ff, a: 0xffffff, f: ['horn', 'fins'] },
  { g: 4, r: 4, n: 'Coral Dragon',      t: 'quad',   c: 0xff7f6e, a: 0x7ff6ff, f: ['wings', 'crest', 'tail'] },
  { g: 4, r: 8, n: 'Abyssal Kraken',    t: 'blob',   c: 0x2b1b5a, a: 0x7ff6ff, f: ['tentacles', 'crown', 'stars'] },
  { g: 5, r: 0, n: 'Charcoal Bat',      t: 'bird',   c: 0x2e2626, a: 0xff6a00, f: ['wings_bat', 'ears_cat'] },
  { g: 5, r: 1, n: 'Lava Snail',        t: 'blob',   c: 0xff5a1f, a: 0x2e2626, f: ['shell', 'drip'] },
  { g: 5, r: 2, n: 'Fire Fox',          t: 'quad',   c: 0xff5a1f, a: 0xffd23f, f: ['ears_cat', 'tail_fluffy', 'crown_fire'] },
  { g: 5, r: 3, n: 'Magma Beetle',      t: 'bug',    c: 0x1d1717, a: 0xff6a00, f: ['horn', 'shell_bug'] },
  { g: 5, r: 4, n: 'Phoenix Chick',     t: 'bird',   c: 0xff3d00, a: 0xffd23f, f: ['crest', 'wings', 'tail_long', 'beak'] },
  { g: 5, r: 8, n: 'Hellfire Wyrm',     t: 'quad',   c: 0x3a0a0a, a: 0xff3d00, f: ['wings_bat', 'horns', 'spikes', 'crown_fire', 'tail'] },
  { g: 6, r: 0, n: 'Gem Slime',         t: 'blob',   c: 0xb98cff, a: 0xffffff, f: ['crystals'] },
  { g: 6, r: 1, n: 'Crystal Bunny',     t: 'hopper', c: 0xe9ecff, a: 0x9b5cff, f: ['ears_long', 'crystals'] },
  { g: 6, r: 2, n: 'Sapphire Bird',     t: 'bird',   c: 0x2f6bff, a: 0x7ff6ff, f: ['crest', 'beak', 'wings'] },
  { g: 6, r: 3, n: 'Opal Lizard',       t: 'quad',   c: 0xffe0f0, a: 0x7ff6ff, f: ['low', 'tail', 'spikes'] },
  { g: 6, r: 4, n: 'Quartz Golem',      t: 'golem',  c: 0xffffff, a: 0xd77bff, f: ['crystals'] },
  { g: 6, r: 8, n: 'Void Unicorn',      t: 'quad',   c: 0x140c2a, a: 0x7ff6ff, f: ['horn', 'mane', 'wings', 'tail', 'tall', 'stars'] },
  { g: 6, r: 9, n: 'Prism Seraph',      t: 'bird',   c: 0xffffff, a: 0x7ff6ff, f: ['wings', 'halo', 'crest', 'tail_long', 'beak'] },
  { g: 7, r: 0, n: 'Moon Mouse',        t: 'quad',   c: 0xd8d0f0, a: 0xfff17a, f: ['ears_round', 'tail_thin'] },
  { g: 7, r: 1, n: 'Alien Blob',        t: 'blob',   c: 0x7dff7a, a: 0x2b1b5a, f: ['antennae', 'eyes_top'] },
  { g: 7, r: 2, n: 'Saturn Owl',        t: 'bird',   c: 0xffb000, a: 0x7a6cff, f: ['ears_cat', 'wings', 'beak'] },
  { g: 7, r: 3, n: 'Starlight Fox',     t: 'quad',   c: 0x2b1b5a, a: 0xfff17a, f: ['ears_cat', 'tail_fluffy', 'stars'] },
  { g: 7, r: 4, n: 'Nova Golem',        t: 'golem',  c: 0x140c2a, a: 0xff7af6, f: ['cracks', 'stars'] },
  { g: 7, r: 7, n: 'Galaxy Golem',      t: 'golem',  c: 0x2b1b5a, a: 0xfff17a, f: ['crown', 'stars', 'aurora'] },
  { g: 7, r: 9, n: 'Celestial Dragon',  t: 'quad',   c: 0xffffff, a: 0xfff17a, f: ['wings', 'horns', 'halo', 'mane', 'tail', 'stars'] },
];
PETS.forEach((p, i) => {
  const g = GARDENS[p.g], R = RARITIES[p.r];
  p.id = i;
  p.odds = RARITY_ODDS[p.r];
  p.luck = +(R.luck * (1 + p.g * 0.35)).toFixed(2);          // +x luck (0.05 = +5%)
  p.income = Math.max(1, Math.round(R.money * g.mult));      // $ per second when equipped
  p.sell = Math.round(p.income * 20);
});
GARDENS.forEach((g, i) => { g.pets = PETS.filter(p => p.g === i).sort((a, b) => a.r - b.r).map(p => p.id); });

/* ---------------- Push-up exercises (20) ----------------
   pose  : animation style in character.js
   xp    : XP per rep (before multipliers)   cash : $ per rep
   speed : reps per second when holding       level: level required          */
const EXERCISES = [
  { n: 'Knee Push-ups',        pose: 'knee',      level: 1,  price: 0,          xp: 3,     cash: 1,     speed: 1.6 },
  { n: 'Standard Push-ups',    pose: 'standard',  level: 2,  price: 100,        xp: 5,     cash: 2,     speed: 1.6 },
  { n: 'Wide Push-ups',        pose: 'wide',      level: 3,  price: 260,        xp: 8,     cash: 3,     speed: 1.6 },
  { n: 'Diamond Push-ups',     pose: 'diamond',   level: 5,  price: 650,        xp: 13,    cash: 5,     speed: 1.7 },
  { n: 'Incline Push-ups',     pose: 'incline',   level: 7,  price: 1600,       xp: 21,    cash: 8,     speed: 1.7 },
  { n: 'Decline Push-ups',     pose: 'decline',   level: 9,  price: 4000,       xp: 34,    cash: 13,    speed: 1.7 },
  { n: 'Clap Push-ups',        pose: 'clap',      level: 12, price: 10000,      xp: 55,    cash: 21,    speed: 1.5 },
  { n: 'Spiderman Push-ups',   pose: 'spiderman', level: 15, price: 25000,      xp: 89,    cash: 34,    speed: 1.6 },
  { n: 'Archer Push-ups',      pose: 'archer',    level: 18, price: 60000,      xp: 144,   cash: 55,    speed: 1.6 },
  { n: 'Pike Push-ups',        pose: 'pike',      level: 21, price: 150000,     xp: 233,   cash: 89,    speed: 1.7 },
  { n: 'Hindu Push-ups',       pose: 'hindu',     level: 25, price: 380000,     xp: 377,   cash: 144,   speed: 1.3 },
  { n: 'Superman Push-ups',    pose: 'superman',  level: 29, price: 950000,     xp: 610,   cash: 233,   speed: 1.3 },
  { n: 'Typewriter Push-ups',  pose: 'typewriter',level: 33, price: 2400000,    xp: 987,   cash: 377,   speed: 1.2 },
  { n: 'One-Arm Push-ups',     pose: 'onearm',    level: 37, price: 6000000,    xp: 1597,  cash: 610,   speed: 1.6 },
  { n: 'Fingertip Push-ups',   pose: 'fingertip', level: 42, price: 15000000,   xp: 2584,  cash: 987,   speed: 1.8 },
  { n: 'Double Clap Push-ups', pose: 'clap2',     level: 47, price: 38000000,   xp: 4181,  cash: 1597,  speed: 1.4 },
  { n: 'Triple Clap Push-ups', pose: 'clap3',     level: 52, price: 95000000,   xp: 6765,  cash: 2584,  speed: 1.3 },
  { n: 'Handstand Push-ups',   pose: 'handstand', level: 58, price: 240000000,  xp: 10946, cash: 4181,  speed: 1.4 },
  { n: 'Planche Push-ups',     pose: 'planche',   level: 64, price: 600000000,  xp: 17711, cash: 6765,  speed: 1.5 },
  { n: 'Cosmic One-Finger',    pose: 'cosmic',    level: 70, price: 1500000000, xp: 28657, cash: 10946, speed: 1.8 },
  // ---- 20 more styles for strong players (styles are for looks + bragging; the pad decides XP) ----
  { n: 'Staggered Push-ups',      pose: 'staggered', level: 76,  speed: 1.6 },
  { n: 'Knuckle Push-ups',        pose: 'knuckle',   level: 82,  speed: 1.7 },
  { n: 'Shoulder Tap Push-ups',   pose: 'tap',       level: 88,  speed: 1.2 },
  { n: 'Hand-Release Push-ups',   pose: 'release',   level: 95,  speed: 1.3 },
  { n: 'One-Leg Push-ups',        pose: 'oneleg',    level: 102, speed: 1.6 },
  { n: 'Pseudo Planche Push-ups', pose: 'pseudo',    level: 110, speed: 1.5 },
  { n: 'Super Wide Push-ups',     pose: 'superwide', level: 118, speed: 1.6 },
  { n: 'Explosive Push-ups',      pose: 'explosive', level: 126, speed: 1.4 },
  { n: 'Quad Clap Push-ups',      pose: 'clap4',     level: 135, speed: 1.2 },
  { n: 'Behind-the-Back Clap',    pose: 'backclap',  level: 145, speed: 1.3 },
  { n: 'Archer One-Leg',          pose: 'archerleg', level: 155, speed: 1.5 },
  { n: '⚡ Thunder Push-ups',      pose: 'thunder',   level: 165, speed: 1.6 },
  { n: '🐉 Dragon Push-ups',       pose: 'dragon',    level: 175, speed: 1.4 },
  { n: '🗿 Titan One-Arm',         pose: 'titan',     level: 185, speed: 1.7 },
  { n: '🌌 Galaxy Handstand',      pose: 'galaxyhs',  level: 196, speed: 1.5 },
  { n: '🔥 Phoenix Push-ups',      pose: 'phoenix',   level: 207, speed: 1.4 },
  { n: '🕳️ Void Planche',          pose: 'voidpl',    level: 218, speed: 1.6 },
  { n: '✨ Celestial Clap',         pose: 'celclap',   level: 229, speed: 1.5 },
  { n: '♾️ Infinity Push-ups',     pose: 'infinity',  level: 240, speed: 1.4 },
  { n: '👑 Ultimate One-Finger',   pose: 'ultimate',  level: 255, speed: 2.0 },
];

/* ---------------- Push-up pads (50 tiers per garden) ----------------
   Upgrading changes the PAD of that garden's push-up area (not your push-up style).
   Bought at the glowing button next to the pad: stand on it and hold E.            */
const PADS = [
  ['Yoga Mat', 0x5fb8ff, 0x2f3140], ['Foam Pad', 0x7dff7a, 0x2f3140], ['Rubber Pad', 0x3a3d4a, 0xff7a3d], ['Wooden Deck', 0xb9824a, 0x6b4423],
  ['Stone Slab', 0x9aa0ab, 0x5a5f6a], ['Iron Plate', 0x8a96a8, 0x3a4150], ['Bronze Pad', 0xcd7f32, 0x6b3f16], ['Silver Pad', 0xd8e0ea, 0x7a8696],
  ['Gold Pad', 0xffd23f, 0xb07a00], ['Platinum Pad', 0xe8f4ff, 0x8fb8d8], ['Emerald Pad', 0x2fd18b, 0x0f6b45], ['Ruby Pad', 0xff3d6e, 0x7a0f2a],
  ['Sapphire Pad', 0x2f6bff, 0x0f2a7a], ['Diamond Pad', 0xbffcff, 0x5fb8ff], ['Obsidian Pad', 0x2a1f3a, 0xb15cff], ['Lava Pad', 0xff5a1f, 0x3a1a10],
  ['Crystal Pad', 0xd77bff, 0x7ff6ff], ['Galaxy Pad', 0x3a1f7a, 0xff7af6], ['Rainbow Pad', 0xffffff, 0xff7af6], ['Cosmic Pad', 0x140c2a, 0x7ff6ff],
  ['Neon Pad', 0x39ff14, 0x0a2a0a], ['Thunder Pad', 0xffe14d, 0x2a2a5a], ['Frost Pad', 0xdff8ff, 0x5fb8ff], ['Magma Core Pad', 0xff3d00, 0x1a0500],
  ['Jade Pad', 0x00a86b, 0x004d2e], ['Amethyst Pad', 0x9966cc, 0x3d1f66], ['Titanium Pad', 0xc8ccd4, 0x50545c], ['Meteor Pad', 0x6b4a3a, 0xff7a1a],
  ['Aurora Pad', 0x7dffb0, 0x7a5cff], ['Nebula Pad', 0xff5ab4, 0x2a1050], ['Plasma Pad', 0x00e5ff, 0xff00d4], ['Phoenix Pad', 0xff7a00, 0xffd23f],
  ['Dragon Scale Pad', 0x2fb14a, 0x7a0f0f], ['Void Pad', 0x0a0614, 0x6a3cff], ['Starlight Pad', 0xfff6c8, 0x3a3a7a], ['Solar Pad', 0xffb000, 0xff3d00],
  ['Lunar Pad', 0xe8e8f0, 0x5a5a7a], ['Comet Pad', 0x9fe8ff, 0x1a3a7a], ['Quantum Pad', 0x00ffcc, 0x14002a], ['Prism Pad', 0xffffff, 0x7ff6ff, 1],
  ['Black Hole Pad', 0x000000, 0xff7a00], ['Supernova Pad', 0xfff06a, 0xff2d55], ['Infinity Pad', 0xffffff, 0xb15cff, 1], ['Godly Pad', 0xff2d55, 0xffd23f],
  ['Celestial Pad', 0xc9f6ff, 0xffffff], ['Mythic Pad', 0xff3d6e, 0x7a0f2a], ['Eternal Pad', 0xfff6e6, 0xb07a00], ['Omega Pad', 0x7a00ff, 0x00ffcc],
  ['Universe Pad', 0x0a0a2a, 0xff7af6, 1], ['Ultimate Pad', 0xffffff, 0xffd23f, 1],
].map(([n, top, base, rainbow], i) => {
  // the first 20 tiers follow the old values; after that each tier gives ~1.35x more and costs ~2.2x more
  const e = EXERCISES[Math.min(i, 19)], k = Math.max(0, i - 19);
  return { n, top, base, rainbow: !!rainbow || i === 18, xp: Math.round(e.xp * Math.pow(1.35, k)), cash: Math.round(e.cash * Math.pow(1.35, k)),
    price: Math.round(e.price * Math.pow(2.2, k)), glow: i >= 9 };
});

/* ---------------- Rebirth ----------------
   Max out a pad far enough and pay to rebirth: money and pads reset, but every rebirth
   multiplies push-up XP and cash forever (pets, gardens, strength and styles are kept). */
const REBIRTH_MAX = 50;
function rebirthNeed(n) { return Math.min(PADS.length - 1, 14 + n * 3); }        // pad tier needed (in any garden)
function rebirthPrice(n) { return Math.round(5e8 * Math.pow(9, n)); }
function rebirthMult(n) { return 1 + n * 0.75; }                              // XP and cash from push-ups
// price of a pad tier in a garden (later gardens give more XP, so their pads cost more)
function padPrice(tier, gi) { return Math.round(PADS[tier].price * Math.pow(GARDENS[gi].xpMult, 1.6)); }

/* ---------------- Egg levels ----------------
   Eggs can't be bought. Your egg levels up every 3 player levels: more luck and a fancier shell. */
const EGG_STYLES = [
  ['Plain', 0xfff6e6, null], ['Mint', 0xc8ffe0, 0x2fb14a], ['Sky', 0xcfe8ff, 0x2f6bff], ['Lilac', 0xe8d6ff, 0x9b5cff],
  ['Rose', 0xffd6e4, 0xff3d6e], ['Sunny', 0xfff0a0, 0xff9d00], ['Ocean', 0x9fe8ff, 0x0f6b9a], ['Ember', 0xffb38a, 0xc0281a],
  ['Golden', 0xffd23f, 0xffffff], ['Diamond', 0xe8fdff, 0x5fd8ff], ['Galaxy', 0x2b1b5a, 0xff7af6], ['Rainbow', 0xffffff, 'rainbow'],
];
function eggLevel(level) { return 1 + Math.floor((level - 1) / 3); }
function eggLuck(lvl) { return 1 + (lvl - 1) * 0.12; }
function eggStyle(lvl) { return EGG_STYLES[Math.min(EGG_STYLES.length - 1, Math.floor((lvl - 1) / 2))]; }

/* ---------------- Shop ---------------- */
const SHOP = {
  // bought at the PET SLOTS sign next to the player plots
  slots: [ { slots: 4, price: 1500 }, { slots: 5, price: 40000 }, { slots: 6, price: 1500000 }, { slots: 7, price: 60000000 }, { slots: 8, price: 900000000 },
    { slots: 9, price: 2e10 }, { slots: 10, price: 4e11 }, { slots: 11, price: 8e12 }, { slots: 12, price: 1.5e14 } ],
  boosts: [
    { id: 'xp',    name: '2x XP Potion',    desc: 'Double push-up XP for 5 minutes',   icon: '⚡', base: 300,  secs: 300 },
    { id: 'money', name: '2x Money Potion', desc: 'Double all earnings for 5 minutes', icon: '💰', base: 400,  secs: 300 },
  ],
  perks: [
    { id: 'speed',    name: 'Speed Sneakers',  desc: '+35% walking speed (permanent)',            icon: '👟', price: 2500 },
    { id: 'autorep',  name: 'Auto Push-ups',   desc: 'Push-ups repeat automatically at a station', icon: '🤖', price: 12000 },
    { id: 'treats',   name: 'Pet Treats',      desc: 'Equipped pets earn +25% money',             icon: '🍖', price: 250000 },
    { id: 'gifts',    name: 'Gift Magnet',     desc: 'Luck gifts are bigger and stay twice as long', icon: '🎁', price: 90000 },
    { id: 'jump',     name: 'Spring Boots',    desc: 'Jump 50% higher (permanent)',               icon: '🦘', price: 800 },
  ],
};
// Boost price scales with your best unlocked garden
function boostPrice(b, bestGarden) { return Math.round(b.base * GARDENS[bestGarden].mult); }

/* ---------------- Levels ---------------- */
function xpForLevel(l) { return Math.round(12 * Math.pow(l, 1.65)); }
// Strength: you get 3 strength every level
function strengthForLevel(l) { return l * 3; }

/* ---------------- Leaderboard bots (local board) ---------------- */
const BOT_NAMES = ['SproutSlayer', 'PushUpPanda', 'MangoMuncher', 'TurboTurnip', 'GardenGoblin', 'CloverKing', 'RepRaptor',
  'BuffBroccoli', 'LuckyLlama', 'DigDugDuo', 'PlankPrincess', 'CactusChamp', 'NebulaNoodle', 'PetWhisperer', 'SirLiftsALot'];
