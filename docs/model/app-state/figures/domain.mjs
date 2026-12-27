// ドメインモデルの図。型と項目は宣言から取り出し、項目が指す型へ線を引く。
import { graph, sheet, color, wrap } from './draw.mjs';
import { fields, leaves } from './model.mjs';

const targetOf = (type) => type.replace(/^List<|>$|\?$/g, '').replace(/^List<|>$/g, '');
export const readable = (type) => (type.startsWith('List<') ? `${targetOf(type)}…` : type.endsWith('?') ? `${targetOf(type)}？` : type);
const plain = { Int: '整数', Decimal: '小数', String: '文字', Bool: 'はい・いいえ' };
const say = (type) => Object.entries(plain).reduce((t, [from, to]) => t.replace(from, to), readable(type));

// 種類が多い時は、始めの3つと数だけを書く
const wrapCases = (measure, cases, width) =>
  cases.length > 12 ? [`${cases.slice(0, 3).join('｜')}｜…`, `全部で${cases.length}種類`]
    : cases.reduce((ls, c) => (ls.length && measure(`${ls.at(-1)}｜${c}`, 12, 400) <= width ? [...ls.slice(0, -1), `${ls.at(-1)}｜${c}`] : [...ls, c]), []).map((l, i) => (i ? `｜${l}` : l));

const linesOf = (measure, types, name, width) => {
  const type = types.get(name);
  const body = type.kind === 'record' ? fields(types, name).map((f) => (f.name === f.type ? f.name : `${f.name}：${say(f.type)}`))
    : type.kind === 'sum' ? wrapCases(measure, type.cases, width)
      : [say(type.of)];
  return [{ tone: 'name', words: name, name }, ...body.map((words) => ({ tone: 'field', words }))];
};

const referencesOf = (types, name) => {
  const type = types.get(name);
  return type.kind === 'record' ? fields(types, name).map((f) => targetOf(f.type)) : type.kind === 'sum' ? type.cases : [];
};

export const domainPlan = (types, show) => {
  const missing = show.filter((n) => !types.has(n));
  if (missing.length) throw new Error(`モデルにない型: ${missing.join('、')}`);
  const edges = show.flatMap((from) => [...new Set(referencesOf(types, from))].filter((to) => show.includes(to) && to !== from).map((to) => ({ from, to })));
  const referred = [...new Set(show.flatMap((n) => referencesOf(types, n)))];
  const hidden = referred.filter((n) => !show.includes(n) && types.has(n) && types.get(n).kind !== 'unit');
  return { edges, hidden };
};

const explain = (types, name) => {
  const type = types.get(name);
  return type.kind === 'sum' ? `${name}＝${leaves(types, name).length > 9 ? `${leaves(types, name).length}種類` : type.cases.join('｜')}` : type.kind === 'value' ? `${name}＝${say(type.of)}` : name;
};

export const domainSheet = async (measure, types, { title, show, focus = [], notes = [], layout, width = 200 }) => {
  const plan = domainPlan(types, show);
  const nodes = show.map((id) => ({ id, lines: linesOf(measure, types, id, width), look: focus.includes(id) ? { fill: color.accentSoft, stroke: color.accent } : {} }));
  const content = await graph(measure, { nodes, edges: plan.edges, layout });
  const foot = plan.hidden.length ? [`図に出していない型：${plan.hidden.map((n) => explain(types, n)).join('、')}`] : [];
  return { ...sheet(measure, { title, notes: [...notes, ...foot], content }), plan };
};
