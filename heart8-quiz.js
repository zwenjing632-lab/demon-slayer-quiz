import { makeReport, radarSvg } from './heart8-model.js';

const query = selector => document.querySelector(selector);
const data = JSON.parse(query('#issueData').textContent);
const portraits = 'heart-' + data.id + '-portraits.webp';

const sections = ['intro', 'quiz', 'result'].map(id => query('#' + id));
const letters = 'ABCD';
const answers = Array(data.questions.length).fill(-1);
let index = 0;
let report;
let cardFiles = null;
let cardURL = '';
let cardGeneration = 0;

function show(id, focus) {
  sections.forEach(section => { section.hidden = section.id !== id; });
  window.scrollTo(0, 0);
  if (focus) query(focus).focus({ preventScroll: true });
}

function avatar(index, name) {
  return `<div class="avatar" style="--y-count:${data.characters.length / 2 * 100}%;--x:${index % 2 * -50}%;--y:${Math.floor(index / 2) * -200 / data.characters.length}%"><img src="${portraits}" alt="${name}" draggable="false"></div>`;
}

function drawQuestion() {
  const question = data.questions[index];
  query('#counter').textContent = `第 ${index + 1} 题 / ${data.questions.length} 题`;
  query('#progress').value = index + 1;
  query('#banner').innerHTML = question.portraits.map(i => avatar(i, data.characters[i].name)).join('');
  query('#question').textContent = question.text;
  query('#choices').innerHTML = question.choices.map((choice, i) =>
    `<button class="choice" type="button" aria-pressed="${answers[index] === i}"><strong>${letters[i]}</strong><span>${choice.text}</span></button>`
  ).join('');
  [...query('#choices').children].forEach((button, i) => button.addEventListener('click', () => {
    answers[index] = i;
    [...query('#choices').children].forEach((item, k) => item.setAttribute('aria-pressed', String(i === k)));
    query('#next').disabled = false;
  }));
  query('#back').disabled = index === 0;
  query('#next').disabled = answers[index] < 0;
  query('#next').textContent = index === data.questions.length - 1 ? '查看我的报告' : '下一题';
  show('quiz', '#question');
}

function clearCard() {
  cardGeneration++;
  cardFiles = null;
  if (cardURL) URL.revokeObjectURL(cardURL);
  cardURL = '';
  query('#cardImage').removeAttribute('src');
  query('#cardImage').hidden = true;
  query('#downloadCard').hidden = true;
  query('#cardStatus').textContent = '';
}

function result() {
  clearCard();
  report = makeReport(data, answers);
  query('#resultHeading').textContent = data.short + '心动报告';
  query('#matches').innerHTML = [report.main, report.second].map((match, i) =>
    `<article class="match">${avatar(match.index, match.name)}<div><p class="kicker">${i ? '第二心动' : '第一心动'}</p><h3>${match.name}</h3><p class="quiet">${match.pitch}</p></div></article>`
  ).join('');
  query('#evidence').innerHTML = `<p>${report.matchNote}</p><p>${report.secondNote}</p>`;
  query('#radar').innerHTML = radarSvg(data, report.scores);
  query('#scores').innerHTML = report.dimensions.map(axis => `<li>${axis.name}<strong>${axis.score} / 100</strong></li>`).join('');
  query('#analysis').innerHTML = report.sections.map(item => `<article class="block-analysis"><h3>${item.title}</h3><p>${item.text}</p></article>`).join('');
  query('#details').innerHTML = report.dimensions.map(axis =>
    `<details><summary>${axis.name} · ${axis.score} 分</summary><p>${axis.meaning}。${axis.importance} ${axis.proof}</p><p>可以${axis.tip}。</p></details>`
  ).join('');
  query('#answerCode').textContent = '答题记录 · ' + [...report.code].join(' ');
  query('#makeCard').disabled = false;
  show('result', '#resultHeading');
}

