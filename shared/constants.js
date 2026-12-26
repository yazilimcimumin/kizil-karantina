export const GAME_CONFIG = {
  TITLE: 'KIZIL KARANTİNA',
  VERSION: '1.0.0',
  PORT: 3000,
  HOST: '0.0.0.0',
  MAX_PLAYERS: 4,
  TICK_RATE: 20, // Server simulation ticks per second
  PLAYER_RADIUS: 0.48,
  PLAYER_HEIGHT: 1.72,
  PLAYER_SPEED: 5.4,
  PLAYER_SPRINT_SPEED: 8.6,
  PLAYER_MAX_HP: 100,
  PLAYER_MAX_STAMINA: 100,
  GRAVITY: 22,
  JUMP_SPEED: 7.2,
  FLARE_MAX: 3,
  FLARE_DURATION: 22, // seconds
  RESPAWN_DELAY: 5, // seconds if teammates alive
  WAVE_BREAK_TIME: 6, // seconds between waves
  MAX_FLARES_ACTIVE: 8
};

export const WEAPON_CONFIG = {
  NAME: 'M4-KR TAC',
  MAG_SIZE: 30,
  RESERVE_MAX: 180,
  FIRE_RATE: 0.092, // seconds between shots (~650 RPM)
  RELOAD_TIME: 1.85,
  DAMAGE: 34,
  HEADSHOT_MULT: 2.1,
  RANGE: 85,
  RECOIL_PITCH: 0.017,
  RECOIL_YAW: 0.008,
  SPREAD_BASE: 0.008,
  SPREAD_MOVE: 0.022,
  SPREAD_ADS: 0.0025
};

export const ENEMY_TYPES = {
  runner: {
    id: 'runner',
    label: 'KOŞUCU',
    hp: 75,
    speed: 4.8,
    damage: 14,
    attackRange: 1.55,
    attackCooldown: 0.9,
    radius: 0.44,
    height: 1.8,
    score: 100,
    color: 0x5c3e36,
    eyeColor: 0xff1e1e
  },
  stalker: {
    id: 'stalker',
    label: 'GÖLGE',
    hp: 110,
    speed: 5.9,
    damage: 19,
    attackRange: 1.65,
    attackCooldown: 0.85,
    radius: 0.42,
    height: 1.62,
    score: 150,
    color: 0x2f3538,
    eyeColor: 0xff5a1f
  },
  brute: {
    id: 'brute',
    label: 'İNFAZCI',
    hp: 340,
    speed: 3.1,
    damage: 32,
    attackRange: 2.05,
    attackCooldown: 1.35,
    radius: 0.72,
    height: 2.35,
    score: 300,
    color: 0x3b2323,
    eyeColor: 0xff0000
  }
};

export const PLAYER_COLORS = [
  '#e04030', // Kırmızı Operatör
  '#3fa9f5', // Mavi Taktik
  '#f0b429', // Kehribar Gözcü
  '#4ade80'  // Yeşil Sıhhiye
];
