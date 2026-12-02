// Executed only after the user clicks "Scan this page" in the popup.
(() => {
    const keywords = /(?:application\s+deadline|applications?\s+close|closing\s+date|deadline\s+for\s+applications?|apply\s+(?:by|before)|submission\s+deadline|applications?\s+must\s+be\s+(?:received|submitted)\s+by)/i;
    const negative = /(?:posted|published|interview\s+date|start\s+date|date\s+of\s+publication)/i;
    const lines = (document.body?.innerText || '').split(/\n+/).map(s => s.trim()).filter(Boolean).slice(0, 6000);
    const candidates = [];
    for (let i = 0; i < lines.length; i++) {
        if (!keywords.test(lines[i]))
            continue;
        const context = lines.slice(i, Math.min(i + 3, lines.length)).join(' ').slice(0, 350);
        for (const hit of DeadlineDates.parseDates(context)) {
            candidates.push({ date: hit.date, raw: hit.raw, ambiguous: hit.ambiguous, context, score: (negative.test(context) ? 0 : 10) + (hit.ambiguous ? -2 : 2), line: i });
        }
    }
    candidates.sort((a, b) => b.score - a.score || a.line - b.line);
    const unique = candidates.filter((c, i, arr) => arr.findIndex(x => x.date === c.date && x.ambiguous === c.ambiguous) === i);
    return {
        title: (document.querySelector('h1')?.innerText || document.title || '').trim().slice(0, 180),
        url: location.href,
        candidates: unique.slice(0, 8),
        requirements: DeadlineRequirements.extract(document.body?.innerText || "")
    };
})();
