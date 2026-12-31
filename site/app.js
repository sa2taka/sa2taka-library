(async function () {
  const D = await (await fetch('data.json')).json();
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const book = Object.fromEntries(D.books.map((b) => [b.id, b]));
  const field = Object.fromEntries(D.fields.map((f) => [f.id, f]));
  const realm = Object.fromEntries(D.realms.map((r) => [r.id, r]));

  const GROUPS = [
    { id: 'tech', name: '技術' },
    { id: 'people', name: '組織と事業' },
    { id: 'mind', name: '思考と心' },
    { id: 'world', name: '人文と自然' },
    { id: 'fun', name: '娯楽' },
  ];
  const gname = Object.fromEntries(GROUPS.map((g) => [g.id, g.name]));
  const LEVELS = ['空白', 'かすか', '基礎', '厚い', '核'];
  const DEPTHS = { 1: '入門・概観', 2: '実務で使える', 3: '専門・網羅' };
  const know = D.fields.filter((f) => f.realm !== 'fun');
  const counted = D.books.filter((b) => !b.excluded);

  /* ---------- hero ---------- */
  const core = know.filter((f) => f.level === 4);
  const blank = know.filter((f) => f.level === 0);
  const faint = know.filter((f) => f.level === 1);
  const byScore = [...D.realms].filter((r) => r.id !== 'fun').sort((a, b) => b.cov - a.cov);
  $('#hero-eyebrow').textContent = `${D.stats.titles}タイトルの蔵書を、${know.length}の知識領域に置いた`;
  $('#hero-title').textContent = '設計と組織に厚く、数理と事業の数字が空いている。';
  $('#hero-lede').textContent =
    `最も厚いのは${byScore.slice(0, 3).map((r) => r.name).join('、')}。` +
    `薄いのは${byScore.slice(-3).reverse().map((r) => r.name).join('、')}。` +
    `一冊もない領域が${blank.length}、一冊かすめただけの領域が${faint.length}ある。`;
  $('#kpis').innerHTML = [
    ['蔵書(紙' + D.stats.paper + '・Kindle' + D.stats.kindle + ')', D.stats.titles, 'タイトル'],
    ['本がある領域', know.length - blank.length, `/ ${know.length}`],
    ['核になっている領域', core.length, ''],
    ['空白の領域', blank.length, ''],
  ].map(([k, v, u]) => `<div><dt>${k}</dt><dd>${v}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('');

  /* ---------- tooltip ---------- */
  const tip = $('#tip');
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 12)) + 'px';
    tip.style.top = (y - r.height - 12 < 8 ? y + 18 : y - r.height - 12) + 'px';
  }
  const hideTip = () => tip.classList.remove('show');
  function bindTip(el, html) {
    el.addEventListener('pointermove', (e) => showTip(html(), e.clientX, e.clientY));
    el.addEventListener('pointerleave', hideTip);
  }

  /* ---------- panel ---------- */
  const panel = $('#panel');
  function openPanel(html) {
    $('#panel-body').innerHTML = html; panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); panel.scrollTop = 0;
    $('#panel-body').querySelectorAll('[data-book]').forEach((el) => el.addEventListener('click', () => showBook(el.dataset.book)));
    $('#panel-body').querySelectorAll('[data-field]').forEach((el) => el.addEventListener('click', () => showField(el.dataset.field)));
  }
  function closePanel() { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
  $('#panel-close').addEventListener('click', closePanel);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });
  document.addEventListener('pointerdown', (e) => {
    if (panel.classList.contains('open') && !panel.contains(e.target) && !e.target.closest('[data-open]')) closePanel();
  });

  const byline = (b) => [b.authors.join('、'), b.publisher, b.year].filter(Boolean).join(' / ');
  const bookItem = (id, right) => `<li><button type="button" data-book="${id}"><span>${esc(book[id].title)}${book[id].edition ? ` <small>${esc(book[id].edition)}</small>` : ''}</span><span class="w">${right ?? ''}</span></button></li>`;

  function showBook(id) {
    const b = book[id];
    const fmt = b.format === 'kindle' ? 'Kindle' : '紙';
    const rows = [
      ['著者', b.authors.join('、')],
      b.translators.length ? ['訳', b.translators.join('、')] : null,
      ['出版', [b.publisher, b.year].filter(Boolean).join(' / ')],
      b.edition ? ['版', b.edition] : null,
      ['形式', fmt + (b.copies > 1 ? `(${b.copies}冊)` : '') + (b.volumes ? `・${b.volumes}巻まで` : '')],
      b.read ? ['Kindle表示', b.read] : null,
      ['深さ', DEPTHS[b.depth]],
    ].filter(Boolean);
    openPanel(`
      <div class="kicker" style="--c:var(--${b.group})"><i></i>${gname[b.group]} ・ ${esc(b.category)}</div>
      <h3>${esc(b.title)}</h3>
      ${b.subtitle ? `<p class="sub">${esc(b.subtitle)}</p>` : ''}
      <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <p>${esc(b.summary)}</p>
      ${b.crop ? `<img class="panel-crop" src="review/${b.id}.jpg" alt="${esc(b.title)} の写真の切り抜き">` : ''}
      ${b.note ? `<div class="note-box">確認待ち: ${esc(b.note)}</div>` : ''}
      ${b.excluded ? `<div class="note-box">内容が特定できないため、地図の集計には入れていない。</div>` : ''}
      <h4>置かれている領域</h4>
      <ul class="plist">${b.fields.map((f) => `<li><button type="button" data-field="${f.id}"><span>${esc(field[f.id].name)}</span><span class="w">${['', '副次的', '章単位', '主題'][f.w]}</span></button></li>`).join('')}</ul>
      ${b.concepts.length ? `<h4>概念</h4><div class="ctags">${b.concepts.map((c) => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
    `);
  }
  function showField(id) {
    const f = field[id], r = realm[f.realm];
    const recs = D.recs.filter((x) => x.field === id);
    openPanel(`
      <div class="kicker" style="--c:var(--${r.group})"><i></i>${esc(r.name)}</div>
      <h3>${esc(f.name)}</h3>
      <p class="sub">${esc(f.desc)}</p>
      <dl><dt>厚み</dt><dd>${LEVELS[f.level]}</dd><dt>本</dt><dd>${f.books.length}冊(うち主題として扱う本 ${f.primary}冊)</dd></dl>
      ${f.books.length ? `<h4>この領域の本</h4><ul class="plist">${f.books.map((b) => bookItem(b, DEPTHS[book[b].depth])).join('')}</ul>` : `<p>この領域の本は一冊もない。</p>`}
      ${recs.length ? `<h4>次に読む候補</h4>${recs.map((x) => `<p><b>${esc(x.title)}</b><br><span class="sub">${esc(x.authors)} / ${esc(x.publisher)}</span></p>`).join('')}` : ''}
    `);
  }
  function showConcept(c) {
    openPanel(`
      <div class="kicker" style="--c:var(--${c.group})"><i></i>${esc(field[c.field].name)}</div>
      <h3>${esc(c.name)}</h3>
      <p class="sub">${c.n}冊の本に現れる概念</p>
      <ul class="plist">${c.books.map((b) => bookItem(b)).join('')}</ul>
    `);
  }

  /* ---------- shelf ---------- */
  const shelf = $('#shelf');
  D.books.forEach((b) => {
    const el = document.createElement('button');
    el.type = 'button'; el.setAttribute('role', 'listitem'); el.dataset.open = '1';
    el.className = `spine d${b.depth} ${b.format}`;
    el.style.setProperty('--c', `var(--${b.group})`);
    el.setAttribute('aria-label', b.title);
    bindTip(el, () => `<b>${esc(b.title)}</b>${esc(b.authors[0] || '')} ・ ${esc(field[b.primary].name)}`);
    el.addEventListener('click', () => showBook(b.id));
    shelf.appendChild(el);
  });
  $('#shelf-legend').innerHTML = GROUPS.map((g) => `<span><i style="--c:var(--${g.id})"></i>${g.name} ${D.books.filter((b) => b.group === g.id).length}</span>`).join('') +
    `<span><i class="hatch"></i>横縞はKindle</span>`;

  /* ---------- map ---------- */
  $('#map-legend').innerHTML = LEVELS.map((l, i) => `<span><i class="${i ? '' : 'empty'}" style="--c:var(--l${i})"></i>${l}</span>`).join('');
  $('#map-body').innerHTML = GROUPS.map((g) => {
    const rs = D.realms.filter((r) => r.group === g.id);
    return `<div class="realm-group"><div class="group-name" style="--c:var(--${g.id})"><i></i>${g.name}</div>` + rs.map((r) => `
      <div class="realm"><div><div class="realm-name">${esc(r.name)}</div><div class="realm-meta">${r.books}冊 ・ ${r.filled}/${r.n}領域が基礎以上</div></div>
      <div class="tiles">${D.fields.filter((f) => f.realm === r.id).map((f) => `
        <button type="button" class="tile l${f.level}" data-open="1" data-tile="${f.id}"><span>${esc(f.name)}</span><span class="n">${f.books.length ? f.books.length + '冊 ・ ' + LEVELS[f.level] : '空白'}</span></button>`).join('')}</div></div>`).join('') + `</div>`;
  }).join('');
  document.querySelectorAll('[data-tile]').forEach((el) => {
    const f = field[el.dataset.tile];
    el.addEventListener('click', () => showField(f.id));
    bindTip(el, () => `<b>${esc(f.name)}</b>${esc(f.desc)}`);
  });

  /* ---------- shape ---------- */
  $('#shape-lede').textContent =
    `核になっているのは${core.length}領域で、ソフトウェアの設計と、組織を動かすことに集中している。` +
    `空白は、計算機科学の理論側、事業を数字と制度で見る側、自然科学に固まっている。`;
  const top = [...know].sort((a, b) => b.score - a.score).slice(0, 14);
  const max = top[0].score;
  $('#top-fields').innerHTML = top.map((f) => `
    <button type="button" class="bar-row" data-open="1" data-bar="${f.id}"><span class="bar-name">${esc(f.name)}</span>
    <span class="bar-track"><span class="bar-fill" style="width:${(f.score / max * 100).toFixed(1)}%"></span></span><span class="bar-val">${f.books.length}冊</span></button>`).join('');
  document.querySelectorAll('[data-bar]').forEach((el) => {
    const f = field[el.dataset.bar];
    el.addEventListener('click', () => showField(f.id));
    bindTip(el, () => `<b>${esc(f.name)}</b>${f.books.length}冊、うち主題として扱う本 ${f.primary}冊`);
  });
  $('#realm-meters').innerHTML = [...D.realms].filter((r) => r.id !== 'fun').sort((a, b) => b.filled / b.n - a.filled / a.n || b.cov - a.cov).map((r) => `
    <div class="bar-row" style="cursor:default"><span>${esc(r.name)}</span>
    <span class="meter-track"><span class="meter-fill" style="width:${(r.filled / r.n * 100).toFixed(0)}%"></span></span><span class="bar-val">${r.filled}/${r.n}</span></div>`).join('');
  $('#gaps').innerHTML = D.realms.filter((r) => r.id !== 'fun').map((r) => {
    const fs = know.filter((f) => f.realm === r.id && f.level <= 1);
    if (!fs.length) return '';
    return `<div class="gap-realm"><b>${esc(r.name)}</b><div class="chip-list">${fs.sort((a, b) => a.level - b.level).map((f) =>
      `<button type="button" class="gchip ${f.level ? 'faint' : ''}" data-open="1" data-gap="${f.id}">${esc(f.name)}${f.level ? '' : ' ・ 空白'}</button>`).join('')}</div></div>`;
  }).join('');
  document.querySelectorAll('[data-gap]').forEach((el) => el.addEventListener('click', () => showField(el.dataset.gap)));

  /* ---------- graph ---------- */
  (function graph() {
    const nodes = D.concepts.filter((c) => c.group !== 'fun').map((c) => ({ ...c }));
    const ids = new Set(nodes.map((n) => n.id));
    const links = D.links.filter((l) => ids.has(l.s) && ids.has(l.t)).map((l) => ({ source: l.s, target: l.t, w: l.w }));
    $('#graph-legend').innerHTML = GROUPS.filter((g) => g.id !== 'fun').map((g) => `<span><i style="--c:var(--${g.id});border-radius:50%"></i>${g.name}</span>`).join('');
    $('#concept-table').innerHTML = `<table><thead><tr><th>概念</th><th>領域</th><th>冊数</th></tr></thead><tbody>${[...nodes].sort((a, b) => b.n - a.n).map((c) =>
      `<tr><td>${esc(c.name)}</td><td>${esc(field[c.field].name)}</td><td class="num">${c.n}</td></tr>`).join('')}</tbody></table>`;
    if (!nodes.length) { document.querySelector('.graph-wrap').innerHTML = '<p style="padding:24px">概念データがまだない。</p>'; return; }
    const svg = d3.select('#graph-svg');
    const W = svg.node().clientWidth, H = svg.node().clientHeight;
    svg.attr('viewBox', [0, 0, W, H]);
    const r = d3.scaleSqrt().domain([2, d3.max(nodes, (d) => d.n)]).range([4.5, 20]);
    const labelMin = nodes.length > 90 ? [...nodes].sort((a, b) => b.n - a.n)[Math.min(nodes.length - 1, 34)].n : 0;
    const gx = { tech: W * 0.34, people: W * 0.68, mind: W * 0.62, world: W * 0.42 };
    const gy = { tech: H * 0.46, people: H * 0.34, mind: H * 0.7, world: H * 0.8 };
    const root = svg.append('g');
    const link = root.append('g').selectAll('line').data(links).join('line').attr('class', 'link').attr('stroke-width', (d) => Math.min(4, 0.6 + d.w * 0.5));
    const node = root.append('g').selectAll('g').data(nodes).join('g').attr('class', 'node').attr('data-open', '1');
    node.append('circle').attr('r', (d) => r(d.n)).attr('fill', (d) => `var(--${d.group})`);
    node.append('text').text((d) => d.name).attr('x', (d) => r(d.n) + 4).attr('y', 4).style('display', (d) => (d.n >= labelMin ? null : 'none'));
    const nb = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
    links.forEach((l) => { nb.get(l.source).add(l.target); nb.get(l.target).add(l.source); });
    const sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d) => d.id).distance(70).strength((l) => Math.min(0.5, 0.08 * l.w)))
      .force('charge', d3.forceManyBody().strength(-210))
      .force('x', d3.forceX((d) => gx[d.group]).strength(0.07))
      .force('y', d3.forceY((d) => gy[d.group]).strength(0.09))
      .force('collide', d3.forceCollide((d) => r(d.n) + (d.n >= labelMin ? 26 : 7)))
      .stop();
    for (let i = 0; i < 420; i++) sim.tick();
    link.attr('x1', (d) => d.source.x).attr('y1', (d) => d.source.y).attr('x2', (d) => d.target.x).attr('y2', (d) => d.target.y);
    node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    const x0 = d3.min(nodes, (d) => d.x) - 40, x1 = d3.max(nodes, (d) => d.x) + 110, y0 = d3.min(nodes, (d) => d.y) - 30, y1 = d3.max(nodes, (d) => d.y) + 30;
    const k = Math.min(W / (x1 - x0), H / (y1 - y0));
    const zoom = d3.zoom().scaleExtent([0.4, 5]).on('zoom', (e) => {
      root.attr('transform', e.transform);
      const t = e.transform, k = t.k, placed = [];
      const order = [...nodes].sort((a, b) => b.n - a.n);
      const show = new Set();
      for (const d of order) {
        const x = t.applyX(d.x) + r(d.n) * k + 4, y = t.applyY(d.y) - 8;
        const box = [x - 2, y - 2, x + d.name.length * 12.5 + 2, y + 18];
        if (box[2] < 0 || box[0] > W || box[3] < 0 || box[1] > H) continue;
        if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
        placed.push(box); show.add(d.id);
      }
      node.selectAll('text').style('font-size', (12 / k) + 'px').style('stroke-width', (3 / k) + 'px')
        .attr('x', (d) => r(d.n) + 4 / k).attr('y', 4 / k).style('display', (d) => (show.has(d.id) ? null : 'none'));
    });
    svg.call(zoom).call(zoom.transform, d3.zoomIdentity.translate((W - (x0 + x1) * k) / 2, (H - (y0 + y1) * k) / 2).scale(k));
    node.on('pointerenter', (e, d) => {
      const s = nb.get(d.id);
      svg.classed('focus', true);
      node.classed('on', (n) => s.has(n.id));
      link.classed('on', (l) => l.source.id === d.id || l.target.id === d.id);
    }).on('pointermove', (e, d) => showTip(`<b>${esc(d.name)}</b>${d.n}冊 ・ ${esc(field[d.field].name)}`, e.clientX, e.clientY))
      .on('pointerleave', () => { svg.classed('focus', false); node.classed('on', false); link.classed('on', false); hideTip(); })
      .on('click', (e, d) => showConcept(d));
  })();

  /* ---------- recommendations ---------- */
  const KINDS = [
    ['adjacent', '強みのすぐ隣にある空白', '厚い領域と地続きなのに、本がない場所。いま持っている知識がそのまま足場になるので、最も入りやすい。'],
    ['business', '事業の言葉', '組織とマネジメントの本は多いのに、事業を数字と制度で読む側が空いている。'],
    ['world', '地図を外へ広げる', '技術から遠いが、哲学や思考法の蔵書とつながる領域。'],
  ];
  $('#recs').innerHTML = KINDS.map(([k, name, desc]) => {
    const rs = D.recs.filter((r) => r.kind === k && r.verified !== false);
    if (!rs.length) return '';
    return `<div class="rec-group"><h3>${name}</h3><p>${desc}</p><div class="rec-grid">${rs.map((r) => `
      <article class="rec"><div class="fills"><i class="${field[r.field].level ? 'faint' : ''}"></i>${esc(field[r.field].name)}(${LEVELS[field[r.field].level]})</div>
      <h4>${esc(r.title)}</h4><div class="by">${esc(r.authors)} / ${esc(r.publisher)}${r.year ? ' / ' + r.year : ''}${r.edition ? ' / ' + esc(r.edition) : ''}</div>
      <p>${esc(r.why)}</p>${r.verified ? '' : '<div class="warn">書誌は未検証。買う前に書名と著者を確かめること。</div>'}</article>`).join('')}</div></div>`;
  }).join('');

  $('#copy-prompt').addEventListener('click', async () => {
    const lines = [];
    lines.push('私の蔵書を知識領域の地図に置いた結果です。これを踏まえて、次に読むべき本を5冊、理由つきで提案してください。すでに持っている本は除いてください。');
    lines.push('', '## 厚い領域(本の数)');
    [...know].sort((a, b) => b.score - a.score).slice(0, 20).forEach((f) => lines.push(`- ${realm[f.realm].name} / ${f.name}: ${f.books.length}冊`));
    lines.push('', '## 一冊もない領域');
    blank.forEach((f) => lines.push(`- ${realm[f.realm].name} / ${f.name}`));
    lines.push('', '## 一冊かすめただけの領域');
    faint.forEach((f) => lines.push(`- ${realm[f.realm].name} / ${f.name}`));
    lines.push('', '## 持っている本');
    D.books.forEach((b) => lines.push(`- ${b.title}${b.edition ? '(' + b.edition + ')' : ''} / ${b.authors.slice(0, 2).join('、')}`));
    try { await navigator.clipboard.writeText(lines.join('\n')); $('#copy-state').textContent = 'コピーした。'; }
    catch (e) { $('#copy-state').textContent = 'コピーできなかった。全データ(JSON)を使ってほしい。'; }
  });

  /* ---------- book list ---------- */
  const state = { q: '', group: null, format: null, review: false };
  const chipDefs = [
    ...GROUPS.map((g) => ({ key: 'group', val: g.id, label: g.name, dot: g.id })),
    { key: 'format', val: 'paper', label: '紙' }, { key: 'format', val: 'kindle', label: 'Kindle' },
    { key: 'review', val: true, label: '確認待ち' },
  ];
  $('#chips').innerHTML = chipDefs.map((c, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="false">${c.dot ? `<i style="--c:var(--${c.dot})"></i>` : ''}${c.label}</button>`).join('');
  const review = D.books.filter((b) => b.confidence !== 'high').length;
  $('#books-lede').textContent = `全${D.stats.titles}タイトル。うち${review}タイトルは、書名や版の特定に確認が要る。`;
  function renderBooks() {
    const q = state.q.trim().toLowerCase();
    const rows = D.books.filter((b) =>
      (!state.group || b.group === state.group) && (!state.format || b.format === state.format) && (!state.review || b.confidence !== 'high') &&
      (!q || [b.title, b.subtitle, b.authors.join(' '), b.publisher, b.concepts.join(' '), field[b.primary].name].join(' ').toLowerCase().includes(q)));
    $('#count').textContent = `${rows.length}タイトル`;
    $('#book-list').innerHTML = rows.map((b) => `
      <li class="book"><button type="button" data-open="1" data-b="${b.id}"><span class="dot" style="--c:var(--${b.group})"></span>
      <span><span class="bt">${esc(b.title)}${b.edition ? `<span class="tag">${esc(b.edition)}</span>` : ''}${b.format === 'kindle' ? '<span class="tag">Kindle</span>' : ''}${b.copies > 1 ? `<span class="tag">${b.copies}冊</span>` : ''}${b.confidence !== 'high' ? '<span class="tag">確認待ち</span>' : ''}</span>
      <span class="bm">${esc(byline(b))}</span></span><span class="bf">${esc(field[b.primary].name)}</span></button></li>`).join('') ||
      '<li class="book" style="padding:16px 0;color:var(--ink-2)">当てはまる本がない。絞り込みを外すと出てくる。</li>';
    document.querySelectorAll('[data-b]').forEach((el) => el.addEventListener('click', () => showBook(el.dataset.b)));
  }
  $('#q').addEventListener('input', (e) => { state.q = e.target.value; renderBooks(); });
  $('#chips').addEventListener('click', (e) => {
    const el = e.target.closest('.chip'); if (!el) return;
    const c = chipDefs[+el.dataset.i];
    state[c.key] = state[c.key] === c.val ? (c.key === 'review' ? false : null) : c.val;
    document.querySelectorAll('.chip').forEach((x) => { const d = chipDefs[+x.dataset.i]; x.setAttribute('aria-pressed', String(state[d.key] === d.val)); });
    renderBooks();
  });
  renderBooks();

  /* ---------- review ---------- */
  const PHOTO = { img1: '本棚の写真1', img2: '本棚の写真2', img3: '本棚の写真3' };
  const where = (b) => (b.format === 'kindle' ? 'Kindleの画面' : `${PHOTO[b.loc.photo] || b.loc.photo}・${{ top: '上段', middle: '中段', bottom: '下段' }[b.loc.shelf] || ''}`);
  const pending = D.books.filter((b) => b.confidence !== 'high').sort((a, b) => (a.confidence === 'low' ? 0 : 1) - (b.confidence === 'low' ? 0 : 1));
  $('#review-lede').textContent = `${pending.length}タイトル。書名が読めなかった本と、版や巻が写真から決められなかった本。切り抜きの中央が対象の本で、下に、いま仮に置いている書名と、迷っている点を書いた。`;
  $('#review-grid').innerHTML = pending.map((b) => `
    <article class="rv">
      ${b.crop ? `<img src="review/${b.id}.jpg" alt="${esc(b.title)} の写真の切り抜き" loading="lazy">` : `<div class="rv-noimg">写真なし</div>`}
      <div class="rv-body"><div class="rv-kind">${b.confidence === 'low' ? '書名不明' : '要確認'} ・ ${esc(where(b))}</div>
      <h4><button type="button" data-open="1" data-rv="${b.id}">${esc(b.title)}</button></h4>
      <p>${esc(b.note || '')}</p></div>
    </article>`).join('');
  document.querySelectorAll('[data-rv]').forEach((el) => el.addEventListener('click', () => showBook(el.dataset.rv)));

  /* ---------- notes ---------- */
  $('#notes').innerHTML = [
    '領域の厚みは、そこに置かれた本の数ではなく重みの合計で決めている。主題として扱う本ほど重く、専門的な本ほど重い。目安として、実務書が1冊で「かすか」から「基礎」、3冊ほどで「厚い」、6冊を超えると「核」になる。',
    'これは「持っている本」の地図で、「読んだ本」「身についた知識」の地図ではない。紙の本は読んだかどうかの記録がない。',
    '110の領域は、この地図のために作った分類で、技術の側が細かい。分け方を変えれば、厚みの見え方も変わる。',
    `${D.books.filter((b) => b.excluded).length}タイトルは内容を特定できないため、集計から外した。`,
    '本の書誌と概要は、写真の背表紙とWeb検索から起こした。出版社や図書館の書誌と直接は照合していないので、ISBNや訳者名に誤りが残っている可能性がある。',
    '漫画と小説は「娯楽」として別枠に置き、強みと空白の集計には入れていない。',
  ].map((t) => `<li>${t}</li>`).join('');

  /* ---------- theme ---------- */
  $('#theme').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });
})();
