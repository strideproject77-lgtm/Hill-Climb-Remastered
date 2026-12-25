export const WORLD = Object.freeze({
  width: 12000, height: 9000, tile: 120,
  islands: [
    { id:'azure', name:'Azure Reach', x:1500, y:1450, rx:1120, ry:820, color:'#397f82', level:1, biome:'coast' },
    { id:'verdant', name:'Verdant Crown', x:4650, y:1650, rx:1280, ry:940, color:'#397b58', level:8, biome:'forest' },
    { id:'ashen', name:'Ashen Caldera', x:8300, y:1700, rx:1250, ry:900, color:'#95604c', level:18, biome:'volcanic' },
    { id:'frost', name:'Frostfall', x:2100, y:5150, rx:1120, ry:850, color:'#7299aa', level:30, biome:'ice' },
    { id:'celestial', name:'Celestial Steppe', x:6100, y:5050, rx:1540, ry:1100, color:'#8874a8', level:45, biome:'mystic' },
    { id:'drowned', name:'Drowned Sanctum', x:10100, y:5650, rx:1120, ry:920, color:'#397c83', level:60, biome:'ruins' }
  ],
  landmarks: [
    {x:1180,y:1290,name:'Firstlight Village',kind:'village'},
    {x:4900,y:1450,name:'Whispering Grove',kind:'shrine'},
    {x:8380,y:1650,name:'Cinderheart Peak',kind:'dungeon'},
    {x:2050,y:5200,name:'Glacier Watch',kind:'village'},
    {x:6180,y:5000,name:'Skyreach Temple',kind:'shrine'},
    {x:10100,y:5550,name:'Sunken Archive',kind:'dungeon'}
  ]
});

// Enemies, quest and boss for each island.
export const REGIONS = {
  azure:     { foe:'Reef Bandit',   boss:'Captain Brine',  color:'#3f6fb5' },
  verdant:   { foe:'Thorn Ronin',   boss:'Elder Kagero',   color:'#3c8d40' },
  ashen:     { foe:'Cinder Oni',    boss:'Magma Shogun',   color:'#c1440e' },
  frost:     { foe:'Frost Wraith',  boss:'Yuki Empress',   color:'#5fa8d3' },
  celestial: { foe:'Star Acolyte',  boss:'Astral Monk',    color:'#7b4fc9' },
  drowned:   { foe:'Abyss Knight',  boss:'Drowned King',   color:'#1f6f78' }
};

export function islandAt(x,y) {
  for (const island of WORLD.islands) {
    const dx=(x-island.x)/island.rx, dy=(y-island.y)/island.ry;
    if (dx*dx+dy*dy <= 1) return island;
  }
  return null;
}

export function clampWorld(x,y) {
  return {x:Math.max(24,Math.min(WORLD.width-24,x)),y:Math.max(24,Math.min(WORLD.height-24,y))};
}

export function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
