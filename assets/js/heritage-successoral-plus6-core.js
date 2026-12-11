/* LCNDA — ⚖️ Dossiers de succession, six aides de plus : calculs sans écran (window.LCNDA_SUCC_P6 ; aussi require() dans Node).
 * Écrans : heritage-successoral-plus6.js ; serveur : lib/successoral_plus6.php ; essai : tests/test-successoral-plus6.js.
 *  🔍 autres héritiers possibles ? (les trous de l'arbre du défunt) · 👵 valeur de l'usufruit (barème de l'art. 669 du CGI, indicatif) ·
 *  🌐 lettre à un héritier en sept langues (les champs des ✉️ courriers en série, B6) · 📝 procuration et attestation sur l'honneur.
 * Règle : l'app range et rappelle ; les montants sont un ordre d'idée (« indicatif »), à faire vérifier par le notaire.
 */
(function (root, factory) {
    const req = n => (typeof require === 'function' ? require(n) : null);
    const m = factory(root && root.LCNDA_SUCC_OUTILS ? root.LCNDA_SUCC_OUTILS : req('./heritage-successoral-outils-core.js'));
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_SUCC_P6 = m;
})(typeof window !== 'undefined' ? window : null, O => {
    'use strict';
    const T0 = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));

    /* ═════ Les outils de l'onglet 🧭 Aides (l'ordre de la barre) ═════ */
    const TOOLS = [['gaps', '🔍', 'Autres héritiers possibles ?'], ['usu', '👵', 'Valeur de l’usufruit'], ['lang', '🌐', 'Courriers en langue étrangère'], ['models', '📝', 'Procuration et attestation']];
    /* ═════ Les liens officiels (ouverts dans le navigateur, jamais lus par l'app) ═════ */
    const LF = q => `https://www.legifrance.gouv.fr/search/code?tab_selection=code&searchField=ALL&query=${encodeURIComponent(q)}&page=1&init=true`;
    const LINKS = {
        cgi669: LF('Code général des impôts article 669'),
        renonciation: `https://www.service-public.gouv.fr/particuliers/recherche-generale?keyword=${encodeURIComponent('renonciation à une succession formulaire')}`,
    };

    /* ═════ 👵 Le barème de l'usufruit viager (art. 669 du CGI) : âge de l'usufruitier → % de la pleine propriété ═════ */
    const BAREME = [[21, 90], [31, 80], [41, 70], [51, 60], [61, 50], [71, 40], [81, 30], [91, 20], [Infinity, 10]]; // « moins de 21 ans révolus » → 90 %…
    const BAREME_ROWS = BAREME.map(([to, usu], i) => ({from: i ? BAREME[i - 1][0] : 0, to: to === Infinity ? null : to - 1, usu, nue: 100 - usu}));
    /** {usu, nue, row} (en %) ; null si l'âge n'est pas un nombre */
    function usufruct(age) {
        const a = Number(age); if (age === null || age === '' || !Number.isFinite(a) || a < 0) return null;
        const i = BAREME.findIndex(([to]) => a < to);
        return {usu: BAREME[i][1], nue: 100 - BAREME[i][1], row: i};
    }
    /** une valeur (centimes) coupée en usufruit et nue-propriété ; la somme tombe juste */
    function usuSplit(cents, age) {
        const u = usufruct(age), c = Math.max(0, Math.round(Number(cents) || 0)); if (!u) return null;
        const usu = Math.round(c * u.usu / 100);
        return {...u, cents: c, usuCents: usu, nueCents: c - usu};
    }
    /** l'âge révolu à une date (« 1947 » ou « 1947-05-03 » → au « 2025-11-04 ») ; null si on ne sait pas */
    function ageAt(birth, at) {
        const b = String(birth || ''), d = String(at || '');
        const by = Number(b.slice(0, 4)), dy = Number(d.slice(0, 4)); if (!by || !dy || dy < by) return null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(b) && /^\d{4}-\d{2}-\d{2}$/.test(d)) return dy - by - (d.slice(5) < b.slice(5) ? 1 : 0);
        return dy - by; // l'année seule : l'âge le plus haut possible (à préciser)
    }
    const pers = (D, id) => D?.graph?.persons?.[id] || D?.graph?.persons?.[String(id)] || null;
    const fullName = p => (p ? `${p.first || ''} ${p.last || ''}`.trim() || '?' : '?');
    /** l'usufruitier (le conjoint de la dévolution) : {id, name, age, auto, exact} ; age tapé > fiches */
    function usufructuary(D, R) {
        const sp = (R?.rows || []).find(r => r.role === 'spouse');
        const typed = D?.p6?.usu_age;
        if (!sp) return typed != null ? {id: 0, name: '', age: typed, auto: false, exact: true} : null;
        const p = pers(D, sp.id), birth = p?.birth?.date || (p?.birth?.year ? String(p.birth.year) : '');
        const auto = ageAt(birth, D?.death_iso || '');
        return {id: sp.id, name: sp.name || fullName(p), age: typed != null ? typed : auto, auto: typed == null, exact: typed != null || /^\d{4}-\d{2}-\d{2}$/.test(birth)};
    }
    const frac = s => { const t = String(s ?? '').trim().replace(',', '.'); const m = t.match(/^(\d+)\s*\/\s*(\d+)$/); if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : 0; const n = Number(t.replace('%', '')); return Number.isFinite(n) ? (t.includes('%') ? n / 100 : n) : 0; };
    /**
     * 💶 si le conjoint prend l'usufruit de tout : la valeur de son usufruit, et la nue-propriété partagée entre les autres héritiers
     * au prorata de leurs parts (la dévolution du dossier). → {usu: {id, name, cents}, nue, lines: [{id, name, part, cents}], pct} ou null
     */
    function usuEuros(R, cents, age) {
        const S = usuSplit(cents, age); if (!S) return null;
        const sp = (R?.rows || []).find(r => r.role === 'spouse');
        const others = (R?.rows || []).filter(r => ['heir', 'parent'].includes(r.role) && frac(r.share) > 0);
        const tot = others.reduce((s, r) => s + frac(r.share), 0);
        const raw = others.map(r => ({id: r.id, name: r.name, part: tot ? frac(r.share) / tot : 0}));
        const floor = raw.map(r => Math.floor(S.nueCents * r.part));
        let left = S.nueCents - floor.reduce((a, b) => a + b, 0);
        const order = raw.map((r, i) => [S.nueCents * r.part - floor[i], i]).sort((a, b) => b[0] - a[0]);
        for (const [, i] of order) { if (left <= 0) break; floor[i]++; left--; }
        return {pct: S.usu, nuePct: S.nue, usu: {id: sp?.id || 0, name: sp?.name || '', cents: S.usuCents}, nue: S.nueCents, total: S.cents, lines: raw.map((r, i) => ({...r, cents: tot ? floor[i] : 0}))};
    }

    /* ═════ 🔍 Autres héritiers possibles ? Les trous de l'arbre du défunt ═════ */
    const GAP_KINDS = [['mar', '💍', 'Mariage sans enfant connu'], ['sib', '👥', 'Frère ou sœur sans décès connu'], ['remar', '🔁', 'Remariage ou autre union'],
        ['desc', '🌱', 'Enfant sans descendance vérifiée'], ['pfr', '🌳', 'Parent sans fratrie recherchée']];
    /** D : le dossier (graph, deceased_id, p6.gaps) → [{key, kind, id, name, text, checked}] */
    function gaps(D, o = {}) {
        const t = o.t || T0, G = D?.graph, dead = Number(D?.deceased_id) || 0;
        if (!G || !dead || !pers(D, dead)) return [];
        const P = id => pers(D, id), N = id => fullName(P(id));
        const links = G.parents || [], unions = G.unions || [];
        const uniq = a => [...new Set(a.map(Number))];
        const kids = x => uniq(links.filter(l => Number(l.parent) === Number(x)).map(l => l.child));
        const pars = x => uniq(links.filter(l => Number(l.child) === Number(x)).map(l => l.parent));
        const unionsOf = x => unions.filter(u => Number(u.a) === Number(x) || Number(u.b) === Number(x));
        const isDead = p => !!p && (p.status === 'deceased' || !!p.dead_event || !!p.death);
        const children = kids(dead), parents = pars(dead), sibs = uniq(parents.flatMap(kids)).filter(x => x !== dead);
        const checked = D.p6?.gaps || {}, out = [], seen = new Set();
        const add = (kind, id, text, extra = {}) => { const key = `${kind}:${id}`; if (seen.has(key)) return; seen.add(key); out.push({key, kind, id, name: extra.name || N(id), text, checked: checked[key] || ''}); };
        // 💍 un mariage (du défunt, d'un enfant ou d'un frère ou d'une sœur) sans enfant connu du couple
        for (const x of [dead, ...children, ...sibs]) for (const u of unionsOf(x)) {
            if (!u.married || !u.a || !u.b) continue;
            const common = kids(u.a).filter(k => kids(u.b).includes(k));
            if (common.length || P(u.a)?.children_status === 'none' || P(u.b)?.children_status === 'none') continue;
            add('mar', u.id, t('Mariage sans enfant connu : un enfant de ce couple hériterait, ou représenterait son parent. À vérifier : livret de famille, mentions en marge de l’acte de mariage.'), {name: `${N(u.a)} × ${N(u.b)}`});
        }
        // 👥 un frère ou une sœur ni mort ni vivant connu
        for (const s of sibs) { const p = P(s); if (p && !isDead(p) && p.status !== 'living') add('sib', s, t('Frère ou sœur sans décès connu : vivant au décès ? Sinon, ses enfants le représentent. À vérifier : mentions en marge de l’acte de naissance.')); }
        // 🔁 le défunt ou un de ses parents a eu plusieurs unions, ou un divorce : des enfants d'un autre lit ?
        for (const x of [dead, ...parents]) {
            const us = unionsOf(x);
            if (us.length >= 2) add('remar', x, x === dead ? t('Plusieurs unions : des enfants d’un autre lit sont peut-être à chercher.') : t('Parent du défunt avec plusieurs unions : des demi-frères ou demi-sœurs du défunt sont peut-être à chercher.'));
            else if (us.length === 1 && us[0].divorced) add('remar', x, t('Divorce noté : un remariage ensuite, et des enfants de cette union ?'));
        }
        // 🌱 un enfant (ou un frère, une sœur) mort, sans descendance vérifiée
        for (const c of [...children, ...sibs]) { const p = P(c); if (isDead(p) && !kids(c).length && p.children_status !== 'none') add('desc', c, children.includes(c) ? t('Enfant mort sans descendance vérifiée : un enfant, même reconnu tard, le représenterait.') : t('Frère ou sœur mort sans descendance vérifiée : un neveu ou une nièce le représenterait.')); }
        // 🌳 un parent du défunt dont la fratrie n'a pas été cherchée (oncles, tantes, cousins)
        for (const p of parents) { const gp = pars(p), fr = uniq(gp.flatMap(kids)).filter(x => x !== p); if (!fr.length) add('pfr', p, t('Parent sans frères ni sœurs recherchés : oncles, tantes et cousins du défunt (s’il n’y a ni descendants, ni frères et sœurs).')); }
        const order = GAP_KINDS.map(k => k[0]);
        return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    }

    /* ═════ 🌐 La lettre à un héritier, dans sa langue (les champs des ✉️ courriers en série, B6) ═════ */
    const LANGS = [['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['nl', 'Nederlands'], ['pl', 'Polski']];
    /** l'appel en tête de lettre (va dans {civilité}) : femme, homme, inconnu */
    const GREET = {en: ['Dear Mrs', 'Dear Mr', 'Dear'], es: ['Estimada señora', 'Estimado señor', 'Estimado/a'], de: ['Sehr geehrte Frau', 'Sehr geehrter Herr', 'Guten Tag'], it: ['Gentile signora', 'Gentile signor', 'Gentile'],
        pt: ['Exma. Senhora', 'Exmo. Senhor', 'Caro(a)'], nl: ['Geachte mevrouw', 'Geachte heer', 'Geachte'], pl: ['Szanowna Pani', 'Szanowny Panie', 'Szanowni Państwo']};
    /** quand le notaire n'est pas noté */
    const NOTARY = {en: 'a notary', es: 'un notario', de: 'einem Notar', it: 'un notaio', pt: 'um notário', nl: 'een notaris', pl: 'notariusza'};
    const HEAD = '{prénom} {nom}\n{adresse}\n\n{date}\n\n';
    const LETTERS = {
        en: `${HEAD}Our ref.: {dossier}\n\n{civilité} {prénom} {nom},\n\nAs a probate genealogist, I have been instructed by {notaire} to identify the heirs in an estate being settled in France.\nOur research indicates that you may be one of the heirs.\nCould you please contact me so that I can explain the next steps? This letter commits you to nothing.\n\nYours sincerely,\n\n{expéditeur}`,
        es: `${HEAD}Nuestra ref.: {dossier}\n\n{civilité} {prénom} {nom}:\n\nComo genealogista sucesorio, {notaire} me ha encargado identificar a los herederos de una sucesión que se tramita en Francia.\nNuestras investigaciones indican que usted podría ser uno de los herederos.\n¿Podría ponerse en contacto conmigo para que le explique los siguientes pasos? Esta carta no le compromete a nada.\n\nAtentamente,\n\n{expéditeur}`,
        de: `${HEAD}Unser Zeichen: {dossier}\n\n{civilité} {prénom} {nom},\n\nals Erbenermittler wurde ich von {notaire} beauftragt, die Erben eines in Frankreich abzuwickelnden Nachlasses festzustellen.\nNach unseren Recherchen könnten Sie zu den Erben gehören.\nBitte nehmen Sie Kontakt mit mir auf, damit ich Ihnen die nächsten Schritte erläutern kann. Dieses Schreiben verpflichtet Sie zu nichts.\n\nMit freundlichen Grüßen\n\n{expéditeur}`,
        it: `${HEAD}Ns. rif.: {dossier}\n\n{civilité} {prénom} {nom},\n\nin qualità di genealogista successorio, sono stato incaricato da {notaire} di individuare gli eredi di una successione in corso in Francia.\nDalle nostre ricerche risulta che Lei potrebbe essere uno degli eredi.\nLa prego di contattarmi affinché possa illustrarLe i prossimi passi. La presente lettera non La impegna in alcun modo.\n\nDistinti saluti,\n\n{expéditeur}`,
        pt: `${HEAD}N/ ref.ª: {dossier}\n\n{civilité} {prénom} {nom},\n\nNa qualidade de genealogista sucessório, fui encarregado por {notaire} de identificar os herdeiros de uma herança em curso em França.\nAs nossas pesquisas indicam que poderá ser um dos herdeiros.\nAgradeço que entre em contacto comigo para que lhe possa explicar os próximos passos. Esta carta não o/a compromete a nada.\n\nCom os melhores cumprimentos,\n\n{expéditeur}`,
        nl: `${HEAD}Ons kenmerk: {dossier}\n\n{civilité} {prénom} {nom},\n\nAls erfgenamenonderzoeker ben ik door {notaire} gevraagd de erfgenamen op te sporen in een nalatenschap die in Frankrijk wordt afgewikkeld.\nUit ons onderzoek blijkt dat u mogelijk een van de erfgenamen bent.\nWilt u contact met mij opnemen, zodat ik u de volgende stappen kan uitleggen? Deze brief verplicht u tot niets.\n\nMet vriendelijke groet,\n\n{expéditeur}`,
        pl: `${HEAD}Nasz znak: {dossier}\n\n{civilité},\n\njako genealog spadkowy zostałem upoważniony przez {notaire} do ustalenia spadkobierców w sprawie spadkowej prowadzonej we Francji.\nZ naszych ustaleń wynika, że może Pan/Pani być jednym ze spadkobierców.\nUprzejmie proszę o kontakt, abym mógł wyjaśnić dalsze kroki. Niniejszy list do niczego Pana/Panią nie zobowiązuje.\n\nZ wyrazami szacunku\n\n{expéditeur}`,
    };
    const dateIn = (lang, iso) => { const d = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? new Date(iso + 'T12:00:00Z') : null; if (!d) return ''; try { return d.toLocaleDateString(lang, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) { return iso; } };
    /** les valeurs des champs B6 (letterValues), mises dans la langue : l'appel, la date, le notaire à défaut */
    function foreignValues(lang, v, gender, iso) {
        const g = GREET[lang] || GREET.en;
        return {...v, 'civilité': gender === 'female' ? g[0] : gender === 'male' ? g[1] : g[2], date: dateIn(lang, iso) || v.date || '', notaire: v.notaire || NOTARY[lang] || ''};
    }
    /** la lettre remplie : {text, empty, parts} (fillLetter de B6) */
    const foreignLetter = (lang, v, gender, iso) => O.fillLetter(LETTERS[lang] || LETTERS.en, foreignValues(lang, v, gender, iso));
    /** le modèle à garder « à moi » (✉️ courriers en série) : les champs restent ; l'appel neutre de la langue à la place de {civilité} */
    const foreignTemplate = lang => String(LETTERS[lang] || LETTERS.en).replace('{civilité}', (GREET[lang] || GREET.en)[2]);

    /* ═════ 📝 Procuration et attestation sur l'honneur (modèles en français, les mêmes champs) ═════ */
    const MODELS = [
        {key: 'procuration', icon: '✍️', label: 'Procuration', body: 'PROCURATION\n\nJe soussigné(e) {civilité} {prénom} {nom},\ndemeurant {adresse},\nagissant en qualité de {qualité} dans la succession suivie sous la référence {dossier},\n\ndonne pouvoir à {expéditeur}\n\nde, pour moi et en mon nom :\n– demander et recevoir les actes d’état civil et les pièces utiles au règlement de la succession ;\n– me représenter auprès de {notaire} pour les démarches de la succession ;\n– signer toute correspondance utile à ces démarches.\n\nCette procuration ne vaut ni acceptation ni renonciation à la succession.\n\nFait à ……………………, le {date}\n\nSignature précédée de la mention manuscrite « Bon pour pouvoir »'},
        {key: 'attestation', icon: '🤝', label: 'Attestation sur l’honneur', body: 'ATTESTATION SUR L’HONNEUR\n\nJe soussigné(e) {civilité} {prénom} {nom},\ndemeurant {adresse},\n\natteste sur l’honneur, dans la succession suivie sous la référence {dossier} :\n– être {qualité} de la personne décédée ;\n– qu’à ma connaissance, la personne décédée n’a pas laissé d’autres enfants ou héritiers que ceux déjà signalés à {notaire} ;\n– que les renseignements que j’ai donnés sont exacts.\n\nJe sais qu’une fausse attestation m’expose à des poursuites pénales.\n\nFait pour servir et valoir ce que de droit.\n\nFait à ……………………, le {date}\n\nSignature'},
    ];
    /** le modèle rempli ; « qualité » en minuscule (« être fils de la personne décédée ») */
    function modelLetter(key, v) {
        const m = MODELS.find(x => x.key === key) || MODELS[0];
        const q = String(v['qualité'] || '');
        return O.fillLetter(m.body, {...v, adresse: v.adresse || '……………………', 'qualité': q ? q.charAt(0).toLocaleLowerCase('fr') + q.slice(1) : ''});
    }

    /* ═════ ⏱ Délais moyens : la barre (en %) d'une liste de valeurs ═════ */
    const barPct = (v, max) => (max > 0 && v > 0 ? Math.max(2, Math.round(v * 100 / max)) : 0);

    return {TOOLS, LINKS, BAREME, BAREME_ROWS, usufruct, usuSplit, ageAt, usufructuary, usuEuros, frac, GAP_KINDS, gaps, LANGS, GREET, NOTARY, LETTERS, foreignValues, foreignLetter, foreignTemplate, dateIn,
        MODELS, modelLetter, barPct};
});
