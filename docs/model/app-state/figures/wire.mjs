// 画面のスケッチ。iPad を横に置いた時の並び。番号の付いた部品ごとに、モデルのどの操作を起こすかを書く。
import { color, text, sheet } from './draw.mjs';

const W = 448;
const H = 336;
const rect = (x, y, w, h, look = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${look.r ?? 4}" fill="${look.fill ?? color.paper}" stroke="${look.stroke ?? color.grid}" stroke-width="${look.w ?? 1}"${look.dash ? ' stroke-dasharray="4 3"' : ''}/>`;
const line = (x1, y1, x2, y2, look = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${look.stroke ?? color.grid}" stroke-width="${look.w ?? 1}"${look.dash ? ' stroke-dasharray="4 3"' : ''}/>`;
const say = (x, y, words, look = {}) => text('act', x, y, words, { size: 11, ...look });
const mid = (x, y, words, look = {}) => say(x, y, words, { anchor: 'middle', ...look });
const button = (x, y, w, words, look = {}) => rect(x, y, w, 24, { fill: look.on ? color.accentSoft : color.paper, stroke: look.on ? color.accent : color.line }) + mid(x + w / 2, y + 16, words, look.on ? { weight: 700 } : {});
const badge = (x, y, n) => `<circle cx="${x}" cy="${y}" r="8.5" fill="${color.accent}"/>${mid(x, y + 4, n, { fill: '#ffffff', weight: 700 })}`;
const device = (inside) => `<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${color.soft}" stroke="${color.ink}" stroke-width="1.5"/>${rect(8, 8, W - 16, H - 16, { r: 6, stroke: color.line })}${inside}`;
const each = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');

// 作品の中の図を、番号の順に並べる。先に書いたほうから、見ている図、ほかの図
const topBar = (work, [seen, ...others]) => line(8, 40, W - 8, 40, { stroke: color.line }) + button(14, 12, 44, '一覧')
  + [seen, ...others].map((c, i) => button(84 + i * 46, 12, 42, c, { on: c === seen })).join('') + button(84 + (others.length + 1) * 46, 12, 28, '＋') + badge(84 + (others.length + 1) * 46 + 38, 24, 8)
  + mid(273, 28, work, { weight: 700, size: 11 })
  + button(330, 12, 44, '設定') + button(380, 12, 54, '書き出し') + badge(68, 24, 1) + badge(322, 24, 2);
const chartPart = ['8', '作品の中の図', ['図を選ぶ', '図を足す']];

// === 棒針の図 ===

const cell = 16;
const grid = { x: 176, floor: 206 };
const mark = (x, y) => `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="none" stroke="${color.warn}" stroke-width="2"/>`;

// cells は、下の段から、右の目から並ぶ
const knitChart = (cells, { row: picked, range, marks = [] } = {}) => {
  const cols = cells[0].length;
  const at = (col, row) => ({ x: grid.x + (cols - col) * cell, y: grid.floor - row * cell });
  const chosen = (col, row) => picked === row || (range && col >= range.from && col <= range.to && row >= range.low && row <= range.high);
  return cells.flatMap((line, r) => line.map((symbol, c) => {
    if (symbol === '　') return '';
    const { x, y } = at(c + 1, r + 1);
    const plain = symbol === '｜';
    return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${chosen(c + 1, r + 1) ? color.accentSoft : color.paper}" stroke="${color.grid}"/>${mid(x + cell / 2, y + 12.5, symbol, { size: plain ? 9 : 11, fill: plain ? color.line : color.ink })}`;
  })).join('')
    + cells.map((_, r) => mid(grid.x + cols * cell + 12, at(1, r + 1).y + 12, String(r + 1), { size: 10, fill: picked === r + 1 ? color.accent : color.quiet, weight: picked === r + 1 ? 700 : 400 })).join('')
    + marks.map(({ col, row }) => { const p = at(col, row); return mark(p.x, p.y); }).join('');
};

const tools = (on) => ['記号', '糸の色', '下書き', '囲む', '端'].map((t, i) => button(14, 48 + i * 30, 52, t, { on: t === on })).join('');
const palette = (marks) => rect(74, 48, 62, 146, { stroke: color.line }) + mid(105, 62, '記号', { size: 10, fill: color.quiet })
  + marks.map((s, i) => rect(79 + (i % 2) * 27, 68 + Math.floor(i / 2) * 24, 24, 21) + mid(91 + (i % 2) * 27, 83 + Math.floor(i / 2) * 24, s, { size: 13 })).join('');
const knitMarks = ['｜', '－', '○', '人', '入', '木', 'ℓ', 'V', '●', '⋈'];
const panel = (y, h, body) => rect(14, y, W - 28, h, { stroke: color.line, fill: color.soft }) + body;

const knitBase = (on, cells, look) => device(topBar('春のセーター', ['袖', '身頃']) + tools(on) + palette(knitMarks) + knitChart(cells, look) + badge(66, 48, 3) + badge(136, 48, 4) + badge(168, 134, 5) + badge(426, 62, 6));

const sketches = {
  list: {
    title: '作品一覧',
    draw: () => device(say(20, 32, '作品', { weight: 700, size: 15 }) + button(336, 14, 94, '＋ 新しく作る', { on: true }) + badge(328, 26, 1)
      + ['春のセーター', 'コースター', 'しおり'].map((n, i) => rect(20 + i * 140, 56, 126, 118, { stroke: color.line, r: 6 }) + rect(30 + i * 140, 66, 106, 70, { fill: color.soft }) + mid(83 + i * 140, 105, ['棒針の図 2枚', 'かぎ針の図 1枚', 'タティングの図 1枚'][i], { fill: color.quiet, size: 10 }) + say(30 + i * 140, 153, n, { weight: 700 }) + say(30 + i * 140, 167, ['棒針編み', 'かぎ針編み', 'タティングレース'][i], { size: 10, fill: color.quiet })).join('')
      + badge(20, 56, 2) + rect(20, 292, 408, 26, { fill: color.warnSoft, stroke: color.warn }) + say(30, 309, '「夏の帽子」を開けませんでした') + badge(420, 292, 3)),
    parts: [['1', '新しく作る', ['新しく作る']], ['2', '作品', ['作品を選ぶ']], ['3', '開けなかった時の知らせ', ['開けなかった']]],
    model: ['screens'],
  },
  fresh: {
    title: '新しい作品（棒針を選んだ時）',
    draw: () => device(button(14, 12, 54, 'やめる') + badge(78, 24, 1) + mid(224, 29, '新しい作品', { weight: 700, size: 13 }) + line(8, 42, W - 8, 42, { stroke: color.line })
      + say(60, 78, '技法', { weight: 700 }) + ['棒針編み', 'かぎ針編み', 'タティングレース'].map((t, i) => button(60 + i * 108, 88, 100, t, { on: i === 0 })).join('')
      + say(60, 142, '編み方', { weight: 700 }) + button(60, 152, 100, '往復編み', { on: true }) + button(168, 152, 100, '輪編み')
      + say(60, 206, '作り目', { weight: 700 }) + rect(60, 216, 70, 26, { stroke: color.line }) + mid(95, 233, '60', { size: 13 }) + say(138, 233, '目')
      + button(294, 280, 120, '作り始める', { on: true }) + badge(286, 292, 2)),
    parts: [['1', 'やめる', ['閉じる']], ['2', '作り始める', ['作り始める']]],
    model: ['screens'],
  },
  another: {
    title: '新しい図（同じ作品に足す時）',
    draw: () => device(button(14, 12, 54, 'やめる') + badge(78, 24, 1) + mid(224, 29, '新しい図', { weight: 700, size: 13 }) + line(8, 42, W - 8, 42, { stroke: color.line })
      + say(60, 78, '春のセーター（棒針編み）に足す', { fill: color.quiet })
      + say(60, 110, '図の名前', { weight: 700 }) + rect(60, 120, 200, 26, { stroke: color.line }) + say(70, 137, 'えりぐり')
      + say(60, 174, '編み方', { weight: 700 }) + button(60, 184, 100, '往復編み', { on: true }) + button(168, 184, 100, '輪編み')
      + say(60, 238, '作り目', { weight: 700 }) + rect(60, 248, 70, 26, { stroke: color.line }) + mid(95, 265, '80', { size: 13 }) + say(138, 265, '目')
      + button(294, 280, 120, '図を作る', { on: true }) + badge(286, 292, 2)),
    parts: [['1', 'やめる', ['閉じる']], ['2', '図を作る', ['図を作る']]],
    model: ['screens'],
  },
  start: {
    title: '棒針の編集画面：新しい図を開いた時',
    draw: ({ square }) => knitBase('端', square.slice(0, 1)) + panel(226, 94, say(24, 244, '右の端', { weight: 700, size: 12 }) + button(76, 230, 70, '＋ 数字', { on: true }) + button(154, 230, 80, '左の端へ')
      + button(24, 264, 118, '端に残す目：0目') + button(150, 264, 90, '形を飛ばす') + say(24, 308, '本にある「2-1-4」などの数字を、書いてある順に足していく', { fill: color.quiet }) + badge(424, 226, 7)),
    parts: [['7', '端の数字', ['数字を足す', '立てる目数を選ぶ', '端を選ぶ']], ['7', '形を飛ばす', ['やめる']]],
    model: ['knitting'],
  },
  knit: {
    title: '棒針の編集画面：段を選んだ時',
    draw: ({ square, sentences }) => knitBase('記号', square, { row: 4 }) + panel(226, 94, say(24, 244, sentences[3], { weight: 700, size: 12 }) + say(24, 262, '図では表目でも、裏の段なので手は裏目を編む。図は変えずに、言葉で出す', { fill: color.quiet, size: 10 })
      + button(24, 278, 90, '上に段を足す') + button(122, 278, 70, '段を消す') + button(200, 278, 96, '表裏と向き') + badge(424, 226, 7)),
    parts: [['1', '一覧へ戻る', ['閉じる']], ['2', '設定、書き出し', ['設定を開く', '書き出しを開く']],
      ['3', '道具', ['記号を選ぶ', '糸を選ぶ', '下書きを選ぶ', '囲むを選ぶ', '端を選ぶ']], ['4', '記号パレット', ['記号を選ぶ']],
      ['5', '編み地。ペンで', ['目をなぞる', '線を描く', '目を囲む', '置き先に触れる', '切れた印に触れる']], ['6', '段の番号', ['段に触れる']],
      ['7', '選んだ段', ['段を差し込む', '段を消す', '見方を選ぶ']], chartPart],
    model: ['screens', 'knitting'],
  },
  range: {
    title: '棒針の編集画面：範囲を選んだ時',
    draw: ({ square }) => knitBase('囲む', square, { range: { from: 2, to: 5, low: 2, high: 3 } }) + panel(226, 94, say(24, 244, '4目 × 2段を選んだ', { weight: 700, size: 12 })
      + ['移す', '写す', 'くり返す', '左右反転', '表目に戻す'].map((t, i) => button(24 + i * 78, 258, 72, t)).join('') + say(24, 304, 'くり返す：横 3 回、縦 2 回', { fill: color.quiet }) + badge(424, 226, 7)),
    parts: [['7', '選んだ範囲', ['動かし始める', 'くり返す', '左右を反転させる', '表目に戻す', 'やめる']]],
    model: ['knitting'],
  },
  edge: {
    title: '棒針の編集画面：端を作っている時',
    draw: ({ cut, cutRows }) => knitBase('端', cut, { marks: cutRows.map((row) => ({ row, col: cut[row - 1].findIndex((c) => c !== '　') + 1 })) }) + panel(226, 94, say(24, 244, '右の端', { weight: 700, size: 12 }) + ['2段平', '2-1-2'].map((t, i) => button(76 + i * 62, 230, 56, t, { on: true })).join('') + button(202, 230, 70, '＋ 数字') + button(280, 230, 70, '1つ戻す')
      + button(24, 264, 118, '端に残す目：0目') + button(150, 264, 60, '決める', { on: true }) + say(24, 308, '枠の付いた所が減らす段。ペンでつかんで、上下の段へずらせる', { fill: color.quiet }) + badge(424, 226, 7)),
    parts: [['7', '端の数字', ['数字を足す', '数字を1つ戻す', '立てる目数を選ぶ', '端を決める', '減らす段をずらす']]],
    model: ['knitting'],
  },
  torn: {
    title: '棒針の編集画面：切れた所を見ている時',
    draw: ({ cut, torn }) => knitBase('記号', cut, { marks: torn.slice(-1) }) + panel(226, 94, say(24, 244, `${torn.at(-1).row}段めの右上2目一度は、相手の掛け目が端で切れた`, { weight: 700, size: 12 })
      + button(24, 258, 90, '表目に決める', { on: true }) + say(124, 274, 'ほかの記号にするなら、パレットから選ぶ', { fill: color.quiet }) + badge(424, 226, 7)),
    parts: [['7', '切れた所', ['切れた所を表目に決める', '記号を選ぶ', 'やめる']]],
    model: ['knitting'],
  },
};

// === かぎ針 ===

const polar = (cx, cy, r, turn) => ({ x: cx + r * Math.cos(turn * 2 * Math.PI), y: cy - r * Math.sin(turn * 2 * Math.PI) });
const round = (x) => Math.round(x * 10) / 10;
const rounds = (cx, cy) => [[6, 24], [12, 50], [18, 78]].map(([n, r]) => `<circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="none" stroke="${color.grid}"/>` + each(n, (i) => { const p = polar(cx, cy, r, (i + 0.5) / n); return mid(round(p.x), round(p.y) + 4, '×', { size: 13 }); })).join('');

const crochet = {
  title: 'かぎ針の編集画面（Phase 2）',
  draw: () => device(topBar('コースター', ['1枚め']) + ['記号', '下書き'].map((t, i) => button(14, 48 + i * 30, 52, t, { on: i === 0 })).join('') + palette(['×', 'T', '下', '○', '●', 'V', 'A', '〇'])
    + rounds(268, 140) + mid(268, 145, 'わ', { size: 12 }) + badge(66, 48, 3) + badge(136, 48, 4) + badge(184, 90, 5)
    + panel(240, 80, say(24, 258, 'すくう所', { weight: 700, size: 12 }) + ['頭', '向こう半目', '手前半目', '足', '束', 'わ'].map((t, i) => button([24, 72, 150, 218, 266, 314][i], 268, [42, 72, 62, 42, 42, 42][i], t, { on: i === 0 })).join('') + say(24, 310, '3段め：18目。引き抜いて閉じるか、らせんで続けるかは、まだ決めていない', { fill: color.quiet }) + badge(424, 240, 6))),
  parts: [['3', '道具', ['記号を選ぶ', '下書きを選ぶ']], ['4', '記号パレット', ['記号を選ぶ']],
    ['5', '編み地。ペンで', ['根元から引く', 'ガイドをなぞる', '線を描く', '目に触れる', '段に触れる']],
    ['6', '選んだものの欄', ['すくい方を選ぶ', '根元をつなぎ直す', '少しずらす', '目を消す', '閉じ方を選ぶ', 'やめる']]],
  model: ['crochet'],
};

// === タティング ===

const drop = (cx, cy, r, turn) => `<g transform="translate(${cx} ${cy}) rotate(${turn})"><path d="M0 0C${-r} ${-r * 0.6} ${-r * 0.9} ${-r * 2} 0 ${-r * 2}C${r * 0.9} ${-r * 2} ${r} ${-r * 0.6} 0 0Z" fill="none" stroke="${color.ink}" stroke-width="1.8"/>${[-0.8, 0, 0.8].map((k) => `<circle cx="${k * r}" cy="${-r * 2 + Math.abs(k) * r * 0.9 - 3}" r="3" fill="${color.paper}" stroke="${color.ink}"/>`).join('')}</g>`;
const tatting = {
  title: 'タティングの編集画面（Phase 3）',
  draw: () => device(topBar('しおり', ['1枚め']) + ['線', '下書き'].map((t, i) => button(14, 48 + i * 30, 52, t, { on: i === 0 })).join('')
    + drop(170, 170, 26, 0) + drop(280, 170, 26, 0) + `<path d="M170 170Q225 232 280 170" fill="none" stroke="${color.accent}" stroke-width="2" stroke-dasharray="6 4"/>`
    + mid(170, 104, '3-3-3-3', { size: 10 }) + mid(280, 104, '3-3-3-3', { size: 10 }) + mid(225, 194, '8', { size: 11 }) + say(130, 186, '始まり', { size: 10, fill: color.quiet }) + mid(225, 126, 'つなぐ', { size: 10, fill: color.warn }) + line(197, 132, 252, 132, { stroke: color.warn, dash: true })
    + badge(66, 48, 3) + badge(120, 120, 4)
    + panel(240, 80, say(24, 258, '2つめのリングを選んだ', { weight: 700, size: 12 }) + ['ピコ', 'つなぐ', '目数', '表と裏', '順', '並べる', '消す'].map((t, i) => button(24 + i * 56, 268, 50, t)).join('') + say(24, 310, '3目 ピコ 3目 ピコ 3目 ピコ 3目', { fill: color.quiet }) + badge(424, 240, 5))),
  parts: [['3', '道具', ['線を選ぶ', '下書きを選ぶ']], ['4', '図。ペンで', ['線を引く', '部品に触れる', '相手に触れる']],
    ['5', '選んだ部品の欄', ['形を替える', '形を決める', 'ピコを足す', 'つなぎ始める', '目数を入れ始める', '目数を決める', '面を選ぶ', '順を替える', '中心のまわりに並べる', '部品を消す', 'やめる']]],
  model: ['tatting'],
};

const settings = {
  title: '作品の設定',
  draw: () => device(button(14, 12, 54, '閉じる') + badge(78, 24, 1) + mid(224, 29, '作品の設定', { weight: 700, size: 13 }) + line(8, 42, W - 8, 42, { stroke: color.line })
    + say(60, 78, '名前', { weight: 700 }) + rect(60, 88, 200, 26, { stroke: color.line }) + say(70, 105, '春のセーター')
    + say(60, 146, '1目の縦横の比（見た目だけ。編み地は変わらない）', { weight: 700 }) + rect(60, 156, 70, 26, { stroke: color.line }) + mid(95, 173, '1 : 0.75')
    + say(60, 214, '立ち上がりの鎖を1目と数えるか（かぎ針だけ）', { weight: 700 }) + ['数える', '数えない'].map((t, i) => button(60 + i * 104, 224, 96, t)).join('') + say(60, 270, '選ぶまでは、立ち上がりを置けない。もう編んだ段は変わらない', { size: 11, fill: color.quiet })),
  parts: [['1', '編集画面へ戻る', ['閉じる']]],
  model: ['screens'],
};

const exporting = {
  title: '書き出し画面',
  draw: () => device(button(14, 12, 54, '閉じる') + badge(78, 24, 1) + mid(224, 29, '書き出し', { weight: 700, size: 13 }) + line(8, 42, W - 8, 42, { stroke: color.line })
    + rect(30, 60, 170, 230, { stroke: color.line }) + each(8, (r) => each(8, (c) => `<rect x="${51 + c * 16}" y="${92 + r * 16}" width="16" height="16" fill="${color.paper}" stroke="${color.grid}"/>`)) + mid(115, 80, '袖', { weight: 700 }) + mid(115, 262, '仕上がりの見本', { fill: color.quiet, size: 10 })
    + say(230, 78, '形式', { weight: 700 }) + ['PDF', 'PNG', 'SVG'].map((t, i) => button(230 + i * 64, 88, 58, t, { on: i === 0 })).join('') + badge(222, 88, 2)
    + rect(230, 130, 190, 74, { stroke: color.warn, fill: color.warnSoft, dash: true }) + say(240, 150, '未定', { weight: 700, fill: color.warn }) + say(240, 166, '図のほかに入れるもの') + say(240, 181, '大きな図の分け方') + say(240, 196, '1枚だけか、全部の図か')
    + button(230, 232, 90, 'ファイルを作る', { on: true }) + button(330, 232, 90, '渡す') + badge(222, 244, 3) + badge(420, 232, 4)),
  parts: [['1', '編集画面へ戻る', ['閉じる']], ['2', '形式', ['形式に触れる']], ['3', '作る、途中でやめる', ['作る', 'やめる']], ['4', '共有画面へ', ['共有画面へ渡す']]],
  model: ['screens', 'exporting'],
};

export const wireframes = { ...sketches, crochet, tatting, settings, exporting };

export const wireSheet = (measure, sleeve, { title, draw, parts }) =>
  sheet(measure, { title, content: { width: W, height: H, body: draw(sleeve) }, notes: parts.map(([n, part, ops]) => `${n}　${part}：${ops.join('、')}`) });
