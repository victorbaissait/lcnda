/* LCNDA — 📒 Carnets de la vie : les calculs, sans écran (aussi chargés par Node : tests/test-carnets-vie.js).
 *  💶 balances + transfers : qui doit quoi et le moins de remboursements possible (le même calcul que « 🤝 Qui rembourse qui » du
 *     budget de la cousinade, heritage-tresors-lot32.js : le plus gros débiteur rembourse le plus gros créancier, en centimes) ; rien
 *     n'est jamais payé, on calcule seulement.
 *  🥾 gpx : une trace GPX lue sur cet ordinateur (le lecteur du suivi des animaux LCNDA_SUIVI.parseGPX quand les points ont une heure,
 *     sinon un lecteur simple, borné), sa longueur, D+ / D−, altitudes ; profile → [{d, e}] pour le profil d'altitude commun.
 *  ⏰ nextDue (rappels qui reviennent), 📔 yearAgo (« il y a un an aujourd'hui »), 🏖️ overlaps (dates qui se chevauchent),
 *  📦 countdown, 🏠 consumption (relevés de compteur → consommation par jour), 🎲 champions, 🏅 bests, 🪵 woodStock (stères qui
 *  sèchent), 🎣 byMonth, 🥕 rainMonths (pluviomètre et thermomètre par mois, à côté de la normale de la météo d'autrefois).
 */
