import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import Avatar from '../src/lib/components/Avatar.svelte';
import AvatarEditor from '../src/lib/components/AvatarEditor.svelte';
import { avatarPath, checkAvatarFile, initials } from '../src/lib/services/avatar';

const file = (name = 'a.png', type = 'image/png', size = 1000) => new File([new Uint8Array(size)], name, { type });

describe('services avatar', () => {
  it('T1710 : initiales', () => {
    expect(initials('Alice Martin')).toBe('AM');
    expect(initials('bob')).toBe('B');
    expect(initials('  ')).toBe('?');
    expect(initials('élodie-anne dupont')).toBe('ÉD');
  });
  it('T1711 : fichier accepté : JPEG, PNG, WebP, jusqu’à 8 Mo', () => {
    expect(checkAvatarFile(file('a.jpg', 'image/jpeg'))).toBeNull();
    expect(checkAvatarFile(file('a.webp', 'image/webp'))).toBeNull();
    expect(checkAvatarFile(file('a.gif', 'image/gif'))).toMatch(/JPEG, PNG ou WebP/);
    expect(checkAvatarFile(file('a.svg', 'image/svg+xml'))).toMatch(/JPEG, PNG ou WebP/);
    expect(checkAvatarFile(file('a.png', 'image/png', 8 * 1024 * 1024 + 1))).toMatch(/trop lourd/);
  });
  it('T1712 : chemin de stockage dans le dossier du membre, nom aléatoire', () => {
    const a = avatarPath('u1', 'image/jpeg');
    expect(a).toMatch(/^u1\/[0-9a-f-]{36}\.jpg$/);
    expect(avatarPath('u1', 'image/webp')).toMatch(/\.webp$/);
    expect(avatarPath('u1', 'image/jpeg')).not.toBe(a);
  });
});

describe('Avatar', () => {
  it('T1713 : sans photo → initiales ; nom accessible', () => {
    render(Avatar, { name: 'Alice Martin', url: null });
    expect(screen.getByText('AM')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Alice Martin' })).toBeInTheDocument();
  });
  it('T1714 : avec photo → image, décorative pour le nom déjà affiché ailleurs', () => {
    const { container } = render(Avatar, { name: 'Alice', url: 'https://x.supabase.co/storage/v1/object/public/avatars/u/a.jpg' });
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('src', 'https://x.supabase.co/storage/v1/object/public/avatars/u/a.jpg');
    expect(img).toHaveAttribute('alt', 'Alice');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  });
  it('T1715 : adresse non https → initiales (jamais d’image externe en clair)', () => {
    const { container } = render(Avatar, { name: 'Alice', url: 'http://evil.example/p.png' });
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('A')).toBeInTheDocument();
  });
});

describe('AvatarEditor', () => {
  const setup = (o: Record<string, unknown> = {}) => {
    const props = { name: 'Alice', url: null as string | null, resize: vi.fn().mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' })), onupload: vi.fn().mockResolvedValue(undefined), onremove: vi.fn().mockResolvedValue(undefined), ...o };
    render(AvatarEditor, props);
    return props;
  };
  it('T1716 : choisir une photo → redimensionnée puis envoyée', async () => {
    const p = setup();
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), file('a.png'));
    await waitFor(() => expect(p.onupload).toHaveBeenCalledTimes(1));
    expect(p.resize).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Photo enregistrée');
  });
  it('T1717 : mauvais format → message, rien n’est envoyé', async () => {
    const p = setup();
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), file('a.gif', 'image/gif'), { applyAccept: false });
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG, PNG ou WebP/);
    expect(p.onupload).not.toHaveBeenCalled();
  });
  it('T1718 : échec d’envoi → message d’erreur', async () => {
    setup({ onupload: vi.fn().mockRejectedValue(new Error('x')) });
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), file());
    expect(await screen.findByRole('alert')).toHaveTextContent(/Envoi impossible/);
  });
  it('T1719 : « Retirer la photo » seulement s’il y en a une', async () => {
    const none = setup();
    expect(screen.queryByRole('button', { name: 'Retirer la photo' })).toBeNull();
    expect(none.onremove).not.toHaveBeenCalled();
  });
  it('T1720 : retirer la photo', async () => {
    const p = setup({ url: 'https://x.supabase.co/storage/v1/object/public/avatars/u/a.jpg' });
    await userEvent.click(screen.getByRole('button', { name: 'Retirer la photo' }));
    expect(p.onremove).toHaveBeenCalledTimes(1);
  });
});
