/* LCNDA — 🐾 Suivi des animaux, six nouveautés (maquette approuvée docs/design/suivi-animaux-plus.html) :
 *  🐣 naissance prévue (bloc en haut de la fiche de la mère, note sous la saillie, rappel dans ⏰ Rappels, « Elle a mis bas… »),
 *  🧬 simuler un accouplement (bouton du bloc 🌳 Pedigree ; le calcul de Wright du pedigree, heritage-pets.js, jamais refait),
 *  💶 dépenses (bloc de la fiche, bloc « de tous les animaux » du Suivi, coût d'un soin, ⤓ CSV),
 *  🐝 ruches (espèce « Abeilles (ruche) » : reine, essaims, visites, récoltes, traitements),
 *  🌾 pâtures et transhumance (bloc du Suivi : parcelles dessinées sur la carte hors ligne, rotation, estive, frise),
 *  🥕 plan de ration (partie 🩺 Santé : versions datées ; le texte « Alimentation » reste et se convertit).
 * Le moteur sans écran : app-suivi-plus-core.js (LCNDA_SUIVI_PLUS) ; le serveur : lib/suivi_plus.php (op plus_* de « suivi »).
 * Réglages (⚙️ Réglages des animaux) : localStorage « genealogie-suivi-plus ».
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const key of ['personBlocks', 'dashboard', 'dashboardConfig']) ext[key] = ext[key] || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER, K = () => window.LCNDA_SUIVI_PLUS, U = () => ext.suivi?.U;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const esc = v => (A()?.escapeHtml ? A().escapeHtml(v ?? '') : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const RO = () => document.body.classList.contains('is-kiosk');
    const today = () => K().isoOf(new Date());
    const dFr = (iso, long = true) => (U()?.dateFr ? U().dateFr(iso, long) : String(iso || ''));
    const frDate = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
    const plural = (n, a, b) => (A()?.plural ? A().plural(n, a, b) : `${n} ${n > 1 ? b : a}`);
    const empty = (t, icon = '📭') => (A()?.empty ? A().empty(t, {icon}) : `<p class="muted">${esc(t)}</p>`);

    /* ═════════ Réglages (⚙️ Réglages des animaux → 🐾 Suivi : gestation, consanguinité, dépenses, ruches) ═════════ */
    const SKEY = 'genealogie-suivi-plus';
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (_) { v = {}; }
        const num = (x, d, a, b) => { const n = Number(x); return Number.isFinite(n) && n >= a && n <= b ? n : d; };
        const txt = (x, n) => String(x ?? '').replace(/[<>"`]/g, '').trim().slice(0, n);
        const list = (x, d) => { const l = (Array.isArray(x) ? x : []).map(s => txt(s, 40)).filter(Boolean).slice(0, 8); return l.length ? l : d; };
        const H = K().HIVE_CHOICES;
        const t1 = num(v.t1, 3.125, 0, 100), t2 = num(v.t2, 6.25, 0, 100);
        return {gest: v.gest && typeof v.gest === 'object' ? v.gest : {}, t1: Math.min(t1, t2), t2: Math.max(t1, t2), remind: ['14w', '7d', 'none'].includes(v.remind) ? v.remind : '14w',
            cats: (Array.isArray(v.cats) ? v.cats : []).filter(c => c && /^c_[a-z0-9_-]{1,30}$/.test(String(c.k))).map(c => ({k: String(c.k), label: txt(c.label, 40) || 'Catégorie'})).slice(0, 30),
            hive: {brood: list(v.hive?.brood, H.brood), reserves: list(v.hive?.reserves, H.reserves), mood: list(v.hive?.mood, H.mood)}};
    }
    const savePrefs = p => { try { localStorage.setItem(SKEY, JSON.stringify(p)); } catch (_) { toast(i18n('Réglages trop lourds pour être gardés.'), 'error'); } };
    const gestTable = () => K().gestTable(prefs().gest);
    const ownSpecies = () => { try { const v = JSON.parse(localStorage.getItem('genealogie-pet-prefs') || '{}'); return (Array.isArray(v.species) ? v.species : []).filter(x => x && /^my_[a-z0-9_-]{1,30}$/.test(String(x.k))).map(x => ({k: String(x.k), label: String(x.label || 'Espèce').replace(/[<>"`]/g, '').slice(0, 60), icon: String(x.icon || '🐾').slice(0, 4)})); } catch (_) { return []; } };
    const CATS = () => [...K().CATEGORIES.map(([k, l, c]) => ({k, label: i18n(l), color: c})), ...prefs().cats.map((c, i) => ({k: c.k, label: c.label, color: ['#0aa2a8', '#b8860b', '#c2185b', '#455a64', '#6d4c41'][i % 5]}))];
    const catOf = k => CATS().find(c => c.k === k) || {k, label: i18n('Autre'), color: '#6b7280'};

    /* ═════════ Écrire, lire (une seule lecture par animal tant que rien ne change) ═════════ */
    const cache = new Map();
    const plusOf = id => { if (!cache.has(id)) cache.set(id, api('suivi', {op: 'plus_animal', id}).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
    async function write(op, body = {}) { const r = await api('suivi_write', {}, {method: 'POST', body: {op, ...body}}); cache.clear(); U()?.invalidate?.(); return r?.result ?? r; }
    const reloadFiche = () => { const st = A().state; cache.clear(); if (st.module === 'personnes' && st.currentPersonId) A().selectPerson(st.currentPersonId, false); else redrawWidgets(); };
    function redrawWidgets() { document.querySelectorAll('[data-spl-fill][data-spl-done]').forEach(h => { if (/^w-/.test(h.dataset.splFill)) { h.removeAttribute('data-spl-done'); } }); queueFill(); }
    /** la fiche de l'animal (pour changer ses « moments de sa vie ») puis l'enregistrer telle quelle */
    async function editPet(id, fn) {
        const pet = await api('pet', {id}); const data = JSON.parse(JSON.stringify(pet.data || {}));
        const out = await fn(data, pet); if (out === false) return null;
        await api('save_pet', {}, {method: 'POST', body: {id, data}}); cache.clear();
        return data;
    }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page (l'image dans une page, titre et légende modifiables) ═════════ */
    const svgToPng = svg => new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = (im.naturalWidth || 800) * 2; c.height = (im.naturalHeight || 400) * 2; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); }; im.onerror = () => ko(new Error(i18n('Image illisible.'))); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    async function toLayout(svg, title, caption = '') {
        const KIT = ext.layoutKit; if (!KIT?.openEditor) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        try {
            const src = await svgToPng(svg);
            const th = (KIT.THEMES || [])[0], doc = KIT.themeDoc(th, KIT.defaults?.().size); doc.title = title; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
            const pg = {id: KIT.nid('p'), master, items: []}; doc.pages.push(pg); const b = KIT.box(doc, 0), h = Math.min(b.h - 40, b.w * .55);
            pg.items.push(KIT.textItem({x: b.x, y: b.y, w: b.w, h: 14, html: `<p data-ps="ps-chapter">${esc(title)}</p>`, name: i18n('Titre')}));
            pg.items.push(KIT.shapeItem('frame', {x: b.x, y: b.y + 18, w: b.w, h, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: title}));
            pg.items.push(KIT.textItem({x: b.x, y: b.y + 22 + h, w: b.w, h: 30, html: `<p data-ps="ps-caption">${esc(caption)}</p>`, name: i18n('Légende')}));
            await KIT.openEditor({id: 0, name: String(title).slice(0, 160), doc}); return true;
        } catch (e) { toast(e.message || String(e), 'error'); return false; }
    }
    const layoutBtn = key => `<button type="button" class="link-button sp-layout" data-spl-layout="${esc(key)}">📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`;
    const layouts = new Map(); // clé → () => [svg, titre, légende]
    const svgDoc = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial, Helvetica, sans-serif"><rect width="${w}" height="${h}" fill="#fff"/>${inner}</svg>`;

    /* ═════════ Remplir les blocs quand ils arrivent dans la page (fiche à mesure qu'on la lit, blocs du Suivi) ═════════ */
    const FILL = {};
    let fillTimer = 0;
    function queueFill() { if (fillTimer) return; fillTimer = requestAnimationFrame(() => { fillTimer = 0; document.querySelectorAll('[data-spl-fill]:not([data-spl-done])').forEach(h => { if (!h.isConnected) return; h.dataset.splDone = '1'; const f = FILL[h.dataset.splFill]; if (f) Promise.resolve().then(() => f(h)).catch(e => { console.error(e); h.innerHTML = empty(i18n('Ce bloc n’a pas pu être dessiné : {err}', {err: e.message || i18n('erreur')}), '⚠️'); }); }); }); }
    new MutationObserver(() => queueFill()).observe(document.documentElement, {childList: true, subtree: true});
    const holder = (kind, id = 0, extra = '') => `<div class="sp-holder" data-spl-fill="${kind}" data-spl-id="${Number(id) || 0}"${extra}><p class="muted">${window.LCNDA_UI.spinner(i18n('Chargement…'), {inline: true})}</p></div>`;
    ext.afterPerson = ext.afterPerson || []; ext.afterPerson.push(() => { cache.clear(); queueFill(); });
    // 🐣 en haut de la fiche de la mère : jamais mis en attente (app-fiche-lazy.js)
    const eager = () => window.LCNDA_SHEET_LAZY?.eager?.('animal_birth'); eager(); document.addEventListener('DOMContentLoaded', eager, {once: true});

    /* ═════════════════════════════ 🐣 1 · Naissance prévue ═════════════════════════════ */
    const REMIND = () => [['14w', i18n('14 j avant le début de la fenêtre')], ['7d', i18n('7 j avant la date prévue')], ['none', i18n('aucun rappel')]];
    const remindIso = (plan, mode) => !plan ? '' : mode === 'none' ? '' : mode === '7d' ? K().addDays(plan.due, -7) : K().addDays(plan.early, -14);
    const gestOf = (d, ev) => { const tb = gestTable(); const k = ev?.gest && tb[ev.gest] ? ev.gest : K().gestKind(d.species, `${d.breed || ''} ${d.variety || ''} ${d.taxon_label || ''}`); return k && tb[k] ? tb[k] : null; };
    const birthKey = (petId, iso) => `birth:${Number(petId)}:${String(iso).replace(/-/g, '')}`;
    function planOf(d) {
        const p = K().pendingSaillie(d.events); if (!p) return null;
        const g = gestOf(d, p.e); const plan = g ? K().birthPlan(p.iso, g, today()) : null;
        return {p, g, plan, mode: ['14w', '7d', 'none'].includes(p.e.remind) ? p.e.remind : prefs().remind};
    }
    /** La frise : saillie, aujourd'hui, rappel, date prévue, fin de la fenêtre (sur un téléphone, seuls aujourd'hui et les deux bouts) */
    function birthFrise(pl) {
        const {plan} = pl, t0 = plan.saillie, t1 = plan.late, span = Math.max(1, K().diffDays(t0, t1));
        const at = iso => Math.max(0, Math.min(100, 100 * K().diffDays(t0, iso) / span));
        const r = remindIso(plan, pl.mode), tdy = today();
        const marks = [[t0, dFr(t0, false), 'is-end'], [tdy, i18n('aujourd’hui'), 'is-today'], ...(r ? [[r, `🔔 ${dFr(r, false).replace(/ \d{4}$/, '')}`, 'is-mid']] : []), [plan.due, `🐣 ${dFr(plan.due, false).replace(/ \d{4}$/, '')}`, 'is-mid is-due'], [t1, dFr(t1, false).replace(/ \d{4}$/, ''), 'is-end']];
        return `<div class="sp-frise" role="img" aria-label="${esc(i18n('Frise de la gestation'))}"><div class="sp-frise-bar"><span class="sp-frise-win" style="left:${at(plan.early).toFixed(1)}%;width:${(at(plan.late) - at(plan.early)).toFixed(1)}%"></span><span class="sp-frise-done" style="width:${at(tdy).toFixed(1)}%"></span></div>
            ${marks.map(([iso, l, cls]) => `<span class="sp-frise-mk ${cls}" style="left:${at(iso).toFixed(1)}%"><i></i><small>${esc(l)}</small></span>`).join('')}</div>`;
    }
    function birthSvg(pl, title) {
        const {plan} = pl, W = 640, t0 = plan.saillie, span = Math.max(1, K().diffDays(t0, plan.late)), X = iso => 30 + 580 * Math.max(0, Math.min(1, K().diffDays(t0, iso) / span));
        const mk = (iso, l, col) => `<line x1="${X(iso)}" y1="44" x2="${X(iso)}" y2="70" stroke="${col}" stroke-width="2"/><text x="${X(iso)}" y="88" font-size="12" text-anchor="middle" fill="#111">${esc(l)}</text>`;
        return svgDoc(W, 110, `<text x="30" y="24" font-size="15" font-weight="700" fill="#111">${esc(title)}</text><rect x="30" y="50" width="580" height="14" fill="#e8ecf3" stroke="#111" stroke-width="1.5"/><rect x="${X(plan.early)}" y="50" width="${X(plan.late) - X(plan.early)}" height="14" fill="#055dff" fill-opacity=".25"/><rect x="30" y="50" width="${X(today()) - 30}" height="14" fill="#055dff" fill-opacity=".55"/>${mk(t0, dFr(t0, false), '#111')}${mk(today(), i18n('aujourd’hui'), '#055dff')}${mk(plan.due, `🐣 ${dFr(plan.due, false)}`, '#e8590c')}`);
    }
    ext.personBlocks.animal_birth = (index, detail) => {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a) return '';
        const d = a.data || {}; if (d.sex === 'M') return '';
        const pl = planOf(d); if (!pl) return '';
        const ro = RO(), ev = pl.p.e, who = ev.mate || '', title = `${i18n('🐣 Naissance attendue')} · ${a.title}`;
        let body;
        if (!pl.plan) {
            const tb = gestTable();
            body = `<p>${esc(i18n('Saillie le {dt}{who}.', {dt: dFr(pl.p.iso), who: who ? ' ' + i18n('avec {nm}', {nm: who}) : ''}))}</p><p class="muted">${esc(i18n('Pour compter la gestation, dis quelle durée lui va :'))}</p>
                ${ro ? '' : `<div class="sv-tags sp-wrap">${Object.values(tb).map(g => `<button type="button" class="sv-tag" data-spl-gest-pick="${esc(g.k)}" data-spl-pet="${a.id}">${esc(g.icon)} ${esc(i18n(g.label))}</button>`).join('')}</div>`}`;
        } else {
            const {plan, g} = pl, r = remindIso(plan, pl.mode);
            layouts.set('birth-' + a.id, () => [birthSvg(pl, title), title, i18n('Saillie le {dt} · naissance prévue le {due} (entre le {a} et le {b}).', {dt: dFr(plan.saillie), due: dFr(plan.due), a: dFr(plan.early), b: dFr(plan.late)})]);
            const left = plan.left > 0 ? i18n('dans {n} jours', {n: plan.left}) : plan.left === 0 ? i18n('aujourd’hui') : i18n('depuis {n} jours', {n: -plan.left});
            body = `<div class="sp-birth"><p class="sp-big"><strong>${esc(dFr(plan.due))}</strong> <span class="muted">${esc(left)} · ${esc(i18n('jour {d} sur {t}', {d: Math.max(0, plan.day), t: plan.total}))}</span></p>
                <p>${esc(i18n('Saillie le {dt}{who}.', {dt: dFr(plan.saillie), who: who ? ' ' + i18n('avec {nm}', {nm: who}) : ''}))} ${esc(i18n('{sp} : {n} jours en moyenne, entre {a} et {b}.', {sp: `${g.icon} ${i18n(g.label)}`, n: g.mean, a: g.mean - g.win, b: g.mean + g.win}))}</p>
                <p><b>${esc(i18n('Donc entre le {a} et le {b}.', {a: dFr(plan.early, true).replace(/ \d{4}$/, ''), b: dFr(plan.late)}))}</b></p>
                ${birthFrise(pl)}
                <p class="sp-remind">${r ? esc(i18n('🔔 Rappel le {dt} dans ⏰ Rappels.', {dt: dFr(r)})) : esc(i18n('🔕 Pas de rappel.'))} ${ro ? '' : `<button type="button" class="link-button" data-spl-remind-mode="${a.id}">${esc(i18n('Changer'))}</button>`}</p>
                ${layoutBtn('birth-' + a.id)}</div>`;
        }
        const acts = ro ? '' : `<button type="button" class="button small" data-spl-born="${a.id}">${esc(i18n('🐾 Elle a mis bas…'))}</button><button type="button" class="button small secondary" data-spl-nolitter="${a.id}">${esc(i18n('Saillie sans suite'))}</button><button type="button" class="button small secondary" data-spl-saillie-edit="${a.id}">${esc(i18n('✎ Modifier'))}</button>`;
        return A().card(index, i18n('🐣 Naissance attendue'), '', `${body}${holder('birthsync', a.id)}`, 'span-12 sp-birth-card', acts);
    };
    /** le rappel de la naissance : créé (ou déplacé) tout seul quand la fiche s'ouvre, s'il n'existe pas encore */
    FILL.birthsync = async h => {
        h.innerHTML = ''; if (RO()) return;
        const id = Number(h.dataset.splId), pet = await api('pet', {id}).catch(() => null); if (!pet) return;
        const pl = planOf(pet.data || {}); if (!pl?.plan) return;
        const r = remindIso(pl.plan, pl.mode), key = birthKey(id, pl.p.iso), info = await plusOf(id).catch(() => null), cur = info?.reminders?.[key];
        if (!r) { if (cur) await write('remind_clear', {key}); return; }
        if (r < today() || cur?.due === r) return;
        await write('remind_set', {key, due: r, title: i18n('🐣 Naissance attendue : {nm}', {nm: pet.title}), notes: i18n('Naissance prévue le {due} (entre le {a} et le {b}).', {due: dFr(pl.plan.due), a: dFr(pl.plan.early), b: dFr(pl.plan.late)})});
    };
    /** la note sous un événement de « Sa vie » : naissance prévue sous la saillie, écart sous la mise bas */
    ext.suiviPlus = ext.suiviPlus || {};
    ext.suiviPlus.lifeNote = (e, d) => {
        if (!K()) return '';
        if (K().isSaillie(e)) {
            if (e.outcome === 'none') return `<small class="sp-note is-grey">${esc(i18n('pas de petits'))}</small>`;
            const iso = K().toIso(e.date), g = gestOf(d, e); if (!iso || !g) return '';
            const p = K().birthPlan(iso, g, today());
            return `<small class="sp-note">${esc(i18n('🐣 naissance prévue le {due} ({a} – {b})', {due: dFr(p.due), a: dFr(p.early, false).replace(/ \d{4}$/, ''), b: dFr(p.late, false).replace(/ \d{4}$/, '')}))}</small>`;
        }
        if (K().isBirth(e) && e.birth_ref) {
            const s = (d.events || []).find(x => K().isSaillie(x) && K().toIso(x.date) === e.birth_ref), g = s && gestOf(d, s), real = K().toIso(e.date); if (!g || !real) return '';
            const due = K().addDays(e.birth_ref, g.mean), gap = K().birthGap(due, real);
            return `<small class="sp-note is-ok">${esc(gap === 0 ? i18n('✓ prévue le {due} : le jour prévu', {due: dFr(due, false)}) : gap < 0 ? i18n('✓ prévue le {due} : {n} jours plus tôt', {due: dFr(due, false), n: -gap}) : i18n('✓ prévue le {due} : {n} jours plus tard', {due: dFr(due, false), n: gap}))}</small>`;
        }
        return '';
    };
    ext.suiviPlus.lifeActions = a => RO() || a?.data?.sex === 'M' ? '' : `<button type="button" class="button small secondary" data-spl-saillie-new="${a.id}" title="${esc(i18n('Noter une saillie : la naissance prévue se calcule toute seule'))}">💞</button>`;

    /** 💞 La fenêtre de la saillie (nouvelle ou à changer) : date, le mâle, le lieu, la durée de gestation, le rappel */
    async function saillieDialog(petId, {mateId = 0, edit = true} = {}) {
        if (RO()) return toast(i18n('Mode consultation : rien à modifier.'));
        const pet = await api('pet', {id: petId}); const d = pet.data || {};
        const cur = edit ? K().pendingSaillie(d.events) : null, ev = cur?.e || {}, tb = gestTable();
        const g0 = ev.gest && tb[ev.gest] ? ev.gest : (K().gestKind(d.species, `${d.breed || ''} ${d.taxon_label || ''}`) || 'jument');
        const mode0 = ['14w', '7d', 'none'].includes(ev.remind) ? ev.remind : prefs().remind;
        const dlg = ext.openDialog({eyebrow: i18n('📅 MOMENT DE SA VIE · {nm}', {nm: String(pet.title).toUpperCase()}), title: i18n('Saillie'),
            body: `<div class="sv-form sp-form"><div class="sv-obs-2"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(ev.date || frDate(today()))}"></label>
                <div><span class="pk-lab">${esc(i18n('Avec (le mâle)'))}</span>${P().pickerField({name: 'mate_id', kind: 'pet', allowFree: true, value: Number(ev.mate_id || mateId) || (ev.mate ? 'txt:' + ev.mate : null)})}</div></div>
                <label>${esc(i18n('Lieu'))}<input name="place" maxlength="200" value="${esc(ev.place || '')}"></label>
                <div class="sv-obs-2"><label>${esc(i18n('Durée de gestation'))}<select name="gest">${Object.values(tb).map(g => `<option value="${esc(g.k)}" ${g.k === g0 ? 'selected' : ''}>${esc(g.icon)} ${esc(i18n(g.label))} (${g.mean} ${esc(i18n('j'))})</option>`).join('')}</select></label>
                <label>${esc(i18n('🔔 Me rappeler'))}<select name="remind">${REMIND().map(([k, l]) => `<option value="${k}" ${k === mode0 ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
                <p class="sp-preview" data-spl-preview></p></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), iso = K().toIso(String(v.get('date') || ''));
                if (!iso) { UI().fail ? UI().fail(form.elements.date, i18n('Donne une date complète (ex. 02/05/2026).')) : toast(i18n('Donne une date complète (ex. 02/05/2026).'), 'error'); return false; }
                const raw = String(v.get('mate_id') || ''), mate = raw.startsWith('txt:') ? 0 : Number(raw) || 0;
                const mateName = raw.startsWith('txt:') ? raw.slice(4) : (form.querySelector('[data-picker] .pk-chip, [data-picker] .pk-item-title')?.textContent || '').trim();
                let title = pet.title, oldIso = cur?.iso;
                await editPet(petId, data => {
                    data.events = Array.isArray(data.events) ? data.events : [];
                    const row = {date: String(v.get('date')), kind: 'saillie', text: mateName ? i18n('avec {nm}', {nm: mateName}) : '', place: String(v.get('place') || ''), mate_id: mate, mate: mateName, gest: String(v.get('gest') || ''), remind: String(v.get('remind') || '14w'), outcome: ''};
                    const i = cur ? data.events.findIndex(x => K().isSaillie(x) && K().toIso(x.date) === cur.iso && !x.outcome) : -1;
                    if (i >= 0) data.events[i] = {...data.events[i], ...row}; else data.events.push(row);
                    title = pet.title;
                });
                if (oldIso && oldIso !== iso) await write('remind_clear', {key: birthKey(petId, oldIso)}).catch(() => {});
                const g = gestTable()[String(v.get('gest'))], plan = g ? K().birthPlan(iso, g, today()) : null, r = remindIso(plan, String(v.get('remind')));
                if (r && r >= today()) await write('remind_set', {key: birthKey(petId, iso), due: r, title: i18n('🐣 Naissance attendue : {nm}', {nm: title}), notes: i18n('Naissance prévue le {due} (entre le {a} et le {b}).', {due: dFr(plan.due), a: dFr(plan.early), b: dFr(plan.late)})});
                else await write('remind_clear', {key: birthKey(petId, iso)});
                toast(i18n('Saillie enregistrée.'), 'success'); reloadFiche();
            }});
        const prev = () => { const f = dlg.querySelector('form'), iso = K().toIso(f.elements.date.value), g = gestTable()[f.elements.gest.value], box = dlg.querySelector('[data-spl-preview]'); if (!iso || !g) { box.textContent = ''; return; } const p = K().birthPlan(iso, g, today()), r = remindIso(p, f.elements.remind.value); box.textContent = `${i18n('🐣 Naissance prévue le {due} ({sp} : {n} j, entre {a} et {b}).', {due: dFr(p.due), sp: i18n(g.label).toLowerCase(), n: g.mean, a: g.mean - g.win, b: g.mean + g.win})}${r ? ' ' + i18n('🔔 Rappel le {dt}.', {dt: dFr(r)}) : ''}`; };
        dlg.addEventListener('input', prev); dlg.addEventListener('change', prev); prev();
        return dlg;
    }
    /** 🐾 Elle a mis bas… : la mise bas (date du jour), reliée à la saillie ; « ＋ Fiche d'un petit » avec la mère et le père remplis */
    async function bornDialog(petId) {
        if (RO()) return;
        const pet = await api('pet', {id: petId}), d = pet.data || {}, pl = planOf(d); if (!pl) return;
        ext.openDialog({eyebrow: i18n('🐾 MISE BAS · {nm}', {nm: String(pet.title).toUpperCase()}), title: i18n('Elle a mis bas'),
            body: `<div class="sv-form sp-form"><div class="sv-obs-2"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label><label>${esc(i18n('Nombre de petits'))}<input name="n" type="number" min="0" max="40" inputmode="numeric"></label></div>
                <label>${esc(i18n('Note'))}<input name="text" maxlength="600"></label>
                <p class="muted">${esc(i18n('La saillie du {dt}{who} est reliée à cette portée.', {dt: dFr(pl.p.iso), who: pl.p.e.mate ? ' ' + i18n('avec {nm}', {nm: pl.p.e.mate}) : ''}))}</p>
                <label class="ui-toggle"><input type="checkbox" name="kid" checked><i></i><span>${esc(i18n('Ensuite, créer la fiche d’un petit (mère et père remplis)'))}</span></label></div>`,
            submitLabel: i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), iso = K().toIso(String(v.get('date') || ''));
                if (!iso) { toast(i18n('Donne une date complète (ex. 02/05/2026).'), 'error'); return false; }
                const n = String(v.get('n') || '').trim();
                await editPet(petId, data => {
                    const i = data.events.findIndex(x => K().isSaillie(x) && K().toIso(x.date) === pl.p.iso && !x.outcome);
                    if (i >= 0) data.events[i].outcome = 'born';
                    data.events.push({date: String(v.get('date')), kind: 'mise bas / portée', text: [n ? plural(Number(n), i18n('petit'), i18n('petits')) : '', String(v.get('text') || '')].filter(Boolean).join(' · '), place: '', litter_n: n, birth_ref: pl.p.iso});
                });
                await write('remind_clear', {key: birthKey(petId, pl.p.iso)}).catch(() => {});
                toast(i18n('Mise bas enregistrée.'), 'success');
                if (v.get('kid') && ext.openPetEditor) { ext.openPetEditor(null, () => { reloadFiche(); }, {species: d.species, breed: d.breed, birth_date: String(v.get('date')), dam_id: petId, sire_id: Number(pl.p.e.mate_id) || 0, sire_name: Number(pl.p.e.mate_id) ? '' : (pl.p.e.mate || '')}); }
                reloadFiche();
            }});
    }
    async function noLitter(petId) {
        const pet = await api('pet', {id: petId}), pl = planOf(pet.data || {}); if (!pl) return;
        const set = async val => { await editPet(petId, data => { const i = data.events.findIndex(x => K().isSaillie(x) && K().toIso(x.date) === pl.p.iso && (x.outcome || '') === (val ? '' : 'none')); if (i >= 0) data.events[i].outcome = val; }); };
        await set('none'); await write('remind_clear', {key: birthKey(petId, pl.p.iso)}).catch(() => {}); reloadFiche();
        A().undoToast(i18n('Saillie gardée avec la mention « pas de petits ».'), {undo: async () => { await set(''); reloadFiche(); }});
    }
    async function remindMenu(btn, petId) {
        UI().menuAt(btn, REMIND().map(([k, l]) => ({label: l, run: async () => {
            const pet = await api('pet', {id: petId}), pl = planOf(pet.data || {}); if (!pl) return;
            await editPet(petId, data => { const i = data.events.findIndex(x => K().isSaillie(x) && K().toIso(x.date) === pl.p.iso && !x.outcome); if (i >= 0) data.events[i].remind = k; });
            const r = remindIso(pl.plan, k), key = birthKey(petId, pl.p.iso);
            if (r && r >= today()) await write('remind_set', {key, due: r, title: i18n('🐣 Naissance attendue : {nm}', {nm: pet.title}), notes: i18n('Naissance prévue le {due} (entre le {a} et le {b}).', {due: dFr(pl.plan.due), a: dFr(pl.plan.early), b: dFr(pl.plan.late)})});
            else await write('remind_clear', {key});
            toast(r ? i18n('🔔 Rappel le {dt}.', {dt: dFr(r)}) : i18n('🔕 Pas de rappel.')); reloadFiche();
        }})));
    }

    /* ═════════════════════════════ 🧬 2 · Simuler un accouplement ═════════════════════════════ */
    const LEVEL = () => ({low: [i18n('faible'), 'green'], mid: [i18n('moyen'), 'yellow'], high: [i18n('élevé'), 'red']});
    const badge = (t, k) => (UI().badge ? UI().badge(t, k) : `<span class="ui-badge is-${k}">${esc(t)}</span>`);
    function matingSvg(anc, sire, dam, res, gens = 4) {
        // le futur petit à gauche, ses parents, grands-parents… ; le chemin (ancêtres communs et ceux qui y mènent) en orange
        const cols = gens + 1, W = 760, rowH = 22, rows = 2 ** gens, H = rows * rowH + 40, colW = (W - 20) / cols, path = new Set(res.path), common = new Set(res.common.map(c => c.id));
        let out = '';
        const box = (x, y, label, hot, strong) => `<rect x="${x}" y="${y - 9}" width="${colW - 10}" height="18" fill="${strong ? '#ffe2cc' : '#fff'}" stroke="${hot ? '#e8590c' : '#111'}" stroke-width="${hot ? 2.5 : 1}"/><text x="${x + 5}" y="${y + 4}" font-size="11" fill="#111">${esc(String(label).slice(0, 22))}</text>`;
        const walk = (id, col, top, bottom, label) => {
            const y = 30 + (top + bottom) / 2 * rowH, x = 10 + col * colW, a = id > 0 ? anc[id] : null;
            out += box(x, y, label || a?.title || '?', path.has(id), common.has(id));
            if (col >= gens) return;
            const mid = (top + bottom) / 2, s = col === 0 ? sire : a?.sire_id, dd = col === 0 ? dam : a?.dam_id;
            [[s, top, mid], [dd, mid, bottom]].forEach(([pid, t, b]) => { if (!pid) return; const y2 = 30 + (t + b) / 2 * rowH; out += `<path d="M${x + colW - 10} ${y} H${x + colW - 5} V${y2} H${x + colW}" fill="none" stroke="${path.has(pid) ? '#e8590c' : '#888'}" stroke-width="${path.has(pid) ? 2 : 1}"/>`; walk(pid, col + 1, t, b); });
        };
        walk(-1, 0, 0, rows, i18n('futur petit'));
        return svgDoc(W, H, `<text x="10" y="18" font-size="13" font-weight="700" fill="#111">${esc(i18n('{a} × {b}', {a: anc[sire]?.title || '?', b: anc[dam]?.title || '?'}))}</text>${out}`);
    }
    async function openMating(petId) {
        const coi = ext.petsInternals?.coi; if (!coi) return toast(i18n('Le pedigree n’est pas encore chargé.'), 'error');
        const me = await api('pet', {id: petId}); const isMale = me.data?.sex === 'M';
        const st = {dam: isMale ? 0 : petId, sires: isMale ? [petId] : [], all: false, sel: 0, data: null};
        const dlg = ext.openDialog({eyebrow: i18n('🧬 SIMULER UN ACCOUPLEMENT'), title: isMale ? i18n('{nm} — avec quelle femelle ?', {nm: me.title}) : i18n('{nm} — avec quel mâle ?', {nm: me.title}), wide: true,
            body: `<div class="sp-mating"><div class="sv-obs-2"><div><span class="pk-lab">${esc(i18n('Femelle'))}</span>${P().pickerField({name: 'dam', kind: 'pet', value: st.dam || null})}</div>
                <div><span class="pk-lab">${esc(i18n('Mâles à comparer'))}</span>${P().pickerField({name: 'sires', kind: 'pet', multiple: true, value: st.sires})}<button type="button" class="button small secondary" data-spl-allmales>${esc(i18n('＋ Tous les mâles de l’espèce'))}</button></div></div>
                <div data-spl-mres>${empty(i18n('Choisis une femelle et au moins un mâle.'), '🧬')}</div></div>`,
            submitLabel: i18n('Fermer'), onSubmit: async () => true});
        const form = dlg.querySelector('form');
        const read = () => { st.dam = Number(form.querySelector('[data-picker] input[type=hidden][name="dam"]')?.value || form.elements.dam?.value) || 0; st.sires = String(form.elements.sires?.value || '').split(',').map(Number).filter(Boolean); };
        let seq = 0;
        const draw = async () => {
            read(); const box = dlg.querySelector('[data-spl-mres]'), my = ++seq;
            if (!st.dam || (!st.sires.length && !st.all)) { box.innerHTML = empty(i18n('Choisis une femelle et au moins un mâle.'), '🧬'); return; }
            box.innerHTML = `<p class="muted">${window.LCNDA_UI.spinner(i18n('Calcul…'), {inline: true})}</p>`;
            let D; try { D = await api('suivi', {op: 'plus_mating', dam: st.dam, sires: st.sires.join(','), all: st.all ? 1 : 0}); } catch (e) { box.innerHTML = empty(e.message, '⚠️'); return; }
            if (my !== seq) return;
            const anc = D.ancestors || {}, pr = prefs();
            const ids = [...new Set([...st.sires, ...(st.all ? (D.males || []).map(m => m.id) : [])])].filter(x => x !== st.dam);
            const res = ids.map(s => ({sire: s, ...K().mating(anc, s, st.dam, coi, 5)})).sort((a, b) => a.f - b.f);
            if (!res.length) { box.innerHTML = empty(i18n('Aucun mâle vivant de cette espèce.'), '🧬'); return; }
            if (!res.some(r => r.sire === st.sel)) st.sel = res.find(r => r.common.length)?.sire || res[0].sire;
            const L = LEVEL(), name = id => anc[id]?.title || '?';
            const commonTxt = r => r.common.length ? r.common.slice(0, 4).map(c => `<button type="button" class="table-link" data-pet-goto="${c.id}">${esc(name(c.id))}</button> <small class="muted">(${esc(i18n('{a} du mâle, {b} de la femelle', {a: i18n(K().kin(c.n1, anc[c.id]?.sex)), b: i18n(K().kin(c.n2, anc[c.id]?.sex))}))}) · ${esc(K().pct(c.part))}</small>`).join('<br>') : esc(i18n('Aucun ancêtre commun connu (5 générations).'));
            const cards = res.map((r, i) => { const lv = K().level(r.f, pr.t1, pr.t2); return `<div class="sp-mcard${r.sire === st.sel ? ' is-on' : ''}" data-spl-msel="${r.sire}" role="button" tabindex="0"><div class="sp-mhead"><b>${esc(name(r.sire))}</b>${badge(L[lv][0], L[lv][1])}</div><p class="sp-mpct">${esc(K().pct(r.f))}</p><p class="sp-mcom"><small>${esc(i18n('Ancêtre commun :'))}</small><br>${commonTxt(r)}</p>${i === 0 && res.length > 1 ? `<p class="sv-ok">${esc(i18n('✓ Le plus éloigné des {n}.', {n: res.length}))}</p>` : ''}</div>`; }).join('');
            const cur = res.find(r => r.sire === st.sel), gauge = f => { const max = Math.max(12.5, pr.t2 * 2), p = Math.min(100, f * 100 / max * 100); return `<div class="sp-gauge"><span class="is-low" style="width:${(pr.t1 / max * 100).toFixed(1)}%"></span><span class="is-mid" style="width:${((pr.t2 - pr.t1) / max * 100).toFixed(1)}%"></span><span class="is-high"></span><i style="left:${p.toFixed(1)}%"></i></div><div class="sp-gauge-lab"><span>0 %</span><span>${esc(K().pct(pr.t1 / 100))}</span><span>${esc(K().pct(pr.t2 / 100))}</span><span>${esc(K().pct(max / 100))} ${esc(i18n('et plus'))}</span></div>`; };
            const formula = cur.common.map(c => { const fa = coi(c.id, anc); return `(½)<sup>${c.n1}+${c.n2}+1</sup> × (1 + ${esc(K().pct(fa))})`; }).join(' + ');
            const t = `${name(cur.sire)} × ${name(st.dam)}`;
            layouts.set('mating', () => [matingSvg(anc, cur.sire, st.dam, cur), i18n('{x} : d’où vient le {p}', {x: t, p: K().pct(cur.f)}), i18n('En orange, le chemin qui fait la parenté.')]);
            box.innerHTML = `<div class="sp-mcards">${cards}</div>
                <section class="sp-mdetail"><h4>${esc(i18n('{x} : d’où vient le {p}', {x: t, p: K().pct(cur.f)}))}</h4>${gauge(cur.f)}
                <div class="sp-svgbox">${matingSvg(anc, cur.sire, st.dam, cur).replace(/ width="\d+" height="\d+"/, '')}</div>
                <p class="muted">${cur.common.length ? `${esc(i18n('Calcul :'))} ${formula} = ${esc(K().pct(cur.f))}. ` : ''}${esc(i18n('En orange, le chemin qui fait la parenté.'))}</p>${layoutBtn('mating')}</section>
                <p class="muted sp-thr">${esc(i18n('Seuils : faible sous {a} · moyen jusqu’à {b} · élevé au-delà.', {a: K().pct(pr.t1 / 100), b: K().pct(pr.t2 / 100)}))} <button type="button" class="link-button" data-spl-thr>${esc(i18n('⚙️ Seuils…'))}</button></p>
                ${RO() ? '' : `<p><button type="button" class="button small" data-spl-mnote="${cur.sire}">${esc(i18n('💞 Noter une saillie avec {nm}', {nm: name(cur.sire)}))}</button></p>`}`;
        };
        dlg.addEventListener('change', e => { if (e.target.matches('input[type=hidden]')) draw(); });
        dlg.addEventListener('click', async e => {
            if (e.target.closest('[data-spl-allmales]')) { st.all = !st.all; e.target.closest('[data-spl-allmales]').classList.toggle('is-on', st.all); draw(); return; }
            const c = e.target.closest('[data-spl-msel]'); if (c && !e.target.closest('[data-pet-goto]')) { st.sel = Number(c.dataset.splMsel); draw(); return; }
            if (e.target.closest('[data-spl-thr]')) {
                const pr = prefs(), box = e.target.closest('.sp-thr');
                box.innerHTML = `<label>${esc(i18n('faible sous'))} <input type="number" step="0.001" min="0" max="100" value="${pr.t1}" data-t1 inputmode="decimal" data-unit="%"></label> <label>${esc(i18n('moyen jusqu’à'))} <input type="number" step="0.001" min="0" max="100" value="${pr.t2}" data-t2 inputmode="decimal" data-unit="%"></label> <button type="button" class="button small" data-spl-thrsave>${esc(i18n('Enregistrer'))}</button>`; return;
            }
            if (e.target.closest('[data-spl-thrsave]')) { const box = e.target.closest('.sp-thr'), p = prefs(); p.t1 = Number(box.querySelector('[data-t1]').value) || 3.125; p.t2 = Number(box.querySelector('[data-t2]').value) || 6.25; savePrefs(p); draw(); return; }
            const n = e.target.closest('[data-spl-mnote]'); if (n) { dlg.close(); saillieDialog(st.dam, {mateId: Number(n.dataset.splMnote), edit: false}); }
        });
        if (st.dam && st.sires.length) draw();
    }
    ext.suiviPlus.openMating = openMating;

    /* ═════════════════════════════ 💶 3 · Dépenses ═════════════════════════════ */
    const euro = c => K().euro(c), euroR = c => K().euro(c, true);
    function expenseChart(rows, title) {
        const T = K().totals(rows), years = Object.keys(T.byYear).sort().slice(-6); if (!years.length) return '';
        const cats = CATS(), max = Math.max(...years.map(y => T.byYear[y])), W = 560, H = 210, bw = Math.min(70, (W - 60) / years.length - 16);
        let bars = '';
        years.forEach((y, i) => { let top = H - 30; const x = 50 + i * ((W - 60) / years.length) + 8; cats.forEach(c => { const v = T.byYearCat[y]?.[c.k] || 0; if (!v) return; const h = (H - 60) * v / max; top -= h; bars += `<rect x="${x}" y="${top}" width="${bw}" height="${h}" fill="${c.color}" stroke="#111" stroke-width="1"><title>${esc(`${y} · ${c.label} : ${euro(v)}`)}</title></rect>`; }); bars += `<text x="${x + bw / 2}" y="${H - 14}" font-size="12" text-anchor="middle" fill="currentColor">${y}</text><text x="${x + bw / 2}" y="${top - 5}" font-size="11" text-anchor="middle" fill="currentColor">${esc(euroR(T.byYear[y]))}</text>`; });
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif"><line x1="40" y1="${H - 30}" x2="${W - 10}" y2="${H - 30}" stroke="currentColor"/>${bars}</svg>`;
        return {svg, legend: cats.filter(c => Object.values(T.byYearCat).some(o => o[c.k])).map(c => `<span class="sv-leg"><i style="background:${c.color}"></i>${esc(c.label)}</span>`).join(''), doc: svgDoc(W, H + 20, `<text x="10" y="16" font-size="14" font-weight="700">${esc(title)}</text><g transform="translate(0 20)" color="#111">${bars.replace(/currentColor/g, '#111')}</g>`)};
    }
    FILL.expenses = async h => {
        const id = Number(h.dataset.splId), info = await plusOf(id), rows = info.expenses || [], ro = RO();
        const det = await U()?.api?.('suivi', {op: 'animal', id}).catch(() => null);
        const years = [...new Set(rows.map(r => r.iso.slice(0, 4)).filter(Boolean))].sort().reverse(), y0 = String(new Date().getFullYear());
        let year = h.dataset.splYear || (years.includes(y0) ? y0 : years[0] || y0), all = false;
        const name = h.dataset.splName || '';
        const draw = () => {
            const T = K().totals(rows, year === 'all' ? '' : year), list = rows.filter(r => year === 'all' || r.iso.startsWith(year)), shown = all ? list : list.slice(0, 8);
            const care = hid => { const x = (det?.health || []).find(e => e.id === hid); return x ? `<small class="muted">🩺 ${esc(i18n('lié au soin du {dt}', {dt: dFr(x.iso || x.date, false)}))}</small>` : ''; };
            const prev = String(Number(year) - 1), Tp = K().totals(rows, prev);
            const ch = expenseChart(rows, i18n('Dépenses de {nm}', {nm: name}));
            if (ch) layouts.set('exp-' + id, () => [ch.doc, i18n('Dépenses de {nm}', {nm: name}), i18n('Par année et par catégorie.')]);
            h.innerHTML = `<div class="sp-exp"><div class="sp-exp-bar"><div class="sv-tags sp-wrap">${[...years.slice(0, 4).reverse(), 'all'].map(y => `<button type="button" class="sv-tag${y === year ? ' is-on' : ''}" data-spl-year="${y}" aria-pressed="${y === year}">${y === 'all' ? esc(i18n('Tout')) : y}</button>`).join('')}</div>${ro ? '' : `<button type="button" class="button small" data-spl-exp-new="${id}">${esc(i18n('＋ Dépense'))}</button>`}</div>
                ${rows.length ? `<div class="sp-kpis"><div><b>${esc(euroR(T.total))}</b><small>${esc(year === 'all' ? i18n('en tout') : i18n('en {y}', {y: year}))}</small></div>${year !== 'all' && Tp.total ? `<div><b>${esc(euroR(Tp.total))}</b><small>${esc(i18n('en {y}', {y: prev}))}</small></div>` : ''}${year !== 'all' ? `<div><b>${esc(euroR(K().monthly(T.total, year, today())))}</b><small>${esc(i18n('par mois en moyenne'))}</small></div>` : ''}</div>
                <div class="sp-exp-list">${shown.map(r => `<div class="sp-exp-row" data-ctx-menu><span class="sp-exp-d">${esc(dFr(r.iso || r.date, false))}</span><span class="sp-exp-c"><i style="background:${catOf(r.category).color}"></i>${esc(catOf(r.category).label)}</span><span class="sp-exp-n">${esc(r.note)}${r.share_key ? ` <small class="muted">${esc(i18n('(part d’une dépense commune)'))}</small>` : ''} ${r.health_id ? care(r.health_id) : ''}</span><b class="sp-exp-a">${esc(euro(r.amount_cents))}</b>${ro ? '' : `<span class="sp-exp-x"><button type="button" class="icon-button small" data-spl-exp-edit="${r.id}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small" data-spl-exp-del="${r.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></span>`}</div>`).join('')}</div>
                <p class="sp-exp-foot">${list.length > shown.length ? `<button type="button" class="link-button" data-spl-exp-all>${esc(i18n('… {n} autres lignes', {n: list.length - shown.length}))}</button> · ` : ''}<button type="button" class="link-button" data-spl-exp-csv>${esc(i18n('⤓ CSV de {nm}', {nm: name}))}</button></p>
                ${ch ? `<h4>${esc(i18n('Par année'))}</h4><div class="sp-chart">${ch.svg}</div><div class="sv-legend">${ch.legend}</div>${layoutBtn('exp-' + id)}` : ''}` : empty(i18n('Aucune dépense notée.'), '💶')}</div>`;
        };
        draw();
        h.onclick = async e => {
            const y = e.target.closest('[data-spl-year]'); if (y) { year = y.dataset.splYear; h.dataset.splYear = year; draw(); return; }
            if (e.target.closest('[data-spl-exp-all]')) { all = true; draw(); return; }
            if (e.target.closest('[data-spl-exp-csv]')) { download(`depenses-${name || id}.csv`, K().expensesCSV(rows.slice().reverse(), () => name, k => catOf(k).label, r => { const x = (det?.health || []).find(ev => ev.id === r.health_id); return x ? `${x.date} ${x.what_text || ''}`.trim() : ''; })); return; }
            const ed = e.target.closest('[data-spl-exp-edit]'); if (ed) { expenseDialog(id, rows.find(r => r.id === Number(ed.dataset.splExpEdit)), det); return; }
            if (e.target.closest('[data-spl-exp-new]')) { expenseDialog(id, null, det); return; }
            const del = e.target.closest('[data-spl-exp-del]'); if (del) { const r = rows.find(x => x.id === Number(del.dataset.splExpDel)); delWithUndo('animal_expense', r.id, i18n('Dépense supprimée : {what}, {amount}', {what: r.note || catOf(r.category).label, amount: euro(r.amount_cents)})); }
        };
    };
    function download(name, text, type = 'text/csv;charset=utf-8') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = A().safeExportFilename ? A().safeExportFilename(name) : name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    async function delWithUndo(type, id, message, after = reloadFiche) {
        try { await write('plus_delete', {type, id}); } catch (e) { toast(e.message, 'error'); return; }
        after();
        A().undoToast(message, {undo: async () => { await write('plus_restore', {type, id}); after(); }});
    }
    function catChips(cur) { return `<div class="sv-tags sp-wrap" data-spl-cats>${CATS().map(c => `<button type="button" class="sv-tag${c.k === cur ? ' is-on' : ''}" data-v="${esc(c.k)}" aria-pressed="${c.k === cur}">${esc(c.label)}</button>`).join('')}</div>`; }
    async function expenseDialog(petId, r = null, det = null) {
        if (RO()) return;
        det = det || await U()?.api?.('suivi', {op: 'animal', id: petId}).catch(() => null);
        let cat = r?.category || 'veto';
        const H = (det?.health || []).slice().reverse().slice(0, 40);
        const dlg = ext.openDialog({eyebrow: i18n('💶 DÉPENSE'), title: r ? i18n('Modifier la dépense') : i18n('＋ Dépense · {nm}', {nm: det?.title || ''}),
            body: `<div class="sv-form sp-form"><div class="sv-obs-2"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(r?.date || frDate(today()))}"></label><label>${esc(i18n('Montant'))}<input name="amount" inputmode="decimal" required data-unit="€" value="${esc(r ? (r.amount_cents / 100).toFixed(2).replace('.', ',') : '')}" placeholder="42,50"></label></div>
                <div><span class="pk-lab">${esc(i18n('Catégorie'))}</span>${catChips(cat)}</div>
                <label>${esc(i18n('Note'))}<input name="note" maxlength="600" value="${esc(r?.note || '')}"></label>
                <label>${esc(i18n('Soin lié (facultatif)'))}<select name="health_id"><option value="">—</option>${H.map(x => `<option value="${x.id}" ${r?.health_id === x.id ? 'selected' : ''}>🩺 ${esc(dFr(x.iso || x.date, false))} · ${esc(x.what_text || x.care || '')}</option>`).join('')}</select></label>
                ${r ? '' : `<div><span class="pk-lab">${esc(i18n('Avec d’autres animaux (partagée à parts égales)'))}</span>${P().pickerField({name: 'others', kind: 'pet', multiple: true})}</div>`}</div>`,
            onSubmit: async form => {
                const v = new FormData(form);
                if (K().cents(v.get('amount')) === null) { UI().fail ? UI().fail(form.elements.amount, i18n('Donne un montant (ex. 42,50).')) : toast(i18n('Donne un montant (ex. 42,50).'), 'error'); return false; }
                const others = String(v.get('others') || '').split(',').map(Number).filter(x => x && x !== petId);
                const res = await write('expense_save', {id: r?.id || 0, pet_ids: [petId, ...others], date: v.get('date'), amount: v.get('amount'), category: cat, note: v.get('note'), health_id: Number(v.get('health_id')) || 0});
                toast(others.length ? i18n('Dépense partagée entre {n} animaux.', {n: others.length + 1}) : i18n('Dépense enregistrée.'), 'success'); void res; reloadFiche();
            }});
        dlg.addEventListener('click', e => { const b = e.target.closest('[data-spl-cats] [data-v]'); if (!b) return; cat = b.dataset.v; dlg.querySelectorAll('[data-spl-cats] [data-v]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); });
        return dlg;
    }
    ext.personBlocks.animal_expenses = (index, detail) => {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a) return '';
        return A().card(index, i18n('💶 Dépenses'), '', holder('expenses', a.id, ` data-spl-name="${esc(a.title)}"`), 'span-12', '');
    };
    /** 🩺 le coût d'un soin : la case « 💶 Coût » de la fenêtre de santé, puis la ligne de dépense liée */
    ext.suiviPlus.healthCost = (det, hid) => { const x = (det?.expenses || []).find(e => e.health_id === hid); return x ? (x.amount_cents / 100).toFixed(2).replace('.', ',') : ''; };
    ext.suiviPlus.healthCostLine = (det, hid) => { const x = (det?.expenses || []).find(e => e.health_id === hid); return x ? `<small class="sp-note">💶 ${esc(euro(x.amount_cents))} · ${esc(catOf(x.category).label)}</small>` : ''; };
    const expensesOf = async (det, petId) => det?.expenses || (await plusOf(petId)).expenses || [];
    ext.suiviPlus.fillHealthCost = async (dlg, petId, hid, det) => { const x = (await expensesOf(det, petId).catch(() => [])).find(e => e.health_id === hid); const inp = dlg.querySelector('[name=sp_cost]'); if (x && inp && !inp.value) inp.value = (x.amount_cents / 100).toFixed(2).replace('.', ','); };
    ext.suiviPlus.saveHealthCost = async (det, petId, hid, raw, date, what) => {
        const old = (await expensesOf(det, petId)).find(e => e.health_id === hid), c = K().cents(raw);
        if (String(raw || '').trim() === '') { if (old) await write('plus_delete', {type: 'animal_expense', id: old.id}); return; }
        if (c === null) return;
        await write('expense_save', {id: old?.id || 0, pet_id: petId, date, amount: raw, category: old?.category || 'veto', note: old?.note || what || '', health_id: hid});
    };

    /* 💶 Le bloc « Dépenses de tous les animaux » (page 🐾 Suivi des animaux) */
    FILL['w-expenses'] = async h => {
        const D = await api('suivi', {op: 'plus_expenses'}), rows = D.expenses || [], pets = D.pets || {};
        const years = [...new Set(rows.map(r => r.iso.slice(0, 4)).filter(Boolean))].sort().reverse(), y0 = String(new Date().getFullYear());
        let year = h.dataset.splYear || (years.includes(y0) ? y0 : years[0] || y0);
        const draw = () => {
            const T = K().totals(rows, year === 'all' ? '' : year), ids = Object.keys(T.byPet).sort((a, b) => T.byPet[b].total - T.byPet[a].total);
            const col = (p, k) => p?.cats?.[k] || 0, others = p => (p?.total || 0) - col(p, 'veto') - col(p, 'food');
            const sp = p => [ext.speciesLabel ? String(ext.speciesLabel(p?.species) || '').split(/[ ,(]/)[0].toLowerCase() : '', p?.who].filter(Boolean).join(' · ');
            h.innerHTML = `<div class="sp-exp-bar"><div class="sv-tags sp-wrap">${[...years.slice(0, 4).reverse(), 'all'].map(y => `<button type="button" class="sv-tag${y === year ? ' is-on' : ''}" data-spl-year="${y}">${y === 'all' ? esc(i18n('Tout')) : y}</button>`).join('')}</div><button type="button" class="button small secondary" data-spl-allcsv>${esc(i18n('⤓ Exporter en CSV'))}</button></div>
                ${ids.length ? `<div class="data-table-wrap"><table class="data-table sp-exp-table"><thead><tr><th>${esc(i18n('Animal'))}</th><th>${esc(i18n('Vétérinaire'))}</th><th>${esc(i18n('Nourriture'))}</th><th>${esc(i18n('Autres'))}</th><th>${esc(i18n('Total'))}</th></tr></thead>
                <tbody>${ids.map(id => { const p = T.byPet[id], pe = pets[id]; return `<tr><td><button type="button" class="table-link" data-pet-goto="${Number(id)}">${esc(pe?.title || '?')}</button><br><small class="muted">${esc(sp(pe))}</small></td><td>${col(p, 'veto') ? esc(euroR(col(p, 'veto'))) : '—'}</td><td>${col(p, 'food') ? esc(euroR(col(p, 'food'))) : '—'}</td><td>${others(p) ? esc(euroR(others(p))) : '—'}</td><td><b>${esc(euroR(p.total))}</b></td></tr>`; }).join('')}</tbody>
                <tfoot><tr><th>${esc(i18n('Tous'))}</th><th>${esc(euroR(T.byCat.veto || 0))}</th><th>${esc(euroR(T.byCat.food || 0))}</th><th>${esc(euroR(T.total - (T.byCat.veto || 0) - (T.byCat.food || 0)))}</th><th>${esc(euroR(T.total))}</th></tr></tfoot></table></div>` : empty(i18n('Aucune dépense sur cette période.'), '💶')}
                <p class="muted sv-small">${esc(i18n('Le CSV : une ligne par dépense (date ; animal ; catégorie ; montant ; note ; soin lié), séparateur point-virgule, virgule décimale.'))}</p>`;
        };
        draw();
        h.onclick = e => {
            const y = e.target.closest('[data-spl-year]'); if (y) { year = y.dataset.splYear; h.dataset.splYear = year; draw(); return; }
            if (e.target.closest('[data-spl-allcsv]')) { const list = rows.filter(r => year === 'all' || r.iso.startsWith(year)).slice().reverse(); download(`depenses-animaux-${year === 'all' ? 'tout' : year}.csv`, K().expensesCSV(list, pid => pets[pid]?.title || '', k => catOf(k).label, r => D.care?.[r.health_id] || '')); }
        };
    };

    /* ═════════════════════════════ 🐝 4 · Ruches ═════════════════════════════ */
    const isHive = a => (a?.data?.species || a?.species) === 'abeilles';
    ext.suiviPlus.isHive = isHive;
    ext.personBlocks.animal_hive = (index, detail) => {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a || !isHive(a)) return '';
        const ro = RO(), acts = ro ? '' : `<button type="button" class="button small" data-spl-visit="${a.id}">${esc(i18n('＋ Visite'))}</button><button type="button" class="button small secondary" data-spl-harvest="${a.id}">${esc(i18n('＋ Récolte'))}</button><button type="button" class="button small secondary" data-spl-treat="${a.id}">${esc(i18n('＋ Traitement'))}</button>`;
        return A().card(index, i18n('🐝 Ruche'), '', holder('hive', a.id, ` data-spl-name="${esc(a.title)}"`), 'span-12', acts);
    };
    function swarmSvg(info, name) {
        const sw = info.swarms || [], mothers = sw.filter(s => s.child_id === info.id || (!s.child_id && false)), kids = sw.filter(s => s.pet_id === info.id);
        const W = 560, H = 60 + Math.max(1, kids.length) * 34;
        let out = '', y0 = H / 2;
        const box = (x, y, t, strong) => `<rect x="${x}" y="${y - 13}" width="150" height="26" fill="${strong ? '#fff3c4' : '#fff'}" stroke="#111" stroke-width="${strong ? 2 : 1}"/><text x="${x + 8}" y="${y + 4}" font-size="12" fill="#111">🐝 ${esc(String(t).slice(0, 18))}</text>`;
        if (mothers[0]) { out += box(10, y0, mothers[0].mother, false) + `<path d="M160 ${y0} H205" stroke="#111" marker-end="url(#ar)"/>`; }
        out += box(205, y0, name, true);
        kids.forEach((k, i) => { const y = 40 + i * 34; out += `<path d="M355 ${y0} H375 V${y} H395" fill="none" stroke="#111" marker-end="url(#ar)"/>${box(395, y, k.child || '?', false)}<text x="400" y="${y + 24}" font-size="9" fill="#555">${esc(k.date)}</text>`; });
        return svgDoc(W, H, `<defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#111"/></marker></defs>${out}`);
    }
    function harvestSvg(rows) {
        const by = {}; rows.forEach(r => { const y = (r.iso || '').slice(0, 4); if (y && r.kg) (by[y] = by[y] || []).push(r); });
        const years = Object.keys(by).sort().slice(-6); if (!years.length) return '';
        const tot = y => by[y].reduce((s, r) => s + r.kg, 0), max = Math.max(...years.map(tot)), W = 480, H = 180, step = (W - 50) / years.length, bw = Math.min(60, step - 14);
        let out = '';
        years.forEach((y, i) => { let top = H - 28; const x = 40 + i * step + 7; by[y].forEach((r, j) => { const h = (H - 56) * r.kg / max; top -= h; out += `<rect x="${x}" y="${top}" width="${bw}" height="${h}" fill="${j % 2 ? '#f2c500' : '#d99a00'}" stroke="#111"><title>${esc(`${r.date} : ${r.kg} kg`)}</title></rect>`; }); out += `<text x="${x + bw / 2}" y="${H - 12}" font-size="12" text-anchor="middle" fill="#111">${y}</text><text x="${x + bw / 2}" y="${top - 4}" font-size="11" text-anchor="middle" fill="#111">${esc(String(Math.round(tot(y) * 10) / 10).replace('.', ','))} kg</text>`; });
        return svgDoc(W, H, `<line x1="30" y1="${H - 28}" x2="${W - 6}" y2="${H - 28}" stroke="#111"/>${out}`);
    }
    FILL.hive = async h => {
        const id = Number(h.dataset.splId), name = h.dataset.splName || '', ro = RO();
        const [info, det] = await Promise.all([plusOf(id), api('suivi', {op: 'animal', id}).catch(() => ({health: []}))]);
        const q = (info.queens || []).find(x => !x.ended) || null, old = (info.queens || []).filter(x => x.ended), qc = q?.year ? K().queenColor(q.year) : null;
        const treats = (det.health || []).filter(x => ['vaccin', 'traitement'].includes(x.what_kind) || /traitement|varroa|oxalique|lani[eè]re/i.test(`${x.what_text} ${x.care}`)).slice().reverse();
        const sw = swarmSvg(info, name), hv = harvestSvg(info.harvests || []);
        layouts.set('swarm-' + id, () => [sw, i18n('Essaims de {nm}', {nm: name}), i18n('La ruche mère, puis ses essaims.')]);
        if (hv) layouts.set('harvest-' + id, () => [hv, i18n('Récoltes de {nm}', {nm: name}), '']);
        const legend = [1, 2, 3, 4, 5].map(n => { const c = K().queenColor(n); return `<span class="sp-qleg"><i style="background:${c.hex}"></i>${n} / ${(n + 5) % 10} ${esc(i18n(c.label))}</span>`; }).join('');
        const yearsTxt = Object.entries((info.harvests || []).reduce((o, r) => { const y = (r.iso || '').slice(0, 4); if (y) (o[y] = o[y] || []).push(r); return o; }, {})).sort().slice(-1).map(([y, l]) => `${y} : ${l.map(r => i18n('{kg} kg le {dt}{s}', {kg: String(r.kg).replace('.', ','), dt: dFr(r.iso || r.date, false).replace(/ \d{4}$/, ''), s: r.season ? ` (${r.season})` : ''})).join(', ')}.`).join('');
        h.innerHTML = `<div class="sp-hive">
            <section class="sp-hsec sp-queen"><div class="sp-hhead"><h4>${esc(i18n('👑 Reine'))}</h4>${ro ? '' : `<button type="button" class="button small secondary" data-spl-queen="${q ? q.id : 0}">${esc(q ? i18n('✎ Modifier') : i18n('＋ Reine'))}</button>${q ? `<button type="button" class="button small secondary" data-spl-queen="0">${esc(i18n('＋ Nouvelle reine'))}</button>` : ''}`}</div>
                ${q ? `<div class="sp-qbox"><span class="sp-qdot" style="background:${qc?.hex || '#ccc'}">${q.year ? String(q.year).slice(-2) : '?'}</span><div><b>${esc(q.year ? i18n('Née en {y}', {y: String(q.year)}) : i18n('Année inconnue'))}${qc && q.marked ? ' · ' + esc(i18n('marquée {c}', {c: i18n(qc.label)})) : q.marked ? '' : ' · ' + esc(i18n('pas marquée'))}</b>${q.origin ? `<br>${esc(i18n('Origine : {x}', {x: q.origin}))}` : ''}${q.introduced ? `<br>${esc(i18n('Introduite : {x}', {x: q.introduced}))}` : ''}${q.note ? `<br><small class="muted">${esc(q.note)}</small>` : ''}</div></div>` : empty(i18n('Pas encore de reine notée.'), '👑')}
                <p class="sp-qlegend">${legend}</p><p class="muted sv-small">${esc(i18n('La couleur se met toute seule d’après l’année (dernier chiffre).'))}${old.length ? ' ' + esc(i18n('Reines d’avant : {x}.', {x: old.map(o => [o.year, o.year ? i18n(K().queenColor(o.year).label) : '', o.end_reason || o.ended].filter(Boolean).join(', ')).join(' · ')})) : ''}</p></section>
            <section class="sp-hsec"><div class="sp-hhead"><h4>${esc(i18n('🌀 Essaims'))}</h4>${ro ? '' : `<button type="button" class="button small secondary" data-spl-swarm="${id}">${esc(i18n('＋ Essaim'))}</button>`}</div>${(info.swarms || []).length ? `<div class="sp-svgbox">${sw}</div>${layoutBtn('swarm-' + id)}` : empty(i18n('Aucun essaim noté.'), '🌀')}</section>
            <section class="sp-hsec is-wide"><div class="sp-hhead"><h4>${esc(i18n('👁 Visites'))} <small>(${(info.visits || []).length})</small></h4></div>${(info.visits || []).length ? `<div class="sp-visits">${info.visits.map(v => `<div class="sp-visit"><b>${esc(dFr(v.iso || v.date, false))}</b><span>${esc(v.brood)}${v.brood_frames != null ? ` ${esc(i18n('{n} cadres', {n: v.brood_frames}))}` : ''}</span><span>${esc(v.reserves)}${v.reserves_kg != null ? ` ≈ ${esc(String(v.reserves_kg).replace('.', ','))} kg` : ''}</span><span>${esc(v.mood)}${v.queen_seen ? ` · ${esc(i18n('👑 vue'))}` : ''}</span><span class="muted">${esc(v.note)}</span>${ro ? '' : `<button type="button" class="icon-button small" data-spl-visit-del="${v.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button>`}</div>`).join('')}</div>` : empty(i18n('Aucune visite notée.'), '👁')}</section>
            <section class="sp-hsec"><div class="sp-hhead"><h4>${esc(i18n('🍯 Récoltes'))}</h4></div>${hv ? `<div class="sp-svgbox">${hv}</div><p class="sv-small">${esc(yearsTxt)}</p>${layoutBtn('harvest-' + id)}` : empty(i18n('Aucune récolte notée.'), '🍯')}</section>
            <section class="sp-hsec"><div class="sp-hhead"><h4>${esc(i18n('💊 Traitements'))}</h4></div>${treats.length ? `<ol class="sp-treats">${treats.map(t => `<li><b>${esc(dFr(t.iso || t.date, false))}</b> ${esc(t.what_text || t.care)}${(t.iso || '') > today() ? ` ${badge(i18n('🔔 prévu'), 'blue')}` : ''}${t.note ? `<br><small class="muted">${esc(t.note)}</small>` : ''}</li>`).join('')}</ol>` : empty(i18n('Aucun traitement noté.'), '💊')}<p class="muted sv-small">${esc(i18n('Les traitements sont des événements de santé de la ruche, avec leur rappel.'))}</p></section></div>`;
        h.onclick = e => {
            const qb = e.target.closest('[data-spl-queen]'); if (qb) { queenDialog(id, (info.queens || []).find(x => x.id === Number(qb.dataset.splQueen)) || null); return; }
            if (e.target.closest('[data-spl-swarm]')) { swarmDialog(id); return; }
            const vd = e.target.closest('[data-spl-visit-del]'); if (vd) { const v = info.visits.find(x => x.id === Number(vd.dataset.splVisitDel)); delWithUndo('hive_visit', v.id, i18n('Visite du {dt} supprimée.', {dt: dFr(v.iso || v.date, false)})); }
        };
    };
    const segBtns = (name, list, cur) => `<div class="sv-tags sp-wrap sp-big-tags" data-spl-seg="${name}">${list.map(l => `<button type="button" class="sv-tag${l === cur ? ' is-on' : ''}" data-v="${esc(l)}" aria-pressed="${l === cur}">${esc(l)}</button>`).join('')}</div>`;
    function bindSegs(dlg, st) { dlg.addEventListener('click', e => { const b = e.target.closest('[data-spl-seg] [data-v]'); if (!b) return; const g = b.closest('[data-spl-seg]').dataset.splSeg; st[g] = st[g] === b.dataset.v ? '' : b.dataset.v; dlg.querySelectorAll(`[data-spl-seg="${g}"] [data-v]`).forEach(x => { x.classList.toggle('is-on', x.dataset.v === st[g]); x.setAttribute('aria-pressed', String(x.dataset.v === st[g])); }); }); }
    async function visitDialog(petId) {
        if (RO()) return;
        const pet = await api('pet', {id: petId}).catch(() => ({title: ''})), H = prefs().hive, st = {brood: '', reserves: '', mood: ''};
        const dlg = ext.openDialog({eyebrow: i18n('🐝 RUCHE'), title: i18n('＋ Visite · {nm}', {nm: pet.title}),
            body: `<div class="sv-form sp-form sp-visit-form"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label>
                <div><span class="pk-lab">${esc(i18n('Couvain'))}</span>${segBtns('brood', H.brood, '')}<label class="sp-inline">${esc(i18n('Cadres'))} <input name="frames" type="number" min="0" max="60" inputmode="numeric"></label></div>
                <div><span class="pk-lab">${esc(i18n('Réserves'))}</span>${segBtns('reserves', H.reserves, '')}<label class="sp-inline">${esc(i18n('≈ kg (facultatif)'))} <input name="kg" inputmode="decimal"></label></div>
                <div><span class="pk-lab">${esc(i18n('Humeur'))}</span>${segBtns('mood', H.mood, '')}</div>
                <label class="ui-toggle"><input type="checkbox" name="queen"><i></i><span>${esc(i18n('Reine vue (ou œufs frais)'))}</span></label>
                <label>${esc(i18n('Note'))}<input name="note" maxlength="2000" placeholder="${esc(i18n('Pesée à la main, bruit régulier…'))}"></label></div>`,
            submitLabel: i18n('Enregistrer la visite'),
            onSubmit: async form => { const v = new FormData(form); await write('hive_visit_save', {pet_id: petId, date: v.get('date'), brood: st.brood, brood_frames: v.get('frames'), reserves: st.reserves, reserves_kg: String(v.get('kg') || '').replace(',', '.'), mood: st.mood, queen_seen: !!v.get('queen'), note: v.get('note')}); toast(i18n('Visite enregistrée.'), 'success'); reloadFiche(); }});
        bindSegs(dlg, st);
    }
    function harvestDialog(petId) {
        if (RO()) return;
        ext.openDialog({eyebrow: i18n('🐝 RUCHE'), title: i18n('＋ Récolte'),
            body: `<div class="sv-form sp-form"><div class="sv-obs-2"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label><label>${esc(i18n('Miel récolté'))}<input name="kg" inputmode="decimal" data-unit="kg" required></label></div>
                <label>${esc(i18n('Saison'))}<input name="season" maxlength="60" placeholder="${esc(i18n('printemps, été…'))}"></label><label>${esc(i18n('Note'))}<input name="note" maxlength="2000"></label></div>`,
            onSubmit: async form => { const v = new FormData(form); await write('hive_harvest_save', {pet_id: petId, date: v.get('date'), kg: v.get('kg'), season: v.get('season'), note: v.get('note')}); toast(i18n('Récolte enregistrée.'), 'success'); reloadFiche(); }});
    }
    function treatDialog(petId) {
        if (RO()) return;
        ext.openDialog({eyebrow: i18n('🐝 RUCHE'), title: i18n('＋ Traitement'),
            body: `<div class="sv-form sp-form"><label>${esc(i18n('Date (passée, ou prévue)'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label>
                <label>${esc(i18n('Traitement'))}<input name="what" maxlength="600" required placeholder="${esc(i18n('Acide oxalique, par égouttement'))}"></label><label>${esc(i18n('Note'))}<input name="note" maxlength="2000" placeholder="${esc(i18n('hors couvain'))}"></label>
                <p class="muted">${esc(i18n('Une date à venir : un rappel est posé dans ⏰ Rappels.'))}</p></div>`,
            onSubmit: async form => {
                const v = new FormData(form), iso = K().toIso(String(v.get('date') || ''));
                const r = await write('save_health', {pet_id: petId, date: v.get('date'), what_kind: 'vaccin', what_text: v.get('what'), note: v.get('note'), state: ''});
                if (iso && iso > today()) await write('remind_set', {key: `treat:${petId}:${Number(r.id)}`, due: iso, title: i18n('💊 Traitement prévu : {x}', {x: String(v.get('what'))}), notes: String(v.get('note') || '')});
                toast(i18n('Traitement enregistré.'), 'success'); reloadFiche();
            }});
    }
    function queenDialog(petId, q) {
        if (RO()) return;
        const dlg = ext.openDialog({eyebrow: i18n('👑 REINE'), title: q ? i18n('Modifier la reine') : i18n('＋ Reine'),
            body: `<div class="sv-form sp-form"><div class="sv-obs-2"><label>${esc(i18n('Année de naissance'))}<input name="year" type="number" min="1900" max="2200" inputmode="numeric" value="${esc(q?.year || new Date().getFullYear())}"></label><p class="sp-qprev" data-spl-qprev></p></div>
                <label class="ui-toggle"><input type="checkbox" name="unmarked" ${q && !q.marked ? 'checked' : ''}><i></i><span>${esc(i18n('Pas marquée'))}</span></label>
                <label>${esc(i18n('Origine'))}<input name="origin" maxlength="300" value="${esc(q?.origin || '')}" placeholder="${esc(i18n('élevée sur place (remérage naturel)'))}"></label>
                <label>${esc(i18n('Introduite'))}<input name="introduced" maxlength="60" value="${esc(q?.introduced || '')}" placeholder="${esc(i18n('juin 2025'))}"></label>
                ${q ? `<div class="sv-obs-2"><label>${esc(i18n('Fin'))}<input name="ended" maxlength="60" value="${esc(q.ended || '')}"></label><label>${esc(i18n('Pourquoi'))}<input name="end_reason" maxlength="120" value="${esc(q.end_reason || '')}" placeholder="${esc(i18n('remplacée'))}"></label></div>` : `<p class="muted">${esc(i18n('La reine d’avant est notée « remplacée ».'))}</p>`}
                <label>${esc(i18n('Note'))}<input name="note" maxlength="2000" value="${esc(q?.note || '')}"></label></div>`,
            onSubmit: async form => { const v = new FormData(form); await write('hive_queen_save', {id: q?.id || 0, pet_id: petId, year: v.get('year'), unmarked: !!v.get('unmarked'), origin: v.get('origin'), introduced: v.get('introduced'), ended: v.get('ended') || '', end_reason: v.get('end_reason') || '', note: v.get('note')}); toast(i18n('Reine enregistrée.'), 'success'); reloadFiche(); }});
        const prev = () => { const c = K().queenColor(dlg.querySelector('[name=year]').value); dlg.querySelector('[data-spl-qprev]').innerHTML = c ? `<span class="sp-qdot is-small" style="background:${c.hex}"></span> ${esc(i18n('marquée {c}', {c: i18n(c.label)}))}` : ''; };
        dlg.addEventListener('input', prev); prev();
    }
    function swarmDialog(petId) {
        if (RO()) return;
        ext.openDialog({eyebrow: i18n('🌀 ESSAIM'), title: i18n('＋ Essaim'),
            body: `<div class="sv-form sp-form"><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label>
                <div><span class="pk-lab">${esc(i18n('La ruche fille (une fiche, ou un nom)'))}</span>${P().pickerField({name: 'child', kind: 'pet', allowFree: true})}</div>
                <label class="ui-toggle"><input type="checkbox" name="create" checked><i></i><span>${esc(i18n('Un nom tapé : créer sa fiche de ruche'))}</span></label>
                <label>${esc(i18n('Note'))}<input name="note" maxlength="2000"></label></div>`,
            onSubmit: async form => { const v = new FormData(form), raw = String(v.get('child') || ''); await write('hive_swarm_save', {pet_id: petId, date: v.get('date'), child_id: raw.startsWith('txt:') ? 0 : Number(raw) || 0, child_name: raw.startsWith('txt:') ? raw.slice(4) : '', create_child: !!v.get('create'), note: v.get('note')}); toast(i18n('Essaim enregistré.'), 'success'); reloadFiche(); }});
    }

    /* ═════════════════════════════ 🌾 5 · Pâtures et transhumance ═════════════════════════════ */
    const PCOL = ['#1a8a3a', '#b8860b', '#0aa2a8', '#7b3fb5', '#c2185b', '#455a64'];
    const whoOf = (m, D) => m.group_id ? (D.groups.find(g => g.id === m.group_id)?.name || i18n('Groupe')) : (D.pets?.[m.pet_id]?.title || i18n('Animal'));
    function occupationSvg(D, year, by) {
        const y0 = `${year}-01-01`, y1 = `${year}-12-31`, span = K().diffDays(y0, y1) + 1, W = 640, lab = 130;
        const rowsP = D.parcels.map(p => ({key: 'p' + p.id, label: p.name, segs: D.moves.filter(m => m.site_id === p.id)}));
        D.transhumances.filter(t => (t.up_iso || '').startsWith(year)).forEach(t => rowsP.push({key: 't' + t.id, label: `⛰ ${t.name || i18n('Estive')}`, segs: [{start_iso: t.up_iso, end_iso: t.down_iso, group_id: t.group_id, pet_id: null, _t: true}]}));
        const who = [...new Set(D.moves.map(m => (m.group_id ? 'g' + m.group_id : 'a' + m.pet_id)))];
        const rows = by === 'animal' ? who.map(k => ({key: k, label: k[0] === 'g' ? (D.groups.find(g => 'g' + g.id === k)?.name || '') : (D.pets?.[k.slice(1)]?.title || ''), segs: D.moves.filter(m => (m.group_id ? 'g' + m.group_id : 'a' + m.pet_id) === k)})) : rowsP;
        const H = 30 + rows.length * 26 + 24, X = iso => lab + (W - lab - 10) * Math.max(0, Math.min(span, K().diffDays(y0, iso < y0 ? y0 : iso > y1 ? y1 : iso))) / span;
        let out = '';
        rows.forEach((r, i) => {
            const y = 26 + i * 26; out += `<text x="4" y="${y + 13}" font-size="11" fill="#111">${esc(String(r.label).slice(0, 20))}</text><rect x="${lab}" y="${y}" width="${W - lab - 10}" height="18" fill="#f1f3f6" stroke="#bbb"/>`;
            r.segs.forEach(m => { const a = m.start_iso || y0, b = m.end_iso || (today() < y1 ? today() : y1); if (b < y0 || a > y1) return; const x1 = X(a), x2 = Math.max(x1 + 2, X(b)), k = by === 'animal' ? D.parcels.findIndex(p => p.id === m.site_id) : D.groups.findIndex(g => g.id === m.group_id), col = m._t ? '#e8590c' : PCOL[(k + PCOL.length) % PCOL.length];
                const t = by === 'animal' ? (D.parcels.find(p => p.id === m.site_id)?.name || '') : whoOf(m, D);
                out += `<rect x="${x1}" y="${y + 2}" width="${x2 - x1}" height="14" fill="${col}" fill-opacity=".75" stroke="#111" stroke-width=".8"><title>${esc(`${t} · ${a} → ${m.end_iso || '…'}`)}</title></rect>${x2 - x1 > 46 ? `<text x="${x1 + 3}" y="${y + 13}" font-size="9" fill="#fff">${esc(String(t).slice(0, Math.floor((x2 - x1) / 6)))}</text>` : ''}`; });
        });
        ['01', '03', '05', '07', '09', '11'].forEach(mo => { const x = X(`${year}-${mo}-01`); out += `<text x="${x}" y="${H - 6}" font-size="10" fill="#555">${esc(dFr(`${year}-${mo}`, false).replace(/ \d{4}$/, ''))}</text>`; });
        return svgDoc(W, H, `<text x="4" y="16" font-size="12" font-weight="700" fill="#111">${esc(i18n('Qui était où, en {y}', {y: year}))}</text>${out}`);
    }
    FILL['w-pastures'] = async h => {
        const D = await api('suivi', {op: 'plus_pastures'}), ro = RO(), yr = String(new Date().getFullYear()), tdy = today();
        let by = h.dataset.splBy || 'parcel', drawing = null;
        const R = K().rotation(D.parcels, D.moves, tdy), occ = () => occupationSvg(D, yr, by);
        const t = D.transhumances.find(x => (x.up_iso || '').startsWith(yr)) || D.transhumances[0] || null;
        layouts.set('occ', () => [occ(), i18n('Qui était où, en {y}', {y: yr}), '']);
        const stayTxt = s => i18n('{who} sur {p} depuis le {dt} ({n} j).', {who: whoOf(s.move, D), p: s.parcel?.name || '?', dt: dFr(s.move.start_iso, false).replace(/ \d{4}$/, ''), n: s.days});
        const nextTxt = R.next ? (R.next.days == null ? i18n('Prochaine conseillée : {p} (jamais occupée).', {p: R.next.parcel.name}) : i18n('Prochaine conseillée : {p} (au repos depuis {n} j).', {p: R.next.parcel.name, n: R.next.days})) : '';
        h.innerHTML = `<div class="sp-past"><div class="sp-exp-bar">${ro ? '' : `<button type="button" class="button small" data-spl-draw>${esc(i18n('✎ Dessiner une parcelle'))}</button><button type="button" class="button small secondary" data-spl-move>${esc(i18n('⇄ Changer de parcelle…'))}</button><button type="button" class="button small secondary" data-spl-trans="0">${esc(i18n('⛰ Estive…'))}</button>`}</div>
            <div class="sp-drawbar" data-spl-drawbar hidden></div><div class="sp-maphost" data-spl-map></div>
            <p class="muted sv-small">${esc(i18n('Fond : carte hors ligne de l’app (pas de tuiles en ligne).'))} ${t?.steps?.length ? esc(i18n('— — chemin d’estive')) : ''} ${layoutBtn('pmap')}</p>
            ${D.parcels.length ? `<div class="sp-parcels">${D.parcels.map((p, i) => { const s = R.stays.find(x => x.parcel?.id === p.id); return `<div class="sp-parcel"><i style="background:${PCOL[i % PCOL.length]}"></i><b>${esc(p.name)}</b> <small class="muted">${esc(p.area_ha ? K().haText(p.area_ha) : '')} · ${esc(i18n('rotation {n} j', {n: p.rotate_days}))}</small> ${s ? `<small>${esc(i18n('🌾 {who} depuis le {dt}', {who: whoOf(s.move, D), dt: dFr(s.move.start_iso, false).replace(/ \d{4}$/, '')}))}</small>` : `<small class="muted">${esc(i18n('au repos'))}</small>`}${ro ? '' : `<button type="button" class="icon-button small" data-spl-parcel="${p.id}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small" data-spl-parcel-del="${p.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button>`}</div>`; }).join('')}</div>` : empty(i18n('Pas encore de parcelle : « ✎ Dessiner une parcelle » sur la carte.'), '🌾')}
            ${R.stays.map(s => `<div class="sp-rot${s.late ? ' is-late' : ''}"><p><b>${esc(i18n('🔄 Rotation'))}</b> ${esc(stayTxt(s))} ${esc(nextTxt)}</p>${ro || !R.next ? '' : `<div class="sp-rot-acts"><button type="button" class="button small" data-spl-moveto="${R.next.parcel.id}" data-spl-mg="${s.move.group_id || 0}" data-spl-mp="${s.move.pet_id || 0}">${esc(i18n('Déplacer vers {p}…', {p: R.next.parcel.name}))}</button><button type="button" class="button small secondary" data-spl-in7="${s.move.id}">${esc(i18n('🔔 Dans 7 jours'))}</button></div>`}</div>`).join('')}
            ${t ? `<section class="sp-estive"><h4>${esc(i18n('⛰ Estive {y}', {y: (t.up_iso || '').slice(0, 4)}))}${ro ? '' : ` <button type="button" class="icon-button small" data-spl-trans="${t.id}" aria-label="${esc(i18n('Modifier'))}">✎</button>`}</h4>
                <p>${esc(i18n('⬆ Montée le {a}', {a: dFr(t.up_iso || t.up_date, false)}))}${t.down_iso ? ` · ${esc(i18n('⬇ Descente le {b} ({n} j)', {b: dFr(t.down_iso, false), n: K().diffDays(t.up_iso, t.down_iso)}))}` : ''}<br><small>${esc([t.group_id ? D.groups.find(g => g.id === t.group_id)?.name : '', t.heads ? plural(t.heads, i18n('bête'), i18n('bêtes')) : '', t.site_id ? D.parcels.find(p => p.id === t.site_id)?.name : t.name].filter(Boolean).join(' · '))}</small></p>
                ${t.steps.length ? `<ol class="sp-steps">${t.steps.map(s => `<li><b>${esc(s.name)}</b> <small>${esc(s.time ? s.time.replace(':', ' h ') : '')}</small></li>`).join('')}</ol>${t.same_back ? `<p class="muted sv-small">${esc(i18n('⇅ Même chemin à la descente.'))}</p>` : ''}` : ''}</section>` : ''}
            <section><div class="sp-exp-bar"><h4>${esc(i18n('Qui était où, en {y}', {y: yr}))}</h4><div class="segmented sv-seg">${[['parcel', i18n('Par parcelle')], ['animal', i18n('Par animal')]].map(([k, l]) => `<button type="button" class="${by === k ? 'is-active' : ''}" data-spl-by="${k}" aria-pressed="${by === k}">${esc(l)}</button>`).join('')}</div></div>
                <div class="sp-svgbox" data-spl-occ>${occ()}</div>${layoutBtn('occ')}</section></div>`;
        // la carte hors ligne : les parcelles (contours), le chemin d'estive ; en dessin, chaque clic ajoute un point
        const host = h.querySelector('[data-spl-map]');
        const polys = () => [...D.parcels.filter(p => p.outline.length > 2).map((p, i) => ({coords: p.outline, color: PCOL[i % PCOL.length], label: p.name, dashed: false})), ...(drawing && drawing.length > 1 ? [{coords: drawing, color: '#e8590c', label: i18n('Nouvelle parcelle')}] : [])];
        const series = () => [{name: i18n('Parcelles'), color: '#111', line: false, points: D.parcels.filter(p => Number.isFinite(p.lat)).map(p => ({lat: p.lat, lon: p.lon, title: p.name, html: `<b>🌾 ${esc(p.name)}</b><br>${esc(p.area_ha ? K().haText(p.area_ha) : '')}`}))},
            ...(t ? [{name: i18n('chemin d’estive'), color: '#e8590c', line: true, dashed: true, numbered: true, points: t.steps.filter(s => Number.isFinite(s.lat)).map((s, i) => ({lat: s.lat, lon: s.lon, n: i + 1, title: s.name, html: `<b>⛰ ${esc(s.name)}</b> ${esc(s.time || '')}`}))}] : []),
            ...(drawing ? [{name: i18n('Nouvelle parcelle'), color: '#e8590c', line: false, points: drawing.map(c => ({lat: c[0], lon: c[1]}))}] : [])];
        const mv = U()?.mapView ? U().mapView(host, {series: series(), polygons: polys(), bg: 'offline', bgPicker: false, compare: false, height: 300, onClick: pt => { if (!drawing) return; drawing.push([Number(pt.lat.toFixed(6)), Number(pt.lon.toFixed(6))]); mv.setSeries(series(), polys()); bar(); }}) : null;
        layouts.set('pmap', () => { const shown = host.querySelector('svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : '<svg/>'; const w = host.clientWidth || 600; return [svgDoc(w, 300, svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')), i18n('Les parcelles'), D.parcels.map(p => `${p.name}${p.area_ha ? ' (' + K().haText(p.area_ha) + ')' : ''}`).join(' · ')]; });
        const bar = () => { const b = h.querySelector('[data-spl-drawbar]'); if (!drawing) { b.hidden = true; return; } b.hidden = false; const ha = K().areaHa(drawing); b.innerHTML = `<span>${esc(i18n('Clique sur la carte pour poser les coins de la parcelle.'))} <b>${esc(plural(drawing.length, i18n('point'), i18n('points')))}${ha ? ' · ' + esc(K().haText(ha)) : ''}</b></span><button type="button" class="button small" data-spl-drawok ${drawing.length < 3 ? 'disabled' : ''}>${esc(i18n('✓ Terminer'))}</button><button type="button" class="button small secondary" data-spl-drawback ${drawing.length ? '' : 'disabled'}>${esc(i18n('↶ Point'))}</button><button type="button" class="button small secondary" data-spl-drawstop>${esc(i18n('✕ Arrêter'))}</button>`; };
        h.onclick = async e => {
            if (e.target.closest('[data-spl-draw]')) { drawing = []; bar(); host.scrollIntoView?.({block: 'nearest'}); return; }
            if (e.target.closest('[data-spl-drawback]')) { drawing.pop(); mv?.setSeries(series(), polys()); bar(); return; }
            if (e.target.closest('[data-spl-drawstop]')) { drawing = null; mv?.setSeries(series(), polys()); bar(); return; }
            if (e.target.closest('[data-spl-drawok]')) { const out = drawing; drawing = null; bar(); parcelDialog(null, out); return; }
            const pe = e.target.closest('[data-spl-parcel]'); if (pe) { parcelDialog(D.parcels.find(p => p.id === Number(pe.dataset.splParcel))); return; }
            const pd = e.target.closest('[data-spl-parcel-del]'); if (pd) { const p = D.parcels.find(x => x.id === Number(pd.dataset.splParcelDel)); A().deleteWithUndo({action: 'suivi_write', body: {op: 'delete', type: 'track_site', id: p.id}, type: 'track_site', id: p.id, message: i18n('Parcelle « {p} » retirée de la carte', {p: p.name}), after: () => redrawWidgets()}); return; }
            if (e.target.closest('[data-spl-move]')) { moveDialog(D); return; }
            const mt = e.target.closest('[data-spl-moveto]'); if (mt) { moveDialog(D, {site: Number(mt.dataset.splMoveto), group: Number(mt.dataset.splMg), pet: Number(mt.dataset.splMp)}); return; }
            const i7 = e.target.closest('[data-spl-in7]'); if (i7) { const s = R.stays.find(x => x.move.id === Number(i7.dataset.splIn7)); const due = K().addDays(tdy, 7); await write('remind_set', {key: `rot:${s.move.group_id ? 'g' + s.move.group_id : 'a' + s.move.pet_id}`, due, title: i18n('🔄 Changer {who} de parcelle', {who: whoOf(s.move, D)}), notes: nextTxt}); toast(i18n('🔔 Rappel le {dt}.', {dt: dFr(due)})); return; }
            const tr = e.target.closest('[data-spl-trans]'); if (tr) { transDialog(D, D.transhumances.find(x => x.id === Number(tr.dataset.splTrans)) || null); return; }
            const b = e.target.closest('[data-spl-by]'); if (b) { by = b.dataset.splBy; h.dataset.splBy = by; h.querySelectorAll('[data-spl-by]').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }); h.querySelector('[data-spl-occ]').innerHTML = occ(); }
        };
    };
    function parcelDialog(p, outline = null) {
        if (RO()) return;
        const coords = outline || p?.outline || [], calc = K().areaHa(coords);
        const dlg = ext.openDialog({eyebrow: i18n('🌾 PARCELLE'), title: p ? i18n('Modifier la parcelle') : i18n('Nouvelle parcelle'),
            body: `<div class="sv-form sp-form"><label>${esc(i18n('Nom'))}<input name="name" required maxlength="160" value="${esc(p?.name || '')}" placeholder="${esc(i18n('La Combe'))}"></label>
                <div class="sv-obs-2"><label>${esc(i18n('Surface'))}<input name="area" inputmode="decimal" data-unit="ha" value="${esc(p?.area_ha != null ? String(Math.round(p.area_ha * 100) / 100).replace('.', ',') : calc ? String(Math.round(calc * 100) / 100).replace('.', ',') : '')}"></label><label>${esc(i18n('Rotation (jours sur la parcelle)'))}<input name="days" type="number" min="1" max="400" inputmode="numeric" value="${esc(p?.rotate_days || 21)}"></label></div>
                <p class="muted">${calc ? esc(i18n('Calculée d’après le dessin : {x}. Modifiable à la main.', {x: K().haText(calc)})) : esc(i18n('Sans dessin : tape la surface.'))}</p>
                <label>${esc(i18n('Note'))}<input name="note" maxlength="4000" value="${esc(p?.note || '')}"></label></div>`,
            onSubmit: async form => {
                const v = new FormData(form), area = Number(String(v.get('area') || '').replace(',', '.'));
                const manual = calc ? Math.abs(area - calc) > 0.005 : true;
                await write('parcel_save', {id: p?.id || 0, name: v.get('name'), area_ha: Number.isFinite(area) && area > 0 ? area : (calc || null), area_manual: manual, rotate_days: v.get('days'), outline: coords, note: v.get('note')});
                toast(i18n('Parcelle enregistrée.'), 'success'); redrawWidgets();
            }});
        return dlg;
    }
    function moveDialog(D, pre = {}) {
        if (RO()) return;
        ext.openDialog({eyebrow: i18n('🌾 ROTATION'), title: i18n('Changer de parcelle'),
            body: `<div class="sv-form sp-form"><div><span class="pk-lab">${esc(i18n('Le groupe (il change de parcelle en entier)'))}</span>${P().pickerField({name: 'group_id', kind: 'agroup', allowCreate: true, value: pre.group || null})}</div>
                <div><span class="pk-lab">${esc(i18n('… ou un seul animal'))}</span>${P().pickerField({name: 'pet_id', kind: 'pet', value: pre.pet || null})}</div>
                <div class="sv-obs-2"><label>${esc(i18n('Vers la parcelle'))}<select name="site_id" required>${D.parcels.map(p => `<option value="${p.id}" ${p.id === pre.site ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>${esc(i18n('Date'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label></div>
                <label>${esc(i18n('Note'))}<input name="note" maxlength="600"></label></div>`,
            onSubmit: async form => {
                const v = new FormData(form), g = Number(v.get('group_id')) || 0, pt = Number(v.get('pet_id')) || 0;
                if (!g && !pt) { toast(i18n('Choisis le groupe ou l’animal.'), 'error'); return false; }
                const r = await write('move_save', {site_id: Number(v.get('site_id')), group_id: g, pet_id: g ? 0 : pt, date: v.get('date'), note: v.get('note')});
                const p = D.parcels.find(x => x.id === Number(v.get('site_id'))), iso = K().toIso(String(v.get('date'))) || today();
                if (p) await write('remind_set', {key: `rot:${g ? 'g' + g : 'a' + pt}`, due: K().addDays(iso, p.rotate_days), title: i18n('🔄 Changer de parcelle : {p} ({n} j)', {p: p.name, n: p.rotate_days}), notes: ''}).catch(() => {});
                redrawWidgets();
                A().undoToast(i18n('Changement de parcelle : {p}', {p: p?.name || ''}), {icon: '🌾', undo: async () => { await write('move_undo', {id: r.id, closed: r.closed}); redrawWidgets(); }});
            }});
    }
    function transDialog(D, t) {
        if (RO()) return;
        const stepRow = (s = {}) => `<div class="sp-steprow" data-spl-step><input data-k="name" maxlength="160" value="${esc(s.name || '')}" placeholder="${esc(i18n('Col de la Bastide'))}" aria-label="${esc(i18n('Étape'))}"><input data-k="time" maxlength="10" value="${esc(s.time || '')}" placeholder="11:00" aria-label="${esc(i18n('Heure'))}">${P().pickerField({name: '', kind: 'place', value: s.place_id || null, placeholder: i18n('Lieu (pour la carte)')})}<button type="button" class="icon-button small" data-spl-steprm aria-label="${esc(i18n('Retirer'))}">×</button></div>`;
        const dlg = ext.openDialog({eyebrow: i18n('⛰ ESTIVE'), title: t ? i18n('Modifier l’estive') : i18n('Nouvelle estive'), wide: true,
            body: `<div class="sv-form sp-form"><label>${esc(i18n('Nom'))}<input name="name" maxlength="160" value="${esc(t?.name || '')}" placeholder="${esc(i18n('Estive de la Serre'))}"></label>
                <div class="sv-obs-2"><label>${esc(i18n('⬆ Montée'))}<input name="up" data-ui-date required value="${esc(t?.up_date || '')}"></label><label>${esc(i18n('⬇ Descente'))}<input name="down" data-ui-date value="${esc(t?.down_date || '')}"></label></div>
                <div class="sv-obs-2"><div><span class="pk-lab">${esc(i18n('Le troupeau'))}</span>${P().pickerField({name: 'group_id', kind: 'agroup', allowCreate: true, value: t?.group_id || null})}</div><label>${esc(i18n('Nombre de bêtes'))}<input name="heads" type="number" min="0" inputmode="numeric" value="${esc(t?.heads ?? '')}"></label></div>
                <div><span class="pk-lab">${esc(i18n('Les étapes'))}</span><div data-spl-steps>${(t?.steps?.length ? t.steps : [{}]).map(stepRow).join('')}</div><button type="button" class="button small secondary" data-spl-stepadd>${esc(i18n('＋ Étape'))}</button></div>
                <label class="ui-toggle"><input type="checkbox" name="same" ${!t || t.same_back ? 'checked' : ''}><i></i><span>${esc(i18n('⇅ Même chemin à la descente'))}</span></label>
                <label>${esc(i18n('Note'))}<input name="note" maxlength="2000" value="${esc(t?.note || '')}"></label></div>`,
            onDelete: t ? async () => { await delWithUndo('transhumance', t.id, i18n('Estive supprimée.'), redrawWidgets); } : null,
            onSubmit: async form => {
                const v = new FormData(form), steps = [...dlg.querySelectorAll('[data-spl-step]')].map(r => ({name: r.querySelector('[data-k=name]').value, time: r.querySelector('[data-k=time]').value, place_id: Number(r.querySelector('[data-picker] input[type=hidden]')?.value) || 0}));
                await write('trans_save', {id: t?.id || 0, name: v.get('name'), up_date: v.get('up'), down_date: v.get('down'), group_id: Number(v.get('group_id')) || 0, heads: v.get('heads'), steps, same_back: !!v.get('same'), note: v.get('note')});
                toast(i18n('Estive enregistrée.'), 'success'); redrawWidgets();
            }});
        dlg.addEventListener('click', e => { if (e.target.closest('[data-spl-stepadd]')) dlg.querySelector('[data-spl-steps]').insertAdjacentHTML('beforeend', stepRow()); const rm = e.target.closest('[data-spl-steprm]'); if (rm) rm.closest('[data-spl-step]').remove(); });
    }
    /** 🌾 la ligne de la fiche : « Sur La Combe depuis le 24 nov. » */
    ext.suiviPlus.pastureLine = id => holder('pline', id);
    FILL.pline = async h => {
        const info = await plusOf(Number(h.dataset.splId)), m = (info.moves || []).filter(x => !x.end_iso && !x.end_date).pop();
        h.innerHTML = m ? `<p class="sp-pline">${esc(i18n('🌾 Sur {p} depuis le {dt}', {p: m.site, dt: dFr(m.start_iso || m.start_date)}))}</p>` : '';
    };

    /* ═════════════════════════════ 🥕 6 · Plan de ration ═════════════════════════════ */
    const MOM = () => Object.fromEntries(K().MOMENTS.map(([k, l]) => [k, i18n(l)]));
    const qtyTxt = l => `${l.qty || ''}${l.unit ? ' ' + l.unit : ''}`.trim();
    ext.suiviPlus.rationHolder = (id, food = '') => holder('ration', id, ` data-spl-food="${esc(food)}"`);
    FILL.ration = async h => {
        const id = Number(h.dataset.splId), food = h.dataset.splFood || '', ro = RO(), info = await plusOf(id), list = (info.rations || []).slice().sort((a, b) => (a.iso || '').localeCompare(b.iso || '') || a.id - b.id);
        let sel = list.length - 1;
        const draw = () => {
            const r = list[sel], M = MOM();
            if (!r) { h.innerHTML = `<div class="sp-ration"><h4>${esc(i18n('🥕 Ration'))}</h4>${empty(i18n('Pas encore de ration.'), '🥕')}${ro ? '' : `<p>${food ? `<button type="button" class="button small" data-spl-convert>${esc(i18n('⇢ Convertir en ration…'))}</button> ` : ''}<button type="button" class="button small secondary" data-spl-ration-new>${esc(i18n('＋ Ration'))}</button></p>`}</div>`; return; }
            const sheetTitle = i18n('🥕 Ration · depuis le {dt}', {dt: dFr(r.iso || r.date)});
            layouts.set('ration-' + id, () => [rationSvg(r, M), sheetTitle, r.label || '']);
            const day = K().perDay(r.lines).map(x => Object.entries(x.units).map(([u, q]) => `${String(Math.round(q * 100) / 100).replace('.', ',')}${u ? ' ' + u : ''} ${x.food.toLowerCase()}`).join(', ')).join(' · ');
            h.innerHTML = `<div class="sp-ration"><div class="sp-hhead"><h4>${esc(i18n('🥕 Ration · depuis le {dt}', {dt: dFr(r.iso || r.date)}))}${r.label ? ` <small class="muted">(${esc(r.label)})</small>` : ''}${sel < list.length - 1 ? ` ${badge(i18n('ancienne'), 'grey')}` : ''}</h4>${ro ? '' : `<button type="button" class="button small secondary" data-spl-ration-new>${esc(i18n('✎ Changer la ration…'))}</button>`}</div>
                <div class="sp-rlines">${r.lines.map((l, i) => `<div class="sp-rline"><b>${esc(l.food)}</b><span>${esc(qtyTxt(l) || '—')}</span><span>${esc(M[l.moment] || '—')}</span>${ro || sel < list.length - 1 ? '' : `<button type="button" class="icon-button small" data-spl-rdel="${i}" aria-label="${esc(i18n('Retirer'))}">🗑</button>`}</div>`).join('')}</div>
                ${day ? `<p class="sv-small">${esc(i18n('Par jour : {x}.', {x: day}))}</p>` : ''}
                ${layoutBtn('ration-' + id)}
                ${list.length > 1 || list[0]?.from_text ? `<h4>${esc(i18n('Les changements'))}</h4><ol class="sp-rhist">${list.slice().reverse().map(x => { const k = list.indexOf(x), d = k ? K().rationDiff(list[k - 1].lines, x.lines) : []; return `<li><button type="button" class="link-button${k === sel ? ' is-on' : ''}" data-spl-rsel="${k}">${esc(dFr(x.iso || x.date, false))}</button> ${esc(x.label || (x.from_text ? i18n('Première ration (convertie depuis le texte)') : ''))}${d.length ? `<br><small class="muted">${esc(d.map(c => c.kind === '+' ? `＋ ${c.food.toLowerCase()} ${qtyTxt(c)} ${M[c.moment] || ''}` : c.kind === '-' ? `− ${c.food.toLowerCase()} ${qtyTxt(c)}` : `${c.food.toLowerCase()} ${c.from} → ${qtyTxt(c)}`).join(' · '))}</small>` : ''}</li>`; }).join('')}</ol><p class="muted sv-small">${esc(i18n('Clic sur une date : la ration de ce jour-là.'))}</p>` : ''}</div>`;
        };
        draw();
        h.onclick = async e => {
            const s = e.target.closest('[data-spl-rsel]'); if (s) { sel = Number(s.dataset.splRsel); draw(); return; }
            if (e.target.closest('[data-spl-convert]')) { rationDialog(id, null, {text: food}); return; }
            if (e.target.closest('[data-spl-ration-new]')) { rationDialog(id, list[list.length - 1] || null); return; }
            const d = e.target.closest('[data-spl-rdel]'); if (d) {
                const r = list[sel], before = r.lines.slice(), gone = before[Number(d.dataset.splRdel)], lines = before.filter((_, i) => i !== Number(d.dataset.splRdel));
                await write('ration_save', {id: r.id, pet_id: id, date: r.date, label: r.label, lines, from_text: r.from_text}); reloadFiche();
                A().undoToast(i18n('Ligne retirée : {x}', {x: [gone.food.toLowerCase(), qtyTxt(gone), MOM()[gone.moment] || ''].filter(Boolean).join(', ')}), {undo: async () => { await write('ration_save', {id: r.id, pet_id: id, date: r.date, label: r.label, lines: before, from_text: r.from_text}); reloadFiche(); }});
            }
        };
    };
    /** 🥕 la fiche de ration à afficher à l'écurie : une ligne par aliment, le moment, puis le total par jour */
    function rationSvg(r, M) {
        const W = 560, rowH = 28, lines = r.lines || [], H = 70 + lines.length * rowH + 40;
        let out = `<rect x="10" y="40" width="${W - 20}" height="${rowH}" fill="#e8ecf3" stroke="#111"/>`;
        [[20, i18n('Aliment')], [300, i18n('Quantité')], [420, i18n('Moment')]].forEach(([x, l]) => { out += `<text x="${x}" y="59" font-size="13" font-weight="700" fill="#111">${esc(l)}</text>`; });
        lines.forEach((l, i) => { const y = 40 + (i + 1) * rowH; out += `<rect x="10" y="${y}" width="${W - 20}" height="${rowH}" fill="#fff" stroke="#111"/><text x="20" y="${y + 19}" font-size="13" fill="#111">${esc(l.food)}</text><text x="300" y="${y + 19}" font-size="13" fill="#111">${esc(qtyTxt(l) || '—')}</text><text x="420" y="${y + 19}" font-size="13" fill="#111">${esc((M[l.moment] || '').replace(/^\S+\s/, ''))}</text>`; });
        const day = K().perDay(lines).map(x => Object.entries(x.units).map(([u, q]) => `${String(Math.round(q * 100) / 100).replace('.', ',')}${u ? ' ' + u : ''} ${x.food.toLowerCase()}`).join(', ')).join(' · ');
        return svgDoc(W, H, `<text x="10" y="26" font-size="16" font-weight="700" fill="#111">${esc(i18n('🥕 Ration · depuis le {dt}', {dt: dFr(r.iso || r.date)}))}</text>${out}${day ? `<text x="10" y="${H - 14}" font-size="12" fill="#111">${esc(i18n('Par jour : {x}.', {x: day}))}</text>` : ''}`);
    }
    function rationDialog(petId, base, {text = ''} = {}) {
        if (RO()) return;
        const lines = text ? K().convertText(text) : (base?.lines || []).map(l => ({...l})), M = K().MOMENTS;
        const row = (l = {}) => `<div class="sp-rrow" data-spl-rrow><input data-k="food" maxlength="120" value="${esc(l.food || '')}" placeholder="${esc(i18n('Foin de pré'))}" aria-label="${esc(i18n('Aliment'))}"><input data-k="qty" maxlength="30" inputmode="decimal" value="${esc(l.qty || '')}" class="${l.qty === '?' ? 'is-ask' : ''}" placeholder="${esc(i18n('Quantité'))}" aria-label="${esc(i18n('Quantité'))}"><input data-k="unit" maxlength="20" value="${esc(l.unit ?? 'kg')}" aria-label="${esc(i18n('Unité'))}"><select data-k="moment" aria-label="${esc(i18n('Moment'))}"><option value="">—</option>${M.map(([k, lb]) => `<option value="${k}" ${k === l.moment ? 'selected' : ''}>${esc(i18n(lb))}</option>`).join('')}</select><button type="button" class="icon-button small" data-spl-rrm aria-label="${esc(i18n('Retirer'))}">×</button></div>`;
        const dlg = ext.openDialog({eyebrow: i18n('🥕 RATION'), title: text ? i18n('Convertir le texte « Alimentation » en ration') : i18n('Changer la ration'), wide: true,
            body: `<div class="sv-form sp-form">${text ? `<div class="sp-oldtext"><span class="pk-lab">${esc(i18n('Le texte d’avant'))}</span><p>${esc(text)}</p></div>` : ''}
                <div class="sv-obs-2"><label>${esc(i18n('Depuis le'))}<input name="date" data-ui-date required value="${esc(frDate(today()))}"></label><label>${esc(i18n('Pourquoi (facultatif)'))}<input name="label" maxlength="160" placeholder="${esc(i18n('Rentrée à l’écurie'))}"></label></div>
                <div class="sp-rhead"><span>${esc(i18n('Aliment'))}</span><span>${esc(i18n('Quantité'))}</span><span>${esc(i18n('Unité'))}</span><span>${esc(i18n('Moment'))}</span></div>
                <div data-spl-rrows>${(lines.length ? lines : [{}]).map(row).join('')}</div><button type="button" class="button small secondary" data-spl-radd>${esc(i18n('＋ Ligne'))}</button>
                ${text ? `<p class="muted">${esc(i18n('Les quantités qui n’étaient pas écrites sont à compléter (« ? »). Le texte d’avant reste dans la fiche, sous la ration.'))}</p>` : `<p class="muted">${esc(i18n('Chaque changement est daté et gardé : l’ancienne ration reste dans l’historique.'))}</p>`}</div>`,
            submitLabel: text ? i18n('Créer la ration (datée du {dt})', {dt: dFr(today())}) : i18n('Enregistrer'),
            onSubmit: async form => {
                const v = new FormData(form), out = [...dlg.querySelectorAll('[data-spl-rrow]')].map(r => Object.fromEntries([...r.querySelectorAll('[data-k]')].map(x => [x.dataset.k, x.value.trim()]))).filter(l => l.food);
                if (!out.length) { toast(i18n('Ajoute au moins un aliment.'), 'error'); return false; }
                await write('ration_save', {pet_id: petId, date: v.get('date'), label: v.get('label'), lines: out, from_text: !!text}); toast(i18n('Ration enregistrée.'), 'success'); reloadFiche();
            }});
        dlg.addEventListener('click', e => { if (e.target.closest('[data-spl-radd]')) dlg.querySelector('[data-spl-rrows]').insertAdjacentHTML('beforeend', row()); const rm = e.target.closest('[data-spl-rrm]'); if (rm) rm.closest('[data-spl-rrow]').remove(); });
    }

    /* ═════════ ⚙️ Réglages des animaux : gestation, seuils, rappel, catégories de dépenses, choix des visites ═════════ */
    ext.suiviPlus.settingsPanel = ws => {
        const cols = ws.querySelector('.h-pp-cols'); if (!cols || ws.querySelector('[data-spl-settings]')) return;
        const p = prefs(), tb = K().gestTable(p.gest), rows = [...K().GESTATION.map(g => g[0]), ...ownSpecies().map(s => s.k)];
        const own = Object.fromEntries(ownSpecies().map(s => [s.k, s]));
        const sec = document.createElement('section'); sec.className = 'maintenance-panel sp-settings'; sec.dataset.splSettings = '1';
        sec.innerHTML = `<h3>${esc(i18n('⚙️ Durées de gestation'))}</h3><div class="data-table-wrap"><table class="data-table sp-gtable"><thead><tr><th>${esc(i18n('Espèce'))}</th><th>${esc(i18n('Moyenne'))}</th><th>${esc(i18n('Fenêtre ±'))}</th></tr></thead><tbody>
            ${rows.map(k => { const g = tb[k] || {mean: '', win: ''}, o = own[k]; return `<tr data-spl-g="${esc(k)}"><td>${esc(o ? `${o.icon} ${o.label}` : `${g.icon} ${i18n(g.label)}`)}</td><td><input type="number" min="5" max="800" inputmode="numeric" data-gm value="${esc(g.mean)}" aria-label="${esc(i18n('Moyenne'))}"> ${esc(i18n('j'))}</td><td><input type="number" min="0" max="120" inputmode="numeric" data-gw value="${esc(g.win)}" aria-label="${esc(i18n('Fenêtre ±'))}"> ${esc(i18n('j'))}</td></tr>`; }).join('')}</tbody></table></div>
            <p class="muted">${esc(i18n('Une espèce ajoutée (🐾 Espèces, ci-dessus) peut recevoir sa durée.'))} <button type="button" class="link-button" data-spl-greset>${esc(i18n('↺ Remettre les durées habituelles'))}</button></p>
            <label>${esc(i18n('🔔 Rappel d’une naissance, par défaut'))}<select data-spl-remind>${REMIND().map(([k, l]) => `<option value="${k}" ${k === p.remind ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            <h3>${esc(i18n('🧬 Seuils de consanguinité'))}</h3><p class="sp-seuils"><label>${esc(i18n('faible sous'))} <input type="number" step="0.001" min="0" max="100" data-spl-t1 value="${p.t1}" inputmode="decimal" data-unit="%"></label> <label>${esc(i18n('moyen jusqu’à'))} <input type="number" step="0.001" min="0" max="100" data-spl-t2 value="${p.t2}" inputmode="decimal" data-unit="%"></label></p>
            <h3>${esc(i18n('💶 Mes catégories de dépenses'))}</h3><p class="muted">${esc(i18n('En plus des cinq : Vétérinaire, Nourriture, Matériel, Assurance, Autre. Montants en euros.'))}</p>
            <div data-spl-cats-list>${p.cats.map(c => `<div class="h-pet-lrow" data-spl-cat="${esc(c.k)}"><input data-spl-catlabel maxlength="40" value="${esc(c.label)}" aria-label="${esc(i18n('Catégorie'))}"><button type="button" class="icon-button small" data-spl-catrm aria-label="${esc(i18n('Retirer'))}">×</button></div>`).join('')}</div>
            <div class="h-pp-add"><input data-spl-catnew maxlength="40" placeholder="${esc(i18n('Nouvelle catégorie (ex. Maréchal-ferrant)'))}"><button type="button" class="button small" data-spl-catadd>${esc(i18n('＋ Catégorie'))}</button></div>
            <h3>${esc(i18n('🐝 Choix des visites de ruche'))}</h3><p class="muted">${esc(i18n('Séparés par des virgules.'))}</p>
            ${['brood', 'reserves', 'mood'].map(k => `<label>${esc({brood: i18n('Couvain'), reserves: i18n('Réserves'), mood: i18n('Humeur')}[k])}<input data-spl-hive="${k}" maxlength="300" value="${esc(p.hive[k].join(', '))}"></label>`).join('')}`;
        cols.appendChild(sec);
        const collect = () => {
            const q = prefs(); q.gest = {};
            sec.querySelectorAll('[data-spl-g]').forEach(r => { const k = r.dataset.splG, m = Number(r.querySelector('[data-gm]').value), w = Number(r.querySelector('[data-gw]').value), d = K().gestTable()[k], o = own[k]; if (!m) return; if (!d || d.mean !== m || d.win !== w) q.gest[k] = {mean: m, win: w || 0, ...(o ? {label: o.label, icon: o.icon} : {})}; });
            q.remind = sec.querySelector('[data-spl-remind]').value; q.t1 = Number(sec.querySelector('[data-spl-t1]').value); q.t2 = Number(sec.querySelector('[data-spl-t2]').value);
            q.cats = [...sec.querySelectorAll('[data-spl-cat]')].map(r => ({k: r.dataset.splCat, label: r.querySelector('[data-spl-catlabel]').value.trim()})).filter(c => c.label);
            q.hive = Object.fromEntries(['brood', 'reserves', 'mood'].map(k => [k, sec.querySelector(`[data-spl-hive="${k}"]`).value.split(',').map(s => s.trim()).filter(Boolean)]));
            savePrefs(q);
        };
        sec.addEventListener('change', e => { e.stopPropagation(); collect(); });
        sec.addEventListener('input', e => e.stopPropagation());
        sec.addEventListener('click', e => {
            if (e.target.closest('[data-spl-greset]')) { const before = localStorage.getItem(SKEY); const q = prefs(); q.gest = {}; savePrefs(q); sec.remove(); ext.suiviPlus.settingsPanel(ws); A().undoToast(i18n('Durées habituelles remises.'), {undo: () => { try { localStorage.setItem(SKEY, before || '{}'); } catch (_) {} ws.querySelector('[data-spl-settings]')?.remove(); ext.suiviPlus.settingsPanel(ws); }}); return; }
            if (e.target.closest('[data-spl-catadd]')) { const inp = sec.querySelector('[data-spl-catnew]'), l = inp.value.trim(); if (!l) return; const k = 'c_' + (l.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'cat') + '_' + Date.now().toString(36).slice(-4); sec.querySelector('[data-spl-cats-list]').insertAdjacentHTML('beforeend', `<div class="h-pet-lrow" data-spl-cat="${esc(k)}"><input data-spl-catlabel maxlength="40" value="${esc(l)}"><button type="button" class="icon-button small" data-spl-catrm aria-label="${esc(i18n('Retirer'))}">×</button></div>`); inp.value = ''; collect(); return; }
            const rm = e.target.closest('[data-spl-catrm]'); if (rm) { const row = rm.closest('[data-spl-cat]'), before = localStorage.getItem(SKEY); row.remove(); collect(); A().undoToast(i18n('Catégorie retirée.'), {undo: () => { try { localStorage.setItem(SKEY, before || '{}'); } catch (_) {} sec.remove(); ext.suiviPlus.settingsPanel(ws); }}); }
        });
    };

    /* ═════════ Les blocs de la page 🐾 Suivi des animaux (et du tableau de bord) ═════════ */
    const WIDGETS = [['sv_expenses', '💶 Dépenses de tous les animaux', '💶', '12', 'Les dépenses de l’année, animal par animal (vétérinaire, nourriture, le reste), et ⤓ l’export CSV.'],
        ['sv_pastures', '🌾 Pâtures et transhumance', '🌾', '12', 'Les parcelles dessinées sur la carte hors ligne, qui est où depuis quand, la rotation, l’estive et sa frise.']];
    function registerWidgets() {
        const app = A(); if (!app?.defaultDashboardBlocks) return;
        WIDGETS.forEach(([k, l, , w, info]) => { if (!app.defaultDashboardBlocks.some(x => x[0] === k)) app.defaultDashboardBlocks.push([k, l]); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = w; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = info; });
    }
    registerWidgets(); document.addEventListener('DOMContentLoaded', registerWidgets, {once: true});
    const wTitle = (w, d) => { const t = String(w?.config?.title || '').trim() || i18n(d); return A().state.module === 'dashboard' ? `🐾 ${t}` : t; };
    ext.dashboard.sv_expenses = {load: () => Promise.resolve(null), render: (index, widget, span) => A().card(index, wTitle(widget, '💶 Dépenses de tous les animaux'), '', holder('w-expenses', 0, ` data-spl-w="${esc(widget.id)}"`), span)};
    ext.dashboard.sv_pastures = {load: () => Promise.resolve(null), render: (index, widget, span) => A().card(index, wTitle(widget, '🌾 Pâtures et transhumance'), '', holder('w-pastures', 0, ` data-spl-w="${esc(widget.id)}"`), span)};

    /* ═════════ Les clics (fiche) ═════════ */
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-spl-layout], [data-spl-born], [data-spl-nolitter], [data-spl-saillie-edit], [data-spl-saillie-new], [data-spl-remind-mode], [data-spl-gest-pick], [data-spl-mating], [data-spl-visit], [data-spl-harvest], [data-spl-treat]');
        if (!t) return;
        e.preventDefault();
        const d = t.dataset, run = p => Promise.resolve(p).catch(err => toast(err.message || String(err), 'error'));
        if (d.splLayout !== undefined) { const f = layouts.get(d.splLayout); if (f) { const [svg, title, cap] = f(); t.closest('dialog')?.close(); run(toLayout(svg, title, cap)); } return; }
        if (d.splBorn) return run(bornDialog(Number(d.splBorn)));
        if (d.splNolitter) return run(noLitter(Number(d.splNolitter)));
        if (d.splSaillieEdit) return run(saillieDialog(Number(d.splSaillieEdit), {edit: true}));
        if (d.splSaillieNew) return run(saillieDialog(Number(d.splSaillieNew), {edit: false}));
        if (d.splRemindMode) return run(remindMenu(t, Number(d.splRemindMode)));
        if (d.splGestPick) return run(editPet(Number(d.splPet), data => { const p = K().pendingSaillie(data.events); if (!p) return false; data.events[p.i].gest = d.splGestPick; }).then(reloadFiche));
        if (d.splMating) return run(openMating(Number(d.splMating)));
        if (d.splVisit) return run(visitDialog(Number(d.splVisit)));
        if (d.splHarvest) return run(harvestDialog(Number(d.splHarvest)));
        if (d.splTreat) return run(treatDialog(Number(d.splTreat)));
    });
    Object.assign(ext.suiviPlus, {prefs, savePrefs, saillieDialog, bornDialog, openMating, expenseDialog, visitDialog, rationDialog, parcelDialog, toLayout, queueFill});
})();