(function (root) {
    'use strict';
    /** « 1 234,50 », « 1.234,50 », « 1,234.50 » → « 1234.50 » : avec un point et une virgule, le dernier est celui des décimales */
    const plain = v => { const s = String(v ?? '').replace(/[\s'’]/g, '').replace(/^[−–]/, '-'), c = s.lastIndexOf(','), d = s.lastIndexOf('.'); return c >= 0 && d >= 0 ? (c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')) : s.replace(',', '.'); };
    const num = v => { const f = typeof v === 'number' ? v : parseFloat(plain(v)); return Number.isFinite(f) ? f : 0; };
    /** un nombre, avec ou sans unité derrière (« 50 € », « 3,5 kg ») ; « environ 50 », « 1/2 » n'en sont pas */
    const isNum = v => /^[-+]?(\d+(\.\d*)?|\.\d+)\D*$/.test(plain(v));
    const cents = v => Math.round(num(v) * 100);
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const okIso = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
    const dOf = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); };
    const days = (a, b) => Math.round((dOf(b) - dOf(a)) / 86400000);
    const addDays = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return iso(d); };
    const addMonths = (s, n) => { const d = dOf(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d); };
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');

    /* ═════════ 💶 comptes partagés ═════════ */
    /** expenses : [{amount, payer, for: [noms] (vide : tout le monde), weights?: {nom: parts}}], people : les participants →
     *  {nom: solde en centimes} (positif : on lui doit ; négatif : il doit) ; la somme des soldes est toujours 0 */
    function balances(expenses, people = []) {
        const bal = new Map(); const touch = n => { if (n && !bal.has(n)) bal.set(n, 0); };
        (people || []).forEach(touch);
        (expenses || []).forEach(e => {
            const a = cents(e.amount), payer = String(e.payer || '').trim(); if (!a || !payer) return; touch(payer);
            let who = (Array.isArray(e.for) && e.for.length ? e.for : [...(people || [])]).map(x => String(x).trim()).filter(Boolean);
            if (!who.length) who = [payer];
            who.forEach(touch);
            const w0 = who.map(n => Math.max(0, num(e.weights?.[n] ?? 1))), t0 = w0.reduce((s, x) => s + x, 0), w = t0 > 0 ? w0 : who.map(() => 1), tw = t0 > 0 ? t0 : who.length;
            let given = 0;
            who.forEach((n, i) => { const part = i === who.length - 1 ? a - given : Math.round(a * w[i] / tw); given += part; bal.set(n, bal.get(n) - part); });
            bal.set(payer, bal.get(payer) + a);
        });
        return Object.fromEntries(bal);
    }
    /** le moins de remboursements possible : le plus gros débiteur rembourse le plus gros créancier, jusqu'à zéro → [{from, to, amount (€)}] */
    function transfers(bal) {
        const pos = [], neg = [];
        Object.entries(bal || {}).forEach(([n, v]) => { const c = Math.round(num(v)); if (c > 0) pos.push([n, c]); else if (c < 0) neg.push([n, -c]); });
        const byBig = (a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]));
        pos.sort(byBig); neg.sort(byBig);
        const out = []; let i = 0, j = 0;
        while (i < neg.length && j < pos.length) {
            const m = Math.min(neg[i][1], pos[j][1]);
            if (m > 0) out.push({from: neg[i][0], to: pos[j][0], amount: m / 100});
            neg[i][1] -= m; pos[j][1] -= m;
            if (!neg[i][1]) i++; if (!pos[j][1]) j++;
        }
        return out;
    }

    /* ═════════ 🥾 GPX ═════════ */
    const R = Math.PI / 180;
    const km = (a, b) => { const dLa = (b[0] - a[0]) * R, dLo = (b[1] - a[1]) * R, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dLo / 2) ** 2; return 6371.0088 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)); };
    const MAX_GPX = 25 * 1024 * 1024, MAX_PTS = 200000, KEEP = 2500;
    /** lecteur simple (points sans heure : une trace préparée) ; pas de DOCTYPE ni d'ENTITY, taille bornée */
    function gpxPlain(text) {
        const t = String(text || ''); if (t.length > MAX_GPX) throw new Error('Fichier trop gros.');
        if (/<!DOCTYPE|<!ENTITY/i.test(t)) throw new Error('Fichier refusé (DOCTYPE).');
        const pts = [], re = /<(?:[a-z]+:)?(?:trkpt|rtept)\b([^>]*?)(\/?)>([\s\S]*?)(?=<(?:[a-z]+:)?(?:trkpt|rtept)\b|<\/(?:[a-z]+:)?(?:trkseg|rte|trk)>|$)/gi;
        let m; while ((m = re.exec(t)) && pts.length < MAX_PTS) {
            const la = parseFloat((/\blat\s*=\s*["']([^"']+)/i.exec(m[1]) || [])[1]), lo = parseFloat((/\blon\s*=\s*["']([^"']+)/i.exec(m[1]) || [])[1]);
            const e = parseFloat((/<(?:[a-z]+:)?ele>([^<]*)</i.exec(m[3] || '') || [])[1]);
            const tm = (/<(?:[a-z]+:)?time>([^<]*)</i.exec(m[3] || '') || [])[1] || '';
            if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0)) pts.push([la, lo, Number.isFinite(e) ? e : null, tm]);
        }
        const name = ((/<(?:[a-z]+:)?name>([^<]{0,200})</i.exec(t.slice(0, 20000)) || [])[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim();
        return {name, pts};
    }
    /** une trace GPX → {name, date, points: [[lat, lon, ele]] (≤ 2 500), km, up, down, min, max} */
    function gpx(text, suivi = root.LCNDA_SUIVI) {
        let name = '', pts = [], date = '';
        try {
            if (!suivi?.parseGPX) throw new Error('');
            const r = suivi.parseGPX(String(text || '')); name = r.name || '';
            pts = r.points.map(p => [p[1], p[2], Number.isFinite(p[3]) ? p[3] : null]);
            if (r.points[0] && Number.isFinite(r.points[0][0])) date = iso(new Date(r.points[0][0] * 1000));
        } catch (_) {
            const p = gpxPlain(text); name = p.name; pts = p.pts.map(x => [x[0], x[1], x[2]]);
            const t0 = p.pts.find(x => x[3])?.[3]; if (t0 && /^\d{4}-\d{2}-\d{2}/.test(t0)) date = t0.slice(0, 10);
        }
        if (pts.length < 2) throw new Error('Aucune trace lisible dans ce fichier GPX.');
        const st = trackStats(pts);
        return {name, date, points: thinPts(pts, KEEP), ...st};
    }
    function thinPts(pts, max) { if (pts.length <= max) return pts.map(p => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, p[2] == null ? null : Math.round(p[2])]); const step = (pts.length - 1) / (max - 1), out = []; for (let i = 0; i < max; i++) out.push(pts[Math.round(i * step)]); return thinPts(out, max); }
    /** le profil : [{d (km depuis le départ), e (m)}] */
    function profile(pts) { let d = 0; return (pts || []).map((p, i) => { if (i) d += km(pts[i - 1], p); return {d: Math.round(d * 1000) / 1000, e: Number.isFinite(p[2]) ? p[2] : null}; }); }
    /** longueur, D+ et D− (un léger lissage : les écarts de moins de 2 m ne comptent pas), altitudes */
    function trackStats(pts) {
        let len = 0, up = 0, down = 0, min = Infinity, max = -Infinity, ref = null;
        pts.forEach((p, i) => { if (i) len += km(pts[i - 1], p); const e = p[2]; if (!Number.isFinite(e)) return; min = Math.min(min, e); max = Math.max(max, e); if (ref === null) { ref = e; return; } const d = e - ref; if (d >= 2) { up += d; ref = e; } else if (d <= -2) { down -= d; ref = e; } });
        return {km: Math.round(len * 100) / 100, up: Math.round(up), down: Math.round(down), min: Number.isFinite(min) ? Math.round(min) : null, max: Number.isFinite(max) ? Math.round(max) : null};
    }

    /* ═════════ ⏰ dates ═════════ */
    /** la prochaine échéance après today (rappel tous les N mois ou N jours) */
    function nextDue(date, months, everyDays, today) {
        if (!okIso(date)) return ''; if (!months && !everyDays) return date;
        let k = 0, d = date;
        do { k++; d = months ? addMonths(date, k * months) : addDays(date, k * everyDays); } while (d <= today && k < 5000);
        return d;
    }
    /** 📔 il y a un an (ou plus) aujourd'hui : les entrées du même jour, les années d'avant, la plus récente d'abord */
    const yearAgo = (entries, today) => (entries || []).filter(e => okIso(e.date) && e.date.slice(5) === today.slice(5) && e.date < today).sort((a, b) => b.date.localeCompare(a.date));
    /** 🏖️ 👶 les séjours ou gardes qui se chevauchent : [[a, b]] (from / to inclus) */
    function overlaps(list) {
        const L = (list || []).filter(x => okIso(x.from)).map(x => ({...x, to: okIso(x.to) && x.to >= x.from ? x.to : x.from})).sort((a, b) => a.from.localeCompare(b.from));
        const out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].from <= L[i].to; j++) out.push([L[i], L[j]]);
        return out;
    }
    const countdown = (date, today) => (okIso(date) ? days(today, date) : null);
    /** 🏠 relevés d'un compteur → la consommation entre deux relevés et par jour (un compteur remis à zéro : la valeur repart) */
    function consumption(readings) {
        const L = (readings || []).filter(r => okIso(r.date) && Number.isFinite(num(r.value))).sort((a, b) => a.date.localeCompare(b.date));
        return L.map((r, i) => { if (!i) return {date: r.date, value: num(r.value), delta: null, perDay: null}; const p = L[i - 1], d = Math.max(1, days(p.date, r.date)), delta = num(r.value) >= num(p.value) ? num(r.value) - num(p.value) : num(r.value);
            return {date: r.date, value: num(r.value), delta: Math.round(delta * 100) / 100, perDay: Math.round(delta / d * 1000) / 1000}; });
    }
    /** 🎲 les parties → le champion de chaque année (et de chaque Noël) : le plus de points, ou le moins si lowWins */
    function scoresOf(text) { return String(text || '').split(/\n|;/).map(l => { const m = /^\s*(.+?)\s*[:=]\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(l); return m ? {who: m[1].trim(), pts: num(m[2])} : null; }).filter(Boolean); }
    function winner(scores, lowWins) { const s = (scores || []).filter(x => x.who); if (!s.length) return []; const best = lowWins ? Math.min(...s.map(x => x.pts)) : Math.max(...s.map(x => x.pts)); return s.filter(x => x.pts === best).map(x => x.who); }
    function champions(parties, lowWins = false) {
        const by = new Map();
        (parties || []).forEach(p => { if (!okIso(p.date)) return; const y = p.date.slice(0, 4), noel = /no[eë]l|christmas/i.test(fold(p.occasion || '')) ; const w = winner(p.scores || scoresOf(p.text), p.lowWins ?? lowWins);
            const k = y + (noel ? '-noel' : ''); const cur = by.get(k) || {year: y, noel, wins: Object.create(null)}; w.forEach(n => { cur.wins[n] = (cur.wins[n] || 0) + 1; }); by.set(k, cur); });
        return [...by.values()].map(x => { const top = Math.max(0, ...Object.values(x.wins)); return {...x, champions: Object.keys(x.wins).filter(n => x.wins[n] === top && top > 0).sort()}; }).sort((a, b) => b.year.localeCompare(a.year) || Number(b.noel) - Number(a.noel));
    }
    /** 🏅 le meilleur résultat de chaque épreuve : {épreuve: {value, who, date}} ; « temps » (h:mm:ss) ou rang : le plus petit gagne */
    const timeVal = v => { const s = String(v ?? '').trim(); if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').map(Number).reduce((a, x) => a * 60 + x, 0); return num(s); };
    function bests(results) {
        const out = Object.create(null);
        (results || []).forEach(r => { const k = String(r.event || '').trim(); if (!k || r.value === '' || r.value == null) return; const low = r.better !== 'high', v = timeVal(r.value);
            if (!out[k] || (low ? v < out[k].n : v > out[k].n)) out[k] = {n: v, value: r.value, who: r.who || '', date: r.date || ''}; });
        return out;
    }
    /** 🪵 le bois : chaque coupe sèche N mois (24 par défaut) → {drying, dry, list: [{…, dryOn, isDry}]} en stères */
    function woodStock(cuts, today, months = 24) {
        let drying = 0, dry = 0; const list = (cuts || []).filter(c => okIso(c.date)).map(c => { const used = num(c.used), st = Math.max(0, num(c.steres) - used), on = addMonths(c.date, num(c.months) || months), isDry = on <= today; if (isDry) dry += st; else drying += st; return {...c, left: st, dryOn: on, isDry}; });
        return {drying: Math.round(drying * 10) / 10, dry: Math.round(dry * 10) / 10, list};
    }
    /** 🎣 le nombre (ou la somme d'un champ) par mois de l'année : 12 cases */
    function byMonth(entries, field = '') { const m = Array(12).fill(0); (entries || []).forEach(e => { if (!okIso(e.date)) return; m[Number(e.date.slice(5, 7)) - 1] += field ? num(e[field]) : 1; }); return m.map(x => Math.round(x * 100) / 100); }
    /** 🥕 les relevés du pluviomètre et du thermomètre d'une année → par mois : pluie (somme, mm), min et max moyens, nombre de relevés */
    function rainMonths(readings, year) {
        const out = Array.from({length: 12}, () => ({rain: 0, tn: [], tx: [], n: 0}));
        (readings || []).forEach(r => { if (!okIso(r.date) || r.date.slice(0, 4) !== String(year)) return; const o = out[Number(r.date.slice(5, 7)) - 1]; o.n++; if (r.rain !== '' && r.rain != null) o.rain += num(r.rain); if (r.tmin !== '' && r.tmin != null) o.tn.push(num(r.tmin)); if (r.tmax !== '' && r.tmax != null) o.tx.push(num(r.tmax)); });
        const avg = a => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length * 10) / 10 : null);
        return out.map(o => ({rain: Math.round(o.rain * 10) / 10, tn: avg(o.tn), tx: avg(o.tx), n: o.n}));
    }
    /** 🔁 un prêt : rendu, en cours, ou en retard (rappel doux au bout de remind_days jours, 30 par défaut) */
    function loanState(d, today) {
        if (okIso(d.back_on)) return {state: 'back', days: days(d.lent_on || d.back_on, d.back_on)};
        if (!okIso(d.lent_on)) return {state: 'none'};
        const due = addDays(d.lent_on, num(d.remind_days) || 30);
        return {state: due < today ? 'late' : 'out', due, days: days(d.lent_on, today)};
    }
    /** 🪴 la prochaine fois qu'on arrose */
    const waterDue = (d, today) => (okIso(d.watered) && num(d.water_every) > 0 ? addDays(d.watered, num(d.water_every)) : '');
    /** un texte cherché dans une fiche (titre et valeurs), sans accents ni majuscules */
    function matches(item, q) { const n = fold(q).trim(); if (!n) return true; const d = {...(item.data || {})}; delete d.track; delete d._p; delete d._pl; delete d._h; return fold(`${item.title || ''} ${JSON.stringify(d)}`).includes(n); }

    const api = {num, isNum, cents, iso, okIso, days, addDays, addMonths, fold, balances, transfers, km, gpx, gpxPlain, profile, trackStats, thinPts, nextDue, yearAgo, overlaps,
        countdown, consumption, scoresOf, winner, champions, timeVal, bests, woodStock, byMonth, rainMonths, loanState, waterDue, matches};
    root.LCNDA_CARNETS_CORE = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
