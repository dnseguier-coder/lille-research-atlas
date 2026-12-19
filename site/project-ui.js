window.createProjectUI = ({S, A, tr, esc, docLink, structChips, srcBadges}) => {
  const P = window.AtlasProject;
  const formHost = document.querySelector('#project-form');
  const results = document.querySelector('#project-results');
  const brief = document.querySelector('#project-brief');
  const meeting = window.createMeeting({S, A, tr, esc, docLink, panelId:brief.id, persist:false});
  const feedback = window.createFeedback({S,tr,esc,results});
  let orcidOnly = false, includePartial = false, idea = '';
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

  function start(topic,method='',description='') {
    if ((draft.topic || draft.question || idea) && !confirm(tr('Remplacer le projet en cours ?', 'Replace the current project?'))) return;
    draft = {...empty(), topic, method};
    anchor = null;
    idea = description;
    draft.question = description || (topic ? P.question(draft,S.lang) : '');
    edited = !!description;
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
    const field = (name,label,placeholder) => `<label>${label}<input name="${name}" maxlength="160" placeholder="${esc(placeholder)}" value="${esc(draft[name])}" ${name==='topic'?'required':''}></label>`;
    formHost.innerHTML = `<h1>${tr('Atelier de recherche','Research workshop')}</h1>
      <p>${tr('Décrivez le sujet et l’apport que vous cherchez dans une autre équipe. Le brouillon reste en mémoire dans cet onglet jusqu’au rechargement.',
      'Describe your topic and the contribution you need from another team. This draft stays in this tab until reload.')}</p>
      <details class="idea" ${idea?'open':''}>
        <summary>${tr('Partir d’une idée en quelques phrases','Start with an idea in your own words')}</summary>
        <textarea id="idea" maxlength="1000" rows="3" placeholder="${tr('Que voulez-vous étudier, chez qui et avec quelles données ?', 'What would you like to study, for whom and with what data?')}" aria-label="${tr('Idée','Idea')}">${esc(idea)}</textarea>
        <button id="analyze" class="ghost">${tr('Repérer les concepts dans le corpus','Find concepts in the corpus')}</button>
        <div id="concepts" aria-live="polite"></div>
      </details>
      <div class="chips">${examples.map(([topic,method],i)=>`<button class="chip" data-example="${i}">${tr(...topic)} × ${tr(...method)}</button>`).join('')}</div>
      <form class="project-card" autocomplete="off">
        <div class="project-grid">
        ${field('topic',tr('Sujet principal','Main topic'),tr('Ex. vessie neurogène','E.g. neurogenic bladder'))}
        ${field('method',tr('Méthode ou angle (facultatif)','Method or perspective (optional)'),tr('Vide pour découvrir des pistes','Leave blank to explore ideas'))}
        <label>${tr('Objectif','Goal')}<select name="goal">${goals.map(([key,label])=>`<option value="${key}" ${draft.goal===key?'selected':''}>${label}</option>`).join('')}</select></label>
        <label>${tr('Contexte ou population (facultatif)','Context or population (optional)')}<input name="context" maxlength="240" value="${esc(draft.context)}"></label>
        </div>
        <label>${tr('Question de recherche à préciser','Refine your research question')}<textarea name="question" rows="2" required maxlength="1000"></textarea></label>
        <p class="small muted">${tr('La question et le contexte affinent le classement. Sans méthode, explorez les mots-clés des publications voisines.',
          'The question and context refine ranking. Leave the method blank to explore keywords from related papers.')}</p>
        <div class="row"><button class="primary">${tr('Explorer les collaborations','Explore collaborations')}</button>
        <button type="button" class="ghost" id="reword">${tr('Reformuler à partir des champs','Rebuild from fields')}</button>
        <button type="button" class="text-btn" id="clear-project">${tr('Effacer le projet et les avis','Clear project and ratings')}</button></div>
      </form>`;
    feedback.show();
    const form = formHost.querySelector('form');
    function suggest() {
      edited = false;
      draft.question = draft.topic ? P.question(draft,S.lang) : '';
      form.elements.question.value = draft.question;
    }
    form.elements.question.value = draft.question;
    const ideaInput = formHost.querySelector('#idea');
    const choices = formHost.querySelector('#concepts');
    ideaInput.oninput = () => { idea=ideaInput.value; choices.replaceChildren(); };
    formHost.querySelector('#analyze').onclick = () => {
      const concepts = P.ideas(A,S.idx,idea);
      const row = (name,label) => `<h3>${label}</h3><div class="chips">${concepts.map(({text,count})=>
        `<button type="button" class="chip" data-concept="${name}" data-value="${esc(text)}">${esc(text)} · ${count}</button>`).join('')}</div>`;
      choices.innerHTML = concepts.length ?
        row('topic',tr('Choisissez un sujet','Select a topic')) + row('method',tr('Choisissez un angle si vous en avez un','Select a complementary perspective if known')) :
        `<p>${tr('Aucun concept reconnu. Essayez un sujet court.','No concept found. Try a short topic.')}</p>`;
      for (const button of choices.querySelectorAll('button')) button.onclick=()=>{
        const field=button.dataset.concept;
        form.elements[field].value = button.dataset.value;
        form.elements[field].dispatchEvent(new Event('input',{bubbles:true}));
        for (const b of choices.querySelectorAll('[data-concept="'+field+'"]')) b.classList.toggle('on',b===button);
      };
      if (idea.trim()) {
        form.elements.question.value = idea.trim();
        form.elements.question.dispatchEvent(new Event('input',{bubbles:true}));
      }
    };
    form.oninput = e => {
      draft[e.target.name] = e.target.value.trim();
      e.target.setCustomValidity('');
      form.elements.question.setCustomValidity('');
      if (e.target.name === 'question') edited = true;
      if (e.target.name === 'topic') anchor=null;
      if (!edited) suggest();
      clearResults();
    };
    form.querySelector('#reword').onclick = () => {suggest(); clearResults();};
    form.querySelector('#clear-project').onclick = () => {
      draft = empty(); anchor = null; idea=''; edited = false; feedback.clear(); clearResults(); meeting.start(''); render();
    };
    for (const button of formHost.querySelectorAll('[data-example]')) {
      button.onclick = () => {
        const [topic,method,context] = examples[button.dataset.example];
        anchor=null; idea=''; draft = {...empty(),topic:tr(...topic),method:tr(...method),context:tr(...context)};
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
        if (name==='method' && !draft.method) continue;
        const size = A.queryGroups(draft[name]).length;
        if (!size || (name !== 'question' && size>32)) {
          form.elements[name].setCustomValidity(tr('Précisez le champ avec des mots-clés courts.', 'Use a short, meaningful phrase.'));
          form.reportValidity();
          return;
        }
      }
      topicHits = P.retrieve(A,S.idx,draft.topic).filter(hit=>!S.graph.partial.has(hit.rid));
      methodHits = draft.method ? P.retrieve(A,S.idx,draft.method) : [];
      const documents = new Set(topicHits.flatMap(hit=>hit.evidence.map(e=>e.doc.id)));
      terms = P.relatedTerms(S.corpus.works,documents,A,draft.topic);
      if (!topicHits.some(h=>h.rid===anchor)) anchor = topicHits[0]?.rid;
      orcidOnly=false; includePartial=false;
      searched = true;
      outside = true;
      limit = 5;
      draw();
      results.scrollIntoView({block:'start'});
    };
    if (searched) draw();
  }

  function card(hit,role,{common,topicDoc,overlap,reference,context}={},rank=0) {
    const r = S.R.get(hit.rid);
    const {doc,matched,snippet} = hit.evidence[0];
    const other = hit.evidence.slice(1).map(e=>`<li>${docLink(e.doc)}</li>`).join('');
    return `<article class="card lead">
      <div class="muted small">${esc(role)} · ${hit.nDocs} ${tr(hit.nDocs===1?'notice':'notices',hit.nDocs===1?'record':'records')}</div>
      <button class="person" data-rid="${esc(r.id)}">${esc(r.name)}</button>
      <div class="small muted">${r.orcid ? 'ORCID · '+esc(r.orcid) : S.graph.partial.has(r.id) ? tr('Signature incomplète','Partial name') : tr('Identité à vérifier','Check identity')}</div>
      <div class="chips">${structChips(r)}${srcBadges(doc)}</div>
      <strong>${docLink(doc)}</strong> · ${esc(doc.year || '')}
      ${snippet ? `<p class="small">${A.highlight(snippet,matched)}</p>` : ''}
      ${other ? `<details><summary>${tr('Autres références','Other references')}</summary><ul>${other}</ul></details>` : ''}
      ${topicDoc && topicDoc.id!==doc.id ? `<p>${tr('Sur le sujet','On the topic')} · ${docLink(topicDoc)}</p>` : ''}
      ${overlap?.length ? `<p>${tr('Mots-clés communs','Shared keywords')} · ${esc(overlap.slice(0,4).join(', '))}</p>` : ''}
      ${common ? `<p>${tr('Notice commune avec la fiche de départ','Shared record with starting profile')} · ${docLink(common)}</p>` : ''}
      ${context?.length ? `<p>${tr('Indices du contexte','Context matches')} · ${esc(context.slice(0,5).join(', '))}</p>` : ''}
      ${reference && reference.id!==doc.id ? `<details><summary>${tr('Référence rapprochée par MiniLM','Related paper identified by MiniLM')}</summary>${docLink(reference)}</details>` : ''}
      ${hit.rid!==anchor ? `<a class="bridge-link" href="#/map/${encodeURIComponent(anchor)}/${encodeURIComponent(hit.rid)}">${tr('Chercher un chemin de collaboration','Find a collaboration path')} →</a>` : ''}
      ${meeting.picker(doc,[r.id],role,reference)}
      ${rank ? feedback.field(hit,doc,rank) : ''}
    </article>`;
  }

  function draw() {
    const question = [draft.question,[draft.topic,draft.method].filter(Boolean).join(' × '),draft.context].filter(Boolean).join('\n');
    meeting.start(question, A.norm(draft.topic));
    if (!topicHits.length) {
      results.innerHTML = `<p class="note">${tr('Aucun travail lillois trouvé sur ce sujet. Essayez moins de mots ou une traduction.','No local evidence on this topic. Try fewer words or a translation.')}</p>`;
      return;
    }
    feedback.begin(JSON.stringify([draft,anchor,outside,orcidOnly,includePartial]));
    const selected = topicHits.find(h=>h.rid===anchor);
    const options = topicHits.map(hit => {
      const r = S.R.get(hit.rid);
      return `<option value="${esc(r.id)}" ${anchor===r.id?'selected':''}>${esc(r.name)} · ${hit.nDocs} · ${esc(r.orcid || r.id.slice(-6))}</option>`;
    });
    const leads = P.partners({works:S.idx.docs,topicHits,methodHits,anchor,outside,people:S.R,A,
      graph:S.graph,semantic:S.semantic,draft,orcidOnly,includePartial});
    const ideas = draft.method ? [] : P.suggestions(S.semantic, selected, draft.topic, A);
    const discovery = `<h2>${tr('Angles à explorer','Perspectives to explore')}</h2>
      <p>${tr('Sélectionnez un mot-clé pour chercher une équipe. Les références associées proviennent de travaux proches du sujet.',
        'Select a keyword to find a team. References come from work related to the topic.')}</p>
      ${ideas.map(({term,doc})=>`<div class="suggestion"><button class="chip" data-method="${esc(term)}">${esc(term)} →</button><div>${docLink(doc)}</div></div>`).join('') ||
      `<p class="note">${tr('Précisez une méthode dans le formulaire.','Add a method to the form.')}</p>`}`;
    const role = hit => hit.topicDoc ? tr('Sujet et méthode sur la même fiche','Topic and method on one profile') :
      tr('Transfert de méthode à discuter','Possible method transfer');
    results.innerHTML = `<h2>${esc(draft.question)}</h2>
      <p class="muted">${tr('Le classement croise le sujet, la méthode et les indices de contexte. Les travaux distincts apparaissent en premier. Vérifiez le rôle de chaque auteur et sa disponibilité. Des homonymes et doublons sont possibles.',
      'Ranking considers the topic, method and context. Distinct works come first. Verify authorship, roles and availability. Names may be ambiguous.')}</p>
      ${S.semantic ? `<p class="semantic-note">${tr('Le navigateur compare les publications à partir de leurs représentations MiniLM multilingues. Une proximité suggère une piste à discuter.', 'Your browser compares multilingual MiniLM representations of publications. Proximity suggests a lead to discuss.')}</p>` : ''}
      <p class="small muted">${tr('Vous pouvez réunir plusieurs méthodes dans la note de réunion. Changer de sujet efface la sélection.', 'Collect multiple perspectives in the meeting brief. Changing topic clears the selection.')}</p>
      <div class="project-grid leads"><div>
      <h2>${esc(draft.topic)}</h2>
      <label>${tr('Fiche de départ','Starting profile')} · ${topicHits.length} ${tr('choix','choices')}<select id="anchor">${options.join('')}</select></label>
      ${card(selected,tr('Sujet','Topic')+' · '+draft.topic)}
      ${terms.length ? `<h3>${tr('Mots-clés des références retenues','Keywords in the selected evidence')}</h3>
      <div class="chips">${terms.map(t=>`<button class="chip" data-method="${esc(t.term)}">${esc(t.term)} · ${t.count}</button>`).join('')}</div>
      <p class="small muted">${tr('Choisissez un mot-clé pour essayer un autre angle.','Choose a keyword to try another perspective.')}</p>` : ''}
      </div><div>
      ${!draft.method ? discovery : `<h2>${esc(draft.method)} · ${leads.length}</h2>
      <div class="lead-filters"><label class="outside"><input type="checkbox" id="outside" ${outside?'checked':''}> ${tr('Sans notice commune repérée','No shared record found')} · ${esc(S.graph.period)}</label>
      <label class="outside"><input type="checkbox" id="orcid-only" ${orcidOnly?'checked':''}> ${tr('ORCID renseigné','ORCID available')}</label>
      <label class="outside"><input type="checkbox" id="include-partial" ${includePartial?'checked':''} ${orcidOnly?'disabled':''}> ${tr('Inclure les initiales','Include partial names')}</label></div>
      ${leads.slice(0,limit).map((hit,i)=>card(hit.hit,role(hit)+' · '+draft.method,hit,i+1)).join('') ||
      `<p class="note">${tr('Aucune piste avec ces critères. Modifiez la méthode ou le filtre.','No leads for these criteria. Change method or filter.')}</p>`}
      ${leads.length>limit ? `<button id="next-leads" class="ghost">${tr('Afficher plus','Show more')}</button>` : ''}
      `}</div></div>`;
    results.querySelector('#anchor').onchange=e=>{anchor=e.target.value;limit=5;draw();};
    if (draft.method) {
      results.querySelector('#outside').onchange=e=>{outside=e.target.checked;limit=5;draw();};
      results.querySelector('#orcid-only').onchange=e=>{orcidOnly=e.target.checked;limit=5;draw();};
      results.querySelector('#include-partial').onchange=e=>{includePartial=e.target.checked;limit=5;draw();};
    }
    const more = results.querySelector('#next-leads');
    if (more) more.onclick=()=>{limit+=5;draw();};
    for (const button of results.querySelectorAll('[data-method]')) {
      button.onclick=()=>{
        draft.method = button.dataset.method;
        if (!edited) draft.question = P.question(draft,S.lang);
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
