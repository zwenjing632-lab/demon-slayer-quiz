const letters = 'ABCD';

export function answerCode(answers) {
  return answers.map(answer => letters[answer]).join('');
}

function standardize(values) {
  const mean = values.reduce((sum, n) => sum + n, 0) / values.length;
  const spread = Math.sqrt(values.reduce((sum, n) => sum + (n - mean) ** 2, 0) / values.length);
  return values.map(n => (n - mean) / Math.max(spread, 9));
}

function choiceWeights(choice) {
  const weights = Array(8).fill(0);
  weights[choice.dims[0]] += 2;
  weights[choice.dims[1]] += 1;
  return weights;
}

export function score(data, answers) {
  if (answers.length !== data.questions.length || data.questions.some((_, i) => !Number.isInteger(answers[i]) || answers[i] < 0 || answers[i] > 3)) {
    throw new Error('请完成全部 15 道题。');
  }
  const totals = Array(8).fill(0);
  const expected = Array(8).fill(0);
  const variance = Array(8).fill(0);
  data.questions.forEach((question, i) => {
    const weights = question.choices.map(choiceWeights);
    for (let d = 0; d < 8; d++) {
      totals[d] += weights[answers[i]][d];
      const mean = weights.reduce((sum, vector) => sum + vector[d], 0) / 4;
      expected[d] += mean;
      variance[d] += weights.reduce((sum, vector) => sum + (vector[d] - mean) ** 2, 0) / 4;
    }
  });
  const scores = totals.map((total, i) => Math.round(Math.max(0, Math.min(100, 50 + 17 * (total - expected[i]) / Math.sqrt(variance[i])))));
  const normalized = standardize(scores);
  const matches = data.characters.map((character, index) => {
    const vector = standardize(character.vector.map(value => value * 10));
    const differences = vector.map((value, i) => value - normalized[i]);
    return { ...character, index, vector, distance: differences.reduce((sum, diff) => sum + diff ** 2, 0) };
  }).sort((a, b) => a.distance - b.distance || a.index - b.index).slice(0, 2);
  return { scores, normalized, matches };
}

const quote = value => '「' + value.replace(/[。！？]$/, '') + '」';

export function makeReport(data, answers) {
  const { scores, matches: [main, second] } = score(data, answers);
  const picked = data.questions.map((q, i) => ({ ...q.choices[answers[i]], number: i + 1, letter: letters[answers[i]] }));
  const sorted = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
  const common = sorted.find(i => data.characters[main.index].vector[i] >= 7 && picked.some(row => row.dims.includes(i))) ?? sorted[0];
  const more = sorted.find(i => i !== common && data.characters[second.index].vector[i] >= 7 && picked.some(row => row.dims.includes(i))) ?? sorted[1];
  const evidence = i => picked.find(row => row.dims[0] === i) ?? picked.find(row => row.dims.includes(i));
  const trace = row => '第 ' + row.number + ' 题选 ' + row.letter + ' ' + quote(row.text) + '。';
  const selected = i => trace(picked[i]);
  const matchNote = '你的「' + data.axes[common].name + '」是 ' + scores[common] + ' 分。' + trace(evidence(common) ?? picked[0]) + main.pitch + '，是你容易对' + main.name + '产生好感的理由。';
  const secondNote = '你的另一条心动线索是「' + data.axes[more].name + '」' + scores[more] + ' 分。' + trace(evidence(more) ?? picked[4]) + second.name + '的吸引力在于' + second.pitch + '。';
  const named = i => data.axes[picked[i].dims[0]];
  const shortMatch = main.name + '的吸引力在于' + main.pitch + '。' + trace(evidence(common) ?? picked[0]);
  const scenes = data.scene;
  const sections = [
    ['匹配原因', shortMatch, matchNote + main.bio],
    ['日常表现', selected(1) + '你比较容易注意到「' + named(1).name + '」。', selected(1) + '想到' + scenes[0] + '，这种选择通常体现在一个细节里。对方愿意' + named(1).meaning + '时，你比较想在平常的日子里多见几次。'],
    ['相处方式', selected(4) + '你希望相处里留有「' + named(4).name + '」。', selected(4) + '你希望相处里留有「' + named(4).name + '」。当' + scenes[1] + '时，可以说清你最享受的那个环节，也问对方有没有一起做就特别开心的事。'],
    ['分歧修复', selected(7) + '可以' + named(7).tip + '。', selected(7) + '分歧出现时，你比较愿意从「' + named(7).name + '」重新接触。可以' + named(7).tip + '。约好什么时候回到这场对话，后续行动也有了可核对的地方。'],
    ['长期倾向', selected(12) + '长期会继续看重「' + named(12).name + '」。', selected(12) + '长期会继续看重「' + named(12).name + '」。熟悉以后，可以观察' + scenes[2] + '这样的普通日子里，这项需要是否有人回应，也留意自己愿意为对方做哪些事。'],
    ['一点建议', '从第 14 题的情境开始，试着' + named(13).tip + '。', selected(13) + '可以' + named(13).tip + '。如果一时说不完整，可以先讲清自己接下来需要什么，再问对方愿意怎样配合。']
  ].map(([title, short, text]) => ({ title, short, text }));
  const dimensions = data.axes.map((axis, i) => {
    const row = evidence(i);
    const importance = scores[i] >= 63 ? '答卷里出现得较多。' : scores[i] >= 38 ? '会随相处场合而改变。' : '这次较少放在首位。';
    return { ...axis, score:scores[i], importance, proof:row ? trace(row) : '这份答卷没有选中偏向这一项的答案。', mark:row ? 'Q' + row.number + ' ' + row.letter : '较少优先' };
  });
  return {main, second, scores, matchNote, secondNote, sections, dimensions, code:answerCode(answers)};
}

export function radarSvg(data, scores, wide = false) {
  const centerX = 300;
  const centerY = wide ? 215 : 211;
  const radius = wide ? 155 : 137;
  const point = (i, r) => [centerX + r * Math.sin(i * Math.PI / 4), centerY - r * Math.cos(i * Math.PI / 4)];
  const poly = r => Array.from({ length: 8 }, (_, i) => point(i, radius * r).join(',')).join(' ');
  const body = [0.25, 0.5, 0.75, 1].map(r => `<polygon points="${poly(r)}" fill="none" stroke="var(--line)" stroke-width="1.2"/>`).join('');
  const grid = scores.map((_, i) => {
    const [x, y] = point(i, radius);
    return `<path d="M${centerX} ${centerY} L${x} ${y}" stroke="var(--line)" stroke-width="1"/>`;
  }).join('');
  const values = scores.map((s, i) => point(i, radius * s / 100).join(',')).join(' ');
  const labels = data.axes.map((a, i) => {
    const [x, y] = point(i, radius + (wide ? 29 : 22));
    const align = i === 0 || i === 4 ? 'middle' : i < 4 ? 'start' : 'end';
    return `<text x="${x}" y="${y}" text-anchor="${align}" dominant-baseline="central" fill="var(--ink)" font-size="${wide ? 17 : 19}" font-weight="700">${a.name}</text>`;
  }).join('');
  return `<svg viewBox="0 0 600 430" role="img" aria-label="八维偏好雷达图" xmlns="http://www.w3.org/2000/svg">${body}${grid}<polygon points="${values}" fill="var(--accent)" fill-opacity=".24" stroke="var(--accent)" stroke-width="2.8" stroke-linejoin="round"/>${labels}</svg>`;
}
