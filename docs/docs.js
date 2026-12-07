/*
 * Docs chrome. A classic script at the end of <body>: it runs before the GLAZE module, while
 * every demo still holds the markup its author wrote, so the code shown is the demo itself.
 */
(function () {
  'use strict';

  function escape(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function dedent(text) {
    const lines = text.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
    const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length));
    return lines.map((line) => line.slice(indent)).join('\n');
  }

  function highlightHtml(source) {
    return escape(source).replace(/(&lt;\/?)([\w-]+)([^&]*?)(\/?&gt;)/g, (_, open, name, attrs, close) => {
      // One pass, left to right: a quoted value is consumed with its name, so words inside it stay plain.
      const a = attrs.replace(/([\w-]+)(?:(=)("[^"]*"))?/g, (m, key, eq, value) => `<span class="t-attr">${key}</span>${eq ? `=<span class="t-str">${value}</span>` : ''}`);
      return `<span class="t-punc">${open}</span><span class="t-tag">${name}</span>${a}<span class="t-punc">${close}</span>`;
    });
  }

  function highlightJs(source) {
    const tokens = /(\/\/[^\n]*)|('(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(const|let|new|return|await|async|function|if|else)\b|\b(\d+)\b/g;
    let out = '';
    let last = 0;
    source.replace(tokens, (match, comment, string, keyword, number, index) => {
      out += escape(source.slice(last, index));
      const cls = comment ? 't-com' : string ? 't-str' : keyword ? 't-key' : 't-num';
      out += `<span class="${cls}">${escape(match)}</span>`;
      last = index + match.length;
      return match;
    });
    return out + escape(source.slice(last));
  }

  function codeBlock(label, html, raw) {
    const block = document.createElement('div');
    block.className = 'code-block';
    block.innerHTML = `<div class="code-bar"><span>${label}</span><button class="copy" type="button">Copy</button></div><pre><code>${html}</code></pre>`;
    block.querySelector('.copy').dataset.raw = raw;
    return block;
  }

  // Preview | Code for every demo.
  document.querySelectorAll('.preview').forEach((preview, n) => {
    const demo = preview.querySelector('.demo');
    if (!demo) return;
    const markup = dedent(demo.innerHTML);
    const js = preview.querySelector('template.js');
    const code = document.createElement('div');
    code.className = 'preview-code';
    code.hidden = true;
    code.append(codeBlock('HTML', highlightHtml(markup), markup));
    if (js) {
      const source = dedent(js.innerHTML.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
      code.append(codeBlock('JavaScript', highlightJs(source), source));
    }

    const bar = document.createElement('div');
    bar.className = 'preview-bar';
    bar.setAttribute('role', 'tablist');
    const tabs = ['Preview', 'Code'].map((name, i) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.textContent = name;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(i === 0));
      tab.id = `pv-${n}-${name.toLowerCase()}`;
      bar.append(tab);
      return tab;
    });
    const stage = preview.querySelector('.stage');
    tabs[0].addEventListener('click', () => {
      tabs[0].setAttribute('aria-selected', 'true');
      tabs[1].setAttribute('aria-selected', 'false');
      stage.hidden = false;
      code.hidden = true;
      window.Glaze?.refresh();
    });
    tabs[1].addEventListener('click', () => {
      tabs[1].setAttribute('aria-selected', 'true');
      tabs[0].setAttribute('aria-selected', 'false');
      stage.hidden = true;
      code.hidden = false;
    });
    preview.prepend(bar);
    preview.append(code);
  });

  // Copy buttons, here and in hand-written blocks.
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.copy');
    if (!button) return;
    const text = button.dataset.raw ?? button.closest('.code-block').querySelector('code').textContent;
    navigator.clipboard?.writeText(text).then(() => {
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = 'Copy'; }, 1400);
    });
  });

  // The side menu follows the section in view.
  const links = new Map([...document.querySelectorAll('.side a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]));
  const seen = new Set();
  const mark = () => {
    const sections = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
    const current = sections.filter((s) => seen.has(s.id)).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
    links.forEach((a, id) => a.toggleAttribute('aria-current', !!current && id === current.id));
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? seen.add(entry.target.id) : seen.delete(entry.target.id)));
    mark();
  }, { rootMargin: '-90px 0px -55% 0px' });
  links.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) io.observe(section);
  });
})();
