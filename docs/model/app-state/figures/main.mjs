// 図を全部作る。使い方: node main.mjs <souther> <docs/model の場所> <出力先> [図の名前...]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from './check.mjs';
import { flowSheet } from './flow.mjs';
import { domainSheet } from './domain.mjs';
import { openModels, paths, readSleeve, readTransitions, readTypes } from './model.mjs';
import { domainPlans, statePlans } from './plans.mjs';
import { measurer, openRenderer, shoot } from './render.mjs';
import { stateSheet } from './states.mjs';
import { wireframes, wireSheet } from './wire.mjs';

const [souther, app, out, ...wanted] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const files = paths(app);
const ask = await openModels(souther, app);
const [transitions, sleeve] = await Promise.all([readTransitions(ask), readSleeve(ask)]);
const types = Object.fromEntries(Object.entries(files).map(([group, list]) => [group, readTypes(list)]));
// 技法ごとの道具には、同じ名前の型（していること、直し）がある。混ざらないように分けて読む
const toolTypes = Object.fromEntries(['knitting', 'crochet', 'tatting'].map((t) => [t, readTypes(files.appState.filter((f) => f.endsWith(`tools-${t}.sou`)))]));
const { browser, page } = await openRenderer();
const words = JSON.stringify([transitions, [...Object.values(types)].map((t) => [...t.values()]), statePlans, domainPlans, Object.values(wireframes).map((w) => [w.title, w.parts])]);
const measure = await measurer(page, words);

// スケッチのボタンは、アプリと同じ絵で描く
const icons = Object.fromEntries([...readFileSync(join(app, '../../app/ui/icons.contract'), 'utf8').matchAll(/case "(.+?)" => "(.+?)"/g)].map(([, name, d]) => [name, d]));

const narrow = { 'elk.aspectRatio': '0.5' };
const jobs = {
  ...Object.fromEntries(Object.entries(statePlans).map(([key, plan]) => [`state-${key}`, () => stateSheet(measure, { layout: narrow, ...plan, rows: transitions[plan.rows] })])),
  ...Object.fromEntries(Object.entries(domainPlans).map(([key, plan]) => [key, () => domainSheet(measure, types[plan.group], { layout: narrow, ...plan })])),
  ...Object.fromEntries(Object.entries(wireframes).map(([key, frame]) => [`screen-${key}`, () => wireSheet(measure, sleeve, icons, frame)])),
  flow: () => flowSheet(measure, transitions),
};

const make = async (done, [name, job]) => {
  const sheets = await done;
  const sheet = await job();
  const problems = await shoot(page, sheet, join(out, `${name}.png`));
  writeFileSync(join(out, `${name}.svg`), sheet.svg);
  return [...sheets, { name, sheet, problems }];
};
const sheets = await Object.entries(jobs).filter(([name]) => !wanted.length || wanted.includes(name)).reduce(make, Promise.resolve([]));
await browser.close();

sheets.forEach(({ name, sheet, problems }) => console.log(`${name} ${sheet.width}×${sheet.height}${problems.length ? `\n  ${problems.join('\n  ')}` : ''}`));
const mismatches = wanted.length ? [] : check({ transitions, types, toolTypes, files, sheets });
console.log(mismatches.length ? `食い違い:\n  ${mismatches.join('\n  ')}` : wanted.length ? '（一部だけ作ったので、照合はしていない）' : '図とモデルの食い違い: なし');
process.exitCode = mismatches.length || sheets.some((s) => s.problems.length) ? 1 : 0;
