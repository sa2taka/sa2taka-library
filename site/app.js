(async function () {
  const D = await (await fetch('data.json')).json();
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const book = Object.fromEntries(D.books.map((b) => [b.id, b]));
  const field = Object.fromEntries(D.fields.map((f) => [f.id, f]));
  const realm = Object.fromEntries(D.realms.map((r) => [r.id, r]));

  const GROUPS = [
    { id: 'tech', name: '技術' },
    { id: 'people', name: '組織・ビジネス' },
    { id: 'mind', name: '思考・心理' },
    { id: 'world', name: '人文・自然科学' },
    { id: 'fun', name: '娯楽' },
  ];
  const DEPTHS = { 1: '入門', 2: '実務', 3: '専門' };
  const WEIGHT = ['', '少し', '一部の章', '主題'];
  const know = D.fields.filter((f) => f.realm !== 'fun');
  const blank = know.filter((f) => f.level === 0);
  const faint = know.filter((f) => f.level === 1);

  /* 冒頭 */
  const fun = D.books.filter((b) => b.group === 'fun').length;
  $('#intro').innerHTML = `
    <p>持っている本を数えました。紙が <b>${D.stats.paper}</b>、Kindle が <b>${D.stats.kindle}</b> で、合わせて <b>${D.stats.titles}</b> タイトルです。うち ${fun} は漫画と小説です。</p>
    <p>図書館の分類(日本十進分類法)と、もう少し細かい分野の両方で冊数を出しています。ソフトウェア設計と組織の本が多く、数学、会計、経済の本はほとんどありませんでした。</p>
    <p>読んだ本ではなく、持っている本の一覧です。積んでいるものも入っています。本棚の写真と Kindle の画面から、書名の読み取りと分類を Claude にやらせました。</p>`;

  /* ツールチップ */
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

  /* 詳細パネル */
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
  const bookItem = (id, right) => `<li><button type="button" data-book="${id}"><span>${esc(book[id].title)}${book[id].edition ? ` ${esc(book[id].edition)}` : ''}</span><span class="w">${right ?? ''}</span></button></li>`;

  function showBook(id) {
    const b = book[id];
    const rows = [
      ['著者', b.authors.join('、')],
      b.translators.length ? ['訳', b.translators.join('、')] : null,
      ['出版', [b.publisher, b.year].filter(Boolean).join(' / ')],
      b.edition ? ['版', b.edition] : null,
      ['形式', (b.format === 'kindle' ? 'Kindle' : '紙') + (b.copies > 1 ? `(${b.copies} 冊ある)` : '') + (b.volumes ? `、${b.volumes} 巻まで` : '')],
      b.read ? ['Kindle', b.read] : null,
      ['難しさ', DEPTHS[b.depth]],
      b.ndc ? ['NDC', b.ndc + (b.ndcSrc === 'ndl' ? '(国会図書館)' : '(推定)')] : null,
      b.ccs != null ? ['ACM CCS', D.ccs[b.ccs].en] : null,
    ].filter(Boolean);
    openPanel(`
      <div class="k">${esc(b.category)}</div>
      <h3>${esc(b.title)}</h3>
      ${b.subtitle ? `<p class="sub">${esc(b.subtitle)}</p>` : ''}
      <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <p>${esc(b.summary)}</p>
      ${b.crop ? `<img src="review/${b.id}.jpg" alt="${esc(b.title)} が写っている部分">` : ''}
      ${b.note ? `<div class="note">${esc(b.note)}</div>` : ''}
      ${b.excluded ? `<div class="note">中身がわからないので、分野ごとの冊数には入れていません。</div>` : ''}
      <h4>分野</h4>
      <ul class="plist">${b.fields.map((f) => `<li><button type="button" data-field="${f.id}"><span>${esc(field[f.id].name)}</span><span class="w">${WEIGHT[f.w]}</span></button></li>`).join('')}</ul>
      ${b.concepts.length ? `<h4>話題</h4><p>${b.concepts.map(esc).join('、')}</p>` : ''}
    `);
  }
  function showField(id) {
    const f = field[id];
    openPanel(`
      <div class="k">${esc(realm[f.realm].name)}</div>
      <h3>${esc(f.name)}</h3>
      <p class="sub">${esc(f.desc)}</p>
      ${f.books.length ? `<p>${f.books.length} 冊。うち、この分野が主題の本は ${f.primary} 冊。</p><ul class="plist">${f.books.map((b) => bookItem(b, DEPTHS[book[b].depth])).join('')}</ul>` : `<p>0 冊です。</p>`}
    `);
  }
  function showConcept(c) {
    openPanel(`
      <div class="k">${esc(field[c.field].name)}</div>
      <h3>${esc(c.name)}</h3>
      <p>${c.n} 冊に出てきます。</p>
      <ul class="plist">${c.books.map((b) => bookItem(b)).join('')}</ul>
    `);
  }

  /* NDC */
  const ndcLevel = (n) => (n === 0 ? 0 : n < 3 ? 1 : n < 10 ? 2 : n < 30 ? 3 : 4);
  const withNdc = D.books.filter((b) => b.ndc), fromNdl = withNdc.filter((b) => b.ndcSrc === 'ndl').length;
  $('#ndc-src').textContent = `${fromNdl} 件は国立国会図書館の書誌に付いている分類記号をそのまま使っています。同人誌など国会図書館で見つからなかった ${withNdc.length - fromNdl} 件は Claude が付けたもので、本の詳細に「推定」と出ます。100 区分のうち本があるのは ${D.ndcDiv.filter((d) => d.books.length).length} 区分です。`;
  $('#ndc-map').innerHTML = D.ndcMain.map((m, i) => {
    const ds = D.ndcDiv.filter((d) => d.code[0] === String(i));
    return `<div class="realm"><div class="realm-name">${i} ${esc(m)}<small>${ds.reduce((a, d) => a + d.books.length, 0)} 冊</small></div>
    <div class="tiles ndc">${ds.map((d) => `<button type="button" class="tile l${ndcLevel(d.books.length)}" data-open="1" data-ndc="${d.code}"><span>${d.code} ${esc(d.name)}</span><span class="n">${d.books.length}</span></button>`).join('')}</div></div>`;
  }).join('');
  function showList(k, title, ids, sub) {
    openPanel(`<div class="k">${esc(k)}</div><h3>${esc(title)}</h3>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
      ${ids.length ? `<p>${ids.length} 冊。</p><ul class="plist">${ids.map((b) => bookItem(b, book[b].ndc || '')).join('')}</ul>` : '<p>0 冊です。</p>'}`);
  }
  document.querySelectorAll('[data-ndc]').forEach((el) => {
    const d = D.ndcDiv.find((x) => x.code === el.dataset.ndc);
    el.addEventListener('click', () => showList('日本十進分類法 ' + d.code + '0 番台', d.name, d.books));
  });

  /* ACM CCS */
  const cmax = Math.max(...D.ccs.map((c) => c.books.length));
  $('#ccs-table tbody').innerHTML = D.ccs.map((c) => `
    <tr><td><button type="button" data-open="1" data-ccs="${c.i}">${esc(c.ja)}</button><br><span class="dim">${esc(c.en)}</span></td><td class="r">${c.books.length}</td>
    <td class="bar"><i style="width:${(c.books.length / cmax * 100).toFixed(1)}%${c.books.length ? '' : ';background:none'}"></i></td></tr>`).join('');
  document.querySelectorAll('[data-ccs]').forEach((el) => {
    const c = D.ccs[+el.dataset.ccs];
    el.addEventListener('click', () => showList('ACM CCS 2012', c.ja, c.books, c.en));
  });

  /* 分野ごとの冊数 */
  $('#map').innerHTML = D.realms.map((r) => `
    <div class="realm"><div class="realm-name">${esc(r.name)}<small>${r.books} 冊</small></div>
    <div class="tiles">${D.fields.filter((f) => f.realm === r.id).map((f) => `
      <button type="button" class="tile l${f.level}" data-open="1" data-tile="${f.id}"><span>${esc(f.name)}</span><span class="n">${f.books.length}</span></button>`).join('')}</div></div>`).join('');
  document.querySelectorAll('[data-tile]').forEach((el) => {
    const f = field[el.dataset.tile];
    el.addEventListener('click', () => showField(f.id));
    bindTip(el, () => `<b>${esc(f.name)} ${f.books.length} 冊</b>${esc(f.desc)}`);
  });

  /* 多い分野 */
  const top = [...know].sort((a, b) => b.score - a.score).slice(0, 15);
  $('#top-fields tbody').innerHTML = top.map((f) => `
    <tr><td><button type="button" data-open="1" data-f="${f.id}">${esc(f.name)}</button></td><td class="r">${f.books.length}</td>
    <td class="bar"><i style="width:${(f.score / top[0].score * 100).toFixed(1)}%"></i></td></tr>`).join('');
  $('#realms tbody').innerHTML = [...D.realms].filter((r) => r.id !== 'fun').sort((a, b) => b.books - a.books).map((r) => `
    <tr><td>${esc(r.name)}</td><td class="r">${r.books}</td><td class="r">${r.filled} / ${r.n}</td>
    <td class="bar"><i style="width:${(r.filled / r.n * 100).toFixed(0)}%"></i></td></tr>`).join('');

  /* ない分野 (NDC) */
  const divOf = (code) => D.ndcDiv.find((d) => d.code === code.slice(0, 2));
  const nBlank = D.ndcDiv.filter((d) => !d.books.length), nFaint = D.ndcDiv.filter((d) => d.books.length && d.books.length < 3);
  $('#none-lede').textContent = `日本十進分類法の 100 区分のうち、0 冊の区分が ${nBlank.length}、1〜2 冊の区分が ${nFaint.length} あります。`;
  const nbtn = (d) => `<button type="button" data-open="1" data-nd="${d.code}">${d.code} ${esc(d.name)}</button>`;
  $('#gaps tbody').innerHTML = D.ndcMain.map((m, i) => {
    const z = nBlank.filter((d) => d.code[0] === String(i)), o = nFaint.filter((d) => d.code[0] === String(i));
    return `<tr><td>${i} ${esc(m)}</td><td>${z.map(nbtn).join('')}</td><td>${o.map(nbtn).join('')}</td></tr>`;
  }).join('');
  document.querySelectorAll('[data-nd]').forEach((el) => el.addEventListener('click', () => {
    const d = divOf(el.dataset.nd), rs = D.recs.filter((r) => r.ndc.slice(0, 2) === d.code);
    openPanel(`<div class="k">日本十進分類法 ${d.code}0 番台</div><h3>${esc(d.name)}</h3>
      ${d.books.length ? `<p>${d.books.length} 冊。</p><ul class="plist">${d.books.map((x) => bookItem(x, book[x].ndc)).join('')}</ul>` : '<p>0 冊です。</p>'}
      ${rs.length ? `<h4>次に読む候補</h4>${rs.map((x) => `<p><b>${esc(x.title)}</b><br><span class="k">${esc(x.authors)} / ${esc(x.publisher)}</span></p>`).join('')}` : ''}`);
  }));
  document.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('click', () => showField(el.dataset.f)));

  /* 話題の図 */
  (function graph() {
    const nodes = D.concepts.filter((c) => c.group !== 'fun').map((c) => ({ ...c }));
    const ids = new Set(nodes.map((n) => n.id));
    const links = D.links.filter((l) => ids.has(l.s) && ids.has(l.t)).map((l) => ({ source: l.s, target: l.t, w: l.w }));
    $('#graph-legend').innerHTML = GROUPS.filter((g) => g.id !== 'fun').map((g) => `<i class="dot" style="--c:var(--${g.id})"></i> ${g.name}`).join('');
    $('#concept-table tbody').innerHTML = [...nodes].sort((a, b) => b.n - a.n).map((c) =>
      `<tr><td>${esc(c.name)}</td><td>${esc(field[c.field].name)}</td><td class="r">${c.n}</td></tr>`).join('');
    if (!nodes.length) return;
    const svg = d3.select('#graph-svg');
    const W = svg.node().clientWidth, H = svg.node().clientHeight;
    svg.attr('viewBox', [0, 0, W, H]);
    const r = d3.scaleSqrt().domain([2, d3.max(nodes, (d) => d.n)]).range([4, 18]);
    const big = [...nodes].sort((a, b) => b.n - a.n)[Math.min(nodes.length - 1, 34)].n;
    const gx = { tech: W * 0.34, people: W * 0.68, mind: W * 0.62, world: W * 0.42 };
    const gy = { tech: H * 0.46, people: H * 0.34, mind: H * 0.7, world: H * 0.8 };
    const root = svg.append('g');
    const link = root.append('g').selectAll('line').data(links).join('line').attr('class', 'link').attr('stroke-width', (d) => Math.min(4, 0.6 + d.w * 0.5));
    const node = root.append('g').selectAll('g').data(nodes).join('g').attr('class', 'node').attr('data-open', '1');
    node.append('circle').attr('r', (d) => r(d.n)).attr('fill', (d) => `var(--${d.group})`);
    node.append('text').text((d) => d.name);
    const nb = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
    links.forEach((l) => { nb.get(l.source).add(l.target); nb.get(l.target).add(l.source); });
    const sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d) => d.id).distance(70).strength((l) => Math.min(0.5, 0.08 * l.w)))
      .force('charge', d3.forceManyBody().strength(-210))
      .force('x', d3.forceX((d) => gx[d.group]).strength(0.07))
      .force('y', d3.forceY((d) => gy[d.group]).strength(0.09))
      .force('collide', d3.forceCollide((d) => r(d.n) + (d.n >= big ? 26 : 7)))
      .stop();
    for (let i = 0; i < 420; i++) sim.tick();
    link.attr('x1', (d) => d.source.x).attr('y1', (d) => d.source.y).attr('x2', (d) => d.target.x).attr('y2', (d) => d.target.y);
    node.attr('transform', (d) => `translate(${d.x},${d.y})`);
    const x0 = d3.min(nodes, (d) => d.x) - 40, x1 = d3.max(nodes, (d) => d.x) + 110, y0 = d3.min(nodes, (d) => d.y) - 30, y1 = d3.max(nodes, (d) => d.y) + 30;
    const k0 = Math.min(W / (x1 - x0), H / (y1 - y0));
    const order = [...nodes].sort((a, b) => b.n - a.n);
    const zoom = d3.zoom().scaleExtent([0.4, 5]).on('zoom', (e) => {
      root.attr('transform', e.transform);
      const t = e.transform, k = t.k, placed = [], show = new Set();
      for (const d of order) {
        const x = t.applyX(d.x) + r(d.n) * k + 4, y = t.applyY(d.y) - 8;
        const box = [x - 2, y - 2, x + d.name.length * 12.5 + 2, y + 18];
        if (box[2] < 0 || box[0] > W || box[3] < 0 || box[1] > H) continue;
        if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
        placed.push(box); show.add(d.id);
      }
      node.selectAll('text').style('font-size', (11.5 / k) + 'px').style('stroke-width', (3 / k) + 'px')
        .attr('x', (d) => r(d.n) + 4 / k).attr('y', 4 / k).style('display', (d) => (show.has(d.id) ? null : 'none'));
    });
    svg.call(zoom).call(zoom.transform, d3.zoomIdentity.translate((W - (x0 + x1) * k0) / 2, (H - (y0 + y1) * k0) / 2).scale(k0));
    node.on('pointerenter', (e, d) => {
      const s = nb.get(d.id);
      svg.classed('focus', true);
      node.classed('on', (n) => s.has(n.id));
      link.classed('on', (l) => l.source.id === d.id || l.target.id === d.id);
    }).on('pointermove', (e, d) => showTip(`<b>${esc(d.name)}</b>${d.n} 冊 / ${esc(field[d.field].name)}`, e.clientX, e.clientY))
      .on('pointerleave', () => { svg.classed('focus', false); node.classed('on', false); link.classed('on', false); hideTip(); })
      .on('click', (e, d) => showConcept(d));
  })();

  /* 次に読む候補 (NDC) */
  $('#next-lede').textContent = `日本十進分類法で 0 冊だった区分から、Claude に ${D.recs.length} 冊選ばせました。まだ読んでいません。分類記号は国立国会図書館の書誌で確かめています。0 冊の区分すべてに候補を出してはいません。`;
  $('#recs').innerHTML = D.ndcMain.map((m, i) => {
    const rs = D.recs.filter((r) => r.ndc[0] === String(i));
    return rs.length ? `<div class="rec-group"><h3>${i} ${esc(m)}</h3>${rs.map((r) => `
      <div class="rec"><b>${esc(r.title)}</b> <span class="by">${esc(r.authors)} / ${esc(r.publisher)}</span>
      <p>${esc(r.why)}</p><div class="f">NDC ${esc(r.ndc)} / ${divOf(r.ndc).code} ${esc(divOf(r.ndc).name)}(いま ${divOf(r.ndc).books.length} 冊)</div></div>`).join('')}</div>` : '';
  }).join('');

  $('#copy-prompt').addEventListener('click', async () => {
    const L = ['私が持っている本を日本十進分類法(NDC)の 100 区分で数えた結果です。次に読む本を 5 冊、理由つきで挙げてください。すでに持っている本は除いてください。', '', '## 本がある区分'];
    D.ndcDiv.filter((d) => d.books.length).sort((a, b) => b.books.length - a.books.length).forEach((d) => L.push(`- ${d.code} ${d.name}: ${d.books.length}冊`));
    L.push('', '## 0 冊の区分'); nBlank.forEach((d) => L.push(`- ${d.code} ${d.name}`));
    L.push('', '## 持っている本(NDC / 書名 / 著者)'); D.books.forEach((b) => L.push(`- ${b.ndc || '-'} / ${b.title}${b.edition ? '(' + b.edition + ')' : ''} / ${b.authors.slice(0, 2).join('、')}`));
    try { await navigator.clipboard.writeText(L.join('\n')); $('#copy-state').textContent = 'コピーしました'; }
    catch (e) { $('#copy-state').textContent = 'コピーできませんでした。data.json を使ってください'; }
  });

  /* 本の一覧 */
  const state = { q: '', group: null, format: null, review: false };
  const chipDefs = [
    ...GROUPS.map((g) => ({ key: 'group', val: g.id, label: g.name })),
    { key: 'format', val: 'paper', label: '紙' }, { key: 'format', val: 'kindle', label: 'Kindle' },
    { key: 'review', val: true, label: '不明・要確認' },
  ];
  $('#chips').innerHTML = chipDefs.map((c, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="false">${c.label}</button>`).join('');
  function renderBooks() {
    const q = state.q.trim().toLowerCase();
    const rows = D.books.filter((b) =>
      (!state.group || b.group === state.group) && (!state.format || b.format === state.format) && (!state.review || b.confidence !== 'high') &&
      (!q || [b.title, b.subtitle, b.authors.join(' '), b.publisher, b.concepts.join(' '), field[b.primary].name].join(' ').toLowerCase().includes(q)));
    $('#count').textContent = `${rows.length} 件`;
    $('#book-list').innerHTML = rows.map((b) => `
      <li><button type="button" data-open="1" data-b="${b.id}">
      <span class="bt">${esc(b.title)}${[b.edition, b.format === 'kindle' ? 'Kindle' : '', b.copies > 1 ? b.copies + '冊' : '', b.confidence !== 'high' ? '要確認' : ''].filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</span>
      <span class="bf">${esc(field[b.primary].name)}</span><span class="bm">${esc(byline(b))}</span></button></li>`).join('') ||
      '<li class="dim" style="padding:.6rem 0">ありません。絞り込みを外してください。</li>';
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

  /* 読めなかった本 */
  const PHOTO = { img1: '写真 1', img2: '写真 2', img3: '写真 3' };
  const SHELF = { top: '上段', middle: '中段', bottom: '下段' };
  const where = (b) => (b.format === 'kindle' ? 'Kindle' : `${PHOTO[b.loc.photo] || ''} ${SHELF[b.loc.shelf] || ''}`);
  const pending = D.books.filter((b) => b.confidence !== 'high').sort((a, b) => (a.confidence === 'low' ? 0 : 1) - (b.confidence === 'low' ? 0 : 1));
  $('#unknown-lede').textContent = `${pending.length} 件あります。背表紙が隠れていて書名が読めなかった本と、版や巻数がわからなかった本です。画像の真ん中がその本で、下の書名は仮のものです。`;
  $('#review-grid').innerHTML = pending.map((b) => `
    <div class="rv">
      ${b.crop ? `<img src="review/${b.id}.jpg" alt="${esc(b.title)} が写っている部分" loading="lazy">` : `<div class="noimg">画像なし</div>`}
      <h3><button type="button" data-open="1" data-rv="${b.id}">${esc(b.title)}</button></h3>
      <p>${b.confidence === 'low' ? '書名不明' : '要確認'} / ${esc(where(b))}</p>
      <p>${esc(b.note || '')}</p>
    </div>`).join('');
  document.querySelectorAll('[data-rv]').forEach((el) => el.addEventListener('click', () => showBook(el.dataset.rv)));

  /* 集計のしかた */
  $('#notes-list').innerHTML = [
    '本 1 冊につき分野を 1〜4 個付けています。その分野が主題なら重く、少し触れるだけなら軽く数えています。専門書は入門書より重くしています。',
    '色の濃さは冊数そのものではなく、この重みの合計で決めています。実務書 1 冊で一番薄い色、3 冊くらいで中間、6 冊を超えると一番濃い色になります。',
    '日本十進分類法は新訂 10 版の区分名で、分類記号は国立国会図書館サーチの書誌から取りました。9 版の記号しかない本はそれを使っています。',
    'ACM の分類は ACM Computing Classification System 2012 の最上位 13 区分です。本ごとではなく、細かい分野ごとに対応を決めています。',
    '110 の細かい分野は Claude が作った分け方です。技術の分野が細かく、それ以外は粗いです。',
    '紙の本は読んだかどうかの記録がないので、読了は区別していません。',
    `中身がわからない ${D.books.filter((b) => b.excluded).length} 件は冊数に入れていません。`,
    '著者、出版社、発行年は検索で確認しましたが、間違いが残っているかもしれません。',
  ].map((t) => `<li>${t}</li>`).join('');
})();
