// 状態遷移図。線は1本も手で書かない。モデルの答えを、図に描く形へまとめるだけ。
import { graph, sheet, color } from './draw.mjs';

const unique = (xs) => [...new Set(xs)];
const by = (xs, key) => xs.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) ?? []), x]), new Map());

// どの状態からでもできて、行き先がいつも同じ操作
export const globalOps = (rows) =>
  [...by(rows, (r) => r.op.type)].filter(([, rs]) => rs.every((r) => r.next) && unique(rs.map((r) => r.next.type)).length === 1)
    .map(([op, rs]) => ({ op, to: rs[0].next.type }));

// 図に出ている内容を、もう一度「状態、操作、行き先」に戻せる形で持つ
export const arrange = (rows, { exits = [], alias = {}, only, order = [], noted: isNoted = () => false, labelsOf, effects = false } = {}) => {
  const nameOf = (s) => alias[s] ?? s;
  const wordsOf = (r) => `${r.op.type}${effects && r.effect ? `［${r.effect}］` : ''}`;
  const done = rows.filter((r) => r.next && !r.ignored);
  const globals = globalOps(rows);
  const isGlobal = (r) => globals.some((g) => g.op === r.op.type);
  const rest = done.filter((r) => !isGlobal(r));
  const inside = rest.filter((r) => nameOf(r.from.type) === nameOf(r.next.type));
  const between = rest.filter((r) => nameOf(r.from.type) !== nameOf(r.next.type));
  const noted = between.filter(isNoted);
  const exiting = between.filter((r) => exits.some((e) => e.op === r.op.type && e.to === r.next.type && (!e.from || e.from.includes(r.from.type))));
  const drawn = between.filter((r) => !noted.includes(r) && !exiting.includes(r));
  const states = unique(rows.map((r) => nameOf(r.from.type))).filter((s) => !only || only.includes(s))
    .toSorted((a, b) => (order.includes(a) ? order.indexOf(a) : order.length) - (order.includes(b) ? order.indexOf(b) : order.length));
  const kept = drawn.filter((r) => states.includes(nameOf(r.from.type)) && states.includes(nameOf(r.next.type)));
  const edges = [...by(kept, (r) => `${nameOf(r.from.type)}>${nameOf(r.next.type)}`)].map(([key, rs]) => {
    const [from, to] = key.split('>');
    return { from, to, label: labelsOf ? labelsOf(rs, wordsOf) : unique(rs.map(wordsOf)), rows: rs };
  });
  const nodes = states.map((s) => ({
    id: s,
    entries: globals.filter((g) => nameOf(g.to) === s).map((g) => g.op),
    acts: unique(inside.filter((r) => nameOf(r.from.type) === s).map(wordsOf)),
    leaves: [...by(exiting.filter((r) => nameOf(r.from.type) === s), (r) => r.next.type)].map(([to, rs]) => ({ to, ops: unique(rs.map((r) => r.op.type)) })),
  }));
  return { nodes, edges, globals, inside, exiting, noted, drawn, kept };
};

const perLine = (words, count) => words.reduce((ls, w) => (ls.at(-1)?.length < count ? [...ls.slice(0, -1), [...ls.at(-1), w]] : [...ls, [w]]), []).map((l) => l.join('、'));

export const stateSheet = async (measure, { title, notes, rows, details = {}, perRow = 2, layout, ...how }) => {
  const plan = arrange(rows, how);
  const nodes = plan.nodes.map((n) => ({
    id: n.id,
    lines: [
      { tone: 'name', words: n.id, name: n.id },
      ...(details[n.id] ?? []).map((words) => ({ tone: 'exit', words })),
      ...perLine(n.entries, perRow).map((w, i) => ({ tone: 'entry', words: `${i ? '　 ' : '▶ '}${w}` })),
      ...perLine(n.acts, perRow).map((w, i) => ({ tone: 'act', words: `${i ? '　 ' : '⟳ '}${w}` })),
      ...n.leaves.flatMap(({ to, ops }) => perLine(ops, perRow).map((w, i, all) => ({ tone: 'exit', words: i === all.length - 1 ? `${w} → ${to}` : `${w}、` }))),
    ],
    look: { fill: n.entries.length ? color.accentSoft : color.soft },
  }));
  const content = await graph(measure, { nodes, edges: plan.edges, layout });
  return { ...sheet(measure, { title, notes, content }), plan };
};
