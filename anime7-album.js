const button = document.querySelector('#shareAll');
const status = document.querySelector('#shareStatus');
const links = [...document.querySelectorAll('.gallery figure a')];
const copy = document.querySelector('#copy');
const caption = document.querySelector('#captionText');
let files = [];

async function prepare() {
  try {
    if (!navigator.share || !navigator.canShare) {
      button.textContent = '当前浏览器未提供图片分享';
      status.textContent = '可以在手机系统浏览器里打开本页试试，或点开任一原图保存。';
      return;
    }
    files = [];
    for (let start = 0; start < links.length; start += 4) {
      const group = links.slice(start, start + 4);
      files.push(...await Promise.all(group.map(async link => {
        const response = await fetch(link.href);
        if (!response.ok) throw new Error('原图没有加载完成');
        const blob = await response.blob();
        if (blob.type !== 'image/jpeg') throw new Error('文件格式错误');
        return new File([blob], link.dataset.file, { type: 'image/jpeg' });
      })));
    }
    if (!navigator.canShare({ files })) {
      button.textContent = '当前浏览器未提供批量分享';
      status.textContent = '可以尝试在 Safari 或 Chrome 中打开，或点开任一原图保存。';
      return;
    }
    button.disabled = false;
    button.textContent = '将 10 张图片交给系统菜单';
    status.textContent = 'iPhone 用 Safari 打开后，在菜单中选择「存储 10 张图像」。安卓可在 Chrome 试用，系统菜单显示的选项因机型而异。';
  } catch {
    button.disabled = false;
    button.textContent = '重新准备全部图片';
    status.textContent = '原图暂未加载完整，可重试。';
    files = [];
  }
}

button.addEventListener('click', async () => {
  if (!files.length) {
    button.disabled = true;
    button.textContent = '正在准备 10 张高清图…';
    await prepare();
    return;
  }
  try { await navigator.share({ files }); }
  catch (error) { if (error.name !== 'AbortError') status.textContent = '系统分享暂未完成，也可以逐张打开原图保存。'; }
});
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(caption.value);
    copy.textContent = '已复制';
  } catch {
    caption.focus();
    caption.select();
  }
});
await prepare();
