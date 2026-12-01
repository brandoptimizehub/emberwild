// The satchel: eight hotbar slots of stacked items, one of them selected in hand.
import { HOTBAR_SLOTS, STACK_MAX } from '../config.js';
import { ITEMS } from './items.js';

export class Inventory {
  constructor() {
    /** @type {({id: string, n: number, life?: number} | null)[]} */
    this.slots = new Array(HOTBAR_SLOTS).fill(null);
    this.selected = 0;
  }

  /** How many of `id` the satchel holds in all. */
  count(id) {
    let total = 0;
    for (const s of this.slots) if (s && s.id === id) total += s.n;
    return total;
  }

  /** Add up to `n` of `id`; returns how many did not fit. Tools never stack. */
  add(id, n = 1) {
    const stacks = ITEMS[id].kind !== 'tool';
    if (stacks) {
      for (const s of this.slots) {
        if (n <= 0) break;
        if (s && s.id === id && s.n < STACK_MAX) {
          const put = Math.min(n, STACK_MAX - s.n);
          s.n += put;
          n -= put;
        }
      }
    }
    for (let i = 0; i < this.slots.length && n > 0; i += 1) {
      if (this.slots[i]) continue;
      const put = stacks ? Math.min(n, STACK_MAX) : 1;
      this.slots[i] = { id, n: put };
      n -= put;
    }
    return n;
  }

  /** Remove `n` of `id` from any stacks; returns true when all were there. */
  take(id, n = 1) {
    if (this.count(id) < n) return false;
    for (let i = this.slots.length - 1; i >= 0 && n > 0; i -= 1) {
      const s = this.slots[i];
      if (!s || s.id !== id) continue;
      const got = Math.min(n, s.n);
      s.n -= got;
      n -= got;
      if (s.n <= 0) this.slots[i] = null;
    }
    return true;
  }

  /** The slot in hand, or null. */
  get held() {
    return this.slots[this.selected];
  }

  /** Spend one of the held stack. */
  useHeld() {
    const s = this.held;
    if (!s) return;
    s.n -= 1;
    if (s.n <= 0) this.slots[this.selected] = null;
  }

  /** Whether one more of `id` would fit somewhere. */
  hasRoom(id) {
    return this.slots.some((s) => !s || (s.id === id && ITEMS[id].kind !== 'tool' && s.n < STACK_MAX));
  }
}
