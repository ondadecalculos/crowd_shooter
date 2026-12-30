export const CFG = {
  width: 400, height: 700, squadY: 620, squadSpeed: 420,
  maxSquad: 40, maxStreams: 8, maxEnemies: 70, maxShots: 420, maxParticles: 260,
  step: 1 / 60, maxFrame: 0.25,
  campaignRounds: 50, bossEvery: 5,
  multiplierGainCap: 12,     // máximo de combatentes ganho por um portal ×
  veteranCap: 0.5,           // bónus máximo por excedentes acima do limite
};
/** orçamento de ameaça P(r) */
export const threatBudget = (r: number) => Math.round(12 + 4 * r + 0.12 * r * r);
/** densidade: multiplica o orçamento gasto pelo diretor (ajuste após testes) */
export const densityFactor = (r: number) => Math.min(3.2, 1.2 + 0.07 * (r - 1));
/** resistência extra a partir da ronda 3, para acompanhar o poder de fogo */
export const toughness = (r: number) => { const n = Math.max(0, r - 3); return 1 + 0.09 * n + 0.0022 * n * n; };
/** fator de vida H(r) */
export const hpFactor = (r: number) => 1 + 0.06 * (r - 1) + 0.0015 * (r - 1) ** 2;
export const speedFactor = (r: number) => Math.min(1.3, 1 + 0.006 * (r - 1));
export const damageFactor = (r: number) => Math.min(2.8, 1 + 0.032 * (r - 1));
export const spawnInterval = (r: number) => Math.max(0.55, 1.5 - 0.025 * r);
export const bossHpFactor = (r: number) => hpFactor(r) * (1 + 0.045 * r);
