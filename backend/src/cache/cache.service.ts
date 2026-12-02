/**
 * Cache used for report responses. Everything depends on this interface only, so the
 * in-memory version below can be swapped for Redis (shared between API instances)
 * without touching the callers.
 */
export interface CacheService {
  get<T>(key: string): T | undefined;
  /** Stores a value for `ttlSeconds`; `tags` let a group of entries be dropped together. */
  set<T>(key: string, value: T, ttlSeconds: number, tags?: string[]): void;
  del(key: string): void;
  delByTag(tag: string): void;
  clear(): void;
}

interface Entry {
  value: unknown;
  expiresAt: number;
  tags: string[];
}

/**
 * Bounded in-process cache: entries expire after their TTL, and the least recently used
 * entry is dropped when `maxEntries` is reached, so memory cannot grow without limit.
 */
export class MemoryCache implements CacheService {
  private readonly entries = new Map<string, Entry>();
  private readonly tagIndex = new Map<string, Set<string>>();

  constructor(
    private readonly maxEntries = 500,
    private readonly now: () => number = Date.now
  ) {}

  get<T>(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.del(key);
      return undefined;
    }
    // Re-insert so the Map order is least to most recently used.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlSeconds: number, tags: string[] = []) {
    this.del(key);
    while (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value as string;
      this.del(oldest);
    }
    this.entries.set(key, { value, expiresAt: this.now() + ttlSeconds * 1000, tags });
    for (const tag of tags) {
      if (!this.tagIndex.has(tag)) this.tagIndex.set(tag, new Set());
      this.tagIndex.get(tag)!.add(key);
    }
  }

  del(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    for (const tag of entry.tags) {
      const keys = this.tagIndex.get(tag);
      keys?.delete(key);
      if (keys && keys.size === 0) this.tagIndex.delete(tag);
    }
  }

  delByTag(tag: string) {
    for (const key of [...(this.tagIndex.get(tag) ?? [])]) this.del(key);
  }

  clear() {
    this.entries.clear();
    this.tagIndex.clear();
  }
}

export const cache: CacheService = new MemoryCache();

export interface Cached<T> {
  value: T;
  cached: boolean;
  generated_at: string;
}

/** Returns the cached value, or runs `load`, stores the result and returns it. */
export const remember = async <T>(
  key: string,
  options: { ttlSeconds: number; tags: string[]; fresh?: boolean },
  load: () => Promise<T>
): Promise<Cached<T>> => {
  if (!options.fresh) {
    const hit = cache.get<{ value: T; generated_at: string }>(key);
    if (hit) return { ...hit, cached: true };
  }
  const stored = { value: await load(), generated_at: new Date().toISOString() };
  cache.set(key, stored, options.ttlSeconds, options.tags);
  return { ...stored, cached: false };
};
