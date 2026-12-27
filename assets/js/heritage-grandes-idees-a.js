/* LCNDA — 💡 Grandes idées en plus, 1 à 7 (maquette validée docs/design/grandes-idees.html) ; serveur : lib/grandes_idees_a.php ;
 * calculs : app-grandes-idees-a-core.js ; style : assets/css/grandes-idees-a.css ; essai : tests/test-grandes-idees-a.js.
 *  - Réglages → « 🕊️ Préparer l’après » (à côté de 🕊 Transmettre ma généalogie) : 🗝️ Mon héritage numérique · 🕊️ Mes volontés funéraires ·
 *    📋 Directives anticipées · 🗂️ Le coffre des papiers importants (échéances : widget « 🗂️ Papiers à renouveler » du Tableau de bord) ·
 *    🛡️ Arnaques à l’héritage et faux généalogistes (un guide : rien n’est gardé).
 *  - Réglages → « 💾 Plan 3-2-1 et santé des fichiers » (à côté de 🗓 Sauvegarde automatique) : ce que l’app sait des copies + ce qu’on
 *    coche ; les empreintes SHA-256 des médias, calculées par paquets (⏸ pause, ▶ reprise), et ce qui a changé ou disparu depuis.
 *  - ✨ Trésors → 🏺 L’inventaire des objets de famille → « 💍 Objets de valeur pour l’assurance » : valeur, date et auteur de
 *    l’estimation, facture ou certificat, photo de détail, rappel d’estimation, fiche pour l’assureur.
 *  - Trouvables : 🧭 Je veux…, ⌘K, liens depuis 🕊 Transmettre, 🗝 « Si je ne suis plus là », ⚱️ Concessions funéraires, 🗓 Sauvegarde.
 * Confidentiel : jamais en consultation ni pour un invité (rien ne s’affiche, le serveur ne rend rien), jamais exporté ; pas un seul
 * appel réseau (les liens ↗ s’ouvrent dans le navigateur au clic). Jamais un mot de passe : un texte qui y ressemble est signalé et refusé.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.maintenance = ext.maintenance || {};
    ext.dashboard = ext.dashboard || {};
    const K = () => window.LCNDA_GIA_CORE;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, S = () => A().state || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const lang = () => document.documentElement.lang || 'fr';
    const get = (op, q = {}) => A().api('gia', {op, ...q});
    const post = (op, body = {}) => A().api('gia_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const toast = (m, k) => A().toast?.(m, k);
    const undo = (msg, fn) => (A().undoToast ? A().undoToast(msg, {undo: fn}) : toast(msg));
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const notice = (k, t) => (UI().notice ? UI().notice(k, t) : `<p class="gia-msg">${esc(t)}</p>`);
    const goPage = (tab, sub) => { if (sub) S().giaTab = sub; S().maintenanceTab = tab; A().setModule?.('maintenance'); };
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const frDate = iso => (iso ? new Date(iso.length > 10 ? iso : iso + 'T12:00:00').toLocaleDateString(lang(), {day: 'numeric', month: 'long', year: 'numeric'}) : '');
    const PREF = 'genealogie-grandes-idees-a', PDEF = {warn: 60, years: 5};
    const prefs = () => { try { const o = JSON.parse(localStorage.getItem(PREF) || '{}') || {}; return {warn: Math.max(1, Math.min(365, Number(o.warn) || PDEF.warn)), years: Math.max(1, Math.min(30, Number(o.years) || PDEF.years))}; } catch (_) { return {...PDEF}; } };
    const setPrefs = p => { if (ro()) return; try { localStorage.setItem(PREF, JSON.stringify({...prefs(), ...p})); } catch (_) {} };

    /* ═════════ petites pièces d'écran ═════════ */
    const pc = (plus, minus) => `<small class="gia-pc">✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(minus))}</small>`;
    /** des cases radio empilées : [clé, nom, avantage, inconvénient] */
    const radios = (name, list, cur) => `<div class="gia-radios" role="radiogroup">${list.map(([k, l, plus, minus]) => `<label class="gia-radio"><input type="radio" name="${esc(name)}" value="${esc(k)}"${k === cur ? ' checked' : ''}><span><b>${esc(i18n(l))}</b>${plus ? pc(plus, minus) : ''}</span></label>`).join('')}</div>`;
    const field = (name, lab, val, {area = 0, max = 600, ph = '', type = 'text', hint = ''} = {}) => `<label class="gia-f"><span>${esc(i18n(lab))}</span>${area
        ? `<textarea name="${esc(name)}" rows="${area}" maxlength="${max}"${ph ? ` placeholder="${esc(ph)}"` : ''} data-gia-text>${esc(val || '')}</textarea>`
        : `<input name="${esc(name)}" type="${type}" maxlength="${max}" value="${esc(val || '')}"${ph ? ` placeholder="${esc(ph)}"` : ''}${type === 'text' ? ' data-gia-text' : ''}>`}${hint ? `<small class="gia-hint">${esc(i18n(hint))}</small>` : ''}</label>`;
    const check = (name, lab, on) => `<label class="gia-check"><input type="checkbox" name="${esc(name)}"${on ? ' checked' : ''}> <span>${esc(i18n(lab))}</span></label>`;
    const formData = form => { const o = {}; [...form.elements].forEach(el => { if (!el.name || el.type === 'button' || el.type === 'submit') return; if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; return; } o[el.name] = el.type === 'checkbox' ? el.checked : el.value; }); return o; };
    const NOPW = () => `<div class="gia-warn" role="note">🔒 ${esc(i18n('Jamais de mot de passe ici : ni sur l’écran, ni sur le papier. Dis seulement où le trouver (une enveloppe chez le notaire, un carnet rangé…).'))}</div>`;
    /** surveille les champs : un texte qui ressemble à un mot de passe est signalé (et le serveur le refuse) */
    function guard(form) {
        const box = document.createElement('div'); box.setAttribute('data-gia-pw', ''); form.prepend(box);
        const run = () => { let bad = false; form.querySelectorAll('[data-gia-text]').forEach(el => { const b = K().secretLike(el.value); el.toggleAttribute('aria-invalid', b); if (b) bad = true; });
            box.innerHTML = bad ? `<div class="gia-warn is-alert" role="alert">⚠️ ${esc(i18n('Cela ressemble à un mot de passe : il ne sera ni gardé ni imprimé. Écris plutôt où le trouver.'))}</div>` : ''; return bad; };
        form.addEventListener('input', run); run(); return run;
    }
    /** 📐 Améliorer dans l'atelier de mise en page : un nouveau livre avec le titre et les paragraphes de la feuille */
    function toLayout(sh) {
        const Kt = ext.layoutKit; if (!Kt?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (Kt.THEMES || [])[0], doc = Kt.themeDoc(th, ''); doc.title = sh.title; doc.pages = [];
            const pg = {id: Kt.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
            const b = Kt.box(doc, 0);
            pg.items.push(Kt.textItem({x: b.x, y: b.y, w: b.w, h: 16, html: `<p data-ps="ps-chapter">${esc(sh.title)}</p>`, name: i18n('Titre')}));
            pg.flowTop = b.y + 20;
            Kt.flow(doc, K().sheetParas(sh).map(s => ({ps: s.startsWith('▸ ') ? 'ps-head' : 'ps-body', text: s.replace(/^▸ /, '')})), {first: pg});
            Kt.openEditor({id: 0, name: String(sh.title).slice(0, 160), doc});
            toast(i18n('Posé dans un nouveau livre : vérifie, puis enregistre-le.'));
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    const print = (sh, foot) => { const h = K().sheetHtml(sh, i18n, {lang: lang(), foot}); if (UI().printDocument) UI().printDocument(h, {title: sh.title}); };
    const printBar = (attr, label) => `<div class="gia-acts gia-noprint"><button type="button" class="button secondary" data-gia-print="${attr}">🖨 ${esc(i18n(label))}</button><button type="button" class="link-button" data-gia-layout="${attr}">📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>`;
    const out = (href, lab) => `<a class="gia-out" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n(lab))}</a>`;
    const head = (icon, title, help) => (UI().pageHeader ? UI().pageHeader({where: i18n('Réglages'), icon, title: i18n(title), help: esc(i18n(help))}) : `<h2>${icon} ${esc(i18n(title))}</h2>`);

    /* ═════════ Les pages des Réglages, le widget, les intentions ═════════ */
    function register() {
        const app = A(); const tabs = app.defaultMaintenanceTabs;
        if (tabs && !tabs.some(t => t[0] === 'preparer_apres')) tabs.push(['preparer_apres', '14d', '🕊️ Préparer l’après']);
        if (tabs && !tabs.some(t => t[0] === 'plan_321')) tabs.push(['plan_321', '14e', '💾 Plan 3-2-1 et santé des fichiers']);
        if (app.defaultDashboardBlocks && !app.defaultDashboardBlocks.some(x => x[0] === 'papiers_echeances')) {
            app.defaultDashboardBlocks.push(['papiers_echeances', '🗂️ Papiers à renouveler']);
            if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans.papiers_echeances = '6';
            if (app.dashboardWidgetInfo) app.dashboardWidgetInfo.papiers_echeances = 'Les papiers de la famille qui expirent bientôt (carte d’identité, passeport, contrats…) et les objets de valeur à faire estimer de nouveau. Jamais montré en consultation.';
        }
        if (ext.maintKeywords) Object.assign(ext.maintKeywords, {
            preparer_apres: 'préparer l’après héritage numérique comptes en ligne messagerie réseaux sociaux volontés funéraires obsèques inhumation crémation directives anticipées fin de vie personne de confiance papiers importants échéance passeport carte d’identité expiration arnaque héritage faux généalogiste escroquerie',
            plan_321: 'plan 3-2-1 sauvegarde trois copies deux supports hors de la maison empreinte sha-256 santé des fichiers photo abîmée disparue vérifier intégrité'});
    }
    register(); document.addEventListener('DOMContentLoaded', register, {once: true});

    /* ═════════ 🕊️ Préparer l'après ═════════ */
    const SUBS = [['digital', '🗝️', 'Mon héritage numérique'], ['funeral', '🕊️', 'Mes volontés funéraires'], ['directives', '📋', 'Directives anticipées'], ['papers', '🗂️', 'Papiers importants'], ['scams', '🛡️', 'Arnaques à l’héritage']];
    ext.maintenance.preparer_apres = async token => {
        const ws = document.querySelector('#workspace'); if (!ws) return;
        const st = S(), sub = SUBS.some(s => s[0] === st.giaTab) ? st.giaTab : 'digital';
        const top = head('🕊️', 'Préparer l’après', 'Ce que tes proches auront besoin de savoir un jour. Tout reste sur cet ordinateur, chiffré ; rien ne part sur Internet. Une feuille s’imprime pour la remettre à quelqu’un.');
        if (ro()) { ws.innerHTML = `<section class="page gia-page">${top}${notice('info', i18n('En mode consultation, cette page ne s’ouvre pas.'))}</section>`; return; }
        ws.innerHTML = `<section class="page gia-page" data-gia-page>${top}
            <nav class="gia-tabs" role="tablist" aria-label="${esc(i18n('Préparer l’après'))}">${SUBS.map(([k, ic, l]) => `<button type="button" role="tab" class="gia-tab" data-gia-sub="${k}" aria-selected="${k === sub}">${ic} ${esc(i18n(l))}</button>`).join('')}</nav>
            <div data-gia-body aria-live="polite"></div>
            <p class="gia-more gia-noprint">${esc(i18n('Voir aussi :'))} <button type="button" class="link-button" data-gia-go="transmettre">🕊 ${esc(i18n('Transmettre ma généalogie'))}</button>${ext.tresors?.open ? ` · <button type="button" class="link-button" data-gia-tresor="si-je-ne-suis-plus-la">🗝 ${esc(i18n('« Si je ne suis plus là » pour ma recherche'))}</button>` : ''} · <button type="button" class="link-button" data-gia-go="plan_321">💾 ${esc(i18n('Plan 3-2-1 et santé des fichiers'))}</button></p></section>`;
        const root = ws.querySelector('[data-gia-page]');
        root.querySelector('[role=tablist]').addEventListener('click', e => { const b = e.target.closest('[data-gia-sub]'); if (!b) return; st.giaTab = b.dataset.giaSub; root.querySelectorAll('[data-gia-sub]').forEach(x => x.setAttribute('aria-selected', String(x === b))); draw(); });
        const body = root.querySelector('[data-gia-body]');
        const draw = async () => { const k = st.giaTab && SUBS.some(s => s[0] === st.giaTab) ? st.giaTab : 'digital'; body.innerHTML = UI().spinner ? UI().spinner(i18n('Lecture…')) : '…'; body.dataset.giaShow = k;
            try { await ({digital: drawDigital, funeral: drawFuneral, directives: drawDirectives, papers: drawPapers, scams: drawScams})[k](body); } catch (e) { body.innerHTML = notice('error', e.message || String(e)); } };
        if (token !== S().workspaceToken) return;
        draw();
    };

    /* ── une liste chiffrée (comptes, papiers) : cartes + formulaire ── */
    async function listPage(body, kind, o) {
        let items = (await get('items', {kind})).items || [];
        const unread = items.filter(i => i.unreadable).length;
        const formHtml = (it = null) => { const d = it?.data || {}; return `<form class="gia-panel gia-form" data-gia-form data-lc-nosubmit${it ? ` data-id="${it.id}"` : ''}><h3>${esc(i18n(it ? o.editTitle : o.addTitle))}</h3>${o.form(d)}
            <div class="gia-acts"><button type="submit" class="button">${esc(i18n('Enregistrer'))}</button><button type="button" class="button secondary" data-gia-cancel>${esc(i18n('Fermer'))}</button></div></form>`; };
        const draw = () => {
            const list = o.sort ? o.sort(items.filter(i => !i.unreadable)) : items.filter(i => !i.unreadable);
            if (unread) setTimeout(() => ext.carnetsSecours?.place(body), 0); // 🔒 « Ouvrir mes carnets fermés » (app-carnets-vie.js)
            body.innerHTML = `${o.intro}${unread ? notice('warn', i18n('{n} élément(s) chiffré(s) sur un autre ordinateur ne peuvent pas être lus ici. La feuille imprimée là-bas en garde la copie.', {n: unread})) + '<div data-csec="ferme" data-csec-g="apres" hidden></div>' : ''}
                <div class="gia-acts gia-noprint"><button type="button" class="button" data-gia-add>${esc(i18n(o.addLabel))}</button>${o.extraActs ? o.extraActs() : ''}</div><div data-gia-formhost></div>
                <div class="gia-cards" data-gia-list>${list.length ? list.map(it => `<article class="gia-card" data-gia-item="${it.id}">${o.card(it)}<div class="gia-acts gia-noprint"><button type="button" class="button small secondary" data-gia-edit="${it.id}">✎ ${esc(i18n('Modifier'))}</button><button type="button" class="button small secondary" data-gia-del="${it.id}">🗑 ${esc(i18n('Retirer'))}</button></div></article>`).join('')
                    : `<p class="gia-empty">${esc(i18n(o.empty))}</p>`}</div>${printBar(kind, o.printLabel)}${o.after ? o.after() : ''}`;
        };
        const reload = async () => { items = (await get('items', {kind})).items || []; draw(); };
        const openForm = it => { const host = body.querySelector('[data-gia-formhost]'); host.innerHTML = formHtml(it); const f = host.querySelector('form'); const bad = guard(f); o.wire?.(f);
            f.querySelector('input,textarea,select')?.focus();
            f.addEventListener('submit', async e => { e.preventDefault(); if (bad()) return;
                try { const id = it?.id || 0, r = await post('item_save', {kind, id, data: formData(f)}); await reload();
                    undo(i18n(it ? '« {t} » modifié.' : '« {t} » ajouté.', {t: o.name(r.data)}), async () => { if (it) await post('item_save', {kind, id, data: r.prev || it.data}); else await post('item_delete', {id: r.id}); await reload(); });
                } catch (err) { toast(err.message, 'error'); } }); };
        body.onclick = async e => {
            if (e.target.closest('[data-gia-add]')) return openForm(null);
            if (e.target.closest('[data-gia-cancel]')) { body.querySelector('[data-gia-formhost]').innerHTML = ''; return; }
            const ed = e.target.closest('[data-gia-edit]'); if (ed) return openForm(items.find(i => i.id === Number(ed.dataset.giaEdit)));
            const del = e.target.closest('[data-gia-del]');
            if (del) { const it = items.find(i => i.id === Number(del.dataset.giaDel)); try { await post('item_delete', {id: it.id}); await reload(); undo(i18n('« {t} » retiré.', {t: o.name(it.data)}), async () => { await post('item_restore', {id: it.id}); await reload(); }); } catch (err) { toast(err.message, 'error'); } return; }
            const pr = e.target.closest('[data-gia-print]'); if (pr) return print(o.sheet(items.filter(i => !i.unreadable)), i18n('Imprimé le {d}. Gardé chiffré sur l’ordinateur ; cette feuille est la copie à remettre.', {d: frDate(today())}));
            if (e.target.closest('[data-gia-layout]')) return toLayout(o.sheet(items.filter(i => !i.unreadable)));
            o.click?.(e, reload);
        };
        body.onchange = e => o.change?.(e, reload);
        draw();
    }

    /* 🗝️ Mon héritage numérique */
    function drawDigital(body) {
        const C = K();
        return listPage(body, 'account', {
            intro: `<p class="gia-lead">${esc(i18n('La liste de tes comptes en ligne (messagerie, photos, réseaux, banque en ligne) avec, pour chacun, ce que tu souhaites. Seulement où trouver l’accès et qui prévenir.'))}</p>${NOPW()}`,
            addLabel: '＋ Un compte', addTitle: 'Un compte en ligne', editTitle: 'Modifier le compte', empty: 'Aucun compte noté pour l’instant.', printLabel: 'Imprimer la liste', name: d => d?.service || '',
            form: d => `${field('service', 'Le service', d.service, {max: 160, ph: i18n('ex. la messagerie, l’album photo en ligne')})}
                <label class="gia-f"><span>${esc(i18n('Sorte de compte'))}</span><select name="category">${C.ACCOUNT_CATS.map(([k, ic, l]) => `<option value="${k}"${(d.category || 'mail') === k ? ' selected' : ''}>${ic} ${esc(i18n(l))}</option>`).join('')}</select></label>
                <fieldset class="gia-fs"><legend>${esc(i18n('Ce que je souhaite'))}</legend>${radios('wish', C.WISHES, d.wish || 'transmit')}</fieldset>
                <div data-gia-to${(d.wish || 'transmit') === 'transmit' ? '' : ' hidden'}>${field('to', 'À qui', d.to, {max: 160, ph: 'Claire VALOMBRE'})}</div>
                ${field('access', 'Où trouver l’accès', d.access, {area: 2, ph: i18n('ex. une enveloppe chez le notaire ; le carnet bleu du secrétaire')})}
                ${field('notify', 'Qui prévenir', d.notify, {area: 2})}
                <details class="gia-adv"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary>${field('note', 'Une note', d.note, {area: 3, max: 1200})}</details>`,
            wire: f => f.addEventListener('change', () => { const w = f.querySelector('[name=wish]:checked')?.value; f.querySelector('[data-gia-to]').hidden = w !== 'transmit'; }),
            card: it => { const d = it.data, c = C.label(C.ACCOUNT_CATS, d.category), w = C.label(C.WISHES, d.wish);
                return `<h4>${c[1]} ${esc(d.service)}</h4><p><b>${esc(i18n(w[1]))}</b>${d.wish === 'transmit' && d.to ? ` — ${esc(i18n('à {who}', {who: d.to}))}` : ''}</p>${d.access ? `<p>🔑 ${esc(d.access)}</p>` : ''}${d.notify ? `<p>📣 ${esc(d.notify)}</p>` : ''}`; },
            sheet: items => C.accountsSheet(items, i18n),
        });
    }

    /* ── une page chiffrée unique (volontés, directives) ── */
    async function onePage(body, kind, o) {
        const r = await get('page', {kind}); let data = r.data || {};
        if (r.unreadable) setTimeout(() => ext.carnetsSecours?.place(body), 0);
        body.innerHTML = `${o.intro}${r.unreadable ? notice('warn', i18n('Cette page a été chiffrée sur un autre ordinateur et ne peut pas être lue ici.')) + '<div data-csec="ferme" data-csec-g="apres" hidden></div>' : ''}
            <form class="gia-panel gia-form" data-gia-form data-lc-nosubmit>${o.form(data)}<div class="gia-acts"><button type="submit" class="button">${esc(i18n('Enregistrer'))}</button><span class="gia-saved" data-gia-saved role="status">${r.updated_at ? esc(i18n('Enregistré le {d}', {d: frDate(window.LCNDA_I18N.jourIci(r.updated_at))})) : ''}</span></div></form>
            ${printBar(kind, o.printLabel)}${o.after || ''}`;
        const f = body.querySelector('form'), bad = guard(f); o.wire?.(f);
        f.addEventListener('submit', async e => { e.preventDefault(); if (bad()) return;
            try { const res = await post('page_save', {kind, data: formData(f)}); data = res.data; body.querySelector('[data-gia-saved]').textContent = i18n('✓ Enregistré');
                undo(i18n('« {t} » enregistré.', {t: i18n(o.title)}), async () => { await post('page_save', {kind, data: res.prev}); await onePage(body, kind, o); }); } catch (err) { toast(err.message, 'error'); } });
        body.onclick = e => {
            const pr = e.target.closest('[data-gia-print]'); if (pr) return print(o.sheet(formData(f)), o.foot);
            if (e.target.closest('[data-gia-layout]')) return toLayout(o.sheet(formData(f)));
            o.click?.(e);
        };
        body.onchange = null;
    }
    /* 🕊️ Mes volontés funéraires */
    function drawFuneral(body) {
        const C = K();
        return onePage(body, 'funeral', {title: 'Mes volontés funéraires', printLabel: 'Imprimer pour un proche', sheet: d => C.funeralSheet(d, i18n),
            intro: `<p class="gia-lead">${esc(i18n('Une page simple : ce que tu souhaites pour tes obsèques. Elle reste rangée ici, confidentielle ; l’app ne la montre jamais d’elle-même. Imprime-la pour la remettre à un proche.'))}</p>`,
            form: d => `<fieldset class="gia-fs"><legend>${esc(i18n('Inhumation ou crémation'))}</legend>${radios('mode', C.FUNERAL_MODES, d.mode || 'undecided')}</fieldset>
                ${field('place', 'Le lieu (cimetière, caveau de famille…)', d.place, {area: 2})}
                <div data-gia-ashes${d.mode === 'cremation' ? '' : ' hidden'}>${field('ashes', 'Les cendres (jardin du souvenir, columbarium, dispersion…)', d.ashes, {area: 2})}</div>
                <fieldset class="gia-fs"><legend>${esc(i18n('La cérémonie'))}</legend>${radios('ceremony', C.CEREMONIES, d.ceremony || 'undecided')}</fieldset>
                ${field('music', 'La musique', d.music, {area: 2, max: 1200})}${field('text', 'Un texte à lire', d.text, {area: 4, max: 4000})}${field('notify', 'Qui prévenir', d.notify, {area: 3, max: 1200})}
                <fieldset class="gia-fs"><legend>${esc(i18n('Contrat obsèques'))}</legend>${radios('contract', C.CONTRACTS, d.contract || 'none')}</fieldset>
                <div data-gia-contract${d.contract === 'yes' ? '' : ' hidden'}>${field('contract_who', 'Organisme', d.contract_who, {max: 300})}${field('contract_where', 'Où est le contrat', d.contract_where, {area: 2})}</div>
                <details class="gia-adv"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary>${field('note', 'Un mot de plus', d.note, {area: 4, max: 4000})}</details>`,
            wire: f => f.addEventListener('change', () => { f.querySelector('[data-gia-ashes]').hidden = f.querySelector('[name=mode]:checked')?.value !== 'cremation'; f.querySelector('[data-gia-contract]').hidden = f.querySelector('[name=contract]:checked')?.value !== 'yes'; }),
            after: `<p class="gia-more gia-noprint">${esc(i18n('Une concession au cimetière ?'))} <button type="button" class="link-button" data-gia-conc>⚱️ ${esc(i18n('Concessions funéraires'))}</button> <small class="gia-hint">${esc(i18n('(dans la boîte à outils d’un dossier de succession)'))}</small></p>`,
            click: e => { if (e.target.closest('[data-gia-conc]')) A().setModule?.('successoral'); },
            foot: i18n('Ce document exprime des souhaits ; il ne remplace pas un testament.')});
    }
    /* 📋 Directives anticipées */
    function drawDirectives(body) {
        const C = K();
        return onePage(body, 'directives', {title: 'Directives anticipées', printLabel: 'Imprimer pour signer', sheet: d => C.directivesSheet(d, i18n),
            intro: `<p class="gia-lead">${esc(i18n('Les directives anticipées disent, avec tes mots, ce que tu souhaites pour ta fin de vie si un jour tu ne peux plus t’exprimer. Elles s’écrivent sur papier, datées et signées ; tu peux les changer ou les annuler à tout moment.'))}</p>
                ${notice('info', i18n('L’app ne donne aucun avis médical et n’envoie rien : parles-en avec ton médecin. Le modèle officiel et ses explications sont sur service-public.fr (cherche « directives anticipées »).'))}
                <p class="gia-noprint">${out('https://www.service-public.fr/', 'service-public.fr : le site officiel de l’administration française')}</p>`,
            form: d => `<h3>1. ${esc(i18n('Ma situation'))}</h3>${radios('situation', C.SITUATIONS, d.situation || 'unsaid')}
                <h3>2. ${esc(i18n('Mes souhaits, avec mes mots'))}</h3>
                ${field('wishes_life', 'Si je ne peux plus m’exprimer : les traitements qui me maintiendraient en vie (ce que j’accepte, ce que je refuse)', d.wishes_life, {area: 4, max: 4000})}
                ${field('wishes_pain', 'La douleur, le confort, l’apaisement', d.wishes_pain, {area: 3, max: 4000})}
                ${field('wishes_other', 'Mes autres souhaits (présence des proches, croyances…)', d.wishes_other, {area: 3, max: 4000})}
                ${field('place', 'Où je souhaiterais être', d.place, {max: 600})}
                <h3>3. ${esc(i18n('Ma personne de confiance'))}</h3><p class="gia-hint">${esc(i18n('Elle sera consultée si tu ne peux plus t’exprimer. Elle signe aussi la feuille, pour dire qu’elle accepte.'))}</p>
                ${field('trusted_name', 'Son nom', d.trusted_name, {max: 160, ph: 'Paul LACOMBE'})}${field('trusted_link', 'Son lien avec moi', d.trusted_link, {max: 160})}${field('trusted_contact', 'Comment la joindre', d.trusted_contact, {area: 2})}
                ${check('trusted_told', 'Je l’ai prévenue', d.trusted_told)}
                <h3>4. ${esc(i18n('Où sera rangée la feuille signée'))}</h3>${field('kept_where', 'Où elle est rangée', d.kept_where, {area: 2})}${check('doctor', 'Mon médecin en a une copie', d.doctor)}`,
            foot: i18n('Les nom, prénoms, date et lieu de naissance s’écrivent à la main sur la feuille : l’app ne les garde pas.')});
    }

    /* 🗂️ Le coffre des papiers importants */
    function drawPapers(body) {
        const C = K(), P = prefs();
        return listPage(body, 'paper', {
            intro: `<p class="gia-lead">${esc(i18n('Les papiers de la famille vivante : où ils sont rangés et quand ils expirent. Un rappel {n} jours avant, dans le widget « 🗂️ Papiers à renouveler » du Tableau de bord. Jamais de numéro de pièce.', {n: P.warn}))}</p>`,
            addLabel: '＋ Un papier', addTitle: 'Un papier important', editTitle: 'Modifier le papier', empty: 'Aucun papier noté pour l’instant.', printLabel: 'Imprimer la liste',
            name: d => [i18n(C.label(C.PAPER_TYPES, d?.type)[2]), d?.holder].filter(Boolean).join(' — '),
            sort: items => C.sortPapers(items, today(), P.warn),
            form: d => `<label class="gia-f"><span>${esc(i18n('Le papier'))}</span><select name="type">${C.PAPER_TYPES.map(([k, ic, l]) => `<option value="${k}"${(d.type || 'cni') === k ? ' selected' : ''}>${ic} ${esc(i18n(l))}</option>`).join('')}</select></label>
                ${field('label', 'Précision', d.label, {max: 160, ph: i18n('ex. assurance de la maison')})}${field('holder', 'À qui', d.holder, {max: 160, ph: 'Léa DURAND'})}
                ${field('where', 'Où il est rangé', d.where, {area: 2})}${field('expiry', 'Expire le', d.expiry, {type: 'date', max: 10})}
                <details class="gia-adv"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary>${field('note', 'Une note', d.note, {area: 3, max: 1200})}</details>`,
            card: it => { const d = it.data, ty = C.label(C.PAPER_TYPES, d.type), s = it.st || C.paperState(d.expiry, today(), P.warn);
                const b = {expired: ['red', i18n('Expiré depuis le {d}', {d: frDate(d.expiry)})], soon: ['yellow', i18n('Expire le {d}', {d: frDate(d.expiry)})], ok: ['green', i18n('Valable jusqu’au {d}', {d: frDate(d.expiry)})], none: ['grey', i18n('Sans date')]}[s.state];
                return `<h4>${ty[1]} ${esc(i18n(ty[2]))}${d.label ? ` — ${esc(d.label)}` : ''}</h4><p><span class="gia-badge is-${b[0]}">${esc(b[1])}</span></p>${d.holder ? `<p>👤 ${esc(d.holder)}</p>` : ''}${d.where ? `<p>📍 ${esc(d.where)}</p>` : ''}`; },
            sheet: items => C.papersSheet(items, today(), P.warn, i18n),
            extraActs: () => `<button type="button" class="button secondary" data-gia-widget>＋ ${esc(i18n('Mettre le widget au Tableau de bord'))}</button>`,
            after: () => `<details class="gia-adv gia-noprint"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary><label class="gia-f gia-small"><span>${esc(i18n('Prévenir combien de jours avant'))}</span><input type="number" min="1" max="365" value="${P.warn}" data-gia-warn></label>
                <p class="gia-hint">${esc(i18n('Le même délai que pour les pièces d’identité des héritiers (Recherche d’héritiers) : 60 jours au départ.'))}</p></details>`,
            click: e => { if (e.target.closest('[data-gia-widget]')) addWidget(); },
            change: e => { const w = e.target.closest('[data-gia-warn]'); if (w) { setPrefs({warn: Number(w.value) || 60}); drawPapers(body); } },
        });
    }
    function addWidget() {
        const app = A(); if (!app.dashboardBlockSettings || !app.saveDashboardBlockSettings || !app.dashboardNewWidget) return toast(i18n('Tableau de bord → ✎ Personnaliser → ＋ Ajouter un widget → « 🗂️ Papiers à renouveler ».'));
        const set = app.dashboardBlockSettings();
        if ((set.widgets || []).some(w => w.type === 'papiers_echeances')) return toast(i18n('Le widget est déjà sur le Tableau de bord.'));
        const w = app.dashboardNewWidget('papiers_echeances', {width: '6'}); set.widgets.push(w); app.saveDashboardBlockSettings(set);
        undo(i18n('Widget « 🗂️ Papiers à renouveler » ajouté au Tableau de bord.'), () => { const s2 = app.dashboardBlockSettings(); s2.widgets = s2.widgets.filter(x => x.id !== w.id); app.saveDashboardBlockSettings(s2); });
    }

    /* 🛡️ Arnaques à l'héritage et faux généalogistes (un guide : rien n'est gardé) */
    function drawScams(body) {
        const C = K(), sh = C.scamSheet(i18n);
        body.innerHTML = `<p class="gia-lead">${esc(i18n('« Vous héritez d’un parent inconnu », des frais à payer d’avance, un faux site d’archives payant : coche ce que dit le courrier reçu. Tout se lit ici, sans rien envoyer ; rien n’est gardé.'))}</p>
            <section class="gia-panel"><h3>${esc(i18n('Les signes d’un courrier suspect'))}</h3><div class="gia-checks" data-gia-signs>${C.SIGNS.map(([k, l]) => check('sign_' + k, l, false)).join('')}</div><div data-gia-verdict aria-live="polite"></div>
                <div class="gia-acts"><button type="button" class="button secondary" data-gia-reset>↺ ${esc(i18n('Tout décocher'))}</button></div></section>
            <section class="gia-panel"><h3>${esc(i18n('Ce que fait un vrai généalogiste successoral'))}</h3><ul>${C.GENUINE.map(g => `<li>${esc(i18n(g))}</li>`).join('')}</ul></section>
            <section class="gia-panel"><h3>${esc(i18n('Que faire ?'))}</h3><ul>${C.RECOURSE.map(g => `<li>${esc(i18n(g))}</li>`).join('')}</ul>
                <p class="gia-links">${out('https://www.cybermalveillance.gouv.fr/', 'cybermalveillance.gouv.fr : l’aide officielle contre les arnaques en ligne')} ${out('https://www.service-public.fr/', 'service-public.fr : les démarches officielles (plainte, succession)')}</p></section>
            ${printBar('scams', 'Imprimer le guide')}`;
        const verdict = () => { const ks = [...body.querySelectorAll('[data-gia-signs] input:checked')].map(i => i.name.slice(5)), L = C.scamLevel(ks);
            body.querySelector('[data-gia-verdict]').innerHTML = L.level === 'none' ? '' : notice(L.level === 'scam' ? 'error' : 'warn', L.level === 'scam' ? i18n('{n} signes : c’est très probablement une arnaque. Ne paie rien et ne réponds pas ; montre le courrier à un notaire.', {n: L.n}) : L.fees ? i18n('Un vrai héritage ne demande jamais d’argent d’avance : ne paie rien.') : i18n('Un signe : reste prudent, et vérifie auprès du notaire avec un numéro trouvé toi-même.')); };
        body.onchange = verdict;
        body.onclick = e => {
            if (e.target.closest('[data-gia-reset]')) { body.querySelectorAll('[data-gia-signs] input').forEach(i => { i.checked = false; }); verdict(); return; }
            if (e.target.closest('[data-gia-print]')) return print(sh);
            if (e.target.closest('[data-gia-layout]')) return toLayout(sh);
        };
    }

    /* ═════════ 💾 Plan 3-2-1 et santé des fichiers ═════════ */
    const TICKS = [['usb', 'Une copie sur une clé USB'], ['disk', 'Une copie sur un disque dur externe'], ['cloud', 'Une copie sur un service en ligne'], ['family', 'Une copie chez un proche'], ['offsite', 'Une copie rangée hors de la maison (bureau, coffre…)']];
    let fpStop = false, fpRunning = false;
    ext.maintenance.plan_321 = async token => {
        const ws = document.querySelector('#workspace'); if (!ws) return;
        const top = head('💾', 'Plan 3-2-1 et santé des fichiers', '3 copies, sur 2 supports, dont 1 hors de la maison. L’app dit où tu en es, et vérifie que tes photos et documents n’ont pas été abîmés.');
        if (ro()) { ws.innerHTML = `<section class="page gia-page">${top}${notice('info', i18n('En mode consultation, cette page ne s’ouvre pas.'))}</section>`; return; }
        const safe = p => p.catch(() => null);
        const [au, off, va, pg, fp] = await Promise.all([safe(A().api('autobackup_status')), safe(A().api('offsite_status')), safe(A().api('vault_status')), safe(get('page', {kind: 'plan321'})), safe(get('fp'))]);
        if (token !== S().workspaceToken || S().maintenanceTab !== 'plan_321') return;
        const ticks = pg?.data || {};
        const P = K().plan321({auto: au, offsite: off, vault: va, ticks});
        const tile = (ok, big, lab, sub) => `<div class="gia-tile${ok ? ' is-ok' : ''}"><b>${big}</b><span>${esc(i18n(lab))}</span><small>${ok ? '✓ ' + esc(i18n('fait')) : '✗ ' + esc(i18n(sub))}</small></div>`;
        const known = [au?.last_ok_time ? i18n('🗓 Sauvegarde automatique : dernière le {d}.', {d: frDate(au.last_ok_time.slice(0, 10))}) : i18n('🗓 Sauvegarde automatique : pas encore faite.'),
            off?.last ? i18n('🛟 Copie hors de cet ordinateur : il y a {n} jour(s).', {n: off.days ?? 0}) : i18n('🛟 Copie hors de cet ordinateur : aucune.'),
            off?.remote ? i18n('☁️ Copie chiffrée en ligne : réglée.') : '', va?.last_sent_days != null ? i18n('🏦 Copie chez un cousin : il y a {n} jour(s).', {n: va.last_sent_days}) : i18n('🏦 Copie chez un cousin : aucune.')].filter(Boolean);
        ws.innerHTML = `<section class="page gia-page" data-gia-321>${top}
            <div class="gia-tiles">${tile(P.ok.copies, `${P.copies}/3`, 'copies', 'il en manque')}${tile(P.ok.supports, `${P.supports}/2`, 'supports différents', 'tout est au même endroit')}${tile(P.ok.away, `${Math.min(P.away, 9)}/1`, 'hors de la maison', 'aucune copie dehors')}</div>
            ${P.all ? notice('success', i18n('Le plan 3-2-1 est rempli. Pense à refaire les copies de temps en temps.')) : notice('warn', i18n('Le plan 3-2-1 n’est pas encore rempli : une copie de plus, ailleurs, et ta généalogie survit à une panne, un vol ou un incendie.'))}
            <section class="gia-panel"><h3>${esc(i18n('Ce que l’app sait'))}</h3><ul>${known.map(k => `<li>${esc(k)}</li>`).join('')}</ul><p class="gia-acts"><button type="button" class="link-button" data-gia-go="sauvegarde">🗓 ${esc(i18n('Sauvegarde automatique'))}</button> <button type="button" class="link-button" data-gia-go="cousin_vault">🏦 ${esc(i18n('Copie chez un cousin'))}</button> <button type="button" class="link-button" data-gia-go="export">🛟 ${esc(i18n('Copie hors de cet ordinateur'))}</button></p></section>
            <form class="gia-panel" data-gia-ticks data-lc-nosubmit><h3>${esc(i18n('Ce que tu sais, et que l’app ne peut pas voir'))}</h3><div class="gia-checks">${TICKS.map(([k, l]) => check(k, l, ticks[k])).join('')}</div></form>
            <section class="gia-panel" data-gia-fp><h3>🔎 ${esc(i18n('Santé des fichiers'))}</h3><div data-gia-fpbody></div></section></section>`;
        const root = ws.querySelector('[data-gia-321]');
        root.querySelector('[data-gia-ticks]').addEventListener('change', async e => {
            const f = e.currentTarget, before = {...ticks}, next = formData(f);
            try { await post('page_save', {kind: 'plan321', data: next}); undo(i18n('Copies cochées enregistrées.'), async () => { await post('page_save', {kind: 'plan321', data: pg?.data ? before : null}); ext.maintenance.plan_321(++S().workspaceToken); }); ext.maintenance.plan_321(++S().workspaceToken); }
            catch (err) { toast(err.message, 'error'); }
        });
        drawFp(root.querySelector('[data-gia-fpbody]'), fp);
    };
    function drawFp(box, st) {
        if (!st || st.locked) { box.innerHTML = notice('info', i18n('Rien à vérifier pour l’instant.')); return; }
        const pct = st.total ? Math.round(100 * (st.done || 0) / st.total) : 0;
        const row = (r, act, lab) => `<li><span>${esc(r.title || r.path)}</span> <small class="gia-hint">${esc(r.path)}</small> <button type="button" class="button small secondary" data-gia-fp-${act}="${esc(r.path)}">${esc(i18n(lab))}</button></li>`;
        box.innerHTML = `<p>${esc(i18n('{n} fichier(s) de médias. L’app calcule une empreinte (SHA-256) de chacun ; la fois suivante, elle dit si l’un d’eux a changé ou a disparu.', {n: st.total}))}</p>
            ${st.last ? `<p>${esc(i18n('Dernière vérification : {d} · {ok} intact(s)', {d: frDate(st.last.slice(0, 10)), ok: st.ok}))}</p>` : `<p class="gia-hint">${esc(i18n('Jamais calculées : le premier calcul peut être long sur une grosse collection (il reprend où il s’était arrêté).'))}</p>`}
            <div class="gia-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(i18n('Avancement'))}"><i style="width:${pct}%"></i></div><p class="gia-hint" data-gia-fp-count>${st.running ? esc(i18n('{d} / {t} fichiers', {d: st.done, t: st.total})) : ''}</p>
            <div class="gia-acts"><button type="button" class="button" data-gia-fp-run>${st.running ? '▶ ' + esc(i18n('Reprendre')) : st.last ? '🔎 ' + esc(i18n('Vérifier maintenant')) : '🔎 ' + esc(i18n('Calculer les empreintes'))}</button><button type="button" class="button secondary" data-gia-fp-pause hidden>⏸ ${esc(i18n('Pause'))}</button></div>
            ${st.changed.length ? `<h4>⚠️ ${esc(i18n('Modifiés depuis la dernière fois ({n})', {n: st.changed.length}))}</h4><p class="gia-hint">${esc(i18n('Une photo retouchée change d’empreinte : c’est normal. Sinon, reprends le fichier dans une sauvegarde.'))}</p><ul class="gia-fplist">${st.changed.map(r => row(r, 'accept', '✓ C’est voulu')).join('')}</ul>` : ''}
            ${st.missing.length ? `<h4>❌ ${esc(i18n('Disparus ({n})', {n: st.missing.length}))}</h4><p class="gia-hint">${esc(i18n('Le fichier n’est plus dans le dossier des médias : reprends-le dans une sauvegarde.'))}</p><ul class="gia-fplist">${st.missing.map(r => row(r, 'forget', '✕ Oublier')).join('')}</ul>` : ''}
            ${st.last && !st.changed.length && !st.missing.length ? notice('success', i18n('Aucun fichier abîmé ni disparu.')) : ''}
            <details class="gia-adv"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary><button type="button" class="button small secondary" data-gia-fp-restart>↺ ${esc(i18n('Recommencer depuis le début'))}</button></details>`;
        const refresh = async () => drawFp(box, await get('fp'));
        const run = async restart => {
            if (fpRunning) return; fpRunning = true; fpStop = false;
            const btn = box.querySelector('[data-gia-fp-run]'), pause = box.querySelector('[data-gia-fp-pause]'), meter = box.querySelector('.gia-meter'), cnt = box.querySelector('[data-gia-fp-count]');
            btn.disabled = true; pause.hidden = false;
            try {
                let first = !!restart;
                for (;;) {
                    const r = await post('fp_run', first ? {restart: 1} : {}); first = false;
                    const p = r.total ? Math.round(100 * r.done / r.total) : 100; meter.setAttribute('aria-valuenow', String(p)); meter.firstElementChild.style.width = p + '%'; cnt.textContent = i18n('{d} / {t} fichiers', {d: r.done, t: r.total});
                    if (r.finished) { toast(i18n('✓ Empreintes vérifiées.'), 'success'); break; }
                    if (fpStop || !box.isConnected) { toast(i18n('⏸ En pause : « ▶ Reprendre » repart où le calcul s’est arrêté.')); break; }
                }
            } catch (err) { toast(err.message, 'error'); }
            fpRunning = false; if (box.isConnected) await refresh();
        };
        box.onclick = async e => {
            if (e.target.closest('[data-gia-fp-run]')) return run(false);
            if (e.target.closest('[data-gia-fp-restart]')) return run(true);
            if (e.target.closest('[data-gia-fp-pause]')) { fpStop = true; return; }
            const a = e.target.closest('[data-gia-fp-accept], [data-gia-fp-forget]'); if (!a) return;
            const acc = a.hasAttribute('data-gia-fp-accept'), path = acc ? a.dataset.giaFpAccept : a.dataset.giaFpForget;
            try { const r = await post(acc ? 'fp_accept' : 'fp_forget', {paths: [path]}); await refresh();
                undo(i18n(acc ? 'Nouvelle empreinte gardée pour « {p} ».' : '« {p} » oublié.', {p: path}), async () => { await post('fp_undo', {prev: r.prev}); await refresh(); }); } catch (err) { toast(err.message, 'error'); }
        };
    }

    /* ═════════ 🗂️ le widget du Tableau de bord ═════════ */
    ext.dashboard.papiers_echeances = {
        load: () => (ro() ? Promise.resolve({locked: true}) : get('due', {warn: prefs().warn, years: prefs().years, today: today()}).catch(() => null)),
        render: (index, widget, span, data) => {
            const C = K(); let body;
            if (!data || data.locked) body = `<p class="gia-hint">${esc(i18n('Rien à montrer ici.'))}</p>`;
            else {
                const pp = (data.papers || []).map(p => { const ty = C.label(C.PAPER_TYPES, p.type); return `<li class="gia-due is-${p.state}">${ty[1]} <b>${esc(i18n(ty[2]))}</b>${p.holder ? ` — ${esc(p.holder)}` : ''} · <span class="gia-badge is-${p.state === 'expired' ? 'red' : 'yellow'}">${esc(p.state === 'expired' ? i18n('expiré') : i18n('dans {n} j', {n: p.days}))}</span></li>`; });
                const vv = (data.values || []).length ? [`<li>💍 ${esc(i18n('{n} objet(s) de valeur à faire estimer de nouveau', {n: data.values.length}))}</li>`] : [];
                body = pp.length || vv.length ? `<ul class="gia-duelist">${pp.join('')}${vv.join('')}</ul>` : `<p>✓ ${esc(i18n('Aucun papier à renouveler dans les {n} jours.', {n: data.warn || prefs().warn}))}</p>`;
            }
            return A().card(index, i18n('🗂️ Papiers à renouveler'), '', `<div data-gia-widget-body>${body}<p class="gia-acts"><button type="button" class="link-button" data-gia-go="preparer_apres:papers">${esc(i18n('Ouvrir le coffre des papiers'))}</button></p></div>`, span);
        },
    };

    /* ═════════ 💍 Objets de valeur pour l'assurance (🏺 l'inventaire des objets de famille, prolongé) ═════════ */
    const mediaUrl = f => new URL(`media/${encodeURIComponent(f)}`, location.href).href;
    function decorateObjects() {
        const F = ext.tresorFeatures || [], f = F.find(x => x.key === 'objets-famille'); if (!f || f.__gia) return !!f;
        const base = f.render; f.__gia = true;
        f.render = async (host, T) => { await base(host, T); try { await valuables(host, T); } catch (err) { console.error(err); } };
        return true;
    }
    async function valuables(host, T) {
        let more = host.parentElement?.querySelector(':scope > [data-gia-values]');
        if (!more) { more = document.createElement('section'); more.className = 'gia-values gia-panel'; more.dataset.giaValues = ''; host.after(more); }
        if (ro()) { more.remove(); return; } // jamais en consultation ni pour un invité : ni valeur, ni estimation
        const P = prefs(), C = K();
        let objs = [], vals = {};
        const load = async () => { const [o, v] = await Promise.all([A().api('family_objects').then(r => r.objects || []).catch(() => []), get('values').catch(() => ({values: {}}))]); objs = o; vals = v.locked ? {} : (v.values || {}); };
        const imgs = o => (o.media || []).filter(m => m.media_type === 'image');
        const sheetObjs = () => objs.map(o => { const x = vals[o.id] || {}, im = imgs(o), det = im.find(m => Number(m.id) === Number(x.detail_media)), main = im.find(m => m !== det) || im[0];
            return {id: o.id, title: o.title, description: o.description || '', where: o.location_text || '', img: main ? mediaUrl(main.filename) : '', detail: det ? mediaUrl(det.filename) : ''}; });
        const sheet = (only = null) => C.valuablesSheet(only ? sheetObjs().filter(o => Number(o.id) === only) : sheetObjs(), vals, i18n, lang());
        const draw = () => {
            const rows = objs.map(o => { const x = vals[o.id], due = C.valueDue(x, today(), P.years);
                return `<tr data-gia-obj="${o.id}"><td><b>${esc(o.title)}</b></td><td>${x?.value != null ? esc(C.euro(x.value, lang())) : `<span class="gia-hint">${x?.unreadable ? `🔒 ${esc(i18n('chiffré sur un autre ordinateur'))}` : '—'}</span>`}</td>
                    <td>${x?.date ? `${esc(frDate(x.date))}${x.by ? ` · ${esc(x.by)}` : ''}${due.late ? ` <span class="gia-badge is-yellow">${esc(i18n('à refaire'))}</span>` : ''}` : ''}</td><td>${x?.ref ? esc(x.ref) : ''}</td>
                    <td class="gia-noprint"><button type="button" class="button small secondary" data-gia-val="${o.id}">✎ ${esc(i18n('Estimation'))}</button>${x?.value ? ` <button type="button" class="button small secondary" data-gia-val-print="${o.id}">🖨</button>` : ''}</td></tr><tr data-gia-valform="${o.id}" hidden><td colspan="5"></td></tr>`; }).join('');
            const late = objs.filter(o => C.valueDue(vals[o.id], today(), P.years).late).length;
            more.innerHTML = `<h3>💍 ${esc(i18n('Objets de valeur pour l’assurance'))}</h3><p class="gia-hint">${esc(i18n('Valeur estimée, qui l’a estimée et quand, facture ou certificat, photo de détail (poinçon, signature). Chiffré sur cet ordinateur ; jamais montré en consultation ni dans un export.'))}</p>
                ${late ? notice('warn', i18n('{n} estimation(s) ont plus de {y} ans : fais-les refaire.', {n: late, y: P.years})) : ''}
                ${objs.length ? `<div class="gia-wrap"><table class="gia-table"><thead><tr><th>${esc(i18n('Objet'))}</th><th>${esc(i18n('Valeur estimée'))}</th><th>${esc(i18n('Estimation'))}</th><th>${esc(i18n('Facture ou certificat'))}</th><th class="gia-noprint"></th></tr></thead><tbody>${rows}</tbody></table></div>
                <p><b>${esc(i18n('Total estimé : {sum}', {sum: C.euro(C.total(Object.fromEntries(objs.map(o => [o.id, vals[o.id]]).filter(([, v]) => v))), lang())}))}</b></p>` : `<p class="gia-empty">${esc(i18n('Aucun objet de famille pour l’instant.'))}</p>`}
                ${printBar('values', 'Fiche pour l’assureur')}
                <details class="gia-adv gia-noprint"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary><label class="gia-f gia-small"><span>${esc(i18n('Refaire une estimation au bout de combien d’années'))}</span><input type="number" min="1" max="30" value="${P.years}" data-gia-years></label></details>`;
        };
        const form = o => { const x = vals[o.id] || {}, im = imgs(o);
            return `<form class="gia-form gia-valform" data-lc-nosubmit>${field('value', 'Valeur estimée (€)', x.value != null ? String(x.value) : '', {max: 20, ph: '1200'})}${field('date', 'Date de l’estimation', x.date, {type: 'date', max: 10})}
                ${field('by', 'Estimée par', x.by, {max: 300, ph: i18n('ex. un commissaire-priseur, un bijoutier')})}${field('ref', 'Facture ou certificat (référence)', x.ref, {max: 300})}
                <label class="gia-f"><span>${esc(i18n('Photo de détail (poinçon, signature)'))}</span><select name="detail_media"><option value="0">${esc(i18n('— aucune —'))}</option>${im.map(m => `<option value="${m.id}"${Number(x.detail_media) === Number(m.id) ? ' selected' : ''}>${esc(m.title || m.filename)}</option>`).join('')}</select>${im.length ? '' : `<small class="gia-hint">${esc(i18n('Ajoute d’abord la photo à l’objet (✎ Modifier l’objet).'))}</small>`}</label>
                <details class="gia-adv"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary><label class="gia-f gia-small"><span>${esc(i18n('Refaire l’estimation au bout de (années)'))}</span><input type="number" name="years" min="0" max="30" value="${x.years || ''}" placeholder="${P.years}"></label>${field('note', 'Une note', x.note, {area: 2, max: 1200})}</details>
                <div class="gia-acts"><button type="submit" class="button">${esc(i18n('Enregistrer'))}</button>${x.value != null || x.date ? `<button type="button" class="button secondary" data-gia-val-clear>${esc(i18n('Effacer l’estimation'))}</button>` : ''}<button type="button" class="button secondary" data-gia-cancel>${esc(i18n('Fermer'))}</button></div></form>`; };
        const save = async (o, data) => { try { const r = await post('value_save', {object_id: o.id, data}); await load(); draw();
            undo(i18n('Estimation de « {t} » enregistrée.', {t: o.title}), async () => { await post('value_save', {object_id: o.id, data: r.prev}); await load(); draw(); }); } catch (err) { toast(err.message, 'error'); } };
        more.onclick = async e => {
            const b = e.target.closest('[data-gia-val]');
            if (b) { const o = objs.find(x => Number(x.id) === Number(b.dataset.giaVal)), tr = more.querySelector(`[data-gia-valform="${o.id}"]`); tr.hidden = !tr.hidden; if (tr.hidden) return;
                tr.firstElementChild.innerHTML = form(o); const f = tr.querySelector('form'), bad = guard(f);
                f.addEventListener('submit', ev => { ev.preventDefault(); if (bad()) return; const d = formData(f); save(o, {...d, years: Number(d.years) || 0, detail_media: Number(d.detail_media) || 0}); });
                f.addEventListener('click', ev => { if (ev.target.closest('[data-gia-cancel]')) tr.hidden = true; if (ev.target.closest('[data-gia-val-clear]')) save(o, null); }); f.querySelector('input')?.focus(); return; }
            const p1 = e.target.closest('[data-gia-val-print]'); if (p1) return print(sheet(Number(p1.dataset.giaValPrint)));
            if (e.target.closest('[data-gia-print]')) return print(sheet());
            if (e.target.closest('[data-gia-layout]')) return toLayout(sheet());
        };
        more.onchange = e => { const y = e.target.closest('[data-gia-years]'); if (y) { setPrefs({years: Number(y.value) || 5}); valuables(host, T); } };
        await load(); draw();
    }
    if (!decorateObjects()) document.addEventListener('DOMContentLoaded', decorateObjects, {once: true});

    /* ═════════ les liens : 🗝 « Si je ne suis plus là », 🕊 Transmettre, Réglages, widget ═════════ */
    ext.tresorRelated = ext.tresorRelated || {};
    const rel = ext.tresorRelated['si-je-ne-suis-plus-la'] = ext.tresorRelated['si-je-ne-suis-plus-la'] || [];
    if (!rel.some(r => r.__gia)) { const r = [i18n('🗝️ Mon héritage numérique'), () => goPage('preparer_apres', 'digital')]; r.__gia = true; rel.push(r); }
    document.addEventListener('click', e => {
        const g = e.target.closest?.('[data-gia-go]');
        if (g) { e.preventDefault(); const [tab, sub] = g.dataset.giaGo.split(':'); goPage(tab, sub); return; }
        const t = e.target.closest?.('[data-gia-tresor]'); if (t) { e.preventDefault(); ext.tresors?.open?.(t.dataset.giaTresor); }
    });
    ext.gia = {goPage, prefs, toLayout};

    /* ═════════ ⌘K et 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const ENTRIES = [['digital', '🗝️', 'Mon héritage numérique', 'heritage numerique comptes en ligne messagerie reseaux sociaux facebook photos mot de passe deces'], ['funeral', '🕊️', 'Mes volontés funéraires', 'volontes funeraires obseques enterrement inhumation cremation musique ceremonie'],
        ['directives', '📋', 'Directives anticipées', 'directives anticipees fin de vie personne de confiance soins'], ['papers', '🗂️', 'Le coffre des papiers importants', 'papiers importants passeport carte identite expiration echeance renouveler contrats garanties'],
        ['scams', '🛡️', 'Arnaques à l’héritage et faux généalogistes', 'arnaque escroquerie heritage faux genealogiste courrier suspect frais']];
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length || ro()) return [];
        const out = ENTRIES.filter(([, , t, words]) => w.every(x => fold(`${t} ${words}`).includes(x))).map(([k, ic, t]) => ({label: `${ic} ${i18n(t)}`, hint: i18n('Réglages · 🕊️ Préparer l’après'), go: () => goPage('preparer_apres', k)}));
        if (w.every(x => fold('plan 3-2-1 sauvegarde copies empreinte sante fichiers abime disparu').includes(x))) out.push({label: `💾 ${i18n('Plan 3-2-1 et santé des fichiers')}`, hint: i18n('Réglages'), go: () => goPage('plan_321')});
        if (w.every(x => fold('objets de valeur assurance estimation bijoux').includes(x))) out.push({label: `💍 ${i18n('Objets de valeur pour l’assurance')}`, hint: i18n('Trésors · 🏺 L’inventaire des objets de famille'), go: () => ext.tresors?.open?.('objets-famille')});
        return out;
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => {
        const path = ['Réglages', '🕊️ Préparer l’après'], go = k => () => goPage('preparer_apres', k);
        return [H('gia_digital', 'reglages', '🗝️', 'Noter mes comptes en ligne pour mes proches', 'Mon héritage numérique : chaque compte, ce que tu souhaites (fermer, garder, transmettre), où trouver l’accès. Jamais de mot de passe.', path, {act: ['noter', 'faire'], words: 'heritage numerique comptes en ligne messagerie reseaux sociaux deces', phrases: ['mes comptes en ligne', 'heritage numerique', 'que faire de mes comptes'], go: go('digital'), target: 'maint:preparer_apres', module: 'maintenance', ro: false}),
            H('gia_funeral', 'reglages', '🕊️', 'Écrire mes volontés funéraires', 'Inhumation ou crémation, lieu, musique, texte, qui prévenir, contrat obsèques : une feuille à remettre à un proche.', path, {act: ['noter', 'ecrire'], words: 'volontes funeraires obseques enterrement cremation inhumation', phrases: ['mes volontes funeraires', 'mes obseques'], go: go('funeral'), module: 'maintenance', ro: false}),
            H('gia_directives', 'imprimer', '📋', 'Préparer mes directives anticipées', 'Tes souhaits de fin de vie avec tes mots et ta personne de confiance, à imprimer et signer.', path, {act: ['imprimer', 'ecrire'], words: 'directives anticipees fin de vie personne de confiance', phrases: ['directives anticipees', 'personne de confiance'], go: go('directives'), module: 'maintenance', ro: false}),
            H('gia_papers', 'reglages', '🗂️', 'Suivre l’échéance des papiers de la famille', 'Carte d’identité, passeport, contrats : où ils sont rangés et quand ils expirent, avec un rappel au Tableau de bord.', path, {act: ['noter', 'voir'], words: 'papiers passeport carte identite expiration echeance renouveler', phrases: ['quand expire mon passeport', 'papiers importants'], go: go('papers'), module: 'maintenance', ro: false}),
            H('gia_scams', 'verifier', '🛡️', 'Vérifier un courrier d’héritage suspect', 'Les signes d’une arnaque, ce que fait un vrai généalogiste successoral, les vrais recours.', path, {act: ['verifier'], words: 'arnaque escroquerie heritage faux genealogiste courrier suspect', phrases: ['arnaque a l heritage', 'faux genealogiste', 'courrier heritage suspect'], go: go('scams'), module: 'maintenance'}),
            H('gia_321', 'verifier', '💾', 'Vérifier mes copies (plan 3-2-1) et la santé de mes fichiers', '3 copies, 2 supports, 1 hors de la maison ; et les photos abîmées ou disparues.', ['Réglages', '💾 Plan 3-2-1 et santé des fichiers'], {act: ['verifier', 'sauvegarder'], obj: ['sauvegarde'], words: 'plan 3-2-1 copies empreinte sha photo abimee disparue integrite', phrases: ['plan 3 2 1', 'photo abimee', 'sante des fichiers'], go: () => goPage('plan_321'), target: 'maint:plan_321', module: 'maintenance', ro: false}),
            H('gia_values', 'saisir', '💍', 'Noter la valeur des objets pour l’assurance', 'Valeur, estimation, facture, photo de détail, et la fiche à imprimer pour l’assureur.', ['Trésors de famille', '🏺 L’inventaire des objets de famille'], {act: ['noter', 'imprimer'], words: 'objets de valeur assurance estimation bijoux vol sinistre', phrases: ['valeur des bijoux', 'objets pour l assurance'], go: () => ext.tresors?.open?.('objets-famille'), module: 'tresors', ro: false})];
    });
})();
