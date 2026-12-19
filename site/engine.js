/* Moteur de recherche borné au corpus (aucun appel externe, aucune génération libre).
   BM25 par groupes de concepts + expansion FR->EN + agrégation par chercheur.
   Exporté pour le navigateur (window.Atlas) et pour Node (tests). */
(function (root) {
  'use strict';

  const STOP = new Set(('qui travaille travaillent sur les des de la le du un une et ou en dans pour chez avec par au aux est sont ' +
    'who works work on the of in for and with to a an or by at is are expert experts chercheur chercheurs researcher researchers ' +
    'equipe team personne specialiste cherche besoin recherche trouver find looking collaborer collaboration ' +
    'qu quels quelles quel quelle personnes lille etude cas sur ses son sa leur lors entre apres avant plus moins tres comme que quoi dont ce cet cette ces ' +
    'pouvant peut peuvent avoir etre faire fait ayant using use used based').split(' '));

  // Dictionnaire FR -> EN (formes normalisées sans accents). Extensible : une ligne = un concept.
  const FR_EN = {
    acces: ['access'], soins: ['care'], motifs: ['patterns'], prediction: ['predictive','predict'], transition: ['transition'], energetique: ['energy'],
    modeles: ['models'], signaux: ['signals'], vieillissement: ['aging','ageing'], effets: ['effects'],
    images: ['image','images'], cerebrale: ['brain','cerebral'], air: ['air','atmospheric'],
    profonde: ['deep'], profond: ['deep'], stockage: ['storage'], inegalites: ['inequalities', 'inequality'], sociales: ['social'],
    imagerie: ['imaging'], modelisation: ['modelling', 'modeling'], capteur: ['sensor'], capteurs: ['sensor', 'sensors'],
    sociologie: ['sociology', 'sociological'], psychologie: ['psychology', 'psychological'],
    climat: ['climate'], climatique: ['climate'], environnement: ['environment', 'environmental'],
    energie: ['energy'], energies: ['energy'], donnees: ['data'], materiaux: ['materials'],
    eau: ['water'], chimie: ['chemistry'], physique: ['physics'], droit: ['law'], travail: ['labor', 'labour'],
    education: ['education'], ville: ['city', 'urban'], maladies: ['diseases'], maladie: ['disease'],
    sein: ['breast'], sommeil: ['sleep'], insuffisance: ['failure'],
    pollution: ['pollution'], hydrogene: ['hydrogen'], langue: ['language'], enfance: ['childhood'],
    asthme: ['asthma'], hypertension: ['hypertension'],
    nonneurogenic: ['nonneurogenic'], vessie: ['bladder'], neurogene: ['neurogenic'], neurogenes: ['neurogenic'], neurogenique: ['neurogenic'],
    vesicale: ['bladder'], neuroinflammation: ['neuroinflammatory'], hyperactive: ['overactive'], hyperactivite: ['overactivity', 'overactive'], sacree: ['sacral'], sacre: ['sacral'],
    toxine: ['toxin'], botulique: ['botulinum'], botulinique: ['botulinum'], posterieur: ['posterior'],
    tibial: ['tibial'], nerf: ['nerve'], moelle: ['spinal', 'cord'], medullaire: ['spinal', 'cord'], epiniere: ['spinal'],
    lesion: ['injury', 'lesion'], lesions: ['injury'], sclerose: ['sclerosis'], plaques: [], vesico: ['bladder'], sphincterienne: ['sphincter'], intradetrusoriennes: ['intradetrusor'],
    avc: ['stroke'], urodynamique: ['urodynamic', 'urodynamics'], urodynamiques: ['urodynamic'],
    sondage: ['catheterization', 'catheter'], sondages: ['catheterization'], infection: ['infection'],
    infections: ['infection'], urinaire: ['urinary'], urinaires: ['urinary'], recidivante: ['recurrent'],
    recidivantes: ['recurrent'], prostate: ['prostate', 'prostatic'], prostatique: ['prostate'], cancer: ['cancer', 'carcinoma'],
    tumeur: ['tumor', 'tumour'], rein: ['kidney', 'renal'], rein_: ['kidney'], calcul: ['stone', 'calculi'], calculs: ['stone'],
    lithiase: ['stone', 'lithiasis'], incontinence: ['incontinence'], dysfonction: ['dysfunction'],
    erectile: ['erectile'], sexuelle: ['sexual'], sexuel: ['sexual'], trouble: ['disorder', 'dysfunction'],
    troubles: ['disorder', 'dysfunction'], mictionnel: ['voiding'], mictionnels: ['voiding'], urologie: ['urology'],
    urologue: ['urology'], irm: ['mri'], mri: ['irm'], fonctionnelle: ['functional'],
    cerebral: ['brain', 'cerebral'], cerveau: ['brain'], douleur: ['pain'], douleurs: ['pain'], pelvien: ['pelvic'],
    pelvienne: ['pelvic'], perinee: ['perineal', 'pelvic'], plancher: ['floor'], reeducation: ['rehabilitation'],
    chirurgie: ['surgery', 'surgical'], chirurgical: ['surgical'], essai: ['trial'], essais: ['trial', 'trials'],
    clinique: ['clinical'], retrospective: ['retrospective'], multicentrique: ['multicenter', 'multicentre'],
    biostatisticien: ['biostatistics', 'statistics'], biostatistique: ['biostatistics'], statisticien: ['statistics'],
    epidemiologiste: ['epidemiology'], epidemiologie: ['epidemiology'], enfant: ['child', 'pediatric'],
    enfants: ['child', 'pediatric'], pediatrique: ['pediatric'], femme: ['women', 'female'], femmes: ['women'],
    homme: ['men', 'male'], focale: ['focal'], diabete: ['diabetes'], obesite: ['obesity'],
    chimiotherapie: ['chemotherapy'], radiotherapie: ['radiotherapy', 'radiation'], immunotherapie: ['immunotherapy'],
    genetique: ['genetic'], genomique: ['genomic'], intelligence: ['intelligence'], artificielle: ['artificial'],
    apprentissage: ['learning'], cardiaque: ['cardiac'], coeur: ['heart'], poumon: ['lung'], foie: ['liver'],
    neuropathie: ['neuropathy'], nerveux: ['nervous'], cystometrie: ['cystometry', 'cystometric'], derivation: ['diversion'],
    stomie: ['stoma', 'ostomy'], sphincter: ['sphincter'], urethre: ['urethra'], uretre: ['urethra'], uretral: ['urethral'],
    hyperplasie: ['hyperplasia'], vaccin: ['vaccine'], alzheimer: ['alzheimer'], parkinson: ['parkinson'],
    epilepsie: ['epilepsy'], depression: ['depression'], medicament: ['drug'], medicaments: ['drug'],
    neuromodulation: ['neuromodulation'], stimulation: ['stimulation', 'stimulating'], electrique: ['electric'],
    deficit: ['deficit'], paraplegie: ['paraplegia', 'spinal'], tetraplegie: ['tetraplegia', 'spinal'],
    patient: ['patient'], patients: ['patient'], neurologique: ['neurologic', 'neurological'],
    neurologiques: ['neurologic', 'neurological'], reperage: ['screening'], depistage: ['screening'],
    pronostic: ['prognosis', 'prognostic'], survie: ['survival'], recidive: ['recurrence'], surveillance: ['surveillance'],
    ultrasons: ['ultrasound', 'hifu'], intradetrusorien: ['detrusor', 'intradetrusor'], intradetrusorienne: ['detrusor', 'intradetrusor'], detrusorien: ['detrusor'], detrusorienne: ['detrusor'], intravesical: ['intravesical'], intravesicale: ['intravesical'], biopsie: ['biopsy'], psa: ['psa'], sante: ['health'], numerique: ['digital'],
  };

  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  function stem(w) {
    if (w.length <= 3) return w;
    w = w.replace(/ies$/, 'y');
    if (w.length > 4) w = w.replace(/(ational|ations|ation|ements|ement|ments|ment|ings|ing|ed|es|s|e|x|ique|iques)$/, '');
    return w;
  }

  function rawWords(s) { return norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1); }
  function phrases(s) { return norm(s)
    .replace(/\b(ia|ai|intelligence artificielle)\b/g, 'artificial intelligence')
    .replace(/\b(magnetic resonance imaging|imagerie par resonance magnetique)\b/g, 'mri')
    .replace(/\btraitement (du|des|de) sign(al|aux)\b/g, 'signal processing')
    .replace(/\bnon[- ]?neuro(?:genic|gene|genes|genique)\b/g, 'nonneurogenic').replace(/\bsclerose en plaques\b/g, 'multiple sclerosis')
    .replace(/\btoxine botuli(?:que|nique)\b/g, 'botulinum toxin'); }
  function tokens(s) { return rawWords(phrases(s)).filter((w) => !STOP.has(w)).map(stem); }

  // ------------------------------------------------------------ index
  function buildIndex(works, extraDocs) {
    const docs = [];
    const df = new Map(), postings = new Map();
    let total = 0;
    const add = (d) => {
      const tf = new Map();
      const push = (arr, wt) => arr.forEach((t) => tf.set(t, (tf.get(t) || 0) + wt));
      push(tokens(d.title), 3);
      push(tokens((d.kw || []).join(' ')), 2);
      push(tokens(d.abstract || ''), 1);
      let len = 0;
      tf.forEach((v) => (len += v));
      d.tf = tf; d.len = len || 1;
      tf.forEach((_, t) => {
        if (!postings.has(t)) postings.set(t, []);
        postings.get(t).push(docs.length);
        df.set(t, postings.get(t).length);
      });
      total += d.len;
      docs.push(d);
    };
    works.forEach(add);
    (extraDocs || []).forEach(add);
    return { docs, df, postings, N: docs.length, avgdl: total / Math.max(1, docs.length) };
  }

  function queryGroups(q) {
    const groups = [];
    const seen = new Set();
    rawWords(phrases(q)).forEach((w) => {
      if (STOP.has(w)) return;
      const members = new Set([stem(w)]);
      (Object.hasOwn(FR_EN, w) ? FR_EN[w] : []).forEach((e) => members.add(stem(norm(e))));
      const key = [...members].sort().join('|');
      if (seen.has(key)) return;
      seen.add(key);
      groups.push([...members]);
    });
    return groups;
  }

  const K1 = 1.2, B = 0.75;
  function bm25(idx, doc, term) {
    const f = doc.tf.get(term);
    if (!f) return 0;
    const n = idx.df.get(term) || 0;
    const idf = Math.log(1 + (idx.N - n + 0.5) / (n + 0.5));
    return idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * doc.len / idx.avgdl));
  }

  function sentences(text) { return String(text || '').split(/(?<=[.!?])\s+/).filter(Boolean); }

  function snippet(doc, matched) {
    const cand = sentences(doc.abstract);
    let best = null, bs = 0;
    cand.forEach((s) => {
      const sc = tokens(s).filter((t) => matched.has(t)).length;
      if (sc > bs) { bs = sc; best = s; }
    });
    return best && best.length > 420 ? best.slice(0, 417) + '…' : best;
  }

  // ------------------------------------------------------------ recherche
  function search(idx, query, opt) {
    opt = opt || {};
    const groups = queryGroups(query);
    if (!groups.length) return { groups, results: [], notFound: false, empty: true };
    const need = opt.requireAll || groups.length <= 3 ? groups.length : Math.ceil(2 * groups.length / 3);
    if (groups.length > 32) return { groups, results: [], tooLong: true, notFound: false };
    const scored = [];
    const candidates = new Set();
    for (const g of groups) for (const t of g) {
      for (const i of idx.postings.get(t) || []) candidates.add(i);
    }
    candidates.forEach((i) => {
      const d = idx.docs[i];
      if (opt.docFilter && !opt.docFilter(d)) return;
      let s = 0, cov = 0;
      const matched = new Set(), used = new Set();
      groups.forEach((g) => {
        let best = 0, bt = null;
        g.forEach((t) => { const v = used.has(t) ? 0 : bm25(idx, d, t); if (v > best) { best = v; bt = t; } });
        if (best > 0) { used.add(bt); s += best; cov += 1; g.forEach((t) => d.tf.has(t) && matched.add(t)); }
      });
      if (cov < need) return;
      cov /= groups.length;
      const rec = d.year ? Math.max(0.9, Math.min(1.4, 1 + 0.03 * (d.year - 2015))) : 1;
      const correction = /^(corrigendum|erratum|retraction|correction to|response to the letter)\b/i.test(d.title);
      scored.push({ d, score: s * (0.4 + 0.6 * cov) * rec * (correction ? 0.15 : 1), cov, matched });
    });
    const byR = new Map();
    scored.forEach((x) => x.d.authors.forEach((rid) => {
      if (opt.filter && !opt.filter(rid)) return;
      if (!byR.has(rid)) byR.set(rid, []);
      byR.get(rid).push(x);
    }));
    const results = [];
    byR.forEach((list, rid) => {
      list.sort((a, b) => b.score - a.score);
      const best = list[0].cov;
      const top = list.slice(0, 3);
      const score = top.reduce((a, x, i) => a + x.score * [1, 0.5, 0.25][i], 0);
      results.push({ rid, score, coverage: best, nDocs: list.length, top });
    });
    results.sort((a, b) => b.score - a.score);
    const total = results.length;
    if (opt.limit) results.length = Math.min(total, opt.limit);
    const max = results.length ? results[0].score : 1;
    const snippets = new Map();
    results.forEach((r) => {
      r.rel = Math.round((100 * r.score) / max);
      r.evidence = r.top.map((x) => {
        if (!snippets.has(x.d)) snippets.set(x.d, snippet(x.d, x.matched));
        return { doc: x.d, score: x.score, matched: x.matched, snippet: snippets.get(x.d) };
      });
      delete r.top;
    });
    return { groups, results, total, notFound: results.length === 0, empty: false };
  }

  // ------------------------------------------------------------ tendances
  function trends(corpus, o) {
    o = o || {};
    const minRecent = o.minRecent || 2, minRes = o.minResearchers || 2;
    const ys = corpus.works.map((w) => w.year).filter(Boolean);
    const Y = o.year || ys.reduce((max, y) => Math.max(max, y), 0);
    const T = new Map();
    corpus.works.forEach((w) => {
      if (!w.year) return;
      w.kw.forEach((t) => {
        let e = T.get(t);
        if (!e) T.set(t, (e = { term: t, by: {}, res: new Set(), trials: 0, total: 0 }));
        e.by[w.year] = (e.by[w.year] || 0) + 1;
        e.total++;
        w.authors.forEach((a) => e.res.add(a));
        if (w.type === 'trial') e.trials++;
      });
    });
    const sum = (e, a, b) => { let s = 0; for (let y = a; y <= b; y++) s += e.by[y] || 0; return s; };
    const out = [];
    T.forEach((e) => {
      const recent = sum(e, Y - 2, Y), prev = sum(e, Y - 5, Y - 3);
      if (recent < minRecent || e.res.size < minRes) return;
      out.push({ term: e.term, recent, prev, ratio: (recent + 1) / (prev + 1), researchers: e.res.size,
                 trials: e.trials, series: [0, 1, 2, 3, 4, 5].map((i) => e.by[Y - 5 + i] || 0), total: e.total });
    });
    out.sort((a, b) => b.ratio - a.ratio || b.recent - a.recent);
    return { year: Y, emerging: out };
  }

  // ------------------------------------------------------------ graphe (force simple, déterministe)
  function layout(nodes, links, W, H, iter) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    nodes.forEach((n) => { n.x = W / 2 + (rnd() - 0.5) * W * 0.6; n.y = H / 2 + (rnd() - 0.5) * H * 0.6; n.vx = 0; n.vy = 0; });
    const idx = new Map(nodes.map((n, i) => [n.id, i]));
    for (let k = 0; k < (iter || 300); k++) {
      const cool = 1 - k / (iter || 300);
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01;
          const f = (14000 * cool) / d2;
          const d = Math.sqrt(d2);
          a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
        }
      }
      links.forEach((l) => {
        const a = nodes[idx.get(l.a)], b = nodes[idx.get(l.b)];
        if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01;
        const f = (d - 110) * 0.02 * Math.min(3, l.w);
        a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
      });
      nodes.forEach((n) => {
        n.vx += (W / 2 - n.x) * 0.0015; n.vy += (H / 2 - n.y) * 0.0015;
        n.x = Math.max(24, Math.min(W - 24, n.x + n.vx * 0.5)); n.y = Math.max(24, Math.min(H - 24, n.y + n.vy * 0.5));
        n.vx *= 0.6; n.vy *= 0.6;
      });
    }
    return nodes;
  }

  // ------------------------------------------------------------ ORCID
  function orcidValid(id) {
    id = String(id || '').trim().replace(/^https?:\/\/orcid\.org\//, '').toUpperCase();
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(id)) return null;
    const d = id.replace(/-/g, '');
    let t = 0;
    for (let i = 0; i < 15; i++) t = (t + +d[i]) * 2;
    const c = (12 - (t % 11)) % 11;
    return (c === 10 ? 'X' : String(c)) === d[15] ? id : null;
  }

  function highlight(text, stems) {
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return String(text || '').split(/([A-Za-zÀ-ÿ0-9]+)/).map((p) => {
      if (!/^[A-Za-zÀ-ÿ0-9]+$/.test(p)) return esc(p);
      const w = norm(p);
      return !STOP.has(w) && stems.has(stem(w)) ? '<mark>' + esc(p) + '</mark>' : esc(p);
    }).join('');
  }

  const api = { norm, stem, tokens, queryGroups, buildIndex, search, trends, layout, orcidValid, highlight, FR_EN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Atlas = api;
})(typeof window !== 'undefined' ? window : globalThis);
