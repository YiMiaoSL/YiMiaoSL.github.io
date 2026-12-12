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
