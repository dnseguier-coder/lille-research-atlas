/* Navigation, recherche publique et consultation hors ligne. */
window.readAtlasPayload = async () => {
  const data = document.querySelector('#payload');
  const bytes = Uint8Array.from(atob(data.textContent.trim()), c => c.charCodeAt(0));
  data.remove();
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
};

window.createAtlasUI = ({A,S,$,$$,T,esc,resultCard,structChips,labChips,docLink,srcBadges,openDrawer}) => {
  const tr = (fr,en) => S.lang === 'fr' ? fr : en;
  const n = x => x.toLocaleString(tr('fr-FR','en-GB'));
  const sources = {hal:'HAL', pubmed:'PubMed', ctgov:'ClinicalTrials.gov',openalex:'OpenAlex'};
  const tidy = x => A.norm(x).replace(/[^a-z0-9]+/g,' ').trim();
  const counts = new Map(), fields = new Map();
  const add = (m,k) => m.set(k,(m.get(k)||0)+1);
  const names = new Map();
  let field = '', source = '', limit = 15, active = '', indexed = false;
  function labels() {
    const m=S.corpus.meta;
    if (!indexed) {
      for (const w of S.corpus.works) {
        for(const s of w.srcs) add(counts,s);
        for(const f of w.disciplines?.length ? w.disciplines : ['?']) add(fields,f);
      }
      for(const r of S.corpus.researchers) names.set(r.id,tidy(r.name));
      indexed=true;
    }
    const years = [...new Set(m.years || [])].join('–');
    $('#edition').textContent = [tr('Atlas scientifique','Research atlas'),years || tr('Démonstration','Demo')].join('  /  ');
    $('#subtitle').textContent = tr('Trouvez qui travaille sur votre sujet et consultez les publications associées.','Find people working on your topic and explore their publications.');
    $('#aboutlink').textContent=tr('Sources et confidentialité','Sources and privacy');
    $('#q').setAttribute('aria-label',T('ph_q'));
    $('#clear').textContent=tr('Tout effacer','Clear all');
    $('#v-profile h1').textContent=tr('Mon profil local','My local profile');
    $('#v-map .muted').textContent=tr('Sélectionnez un nom pour explorer ses publications et ses liens de coécriture.','Select a name to explore publications and co-authorships.');
  }
  const fieldLabel = f=>f==='?' ? tr('Discipline non renseignée','Discipline unspecified') : f;
  const ordered=m=>[...m].sort((a,b)=>b[1]-a[1]);
  const options=(m,first,label)=>`<option value="">${esc(first)}</option>`+ordered(m).map(([v,c])=>`<option value="${esc(v)}">${esc(label(v))} (${n(c)})</option>`).join('');
  function chrome(){
    const example=S.corpus.meta.seed ? [tr('Vessie neurogène','Neurogenic bladder'),tr('Stimulation tibiale','Tibial stimulation'),tr('Urodynamique','Urodynamics')] :
      [tr('Je cherche de l’aide pour le traitement IA d’IRM','I need help with MRI and AI'),tr('Intelligence artificielle','Artificial intelligence'),tr('Hydrogène','Hydrogen'),tr('Vessie neurogène','Neurogenic bladder')];
    $('#chips').innerHTML=example.map(x=>`<button data-q="${esc(x)}">${esc(x)}</button>`).join('');
    const codes=Object.keys(S.corpus.meta.structures).filter(c=>S.corpus.researchers.some(r=>r.structures.includes(c)));
    $('#sfilters').innerHTML=['',...codes].map(c=>`<button class="chip ${(S.filterStruct||'')===c?'on':''}" data-s="${esc(c)}">${esc(c?S.corpus.meta.structures[c]:T('all'))}</button>`).join('');
    $('#discipline').innerHTML=options(fields,tr('Toutes disciplines','All fields'),fieldLabel);
    $('#source').innerHTML=options(counts,tr('Toutes sources','All sources'),s=>sources[s]||s);
    $('#discipline').value=field; $('#source').value=source;
  }
  function home(){
    const m=S.corpus.meta, rows=ordered(fields).filter(([f])=>f!=='?').slice(0,6);
    const heading=tr('Explorer par discipline','Browse by field');
    $('#home').innerHTML=`<section class="summary"><div><strong>${n(m.n_works)}</strong> ${tr('travaux','works')}</div>
      <div><strong>${n(m.n_researchers)}</strong> ${tr('fiches de recherche','research profiles')}</div>
      <div><strong>${counts.size}</strong> ${tr('sources','sources')}</div>
      <a href="#/about">${tr('À propos des données','About the data')} →</a></section>
      <div class="explore"><section><div class="section-title"><h2>${rows.length?heading:tr('Explorer les sujets','Browse topics')}</h2>
      <button class="text-btn" data-browse="">${tr('Tout voir','Browse all')} →</button></div>
      ${rows.length ? rows.map(([f,c])=>`<button class="fieldrow" data-browse="${esc(f)}"><span>${esc(fieldLabel(f))}</span><span class="meter"><i style="width:${100*c/rows[0][1]}%"></i></span><b>${n(c)}</b><span>→</span></button>`).join('') :
      S.queries.queries.slice(0,5).map(x=>`<button class="fieldrow" data-q="${esc(x[S.lang])}">${esc(x[S.lang])}</button>`).join('')}
      </section><section class="sourcebox"><h2>${tr('Sources du corpus','Corpus sources')}</h2>
      ${ordered(counts).map(([s,c])=>`<button class="sourcerow" data-source="${esc(s)}"><i class="dot ${esc(s)}"></i>${esc(sources[s]||s)}<b>${n(c)}</b> →</button>`).join('')}
      <p class="muted small">${tr('Un travail peut figurer dans plusieurs sources. Les affiliations correspondent aux dates des travaux.','A work may appear in multiple sources. Affiliations are historical.')}</p>
      ${m.seed || !S.corpus.observatory ? '' : `<p><a href="#/trends">${tr('Cartographier les tendances','Map research trends')} · ${Object.keys(S.corpus.observatory.dates)[0]}–${Object.keys(S.corpus.observatory.dates).at(-1)} →</a></p>`}
      <a href="#/map">${tr('Explorer les collaborations','Explore collaborations')} →</a></section></div>`;
  }
  const accepts=w=>(!source||w.srcs.includes(source))&&(!field||(field==='?'?!w.disciplines?.length:w.disciplines?.includes(field)));
  const person=id=>!S.filterStruct||S.R.get(id)?.structures.includes(S.filterStruct);
  const meeting = window.createMeeting({S, A, esc, tr, docLink, accepts, person});
  function card(r,works){
    return `<article class="card res" data-rid="${esc(r.id)}"><div class="rhead"><div><button class="person" data-rid="${esc(r.id)}">${esc(r.name)}</button><div class="chips">${structChips(r)}${labChips(r)}</div></div><b class="small">${n(works.length)} ${tr('trav.','works')}</b></div>
      ${works.slice(0,2).map(w=>`<div class="ev"><div class="t">${srcBadges(w)}${docLink(w)}</div></div>`).join('')}${meeting.picker(works[0], [r.id])}</article>`;
  }
  function consortiumResults(plan) {
    if (!plan.topics.length || !plan.requested.length) {
      return '<p>' + tr('Précisez le sujet et les disciplines dans votre message, par exemple « un consortium sur le diabète associant recherche clinique et sociologie ».', 'Include the topic and disciplines in your message, for example “a consortium on diabetes involving clinical research and sociology”.') + '</p>';
    }
    const sections = window.AtlasConsortium.find(plan, S.idx, A, accepts, person);
    const topic = plan.topics.map(esc).join(' · ');
    const intro = tr('Les pistes proviennent des travaux cosignés dans le corpus. Les termes repérés indiquent pourquoi lire chaque source. Le rôle individuel des auteurs reste à vérifier.', 'These leads come from co-authored works in the corpus. Matched terms indicate why to read each source. Individual contributions need verification.');
    return '<h2>' + topic + '</h2><p>' + intro + '</p>' + sections.map(({role, hits}) => {
      const heading = '<h3>' + esc(tr(role.fr, role.en)) + ' · ' + n(hits.length) + ' ' + (hits.length === 1 ? tr('travail', 'work') : tr('travaux', 'works')) + '</h3>';
      if (!hits.length) return heading + '<p>' + tr('Aucun travail repéré pour cette contribution.', 'No matching work for this contribution.') + '</p>';
      return heading + hits.slice(0, 3).map(({w, authors, matched, cue}) => {
        const people = authors.map(id => S.R.get(id)).filter(Boolean);
        const buttons = people.map(r => '<button class="person" data-rid="' + esc(r.id) + '">' + esc(r.name) + '</button>');
        const otherNames = people.length > 3 ? '<details><summary>' + tr('Autres coauteurs lillois', 'Other Lille co-authors') + ' (' + n(people.length - 3) + ')</summary>' + buttons.slice(3).join(' · ') + '</details>' : '';
        return '<article class="card"><strong>' + docLink(w) + '</strong> ' + srcBadges(w) +
          '<p>' + tr('Thèmes retrouvés', 'Topics matched') + ' (' + matched.length + '/' + plan.topics.length + ') · ' + matched.map(esc).join(' · ') +
          '<br>' + tr('Indice dans la notice', 'Term in the record') + ' · ' + esc(cue) + '</p>' +
          tr('Auteurs lillois', 'Lille authors') + ' · ' + buttons.slice(0, 3).join(' · ') + otherNames + meeting.picker(w, authors, tr(role.fr, role.en)) + '</article>';
      }).join('');
    }).join('');
  }
  function go(q){
    field=source='';S.filterStruct=null;
    const hash='#/search/'+encodeURIComponent(q);
    if(location.hash===hash) restore(encodeURIComponent(q),true);
    else location.hash=hash;
  }
  function restore(value,encoded=false){
    const params=new URLSearchParams(encoded?'q='+value:value.startsWith('?')?value.slice(1):'');
    field=params.get('d')||'';source=params.get('s')||'';S.filterStruct=params.get('i')||null;
    active=params.get('all')||'';
    search(params.has('q')?params.get('q'):value,false);
  }
  function search(query,push=false,more=false){
    const q=(query||'').trim().slice(0,4000);
    if(!more)limit=15;
    if(q) active='';
    S.lastQuery=q;$('#q').value=q;
    if(push){
      const params=new URLSearchParams({q,d:field,s:source,i:S.filterStruct||'',all:active});
      const hash=(q||field||source||S.filterStruct||active)?'#/search/?'+params:'#/search';
      if(location.hash!==hash) history.pushState(null,'',hash);
    }
    const empty=!(q||field||source||S.filterStruct||active);
    $('#home').hidden=!empty;$('#filters').hidden=empty;
    $('#v-search').classList.toggle('searching',!empty);
    const out=$('#results');out.innerHTML='';chrome();
    meeting.start(q);
    if(empty){home();return;}
    const plan = window.AtlasConsortium.interpret(q, A);
    if (plan) { out.innerHTML = consortiumResults(plan); return; }
    const imaging = meeting.imaging(q);
    if (imaging !== null) { out.innerHTML = imaging; return; }
    const wm=S.wmap ||= new Map(S.corpus.works.map(w=>[w.id,w]));
    const words=tidy(q).split(' ').filter(Boolean);
    const people=[];
    for(const r of S.corpus.researchers){
      if(!person(r.id))continue;
      if(q && !(r.orcid && q.replace(/^https?:\/\/orcid\.org\//,'').toUpperCase()===r.orcid) &&
        !(words.length&&tidy(q).length>=3&&words.every(t=>names.get(r.id).split(' ').some(s=>s===t || (t.length>3&&s.startsWith(t))))))continue;
      const works=r.works.map(id=>wm.get(id)).filter(w=>w&&accepts(w));
      if(works.length) people.push({r,works});
    }
    people.sort((a,b)=>b.works.length-a.works.length);
    const subject=q.replace(/^(?:je (?:cherche|recherche|souhaite trouver) (?:quelqu['’]un|une? (?:partenaire|chercheu(?:r|se)|[ée]quipe))\s*(?:(?:qui (?:peut|pourrait) m['’]aider [àa]|pour (?:m['’]aider [àa] )?|travaillant sur|sp[ée]cialis[ée]e? (?:en|dans))\s*)?(?:faire (?:du|de la|des) )?|i(?:'m| am) looking for (?:someone|a partner) (?:to help (?:me )?(?:with )?|working on ))/i,'').trim() || q;
    const r=q?A.search(S.idx,subject,{filter:person,docFilter:accepts,limit}):null;
    if(r?.tooLong){out.textContent=tr('Limitez la recherche à 32 concepts.','Use up to 32 concepts.');return;}
    const declared=q&&!source&&!field ? A.search(S.declaredIdx,q,{filter:person,limit:10}).results : [];
    let html='';
    const title=(label,c)=>`<h2 class="count">${esc(label)} <small>${n(c)}</small></h2>`;
    if(people.length) html+=title(q?tr('Correspondances par nom','Name matches'):tr('Fiches de recherche','Research profiles'),people.length)+people.slice(0,limit).map(x=>card(x.r,x.works)).join('');
    if(r?.total) html+=title(tr('Chercheurs par sujet','Researchers by topic'),r.total)+r.results.map(resultCard).join('');
    if(!html) html=`<section class="nf"><h2>${esc(T('notfound_t'))}</h2><p>${esc(T('notfound_p'))}</p></section>`;
    if(Math.max(people.length,r?.total||0)>limit) html+=`<button id="more" class="ghost">${tr('Afficher plus','Show more')} ↓</button>`;
    if(declared.length)html+=title(T('declared_note'),declared.length)+declared.map(resultCard).join('');
    out.innerHTML=html;
    if($('#more'))$('#more').onclick=()=>{limit+=15;search(q,false,true);};
  }

  let prior = true;
  function map(id,destination){
    const rs=S.corpus.researchers;
    let r=S.R.get(id);
    if(!r)r=rs.find(x=>x.co.length>=6 && new Set([x.id,...x.co.map(([k])=>k)].map(k=>names.get(k))).size===x.co.length+1 && x.co.every(([k])=>names.get(k).split(' ')[0].length>1))||rs.find(x=>x.co.length)||rs[0];
    if(!r)return;
    const links = [...S.graph.neighbours(r.id,prior)]
      .filter(([key])=>!S.graph.partial.has(key))
      .sort((a,b)=>b[1].length-a[1].length);
    const co = links.slice(0,8).map(([key,docs])=>[key,docs.length]);
    S.networkUI.controls(r.id,prior,destination,(enabled,value)=>{
      prior=enabled;
      map(r.id,value);
    });
    $('#maptools').innerHTML=`<form id="mapform"><label for="mapname">${tr('Centrer sur','Focus on')}</label>
      <input id="mapname" list="suggest" autocomplete="off" value="${esc(r.name)}"><datalist id="suggest"></datalist>
      <button class="primary">${tr('Explorer','Explore')}</button><button type="button" class="ghost" data-rid="${esc(r.id)}">${tr('Voir la fiche','View profile')}</button></form>
      <div id="mapmessage" role="status"></div>`;
    const input=$('#mapname');
    input.onfocus=()=>input.select();
    const matches=()=>rs.filter(x=>names.get(x.id).includes(tidy(input.value))).slice(0,20);
    const option=x=>x.name+' · '+x.n+' · '+x.id.slice(-5);
    input.oninput=()=>{$('#suggest').innerHTML=matches().map(x=>`<option value="${esc(option(x))}"></option>`).join('');};
    $('#mapform').onsubmit=e=>{
      e.preventDefault();
      const list=matches(), exact=list.filter(x=>tidy(x.name)===tidy(input.value));
      const found=rs.find(x=>option(x)===input.value)||(exact.length===1?exact[0]:list.length===1?list[0]:null);
      if(found){location.hash='#/map/'+encodeURIComponent(found.id);map(found.id);}
      else $('#mapmessage').textContent=tr('Choisissez un nom dans les suggestions.','Choose a name from suggestions.');
    };
    const groups=co.map(([k,count],i)=>{
      const x=i%2===0?153:747, y=92+Math.floor(i/2)*126+(4-Math.ceil(co.length/2))*63;
      return {x,y,count,p:S.R.get(k)};
    });
    const label=(p,x,y,center=false,count=0)=>{
      const words=p.name.split(' '), line1=words.length>1?words.slice(0,-1).join(' '):p.name, line2=words.length>1?words.at(-1):'';
      const short=s=>s.length>26?s.slice(0,25)+'…':s;
      return `<g class="node ${center?'central':''}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${esc(p.name)}" ${center?'data-rid':'data-center'}="${esc(p.id)}"><title>${esc(p.name)}</title>
      <rect x="-123" y="-43" width="246" height="86" rx="12"/><text text-anchor="middle" y="-13">${esc(short(line1))}</text><text text-anchor="middle" y="7" font-weight="600">${esc(short(line2))}</text>
      <text class="caption" text-anchor="middle" y="29">${center?n(links.length)+' '+tr('liens','links'):n(count)+' '+tr(count===1?'notice commune':'notices communes',count===1?'shared record':'shared records')}</text></g>`;
    };
    $('#mapsvg').innerHTML=groups.map(({x,y,count})=>`<path d="M450 280 Q${x<450?315:585} ${y} ${x} ${y}" fill="none" stroke="#88adc3" stroke-width="${Math.min(7,1+Math.sqrt(count))}"/>`).join('')+
      groups.map(({x,y,count,p})=>label(p,x,y,false,count)).join('')+label(r,450,280,true);
    $('#maplegend').innerHTML=`<p>${co.length ? tr('Huit liens au maximum sur la carte. Cliquez sur un nom pour recentrer la carte.','Up to eight co-authors. Select a name to centre the map.') : tr('Aucun lien avec un nom complet repéré.','No local co-author found.')}</p>`+
      groups.map(({p,count})=>`<button class="ghost" data-center="${esc(p.id)}">${esc(p.name)} · ${count}</button>`).join('');
    if (links.length) {
      const details = document.createElement('details');
      details.className='map-list';
      details.innerHTML=`<summary>${tr('Tous les liens et leurs sources','All links and sources')} · ${links.length}</summary>`;
      details.ontoggle=()=>{
        if (!details.open || details.querySelector('ul')) return;
        const rows=links.map(([key,docs])=>`<li><button class="text-btn" data-rid="${esc(key)}">${esc(S.R.get(key).name)}</button>
          · ${docs.length} <details><summary>${tr('Références','References')}</summary>
          ${docs.map(doc=>`<p>${esc(doc.year)} · ${docLink(doc)}</p>`).join('')}</details></li>`);
        details.insertAdjacentHTML('beforeend',`<ul>${rows.join('')}</ul>`);
      };
      $('#maplegend').append(details);
    }
    $('#v-map .muted').textContent=tr('Liens entre fiches du répertoire. Les archives peuvent contenir des doublons HAL et PubMed et des homonymes. Les signatures incomplètes sont écartées des voisins.',
      'Links between directory profiles. Archives may include duplicate records and namesakes. Partial names are excluded from neighbours.');
  }
  function topics(){
    if(S.corpus.meta.years && S.corpus.meta.years[1]-S.corpus.meta.years[0]>=5)return false;
    $('#v-trends > h1').textContent=tr('Mots-clés du corpus de partenaires','Partner directory keywords');
    $('#v-trends > .muted').textContent=tr('Nombre de travaux portant chaque mot-clé. La période disponible ne permet pas de mesurer une évolution sur six ans.','Works tagged with each keyword. Six years are needed to measure change.');
    const m=new Map();
    for(const w of S.corpus.works)for(const k of new Set(w.kw))if(k.length>2&&A.tokens(k).length)add(m,k);
    $('#trends').innerHTML=ordered(m).slice(0,40).map(([k,c])=>`<button class="fieldrow topic" data-q="${esc(k)}"><span>${esc(k)}</span><b>${n(c)}</b> →</button>`).join('');
    return true;
  }
  function about(){
    const m=S.corpus.meta;
    $('#about').innerHTML=`<h1>${tr('Sources et confidentialité','Sources and privacy')}</h1>
    <p>${tr('Période couverte','Period')} · ${esc([...new Set(m.years||[])].join('–')||T('seed'))} · ${esc(m.built?.slice(0,10))}</p>
    <p>${ordered(counts).map(([s,c])=>esc(sources[s]||s)+' · '+n(c)).join('　')}</p>
    <h2>${tr('Comment lire les résultats','Reading the results')}</h2>
    <p>${tr('Les fiches réunissent les travaux associés à une affiliation locale. Les personnes sans ORCID sont rapprochées par nom complet. Des doublons et des homonymes restent possibles. Le score compare les correspondances textuelles au premier résultat. Il ne mesure pas la compétence.','Profiles group works with a local affiliation. Matching by name may split or confuse people. A score measures text matches relative to the first result, not expertise.')}</p>
    <p>${tr('La discipline vient de la source. Une structure reflète une affiliation observée lors des travaux. Les essais sont datés par leur début. Les responsables globaux ne sont pas forcément des investigateurs du site lillois.','Fields come from source records. Affiliations are historical. Trials use start dates and global officials may not be site investigators.')}</p>
    <p>${tr('Recherche lexicale en français et anglais. Jusqu’à trois concepts, chacun doit apparaître dans un même travail. Au-delà, au moins deux tiers sont requis. Les négations et les rôles professionnels sont mal interprétés. Vérifiez le lien d’origine avant tout contact.','French and English keyword search. One work must match all of up to three concepts, or at least two thirds for longer queries. Negations and professional roles are unreliable. Check the original source.')}</p>
    ${S.semantic ? `<h2>${tr('Suggestions de l’atelier','Workshop suggestions')}</h2>
    <p>${tr('MiniLM multilingue a encodé les titres, des mots-clés et le début des résumés disponibles. L’atelier compare localement ces représentations entre publications. La question et le contexte apportent des indices lexicaux. Les suggestions de transfert de méthode demandent une validation scientifique.',
      'Multilingual MiniLM encoded titles, keywords and available abstract excerpts. The workshop compares publication vectors locally. Question and context contribute keyword matches. Method transfers require scientific review.')}</p>` : ''}
    ${S.corpus.prior ? `<h2>${tr('Réseau des signatures','Co-authorship network')} · ${esc(S.graph.period)}</h2>
    <p>${n(S.corpus.prior.rows.length)} ${tr('notices antérieures reliées par ORCID ou par nom complet unique dans le répertoire. Les archives peuvent contenir des doublons HAL et PubMed. Les signatures sans fiche dans le répertoire restent hors de la carte. La carte exclut les essais. L’absence de lien observé ne suffit pas à établir une collaboration nouvelle.',
      'earlier records linked by matching ORCID or unique full name in this directory. HAL and PubMed may overlap. The map excludes authors absent from this directory and clinical trials. An unobserved link does not establish a new collaboration.')}</p>` : ''}
    <h2>${tr('Données locales','Local data')}</h2>
    <p>${tr('Version de travail privée. Les recherches sont traitées dans ce navigateur et peuvent rester dans son historique. Les profils, besoins et évaluations sont stockés sur cet appareil. Ne saisissez aucune information confidentielle ni donnée de patient. Un export contient vos textes. Les liens externes ouvrent les sites d’origine.','Private working copy. Searches run locally and may remain in history. Profiles and ratings are saved on this device. Do not enter patient data or confidential information. Exports include your text. External links open source websites.')}</p>
    <button class="ghost" id="erase">${tr('Effacer mes données locales','Erase my local data')}</button>`;
    $('#erase').onclick=()=>{
      if(!confirm(tr('Supprimer de ce navigateur les profils, besoins et évaluations de l’Atlas ?','Delete Atlas profiles, needs and ratings from this browser?')))return;
      try{for(const key of ['profiles','ratings','rater','session'])localStorage.removeItem('atlas.'+key); sessionStorage.removeItem('atlas-meeting'); location.reload();}
      catch{alert(tr('Le navigateur refuse cette opération.','Storage is unavailable.'));}
    };
  }
  function bind(){
    const handleMeeting = e => meeting.click(e, () => search(S.lastQuery));
    $('#results').addEventListener('click', handleMeeting);
    $('#brief').addEventListener('click', handleMeeting);
    $('#discipline').onchange=e=>{field=e.target.value;search(S.lastQuery,true);};
    $('#source').onchange=e=>{source=e.target.value;search(S.lastQuery,true);};
    $('#clear').onclick=()=>{field=source=active='';S.filterStruct=null;search('',true);$('#q').focus();};
    $('#q').onsearch=()=>{if(!$('#q').value){active='';search('',true);}};
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-browse],[data-source],[data-center]');
      if(!b)return;
      if(b.dataset.center){location.hash='#/map/'+encodeURIComponent(b.dataset.center);return;}
      active='1';field=b.dataset.browse||'';source=b.dataset.source||'';search('',true);window.scrollTo(0,0);
    });
    $('#mapsvg').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}};
  }
  return {labels,chrome,search,go,restore,map,topics,about,bind,picker:meeting.picker};
};
