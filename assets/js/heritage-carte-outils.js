/* LCNDA — 🧰 Les outils des cartes (⚙️ Personnaliser → 🧭 Projection → « 🧰 Outils de la carte », pour toutes les cartes des diagrammes) :
 *   · 🔴 Voir les déformations : les cercles de Tissot (des cercles de 500 km, tous pareils sur la Terre) — o.mapTissot ;
 *   · 🗺 La vraie taille : un pays posé ailleurs garde sa vraie surface (Groenland sur l'Afrique…) ; on le glisse sur la carte, ou les
 *     flèches du clavier sur lui ; o.trueSize = {id, name, lon, lat} (les contours : assets/data/geo/monde-110m.json, déjà dans l'app) ;
 *   · 🌗 Jour et nuit à une date : la nuit et les crépuscules calculés ici (position du Soleil), à une heure donnée ; sans heure, seulement
 *     la nuit polaire et le jour polaire de ce jour-là (on le dit sur la carte) — o.mapNight = {date: 'AAAA-MM-JJ', time: 'HH:MM'} ;
 *   · ↔ À la même latitude que mon village : le parallèle d'un lieu, et les grandes villes qu'il traverse (à moins d'un degré) —
 *     o.mapLat = {lat, lon, name} ; les villes : l'index des « 🚇 Métros, trams et gares du monde » (assets/data/geo/metros-monde.json,
 *     déjà dans l'app, d'après Wikidata, CC0) : rien ne part sur Internet.
 *   · 🧭 Lignes de portulan : par-dessus n'importe quelle carte, une rose des vents au milieu, seize autour, et leurs lignes de cap
 *     (32 directions), comme les cartes marines anciennes — un décor, pas des routes exactes ; o.mapPortulan = {c: '#rrggbb'} (UI.colorField) ;
 * Le dessin passe par la projection de la carte (pr.lineD, pr.cut, pr.p) : il suit toutes les projections, le sud en haut, les coupures.
 * Le reste de l'app : heritage-diagram-cartes.js (drawBase → overlay, needBases → needs, le glisser de la vraie taille),
 * heritage-diagram-projections.js (le panneau). Essai : tests/test-projections-fleuves.js.
 * API : window.LCNDA_EXT.carteOutils = {KEYS, overlay, needs, html, bind, sun, nightPolygon, smallCircle, moveRing, citiesOnLat, CITIES_ID}
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP;
    const GC = () => ext.diagramCartes;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const RAD = Math.PI / 180, R_KM = 6371.0088, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = v => Math.round(v * 10) / 10;
    const num = v => { if (v === '' || v == null) return NaN; const x = Number(String(v).replace(',', '.').trim()); return Number.isFinite(x) ? x : NaN; };
    const KEYS = ['mapTissot', 'trueSize', 'mapNight', 'mapLat', 'mapPortulan'];
    const PORT_C = '#8b2e16', HEX = /^#[0-9a-f]{6}$/i;
    const portOf = o => (o?.mapPortulan ? {c: HEX.test(String(o.mapPortulan?.c || '')) ? o.mapPortulan.c : PORT_C} : null);
    const CITIES_ID = '@villes';

    /* ═════════ calculs (purs) ═════════ */
    /** le point à la distance d (radians) et au cap az (radians) d'un point [lon, lat] en degrés */
    function dest([lo, la], d, az) {
        const p1 = la * RAD, l1 = lo * RAD, sp = Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(az), p2 = Math.asin(clamp(sp, -1, 1));
        const l2 = l1 + Math.atan2(Math.sin(az) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * sp);
        return [((l2 / RAD + 540) % 360) - 180, p2 / RAD];
    }
    /** un petit cercle (rayon en km, ou en degrés si deg) : [[lon, lat]…] refermé */
    function smallCircle(c, radius, deg = false, n = 72) { const d = deg ? radius * RAD : radius / R_KM; return Array.from({length: n + 1}, (_, i) => dest(c, d, i / n * 2 * Math.PI)); }
    /** ☀️ le Soleil à un instant (ms UTC) : déclinaison et point sous le Soleil (degrés) — formules de la NOAA (à quelques minutes près) */
    function sun(ms) {
        const d = new Date(ms), y0 = Date.UTC(d.getUTCFullYear(), 0, 1), doy = (ms - y0) / 864e5, hrs = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
        const g = 2 * Math.PI / 365 * (doy - 1 + (hrs - 12) / 24);
        const eot = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)); // minutes
        const decl = (.006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g)) / RAD;
        const lon = -15 * (hrs - 12 + eot / 60);
        return {decl, lon: ((lon + 540) % 360) - 180, lat: decl};
    }
    /** 🌗 la nuit à un instant : un contour [lon, lat…] (aplati) qui suit la ligne jour/nuit d'un bord à l'autre et ferme par le pôle de la nuit */
    function nightPolygon(s) {
        const dec = Math.abs(s.decl) < .01 ? (s.decl < 0 ? -.01 : .01) : s.decl, td = Math.tan(dec * RAD), pole = dec > 0 ? -90 : 90, out = [];
        for (let lo = -180; lo <= 180; lo += 1) out.push(lo, Math.atan(-Math.cos((lo - s.lon) * RAD) / td) / RAD);
        out.push(180, pole, -180, pole); return out;
    }
    /** sans l'heure : la nuit polaire (24 h de nuit) de ce jour, un bandeau [lon, lat…] ; null quand il n'y en a pas (équinoxe) */
    function polarNight(decl) { if (Math.abs(decl) < .3) return null; const edge = (90 - Math.abs(decl)) * (decl > 0 ? -1 : 1), pole = decl > 0 ? -90 : 90, out = [];
        for (let lo = -180; lo <= 180; lo += 2) out.push(lo, edge); out.push(180, pole, -180, pole); return out; }
    /** une date « AAAA-MM-JJ » et une heure « HH:MM » (heure de Paris : UTC+1, UTC+2 l'été depuis 1976) → ms UTC ; sans heure : midi */
    function instant(date, time) {
        const m = String(date || '').match(/^(-?\d{1,4})-(\d{2})-(\d{2})$/); if (!m) return null;
        const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]); if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
        const t = String(time || '').match(/^(\d{1,2})[:h](\d{2})?$/), hh = t ? clamp(Number(t[1]), 0, 23) : 12, mm = t && t[2] ? clamp(Number(t[2]), 0, 59) : 0;
        const dt = new Date(0); dt.setUTCFullYear(y, mo - 1, d); dt.setUTCHours(hh, mm, 0, 0);
        const summer = y >= 1976 && mo >= 4 && mo <= 9 ? 1 : 0; return {ms: dt.getTime() - (1 + summer) * 36e5, hasTime: !!t};
    }
    /** 🗺 un contour [lon, lat…] déplacé sur la sphère pour que son centre aille en [lon, lat] : la forme et la vraie surface sont gardées */
    function moveRing(ring, from, to) {
        const v = ([lo, la]) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];
        const a = v(from), b = v(to), ax = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = Math.hypot(...ax), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        if (s < 1e-12) return ring.slice();
        const k = ax.map(x => x / s), ang = Math.atan2(s, c), cs = Math.cos(ang), sn = Math.sin(ang), out = new Array(ring.length);
        for (let i = 0; i + 1 < ring.length; i += 2) {
            const p = v([ring[i], ring[i + 1]]), kp = k[0] * p[0] + k[1] * p[1] + k[2] * p[2], cr = [k[1] * p[2] - k[2] * p[1], k[2] * p[0] - k[0] * p[2], k[0] * p[1] - k[1] * p[0]];
            const q = [0, 1, 2].map(j => p[j] * cs + cr[j] * sn + k[j] * kp * (1 - cs)); // Rodrigues
            out[i] = Math.atan2(q[1], q[0]) / RAD; out[i + 1] = Math.asin(clamp(q[2], -1, 1)) / RAD;
        }
        return out;
    }
    /** le centre d'un pays (moyenne des sommets de son plus grand anneau, en 3D) */
    function centreOf(rings) {
        const big = rings.slice().sort((a, b) => b.length - a.length)[0] || []; let x = 0, y = 0, z = 0;
        for (let i = 0; i + 1 < big.length; i += 2) { const lo = big[i] * RAD, la = big[i + 1] * RAD; x += Math.cos(la) * Math.cos(lo); y += Math.cos(la) * Math.sin(lo); z += Math.sin(la); }
        return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
    }
    /** ↔ les grandes villes à la même latitude (à moins de tol degrés), de l'ouest vers l'est */
    function citiesOnLat(list, lat, tol = 1) { return (Array.isArray(list) ? list : []).filter(c => Number.isFinite(c.lat) && Number.isFinite(c.lon) && Math.abs(c.lat - lat) <= tol).sort((a, b) => a.lon - b.lon); }

    /* ═════════ les fonds nécessaires (needBases) ═════════ */
    const ts = o => (o?.trueSize && typeof o.trueSize === 'object' && o.trueSize.id ? o.trueSize : null);
    const nightOf = o => (o?.mapNight && typeof o.mapNight === 'object' && instant(o.mapNight.date, o.mapNight.time) ? o.mapNight : null);
    const latOf = o => (o?.mapLat && typeof o.mapLat === 'object' && Number.isFinite(num(o.mapLat.lat)) && Math.abs(num(o.mapLat.lat)) <= 85 ? o.mapLat : null);
    const needs = o => [...(ts(o) ? ['monde-110m'] : []), ...(latOf(o) ? [CITIES_ID] : [])];
    /** les villes (assets/data/geo/metros-monde.json : nom, pays, lat, lon ; ns, w : 🏙 Villes affichées, noms dans les autres langues, les plus grandes d'abord) */
    const loadCities = () => fetch('assets/data/geo/metros-monde.json', {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error(i18n('La liste des villes est introuvable.')); return r.json(); })
        .then(j => (Array.isArray(j?.villes) ? j.villes : []).map(c => ({n: String(c.n || '').slice(0, 60), c: String(c.c || '').slice(0, 3), lat: Number(c.lat), lon: Number(c.lon), ns: c.ns && typeof c.ns === 'object' ? c.ns : undefined, w: Number(c.stations) || 0})).filter(c => c.n && Number.isFinite(c.lat) && Number.isFinite(c.lon)));

    /* ═════════ le dessin, par-dessus la carte ═════════ */
    const flat = pts => { const a = []; pts.forEach(q => a.push(q[0], q[1])); return a; };
    /** un contour rempli : coupé par la projection (pr.cut), sinon tracé point par point */
    function fillD(pr, ring) {
        if (pr.cut) { const pcs = pr.cut(Float64Array.from(ring)); if (pcs !== null) return pcs.map(a => { let s = ''; for (let i = 0; i + 1 < a.length; i += 2) s += (i ? 'L' : 'M') + r1(a[i]) + ' ' + r1(a[i + 1]); return s + 'Z'; }).join(''); }
        const pts = []; for (let i = 0; i + 1 < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]); const d = pr.lineD(pts); return d ? d + 'Z' : '';
    }
    /** une projection sans tracé tout fait (la Carte libre) : les lignes point par point, coupées quand un point manque ou saute d'un bord à l'autre */
    const lineFallback = (pr, w) => pts => { let d = '', on = false, last = null;
        for (const [lo, la] of pts) { const q = pr.p(lo, la); if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) { on = false; continue; } if (on && last && Math.abs(q[0] - last[0]) > w / 3) on = false; d += (on ? 'L' : 'M') + r1(q[0]) + ' ' + r1(q[1]); on = true; last = q; }
        return d; };
    /** 🧭 les lignes de portulan (dessin à plat, en pixels) : 17 roses (une au milieu, seize sur un cercle), 32 lignes de cap chacune jusqu'au bord ;
     *  les 8 vents principaux en trait plein, les demi-vents plus fins, les quarts en pointillés — comme sur les cartes marines anciennes */
    function portulan(P, w, h, south) {
        const c = P.c, cx = w / 2, cy = h / 2, m = Math.min(w, h), R = m * .36, rose = m * .085, ray = (x, y, a) => { const dx = Math.sin(a), dy = -Math.cos(a); let t = Infinity;
            if (dx > 1e-9) t = Math.min(t, (w - x) / dx); if (dx < -1e-9) t = Math.min(t, -x / dx); if (dy > 1e-9) t = Math.min(t, (h - y) / dy); if (dy < -1e-9) t = Math.min(t, -y / dy);
            return Number.isFinite(t) ? [x + dx * t, y + dy * t] : [x, y]; };
        const hubs = [[cx, cy], ...Array.from({length: 16}, (_, i) => [cx + R * Math.sin(i * Math.PI / 8), cy - R * Math.cos(i * Math.PI / 8)])];
        const lines = [[], [], []];
        hubs.forEach(([x, y]) => { for (let k = 0; k < 32; k++) { const e = ray(x, y, k * Math.PI / 16); lines[k % 4 === 0 ? 0 : k % 2 === 0 ? 1 : 2].push(`M${r1(x)} ${r1(y)}L${r1(e[0])} ${r1(e[1])}`); } });
        const rot = south ? 180 : 0, star = []; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, rr = k % 4 === 0 ? rose : k % 2 === 0 ? rose * .7 : rose * .45, b = a + Math.PI / 16;
            star.push(`${r1(cx + rr * Math.sin(a))},${r1(cy - rr * Math.cos(a))}`, `${r1(cx + rose * .13 * Math.sin(b))},${r1(cy - rose * .13 * Math.cos(b))}`); }
        const fsz = r1(Math.max(10, rose * .32));
        return `<g data-map-portulan="1" pointer-events="none"><path d="${lines[0].join('')}" stroke="${c}" stroke-width=".9" stroke-opacity=".75" fill="none"/><path d="${lines[1].join('')}" stroke="${c}" stroke-width=".6" stroke-opacity=".55" fill="none"/><path d="${lines[2].join('')}" stroke="${c}" stroke-width=".5" stroke-opacity=".45" stroke-dasharray="3 3" fill="none"/>
            ${hubs.slice(1).map(([x, y]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(rose * .12)}" fill="${c}" fill-opacity=".8"/>`).join('')}
            <g transform="rotate(${rot} ${r1(cx)} ${r1(cy)})" data-map-rose="1"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rose * 1.05)}" fill="#fffdf6" fill-opacity=".85" stroke="${c}" stroke-width="1.2"/><polygon points="${star.join(' ')}" fill="${c}" fill-opacity=".85" stroke="${c}" stroke-width=".6"/>
            <text x="${r1(cx)}" y="${r1(cy - rose * 1.12)}" font-size="${fsz}" font-weight="700" text-anchor="middle" fill="${c}" stroke="#fffdf6" stroke-width="2.5" paint-order="stroke" transform="rotate(${-rot} ${r1(cx)} ${r1(cy - rose * 1.12 - fsz * .35)})">N</text></g></g>`;
    }
    function overlay(o, pr, w, h, uid) {
        if (!o || !pr || typeof pr.p !== 'function') return ''; let svg = '';
        const PT = portOf(o); if (PT) svg += portulan(PT, w, h, !!pr.south); // 🧭 sous les autres outils
        if (typeof pr.lineD !== 'function' || !Array.isArray(pr.view)) pr = {...pr, lineD: typeof pr.lineD === 'function' ? pr.lineD : lineFallback(pr, w), view: Array.isArray(pr.view) ? pr.view : [-180, -85, 180, 85]};
        const fs = clamp(Math.min(w, h) * .024, 11, 15), note = [];
        // 🔴 les cercles de Tissot : 500 km sur le monde, plus petits sur un pays
        if (o.mapTissot) {
            const v = pr.view, span = Math.max(v[2] - v[0], (v[3] - v[1]) * 1.5), step = span > 200 ? 30 : span > 60 ? 10 : span > 20 ? 4 : 1, km = step * 111.32 * .28;
            let d = ''; for (let la = Math.ceil(Math.max(-80, v[1]) / step) * step; la <= Math.min(80, v[3]); la += step) for (let lo = Math.ceil(v[0] / step) * step; lo <= v[2]; lo += step) d += fillD(pr, flat(smallCircle([lo, la], km, false, 48)));
            if (d) svg += `<path d="${d}" fill="#e53935" fill-opacity=".38" stroke="#b71c1c" stroke-width=".8" data-map-tissot="1"><title>${esc(i18n('Cercles de Tissot : chacun fait {km} km de large sur la Terre', {km: String(Math.round(km * 2))}))}</title></path>`;
        }
        // 🌗 la nuit à une date (et ses crépuscules) ; sans heure : la nuit polaire seulement
        const N = nightOf(o);
        if (N) {
            const at = instant(N.date, N.time), s = sun(at.ms);
            if (at.hasTime) {
                const dn = fillD(pr, nightPolygon(s)); if (dn) svg += `<path d="${dn}" fill="#0b1a3a" fill-opacity=".38" stroke="none" data-map-night="1"/>`;
                const anti = [((s.lon + 360) % 360) - 180, -s.lat];
                [[90, .9], [96, .6], [102, .45], [108, .3]].forEach(([r, op]) => { const d = pr.lineD(smallCircle(anti, 180 - r, true, 180)); if (d) svg += `<path d="${d}" fill="none" stroke="#0b1a3a" stroke-opacity="${op}" stroke-width="${r === 90 ? 1.4 : .8}"${r === 90 ? '' : ' stroke-dasharray="4 3"'} data-map-twilight="${r}"/>`; });
                const sp = pr.p(s.lon, s.lat); if (sp.every(Number.isFinite) && sp[0] >= 0 && sp[0] <= w && sp[1] >= 0 && sp[1] <= h) svg += `<g data-map-sun="1"><circle cx="${r1(sp[0])}" cy="${r1(sp[1])}" r="${r1(fs * .6)}" fill="#ffd54f" stroke="#e65100" stroke-width="1.2"/></g>`;
                note.push(i18n('🌗 Jour et nuit le {date} à {time} (heure de Paris) ; traits : les crépuscules', {date: N.date, time: N.time}));
            } else {
                const pn = polarNight(s.decl), d = pn ? fillD(pr, pn) : '', pd = polarNight(-s.decl), dd = pd ? fillD(pr, pd) : '';
                if (d) svg += `<path d="${d}" fill="#0b1a3a" fill-opacity=".38" data-map-night="polaire"><title>${esc(i18n('Nuit polaire : 24 h de nuit ce jour-là'))}</title></path>`;
                if (dd) svg += `<path d="${dd}" fill="#ffd54f" fill-opacity=".35" stroke="#e6a100" stroke-width=".8" data-map-day="polaire"><title>${esc(i18n('Jour polaire : 24 h de jour ce jour-là'))}</title></path>`;
                note.push(i18n('🌗 Le {date}, sans heure : seulement la nuit polaire (24 h de nuit) et le jour polaire (24 h de jour) ; donne une heure pour voir la nuit', {date: N.date}));
            }
        }
        // ↔ à la même latitude que mon village
        const L = latOf(o);
        if (L) {
            const lat = num(L.lat), pts = []; for (let lo = -180; lo <= 180; lo += 1) pts.push([lo, lat]); const d = pr.lineD(pts);
            if (d) svg += `<path d="${d}" fill="none" stroke="#e65100" stroke-width="1.6" stroke-dasharray="6 4" data-map-samelat="1"/>`;
            const list = GC()?.loaded?.(CITIES_ID), hits = citiesOnLat(list, lat).filter(c => Math.abs(c.lon - num(L.lon)) > .3).slice(0, 40);
            const me = pr.p(num(L.lon), lat), fsc = fs * .85, boxes = me.every(Number.isFinite) ? [[me[0] - 6, me[1] - fs, me[0] + 8 + String(L.name || '').length * fs * .6, me[1] + fs * 1.3]] : [];
            hits.forEach(c => { const q = pr.p(c.lon, c.lat); if (!q.every(Number.isFinite) || q[0] < 0 || q[0] > w || q[1] < 0 || q[1] > h || boxes.length > 15) return;
                const bx = [q[0] - 3, q[1] - 4 - fsc, q[0] + 6 + c.n.length * fsc * .56, q[1] + 3]; if (boxes.some(b => bx[0] < b[2] && bx[2] > b[0] && bx[1] < b[3] && bx[3] > b[1])) { svg += `<circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="2.2" fill="#e65100" data-map-city="${esc(c.n)}" data-map-city-dot="1"><title>${esc(c.n)}</title></circle>`; return; } boxes.push(bx);
                svg += `<g data-map-city="${esc(c.n)}"><circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="3" fill="#e65100" stroke="#fff" stroke-width="1"/><text x="${r1(q[0] + 5)}" y="${r1(q[1] - 4)}" font-size="${r1(fs * .85)}" fill="#111" stroke="#fff" stroke-width="2.5" paint-order="stroke">${esc(c.n)}</text></g>`; });
            if (me.every(Number.isFinite)) svg += `<g data-map-samelat-me="1"><circle cx="${r1(me[0])}" cy="${r1(me[1])}" r="4.5" fill="#fff" stroke="#e65100" stroke-width="2"/><text x="${r1(me[0] + 6)}" y="${r1(me[1] + fs)}" font-size="${r1(fs)}" font-weight="700" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(L.name || '')}</text></g>`;
            note.push(list ? i18n('↔ À la même latitude que {place} ({lat}°) : {n}', {place: L.name || '', lat: String(Math.round(lat * 10) / 10).replace('.', ','), n: hits.length ? hits.slice(0, 8).map(c => c.n).join(', ') + (hits.length > 8 ? '…' : '') : i18n('aucune grande ville de la liste')}) : i18n('↔ Je lis la liste des villes…'));
        }
        // 🗺 la vraie taille : le pays choisi, déplacé sur la sphère (sa vraie surface), qu'on peut glisser
        const T = ts(o);
        if (T) {
            const zone = GC()?.loaded?.('monde-110m')?.zones?.find(z => z.id === T.id);
            if (zone) {
                const rings = zone.polys.flatMap(p => p.slice(0, 1)), c0 = centreOf(rings), to = [Number.isFinite(num(T.lon)) ? num(T.lon) : c0[0], Number.isFinite(num(T.lat)) ? clamp(num(T.lat), -80, 80) : c0[1]];
                const d = rings.map(r => fillD(pr, moveRing(Array.from(r), c0, to))).join(''), cq = pr.p(to[0], to[1]);
                if (d) svg += `<g data-ts-shape="1" data-ts-lon="${r1(to[0])}" data-ts-lat="${r1(to[1])}" tabindex="0" role="button" aria-label="${esc(i18n('{name} à sa vraie taille : glisse-le, ou les flèches du clavier', {name: zone.name}))}" cursor="move"><path d="${d}" fill="#7e57c2" fill-opacity=".55" stroke="#311b92" stroke-width="1.4"/>${cq.every(Number.isFinite) ? `<text x="${r1(cq[0])}" y="${r1(cq[1])}" font-size="${r1(fs)}" font-weight="700" text-anchor="middle" fill="#fff" stroke="#311b92" stroke-width="2.5" paint-order="stroke">${esc(zone.name)}</text>` : ''}</g>`;
                note.push(i18n('🗺 {name} à sa vraie taille (glisse-le sur la carte)', {name: zone.name}));
            }
        }
        if (note.length) svg += `<g class="map-tools-note" data-map-tools-note="1">${note.map((t, i) => `<text x="8" y="${r1(h - 8 - (note.length - 1 - i) * (fs + 3))}" font-size="${r1(fs * .9)}" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(t)}</text>`).join('')}</g>`;
        return svg ? `<g data-map-tools="1">${svg}</g>` : '';
    }

    /* ═════════ le panneau (dans 🧭 Projection) ═════════ */
    const pc = (a, b) => `<p class="ui-hint h-prj-pc"><b class="h-prj-ok">✓</b> ${esc(i18n(a))} · <b class="h-prj-ko">✗</b> ${esc(i18n(b))}</p>`;
    function html(o, ro) {
        const N = o.mapNight && typeof o.mapNight === 'object' ? o.mapNight : {}, L = latOf(o), T = ts(o);
        const world = GC()?.loaded?.('monde-110m'), countries = world ? world.zones.filter(z => !z.outre).map(z => [z.id, z.name]).sort((a, b) => a[1].localeCompare(b[1], 'fr')) : [];
        return `<details class="h-prj-adv h-prj-tools"${KEYS.some(k => o[k]) ? ' open' : ''}><summary>🧰 ${esc(i18n('Outils de la carte'))}</summary>
            <label class="checkbox-line"><input type="checkbox" data-mt-tissot${o.mapTissot ? ' checked' : ''}${ro}> 🔴 ${esc(i18n('Voir les déformations (cercles de Tissot)'))}</label>
            ${pc('on comprend pourquoi le Groenland paraît énorme', 'charge un peu la carte')}
            <fieldset class="h-prj-extra"><legend>🗺 ${esc(i18n('La vraie taille'))}</legend>
                <label class="h-dgp-row"><span>${esc(i18n('Pays'))}</span><select data-mt-ts${ro}><option value="">${esc(i18n('— (aucun)'))}</option>${countries.length ? countries.map(([id, n]) => `<option value="${esc(id)}"${T && T.id === id ? ' selected' : ''}>${esc(n)}</option>`).join('') : `<option value="GL"${T?.id === 'GL' ? ' selected' : ''}>${esc(i18n('Groenland'))}</option><option value="__more">${esc(i18n('Tous les pays…'))}</option>`}</select></label>
                ${T ? `<div class="h-dgp-row h-prj-place"><input type="text" data-mt-tsplace maxlength="80" placeholder="${esc(i18n('Le poser sur : Tulle, ou 0, 20'))}" aria-label="${esc(i18n('Lieu où poser le pays'))}"${ro}><button type="button" class="button small secondary" data-mt-tsgo${ro}>${esc(i18n('Poser ici'))}</button></div>
                <p class="ui-hint">${esc(i18n('Glisse-le sur la carte, ou les flèches du clavier sur lui (5° à chaque fois).'))}</p>` : ''}
                ${pc('très surprenant et parlant', 'un jeu plus qu’un outil')}</fieldset>
            <fieldset class="h-prj-extra"><legend>🌗 ${esc(i18n('Jour et nuit à une date'))}</legend>
                <div class="h-dgp-row h-prj-xy"><label><span>${esc(i18n('Date'))}</span><input type="date" data-mt-ndate value="${esc(N.date || '')}"${ro}></label><label><span>${esc(i18n('Heure (de Paris)'))}</span><input data-ui-time data-mt-ntime value="${esc(N.time || '')}"${ro}></label></div>
                <p><button type="button" class="button small secondary" data-mt-nfam${ro}>👪 ${esc(i18n('La première naissance de la famille'))}</button>${N.date && !ro ? ` <button type="button" class="link-button" data-mt-noff>${esc(i18n('Enlever'))}</button>` : ''}</p>
                ${N.date && !N.time ? `<p class="ui-hint">${esc(i18n('Sans heure, la carte montre seulement la nuit polaire et le jour polaire de ce jour-là.'))}</p>` : ''}
                ${pc('original, lié aux dates de la base', 'il faut l’heure exacte')}</fieldset>
            <fieldset class="h-prj-extra"><legend>↔ ${esc(i18n('À la même latitude que mon village'))}</legend>
                <div class="h-dgp-row h-prj-place"><input type="text" data-mt-lat maxlength="80" value="${esc(L?.name || '')}" placeholder="${esc(i18n('Un lieu : Tulle, ou Tulle 45.27, 1.77'))}" aria-label="${esc(i18n('Le lieu dont on suit la latitude'))}"${ro}><button type="button" class="button small secondary" data-mt-latgo${ro}>${esc(i18n('Suivre sa latitude'))}</button></div>
                <p><button type="button" class="button small secondary" data-mt-latfam${ro}>👪 ${esc(i18n('Le lieu de la première naissance'))}</button>${L && !ro ? ` <button type="button" class="link-button" data-mt-latoff>${esc(i18n('Enlever'))}</button>` : ''}</p>
                ${pc('amusant et instructif', 'petite chose')}</fieldset>
            <fieldset class="h-prj-extra"><legend>🧭 ${esc(i18n('Lignes de portulan'))}</legend>
                <label class="checkbox-line"><input type="checkbox" data-mt-port${portOf(o) ? ' checked' : ''}${ro}> ${esc(i18n('Roses des vents et lignes de cap, comme les cartes marines anciennes'))}</label>
                ${portOf(o) ? `<div class="h-dgp-row"><span>${esc(i18n('Couleur des lignes'))}</span><span data-mt-portcf data-v="${esc(portOf(o).c)}" aria-label="${esc(i18n('Couleur des lignes de portulan'))}"></span></div>` : ''}
                ${pc('très décoratif, pour les ancêtres marins', 'pour le décor, pas pour la précision')}</fieldset>
            <p class="ui-hint" data-mt-msg role="status"></p></details>`;
    }
    /** 👪 la première naissance datée de la famille (jamais un vivant ni une fiche confidentielle : filtré par le serveur) */
    async function firstBirth() {
        const r = await A().api('cartes_plus7', {what: 'events', ev: 'births'}); if (r?.error) throw new Error(r.error);
        let best = null, day = null; // la première naissance (pour la latitude) ; la première au jour près (pour le jour et la nuit)
        (r.rows || []).forEach(([, plc, d]) => { const s = String(d || ''), m = s.match(/(\d{4})-(\d{2})-(\d{2})/), y = parseInt(s.match(/\d{4}/)?.[0] || '', 10), p = r.places?.[plc];
            if (!p || !Number.isFinite(Number(p[2])) || !Number.isFinite(Number(p[3])) || !Number.isFinite(y)) return;
            const it = {date: m && m[2] !== '00' && m[3] !== '00' ? `${m[1]}-${m[2]}-${m[3]}` : '', year: y, name: String(p[0] || '').slice(0, 80), lat: Number(p[2]), lon: Number(p[3])};
            if (!best || y < best.year) best = it; if (it.date && (!day || it.date < day.date)) day = it; });
        return best ? {...best, day} : null;
    }
    function bind(el, api, sig, edit, findPlace) {
        // 🎨 la couleur des lignes de portulan : seulement le champ commun de l'app (UI.colorField), posé à chaque dessin du panneau
        const mountPort = () => el.querySelectorAll?.('[data-mt-portcf]').forEach(ph => { const U = root.LCNDA_UI; if (!U?.colorField) { ph.remove(); return; }
            const f = U.colorField({value: ph.dataset.v || PORT_C, compact: true}); f.input.dataset.mtPortc = '1'; f.setAttribute?.('aria-label', ph.getAttribute('aria-label') || '');
            if (kiosk()) f.querySelectorAll?.('button, input').forEach(b => { b.disabled = true; }); ph.replaceWith(f); });
        let mo = null; try { mo = new MutationObserver(mountPort); mo.observe(el, {childList: true, subtree: true}); sig?.signal?.addEventListener?.('abort', () => mo.disconnect()); } catch (_) {}
        mountPort();
        const msg = m => { const x = el.querySelector('[data-mt-msg]'); if (x) x.textContent = m; };
        const night = patch => edit(o => { const N = {...(o.mapNight && typeof o.mapNight === 'object' ? o.mapNight : {}), ...patch}; o.mapNight = N.date ? N : ''; }, i18n('Jour et nuit changés'));
        el.addEventListener('change', async e => {
            const t = e.target; if (!t.closest?.('.h-prj-tools')) return;
            if (t.matches('[data-mt-port]')) return edit(o => { o.mapPortulan = t.checked ? {c: PORT_C} : ''; }, i18n(t.checked ? 'Lignes de portulan montrées' : 'Lignes de portulan cachées'));
            if (t.matches('[data-mt-portc]')) { if (!HEX.test(t.value)) return; return edit(o => { o.mapPortulan = {c: t.value.toLowerCase()}; }, i18n('Couleur des lignes de portulan changée')); }
            if (t.matches('[data-mt-tissot]')) return edit(o => { o.mapTissot = t.checked ? 1 : ''; }, i18n(t.checked ? 'Cercles de Tissot montrés' : 'Cercles de Tissot cachés'));
            if (t.matches('[data-mt-ts]')) {
                if (t.value === '__more') { msg(i18n('Je lis la liste des pays…')); try { await GC().load('monde-110m'); } catch (err) { msg('⚠ ' + (err?.message || err)); return; } api.changed(); return; }
                if (t.value) { try { await GC().load('monde-110m'); } catch (_) {} }
                return edit(o => { o.trueSize = t.value ? {id: t.value, name: t.selectedOptions?.[0]?.textContent || t.value, lon: '', lat: ''} : ''; }, i18n(t.value ? 'Pays posé à sa vraie taille' : 'Vraie taille enlevée'));
            }
            if (t.matches('[data-mt-ndate]')) return night({date: t.value});
            if (t.matches('[data-mt-ntime]')) return night({time: t.value});
        }, sig);
        const tsGo = async () => {
            const inp = el.querySelector('[data-mt-tsplace]'); if (!inp || kiosk()) return; const text = String(inp.value || '').trim().slice(0, 80); if (!text) return;
            const m = text.match(/^(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)$/); let hit = m ? [num(m[2]), num(m[1]), text] : null;
            if (!hit) { msg(i18n('Je cherche ce lieu…')); try { hit = await findPlace(api.spec(), text); } catch (_) { hit = null; } }
            if (!hit) { msg(i18n('Lieu introuvable : écris par exemple « Tulle » ou « Tulle 45.27, 1.77 ».')); return; }
            edit(o => { if (o.trueSize && typeof o.trueSize === 'object') o.trueSize = {...o.trueSize, lon: Math.round(hit[0] * 100) / 100, lat: Math.round(clamp(hit[1], -80, 80) * 100) / 100}; }, i18n('Pays posé sur {place}', {place: String(hit[2] || text)}));
        };
        const latGo = async () => {
            const inp = el.querySelector('[data-mt-lat]'); if (!inp || kiosk()) return; const text = String(inp.value || '').trim().slice(0, 80); if (!text) return;
            msg(i18n('Je cherche ce lieu…')); let hit = null; try { hit = await findPlace(api.spec(), text); } catch (_) { hit = null; }
            if (!hit) { msg(i18n('Lieu introuvable : écris par exemple « Tulle » ou « Tulle 45.27, 1.77 ».')); return; }
            const name = String(hit[2] || text).slice(0, 80); edit(o => { o.mapLat = {lat: Math.round(hit[1] * 1e4) / 1e4, lon: Math.round(hit[0] * 1e4) / 1e4, name}; }, i18n('Latitude de {place} suivie', {place: name}));
        };
        const fam = async which => {
            if (kiosk()) return; msg(i18n('Je cherche les lieux de la famille…'));
            let b = null; try { b = await firstBirth(); } catch (err) { msg('⚠ ' + (err?.message || err)); return; }
            if (!b) { msg(i18n('Pas assez de lieux placés dans la base pour choisir.')); return; }
            if (which === 'lat') return edit(o => { o.mapLat = {lat: b.lat, lon: b.lon, name: b.name}; }, i18n('Latitude de {place} suivie', {place: b.name}));
            const bd = b.day; if (!bd) { msg(i18n('Aucune naissance datée au jour près : choisis une date.')); return; }
            edit(o => { o.mapNight = {date: bd.date, time: ''}; }, i18n('Jour et nuit : naissance à {place}, {date}', {place: bd.name, date: bd.date}));
            msg(i18n('L’heure de la naissance n’est pas dans la carte : ajoute-la si tu la connais.'));
        };
        el.addEventListener('click', e => {
            if (!e.target.closest?.('.h-prj-tools')) return;
            if (e.target.closest('[data-mt-tsgo]')) return tsGo();
            if (e.target.closest('[data-mt-latgo]')) return latGo();
            if (e.target.closest('[data-mt-latfam]')) return fam('lat');
            if (e.target.closest('[data-mt-nfam]')) return fam('night');
            if (e.target.closest('[data-mt-noff]')) return edit(o => { o.mapNight = ''; }, i18n('Jour et nuit enlevés'));
            if (e.target.closest('[data-mt-latoff]')) return edit(o => { o.mapLat = ''; }, i18n('Latitude enlevée'));
        }, sig);
        el.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.matches?.('[data-mt-tsplace]')) { e.preventDefault(); tsGo(); } if (e.target.matches?.('[data-mt-lat]')) { e.preventDefault(); latGo(); } }, sig);
    }
    /** 🗺 la vraie taille déplacée (glisser sur la carte, flèches) : le nouveau centre */
    function moveTrueSize(api, lon, lat) {
        const o = api.spec?.()?.o || {}; if (!ts(o) || kiosk()) return; const before = o.trueSize;
        api.set({trueSize: {...o.trueSize, lon: Math.round((((lon + 540) % 360) - 180) * 100) / 100, lat: Math.round(clamp(lat, -80, 80) * 100) / 100}});
        if (!moveTrueSize.t) moveTrueSize.first = before; clearTimeout(moveTrueSize.t);
        moveTrueSize.t = setTimeout(() => { const b0 = moveTrueSize.first; moveTrueSize.t = 0; A()?.undoToast?.(i18n('Pays déplacé'), {undo: () => api.set({trueSize: b0})}); }, 400);
    }

    /* ═════════ 🖌 La Carte libre : « 🧰 Outils de la carte… » (spec.mapTools), dessinés par-dessus (crochet overlay) ═════════ */
    const CL = () => ext.carteLibre, CLO = () => ext.carteLibreOutils;
    const toolsOf = spec => (spec?.mapTools && typeof spec.mapTools === 'object' ? spec.mapTools : {});
    function openCL(tool) {
        if (tool?.ro || kiosk()) { A()?.toast?.(i18n('Mode consultation : rien ne peut être ajouté.')); return null; }
        const D = CLO()?.dlg?.(i18n('🧰 Outils de la carte'), `<div data-mt-cl>${html(toolsOf(tool.spec()), '')}</div>`, {}); if (!D) return null;
        const box = D.el.querySelector('[data-mt-cl]'), redraw = () => { box.innerHTML = html(toolsOf(tool.spec()), ''); const d = box.querySelector('details'); if (d) d.open = true; };
        const d0 = box.querySelector('details'); if (d0) d0.open = true;
        const api = {spec: () => ({o: toolsOf(tool.spec())}), changed: redraw, set: patch => { const s = tool.spec(); s.mapTools = {...toolsOf(s), ...patch}; tool.set(s); redraw(); }};
        const edit = (fn, msg) => {
            if (tool?.ro || kiosk()) return; const s = tool.spec(), before = JSON.parse(JSON.stringify(toolsOf(s))), m = {...toolsOf(s)}; fn(m); KEYS.forEach(k => { if (m[k] === '' || m[k] == null) delete m[k]; });
            s.mapTools = m; tool.set(s); redraw();
            if (msg) A()?.undoToast?.(msg, {undo: () => { const s2 = tool.spec(); s2.mapTools = before; tool.set(s2); if (box.isConnected) redraw(); }});
        };
        const findPlace = async (_s, text) => { const c = await CLO()?.resolvePlace?.(text, tool.spec()); return c && Number.isFinite(c.lon) && Number.isFinite(c.lat) ? [c.lon, c.lat, c.name || text] : null; };
        bind(D.el, api, {}, edit, findPlace);
        return D;
    }
    function installCL() {
        const C = CL(); if (!C?.addHook || installCL.done) return !!installCL.done; installCL.done = true;
        C.addHook('prepare', spec => { const ids = needs(toolsOf(spec)).filter(id => !GC()?.loaded?.(id)); return ids.length ? Promise.all(ids.map(id => GC().load(id).catch(() => null))) : null; });
        C.addHook('overlay', (spec, c) => { const m = toolsOf(spec); return KEYS.some(k => m[k]) ? overlay(m, c.pr, c.W, c.H, 'clt') : ''; });
        if (typeof document !== 'undefined' && C.registerTool) C.registerTool('carte-outils', {label: 'Outils de la carte…', icon: '🧰', hint: 'déformations, vraie taille, jour et nuit, même latitude, lignes de portulan', run: (spec, {tool} = {}) => { if (tool) openCL(tool); return null; }});
        return true;
    }
    if (!installCL() && typeof document !== 'undefined') { document.addEventListener('lcnda:carte-libre-ready', installCL, {once: true}); document.addEventListener('DOMContentLoaded', () => installCL()); }

    ext.carteOutils = {openCL, installCL, KEYS, CITIES_ID, overlay, needs, loadCities, html, bind, moveTrueSize, sun, instant, nightPolygon, polarNight, smallCircle, moveRing, centreOf, citiesOnLat};
})();
