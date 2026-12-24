'use strict';

/**
 * Mermaid 代码块预处理。
 * Hexo 内置的 before_post_render/backtick_code_block 会把 ``` 代码块提前转成高亮 HTML，
 * 这里以更高优先级把 ```mermaid 换成普通的 <pre><code class="language-mermaid">，
 * 让前端按需加载主题内置的 mermaid 并渲染成图，同时保留原始代码。
 */

const rFence = /^([ \t]*)(`{3,}|~{3,})[ \t]*mermaid[ \t]*\r?\n([\s\S]*?)^[ \t]*\2[ \t]*$/gm;

const escapeHTML = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

hexo.extend.filter.register('before_post_render', (data) => {
  if (!data || typeof data.content !== 'string' || data.content.indexOf('mermaid') === -1) return data;

  data.content = data.content.replace(rFence, (match, indent, fence, code) => {
    const source = String(code).replace(/\r?\n$/, '');
    return `${indent}<pre class="mermaid-source"><code class="language-mermaid">${escapeHTML(source)}</code></pre>`;
  });

  return data;
}, 5);
