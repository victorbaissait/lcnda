/* LCNDA — ⚖️ Dossiers de succession, vingt ajouts (plus7) : calculs sans écran (window.LCNDA_SUCC_P7 ; aussi require() dans Node).
 * Écrans : heritage-successoral-plus7.js ; serveur : lib/successoral_plus7.php ; essai : tests/test-successoral-plus7.js.
 *  🌿 arbre réduit d'un héritier · 💬 « pourquoi j'hérite » (le chemin de parenté, des noms, jamais un numéro) · ⏰ relances prêtes ·
 *  📮 le numéro d'un recommandé lu sur l'accusé (OCR) · 📅 échéances en .ics · 🗒 point d'étape mensuel · 🪪 pièces d'identité ·
 *  ⚖️ cas particuliers (adoption, renonciation et représentation, indignité, PACS et concubin, attribution préférentielle,
 *  Alsace-Moselle) · 🏛 demandes d'actes par mairie · 💱 anciens francs · 🤝 travailler à deux (fusion d'un fichier) ·
 *  🔒 avant de fermer le dossier · 🛡 registre RGPD.
 * Règle : l'app range et rappelle ; les montants et les parts sont « indicatifs », à faire vérifier par le notaire.
 * Les liens officiels ↗ s'ouvrent dans le navigateur : l'app ne les lit jamais.
 */
