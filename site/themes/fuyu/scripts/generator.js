'use strict';

// 生成品牌风格的 404 页面
hexo.extend.generator.register('fuyu_404', () => ({
  path: '404.html',
  layout: '404',
  data: {
    title: '页面没有找到',
    path: '404.html',
  },
}));
