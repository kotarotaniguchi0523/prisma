// SVG を実際の字形で描き、PNG にする。描いた後で、文字のはみ出しと重なりを測る。
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import chromium from '@sparticuz/chromium';
import { chromium as browserType } from 'playwright-core';

const require = createRequire(import.meta.url);
const fontDir = dirname(require.resolve('@fontsource/noto-sans-jp/package.json'));
const fontCss = [400, 500, 700].map((w) =>
  readFileSync(join(fontDir, `${w}.css`), 'utf8')
    .replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(join(fontDir, 'files', f)).toString('base64')})`)
    .replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '')).join('\n');

export const openRenderer = async () => {
  const browser = await browserType.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.setContent(`<style>${fontCss} body{margin:0;font-family:'Noto Sans JP'}</style><div id="stage"></div>`);
  return { browser, page };
};

// 幅は先にまとめて測れないので、1文字ずつの幅を足す
export const measurer = async (page, corpus) => {
  const chars = [...new Set([...corpus, ...'0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ（）、。・→⟳▶：？<>:?,.+-／「」　 '])];
  const table = await page.evaluate(async (list) => {
    await Promise.all([400, 500, 700].map((w) => document.fonts.load(`${w} 100px 'Noto Sans JP'`, list.join(''))));
    const g = document.createElement('canvas').getContext('2d');
    return [400, 500, 700].map((w) => { g.font = `${w} 100px 'Noto Sans JP'`; return [w, list.map((c) => [c, g.measureText(c).width / 100])]; });
  }, chars);
  const widths = new Map(table.map(([w, list]) => [w, new Map(list)]));
  return (words, size, weight) => [...words].reduce((sum, c) => sum + (widths.get(weight).get(c) ?? 1.05), 0) * size;
};

export const shoot = async (page, svg, file) => {
  await page.setViewportSize({ width: Math.max(svg.width, 200), height: Math.max(svg.height, 200) });
  await page.evaluate(async (markup) => { document.getElementById('stage').innerHTML = markup; await document.fonts.ready; }, svg.svg);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: svg.width, height: svg.height } });
  return page.evaluate(() => {
    const root = document.querySelector('#stage svg').getBoundingClientRect();
    const rect = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, words: el.textContent }; };
    const texts = [...document.querySelectorAll('#stage svg text')].map((el) => ({ ...rect(el), el }));
    const hit = (a, b, slack) => a.l < b.r - slack && b.l < a.r - slack && a.t < b.b - slack && b.t < a.b - slack;
    const crossing = texts.flatMap((a, i) => texts.slice(i + 1).filter((b) => hit(a, b, 3)).map((b) => `重なり: ${a.words} × ${b.words}`));
    const outside = texts.filter((t) => t.l < root.left || t.r > root.right || t.b > root.bottom).map((t) => `枠の外: ${t.words}`);
    const spilling = [...document.querySelectorAll('#stage svg [data-box]')].flatMap((g) => {
      const b = g.querySelector('rect').getBoundingClientRect();
      return [...g.querySelectorAll('text')].map(rect).filter((t) => t.r > b.right - 2 || t.b > b.bottom + 1).map((t) => `箱からはみ出し: ${t.words}`);
    });
    const labels = [...document.querySelectorAll('#stage svg [data-edge-label]')].map(rect);
    const boxes = [...document.querySelectorAll('#stage svg [data-box] > rect')].map(rect);
    const covered = labels.filter((l) => boxes.some((b) => hit(l, b, 2))).map((l) => `箱と重なる矢印の言葉: ${l.words}`);
    return [...crossing, ...outside, ...spilling, ...covered];
  });
};
