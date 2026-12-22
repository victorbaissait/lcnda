/* LCNDA — 🚪 Écran d'ouverture (maquette docs/design/reglages-noms-dates-theme.html, partie 4).
 * Réglages → 🧭 Navigation → « Menus, colonne et listes » → onglet « Ouverture ».
 *   « Là où j'en étais » (au départ, comme avant) ou « Toujours sur : » tableau de bord, ma fiche (la personne de départ ⭐),
 *   l'arbre, la carte, une fiche précise…, un onglet de « Mes onglets »…
 * Rangé dans genealogie-start-screen (suit la base, comme les autres réglages) ; lu au démarrage par chooseInitialRoute (app.js).
 * Un lien direct (favori, QR code, adresse avec #…) ouvre toujours sa page. Consultation (kiosque) et invités : comme avant.
 * Aucun script en ligne ni attribut on… (CSP) : tout passe par addEventListener.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-start-screen';
    const TARGETS = [['dashboard', '📊 Tableau de bord'], ['me', '👤 Ma fiche'], ['tree', '🌳 L’arbre'], ['map', '🗺 La carte'], ['person', '📝 Une fiche précise…'], ['tab', '⭐ Un onglet de « Mes onglets »…']];
    const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const clean = v => {
        const o = {mode: v.mode === 'fixed' ? 'fixed' : 'last', target: TARGETS.some(t => t[0] === v.target) ? v.target : 'dashboard'};
        const id = Number(v.person?.id) || 0; if (id) o.person = {id, name: String(v.person.name || '').slice(0, 160)};
        if (typeof v.tab === 'string' && /^ct_[a-z0-9]{4,24}$/.test(v.tab)) o.tab = v.tab;
        return o;
    };
    const tabs = () => (A().customTabs?.() || []).filter(t => t.kind !== 'screen');
    const startId = () => Number(A().state?.bootstrap?.startPersonId) || 0;
    const names = new Map(); // id → nom (jamais « Personne #id » : relu par ensurePersonName)
    async function nameOf(id, known = '') {
        if (!id) return '';
        if (known && !/^(#\d+|Fiche n°\s*\d+|…|Personne #?\d+)$/.test(known)) return known;
        if (names.has(id)) return names.get(id);
        try { const p = await A().ensurePersonName?.(id); const n = p ? A().personName?.(p) : ''; if (n) { names.set(id, n); return n; } } catch (_) {}
        return '';
    }

    function previewHtml(v, nm) {
        if (v.mode !== 'fixed') return esc(T('📍 La page où tu étais en quittant l’app'));
        const b = n => `<b>${esc(n)}</b>`;
        if (String(v.target).startsWith('u:')) { const o = usageOpts().find(([k]) => 'u:' + k === v.target); return esc(o ? T(o[1]) : v.target.slice(2)); }
        switch (v.target) {
            case 'me': return startId() ? T('👤 La fiche de {nm} (ta personne de départ ⭐)', {nm: b(nm.start || T('ta personne de départ'))}) : esc(T('👤 Ta fiche : choisis d’abord ta personne de départ ⭐ (sinon, le tableau de bord)'));
            case 'tree': return startId() ? T('🌳 L’arbre de {nm}, centré sur cette personne', {nm: b(nm.start || T('ta personne de départ'))}) : esc(T('🌳 L’arbre, sur la dernière fiche ouverte'));
            case 'map': return esc(T('🗺 La carte'));
            case 'person': return v.person ? T('📝 La fiche de {nm}', {nm: b(nm.person || T('la fiche choisie'))}) : esc(T('📝 Choisis la fiche (sinon, la dernière page)'));
            case 'tab': { const t = tabs().find(x => x.id === v.tab); return t ? T('⭐ L’onglet « {nm} »', {nm: esc(`${t.icon ? t.icon + ' ' : ''}${t.name || T('Mon onglet')}`)}) : esc(T('⭐ Choisis l’onglet (sinon, la dernière page)')); }
            default: return esc(T('📊 Le tableau de bord'));
        }
    }
    /* 🚪 un seul écran d’ouverture (maquette docs/design/look-navigation-bilan.html, présentation A) : « Premier écran à l’ouverture » (🧭 Usage de l’app,
       genealogie-usage.start, app-premier.js) rejoint ce cadre ; ses choix (le premier écran de chaque usage allumé) sont ici, sous la forme « u:… ».
       Un seul des deux réglages est gardé à la fois : jamais deux réglages qui se contredisent. */
    const regA = () => !!A().reglagesA?.();
    const PL = () => ext.premierLancement || null;
    const usageOpts = () => (regA() && PL()?.startOptions ? PL().startOptions() : []);
    const usageChoice = () => { const c = PL()?.startChoice?.() || 'last'; return c === 'last' ? '' : c; };
    function panelHtml() {
        const v0 = clean(read()), uc = !v0.mode || v0.mode !== 'fixed' ? usageChoice() : '';
        const v = uc ? {...v0, mode: 'fixed', target: uc === 'dashboard' ? 'dashboard' : 'u:' + uc} : v0, fixed = v.mode === 'fixed', ts = tabs();
        const uo = usageOpts();
        const pm = (y, n) => `<span class="lc-tf-pm"><span class="is-y">${esc(T(y))}</span> · <span class="is-n">${esc(T(n))}</span></span>`;
        const opts = TARGETS.map(([k, l]) => `<option value="${k}" ${v.target === k ? 'selected' : ''} ${k === 'tab' && !ts.length ? 'disabled' : ''}>${esc(T(l))}${k === 'tab' && !ts.length ? ' ' + esc(T('(aucun onglet à toi pour l’instant)')) : ''}</option>`).join('')
            + uo.filter(([k]) => !/^ct_/.test(k) || !ts.some(t => t.id === k)).map(([k, l]) => `<option value="u:${esc(k)}" ${v.target === 'u:' + k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')
            + (String(v.target).startsWith('u:') && !uo.some(([k]) => 'u:' + k === v.target) ? `<option value="${esc(v.target)}" selected>${esc(v.target.slice(2))}</option>` : '');
        let extra = '';
        if (fixed && v.target === 'person') extra = `<div class="lc-ss-extra"><span data-ss-person-name>${v.person ? '' : esc(T('Aucune fiche choisie.'))}</span><button type="button" class="button small secondary" data-ss-pick>${esc(v.person ? T('Changer de fiche…') : T('Choisir la fiche…'))}</button></div>`;
        if (fixed && v.target === 'tab' && ts.length) extra = `<div class="lc-ss-extra"><label>${esc(T('Onglet'))} <select data-ss-tab>${ts.map(t => `<option value="${esc(t.id)}" ${t.id === v.tab ? 'selected' : ''}>${esc(`${t.icon ? t.icon + ' ' : ''}${t.name || T('Mon onglet')}`)}</option>`).join('')}</select></label></div>`;
        const A_ = regA(), plx = PL();
        return `<section class="person-block-config lc-start-screen" id="lc-start-screen"><header><span class="eyebrow">${esc(T('OUVERTURE'))}</span><h3>${esc(T('🚪 Écran d’ouverture'))}${A_ ? ` <span class="lnv-tag is-fus">${esc(T('Fusionné'))}</span>` : ''}</h3><p>${esc(T('La page qui s’ouvre quand tu lances l’app. Un lien direct (un favori, un QR code) ouvre toujours sa page, quel que soit ce réglage.'))}</p>
            ${A_ ? `<p class="lnv-why">${esc(T('Il y avait deux réglages séparés qui pouvaient se contredire : « Premier écran à l’ouverture » (onglet Menu) et « Écran d’ouverture » (ici). Il n’en reste qu’un, avec tous les choix des deux.'))}</p>` : ''}</header>
            <div class="maintenance-panel"><div class="lc-ss-grid"><div role="radiogroup" aria-label="${esc(T('Écran d’ouverture'))}">
                <label class="lc-tf-o"><input type="radio" name="lc_start_mode" value="last" ${fixed ? '' : 'checked'}><span><b>${esc(T('Là où j’en étais'))}</b> ${esc(T('(comme aujourd’hui)'))}${pm('✓ tu reprends tout de suite', '✗ parfois une page oubliée')}</span></label>
                <label class="lc-tf-o lc-ss-choice"><input type="radio" name="lc_start_mode" value="fixed" ${fixed ? 'checked' : ''}><span><b>${esc(T('Toujours sur :'))}</b> <select data-ss-target aria-label="${esc(T('Écran d’ouverture'))}">${opts}</select>${pm('✓ toujours le même point de départ', '✗ un clic de plus pour reprendre')}</span></label>
                ${extra}
                <p class="muted lc-ss-note">${esc(T('En mode consultation et pour les appareils invités, rien ne change : ils rouvrent comme avant.'))}</p></div>
                <div class="lc-ss-prev"><div class="t">${esc(T('À l’ouverture'))}</div><div class="p" data-ss-prev>${previewHtml(v, {})}</div></div></div>
            ${A_ && plx ? `<h4 class="lc-ss-again">${esc(T('Recommencer'))} <span class="lnv-tag is-mov">${esc(T('Déplacé ici'))}</span></h4><div class="page-actions action-zone"><button type="button" class="button small secondary" data-ss-reopen>${esc(T('🧭 Revoir le premier lancement'))}</button>${plx.isExample?.() ? '' : `<button type="button" class="button small secondary" data-ss-example>${esc(T('🧪 Essayer avec une base d’exemple'))}</button>`}</div>` : ''}</div></section>`;
    }
    /** les noms (personne de départ, fiche choisie) arrivent après : jamais « Personne #id » en attendant */
    async function fillNames(box) {
        const v = clean(read()); if (!box || v.mode !== 'fixed') return;
        const nm = {};
        if (['me', 'tree'].includes(v.target) && startId()) nm.start = await nameOf(startId());
        if (v.target === 'person' && v.person) { nm.person = await nameOf(v.person.id, v.person.name); const s = box.querySelector('[data-ss-person-name]'); if (s) s.innerHTML = T('Fiche : {nm}', {nm: `<b>${esc(nm.person || T('la fiche choisie'))}</b>`}); }
        const p = box.querySelector('[data-ss-prev]'); if (p && box.isConnected) p.innerHTML = previewHtml(v, nm);
    }
    function redraw() {
        const old = document.getElementById('lc-start-screen'); if (!old) return;
        const focused = document.activeElement && old.contains(document.activeElement) ? (document.activeElement.matches('[data-ss-target]') ? '[data-ss-target]' : document.activeElement.matches('[data-ss-tab]') ? '[data-ss-tab]' : document.activeElement.matches('[data-ss-pick]') ? '[data-ss-pick]' : `[name="lc_start_mode"][value="${document.activeElement.value}"]`) : '';
        // le cadre reste le même (les onglets des Réglages le tiennent) : seul son contenu est redessiné
        const tmp = document.createElement('div'); tmp.innerHTML = panelHtml();
        old.replaceChildren(...tmp.firstElementChild.childNodes);
        const box = old;
        if (focused) box.querySelector(focused)?.focus();
        fillNames(box);
    }
    const MSG = {dashboard: '🚪 L’app s’ouvrira sur le tableau de bord', me: '🚪 L’app s’ouvrira sur ta fiche', tree: '🚪 L’app s’ouvrira sur l’arbre', map: '🚪 L’app s’ouvrira sur la carte', person: '🚪 L’app s’ouvrira sur cette fiche', tab: '🚪 L’app s’ouvrira sur cet onglet'};
    /** next : genealogie-start-screen ; ustart (présentation A) : le premier écran d’un usage (« u:… ») — l’autre réglage repasse à « là où j’en étais » */
    function save(next, ustart = '') {
        if (String(next?.target || '').startsWith('u:')) { ustart = next.target.slice(2); next = {...next, mode: 'last', target: 'dashboard'}; }
        const before = clean(read()), v = clean(next), pl = regA() && PL()?.setStart ? PL() : null, ub = pl ? (pl.startChoice() || 'last') : '', u = pl ? (ustart || 'last') : '';
        if (JSON.stringify(before) === JSON.stringify(v) && u === ub) return;
        const uo = usageOpts().find(([k]) => k === ustart);
        const msg = ustart ? T('🚪 L’app s’ouvrira sur « {nm} »', {nm: uo ? T(uo[1]) : ustart}) : v.mode === 'fixed' ? T(MSG[v.target]) : T('🚪 L’app rouvrira là où tu en étais');
        const ch = () => { try { if (v.mode === 'last' && !v.person && !v.tab && v.target === 'dashboard') localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(v)); if (pl && u !== ub) pl.setStart(u); } catch (_) { A().toast?.(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); } };
        if (A().undoLocalChange) A().undoLocalChange(msg, pl ? [KEY, 'genealogie-usage'] : [KEY], ch, () => redraw()); else ch();
        window.LCNDA_UI?.settingsRebase?.(); // le message ci-dessus a déjà son « ↶ Annuler » : pas de second « Réglage changé »
        redraw();
    }
    async function pickPerson(v) {
        const item = await window.LCNDA_PICKER?.openPicker?.({kind: 'person'});
        const it = Array.isArray(item) ? item[0] : item, id = Number(it?.id) || 0;
        if (!id) { redraw(); return; }
        const name = await nameOf(id, String(it.title || it.name || ''));
        save({...v, mode: 'fixed', target: 'person', person: {id, name}});
    }

    document.addEventListener('change', e => {
        const box = e.target.closest?.('#lc-start-screen'); if (!box) return;
        const v = clean(read());
        if (e.target.matches('[name="lc_start_mode"]')) {
            if (e.target.value === 'last') return save({...v, mode: 'last'});
            const target = box.querySelector('[data-ss-target]')?.value || v.target;
            if (target === 'person' && !v.person) return pickPerson({...v, target});
            if (target === 'tab' && !tabs().some(t => t.id === v.tab)) return save({...v, mode: 'fixed', target, tab: tabs()[0]?.id});
            return save({...v, mode: 'fixed', target});
        }
        if (e.target.matches('[data-ss-target]')) {
            const target = e.target.value;
            if (target === 'person' && !v.person) return pickPerson({...v, target});
            if (target === 'tab' && !tabs().some(t => t.id === v.tab)) return save({...v, mode: 'fixed', target, tab: tabs()[0]?.id});
            return save({...v, mode: 'fixed', target});
        }
        if (e.target.matches('[data-ss-tab]')) return save({...v, mode: 'fixed', target: 'tab', tab: e.target.value});
    });
    document.addEventListener('click', e => {
        if (e.target.closest?.('#lc-start-screen [data-ss-reopen]')) { ext.premierLancement?.open?.(); return; }
        const ex = e.target.closest?.('#lc-start-screen [data-ss-example]'); if (ex) { ext.premierLancement?.openExample?.(ex); return; }
        const b = e.target.closest?.('#lc-start-screen [data-ss-pick]'); if (!b) return;
        pickPerson(clean(read()));
    });

    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => panelHtml());
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => fillNames(document.getElementById('lc-start-screen')));
    ext.startScreen = {read: () => clean(read()), KEY, TARGETS: TARGETS.map(t => t[0])};
})();
