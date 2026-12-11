// Shared English-mode helpers (keeps internal Japanese route/speaker IDs intact for logic).

const ROUTE_MAP = {
  '': '',
  'calibration': 'calibration',
  '本編': 'Main Route',
  '本編ルート': 'Main Route',
  '本編ラム': 'Main: Ram',
  '本編：True': 'Main: True',
  '本編：エミリアVer.': 'Main: Emilia Ver.',
  '本編：エルザ': 'Main: Elsa',
  '本編：オットーver.': 'Main: Otto Ver.',
  '本編：フェリス': 'Main: Ferris',
  '本編：ベアトリス': 'Main: Beatrice',
  '本編：ペトラVer.': 'Main: Petra Ver.',
  '本編：ミミVer.': 'Main: Mimi Ver.',
  '本編：ユリウスVer.': 'Main: Julius Ver.',
  '本編：ラインハルト': 'Main: Reinhard',
  '本編：ラムVer.': 'Main: Ram Ver.',
  '本編：リカードver.': 'Main: Ricardo Ver.',
  '本編：ヴィルヘルムVer.': 'Main: Wilhelm Ver.',
  '本編：共通': 'Main: Common',
  '本編：姉妹Ver.': 'Main: Sisters Ver.',
  '本編：姉妹・ペトラ共通Ver.': 'Main: Sisters & Petra Common Ver.',
  '本編：真エンディング': 'Main: True Ending',
  'ベアトリスルート': 'Beatrice Route',
  'ラムルート': 'Ram Route',
  'レムルート': 'Rem Route',
  '第15話Aルート': 'Episode 15A Route',
  '第15話Bルート': 'Episode 15B Route',
  'IFルート：Coming soon...': 'IF Route: Coming soon...',
  'IFルート：アナスタシア': 'IF Route: Anastasia',
  'IFルート：オットー': 'IF Route: Otto',
  'IFルート：クルシュ': 'IF Route: Crusch',
  'IFルート：パーティ': 'IF Route: Party',
  'IFルート：パーティ アナスタシアver.': 'IF Route: Party (Anastasia Ver.)',
  'IFルート：パーティ プリシラver.': 'IF Route: Party (Priscilla Ver.)',
  'IFルート：フェルト': 'IF Route: Felt',
  'IFルート：プリシラ': 'IF Route: Priscilla',
  'IFルート：ペトラ': 'IF Route: Petra',
  'IFルート：ミミ': 'IF Route: Mimi',
  'IFルート：ユリウス': 'IF Route: Julius',
  'IFルート：ラインハルト': 'IF Route: Reinhard',
  'IFルート：ラム': 'IF Route: Ram',
  'IFルート：ロズワール': 'IF Route: Roswaal',
  'IFルート：ヴィルヘルム': 'IF Route: Wilhelm',
  'IFルート：共通': 'IF Route: Common',
  'IFルート：姉妹': 'IF Route: Sisters',
  'IFルート：姉妹・ペトラ共通': 'IF Route: Sisters & Petra Common',
  'IFルート：監獄王': 'IF Route: Prison King',
};

export function routeLabel(r, { stripMainPrefix = false } = {}) {
  if (!r) return '';
  if (stripMainPrefix && r === '本編') return '';
  const en = ROUTE_MAP[r];
  if (en != null) return stripMainPrefix ? en.replace(/^Main:\s*/, '') : en;
  return stripMainPrefix ? r.replace(/^本編：/, '') : r;
}

export const isMainRoute = r => !r || r === '本編' || r === 'Main Route' || r.startsWith('本編') || r.startsWith('Main:');
export const isMainRoot = r => r === '本編' || r === '本編ルート' || r === 'Main Route';
