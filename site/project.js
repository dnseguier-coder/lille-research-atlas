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

  function accepts(A, query) {
    const signal = /^(traitement (du|des|de) sign(al|aux)|signal processing)$/i.test(A.norm(query));
    const phrase = /\b(signal processing|traitement (?:du|des|de) sign(?:al|aux))\b/;
    return w => (!signal || phrase.test(A.norm([w.title,...(w.kw || []),w.abstract].join(' · ')).replace(/-/g,' '))) &&
      !w.declared && w.url && !/^(erratum|retraction|retracted|corrigendum)\b/i.test(w.title);
  }

  function retrieve(A, idx, query) {
    const eligible = accepts(A, query);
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

  // Context terms must add information beyond the subject and method.
  function contextTerms(A, draft) {
    const terms = new Map();
    const ignored = new Set(A.tokens('comment mieux comprendre approche approche contexte utilisant mesurer comparer prédire quelle question projet sujet étude population objectif suivant how understand better explore using compare predict study project context approach'));
    for (const t of A.queryGroups(draft.topic+' '+draft.method).flat()) ignored.add(t);
    const words = (draft.context+' '+draft.question).match(/[\p{L}\d]{3,}/gu) || [];
    for (const word of words) {
      const group = A.queryGroups(word)[0];
      if (!group || group.some(t=>ignored.has(t))) continue;
      for (const token of group) terms.set(token, word);
    }
    return terms;
  }

  function partners({works, topicHits, methodHits, anchor, outside, people, A, graph, semantic,
                     draft, orcidOnly=false, includePartial=false}) {
    const topics = new Map(topicHits.map(hit => [hit.rid, hit.evidence[0].doc]));
    const subject = topicHits.find(hit=>hit.rid===anchor);
    if (!subject) return [];
    const references = subject.evidence.map(e=>e.doc);
    const sharedTerms = new Set(references.flatMap(w => w.kw || []));
    const links = network(works, anchor);
    if (graph) {
      for (const [id,docs] of graph.neighbours(anchor)) {
        if (!links.has(id)) links.set(id,docs[0]);
      }
    }
    const terms = draft ? contextTerms(A,draft) : new Map();
    const anchorName = A.norm(people.get(anchor).name);
    const bestMethod = methodHits[0]?.score || 1;
    const cache = new Map();
    function compare(doc) {
      if (cache.has(doc.id)) return cache.get(doc.id);
      const overlap = (doc.kw || []).filter(term => sharedTerms.has(term));
      const context = new Set();
      for (const [token,word] of terms) if (doc.tf?.has(token)) context.add(word);
      let similarity = 0, reference = null;
      if (semantic) {
        for (const ref of references) {
          const value = semantic.similarity(ref,doc);
          if (value > similarity) { similarity = value; reference = ref; }
        }
      }
      const score = similarity + 0.12*Math.min(3,context.size) + 0.08*Math.min(3,overlap.length);
      const result = {score, reference, overlap, context:[...context]};
      cache.set(doc.id,result);
      return result;
    }

    const ranked = [];
    for (const hit of methodHits) {
      const profile = people.get(hit.rid);
      if (!profile || hit.rid === anchor || A.norm(profile.name) === anchorName) continue;
      if (outside && links.has(hit.rid)) continue;
      if (orcidOnly && !profile.orcid) continue;
      if (!includePartial && graph && graph.partial.has(hit.rid)) continue;
      // Select a supporting method paper, then show that exact paper in the card and export.
      const evidence = [...hit.evidence].sort((a,b)=>compare(b.doc).score-compare(a.doc).score);
      const match = compare(evidence[0].doc);
      const topicDoc = topics.get(hit.rid);
      const score = match.score + 0.20*hit.score/bestMethod + (topicDoc ? 0.25 : 0);
      ranked.push({...match, hit:{...hit,evidence}, topicDoc, common:links.get(hit.rid), score});
    }
    ranked.sort((a,b)=>b.score-a.score || b.hit.score-a.hit.score);
    const seen = new Set(), unique = [], others = [];
    for (const lead of ranked) {
      const key = lead.hit.evidence[0].doc.id;
      if (seen.has(key)) others.push(lead);
      else unique.push(lead);
      seen.add(key);
    }
    return unique.concat(others);
  }

  // Des pistes issues de notices proches, toujours accompagnées du document d’origine.
  function suggestions(semantic, subject, topic, A) {
    if (!semantic || !subject) return [];
    const ref = subject.evidence[0].doc;
    const words = new Set(A.queryGroups(topic).flat());
    const neighbours = semantic.related(ref, w=>w.kw?.length && w.url && w.type!=='trial' && !w.authors.includes(subject.rid), 24);
    const candidates = new Map();
    for (const {doc,score} of neighbours) {
      for (const term of doc.kw) {
        const tokens = A.tokens(term);
        if (/^(europe|france|french|human|humans|study|adult|adults|male|female|aged)$/i.test(term)) continue;
        if (!tokens.length || term.length>54 || tokens.some(t=>words.has(t)) || term.length<4) continue;
        const row = candidates.get(term) || {term,doc,count:0,weight:0};
        row.weight+=score;
        row.count++;
        candidates.set(term,row);
      }
    }
    return [...candidates.values()].sort((a,b)=>b.weight-a.weight).slice(0,6);
  }

  // Décomposer un brouillon sans l'envoyer dans l'URL. L'utilisateur garde le dernier mot.
  function ideas(A, idx, phrase) {
    const words = [...phrase.matchAll(/[\p{L}\d-]+/gu)].slice(0,80);
    const noise = new Set(A.tokens('je nous mon notre sujet projet question souhaiterais voudrais pourrait pourrais cherche recherche besoin explorer collaboration souhaite veux peux aide faire comprendre comment analyser effet influence lien impact intégrer partir approche objectif chercheur améliorer caractériser étude étudier évaluer grâce mesurer comparer prédire choix faire tester proposer aider possible permettre permettraient savoir peut suivante can would like need help research improve using want study explore understand could how what which'));
    const matches = [];
    for (let i=0;i<words.length;i++) {
      const first = A.tokens(words[i][0]);
      if (!first.length || noise.has(first[0])) continue;
      for (let length=4;length>=1;length--) {
        if (i+length>words.length) continue;
        const end = words[i+length-1];
        const text = phrase.slice(words[i].index,end.index+end[0].length);
        if (/[.,;?!:()\/]|\b(et|ou|dans|chez|pour|avec|sur|par|entre|avec|grace|and|with|for|in|using|on|or)\b/i.test(A.norm(text))) continue;
        const last = A.tokens(end[0]);
        if (!last.length || noise.has(last[0])) continue;
        const groups = A.queryGroups(text);
        if (!groups.length || groups.some(g=>noise.has(g[0]))) continue;
        const rarest = groups.map(group=>group.flatMap(t=>idx.postings.get(t)||[])).sort((a,b)=>a.length-b.length)[0];
        let count = 0;
        const eligible=accepts(A,text);
        for (const k of new Set(rarest)) {
          const doc = idx.docs[k];
          if (groups.every(group=>group.some(t=>doc.tf.has(t))) && eligible(doc)) count++;
        }
        if (!count || (groups.length===1 && idx.N>100 && count > idx.N*0.4)) continue;
        if (!matches.some(m=>A.norm(m.text)===A.norm(text))) matches.push({text,count});
        i+=length-1;
        break;
      }
    }
    return matches.slice(0,12);
  }


  const api = {ideas, question, relatedTerms, retrieve, network, partners, suggestions};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AtlasProject = api;
})(globalThis);
