/* Repérage exploratoire d’expressions récurrentes, sans liste de thèmes préalable. */
(function(root) {
  'use strict';
  const skip = new Set((
    'les des une dans pour avec par que aux sur chez analyse analyses comparaison etude etudes '+
    'cas role effet effets impact propos resultats donnees entre partir premiers '+
    'approche application evaluation place contexte interet face revue vers autour leurs cette '+
    'lille france francais francaise comment peut plus comme sans apres avant sous premier nouveaux '+
    'new using for from into within and the our among through with without after before toward towards '+
    'versus results assessment analysis analyses associated association effects effect impact study studies '+
    'case cases report reports trial data based role review systematic literature meta retrospective '+
    'prospective patients patient french france risk factors novel method methods approach approaches '+
    'evaluation development implications application applications multicenter multicentre population '+
    'randomized randomised clinical cohort controlled center centre group single large international '+
    'letter editorial author authors reply commentary correction erratum abstract conference update '+
    'protocol preliminary comparison comparative follow cross sectional evidence long term real reply review'
  ).split(/\s+/));

  function pairs(title) {
    const words = title.replace(/[^a-z0-9\s-]+/g,' / ').split(/[\s-]+/);
    const found = new Set();
    let left;
    for (const word of words) {
      if (!/^[a-z][a-z0-9]{2,}$/.test(word) || skip.has(word)) { left=null; continue; }
      if (left && left!==word) found.add(left+' '+word);
      left=word;
    }
    return found;
  }

  function detect(records, years, width, accepts, title, matches) {
    const early = new Set(years.slice(0,width)), late = new Set(years.slice(-width));
    const totals = new Map(years.map(year=>[year,0]));
    const hits = new Map();
    for (const record of records) {
      if (!accepts(record)) continue;
      const year = record[0];
      totals.set(year,totals.get(year)+1);
      if ((!early.has(year) && !late.has(year)) || !matches(record)) continue;
      for (const term of pairs(title(record))) {
        if (!hits.has(term)) hits.set(term,[]);
        hits.get(term).push(record);
      }
    }
    const volume = period => [...period].reduce((n,y)=>n+totals.get(y),0);
    if ([...early,...late].some(y=>!totals.get(y))) return [];
    const start = volume(early), end = volume(late);
    const signals = [];
    for (const [label, rows] of hits) {
      if (rows.length<12) continue;
      const recent = rows.filter(r=>late.has(r[0]));
      if (recent.length<12 || new Set(recent.map(r=>r[0])).size<Math.min(width,2)) continue;
      const change = recent.length/end - (rows.length-recent.length)/start;
      if (change>0) signals.push({label,change});
    }
    const best = signals.sort((a,b)=>b.change-a.change || a.label.localeCompare(b.label)).slice(0,20);
    const chosen = new Map(best.map(({label})=>[label,new Set()]));
    for (const [term,selected] of chosen) for (const record of hits.get(term)) selected.add(record);
    if (years.length>2*width) {
      for (const record of records) {
        if (early.has(record[0]) || late.has(record[0]) || !accepts(record) || !matches(record)) continue;
        for (const term of pairs(title(record))) chosen.get(term)?.add(record);
      }
    }
    return best.map(({label})=>({label,match:r=>chosen.get(label).has(r)}));
  }

  if (typeof module!=='undefined' && module.exports) module.exports={pairs,detect};
  else root.AtlasSignals={detect};
})(globalThis);
