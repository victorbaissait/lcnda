/* LCNDA — ⚖️ Successoral, dix outils de plus (🧰 Boîte à outils d'un dossier) : calculs sans écran (window.LCNDA_SUCC_P3 ; aussi require() dans Node).
 * Écrans : heritage-successoral-plus3.js ; serveur : lib/successoral_plus3.php ; essai : tests/test-successoral-plus3.js.
 *  🏠 quotes-parts en fractions exactes (BigInt) : « 1/3 », « 50 % », « 0,25 » ; la somme doit faire 1 (sinon un avertissement) ;
 *  🗄 fin de conservation = date de clôture + N ans (29 février → 28) ; ⚱️ échéance d'une concession = début + durée ;
 *  🧾 dettes : total restant dû comparé à l'actif ; 💼 rentabilité : temps, frais, honoraires attendus, gain par heure ;
 *  🧭 tournée : page imprimable (adresses tapées par l'utilisateur, rien n'est cherché en ligne).
 * Règle : l'app range, additionne et rappelle ; elle ne décide rien (ni l'acceptation d'une succession, ni un partage).
 */
(function (root, factory) {
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_SUCC_P3 = m;
})(typeof window !== 'undefined' ? window : null, () => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════ Les dix outils (l'ordre de la boîte) ═════ */
    const TOOLS = [
        ['compte', '🏦', 'Comptes et contrats oubliés'], ['etranger', '🌍', 'Héritiers à l’étranger'], ['bien', '🏠', 'Biens en indivision'],
        ['vacante', '🏚', 'Succession vacante'], ['rent', '💼', 'Rentabilité du dossier'], ['keep', '🗄', 'Conservation et purge'],
        ['conc', '⚱️', 'Concessions funéraires'], ['dette', '🧾', 'Dettes et créanciers'], ['desac', '🤝', 'Désaccords entre héritiers'], ['visite', '🧭', 'Tournée de visites'],
    ];
    /** 🏦 où chercher (liste de contrôle) ; les deux liens sont seulement ouverts dans le navigateur, rien n'est envoyé */
    const LINKS = {ciclade: 'https://ciclade.caissedesdepots.fr/', agira: 'https://www.agira.asso.fr/'};
    const ACCOUNTS = [
        ['ciclade', 'Ciclade (Caisse des dépôts) : comptes et contrats inactifs transférés', 'ciclade'],
        ['agira', 'Agira : contrats d’assurance-vie dont on est peut-être bénéficiaire', 'agira'],
        ['ficoba', 'FICOBA (fichier des comptes bancaires) : demandé par le notaire'],
        ['ficovie', 'FICOVIE (contrats de capitalisation et d’assurance-vie) : demandé par le notaire'],
        ['banques', 'Les banques connues du défunt (relevés, chéquiers, courriers)'],
        ['epargne_salariale', 'Épargne salariale (anciens employeurs)'],
        ['retraite', 'Caisses de retraite et retraites complémentaires'],
        ['coffre', 'Coffre-fort à la banque'],
    ];
    const ACC_KINDS = [['banque', 'Compte bancaire'], ['assurance_vie', 'Assurance-vie'], ['livret', 'Livret d’épargne'], ['epargne_salariale', 'Épargne salariale'], ['retraite', SENS('Retraite', 'pension')], ['coffre', 'Coffre-fort'], ['titres', 'Titres, actions'], ['autre', 'Autre']];
    const ACC_STATUS = [['a_chercher', 'À chercher'], ['demande', 'Demande envoyée'], ['attente', 'En attente de réponse'], ['trouve', 'Trouvé'], ['rien', 'Rien trouvé']];
    /** 🌍 les pièces qu'un héritier à l'étranger doit souvent fournir (l'app ne dit pas laquelle est obligatoire : cela dépend du pays) */
    const ABROAD_PIECES = [['apostille', 'Apostille'], ['traduction', 'Traduction assermentée'], ['consulat', 'Passage au consulat'], ['legalisation', 'Légalisation'], ['procuration', 'Procuration signée'], ['acte_local', 'Acte d’état civil du pays']];
    const ABROAD_STATUS = [['a_faire', 'À faire'], ['en_cours', 'En cours'], ['recu', 'Pièces reçues'], ['termine', 'Terminé']];
    const BIEN_KINDS = [['immeuble', 'Maison, appartement'], ['terrain', 'Terrain'], ['compte', 'Compte, placement'], ['meubles', 'Meubles, objets'], ['parts_sociales', 'Parts de société'], ['vehicule', 'Véhicule'], ['autre', 'Autre']];
    /** 🏚 les étapes d'une succession vacante (dans cet ordre ; l'utilisateur coche, avec la date) */
    const VAC_STEPS = [
        ['constat', 'Constater qu’aucun héritier ne se présente ou que tous ont renoncé'],
        ['requete', 'Requête au tribunal judiciaire pour faire nommer un curateur (par un créancier, le notaire ou toute personne intéressée)'],
        ['curateur', 'Curateur nommé : le Domaine (service de la DGFiP chargé des successions vacantes, DNID / pôle de gestion des patrimoines privés)'],
        ['inventaire', 'Inventaire des biens et des dettes par le curateur'],
        ['publicite', 'Publicité de la vacance (pour les créanciers)'],
        ['realisation', 'Vente des biens et paiement des créanciers'],
        ['reddition', 'Compte rendu de la curatelle et clôture'],
    ];
    const VAC_SEARCH = ['succession vacante', 'curateur succession vacante', 'renonciation succession'];
    const CONC_DUREE = [['inconnue', 'Durée inconnue'], ['15', '15 ans'], ['30', '30 ans'], ['50', '50 ans'], ['temporaire', 'Temporaire (5 à 15 ans)'], ['perpetuelle', 'Perpétuelle']];
    const DEBT_STATUS = [['a_verifier', 'À vérifier'], ['declaree', 'Déclarée'], ['contestee', 'Contestée'], ['payee', 'Payée']];
    const DISPUTE_STEPS = [['note', 'Désaccord noté'], ['amiable', 'Discussion à l’amiable'], ['courrier', 'Courrier envoyé'], ['mediation_proposee', 'Médiation proposée'], ['mediation', 'Médiation en cours'], ['accord', 'Accord trouvé'], ['juge', 'Le juge est saisi']];
    const DISPUTE_STATUS = [['ouvert', 'Ouvert'], ['apaise', 'Apaisé'], ['resolu', 'Résolu']];

    /* ═════ 🏠 Fractions exactes ═════ */
    const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a || 1n; };
    const norm = (n, d) => { const g = gcd(n, d); return {n: n / g, d: d / g}; };
    /** « 1/3 », « 50 % », « 0,25 », « 1 » → {n, d} (BigInt) ; null : pas une quote-part */
    function parseFrac(text) {
        const s = String(text ?? '').trim().replace(/\s+/g, '');
        let m;
        if ((m = s.match(/^(\d{1,9})\/([1-9]\d{0,8})$/))) return norm(BigInt(m[1]), BigInt(m[2]));
        if ((m = s.match(/^(\d{1,9})(?:[.,](\d{1,6}))?(%?)$/))) {
            const dec = m[2] || '', d = 10n ** BigInt(dec.length) * (m[3] ? 100n : 1n);
            return norm(BigInt(m[1] + dec), d);
        }
        return null;
    }
    const fracStr = f => (f.d === 1n ? String(f.n) : `${f.n}/${f.d}`);
    /** la somme des quotes-parts : {ok (= 1), sum « 5/6 », bad : les lignes illisibles, missing : « 1/6 » ou over : « 1/12 » } */
    function shareSum(parts) {
        let n = 0n, d = 1n; const bad = [];
        (parts || []).forEach((p, i) => { if (!String(p?.frac ?? '').trim()) { bad.push(i); return; } const f = parseFrac(p.frac); if (!f) { bad.push(i); return; } n = n * f.d + f.n * d; d *= f.d; ({n, d} = norm(n, d)); });
        const sum = {n, d}, ok = !bad.length && n === d;
        return {ok, sum: fracStr(sum), bad, empty: !(parts || []).length, missing: n < d ? fracStr(norm(d - n, d)) : '', over: n > d ? fracStr(norm(n - d, d)) : ''};
    }
    /** la valeur d'une quote-part (centimes, arrondi à l'entier le plus proche) */
    const partValue = (cents, frac) => { const f = parseFrac(frac); if (!f || cents == null) return null; const v = BigInt(Math.round(cents)) * f.n * 2n / f.d; return Number((v + (v >= 0n ? 1n : -1n)) / 2n); };

    /* ═════ Dates ═════ */
    const okDate = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1; };
    function addYears(iso, years) {
        if (!okDate(iso) || !Number.isFinite(Number(years))) return '';
        let [y, m, d] = iso.split('-').map(Number); y += Number(years);
        if (m === 2 && d === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) d = 28;
        return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    const daysBetween = (a, b) => { if (!okDate(a) || !okDate(b)) return null; const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
    /** 🗄 la fin de conservation : clôture + N ans ; due : la date est passée */
    const retention = (closedOn, years, today) => { const until = addYears(closedOn, years); return {until, due: !!until && !!today && until <= today, days: until && today ? daysBetween(today, until) : null}; };
    /** ⚱️ l'échéance : tapée, sinon début + 15 / 30 / 50 ans ; jamais pour une concession perpétuelle ou de durée inconnue */
    function concEnd(c, today) {
        const typed = okDate(c?.echeance) ? c.echeance : '';
        const years = {15: 15, 30: 30, 50: 50}[c?.duree];
        const end = c?.duree === 'perpetuelle' ? '' : typed || (years && okDate(c?.debut) ? addYears(c.debut, years) : '');
        const days = end && today ? daysBetween(today, end) : null;
        return {end, computed: !typed && !!end, days, state: c?.duree === 'perpetuelle' ? 'perpetual' : !end ? 'unknown' : days < 0 ? 'past' : days <= 365 ? 'soon' : 'ok'};
    }

    /* ═════ 🧾 Dettes et actif ═════ */
    function debts(items, actifCents, biens = [], comptes = []) {
        let total = 0, open = 0, paid = 0, contested = 0;
        for (const x of items || []) { const c = Number(x.amount_cents) || 0; total += c; if (x.status === 'payee') paid += c; else { open += c; if (x.status === 'contestee') contested += c; } }
        const guess = (biens || []).reduce((s, b) => s + (Number(b.value_cents) || 0), 0) + (comptes || []).filter(c => c.status === 'trouve').reduce((s, c) => s + (Number(c.amount_cents) || 0), 0);
        const typed = actifCents != null && actifCents !== '' && Number.isFinite(Number(actifCents));
        const actif = typed ? Number(actifCents) : guess;
        return {total, open, paid, contested, actif, actifTyped: typed, actifGuess: guess, balance: actif - open, over: open > actif};
    }

    /* ═════ 💼 Rentabilité (un repère pour le généalogiste ; rien de la succession) ═════ */
    function rentability(fees, {rate = 60, expected = null, received = null, commissions = 0} = {}) {
        let minutes = 0, costs = 0;
        for (const f of fees || []) { if (f.kind === 'time') minutes += Number(f.minutes) || 0; if (f.kind === 'cost') costs += Number(f.amount_cents) || 0; }
        const timeValue = Math.round(minutes / 60 * (Number(rate) || 0) * 100);
        const exp = expected != null && expected !== '' ? Number(expected) : (commissions || 0);
        const net = exp - costs;
        const perHour = minutes ? Math.round(net / (minutes / 60)) : null;
        const margin = net - timeValue;
        return {minutes, hours: Math.floor(minutes / 60), mins: minutes % 60, costs, timeValue, expected: exp, expectedFrom: expected != null && expected !== '' ? 'typed' : 'commissions', received: received != null && received !== '' ? Number(received) : null, net, perHour, margin, level: !exp ? 'unknown' : margin >= 0 ? 'ok' : net >= 0 ? 'thin' : 'loss'};
    }

    /* ═════ 🧭 La tournée : la page à imprimer (tout échappé) ═════ */
    function tourHtml(stops, {title = '', T = s => s, fmtDate = s => s} = {}) {
        const rows = (stops || []).map((s, i) => `<tr><td style="font-weight:700">${i + 1}</td><td><b>${esc(s.who)}</b>${s.purpose ? `<br>${esc(s.purpose)}` : ''}</td><td style="white-space:pre-line">${esc(s.address)}${s.address && (s.cp || s.city) ? '\n' : ''}${esc([s.cp, s.city].filter(Boolean).join(' '))}</td><td>${esc(s.when ? fmtDate(s.when) : '')}</td><td>${s.done ? '✓' : '☐'}</td></tr>`).join('');
        return `<section data-k-page style="font:10.5pt/1.45 Arial,sans-serif"><h1 style="font-size:15pt;margin:0 0 8px">${esc(title)}</h1>
            <table style="width:100%;border-collapse:collapse" border="1" cellpadding="6"><thead><tr><th>#</th><th>${esc(T('Qui, pourquoi'))}</th><th>${esc(T('Adresse'))}</th><th>${esc(T('Quand'))}</th><th>${esc(T('Fait'))}</th></tr></thead><tbody>${rows}</tbody></table>
            <p style="font-size:9pt;margin-top:10px">${esc(T('Document de travail : contient des adresses de personnes vivantes, à ne pas diffuser.'))}</p></section>`;
    }
    /** ↑ ↓ : l'ordre après un déplacement (comme le serveur) */
    const move = (ids, id, dir) => { const a = [...ids], i = a.indexOf(id), j = i + (dir < 0 ? -1 : 1); if (i < 0 || j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; };

    return {esc, TOOLS, LINKS, ACCOUNTS, ACC_KINDS, ACC_STATUS, ABROAD_PIECES, ABROAD_STATUS, BIEN_KINDS, VAC_STEPS, VAC_SEARCH, CONC_DUREE, DEBT_STATUS, DISPUTE_STEPS, DISPUTE_STATUS,
        parseFrac, fracStr, shareSum, partValue, okDate, addYears, daysBetween, retention, concEnd, debts, rentability, tourHtml, move};
});
