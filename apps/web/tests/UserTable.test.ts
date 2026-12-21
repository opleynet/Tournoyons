import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import UserTable from '../src/lib/components/UserTable.svelte';
import type { AdminUser } from '../src/lib/types';

const u = (o: Partial<AdminUser>): AdminUser => ({
  id: 'u', username: 'x', display_name: null, city: null, avatar_url: null, theme: null, first_name: null, last_name: null, fide_id: null, ffe_licence: null, chessbar_username: null, phone: null, contact_email: null, show_federation: true, show_chessbar: true, federation_data: null, 
  role: 'user', status: 'active', created_at: '2026-01-01T00:00:00Z', email: null, ...o,
});
const users = [
  u({ id: 'root', username: 'root', email: 'root@exemple.fr', role: 'admin' }),
  u({ id: 'a', username: 'alice', email: 'alice@exemple.fr' }),
  u({ id: 'b', username: 'bob', email: 'bob@exemple.fr', status: 'suspended' }),
];
const make = (extra = {}) => {
  const props = { users, currentUserId: 'root', onpatch: vi.fn().mockResolvedValue(undefined), ondelete: vi.fn().mockResolvedValue(undefined), confirm: vi.fn().mockReturnValue(true), ...extra };
  render(UserTable, props);
  return props;
};
const row = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

describe('UserTable', () => {
  it('T251 : pseudo, e-mail, rôle et statut', () => {
    make();
    expect(within(row('alice')).getByText('alice@exemple.fr')).toBeInTheDocument();
    expect(within(row('bob')).getByText('Suspendu')).toBeInTheDocument();
  });
  it('T257 : aucune action sur sa propre ligne', () => {
    make();
    expect(within(row('root')).queryByRole('button')).toBeNull();
    expect(within(row('root')).queryByRole('combobox')).toBeNull();
  });
  it('T253 : suspendre', async () => {
    const p = make();
    await userEvent.click(within(row('alice')).getByRole('button', { name: 'Suspendre' }));
    expect(p.onpatch).toHaveBeenCalledWith('a', { status: 'suspended' });
  });
  it('T254 : réactiver', async () => {
    const p = make();
    await userEvent.click(within(row('bob')).getByRole('button', { name: 'Réactiver' }));
    expect(p.onpatch).toHaveBeenCalledWith('b', { status: 'active' });
  });
  it('T255 : changer le rôle', async () => {
    const p = make();
    await userEvent.selectOptions(within(row('alice')).getByLabelText(/Rôle de alice/), 'moderator');
    expect(p.onpatch).toHaveBeenCalledWith('a', { role: 'moderator' });
  });
  it('T256 : suppression seulement après confirmation', async () => {
    const p = make({ confirm: vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true) });
    const btn = within(row('alice')).getByRole('button', { name: 'Supprimer' });
    await userEvent.click(btn);
    expect(p.ondelete).not.toHaveBeenCalled();
    await userEvent.click(btn);
    expect(p.ondelete).toHaveBeenCalledWith('a');
  });
  it('T258 : erreur de l’API → message, liste inchangée', async () => {
    make({ onpatch: vi.fn().mockRejectedValue(new Error('403')) });
    await userEvent.click(within(row('alice')).getByRole('button', { name: 'Suspendre' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Action impossible');
    expect(screen.getAllByRole('row')).toHaveLength(4);
  });
});
