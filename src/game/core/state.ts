export type GameState =
  | 'MENU' | 'PREPARATION' | 'ROUND_INTRO' | 'COMBAT' | 'BOSS'
  | 'UPGRADE_SELECTION' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';

const NEXT: Record<GameState, GameState[]> = {
  MENU: ['PREPARATION'],
  PREPARATION: ['ROUND_INTRO', 'MENU'],
  ROUND_INTRO: ['COMBAT', 'BOSS', 'PAUSED', 'MENU'],
  COMBAT: ['UPGRADE_SELECTION', 'PAUSED', 'VICTORY', 'GAME_OVER', 'MENU'],
  BOSS: ['UPGRADE_SELECTION', 'PAUSED', 'VICTORY', 'GAME_OVER', 'MENU'],
  UPGRADE_SELECTION: ['ROUND_INTRO', 'MENU'],
  PAUSED: ['ROUND_INTRO', 'COMBAT', 'BOSS', 'MENU', 'PREPARATION'],
  VICTORY: ['UPGRADE_SELECTION', 'MENU', 'PREPARATION'],
  GAME_OVER: ['MENU', 'PREPARATION'],
};
export const canGo = (from: GameState, to: GameState) => NEXT[from].includes(to);
export const isSimulating = (s: GameState) => s === 'COMBAT' || s === 'BOSS';
