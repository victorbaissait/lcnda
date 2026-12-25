/* LCNDA — 🐾 Suivi des animaux, ce qui manquait (maquette validée docs/design/suivi-animaux-complet.html) : 14 ajouts.
 *  🩺 Soins (bloc « animal_care ») : ⏰ le « Rappel » d'un vaccin devient un vrai rappel (⏰ Rappels + 🗓️ agenda, sans doublon,
 *     « Fait » ouvre le soin pré-rempli ; les anciennes dates sont proposées, jamais converties toutes seules), 🪱 vermifuges et
 *     antiparasitaires (rythme, produit, poids du jour, prochaine date et rappel), 💊 traitement en cours (une case par prise, aussi
 *     dans le widget « 🩺 Suivi vétérinaire »), 📄 ordonnances et analyses (médias de l'app, petite courbe), 🛒 nourriture et stock
 *     (« bientôt vide » avec un rappel, le prix dans les 💶 dépenses du suivi) ;
 *  🐣 Reproduction (« animal_repro ») : 🌡 chaleurs et cycles (durées indicatives, reliées à la saillie et à la naissance prévue
 *     de heritage-suivi-plus.js), 🍼 la portée jour après jour (🔒 l'adoptant reste privé), 🥚 registre de ponte, 🥛 la traite ;
 *  🏡 Tous les jours (« animal_daily ») : 🎂 âge exact, anniversaire (aussi dans 🗓️ Mon agenda), âge humain approximatif,
 *     🚶 promenades (un trajet GPS importé compte tout seul), 🎓 éducation (les concours vont dans les 🏆 titres, sans doublon),
 *     🐕 fiche pour celui qui garde (🖨 ou 📦 colis), 📢 l'affiche « Animal perdu » (A4 et PNG ; lien I-CAD pour chien, chat, furet).
 * Chaque partie ne se montre que pour les espèces concernées ; ⚙️ Réglages des animaux les allume ou les éteint.
 * Serveur : lib/suivi_soins.php (actions suivi_soins / suivi_soins_write). Rappels : suivi_write remind_set (lib/suivi_plus.php).
 * Réglages : localStorage « genealogie-suivi-soins ». Le moteur sans écran (CORE) est aussi chargé par Node (tests/test-suivi-soins.js).
 */
