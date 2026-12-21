import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import SportIcon from '../src/lib/components/SportIcon.svelte';

describe('SportIcon', () => {
  it('T2121 : une icône par sport, décorative, taille réglable', () => {
    const a = render(SportIcon, { sport: 'chess', size: 28 });
    const svg = a.container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('data-sport-icon', 'chess');
    expect(svg.getAttribute('width')).toBe('28');
    const b = render(SportIcon, { sport: 'poker' });
    expect(b.container.querySelector('svg')).toHaveAttribute('data-sport-icon', 'poker');
  });
  it('T2122 : sport inconnu : rien d’affiché', () => {
    const { container } = render(SportIcon, { sport: 'golf' });
    expect(container.querySelector('svg')).toBeNull();
  });
});
