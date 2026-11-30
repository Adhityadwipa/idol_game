// Format angka & uang per bahasa (₩ fiktif).
import type { Locale } from '@/i18n';

export function formatMoney(locale: Locale, n: number): string {
  const neg = n < 0;
  const a = Math.abs(n);
  let s: string;
  if (locale === 'ko') {
    s = a >= 1e8 ? `${(a / 1e8).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억` : a >= 1e4 ? `${Math.round(a / 1e4).toLocaleString('ko-KR')}만` : `${Math.round(a)}`;
  } else if (locale === 'en') {
    s = a >= 1e9 ? `${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${Math.round(a / 1e3)}K` : `${Math.round(a)}`;
  } else {
    s = a >= 1e9 ? `${(a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M` : a >= 1e6 ? `${(a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt` : a >= 1e3 ? `${Math.round(a / 1e3)} rb` : `${Math.round(a)}`;
  }
  return `${neg ? '−' : ''}₩${s}`;
}

export function formatNum(locale: Locale, n: number): string {
  const a = Math.round(n);
  const tag = locale === 'id' ? 'id-ID' : locale === 'ko' ? 'ko-KR' : 'en-US';
  if (Math.abs(a) >= 1e6) return `${(a / 1e6).toLocaleString(tag, { maximumFractionDigits: 1 })}${locale === 'id' ? ' jt' : 'M'}`;
  if (Math.abs(a) >= 1e4) return `${(a / 1e3).toLocaleString(tag, { maximumFractionDigits: 1 })}${locale === 'id' ? ' rb' : 'K'}`;
  return a.toLocaleString(tag);
}
