import { HttpException } from '@nestjs/common';

/** Rolling-window counter. In memory, so it suits one API instance; use Redis before running several. */
export class Budget {
  private readonly used = new Map<string, { at: number; amount: number }[]>();

  constructor(private readonly limit: number, private readonly windowMs: number) {}

  private recent(key: string, now: number) {
    const entries = (this.used.get(key) ?? []).filter((e) => now - e.at < this.windowMs);
    if (entries.length) this.used.set(key, entries);
    else this.used.delete(key);
    return entries;
  }

  total(key: string, now = Date.now()) {
    return this.recent(key, now).reduce((sum, e) => sum + e.amount, 0);
  }

  add(key: string, amount = 1, now = Date.now()) {
    if (this.used.size > 10_000) for (const k of [...this.used.keys()]) this.recent(k, now);
    this.used.set(key, [...this.recent(key, now), { at: now, amount }]);
  }

  /** Refuses with 429 if this would pass the limit. */
  check(key: string, amount: number, message: string, now = Date.now()) {
    if (this.total(key, now) + amount > this.limit) throw new HttpException(message, 429);
  }

  clear(key: string) {
    this.used.delete(key);
  }
}
