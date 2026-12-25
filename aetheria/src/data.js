// Fighters, Soul Cores (powers) and their skills. Tune game balance here.
export const FIGHTERS = {
  blade:   { name: 'Kaito', title: 'Blade Ronin',  hp: 110, speed: 255, melee: 17, reach: 82, swing: .34, hair: '#2b2d42', coat: '#d1495b', weapon: 'sword' },
  brawler: { name: 'Riku',  title: 'Iron Brawler', hp: 140, speed: 235, melee: 21, reach: 62, swing: .40, hair: '#f4a259', coat: '#2a9d8f', weapon: 'fist' },
  swift:   { name: 'Yuna',  title: 'Wind Dancer',  hp: 95,  speed: 295, melee: 12, reach: 70, swing: .24, hair: '#c77dff', coat: '#3a5ba0', weapon: 'twin' }
};

// kind: shot (projectiles), nova (ring around player), beam (line), rush (dash strike), rain (area strikes)
const skill = (name, kind, level, cost, cooldown, damage, extra = {}) => ({ name, kind, level, cost, cooldown, damage, ...extra });

export const CORES = {
  ember: { name: 'Ember', icon: '🔥', color: '#ff7a45', price: 0, level: 1, skills: [
    skill('Flame Fang', 'shot', 1, 12, 1.2, 26, { count: 1, speed: 640, size: 14 }),
    skill('Inferno Ring', 'nova', 5, 25, 5, 44, { radius: 170 }),
    skill('Phoenix Fall', 'rain', 15, 45, 12, 60, { count: 7, radius: 90, spread: 190 }) ] },
  frost: { name: 'Frost', icon: '❄️', color: '#8fe3ff', price: 300, level: 5, skills: [
    skill('Ice Lances', 'shot', 1, 14, 1.6, 17, { count: 3, speed: 560, size: 10, slow: 2 }),
    skill('Glacier Burst', 'nova', 8, 28, 6, 40, { radius: 185, slow: 3 }),
    skill('Absolute Zero', 'rain', 20, 50, 14, 58, { count: 8, radius: 100, spread: 220, slow: 4 }) ] },
  volt: { name: 'Volt', icon: '⚡', color: '#ffe45e', price: 800, level: 12, skills: [
    skill('Spark Needle', 'shot', 1, 10, .8, 25, { count: 1, speed: 980, size: 9 }),
    skill('Thunder Step', 'rush', 10, 24, 4, 55, { length: 290 }),
    skill('Sky Judgement', 'rain', 25, 55, 13, 90, { count: 6, radius: 85, spread: 170 }) ] },
  gravity: { name: 'Gravity', icon: '🌀', color: '#b79cff', price: 1800, level: 22, skills: [
    skill('Void Orb', 'shot', 1, 18, 2, 48, { count: 1, speed: 360, size: 24, pierce: true }),
    skill('Black Pull', 'nova', 15, 32, 7, 70, { radius: 260, pull: 150 }),
    skill('Star Collapse', 'rain', 35, 65, 16, 135, { count: 5, radius: 130, spread: 160 }) ] },
  dragon: { name: 'Dragon', icon: '🐉', color: '#57e389', price: 4000, level: 35, skills: [
    skill('Dragon Breath', 'beam', 1, 22, 2.4, 70, { length: 430, width: 46 }),
    skill('Wyrm Dive', 'rush', 25, 34, 5, 110, { length: 360 }),
    skill('Elder Roar', 'nova', 45, 75, 18, 230, { radius: 360 }) ] }
};

export const STATS = { strength: 'Strength', vitality: 'Vitality', power: 'Core Power', spirit: 'Essence' };
