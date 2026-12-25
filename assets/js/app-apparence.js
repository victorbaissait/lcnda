/* LCNDA — 🎨 Apparence : formes des avatars à soi, et en-tête de la fiche d'une personne ou d'un animal.
 *
 * 1. Formes des avatars (Réglages → Apparence, menu « Forme des avatars » et cadre « 🔷 Formes des avatars »)
 *    Les six formes de l'app restent ; on en ajoute (prise dans la bibliothèque des tableaux, polygone dessiné point
 *    par point, SVG importé et nettoyé : seulement des chemins) ; on range la liste, on cache des formes, ↺ Remettre comme au départ.
 *    localStorage['genealogie-avatar-shapes'] = {custom: {shp_x: {name, kind: 'poly', pts: [[x, y]…]} |
 *                                                          {name, kind: 'path', paths: [{d, eo, m}], vb: [x, y, w, h], src}},
 *                                                 order: [clés], hidden: [clés]}
 *    Une forme à soi = une règle :root[data-avatar-shape="shp_x"] (clip-path pour un polygone, masque SVG pour des chemins).
 * 2. En-tête de la fiche (Réglages → Fiches personnes et animaux → « En-tête de la fiche »)
 *    Cadre du haut montré ou masqué (fiche épurée), les boutons carrés rangés, montrés ou cachés, sur 1 ou 2 colonnes,
 *    le lien « 🧩 Cette personne était… » en bouton carré ou en bas des badges.
 *    localStorage['genealogie-person-header'] = {frame: 'show'|'hide', order: [...], hidden: [...], cols: 1|2, pf: 'button'|'badges'}
 *    + on: ['m_<action>'] (actions du menu ⋯ montrées en bouton, cachées au départ), names: {'m_<action>': [icône, nom]} ;
 *    order mêle les boutons et les actions du menu. Ancien réglage sans « on » : rien ne change (⋯ ne se cache plus : il reste tant qu'il a une action).
 *    « ⚙ Réorganiser cette barre… » (m_head-buttons, le nom commun à toutes les barres, app-barres.js) ne peut pas être « Caché ».
 * 3. Boutons en haut à droite (Réglages → Apparence → « Boutons en haut à droite ») : ordre et boutons montrés.
 *    localStorage['genealogie-topbar-buttons'] = {order: [...], hidden: [...]} (🧮 et 🧓 : leur propre réglage)
 * Les clés suivent la base et les « 💾 Réglages enregistrés » (comme tous les réglages « genealogie-* »).
 * La bibliothèque de formes des tableaux est seulement lue, par le sélecteur commun (assets/js/shape-picker.js : window.LCNDA_EXT.shapePicker).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s); // 🌐 docs/I18N.md
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast ? A().toast(m, k) : console.info(m);
    const plural = (n, one, many) => A().plural ? A().plural(n, one, many) : `${n} ${n < 2 ? one : (many || one + 's')}`;
    const fold = t => String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { toast('Enregistrement impossible : la place du navigateur est pleine ?', 'error'); return false; } };
    const num = v => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
    const r2 = n => String(Math.round(n * 100) / 100);
    const uiSections = () => lsGet('genealogie-ui-sections', {}) || {};

    /* ═════════════════════════ 1. Formes des avatars ═════════════════════════ */
    const SHAPES_KEY = 'genealogie-avatar-shapes';
    const sq = (a = 0, s = 1) => { const t = a * Math.PI / 180, c = Math.cos(t), si = Math.sin(t); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [50 + (x * c - y * si) * 50 * s, 50 + (x * si + y * c) * 50 * s]); };
    const ngon = (n, rot = -90) => Array.from({length: n}, (_, i) => { const t = (rot + i * 360 / n) * Math.PI / 180; return [50 + Math.cos(t) * 50, 50 + Math.sin(t) * 50]; });
    const starPts = (n, r2_ = .45) => Array.from({length: n * 2}, (_, i) => { const r = i % 2 ? 50 * r2_ : 50, t = (-90 + i * 180 / n) * Math.PI / 180; return [50 + Math.cos(t) * r, 50 + Math.sin(t) * r]; });
    /** carré aux coins arrondis (r : rayon en %), en points */
    const rrect = r => [[100 - r, r, -90], [100 - r, 100 - r, 0], [r, 100 - r, 90], [r, r, 180]].flatMap(([cx, cy, a]) => Array.from({length: 7}, (_, i) => { const t = (a + i * 15) * Math.PI / 180; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; }));
    /** les formes de l'app : [clé, nom, points pour l'aperçu et pour « Dupliquer »] */
    const BUILTIN = [
        ['tilted', 'Carré penché (défaut)', sq(-3, .95)], ['square', 'Carré droit', sq()], ['rounded', 'Carré arrondi', rrect(22)], ['circle', 'Cercle', ngon(40)],
        ['pentagon', 'Pentagone', [[50, 0], [100, 38], [82, 100], [18, 100], [0, 38]]], ['hexagon', 'Hexagone', [[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]]],
        ['diamond', 'Losange', [[50, 0], [100, 50], [50, 100], [0, 50]]],
    ];
    const BUILTIN_KEYS = BUILTIN.map(b => b[0]);
    const D_OK = /^\s*[Mm][MmZzLlHhVvCcSsQqTtAa0-9eE.,+\-\s]*$/;
    const ID_OK = /^shp_[a-z0-9]{1,24}$/;
    const LIMITS = {pts: 120, paths: 400, d: 40000, total: 150000};

    function cleanPts(list) {
        if (!Array.isArray(list)) return null;
        const pts = list.slice(0, LIMITS.pts).map(p => Array.isArray(p) ? [num(p[0]), num(p[1])] : [NaN, NaN]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
            .map(([x, y]) => [Math.round(Math.max(0, Math.min(100, x)) * 10) / 10, Math.round(Math.max(0, Math.min(100, y)) * 10) / 10]);
        return pts.length >= 3 ? pts : null;
    }
    /** une forme reçue (stockage, fichier, collage) : seulement des nombres et des chemins vérifiés */
    function cleanShape(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const name = String(typeof raw.name === 'string' ? raw.name : '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Ma forme';
        const src = typeof raw.src === 'string' ? raw.src.slice(0, 80) : '';
        if (raw.kind === 'poly') { const pts = cleanPts(raw.pts); return pts ? {name, kind: 'poly', pts, ...(src ? {src} : {})} : null; }
        if (raw.kind !== 'path' || !Array.isArray(raw.paths)) return null;
        let total = 0;
        const paths = [];
        for (const p of raw.paths.slice(0, LIMITS.paths)) {
            const d = typeof p?.d === 'string' ? p.d.replace(/\s+/g, ' ').trim() : '';
            if (!d || d.length > LIMITS.d || !D_OK.test(d)) continue;
            total += d.length; if (total > LIMITS.total) break;
            const m = Array.isArray(p.m) && p.m.length === 6 && p.m.every(v => Number.isFinite(num(v))) ? p.m.map(v => Math.round(num(v) * 10000) / 10000) : null;
            paths.push({d, ...(p.eo ? {eo: 1} : {}), ...(m && !(m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0) ? {m} : {})});
        }
        const vb = Array.isArray(raw.vb) && raw.vb.length === 4 ? raw.vb.map(num) : null;
        if (!paths.length || !vb || !vb.every(Number.isFinite) || vb[2] <= 0 || vb[3] <= 0) return null;
        return {name, kind: 'path', paths, vb: vb.map(v => Math.round(v * 1000) / 1000), ...(src ? {src} : {})};
    }
    function shapeStore() {
        const v = lsGet(SHAPES_KEY, {}) || {};
        const custom = {};
        if (v.custom && typeof v.custom === 'object' && !Array.isArray(v.custom)) Object.entries(v.custom).forEach(([id, s]) => { if (ID_OK.test(id)) { const c = cleanShape(s); if (c) custom[id] = c; } });
        const ids = [...BUILTIN_KEYS, ...Object.keys(custom)];
        const order = Array.isArray(v.order) ? v.order.filter((id, i, l) => ids.includes(id) && l.indexOf(id) === i) : [];
        const hidden = Array.isArray(v.hidden) ? v.hidden.filter(id => ids.includes(id)) : [];
        return {custom, order, hidden};
    }
    const saveShapeStore = st => lsSet(SHAPES_KEY, {custom: st.custom, order: st.order, hidden: st.hidden});
    /** la liste dans l'ordre choisi : [{id, name, own, hidden, shape}] */
    function orderedShapes(st = shapeStore()) {
        const ids = [...BUILTIN_KEYS, ...Object.keys(st.custom)];
        return [...st.order, ...ids.filter(id => !st.order.includes(id))].map(id => {
            const b = BUILTIN.find(x => x[0] === id);
            return b ? {id, name: b[1], own: false, hidden: st.hidden.includes(id), shape: {kind: 'poly', pts: b[2]}, tilted: id === 'tilted'}
                : {id, name: st.custom[id].name, own: true, hidden: st.hidden.includes(id), shape: st.custom[id]};
        });
    }
    /** la boîte carrée qui contient toute la forme (centrée) */
    function squareVb(vb) { const [x, y, w, h] = vb, s = Math.max(w, h); return [x - (s - w) / 2, y - (s - h) / 2, s, s].map(v => Math.round(v * 1000) / 1000); }
    function shapeInner(s) {
        if (s.kind === 'poly') return {vb: '0 0 100 100', body: `<polygon points="${s.pts.map(p => p.map(r2).join(',')).join(' ')}"/>`};
        return {vb: squareVb(s.vb).join(' '), body: s.paths.map(p => `<path d="${esc(p.d)}"${p.eo ? ' fill-rule="evenodd"' : ''}${p.m ? ` transform="matrix(${p.m.join(' ')})"` : ''}/>`).join('')};
    }
    /** petit dessin de la forme (aperçu dans les listes et les fenêtres) */
    function shapeSvg(s, size = 26, fill = 'currentColor') {
        const {vb, body} = shapeInner(s);
        return `<svg class="lc-shp-svg" viewBox="${vb}" width="${size}" height="${size}" aria-hidden="true" fill="${fill}">${body}</svg>`;
    }
    /** la règle CSS d'une forme à soi */
    function shapeCss(id, s) {
        const sel = `:root[data-avatar-shape="${id}"] .card-index,:root[data-avatar-shape="${id}"] .person-card-initial,:root[data-avatar-shape="${id}"][data-lc-portraits] .lc-av,.lc-shp-demo[data-shp="${id}"] .lc-shp-av`;
        if (s.kind === 'poly') return `${sel}{transform:none;border-radius:0;clip-path:polygon(${s.pts.map(([x, y]) => `${r2(x)}% ${r2(y)}%`).join(',')});-webkit-mask:none;mask:none}`;
        const {vb, body} = shapeInner(s);
        const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${body}</svg>`)}")`;
        return `${sel}{transform:none;border-radius:0;clip-path:none;-webkit-mask:${url} center/100% 100% no-repeat;mask:${url} center/100% 100% no-repeat}`;
    }
    function injectShapeCss() {
        const st = shapeStore();
        let el = document.getElementById('lc-avatar-shapes-css');
        if (!el) { el = document.createElement('style'); el.id = 'lc-avatar-shapes-css'; document.head.appendChild(el); }
        el.textContent = Object.entries(st.custom).map(([id, s]) => shapeCss(id, s)).join('\n');
    }
    const newShapeId = () => `shp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    function addShape(shape, {id = ''} = {}) {
        const c = cleanShape(shape); if (!c) { toast('Cette forme n’est pas lisible.', 'error'); return ''; }
        const st = shapeStore(), sid = id && st.custom[id] ? id : newShapeId();
        st.custom[sid] = c;
        if (!st.order.includes(sid)) st.order = [...orderedShapes(st).map(x => x.id).filter(x => x !== sid), sid];
        st.hidden = st.hidden.filter(x => x !== sid);
        if (JSON.stringify(st).length > 400000) { toast('Trop de formes enregistrées : supprime-en avant d’en ajouter.', 'error'); return ''; }
        if (!saveShapeStore(st)) return '';
        injectShapeCss();
        return sid;
    }

    /* ── Le menu « Forme des avatars » du formulaire de l'Apparence ── */
    function avatarSelectHtml(current) {
        const list = orderedShapes(), cur = list.some(s => s.id === current) ? current : 'tilted';
        const opt = s => `<option value="${esc(s.id)}" ${s.id === cur ? 'selected' : ''}>${esc(s.name)}</option>`;
        const shown = list.filter(s => !s.hidden || s.id === cur), mine = shown.filter(s => s.own);
        return shown.filter(s => !s.own).map(opt).join('') + (mine.length ? `<optgroup label="✎ Mes formes">${mine.map(opt).join('')}</optgroup>` : '')
            + '<option value="__new">＋ Créer une forme…</option>';
    }
    function refreshAvatarSelect() {
        const sel = document.querySelector('#design-form select[name="avatarShape"], select[form="design-form"][name="avatarShape"]'); if (!sel) return;
        // la forme enregistrée d'abord : le menu d'app.js ne connaît que les formes de l'app, donc sel.value y retombe sur « Carré penché » pour une forme à soi
        let saved = ''; try { saved = String(JSON.parse(localStorage.getItem('genealogie-design') || '{}')?.avatarShape || ''); } catch (_) {}
        const cur = sel.dataset.lcCur || saved || sel.value || 'tilted';
        sel.innerHTML = avatarSelectHtml(cur); sel.dataset.lcCur = sel.value;
    }

    /* ── Le cadre « 🔷 Formes des avatars » (ranger, cacher, ajouter, ↺ Remettre comme au départ) ── */
    function shapesPanelHtml() {
        const list = orderedShapes(), open = uiSections()['avatar-shapes-manage'] ? ' open' : '';
        return `<section class="maintenance-panel my-presets lc-shapes" id="lc-avatar-shapes"><div class="item-title-row"><h3 data-help="La forme des petits carrés numérotés des blocs et des initiales des fiches. Ajoute tes formes (bibliothèque des tableaux, polygone dessiné, SVG importé), range la liste du menu « Forme des avatars », cache celles qui ne te servent pas." data-help-faq="forme des avatars">🔷 Formes des avatars</h3><div class="page-actions"><button type="button" class="button small" data-shp-new>＋ Nouvelle forme…</button>${A().settingImportButton ? A().settingImportButton('data-shp-import') : ''}</div></div>
            <details class="my-presets-manage" data-ui-section="avatar-shapes-manage"${open}><summary>${i18n('⚙️ Gérer les formes ({n})', {n: list.length})}</summary>
            <p class="muted">Les formes proposées dans « Forme des avatars » : coche celles à montrer, range-les en glissant ⠿ (ou ↑ ↓). Celles de l’app ne se suppriment pas : décoche-les pour les cacher. Les tiennes (✎) se modifient, se dupliquent, s’exportent.</p>
            <div class="order-list my-preset-list lc-shp-list" data-shp-list>${list.map((s, i) => `<div class="order-row has-visibility" data-order-key="${esc(s.id)}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><label class="order-visible" title="${s.id === 'tilted' ? 'Toujours proposée (la forme de départ)' : 'Proposer dans le menu'}"><input type="checkbox" data-shp-show aria-label="${i18n('Montrer « {name} »', {name: esc(s.name)})}" ${s.hidden ? '' : 'checked'} ${s.id === 'tilted' ? 'disabled' : ''}></label><span class="lc-shp-thumb">${shapeSvg(s.shape, 24)}</span><b>${esc(s.name)}${s.own ? ' <small class="muted">✎</small>' : ''}${s.shape.src ? ` <small class="muted">· ${esc(s.shape.src)}</small>` : ''}</b>
                <span class="page-actions"><button type="button" class="icon-button small" data-shp-move="-1" title="Monter" aria-label="Monter">↑</button><button type="button" class="icon-button small" data-shp-move="1" title="Descendre" aria-label="Descendre">↓</button>${s.own ? '<button type="button" class="button small secondary" data-shp-edit>Modifier</button>' : ''}<button type="button" class="button small secondary" data-shp-dup title="Créer une forme à partir de celle-ci">Dupliquer</button>${s.own && A().settingExportButton ? A().settingExportButton('data-shp-export') : ''}${s.own ? '<button type="button" class="button small secondary danger" data-shp-del>Supprimer</button>' : ''}</span></div>`).join('')}</div>
            <div class="page-actions"><button type="button" class="button small secondary" data-shp-reset title="La liste de départ : l’ordre de l’app et toutes les formes montrées (tes formes restent, à la fin)">↺ Remettre comme au départ</button></div></details></section>`;
    }
    function renumber(list) { [...list.querySelectorAll('.order-row')].forEach((row, i) => { const n = row.querySelector('.order-number'); if (n) n.textContent = String(i + 1).padStart(2, '0'); }); }
    function redrawDesignBits() {
        const box = document.getElementById('lc-avatar-shapes');
        if (box) { const open = box.querySelector('details')?.open; box.outerHTML = shapesPanelHtml(); const nb = document.getElementById('lc-avatar-shapes'); if (open) nb.querySelector('details').open = true; bindShapesPanel(nb); UI().scan?.(nb); }
        refreshAvatarSelect();
        document.dispatchEvent(new CustomEvent('lcnda:shapes')); // la rangée « La forme » des Portraits se redessine
    }
    function bindShapesPanel(box) {
        if (!box) return;
        const list = box.querySelector('[data-shp-list]');
        if (list && A().setupDragOrder) A().setupDragOrder(list);
        box.querySelector('details')?.addEventListener('toggle', e => { const s = uiSections(); s['avatar-shapes-manage'] = e.target.open; lsSet('genealogie-ui-sections', s); });
        // l’ordre et les formes montrées s’enregistrent tout seuls (« ↶ Annuler »), comme les autres listes
        const saveList = () => {
            const rows = [...list.querySelectorAll('.order-row')], order = rows.map(r => r.dataset.orderKey);
            const hidden = rows.filter(r => !r.querySelector('[data-shp-show]').checked && r.dataset.orderKey !== 'tilted').map(r => r.dataset.orderKey);
            const now = orderedShapes(); if (order.join() === now.map(s => s.id).join() && hidden.join() === now.filter(s => s.hidden).map(s => s.id).join()) return;
            A().undoLocalChange?.(i18n('Liste des formes enregistrée.'), [SHAPES_KEY], () => { const st = shapeStore(); st.order = order; st.hidden = hidden; saveShapeStore(st); refreshAvatarSelect(); document.dispatchEvent(new CustomEvent('lcnda:shapes')); }, () => { injectShapeCss(); redrawDesignBits(); });
        };
        list?.addEventListener('dragend', () => saveList());
        list?.addEventListener('change', e => { if (e.target.matches('[data-shp-show]')) saveList(); });
        box.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !box.contains(b)) return;
            if (b.matches('[data-shp-new]')) return openShapeEditor({});
            if (b.matches('[data-shp-import]')) return importShapeFile();
            if (b.matches('[data-shp-move]')) { const row = b.closest('.order-row'); if (b.dataset.shpMove === '-1' && row.previousElementSibling) row.after(row.previousElementSibling); else if (b.dataset.shpMove === '1' && row.nextElementSibling) row.before(row.nextElementSibling); renumber(list); b.focus(); saveList(); return; }
            if (b.matches('[data-shp-reset]')) {
                return A().undoLocalChange?.('Liste des formes remise comme au départ', [SHAPES_KEY], () => { const st = shapeStore(); st.order = []; st.hidden = []; saveShapeStore(st); redrawDesignBits(); }, () => { injectShapeCss(); redrawDesignBits(); });
            }
            const id = b.closest('[data-order-key]')?.dataset.orderKey; if (!id) return;
            const item = orderedShapes().find(s => s.id === id); if (!item) return;
            if (b.matches('[data-shp-edit]')) return openShapeEditor({id});
            if (b.matches('[data-shp-dup]')) return openShapeEditor({from: item});
            if (b.matches('[data-shp-export]')) return A().exportSettingFile?.('avatar-shapes', item.name, {shape: item.shape});
            if (b.matches('[data-shp-del]')) {
                return A().undoLocalChange?.(i18n('Forme « {name} » supprimée', {name: item.name}), [SHAPES_KEY], () => {
                    const st = shapeStore(); delete st.custom[id]; st.order = st.order.filter(x => x !== id); st.hidden = st.hidden.filter(x => x !== id); saveShapeStore(st);
                    injectShapeCss(); redrawDesignBits();
                }, () => { injectShapeCss(); redrawDesignBits(); });
            }
        });
    }
    async function importShapeFile() {
        const got = await A().importSettingFile?.('avatar-shapes', {names: orderedShapes().map(s => s.name), check: d => !!cleanShape(d?.shape)});
        if (!got) return;
        const id = addShape({...got.donnees.shape, name: got.nom});
        if (id) { toast(i18n('Forme « {name} » importée : elle est dans le menu « Forme des avatars ».', {name: got.nom}), 'success'); redrawDesignBits(); }
    }

    /* ── La fenêtre « Nouvelle forme » : bibliothèque, polygone dessiné, SVG importé ── */
    const POLY_MODELS = [['Triangle', () => ngon(3)], ['Carré', () => sq()], ['Pentagone', () => ngon(5)], ['Hexagone', () => ngon(6, 0)], ['Octogone', () => ngon(8, -67.5)],
        ['Étoile', () => starPts(5)], ['Écusson', () => [[0, 0], [100, 0], [100, 55], [50, 100], [0, 55]]], ['Maison', () => [[50, 0], [100, 40], [100, 100], [0, 100], [0, 40]]], ['Goutte', () => ngon(24).map(([x, y]) => y < 40 ? [50 + (x - 50) * (y / 40) ** .7, y] : [x, y])]];

    /** SVG collé ou importé → chemins seuls (aucun script, aucun lien, aucune image, aucun style) */
    function svgToShape(text) {
        const out = {ok: false, msg: '', shape: null, kept: 0, dropped: 0};
        if (typeof text !== 'string' || !text.trim()) { out.msg = 'Rien à lire.'; return out; }
        if (text.length > 2000000) { out.msg = 'Ce fichier est trop gros (2 Mo au plus).'; return out; }
        let doc;
        try { doc = new DOMParser().parseFromString(text.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' '), 'image/svg+xml'); } catch (_) { doc = null; } // les « on…= » du fichier sont retirés avant même de le lire
        const root = doc?.documentElement;
        if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) { out.msg = 'Ce n’est pas un dessin SVG lisible.'; return out; }
        const NS = 'http://www.w3.org/2000/svg';
        const host = document.createElementNS(NS, 'svg');
        host.setAttribute('style', 'position:absolute;left:-99999px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden');
        const T_OK = /^\s*((matrix|translate|scale|rotate|skewX|skewY)\s*\([-+0-9.eE,\s]*\)\s*(,\s*)?)*$/;
        const SKIP = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'lineargradient', 'radialgradient', 'filter', 'style', 'script', 'title', 'desc', 'metadata', 'foreignobject', 'text', 'image', 'use', 'a', 'switch']);
        const n = (el, a) => { const v = parseFloat(el.getAttribute(a) || '0'); return Number.isFinite(v) ? v : 0; };
        const evenOdd = el => /evenodd/i.test(el.getAttribute('fill-rule') || '') || /fill-rule\s*:\s*evenodd/i.test(el.getAttribute('style') || '');
        const toD = el => {
            const t = el.nodeName.toLowerCase();
            if (t === 'path') return el.getAttribute('d') || '';
            if (t === 'polygon' || t === 'polyline') { const p = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); if (p.length < 6 || p.some(v => !Number.isFinite(v))) return ''; let d = ''; for (let i = 0; i + 1 < p.length; i += 2) d += `${i ? 'L' : 'M'}${p[i]} ${p[i + 1]}`; return d + 'Z'; }
            if (t === 'rect') { const x = n(el, 'x'), y = n(el, 'y'), w = n(el, 'width'), h = n(el, 'height'); return w > 0 && h > 0 ? `M${x} ${y}H${x + w}V${y + h}H${x}Z` : ''; }
            if (t === 'circle' || t === 'ellipse') { const cx = n(el, 'cx'), cy = n(el, 'cy'), rx = t === 'circle' ? n(el, 'r') : n(el, 'rx'), ry = t === 'circle' ? rx : n(el, 'ry'); return rx > 0 && ry > 0 ? `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z` : ''; }
            return null;
        };
        let made = 0;
        const walk = (src, dst) => {
            for (const el of [...src.children]) {
                const t = el.nodeName.toLowerCase();
                if (SKIP.has(t) || (el.getAttribute('display') || '') === 'none') { out.dropped++; continue; }
                const tr = el.getAttribute('transform') || '';
                const okTr = tr && T_OK.test(tr) ? tr : '';
                if (tr && !okTr) out.dropped++;
                if (t === 'g' || t === 'svg') { const g = document.createElementNS(NS, 'g'); if (okTr) g.setAttribute('transform', okTr); if (t === 'svg' && (el.getAttribute('x') || el.getAttribute('y'))) g.setAttribute('transform', `translate(${n(el, 'x')} ${n(el, 'y')}) ${okTr}`); dst.appendChild(g); walk(el, g); continue; }
                if (made >= LIMITS.paths) { out.dropped++; continue; } // au-delà de 400 chemins, rien n'est gardé : inutile de les poser (fluidité)
                const d = toD(el);
                if (d === null) { out.dropped++; continue; }
                if (d.length > LIMITS.d * 2) { out.dropped++; continue; } // un chemin énorme : jeté avant les expressions régulières
                const dd = String(d).replace(/\s+/g, ' ').trim();
                if (!dd || !D_OK.test(dd) || dd.length > LIMITS.d) { out.dropped++; continue; }
                const p = document.createElementNS(NS, 'path'); p.setAttribute('d', dd); if (okTr) p.setAttribute('transform', okTr); if (evenOdd(el) || evenOdd(src)) p.dataset.eo = '1';
                dst.appendChild(p); made++;
            }
        };
        const top = document.createElementNS(NS, 'g'); host.appendChild(top);
        walk(root, top);
        document.body.appendChild(host);
        try {
            const paths = []; let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, total = 0;
            for (const p of host.querySelectorAll('path')) {
                if (paths.length >= LIMITS.paths) { out.dropped++; continue; }
                let bb; try { bb = p.getBBox(); } catch (_) { bb = null; }
                if (!bb || !(bb.width > 0 || bb.height > 0)) { out.dropped++; continue; }
                const m = p.getCTM(); const hm = host.getCTM();
                const mm = m && hm ? hm.inverse().multiply(m) : m;
                const mat = mm ? [mm.a, mm.b, mm.c, mm.d, mm.e, mm.f] : [1, 0, 0, 1, 0, 0];
                for (const [x, y] of [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]]) {
                    const X = mat[0] * x + mat[2] * y + mat[4], Y = mat[1] * x + mat[3] * y + mat[5];
                    minX = Math.min(minX, X); minY = Math.min(minY, Y); maxX = Math.max(maxX, X); maxY = Math.max(maxY, Y);
                }
                const d = p.getAttribute('d'); total += d.length; if (total > LIMITS.total) { out.dropped++; break; }
                paths.push({d, eo: p.dataset.eo === '1', m: mat});
            }
            if (!paths.length) { out.msg = 'Aucun chemin à garder dans ce dessin (il faut des formes pleines : path, polygon, rect, circle…).'; return out; }
            const w = maxX - minX, h = maxY - minY;
            if (!(w > 0) || !(h > 0)) { out.msg = 'Ce dessin est plat : il n’a pas de surface.'; return out; }
            out.shape = cleanShape({name: '', kind: 'path', paths, vb: [minX, minY, w, h]});
            out.kept = out.shape ? out.shape.paths.length : 0;
            out.ok = !!out.shape; if (!out.ok) out.msg = 'Ce dessin n’a pas pu être nettoyé.';
            return out;
        } finally { host.remove(); }
    }

    function openShapeEditor({id = '', from = null, onSaved = null} = {}) {
        const st = shapeStore(), own = id && st.custom[id] ? st.custom[id] : null;
        const start = own || from?.shape || null;
        let shape = start ? JSON.parse(JSON.stringify(start)) : null;
        let pts = shape?.kind === 'poly' ? shape.pts.map(p => [...p]) : [];
        let tab = shape?.kind === 'poly' ? 'draw' : shape ? 'lib' : 'lib';
        if (shape?.kind === 'path' && !shape.src) tab = 'svg';
        let libPick = '';
        const dlg = document.createElement('dialog'); dlg.className = 'modal lc-shp-editor';
        const title = own ? i18n('Modifier « {nm} »', {nm: esc(own.name)}) : 'Nouvelle forme d’avatar';
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">APPARENCE · FORME DES AVATARS</span><h2>${title}</h2></div><button type="button" class="icon-button" data-x aria-label="Fermer">×</button></div>
            <div class="lc-shp-grid"><div class="lc-shp-main">
                <div class="form-grid one-column"><label class="lc-shp-name">Nom<input data-f="name" maxlength="60" required value="${esc(own?.name || (from ? `${from.name} (ma version)` : ''))}" placeholder="Ex. Blason, Médaillon, Feuille…"></label></div>
                <div class="ui-tabs lc-shp-tabs" role="tablist"><button type="button" role="tab" data-tab="lib">📚 Bibliothèque</button><button type="button" role="tab" data-tab="draw">✏️ Dessiner un polygone</button><button type="button" role="tab" data-tab="svg">⤒ Importer un SVG</button></div>
                <div data-pane="lib" hidden><div data-lib-host></div></div>
                <div data-pane="draw" hidden><p class="muted lc-shp-help">Clique dans le cadre pour poser les points, dans l’ordre du tour. Glisse un point pour le déplacer ; double-clic sur un point pour l’enlever.</p>
                    <div class="lc-shp-drawrow"><svg class="lc-shp-canvas" data-canvas viewBox="-4 -4 108 108" role="img" aria-label="Cadre de dessin du polygone"></svg>
                    <div class="lc-shp-drawside"><span class="section-label">Modèles</span><div class="lc-shp-models">${POLY_MODELS.map(([n], i) => `<button type="button" class="button small secondary" data-model="${i}">${esc(n)}</button>`).join('')}</div>
                        <label class="ui-toggle"><input type="checkbox" data-snap checked><i></i><span>Aimanter à la grille (5 %)</span></label>
                        <div class="page-actions"><button type="button" class="button small secondary" data-undo-pt>↶ Enlever le dernier point</button><button type="button" class="button small secondary" data-clear-pts>🗑 Tout effacer</button></div>
                        <label>Points (x y, de 0 à 100, un par ligne)<textarea data-pts rows="5" spellcheck="false"></textarea></label></div></div></div>
                <div data-pane="svg" hidden><p class="muted lc-shp-help">Un dessin SVG (logo, pictogramme…) : seuls ses chemins pleins sont gardés. Les scripts, liens, images, textes et styles sont retirés.</p>
                    <div data-svg-drop></div>
                    <div class="form-grid one-column"><label>ou colle le code SVG ici<textarea data-svg-text rows="5" spellcheck="false" placeholder="&lt;svg …&gt;…&lt;/svg&gt;"></textarea></label></div>
                    <div class="page-actions"><button type="button" class="button small secondary" data-svg-read>Lire ce SVG</button></div><div data-svg-msg></div></div>
            </div>
            <aside class="lc-shp-aside"><div class="page-actions lc-shp-hist"><button type="button" class="button small secondary" data-h-undo disabled title="Revenir en arrière (Ctrl+Z)">↶ Annuler</button><button type="button" class="button small secondary" data-h-redo disabled title="Revenir en avant (Ctrl+Maj+Z ou Ctrl+Y)">↷ Rétablir</button></div><span class="section-label">Aperçu</span><div class="lc-shp-preview" data-preview></div><div data-msg></div></aside></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>Annuler</button><button type="submit" class="button">${own ? 'Enregistrer' : 'Créer la forme'}</button></div></form>`;
        document.body.appendChild(dlg);
        const q = s => dlg.querySelector(s);
        const nameInput = q('[data-f="name"]');
        if (own || from) nameInput.dataset.typed = '1';
        nameInput.addEventListener('input', () => { nameInput.dataset.typed = '1'; });
        const suggested = {lib: '', draw: '', svg: ''};
        const setName = (n, t = tab) => { suggested[t] = String(n || '').slice(0, 60); if (!nameInput.dataset.typed && n && t === tab) nameInput.value = suggested[t]; };
        const current = () => tab === 'draw' ? (pts.length >= 3 ? {kind: 'poly', pts} : null) : shape && shape.kind === 'path' ? shape : null;
        const previewCss = document.createElement('style'); dlg.appendChild(previewCss);
        const paintPreview = () => {
            const s = cleanShape({...(current() || {}), name: 'x'});
            previewCss.textContent = s ? shapeCss('__preview', s) : '';
            q('[data-preview]').innerHTML = s ? `<div class="lc-shp-demo lc-shp-demo-big" data-shp="__preview"><span class="lc-shp-av card-index">01</span><span class="lc-shp-av person-card-initial">LB</span><span class="lc-shp-av person-card-initial lc-shp-xl">LB</span></div><p class="muted">Comme dans les blocs (01) et sur les fiches (initiales).</p>`
                : `<p class="muted">${tab === 'draw' ? 'Pose au moins 3 points.' : tab === 'svg' ? 'Choisis ou colle un dessin SVG.' : 'Choisis une forme dans la bibliothèque.'}</p>`;
        };
        /* ↶ ↷ revenir en arrière ou en avant sur la forme (les points, le modèle, la forme choisie ou importée) */
        const hist = [], fut = [], snap = () => JSON.stringify({tab, pts, shape, libPick});
        let lastSnap = '';
        const paintHist = () => { q('[data-h-undo]').disabled = !hist.length; q('[data-h-redo]').disabled = !fut.length; };
        const commit = () => { const now = snap(); if (now === lastSnap) return; hist.push(lastSnap); if (hist.length > 200) hist.shift(); fut.length = 0; lastSnap = now; paintHist(); };
        const restore = st => { const o = JSON.parse(st); pts = o.pts; shape = o.shape; libPick = o.libPick; lastSnap = st; showTab(o.tab); paintHist(); };
        const undo = () => { if (!hist.length) return; fut.push(lastSnap); restore(hist.pop()); };
        const redo = () => { if (!fut.length) return; hist.push(lastSnap); restore(fut.pop()); };
        dlg.addEventListener('click', e => { if (e.target.closest('[data-h-undo]')) undo(); else if (e.target.closest('[data-h-redo]')) redo(); });
        dlg.addEventListener('keydown', e => {
            if (!(e.ctrlKey || e.metaKey) || e.target.matches('input:not([type=checkbox]),textarea')) return; // dans un champ : l'annulation du texte
            const k = e.key.toLowerCase(); if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
        });
        /* onglets (C5) */
        const showTab = t => { tab = t; if (!nameInput.dataset.typed && suggested[t]) nameInput.value = suggested[t]; dlg.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('is-active', b.dataset.tab === t); b.setAttribute('aria-selected', String(b.dataset.tab === t)); }); dlg.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== t; });
            if (t === 'lib') paintLib(); if (t === 'draw') paintCanvas(); paintPreview(); };
        dlg.querySelector('.lc-shp-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
        /* bibliothèque : le sélecteur de formes commun (shape-picker.js : plus de 10 000 formes, par pages, recherche en français et en anglais) */
        let picker = null;
        function paintLib() {
            if (picker) { picker.setCurrent(libPick); return; }
            const host = q('[data-lib-host]'), SP = ext.shapePicker;
            if (!SP) { host.innerHTML = `<p class="muted">${esc(i18n('La bibliothèque de formes n’est pas disponible.'))}</p>`; return; }
            picker = SP.mount(host, {current: libPick, accept: s => D_OK.test(s.d) && s.d.length <= LIMITS.d, onPick: s => {
                libPick = s.k; const box = s.s || 100;
                shape = {kind: 'path', paths: [{d: s.d, eo: s.eo ? 1 : 0}], vb: [0, 0, box, box], src: `Tableaux · ${s.n}`};
                setName(s.n);
                paintPreview(); commit();
            }});
        }
        /* dessin du polygone */
        const canvas = q('[data-canvas]');
        const ptsText = () => pts.map(p => `${r2(p[0])} ${r2(p[1])}`).join('\n');
        let drag = -1;
        function paintCanvas() {
            const grid = Array.from({length: 21}, (_, i) => i * 5).map(v => `<line x1="${v}" y1="0" x2="${v}" y2="100" class="${v % 25 ? 'g1' : 'g2'}"/><line x1="0" y1="${v}" x2="100" y2="${v}" class="${v % 25 ? 'g1' : 'g2'}"/>`).join('');
            canvas.innerHTML = `<rect x="0" y="0" width="100" height="100" class="bg"/>${grid}${pts.length >= 3 ? `<polygon class="fill" points="${pts.map(p => p.join(',')).join(' ')}"/>` : pts.length === 2 ? `<polyline class="line" points="${pts.map(p => p.join(',')).join(' ')}"/>` : ''}${pts.map((p, i) => `<circle class="pt${i === pts.length - 1 ? ' last' : ''}" data-pt="${i}" cx="${p[0]}" cy="${p[1]}" r="2.6"><title>Point ${i + 1} : ${r2(p[0])}, ${r2(p[1])}</title></circle>`).join('')}`;
            const ta = q('[data-pts]'); if (document.activeElement !== ta) ta.value = ptsText();
        }
        const at = e => { const r = canvas.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 108 - 4, y = (e.clientY - r.top) / r.height * 108 - 4; if (q('[data-snap]').checked) { x = Math.round(x / 5) * 5; y = Math.round(y / 5) * 5; } return [Math.max(0, Math.min(100, Math.round(x * 10) / 10)), Math.max(0, Math.min(100, Math.round(y * 10) / 10))]; };
        canvas.addEventListener('pointerdown', e => {
            const c = e.target.closest('[data-pt]');
            if (c) { drag = Number(c.dataset.pt); canvas.setPointerCapture?.(e.pointerId); e.preventDefault(); return; }
            if (pts.length >= LIMITS.pts) { toast(i18n('{n} points au plus.', {n: LIMITS.pts}), 'error'); return; }
            pts.push(at(e)); paintCanvas(); paintPreview(); commit();
        });
        canvas.addEventListener('pointermove', e => { if (drag < 0) return; pts[drag] = at(e); paintCanvas(); paintPreview(); });
        const end = () => { if (drag >= 0) commit(); drag = -1; };
        canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
        canvas.addEventListener('dblclick', e => { const c = e.target.closest('[data-pt]'); if (!c) return; pts.splice(Number(c.dataset.pt), 1); paintCanvas(); paintPreview(); commit(); });
        q('[data-pane="draw"]').addEventListener('click', e => {
            const m = e.target.closest('[data-model]'); if (m) { pts = POLY_MODELS[Number(m.dataset.model)][1]().map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); setName(POLY_MODELS[Number(m.dataset.model)][0]); paintCanvas(); paintPreview(); commit(); return; }
            if (e.target.closest('[data-undo-pt]')) { pts.pop(); paintCanvas(); paintPreview(); commit(); return; }
            if (e.target.closest('[data-clear-pts]')) { pts = []; paintCanvas(); paintPreview(); commit(); }
        });
        q('[data-pts]').addEventListener('input', e => {
            pts = e.target.value.split('\n').map(l => l.trim().split(/[\s,;]+/).map(Number)).filter(p => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).slice(0, LIMITS.pts)
                .map(([x, y]) => [Math.round(Math.max(0, Math.min(100, x)) * 10) / 10, Math.round(Math.max(0, Math.min(100, y)) * 10) / 10]);
            paintCanvas(); paintPreview(); clearTimeout(q('[data-pts]')._h); q('[data-pts]')._h = setTimeout(commit, 500); });
        /* SVG */
        const svgRead = text => {
            const r = svgToShape(text); const box = q('[data-svg-msg]');
            const note = (k, m) => UI().notice ? UI().notice(k, m) : `<p>${esc(m)}</p>`;
            if (!r.ok) { box.innerHTML = note('error', r.msg); return; }
            shape = {...r.shape, src: 'SVG importé'}; box.innerHTML = note('ok', `${plural(r.kept, 'chemin gardé', 'chemins gardés')}${r.dropped ? ` · ${i18n('{what} (scripts, textes, images, styles…)', {what: plural(r.dropped, 'élément retiré', 'éléments retirés')})}` : ''}.`);
            paintPreview(); commit();
        };
        q('[data-svg-read]').addEventListener('click', () => svgRead(q('[data-svg-text]').value));
        const svgFile = async f => {
            if (!f) return;
            if (!/\.svg$/i.test(f.name || '') && f.type !== 'image/svg+xml') { q('[data-svg-msg]').innerHTML = UI().notice ? UI().notice('error', 'Il faut un fichier SVG (.svg).') : ''; return; }
            if (f.size > 2000000) { q('[data-svg-msg]').innerHTML = UI().notice ? UI().notice('error', 'Ce fichier est trop gros (2 Mo au plus).') : ''; return; }
            const text = await f.text(); setName(String(f.name || '').replace(/\.svg$/i, ''), 'svg'); svgRead(text);
        };
        if (UI().dropZone) q('[data-svg-drop]').appendChild(UI().dropZone({accept: '.svg,image/svg+xml', multiple: false, text: '📁 Glisse un fichier SVG ici, colle-le (⌘V) ou choisis-le', hint: 'Seuls ses chemins pleins sont gardés : pas de script, d’image ni de texte.', onFiles: files => svgFile([...(files || [])][0])}));
        else q('[data-svg-drop]').innerHTML = '<input type="file" accept=".svg,image/svg+xml" data-svg-file>';
        q('[data-svg-file]')?.addEventListener('change', e => svgFile(e.target.files?.[0]));
        /* fermer, enregistrer */
        dlg.addEventListener('click', e => { if (e.target.closest('[data-x]')) dlg.close(); });
        q('form').addEventListener('submit', e => {
            e.preventDefault();
            const cur = current();
            if (!cur) { toast(tab === 'draw' ? 'Pose au moins 3 points.' : tab === 'svg' ? 'Choisis d’abord un dessin SVG.' : 'Choisis d’abord une forme.', 'error'); return; }
            const name = nameInput.value.trim().slice(0, 60); if (!name) { nameInput.focus(); return; }
            const sid = addShape({...cur, name}, {id: own ? id : ''});
            if (!sid) return;
            dlg.close();
            toast(own ? i18n('Forme « {name} » enregistrée.', {name}) : i18n('Forme « {name} » créée : elle est dans le menu « Forme des avatars » (✎ Mes formes).', {name}), 'success');
            redrawDesignBits(); onSaved?.(sid);
        });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal();
        showTab(tab); lastSnap = snap(); paintHist();
        UI().scan?.(dlg);
    }

    /* ═════════════════════════ 2. En-tête de la fiche ═════════════════════════ */
    const HEADER_KEY = 'genealogie-person-header';
    const HEAD_BUTTONS = [
        ['obs', '👁＋', '＋ Nouvelle observation (fiches d’animaux)', '[data-sv-new-obs].lc-obs-btn'], // 🐾 seulement sur les fiches d'animaux (fiche-sections.html, F9)
        ['story', '✨', 'Récit d’une vie (diaporama tout fait)', '[data-ss-story-person]'],
        ['recit', '📖', 'Raconter sa vie (récit tiré de la fiche)', '[data-oe-recit-person]'], // heritage-outils-ecran.js : posé à côté des autres, absent de la liste jusque-là
        ['bookmark', '🔖', 'Signet (favori)', '[data-toggle-bookmark]'],
        ['delete', '🗑', 'Supprimer la fiche', '[data-delete-person]'],
        ['lock', '🔓', 'Verrouiller / déverrouiller', '[data-toggle-person-lock]'],
        ['history', '🕘', 'Historique de la fiche', '[data-person-history]'],
        ['write', '📝', 'Écrire sur cette personne (traitement de texte)', '[data-wp-write]'],
        ['profils', '🧩', 'Cette personne était… (ses profils)', '[data-lc-pf]'],
        ['star', '☆', 'Ajouter aux raccourcis (étoile)', '[data-sc-star]'],
        ['more', '⋯', 'Plus d’actions (menu ⋯)', '[data-fsec-hero-more]'],
        // déjà dans l'en-tête, rangés à la fin jusque-là : maintenant dans la liste (montrés au départ, comme avant)
        ['search', '🔎', 'Tout ce qui le concerne (avec le nombre de pistes)', '[data-ts-hero]'], // heritage-tout-sur.js
        ['ranger', '📚', 'Ranger ce qu’on a trouvé (photos, PDF, page web)', '[data-rgx-open]'], // app-ranger-trouve.js : tout va sur cette fiche
        ['print', '🖨', 'Imprimer la fiche', '[data-print-person]'],
        ['export', '⤓', 'Exporter la fiche (télécharger)', '[data-pa-export-menu]'],
    ];
    const HEAD_KEYS = HEAD_BUTTONS.map(b => b[0]);
    /* Les actions du menu ⋯ (ext.personMenuItems, app-sections.js, avec celles des modules : ext.personMoreItems) peuvent devenir
     * des boutons carrés : clé « m_<clé de l'action> », cochées une par une (cachées au départ : rien ne change tant qu'on n'y touche pas).
     * Montrée en bouton, une action n'est plus répétée dans le menu ; le menu ⋯ reste là tant qu'il lui reste une action.
     * 🖨 Imprimer et 🔎 Tout ce qui le concerne sont déjà des boutons de l'en-tête : une seule ligne chacun (TWIN), et l'action revient
     * dans le menu ⋯ si on décoche le bouton. */
    const TWIN = {print: 'print', toutsur: 'search'}; // clé dans le menu → clé du bouton
    const MK = k => 'm_' + k, isMenuKey = k => /^m_/.test(String(k || ''));
    const NO_HIDE = 'm_head-buttons'; // « ⚙ Réorganiser cette barre… » : jamais caché (sinon plus moyen de revenir ici depuis la fiche)
    const okMenuKey = k => typeof k === 'string' && /^m_[a-z0-9-]{1,48}$/.test(k);
    /* Chaque bouton (HEAD_BUTTONS) et chaque action du menu ⋯ a l'un de trois états : « Bouton » (carré dans l'en-tête),
     * « Dans ⋯ » (dans le menu ⋯, à sa place dans la liste) ou « Caché » (nulle part). Rangement (v: 2) :
     *   boutons de base : hidden = Caché, inMenu = Dans ⋯, sinon Bouton · actions du menu : on = Bouton, off = Caché, sinon Dans ⋯.
     * Ancien réglage (sans v) : 🖨 et 🔎 décochés revenaient dans le menu ⋯ → relus « Dans ⋯ ». */
    function headerCfg() {
        const v = lsGet(HEADER_KEY, {}) || {};
        const order = Array.isArray(v.order) ? v.order.filter((k, i, l) => (HEAD_KEYS.includes(k) || okMenuKey(k)) && l.indexOf(k) === i) : [];
        HEAD_KEYS.forEach((k, i) => { if (!order.includes(k)) order.splice(Math.min(i, order.length), 0, k); });
        const on = Array.isArray(v.on) ? v.on.filter((k, i, l) => okMenuKey(k) && l.indexOf(k) === i) : [];
        const off = Array.isArray(v.off) ? v.off.filter((k, i, l) => okMenuKey(k) && l.indexOf(k) === i && !on.includes(k)) : [];
        const names = {}; const nv = v.names && typeof v.names === 'object' && !Array.isArray(v.names) ? v.names : {};
        [...on, ...off].forEach(k => { const n = nv[k]; if (Array.isArray(n)) names[k] = [String(n[0] || '•').slice(0, 8), String(n[1] || k.slice(2)).slice(0, 80)]; });
        let hidden = Array.isArray(v.hidden) ? v.hidden.filter((k, i, l) => HEAD_KEYS.includes(k) && k !== 'more' && l.indexOf(k) === i) : ['profils']; // 🧩 en option : caché tant qu'on ne l'a pas montré
        const inMenu = Array.isArray(v.inMenu) ? v.inMenu.filter((k, i, l) => HEAD_KEYS.includes(k) && k !== 'more' && l.indexOf(k) === i && !hidden.includes(k)) : [];
        if (v.v !== 2) Object.values(TWIN).forEach(k => { if (hidden.includes(k)) { hidden = hidden.filter(x => x !== k); if (!inMenu.includes(k)) inMenu.push(k); } });
        return {v: 2, frame: v.frame === 'hide' ? 'hide' : 'show', order, hidden, inMenu,
            lay: ['c1', 'c2', 'r2'].includes(v.lay) ? v.lay : Number(v.cols) === 2 ? 'c2' : 'r2', pf: v.pf === 'badges' ? 'badges' : 'button', on, off, names}; // r2 : sur 2 lignes (défaut) · c1 : 1 colonne · c2 : 2 colonnes
    }
    /** l'état d'un bouton ou d'une action : 'button' | 'menu' | 'hidden' (⋯ : toujours 'button') */
    const stateOf = (cfg, k) => (k === 'more' ? 'button' : isMenuKey(k) ? (cfg.on.includes(k) ? 'button' : cfg.off.includes(k) && k !== NO_HIDE ? 'hidden' : 'menu') : cfg.hidden.includes(k) ? 'hidden' : cfg.inMenu.includes(k) ? 'menu' : 'button');
    /** sur la fiche : sans menu ⋯ (lecture seule, kiosque), « Dans ⋯ » reste un bouton */
    const liveState = (cfg, k) => { const s = stateOf(cfg, k); return s === 'menu' && isRO() ? 'button' : s; };
    /** les actions du menu ⋯ d'une fiche (sans les traits) */
    const menuOf = detail => { try { return (ext.personMenuItems?.(detail) || []).filter(x => x && x !== '-' && x.key); } catch (e) { console.warn(e); return []; } };
    const SEEN = new Map(); // les actions vues sur une vraie fiche pendant cette visite (celles qui ne viennent que dans certains cas)
    const PROBES = () => [{person: {id: -1, kind: 'human', living_status: 'deceased', first_name: '', last_name: ''}, events: [], heritage: {}, labels: []},
        {person: {id: -1, kind: 'animal', first_name: '', last_name: ''}, events: [], heritage: {animal: {id: -1}}, labels: []}];
    /** toutes les actions du menu ⋯ connues (pour la liste des réglages) : [{key, icon, name}] ; un module ajouté plus tard y vient tout seul */
    function menuCatalog(cfg = headerCfg()) {
        const out = new Map();
        const add = (k, icon, name) => { if (!k || TWIN[k] || out.has(k)) return; out.set(k, {key: k, icon: String(icon || '•'), name: String(name || k)}); };
        PROBES().forEach(d => menuOf(d).forEach(x => add(x.key, x.icon, x.name || x.label)));
        SEEN.forEach((x, k) => add(k, x.icon, x.name));
        [...cfg.on, ...cfg.off].forEach(mk => { const n = cfg.names[mk]; add(mk.slice(2), n?.[0], n?.[1] || mk.slice(2)); });
        return [...out.values()];
    }
    /** l'action du menu (clé) est-elle montrée en bouton sur la fiche affichée ? (app-sections.js : elle sort alors du menu ⋯) */
    ext.personHeadHas = key => {
        const a = document.querySelector('#workspace .person-page .person-hero-actions'); if (!a || a.classList.contains('lc-hide-all')) return false;
        const hk = TWIN[key], sel = hk ? HEAD_BUTTONS.find(b => b[0] === hk)[3] : `[data-lc-mb="${String(key).replace(/["\\]/g, '')}"]`;
        try { return !!a.querySelector(`:scope > ${sel}:not(.lc-hide)`); } catch (_) { return false; }
    };
    /** l'ordre complet de la liste : les boutons et actions rangés, puis les actions jamais rangées (dans l'ordre du menu) */
    const fullOrder = (cfg, cat) => [...cfg.order.filter(k => !isMenuKey(k) || cat.some(x => MK(x.key) === k)), ...cat.map(x => MK(x.key)).filter(k => !cfg.order.includes(k))];
    /** un bouton caché de l'en-tête, pressé depuis le menu ⋯ (montré le temps du clic : ce qu'il ouvre se place sous lui) */
    const pressHidden = el => { const was = el.classList.contains('lc-hide'); el.classList.remove('lc-hide'); try { el.click(); } finally { if (was && el.isConnected) el.classList.add('lc-hide'); } };
    /** le menu ⋯ d'une fiche (app-sections.js, menuLeft) : sans les actions montrées en bouton ni les cachées, avec les boutons
     *  mis « Dans ⋯ », dans l'ordre de la liste. null : l'en-tête n'est pas là (le menu reste celui de départ). */
    ext.personHeadMenu = (detail, list) => {
        const a = document.querySelector('#workspace .person-page .person-hero-actions'); if (!a || a.classList.contains('lc-hide-all')) return null;
        const cfg = headerCfg(), cat = menuCatalog(cfg), pos = new Map(fullOrder(cfg, cat).map((k, i) => [k, i]));
        let g = 0; const items = [];
        list.forEach(x => { if (x === '-') { g++; return; } if (!x || !x.key) return;
            const tk = TWIN[x.key], st = tk ? stateOf(cfg, tk) : stateOf(cfg, MK(x.key));
            const keep = st === 'menu' || (st === 'button' && !ext.personHeadHas(x.key)); // montré en bouton… mais pas là sur cette fiche : reste dans le menu
            if (keep) items.push({it: x, g, at: pos.get(tk || MK(x.key)) ?? 1e6 + items.length}); });
        HEAD_BUTTONS.forEach(([k, icon, name, sel]) => {
            if (k === 'more' || stateOf(cfg, k) !== 'menu') return;
            const tw = Object.keys(TWIN).find(m => TWIN[m] === k); if (tw && list.some(x => x && x.key === tw)) return; // déjà dans le menu (🖨, 🔎)
            const el = a.querySelector(`:scope > ${sel}`); if (!el) return;
            const label = String(el.getAttribute('aria-label') || el.title || i18n(name)).trim();
            items.push({it: {key: 'hb-' + k, icon, label, danger: k === 'delete', run: () => pressHidden(el)}, g: -1, at: pos.get(k) ?? 1e6});
        });
        items.sort((x, y) => x.at - y.at);
        const natural = items.every((x, i) => !i || items[i - 1].g <= x.g); // rangés comme au départ : les traits entre les groupes restent
        const out = []; items.forEach((x, i) => { if (natural && i && items[i - 1].g !== x.g) out.push('-'); out.push(x.it); });
        return out;
    };
    /* Éléments de l'en-tête (statut, 👁 Vu la dernière fois, étiquettes, boutons) et place de « ＋ Nouvelle observation » :
     * localStorage['genealogie-sheet-head'] = {order, hidden, seenPlace: name|badges|bottom, green, red, seenDetail, obsPlace, obsKey} */
    const SHEAD_KEY = 'genealogie-sheet-head';
    const HEAD_ELEMS = [['status', '🏷', 'Pastilles de statut (Sosa, vivant, suivi…)'], ['seen', '👁', 'Vu la dernière fois (fiches d’animaux)'], ['labels', '🏷', 'Étiquettes'], ['buttons', '◻', 'Boutons carrés']];
    const SEEN_PLACES = [['name', 'Sous le nom'], ['badges', 'Avec les pastilles'], ['bottom', 'En bas de l’en-tête']];
    const OBS_PLACES = [['square', 'Carré 👁＋ en premier dans la grille des boutons', 'par défaut'], ['blue', 'Bouton bleu « ＋ Observation » au-dessus de la grille', ''], ['pill', 'Pastille sous le nom', '« ＋ Nouvelle observation · vu il y a 2 j »'], ['strip', 'Bande d’actions rapides', '👁＋ Observation · 🩺＋ Santé · 📍 Trajet GPS · 🔖 Marque'], ['fab', 'Bouton rond flottant', 'en bas à droite de la fiche'], ['hidden', 'Caché', 'on passe par le bloc « 👁 Observations »']];
    function sheadCfg() {
        const v = lsGet(SHEAD_KEY, {}) || {}, keys = HEAD_ELEMS.map(x => x[0]);
        const order = Array.isArray(v.order) ? v.order.filter((k, i, l) => keys.includes(k) && l.indexOf(k) === i) : [];
        keys.forEach((k, i) => { if (!order.includes(k)) order.splice(Math.min(i, order.length), 0, k); });
        const num = (x, d, lo, hi) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
        const green = num(v.green, 7, 1, 3650), red = Math.max(green + 1, num(v.red, 30, 2, 3660));
        return {order, hidden: Array.isArray(v.hidden) ? v.hidden.filter(k => keys.includes(k)) : ['labels'], // les étiquettes sont déjà dans le bloc Identité : cachées au départ
            seenPlace: SEEN_PLACES.some(x => x[0] === v.seenPlace) ? v.seenPlace : 'name', green, red, seenDetail: v.seenDetail !== false,
            obsPlace: OBS_PLACES.some(x => x[0] === v.obsPlace) ? v.obsPlace : 'square', obsKey: v.obsKey !== false};
    }
    ext.sheetHead = sheadCfg; // 🐾 heritage-suivi-fiche.js (Vu la dernière fois), heritage-suivi.js (Animaux à retrouver : le même seuil)
    const isRO = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const profilsOn = () => !!window.LCNDA_ART?.PF;
    /** le lien « 🧩 Cette personne était… » d'une fiche : sa page de profils, ou le choix des profils s'il n'y en a pas */
    function pfAttrs(detail) {
        const p = detail?.person || {}, list = Array.isArray(detail?.heritage?.profiles) ? detail.heritage.profiles : [];
        const has = list.length || Number(p.is_artist);
        const editable = !Number(p.is_locked) && !p.kiosk && !document.documentElement.classList.contains('base-readonly');
        return has || !editable ? `data-pf-page-pid="${Number(p.id)}" data-pf-view="all"` : `data-pf-choose-pid="${Number(p.id)}"`;
    }
    /** 🐾 « ＋ Nouvelle observation » à la place choisie, et la place de « 👁 Vu la dernière fois » (rempli par heritage-suivi-fiche.js) */
    function applyAnimalHead(page, hero, detail, hc) {
        page.querySelectorAll('.lc-obs-btn, .lc-obs-blue, .lc-obs-pill, .lc-obs-strip, .lc-obs-fab').forEach(el => el.remove());
        const p = detail?.person || {}, petId = Number(detail?.heritage?.animal?.id) || 0;
        const seenOld = hero.querySelector('[data-lc-seen]');
        if (p.kind !== 'animal' || !petId) { seenOld?.remove(); return; }
        const actions = hero.querySelector('.person-hero-actions'), tools = hero.querySelector('.person-hero-tools'), info = hero.querySelector('h2')?.parentElement;
        if (!isRO()) {
            const key = hc.obsKey && A().keys?.html ? '' : '';
            const at = `data-sv-new-obs="${petId}"${hc.obsKey ? ' data-shortcut="O"' : ''}`;
            if (hc.obsPlace === 'square' && actions) actions.insertAdjacentHTML('afterbegin', `<button type="button" class="icon-action lc-obs-btn" ${at} title="＋ Nouvelle observation" aria-label="＋ Nouvelle observation">👁＋</button>${key}`);
            if (hc.obsPlace === 'blue' && tools) (actions || tools).insertAdjacentHTML('beforebegin', `<button type="button" class="button small lc-obs-blue" ${at}>＋ Observation</button>`);
            if (hc.obsPlace === 'pill' && info) info.insertAdjacentHTML('beforeend', `<button type="button" class="lc-obs-pill" ${at}>＋ Nouvelle observation<span data-lc-obs-ago></span></button>`);
            if (hc.obsPlace === 'strip') hero.insertAdjacentHTML('afterend', `<div class="lc-obs-strip" role="group" aria-label="Ajouter au suivi"><span class="section-label">Ajouter</span><button type="button" class="button small secondary" ${at}>👁＋ Observation</button><button type="button" class="button small secondary" data-sv-health-new="${petId}">🩺＋ Santé</button><button type="button" class="button small secondary" data-sv-import="${petId}">📍 Trajet GPS</button><button type="button" class="button small secondary" data-lc-mark-new="${petId}">🔖 Marque</button></div>`);
            if (hc.obsPlace === 'fab') page.insertAdjacentHTML('beforeend', `<button type="button" class="lc-obs-fab" ${at} title="＋ Nouvelle observation" aria-label="＋ Nouvelle observation">👁＋</button>`);
        }
        // 👁 Vu la dernière fois : la place est posée ici, heritage-suivi-fiche.js la remplit
        const seenOn = !hc.hidden.includes('seen');
        if (!seenOn) { seenOld?.remove(); return; }
        const seen = seenOld || document.createElement('div');
        seen.className = `lc-seen is-${hc.seenPlace}${hc.seenDetail ? '' : ' is-compact'}`; seen.setAttribute('data-lc-seen', String(petId));
        const status = hero.querySelector('.person-hero-status');
        if (hc.seenPlace === 'badges' && status) status.appendChild(seen);
        else if (hc.seenPlace === 'bottom') hero.appendChild(seen);
        else if (info) { const meta = info.querySelector('.person-meta'); if (meta) meta.after(seen); else info.appendChild(seen); }
        ext.suivi?.fillSeen?.(seen, detail);
    }
    function applyHeader(detail) {
        const page = document.querySelector('#workspace .person-page'); if (!page) return;
        const hero = page.querySelector('.person-hero'); if (!hero) return;
        const cfg = headerCfg(), p = detail?.person || {}, hc = sheadCfg();
        page.classList.toggle('lc-hero-off', cfg.frame === 'hide');
        const actions = hero.querySelector('.person-hero-actions'), status = hero.querySelector('.person-hero-status'), tools = hero.querySelector('.person-hero-tools');
        hero.querySelectorAll('[data-lc-pf]').forEach(el => el.remove());
        const pfSt = liveState(cfg, 'profils'), pfShown = profilsOn() && p.kind !== 'animal' && p.id && pfSt !== 'hidden';
        if (pfShown && pfSt === 'button' && cfg.pf === 'badges' && status) status.insertAdjacentHTML('beforeend', `<button type="button" class="lc-pf-link" data-lc-pf ${pfAttrs(detail)} title="Ouvrir la page « Cette personne était… » (ses profils)">🧩 Cette personne était…</button>`);
        try { applyAnimalHead(page, hero, detail, hc); } catch (e) { console.warn(e); }
        // éléments de l'en-tête : étiquettes (en option), ordre et visibilité dans la colonne de droite
        hero.querySelector('.lc-hero-labels')?.remove();
        if (tools && !hc.hidden.includes('labels') && (detail?.labels || []).length && A().labelChip) tools.insertAdjacentHTML('beforeend', `<div class="lc-hero-labels">${detail.labels.map(l => A().labelChip(l)).join('')}</div>`);
        if (tools) {
            const el = {status, labels: tools.querySelector('.lc-hero-labels'), buttons: actions};
            const blue = tools.querySelector('.lc-obs-blue');
            hc.order.forEach(k => { const x = el[k]; if (!x || x.parentElement !== tools) return; if (k === 'buttons' && blue) tools.appendChild(blue); tools.appendChild(x); });
            if (status) status.classList.toggle('lc-hide', hc.hidden.includes('status'));
            if (actions) actions.classList.toggle('lc-hide-all', hc.hidden.includes('buttons'));
        }
        if (!actions) return;
        if (pfShown && (cfg.pf === 'button' || pfSt === 'menu')) actions.insertAdjacentHTML('beforeend', `<button type="button" class="icon-action lc-pf-btn" data-lc-pf ${pfAttrs(detail)} title="🧩 Cette personne était… : ouvrir sa page de profils" aria-label="Cette personne était… : ses profils">🧩</button>`);
        // les actions du menu ⋯ cochées : un bouton carré chacune (même icône, son nom en bulle, le même clic que dans le menu)
        actions.querySelectorAll(':scope > [data-lc-mb]').forEach(el => el.remove());
        const menu = isRO() ? [] : menuOf(detail);
        menu.forEach(x => { if (!TWIN[x.key] && !SEEN.has(x.key)) SEEN.set(x.key, {icon: x.icon, name: x.name || x.label}); });
        const known = new Set();
        [...cfg.order, ...cfg.on.filter(k => !cfg.order.includes(k))].forEach(k => {
            if (isMenuKey(k)) {
                const it = cfg.on.includes(k) && menu.find(x => MK(x.key) === k); if (!it || TWIN[it.key]) return;
                const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-action lc-mb-btn'; b.dataset.lcMb = it.key;
                const lab = String(it.label || it.name || ''); b.title = lab; b.setAttribute('aria-label', lab); b.textContent = String(it.icon || '•');
                known.add(b); actions.appendChild(b); return;
            }
            const def = HEAD_BUTTONS.find(b => b[0] === k); const el = def && actions.querySelector(`:scope > ${def[3]}`); if (!el) return;
            known.add(el); if (k !== 'more') el.classList.toggle('lc-hide', liveState(cfg, k) !== 'button'); actions.appendChild(el);
        });
        [...actions.children].forEach(el => { if (!known.has(el)) actions.appendChild(el); }); // les boutons d'autres outils restent, à la fin
        // ⋯ : là tant qu'il reste une action dans le menu (rien à y montrer : il s'efface)
        const more = actions.querySelector(':scope > [data-fsec-hero-more]');
        if (more) { let left = 1; try { left = (ext.personMenuLeft?.(detail) || [1]).filter(x => x !== '-').length; } catch (_) {} more.classList.toggle('lc-hide', !left); }
        actions.classList.toggle('lc-cols-2', cfg.lay === 'c2'); actions.classList.toggle('lc-rows-2', cfg.lay === 'r2');
    }
    // le clic sur une action du menu ⋯ montrée en bouton : la même action que dans le menu
    document.addEventListener('click', async e => {
        const b = e.target.closest?.('#workspace .person-hero-actions > [data-lc-mb]'); if (!b) return;
        e.preventDefault();
        const det = A().state?.currentPerson, it = menuOf(det).find(x => x.key === b.dataset.lcMb); if (!it) return;
        try { await it.run(); } catch (err) { console.warn(err); }
        setTimeout(refreshPerson, 0); // « Masquer / Afficher le lien de parenté » : la bulle suit
    });
    ext.afterPerson = ext.afterPerson || [];
    // après les autres outils qui ajoutent leur bouton (✨ du diaporama…) : au tour suivant
    ext.afterPerson.push(detail => { applyHeader(detail); setTimeout(() => applyHeader(detail), 0); });

    function headerPreviewHtml(cfg) {
        const cat = menuCatalog(cfg), icon = k => (isMenuKey(k) ? (cat.find(x => MK(x.key) === k)?.icon || cfg.names[k]?.[0] || '•') : HEAD_BUTTONS.find(b => b[0] === k)[1]);
        const moreLeft = cat.some(x => stateOf(cfg, MK(x.key)) === 'menu') || HEAD_KEYS.some(k => stateOf(cfg, k) === 'menu');
        const shown = [...cfg.order, ...cfg.on.filter(k => !cfg.order.includes(k))].filter(k => (k === 'more' ? moreLeft : stateOf(cfg, k) === 'button') && (k !== 'profils' || cfg.pf === 'button'));
        const pfBadge = stateOf(cfg, 'profils') === 'button' && cfg.pf === 'badges';
        if (cfg.frame === 'hide') return `<div class="lc-hh-prev is-off"><span>Cadre du haut masqué : la fiche commence par les parents, conjoints et enfants, puis les blocs.</span></div>`;
        return `<div class="lc-hh-prev" aria-hidden="true"><div class="lc-hh-id">${UI().avatarOn?.() && UI().avatar ? UI().avatar({first_name: 'Louise', last_name: 'BORIE', gender: 'female'}, 34, {noSosa: true}) : '<span class="lc-hh-av">LB</span>'}<span><small>FICHE INDIVIDUELLE</small><b>Louise BORIE</b></span></div>
            <div class="lc-hh-badges"><span class="ui-badge is-sosa">Sosa 64</span><span class="ui-badge is-yellow">À vérifier</span><span class="ui-badge is-grey">Hors généalogie</span><span class="ui-badge artist-badge">🎨 Artiste</span>${pfBadge ? '<span class="lc-pf-link">🧩 Cette personne était…</span>' : ''}</div>
            <div class="lc-hh-btns${cfg.lay === 'c2' ? ' lc-cols-2' : cfg.lay === 'r2' ? ' lc-rows-2' : ''}">${shown.map(k => `<span class="lc-hh-btn${k === 'obs' ? ' is-obs' : ''}">${esc(icon(k))}</span>`).join('')}</div></div>`;
    }
    const HH_STATES = [['button', 'Bouton'], ['menu', 'Dans ⋯'], ['hidden', 'Caché']];
    /** une ligne de la liste : ⠿, l'icône et le nom, puis Bouton / Dans ⋯ / Caché (⋯ : toujours un bouton tant qu'il contient quelque chose) */
    function hhRowHtml(cfg, cat, k, i) {
        const menu = isMenuKey(k), c = menu ? cat.find(x => MK(x.key) === k) : null, b = menu ? null : HEAD_BUTTONS.find(x => x[0] === k); if (!c && !b) return '';
        const nm = menu ? i18n(c.name) : i18n(b[2]), icon = menu ? c.icon : b[1], more = k === 'more', st = stateOf(cfg, k);
        const note = more ? i18n('Toujours là tant qu’il reste une action dedans.') : menu ? i18n('Action du menu ⋯') : k === 'profils' && !profilsOn() ? i18n('Outil des profils pas chargé.') : k === 'obs' ? i18n('Seulement sur les fiches d’animaux.') : '';
        const seg = `<div class="segmented lc-hh-seg" role="radiogroup" aria-label="${esc(i18n('Où mettre « {nm} »', {nm}))}">${HH_STATES.map(([v, l]) => `<button type="button" role="radio" data-hh-st="${v}" class="${st === v ? 'is-active' : ''}" aria-checked="${st === v}" tabindex="${st === v ? 0 : -1}"${(more && v !== 'button') || (k === NO_HIDE && v === 'hidden') ? ' disabled' : ''}>${esc(i18n(l))}</button>`).join('')}</div>`;
        return `<div class="order-row has-visibility lc-hh-row${menu ? ' lc-hh-mrow' : ''} is-${st}" data-order-key="${esc(k)}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><span class="lc-hh-ico" aria-hidden="true">${esc(icon === '•' ? '' : icon)}</span><b>${esc(nm)}${note ? ` <small class="muted">${esc(note)}</small>` : ''}</b>${seg}<span class="page-actions"><button type="button" class="icon-button small" data-hh-move="-1" title="${esc(i18n('Monter'))}" aria-label="${esc(i18n('Monter'))}">↑</button><button type="button" class="icon-button small" data-hh-move="1" title="${esc(i18n('Descendre'))}" aria-label="${esc(i18n('Descendre'))}">↓</button></span></div>`;
    }
    const hhListHtml = (cfg = headerCfg(), cat = menuCatalog(cfg)) => fullOrder(cfg, cat).map((k, i) => hhRowHtml(cfg, cat, k, i)).join('');
    /** la liste lue : l'ordre et les trois états (une action pas montrée ici, module pas chargé, garde son réglage) */
    function readHhList(list, prev = headerCfg()) {
        const rows = [...list.querySelectorAll('.order-row[data-order-key]')], keys = rows.map(r => r.dataset.orderKey), cat = menuCatalog(prev);
        const st = r => r.querySelector('[data-hh-st].is-active')?.dataset.hhSt || 'button';
        const pick = (menu, s) => rows.filter(r => isMenuKey(r.dataset.orderKey) === menu && r.dataset.orderKey !== 'more' && st(r) === s).map(r => r.dataset.orderKey);
        const on = [...pick(true, 'button'), ...prev.on.filter(k => !keys.includes(k))], off = [...pick(true, 'hidden'), ...prev.off.filter(k => !keys.includes(k))];
        const names = Object.fromEntries([...on, ...off].map(k => { const c = cat.find(x => MK(x.key) === k); return [k, c ? [c.icon, c.name] : prev.names[k] || ['•', k.slice(2)]]; }));
        return {order: [...keys, ...prev.order.filter(k => !keys.includes(k))], hidden: [...pick(false, 'hidden'), ...prev.hidden.filter(k => !keys.includes(k))], inMenu: [...pick(false, 'menu'), ...prev.inMenu.filter(k => !keys.includes(k))], on, off, names};
    }
    /** Bouton / Dans ⋯ / Caché : un clic (ou ← → au clavier) change l'état de la ligne, puis « change » part de la ligne (enregistré tout seul) */
    function bindHhList(list) {
        if (!list || list.dataset.hhSeg) return; list.dataset.hhSeg = '1';
        const set = b => { const row = b.closest('.order-row'), seg = b.closest('.lc-hh-seg'); if (!row || b.disabled || b.classList.contains('is-active')) return false;
            seg.querySelectorAll('[data-hh-st]').forEach(x => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
            HH_STATES.forEach(([v]) => row.classList.toggle('is-' + v, v === b.dataset.hhSt));
            row.dispatchEvent(new Event('change', {bubbles: true})); return true; };
        list.addEventListener('click', e => { const b = e.target.closest('[data-hh-st]'); if (b) { e.preventDefault(); set(b); } });
        list.addEventListener('keydown', e => {
            const b = e.target.closest?.('[data-hh-st]'); if (!b || e.altKey || !/^Arrow(Left|Right)$/.test(e.key)) return;
            const all = [...b.closest('.lc-hh-seg').querySelectorAll('[data-hh-st]:not([disabled])')], i = all.indexOf(b); if (all.length < 2) return;
            e.preventDefault(); const n = all[(i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]; set(n); n.focus();
        });
        if (A().setupDragOrder) A().setupDragOrder(list);
        list.addEventListener('dragend', () => setTimeout(() => list.dispatchEvent(new Event('change', {bubbles: true})), 0));
        list.addEventListener('click', e => { const b = e.target.closest('[data-hh-move]'); if (!b) return; const row = b.closest('.order-row');
            if (b.dataset.hhMove === '-1' && row.previousElementSibling) row.after(row.previousElementSibling); else if (b.dataset.hhMove === '1' && row.nextElementSibling) row.before(row.nextElementSibling);
            renumber(list); b.focus(); list.dispatchEvent(new Event('change', {bubbles: true})); });
    }
    function headerPanelHtml() {
        const cfg = headerCfg(), cat = menuCatalog(cfg);
        const radio = (name, value, cur, label, help = '') => `<label class="lc-hh-radio"><input type="radio" name="${name}" value="${value}" ${String(cur) === String(value) ? 'checked' : ''}><span>${label}${help ? `<small>${help}</small>` : ''}</span></label>`;
        return `<section class="person-block-config" id="lc-person-header"><header><span class="eyebrow">FICHES PERSONNES ET ANIMAUX</span><h3 data-help="Le grand cadre en haut de chaque fiche : le nom, les badges (Sosa, À vérifier, Hors généalogie, Artiste) et la colonne de boutons carrés. Tu peux le masquer pour une fiche épurée (diaporama), ranger les boutons, les cacher, les mettre sur 2 colonnes." data-help-faq="en-tête de la fiche">En-tête de la fiche</h3><p>Le cadre du haut (nom, badges, boutons carrés) de toutes les fiches de personnes et d’animaux. Glisse les boutons pour changer leur ordre ; pour chacun : « Bouton », « Dans ⋯ » ou « Caché ».</p></header>
            <div class="design-order-grid block-grid">
            <section class="maintenance-panel order-editor block-order-editor lc-hh-panel"><div class="item-title-row"><h3>Le cadre du haut</h3></div>
                <fieldset class="lc-hh-set"><legend>${i18n('Cadre')}</legend>${radio('lc-hh-frame', 'show', cfg.frame, 'Afficher le cadre (défaut)')}${radio('lc-hh-frame', 'hide', cfg.frame, 'Masquer tout le cadre', 'Fiche épurée, pour un diaporama : ni nom, ni badges, ni boutons en haut.')}</fieldset>
                <fieldset class="lc-hh-set"><legend>Boutons carrés</legend>${radio('lc-hh-lay', 'r2', cfg.lay, 'Sur 2 lignes (défaut)', 'Les boutons côte à côte, en deux rangées.')}${radio('lc-hh-lay', 'c1', cfg.lay, 'Sur 1 colonne')}${radio('lc-hh-lay', 'c2', cfg.lay, 'Sur 2 colonnes')}</fieldset>
                <fieldset class="lc-hh-set"><legend>Lien « 🧩 Cette personne était… »</legend>${radio('lc-hh-pf', 'button', cfg.pf, 'Un bouton carré 🧩, dans la colonne des boutons')}${radio('lc-hh-pf', 'badges', cfg.pf, 'En bas de la colonne des badges', 'Sous À vérifier, Hors généalogie, Artiste.')}<small class="muted">Il est caché au départ : choisis « Bouton » pour « 🧩 » dans la liste des boutons pour le montrer. Pas sur les fiches d’animaux.</small></fieldset>
                <span class="section-label">Aperçu</span><div data-hh-preview>${headerPreviewHtml(cfg)}</div>
                <div class="page-actions action-zone"><button class="button small secondary" type="button" data-hh-reset>↺ Remettre comme au départ</button></div>
            </section>
            <section class="maintenance-panel order-editor block-order-editor" id="lc-hh-buttons"><div class="item-title-row"><h3>Ordre et visibilité des boutons</h3></div>
                <p class="muted lc-hh-k2">${esc(i18n('Pour chaque bouton et chaque action du menu ⋯ : « Bouton » (un carré dans l’en-tête), « Dans ⋯ » (dans le menu ⋯) ou « Caché » (nulle part). L’ordre de la liste vaut aussi dans le menu ⋯.'))}</p>
                <div class="order-list block-order-list lc-hh-order" id="lc-hh-order">${hhListHtml(cfg, cat)}</div>
                <p class="muted lc-hh-k2">${esc(i18n('Gardé tout seul. Glisse ⠿, ou Alt + ↑ / ↓ au clavier. Certaines actions ne viennent que sur certaines fiches.'))}</p>
            </section></div>
            <div data-lcd-a4-host></div></section>`; // la forme de l'en-tête (A4, grands aperçus) après les boutons : sinon on ne les trouve plus
    }
    function readHeaderPanel(box) {
        const val = n => box.querySelector(`input[name="${n}"]:checked`)?.value;
        const prev = headerCfg(), l = readHhList(box.querySelector('#lc-hh-order'), prev);
        return {v: 2, frame: val('lc-hh-frame') === 'hide' ? 'hide' : 'show', order: l.order, hidden: l.hidden, inMenu: l.inMenu,
            lay: ['c1', 'c2', 'r2'].includes(val('lc-hh-lay')) ? val('lc-hh-lay') : 'r2', pf: val('lc-hh-pf') === 'badges' ? 'badges' : 'button', on: l.on, off: l.off, names: l.names};
    }
    const refreshPerson = () => { const det = A().state?.currentPerson; if (det && document.querySelector('#workspace .person-page')) applyHeader(det); };
    function bindHeaderPanel(box) {
        if (!box || box.dataset.hhBound) return; box.dataset.hhBound = '1';
        const list = box.querySelector('#lc-hh-order');
        bindHhList(list);
        // K2 : chaque changement est gardé tout de suite (plus de bouton « Enregistrer l’en-tête »)
        const save = () => { const v = readHeaderPanel(box); box.querySelector('[data-hh-preview]').innerHTML = headerPreviewHtml(v); if (JSON.stringify(v) !== JSON.stringify(headerCfg())) { lsSet(HEADER_KEY, v); refreshPerson(); } };
        box.addEventListener('change', e => { if (e.target.closest('[data-lcd-sec]')) return; save(); });
        const redraw = () => { const nb = document.getElementById('lc-person-header'); if (!nb) return; nb.outerHTML = headerPanelHtml(); const fresh = document.getElementById('lc-person-header'); bindHeaderPanel(fresh); ext.designsA4Frame?.(fresh.querySelector('[data-lcd-a4-host]')); UI().scan?.(fresh); };
        box.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || b.closest('[data-lcd-sec]')) return;
            if (b.matches('[data-hh-reset]')) { try { localStorage.removeItem(HEADER_KEY); } catch (_) {} redraw(); refreshPerson(); }
        });
    }
    /* ⚙️ Boutons de l'en-tête… (menu ⋯ de la fiche) : la liste dans une fenêtre, sur la fiche ; chaque changement se voit tout de suite
     * (↶ Annuler, « ↺ Remettre comme au départ » : seulement les boutons, pas le cadre ni la disposition), « Plus de réglages » → Réglages. */
    function openHeadButtons() {
        if (!ext.openDialog) { window.LCNDA_SECTIONS?.openSheetsPage?.('lc-hh-buttons'); return null; }
        const dlg = ext.openDialog({eyebrow: i18n('⚙️ EN-TÊTE DE LA FICHE'), title: i18n('Boutons de l’en-tête'), wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="lc-hh-dlg order-editor"><p class="muted">${esc(i18n('Pour chaque bouton : « Bouton » (un carré dans l’en-tête), « Dans ⋯ » (dans le menu ⋯) ou « Caché » (nulle part). Glisse ⠿, ou Alt + ↑ / ↓, pour l’ordre : il vaut aussi dans le menu ⋯.'))}</p>
                <div class="lc-hh-dlg-foot"><button type="button" class="button small secondary" data-ui-reset>${esc(i18n('↺ Remettre comme au départ'))}</button><button type="button" class="link-button" data-hh-settings>${esc(i18n('Plus de réglages de l’en-tête (Réglages)'))} ↗</button></div>
                <div class="order-list block-order-list lc-hh-order" data-hh-list>${hhListHtml()}</div></div>`}); // ↺ et le lien en haut : la liste est longue
        dlg.classList.add('lc-hh-modal');
        const list = dlg.querySelector('[data-hh-list]');
        bindHhList(list);
        ['input', 'change'].forEach(ev => dlg.addEventListener(ev, () => { dlg.dataset.dirty = ''; })); // tout s'applique tout de suite : rien à perdre en fermant
        const draw = () => { list.innerHTML = hhListHtml(); UI().scan?.(list); };
        const BTN_FIELDS = ['order', 'hidden', 'inMenu', 'on', 'off', 'names'];
        UI().autoSaveDialog?.(dlg, {keys: [HEADER_KEY], label: i18n('Boutons de l’en-tête'),
            save: () => { const prev = headerCfg(), v = {...prev, ...readHhList(list, prev)}; if (JSON.stringify(v) !== JSON.stringify(prev)) { lsSet(HEADER_KEY, v); refreshPerson(); } },
            reload: () => { draw(); refreshPerson(); },
            reset: () => { const v = lsGet(HEADER_KEY, null); if (!v || typeof v !== 'object') return; BTN_FIELDS.forEach(k => delete v[k]); v.v = 2; lsSet(HEADER_KEY, v); refreshPerson(); }});
        dlg.querySelector('[data-hh-settings]').addEventListener('click', () => { dlg.close(); window.LCNDA_SECTIONS?.openSheetsPage?.('lc-hh-buttons'); });
        UI().scan?.(dlg);
        return dlg;
    }
    ext.openHeadButtons = openHeadButtons;
    ext.headButtonsList = {bind: bindHhList, STATES: HH_STATES}; // 🕵️ la même liste ailleurs (« Boutons du haut » d'une enquête, heritage-enquete-perso.js) : lignes .order-row + .lc-hh-seg
    /* ── Ordre et visibilité des éléments de l'en-tête, place de « ＋ Nouvelle observation » (K2) ── */
    const seenBadge = (kind, txt) => (UI().badge ? UI().badge(txt, kind) : `<span class="ui-badge is-${kind}">${esc(txt)}</span>`);
    function headElemsPanelHtml() {
        const hc = sheadCfg(), seg = (name, list, cur) => `<div class="segmented lc-sh-seg" role="radiogroup">${list.map(([v, l]) => `<button type="button" role="radio" data-sh-set="${name}" data-v="${v}" class="${cur === v ? 'is-active' : ''}" aria-checked="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
        const row = (k, i) => { const d = HEAD_ELEMS.find(x => x[0] === k); return `<div class="order-row has-visibility" data-order-key="${k}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><label class="order-visible" title="Afficher"><input type="checkbox" data-sh-show aria-label="${i18n('Afficher « {nm} »', {nm: esc(i18n(d[2]))})}" ${hc.hidden.includes(k) ? '' : 'checked'}></label><span class="lc-hh-ico" aria-hidden="true">${d[1]}</span><b>${esc(d[2])}</b><span class="page-actions"><button type="button" class="icon-button small" data-sh-move="-1" title="Monter" aria-label="Monter">↑</button><button type="button" class="icon-button small" data-sh-move="1" title="Descendre" aria-label="Descendre">↓</button></span></div>${k === 'seen' ? `<div class="lc-sh-seen${hc.hidden.includes('seen') ? ' is-dim' : ''}"><div class="lc-sh-line"><span>${i18n('Place')}</span>${seg('seenPlace', SEEN_PLACES, hc.seenPlace)}</div><div class="lc-sh-line"><label>Vert jusqu’à <input type="number" min="1" max="3650" data-unit="jours" data-sh-num="green" value="${hc.green}"></label><label>· Pas revu au bout de <input type="number" min="2" max="3660" data-unit="jours" data-sh-num="red" value="${hc.red}"></label></div>${UI().toggleHtml ? UI().toggleHtml('Montrer le lieu et la personne', {checked: hc.seenDetail, attrs: 'data-sh-check="seenDetail"', sub: 'Éteint : seulement la pastille « Vu hier ».'}) : ''}<small class="muted">« Pas revu au bout de… » sert aussi au bloc « Animaux à retrouver » du Suivi : un seul seuil.</small></div>` : ''}`; };
        const pv = `<div class="lc-sh-pv" aria-hidden="true"><div class="lc-sh-pv-head"><span class="lc-hh-av">🐦</span><span><small>🐾 FICHE ANIMAL · CORNEILLE NOIRE</small><b>Gaston</b>${hc.hidden.includes('seen') ? '' : `<span class="lc-sh-pv-seen">${seenBadge('green', 'Vu hier')}${hc.seenDetail ? ' 17 h 40 · 📍 Buttes-Chaumont ↗ · par Antoine LEROY' : ''}</span>`}</span><span class="lc-hh-btns">${['👁＋', '🔖', '🗑', '🔓', '🕘', '☆'].map((x, i) => `<span class="lc-hh-btn${i ? '' : ' is-obs'}">${x}</span>`).join('')}</span></div>
            <div class="lc-sh-pv-badges">${seenBadge('green', 'Vu hier')}${seenBadge('yellow', 'Vu il y a 12 jours')}${seenBadge('red', i18n('Pas revu depuis {n} jours', {n: hc.red + 15}))}${seenBadge('grey', 'Jamais vu depuis le baguage')}</div></div>`;
        return `<section class="person-block-config" id="lc-head-elems"><header><span class="eyebrow">FICHES PERSONNES ET ANIMAUX</span><h3>Ordre et visibilité des éléments de l’en-tête</h3><p>Ce qui s’affiche sous le nom et à côté du statut. Glisse pour changer l’ordre ; décoche pour masquer. Gardé tout de suite.</p></header>
            <div class="ui-notice ui-notice-info lc-sh-a4"><span class="ui-notice-ic" aria-hidden="true">👤</span><span>La forme de l’en-tête et la place des pastilles (à droite ou sous le nom) : « Forme de l’en-tête », plus bas sur cette page.</span></div>
            <div class="design-order-grid block-grid"><section class="maintenance-panel order-editor block-order-editor"><div class="order-list block-order-list" id="lc-sh-order">${hc.order.map(row).join('')}</div></section>
            <section class="maintenance-panel order-editor block-order-editor"><div class="item-title-row"><h3>Aperçu</h3></div>${pv}</section></div></section>`;
    }
    function obsPlacePanelHtml() {
        const hc = sheadCfg();
        const mini = k => `<span class="lc-op-mini is-${k}" aria-hidden="true"><i class="n"></i>${k === 'pill' ? '<i class="p"></i>' : ''}<i class="g">${k === 'blue' ? '<b class="w"></b>' : ''}${[0, 1, 2, 3].map(i => `<b class="${i === 0 && k === 'square' ? 'o' : ''}"></b>`).join('')}</i>${k === 'strip' ? '<i class="s"></i>' : ''}${k === 'fab' ? '<i class="f"></i>' : ''}</span>`;
        return `<section class="person-block-config" id="lc-obs-place"><header><span class="eyebrow">FICHES ANIMAUX</span><h3>Place de « ＋ Nouvelle observation »</h3><p>Le bouton pour noter qu’on a vu l’animal. Seulement sur les fiches d’animaux.</p></header>
            <div class="maintenance-panel lc-op-panel"><div class="lc-op-list" role="radiogroup" aria-label="Place de ＋ Nouvelle observation">${OBS_PLACES.map(([k, t, sub]) => `<label class="lc-op${hc.obsPlace === k ? ' is-active' : ''}"><input type="radio" name="lc-obs-place" value="${k}" ${hc.obsPlace === k ? 'checked' : ''}>${mini(k)}<span><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></label>`).join('')}</div>
            ${UI().toggleHtml ? UI().toggleHtml('Touche O pour une nouvelle observation', {checked: hc.obsKey, attrs: 'data-sh-check="obsKey"', sub: 'Ignorée dans une case de texte ; réglable dans Raccourcis clavier.'}) : ''}
            <p class="muted">Le carré suit aussi « Ordre et visibilité des boutons » plus haut (ligne 01).</p></div></section>`;
    }
    function readSheadPanels() {
        const hc = sheadCfg(), rows = [...document.querySelectorAll('#lc-sh-order .order-row')];
        if (rows.length) { hc.order = rows.map(r => r.dataset.orderKey); hc.hidden = rows.filter(r => !r.querySelector('[data-sh-show]').checked).map(r => r.dataset.orderKey); }
        document.querySelectorAll('[data-sh-num]').forEach(i => { hc[i.dataset.shNum] = Number(i.value) || hc[i.dataset.shNum]; });
        document.querySelectorAll('[data-sh-check]').forEach(i => { hc[i.dataset.shCheck] = i.checked; });
        const op = document.querySelector('input[name="lc-obs-place"]:checked'); if (op) hc.obsPlace = op.value;
        return hc;
    }
    function bindSheadPanels() {
        const boxes = ['lc-head-elems', 'lc-obs-place'].map(id => document.getElementById(id)).filter(Boolean);
        const redraw = () => { const a = document.getElementById('lc-head-elems'), b = document.getElementById('lc-obs-place'); if (a) a.outerHTML = headElemsPanelHtml(); if (b) b.outerHTML = obsPlacePanelHtml(); bindSheadPanels(); UI().scan?.(document.getElementById('lc-head-elems')); UI().scan?.(document.getElementById('lc-obs-place')); };
        const save = (again = true) => { const v = readSheadPanels(); if (v.red <= v.green) v.red = v.green + 1; lsSet(SHEAD_KEY, v); refreshPerson(); if (again) redraw(); };
        boxes.forEach(box => {
            if (box.dataset.shBound) return; box.dataset.shBound = '1';
            const list = box.querySelector('#lc-sh-order'); if (list && A().setupDragOrder) A().setupDragOrder(list);
            box.addEventListener('change', e => { if (e.target.matches('[data-sh-num]') && document.activeElement === e.target) { save(false); return; } save(); });
            list?.addEventListener('dragend', () => setTimeout(save, 0));
            box.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.matches('[data-sh-move]')) { const row = b.closest('.order-row'), rows = [...list.querySelectorAll('.order-row')], i = rows.indexOf(row), j = i + Number(b.dataset.shMove); if (j < 0 || j >= rows.length) return; const v = readSheadPanels(); v.order.splice(j, 0, v.order.splice(i, 1)[0]); lsSet(SHEAD_KEY, v); refreshPerson(); redraw(); document.querySelector(`#lc-sh-order [data-order-key="${row.dataset.orderKey}"] [data-sh-move="${b.dataset.shMove}"]`)?.focus(); return; }
                if (b.matches('[data-sh-set]')) { const v = readSheadPanels(); v[b.dataset.shSet] = b.dataset.v; lsSet(SHEAD_KEY, v); refreshPerson(); redraw(); }
            });
        });
    }

    /* ═════════════════════════ 3. Boutons en haut à droite ═════════════════════════
     * Réglages → Apparence → « Boutons en haut à droite » : la même liste que les boutons de la fiche (⠿, numéro, case, glisser,
     * Alt + ↑ / ↓), gardée toute seule (K2 : « ✓ Enregistré », « ↶ Annuler »), ↺ Remettre comme au départ, aperçu.
     * localStorage['genealogie-topbar-buttons'] = {order: [clés], hidden: [clés]}.
     * 🧮 et 🧓 gardent leur réglage à eux (une seule valeur, que la liste et leurs interrupteurs changent tous les deux) :
     * 🧮 = genealogie-calculette.topButton, 🧓 = « Montrer le bouton » du mode simple (forAll). */
    const TB_KEY = 'genealogie-topbar-buttons';
    const TB_ITEMS = [ // [clé, sélecteur, icône, nom]
        ['split', '#side-panel-open', '◫', 'Diviser l’écran en deux'],
        ['window', '#new-window-open', '↗', 'Ouvrir cet écran dans une nouvelle fenêtre'],
        ['kiosk', '#kiosk-toggle', '🔒', 'Mode consultation (la famille regarde sans rien modifier)'],
        ['simple', '#mode-simple-open', '🧓', 'Mode grand-parent'], // 🧓 avant « Mode simple » (maquette look-navigation-bilan.html)
        ['calc', '#calculette-open', '🧮', 'Calculette'],
        ['aia', '#aia-open', '🤖', 'Assistant IA'], // 🤖 heritage-assistant-ia.js : seulement s'il est allumé (Réglages → 🤖 IA)
        ['report', '#report-problem-open', '🐞', 'Signaler un bug'],
        ['bell', '#succ-bell-open', '🔔', 'Échéances du jour (usage successoral seulement)'], // 🔔 retards et aujourd'hui, tous les dossiers (heritage-successoral-outils.js)
        ['succ', '#succ-filter-open', '⚖️', 'Dossiers de succession (usage successoral seulement)'], // ⚖️ filtre de toute l'app (heritage-successoral-dossiers.js)
        ['glock', '#glock-now', '🔐', 'Verrouiller maintenant (généalogie protégée par un mot de passe)'], // 🔐 app-verrou.js, caché au départ
        ['basket', '#cx-pill', '🧺', 'Mon panier (seulement quand il n’est pas vide)'], // 🧺 heritage-connexions.js : posé tout seul quand le panier n'est pas vide ; ici, une ligne pour le ranger
        ['lan', '#rl-pill', '📶', 'Qui regarde ? Le partage sur le réseau de la maison (🖧 N)'], // 🖧 app-reseau-local.js : seulement quand le partage est ouvert
        ['loans', '[data-crp-bell]', '🔔', 'Retours de prêt du catalogue (🔔 N)'], // 🔔 heritage-catalogue-plus-b.js : seulement quand un prêt revient dans les 14 jours
        ['genealogies', '#genealogy-switch', '🌳', 'Mes généalogies (changer, en créer une autre)'],
        ['jeveux', '#jv-open', '🧭', 'Je veux… (dire ce qu’on veut faire, l’app y emmène)'], // 🧭 app-je-veux.js : son réglage à lui (Réglages → 🧭 Je veux…), caché au départ
        ['notes', '#notes-rapides-open', '📝', 'Notes rapides (un bloc-notes au-dessus de l’écran)'], // 📝 app-notes-rapides.js : montré au départ, jamais en consultation
        ['aide', '#aide-haut-open', '?', 'Aide : la FAQ et « Je veux faire »'], // ❓ app-aide-haut.js : montré au départ, le dernier avant le compteur
        ['infos', '#lc-infos', '🕘', 'Infos (heure, nombre de personnes)'], // 🕘 le bloc d'infos (app-barre-infos.js) : tout à droite au départ ; caché = plus de compteur
    ];
    /** ⚖️ seulement en usage « Généalogiste successoral » : sinon la ligne n'apparaît pas dans la liste */
    const succUsage = () => { const c = lsGet('genealogie-usage', null); return Array.isArray(c?.usages) && c.usages.includes('successoral'); };
    const TB_OWN = ['simple', 'calc', 'glock', 'jeveux']; // ceux-là : leur réglage à eux (🔐 : genealogie-verrou-bouton, caché au départ)
    const glockShown = () => lsGet('genealogie-verrou-bouton', false) === true;
    /* Les raccourcis vers les outils, cachés au départ (cochés un par un) : chaque outil de 🛠️ Outils de modification
     * (Listes → Outils de modification, sur son onglet) et chaque partie d'Enquêtes (🔍 Enquêtes, 📷 Enquête photo, 🔦 Battue, 📚 Atelier, 🧩 Tableaux, 📌 Pistes).
     * Montrés : localStorage['genealogie-topbar-buttons'].on = [clés] ; ce que fait le clic : .mode = {clé: 'new'} (un nouveau projet ;
     * sinon la liste des projets de l'outil). */
    const TB_ENQ = [['enquetes', '🔍', 'Enquêtes'], ['photo', '📷', 'Enquête photo'], ['battue', '🔦', 'Battue'], ['atelier', '📚', 'Atelier'], ['tableaux', '🧩', 'Tableaux'], ['pistes', '📌', 'Pistes']];
    const enqGo = k => { const st = A().state; st.enquetesTab = k; st.currentInvestigationId = 0; st.currentBattueId = 0; st.currentBoardId = 0; return A().setModule('enquetes'); };
    const ENQ_NEW = {enquetes: ['＋ Nouvelle enquête', () => A().openInvestigationDialog?.(A().state.currentPersonId)], battue: ['＋ Nouvelle battue', () => A().openBattueDialog?.()],
        atelier: ['＋ Nouveau projet', () => ext.atelierNewProject?.()], tableaux: ['＋ Nouveau tableau', () => ext.newBoard?.()],
        photo: ['＋ Nouvelle enquête photo', () => ext.enqSix?.newPhoto?.()], pistes: null}; // 📌 Pistes : rien à créer d'ici (une piste est dans une enquête)
    // les actions rapides (cachées au départ, comme les outils) : [clé, icône, nom, ce que fait le clic]
    const TB_ACTS = [['newperson', '👤', 'Nouvelle personne', () => A().openNewPersonDialog?.({kind: 'human'})], ['ranger', '📚', 'Ranger ce qu’on a trouvé', () => ext.rangerTrouve?.open?.('ensemble', {porte: 1})]];
    const tbTools = () => [
        ...TB_ACTS.map(([k, icon, label, run]) => ({key: 'act_' + k, icon, label, group: 'Action', go: run})),
        ...(ext.editToolsList?.() || []).map(t => ({key: 'et_' + t.key, icon: t.icon || '🛠️', label: t.label, group: 'Outil de modification', newLabel: String(t.createLabel || '＋ Nouveau projet'),
            go: () => ext.openEditToolTab?.(t.key),
            create: t.create ? async () => { await ext.openEditToolTab?.(t.key); const st = A().state; t.create(() => { if (st.module === 'listes' && st.listType === 'edit_tools') ext.openEditToolTab?.(t.key); }); } : null})),
        ...TB_ENQ.map(([k, icon, label]) => ({key: 'enq_' + k, icon, label, group: 'Enquêtes', newLabel: ENQ_NEW[k]?.[0], go: () => enqGo(k), create: ENQ_NEW[k] ? async () => { await enqGo(k); ENQ_NEW[k][1](); } : null})),
        ...(ext.carres?.tools?.() || []), // 🕰 ⌚ les carrés de la barre du haut (app-carres.js) : clés act_…, cachés au départ ; mount(el) les dessine, note = l'aide de la ligne
    ];
    /** le clic sur un raccourci : la liste des projets, ou un nouveau projet (au choix, dans « Boutons en haut à droite ») */
    const tbRun = (key, el) => { const t = tbTools().find(x => x.key === key); if (!t) return; if (tbModeOf(key) === 'new' && t.create) return t.create(); return t.go(el); };
    /* 🖱 « Le clic sur un bouton d’outil » (maquette look-navigation-bilan.html) : un choix pour tous (.all), et les exceptions outil par outil (.mode[clé] = 'new' ou 'list') */
    const tbModeOf = (k, c = topbarCfg()) => c.mode[k] || c.all || 'list';
    function topbarSetMode(k, m) { if (!isTool(k)) return; const c = topbarCfg(); if (m === 'new') c.mode[k] = 'new'; else if (m === 'list' && c.all === 'new') c.mode[k] = 'list'; else delete c.mode[k]; lsSet(TB_KEY, c); applyTopbar(); }
    /** une exception (« Comme tous » = '', 'list', 'new') */
    function topbarSetException(k, m) { if (!isTool(k)) return; const c = topbarCfg(); if (m === 'new' || m === 'list') c.mode[k] = m; else delete c.mode[k]; lsSet(TB_KEY, c); applyTopbar(); }
    function topbarSetAll(m) { const c = topbarCfg(); if (m === 'new') c.all = 'new'; else delete c.all; Object.keys(c.mode).forEach(k => { if (c.mode[k] === (c.all || 'list')) delete c.mode[k]; }); lsSet(TB_KEY, c); applyTopbar(); }
    const isTool = k => /^(et|enq|act)_/.test(k);
    const tbPresent = sel => { const e = document.querySelector(`.topbar-meta > ${sel}`); return !!e && !e.hidden; }; // 🧺 🖧 🔔 : une ligne seulement quand la pastille est là
    const tbItems = () => [...TB_ITEMS.filter(b => (!['basket', 'lan', 'loans'].includes(b[0]) || tbPresent(b[1])) && (!['succ', 'bell'].includes(b[0]) || succUsage()) && (b[0] !== 'glock' || !!window.LCNDA_GLOCK?.on) && (b[0] !== 'jeveux' || !!ext.jeVeux?.settings().on) && (b[0] !== 'aia' || !!ext.assistantIA?.isOn?.())), ...tbTools().map(t => [t.key, '#tb-go-' + t.key, t.icon, t.label, t.group, t.note || ''])];
    const tbKeys = () => tbItems().map(b => b[0]);
    function topbarCfg() {
        const v = lsGet(TB_KEY, {}) || {}, keys = tbKeys();
        const order = Array.isArray(v.order) ? v.order.filter((k, i, l) => keys.includes(k) && l.indexOf(k) === i) : [];
        keys.forEach((k, i) => { if (!order.includes(k)) order.splice(Math.min(i, order.length), 0, k); });
        return {order, hidden: Array.isArray(v.hidden) ? v.hidden.filter((k, i, l) => keys.includes(k) && !TB_OWN.includes(k) && !isTool(k) && l.indexOf(k) === i) : [],
            on: Array.isArray(v.on) ? v.on.filter((k, i, l) => isTool(k) && l.indexOf(k) === i) : [],
            mode: Object.fromEntries(Object.entries(v.mode && typeof v.mode === 'object' && !Array.isArray(v.mode) ? v.mode : {}).filter(([k, m]) => isTool(k) && (m === 'new' || (m === 'list' && v.all === 'new')))),
            ...(v.all === 'new' ? {all: 'new'} : {})};
    }
    const calcShown = () => (lsGet('genealogie-calculette', {}) || {}).topButton !== false;
    const simpleShown = () => { const ms = ext.modeSimple; if (ms?.settings) return !!ms.settings().forAll; const loc = lsGet('lcnda-mode-simple-local', null); const s = loc && loc.baseAll === false ? loc : (lsGet('genealogie-mode-simple', {}) || {}); return s.forAll === true; };
    function topbarShown(k, cfg = topbarCfg()) { return k === 'jeveux' ? !!(ext.jeVeux?.settings().on && ext.jeVeux.settings().top) : k === 'glock' ? glockShown() : k === 'calc' ? calcShown() : k === 'simple' ? simpleShown() : isTool(k) ? cfg.on.includes(k) : !cfg.hidden.includes(k); }
    /** montrer / cacher un bouton (🧮 et 🧓 : dans leur propre réglage, le même que leur interrupteur) */
    function topbarSetShown(k, on) {
        if (!tbKeys().includes(k)) return;
        if (k === 'calc') { const s = lsGet('genealogie-calculette', {}) || {}; lsSet('genealogie-calculette', {...(typeof s === 'object' && !Array.isArray(s) ? s : {}), topButton: !!on}); ext.calculator?.refreshButton?.(); }
        else if (k === 'glock') { lsSet('genealogie-verrou-bouton', !!on); ext.glockButton?.(); }
        else if (k === 'jeveux') { ext.jeVeux?.save({top: !!on}); }
        else if (k === 'simple') { const ms = ext.modeSimple; if (ms?.write && ms.settings) { ms.write({...ms.settings(), forAll: !!on}); ms.refreshEntry?.(); } }
        else if (isTool(k)) { const c = topbarCfg(); c.on = on ? [...new Set([...c.on, k])] : c.on.filter(x => x !== k); lsSet(TB_KEY, c); }
        else { const c = topbarCfg(); c.hidden = on ? c.hidden.filter(x => x !== k) : [...new Set([...c.hidden, k])]; lsSet(TB_KEY, c); }
        applyTopbar();
    }
    function topbarSave(order, shown) {
        const was = topbarCfg().order, keys = tbKeys(), hidden = keys.filter(k => !TB_OWN.includes(k) && !isTool(k) && shown[k] === false);
        const on = [...topbarCfg().on.filter(k => !(k in shown)), ...keys.filter(k => isTool(k) && shown[k] === true)];
        const c0 = topbarCfg(); lsSet(TB_KEY, {order: order.filter(k => keys.includes(k)), hidden, on, mode: c0.mode, ...(c0.all ? {all: c0.all} : {})});
        TB_OWN.forEach(k => { if (k in shown && shown[k] !== topbarShown(k)) topbarSetShown(k, shown[k]); });
        const at = l => l.filter(k => keys.includes(k)).indexOf('infos'); // 🕘 la ligne des infos a changé de place : le bloc prend cette place (app-barre-infos.js)
        if (order.includes('infos') && at(order) !== at(was)) ext.barreInfos?.movedInList?.();
        applyTopbar();
    }
    function topbarReset() {
        try { localStorage.removeItem(TB_KEY); } catch (_) {}
        if (!calcShown()) topbarSetShown('calc', true);
        if (simpleShown()) topbarSetShown('simple', false); // 🧓 caché au départ
        if (topbarShown('jeveux')) topbarSetShown('jeveux', false); // 🧭 caché au départ
        if (glockShown()) topbarSetShown('glock', false); // 🔐 caché au départ
        applyTopbar();
    }
    /** range les boutons de la barre du haut (avant le compteur) et cache ceux qu'on a décochés */
    let tbBusy = false;
    function applyTopbar() {
        const meta = document.querySelector('.topbar-meta'); if (!meta || tbBusy) return;
        tbBusy = true;
        try {
            const cfg = topbarCfg(), tools = tbTools();
            // les raccourcis vers les outils : un bouton chacun, posé une fois, caché tant qu'il n'est pas coché
            tools.forEach(t => { let el = meta.querySelector(`:scope > #tb-go-${t.key}`);
                if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'tb-go-' + t.key; el.className = 'icon-button lc-tb-go'; el.textContent = t.icon; el.addEventListener('click', () => tbRun(t.key, el)); meta.insertBefore(el, meta.querySelector(':scope > .status-dot')); t.mount?.(el); }
                const lab = tbModeOf(t.key, cfg) === 'new' && t.create ? `${t.label} : ${t.newLabel.replace(/^[＋+]\s*/, '')}` : `${t.label} (${t.group})`;
                if (!t.ownTitle && el.title !== lab) { el.title = lab; el.setAttribute('aria-label', lab); }
                el.toggleAttribute('data-tb-off', !cfg.on.includes(t.key)); });
            const items = tbItems();
            const els = cfg.order.map(k => { const d = items.find(b => b[0] === k); const el = meta.querySelector(`:scope > ${d[1]}`); if (el && !TB_OWN.includes(k)) el.toggleAttribute('data-tb-off', !topbarShown(k, cfg)); return el; }).filter(Boolean);
            const ah = els.findIndex(el => el.id === 'aide-haut-open'); if (ah >= 0) els.push(els.splice(ah, 1)[0]); // « ? » reste le dernier bouton, juste avant le compteur (les raccourcis et carrés cochés, rangés après lui dans la liste, s'affichent avant)
            // 🕘 le bloc d'infos (app-barre-infos.js) : tout à droite (au départ), avant les boutons, ou à sa place dans la liste
            const inf = els.findIndex(el => el.id === 'lc-infos'), pl = ext.barreInfos?.place?.() || 'end';
            if (inf >= 0 && pl !== 'list') { const el = els.splice(inf, 1)[0]; if (pl === 'start') els.unshift(el); else els.push(el); }
            const cur = [...meta.children].filter(el => els.includes(el));
            if (cur.some((el, i) => el !== els[i])) { const anchor = meta.querySelector(':scope > .status-dot'); els.forEach(el => meta.insertBefore(el, anchor)); }
        } finally { tbBusy = false; }
    }
    function watchTopbar() {
        const meta = document.querySelector('.topbar-meta'); if (!meta) return;
        let t = 0; new MutationObserver(() => { if (tbBusy) return; clearTimeout(t); t = setTimeout(applyTopbar, 0); }).observe(meta, {childList: true});
        applyTopbar();
    }
    if (document.readyState !== 'complete') window.addEventListener('load', applyTopbar, {once: true}); // les outils ajoutés par les fichiers chargés après celui-ci
    const tbIcon = d => { const el = document.querySelector(`.topbar-meta > ${d[1]}`); if (!el) return `<span aria-hidden="true">${d[2]}</span>`; const c = el.cloneNode(true); return c.querySelector('svg') ? c.querySelector('svg').outerHTML : `<span aria-hidden="true">${d[2]}</span>`; };
    function topbarPreviewHtml(order, shown) {
        const vis = order.filter(k => shown[k] && k !== 'infos');
        const st = document.getElementById('database-status'), lines = st ? [...st.querySelectorAll('.db-count-line')].map(x => x.textContent.trim()).filter(Boolean) : [];
        const count = shown.infos === false ? '' : (ext.barreInfos?.previewText?.() || (lines.length ? lines.join(' · ') : st?.textContent?.trim()) || 'Base locale'); // 🕘 le bloc tel qu'il est réglé (app-barre-infos.js)
        return `<div class="lc-tb-prev" aria-hidden="true">${vis.map(k => { const d = tbItems().find(b => b[0] === k); return `<span class="lc-tb-btn${k === 'simple' ? ' is-wide' : ''}" title="${esc(d[3])}">${tbIcon(d)}${k === 'simple' ? `<b>${esc(i18n('Mode grand-parent'))}</b>` : ''}</span>`; }).join('')}${count ? `<span class="lc-tb-dot"></span><span class="lc-tb-count">${esc(count)}</span>` : ''}</div>${vis.length ? '' : (A().empty ? A().empty('Pas de bouton : seul le compteur reste en haut à droite.', {icon: '👁'}) : '')}`;
    }
    function topbarPanelHtml() {
        const cfg = topbarCfg(), items = tbItems(), tools = tbTools(), shown = Object.fromEntries(items.map(b => [b[0], topbarShown(b[0], cfg)]));
        const modeSel = k => { const t = tools.find(x => x.key === k); if (!t?.create || A().reglagesA?.()) return ''; /* présentation A : « Le clic sur un bouton d’outil » au-dessus (#lnv-tb-click) */ return `<label class="lc-tb-mode">Le clic ouvre <select data-tb-mode aria-label="${i18n('Ce qu’ouvre « {name} »', {name: esc(i18n(t.label))})}"><option value="list">la liste des projets</option><option value="new" ${tbModeOf(k, cfg) === 'new' ? 'selected' : ''}>${esc(t.newLabel.replace(/^[＋+]\s*/, '').replace(/^./, c => c.toLowerCase()))}</option></select></label>`; };
        const note = {simple: 'Aussi dans Réglages → Accessibilité → 🧓 Mode grand-parent (« Montrer le bouton »). Caché au départ.', calc: 'Aussi dans les réglages de la calculette (« Bouton 🧮 dans la barre du haut »).', jeveux: 'Aussi dans Réglages → 🧭 Je veux… (« Bouton dans la barre du haut »). Caché au départ.', glock: 'Caché au départ.', split: 'Aussi : ⇧ + Entrée dans la recherche rapide.', report: 'Ouvre « 🐞 Signaler un problème » : un rapport technique, sans ta généalogie, est préparé.', notes: 'Aussi : ⌥⌘N (Ctrl+Alt+N sous Windows et Linux).', infos: 'Le nombre de personnes, et si tu veux l’heure, la date… : se règle juste en dessous, dans « Infos de la barre du haut ».'};
        const row = (k, i) => { const d = items.find(x => x[0] === k); if (!d) return ''; return `<div class="order-row has-visibility" data-order-key="${k}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><label class="order-visible" title="Afficher ce bouton"><input type="checkbox" data-tb-show aria-label="${i18n('Afficher « {nm} »', {nm: esc(i18n(d[3]))})}" ${shown[k] ? 'checked' : ''}></label><span class="lc-hh-ico" aria-hidden="true">${d[2]}</span><b>${esc(d[3])}${note[k] || d[4] ? `<small class="muted">${esc(i18n(note[k]) || (d[5] ? i18n(d[5]) : d[4] === 'Action' ? i18n('Ouvre la fenêtre « ＋ Nouvelle personne » (ou un nouvel animal sur la page des animaux). Caché au départ.') : d[4] === 'Enquêtes' ? i18n('Raccourci : Enquêtes, sur cet onglet. Caché au départ.') : i18n('Raccourci : Listes → 🛠️ Outils de modification, sur cet outil. Caché au départ.')))}</small>` : ''}${d[4] ? modeSel(k) : ''}</b><span class="page-actions"><button type="button" class="icon-button small" data-tb-move="-1" title="Monter" aria-label="Monter">↑</button><button type="button" class="icon-button small" data-tb-move="1" title="Descendre" aria-label="Descendre">↓</button></span></div>`; };
        return `<section class="person-block-config" id="lc-topbar-buttons"><header><span class="eyebrow">APPARENCE</span><h3 data-help="Les petits boutons carrés en haut à droite, à côté du nombre de personnes : écran en deux, nouvelle fenêtre, mode consultation, mode grand-parent, calculette, Mes généalogies. Décoche pour cacher, glisse ⠿ pour changer l’ordre." data-help-faq="boutons en haut à droite">Boutons en haut à droite</h3><p>${i18n('Les boutons de la barre du haut, à côté du nombre de personnes. Glisse ⠿ (ou Alt + ↑ / ↓) pour changer leur ordre ; décoche un bouton pour le cacher. Plus bas, « 👤 Nouvelle personne » et un raccourci vers chaque outil de modification (tableur, montage, retouche…) et chaque partie d’Enquêtes : coche ceux que tu veux en haut, et choisis ce que le clic ouvre (la liste des projets ou un nouveau projet). C’est gardé tout de suite.')}</p></header>
            <div class="design-order-grid block-grid">
            <section class="maintenance-panel order-editor block-order-editor"><div class="item-title-row"><h3>Ordre et visibilité des boutons</h3></div>
                <div class="order-list block-order-list" id="lc-tb-order">${cfg.order.map(row).join('')}</div>
                <div class="page-actions action-zone"><button class="button small secondary" type="button" data-tb-reset title="L’ordre de l’app, tous les boutons montrés sauf 🧓, 🧭, 🔐 et les raccourcis vers les outils (cachés au départ)">↺ Remettre comme au départ</button></div>
            </section>
            <section class="maintenance-panel order-editor block-order-editor lc-tb-panel"><div class="item-title-row"><h3>Aperçu</h3></div>
                <div data-tb-preview>${topbarPreviewHtml(cfg.order, shown)}</div>
                <p class="muted">Sur un téléphone, la barre du haut est repliée : ces boutons n’y sont pas montrés.</p>
            </section></div></section>`;
    }
    /** 🖱 « Le clic sur un bouton d’outil » : un choix pour tous, puis les exceptions (présentation A ; avant : une liste « Le clic ouvre… » par outil) */
    function tbClickPanelHtml() {
        const cfg = topbarCfg(), tools = tbTools().filter(t => t.create), all = cfg.all || 'list', ro = document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
        const pm = (y, n) => `<span class="lc-tf-pm"><span class="is-y">${esc(i18n(y))}</span>${n ? ` · <span class="is-n">${esc(i18n(n))}</span>` : ''}</span>`;
        const nl = t => esc(t.newLabel.replace(/^[＋+]\s*/, '').replace(/^./, c => c.toLowerCase()));
        return `<section class="person-block-config lnv-card" id="lnv-tb-click"><header><span class="eyebrow">${esc(i18n('BOUTONS DU HAUT'))}</span><h3>${esc(i18n('Le clic sur un bouton d’outil'))} <span class="lnv-tag is-ren">${esc(i18n('Plus simple'))}</span></h3>
            <p class="lnv-why">${esc(i18n('Avant : une liste « Le clic ouvre… » par outil. Maintenant, un seul choix pour tous, et les exceptions rangées dessous.'))}</p></header>
            <div class="maintenance-panel"><div role="radiogroup" aria-label="${esc(i18n('Le clic sur un bouton d’outil'))}" class="lnv-radios">
                <label class="lc-tf-o"><input type="radio" name="lnv_tb_all" value="list" ${all === 'list' ? 'checked' : ''} ${ro ? 'disabled' : ''}><span><b>${esc(i18n('Ouvrir la liste des projets'))}</b> ${esc(i18n('(de départ)'))}${pm('✓ on retrouve ce qu’on a déjà commencé', '')}</span></label>
                <label class="lc-tf-o"><input type="radio" name="lnv_tb_all" value="new" ${all === 'new' ? 'checked' : ''} ${ro ? 'disabled' : ''}><span><b>${esc(i18n('Créer tout de suite un nouveau'))}</b>${pm('✓ un clic de moins', '✗ on repasse par le menu pour rouvrir un projet')}</span></label></div>
            <details class="lnv-adv" data-lnv-tb-exc><summary>${esc(i18n('⚙️ Exceptions, outil par outil ({n}) ▸', {n: tools.length}))}</summary><div class="lnv-list">${tools.map(t => `<div class="lnv-li"><span>${esc(t.icon)} ${esc(i18n(t.label))}</span><select data-lnv-tb-exc="${esc(t.key)}" aria-label="${esc(i18n('Ce qu’ouvre « {name} »', {name: i18n(t.label)}))}" ${ro ? 'disabled' : ''}><option value="">${esc(i18n('Comme tous'))}</option><option value="list" ${cfg.mode[t.key] === 'list' ? 'selected' : ''}>${esc(i18n('la liste des projets'))}</option><option value="new" ${cfg.mode[t.key] === 'new' ? 'selected' : ''}>${nl(t)}</option></select></div>`).join('')}</div></details></div></section>`;
    }
    document.addEventListener('change', e => {
        const t = e.target; if (!t.closest?.('#lnv-tb-click')) return;
        if (t.name === 'lnv_tb_all') { topbarSetAll(t.value); const b = document.getElementById('lnv-tb-click'), tmp = document.createElement('div'); tmp.innerHTML = tbClickPanelHtml(); const op = b.querySelector('details')?.open; b.replaceChildren(...tmp.firstElementChild.childNodes); if (op) b.querySelector('details').open = true; A().toast?.(i18n('Le clic sur un bouton d’outil : {m}.', {m: i18n(t.value === 'new' ? 'Créer tout de suite un nouveau' : 'Ouvrir la liste des projets')})); return; }
        if (t.matches('[data-lnv-tb-exc]')) topbarSetException(t.dataset.lnvTbExc, t.value);
    });
    function readTopbarPanel(box) {
        const rows = [...box.querySelectorAll('#lc-tb-order .order-row')];
        return {order: rows.map(r => r.dataset.orderKey), shown: Object.fromEntries(rows.map(r => [r.dataset.orderKey, !!r.querySelector('[data-tb-show]')?.checked]))};
    }
    function bindTopbarPanel(box) {
        if (!box || box.dataset.tbBound) return; box.dataset.tbBound = '1';
        const list = box.querySelector('#lc-tb-order');
        if (list && A().setupDragOrder) A().setupDragOrder(list);
        const save = () => { const r = readTopbarPanel(box); topbarSave(r.order, r.shown); box.querySelector('[data-tb-preview]').innerHTML = topbarPreviewHtml(r.order, r.shown); };
        box.addEventListener('change', e => { if (e.target.matches('[data-tb-show]')) save(); if (e.target.matches('[data-tb-mode]')) topbarSetMode(e.target.closest('.order-row').dataset.orderKey, e.target.value); });
        list?.addEventListener('dragend', () => setTimeout(save, 0));
        list?.addEventListener('drop', e => e.preventDefault());
        box.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-tb-move]')) { const row = b.closest('.order-row'); if (b.dataset.tbMove === '-1' && row.previousElementSibling) row.after(row.previousElementSibling); else if (b.dataset.tbMove === '1' && row.nextElementSibling) row.before(row.nextElementSibling); renumber(list); save(); b.focus(); return; }
            if (b.matches('[data-tb-reset]')) { topbarReset(); const nb = document.getElementById('lc-topbar-buttons'); if (!nb) return; nb.outerHTML = topbarPanelHtml(); const fresh = document.getElementById('lc-topbar-buttons'); bindTopbarPanel(fresh); UI().scan?.(fresh); }
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchTopbar); else watchTopbar();

    /* ═════════════════════════ Branchements ═════════════════════════ */
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => headerPanelHtml());
    ext.designPanels.push(() => headElemsPanelHtml());
    ext.designPanels.push(() => obsPlacePanelHtml());
    ext.designPanels.push(() => topbarPanelHtml());
    ext.designPanels.push(() => (A().reglagesA?.() ? tbClickPanelHtml() : ''));
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => {
        injectShapeCss();
        // formes : le menu et le cadre, juste après « ✎ Mes thèmes »
        const presets = document.getElementById('my-presets');
        if (presets && !document.getElementById('lc-avatar-shapes')) presets.insertAdjacentHTML('afterend', shapesPanelHtml());
        bindShapesPanel(document.getElementById('lc-avatar-shapes'));
        const sel = document.querySelector('#design-form select[name="avatarShape"], select[form="design-form"][name="avatarShape"]');
        if (sel && !sel.dataset.lcDone) {
            sel.dataset.lcDone = '1'; refreshAvatarSelect();
            sel.addEventListener('change', () => {
                if (sel.value !== '__new') { sel.dataset.lcCur = sel.value; return; }
                sel.value = sel.dataset.lcCur || 'tilted';
                openShapeEditor({onSaved: sid => { sel.dataset.lcCur = sid; refreshAvatarSelect(); sel.value = sid; toast('Clique sur « Appliquer » pour utiliser cette forme.'); }});
            });
        }
        // le thème choisi apporte sa couleur principale
        const pre = document.querySelector('#design-form select[name="preset"]');
        if (pre && !pre.dataset.lcDone) {
            pre.dataset.lcDone = '1';
            pre.addEventListener('change', () => { const p = window.LCNDA_ALL_DESIGN_PRESETS?.()[pre.value]; const blue = document.querySelector('#design-form [name="blue"]'); if (p && blue && /^#[0-9a-f]{6}$/i.test(p.blue || '')) { blue.value = p.blue; blue.dispatchEvent(new Event('input', {bubbles: true})); } });
        }
        bindHeaderPanel(document.getElementById('lc-person-header'));
        bindSheadPanels();
        // A4 « Fiche d'une personne » (la forme de l'en-tête) : ici, juste après « Ordre et visibilité des boutons » (même stockage : genealogie-designs.a4)
        { const host = document.querySelector('#lc-person-header [data-lcd-a4-host]'); if (host && !host.firstElementChild && A().state?.maintenanceTab === 'design_sheets') ext.designsA4Frame?.(host); } // seulement sur sa page (les aperçus sont lourds)
        // boutons en haut à droite : juste après l'ordre du menu principal
        const tb = document.getElementById('lc-topbar-buttons'), grid = document.querySelector('#workspace .design-order-grid-four');
        if (tb && grid && grid.nextElementSibling !== tb) grid.after(tb);
        bindTopbarPanel(tb); ext.calculator?.refreshButton?.(); ext.modeSimple?.refreshEntry?.(); applyTopbar(); // aussi après ↶ Annuler (la page est redessinée)
    });
    injectShapeCss();
    window.LCNDA_APPARENCE = {cleanShape, svgToShape, shapeStore, orderedShapes, addShape, shapeSvg, headerCfg, applyHeader, openShapeEditor, sheadCfg, HEAD_BUTTONS, SHEAD_KEY,
        TOPBAR_ITEMS: TB_ITEMS, topbarCfg, topbarShown, topbarSetShown, topbarSetMode, topbarSetAll, topbarSetException, tbModeOf, topbarSave, topbarReset, applyTopbar};
})();
