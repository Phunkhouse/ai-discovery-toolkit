// Example viewer and copy buttons. No dependencies.
// scripts/build-site.sh copies each example's Markdown into examples/<slug>/ next to this file,
// so the page always shows the briefs of the commit it was built from.
(() => {
  'use strict';

  const REPO = 'https://github.com/Phunkhouse/ai-discovery-toolkit/blob/main/';
  const EXAMPLES = ['internal-process', 'early-product', 'client-ordering'];
  // Brief sections shown as tabs: [tab label, the brief's heading]. Missing headings are skipped.
  const SECTIONS = [
    ['Problem', 'Problem'],
    ['Stakeholders', 'Stakeholders'],
    ['Register', 'Register'],
    ['Options', 'Options and recommendation'],
    ['Scope', 'Scope'],
    ['Decisions', 'Decisions'],
  ];

  /* ---------- a small Markdown renderer for the toolkit's own briefs ---------- */

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function resolve(href, base) {
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    const parts = (base + href).split('/');
    const out = [];
    for (const p of parts) {
      if (p === '..') out.pop();
      else if (p !== '.') out.push(p);
    }
    return REPO + out.join('/');
  }

  function inline(text, base) {
    const codes = [];
    let s = esc(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, h) => `<a href="${resolve(h.replace(/&amp;/g, '&'), base).replace(/&/g, '&amp;')}">${t}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
  }

  const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

  function pill(text, base) {
    const t = text.toLowerCase();
    let kind = 'neutral';
    if (/contradict|disproved|rejected/.test(t)) kind = 'bad';
    else if (/^(confirmed|answered|done|met)\b/.test(t)) kind = 'ok';
    else if (/^(approved|accepted)\b/.test(t)) kind = 'accent';
    return `<span class="pill ${kind}">${inline(text, base)}</span>`;
  }

  function table(rows, base) {
    const head = cells(rows[0]);
    const body = rows.slice(2).map(cells);
    const statusCol = head.findIndex((h) => /^status$/i.test(h));
    const idCol = head.findIndex((h) => /^id$/i.test(h));
    const th = head.map((h) => `<th scope="col">${inline(h, base)}</th>`).join('');
    const tr = body.map((r) => '<tr>' + r.map((c, j) => {
      if (j === statusCol && c) return `<td>${pill(c, base)}</td>`;
      if (j === idCol) return `<td><code class="id">${esc(c)}</code></td>`;
      return `<td>${inline(c, base)}</td>`;
    }).join('') + '</tr>').join('');
    return `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
  }

  const LIST = /^\s*([-*]|\d+\.)\s+/;
  const BLOCK = /^(#{1,6}\s|\||>|```)/;

  function render(md, base) {
    const lines = md.replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      let m;
      if (!line.trim()) { i++; continue; }
      if ((m = line.match(/^(#{1,6})\s+(.*)/))) {
        const n = Math.min(m[1].length + 1, 6);
        out.push(`<h${n}>${inline(m[2], base)}</h${n}>`);
        i++;
      } else if (line.startsWith('```')) {
        const buf = [];
        i++;
        while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
        i++;
        out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      } else if (line.startsWith('|')) {
        const rows = [];
        while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
        out.push(table(rows, base));
      } else if (line.startsWith('>')) {
        const buf = [];
        while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''));
        out.push(`<blockquote>${render(buf.join('\n'), base)}</blockquote>`);
      } else if (LIST.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        while (i < lines.length && LIST.test(lines[i])) {
          let item = lines[i++].replace(LIST, '');
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !LIST.test(lines[i])) item += ' ' + lines[i++].trim();
          items.push(`<li>${inline(item, base)}</li>`);
        }
        out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      } else {
        const buf = [lines[i++]];
        while (i < lines.length && lines[i].trim() && !BLOCK.test(lines[i]) && !LIST.test(lines[i])) buf.push(lines[i++]);
        const text = buf.join(' ');
        const cls = /^\*\*Recommendation\b/.test(text) ? ' class="callout"' : '';
        out.push(`<p${cls}>${inline(text, base)}</p>`);
      }
    }
    return out.join('\n');
  }

  function sections(md) {
    const map = new Map();
    let current = null;
    for (const line of md.replace(/\r/g, '').split('\n')) {
      const m = line.match(/^## (.*)/);
      if (m) { current = m[1].trim(); map.set(current, []); }
      else if (current) map.get(current).push(line);
    }
    return map;
  }

  /* ---------- loading and the UI ---------- */

  const $ = (id) => document.getElementById(id);
  const exTabs = $('ex-tabs');
  const secTabs = $('sec-tabs');
  const panel = $('v-panel');
  const input = $('v-input');
  const path = $('v-path');
  const meta = $('v-meta');
  if (!exTabs || !panel) return;

  async function fetchText(url, optional) {
    const res = await fetch(url);
    if (!res.ok) {
      if (optional) return null;
      throw new Error(`${url}: ${res.status}`);
    }
    return res.text();
  }

  async function load(slug) {
    const dir = `examples/${slug}/`;
    const [inputMd, briefMd, handoverMd] = await Promise.all([
      fetchText(dir + 'input.md'),
      fetchText(dir + 'brief.md'),
      fetchText(dir + 'handover.md', true),
    ]);
    const field = (name) => (briefMd.match(new RegExp(`\\*\\*${name}:\\*\\*\\s*([^\\n]+)`)) || [, ''])[1].trim();
    const title = (briefMd.match(/^# (?:Discovery brief: )?(.+)$/m) || [, slug])[1].trim();
    const tabs = [];
    const secs = sections(briefMd);
    for (const [label, heading] of SECTIONS) {
      if (secs.has(heading)) tabs.push({ label, file: 'brief.md', md: secs.get(heading).join('\n') });
    }
    if (handoverMd) tabs.push({ label: 'Handover', file: 'handover.md', md: handoverMd.replace(/^# .*\n/, '') });
    return {
      slug, dir, title, tabs,
      status: field('Status'),
      profile: field('Profile').split(';')[0],
      input: inputMd.replace(/^# .*\n/, ''),
    };
  }

  let examples = [];
  let current = 0;
  let section = 0;

  function selectTab(container, index) {
    [...container.children].forEach((b, j) => {
      b.setAttribute('aria-selected', String(j === index));
      b.tabIndex = j === index ? 0 : -1;
    });
  }

  function keyNav(container, onPick) {
    container.addEventListener('keydown', (e) => {
      const buttons = [...container.children];
      const at = buttons.indexOf(document.activeElement);
      if (at < 0) return;
      let next = null;
      if (e.key === 'ArrowRight') next = (at + 1) % buttons.length;
      else if (e.key === 'ArrowLeft') next = (at - 1 + buttons.length) % buttons.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = buttons.length - 1;
      if (next === null) return;
      e.preventDefault();
      buttons[next].focus();
      onPick(next);
    });
  }

  function showSection(index) {
    const ex = examples[current];
    section = Math.min(index, ex.tabs.length - 1);
    const tab = ex.tabs[section];
    selectTab(secTabs, section);
    panel.innerHTML = render(tab.md, ex.dir);
    panel.setAttribute('aria-labelledby', `sec-tab-${section}`);
    panel.scrollTop = 0;
    path.textContent = `examples/${ex.slug}/${tab.file}`;
  }

  function showExample(index) {
    current = index;
    const ex = examples[index];
    selectTab(exTabs, index);
    input.innerHTML = render(ex.input, ex.dir);
    secTabs.innerHTML = ex.tabs.map((t, j) =>
      `<button type="button" role="tab" id="sec-tab-${j}" aria-controls="v-panel">${esc(t.label)}</button>`).join('');
    const register = ex.tabs.findIndex((t) => t.label === 'Register');
    showSection(register >= 0 ? register : 0);
    meta.textContent = `${ex.profile} · ${ex.status} · checked by check-brief.sh on every change`;
  }

  exTabs.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) showExample([...exTabs.children].indexOf(b));
  });
  secTabs.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) showSection([...secTabs.children].indexOf(b));
  });
  keyNav(exTabs, showExample);
  keyNav(secTabs, showSection);

  Promise.all(EXAMPLES.map(load)).then((loaded) => {
    examples = loaded;
    exTabs.innerHTML = loaded.map((ex) =>
      `<button type="button" role="tab" aria-controls="v-panel"><b>${esc(ex.title)}</b><span>${esc(ex.profile)} · ${esc(ex.status)}</span></button>`).join('');
    showExample(0);
  }).catch(() => {
    meta.textContent = 'The examples could not be loaded. They are also in the repository’s examples/ folder.';
  });

  /* ---------- copy buttons ---------- */

  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const text = button.parentElement.querySelector('code').textContent;
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Select and copy';
      }
      setTimeout(() => { button.textContent = 'Copy'; }, 1600);
    });
  });
})();