(function (root, factory) {
    const req = n => (typeof require === 'function' ? require(n) : null);
    const m = factory(root && root.LCNDA_SUCC_OUTILS ? root.LCNDA_SUCC_OUTILS : req('./heritage-successoral-outils-core.js'),
        root && root.LCNDA_SUCC_CORE ? root.LCNDA_SUCC_CORE : req('./heritage-successoral-core.js'));
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_SUCC_P7 = m;
})(typeof window !== 'undefined' ? window : null, (O, K) => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T0 = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(String(s) + 'T12:00:00Z'));
    const dayN = iso => (okDate(iso) ? Math.floor(Date.parse(iso + 'T12:00:00Z') / 864e5) : null);
    const isoOfN = n => new Date(n * 864e5 + 12 * 3600e3).toISOString().slice(0, 10);
    const addDays = (iso, n) => { const d = dayN(iso); return d == null ? '' : isoOfN(d + n); };

    /* ═════ Les outils de l'onglet 🧷 Compléments (l'ordre de la barre) ═════ */
    const TOOLS = [['branch', '🌿', 'Arbre d’un héritier'], ['why', '💬', 'Pourquoi j’hérite'], ['relance', '⏰', 'Relances prêtes'], ['ar', '📮', 'Lire un accusé de réception'],
        ['ics', '📅', 'Échéances au calendrier'], ['point', '🗒', 'Point d’étape'], ['ids', '🪪', 'Pièces d’identité'], ['cas', '⚖️', 'Cas particuliers'],
        ['mairies', '🏛', 'Demandes aux mairies'], ['francs', '💱', 'Anciens francs'], ['share', '🤝', 'Travailler à deux'], ['close', '🔒', 'Avant de fermer']];

    /* ═════ Les liens officiels (ouverts dans le navigateur, jamais lus par l'app) ═════ */
    const LF = q => `https://www.legifrance.gouv.fr/search/code?tab_selection=code&searchField=ALL&query=${encodeURIComponent(q)}&page=1&init=true`;
    const SPF = q => `https://www.service-public.gouv.fr/particuliers/recherche-generale?keyword=${encodeURIComponent(q)}`;
    const LINKS = {
        adopt356: LF('Code civil article 356'), adopt364: LF('Code civil article 364'), adopt368: LF('Code civil article 368'), cgi786: LF('Code général des impôts article 786'),
        repr754: LF('Code civil article 754'), renonce805: LF('Code civil article 805'), renonceForm: SPF('renonciation à une succession formulaire'),
        indigne726: LF('Code civil article 726'), indigne727: LF('Code civil article 727'), indigne755: LF('Code civil article 755'),
        pacs515: LF('Code civil article 515-6'), logement763: LF('Code civil article 763'), cgi796: LF('Code général des impôts article 796-0 bis'), cgi777: LF('Code général des impôts article 777'),
        testament: SPF('testament'), attrib831: LF('Code civil article 831'), attrib831_2: LF('Code civil article 831-2'), alsace: SPF('certificat d’héritier Alsace-Moselle'),
        insee: 'https://www.insee.fr/fr/information/2417794', // Convertisseur franc-euro de l'Insee (page vérifiée, décembre 2026)
        rgpd30: 'https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4#Article30', rgpdText: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
    };

    /* ═════ 🌿 💬 Le chemin de parenté (le moteur de la dévolution : R._ctx, relation) ═════ */
    const nameOf = (C, id) => K.name(C.G.P[id]);
    const yearsOf = p => [p?.birth?.year, p?.death?.year].filter(Boolean).join('–');
    /**
     * Du défunt à l'héritier : [{id, name, years, role, gender}] ; role : 'dead', 'up' (on remonte), 'anc' (l'ancêtre commun),
     * 'down' (on descend), 'repr' (mort avant ou renonçant : représenté), 'heir', 'spouse'. null si pas de lien connu.
     */
    function chainTo(R, id) {
        const C = R?._ctx; id = Number(id); if (!C || !C.G.P[id]) return null;
        const step = (x, role) => ({id: x, name: nameOf(C, x), years: yearsOf(C.G.P[x]), gender: C.G.P[x]?.gender || '', role});
        const row = (R.rows || []).find(r => Number(r.id) === id);
        const rel = K.relation(C, id);
        if (row?.role === 'spouse' || ((!rel || rel.anc == null) && C.partnersOf(C.dead).includes(id))) return {steps: [step(C.dead, 'dead'), step(id, 'spouse')], rel: {a: 0, b: 0, spouse: true}};
        if (!rel || rel.anc == null) return null;
        const climb = (from, to, depth) => { if (from === to) return [from]; if (depth <= 0) return null; for (const p of C.legalParents(from)) { const r = climb(p, to, depth - 1); if (r) return [from, ...r]; } return null; };
        const up = climb(C.dead, rel.anc, rel.a), down = climb(id, rel.anc, rel.b);
        if (!up || !down) return null;
        const T = x => R._main?.T?.(x) || R.timings?.[x] || '';
        const steps = [];
        up.forEach((x, i) => steps.push(step(x, i === 0 ? 'dead' : x === rel.anc ? 'anc' : 'up')));
        down.reverse().slice(1).forEach(x => steps.push(step(x, x === id ? 'heir' : ['pre', 'ren', 'ind'].includes(T(x)) ? 'repr' : 'down')));
        steps[steps.length - 1].role = 'heir';
        return {steps, rel};
    }
    /** 🌿 la branche d'un héritier : son chemin, sa part (seulement la sienne), les autres héritiers de la même souche (des noms, sans montant) */
    function branchOf(R, id) {
        const ch = chainTo(R, id); if (!ch) return null;
        const row = (R.rows || []).find(r => Number(r.id) === Number(id));
        const top = ch.steps.find(s => s.role !== 'dead' && s.role !== 'up' && s.role !== 'anc')?.id;
        const others = (R.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && Number(r.id) !== Number(id) && r.share !== '0')
            .filter(r => { const c = chainTo(R, r.id); return c && top != null && c.steps.some(s => s.id === top) && c.steps.length > 1; })
            .map(r => ({id: r.id, name: r.name, kin: r.kin}));
        return {...ch, share: row?.share || '0', pct: row?.pct || 0, kin: row?.kin || '', name: row?.name || ch.steps[ch.steps.length - 1].name, others};
    }
    const ROLE_L = {dead: 'Défunt', up: 'Ascendant', anc: 'Ancêtre commun', down: 'Lien de parenté', repr: 'Mort avant ou renonçant : représenté', heir: 'Héritier', spouse: 'Conjoint'};
    /** le chemin dessiné (SVG, des cases de haut en bas) : des noms et des années, jamais un numéro de fiche */
    function pathSvg(steps, {t = T0, share = '', others = []} = {}) {
        const W = 360, BH = 54, G = 26, pad = 8, n = steps.length, extra = others.length ? 22 + others.length * 18 : 0;
        const H = pad * 2 + n * BH + (n - 1) * G + extra;
        const cut = (s, k) => (s.length > k ? s.slice(0, k - 1) + '…' : s);
        let y = pad, out = '';
        steps.forEach((s, i) => {
            const strong = s.role === 'heir' || s.role === 'spouse' || s.role === 'dead';
            out += `<g class="sp7-node is-${s.role}"><rect x="20" y="${y}" width="${W - 40}" height="${BH}" rx="0" class="sp7-rect" fill="${strong ? '#f5f7fb' : '#fff'}" stroke="#000" stroke-width="${strong ? 2.5 : 1.5}"${s.role === 'repr' ? ' stroke-dasharray="5 3"' : ''}/>`
                + `<text x="${W / 2}" y="${y + 21}" text-anchor="middle" class="sp7-n" fill="#000" font-family="sans-serif" font-size="13" font-weight="700">${esc(cut(s.name, 34))}${s.years ? ` (${esc(s.years)})` : ''}</text>`
                + `<text x="${W / 2}" y="${y + 40}" text-anchor="middle" class="sp7-r" fill="#333" font-family="sans-serif" font-size="11">${esc(cut(t(ROLE_L[s.role] || ''), 46))}${s.role === 'heir' && share ? ` · ${esc(t('part indicative : {s}', {s: share}))}` : ''}</text></g>`;
            if (i < n - 1) { const y1 = y + BH, y2 = y + BH + G; out += `<line x1="${W / 2}" y1="${y1}" x2="${W / 2}" y2="${y2 - 3}" class="sp7-ln" stroke="#000" stroke-width="1.5"/><path d="M${W / 2 - 5} ${y2 - 9} L${W / 2} ${y2 - 2} L${W / 2 + 5} ${y2 - 9}" class="sp7-ar" fill="none" stroke="#000" stroke-width="1.5"/>`; }
            y += BH + G;
        });
        if (others.length) {
            y = y - G + 18;
            out += `<text x="20" y="${y}" class="sp7-r" fill="#333" font-family="sans-serif" font-size="11">${esc(t('Dans la même branche (sans montant) :'))}</text>`;
            others.forEach((o, i) => { out += `<text x="28" y="${y + 18 * (i + 1)}" class="sp7-n2" fill="#000" font-family="sans-serif" font-size="12">• ${esc(cut(`${o.name}${o.kin ? ` — ${o.kin}` : ''}`, 48))}</text>`; });
        }
        return `<svg class="sp7-path" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(t('Chemin de parenté'))}" xmlns="http://www.w3.org/2000/svg">${out}</svg>`;
    }
    /** 💬 « Pourquoi j'hérite » : quelques phrases simples, pour l'héritier (des noms, jamais un numéro) */
    function whyText(R, id, {t = T0} = {}) {
        const ch = chainTo(R, id); const row = (R?.rows || []).find(r => Number(r.id) === Number(id));
        if (!ch || !row) return null;
        const dead = ch.steps[0].name, me = row.name, out = [];
        if (row.role === 'spouse') {
            out.push(t('{me} hérite de {dead} parce qu’ils étaient mariés au jour du décès (le conjoint survivant hérite, art. 732 du Code civil).', {me, dead}));
        } else {
            out.push(t('{me} hérite de {dead} parce que {me} est {kin} de {dead}.', {me, dead, kin: row.kin || t('parent')}));
            const ORD = {1: t('La loi appelle d’abord les enfants et leurs descendants.'), 2: t('{dead} n’a pas laissé d’enfant : la loi appelle alors le père et la mère, les frères et sœurs et leurs descendants.', {dead}),
                3: t('{dead} n’a laissé ni enfant, ni frère, ni sœur : la loi appelle les grands-parents et autres ascendants.', {dead}), 4: t('{dead} n’a laissé ni enfant, ni frère, ni sœur, ni ascendant : la loi appelle les oncles, tantes et cousins, jusqu’au 6e degré.', {dead})};
            if (ORD[R.order]) out.push(ORD[R.order]);
            const mid = ch.steps.filter(s => s.role === 'repr');
            if (mid.length) out.push(t('{who} ne peut plus hériter (mort avant, ou a renoncé) : ses enfants prennent sa place, c’est la « représentation ».', {who: mid.map(s => s.name).join(', ')}));
        }
        const pathTxt = ch.steps.map(s => s.name).join(' → ');
        out.push(t('Le chemin de parenté : {p}.', {p: pathTxt}));
        if (row.share && row.share !== '0') out.push(t('Part indicative : {s} de la succession, à confirmer par le notaire.', {s: row.share}));
        return {lines: out, steps: ch.steps, name: me, dead};
    }

    /* ═════ ⏰ Relances prêtes : le délai est passé, pas de réponse ═════ */
    const HEIR_KINDS = ['contact', 'contrat', 'relance', 'etranger'];
    /** les courriers du dossier à relancer aujourd'hui : [{courrier, late (jours), heir}] */
    function relancesDue(D, today) {
        const t = dayN(today); if (t == null) return [];
        return (D?.courriers || []).filter(c => c.relance_date && dayN(c.relance_date) != null && dayN(c.relance_date) <= t && !['yes', 'no', 'later'].includes(c.reponse) && !c.signe_le && c.statut !== 'reponse_recue' && c.statut !== 'clos')
            .map(c => ({courrier: c, late: t - dayN(c.relance_date), heir: HEIR_KINDS.includes(c.kind) && !!c.person_id}))
            .sort((a, b) => b.late - a.late || a.courrier.id - b.courrier.id);
    }
    /** le modèle de relance (les champs des ✉️ courriers en série, B6) */
    const RELANCE_HEIR = '{civilité} {prénom} {nom}\n{adresse}\n\n{date}\n\nRéf. : {dossier}\n\n{civilité},\n\nJe me permets de revenir vers vous au sujet de mon courrier du {envoyé_le}, resté sans réponse à ce jour.\nUne succession en cours pourrait vous concerner. Pourriez-vous me contacter, par courrier, téléphone ou courriel ? Cette démarche ne vous engage à rien.\n\nJe vous prie d’agréer, {civilité}, l’expression de mes salutations distinguées.\n\n{expéditeur}';
    const RELANCE_ACTE = '{destinataire}\n\n{date}\n\nRéf. : {dossier}\nObjet : relance de ma demande du {envoyé_le}\n\nMadame, Monsieur,\n\nLe {envoyé_le}, je vous ai demandé : {objet}.\nN’ayant pas encore reçu de réponse, je me permets de renouveler ma demande. Si un renseignement manque, merci de me le faire savoir.\n\nJe vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.\n\n{expéditeur}';
    function relanceLetter(D, due, {t = T0, date = '', sender = '', fmt = s => s} = {}) {
        const c = due.courrier;
        if (due.heir) {
            const v = O.letterValues(D, {id: c.person_id, kin: ''}, {t, date, sent: fmt(c.date_envoi), sender});
            return O.fillLetter(t(RELANCE_HEIR), v);
        }
        const tx = t(RELANCE_ACTE).replace('{destinataire}', () => c.destinataire || t('Madame, Monsieur')).replace('{objet}', () => c.objet || t('une copie d’acte'));
        return O.fillLetter(tx, {'date': date, 'dossier': D.number || '', 'envoyé_le': fmt(c.date_envoi), 'expéditeur': sender});
    }

    /* ═════ 📮 Le numéro d'un recommandé, lu sur l'accusé de réception (OCR, à confirmer) ═════ */
    /** les numéros possibles dans le texte lu : 13 caractères (ex. « 1A 123 456 7890 1 », « RR 123 456 789 FR ») ; les plus sûrs d'abord */
    function recNumbers(text) {
        const out = new Map();
        const lines = String(text || '').toUpperCase().split(/\n+/);
        const fix = s => s.replace(/[^A-Z0-9]/g, '');
        for (const line of lines) {
            const flat = fix(line.replace(/[—–-]/g, ' '));
            const scan = (re, score) => { for (const m of flat.matchAll(re)) { const v = m[0]; if (!out.has(v) || out.get(v) < score) out.set(v, score); } };
            scan(/\d[A-Z]\d{11}/g, 3); // La Poste, lettre recommandée (« 1A… »)
            scan(/[A-Z]{2}\d{9}[A-Z]{2}/g, 3); // international (« RR… FR »)
            if (out.size) continue; // un numéro sûr sur la ligne : pas de devinette à côté
            // 13 caractères dans des groupes séparés par des espaces (au moins 10 chiffres)
            const groups = line.replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
            for (let i = 0; i < groups.length; i++) {
                let s = '';
                for (let j = i; j < groups.length && s.length < 13; j++) { s += groups[j]; if (s.length === 13 && (s.match(/\d/g) || []).length >= 10 && !out.has(s)) out.set(s, 2); }
            }
        }
        return [...out.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v).slice(0, 6);
    }
    /** « 1A12345678901 » → « 1A 123 456 7890 1 » (plus lisible) */
    const recPretty = n => { const s = String(n || '').replace(/\s+/g, ''); return /^\d[A-Z]\d{11}$/.test(s) ? `${s.slice(0, 2)} ${s.slice(2, 5)} ${s.slice(5, 8)} ${s.slice(8, 12)} ${s.slice(12)}` : /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(s) ? `${s.slice(0, 2)} ${s.slice(2, 5)} ${s.slice(5, 8)} ${s.slice(8, 11)} ${s.slice(11)}` : s; };

    /* ═════ 📅 Les échéances et rendez-vous du dossier, en .ics (LCNDA_APP.ics.build) ═════ */
    /** [{uid, date:{y,m,d}, summary, description, alarm}] : jamais l'adresse d'un vivant ; le nom d'un héritier seulement s'il est dans le libellé tapé */
    function icsEvents(D, {t = T0, today = ''} = {}) {
        const ev = [], ymd = iso => { const [y, m, d] = iso.split('-').map(Number); return {y, m, d}; };
        const pre = `${t('Dossier {n}', {n: D?.number || ''})} · `;
        const KL = {declaration: '🧾', relance: '⏰', remise: '📦', rdv: '📅', autre: '•'};
        for (const d of D?.deadlines || []) {
            if (d.done || !okDate(d.due)) continue;
            ev.push({uid: `lcnda-succ-${D.id}-dl-${d.id}@lcnda.local`, date: ymd(d.due), summary: `${KL[d.kind] || '•'} ${pre}${d.label}`, description: t('Échéance du dossier de succession {n}. Exporté depuis LCNDA.', {n: D.number || ''}), alarm: true});
        }
        for (const c of D?.courriers || []) {
            if (!okDate(c.relance_date) || ['yes', 'no', 'later'].includes(c.reponse) || c.signe_le || c.statut === 'reponse_recue') continue;
            if (today && dayN(c.relance_date) < dayN(today)) continue;
            ev.push({uid: `lcnda-succ-${D.id}-rl-${c.id}@lcnda.local`, date: ymd(c.relance_date), summary: `⏰ ${pre}${t('Relance du courrier « {o} »', {o: String(c.objet || '').slice(0, 80)})}`, description: t('Relance prévue dans le Registre de courriers. Exporté depuis LCNDA.'), alarm: true});
        }
        return ev.sort((a, b) => `${a.date.y}${String(a.date.m).padStart(2, '0')}${String(a.date.d).padStart(2, '0')}`.localeCompare(`${b.date.y}${String(b.date.m).padStart(2, '0')}${String(b.date.d).padStart(2, '0')}`));
    }

    /* ═════ 🗒 Le point d'étape mensuel pour le notaire (texte ; sans montants si l'écran partagé est actif) ═════ */
    const STATE_L = {ouvert: 'Ouvert', recherche: 'En recherche', trouves: 'Héritiers trouvés', remis: 'Remis au notaire', clos: 'Clos', archive: 'Archivé'};
    const hm = m => `${Math.floor((m || 0) / 60)} h ${String((m || 0) % 60).padStart(2, '0')}`;
    /** month : « 2026-12 » → {title, text, counts} */
    function monthReport(D, R, month, {t = T0, money = c => `${(c / 100).toFixed(2)} €`, masked = false, mask = s => s, fmt = s => s, sender = ''} = {}) {
        const inM = s => String(s || '').startsWith(month);
        const heirs = (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
        const cs = D?.courriers || [];
        const contacted = new Set(cs.filter(c => HEIR_KINDS.includes(c.kind) && c.person_id).map(c => c.person_id));
        const answered = new Set(cs.filter(c => HEIR_KINDS.includes(c.kind) && c.person_id && (['yes', 'no', 'later'].includes(c.reponse) || c.signe_le)).map(c => c.person_id));
        const signed = new Set(cs.filter(c => c.signe_le).map(c => c.person_id));
        const pieces = Object.values(D?.pieces || {}); const asked = cs.filter(c => c.kind === 'acte' && c.statut !== 'reponse_recue');
        const jr = (D?.journal || []).filter(j => inM(j.at) && !['pdf', 'export'].includes(j.kind)).slice(0, 25).reverse();
        const next = (D?.deadlines || []).filter(d => !d.done && okDate(d.due) && d.due >= `${month}-01`).slice(0, 6);
        const fees = (D?.fees || []).filter(f => inM(f.day));
        const minutes = fees.filter(f => f.kind === 'time').reduce((a, f) => a + (f.minutes || 0), 0), costs = fees.filter(f => f.kind === 'cost').reduce((a, f) => a + (f.amount_cents || 0), 0);
        const [y, m] = month.split('-').map(Number);
        let mlabel = month; try { mlabel = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR', {month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) {}
        const L = [];
        L.push(t('POINT D’ÉTAPE — {m}', {m: mlabel.toLocaleUpperCase('fr')}));
        L.push(t('Dossier {n} · {title}', {n: D.number || '', title: D.title || ''}));
        if (D.notary) L.push(t('À l’attention de : {who}{ref}', {who: D.notary, ref: D.notary_ref ? ` (${t('réf.')} ${D.notary_ref})` : ''}));
        L.push('');
        L.push(t('Où en est le dossier : {s}', {s: t(STATE_L[D.state] || D.state || '')}));
        L.push(t('Héritiers identifiés : {n} · contactés : {c} · ont répondu : {a} · contrats signés : {s}', {n: heirs.length, c: contacted.size, a: answered.size, s: signed.size}));
        const unk = heirs.filter(h => h.unknown).length; if (unk) L.push(t('Héritiers dont l’existence reste à vérifier : {n}', {n: unk}));
        L.push(t('Pièces : {h} en main · {a} demandées, en attente de réponse', {h: pieces.filter(p => p.state === 'have').length, a: asked.length}));
        L.push('');
        L.push(t('Ce qui a été fait ce mois-ci :'));
        if (jr.length) jr.forEach(j => L.push(`– ${fmt(globalThis.LCNDA_I18N?.jourIci?.(j.at) ?? String(j.at).slice(0, 10))} : ${String(j.text).replace(/\s+/g, ' ').slice(0, 220)}`)); else L.push(`– ${t('rien de noté au journal ce mois-ci')}`);
        L.push('');
        L.push(t('Prochaines étapes :'));
        if (next.length) next.forEach(d => L.push(`– ${fmt(d.due)} : ${d.label}`)); else L.push(`– ${t('aucune échéance notée')}`);
        L.push('');
        if (masked) L.push(t('Temps et frais : masqués (écran partagé).'));
        else L.push(t('Temps passé ce mois-ci : {t} · frais engagés : {c} (indicatif)', {t: hm(minutes), c: money(costs)}));
        if (sender) { L.push(''); L.push(sender); }
        const text = L.join('\n');
        return {title: t('Point d’étape — dossier {n} — {m}', {n: D.number || '', m: mlabel}), text: masked ? mask(text) : text, counts: {heirs: heirs.length, contacted: contacted.size, answered: answered.size, signed: signed.size, journal: jr.length}};
    }

    /* ═════ 🪪 Pièces d'identité des héritiers : la date d'expiration et l'alerte (une échéance) ═════ */
    const ID_KINDS = [['cni', 'Carte d’identité'], ['passeport', 'Passeport'], ['titre', 'Titre de séjour'], ['autre', 'Autre pièce']];
    const ID_WARN = 60; // jours avant l'expiration : l'échéance « à renouveler »
    /** l'état d'une pièce à une date : {state: 'ok'|'soon'|'expired'|'none', days} */
    function idState(expire, today, warn = ID_WARN) {
        const e = dayN(expire), t = dayN(today); if (e == null || t == null) return {state: 'none', days: null};
        const days = e - t; return {state: days < 0 ? 'expired' : days <= warn ? 'soon' : 'ok', days};
    }
    const idWarnDate = (expire, warn = ID_WARN) => addDays(expire, -warn);

    /* ═════ ⚖️ Cas particuliers : ce que dit le dossier, en clair (adoption, renonciation, indignité, PACS, attribution, Alsace-Moselle) ═════ */
    const ALSACE_DEPTS = ['57', '67', '68'];
    const ALSACE_RE = /\b(?:Moselle|Bas-Rhin|Haut-Rhin|Alsace|Strasbourg|Mulhouse|Colmar|Metz|Thionville|Haguenau|Forbach|Sarreguemines|Saint-Avold|Sélestat|Saverne|Guebwiller)\b/i;
    /** {on, why, manual} : d'après le lieu du décès, la dernière adresse (code postal 57, 67, 68), ou coché à la main */
    function alsaceOf(D) {
        const manual = D?.p7?.alsace;
        if (manual === true || manual === false) return {on: manual, why: 'manual', manual: true};
        const texts = [D?.death_place_text, D?.last_address].map(s => String(s || ''));
        for (const s of texts) {
            const cp = s.match(/\b(\d{2})\d{3}\b/); if (cp && ALSACE_DEPTS.includes(cp[1])) return {on: true, why: s, manual: false};
            const dep = s.match(/\((57|67|68)\)/); if (dep) return {on: true, why: s, manual: false};
            if (ALSACE_RE.test(s)) return {on: true, why: s, manual: false};
        }
        return {on: false, why: '', manual: false};
    }
    const ALSACE_CHECK = [
        ['requete', 'Requête en délivrance du certificat d’héritier au tribunal judiciaire (ou tribunal de proximité) du dernier domicile du défunt'],
        ['deces', 'Acte de décès du défunt'],
        ['etatcivil', 'Actes d’état civil prouvant le lien de parenté de chaque héritier (livret de famille, actes de naissance)'],
        ['testament', 'Testament éventuel, ou recherche au Fichier central des dispositions de dernières volontés'],
        ['honneur', 'Déclaration sur l’honneur des héritiers (pas d’autre héritier connu, pas d’autre testament)'],
        ['livrefoncier', 'Après délivrance : inscription au livre foncier pour les immeubles (le certificat sert de preuve)'],
    ];
    /**
     * Les cas du dossier → [{key, icon, title, level ('info'|'warn'), lines: [texte], who: [noms], links: [[url, libellé]]}]
     * D : le dossier (graph, overrides, death_iso, p4, p7) ; R : la dévolution (rows, _ctx).
     */
    function special(D, R, {t = T0} = {}) {
        const out = [], C = R?._ctx, G = C?.G, P = id => G?.P?.[id], nm = id => K.name(P(id));
        const ov = D?.overrides || {}, death = String(D?.death_iso || R?.deathDate || '');
        const heirIds = new Set((R?.rows || []).filter(r => ['heir', 'parent', 'spouse', 'souche'].includes(r.role)).map(r => Number(r.id)));
        // 🧩 adoption : un lien « adopté » dans le graphe
        const adopted = [...new Set((D?.graph?.parents || []).filter(l => l.rel === 'adopted').map(l => Number(l.child)))];
        if (adopted.length) {
            const lines = adopted.map(id => { const k = ov[id]?.adoption; return k === 'pleniere' ? t('{n} : adoption plénière — hérite de ses parents adoptifs comme un enfant de naissance, et n’hérite plus de sa famille d’origine (art. 356, 358).', {n: nm(id) || '?'})
                : k === 'simple' ? t('{n} : adoption simple — garde ses droits dans sa famille d’origine et hérite aussi de l’adoptant ; il n’est pas héritier réservataire des ascendants de l’adoptant (art. 364, 368).', {n: nm(id) || '?'})
                : t('{n} : type d’adoption pas encore choisi (👥 Héritiers → « Type d’adoption ? ») : le calcul compte les deux familles en attendant.', {n: nm(id) || '?'}); });
            lines.push(t('Impôts : en adoption simple, les droits de succession sont en principe ceux entre non-parents, sauf exceptions (art. 786 du CGI) : à voir avec le notaire.'));
            out.push({key: 'adoption', icon: '🧩', title: t('Adoption simple ou plénière'), level: adopted.some(id => !ov[id]?.adoption) ? 'warn' : 'info', lines, who: adopted.map(nm),
                links: [[LINKS.adopt356, t('Code civil art. 356 (plénière)')], [LINKS.adopt364, t('Code civil art. 364 (simple)')], [LINKS.adopt368, t('Code civil art. 368')], [LINKS.cgi786, t('CGI art. 786')]]});
        }
        // 🙅 renonciation (représentation depuis le 1er janvier 2007) et ⛔ indignité
        const ren = Object.keys(ov).filter(id => ov[id]?.status === 'renonce').map(Number), ind = Object.keys(ov).filter(id => ov[id]?.status === 'indigne').map(Number);
        const before2007 = /^\d{4}/.test(death) && death < '2007-01-01';
        const kidsIn = id => (C ? C.legalKids(id) : []).filter(k => heirIds.has(k)).map(nm);
        if (ren.length) {
            const lines = ren.map(id => { const k = kidsIn(id); return k.length ? t('{n} renonce : ses descendants le représentent ({k}).', {n: nm(id) || '?', k: k.join(', ')}) : t('{n} renonce : sans descendant, sa part va aux autres héritiers.', {n: nm(id) || '?'}); });
            lines.push(t('Depuis le 1er janvier 2007, les enfants d’un héritier qui renonce prennent sa place (art. 754) ; ils rapportent ce que le renonçant avait reçu en donation. La renonciation se fait au tribunal judiciaire, par le formulaire officiel (art. 805).'));
            if (before2007) lines.push(t('⚠️ Décès avant le 1er janvier 2007 : le renonçant n’était PAS représenté à l’époque. Le calcul affiché fait comme aujourd’hui : sa part devrait aller à ses cohéritiers. À faire vérifier par le notaire.'));
            out.push({key: 'renonce', icon: '🙅', title: t('Héritier qui renonce, représenté par ses enfants'), level: before2007 ? 'warn' : 'info', lines, who: ren.map(nm),
                links: [[LINKS.repr754, t('Code civil art. 754')], [LINKS.renonce805, t('Code civil art. 805')], [LINKS.renonceForm, t('Service-public : formulaire de renonciation')]]});
        }
        if (ind.length) {
            const lines = ind.map(id => { const k = kidsIn(id); return k.length ? t('{n} est indigne : ses descendants le représentent ({k}).', {n: nm(id) || '?', k: k.join(', ')}) : t('{n} est indigne : sans descendant, sa part va aux autres héritiers.', {n: nm(id) || '?'}); });
            lines.push(t('L’indignité est de plein droit après certaines condamnations (art. 726) ; dans les autres cas, elle doit être déclarée par le tribunal (art. 727). Les enfants de l’indigne viennent par représentation (art. 755).'));
            if (before2007) lines.push(t('⚠️ Décès avant le 1er janvier 2007 : la représentation de l’indigne n’existait pas encore. À faire vérifier par le notaire.'));
            out.push({key: 'indigne', icon: '⛔', title: t('Indignité successorale'), level: 'warn', lines, who: ind.map(nm),
                links: [[LINKS.indigne726, t('Code civil art. 726')], [LINKS.indigne727, t('Code civil art. 727')], [LINKS.indigne755, t('Code civil art. 755')]]});
        }
        // 💞 partenaire de PACS ou concubin : il n'hérite pas sans testament
        const dead = Number(D?.deceased_id) || C?.dead || 0;
        const partners = (D?.graph?.unions || []).filter(u => (Number(u.a) === dead || Number(u.b) === dead)).filter(u => {
            const x = Number(u.a) === dead ? Number(u.b) : Number(u.a), o = ov[x]?.spouse;
            return x && P(x) && (u.free || o === 'not' || (u.married !== true && o !== 'married' && !u.divorced)) && !(R?.rows || []).some(r => Number(r.id) === x && r.role === 'spouse');
        }).map(u => (Number(u.a) === dead ? Number(u.b) : Number(u.a)));
        if (partners.length) {
            out.push({key: 'pacs', icon: '💞', title: t('Partenaire de PACS ou concubin'), level: 'warn', who: partners.map(nm), lines: [
                t('{n} n’est pas noté(e) comme marié(e) avec le défunt : sans testament, il ou elle n’hérite de RIEN (seul l’époux marié hérite, art. 732).', {n: partners.map(nm).join(', ')}),
                t('Partenaire de PACS : droit de rester un an dans le logement (art. 515-6, qui renvoie à l’art. 763) ; s’il reçoit par testament, il ne paie pas de droits de succession (art. 796-0 bis du CGI).'),
                t('Concubin : aucun droit sans testament ; s’il reçoit par testament, les droits de succession sont très élevés (60 %, art. 777 du CGI).'),
                t('Piste : chercher un testament (Fichier central des dispositions de dernières volontés, par le notaire). Un testament peut lui laisser la part dont le défunt pouvait disposer librement.')],
            links: [[LINKS.pacs515, t('Code civil art. 515-6')], [LINKS.logement763, t('Code civil art. 763')], [LINKS.cgi796, t('CGI art. 796-0 bis')], [LINKS.cgi777, t('CGI art. 777')], [LINKS.testament, t('Service-public : le testament')]]});
        }
        // 🏡 attribution préférentielle : une maison ou une exploitation dans l'inventaire
        const immo = (D?.p4?.items?.immo || []).filter(x => ['maison', 'appartement', 'agricole', 'bois', 'terrain'].includes(x.data?.nature || x.nature));
        if (immo.length) {
            out.push({key: 'attrib', icon: '🏡', title: t('Attribution préférentielle'), level: 'info', who: immo.map(x => x.data?.label || x.label || ''), lines: [
                t('Biens concernés : {l}.', {l: immo.map(x => x.data?.label || x.label || '').filter(Boolean).join(', ')}),
                t('Le conjoint survivant ou un héritier qui habitait le logement, ou qui participait à l’exploitation (agricole, commerciale…), peut demander à le recevoir dans le partage, en versant une soulte aux autres (art. 831 à 834).'),
                t('À noter dans le dossier : qui y habitait au décès, qui y travaillait. Le conjoint a aussi un droit au logement (art. 763 et 764).')],
            links: [[LINKS.attrib831, t('Code civil art. 831')], [LINKS.attrib831_2, t('Code civil art. 831-2')], [LINKS.logement763, t('Code civil art. 763')]]});
        }
        // 🥨 Alsace-Moselle : le certificat d'héritier (droit local)
        const al = alsaceOf(D);
        if (al.on) out.push({key: 'alsace', icon: '🥨', title: t('Alsace-Moselle : certificat d’héritier'), level: 'warn', who: [], lines: [
            t('Le défunt semble rattaché au Bas-Rhin, au Haut-Rhin ou à la Moselle ({w}). Le droit local y prévoit le certificat d’héritier, délivré par le tribunal (loi du 1er juin 1924, art. 74 et suivants).', {w: al.manual ? t('coché à la main') : al.why}),
            t('Il sert notamment au livre foncier. Voir la liste à cocher ci-dessous.')],
        links: [[LINKS.alsace, t('Service-public : certificat d’héritier (Alsace-Moselle)')]], check: ALSACE_CHECK});
        return out;
    }

    /* ═════ 🏛 Demandes d'actes par mairie (depuis « Pièces à obtenir ») ═════ */
    /** groups = C2.groupMissing(D, P) ; book = le carnet d'adresses ([{kind, name, address}]) → [{service, city, address, letter, keys, items}] */
    function mairieLetters(D, groups, {t = T0, book = [], sender = '', date = ''} = {}) {
        const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
        return (groups || []).filter(g => g.place).map(g => {
            const hit = book.find(b => fold(b.name) === fold(g.service)) || book.find(b => b.kind === 'mairie' && fold(b.name).includes(fold(g.place)));
            const list = g.items.map(it => `– ${it.what}${it.act ? ` (${it.act})` : ''}`).join('\n');
            const letter = [g.service, hit?.address || '', '', date, '', t('Réf. : {n}', {n: D.number || ''}), t('Objet : demande de copies intégrales d’actes d’état civil'), '',
                t('Madame, Monsieur,'), '', t('Généalogiste successoral, je suis chargé(e) d’établir la dévolution d’une succession{who}. Je vous serais reconnaissant(e) de bien vouloir m’adresser une copie intégrale des actes suivants :', {who: D.notary ? t(' à la demande de {n}', {n: D.notary}) : ''}),
                list, '', t('Une enveloppe timbrée à mon adresse est jointe. Je reste à votre disposition pour tout renseignement.'), '', t('Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.'), '', sender].join('\n').replace(/\n{3,}/g, '\n\n');
            return {service: g.service, city: g.place, address: hit?.address || '', fromBook: !!hit, letter, keys: g.keys, items: g.items};
        });
    }

    /* ═════ 💱 Anciens francs → euros (valeur nominale ; l'érosion monétaire : ↗ convertisseur de l'Insee) ═════ */
    const EURO_RATE = 6.55957; // 1 euro = 6,55957 francs (taux fixé le 31 décembre 1998, en vigueur le 1er janvier 1999)
    /** {ok, old (anciens francs, avant 1960), nf (nouveaux francs), eur, why} ; value : nombre ou texte « 12 500,50 » */
    function francs(value, year) {
        const v = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[\s  ]/g, '').replace(',', '.'));
        const y = Number(year);
        if (!Number.isFinite(v) || v < 0) return {ok: false, why: 'value'};
        if (!Number.isInteger(y) || y < 1795 || y > 2001) return {ok: false, why: 'year'};
        const old = y < 1960, nf = old ? v / 100 : v;
        return {ok: true, old, nf, eur: Math.round(nf / EURO_RATE * 100) / 100, inseeRange: y >= 1901};
    }

    /* ═════ 🤝 Travailler à deux : le fichier d'un dossier, puis la fusion (doublons détectés) ═════ */
    const BUNDLE_KIND = 'lcnda-succ-p7';
    const cleanP4 = data => { const o = {...(data || {})}; delete o.person_id; return o; };
    /** le fichier à donner (échéances, inventaire et outils 🧮, notes, pièces d'identité ; aucune adresse de vivant) */
    function bundleOf(D, by) {
        const it = D?.p4?.items || {};
        return {kind: BUNDLE_KIND, v: 1, by: String(by || '').slice(0, 120), at: new Date().toISOString().slice(0, 19), case: {number: D.number || '', title: D.title || ''},
            deadlines: (D.deadlines || []).map(d => ({due: d.due, label: d.label, kind: d.kind, done: !!d.done})),
            p4: Object.entries(it).flatMap(([tool, list]) => (list || []).map(x => ({tool, data: cleanP4(x.data || x)}))),
            notes: (D.p7?.notes || []).map(n => ({at: n.at, text: n.text, by: n.by || ''}))};
    }
    const sigDl = d => `${d.due}|${String(d.label || '').replace(/\s*\(apporté par [^)]*\)$/u, '').trim().toLowerCase()}`;
    const sigP4 = (tool, d) => `${tool}|${String(d?.label || d?.assureur || d?.name || d?.donee || '').trim().toLowerCase()}|${d?.amount_cents ?? d?.value_cents ?? d?.capital ?? d?.value_now ?? ''}`;
    const sigNote = n => String(n.text || '').trim().toLowerCase();
    /** ce que le fichier apporte : {ok, why, by, add: {deadlines, p4, notes}, dup: {…}, sameCase} */
    function mergePlan(D, b) {
        if (!b || b.kind !== BUNDLE_KIND || b.v !== 1) return {ok: false, why: 'format'};
        const haveDl = new Set((D.deadlines || []).map(sigDl)), haveP4 = new Set(Object.entries(D.p4?.items || {}).flatMap(([tool, l]) => (l || []).map(x => sigP4(tool, x.data || x)))), haveN = new Set((D.p7?.notes || []).map(sigNote));
        const split = (list, sig, have) => { const add = [], dup = []; const seen = new Set(have); for (const x of Array.isArray(list) ? list : []) { const s = sig(x); if (seen.has(s)) dup.push(x); else { seen.add(s); add.push(x); } } return {add, dup}; };
        const dl = split((b.deadlines || []).filter(d => okDate(d.due) && d.label), sigDl, haveDl);
        const p4 = split((b.p4 || []).filter(x => x && typeof x.tool === 'string' && x.data && typeof x.data === 'object'), x => sigP4(x.tool, x.data), haveP4);
        const nt = split((b.notes || []).filter(n => n && String(n.text || '').trim()), sigNote, haveN);
        return {ok: true, by: String(b.by || '').trim(), sameCase: !b.case?.number || b.case.number === D.number, case: b.case || {},
            add: {deadlines: dl.add, p4: p4.add, notes: nt.add}, dup: {deadlines: dl.dup, p4: p4.dup, notes: nt.dup},
            nAdd: dl.add.length + p4.add.length + nt.add.length, nDup: dl.dup.length + p4.dup.length + nt.dup.length};
    }

    /* ═════ 🔒 Avant de fermer le dossier ═════ */
    const CLOSE_MANUAL = [['originaux', 'Originaux des pièces rendus (ou remis au notaire)'], ['honoraires', 'Honoraires facturés et encaissés'], ['heritiers', 'Héritiers prévenus de la fin du dossier'], ['notes', 'Notes de travail relues (rien d’inutile ne reste)']];
    /** [{key, level ('ok'|'warn'|'miss'), text, detail}] + {ok, total, ready} */
    function closeList(D, R, today, {t = T0} = {}) {
        const items = [], add = (key, ok, text, detail = '', soft = false) => items.push({key, level: ok ? 'ok' : soft ? 'warn' : 'miss', text, detail});
        const st = D?.state || '';
        add('state', ['remis', 'clos', 'archive'].includes(st), t('Dossier remis au notaire'), t('État : {s}', {s: t(STATE_L[st] || st)}));
        const open = (D?.deadlines || []).filter(d => !d.done);
        add('deadlines', !open.length, t('Toutes les échéances sont faites'), open.length ? t('Encore à faire : {n}', {n: open.length}) : '');
        const due = relancesDue(D, today);
        add('relances', !due.length, t('Aucune relance en retard'), due.length ? t('Relances en retard : {n}', {n: due.length}) : '', true);
        const heirs = (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
        const signed = new Set((D?.courriers || []).filter(c => c.signe_le).map(c => Number(c.person_id)));
        const notSigned = heirs.filter(h => !signed.has(Number(h.id)));
        add('contracts', heirs.length > 0 && !notSigned.length, t('Contrats de révélation signés'), notSigned.length ? t('Pas encore signé : {l}', {l: notSigned.map(h => h.name).slice(0, 6).join(', ')}) : '', true);
        const waiting = (D?.courriers || []).filter(c => c.kind === 'acte' && c.statut !== 'reponse_recue');
        add('actes', !waiting.length, t('Demandes d’actes toutes revenues'), waiting.length ? t('Sans réponse : {n}', {n: waiting.length}) : '', true);
        add('fees', (D?.fees || []).length > 0, t('Temps et frais notés'), '', true);
        const keep = D?.p3?.keep; add('rgpd', !!(keep && (keep.until || keep.closed_on)) || st !== 'clos', t('Durée de conservation des données notée (RGPD)'), keep?.until ? t('Fin de conservation : {d}', {d: keep.until}) : '', true);
        const ids = Object.values(D?.p7?.ids || {}); const exp = ids.filter(x => idState(x.expire, today).state === 'expired');
        if (ids.length) add('ids', !exp.length, t('Pièces d’identité des héritiers valides'), exp.length ? t('Expirées : {n}', {n: exp.length}) : '', true);
        const ticks = D?.p7?.close || {};
        for (const [k, l] of CLOSE_MANUAL) add('m:' + k, !!ticks[k], t(l), ticks[k] ? t('Coché le {d}', {d: ticks[k]}) : '', true);
        const ok = items.filter(i => i.level === 'ok').length;
        return {items, ok, total: items.length, miss: items.filter(i => i.level === 'miss').length, warn: items.filter(i => i.level === 'warn').length, ready: items.every(i => i.level === 'ok')};
    }

    /* ═════ 🛡 Registre RGPD des traitements (un modèle à remplir) ═════ */
    const RGPD_FIELDS = [['name', SENS('Traitement', 'processing-activity')], ['purpose', 'Finalité (à quoi ça sert)'], ['basis', 'Base légale'], ['people', 'Personnes concernées'], ['data', 'Données traitées'], ['recipients', 'Destinataires'],
        ['transfer', 'Transfert hors Union européenne'], ['keep', 'Durée de conservation'], ['security', 'Mesures de sécurité']];
    const RGPD_BASES = [['contrat', 'Exécution d’un contrat'], ['legal', 'Obligation légale'], ['interet', 'Intérêt légitime'], ['consent', 'Consentement'], ['mission', 'Mission d’intérêt public']];
    function rgpdDefault({t = T0, keepYears = ''} = {}) {
        return [{name: t('Recherche d’héritiers (dossiers de succession)'), purpose: t('Identifier et retrouver les héritiers d’une succession à la demande d’un notaire'), basis: 'interet',
            people: t('Défunts, héritiers, ayants droit, notaires'), data: t('État civil, liens de parenté, adresses, courriers, contrats de révélation'), recipients: t('Notaire chargé de la succession ; héritiers pour ce qui les concerne'),
            transfer: t('Aucun'), keep: keepYears ? t('{n} ans après la clôture du dossier', {n: keepYears}) : t('À préciser'), security: t('Données sur l’ordinateur, sauvegardes chiffrées, mot de passe, écran partagé')},
        {name: t('Facturation'), purpose: t('Établir et conserver les factures'), basis: 'legal', people: t('Clients (héritiers, notaires)'), data: t('Nom, adresse, montants'), recipients: t('Comptable'), transfer: t('Aucun'), keep: t('10 ans (pièces comptables)'), security: t('Accès réservé')}];
    }
    const csvCell = v => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? `"'${s.replace(/"/g, '""')}"` : /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    function rgpdCsv(rows, {t = T0} = {}) {
        const B = Object.fromEntries(RGPD_BASES);
        return '﻿' + [RGPD_FIELDS.map(f => csvCell(t(f[1]))).join(';'), ...(rows || []).map(r => RGPD_FIELDS.map(([k]) => csvCell(k === 'basis' ? t(B[r[k]] || r[k] || '') : r[k])).join(';'))].join('\r\n') + '\r\n';
    }
    function rgpdHtml(rows, {t = T0, title = ''} = {}) {
        const B = Object.fromEntries(RGPD_BASES);
        return `<section data-k-page style="font:10pt/1.4 Georgia,serif"><h1 style="font-size:15pt">${esc(title || t('Registre des activités de traitement'))}</h1>${(rows || []).map((r, i) => `<h2 style="font-size:12pt;margin-top:14px">${i + 1}. ${esc(r.name || '')}</h2><table style="width:100%;border-collapse:collapse" border="1" cellpadding="5">${RGPD_FIELDS.slice(1).map(([k, l]) => `<tr><th style="text-align:left;width:32%">${esc(t(l))}</th><td>${esc(k === 'basis' ? t(B[r[k]] || r[k] || '') : r[k] || '')}</td></tr>`).join('')}</table>`).join('')}
            <p style="font-size:9pt">${esc(t('Article 30 du RGPD : le registre est tenu par le responsable du traitement. Modèle à adapter.'))}</p></section>`;
    }

    return {TOOLS, LINKS, LF, SPF, chainTo, branchOf, pathSvg, whyText, ROLE_L, HEIR_KINDS, relancesDue, RELANCE_HEIR, RELANCE_ACTE, relanceLetter, recNumbers, recPretty, icsEvents,
        monthReport, ID_KINDS, ID_WARN, idState, idWarnDate, ALSACE_DEPTS, alsaceOf, ALSACE_CHECK, special, mairieLetters, EURO_RATE, francs, BUNDLE_KIND, bundleOf, mergePlan,
        CLOSE_MANUAL, closeList, RGPD_FIELDS, RGPD_BASES, rgpdDefault, rgpdCsv, rgpdHtml, addDays, okDate, csvCell, esc};
});
