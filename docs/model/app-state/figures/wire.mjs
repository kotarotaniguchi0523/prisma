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
const polar = (cx, cy, r, turn) => ({ x: cx + r * Math.cos(turn * 2 * Math.PI), y: cy - r * Math.sin(turn * 2 * Math.PI) });
const round = (x) => Math.round(x * 10) / 10;
const each = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');

// アプリと同じ絵のボタン。pad は、浮かべた台。keys は [絵の名前, 印] の並びで、'|' は区切り
const KEY = 22;
const drawKeys = (icons) => {
  const icon = (name, x, y, look = {}) => `<path d="${icons[name]}" transform="translate(${x + 4} ${y + 4}) scale(0.583)" fill="none" stroke="${look.stroke ?? color.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  const wide = (item) => (item === '|' ? 7 : item.wide ?? KEY);
  const width = (items) => items.reduce((sum, item) => sum + wide(item), 8);
  const pad = (x, y, items) => items.reduce(({ at, body }, item) => ({
    at: at + wide(item),
    body: body + (item === '|' ? line(at + 3, y + 6, at + 3, y + 24)
      : (item.on ? `<rect x="${at}" y="${y + 4}" width="${wide(item)}" height="${KEY}" rx="6" fill="${item.main ? color.accent : color.accentSoft}"/>` : '')
        + (item.icon ? icon(item.icon, at, y + 4, { stroke: item.main ? '#ffffff' : item.on ? color.accent : color.ink }) : mid(at + wide(item) / 2, y + 19, item.words, { size: item.size ?? 11, weight: item.on ? 700 : 400, fill: item.on ? color.accent : color.ink }))),
  }), { at: x + 4, body: rect(x, y, width(items), 30, { r: 9, stroke: color.line }) }).body;
  return { icon, pad, middle: (y, items) => pad((W - width(items)) / 2, y, items) };
};
const key = (icon, look = {}) => ({ icon, ...look });
const word = (words, look = {}) => ({ words, wide: words.length * 11 + 12, ...look });
const number = (n) => [key('引く'), word(String(n), { wide: 20 }), key('足す')];
const desk = (inside) => `<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${color.soft}" stroke="${color.ink}" stroke-width="1.5"/>${inside}`;

// 上に浮かべる台。先に書いた図が、いま見ている図
const top = ({ pad }, work, [seen, ...others]) => pad(12, 10, [key('一覧'), word(work)]) + pad(148, 10, [seen, ...others].map((c) => word(c, { on: c === seen })).concat([key('足す')]))
  + pad(302, 10, [key('全体')]) + pad(336, 10, [key('取り消し'), key('やり直し'), '|', key('設定'), key('渡す')])
  + badge(12, 10, 1) + badge(148, 10, 8) + badge(302, 10, 9) + badge(436, 10, 2);
const chartPart = ['8', '作品の中の図', ['図を選ぶ', '図を足す']];

// === 棒針の図 ===

const cell = 20;
const grid = { x: 148, floor: 268 };
const mark = (x, y) => `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="none" stroke="${color.warn}" stroke-width="2"/>`;

// cells は、下の段から、右の目から並ぶ
// covers は、上に浮かべた台や番号の場所。そこに隠れる記号は描かない
const knitChart = (cells, { row: picked, range, marks = [], covers = [] } = {}) => {
  const cols = cells[0].length;
  const at = (col, row) => ({ x: grid.x + (cols - col) * cell, y: grid.floor - row * cell });
  const chosen = (col, row) => picked === row || (range && col >= range.from && col <= range.to && row >= range.low && row <= range.high);
  return cells.flatMap((line, r) => line.map((symbol, c) => {
    if (symbol === '　') return '';
    const { x, y } = at(c + 1, r + 1);
    const plain = symbol === '｜';
    const hidden = covers.some((c) => x < c.x + c.w && x + cell > c.x && y < c.y + c.h && y + cell > c.y);
    return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${chosen(c + 1, r + 1) ? color.accentSoft : color.paper}" stroke="${color.grid}"/>${hidden ? '' : mid(x + cell / 2, y + 15, symbol, { size: plain ? 11 : 13, fill: plain ? color.line : color.ink })}`;
  })).join('')
    + cells.map((_, r) => mid(grid.x + cols * cell + 12, at(1, r + 1).y + 14, String(r + 1), { size: 10, fill: picked === r + 1 ? color.accent : color.quiet, weight: picked === r + 1 ? 700 : 400 })).join('')
    + marks.map(({ col, row }) => { const p = at(col, row); return mark(p.x, p.y); }).join('');
};

// 台に並ぶのは、囲む、よく使う記号、記号の全部
const dock = ({ middle }, held) => middle(294, [key('囲む', { on: held === '囲む' }), '|', ...['｜', '－', '○', '人', '入'].map((words) => ({ words, wide: 26, size: 14, on: held === words })), key('全部')]) + badge(136, 294, 3);
const knitBase = (keys, held, cells, look) => desk(knitChart(cells, look) + top(keys, '春のセーター', ['袖', '身頃']) + (held ? dock(keys, held) : ''));

const crafts = (held) => each(3, (i) => rect(152 + i * 50, 42, 44, 34, { r: 7, stroke: i === held ? color.accent : color.line, w: i === held ? 2 : 1 }))
  + each(3, (i) => line(160 + i * 12, 48, 160 + i * 12, 70)) + each(3, (i) => line(158, 50 + i * 9, 190, 50 + i * 9))
  + each(12, (i) => { const a = polar(224, 59, 4, i / 12), b = polar(224, 59, 13, i / 12); return line(round(a.x), round(a.y), round(b.x), round(b.y), { stroke: color.ink }); })
  + each(5, (i) => line(274, 69, 262 + i * 6, 52, { stroke: color.ink }));

const sketches = {
  list: {
    title: '作品一覧',
    draw: ({ keys }) => desk(rect(20, 30, 126, 96, { stroke: color.line, r: 8 }) + keys.icon('足す', 72, 67, { stroke: color.accent }) + badge(20, 30, 1)
      + ['春のセーター', 'なわ編みのマフラー'].map((n, i) => rect(160 + i * 140, 30, 126, 96, { stroke: color.line, r: 8 }) + rect(180 + i * 140, 44, 86, 68, { fill: color.soft }) + mid(223 + i * 140, 82, '図の絵', { fill: color.quiet, size: 10 }) + mid(223 + i * 140, 142, n)).join('')
      + badge(160, 30, 2) + keys.pad(404, 292, [key('ごみ箱')]) + badge(404, 292, 4) + rect(12, 4, 424, 18, { fill: color.warnSoft, stroke: color.warn }) + say(22, 17, '困った時だけ出す知らせ', { size: 10 }) + badge(436, 13, 3)),
    parts: [['1', '新しい作品', ['新しく作る']], ['2', '作品', ['作品を選ぶ']], ['3', '開けなかった時の知らせ', ['開けなかった']], ['4', '最近消した作品を見て、元に戻す', []]],
    model: ['screens'],
  },
  start: {
    title: '新しい作品',
    draw: ({ keys }) => desk(keys.pad(12, 10, [key('閉じる')]) + badge(52, 10, 1) + keys.pad(406, 10, [key('決める', { on: true, main: true })]) + badge(400, 10, 2)
      + crafts(0) + badge(152, 42, 3) + rect(144, 86, 160, 24, { stroke: color.line, r: 8 }) + mid(224, 102, '名前のない作品', { fill: color.quiet })
      + keys.pad(120, 118, [key('幅'), ...number(40)]) + keys.pad(234, 118, [key('高さ'), ...number(30)])
      + each(13, (i) => line(144 + i * 13.3, 158, 144 + i * 13.3, 270)) + each(13, (i) => line(144, 158 + i * 9.33, 304, 158 + i * 9.33)) + rect(144, 158, 160, 112, { r: 0, fill: 'none', stroke: color.ink, w: 1.5 }) + mid(224, 280, '選んだ大きさの見本', { fill: color.quiet, size: 10 })),
    parts: [['1', 'やめる', ['閉じる']], ['2', '作り始める', ['作り始める']], ['3', '編み方。棒針、かぎ針の円、かぎ針の平ら', []]],
    model: ['screens'],
  },
  another: {
    title: '新しい図（同じ作品に足す時）',
    draw: ({ keys }) => desk(keys.pad(12, 10, [key('閉じる')]) + badge(52, 10, 1) + keys.pad(406, 10, [key('決める', { on: true, main: true })]) + badge(400, 10, 2)
      + crafts(0) + badge(152, 42, 3) + rect(144, 86, 160, 24, { stroke: color.line, r: 8 }) + mid(224, 102, 'えりぐり')
      + keys.pad(120, 118, [key('幅'), ...number(40)]) + keys.pad(234, 118, [key('高さ'), ...number(30)])
      + rect(144, 158, 160, 112, { r: 0, stroke: color.ink, w: 1.5 }) + mid(224, 216, '選んだ大きさの見本', { fill: color.quiet, size: 10 }) + keys.pad(208, 292, [key('反転')]) + mid(224, 284, 'いまの図を反転して足す', { fill: color.quiet, size: 10 })),
    parts: [['1', 'やめる', ['閉じる']], ['2', '図を作る', ['図を作る']], ['3', '編み方。棒針、かぎ針の円、かぎ針の平ら', []]],
    model: ['screens'],
  },
  fresh: {
    title: '棒針の編集画面：新しい図を開いた時',
    draw: ({ square, keys }) => knitBase(keys, '', square) + keys.pad(10, 294, [key('左端'), key('右端', { on: true }), ...number(2), '|', ...number(1), '|', ...number(4), key('減らす'), key('平ら'), key('取り消し'), key('閉じる'), key('切る')]) + badge(14, 290, 7) + badge(376, 290, 6),
    parts: [['7', '端の数字。2-1-4 の順に並ぶ', ['数字を足す', '立てる目数を選ぶ', '端を選ぶ']], ['6', '形を決めずに描く', ['やめる']]],
    model: ['knitting'],
  },
  knit: {
    title: '棒針の編集画面：段を選んだ時',
    draw: ({ square, sentences, keys }) => knitBase(keys, '－', square, { row: 4, covers: [{ x: 110, y: 104, w: 228, h: 62 }] }) + rect(110, 104, 228, 62, { r: 9, stroke: color.line }) + mid(224, 122, sentences[3], { size: 10 })
      + ['下へ', '上へ', '段を足す', '段を消す', '表と裏', '閉じる'].map((name, i) => keys.icon(name, 150 + i * 25, 134)).join('') + badge(110, 104, 7) + badge(148, 258, 5) + badge(grid.x + square[0].length * cell + 28, 218, 6),
    parts: [['1', '一覧へ戻る', ['閉じる']], ['2', '取り消し、設定、書き出し', ['設定を開く', '書き出しを開く']],
      ['3', '囲む、よく使う記号。右端の印で、記号の全部と、糸の色、下書き、端、大きさ', ['記号を選ぶ', '糸を選ぶ', '下書きを選ぶ', '囲むを選ぶ', '端を選ぶ']],
      ['5', '編み図。ペンで', ['目をなぞる', '線を描く', '目を囲む', '置き先に触れる', '切れた印に触れる']], ['6', '段の番号', ['段に触れる']],
      ['7', '選んだ段', ['段を差し込む', '段を消す', '見方を選ぶ']], chartPart, ['9', '図の全体を見る', []]],
    model: ['screens', 'knitting'],
  },
  range: {
    title: '棒針の編集画面：範囲を選んだ時',
    draw: ({ square, keys }) => knitBase(keys, '－', square, { range: { from: 2, to: 5, low: 2, high: 3 }, covers: [{ x: 170, y: 140, w: 148, h: 30 }, { x: grid.x + (square[0].length - 5) * cell - 35, y: grid.floor - 3 * cell - 29, w: 18, h: 18 }] }) + keys.pad(170, 140, [key('写す'), key('くり返す'), key('反転'), key('残す'), key('消しゴム'), '|', key('閉じる')]) + badge(166, 140, 7)
      + `<circle cx="${grid.x + (square[0].length - 5) * cell - 7}" cy="${grid.floor - 3 * cell - 7}" r="7" fill="${color.accent}" stroke="${color.paper}" stroke-width="2"/>` + badge(grid.x + (square[0].length - 5) * cell - 26, grid.floor - 3 * cell - 20, 5),
    parts: [['5', '囲んだ中から引くと動く。角の丸から引くと、そこまでくり返す', ['置き先に触れる', 'くり返す']], ['7', '選んだ範囲', ['動かし始める', 'くり返す', '左右を反転させる', '表目に戻す', 'やめる']]],
    model: ['knitting'],
  },
  edge: {
    title: '棒針の編集画面：端を作っている時',
    draw: ({ cut, cutRows, keys }) => knitBase(keys, '', cut, { marks: cutRows.map((row) => ({ row, col: cut[row - 1].findIndex((c) => c !== '　') + 1 })) }) + keys.pad(10, 294, [key('右端', { on: true }), ...number(2), '|', ...number(1), '|', ...number(2), key('減らす'), key('平ら'), word('2-1-2', { on: true }), key('取り消し'), key('閉じる'), key('切る', { on: true, main: true })]) + badge(14, 290, 7) + badge(150, 150, 5),
    parts: [['5', '減らす段を、ペンで上下へずらす', ['減らす段をずらす']], ['7', '端の数字', ['数字を足す', '数字を1つ戻す', '立てる目数を選ぶ', '端を決める']]],
    model: ['knitting'],
  },
  size: {
    title: '棒針の編集画面：図の大きさを変えている時',
    draw: ({ square, keys }) => {
      const cols = square[0].length;
      const grown = [...each(3, (i) => each(square.length + 2, (r) => `${grid.x - (i + 1) * cell},${grid.floor - (r + 1) * cell} `)).trim().split(' '), ...each(2, (r) => each(cols, (i) => `${grid.x + i * cell},${grid.floor - (square.length + r + 1) * cell} `)).trim().split(' ')];
      return knitBase(keys, '', square) + grown.map((p) => p.split(',').map(Number)).map(([x, y]) => rect(x, y, cell, cell, { r: 0, fill: color.accentSoft })).join('')
        + keys.pad(48, 294, [key('左へ広げる', { on: true }), key('右へ広げる'), '|', key('幅'), ...number(17), '|', key('高さ'), ...number(11), '|', key('閉じる'), key('決める', { on: true, main: true })]) + badge(48, 290, 7) + badge(grid.x - 3 * cell, grid.floor - (square.length + 2) * cell, 5);
    },
    parts: [['5', '決める前に見える、広がる所', []], ['7', '図の大きさ。左上の角の印か、記号の全部から開く', ['大きさを選ぶ', '大きさを合わせる', '大きさを決める', 'やめる']]],
    model: ['knitting'],
  },
  torn: {
    title: '棒針の編集画面：切れた所を見ている時',
    draw: ({ cut, torn, keys }) => {
      const at = torn.at(-1);
      const x = Math.min(330, grid.x + (cut[0].length - at.col) * cell - 30);
      const y = grid.floor - at.row * cell - 40;
      return knitBase(keys, '－', cut, { marks: [at] }) + keys.pad(x, y, [word('入', { wide: 24 }), word('→', { wide: 16 }), word('｜', { wide: 24, on: true }), '|', key('閉じる')]) + badge(x, y, 7);
    },
    parts: [['7', '切れた所。表目に決めるか、台の記号でなぞり直す', ['切れた所を表目に決める', '記号を選ぶ', 'やめる']]],
    model: ['knitting'],
  },
};

// === かぎ針 ===

const rounds = (cx, cy) => [[6, 24], [12, 50], [18, 78]].map(([n, r]) => `<circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="none" stroke="${color.grid}"/>` + each(n, (i) => { const p = polar(cx, cy, r, (i + 0.5) / n); return mid(round(p.x), round(p.y) + 4, '×', { size: 13 }); })).join('');

// 台に並ぶのは、棒針と同じ、囲む、消しゴム、よく使う記号、記号の全部
const hookDock = ({ middle }) => middle(294, [key('囲む'), key('消しゴム'), '|', ...['○', '●', '×', 'T', '下', '長'].map((words) => ({ words, wide: 26, size: 14, on: words === '×' })), key('全部')]) + badge(108, 294, 3);
const hookTop = ({ pad }) => pad(12, 10, [key('一覧'), word('コースター')]) + pad(120, 10, [key('足す')]) + pad(268, 10, [key('一周')]) + pad(302, 10, [key('全体')]) + pad(336, 10, [key('取り消し'), key('やり直し'), '|', key('設定'), key('渡す')])
  + badge(12, 10, 1) + badge(120, 10, 8) + badge(268, 10, 5) + badge(302, 10, 9) + badge(436, 10, 2);
const crochet = {
  title: 'かぎ針の編集画面',
  draw: ({ keys }) => desk(`<circle cx="224" cy="172" r="106" fill="${color.paper}" stroke="${color.line}"/>` + rounds(224, 172) + mid(224, 177, '○', { size: 14 }) + badge(300, 240, 4)
    + `<circle cx="224" cy="172" r="88" fill="none" stroke="${color.accent}" stroke-opacity="0.16" stroke-width="20"/>` + mid(352, 90, '3', { size: 10, fill: color.accent }) + mid(352, 118, '2', { size: 10, fill: color.quiet }) + mid(352, 146, '1', { size: 10, fill: color.quiet }) + badge(368, 86, 6)
    + keys.pad(174, 52, [key('下へ'), key('上へ'), '|', key('段を足す'), key('積む'), key('段を消す'), key('らせん'), key('返す'), key('立ち上がり'), '|', key('閉じる')]) + badge(174, 52, 7)
    + hookTop(keys) + hookDock(keys)),
  parts: [chartPart, ['3', '台。囲む、消す、よく使う記号、記号の全部', ['記号を選ぶ', '囲むを選ぶ', '消しゴムを選ぶ', '糸を選ぶ', '下書きを選ぶ']],
    ['4', '編み図。ペンで', ['目の頭をなぞる', '目を囲む', '目をこする', '線を描く']], ['5', '1周に入る同じ模様の数（円だけ）', ['模様の数を選ぶ']], ['6', '段の番号', ['段に触れる']],
    ['7', '選んだ目か段のそばに出る台', ['すくい方を替える', '足を下げる', '鎖の数を決める', 'くり返す', '足元を引く', '目を消す', '段を差し込む', '上へ積む', '段を消す', '閉じ方を選ぶ', '数え方を選ぶ', 'やめる']]],
  model: ['crochet'],
};

// === タティング ===

// 根元から外へ伸びるリングと、となりのリングまでのチェイン。1つめだけに目数を書く
const lace = { x: 224, y: 176, inner: 46, outer: 92, folds: 6 };
const laceAt = (r, turn) => { const p = polar(lace.x, lace.y, r, turn); return `${round(p.x)} ${round(p.y)}`; };
const laceFold = (i, { ring, chain }) => {
  const turn = 0.25 - i / lace.folds, next = turn - 1 / lace.folds;
  return `<path d="M${laceAt(lace.inner, turn)}C${laceAt(66, turn + 0.133)} ${laceAt(96, turn + 0.088)} ${laceAt(lace.outer, turn)}C${laceAt(96, turn - 0.088)} ${laceAt(66, turn - 0.133)} ${laceAt(lace.inner, turn)}" fill="none" stroke="${ring}" stroke-width="2"/>`
    + `<path d="M${laceAt(lace.inner, turn)}Q${laceAt(22, (turn + next) / 2)} ${laceAt(lace.inner, next)}" fill="none" stroke="${chain}" stroke-width="2"/>`
    + `<circle cx="${laceAt(75, turn - 0.083).replace(' ', '" cy="')}" r="3" fill="${color.ink}"/>`;
};
const tatting = {
  title: 'タティングの編集画面',
  draw: ({ keys }) => desk(`<circle cx="${lace.x}" cy="${lace.y}" r="110" fill="${color.paper}" stroke="${color.line}"/>`
    + each(lace.folds, (i) => laceFold(i, { ring: i === 0 ? color.accent : color.ink, chain: color.ink })) + mid(212, 118, '5', { size: 10 }) + mid(236, 118, '5', { size: 10 }) + mid(256, 158, '8', { size: 10 }) + badge(306, 250, 4)
    + keys.pad(130, 46, [word('5', { wide: 22, on: true }), word('5', { wide: 22 }), '|', ...number(5), '|', key('前へ'), key('後へ'), key('表と裏'), key('リングとチェイン'), key('スプリットリング'), key('消しゴム'), key('閉じる')]) + badge(130, 46, 7)
    + keys.pad(12, 10, [key('一覧'), word('ドイリー')]) + keys.pad(120, 10, [key('足す')]) + keys.pad(236, 10, [key('一周'), key('次の周')]) + keys.pad(302, 10, [key('全体')]) + keys.pad(336, 10, [key('取り消し'), key('やり直し'), '|', key('設定'), key('渡す')])
    + badge(12, 10, 1) + badge(120, 10, 8) + badge(236, 10, 5) + badge(302, 10, 9) + badge(436, 10, 2)
    + keys.middle(294, [key('囲む'), key('消しゴム'), '|', word('ふつう', { on: true }), word('つなぐ'), word('長い'), key('全部')]) + badge(118, 294, 3)),
  parts: [chartPart, ['3', '台。囲む、消す、線に触れた時に付くピコとビーズとジョセフィンノット、右端の印で糸の色と下書き', ['付ける物を選ぶ', '囲むを選ぶ', '消しゴムを選ぶ', '糸を選ぶ', '下書きを選ぶ']],
    ['4', '図。ペンで', ['線を引く', '部品を囲む', '部品をこする', 'ピコをこする', '下書きの線を描く']], ['5', 'いま描いている周に並ぶ同じ模様の数と、次の周', ['模様の数を選ぶ', '次の周を選ぶ']],
    ['7', '選んだリングやチェインのそばに出る台。目数は、図の数字に触れても選べる', ['区間を選ぶ', '目数を決める', '前に作る', '後に作る', '面を選ぶ', 'リングとチェインを替える', 'リングを分けるか戻す', 'モックリングにするか戻す', '飾りの数を決める', '部品を消す', 'やめる']],
    ['7', '選んだ物の丸と、中から引いた時', ['線をつまむ', '選んだ物を動かす']]],
  model: ['tatting'],
};

const settings = {
  title: '作品の設定',
  draw: ({ keys }) => desk(keys.pad(406, 10, [key('決める', { on: true, main: true })]) + badge(400, 10, 1)
    + ['春のセーター', '袖'].map((n, i) => rect(124, 50 + i * 36, 200, 26, { stroke: color.line, r: 8 }) + say(134, 67 + i * 36, n)).join('')
    + rect(124, 132, 32, 24, { r: 0, stroke: color.ink, w: 1.5 }) + line(140, 138, 140, 150, { stroke: color.ink, w: 1.5 }) + keys.pad(170, 129, [key('高さ'), ...number(75)]) + keys.pad(276, 129, [key('印')])
    + button(124, 180, 70, '袖を消す') + button(202, 180, 122, '春のセーターを消す')
    + say(60, 246, 'かぎ針では、立ち上がりの鎖を1目と数えるかも、ここで選ぶ', { fill: color.quiet })),
  parts: [['1', '編集画面へ戻る。直したことは、すぐに入っている', ['閉じる']]],
  model: ['screens'],
};

const exporting = {
  title: '書き出し画面',
  draw: ({ keys }) => desk(keys.pad(12, 10, [key('閉じる')]) + badge(52, 10, 1) + keys.pad(406, 10, [key('渡す', { on: true, main: true })]) + badge(400, 10, 3)
    + keys.pad(96, 50, [word('PDF', { on: true }), word('PNG'), word('SVG')]) + badge(96, 50, 2) + keys.pad(246, 50, [key('数字', { on: true }), key('説明', { on: true }), key('文章', { on: true })]) + keys.pad(332, 50, [key('一覧')])
    + rect(110, 96, 228, 224, { r: 0, stroke: color.line }) + mid(224, 116, '袖', { weight: 700 }) + each(8, (r) => each(8, (c) => `<rect x="${160 + c * 16}" y="${128 + r * 16}" width="16" height="16" fill="${color.paper}" stroke="${color.grid}"/>`)) + mid(224, 280, '紙の見本', { fill: color.quiet, size: 10 })),
  parts: [['1', '編集画面へ戻る', ['閉じる']], ['2', '形式', ['形式に触れる']], ['3', '作って、そのまま共有画面へ渡す', ['作る', 'やめる', '共有画面へ渡す']]],
  model: ['screens', 'exporting'],
};

export const wireframes = { ...sketches, crochet, tatting, settings, exporting };

// icons は、app/ui/icons.contract の絵の表
export const wireSheet = (measure, sleeve, icons, { title, draw, parts }) =>
  sheet(measure, { title, content: { width: W, height: H, body: draw({ ...sleeve, keys: drawKeys(icons) }) }, notes: parts.map(([n, part, ops]) => `${n}　${part}${ops.length ? `：${ops.join('、')}` : ''}`) });
