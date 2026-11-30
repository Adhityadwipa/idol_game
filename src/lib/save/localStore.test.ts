import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createLocalStore } from './localStore';

describe('save lokal (IndexedDB)', () => {
  it('menyimpan, membaca, mendaftar, dan menghapus slot', async () => {
    const store = createLocalStore();
    await store.put({ slot: 1, userId: 'u', savedAt: 1, version: 1, data: { week: 3 } });
    await store.put({ slot: 2, userId: 'u', savedAt: 2, version: 1, data: { week: 9 } });
    await store.put({ slot: 1, userId: 'other', savedAt: 3, version: 1, data: {} });
    expect((await store.get<{ week: number }>('u', 1))?.data.week).toBe(3);
    expect((await store.list('u')).map((r) => r.slot)).toEqual([1, 2]);
    await store.remove('u', 1);
    expect(await store.get('u', 1)).toBeNull();
    expect(await store.list('u')).toHaveLength(1);
  });
});
