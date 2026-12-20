'use client';
import type { GameState } from '@/engine';
import { investable, transferChance } from '@/engine/holdings';
import { signingFee } from '@/engine/recruit';
import { useGame } from '@/game/store';
import { Modal, Tag, useGameT } from './kit';

/** Tawarkan trainee ke agensi lain; satu label / agensi yang kita akuisisi lebih mudah menerima. */
export function TransferModal({ s, idolId, onClose }: { s: GameState; idolId: string; onClose: () => void }) {
  const { t, money } = useGameT();
  const dispatch = useGame((x) => x.dispatch);
  const toast = useGame((x) => x.toast);
  const i = s.idols[idolId];
  if (!i) return null;
  const rank = (id: string) => ((s.holdings?.[id] ?? 0) >= 0.51 ? 3 : s.label?.members.includes(id) ? 2 : s.holdings?.[id] ? 1 : 0);
  const list = investable(s).sort((a, b) => rank(b.id) - rank(a.id) || b.relation - a.relation).slice(0, 12);
  const offer = async (aid: string, name: string) => {
    if (!(await dispatch({ type: 'transfer_trainee', idol_id: idolId, agency_id: aid }))) return;
    const moved = useGame.getState().state?.idols[idolId]?.agency_id === aid;
    toast({ key: moved ? 'tr.ok' : 'tr.no', vars: { name: i.stage_name, agency: name }, tone: moved ? 'good' : 'error' });
    if (moved) onClose();
  };
  return (
    <Modal title={t('tr.title', { name: i.stage_name })} onClose={onClose}>
      <p className="mb-2 text-lilac">{t('tr.info', { fee: money(Math.round(signingFee(i.stats) * 0.5)) })}</p>
      <ul className="flex flex-col gap-1" data-testid="tr-list">
        {list.map((a) => {
          const own = s.holdings?.[a.id] ?? 0;
          const blocked = (i.transfer_block?.[a.id] ?? 0) > s.week;
          const pc = Math.round(transferChance(s, idolId, a.id) * 100);
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-2 bg-night/60 p-2">
              <span className="min-w-[8rem] flex-1">
                <b className="block truncate">{a.name}</b>
                <span className="flex flex-wrap gap-1 text-sm">
                  {own >= 0.51 && <Tag tone="gold">{t('inv.majority')}</Tag>}
                  {own > 0 && own < 0.51 && <Tag tone="gold">{t('inv.stake')} {Math.round(own * 100)}%</Tag>}
                  {s.label?.members.includes(a.id) && <Tag tone="pink">{s.label.name}</Tag>}
                  <span className={pc >= 60 ? 'text-mint' : pc >= 30 ? 'text-gold' : 'text-ruby'}>{t('tr.chance', { n: pc })}</span>
                </span>
              </span>
              <button className="px-btn" disabled={blocked} onClick={() => void offer(a.id, a.name)} data-testid="tr-offer">{blocked ? t('tr.blocked') : t('tr.offer')}</button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
