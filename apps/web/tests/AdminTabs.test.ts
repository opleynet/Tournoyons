import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import AdminTabs from '../src/lib/components/AdminTabs.svelte';

describe('AdminTabs', () => {
  it('T990 : deux sous-onglets, Utilisateurs et Imports tournois', () => {
    render(AdminTabs, { path: '/admin/utilisateurs' });
    const nav = screen.getByRole('navigation', { name: 'Administration' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Utilisateurs' })).toHaveAttribute('href', '/admin/utilisateurs');
    expect(screen.getByRole('link', { name: 'Imports tournois' })).toHaveAttribute('href', '/admin/imports-tournois');
  });
  it('T991 : l’onglet courant est marqué', () => {
    render(AdminTabs, { path: '/admin/imports-tournois' });
    expect(screen.getByRole('link', { name: 'Imports tournois' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Utilisateurs' })).not.toHaveAttribute('aria-current');
  });
});
