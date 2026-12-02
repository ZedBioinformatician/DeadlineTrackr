const PREFIX = 'deadline:', ICON = 'icons/icon128.png', TEST = 'test-alarm', WATCH = 'reminder-watch';
let queue = Promise.resolve();
function run(fn) { const p = queue.then(fn); queue = p.catch(console.error); return p; }
function times(item) { const [y, m, d] = String(item.deadline).split('-').map(Number); return { when: new Date(y, m - 1, d - Number(item.reminderDays), 9).getTime(), end: new Date(y, m - 1, d + 1).getTime() }; }
async function sync() {
    const { opportunities = [], reminderRecords = {} } = await chrome.storage.local.get(['opportunities', 'reminderRecords']);
    const records = {}, wanted = new Set(), errors = [];
    for (const item of opportunities) {
        const name = PREFIX + item.id;
        const { when, end } = times(item);
        const old = reminderRecords[item.id];
        const r = old?.when === when ? { ...old } : { when };
        records[item.id] = r;
        try {
            if (item.status === 'Submitted' || !['0', '1', '3', '7'].includes(String(item.reminderDays)) || !Number.isFinite(when)) {
                r.status = 'Disabled';
                continue;
            }
            if (r.deliveredAt) {
                r.status = 'Notification created';
                continue;
            }
            if (Date.now() >= end) {
                r.status = 'Expired without confirmed delivery';
                continue;
            }
            if (Date.now() >= when) {
                const missing = (item.checklist || []).filter(x => !x.done).map(x => x.text);
                await chrome.notifications.create('opportunity:' + item.id, { type: 'basic', iconUrl: ICON, title: Date.now() - when > 60000 ? 'DeadlineTrackr missed reminder' : 'DeadlineTrackr reminder', message: `${item.title} — deadline: ${item.deadline}. ${missing.length ? `Outstanding: ${missing.slice(0, 2).join(', ')}` : 'Check your application.'}`, priority: 2 });
                r.deliveredAt = Date.now();
                r.status = 'Notification created';
                await chrome.storage.local.set({ reminderRecords: { ...reminderRecords, ...records } });
            }
            else {
                wanted.add(name);
                const alarm = await chrome.alarms.get(name);
                if (!alarm || Math.abs(alarm.scheduledTime - when) > 1000)
                    await chrome.alarms.create(name, { when });
                if (!await chrome.alarms.get(name))
                    throw Error('Alarm not found after creation');
                r.status = 'Scheduled';
            }
        }
        catch (e) {
            r.status = 'Error: ' + e.message;
            errors.push(item.title + ': ' + e.message);
        }
    }
    for (const a of await chrome.alarms.getAll())
        if (a.name.startsWith(PREFIX) && !wanted.has(a.name))
            await chrome.alarms.clear(a.name);
    await chrome.storage.local.set({ reminderRecords: records });
    if (!await chrome.alarms.get(WATCH))
        await chrome.alarms.create(WATCH, { periodInMinutes: 5 });
    return { ok: !errors.length, error: errors.join('; '), records };
}
async function testDue() { const { testRecord } = await chrome.storage.local.get('testRecord'); if (!testRecord || testRecord.status !== 'Scheduled')
    return; if (Date.now() < testRecord.when) {
    if (!await chrome.alarms.get(TEST))
        await chrome.alarms.create(TEST, { when: testRecord.when });
    return;
} try {
    await chrome.notifications.create('test-scheduled', { type: 'basic', iconUrl: ICON, title: 'DeadlineTrackr scheduled test', message: 'Your scheduled alarm fired successfully.', priority: 2 });
    await chrome.storage.local.set({ testRecord: { ...testRecord, status: 'Notification created', deliveredAt: Date.now() } });
}
catch (e) {
    await chrome.storage.local.set({ testRecord: { ...testRecord, status: 'Error: ' + e.message } });
} }
async function reconcile() { await testDue(); return sync(); }
chrome.runtime.onInstalled.addListener(() => run(reconcile));
chrome.runtime.onStartup.addListener(() => run(reconcile));
chrome.alarms.onAlarm.addListener(() => run(reconcile));
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.opportunities)
    run(reconcile); });
chrome.notifications.onClicked.addListener(async (id) => { if (!id.startsWith('opportunity:'))
    return; const { opportunities = [] } = await chrome.storage.local.get('opportunities'); const item = opportunities.find(x => x.id === id.slice(12)); if (item && /^https?:\/\//.test(item.url))
    await chrome.tabs.create({ url: item.url }); await chrome.notifications.clear(id); });
chrome.runtime.onMessage.addListener((msg, sender, reply) => { const actions = { SYNC_REMINDERS: reconcile, DIAGNOSTICS: async () => { const result = await reconcile(); return { ...result, ...await chrome.storage.local.get('testRecord'), permission: await chrome.notifications.getPermissionLevel() }; }, TEST_ALARM: async () => { const when = Date.now() + 60000; await chrome.alarms.create(TEST, { when }); if (!await chrome.alarms.get(TEST))
        throw Error('Test alarm not created'); await chrome.storage.local.set({ testRecord: { when, status: 'Scheduled' } }); return { ok: true, when }; }, TEST_NOTIFICATION: async () => { await chrome.notifications.create('test:' + Date.now(), { type: 'basic', iconUrl: ICON, title: 'DeadlineTrackr test alert', message: 'Instant notification test.', priority: 2 }); return { ok: true }; } }; if (!actions[msg?.type])
    return; run(actions[msg.type]).then(reply, e => reply({ ok: false, error: e.message })); return true; });
