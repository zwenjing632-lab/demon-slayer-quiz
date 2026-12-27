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
    const vector = standardize(character.vector);
    const differences = vector.map((value, i) => value - normalized[i]);
    return { ...character, index, vector, distance: differences.reduce((sum, diff) => sum + diff ** 2, 0) };
  }).sort((a, b) => a.distance - b.distance || a.index - b.index).slice(0, 2);
  return { scores, normalized, matches };
}

const shortQuote = value => '「' + value.replace(/[。！？]$/, '') + '」';

export function makeReport(data, answers) {
  const { scores, normalized, matches: [main, second] } = score(data, answers);
  const axis = data.axes;
  const picked = data.questions.map((question, i) => ({ ...question.choices[answers[i]], number: i + 1, letter: letters[answers[i]] }));
  const strongest = scores.map((_, i) => i).sort((a, b) => normalized[b] - normalized[a]);
  const shared = strongest.filter(i => main.vector[i] > 0);
  const lead = shared[0] ?? strongest[0];
  const leadEvidence = picked.find(choice => choice.dims[0] === lead) ?? picked.find(choice => choice.dims.includes(lead)) ?? picked[0];
  const difference = main.vector.map((value, i) => Math.abs(value - second.vector[i]));
  const contrast = difference.indexOf(Math.max(...difference));
  const isLove = data.type === '恋爱人格';
  const quote = i => shortQuote(picked[i].text);
  const dim = i => axis[picked[i].dims[0]];
  const leadAnswer = '第 ' + leadEvidence.number + ' 题选了 ' + leadEvidence.letter + ' ' + shortQuote(leadEvidence.text) + '。';
  const matchNote = '你的「' + axis[lead].name + '」得了 ' + scores[lead] + ' 分，是这份答卷里比较明显的一条线索。' + leadAnswer;
  const secondNote = '两位角色在「' + axis[contrast].name + '」上的侧重点差别较大。你这项是 ' + scores[contrast] + ' 分。综合八项偏好，第二贴近的是' + second.name + '。';
  const sections = [
    { title: '匹配原因', text: main.pitch + '。' + matchNote, short: main.pitch + '。' + leadAnswer },
    { title: '日常表现', text: '第 2 题，你选' + quote(1) + '。在小事里，你会把注意力放在' + dim(1).meaning + '。一段时间后，熟悉你的人往往能从这些细节看出你的用心。', short: '第 2 题选' + quote(1) + '，你会留意' + dim(1).name + '。' },
    { title: '相处方式', text: '第 5 题，你选' + quote(4) + '。相处时，你比较容易借「' + dim(4).name + '」找到自己的位置。' + (isLove ? '把这种习惯告诉亲近的人，对方会更容易读懂你的在意。' : '提前把这种习惯说给伙伴听，有助于双方找到顺手的分工。'), short: '第 5 题选' + quote(4) + '。相处中，你常靠「' + dim(4).name + '」进入状态。' },
    { title: '分歧修复', text: '第 8 题，你选' + quote(7) + '。意见卡住时，可以' + dim(7).tip + '。' + (isLove ? '重要的话选一个能继续聊的时段讲，彼此会更容易听进去。' : '把下一步和约好的时间同步给相关的人，方便大家重新配合。'), short: '第 8 题选' + quote(7) + '。可以' + dim(7).tip + '。' },
    { title: '长期倾向', text: '第 13 题，你选' + quote(12) + '。你希望这段关系长期保有「' + dim(12).name + '」的空间。' + (isLove ? '观察普通日子里两个人能否重复做到，比只看某次高光更接近你的实际需求。' : '相处久了，这项习惯需要体现在日常分工和定期复盘里。'), short: '第 13 题选' + quote(12) + '，长期更在意「' + dim(12).name + '」。' },
    { title: '一点建议', text: '拿第 14 题的选择' + quote(13) + '来说，可以' + dim(13).tip + '。也可以用你的「' + axis[lead].name + '」偏好作为起点，回头看这次沟通里哪处有效。', short: '从第 14 题的情境开始，试着' + dim(13).tip + '。' }
  ];
  const dimensions = axis.map((dimension, i) => {
    const evidence = picked.find(choice => choice.dims[0] === i) ?? picked.find(choice => choice.dims.includes(i));
    const importance = scores[i] > 60 ? '这次经常把注意力给到这里。' : scores[i] > 28 ? '这次会视具体情境用到它。' : '这次较少把它放在首位。';
    const proof = evidence ? '第 ' + evidence.number + ' 题选了 ' + evidence.letter + ' ' + shortQuote(evidence.text) + '。' : '这份答卷里，带这一倾向的选项没有被选中。';
    return { ...dimension, score: scores[i], importance, proof, mark: evidence ? `Q${evidence.number} ${evidence.letter}` : '本次较少优先' };
  });
  return { main, second, scores, axis, leadAnswer, matchNote, secondNote, sections, dimensions, code: answerCode(answers) };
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
