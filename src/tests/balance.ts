import { expect, it } from 'vitest';
import { campaign } from './bot';

/** cada ficheiro balance-*.test.ts corre em paralelo com sementes próprias */
export function balanceSuite(seeds: number[]) {
  for (const seed of seeds) it(`semente ${seed}: o bot passa o primeiro chefe`, () => {
    const { reached, state } = campaign(seed, 50);
    console.log(`semente ${seed}: ronda ${reached} (${state})`);
    expect(reached).toBeGreaterThan(5);
  }, 120000);
}
