import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import TabsHost from './fixtures/TabsHost.svelte';

const setup = (o: Record<string, unknown> = {}) => {
  const onchange = vi.fn();
  render(TabsHost, { sports: ['chess'], onchange, ...o });
  return onchange;
};

describe('SportTabs : onglets Échecs / Poker avec case « afficher »', () => {
  it('T2094 : deux onglets, Échecs actif au départ, une case par onglet reflétant les sports cochés', () => {
    setup({ sports: ['chess'] });
    expect(screen.getByRole('tab', { name: 'Échecs' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Poker' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('checkbox', { name: 'Afficher Échecs sur le site' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Afficher Poker sur le site' })).not.toBeChecked();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('contenu chess');
  });
  it('T2095 : changer d’onglet change le contenu', async () => {
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Poker' }));
    expect(screen.getByRole('tab', { name: 'Poker' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('contenu poker');
  });
  it('T2096 : cocher Poker envoie la liste complète dans l’ordre canonique', async () => {
    const onchange = setup({ sports: ['chess'] });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Afficher Poker sur le site' }));
    expect(onchange).toHaveBeenCalledWith(['chess', 'poker']);
  });
  it('T2097 : on ne peut pas décocher le dernier sport ; avec deux sports, on peut en décocher un', async () => {
    const onchange = setup({ sports: ['chess'] });
    const only = screen.getByRole('checkbox', { name: 'Afficher Échecs sur le site' });
    expect(only).toBeDisabled();
    await userEvent.click(only);
    expect(onchange).not.toHaveBeenCalled();
  });
  it('T2098 : deux sports cochés : décocher Échecs → [poker]', async () => {
    const onchange = setup({ sports: ['chess', 'poker'] });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Afficher Échecs sur le site' }));
    expect(onchange).toHaveBeenCalledWith(['poker']);
  });
  it('T2099 : onglet non coché : message d’information ; compte suspendu : cases désactivées', () => {
    setup({ sports: ['chess'], disabled: true });
    for (const c of screen.getAllByRole('checkbox')) expect(c).toBeDisabled();
  });
  it('T2099b : onglet Poker non coché affiche la note « pas affiché sur le site »', async () => {
    setup({ sports: ['chess'] });
    await userEvent.click(screen.getByRole('tab', { name: 'Poker' }));
    expect(screen.getByText(/n’est pas affiché sur le site/)).toBeInTheDocument();
  });
});

describe('SportTabs : icône du sport (E2d3)', () => {
  it('T2120 : chaque onglet a une icône décorative ; le nom accessible reste le nom du sport', () => {
    setup();
    for (const id of ['chess', 'poker']) {
      const tab = screen.getByRole('tab', { name: id === 'chess' ? 'Échecs' : 'Poker' });
      const icon = tab.querySelector(`[data-sport-icon="${id}"]`);
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    }
  });
});
