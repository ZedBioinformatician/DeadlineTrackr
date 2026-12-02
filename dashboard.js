const $ = id => document.getElementById(id);
const templates = { job: ['Updated CV', 'Cover letter', 'Academic qualifications', 'References'], scholarship: ['Academic transcript', 'Personal statement', 'Recommendation letters', 'Research proposal'], custom: [] };
let opportunities = [];
function make(tag, cls, text) { const el = document.createElement(tag); if (cls)
    el.className = cls; if (text !== undefined)
    el.textContent = text; return el; }
function normalized(item) { return { ...item, status: item.status || 'Saved', checklist: Array.isArray(item.checklist) ? item.checklist : [] }; }
async function refresh() { const data = await chrome.storage.local.get('opportunities'); opportunities = (data.opportunities || []).map(normalized); render(); }
async function save() { await chrome.storage.local.set({ opportunities }); const result = await chrome.runtime.sendMessage({ type: 'SYNC_REMINDERS' }); if (!result?.ok)
    throw new Error(result?.error || 'Reminder sync failed'); }
async function update(id, fn) { const index = opportunities.findIndex(x => x.id === id); if (index < 0)
    return; fn(opportunities[index]); try {
    await save();
    $('feedback').textContent = 'Changes saved.';
    render();
}
catch (e) {
    $('feedback').textContent = 'Could not save: ' + e.message;
} }
function percent(item) { return item.checklist.length ? Math.round(item.checklist.filter(x => x.done).length / item.checklist.length * 100) : 0; }
function daysLeft(s) { if (!s)
    return null; const [y, m, d] = s.split('-').map(Number); return Math.ceil((new Date(y, m - 1, d).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000); }
function render() { const items = opportunities.filter(x => (x.title + ' ' + x.url).toLowerCase().includes($('search').value.toLowerCase()) && matchesFilter(x)); items.sort((a, b) => $('sort').value === 'newest' ? String(b.createdAt || '').localeCompare(String(a.createdAt || '')) : $('sort').value === 'readiness' ? percent(a) - percent(b) : String(a.deadline || '9999').localeCompare(String(b.deadline || '9999'))); const stats = [['Total', opportunities.length], ['Preparing', opportunities.filter(x => x.status === 'Preparing').length], ['Ready', opportunities.filter(x => x.status === 'Ready').length], ['Submitted', opportunities.filter(x => x.status === 'Submitted').length]]; $('stats').replaceChildren(...stats.map(([label, num]) => { const el = make('div', 'stat'); el.append(make('strong', '', String(num)), make('small', '', label)); return el; })); const list = $('list'); list.replaceChildren(); if (!items.length) {
    list.append(make('div', 'empty', 'No matching opportunities. Add an opportunity here or scan a webpage.'));
    return;
} for (const item of items)
    list.append(renderCard(item)); }
function renderCard(item) {
    const card = make('article', 'card');
    const head = make('div', 'card-head');
    const left = make('div');
    left.append(make('h2', '', item.title));
    const link = make('a', '', item.url);
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (validUrl(item.url) && item.url)
        left.append(link);
    else
        left.append(make('p', 'meta', 'Manually added · no source URL'));
    const remaining = daysLeft(item.deadline);
    left.append(make('p', 'meta', `Deadline: ${item.deadline || 'Not set'} · ${remaining === null ? 'No deadline' : remaining < 0 ? 'Overdue' : remaining === 0 ? 'Due today' : remaining + ' day(s) remaining'}`));
    head.append(left, make('span', 'badge' + (remaining < 0 && item.status !== 'Submitted' ? ' overdue' : ''), item.status));
    card.append(head);
    const summary = make('div', 'meta', `${item.checklist.filter(x => x.done).length} of ${item.checklist.length} requirements completed (${percent(item)}%)`);
    card.append(summary);
    const bar = make('div', 'progress');
    const fill = make('div');
    fill.style.width = percent(item) + '%';
    bar.append(fill);
    card.append(bar);
    const checklist = make('div');
    for (const task of item.checklist) {
        const row = make('div', 'check-row');
        const label = make('label');
        const check = make('input');
        check.type = 'checkbox';
        check.checked = !!task.done;
        check.addEventListener('change', () => update(item.id, x => { const t = x.checklist.find(t => t.id === task.id); if (t)
            t.done = check.checked; }));
        label.append(check, document.createTextNode(task.text));
        const remove = make('button', '', '×');
        remove.title = 'Remove requirement';
        remove.addEventListener('click', () => update(item.id, x => { x.checklist = x.checklist.filter(t => t.id !== task.id); }));
        row.append(label, remove);
        checklist.append(row);
    }
    card.append(checklist);
    const add = make('div', 'add-task');
    const input = make('input');
    input.placeholder = 'Add application requirement';
    input.maxLength = 160;
    const addBtn = make('button', 'primary', 'Add');
    const addTask = () => { const text = input.value.trim(); if (!text)
        return; update(item.id, x => x.checklist.push({ id: crypto.randomUUID(), text, done: false })); };
    addBtn.addEventListener('click', addTask);
    input.addEventListener('keydown', e => { if (e.key === 'Enter')
        addTask(); });
    add.append(input, addBtn);
    card.append(add);
    const tools = make('div', 'tools');
    const edit = make('button', '', 'Edit details');
    const template = make('button', '', 'Add template');
    const deleteBtn = make('button', 'danger', 'Delete');
    tools.append(edit, template, deleteBtn);
    card.append(tools);
    const editor = make('div', 'editor');
    editor.hidden = true;
    const fields = make('div', 'fields');
    const titleField = field('Title', 'text', item.title);
    const urlField = field('URL', 'url', item.url);
    const dateField = field('Deadline', 'date', item.deadline);
    const statusField = make('label', '', 'Application status');
    const statusSelect = make('select');
    for (const name of ['Saved', 'Preparing', 'Ready', 'Submitted']) {
        const opt = make('option', '', name);
        opt.value = name;
        statusSelect.append(opt);
    }
    statusSelect.value = item.status;
    statusField.append(statusSelect);
    const remindField = make('label', '', 'Reminder');
    const remindSelect = make('select');
    for (const [v, t] of [['none', 'No reminder'], ['0', 'On deadline day'], ['1', '1 day before'], ['3', '3 days before'], ['7', '7 days before']]) {
        const opt = make('option', '', t);
        opt.value = v;
        remindSelect.append(opt);
    }
    remindSelect.value = item.reminderDays === undefined ? 'none' : String(item.reminderDays);
    remindField.append(remindSelect);
    fields.append(titleField.label, urlField.label, dateField.label, statusField, remindField);
    editor.append(fields, make('p', 'hint', 'Submitted applications do not receive deadline reminders. Reminders run at 9:00 AM local time.'));
    const saveBtn = make('button', 'primary', 'Save changes');
    saveBtn.addEventListener('click', () => { if (!titleField.input.value.trim() || !dateField.input.value || !validUrl(urlField.input.value)) {
        alert('Enter a title, deadline and optional valid http(s) URL.');
        return;
    } update(item.id, x => { x.title = titleField.input.value.trim(); x.url = urlField.input.value; x.deadline = dateField.input.value; x.status = statusSelect.value; x.reminderDays = remindSelect.value; }); });
    editor.append(saveBtn);
    card.append(editor);
    edit.addEventListener('click', () => { editor.hidden = !editor.hidden; });
    template.addEventListener('click', () => { const selector = make('select'); for (const [value, label] of [['', 'Choose template'], ['job', 'Job application'], ['scholarship', 'Scholarship']]) {
        const o = make('option', '', label);
        o.value = value;
        selector.append(o);
    } selector.addEventListener('change', () => { const chosen = templates[selector.value] || []; if (chosen.length)
        update(item.id, x => { const existing = new Set(x.checklist.map(t => t.text.toLowerCase())); for (const text of chosen)
            if (!existing.has(text.toLowerCase()))
                x.checklist.push({ id: crypto.randomUUID(), text, done: false }); }); }); template.replaceWith(selector); });
    deleteBtn.addEventListener('click', async () => { if (!confirm(`Delete "${item.title}"?`))
        return; opportunities = opportunities.filter(x => x.id !== item.id); try {
        await save();
        render();
    }
    catch (e) {
        $('feedback').textContent = e.message;
    } });
    return card;
}
function field(name, type, value) { const label = make('label', '', name); const input = make('input'); input.type = type; input.value = value || ''; label.append(input); return { label, input }; }
$('search').addEventListener('input', render);
$('filter').addEventListener('change', render);
refresh();
function validUrl(s) { if (!s)
    return true; try {
    return ['http:', 'https:'].includes(new URL(s).protocol);
}
catch {
    return false;
} }
function matchesFilter(x) { const f = $('filter').value, d = daysLeft(x.deadline); return f === 'all' || x.status === f || (x.status !== 'Submitted' && d !== null && (f === 'upcoming' && d >= 0 && d <= 7 || f === 'overdue' && d < 0)); }
$('sort').addEventListener('change', render);
$('manual').onclick = () => { $('manual-form').hidden = false; $('manual-title').focus(); };
$('cancel-manual').onclick = () => { $('manual-form').hidden = true; };
$('manual-form').onsubmit = async (e) => { e.preventDefault(); const title = $('manual-title').value.trim(), url = $('manual-url').value.trim(); if (!title || !validUrl(url)) {
    $('feedback').textContent = 'Enter a title and optional HTTP(S) URL.';
    return;
} try {
    await refresh();
    opportunities.unshift({ id: crypto.randomUUID(), title, url, deadline: $('manual-date').value, reminderDays: $('manual-reminder').value, status: 'Saved', checklist: [], createdAt: new Date().toISOString() });
    await save();
    $('feedback').textContent = 'Opportunity saved.';
}
catch (e) {
    $('feedback').textContent = e.message;
}
finally {
    $('manual-form').reset();
    $('manual-form').hidden = true;
    await refresh();
} };
$('export').onclick = async () => { const { opportunities = [], reminderRecords = {} } = await chrome.storage.local.get(['opportunities', 'reminderRecords']); const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'DeadlineTrackr', version: 1, opportunities, reminderRecords }, null, 2)], { type: 'application/json' })); const a = make('a'); a.href = url; a.download = 'DeadlineTrackr-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
function validDate(s) { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s))
    return false; const d = new Date(s + 'T00:00:00Z'); return Number.isFinite(+d) && d.toISOString().slice(0, 10) === s; }
