// 화면의 한국어를 고른 언어로 바꾼다. 한국어 원문이 열쇠다: GG_DICT = { "한국어": "번역" }.
// 사전에 없는 글은 한국어 그대로 둔다. 학생 글과 AI가 쓴 글은 사전에 없으므로 바뀌지 않는다. data-raw 가 붙은 곳도 건드리지 않는다.
(function () {
  'use strict';
  var D = window.GG_DICT || null, COLLECT = !!window.GG_COLLECT, MISS = window.GG_MISS = {};
  if (!D && !COLLECT) return;
  D = D || {};
  var KO = /[가-힣]/, INLINE = /^(B|STRONG|EM|I|MARK|BR|U|SMALL|SPAN)$/, SKIP = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT|IFRAME)$/;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var keys = Object.keys(D).filter(function (k) { return k.length >= 6 && KO.test(k); }).sort(function (a, b) { return b.length - a.length; });
  var parts = keys.length ? new RegExp(keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g') : null;
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  /** 통째로 맞는 번역이 없으면, 글 안에 든 아는 구절만 바꾼다. 짧은 글에만 쓴다. */
  function tr(s, whole) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    if (Object.prototype.hasOwnProperty.call(D, k)) return D[k];
    // 숫자만 다른 글("8명", "240자 (공백제외 180)")은 숫자를 #으로 바꾼 틀로 찾는다
    var nums = [], kk = k.replace(/\d[\d,.:\-]*\d|\d/g, function (m) { nums.push(m); return '#'; });
    if (nums.length && Object.prototype.hasOwnProperty.call(D, kk)) { var ni = 0; return D[kk].replace(/#/g, function () { return nums[ni++]; }); }
    if (COLLECT) MISS[kk] = 1;
    if (whole || !parts || k.length > 160) return null;
    var out = k.replace(parts, function (m) { return D[m]; });
    // 학생 글이나 AI가 쓴 피드백처럼 모르는 한국어가 많이 남으면 손대지 않는다. 이름 하나쯤은 남아도 된다
    return out === k || (out.match(/[가-힣]/g) || []).length > 8 ? null : out;
  }
  window.ggT = function (s) { var t = tr(s); return t == null ? s : t; };

  function plain(el) {
    if (!el.children.length) return false;
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i];
      if (!INLINE.test(c.tagName) || c.id || c.children.length || c.hasAttribute('onclick') || c.hasAttribute('data-raw')) return false;
    }
    return true;
  }
  function walk(n) {
    if (n.nodeType === 3) {
      var t = tr(n.nodeValue);
      if (t != null) n.nodeValue = n.nodeValue.match(/^\s*/)[0] + t + n.nodeValue.match(/\s*$/)[0];
      return;
    }
    if (n.nodeType !== 1 || SKIP.test(n.tagName) || n.hasAttribute('data-raw') || n.isContentEditable) return;
    for (var i = 0; i < ATTRS.length; i++) {
      if (n.hasAttribute(ATTRS[i])) { var a = tr(n.getAttribute(ATTRS[i])); if (a != null) n.setAttribute(ATTRS[i], a); }
    }
    if (n.tagName === 'INPUT' && /^(button|submit|reset)$/.test(n.type)) { var v = tr(n.value); if (v != null) n.value = v; }
    if (plain(n)) { var h = tr(n.innerHTML, true); if (h != null) { n.innerHTML = h; return; } }
    for (var c = n.firstChild; c; ) { var next = c.nextSibling; walk(c); c = next; }
  }
  function start() {
    document.documentElement.lang = window.GG_LANG || document.documentElement.lang;
    var title = tr(document.title); if (title != null) document.title = title;
    walk(document.body);
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') { walk(m.target); continue; }
        if (m.type === 'attributes') { var a = tr(m.target.getAttribute(m.attributeName) || ''); if (a != null) m.target.setAttribute(m.attributeName, a); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j], p = n.parentNode, raw = false;
          for (; p && p.nodeType === 1; p = p.parentNode) if (p.hasAttribute('data-raw') || SKIP.test(p.tagName)) { raw = true; break; }
          if (!raw) walk(n);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  ['alert', 'confirm', 'prompt'].forEach(function (f) {
    var real = window[f];
    window[f] = function (msg, more) { return real.call(window, String(msg == null ? '' : msg).split('\n').map(function (l) { return window.ggT(l); }).join('\n'), more); };
  });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
