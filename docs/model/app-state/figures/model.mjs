// Souther のモデルを読む。遷移は、図の元（*.sou）を実行して受け取る。型は、data の宣言から取り出す。
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const souFiles = (dir) =>
  readdirSync(dir).filter((f) => f.endsWith('.sou')).sort().map((f) => join(dir, f));
const isModel = (file) => !file.endsWith('.examples.sou');

export const paths = (app) => ({
  appState: souFiles(join(app, 'app-state')),
  knitting: souFiles(join(app, 'domain')),
  crochet: souFiles(join(app, 'domain/crochet')),
  tatting: souFiles(join(app, 'domain/tatting')),
});

const tables = [
  ['screens', 'base', '画面の線を並べる'],
  ['touch', 'base', '触れ方の線を並べる'],
  ['saving', 'base', '保存の線を並べる'],
  ['exporting', 'base', '書き出しの線を並べる'],
  ['knitting', 'knitting', '棒針の線を並べる'],
  ['crochet', 'crochet', 'かぎ針の線を並べる'],
  ['tatting', 'tatting', 'タティングの線を並べる'],
];

const named = (value, countKey = '本数') =>
  value && { type: value.type, count: value[countKey] ?? null };
const nextOf = (row) => row.次 ?? row.結果?.次?.していること ?? row.結果?.次 ?? null;
const effectOf = (row) => row.結果?.直し?.type ?? row.結果?.合図?.type ?? null;
const quiet = new Set(['直さない', '何も伝えない']);

// 1行 = ある状態で、ある操作をした時の答え。next が null なら、その状態ではできない
// ignored は、触れ方のうち、起きても状態が変わらず、合図も出ないもの
const toTransition = (row) => ({
  from: named(row.いま),
  op: named(row.操作 ?? row.起きたこと ?? row.できごと),
  next: named(nextOf(row)),
  effect: quiet.has(effectOf(row)) ? null : effectOf(row),
  owner: row.受け持ち ?? null,
  ignored: '起きたこと' in row && quiet.has(effectOf(row)) && JSON.stringify(row.いま) === JSON.stringify(nextOf(row)),
});

// モデルをコンパイルし、図の元（app-state/figures/*.sou）の behavior に答えさせる関数を返す
const openModel = async (souther, app, models) => {
  const classes = mkdtempSync(join(tmpdir(), 'souther-'));
  await run(souther, ['compile', ...models, '-d', classes], { maxBuffer: 1 << 26 });
  return async (file, behavior) => {
    const { stdout } = await run(souther,
      ['run', '--behavior', behavior, '--input', '{}', '-cp', classes, join(app, `app-state/figures/${file}.sou`)],
      { maxBuffer: 1 << 26 });
    return JSON.parse(stdout);
  };
};

// 道具のモデルは、ドメインのうち型を借りるファイルだけがあればコンパイルできる
// 棒針の道具はほとんどのファイルを使うので、見本の袖の分も一緒に、棒針の全部を渡す
export const openModels = async (souther, app) => {
  const p = paths(app);
  const borrowed = (files, names) => files.filter((f) => names.some((n) => f.endsWith(`/${n}.sou`)));
  return openModel(souther, app, [
    ...[...p.appState, ...p.knitting].filter(isModel),
    ...borrowed(p.crochet, ['symbols', 'fabric', 'edit', 'circle']), ...borrowed(p.tatting, ['motif']),
  ]);
};

export const readTransitions = async (ask) =>
  Object.fromEntries(await Promise.all(tables.map(async ([key, file, behavior]) => [key, (await ask(file, behavior)).map(toTransition)])));

