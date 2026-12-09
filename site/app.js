/* Interface Lille Research Atlas (alpha) — JS vanille, aucune dépendance, aucun appel externe.
   Données : data/corpus.json (public, produit par ingest/). Couche « déclarée » : localStorage. */
(function () {
  'use strict';
  const A = window.Atlas;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ------------------------------------------------------------------ i18n
  const I18N = {
    fr: {
      nav_search: 'Recherche', nav_map: 'Carte', nav_trends: 'Tendances', nav_needs: 'Besoins', nav_profile: 'Mon profil', nav_eval: 'Évaluation',
      h_search: 'Qui, à Lille, travaille sur…', ph_q: 'ex. neuromodulation sacrée, vessie hyperactive', go: 'Chercher',
      h_map: 'Carte des collaborations', p_map: 'Co-publications entre chercheurs lillois du corpus. Taille : nombre de travaux. Couleur : structure.',
      h_trends: 'Tendances et signaux faibles', p_trends: 'Thèmes dont la fréquence récente (3 dernières années) dépasse nettement celle des 3 années précédentes. Un fort rapport avec un faible volume est un signal faible, pas une conclusion : il demande un corpus complet pour être lu.',
      h_needs: 'Besoins de partenaires', p_needs: 'Annonces déposées par les profils non vérifiés (« je cherche… »). Alpha : stockées dans ce navigateur ; échange possible par export/import de profil.',
      h_profile: 'Mon profil', h_eval: 'Évaluation de l\'alpha', p_eval: 'Dix requêtes de test. Pour chacune, jugez si les personnes remontées sont pertinentes. La dernière requête est un témoin hors périmètre : le bon résultat est « non trouvé ».',
      foot: 'Toutes disciplines · affiliations historiques · profils déclarés non vérifiés.',
      seed: 'Jeu de démonstration : 15 articles PubMed de neuro-urologie à Lille. Le corpus complet arrive avec le premier moissonnage (GitHub Actions).',
      corpus: (m) => `Corpus : ${m.n_works} travaux · ${m.n_researchers} chercheurs`,
      built: 'construit le', results: (n, g) => `${n} chercheur${n > 1 ? 's' : ''} · concepts : ${g}`,
      relevance: 'du meilleur score', works_n: (n) => `${n} travail${n > 1 ? 'x' : ''} lié${n > 1 ? 's' : ''}`,
      notfound_t: 'Non trouvé dans le corpus', notfound_p: 'Aucun chercheur lillois du corpus ne couvre cette requête. Le moteur ne répond jamais hors des sources circonscrites. Reformulez, ou déposez un besoin pour que les chercheurs concernés se signalent.',
      post_need: 'Déposer un besoin', declared: 'déclaré', declared_note: 'Déclaration locale, identité et contenu non vérifiés',
      expertise_decl: 'Expertise déclarée', all: 'Toutes structures', works: 'Travaux', coauthors: 'Co-auteurs', topics: 'Thèmes', open_orcid: 'Profil ORCID',
      years: 'Années', structures: 'Structures', labs: 'Unités', depts: 'Services',
      login_t: 'Connexion par ORCID', login_p: 'Alpha : connexion simulée (format et clé de contrôle de l\'iD vérifiés, pas d\'authentification OAuth). La vraie connexion ORCID est l\'étape suivante.',
      orcid_ph: '0000-0000-0000-0000', name_ph: 'Votre nom (si absent du corpus)', login: 'Se connecter', logout: 'Se déconnecter', bad_orcid: 'iD ORCID invalide (format ou clé de contrôle).',
      linked: (n) => `Profil relié à ${n} travaux issus des sources publiques.`, unlinked: 'Aucun travail public relié à cet iD dans le corpus : profil déclaré uniquement.',
      f_kw: 'Mots-clés d\'expertise (séparés par des virgules)', f_methods: 'Méthodes et techniques', f_platforms: 'Plateformes et équipements',
      f_visible: 'Visible dans la recherche', save: 'Enregistrer', saved: 'Enregistré.',
      f_need: 'Je cherche… (besoin de partenaire)', f_need_btn: 'Publier le besoin', f_project: 'Projet en cours ou pré-publication', f_ptitle: 'Titre', f_ptext: 'Résumé', add: 'Ajouter',
      f_doc: 'Document (texte collé ou fichier .txt/.md)', f_dtitle: 'Titre du document', f_dfile: 'Fichier texte', doc_note: 'Alpha : texte seulement. L\'ingestion de PDF/posters arrive avec le backend.',
      export: 'Exporter mon profil', import: 'Importer un profil', imported: 'Profil importé.', bad_import: 'Fichier invalide.',
      local_note: 'Données déclarées stockées dans ce navigateur uniquement. Pour les partager pendant l\'alpha : exportez, envoyez le fichier, importez-le chez le collègue.',
      remove: 'Supprimer', find: 'Trouver des profils', no_needs: 'Aucun besoin publié pour l\'instant.', need_by: 'par',
      te_term: 'Thème', te_recent: 'Récent', te_prev: 'Avant', te_ratio: 'Rapport', te_res: 'Chercheurs', te_trials: 'Essais', te_series: 'Tendance',
      no_trends: 'Pas assez de données pour dégager des tendances.',
      rater: 'Évaluateur', up: 'pertinent', down: 'hors sujet', export_eval: 'Exporter les évaluations', control: 'Témoin', pass: 'OK : « non trouvé »', fail: 'ÉCHEC : le moteur répond hors périmètre',
      none_found: 'Non trouvé', rated: 'jugés', prec: 'pertinents',
    },
    en: {
      nav_search: 'Search', nav_map: 'Map', nav_trends: 'Trends', nav_needs: 'Needs', nav_profile: 'My profile', nav_eval: 'Evaluation',
      h_search: 'Who in Lille works on…', ph_q: 'e.g. sacral neuromodulation, overactive bladder', go: 'Search',
      h_map: 'Collaboration map', p_map: 'Co-publications between Lille researchers in the corpus. Size: number of works. Colour: structure.',
      h_trends: 'Trends and weak signals', p_trends: 'Topics whose recent frequency (last 3 years) clearly exceeds the previous 3 years. A high ratio at low volume is a weak signal, not a conclusion: it needs the full corpus to be read.',
      h_needs: 'Partner needs', p_needs: 'Posts by unverified profiles ("I am looking for…"). Alpha: stored in this browser; share via profile export/import.',
      h_profile: 'My profile', h_eval: 'Alpha evaluation', p_eval: 'Ten test queries. For each, judge whether the people returned are relevant. The last query is an out-of-scope control: the right result is "not found".',
      foot: 'All fields · historical affiliations · unverified self-reports.',
      seed: 'Demo set: 15 PubMed neuro-urology articles from Lille. The full corpus arrives with the first harvest (GitHub Actions).',
      corpus: (m) => `Corpus: ${m.n_works} works · ${m.n_researchers} researchers`,
      built: 'built', results: (n, g) => `${n} researcher${n > 1 ? 's' : ''} · concepts: ${g}`,
      relevance: 'of highest score', works_n: (n) => `${n} related work${n > 1 ? 's' : ''}`,
      notfound_t: 'Not found in the corpus', notfound_p: 'No Lille researcher in the corpus covers this query. The engine never answers outside the bounded sources. Rephrase, or post a need so that relevant researchers can come forward.',
      post_need: 'Post a need', declared: 'declared', declared_note: 'Local entry, identity and content unverified',
      expertise_decl: 'Declared expertise', all: 'All structures', works: 'Works', coauthors: 'Co-authors', topics: 'Topics', open_orcid: 'ORCID profile',
      years: 'Years', structures: 'Structures', labs: 'Units', depts: 'Departments',
      login_t: 'Sign in with ORCID', login_p: 'Alpha: simulated sign-in (iD format and checksum verified, no OAuth authentication). Real ORCID sign-in is the next step.',
      orcid_ph: '0000-0000-0000-0000', name_ph: 'Your name (if absent from the corpus)', login: 'Sign in', logout: 'Sign out', bad_orcid: 'Invalid ORCID iD (format or checksum).',
      linked: (n) => `Profile linked to ${n} works from public sources.`, unlinked: 'No public work linked to this iD in the corpus: declared profile only.',
      f_kw: 'Expertise keywords (comma-separated)', f_methods: 'Methods and techniques', f_platforms: 'Platforms and equipment',
      f_visible: 'Visible in search', save: 'Save', saved: 'Saved.',
      f_need: 'I am looking for… (partner need)', f_need_btn: 'Post the need', f_project: 'Ongoing project or preprint', f_ptitle: 'Title', f_ptext: 'Summary', add: 'Add',
      f_doc: 'Document (pasted text or .txt/.md file)', f_dtitle: 'Document title', f_dfile: 'Text file', doc_note: 'Alpha: text only. PDF/poster ingestion arrives with the backend.',
      export: 'Export my profile', import: 'Import a profile', imported: 'Profile imported.', bad_import: 'Invalid file.',
      local_note: 'Declared data is stored in this browser only. To share it during the alpha: export, send the file, import it on the colleague\'s side.',
      remove: 'Delete', find: 'Find profiles', no_needs: 'No need posted yet.', need_by: 'by',
      te_term: 'Topic', te_recent: 'Recent', te_prev: 'Before', te_ratio: 'Ratio', te_res: 'Researchers', te_trials: 'Trials', te_series: 'Trend',
      no_trends: 'Not enough data to show trends.',
      rater: 'Rater', up: 'relevant', down: 'off-topic', export_eval: 'Export ratings', control: 'Control', pass: 'OK: "not found"', fail: 'FAIL: engine answers out of scope',
      none_found: 'Not found', rated: 'rated', prec: 'relevant',
    },
  };

  // ------------------------------------------------------------------ état
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('atlas.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('atlas.' + k, JSON.stringify(v)); return true; } catch (e) { alert(S.lang === 'fr' ? 'Enregistrement local impossible.' : 'Local save failed.'); return false; } },
  };
  const S = {
    lang: LS.get('lang', (navigator.language || 'fr').startsWith('en') ? 'en' : 'fr'),
    profiles: LS.get('profiles', {}), session: LS.get('session', null), ratings: LS.get('ratings', {}), rater: LS.get('rater', ''),
    corpus: null, queries: null, idx: null, R: new Map(), filterStruct: null, lastQuery: '',
  };
  const T = (k, ...a) => { const v = (I18N[S.lang] || I18N.fr)[k]; return typeof v === 'function' ? v(...a) : v; };
  const PREC = ['pasteur', 'ol', 'inserm', 'chu', 'ulille', 'other'];
  const COL = { pasteur: '#8e44ad', ol: '#c8962b', inserm: '#1f5f6b', chu: '#b4432b', ulille: '#2f7d4f', other: '#7a8190', declared: '#222' };

  // ------------------------------------------------------------------ données
  const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
  const list = (a, n) => (Array.isArray(a) ? a : String(a || '').split(',')).map((x) => clip(x, 80).trim()).filter(Boolean).slice(0, n || 30);
  const ridOf = (orcid) => { const r = S.corpus.researchers.find((x) => x.orcid === orcid); return r ? r.id : 'd' + orcid; };

  function rebuild() {
    S.R = new Map(S.corpus.researchers.map((r) => [r.id, r]));
    if (!S.idx) S.idx = A.buildIndex(S.corpus.works);
    const docs = [];
    Object.values(S.profiles).forEach((p) => {
      const rid = ridOf(p.orcid);
      if (!S.R.has(rid)) S.R.set(rid, { id: rid, name: p.name || p.orcid, orcid: p.orcid, structures: [], labs: [], depts: [], n: 0, years: null, works: [], topics: [], co: [], declared: true });
      if (p.visible === false) return;
      const kw = [...list(p.kw), ...list(p.methods), ...list(p.platforms)];
      const base = { declared: true, srcs: ['declared'], authors: [rid], year: null, venue: '', url: '' };
      if (kw.length) docs.push({ ...base, id: `decl:${p.orcid}:kw`, title: '', kw, abstract: '', kind: 'expertise' });
      (p.projects || []).forEach((x, i) => docs.push({ ...base, id: `decl:${p.orcid}:p${i}`, title: clip(x.title, 200), kw: [], abstract: clip(x.text, 4000), kind: 'project' }));
      (p.docs || []).forEach((x, i) => docs.push({ ...base, id: `decl:${p.orcid}:d${i}`, title: clip(x.title, 200), kw: [], abstract: clip(x.text, 20000), kind: 'doc' }));
    });
    S.declaredIdx = A.buildIndex([], docs);
  }

  // ------------------------------------------------------------------ rendu commun
  const structChips = (r) => (r.structures || []).map((c) => `<span class="chip struct">${esc(S.corpus.meta.structures[c] || c)}</span>`).join('');
  const labChips = (r) => [...(r.labs || []), ...(r.depts || [])].map((l) => `<span class="chip lab">${esc(l)}</span>`).join('');
  const docLink = (d) => {
    const u = d.url || (d.doi ? 'https://doi.org/' + d.doi : '');
    try {
      const url = new URL(u);
      if (!/(^|\.)(doi\.org|ncbi\.nlm\.nih\.gov|openalex\.org|clinicaltrials\.gov|hal\.science|archives-ouvertes\.fr)$/i.test(url.hostname)) return esc(d.title);
      if (url.protocol !== 'https:' || url.username || url.password) return esc(d.title);
      return `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(d.title)}</a>`;
    } catch { return esc(d.title); }
  };
  function srcBadges(d) {
    const labels = (d.srcs || []).map(s => s === 'declared' ? T('declared') : s);
    if (d.type === 'trial') labels.push(S.lang === 'fr' ? 'Responsable de l’essai, rôle local non établi' : 'Study official, local role unconfirmed');
    if (!d.declared) labels.push(...(d.disciplines?.length ? d.disciplines :
      [S.lang === 'fr' ? 'Discipline non renseignée' : 'Discipline unspecified']));
    return labels.map(s => `<span class="badge">${esc(s)}</span>`).join('');
  }

  function evHtml(e) {
    const d = e.doc;
    if (d.declared) {
      const label = d.kind === 'expertise' ? T('expertise_decl') : esc(d.title);
      const body = d.kind === 'expertise' ? esc(d.kw.join(' · ')) : A.highlight((e.snippet || d.abstract.slice(0, 260)), e.matched);
      return `<div class="ev decl"><div class="t">${srcBadges(d)}${label}</div><div class="s">${body}</div><div class="m">${esc(T('declared_note'))}</div></div>`;
    }
    const sn = e.snippet ? `<div class="s">${A.highlight(e.snippet, e.matched)}</div>` : '';
    return `<div class="ev"><div class="t">${srcBadges(d)}${docLink({ ...d, title: d.title })}</div>${sn}<div class="m">${esc([d.year, d.venue].filter(Boolean).join(' · '))}</div></div>`;
  }

  function resultCard(res) {
    const r = S.R.get(res.rid);
    if (!r) return '';
    return `<article class="card res" data-rid="${esc(r.id)}">
      <div class="rhead"><div><div class="rname">${esc(r.name)}${r.declared || (S.profiles[r.orcid] && !r.n) ? ` <span class="chip decl">${esc(T('declared'))}</span>` : ''}</div>
      <div class="chips" style="margin:6px 0 0">${structChips(r)}${labChips(r)}</div></div>
      <div class="rel">${res.rel}% ${esc(T('relevance'))}<div class="bar"><i style="width:${res.rel}%"></i></div><div>${esc(T('works_n', res.nDocs))}</div></div></div>
      ${res.evidence.map(evHtml).join('')}</article>`;
  }

  // ------------------------------------------------------------------ recherche
  function runSearch(q, push) {
    q = (q || '').trim();
    S.lastQuery = q;
    $('#q').value = q;
    if (push) history.pushState(null, '', '#/search/' + encodeURIComponent(q));
    const out = $('#results');
    if (!q) { out.innerHTML = ''; return; }
    const filter = S.filterStruct ? (rid) => { const r = S.R.get(rid); return r && r.structures.includes(S.filterStruct); } : null;
    const r = A.search(S.idx, q, { filter, limit: 20 });
    if (r.tooLong) { out.textContent = S.lang === 'fr' ? 'Requête trop longue (32 concepts maximum).' : 'Query too long (32 concepts maximum).'; return; }
    if (r.empty) { out.innerHTML = ''; return; }
    const declared = A.search(S.declaredIdx, q, { filter, limit: 20 }).results;
    const extra = declared.length ? `<h3>${esc(T('declared_note'))}</h3>` + declared.map(resultCard).join('') : '';
    if (r.notFound) {
      out.innerHTML = `<div class="nf"><h3>${esc(T('notfound_t'))}</h3><p class="muted">${esc(T('notfound_p'))}</p>
        <button class="ghost" id="postneed">${esc(T('post_need'))}</button></div>` + extra;
      $('#postneed').onclick = () => { location.hash = '#/needs'; };
      return;
    }
    const shown = r.results.slice(0, 20);
    out.innerHTML = `<div class="meta">${esc(T('results', r.total, r.groups.map((g) => g[g.length > 1 ? 1 : 0]).join(' + ')))}</div>` + shown.map(resultCard).join('') + extra;
  }

  function renderSearchChrome() {
    const ex = (S.queries ? S.queries.queries.filter((x) => !x.control).slice(0, 5) : []).map((x) => x[S.lang]);
    $('#chips').innerHTML = ex.map((e) => `<button class="chip" data-q="${esc(e)}">${esc(e)}</button>`).join('');
    const codes = Object.keys(S.corpus.meta.structures).filter((c) => S.corpus.researchers.some((r) => r.structures.includes(c)));
    $('#sfilters').innerHTML = `<button class="chip ${S.filterStruct ? '' : 'on'}" data-s="">${esc(T('all'))}</button>` +
      codes.map((c) => `<button class="chip ${S.filterStruct === c ? 'on' : ''}" data-s="${c}">${esc(S.corpus.meta.structures[c])}</button>`).join('');
  }

  // ------------------------------------------------------------------ tiroir chercheur
  function openDrawer(rid) {
    const r = S.R.get(rid);
    if (!r) return;
    const wmap = S.wmap ||= new Map(S.corpus.works.map((w) => [w.id, w]));
    const works = (r.works || []).slice(0, 40).map((id) => wmap.get(id)).filter(Boolean);
    const co = (r.co || []).map(([id, n]) => { const c = S.R.get(id); return c ? `<li><a href="#" data-rid="${esc(id)}">${esc(c.name)}</a> <span class="muted small">· ${n}</span></li>` : ''; }).join('');
    const p = S.profiles[r.orcid];
    const decl = p && p.visible !== false ? `<h2>${esc(T('expertise_decl'))}</h2><p class="small muted">${esc(T('declared_note'))}</p>
      <div class="chips">${[...list(p.kw), ...list(p.methods), ...list(p.platforms)].map((k) => `<span class="chip decl">${esc(k)}</span>`).join('')}</div>
      ${(p.projects || []).map((x) => `<p><strong>${esc(x.title)}</strong><br><span class="small">${esc(clip(x.text, 400))}</span></p>`).join('')}` : '';
    $('#dbody').innerHTML = `<h2>${esc(r.name)}</h2>
      <div class="chips" style="margin-top:0">${structChips(r)}${labChips(r)}</div>
      <p class="small muted">${r.years ? esc(T('years')) + ' ' + esc(r.years[0]) + '–' + esc(r.years[1]) + ' · ' : ''}${esc(T('works_n', r.n || 0))}
      ${r.orcid ? ` · <a href="https://orcid.org/${esc(r.orcid)}" target="_blank" rel="noopener">${esc(T('open_orcid'))}</a>` : ''}</p>
      ${decl}
      ${(r.topics || []).length ? `<h2>${esc(T('topics'))}</h2><div class="chips">${r.topics.map(([t, n]) => `<button class="chip" data-q="${esc(t)}">${esc(t)} · ${n}</button>`).join('')}</div>` : ''}
      ${works.length ? `<h2>${esc(T('works'))}</h2><ul>${works.map((w) => `<li>${srcBadges(w)}${docLink(w)}<br><span class="muted small">${esc([w.year, w.venue].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>` : ''}
      ${co ? `<h2>${esc(T('coauthors'))}</h2><ul>${co}</ul>` : ''}`;
    $('#drawer').hidden = false; $('#scrim').hidden = false;
  }
  const closeDrawer = () => { $('#drawer').hidden = true; $('#scrim').hidden = true; };

  // ------------------------------------------------------------------ carte
  function renderMap() {
    const rs = S.corpus.researchers.slice(0, 80);
    const ids = new Set(rs.map((r) => r.id));
    const nodes = rs.map((r) => ({ id: r.id, r, n: r.n }));
    const links = [], seen = new Set();
    rs.forEach((r) => (r.co || []).forEach(([b, w]) => {
      const k = [r.id, b].sort().join('|');
      if (ids.has(b) && !seen.has(k)) { seen.add(k); links.push({ a: r.id, b, w }); }
    }));
    A.layout(nodes, links, 900, 560, 320);
    const pos = new Map(nodes.map((n) => [n.id, n]));
    const prim = (r) => PREC.find((c) => r.structures.includes(c)) || 'other';
    const svg = links.map((l) => { const a = pos.get(l.a), b = pos.get(l.b); return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#cfc8b8" stroke-width="${Math.min(4, 0.6 + l.w * 0.5)}"/>`; }).join('') +
      nodes.map((n, i) => `<g class="node" data-rid="${esc(n.id)}" style="cursor:pointer"><circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${(5 + Math.sqrt(n.n) * 2.6).toFixed(1)}" fill="${COL[prim(n.r)]}" fill-opacity=".85" stroke="#fff" stroke-width="1.5"><title>${esc(n.r.name)} · ${n.n}</title></circle>${i < 30 ? `<text x="${n.x.toFixed(1)}" y="${(n.y + 5 + Math.sqrt(n.n) * 2.6 + 9).toFixed(1)}" font-size="11" text-anchor="middle" fill="#39414f">${esc(n.r.name)}</text>` : ''}</g>`).join('');
    $('#mapsvg').innerHTML = svg;
    const used = [...new Set(rs.map(prim))];
    $('#maplegend').innerHTML = used.map((c) => `<span><i style="background:${COL[c]}"></i>${esc(S.corpus.meta.structures[c])}</span>`).join('');
  }

  // ------------------------------------------------------------------ tendances
  const spark = (s) => { const m = Math.max(1, ...s); const pts = s.map((v, i) => `${(i * 16).toFixed(0)},${(18 - (v / m) * 16).toFixed(1)}`).join(' '); return `<svg width="82" height="20" viewBox="0 0 82 20"><polyline points="${pts}" fill="none" stroke="#477DA8" stroke-width="2"/></svg>`; };
  function renderTrends() {
    const seed = S.corpus.meta.seed;
    const t = A.trends(S.corpus, { minRecent: seed ? 2 : 5, minResearchers: seed ? 2 : 3 });
    const rows = t.emerging.slice(0, 30);
    $('#trends').innerHTML = rows.length ? `<table><thead><tr><th>${T('te_term')}</th><th>${T('te_series')} ${t.year - 5}–${t.year}</th><th class="num">${T('te_recent')}</th><th class="num">${T('te_prev')}</th><th class="num">${T('te_ratio')}</th><th class="num">${T('te_res')}</th><th class="num">${T('te_trials')}</th></tr></thead><tbody>` +
      rows.map((e) => `<tr><td><a href="#/search/${encodeURIComponent(e.term)}">${esc(e.term)}</a></td><td>${spark(e.series)}</td><td class="num">${e.recent}</td><td class="num">${e.prev}</td><td class="num">${e.ratio.toFixed(1)}</td><td class="num">${e.researchers}</td><td class="num">${e.trials || ''}</td></tr>`).join('') + '</tbody></table>'
      : `<p class="muted">${esc(T('no_trends'))}</p>`;
  }

  // ------------------------------------------------------------------ besoins
  function renderNeeds() {
    const all = [];
    Object.values(S.profiles).filter((p) => p.visible !== false || p.orcid === S.session?.orcid).forEach((p) => (p.needs || []).forEach((n, i) => all.push({ p, n, i })));
    all.sort((a, b) => (b.n.at || '').localeCompare(a.n.at || ''));
    const mine = S.session && S.session.orcid;
    $('#needs').innerHTML = (mine ? '' : `<div class="note">${esc(T('login_p'))} → <a href="#/profile">${esc(T('nav_profile'))}</a></div>`) +
      (all.length ? all.map(({ p, n, i }) => `<div class="card"><div>${esc(n.text)}</div>
        <div class="row small muted"><span>${esc(T('need_by'))} ${esc(p.name || p.orcid)} · ${esc((n.at || '').slice(0, 10))}</span>
        <button class="ghost" data-find="${esc(n.text)}">${esc(T('find'))}</button>
        ${p.orcid === mine ? `<button class="ghost" data-delneed="${i}">${esc(T('remove'))}</button>` : ''}</div></div>`).join('')
        : `<p class="muted">${esc(T('no_needs'))}</p>`);
  }

  // ------------------------------------------------------------------ profil
  const saveProfiles = () => { const saved = LS.set('profiles', S.profiles); rebuild(); renderWho(); return saved; };
  function renderWho() {
    const s = S.session;
    const p = s && S.profiles[s.orcid];
    const r = s && S.corpus.researchers.find((x) => x.orcid === s.orcid);
    $('#who').textContent = s ? (p && p.name) || (r && r.name) || s.orcid : '';
  }
  function renderProfile() {
    const el = $('#profile');
    const s = S.session;
    if (!s) {
      el.innerHTML = `<div class="card form"><h3>${esc(T('login_t'))}</h3><p class="muted small">${esc(T('login_p'))}</p>
        <label>ORCID iD</label><input id="lo" placeholder="${T('orcid_ph')}"><label>${esc(T('name_ph'))}</label><input id="ln">
        <div id="lerr" class="warn" hidden>${esc(T('bad_orcid'))}</div>
        <div class="row"><button class="primary" id="login">${esc(T('login'))}</button>
        <label class="ghost" style="margin:0;font-weight:400">${esc(T('import'))}<input type="file" id="imp" accept="application/json" hidden></label></div></div>`;
      $('#login').onclick = () => {
        const id = A.orcidValid($('#lo').value);
        if (!id) { $('#lerr').hidden = false; return; }
        S.session = { orcid: id }; LS.set('session', S.session);
        const r = S.corpus.researchers.find((x) => x.orcid === id);
        if (!S.profiles[id]) S.profiles[id] = { orcid: id, name: clip($('#ln').value, 80) || (r && r.name) || '', kw: [], methods: [], platforms: [], needs: [], projects: [], docs: [], visible: true };
        saveProfiles(); renderProfile();
      };
      $('#imp').onchange = importProfile;
      return;
    }
    const p = S.profiles[s.orcid];
    const r = S.corpus.researchers.find((x) => x.orcid === s.orcid);
    const f = (id, label, v, ta) => `<label>${esc(label)}</label>${ta ? `<textarea id="${id}">${esc(v)}</textarea>` : `<input id="${id}" value="${esc(v)}">`}`;
    el.innerHTML = `<div class="card form"><h3>${esc(p.name || s.orcid)} <span class="muted small">· ${esc(s.orcid)}</span></h3>
      <p class="small ${r ? '' : 'muted'}">${esc(r ? T('linked', r.n) : T('unlinked'))}</p>
      ${f('pname', 'Nom', p.name || '')}${f('pkw', T('f_kw'), (p.kw || []).join(', '), 1)}${f('pme', T('f_methods'), (p.methods || []).join(', '), 1)}${f('ppl', T('f_platforms'), (p.platforms || []).join(', '), 1)}
      <label><input type="checkbox" id="pvis" ${p.visible === false ? '' : 'checked'} style="width:auto"> ${esc(T('f_visible'))}</label>
      <div class="row"><button class="primary" id="psave">${esc(T('save'))}</button><span id="pok" class="muted small"></span>
      <button class="ghost" id="pexp">${esc(T('export'))}</button>
      <label class="ghost" style="margin:0;font-weight:400">${esc(T('import'))}<input type="file" id="imp" accept="application/json" hidden></label>
      <button class="ghost" id="logout">${esc(T('logout'))}</button></div></div>
      <div class="card form"><h3>${esc(T('f_need'))}</h3>${f('pneed', '', '', 1)}<div class="row"><button class="ghost" id="pneedb">${esc(T('f_need_btn'))}</button></div></div>
      <div class="card form"><h3>${esc(T('f_project'))}</h3>${f('pt', T('f_ptitle'), '')}${f('ptx', T('f_ptext'), '', 1)}<div class="row"><button class="ghost" id="pprojb">${esc(T('add'))}</button></div>
      ${(p.projects || []).map((x, i) => `<p class="small"><strong>${esc(x.title)}</strong> <button class="ghost" data-delp="${i}">${esc(T('remove'))}</button></p>`).join('')}</div>
      <div class="card form"><h3>${esc(T('f_doc'))}</h3>${f('dt', T('f_dtitle'), '')}${f('dtx', '', '', 1)}<div class="row"><input type="file" id="dfile" accept=".txt,.md,text/plain" style="width:auto"><button class="ghost" id="pdocb">${esc(T('add'))}</button></div>
      <p class="small muted">${esc(T('doc_note'))}</p>${(p.docs || []).map((x, i) => `<p class="small"><strong>${esc(x.title)}</strong> <button class="ghost" data-deld="${i}">${esc(T('remove'))}</button></p>`).join('')}</div>
      <div class="note">${esc(T('local_note'))}</div>`;
    $('#psave').onclick = () => {
      Object.assign(p, { name: clip($('#pname').value, 80), kw: list($('#pkw').value), methods: list($('#pme').value), platforms: list($('#ppl').value), visible: $('#pvis').checked });
      $('#pok').textContent = saveProfiles() ? T('saved') : '';
    };
    $('#pneedb').onclick = () => { const t = clip($('#pneed').value, 600).trim(); if (!t) return; (p.needs = p.needs || []).push({ text: t, at: new Date().toISOString() }); saveProfiles(); renderProfile(); };
    $('#pprojb').onclick = () => { const t = clip($('#pt').value, 200).trim(); if (!t) return; (p.projects = p.projects || []).push({ title: t, text: clip($('#ptx').value, 4000) }); saveProfiles(); renderProfile(); };
    $('#pdocb').onclick = () => { const t = clip($('#dt').value, 200).trim() || 'Document'; const x = clip($('#dtx').value, 20000); if (!x.trim()) return; (p.docs = p.docs || []).push({ title: t, text: x }); saveProfiles(); renderProfile(); };
    $('#dfile').onchange = (e) => { const fl = e.target.files[0]; if (!fl) return; if (fl.size > 2000000) return alert(T('bad_import')); const fr = new FileReader(); fr.onload = () => { $('#dtx').value = String(fr.result).slice(0, 20000); if (!$('#dt').value) $('#dt').value = fl.name; }; fr.readAsText(fl); };
    $$('[data-delp]').forEach((b) => (b.onclick = () => { p.projects.splice(+b.dataset.delp, 1); saveProfiles(); renderProfile(); }));
    $$('[data-deld]').forEach((b) => (b.onclick = () => { p.docs.splice(+b.dataset.deld, 1); saveProfiles(); renderProfile(); }));
    $('#logout').onclick = () => { S.session = null; LS.set('session', null); renderWho(); renderProfile(); };
    $('#pexp').onclick = () => {
      const blob = new Blob([JSON.stringify({ atlas: 1, profile: p }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `atlas-profil-${p.orcid}.json`; a.click();
    };
    $('#imp').onchange = importProfile;
  }
  function importProfile(e) {
    const fl = e.target.files[0]; if (!fl) return;
    if (fl.size > 2000000) return alert(T('bad_import'));
    const fr = new FileReader();
    fr.onerror = () => alert(T('bad_import'));
    fr.onload = () => {
      try {
        const data = JSON.parse(fr.result), x = data.profile;
        if (data.atlas !== 1 || !x || typeof x.orcid !== 'string' ||
            (x.visible !== undefined && typeof x.visible !== 'boolean') ||
            (x.name !== undefined && typeof x.name !== 'string')) throw new Error('schema');
        for (const field of ['kw', 'methods', 'platforms', 'needs', 'projects', 'docs']) {
          const values = x[field] ?? [];
          const tags = ['kw', 'methods', 'platforms'].includes(field);
          if (!Array.isArray(values) || values.length > (tags ? 30 : 20) ||
              values.some(v => tags ? typeof v !== 'string' :
                !v || typeof v.text !== 'string' || typeof v[field === 'needs' ? 'at' : 'title'] !== 'string'))
            throw new Error('schema');
        }
        const id = A.orcidValid(x.orcid); if (!id) throw new Error('orcid');
        const before = S.profiles[id];
        if (before && !confirm(S.lang === 'fr' ? 'Remplacer ce profil local ?' : 'Replace this local profile?')) return;
        S.profiles[id] = {
          orcid: id, name: clip(x.name, 80), kw: list(x.kw), methods: list(x.methods), platforms: list(x.platforms), visible: x.visible !== false,
          needs: (x.needs || []).slice(0, 20).map((n) => ({ text: clip(n.text, 600), at: clip(n.at, 30) })),
          projects: (x.projects || []).slice(0, 20).map((n) => ({ title: clip(n.title, 200), text: clip(n.text, 4000) })),
          docs: (x.docs || []).slice(0, 20).map((n) => ({ title: clip(n.title, 200), text: clip(n.text, 20000) })),
        };
        if (!saveProfiles()) {
          if (before) S.profiles[id] = before; else delete S.profiles[id];
          rebuild(); renderWho(); return;
        }
        alert(T('imported')); renderProfile();
      } catch (err) { alert(T('bad_import')); }
    };
    fr.readAsText(fl);
  }

  // ------------------------------------------------------------------ évaluation
  function renderEval() {
    const qs = S.queries.queries;
    const rk = S.rater || '';
    const rt = Object.hasOwn(S.ratings, rk) ? S.ratings[rk] : (S.ratings = { ...S.ratings, [rk]: {} })[rk];
    let up = 0, down = 0;
    const blocks = qs.map((q) => {
      const text = q[S.lang];
      const r = A.search(S.idx, text, { limit: 5 });
      const top = r.results.slice(0, 5);
      if (q.control) {
        return `<div class="card"><h3>${esc(T('control'))} · ${esc(text)}</h3><p class="${r.notFound ? 'pass' : 'fail'}">${esc(r.notFound ? T('pass') : T('fail'))}</p></div>`;
      }
      const rows = top.map((x) => {
        const rr = S.R.get(x.rid); const v = (rt[q.id] || {})[x.rid];
        if (v === 1) up++; if (v === -1) down++;
        return `<div class="evq"><span style="flex:1"><a href="#" data-rid="${esc(x.rid)}">${esc(rr.name)}</a> <span class="muted small">${x.rel}%</span></span>
          <span class="rate" data-q="${q.id}" data-r="${esc(x.rid)}"><button class="up ${v === 1 ? 'on' : ''}">${esc(T('up'))}</button> <button class="down ${v === -1 ? 'on' : ''}">${esc(T('down'))}</button></span></div>`;
      }).join('');
      return `<div class="card"><h3><button class="chip" data-find="${esc(text)}">↗</button> ${esc(text)}</h3>${rows || `<p class="muted small">${esc(T('none_found'))}</p>`}</div>`;
    }).join('');
    $('#eval').innerHTML = `<div class="row" style="margin:0 0 6px"><label style="font-weight:600">${esc(T('rater'))}</label><input id="rater" value="${esc(rk)}" style="max-width:240px;font:inherit;padding:7px 10px;border:1.5px solid var(--line);border-radius:10px">
      <button class="ghost" id="evexp">${esc(T('export_eval'))}</button><span class="muted small">${up + down} ${esc(T('rated'))} · ${up} ${esc(T('prec'))}</span></div>` + blocks;
    $('#rater').onchange = (e) => { S.rater = clip(e.target.value, 40); LS.set('rater', S.rater); renderEval(); };
    $('#evexp').onclick = () => {
      const blob = new Blob([JSON.stringify({ built: S.corpus.meta.built, seed: !!S.corpus.meta.seed, ratings: S.ratings }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'atlas-evaluation.json'; a.click();
    };
  }

  // ------------------------------------------------------------------ routage et événements
  function applyI18n() {
    document.documentElement.lang = S.lang;
    $$('[data-i18n]').forEach((e) => (e.textContent = T(e.dataset.i18n)));
    $$('[data-i18n-ph]').forEach((e) => (e.placeholder = T(e.dataset.i18nPh)));
    $('#lang').textContent = S.lang === 'fr' ? 'EN' : 'FR';
    const m = S.corpus.meta;
    $('#corpusinfo').textContent = T('corpus', m) + (m.built ? ` · ${T('built')} ${m.built.slice(0, 10)}` : '');
    const sb = $('#seedbar'); sb.hidden = !m.seed; sb.textContent = m.seed ? T('seed') : '';
  }

  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [view, ...rest] = h.split('/');
    const v = ['search', 'map', 'trends', 'needs', 'profile', 'eval'].includes(view) ? view : 'search';
    $$('.view').forEach((s) => (s.hidden = s.id !== 'v-' + v));
    $$('#nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + v));
    closeDrawer();
    if (v === 'search') {
      renderSearchChrome();
      let q = '';
      try { q = decodeURIComponent(rest.join('/')); } catch { /* fragment mal formé */ }
      runSearch(q);
    }
    if (v === 'map') renderMap();
    if (v === 'trends') renderTrends();
    if (v === 'needs') renderNeeds();
    if (v === 'profile') renderProfile();
    if (v === 'eval') renderEval();
  }

  function bind() {
    $('#qform').onsubmit = (e) => { e.preventDefault(); runSearch($('#q').value, true); };
    $('#lang').onclick = () => { S.lang = S.lang === 'fr' ? 'en' : 'fr'; LS.set('lang', S.lang); applyI18n(); route(); };
    $('#dclose').onclick = closeDrawer; $('#scrim').onclick = closeDrawer;
    document.addEventListener('keydown', (e) => e.key === 'Escape' && closeDrawer());
    document.addEventListener('click', (e) => {
      const t = e.target;
      const chip = t.closest('[data-q]');
      if (chip && !chip.closest('.rate')) { e.preventDefault(); location.hash = '#/search/' + encodeURIComponent(chip.dataset.q); return; }
      const st = t.closest('[data-s]');
      if (st) { S.filterStruct = st.dataset.s || null; renderSearchChrome(); runSearch(S.lastQuery); return; }
      const fd = t.closest('[data-find]');
      if (fd) { location.hash = '#/search/' + encodeURIComponent(fd.dataset.find); return; }
      const dn = t.closest('[data-delneed]');
      if (dn) { const p = S.profiles[S.session.orcid]; p.needs.splice(+dn.dataset.delneed, 1); saveProfiles(); renderNeeds(); return; }
      const rate = t.closest('.rate button');
      if (rate) {
        const box = rate.parentElement, rk = S.rater || '';
        const rt = S.ratings[rk]; const q = (rt[box.dataset.q] = rt[box.dataset.q] || {});
        const val = rate.classList.contains('up') ? 1 : -1;
        q[box.dataset.r] = q[box.dataset.r] === val ? 0 : val;
        LS.set('ratings', S.ratings); renderEval(); return;
      }
      const card = t.closest('[data-rid]');
      if (card && !t.closest('a[href^="http"]')) { e.preventDefault(); openDrawer(card.dataset.rid); }
    });
    window.addEventListener('hashchange', route);
  }

  async function init() {
    try {
      const [c, q] = await Promise.all([fetch('data/corpus.json').then((r) => r.json()), fetch('data/queries.json').then((r) => r.json())]);
      S.corpus = c; S.queries = q;
    } catch (e) {
      document.querySelector('main').innerHTML = '<p class="warn">Corpus introuvable (data/corpus.json). Lancez le moissonnage ou tools/seed_from_mcp.py. Ouvrir via un serveur HTTP, pas file://.</p>';
      return;
    }
    rebuild(); applyI18n(); renderWho(); bind(); route();
  }
  init();
})();
