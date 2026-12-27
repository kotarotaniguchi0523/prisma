// 図を描く部品。文字の幅は実際の字形で測り、箱と線の位置は ELK に任せる。
import ELK from 'elkjs';

const elk = new ELK();

export const color = {
  ink: '#22262b', quiet: '#5d6570', line: '#7b8490', paper: '#ffffff',
  box: '#ffffff', soft: '#eef3f8', accent: '#1f5fa8', accentSoft: '#e3eefb', warn: '#a5480f', warnSoft: '#fdf0e6', grid: '#d8dee6',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const tones = {
  name: { size: 15, weight: 700, fill: color.ink, step: 22 },
  entry: { size: 12, weight: 500, fill: color.accent, step: 17 },
  act: { size: 12, weight: 400, fill: color.ink, step: 17 },
  exit: { size: 12, weight: 400, fill: color.quiet, step: 17 },
  field: { size: 12, weight: 400, fill: color.ink, step: 17 },
  label: { size: 12, weight: 500, fill: color.ink, step: 16 },
  title: { size: 17, weight: 700, fill: color.ink, step: 24 },
  note: { size: 12, weight: 400, fill: color.quiet, step: 18 },
};

export const text = (tone, x, y, words, extra = {}) => {
  const t = { ...tones[tone], ...extra };
  return `<text x="${x}" y="${y}" font-size="${t.size}" font-weight="${t.weight}" fill="${t.fill}"${t.anchor ? ` text-anchor="${t.anchor}"` : ''}${t.name ? ` data-name="${esc(t.name)}"` : ''}>${esc(words)}</text>`;
};

// 決めた幅で折り返す。読点と「、」の後で切れるなら、そこで切る
export const wrap = (measure, tone, words, width) => {
  const { size, weight } = tones[tone];
  const step = (lines, char) => {
    const last = lines.at(-1);
    return measure(last + char, size, weight) <= width ? [...lines.slice(0, -1), last + char] : [...lines, char];
  };
  const noStart = /^[、。）」：ー]/;
  return [...words].reduce(step, ['']).reduce((lines, line) =>
    noStart.test(line) && lines.length ? [...lines.slice(0, -1), lines.at(-1) + line[0], line.slice(1)].filter(Boolean) : [...lines, line], []);
};

const pad = { x: 12, top: 8, bottom: 9 };

export const sizeBox = (measure, lines, minWidth = 0) => {
  const widths = lines.map(({ tone, words }) => measure(words, tones[tone].size, tones[tone].weight));
  return {
    width: Math.ceil(Math.max(minWidth, ...widths)) + pad.x * 2,
    height: lines.reduce((h, { tone }) => h + tones[tone].step, 0) + pad.top + pad.bottom,
  };
};

export const box = ({ x, y, width, height }, lines, look = {}) => {
  const rows = lines.reduce((acc, line) => {
    const y1 = acc.y + tones[line.tone].step;
    return { y: y1, out: [...acc.out, text(line.tone, x + pad.x, y1 - 5, line.words, line.name ? { name: line.name } : {})] };
  }, { y: y + pad.top, out: [] });
  return `<g data-box="${esc(lines[0].words)}"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="${look.fill ?? color.box}" stroke="${look.stroke ?? color.line}" stroke-width="${look.strong ? 2 : 1.25}"${look.dash ? ' stroke-dasharray="5 4"' : ''}/>${rows.out.join('')}</g>`;
};

export const arrowDefs = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${color.line}"/></marker></defs>`;

const pathOf = ({ startPoint, bendPoints = [], endPoint }) =>
  [startPoint, ...bendPoints, endPoint].map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('');

const options = {
  'elk.algorithm': 'layered', 'elk.direction': 'DOWN', 'elk.edgeRouting': 'ORTHOGONAL',
  'elk.layered.spacing.nodeNodeBetweenLayers': '40', 'elk.spacing.nodeNode': '28', 'elk.spacing.edgeNode': '16',
  'elk.spacing.edgeEdge': '14', 'elk.spacing.edgeLabel': '5', 'elk.layered.spacing.edgeNodeBetweenLayers': '16',
  'elk.padding': '[top=4,left=4,bottom=4,right=4]', 'elk.spacing.componentComponent': '26', 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  // 始まりの状態を上に置く。箱は、渡した順に並べる
  'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER', 'elk.layered.considerModelOrder.strategy': 'PREFER_NODES', 'elk.layered.considerModelOrder.components': 'FORCE_MODEL_ORDER',
};

// nodes: {id, lines, look, minWidth}  edges: {from, to, label}
export const graph = async (measure, { nodes, edges, layout = {} }) => {
  const labelSize = (words) => ({ width: Math.max(...words.map((w) => measure(w, 12, 500))) + 4, height: words.length * 16 + 2 });
  const placed = await elk.layout({
    id: 'root',
    layoutOptions: { ...options, ...layout },
    children: nodes.map((n) => ({ id: n.id, ...sizeBox(measure, n.lines, n.minWidth), layoutOptions: n.layout ?? {} })),
    edges: edges.map((e, i) => ({ id: `e${i}`, sources: [e.from], targets: [e.to], labels: e.label?.length ? [{ text: e.label.join('\n'), ...labelSize(e.label) }] : [] })),
  });
  const lines = placed.edges.flatMap((e) => e.sections.map((s) => `<path d="${pathOf(s)}" fill="none" stroke="${color.line}" stroke-width="1.25" marker-end="url(#arrow)"/>`));
  const labels = placed.edges.flatMap((e) => (e.labels ?? []).map((l) => {
    const words = l.text.split('\n');
    return `<g data-edge-label="1"><rect x="${l.x}" y="${l.y}" width="${l.width}" height="${l.height}" fill="${color.paper}"/>${words.map((w, i) => text('label', l.x + 2, l.y + 13 + i * 16, w)).join('')}</g>`;
  }));
  const boxes = placed.children.map((c) => { const n = nodes.find((m) => m.id === c.id); return box(c, n.lines, n.look); });
  return { width: placed.width, height: placed.height, body: [...lines, ...labels, ...boxes].join('') };
};

// 題と、下の説明を付けて1枚にする
export const sheet = (measure, { title, notes = [], width: want = 480, content }) => {
  const width = Math.max(want, content.width + 32);
  const head = wrap(measure, 'title', title, width - 32);
  const foot = notes.flatMap((n) => wrap(measure, 'note', n, width - 32));
  const top = 14 + head.length * tones.title.step + 10;
  const bottom = top + content.height + 14;
  const height = bottom + (foot.length ? foot.length * 18 + 14 : 4);
  const left = Math.max(16, (width - content.width) / 2);
  return {
    width: Math.ceil(width), height: Math.ceil(height),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}" height="${Math.ceil(height)}" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}" font-family="'Noto Sans JP',sans-serif">${arrowDefs}<rect width="100%" height="100%" fill="${color.paper}"/>${head.map((h, i) => text('title', 16, 34 + i * 24, h)).join('')}<g transform="translate(${left} ${top})">${content.body}</g>${foot.map((f, i) => text('note', 16, bottom + 14 + i * 18, f)).join('')}</svg>`,
  };
};
