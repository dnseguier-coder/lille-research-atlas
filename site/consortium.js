/* Recherche de contributions documentées dans l'index public de l'Atlas. */
(function (root) {
  const roles = [
    {fr: 'Recherche fondamentale', en: 'Basic research', request: /\b(fondamental\w*|basic research)\b/, evidence: /\b(in vitro|in vivo|murine|mouse model|modele murin|animal model|cell culture|culture cellulaire|molecular mechanism\w*)\b/},
    {fr: 'Recherche translationnelle', en: 'Translational research', request: /\b(translation\w*)\b/, evidence: /\b(translational|translationnel\w*|biomarker\w*|biomarqueur\w*|patient.derived|first.in.human)\b/},
    {fr: 'Recherche clinique', en: 'Clinical research', request: /\b(clinique\w*|clinical)\b/, evidence: /\b(clinical trial|essai clinique|randomized|randomised|cohort\w*|prospective study|retrospective study|patient.reported)\b/},
    {fr: 'Psychologie', en: 'Psychology', request: /\b(psycho|psycholog\w*)\b/, evidence: /\b(psycholog\w*|psychometr\w*|anxiet\w*|coping)\b/},
    {fr: 'Sociologie', en: 'Sociology', request: /\b(sociolog\w*|sciences sociales|social scien\w*)\b/, evidence: /\b(sociolog\w*|social inequalities|inegalites sociales|social stigma|stigmatisation|social determinants|determinants sociaux)\b/}
  ];
  function interpret(q, A) {
    const s = A.norm(q);
    if (!/\b(consortium|consortia|transdisciplina\w*|pluridisciplina\w*|multidisciplina\w*|interdisciplina\w*)\b/.test(s)) return null;
    const requested = roles.filter(role => role.request.test(s));
    const marker = /\b(?:sur(?: le theme de)?|consacre[e]? a|portant sur|focusing on|focused on|on|about)\s+/i.exec(s);
    let subject = marker ? q.slice(marker.index + marker[0].length) : '';
    subject = subject.split(/[,;.!?\n]|\s+(?:avec|int[ée]grant|incluant|associant|r[ée]unissant|en mobilisant|with|including|involving)\b/i)[0].trim();
    const topics = subject.split(/\s+(?:dans|chez|in)\s+/i)
      .map(t => t.trim().replace(/^(?:(?:les?|la|the)\s+|l['’])/i, ''))
      .filter(t => A.queryGroups(t).length);
    return {topics, requested};
  }

  function find(plan, idx, A, accepts, person) {
    const topics = plan.topics.map(label => {
      const phrase = /^(hyperactivite vesicale|vessie hyperactive|overactive bladder)$/i.test(A.norm(label))
        ? /\b(hyperactivite vesicale|vessie hyperactive|overactive bladder)\b/ : null;
      const groups = A.queryGroups(label);
      // One term group is sufficient to enumerate candidates for an AND query.
      const postingCount = group => group.reduce((sum, term) => sum + (idx.df.get(term) || 0), 0);
      const shortest = groups.reduce((best, group) => postingCount(group) < postingCount(best) ? group : best);
      const rarest = shortest.flatMap(term => idx.postings.get(term) || []);
      return {groups, phrase, rarest};
    });
    const candidates = new Set(topics.flatMap(t => t.rarest));
    const sections = plan.requested.map(role => ({role, hits: []}));
    for (const i of candidates) {
      const w = idx.docs[i];
      if (!accepts(w)) continue;
      const body = A.norm([w.title, ...(w.kw || []), w.abstract].join(' · ')).replace(/[-‐‑]/g, ' ');
      const matched = topics.flatMap((t,j) =>
        t.groups.every(g => g.some(word => w.tf.has(word))) && (!t.phrase || t.phrase.test(body)) ? [plan.topics[j]] : []);
      if (!matched.length) continue;
      const authors = w.authors.filter(person);
      if (!authors.length) continue;
      for (const section of sections) {
        const cue = body.match(section.role.evidence)?.[0];
        if (cue) section.hits.push({w, authors, matched, cue});
      }
    }
    for (const section of sections) {
      section.hits.sort((a,b) => b.matched.length - a.matched.length ||
        Number(A.norm(b.w.title).includes(b.cue)) - Number(A.norm(a.w.title).includes(a.cue)) ||
        (b.w.year || 0) - (a.w.year || 0) || a.w.title.localeCompare(b.w.title));
    }
    return sections;
  }
  const api = {interpret, find};
  if (typeof module !== 'undefined') module.exports = api;
  else root.AtlasConsortium = api;
})(globalThis);
