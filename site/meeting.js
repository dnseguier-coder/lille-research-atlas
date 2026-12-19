/* A project brief is assembled from verified person/work pairs in the public corpus. */
window.createMeeting = ({S, A, esc, tr, docLink, accepts, person, panelId = 'brief', persist = true}) => {
  const focuses = [
    {fr:'Délimiter une structure ou une lésion', en:'Outline a structure or lesion', re:/segment|delineat|contour/i, question:['Quelles annotations de référence faudrait-il obtenir ?', 'Which reference annotations would we need?']},
    {fr:'Classer ou prédire', en:'Classify or predict', re:/classif|predict|prédict|prognos/i, question:['Quelle cible prédire et sur quelle population la valider ?', 'What target should we predict, and in which population should we validate it?']},
    {fr:'Reconstruire ou harmoniser les images', en:'Reconstruct or harmonise images', re:/reconstruct|harmoni[sz]|denois/i, question:['Quelles séquences et quels scanners faudrait-il comparer ?', 'Which sequences and scanners should we compare?']}
  ];
  const modality = /\b(mri|irm|mr imag\w*|magnetic resonance|resonance magnetique)\b/i;
  const method = /\b(ia|ai|deep learning|machine learning|neural networks?|reseaux? de neurones|artificial intelligence|intelligence artificielle|apprentissage profond)\b/i;
  let imagingWorks, query, group, picks, focus;
  const byId = () => S.wmap ||= new Map(S.corpus.works.map(w => [w.id,w]));
  const panel = () => document.getElementById(panelId);
  const selectedFocus = () => focuses[focus];
  function start(q, key=q) {
    query = q;
    if (key !== group) {
      group = key; picks = []; focus = -1;
      if (persist) try {
        const saved = JSON.parse(sessionStorage.getItem('atlas-meeting') || 'null');
        if (saved?.q === q && Array.isArray(saved.picks)) {
          picks = saved.picks.filter(p => byId().get(p.w)?.authors.includes(p.r));
          focus = focuses[saved.focus] ? saved.focus : -1;
        }
      } catch {}
    }
    render();
  }
  function save() {
    if (persist) try { sessionStorage.setItem('atlas-meeting', JSON.stringify({q:query,picks,focus})); } catch {}
    render();
  }
  function render() {
    panel().hidden = !picks.length;
    if (!picks.length) { panel().replaceChildren(); return; }
    panel().innerHTML = '<h2>'+tr('Ma première réunion','My first meeting')+'</h2>' + picks.map((p,i) =>
      '<p><strong>'+esc(S.R.get(p.r).name)+'</strong> · '+docLink(byId().get(p.w))+' <button class="ghost" data-drop="'+i+'">'+tr('Retirer','Remove')+'</button></p>').join('') +
      '<details><summary>'+tr('Lire la note et les questions proposées','Read the brief and suggested questions')+'</summary><pre class="meeting-note">'+esc(note())+'</pre></details>'+
      '<button class="primary" data-note>'+tr('Télécharger ma note de réunion','Download meeting brief')+'</button>';
  }
  function picker(w, ids, role='', support=null) {
    if (!ids.length || !w || w.declared) return '';
    return '<div class="meeting-pick"><label>'+tr('Interlocuteur à explorer','Potential collaborator')+
      ' <select>'+ids.map(id=>'<option value="'+esc(id)+'">'+esc(S.R.get(id)?.name || id)+'</option>').join('')+'</select></label> '+
      '<button class="ghost" data-pick="'+esc(w.id)+'" data-role="'+esc(role)+'" data-support="'+esc(support?.id || '')+'">'+tr('Retenir pour la réunion','Add to meeting')+'</button></div>';
  }
  function note() {
    const lines = [tr('Première réunion de recherche','First research meeting'), '',query,''];
    const years = [...new Set(S.corpus.meta.years || [])].join('–');
    lines.push('Lille Research Atlas · '+years,'');
    for (const p of picks) {
      const w=byId().get(p.w);
      const person=S.R.get(p.r);
      lines.push(person.name,person.orcid ? 'https://orcid.org/'+person.orcid : tr('Identité à vérifier','Check identity'), w.title+' ('+w.year+')', w.url || w.doi || '');
      const support=byId().get(p.support);
      if (support && support!==w) lines.push(tr('Référence rapprochée par MiniLM','Related paper identified by MiniLM')+' · '+support.title, support.url);
      if(p.role) lines.push(tr('Contribution à explorer','Contribution to explore')+' · '+p.role);
      lines.push(tr('À demander','Ask')+' · '+tr('Quelle a été votre contribution à ce travail et quelle partie serait transposable à notre projet ?', 'What was your contribution to this work and which part could transfer to our project?'),'');
    }
    const ids = [...new Set(picks.map(p=>p.r))];
    for (let i=0;i<ids.length;i++) for (const other of ids.slice(i+1)) {
      const a=S.R.get(ids[i]), b=S.R.get(other);
      const common=a.works.map(id=>byId().get(id)).find(w=>w?.authors.includes(other)) || S.graph.neighbours(a.id).get(b.id)?.[0];
      lines.push(a.name+' / '+b.name+' · '+S.graph.period, common ? tr('Travail commun dans le corpus','Shared work in the corpus')+' · '+common.year+' · '+common.title+' '+(common.url||'') +
        (common.prior ? tr(' (archive, vérifier les identités)',' (archive, check identities)') : '') :
        tr('Aucun travail commun repéré dans cette édition. Leur complémentarité reste à discuter.','No shared work found in this edition. Discuss how the contributions could fit together.'),'');
    }
    lines.push(tr('Décisions pour le premier échange','Decisions for the first meeting'));
    const questions=new Set(picks.map(p=>p.question).filter(Boolean));
    lines.push(...questions,tr('Quel premier résultat permettrait de décider de poursuivre ?', 'Which initial result would justify proceeding?'),
      tr('Qui peut porter ce premier essai, et de quelles données ou ressources aura-t-on besoin ?', 'Who could lead this pilot, and which data or resources would we need?'));
    lines.push('', tr('Vérifier les identités, les contributions et la disponibilité. Les liens ne couvrent que cette édition.', 'Verify identities, contributions and availability. Links cover this edition only.'));
    return lines.join('\n');
  }
  function click(e,refresh) {
    const el=e.target.closest('[data-pick],[data-drop],[data-note],[data-focus]');
    if (!el) return;
    e.stopPropagation();
    if (el.hasAttribute('data-focus')) {
      focus=Number(el.dataset.focus); save(); refresh(); return;
    }
    if (el.hasAttribute('data-note')) {
      const url=URL.createObjectURL(new Blob([note()],{type:'text/plain;charset=utf-8'}));
      const link=document.createElement('a'); link.href=url; link.download='Atlas-note-de-reunion.txt'; link.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000); return;
    }
    if (el.hasAttribute('data-drop')) picks.splice(Number(el.dataset.drop),1);
    else {
      const w=el.dataset.pick, r=el.parentElement.querySelector('select').value;
      const role=el.dataset.role, question=selectedFocus() ? tr(...selectedFocus().question) : '';
      if (byId().get(w)?.authors.includes(r) && !picks.some(p=>p.w===w && p.r===r && p.role===role)) picks.push({w,r,role,question,support:el.dataset.support});
    }
    save();
  }
  function imaging(q) {
    if (!modality.test(A.norm(q)) || !method.test(A.norm(q))) return null;
    imagingWorks ||= S.corpus.works.flatMap(w => {
      const text=A.norm([w.title,...(w.kw||[]),w.abstract].join(' '));
      return modality.test(text) && method.test(text) ? [{w,text}] : [];
    });
    const works=imagingWorks.filter(({w})=>accepts(w) && w.authors.some(person));
    const label = f => tr(f.fr,f.en);
    const controls = focuses.map((f,i)=>'<button class="chip '+(i===focus?'on':'')+'" data-focus="'+i+'">'+label(f)+' ('+works.filter(x=>f.re.test(x.text)).length+')</button>');
    controls.push('<button class="chip '+(focus===-1?'on':'')+'" data-focus="-1">'+tr('Explorer toutes les pistes','Explore all leads')+'</button>');
    const f=selectedFocus();
    const hits=works.filter(x=>!f || f.re.test(x.text)).sort((a,b)=>
      Number(!!f?.re.test(b.w.title))-Number(!!f?.re.test(a.w.title)) || Number(method.test(A.norm(b.w.title)))-Number(method.test(A.norm(a.w.title))));
    return '<h2>'+tr('Quel résultat attends-tu du traitement des IRM ?', 'What should the MRI analysis produce?')+'</h2><div class="chips">'+controls.join('')+'</div>'+
      (hits.length ? hits.map(({w})=>'<article class="card"><strong>'+docLink(w)+'</strong><p>'+esc(w.year)+' · '+esc(w.venue || w.srcs.join(', '))+'</p>'+picker(w,w.authors.filter(person),f?label(f):tr('IA et IRM','AI and MRI'))+'</article>').join('') :
      '<p>'+tr('Aucun travail repéré pour cette orientation avec ces filtres.', 'No work found for this focus with the selected filters.')+'</p>');
  }
  return {start,picker,imaging,click};
};
