/* LCNDA — 📒 Fiches : 🖨 la mise en page à l'impression, 📕 la page de garde, 8 modèles de plus, et Réglages → « 📒 Fiches : impression ».
 *  🖨 Mise en page (par fiche, sinon celle des Réglages) : papier A4, A5 ou Lettre, sens, marges, texte d'en-tête et de pied de page,
 *     numéros de page. Rangée dans la fiche (data_json.print, lib/fiches_plus.php : fp_print_clean) ; la mise en page par défaut :
 *     localStorage « genealogie-fiches-impression » (dans « 💾 Réglages enregistrés » et dans les réglages du site).
 *  📕 Page de garde (facultative) : titre, sous-titre, photo, auteur, date, un style parmi quatre, une couleur (UI.colorField).
 *     À l'écran en haut de la fiche ; à l'impression, toute seule sur la première page. data_json.garde (fp_garde_clean, fp_garde_fix).
 *  ¹ Un renvoi [^1] dans un texte mène à la note du bloc « Notes de bas de page » (heritage-fiches-plus.js).
 *  Chaque geste : « ↶ Annuler » ; jamais de question avant. En consultation : rien ne se modifie.
 *  Essais : tests/test-fiches-plus.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const I = () => ext.fichesInternals || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk'); // mode consultation (comme heritage-fiches.js)
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;

    /* ═════════ 🖨 la mise en page ═════════ */
    const KEY = 'genealogie-fiches-impression', PKEY = 'genealogie-fiches-impression-presets';
    const PAPERS = ['A4', 'A5', 'Lettre'], MM = {A4: [210, 297], A5: [148, 210], Lettre: [216, 279]};
    const BASE = {paper: 'A4', orientation: 'portrait', margin: 12, head: '', foot: '', nums: true};
    const clean = v => { const o = obj(v); return {paper: PAPERS.includes(o.paper) ? o.paper : 'A4', orientation: o.orientation === 'landscape' ? 'landscape' : 'portrait',
        margin: Math.max(5, Math.min(40, Math.round(Number(o.margin ?? 12)) || 12)), head: String(o.head || '').slice(0, 120), foot: String(o.foot || '').slice(0, 120), nums: o.nums !== false}; };
    const readDef = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? clean(v) : {...BASE}; } catch (_) { return {...BASE}; } };
    const writeDef = v => { try { localStorage.setItem(KEY, JSON.stringify(clean(v))); } catch (_) {} };
    const hasDef = () => { try { return localStorage.getItem(KEY) !== null; } catch (_) { return false; } };
    const own = c => Object.keys(obj(c?.print)).length > 0;
    /** la mise en page qui s'applique à cette fiche : la sienne, sinon celle des Réglages */
    const printOf = c => (own(c) ? clean(c.print) : readDef());
    const cssStr = s => `"${String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ')}"`;
    const fmtLabel = p => `${p.paper} ${p.orientation === 'landscape' ? T('paysage') : T('portrait')} · ${T('marges {n} mm', {n: p.margin})}`;
    /** le CSS de l'impression : en-tête, pied de page et numéros dans les marges de la feuille (rien sur la page de garde) */
    function printCss(c, p) {
        const g = gardeOn(c), box = (where, txt) => (txt ? `@${where}{content:${txt};font:10px Georgia,serif;color:#444}` : '');
        const num = p.nums ? 'counter(page) " / " counter(pages)' : '';
        const rules = box('top-center', p.head ? cssStr(p.head) : '') + box('bottom-left', p.foot ? cssStr(p.foot) : '') + box('bottom-right', num);
        return `${rules ? `@page{${rules}}` : ''}${g && rules ? '@page:first{@top-center{content:none}@bottom-left{content:none}@bottom-right{content:none}}' : ''}`
            + '.kf-ph,.kf-pf{display:none;font:11px Georgia,serif;color:#555;border-color:#999}.kf-ph{border-bottom:1px solid;margin-bottom:8px;padding-bottom:3px}.kf-pf{border-top:1px solid;margin-top:12px;padding-top:3px;display:none}'
            + '@media screen{.kf-ph,.kf-pf{display:flex;justify-content:space-between;gap:8px}}'
            + 'sup.kf-ref a{text-decoration:none}';
    }
    /** à l'écran (aperçu) : l'en-tête et le pied de page en clair, puisque les marges de la feuille ne se voient qu'imprimées */
    const printHead = p => (p.head ? `<div class="kf-ph"><span>${esc(p.head)}</span></div>` : '');
    const printFoot = p => (p.foot || p.nums ? `<div class="kf-pf"><span>${esc(p.foot)}</span><span>${p.nums ? esc(T('Page n / N')) : ''}</span></div>` : '');

    /* ═════════ 📕 la page de garde ═════════ */
    const STYLES = [['classique', '🏛', 'Classique'], ['moderne', '◼', 'Moderne'], ['ancien', '📜', 'Ancien'], ['sobre', '▫', 'Sobre']];
    const gardeOn = c => !!obj(c?.garde).on;
    const gardeTxt = c => { const g = obj(c?.garde); return {title: g.title || c?.title || '', sub: g.sub ?? '', author: g.author || '', date: g.date || '', style: STYLES.some(s => s[0] === g.style) ? g.style : 'classique', f: g.f || '', color: /^#[0-9a-f]{6}$/i.test(g.color || '') ? g.color : ''}; };
    const gardeInner = (c, abs) => { const g = gardeTxt(c);
        return `${g.f ? `<img class="kf-g-img" src="${esc(abs(mediaSrc(g.f)))}" alt="">` : ''}<div class="kf-g-txt"><div class="kf-g-title">${esc(g.title)}</div>${g.sub ? `<div class="kf-g-sub">${esc(g.sub)}</div>` : ''}
            ${g.author || g.date ? `<div class="kf-g-by">${g.author ? `<span>${esc(g.author)}</span>` : ''}${g.author && g.date ? ' · ' : ''}${g.date ? `<span>${esc(g.date)}</span>` : ''}</div>` : ''}</div>`; };
    /** à l'écran, en haut de la fiche */
    function gardeHtml(c, o = {}) {
        if (!gardeOn(c)) return '';
        const g = gardeTxt(c);
        return `<section class="kf-garde kf-g-${g.style}" data-kf-garde${g.color ? ` style="--kf-g:${esc(g.color)}"` : ''} aria-label="${esc(T('Page de garde'))}">${gardeInner(c, u => u)}
            ${o.ro || kiosk() ? '' : `<button type="button" class="icon-button small kf-g-edit" data-fi-garde title="${esc(T('📕 Page de garde…'))}" aria-label="${esc(T('📕 Page de garde…'))}">✎</button>`}</section>`;
    }
    const GARDE_CSS = '.kf-gp{display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;box-sizing:border-box;break-after:page;page-break-after:always;overflow:hidden;padding:10mm;border:0}'
        + '.kf-gp .kf-g-img{max-width:80%;max-height:55%;object-fit:contain;margin:0 auto 10mm}.kf-gp .kf-g-title{font-size:30pt;line-height:1.15;font-weight:700}.kf-gp .kf-g-sub{font-size:15pt;margin-top:4mm;font-style:italic}.kf-gp .kf-g-by{margin-top:12mm;font-size:12pt}'
        + '.kf-gp.kf-g-classique{border:3px double var(--kf-g,#111);font-family:Georgia,serif}.kf-gp.kf-g-moderne{font-family:system-ui,sans-serif;align-items:flex-start;text-align:left;border-left:14mm solid var(--kf-g,#055dff)}.kf-gp.kf-g-moderne .kf-g-title{text-transform:uppercase;letter-spacing:.04em}'
        + '.kf-gp.kf-g-ancien{background:#f6efdf;border:2px solid var(--kf-g,#7a5a2a);font-family:Georgia,serif;color:#3b2a12}.kf-gp.kf-g-ancien .kf-g-title{font-variant:small-caps}.kf-gp.kf-g-ancien .kf-g-img{filter:sepia(.5)}'
        + '.kf-gp.kf-g-sobre{font-family:Georgia,serif}.kf-gp.kf-g-sobre .kf-g-title{font-weight:400;border-bottom:1px solid var(--kf-g,#111);padding-bottom:3mm}';
    /** à l'impression : toute seule sur la première page (sa hauteur : la feuille moins les marges) */
    function gardePrint(c, choix, p) {
        if (!gardeOn(c)) return '';
        const g = gardeTxt(c), hMm = (choix?.pageMm?.[1] || MM[p.paper][p.orientation === 'landscape' ? 0 : 1]) - 2 * p.margin - 3;
        return `<section class="kf-gp kf-g-${g.style}" style="height:${Math.max(60, Math.round(hMm))}mm${g.color ? `;--kf-g:${esc(g.color)}` : ''}">${gardeInner(c, u => new URL(u, location.href).href)}</section>`;
    }

    /* ═════════ les gestes, chacun avec « ↶ Annuler » ═════════ */
    const same = c => { const now = I().cur?.(); return now && Number(now.id) === Number(c.id) ? now : null; };
    async function apply(c, field, value, msg, extraUndo = null) {
        const before = JSON.parse(JSON.stringify(c[field] || {})), after = JSON.parse(JSON.stringify(value || {}));
        const put = async (v, more) => { const now = same(c); if (!now) return toast(T('Ouvre la fiche « {t} » pour annuler.', {t: c.title}), 'error'); now[field] = JSON.parse(JSON.stringify(v)); more?.(); await I().save?.(); I().redraw?.(); };
        c[field] = after; if (!await I().save?.()) { c[field] = before; return; }
        I().redraw?.();
        A().undoToast?.(msg, {undo: () => put(before, extraUndo?.undo), redo: () => put(after, extraUndo?.redo)});
    }
    const seg = (name, items, val) => `<div class="kf-seg" role="radiogroup">${items.map(([v, l]) => `<label class="kf-segi"><input type="radio" name="${name}" value="${esc(v)}"${String(v) === String(val) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
    const printForm = p => `<div class="kf-pform">
            <div class="kf-prow"><span class="kf-plab">${esc(T('Papier'))}</span>${seg('paper', PAPERS.map(x => [x, x]), p.paper)}</div>
            <div class="kf-prow"><span class="kf-plab">${esc(T('Sens'))}</span>${seg('orientation', [['portrait', T('Portrait')], ['landscape', T('Paysage')]], p.orientation)}</div>
            <label class="kf-prow"><span class="kf-plab">${esc(T('Marges (mm)'))}</span><input type="number" name="margin" min="5" max="40" step="1" value="${p.margin}"></label>
            <label class="kf-prow kf-pwide"><span class="kf-plab">${esc(T('En-tête'))}</span><input name="head" maxlength="120" value="${esc(p.head)}" placeholder="${esc(T('Famille MAZAUD — 2026'))}"></label>
            <label class="kf-prow kf-pwide"><span class="kf-plab">${esc(T('Pied de page'))}</span><input name="foot" maxlength="120" value="${esc(p.foot)}"></label>
            <label class="checkbox-line"><input type="checkbox" name="nums"${p.nums ? ' checked' : ''}> ${esc(T('Numéros de page (1 / 12)'))}</label></div>`;
    const formPrint = f => clean({paper: f.querySelector('[name=paper]:checked')?.value, orientation: f.querySelector('[name=orientation]:checked')?.value, margin: f.elements.margin.value, head: f.elements.head.value, foot: f.elements.foot.value, nums: f.elements.nums.checked});

    /** 🖨 « Mise en page à l'impression… » d'une fiche */
    function printDialog(c) {
        if (!c || kiosk()) return;
        const p = printOf(c);
        ext.openDialog({eyebrow: T('FICHE'), title: T('🖨 Mise en page à l’impression'), submitLabel: T('Enregistrer'),
            body: `<div class="kf-pdlg" data-kf-pdlg>${seg('which', [['def', T('Celle des Réglages')], ['own', T('Propre à cette fiche')]], own(c) ? 'own' : 'def')}
                <p class="muted small" data-kf-pdef>${esc(T('Réglages → « 📒 Fiches : impression » : {f}', {f: fmtLabel(readDef())}))}</p>
                <div data-kf-pown>${printForm(p)}<label class="checkbox-line"><input type="checkbox" name="asdef"> ${esc(T('En faire aussi la mise en page par défaut'))}</label></div></div>`,
            onOpen: d => {
                const sync = () => { const ownOn = d.querySelector('[name=which]:checked')?.value === 'own', box = d.querySelector('[data-kf-pown]'); box.querySelectorAll('input').forEach(i => { i.disabled = !ownOn; }); box.classList.toggle('is-off', !ownOn); };
                d.addEventListener('change', e => { if (e.target.name === 'which') sync(); }); sync();
            },
            onSubmit: async form => {
                const ownOn = form.querySelector('[name=which]:checked')?.value === 'own', v = formPrint(form), asDef = ownOn && form.elements.asdef.checked;
                let oldDef = null; try { oldDef = localStorage.getItem(KEY); } catch (_) {}
                if (asDef) writeDef(v);
                const back = {undo: () => { try { if (oldDef == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, oldDef); } catch (_) {} }, redo: () => writeDef(v)};
                await apply(c, 'print', ownOn ? v : {}, ownOn ? T('Mise en page de la fiche : {f}', {f: fmtLabel(v)}) : T('La fiche reprend la mise en page des Réglages'), asDef ? back : null);
            }});
    }
    /** 📕 « Page de garde… » */
    function gardeDialog(c) {
        if (!c || kiosk()) return;
        const g = {...gardeTxt(c), ...obj(c.garde)}; let mid = Number(g.mid) || 0, f = g.f || '';
        const photo = () => (f ? `<img src="${esc(mediaSrc(f))}" alt="" class="kf-g-thumb"> <button type="button" class="button small secondary" data-kf-gphoto-del>✕ ${esc(T('Retirer la photo'))}</button>` : '');
        ext.openDialog({eyebrow: T('FICHE'), title: T('📕 Page de garde'), wide: true, submitLabel: T('Enregistrer'),
            body: `<div class="kf-gdlg"><label class="checkbox-line"><input type="checkbox" name="on"${obj(c.garde).on ? ' checked' : ''}> ${esc(T('Une page de garde pour cette fiche'))}</label>
                <div class="form-grid"><label class="span-2">${esc(T('Titre'))}<input name="title" maxlength="200" value="${esc(obj(c.garde).title || '')}" placeholder="${esc(c.title)}"></label>
                <label class="span-2">${esc(T('Sous-titre'))}<input name="sub" maxlength="300" value="${esc(obj(c.garde).sub || '')}"></label>
                <label>${esc(T('Auteur'))}<input name="author" maxlength="120" value="${esc(g.author)}"></label><label>${esc(T('Date'))}<input name="date" maxlength="60" value="${esc(g.date)}" placeholder="${esc(new Date().toLocaleDateString(document.documentElement.lang || 'fr-FR', {year: 'numeric', month: 'long'}))}"></label></div>
                <div class="kf-prow"><span class="kf-plab">${esc(T('Style'))}</span>${seg('style', STYLES.map(s => [s[0], `${s[1]} ${T(s[2])}`]), g.style)}</div>
                <div class="kf-prow"><span class="kf-plab">${esc(T('Couleur'))}</span><span data-kf-gcolor></span></div>
                <div class="kf-prow"><span class="kf-plab">${esc(T('Photo'))}</span><button type="button" class="button small secondary" data-kf-gphoto>🖼 ${esc(T('Choisir une photo…'))}</button><span data-kf-gph>${photo()}</span></div></div>`,
            onOpen: d => {
                const slot = d.querySelector('[data-kf-gcolor]'); if (UI().colorField) slot.appendChild(UI().colorField({name: 'color', value: g.color || '', allowNone: true, compact: true}));
                d.addEventListener('click', async e => {
                    if (e.target.closest('[data-kf-gphoto-del]')) { e.preventDefault(); mid = 0; f = ''; d.querySelector('[data-kf-gph]').innerHTML = photo(); return; }
                    if (!e.target.closest('[data-kf-gphoto]')) return; e.preventDefault();
                    const pick = window.LCNDA_PICKER?.openMediaPicker || A().openMediaPicker; if (!pick) return;
                    const m = await pick({types: ['image'], title: T('Photo de la page de garde'), multiple: false}); const one = Array.isArray(m) ? m[0] : m;
                    if (!one || !Number(one.id)) return; mid = Number(one.id); f = String(one.filename || ''); d.querySelector('[data-kf-gph]').innerHTML = photo();
                });
            },
            onSubmit: async form => {
                const fd = form.elements, col = String(fd.color?.value || '');
                const v = {on: fd.on.checked, title: fd.title.value.trim(), sub: fd.sub.value.trim(), author: fd.author.value.trim(), date: fd.date.value.trim(), style: form.querySelector('[name=style]:checked')?.value || 'classique', mid, f, ...(/^#[0-9a-f]{6}$/i.test(col) ? {color: col} : {})};
                await apply(c, 'garde', v, v.on ? T('Page de garde enregistrée') : T('Page de garde retirée'));
            }});
    }

    /* ═════════ 🗂 8 modèles de plus (« Nouvelle fiche » → « Partir de ») ═════════ */
    const kit = (kind, width = '12', extra = {}) => { const L = ext.blocsCommuns; if (!L?.KINDS?.[kind]) return null; return {type: 'kit', title: '', width, kit: {kind, title: '', icon: '', ...L.fresh(kind), ...extra}}; };
    const text = (title, width, t = '') => ({type: 'text', title: T(title), width, text: T(t)});
    const TPL = [
        ['🍲', 'Recettes de famille', 'Les plats de la famille, qui les faisait et d’où ils viennent', () => [text('Autour de la table', '12', 'Les repas de famille, les jours de fête…'), kit('recipe', '12'), kit('recipe', '12'), kit('didyk', '6'), {type: 'people', title: T('Qui cuisinait'), width: '6', ids: []}]],
        ['🏺', 'Objet transmis', 'Un objet de famille, de main en main', () => [kit('heirloom', '12'), text('Ce qu’il raconte', '6'), kit('didyk', '6'), kit('fnote', '12')]],
        ['✉️', 'Correspondance', 'Des lettres de famille, transcrites', () => [text('Les correspondants', '12'), kit('letter', '12'), kit('letter', '12'), {type: 'people', title: T('Qui écrit à qui'), width: '6', ids: []}, kit('fnote', '6')]],
        ['🔢', 'Portrait en chiffres', 'Une vie en quelques grands nombres', () => [kit('keyfig', '12'), kit('ftree', '12'), kit('didyk', '6'), text('Ce que disent les chiffres', '6')]],
        ['🌍', 'Une vie dans l’Histoire', 'Sa vie à côté des grands événements', () => [text('En bref', '12'), kit('worldtl', '12'), kit('fmap', '12'), kit('fnote', '12')]],
        ['🏘️', 'Lieu de famille', 'Un village ou une maison de famille', () => [text(T('Présentation', {ctx: 'texte'}), '8'), kit('keyfig', '4', {mode: 'place'}), kit('fmap', '12'), {type: 'images', title: T('Photos'), width: '6', layout: 'grid'}, kit('didyk', '6')]],
        ['🎧', 'Album sonore', 'Des voix, des chansons, des films de famille', () => [text(T('Présentation', {ctx: 'texte'}), '12'), kit('avmedia', '6'), kit('avmedia', '6'), kit('avmedia', '12', {mt: 'video'}), kit('fnote', '12')]],
        ['📕', 'Livret imprimé', 'Un petit livret A5 à imprimer, avec page de garde', () => [text('Avant-propos', '12'), kit('ftree', '12'), kit('pbreak', '12'), kit('keyfig', '12'), kit('worldtl', '12'), kit('pbreak', '12'), kit('fnote', '12')],
            {print: {paper: 'A5', orientation: 'portrait', margin: 12, head: '', foot: '', nums: true}, garde: {on: true, title: '', sub: '', author: '', date: '', style: 'classique', mid: 0}}],
    ];
    const templates = () => TPL.map(([icon, name, subtitle, blocks, more]) => ({icon, name: T(name), subtitle: T(subtitle), blocks: blocks().filter(Boolean), ...(more || {}), plus: true}));

    /* ═════════ ¹ un renvoi [^1] → la note ═════════ */
    document.addEventListener('click', e => {
        const a = e.target.closest?.('[data-kf-ref]'); if (!a) return;
        e.preventDefault();
        const n = a.dataset.kfRef, root = a.closest('#workspace, .enq-page, main') || document;
        const li = root.querySelector(`[data-kf-fn="${CSS.escape(n)}"]`) || document.querySelector(`[data-kf-fn="${CSS.escape(n)}"]`);
        if (!li) return toast(T('Pas de note n° {n} dans le bloc « Notes de bas de page ».', {n}), 'error');
        li.scrollIntoView({block: 'center', behavior: 'smooth'}); li.classList.add('is-flash'); setTimeout(() => li.classList.remove('is-flash'), 1600);
    });

    /* ═════════ ⚙️ Réglages → 🛠️ Outils → « 📒 Fiches : impression » ═════════ */
    const TAB = ['fiches_prefs', '25h', '📒 Fiches : impression'];
    function register() { const app = A(); if (!Array.isArray(app?.defaultMaintenanceTabs)) return false; if (!app.defaultMaintenanceTabs.some(x => x[0] === TAB[0])) app.defaultMaintenanceTabs.push(TAB); return true; }
    if (!register()) document.addEventListener('DOMContentLoaded', () => { if (!register()) setTimeout(register, 500); });
    ext.maintenance = ext.maintenance || {};
    const readPresets = () => { try { const v = JSON.parse(localStorage.getItem(PKEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && typeof x.name === 'string') : []; } catch (_) { return []; } };
    const writePresets = l => { try { localStorage.setItem(PKEY, JSON.stringify(l)); } catch (_) { throw new Error(T('Plus de place pour enregistrer ce réglage.')); } };
    ext.maintenance[TAB[0]] = () => {
        const host = document.getElementById('workspace'); if (!host) return;
        const head = UI().pageHeader ? UI().pageHeader({where: T('Réglages · Outils'), icon: '📒', title: T('Fiches : impression'), help: esc(T('La mise en page de toutes les fiches qui n’ont pas la leur (« ⋯ » → « 🖨 Mise en page à l’impression… » dans une fiche).'))}) : `<h2>📒 ${esc(T('Fiches : impression'))}</h2>`;
        let drawing = false; // redessiner retire le champ qui a la main : le navigateur y envoie un « change » qu'on ne doit pas enregistrer
        const draw = () => {
            drawing = true; try { document.activeElement?.closest?.('[data-kf-pf]') && document.activeElement.blur(); } catch (_) {}
            host.innerHTML = `<section class="page kf-prefs" data-kf-prefs>${head}<section class="maintenance-panel"><form data-kf-pf novalidate>${printForm(readDef())}</form>
                <p class="muted small" data-kf-psum>${esc(fmtLabel(readDef()))}</p><div data-kf-pslot></div>
                <p><button type="button" class="button small secondary" data-kf-preset0>↺ ${esc(T('Revenir à la mise en page d’origine'))}</button></p></section></section>`;
            const form = host.querySelector('[data-kf-pf]');
            const set = (v, msg) => JSON.stringify(clean(v)) === JSON.stringify(readDef()) && hasDef() ? null : A().undoLocalChange ? A().undoLocalChange(msg, [KEY], () => writeDef(v), () => { if (host.querySelector('[data-kf-prefs]')) draw(); }) : (writeDef(v), toast(msg));
            drawing = false;
            form.addEventListener('change', () => { if (drawing || !form.isConnected) return; const v = formPrint(form); set(v, T('Mise en page des fiches : {f}', {f: fmtLabel(v)})); host.querySelector('[data-kf-psum]').textContent = fmtLabel(v); });
            form.addEventListener('submit', e => e.preventDefault());
            host.querySelector('[data-kf-preset0]').addEventListener('click', () => set(BASE, T('Mise en page des fiches remise d’origine')));
            const slot = host.querySelector('[data-kf-pslot]');
            if (UI().presetsFrame) slot.replaceWith(UI().presetsFrame({id: 'fiches-impression', what: T('cette mise en page'),
                list: () => readPresets().map(x => ({name: x.name, date: x.date || ''})),
                apply: i => { const x = readPresets()[i]; if (!x) return false; set(x.v, T('Mise en page « {nm} » appliquée', {nm: x.name})); },
                save: name => { const l = readPresets().filter(x => x.name !== name); l.push({name, date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), v: readDef()}); writePresets(l); },
                replace: i => { const l = readPresets(); if (!l[i]) return false; l[i].v = readDef(); writePresets(l); },
                rename: (i, name) => { const l = readPresets(); if (!l[i]) return false; l[i].name = name; writePresets(l); },
                remove: i => { const l = readPresets(), x = l[i]; if (!x) return false; A().undoLocalChange ? A().undoLocalChange(T('Mise en page « {nm} » supprimée', {nm: x.name}), [PKEY], () => writePresets(l.filter((_, k) => k !== i)), () => draw()) : writePresets(l.filter((_, k) => k !== i)); }}));
        };
        draw();
    };

    ext.fichesPlus2 = {printOf, printCss, printHead, printFoot, gardeHtml, gardePrint, GARDE_CSS, printDialog, gardeDialog, templates, readDef, KEY, PAPERS, clean};
})();