async function showCard() {
  const lock = ++cardGeneration;
  const button = query('#makeCard');
  button.disabled = true;
  query('#cardStatus').textContent = '正在生成高清结果卡…';
  try {
    const image = new Image();
    image.src = portraits;
    await image.decode();
    await document.fonts.ready;
    const imageReport = report;
    if (lock !== cardGeneration) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1440;
    const ctx = canvas.getContext('2d');
    function label(text, x, y, size, color = data.ink, weight = 500) {
      ctx.font = `${weight} ${size}px system-ui, "Noto Sans CJK SC", sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }
    ctx.fillStyle = data.paper;
    ctx.fillRect(0, 0, 1080, 1440);
    ctx.fillStyle = data.ink;
    ctx.fillRect(0, 0, 1080, 195);
    label(data.title, 62, 80, 34, '#fff4e9', 700);
    label('我的心动报告', 62, 146, 48, '#fff4e9', 750);
    [imageReport.main, imageReport.second].forEach((match, i) => {
      const y = 231 + 169 * i;
      const size = image.naturalWidth / 2;
      ctx.strokeStyle = data.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(62, y, 956, 145, 13);
      ctx.stroke();
      ctx.drawImage(image, match.index % 2 * size, Math.floor(match.index / 2) * size, size, size, 78, y + 12, 121, 121);
      label(i ? '第二心动' : '第一心动', 222, y + 42, 26, data.accent, 750);
      label(match.name, 222, y + 87, 41, data.ink, 750);
      label(match.pitch, 225, y + 126, 23);
    });
    const chart = new Image();
    const svg = radarSvg(data, imageReport.scores, true).replaceAll('var(--ink)', data.ink).replaceAll('var(--accent)', data.accent).replaceAll('var(--line)', data.line).replace('<svg ', '<svg width="600" height="430" font-family="sans-serif" ');
    chart.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await chart.decode();
    if (lock !== cardGeneration) return;
    ctx.drawImage(chart, 111, 565, 858, 615);
    imageReport.dimensions.forEach((axis, i) => {
      label(axis.name + '  ' + axis.score, 66 + i % 4 * 244, 1207 + Math.floor(i / 4) * 64, 29, data.ink, 650);
    });
    label('答题记录 · ' + imageReport.code, 62, 1385, 26, data.accent, 700);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .94));
    if (!blob || lock !== cardGeneration) return;
    if (cardURL) URL.revokeObjectURL(cardURL);
    cardURL = URL.createObjectURL(blob);
    cardFiles = [new File([blob], data.short + '-角色报告.jpg', { type: 'image/jpeg' })];
    const img = query('#cardImage');
    img.src = cardURL;
    img.hidden = false;
    const download = query('#downloadCard');
    download.hidden = false;
    download.href = cardURL;
    download.download = cardFiles[0].name;
    query('#cardStatus').textContent = navigator.canShare?.({ files: cardFiles }) ? '结果卡已生成。再次点击可打开系统分享菜单。' : '结果卡已生成。可以下载图片，或长按图片保存。';
    button.textContent = navigator.canShare?.({ files: cardFiles }) ? '分享结果卡' : '重新生成结果卡';
  } catch {
    if (lock === cardGeneration) query('#cardStatus').textContent = '生成暂未完成，请确认图片加载后再试。';
  } finally {
    if (lock === cardGeneration) button.disabled = false;
  }
}

query('#start').addEventListener('click', () => { answers.fill(-1); index = 0; drawQuestion(); });
query('#start').disabled = false;
query('#back').addEventListener('click', () => { if (index > 0) { index--; drawQuestion(); } });
query('#next').addEventListener('click', () => {
  if (answers[index] < 0) return;
  if (index === data.questions.length - 1) result();
  else { index++; drawQuestion(); }
});
query('#restart').addEventListener('click', () => {
  clearCard();
  query('#makeCard').textContent = '生成结果卡';
  if (location.search) history.replaceState(null, '', location.pathname);
  show('intro', '#start');
});
query('#makeCard').addEventListener('click', async () => {
  if (cardFiles && navigator.canShare?.({ files: cardFiles })) {
    try { await navigator.share({ files: cardFiles }); }
    catch (error) { if (error.name !== 'AbortError') query('#cardStatus').textContent = '分享暂未完成，可以用下方链接下载。'; }
  } else {
    await showCard();
  }
});

if (new URLSearchParams(location.search).has('sample')) {
  answers.splice(0, answers.length, ...data.sample);
  result();
}
