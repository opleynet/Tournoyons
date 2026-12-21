import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('T2170 pages Covoiturage / Logement', () => {
  it('pas de boutons Covoiturages / Hébergements en doublon avec le menu du haut', () => {
    const src = readFileSync('src/lib/components/ListingBrowser.svelte', 'utf8');
    expect(src).not.toContain('Type d’annonce');
    expect(src).not.toMatch(/<a href="\/(covoiturage|logement)"/);
  });
});
