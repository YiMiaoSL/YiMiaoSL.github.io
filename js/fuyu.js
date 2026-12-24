/* ==========================================================================
   浮屿 FUYU® — 交互脚本
   页头抽屉 / 搜索浮层 / 相册灯箱 / 音乐播放器 / 评论区 / 入场动效
   ========================================================================== */

(function () {
  'use strict';

  var root = (document.body && document.body.getAttribute('data-root')) || '/';
  if (root.charAt(root.length - 1) !== '/') root += '/';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function toPath(raw) {
    var value = String(raw == null ? '' : raw).trim();
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) {
      try {
        var parsed = new URL(value);
        value = parsed.pathname + parsed.search + parsed.hash;
      } catch (err) {
        return '';
      }
    }
    value = '/' + value.replace(/^\/+/, '');
    return value;
  }

  /* ---------------------------------------------------------------- 页头 */
  function initHeader() {
    var drawer = document.getElementById('mobile-nav');
    var toggle = document.querySelector('[data-nav-toggle]');
    var closeBtn = document.querySelector('[data-nav-close]');
    if (!drawer || !toggle) return;

    function openDrawer() {
      drawer.hidden = false;
      window.requestAnimationFrame(function () {
        drawer.classList.add('is-open');
      });
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', '关闭菜单');
      var firstLink = drawer.querySelector('a, button');
      if (firstLink) firstLink.focus();
      document.documentElement.style.overflow = 'hidden';
    }

    function closeDrawer() {
      drawer.classList.remove('is-open');
      drawer.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', '打开菜单');
      document.documentElement.style.overflow = '';
    }

    toggle.addEventListener('click', function () {
      if (drawer.hidden) openDrawer();
      else closeDrawer();
    });

    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);

    drawer.addEventListener('click', function (event) {
      if (event.target === drawer) closeDrawer();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !drawer.hidden) closeDrawer();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 880 && !drawer.hidden) closeDrawer();
    });

    // 桌面端下拉菜单：点击与键盘均可操作
    document.querySelectorAll('.has-sub').forEach(function (item) {
      var trigger = item.querySelector('.nav-trigger');
      if (!trigger) return;
      trigger.addEventListener('click', function (event) {
        event.preventDefault();
        var expanded = trigger.getAttribute('aria-expanded') === 'true';
        document.querySelectorAll('.has-sub').forEach(function (other) {
          other.classList.remove('is-open');
          var otherTrigger = other.querySelector('.nav-trigger');
          if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
        });
        if (!expanded) {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    });

    document.addEventListener('click', function (event) {
      if (event.target.closest('.has-sub')) return;
      document.querySelectorAll('.has-sub.is-open').forEach(function (item) {
        item.classList.remove('is-open');
        var trigger = item.querySelector('.nav-trigger');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      document.querySelectorAll('.has-sub.is-open').forEach(function (item) {
        item.classList.remove('is-open');
        var trigger = item.querySelector('.nav-trigger');
        if (trigger) {
          trigger.setAttribute('aria-expanded', 'false');
          trigger.focus();
        }
      });
    });
  }

  /* ---------------------------------------------------------------- 搜索 */
  function initSearch() {
    var layer = document.getElementById('search-layer');
    var openBtn = document.querySelector('[data-search-open]');
    var input = document.getElementById('search-input');
    var results = document.getElementById('search-results');
    var status = document.querySelector('[data-search-status]');
    if (!layer || !openBtn || !input || !results) return;

    var entries = null;
    var loading = false;
    var selected = -1;

    function setStatus(text) {
      if (status) status.textContent = text;
    }

    function loadIndex() {
      if (entries || loading) return Promise.resolve(entries || []);
      loading = true;
      setStatus('正在加载搜索索引…');
      return fetch(root + 'search.xml', { credentials: 'same-origin' })
        .then(function (response) {
          if (!response.ok) throw new Error('search index unavailable');
          return response.text();
        })
        .then(function (text) {
          var doc = new DOMParser().parseFromString(text, 'text/xml');
          entries = Array.prototype.slice.call(doc.getElementsByTagName('entry')).map(function (entry) {
            var get = function (tag) {
              var node = entry.getElementsByTagName(tag)[0];
              return node ? node.textContent : '';
            };
            return {
              title: get('title'),
              url: toPath(get('url')),
              content: get('content').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
            };
          }).filter(function (item) { return item.url; });
          loading = false;
          setStatus('匹配文章标题与正文内容');
          return entries;
        })
        .catch(function () {
          loading = false;
          setStatus('搜索索引加载失败，请稍后再试');
          return [];
        });
    }

    function highlight(text, keyword) {
      var index = text.toLowerCase().indexOf(keyword.toLowerCase());
      if (index < 0) return '';
      var start = Math.max(0, index - 30);
      return (start > 0 ? '…' : '') + text.slice(start, start + 90) + (text.length > start + 90 ? '…' : '');
    }

    function render(list, keyword) {
      results.innerHTML = '';
      selected = -1;
      if (!list.length) {
        var empty = document.createElement('li');
        empty.className = 'search-empty';
        empty.textContent = keyword ? '没有匹配的内容，换个关键词试试。' : '输入关键词开始搜索。';
        results.appendChild(empty);
        return;
      }
      list.forEach(function (entry) {
        var li = document.createElement('li');
        var link = document.createElement('a');
        link.className = 'search-result';
        link.href = entry.url;
        var title = document.createElement('span');
        title.className = 'search-result-title';
        title.textContent = entry.title;
        var snippet = document.createElement('span');
        snippet.className = 'search-result-text';
        snippet.textContent = highlight(entry.content, keyword) || entry.content.slice(0, 90);
        link.appendChild(title);
        link.appendChild(snippet);
        li.appendChild(link);
        results.appendChild(li);
      });
    }

    function run(keyword) {
      var term = keyword.trim();
      if (!term) {
        render([], '');
        return;
      }
      loadIndex().then(function (list) {
        var terms = term.toLowerCase().split(/\s+/).filter(Boolean);
        var matched = list.filter(function (entry) {
          var haystack = (entry.title + ' ' + entry.content).toLowerCase();
          return terms.every(function (item) { return haystack.indexOf(item) > -1; });
        }).slice(0, 8);
        render(matched, term);
        if (list.length) {
          setStatus(matched.length ? '找到 ' + matched.length + ' 篇文章，回车打开' : '没有匹配的内容，换个关键词试试');
        }
      });
    }

    function open() {
      layer.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      openBtn.setAttribute('aria-expanded', 'true');
      window.setTimeout(function () { input.focus(); }, 30);
      loadIndex();
      if (input.value.trim()) run(input.value);
    }

    function close() {
      layer.hidden = true;
      document.documentElement.style.overflow = '';
      openBtn.setAttribute('aria-expanded', 'false');
      openBtn.focus();
    }

    openBtn.addEventListener('click', open);
    document.querySelectorAll('[data-search-close]').forEach(function (btn) {
      btn.addEventListener('click', close);
    });

    layer.addEventListener('click', function (event) {
      if (event.target === layer) close();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !layer.hidden) close();
      if ((event.key === '/' || (event.key === 'k' && (event.metaKey || event.ctrlKey))) && layer.hidden) {
        var tag = (event.target && event.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        event.preventDefault();
        open();
      }
    });

    var timer = null;
    input.addEventListener('input', function () {
      window.clearTimeout(timer);
      var value = input.value;
      timer = window.setTimeout(function () { run(value); }, 160);
    });

    function move(step) {
      var links = results.querySelectorAll('.search-result');
      if (!links.length) return;
      selected = (selected + step + links.length) % links.length;
      links.forEach(function (link, index) {
        link.classList.toggle('is-selected', index === selected);
      });
      links[selected].scrollIntoView({ block: 'nearest' });
    }

    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        move(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        move(-1);
      } else if (event.key === 'Enter') {
        var links = results.querySelectorAll('.search-result');
        var target = selected > -1 ? links[selected] : links[0];
        if (target) {
          event.preventDefault();
          window.location.href = target.getAttribute('href');
        }
      }
    });
  }

  /* -------------------------------------------------------------- 灯箱 */
  function initLightbox() {
    var dialog = document.querySelector('[data-lightbox]');
    var items = document.querySelectorAll('[data-photo]');
    if (!dialog || !items.length || typeof dialog.showModal !== 'function') return;
    var image = dialog.querySelector('[data-lightbox-img]');
    var caption = dialog.querySelector('[data-lightbox-caption]');
    var closeBtn = dialog.querySelector('[data-lightbox-close]');

    items.forEach(function (item) {
      item.addEventListener('click', function () {
        if (image) {
          image.src = item.getAttribute('data-src') || '';
          image.alt = item.getAttribute('data-caption') || '';
        }
        if (caption) caption.textContent = item.getAttribute('data-caption') || '';
        dialog.showModal();
      });
    });

    function closeDialog() {
      if (dialog.open) dialog.close();
    }

    if (closeBtn) closeBtn.addEventListener('click', closeDialog);
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) closeDialog();
    });
  }

  /* ------------------------------------------------------------ 音乐馆 */
  function initMusic() {
    var box = document.querySelector('[data-music]');
    if (!box) return;
    var audio = box.querySelector('[data-player-audio]');
    var toggle = box.querySelector('[data-player-toggle]');
    var prevBtn = box.querySelector('[data-player-prev]');
    var nextBtn = box.querySelector('[data-player-next]');
    var nameEl = box.querySelector('[data-player-name]');
    var artistEl = box.querySelector('[data-player-artist]');
    var coverEl = box.querySelector('[data-player-cover]');
    var listEl = box.querySelector('[data-track-list]');
    var statusEl = box.querySelector('[data-music-status]');
    var lyricsPanel = box.querySelector('[data-lyrics-panel]');
    var lyricsEl = box.querySelector('[data-lyrics]');
    if (!audio || !listEl) return;

    var tracks = [];
    var index = 0;
    var listButtons = [];

    function setStatus(text) {
      if (statusEl) statusEl.textContent = text;
    }

    function stripLrc(text) {
      return text.split(/\r?\n/).map(function (line) {
        return line.replace(/\[[^\]]*\]/g, '').trim();
      }).filter(Boolean).join('\n');
    }

    function loadLyrics(track) {
      if (!lyricsPanel || !lyricsEl) return;
      if (!track || !track.lrc) {
        lyricsPanel.hidden = true;
        lyricsEl.textContent = '';
        return;
      }
      lyricsEl.textContent = '正在加载歌词…';
      lyricsPanel.hidden = false;
      fetch(track.lrc, { mode: 'cors' })
        .then(function (response) {
          if (!response.ok) throw new Error('lyrics unavailable');
          return response.text();
        })
        .then(function (text) {
          var plain = stripLrc(text);
          lyricsEl.textContent = plain || '这首歌暂时没有歌词。';
        })
        .catch(function () {
          lyricsEl.textContent = '歌词加载失败（可能受跨域限制）。';
        });
    }

    function paint() {
      var track = tracks[index];
      if (!track) return;
      if (nameEl) nameEl.textContent = track.name || '未命名曲目';
      if (artistEl) artistEl.textContent = track.artist || '未知歌手';
      if (coverEl) {
        coverEl.alt = track.name || '';
        coverEl.onerror = function () { coverEl.style.display = 'none'; };
        if (track.cover) {
          coverEl.src = track.cover;
          coverEl.style.display = '';
        } else {
          coverEl.removeAttribute('src');
          coverEl.style.display = 'none';
        }
      }
      listButtons.forEach(function (button, i) {
        button.parentNode.classList.toggle('is-active', i === index);
      });
      audio.src = track.url || '';
      loadLyrics(track);
    }

    function play(at) {
      if (typeof at === 'number') index = (at + tracks.length) % tracks.length;
      paint();
      var promise = audio.play();
      if (promise && typeof promise.catch === 'function') promise.catch(function () {});
    }

    function buildList() {
      listEl.innerHTML = '';
      listButtons = [];
      tracks.forEach(function (track, i) {
        var li = document.createElement('li');
        li.className = 'track-item';
        var button = document.createElement('button');
        button.type = 'button';

        var num = document.createElement('span');
        num.className = 'track-index';
        num.textContent = String(i + 1).padStart(2, '0');

        var title = document.createElement('span');
        title.className = 'track-name';
        title.textContent = track.name || '未命名曲目';

        var artist = document.createElement('span');
        artist.className = 'track-artist';
        artist.textContent = track.artist || '';

        button.appendChild(num);
        button.appendChild(title);
        button.appendChild(artist);
        button.addEventListener('click', function () { play(i); });
        li.appendChild(button);
        listEl.appendChild(li);
        listButtons.push(button);
      });
    }

    if (toggle) {
      toggle.addEventListener('click', function () {
        if (!tracks.length) return;
        if (audio.paused) play();
        else audio.pause();
      });
    }
    if (prevBtn) prevBtn.addEventListener('click', function () { play(index - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { play(index + 1); });

    audio.addEventListener('play', function () {
      if (!toggle) return;
      toggle.classList.add('is-playing');
      toggle.setAttribute('aria-label', '暂停');
    });
    audio.addEventListener('pause', function () {
      if (!toggle) return;
      toggle.classList.remove('is-playing');
      toggle.setAttribute('aria-label', '播放');
    });
    audio.addEventListener('ended', function () { play(index + 1); });

    var source = box.getAttribute('data-src') || (root + 'json/music.json');
    fetch(source, { credentials: 'same-origin' })
      .then(function (response) {
        if (!response.ok) throw new Error('playlist unavailable');
        return response.json();
      })
      .then(function (data) {
        tracks = (Array.isArray(data) ? data : []).filter(function (track) {
          return track && /^https?:\/\//i.test(String(track.url || ''));
        });
        buildList();
        if (!tracks.length) {
          setStatus('歌单还是空的。');
          return;
        }
        setStatus('共 ' + tracks.length + ' 首，点击任意一首开始播放。');
        paint();
      })
      .catch(function () {
        setStatus('歌单加载失败，请稍后再试。');
      });
  }

  /* ------------------------------------------------------------ 评论区 */
  function initGiscus() {
    var targets = document.querySelectorAll('[data-giscus]');
    if (!targets.length) return;

    function resolveTheme(el) {
      var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      return dark ? (el.getAttribute('data-theme-dark') || 'dark') : (el.getAttribute('data-theme-light') || 'light');
    }

    targets.forEach(function (el) {
      var repo = el.getAttribute('data-repo');
      var repoId = el.getAttribute('data-repo-id');
      var categoryId = el.getAttribute('data-category-id');
      if (!repo || !repoId || !categoryId) return;

      var script = document.createElement('script');
      script.src = 'https://giscus.app/client.js';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-repo', repo);
      script.setAttribute('data-repo-id', repoId);
      script.setAttribute('data-category-id', categoryId);
      script.setAttribute('data-mapping', el.getAttribute('data-mapping') || 'pathname');
      script.setAttribute('data-strict', '0');
      script.setAttribute('data-reactions-enabled', el.getAttribute('data-reactions-enabled') || '1');
      script.setAttribute('data-emit-metadata', '0');
      script.setAttribute('data-input-position', el.getAttribute('data-input-position') || 'bottom');
      script.setAttribute('data-theme', resolveTheme(el));
      script.setAttribute('data-lang', el.getAttribute('data-lang') || 'zh-CN');
      script.setAttribute('data-loading', 'lazy');
      el.appendChild(script);
    });
  }

  /* ------------------------------------------------------------ 文章目录 */
  function initToc() {
    var article = document.querySelector('[data-article]');
    var toc = document.querySelector('[data-toc]');
    var nav = document.querySelector('[data-toc-nav]');
    if (!article || !toc || !nav) return;

    var heads = Array.prototype.slice.call(article.querySelectorAll('h1, h2, h3')).filter(function (head) {
      return (head.textContent || '').trim();
    });

    if (heads.length < 2) {
      toc.hidden = true;
      return;
    }

    function slugify(text) {
      return String(text).trim().toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\w\u4e00-\u9fa5-]/g, '');
    }

    // 构建层级树：h1/h2/h3 依次归属最近的上一级，避免长目录平铺溢出
    var used = {};
    var roots = [];
    var stack = [];
    var links = [];

    heads.forEach(function (head, index) {
      if (!head.id) {
        var base = slugify(head.textContent) || ('section-' + (index + 1));
        var id = base;
        var n = 2;
        while (used[id] || document.getElementById(id)) {
          id = base + '-' + (n++);
        }
        head.id = id;
      }
      used[head.id] = true;

      var level = Number(head.tagName.charAt(1));
      var node = { head: head, level: level, children: [], parent: null, collapsed: false };
      while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
      if (stack.length) {
        node.parent = stack[stack.length - 1];
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
      stack.push(node);
    });

    function setCollapsed(node, collapsed) {
      node.collapsed = collapsed;
      if (node.li) node.li.classList.toggle('is-collapsed', collapsed);
      if (node.caret) node.caret.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    }

    function buildNodes(nodes, container) {
      nodes.forEach(function (node) {
        var li = document.createElement('li');
        li.className = 'toc-item';
        node.li = li;

        var row = document.createElement('div');
        row.className = 'toc-row';

        var link = document.createElement('a');
        link.className = 'toc-link level-' + node.level;
        link.href = '#' + node.head.id;
        link.textContent = node.head.textContent.trim();
        row.appendChild(link);
        links.push({ link: link, head: node.head, node: node });

        if (node.children.length) {
          var caret = document.createElement('button');
          caret.type = 'button';
          caret.className = 'toc-caret';
          caret.textContent = '⌄';
          caret.setAttribute('aria-label', '展开或收起子目录');
          node.caret = caret;
          row.appendChild(caret);

          var children = document.createElement('ol');
          children.className = 'toc-children';
          li.appendChild(row);
          li.appendChild(children);
          buildNodes(node.children, children);
          setCollapsed(node, true);

          caret.addEventListener('click', function () {
            setCollapsed(node, !node.collapsed);
          });
        } else {
          li.appendChild(row);
        }

        container.appendChild(li);
      });
    }

    var list = document.createElement('ol');
    list.className = 'toc-list';
    nav.appendChild(list);
    buildNodes(roots, list);

    document.querySelectorAll('[data-toc-count]').forEach(function (el) {
      el.textContent = String(heads.length);
    });

    function expandAncestors(node) {
      var current = node;
      while (current) {
        if (current.children.length) setCollapsed(current, false);
        current = current.parent;
      }
    }

    function revealActive(link) {
      if (nav.scrollHeight <= nav.clientHeight) return;
      var top = link.offsetTop;
      if (top < nav.scrollTop + 8 || top > nav.scrollTop + nav.clientHeight - 32) {
        nav.scrollTop = Math.max(0, top - nav.clientHeight / 2);
      }
    }

    var current = -1;
    var ticking = false;

    function updateActive() {
      ticking = false;
      var index = 0;
      links.forEach(function (item, i) {
        if (item.head.getBoundingClientRect().top - 110 <= 0) index = i;
      });
      if (index === current) return;
      current = index;
      links.forEach(function (item, i) {
        item.link.classList.toggle('is-active', i === index);
      });
      expandAncestors(links[index].node);
      revealActive(links[index].link);
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateActive);
    }, { passive: true });

    updateActive();

    links.forEach(function (item) {
      item.link.addEventListener('click', function (event) {
        event.preventDefault();
        var top = item.head.getBoundingClientRect().top + window.pageYOffset - 88;
        window.scrollTo({ top: top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', '#' + item.head.id);
        }
        expandAncestors(item.node);
        toc.classList.remove('is-open');
      });
    });

    var toggle = document.querySelector('[data-toc-toggle]');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = toc.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    var topLink = document.querySelector('[data-toc-top]');
    if (topLink) {
      topLink.addEventListener('click', function (event) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      });
    }
  }

  /* -------------------------------------------------- 代码块卡片与折叠 */
  function initCodeBlocks() {
    var article = document.querySelector('[data-article]');
    if (!article) return;

    function markCopied(button) {
      button.classList.add('is-done');
      button.textContent = '已复制';
      window.setTimeout(function () {
        button.classList.remove('is-done');
        button.textContent = '复制';
      }, 1600);
    }

    function copyText(text, button) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          markCopied(button);
        }).catch(function () {
          button.textContent = '复制失败';
        });
        return;
      }
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        markCopied(button);
      } catch (err) {
        button.textContent = '复制失败';
      }
      document.body.removeChild(area);
    }

    Array.prototype.slice.call(article.querySelectorAll('figure.highlight, pre')).forEach(function (block) {
      if (block.closest('.code-card')) return;
      if (block.closest('.mermaid-block')) return;

      var isFigure = block.tagName === 'FIGURE';
      var pre = isFigure ? block.querySelector('pre') : block;
      if (!pre) return;

      var language = 'CODE';
      var classNames = (block.className || '') + ' ' + (pre.className || '');
      var matched = classNames.match(/(?:language-|highlight\s+)([\w+#.-]+)/i);
      if (matched) language = matched[1];

      var card = document.createElement('div');
      card.className = 'code-card';

      var head = document.createElement('div');
      head.className = 'code-head';

      var langEl = document.createElement('span');
      langEl.className = 'code-lang';
      langEl.textContent = language;

      var tools = document.createElement('div');
      tools.className = 'code-tools';

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'code-btn';
      copyBtn.textContent = '复制';
      copyBtn.addEventListener('click', function () {
        copyText(pre.innerText, copyBtn);
      });

      var body = document.createElement('div');
      body.className = 'code-body';

      block.parentNode.insertBefore(card, block);
      body.appendChild(block);
      head.appendChild(langEl);
      head.appendChild(tools);
      tools.appendChild(copyBtn);
      card.appendChild(head);
      card.appendChild(body);

      var lineCount = pre.querySelectorAll('.line').length || pre.textContent.split('\n').length;
      if (lineCount > 18) {
        card.classList.add('is-collapsed');
        var expandBtn = document.createElement('button');
        expandBtn.type = 'button';
        expandBtn.className = 'code-btn';
        expandBtn.textContent = '展开全部';
        expandBtn.addEventListener('click', function () {
          var collapsed = card.classList.toggle('is-collapsed');
          expandBtn.textContent = collapsed ? '展开全部' : '收起';
        });
        tools.appendChild(expandBtn);
      }
    });
  }

  /* ------------------------------------------------------------ Mermaid */
  var mermaidPromise = null;

  function loadMermaid() {
    if (mermaidPromise) return mermaidPromise;
    mermaidPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = root + 'js/vendor/mermaid.min.js';
      script.async = true;
      script.onload = function () {
        if (window.mermaid) resolve(window.mermaid);
        else reject(new Error('mermaid missing'));
      };
      script.onerror = function () { reject(new Error('mermaid unavailable')); };
      document.head.appendChild(script);
    });
    return mermaidPromise;
  }

  function initMermaid() {
    var article = document.querySelector('[data-article]');
    if (!article) return;
    var nodes = article.querySelectorAll('pre > code.language-mermaid, pre.language-mermaid');
    if (!nodes.length) return;

    var items = [];
    Array.prototype.slice.call(nodes).forEach(function (node) {
      var pre = node.tagName === 'PRE' ? node : node.closest('pre');
      if (!pre || pre.closest('.mermaid-block')) return;
      var code = node.tagName === 'CODE' ? node : pre.querySelector('code');
      var container = document.createElement('div');
      container.className = 'mermaid-block';
      container.style.width = '100%';
      pre.parentNode.insertBefore(container, pre);
      container.appendChild(pre);
      pre.classList.add('mermaid-source');
      items.push({ container: container, source: (code ? code.textContent : pre.textContent) || '' });
    });
    if (!items.length) return;

    function fail(item) {
      item.container.classList.add('is-failed');
      if (item.container.querySelector('.mermaid-error')) return;
      var note = document.createElement('p');
      note.className = 'mermaid-error';
      note.textContent = '图表渲染失败，已保留原始代码。';
      item.container.appendChild(note);
    }

    loadMermaid().then(function (mermaid) {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        themeVariables: {
          primaryColor: '#173F33',
          primaryTextColor: '#FFFEF8',
          primaryBorderColor: '#173F33',
          lineColor: '#6B7670',
          fontFamily: 'Inter, PingFang SC, sans-serif'
        }
      });

      items.forEach(function (item, index) {
        var id = 'fuyu-mermaid-' + index + '-' + Date.now().toString(36);
        var rendered;
        try {
          rendered = mermaid.render(id, item.source);
        } catch (err) {
          fail(item);
          return;
        }
        Promise.resolve(rendered).then(function (result) {
          item.container.innerHTML = result.svg;
          item.container.classList.add('is-rendered');
          var svg = item.container.querySelector('svg');
          if (svg) {
            svg.removeAttribute('height');
            svg.style.maxWidth = '100%';
            svg.setAttribute('role', 'img');
          }
          if (typeof result.bindFunctions === 'function') result.bindFunctions(item.container);
        }).catch(function () {
          var stale = document.getElementById('d' + id) || document.getElementById(id);
          if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
          fail(item);
        });
      });
    }).catch(function () {
      items.forEach(fail);
    });
  }

  /* ------------------------------------------------------------ 入场动效 */
  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    if (reduceMotion.matches || typeof IntersectionObserver !== 'function') {
      items.forEach(function (item) { item.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -60px 0px', threshold: 0.05 });
    items.forEach(function (item) { observer.observe(item); });
  }

  function boot() {
    initHeader();
    initSearch();
    initToc();
    initMermaid();
    initCodeBlocks();
    initLightbox();
    initMusic();
    initGiscus();
    initReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
