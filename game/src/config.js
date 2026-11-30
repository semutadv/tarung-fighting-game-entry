// config.js — arena constants and the two fighter stat sheets.
// TARUNG! is a 1280x720 canvas duel on a rainy neon rooftop.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 598; // y of the rooftop surface the fighters stand on
export const STAGE_LEFT = 64;
export const STAGE_RIGHT = 1216;
export const GRAVITY = 0.92;
export const ROUND_SECONDS = 99;
export const ROUNDS_TO_WIN = 2; // best of three rounds
export const PUSH_DISTANCE = 44; // bodies may not overlap closer than this

// The match-up in one place: RANGGA is lean and fast with less health,
// BIMA is a broad heavy hitter who trades speed for health and damage.
export const FIGHTER_DEFS = [
  {
    id: 'rangga',
    name: 'RANGGA',
    title: 'The Crimson Gale',
    maxHp: 100,
    walkSpeed: 4.4,
    dashSpeed: 11,
    jumpVelocity: -16.5,
    height: 178,
    shoulder: 21, // half shoulder width: silhouette leanness
    bodyHalf: 24,
    skin: '#c97e4f',
    hair: '#1c1410',
    main: '#d92332',
    dark: '#7d1220',
    trim: '#ffb703',
    pants: '#2b2d42',
    accent: '#ff5d3b', // flowing scarf
  },
  {
    id: 'bima',
    name: 'BIMA',
    title: 'The Teal Bull',
    maxHp: 120,
    walkSpeed: 3.1,
    dashSpeed: 8.5,
    jumpVelocity: -15.2,
    height: 186,
    shoulder: 34,
    bodyHalf: 32,
    skin: '#8a5a33',
    hair: '#0d0d0f',
    main: '#0fa3a3',
    dark: '#065a60',
    trim: '#ffd166',
    pants: '#17301f',
    accent: '#ffd166', // championship belt
  },
];
