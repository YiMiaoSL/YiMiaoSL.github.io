'use strict';

/**
 * 合集 / 连载。
 * 数据来源：source/_data/series.yml
 * 文章归属：front matter 中的 series（合集 id）与 series_order（章节序号，可缺省）
 */

const LOCALE = 'zh-Hans-CN';

const toText = (value) => String(value == null ? '' : value).trim();

const toList = (value) => {
  if (!value) return [];
  if (typeof value.toArray === 'function') return value.toArray();
  return Array.isArray(value) ? value : [];
};

// series_order 缺失或非法时返回 null，交由日期排序兜底
const orderOf = (post) => {
  if (!post) return null;
  const raw = post.series_order;
  if (raw == null || raw === '') return null;
  const order = Number(raw);
  return Number.isFinite(order) ? order : null;
};

const compareChapters = (a, b) => {
  const orderA = orderOf(a);
  const orderB = orderOf(b);
  if (orderA !== null && orderB !== null && orderA !== orderB) return orderA - orderB;
  if (orderA !== null && orderB === null) return -1;
  if (orderA === null && orderB !== null) return 1;
  const dateA = a.date ? a.date.valueOf() : 0;
  const dateB = b.date ? b.date.valueOf() : 0;
  return dateA - dateB;
};

/**
 * 聚合成合集数组：合集按 order 升序、同序按 title；章节按 series_order 升序、缺失按日期升序。
 * 未在 series.yml 中定义的 series id 会被忽略，也不会影响其它页面。
 */
const buildSeries = (posts, data) => {
  const definitions = Array.isArray(data) ? data : [];
  const groups = new Map();

  definitions.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const id = toText(item.id);
    if (!id || groups.has(id)) return;
    const order = Number(item.order);
    groups.set(id, {
      id,
      title: toText(item.title) || id,
      description: toText(item.description),
      cover: toText(item.cover),
      order: Number.isFinite(order) ? order : definitions.length + 1,
      posts: [],
      count: 0,
    });
  });

  toList(posts).forEach((post) => {
    if (!post || typeof post !== 'object') return;
    const group = groups.get(toText(post.series));
    if (!group) return;
    group.posts.push(post);
  });

  const list = Array.from(groups.values());
  list.forEach((group) => {
    group.posts.sort(compareChapters);
    group.count = group.posts.length;
  });
  list.sort((a, b) => (a.order !== b.order
    ? a.order - b.order
    : a.title.localeCompare(b.title, LOCALE)));

  return list;
};

const resolveFrom = (context) => {
  const site = (context && context.site) || {};
  const posts = site.posts || hexo.locals.get('posts');
  const data = site.data && site.data.series ? site.data.series : (hexo.locals.get('data') || {}).series;
  return buildSeries(posts, data);
};

hexo.extend.helper.register('series_list', function () {
  return resolveFrom(this);
});

hexo.extend.helper.register('series_of_page', function (page) {
  const target = page || this.page;
  const id = target ? toText(target.series) : '';
  if (!id) return null;

  const group = resolveFrom(this).find((item) => item.id === id);
  if (!group) return null;

  const index = group.posts.findIndex((post) => (target.path && post.path === target.path)
    || (post._id && target._id && String(post._id) === String(target._id)));
  if (index < 0) return null;

  return {
    series: group,
    index: index + 1,
    total: group.posts.length,
    prev: index > 0 ? group.posts[index - 1] : null,
    next: index < group.posts.length - 1 ? group.posts[index + 1] : null,
  };
});

hexo.extend.generator.register('fuyu_series', function (locals) {
  const groups = buildSeries(locals.posts, (locals.data || {}).series);
  return groups.map((group) => ({
    path: `series/${group.id}/index.html`,
    layout: 'series-detail',
    data: {
      title: group.title,
      description: group.description,
      series: group,
      comments: false,
    },
  }));
});
