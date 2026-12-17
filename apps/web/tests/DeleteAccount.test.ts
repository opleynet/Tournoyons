import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import DeleteAccount from '../src/lib/components/DeleteAccount.svelte';
import { ApiError } from '../src/lib/api/client';

const open = async () => userEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }));
const confirmBtn = () => screen.getByRole('button', { name: 'Supprimer définitivement' });

describe('DeleteAccount', () => {
  it('T425 : repliée au chargement', () => {
    render(DeleteAccount, { ondelete: vi.fn() });
    expect(screen.getByRole('button', { name: 'Supprimer mon compte' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tapez SUPPRIMER/)).toBeNull();
  });
  it('T426 : le clic ouvre la confirmation avec l’avertissement sur les tournois', async () => {
    render(DeleteAccount, { ondelete: vi.fn() });
    await open();
    expect(screen.getByText(/Cette action est définitive/)).toBeInTheDocument();
    expect(screen.getByText(/tournois que vous avez proposés/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tapez SUPPRIMER/)).toBeInTheDocument();
  });
  it('T427 : bouton désactivé tant que le mot n’est pas exactement SUPPRIMER', async () => {
    render(DeleteAccount, { ondelete: vi.fn() });
    await open();
    expect(confirmBtn()).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'supprimer');
    expect(confirmBtn()).toBeDisabled();
    await userEvent.clear(screen.getByLabelText(/Tapez SUPPRIMER/));
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'SUPPRIMER');
    expect(confirmBtn()).toBeEnabled();
  });
  it('T428 : mot exact puis clic → ondelete appelé une fois', async () => {
    const ondelete = vi.fn().mockResolvedValue(undefined);
    render(DeleteAccount, { ondelete });
    await open();
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'SUPPRIMER');
    await userEvent.click(confirmBtn());
    expect(ondelete).toHaveBeenCalledTimes(1);
  });
  it('T429 : Annuler referme et vide le champ', async () => {
    const ondelete = vi.fn();
    render(DeleteAccount, { ondelete });
    await open();
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'SUPPR');
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByLabelText(/Tapez SUPPRIMER/)).toBeNull();
    await open();
    expect(screen.getByLabelText(/Tapez SUPPRIMER/)).toHaveValue('');
    expect(ondelete).not.toHaveBeenCalled();
  });
  it('T430 : échec générique → message et bouton réactivé', async () => {
    render(DeleteAccount, { ondelete: vi.fn().mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'x')) });
    await open();
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'SUPPRIMER');
    await userEvent.click(confirmBtn());
    expect(await screen.findByRole('alert')).toHaveTextContent('Suppression impossible');
    expect(confirmBtn()).toBeEnabled();
  });
  it('T431 : dernier administrateur → message explicite', async () => {
    render(DeleteAccount, { ondelete: vi.fn().mockRejectedValue(new ApiError(409, 'LAST_ADMIN', 'x')) });
    await open();
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'SUPPRIMER');
    await userEvent.click(confirmBtn());
    expect(await screen.findByRole('alert')).toHaveTextContent('dernier administrateur');
  });
  it('T432 : pendant l’appel, le bouton est désactivé (pas de double envoi)', async () => {
    let release!: () => void;
    const ondelete = vi.fn().mockReturnValue(new Promise<void>((r) => (release = r)));
    render(DeleteAccount, { ondelete });
    await open();
    await userEvent.type(screen.getByLabelText(/Tapez SUPPRIMER/), 'SUPPRIMER');
    await userEvent.click(confirmBtn());
    expect(confirmBtn()).toBeDisabled();
    await userEvent.click(confirmBtn());
    expect(ondelete).toHaveBeenCalledTimes(1);
    release();
  });
});
