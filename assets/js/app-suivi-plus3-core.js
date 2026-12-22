/* LCNDA — 🐾 Animaux, la suite : le moteur, sans écran (maquette validée docs/design/animaux-suite.html).
 * Les calculs de heritage-suivi-plus3.js : symptômes (début, courbe), poids cible (écart, bande), litière (changement brusque),
 * pharmacie (péremption), assurance (plafond restant), papiers par espèce, budget prévisionnel, qui fait quoi (tour de rôle),
 * charge d'entraînement, courbe des concours, sa vie racontée, carte de sa vie, une photo par an, dossier du petit (jamais la nouvelle famille).
 * Se charge aussi dans Node : require('./app-suivi-plus3-core.js') (tests/test-animaux-suite.js). Aucune requête vers Internet.
 */
(function (root) {
    'use strict';
    const pad = n => String(n).padStart(2, '0');
    const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseIso = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)) : null; };
    const addDays = (iso, n) => { const d = parseIso(iso); if (!d) return ''; d.setUTCDate(d.getUTCDate() + Number(n || 0)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
    const diffDays = (a, b) => { const x = parseIso(a), y = parseIso(b); return x && y ? Math.round((y - x) / 86400000) : NaN; };
    const toIso = t => { const s = String(t || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return s; m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s); return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : ''; };
    const frOf = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
    const yearOf = t => { const m = /(1[89]\d{2}|20\d{2})/.exec(String(t || '')); return m ? Number(m[1]) : null; };
    const fill = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m));
    const T0 = (s, v) => fill(s, v);
    const num = v => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(',', '.').replace(/\s/g, '')); return Number.isFinite(n) ? n : null; };
    /** 1234 → « 1,2 kg », 800 → « 800 g » (virgule française) */
    const kgText = g => { const a = Math.abs(Number(g) || 0); return a >= 1000 ? `${(Math.round(a / 100) / 10).toLocaleString('fr-FR')} kg` : `${Math.round(a)} g`; };
    const euro = c => `${(Math.round(Number(c) || 0) / 100).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2})} €`;
    const euroInt = c => `${Math.round((Number(c) || 0) / 100).toLocaleString('fr-FR')} €`;
    const cents = v => { const n = num(v); return n === null ? null : Math.round(n * 100); };

    /* ═════════ 🌡 Journal des symptômes ═════════ */
    /** chaque ligne : la clé, le libellé, les choix [valeur, libellé, points] ; 0 point = normal */
    const SYMPTOMS = [
        ['appetite', '🍽 Appétit', [['n', 'Normal', 0], ['less', 'Moins', 1], ['none', 'Rien mangé', 2]]],
        ['energy', '⚡ Énergie', [['n', 'Normale', 0], ['tired', 'Fatigué', 1], ['down', 'Abattu', 2]]],
        ['stool', '💩 Selles', [['n', 'Normales', 0], ['soft', 'Molles', 1], ['diarrhea', 'Diarrhée', 2], ['none', 'Aucune', 1]]],
        ['vomit', '🤢 Vomissements', [['0', 'Aucun', 0], ['1', 'Une fois', 1], ['2', 'Plusieurs fois', 2]]],
        ['cough', '😮‍💨 Toux', [['0', 'Non', 0], ['some', 'Un peu', 1], ['lot', 'Beaucoup', 2]]]];
    const symptomScore = data => SYMPTOMS.reduce((s, [k, , opts]) => s + ((opts.find(o => o[0] === String(data?.[k] ?? ''))?.[2]) || 0), 0);
    /** les jours du journal : {iso: score} (le pire de la journée) */
    const symptomDays = rows => { const out = {}; (rows || []).forEach(r => { const iso = toIso(r.iso || r.date); if (!iso) return; out[iso] = Math.max(out[iso] ?? 0, symptomScore(r.data || r)); }); return out; };
    /** « ça a commencé le … » : le premier jour de la série en cours (des jours notés avec un score, sans jour normal entre deux, écart de 2 jours au plus) */
    function symptomOnset(rows, today) {
        const days = symptomDays(rows), list = Object.keys(days).sort();
        if (!list.length) return {start: null, last: null, score: 0, days: 0};
        const last = list[list.length - 1];
        if (!days[last] || (today && diffDays(last, today) > 3)) return {start: null, last, score: days[last] || 0, days: 0};
        let start = last;
        for (let i = list.length - 2; i >= 0; i--) { if (days[list[i]] > 0 && diffDays(list[i], start) <= 2) start = list[i]; else break; }
        return {start, last, score: days[last], days: diffDays(start, today || last) + 1};
    }
    /** la petite courbe : un point par jour sur n jours (null = rien noté) */
    const symptomSeries = (rows, today, n = 30) => { const d = symptomDays(rows); return Array.from({length: n}, (_, i) => { const iso = addDays(today, i - n + 1); return {iso, score: iso in d ? d[iso] : null}; }); };

    /* ═════════ 🎯 Poids cible (donné par le vétérinaire : l'app ne propose jamais de chiffre) ═════════ */
    /** l'écart avec le dernier poids : « encore 1,2 kg à perdre » ; atteint dans la tolérance (± tol %) */
    function targetGap(lastG, targetG, tolPct = 2) {
        const l = num(lastG), t = num(targetG);
        if (!(l > 0) || !(t > 0)) return null;
        const diff = t - l, tol = t * Math.max(0, Number(tolPct) || 0) / 100;
        return {diffG: diff, absG: Math.abs(diff), dir: Math.abs(diff) <= tol ? 'ok' : diff < 0 ? 'lose' : 'gain', pct: Math.round(diff / l * 1000) / 10};
    }
    const targetBand = (targetG, tolPct = 2) => { const t = num(targetG); if (!(t > 0)) return null; const tol = t * Math.max(0, Number(tolPct) || 0) / 100; return [t - tol, t + tol]; };
    function targetText(gap, T = T0) {
        if (!gap) return '';
        return gap.dir === 'ok' ? T('🎯 Poids visé atteint') : gap.dir === 'lose' ? T('Encore {w} à perdre', {w: kgText(gap.absG)}) : T('Encore {w} à prendre', {w: kgText(gap.absG)});
    }
    /** où dessiner la bande sur la courbe de poids de l'app (paGrowthSvg : W 640, H 220, marges 12 / 30, zéro en bas, haut = 1,1 × le plus lourd) */
    function growthBand(points, band, {H = 220, T: top = 12, B = 30} = {}) {
        const ys = (points || []).map(p => Number(p.g)).filter(Number.isFinite); if (!ys.length || !band) return null;
        const y1 = Math.max(...ys) * 1.1 || 1, Y = g => H - B - Math.min(Math.max(g, 0), y1) / y1 * (H - top - B);
        return {y: Y(band[1]), h: Math.max(2, Y(band[0]) - Y(band[1])), clipped: band[1] > y1};
    }

    /* ═════════ 🧻 Litière et propreté ═════════ */
    /** un changement brusque : la moyenne des derniers jours comparée à l'habitude (les semaines d'avant) */
    function litterAlert(rows, today, {recent = 3, base = 28, ratio = 2} = {}) {
        const by = {}; let accidents = 0;
        (rows || []).forEach(r => { const iso = toIso(r.iso || r.date); if (!iso) return; const d = r.data || r, q = num(d.qty); if (d.type === 'accident') { if (diffDays(iso, today) < recent) accidents++; } if (q !== null && d.type !== 'accident') by[iso] = (by[iso] || 0) + q; });
        const sum = (a, b) => { let s = 0, n = 0; for (let i = a; i < b; i++) { const iso = addDays(today, -i); if (iso in by) { s += by[iso]; n++; } } return {s, n}; };
        const r = sum(0, recent), u = sum(recent, recent + base);
        if (r.n === 0 || u.n < 3) return {usual: u.n ? u.s / u.n : null, recent: r.n ? r.s / r.n : null, times: null, alert: false, accidents};
        const usual = u.s / u.n, now = r.s / r.n, times = usual > 0 ? Math.round(now / usual * 10) / 10 : null;
        return {usual, recent: now, times, alert: times !== null && (times >= ratio || times <= 1 / ratio), accidents};
    }
    const SHOW_LITTER = sp => ['chat', 'lapin', 'rongeur', 'oiseau', 'furet'].includes(sp);

    /* ═════════ 💊 Pharmacie de la maison ═════════ */
    function pharmaState(item, today, soonDays = 30) {
        const e = toIso(item?.expiry); if (!e) return 'none';
        const d = diffDays(today, e);
        return d < 0 ? 'expired' : d <= soonDays ? 'soon' : 'ok';
    }

    /* ═════════ 🛡 Contrat d'assurance santé ═════════ */
    /** l'année du contrat qui contient « today » (à partir de la date anniversaire ; sinon l'année civile) */
    function contractYear(start, today) {
        const s = toIso(start), y = Number(String(today).slice(0, 4));
        if (!s) return {from: `${y}-01-01`, to: `${y}-12-31`};
        const md = s.slice(5); let from = `${y}-${md}`; if (from > today) from = `${y - 1}-${md}`;
        const to = addDays(`${Number(from.slice(0, 4)) + 1}-${md}`, -1);
        return {from, to};
    }
    /** ce qu'une demande devrait rapporter : (frais − franchise restante) × taux */
    function claimExpected(amountCents, rate, deductibleLeftCents = 0) { const a = Math.max(0, Number(amountCents) || 0) - Math.max(0, Number(deductibleLeftCents) || 0); return Math.max(0, Math.round(a * (Number(rate) || 0) / 100)); }
    /** « Reste 640 € de plafond cette année » : plafond − (remboursé + attendu) des demandes de l'année du contrat */
    function insuranceYear(contract, claims, today) {
        const c = contract || {}, yr = contractYear(c.start, today);
        const inYear = (claims || []).filter(x => { const iso = toIso(x.iso || x.date); return iso && iso >= yr.from && iso <= yr.to; }).sort((a, b) => String(a.iso).localeCompare(String(b.iso)));
        let dedLeft = Math.max(0, Number(c.deductible_cents) || 0), paid = 0, pending = 0, spent = 0;
        inYear.forEach(x => {
            const d = x.data || x, amt = Number(d.amount_cents) || 0; spent += amt;
            const exp = claimExpected(amt, c.rate, dedLeft); dedLeft = Math.max(0, dedLeft - amt);
            if (d.state === 'paid') paid += Number.isFinite(Number(d.paid_cents)) && d.paid_cents !== null && d.paid_cents !== '' ? Number(d.paid_cents) : exp;
            else if (d.state !== 'refused') pending += exp;
        });
        const ceiling = Number(c.ceiling_cents) || 0;
        return {...yr, claims: inYear.length, spent, paid, pending, ceiling, left: ceiling ? Math.max(0, ceiling - paid - pending) : null, deductibleLeft: dedLeft};
    }

    /* ═════════ 🗂 Papiers à conserver (les règles changent : chaque ligne renvoie au texte officiel, « à vérifier ») ═════════ */
    const LEGI_CODE_RURAL = 'https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006071367';
    const PAPERS = [
        ['ident', '🪪 Carte d’identification (puce ou tatouage)', ['chien', 'chat', 'furet', 'cheval'], ''],
        ['vetcert', '🩺 Certificat vétérinaire (remis à la vente ou au don)', ['chien', 'chat', 'furet'], ''],
        ['cession', '✍️ Attestation de cession (vente ou don)', ['chien', 'chat', 'furet', 'cheval', 'ferme', 'lapin', 'rongeur', 'oiseau'], ''],
        ['ccec', '📜 Certificat d’engagement et de connaissance', ['chien', 'chat'], LEGI_CODE_RURAL],
        ['passport', '🛂 Passeport européen', ['chien', 'chat', 'furet'], ''],
        ['horsedoc', '🐴 Document d’identification de l’équidé (livret)', ['cheval'], ''],
        ['health', '💉 Carnet de santé ou de vaccination', ['chien', 'chat', 'furet', 'cheval', 'lapin'], ''],
        ['pedigree', '🌳 Pedigree, certificat de naissance', ['chien', 'chat', 'cheval'], ''],
        ['insurance', '🛡 Contrat d’assurance', [], '']];
    const papersFor = species => PAPERS.filter(([, , sp]) => !sp.length || sp.includes(species) || (species && species.startsWith('my_')));

    /* ═════════ 💶 Budget prévisionnel (une estimation, d'après ce qui a été noté) ═════════ */
    const PLAN_CAT = {vac: 'veto', worm: 'veto', vetvisit: 'veto', ident: 'veto', hoof: 'other', groom: 'other', shear: 'other'};
    /** les 12 mois à venir : l'habituel (moyenne des 12 derniers mois par catégorie, hors vétérinaire) + les soins prévus (coût moyen d'un soin
     *  de même sorte déjà payé, sinon d'une dépense « vétérinaire ») + la cotisation d'assurance notée dans le contrat */
    function budgetForecast({expenses = [], planned = [], insurance = []} = {}, today, {petId = 0} = {}) {
        const keep = x => !petId || Number(x.pet_id) === Number(petId);
        const ex = expenses.filter(keep), pl = planned.filter(keep), ins = insurance.filter(keep);
        const from = addDays(today, -365), recent = ex.filter(e => e.iso >= from && e.iso <= today);
        const byCat = {}; recent.forEach(e => { byCat[e.category || 'other'] = (byCat[e.category || 'other'] || 0) + (Number(e.amount_cents) || 0); });
        const habit = Object.entries(byCat).filter(([k]) => k !== 'veto' && k !== 'insurance').reduce((s, [, v]) => s + v, 0) / 12;
        const vets = recent.filter(e => e.category === 'veto' && e.amount_cents > 0), vetAvg = vets.length ? vets.reduce((s, e) => s + e.amount_cents, 0) / vets.length : 0;
        const insMonthly = ins.reduce((s, i) => s + (Number(i.premium_cents) || 0), 0) || (byCat.insurance || 0) / 12;
        const start = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, 1, 12));
        const months = Array.from({length: 12}, (_, i) => { const d = new Date(start); d.setUTCMonth(d.getUTCMonth() + i); return {ym: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`, habit: Math.round(habit), insurance: Math.round(insMonthly), planned: [], total: 0}; });
        pl.forEach(p => { const m = months.find(x => x.ym === String(p.iso).slice(0, 7)); if (!m) return; const cat = PLAN_CAT[p.kind] || 'veto'; const same = recent.filter(e => e.category === cat && e.amount_cents > 0 && p.title && e.note && e.note.toLowerCase().includes(String(p.title).toLowerCase().split(/[ :]/).find(w => w.length > 4) || '\u0000'));
            const c = same.length ? same.reduce((s, e) => s + e.amount_cents, 0) / same.length : cat === 'veto' ? vetAvg : 0; m.planned.push({label: p.title, kind: p.kind, pet_id: p.pet_id, iso: p.iso, cents: Math.round(c)}); });
        months.forEach(m => { m.total = m.habit + m.insurance + m.planned.reduce((s, x) => s + x.cents, 0); });
        return {months, total: months.reduce((s, m) => s + m.total, 0), basis: {expenses: recent.length, vetAvg: Math.round(vetAvg), habit: Math.round(habit)}};
    }

    /* ═════════ 👨‍👩‍👧 Qui fait quoi (même personne, chacun son tour une semaine, ou un jour chacun) ═════════ */
    const mondayOf = iso => { const d = parseIso(iso); if (!d) return ''; const wd = (d.getUTCDay() + 6) % 7; return addDays(iso, -wd); };
    const weekDays = iso => { const m = mondayOf(iso); return Array.from({length: 7}, (_, i) => addDays(m, i)); };
    const weekIndex = iso => Math.floor(diffDays('2024-01-01', mondayOf(iso)) / 7); // 1er janvier 2024 : un lundi
    function choreWho(chore, iso) {
        const ppl = (chore?.people || []).filter(Boolean); if (!ppl.length) return '';
        if (chore.mode === 'week') return ppl[((weekIndex(iso) % ppl.length) + ppl.length) % ppl.length];
        if (chore.mode === 'day') { const wd = (parseIso(iso).getUTCDay() + 6) % 7; return ppl[wd % ppl.length]; }
        return ppl[0];
    }

    /* ═════════ 🏃 Séances d'entraînement ═════════ */
    /** charge = minutes × intensité (1 à 5), par semaine (lundi) ; jours de repos de la semaine en cours */
    function trainingLoad(rows, today, weeks = 8) {
        const out = Array.from({length: weeks}, (_, i) => ({week: addDays(mondayOf(today), -7 * (weeks - 1 - i)), minutes: 0, load: 0, sessions: 0}));
        const days = new Set();
        (rows || []).forEach(r => { const iso = toIso(r.iso || r.date); const d = r.data || r; const w = out.find(x => iso >= x.week && iso < addDays(x.week, 7)); if (!w) return; const m = Number(d.minutes) || 0; w.minutes += m; w.load += m * Math.min(5, Math.max(1, Number(d.intensity) || 1)); w.sessions++; days.add(iso); });
        const wk = weekDays(today).filter(x => x <= today);
        return {weeks: out, restDays: wk.filter(x => !days.has(x)).length, thisWeek: out[out.length - 1]};
    }

    /* ═════════ 🏅 Résultats détaillés des concours (chaque discipline a son barème : on choisit les colonnes) ═════════ */
    const CONTEST_COLS = [['score', 'Note', 'up'], ['time', 'Temps (s)', 'down'], ['faults', 'Fautes', 'down'], ['rank', 'Classement', 'down'], ['entrants', 'Partants', '']];
    const DISCIPLINES = {agility: ['🏃 Agility', ['time', 'faults', 'rank', 'entrants']], obeissance: ['🎓 Obéissance', ['score', 'rank', 'entrants']], expo: ['🏅 Exposition', ['rank', 'entrants']],
        cso: ['🐴 Saut d’obstacles', ['time', 'faults', 'rank', 'entrants']], dressage: ['🐴 Dressage', ['score', 'rank', 'entrants']], autre: ['🏆 Autre', ['score', 'rank']]};
    const contestSeries = (rows, metric, discipline = '') => (rows || []).filter(r => !discipline || (r.data || r).discipline === discipline).map(r => ({iso: toIso(r.iso || r.date), v: num((r.data || r)[metric])})).filter(p => p.iso && p.v !== null).sort((a, b) => a.iso.localeCompare(b.iso));

    /* ═════════ 📖 Sa vie racontée (un premier jet, à reprendre à la main) ═════════ */
    const LIFE_KINDS = {naissance: '🍼', arrivee: '🏠', demenagement: '🚚', concours: '🏆', portee: '🐾', saillie: '💞', vacances: '🏖', deces: '🕊', fiche: '📍', autre: '•'};
    function lifeSorted(events) { return (events || []).map((e, i) => ({...e, _i: i, _iso: toIso(e.date) || (yearOf(e.date) ? `${yearOf(e.date)}-07-01` : '')})).sort((a, b) => (a.kind === 'naissance' ? -1 : b.kind === 'naissance' ? 1 : a.kind === 'deces' ? 1 : b.kind === 'deces' ? -1 : (a._iso || '9999').localeCompare(b._iso || '9999') || a._i - b._i)); }
    function lifeStory(life, T = T0) {
        const name = life?.title || T('Cet animal'), fem = life?.sex === 'F', out = [];
        const when = e => (toIso(e.date) ? T('le {d}', {d: frOf(toIso(e.date))}) : e.date ? T('en {d}', {d: e.date}) : '');
        const at = e => (e.place ? T('à {p}', {p: e.place}) : '');
        const join = (...a) => a.filter(Boolean).join(' ');
        lifeSorted(life?.events).forEach(e => {
            const w = when(e), p = at(e);
            if (e.kind === 'naissance') out.push(join(fem ? T('{n} est née', {n: name}) : T('{n} est né', {n: name}), w, p) + '.');
            else if (e.kind === 'arrivee') out.push(join(fem ? T('Elle est arrivée à la maison') : T('Il est arrivé à la maison'), w) + '.');
            else if (e.kind === 'concours') out.push(join(T('Concours'), w, p) + (e.text ? ` : ${e.text}` : '') + '.');
            else if (e.kind === 'portee') out.push(join(T('{n} petit(s) sont nés', {n: e.text || '?'}), w) + '.');
            else if (e.kind === 'saillie') out.push(join(T('Saillie'), w, p) + (e.text ? ` (${e.text})` : '') + '.');
            else if (e.kind === 'deces') out.push(join(T('{n} nous a quittés', {n: name}), w, p) + (e.text ? ` (${e.text})` : '') + '.');
            else if (e.text || e.place) out.push(join(w ? w.charAt(0).toUpperCase() + w.slice(1) + ',' : '', e.text || T('un moment de sa vie'), p) + '.');
        });
        return out.join('\n');
    }

    /* ═════════ 🗺 Carte de sa vie : les lieux dans l'ordre, numérotés ═════════ */
    function lifeMapPoints(life, extra = []) {
        const pts = [];
        lifeSorted([...(life?.events || []), ...extra]).filter(e => Number.isFinite(e.lat) && Number.isFinite(e.lon)).forEach(e => {
            const same = pts.find(p => Math.abs(p.lat - e.lat) < 1e-6 && Math.abs(p.lon - e.lon) < 1e-6);
            if (same) { same.label += ` · ${e.date || ''} ${e.text || ''}`.trimEnd(); return; }
            pts.push({lat: e.lat, lon: e.lon, n: String(pts.length + 1), kind: e.kind, label: [LIFE_KINDS[e.kind] || '•', e.date, e.place, e.text].filter(Boolean).join(' ')});
        });
        return {points: pts, path: pts.length > 1 ? [{coords: pts.map(p => [p.lat, p.lon]), color: '#055dff', width: 2, dashed: true}] : [], missing: (life?.events || []).filter(e => e.place && !Number.isFinite(e.lat)).map(e => e.place)};
    }

    /* ═════════ 📸 Une photo par an ═════════ */
    /** les années de sa vie (naissance → décès ou aujourd'hui) avec la photo choisie, sinon une photo de cette année-là */
    function yearPhotos(photos, chosen, {birth, death, today} = {}) {
        const ys = (photos || []).map(p => p.year).filter(Boolean);
        const y0 = yearOf(birth) || (ys.length ? Math.min(...ys) : null), y1 = yearOf(death) || Number(String(today || isoOf(new Date())).slice(0, 4));
        if (!y0 || y1 < y0 || y1 - y0 > 60) return [];
        const out = [];
        for (let y = y0; y <= y1; y++) { const id = Number(chosen?.[y] || chosen?.[String(y)]) || 0; const p = (photos || []).find(x => x.id === id) || (id ? null : (photos || []).find(x => x.year === y)); out.push({year: y, photo: p || null, chosen: !!id && !!p}); }
        return out;
    }

    /* ═════════ 🐶 Dossier du petit à remettre (le nom de la nouvelle famille n'y est jamais) ═════════ */
    const scrubPup = p => { const o = JSON.parse(JSON.stringify(p || {})); ['adopter', 'adopter_hidden', 'private', 'private_text', 'adoptant'].forEach(k => delete o[k]); if (o.data) ['adopter', 'private'].forEach(k => delete o.data[k]); return o; };
    function pupKitModel(src, kit = {}) {
        const s = scrubPup(src), pup = s.pup?.data || {}, kid = s.kid?.data || {}, m = s.mother || {};
        const vac = [...(pup.vac || []).map(v => ({date: frOf(v[0]) || v[0], what: v[1]})), ...(kid.vaccines || []).map(v => ({date: v.date, what: v.vaccine, next: v.next}))];
        const w = (pup.weights || []).slice(-1)[0];
        return {name: s.kid?.title || pup.name || '', sex: kid.sex || pup.sex || '', color: kid.color || pup.color || '', birth: kid.birth_date || frOf(s.pup?.litter) || '',
            species: kid.species || m.species || '', breed: kid.breed || m.breed || '', ident: {microchip: kid.microchip || '', tattoo: kid.tattoo || '', passport: kid.passport || '', registry: [kid.registry, kid.registration].filter(Boolean).join(' · ')},
            vaccines: vac, weight: w ? {date: frOf(w[0]) || w[0], g: w[1]} : null, weaned: frOf(pup.weaned), mother: m.title || '', motherReg: m.registration || '', sire: s.sire || kid.sire_name || '', affix: m.affix || '',
            food: kit.food ?? (kid.food || m.food || ''), advice: kit.advice ?? '', next: kit.next ?? ''};
    }

    /* ═════════ 🕊 Sa dernière demeure ═════════ */
    const RESTING_KINDS = [['cremation', '🔥 Crémation'], ['burial', '⚱️ Inhumation'], ['other', 'Autre']];

    const CORE = {isoOf, parseIso, addDays, diffDays, toIso, frOf, yearOf, kgText, euro, euroInt, cents, num,
        SYMPTOMS, symptomScore, symptomDays, symptomOnset, symptomSeries, targetGap, targetBand, targetText, growthBand, litterAlert, SHOW_LITTER, pharmaState,
        contractYear, claimExpected, insuranceYear, PAPERS, papersFor, LEGI_CODE_RURAL, budgetForecast, mondayOf, weekDays, choreWho, trainingLoad,
        CONTEST_COLS, DISCIPLINES, contestSeries, LIFE_KINDS, lifeSorted, lifeStory, lifeMapPoints, yearPhotos, scrubPup, pupKitModel, RESTING_KINDS};
    if (typeof module === 'object' && module.exports) module.exports = CORE;
    if (root) root.LCNDA_SUIVI_PLUS3_CORE = CORE;
})(typeof window !== 'undefined' ? window : null);
