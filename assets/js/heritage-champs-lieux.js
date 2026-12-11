/* LCNDA — 🧩 Sortes de champs « 📍 Lieux » (23 à 26) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_lieux.php).
 *   23 🏠 Adresse placée sur la carte : rue, commune (menu de choix des lieux, ext.placeField) ; le point vient de la commune, ou se pose
 *      à la main en cliquant la petite carte (« ↺ Revenir au point de la commune »)
 *   24 🎯 Coordonnées GPS : en cliquant une petite carte (ou écrites, « 45.2671, 1.7703 » se colle d'un coup) ; affichées en degrés
 *   25 📍 Lieu + date · 26 🧭 Trajet A → B : distance à vol d'oiseau et temps de trajet d'autrefois (LCNDA_CARTES_OUTILS, comme les
 *      « Déplacements » de la Carte : à pied, à cheval, en diligence, en bateau, en train, selon l'année)
 * Réutilise ce que l'app a déjà : la petite carte qui bouge (ext.miniMap + ext.miniMapOf, heritage-mini-carte.js : fond de carte choisi
 * dans Réglages, hors ligne compris), le menu des lieux (ext.placeField) et le géocodage sans réseau du serveur (heritage_geocode) ;
 * aucun nouveau service extérieur. Essais : tests/test-champs-plus-2.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, obj, nf, parseDate, dateText} = F;
    const ext = () => window.LCNDA_EXT || {};
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const crd = v => (v === null || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const okPt = (lat, lon) => crd(lat) !== null && crd(lon) !== null && Math.abs(crd(lat)) <= 90 && Math.abs(crd(lon)) <= 180;
    const r6 = n => Math.round(n * 1e6) / 1e6;
    const sub = t => `<span class="pk-lab h-fx-sublab">${esc(T(t))}</span>`;
    const FR = [46.6, 2.5]; // la carte vide part de la France entière

    /* ═════════ un lieu : le menu de choix des lieux de l'app (texte + coordonnées) ═════════ */
    const placeIn = (name, o, ph) => (ext().placeField ? ext().placeField(name, o.text || '', crd(o.lat) ?? '', crd(o.lon) ?? '', T(ph || 'Ville, village, paroisse…'))
        : `<input name="${esc(name)}" value="${esc(o.text || '')}" placeholder="${esc(T(ph || 'Ville, village, paroisse…'))}"><input type="hidden" name="${esc(name)}_lat" value="${esc(crd(o.lat) ?? '')}"><input type="hidden" name="${esc(name)}_lon" value="${esc(crd(o.lon) ?? '')}">`);
    const placeRead = (box, name) => { const t = val(box, name); if (!t) return null; const lat = crd(val(box, `${name}_lat`)?.value), lon = crd(val(box, `${name}_lon`)?.value); return {text: t.value.trim().slice(0, 200), lat: okPt(lat, lon) ? lat : null, lon: okPt(lat, lon) ? lon : null}; };

    /* ═════════ la petite carte : montrer un point, en poser un en cliquant ═════════ */
    function mapHtml(points, paths = [], {view = null, height = 420, pick = false} = {}) {
        if (!ext().miniMap) return '';
        const pts = points.filter(p => okPt(p.lat, p.lon)).map(p => ({...p, lat: Number(p.lat), lon: Number(p.lon)}));
        if (!pts.length && !pick) return '';
        // carte vide pour poser un point : un trajet nul (invisible) au milieu, pour que la carte se dessine
        const blank = !pts.length ? [{coords: [FR, FR], color: 'transparent'}] : [];
        return ext().miniMap(pts, [...paths, ...blank], {height, view: view || (pick ? {lat: pts[0]?.lat ?? FR[0], lon: pts[0]?.lon ?? FR[1], zoom: pts.length ? 13 : 5} : null)});
    }
    const pinHtml = (lat, lon, view) => mapHtml([{lat, lon, label: T('Le point choisi'), color: '#cc0014'}], [], {view, pick: true});
    /** un clic (sans glisser) sur la carte du champ → onPick(lat, lon) ; la carte se redessine avec le point, au même endroit */
    function bindPick(slot, onPick) {
        if (!slot) return;
        slot.addEventListener('click', e => {
            if (e.target.closest('.mm-ctl, .h-map-cluster, a, button')) return;
            const el = slot.querySelector('.h-map'), ctl = el && ext().miniMapOf?.(el), v = ctl?.view; if (!v || !ctl.w) return;
            const r = el.getBoundingClientRect(), k = (r.width / (el.offsetWidth || r.width)) || 1;
            const x = (e.clientX - r.left) / k - el.clientLeft, y = (e.clientY - r.top) / k - el.clientTop, S = 256 * 2 ** v.z;
            const nx = v.cx + (x - ctl.w / 2) / S, ny = v.cy + (y - ctl.h / 2) / S;
            const lon = r6((((nx % 1) + 1) % 1) * 360 - 180), lat = r6(Math.atan(Math.sinh(Math.PI * (1 - 2 * ny))) * 180 / Math.PI);
            if (!okPt(lat, lon)) return;
            const view = ctl.getView?.() || null;
            onPick(lat, lon); slot.innerHTML = pinHtml(lat, lon, view);
        });
    }
    const pickHelp = () => `<small class="muted h-fx-maphelp">${esc(T('Clique sur la carte pour poser le point (glisse pour te déplacer, molette ou + − pour zoomer).'))}</small>`;
    /** 45.26712 → « 45° 16′ 1,6″ N » */
    const dms = (n, pos, neg) => { const a = Math.abs(n), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 600) / 10; return `${d}° ${m}′ ${nf(s, 1)}″ ${T(n >= 0 ? pos : neg)}`; };
    const gpsText = (lat, lon) => (okPt(lat, lon) ? `${dms(Number(lat), 'N', 'S')}, ${dms(Number(lon), 'E', 'O')} (${Number(lat).toFixed(5)}, ${Number(lon).toFixed(5)})` : '');

    /* ═════════ 23 🏠 Adresse placée sur la carte ═════════ */
    const addrText = o => [o.street, o.place].filter(Boolean).join(', ');
    F.register({type: 'address', icon: '🏠', label: 'Adresse sur la carte', help: 'Rue et commune, placées sur la carte (ou le point posé à la main)', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), precise = !!Number(o.precise) && okPt(o.lat, o.lon);
            return `<div class="h-fx-addr"><label class="h-fx-sub">${esc(T('Numéro et rue, lieu-dit'))}<input name="${c.name}_street" value="${esc(o.street || '')}" placeholder="${esc(T('12 rue du Moulin'))}"${c.req}></label>
                ${sub('Commune')}${placeIn(`${c.name}_place`, {text: o.place, lat: precise ? null : o.lat, lon: precise ? null : o.lon})}
                <input type="hidden" name="${c.name}_plat" value="${precise ? esc(o.lat) : ''}"><input type="hidden" name="${c.name}_plon" value="${precise ? esc(o.lon) : ''}"><input type="hidden" name="${c.name}_precise" value="${precise ? 1 : ''}">
                ${pickHelp()}<div class="h-fx-map" data-fx-map>${pinHtml(okPt(o.lat, o.lon) ? o.lat : null, okPt(o.lat, o.lon) ? o.lon : null)}</div>
                <p class="h-fx-mapbar"><button type="button" class="button small secondary" data-fx-unpin ${precise ? '' : 'hidden'}>↺ ${esc(T('Revenir au point de la commune'))}</button></p></div>`;
        },
        bind: (box, f, c) => {
            const slot = box.querySelector('[data-fx-map]'), un = box.querySelector('[data-fx-unpin]'), set = (k, x) => { const el = val(box, `${c.name}_${k}`); if (el) el.value = x; };
            const redraw = () => { const p = placeRead(box, `${c.name}_place`); slot.innerHTML = pinHtml(p?.lat, p?.lon); };
            bindPick(slot, (lat, lon) => { set('plat', lat); set('plon', lon); set('precise', '1'); if (un) un.hidden = false; fire(val(box, `${c.name}_plat`)); });
            un?.addEventListener('click', () => { set('plat', ''); set('plon', ''); set('precise', ''); un.hidden = true; redraw(); fire(val(box, `${c.name}_plat`)); });
            // une autre commune choisie : la carte la suit (sauf un point posé à la main)
            box.addEventListener('input', e => { if (e.target.name === `${c.name}_place` && !val(box, `${c.name}_precise`)?.value) setTimeout(redraw, 0); });
        },
        readValue: (box, f, c) => {
            const st = val(box, `${c.name}_street`); if (!st) return undefined;
            const p = placeRead(box, `${c.name}_place`) || {text: '', lat: null, lon: null}, precise = !!val(box, `${c.name}_precise`)?.value;
            const lat = precise ? crd(val(box, `${c.name}_plat`)?.value) : p.lat, lon = precise ? crd(val(box, `${c.name}_plon`)?.value) : p.lon;
            return {street: st.value.trim().slice(0, 200), place: p.text, lat: okPt(lat, lon) ? lat : null, lon: okPt(lat, lon) ? lon : null, precise: precise && okPt(lat, lon) ? 1 : 0};
        },
        isEmpty: (f, v) => { const o = obj(v); return !o.street && !o.place && !okPt(o.lat, o.lon); },
        renderHtml: (f, v) => {
            const o = obj(v), t = addrText(o), pt = okPt(o.lat, o.lon); if (!t && !pt) return '';
            return `<div class="h-fx-placev">🏠 ${esc(t || gpsText(o.lat, o.lon))}${pt ? ` <small title="${esc(T('Placé sur la carte'))}">📍</small>` : ''}${pt ? `<div class="h-fx-map is-ro">${mapHtml([{lat: o.lat, lon: o.lon, label: t}], [], {height: 360})}</div>` : ''}</div>`;
        },
        toText: (f, v) => addrText(obj(v))});

    /* ═════════ 24 🎯 Coordonnées GPS en cliquant une petite carte ═════════ */
    F.register({type: 'gps', icon: '🎯', label: 'Coordonnées GPS', help: 'Un point précis : clique-le sur une petite carte (une tombe, une croix, une borne…)', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), pt = okPt(o.lat, o.lon);
            return `<div class="h-fx-gps"><span class="h-fx-pair"><input name="${c.name}_lat" inputmode="decimal" value="${pt ? esc(o.lat) : ''}" placeholder="${esc(T('Latitude'))} 45.26712" aria-label="${esc(T('Latitude'))}"${c.req}><input name="${c.name}_lon" inputmode="decimal" value="${pt ? esc(o.lon) : ''}" placeholder="${esc(T('Longitude'))} 1.77031" aria-label="${esc(T('Longitude'))}"></span>
                <label class="h-fx-sub">${esc(T('Nom du point'))} <small>(${esc(T('facultatif'))})</small><input name="${c.name}_label" value="${esc(o.label || '')}" placeholder="${esc(T('la croix du chemin'))}"></label>
                ${pickHelp()}<div class="h-fx-map" data-fx-map>${pinHtml(pt ? o.lat : null, pt ? o.lon : null)}</div><output class="h-fx-out muted" data-fx-gpsout></output></div>`;
        },
        bind: (box, f, c) => {
            const la = val(box, `${c.name}_lat`), lo = val(box, `${c.name}_lon`), slot = box.querySelector('[data-fx-map]'); if (!la || !lo) return;
            bindPick(slot, (lat, lon) => { la.value = lat; lo.value = lon; fire(la); });
            // « 45.2671, 1.7703 » collé dans une case : les deux d'un coup
            [la, lo].forEach(el => el.addEventListener('input', () => { const m = el.value.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,;/ ]\s*(-?\d+(?:[.,]\d+)?)\s*$/); if (m) { la.value = m[1].replace(',', '.'); lo.value = m[2].replace(',', '.'); } }));
            [la, lo].forEach(el => el.addEventListener('change', () => { if (okPt(la.value, lo.value)) slot.innerHTML = pinHtml(Number(la.value), Number(lo.value)); }));
        },
        readValue: (box, f, c) => { const la = val(box, `${c.name}_lat`); if (!la) return undefined; const lat = crd(String(la.value).replace(',', '.')), lon = crd(String(val(box, `${c.name}_lon`)?.value || '').replace(',', '.')); const ok = okPt(lat, lon); return {lat: ok ? r6(lat) : null, lon: ok ? r6(lon) : null, label: ok ? (val(box, `${c.name}_label`)?.value || '').trim().slice(0, 120) : ''}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-gpsout]'); if (out) out.textContent = gpsText(o.lat, o.lon); },
        isEmpty: (f, v) => !okPt(obj(v).lat, obj(v).lon),
        renderHtml: (f, v) => { const o = obj(v); if (!okPt(o.lat, o.lon)) return ''; return `<div class="h-fx-placev">🎯 ${o.label ? `<strong>${esc(o.label)}</strong> — ` : ''}${esc(gpsText(o.lat, o.lon))}<div class="h-fx-map is-ro">${mapHtml([{lat: o.lat, lon: o.lon, label: o.label || T('Le point')}], [], {height: 360, view: {lat: Number(o.lat), lon: Number(o.lon), zoom: 14}})}</div></div>`; },
        toText: (f, v) => { const o = obj(v); if (!okPt(o.lat, o.lon)) return ''; return `${o.label ? `${o.label} : ` : ''}${Number(o.lat).toFixed(5)}, ${Number(o.lon).toFixed(5)}`; }});

    /* ═════════ 25 📍 Lieu + date ═════════ */
    const niceDate = s => { const p = parseDate(s); return p ? `${p.approx ? `${T('vers')} ` : ''}${dateText(p)}` : String(s || '').trim(); };
    F.register({type: 'placedate', icon: '📌', label: 'Lieu et date', help: 'Où et quand : « à Tulle, le 12 mai 1885 »', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fx-pd">${sub('Lieu')}${placeIn(`${c.name}_place`, {text: o.place, lat: o.lat, lon: o.lon})}
            <label class="h-fx-sub">${esc(T('Date'))}<input name="${c.name}_date" value="${esc(o.date || '')}" placeholder="${esc(T('12 mai 1885, vers 1850…'))}"${c.req}></label><output class="h-fx-out muted" data-fx-pdout></output></div>`; },
        readValue: (box, f, c) => { const d = val(box, `${c.name}_date`); if (!d) return undefined; const p = placeRead(box, `${c.name}_place`) || {text: '', lat: null, lon: null}; return {place: p.text, lat: p.lat, lon: p.lon, date: d.value.trim().slice(0, 60)}; },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-pdout]'); if (out) out.textContent = o.place || o.date ? pdText(o) : ''; },
        isEmpty: (f, v) => !obj(v).place && !obj(v).date,
        renderHtml: (f, v) => { const o = obj(v); if (!o.place && !o.date) return ''; return `<span class="h-fx-placev">${o.place ? `📍 ${esc(o.place)}${okPt(o.lat, o.lon) ? ` <small title="${esc(T('Placé sur la carte'))}">🗺</small>` : ''}` : ''}${o.place && o.date ? ' — ' : ''}${o.date ? `📅 ${esc(niceDate(o.date))}` : ''}</span>`; },
        toText: (f, v) => pdText(obj(v))});
    function pdText(o) {
        if (o.place && o.date) return T('à {p}, {d}', {p: o.place, d: niceDate(o.date)});
        return o.place || niceDate(o.date);
    }

    /* ═════════ 26 🧭 Trajet A → B + distance ═════════ */
    const C = () => window.LCNDA_CARTES_OUTILS || null;
    const MODES = [['pied', '🚶', 'à pied'], ['cheval', '🐎', 'à cheval'], ['diligence', '🐴', 'en diligence'], ['riviere', '🛶', 'en bateau sur la rivière'], ['mer', '⛵', 'en bateau sur la mer'], ['train', '🚂', 'en train']];
    const kmOf = (a, b) => { const o = obj(a), p = obj(b); if (!okPt(o.lat, o.lon) || !okPt(p.lat, p.lon)) return null; const k = C()?.km; if (k) return k(o, p); const r = Math.PI / 180, h = Math.sin((p.lat - o.lat) * r / 2) ** 2 + Math.cos(o.lat * r) * Math.cos(p.lat * r) * Math.sin((p.lon - o.lon) * r / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h))); };
    const kmText = n => `${nf(n, n < 10 ? 1 : 0)} km`;
    const durText = (h, d) => { if (!Number.isFinite(h) || !Number.isFinite(d)) return ''; if (d < 0.8) return h < 1 ? T('≈ {n} min', {n: Math.max(5, Math.round(h * 12) * 5)}) : T('≈ {n} h', {n: nf(Math.round(h * 2) / 2, 1)}); const n = Math.max(1, Math.round(d * 2) / 2); return T('≈ {n} jours', {n: nf(n, 1)}); };
    /** {km, t: {mode, routeKm, hours, days}} : le trajet et son temps d'autrefois (le moyen choisi, sinon le plus probable selon l'année) */
    function tripCalc(f, o) {
        const km = kmOf(o.a, o.b); if (km === null) return null;
        const y = Number(o.year) || null, m = o.mode || f.mode || '', c = C();
        const t = c ? (m ? c.travel(km, y, m) : c.best(km, y)) : null;
        return {km, t};
    }
    function tripTime(r, o) {
        if (!r?.t) return '';
        const md = MODES.find(x => x[0] === r.t.mode), y = Number(o.year) || null;
        return `${md ? `${md[1]} ${T(md[2])}` : ''}${y ? ` ${T('en {y}', {y: String(y)})}` : ''} : ${durText(r.t.hours, r.t.days)}${r.t.available === false ? ` (${T('pas encore possible à cette date')})` : ''}`;
    }
    const tripHead = o => `${obj(o.a).text || '?'} → ${obj(o.b).text || '?'}`;
    F.register({type: 'trip', icon: '🧭', label: 'Trajet A → B', help: 'D’un lieu à un autre : la distance et le temps qu’il fallait, à pied, en diligence, en train…', cat: 'places', full: true,
        defaults: () => ({mode: ''}),
        editorHtml: f => `<label>${esc(T('Moyen proposé'))}<select data-be="mode"><option value="">${esc(T('le plus probable selon l’année'))}</option>${MODES.map(([k, ic, l]) => `<option value="${k}" ${f.mode === k ? 'selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select></label>`,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), a = obj(o.a), b = obj(o.b), m = o.mode ?? f.mode ?? '';
            return `<div class="h-fx-trip">${sub('Départ')}${placeIn(`${c.name}_a`, a)}${sub('Arrivée')}${placeIn(`${c.name}_b`, b)}
                <span class="h-fx-pair"><select name="${c.name}_mode" aria-label="${esc(T('Moyen de transport'))}"><option value="">${esc(T('le plus probable selon l’année'))}</option>${MODES.map(([k, ic, l]) => `<option value="${k}" ${m === k ? 'selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select>
                <input type="number" inputmode="numeric" name="${c.name}_year" value="${esc(o.year ?? '')}" placeholder="${esc(T('Année'))} 1850" aria-label="${esc(T('Année du trajet'))}" class="h-fx-year"></span>
                <output class="h-fx-out" data-fx-trip></output></div>`;
        },
        readValue: (box, f, c) => {
            const a = placeRead(box, `${c.name}_a`); if (!a) return undefined;
            const y = val(box, `${c.name}_year`)?.value;
            return {a, b: placeRead(box, `${c.name}_b`) || {text: '', lat: null, lon: null}, mode: val(box, `${c.name}_mode`)?.value || '', year: y ? Math.trunc(Number(y)) || '' : ''};
        },
        live: (box, f, data) => { const o = obj(data[f.key]), out = box.querySelector('[data-fx-trip]'); if (!out) return; const r = tripCalc(f, o); out.textContent = r ? `📏 ${T('{km} à vol d’oiseau', {km: kmText(r.km)})}${r.t ? ` · ${tripTime(r, o)}` : ''}` : (obj(o.a).text && obj(o.b).text ? T('Choisis les deux lieux dans le menu pour calculer la distance.') : ''); },
        isEmpty: (f, v) => !obj(obj(v).a).text && !obj(obj(v).b).text,
        renderHtml: (f, v) => {
            const o = obj(v); if (!obj(o.a).text && !obj(o.b).text) return '';
            const r = tripCalc(f, o), a = obj(o.a), b = obj(o.b), pts = [a, b].filter(p => okPt(p.lat, p.lon)).map((p, i) => ({lat: p.lat, lon: p.lon, label: p.text, color: i ? '#cc0014' : '#0066cc'}));
            return `<div class="h-fx-tripv">🧭 <strong>${esc(tripHead(o))}</strong>${r ? ` <span class="h-fx-km">: ${esc(T('{km} à vol d’oiseau', {km: kmText(r.km)}))}</span>` : ''}${r?.t ? `<br><small>${esc(tripTime(r, o))}</small>` : ''}
                ${pts.length ? `<div class="h-fx-map is-ro">${mapHtml(pts, pts.length > 1 ? [{coords: pts.map(p => [Number(p.lat), Number(p.lon)]), color: '#555', dashed: true}] : [], {height: 360})}</div>` : ''}</div>`;
        },
        toText: (f, v) => { const o = obj(v); if (!obj(o.a).text && !obj(o.b).text) return ''; const r = tripCalc(f, o); return `${tripHead(o)}${r ? ` : ${T('{km} à vol d’oiseau', {km: kmText(r.km)})}` : ''}${r?.t ? ` (${tripTime(r, o)})` : ''}`; }});
})();
