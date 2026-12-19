/* Évaluation des pistes en mémoire. Le texte du projet ne figure pas dans l'export. */
window.createFeedback = ({S, tr, esc, results}) => {
  const box = document.getElementById('project-ratings');
  const ratings = new Map();
  let trial = 0, current;

  function begin(signature) {
    if (signature!==current) {
      current=signature;
      trial++;
    }
  }

  function field(hit,doc,rank) {
    const key = trial+'-'+rank;
    const options = [['',tr('Donner un avis…','Rate this lead…')],
      ['contact',tr('Je prendrais contact','I would reach out')],
      ['known',tr('Contact déjà connu','Already known')],
      ['unrelated',tr('Hors sujet','Irrelevant')],
      ['uncertain',tr('Identité à vérifier','Uncertain identity')],
      ['weak',tr('Justification insuffisante','Insufficient evidence')]];
    return `<label class="rating">${tr('Utilité de cette piste','Usefulness of this lead')}
      <select data-feedback="${key}" data-rank="${rank}" data-profile="${esc(hit.rid)}" data-doc="${esc(doc.id)}">
        ${options.map(([value,label])=>`<option value="${value}" ${ratings.get(key)?.rating===value?'selected':''}>${label}</option>`).join('')}
      </select></label>`;
  }

  function clear() {
    ratings.clear();
    for (const select of results.querySelectorAll('[data-feedback]')) select.value='';
    show();
  }

  function show() {
    box.hidden=!ratings.size;
    if (!ratings.size) { box.replaceChildren(); return; }
    const contact=[...ratings.values()].filter(r=>r.rating==='contact').length;
    box.innerHTML=`<div><strong>${tr('Pistes jugées utiles pour un contact','Leads worth contacting')} · ${contact} / ${ratings.size}</strong>
      <p class="small muted">${tr('Avis de cet onglet. L’export contient les rangs, avis et identifiants de fiches et notices. Il exclut le texte du projet. Conservez-le en privé.',
      'Ratings in this tab. The export contains ranks, ratings and profile and paper IDs. Project text is excluded. Keep it private.')}</p></div>
      <button type="button" class="ghost" id="download-ratings">${tr('Exporter les avis','Export ratings')} ↓</button>
      <button type="button" class="text-btn" id="clear-ratings">${tr('Effacer les avis','Clear ratings')}</button>`;
    box.querySelector('#clear-ratings').onclick=clear;
    box.querySelector('#download-ratings').onclick=()=>{
      const exportData={edition:S.corpus.meta.built,model:S.corpus.semantic?.model,ratings:[...ratings.values()]};
      const url=URL.createObjectURL(new Blob([JSON.stringify(exportData,null,2)],{type:'application/json'}));
      const link=document.createElement('a'); link.href=url; link.download='Atlas-avis.json'; link.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    };
  }

  results.addEventListener('change',e=>{
    const select=e.target.closest('[data-feedback]');
    if (!select) return;
    const {feedback,rank,profile,doc}=select.dataset;
    if (select.value) ratings.set(feedback,{trial,rank:Number(rank),profile,doc,rating:select.value});
    else ratings.delete(feedback);
    show();
  });
  return {begin,field,show,clear(){current=undefined; clear();}};
};
