// Pure date utilities, shared by the popup and the injected detector.
(function (root) {
    const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
    const monthWord = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';
    const patterns = [
        new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(' + monthWord + ')\\.?[,]?\\s+(20\\d{2})\\b', 'gi'),
        new RegExp('\\b(' + monthWord + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+(20\\d{2})\\b', 'gi'),
        /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g,
        /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b/g
    ];
    function iso(y, m, d) {
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
            ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
    }
    function parseDates(text) {
        const results = [];
        patterns.forEach((pattern, kind) => {
            pattern.lastIndex = 0;
            for (const match of text.matchAll(pattern)) {
                let y, m, d, ambiguous = false;
                if (kind === 0) {
                    d = +match[1];
                    m = months[match[2].slice(0, 3).toLowerCase()];
                    y = +match[3];
                }
                if (kind === 1) {
                    m = months[match[1].slice(0, 3).toLowerCase()];
                    d = +match[2];
                    y = +match[3];
                }
                if (kind === 2) {
                    y = +match[1];
                    m = +match[2];
                    d = +match[3];
                }
                if (kind === 3) {
                    const a = +match[1], b = +match[2];
                    y = +match[3];
                    if (a <= 12 && b <= 12) {
                        ambiguous = true;
                        d = a;
                        m = b;
                    }
                    else if (a > 12 && a <= 31 && b <= 12) {
                        d = a;
                        m = b;
                    }
                    else if (b > 12 && b <= 31 && a <= 12) {
                        d = b;
                        m = a;
                    }
                    else
                        continue;
                }
                const date = iso(y, m, d);
                if (date)
                    results.push({ date, raw: match[0], index: match.index, ambiguous });
            }
        });
        return results.sort((a, b) => a.index - b.index);
    }
    root.DeadlineDates = { parseDates };
})(globalThis);