(function () {
    'use strict';

    /* ═════════════════════════════ CORE : les calculs, sans écran ═════════════════════════════ */
    const pad = n => String(n).padStart(2, '0');
    const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseIso = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
    const addDays = (iso, n) => { const d = parseIso(iso); if (!d) return ''; d.setDate(d.getDate() + Math.round(n)); return isoOf(d); };
    const diffDays = (a, b) => { const x = parseIso(a), y = parseIso(b); return x && y ? Math.round((y - x) / 864e5) : null; };
    const toIso = text => { const t = String(text || '').trim(); let m; if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`; if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`; return ''; };
    const frOf = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
    /** une petite empreinte stable d'un nom (clé d'un rappel : « vac:612:1k3x9 ») */
    const hash = s => { let h = 5381; for (const c of fold(s).replace(/\s+/g, ' ').trim()) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
    const vacKey = (petId, name) => `vac:${Number(petId)}:${hash(name)}`;
    const wormKey = (petId, type) => `worm:${Number(petId)}:${type === 'a' ? 'a' : 'v'}`;
    const foodKey = (petId, id) => `food:${Number(petId)}:${Number(id)}`;
    /** les vaccins et traitements de la fiche : le dernier de chaque nom, avec sa date de rappel (« next ») */
    function latestVaccines(rows) {
        const by = new Map();
        (Array.isArray(rows) ? rows : []).forEach((r, i) => {
            const name = String(r?.vaccine || '').trim(); if (!name) return;
            const k = fold(name).replace(/\s+/g, ' '), iso = toIso(r.date), cur = by.get(k);
            if (!cur || (iso || '') >= (cur.iso || '')) by.set(k, {name, iso, date: r.date || '', vet: r.vet || '', next: r.next || '', nextIso: toIso(r.next), i});
        });
        return [...by.values()];
    }
    /** ⏰ ce que l'enregistrement de la fiche a ajouté ou changé : un rappel à créer ou à déplacer (les autres ne bougent pas) */
    function vacChanges(petId, before, after) {
        const old = new Map(latestVaccines(before).map(v => [hash(v.name), v]));
        return latestVaccines(after).filter(v => v.nextIso && (!old.has(hash(v.name)) || old.get(hash(v.name)).nextIso !== v.nextIso)).map(v => ({key: vacKey(petId, v.name), ...v}));
    }
    // 🌡 cycles indicatifs (jours) : [entre deux chaleurs, durée d'une chaleur]
    const HEAT = {chienne: [183, 21], chatte: [21, 7], jument: [21, 6], anesse: [24, 6], vache: [21, 1], chevre: [21, 2], brebis: [17, 2], truie: [21, 3]};
    const POULTRY = /poule|coq|poulet|poussin|caille|cane|canard|oie|dinde|pintade|volaille|gallin/;
    const INCUB = [[/caille/, 17], [/oie/, 30], [/cane|canard/, 28], [/dinde/, 28], [/pintade/, 27], [/./, 21]];
    const incubDays = text => INCUB.find(([re]) => re.test(fold(text)))[1];
    let gestKindFn = null;
    const gestKind = (sp, text) => { try { const K = gestKindFn || (typeof window !== 'undefined' ? window.LCNDA_SUIVI_PLUS : require('./app-suivi-plus-core.js')); return K?.gestKind ? K.gestKind(sp, text) : ''; } catch (_) { return ''; } };
    /** les parties qui ont un sens pour cet animal (espèce, sexe, race) */
    function parts(p) {
        const sp = String(p?.species || ''), text = fold(`${p?.breed || ''} ${p?.variety || ''} ${p?.taxon_label || ''}`), male = p?.sex === 'M';
        const gk = sp === 'oiseau' || sp === 'poisson' || sp === 'abeilles' ? '' : gestKind(sp, text);
        const poultry = (sp === 'oiseau' && (POULTRY.test(text) || !text.trim())) || ((sp === 'ferme' || /^my_/.test(sp)) && POULTRY.test(text));
        const wild = ['sauvage', 'marin'].includes(sp), bee = sp === 'abeilles';
        return {care: !bee, worm: !bee && !wild && sp !== 'poisson', course: !bee, docs: !bee, food: !bee && !wild,
            heat: !male && !!HEAT[gk], litter: !male && !poultry && (['chien', 'chat', 'lapin', 'rongeur', 'ferme'].includes(sp) || /^my_/.test(sp)), eggs: !male && poultry,
            milk: !male && ['vache', 'chevre', 'brebis'].includes(gk), walk: ['chien', 'cheval'].includes(sp), sitter: !bee && !wild, edu: ['chien', 'cheval'].includes(sp),
            bday: !bee, human: ['chien', 'chat'].includes(sp), lost: !bee && !wild && sp !== 'poisson', icad: sp === 'chien' || sp === 'chat' || /furet/.test(text), heatKind: HEAT[gk] ? gk : ''};
    }
    /** 🌡 la prochaine chaleur : la moyenne de ses derniers cycles (s'ils sont vraisemblables), sinon la durée indicative */
    function nextHeat(isos, kind) {
        const h = HEAT[kind]; const list = [...new Set((isos || []).filter(Boolean))].sort(); if (!h || !list.length) return null;
        const gaps = []; for (let i = Math.max(1, list.length - 3); i < list.length; i++) { const g = diffDays(list[i - 1], list[i]); if (g >= h[0] * 0.5 && g <= h[0] * 2) gaps.push(g); }
        const cycle = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : h[0];
        return {iso: addDays(list[list.length - 1], cycle), cycle, len: h[1], basis: gaps.length ? 'mine' : 'indicatif'};
    }
    /** 💊 un traitement : les prises (« 2026-12-21#2 »), celles données, ce qui reste, la fin */
    function course(c, today) {
        const per = Math.max(1, Math.min(6, Math.round(num(c?.per_day) || 1))), days = Math.max(1, Math.min(120, Math.round(num(c?.days) || 1))), start = c?.start || '';
        const slots = []; for (let i = 0; i < days; i++) { const iso = addDays(start, i); for (let k = 1; k <= per; k++) slots.push(`${iso}#${k}`); }
        const done = new Set((Array.isArray(c?.doses) ? c.doses : []).filter(s => slots.includes(s)));
        const end = addDays(start, days - 1), left = slots.length - done.size;
        return {per, days, start, end, slots, done, total: slots.length, left, active: !!start && left > 0 && !c?.stopped && (!today || diffDays(today, end) >= -1)};
    }
    /** 🎂 l'âge exact (ans, mois, jours) */
    function ageParts(birthIso, todayIso) {
        const b = parseIso(birthIso), t = parseIso(todayIso); if (!b || !t || t < b) return null;
        let y = t.getFullYear() - b.getFullYear(), m = t.getMonth() - b.getMonth(), d = t.getDate() - b.getDate();
        if (d < 0) { m--; d += new Date(t.getFullYear(), t.getMonth(), 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        return {y, m, d, years: diffDays(birthIso, todayIso) / 365.25};
    }
    /**
     * 🎂 « En années humaines » : une méthode prudente, approximative. Chat : 15 ans la 1re année, 24 à 2 ans, puis 4 par an
     * (repères vétérinaires courants). Chien : pareil jusqu'à 2 ans ; ensuite une fourchette de 4 à 6 par an, parce que les
     * grands chiens vieillissent plus vite que les petits — la formule « par taille » est connue mais discutée, et la taille
     * adulte n'est pas toujours connue : on donne la fourchette plutôt qu'un chiffre faussement précis. Autres espèces : rien.
     */
    function humanYears(sp, years) {
        if (!(years >= 0) || !['chien', 'chat'].includes(sp)) return null;
        const base = years <= 1 ? 15 * years : years <= 2 ? 15 + 9 * (years - 1) : 24;
        if (years <= 2) { const v = Math.round(base); return {lo: v, hi: v}; }
        return sp === 'chat' ? {lo: Math.round(24 + 4 * (years - 2)), hi: Math.round(24 + 4 * (years - 2))} : {lo: Math.round(24 + 4 * (years - 2)), hi: Math.round(24 + 6 * (years - 2))};
    }
    function nextBirthday(birthIso, todayIso) {
        const b = parseIso(birthIso), t = parseIso(todayIso); if (!b || !t) return null;
        let y = t.getFullYear(); const mk = yy => { const d = b.getMonth() === 1 && b.getDate() === 29 && new Date(yy, 1, 29).getMonth() !== 1 ? 28 : b.getDate(); return `${yy}-${pad(b.getMonth() + 1)}-${pad(d)}`; };
        let iso = mk(y); if (iso < todayIso) iso = mk(++y);
        return {iso, days: diffDays(todayIso, iso), age: y - b.getFullYear()};
    }
    /** 🛒 un sac entamé : combien de jours, la fin, « bientôt vide » */
    function foodState(f, today, alert = 5) {
        const kg = num(f?.kg), g = num(f?.g_day), days = kg > 0 && g > 0 ? Math.floor(kg * 1000 / g) : Math.max(0, Math.round(num(f?.days) || 0));
        if (!f?.opened || !days) return {days: 0, end: '', left: null, soon: false, remind: ''};
        const end = addDays(f.opened, days), left = diffDays(today, end);
        return {days, end, left, soon: !f.done && left <= alert, remind: addDays(end, -alert)};
    }
    /** 🥚 les œufs de l'année : par mois, total, jours notés */
    function eggsYear(rows, year) {
        const months = Array(12).fill(0); let total = 0, days = 0;
        (rows || []).forEach(r => { if (String(r.iso).slice(0, 4) !== String(year)) return; const n = Math.max(0, Math.round(num(r.data?.n) || 0)); months[Number(String(r.iso).slice(5, 7)) - 1] += n; total += n; days++; });
        return {months, total, days, avg: days ? Math.round(total / days * 10) / 10 : 0};
    }
    /** 🥛 les litres par jour (une ou plusieurs traites) */
    const dailySum = (rows, key) => { const by = {}; (rows || []).forEach(r => { const v = num(r.data?.[key]); if (v != null) by[r.iso] = Math.round(((by[r.iso] || 0) + v) * 100) / 100; }); return Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([iso, v]) => ({iso, v})); };
    /** 🚶 les promenades (notées et trajets GPS) des 7 derniers jours */
    function walkWeek(rows, gps, today) {
        const from = addDays(today, -6), all = [...(rows || []).map(r => ({iso: r.iso, minutes: num(r.data?.minutes) || 0, km: num(r.data?.km) || 0, gps: false})), ...(gps || []).map(g => ({iso: g.iso, minutes: g.minutes || 0, km: g.km || 0, gps: true}))];
        const week = all.filter(w => w.iso >= from && w.iso <= today);
        return {all: all.sort((a, b) => b.iso.localeCompare(a.iso)), minutes: week.reduce((a, w) => a + w.minutes, 0), km: Math.round(week.reduce((a, w) => a + w.km, 0) * 10) / 10, n: week.length};
    }
    /** 🔒 une ligne de portée pour un export : jamais l'adoptant */
    const pupExport = p => { const o = {...(p || {})}; delete o.adopter; delete o.adopter_hidden; delete o.private; return o; };
    const litterCsv = (pups, q = v => String(v ?? '')) => [['Petit', 'Sexe', 'Couleur', 'Dernier poids (g)', 'Yeux ouverts', 'Sevrage', 'Vaccins', 'Départ'], ...pups.map(p0 => { const p = pupExport(p0), w = (p.weights || []).slice(-1)[0]; return [p.name, p.sex, p.color, w ? w[1] : '', frOf(p.eyes), frOf(p.weaned), (p.vac || []).map(v => `${frOf(v[0])} ${v[1]}`).join(', '), frOf(p.left)]; })].map(r => r.map(q).join(';')).join('\n');
    /** une petite courbe (comme celle du poids de la fiche) */
    function chartSvg(pts0, {label = '', unit = '', color = '#2a7de1', W = 520, H = 140} = {}) {
        const pts = (pts0 || []).filter(p => parseIso(p.iso) && Number.isFinite(p.v)).sort((a, b) => a.iso.localeCompare(b.iso)); if (pts.length < 2) return '';
        const P = 30, t0 = parseIso(pts[0].iso).getTime(), t1 = parseIso(pts[pts.length - 1].iso).getTime(), v0 = Math.min(...pts.map(p => p.v)), v1 = Math.max(...pts.map(p => p.v));
        const X = t => P + (t - t0) / Math.max(1, t1 - t0) * (W - 2 * P), Y = v => H - P - (v - v0) / Math.max(.001, v1 - v0) * (H - 2 * P), e = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
        return `<svg class="ss-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(label)}"><line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="currentColor" stroke-opacity=".25"/><polyline fill="none" stroke="${color}" stroke-width="2.5" points="${pts.map(p => `${X(parseIso(p.iso).getTime()).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>${pts.map(p => `<circle cx="${X(parseIso(p.iso).getTime()).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3.5" fill="${color}"><title>${e(frOf(p.iso))} : ${e(p.v)} ${e(unit)}</title></circle>`).join('')}<text x="${P}" y="${P - 10}" font-size="11" fill="currentColor" opacity=".6">${e(v1)} ${e(unit)}</text><text x="${P}" y="${H - P + 14}" font-size="11" fill="currentColor" opacity=".6">${e(v0)} ${e(unit)}</text></svg>`;
    }
    function barsSvg(vals, labels, {label = '', color = '#e0a106', W = 520, H = 150} = {}) {
        const max = Math.max(1, ...vals), P = 22, bw = (W - 2 * P) / vals.length, e = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
        return `<svg class="ss-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(label)}">${vals.map((v, i) => { const h = (H - 2 * P) * v / max; return `<rect x="${(P + i * bw + 3).toFixed(1)}" y="${(H - P - h).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${h.toFixed(1)}" fill="${color}"><title>${e(labels[i])} : ${v}</title></rect><text x="${(P + i * bw + bw / 2).toFixed(1)}" y="${H - 6}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".7">${e(labels[i])}</text>${v ? `<text x="${(P + i * bw + bw / 2).toFixed(1)}" y="${(H - P - h - 3).toFixed(1)}" font-size="10" text-anchor="middle" fill="currentColor">${v}</text>` : ''}`; }).join('')}</svg>`;
    }
    const wrap = (t, n) => { const out = []; let line = ''; String(t || '').split(/\s+/).filter(Boolean).forEach(w => { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }); if (line) out.push(line); return out; };
    /** 📢 l'affiche A4 (794 × 1123) : tout est écrit par l'utilisateur ; rien n'est envoyé */
    function posterSvg(o, T = s => s) {
        const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
        const W = 794, H = 1123; let y = 760; const lines = [];
        const put = (txt, size, weight = 400, n = 52, color = '#111') => wrap(txt, n).slice(0, 4).forEach(l => { lines.push(`<text x="${W / 2}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="middle" fill="${color}">${e(l)}</text>`); y += size * 1.3; });
        if (o.signs) put(o.signs, 24, 400, 52);
        if (o.chip) put(`${T('N° de puce')} : ${o.chip}`, 22, 700, 60);
        if (o.where) put(o.where, 22, 400, 56);
        y += 8; if (o.contact) put(o.contact, 34, 800, 34, '#b42318');
        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>
            <rect x="0" y="0" width="${W}" height="150" fill="#b42318"/><text x="${W / 2}" y="98" font-size="76" font-weight="900" text-anchor="middle" fill="#fff">${e(o.headline || T('PERDU'))}</text>
            <text x="${W / 2}" y="212" font-size="46" font-weight="800" text-anchor="middle" fill="#111">${e(o.name || '')}</text><text x="${W / 2}" y="252" font-size="22" text-anchor="middle" fill="#444">${e(o.kind || '')}</text>
            <rect x="97" y="280" width="600" height="440" fill="#f2f2f2" stroke="#111" stroke-width="3"/>${o.photo ? `<image x="99" y="282" width="596" height="436" preserveAspectRatio="xMidYMid meet" href="${e(o.photo)}" xlink:href="${e(o.photo)}"/>` : `<text x="${W / 2}" y="510" font-size="120" text-anchor="middle">${e(o.icon || '🐾')}</text>`}
            ${lines.join('')}<text x="${W / 2}" y="${H - 40}" font-size="18" text-anchor="middle" fill="#555">${e(T('Merci de prévenir si vous l’avez vu.'))}</text></svg>`;
    }
    const CORE = {isoOf, addDays, diffDays, toIso, frOf, hash, vacKey, wormKey, foodKey, latestVaccines, vacChanges, HEAT, parts, nextHeat, course, ageParts, humanYears, nextBirthday, foodState, eggsYear, incubDays, dailySum, walkWeek, pupExport, litterCsv, chartSvg, barsSvg, posterSvg, setGestKind: f => { gestKindFn = f; }};
    if (typeof window === 'undefined') { module.exports = CORE; return; }

    /* ═════════════════════════════ L'écran ═════════════════════════════ */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const key of ['personBlocks']) ext[key] = ext[key] || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, K = () => window.LCNDA_SUIVI_PLUS;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const ro = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const today = () => isoOf(new Date());
    const dFr = (iso, long = true) => (ext.suivi?.U?.dateFr ? ext.suivi.U.dateFr(iso, long) : frOf(iso));
    const emptyLine = t => `<p class="muted ss-empty">${esc(t)}</p>`;

    /* ═════════ Réglages (⚙️ Réglages des animaux) ═════════ */
    const SKEY = 'genealogie-suivi-soins';
    const PARTS = [['care', '⏰ Rappels des vaccins et traitements', '✓ on n’oublie plus un vaccin', '✗ un rappel de plus dans la liste'], ['worm', '🪱 Vermifuges et antiparasitaires', '✓ le soin le plus souvent oublié', '✗ —'],
        ['course', '💊 Traitement en cours', '✓ on sait si la prise du matin a été donnée', '✗ —'], ['docs', '📄 Ordonnances et analyses', '✓ tout le dossier au même endroit', '✗ —'], ['food', '🛒 Nourriture et stock', '✓ plus de rupture', '✗ —'],
        ['heat', '🌡 Chaleurs et cycles', '✓ on prévoit', '✗ durées seulement indicatives'], ['litter', '🍼 La portée jour après jour', '✓ le carnet de l’éleveur', '✗ —'], ['eggs', '🥚 Registre de ponte', '✓ simple et parlant', '✗ —'],
        ['milk', '🥛 La traite', '✓ la courbe de lactation', '✗ pour les fermes seulement'], ['bday', '🎂 Anniversaires et âge', '✓ les enfants adorent', '✗ approximatif'], ['walk', '🚶 Journal des promenades', '✓ on voit si le chien sort assez', '✗ —'],
        ['edu', '🎓 Éducation', '✓ les progrès se voient', '✗ —'], ['sitter', '🐕 La fiche pour celui qui garde', '✓ partir tranquille en vacances', '✗ —'], ['lost', '📢 L’affiche « Animal perdu »', '✓ prête en une minute', '✗ rien n’est posté par l’app']];
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (_) { v = {}; }
        const n = (x, d, a, b) => { const k = Number(x); return Number.isFinite(k) && k >= a && k <= b ? Math.round(k) : d; };
        return {off: (Array.isArray(v.off) ? v.off : []).filter(k => PARTS.some(p => p[0] === k)), auto: v.auto !== false, wormDays: n(v.wormDays, 90, 7, 730), foodAlert: n(v.foodAlert, 5, 0, 60), walkGoal: n(v.walkGoal, 60, 0, 600), human: v.human !== false};
    }
    const savePrefs = p => { try { localStorage.setItem(SKEY, JSON.stringify(p)); } catch (_) { toast(T('Réglages trop lourds pour être gardés.'), 'error'); } };
    const on = (pt, k) => pt[k] && !prefs().off.includes(k);

    /* ═════════ Lire, écrire ═════════ */
    const PETS = new Map(), cache = new Map();
    const load = id => { if (!cache.has(id)) cache.set(id, api('suivi_soins', {op: 'animal', id}).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
    const post = (op, body) => api('suivi_soins_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const remind = (key, due, title, notes = '') => api('suivi_write', {}, {method: 'POST', body: due ? {op: 'remind_set', key, due, title, notes} : {op: 'remind_clear', key}}).then(r => r?.result ?? r);
    const save = (kind, petId, date, data, extra = {}) => post('save', {kind, pet_id: petId, date, data, ...extra});
    function refresh(id) { cache.delete(Number(id)); document.querySelectorAll(`[data-ss-fill][data-ss-id="${Number(id)}"]`).forEach(h => { h.removeAttribute('data-ss-done'); h.dataset.ssKeep = '1'; }); queueFill(); }
    const reloadFiche = () => { const st = A().state; cache.clear(); if (st.module === 'personnes' && st.currentPersonId) A().selectPerson(st.currentPersonId, false); };
    async function delRow(row, label) {
        await post('delete', {id: row.id}); refresh(row.pet_id);
        A().undoToast(label, {undo: async () => { await post('restore', {id: row.id}); refresh(row.pet_id); }});
    }
    async function editPet(id, fn) {
        const pet = await api('pet', {id}); const data = JSON.parse(JSON.stringify(pet.data || {}));
        if ((await fn(data, pet)) === false) return null;
        await api('save_pet', {}, {method: 'POST', body: {id, data}}); return data;
    }

    /* ═════════ Une petite fenêtre de saisie ═════════ */
    const mediaThumbs = (ids, media) => (ids || []).map(id => media?.[id]).filter(Boolean).map(m => `<button type="button" class="ss-thumb" data-ss-media-open="${Number(m.id)}" title="${esc(m.title)}">${A().mediaThumbHtml(m)}</button>`).join('');
    function fieldHtml(f) {
        const v = f.value ?? '', name = esc(f.k);
        if (f.type === 'html') return f.html;
        if (f.type === 'select') return `<label${f.wide ? ' class="ss-wide"' : ''}>${esc(f.label)}<select name="${name}">${f.opts.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
        if (f.type === 'textarea') return `<label class="ss-wide">${esc(f.label)}<textarea name="${name}" rows="${f.rows || 3}"${f.hint ? ` placeholder="${esc(f.hint)}"` : ''}>${esc(v)}</textarea></label>`;
        if (f.type === 'check') return `<label class="checkbox-line ss-wide"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
        if (f.type === 'media') return `<div class="ss-wide ss-mediaf" data-ss-mf="${name}" data-ids="${esc((v || []).join(','))}"><span>${esc(f.label)}</span><span class="ss-mf-list" data-ss-mf-list>${(v || []).length ? esc(T('{n} déjà joint(s)', {n: v.length})) : ''}</span><button type="button" class="button small secondary" data-ss-mf-pick>📎 ${esc(T('Joindre un média ou un fichier…'))}</button></div>`;
        return `<label${f.wide ? ' class="ss-wide"' : ''}>${esc(f.label)}<input name="${name}" type="${f.type || 'text'}" value="${esc(v)}"${f.unit ? ` data-unit="${esc(f.unit)}"` : ''}${f.type === 'number' ? ` inputmode="decimal" step="${f.step || 'any'}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}${f.max != null ? ` max="${f.max}"` : ''}${f.req ? ' required' : ''}${f.hint ? ` placeholder="${esc(f.hint)}"` : ''}${f.max0 ? ` maxlength="${f.max0}"` : ''}></label>`;
    }
    function readForm(form, fields) {
        const v = {};
        fields.forEach(f => {
            if (!f.k || f.type === 'html') return;
            if (f.type === 'media') { v[f.k] = String(form.querySelector(`[data-ss-mf="${f.k}"]`)?.dataset.ids || '').split(',').map(Number).filter(Boolean); return; }
            const el = form.elements[f.k]; if (!el) return;
            v[f.k] = f.type === 'check' ? !!el.checked : f.type === 'number' ? num(el.value) : String(el.value || '').trim();
        });
        return v;
    }
    function formDialog({title, fields, intro = '', onSubmit, submitLabel, after = ''}) {
        return ext.openDialog({eyebrow: T('🐾 SUIVI DES ANIMAUX'), title, submitLabel, body: `${intro ? `<p class="muted">${intro}</p>` : ''}<div class="ss-form">${fields.map(fieldHtml).join('')}</div>${after}`,
            onSubmit: async form => onSubmit(readForm(form, fields), form),
            onOpen: dlg => dlg.addEventListener('click', async e => {
                const b = e.target.closest('[data-ss-mf-pick]'); if (!b) return; e.preventDefault();
                const box = b.closest('[data-ss-mf]'), P = window.LCNDA_PICKER; if (!P?.openMediaPicker) return toast(T('Les médias ne sont pas disponibles ici.'), 'error');
                const r = await P.openMediaPicker({types: ['image', 'document'], multiple: true, title: T('📎 Joindre l’ordonnance ou le résultat')}); if (!r) return;
                const ids = [...new Set([...String(box.dataset.ids || '').split(',').map(Number).filter(Boolean), ...(Array.isArray(r) ? r : [r]).map(x => Number(x.id)).filter(Boolean)])];
                box.dataset.ids = ids.join(','); box.querySelector('[data-ss-mf-list]').textContent = T('{n} joint(s)', {n: ids.length});
            })});
    }
    const sec = (k, title, body, acts = '') => `<section class="ss-sec" data-ss-sec="${k}"><div class="ss-sec-head"><h4>${title}</h4>${acts && !ro() ? `<div class="ss-acts">${acts}</div>` : ''}</div>${body}</section>`;
    const btn = (label, attrs, cls = 'secondary') => `<button type="button" class="button small ${cls}" ${attrs}>${esc(label)}</button>`;
    const delBtn = (id, what) => (ro() ? '' : `<button type="button" class="icon-button small ss-del" data-ss-del="${Number(id)}" data-ss-what="${esc(what)}" title="${esc(T('Supprimer'))}" aria-label="${esc(T('Supprimer'))}">🗑</button>`);
    const li = (when, html, id = 0, what = '') => `<li class="ss-li"><span class="ss-when">${esc(when)}</span><span class="ss-what">${html}</span>${id ? delBtn(id, what) : ''}</li>`;
    const layouts = new Map();
    const layoutBtn = (key, f) => { if (!ext.suiviPlus?.toLayout) return ''; layouts.set(key, f); return `<button type="button" class="link-button ss-layout" data-ss-layout="${esc(key)}">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`; };
    const svgDoc = (inner, W = 520, H = 150) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" font-family="Arial, Helvetica, sans-serif" color="#111"><rect width="${W}" height="${H}" fill="#fff"/>${inner.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;

    /* ═════════ Les trois blocs de la fiche ═════════ */
    const BLOCKS = {care: ['🩺', 'Soins', ['care', 'worm', 'course', 'docs', 'food']], repro: ['🐣', 'Reproduction', ['heat', 'litter', 'eggs', 'milk']], daily: ['🏡', 'Tous les jours', ['bday', 'walk', 'edu', 'sitter', 'lost']]};
    const petOf = a => ({...(a.data || {}), taxon_label: a.suivi?.taxon || a.data?.taxon_label || ''});
    /** la place d'une partie : null si elle n'a rien à montrer pour cette espèce, sinon son contenu (rempli ensuite) */
    function holderOf(b, detail) {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a) return null;
        const pt = parts(petOf(a)); if (!BLOCKS[b][2].some(k => on(pt, k))) return null;
        PETS.set(Number(a.id), a);
        return `<div class="ss-holder" data-ss-fill="${b}" data-ss-id="${Number(a.id)}"><p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p></div>`;
    }
    /* 🩺 « Soins » est une partie du bloc « 🩺 Santé » ; l'ordre et les blocs cachés choisis sont gardés (clé « animal_care ») */
    const layoutOf = detail => A().personBlockSettings?.(Number(detail.person?.id) || 0, 'animal') || {hidden: [], order: []};
    ext.suiviSoins = ext.suiviSoins || {};
    ext.suiviSoins.carePart = detail => {
        const s = layoutOf(detail), body = s.hidden.includes('animal_care') ? null : holderOf('care', detail);
        if (!body) return {html: '', first: false};
        const at = s.order.indexOf('animal_care');
        return {first: at >= 0 && at < s.order.indexOf('animal_health'),
            html: `<div class="ss-carepart" data-ss-part="animal_care"><div class="ss-carepart-head"><h4>🩺 ${esc(T('Soins'))}</h4>${ro() || !ext.ficheBlocs ? '' : `<button type="button" class="link-button" data-ss-hide-part>👁 ${esc(T('Ne plus l’afficher'))}</button>`}</div>${body}</div>`};
    };
    document.addEventListener('click', e => { if (!e.target.closest?.('[data-ss-hide-part]')) return; e.preventDefault(); ext.ficheBlocs?.askHide('animal_care'); });
    Object.entries(BLOCKS).forEach(([b, [icon, label]]) => {
        ext.personBlocks['animal_' + b] = (index, detail) => {
            // « Soins » seul seulement si le bloc « Santé » est caché : rien ne disparaît
            if (b === 'care' && !layoutOf(detail).hidden.includes('animal_health')) return '';
            const body = holderOf(b, detail);
            return body ? A().card(index, `${icon} ${T(label)}`, '', body, 'span-12') : '';
        };
    });
    const FILL = {};
    let fillTimer = 0;
    function queueFill() { if (fillTimer) return; fillTimer = requestAnimationFrame(() => { fillTimer = 0; const fresh = new Set(); document.querySelectorAll('[data-ss-fill]:not([data-ss-done])').forEach(h => { if (!h.isConnected) return; h.dataset.ssDone = '1'; const pid = Number(h.dataset.ssId); if (!h.dataset.ssKeep && !fresh.has(pid)) { fresh.add(pid); cache.delete(pid); } h.removeAttribute('data-ss-keep'); const f = FILL[h.dataset.ssFill]; if (f) Promise.resolve().then(() => f(h)).catch(e => { console.error(e); h.innerHTML = emptyLine(T('Ce bloc n’a pas pu être dessiné : {err}', {err: e.message || 'erreur'})); }); }); }); }
    new MutationObserver(() => { queueFill(); dressHealthWidgets(); }).observe(document.documentElement, {childList: true, subtree: true});
    async function ctx(h) {
        const id = Number(h.dataset.ssId), a = PETS.get(id) || await api('pet', {id}).then(p => ({id, data: p.data, title: p.title, media: p.media || [], offspring: p.offspring || []}));
        const R = await load(id); const rows = k => R.rows.filter(r => r.kind === k);
        return {id, a, d: a.data || {}, R, rows, pt: parts(petOf(a)), tdy: today()};
    }
    FILL.care = async h => { const c = await ctx(h); h.innerHTML = ['care', 'worm', 'course', 'docs', 'food'].filter(k => on(c.pt, k)).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.')); };
    FILL.repro = async h => { const c = await ctx(h); h.innerHTML = ['heat', 'litter', 'eggs', 'milk'].filter(k => on(c.pt, k)).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.')); };
    FILL.daily = async h => { const c = await ctx(h); h.innerHTML = ['bday', 'walk', 'edu', 'sitter', 'lost'].filter(k => on(c.pt, k)).map(k => DRAW[k](c)).join('') || emptyLine(T('Rien à montrer pour cet animal.')); };

    const DRAW = {};
    /* ── ⏰ 1 · les rappels des vaccins et traitements ── */
    DRAW.care = ({id, d, R, tdy}) => {
        const vs = latestVaccines(d.vaccines).filter(v => v.nextIso);
        const free = vs.filter(v => !R.reminders[vacKey(id, v.name)]);
        const body = vs.length ? `${free.length && !ro() ? `<div class="ss-notice"><span>${esc(T('{n} date(s) de rappel écrite(s) dans la fiche ne sont pas encore dans ⏰ Rappels.', {n: free.length}))}</span>${btn(T('⏰ Les mettre dans Rappels'), `data-ss-vac-all="${id}"`, 'primary')}</div>` : ''}
            <ul class="ss-list">${vs.map(v => { const r = R.reminders[vacKey(id, v.name)], late = v.nextIso < tdy; return li(dFr(v.nextIso, false), `💉 <b>${esc(v.name)}</b> ${v.iso ? `<small class="muted">${esc(T('fait le {dt}', {dt: dFr(v.iso, false)}))}</small>` : ''} ${late ? `<span class="ss-badge is-late">${esc(T('en retard'))}</span>` : ''}
                ${r ? `<span class="ss-badge is-ok">${esc(r.done ? T('✓ rappel fait') : T('🔔 dans ⏰ Rappels'))}</span>` : ro() ? '' : btn(T('⏰ Mettre dans Rappels'), `data-ss-vac-one="${id}" data-ss-vac="${esc(hash(v.name))}"`)} ${ro() ? '' : btn(T('✓ Fait'), `data-ss-vac-done="${id}" data-ss-vac="${esc(hash(v.name))}"`)}`); }).join('')}</ul>`
            : emptyLine(T('Écris une date « Rappel le » à un vaccin ou un traitement (✎ de la Santé) : un vrai rappel arrive dans ⏰ Rappels et l’agenda.'));
        return sec('care', `⏰ ${esc(T('Rappels des vaccins et traitements'))}`, body);
    };
    /* ── 🪱 2 · vermifuges et antiparasitaires ── */
    const WTYPE = () => [['v', T('🪱 Vermifuge')], ['a', T('🐜 Antiparasitaire (puces, tiques)')]];
    DRAW.worm = ({id, R, rows, tdy}) => {
        const all = rows('worm').sort((a, b) => b.iso.localeCompare(a.iso));
        const lasts = WTYPE().map(([t, l]) => { const r = all.find(x => (x.data.type || 'v') === t); if (!r) return ''; const next = addDays(r.iso, Number(r.data.every) || prefs().wormDays), rem = R.reminders[wormKey(id, t)];
            return `<p class="ss-next"><b>${esc(l)}</b> · ${esc(T('prochain le {dt}', {dt: dFr(next)}))}${next < tdy ? ` <span class="ss-badge is-late">${esc(T('en retard'))}</span>` : ''}${rem ? ` <span class="ss-badge is-ok">${esc(T('🔔 dans ⏰ Rappels'))}</span>` : ''}</p>`; }).join('');
        return sec('worm', `🪱 ${esc(T('Vermifuges et antiparasitaires'))}`, `${lasts}${all.length ? `<ul class="ss-list">${all.slice(0, 6).map(r => li(dFr(r.iso, false), `${esc(r.data.product || T('Sans nom'))}${r.data.weight ? ` <small class="muted">· ${esc(T('{w} kg ce jour-là', {w: r.data.weight}))}</small>` : ''}${mediaThumbs(r.data.media, R.media)}`, r.id, T('Dose supprimée.'))).join('')}</ul>` : emptyLine(T('Aucune dose notée. Le rythme (tous les 3 mois, chaque année…) calcule la prochaine date et crée le rappel.'))}`,
            btn(T('＋ Dose donnée'), `data-ss-add="worm" data-ss-pet="${id}"`));
    };
    /* ── 💊 3 · traitement en cours ── */
    function courseHtml(r, tdy, withName = false) {
        const c = course(r.data, tdy), byDay = {};
        c.slots.forEach(s => { const [iso] = s.split('#'); (byDay[iso] = byDay[iso] || []).push(s); });
        return `<div class="ss-course${c.active ? '' : ' is-done'}"><p><b>💊 ${esc(r.data.name || T('Traitement'))}</b>${withName ? ` · ${esc(withName)}` : ''} <small class="muted">${esc(T('{p} prise(s) par jour pendant {d} jours', {p: c.per, d: c.days}))}</small></p>
            <p class="ss-course-sum">${c.left ? esc(T('Reste {n} prise(s) · fin le {dt}', {n: c.left, dt: dFr(c.end)})) : esc(T('✓ Terminé le {dt}', {dt: dFr(c.end)}))}</p>
            <div class="ss-doses">${Object.entries(byDay).map(([iso, ss]) => `<div class="ss-day${iso === tdy ? ' is-today' : ''}"><small>${esc(dFr(iso, false).replace(/ \d{4}$/, ''))}</small>${ss.map(s => `<label class="ss-dose" title="${esc(T('Prise {k}', {k: s.split('#')[1]}))}"><input type="checkbox" data-ss-dose="${r.id}" data-ss-pet="${r.pet_id}" value="${esc(s)}" ${c.done.has(s) ? 'checked' : ''} ${ro() ? 'disabled' : ''} aria-label="${esc(T('{dt}, prise {k}', {dt: frOf(iso), k: s.split('#')[1]}))}"></label>`).join('')}</div>`).join('')}</div>
            ${r.data.note ? `<p class="muted">${esc(r.data.note)}</p>` : ''}</div>`;
    }
    DRAW.course = ({id, R, rows, tdy}) => {
        const all = rows('course').sort((a, b) => b.iso.localeCompare(a.iso)), act = all.filter(r => course(r.data, tdy).active), past = all.filter(r => !act.includes(r));
        return sec('course', `💊 ${esc(T('Traitement en cours'))}`, `${act.map(r => `${courseHtml(r, tdy)}${mediaThumbs(r.data.media, R.media)}${ro() ? '' : `<p class="ss-row-acts">${btn(T('■ Arrêter'), `data-ss-stop="${r.id}" data-ss-pet="${id}"`)}${delBtn(r.id, T('Traitement supprimé.'))}</p>`}`).join('') || emptyLine(T('Aucun traitement en cours.'))}
            ${past.length ? `<details class="ss-more"><summary>${esc(T('Traitements terminés ({n})', {n: past.length}))}</summary><ul class="ss-list">${past.map(r => li(dFr(r.iso, false), esc(r.data.name || ''), r.id, T('Traitement supprimé.'))).join('')}</ul></details>` : ''}`,
            btn(T('＋ Traitement'), `data-ss-add="course" data-ss-pet="${id}"`));
    };
    /* ── 📄 4 · ordonnances et analyses ── */
    DRAW.docs = ({id, R, rows}) => {
        const docs = rows('doc').sort((a, b) => b.iso.localeCompare(a.iso)), labs = rows('lab'), by = Object.create(null);
        labs.forEach(r => { const k = String(r.data.name || '').trim(); if (k) (by[k] = by[k] || []).push(r); });
        const labHtml = Object.entries(by).map(([name, rs]) => { const s = rs.sort((a, b) => a.iso.localeCompare(b.iso)), last = s[s.length - 1], unit = last.data.unit || '', pts = s.map(r => ({iso: r.iso, v: num(r.data.value)})).filter(p => p.v != null);
            const svg = chartSvg(pts, {label: name, unit, color: '#7048e8'});
            return `<div class="ss-lab"><p><b>🧪 ${esc(name)}</b> : ${esc(last.data.value ?? '')} ${esc(unit)} <small class="muted">${esc(T('le {dt}', {dt: dFr(last.iso, false)}))}${s.length > 1 ? ' · ' + esc(T('{n} mesures', {n: s.length})) : ''}</small></p>${svg}${svg ? layoutBtn(`lab-${id}-${hash(name)}`, () => [svgDoc(svg), `🧪 ${name}`, `${PETS.get(id)?.title || ''}`]) : ''}
                <ul class="ss-list is-small">${s.slice(-4).reverse().map(r => li(dFr(r.iso, false), `${esc(r.data.value ?? '')} ${esc(r.data.unit || '')}${mediaThumbs(r.data.media, R.media)}`, r.id, T('Analyse supprimée.'))).join('')}</ul></div>`; }).join('');
        return sec('docs', `📄 ${esc(T('Ordonnances et analyses'))}`, `${docs.length ? `<ul class="ss-list">${docs.map(r => li(dFr(r.iso, false), `${esc(r.data.title || T('Document'))}${r.data.about ? ` <small class="muted">· ${esc(r.data.about)}</small>` : ''}${mediaThumbs(r.data.media, R.media)}`, r.id, T('Document retiré.'))).join('')}</ul>` : ''}${labHtml}${!docs.length && !labHtml ? emptyLine(T('Joins l’ordonnance ou le résultat (photo, PDF) à un soin ; une analyse chiffrée devient une petite courbe.')) : ''}`,
            `${btn(T('＋ Ordonnance ou document'), `data-ss-add="doc" data-ss-pet="${id}"`)}${btn(T('＋ Analyse'), `data-ss-add="lab" data-ss-pet="${id}"`)}`);
    };
    /* ── 🛒 12 · nourriture et stock ── */
    DRAW.food = ({id, rows, tdy}) => {
        const all = rows('food').sort((a, b) => b.iso.localeCompare(a.iso)), cur = all.filter(r => !r.data.done), past = all.filter(r => r.data.done);
        const a = prefs().foodAlert;
        return sec('food', `🛒 ${esc(T('Nourriture et stock'))}`, `${cur.length ? `<ul class="ss-list">${cur.map(r => { const s = foodState({...r.data, opened: r.iso}, tdy, a);
            return li(dFr(r.iso, false), `<b>${esc(r.data.name || T('Nourriture'))}</b> ${s.end ? `<small class="muted">${esc(T('environ {n} jours · vide vers le {dt}', {n: s.days, dt: dFr(s.end, false)}))}</small>` : ''} ${s.soon ? `<span class="ss-badge is-late">${esc(s.left < 0 ? T('sans doute vide') : T('bientôt vide'))}</span>` : ''}${r.data.price ? ` <small class="muted">· ${esc(String(r.data.price).replace('.', ','))} €</small>` : ''} ${ro() ? '' : btn(T('✓ Fini'), `data-ss-food-done="${r.id}" data-ss-pet="${id}"`)}`, r.id, T('Sac retiré.')); }).join('')}</ul>` : emptyLine(T('Le sac entamé le…, il dure environ… : l’app prévient quand racheter, et le prix va dans les 💶 dépenses.'))}
            ${past.length ? `<details class="ss-more"><summary>${esc(T('Sacs finis ({n})', {n: past.length}))}</summary><ul class="ss-list">${past.slice(0, 12).map(r => li(dFr(r.iso, false), `${esc(r.data.name || '')} → ${esc(dFr(r.data.done, false))}`, r.id, T('Sac retiré.'))).join('')}</ul></details>` : ''}`,
            btn(T('＋ Sac entamé'), `data-ss-add="food" data-ss-pet="${id}"`));
    };
    /* ── 🌡 5 · chaleurs et cycles ── */
    DRAW.heat = ({id, d, rows, pt, tdy}) => {
        const all = rows('heat').sort((a, b) => a.iso.localeCompare(b.iso)), nx = nextHeat(all.map(r => r.iso), pt.heatKind), h = HEAT[pt.heatKind];
        const pend = K()?.pendingSaillie ? K().pendingSaillie(d.events || []) : null;
        return sec('heat', `🌡 ${esc(T('Chaleurs et cycles'))}`, `${nx ? `<p class="ss-next"><b>${esc(T('Prochaine chaleur vers le {dt}', {dt: dFr(nx.iso)}))}</b> <span class="ss-badge">${esc(nx.basis === 'mine' ? T('d’après ses cycles') : T('indicatif'))}</span></p>` : ''}
            <p class="muted ss-small">${esc(T('Durées indicatives pour l’espèce : une chaleur tous les {c} jours environ, qui dure environ {l} jour(s). Chaque animal est différent.', {c: h?.[0] || '?', l: h?.[1] || '?'}))}</p>
            ${pend ? `<p>🐣 ${esc(T('Saillie du {dt} : la naissance prévue est en haut de la fiche.', {dt: dFr(pend.iso, false)}))}</p>` : ''}
            ${all.length ? `<ul class="ss-list">${all.slice().reverse().slice(0, 8).map(r => li(dFr(r.iso, false), `${r.data.end ? esc(T('jusqu’au {dt}', {dt: dFr(r.data.end, false)})) : ''}${r.data.note ? ` <small class="muted">${esc(r.data.note)}</small>` : ''}`, r.id, T('Chaleur supprimée.'))).join('')}</ul>` : emptyLine(T('Note le premier jour des chaleurs : la suivante est prévue.'))}`,
            `${btn(T('＋ Chaleur'), `data-ss-add="heat" data-ss-pet="${id}"`)}${ext.suiviPlus?.saillieDialog ? btn(T('🐣 Saillie…'), `data-ss-saillie="${id}"`) : ''}`);
    };
    /* ── 🍼 6 · la portée jour après jour ── */
    function litters(c) {
        const kids = (c.a.offspring || []).filter(k => k.birth_date), pups = c.rows('pup'), out = {};
        kids.forEach(k => { const iso = toIso(k.birth_date); if (!iso) return; (out[iso] = out[iso] || []).push({kid: k, row: pups.find(r => Number(r.data.kid_id) === Number(k.id)) || null}); });
        pups.filter(r => !r.data.kid_id || !kids.some(k => Number(k.id) === Number(r.data.kid_id))).forEach(r => (out[r.iso] = out[r.iso] || []).push({kid: null, row: r}));
        return Object.entries(out).sort((a, b) => b[0].localeCompare(a[0]));
    }
    const pupName = p => p.row?.data?.name || p.kid?.title || T('Petit', {ctx: 'young-one'});
    DRAW.litter = c => {
        const L = litters(c);
        const body = L.map(([iso, ps]) => `<div class="ss-litter"><h5>${esc(T('Portée du {dt}', {dt: dFr(iso)}))} <small class="muted">${esc(T('{n} petit(s)', {n: ps.length}))} · ${esc(T('{n} jours', {n: diffDays(iso, c.tdy)}))}</small></h5>
            <div class="data-table-wrap"><table class="data-table ss-table"><thead><tr><th>${esc(T('Petit', {ctx: 'young-one'}))}</th><th>${esc(T('Poids'))}</th><th>${esc(T('Yeux'))}</th><th>${esc(T('Sevrage'))}</th><th>${esc(T('Vaccins'))}</th><th>${esc(T('Départ'))}</th>${ro() ? '' : '<th></th>'}</tr></thead><tbody>
            ${ps.map(p => { const x = p.row?.data || {}, w = (x.weights || []).slice(-2), last = w[w.length - 1], prev = w.length > 1 ? w[0] : null;
                return `<tr><td><b>${esc(pupName(p))}</b>${p.kid ? ' 🔗' : ''}${x.color ? ` <small class="muted">${esc(x.color)}</small>` : ''}</td><td>${last ? `${esc(last[1])} g${prev ? ` <small class="${last[1] >= prev[1] ? 'ss-up' : 'ss-down'}">${last[1] >= prev[1] ? '▲' : '▼'} ${esc(Math.abs(last[1] - prev[1]))}</small>` : ''}` : '—'}</td><td>${esc(x.eyes ? dFr(x.eyes, false) : '—')}</td><td>${esc(x.weaned ? dFr(x.weaned, false) : '—')}</td><td>${esc((x.vac || []).length || '—')}</td>
                    <td>${esc(x.left ? dFr(x.left, false) : '—')}${p.row?.adopter ? ` <span class="ss-priv" title="${esc(T('Privé : jamais exporté, caché aux invités et en consultation'))}">🔒 ${esc(p.row.adopter)}</span>` : ''}</td>${ro() ? '' : `<td>${btn('✎', `data-ss-pup="${p.row ? p.row.id : 0}" data-ss-kid="${p.kid ? p.kid.id : 0}" data-ss-litter="${iso}" data-ss-pet="${c.id}" aria-label="${esc(T('Modifier'))}"`)}</td>`}</tr>`; }).join('')}</tbody></table></div>
            ${ro() ? '' : `<p class="ss-row-acts">${btn(T('⚖ Pesée de la portée'), `data-ss-weigh="${iso}" data-ss-pet="${c.id}"`)}${btn(T('＋ Petit'), `data-ss-pup="0" data-ss-kid="0" data-ss-litter="${iso}" data-ss-pet="${c.id}"`)}${btn(T('⤓ Tableau (CSV)'), `data-ss-litter-csv="${iso}" data-ss-pet="${c.id}"`)}</p>`}</div>`).join('');
        return sec('litter', `🍼 ${esc(T('La portée jour après jour'))}`, `${body || emptyLine(T('Les pesées des petits, les yeux ouverts, le sevrage, les vaccins, puis le départ de chacun.'))}<p class="muted ss-small">🔒 ${esc(T('Le nom de l’adoptant reste privé : jamais exporté, ni dans un colis ; caché aux invités et en consultation.'))}</p>`,
            btn(T('＋ Portée'), `data-ss-pup="0" data-ss-kid="0" data-ss-litter="" data-ss-pet="${c.id}"`));
    };
    /* ── 🥚 7 · registre de ponte ── */
    const MONTHS = () => [T('janv.'), T('févr.'), T('mars'), T('avr.'), T('mai'), T('juin'), T('juil.'), T('août'), T('sept.'), T('oct.'), T('nov.'), T('déc.')];
    DRAW.eggs = ({id, d, rows, tdy}) => {
        const eggs = rows('egg'), y = tdy.slice(0, 4), Y = eggsYear(eggs, y), svg = Y.total ? barsSvg(Y.months, MONTHS(), {label: T('Œufs par mois')}) : '';
        const broods = rows('brood').sort((a, b) => b.iso.localeCompare(a.iso)), todayN = eggs.filter(r => r.iso === tdy).reduce((s, r) => s + (num(r.data.n) || 0), 0);
        return sec('eggs', `🥚 ${esc(T('Registre de ponte'))}`, `${ro() ? '' : `<div class="ss-quick"><label>${esc(T('Œufs du jour'))}<input type="number" min="0" max="500" inputmode="numeric" data-ss-egg-n="${id}" value=""></label><input type="date" data-ss-egg-d="${id}" value="${tdy}" aria-label="${esc(T('Date'))}">${btn(T('＋ Noter'), `data-ss-egg-add="${id}"`, 'primary')}</div>`}
            <p>${esc(T('Aujourd’hui : {n}', {n: todayN}))} · ${esc(T('{y} : {n} œufs en {d} jours notés (moyenne {a} par jour)', {y, n: Y.total, d: Y.days, a: String(Y.avg).replace('.', ',')}))}</p>${svg}${svg ? layoutBtn(`eggs-${id}`, () => [svgDoc(svg), T('🥚 Les œufs de {y}', {y}), PETS.get(id)?.title || '']) : ''}
            ${eggs.length ? `<details class="ss-more"><summary>${esc(T('Les derniers jours'))}</summary><ul class="ss-list is-small">${eggs.slice().sort((a, b) => b.iso.localeCompare(a.iso)).slice(0, 14).map(r => li(dFr(r.iso, false), esc(T('{n} œuf(s)', {n: r.data.n ?? 0})), r.id, T('Ponte supprimée.'))).join('')}</ul></details>` : ''}
            <h5>🐣 ${esc(T('Couvaison'))}</h5>${broods.length ? `<ul class="ss-list">${broods.map(r => { const due = addDays(r.iso, incubDays(`${d.breed || ''} ${r.data.kind || ''}`)); return li(dFr(r.iso, false), `${esc(T('{n} œuf(s) couvés', {n: r.data.eggs ?? '?'}))} · ${r.data.hatched != null && r.data.hatched !== '' ? esc(T('{n} éclos', {n: r.data.hatched})) : esc(T('éclosion vers le {dt} (indicatif)', {dt: dFr(due, false)}))} ${ro() ? '' : btn('✎', `data-ss-edit="${r.id}" data-ss-pet="${id}" aria-label="${esc(T('Modifier'))}"`)}`, r.id, T('Couvaison supprimée.')); }).join('')}</ul>` : emptyLine(T('Aucune couvaison en cours.'))}`,
            btn(T('＋ Couvaison'), `data-ss-add="brood" data-ss-pet="${id}"`));
    };
    /* ── 🥛 8 · la traite ── */
    DRAW.milk = ({id, rows, tdy}) => {
        const all = rows('milk'), pts = dailySum(all, 'liters'), svg = chartSvg(pts, {label: T('Courbe de lactation'), unit: 'L', color: '#0b7285'});
        const week = pts.filter(p => p.iso >= addDays(tdy, -6)), tot = Math.round(pts.reduce((s, p) => s + p.v, 0) * 10) / 10;
        return sec('milk', `🥛 ${esc(T('La traite'))}`, `${ro() ? '' : `<div class="ss-quick"><label>${esc(T('Litres'))}<input type="number" min="0" max="200" step="0.1" inputmode="decimal" data-ss-milk-l="${id}"></label><select data-ss-milk-m="${id}" aria-label="${esc(T('Moment'))}"><option value="matin">${esc(T('matin'))}</option><option value="soir">${esc(T('soir'))}</option><option value="">${esc(T('la journée'))}</option></select><input type="date" data-ss-milk-d="${id}" value="${tdy}" aria-label="${esc(T('Date'))}">${btn(T('＋ Noter'), `data-ss-milk-add="${id}"`, 'primary')}</div>`}
            ${pts.length ? `<p>${esc(T('7 derniers jours : {l} L ({a} L par jour)', {l: String(Math.round(week.reduce((s, p) => s + p.v, 0) * 10) / 10).replace('.', ','), a: String(week.length ? Math.round(week.reduce((s, p) => s + p.v, 0) / week.length * 10) / 10 : 0).replace('.', ',')}))} · ${esc(T('en tout : {l} L', {l: String(tot).replace('.', ',')}))}</p>` : emptyLine(T('Les litres par jour : la courbe de lactation se dessine toute seule.'))}${svg}${svg ? layoutBtn(`milk-${id}`, () => [svgDoc(svg), T('🥛 Courbe de lactation'), PETS.get(id)?.title || '']) : ''}
            ${all.length ? `<details class="ss-more"><summary>${esc(T('Les dernières traites'))}</summary><ul class="ss-list is-small">${all.slice().sort((a, b) => b.iso.localeCompare(a.iso)).slice(0, 14).map(r => li(dFr(r.iso, false), `${esc(String(r.data.liters ?? '').replace('.', ','))} L ${r.data.moment ? `<small class="muted">${esc(T(r.data.moment))}</small>` : ''}`, r.id, T('Traite supprimée.'))).join('')}</ul></details>` : ''}`);
    };
    /* ── 🎂 13 · anniversaires et âge ── */
    DRAW.bday = ({d, pt, tdy}) => {
        const b = toIso(d.birth_date), dead = d.deceased || d.death_date;
        if (!b) return sec('bday', `🎂 ${esc(T('Anniversaires et âge'))}`, emptyLine(T('Écris sa date de naissance complète (jour, mois, année) : l’âge exact et l’anniversaire dans l’agenda.')));
        const end = dead ? toIso(d.death_date) || tdy : tdy, ag = ageParts(b, end), nb = dead ? null : nextBirthday(b, tdy), hy = prefs().human && pt.human && ag ? humanYears(d.species, ag.years) : null;
        const ageTxt = ag ? [ag.y ? T('{n} an(s)', {n: ag.y}) : '', ag.m ? T('{n} mois', {n: ag.m}) : '', T('{n} jour(s)', {n: ag.d})].filter(Boolean).join(', ') : '';
        return sec('bday', `🎂 ${esc(T('Anniversaires et âge'))}`, `<p class="sp-big"><b>${esc(ageTxt)}</b>${dead ? ` <small class="muted">${esc(T('à sa mort'))}</small>` : ''}</p>
            ${nb ? `<p>🎂 ${esc(nb.days ? T('Anniversaire dans {n} jour(s) : {a} an(s) le {dt}.', {n: nb.days, a: nb.age, dt: dFr(nb.iso)}) : T('C’est son anniversaire aujourd’hui : {a} an(s) !', {a: nb.age}))} <small class="muted">${esc(T('Aussi dans 🗓️ Mon agenda.'))}</small></p>` : ''}
            ${hy ? `<p>${esc(hy.lo === hy.hi ? T('En années humaines : environ {a} ans.', {a: hy.lo}) : T('En années humaines : environ {a} à {b} ans.', {a: hy.lo, b: hy.hi}))} <span class="ss-badge">${esc(T('approximatif'))}</span></p>
                <details class="ss-more"><summary>${esc(T('Comment c’est calculé ?'))}</summary><p class="muted ss-small">${esc(d.species === 'chat' ? T('Chat : 15 ans la première année, 24 ans à deux ans, puis 4 ans par année. Ce sont des repères vétérinaires courants, pas une mesure.') : T('Chien : 15 ans la première année, 24 ans à deux ans, puis de 4 à 6 ans par année : les grands chiens vieillissent plus vite que les petits. La formule « par taille » est connue mais discutée, et la taille adulte n’est pas toujours sûre : on donne donc une fourchette, pas un chiffre précis.'))}</p></details>` : ''}`);
    };
    /* ── 🚶 9 · journal des promenades ── */
    DRAW.walk = ({id, R, rows, tdy}) => {
        const W = walkWeek(rows('walk'), R.gps, tdy), goal = prefs().walkGoal * 7, pc = goal ? Math.min(100, Math.round(W.minutes / goal * 100)) : 0;
        return sec('walk', `🚶 ${esc(T('Journal des promenades'))}`, `<p><b>${esc(T('7 derniers jours : {m} min, {k} km, {n} sortie(s)', {m: W.minutes, k: String(W.km).replace('.', ','), n: W.n}))}</b></p>
            ${goal ? `<div class="ss-gauge" role="img" aria-label="${esc(T('{p} % de l’objectif', {p: pc}))}"><span style="width:${pc}%"></span></div><p class="muted ss-small">${esc(T('Objectif : {m} min par jour (⚙️ Réglages des animaux).', {m: prefs().walkGoal}))}</p>` : ''}
            ${W.all.length ? `<ul class="ss-list">${W.all.slice(0, 8).map(w => { const r = w.gps ? null : rows('walk').find(x => x.iso === w.iso && num(x.data.minutes) === w.minutes); return li(dFr(w.iso, false), `${w.gps ? '📡 ' : ''}${esc(T('{m} min', {m: w.minutes}))}${w.km ? ` · ${esc(String(w.km).replace('.', ','))} km` : ''}${w.gps ? ` <small class="muted">${esc(T('trajet GPS importé'))}</small>` : r?.data.note ? ` <small class="muted">${esc(r.data.note)}</small>` : ''}`, r?.id || 0, T('Promenade supprimée.')); }).join('')}</ul>` : emptyLine(T('Durée et distance des sorties ; un trajet GPS déjà importé compte tout seul.'))}`,
            btn(T('＋ Promenade'), `data-ss-add="walk" data-ss-pet="${id}"`));
    };
    /* ── 🎓 11 · éducation ── */
    const LEVELS = () => [['0', T('découverte')], ['1', T('en cours')], ['2', T('acquis')], ['3', T('solide, partout')]];
    DRAW.edu = ({id, d, rows}) => {
        const sk = rows('skill'), ss = rows('session').sort((a, b) => b.iso.localeCompare(a.iso)), titles = (d.titles || []).length;
        return sec('edu', `🎓 ${esc(T('Éducation'))}`, `${sk.length ? `<div class="ss-skills">${sk.map(r => `<span class="ss-skill lv${Number(r.data.level) || 0}" title="${esc(LEVELS()[Number(r.data.level) || 0][1])}">${esc(r.data.name || '')} <i>${'●'.repeat((Number(r.data.level) || 0) + 1)}${'○'.repeat(3 - (Number(r.data.level) || 0))}</i>${ro() ? '' : `<button type="button" class="ss-x" data-ss-edit="${r.id}" data-ss-pet="${id}" aria-label="${esc(T('Modifier'))}">✎</button>`}</span>`).join('')}</div>` : emptyLine(T('Les ordres appris (assis, couché, au pied, rappel…) et leurs progrès.'))}
            <p>${esc(T('Séances : {n}', {n: ss.length}))}${ss[0] ? ` · ${esc(T('la dernière le {dt}', {dt: dFr(ss[0].iso, false)}))}` : ''} · 🏆 ${esc(T('{n} titre(s) et concours', {n: titles}))}</p>
            ${ss.length ? `<details class="ss-more"><summary>${esc(T('Les séances'))}</summary><ul class="ss-list is-small">${ss.slice(0, 12).map(r => li(dFr(r.iso, false), `${r.data.minutes ? esc(T('{m} min', {m: r.data.minutes})) + ' · ' : ''}${esc(r.data.worked || '')}${r.data.note ? ` <small class="muted">${esc(r.data.note)}</small>` : ''}`, r.id, T('Séance supprimée.'))).join('')}</ul></details>` : ''}`,
            `${btn(T('＋ Ordre'), `data-ss-add="skill" data-ss-pet="${id}"`)}${btn(T('＋ Séance'), `data-ss-add="session" data-ss-pet="${id}"`)}${btn(T('🏆 Concours'), `data-ss-contest="${id}"`)}`);
    };
    /* ── 🐕 10 · la fiche pour celui qui garde ── */
    DRAW.sitter = ({id, rows}) => {
        const s = rows('sitter').slice(-1)[0]?.data || {}, filled = ['meals', 'habits', 'care', 'walks', 'dont', 'vet', 'contacts', 'other'].filter(k => String(s[k] || '').trim()).length;
        return sec('sitter', `🐕 ${esc(T('La fiche pour celui qui garde'))}`, `<p>${filled ? esc(T('{n} rubrique(s) remplie(s) sur 8.', {n: filled})) : esc(T('Repas, habitudes, soins, vétérinaire, ce qu’il ne faut pas faire : une page à imprimer ou à mettre dans un colis.'))}</p>
            <p class="muted ss-small">${esc(s.consent ? T('✓ Les personnes nommées sont d’accord : leurs coordonnées peuvent partir dans un colis.') : T('Sans la case « elles sont d’accord », le colis part sans aucun nom ni coordonnée de personne.'))}</p>
            <p class="ss-row-acts">${ro() ? '' : btn(T('✎ Remplir'), `data-ss-sitter="${id}"`)}${btn(T('🖨 Imprimer'), `data-ss-sitter-print="${id}"`)}${ro() || !ext.colis?.add ? '' : btn(T('📦 Mettre dans un colis'), `data-ss-sitter-colis="${id}"`)}</p>`);
    };
    /* ── 📢 14 · l'affiche « Animal perdu » ── */
    DRAW.lost = ({id, pt}) => sec('lost', `📢 ${esc(T('L’affiche « Animal perdu »'))}`, `<p>${esc(T('Photo, signes particuliers, n° de puce et le contact que tu écris toi-même : prête à imprimer en A4, ou en image PNG.'))}</p>
        ${pt.icad ? `<p>🔗 <a href="https://www.i-cad.fr/" target="_blank" rel="noopener noreferrer">${esc(T('Déclarer la perte sur le fichier officiel de l’identification (I-CAD)'))} ↗</a> <small class="muted">${esc(T('un lien seulement : l’app n’y envoie rien'))}</small></p>` : ''}
        <p class="muted ss-small">${esc(T('Rien n’est posté par l’app.'))}</p><p class="ss-row-acts">${btn(T('📢 Faire l’affiche'), `data-ss-lost="${id}"`, 'primary')}</p>`);

    /* ═════════ Les fenêtres ═════════ */
    const lastWeight = d => { const m = (d.measures || []).map(r => ({iso: toIso(r.date), w: num(r.weight)})).filter(x => x.iso && x.w != null).sort((a, b) => a.iso.localeCompare(b.iso)).pop(); return m ? m.w : num(d.weight); };
    const EVERY = () => [[30, T('tous les mois')], [60, T('tous les 2 mois')], [90, T('tous les 3 mois')], [120, T('tous les 4 mois')], [180, T('tous les 6 mois')], [365, T('une fois par an')]];
    async function addDialog(kind, id, row = null) {
        const c = await (async () => { const a = PETS.get(id) || {id, data: (await api('pet', {id})).data}; return {a, d: a.data || {}, R: await load(id)}; })();
        const x = row?.data || {}, title = c.a.title || c.d.name || '';
        const done = async (date, data, extra = {}) => { const r = await save(kind, id, date, data, {id: row?.id || 0, ...extra}); refresh(id); return r; };
        if (kind === 'worm') {
            const last = c.R.rows.filter(r => r.kind === 'worm').sort((a, b) => b.iso.localeCompare(a.iso))[0];
            return formDialog({title: T('🪱 Dose donnée'), fields: [{k: 'type', label: T('Sorte'), type: 'select', opts: WTYPE(), value: x.type || last?.data.type || 'v'}, {k: 'product', label: T('Produit', {ctx: 'product'}), value: x.product || last?.data.product || '', max0: 120},
                {k: 'date', label: T('Date'), type: 'date', value: row?.iso || today(), req: true}, {k: 'weight', label: T('Poids du jour'), type: 'number', unit: 'kg', value: x.weight ?? lastWeight(c.d) ?? ''},
                {k: 'every', label: T('Rythme'), type: 'select', opts: EVERY(), value: x.every || last?.data.every || prefs().wormDays}, {k: 'note', label: T('Note'), wide: true, value: x.note || ''}, {k: 'media', label: T('📎 Ordonnance, photo'), type: 'media', value: x.media || []}],
            onSubmit: async v => {
                await done(v.date, {type: v.type, product: v.product, weight: v.weight, every: Number(v.every), note: v.note, media: v.media});
                const next = addDays(v.date, Number(v.every)), key = wormKey(id, v.type);
                await remind(key, next, T('{ic} {what} : {nm}', {ic: v.type === 'a' ? '🐜' : '🪱', what: v.type === 'a' ? T('Antiparasitaire') : T('Vermifuge'), nm: title}), T('Dernière dose le {dt} ({p}).', {dt: dFr(v.date), p: v.product || '—'}));
                toast(T('Dose notée. Prochaine le {dt}, dans ⏰ Rappels.', {dt: dFr(next)}), 'success'); refresh(id);
            }});
        }
        if (kind === 'course') return formDialog({title: T('💊 Traitement'), intro: esc(T('« 1 comprimé matin et soir pendant 10 jours » : 2 prises par jour, 10 jours.')), fields: [{k: 'name', label: T('Médicament, soin'), value: x.name || '', req: true, wide: true, max0: 160},
            {k: 'per_day', label: T('Prises par jour'), type: 'number', min: 1, max: 6, value: x.per_day || 1}, {k: 'days', label: T('Nombre de jours'), type: 'number', min: 1, max: 120, value: x.days || 7}, {k: 'start', label: T('À partir du'), type: 'date', value: x.start || today(), req: true},
            {k: 'note', label: T('Note (dose, avec le repas…)'), wide: true, value: x.note || ''}, {k: 'media', label: T('📎 Ordonnance'), type: 'media', value: x.media || []}],
        onSubmit: async v => { await done(v.start, {name: v.name, per_day: v.per_day, days: v.days, start: v.start, note: v.note, media: v.media, doses: x.doses || []}); toast(T('Traitement noté.'), 'success'); }});
        if (kind === 'doc') {
            const soins = [['', T('— aucun —')], ...latestVaccines(c.d.vaccines).map(v => [v.name, `💉 ${v.name}`]), ...c.R.rows.filter(r => r.kind === 'course' || r.kind === 'worm').map(r => [r.data.name || r.data.product || '', `${r.kind === 'course' ? '💊' : '🪱'} ${r.data.name || r.data.product || ''} (${frOf(r.iso)})`]).filter(o => o[0])];
            return formDialog({title: T('📄 Ordonnance ou document'), fields: [{k: 'title', label: T('Titre'), value: x.title || T('Ordonnance'), req: true, max0: 160}, {k: 'date', label: T('Date'), type: 'date', value: row?.iso || today(), req: true},
                {k: 'about', label: T('Pour quel soin ?'), type: 'select', opts: soins, value: x.about || ''}, {k: 'media', label: T('📎 La photo ou le PDF'), type: 'media', value: x.media || []}],
            onSubmit: async v => { if (!v.media.length) { toast(T('Joins au moins un média ou un fichier.'), 'error'); return false; } await done(v.date, {title: v.title, about: v.about, media: v.media}); toast(T('Document joint.'), 'success'); }});
        }
        if (kind === 'lab') return formDialog({title: T('🧪 Analyse'), intro: esc(T('Une valeur chiffrée (créatinine, glycémie…) : plusieurs mesures du même nom font une petite courbe.')), fields: [{k: 'name', label: T('Nom de l’analyse'), value: x.name || '', req: true, max0: 120},
            {k: 'value', label: T('Valeur'), type: 'number', value: x.value ?? '', req: true}, {k: 'unit', label: T('Unité'), value: x.unit || '', max0: 30, hint: 'mg/L'}, {k: 'date', label: T('Date'), type: 'date', value: row?.iso || today(), req: true}, {k: 'media', label: T('📎 Le résultat'), type: 'media', value: x.media || []}],
        onSubmit: async v => { if (v.value == null) { toast(T('Écris une valeur chiffrée.'), 'error'); return false; } await done(v.date, {name: v.name, value: v.value, unit: v.unit, media: v.media}); toast(T('Analyse notée.'), 'success'); }});
        if (kind === 'food') return formDialog({title: T('🛒 Sac entamé'), intro: esc(T('Avec la taille du sac et la ration du jour, la durée se calcule ; sinon, écris combien de jours il dure.')), fields: [{k: 'name', label: T('Nourriture'), value: x.name || '', req: true, max0: 120},
            {k: 'date', label: T('Entamé le'), type: 'date', value: row?.iso || today(), req: true}, {k: 'kg', label: T('Taille du sac'), type: 'number', unit: 'kg', value: x.kg ?? ''}, {k: 'g_day', label: T('Ration par jour'), type: 'number', unit: 'g', value: x.g_day ?? ''},
            {k: 'days', label: T('ou : il dure environ'), type: 'number', unit: T('jours'), value: x.days ?? ''}, {k: 'price', label: T('Prix (dans les 💶 dépenses)'), type: 'number', unit: '€', value: x.price ?? ''}],
        onSubmit: async v => {
            const s = foodState({kg: v.kg, g_day: v.g_day, days: v.days, opened: v.date}, today(), prefs().foodAlert); if (!s.days) { toast(T('Donne la taille du sac et la ration, ou le nombre de jours.'), 'error'); return false; }
            let expense = x.expense_id || 0;
            if (v.price && !expense) { try { const e = await api('suivi_write', {}, {method: 'POST', body: {op: 'expense_save', pet_id: id, date: frOf(v.date), amount: String(v.price).replace('.', ','), category: 'food', note: v.name}}); expense = Number(e?.result?.id || e?.result?.ids?.[0] || e?.id || 0); } catch (err) { toast(err.message, 'error'); } }
            const r = await done(v.date, {name: v.name, kg: v.kg, g_day: v.g_day, days: v.days, price: v.price, expense_id: expense});
            if (s.remind) await remind(foodKey(id, r.id), s.remind < today() ? today() : s.remind, T('🛒 Racheter : {f} ({nm})', {f: v.name, nm: title}), T('Vide vers le {dt}.', {dt: dFr(s.end)}));
            toast(T('Vide vers le {dt} : un rappel est prévu.', {dt: dFr(s.end)}), 'success'); refresh(id);
        }});
        if (kind === 'heat') return formDialog({title: T('🌡 Chaleur'), fields: [{k: 'date', label: T('Premier jour'), type: 'date', value: row?.iso || today(), req: true}, {k: 'end', label: T('Dernier jour (si connu)'), type: 'date', value: x.end || ''}, {k: 'note', label: T('Note'), wide: true, value: x.note || ''}],
            onSubmit: async v => { await done(v.date, {end: v.end, note: v.note}); toast(T('Chaleur notée.'), 'success'); }});
        if (kind === 'brood') return formDialog({title: T('🐣 Couvaison'), fields: [{k: 'date', label: T('Mise à couver le'), type: 'date', value: row?.iso || today(), req: true}, {k: 'eggs', label: T('Œufs couvés'), type: 'number', min: 0, value: x.eggs ?? ''}, {k: 'kind', label: T('Œufs de (poule, cane, caille…)'), value: x.kind || '', max0: 60},
            {k: 'hatched', label: T('Éclos'), type: 'number', min: 0, value: x.hatched ?? ''}, {k: 'note', label: T('Note'), wide: true, value: x.note || ''}],
        onSubmit: async v => { await done(v.date, {eggs: v.eggs, kind: v.kind, hatched: v.hatched, note: v.note}); toast(T('Couvaison notée.'), 'success'); }});
        if (kind === 'walk') return formDialog({title: T('🚶 Promenade'), fields: [{k: 'date', label: T('Date'), type: 'date', value: row?.iso || today(), req: true}, {k: 'minutes', label: T('Durée'), type: 'number', unit: 'min', min: 0, value: x.minutes ?? 30}, {k: 'km', label: T('Distance'), type: 'number', unit: 'km', min: 0, value: x.km ?? ''}, {k: 'note', label: T('Note'), wide: true, value: x.note || ''}],
            onSubmit: async v => { await done(v.date, {minutes: v.minutes, km: v.km, note: v.note}); toast(T('Promenade notée.'), 'success'); }});
        if (kind === 'skill') return formDialog({title: T('🎓 Ordre'), fields: [{k: 'name', label: T('Ordre (assis, couché, rappel…)'), value: x.name || '', req: true, max0: 80}, {k: 'level', label: T('Où il en est'), type: 'select', opts: LEVELS(), value: String(x.level ?? 0)}, {k: 'date', label: T('Depuis le'), type: 'date', value: row?.iso || today()}],
            onSubmit: async v => { await done(v.date, {name: v.name, level: Number(v.level) || 0}); toast(T('Ordre noté.'), 'success'); }});
        if (kind === 'session') return formDialog({title: T('🎓 Séance'), fields: [{k: 'date', label: T('Date'), type: 'date', value: row?.iso || today(), req: true}, {k: 'minutes', label: T('Durée'), type: 'number', unit: 'min', min: 0, value: x.minutes ?? 15}, {k: 'worked', label: T('Travaillé'), value: x.worked || '', wide: true, hint: T('rappel, marche en laisse…')}, {k: 'note', label: T('Note'), wide: true, value: x.note || ''}],
            onSubmit: async v => { await done(v.date, {minutes: v.minutes, worked: v.worked, note: v.note}); toast(T('Séance notée.'), 'success'); }});
        return null;
    }
    /** 💉 « Fait » : le vaccin du jour, pré-rempli (même nom, même vétérinaire, même intervalle), et le rappel suivant */
    async function vacDone(id, h) {
        const pet = await api('pet', {id}), v = latestVaccines(pet.data?.vaccines).find(x => hash(x.name) === h); if (!v) return toast(T('Ce vaccin n’est plus dans la fiche.'), 'error');
        const gap = v.iso && v.nextIso ? diffDays(v.iso, v.nextIso) : 365, t = today();
        return formDialog({title: T('💉 Vaccin ou traitement fait'), fields: [{k: 'vaccine', label: T('Vaccin, traitement'), value: v.name, req: true}, {k: 'date', label: T('Fait le'), type: 'date', value: t, req: true}, {k: 'vet', label: T('Vétérinaire'), value: v.vet}, {k: 'next', label: T('Prochain rappel le'), type: 'date', value: gap > 0 ? addDays(t, gap) : ''}],
            onSubmit: async x => {
                await editPet(id, data => { data.vaccines = Array.isArray(data.vaccines) ? data.vaccines : []; data.vaccines.push({date: frOf(x.date), vaccine: x.vaccine, vet: x.vet, next: frOf(x.next)}); });
                const key = vacKey(id, x.vaccine); await remind(key, x.next, T('💉 Rappel {v} : {nm}', {v: x.vaccine, nm: pet.title}), T('Dernier le {dt}.', {dt: dFr(x.date)}));
                toast(x.next ? T('Noté. Prochain rappel le {dt}, dans ⏰ Rappels.', {dt: dFr(x.next)}) : T('Noté.'), 'success'); reloadFiche();
            }});
    }
    async function vacRemind(id, list, title) {
        const keys = [];
        for (const v of list) { const key = vacKey(id, v.name); await remind(key, v.nextIso, T('💉 Rappel {v} : {nm}', {v: v.name, nm: title}), v.iso ? T('Dernier le {dt}.', {dt: dFr(v.iso)}) : ''); keys.push(key); }
        refresh(id);
        A().undoToast(T('{n} rappel(s) mis dans ⏰ Rappels.', {n: keys.length}), {undo: async () => { for (const k of keys) await remind(k, ''); refresh(id); }});
    }
    /** après « Enregistrer » dans le formulaire d'un animal : un vaccin ajouté ou une date « Rappel » changée → le rappel suit */
    ext.suiviSoins = Object.assign(ext.suiviSoins || {}, {CORE, prefs, parts: p => parts(p)});
    ext.suiviSoins.afterPetSave = async (id, before, after) => {
        const p = prefs(); if (!p.auto || p.off.includes('care') || !parts(after).care) return;
        const ch = vacChanges(id, before?.vaccines || [], after?.vaccines || []); if (!ch.length) return;
        const title = after.name || after.call_name || after.registered_name || '';
        for (const v of ch) await remind(v.key, v.nextIso, T('💉 Rappel {v} : {nm}', {v: v.name, nm: title}), v.iso ? T('Dernier le {dt}.', {dt: dFr(v.iso)}) : '');
        cache.delete(Number(id)); toast(T('⏰ {n} rappel(s) de soin dans ⏰ Rappels et l’agenda.', {n: ch.length}));
    };
    /* ═════════ 📱 Saisie rapide et 🧩 widgets (appelés par heritage-suivi-nature.js) ═════════ */
    /** l'animal concerné : directement s'il n'y en a qu'un, sinon une petite liste à toucher */
    async function choosePet(part, title) {
        const pets = ((await api('pets', {})).pets || []).filter(p => !p.deceased && !p.death_date && on(parts(p), part));
        if (!pets.length) { toast(T('Aucun animal concerné pour l’instant.'), 'info'); return null; }
        if (pets.length === 1) return pets[0];
        return new Promise(res => {
            let picked = null;
            const dlg = ext.openDialog({eyebrow: T('🐾 SUIVI DES ANIMAUX'), title, submitLabel: T('Fermer'), onSubmit: () => true,
                body: `<div class="ss-pick">${pets.map(p => `<button type="button" class="button secondary" data-ss-pick="${Number(p.id)}">${esc(p.title)}${p.breed ? ` <small class="muted">${esc(p.breed)}</small>` : ''}</button>`).join('')}</div>`});
            dlg.addEventListener('click', e => { const b = e.target.closest('[data-ss-pick]'); if (!b) return; e.preventDefault(); picked = pets.find(p => Number(p.id) === Number(b.dataset.ssPick)); dlg.close(); });
            dlg.addEventListener('close', () => res(picked));
        });
    }
    const quick = {
        /** 🥚 les œufs du jour */
        async eggs() {
            if (ro()) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
            const p = await choosePet('eggs', T('🥚 Œufs du jour')); if (!p) return null;
            return formDialog({title: T('🥚 Œufs du jour : {nm}', {nm: p.title}), submitLabel: T('＋ Noter'), fields: [{k: 'n', label: T('Œufs du jour'), type: 'number', min: 0, max: 500, req: true, value: ''}, {k: 'date', label: T('Date'), type: 'date', value: today(), req: true}],
                onSubmit: async v => { if (v.n == null || v.n < 0) { toast(T('Combien d’œufs ?'), 'error'); return false; } await save('egg', Number(p.id), v.date, {n: Math.round(v.n)}); refresh(Number(p.id)); toast(T('{n} œuf(s) notés.', {n: Math.round(v.n)}), 'success'); }});
        },
        /** 💊 un soin donné : la prise d'un traitement en cours, ou une dose de vermifuge */
        async care() {
            if (ro()) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
            const p = await choosePet('care', T('💊 Soin donné')); if (!p) return null;
            const id = Number(p.id), R = await load(id), tdy = today();
            const open = R.rows.filter(r => r.kind === 'course').map(r => ({r, c: course(r.data, tdy)})).filter(x => x.c.active).map(x => ({...x, slot: x.c.slots.find(sl => sl <= `${tdy}#9` && !x.c.done.has(sl))})).filter(x => x.slot);
            const dlg = ext.openDialog({eyebrow: T('🐾 SUIVI DES ANIMAUX'), title: T('💊 Soin donné : {nm}', {nm: p.title}), submitLabel: T('Fermer'), onSubmit: () => true,
                body: `<div class="ss-pick">${open.map((x, i) => `<button type="button" class="button primary" data-ss-qc="c${i}">💊 ${esc(x.r.data.name || T('Traitement'))} <small>${esc(T('{dt}, prise {k}', {dt: dFr(x.slot.split('#')[0], false), k: x.slot.split('#')[1]}))}</small></button>`).join('')}
                    ${on(parts(p), 'worm') ? `<button type="button" class="button secondary" data-ss-qc="worm">${esc(T('🪱 Dose donnée'))}</button>` : ''}<button type="button" class="button secondary" data-ss-qc="course">${esc(T('＋ Traitement'))}</button></div>`});
            dlg.addEventListener('click', e => {
                const b = e.target.closest('[data-ss-qc]'); if (!b) return; e.preventDefault(); const k = b.dataset.ssQc; dlg.close();
                if (k === 'worm' || k === 'course') return run(addDialog(k, id));
                const x = open[Number(k.slice(1))]; if (!x) return;
                run((async () => { const doses = [...x.c.done, x.slot]; await save('course', id, x.r.iso, {...x.r.data, doses}, {id: x.r.id}); refresh(id);
                    A().undoToast(T('Prise notée.'), {undo: async () => { await save('course', id, x.r.iso, x.r.data, {id: x.r.id}); refresh(id); }}); })());
            });
            return dlg;
        },
        /** 🚶 une promenade */
        async walk() {
            if (ro()) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
            const p = await choosePet('walk', T('🚶 Promenade')); if (!p) return null;
            return addDialog('walk', Number(p.id));
        },
    };
    const overview = () => api('suivi_soins', {op: 'overview'});
    const wCard = (index, widget, dflt, count, body, span) => A().card(index, widget?.title || widget?.config?.title || T(dflt), count, body, span);
    const petName = (D, id) => D?.pets?.[id]?.title || '';
    const widgets = {
        /** 🩺 Prochains soins : rappels de vaccins, vermifuges, nourriture et traitements en cours */
        sv_care: {load: overview, render(index, widget, span, D) {
            if (!D) return wCard(index, widget, '🩺 Prochains soins', '', emptyLine(T('Rien à montrer pour l’instant.')), span);
            const tdy = today(), act = (D.courses || []).filter(c => course(c.data, tdy).active), rem = (D.reminders || []).slice(0, 8);
            const ic = {vac: '💉', worm: '🪱', food: '🛒'};
            const body = `${act.map(c => { const s = course(c.data, tdy), left = s.slots.filter(x => x.startsWith(tdy) && !s.done.has(x)).length; return `<p class="ss-wc">💊 <button type="button" class="table-link" data-pet-goto="${Number(c.pet_id)}">${esc(petName(D, c.pet_id))}</button> · ${esc(c.data.name || '')} <small class="muted">${esc(left ? T('{n} prise(s) à donner aujourd’hui', {n: left}) : T('rien à donner aujourd’hui'))}</small></p>`; }).join('')}
                ${rem.length ? `<ul class="ss-list is-small">${rem.map(r => li(dFr(r.due, false), `${ic[r.kind] || '⏰'} <button type="button" class="table-link" data-pet-goto="${Number(r.pet_id)}">${esc(petName(D, r.pet_id))}</button> · ${esc(r.title)}${r.due < tdy ? ` <span class="ss-badge is-late">${esc(T('en retard'))}</span>` : ''}`)).join('')}</ul>` : ''}`;
            return wCard(index, widget, '🩺 Prochains soins', act.length + rem.length || '', act.length || rem.length ? body : emptyLine(T('Aucun soin prévu.')), span);
        }},
        /** 🥚 Œufs de la semaine */
        sv_eggs: {load: overview, render(index, widget, span, D) {
            const eggs = D?.eggs || [], days = [...Array(7)].map((_, i) => addDays(today(), i - 6)), per = days.map(dd => eggs.filter(e => e.iso === dd).reduce((a, e) => a + e.n, 0)), tot = per.reduce((a, b) => a + b, 0);
            const svg = tot ? barsSvg(per, days.map(dd => dFr(dd, false).split(' ').slice(0, 2).join(' ')), {label: T('Œufs par jour'), W: 420, H: 130}) : '';
            return wCard(index, widget, '🥚 Œufs de la semaine', tot || '', tot ? `<p class="sp-big"><b>${esc(T('{n} œuf(s)', {n: tot}))}</b> <small class="muted">${esc(T('ces 7 derniers jours'))}</small></p>${svg}` : emptyLine(T('Aucun œuf noté ces 7 derniers jours.')), span);
        }},
        /** 🚶 Promenades de la semaine, par animal (un trajet GPS importé compte) */
        sv_walks: {load: overview, render(index, widget, span, D) {
            const by = {}; (D?.walks || []).forEach(w => { const b = by[w.pet_id] = by[w.pet_id] || {m: 0, km: 0, n: 0}; b.m += w.minutes || 0; b.km += w.km || 0; b.n++; });
            const ids = Object.keys(by), goal = prefs().walkGoal * 7;
            const body = ids.map(pid => { const b = by[pid], pc = goal ? Math.min(100, Math.round(b.m / goal * 100)) : 0; return `<p class="ss-wc"><button type="button" class="table-link" data-pet-goto="${Number(pid)}">${esc(petName(D, pid))}</button> · ${esc(T('{m} min', {m: Math.round(b.m)}))} · ${esc(String(Math.round(b.km * 10) / 10).replace('.', ','))} km</p>${goal ? `<div class="ss-gauge" role="img" aria-label="${esc(T('{p} % de l’objectif', {p: pc}))}"><span style="width:${pc}%"></span></div>` : ''}`; }).join('');
            return wCard(index, widget, '🚶 Promenades', ids.length || '', ids.length ? `${body}<p class="muted ss-small">${esc(T('7 derniers jours'))}</p>` : emptyLine(T('Aucune promenade ces 7 derniers jours.')), span);
        }},
    };
    Object.assign(ext.suiviSoins, {quick, widgets, quickEggs: quick.eggs, quickCare: quick.care, quickWalk: quick.walk});

    /** 🍼 un petit : nom, sexe, couleur, yeux, sevrage, vaccins, départ, adoptant (privé) */
    async function pupDialog(id, rowId, kidId, litterIso) {
        const R = await load(id), row = rowId ? R.rows.find(r => r.id === rowId) : (kidId ? R.rows.find(r => r.kind === 'pup' && Number(r.data.kid_id) === kidId) : null), x = row?.data || {};
        const kid = kidId ? (PETS.get(id)?.offspring || []).find(k => Number(k.id) === kidId) : null;
        const vacTxt = (x.vac || []).map(v => `${frOf(v[0])} ${v[1]}`).join('\n');
        return formDialog({title: T('🍼 Un petit'), fields: [{k: 'name', label: T('Nom'), value: x.name || kid?.title || '', max0: 80}, {k: 'litter', label: T('Né le'), type: 'date', value: litterIso || row?.iso || today(), req: true},
            {k: 'sex', label: T('Sexe'), type: 'select', opts: [['', '—'], ['M', T('♂ mâle')], ['F', T('♀ femelle')]], value: x.sex || kid?.sex || ''}, {k: 'color', label: T('Couleur, marque'), value: x.color || '', max0: 80},
            {k: 'weight', label: T('Pesée du jour'), type: 'number', unit: 'g', min: 0, value: ''}, {k: 'eyes', label: T('Yeux ouverts le'), type: 'date', value: x.eyes || ''}, {k: 'weaned', label: T('Sevré le'), type: 'date', value: x.weaned || ''},
            {k: 'vac', label: T('Vaccins (une ligne par vaccin : « 12/01/2027 CHPPi »)'), type: 'textarea', rows: 2, value: vacTxt}, {k: 'left', label: T('Parti le'), type: 'date', value: x.left || ''},
            ...(ro() ? [] : [{k: 'adopter', label: T('🔒 Adoptant (privé : jamais exporté)'), value: row?.adopter || '', max0: 300, wide: true}])],
        onSubmit: async v => {
            const weights = (x.weights || []).slice(); if (v.weight != null && v.weight > 0) weights.push([today(), Math.round(v.weight)]);
            const vac = v.vac.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(\S+)\s+(.*)$/.exec(l); const iso = m ? toIso(m[1]) : ''; return iso ? [iso, m[2]] : [today(), l]; });
            await save('pup', id, v.litter, {kid_id: kidId || x.kid_id || 0, name: v.name, sex: v.sex, color: v.color, weights, eyes: v.eyes, weaned: v.weaned, vac, left: v.left}, {id: row?.id || 0, adopter: v.adopter ?? row?.adopter ?? ''});
            refresh(id); toast(T('Petit enregistré.'), 'success');
        }});
    }
    async function weighDialog(id, iso) {
        const R = await load(id), c = {a: PETS.get(id) || {offspring: []}, rows: k => R.rows.filter(r => r.kind === k)}, ps = (litters(c).find(l => l[0] === iso) || [, []])[1];
        if (!ps.length) return toast(T('Aucun petit dans cette portée.'), 'error');
        const fields = [{k: 'date', label: T('Date'), type: 'date', value: today(), req: true}, ...ps.map((p, i) => ({k: 'w' + i, label: pupName(p), type: 'number', unit: 'g', min: 0, value: ''}))];
        return formDialog({title: T('⚖ Pesée de la portée'), fields, onSubmit: async v => {
            let n = 0;
            for (let i = 0; i < ps.length; i++) {
                const g = v['w' + i]; if (g == null || g <= 0) continue; const p = ps[i], x = p.row?.data || {};
                await save('pup', id, iso, {...x, kid_id: p.kid ? p.kid.id : (x.kid_id || 0), name: x.name || p.kid?.title || '', weights: [...(x.weights || []), [v.date, Math.round(g)]]}, {id: p.row?.id || 0}); n++;
            }
            refresh(id); toast(T('{n} pesée(s) notée(s).', {n}), 'success');
        }});
    }
    async function litterCsvDownload(id, iso) {
        const R = await load(id), c = {a: PETS.get(id) || {offspring: []}, rows: k => R.rows.filter(r => r.kind === k)}, ps = (litters(c).find(l => l[0] === iso) || [, []])[1];
        const pups = ps.map(p => ({...(p.row?.data || {}), name: pupName(p)})); // 🔒 jamais l'adoptant : il n'est pas dans data
        const q = v0 => { const v = (A().csvSafe || (x => String(x ?? '')))(v0); return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
        const blob = new Blob(['\ufeff' + litterCsv(pups, q)], {type: 'text/csv;charset=utf-8'}), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `${T('Portée du {dt}', {dt: frOf(iso)}).replace(/[\\/:*?"<>|]/g, '-')}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    /** 🏆 un concours : ajouté aux titres de la fiche (jamais deux fois le même) */
    function contestDialog(id) {
        return formDialog({title: T('🏆 Concours'), intro: esc(T('Il va dans les titres et concours de la fiche (bloc 🏆).')), fields: [{k: 'date', label: T('Date'), type: 'date', value: today(), req: true}, {k: 'event', label: T('Concours, épreuve'), value: '', req: true, max0: 200},
            {k: 'place', label: T('Lieu'), value: '', max0: 200}, {k: 'title', label: T('Titre, qualificatif'), value: '', max0: 200}, {k: 'result', label: T('Classement'), value: '', max0: 120}, {k: 'judge', label: T('Juge'), value: '', max0: 120}],
        onSubmit: async v => {
            let dup = false;
            await editPet(id, data => { data.titles = Array.isArray(data.titles) ? data.titles : []; const f = frOf(v.date); dup = data.titles.some(t => (toIso(t.date) === v.date || t.date === f) && fold(t.event) === fold(v.event)); if (dup) return false; data.titles.push({date: f, event: v.event, place: v.place, title: v.title, result: v.result, judge: v.judge}); });
            toast(dup ? T('Ce concours est déjà dans ses titres.') : T('Ajouté aux titres et concours.'), dup ? 'info' : 'success'); if (!dup) reloadFiche();
        }});
    }
    /* 🐕 la fiche de garde */
    const SITTER = () => [['meals', T('🍽 Repas (quoi, combien, quand)')], ['habits', T('🛏 Habitudes (sommeil, jeux, peurs)')], ['care', T('💊 Soins à donner')], ['walks', T('🚶 Sorties')], ['dont', T('⛔ Ce qu’il ne faut pas faire')], ['vet', T('🩺 Vétérinaire')], ['contacts', T('📞 Contacts en cas de souci')], ['other', T('📝 Autre')]];
    async function sitterDialog(id) {
        const R = await load(id), s = R.rows.filter(r => r.kind === 'sitter').slice(-1)[0], x = s?.data || {}, d = PETS.get(id)?.data || {};
        return formDialog({title: T('🐕 La fiche pour celui qui garde'), fields: [...SITTER().map(([k, l]) => ({k, label: l, type: 'textarea', rows: 2, value: x[k] ?? (k === 'vet' ? d.vet || '' : k === 'meals' ? d.food || '' : '')})),
            {k: 'consent', label: T('Les personnes nommées ici (vétérinaire, contacts) sont d’accord pour que leurs coordonnées partent dans un colis.'), type: 'check', value: !!x.consent}],
        onSubmit: async v => { await save('sitter', id, today(), v, {id: s?.id || 0}); refresh(id); toast(T('Fiche de garde enregistrée.'), 'success'); }});
    }
    function sitterHtml(sh) {
        const rows = SITTER().filter(([k]) => String(sh[k] || '').trim()).map(([k, l]) => `<h3>${esc(l)}</h3><p>${esc(sh[k]).replace(/\n/g, '<br>')}</p>`).join('');
        return `<div class="ss-print"><h1>🐾 ${esc(sh.title)}</h1><p class="ss-p-sub">${esc([ext.speciesLabel?.(sh.species) || sh.species, sh.breed, sh.birth_date && T('né(e) le {dt}', {dt: sh.birth_date}), sh.microchip && `${T('N° de puce')} : ${sh.microchip}`].filter(Boolean).join(' · '))}</p>
            ${sh.allergies ? `<p><b>⚠️ ${esc(T('Allergies'))} :</b> ${esc(sh.allergies)}</p>` : ''}${rows}${sh.owners?.length ? `<h3>🏠 ${esc(T('Ses maîtres'))}</h3><p>${esc(sh.owners.join(', '))}</p>` : ''}</div>`;
    }
    const PRINT_CSS = '.ss-print{font:13pt/1.45 Georgia,serif;color:#111}.ss-print h1{font:700 22pt Arial,sans-serif;margin:0 0 4mm}.ss-print h3{font:700 13pt Arial,sans-serif;margin:5mm 0 1mm;border-bottom:1.5pt solid #111}.ss-print p{margin:0 0 2mm}.ss-p-sub{color:#444}';
    async function sitterPrint(id) {
        const r = await api('suivi_soins', {op: 'sitter', id}), sh = r.sheet, title = T('Fiche de garde : {nm}', {nm: sh.title}), U = UI();
        if (!U.openPrintDialog || !U.printSheets) return toast(T('L’impression n’est pas disponible ici.'), 'error');
        U.openPrintDialog({title, icon: '🐕', key: 'suivi-garde', photos: false, html: choix => U.printSheets({title, css: PRINT_CSS, pages: [{html: sitterHtml(sh)}], choix, pad: 14})});
    }
    /* 📢 l'affiche */
    const blobToData = b => new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = ko; f.readAsDataURL(b); });
    async function lostDialog(id) {
        const a = PETS.get(id) || {id, data: (await api('pet', {id})).data, media: []}, d = a.data || {}, pt = parts(petOf(a)), imgs = (a.media || []).filter(m => m.media_type === 'image');
        const kind = [ext.speciesLabel?.(d.species) || '', d.breed, d.sex === 'F' ? T('femelle') : d.sex === 'M' ? T('mâle') : ''].filter(Boolean).join(' · ');
        const st = {photo: imgs[0] || null, data: ''};
        const model = form => ({headline: T('PERDU'), name: form.elements.name.value, kind, signs: form.elements.signs.value, chip: form.elements.chip.value, where: form.elements.where.value, contact: form.elements.contact.value, photo: st.data, icon: ext.speciesIcon?.(d.species) || '🐾'});
        const fetchPhoto = async () => { st.data = ''; if (!st.photo) return; try { const r = await fetch(`media/${encodeURIComponent(st.photo.filename)}`); if (r.ok) st.data = await blobToData(await r.blob()); } catch (_) { st.data = ''; } };
        const dlg = formDialog({title: T('📢 L’affiche « Animal perdu »'), submitLabel: T('Fermer'),
            intro: esc(T('Tout ce qui est écrit sur l’affiche vient de toi. Rien n’est posté par l’app : tu l’imprimes ou tu enregistres l’image.')),
            fields: [{k: 'name', label: T('Nom'), value: a.title || d.name || '', max0: 80}, {k: 'signs', label: T('Signes particuliers'), type: 'textarea', rows: 2, value: [d.color, d.markings].filter(Boolean).join(', ')},
                {k: 'chip', label: T('N° de puce'), value: d.microchip || d.tattoo || '', max0: 40}, {k: 'where', label: T('Perdu le, à'), value: '', max0: 160, hint: T('le 20/12, près du lavoir')},
                {k: 'contact', label: T('Contact (que tu écris toi-même)'), value: '', max0: 120, hint: T('06 00 00 00 00')},
                {type: 'html', html: imgs.length ? `<div class="ss-wide ss-photos"><span>${esc(T('Photo'))}</span>${imgs.slice(0, 12).map((m, i) => `<button type="button" class="ss-thumb${i ? '' : ' is-on'}" data-ss-photo="${i}">${A().mediaThumbHtml(m)}</button>`).join('')}<button type="button" class="ss-thumb" data-ss-photo="-1">${esc(T('aucune'))}</button></div>` : ''}],
            after: `<div class="ss-poster" data-ss-poster></div><p class="ss-row-acts">${btn(T('🖨 Imprimer (A4)'), 'data-ss-poster-print', 'primary')}${btn(T('⤓ Image PNG'), 'data-ss-poster-png')}</p>${pt.icad ? `<p>🔗 <a href="https://www.i-cad.fr/" target="_blank" rel="noopener noreferrer">${esc(T('Déclarer la perte sur le fichier officiel de l’identification (I-CAD)'))} ↗</a></p>` : ''}`,
            onSubmit: () => true});
        const form = dlg.querySelector('form'), box = dlg.querySelector('[data-ss-poster]');
        const draw = () => { box.innerHTML = posterSvg(model(form), T); };
        await fetchPhoto(); draw();
        form.addEventListener('input', draw);
        dlg.addEventListener('click', async e => {
            const ph = e.target.closest('[data-ss-photo]'); if (ph) { e.preventDefault(); const i = Number(ph.dataset.ssPhoto); st.photo = i >= 0 ? imgs[i] : null; dlg.querySelectorAll('[data-ss-photo]').forEach(b => b.classList.toggle('is-on', b === ph)); await fetchPhoto(); draw(); return; }
            if (e.target.closest('[data-ss-poster-print]')) { e.preventDefault(); const U = UI(), svg = posterSvg(model(form), T), title = T('Affiche : {nm}', {nm: form.elements.name.value});
                if (!U.openPrintDialog) return window.print();
                U.openPrintDialog({title, icon: '📢', key: 'suivi-affiche', photos: false, paper: 'A4', orientation: 'portrait', html: choix => U.printSheets({title, css: 'svg{width:100%;height:100%}', pages: [{html: svg}], choix, pad: 6})}); return; }
            if (e.target.closest('[data-ss-poster-png]')) { e.preventDefault(); const svg = posterSvg(model(form), T);
                const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = 1588; cv.height = 2246; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
                    cv.toBlob(b => { if (!b) return toast(T('Image impossible à fabriquer.'), 'error'); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(b); a2.download = `${T('Affiche')} ${form.elements.name.value || ''}.png`.trim(); document.body.appendChild(a2); a2.click(); a2.remove(); setTimeout(() => URL.revokeObjectURL(a2.href), 4000); }, 'image/png'); };
                im.onerror = () => toast(T('Image impossible à fabriquer.'), 'error'); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
        });
        return dlg;
    }

    /* ═════════ Les clics ═════════ */
    const run = p => Promise.resolve(p).catch(err => toast(err?.message || String(err), 'error'));
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-ss-add], [data-ss-del], [data-ss-edit], [data-ss-vac-all], [data-ss-vac-one], [data-ss-vac-done], [data-ss-stop], [data-ss-food-done], [data-ss-saillie], [data-ss-pup], [data-ss-weigh], [data-ss-litter-csv], [data-ss-egg-add], [data-ss-milk-add], [data-ss-contest], [data-ss-sitter], [data-ss-sitter-print], [data-ss-sitter-colis], [data-ss-lost], [data-ss-layout], [data-ss-media-open]');
        if (!t) return;
        const d = t.dataset, pet = Number(d.ssPet) || 0;
        if (d.ssMediaOpen) { e.preventDefault(); return run((async () => { const mid = Number(d.ssMediaOpen); for (const R of cache.values()) { const m = (await R).media?.[mid]; if (m) return A().openLightbox ? A().openLightbox([m], 0) : window.open(`media/${encodeURIComponent(m.filename)}`, '_blank', 'noopener'); } })()); }
        e.preventDefault();
        if (d.ssLayout) { const f = layouts.get(d.ssLayout); if (f) { const [svg, title, cap] = f(); return run(ext.suiviPlus.toLayout(svg, title, cap)); } return; }
        if (d.ssSitterPrint) return run(sitterPrint(Number(d.ssSitterPrint)));
        if (ro()) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
        if (d.ssAdd) return run(addDialog(d.ssAdd, pet));
        if (d.ssDel) { const id = Number(d.ssDel); return run((async () => { for (const R of cache.values()) { const r = (await R).rows.find(x => x.id === id); if (r) return delRow(r, d.ssWhat || T('Supprimé.')); } })()); }
        if (d.ssEdit) return run((async () => { const r = (await load(pet)).rows.find(x => x.id === Number(d.ssEdit)); if (r) return addDialog(r.kind, pet, r); })());
        if (d.ssVacAll || d.ssVacOne) { const id = Number(d.ssVacAll || d.ssVacOne); return run((async () => { const a = PETS.get(id), R = await load(id); const vs = latestVaccines(a?.data?.vaccines).filter(v => v.nextIso && !R.reminders[vacKey(id, v.name)] && (!d.ssVac || hash(v.name) === d.ssVac)); if (vs.length) await vacRemind(id, vs, a?.title || ''); })()); }
        if (d.ssVacDone) return run(vacDone(Number(d.ssVacDone), d.ssVac));
        if (d.ssStop) return run((async () => { const r = (await load(pet)).rows.find(x => x.id === Number(d.ssStop)); if (!r) return; await save('course', pet, r.iso, {...r.data, stopped: today()}, {id: r.id}); refresh(pet); A().undoToast(T('Traitement arrêté.'), {undo: async () => { await save('course', pet, r.iso, r.data, {id: r.id}); refresh(pet); }}); })());
        if (d.ssFoodDone) return run((async () => { const r = (await load(pet)).rows.find(x => x.id === Number(d.ssFoodDone)); if (!r) return; await save('food', pet, r.iso, {...r.data, done: today()}, {id: r.id}); await remind(foodKey(pet, r.id), ''); refresh(pet);
            A().undoToast(T('Sac fini.'), {undo: async () => { await save('food', pet, r.iso, r.data, {id: r.id}); const s = foodState({...r.data, opened: r.iso}, today(), prefs().foodAlert); if (s.remind) await remind(foodKey(pet, r.id), s.remind < today() ? today() : s.remind, T('🛒 Racheter : {f} ({nm})', {f: r.data.name || '', nm: PETS.get(pet)?.title || ''})); refresh(pet); }}); })());
        if (d.ssSaillie) return run(ext.suiviPlus.saillieDialog(Number(d.ssSaillie), {edit: false}));
        if (d.ssPup !== undefined) return run(pupDialog(pet, Number(d.ssPup) || 0, Number(d.ssKid) || 0, d.ssLitter || ''));
        if (d.ssWeigh) return run(weighDialog(pet, d.ssWeigh));
        if (d.ssLitterCsv) return run(litterCsvDownload(pet, d.ssLitterCsv));
        if (d.ssEggAdd) { const id = Number(d.ssEggAdd), n = num(document.querySelector(`[data-ss-egg-n="${id}"]`)?.value), dt = document.querySelector(`[data-ss-egg-d="${id}"]`)?.value || today(); if (n == null || n < 0) return toast(T('Combien d’œufs ?'), 'error');
            return run(save('egg', id, dt, {n: Math.round(n)}).then(() => { refresh(id); toast(T('{n} œuf(s) notés.', {n: Math.round(n)}), 'success'); })); }
        if (d.ssMilkAdd) { const id = Number(d.ssMilkAdd), l = num(document.querySelector(`[data-ss-milk-l="${id}"]`)?.value), m = document.querySelector(`[data-ss-milk-m="${id}"]`)?.value || '', dt = document.querySelector(`[data-ss-milk-d="${id}"]`)?.value || today(); if (l == null || l < 0) return toast(T('Combien de litres ?'), 'error');
            return run(save('milk', id, dt, {liters: l, moment: m}).then(() => { refresh(id); toast(T('Traite notée.'), 'success'); })); }
        if (d.ssContest) return run(contestDialog(Number(d.ssContest)));
        if (d.ssSitter) return run(sitterDialog(Number(d.ssSitter)));
        if (d.ssSitterColis) { const id = Number(d.ssSitterColis); return run(ext.colis.add('pet_sitter', id, {title: T('Fiche de garde : {nm}', {nm: PETS.get(id)?.title || ''})})); }
        if (d.ssLost) return run(lostDialog(Number(d.ssLost)));
    });
    // 💊 une case par prise : cochée tout de suite
    document.addEventListener('change', e => {
        const c = e.target.closest?.('[data-ss-dose]'); if (!c) return;
        const rid = Number(c.dataset.ssDose), pet = Number(c.dataset.ssPet);
        run((async () => { const r = (await load(pet)).rows.find(x => x.id === rid); if (!r) return; const s = new Set(r.data.doses || []); c.checked ? s.add(c.value) : s.delete(c.value); await save('course', pet, r.iso, {...r.data, doses: [...s]}, {id: rid}); cache.delete(pet); document.querySelectorAll('[data-ss-wcourses]').forEach(w => w.removeAttribute('data-ss-wdone')); dressHealthWidgets(); })());
    });

    /* ═════════ ⏰ « Fait » sur un rappel des soins (liste ⏰ Rappels) : le soin s'ouvre pré-rempli ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-reminder-done]'); if (!b || b.dataset.done !== '1' || (b.dataset.reminderSource || '') !== 'standalone' || ro()) return;
        const rid = String(Number(b.dataset.reminderDone));
        run((async () => {
            const L = (await api('suivi_soins', {op: 'links'})).links || {}, l = L[rid]; if (!l || !l.pet_id) return;
            await new Promise(r => setTimeout(r, 350)); // la liste des rappels se redessine d'abord
            if (l.kind === 'vac') { const pet = await api('pet', {id: l.pet_id}); const v = latestVaccines(pet.data?.vaccines).find(x => vacKey(l.pet_id, x.name) === l.key); if (v) return vacDone(l.pet_id, hash(v.name)); }
            if (l.kind === 'worm') return addDialog('worm', l.pet_id);
            if (l.kind === 'food') return addDialog('food', l.pet_id);
        })());
    });

    /* ═════════ 💊 Dans le widget « 🩺 Suivi vétérinaire et état » : les traitements en cours ═════════ */
    let wTimer = 0;
    function dressHealthWidgets() {
        if (wTimer) return; wTimer = setTimeout(() => { wTimer = 0;
            const todo = [...document.querySelectorAll('[data-ss-wcourses]:not([data-ss-wdone])')]; if (!todo.length) return;
            todo.forEach(w => { w.dataset.ssWdone = '1'; });
            if (prefs().off.includes('course')) return;
            api('suivi_soins', {op: 'courses'}).then(r => {
                const tdy = today(), act = (r.courses || []).filter(c => course(c.data, tdy).active);
                const html = act.length ? `<h4>💊 ${esc(T('Traitement en cours'))}</h4>${act.slice(0, 6).map(c => { const s = course(c.data, tdy), todayLeft = s.slots.filter(x => x.startsWith(tdy) && !s.done.has(x)).length;
                    return `<p class="ss-wc"><button type="button" class="table-link" data-pet-goto="${Number(c.pet_id)}">${esc(r.pets?.[c.pet_id]?.title || '')}</button> · ${esc(c.data.name || '')} <small class="muted">${esc(todayLeft ? T('{n} prise(s) à donner aujourd’hui', {n: todayLeft}) : T('rien à donner aujourd’hui'))} · ${esc(T('fin le {dt}', {dt: dFr(s.end, false)}))}</small></p>`; }).join('')}` : '';
                todo.forEach(w => { if (w.isConnected) w.innerHTML = html; });
            }).catch(() => {});
        }, 120);
    }

    // le widget « 🩺 Suivi vétérinaire et état » (heritage-suivi.js) reçoit une place vide, remplie ensuite (une seule lecture pour tous)
    function wrapHealth() {
        const w = ext.dashboard?.sv_health; if (!w || w.ssWrapped) return !!w;
        const render0 = w.render;
        w.render = (...a) => { const h = render0(...a); return typeof h === 'string' && h.includes('card-body') ? h.replace(/<\/div><\/section>\s*$/, '<div class="ss-wcourses" data-ss-wcourses></div></div></section>') : h; };
        w.ssWrapped = true; return true;
    }
    if (!wrapHealth()) document.addEventListener('DOMContentLoaded', wrapHealth, {once: true});

    /* ═════════ 📦 Colis : la fiche pour celui qui garde ═════════ */
    function colisInstall() {
        const C = ext.colis; if (!C?.register) return false;
        C.register({type: 'pet_sitter', icon: '🐕', label: 'Fiche de garde d’un animal', words: 'garde gardien vacances animal chien chat',
            list: async () => ((await api('pets', {})).pets || []).filter(p => !p.deceased).map(p => ({id: p.id, title: p.title, sub: p.breed || ''})),
            async exportItem(id) { // 🔒 le serveur enlève les personnes sans la case « elles sont d'accord » ; les petits et adoptants n'y sont jamais
                const r = await api('suivi_soins', {op: 'sitter', id, colis: 1});
                return {title: T('Fiche de garde : {nm}', {nm: r.sheet.title}), icon: '🐕', data: r.sheet, media: []};
            },
            async importItem(d) {
                if (d?.format !== 'lcnda-garde') throw new Error(T('Ce n’est pas une fiche de garde.'));
                const U = UI(), title = T('Fiche de garde : {nm}', {nm: d.title || ''});
                if (U.openPrintDialog && U.printSheets) U.openPrintDialog({title, icon: '🐕', key: 'suivi-garde', photos: false, html: choix => U.printSheets({title, css: PRINT_CSS, pages: [{html: sitterHtml(d)}], choix, pad: 14})});
                return {ref: 0, title, undo: null};
            }});
        return true;
    }
    if (!colisInstall()) document.addEventListener('DOMContentLoaded', colisInstall, {once: true});

    /* ═════════ ⚙️ Réglages des animaux ═════════ */
    ext.suiviSoins.settingsPanel = ws => {
        const cols = ws.querySelector('.h-pp-cols'); if (!cols || ws.querySelector('[data-ss-settings]')) return;
        const p = prefs(), sec0 = document.createElement('section'); sec0.className = 'maintenance-panel ss-settings'; sec0.dataset.ssSettings = '1';
        sec0.innerHTML = `<h3>${esc(T('🩺 🐣 🏡 Soins, reproduction, tous les jours'))}</h3><p class="muted">${esc(T('Chaque partie ne se montre que pour les espèces concernées (la ponte pour les volailles, la traite pour les vaches, chèvres et brebis…).'))}</p>
            <div class="ss-parts">${PARTS.map(([k, l, pro, con]) => `<label class="ss-part"><input type="checkbox" data-ss-part="${k}" ${p.off.includes(k) ? '' : 'checked'}><span><b>${esc(T(l))}</b><small>${esc(T(pro))}${con === '✗ —' ? '' : ` · ${esc(T(con))}`}</small></span></label>`).join('')}</div>
            <details class="ss-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                <label class="checkbox-line"><input type="checkbox" data-ss-adv="auto" ${p.auto ? 'checked' : ''}> ${esc(T('Un vaccin noté avec sa date « Rappel » crée tout seul son rappel'))} <small class="muted">${esc(T('✓ rien à faire · ✗ les anciennes dates restent à proposer'))}</small></label>
                <label>${esc(T('Rythme des vermifuges, par défaut'))}<select data-ss-adv="wormDays">${EVERY().map(([v, l]) => `<option value="${v}" ${v === p.wormDays ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <label>${esc(T('Prévenir avant que le sac soit vide'))}<input type="number" min="0" max="60" data-unit="${esc(T('jours'))}" data-ss-adv="foodAlert" value="${p.foodAlert}"></label>
                <label>${esc(T('Objectif de promenade par jour'))}<input type="number" min="0" max="600" data-unit="min" data-ss-adv="walkGoal" value="${p.walkGoal}"></label>
                <label class="checkbox-line"><input type="checkbox" data-ss-adv="human" ${p.human ? 'checked' : ''}> ${esc(T('Montrer l’âge en années humaines (chien, chat)'))} <small class="muted">${esc(T('✓ les enfants adorent · ✗ approximatif'))}</small></label></details>`;
        cols.appendChild(sec0);
        const collect = () => { const q = prefs(); q.off = [...sec0.querySelectorAll('[data-ss-part]')].filter(c => !c.checked).map(c => c.dataset.ssPart);
            sec0.querySelectorAll('[data-ss-adv]').forEach(el => { const k = el.dataset.ssAdv; q[k] = el.type === 'checkbox' ? el.checked : Number(el.value); }); return q; };
        sec0.addEventListener('change', e => { e.stopPropagation(); const before = localStorage.getItem(SKEY); savePrefs(collect()); cache.clear();
            if (e.target.matches('[data-ss-part]')) A().undoToast(e.target.checked ? T('Partie montrée.') : T('Partie cachée.'), {undo: () => { try { localStorage.setItem(SKEY, before || '{}'); } catch (_) {} sec0.remove(); ext.suiviSoins.settingsPanel(ws); }}); });
        sec0.addEventListener('input', e => e.stopPropagation());
    };
})();
