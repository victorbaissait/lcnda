/* LCNDA — 🏡 Vie de famille (maquette validée docs/design/grandes-idees.html, idées 8 à 15) : les calculs, sans écran.
 *  🎉 fêtes : réponses, budget, tâches, la famille proche tirée de l'arbre ; 🕯️ deuil : les dates difficiles à venir ;
 *  🤰 grossesse : semaines d'aménorrhée, date présumée, prénoms de l'arbre ; 📏 toise : courbe par âge, « au même âge » que les
 *  parents (jamais de norme) ; 🌱 semences : l'arbre des boutures, quoi semer ce mois-ci ; 📊 la famille en chiffres, génération
 *  par génération ; 🎧 audio-guide : où mènent les flèches, la phrase lue ; 🏫 classe : l'arbre d'exemple (imaginaire), les fiches
 *  d'activité, le fichier rendu par l'élève.
 * Écrans : heritage-vie-famille.js, heritage-vie-famille-b.js. Serveur : lib/vie_famille.php. Essai : tests/test-grandes-idees-b.js.
 * window.LCNDA_VIE_FAMILLE_CORE (et module.exports pour Node). Aucune requête vers Internet. */
(function (root, factory) {
    const K = factory();
    if (typeof module === 'object' && module.exports) module.exports = K;
    if (root) root.LCNDA_VIE_FAMILLE_CORE = K;
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';
    const pad = n => String(n).padStart(2, '0');
    const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const okIso = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
    const dOf = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d, 12); };
    const addDays = (iso, n) => { if (!okIso(iso)) return ''; const d = dOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
    const addMonths = (iso, n) => { if (!okIso(iso)) return ''; const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1 + n, 1, 12); const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); t.setDate(Math.min(d, last)); return isoOf(t); };
    const diffDays = (a, b) => (okIso(a) && okIso(b) ? Math.round((dOf(b) - dOf(a)) / 864e5) : null);
    const ageYears = (birth, at) => { const n = diffDays(birth, at); return n === null ? null : n / 365.2425; };
    const round1 = v => Math.round(v * 10) / 10;
    const avg = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

    /* ═════════ 🎉 Fêtes ═════════ */
    const FETE_KINDS = [['mariage', '💍', 'Mariage'], ['bapteme', '🕊️', 'Baptême civil'], ['anniversaire', '🎂', 'Anniversaire'], ['cousinade', '🎉', 'Cousinade'], ['autre', '🥂', 'Autre fête']];
    const REPLIES = [['', 'Sans réponse'], ['yes', 'Oui'], ['maybe', 'Peut-être'], ['no', 'Non']];
    function replyTotals(guests) {
        const t = {yes: 0, maybe: 0, no: 0, none: 0, people: 0, maybePeople: 0, invited: 0};
        (guests || []).forEach(g => { const r = g.reply || ''; const n = Math.max(0, Math.min(20, Math.round(Number(g.count ?? 1)) || 0)); t.invited++;
            if (r === 'yes') { t.yes++; t.people += n || 1; } else if (r === 'maybe') { t.maybe++; t.maybePeople += n || 1; } else if (r === 'no') t.no++; else t.none++; });
        return t;
    }
    const money = v => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
    function budgetTotals(lines) {
        let planned = 0, spent = 0; (lines || []).forEach(l => { planned += money(l.planned); spent += money(l.spent); });
        planned = Math.round(planned * 100) / 100; spent = Math.round(spent * 100) / 100;
        return {planned, spent, rest: Math.round((planned - spent) * 100) / 100, over: spent > planned && planned > 0};
    }
    function tasksBy(tasks) {
        const m = new Map(); (tasks || []).forEach(t => { const w = String(t.who || '').trim() || '—'; if (!m.has(w)) m.set(w, {who: w, todo: 0, done: 0, items: []}); const x = m.get(w); x.items.push(t); t.done ? x.done++ : x.todo++; });
        return [...m.values()].sort((a, b) => (a.who === '—') - (b.who === '—') || a.who.localeCompare(b.who, 'fr'));
    }
    /** un index de l'arbre (personnes, parents, enfants, conjoints), depuis {people, families} (tresor_tree) */
    function indexTree(tr) {
        if (tr && tr._vf) return tr._vf;
        const byId = new Map((tr?.people || []).map(p => [p.id, p])), parents = new Map(), kids = new Map(), spouses = new Map();
        const add = (m, k, v) => { if (!k || !v) return; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(v)) m.get(k).push(v); };
        (tr?.families || []).forEach(f => { const ps = [f.a, f.b].filter(x => x && byId.has(x)); if (ps.length === 2) { add(spouses, ps[0], ps[1]); add(spouses, ps[1], ps[0]); }
            (f.children || []).forEach(c => { if (!byId.has(c)) return; ps.forEach(p => { add(parents, c, p); add(kids, p, c); }); }); });
        const I = {byId, parents: id => parents.get(id) || [], kids: id => kids.get(id) || [], spouses: id => spouses.get(id) || [], families: tr?.families || []};
        I.siblings = id => { const s = new Set(); I.parents(id).forEach(p => I.kids(p).forEach(k => { if (k !== id) s.add(k); })); return [...s]; };
        if (tr && typeof tr === 'object') Object.defineProperty(tr, '_vf', {value: I, enumerable: false, configurable: true});
        return I;
    }
    /** 🎉 la famille proche des personnes fêtées (vivantes seulement : on n'invite pas un ancêtre), avec le lien */
    function closeFamily(tr, honorees, {cousins = true} = {}) {
        const I = indexTree(tr), out = new Map(), hs = (honorees || []).filter(id => I.byId.has(id));
        const put = (id, rel) => { const p = I.byId.get(id); if (!p || hs.includes(id) || !p.living || out.has(id)) return; out.set(id, rel); };
        hs.forEach(h => {
            I.spouses(h).forEach(s => put(s, 'conjoint'));
            I.parents(h).forEach(p => { put(p, 'parent'); I.parents(p).forEach(g => put(g, 'grand-parent')); });
            I.siblings(h).forEach(s => { put(s, 'frère ou sœur'); I.spouses(s).forEach(x => put(x, 'conjoint d’un frère ou d’une sœur')); I.kids(s).forEach(n => put(n, 'neveu ou nièce')); });
            I.kids(h).forEach(k => { put(k, 'enfant'); I.spouses(k).forEach(x => put(x, 'conjoint d’un enfant')); I.kids(k).forEach(g => put(g, 'petit-enfant')); });
            I.parents(h).forEach(p => I.siblings(p).forEach(u => { put(u, 'oncle ou tante'); if (cousins) I.kids(u).forEach(c => put(c, 'cousin ou cousine')); }));
        });
        return [...out.entries()].map(([id, rel]) => ({id, rel}));
    }
    /** 🌳 l'arbre des personnes fêtées pour le livret : leurs parents et grands-parents (3 générations), en boîtes */
    function pedigree(tr, id, gens = 3) {
        const I = indexTree(tr); const walk = (pid, g) => { const p = I.byId.get(pid); if (!p) return null; const ps = g < gens ? I.parents(pid).slice(0, 2).map(x => walk(x, g + 1)).filter(Boolean) : []; return {id: pid, p, parents: ps}; };
        return walk(id, 1);
    }

    /* ═════════ 🕯️ Deuil : les dates difficiles à venir (affichées avec douceur) ═════════ */
    const nthSunday = (y, m, n) => { const d = new Date(y, m - 1, 1, 12); const first = (7 - d.getDay()) % 7 + 1; return `${y}-${pad(m)}-${pad(first + 7 * (n - 1))}`; };
    const lastSunday = (y, m) => { const d = new Date(y, m, 0, 12); d.setDate(d.getDate() - d.getDay()); return isoOf(d); };
    /** la date de Pâques (calcul de Meeus) : seulement pour décaler la fête des mères quand elle tombe un jour de Pentecôte */
    function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return `${y}-${pad(mo)}-${pad(da)}`; }
    const mothersDay = y => { const d = lastSunday(y, 5); return d === addDays(easter(y), 49) ? nthSunday(y, 6, 1) : d; };
    const fathersDay = y => nthSunday(y, 6, 3);
    /** {death, birth, wedding} (aaaa-mm-jj) ; holidays : les jours de fête à montrer → [{iso, kind, years, first}] dans les days jours */
    function hardDates({death = '', birth = '', wedding = ''} = {}, from, days = 365, {holidays = ['newyear', 'mothers', 'fathers', 'yearend'], extra = []} = {}) {
        if (!okIso(from)) return [];
        const to = addDays(from, days), out = [], y0 = Number(from.slice(0, 4)), y1 = Number(to.slice(0, 4));
        const inRange = iso => iso >= from && iso <= to;
        const yearly = (src, kind) => { if (!okIso(src)) return; for (let y = y0; y <= y1; y++) { const iso = `${y}-${src.slice(5)}` === `${y}-02-29` && new Date(y, 1, 29).getMonth() !== 1 ? `${y}-02-28` : `${y}-${src.slice(5)}`; const n = y - Number(src.slice(0, 4)); if (n >= 1 && inRange(iso)) out.push({iso, kind, years: n, first: kind === 'death' && n === 1}); } };
        yearly(death, 'death'); yearly(birth, 'birth'); yearly(wedding, 'wedding');
        if (okIso(death)) { const m6 = addMonths(death, 6); if (inRange(m6)) out.push({iso: m6, kind: 'sixmonths', years: 0, first: false}); }
        for (let y = y0; y <= y1; y++) {
            const H = {newyear: `${y}-01-01`, mothers: mothersDay(y), fathers: fathersDay(y), yearend: `${y}-12-24`};
            holidays.forEach(h => { const iso = H[h]; if (iso && inRange(iso) && (!okIso(death) || iso > death)) out.push({iso, kind: h, years: 0, first: okIso(death) && diffDays(death, iso) < 366}); });
        }
        (extra || []).forEach(x => { if (!okIso(x?.iso)) return; if (inRange(x.iso)) return out.push({iso: x.iso, kind: 'own', label: String(x.label || ''), years: 0, first: false}); // une date à soi revient chaque année
            for (let y = y0; y <= y1; y++) { const iso = `${y}-${x.iso.slice(5)}`; if (okIso(iso) && iso > x.iso && inRange(iso)) out.push({iso, kind: 'own', label: String(x.label || ''), years: y - Number(x.iso.slice(0, 4)), first: false}); } });
        return out.sort((a, b) => a.iso.localeCompare(b.iso));
    }

    /* ═════════ 🤰 Grossesse ═════════ */
    /** lmp : premier jour des dernières règles ; due : date présumée donnée par la sage-femme. Le calcul habituel en France :
     *  début de grossesse = lmp + 14 jours, terme = début + 9 mois (≈ 41 semaines d'aménorrhée) ; on montre toujours la date notée d'abord. */
    function pregnancy({lmp = '', due = ''} = {}, today) {
        let start = okIso(lmp) ? lmp : '';
        if (!start && okIso(due)) start = addDays(addMonths(due, -9), -14);
        if (!start || !okIso(today)) return null;
        const dueIso = okIso(due) ? due : addMonths(addDays(start, 14), 9);
        const days = diffDays(start, today); if (days < 0) return {sa: 0, d: 0, trimester: 1, due: dueIso, left: diffDays(today, dueIso), before: true};
        const sa = Math.floor(days / 7), d = days % 7;
        return {sa, d, trimester: sa < 15 ? 1 : sa < 29 ? 2 : 3, due: dueIso, left: diffDays(today, dueIso), start};
    }
    /** les prénoms qui reviennent dans l'arbre (comme « Les prénoms qui reviennent » des Trésors), pour une fille ou un garçon */
    function treeNames(tr, sex = '', n = 30) {
        const c = new Map();
        (tr?.people || []).forEach(p => { if (sex && p.gender !== (sex === 'f' ? 'female' : 'male')) return; const f = String(p.first || '').trim().split(/[\s,]+/)[0]; if (!f || f.length < 2 || /^[?.\-]+$/.test(f)) return; const k = f[0].toUpperCase() + f.slice(1).toLowerCase(); const x = c.get(k) || {name: k, n: 0, years: []}; x.n++; if (p.by) x.years.push(p.by); c.set(k, x); });
        return [...c.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'fr')).slice(0, n).map(x => ({...x, from: x.years.length ? Math.min(...x.years) : null, to: x.years.length ? Math.max(...x.years) : null}));
    }

    /* ═════════ 📏 La toise ═════════ */
    /** des mesures {date, cm, kg} et une date de naissance → [{age, cm, kg, date}] triées par âge (sans naissance : pas d'âge) */
    function growth(measures, birth) {
        return (measures || []).filter(m => okIso(m.date) && (Number(m.cm) > 0 || Number(m.kg) > 0)).map(m => ({date: m.date, cm: Number(m.cm) || null, kg: Number(m.kg) || null, age: okIso(birth) ? round1(ageYears(birth, m.date)) : null, id: m.id}))
            .sort((a, b) => (a.age ?? 0) - (b.age ?? 0) || a.date.localeCompare(b.date));
    }
    /** la valeur d'une série à un âge : la mesure à ±0,5 an, sinon entre deux mesures écartées de moins de 2 ans ; sinon rien */
    function valueAt(series, age, key = 'cm') {
        const l = (series || []).filter(x => x.age !== null && Number(x[key]) > 0); if (!l.length || age === null) return null;
        const near = l.reduce((b, x) => (Math.abs(x.age - age) < Math.abs(b.age - age) ? x : b)); if (Math.abs(near.age - age) <= 0.5) return {v: near[key], exact: true, age: near.age};
        for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (a.age <= age && age <= b.age && b.age - a.age <= 2) return {v: round1(a[key] + (b[key] - a[key]) * (age - a.age) / (b.age - a.age)), exact: false, age}; }
        return null;
    }
    /** « au même âge » : pour chaque mesure de l'enfant, ce que mesurait chaque parent (seulement s'il a été mesuré à cet âge) */
    function sameAge(child, parents, key = 'cm') {
        const out = [];
        (child || []).forEach(m => { if (m.age === null || !(Number(m[key]) > 0)) return; (parents || []).forEach(p => { const v = valueAt(p.series, m.age, key); if (v) out.push({age: m.age, child: m[key], parent: p.id, parentName: p.name, v: v.v, exact: v.exact}); }); });
        return out;
    }

    /* ═════════ 🌱 Semences et plantes transmises ═════════ */
    /** l'arbre des boutures : chaque don {id, parent} (parent = le don d'où vient la plante ; vide = de l'origine) */
    function cuttingsTree(gifts) {
        const byId = new Map((gifts || []).map(g => [g.id, {...g, kids: []}])), roots = [];
        byId.forEach(g => { const p = g.parent && byId.get(g.parent); if (p && !isCycle(byId, g)) p.kids.push(g); else roots.push(g); });
        const sort = l => { l.sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))); l.forEach(x => sort(x.kids)); return l; };
        return sort(roots);
    }
    function isCycle(byId, g) { const seen = new Set([g.id]); let p = byId.get(g.parent); while (p) { if (seen.has(p.id)) return true; seen.add(p.id); p = p.parent ? byId.get(p.parent) : null; } return false; }
    const treeDepth = l => (l || []).reduce((m, x) => Math.max(m, 1 + treeDepth(x.kids)), 0);
    /** ce qu'on sème (ou récolte) ce mois-ci (1 à 12) */
    const sowNow = (plants, month, key = 'sow') => (plants || []).filter(p => Array.isArray(p[key]) && p[key].map(Number).includes(Number(month)));

    /* ═════════ 📊 La famille en chiffres, génération par génération ═════════ */
    const R = 6371;
    const km = (a, b) => { if (!a || !b || a.lat == null || b.lat == null || a.lng == null || b.lng == null) return null; const t = x => x * Math.PI / 180, dl = t(b.lat - a.lat), dg = t(b.lng - a.lng); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
    const dateKey = (d, y) => (okIso(d) ? d : y ? `${y}-07-01` : '');
    /** ages : âge au mariage, au premier enfant, au décès ; nombre d'enfants ; distance entre le lieu de naissance des parents et celui
     *  de leurs enfants. mode 'up' (les ancêtres, génération 1 = la personne de départ) ou 'down' (ses descendants).
     *  Les vivants sont comptés seulement si living = true (l'arbre d'un invité n'en a déjà aucun). */
    function generations(tr, rootId, {mode = 'up', max = 12, living = true} = {}) {
        const I = indexTree(tr); if (!I.byId.has(rootId)) return [];
        const gen = new Map([[rootId, 1]]), queue = [rootId];
        while (queue.length) { const id = queue.shift(), g = gen.get(id); if (g >= max) continue; (mode === 'down' ? I.kids(id) : I.parents(id)).forEach(x => { if (!gen.has(x)) { gen.set(x, g + 1); queue.push(x); } }); }
        const fams = new Map(); I.families.forEach(f => [f.a, f.b].forEach(x => { if (x) { if (!fams.has(x)) fams.set(x, []); fams.get(x).push(f); } }));
        const places = tr.places || {}, place = id => (id ? places[id] || places[String(id)] : null);
        const rows = new Map();
        gen.forEach((g, id) => {
            const p = I.byId.get(id); if (!p || (!living && p.living)) return;
            const r = rows.get(g) || {gen: g, n: 0, born: [], marriageM: [], marriageF: [], firstChild: [], death: [], kids: [], km: []}; rows.set(g, r); r.n++;
            const b = dateKey(p.bd, p.by); if (p.by) r.born.push(p.by);
            const fs = (fams.get(id) || []).slice();
            const marr = fs.map(f => dateKey(f.md, f.my)).filter(Boolean).sort()[0];
            if (b && marr) { const a = ageYears(b, marr); if (a > 12 && a < 90) (p.gender === 'female' ? r.marriageF : r.marriageM).push(a); }
            const kids = [...new Set(fs.flatMap(f => f.children || []))].map(k => I.byId.get(k)).filter(Boolean);
            if (fs.length) r.kids.push(kids.length);
            const fk = kids.map(k => dateKey(k.bd, k.by)).filter(Boolean).sort()[0];
            if (b && fk) { const a = ageYears(b, fk); if (a > 12 && a < 70) r.firstChild.push(a); }
            const d = dateKey(p.dd, p.dy); if (b && d && !p.living) { const a = ageYears(b, d); if (a >= 0 && a < 120) r.death.push(a); }
            const pp = place(p.bplace); kids.forEach(k => { const v = km(pp, place(k.bplace)); if (v !== null) r.km.push(v); });
        });
        return [...rows.values()].sort((a, b) => a.gen - b.gen).map(r => ({gen: r.gen, n: r.n, born: r.born.length ? Math.round(avg(r.born)) : null, bornFrom: r.born.length ? Math.min(...r.born) : null, bornTo: r.born.length ? Math.max(...r.born) : null,
            marriageM: r.marriageM.length ? round1(avg(r.marriageM)) : null, marriageF: r.marriageF.length ? round1(avg(r.marriageF)) : null, nM: r.marriageM.length, nF: r.marriageF.length,
            firstChild: r.firstChild.length ? round1(avg(r.firstChild)) : null, nFirst: r.firstChild.length, death: r.death.length ? round1(avg(r.death)) : null, nDeath: r.death.length,
            kids: r.kids.length ? round1(avg(r.kids)) : null, nKids: r.kids.length, km: r.km.length ? Math.round(avg(r.km)) : null, nKm: r.km.length}));
    }
    /** une série de référence {année: valeur} → la valeur à l'année la plus proche (à 5 ans près) */
    const refAt = (series, year) => { if (!series || year == null) return null; const ys = Object.keys(series).map(Number).filter(Number.isFinite); if (!ys.length) return null; const y = ys.reduce((b, x) => (Math.abs(x - year) < Math.abs(b - year) ? x : b)); return Math.abs(y - year) <= 5 ? {year: y, v: Number(series[y])} : null; };
    function csv(rows, cols) { const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; return [cols.map(c => q(c[1])).join(';'), ...rows.map(r => cols.map(c => q(typeof c[0] === 'function' ? c[0](r) : r[c[0]])).join(';'))].join('\n'); }

    /* ═════════ 🎧 Audio-guide ═════════ */
    /** où mènent les flèches depuis une personne : haut = son premier parent, bas = son premier enfant, gauche/droite = frères et
     *  sœurs (dans l'ordre de naissance), C = son conjoint. Rend l'identifiant atteint, ou null (rien de ce côté). */
    function guideMove(tr, id, key) {
        const I = indexTree(tr); if (!I.byId.has(id)) return null;
        const byBirth = l => l.slice().sort((a, b) => (I.byId.get(a)?.by || 9999) - (I.byId.get(b)?.by || 9999) || a - b);
        if (key === 'up') { const ps = I.parents(id).map(x => I.byId.get(x)); return (ps.find(p => p.gender === 'male') || ps[0])?.id ?? null; }
        if (key === 'down') return byBirth(I.kids(id))[0] ?? null;
        if (key === 'spouse') return I.spouses(id)[0] ?? null;
        if (key === 'left' || key === 'right') { const row = byBirth([id, ...I.siblings(id)]), i = row.indexOf(id), j = i + (key === 'left' ? -1 : 1); return j >= 0 && j < row.length ? row[j] : null; }
        return null;
    }
    const nm = p => String(p?.name || [p?.first, p?.last].filter(Boolean).join(' ') || '').trim();
    /** la phrase courte lue en arrivant sur une personne (les textes passent par t(texte, variables) : la langue de l'app) */
    function guideText(tr, id, t = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)), {placeName = () => ''} = {}) {
        const I = indexTree(tr), p = I.byId.get(id); if (!p) return '';
        const g = (m, f, v) => t(p.gender === 'female' ? f : m, v), parts = [];
        const name = nm(p) || t('Sans nom');
        let life = '';
        if (p.by) life = g(', né en {y}', ', née en {y}', {y: String(p.by)}) + (p.bplace && placeName(p.bplace) ? ' ' + t('à {p}', {p: placeName(p.bplace)}) : '');
        if (p.dy) life += g(', mort en {y}', ', morte en {y}', {y: String(p.dy)});
        parts.push(t('Tu es sur {name}{life}.', {name, life}));
        const names = ids => ids.map(x => nm(I.byId.get(x)) || t('Sans nom')).join(' ' + t('et') + ' ');
        const ps = I.parents(id), ks = I.kids(id), ss = I.siblings(id), sp = I.spouses(id);
        if (ps.length) parts.push(t('Flèche haut : ses parents, {names}.', {names: names(ps)}));
        if (ks.length) parts.push(ks.length === 1 ? t('Flèche bas : son enfant, {names}.', {names: names(ks)}) : t('Flèche bas : ses {n} enfants.', {n: String(ks.length)}));
        if (ss.length) parts.push(ss.length === 1 ? t('Gauche ou droite : son frère ou sa sœur.') : t('Gauche ou droite : ses {n} frères et sœurs.', {n: String(ss.length)}));
        if (sp.length) parts.push(t('C : son conjoint, {names}.', {names: names(sp)}));
        if (!ps.length && !ks.length && !ss.length && !sp.length) parts.push(t('Personne d’autre n’est relié ici.'));
        return parts.join(' ');
    }

    /* ═════════ 🏫 Mode classe : l'arbre d'exemple (une famille IMAGINAIRE) ═════════ */
    const EX = [
        // id, prénom, nom, sexe, naissance, lieu, décès, métier, père, mère
        [1, 'Antoine', 'MAZAUD', 'male', 1858, 'Mende', 1931, 'laboureur', 0, 0], [2, 'Marguerite', 'LACOMBE', 'female', 1862, 'Rodez', 1940, 'couturière', 0, 0],
        [3, 'Jean', 'DURAND', 'male', 1855, 'Tulle', 1920, 'forgeron', 0, 0], [4, 'Rose', 'VALOMBRE', 'female', 1860, 'Brive', 1938, 'lavandière', 0, 0],
        [5, 'Pierre', 'MAZAUD', 'male', 1885, 'Mende', 1916, 'boulanger', 1, 2], [6, 'Jeanne', 'MAZAUD', 'female', 1888, 'Mende', 1975, 'institutrice', 1, 2],
        [7, 'Louise', 'DURAND', 'female', 1889, 'Tulle', 1962, 'modiste', 3, 4], [8, 'Henri', 'DURAND', 'male', 1892, 'Tulle', 1968, 'facteur', 3, 4],
        [9, 'Paul', 'MAZAUD', 'male', 1912, 'Rodez', 1990, 'cheminot', 5, 7], [10, 'Marie', 'MAZAUD', 'female', 1914, 'Rodez', 2001, 'infirmière', 5, 7],
        [11, 'Odette', 'LACOMBE', 'female', 1916, 'Albi', 2008, 'secrétaire', 0, 0], [12, 'Jacques', 'MAZAUD', 'male', 1942, 'Toulouse', 0, 'électricien', 9, 11],
        [13, 'Simone', 'VALOMBRE', 'female', 1945, 'Toulouse', 0, 'professeure', 0, 0], [14, 'Claire', 'MAZAUD', 'female', 1972, 'Lyon', 0, 'architecte', 12, 13],
        [15, 'Marc', 'DURAND', 'male', 1970, 'Lyon', 0, 'cuisinier', 0, 0], [16, 'Léa', 'DURAND', 'female', 2015, 'Lyon', 0, 'élève', 15, 14], [17, 'Tom', 'DURAND', 'male', 2018, 'Lyon', 0, 'élève', 15, 14]];
    const EX_MARR = [[1, 2, 1884, 'Mende'], [3, 4, 1886, 'Tulle'], [5, 7, 1911, 'Tulle'], [9, 11, 1940, 'Albi'], [12, 13, 1969, 'Toulouse'], [15, 14, 2012, 'Lyon']];
    /** l'arbre d'exemple au format de l'arbre de l'app (comme tresor_tree) : rien de réel, aucun appel au serveur */
    function exampleTree() {
        const places = {}, pid = {}; let n = 0;
        const XY = {Mende: [44.518, 3.501], Rodez: [44.351, 2.575], Tulle: [45.267, 1.771], Brive: [45.159, 1.533], Albi: [43.929, 2.148], Toulouse: [43.605, 1.444], Lyon: [45.764, 4.836]}; // de vraies villes : seules les personnes sont inventées
        const pl = name => { if (!pid[name]) { pid[name] = ++n; places[n] = {name, lat: XY[name]?.[0] ?? null, lng: XY[name]?.[1] ?? null}; } return pid[name]; };
        const people = EX.map(([id, first, last, gender, by, bp, dy, occ]) => ({id, first, last, name: `${first} ${last}`, gender, by, bplace: pl(bp), dy: dy || null, occ, living: !dy, priv: false, fictional: true}));
        const families = EX_MARR.map(([a, b, y, p], i) => ({id: i + 1, a, b, my: y, mplace: pl(p), children: EX.filter(r => r[8] === a && r[9] === b).map(r => r[0])}));
        return {people, families, places, events: [], fictional: true};
    }
    /** les fiches d'activité, par niveau (cycle 2 : CP-CE2 ; cycle 3 : CM1-6e ; collège : 5e-3e) — questions sur l'arbre d'exemple */
    const LEVELS = [['c2', 'Cycle 2 (CP, CE1, CE2)'], ['c3', 'Cycle 3 (CM1, CM2, 6e)'], ['col', 'Collège (5e, 4e, 3e)']];
    const SHEETS = {
        c2: [{id: 'c2-qui', title: 'Qui est qui ?', goal: 'Lire un arbre simple : parents, enfants, frères et sœurs.', q: ['Comment s’appellent les parents de Léa ?', 'Léa a un frère : comment s’appelle-t-il ?', 'Colorie en bleu les garçons et en vert les filles.']},
            {id: 'c2-avant', title: 'Avant, après', goal: 'Ranger des personnes de la plus âgée à la plus jeune.', q: ['Qui est né le premier : Claire ou Léa ?', 'Range ces prénoms du plus ancien au plus récent : Tom, Jacques, Paul.', 'Dessine un objet que Paul aurait pu avoir quand il était enfant.']},
            {id: 'c2-metiers', title: 'Les métiers de la famille', goal: 'Découvrir des métiers d’autrefois.', q: ['Quel était le métier d’Antoine MAZAUD ?', 'Que fait un forgeron ?', 'Quel métier voudrais-tu faire ?']}],
        c3: [{id: 'c3-gen', title: 'Les générations', goal: 'Compter les générations et calculer des écarts d’âge.', q: ['Combien de générations y a-t-il entre Antoine MAZAUD et Léa DURAND ?', 'Quel âge avait Pierre MAZAUD à la naissance de Paul ?', 'Calcule l’âge de Jeanne MAZAUD à sa mort.']},
            {id: 'c3-carte', title: 'D’où venaient-ils ?', goal: 'Situer les lieux de naissance sur une carte de France.', q: ['Note les villes de naissance de la famille.', 'Place-les sur la carte de France.', 'La famille s’est-elle rapprochée d’une grande ville ? Laquelle ?']},
            {id: 'c3-frise', title: 'La frise de la famille', goal: 'Placer des vies sur une frise du temps avec des événements historiques.', q: ['Trace une frise de 1850 à aujourd’hui.', 'Place la vie de Pierre MAZAUD (1885-1916).', 'Quel grand événement de l’histoire a eu lieu pendant sa vie ?']}],
        col: [{id: 'col-acte', title: 'Lire un acte (imaginaire)', goal: 'Relever les informations d’un acte de naissance.', q: ['Acte : « L’an mil huit cent quatre-vingt-cinq, le douze mars, est né à Mende Pierre, fils d’Antoine MAZAUD, laboureur, et de Marguerite LACOMBE, couturière. » Qui sont les parents ?', 'Quel était le métier du père ?', 'Écris la date de naissance en chiffres.']},
            {id: 'col-stats', title: 'Les chiffres de la famille', goal: 'Calculer des moyennes : âge au mariage, nombre d’enfants.', q: ['Calcule l’âge moyen au premier mariage des hommes de l’arbre.', 'Combien d’enfants en moyenne par couple ?', 'Compare avec une génération plus récente : qu’est-ce qui change ?']},
            {id: 'col-sources', title: 'Vrai ou inventé ?', goal: 'Distinguer une source, un témoignage et une hypothèse.', q: ['Donne un exemple de source écrite pour retrouver une naissance.', 'Un souvenir raconté par une grand-mère est-il une preuve ? Pourquoi ?', 'Pourquoi faut-il protéger la vie privée des personnes vivantes ?']}]};
    /** le fichier rendu par l'élève : un objet simple, sans rien de la vraie base */
    function studentFile({name = '', klass = '', answers = {}, invented = [], today = ''} = {}) {
        const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
        const a = {}; Object.entries(answers || {}).slice(0, 200).forEach(([k, v]) => { if (/^[a-z0-9-]{1,30}:\d{1,2}$/.test(k)) a[k] = clean(v, 2000); });
        const inv = (invented || []).slice(0, 40).map(p => ({first: clean(p.first, 60), last: clean(p.last, 60), year: /^\d{3,4}$/.test(String(p.year || '')) ? Number(p.year) : null, role: clean(p.role, 40)}));
        return {type: 'lcnda-classe-eleve', version: 1, name: clean(name, 80), klass: clean(klass, 40), date: okIso(today) ? today : '', answers: a, invented: inv};
    }
    function readStudentFile(text) {
        let o; try { o = typeof text === 'string' ? JSON.parse(text) : text; } catch (_) { return null; }
        if (!o || o.type !== 'lcnda-classe-eleve' || o.version !== 1) return null;
        return studentFile({name: o.name, klass: o.klass, answers: o.answers, invented: o.invented, today: o.date});
    }
    /** une petite empreinte (SHA-256 en hexadécimal) du code de l'enseignant : le code n'est jamais gardé en clair */
    async function hashCode(code, salt = 'lcnda-classe') {
        const c = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto : (typeof require === 'function' ? require('node:crypto').webcrypto : null);
        const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${code}`));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    return {isoOf, okIso, addDays, addMonths, diffDays, ageYears, round1, avg, money,
        FETE_KINDS, REPLIES, replyTotals, budgetTotals, tasksBy, indexTree, closeFamily, pedigree,
        easter, mothersDay, fathersDay, hardDates, pregnancy, treeNames, growth, valueAt, sameAge,
        cuttingsTree, treeDepth, sowNow, km, generations, refAt, csv, guideMove, guideText,
        EXAMPLE_PEOPLE: EX, exampleTree, LEVELS, SHEETS, studentFile, readStudentFile, hashCode};
});
