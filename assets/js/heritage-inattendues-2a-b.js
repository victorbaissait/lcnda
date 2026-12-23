/* LCNDA — 💡 Idées inattendues, suite (lot « a ») : les écrans 2/2, chargés à la demande (après heritage-inattendues-2a.js).
 *  ☎️ Répondeur des souvenirs — les voix du 🎧 Mur des voix (Trésors) rangées par thème et par personne ; « 🎲 un souvenir au hasard ».
 *  💬 Messages d'un proche disparu — import d'une sauvegarde XML des messages d'un téléphone ou d'une conversation exportée en texte ;
 *     bulles, recherche, livre à imprimer (« 📐 Améliorer dans l'atelier de mise en page »). 🔒 Confidentiels : jamais en ligne, jamais
 *     dans un export, jamais en consultation ni pour un invité du réseau.
 *  📨 Boîtes mail .mbox — lues PAR MORCEAUX dans le navigateur (4 Mo à la fois : une boîte de plusieurs Go ne remplit pas la mémoire) ;
 *     on coche les messages à garder, on les relie aux fiches ; un message peut aussi passer par « 📧 Ranger un mail reçu ». 🔒 Confidentiels.
 *  🔗 Signets par ancêtre — « 🔎 Vérifier » seulement sur un clic (le serveur demande la page une fois, adresse publique seulement).
 *  ⏰ Réveil et horloge de la famille — réveils, carillon des heures, anniversaire du jour lu à voix haute ; SEULEMENT pendant que l'app
 *     est ouverte ; notification du système si on l'a permise.
 *  🖼️ Écran de veille de la famille — les photos et les anecdotes des ancêtres en plein écran quand rien ne bouge (les données du
 *     mode simple, app-mode-simple.js) ; jamais une personne confidentielle ; les vivants seulement si tu le décides (jamais en consultation). */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const I = ext.i2a, H = I.h, C = () => window.LCNDA_I2A_CORE;
    const {A, UI, T, esc, RO, GUEST, toast, undo, roStop, box, adv, dlg, pickPersons, idsOf, openPerson, ws, here, head, empty, spin, lang} = H;
    const pages = I.pages;
    const get = (op, q = {}) => A().api('i2a', {op, ...q});
    const post = async (op, body = {}) => { const r = await A().api('i2a_write', {}, {method: 'POST', body: {op, ...body}}); return r?.result ?? r ?? {}; };
    const prefs = () => ext.i2aPrefs?.get() || {}, setPrefs = (k, o) => ext.i2aPrefs?.set(k, o);
    const dt = ts => { if (!ts) return ''; try { const d = new Date(ts.length <= 10 ? ts + 'T12:00:00' : ts); return d.toLocaleString(lang(), {day: 'numeric', month: 'long', year: 'numeric', ...(ts.length > 10 ? {hour: '2-digit', minute: '2-digit'} : {})}); } catch (_) { return ts; } };
    const confNotice = () => `<p class="i2a-conf">🔒 ${esc(T('Confidentiel : jamais en ligne, jamais dans un export ; caché en consultation et pour les invités du réseau.'))}</p>`;

    /* ═════════ ☎️ Répondeur des souvenirs ═════════ */
    const RP = {theme: '', person: 0};
    pages.i2a_repondeur = async (token) => {
        const w = ws(); if (!w) return;
        const hd = head('☎️ Le répondeur des souvenirs', 'Les voix de la famille rangées par thème (la guerre, l’école, les recettes, les fêtes…) et par personne. Les enregistrements viennent du 🎧 Mur des voix.');
        w.innerHTML = `<div class="i2a-host"><section class="page i2a-page i2a-rep">${hd}${spin('Lecture…')}</section></div>`; const hostEl = w.firstElementChild;
        const TT = ext.tresors?.T; let list = [], themes = {}, tree = null;
        try { if (TT && ext.L21b?.voiceSources) { ({list} = await ext.L21b.voiceSources(TT)); tree = await TT.tree(); } themes = await ext.voixThemes.load(); } catch (e) { toast(e.message, 'error'); }
        if (!here('i2a_repondeur', token)) return;
        // en consultation, l'arbre ne contient ni vivants ni confidentiels : leurs voix ne sont pas montrées
        list = list.filter(x => !x.person_id || tree?.byId?.get(x.person_id));
        const draw = () => {
            const shown = list.filter(x => (!RP.theme || (themes[x.key] || []).includes(RP.theme)) && (!RP.person || x.person_id === RP.person));
            const count = k => list.filter(x => (themes[x.key] || []).includes(k)).length;
            const people = [...new Set(list.map(x => x.person_id).filter(Boolean))].map(id => tree.byId.get(id)).filter(Boolean);
            hostEl.innerHTML = `<section class="page i2a-page i2a-rep">${hd}
                ${list.length ? `<div class="i2a-rep-big"><button type="button" class="button" data-i2a-rand>🎲 ${esc(T('Écouter un souvenir au hasard'))}</button>${RP.theme || RP.person ? ` <small class="muted">${esc(T('parmi les {n} choisis', {n: shown.length}))}</small>` : ''}</div>
                <div class="ui-filters" role="group" aria-label="${esc(T('Thème'))}"><button type="button" data-i2a-th="" class="${!RP.theme ? 'is-active' : ''}">${esc(T('Tous'))} (${list.length})</button>${ext.voixThemes.THEMES.filter(([k]) => count(k)).map(([k]) => `<button type="button" data-i2a-th="${k}" class="${RP.theme === k ? 'is-active' : ''}" aria-pressed="${RP.theme === k}">${esc(ext.voixThemes.label(k))} (${count(k)})</button>`).join('')}</div>
                ${people.length ? `<label class="i2a-inline">👤 ${esc(T('Personne'))} <select data-i2a-pers><option value="0">${esc(T('Toutes'))}</option>${people.map(p => `<option value="${p.id}"${RP.person === p.id ? ' selected' : ''}>${esc(TT.name(p))}</option>`).join('')}</select></label>` : ''}
                ${shown.length ? `<ul class="i2a-rep-list">${shown.map(x => { const p = x.person_id ? tree.byId.get(x.person_id) : null; return `<li data-vo="${esc(x.key)}"><b>${esc(x.title)}</b>${p ? ` · <button type="button" class="link-button" data-i2a-person="${p.id}">${esc(TT.name(p))}</button>` : ''}<audio controls preload="none" src="media/${encodeURIComponent(x.m.filename)}"></audio>
                    <span class="i2a-chips">${(themes[x.key] || []).map(k => `<span class="i2a-chip">${esc(ext.voixThemes.label(k))}</span>`).join('')}${RO() ? '' : `<button type="button" class="h-tr-link" data-i2a-vo-th="${esc(x.key)}">🏷 ${esc(T('Thèmes'))}</button>`}</span></li>`; }).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucune voix dans ce thème : range les enregistrements avec « 🏷 Thèmes ».'))}`}`
                : empty('Pas encore de voix. Ajoute des enregistrements dans ✨ Trésors → 🎧 Le mur des voix, puis range-les par thème ici.', '☎️')}
                <p><button type="button" class="button small secondary" data-i2a-wall>🎧 ${esc(T('Ouvrir le mur des voix'))}</button></p></section>`;
        };
        draw();
        hostEl.addEventListener('click', async e => {
            const th = e.target.closest('[data-i2a-th]'); if (th) { RP.theme = th.dataset.i2aTh; return draw(); }
            if (e.target.closest('[data-i2a-wall]')) return ext.tresors?.open?.('mur-des-voix');
            const pe = e.target.closest('[data-i2a-person]'); if (pe) return openPerson(pe.dataset.i2aPerson);
            if (e.target.closest('[data-i2a-rand]')) { const au = [...hostEl.querySelectorAll('.i2a-rep-list audio')]; if (!au.length) return; au.forEach(a => a.pause()); const a = au[Math.floor(Math.random() * au.length)]; a.closest('li').scrollIntoView({block: 'center', behavior: 'smooth'}); a.closest('li').classList.add('is-now'); a.currentTime = 0; a.play().catch(() => {}); return; }
            const b = e.target.closest('[data-i2a-vo-th]'); if (b) themeDialog(b.dataset.i2aVoTh, async () => { themes = await ext.voixThemes.load(); draw(); });
        });
        hostEl.addEventListener('change', e => { if (e.target.matches('[data-i2a-pers]')) { RP.person = Number(e.target.value) || 0; draw(); } });
    };
    /** 🏷 les thèmes d'une voix : cases à cocher + un thème à soi */
    async function themeDialog(key, after) {
        if (roStop()) return;
        const all = await ext.voixThemes.load(), mine = all[key] || [], extra = mine.filter(k => !ext.voixThemes.THEMES.some(t => t[0] === k));
        dlg({eyebrow: T('☎️ RÉPONDEUR DES SOUVENIRS'), title: T('Les thèmes de cet enregistrement'), submitLabel: T('Enregistrer'), body: `<div class="i2a-checks">${ext.voixThemes.THEMES.map(([k]) => `<label class="i2a-check"><input type="checkbox" name="th" value="${k}"${mine.includes(k) ? ' checked' : ''}> ${esc(ext.voixThemes.label(k))}</label>`).join('')}</div>
            <label>${esc(T('Un autre thème (facultatif)'))}<input name="other" maxlength="30" value="${esc(extra.join(' '))}" placeholder="${esc(T('la ferme'))}"></label>`,
        onSubmit: async form => {
            const th = [...form.querySelectorAll('[name=th]:checked')].map(i => i.value); const o = form.elements.other.value.trim(); if (o) th.push(o.replace(/,/g, ' '));
            const r = await post('voice_themes', {vkey: key, themes: th}); if (after) after();
            undo(T('Thèmes enregistrés.'), () => post('voice_themes', {vkey: key, themes: r.before}), after);
        }});
    }

    /* ═════════ 💬 Messages d'un proche disparu ═════════ */
    const M = {threads: [], cur: null, q: ''};
    pages.i2a_messages = async (token, go = {}) => {
        const w = ws(); if (!w) return;
        const hd = head('💬 Les messages d’un proche disparu', 'Garder ses SMS et ses conversations : une sauvegarde des messages du téléphone (fichier XML) ou une conversation exportée en texte. Affichage en bulles, recherche, un livre à imprimer.');
        if (RO()) { w.innerHTML = `<section class="page i2a-page">${hd}${UI().notice ? UI().notice('info', T('🔒 Les messages sont confidentiels : ils ne se montrent pas en consultation ni sur un autre appareil.')) : ''}</section>`; return; }
        w.innerHTML = `<section class="page i2a-page i2a-msg">${hd}${spin('Lecture…')}</section>`;
        try { M.threads = (await get('threads')).threads || []; } catch (e) { return toast(e.message, 'error'); }
        if (!here('i2a_messages', token)) return;
        if (go.thread) return openThread(Number(go.thread));
        drawThreads();
    };
    function drawThreads() {
        const w = ws(); M.cur = null;
        w.innerHTML = `<section class="page i2a-page i2a-msg">${head('💬 Les messages d’un proche disparu', 'Garder ses SMS et ses conversations : une sauvegarde des messages du téléphone (fichier XML) ou une conversation exportée en texte. Affichage en bulles, recherche, un livre à imprimer.', [`<button type="button" class="button" data-i2a-mimp>⤒ ${esc(T('Importer des messages'))}</button>`])}
            ${confNotice()}
            ${M.threads.length ? `<ul class="i2a-threads">${M.threads.map(t => `<li><button type="button" class="i2a-thread" data-i2a-topen="${t.id}"><b>💬 ${esc(t.title)}</b><small>${esc(T('{n} messages', {n: t.n}))} · ${esc(dt((t.first || '').slice(0, 10)))} → ${esc(dt((t.last || '').slice(0, 10)))}</small>${t.person ? `<small>👤 ${esc(t.person)}</small>` : ''}</button></li>`).join('')}</ul>`
                : empty('Pas encore de conversation. Sur le téléphone, une application de sauvegarde des SMS donne un fichier XML ; une messagerie peut « exporter la discussion » en texte (sans les médias). Importe ce fichier ici.', '💬')}</section>`;
        w.querySelector('.i2a-msg').addEventListener('click', e => {
            if (e.target.closest('[data-i2a-mimp]')) return importDialog();
            const o = e.target.closest('[data-i2a-topen]'); if (o) openThread(Number(o.dataset.i2aTopen));
        });
    }
    function importDialog() {
        if (roStop()) return;
        dlg({eyebrow: T('💬 MESSAGES D’UN PROCHE'), title: T('Importer des messages'), submitLabel: T('Lire', {ctx: 'texte'}), body: `<div class="i2a-choices">${box('how', 'file', 'Un fichier (XML ou texte)', 'la sauvegarde du téléphone, ou l’export d’une conversation', '', true)}${box('how', 'paste', 'Coller le texte', 'pour une courte conversation', 'les longues conversations sont plus sûres en fichier', false)}</div>
            <label data-i2a-f>${esc(T('Le fichier'))}<input type="file" name="file" accept=".xml,.txt,text/xml,text/plain"></label><label data-i2a-p hidden>${esc(T('Le texte de la conversation'))}<textarea name="text" rows="8" placeholder="12/03/2021, 14:05 - Jeanne MAZAUD: …"></textarea></label>${confNotice()}`,
        onOpen: d => d.addEventListener('change', e => { if (e.target.name === 'how') { d.querySelector('[data-i2a-f]').hidden = e.target.value !== 'file'; d.querySelector('[data-i2a-p]').hidden = e.target.value !== 'paste'; } }),
        onSubmit: async form => {
            let text = ''; const how = form.querySelector('[name=how]:checked')?.value;
            if (how === 'file') { const f = form.elements.file.files[0]; if (!f) { UI().fail?.(form.elements.file, T('Choisis le fichier.')); return false; } if (f.size > 200 * 1048576) { UI().fail?.(form.elements.file, T('Ce fichier est trop gros (200 Mo au plus).')); return false; } text = (window.LCNDA_SHEET?.decodeBytes ? window.LCNDA_SHEET.decodeBytes(await f.arrayBuffer()).text : await f.text()); }
            else text = form.elements.text.value;
            let found;
            try { found = /^\s*(<\?xml|<smses|<sms\b)/i.test(text) ? {kind: 'xml', threads: C().parseSmsXml(text)} : {kind: 'text', chat: C().parseChatText(text)}; }
            catch (e) { UI().fail?.(how === 'file' ? form.elements.file : form.elements.text, T(e.message)); return false; }
            if (found.kind === 'xml' && !found.threads.length) { UI().fail?.(form.elements.file, T('Aucun message dans ce fichier.')); return false; }
            setTimeout(() => chooseDialog(found), 0);
        }});
    }
    function chooseDialog(found) {
        const xml = found.kind === 'xml';
        const opts = xml ? found.threads.slice(0, 200).map((t, i) => box('pick', String(i), `${t.name || t.address} (${T('{n} messages', {n: t.messages.length})})`, `${dt((t.messages[0]?.ts || '').slice(0, 10))} → ${dt((t.messages.at(-1)?.ts || '').slice(0, 10))}`, '', i === 0)).join('')
            : found.chat.participants.map((p, i) => box('me', p.name, p.name, T('{n} messages', {n: p.n}), '', i === found.chat.participants.length - 1)).join('');
        dlg({eyebrow: T('💬 MESSAGES D’UN PROCHE'), title: xml ? T('Quelle conversation garder ?') : T('Qui es-tu dans cette conversation ?'), submitLabel: T('Garder'), body: `<div class="i2a-choices i2a-scroll">${opts}</div>
            <label>${esc(T('Le titre'))}<input name="title" maxlength="160" value="${esc(xml ? T('Messages de {n}', {n: found.threads[0].name || found.threads[0].address}) : T('Conversation avec {n}', {n: found.chat.participants[0]?.name || ''}))}"></label>
            <div><span class="pk-lab">${esc(T('Le proche (facultatif)'))}</span>${pickPersons('person', [], false)}</div>${confNotice()}`,
        onSubmit: async form => {
            let messages, me = '';
            if (xml) { const t = found.threads[Number(form.querySelector('[name=pick]:checked')?.value) || 0]; messages = t.messages.map(m => ({ts: m.ts, sender: m.me ? T('Moi') : (t.name || t.address), me: m.me, body: m.body})); me = T('Moi'); }
            else { me = form.querySelector('[name=me]:checked')?.value || ''; messages = found.chat.messages.map(m => ({ts: m.ts, sender: m.sender, me: m.sender === me, body: m.body, kind: m.kind})); }
            const r = await post('thread_import', {title: form.elements.title.value, person_id: Number(form.elements.person.value) || 0, source: found.kind, me, messages});
            M.threads = (await get('threads')).threads || []; toast(T('{n} messages gardés.', {n: r.n}), 'success'); openThread(r.id);
        }});
    }
    async function openThread(id) {
        let d; try { d = await get('thread', {id}); } catch (e) { toast(e.message, 'error'); return drawThreads(); }
        M.cur = d; M.q = ''; drawThread();
    }
    function bubbles(msgs, q = '') {
        let day = ''; const hl = s => { const e = esc(s); if (!q) return e.replace(/\n/g, '<br>'); const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); return e.replace(re, m => `<mark>${m}</mark>`).replace(/\n/g, '<br>'); };
        return msgs.map(m => { const dd = (m.ts || '').slice(0, 10); const sep = dd && dd !== day ? `<li class="i2a-day">${esc(dt(dd))}</li>` : ''; day = dd || day;
            return sep + (m.kind === 'system' ? `<li class="i2a-sys">${esc(m.body)}</li>` : `<li class="i2a-bub${m.me ? ' is-me' : ''}">${m.me ? '' : `<b>${esc(m.sender)}</b>`}<span>${hl(m.body)}</span><small>${esc((m.ts || '').slice(11, 16))}</small></li>`); }).join('');
    }
    function drawThread() {
        const w = ws(), t = M.cur.thread, q = M.q.trim().toLowerCase(), msgs = M.cur.messages.filter(m => !q || `${m.body} ${m.sender}`.toLowerCase().includes(q));
        w.innerHTML = `<section class="page i2a-page i2a-msg">${head(`💬 ${t.title}`, t.person ? T('Avec {n}', {n: t.person}) : '', [`<button type="button" class="button secondary" data-i2a-tback>← ${esc(T('Les conversations'))}</button>`])}
            <div class="i2a-bar"><input type="search" data-i2a-tq value="${esc(M.q)}" placeholder="${esc(T('Chercher dans les messages…'))}" aria-label="${esc(T('Chercher dans les messages'))}"><span class="muted">${esc(T('{n} messages', {n: msgs.length}))}</span>
                <button type="button" class="button small secondary" data-i2a-tprint>🖨 ${esc(T('Livre à imprimer'))}</button><button type="button" class="button small secondary" data-i2a-tlayout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>
                <button type="button" class="button small secondary" data-i2a-tedit>✎ ${esc(T('Renommer'))}</button><button type="button" class="button small secondary" data-i2a-tdel aria-label="${esc(T('Retirer'))}">🗑</button></div>
            ${confNotice()}<ol class="i2a-bubbles">${bubbles(msgs, q)}</ol></section>`;
        const page = w.querySelector('.i2a-msg');
        page.addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-tback]')) return drawThreads();
            if (e.target.closest('[data-i2a-tprint]')) return ext.i36a?.printDoc ? ext.i36a.printDoc(t.title, `<p class="muted">${esc(t.person || '')}</p>${M.cur.messages.map(m => `<p><b>${esc(m.me ? T('Moi') : m.sender)}</b> <span class="muted">${esc(dt(m.ts))}</span><br>${esc(m.body).replace(/\n/g, '<br>')}</p>`).join('')}`) : toast(T('La fenêtre « Imprimer » n’est pas chargée.'), 'error');
            if (e.target.closest('[data-i2a-tlayout]')) return ext.i36a?.toLayout ? ext.i36a.toLayout(t.title, null, M.cur.messages.filter(m => m.kind !== 'system').map(m => `${m.me ? T('Moi') : m.sender} (${dt(m.ts)}) : ${m.body}`)) : toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
            if (e.target.closest('[data-i2a-tedit]')) return dlg({eyebrow: T('💬 MESSAGES D’UN PROCHE'), title: T('Renommer la conversation'), submitLabel: T('Enregistrer'), body: `<label>${esc(T('Le titre'))}<input name="title" maxlength="160" value="${esc(t.title)}"></label><div><span class="pk-lab">${esc(T('Le proche (facultatif)'))}</span>${pickPersons('person', t.person_id ? [t.person_id] : [], false)}</div>`,
                onSubmit: async form => { const r = await post('thread_save', {id: t.id, title: form.elements.title.value, person_id: Number(form.elements.person.value) || 0}); await openThread(t.id); undo(T('Conversation renommée.'), () => post('thread_save', r.before), () => openThread(t.id)); }});
            if (e.target.closest('[data-i2a-tdel]')) { await post('remove', {what: 'thread', id: t.id}); M.threads = (await get('threads')).threads || []; drawThreads(); undo(T('Conversation retirée.'), () => post('restore', {what: 'thread', id: t.id}), async () => { M.threads = (await get('threads')).threads || []; drawThreads(); }); }
        });
        page.querySelector('[data-i2a-tq]').addEventListener('input', e => { M.q = e.target.value; clearTimeout(drawThread.t); drawThread.t = setTimeout(() => { drawThread(); const i = ws().querySelector('[data-i2a-tq]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
    }

    /* ═════════ 📨 Boîtes mail .mbox ═════════ */
    const MB = {mails: [], q: '', scan: null};
    const CHUNK = 4 * 1048576;
    pages.i2a_mbox = async (token) => {
        const w = ws(); if (!w) return;
        const hd = head('📨 Boîtes mail entières (.mbox)', 'Ranger une boîte mail complète : on choisit les messages à garder et on les relie aux fiches. (Un mail seul, .eml ou .msg : « 📧 Ranger un mail reçu ».)');
        if (RO()) { w.innerHTML = `<section class="page i2a-page">${hd}${UI().notice ? UI().notice('info', T('🔒 Les mails gardés sont confidentiels : ils ne se montrent pas en consultation ni sur un autre appareil.')) : ''}</section>`; return; }
        w.innerHTML = `<section class="page i2a-page i2a-mbox">${hd}${spin('Lecture…')}</section>`;
        try { MB.mails = (await get('mails')).mails || []; } catch (e) { return toast(e.message, 'error'); }
        if (!here('i2a_mbox', token)) return;
        MB.scan ? drawScan() : drawMails();
    };
    function drawMails() {
        const w = ws(), q = MB.q.trim().toLowerCase(), list = MB.mails.filter(m => !q || `${m.subject} ${m.from} ${m.body}`.toLowerCase().includes(q));
        w.innerHTML = `<section class="page i2a-page i2a-mbox">${head('📨 Boîtes mail entières (.mbox)', 'Ranger une boîte mail complète : on choisit les messages à garder et on les relie aux fiches. (Un mail seul, .eml ou .msg : « 📧 Ranger un mail reçu ».)', [`<label class="button"><input type="file" accept=".mbox,.mbx,.mbs,application/mbox,text/plain" data-i2a-mbfile hidden>⤒ ${esc(T('Ouvrir une boîte .mbox'))}</label>`])}
            ${confNotice()}
            ${MB.mails.length ? `<div class="i2a-bar"><input type="search" data-i2a-mq value="${esc(MB.q)}" placeholder="${esc(T('Chercher dans les mails gardés…'))}" aria-label="${esc(T('Chercher dans les mails gardés'))}"><span class="muted">${esc(T('{n} mails gardés', {n: list.length}))}</span></div>
                <ul class="i2a-mails">${list.slice(0, 500).map(m => `<li><details><summary><b>${esc(m.subject || T('(sans objet)'))}</b> <small class="muted">${esc(m.from)} · ${esc(dt(m.date))}</small>${m.persons.map(p => ` <span class="i2a-chip">👤 ${esc(p.name)}</span>`).join('')}</summary>
                    <pre class="i2a-mailbody">${esc(m.body)}</pre><p class="i2a-acts"><button type="button" class="button small secondary" data-i2a-mlink="${m.id}">👤 ${esc(T('Relier aux fiches'))}</button> <button type="button" class="button small secondary" data-i2a-mdel="${m.id}">🗑 ${esc(T('Retirer'))}</button></p></details></li>`).join('')}</ul>`
                : empty('Pas encore de mail gardé. Une messagerie sait exporter un dossier entier en .mbox (souvent : clic droit sur le dossier, « Exporter »). Ouvre ce fichier ici : rien n’est gardé tant que tu n’as pas coché.', '📨')}</section>`;
        const page = w.querySelector('.i2a-mbox');
        page.querySelector('[data-i2a-mbfile]').addEventListener('change', e => { const f = e.target.files[0]; if (f) scanMbox(f); });
        page.querySelector('[data-i2a-mq]')?.addEventListener('input', e => { MB.q = e.target.value; clearTimeout(drawMails.t); drawMails.t = setTimeout(() => { drawMails(); const i = ws().querySelector('[data-i2a-mq]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
        page.addEventListener('click', async e => {
            const l = e.target.closest('[data-i2a-mlink]'); if (l) { const m = MB.mails.find(x => x.id === Number(l.dataset.i2aMlink)); return dlg({eyebrow: T('📨 BOÎTES MAIL'), title: T('Relier aux fiches'), submitLabel: T('Enregistrer'), body: pickPersons('persons', m.persons.map(p => p.id)),
                onSubmit: async form => { const r = await post('mail_link', {id: m.id, person_ids: idsOf(form.elements.persons.value)}); MB.mails = (await get('mails')).mails || []; drawMails(); undo(T('Mail relié.'), () => post('mail_link', {id: m.id, person_ids: r.before}), async () => { MB.mails = (await get('mails')).mails || []; drawMails(); }); }}); }
            const d = e.target.closest('[data-i2a-mdel]'); if (d) { const id = Number(d.dataset.i2aMdel); await post('remove', {what: 'mail', id}); MB.mails = (await get('mails')).mails || []; drawMails(); undo(T('Mail retiré.'), () => post('restore', {what: 'mail', id}), async () => { MB.mails = (await get('mails')).mails || []; drawMails(); }); }
        });
    }
    const decodeW = s => { try { return window.LCNDA_MAIL?.decodeWords ? window.LCNDA_MAIL.decodeWords(s) : s; } catch (_) { return s; } };
    async function scanMbox(file) {
        MB.scan = {file, msgs: [], done: 0, total: file.size, stop: false, checked: new Set(), q: '', finished: false};
        drawScan();
        const sp = C().mboxSplitter(); let pos = 0;
        while (pos < file.size && !MB.scan?.stop) {
            const buf = new Uint8Array(await file.slice(pos, pos + CHUNK).arrayBuffer()); sp.push(buf); pos += buf.length;
            if (!MB.scan) return; MB.scan.done = pos; MB.scan.count = sp.count; progress();
            await new Promise(r => setTimeout(r, 0));
        }
        if (!MB.scan) return;
        MB.scan.msgs = sp.end().map((m, i) => ({i, start: m.start, end: m.end, ...C().mailHead(m.head, decodeW)})); MB.scan.finished = true;
        if (!MB.scan.msgs.length) { MB.scan = null; toast(T('Aucun message trouvé : ce fichier n’est pas une boîte .mbox.'), 'error'); return drawMails(); }
        drawScan();
    }
    const progress = () => { const p = ws()?.querySelector('[data-i2a-prog]'); if (!p || !MB.scan) return; const pc = Math.round(MB.scan.done / Math.max(1, MB.scan.total) * 100); p.querySelector('i').style.width = pc + '%'; p.querySelector('span').textContent = T('{p} % lus · {n} messages trouvés', {p: pc, n: MB.scan.count || 0}); };
    function drawScan() {
        const w = ws(), S = MB.scan; if (!S) return drawMails();
        const q = S.q.trim().toLowerCase(), list = S.msgs.filter(m => !q || `${m.subject} ${m.from} ${m.to}`.toLowerCase().includes(q));
        w.innerHTML = `<section class="page i2a-page i2a-mbox">${head(`📨 ${S.file.name}`, T('Coche les messages à garder. Rien n’est gardé avant « 💾 Garder les messages cochés ».'), [`<button type="button" class="button secondary" data-i2a-scancel>✕ ${esc(T('Fermer la boîte'))}</button>`])}
            ${S.finished ? `<div class="i2a-bar"><input type="search" data-i2a-sq value="${esc(S.q)}" placeholder="${esc(T('Chercher (objet, expéditeur)…'))}" aria-label="${esc(T('Chercher'))}"><button type="button" class="button small secondary" data-i2a-sall>☑ ${esc(T('Cocher ce qui est affiché'))}</button><button type="button" class="button small secondary" data-i2a-snone>☐ ${esc(T('Tout décocher'))}</button><b data-i2a-scount>${esc(T('{n} cochés', {n: S.checked.size}))}</b></div>
                <div class="i2a-keep"><span class="pk-lab">${esc(T('Relier les mails gardés à (facultatif)'))}</span>${pickPersons('mbpersons', [])}<button type="button" class="button" data-i2a-skeep>💾 ${esc(T('Garder les messages cochés'))}</button></div>${confNotice()}
                <ul class="i2a-scan">${list.slice(0, 2000).map(m => `<li><label><input type="checkbox" data-i2a-sck="${m.i}"${S.checked.has(m.i) ? ' checked' : ''}> <b>${esc(m.subject || T('(sans objet)'))}</b> <small class="muted">${esc(m.from)} · ${esc(m.date)}</small></label> <button type="button" class="h-tr-link" data-i2a-sone="${m.i}">📧 ${esc(T('Ranger ce mail'))}</button></li>`).join('')}</ul>${list.length > 2000 ? `<p class="muted">${esc(T('Les 2 000 premiers sont affichés : cherche pour trouver les autres.'))}</p>` : ''}`
                : `<div class="i2a-prog" data-i2a-prog><i></i><span></span></div><p><button type="button" class="button small secondary" data-i2a-sstop>⏹ ${esc(T('Arrêter la lecture'))}</button></p>`}</section>`;
        progress();
        const page = w.querySelector('.i2a-mbox');
        page.addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-scancel]')) { MB.scan = null; return drawMails(); }
            if (e.target.closest('[data-i2a-sstop]')) { S.stop = true; return; }
            if (e.target.closest('[data-i2a-sall]')) { list.forEach(m => S.checked.add(m.i)); return drawScan(); }
            if (e.target.closest('[data-i2a-snone]')) { S.checked.clear(); return drawScan(); }
            const one = e.target.closest('[data-i2a-sone]'); if (one) { const m = S.msgs[Number(one.dataset.i2aSone)]; const bytes = await msgBytes(S.file, m); return ext.rangerMail?.openFile ? ext.rangerMail.openFile(new File([bytes], 'message.eml', {type: 'message/rfc822'})) : toast(T('« Ranger un mail reçu » n’est pas disponible.'), 'error'); }
            if (e.target.closest('[data-i2a-skeep]')) return keepChecked(page);
        });
        page.addEventListener('change', e => { const c = e.target.closest('[data-i2a-sck]'); if (c) { const i = Number(c.dataset.i2aSck); if (c.checked) S.checked.add(i); else S.checked.delete(i); const b = page.querySelector('[data-i2a-scount]'); if (b) b.textContent = T('{n} cochés', {n: S.checked.size}); } });
        page.querySelector('[data-i2a-sq]')?.addEventListener('input', e => { S.q = e.target.value; clearTimeout(drawScan.t); drawScan.t = setTimeout(() => { drawScan(); const i = ws().querySelector('[data-i2a-sq]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
    }
    async function msgBytes(file, m) {
        const b = new Uint8Array(await file.slice(m.start, m.end).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
        s = C().mboxMessageText(s); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 255; return out;
    }
    async function keepChecked(page) {
        const S = MB.scan; if (!S.checked.size) return toast(T('Coche d’abord les messages à garder.'), 'error');
        if (!window.LCNDA_MAIL?.parseEml) return toast(T('La lecture des mails n’est pas chargée.'), 'error');
        const pids = idsOf(page.querySelector('[name=mbpersons]')?.value), chosen = [...S.checked].sort((a, b) => a - b).map(i => S.msgs[i]), ids = []; let dup = 0;
        for (let k = 0; k < chosen.length; k += 100) {
            const batch = [];
            for (const m of chosen.slice(k, k + 100)) { let p; try { p = window.LCNDA_MAIL.parseEml(await msgBytes(S.file, m)); } catch (_) { continue; } batch.push({from: window.LCNDA_MAIL.addrText(p.from) || m.from, to: p.to, subject: p.subject || m.subject, date: p.date?.iso ? `${p.date.iso}${p.date.time ? ' ' + p.date.time : ''}` : m.date, body: p.text}); }
            if (batch.length) { const r = await post('mails_import', {box: S.file.name, mails: batch, person_ids: pids}); ids.push(...(r.ids || [])); dup += r.dup || 0; }
        }
        MB.scan = null; MB.mails = (await get('mails')).mails || []; drawMails();
        undo(T('{n} mails gardés.', {n: ids.length}) + (dup ? ' ' + T('({n} déjà gardés)', {n: dup}) : ''), () => post('remove', {what: 'mail', ids}), async () => { MB.mails = (await get('mails')).mails || []; drawMails(); });
    }

    /* ═════════ 🔗 Signets par ancêtre ═════════ */
    const host = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch (_) { return u; } };
    pages.i2a_signets = async (token, go = {}) => {
        const w = ws(); if (!w) return;
        const hd = () => head('🔗 Signets par ancêtre', 'Les liens web utiles (une page d’archives, un article, un registre en ligne) rangés sur la fiche de chaque ancêtre, avec une note. « 🔎 Vérifier » demande la page une fois, seulement quand tu cliques.', RO() ? [] : [`<button type="button" class="button" data-i2a-badd2>＋ ${esc(T('Ajouter un signet'))}</button>`]);
        w.innerHTML = `<div class="i2a-host"><section class="page i2a-page i2a-bm">${hd()}${spin('Lecture…')}</section></div>`; const hostEl = w.firstElementChild;
        let list = []; try { list = (await get('bookmarks', go.person ? {person: go.person} : {})).bookmarks || []; } catch (e) { return toast(e.message, 'error'); }
        if (!here('i2a_signets', token)) return;
        const draw = () => {
            const by = new Map(); list.forEach(b => { if (!by.has(b.person_id)) by.set(b.person_id, {name: b.person, items: []}); by.get(b.person_id).items.push(b); });
            const st = b => (b.ok === 1 ? `<span class="i2a-ok">✓ ${esc(T('répond'))}</span>` : b.ok === 0 ? `<span class="i2a-bad">⚠ ${esc(b.status ? T('ne répond plus ({c})', {c: b.status}) : b.error || T('ne répond plus'))}</span>` : b.ok === 2 ? `<span class="muted">? ${esc(T('le site refuse les vérifications'))}</span>` : `<span class="muted">${esc(T('pas vérifié'))}</span>`);
            hostEl.innerHTML = `<section class="page i2a-page i2a-bm">${hd()}${go.person ? `<p><button type="button" class="link-button" data-i2a-ball>${esc(T('← Tous les signets'))}</button></p>` : ''}
                ${list.length ? [...by].map(([pid, g]) => `<h3 class="i2a-gh"><button type="button" class="link-button" data-i2a-person="${pid}">👤 ${esc(g.name)}</button></h3><ul class="i2a-bm-list">${g.items.map(b => `<li><b>${esc(b.title || host(b.url))}</b> <small class="muted">${esc(b.url)}</small> ${st(b)}${b.final_url ? `<br><small class="i2a-bad">${esc(T('A déménagé : {u}', {u: b.final_url}))}</small>` : ''}${b.note ? `<p>${esc(b.note)}</p>` : ''}
                    ${RO() ? '' : `<p class="i2a-acts"><a class="button small secondary" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer nofollow">↗ ${esc(T('Ouvrir'))}</a> <button type="button" class="button small secondary" data-i2a-bcheck="${b.id}">🔎 ${esc(T('Vérifier'))}</button> <button type="button" class="button small secondary" data-i2a-bedit2="${b.id}">✎</button> <button type="button" class="button small secondary" data-i2a-bdel2="${b.id}" aria-label="${esc(T('Retirer'))}">🗑</button></p>`}</li>`).join('')}</ul>`).join('')
                    : empty('Pas encore de signet. Sur la fiche d’un ancêtre, « 🔗 Signets » → « ＋ Ajouter un signet ».', '🔗')}</section>`;
        };
        draw();
        const reload = async () => { list = (await get('bookmarks', go.person ? {person: go.person} : {})).bookmarks || []; draw(); };
        hostEl.addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-ball]')) return ext.i2aOpen('i2a_signets');
            if (e.target.closest('[data-i2a-badd2]')) return bmDialog({person_id: go.person || 0, after: reload});
            const pe = e.target.closest('[data-i2a-person]'); if (pe) return openPerson(pe.dataset.i2aPerson);
            const ed = e.target.closest('[data-i2a-bedit2]'); if (ed) return bmDialog({...list.find(b => b.id === Number(ed.dataset.i2aBedit2)), after: reload});
            const ck = e.target.closest('[data-i2a-bcheck]'); if (ck && !roStop()) { ck.disabled = true; ck.textContent = T('Vérification…'); try { await post('bm_check', {id: Number(ck.dataset.i2aBcheck)}); } catch (err) { toast(err.message, 'error'); } return reload(); }
            const d = e.target.closest('[data-i2a-bdel2]'); if (d && !roStop()) { const id = Number(d.dataset.i2aBdel2); await post('remove', {what: 'bm', id}); await reload(); undo(T('Signet retiré.'), () => post('restore', {what: 'bm', id}), reload); }
        });
    };
    function bmDialog(o = {}) {
        if (roStop()) return;
        dlg({eyebrow: T('🔗 SIGNETS'), title: o.id ? T('Modifier le signet') : T('Ajouter un signet'), submitLabel: T('Enregistrer'), body: `<div class="form-grid">
            ${o.id ? '' : `<div class="span-2"><span class="pk-lab">${esc(T('La personne'))}</span>${pickPersons('person', o.person_id ? [o.person_id] : [], false)}</div>`}
            <label class="span-2">${esc(T('L’adresse'))}<input name="url" type="url" required maxlength="2000" value="${esc(o.url || '')}" placeholder="https://archives.exemple.fr/registre/1880"></label>
            <label class="span-2">${esc(T('Le nom (facultatif)'))}<input name="title" maxlength="200" value="${esc(o.title || '')}" placeholder="${esc(T('Registre des naissances de Valombre, 1880'))}"></label>
            <label class="span-2">${esc(T('Une note (facultatif)'))}<textarea name="note" rows="3" maxlength="4000">${esc(o.note || '')}</textarea></label></div>
            <p class="muted small">🔎 ${esc(T('Rien n’est vérifié tout seul : « 🔎 Vérifier » demande la page une fois, quand tu cliques.'))}</p>`,
        onSubmit: async form => {
            const pid = o.id ? o.person_id : Number(form.elements.person.value) || 0;
            if (!o.id && !pid) { UI().fail?.(form.elements.person, T('Choisis la personne.')); return false; }
            const r = await post('bm_save', {id: o.id || 0, person_id: pid, url: form.elements.url.value, title: form.elements.title.value, note: form.elements.note.value});
            if (o.after) await o.after();
            if (r.before) undo(T('Signet modifié.'), () => post('bm_save', r.before), o.after); else undo(T('Signet ajouté.'), () => post('remove', {what: 'bm', id: r.id}), o.after);
        }});
    }

    /* ═════════ ⏰ Réveil et horloge de la famille ═════════ */
    const DAYS = [[1, 'lundi'], [2, 'mardi'], [3, 'mercredi'], [4, 'jeudi'], [5, 'vendredi'], [6, 'samedi'], [0, 'dimanche']];
    const rv = () => ({alarms: [], chime: {on: false, from: '08:00', to: '21:00', sound: {kind: 'beep'}}, birthday: {on: false, time: '09:00', living: false}, notify: false, ...(prefs().reveil || {})});
    const saveRv = o => { setPrefs('reveil', o); };
    let voicesP = null;
    const voices = async () => { if (!voicesP) voicesP = (async () => { const TT = ext.tresors?.T; if (!TT || !ext.L21b?.voiceSources) return []; try { return (await ext.L21b.voiceSources(TT)).list || []; } catch (_) { return []; } })(); return voicesP; };
    let musicP = null;
    const music = async () => { if (!musicP) musicP = A().api('musique', {op: 'library'}).then(r => r?.tracks || []).catch(() => []); return musicP; };
    const soundLabel = s => (s?.kind === 'voice' ? `🎙 ${s.title || T('une voix de la famille')}` : s?.kind === 'music' ? `🎵 ${s.title || T('un morceau')}` : s?.kind === 'tts' ? `🗣 « ${s.text || ''} »` : `🔔 ${T('une petite sonnerie')}`);
    pages.i2a_reveil = async (token) => {
        const w = ws(); if (!w) return;
        w.innerHTML = '<div class="i2a-host"></div>'; const hostEl = w.firstElementChild;
        const draw = async () => {
            const r = rv(), nx = C().nextAlarm(r.alarms), tz = Intl.DateTimeFormat().resolvedOptions().timeZone, Hz = ext.horloges;
            const clock = Hz?.clockSvg && Hz?.partsAt ? Hz.clockSvg(Hz.partsAt(tz), {}) : '';
            const bd = await birthdays({});
            if (!here('i2a_reveil', token)) return;
            hostEl.innerHTML = `<section class="page i2a-page i2a-rv">${head('⏰ Réveil et horloge de la famille', 'Un réveil ou un carillon qui joue la voix d’un proche ou un air de la famille, et une horloge qui annonce l’anniversaire du jour.')}
                <p class="i2a-warn">⚠ ${esc(T('Cela marche seulement pendant que l’app est ouverte : l’ordinateur doit rester allumé, sans veille.'))}</p>
                <div class="i2a-rvgrid"><div class="i2a-clock" data-i2a-clock aria-hidden="true">${clock}</div><div><p class="i2a-now" data-i2a-now></p>
                    <p>${nx ? esc(T('Prochain réveil : {d}', {d: nx.at.toLocaleString(lang(), {weekday: 'long', hour: '2-digit', minute: '2-digit'})})) : esc(T('Aucun réveil prévu.'))}</p>
                    <h3>🎂 ${esc(T('Aujourd’hui'))}</h3>${bd.length ? `<ul>${bd.map(x => `<li>${esc(x.text)}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun anniversaire de naissance aujourd’hui.'))}`}${bd.length ? `<button type="button" class="button small secondary" data-i2a-bdsay>🗣 ${esc(T('Lire à voix haute'))}</button>` : ''}</div></div>
                <h3>⏰ ${esc(T('Les réveils'))}</h3>${r.alarms.length ? `<ul class="i2a-alarms">${r.alarms.map(a => `<li><label class="i2a-check"><input type="checkbox" data-i2a-aon="${esc(a.id)}"${a.on ? ' checked' : ''}> <b>${esc(a.time)}</b></label> ${esc(a.label || '')} <small class="muted">${esc(a.days?.length ? DAYS.filter(d => a.days.includes(d[0])).map(d => T(d[1])).join(' ') : T('tous les jours'))} · ${esc(soundLabel(a.sound))}</small>
                    <button type="button" class="button small secondary" data-i2a-atest="${esc(a.id)}">▶ ${esc(T('Essayer'))}</button> <button type="button" class="button small secondary" data-i2a-aedit="${esc(a.id)}">✎</button> <button type="button" class="button small secondary" data-i2a-adel="${esc(a.id)}" aria-label="${esc(T('Retirer'))}">🗑</button></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun réveil.'))}`}
                <p><button type="button" class="button" data-i2a-aadd>＋ ${esc(T('Ajouter un réveil'))}</button></p>
                <h3>🔔 ${esc(T('Le carillon des heures'))}</h3><label class="i2a-check"><input type="checkbox" data-i2a-chime${r.chime.on ? ' checked' : ''}> ${esc(T('Sonner à chaque heure pile, de {a} à {b}', {a: r.chime.from, b: r.chime.to}))} (${esc(soundLabel(r.chime.sound))})</label> <button type="button" class="button small secondary" data-i2a-chedit>✎</button>
                <h3>🎂 ${esc(T('L’anniversaire du jour'))}</h3><label class="i2a-check"><input type="checkbox" data-i2a-bday${r.birthday.on ? ' checked' : ''}> ${esc(T('Chaque jour à {t}, dire à voix haute les anniversaires des ancêtres', {t: r.birthday.time}))}</label> <button type="button" class="button small secondary" data-i2a-bdedit>✎</button>
                ${adv(`<label class="i2a-check"><input type="checkbox" data-i2a-notify${r.notify ? ' checked' : ''}> ${esc(T('Afficher aussi une notification du système (il faudra l’autoriser)'))}</label>`)}</section>`;
        };
        const tick = () => { const n = hostEl.isConnected && hostEl.querySelector('[data-i2a-now]'); if (!n) return; n.textContent = new Date().toLocaleString(lang(), {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit'}); const c = hostEl.querySelector('[data-i2a-clock]'); const Hz = ext.horloges; if (c && Hz?.clockSvg) c.innerHTML = Hz.clockSvg(Hz.partsAt(Intl.DateTimeFormat().resolvedOptions().timeZone), {}); setTimeout(tick, 1000); };
        await draw(); tick();
        hostEl.addEventListener('change', async e => {
            const r = rv();
            const on = e.target.closest('[data-i2a-aon]'); if (on) { const a = r.alarms.find(x => x.id === on.dataset.i2aAon); if (a) a.on = on.checked; saveRv(r); return draw(); }
            if (e.target.matches('[data-i2a-chime]')) { r.chime.on = e.target.checked; saveRv(r); return; }
            if (e.target.matches('[data-i2a-bday]')) { r.birthday.on = e.target.checked; saveRv(r); return; }
            if (e.target.matches('[data-i2a-notify]')) { r.notify = e.target.checked; saveRv(r); if (r.notify && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (_) {} } }
        });
        hostEl.addEventListener('click', async e => {
            const r = rv();
            if (e.target.closest('[data-i2a-aadd]')) return alarmDialog(null, draw);
            const ed = e.target.closest('[data-i2a-aedit]'); if (ed) return alarmDialog(r.alarms.find(a => a.id === ed.dataset.i2aAedit), draw);
            const ts = e.target.closest('[data-i2a-atest]'); if (ts) return ring(r.alarms.find(a => a.id === ts.dataset.i2aAtest), {test: true});
            const dl = e.target.closest('[data-i2a-adel]'); if (dl) { const keep = JSON.parse(JSON.stringify(r)); r.alarms = r.alarms.filter(a => a.id !== dl.dataset.i2aAdel); saveRv(r); await draw(); return undo(T('Réveil retiré.'), async () => saveRv(keep), draw); }
            if (e.target.closest('[data-i2a-chedit]')) return soundDialog(T('Le carillon des heures'), r.chime.sound, {from: r.chime.from, to: r.chime.to}, (s, x) => { r.chime.sound = s; r.chime.from = x.from || r.chime.from; r.chime.to = x.to || r.chime.to; saveRv(r); draw(); });
            if (e.target.closest('[data-i2a-bdedit]')) return dlg({eyebrow: T('⏰ RÉVEIL'), title: T('L’anniversaire du jour'), submitLabel: T('Enregistrer'), body: `<label>${esc(T('À quelle heure ?'))}<input data-ui-time name="time" value="${esc(r.birthday.time)}"></label>${adv(`<label class="i2a-check"><input type="checkbox" name="living"${r.birthday.living ? ' checked' : ''}${RO() ? ' disabled' : ''}> ${esc(T('Dire aussi les anniversaires des vivants (jamais en consultation)'))}</label>`)}`,
                onSubmit: form => { r.birthday.time = form.elements.time.value || '09:00'; r.birthday.living = form.elements.living.checked; saveRv(r); draw(); }});
            if (e.target.closest('[data-i2a-bdsay]')) return birthdays({speak: true});
        });
    };
    /** le choix d'un son : voix, morceau, sonnerie, phrase lue */
    async function soundDialog(title, cur, extra, done) {
        const vs = await voices(), ms = await music();
        dlg({eyebrow: T('⏰ RÉVEIL'), title, submitLabel: T('Enregistrer'), body: `${extra && 'from' in extra ? `<div class="form-grid"><label>${esc(T('De'))}<input data-ui-time name="from" value="${esc(extra.from)}"></label><label>${esc(T('À'))}<input data-ui-time name="to" value="${esc(extra.to)}"></label></div>` : ''}
            <div class="i2a-choices" role="radiogroup" aria-label="${esc(T('Le son'))}">${box('kind', 'voice', '🎙 Une voix de la famille', 'un enregistrement du mur des voix', vs.length ? '' : 'aucune voix pour l’instant', cur?.kind === 'voice')}${box('kind', 'music', '🎵 Un morceau de Ma musique', 'la chanson de grand-père', ms.length ? '' : 'aucun morceau pour l’instant', cur?.kind === 'music')}${box('kind', 'beep', '🔔 Une petite sonnerie', 'marche toujours', '', !cur || cur.kind === 'beep')}${box('kind', 'tts', '🗣 Une phrase lue à voix haute', 'un mot doux pour commencer la journée', 'voix de l’ordinateur', cur?.kind === 'tts')}</div>
            <label>${esc(T('La voix'))}<select name="voice">${vs.map(v => `<option value="${esc(v.m.filename)}"${cur?.file === v.m.filename ? ' selected' : ''}>${esc(v.title)}</option>`).join('')}</select></label>
            <label>${esc(T('Le morceau'))}<select name="track">${ms.slice(0, 3000).map(t => `<option value="${Number(t.id)}"${Number(cur?.id) === Number(t.id) ? ' selected' : ''}>${esc(t.title || t.file || '')}${t.artist ? ' · ' + esc(t.artist) : ''}</option>`).join('')}</select></label>
            <label>${esc(T('La phrase'))}<input name="text" maxlength="200" value="${esc(cur?.text || T('Bonjour ! Grand-mère disait : le monde appartient à ceux qui se lèvent tôt.'))}"></label>`,
        onSubmit: form => {
            const k = form.querySelector('[name=kind]:checked')?.value || 'beep'; let s = {kind: k};
            if (k === 'voice') { const f = form.elements.voice.value; if (!f) { UI().fail?.(form.elements.voice, T('Aucune voix pour l’instant.')); return false; } s = {kind: k, file: f, title: vs.find(v => v.m.filename === f)?.title || ''}; }
            if (k === 'music') { const id = Number(form.elements.track.value); if (!id) { UI().fail?.(form.elements.track, T('Aucun morceau pour l’instant.')); return false; } const t = ms.find(x => Number(x.id) === id); s = {kind: k, id, title: t?.title || ''}; }
            if (k === 'tts') s = {kind: k, text: form.elements.text.value.trim() || T('Bonjour !')};
            done(s, {from: form.elements.from?.value, to: form.elements.to?.value});
        }});
    }
    function alarmDialog(a, after) {
        const r = rv(), cur = a || {id: 'a' + Date.now().toString(36), on: true, time: '07:30', days: [1, 2, 3, 4, 5], label: '', sound: {kind: 'beep'}};
        dlg({eyebrow: T('⏰ RÉVEIL'), title: a ? T('Modifier le réveil') : T('Ajouter un réveil'), submitLabel: T('Ensuite : le son'), body: `<div class="form-grid"><label>${esc(T('Heure'))}<input data-ui-time name="time" required value="${esc(cur.time)}"></label><label>${esc(T('Nom (facultatif)'))}<input name="label" maxlength="60" value="${esc(cur.label)}" placeholder="${esc(T('Debout !'))}"></label></div>
            <fieldset class="i2a-days"><legend>${esc(T('Les jours (aucun coché : tous les jours)'))}</legend>${DAYS.map(([d, l]) => `<label class="i2a-check"><input type="checkbox" name="day" value="${d}"${cur.days?.includes(d) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</fieldset>`,
        onSubmit: form => {
            const x = {...cur, time: form.elements.time.value || '07:30', label: form.elements.label.value.trim(), days: [...form.querySelectorAll('[name=day]:checked')].map(i => Number(i.value))};
            setTimeout(() => soundDialog(T('Le son du réveil'), cur.sound, null, s => { x.sound = s; const rr = rv(); const i = rr.alarms.findIndex(y => y.id === x.id); if (i >= 0) rr.alarms[i] = x; else rr.alarms.push(x); saveRv(rr); toast(T('Réveil enregistré.'), 'success'); after?.(); }), 0);
        }});
    }
    let ringing = null;
    function beep(times = 3) {
        try { const ac = new (window.AudioContext || window.webkitAudioContext)(); for (let i = 0; i < times; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = i % 2 ? 660 : 880; g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.6); g.gain.exponentialRampToValueAtTime(0.3, ac.currentTime + i * 0.6 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.6 + 0.5); o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.6); o.stop(ac.currentTime + i * 0.6 + 0.55); } setTimeout(() => ac.close().catch(() => {}), times * 600 + 500); } catch (_) {}
    }
    async function play(sound, {loop = false} = {}) {
        if (sound?.kind === 'voice' && sound.file) { const a = new Audio(`media/${encodeURIComponent(sound.file)}`); a.loop = loop; a.play().catch(() => beep()); return {stop: () => a.pause()}; }
        if (sound?.kind === 'music' && sound.id && ext.musique?.play) { try { await ext.musique.play([sound.id]); return {stop: () => ext.musiquePlayer?.pause?.()}; } catch (_) { /* morceau retiré ou illisible : la sonnerie simple, le réveil sonne quand même */ } }
        if (sound?.kind === 'tts') { ext.access?.speak ? ext.access.speak(sound.text || '') : beep(); return {stop: () => ext.access?.stop?.()}; }
        beep(loop ? 6 : 3); const t = loop ? setInterval(() => beep(3), 4000) : 0; return {stop: () => clearInterval(t)};
    }
    async function ring(alarm, {test = false} = {}) {
        if (!alarm) return; ringing?.stop?.();
        const r = rv(); if (!test && r.notify && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(`⏰ ${alarm.label || alarm.time}`, {body: T('Réveil de la famille'), silent: false}); } catch (_) {} }
        ringing = await play(alarm.sound, {loop: !test});
        dlg({eyebrow: T('⏰ RÉVEIL'), title: `⏰ ${alarm.time}${alarm.label ? ' — ' + alarm.label : ''}`, submitLabel: T('Arrêter'), body: `<p class="i2a-ringtxt">${esc(soundLabel(alarm.sound))}</p>${test ? '' : `<p><button type="button" class="button secondary" data-i2a-snooze>😴 ${esc(T('Encore 10 minutes'))}</button></p>`}`,
            onOpen: d => { d.addEventListener('close', () => { ringing?.stop?.(); ringing = null; }); d.querySelector('[data-i2a-snooze]')?.addEventListener('click', () => { d.close(); setTimeout(() => ring(alarm), 10 * 60000); }); },
            onSubmit: () => true});
    }
    async function chime(now = new Date()) { const r = rv(); const s = await play(r.chime.sound); if (r.chime.sound?.kind !== 'tts') setTimeout(() => s?.stop?.(), 20000); toast(T('🔔 Il est {h} h.', {h: now.getHours()}), 'info'); }
    /** les anniversaires de naissance du jour (ancêtres ; vivants seulement si choisi, jamais en lecture seule) ; speak : les dire */
    async function birthdays({speak = false} = {}) {
        const TT = ext.tresors?.T; if (!TT) return [];
        let tr; try { tr = await TT.tree(); } catch (_) { return []; }
        const d = new Date(), md = `-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, living = rv().birthday.living && !RO();
        const out = tr.people.filter(p => p.bd && p.bd.endsWith(md) && !p.priv && (!p.living || living) && !(RO() && p.living)).map(p => {
            const y = Number(p.bd.slice(0, 4)), n = d.getFullYear() - y;
            return {id: p.id, text: p.living ? T('{n} a {a} ans aujourd’hui.', {n: TT.name(p), a: n}) : T(p.gender === 'female' ? 'Il y a {a} ans naissait {n}.' : 'Il y a {a} ans naissait {n}.', {n: TT.name(p), a: n})};
        });
        if (speak) { if (out.length) ext.access?.speak?.(out.map(x => x.text).join(' ')); else toast(T('Aucun anniversaire de naissance aujourd’hui.'), 'info'); }
        return out;
    }

    /* ═════════ 🖼️ Écran de veille de la famille ═════════ */
    const vp = () => ({on: false, min: 10, speed: 8, from: '', to: '', living: false, captions: true, ...(prefs().veille || {})});
    pages.i2a_veille = async (token) => {
        const w = ws(); if (!w) return;
        w.innerHTML = '<div class="i2a-host"></div>'; const hostEl = w.firstElementChild;
        const draw = () => {
            const v = vp();
            hostEl.innerHTML = `<section class="page i2a-page i2a-ve">${head('🖼️ Écran de veille de la famille', 'Quand l’ordinateur ne sert pas, les photos et les anecdotes des ancêtres défilent en plein écran. Un vrai cadre photo sur l’ordinateur du salon.')}
                <p class="i2a-warn">⚠ ${esc(T('Seulement pendant que l’app est ouverte. Un geste, une touche : l’écran de veille s’arrête.'))}</p>
                <form class="i2a-veform"><div class="i2a-choices" role="radiogroup" aria-label="${esc(T('Quand ?'))}">${box('on', '0', 'Jamais', 'rien ne se lance tout seul', '', !v.on)}${box('on', '1', 'Quand rien ne bouge depuis quelques minutes', 'un cadre photo sans rien faire', 'l’ordinateur reste allumé', v.on)}</div>
                <div class="form-grid"><label>${esc(T('Après combien de minutes ?'))}<input type="number" name="min" min="1" max="240" value="${v.min}"></label><label>${esc(T('Secondes par photo'))}<input type="number" name="speed" min="3" max="120" value="${v.speed}"></label></div>
                ${adv(`<div class="form-grid"><label>${esc(T('Seulement de'))}<input data-ui-time name="from" value="${esc(v.from)}"></label><label>${esc(T('à'))}<input data-ui-time name="to" value="${esc(v.to)}"></label></div>
                    <label class="i2a-check"><input type="checkbox" name="captions"${v.captions ? ' checked' : ''}> ${esc(T('Montrer les noms, la date et l’anecdote de chaque photo'))}</label>
                    <label class="i2a-check"><input type="checkbox" name="living"${v.living && !RO() ? ' checked' : ''}${RO() ? ' disabled' : ''}> ${esc(T('Montrer aussi les photos où paraît une personne vivante (jamais en consultation)'))}</label>
                    <p class="muted small">🔒 ${esc(T('Jamais une personne confidentielle.'))}</p>`)}
                <p class="i2a-acts"><button type="button" class="button" data-i2a-vtry>▶ ${esc(T('Essayer maintenant'))}</button></p></form></section>`;
        };
        draw();
        hostEl.addEventListener('change', e => {
            const f = e.target.closest('.i2a-veform'); if (!f) return;
            setPrefs('veille', {on: f.querySelector('[name=on]:checked')?.value === '1', min: Math.max(1, Math.min(240, Number(f.elements.min.value) || 10)), speed: Math.max(3, Math.min(120, Number(f.elements.speed.value) || 8)), from: f.elements.from.value, to: f.elements.to.value, captions: f.elements.captions.checked, living: !RO() && f.elements.living.checked});
            ext.i2aArmVeille?.();
        });
        hostEl.addEventListener('click', e => { if (e.target.closest('[data-i2a-vtry]')) veilleStart({}); });
    };
    let VE = null;
    async function veilleStart({auto = false} = {}) {
        if (VE || !ext.modeSimple?.loadData) return;
        let D; try { D = await ext.modeSimple.loadData(); } catch (_) { return auto ? null : toast(T('Les photos n’ont pas pu être lues.'), 'error'); }
        const v = vp(), living = v.living && !RO();
        const P = id => D.P.get(Number(id)), okP = p => p && !p.priv && !p.mem && (living || !(p.living || p.status === 'living'));
        const photos = (D.media || []).filter(m => !m.doc && (m.src || m.thumb) && m.people.every(id => okP(P(id))));
        if (!photos.length) return auto ? null : toast(T('Aucune photo à montrer pour l’instant.'), 'info');
        for (let i = photos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [photos[i], photos[j]] = [photos[j], photos[i]]; }
        const el = document.createElement('div'); el.className = 'i2a-veille'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T('Écran de veille de la famille')); el.tabIndex = -1;
        el.innerHTML = `<img class="i2a-ve-img" alt=""><div class="i2a-ve-cap"></div><div class="i2a-ve-clock"></div><p class="i2a-ve-hint">${esc(T('Un geste ou une touche pour revenir'))}</p>`;
        document.body.appendChild(el); el.focus();
        let k = 0; const img = el.querySelector('img'), cap = el.querySelector('.i2a-ve-cap'), clk = el.querySelector('.i2a-ve-clock');
        const show = () => {
            const m = photos[k++ % photos.length]; img.classList.remove('is-in');
            setTimeout(() => { img.src = m.src || m.thumb; img.alt = m.title || ''; img.classList.add('is-in');
                const names = m.people.map(id => P(id)).filter(Boolean).map(p => `${p.first || ''} ${p.last || ''}`.trim()).join(', ');
                const when = m.date ? (m.date.y ? String(m.date.y) : '') : '';
                cap.innerHTML = v.captions ? `${names ? `<b>${esc(names)}</b>` : ''}${[when, m.place].filter(Boolean).length ? `<span>${esc([when, m.place].filter(Boolean).join(' · '))}</span>` : ''}${m.desc ? `<q>${esc(m.desc.slice(0, 240))}</q>` : m.title ? `<span>${esc(m.title)}</span>` : ''}` : ''; }, 400);
            clk.textContent = new Date().toLocaleTimeString(lang(), {hour: '2-digit', minute: '2-digit'});
        };
        show(); const t = setInterval(show, Math.max(3, Number(v.speed) || 8) * 1000);
        const started = Date.now();
        const EV = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];
        // (arrêt par l'app aussi : les écouteurs partent avec l'écran, sinon un geste plus tard « arrêterait » l'écran de veille suivant)
        const end = () => { clearInterval(t); EV.forEach(x => window.removeEventListener(x, stop, true)); el.remove(); if (VE?.el === el) VE = null; };
        const stop = () => { if (Date.now() - started < 1200) return; end(); ext.i2aArmVeille?.(); };
        EV.forEach(x => window.addEventListener(x, stop, true));
        VE = {stop: end, el};
    }

    Object.assign(I, {themeDialog, bmDialog, ring, chime, birthdays, veilleStart, veilleStop: () => VE?.stop(), ready: true});
})();
