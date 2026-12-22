/* LCNDA — 💡 Idées inattendues, 3e série (maquette validée docs/design/idees-inattendues-3.html) : les calculs sans écran
 * (window.LCNDA_I3_CORE ; aussi require() dans Node). Écrans : app-inattendues3.js (au démarrage : inscriptions, widgets),
 * heritage-inattendues3.js (à la demande : les pages), heritage-diagram-inattendues3.js (🏘️ la rue). Serveur : lib/inattendues3.php.
 * Essai : tests/test-inattendues-3.js. Rien ne part sur Internet.
 *  ⏳ l'âge (années pleines) · 📸 la netteté d'une photo (variance du laplacien), la page sautée, la vue attendue ·
 *  🗂️ la date et la position GPS écrites dans une photo (EXIF) et le format {prise:AAAA-MM-JJ} · 🏘️ le numéro et la rue d'une adresse,
 *  la grille maisons × recensements · 📊 les mois et la meilleure semaine · 🎯 le défi du jour · 🏅 les médailles ·
 *  🏆 les points du concours des cousins · 🖥️ une adresse du réseau de la maison (la même règle que i3_lan_host_ok côté serveur).
 */
(function (root, factory) {
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_I3_CORE = m;
})(typeof window !== 'undefined' ? window : null, () => {
    'use strict';
    const pad = (n, d = 2) => String(n).padStart(d, '0');
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    /* ═════ ⏳ l'âge ═════ */
    /** l'âge en années pleines au jour « today » (AAAA-MM-JJ) ; sans le jour de naissance : à l'année près ; null sans année */
    function ageAt(by, bd, today) {
        const t = String(today || '').split('-').map(Number); if (!by || !t[0]) return null;
        if (bd && /^\d{4}-\d{2}-\d{2}$/.test(bd)) { const [y, m, d] = bd.split('-').map(Number); return t[0] - y - ((t[1] < m || (t[1] === m && t[2] < d)) ? 1 : 0); }
        return t[0] - Number(by);
    }

    /* ═════ 📸 la netteté (variance du laplacien) ═════ */
    /** RGBA (ImageData.data) → niveaux de gris (Float32Array, 0-255) */
    function gray(rgba, w, h) { const g = new Float32Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]; return g; }
    /** la variance du laplacien (noyau 0 1 0 / 1 -4 1 / 0 1 0) : petite = floue */
    function lapVar(g, w, h) {
        if (w < 3 || h < 3) return 0;
        let n = 0, s = 0, s2 = 0;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, v = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i]; s += v; s2 += v * v; n++; }
        const m = s / n; return s2 / n - m * m;
    }
    /** le seuil conseillé (photo réduite à 640 px de large) ; « sensitivity » : 'low' | 'normal' | 'high' */
    const BLUR_T = {low: 25, normal: 60, high: 110};
    const blurry = (v, sensitivity = 'normal') => v < (BLUR_T[sensitivity] || BLUR_T.normal);
    /** « vue 123 », « v. 123 », « image 123 », « f° 12 » (le folio) dans un texte → le numéro, sinon null */
    function viewIn(text) {
        const m = String(text || '').match(/\b(?:vues?|v\.|images?|img\.?|clich[ée]s?)\s*(?:n[°o]\s*)?(\d{1,5})\b/i) || String(text || '').match(/\bf(?:[°o]|olio)\s*(\d{1,4})\b/i);
        return m ? Number(m[1]) : null;
    }
    /** la page lue sur la photo après la précédente : 'ok', 'same' (la même page reprise), 'skip' (au moins une page sautée), 'back' (en arrière) ;
     *  step : 1 page par photo, 2 pour une double page */
    function pageStep(prev, cur, step = 1) {
        if (prev == null || cur == null || !Number.isFinite(prev) || !Number.isFinite(cur)) return 'ok';
        if (cur === prev) return 'same';
        if (cur < prev) return 'back';
        return cur - prev > step ? 'skip' : 'ok';
    }
    /** les pages oubliées entre deux pages lues */
    const skipped = (prev, cur, step = 1) => (pageStep(prev, cur, step) === 'skip' ? Array.from({length: Math.min(50, cur - prev - 1)}, (_, i) => prev + 1 + i).filter(p => step === 1 || (p - prev) % step === 0 || p === cur - 1) : []);

    /* ═════ 🗂️ la date et la position écrites dans une photo (EXIF d'un JPEG) ═════ */
    /** → {date: 'AAAA-MM-JJ', time: 'hh:mm:ss', lat, lng} (chaque morceau seulement s'il est là), ou null */
    function exifTaken(bytes) {
        const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
        if (u[0] !== 0xff || u[1] !== 0xd8) return null;
        let i = 2;
        while (i + 10 < u.length) {
            if (u[i] !== 0xff) return null;
            const mk = u[i + 1]; if (mk === 0xda || mk === 0xd9) return null;
            const len = (u[i + 2] << 8) | u[i + 3];
            if (mk === 0xe1 && u[i + 4] === 0x45 && u[i + 5] === 0x78 && u[i + 6] === 0x69 && u[i + 7] === 0x66) return tiff(u, i + 10, Math.min(u.length, i + 2 + len));
            i += 2 + len;
        }
        return null;
    }
    function tiff(u, t, end) {
        const le = u[t] === 0x49; if (!le && u[t] !== 0x4d) return null;
        const r16 = o => (o + 2 > end ? 0 : le ? u[o] | (u[o + 1] << 8) : (u[o] << 8) | u[o + 1]);
        const r32 = o => (o + 4 > end ? 0 : le ? (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16)) + u[o + 3] * 16777216 : u[o] * 16777216 + ((u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]));
        const entries = off => { const at = t + off, n = r16(at), out = {}; if (!off || at + 2 > end) return out; for (let k = 0; k < n && k < 300; k++) { const e = at + 2 + k * 12; if (e + 12 > end) break; out[r16(e)] = {type: r16(e + 2), count: r32(e + 4), at: e + 8}; } return out; };
        const ascii = en => { if (!en) return ''; const p = en.count > 4 ? t + r32(en.at) : en.at; let s = ''; for (let k = 0; k < en.count && p + k < end; k++) { const c = u[p + k]; if (!c) break; s += String.fromCharCode(c); } return s; };
        const rats = en => { if (!en || en.type !== 5) return []; const p = t + r32(en.at), out = []; for (let k = 0; k < en.count && k < 3; k++) { const d = r32(p + k * 8 + 4); out.push(d ? r32(p + k * 8) / d : 0); } return out; };
        const ifd0 = entries(r32(t + 4)), res = {};
        const ex = ifd0[0x8769] ? entries(r32(ifd0[0x8769].at)) : {};
        const dt = ascii(ex[0x9003]) || ascii(ex[0x9004]) || ascii(ifd0[0x0132]);
        const m = dt.match(/^(\d{4}):(\d{2}):(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2}))?/);
        if (m && m[1] !== '0000' && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31) { res.date = `${m[1]}-${m[2]}-${m[3]}`; if (m[4]) res.time = `${m[4]}:${m[5]}:${m[6]}`; }
        if (ifd0[0x8825]) {
            const g = entries(r32(ifd0[0x8825].at)), dms = a => (a.length === 3 ? a[0] + a[1] / 60 + a[2] / 3600 : NaN);
            const la = dms(rats(g[2])), lo = dms(rats(g[4])), ns = ascii(g[1]) || (g[1] ? String.fromCharCode(u[g[1].at]) : ''), ew = ascii(g[3]) || (g[3] ? String.fromCharCode(u[g[3].at]) : '');
            if (Number.isFinite(la) && Number.isFinite(lo) && (la || lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) { res.lat = Math.round((ns === 'S' ? -la : la) * 1e6) / 1e6; res.lng = Math.round((ew === 'W' ? -lo : lo) * 1e6) / 1e6; }
        }
        return Object.keys(res).length ? res : null;
    }
    /** une date de prise de vue (AAAA-MM-JJ, heure facultative) mise au format : AAAA (ou YYYY), AA, MM, JJ (ou DD), hh, mn ;
     *  sans format : AAAA-MM-JJ ; sans date : '' */
    function fmtTaken(date, time, fmt) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return '';
        const [y, mo, d] = date.split('-'), [hh = '', mn = ''] = String(time || '').split(':');
        return String(fmt || 'AAAA-MM-JJ').replace(/AAAA|YYYY|AA|YY|MM|JJ|DD|hh|mn/g, k => ({AAAA: y, YYYY: y, AA: y.slice(2), YY: y.slice(2), MM: mo, JJ: d, DD: d, hh, mn}[k]));
    }
    /** la distance en km entre deux points (formule de haversine) */
    function km(a, b) { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); }
    /** le lieu connu le plus proche (dans max km), sinon null — [{name, lat, lng}] */
    function nearest(pt, places, max = 15) { let best = null; (places || []).forEach(p => { if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return; const k = km(pt, p); if (k <= max && (!best || k < best.km)) best = {name: p.name, km: Math.round(k * 10) / 10}; }); return best; }
    /** la clé d'un point arrondi (même lieu pour les photos prises à quelques dizaines de mètres) */
    const gpsKey = (lat, lng) => `${(Math.round(lat * 500) / 500).toFixed(3)},${(Math.round(lng * 500) / 500).toFixed(3)}`;

    /* ═════ 🏘️ les adresses d'une rue ═════ */
    /** « 12 bis rue des Lilas », « rue des Lilas, 12 », « 4, place du Marché » → {no: 12, suffix: 'bis', street: 'rue des Lilas', key} */
    function address(text) {
        let s = String(text || '').replace(/\s+/g, ' ').trim(); if (!s) return null;
        const SUF = '(bis|ter|quater|[a-d])';
        let m = s.match(new RegExp(`^(?:n[°o]\\s*)?(\\d{1,4})\\s*${SUF}?\\b[,\\s]+(.+)$`, 'i')), no = null, suffix = '', street = s;
        if (m) { no = Number(m[1]); suffix = (m[2] || '').toLowerCase(); street = m[3]; }
        else if ((m = s.match(new RegExp(`^(.+?)[,\\s]+(?:n[°o]\\s*)?(\\d{1,4})\\s*${SUF}?$`, 'i')))) { street = m[1]; no = Number(m[2]); suffix = (m[3] || '').toLowerCase(); }
        street = street.replace(/^[,\s]+|[,\s]+$/g, '');
        return {no, suffix, street, key: fold(street).replace(/\b(rue|r|place|pl|avenue|av|chemin|ch|route|rte|grande rue|grand rue|boulevard|bd|impasse|imp|quai|cours|faubourg|fg)\b\.?/g, m0 => ({r: 'rue', pl: 'place', av: 'avenue', ch: 'chemin', rte: 'route', bd: 'boulevard', imp: 'impasse', fg: 'faubourg', 'grand rue': 'grande rue'}[m0] || m0)).trim()};
    }
    /** rows : [{address, year, household, members, anc (vrai si un ancêtre est dans le ménage), names}] ; street : un texte (vide = la rue la plus suivie)
     *  → {street, numbers: ['2', '4', '4 bis', '?'], years: [1836, 1841…], cells: {'1836|4': [{household, members, anc}]}, streets: [[clé, nom, nombre]]} */
    function streetGrid(rows, street = '') {
        const parsed = (rows || []).map(r => ({...r, a: address(r.address), y: Number(r.year)})).filter(r => r.a && Number.isFinite(r.y) && r.household);
        const by = new Map(); parsed.forEach(r => { const k = r.a.key; if (!k) return; if (!by.has(k)) by.set(k, {name: r.a.street, n: 0, nos: new Set()}); const b = by.get(k); b.n++; if (r.a.no != null) b.nos.add(r.a.no); });
        const streets = [...by.entries()].sort((a, b) => b[1].nos.size - a[1].nos.size || b[1].n - a[1].n).map(([k, v]) => [k, v.name, v.n]);
        const want = street ? fold(street) : '', key = want ? (streets.find(s => s[0] === want) || streets.find(s => s[0].includes(want)) || [])[0] : streets[0]?.[0];
        const mine = parsed.filter(r => r.a.key === key);
        const label = r => (r.a.no == null ? '?' : `${r.a.no}${r.a.suffix ? ' ' + r.a.suffix : ''}`);
        const ord = l => (l === '?' ? [1e9, ''] : [parseInt(l, 10), l.replace(/^\d+\s*/, '')]);
        const numbers = [...new Set(mine.map(label))].sort((a, b) => { const [x, xs] = ord(a), [y, ys] = ord(b); return x - y || xs.localeCompare(ys); });
        const years = [...new Set(mine.map(r => r.y))].sort((a, b) => a - b), cells = {};
        mine.forEach(r => { const k = `${r.y}|${label(r)}`; (cells[k] = cells[k] || []).push({household: r.household, members: Number(r.members) || 0, anc: !!r.anc, names: r.names || []}); });
        return {street: key ? by.get(key).name : '', key: key || '', numbers, years, cells, streets};
    }

    /* ═════ 📊 mes chiffres ═════ */
    /** months : {'AAAA-MM': {persons, sources, events, media, acts, visits, seconds}} → les N derniers mois (le plus ancien d'abord), même vides */
    function lastMonths(months, n = 12, today = isoDay(new Date())) {
        const [y, m] = today.split('-').map(Number), out = [];
        for (let k = n - 1; k >= 0; k--) { const d = new Date(y, m - 1 - k, 1), key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; out.push({month: key, ...(months?.[key] || {})}); }
        return out;
    }
    /** le lundi de la semaine d'un jour (AAAA-MM-JJ) */
    function monday(day) { const [y, m, d] = day.split('-').map(Number), dt = new Date(y, m - 1, d), wd = (dt.getDay() + 6) % 7; dt.setDate(dt.getDate() - wd); return isoDay(dt); }
    /** days : {'AAAA-MM-JJ': {persons, sources, events, media, acts, seconds}} ; poids : un acte ou une source compte plus qu'une minute
     *  → la meilleure semaine {week: lundi, score, totals} ou null */
    const WEIGHT = {acts: 5, sources: 3, persons: 2, events: 1, media: 1, visits: 5, minutes: 0.2};
    function bestWeek(days) {
        const weeks = {};
        Object.entries(days || {}).forEach(([d, v]) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return; const w = monday(d), t = weeks[w] = weeks[w] || {};
            Object.entries(v || {}).forEach(([k, n]) => { const kk = k === 'seconds' ? 'minutes' : k; t[kk] = (t[kk] || 0) + (k === 'seconds' ? Number(n) / 60 : Number(n) || 0); }); });
        let best = null;
        Object.entries(weeks).forEach(([w, t]) => { const score = Object.entries(t).reduce((s, [k, n]) => s + (WEIGHT[k] || 0) * n, 0); if (score > 0 && (!best || score > best.score || (score === best.score && w > best.week))) best = {week: w, score: Math.round(score * 10) / 10, totals: Object.fromEntries(Object.entries(t).map(([k, n]) => [k, Math.round(n)]))}; });
        return best;
    }

    /* ═════ 🎯 le défi du jour ═════ */
    /** un nombre au hasard tiré d'un texte (toujours le même pour le même texte) */
    const seedOf = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
    const KINDS = ['marriage', 'photo', 'source', 'birth', 'death', 'parents', 'occupation'];
    /** les petites tâches possibles, tirées des trous de l'arbre — JAMAIS une personne vivante, confidentielle ou « à part »
     *  tree : {people: [{id, name, living, priv, sh, by, dy, portrait, occ, father, mother}], families: [{id, a, b, my}]} ; unsourced : [ids] */
    function defiCandidates(tree, {unsourced = [], kinds = KINDS} = {}) {
        const ok = p => p && !p.living && !p.priv && !p.sh && !p.mem && (p.dy || (p.by && p.by < 1900));
        const by = new Map((tree?.people || []).map(p => [p.id, p])), out = [], on = new Set(kinds);
        if (on.has('marriage')) (tree?.families || []).forEach(f => { const a = by.get(f.a), b = by.get(f.b); if (ok(a) && ok(b) && !f.my) out.push({kind: 'marriage', id: a.id, other: b.id, key: `marriage:${f.id}`}); });
        (tree?.people || []).filter(ok).forEach(p => {
            if (on.has('photo') && !p.portrait) out.push({kind: 'photo', id: p.id, key: `photo:${p.id}`});
            if (on.has('birth') && !p.by) out.push({kind: 'birth', id: p.id, key: `birth:${p.id}`});
            if (on.has('death') && !p.dy && p.by && p.by < 1900) out.push({kind: 'death', id: p.id, key: `death:${p.id}`});
            if (on.has('parents') && !p.father && !p.mother) out.push({kind: 'parents', id: p.id, key: `parents:${p.id}`});
            if (on.has('occupation') && !p.occ) out.push({kind: 'occupation', id: p.id, key: `occupation:${p.id}`});
        });
        if (on.has('source')) { const set = new Set(unsourced.map(Number)); (tree?.people || []).filter(p => ok(p) && set.has(p.id)).forEach(p => out.push({kind: 'source', id: p.id, key: `source:${p.id}`})); }
        return out;
    }
    /** le défi d'un jour : tiré au hasard (graine = le jour), sans ce qui a été passé ou fait ; préférence aux ancêtres (ids) */
    function defiOfDay(cands, day, {skips = [], done = [], prefer = []} = {}) {
        const out = new Set([...skips, ...done]), pool = cands.filter(c => !out.has(c.key)); if (!pool.length) return null;
        const pref = new Set(prefer), best = pool.filter(c => pref.has(c.id)), list = (best.length ? best : pool).slice().sort((a, b) => (a.key < b.key ? -1 : 1));
        return list[seedOf(day + '|' + skips.length) % list.length];
    }

    /* ═════ 🏅 les médailles ═════ */
    const MEDALS = [
        ['anc10', '🌱', 'Dix ancêtres', f => f.ancestors >= 10], ['anc100', '🌳', 'Cent ancêtres', f => f.ancestors >= 100], ['anc500', '🌲', 'Cinq cents ancêtres', f => f.ancestors >= 500],
        ['gen5', '🧬', 'Cinq générations complètes', f => f.fullGens >= 5], ['gen7', '🏛️', 'Sept générations complètes', f => f.fullGens >= 7],
        ['src1', '📚', 'Première source', f => f.sources >= 1], ['src100', '📖', 'Cent sources', f => f.sources >= 100],
        ['act1', '📜', 'Premier acte transcrit', f => f.acts >= 1], ['latin', '🏺', 'Premier acte en latin', f => f.latin >= 1],
        ['visit', '🏛', 'Première visite aux archives', f => f.visits >= 1], ['census', '🏘️', 'Premier recensement dépouillé', f => f.census >= 1],
        ['photo', '📷', 'Cent photos', f => f.media >= 100], ['voice', '🎙️', 'Première voix enregistrée', f => f.interviews >= 1],
        ['old', '⏳', 'Un ancêtre né avant 1700', f => f.oldest && f.oldest < 1700], ['hours', '⏱', 'Cent heures de recherche', f => f.hours >= 100],
    ];
    /** facts : {ancestors, fullGens, sources, acts, latin, visits, census, media, interviews, oldest, hours} → [{key, icon, title, got}] */
    const medals = facts => MEDALS.map(([key, icon, title, test]) => ({key, icon, title, got: !!test(facts || {})}));
    /** les générations complètes au-dessus de la personne de départ (1 = elle seule ; 2 = ses deux parents connus…) */
    function fullGens(byId, rootId, max = 12) {
        let cur = [rootId], g = 1;
        while (g < max) { const nx = []; for (const id of cur) { const p = byId.get(id); if (!p?.father || !p?.mother) return g; nx.push(p.father, p.mother); } cur = nx; g++; }
        return g;
    }

    /* ═════ 🏆 le concours des cousins ═════ */
    const POINTS = {acts: 5, photos: 2, ancestors: 3, facts: 1};
    const score = c => Object.entries(POINTS).reduce((s, [k, p]) => s + p * (Number(c?.[k]) || 0), 0);
    /** entries : [{cousin, acts, photos, ancestors, facts, at}] → un classement par cousin (ses envois additionnés), ex aequo au même rang */
    function leaderboard(entries) {
        const by = new Map();
        (entries || []).forEach(e => { const k = fold(e.cousin) || '?'; if (!by.has(k)) by.set(k, {cousin: String(e.cousin || '?').trim(), acts: 0, photos: 0, ancestors: 0, facts: 0, files: 0}); const b = by.get(k); Object.keys(POINTS).forEach(x => { b[x] += Number(e[x]) || 0; }); b.files++; });
        const list = [...by.values()].map(b => ({...b, points: score(b)})).sort((a, b) => b.points - a.points || b.acts - a.acts || a.cousin.localeCompare(b.cousin));
        list.forEach((b, i) => { b.rank = i && list[i - 1].points === b.points ? list[i - 1].rank : i + 1; });
        return list;
    }
    /** le concours est-il ouvert ce jour-là ? (dates AAAA-MM-JJ incluses) */
    const contestOpen = (c, day) => !!c && (!c.start || day >= c.start) && (!c.end || day <= c.end);

    /* ═════ 🖥️ une adresse du réseau de la maison (même règle que i3_lan_host_ok, lib/inattendues3.php) ═════ */
    function lanHost(h) {
        const s = String(h || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
        const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
        if (m) { const [a, b, c, d] = m.slice(1).map(Number); if ([a, b, c, d].some(x => x > 255)) return false; return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254 && c > 0); }
        if (/^f[cd][0-9a-f]{2}:|^fe[89ab][0-9a-f]:/.test(s) && /^[0-9a-f:]+$/.test(s)) return true;
        return false;
    }

    return {pad, fold, isoDay, ageAt, gray, lapVar, BLUR_T, blurry, viewIn, pageStep, skipped, exifTaken, fmtTaken, km, nearest, gpsKey,
        address, streetGrid, lastMonths, monday, bestWeek, WEIGHT, seedOf, KINDS, defiCandidates, defiOfDay, MEDALS, medals, fullGens, POINTS, score, leaderboard, contestOpen, lanHost};
});
