// どの図を描くか。状態、操作、型の名前はモデルのもので、モデルにない名前を書くと止まる。
const editScreens = { 目の編集画面: '編集画面', タティングの編集画面: '編集画面' };
const moving = ['図を動かしている', '拡大と回転をしている', '指を休めている'];
const many = (count) => (count === 3 ? '3本以上' : `${count}本`);
// 置いた指の数ごとに、言葉をまとめる
const byFingers = (rows, wordsOf) => {
  const counts = [...new Set(rows.map((r) => r.from.count))];
  return counts[0] === null || counts[0] === undefined ? [...new Set(rows.map(wordsOf))]
    : counts.flatMap((n) => [...new Set(rows.filter((r) => r.from.count === n).map(wordsOf))].map((w, i) => `${i ? '　　　'.slice(0, many(n).length) : `${many(n)}：`}${w}`));
};

export const statePlans = {
  screens: {
    title: '画面の行き来', rows: 'screens', order: ['作品一覧', '新しい作品', '作品を開いている', '編集画面', '新しい図'], alias: editScreens,
    details: { 編集画面: ['棒針、かぎ針：目の編集画面', 'タティング：タティングの編集画面'] },
    notes: ['線のない行き来はできない。たとえば、一覧から直接書き出すことはできない。'],
  },
  pen: {
    title: 'ペンの触れ方', rows: 'touch', order: ['待っている', 'ペンが浮いている', '線を引いている'], only: ['待っている', 'ペンが浮いている', '線を引いている', 'パレットを出している'],
    effects: true, noted: (r) => r.op.type === '指の数が変わった',
    exits: ['ペンを握った', 'ペンを2回たたいた', 'パレットで選んだ', 'パレットの外に触れた'].map((op) => ({ op, to: '待っている', from: ['パレットを出している'] })),
    notes: ['▶ は、どの状態からでも起きること。⟳ は、同じ状態のまま続くこと。', '［　］は、編集へ渡す合図。', '線を引いている間とパレットを出している間は、指や手のひらが触れても何も起きない。ほかの時に指を置くと「指を置いている」へ移る。'],
  },
  fingers: {
    title: '指の触れ方', rows: 'touch', only: ['待っている', '指を置いている', '図を動かしている', '拡大と回転をしている', '指を休めている'],
    order: ['待っている', '指を置いている', ...moving], effects: true, labelsOf: byFingers,
    noted: (r) => r.op.type === 'ペンが触れた' || (r.op.type === '指の数が変わった' && moving.includes(r.from.type)),
    exits: [{ op: '指が全部離れた', to: '待っている', from: moving }],
    notes: ['［　］は、編集へ渡す合図。指で記号が入ることはない。', '動かしている途中で指の数が変わると、1本なら「図を動かしている」、2本なら「拡大と回転をしている」、3本以上なら「指を休めている」へ移る。', 'どの指の状態でも、ペンが触れたら「線を引いている」へ移る。'],
  },
  saving: { title: '自動保存', rows: 'saving', order: ['保存済み', '保存している'], notes: ['直すたびに書く。取り消しとやり直しも「直した」と同じように保存する。', '▶ は、どの状態からでも起きること。⟳ は、同じ状態のまま続くこと。'] },
  exporting: { title: '書き出し', rows: 'exporting', order: ['形式を選んでいる', 'ファイルを作っている'], notes: ['⟳ は、同じ状態のまま続けられる操作。'] },
  knitting: { title: '棒針の道具', rows: 'knitting', order: ['記号を描く', '範囲を囲む', '範囲を選んだ', '置き先を選んでいる'], exits: [{ op: 'やめる', to: '記号を描く' }], notes: ['▶ は、どの状態からでもできる操作。⟳ は、同じ状態のまま続けられる操作。', '新しい図は「端を作っている」から始まる。「やめる」で形を飛ばすと、すぐに記号を描ける。', '段や切れた所を見ている間も、道具は持ったまま。図では「記号を描く」に戻るが、ほかの道具を持っていた時は、その道具に戻る。'] },
  crochet: { title: 'かぎ針の道具（Phase 2）', rows: 'crochet', order: ['記号を描く'], exits: [{ op: 'やめる', to: '記号を描く' }], notes: ['▶ は、どの状態からでもできる操作。⟳ は、同じ状態のまま続けられる操作。'] },
  tatting: { title: 'タティングの道具（Phase 3）', rows: 'tatting', order: ['線を描く', '形を確かめている', '部品を選んだ'], exits: [{ op: 'やめる', to: '線を描く' }], notes: ['▶ は、どの状態からでもできる操作。⟳ は、同じ状態のまま続けられる操作。'] },
};

export const domainPlans = {
  'domain-knitting': { title: '棒針のモデル', group: 'knitting', focus: ['編み地'], show: ['編み地', '段', '目', 'つながり', '輪', '記号', '記号の定義', '端', '減らす段', '減らし目の数字', 'くり返しの範囲', '模様の位置', '編み残し', '糸'] },
  'domain-crochet': { title: 'かぎ針のモデル', group: 'crochet', focus: ['編み地'], show: ['編み地', '段', '目', 'つながり', '輪', 'すくい方', '記号', '記号の定義', '立ち上がり', '一度に編む目', '玉編み'] },
  'domain-tatting': { title: 'タティングのモデル', group: 'tatting', focus: ['図案'], show: ['図案', '部品', '形', 'リング', 'スプリットリング', 'チェイン', '渡り糸', '辺', '並ぶもの', '区間', 'ピコ', '途中のリング', 'つなぎ', '点', '所', '糸'] },
};
