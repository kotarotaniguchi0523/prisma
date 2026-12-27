// 1回なぞってから保存されるまで。言葉は、モデルの答えの中に本当にある組み合わせだけを使う。
import { color, graph, sheet } from './draw.mjs';

const pick = (rows, from, op) => {
  const row = rows.find((r) => r.from.type === from && r.op.type === op && r.next);
  if (!row) throw new Error(`モデルにない動き: ${from} で ${op}`);
  return row;
};

export const flowSheet = async (measure, { touch, knitting, saving }) => {
  const lift = pick(touch, '線を引いている', 'ペンが離れた');
  const trace = pick(knitting, '記号を描く', '目をなぞる');
  const save = pick(saving, '保存済み', '直した');
  const saved = pick(saving, '保存している', '書けた');
  const step = (id, name, note, look) => ({ id, minWidth: 240, lines: [{ tone: 'name', words: name }, ...note.map((words) => ({ tone: 'field', words }))], look });
  const nodes = [
    step('touch', 'ペンと指（土台）', [`${lift.from.type} → ${lift.next.type}`], { fill: color.soft }),
    step('find', '線が通った目を探す', ['配置とゲージ比率から求める'], {}),
    step('tool', '棒針の道具', [`${trace.from.type}：${trace.op.type}`], { fill: color.accentSoft, stroke: color.accent }),
    step('domain', '棒針のドメイン', [`${trace.owner.処理}`], { fill: color.accentSoft, stroke: color.accent }),
    step('history', '取り消しと保存（土台）', [`${save.from.type} → ${save.next.type}`], { fill: color.soft }),
    step('file', 'ファイル（Swift モジュール）', ['ファイルへ書く'], { dash: true }),
  ];
  const edges = [
    { from: 'touch', to: 'find', label: [lift.effect] },
    { from: 'find', to: 'tool', label: [trace.op.type] },
    { from: 'tool', to: 'domain', label: [trace.effect] },
    { from: 'domain', to: 'history', label: [save.op.type] },
    { from: 'history', to: 'file', label: ['新しい版'] },
    { from: 'file', to: 'history', label: [saved.op.type] },
  ];
  const content = await graph(measure, { nodes, edges });
  return sheet(measure, { title: '1回なぞってから保存されるまで', content, notes: ['灰色は、どの技法でも同じ土台。青は、棒針だけのもの。かぎ針とタティングでは、青の所が入れ替わる。'] });
};
