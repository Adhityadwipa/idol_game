// API publik engine simulasi (TypeScript murni: tanpa React, tanpa DB).
export * from './types';
export { applyAction, ActionSchema, type Action, type ActionResult } from './actions';
export { advanceWeek } from './advance';
export { newGame, GAME_VERSION } from './world';
export { calendar, balance, player } from './core';
