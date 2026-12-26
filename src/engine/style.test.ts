import { expect, it } from 'vitest';
import { makeup } from '@/data/catalog';
import { makeRng } from './core';
import { generateIdol } from './idol';
import { equipMakeup, grantItem } from './style';
import { newGame } from './world';

it('aksesori: topi, kacamata, dan jepit dipakai bersamaan; jenis yang sama saling mengganti', () => {
  const s = newGame({ seed: 7, agencyName: 'T' });
  const i = generateIdol(s, makeRng(1), { quality: 0.5 });
  i.agency_id = s.player_agency_id;
  s.idols[i.id] = i;
  const first = (type: string, skip = 0) => makeup().filter((m) => m.type === type)[skip]!.id;
  const [hat, hat2, glasses, pin, lip] = [first('Headwear'), first('Headwear', 5), first('Eyewear'), first('Hairpin'), first('Lip')];
  for (const id of [hat, hat2, glasses, pin, lip]) grantItem(s, id);
  equipMakeup(s, i.id, [hat, glasses, pin, lip, hat2]);
  expect([...i.equipped_makeup_ids!].sort()).toEqual([hat2, glasses, pin, lip].sort());
  expect(i.appearance.makeup).toHaveLength(4);
});
