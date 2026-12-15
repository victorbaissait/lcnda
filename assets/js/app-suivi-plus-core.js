/* LCNDA — 🐾 Suivi des animaux, six nouveautés : le moteur (sans écran). Aussi chargé par Node pour les tests :
 * require('…/app-suivi-plus-core.js'). Maquette approuvée : docs/design/suivi-animaux-plus.html.
 *
 *  - 🐣 naissance prévue : durées de gestation par espèce (moyenne ± fenêtre), espèce devinée, la saillie qui compte
 *    (la dernière sans suite), date prévue, fenêtre, rappel 14 j avant le début de la fenêtre, écart avec la mise bas ;
 *  - 🧬 accouplement simulé : les ancêtres communs (chemins, générations) et le niveau (faible, moyen, élevé) — le calcul
 *    du coefficient lui-même est celui du pedigree (Wright, heritage-pets.js), passé en paramètre, jamais refait ici ;
 *  - 💶 dépenses : montants en centimes, partage à parts égales, totaux par année, par catégorie, par animal, CSV ;
 *  - 🐝 ruches : couleur de la reine selon l'année ;
 *  - 🌾 pâtures : surface d'un contour (ha), jours sur la parcelle, parcelle conseillée pour la rotation ;
 *  - 🥕 rations : total par jour, ce qui a changé d'une ration à l'autre, lignes proposées d'après le vieux texte.
 */
