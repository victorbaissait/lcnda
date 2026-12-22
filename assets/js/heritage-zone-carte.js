/* LCNDA — 🌍 Zone… : la partie du monde que tu veux, sur toutes les cartes (maquette validée : docs/design/lignes-de-partage.html,
 * section 4 ; option retenue : « La même liste de zones partout, avec la recherche »).
 * Un module partagé : la même fenêtre « 🌍 Choisir la zone » pour
 *   · les cartes des diagrammes (bouton dans la barre « 🗺 Cadrage » : o.frame = 'custom' + o.view, gardé DANS le diagramme ;
 *     les cadrages déjà enregistrés et la liste « Partie de la carte » ne changent pas) ; « 🌍 Où vit l'humanité » en fait partie ;
 *   · la Carte libre (outil « 🌍 Zone… » et bouton près du zoom : spec.view.bbox, une étape ↶ comme les autres) ;
 *   · la 🗺 Carte de l'app (bouton dans la barre d'outils : centre et zoom de la carte, gardés comme d'habitude) ;
 *   · les petites cartes qui bougent (heritage-mini-carte.js : carte d'une fiche, des listes, bloc Données…) : bouton 🌍 près du zoom ;
 *   · le widget 🗺 Une carte des tableaux (heritage-boards.js : it.mapZone, gardé avec le widget) ;
 *   · le Studio d'animation (scène « Les frontières qui changent » : sa liste de cadrage reçoit « 🌍 Zone… », view = 'box:o,s,e,n|nom').
 * Ce qu'on choisit : les zones toutes faites (FRAMES_WORLD, FRAMES_FR, ZOOM_PRESETS et les cadrages des pays de heritage-diagram-cartes.js,
 *   repris, pas copiés ; plus quelques-unes ici), la recherche d'un pays (pays/index.json), d'une région, d'un département, d'une
 *   province ou d'un canton (fonds livrés avec l'app), ⭐ Mes zones (un cadre gardé avec un nom), 🌳 Autour de ma famille (tous les lieux,
 *   un côté, un nom, une personne et ses ancêtres : api cartes_plus7&what=events, sans vivants ni fiches confidentielles),
 *   « ▭ Tracer un cadre » sur la carte, « 💾 Garder cette zone… » (le nom s'écrit dans la fenêtre).
 * ⚙️ Réglages avancés : la marge autour de la zone, tourner le monde pour centrer la zone (cartes des diagrammes), les zones toutes
 *   faites cachées ou rangées en tête. Réglage : localStorage « genealogie-mes-zones » {zones: [{name, box}], hidden, top, marge, rotate}
 *   (dans les deux listes de réglages du site). Invités et mode consultation : on cadre pour regarder, rien n'est enregistré.
 * API : window.LCNDA_EXT.zoneCarte = {presets, mine, prefs, savePrefs, addMine, removeMine, search, familyBox, withMargin, miniView,
 *   mercBox, open, openDiagram, openCarteLibre, openAppMap, openMini, traceRect, parseBoxView, ro}
 * Essai : tests/test-lignes-partage-zones.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP || {};
    const GC = () => ext.diagramCartes;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'-]/g, ' ').replace(/\s+/g, ' ').trim();
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r3 = v => Math.round(v * 1000) / 1000;
    const ro = () => typeof document !== 'undefined' && (!!document.body?.classList.contains('is-kiosk') || !!document.documentElement?.classList.contains('base-readonly') || !!root.LCNDA_GUEST);
    const KEY = 'genealogie-mes-zones';
    const isF = Number.isFinite;
    const okBox = b => Array.isArray(b) && b.length === 4 && b.every(isF) && b[2] > b[0] && b[3] > b[1] && b[0] >= -180 && b[2] <= 180 && b[1] >= -90 && b[3] <= 90;

    /* ═════════ le réglage ═════════ */
    const PDEF = {zones: [], hidden: [], top: [], marge: 4, rotate: false};
    function prefs() {
        let v = null; try { v = JSON.parse(root.localStorage?.getItem(KEY) || 'null'); } catch (_) { v = null; }
        if (!v || typeof v !== 'object' || Array.isArray(v)) v = {};
        const zones = (Array.isArray(v.zones) ? v.zones : []).filter(z => z && typeof z.name === 'string' && okBox(z.box)).slice(0, 200).map(z => ({name: z.name.slice(0, 80), box: z.box.map(r3)}));
        const strs = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 300) : []);
        return {zones, hidden: strs(v.hidden), top: strs(v.top), marge: clamp(Number(v.marge ?? PDEF.marge) || 0, 0, 40), rotate: v.rotate === true};
    }
    function savePrefs(p) { if (ro()) return false; try { root.localStorage?.setItem(KEY, JSON.stringify({...prefs(), ...p})); return true; } catch (_) { return false; } }
    const mine = () => prefs().zones;
    function addMine(name, box) {
        const n = String(name || '').trim().slice(0, 80); if (!n || !okBox(box) || ro()) return false;
        const z = mine().filter(x => fold(x.name) !== fold(n)); z.unshift({name: n, box: box.map(r3)}); return savePrefs({zones: z});
    }
    function removeMine(i, after) {
        const before = mine(); if (!before[i] || ro()) return;
        const gone = before[i]; savePrefs({zones: before.filter((_, k) => k !== i)}); after?.();
        const undo = () => { const z = mine(); z.splice(Math.min(i, z.length), 0, gone); savePrefs({zones: z}); after?.(); };
        (A().undoToast ? A().undoToast(i18n('Zone « {n} » retirée', {n: gone.name}), {undo, icon: '🌍'}) : A().toast?.(i18n('Zone « {n} » retirée', {n: gone.name})));
    }

    /* ═════════ les zones toutes faites (reprises de heritage-diagram-cartes.js) ═════════ */
    const MORE = [['hemnord', 'Hémisphère nord', [-180, 0, 180, 83.7]], ['hemsud', 'Hémisphère sud', [-180, -57, 180, 0]], ['tropiques', 'Entre les deux tropiques', [-180, -23.44, 180, 23.44]],
        ['canada', 'Canada', [-141, 41.6, -52.6, 72]], ['ausnz', 'Australie et Nouvelle-Zélande', [112, -47.5, 179, -10]], ['domtom', 'Outre-mer : Antilles et Guyane', [-63.5, 2, -51.5, 18.5]],
        ['reunion', 'La Réunion et Maurice', [54.8, -21.6, 58, -19.8]], ['alsace', 'Alsace et Lorraine', [4.8, 47.4, 8.3, 49.7]], ['bretagne', 'Bretagne', [-5.2, 47.2, -1, 48.95]]];
    function presets({all = false} = {}) {
        const G = GC(), out = [], seen = new Set();
        const add = (key, name, box, group) => { if (!okBox(box)) return; const k = `${group}:${key}`, f = fold(name); if (seen.has(f)) return; seen.add(f); out.push({key: k, name, box: box.slice(), group}); };
        (G?.FRAMES_WORLD || []).forEach(([k, n, b]) => add(k, n, b, 'monde'));
        if (G?.MAPS) ['fr', 'be', 'ch', 'lu'].forEach(k => { const M = G.MAPS[k]; if (M?.view) add('pays-' + k, k === 'fr' ? 'France métropolitaine' : M.label, M.view, 'pays'); });
        (G?.FRAMES_FR || []).forEach(([k, n, b]) => add(k, n, b, 'france'));
        (G?.ZOOM_PRESETS || []).forEach(([k, n, b]) => add('z-' + k, n, b, 'villes'));
        MORE.forEach(([k, n, b]) => add(k, n, b, 'plus'));
        if (all) return out;
        const p = prefs(), hid = new Set(p.hidden), top = p.top.filter(k => out.some(x => x.key === k));
        return [...top.map(k => out.find(x => x.key === k)), ...out.filter(x => !top.includes(x.key))].filter(x => !hid.has(x.key));
    }

    /* ═════════ la recherche : pays (index des pays), régions, départements, provinces, cantons (fonds livrés avec l'app) ═════════ */
    const BASES = [['fr-regions', 'Région'], ['fr-departements', 'Département'], ['be-provinces', 'Province'], ['ch-cantons', 'Canton'], ['lu-cantons', 'Canton'], ['eu-nuts2', 'Région d’Europe']];
    /** la boîte d'une zone : son plus grand morceau (la France sans l'outre-mer) */
    function zoneBox(z) {
        const KIT = ext.diagramLoinDe?.kit; if (KIT?.zoneBox && Array.isArray(z?.polys)) { try { const b = KIT.zoneBox(z); if (okBox(b)) return b; } catch (_) {} }
        return okBox(z?.bbox) ? z.bbox : null;
    }
    let paysP = null;
    async function countries() { if (!paysP) paysP = (async () => { const G = GC(); try { await G?.paysIndex?.(); } catch (_) {} return (G?.paysList?.() || []); })(); return paysP; }
    async function search(q, {levels = ['pays', 'zones']} = {}) {
        const f = fold(q); if (f.length < 2) return [];
        const out = [], hit = (name, alts) => fold(name).includes(f) || (alts || []).some(a => fold(a).includes(f));
        const G = GC();
        if (levels.includes('pays') && G) {
            const L = await countries(), idx = G.paysIndex ? await G.paysIndex().catch(() => null) : null, views = new Map((Array.isArray(idx) ? idx : idx?.countries || []).map(x => [x.c, x.v]));
            L.forEach(([c, n, alts]) => { if (out.length < 40 && hit(n, alts)) { const v = views.get(c) || G.MAPS?.[String(c).toLowerCase()]?.view; if (okBox(v)) out.push({name: n, box: v, kind: 'Pays'}); } });
        }
        if (levels.includes('zones') && G?.load) {
            for (const [id, kind] of BASES) {
                let b = G.loaded?.(id); if (!b) { try { b = await G.load(id); } catch (_) { b = null; } } if (!b?.zones) continue;
                b.zones.forEach(z => { if (out.length >= 80 || z.old || !hit(z.name, [String(z.id)])) return; const bx = zoneBox(z); if (bx) out.push({name: id === 'fr-departements' ? `${z.id} · ${z.name}` : z.name, box: bx, kind}); });
            }
        }
        // en tête : ce qui commence par le texte tapé
        return out.sort((a, b) => (fold(a.name).startsWith(f) ? 0 : 1) - (fold(b.name).startsWith(f) ? 0 : 1)).slice(0, 60);
    }

    /* ═════════ 🌳 Autour de ma famille (sans vivants ni fiches confidentielles : filtrés par le serveur) ═════════ */
    const startId = () => Number(A().state?.currentPersonId || A().state?.rootPersonId || 0) || 0;
    async function familyBox({who = 'all', surname = '', pid = 0} = {}) {
        const pop = who === 'pat' || who === 'mat' ? who : who === 'person' ? 'anc' : 'all';
        const r = await A().api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop, root: who === 'person' ? (pid || startId()) : startId()});
        if (r?.error) throw new Error(r.error);
        const sn = fold(surname), P = [];
        (r?.rows || []).forEach(row => { const id = row[1], sur = row[4], p = r.places?.[id]; if (!p) return; const lat = Number(p[2]), lon = Number(p[3]); if (!isF(lat) || !isF(lon) || (lat === 0 && lon === 0)) return; if (who === 'surname' && sn && fold(sur) !== sn) return; P.push([lon, lat]); });
        if (!P.length) return null;
        // 98 % des lieux du milieu : un départ lointain unique ne tire pas tout le cadre
        const xs = P.map(p => p[0]).sort((a, b) => a - b), ys = P.map(p => p[1]).sort((a, b) => a - b), q = (a, t) => a[clamp(Math.round(t * (a.length - 1)), 0, a.length - 1)];
        const cut = P.length >= 50 ? .01 : 0, b = [q(xs, cut), q(ys, cut), q(xs, 1 - cut), q(ys, 1 - cut)];
        return {box: b[2] - b[0] < .05 || b[3] - b[1] < .05 ? [b[0] - .2, b[1] - .15, b[2] + .2, b[3] + .15] : b, n: P.length};
    }

    /* ═════════ la géométrie ═════════ */
    /** la marge (en % de chaque côté) */
    function withMargin(b, pct) { const k = clamp(Number(pct) || 0, 0, 40) / 100, dx = (b[2] - b[0]) * k, dy = (b[3] - b[1]) * k; return [clamp(b[0] - dx, -180, 180), clamp(b[1] - dy, -85, 85), clamp(b[2] + dx, -180, 180), clamp(b[3] + dy, -85, 85)].map(r3); }
    const nX = lon => (lon + 180) / 360, nY = lat => { const s = Math.sin(clamp(lat, -85.05, 85.05) * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
    const lonOf = x => x * 360 - 180, latOf = y => 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));
    /** Web Mercator : le centre et le zoom (tuiles de 256 px) qui montrent la boîte dans W × H pixels */
    function miniView(b, W, H, maxZ = 18) {
        const x0 = nX(b[0]), x1 = nX(b[2]), y0 = nY(b[3]), y1 = nY(b[1]), w = Math.max(1, W), h = Math.max(1, H);
        const z = Math.min(Math.log2(w / Math.max(1e-9, (x1 - x0) * 256)), Math.log2(h / Math.max(1e-9, (y1 - y0) * 256)));
        return {lat: latOf((y0 + y1) / 2), lon: lonOf((x0 + x1) / 2), zoom: clamp(Math.floor(z * 4) / 4, 0, maxZ)};
    }
    /** l'inverse : la boîte vue d'un centre Mercator (cx, cy en 0..1) à un zoom, dans W × H pixels */
    function mercBox(cx, cy, z, W, H) { const S = 256 * 2 ** z; return [lonOf(cx - W / 2 / S), latOf(clamp(cy + H / 2 / S, 0, 1)), lonOf(cx + W / 2 / S), latOf(clamp(cy - H / 2 / S, 0, 1))]; }
    /** « box:o,s,e,n|nom » (Studio) → {box, name} */
    function parseBoxView(v) { const m = /^box:([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)(?:\|(.{0,80}))?$/.exec(String(v || '')); if (!m) return null; const b = m.slice(1, 5).map(Number); return okBox(b) ? {box: b, name: m[5] || ''} : null; }

    /* ═════════ ▭ Tracer un cadre : sur n'importe quelle carte (inv(clientX, clientY) → [lon, lat]) ═════════ */
    function traceRect(el, inv) {
        return new Promise(res => {
            if (!el?.getBoundingClientRect || typeof document === 'undefined') return res(null);
            const r = el.getBoundingClientRect(), lay = document.createElement('div'); lay.className = 'zc-trace'; lay.setAttribute('role', 'application');
            lay.setAttribute('aria-label', i18n('Tracer un cadre : appuie et glisse sur la carte ; Échap pour annuler'));
            Object.assign(lay.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'});
            lay.innerHTML = `<span class="zc-trace-h">${esc(i18n('▭ Glisse pour tracer le cadre · Échap : annuler'))}</span><span class="zc-rubber" hidden></span>`;
            document.body.appendChild(lay); lay.tabIndex = -1; lay.focus({preventScroll: true});
            const rub = lay.querySelector('.zc-rubber'); let p0 = null;
            const done = v => { lay.remove(); document.removeEventListener('keydown', key, true); res(v); };
            const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
            document.addEventListener('keydown', key, true);
            lay.addEventListener('pointerdown', e => { e.preventDefault(); p0 = [e.clientX, e.clientY]; try { lay.setPointerCapture(e.pointerId); } catch (_) {} rub.hidden = false; });
            lay.addEventListener('pointermove', e => { if (!p0) return; Object.assign(rub.style, {left: Math.min(p0[0], e.clientX) - r.left + 'px', top: Math.min(p0[1], e.clientY) - r.top + 'px', width: Math.abs(e.clientX - p0[0]) + 'px', height: Math.abs(e.clientY - p0[1]) + 'px'}); });
            lay.addEventListener('pointerup', e => {
                if (!p0) return; const a = p0; p0 = null; if (Math.abs(e.clientX - a[0]) < 6 || Math.abs(e.clientY - a[1]) < 6) { rub.hidden = true; return; }
                const P = [inv(a[0], a[1]), inv(e.clientX, e.clientY), inv(a[0], e.clientY), inv(e.clientX, a[1])].filter(q => q && isF(q[0]) && isF(q[1]));
                if (P.length < 2) return done(null);
                const b = [Math.min(...P.map(q => q[0])), Math.min(...P.map(q => q[1])), Math.max(...P.map(q => q[0])), Math.max(...P.map(q => q[1]))].map((x, i) => clamp(x, i % 2 ? -85 : -180, i % 2 ? 85 : 180));
                done(okBox(b) ? b.map(r3) : null);
            });
        });
    }

    /* ═════════ la fenêtre « 🌍 Choisir la zone » ═════════
     * host = {title, current() → [o,s,e,n] | null, apply(box, {name, rotate}) → fonction ↶ | undefined, trace?() → Promise<box|null>, canRotate?} */
    let openOne = null;
    const pcLine = (a, b) => `<small class="zc-pc"><span class="zc-ok">✓ ${esc(i18n(a))}</span> · <span class="zc-ko">✗ ${esc(i18n(b))}</span></small>`;
    const fmtBox = b => b.map(x => (Math.round(x * 10) / 10).toLocaleString('fr-FR')).join(' · ');
    const GROUP_L = {monde: 'Le monde', pays: 'Pays', france: 'France', villes: 'Villes', plus: 'Et aussi'};
    function open(host = {}) {
        if (typeof document === 'undefined') return null;
        if (openOne?.isConnected) { try { openOne.close(); } catch (_) {} openOne.remove(); }
        const RO = ro() || !!host.readonly;
        let tab = 'faites', seq = 0;
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-modal zc-dialog'; dlg.setAttribute('aria-labelledby', 'zc-title'); openOne = dlg;
        const P0 = prefs();
        dlg.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(host.title || i18n('Carte'))}</span><h2 id="zc-title">🌍 ${esc(i18n('Choisir la zone'))}</h2></div><button class="icon-button" type="button" data-zc-close aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-dialog-body zc-body">
              <input type="search" data-zc-q maxlength="80" placeholder="${esc(i18n('🔍 Un pays, une région, un département…'))}" aria-label="${esc(i18n('Chercher une zone'))}">
              <div class="zc-chips" role="tablist" aria-label="${esc(i18n('Sortes de zones'))}">
                ${[['faites', 'Toutes faites'], ['mine', '⭐ Mes zones'], ['fam', '🌳 Autour de ma famille'], ['pays', 'Pays'], ['reg', 'Régions']].map(([k, l]) => `<button type="button" role="tab" class="zc-chip" data-zc-tab="${k}" aria-selected="${k === tab}">${esc(i18n(l))}</button>`).join('')}
              </div>
              <div class="zc-fam" data-zc-fampane hidden>
                <div class="zc-radios" role="radiogroup" aria-label="${esc(i18n('Autour de qui'))}">
                  ${[['all', 'Tous les lieux de la famille', 'tout tient dans le cadre', 'un départ lointain élargit tout'], ['pat', 'Le côté du père', 'une seule moitié, plus serrée', 'l’autre côté sort du cadre'], ['mat', 'Le côté de la mère', 'une seule moitié, plus serrée', 'l’autre côté sort du cadre'], ['surname', 'Un nom', 'une branche bien cadrée', 'il faut l’écrire juste'], ['person', 'Une personne et ses ancêtres', 'le cadre d’une vie et de ses racines', 'il faut choisir la personne']]
        .map(([v, l, a, b], i) => `<label class="zc-radio"><input type="radio" name="zc-who" value="${v}"${i ? '' : ' checked'}><span><b>${esc(i18n(l))}</b>${pcLine(a, b)}</span></label>`).join('')}
                </div>
                <div class="zc-row" data-zc-snrow hidden><input type="text" data-zc-sn maxlength="60" placeholder="${esc(i18n('ex. MAZAUD'))}" aria-label="${esc(i18n('Nom de famille'))}"></div>
                <div class="zc-row" data-zc-prow hidden><button type="button" class="button small secondary" data-zc-pick>👤 ${esc(i18n('Choisir la personne…'))}</button><span class="ui-hint" data-zc-pname>${esc(i18n('La personne de départ, si tu n’en choisis pas.'))}</span></div>
                <div class="zc-row"><button type="button" class="button small" data-zc-famgo>🌳 ${esc(i18n('Cadrer sur ces lieux'))}</button></div>
                <p class="ui-hint">${esc(i18n('Jamais une personne vivante ni une fiche confidentielle.'))}</p>
              </div>
              <div class="zc-list" data-zc-list role="list" aria-live="polite"></div>
              <div class="zc-row">${host.trace ? `<button type="button" class="button small secondary" data-zc-trace>▭ ${esc(i18n('Tracer un cadre'))}</button>` : ''}${!RO && host.current ? `<button type="button" class="button small secondary" data-zc-keep aria-expanded="false">💾 ${esc(i18n('Garder cette zone…'))}</button>` : ''}${host.reset ? `<button type="button" class="button small secondary" data-zc-reset title="${esc(i18n('La zone de départ'))}">${esc(i18n('↺ Remettre comme au départ'))}</button>` : ''}</div>
              <div class="zc-keep" data-zc-keepbox hidden><label>${esc(i18n('Le nom de cette zone'))} <input type="text" data-zc-kname maxlength="80" placeholder="${esc(i18n('Le Berry des MAZAUD'))}"></label><span class="ui-hint" data-zc-kat></span><div class="zc-row"><button type="button" class="button small" data-zc-ksave>💾 ${esc(i18n('Garder'))}</button></div></div>
              ${RO ? `<p class="ui-hint">${esc(i18n('Mode consultation : tu peux cadrer pour regarder ; rien n’est enregistré.'))}</p>` : ''}
              <details class="zc-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))} ▸</summary>
                <label class="zc-f"><span>${esc(i18n('Marge autour de la zone'))}</span><input type="range" min="0" max="30" step="1" value="${P0.marge}" data-zc-marge ${RO ? 'disabled' : ''}><output data-zc-margeout>${P0.marge} %</output></label>
                ${pcLine('rien ne touche le bord', 'la zone paraît plus petite')}
                ${host.canRotate ? `<label class="checkbox-line"><input type="checkbox" data-zc-rotate${P0.rotate ? ' checked' : ''}${RO ? ' disabled' : ''}> ${esc(i18n('Tourner le monde pour centrer la zone (projections qui le permettent)'))}</label>${pcLine('la zone est au milieu, peu déformée', 'le monde n’a plus sa place habituelle')}` : ''}
                <h3>${esc(i18n('Les zones toutes faites'))}</h3><p class="ui-hint">${esc(i18n('Décoche pour cacher ; ⇡ pour ranger en tête.'))}</p>
                <ul class="zc-hide" data-zc-hide></ul>
              </details>
              <p class="ui-hint" data-zc-msg role="status"></p>
            </div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), list = $('[data-zc-list]'), msg = t => { $('[data-zc-msg]').textContent = t || ''; };
        const close = () => { try { dlg.close(); } catch (_) {} dlg.remove(); if (openOne === dlg) openOne = null; };
        dlg.addEventListener('close', () => { if (dlg.isConnected) dlg.remove(); });
        dlg.addEventListener('cancel', () => close());
        const item = (z, i, extra = '') => `<div role="listitem" class="zc-it"><button type="button" class="zc-hit" data-zc-i="${i}"><b>${esc(z.icon || '')}${esc(i18n(z.name))}</b>${z.kind ? ` <small>${esc(i18n(z.kind))}</small>` : ''}</button>${extra}</div>`;
        let shown = [];
        const paint = async () => {
            const k = ++seq, q = $('[data-zc-q]').value;
            $('[data-zc-fampane]').hidden = tab !== 'fam';
            dlg.querySelectorAll('[data-zc-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.zcTab === tab)));
            if (tab === 'fam') { list.innerHTML = ''; shown = []; return; }
            let L = [];
            if (tab === 'mine') L = mine().map(z => ({...z, icon: '⭐ ', mine: true})).filter(z => !q || fold(z.name).includes(fold(q)));
            else if (tab === 'faites') { L = presets().filter(z => !q || fold(i18n(z.name)).includes(fold(q)) || fold(z.name).includes(fold(q))).map(z => ({...z, kind: GROUP_L[z.group]}));
                if (q && fold(q).length >= 2) { list.innerHTML = L.map((z, i) => item(z, i)).join('') + `<p class="ui-hint">${esc(i18n('Je cherche aussi dans les pays et les régions…'))}</p>`; shown = L; const more = await search(q); if (k !== seq) return; L = [...L, ...more]; } }
            else if (tab === 'pays') L = q ? await search(q, {levels: ['pays']}) : (await countries()).slice(0, 0);
            else if (tab === 'reg') L = q ? await search(q, {levels: ['zones']}) : [];
            if (k !== seq) return;
            shown = L;
            list.innerHTML = L.length ? L.map((z, i) => item(z, i, z.mine && !RO ? `<button type="button" class="icon-button small" data-zc-del="${mine().findIndex(m => m.name === z.name)}" aria-label="${esc(i18n('Retirer « {n} »', {n: z.name}))}" title="${esc(i18n('Retirer'))}">🗑</button>` : '')).join('')
                : `<p class="ui-hint">${esc(tab === 'mine' ? i18n('Aucune zone gardée : cadre la carte, puis « 💾 Garder cette zone… ».') : (tab === 'pays' || tab === 'reg') && !q ? i18n('Écris un nom dans la recherche.') : i18n('Aucune zone trouvée.'))}</p>`;
        };
        const paintHide = () => { const p = prefs(), all = presets({all: true}), top = p.top.filter(k => all.some(x => x.key === k)), L = [...top.map(k => all.find(x => x.key === k)), ...all.filter(x => !top.includes(x.key))];
            $('[data-zc-hide]').innerHTML = L.map(z => `<li><label class="checkbox-line"><input type="checkbox" data-zc-vis="${esc(z.key)}"${p.hidden.includes(z.key) ? '' : ' checked'}${RO ? ' disabled' : ''}> ${esc(i18n(z.name))}</label>${RO ? '' : `<button type="button" class="icon-button small" data-zc-up="${esc(z.key)}" aria-label="${esc(i18n('Ranger « {n} » en tête', {n: i18n(z.name)}))}" title="${esc(i18n('En tête'))}">⇡</button>`}</li>`).join(''); };
        const apply = (box, name) => {
            const p = prefs(), b = withMargin(box, Number($('[data-zc-marge]').value) || 0), rotate = !!$('[data-zc-rotate]')?.checked;
            let undo = null; try { undo = host.apply(b, {name, rotate}); } catch (e) { console.error(e); A().toast?.(e?.message || String(e), 'error'); return; }
            close(); void p;
            const t = i18n('🌍 Zone : {n}', {n: name || fmtBox(b)});
            if (typeof undo === 'function' && A().undoToast) A().undoToast(t, {undo}); else A().toast?.(t);
        };
        dlg.addEventListener('click', async e => {
            const t = e.target;
            if (t.closest('[data-zc-close]')) return close();
            const tb = t.closest('[data-zc-tab]'); if (tb) { tab = tb.dataset.zcTab; return paint(); }
            const del = t.closest('[data-zc-del]'); if (del) { removeMine(Number(del.dataset.zcDel), () => { if (dlg.isConnected) paint(); }); return; }
            const hit = t.closest('[data-zc-i]'); if (hit) { const z = shown[Number(hit.dataset.zcI)]; if (z) apply(z.box, i18n(z.name)); return; }
            if (t.closest('[data-zc-trace]')) { close(); const b = await host.trace(); if (b) { const u = host.apply(b, {name: '', rotate: false}); const tt = i18n('🌍 Zone : {n}', {n: fmtBox(b)}); if (typeof u === 'function' && A().undoToast) A().undoToast(tt, {undo: u}); else A().toast?.(tt); } return; }
            if (t.closest('[data-zc-reset]')) { const u = host.reset(); close(); if (typeof u === 'function' && A().undoToast) A().undoToast(i18n('Cadrage de départ'), {undo: u, icon: '🌍'}); return; }
            const kb = t.closest('[data-zc-keep]'); if (kb) { const box = $('[data-zc-keepbox]'), cur = host.current?.(); box.hidden = !box.hidden; kb.setAttribute('aria-expanded', String(!box.hidden));
                $('[data-zc-kat]').textContent = okBox(cur) ? i18n('Le cadre de la carte maintenant : {b}', {b: fmtBox(cur)}) : i18n('Cadre d’abord la carte.'); if (!box.hidden) $('[data-zc-kname]').focus(); return; }
            if (t.closest('[data-zc-ksave]')) { const n = $('[data-zc-kname]').value.trim(), cur = host.current?.(); if (!n) { msg(i18n('Écris un nom pour cette zone.')); $('[data-zc-kname]').focus(); return; }
                if (!okBox(cur)) { msg(i18n('Cadre d’abord la carte.')); return; } if (addMine(n, cur.map(r3))) { msg(i18n('⭐ « {n} » gardée : elle se reprend sur n’importe quelle carte.', {n})); $('[data-zc-keepbox]').hidden = true; tab = 'mine'; paint(); } return; }
            if (t.closest('[data-zc-pick]')) { const Pk = root.LCNDA_PICKER || A(); if (!Pk.openPicker) return; const it = await Pk.openPicker({kind: 'person', title: i18n('Autour de qui ?')}); if (it?.id) { dlg.dataset.zcPid = String(Number(it.id)); $('[data-zc-pname]').textContent = it.name || it.label || i18n('Personne choisie'); } return; }
            if (t.closest('[data-zc-famgo]')) { const who = dlg.querySelector('input[name="zc-who"]:checked')?.value || 'all'; msg(i18n('Je cherche les lieux…'));
                try { const r = await familyBox({who, surname: $('[data-zc-sn]').value, pid: Number(dlg.dataset.zcPid) || 0}); if (!r) { msg(i18n('Aucun lieu placé pour ce choix.')); return; } apply(r.box, i18n('Autour de ma famille')); }
                catch (err) { msg(err?.message || String(err)); } return; }
            const up = t.closest('[data-zc-up]'); if (up) { const p = prefs(); savePrefs({top: [up.dataset.zcUp, ...p.top.filter(k => k !== up.dataset.zcUp)]}); paintHide(); paint(); }
        });
        dlg.addEventListener('change', e => {
            const v = e.target.closest('[data-zc-vis]'); if (v) { const p = prefs(), k = v.dataset.zcVis; savePrefs({hidden: v.checked ? p.hidden.filter(x => x !== k) : [...p.hidden, k]}); paint(); return; }
            if (e.target.matches('[data-zc-rotate]')) savePrefs({rotate: e.target.checked});
            if (e.target.matches('input[name="zc-who"]')) { const w = e.target.value; $('[data-zc-snrow]').hidden = w !== 'surname'; $('[data-zc-prow]').hidden = w !== 'person'; }
        });
        dlg.addEventListener('input', e => {
            if (e.target.matches('[data-zc-q]')) { if (tab === 'mine' || tab === 'faites' || tab === 'pays' || tab === 'reg') paint(); else { tab = 'faites'; paint(); } }
            if (e.target.matches('[data-zc-marge]')) { $('[data-zc-margeout]').textContent = e.target.value + ' %'; savePrefs({marge: Number(e.target.value) || 0}); }
        });
        dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-zc-kname]')) { e.preventDefault(); $('[data-zc-ksave]').click(); } if (e.key === 'Enter' && e.target.matches('[data-zc-q]')) { e.preventDefault(); dlg.querySelector('[data-zc-i]')?.click(); } });
        paint(); paintHide();
        dlg.showModal(); setTimeout(() => $('[data-zc-q]')?.focus(), 0);
        return dlg;
    }

    /* ═════════ 1. les cartes des diagrammes (barre « 🗺 Cadrage ») ═════════ */
    const pointsSpec = s => Array.isArray(s?.rows) && s.rows.some(r => r && typeof r === 'object' && String(r.lat ?? '').trim() !== '' && String(r.lon ?? '').trim() !== '');
    function openDiagram(api, prev) {
        const G = GC(); if (!api?.spec) return null;
        const geo = () => (prev && G?.geoOf ? G.geoOf(prev) : null);
        const keys = ['frame', 'view', 'zoneName', 'map', 'projCentre', 'projLon', 'projLat'];
        const snap = () => { const o = api.spec()?.o || {}, b = {}; keys.forEach(k => { b[k] = o[k] ?? ''; }); return b; };
        return open({title: i18n('Diagramme'), canRotate: true,
            current: () => { const g = geo(); return g?.pr?.view && okBox(g.pr.view) ? g.pr.view.map(r3) : null; },
            apply: (b, {name, rotate}) => {
                const before = snap(), s = api.spec() || {}, o = s.o || {}, patch = {frame: 'custom', view: b.map(r3).join(', '), zoneName: String(name || '').slice(0, 80)};
                // une carte de points posée sur le fond de la France : le fond du monde quand la zone sort de la France
                const inFr = b[0] >= -5.6 && b[2] <= 10 && b[1] >= 41 && b[3] <= 51.6;
                if (pointsSpec(s) && !inFr && (!o.map || o.map === 'fr')) patch.map = 'monde';
                if (rotate) Object.assign(patch, {projCentre: 'values', projLon: String(r3((b[0] + b[2]) / 2)), projLat: String(r3((b[1] + b[3]) / 2))});
                api.set(patch); return () => api.set(before);
            },
            reset: () => { const before = snap(); api.set({frame: '', view: '', zoneName: ''}); return () => api.set(before); },
            trace: prev ? () => { const g = geo(); if (!g?.hit) return Promise.resolve(null); return traceRect(g.hit, (cx, cy) => { const g2 = geo() || g, r = g2.hit.getBoundingClientRect(), q = g2.pr.inv((cx - r.left) * g2.w / r.width, (cy - r.top) * g2.h / r.height); return q && isF(q[0]) ? [((q[0] + 540) % 360) - 180, q[1]] : null; }); } : null});
    }
    function hookDiagramBars(scope) {
        (scope || document).querySelectorAll?.('.dgm-bar:not([data-zc-done])').forEach(bar => {
            bar.dataset.zcDone = '1';
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.zcDgm = '1'; b.textContent = '🌍 ' + i18n('Zone…'); b.title = i18n('Choisir la partie du monde : zones toutes faites, mes zones, autour de ma famille, un pays…');
            const at = bar.querySelector('[data-dgm="box"]'); if (at) at.before(b); else bar.appendChild(b);
            b.addEventListener('click', () => { let p = bar.nextElementSibling; while (p && !p._dgmApi) p = p.nextElementSibling; if (!p) p = bar.parentElement?.querySelector(':scope > [data-dg-preview]'); if (p?._dgmApi) openDiagram(p._dgmApi, p); });
        });
    }

    /* ═════════ 2. la Carte libre ═════════ */
    function openCarteLibre(tool) {
        const C = ext.carteLibre; if (!tool?.spec || !C) return null;
        const svgOf = () => tool.el?.querySelector?.('[data-cl-map] svg');
        return open({title: i18n('🖌 Carte libre'), readonly: !!tool.ro,
            current: () => { const v = tool.spec()?.view?.bbox; return okBox(v) ? v.map(r3) : null; },
            apply: b => { const s = tool.spec(); s.view = {...(s.view || {}), bbox: b.slice()}; delete s.view.place; tool.set(s); return null; }, // ↶ : l'étape de la Carte libre
            trace: () => { const sv = svgOf(); if (!sv || !C.project) return Promise.resolve(null); return traceRect(sv, (cx, cy) => { const s = tool.spec(), W = s.view.width, H = s.view.height, r = sv.getBoundingClientRect(), pr = C.project(s.view.bbox, W, H, s.view.projection); return pr.inv((cx - r.left) * W / r.width, (cy - r.top) * H / r.height); }); }});
    }
    function installCL() {
        const C = ext.carteLibre; if (!C?.registerTool || installCL.done) return !!installCL.done; installCL.done = true;
        C.registerTool('zone-carte', {label: 'Zone…', icon: '🌍', hint: 'zones toutes faites, mes zones, autour de ma famille, un pays', run: (spec, {tool} = {}) => { if (tool) openCarteLibre(tool); return null; }});
        C.onOpen?.(api => { const z = api?.el?.querySelector?.('.cl-zoom'); if (!z || z.querySelector('[data-zc-cl]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'cl-tb'; b.dataset.zcCl = '1'; b.textContent = '🌍';
            b.setAttribute('aria-label', i18n('Choisir la zone')); b.title = i18n('Choisir la partie du monde'); z.appendChild(b); b.addEventListener('click', () => openCarteLibre(api)); });
        return true;
    }

    /* ═════════ 3. la 🗺 Carte de l'app (Web Mercator, tuiles de 256 px) ═════════ */
    function openAppMap() {
        const S = () => A().state || {}, redraw = () => { try { (root.LCNDA_PARTS?.drawMap || A().drawMap)?.(); } catch (_) {} };
        const stage = () => document.getElementById('map-stage');
        return open({title: i18n('🗺 Carte'),
            current: () => { const d = S().mapLastDraw, st = stage(); if (!d) return null; const W = 256 * 2 ** d.z; return mercBox((d.left + d.width / 2) / W, (d.top + d.height / 2) / W, d.z, d.width, d.height).map(r3); },
            apply: b => { const st = stage(), before = {c: {...(S().mapCenter || {})}, z: S().mapZoom}, v = miniView(b, st?.clientWidth || 900, st?.clientHeight || 520, 20);
                S().mapCenter = {lat: v.lat, lon: v.lon}; S().mapZoom = clamp(Math.floor(v.zoom), 2, 20); A().persistUiState?.(); redraw();
                return () => { S().mapCenter = before.c; S().mapZoom = before.z; A().persistUiState?.(); redraw(); }; },
            trace: () => { const st = stage(); if (!st) return Promise.resolve(null); return traceRect(st, (cx, cy) => { const d = S().mapLastDraw; if (!d) return null; const r = st.getBoundingClientRect(), W = 256 * 2 ** d.z; return [lonOf((d.left + cx - r.left) / W), latOf((d.top + cy - r.top) / W)]; }); }});
    }
    function mapSetup() {
        const tools = document.querySelector('.map-layout .map-tools') || document.querySelector('.map-tools'); if (!tools || tools.querySelector('[data-zc-map]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.zcMap = '1'; b.textContent = '🌍 ' + i18n('Zone…'); b.title = i18n('Choisir la partie du monde');
        tools.insertBefore(b, tools.querySelector('[data-vc-map]') || tools.querySelector('#map-full') || null);
        b.addEventListener('click', openAppMap);
    }

    /* ═════════ 4. les petites cartes qui bougent (heritage-mini-carte.js) ═════════ */
    function openMini(el) {
        const ctl = ext.miniMapOf?.(el); if (!ctl) return null;
        return open({title: i18n('Carte'),
            current: () => { const b = ctl.bounds?.(); return b ? [b.west, b.south, b.east, b.north].map(r3) : null; },
            apply: b => { const before = ctl.getView?.(); ctl.size?.(); const v = miniView(b, ctl.w || el.clientWidth, ctl.h || el.clientHeight); ctl.setView(v.lat, v.lon, v.zoom); return before ? () => ctl.setView(before.lat, before.lon, before.zoom) : null; },
            reset: () => { const before = ctl.getView?.(); ctl.fit?.(); return before ? () => ctl.setView(before.lat, before.lon, before.zoom) : null; },
            trace: () => traceRect(ctl.el || el, (cx, cy) => { const v = ctl.view; if (!v) return null; const r = (ctl.el || el).getBoundingClientRect(), S = 256 * 2 ** v.z; return [lonOf(v.cx + (cx - r.left - ctl.w / 2) / S), latOf(clamp(v.cy + (cy - r.top - ctl.h / 2) / S, 0, 1))]; })});
    }
    function hookMini(scope) {
        (scope || document).querySelectorAll?.('.mm-ctl:not([data-zc-done])').forEach(c => {
            c.dataset.zcDone = '1'; const b = document.createElement('button'); b.type = 'button'; b.dataset.zcMm = '1'; b.innerHTML = '<span aria-hidden="true">🌍</span>';
            b.setAttribute('aria-label', i18n('Choisir la zone')); b.title = i18n('Choisir la partie du monde');
            // à part (en haut à gauche), pour ne pas allonger la colonne des boutons du zoom sur un petit écran
            const box = document.createElement('div'); box.className = 'zc-mmbox'; box.appendChild(b); (c.parentElement || c).querySelectorAll(':scope > .zc-mmbox').forEach(x => x.remove()); (c.parentElement || c).appendChild(box);
            b.addEventListener('click', e => { e.stopPropagation(); openMini(c.parentElement); });
        });
    }

    /* ═════════ 5. le Studio d'animation : la liste « Cadrage » des frontières ═════════ */
    function hookStudio(scope) {
        (scope || document).querySelectorAll?.('select[data-an-f="view"]:not([data-zc-done])').forEach(sel => {
            sel.dataset.zcDone = '1'; if (sel.disabled) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary zc-an'; b.textContent = '🌍 ' + i18n('Zone…'); sel.after(b);
            b.addEventListener('click', () => open({title: i18n('🎞 Studio d’animation'),
                current: () => { const v = parseBoxView(sel.value); const V = ext.frontieres?.VIEWS || {}; return v ? v.box : V[sel.value] || null; },
                apply: (bx, {name}) => { const before = sel.value, val = `box:${bx.map(r3).join(',')}|${String(name || i18n('Ma zone')).replace(/[|]/g, ' ').slice(0, 60)}`;
                    let op = [...sel.options].find(o => o.value === val); if (!op) { op = document.createElement('option'); op.value = val; op.textContent = '🌍 ' + (name || i18n('Ma zone')); sel.appendChild(op); }
                    sel.value = val; sel.dispatchEvent(new Event('change', {bubbles: true}));
                    return () => { sel.value = before; sel.dispatchEvent(new Event('change', {bubbles: true})); }; }}));
        });
    }

    /* ═════════ branchements ═════════ */
    if (typeof document !== 'undefined') {
        (ext.mapSetup = ext.mapSetup || []).push(mapSetup);
        if (!installCL()) { document.addEventListener('lcnda:carte-libre-ready', installCL, {once: true}); document.addEventListener('DOMContentLoaded', () => installCL()); }
        let t = 0; const scan = () => { t = 0; try { hookDiagramBars(); hookMini(); hookStudio(); } catch (e) { console.error(e); } };
        const start = () => { scan(); try { new MutationObserver(() => { if (!t) t = setTimeout(scan, 60); }).observe(document.body, {childList: true, subtree: true}); } catch (_) {} };
        if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    }
    ext.zoneCarte = {presets, mine, prefs, savePrefs, addMine, removeMine, search, familyBox, withMargin, miniView, mercBox, open, openDiagram, openCarteLibre, openAppMap, openMini, traceRect, parseBoxView, ro, KEY, okBox};
})();
