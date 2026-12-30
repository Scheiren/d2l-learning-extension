import { describe, expect, it } from 'vitest';
import { FormulaBasketController } from '../../src/selection/basket-state';

describe('3-Mode Formula Group Basket Controller', () => {
  it('toggles formulas in/out of the group basket and enforces max capacity of 8', () => {
    const basket = new FormulaBasketController();
    expect(basket.list()).toHaveLength(0);

    basket.toggle({ id: 'eq-1', label: 'L(w) = 3w^2 - 4w + 2' });
    basket.toggle({ id: 'eq-2', label: "L'(w) = 6w - 4" });
    expect(basket.list().map((i) => i.id)).toEqual(['eq-1', 'eq-2']);
    expect(basket.has('eq-1')).toBe(true);

    // Toggle again removes eq-1
    basket.toggle({ id: 'eq-1', label: 'L(w)' });
    expect(basket.has('eq-1')).toBe(false);
    expect(basket.list().map((i) => i.id)).toEqual(['eq-2']);

    for (let i = 3; i <= 12; i++) {
      basket.toggle({ id: `eq-${i}`, label: `f_${i}(x)` });
    }
    expect(basket.list()).toHaveLength(8);

    basket.clear();
    expect(basket.list()).toHaveLength(0);
  });
});
