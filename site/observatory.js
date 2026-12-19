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

  // Comparer des parts pondérées par le volume, sans imputer les années manquantes.
  function comparePeriods(row, totals, years, width) {
    const portion = dates => {
      if (!dates.length || dates.some(y=>!totals.get(y))) return null;
      const count = dates.reduce((n,y)=>n+row.by.get(y).length,0);
      const volume = dates.reduce((n,y)=>n+totals.get(y),0);
      return {count, volume, share:100*count/volume};
    };
    if (years.length<2*width) return {delta:null};
    const early = portion(years.slice(0,width)), late = portion(years.slice(-width));
    return {early,late,delta:early && late ? late.share-early.share : null};
  }

  function csv(rows) {
    const quote = value => {
      let text = String(value ?? '');
      if (typeof value==='string' && /^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(text)) text="'"+text;
      return '"'+text.replaceAll('"','""')+'"';
    };
    return '\ufeff'+rows.map(row=>row.map(quote).join(';')).join('\r\n')+'\r\n';
  }

  function create({data, A, tr, esc, docLink, startProject, recordAuthors}) {
    const host = document.querySelector('#history');
    if (!data) return () => {};
    const years = Object.keys(data.dates).map(Number).sort((a,b) => a-b);
    let width = years.length >= 6 ? 3 : 1;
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
    const typeLabels = () => ({
      ART:tr('Articles','Articles'), COMM:tr('Communications','Conference papers'),
      COUV:tr('Chapitres','Chapters'), THESE:tr('Thèses','Theses'),
      OUV:tr('Ouvrages','Books'), POSTER:tr('Posters','Posters')
    });
    const select = (name, text, items, value) => `<label>${text}<select id="obs-${name}">${items.map(([id, name]) =>
      `<option value="${esc(id)}" ${value === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    const number = n => n.toLocaleString(tr('fr-FR','en-GB'), {maximumFractionDigits:2});

    function render() {
      const hal = source === 'hal';
      const sources = [['hal','HAL']];
      if (data.pubmed?.length) sources.push(['pubmed','PubMed']);
      const views = [['themes',tr('Thèmes','Topics')]];
      views.push(['signals',tr('Expressions en hausse','Rising phrases')]);
      if (hal) {
        views.unshift(['fields',tr('Disciplines','Fields')]);
        views.push(['pairs',tr('Croisements','Intersections')]);
      }
      const filters = [select('source','Source',sources,source),select('view',tr('Vue','View'),views,view)];
      if (hal) {
        filters.push(select('type','Type',[['',tr('Tous les documents','All records')],...types.map(t=>[t,typeLabels()[t] || t])],type));
        if (view === 'themes' || view === 'signals') filters.push(select('field',tr('Discipline','Field'),[['',tr('Toutes','All')],...fields.map(f=>[f,label(f)])],field));
      }
      if (years.length >= 6) filters.push(select('window',tr('Comparaison','Comparison'),
        [['3',tr('Par trois ans','Three-year periods')],['1',tr('Années extrêmes','First vs last year')]],String(width)));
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
        <div id="obs-summary"></div><div id="matrix"></div><section id="obs-detail" tabindex="-1"></section>
        <details class="obs-notes"><summary>${tr('Périmètre et méthode','Scope and method')}</summary>
          <p>${tr('Les couleurs indiquent la part des notices dans la sélection de chaque année. La dernière colonne compare les parts des deux périodes en points de pourcentage. Chaque part divise la somme des effectifs par le total des notices de la période. Une période avec une année manquante est exclue de la comparaison. Une case vide indique une année sans données dans la sélection. Les thèmes se recoupent et reposent sur un lexique de titres français et anglais.',
          'Colours show shares of the annual selection. The last column compares pooled shares across periods in percentage points. Periods with missing years are excluded. Gaps indicate missing annual data. Overlapping topics use French and English title patterns.')}</p>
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
      bind('view', value => {view=value; field=''; order=value==='signals'?'change':'count';});
      bind('field', value => {field=value;});
      bind('window',value=>{width=Number(value);});
      bind('order', value => {order=value;});
      bind('type', value => {type=value;});
      const form = host.querySelector('form');
      form.onsubmit = e => {e.preventDefault(); query=form.querySelector('input').value.trim(); draw();};
      host.querySelector('#obs-reset').onclick = () => {query=type=field=''; order='count'; width=years.length>=6?3:1; render();};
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
      if (view === 'signals') {
        groups = root.AtlasSignals.detect(data[source],years,width,accepts,title,r=>!phrases.length || matches(r));
      }
      // Retenir les dénominateurs du périmètre avant filtrage des titres.
      const rows = groups.map(group => ({label:group.label, match:r=>(!phrases.length || matches(r)) && group.match(r)}));
      if (phrases.length) rows.unshift({label:query,match:matches});
      current = series(data[source],years,rows,accepts);
      const {totals,share} = current;
      for (const row of current.rows) {
        row.comparison = comparePeriods(row,totals,years,width);
        row.change = row.comparison.delta;
      }
      const pinned = phrases.length ? current.rows.shift() : null;
      current.rows = current.rows.filter(r=>r.count).sort((a,b)=>order==='count' ? b.count-a.count : (b.change??-Infinity)-(a.change??-Infinity));
      if (pinned) current.rows.unshift(pinned);
      const span = a=>[...new Set([a[0],a.at(-1)])].join('–');
      const periods = [span(years.slice(0,width)),span(years.slice(-width))];
      const delta = d=>d===null?'—':(d>0?'+':'')+number(d);
      const rising = current.rows.filter(r=>r.change>0 && r.comparison.early.count>=10 && r.comparison.late.count>=10)
        .sort((a,b)=>b.change-a.change)[0];
      const highlight = pinned || (view==='signals' ? [...current.rows].sort((a,b)=>b.change-a.change)[0] : rising);
      const about = highlight?.change!=null ? `<p>${esc(highlight.label)} ·
        ${number(highlight.comparison.early.share)} % → ${number(highlight.comparison.late.share)} %
        <b>${delta(highlight.change)} pts</b></p>
        ${pinned || view==='signals'?'':`<small class="muted">${tr('Plus forte hausse de part parmi les lignes comptant au moins dix notices par période.',
          'Largest increase among rows with at least ten records in each period.')}</small>`}` : '';
      host.querySelector('#obs-summary').innerHTML=`<div class="period-panel"><div>
        <h3>${tr('Part des notices','Record share')} · ${periods.join(' → ')}</h3>
        ${about}</div><button id="obs-csv" class="ghost">${tr('Exporter le tableau','Export table')} · CSV ↓</button></div>`;
      host.querySelector('#obs-csv').onclick=()=>{
        const rows=[['source','view','type','field','title_filter','label','year','records','denominator','percent','period_1','period_2','change_pp','retrieved']];
        for (const row of current.rows) for (const year of years) {
          const value = share(row,year);
          rows.push([source,view,type,field,query,row.label,year,row.by.get(year).length,totals.get(year),
            value==null?null:Number(value.toFixed(5)),...periods,row.change==null?null:Number(row.change.toFixed(5)),
            source==='hal'?data.dates[year]:data.pubmedDate]);
        }
        const url = URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
        const link=document.createElement('a');
        link.download='Atlas-'+source+'-'+view+'.csv'; link.href=url; link.click();
        setTimeout(()=>URL.revokeObjectURL(url),2000);
      };
      const spark = row => {
        const points = years.map(y=>share(row,y));
        if (points.length<2 || points.includes(null)) return '';
        const peak = Math.max(...points,0.01);
        const line = points.map((v,i)=>`${i*80/(points.length-1)},${20-18*v/peak}`).join(' ');
        return `<svg class="mini-series" width="82" height="22" aria-hidden="true"><polyline points="${line}" fill="none" stroke="#286c73" stroke-width="2"/></svg>`;
      };
      const max = Math.max(0.01,...current.rows.flatMap(row=>years.map(y=>share(row,y))));
      const cell = (row,i,y) => {
        const n = row.by.get(y).length, pct = share(row,y);
        if (pct === null) return '<td>—</td>';
        return `<td><button data-row="${i}" data-year="${y}" ${n ? '' : 'disabled'}
          style="background:rgba(48,155,158,${0.45*pct/max})" aria-label="${esc(row.label)} · ${y} · ${n}">${number(n)}<small>${number(pct)} %</small></button></td>`;
      };
      const note = view === 'signals' ? tr(
        'Les vingt plus fortes hausses de part parmi les expressions de deux mots, après retrait de mots fréquents. Il faut au moins douze titres récents et, sur trois ans, deux années de présence. Variantes et langues restent séparées.',
        'Top twenty increases in the share of two-word phrases after excluding frequent words. At least twelve recent titles and, for three-year windows, presence in two recent years. Spellings and languages remain separate.'
      ) : view === 'pairs' ? tr(
        'Chaque paire compte les notices classées dans les deux disciplines. Pour établir une collaboration, vérifiez les auteurs et leurs affiliations.',
        'Pairs count records tagged with both fields. Check authors and affiliations to establish collaboration.') : '';
      host.querySelector('#matrix').innerHTML = `<p>${note} ${tr('Cliquez sur une case pour lire les titres et repérer les auteurs. Chaque courbe a sa propre échelle.','Select a cell to inspect titles and authors. Each line uses its own scale.')}</p>
        ${!current.rows.length ? `<p class="note">${tr('Aucune ligne avec ces critères. Élargissez le périmètre.', 'No rows match. Try a broader selection.')}</p>` : ''}
        <div class="table-scroll"><table><thead><tr><th>${tr('Notices','Records')}</th>${years.map(y=>`<th>${y}<small>${number(totals.get(y))}</small></th>`).join('')}<th>Δ pts</th></tr></thead>
        <tbody>${current.rows.map((row,i)=>`<tr><th>${esc(row.label)}${spark(row)}</th>${years.map(y=>cell(row,i,y)).join('')}<td>${delta(row.change)}</td></tr>`).join('')}</tbody></table></div>`;
      host.querySelector('#obs-detail').replaceChildren();
    }

    function detail(limit=8) {
      const {row,year} = selected;
      const records = row.by.get(year);
      const box = host.querySelector('#obs-detail');
      const base = source === 'hal' ? 'https://hal.science/' : 'https://pubmed.ncbi.nlm.nih.gov/';
      box.innerHTML = `<h2>${esc(row.label)} · ${year} · ${number(records.length)}</h2>
        <ol>${records.slice(0,limit).map(([,id,title])=>`<li>${docLink({title,url:base+encodeURIComponent(id)})}${recordAuthors(source,id)}</li>`).join('')}</ol>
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
      for (const b of host.querySelectorAll('[data-year]')) b.setAttribute('aria-pressed',String(b===cell));
      selected = {row:current.rows[cell.dataset.row],year:Number(cell.dataset.year)};
      detail();
    });
    return render;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {series,comparePeriods,csv};
  else root.createObservatory = create;
})(globalThis);
