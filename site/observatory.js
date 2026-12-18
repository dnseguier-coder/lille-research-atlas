/* Séries séparées par source. Une notice peut relever de plusieurs disciplines. */
(function(root) {
  'use strict';
  const themes = [
    ['Intelligence artificielle', 'Artificial intelligence', /\b(artificial intelligence|intelligence artificielle|machine learning|deep learning|apprentissage (automatique|profond)|neural networks?|reseaux? de neurones|large language models?)\b/],
    ['Climat', 'Climate', /\b(climat\w*|global warming|rechauffement)\b/],
    ['Hydrogène', 'Hydrogen', /\b(hydrogene|hydrogen)\b/],
    ['Énergie', 'Energy', /\b(energ\w+|batteries|battery|batterie)\b/],
    ['Biodiversité', 'Biodiversity', /\b(biodivers\w*|ecosystem\w*)\b/],
    ['Matériaux', 'Materials', /\b(materiaux|materials?|nanomaterial\w*|nanomateriaux|polymer\w*)\b/],
    ['Inégalités', 'Inequality', /\b(inegalite\w*|inequalit\w*|disparit\w*)\b/],
    ['Éducation', 'Education', /\b(education\w*|enseignement|school\w*|scolaire\w*|pedagog\w*)\b/],
    ['Cancer', 'Cancer', /\b(cancer\w*|tumou?rs?|tumeurs?|oncolog\w*)\b/],
    ['Diabète', 'Diabetes', /\b(diabet\w*)\b/],
    ['Santé mentale', 'Mental health', /\b(mental health|sante mentale|anxiet\w*|depressi\w*)\b/],
    ['Imagerie médicale', 'Medical imaging', /\b(mri|irm|medical imaging|imagerie medicale|magnetic resonance imaging)\b/]
  ];

  function series(records, years, groups, accepts) {
    const totals = new Map(years.map(year => [year, 0]));
    const rows = groups.map(group => ({...group, by: new Map(years.map(year => [year, []]))}));
    for (const record of records) {
      if (!accepts(record)) continue;
      const year = record[0];
      totals.set(year, totals.get(year) + 1);
      for (const row of rows) {
        if (row.match(record)) row.by.get(year).push(record);
      }
    }
    const share = (row, year) => totals.get(year) ? 100 * row.by.get(year).length / totals.get(year) : null;
    for (const row of rows) {
      row.count = years.reduce((sum,y) => sum + row.by.get(y).length, 0);
      const first = share(row, years[0]), last = share(row, years.at(-1));
      row.change = first === null || last === null ? null : last - first;
    }
    return {rows, totals, share};
  }

  function create({data, A, tr, esc, docLink, startProject}) {
    const host = document.querySelector('#history');
    if (!data) return () => {};
    const years = Object.keys(data.dates).map(Number).sort((a,b) => a-b);
    const titles = new Map();
    const title = record => {
      if (!titles.has(record)) titles.set(record, A.norm(record[2]));
      return titles.get(record);
    };
    const types = [...new Set(data.hal.map(w => w[4]).filter(Boolean))].sort();
    const fields = [...new Set(data.hal.flatMap(w => w[3]))];
    let source = 'hal', view = 'fields', type = '', field = '', query = '', order = 'count';
    let selected, current;
    const label = key => data.domains[key] || key;
    const typeLabels = {
      ART:tr('Articles','Articles'), COMM:tr('Communications','Conference papers'),
      COUV:tr('Chapitres','Chapters'), THESE:tr('Thèses','Theses'),
      OUV:tr('Ouvrages','Books'), POSTER:tr('Posters','Posters')
    };
    const select = (name, text, items, value) => `<label>${text}<select id="obs-${name}">${items.map(([id, name]) =>
      `<option value="${esc(id)}" ${value === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    const number = n => n.toLocaleString(tr('fr-FR','en-GB'), {maximumFractionDigits:2});

    function render() {
      const hal = source === 'hal';
      const sources = [['hal','HAL']];
      if (data.pubmed?.length) sources.push(['pubmed','PubMed']);
      const views = [['themes',tr('Thèmes','Topics')]];
      if (hal) {
        views.unshift(['fields',tr('Disciplines','Fields')]);
        views.push(['pairs',tr('Croisements','Intersections')]);
      }
      const filters = [select('source','Source',sources,source),select('view',tr('Vue','View'),views,view)];
      if (hal) {
        filters.push(select('type','Type',[['',tr('Tous les documents','All records')],...types.map(t=>[t,typeLabels[t] || t])],type));
        if (view === 'themes') filters.push(select('field',tr('Discipline','Field'),[['',tr('Toutes','All')],...fields.map(f=>[f,label(f)])],field));
      }
      filters.push(select('order',tr('Tri','Sort'),[['count',tr('Volume','Volume')],['change',tr('Évolution de la part','Share change')]],order));
      host.innerHTML = `<h1>${tr('Observatoire de la recherche à Lille','Lille research observatory')}</h1>
        <p>${hal ? tr('HAL · structure contenant « Lille », année de production. Une notice peut relever de plusieurs disciplines.',
          'HAL · structure matching Lille, year of production. Fields may overlap.') :
          tr('PubMed · titres du corpus historique lillois, année bibliographique. Couverture biomédicale.',
          'PubMed · titles in the historical Lille corpus, bibliographic year. Biomedical coverage.')}
        ${tr('Collecte','Retrieved')} ${esc(hal ? [...new Set(Object.values(data.dates))].join(' / ') : data.pubmedDate)}.</p>
        <div class="obs-controls">${filters.join('')}</div>
        <form id="obs-form"><input aria-label="${tr('Expression du titre','Title phrase')}" maxlength="100" placeholder="${tr('Filtrer les titres, ex. diabète | diabetes','Filter titles, e.g. hydrogen | hydrogène')}" value="${esc(query)}">
        <button class="primary">${tr('Filtrer','Filter')}</button><button type="button" class="ghost" id="obs-reset">${tr('Réinitialiser','Reset')}</button></form>
        <p class="small muted">${tr('Les expressions séparées par | sont recherchées telles quelles dans les titres, sans accents ni distinction de casse.',
          'Use | to separate title substrings. Accents and case are ignored.')}</p>
        <div id="matrix"></div><section id="obs-detail" tabindex="-1"></section>
        <details class="obs-notes"><summary>${tr('Périmètre et méthode','Scope and method')}</summary>
          <p>${tr('Les couleurs indiquent la part des notices dans la sélection de chaque année. La dernière colonne indique la variation en points entre la première et la dernière année. Une case vide indique une année sans données dans la sélection. Les thèmes se recoupent et reposent sur un lexique de titres français et anglais.',
          'Colours show shares of the annual selection. The final column shows the change in percentage points between the first and last years. Gaps indicate missing annual data. Overlapping topics use French and English title patterns.')}</p>
          <p>${tr('Les pratiques de dépôt et les délais d’indexation évoluent. Une hausse peut refléter la couverture des bases. Les deux sources peuvent décrire un même travail et sont analysées séparément. Le périmètre historique est plus large que celui des fiches de partenaires.',
          'Deposit and indexing practices change over time. Changes may reflect coverage. Sources overlap and are analysed separately. Historical coverage is broader than the collaborator directory.')}</p>
          ${themes.map(([fr,en,re])=>`<p><b>${tr(fr,en)}</b> · <code>${esc(re.source)}</code></p>`).join('')}
        </details>`;
      const bind = (id, action) => {
        const input = host.querySelector('#obs-' + id);
        if (input) input.onchange = () => {
          query = host.querySelector('#obs-form input').value.trim();
          action(input.value);
          render();
        };
      };
      bind('source', value => {source=value; view='themes'; type=field='';});
      bind('view', value => {view=value; field='';});
      bind('field', value => {field=value;});
      bind('order', value => {order=value;});
      bind('type', value => {type=value;});
      const form = host.querySelector('form');
      form.onsubmit = e => {e.preventDefault(); query=form.querySelector('input').value.trim(); draw();};
      host.querySelector('#obs-reset').onclick = () => {query=type=field=''; order='count'; render();};
      draw();
    }

    function draw() {
      const phrases = A.norm(query).split('|').map(s=>s.trim()).filter(Boolean);
      const matches = r => phrases.some(term=>title(r).includes(term));
      let groups = view === 'fields' ?
        fields.map(code => ({label:label(code), match:r=>r[3].includes(code)})) :
        themes.map(([fr,en,re]) => ({label:tr(fr,en), match:r=>re.test(title(r))}));
      if (view === 'pairs') {
        groups = fields.flatMap((first,index) => fields.slice(index+1).map(second => ({
          label:label(first)+' × '+label(second),
          match:r=>r[3].includes(first) && r[3].includes(second)
        })));
      }
      const accepts = r => (!type || r[4]===type) && (!field || r[3].includes(field));
      // Retenir les dénominateurs du périmètre avant filtrage des titres.
      const rows = groups.map(group => ({label:group.label, match:r=>(!phrases.length || matches(r)) && group.match(r)}));
      if (phrases.length) rows.unshift({label:query,match:matches});
      current = series(data[source],years,rows,accepts);
      const {totals,share} = current;
      const pinned = phrases.length ? current.rows.shift() : null;
      current.rows = current.rows.filter(r=>r.count).sort((a,b)=>order==='count' ? b.count-a.count : (b.change??-Infinity)-(a.change??-Infinity));
      if (pinned) current.rows.unshift(pinned);
      const max = Math.max(0.01,...current.rows.flatMap(row=>years.map(y=>share(row,y))));
      const cell = (row,i,y) => {
        const n = row.by.get(y).length, pct = share(row,y);
        if (pct === null) return '<td>—</td>';
        return `<td><button data-row="${i}" data-year="${y}" ${n ? '' : 'disabled'}
          style="background:rgba(48,155,158,${0.45*pct/max})" aria-label="${esc(row.label)} · ${y} · ${n}">${number(n)}<small>${number(pct)} %</small></button></td>`;
      };
      const note = view === 'pairs' ? tr(
        'Chaque paire compte les notices classées dans les deux disciplines. Pour établir une collaboration, vérifiez les auteurs et leurs affiliations.',
        'Pairs count records tagged with both fields. Check authors and affiliations to establish collaboration.') : '';
      host.querySelector('#matrix').innerHTML = `<p>${note} ${tr('Cliquez sur une case pour lire les titres.','Select a cell to inspect titles.')}</p>
        <div class="table-scroll"><table><thead><tr><th>${tr('Notices','Records')}</th>${years.map(y=>`<th>${y}<small>${number(totals.get(y))}</small></th>`).join('')}<th>Δ pts</th></tr></thead>
        <tbody>${current.rows.map((row,i)=>`<tr><th>${esc(row.label)}</th>${years.map(y=>cell(row,i,y)).join('')}<td>${row.change===null?'—':number(row.change)}</td></tr>`).join('')}</tbody></table></div>`;
      host.querySelector('#obs-detail').replaceChildren();
    }

    function detail(limit=8) {
      const {row,year} = selected;
      const records = row.by.get(year);
      const box = host.querySelector('#obs-detail');
      const base = source === 'hal' ? 'https://hal.science/' : 'https://pubmed.ncbi.nlm.nih.gov/';
      box.innerHTML = `<h2>${esc(row.label)} · ${year} · ${number(records.length)}</h2>
        <ol>${records.slice(0,limit).map(([,id,title])=>`<li>${docLink({title,url:base+encodeURIComponent(id)})}</li>`).join('')}</ol>
        ${records.length>limit ? `<button class="ghost" id="obs-more">${tr('Voir plus','Show more')}</button>` : ''}
        <button class="primary" id="obs-project">${tr('Préparer un projet sur ce sujet','Start a project on this topic')}</button>`;
      const more = box.querySelector('#obs-more');
      if (more) more.onclick=()=>detail(limit+12);
      box.querySelector('#obs-project').onclick=()=>{
        const [topic, method] = row.label.split(' × ');
        startProject((query||topic).split('|')[0].trim(),method || '');
      };
      if (limit===8) {
        box.focus({preventScroll:true});
        box.scrollIntoView({block:'start'});
      }
    }
    host.addEventListener('click',e=>{
      const cell = e.target.closest('[data-year]');
      if (!cell) return;
      selected = {row:current.rows[cell.dataset.row],year:Number(cell.dataset.year)};
      detail();
    });
    return render;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {series};
  else root.createObservatory = create;
})(globalThis);
