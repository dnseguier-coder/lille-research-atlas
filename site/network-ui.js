/* Visualisation des signatures et des chemins entre deux fiches du corpus. */
window.createNetworkUI = ({S, A, tr, esc, docLink}) => {
  const clean = text => A.norm(text).replace(/[^a-z0-9]+/g,' ').trim();
  const person = rid => `<button type="button" class="text-btn" data-rid="${esc(rid)}">${esc(S.R.get(rid).name)}</button>`;

  function authors(doc) {
    if (!doc) return '';
    const names = doc.authors.filter(id=>!S.graph.partial.has(id) && S.R.has(id));
    if (!names.length) return '';
    const checks = doc.prior ? tr('Archives · * ORCID commun, autres noms à vérifier','Archive · * matching ORCID, check other names') :
      tr('Fiches de l’édition','Directory profiles');
    return `<div class="record-people"><small>${checks}</small>${names.map(id=>`<span>${person(id)}${doc.identifiers?.includes(id)?'*':''}</span>`).join('')}</div>`;
  }

  function similar(doc) {
    if (!S.semantic) return '';
    const eligible = w => w.type!=='trial' && w.url && w.authors.some(id=>!S.graph.partial.has(id)) &&
      !w.authors.some(id=>doc.authors.includes(id)) && A.norm(w.title)!==A.norm(doc.title);
    const rows = S.semantic.related(doc,eligible,4);
    return `<div class="similar"><small>${tr('Textes proches selon MiniLM, sans signature commune repérée sur ces deux notices.',
      'Similar texts according to MiniLM, with no shared author identified on the two records.')}</small>
      <ul>${rows.map(({doc})=>`<li>${docLink(doc)}${authors(doc)}</li>`).join('')}</ul></div>`;
  }

  function history(id) {
    const rows = S.graph.archive(id);
    if (!rows.length) return '';
    const records = rows.map(doc=>`<li>${doc.year} · ${docLink(doc)}
      <small>${doc.identifiers.includes(id) ? tr('ORCID commun','Matching ORCID') : tr('Nom complet à vérifier','Full name to verify')}</small></li>`);
    return `<details class="archive"><summary>${tr('Notices antérieures','Earlier records')} · ${rows.length}</summary>
      <p class="small muted">${tr('Les notices HAL et PubMed peuvent décrire un même travail. Vérifiez les homonymes dans les sources.',
        'HAL and PubMed may describe the same work. Check names against the original records.')}</p>
      <ul>${records.join('')}</ul></details>`;
  }

  function showPath(id, target, prior) {
    const container = document.getElementById('path-results');
    if (!target || target === id) {
      container.textContent = tr('Sélectionnez une autre fiche dans les suggestions.','Choose another profile from the suggestions.');
      return;
    }
    const route = S.graph.path(id,target,prior);
    const explanation = tr('Chaque étape montre une notice attribuée aux deux fiches. Vérifiez les homonymes et les affiliations avant de prendre contact.',
      'Each step indicates a shared record. Check names and affiliations before making contact.');
    const steps = route.map(({from,to,doc})=>{
      const strong = doc.identifiers?.includes(from) && doc.identifiers.includes(to);
      const note = doc.prior && strong ? tr('Deux ORCID concordants','Two matching ORCIDs') :
        doc.prior ? tr('Lien historique par nom à vérifier','Check the historical name match') : tr('Répertoire de partenaires','Partner directory');
      return `<li><div>${person(from)} → ${person(to)}</div>
        <div>${docLink(doc)}</div><small>${esc(doc.year)} · ${note}</small></li>`;
    });
    container.innerHTML = steps.length ? `<p>${explanation}</p><ol class="path-steps">${steps.join('')}</ol>` :
      `<p>${tr('Aucun chemin de quatre liens ou moins dans ce périmètre.','No path within four links in this selection.')}</p>`;
  }

  function bridges(id,prior,host) {
    const leads=S.graph.introductions(id,prior);
    if (!leads.length) return;
    const disciplines=S.graph.disciplines(id);
    const candidates=leads.map(row=>{
      const fields=[...S.graph.disciplines(row.target)];
      const distinct=fields.length && disciplines.size && fields.every(f=>!disciplines.has(f));
      return {...row,fields,distinct};
    });
    const across=candidates.filter(r=>r.distinct);
    host.insertAdjacentHTML('beforeend',`<details class="introductions">
      <summary>${tr('Découvrir des contacts par un intermédiaire','Discover contacts through a co-author')} · ${leads.length}</summary>
      <p class="small">${tr('Aucune notice commune repérée avec la fiche de départ. Le classement privilégie plusieurs intermédiaires et ceux qui ont peu de liens. Les disciplines proviennent des travaux du répertoire.',
      'No shared record found with the starting profile. Ranking favours multiple intermediaries and those with fewer links. Fields come from directory publications.')}</p>
      ${across.length ? `<label><input id="cross-only" type="checkbox"> ${tr('Sans discipline commune renseignée','No overlap in reported fields')} · ${across.length}</label>` : ''}
      <div id="bridge-cards"></div></details>`);
    const check = host.querySelector('#cross-only');
    const draw = (count=4)=>{
      const list=check?.checked ? across : candidates;
      const cards = list.slice(0,count).map(({target,via,fields})=>`<article>
        <div>${person(target)}<br><small>${esc(fields.join(' · ') || tr('Discipline non renseignée','Field unspecified'))}</small></div>
        <div>${tr('Via','Via')} ${person(via[0])} ${via.length>1?' + '+(via.length-1):''}</div>
        <a href="#/map/${encodeURIComponent(id)}/${encodeURIComponent(target)}" data-bridge="${esc(target)}">${tr('Voir les deux références','See both references')} →</a>
      </article>`);
      host.querySelector('#bridge-cards').innerHTML=cards.join('')+(count<list.length?`<button class="ghost" id="more-bridges">${tr('Afficher plus','Show more')}</button>`:'');
      const more = host.querySelector('#more-bridges');
      if (more) more.onclick=()=>draw(count+8);
    };
    if (check) check.onchange=()=>draw();
    draw();
  }

  function controls(id, prior, destination, redraw) {
    const host = document.getElementById('map-path');
    const period = S.graph.period;
    const years = [...new Set(S.corpus.meta.years || [])].join('–');
    const earlier = !!S.corpus.prior;
    const label = p => p.name+' · '+(p.orcid || p.id.slice(-6));
    const profiles = S.corpus.researchers;
    host.innerHTML = `<form id="path-form">
      <label>${tr('Chercher un chemin vers','Find a path to')}
        <input id="path-name" list="path-names" autocomplete="off" placeholder="${tr('Nom ou ORCID','Name or ORCID')}">
      </label>
      <datalist id="path-names"></datalist>
      <button class="ghost">${tr('Relier les deux fiches','Connect profiles')}</button>
      ${earlier ? `<label>${tr('Période','Period')}<select id="path-period">
        <option value="all">${esc(period)}</option><option value="recent">${esc(years)}</option></select></label>` : ''}
      </form><div id="path-results" aria-live="polite"></div>`;
    const input = host.querySelector('input');
    const matches = () => {
      const term = clean(input.value);
      return term ? profiles.filter(p=>p.id!==id && clean(label(p)).includes(term)) : [];
    };
    input.oninput = () => {
      host.querySelector('datalist').innerHTML = matches().slice(0,20).map(p=>`<option value="${esc(label(p))}"></option>`).join('');
    };
    function connect() {
      const list = matches();
      const exact = list.filter(p=>label(p)===input.value || clean(p.name)===clean(input.value));
      const match = exact.length===1 ? exact[0] : list.length===1 ? list[0] : null;
      showPath(id,match?.id,prior);
      if (match) input.value = label(match);
    }
    host.querySelector('form').onsubmit = e=>{e.preventDefault(); connect();};
    if (earlier) {
      const select = host.querySelector('select');
      select.value = prior ? 'all' : 'recent';
      select.onchange = () => redraw(select.value==='all', input.value);
    }
    bridges(id,prior,host);
    if (destination) {
      input.value = S.R.has(destination) ? label(S.R.get(destination)) : destination;
      connect();
    }
  }
  return {authors,similar,history,controls};
};
