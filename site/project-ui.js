window.createProjectUI = ({S, A, tr, esc, docLink, structChips, srcBadges}) => {
  const P = window.AtlasProject;
  const formHost = document.querySelector('#project-form');
  const results = document.querySelector('#project-results');
  const brief = document.querySelector('#project-brief');
  const meeting = window.createMeeting({S, A, tr, esc, docLink, panelId:brief.id, persist:false});
  const byId = new Map(S.corpus.works.map(w => [w.id, w]));
  const empty = () => ({topic:'', method:'', context:'', goal:'explore', question:''});
  let draft = empty(), edited = false, searched = false, outside = true;
  let anchor, topicHits, methodHits, terms, limit;
  const examples = [
    [['vessie neurogène','neurogenic bladder'],['traitement du signal','signal processing'],['bilan urodynamique','urodynamic assessment']],
    [['diabète','diabetes'],['inégalités sociales','social inequalities'],['accès aux soins','access to care']],
    [['hydrogène','hydrogen'],['stockage','storage'],['transition énergétique','energy transition']]
  ];

  function clearResults() {
    searched = false;
    results.replaceChildren();
    brief.hidden = true;
  }

  function start(topic,method='') {
    if ((draft.topic || draft.question) && !confirm(tr('Remplacer le projet en cours ?', 'Replace the current project?'))) return;
    draft = {...empty(), topic, method};
    draft.question = P.question(draft,S.lang);
    edited = false;
    clearResults();
    meeting.start('');
    location.hash = '#/project';
    window.scrollTo(0,0);
  }

  function render() {
    const goals = [
      ['explore',tr('Comprendre','Understand')],['measure',tr('Mesurer','Measure')],
      ['predict',tr('Prédire','Predict')],['compare',tr('Comparer','Compare')]
    ];
    const field = (name,label,placeholder) => `<label>${label}<input name="${name}" maxlength="160" placeholder="${esc(placeholder)}" value="${esc(draft[name])}" required></label>`;
    formHost.innerHTML = `<h1>${tr('Atelier de recherche','Research workshop')}</h1>
      <p>${tr('Décrivez le sujet et l’apport que vous cherchez dans une autre équipe. Le brouillon reste en mémoire dans cet onglet jusqu’au rechargement.',
      'Describe your topic and the contribution you need from another team. This draft stays in this tab until reload.')}</p>
      <div class="chips">${examples.map(([topic,method],i)=>`<button class="chip" data-example="${i}">${tr(...topic)} × ${tr(...method)}</button>`).join('')}</div>
      <form class="project-card" autocomplete="off">
        <div class="project-grid">
        ${field('topic',tr('Sujet principal','Main topic'),tr('Ex. vessie neurogène','E.g. neurogenic bladder'))}
        ${field('method',tr('Méthode ou angle complémentaire','Method or complementary perspective'),tr('Ex. traitement du signal','E.g. signal processing'))}
        <label>${tr('Objectif','Goal')}<select name="goal">${goals.map(([key,label])=>`<option value="${key}" ${draft.goal===key?'selected':''}>${label}</option>`).join('')}</select></label>
        <label>${tr('Contexte ou population (facultatif)','Context or population (optional)')}<input name="context" maxlength="240" value="${esc(draft.context)}"></label>
        </div>
        <label>${tr('Question de recherche à préciser','Refine your research question')}<textarea name="question" rows="2" required maxlength="1000"></textarea></label>
        <p class="small muted">${tr('Le moteur cherche le sujet et la méthode séparément. La question et le contexte servent à la note de réunion.',
          'Topic and method are searched separately. The question and context frame the meeting brief.')}</p>
        <div class="row"><button class="primary">${tr('Explorer les collaborations','Explore collaborations')}</button>
        <button type="button" class="ghost" id="reword">${tr('Reformuler à partir des champs','Rebuild from fields')}</button>
        <button type="button" class="text-btn" id="clear-project">${tr('Effacer','Clear')}</button></div>
      </form>`;
    const form = formHost.querySelector('form');
    function suggest() {
      edited = false;
      draft.question = draft.topic ? P.question(draft,S.lang) : '';
      form.elements.question.value = draft.question;
    }
    form.elements.question.value = draft.question;
    form.oninput = e => {
      draft[e.target.name] = e.target.value.trim();
      e.target.setCustomValidity('');
      form.elements.question.setCustomValidity('');
      if (e.target.name === 'question') edited = true;
      if (!edited) suggest();
      clearResults();
    };
    form.querySelector('#reword').onclick = () => {suggest(); clearResults();};
    form.querySelector('#clear-project').onclick = () => {
      draft = empty(); edited = false; clearResults(); meeting.start(''); render();
    };
    for (const button of formHost.querySelectorAll('[data-example]')) {
      button.onclick = () => {
        const [topic,method,context] = examples[button.dataset.example];
        draft = {...empty(),topic:tr(...topic),method:tr(...method),context:tr(...context)};
        const questions = [
          ['Quels motifs du signal urodynamique permettraient de caractériser la vessie neurogène ?', 'Which urodynamic signal patterns could characterise neurogenic bladder?'],
          ['Comment les inégalités sociales influencent-elles l’accès aux soins du diabète ?', 'How do social inequalities affect access to diabetes care?'],
          ['Comment comparer les solutions de stockage de l’hydrogène pour la transition énergétique ?', 'How can hydrogen storage options be compared for the energy transition?']
        ];
        draft.question = tr(...questions[button.dataset.example]);
        clearResults();
        render();
      };
    }
    form.onsubmit = e => {
      e.preventDefault();
      for (const name of ['topic','method','question']) {
        const size = A.queryGroups(draft[name]).length;
        if (!size || (name !== 'question' && size>32)) {
          form.elements[name].setCustomValidity(tr('Précisez le champ avec des mots-clés courts.', 'Use a short, meaningful phrase.'));
          form.reportValidity();
          return;
        }
      }
      topicHits = P.retrieve(A,S.idx,draft.topic);
      methodHits = P.retrieve(A,S.idx,draft.method);
      const documents = new Set(topicHits.flatMap(hit=>hit.evidence.map(e=>e.doc.id)));
      terms = P.relatedTerms(S.corpus.works,documents,A,draft.topic);
      anchor = topicHits[0]?.rid;
      searched = true;
      outside = true;
      limit = 5;
      draw();
      results.scrollIntoView({block:'start'});
    };
    if (searched) draw();
  }

  function card(hit,role,{common,topicDoc,overlap}={}) {
    const r = S.R.get(hit.rid);
    const {doc,matched,snippet} = hit.evidence[0];
    const other = hit.evidence.slice(1).map(e=>`<li>${docLink(e.doc)}</li>`).join('');
    return `<article class="card lead">
      <div class="muted small">${esc(role)} · ${hit.nDocs} ${tr('notice(s)','record(s)')}</div>
      <button class="person" data-rid="${esc(r.id)}">${esc(r.name)}</button>
      <div class="chips">${structChips(r)}${srcBadges(doc)}</div>
      <strong>${docLink(doc)}</strong> · ${esc(doc.year || '')}
      ${snippet ? `<p class="small">${A.highlight(snippet,matched)}</p>` : ''}
      ${other ? `<details><summary>${tr('Autres références','Other references')}</summary><ul>${other}</ul></details>` : ''}
      ${topicDoc && topicDoc.id!==doc.id ? `<p>${tr('Sur le sujet','On the topic')} · ${docLink(topicDoc)}</p>` : ''}
      ${overlap?.length ? `<p>${tr('Mots-clés communs','Shared keywords')} · ${esc(overlap.slice(0,4).join(', '))}</p>` : ''}
      ${common ? `<p>${tr('Notice commune avec la fiche de départ','Shared record with starting profile')} · ${docLink(common)}</p>` : ''}
      ${meeting.picker(doc,[r.id],role)}
    </article>`;
  }

  function draw() {
    const question = [draft.question,draft.topic+' × '+draft.method,draft.context].filter(Boolean).join('\n');
    meeting.start(question);
    if (!topicHits.length) {
      results.innerHTML = `<p class="note">${tr('Aucun travail lillois trouvé sur ce sujet. Essayez moins de mots ou une traduction.','No local evidence on this topic. Try fewer words or a translation.')}</p>`;
      return;
    }
    const selected = topicHits.find(h=>h.rid===anchor);
    const options = topicHits.map(hit => {
      const r = S.R.get(hit.rid);
      return `<option value="${esc(r.id)}" ${anchor===r.id?'selected':''}>${esc(r.name)} · ${hit.nDocs} · ${esc(r.orcid || r.id.slice(-6))}</option>`;
    });
    const leads = P.partners({works:S.idx.docs,topicHits,methodHits,anchor,outside,people:S.R,A});
    const role = hit => hit.topicDoc ? tr('Sujet et méthode sur la même fiche','Topic and method on one profile') :
      tr('Transfert de méthode à discuter','Possible method transfer');
    results.innerHTML = `<h2>${esc(draft.question)}</h2>
      <p class="muted">${tr('Travaux distincts en premier, puis priorité aux fiches liées au sujet et aux mots-clés partagés. Vérifiez le rôle de chaque auteur et sa disponibilité. Des homonymes et doublons sont possibles.',
      'Distinct works first, then topic matches and shared keywords. Verify authorship, roles and availability. Names may be ambiguous.')}</p>
      <div class="project-grid leads"><div>
      <h2>${esc(draft.topic)}</h2>
      <label>${tr('Fiche de départ','Starting profile')} · ${topicHits.length} ${tr('choix','choices')}<select id="anchor">${options.join('')}</select></label>
      ${card(selected,tr('Sujet','Topic')+' · '+draft.topic)}
      ${terms.length ? `<h3>${tr('Mots-clés des références retenues','Keywords in the selected evidence')}</h3>
      <div class="chips">${terms.map(t=>`<button class="chip" data-method="${esc(t.term)}">${esc(t.term)} · ${t.count}</button>`).join('')}</div>
      <p class="small muted">${tr('Choisissez un mot-clé pour essayer un autre angle.','Choose a keyword to try another perspective.')}</p>` : ''}
      </div><div>
      <h2>${esc(draft.method)} · ${leads.length}</h2>
      <label class="outside"><input type="checkbox" id="outside" ${outside?'checked':''}> ${tr('Sans notice commune avec la fiche de départ dans cette édition','No shared record with the starting profile in this edition')}</label>
      ${leads.slice(0,limit).map(hit=>card(hit.hit,role(hit)+' · '+draft.method,hit)).join('') ||
      `<p class="note">${tr('Aucune piste avec ces critères. Modifiez la méthode ou le filtre.','No leads for these criteria. Change method or filter.')}</p>`}
      ${leads.length>limit ? `<button id="next-leads" class="ghost">${tr('Afficher plus','Show more')}</button>` : ''}
      </div></div>`;
    results.querySelector('#anchor').onchange=e=>{anchor=e.target.value;limit=5;draw();};
    results.querySelector('#outside').onchange=e=>{outside=e.target.checked;limit=5;draw();};
    const more = results.querySelector('#next-leads');
    if (more) more.onclick=()=>{limit+=5;draw();};
    for (const button of results.querySelectorAll('[data-method]')) {
      button.onclick=()=>{
        draft.method = button.dataset.method;
        draft.question = P.question(draft,S.lang);
        edited = false;
        clearResults(); render(); formHost.querySelector('form').requestSubmit();
      };
    }
  }
  for (const panel of [results,brief]) {
    panel.addEventListener('click',e=>{
      meeting.click(e,draw);
      if (e.target.closest('[data-pick]')) brief.scrollIntoView({block:'nearest'});
    });
  }
  return {render,start};
};
