// 図とモデルの食い違いを探す。
import { brokenNumbers, unmatched } from './decisions.mjs';
import { leaves, readBehaviors, readOwed, readUndecided } from './model.mjs';
import { statePlans } from './plans.mjs';
import { wireframes } from './wire.mjs';

const unique = (xs) => [...new Set(xs)];
const keyOf = (r) => `${r.from.type}${r.from.count ?? ''} で ${r.op.type}${r.op.count ?? ''} → ${r.next.type}`;

// 元の表が、モデルの状態と操作を全部通しているか
const tables = {
  screens: ['画面', '画面の操作'], touch: ['触れ方', '起きたこと'], saving: ['保存', '保存のできごと'], exporting: ['書き出しの状態', '書き出しの操作'],
};
const toolTables = { knitting: ['していること', '棒針の操作'], crochet: ['していること', 'かぎ針の操作'], tatting: ['していること', 'タティングの操作'] };

const missingRows = (types, rows, [state, op], name) => [
  ...leaves(types, state).filter((s) => !rows.some((r) => r.from.type === s)).map((s) => `${name}: 表にない状態 ${s}`),
  ...leaves(types, op).filter((o) => !rows.some((r) => r.op.type === o)).map((o) => `${name}: 表にない操作 ${o}`),
];

// 図に出した移り変わりを集めると、モデルの答えとちょうど同じになるか
const missingLines = (sheets, transitions) => unique(Object.values(statePlans).map((p) => p.rows)).flatMap((table) => {
  const plans = Object.entries(statePlans).filter(([, p]) => p.rows === table).map(([key]) => sheets.find((s) => s.name === `state-${key}`).sheet.plan);
  const shown = new Set(plans.flatMap((p) => {
    const states = new Set(p.nodes.map((n) => n.id));
    const visible = (r) => states.has(r.from.type) || p.nodes.some((n) => n.id === '編集画面');
    return [...p.kept, ...p.inside.filter(visible), ...p.exiting.filter(visible), ...p.noted.filter(visible),
      ...transitions[table].filter((r) => !r.ignored && p.globals.some((g) => g.op === r.op.type))].map(keyOf);
  }));
  const model = new Set(transitions[table].filter((r) => r.next && !r.ignored).map(keyOf));
  return [...[...model].filter((k) => !shown.has(k)).map((k) => `${table}: 図にない移り変わり ${k}`), ...[...shown].filter((k) => !model.has(k)).map((k) => `${table}: モデルにない線 ${k}`)];
});

// 操作はどれも、どこかの画面の部品から起こせるか
const fromOutside = ['開けた', '作り終えた', '失敗した']; // 人が押すのではなく、終わったことの知らせ
const unplaced = (transitions) => unique(Object.values(wireframes).flatMap((w) => w.model)).flatMap((table) => {
  const known = unique(transitions[table].map((r) => r.op.type));
  const placed = Object.values(wireframes).filter((w) => w.model.includes(table)).flatMap((w) => w.parts.flatMap(([, , ops]) => ops));
  return known.filter((op) => !placed.includes(op) && !fromOutside.includes(op)).map((op) => `画面のスケッチにない操作: ${op}`);
});
const strayParts = (transitions) => Object.values(wireframes).flatMap((w) => {
  const known = new Set(w.model.concat(w.model.includes('screens') ? [] : ['screens']).flatMap((t) => transitions[t].map((r) => r.op.type)));
  return w.parts.flatMap(([, , ops]) => ops).filter((op) => !known.has(op)).map((op) => `${w.title}: モデルにない操作 ${op}`);
});

// 直しを受け持つと書いたドメインの処理が、本当にあるか
const strayOwners = (transitions, files) => Object.keys(toolTables).flatMap((table) => {
  const real = new Set(readBehaviors(files[table]).map((b) => b.name));
  return unique(transitions[table].map((r) => r.owner?.処理).filter(Boolean)).filter((n) => !real.has(n)).map((n) => `ドメインにない処理: ${n}`);
});

// 本体のない behavior には「未定」か「外で実装する」のどちらかが書いてあるか。答えのない実例は、未定の behavior のものか
const unmarked = (files) => Object.values(files).flatMap((list) => {
  const undecided = new Set(readUndecided(list).map((u) => u.behavior).filter(Boolean));
  const empty = readBehaviors(list).filter((b) => !b.hasBody);
  return [
    ...empty.filter((b) => !undecided.has(b.name) && b.name !== 'ファイルへ書く').map((b) => `未定とも外の実装とも書いていない: ${b.name}`),
    ...readOwed(list).filter((o) => !undecided.has(o.behavior) && !readUndecided([o.file]).length).map((o) => `答えのない実例に、未定の印がない: ${o.behavior}`),
  ];
});

export const check = ({ transitions, types, toolTypes, files, sheets }) => [
  ...Object.entries(tables).flatMap(([t, pair]) => missingRows(types.appState, transitions[t], pair, t)),
  ...Object.entries(toolTables).flatMap(([t, pair]) => missingRows(toolTypes[t], transitions[t], pair, t)),
  ...missingLines(sheets, transitions),
  ...unplaced(transitions), ...strayParts(transitions),
  ...strayOwners(transitions, files), ...unmarked(files),
  ...brokenNumbers(), ...unmatched(Object.values(files).flatMap(readUndecided)),
];