(function (root) {
    'use strict';
    const pad = n => String(n).padStart(2, '0');
    const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    /** « 2 mai 2026 », « 02/05/2026 », « 2026-05-02 », « 1er nov. 2026 » → « 2026-05-02 » (ou '' si la date n'est pas complète) */
    function toIso(text) {
        const t = fold(text).trim(); let m;
        if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
        if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
        if ((m = /^(\d{1,2})(?:er)?\s+([a-z]+)\.?\s+(\d{4})$/.exec(t))) {
            const k = MONTHS.findIndex(x => fold(x).startsWith(m[2].slice(0, 3)) && (m[2].length < 4 || fold(x).startsWith(m[2].slice(0, 4))));
            if (k >= 0) return `${m[3]}-${pad(k + 1)}-${pad(+m[1])}`;
        }
        return '';
    }
    const dayMs = 864e5;
    const parseIso = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
    const addDays = (iso, n) => { const d = parseIso(iso); if (!d) return ''; d.setDate(d.getDate() + n); return isoOf(d); };
    const diffDays = (a, b) => { const x = parseIso(a), y = parseIso(b); return x && y ? Math.round((y - x) / dayMs) : null; };

    /* ═════ 🐣 Gestation ═════ */
    /** [clé, nom, icône, moyenne (j), fenêtre ± (j)] : les durées habituelles (Réglages des animaux les changent) */
    const GESTATION = [['jument', 'Jument', '🐴', 340, 20], ['anesse', 'Ânesse', '🫏', 365, 20], ['vache', 'Vache', '🐄', 283, 10], ['brebis', 'Brebis', '🐑', 147, 5],
        ['chevre', 'Chèvre', '🐐', 150, 5], ['truie', 'Truie', '🐖', 115, 3], ['chienne', 'Chienne', '🐕', 63, 4], ['chatte', 'Chatte', '🐈', 65, 4], ['lapine', 'Lapine', '🐇', 31, 2]];
    const gestTable = (own = {}) => {
        const out = {};
        GESTATION.forEach(([k, l, ic, mean, win]) => { out[k] = {k, label: l, icon: ic, mean, win}; });
        Object.entries(own && typeof own === 'object' ? own : {}).forEach(([k, v]) => {
            if (!/^[a-z0-9_-]{1,40}$/.test(k) || !v || typeof v !== 'object') return;
            const mean = Math.round(Number(v.mean)), win = Math.round(Number(v.win));
            if (!(mean >= 5 && mean <= 800)) return;
            out[k] = {...(out[k] || {k, label: String(v.label || k).slice(0, 60), icon: String(v.icon || '🐾').slice(0, 4)}), mean, win: win >= 0 && win <= 120 ? win : 0};
        });
        return out;
    };
    /** La durée qui va à un animal : espèce de l'app (cheval, ferme, chien…) + race / nom de l'espèce ; une espèce à soi garde sa clé */
    function gestKind(species, text = '') {
        const t = fold(text);
        if (/^my_/.test(species || '')) return species;
        if (species === 'cheval') return /\bane|anesse|baudet|mule|bardot/.test(t) ? 'anesse' : 'jument';
        if (species === 'chien') return 'chienne';
        if (species === 'chat') return 'chatte';
        if (species === 'lapin') return 'lapine';
        if (/vache|bovin|taure|genisse|charolais|limousin|montbeliard|holstein|salers|aubrac|normande|jersiaise|zebu|yak|bison/.test(t)) return 'vache';
        if (/brebis|mouton|ovin|agneau|belier|merinos|lacaune|texel|suffolk/.test(t)) return 'brebis';
        if (/chevre|caprin|bouc|chevreau|alpine|saanen|poitevine/.test(t)) return 'chevre';
        if (/truie|porc|cochon|verrat|porcin|sanglier|gascon|bayeux/.test(t)) return 'truie';
        if (/\bane|anesse|baudet/.test(t)) return 'anesse';
        if (/cheval|jument|poney|etalon/.test(t)) return 'jument';
        if (/chien/.test(t)) return 'chienne';
        if (/chat/.test(t)) return 'chatte';
        if (/lapin/.test(t)) return 'lapine';
        return species === 'ferme' ? '' : '';
    }
    const isSaillie = e => /saillie|insemination|accouplement/.test(fold(e?.kind));
    const isBirth = e => /mise bas|portee|naissance des petits|agnelage|velage|poulinage/.test(fold(e?.kind));
    /** La saillie qui compte : la dernière saillie sans suite, si aucune mise bas n'est venue après (plusieurs saillies rapprochées : la dernière) */
    function pendingSaillie(events) {
        const list = (events || []).map((e, i) => ({e, i, iso: e.iso || toIso(e.date)})).filter(x => x.iso);
        const sail = list.filter(x => isSaillie(x.e)).sort((a, b) => a.iso.localeCompare(b.iso) || a.i - b.i);
        const last = sail[sail.length - 1]; if (!last || last.e.outcome) return null;
        if (list.some(x => isBirth(x.e) && x.iso > last.iso)) return null;
        return last;
    }
    /** {due, early, late, day, total, left, remind} ; remindDays : jours avant le début de la fenêtre (14 par défaut ; null = pas de rappel) */
    function birthPlan(sailleIso, g, today, remindDays = 14) {
        if (!parseIso(sailleIso) || !g?.mean) return null;
        const due = addDays(sailleIso, g.mean), early = addDays(sailleIso, g.mean - (g.win || 0)), late = addDays(sailleIso, g.mean + (g.win || 0));
        const day = diffDays(sailleIso, today), left = diffDays(today, due);
        return {saillie: sailleIso, due, early, late, day, total: g.mean, left, remind: remindDays == null || remindDays === '' ? '' : addDays(early, -Number(remindDays))};
    }
    /** l'écart entre la date prévue et la vraie : -3 = 3 jours plus tôt */
    const birthGap = (dueIso, realIso) => diffDays(dueIso, realIso);

    /* ═════ 🧬 Accouplement simulé (Wright : la fonction coi du pedigree, heritage-pets.js) ═════ */
    /** Les ancêtres d'un animal avec leur nombre de générations le plus court (0 = lui-même), bornés à maxGen */
    function depthMap(anc, id, maxGen = 5) {
        const out = new Map(); const walk = (x, n) => { if (!x || n > maxGen) return; if (out.has(x) && out.get(x) <= n) return; out.set(x, n); const a = anc[x]; if (!a) return; walk(a.sire_id, n + 1); walk(a.dam_id, n + 1); };
        walk(id, 0); return out;
    }
    /**
     * L'accouplement sire × dam : le coefficient des petits (coiFn = la fonction coi du pedigree), les ancêtres communs
     * (générations du côté du mâle et de la femelle, part de chacun) et les animaux sur les chemins (pour les colorer).
     * maxGen : les générations du futur petit (5 par défaut : 4 au-dessus de chaque parent).
     */
    function mating(anc, sireId, damId, coiFn, maxGen = 5) {
        const SIM = -1, A = {...anc, [SIM]: {id: SIM, sire_id: sireId, dam_id: damId}};
        const f = coiFn(SIM, A), contrib = {...(coiFn.last || {})};
        const ds = depthMap(anc, sireId, maxGen - 1), dd = depthMap(anc, damId, maxGen - 1);
        const common = Object.entries(contrib).map(([aid, c]) => ({id: Number(aid), part: c, n1: ds.get(Number(aid)) ?? null, n2: dd.get(Number(aid)) ?? null})).sort((a, b) => b.part - a.part);
        // les animaux qui mènent du père et de la mère à un ancêtre commun (le « chemin » en orange)
        const path = new Set(), reach = (from, target) => { const ok = x => { if (!x) return false; if (x === target) { path.add(x); return true; } const a = A[x]; if (!a) return false; const r1 = ok(a.sire_id), r2 = ok(a.dam_id); if (r1 || r2) path.add(x); return r1 || r2; }; ok(from); };
        common.forEach(c => { reach(sireId, c.id); reach(damId, c.id); });
        return {f, common, path: [...path]};
    }
    /** faible (sous le 1er seuil), moyen (jusqu'au 2e), élevé (au-delà) ; seuils en % (3,125 et 6,25 par défaut) */
    const level = (f, t1 = 3.125, t2 = 6.25) => { const p = f * 100; return p < t1 - 1e-9 ? 'low' : p <= t2 + 1e-9 ? 'mid' : 'high'; };
    /** « grand-mère », « père »… : la place d'un ancêtre (générations n, sexe) */
    const kin = (n, sex) => n === 0 ? (sex === 'F' ? 'elle-même' : 'lui-même') : n === 1 ? (sex === 'F' ? 'mère' : 'père') : n === 2 ? (sex === 'F' ? 'grand-mère' : 'grand-père') : n === 3 ? (sex === 'F' ? 'arrière-grand-mère' : 'arrière-grand-père') : `ancêtre (${n} générations)`;
    const pct = f => f === 0 ? '0 %' : `${(Math.round(f * 1e5) / 1e3).toLocaleString('fr-FR', {maximumFractionDigits: 3})} %`; // 3,125 % ; 6,25 % ; 0,049 %

    /* ═════ 💶 Dépenses (euro seulement, en centimes) ═════ */
    const CATEGORIES = [['veto', '🩺 Vétérinaire', '#055dff'], ['food', '🥕 Nourriture', '#1a8a3a'], ['gear', '🧰 Matériel', '#e8590c'], ['insurance', '🛡 Assurance', '#7b3fb5'], ['other', 'Autre', '#6b7280']];
    /** « 42,50 », « 42.5 € », « 1 635 » → 4250 centimes (null si ce n'est pas un montant) */
    function cents(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
        const s = String(v ?? '').replace(/[\s  €]/g, '').replace(/,(\d{1,2})$/, '.$1').replace(',', '.');
        if (!/^-?\d+(\.\d{0,2})?$/.test(s)) return null;
        return Math.round(Number(s) * 100);
    }
    /** 1 635,00 € (ou 1 635 € sans centimes si round) */
    const euro = (c, round = false) => `${(Number(c || 0) / 100).toLocaleString('fr-FR', {minimumFractionDigits: round ? 0 : 2, maximumFractionDigits: round ? 0 : 2})} €`.replace(/[  ]/g, ' ');
    /** Une dépense commune : partagée à parts égales (les centimes qui restent vont aux premiers) */
    function split(total, n) {
        n = Math.max(1, Math.floor(n)); const base = Math.trunc(total / n), rest = total - base * n;
        return Array.from({length: n}, (_, i) => base + (i < Math.abs(rest) ? Math.sign(rest) : 0));
    }
    /** Totaux : {byYear: {2026: c}, byCat: {veto: c}, byYearCat: {2026: {veto: c}}, byPet: {id: {total, cats}}, total} ; year '' = tout */
    function totals(rows, year = '') {
        const out = {byYear: {}, byCat: {}, byYearCat: {}, byPet: {}, total: 0, months: new Set()};
        (rows || []).forEach(r => {
            const y = String(r.iso || '').slice(0, 4), c = Number(r.amount_cents) || 0, k = r.category || 'other';
            if (y) { out.byYear[y] = (out.byYear[y] || 0) + c; (out.byYearCat[y] = out.byYearCat[y] || {})[k] = (out.byYearCat[y][k] || 0) + c; }
            if (year && y !== String(year)) return;
            out.total += c; out.byCat[k] = (out.byCat[k] || 0) + c;
            const p = out.byPet[r.pet_id] = out.byPet[r.pet_id] || {total: 0, cats: {}}; p.total += c; p.cats[k] = (p.cats[k] || 0) + c;
            if (/^\d{4}-\d{2}/.test(r.iso || '')) out.months.add(r.iso.slice(0, 7));
        });
        return out;
    }
    /** La moyenne par mois d'une année : sur les mois écoulés (l'année en cours) ou 12 */
    const monthly = (total, year, today) => { const y = Number(year), t = parseIso(today); const n = t && t.getFullYear() === y ? t.getMonth() + 1 : 12; return Math.round(total / n); };
    /** Le CSV : une ligne par dépense (date ; animal ; catégorie ; montant ; note ; soin lié), point-virgule, virgule décimale */
    function expensesCSV(rows, petName = id => String(id), catName = k => k, careName = () => '') {
        const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
        const lines = [['date', 'animal', 'catégorie', 'montant', 'note', 'soin lié'], ...(rows || []).map(r => [r.iso || r.date, petName(r.pet_id), catName(r.category), (Number(r.amount_cents || 0) / 100).toFixed(2).replace('.', ','), r.note, careName(r)])];
        return '﻿' + lines.map(l => l.map(cell).join(';')).join('\r\n') + '\r\n';
    }

    /* ═════ 🐝 Ruches ═════ */
    /** La couleur internationale de la reine : dernier chiffre de l'année (1/6 blanc, 2/7 jaune, 3/8 rouge, 4/9 vert, 5/0 bleu) */
    const QUEEN = [['bleu', 'bleu', '#1d4fb8'], ['blanc', 'blanc', '#ffffff'], ['jaune', 'jaune', '#f2c500'], ['rouge', 'rouge', '#d7262e'], ['vert', 'vert', '#1a8a3a']];
    const queenColor = year => { const y = Math.floor(Number(year)); if (!(y > 0)) return null; const c = QUEEN[y % 5]; return {key: c[0], label: c[1], hex: c[2]}; };
    const HIVE_CHOICES = {brood: ['Compact', 'En mosaïque', 'Peu', 'Aucun'], reserves: ['Faibles', 'Moyennes', 'Bonnes'], mood: ['😌 Calme', '😠 Nerveuse', '🔥 Agressive']};

    /* ═════ 🌾 Pâtures ═════ */
    /** La surface d'un contour [[lat, lon]…] en hectares (projection locale, assez juste pour une parcelle) */
    function areaHa(coords) {
        const P = (coords || []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
        if (P.length < 3) return 0;
        const lat0 = P.reduce((s, p) => s + p[0], 0) / P.length, R = 6371008.8, k = Math.PI / 180;
        const xy = P.map(p => [p[1] * k * R * Math.cos(lat0 * k), p[0] * k * R]);
        let a = 0; for (let i = 0; i < xy.length; i++) { const p = xy[i], q = xy[(i + 1) % xy.length]; a += p[0] * q[1] - q[0] * p[1]; }
        return Math.abs(a) / 2 / 10000;
    }
    const haText = ha => `${Number(ha || 0).toLocaleString('fr-FR', {maximumFractionDigits: ha < 10 ? 2 : 1})} ha`;
    /** Où est chacun aujourd'hui, et la parcelle conseillée : moves [{site_id, group_id, pet_id, start_iso, end_iso}], parcels [{id, rotate_days}] */
    function rotation(parcels, moves, today) {
        const open = (moves || []).filter(m => !m.end_iso && m.start_iso && m.start_iso <= today);
        const occupied = new Set(open.map(m => m.site_id));
        const lastLeft = id => (moves || []).filter(m => m.site_id === id && m.end_iso).map(m => m.end_iso).sort().pop() || '';
        const rest = (parcels || []).filter(p => !occupied.has(p.id)).map(p => { const l = lastLeft(p.id); return {parcel: p, since: l, days: l ? diffDays(l, today) : null}; })
            .sort((a, b) => (b.days ?? 1e6) - (a.days ?? 1e6));
        const stays = open.map(m => { const p = (parcels || []).find(x => x.id === m.site_id); const days = diffDays(m.start_iso, today); const max = Number(p?.rotate_days) || 21; return {move: m, parcel: p, days, max, due: addDays(m.start_iso, max), late: days >= max}; });
        return {stays, rest, next: rest.find(r => r.days === null || r.days >= (Number(r.parcel.rotate_days) || 21)) || rest[0] || null};
    }

    /* ═════ 🥕 Rations ═════ */
    const MOMENTS = [['matin', '🌅 Matin'], ['midi', '☀️ Midi'], ['soir', '🌙 Soir'], ['jour', 'Toute la journée']];
    const qtyNum = q => { const s = String(q ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
    /** Par jour : {food: {unit: total}} (seules les quantités chiffrées comptent) */
    function perDay(lines) {
        const out = {};
        (lines || []).forEach(l => { const q = qtyNum(l.qty); if (q === null || !l.food) return; const k = fold(l.food).trim(); const o = out[k] = out[k] || {food: l.food, units: {}}; o.units[l.unit || ''] = (o.units[l.unit || ''] || 0) + q; });
        return Object.values(out);
    }
    /** Ce qui a changé entre deux rations : [{kind: '+'|'-'|'~', food, moment, qty, unit, from}] */
    function rationDiff(prev, next) {
        const key = l => `${fold(l.food).trim()}|${l.moment || ''}`, A = new Map((prev || []).map(l => [key(l), l])), B = new Map((next || []).map(l => [key(l), l]));
        const out = [];
        B.forEach((l, k) => { const o = A.get(k); if (!o) out.push({kind: '+', ...l}); else if (String(o.qty) !== String(l.qty) || (o.unit || '') !== (l.unit || '')) out.push({kind: '~', ...l, from: o.qty}); });
        A.forEach((l, k) => { if (!B.has(k)) out.push({kind: '-', ...l}); });
        return out;
    }
    /** Le vieux texte « Alimentation » → des lignes à vérifier (« ? » quand la quantité n'est pas écrite) */
    function convertText(text) {
        const out = [], t = String(text || '').replace(/\s+/g, ' ').trim(); if (!t) return out;
        const momentOf = s => { const f = fold(s); const m = []; if (/matin/.test(f)) m.push('matin'); if (/midi/.test(f)) m.push('midi'); if (/soir/.test(f)) m.push('soir'); if (/volonte|toute la journee|en permanence|libre service/.test(f)) m.push('jour'); return m; };
        const parts = t.split(/(?<!\d)[,.]|[,.](?!\d)|[;\n]|\bpuis\b/i).map(s => s.trim()).filter(Boolean);
        let carry = [];
        parts.forEach(p => {
            const f = fold(p).replace(/[’‘]/g, "'").replace(/^(et|avec|plus)\s+/, '');
            const mq = /(\d+(?:[.,]\d+)?)\s*(kg|g|l|litres?|bottes?|poignees?|mesures?|bols?)?\b/.exec(f);
            const qty = mq ? mq[1].replace('.', ',') : /un peu|quelques/.test(f) ? 'un peu' : /a volonte|volonte/.test(f) ? 'à volonté' : '?';
            let unit = mq?.[2] ? mq[2].replace(/s$/, '').replace(/^litre$/, 'l').replace(/^poignee$/, 'poignée') : 'kg';
            if (qty === 'à volonté') unit = '';
            // l'aliment : le premier nom qui n'est pas un mot de quantité ou de moment
            const food = f.replace(/\d+(?:[.,]\d+)?\s*(kg|g|l|litres?|bottes?|poignees?|mesures?|bols?)?/g, ' ').replace(/\b(un peu d[e']?|quelques|a volonte|le matin|le midi|le soir|matin|midi|soir|et|de|du|des|d'|au|aux|quand il y en a|toute la journee|en|par jour|chaque jour|le|la|les)\b/g, ' ').replace(/\s+/g, ' ').trim();
            let moments = momentOf(p);
            if (!food) { if (moments.length) carry = moments; return; }
            if (!moments.length && carry.length) moments = carry;
            const name = food.charAt(0).toUpperCase() + food.slice(1);
            (moments.length ? moments : ['']).forEach(m => out.push({food: name, qty, unit, moment: m}));
        });
        return out.slice(0, 40);
    }
    const restoreAccents = (lines, text) => { const words = String(text || '').split(/[^\p{L}'’-]+/u).filter(Boolean); return lines.map(l => ({...l, food: l.food.split(' ').map(w => words.find(x => fold(x) === fold(w)) || w).join(' ').replace(/^./, c => c.toUpperCase())})); };

    const api = {toIso, addDays, diffDays, isoOf, GESTATION, gestTable, gestKind, isSaillie, isBirth, pendingSaillie, birthPlan, birthGap, depthMap, mating, level, kin, pct,
        CATEGORIES, cents, euro, split, totals, monthly, expensesCSV, QUEEN, queenColor, HIVE_CHOICES, areaHa, haText, rotation, MOMENTS, qtyNum, perDay, rationDiff,
        convertText: t => restoreAccents(convertText(t), t)};
    root.LCNDA_SUIVI_PLUS = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
