import { MemoryCache, remember, cache } from '../../src/cache/cache.service';

describe('MemoryCache', () => {
  it('returns a value until its time to live is over', () => {
    let now = 1_000_000;
    const c = new MemoryCache(10, () => now);
    c.set('a', 1, 60);
    expect(c.get('a')).toBe(1);
    now += 59_000;
    expect(c.get('a')).toBe(1);
    now += 1_000;
    expect(c.get('a')).toBeUndefined();
  });

  it('drops the least recently used entry when full', () => {
    const c = new MemoryCache(3);
    c.set('a', 1, 60);
    c.set('b', 2, 60);
    c.set('c', 3, 60);
    c.get('a'); // a is now the most recently used
    c.set('d', 4, 60); // evicts b
    expect(c.get('b')).toBeUndefined();
    expect([c.get('a'), c.get('c'), c.get('d')]).toEqual([1, 3, 4]);
  });

  it('never holds more than its limit', () => {
    const c = new MemoryCache(5);
    for (let i = 0; i < 50; i += 1) c.set(`k${i}`, i, 60);
    const present = Array.from({ length: 50 }, (_, i) => c.get(`k${i}`)).filter(
      (value) => value !== undefined
    );
    expect(present).toHaveLength(5);
  });

  it('drops every entry that carries a tag', () => {
    const c = new MemoryCache();
    c.set('x', 1, 60, ['outlet:1', 'all']);
    c.set('y', 2, 60, ['outlet:2', 'all']);
    c.set('z', 3, 60, ['outlet:1']);
    c.delByTag('outlet:1');
    expect([c.get('x'), c.get('y'), c.get('z')]).toEqual([undefined, 2, undefined]);
    c.delByTag('all');
    expect(c.get('y')).toBeUndefined();
  });

  it('replaces a value stored again under the same key', () => {
    const c = new MemoryCache();
    c.set('k', 'old', 60, ['t']);
    c.set('k', 'new', 60, ['t']);
    expect(c.get('k')).toBe('new');
    c.delByTag('t');
    expect(c.get('k')).toBeUndefined();
  });
});

describe('remember', () => {
  beforeEach(() => cache.clear());

  it('loads once, then serves the stored answer', async () => {
    const load = jest.fn().mockResolvedValue({ n: 1 });
    const first = await remember('k', { ttlSeconds: 60, tags: [] }, load);
    const second = await remember('k', { ttlSeconds: 60, tags: [] }, load);
    expect(load).toHaveBeenCalledTimes(1);
    expect(first).toMatchObject({ value: { n: 1 }, cached: false });
    expect(second).toMatchObject({ value: { n: 1 }, cached: true });
    expect(second.generated_at).toBe(first.generated_at);
  });

  it('recomputes and refills the cache when asked for fresh data', async () => {
    const load = jest.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new');
    await remember('k', { ttlSeconds: 60, tags: [] }, load);
    const fresh = await remember('k', { ttlSeconds: 60, tags: [], fresh: true }, load);
    expect(fresh).toMatchObject({ value: 'new', cached: false });
    const after = await remember('k', { ttlSeconds: 60, tags: [] }, load);
    expect(after).toMatchObject({ value: 'new', cached: true });
  });
});
