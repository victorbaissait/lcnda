/* LCNDA — ⚖️ Dossiers de succession, quatorze ajouts : calculs sans écran (window.LCNDA_SUCC_P4 ; aussi require() dans Node).
 * Écrans : heritage-successoral-plus4.js ; serveur : lib/successoral_plus4.php ; essai : tests/test-successoral-plus4.js.
 *  🧾 inventaire (actif, passif, actif net ; reprend la 🧰 Boîte à outils) · 🎁 rapport des donations et part de chacun en euros
 *  (les parts viennent du moteur de dévolution existant, jamais d'un autre) · 🛡 assurances-vie (à part de la succession) ·
 *  ✍️ délais d'option (C. civ. art. 771 et 772, « à vérifier ») · 🧒 étapes d'un héritier protégé · 🔮 « et si… » (avant / après) ·
 *  📄 brouillon de la 2705 (noms de rubriques seulement) · 🗺 pièces par mairie ou archives · 📋 modèles · 📅 rapport annuel (CSV, page).
 * Règle : l'app range, additionne et rappelle ; elle ne calcule aucun impôt et n'invente ni taux ni numéro d'article.
 */
(function (root, factory) {
    const req = n => (typeof require === 'function' ? require(n) : null);
    const m = factory(root && root.LCNDA_SUCC_OUTILS ? root.LCNDA_SUCC_OUTILS : req('./heritage-successoral-outils-core.js'), root && root.LCNDA_SUCC_P3 ? root.LCNDA_SUCC_P3 : req('./heritage-successoral-plus3-core.js'));
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_SUCC_P4 = m;
})(typeof window !== 'undefined' ? window : null, (O, C3) => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const T0 = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));

    /* ═════ Les outils de l'onglet (l'ordre de la barre) ═════ */
    const TOOLS = [
        ['inv', '🧾', 'Inventaire'], ['immo', '🏡', 'Biens immobiliers'], ['av', '🛡', 'Assurances-vie'], ['don', '🎁', 'Donations antérieures'],
        ['option', '✍️', 'Options des héritiers'], ['protect', '🧒', 'Mineurs et protégés'], ['simu', '🔮', 'Et si…'], ['f2705', '📄', 'Brouillon 2705'],
        ['rdv', '📅', 'Rendez-vous'], ['pieces', '🗺', 'Pièces à obtenir'],
    ];
    /* ═════ Les liens officiels (ouverts dans le navigateur, jamais lus par l'app) ═════ */
    const LF = q => `https://www.legifrance.gouv.fr/search/code?tab_selection=code&searchField=ALL&query=${encodeURIComponent(q)}&page=1&init=true`;
    const LINKS = {
        f2705: 'https://www.impots.gouv.fr/formulaire/2705/declaration-de-succession',
        cgi990I: LF('Code général des impôts article 990 I'),
        cgi757B: LF('Code général des impôts article 757 B'),
        civ771: LF('Code civil article 771'),
        civ772: LF('Code civil article 772'),
        civ843: LF('Code civil article 843'),
        civ507: LF('Code civil article 507-1'),
    };
    const INV_KINDS = [['bien', 'Bien (meubles, véhicule, objets)'], ['compte', 'Compte, livret, titres'], ['dette', 'Dette'], ['funeraire', 'Frais funéraires']];
    const IMMO_NATURE = [['maison', 'Maison'], ['appartement', 'Appartement'], ['terrain', 'Terrain'], ['bois', SENS('Bois', 'woods')], ['agricole', 'Terre agricole'], ['autre', 'Autre']];
    const AV_STATUS = [['a_verifier', 'À vérifier'], ['declare', 'Déclaré par l’assureur'], ['verse', 'Versé aux bénéficiaires']];
    const DON_KINDS = [['don_manuel', 'Don manuel'], ['donation_notariee', 'Donation chez le notaire'], ['donation_partage', 'Donation-partage'], ['present_usage', 'Présent d’usage'], ['autre', 'Autre']];
    const DON_RAPPORT = [['a_verifier', 'À vérifier'], ['oui', 'Rapportable'], ['non', 'Hors part (non rapportable)']];
    const OPTIONS = [['attente', 'Pas encore d’option'], ['pure_simple', 'Acceptation pure et simple'], ['actif_net', 'Acceptation à concurrence de l’actif net'], ['renonciation', 'Renonciation']];
    const MESURES = [['minorite', 'Mineur (administration légale ou tutelle)'], ['tutelle', 'Tutelle'], ['curatelle', 'Curatelle'], ['habilitation', 'Habilitation familiale'], ['mandat', 'Mandat de protection future'], ['autre', 'Autre mesure']];
    /** 🧒 les démarches en plus (liste de contrôle) ; quelles étapes selon la mesure : une aide, à vérifier avec le notaire */
    const PROTECT_STEPS = [
        ['jugement', 'Copie du jugement ou de l’ordonnance qui organise la mesure'],
        ['pouvoir', 'Identité et pouvoirs du représentant (tuteur, curateur, personne habilitée, parent)'],
        ['juge_option', 'Autorisation du juge des tutelles (ou du conseil de famille) pour accepter ou renoncer — à vérifier selon la mesure'],
        ['juge_partage', 'Autorisation pour le partage amiable — à vérifier selon la mesure'],
        ['assistance', 'Assistance du curateur aux actes (signature à deux)'],
        ['compte', 'Compte de gestion ou inventaire à remettre au juge'],
        ['notaire', 'Notaire prévenu de la mesure'],
    ];
    const STEPS_OF = {minorite: ['jugement', 'pouvoir', 'juge_option', 'juge_partage', 'compte', 'notaire'], tutelle: ['jugement', 'pouvoir', 'juge_option', 'juge_partage', 'compte', 'notaire'],
        curatelle: ['jugement', 'pouvoir', 'assistance', 'notaire'], habilitation: ['jugement', 'pouvoir', 'juge_option', 'notaire'], mandat: ['jugement', 'pouvoir', 'notaire'], autre: PROTECT_STEPS.map(s => s[0])};
    const protectSteps = mesure => (STEPS_OF[mesure] || STEPS_OF.autre).map(k => PROTECT_STEPS.find(s => s[0] === k));
    /** 📋 les modèles de dossier (les mêmes étapes que lib/successoral_plus4.php, SUCC_P4_TEMPLATES) */
    const TEMPLATES = [
        {key: 'simple', icon: '📄', label: 'Succession simple', hint: 'Acte de décès, arbre, héritiers contactés, contrats, remise au notaire.', steps: [[7, 'Obtenir l’acte de décès'], [30, 'Établir l’arbre de dévolution'], [45, 'Retrouver et contacter les héritiers'], [75, 'Contrats de révélation signés'], [90, 'Remise du dossier au notaire']]},
        {key: 'etranger', icon: '🌍', label: 'Héritiers à l’étranger', hint: 'En plus : Service central d’état civil, consulat, apostille, traductions.', steps: [[7, 'Obtenir l’acte de décès'], [21, 'Demander les actes au Service central d’état civil (Nantes)'], [30, 'Écrire au consulat du pays de résidence'], [45, 'Apostille ou légalisation des actes étrangers'], [60, 'Traductions par un traducteur assermenté'], [90, 'Contrats de révélation signés'], [120, 'Remise du dossier au notaire']]},
        {key: 'vacante', icon: '🏚', label: 'Succession vacante', hint: 'Aucun héritier connu ou tous renoncent : curatelle, inventaire, publicité.', steps: [[7, 'Constater qu’aucun héritier n’est connu ou que tous renoncent'], [30, 'Requête au juge pour la curatelle (succession vacante)'], [60, 'Curateur nommé : transmettre le dossier'], [90, 'Inventaire et publicité'], [180, 'Suivi de la réalisation de l’actif']]},
    ];

    /* ═════ Dates ═════ */
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
    function addMonths(iso, n) {
        if (!okDate(iso)) return '';
        const [y, m, d] = iso.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
        return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
    }
    const daysBetween = (a, b) => (okDate(a) && okDate(b) ? Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5) : null);

    /* ═════ 🧾 Inventaire : l'actif, le passif, l'actif net (centimes) ═════ */
    /** p4 = D.p4.items, p3 = D.p3.items : rien n'est recopié, la Boîte à outils est relue telle quelle */
    function inventory(p4 = {}, p3 = {}) {
        const lines = [];
        for (const x of p4.actif || []) if (x.amount_cents != null) lines.push({src: 'inv', id: x.id, kind: x.kind, side: ['dette', 'funeraire'].includes(x.kind) ? 'passif' : 'actif', label: x.label, cents: Number(x.amount_cents)});
        for (const x of p4.immo || []) if (x.value_cents != null) lines.push({src: 'immo', id: x.id, kind: 'immo', side: 'actif', label: x.label, cents: Number(x.value_cents)});
        for (const x of p3.bien || []) if (x.value_cents != null) lines.push({src: 'p3bien', id: x.id, kind: 'bien', side: 'actif', label: x.label, cents: Number(x.value_cents)});
        for (const x of p3.compte || []) if (x.status === 'trouve' && x.kind !== 'assurance_vie' && x.amount_cents != null) lines.push({src: 'p3compte', id: x.id, kind: 'compte', side: 'actif', label: x.org, cents: Number(x.amount_cents)});
        for (const x of p3.dette || []) if (x.status !== 'payee' && x.amount_cents != null) lines.push({src: 'p3dette', id: x.id, kind: 'dette', side: 'passif', label: x.creancier, cents: Number(x.amount_cents)});
        const sum = f => lines.filter(f).reduce((s, l) => s + l.cents, 0);
        const by = {}; for (const l of lines) by[l.kind] = (by[l.kind] || 0) + l.cents;
        const actif = sum(l => l.side === 'actif'), passif = sum(l => l.side === 'passif');
        return {lines, actif, passif, net: actif - passif, by, any: lines.length > 0};
    }

    /* ═════ 🎁 Donations : la valeur retenue et le rapport ═════ */
    const donValue = d => (d.value_now != null ? Number(d.value_now) : d.value_then != null ? Number(d.value_then) : 0);
    /** le partage en euros : masse = actif net + donations rapportables ; part de chacun dans la masse − ce qu'il a déjà reçu.
     *  Les parts (rows) viennent du moteur de dévolution (R.rows) ; les centimes sont répartis par O.splitCents (le total tombe juste). */
    function partage(rows, netCents, dons = []) {
        const heirs = (rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
        const rap = new Map(); let rapTotal = 0;
        for (const d of dons || []) { if (d.rapportable !== 'oui' || !d.person_id) continue; if (!heirs.some(h => Number(h.id) === Number(d.person_id))) continue; const v = donValue(d); rap.set(Number(d.person_id), (rap.get(Number(d.person_id)) || 0) + v); rapTotal += v; }
        const masse = Number(netCents || 0) + rapTotal;
        const split = O.splitCents(BigInt(Math.max(0, masse)), heirs.map(h => ({id: h.id, share: h.share})));
        const by = new Map(split.map(s => [s.id, Number(s.cents)]));
        const lines = heirs.map(h => { const theo = by.get(h.id) || 0, r = rap.get(Number(h.id)) || 0; return {id: h.id, name: h.name, kin: h.kin, share: h.share, theo, rapport: r, recoit: theo - r, over: theo - r < 0}; });
        return {masse, rapport: rapTotal, net: Number(netCents || 0), lines, ok: masse >= 0};
    }
    /** pour 💶 Droit et parts (liberalites) : les donations en euros, « hors part » si non rapportables */
    const droitDonations = dons => (dons || []).filter(d => d.person_id).map(d => ({to: Number(d.person_id), amount: String(Math.round(donValue(d) / 100)), hors: d.rapportable === 'non'}));

    /* ═════ 🛡 Assurances-vie : hors succession ; la part de chaque bénéficiaire ═════ */
    function assurances(list) {
        let capital = 0, avant = 0, apres = 0;
        const benef = new Map();
        const rows = (list || []).map(c => {
            const cap = Number(c.capital || 0); capital += cap; avant += Number(c.primes_avant || 0); apres += Number(c.primes_apres || 0);
            const parts = (c.benef || []).map(b => ({name: b.name, person_id: b.person_id || null, frac: b.frac, cents: C3.partValue(cap, b.frac)}));
            for (const p of parts) { const k = p.person_id ? `p${p.person_id}` : `n${p.name}`; const o = benef.get(k) || {name: p.name, person_id: p.person_id, cents: 0}; o.cents += p.cents || 0; benef.set(k, o); }
            return {...c, parts, sum: C3.shareSum(c.benef || [])};
        });
        return {rows, capital, avant, apres, benef: [...benef.values()]};
    }

    /* ═════ ✍️ Options : les délais (rappel ; la règle exacte se lit sur Légifrance) ═════ */
    function optionDeadline(x, deathIso, today) {
        if (x.choice && x.choice !== 'attente') return {state: 'done'};
        if (okDate(x.sommation)) { const end = addMonths(x.sommation, 2); return {state: 'sommation', end, days: daysBetween(today, end)}; }
        if (!okDate(deathIso)) return {state: 'unknown'};
        const from = addMonths(deathIso, 4);
        return {state: 'wait', from, days: daysBetween(today, from)};
    }

    /* ═════ 🔮 Et si… : la même dévolution, un statut changé (le moteur existant, passé en argument) ═════ */
    function simulate(computeFn, D, pid, status) {
        const before = computeFn(D);
        const ov = JSON.parse(JSON.stringify(D.overrides || {}));
        ov[pid] = {...(ov[pid] || {}), status};
        const after = computeFn({...D, overrides: ov});
        const heirs = R => new Map((R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0').map(r => [r.id, r]));
        const a = heirs(before), b = heirs(after), ids = [...new Set([...a.keys(), ...b.keys()])];
        const rows = ids.map(id => { const x = a.get(id), y = b.get(id); return {id, name: (y || x).name, kin: (y || x).kin, before: x ? x.share : '0', after: y ? y.share : '0', change: !x ? 'in' : !y ? 'out' : x.share !== y.share ? 'changed' : 'same'}; });
        return {before, after, rows, changed: rows.some(r => r.change !== 'same'), error: after?.error || null};
    }

    /* ═════ 📄 Brouillon de la 2705 : les rubriques (noms seulement) remplies d'après le dossier ═════ */
    function form2705(D, R, {t = T0, money = c => String(c)} = {}) {
        const it = D.p4?.items || {}, inv = inventory(it, D.p3?.items || {}), av = assurances(it.av || []);
        const heirs = (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
        const rows = [];
        const sec = (title, lines) => rows.push({title: t(title), lines: lines.length ? lines : [[t('(rien de noté dans le dossier)'), '']]});
        sec('Le défunt', [[t('Nom'), D.deceased || ''], [t('Date du décès'), D.death_date_text || ''], [t('Lieu du décès'), D.death_place_text || ''], [t('Dernier domicile'), D.last_address || ''], [t('Testament'), D.testament || '']]);
        sec('Les héritiers, légataires et donataires', [...(R?.confirm || []).map(c => [t('À confirmer'), c]), ...heirs.map(h => [h.name, `${h.kin || ''} · ${h.share}`])]);
        sec('Les donations antérieures', (it.don || []).map(d => [`${d.donee || ''}${d.day ? ` (${d.day})` : ''}`, `${money(donValue(d))} · ${t((DON_RAPPORT.find(o => o[0] === d.rapportable) || DON_RAPPORT[0])[1])}`]));
        sec('Les contrats d’assurance-vie (à part)', av.rows.map(c => [`${c.assureur}${c.contrat ? ` · ${c.contrat}` : ''}`, `${money(Number(c.capital || 0))} · ${t('primes avant 70 ans')} ${money(Number(c.primes_avant || 0))} · ${t('après 70 ans')} ${money(Number(c.primes_apres || 0))}`]));
        sec('L’actif : immeubles', (it.immo || []).map(b => [`${b.label}${b.commune ? ` · ${b.commune}` : ''}${b.section || b.numero ? ` · ${t('cadastre')} ${b.section || ''} ${b.numero || ''}` : ''}`, b.value_cents != null ? money(Number(b.value_cents)) : '']));
        sec('L’actif : biens et comptes', inv.lines.filter(l => l.side === 'actif' && l.kind !== 'immo').map(l => [l.label, money(l.cents)]));
        sec('Le passif : dettes et frais funéraires', inv.lines.filter(l => l.side === 'passif').map(l => [l.label, money(l.cents)]));
        sec('Récapitulatif', [[t('Total de l’actif'), money(inv.actif)], [t('Total du passif'), money(inv.passif)], [t('Actif net'), money(inv.net)]]);
        return {rows, inv, av};
    }
    function form2705Text(F) { return F.rows.map(s => `${s.title}\n${s.lines.map(l => `  ${l[0]}\t${l[1]}`).join('\n')}`).join('\n\n'); }

    /* ═════ 🗺 Pièces : les groupes « Mairie de X » de groupMissing, rangés mairie / archives ═════ */
    const ARCHIVE_AGE = 75; // un acte de plus de 75 ans est d'ordinaire versé aux archives départementales (à vérifier : naissances et mariages)
    /** groups = C2.groupMissing(D, P) ({service, place, keys, items}) ; acts = D.acts (l'année de chaque acte) */
    function piecesByPlace(groups, acts = {}, nowYear = new Date().getFullYear()) {
        const out = [];
        for (const g of groups || []) {
            const years = (g.keys || []).map(k => { const a = acts?.[k] || {}; return Number(String(a.year || a.date || a.date_text || '').match(/\d{4}/)?.[0]); }).filter(Boolean);
            const old = years.length > 0 && years.every(y => nowYear - y > ARCHIVE_AGE);
            out.push({service: g.service, city: g.place || '', where: !g.place ? 'unknown' : old ? 'archives' : 'mairie', items: g.items || [], keys: g.keys || [], count: (g.keys || []).length, years});
        }
        const W = {mairie: 0, archives: 1, unknown: 2};
        return out.sort((a, b) => W[a.where] - W[b.where] || b.count - a.count || a.city.localeCompare(b.city, 'fr'));
    }

    /* ═════ 📅 Le rapport annuel : CSV et page imprimable (tout échappé ; aucun nom d'héritier) ═════ */
    const hm = m => `${Math.floor((m || 0) / 60)} h ${String((m || 0) % 60).padStart(2, '0')}`;
    function reportCsv(r, {t = T0, euros = c => (c / 100).toFixed(2)} = {}) {
        const cell = v => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
        const lines = [[t('Rapport annuel'), r.year], [t('Dossiers ouverts'), r.opened], [t('Dossiers clos ou remis'), r.closed], [t('Dossiers suivis dans l’année'), r.active], [t('Héritiers trouvés'), r.heirs],
            [t('Facturé HT (€)'), euros(r.ht)], [t('Facturé TTC (€)'), euros(r.ttc)], [t('Temps passé (heures)'), ((r.minutes || 0) / 60).toFixed(1)], [t('Durée moyenne d’un dossier (jours)'), r.avg_days ?? ''], [],
            [t('Mois'), t('Ouverts'), t('Clos ou remis'), t('Temps (heures)'), t('Facturé HT (€)')], ...(r.months || []).map(m => [m.month, m.opened, m.closed, ((m.minutes || 0) / 60).toFixed(1), euros(m.ht)])];
        return '﻿' + lines.map(l => l.map(cell).join(';')).join('\r\n');
    }
    function reportHtml(r, {t = T0, money = c => String(c), title = ''} = {}) {
        const tile = (l, v) => `<div style="border:1.5pt solid #000;padding:4pt 8pt;min-width:34mm"><small>${esc(l)}</small><b style="display:block;font-size:16pt">${esc(v)}</b></div>`;
        return `<section data-k-page style="font:10.5pt/1.45 Arial,sans-serif"><h1 style="font-size:15pt;margin:0 0 8px">${esc(title || t('Rapport annuel {y}', {y: r.year}))}</h1>
            <div style="display:flex;flex-wrap:wrap;gap:6pt;margin-bottom:10pt">${tile(t('Dossiers ouverts'), r.opened)}${tile(t('Dossiers clos ou remis'), r.closed)}${tile(t('Héritiers trouvés'), r.heirs)}${tile(t('Facturé HT'), money(r.ht))}${tile(t('Temps passé'), hm(r.minutes))}${tile(t('Durée moyenne'), r.avg_days == null ? '—' : t('{n} jours', {n: r.avg_days}))}</div>
            <table style="width:100%;border-collapse:collapse" border="1" cellpadding="5"><thead><tr><th>${esc(t('Mois'))}</th><th>${esc(t('Ouverts'))}</th><th>${esc(t('Clos ou remis'))}</th><th>${esc(t('Temps'))}</th><th>${esc(t('Facturé HT'))}</th></tr></thead>
            <tbody>${(r.months || []).map(m => `<tr><td>${esc(m.month)}</td><td>${m.opened}</td><td>${m.closed}</td><td>${esc(hm(m.minutes))}</td><td>${esc(money(m.ht))}</td></tr>`).join('')}</tbody></table>
            <p style="font-size:9pt;margin-top:10px">${esc(t('Chiffres tirés des dossiers, du temps noté (💶 Temps et frais) et des factures émises. Aucun nom d’héritier.'))}</p></section>`;
    }
    /** 📊 les barres (SVG, sans bibliothèque) : une par mois ; valeurs >= 0 */
    function barsSvg(points, {w = 640, h = 180, label = p => p.k, value = p => p.v, fmt = v => String(v), aria = ''} = {}) {
        const max = Math.max(1, ...points.map(value)); const n = Math.max(1, points.length), bw = Math.max(6, (w - 20) / n - 6);
        return `<svg class="sp4-bars" viewBox="0 0 ${w} ${h + 34}" role="img" aria-label="${esc(aria)}"><line x1="10" y1="${h}" x2="${w - 10}" y2="${h}" class="sp4-axis"/>${points.map((p, i) => {
            const v = value(p), bh = Math.round(v / max * (h - 18)), x = 10 + i * ((w - 20) / n) + 3;
            return `<g><rect x="${x.toFixed(1)}" y="${h - bh}" width="${bw.toFixed(1)}" height="${bh}" class="sp4-bar"><title>${esc(label(p))} : ${esc(fmt(v))}</title></rect><text x="${(x + bw / 2).toFixed(1)}" y="${h + 14}" text-anchor="middle" class="sp4-bar-l">${esc(String(label(p)).slice(-2))}</text></g>`;
        }).join('')}</svg>`;
    }

    return {esc, TOOLS, LINKS, INV_KINDS, IMMO_NATURE, AV_STATUS, DON_KINDS, DON_RAPPORT, OPTIONS, MESURES, PROTECT_STEPS, protectSteps, TEMPLATES, ARCHIVE_AGE,
        okDate, addMonths, daysBetween, inventory, donValue, partage, droitDonations, assurances, optionDeadline, simulate, form2705, form2705Text, piecesByPlace, reportCsv, reportHtml, barsSvg, hm};
});
