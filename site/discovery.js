/* Liens bibliographiques et comparaison locale des documents. */
(function(root) {
  'use strict';

  function identity(person) {
    if (person.orcid) return 'orcid';
    const words = person.name.trim().split(/[\s.,-]+/).filter(Boolean);
    return words.length > 1 && words[0].length > 1 && words.at(-1).length > 1 ? 'name' : 'partial';
  }

  function graph(corpus) {
    const people = new Map(corpus.researchers.map(p => [p.id, p]));
    const papers = new Map(), records = new Map();
    const add = paper => {
      for (const key of paper.ids || [paper.id]) records.set(key,paper);
      for (const id of paper.authors) {
        if (!people.has(id)) continue;
        if (!papers.has(id)) papers.set(id, []);
        papers.get(id).push(paper);
      }
    };
    for (const work of corpus.works) if (work.type !== 'trial') add(work);
    for (const [source, pos, authors, identifiers] of corpus.prior?.rows || []) {
      const [year,key,title] = corpus.observatory[source][pos];
      const base = source === 'hal' ? 'https://hal.science/' : 'https://pubmed.ncbi.nlm.nih.gov/';
      add({id:(source==='hal'?'hal:':'pmid:')+key, year, title, url:base+encodeURIComponent(key), authors, identifiers, prior:true});
    }
    const years = [...new Set([...(corpus.meta.years || []), ...Object.values(corpus.prior?.coverage || {}).flat()])].sort();
    const period = years.length > 1 ? years[0]+'–'+years.at(-1) : years.join('');
    const archive = id => (papers.get(id) || []).filter(w=>w.prior).sort((a,b)=>b.year-a.year);
    function neighbours(id, prior=true) {
      const links = new Map();
      for (const work of papers.get(id) || []) {
        if (work.prior && !prior) continue;
        for (const other of work.authors) {
          if (other === id || !people.has(other)) continue;
          if (!links.has(other)) links.set(other, []);
          links.get(other).push(work);
        }
      }
      return links;
    }

    // Parcours en largeur, sans passer par une simple initiale ni réutiliser un article collectif.
    function path(start, end, prior=true, maxEdges=4) {
      if (start === end || !people.has(start) || !people.has(end)) return [];
      const visited = new Set([start]);
      const expanded = new Set();
      const queue = [{id:start, steps:[]}];
      for (const {id,steps} of queue) {
        if (steps.length >= maxEdges) break;
        for (const doc of papers.get(id) || []) {
          if ((doc.prior && !prior) || expanded.has(doc)) continue;
          expanded.add(doc);
          for (const next of doc.authors) {
            if (visited.has(next) || !people.has(next)) continue;
            visited.add(next);
            const route = [...steps, {from:id, to:next, doc}];
            if (next === end) return route;
            if (identity(people.get(next)) !== 'partial') queue.push({id:next, steps:route});
          }
        }
      }
      return [];
    }
    const partial = new Set(corpus.researchers.filter(r=>identity(r)==='partial').map(r=>r.id));
    // Deux sauts. Un intermédiaire très connecté apporte moins d'information.
    function introductions(start, prior=true) {
      const known = neighbours(start,prior), possible = new Map();
      for (const id of known.keys()) {
        if (partial.has(id)) continue;
        const second = neighbours(id,prior);
        const degree = [...second.keys()].filter(x=>!partial.has(x)).length;
        for (const target of second.keys()) {
          if (target===start || known.has(target) || partial.has(target)) continue;
          const item = possible.get(target) || {target,via:[],score:0};
          item.via.push(id);
          item.score+=1/degree;
          possible.set(target,item);
        }
      }
      return [...possible.values()].sort((a,b)=>b.score-a.score || a.target.localeCompare(b.target));
    }
    const disciplines = id => new Set((papers.get(id) || []).flatMap(doc=>doc.disciplines || []));
    return {period, archive, neighbours, path, partial, records, introductions, disciplines};
  }

  function semantic(corpus) {
    const index = corpus.semantic;
    if (!index) return null;
    const {size} = index;
    const bytes = atob(index.vectors);
    if (!size || bytes.length !== size * corpus.works.length) throw Error('Index vectoriel incompatible');
    const vectors = new Map();
    const buffer = new Int8Array(bytes.length);
    for (let i=0;i<bytes.length;i++) buffer[i]=bytes.charCodeAt(i);
    corpus.works.forEach((doc,i)=>{
      const values = buffer.subarray(i*size,(i+1)*size);
      let square = 0;
      for (let j=0;j<size;j++) square+=values[j]*values[j];
      vectors.set(doc.id,{values, norm:Math.sqrt(square) || 1});
    });
    function similarity(a,b) {
      const first=vectors.get(a.id), second=vectors.get(b.id);
      if (!first || !second) return 0;
      let dot=0;
      for (let i=0;i<size;i++) dot+=first.values[i]*second.values[i];
      return dot/(first.norm*second.norm);
    }
    function related(doc, eligible, count=5) {
      const scored = [];
      for (const other of corpus.works) {
        if (other === doc || !eligible(other)) continue;
        scored.push({doc:other, score:similarity(doc,other)});
      }
      return scored.sort((a,b)=>b.score-a.score).slice(0,count);
    }
    return {similarity, related};
  }
  const api = {graph, semantic, identity};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Discovery = api;
})(globalThis);
