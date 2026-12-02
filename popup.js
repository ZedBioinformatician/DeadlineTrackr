const $ = id => document.getElementById(id);
const say = text => { $('message').textContent = text; };
let matches = [];
let requirementRows = [];
function showRequirements(items) {
    const panel = $("requirements-list");
    panel.replaceChildren();
    requirementRows = [];
    for (const item of items) {
        const row = document.createElement("div");
        row.className = "requirement-row";
        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = !item.optional;
        check.setAttribute("aria-label", "Include " + item.text);
        const field = document.createElement("input");
        field.value = item.text + (item.optional ? " (optional)" : "");
        field.maxLength = 160;
        field.setAttribute("aria-label", "Requirement text");
        row.title = item.source || "";
        row.append(check, field);
        panel.append(row);
        requirementRows.push({ check, field });
    }
    $("requirements-note").textContent = items.length ? "Review suggestions. Optional items are unchecked by default." : "No recognized documents found. Add requirements in the dashboard.";
}
function selectedRequirements() {
    const seen = new Set();
    return requirementRows.filter(r => r.check.checked).map(r => r.field.value.trim()).filter(t => { const key = t.toLowerCase(); if (!key || seen.has(key))
        return false; seen.add(key); return true; }).map(text => ({ id: crypto.randomUUID(), text, done: false }));
}
function localReminderTime(deadline, days) {
    const [y, m, d] = deadline.split('-').map(Number);
    const date = new Date(y, m - 1, d - Number(days), 9, 0, 0, 0);
    return date;
}
function previewReminder() {
    const value = $('reminder').value;
    if (!$('deadline').value || value === 'none') {
        $('reminder-preview').textContent = value === 'none' ? 'No notification will be scheduled.' : 'Choose a deadline to preview the alert.';
        return;
    }
    const when = localReminderTime($('deadline').value, value);
    const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(when);
    $('reminder-preview').textContent = when.getTime() <= Date.now() ? `Reminder time (${fmt}) has already passed; a catch-up alert may be sent if the deadline is still current.` : `Alert scheduled for ${fmt} (local time).`;
}
$('deadline').addEventListener('change', previewReminder);
$('reminder').addEventListener('change', previewReminder);
function showForm(info) {
    $('form').hidden = false;
    $('title').value = info.title || '';
    $('url').value = info.url || '';
    matches = info.candidates || [];
    showRequirements(info.requirements || []);
    $('deadline').value = matches[0]?.date || '';
    const panel = $('matches');
    panel.replaceChildren();
    panel.hidden = !matches.length;
    if (matches.length) {
        const note = document.createElement('div');
        note.textContent = matches.some(m => m.ambiguous) ? 'Some dates are ambiguous. Verify the day and month before saving.' : 'Detected date candidates — verify against the advert:';
        panel.append(note);
        matches.forEach(m => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = m.raw + (m.ambiguous ? ' (ambiguous)' : '');
            b.addEventListener('click', () => { $('deadline').value = m.date; previewReminder(); });
            panel.append(b);
        });
    }
    previewReminder();
    say(matches.length ? `Found ${matches.length} possible deadline(s). Confirm the correct date.` : 'No deadline detected. Enter it manually.');
}
$('scan').addEventListener('click', async () => {
    $('scan').disabled = true;
    say('Scanning the current page…');
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id || !/^https?:\/\//.test(tab.url || ''))
            throw new Error('Open a regular http/https webpage first.');
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['utils/date-parser.js', 'utils/requirement-parser.js'] });
        const results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content/deadline-detector.js'] });
        showForm(results[0]?.result || {});
    }
    catch (e) {
        say(`Cannot scan this page: ${e.message}`);
    }
    finally {
        $('scan').disabled = false;
    }
});
$('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = { id: crypto.randomUUID(), title: $('title').value.trim(), url: $('url').value, deadline: $('deadline').value, reminderDays: $('reminder').value, createdAt: new Date().toISOString(), status: 'Saved', checklist: selectedRequirements() };
    if (!item.title || !item.deadline)
        return;
    const { opportunities = [] } = await chrome.storage.local.get('opportunities');
    await chrome.storage.local.set({ opportunities: [item, ...opportunities] });
    try {
        const result = await chrome.runtime.sendMessage({ type: 'SYNC_REMINDERS' });
        const record = result.records?.[item.id];
        say(result.ok ? 'Opportunity saved. ' + (record?.status || 'No reminder') : 'Opportunity saved, but reminder sync failed: ' + result.error);
    }
    catch (e) {
        say('Opportunity saved, but reminder verification failed: ' + e.message);
    }
    $('form').hidden = true;
    renderSaved();
});
async function renderSaved() {
    const { opportunities = [] } = await chrome.storage.local.get('opportunities');
    $('count').textContent = opportunities.length;
    const list = $('saved-list');
    list.replaceChildren();
    if (!opportunities.length) {
        const p = document.createElement('p');
        p.className = 'empty';
        p.textContent = 'Nothing saved yet.';
        list.append(p);
        return;
    }
    opportunities.slice(0, 8).forEach(item => {
        const div = document.createElement('div');
        div.className = 'item';
        const a = document.createElement('a');
        a.textContent = item.title;
        a.href = item.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const small = document.createElement('small');
        small.textContent = `Deadline: ${item.deadline}`;
        const readiness = document.createElement('small');
        readiness.textContent = `Status: ${item.status || 'Saved'} · ${(item.checklist || []).filter(t => t.done).length}/${(item.checklist || []).length} requirements`;
        const reminder = document.createElement('small');
        reminder.className = 'reminder';
        reminder.textContent = item.reminderDays === undefined ? 'No reminder (saved in v0.1)' : item.reminderDays === 'none' ? 'No reminder' : `Reminder: ${Number(item.reminderDays) === 0 ? 'deadline day' : item.reminderDays + ' day(s) before'} at 9:00 AM`;
        const del = document.createElement('button');
        del.textContent = 'Delete';
        del.addEventListener('click', async () => {
            const { opportunities: current = [] } = await chrome.storage.local.get('opportunities');
            await chrome.storage.local.set({ opportunities: current.filter(x => x.id !== item.id) });
            await chrome.runtime.sendMessage({ type: 'SYNC_REMINDERS' });
            renderSaved();
        });
        if (!item.url) {
            a.removeAttribute("href");
        }
        div.append(a, small, readiness, reminder, del);
        list.append(div);
    });
}
renderSaved();
$('test-notification').addEventListener('click', async () => {
    try {
        const result = await chrome.runtime.sendMessage({ type: 'TEST_NOTIFICATION' });
        if (!result.ok)
            throw Error(result.error);
        say('Test notification requested. Check your desktop notifications.');
    }
    catch (e) {
        say('Could not create test notification: ' + e.message);
    }
});
$('dashboard').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') }));
async function diagnostics() { try {
    const r = await chrome.runtime.sendMessage({ type: 'DIAGNOSTICS' });
    const { opportunities = [] } = await chrome.storage.local.get('opportunities');
    const fmt = t => Number.isFinite(t) ? new Date(t).toLocaleString() : '—';
    $('diagnostic-output').textContent = ['Notification permission: ' + (r.permission || 'Unknown'), r.testRecord ? 'Test: ' + r.testRecord.status + ' | due ' + fmt(r.testRecord.when) + (r.testRecord.deliveredAt ? ' | created ' + fmt(r.testRecord.deliveredAt) : '') : 'No scheduled test yet', ...opportunities.map(x => { const a = r.records?.[x.id]; return x.title + '\n' + (a?.status || 'Unknown') + (Number.isFinite(a?.when) ? ' | due ' + fmt(a.when) : '') + (a?.deliveredAt ? ' | created ' + fmt(a.deliveredAt) : ''); }), r.ok ? '' : 'Sync error: ' + r.error].filter(Boolean).join('\n\n');
}
catch (e) {
    $('diagnostic-output').textContent = e.message;
} }
$('diagnostics').addEventListener('click', diagnostics);
$('test-alarm').addEventListener('click', async () => { try {
    const r = await chrome.runtime.sendMessage({ type: 'TEST_ALARM' });
    if (!r.ok)
        throw Error(r.error);
    say('Test alarm scheduled for ' + new Date(r.when).toLocaleTimeString() + '. Close the popup and wait.');
    await diagnostics();
}
catch (e) {
    say(e.message);
} });
chrome.storage.onChanged.addListener((c, a) => { if (a === 'local' && c.testRecord)
    diagnostics(); });
