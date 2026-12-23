/* LCNDA — 💬 La famille commente, côté ordinateur principal : Réglages → 👪 Site familial → « 💬 Commentaires » (maquette
 * docs/design/famille-commente.html ; serveur : lib/famille_commente.php, par fc_comments, fc_news_sheet et fc_write « fcm_… »).
 *  - ⏳ à regarder : ✓ Accepter, ✕ Refuser avec un petit mot, tout avec ↶ ; un message qui nomme quelqu'un de vivant ou de confidentiel est signalé ;
 *  - déjà visibles : ↩ répondre, 📌 épingler une annonce, 🗑 supprimer (↶) ; 📌 écrire une annonce ;
 *  - 🗞️ la feuille « Quoi de neuf » d'un proche : 🖨 ou 📐, jamais envoyée par l'app ; 📦 importer un fichier de commentaires ;
 *  - ⚙️ réglages : ce qui est ouvert, qui voit les récits, les comptes de confiance (aucun au départ). */
(() => {
    'use strict';
    if (window.__lcndaFamilleCommente) return;
    window.__lcndaFamilleCommente = true;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SF = () => ext.siteFamilial;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const lines = s => esc(s).replace(/\n/g, '<br>');
    const toast = (m, k) => A()?.toast?.(m, k);
    let D = null, sheetFor = 0, sheetDays = 30;

    const btn = (attr, id, label, cls = 'secondary') => `<button type="button" class="button small ${cls}" data-fcm-${attr}="${Number(id)}">${esc(label)}</button>`;
    const pageHtml = p => (p ? (p.person ? `<a href="#" data-cf-open="${Number(p.person)}">${esc(p.icon)} ${esc(p.title)}</a>` : `${esc(p.icon)} ${esc(p.title)}`) : `📌 ${esc(i18n('Tableau de la famille'))}`);
    /** le passage cité a changé dans le récit depuis, ou le texte n'existe plus : dit, jamais perdu */
    const moved = x => (x.page?.gone && ['recit', 'souvenir', 'transcription'].includes(x.page.kind) ? `<div class="cf-warn">⚠ ${esc(i18n('Ce texte n’est plus dans l’app : le commentaire est gardé.'))}</div>` : x.quote_changed ? `<div class="cf-warn">⚠ ${esc(i18n('Ce passage a changé depuis : le commentaire est gardé, avec le passage d’origine.'))}</div>` : '');
    const body = x => (x.kind === 'reaction' ? `<b>${esc(D.reactions[x.text] || x.text)}</b>` : `${x.reply_to ? `<div class="fcm-re">↩ ${esc(i18n('répond à « {t} »', {t: x.reply_to}))}</div>` : ''}${x.quote ? `<blockquote class="fcm-quote">« ${esc(x.quote)} »</blockquote>` : ''}${moved(x)}<div class="fcm-text">${lines(x.text)}</div>`);
    function row(x) {
        const wait = x.status === 'attente';
        return `<li class="cf-prop fcm-row" data-fcm-item="${x.id}"><span class="cf-ico" aria-hidden="true">${{commentaire: '💬', reaction: '❤️', annonce: '📌'}[x.kind] || '•'}</span><div class="cf-prop-main">
            <div><b>${esc(x.author || i18n('un proche'))}</b> · ${pageHtml(x.page)}${x.pinned ? ` · 📌 ${esc(i18n('épinglée'))}` : ''}</div>${body(x)}
            ${x.names_hidden ? `<div class="cf-warn">⚠ ${esc(i18n('Ce texte nomme une personne vivante ou confidentielle : les comptes qui ne la voient pas ne verront pas ce message.'))}</div>` : ''}
            <small class="muted">${esc(SF().when(x.at))}${x.device ? ` · ${esc(x.device)}` : ''}${x.origin === 'fichier' ? ` · 📦 ${esc(i18n('par fichier'))}` : ''}${x.auto ? ` · ${esc(i18n('accord automatique'))}` : ''}</small>
            <div class="page-actions cf-dec">${wait ? btn('ok', x.id, i18n('✓ Accepter'), '') + btn('no', x.id, i18n('✕ Refuser'))
                : `${x.kind === 'commentaire' ? btn('reply', x.id, i18n('↩ Répondre')) : ''}${x.kind === 'annonce' ? btn('pin', x.id, x.pinned ? i18n('Ne plus épingler') : i18n('📌 Épingler')) : ''}${btn('del', x.id, i18n('🗑 Supprimer'))}`}</div></div></li>`;
    }
    const radio = (name, v, cur, title, plus, minus) => `<label class="checkbox-line fcm-radio"><input type="radio" name="${name}" value="${v}" data-fcm-set="${name}"${cur === v ? ' checked' : ''}> <span><b>${esc(title)}</b><br><small>✓ ${esc(plus)} · ✗ ${esc(minus)}</small></span></label>`;
    const check = (name, on, label) => `<label class="checkbox-line"><input type="checkbox" data-fcm-check="${name}"${on ? ' checked' : ''}> ${esc(label)}</label>`;

    async function paint(host, here) {
        D = await SF().call('fc_comments'); if (!here()) return;
        const wait = D.items.filter(x => x.status === 'attente'), seen = D.items.filter(x => x.status === 'publie'), s = D.settings;
        const writers = D.accounts.filter(a => a.role !== 'lire');
        if (!D.accounts.some(a => a.id === sheetFor)) sheetFor = D.accounts[0]?.id || 0;
        host.innerHTML = `<div class="maintenance-panel"><h3>${esc(i18n('⏳ À regarder'))}</h3>
            <p class="ui-hint">${esc(i18n('Rien ne paraît chez les autres avant ton accord. Ces messages restent sur ton ordinateur : ils ne partent ni dans le GEDCOM, ni sur le site public, ni dans les copies partagées.'))}</p>
            ${wait.length > 1 ? `<div class="page-actions"><button type="button" class="button small secondary" data-fcm-all>${esc(i18n('✓ Tout accepter'))}</button></div>` : ''}
            ${wait.length ? `<ul class="cf-props">${wait.map(row).join('')}</ul>` : `<p class="ui-hint">${esc(i18n('✓ Aucun message en attente.'))}</p>`}</div>
        <div class="maintenance-panel"><h3>${esc(i18n('📌 Écrire au tableau de la famille'))}</h3>
            <form class="cf-form fcm-notice" data-fcm-notice novalidate><label>${esc(i18n('Ton annonce ({n} lettres au plus)', {n: D.max_notice}))}<textarea name="text" rows="2" maxlength="${Number(D.max_notice)}" placeholder="${esc(i18n('ex. Fête de famille le 14 juillet, chez Odile.'))}"></textarea></label>
                <label class="checkbox-line"><input type="checkbox" name="pinned"> ${esc(i18n('📌 L’épingler en haut'))}</label><p class="cf-err" data-cf-err role="alert"></p>
                <div class="page-actions"><button type="submit" class="button small">${esc(i18n('Publier l’annonce'))}</button></div></form></div>
        <div class="maintenance-panel"><h3>${esc(i18n('💬 Déjà visibles'))}</h3>${seen.length ? `<ul class="cf-props">${seen.map(row).join('')}</ul>` : `<p class="ui-hint">${esc(i18n('Aucun commentaire pour l’instant. Tes proches peuvent en écrire depuis la page de la famille.'))}</p>`}</div>
        <div class="maintenance-panel"><h3>${esc(i18n('🗞️ La feuille « Quoi de neuf »'))}</h3>
            <p class="ui-hint">${esc(i18n('Une feuille à imprimer pour un proche, avec seulement ce que son compte a le droit de voir. L’app n’envoie rien : c’est toi qui la donnes.'))}</p>
            ${D.accounts.length ? `<div class="page-actions fcm-sheet"><label>${esc(i18n('Pour qui'))} <select data-fcm-for>${D.accounts.map(a => `<option value="${a.id}"${a.id === sheetFor ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
                <label>${esc(i18n('Depuis'))} <select data-fcm-days>${[[0, i18n('sa dernière visite')], [7, i18n('7 jours')], [30, i18n('30 jours')], [90, i18n('3 mois')], [365, i18n('un an')]].map(([v, l]) => `<option value="${v}"${v === sheetDays ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <button type="button" class="button small" data-fcm-print>${esc(i18n('🖨 Imprimer ou PDF…'))}</button><button type="button" class="button small secondary" data-fcm-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>`
                : `<p class="ui-hint">${esc(i18n('Invite d’abord un proche dans « 👥 Comptes ».'))}</p>`}</div>
        <div class="maintenance-panel"><h3>${esc(i18n('📦 Commentaires reçus par fichier'))}</h3>
            <p class="ui-hint">${esc(i18n('Pour la famille qui ne vient pas à la maison : « 📤 Partager avec la famille » avec la case « 💬 Permettre de commenter ». On te renvoie un petit fichier ; tu choisis ici, un par un.'))}</p>
            <div class="page-actions"><button type="button" class="button small secondary" data-fcm-import>${esc(i18n('⤒ Importer un fichier de commentaires…'))}</button>${ext.openFamilyShare ? `<button type="button" class="button small secondary" data-fcm-share>${esc(i18n('📤 Préparer une copie à commenter…'))}</button>` : ''}</div></div>
        <div class="maintenance-panel"><h3>${esc(i18n('Ce qui est ouvert à la famille'))}</h3>
            ${check('commentaires', s.commentaires === 'oui', i18n('💬 Commentaires et réponses'))}${check('reactions', s.reactions === 'oui', i18n('❤️ Réactions (on voit qui, jamais un nombre)'))}${check('annonces', s.annonces === 'oui', i18n('📌 Tableau de la famille'))}
            <details class="fcm-adv"><summary>${esc(i18n('⚙️ Réglages avancés'))}</summary>
                <fieldset><legend>${esc(i18n('Qui lit les récits, les souvenirs et les transcriptions ?'))}</legend>
                    ${radio('textes', 'notes', s.textes, i18n('Les comptes qui voient les notes (conseillé)'), i18n('tu choisis compte par compte'), i18n('les autres ne peuvent pas les commenter'))}
                    ${radio('textes', 'tous', s.textes, i18n('Tous les comptes'), i18n('chacun peut corriger et raconter'), i18n('un texte personnel est lu par tous'))}
                    ${radio('textes', 'non', s.textes, i18n('Personne', {ctx: 'aucun'}), i18n('rien ne sort de tes textes'), i18n('seulement les fiches et les photos à commenter'))}
                    <p class="ui-hint">${esc(i18n('Un passage qui nomme quelqu’un que le compte ne voit pas est toujours retiré.'))}</p></fieldset>
                <fieldset><legend>${esc(i18n('Comptes de confiance : leurs messages paraissent sans attendre'))}</legend>
                    ${writers.length ? writers.map(a => `<label class="checkbox-line"><input type="checkbox" data-fcm-trust="${a.id}"${a.trusted ? ' checked' : ''}> ${esc(a.name)}</label>`).join('') : `<p class="ui-hint">${esc(i18n('Aucun compte ne peut écrire pour l’instant.'))}</p>`}
                    <p class="ui-hint">${esc(i18n('Un message qui nomme une personne vivante ou confidentielle attend toujours ton accord.'))}</p></fieldset></details></div>`;
    }

    /* ═════ 🗞️ la feuille ═════ */
    const HEADS = () => [['annonces', i18n('📌 Au tableau')], ['commentaires', i18n('💬 Nouveaux commentaires')], ['photos', i18n('📷 Nouvelles photos')], ['personnes', i18n('👤 Nouvelles personnes')], ['recits', i18n('📖 Récits et souvenirs')], ['documents', i18n('📜 Documents et transcriptions')]];
    const day = ts => new Date(Number(ts) * 1000).toLocaleDateString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'long', year: 'numeric'});
    const newsText = (k, x) => (['annonces', 'commentaires', 'reponses'].includes(k) ? `${x.who}${x.page ? ` · ${x.page.title}` : ''} : « ${x.text} »` : `${x.page.title}${x.years ? ` (${x.years})` : ''}`);
    async function sheet() {
        const d = await SF().call('fc_news_sheet', {account: sheetFor, days: String(sheetDays)});
        const secs = HEADS().map(([k, l]) => ({k, l, items: [...(d.sections[k] || []), ...(k === 'commentaires' ? d.sections.reponses || [] : [])]})).filter(s => s.items.length);
        return {title: i18n('Quoi de neuf dans la famille ?'), sub: [d.title, i18n('pour {n}, depuis le {d}', {n: d.account, d: day(d.since)})].filter(Boolean).join(' · '), secs};
    }
    async function print() {
        const s = await sheet();
        const css = 'body{font:12pt/1.45 Georgia,serif;color:#111;background:#fff;margin:0;padding:14mm}h1{font-size:22pt;margin:0 0 2mm}h2{font-size:13pt;border-bottom:1.5pt solid #111;margin:7mm 0 2mm;padding-bottom:1mm}ul{margin:0;padding:0;list-style:none}li{padding:1.2mm 0;break-inside:avoid;overflow-wrap:anywhere}.sub{color:#444;margin:0}img{width:42mm;height:32mm;object-fit:cover;border:1pt solid #111}.ph{display:flex;flex-wrap:wrap;gap:4mm}.ph li{width:42mm;font-size:9pt}';
        const html = `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(s.title)}</title><style>${css}</style></head><body><h1>🗞️ ${esc(s.title)}</h1><p class="sub">${esc(s.sub)}</p>
            ${s.secs.map(x => `<h2>${esc(x.l)}</h2><ul class="${x.k === 'photos' ? 'ph' : ''}">${x.items.map(i => `<li>${x.k === 'photos' && i.file ? `<img alt="" src="${esc(new URL(`media/${encodeURIComponent(i.file)}`, location.href).href)}"><br>` : ''}${lines(newsText(x.k, i))}</li>`).join('')}</ul>`).join('') || `<p>${esc(i18n('Rien de neuf pour l’instant.'))}</p>`}</body></html>`;
        UI().openPrintDialog({title: s.title, icon: '🗞️', key: 'famille-quoi-de-neuf', photos: false, html});
    }
    /** 📐 la feuille en blocs modifiables dans un nouveau livre de l'atelier */
    async function layout() {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const s = await sheet(), th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = s.title;
        const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        K.baseStyles({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(p => { if (!doc.paraStyles.some(x => x.id === p.id)) doc.paraStyles.push(p); });
        const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0);
        pg.items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 26, html: `<p data-ps="ps-chapter">${esc(s.title)}</p><p data-ps="ps-subtitle">${esc(s.sub)}</p>`, name: i18n('Titre')}));
        const paras = s.secs.flatMap(x => [{ps: 'ps-head', text: x.l, html: esc(x.l)}, ...x.items.map(i => { const tx = newsText(x.k, i).replace(/\s*\n\s*/g, ' '); return {ps: 'ps-list', lead: '•', text: tx, html: esc(tx)}; })]);
        if (!paras.length) paras.push({ps: 'ps-body', text: i18n('Rien de neuf pour l’instant.'), html: esc(i18n('Rien de neuf pour l’instant.'))});
        pg.flowTop = b.y + 30; K.flow(doc, paras, {first: pg}); delete pg.flowTop;
        await K.openEditor({id: 0, name: s.title, doc});
    }

    /* ═════ 📦 le fichier de commentaires ═════ */
    function importFile({files = null, after = null} = {}) {
        const line = (x, k, from) => `<article class="fcm-imp" data-fcm-imp="${esc(x.uid)}"><p><b>${esc(from)}</b> · ${esc(x.page.icon)} ${esc(x.page.title)}</p>${x.quote ? `<blockquote class="fcm-quote">« ${esc(x.quote)} »</blockquote>` : ''}${moved(x)}<p>${x.kind === 'reaction' ? esc(D?.reactions?.[x.text] || x.text) : `« ${lines(x.text)} »`}</p>
            ${x.names_hidden ? `<p class="cf-warn">⚠ ${esc(i18n('Ce texte nomme une personne vivante ou confidentielle : les comptes qui ne la voient pas ne verront pas ce message.'))}</p>` : ''}
            <div class="fcm-stack" role="radiogroup" aria-label="${esc(i18n('Que faire de ce commentaire ?'))}">${[['accept', i18n('✓ Accepter')], ['refuse', i18n('✕ Refuser')], ['later', i18n('Plus tard')]].map(([v, l]) => `<label><input type="radio" name="fcm-i${k}" value="${v}"${v === 'later' ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div></article>`;
        return UI().openImportDialog({title: i18n('Importer un fichier de commentaires'), accept: '.json,application/json', what: i18n('le fichier « commentaires-….json »'), noun: 'commentaire', files,
            intro: i18n('Le fichier que ton proche t’a renvoyé avec « ⤓ Renvoyer mes commentaires ».'),
            analyze: async fl => {
                const f = fl[0]; if (!f) throw new Error(i18n('Aucun fichier.'));
                if (f.size > 600 * 1024) throw new Error(i18n('Ce fichier est vide ou trop gros pour un fichier de commentaires.'));
                const file = await f.text(), r = await SF().write('fcm_import_analyze', {file}), n = r.items.length, who = r.from || i18n('un proche');
                const notes = [r.unknown ? i18n('{n} sur des pages qui n’existent plus ou inconnues : mis de côté.', {n: r.unknown}) : '', r.bad ? i18n('{n} illisible(s) : mis de côté.', {n: r.bad}) : '', r.code ? i18n('{n} avec du code de page web : refusé(s).', {n: r.code}) : '', r.already && n ? i18n('{n} déjà importé(s).', {n: r.already}) : ''].filter(Boolean);
                return {count: n, noun: 'commentaire', ok: n > 0, data: {file}, summaryHtml: n ? esc(i18n('De {who}. Choisis pour chacun : rien n’est encore entré.', {who})) : esc(r.already ? i18n('Ces commentaires ont déjà été importés.') : i18n('Aucun commentaire à importer dans ce fichier.')),
                    notices: notes.map(text => ({kind: 'warn', text})), preview: n ? `<p><button type="button" class="link-button" data-fcm-every="accept">${esc(i18n('✓ Tout accepter'))}</button> · <button type="button" class="link-button" data-fcm-every="refuse">${esc(i18n('✕ Tout refuser'))}</button></p>${r.items.map((x, k) => line(x, k, who)).join('')}` : '',
                    onShow: box => box.addEventListener('click', e => { const b = e.target.closest('[data-fcm-every]'); if (b) { e.preventDefault(); box.querySelectorAll(`[data-fcm-imp] input[value="${b.dataset.fcmEvery}"]`).forEach(i => { i.checked = true; }); } }), goLabel: i18n('⤒ Importer les commentaires')};
            },
            run: async (an, fl, box) => {
                const choices = {}; box.querySelectorAll('[data-fcm-imp]').forEach(el => { choices[el.dataset.fcmImp] = el.querySelector('input:checked')?.value || 'later'; });
                const r = await SF().write('fcm_import', {...an.data, choices}); after?.();
                return {message: i18n('Commentaires importés : {a} acceptés, {r} refusés, {l} à regarder', {a: r.counts.accept, r: r.counts.refuse, l: r.counts.later}), undo: async () => { await SF().write('fcm_import_undo', {no: r.no}); after?.(); }};
            }});
    }

    /* ═════ les gestes ═════ */
    const again = () => SF().repaint();
    /** une décision, avec « ↶ Annuler » qui remet l'état d'avant */
    async function act(op, d, msg) {
        try { const r = await SF().write(op, d); again(); A().undoToast(msg, {undo: async () => { await SF().write('fcm_restore', {before: r.before}); again(); }}); } catch (e) { toast(e.message, 'error'); }
    }
    const inPage = e => e.target.closest?.('[data-cf-page]') && D;
    document.addEventListener('click', async e => {
        if (!inPage(e)) return;
        const t = e.target, pick = k => { const b = t.closest(`[data-fcm-${k}]`); return b ? Number(b.getAttribute(`data-fcm-${k}`)) || -1 : 0; };
        let id;
        if ((id = pick('ok'))) return act('fcm_accept', {id}, i18n('✓ Message accepté'));
        if ((id = pick('no'))) { const note = await SF().askText(i18n('✕ Refuser'), i18n('Un petit mot pour la personne (facultatif)'), '', {multi: true, okLabel: i18n('✕ Refuser')}); if (note !== null) act('fcm_refuse', {id, note}, i18n('✕ Message refusé')); return; }
        if ((id = pick('del'))) return act('fcm_delete', {id}, i18n('Message supprimé'));
        if ((id = pick('pin'))) { const x = D.items.find(i => i.id === id); return act('fcm_pin', {id, pinned: x?.pinned ? 0 : 1}, x?.pinned ? i18n('Annonce détachée') : i18n('📌 Annonce épinglée')); }
        if ((id = pick('reply'))) {
            const text = await SF().askText(i18n('↩ Répondre'), i18n('Ta réponse (la famille la verra)'), '', {multi: true, okLabel: i18n('Publier')}); if (!text?.trim()) return;
            return say({parent: id, text}, i18n('Réponse publiée'));
        }
        if (t.closest('[data-fcm-all]')) { const ids = D.items.filter(x => x.status === 'attente').map(x => x.id); return act('fcm_accept', {ids}, i18n('✓ Tous les messages sont acceptés')); }
        if (t.closest('[data-fcm-import]')) return importFile({after: again});
        if (t.closest('[data-fcm-share]')) return ext.openFamilyShare?.({comments: true});
        if (t.closest('[data-fcm-print]')) return print().catch(x => toast(x.message, 'error'));
        if (t.closest('[data-fcm-layout]')) return layout().catch(x => toast(x.message, 'error'));
    });
    async function say(d, msg) {
        const r = await SF().write('fcm_say', d); again();
        A().undoToast(r.names_hidden ? `${msg}. ⚠ ${i18n('Ce texte nomme une personne vivante ou confidentielle : les comptes qui ne la voient pas ne verront pas ce message.')}` : msg, {undo: async () => { await SF().write('fcm_delete', {id: r.id}); again(); }});
    }
    document.addEventListener('submit', async e => {
        const f = e.target.closest?.('[data-fcm-notice]'); if (!f) return;
        e.preventDefault(); const err = f.querySelector('[data-cf-err]'); err.textContent = '';
        try { await say({text: f.elements.text.value, pinned: f.elements.pinned.checked ? 1 : 0}, i18n('📌 Annonce publiée')); } catch (x) { err.textContent = x.message; }
    });
    document.addEventListener('change', async e => {
        if (!inPage(e)) return;
        const t = e.target;
        if (t.matches('[data-fcm-for]')) { sheetFor = Number(t.value); return; }
        if (t.matches('[data-fcm-days]')) { sheetDays = Number(t.value); return; }
        const set = t.matches('[data-fcm-check]') ? {[t.dataset.fcmCheck]: t.checked ? 'oui' : 'non'} : t.matches('[data-fcm-set]') ? {[t.dataset.fcmSet]: t.value} : null;
        if (set) {
            try { const r = await SF().write('settings', {settings: set}); D.settings = {...D.settings, ...set}; A().undoToast(i18n('Réglage enregistré'), {undo: async () => { await SF().write('settings', {settings: r.prev}); again(); }}); } catch (x) { toast(x.message, 'error'); again(); }
            return;
        }
        if (t.matches('[data-fcm-trust]')) {
            const account = Number(t.dataset.fcmTrust), on = t.checked, n = D.accounts.find(a => a.id === account)?.name || '';
            try { const r = await SF().write('fcm_trust', {account, trusted: on ? 1 : 0}); A().undoToast(on ? i18n('Les messages de {n} paraissent sans attendre', {n}) : i18n('Les messages de {n} attendent ton accord', {n}), {undo: async () => { await SF().write('fcm_trust', {account, trusted: r.was}); again(); }}); } catch (x) { toast(x.message, 'error'); again(); }
        }
    });
    ext.familleCommente = {paint, importFile};
})();
