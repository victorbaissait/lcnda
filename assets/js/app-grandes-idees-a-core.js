/* LCNDA — 💡 Grandes idées 1 à 7 : les calculs sans écran (window.LCNDA_GIA_CORE ; aussi require() dans Node).
 * Écrans : heritage-grandes-idees-a.js ; serveur : lib/grandes_idees_a.php ; essai : tests/test-grandes-idees-a.js.
 *  🗝️ jamais un mot de passe (secretLike, le même test que gia_secret côté serveur) · 🗂️ l'état d'un papier (expiré, bientôt, bon :
 *  la règle des pièces d'identité de la succession, LCNDA_SUCC_P7.idState, quand elle est chargée) · 💾 le plan 3-2-1 lu dans ce que
 *  l'app sait + ce qu'on coche · 💍 l'estimation à refaire · 🛡️ les signes d'un courrier suspect · les feuilles à imprimer
 *  (titre + parties : la même matière pour le papier et l'atelier de mise en page). Rien ne part sur Internet.
 */
(function (root, factory) {
    const m = factory(root && root.LCNDA_SUCC_P7 ? root.LCNDA_SUCC_P7 : null);
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_GIA_CORE = m;
})(typeof window !== 'undefined' ? window : null, P7 => {
    'use strict';
    const T0 = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════ 🔒 jamais un mot de passe ═════ */
    const KEYWORD = /(mot\s*de\s*passe|password|passwort|contrase(?:ñ|n)a|\bmdp\b|\bpwd\b|passwd|code\s*(?:secret|pin|confidentiel)|\bpin\b)\s*[:=]\s*\S{3,}/iu;
    /** « mot de passe : … », ou un mot de 8 signes qui mêle minuscules, majuscules et chiffres, ou lettres, chiffres et symboles */
    function secretLike(s) {
        const t = String(s ?? ''); if (KEYWORD.test(t)) return true;
        return t.split(/\s+/u).some(w0 => {
            const w = w0.replace(/^[.,;:!?()[\]«»"']+|[.,;:!?()[\]«»"']+$/g, '');
            if ([...w].length < 8 || /^(https?:\/\/|www\.)|@/i.test(w)) return false;
            const lo = /\p{Ll}/u.test(w), up = /\p{Lu}/u.test(w), dg = /\d/.test(w), sy = /[^\p{L}\p{N}\-’'/.]/u.test(w);
            return (lo && up && dg) || ((lo || up) && dg && sy);
        });
    }

    /* ═════ les choix (textes en français : l'écran les traduit) ═════ */
    const ACCOUNT_CATS = [['mail', '✉️', 'Messagerie'], ['photos', '📷', 'Photos et vidéos'], ['social', '💬', 'Réseau social'], ['bank', '🏦', 'Banque en ligne'], ['shop', '🛒', 'Achats et abonnements'],
        ['admin', '🏛', 'Démarches (impôts, santé, retraite)'], ['cloud', '☁️', 'Stockage en ligne'], ['other', '🔹', 'Autre']];
    const WISHES = [['close', 'Fermer le compte', 'plus rien ne reste en ligne', 'ce qui y est rangé disparaît'],
        ['memorial', 'Le garder en mémoire', 'les proches peuvent encore venir y lire', 'quelqu’un doit en faire la demande au service'],
        ['transmit', 'Transmettre ce qu’il contient à quelqu’un', 'photos et messages ne sont pas perdus', 'il faut dire à qui, et le prévenir'],
        ['keep', 'Le laisser tel quel', 'rien à faire', 'il peut rester ouvert des années']];
    const PAPER_TYPES = [['cni', '🪪', 'Carte d’identité'], ['passeport', '🛂', 'Passeport'], ['permis', '🚗', 'Permis de conduire'], ['sejour', '📄', 'Titre de séjour'], ['carte_grise', '🚙', 'Carte grise'],
        ['vitale', '💳', 'Carte Vitale'], ['assurance', '🛡', 'Contrat d’assurance'], ['contrat', '📑', 'Contrat (bail, abonnement…)'], ['garantie', '🧾', 'Garantie, facture'], ['propriete', '🏠', 'Titre de propriété'],
        ['livret', '📕', 'Livret de famille'], ['autre', '🔹', 'Autre papier']];
    const FUNERAL_MODES = [['inhumation', 'Inhumation', 'un lieu où les proches peuvent se recueillir', 'une concession à prévoir et à entretenir'],
        ['cremation', 'Crémation', 'plus de liberté pour le lieu des cendres', 'les cendres ne peuvent pas être gardées à la maison'],
        ['undecided', 'Pas encore décidé', 'rien n’est figé', 'les proches devront choisir à ta place']];
    const CEREMONIES = [['civile', 'Une cérémonie civile', 'chacun peut prendre la parole', 'les proches l’organisent'], ['religieuse', 'Une cérémonie religieuse', 'un rite connu, accompagné', 'dépend du lieu de culte'],
        ['none', 'Pas de cérémonie', 'le plus simple', 'certains proches peuvent en avoir besoin'], ['undecided', 'Pas encore décidé', 'rien n’est figé', 'les proches devront choisir']];
    const CONTRACTS = [['none', 'Pas de contrat obsèques', 'rien à retrouver', 'les frais restent aux proches'], ['yes', 'Un contrat obsèques existe', 'les frais et souvent les choix sont prévus', 'il faut dire où il est rangé'],
        ['unknown', 'Je ne sais plus', 'on le note quand même', 'à vérifier dans tes papiers']];
    const SITUATIONS = [['healthy', 'Je suis en bonne santé', 'j’écris à tête reposée', 'je relirai si ma santé change'], ['ill', 'J’ai une maladie grave', 'mes souhaits sont précis', 'à relire avec mon médecin'],
        ['unsaid', 'Je préfère ne pas le dire', 'rien n’est écrit sur ma santé', 'mes souhaits restent généraux']];
    const label = (list, k) => (list.find(x => x[0] === k) || list[list.length - 1]);

    /* ═════ 🗂️ l'état d'un papier : {state: 'ok'|'soon'|'expired'|'none', days} ═════ */
    const ID_WARN = P7?.ID_WARN || 60;
    const dayN = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : null; };
    function paperState(expiry, today, warn = ID_WARN) {
        if (P7?.idState) return P7.idState(expiry, today, warn);
        const e = dayN(expiry), t = dayN(today); if (e == null || t == null) return {state: 'none', days: null};
        const days = e - t; return {state: days < 0 ? 'expired' : days <= warn ? 'soon' : 'ok', days};
    }
    const ORDER = {expired: 0, soon: 1, ok: 2, none: 3};
    /** les papiers rangés : expirés d'abord, puis les plus proches */
    const sortPapers = (items, today, warn) => items.map(it => ({...it, st: paperState(it.data?.expiry, today, warn)}))
        .sort((a, b) => ORDER[a.st.state] - ORDER[b.st.state] || (a.st.days ?? 1e9) - (b.st.days ?? 1e9) || String(a.data?.holder || '').localeCompare(String(b.data?.holder || '')));

    /* ═════ 💍 l'estimation à refaire au bout de N ans ═════ */
    const addYears = (iso, n) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); if (!m) return ''; const d = new Date(Date.UTC(+m[1] + n, +m[2] - 1, +m[3])); return d.toISOString().slice(0, 10); };
    function valueDue(v, today, years = 5) { if (!v || !v.date) return {due: '', late: false}; const due = addYears(v.date, Number(v.years) || years); return {due, late: due !== '' && due <= today}; }
    const total = values => Object.values(values || {}).reduce((s, v) => s + (Number(v?.value) || 0), 0);
    const euro = (n, lang = 'fr-FR') => `${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(lang, {minimumFractionDigits: 0, maximumFractionDigits: 2})} €`;

    /* ═════ 💾 le plan 3-2-1 : 3 copies, sur 2 supports, dont 1 hors de la maison ═════
     * info = {auto: autobackup_status, offsite: offsite_status, vault: vault_status, ticks: {usb, disk, cloud, family, offsite}} */
    function plan321(info = {}) {
        const copies = [{what: 'base', support: 'computer', away: false, how: 'app'}], au = info.auto || {}, off = info.offsite || {}, va = info.vault || {}, tk = info.ticks || {};
        if (au.last_ok_time) copies.push({what: 'auto', support: au.cloud ? 'cloud' : au.custom && !au.same_disk ? 'disk' : 'computer', away: !!au.cloud, how: 'app'});
        (off.dirs || []).filter(d => d.reachable && d.last_file).forEach(d => copies.push({what: 'offsite', support: d.cloud ? 'cloud' : d.same_disk ? 'computer' : 'disk', away: !!d.cloud, how: 'app'}));
        if (off.remote) copies.push({what: 'remote', support: 'cloud', away: true, how: 'app'});
        if (va.last_sent_days != null) copies.push({what: 'vault', support: 'family', away: true, how: 'app'});
        [['usb', 'usb', false], ['disk', 'disk', false], ['cloud', 'cloud', true], ['family', 'family', true], ['offsite', 'offsite', true]].forEach(([k, sup, away]) => { if (tk[k]) copies.push({what: k, support: sup, away, how: 'tick'}); });
        const supports = new Set(copies.map(c => c.support)), away = copies.filter(c => c.away).length;
        const r = {copies: copies.length, supports: supports.size, away, list: copies};
        r.ok = {copies: r.copies >= 3, supports: r.supports >= 2, away: r.away >= 1};
        r.all = r.ok.copies && r.ok.supports && r.ok.away;
        return r;
    }

    /* ═════ 🛡️ les signes d'un courrier suspect ═════ */
    const SIGNS = [['unknown', 'On t’annonce un héritage d’un parent dont tu n’as jamais entendu parler.'], ['fees', 'On te demande de payer d’avance : frais de dossier, d’enregistrement, de déblocage ou d’avocat.'],
        ['urgent', 'Il faut répondre vite, et en garder le secret.'], ['abroad', 'L’argent est à l’étranger, ou il faut virer de l’argent à l’étranger.'],
        ['bank', 'On te demande tes coordonnées bancaires, une copie de ta carte d’identité ou un code.'], ['nonotary', 'Aucun notaire n’est nommé, ou on refuse que tu l’appelles toi-même.'],
        ['contact', 'L’adresse de courriel est gratuite et générale, le téléphone est à l’étranger.'], ['archives', 'Un site d’archives te demande de payer pour voir des actes d’état civil anciens.'],
        ['pressure', 'On insiste, on menace de perdre l’héritage si tu ne paies pas.']];
    function scamLevel(checked) { const n = (checked || []).filter(k => SIGNS.some(s => s[0] === k)).length; return {n, level: n === 0 ? 'none' : n === 1 ? 'doubt' : 'scam', fees: (checked || []).includes('fees')}; }

    /* ═════ les feuilles à imprimer : {title, parts: [{h, lines: []}]} ═════ */
    const v = (x, empty = '……………………………………………………') => (String(x ?? '').trim() || empty);
    function accountsSheet(items, t = T0) {
        const parts = (items || []).filter(i => i.data).map(i => { const d = i.data, w = label(WISHES, d.wish), c = label(ACCOUNT_CATS, d.category);
            return {h: `${c[1]} ${d.service}`, lines: [`${t('Ce que je souhaite')} : ${t(w[1])}${d.wish === 'transmit' && d.to ? ` — ${t('à {who}', {who: d.to})}` : ''}`,
                d.access ? `${t('Où trouver l’accès')} : ${d.access}` : '', d.notify ? `${t('Qui prévenir')} : ${d.notify}` : '', d.note || ''].filter(Boolean)}; });
        return {title: t('Mon héritage numérique'), intro: t('Mes comptes en ligne et ce que je souhaite pour chacun. Aucun mot de passe n’est écrit sur cette feuille.'), parts};
    }
    function funeralSheet(d = {}, t = T0) {
        const m = label(FUNERAL_MODES, d.mode), c = label(CEREMONIES, d.ceremony), k = label(CONTRACTS, d.contract);
        const parts = [{h: t('Inhumation ou crémation'), lines: [t(m[1]), d.place ? `${t('Lieu')} : ${d.place}` : '', d.mode === 'cremation' && d.ashes ? `${t('Les cendres')} : ${d.ashes}` : ''].filter(Boolean)},
            {h: t('La cérémonie'), lines: [t(c[1])]}, {h: t('La musique'), lines: [v(d.music)]}, {h: t('Un texte à lire'), lines: [v(d.text)]}, {h: t('Qui prévenir'), lines: [v(d.notify)]},
            {h: t('Contrat obsèques'), lines: [t(k[1]), d.contract === 'yes' && d.contract_who ? `${t('Organisme')} : ${d.contract_who}` : '', d.contract === 'yes' && d.contract_where ? `${t('Où est le contrat')} : ${d.contract_where}` : ''].filter(Boolean)}];
        if (d.note) parts.push({h: t('Un mot de plus'), lines: [d.note]});
        return {title: t('Mes volontés funéraires'), intro: t('Ce que je souhaite pour mes obsèques. Une feuille à remettre à un proche.'), parts, sign: true};
    }
    function directivesSheet(d = {}, t = T0) {
        const s = label(SITUATIONS, d.situation);
        const parts = [{h: t('Mon identité (à écrire à la main)'), lines: [t('Nom et prénoms : ……………………………………………'), t('Né(e) le ……………… à ……………………………………'), t('Adresse : ……………………………………………………')]},
            {h: t('Ma situation'), lines: [t(s[1])]},
            {h: t('Si je ne peux plus m’exprimer : les traitements qui me maintiendraient en vie'), lines: [v(d.wishes_life)]},
            {h: t('La douleur, le confort, l’apaisement'), lines: [v(d.wishes_pain)]},
            {h: t('Mes autres souhaits'), lines: [v(d.wishes_other), d.place ? `${t('Où je souhaiterais être')} : ${d.place}` : ''].filter(Boolean)},
            {h: t('Ma personne de confiance'), lines: [`${t('Nom')} : ${v(d.trusted_name, '……………………………………')}`, `${t('Son lien avec moi')} : ${v(d.trusted_link, '……………………')}`, `${t('Comment la joindre')} : ${v(d.trusted_contact, '……………………………………')}`,
                t('Je désigne cette personne comme personne de confiance. Signature de la personne de confiance, qui accepte : ……………………')]},
            {h: t('Où est rangé ce document'), lines: [v(d.kept_where)]}];
        return {title: t('Mes directives anticipées'), intro: t('Document à écrire, dater et signer. Je peux le modifier ou l’annuler à tout moment.'), parts, sign: true};
    }
    function papersSheet(items, today, warn, t = T0) {
        const parts = sortPapers(items || [], today, warn).filter(i => i.data).map(i => { const d = i.data, ty = label(PAPER_TYPES, d.type);
            return {h: `${ty[1]} ${t(ty[2])}${d.label ? ` — ${d.label}` : ''}`, lines: [d.holder ? `${t('À qui')} : ${d.holder}` : '', d.where ? `${t('Où il est rangé')} : ${d.where}` : '', d.expiry ? `${t('Expire le')} : ${d.expiry.split('-').reverse().join('/')}` : ''].filter(Boolean)}; });
        return {title: t('Le coffre des papiers importants'), intro: t('Où sont rangés les papiers de la famille, et quand ils expirent. Aucun numéro de pièce n’est noté.'), parts};
    }
    function valuablesSheet(objects, values, t = T0, lang = 'fr-FR') {
        const parts = (objects || []).filter(o => values?.[o.id] && Number(values[o.id].value) > 0).map(o => { const x = values[o.id];
            return {h: o.title, img: o.img || '', detail: o.detail || '', lines: [o.description || '', `${t('Valeur estimée')} : ${euro(x.value, lang)}`, x.date ? `${t('Estimée le {d}', {d: x.date.split('-').reverse().join('/')})}${x.by ? ` ${t('par {who}', {who: x.by})}` : ''}` : '',
                x.ref ? `${t('Facture ou certificat')} : ${x.ref}` : '', o.where ? `${t('Où il est')} : ${o.where}` : ''].filter(Boolean)}; });
        return {title: t('Objets de valeur — fiche pour l’assureur'), intro: t('Total estimé : {sum}', {sum: euro((objects || []).reduce((s, o) => s + (Number(values?.[o.id]?.value) || 0), 0), lang)}), parts, sign: true};
    }
    function scamSheet(t = T0) {
        return {title: t('Arnaques à l’héritage : les bons réflexes'), intro: t('Un vrai héritage ne demande jamais d’argent d’avance.'), parts: [
            {h: t('Les signes d’un courrier suspect'), lines: SIGNS.map(s => `☐ ${t(s[1])}`)},
            {h: t('Ce que fait un vrai généalogiste successoral'), lines: GENUINE.map(g => `• ${t(g)}`)},
            {h: t('Que faire ?'), lines: RECOURSE.map(g => `• ${t(g)}`)}]};
    }
    const GENUINE = ['Il est mandaté par un notaire, qui l’a chargé de retrouver les héritiers.', 'Il te propose un contrat de révélation : sa rémunération est un pourcentage de ce que tu recevras, payé sur l’héritage.',
        'Il ne demande jamais d’argent d’avance, ni de virement, ni de code.', 'Il te laisse le temps de réfléchir et de vérifier auprès du notaire.'];
    const RECOURSE = ['Ne paie rien, ne donne ni coordonnées bancaires ni copie de pièce d’identité.', 'Appelle toi-même le notaire, avec un numéro trouvé ailleurs que dans le courrier.',
        'Garde le courrier et les enveloppes : ils serviront si tu portes plainte.', 'En cas de doute, demande conseil sur cybermalveillance.gouv.fr ; pour porter plainte, va au commissariat ou à la gendarmerie.',
        'Les actes d’état civil anciens se consultent gratuitement sur les sites des archives départementales.'];
    /** la feuille en HTML (papier) : un document complet pour UI.printDocument */
    function sheetHtml(sh, t = T0, o = {}) {
        const css = '@page{size:A4;margin:16mm}body{font:11.5pt/1.45 Georgia,serif;color:#111}h1{font-size:19pt;margin:0 0 4mm}h2{font-size:12.5pt;margin:6mm 0 1.5mm;border-bottom:1.5px solid #111}p{margin:0 0 1.5mm}.intro{font-style:italic}.imgs img{max-width:42mm;max-height:42mm;margin:0 3mm 2mm 0;border:1px solid #111}.sig{margin-top:12mm;display:grid;grid-template-columns:1fr 1fr;gap:8mm}.foot{margin-top:8mm;font-size:9pt;color:#444}';
        return `<!doctype html><html lang="${esc(o.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(sh.title)}</title><style>${css}</style></head><body><h1>${esc(sh.title)}</h1>${sh.intro ? `<p class="intro">${esc(sh.intro)}</p>` : ''}
            ${(sh.parts || []).map(p => `<h2>${esc(p.h)}</h2>${p.img || p.detail ? `<div class="imgs">${p.img ? `<img src="${esc(p.img)}" alt="">` : ''}${p.detail ? `<img src="${esc(p.detail)}" alt="">` : ''}</div>` : ''}${(p.lines || []).map(l => `<p>${esc(l)}</p>`).join('')}`).join('')}
            ${sh.sign ? `<div class="sig"><p>${esc(t('Fait à ……………………… le ……/……/…………'))}</p><p>${esc(t('Signature :'))}</p></div>` : ''}${o.foot ? `<p class="foot">${esc(o.foot)}</p>` : ''}</body></html>`;
    }
    /** les paragraphes pour l'atelier de mise en page */
    const sheetParas = sh => [sh.intro, ...(sh.parts || []).flatMap(p => [`▸ ${p.h}`, ...(p.lines || [])])].filter(Boolean);

    return {secretLike, ACCOUNT_CATS, WISHES, PAPER_TYPES, FUNERAL_MODES, CEREMONIES, CONTRACTS, SITUATIONS, label, ID_WARN, paperState, sortPapers, addYears, valueDue, total, euro,
        plan321, SIGNS, GENUINE, RECOURSE, scamLevel, accountsSheet, funeralSheet, directivesSheet, papersSheet, valuablesSheet, scamSheet, sheetHtml, sheetParas, esc};
});
