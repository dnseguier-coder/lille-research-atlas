/* Recherche de collaborations. Toutes les preuves proviennent de l’index public local. */
(function (root) {
  'use strict';

  function question({topic, context, method, goal}, lang) {
    const fr = lang === 'fr';
    const objective = {
      explore: ['mieux comprendre', 'better understand'],
      measure: ['mesurer', 'measure'],
      predict: ['prédire', 'predict'],
      compare: ['comparer les approches concernant', 'compare approaches to']
    }[goal][fr ? 0 : 1];
    if (fr) {
      const setting = context ? ' (contexte — ' + context + ')' : '';
      const approach = method ? ' avec l’approche « ' + method + ' »' : '';
      return 'Comment ' + objective + ' « ' + topic + ' »' + approach + setting + ' ?';
    }
    return 'How can we ' + objective + ' ' + topic + (method ? ' using ' + method : '') +
      (context ? ' (context — ' + context + ')' : '') + '?';
  }

  // Les mots-clés fréquents dans tout le corpus sont moins informatifs.
  function relatedTerms(works, topicDocs, A, topic) {
    const totals = new Map(), local = new Map();
    const excluded = new Set(A.queryGroups(topic).flat());
    for (const w of works) {
      for (const term of new Set(w.kw || [])) {
        totals.set(term, (totals.get(term) || 0) + 1);
        if (topicDocs.has(w.id)) local.set(term, (local.get(term) || 0) + 1);
      }
    }
    const suggestions = [];
    for (const [term, count] of local) {
      const tokens = A.tokens(term);
      if (count < 2 || !tokens.length || term.length > 55 || tokens.every(t => excluded.has(t))) continue;
      suggestions.push({term, count, weight: count * Math.log((works.length + 1) / totals.get(term))});
    }
    return suggestions.sort((a,b) => b.weight - a.weight).slice(0, 6);
  }

  function retrieve(A, idx, query) {
    const eligible = w => !w.declared && w.url && !/^(erratum|retraction|retracted|corrigendum)\b/i.test(w.title);
    const field = A.norm(query);
    const tagged = idx.docs.filter(w => w.disciplines?.some(d => A.norm(d) === field) && eligible(w));
    if (!tagged.length) return A.search(idx, query, {requireAll:true, docFilter:eligible}).results;

    // Un libellé HAL exact sélectionne les notices classées dans la discipline.
    const profiles = new Map();
    for (const doc of tagged) {
      for (const rid of doc.authors) {
        if (!profiles.has(rid)) profiles.set(rid, {rid, nDocs:0, score:0, evidence:[]});
        const hit = profiles.get(rid);
        hit.nDocs++;
        hit.score++;
        if (hit.evidence.length < 3) hit.evidence.push({doc});
      }
    }
    return [...profiles.values()].sort((a,b) => b.nDocs - a.nDocs);
  }

  // Utiliser toutes les notices, y compris les liens absents de la carte limitée à huit noms.
  function network(works, anchor) {
    const links = new Map();
    for (const w of works) {
      if (!w.authors.includes(anchor)) continue;
      for (const id of w.authors) {
        if (id !== anchor && !links.has(id)) links.set(id, w);
      }
    }
    return links;
  }

  function partners({works, topicHits, methodHits, anchor, outside, people, A}) {
    const links = network(works, anchor);
    const topics = new Map(topicHits.map(hit => [hit.rid, hit.evidence[0].doc]));
    const sharedTerms = new Set(topics.get(anchor).kw || []);
    const seen = new Set();
    const anchorName = A.norm(people.get(anchor).name);
    const ranked = [];
    for (const hit of methodHits) {
      const profile = people.get(hit.rid);
      if (!profile || hit.rid === anchor || A.norm(profile.name) === anchorName) continue;
      if (outside && links.has(hit.rid)) continue;
      const doc = hit.evidence[0].doc;
      const topicDoc = topics.get(hit.rid);
      const overlap = (doc.kw || []).filter(term => sharedTerms.has(term));
      ranked.push({hit, topicDoc, common: links.get(hit.rid), overlap, repeated: seen.has(doc.id)});
      seen.add(doc.id);
    }
    // Les premières pistes présentent des travaux distincts, puis les autres coauteurs.
    return ranked.sort((a,b) => Number(a.repeated) - Number(b.repeated) ||
      Number(Boolean(b.topicDoc)) - Number(Boolean(a.topicDoc)) ||
      Math.min(3,b.overlap.length) - Math.min(3,a.overlap.length) || b.hit.score - a.hit.score);
  }

  const api = {question, relatedTerms, retrieve, network, partners};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AtlasProject = api;
})(globalThis);
