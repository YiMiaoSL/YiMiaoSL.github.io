/* ==========================================================================
   浮屿 FUYU® — 工具箱 / TOOLBOX
   所有工具均在浏览器本地运行，不请求任何外部接口。
   ========================================================================== */
(function () {
  'use strict';

  var hasDOM = typeof document !== 'undefined';

  function all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function card(key) {
    return document.querySelector('[data-tool="' + key + '"]');
  }

  function setOut(el, text) {
    if (el) el.textContent = text === null || text === undefined ? '' : String(text);
  }

  function setStatus(el, text, kind) {
    if (!el) return;
    el.textContent = text || '';
    el.classList.remove('is-ok', 'is-error');
    if (kind === 'ok') el.classList.add('is-ok');
    else if (kind === 'error') el.classList.add('is-error');
  }

  function clamp(value, min, max) {
    var num = Number(value);
    if (!isFinite(num)) num = min;
    return Math.min(max, Math.max(min, num));
  }

  function formatBytes(bytes) {
    if (!isFinite(bytes) || bytes < 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  /* ------------------------------------------------------------ 复制 */

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(text) {
    return new Promise(function (resolve, reject) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(resolve).catch(function () {
          legacyCopy(text) ? resolve() : reject(new Error('copy failed'));
        });
        return;
      }
      legacyCopy(text) ? resolve() : reject(new Error('copy failed'));
    });
  }

  function flash(btn, label, text) {
    btn.textContent = text;
    btn.classList.toggle('is-done', text === '已复制');
    window.clearTimeout(btn.__copyTimer);
    btn.__copyTimer = window.setTimeout(function () {
      btn.textContent = label;
      btn.classList.remove('is-done');
    }, 1500);
  }

  function initCopyButtons() {
    all('[data-copy-target]').forEach(function (btn) {
      var label = btn.textContent;
      btn.addEventListener('click', function () {
        var target = byId(btn.getAttribute('data-copy-target'));
        var text = target ? (target.textContent || '') : '';
        if (!text.trim()) {
          flash(btn, label, '暂无内容');
          return;
        }
        copyText(text).then(function () {
          flash(btn, label, '已复制');
        }).catch(function () {
          flash(btn, label, '复制失败');
        });
      });
    });
  }

  /* ------------------------------------------------------------ 分类标签 */

  function initTabs() {
    var list = document.querySelector('.tool-tabs');
    if (!list) return;
    var tabs = all('[role="tab"]', list);

    function select(tab, focus) {
      tabs.forEach(function (item) {
        var on = item === tab;
        item.setAttribute('aria-selected', on ? 'true' : 'false');
        item.tabIndex = on ? 0 : -1;
        item.classList.toggle('is-active', on);
        var panel = byId(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        select(tab, false);
      });
      tab.addEventListener('keydown', function (event) {
        var next = -1;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next < 0) return;
        event.preventDefault();
        select(tabs[next], true);
      });
    });
  }

  /* ------------------------------------------------------------ 01 JSON */

  function initJson() {
    var root = card('json');
    if (!root) return;
    var input = byId('json-input');
    var indent = byId('json-indent');
    var out = byId('json-out');
    var status = root.querySelector('[data-status]');

    function parse() {
      var raw = input.value;
      if (!raw.trim()) {
        setStatus(status, '请先输入 JSON 内容。', 'error');
        return null;
      }
      try {
        return { value: JSON.parse(raw) };
      } catch (err) {
        var message = err && err.message ? err.message : String(err);
        var lineMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
        var posMatch = message.match(/position\s+(\d+)/i);
        var line = 0;
        var column = 0;
        if (lineMatch) {
          line = Number(lineMatch[1]);
          column = Number(lineMatch[2]);
        } else if (posMatch) {
          var pos = Math.min(Number(posMatch[1]), raw.length);
          var before = raw.slice(0, pos);
          line = before.split('\n').length;
          column = pos - before.lastIndexOf('\n');
        }
        var where = line ? '第 ' + line + ' 行第 ' + column + ' 列附近' : '输入内容';
        setOut(out, '解析失败\n' + where + '存在语法错误。\n' + message);
        setStatus(status, where + '有语法错误：' + message, 'error');
        return null;
      }
    }

    root.querySelector('[data-act="json-format"]').addEventListener('click', function () {
      var result = parse();
      if (!result) return;
      var text = JSON.stringify(result.value, null, clamp(indent.value, 2, 4));
      setOut(out, text);
      setStatus(status, '格式化完成，共 ' + text.split('\n').length + ' 行。', 'ok');
    });

    root.querySelector('[data-act="json-minify"]').addEventListener('click', function () {
      var result = parse();
      if (!result) return;
      var text = JSON.stringify(result.value);
      setOut(out, text);
      setStatus(status, '压缩完成，共 ' + text.length + ' 个字符。', 'ok');
    });

    root.querySelector('[data-act="json-validate"]').addEventListener('click', function () {
      var result = parse();
      if (!result) return;
      var value = result.value;
      var lines = ['JSON 合法'];
      if (Array.isArray(value)) {
        lines.push('类型：数组');
        lines.push('数组长度：' + value.length);
      } else if (value !== null && typeof value === 'object') {
        lines.push('类型：对象');
        lines.push('顶层键数：' + Object.keys(value).length);
      } else {
        lines.push('类型：' + (value === null ? 'null' : typeof value));
        lines.push('值：' + JSON.stringify(value));
      }
      setOut(out, lines.join('\n'));
      setStatus(status, 'JSON 合法。', 'ok');
    });
  }

  /* ------------------------------------------------------------ 02 Base64 */

  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var parts = [];
    for (var i = 0; i < bytes.length; i += 0x8000) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    }
    return btoa(parts.join(''));
  }

  function base64ToUtf8(base64) {
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  function initBase64() {
    var root = card('base64');
    if (!root) return;
    var input = byId('b64-input');
    var out = byId('b64-out');
    var status = root.querySelector('[data-status]');

    root.querySelector('[data-act="b64-encode"]').addEventListener('click', function () {
      var text = input.value;
      if (!text) {
        setStatus(status, '请先输入要编码的文本。', 'error');
        return;
      }
      try {
        var encoded = utf8ToBase64(text);
        setOut(out, encoded);
        setStatus(status, '已按 UTF-8 编码，共 ' + encoded.length + ' 个字符。', 'ok');
      } catch (err) {
        setStatus(status, '编码失败：' + (err && err.message ? err.message : '未知错误'), 'error');
      }
    });

    root.querySelector('[data-act="b64-decode"]').addEventListener('click', function () {
      var raw = input.value.replace(/\s+/g, '');
      if (!raw) {
        setStatus(status, '请先输入要解码的 Base64。', 'error');
        return;
      }
      if (raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
        setOut(out, '');
        setStatus(status, '不是有效的 Base64：只能包含 A–Z a–z 0–9 + /，且长度需为 4 的倍数。', 'error');
        return;
      }
      var decoded;
      try {
        decoded = base64ToUtf8(raw);
      } catch (err) {
        setOut(out, '');
        setStatus(status, '解码失败：内容不是有效的 UTF-8 文本，可能是二进制数据或 Base64 有误。', 'error');
        return;
      }
      setOut(out, decoded);
      setStatus(status, '解码完成，共 ' + decoded.length + ' 个字符。', 'ok');
    });
  }

  /* ------------------------------------------------------------ 03 URL */

  function initUrl() {
    var root = card('url');
    if (!root) return;
    var input = byId('url-input');
    var out = byId('url-out');
    var status = root.querySelector('[data-status]');

    root.querySelector('[data-act="url-encode"]').addEventListener('click', function () {
      var text = input.value;
      if (!text) {
        setStatus(status, '请先输入要编码的文本。', 'error');
        return;
      }
      try {
        var encoded = encodeURIComponent(text);
        setOut(out, encoded);
        setStatus(status, '编码完成。', 'ok');
      } catch (err) {
        setStatus(status, '编码失败：' + (err && err.message ? err.message : '未知错误'), 'error');
      }
    });

    root.querySelector('[data-act="url-decode"]').addEventListener('click', function () {
      var text = input.value;
      if (!text) {
        setStatus(status, '请先输入要解码的文本。', 'error');
        return;
      }
      try {
        var decoded = decodeURIComponent(text);
        setOut(out, decoded);
        setStatus(status, '解码完成。', 'ok');
      } catch (err) {
        setOut(out, '');
        setStatus(status, '含有非法的百分号编码（例如单独的 % 或 %ZZ），无法解码。', 'error');
      }
    });
  }

  /* ------------------------------------------------------------ 04 时间戳 */

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function formatLocalTime(date) {
    return date.getFullYear() + '/' + pad2(date.getMonth() + 1) + '/' + pad2(date.getDate()) +
      ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds());
  }

  function timeReport(ms, source) {
    var date = new Date(ms);
    if (isNaN(date.getTime())) return '';
    return [
      '输入：' + source,
      '本地时间：' + formatLocalTime(date),
      'ISO 8601：' + date.toISOString(),
      '时间戳（秒）：' + Math.floor(ms / 1000),
      '时间戳（毫秒）：' + ms
    ].join('\n');
  }

  function initTime() {
    var root = card('time');
    if (!root) return;
    var tsInput = byId('ts-input');
    var dtInput = byId('dt-input');
    var out = byId('time-out');
    var status = root.querySelector('[data-status]');

    function convertTs() {
      var raw = tsInput.value.trim();
      if (!raw) {
        setStatus(status, '请输入时间戳。', 'error');
        return;
      }
      if (!/^-?\d+(\.\d+)?$/.test(raw)) {
        setStatus(status, '只能输入数字时间戳（秒或毫秒）。', 'error');
        return;
      }
      var num = Number(raw);
      var isSecond = Math.abs(num) < 1e11;
      var ms = Math.round(isSecond ? num * 1000 : num);
      var report = timeReport(ms, raw + '（' + (isSecond ? '秒' : '毫秒') + '）');
      if (!report) {
        setStatus(status, '时间戳超出可表示范围（约 1970 年前后 28 万年）。', 'error');
        return;
      }
      setOut(out, report);
      setStatus(status, '已识别为' + (isSecond ? '秒' : '毫秒') + '时间戳。', 'ok');
    }

    root.querySelector('[data-act="ts-convert"]').addEventListener('click', convertTs);

    root.querySelector('[data-act="ts-now"]').addEventListener('click', function () {
      tsInput.value = String(Math.floor(Date.now() / 1000));
      convertTs();
    });

    root.querySelector('[data-act="dt-convert"]').addEventListener('click', function () {
      if (!dtInput.value) {
        setStatus(status, '请先选择日期与时间。', 'error');
        return;
      }
      var date = new Date(dtInput.value);
      if (isNaN(date.getTime())) {
        setStatus(status, '无法解析该日期时间。', 'error');
        return;
      }
      setOut(out, timeReport(date.getTime(), dtInput.value.replace('T', ' ') + '（本地时间）'));
      setStatus(status, '已转换为时间戳。', 'ok');
    });
  }

  /* ------------------------------------------------------------ 05 哈希 */

  var MD5_SHIFTS = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ];

  var MD5_TABLE = (function () {
    var table = [];
    for (var i = 0; i < 64; i++) {
      table.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
    }
    return table;
  })();

  function md5Hex(text) {
    var bytes = new TextEncoder().encode(String(text));
    var length = bytes.length;
    var bitLength = length * 8;
    var padded = (((length + 8) >> 6) + 1) << 6;
    var buffer = new Uint8Array(padded);
    buffer.set(bytes);
    buffer[length] = 0x80;
    var view = new DataView(buffer.buffer);
    view.setUint32(padded - 8, bitLength >>> 0, true);
    view.setUint32(padded - 4, Math.floor(bitLength / 4294967296), true);

    var a0 = 0x67452301;
    var b0 = 0xefcdab89 | 0;
    var c0 = 0x98badcfe | 0;
    var d0 = 0x10325476;

    for (var offset = 0; offset < padded; offset += 64) {
      var block = [];
      for (var m = 0; m < 16; m++) block.push(view.getUint32(offset + m * 4, true));

      var a = a0;
      var b = b0;
      var c = c0;
      var d = d0;

      for (var i = 0; i < 64; i++) {
        var f;
        var g;
        if (i < 16) {
          f = (b & c) | (~b & d);
          g = i;
        } else if (i < 32) {
          f = (d & b) | (~d & c);
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          f = b ^ c ^ d;
          g = (3 * i + 5) % 16;
        } else {
          f = c ^ (b | ~d);
          g = (7 * i) % 16;
        }
        var sum = (a + f + MD5_TABLE[i] + block[g]) | 0;
        var shift = MD5_SHIFTS[i];
        var rotated = (sum << shift) | (sum >>> (32 - shift));
        var next = (b + rotated) | 0;
        a = d;
        d = c;
        c = b;
        b = next;
      }

      a0 = (a0 + a) | 0;
      b0 = (b0 + b) | 0;
      c0 = (c0 + c) | 0;
      d0 = (d0 + d) | 0;
    }

    function wordToHex(word) {
      var hex = '';
      for (var i = 0; i < 4; i++) {
        var byte = (word >>> (i * 8)) & 0xff;
        hex += (byte < 16 ? '0' : '') + byte.toString(16);
      }
      return hex;
    }

    return wordToHex(a0) + wordToHex(b0) + wordToHex(c0) + wordToHex(d0);
  }

  function bufferToHex(buffer) {
    return Array.prototype.map.call(new Uint8Array(buffer), function (byte) {
      return ('0' + byte.toString(16)).slice(-2);
    }).join('');
  }

  function digestHex(algorithm, text) {
    return new Promise(function (resolve, reject) {
      var subtle = window.crypto && window.crypto.subtle;
      if (!subtle) {
        reject(new Error('当前环境不支持 Web Crypto，请通过 HTTPS 或 localhost 打开页面'));
        return;
      }
      subtle.digest(algorithm, new TextEncoder().encode(text)).then(function (buffer) {
        resolve(bufferToHex(buffer));
      }).catch(function (err) {
        reject(new Error(err && err.message ? err.message : '计算失败'));
      });
    });
  }

  function initHash() {
    var root = card('hash');
    if (!root) return;
    var input = byId('hash-input');
    var select = byId('hash-algo');
    var out = byId('hash-out');
    var status = root.querySelector('[data-status]');

    root.querySelector('[data-act="hash-run"]').addEventListener('click', function () {
      var text = input.value;
      if (!text) {
        setStatus(status, '请先输入要计算的文本。', 'error');
        return;
      }
      var algorithm = select.value;
      if (algorithm === 'MD5') {
        try {
          setOut(out, 'MD5\n' + md5Hex(text));
          setStatus(status, '已用内置 MD5 计算完成。', 'ok');
        } catch (err) {
          setStatus(status, '计算失败：' + (err && err.message ? err.message : '未知错误'), 'error');
        }
        return;
      }
      setStatus(status, '计算中…');
      digestHex(algorithm, text).then(function (hex) {
        setOut(out, algorithm + '\n' + hex);
        setStatus(status, '计算完成（Web Crypto）。', 'ok');
      }).catch(function (err) {
        setOut(out, '');
        setStatus(status, '计算失败：' + err.message, 'error');
      });
    });
  }

  /* ------------------------------------------------------------ 06 颜色 */

  function hexToRgb(hex) {
    var value = String(hex).replace('#', '');
    if (value.length === 3) {
      value = value.charAt(0) + value.charAt(0) + value.charAt(1) + value.charAt(1) + value.charAt(2) + value.charAt(2);
    }
    return {
      r: parseInt(value.slice(0, 2), 16),
      g: parseInt(value.slice(2, 4), 16),
      b: parseInt(value.slice(4, 6), 16)
    };
  }

  function rgbToHex(rgb) {
    function part(value) {
      var hex = Math.round(clamp(value, 0, 255)).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }
    return '#' + part(rgb.r) + part(rgb.g) + part(rgb.b);
  }

  function rgbToHsl(rgb) {
    var r = clamp(rgb.r, 0, 255) / 255;
    var g = clamp(rgb.g, 0, 255) / 255;
    var b = clamp(rgb.b, 0, 255) / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var lightness = (max + min) / 2;
    var hue = 0;
    var saturation = 0;
    var delta = max - min;
    if (delta !== 0) {
      saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
      if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
      else if (max === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue *= 60;
    }
    return { h: hue, s: saturation * 100, l: lightness * 100 };
  }

  function hslToRgb(hsl) {
    var hue = (((hsl.h % 360) + 360) % 360) / 360;
    var saturation = clamp(hsl.s, 0, 100) / 100;
    var lightness = clamp(hsl.l, 0, 100) / 100;
    if (saturation === 0) {
      var gray = Math.round(lightness * 255);
      return { r: gray, g: gray, b: gray };
    }
    var q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
    var p = 2 * lightness - q;
    function channel(t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    return {
      r: Math.round(channel(hue + 1 / 3) * 255),
      g: Math.round(channel(hue) * 255),
      b: Math.round(channel(hue - 1 / 3) * 255)
    };
  }

  function parseColor(raw) {
    var text = String(raw).trim();
    var hexMatch = text.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexMatch) return { rgb: hexToRgb(hexMatch[1]) };
    var rgbMatch = text.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
    if (rgbMatch) {
      return {
        rgb: {
          r: Math.round(clamp(rgbMatch[1], 0, 255)),
          g: Math.round(clamp(rgbMatch[2], 0, 255)),
          b: Math.round(clamp(rgbMatch[3], 0, 255))
        }
      };
    }
    var hslMatch = text.match(/^hsla?\(\s*(-?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%/i);
    if (hslMatch) {
      return {
        rgb: hslToRgb({
          h: Number(hslMatch[1]),
          s: Number(hslMatch[2]),
          l: Number(hslMatch[3])
        })
      };
    }
    return null;
  }

  function initColor() {
    var root = card('color');
    if (!root) return;
    var input = byId('color-input');
    var swatch = byId('color-swatch');
    var out = byId('color-out');
    var status = root.querySelector('[data-status]');

    root.querySelector('[data-act="color-convert"]').addEventListener('click', function () {
      var parsed = parseColor(input.value);
      if (!parsed) {
        setOut(out, '');
        setStatus(status, '无法识别该颜色值，请输入 #RRGGBB、rgb(r, g, b) 或 hsl(h, s%, l%)。', 'error');
        return;
      }
      var rgb = parsed.rgb;
      var hsl = rgbToHsl(rgb);
      var hex = rgbToHex(rgb);
      setOut(out, [
        'HEX  ' + hex,
        'RGB  rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')',
        'HSL  hsl(' + Math.round(hsl.h) + ', ' + Math.round(hsl.s) + '%, ' + Math.round(hsl.l) + '%)'
      ].join('\n'));
      swatch.style.background = hex;
      setStatus(status, '转换完成。', 'ok');
    });
  }

  /* ------------------------------------------------------------ 07 正则 */

  function appendMatch(lines, match, index, text) {
    var lineNumber = text.slice(0, match.index).split('\n').length;
    lines.push('#' + index + '  索引 ' + match.index + '（第 ' + lineNumber + ' 行）：' + JSON.stringify(match[0]));
    for (var i = 1; i < match.length; i++) {
      lines.push('    $' + i + ' = ' + (match[i] === undefined ? '（未参与匹配）' : JSON.stringify(match[i])));
    }
  }

  function initRegex() {
    var root = card('regex');
    if (!root) return;
    var patternInput = byId('re-pattern');
    var textInput = byId('re-text');
    var out = byId('re-out');
    var status = root.querySelector('[data-status]');

    root.querySelector('[data-act="re-run"]').addEventListener('click', function () {
      var source = patternInput.value;
      if (!source) {
        setStatus(status, '请先输入正则表达式。', 'error');
        return;
      }
      var flags = all('[data-re-flag]', root).filter(function (box) {
        return box.checked;
      }).map(function (box) {
        return box.value;
      }).join('');

      var regex;
      try {
        regex = new RegExp(source, flags);
      } catch (err) {
        setOut(out, '');
        setStatus(status, '正则表达式无效：' + (err && err.message ? err.message : '未知错误'), 'error');
        return;
      }

      var text = textInput.value;
      var truncated = false;
      if (text.length > 20000) {
        text = text.slice(0, 20000);
        truncated = true;
      }

      var lines = [];
      var count = 0;
      try {
        if (regex.global) {
          var match;
          var guard = 0;
          while ((match = regex.exec(text)) !== null) {
            count++;
            appendMatch(lines, match, count, text);
            if (match[0] === '') regex.lastIndex++;
            if (++guard >= 200) {
              lines.push('…匹配数量达到上限 200，已停止继续匹配。');
              break;
            }
          }
        } else {
          var single = regex.exec(text);
          if (single) {
            count = 1;
            appendMatch(lines, single, 1, text);
          }
        }
      } catch (err) {
        setStatus(status, '正则执行出错：' + (err && err.message ? err.message : '未知错误'), 'error');
        return;
      }

      var header = [
        '正则：/' + source + '/' + flags,
        '是否匹配：' + (count ? '是' : '否'),
        '匹配次数：' + count
      ];
      if (!regex.global) header.push('提示：未开启 g，只显示首个匹配。');
      if (truncated) header.push('提示：测试文本超过 20000 字符，仅对前 20000 字符匹配。');
      if (count) header.push('');

      setOut(out, header.concat(lines).join('\n'));
      setStatus(status, count ? '匹配 ' + count + ' 次。' : '没有找到匹配。', count ? 'ok' : '');
    });
  }

  /* ------------------------------------------------------------ 08 UUID */

  function randomBytes(length) {
    var bytes = new Uint8Array(length);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return bytes;
  }

  function uuidV4() {
    var bytes = randomBytes(16);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    var hex = [];
    for (var i = 0; i < 16; i++) hex.push(('0' + bytes[i].toString(16)).slice(-2));
    var raw = hex.join('');
    return raw.slice(0, 8) + '-' + raw.slice(8, 12) + '-' + raw.slice(12, 16) + '-' + raw.slice(16, 20) + '-' + raw.slice(20);
  }

  function initUuid() {
    var root = card('uuid');
    if (!root) return;
    var countInput = byId('uuid-count');
    var upperInput = byId('uuid-upper');
    var noHyphenInput = byId('uuid-nohyphen');
    var out = byId('uuid-out');
    var status = root.querySelector('[data-status]');

    root.querySelector('[data-act="uuid-run"]').addEventListener('click', function () {
      var count = Math.round(clamp(countInput.value, 1, 50));
      countInput.value = count;
      var list = [];
      for (var i = 0; i < count; i++) {
        var value = uuidV4();
        if (noHyphenInput.checked) value = value.replace(/-/g, '');
        if (upperInput.checked) value = value.toUpperCase();
        list.push(value);
      }
      setOut(out, list.join('\n'));
      setStatus(status, '已生成 ' + count + ' 个 v4 UUID。', 'ok');
    });
  }

  /* ------------------------------------------------------------ 09 字数统计 */

  function initWordCount() {
    var root = card('wordcount');
    if (!root) return;
    var input = byId('wc-input');
    var totalEl = byId('wc-total');
    var charsEl = byId('wc-chars');
    var charsNsEl = byId('wc-chars-ns');
    var paragraphsEl = byId('wc-paragraphs');
    var linesEl = byId('wc-lines');
    var readEl = byId('wc-read');

    function update() {
      var text = input.value;
      var cjk = text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g);
      var latin = text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
      var numbers = text.match(/\d+(?:[.,]\d+)*/g);
      var total = (cjk ? cjk.length : 0) + (latin ? latin.length : 0) + (numbers ? numbers.length : 0);
      var characters = Array.from(text).length;
      var withoutSpaces = Array.from(text.replace(/\s/g, '')).length;
      var trimmed = text.trim();
      var paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(function (part) {
        return part.trim();
      }).length : 0;
      var lines = text ? text.split(/\r\n|\r|\n/).length : 0;
      var minutes = total ? Math.max(1, Math.ceil(total / 300)) : 0;

      totalEl.textContent = String(total);
      charsEl.textContent = String(characters);
      charsNsEl.textContent = String(withoutSpaces);
      paragraphsEl.textContent = String(paragraphs);
      linesEl.textContent = String(lines);
      readEl.textContent = total ? '约 ' + minutes + ' 分钟' : '0 分钟';
    }

    input.addEventListener('input', update);
    root.querySelector('[data-act="wc-clear"]').addEventListener('click', function () {
      input.value = '';
      update();
      input.focus();
    });
    update();
  }

  /* ------------------------------------------------------------ 10 Markdown 表格 */

  function initMarkdownTable() {
    var root = card('mdtable');
    if (!root) return;
    var rowsInput = byId('md-rows');
    var colsInput = byId('md-cols');
    var headWrap = byId('md-head');
    var out = byId('md-out');
    var status = root.querySelector('[data-status]');

    function buildHeaders() {
      var cols = Math.round(clamp(colsInput.value, 1, 15));
      colsInput.value = cols;
      headWrap.textContent = '';
      for (var i = 0; i < cols; i++) {
        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'tool-input';
        input.setAttribute('data-md-head', '');
        input.setAttribute('aria-label', '第 ' + (i + 1) + ' 列表头');
        input.placeholder = '第 ' + (i + 1) + ' 列';
        input.value = '列 ' + (i + 1);
        headWrap.appendChild(input);
      }
    }

    root.querySelector('[data-act="md-build"]').addEventListener('click', function () {
      buildHeaders();
      setStatus(status, '已生成 ' + colsInput.value + ' 个表头输入框。', 'ok');
    });

    root.querySelector('[data-act="md-generate"]').addEventListener('click', function () {
      var cols = Math.round(clamp(colsInput.value, 1, 15));
      colsInput.value = cols;
      if (headWrap.querySelectorAll('[data-md-head]').length !== cols) buildHeaders();

      var headers = all('[data-md-head]', headWrap).map(function (input, index) {
        var value = input.value.trim() || '列 ' + (index + 1);
        return value.replace(/\|/g, '\\|');
      });
      var rows = Math.round(clamp(rowsInput.value, 1, 15));
      rowsInput.value = rows;

      var lines = [];
      lines.push('| ' + headers.join(' | ') + ' |');
      lines.push('| ' + headers.map(function () {
        return '---';
      }).join(' | ') + ' |');
      for (var i = 0; i < rows; i++) {
        lines.push('| ' + headers.map(function () {
          return '';
        }).join(' | ') + ' |');
      }

      setOut(out, lines.join('\n'));
      setStatus(status, '已生成 ' + rows + ' 行 × ' + headers.length + ' 列的表格。', 'ok');
    });

    buildHeaders();
  }

  /* ------------------------------------------------------------ 11 图片压缩 */

  function initImage() {
    var root = card('image');
    if (!root) return;
    var fileInput = byId('img-file');
    var qualityInput = byId('img-quality');
    var qualityLabel = byId('img-quality-val');
    var maxWidthInput = byId('img-maxw');
    var out = byId('img-out');
    var preview = byId('img-preview');
    var download = byId('img-download');
    var status = root.querySelector('[data-status]');
    var previewUrl = '';
    var downloadUrl = '';

    qualityInput.addEventListener('input', function () {
      qualityLabel.textContent = Number(qualityInput.value).toFixed(2);
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(file);
      preview.src = previewUrl;
      preview.hidden = false;
      setStatus(status, '已选择 ' + file.name + '（' + formatBytes(file.size) + '）。', 'ok');
    });

    root.querySelector('[data-act="img-run"]').addEventListener('click', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) {
        setStatus(status, '请先选择一张本地图片。', 'error');
        return;
      }
      var type = (file.type || '').toLowerCase();
      var looksSupported = /^image\/(jpeg|png|webp)$/.test(type) || /\.(jpe?g|png|webp)$/i.test(file.name || '');
      if (!looksSupported) {
        setStatus(status, '暂不支持该格式（' + (type || '未知格式') + '），请选择 JPG、PNG 或 WebP。', 'error');
        return;
      }

      var quality = clamp(qualityInput.value, 0.1, 1);
      var maxWidth = Math.round(clamp(maxWidthInput.value, 100, 6000));
      maxWidthInput.value = maxWidth;

      var objectUrl = URL.createObjectURL(file);
      var image = new Image();

      image.onload = function () {
        var scale = Math.min(1, maxWidth / image.naturalWidth);
        var width = Math.max(1, Math.round(image.naturalWidth * scale));
        var height = Math.max(1, Math.round(image.naturalHeight * scale));
        var canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        var context = canvas.getContext('2d');
        if (!context) {
          URL.revokeObjectURL(objectUrl);
          setStatus(status, '当前浏览器不支持 Canvas，无法压缩图片。', 'error');
          return;
        }
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);

        canvas.toBlob(function (blob) {
          URL.revokeObjectURL(objectUrl);
          if (!blob) {
            setStatus(status, '压缩失败，浏览器未能生成图片。', 'error');
            return;
          }

          if (downloadUrl) URL.revokeObjectURL(downloadUrl);
          downloadUrl = URL.createObjectURL(blob);
          download.href = downloadUrl;
          download.download = (file.name.replace(/\.[^.]+$/, '') || 'image') + '-compressed.jpg';
          download.hidden = false;

          if (previewUrl) URL.revokeObjectURL(previewUrl);
          previewUrl = URL.createObjectURL(blob);
          preview.src = previewUrl;
          preview.hidden = false;

          var saved = file.size - blob.size;
          var ratio = file.size ? (saved >= 0
            ? '减少 ' + (saved / file.size * 100).toFixed(1) + '%'
            : '增加 ' + (-saved / file.size * 100).toFixed(1) + '%') : '—';

          setOut(out, [
            '原始体积：' + formatBytes(file.size),
            '压缩后体积：' + formatBytes(blob.size),
            '体积变化：' + ratio,
            '输出尺寸：' + width + ' × ' + height,
            '输出格式：image/jpeg'
          ].join('\n'));
          out.hidden = false;
          setStatus(status, '压缩完成，可下载结果。', 'ok');
        }, 'image/jpeg', quality);
      };

      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        setStatus(status, '图片读取失败，文件可能已损坏。', 'error');
      };

      image.src = objectUrl;
    });
  }

  /* ------------------------------------------------------------ 12 随机密码 */

  var PASSWORD_SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digit: '0123456789',
    symbol: '!@#$%^&*()-_=+[]{};:,.?/~'
  };

  function secureRandomInt(max) {
    if (max <= 0) return 0;
    if (window.crypto && window.crypto.getRandomValues && window.Uint32Array) {
      var limit = Math.floor(4294967296 / max) * max;
      var bucket = new Uint32Array(1);
      do {
        window.crypto.getRandomValues(bucket);
      } while (bucket[0] >= limit);
      return bucket[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function initPassword() {
    var root = card('password');
    if (!root) return;
    var lengthInput = byId('pw-len');
    var lengthLabel = byId('pw-len-val');
    var out = byId('pw-out');
    var status = root.querySelector('[data-status]');
    var options = [
      { id: 'pw-upper', key: 'upper' },
      { id: 'pw-lower', key: 'lower' },
      { id: 'pw-digit', key: 'digit' },
      { id: 'pw-symbol', key: 'symbol' }
    ];

    lengthInput.addEventListener('input', function () {
      lengthLabel.textContent = lengthInput.value;
    });

    root.querySelector('[data-act="pw-run"]').addEventListener('click', function () {
      var types = options.filter(function (option) {
        var box = byId(option.id);
        return box && box.checked;
      }).map(function (option) {
        return option.key;
      });

      if (!types.length) {
        setStatus(status, '请至少勾选一种字符类型。', 'error');
        return;
      }

      var length = Math.round(clamp(lengthInput.value, 4, 64));
      lengthInput.value = length;
      lengthLabel.textContent = length;

      var pool = types.map(function (key) {
        return PASSWORD_SETS[key];
      }).join('');

      var chars = types.map(function (key) {
        var set = PASSWORD_SETS[key];
        return set.charAt(secureRandomInt(set.length));
      });

      while (chars.length < length) {
        chars.push(pool.charAt(secureRandomInt(pool.length)));
      }

      for (var i = chars.length - 1; i > 0; i--) {
        var j = secureRandomInt(i + 1);
        var temp = chars[i];
        chars[i] = chars[j];
        chars[j] = temp;
      }

      var password = chars.join('');
      var bits = Math.round(length * Math.log(pool.length) / Math.LN2);
      var level = bits < 45 ? '弱' : bits < 70 ? '中' : bits < 100 ? '强' : '很强';

      setOut(out, password);
      setStatus(status, '强度：' + level + '（约 ' + bits + ' bit 熵）。', 'ok');
    });
  }

  /* ------------------------------------------------------------ 13 单位换算 */

  var UNIT_GROUPS = {
    length: {
      from: 'm',
      units: [
        { key: 'mm', label: '毫米 mm', factor: 0.001 },
        { key: 'cm', label: '厘米 cm', factor: 0.01 },
        { key: 'm', label: '米 m', factor: 1 },
        { key: 'km', label: '千米 km', factor: 1000 }
      ]
    },
    weight: {
      from: 'kg',
      units: [
        { key: 'g', label: '克 g', factor: 0.001 },
        { key: 'kg', label: '千克 kg', factor: 1 },
        { key: 't', label: '吨 t', factor: 1000 }
      ]
    },
    temp: {
      from: 'c',
      units: [
        { key: 'c', label: '摄氏度 ℃' },
        { key: 'f', label: '华氏度 ℉' },
        { key: 'k', label: '开尔文 K' }
      ]
    }
  };

  function formatNumber(value) {
    if (!isFinite(value)) return '—';
    var abs = Math.abs(value);
    if (abs !== 0 && (abs < 0.000001 || abs >= 1e12)) return value.toExponential(6);
    return String(Number(value.toFixed(6)));
  }

  function convertUnits(group, key, value) {
    var units = UNIT_GROUPS[group].units;
    if (group === 'temp') {
      var celsius;
      if (key === 'f') celsius = (value - 32) * 5 / 9;
      else if (key === 'k') celsius = value - 273.15;
      else celsius = value;
      return units.map(function (unit) {
        var result;
        if (unit.key === 'f') result = celsius * 9 / 5 + 32;
        else if (unit.key === 'k') result = celsius + 273.15;
        else result = celsius;
        return { label: unit.label, value: result };
      });
    }

    var source = units[0];
    units.forEach(function (unit) {
      if (unit.key === key) source = unit;
    });
    var baseValue = value * source.factor;
    return units.map(function (unit) {
      return { label: unit.label, value: baseValue / unit.factor };
    });
  }

  function initUnits() {
    var root = card('units');
    if (!root) return;
    var buttons = all('[data-unit-group]', root);
    var valueInput = byId('unit-value');
    var fromSelect = byId('unit-from');
    var out = byId('unit-out');
    var group = 'length';

    function fillUnits() {
      fromSelect.textContent = '';
      UNIT_GROUPS[group].units.forEach(function (unit) {
        var option = document.createElement('option');
        option.value = unit.key;
        option.textContent = unit.label;
        fromSelect.appendChild(option);
      });
      fromSelect.value = UNIT_GROUPS[group].from;
    }

    function render() {
      if (valueInput.value.trim() === '' || !isFinite(Number(valueInput.value))) {
        setOut(out, '');
        return;
      }
      var value = Number(valueInput.value);
      var sourceLabel = UNIT_GROUPS[group].from;
      UNIT_GROUPS[group].units.forEach(function (unit) {
        if (unit.key === fromSelect.value) sourceLabel = unit.label;
      });
      var lines = ['输入：' + formatNumber(value) + ' ' + sourceLabel];
      convertUnits(group, fromSelect.value, value).forEach(function (item) {
        lines.push(item.label + '：' + formatNumber(item.value));
      });
      setOut(out, lines.join('\n'));
    }

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        group = button.getAttribute('data-unit-group');
        buttons.forEach(function (item) {
          item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
        });
        fillUnits();
        render();
      });
    });

    valueInput.addEventListener('input', render);
    fromSelect.addEventListener('change', render);

    fillUnits();
    render();
  }

  /* ------------------------------------------------------------ 启动 */

  function boot() {
    initTabs();
    initCopyButtons();

    [
      initJson,
      initBase64,
      initUrl,
      initTime,
      initHash,
      initColor,
      initRegex,
      initUuid,
      initWordCount,
      initMarkdownTable,
      initImage,
      initPassword,
      initUnits
    ].forEach(function (init) {
      try {
        init();
      } catch (err) {
        if (window.console && window.console.warn) {
          window.console.warn('[tools] 工具初始化失败：', err);
        }
      }
    });
  }

  if (hasDOM) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})();