function parseBackup(data) { if (data?.format !== 'DeadlineTrackr' || data.version !== 1 || !Array.isArray(data.opportunities))
    throw Error('Unsupported backup format.'); const seen = new Set(); return data.opportunities.map(x => { if (!x || typeof x.id !== 'string' || !x.id || seen.has(x.id) || typeof x.title !== 'string' || !x.title.trim() || typeof x.url !== 'string' || !validUrl(x.url) || !validDate(x.deadline))
    throw Error('Invalid or duplicate opportunity in backup.'); seen.add(x.id); const item = normalized(x); if (!['Saved', 'Preparing', 'Ready', 'Submitted'].includes(item.status) || !['none', '0', '1', '3', '7'].includes(String(item.reminderDays ?? 'none')) || !item.checklist.every(t => t && typeof t.id === 'string' && typeof t.text === 'string' && typeof t.done === 'boolean'))
    throw Error('Invalid checklist or reminder settings.'); return { id: item.id, title: item.title, url: item.url, deadline: item.deadline, status: item.status, reminderDays: String(item.reminderDays ?? 'none'), checklist: item.checklist.map(t => ({ id: t.id, text: t.text, done: t.done })), createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString() }; }); }
$('import').onclick = () => $('backup-file').click();
$('backup-file').onchange = async (e) => { try {
    const file = e.target.files[0];
    if (!file)
        return;
    if (file.size > 5 * 1024 * 1024)
        throw Error('Backup exceeds 5 MB.');
    const data = JSON.parse(await file.text()), incoming = parseBackup(data);
    await refresh();
    const ids = new Set(opportunities.map(x => x.id)), added = incoming.filter(x => !ids.has(x.id));
    if (!confirm(`Import ${added.length} new opportunities? Existing entries will be kept. Outstanding reminders may be triggered.`))
        return;
    const { reminderRecords = {} } = await chrome.storage.local.get('reminderRecords');
    for (const x of added) {
        const r = data.reminderRecords?.[x.id];
        if (r && Number.isFinite(r.when) && Number.isFinite(r.deliveredAt))
            reminderRecords[x.id] = { when: r.when, deliveredAt: r.deliveredAt };
    }
    await chrome.storage.local.set({ reminderRecords, opportunities: [...opportunities, ...added] });
    const result = await chrome.runtime.sendMessage({ type: 'SYNC_REMINDERS' });
    $('feedback').textContent = `Imported ${added.length}; skipped ${incoming.length - added.length} existing entries.` + (result?.ok ? '' : ' Reminder sync needs attention.');
    await refresh();
}
catch (err) {
    $('feedback').textContent = 'Import failed: ' + err.message;
}
finally {
    e.target.value = '';
} };
