/* LCNDA — 🧭 La projection des cartes des diagrammes, choisie dans « ⚙️ Personnaliser » (toutes les cartes géographiques de
 * Graphiques → Cartes : carte colorée, migrations, ronds, points, hexagones, cartogramme, carte qui raconte, patronymes, ADN,
 * métiers, lignées, mariages, frontières, anamorphoses…).
 *  · 32 projections rangées en 4 groupes (Monde, Pays et régions, Globe et vues, Historiques), chacune avec une phrase simple :
 *    ce qu'elle garde juste (surfaces, angles, distances…) et quand la prendre. Les calculs (aller et retour, coupure à la ligne
 *    opposée au centre, face cachée du globe) sont dans heritage-diagram-cartes.js (makeProj, fitProj, projOf) ;
 *  · le centre de la carte : automatique (le milieu du cadrage), sur un lieu (« Tulle », « Tulle 45.27, 1.77 », un lieu de
 *    l'arbre déjà placé), ou des valeurs (longitude, latitude) ; la rotation des vues de globe ;
 *  · gardé DANS le diagramme (spec.o.proj, projCentre, projLon, projLat, projPlace, projRot) : chaque diagramme a la sienne.
 *    « Automatique » = comme avant (rien ne change pour les diagrammes déjà faits).
 * La carte en grille (tilegrid) n'a pas de projection : ses carrés sont abstraits. Les anamorphoses partent des formes projetées :
 * elles suivent la projection choisie. Mode consultation : le panneau se lit, rien ne se change.
 * Test : tests/test-diagramme-projections.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const R = () => ext.diagramRender;
    const GC = () => ext.diagramCartes;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const NO_PROJ = new Set(['tilegrid', 'azimuthal', 'globe']); // la carte en grille : des carrés abstraits, sans fond ni projection ; le monde vu de mon village et le globe : leur projection est la leur (heritage-diagram-plus40b.js)
    const isGeo = s => R()?.KINDS?.[s?.kind]?.group === 'Cartes' && !NO_PROJ.has(s?.kind) && !!GC()?.PROJS;
    const KEYS = ['proj', 'projCentre', 'projLon', 'projLat', 'projPlace', 'projRot'];
    const fmt = v => (Math.round(v * 100) / 100).toLocaleString('fr-FR');
    const numOf = v => { if (v === '' || v == null) return NaN; const x = Number(String(v).replace(',', '.').trim()); return Number.isFinite(x) ? x : NaN; };

    function html(s) {
        const o = s.o || {}, G = GC(), ro = kiosk() ? ' disabled' : '';
        const cur = G.PROJS.find(p => p[0] === o.proj), mode = ['place', 'values'].includes(o.projCentre) ? o.projCentre : '';
        const opt = (v, l, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(l)}</option>`;
        const menu = G.projChoices().map(([g, ch]) => `<optgroup label="${esc(g)}">${ch.map(([k, l]) => opt(k, l, (cur ? cur[0] : '') === k)).join('')}</optgroup>`).join('');
        const hint = cur ? i18n(cur[3]) : i18n('Automatique : Equal Earth pour le monde, Lambert pour un pays, une région ou l’Europe (comme avant).');
        const fixed = cur && cur[0] === 'lambert93', globe = cur && G.GLOBE.has(cur[0]);
        const lon = numOf(o.projLon), lat = numOf(o.projLat), rot = numOf(o.projRot);
        const at = Number.isFinite(lon) && Number.isFinite(lat) ? i18n('Centre : {place}{lat} N, {lon} E', {place: o.projPlace ? `${o.projPlace} · ` : '', lat: fmt(lat), lon: fmt(lon)}) : '';
        return `<div class="h-prj" data-prj>
            <label class="h-dgp-row"><span>${esc(i18n('Projection'))}</span><select data-prj-proj data-i18n-off${ro}>${menu}</select></label>
            <p class="ui-hint" data-prj-hint>${esc(hint)}</p>
            ${fixed ? '' : `<label class="h-dgp-row"><span>${esc(i18n('Centre de la carte'))}</span><select data-prj-centre${ro}>${[['', 'Automatique (le milieu du cadrage)'], ['place', 'Sur un lieu'], ['values', 'Des valeurs (longitude, latitude)']].map(([k, l]) => opt(k, i18n(l), mode === k)).join('')}</select></label>`}
            ${!fixed && mode === 'place' ? `<div class="h-dgp-row h-prj-place"><input type="text" data-prj-place maxlength="80" value="${esc(o.projPlace || '')}" placeholder="${esc(i18n('Un lieu : Tulle, ou Tulle 45.27, 1.77'))}" aria-label="${esc(i18n('Lieu au centre de la carte'))}"${ro}><button type="button" class="button small secondary" data-prj-go${ro}>${esc(i18n('Centrer ici'))}</button></div>
                <p class="ui-hint" data-prj-msg>${esc(at)}</p>` : ''}
            ${!fixed && mode === 'values' ? `<div class="h-dgp-row h-prj-xy"><label><span>${esc(i18n('Longitude'))}</span><input type="number" min="-180" max="180" step="0.01" inputmode="decimal" data-prj-lon value="${Number.isFinite(lon) ? esc(lon) : ''}" placeholder="2.35"${ro}></label><label><span>${esc(i18n('Latitude'))}</span><input type="number" min="-90" max="90" step="0.01" inputmode="decimal" data-prj-lat value="${Number.isFinite(lat) ? esc(lat) : ''}" placeholder="48.85"${ro}></label></div>
                <p class="ui-hint">${esc(i18n('En degrés : longitude de -180 (ouest) à 180 (est), latitude de -90 (sud) à 90 (nord).'))}</p>` : ''}
            ${globe ? `<label class="h-dgp-row"><span>${esc(i18n('Rotation du globe'))}</span><span class="h-fdc-op"><input type="range" min="-180" max="180" step="5" data-prj-rot value="${Number.isFinite(rot) ? rot : 0}"${ro}><output>${Number.isFinite(rot) ? rot : 0}°</output></span></label>` : ''}
            ${KEYS.some(k => o[k] !== undefined && o[k] !== '') && !ro ? `<p><button type="button" class="link-button" data-prj-reset>${esc(i18n('↺ Projection automatique'))}</button></p>` : ''}
        </div>`;
    }
    /** un lieu → [longitude, latitude, nom] : coordonnées tapées, lieux déjà placés du diagramme, communes, départements, pays */
    async function findPlace(spec, text) {
        const G = GC(); let hit = G.placeOf(spec, text, []); if (hit) return hit;
        const ids = ['fr-departements', 'monde-50m', 'fr-communes'];
        for (const id of ids) {
            let b = G.loaded(id); if (!b) { try { b = await G.load(id); } catch (_) { b = null; } }
            hit = b ? G.placeOf(spec, text, [b]) : null; if (hit) return hit;
        }
        return null;
    }
    function bind(el, api, sig) {
        const edit = (fn, msg) => {
            if (kiosk()) return;
            const s = api.spec(); s.o = s.o || {}; const before = Object.fromEntries(KEYS.map(k => [k, s.o[k]]));
            fn(s.o); KEYS.forEach(k => { if (s.o[k] === '' || s.o[k] == null) delete s.o[k]; });
            api.changed();
            if (msg) A()?.undoToast?.(msg, {undo: () => { const o = api.spec().o = api.spec().o || {}; KEYS.forEach(k => { if (before[k] === undefined) delete o[k]; else o[k] = before[k]; }); api.changed(); }});
        };
        const go = async () => {
            const box = el.querySelector('[data-prj]'), inp = box?.querySelector('[data-prj-place]'), msg = box?.querySelector('[data-prj-msg]'); if (!inp || kiosk()) return;
            const text = String(inp.value || '').trim().slice(0, 80); if (!text) return;
            if (msg) msg.textContent = i18n('Je cherche ce lieu…');
            let hit = null; try { hit = await findPlace(api.spec(), text); } catch (_) { hit = null; }
            if (!hit) { if (msg) msg.textContent = i18n('Lieu introuvable : écris par exemple « Tulle » ou « Tulle 45.27, 1.77 ».'); return; }
            edit(o => { o.projCentre = 'place'; o.projLon = Math.round(hit[0] * 1e4) / 1e4; o.projLat = Math.round(hit[1] * 1e4) / 1e4; o.projPlace = String(hit[2] || text).slice(0, 80); }, i18n('Carte centrée sur {place}', {place: String(hit[2] || text).slice(0, 80)}));
        };
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-prj]')) return;
            if (t.matches('[data-prj-proj]')) return edit(o => { o.proj = t.value; if (!GC().GLOBE.has(t.value)) delete o.projRot; }, i18n('Projection changée'));
            if (t.matches('[data-prj-centre]')) return edit(o => { o.projCentre = t.value; if (!t.value) { delete o.projLon; delete o.projLat; delete o.projPlace; } });
            if (t.matches('[data-prj-lon], [data-prj-lat]')) return edit(o => {
                const box = t.closest('[data-prj]'), lo = numOf(box.querySelector('[data-prj-lon]')?.value), la = numOf(box.querySelector('[data-prj-lat]')?.value);
                o.projCentre = 'values'; o.projLon = Number.isFinite(lo) ? Math.max(-180, Math.min(180, lo)) : ''; o.projLat = Number.isFinite(la) ? Math.max(-90, Math.min(90, la)) : ''; delete o.projPlace;
            });
            if (t.matches('[data-prj-rot]')) return edit(o => { const r = numOf(t.value); o.projRot = Number.isFinite(r) && r !== 0 ? Math.max(-180, Math.min(180, r)) : ''; });
        }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-prj-rot]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value}°`; } }, sig);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-prj-place]')) { e.preventDefault(); go(); } }, sig);
        el.addEventListener('click', e => {
            if (e.target.closest?.('[data-prj-go]')) return go();
            if (e.target.closest?.('[data-prj-reset]')) return edit(o => { KEYS.forEach(k => delete o[k]); }, i18n('Projection remise en automatique'));
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'projection', title: `🧭 ${esc(i18n('Projection'))}`, when: isGeo,
        hint: esc(i18n('La façon d’aplatir la Terre sur la carte : surfaces justes, angles justes, distances justes depuis un lieu, globe vu de l’espace, cartes anciennes… Avec son centre et, pour un globe, sa rotation. Gardée avec ce diagramme, et dans ses exports.')),
        html, bind,
    });
    ext.diagramProjections = {isGeo, NO_PROJ, KEYS, findPlace};
})();
