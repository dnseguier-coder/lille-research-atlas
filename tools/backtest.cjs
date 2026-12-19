/* Test rétrospectif hors ligne du classement des introductions, HAL uniquement. */
const fs = require('node:fs');
const path = require('node:path');
const D = require('../site/discovery');

function dataset(folder, years, excluded=new Set()) {
  const papers = [], keys = new Set(), names = new Set();
  for (const year of years) {
    const file = path.join(folder, 'hal-'+year+'.json');
    for (const [id,doi,authors] of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      const key = doi ? doi.toLowerCase().replace(/^https?:\/\/(dx\.)?doi.org\//,'') : '';
      if (excluded.has(id) || (key && excluded.has(key))) continue;
      keys.add(id);
      if (key) keys.add(key);
      const full = authors.map(a=>a[0]).filter(Boolean);
      const distinct = new Set(full);
      if (distinct.size!==full.length || distinct.size<2) continue;
      papers.push({id,authors:full});
      for (const name of full) names.add(name);
    }
  }
  const researchers = [...names].map(name=>({id:name,name}));
  return {keys, researchers, network:D.graph({researchers, works:papers, meta:{years}})};
}

function evaluate(folder,k=5) {
  const past = dataset(folder,[2020,2021,2022]);
  const future = dataset(folder,[2023,2024],past.keys);
  const known = new Map(past.researchers.map(r=>[r.id,past.network.neighbours(r.id)]));
  const popular = [...known.keys()].sort((a,b)=>known.get(b).size-known.get(a).size || a.localeCompare(b));
  const result = {profiles:known.size, eligible:0, laterNewLink:0, hits:0, baselineHits:0, localDegreeHits:0, expectedRandomHits:0};
  for (const [id,previous] of known) {
    const candidates = past.network.introductions(id);
    const leads = candidates.slice(0,k);
    if (leads.length<k) continue;
    result.eligible++;
    const truth = new Set([...future.network.neighbours(id).keys()].filter(x=>known.has(x) && !previous.has(x)));
    if (!truth.size) continue;
    result.laterNewLink++;
    if (leads.some(r=>truth.has(r.target))) result.hits++;
    const nearby = candidates.map(r=>r.target);
    nearby.sort((a,b)=>known.get(b).size-known.get(a).size || a.localeCompare(b));
    if (nearby.slice(0,k).some(x=>truth.has(x))) result.localDegreeHits++;
    const missed = nearby.filter(x=>!truth.has(x)).length;
    let noHit = 1;
    for (let i=0;i<k;i++) noHit*=Math.max(0,missed-i)/(nearby.length-i);
    result.expectedRandomHits+=1-noHit;
    const baseline = [];
    for (const other of popular) {
      if (other!==id && !previous.has(other)) baseline.push(other);
      if (baseline.length===k) break;
    }
    if (baseline.some(x=>truth.has(x))) result.baselineHits++;
  }
  return result;
}
if (require.main===module) console.log(evaluate(process.argv[2]));
module.exports = {evaluate};