// 画面のスケッチに出す編み地。図の文字は上の段が先頭で、右端が1目め
export const readSleeve = async (ask) => {
  const sleeve = await ask('sleeve', '袖を編む');
  if (sleeve.type !== '袖の図') throw new Error(`見本の袖が編めない: ${sleeve.type}`);
  const cells = (reading) => reading.図.toReversed().map((line) => [...line].toReversed());
  const [square, cut] = [cells(sleeve.四角いまま), cells(sleeve.端を切った後)];
  // 模様の記号だったのに、端を切った後で表目になった所。モデルの「切れた記号がある」と数が合う
  const torn = cut.flatMap((line, r) => line.flatMap((c, i) => (c === '｜' && !'｜＿'.includes(square[r][i]) ? [{ row: r + 1, col: i + 1 }] : [])));
  if (torn.length !== sleeve.端を切った後.注意.length) throw new Error('切れた記号の数が、注意の数と合わない');
  return { square, cut, torn, sentences: sleeve.四角いまま.文章, cutRows: sleeve.減らす段 };
};

// === 型 ===

const withoutComments = (text) => text.replace(/\/\/.*$/gm, '');
const flat = (text) => text.replace(/\s+/g, ' ').trim();

const fieldsOf = (body) =>
  flat(body).replace(/^\{|\}$/g, '').split(/,(?![^<]*>)/).map(flat).filter(Boolean)
    .map((f) => (f.startsWith('...') ? { spread: f.slice(3) } : { name: f.split(':')[0].trim(), type: f.split(':').slice(1).join(':').trim() }));

const toType = (name, body) =>
  body === undefined ? { name, kind: 'unit' }
    : body.trim().startsWith('{') ? { name, kind: 'record', fields: fieldsOf(body) }
      : /\|/.test(body) ? { name, kind: 'sum', cases: flat(body).replace(/^\|/, '').split('|').map(flat) }
        : { name, kind: 'value', of: flat(body) };

export const readTypes = (files) => {
  const texts = files.filter(isModel).map((f) => withoutComments(readFileSync(f, 'utf8')));
  // 宣言は、次の宣言か invariant か空行まで
  const pattern = /^data ([^\s=]+)(?:[ \t]*=([\s\S]*?))?(?=\n(?:data|behavior|let|import|module)\b|\n\s*invariant\b|\n\n|\n*$(?![\s\S]))/gm;
  const declared = texts.flatMap((t) => [...t.matchAll(pattern)].map(([, name, body]) => toType(name, body)));
  const names = new Set(declared.map((t) => t.name));
  const units = declared.filter((t) => t.kind === 'sum').flatMap((t) => t.cases).filter((c) => !names.has(c))
    .map((name) => ({ name, kind: 'unit' }));
  return new Map([...declared, ...units].map((t) => [t.name, t]));
};

export const leaves = (types, name) => {
  const type = types.get(name);
  return type?.kind === 'sum' ? type.cases.flatMap((c) => leaves(types, c)) : [name];
};

// 差し込まれた項目（...）を開く
export const fields = (types, name) =>
  types.get(name).fields.flatMap((f) => (f.spread ? fields(types, f.spread) : [f]));

// === 未定 ===

const labelOf = (text) => text.replace(/^\/\/ ?/, '').trim();

export const readUndecided = (files) => files.flatMap((file) => {
  const lines = readFileSync(file, 'utf8').split('\n');
  return lines.flatMap((line, i) => {
    if (!/^\/\/ 未定(（|:|：)/.test(line)) return [];
    const rest = lines.slice(i + 1);
    const end = rest.findIndex((l) => !l.startsWith('//') || /^\/\/ 未定/.test(l));
    const comment = [line, ...rest.slice(0, end)].map(labelOf).join('');
    const behavior = rest.slice(end).join('\n').match(/^(?:data [^\n]*\n)*behavior (\S+) :/)?.[1] ?? null;
    return [{ file, line: i + 1, text: comment, behavior }];
  });
});

export const readBehaviors = (files) => files.filter(isModel).flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(/^behavior (\S+) :/gm)].map(([, name]) => ({ name, file, hasBody: new RegExp(`^let ${name}(?= )`, 'm').test(text) }));
});

export const readOwed = (files) => files.filter((f) => !isModel(f)).flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return text.split(/^example /m).slice(1).flatMap((block) => {
    const target = block.match(/^(\S+)/)[1];
    return block.includes('-> <?>') ? [{ file, behavior: target }] : [];
  });
});
