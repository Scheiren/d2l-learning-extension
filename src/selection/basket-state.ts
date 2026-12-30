export interface BasketItem {
  id: string;
  label: string;
}

type BasketListener = (items: BasketItem[]) => void;

export class FormulaBasketController {
  private items: BasketItem[] = [];
  private listeners = new Set<BasketListener>();
  private readonly maxItems: number;

  constructor(maxItems = 8) {
    this.maxItems = maxItems;
  }

  list(): BasketItem[] {
    return [...this.items];
  }

  has(id: string): boolean {
    return this.items.some((i) => i.id === id);
  }

  toggle(item: BasketItem): BasketItem[] {
    if (this.has(item.id)) {
      this.items = this.items.filter((i) => i.id !== item.id);
    } else if (this.items.length < this.maxItems) {
      this.items = [...this.items, item];
    }
    this.emit();
    return this.list();
  }

  remove(id: string): BasketItem[] {
    this.items = this.items.filter((i) => i.id !== id);
    this.emit();
    return this.list();
  }

  clear(): void {
    this.items = [];
    this.emit();
  }

  subscribe(fn: BasketListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const snapshot = this.list();
    this.listeners.forEach((fn) => fn(snapshot));
  }
}
