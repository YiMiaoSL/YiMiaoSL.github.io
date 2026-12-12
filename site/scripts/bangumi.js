'use strict';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[char]));

const safeUrl = (value) => {
  const url = String(value ?? '').trim();
  return /^(https?:)?\/\//i.test(url) || /^(\/|\.{1,2}\/|#)/.test(url) ? url : '';
};

hexo.extend.tag.register('bangumi', () => {
  const data = hexo.locals.get('data');
  const items = Array.isArray(data.bangumi) ? data.bangumi : [];

  if (items.length === 0) {
    return '<p class="bangumi-empty">还没有添加追番记录</p>';
  }

  const list = items.map((item) => {
    const title = String(item.title ?? '未命名');
    const cover = safeUrl(item.cover);
    const url = safeUrl(item.url);
    const total = Number(item.total);
    const current = Number(item.progress);
    const hasProgress = Number.isFinite(total) && total > 0;
    const progress = hasProgress && Number.isFinite(current)
      ? Math.min(Math.max(current, 0), total)
      : 0;
    const percent = hasProgress ? Math.round((progress / total) * 100) : 0;

    return `<li class="bangumi-item">
      ${cover ? `<img class="bangumi-cover" src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" loading="lazy">` : ''}
      <div class="bangumi-info">
        <h2 class="bangumi-title">${escapeHtml(title)}</h2>
        ${item.status ? `<p class="bangumi-status">${escapeHtml(item.status)}</p>` : ''}
        ${hasProgress ? `<div class="bangumi-progress" role="progressbar" aria-label="${escapeHtml(title)}观看进度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${progress}"><span style="width:${percent}%"></span></div><p class="bangumi-progress-text">${progress} / ${total}</p>` : ''}
        ${item.description ? `<p class="bangumi-description">${escapeHtml(item.description)}</p>` : ''}
        ${url ? `<a class="bangumi-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer nofollow">查看详情</a>` : ''}
      </div>
    </li>`;
  }).join('');

  return `<ul class="bangumi-list">${list}</ul>`;
});
