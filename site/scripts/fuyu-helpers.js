'use strict';

/**
 * 浮屿主题模板辅助函数。
 * 统一负责用户数据的安全输出：HTML 转义交给 EJS 的 <%= %>，
 * 这里只处理 URL 白名单与文本摘要等派生数据。
 */

const decodeEntities = (text) => String(text == null ? '' : text)
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');

const stripTags = (html) => decodeEntities(String(html == null ? '' : html)
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
  .replace(/<code[\s\S]*?<\/code>/gi, ' ')
  .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
  .replace(/<[^>]+>/g, ' '))
  .replace(/\s+/g, ' ')
  .trim();

// 仅允许 http(s) 绝对地址或以 / 开头的站内相对地址
const safeUrl = (value) => {
  const url = String(value == null ? '' : value).trim();
  if (!url) return '';
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  if (/^\/[^\s]*$/.test(url)) return url;
  return '';
};

const toArray = (value) => {
  if (!value) return [];
  if (typeof value.toArray === 'function') return value.toArray();
  return Array.isArray(value) ? value : [];
};

hexo.extend.helper.register('fuyu_url', safeUrl);

hexo.extend.helper.register('fuyu_text', (html, length) => {
  const text = stripTags(html)
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*{2,}/g, ' ')
    .replace(/`+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const limit = Number(length) > 0 ? Number(length) : 120;
  return text.length > limit ? `${text.slice(0, limit).trim()}…` : text;
});

hexo.extend.helper.register('fuyu_minutes', (html) => {
  const text = stripTags(html);
  return Math.max(1, Math.round(text.length / 400));
});

hexo.extend.helper.register('fuyu_years', (posts) => {
  const buckets = new Map();
  toArray(posts).forEach((post) => {
    const year = post && post.date ? post.date.year() : '';
    if (!buckets.has(year)) buckets.set(year, []);
    buckets.get(year).push(post);
  });
  return [...buckets.entries()]
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([year, items]) => ({ year, posts: items }));
});

hexo.extend.helper.register('fuyu_list', toArray);
