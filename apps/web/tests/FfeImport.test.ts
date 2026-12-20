import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import FfeImport from '../src/lib/components/FfeImport.svelte';
import { ApiError } from '../src/lib/api/client';

type Body = { step: 'list'; level: number } | { step: 'details'; limit: number };
const btn = () => screen.getByRole('button', { name: /Importer les tournois FFE/ });

function runner(detailBatches: number[] = [20, 20, 5, 0]) {
  const queue = [...detailBatches];
  return vi.fn(async (b: Body) => (b.step === 'list'
    ? { found: 40, inserted: 30, updated: 10 }
    : { processed: queue.shift() ?? 0, updated: 1, missing: 0 }));
}

describe('FfeImport', () => {
  it('T980 : explique ce que fait le bouton', () => {
    render(FfeImport, { run: runner() });
    expect(screen.getByText(/echecs\.asso\.fr/)).toBeInTheDocument();
    expect(btn()).toBeEnabled();
  });
  it('T981 : lance les 4 listes dans l’ordre puis les fiches jusqu’à épuisement', async () => {
    const run = runner();
    render(FfeImport, { run });
    await userEvent.click(btn());
    await screen.findByText(/Import terminé/);
    expect(run.mock.calls.map((c) => c[0])).toEqual([
      { step: 'list', level: 1 }, { step: 'list', level: 2 }, { step: 'list', level: 3 }, { step: 'list', level: 4 },
      { step: 'details', limit: 20 }, { step: 'details', limit: 20 }, { step: 'details', limit: 20 }, { step: 'details', limit: 20 },
    ]);
  });
  it('T982 : résumé final (annonces trouvées, nouvelles, fiches complétées)', async () => {
    render(FfeImport, { run: runner() });
    await userEvent.click(btn());
    const done = await screen.findByRole('status', { name: /Résultat/ });
    expect(done).toHaveTextContent('160 annonces lues');
    expect(done).toHaveTextContent('120 nouvelles');
    expect(done).toHaveTextContent('45 fiches complétées');
  });
  it('T983 : progression visible pendant l’import et bouton désactivé', async () => {
    let release!: () => void;
    const run = vi.fn(async (b: Body) => {
      if (b.step === 'list' && b.level === 1) await new Promise<void>((r) => { release = r; });
      return b.step === 'list' ? { found: 1, inserted: 1, updated: 0 } : { processed: 0, updated: 0, missing: 0 };
    });
    render(FfeImport, { run });
    await userEvent.click(btn());
    expect(await screen.findByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText(/cadence lente/)).toBeInTheDocument();
    expect(btn()).toBeDisabled();
    release();
    await screen.findByText(/Import terminé/);
    expect(btn()).toBeEnabled();
  });
  it('T984 : erreur de la FFE → message lisible, arrêt, bouton réactivé', async () => {
    const run = vi.fn(async () => { throw new ApiError(502, 'FFE_UNAVAILABLE', 'x'); });
    render(FfeImport, { run });
    await userEvent.click(btn());
    expect(await screen.findByRole('alert')).toHaveTextContent('Le site de la FFE ne répond pas');
    expect(run).toHaveBeenCalledTimes(1);
    expect(btn()).toBeEnabled();
  });
  it.each([
    ['FFE_UNREADABLE', 'a changé'],
    ['FORBIDDEN', 'réservée aux administrateurs'],
    ['IMPORT_FAILED', 'enregistrement'],
    ['NETWORK', 'serveur'],
  ])('T985 : erreur %s → message adapté', async (code, text) => {
    render(FfeImport, { run: vi.fn(async () => { throw new ApiError(500, code, 'x'); }) });
    await userEvent.click(btn());
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });
  it('T986 : plafond de lots de fiches (pas de boucle infinie)', async () => {
    const run = vi.fn(async (b: Body) => (b.step === 'list' ? { found: 0, inserted: 0, updated: 0 } : { processed: 20, updated: 20, missing: 0 }));
    render(FfeImport, { run });
    await userEvent.click(btn());
    await screen.findByText(/Import terminé/);
    expect(run.mock.calls.filter((c) => c[0].step === 'details').length).toBeLessThanOrEqual(80);
  });

  it('T987 : prévient la page à la fin de l’import (pour rafraîchir l’état) — aussi en cas d’erreur', async () => {
    const onfinish = vi.fn();
    render(FfeImport, { run: runner(), onfinish });
    await userEvent.click(btn());
    await screen.findByText(/Import terminé/);
    expect(onfinish).toHaveBeenCalledTimes(1);
    const onfinish2 = vi.fn();
    render(FfeImport, { run: vi.fn(async () => { throw new ApiError(502, 'FFE_UNAVAILABLE', 'x'); }), onfinish: onfinish2 });
    await userEvent.click(screen.getAllByRole('button', { name: /Importer les tournois FFE/ })[1]!);
    await screen.findByRole('alert');
    expect(onfinish2).toHaveBeenCalledTimes(1);
  });
});
