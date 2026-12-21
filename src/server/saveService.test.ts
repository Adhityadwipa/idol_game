import { describe, expect, it } from 'vitest';
import { player } from '@/engine/core';
import { createMemoryRepo } from './memoryRepo';
import { createSaveService, isPlausibleState, rateLimited, ServiceError } from './saveService';

describe('layanan save server (Fase 4)', () => {
  it('membuat save, menerapkan aksi di server, menolak aksi tidak valid', async () => {
    let t = 1_000_000;
    const svc = createSaveService(createMemoryRepo(() => t), () => t);
    const s = await svc.create('u1', 1, 'Cloud Ent', '#4FA3FF', 9);
    expect(player(s).name).toBe('Cloud Ent');
    const bad = await svc.act('u1', 1, { type: 'take_loan', amount: -5 });
    expect(bad.error?.key).toBe('err.invalid');
    const ok = await svc.act('u1', 1, { type: 'recruit', channel: 'open_audition' });
    expect(ok.error).toBeUndefined();
    t += 2000;
    const wk = await svc.act('u1', 1, { type: 'advance_week' });
    expect(wk.report?.week).toBe(1);
    expect((await svc.list('u1'))[0]!.week).toBe(2);
    // pengguna lain tidak bisa mengakses
    await expect(svc.load('u2', 1)).rejects.toBeInstanceOf(ServiceError);
  });

  it('warisan dihitung dari simpanan lama di server; simpanan lama tetap utuh', async () => {
    const repo = createMemoryRepo(() => 0);
    const svc = createSaveService(repo, () => 0);
    const old = await svc.create('u', 1, 'Lama', '#FF6FA8', 3);
    const plain = await svc.create('u', 2, 'Baru', '#FF6FA8', 4, 1);
    expect(plain.hub?.legacy).toBeUndefined(); // belum setahun
    await repo.upsert('u', 1, { ...old, week: 60 });
    const next = await svc.create('u', 2, 'Baru', '#FF6FA8', 4, 1);
    expect(player(next).money).toBeGreaterThan(player(plain).money);
    expect((await svc.load('u', 1)).state.week).toBe(60);
  });

  it('snapshot harian + rollback maksimal 7 hari', async () => {
    let t = 0;
    const svc = createSaveService(createMemoryRepo(() => t), () => t);
    await svc.create('u', 1, 'A', '#FF6FA8', 1);
    for (let d = 1; d <= 9; d++) {
      t = d * 24 * 3600 * 1000 + d * 5000;
      await svc.act('u', 1, { type: 'advance_week' });
    }
    const snaps = await svc.snapshots('u', 1);
    expect(snaps.length).toBe(7);
    const target = snaps[2]!;
    const back = await svc.rollback('u', 1, target.id);
    expect(back.week).toBe(target.week);
  });

  it('progres offline: +5 stamina per 30 menit', async () => {
    let t = 0;
    const svc = createSaveService(createMemoryRepo(() => t), () => t);
    await svc.create('u', 1, 'A', '#FF6FA8', 3);
    await svc.act('u', 1, { type: 'recruit', channel: 'open_audition' });
    const st = await svc.load('u', 1);
    const cand = st.state.candidates[0]!;
    await svc.act('u', 1, { type: 'sign_candidate', idol_id: cand });
    t += 2 * 3600 * 1000; // 2 jam
    const { offline } = await svc.load('u', 1);
    expect(offline?.stamina).toBe(20);
  });

  it('rate limit advance-week 2/detik', () => {
    expect(rateLimited('rl', 0)).toBe(false);
    expect(rateLimited('rl', 10)).toBe(false);
    expect(rateLimited('rl', 20)).toBe(true);
    expect(rateLimited('rl', 1500)).toBe(false);
  });

  it('impor save lokal hanya ke slot kosong & menolak state palsu', async () => {
    const svc = createSaveService(createMemoryRepo());
    const s = await svc.create('a', 1, 'Lokal', '#FF6FA8', 4);
    const svc2 = createSaveService(createMemoryRepo());
    await svc2.create('b', 2, 'Akun', '#FF6FA8', 5);
    const imported = await svc2.importLocal('b', [
      { slot: 1, state: s },
      { slot: 2, state: s },
      { slot: 3, state: { hacked: true } as never },
    ]);
    expect(imported).toEqual([1]);
    expect(isPlausibleState({ version: 1 })).toBe(false);
  });
});
