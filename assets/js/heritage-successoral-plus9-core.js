/* LCNDA — ⚖️ Successoral, la suite (plus9) : calculs sans écran (window.LCNDA_SUCC_P9 ; aussi require() dans Node).
 * Maquette validée : docs/design/succession-suite.html (22 idées). Écrans : heritage-successoral-plus9.js ; serveur :
 * lib/successoral_plus9.php ; essai : tests/test-succ-suite.js.
 *  📜 attestation des héritiers pour la banque · 🇪🇺 certificat successoral européen (pièces, brouillon) · 🔎 attestation de
 *  recherches infructueuses · 🗂 bordereau de pièces · 📥 l'acte de notoriété lu · 🧾 rapport de fin de mission · ⏳ rétractation
 *  (14 jours) · 🕰 prescription de l'option (10 ans) · 🙊 rien de révélé avant signature · 🧪 contrôles des dates · 🔔 parts changées
 *  depuis la remise · 📈 combien d'héritiers attendre · ⚠️ très âgés d'abord · 🏠 un courrier par foyer · 📞 fiche d'appel ·
 *  🕯 démarches après un décès · 👪 expliquer la succession · 🗓 frise du dossier · 🌳 qui sort, qui entre.
 * Règle : l'app range, compare et rappelle ; elle ne décide jamais. Parts, montants, délais : indicatifs, « à vérifier ».
 * Les seuls nombres « de loi » viennent de la maquette (5 000 €, 14 jours, 10 ans, 300 jours) ; chacun a son lien officiel.
 */
