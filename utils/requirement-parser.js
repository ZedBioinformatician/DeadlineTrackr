// Local, conservative extraction of application materials from visible page text.
(() => {
    const rules = [
        [/\b(?:cv|curriculum vitae|r[eé]sum[eé])\b/i, 'CV / résumé'],
        [/\bcover(?:ing)? letter\b/i, 'Cover letter'],
        [/\b(?:academic|educational) qualifications\b|\bproof of (?:current )?studies\b/i, 'Academic qualifications'],
        [/\b(?:academic )?transcripts?\b/i, 'Academic transcripts'],
        [/\bportfolio\b/i, 'Project portfolio'],
        [/\bgithub\b|\bproject links\b/i, 'GitHub profile or project links'],
        [/\b(?:references|referees)\b/i, 'References'],
        [/\b(?:recommendation|reference) letters?\b/i, 'Recommendation letters'],
        [/\bpersonal statement\b/i, 'Personal statement'],
        [/\bresearch proposal\b/i, 'Research proposal'],
        [/\b(?:national id|identity card|passport copy)\b/i, 'Identification document'],
        [/\bapplication form\b/i, 'Application form']
    ];
    function extract(text) {
        const lines = String(text).split(/\n+/).map(x => x.trim()).filter(Boolean);
        const found = new Map();
        let remaining = 0;
        for (const line of lines.slice(0, 6000)) {
            if (/^(?:how to apply|application (?:requirements|procedure|documents)|required documents|documents to submit)\s*[:.]?$/i.test(line)) {
                remaining = 20;
                continue;
            }
            if (/^(?:deadline|application deadline|closing date|location|benefits|responsibilities|job duties|eligibility|contact)\s*[:.]?/i.test(line))
                remaining = 0;
            const explicit = /\b(?:submit|attach|provide|send|include|upload)\b/i.test(line);
            if (explicit)
                remaining = 12;
            if (!remaining)
                continue;
            remaining--;
            for (const [pattern, base] of rules) {
                if (!pattern.test(line))
                    continue;
                let label = base;
                if (base === 'CV / résumé' && /\bupdated\b/i.test(line))
                    label = 'Updated CV';
                if (base === 'Academic qualifications' && /proof of (?:current )?studies/i.test(line))
                    label = 'Academic qualifications or proof of studies';
                const optional = /\b(?:optional|if available|if applicable|where applicable)\b/i.test(line);
                const prior = found.get(base);
                if (!prior || (prior.optional && !optional))
                    found.set(base, { text: label, optional, source: line.slice(0, 350) });
            }
        }
        return [...found.values()];
    }
    globalThis.DeadlineRequirements = { extract };
})();
