/* LCNDA — 🔎 Enquête photo : 6 aides de plus. Chargé après heritage-enquete-photo-plus9.js ; s'ajoute à la grille des aides — chacune
 * DANS le groupe qui lui va (même nom de groupe : heritage-enquete-photo-aides.js les range ensemble) — et aux boutons des questions
 * guidées (ext.enquetePhotoPlus). Calculs : app-enquete-photo-core10.js. Serveur : lib/enquete_photo_plus10.php (GET ep&op=p10_names,
 * p10_placename ; rien n'y écrit). Essai : tests/test-enquete-photo-plus10.js.
 *  📷 Lire la photo elle-même : 📷 quel appareil ? · 🪑 la pose et l'appui-tête (existait en partie : 💥 « pose longue » de
 *     heritage-enquete-photo-plus9.js ; ici les signes du temps de pose réunis, leur force et la fourchette) ;
 *  🗺 Retrouver le lieu : 📍 où était le photographe ? (deux alignements de repères, tracés sur la photo et posés sur la carte
 *     hors ligne de l'app → le croisement et son cercle d'incertitude) · 🏷 le nom du lieu a changé ;
 *  🏘 Le lieu en détail : 🌳 l'arbre qui a grandi (existait en plus simple : 🌳 « Les arbres », trois étiquettes sans calcul ; ici
 *     l'essence, le tour du tronc et les années d'écart) ;
 *  🔍 Encore sur l'image : 🔤 lire un nom flou (lettres lisibles et « ? » → communes, lieux, rues et noms de famille de l'app).
 * Chaque aide : un indice « Supposé » par défaut (↶ Annuler) ; en consultation et pour un invité, tout se lit, rien ne s'écrit.
 * Rien ne part sur Internet : seulement des liens ↗ qu'on clique soi-même ; la carte n'a que le fond hors ligne de l'app ;
 * jamais de visages, jamais de propriétaire de plaque.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, K = () => window.LCNDA_EP_CORE10, X = () => ext.enquetePhotoAides || {};
    const T = (s, v) => { if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number.isInteger(x) && x >= 1000 && x <= 2200 ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const empty = (t, icon = '🔍') => (A().empty ? A().empty(t, {icon}) : `<p class="empty-line">${esc(t)}</p>`);
    const dlgOpen = o => { const d = ext.openDialog?.(o); d?.classList.add('ep8-dlg', 'ep9-dlg', 'ep10-dlg'); return d; };
    const seg = (label, items, cls = '') => (UI().segmented ? UI().segmented({label, cls, items}) : `<span class="ep8-seg ${cls}">${items.map(i => `<button type="button" class="button small secondary${i.on ? ' is-active' : ''}" ${i.attrs}>${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.parentElement?.querySelectorAll('button').forEach(x => x.classList.toggle('is-active', x === b)));
    const src = (u, n) => (u ? `<a class="ep9-src" href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n || T('Source'))}</a>` : '');
    const wikiName = u => (/en\.wikipedia/.test(u) ? T('Wikipédia (anglais)') : 'Wikipédia');
    const CERTS = [['proven', 'Prouvé'], ['probable', 'Probable'], ['supposed', 'Supposé']];
    const certSeg = (on = 'supposed') => `<div class="ep8-cert"><span class="pk-lab">${esc(T('Certitude'))}</span>${seg(T('Certitude'), CERTS.map(([k, l]) => ({on: k === on, attrs: `data-p10c="${k}"`, html: esc(T(l))})))}<input type="hidden" name="p10c" value="${on}"></div>`;
    const bindCert = dg => dg.addEventListener('click', e => { const b = e.target.closest('[data-p10c]'); if (!b) return; segPick(b); const h = dg.querySelector('[name=p10c]'); if (h) h.value = b.dataset.p10c; });
    const certOf = dg => dg.querySelector('[name=p10c]')?.value || 'supposed';
    const nf = (n, d = 1) => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n, {maximumFractionDigits: d}) : String(Math.round(n * 10 ** d) / 10 ** d).replace('.', ','));
    const imgs = api => api.images.filter(im => im.media?.media_type === 'image' && im.media.filename && !im.media.missing);
    const imageChoice = (api, name, cur, list = imgs(api)) => `<select name="${name}">${list.map(im => `<option value="${im.id}" ${im.id === cur ? 'selected' : ''}>${esc(api.letterOf(im))} · ${esc(im.label || im.media?.title || '')}</option>`).join('')}</select>`;
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const ro = api => api.ro || kiosk() || !!window.LCNDA_GUEST;
    const placeOf = api => X().placeOf?.(api) || null;
    const yearRange = (a, b) => (a == null && b == null ? '?' : a === b ? String(a) : a == null ? T('avant {y}', {y: b}) : b == null ? T('après {y}', {y: a}) : `${a}–${b}`);
    const roNote = () => `<p class="muted"><small>🔒 ${esc(T('Mode consultation : rien ne peut être modifié.'))}</small></p>`;
    const numOf = (dg, n) => { const v = String(dg.querySelector(`[name="${n}"]`)?.value ?? '').trim().replace(',', '.'); return v === '' || !Number.isFinite(Number(v)) ? null : Number(v); };
    const checks = (list, name) => `<div class="ep9-checks">${list.map(s => `<label class="ep10-chk"><input type="checkbox" name="${name}" value="${s.k}"> <span>${esc(T(s.n))}${s.from || s.to ? ` <small class="muted">(${esc(yearRange(s.from ?? null, s.to ?? null))})</small>` : ''}</span></label>`).join('')}</div>`;
    const checked = (dg, name) => [...dg.querySelectorAll(`[name="${name}"]:checked`)].map(i => i.value);
    /** un indice (« Supposé » par défaut, ↶ par l'enquête) */
    async function keep(api, o, dg = null) { if (ro(api)) return null; return api.addClue({certainty: dg ? certOf(dg) : 'supposed', ...o}); }
    let cssDone = false;
    function css() {
        if (cssDone || document.getElementById('ep10-css')) return; cssDone = true;
        const s = document.createElement('style'); s.id = 'ep10-css';
        s.textContent = `.ep10-chk{display:flex;gap:6px;align-items:flex-start;min-width:0;overflow-wrap:anywhere}.ep10-chk input{margin-top:3px;flex:0 0 auto}
.ep10-bar{display:block;height:6px;background:var(--blue-bright,#055dff);margin-top:3px;max-width:100%}
.ep10-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:12px;min-width:0}
.ep10-photo{position:relative;overflow:hidden;border:2px solid var(--ink,#111);box-shadow:4px 4px 0 rgba(5,93,255,.3);min-width:0;line-height:0;cursor:crosshair}
.ep10-photo img{display:block;width:100%;height:auto;max-height:300px;object-fit:contain;background:#000}
.ep10-photo svg,.ep10-map svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ep10-map{position:relative;height:260px;overflow:hidden;border:2px solid var(--ink,#111);box-shadow:4px 4px 0 rgba(5,93,255,.3);background:var(--paper,#eef);touch-action:none;cursor:crosshair;min-width:0}
.ep10-map .ep10-tiles img{position:absolute;width:256px;height:256px;user-select:none}
.ep10-zoom{position:absolute;right:6px;top:6px;display:flex;flex-direction:column;gap:4px;z-index:2}.ep10-zoom button{min-width:32px}
.ep10-pts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px;min-width:0}
.ep10-pts fieldset{margin:0;padding:12px;border:2px solid var(--ink,#111);min-width:0}.ep10-pts input{max-width:100%;min-width:0}
:root[data-theme="dark"] .ep10-photo,:root[data-theme="dark"] .ep10-map,:root[data-theme="dark"] .ep10-pts fieldset{border-color:var(--line-color,#888)}`;
        document.head.appendChild(s);
    }

    /* ═════════ 1. 📷 quel appareil ? ═════════ */
    function camera(api) {
        const S = K().CAMERA_SIGNS;
        const dg = dlgOpen({eyebrow: T('📷 L’APPAREIL'), title: T('Quel appareil a pris la photo ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Coche ce que tu vois sur l’image : les coins, le flou, la netteté, le format. L’app propose les familles d’appareils qui donnent ce rendu, et les décennies où elles servaient.'))}</p>
                <fieldset class="ep8-box"><legend>${esc(T('Ce qu’on voit'))}</legend>${checks(S, 'p10sig')}</fieldset>
                <div class="ep8-out" data-p10camout aria-live="polite"></div>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg); css();
        let g = null;
        const calc = () => { g = K().cameraGuess(checked(dg, 'p10sig')); const out = dg.querySelector('[data-p10camout]');
            if (!g) { out.innerHTML = empty(T('Coche au moins un signe.'), '📷'); return; }
            out.innerHTML = (g.list.length ? `<ul class="ep9-list">${g.list.slice(0, 6).map(c => `<li class="${g.keep.includes(c.k) ? 'is-in' : ''}"><span><b>${esc(T(c.n))}</b> <small class="muted">${esc(yearRange(c.from, c.to ?? null))}</small> ${src(c.url, wikiName(c.url))}<i class="ep10-bar" style="width:${c.pct}%"></i></span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p10cam="${c.k}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>` : '')
                + (g.conflict ? `<p class="ui-hint">⚠ ${esc(T('Ces signes ne vont pas ensemble : revois-en un.'))}</p>` : `<p><b>${esc(T('Plutôt entre {a} et {b}', {a: g.from, b: g.to ?? T('aujourd’hui')}))}</b>${g.decades.length ? ` <small class="muted">· ${esc(T('décennies : {l}', {l: g.decades.map(d => `${d}`).join(', ')}))}</small>` : ''}</p>${ro(api) ? '' : `<button type="button" class="button small" data-p10camwin>＋ ${esc(T('Indice (la fourchette)'))}</button>`}`)
                + `<p class="muted"><small>${esc(T('Des signes du rendu, pas une preuve : un vieil appareil a pu servir longtemps. Indice « Supposé » par défaut.'))}</small></p>`; };
        dg.addEventListener('change', e => { if (e.target.name === 'p10sig') calc(); });
        dg.addEventListener('click', async e => {
            if (ro(api) || !g) return;
            const sigs = checked(dg, 'p10sig'), names = K().CAMERA_SIGNS.filter(s => sigs.includes(s.k)).map(s => T(s.n)).join(' ; ');
            const b = e.target.closest('[data-p10cam]'); if (b) { const c = g.list.find(x => x.k === b.dataset.p10cam); b.disabled = true;
                await keep(api, {kind: 'support', text: T('Appareil probable : {n}', {n: T(c.n)}), date_from: c.from, date_to: c.to ?? null, url: c.url, why: T('Vu sur l’image : {l}', {l: names}).slice(0, 2000), images: api.img ? {[api.img.id]: 'yes'} : undefined, data: {camera: {family: c.k, signs: sigs}}}, dg); return; }
            const w = e.target.closest('[data-p10camwin]'); if (w && !g.conflict) { w.disabled = true; const top = g.list[0];
                await keep(api, {kind: 'support', text: T('Le rendu de l’appareil : plutôt {r}', {r: yearRange(g.from, g.to)}), date_from: g.from, date_to: g.to, url: top?.url || '', why: T('Vu sur l’image : {l}', {l: names}).slice(0, 2000), data: {camera: {window: true, keep: g.keep, signs: sigs}}}, dg); }
        });
        calc();
    }

    /* ═════════ 2. 🪑 la pose et l'appui-tête ═════════ */
    function pose(api) {
        const S = K().POSE_SIGNS;
        const dg = dlgOpen({eyebrow: T('🪑 LA POSE'), title: T('La pose et l’appui-tête'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Aux premiers temps de la photographie, il fallait rester immobile plusieurs secondes, parfois des minutes : le photographe calait la tête sur un appui-tête dont le pied dépasse parfois derrière la personne. Ce qui bouge est flou. Avec les plaques rapides des années 1880, on saisit enfin le mouvement.'))}</p>
                <fieldset class="ep8-box"><legend>${esc(T('Ce qu’on voit'))}</legend>${checks(S, 'p10pose')}</fieldset>
                <div class="ep8-out" data-p10poseout aria-live="polite"></div>
                <p class="ui-hint">${[...new Set(S.map(s => s.url))].map(u => src(u, decodeURIComponent(u.split('/wiki/')[1] || '').replace(/_/g, ' '))).join(' ')}</p>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg); css();
        let w = null;
        const LV = {fort: 'signe fort', moyen: 'signe moyen', faible: 'signe faible'};
        const calc = () => { w = K().poseWindow(checked(dg, 'p10pose')); const out = dg.querySelector('[data-p10poseout]');
            out.innerHTML = !w ? empty(T('Coche au moins un signe.'), '🪑') : w.conflict ? `<p class="ui-hint">⚠ ${esc(T('Ces signes ne vont pas ensemble : revois-en un.'))}</p>`
                : `<p><b>${esc(w.to && !w.from ? T('Plutôt avant {y}', {y: w.to}) : w.from && !w.to ? T('Plutôt après {y}', {y: w.from}) : T('Plutôt entre {a} et {b}', {a: w.from, b: w.to}))}</b> <span class="ui-badge">${esc(T(LV[w.level]))}</span></p>${ro(api) ? '' : `<button type="button" class="button small" data-p10posekeep>＋ ${esc(T('Indice'))}</button>`}`; };
        dg.addEventListener('change', e => { if (e.target.name === 'p10pose') calc(); });
        dg.addEventListener('click', async e => {
            const b = e.target.closest('[data-p10posekeep]'); if (!b || ro(api) || !w || w.conflict) return; b.disabled = true;
            const ks = checked(dg, 'p10pose'), L = S.filter(s => ks.includes(s.k));
            await keep(api, {kind: 'date', text: T('La pose : {r} ({l})', {r: yearRange(w.from, w.to), l: T(LV[w.level])}), date_from: w.from, date_to: w.to, url: L[0]?.url || '', why: L.map(s => T(s.n)).join(' ; ').slice(0, 2000), images: api.img ? {[api.img.id]: 'yes'} : undefined, data: {pose: {signs: ks, level: w.level}}}, dg);
        });
        calc();
    }

    /* ═════════ 3. 📍 où était le photographe ? ═════════ */
    const PTS = [['a1', 'A · le plus proche'], ['a2', 'A · le plus loin'], ['b1', 'B · le plus proche'], ['b2', 'B · le plus loin']];
    const PCOL = {a1: '#d9480f', a2: '#d9480f', b1: '#055dff', b2: '#055dff'};
    function sight(api) {
        const list = imgs(api); if (!list.length) return toast(T('Choisis d’abord une image.'), 'error');
        const last = [...api.clues].reverse().find(c => c.data?.sight?.pts), pl = placeOf(api);
        const S = {im: api.img && list.includes(api.img) ? api.img : list[0], act: 'a1', photo: {...(last?.data.sight.photo || {})}, pts: JSON.parse(JSON.stringify(last?.data.sight.pts || {})), names: {...(last?.data.sight.names || {})}, fov: last?.data.sight.fov || 50, res: null};
        const any = Object.values(S.pts).find(p => p && Number.isFinite(p.lat));
        const V = {lat: any?.lat ?? pl?.lat ?? 46.6, lon: any?.lon ?? pl?.lon ?? 2.4, z: any || pl?.lat != null ? 16 : 6};
        const dg = dlgOpen({eyebrow: T('📍 LE PHOTOGRAPHE'), title: T('Où était le photographe ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Cherche sur la photo deux choses qui se cachent l’une derrière l’autre (un clocher juste derrière une cheminée) : le photographe était sur la ligne qui les joint. Avec deux alignements, il était au croisement. Pose chaque repère sur la photo, puis sur la carte.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Image'))}${imageChoice(api, 'img', S.im.id, list)}</label><label>${esc(T('Angle de vue (°)'))}<input name="fov" inputmode="numeric" value="${esc(S.fov)}"></label></div>
                <div class="ep8-xrow" data-p10act>${seg(T('Repère à poser'), PTS.map(([k, l]) => ({on: k === S.act, attrs: `data-p10pt="${k}"`, html: esc(T(l))})))}</div>
                <div class="ep10-two"><div><div class="ep10-photo" data-p10photo><img alt="" draggable="false"><svg viewBox="0 0 100 100" preserveAspectRatio="none" data-p10psvg></svg></div><p class="muted"><small>${esc(T('Clique sur la photo pour poser le repère choisi.'))}</small></p></div>
                    <div><div class="ep10-map" data-p10map><div class="ep10-tiles"></div><svg data-p10msvg></svg><div class="ep10-zoom"><button type="button" class="button small secondary" data-p10z="1" aria-label="${esc(T('Zoomer'))}">＋</button><button type="button" class="button small secondary" data-p10z="-1" aria-label="${esc(T('Dézoomer'))}">−</button></div></div><p class="muted"><small>${esc(T('Carte hors ligne de l’app : glisse pour te déplacer, clique pour poser le repère choisi.'))}</small></p></div></div>
                <div class="ep10-pts">${PTS.map(([k, l]) => `<fieldset><legend>${esc(T(l))}</legend><label>${esc(T('Quoi ?'))}<input name="n_${k}" maxlength="60" value="${esc(S.names[k] || '')}" placeholder="${esc(k.endsWith('1') ? T('la cheminée') : T('le clocher'))}"></label><div class="ep8-xrow"><label>${esc(T('Latitude'))}<input name="lat_${k}" inputmode="decimal" value="${esc(S.pts[k]?.lat ?? '')}"></label><label>${esc(T('Longitude'))}<input name="lon_${k}" inputmode="decimal" value="${esc(S.pts[k]?.lon ?? '')}"></label></div></fieldset>`).join('')}</div>
                <div class="ep8-out" data-p10sout aria-live="polite"></div>${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p10skeep>＋ ${esc(T('Indice de lieu'))}</button></div>${certSeg()}`}
                <p class="ui-hint">${src('https://fr.wikipedia.org/wiki/Triangulation', T('La triangulation'))} ${src('https://en.wikipedia.org/wiki/Leading_lights', T('Les alignements (marins)'))}</p>`, onSubmit: () => true});
        if (!dg) return; bindCert(dg); css();
        const img = dg.querySelector('[data-p10photo] img'), psvg = dg.querySelector('[data-p10psvg]'), map = dg.querySelector('[data-p10map]'), tiles = map.querySelector('.ep10-tiles'), msvg = map.querySelector('[data-p10msvg]');
        img.src = api.mediaSrc(S.im.media);
        const drawPhoto = () => {
            const line = (p, q, c) => (p && q ? `<line x1="${p.x * 100}" y1="${p.y * 100}" x2="${q.x * 100}" y2="${q.y * 100}" stroke="${c}" stroke-width="0.6" stroke-dasharray="2 1.5" vector-effect="non-scaling-stroke"/>` : '');
            psvg.innerHTML = line(S.photo.a1, S.photo.a2, PCOL.a1) + line(S.photo.b1, S.photo.b2, PCOL.b1) + PTS.map(([k]) => { const p = S.photo[k]; return p ? `<circle cx="${p.x * 100}" cy="${p.y * 100}" r="1.6" fill="${PCOL[k]}" stroke="#fff" stroke-width="0.5"/><text x="${p.x * 100 + 2}" y="${p.y * 100 - 2}" font-size="5" fill="#fff" stroke="#000" stroke-width="0.3">${k.toUpperCase()}</text>` : ''; }).join('');
        };
        const app = A(), Lx = (lon, z) => app.lngToX(lon, z), Ly = (lat, z) => app.latToY(lat, z);
        const view = () => { const w = map.clientWidth || 300, h = map.clientHeight || 260; return {w, h, left: Lx(V.lon, V.z) - w / 2, top: Ly(V.lat, V.z) - h / 2}; };
        const at = (cx, cy) => { const r = map.getBoundingClientRect(), {left, top} = view(); return {lat: Math.round(app.yToLat(top + cy - r.top, V.z) * 1e6) / 1e6, lon: Math.round(app.xToLng(left + cx - r.left, V.z) * 1e6) / 1e6}; };
        const drawMap = () => {
            if (!app.lngToX) return; const {w, h, left, top} = view(), n = 2 ** V.z; let t = '';
            if (app.offlineTileUrl) for (let x = Math.floor(left / 256); x <= Math.floor((left + w) / 256); x++) for (let y = Math.floor(top / 256); y <= Math.floor((top + h) / 256); y++) {
                if (y < 0 || y >= n) continue; t += `<img src="${esc(app.offlineTileUrl(V.z, ((x % n) + n) % n, y))}" alt="" draggable="false" style="left:${Math.round(x * 256 - left)}px;top:${Math.round(y * 256 - top)}px">`; }
            tiles.innerHTML = t; msvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
            const P = p => [Lx(p.lon, V.z) - left, Ly(p.lat, V.z) - top], ok = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
            let s = '';
            for (const [a, b] of [['a1', 'a2'], ['b1', 'b2']]) { const p = S.pts[a], q = S.pts[b]; if (!ok(p) || !ok(q)) continue;
                const [x1, y1] = P(p), [x2, y2] = P(q), dx = x1 - x2, dy = y1 - y2, L = Math.hypot(dx, dy) || 1, k = 3000 / L;
                s += `<line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${(x1 + dx * k).toFixed(1)}" y2="${(y1 + dy * k).toFixed(1)}" stroke="${PCOL[a]}" stroke-width="2" stroke-dasharray="6 4"/>`; }
            if (S.res) { const [x, y] = P(S.res), mpp = 156543.03392 * Math.cos(S.res.lat * Math.PI / 180) / n; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(4, S.res.r / mpp).toFixed(1)}" fill="rgba(5,93,255,.15)" stroke="#055dff" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#111" stroke="#fff" stroke-width="2"/>`; }
            PTS.forEach(([k]) => { const p = S.pts[k]; if (!ok(p)) return; const [x, y] = P(p); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${PCOL[k]}" stroke="#fff" stroke-width="2"/><text x="${(x + 8).toFixed(1)}" y="${(y - 6).toFixed(1)}" font-size="12" font-weight="700" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${k.toUpperCase()}</text>`; });
            msvg.innerHTML = s;
        };
        const calc = () => {
            const fov = Number(String(dg.querySelector('[name=fov]').value).replace(',', '.')) || 50; S.fov = fov;
            const err = (a, b) => (S.photo[a] && S.photo[b] ? K().misalign(S.photo[a].x - S.photo[b].x, fov) : 1);
            S.res = K().sightIntersect(S.pts.a1, S.pts.a2, S.pts.b1, S.pts.b2, {errA: err('a1', 'a2'), errB: err('b1', 'b2')});
            const out = dg.querySelector('[data-p10sout]'), n = PTS.filter(([k]) => S.pts[k] && Number.isFinite(S.pts[k].lat)).length;
            out.innerHTML = S.res ? `<p><b>${esc(T('Le photographe était vers {lat}, {lon}, à {r} m près.', {lat: nf(S.res.lat, 5), lon: nf(S.res.lon, 5), r: S.res.r}))}</b> <small class="muted">${esc(T('Les deux lignes se croisent à {a}°.', {a: S.res.angle}))}</small></p>${S.res.ahead ? '' : `<p class="ui-hint">⚠ ${esc(T('Le croisement tombe derrière un repère : vérifie lequel est le plus proche et lequel est le plus loin.'))}</p>`}${S.res.angle < 20 ? `<p class="ui-hint">${esc(T('Les deux lignes sont presque parallèles : le cercle est grand ; cherche un alignement plus en travers.'))}</p>` : ''}`
                : empty(n < 4 ? T('Pose les quatre repères sur la carte ({n} sur 4).', {n}) : T('Les deux alignements sont presque parallèles : ils ne se croisent pas nettement.'), '📍');
            drawMap();
        };
        const readInputs = () => { PTS.forEach(([k]) => { const la = numOf(dg, `lat_${k}`), lo = numOf(dg, `lon_${k}`); S.pts[k] = la != null && lo != null ? {lat: la, lon: lo} : null; S.names[k] = dg.querySelector(`[name=n_${k}]`).value.trim(); }); };
        dg.addEventListener('input', e => { const n = e.target.name || ''; if (/^(lat|lon|n)_|^fov$/.test(n)) { readInputs(); calc(); } });
        dg.addEventListener('change', e => { if (e.target.name === 'img') { S.im = list.find(i => String(i.id) === e.target.value) || S.im; img.src = api.mediaSrc(S.im.media); S.photo = {}; drawPhoto(); calc(); } });
        const nextAct = () => { const i = PTS.findIndex(([k]) => k === S.act); const b = dg.querySelector(`[data-p10pt="${PTS[(i + 1) % 4][0]}"]`); if (b) { segPick(b); S.act = b.dataset.p10pt; } };
        dg.querySelector('[data-p10photo]').addEventListener('click', e => { const r = img.getBoundingClientRect(); if (!r.width) return; S.photo[S.act] = {x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))}; drawPhoto(); calc(); });
        let drag = null;
        map.addEventListener('pointerdown', e => { if (e.button !== 0 || e.target.closest('button')) return; drag = {x: e.clientX, y: e.clientY, cx: Lx(V.lon, V.z), cy: Ly(V.lat, V.z), moved: false}; map.setPointerCapture?.(e.pointerId); });
        map.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; if (!drag.moved) return; V.lon = app.xToLng(drag.cx - dx, V.z); V.lat = app.yToLat(drag.cy - dy, V.z); drawMap(); });
        map.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.moved) return; const p = at(e.clientX, e.clientY); S.pts[S.act] = p;
            dg.querySelector(`[name=lat_${S.act}]`).value = p.lat; dg.querySelector(`[name=lon_${S.act}]`).value = p.lon; calc(); nextAct(); });
        dg.addEventListener('click', async e => {
            const a = e.target.closest('[data-p10pt]'); if (a) { segPick(a); S.act = a.dataset.p10pt; return; }
            const z = e.target.closest('[data-p10z]'); if (z) { V.z = Math.max(3, Math.min(18, V.z + Number(z.dataset.p10z))); drawMap(); return; }
            const b = e.target.closest('[data-p10skeep]'); if (!b || ro(api)) return; if (!S.res) return toast(T('Pose d’abord les quatre repères sur la carte.'), 'error');
            readInputs(); const nm = k => S.names[k] || k.toUpperCase(); b.disabled = true;
            await keep(api, {kind: 'lieu', text: T('Photo prise vers {lat}, {lon} (à {r} m près)', {lat: nf(S.res.lat, 5), lon: nf(S.res.lon, 5), r: S.res.r}), why: T('Alignements : {a} derrière {b} ; {c} derrière {d}', {a: nm('a2'), b: nm('a1'), c: nm('b2'), d: nm('b1')}).slice(0, 2000),
                images: {[S.im.id]: 'yes'}, data: {sight: {pts: S.pts, photo: S.photo, names: S.names, fov: S.fov, lat: S.res.lat, lon: S.res.lon, r: S.res.r}}}, dg); b.disabled = false;
        });
        img.addEventListener('load', drawPhoto); drawPhoto();
        requestAnimationFrame(calc); calc();
    }

    /* ═════════ 4. 🌳 l'arbre qui a grandi ═════════ */
    function tree(api) {
        const L = K().TREES, R = K().TREE_REFS, year = new Date().getFullYear();
        const dg = dlgOpen({eyebrow: T('🌳 L’ARBRE'), title: T('L’arbre qui a grandi'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Un arbre de la photo est encore là ? Mesure le tour de son tronc à hauteur de poitrine (1,30 m), puis estime son tour sur la photo en le comparant à ce qui est à côté. Le tronc grossit de quelques centimètres par an : l’écart donne les années.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Essence'))}<select name="sp">${L.map(t => `<option value="${t.k}">${esc(T(t.n))}</option>`).join('')}</select></label><label>${esc(T('Tour aujourd’hui (cm)'))}<input name="now" inputmode="decimal" placeholder="250"></label><label>${esc(T('Mesuré en'))}<input name="year" inputmode="numeric" value="${year}"></label></div>
                <fieldset class="ep8-box"><legend>${esc(T('Sur la photo'))}</legend><div class="ep8-xrow"><label>${esc(T('Le tronc fait'))}<input name="ratio" inputmode="decimal" placeholder="0,6"></label><label>${esc(T('fois la largeur de'))}<select name="ref">${R.map(r => `<option value="${r.k}">${esc(T(r.n))} (${r.cm} cm)</option>`).join('')}</select></label></div>
                    <div class="ep8-xrow"><label>${esc(T('ou son tour estimé (cm)'))}<input name="then" inputmode="decimal" placeholder="80"></label></div></fieldset>
                <div class="ep8-out" data-p10tout aria-live="polite"></div>
                <p class="muted"><small>${esc(T('Croissance moyenne d’un arbre qui pousse à découvert, en fourchette large : en forêt, à l’ombre ou très vieux, il grossit moins vite. Indice « Supposé ».'))} ${src(K().TREES.find(t => t.k === 'autre').url, T('Mesurer un tronc'))}</small></p>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg); css();
        let r = null, sp = L[0], then = null;
        const calc = () => {
            sp = L.find(t => t.k === dg.querySelector('[name=sp]').value) || L[0];
            const ratio = numOf(dg, 'ratio'), ref = R.find(x => x.k === dg.querySelector('[name=ref]').value), direct = numOf(dg, 'then');
            then = direct ?? (ratio ? K().girthFromRatio(ratio, ref?.cm) : null);
            r = then != null ? K().treeYears(sp, numOf(dg, 'now'), then, numOf(dg, 'year') ?? year) : null; const out = dg.querySelector('[data-p10tout]');
            out.innerHTML = !r ? empty(T('Donne le tour d’aujourd’hui et celui de la photo.'), '🌳') : !r.ok ? `<p class="ui-hint">⚠ ${esc(T('Le tronc de la photo n’est pas plus fin qu’aujourd’hui : revois les mesures.'))}</p>`
                : `<p>${esc(T('{n} : environ {a} à {b} cm de tour par an.', {n: T(sp.n), a: nf(sp.lo), b: nf(sp.hi)}))} ${src(sp.url, 'Wikipédia')}</p><p><b>${esc(T('Sur la photo, le tronc faisait environ {t} cm : de {a} à {b} ans plus tôt, donc vers {c}–{d}.', {t: Math.round(then), a: r.years[0], b: r.years[1], c: r.from, d: r.to}))}</b></p>${ro(api) ? '' : `<button type="button" class="button small" data-p10tkeep>＋ ${esc(T('Indice'))}</button>`}`;
        };
        dg.addEventListener('input', calc); dg.addEventListener('change', e => { if (e.target.matches('select')) calc(); }); // pas sur un champ quitté : le bouton ＋ ne doit pas être redessiné sous le clic
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-p10tkeep]'); if (!b || ro(api) || !r?.ok) return; b.disabled = true;
            await keep(api, {kind: 'date', text: T('L’arbre ({n}) : {a} cm aujourd’hui, environ {t} cm sur la photo → {c}–{d}', {n: T(sp.n), a: Math.round(numOf(dg, 'now')), t: Math.round(then), c: r.from, d: r.to}), date_from: r.from, date_to: r.to, url: sp.url,
                why: T('Croissance moyenne de l’essence ({a} à {b} cm de tour par an), avec une marge', {a: nf(sp.lo), b: nf(sp.hi)}), images: api.img ? {[api.img.id]: 'yes'} : undefined, data: {tree: {species: sp.k, now: numOf(dg, 'now'), then: Math.round(then), years: r.years}}}, dg); b.disabled = false; });
        calc();
    }

    /* ═════════ 5. 🔤 lire un nom flou ═════════ */
    const KINDS = {lieu: 'Lieu de ma base', commune: 'Commune (INSEE)', rue: 'Rue (adresses de l’app)', nom: 'Nom de famille'};
    function fuzzy(api) {
        const dg = dlgOpen({eyebrow: T('🔤 NOM FLOU'), title: T('Lire un nom flou'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une enseigne, un panneau, une plaque de rue à moitié lisible : écris les lettres que tu vois et un ? pour chaque lettre illisible (un * pour un bout illisible). L’app cherche dans les communes, les lieux, les rues et les noms de famille déjà dans l’app. Rien ne part sur Internet.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Lettres lues'))}<input name="pat" maxlength="80" placeholder="S?INT-G?RM??N"></label><button type="button" class="button small" data-p10fgo>🔍 ${esc(T('Chercher'))}</button></div>
                <div class="ep8-out" data-p10fout aria-live="polite"></div>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg); css();
        let L = [], pat = '';
        const run = async () => { pat = dg.querySelector('[name=pat]').value.trim(); const out = dg.querySelector('[data-p10fout]');
            if (K().known(pat) < 2) { out.innerHTML = empty(T('Écris au moins deux lettres lisibles.'), '🔤'); return; }
            let res; try { res = await api.get('p10_names', {pattern: pat}); } catch (e) { out.innerHTML = empty(e.message, '🔤'); return; }
            L = K().fuzzyRank(pat, res.pools || [], {limit: 30});
            out.innerHTML = (L.length ? `<ul class="ep9-list" data-p10flist>${L.map((c, i) => `<li class="${c.dist === 0 ? 'is-in' : ''}"><span><b>${esc(c.name)}</b> <span class="ui-badge">${esc(T(KINDS[c.kind] || c.kind))}</span> <small class="muted">${esc([c.extra, c.kind === 'nom' && c.n ? T('{n} personne(s)', {n: c.n}) : '', T('{s} % des lettres', {s: c.score})].filter(Boolean).join(' · '))}</small></span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p10fk="${i}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>`
                : empty(T('Rien de proche dans l’app.'), '🔤')) + (res.communes ? '' : `<p class="muted"><small>${esc(T('L’historique des communes n’est pas disponible : seulement les lieux, rues et noms de la base.'))}</small></p>`)
                + (res.hidden ? `<p class="muted"><small>🔒 ${esc(T('{n} adresse(s) de personnes vivantes ou confidentielles non utilisée(s).', {n: res.hidden}))}</small></p>` : ''); };
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p10fgo]')) return run();
            const b = e.target.closest('[data-p10fk]'); if (!b || ro(api)) return; const c = L[Number(b.dataset.p10fk)]; if (!c) return; b.disabled = true;
            await keep(api, {kind: c.kind === 'nom' ? 'texte' : 'lieu', text: T('Nom à moitié lisible « {p} » : peut-être {n}', {p: pat, n: c.name}), why: T('{k} connu de l’app ; {s} % des lettres lues collent', {k: T(KINDS[c.kind] || c.kind), s: c.score}), images: api.img ? {[api.img.id]: 'yes'} : undefined, data: {fuzzy: {pattern: pat, name: c.name, kind: c.kind, dist: c.dist}}}, dg);
        });
        dg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); run(); } });
    }

    /* ═════════ 6. 🏷 le nom du lieu a changé ═════════ */
    const MODS = {10: 'renommée', 20: 'créée', 21: 'rétablie', 30: SENS('supprimée', 'abolished'), 31: 'fusionnée', 32: 'fusionnée (commune nouvelle)', 33: 'associée à une autre', 34: 'fusionnée', 41: 'changement de code', 50: 'changement de code', 70: 'devenue commune déléguée'};
    function placeName(api) {
        const pl = placeOf(api);
        const dg = dlgOpen({eyebrow: T('🏷 NOM DU LIEU'), title: T('Le nom du lieu a changé ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Le nom d’une commune ou d’une rue lu sur la photo (panneau, plaque, gare, carte postale) : s’il a changé un jour, la photo est d’avant ou d’après. L’app compare avec l’historique des communes de l’INSEE, les anciens noms notés sur tes lieux, les lieux anciens (GOV) et les anciens noms des rues de Paris, s’ils sont installés.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Commune ou lieu lu'))}<input name="pn" maxlength="120" value="${esc(pl?.name || '')}" placeholder="Charleville"></label><label>${esc(T('Rue lue (Paris)'))}<input name="st" maxlength="160" placeholder="${esc(T('rue des Lilas'))}"></label><button type="button" class="button small" data-p10ngo>🔍 ${esc(T('Chercher'))}</button></div>
                <div class="ep8-out" data-p10nout aria-live="polite"></div>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg); css();
        let items = [];
        const li = (x, i) => `<li><span><b>${esc(x.title)}</b> <small class="muted">${esc(x.note || '')}</small> ${x.url ? src(x.url, x.src) : `<small class="muted">${esc(x.src)}</small>`}</span>${ro(api) || (x.from == null && x.to == null) ? '' : `<button type="button" class="button small secondary" data-p10nk="${i}">＋ ${esc(x.from != null && x.to == null ? T('Pas avant {y}', {y: x.from}) : x.to != null && x.from == null ? T('Pas après {y}', {y: x.to}) : T('Indice'))}</button>`}</li>`;
        const run = async () => {
            const name = dg.querySelector('[name=pn]').value.trim(), street = dg.querySelector('[name=st]').value.trim(), out = dg.querySelector('[data-p10nout]'); items = [];
            if (!name && !street) { out.innerHTML = empty(T('Écris le nom lu sur la photo.'), '🏷'); return; }
            let r = null; if (name) { try { r = await api.get('p10_placename', {name}); } catch (e) { out.innerHTML = empty(e.message, '🏷'); return; } }
            if (r) {
                const ins = r.insee || [], win = K().nameWindow(ins.map(x => ({from: x.from, to: x.to})));
                ins.forEach(x => items.push({title: T('« {n} » ({d}) : de {a} à {b}', {n: x.name, d: x.dep, a: x.from ?? T('avant 1943'), b: x.to ?? T('aujourd’hui')}),
                    note: [x.to != null && x.after.length ? T('puis {m} : {l}', {m: T(MODS[x.after[0].mod] || 'changement'), l: [...new Set(x.after.map(a => a.name))].join(', ')}) : '', x.now && x.now !== x.name ? T('aujourd’hui : {n}', {n: x.now}) : ''].filter(Boolean).join(' · '),
                    from: x.from, to: x.to, url: r.insee_url, src: 'INSEE', kind: 'insee', name: x.name}));
                if (ins.length > 1 && win && (win.from != null || win.to != null)) items.unshift({title: T('Toutes les communes de ce nom : {r}', {r: yearRange(win.from, win.to)}), from: win.from, to: win.to, url: r.insee_url, src: 'INSEE', kind: 'insee', name});
                (r.former || []).forEach(x => items.push({title: T('« {n} » : ancien nom de {p}', {n: x.name, p: x.place}), note: [x.year ? T('attesté en {y}', {y: x.year}) : '', x.origin].filter(Boolean).join(' · '), from: x.from, to: x.to, src: T('Anciens noms de tes lieux'), kind: 'former', name: x.name}));
                (r.places || []).filter(p => p.former.length).forEach(p => items.push({title: T('{p} s’appelait aussi : {l}', {p: p.name, l: p.former.map(o => o.name + (o.year ? ` (${o.year})` : '')).join(', ')}), note: T('le nom lu est celui d’aujourd’hui'), src: T('Anciens noms de tes lieux'), kind: 'place', name: p.name}));
                (r.gov?.items || []).forEach(x => items.push({title: T('« {n} » ({l}) : {r}', {n: x.name, l: x.lang, r: x.from == null && x.to == null ? (x.attested ? T('attesté en {y}', {y: x.attested}) : '?') : yearRange(x.from, x.to)}), note: x.today ? T('aujourd’hui : {n}', {n: x.today}) : '', from: x.from, to: x.to, url: x.url, src: 'GOV', kind: 'gov', name: x.name}));
            }
            if (street && ext.boussoleRues?.load && ext.boussoleRues.parisStreetAt) {
                try { const P = await ext.boussoleRues.load('paris'), s = ext.boussoleRues.parisStreetAt(P, street, 0);
                    if (s?.kind === 'old') items.push({title: T('« {n} » : ancien nom d’une rue de Paris', {n: s.old.n}), note: s.street ? T('aujourd’hui : {n}', {n: s.street.n}) : '', to: s.until || null, from: null, url: ext.boussoleRues.parisUrl?.(P, 'old', s.old.n) || '', src: T('Ville de Paris'), kind: 'rue', name: s.old.n});
                    else if (s?.street) { const y = Number(String(s.street.d || '').slice(0, 4)) || null; items.push({title: T('« {n} » : rue de Paris, ce nom depuis {y}', {n: s.street.n, y: y ?? '?'}), from: y, to: null, url: ext.boussoleRues.parisUrl?.(P, 'cur', s.street.n) || '', src: T('Ville de Paris'), kind: 'rue', name: s.street.n}); }
                } catch (_) { /* les rues de Paris ne sont pas là : rien */ }
            }
            out.innerHTML = items.length ? `<ul class="ep9-list" data-p10nlist>${items.map(li).join('')}</ul>` : empty(T('Aucun changement connu pour ce nom dans l’app.'), '🏷');
            if (r && !r.insee_installed) out.insertAdjacentHTML('beforeend', `<p class="muted"><small>${esc(T('L’historique des communes n’est pas disponible.'))}</small></p>`);
            if (r && !r.gov?.installed) out.insertAdjacentHTML('beforeend', `<p class="muted"><small>${esc(T('Lieux anciens (GOV) non installés : Réglages → 🏰 Lieux anciens (GOV).'))}</small></p>`);
        };
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p10ngo]')) return run();
            const b = e.target.closest('[data-p10nk]'); if (!b || ro(api)) return; const x = items[Number(b.dataset.p10nk)]; if (!x) return; b.disabled = true;
            await keep(api, {kind: 'date', text: T('Nom lu « {n} » : {r}', {n: x.name, r: x.from != null && x.to == null ? T('pas avant {y}', {y: x.from}) : x.to != null && x.from == null ? T('pas après {y}', {y: x.to}) : yearRange(x.from, x.to)}), date_from: x.from ?? null, date_to: x.to ?? null, url: x.url || '',
                why: `${x.title} (${x.src})`.slice(0, 2000), data: {placename: {name: x.name, source: x.kind}}}, dg);
        });
        dg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); run(); } });
    }

    /* ═════════ la grille, les questions, l'aiguillage ═════════ */
    // mêmes noms de groupe que heritage-enquete-photo-aides.js : la grille les range dans ces groupes
    const AIDES = [
        ['📷 Lire la photo elle-même', [['appareil', '📷', 'Quel appareil ?'], ['pose', '🪑', 'La pose et l’appui-tête']]],
        ['🗺 Retrouver le lieu', [['ouphoto', '📍', 'Où était le photographe ?'], ['nomlieu', '🏷', 'Le nom du lieu a changé']]],
        ['🏘 Le lieu en détail', [['arbre10', '🌳', 'L’arbre qui a grandi']]],
        ['🔍 Encore sur l’image', [['nomflou', '🔤', 'Lire un nom flou']]]];
    const OPEN = {appareil: camera, pose, ouphoto: sight, nomlieu: placeName, arbre10: tree, nomflou: fuzzy};
    const READONLY = Object.keys(OPEN);
    function stepButtons(k, mk) {
        const b = (key, label) => mk(`data-ep-aide="${key}"`, label), row = list => `<div class="ep-row ep-plusrow">${list.join('')}</div>`;
        return {support: row([b('appareil', T('📷 Quel appareil ?')), b('pose', T('🪑 La pose et l’appui-tête'))]),
            texte: row([b('nomflou', T('🔤 Lire un nom flou')), b('nomlieu', T('🏷 Le nom du lieu a changé'))]),
            lieu: row([b('ouphoto', T('📍 Où était le photographe ?')), b('nomlieu', T('🏷 Le nom du lieu a changé')), b('nomflou', T('🔤 Lire un nom flou')), b('arbre10', T('🌳 L’arbre qui a grandi'))]),
            date: row([b('pose', T('🪑 La pose et l’appui-tête')), b('appareil', T('📷 Quel appareil ?')), b('arbre10', T('🌳 L’arbre qui a grandi')), b('nomlieu', T('🏷 Le nom du lieu a changé'))])}[k] || '';
    }
    function install() {
        const P = ext.enquetePhotoPlus; if (!P) return false; if (P._plus10) return true; P._plus10 = true;
        P.AIDES.push(...AIDES); (P.READONLY = P.READONLY || []).push(...READONLY);
        const has0 = P.has, open0 = P.open, step0 = P.stepButtons;
        P.has = k => Object.prototype.hasOwnProperty.call(OPEN, k) || has0(k);
        P.open = (k, api) => (OPEN[k] ? OPEN[k](api) : open0(k, api));
        P.stepButtons = (k, mk) => (step0 ? step0(k, mk) : '') + stepButtons(k, mk);
        return true;
    }
    if (!install()) setTimeout(install, 0);
    ext.enquetePhotoPlus10 = {AIDES, OPEN, READONLY, install};
})();