(function (root, factory) {
    const req = n => (typeof require === 'function' ? require(n) : null);
    const m = factory(root && root.LCNDA_SUCC_CORE ? root.LCNDA_SUCC_CORE : req('./heritage-successoral-core.js'));
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_SUCC_P9 = m;
})(typeof window !== 'undefined' ? window : null, K => {
    'use strict';
    const T0 = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(String(s) + 'T12:00:00Z'));
    const dayN = iso => (okDate(iso) ? Math.floor(Date.parse(iso + 'T12:00:00Z') / 864e5) : null);
    const isoOfN = n => new Date(n * 864e5 + 12 * 3600e3).toISOString().slice(0, 10);
    const addDays = (iso, n) => (okDate(iso) ? isoOfN(dayN(iso) + n) : '');
    const addYears = (iso, n) => { if (!okDate(iso)) return ''; const [y, m, d] = iso.split('-').map(Number), Y = y + n, last = new Date(Date.UTC(Y, m, 0)).getUTCDate(); return `${String(Y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`; };
    const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const nm = p => (K && K.name ? K.name(p) : `${p?.first || ''} ${p?.last || ''}`.trim());
    const HEIR_ROLES = ['heir', 'parent', 'spouse'];
    const heirsOf = R => (R?.rows || []).filter(r => HEIR_ROLES.includes(r.role) && r.share !== '0');
    const dateOf = e => e?.date || (e?.year ? String(e.year) : '');

    /* ═════ Les liens officiels (ouverts dans le navigateur, jamais lus par l'app) ═════ */
    const LF = q => `https://www.legifrance.gouv.fr/search/code?tab_selection=code&searchField=ALL&query=${encodeURIComponent(q)}&page=1&init=true`;
    const SPF = q => `https://www.service-public.gouv.fr/particuliers/recherche-generale?keyword=${encodeURIComponent(q)}`;
    const LINKS = {
        cmf312: LF('Code monétaire et financier article L312-1-4'),
        conso221: LF('Code de la consommation article L221-18'),
        civ780: LF('Code civil article 780'), civ771: LF('Code civil article 771'), civ725: LF('Code civil article 725'), civ311: LF('Code civil article 311'),
        civ754: LF('Code civil article 754'), civ805: LF('Code civil article 805'), civ751: LF('Code civil article 751'), civ746: LF('Code civil article 746'), civ732: LF('Code civil article 732'),
        civ112: LF('Code civil article 112'),
        reg650: 'https://eur-lex.europa.eu/eli/reg/2012/650/oj', reg1329: 'https://eur-lex.europa.eu/eli/reg_impl/2014/1329/oj',
        spBank: SPF('succession débloquer compte bancaire du défunt attestation héritiers'),
    };

    /* ═════ 📜 1. Attestation des héritiers pour la banque (petites successions) ═════ */
    const BANK_PIECES = ['Acte de décès du défunt', 'Acte de naissance de chaque héritier', 'Pièce d’identité de chaque héritier', 'Justificatif de domicile de chaque héritier', 'Certificat d’absence d’inscription de dispositions de dernières volontés (fichier des testaments)', 'Attestation signée par tous les héritiers', 'RIB du compte qui reçoit les fonds'];
    /** les héritiers d'après le calcul, avec leur adresse connue (rien n'est inventé : un champ vide reste à remplir) */
    function bankModel(D, R, {t = T0, bank = '', amount = ''} = {}) {
        const dec = D?.graph?.persons?.[D?.deceased_id] || {};
        const heirs = heirsOf(R).map(r => ({id: r.id, name: r.name, kin: r.kin || '', share: r.share, addr: (D?.addresses?.[r.id]?.lines || D?.addresses?.[String(r.id)]?.lines || []).join(', ')}));
        return {dec: D?.deceased || nm(dec), death: [D?.death_date_text || dateOf(dec.death), D?.death_place_text || dec.death?.place || ''].filter(Boolean).join(', '), heirs, bank, amount,
            pieces: BANK_PIECES.map(p => t(p)), ceiling: t('5 000 € (plafond à vérifier : il peut changer)'), missing: heirs.filter(h => !h.addr).length};
    }
    function bankText(M, {t = T0, date = ''} = {}) {
        return [t('ATTESTATION DES HÉRITIERS'), t('(article L312-1-4 du Code monétaire et financier — à vérifier sur Légifrance)'), '',
            t('Nous, soussignés, attestons sur l’honneur :'),
            t('— que {dec} est décédé(e) {death} ;', {dec: M.dec, death: M.death || '…'}),
            t('— qu’il n’existe pas, à notre connaissance, de testament ni de contrat de mariage ;'),
            t('— que nous sommes ses seuls héritiers, à savoir :'),
            ...M.heirs.map(h => `   • ${h.name}, ${h.kin}${h.addr ? `, ${h.addr}` : ''}`),
            t('— qu’il n’y a pas de procès en cours sur la succession ;'),
            t('— que la succession ne comprend pas de bien immobilier.'), '',
            t('Nous autorisons {bank} à verser le solde des comptes du défunt, dans la limite de {ceiling}, sur le compte désigné.', {bank: M.bank || t('la banque'), ceiling: M.ceiling}),
            '', t('Fait le {d}. Signature de chaque héritier :', {d: date || '…'}), ...M.heirs.map(h => `   ${h.name} : ……………………`)].join('\n');
    }

    /* ═════ 🇪🇺 2. Certificat successoral européen : pièces et brouillon des rubriques ═════ */
    const CSE_PIECES = ['Acte de décès', 'Preuve de la dernière résidence habituelle du défunt', 'Actes d’état civil qui prouvent le lien de chaque héritier', 'Testament ou certificat d’absence de testament', 'Contrat de mariage ou de partenariat, s’il y en a un', 'Acte de notoriété, s’il est déjà fait', 'Pièce d’identité du demandeur', 'Traductions, si des pièces sont dans une autre langue'];
    const CSE_SECTIONS = [['autorite', 'Autorité qui délivre le certificat'], ['demandeur', 'Le demandeur'], ['defunt', 'Le défunt'], ['conjoint', 'Conjoint ou partenaire'], ['residence', 'Dernière résidence habituelle'], ['loi', 'Loi applicable à la succession'], ['heritiers', 'Héritiers et leurs parts'], ['testament', 'Testament ou autre disposition'], ['regime', 'Régime matrimonial'], ['biens', 'Biens visés par le certificat']];
    function cseModel(D, R, {t = T0, droit = {}} = {}) {
        const dec = D?.graph?.persons?.[D?.deceased_id] || {}, sp = heirsOf(R).find(r => r.role === 'spouse');
        const val = {
            autorite: t('Le notaire chargé de la succession : {n}', {n: D?.notary || '…'}), demandeur: '…',
            defunt: [D?.deceased || nm(dec), dateOf(dec.birth) ? t('né(e) le {d}', {d: dateOf(dec.birth)}) : '', D?.death_date_text || dateOf(dec.death) ? t('décédé(e) le {d}', {d: D?.death_date_text || dateOf(dec.death)}) : '', D?.death_place_text || ''].filter(Boolean).join(', '),
            conjoint: sp ? `${sp.name} (${sp.share})` : t('Aucun conjoint héritier dans le calcul'),
            residence: droit.residence || t('À préciser (pays et adresse)'),
            loi: droit.residence && !/^(fr|france)$/i.test(String(droit.residence).trim()) ? t('À établir : loi de la dernière résidence habituelle ({c}), sauf choix de la loi nationale', {c: droit.residence}) : t('Loi française (dernière résidence habituelle en France), à confirmer'),
            heritiers: heirsOf(R).map(r => `${r.name} — ${r.kin} — ${r.share}`).join(' ; ') || '…',
            testament: D?.testament || t('Aucun connu'), regime: '…', biens: droit.biens_etranger ? t('Des biens à l’étranger : à lister') : '…'};
        return {sections: CSE_SECTIONS.map(([k, l]) => ({k, label: t(l), value: val[k]})), pieces: CSE_PIECES.map(p => t(p)), abroad: !!(droit.residence && !/^(fr|france)$/i.test(String(droit.residence).trim())) || !!droit.biens_etranger || !!(droit.nationalite && !/^(fr|francaise|française|france)$/i.test(String(droit.nationalite).trim()))};
    }

    /* ═════ 🔎 3. Attestation de recherches infructueuses ═════ */
    /** rows : les recherches de l'héritier (op p2_research : date, where, what, result, negative) */
    function researchModel(D, pid, rows, {t = T0, today = todayIso(), negOnly = false} = {}) {
        const p = D?.graph?.persons?.[pid] || {}, c = K?.contactOf ? K.contactOf(D, pid) : {state: ''};
        const list = (rows || []).filter(r => !negOnly || r.negative).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
        return {name: nm(p), born: [dateOf(p.birth), p.birth?.place].filter(Boolean).join(', '), state: c.state, since: c.at || '', rows: list, today, n: list.length, neg: list.filter(r => r.negative).length,
            title: t('Attestation de recherches infructueuses'), lead: t('Je soussigné(e), généalogiste chargé(e) du dossier {d}, atteste avoir mené les recherches suivantes pour retrouver {n}, sans résultat à ce jour :', {d: D?.number || '…', n: nm(p)})};
    }

    /* ═════ 🗂 4. Bordereau de pièces numéroté (la même numérotation que le tableau de dévolution : P1, P2…) ═════ */
    function bordereau(D, P, {only = 'have'} = {}) {
        const list = P?.list || [], issued = D?.p2?.issued || {};
        const rows = list.map((p, i) => ({n: i + 1, ref: `P${i + 1}`, key: p.key, what: p.what, act: p.act || '', state: p.state, issued: issued[p.key]?.on || '', person_id: p.person_id}))
            .filter(r => only === 'all' || r.state === 'have');
        const refsOf = id => { const common = (P?.groups || []).find(g => g.key === 'common')?.items.map(i => i.key) || []; const keys = new Set([...common, ...(P?.perHeir?.[id] || [])]); return rows.filter(r => keys.has(r.key)).map(r => r.ref); };
        return {rows, refsOf, total: list.length};
    }
    /** le bordereau remis : les pièces ajoutées depuis (« à refaire ») */
    function bordereauLate(stored, B) { if (!stored?.keys) return []; const had = new Set(stored.keys); return B.rows.filter(r => !had.has(r.key)); }

    /* ═════ 📥 5. L'acte de notoriété lu : une ligne proposée par héritier (nom et part) ═════ */
    const SHARE_RE = /(\d+)\s*\/\s*(\d+)|(\d+(?:[.,]\d+)?)\s*%|\b(la moiti[eé]|moiti[eé]|un tiers|tiers|un quart|quart|la totalit[eé]|totalit[eé])\b/i;
    const WORDS = {moitie: '1/2', 'la moitie': '1/2', tiers: '1/3', 'un tiers': '1/3', quart: '1/4', 'un quart': '1/4', totalite: '1', 'la totalite': '1'};
    function notoLines(text) {
        const out = [], seen = new Set();
        for (const raw of String(text || '').replace(/\r/g, '').split(/\n+/)) {
            const l = raw.replace(/\s+/g, ' ').trim(); if (!l) continue;
            const m = l.match(SHARE_RE); if (!m) continue;
            const names = [...l.matchAll(/\b((?:[A-ZÉÈÀÂÎÔÛÇ][a-zéèêàâîôûçë]+[- ]){1,3}[A-ZÉÈÀÂÎÔÛÇ][A-ZÉÈÀÂÎÔÛÇ' -]{1,40}[A-ZÉÈÀÂÎÔÛÇ])\b/g)].map(x => x[1].trim());
            if (!names.length) continue;
            const share = m[1] ? `${m[1]}/${m[2]}` : m[3] ? `${m[3].replace(',', '.')} %` : WORDS[fold(m[4])] || '';
            const name = names[0].replace(/^(?:Monsieur|Madame|Mademoiselle|Mme|Mlle|M)\.?\s+/, ''), k = fold(name);
            if (!share || seen.has(k)) continue; seen.add(k);
            out.push({name, share, line: l});
        }
        return out;
    }
    const notoText = lines => lines.map(x => `${x.name} ${x.share}`).join('\n');

    /* ═════ 🧾 6. Rapport de fin de mission ═════ */
    function missionModel(D, R, P, {t = T0, research = {}, today = todayIso()} = {}) {
        const f = K?.fees ? K.fees(D?.fees || []) : {minutes: 0};
        const heirs = heirsOf(R);
        const lost = heirs.filter(h => K?.contactOf && K.contactOf(D, h.id).state === 'introuvable');
        const neg = Object.entries(research).flatMap(([pid, rows]) => (rows || []).filter(r => r.negative).map(r => ({...r, who: nm(D?.graph?.persons?.[pid])})));
        const pc = P?.counts || {have: 0, total: 0};
        return {title: t('Rapport de fin de mission'), number: D?.number || '', today,
            question: t('Retrouver les héritiers de {d}, décédé(e) {w}, à la demande de {n}.', {d: D?.deceased || '…', w: D?.death_date_text || D?.death_iso || '…', n: D?.notary || t('le mandant')}),
            heirs: heirs.map(h => ({name: h.name, kin: h.kin || '', share: h.share, lost: lost.includes(h)})), pieces: {have: pc.have || 0, total: pc.total || 0},
            neg, time: `${Math.floor((f.minutes || 0) / 60)} h ${String((f.minutes || 0) % 60).padStart(2, '0')}`, minutes: f.minutes || 0, lost: lost.length};
    }

    /* ═════ ⏳ 7. Délai de rétractation de 14 jours (contrat signé hors du cabinet ou à distance) ═════ */
    const RETRACT_MODES = [['hors', 'Signé hors du cabinet (chez l’héritier, ailleurs)', 'le délai s’applique en principe', 'à vérifier au cas par cas'], ['distance', 'Signé à distance (courrier, courriel)', 'le délai s’applique en principe', 'la date de départ peut varier'], ['cabinet', 'Signé au cabinet', 'pas de délai à suivre ici', 'à vérifier si le contrat a été préparé ailleurs']];
    function retract(signed, mode = 'hors', today = todayIso()) {
        if (!okDate(signed) || mode === 'cabinet') return {applies: false};
        const end = addDays(signed, 14), left = dayN(end) - dayN(today);
        return {applies: true, end, left, open: left >= 0, start: addDays(end, 1)};
    }

    /* ═════ 🕰 8. Prescription de l'option : 10 ans après le décès (art. 780), à côté des options (art. 771) ═════ */
    function prescription(D, R, {today = todayIso()} = {}) {
        const death = D?.death_iso; const opts = D?.p4?.items?.option || [];
        return heirsOf(R).map(h => {
            const op = opts.find(x => Number(x.person_id) === h.id);
            const done = !!(op && op.choice && op.choice !== 'attente');
            if (!okDate(death)) return {id: h.id, name: h.name, state: 'nodate', done};
            const end = addYears(death, 10), left = dayN(end) - dayN(today);
            return {id: h.id, name: h.name, end, left, done, sommation: !!(op && okDate(op.sommation)), state: done ? 'done' : left < 0 ? 'past' : left < 365 ? 'soon' : 'ok'};
        });
    }

    /* ═════ 🙊 9. Rien de révélé avant signature ═════ */
    const AMOUNT = /(\d[\d\s  .,]*\d|\d)\s?(?:€|euros?|eur\b|francs?)/gi;
    const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    /** ce qu'on cherche : le nom complet du défunt, son nom de famille (sauf s'il est aussi celui du destinataire), les communes du décès, de la naissance et du dernier domicile */
    function revealTerms(D, recipient = null) {
        const dec = D?.graph?.persons?.[D?.deceased_id] || {}, out = [];
        const add = (v, kind) => { const s = String(v || '').trim(); if (s.length >= 3 && !out.some(x => fold(x.v) === fold(s))) out.push({v: s, kind}); };
        const full = nm(dec); if (full && full !== '?') add(full, 'name');
        const rLast = fold(recipient?.last || '');
        if (dec.last && fold(dec.last) !== rLast) String(dec.last).split(/[\s-]+/).forEach(w => { if (fold(w) !== rLast) add(w, 'name'); });
        const town = s => String(s || '').split(/[,(]/)[0].replace(/^\d{5}\s+/, '').trim();
        [D?.death_place_text, dec.death?.place, dec.birth?.place].forEach(s => add(town(s), 'place'));
        const la = String(D?.last_address || '').match(/\d{5}\s+([^,\n]+)/); if (la) add(la[1].trim(), 'place');
        return out;
    }
    function revealCheck(text, terms) {
        const plain = String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const found = terms.filter(x => new RegExp(`(^|[^a-z0-9])${reEsc(x.v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase())}(?=$|[^a-z0-9])`).test(plain));
        const amounts = [...String(text || '').matchAll(AMOUNT)].map(m => ({v: m[0].trim(), kind: 'amount'}));
        return [...found, ...amounts];
    }
    /** les héritiers qui n'ont pas encore signé (contrat de révélation) */
    const signedIds = D => new Set((D?.courriers || []).filter(c => c.signe_le && c.person_id).map(c => Number(c.person_id)));

    /* ═════ 🧪 10. Contrôles des dates (300 jours, posthume, divorce) — avant le calcul ═════ */
    function dateChecks(D, R, {t = T0} = {}) {
        const G = D?.graph || {}, P = G.persons || {}, out = [];
        const deathD = D?.death_iso || dateOf(P[D?.deceased_id]?.death);
        const parentsOf = id => (G.parents || []).filter(l => Number(l.child) === Number(id) && !['foster', 'step'].includes(l.rel)).map(l => Number(l.parent));
        const inCalc = new Set((R?.rows || []).map(r => r.id));
        for (const id of inCalc) {
            const p = P[id]; if (!p || id === D?.deceased_id) continue;
            const b = dateOf(p.birth); if (!okDate(b)) continue;
            for (const par of parentsOf(id)) {
                const q = P[par], dd = dateOf(q?.death); if (!okDate(dd) || q?.gender === 'female') continue;
                const gap = dayN(b) - dayN(dd);
                if (gap > 300) out.push({key: `300:${id}:${par}`, id, kind: 'bad', text: t('{c} est né(e) {n} jours après le décès de son père {p} : plus de 300 jours, la filiation est à étudier (ou une date est fausse).', {c: nm(p), n: gap, p: nm(q)}), link: LINKS.civ311, art: 'art. 311'});
            }
            if (okDate(deathD) && dayN(b) > dayN(deathD)) {
                const gap = dayN(b) - dayN(deathD);
                out.push({key: `post:${id}`, id, kind: gap > 300 ? 'bad' : 'warn', text: gap > 300 ? t('{c} est né(e) après le défunt ({n} jours après son décès) : il ou elle ne peut pas hériter de son chef, sauf erreur de date.', {c: nm(p), n: gap}) : t('{c} est né(e) {n} jours après le décès : un enfant conçu avant le décès hérite s’il naît viable (posthume) ; à étudier.', {c: nm(p), n: gap}), link: LINKS.civ725, art: 'art. 725'});
            }
        }
        for (const u of G.unions || []) {
            const x = Number(u.a) === Number(D?.deceased_id) ? Number(u.b) : Number(u.b) === Number(D?.deceased_id) ? Number(u.a) : 0; if (!x) continue;
            const div = u.divorce?.date || (u.divorce?.year ? String(u.divorce.year) : '');
            const isHeir = (R?.rows || []).some(r => r.id === x && r.role === 'spouse' && r.share !== '0');
            if (u.divorced && isHeir) out.push({key: `div:${x}`, id: x, kind: 'bad', text: t('{c} est noté(e) divorcé(e) du défunt{d}, mais compte comme conjoint héritier : un ex-conjoint divorcé n’hérite pas.', {c: nm(P[x]), d: div ? ` (${div})` : ''}), link: LINKS.civ732, art: 'art. 732'});
            else if (div && okDate(deathD) && okDate(div) && dayN(div) > dayN(deathD)) out.push({key: `divlate:${x}`, id: x, kind: 'warn', text: t('Divorce de {c} daté du {d}, après le décès : le mariage durait encore au décès ; à vérifier.', {c: nm(P[x]), d: div}), link: LINKS.civ732, art: 'art. 732'});
        }
        return out;
    }

    /* ═════ 🔔 11. Parts changées depuis la remise ═════ */
    function remiseDiff(stored, R, names = {}, t = T0) {
        if (!stored?.shares) return {lines: [], n: 0};
        const now = Object.fromEntries(heirsOf(R).map(r => [String(r.id), r.share])), nmOf = id => names[id] || stored.names?.[id] || '?';
        const lines = [];
        for (const [id, s] of Object.entries(now)) { if (!(id in stored.shares)) lines.push({id, kind: 'in', text: t('{n} : ajouté(e) ({s})', {n: nmOf(id), s})}); else if (stored.shares[id] !== s) lines.push({id, kind: 'changed', text: t('{n} : {a} → {b}', {n: nmOf(id), a: stored.shares[id], b: s})}); }
        for (const [id, s] of Object.entries(stored.shares)) if (!(id in now)) lines.push({id, kind: 'out', text: t('{n} : retiré(e) (avait {s})', {n: nmOf(id), s})});
        return {lines, n: lines.length};
    }
    const remiseOf = (R, names) => ({shares: Object.fromEntries(heirsOf(R).map(r => [String(r.id), r.share])), names: Object.fromEntries(heirsOf(R).map(r => [String(r.id), names[r.id] || r.name]))});

    /* ═════ 📈 12. Combien d'héritiers attendre ? (une estimation, jamais une certitude) ═════ */
    function expectHeirs(D, R, {wide = true} = {}) {
        const lo = wide ? 0.5 : 0.75, hi = wide ? 1.5 : 1.25;
        const G = D?.graph || {}, kids = {};
        for (const l of G.parents || []) if (!['foster', 'step'].includes(l.rel)) (kids[Number(l.parent)] = kids[Number(l.parent)] || new Set()).add(Number(l.child));
        const sizes = Object.values(kids).map(s => s.size).filter(n => n > 0);
        const m = sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : 2.5; // la taille moyenne des fratries connues
        const out = {p: {low: 0, high: 0, gaps: 0}, m: {low: 0, high: 0, gaps: 0}, '': {low: 0, high: 0, gaps: 0}};
        // les manques que le calcul signale déjà (R.search) : une génération (mort avant sans descendance connue), deux (une branche vide, des parents absents)
        const rows = R?.rows || [], lineOf = id => { const r = rows.find(x => x.id === id); return r && (r.line === 'p' || r.line === 'm') ? r.line : ''; };
        for (const s of R?.search || []) {
            const upward = R?.order !== 1; // sans descendant du défunt : ses parents absents et ses enfants non notés comptent
            const gens = s.kind === 'nodesc' ? 1 : s.kind === 'branch' || (s.kind === 'parents' && upward) ? 2 : s.kind === 'kids' && upward ? 1 : 0; if (!gens) continue;
            const b = s.kind === 'branch' ? (s.line === 'p' || s.line === 'm' ? s.line : '') : s.kind === 'nodesc' ? lineOf(s.id) : '';
            out[b].gaps += gens;
            out[b].low += gens === 1 ? Math.max(0, Math.floor(m * lo)) : Math.max(1, Math.floor(m * lo));
            out[b].high += gens === 1 ? Math.max(1, Math.ceil(m * hi)) : Math.ceil(m * m * hi);
        }
        const known = {p: 0, m: 0, '': 0}; for (const r of heirsOf(R)) known[r.line === 'p' || r.line === 'm' ? r.line : '']++;
        return {fratrie: Math.round(m * 10) / 10, families: sizes.length, branches: ['p', 'm', ''].map(k => ({line: k, ...out[k], known: known[k]})).filter(x => x.gaps || x.known), total: {low: out.p.low + out.m.low + out[''].low, high: out.p.high + out.m.high + out[''].high}};
    }

    /* ═════ ⚠️ 16. Les héritiers très âgés d'abord ═════ */
    function ageOf(p, today = todayIso()) {
        const b = dateOf(p?.birth); const y = Number(String(b).slice(0, 4)); if (!y) return null;
        const [ty, tm, td] = today.split('-').map(Number);
        if (okDate(b)) { const [by, bm, bd] = b.split('-').map(Number); return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0); }
        return ty - y;
    }
    function oldHeirs(D, ids, {age = 85, today = todayIso()} = {}) {
        return ids.map(id => { const p = D?.graph?.persons?.[id]; const a = p && p.status !== 'deceased' && !p.death ? ageOf(p, today) : null; return {id, age: a, old: a != null && a >= age}; }).filter(x => x.old).sort((a, b) => b.age - a.age);
    }

    /* ═════ 🏠 17. Un seul courrier par foyer ═════ */
    const addrKey = lines => fold((lines || []).join(' ')).replace(/\b(rue|avenue|av|bd|boulevard|chemin|place)\b/g, m => m.slice(0, 2));
    function households(D, ids) {
        const g = new Map();
        for (const id of ids) { const a = D?.addresses?.[id] || D?.addresses?.[String(id)]; if (!a?.lines?.length) continue; const k = addrKey(a.lines); if (!k) continue; if (!g.has(k)) g.set(k, {key: k, lines: a.lines, ids: []}); g.get(k).ids.push(Number(id)); }
        return [...g.values()].filter(x => x.ids.length > 1);
    }

    /* ═════ 📞 18. Fiche d'appel préparée ═════ */
    function callSheet(D, pid, {t = T0, signed = false} = {}) {
        const p = D?.graph?.persons?.[pid] || {}, a = D?.addresses?.[pid] || D?.addresses?.[String(pid)];
        const say = [t('Me présenter : généalogiste successoral, mandaté(e) par une étude notariale.'), t('Dire qu’une succession pourrait le ou la concerner, sans plus.'), t('Proposer d’envoyer un courrier ou le contrat par écrit.')];
        const never = signed ? [t('Contrat signé : tu peux parler du défunt et de l’étude.')] : [t('Le nom du défunt'), t('La commune ou la région de la succession'), t('Un montant, même approximatif'), t('Le nom de l’étude notariale')];
        const ask = [t('Confirmer son nom de naissance et ses prénoms'), t('Sa date et son lieu de naissance'), t('Les noms de ses parents'), t('Ses frères et sœurs, ses enfants'), t('La meilleure façon de le ou la joindre')];
        return {name: nm(p), phone: a?.phone || '', signed, say, never, ask};
    }

    /* ═════ 🕯 19. Démarches après un décès (une liste, rien n'est envoyé ; chaque ligne → service-public) ═════ */
    const STEPS = [
        ['constat', 'mairie', 'Faire constater le décès (certificat médical)', 'constat de décès certificat'],
        ['declare', 'mairie', 'Déclarer le décès à la mairie et demander des copies de l’acte', 'déclaration de décès mairie'],
        ['obseques', 'mairie', 'Organiser les obsèques', 'obsèques organisation délais'],
        ['employeur', 'caisses', 'Prévenir l’employeur ou France Travail', 'décès salarié employeur'],
        ['banque', 'banque', 'Prévenir la banque (comptes, frais d’obsèques)', 'décès compte bancaire banque'],
        ['sante', 'caisses', 'Prévenir l’Assurance maladie et la mutuelle', 'décès assurance maladie capital décès'],
        ['retraite', 'caisses', 'Prévenir les caisses de retraite (pension de réversion)', 'pension de réversion'],
        ['caf', 'caisses', 'Prévenir la CAF ou la MSA', 'décès allocataire CAF'],
        ['assur', 'banque', 'Prévenir les assurances (habitation, véhicule, assurance-vie)', 'décès assurance-vie bénéficiaire'],
        ['logement', 'caisses', 'Logement : bail, eau, électricité, téléphone', 'décès locataire bail'],
        ['impots', 'impots', 'Impôts : déclarer les revenus du défunt', 'décès déclaration de revenus du défunt'],
        ['notaire', 'notaire', 'Notaire : acte de notoriété, attestation immobilière', 'succession notaire obligatoire'],
        ['option', 'notaire', 'Accepter ou renoncer à la succession', 'accepter ou refuser une succession'],
        ['declsucc', 'impots', 'Déclaration de succession', 'déclaration de succession délai'],
        ['vehicule', 'caisses', 'Véhicule : carte grise', 'décès carte grise véhicule'],
    ];
    const STEP_GROUPS = [['mairie', '🏛', 'Mairie'], ['banque', '🏦', 'Banque et assurances'], ['caisses', '🗂', 'Caisses et services'], ['impots', '🧾', 'Impôts'], ['notaire', '⚖️', 'Notaire']];
    const stepUrl = k => { const s = STEPS.find(x => x[0] === k); return s ? SPF(s[3]) : ''; };

    /* ═════ 👪 20. Expliquer la succession à la famille ═════ */
    const ORDER_L = {1: 'les enfants et leurs descendants', 2: 'les parents, les frères et sœurs et leurs descendants', 3: 'les grands-parents et autres ascendants', 4: 'les oncles, tantes et cousins'};
    function familyModel(D, R, {t = T0, amounts = false, total = 0} = {}) {
        const heirs = heirsOf(R), sp = heirs.find(h => h.role === 'spouse');
        const lines = [t('{d} est décédé(e). Sans testament, la loi dit qui hérite et dans quel ordre.', {d: D?.deceased || '…'})];
        if (sp) lines.push(t('{n}, son conjoint, hérite en premier d’une part ({s}).', {n: sp.name, s: sp.share}));
        if (R?.order) lines.push(t('Ensuite viennent {o} : c’est ce groupe qui hérite ici, les autres ne reçoivent rien.', {o: t(ORDER_L[R.order] || '…')}));
        if (heirs.some(h => h.via === 'repr')) lines.push(t('Quand un héritier est mort avant, ses enfants prennent sa place et se partagent sa part (on dit « représentation »).'));
        if (heirs.some(h => h.line === 'p') && heirs.some(h => h.line === 'm')) lines.push(t('La succession est coupée en deux : une moitié pour la famille du père, une moitié pour celle de la mère.'));
        const num = s => { const m = String(s).match(/^(\d+)\/(\d+)$/); return m ? Number(m[1]) / Number(m[2]) : s === '1' ? 1 : 0; };
        const rows = heirs.map(h => ({id: h.id, name: h.name, kin: h.kin || '', share: h.share, why: h.role === 'spouse' ? t('conjoint') : h.via === 'repr' ? t('à la place d’un parent mort avant') : t('de son chef'), amount: amounts && total > 0 ? Math.round(num(h.share) * total) : null}));
        return {lines, rows, amounts: !!amounts && total > 0, note: t('Ces parts sont indicatives : le notaire les confirme. Ce document ne dit rien des biens ni des dettes.')};
    }

    /* ═════ 🗓 21. La frise du dossier ═════ */
    function friseEvents(D, {t = T0, today = todayIso()} = {}) {
        const ev = [], P = D?.graph?.persons || {};
        const push = (date, kind, label, late = false) => { const d = String(date || '').slice(0, 10); if (okDate(d)) ev.push({date: d, kind, label, late}); };
        push(D?.death_iso, 'death', t('Décès'));
        push(D?.opened_at, 'mandat', t('Mandat'));
        for (const c of D?.courriers || []) {
            if (c.kind === 'contrat' || c.kind === 'contact') push(c.date_envoi, 'reveal', t('Révélation : {n}', {n: nm(P[c.person_id]) !== '?' ? nm(P[c.person_id]) : c.destinataire || ''}));
            if (c.signe_le) push(c.signe_le, 'sign', t('Signature : {n}', {n: nm(P[c.person_id]) !== '?' ? nm(P[c.person_id]) : c.destinataire || ''}));
        }
        for (const [k, p] of Object.entries(D?.pieces || {})) if (p.state === 'have') push(D?.p2?.issued?.[k]?.on || p.updated_at, 'piece', t('Pièce reçue'));
        if (D?.p9?.remise?.at) push(D.p9.remise.at, 'remise', t('Remise au notaire'));
        for (const x of D?.deadlines || []) if (!x.done && okDate(x.due)) push(x.due, x.due < today ? 'late' : 'due', x.label, x.due < today);
        return ev.sort((a, b) => a.date.localeCompare(b.date));
    }
    const KIND_C = {death: '#111827', mandat: '#055dff', reveal: '#7c3aed', sign: '#1f9d4c', piece: '#0e7490', remise: '#b45309', due: '#6b7280', late: '#d1302f'};
    function friseSvg(ev, {t = T0, today = todayIso(), w = 760} = {}) {
        if (!ev.length) return '';
        const a = dayN(ev[0].date), b = Math.max(dayN(ev[ev.length - 1].date), dayN(today)), span = Math.max(1, b - a), x = d => 30 + (dayN(d) - a) / span * (w - 60);
        const lanes = []; const pos = ev.map(e => { const X = x(e.date); let l = 0; while (lanes[l] != null && X - lanes[l] < 70) l++; lanes[l] = X; return {e, X, l}; });
        const H = 70 + Math.min(lanes.length, 8) * 18;
        const ticks = []; for (let y = Number(ev[0].date.slice(0, 4)); y <= Number(isoOfN(b).slice(0, 4)); y++) { const d = `${y}-01-01`; if (dayN(d) >= a && dayN(d) <= b) ticks.push(`<line x1="${x(d)}" y1="34" x2="${x(d)}" y2="44" stroke="#6b7280"/><text x="${x(d)}" y="58" font-size="10" text-anchor="middle" fill="#6b7280" font-family="system-ui,sans-serif">${y}</text>`); }
        const dots = pos.map(({e, X, l}) => `<g><circle cx="${X}" cy="39" r="6" fill="${KIND_C[e.kind] || '#055dff'}" stroke="#fff" stroke-width="1.5"><title>${esc(e.date)} — ${esc(e.label)}</title></circle><text x="${Math.min(w - 4, Math.max(4, X))}" y="${72 + Math.min(l, 7) * 18}" font-size="10.5" text-anchor="middle" fill="${e.late ? '#d1302f' : '#111827'}" font-weight="${e.late ? 700 : 400}" font-family="system-ui,sans-serif">${esc(e.label.length > 22 ? e.label.slice(0, 21) + '…' : e.label)}</text><line x1="${X}" y1="46" x2="${X}" y2="${62 + Math.min(l, 7) * 18}" stroke="#c5cad3" stroke-width=".8"/></g>`).join('');
        const nowX = x(today);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}" width="100%" role="img" aria-label="${esc(t('Frise du dossier'))}"><rect x="0" y="0" width="${w}" height="${H}" fill="#fff"/><line x1="30" y1="39" x2="${w - 30}" y2="39" stroke="#111" stroke-width="2"/>${ticks.join('')}<line x1="${nowX}" y1="20" x2="${nowX}" y2="50" stroke="#d1302f" stroke-dasharray="3 2"/><text x="${nowX}" y="16" font-size="10" text-anchor="middle" fill="#d1302f" font-family="system-ui,sans-serif">${esc(t('aujourd’hui'))}</text>${dots}</svg>`;
    }

    /* ═════ 🌳 22. Qui sort, qui entre (avec l'article de loi) ═════ */
    /** sim : LCNDA_SUCC_P4.simulate(compute, D_avant, pid, statut) ; pid : celui qui renonce ou décède */
    function outIn(sim, pid, status, {t = T0} = {}) {
        const rows = sim?.rows || [];
        const out = rows.filter(r => r.change === 'out'), inn = rows.filter(r => r.change === 'in'), ch = rows.filter(r => r.change === 'changed');
        const C = sim?.after?._ctx, desc = id => { if (!C) return false; const seen = new Set(); const up = x => { if (seen.has(x)) return false; seen.add(x); return C.legalParents(x).some(p => p === pid || up(p)); }; return up(id); };
        const repr = inn.filter(r => desc(r.id));
        let law;
        if (repr.length) law = {text: status === 'renonce' ? t('Représentation du renonçant par ses descendants') : t('Représentation : ses descendants prennent sa place'), art: status === 'renonce' ? 'art. 754' : 'art. 751', url: status === 'renonce' ? LINKS.civ754 : LINKS.civ751};
        else if (status === 'renonce') law = {text: t('La part du renonçant va à ses cohéritiers (accroissement)'), art: 'art. 805', url: LINKS.civ805};
        else if (status === 'dead_after') law = {text: t('Mort après le défunt : sa part passe à ses propres héritiers (sa succession à lui)'), art: 'art. 724', url: LF('Code civil article 724')};
        else law = {text: t('Les autres héritiers se partagent sa part (fente ou ordre suivant)'), art: 'art. 746', url: LINKS.civ746};
        return {out, in: inn, changed: ch, law};
    }
    function outInSvg(D, pid, O, {t = T0} = {}) {
        const W = 150, H = 34, g = 12;
        const top = [{name: D?.deceased || '…', c: '#1f2937', tc: '#fff'}];
        const left = [{name: nm(D?.graph?.persons?.[pid]), c: '#fde2e1', tc: '#7f1d1d', mark: '−'}, ...O.out.filter(r => r.id !== pid).map(r => ({name: r.name, c: '#fde2e1', tc: '#7f1d1d', mark: '−'}))];
        const right = [...O.in.map(r => ({name: `${r.name} · ${r.after}`, c: '#dcfce7', tc: '#14532d', mark: '＋'})), ...O.changed.map(r => ({name: `${r.name} · ${r.before} → ${r.after}`, c: '#fef9c3', tc: '#713f12', mark: '≠'}))];
        const rowsN = Math.max(left.length, right.length, 1), w = 2 * W + 3 * g + 60, h = 70 + rowsN * (H + 8) + 10;
        const box = (x, y, it) => `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${it.c}" stroke="#111" stroke-width="1.5"/><text x="${x + 8}" y="${y + 21}" font-size="11" fill="${it.tc}" font-family="system-ui,sans-serif">${esc(((it.mark ? it.mark + ' ' : '') + it.name).slice(0, 26))}</text>`;
        const x0 = (w - W) / 2, lx = g, rx = w - g - W;
        const L = left.map((it, i) => `<line x1="${x0 + W / 2}" y1="${10 + H}" x2="${lx + W / 2}" y2="${70 + i * (H + 8)}" stroke="#d1302f" stroke-dasharray="4 3"/>${box(lx, 70 + i * (H + 8), it)}`).join('');
        const Rr = right.map((it, i) => `<line x1="${x0 + W / 2}" y1="${10 + H}" x2="${rx + W / 2}" y2="${70 + i * (H + 8)}" stroke="#1f9d4c"/>${box(rx, 70 + i * (H + 8), it)}`).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px" role="img" aria-label="${esc(t('Qui sort, qui entre'))}"><rect width="${w}" height="${h}" fill="#fff"/><text x="${lx}" y="62" font-size="11" font-weight="700" fill="#d1302f" font-family="system-ui,sans-serif">${esc(t('Sort'))}</text><text x="${rx}" y="62" font-size="11" font-weight="700" fill="#1f9d4c" font-family="system-ui,sans-serif">${esc(t('Entre ou change'))}</text>${L}${Rr}${box(x0, 10, top[0])}</svg>`;
    }

    return {LINKS, LF, SPF, okDate, addDays, addYears, todayIso, fold, BANK_PIECES, bankModel, bankText, CSE_PIECES, CSE_SECTIONS, cseModel, researchModel, bordereau, bordereauLate,
        notoLines, notoText, missionModel, RETRACT_MODES, retract, prescription, revealTerms, revealCheck, signedIds, dateChecks, remiseDiff, remiseOf, expectHeirs, ageOf, oldHeirs,
        households, callSheet, STEPS, STEP_GROUPS, stepUrl, familyModel, friseEvents, friseSvg, outIn, outInSvg, esc};
});
