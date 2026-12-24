/* LCNDA — 🧩 Des trouvailles : le moteur, sans écran (aussi dans Node : tests/test-trouvailles.js → require()).
 * Maquette validée : docs/design/ranger-ce-que-l-ia-a-trouve.html#trouvailles. Écran : heritage-trouvailles.js ; serveur : lib/trouvailles.php.
 *
 * window.LCNDA_TROUVAILLES
 *   .parse(texte)            lit ce qu'on a collé : la réponse à la consigne (JSON, même abîmé ou coupé), un tableau, une liste, ou un texte
 *                            libre (la conversation, le message d'un cousin). Rien n'est perdu en silence : .left dit ce qui n'a pas été retenu.
 *   .consigne(réglages, …)   la consigne à donner à l'IA (.resume(fiche) : « ce que l'app sait déjà », et ce qui manque)
 *   .compare(ligne, fiche)   déjà sur la fiche / pas pareil / plus précis / nouveau ; .doubts(ligne, fiche) : ce qui cloche (la phrase
 *                            recopiée ne contient pas la date, date après le décès…)
 *   .state(ligne) .kindOf .hasSource .checked .destOf   l'état, la case cochée au départ, l'endroit où ira la ligne
 *   .matchImages(noms, lignes)   chaque image avec son fait (par le nom, ou le numéro de page de la source)
 *   .cross(A, B)             ⚖️ comparer deux réponses : dit par les deux / par une seule / se contredisent
 * L'app n'invente rien : une phrase libre donne une PROPOSITION, à relire, avec la phrase d'origine toujours gardée. */
(function (root, make) {
    const X = make(root);
    if (typeof module !== 'undefined' && module.exports) module.exports = X;
    if (typeof window !== 'undefined') window.LCNDA_TROUVAILLES = X;
})(typeof window !== 'undefined' ? window : globalThis, root => {
    'use strict';
    const T = (s, v) => { const L = root.LCNDA_I18N; return L ? L.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); };
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    /** même longueur que le texte (accents en moins) : les positions trouvées ici valent dans l'original */
    const fold = s => String(s ?? '').normalize('NFC').replace(/[À-ɏ]/g, c => { const d = c.normalize('NFD')[0]; return d.length === 1 ? d : c; }).toLowerCase().replace(/[’‘`´]/g, "'");
    const flat = s => fold(s).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
    const str = (v, n = 400) => (typeof v === 'string' || typeof v === 'number' ? String(v).normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, n) : '');
    const long = (v, n = 20000) => (typeof v === 'string' || typeof v === 'number' ? String(v).normalize('NFC').replace(/\r\n?/g, '\n').trim().slice(0, n) : '');
    const MAX = {text: 3000000, rows: 600};

    /* ═════ Ce que peut être une ligne ═════ */
    const TYPES = {naissance: ['👶', 'Naissance'], bapteme: ['💧', 'Baptême'], mariage: ['💍', 'Mariage'], deces: ['🕯', 'Décès'], sepulture: ['⚰️', 'Sépulture'], metier: ['🛠', 'Métier'], residence: ['🏠', 'Adresse'],
        militaire: ['🎖', 'Armée'], blessure: ['🩹', 'Blessure'], decoration: ['🏅', 'Décoration'], signalement: ['📏', 'Signalement'], personne: ['👤', 'Personne'], lieu: ['📍', 'Lieu'],
        transcription: ['📜', 'Transcription'], note: ['📝', 'Note'], image: ['🖼', 'Image'], autre: ['•', 'Autre fait']};
    const VU = {image: ['👁', 'lu sur ton image'], site: ['🌐', 'lu sur un site'], livre: ['📕', 'lu dans un livre'], deduit: ['💭', 'déduit, sans preuve'], '': ['❔', 'origine pas dite']};
    /** « Qui l'a trouvé ? » */
    const WHO = {ia: ['🤖', 'Une IA'], proche: ['👤', 'Un cousin, un proche'], asso: ['🏛', 'Une association, un service d’archives'], forum: ['💬', 'Un forum, un site'], moi: ['✍️', 'Moi']};
    const KINDS = [['faits', 'Faits et dates'], ['gens', 'Personnes de la famille'], ['image', 'Images'], ['rien', 'Recherches sans résultat'], ['piste', 'Pistes à suivre'], ['doute', 'Lignes sans preuve']];
    /** les types d'événement de l'app qui disent la même chose (étiquette GEDCOM, ou son nom court dans event_types) */
    const TAGS = {naissance: ['BIRT'], bapteme: ['CHR', 'BAPM'], mariage: ['MARR', 'MRCI', 'MRRE', 'MARB'], deces: ['DEAT'], sepulture: ['BURI', 'FUNE', 'CREM'], metier: ['OCCU'], residence: ['RESI', 'domicile', 'CENS'],
        militaire: ['MISE', 'MIIN', 'MIDE', 'prisonnier-de-guerre'], blessure: ['ILL', 'MISE'], decoration: ['decoration', 'MIAW'], autre: []};
    const ONCE = ['naissance', 'bapteme', 'deces', 'sepulture']; // une seule fois dans une vie
    /** un « autre fait » reconnu à ses mots : le bon type d'événement plutôt que « Autre » */
    const MORE = [['DIV', 'Divorce', /\bdivorc/], ['CENS', 'Recensement', /\brecensement|\bcensus\b|\bdenombrement|\bcenso\b|volkszahlung|censimento/], ['WILL', 'Testament', /\btestament|\btestatore|\bwill\b/], ['NATU', 'Naturalisation', /\bnaturalis/],
        ['EMIG', 'Émigration', /\bemigr/], ['IMMI', 'Immigration', /\bimmigr/], ['MARC', 'Contrat de mariage', /contrat de mariage/], ['GRAD', 'Diplôme', /\bdiplom|\bcertificat d'etudes|\bbrevet\b/], ['EDUC', 'Formation', /\betudes\b|\becole\b|\beleve\b/],
        ['RETI', 'Retraite', /\bretraite\b/], ['ADOP', 'Adoption', /\badopt/], ['condamnation', 'Condamnation', /\bcondamn/], ['deportation', 'Déportation', /\bdeport/], ['reconnaissance', 'Reconnaissance', /\breconnu(?:e)? (?:par|le)|\breconnaissance d/],
        ['prisonnier-de-guerre', 'Prisonnier de guerre', /\bprisonnier/], ['FCOM', 'Première communion', /\bcommunion/], ['CONF', 'Confirmation', /\bconfirmation\b/], ['ORDN', 'Ordination', /\bordination|\bordonne (?:pretre|diacre)/], ['LATR', 'Transaction foncière', /\bvente\b|\bachat\b|\bachete|\bvendu/]];

    /* ═════ Les réglages ═════ */
    const DEF = Object.freeze({ou: 'fiche', co: 'src', cv: 'ext', mk: '🤖 à vérifier', mkc: '#ffe08a', mkv: true, mkw: true, df: 'ask', lg: 'français', pl: '',
        ty: Object.freeze({faits: 1, gens: 1, image: 1, rien: 1, piste: 1, doute: 1}), id: Object.freeze({sait: 1, deux: 1, liens: 1, journal: 1, apporte: 1})});
    const LANGS = ['français', 'anglais', 'espagnol', 'allemand', 'italien'];
    function cleanSettings(o) {
        const S = JSON.parse(JSON.stringify(DEF)); if (!isObj(o)) return S;
        const one = (k, list) => { if (list.includes(o[k])) S[k] = o[k]; };
        one('ou', ['fiche', 'enq', 'deux']); one('co', ['src', 'rien', 'tout']); one('cv', ['ext', 'tout', 'non']); one('df', ['ask', 'mine', 'both']); one('lg', LANGS);
        if (typeof o.mk === 'string') S.mk = o.mk.replace(/\s+/g, ' ').slice(0, 40); if (typeof o.mkc === 'string' && /^#[0-9a-f]{6}$/i.test(o.mkc)) S.mkc = o.mkc.toLowerCase();
        ['mkv', 'mkw'].forEach(k => { if (typeof o[k] === 'boolean') S[k] = o[k]; }); if (typeof o.pl === 'string') S.pl = o.pl.replace(/\s+/g, ' ').slice(0, 300);
        ['ty', 'id'].forEach(g => { if (isObj(o[g])) Object.keys(S[g]).forEach(k => { if (k in o[g]) S[g][k] = o[g][k] ? 1 : 0; }); });
        return S;
    }

    /* ═════ La consigne ═════ */
    const LG = {'français': 'français', anglais: 'anglais', espagnol: 'espagnol', allemand: 'allemand', italien: 'italien'};
    /** le texte exact de la maquette ; d.debut : ce que l'app sait déjà (déjà relu à l'écran), mis au-dessus */
    function consigne(S = DEF, d = {}) {
        const plus = str(S.pl, 300).replace(/\s*[.;]?\s*$/, '');
        const txt = `Fais la liste de tout ce que nous avons trouvé dans cette conversation, pour que je la range dans mon logiciel de généalogie. Écris les textes en ${LG[S.lg] || 'français'}.

Réponds par un seul bloc de code JSON, sans rien autour, dans cette forme :
{
 "format": "lcnda-trouvailles", "version": 1,
 "ia": "ton nom", "date": "AAAA-MM-JJ",
 "personne": {"nom": "", "prenom": "", "naissance": "", "deces": ""},
 "trouvailles": [{
   "type": "naissance | bapteme | mariage | deces | sepulture | metier | residence | militaire | blessure | decoration | signalement | personne | lieu | transcription | note | image | autre",
   "qui": "", "lien": "frère, mère, témoin…", "date": "", "lieu": "", "texte": "",
   "vu": "image | site | livre | deduit",
   "citation": "la phrase exacte que tu as lue",
   "source": {"titre": "", "depot": "", "cote": "", "page": "", "adresse": ""},
   "image": "nom du fichier, si je t’ai donné l’image",
   "vivant": false
 }],
 "sans_resultat": [{"ou": "", "cherche": "", "periode": ""}],
 "pistes": [{"texte": "", "ou": ""}]
}

Règles :
- un fait par ligne, dans l’ordre où nous les avons trouvés ; n’en oublie aucun ;
- n’invente rien : ce que tu ne sais pas reste vide ;
- « vu » dit d’où vient le fait : « image » si tu l’as lu sur une image que je t’ai donnée, « site » si tu l’as lu sur une page (mets son adresse), « livre », ou « deduit » si c’est ta déduction ;
- mets « vivant » à true si la personne est peut-être encore en vie ;
- ajoute ce que nous avons cherché sans rien trouver, et les pistes qui restent.${plus ? `\n- ${plus}.` : ''}
Si tu peux créer un fichier, donne aussi ce bloc sous le nom trouvailles-lcnda.json.`;
        return d.debut ? `${String(d.debut).trim()}\n\n${txt}` : txt;
    }
    /** 🔁 « Ce que l'app sait déjà » de la personne choisie (le serveur a déjà retiré les vivants et le confidentiel) */
    function resume(k) {
        if (!k || !k.name) return '';
        const L = [`Voici ce que je sais déjà de ${k.name}${k.years ? ` (${k.years})` : ''}. Ne le recherche pas de nouveau.`];
        const ev = (k.events || []).filter(e => e.date || e.place || e.text).slice(0, 60).map(e => `- ${[e.label, [e.date, e.place].filter(Boolean).join(', '), e.with ? `avec ${e.with}` : '', e.text].filter(Boolean).join(' : ').replace(/ : avec /, ', avec ')}`);
        if (ev.length) L.push('Ses faits :', ...ev);
        const li = (k.links || []).slice(0, 40).map(x => `- ${x.rel} : ${x.name}${x.years ? ` (${x.years})` : ''}`); if (li.length) L.push('Sa famille :', ...li);
        const ne = (k.negatives || []).slice(0, 30).map(x => `- ${[x.where, x.what, x.period].filter(Boolean).join(', ')}`); if (ne.length) L.push('Déjà cherché, sans rien trouver :', ...ne);
        const pi = (k.leads || []).slice(0, 20).map(x => `- ${x}`); if (pi.length) L.push('Mes pistes en cours :', ...pi);
        const ga = (k.gaps || []).slice(0, 20).map(x => `- ${x}`); if (ga.length) L.push('Ce qui me manque :', ...ga);
        return L.join('\n');
    }

    /* ═════ Les dates ═════ */
    const FR = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const MONTH = Object.create(null);
    [['janvier janv jan january enero ene januar janner gennaio gen'], ['fevrier fevr fev february feb febrero februar febbraio'], ['mars march mar marzo marz maerz'], ['avril avr april apr abril abr aprile'], ['mai may mayo maggio mag'], ['juin june jun junio juni giugno giu'],
        ['juillet juil july jul julio juli luglio lug'], ['aout august aug agosto ago'], ['septembre sept september sep septiembre settembre set 7bre'], ['octobre oct october octubre oktober okt ottobre ott 8bre'], ['novembre nov november noviembre 9bre'], ['decembre dec december diciembre dic dezember dez dicembre xbre 10bre']]
        .forEach(([w], i) => w.split(' ').forEach(x => { MONTH[x] = i + 1; }));
    const MW = Object.keys(MONTH).sort((a, b) => b.length - a.length).join('|');
    const REPUB = ['vendemiaire', 'brumaire', 'frimaire', 'nivose', 'pluviose', 'ventose', 'germinal', 'floreal', 'prairial', 'messidor', 'thermidor', 'fructidor', 'complementaire'];
    const roman = s => { const V = {i: 1, v: 5, x: 10}; let n = 0, p = 0; for (const c of [...s].reverse()) { const v = V[c] || 0; n += v < p ? -v : v; p = Math.max(p, v); } return n; };
    const Y = '(1[0-9]\\d\\d|20\\d\\d)';
    const PRE = "(?:(vers|environ|env\\.?|autour de|circa|ca\\.?|about|around|abt|um|hacia|verso|avant|before|bef|antes de|vor|prima del?|apres|after|aft|despues de|nach|dopo(?: il)?|a partir d[eu]|depuis|des|since|jusqu'(?:en|au|a))\\s+(?:le\\s+|l'annee\\s+)?)?";
    const RX = [
        [new RegExp(`(?:\\b(?:entre|between|zwischen|tra|fra)\\s+(?:le\\s+)?)${Y}\\s+(?:et|and|y|und|e)\\s+(?:le\\s+)?${Y}\\b`, 'g'), m => ({mod: 'entre', y: +m[1], y2: +m[2]})],
        [new RegExp(`\\b(?:de|from|von|da)\\s+${Y}\\s+(?:a|to|bis|al?)\\s+${Y}\\b`, 'g'), m => ({mod: 'de', y: +m[1], y2: +m[2]})],
        [new RegExp(`${PRE}\\b(\\d{1,2})(?:er|e)?\\s+(?:jour\\s+)?(${REPUB.join('|')})s?\\s+(?:de\\s+l')?an\\s+([ivx]+|\\d{1,2})\\b`, 'g'), m => { const n = /^\d+$/.test(m[4]) ? +m[4] : roman(m[4]), mo = REPUB.indexOf(m[3]) + 1; return n > 0 && n < 15 ? {mod: modOf(m[1]), y: 1791 + n + (mo > 4 || (mo === 4 && +m[2] > 10) ? 1 : 0), cal: 'republican'} : null; }],
        [new RegExp(`${PRE}\\b(1\\d{3}|20\\d\\d)-(\\d{2})-(\\d{2})\\b`, 'g'), m => ymd(m[1], +m[2], +m[3], +m[4])],
        [new RegExp(`${PRE}\\b(\\d{1,2})(?:er|st|nd|rd|th|º|°|\\.)?\\s+(?:de\\s+|d')?(${MW})\\.?,?\\s+(?:de\\s+|del\\s+)?${Y}\\b`, 'g'), m => ymd(m[1], +m[4], MONTH[m[3]], +m[2])],
        [new RegExp(`${PRE}\\b(${MW})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+${Y}\\b`, 'g'), m => ymd(m[1], +m[4], MONTH[m[2]], +m[3])],
        [new RegExp(`${PRE}\\b(\\d{1,2})[/.-](\\d{1,2})[/.-]${Y}\\b`, 'g'), m => ymd(m[1], +m[4], +m[3], +m[2])],
        [new RegExp(`${PRE}\\b(${MW})\\.?\\s+(?:de\\s+|del\\s+)?${Y}\\b`, 'g'), m => ymd(m[1], +m[3], MONTH[m[2]], 0)],
        [new RegExp(`${PRE}\\b(\\d{1,2})/${Y}\\b`, 'g'), m => (+m[2] >= 1 && +m[2] <= 12 ? ymd(m[1], +m[3], +m[2], 0) : null)],
        [new RegExp(`(?<![\\d/.-])${Y}\\s?[-–]\\s?${Y}(?![\\d/-])`, 'g'), m => (+m[2] > +m[1] && +m[2] - +m[1] <= 40 ? {mod: 'de', y: +m[1], y2: +m[2]} : null)],
        [new RegExp(`${PRE}(?<![\\d/.\\-])\\b${Y}\\b(?![/\\d]|-\\d)`, 'g'), m => ({mod: modOf(m[1]), y: +m[2], m: 0, d: 0})]];
    const modOf = w => { w = String(w || '').trim(); return !w ? '' : /^(avant|before|bef|antes|vor|prima|jusqu)/.test(w) ? 'avant' : /^(apres|after|aft|despues|nach|dopo|a partir|depuis|des$|since)/.test(w) ? 'apres' : 'vers'; };
    const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
    const ymd = (mod, y, m, d) => (m < 1 || m > 12 ? null : {mod: modOf(mod), y, m, d, bad: d > dim(y, m) || (d < 1 && d !== 0)});
    /** toutes les dates d'un texte, dans l'ordre : [{i, end, raw, y, m, d, mod, y2, cal, bad}] */
    function findDates(text) {
        const src = String(text ?? '').normalize('NFC'), f = fold(src), out = [];
        for (const [re, make] of RX) { re.lastIndex = 0; for (let m; (m = re.exec(f));) { if (!m[0]) { re.lastIndex++; continue; } const a = m.index, b = a + m[0].length; if (out.some(o => a < o.end && b > o.i)) continue; const d = make(m); if (d) out.push({i: a, end: b, raw: src.slice(a, b).trim(), m: 0, d: 0, mod: '', ...d}); } }
        return out.sort((x, y) => x.i - y.i);
    }
    const dateOf = t => findDates(t)[0] || null;
    /** écrite comme dans l'app : « 14 mars 1893 », « vers 1890 », « entre 1890 et 1895 » ; une date d'un autre calendrier reste comme écrite */
    function dateText(t) {
        const s = str(t, 120); if (!s) return ''; const L = findDates(s); if (L.length !== 1) return s; const d = L[0];
        if (d.cal || d.bad) return s; const rest = flat(s.slice(0, d.i) + ' ' + s.slice(d.end)); if (rest && !/^(le|en|the|on|el|am|im|il|in|l an|annee|year|anno|ano)$/.test(rest)) return s;
        const core = d.y2 ? '' : [d.d ? (d.d === 1 ? '1er' : d.d) : '', d.m ? FR[d.m] : '', d.y].filter(Boolean).join(' ');
        return d.y2 ? (d.mod === 'entre' ? `entre ${d.y} et ${d.y2}` : `de ${d.y} à ${d.y2}`) : `${{vers: 'vers ', avant: 'avant ', apres: 'après '}[d.mod] || ''}${core}`;
    }
    /** a (la trouvaille) face à b (la fiche) : 'same' · 'finer' (plus précise, sans contredire) · 'coarser' · 'apart' (pas pareil) · 'none' (une des deux manque) */
    function dateCmp(a, b) {
        const x = dateOf(a), y = dateOf(b); if (!x || !y) return 'none';
        const span = d => (d.y2 ? [d.y, d.y2] : d.mod === 'avant' ? [-9999, d.y] : d.mod === 'apres' ? [d.y, 9999] : d.mod === 'vers' ? [d.y - 3, d.y + 3] : [d.y, d.y]), wide = d => !!(d.y2 || d.mod);
        const [a1, a2] = span(x), [b1, b2] = span(y);
        if (wide(x) || wide(y)) { if (x.y === y.y && x.y2 === y.y2 && x.mod === y.mod && x.m === y.m && x.d === y.d) return 'same'; if (a2 < b1 || b2 < a1) return 'apart'; return wide(x) && !wide(y) ? 'coarser' : wide(y) && !wide(x) ? 'finer' : a2 - a1 < b2 - b1 ? 'finer' : 'coarser'; }
        if (x.y !== y.y) return x.cal || y.cal ? (Math.abs(x.y - y.y) <= 1 ? 'coarser' : 'apart') : 'apart';
        if (x.cal || y.cal) return x.cal === y.cal && flat(x.raw) === flat(y.raw) ? 'same' : 'coarser'; // deux calendriers : même année, on ne tranche pas
        if (!x.m || !y.m) return x.m ? 'finer' : y.m ? 'coarser' : 'same'; if (x.m !== y.m) return 'apart';
        if (!x.d || !y.d) return x.d ? 'finer' : y.d ? 'coarser' : 'same'; return x.d === y.d ? 'same' : 'apart';
    }
    const yearOf = t => dateOf(t)?.y || 0;

    /* ═════ Les noms, les liens de parenté ═════ */
    const PART = /^(de|du|des|d'|la|le|les|von|van|der|den|di|da|del|della|dos|y)$/i;
    const isUp = w => /\p{Lu}/u.test(w) && w === w.toLocaleUpperCase('fr') && w.replace(/[^\p{L}]/gu, '').length > 1;
    const isCap = w => /^\p{Lu}/u.test(w);
    function splitName(full) {
        let s = str(full, 200).replace(/\([^)]*\)/g, ' ').replace(/^(m\.|mr\.?|mme\.?|mlle\.?|monsieur|madame|mademoiselle|dr\.?|me|abbé|père|sieur|dame|veuve|vve)\s+/iu, '').replace(/[«»"“”]/g, '').replace(/\s+/g, ' ').trim();
        let maiden = ''; s = s.replace(/,?\s+n[ée]e\s+([\p{L}'’ -]+)$/iu, (m, n) => { maiden = n.trim(); return ''; }).trim();
        if (s.includes(',')) { const [a, b] = s.split(',').map(x => x.trim()); if (a && b && !/\d/.test(b)) return {first: b, last: maiden || a}; s = a; }
        const w = s.split(' ').filter(Boolean); if (!w.length) return {first: '', last: ''}; if (w.length === 1) return isUp(w[0]) ? {first: '', last: maiden || w[0]} : {first: w[0], last: maiden};
        let a = w.findIndex(isUp);
        if (a >= 0) { let b = a; while (b + 1 < w.length && (isUp(w[b + 1]) || (PART.test(w[b + 1]) && w[b + 2] && isUp(w[b + 2])))) b++; while (a > 0 && PART.test(w[a - 1])) a--; const last = w.slice(a, b + 1).join(' '), first = [...w.slice(0, a), ...w.slice(b + 1)].join(' '); return {first, last: maiden || last}; }
        a = w.length - 1; while (a > 1 && PART.test(w[a - 1])) a--; return {first: w.slice(0, a).join(' '), last: maiden || w.slice(a).join(' ')};
    }
    /** mot du lien → [rôle, sexe, nom affiché] ; pere, mere, conjoint, enfant, fratrie : une vraie parenté dans l'arbre ; autre : dit en toutes lettres seulement */
    const REL = [['pere', 'male', 'père', /^(?:son |le |le )?(pere|father|vater|padre|papa)$/], ['mere', 'female', 'mère', /^(?:sa |la )?(mere|mother|mutter|madre|maman)$/],
        ['conjoint', 'male', 'époux', /^(?:son |le )?(epoux|mari|husband|ehemann|marido|esposo|marito)$/], ['conjoint', 'female', 'épouse', /^(?:son |sa |l')?(epouse|femme|wife|ehefrau|mujer|esposa|moglie)$/], ['conjoint', '', 'conjoint', /^(?:son |sa |son\/sa )?(conjoint|conjointe|spouse|partner|ehepartner|conyuge|coniuge)$/],
        ['enfant', 'male', 'fils', /^(?:son |un |le )?(fils|son|sohn|hijo|figlio)$/], ['enfant', 'female', 'fille', /^(?:sa |une |la )?(fille|daughter|tochter|hija|figlia)$/], ['enfant', '', 'enfant', /^(?:son |un |l')?(enfant|child|kind|hijo\/a|figlio\/a|bebe)$/],
        ['fratrie', 'male', 'frère', /^(?:son |un |le )?(frere|brother|bruder|hermano|fratello)$/], ['fratrie', 'female', 'sœur', /^(?:sa |une |la )?(soeur|sœur|sister|schwester|hermana|sorella)$/], ['fratrie', '', 'frère ou sœur', /^(frere ou soeur|frere\/soeur|sibling|geschwister|fratrie)$/],
        ['autre', 'male', 'grand-père', /^(?:son |le )?(grand-pere|grand pere|grandfather|grossvater|abuelo|nonno)$/], ['autre', 'female', 'grand-mère', /^(?:sa |la )?(grand-mere|grand mere|grandmother|grossmutter|abuela|nonna)$/], ['autre', 'male', 'oncle', /^(?:son |un |l')?(oncle|uncle|onkel|tio|zio)$/], ['autre', 'female', 'tante', /^(?:sa |une |la )?(tante|aunt|tia|zia)$/],
        ['autre', 'male', 'beau-père', /^(?:son |le )?(beau-pere|beau pere|father-in-law|stepfather)$/], ['autre', 'female', 'belle-mère', /^(?:sa |la )?(belle-mere|belle mere|mother-in-law|stepmother)$/], ['autre', 'male', 'beau-frère', /^(?:son |un |le )?(beau-frere|beau frere|brother-in-law)$/], ['autre', 'female', 'belle-sœur', /^(?:sa |une |la )?(belle-soeur|belle soeur|sister-in-law)$/],
        ['autre', 'male', 'cousin', /^(?:son |un |le )?(cousin|vetter|primo|cugino)$/], ['autre', 'female', 'cousine', /^(?:sa |une |la )?(cousine|prima|cugina)$/], ['autre', 'male', 'neveu', /^(?:son |un |le )?(neveu|nephew|neffe|sobrino)$/], ['autre', 'female', 'nièce', /^(?:sa |une |la )?(niece|nichte|sobrina)$/],
        ['autre', '', 'témoin', /^(?:son |un |le )?(temoin|witness|zeuge|testigo|testimone)$/], ['autre', 'male', 'parrain', /^(?:son |le )?(parrain|godfather|pate|padrino)$/], ['autre', 'female', 'marraine', /^(?:sa |la )?(marraine|godmother|patin|madrina)$/]];
    function relOf(w) { const s = fold(w).replace(/œ/g, 'oe').replace(/[.,;:]+$/, '').trim(); if (!s) return null; const r = REL.find(x => x[3].test(s)); return r ? {role: r[0], gender: r[1], label: r[2]} : {role: 'autre', gender: '', label: str(w, 60)}; }
    /* « son » (anglais) n'y est pas : en français, c'est « son frère » */
    const RELW = 'grand-père|grand-mère|beau-père|belle-mère|beau-frère|belle-sœur|père|mère|frère|sœur|soeur|époux|épouse|mari|femme|fils|fille|témoin|parrain|marraine|oncle|tante|cousine|cousin|neveu|nièce|father|mother|brother|sister|husband|wife|daughter'.split('|').map(w => `[${w[0]}${w[0].toLocaleUpperCase('fr')}]${w.slice(1)}`).join('|');
    const NAME = "(\\p{Lu}[\\p{L}'’-]*\\.?(?:[ \\u00a0]+(?:(?:de|du|des|d'|d’|la|le|von|van)[ \\u00a0]+)?\\p{Lu}[\\p{L}'’-]*){1,5})";

    /* ═════ Lire du JSON, même abîmé ═════ */
    /** un lecteur tolérant : virgules en trop ou oubliées, guillemets courbes ou simples, commentaires, retours à la ligne dans un texte, réponse coupée */
    function loose(s, i0 = 0) {
        let i = i0, cut = false, steps = 0; const n = s.length, CLOSE = {'"': '"', "'": "'", '“': '”“"', '”': '”"', '«': '»', '‘': '’'};
        const ws = () => { for (;;) { while (i < n && /[\s,\u00a0]/.test(s[i])) i++; if (s[i] === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; } else if (s[i] === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2); i = i < 0 ? n : i + 2; } else return; } };
        const ends = j => { while (j < n && /\s/.test(s[j])) j++; return j >= n || /[,}\]:]/.test(s[j]); };
        const text = () => { const q = CLOSE[s[i++]]; let o = ''; while (i < n) { const c = s[i]; if (c === '\\') { const e = s[i + 1]; if (e === 'u' && /^[0-9a-f]{4}$/i.test(s.slice(i + 2, i + 6))) { o += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16)); i += 6; continue; } o += {n: '\n', t: '\t', r: '', b: '', f: ''}[e] ?? (e ?? ''); i += 2; continue; } if (q.includes(c) && ends(i + 1)) { i++; return o; } o += c; i++; } cut = true; return o; };
        const val = depth => {
            if (++steps > 400000 || depth > 40) throw new Error('trop profond'); ws(); if (i >= n) { cut = true; return undefined; } const c = s[i];
            if (c === '{') { i++; const o = {}; for (;;) { ws(); if (i >= n) { cut = true; return o; } if (s[i] === '}') { i++; return o; } let k; if (CLOSE[s[i]]) k = text(); else { const m = /^[\p{L}\p{N}_ -]+/u.exec(s.slice(i, i + 80)); if (!m) { i++; continue; } k = m[0].trim(); i += m[0].length; } ws(); if (s[i] === ':') i++; else if (i >= n) { cut = true; return o; } else continue; const v = val(depth + 1); if (v !== undefined) o[k] = v; } }
            if (c === '[') { i++; const a = []; for (;;) { ws(); if (i >= n) { cut = true; return a; } if (s[i] === ']') { i++; return a; } if (s[i] === '}') return a; const p = i, v = val(depth + 1); if (v !== undefined) a.push(v); if (i === p) i++; } }
            if (CLOSE[c]) return text();
            const m = /^[^,}\]\n]+/.exec(s.slice(i, i + 400)); if (!m) { i++; return undefined; } i += m[0].length; const w = m[0].trim(), f = w.toLowerCase(); if (f === 'true') return true; if (f === 'false') return false; if (f === 'null' || f === 'none' || f === 'undefined') return null; return /^-?\d+(\.\d+)?$/.test(w) ? Number(w) : w;
        };
        const v = val(0); return {value: v, end: i, cut};
    }
    const K = s => fold(s).replace(/[^a-z0-9]+/g, '');
    const LISTS = {trouvailles: 'trouvailles trouvaille faits fait findings finding facts resultats resultat results evenements events informations infos items elements hallazgos hechos funde fakten ergebnisse fatti risultati ritrovamenti decouvertes'.split(' '),
        sans_resultat: 'sansresultat sansresultats negatifs negatif recherchesnegatives recherchessansresultat noresult noresults notfound negative negatives sinresultado sinresultados ohneergebnis senzarisultato'.split(' '),
        pistes: 'pistes piste leads lead nextsteps todo suggestions suggestion pistas hinweise spuren apistes prochainesetapes'.split(' '), personne: 'personne person sujet subject persona ancetre ancestor'.split(' ')};
    const FIELDS = {type: 'type kind categorie category nature tipo art typ genre', qui: 'qui personne nom name who person quien wer chi nomcomplet fullname', lien: 'lien relation parente role relationship vinculo beziehung relazione liendeparente', date: 'date quand when annee year fecha datum data dates periode period', lieu: 'lieu place ou endroit location lugar ort luogo commune where',
        texte: 'texte text fait fact description details detail info information contenu content texto testo resume summary valeur value libelle evenement event titre title', vu: 'vu seen origine origin provenance visto gesehen luou', citation: 'citation quote extrait phrase exact verbatim cita zitat citazione textelu', source: 'source sources src reference references ref fuente quelle fonte',
        image: 'image fichier file filename photo imagen bild immagine images', vivant: 'vivant alive living vivo lebend vivente peutetrevivant', cote: 'cote callnumber shelfmark signature signatur', page: 'page pages vue folio view pagina seite', adresse: 'adresse url link uri href permalien lienweb web', depot: 'depot repository archive archives archivo archiv archivio conservation service', auteur: 'auteur author autor autore', cherche: 'cherche recherche searched query cherchait quoi what', certitude: 'certitude confiance confidence fiabilite certainty'};
    const FMAP = Object.create(null); Object.entries(FIELDS).forEach(([k, w]) => w.split(' ').forEach(x => { FMAP[x] ??= k; }));
    const SFMAP = Object.create(null); Object.entries({titre: 'titre title nom name document titulo titel titolo intitule texte source', auteur: 'auteur author autor autore', depot: 'depot repository archive archives lieu service archivo archiv archivio conservation ou where institution', cote: 'cote callnumber reference ref shelfmark signature signatur signatura segnatura identifiant id numero', page: 'page pages vue folio view pagina seite image acte', adresse: 'adresse url link lien address uri href permalien direccion enlace indirizzo web site', date: 'date annee year'}).forEach(([k, w]) => w.split(' ').forEach(x => { SFMAP[x] ??= k; }));
    const URLRE = /https?:\/\/[^\s<>"“”«»\])}]+/gi;
    const cleanUrl = u => { const m = String(u || '').match(/https?:\/\/[^\s<>"“”«»]+/i); return m ? m[0].replace(/[.,;:!?)\]]+$/, '').slice(0, 1000) : ''; };
    const TYPEW = [['bapteme', /^(bapteme|baptism|christening|bautismo|taufe|battesimo|baptise)/], ['naissance', /^(naissance|birth|born|nacimiento|geburt|nascita|nee?$|acte de naissance)/], ['mariage', /^(mariage|marriage|wedding|union|matrimonio|heirat|hochzeit|noces|epousailles)/], ['sepulture', /^(sepulture|inhumation|burial|enterrement|entierro|begrabnis|beerdigung|sepoltura|obseques|tombe)/], ['deces', /^(deces|death|mort|muerte|defuncion|tod|morte|died|dead|acte de deces)/],
        ['metier', /^(metier|profession|occupation|job|emploi|travail|oficio|profesion|beruf|mestiere|carriere)/], ['residence', /^(residence|adresse|address|domicile|habitation|logement|home|residencia|wohnort|wohnsitz|residenza)/], ['blessure', /^(blessure|wound|injury|blesse|herida|verwundung|ferita)/], ['decoration', /^(decoration|medal|medaille|award|condecoracion|auszeichnung|decorazione|distinction)/], ['militaire', /^(militaire|military|armee|army|service militaire|regiment|guerre|war|militar|incorporation|mobilisation|campagne|parcours militaire)/],
        ['signalement', /^(signalement|description physique|physical|physique|appearance|apparence)/], ['personne', /^(personne|person|parent|famille|family|relative|conjoint|enfant|pere|mere|frere|soeur|sœur|temoin|filiation|epoux|fratrie)/], ['lieu', /^(lieu|place|location|lugar|ort|luogo)/], ['transcription', /^(transcription|transcript|texte|copie|releve)/], ['image', /^(image|photo|picture|illustration|carte postale|bild|imagen|immagine)/], ['note', /^(note|remarque|comment|contexte|context|histoire|anecdote|observation)/], ['autre', /^(autre|other|divers|otro|andere|altro)/]];
    const typeOf = v => { const s = fold(v).trim(); if (!s) return ''; if (TYPES[s]) return s; const h = TYPEW.find(x => x[1].test(s)); return h ? h[0] : ''; };
    const vuOf = v => { const s = fold(v).trim(); if (!s) return ''; if (VU[s] && s) return s; return /dedu|infer|guess|hypoth|suppos|probab|estim|abgeleitet|dedott|memoire|memory|connaissance|knowledge/.test(s) ? 'deduit' : /image|photo|scan|picture|bild|imagen|immagine/.test(s) ? 'image' : /livre|book|ouvrage|revue|libro|buch|journal|presse|article/.test(s) ? 'livre' : /site|web|internet|page|url|online|en ligne|base|http/.test(s) ? 'site' : ''; };
    const yes = v => v === true || v === 1 || /^(true|oui|yes|vrai|si|ja|1)$/i.test(String(v ?? '').trim());
    const emptySrc = () => ({titre: '', auteur: '', depot: '', cote: '', page: '', adresse: ''});
    function sourceOf(v) {
        const o = emptySrc(); if (Array.isArray(v)) { const L = v.map(sourceOf); if (!L.length) return o; const f = L[0]; L.slice(1).forEach(x => Object.keys(f).forEach(k => { if (!f[k]) f[k] = x[k]; else if (k === 'titre' && x.titre && !f.titre.includes(x.titre)) f.titre = `${f.titre} ; ${x.titre}`.slice(0, 400); })); return f; }
        if (typeof v === 'string') return readSource(v); if (!isObj(v)) return o;
        for (const [k, x] of Object.entries(v)) { const f = SFMAP[K(k)]; const val = str(x); if (!f || !val) continue; if (f === 'adresse') { const u = cleanUrl(val); if (u) o.adresse = o.adresse || u; else if (!o.depot) o.depot = val; } else if (f === 'date') { if (!o.titre.includes(val)) o.titre = o.titre ? `${o.titre}, ${val}` : val; } else if (!o[f]) o[f] = val; else if (o[f] !== val) o[f] = `${o[f]}, ${val}`.slice(0, 400); }
        if (!o.adresse) { const u = cleanUrl(o.titre); if (u) { o.adresse = u; o.titre = o.titre.replace(u, '').replace(/[\s:,;()-]+$/, '').trim(); } }
        if (/^\d+$/.test(o.page)) o.page = `page ${o.page}`; return o;
    }
    /** une ligne à la forme de l'app, d'où qu'elle vienne ; ce qui n'a pas de place est gardé dans « reste » */
    function row(o) {
        const r = {k: 'fait', type: 'autre', qui: '', lien: '', date: '', lieu: '', texte: '', vu: '', citation: '', source: emptySrc(), image: '', vivant: false, reste: ''}, rest = [];
        if (typeof o === 'string') { const f = factsOf(o, {}); return f.length ? f[0] : {...r, type: 'note', texte: str(o)}; }
        const src = {};
        for (const [k, v] of Object.entries(o)) {
            const f = FMAP[K(k)]; if (v === null || v === undefined || v === '') continue;
            if (f === 'source') { r.source = sourceOf(v); continue; } if (f === 'vivant') { r.vivant = yes(v); continue; }
            if (['cote', 'page', 'adresse', 'depot', 'auteur'].includes(f)) { src[f] = str(v); continue; }
            if (f === 'type') { r.type = typeOf(v) || 'autre'; if (!typeOf(v) && str(v)) r.quoi = str(v, 60); else if (r.type === 'autre' && fold(v) !== 'autre') r.quoi = str(v, 60); continue; } if (f === 'vu') { r.vu = vuOf(v); if (!r.vu && str(v)) rest.push(`${str(k, 40)} : ${str(v)}`); continue; }
            if (f === 'lien' && cleanUrl(v)) { src.adresse = cleanUrl(v); continue; } if (f === 'texte' && r.texte && str(v) !== r.texte) { rest.push(str(v)); continue; }
            if (f === 'citation') { r.citation = str(Array.isArray(v) ? v.map(x => str(x)).join(' […] ') : v, 1200); continue; }
            if (f === 'qui' && isObj(v)) { r.qui = str([v.prenom ?? v.first ?? v.firstname, v.nom ?? v.last ?? v.lastname ?? v.name].filter(Boolean).join(' ')); continue; } if (f === 'image') { r.image = str(Array.isArray(v) ? v[0] : v, 160).replace(/^.*[\\/]/, ''); continue; }
            if (f && f in r && (typeof v === 'string' || typeof v === 'number')) { if (!r[f]) r[f] = str(v, f === 'texte' ? 4000 : 400); else rest.push(`${str(k, 40)} : ${str(v)}`); continue; }
            const t = Array.isArray(v) ? v.map(x => (isObj(x) ? JSON.stringify(x) : str(x))).join(', ') : isObj(v) ? JSON.stringify(v) : str(v); if (t && t !== '{}' && t !== '[]' && t !== 'false') rest.push(`${str(k, 40)} : ${t.slice(0, 400)}`);
        }
        Object.entries(src).forEach(([k, v]) => { if (k === 'adresse') { const u = cleanUrl(v); if (u) r.source.adresse ||= u; else if (!r.lieu) r.lieu = v; } else r.source[k] ||= v; }); if (/^\d+$/.test(r.source.page)) r.source.page = `page ${r.source.page}`;
        r.reste = rest.join(' · ').slice(0, 1200); return fix(r);
    }
    function fix(r) {
        r.date = dateText(r.date); if (r.type === 'personne' && !r.qui) { const n = new RegExp(NAME, 'u').exec(r.texte); if (n) r.qui = n[1]; }
        if (!r.vu && r.source.adresse) r.vu = 'site'; // une adresse est donnée : c'est un site ; sinon on ne devine pas
        if (!r.texte) r.texte = r.citation ? r.citation.slice(0, 400) : r.type === 'personne' ? [r.qui, r.lien].filter(Boolean).join(', ') : r.qui; if (!r.texte && r.quoi) r.texte = cap(r.quoi); if (!r.texte && r.source.titre && !['naissance', 'bapteme', 'mariage', 'deces', 'sepulture'].includes(r.type)) r.texte = r.source.titre;
        return r;
    }
    function fromObject(o) {
        const pick = k => { for (const [x, v] of Object.entries(o)) if (LISTS[k].includes(K(x))) return v; return null; }, arr = v => (Array.isArray(v) ? v : isObj(v) && Object.values(v).every(isObj) ? Object.values(v) : v ? [v] : []).filter(x => isObj(x) || (typeof x === 'string' && x.trim())).slice(0, MAX.rows);
        const p = pick('personne'), out = {ia: '', date: '', personne: null, rows: []}; const top = k => { for (const [x, v] of Object.entries(o)) if (K(x) === k) return v; return ''; };
        out.ia = str(top('ia') || top('ai') || top('auteur') || top('author'), 60); if (/^ton nom$/i.test(out.ia)) out.ia = ''; out.date = str(top('date'), 20); if (!/^\d{4}-\d{2}-\d{2}$/.test(out.date)) out.date = '';
        if (isObj(p)) { const g = k => { for (const [x, v] of Object.entries(p)) if (k.includes(K(x))) return str(v, 120); return ''; }; let last = g(['nom', 'lastname', 'last', 'surname', 'apellido', 'nachname', 'cognome']), first = g(['prenom', 'prenoms', 'firstname', 'first', 'givenname', 'nombre', 'vorname']); if (!first && !last) { const n = splitName(g(['name', 'nomcomplet', 'fullname'])); first = n.first; last = n.last; } if (first || last) out.personne = {first, last, birth: dateText(g(['naissance', 'birth', 'born', 'ne', 'nacimiento', 'geburt', 'nascita'])), death: dateText(g(['deces', 'death', 'died', 'mort', 'muerte', 'tod', 'morte']))}; }
        else if (typeof p === 'string' && p.trim()) { const n = splitName(p.replace(/[(,].*$/, '')); if (n.first || n.last) out.personne = {...n, birth: '', death: ''}; }
        arr(pick('trouvailles')).forEach(x => out.rows.push(row(x)));
        arr(pick('sans_resultat')).forEach(x => { const r = typeof x === 'string' ? {ou: x, cherche: '', periode: ''} : x, g = w => { for (const [k, v] of Object.entries(r)) if (w.includes(K(k))) return str(v); return ''; }; const u = cleanUrl(g(['adresse', 'url', 'lien', 'link'])); out.rows.push({...blank('rien'), ou: g(['ou', 'where', 'lieu', 'source', 'base', 'place', 'donde', 'wo', 'dove', 'site', 'fonds']), texte: g(['cherche', 'recherche', 'searched', 'query', 'quoi', 'what', 'texte', 'text']), date: g(['periode', 'period', 'dates', 'date', 'annees']), source: {...emptySrc(), cote: g(['cote']), adresse: u}}); });
        arr(pick('pistes')).forEach(x => { const r = typeof x === 'string' ? {texte: x} : x, g = w => { for (const [k, v] of Object.entries(r)) if (w.includes(K(k))) return str(v, 600); return ''; }; out.rows.push({...blank('piste'), texte: g(['texte', 'text', 'piste', 'quoi', 'what', 'description', 'idee', 'action']), ou: g(['ou', 'where', 'lieu', 'source', 'donde', 'wo', 'dove', 'site']), source: {...emptySrc(), adresse: cleanUrl(g(['adresse', 'url', 'lien', 'link']))}}); });
        out.rows = out.rows.filter(r => r.texte || r.citation || r.qui || r.ou || r.date); return out;
    }
    const blank = k => ({k, type: 'autre', qui: '', lien: '', date: '', lieu: '', texte: '', ou: '', vu: '', citation: '', source: emptySrc(), image: '', vivant: false, reste: ''});
    const known = o => isObj(o) && (K(o.format || '') === 'lcndatrouvailles' || Object.keys(o).some(x => LISTS.trouvailles.includes(K(x)) && (Array.isArray(o[x]) || isObj(o[x])))), rowish = o => isObj(o) && Object.keys(o).filter(x => FMAP[K(x)]).length >= 2;
    /** tous les blocs JSON utiles du texte (une longue réponse peut arriver en deux fois) */
    function findJson(s) {
        const out = []; let cut = false, tries = 0, work = 0;
        for (let i = 0; i < s.length && tries < 300 && work < 3e7;) {
            const a = s.slice(i).search(/[{[]/); if (a < 0) break; i += a; if (s[i] === '[' && !/^\[\s*[{\]]/.test(s.slice(i, i + 60))) { i++; continue; } if (s[i] === '{' && !/^\{\s*(["'“”«‘/]|[\p{L}_]+\s*:|\})/u.test(s.slice(i, i + 200))) { i++; continue; }
            tries++; let r = null; const e = close(s, i); work += (e > 0 ? e : s.length) - i; if (e > 0) { try { r = {value: JSON.parse(s.slice(i, e)), end: e, cut: false}; } catch (_) { r = null; } } if (!r) { try { r = loose(s, i); } catch (_) { r = null; } }
            if (r && (known(r.value) || (Array.isArray(r.value) && r.value.some(rowish)))) { out.push(r.value); cut = cut || r.cut; i = Math.max(i + 1, r.end); } else if (r && rowish(r.value) && !r.cut) { out.push([r.value]); i = Math.max(i + 1, r.end); } else i++;
        }
        return {blocks: out, cut};
    }
    function close(s, i) { let p = 0, q = false; for (let j = i; j < s.length; j++) { const c = s[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') p++; else if (c === '}' || c === ']') { if (!--p) return j + 1; } } return -1; }

    /* ═════ Un tableau ═════ */
    const headOf = c => { const k = K(String(c).replace(/[*_`]/g, '')); if (!k) return ''; if (FMAP[k]) return FMAP[k]; const w = fold(c).split(/[^a-z0-9]+/).filter(Boolean); for (const x of w) if (FMAP[x] && x.length > 1) return FMAP[x]; return ''; };
    function csvLine(l, sep) { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const x = l[i]; if (q) { if (x === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c.trim()) { q = true; c = ''; } else if (x === sep) { o.push(c.trim()); c = ''; } else c += x; } o.push(c.trim()); return o; }
    /** [{head, rows, from, to}] : les tableaux du texte (Markdown, ou colonnes séparées par des tabulations, des points-virgules, des virgules) */
    function findTables(lines) {
        const out = []; const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(x => x.replace(/\\\|/g, '|').trim());
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] || '')) { let j = i + 2; const rows = []; while (j < lines.length && lines[j].includes('|')) rows.push(cells(lines[j++])); out.push({head: cells(lines[i]), rows, from: i, to: j}); i = j - 1; continue; }
            const sep = ['\t', ';', ','].find(s => { const c = csvLine(lines[i], s); return c.length >= 2 && c.length <= 40 && c.every(x => x.length < 60) && new Set(c.map(headOf).filter(Boolean)).size >= 2 && lines[i + 1] && csvLine(lines[i + 1], s).length >= 2; });
            if (sep) { const head = csvLine(lines[i], sep); let j = i + 1; const rows = []; while (j < lines.length && lines[j].trim()) { let l = lines[j++]; while ((l.match(/"/g) || []).length % 2 && j < lines.length) l += '\n' + lines[j++]; const c = csvLine(l, sep); if (c.length < 2) { j--; break; } rows.push(c); } if (rows.length) { out.push({head, rows, from: i, to: j}); i = j - 1; } }
        }
        return out;
    }
    function fromTable(t) {
        const map = t.head.map(headOf);
        return t.rows.map(c => { const o = {}, free = []; c.forEach((v, i) => { v = v.replace(/<br\s*\/?>/gi, ' ').replace(/\*\*|__|`/g, '').trim(); if (!v || /^[-–—]$/.test(v)) return; const k = map[i]; if (k && !(k in o)) o[k] = v; else free.push(t.head[i] && !k ? `${t.head[i]} : ${v}` : v); });
            if (o.source) { const s = readSource(mdLinks(o.source)); o.source = s; } const what = o.type || ''; if (o.type && !typeOf(o.type)) { o.texte = o.texte ? `${o.type} : ${o.texte}` : o.type; delete o.type; } const r = row(o); if (!o.type && r.type === 'autre') { const g = guess(r.texte); if (g) r.type = g; } if (what && !o.texte && !r.qui) r.texte = [what, r.date, r.lieu].filter(Boolean).join(', '); if (free.length) r.reste = [r.reste, ...free].filter(Boolean).join(' · ').slice(0, 1200); r.brut = t.head.map((h, i) => (c[i] ? `${h} : ${c[i]}` : '')).filter(Boolean).join(' · ').slice(0, 600); return r; }).filter(r => r.texte || r.date || r.qui);
    }

    /* ═════ Un texte libre ═════ */
    const mdLinks = s => String(s).replace(/!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)[^)]*\)/g, '$1 ($2)').replace(/<(https?:\/\/[^>]+)>/g, '$1');
    const plainMd = s => mdLinks(s).replace(/\*\*|__|`+/g, '').replace(/(^|\s)\*(\S[^*]*)\*(?=\W|$)/g, '$1$2').replace(/^#{1,6}\s+/, '').replace(/^\s*>\s?/, '');
    const IA_NAMES = ['claude', 'chatgpt', 'gpt', 'gemini', 'mistral', 'le chat', 'copilot', 'perplexity', 'grok', 'deepseek', 'llama', 'assistant', 'ia', 'ai', 'bard', 'meta ai', 'qwen'];
    const ME = ['moi', 'toi', 'vous', 'user', 'you', 'me', 'utilisateur', 'human', 'humain', 'yo', 'tu', 'ich', 'du', 'io'];
    /** « Claude : », « Vous avez dit : », « ChatGPT said: » → {who: 'ia'|'moi'|'autre', name, rest} */
    function speaker(line) {
        const m = /^\s*(?:\*\*)?([\p{L}][\p{L}0-9 .'’-]{0,30}?)(?:\s+(?:a dit|avez dit|said|dice|sagte))?\s*(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/u.exec(line); const only = /^\s*(?:you said|vous avez dit|chatgpt said|chatgpt a dit)\s*:?\s*$/i.test(line); if (!m && !only) return null;
        const n = fold(m ? m[1] : line).replace(/\s+(a dit|avez dit|said)\s*:?$/, '').trim(), rest = m ? m[2] : ''; if (ME.includes(n)) return {who: 'moi', name: '', rest}; const ia = IA_NAMES.find(x => n === x || n.startsWith(x + ' ') || (x === 'gpt' && /^gpt/.test(n))); if (ia) return {who: 'ia', name: ['assistant', 'ia', 'ai'].includes(ia) ? '' : (m ? m[1] : 'ChatGPT').trim(), rest}; return null;
    }
    const ABBR = /\b(M|MM|Mme|Mmes|Mlle|Mr|Mrs|Dr|Me|St|Ste|Sts|n|no|N|p|pp|vol|fol|f|t|r|v|cf|ex|etc|env|av|apr|art|chap|[ée]d|r[ée]g|inf|bat|cie|arr|d[ée]pt?|jr|sr|ca|c|b|d|vers|Arch|dép|coll|ann|réf|ref|s|sq|op|cit|ibid)\.(?=\s)/gu;
    function sentences(p) { const s = p.replace(ABBR, '$1\u0002').replace(/\b(\p{Lu})\.(?=\s*\p{Lu})/gu, '$1\u0002').replace(/J\.-C\./g, 'J\u0002-C\u0002'); return s.split(/(?<=[.!?…][»”")]?)\s+(?=[«“"(]?[\p{Lu}0-9])/u).map(x => x.replace(/\u0002/g, '.').trim()).filter(Boolean); }
    const DEPOTS = /\b(?:Archives\s+(?:départementales|municipales|communales|nationales|diocésaines|médicales[^,;.()]*|historiques|privées|de|du|d’|d')[^,;()\n]{0,60}|AD\s?\d{2,3}|AD\s+(?:de\s+la\s+|du\s+|de\s+l’|de\s+l'|des\s+|de\s+)?\p{Lu}[\p{L}’'-]+(?:[- ]\p{Lu}[\p{L}’'-]+)*|AM\s+(?:de\s+)?\p{Lu}[\p{L}’'-]+|SHD(?:\s+\p{Lu}\p{L}+)?|ANOM|Gallica|Geneanet|Filae|FamilySearch|Mémoire des hommes|Retronews|Base Léonore|Grand Mémorial|Wikimedia Commons|Mairie(?:\s+(?:de|d’|d')\s*\p{Lu}[\p{L}’'-]+)?|BnF)/u;
    const COTE = /(?:\bcotes?\s*:?\s*)([\p{L}0-9][\p{L}0-9 .\/_-]{1,40}?)(?=[,;)\]]|\.\s|\.$|\s+(?:vue|page|image|folio|acte|n°)\b|$)|\b((?:GR\s+|FRAN[A-Z]*[_ ])?\d{1,3}\s?[A-Z]{1,3}\s?\d{1,5}(?:\s?[\/_-]\s?\d{1,5}|\s\d{1,4})*|LH\/\d+\/\d+|[A-Z]{1,3}\/?\d{1,2}[A-Z]\/?\d{2,6})\b/u;
    const PAGE = /\b(?:(?:vues?|images?|pages?|pp?\.|folios?|fol\.|f°|feuillets?|actes?(?:\s+n[°o])?|n[°o]|numéro|matricule(?:\s+n[°o])?|views?|seite|pagina)\s*:?\s*\d+(?:\s?[\/-]\s?\d+)?(?:\s?(?:bis|ter|recto|verso|r°|v°))?)/giu;
    /** « AD 19, 3 E 12/4, vue 45, https://… » → une source en morceaux ; ce qui reste est son titre */
    function readSource(text) {
        const o = emptySrc(); let s = str(mdLinks(text), 1200).replace(/^\(?\s*(?:sources?|réf(?:érence)?s?\.?|ref|d['’]après|selon|voir|cf\.?|vu (?:sur|dans))\s*:?\s*/iu, ''); if (!s) return o;
        o.adresse = cleanUrl(s); if (o.adresse) s = s.replace(URLRE, ' ');
        const d = DEPOTS.exec(s); if (d) { o.depot = d[0].replace(/[\s,;.]+$/, '').trim(); s = s.replace(d[0], ' '); }
        const c = COTE.exec(s); if (c) { o.cote = (c[1] || c[2]).replace(/[\s.]+$/, '').trim(); s = s.replace(c[0], ' '); }
        const pg = s.match(PAGE); if (pg) { o.page = pg.map(x => x.trim()).join(', ').slice(0, 120); pg.forEach(x => { s = s.replace(x, ' '); }); }
        o.titre = s.replace(/\(\s*[,;.\s]*\)/g, ' ').replace(/\s+([,;.])/g, '$1').replace(/([,;.])(?:\s*[,;.])+/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,;:.()–-]+|[\s,;:.(–-]+$/g, '').slice(0, 400); if (/^(et|de|du|la|le|les|à|sur|dans|cote|vue|page)$/i.test(o.titre)) o.titre = '';
        return o;
    }
    const JOBS = 'cultivat(?:eur|rice)|laboureur|journali(?:er|ere)|forgeron|menuisier|macon|meunier|tisserand|domestique|charpentier|boulanger|boucher|institut(?:eur|rice)|couturiere|menagere|marchand(?:e)?|aubergiste|sabotier|tailleur|cordonnier|charron|vigneron|berger|bergere|notaire|medecin|sage-femme|gendarme|facteur|mineur|ouvri(?:er|ere)|employee?|fermi(?:er|ere)|metayer|scieur de long|carrier|tonnelier|marechal-ferrant|perruquier|cocher|cheminot|servante|lingere|blanchisseuse|rouli?er|marin|pecheur';
    /** les mots qui disent de quoi parle un morceau de phrase, sur le texte sans accents ; « né » se vérifie sur l'original (« il ne sait pas ») */
    const KW = [['naissance', /\b(?:naissance|naquit|nait|birth|was born|born|nacio|nacido|nacida|nacimiento|geboren|geburt|nato|nata|nascita)\b|\bnee?s?\b(?=\s+(?:le|la|les|en|a|au|aux|vers|avant|apres|entre|dans|l'|\d|\())/], ['bapteme', /\b(?:baptisee?|bapteme|baptized|baptised|christened|bautizado|bautizada|getauft|battezzato)\b/], ['mariage', /\b(?:marie(?:e|s)?|se marie(?:nt)?|epous(?:e|a|ee?|ent|er|ait)|mariage|noces|married|marriage|wedding|caso con|casado|casada|heiratete|verheiratet|sposo|sposato|sposata)\b/],
        ['sepulture', /\b(?:inhumee?|enterree?|sepulture|inhumation|buried|burial|enterrado|enterrada|begraben|beerdigt|sepolto|sepolta)\b/], ['deces', /\b(?:decedee?|decede|deces|meurt|mourut|morte?s?|tue a l'ennemi|tue au combat|tue|died|death|killed|murio|fallecio|gestorben|starb|mori)\b/], ['blessure', /\b(?:blessee?|blessure|wounded|herido|verwundet|ferito)\b/], ['decoration', /\b(?:croix de guerre|medaille|legion d'honneur|decore|decoration|citation a l'ordre|medal|chevalier de l)\b/],
        ['militaire', /\b(?:incorporee?|regiment|bataillon|soldat|caporal|sergent|mobilisee?|appele sous|service militaire|classe 1[89]\d\d|conscrit|infanterie|artillerie|cavalerie|enlisted|drafted|captivite|stalag)\b/], ['signalement', /\b(?:signalement|yeux (?:bleus|marron|gris|verts|chatains|noirs|roux)|cheveux|taille (?:de )?\d|mesurait|1 ?m ?\d\d)\b/], ['residence', /\b(?:habit(?:e|ait|ent|aient)|demeur(?:e|ait|ant|ent)|domicilie(?:e|s)?|reside(?:nt|nce)?|residait|s'installe|vit a|vivait a|lived (?:in|at)|living in|recensee? a|vivia en|wohnte|abitava)\b/],
        ['metier', new RegExp(`\\b(?:profession|metier|travaill\\w+ (?:comme|chez|a la|au)|exerc\\w+|(?:est|etait|dit|devient|comme) (?:${JOBS})|(?:${JOBS}) (?:a|au|en|de profession)|worked as|occupation)\\b`)]];
    const DOUBT = /\b(?:suppose|supposons|peut-etre|peut etre|sans doute|probable(?:ment)?|je pense|je crois|il semble|semblerait|vraisemblable(?:ment)?|aurait|pourrait|serait|hypothese|possible(?:ment)?|j'imagine|likely|probably|maybe|perhaps|might|may have|vermutlich|quizas|forse|pas de preuve|sans preuve|incertain|a confirmer)\b/;
    const NONE = /\b(?:rien trouve|n'ai rien|aucun(?:e)? (?:resultat|trace|mention|acte|fiche|reponse)|sans resultat|n'a rien donne|introuvable|pas trouve|n'apparait pas|absent(?:e)? d|n'y est pas|nothing found|no results?|not found|keine ergebnisse|sin resultado|nessun risultato)\b/;
    const LEAD = /\b(?:il faudrait|il faut|il reste a|reste a (?:chercher|verifier|voir|lire|demander)|a verifier|a chercher|a demander|a consulter|on pourrait|tu pourrais|vous pourriez|je te conseille|je vous conseille|je suggere|piste|prochaine etape|il serait (?:utile|bon|interessant)|consulte[rz]?\b|demande[rz]? (?:a|au|aux|sa|son|la|le|une?)\b|regarde[rz]? (?:dans|si|aussi)|cherche[rz]? (?:dans|aux?|sa|son|le|la|les)\b|next step|you could|you should|you might)\b/;
    const guess = t => { const f = fold(t); return nePos(t) >= 0 ? 'naissance' : KW.find(x => x[1].test(f))?.[0] || ''; };
    const nePos = t => { const m = /(?<![\p{L}])[Nn]ée?s?(?![\p{L}])/u.exec(t); return m ? m.index : -1; };
    const NOTPLACE = /^(Il|Elle|Ils|Elles|Le|La|Les|Un|Une|Son|Sa|Ses|Ce|Cette|Je|Tu|Nous|Vous|On|En|Mais|Et|Puis|Sur|Dans|Voici|Monsieur|Madame|Lundi|Mardi|Source|Sources|Internet|France Travail)$/u;
    const PLACE1 = "\\p{Lu}[\\p{L}’'-]*(?:(?:[ -](?:sur|sous|en|de|du|des|la|le|les|lès|l’|l'|d’|d'|et|aux?))*[ -]\\p{Lu}[\\p{L}’'-]*)*";
    const PLACE = [new RegExp(`(?:^|[\\s,(])(?:à|À|au|Au|aux|en|sur la commune de|commune de|paroisse de|village de|hameau de|près de|chez|in|at)\\s+((?:la |le |les |l’|l')?${PLACE1}(?:\\s*\\([^()\\d]{2,40}\\))?)`, 'gu'), new RegExp(`\\(\\s*(${PLACE1})\\s*,\\s*(?:en\\s+)?1[5-9]\\d\\d`, 'gu'), new RegExp(`^\\s*,\\s*(?:à\\s+)?(${PLACE1}(?:\\s*\\([^()\\d]{2,40}\\))?)`, 'gu')];
    /** un lieu écrit après « à », « au », « en »… (jamais deviné : seulement un mot de la phrase) */
    function placeOf(seg, after = '') {
        const ok = p => p && !NOTPLACE.test(p) && !(fold(p) in MONTH) && !isUp(p.split(/\s+/).pop()) && !/^(?:AD|AM|SHD|Archives|Gallica|Geneanet|Filae|Base|Mémoire|Registre|Vue|Page|Acte)\b/u.test(p);
        PLACE[0].lastIndex = 0; for (let m; (m = PLACE[0].exec(seg));) { const p = m[1].replace(/[\s,'’-]+$/, ''); if (ok(p)) return p; PLACE[0].lastIndex = m.index + 2; }
        PLACE[1].lastIndex = 0; { const m = PLACE[1].exec(seg); if (m && ok(m[1])) return m[1]; }
        if (after) { PLACE[2].lastIndex = 0; const m = PLACE[2].exec(after); const p = m && m[1].replace(/[\s,'’-]+$/, ''); if (ok(p)) return p; } return '';
    }
    /** les faits d'une phrase : un par verbe daté ; ctx = {k:'rien'|'piste'} quand un titre l'a dit (« Pistes », « Sans résultat ») */
    function factsOf(raw, ctx = {}) {
        const full = str(plainMd(raw), 4000), s = full.replace(/^\s*(?:[-*•–—▪◦]|\d{1,2}[.)])\s+/, ''); if (!s) return []; const f = fold(s), url = cleanUrl(s), doubt = DOUBT.test(f);
        // la source écrite entre parenthèses, ou après « source : » ; sinon ses morceaux (cote, page, dépôt, adresse) dans la phrase
        let body = s, src = null; const par = /[([]\s*((?:sources?|réf\.?|d['’]après|voir)\s*:?[^()[\]]+|[^()[\]]*(?:https?:\/\/|\bcote\b|\bvue\s+\d|\bAD\s?\d|Archives\s)[^()[\]]*)[)\]]/iu.exec(s) || /(?:[—–-]\s*|\.\s*|;\s*|^)(sources?\s*:\s*.+)$/iu.exec(s); if (par) { src = readSource(par[1]); body = (s.slice(0, par.index) + ' ' + s.slice(par.index + par[0].length)).replace(/\s+/g, ' ').replace(/\s+([.,;])/g, '$1').trim(); }
        const loc = readBits(s); if (!src) src = loc; else Object.keys(src).forEach(k => { if (!src[k] && k !== 'titre') src[k] = loc[k]; });
        const vu = doubt ? 'deduit' : src.adresse ? 'site' : src.cote || src.page ? 'image' : '', base = () => ({...blank('fait'), vu, source: {...src}, brut: full.slice(0, 1200)});
        const label = /^([\p{L} ’'-]{3,40}?)\s*:\s*(.+)$/u.exec(body), lab = label ? typeOf(label[1]) : '';
        if (ctx.k === 'rien' || (NONE.test(f) && !ctx.k)) { const m = /(?:dans|sur|aux?|à|in|on)\s+(?:la |le |les |l’|l')?(.{3,120}?)(?:[.:;,]|$)/iu.exec(body); const d = findDates(body); return [{...base(), k: 'rien', vu: '', ou: (src.depot || (m ? m[1] : '') || '').slice(0, 200), texte: body.replace(/[.\s]+$/, '').slice(0, 400), date: d.length ? dateText(d[0].raw) : ''}]; }
        if (ctx.k === 'piste' || LEAD.test(f)) return [{...base(), k: 'piste', vu: '', texte: body.replace(/\s+$/, '').slice(0, 600), ou: src.depot || ''}];
        const dates = findDates(body), bf = fold(body), marks = [];
        KW.forEach(([t, re]) => { const g = new RegExp(re.source, 'g'); for (let m; (m = g.exec(bf));) { marks.push({t, i: m.index}); if (!m[0]) g.lastIndex++; } }); { const g = /(?<![\p{L}])[Nn]ée?s?(?![\p{L}])/gu; for (let m; (m = g.exec(body));) if (!marks.some(x => Math.abs(x.i - m.index) < 2)) marks.push({t: 'naissance', i: m.index}); }
        marks.sort((a, b) => a.i - b.i);
        // une personne de la famille nommée : « son frère Marcel MAZAUD, né en 1896 »
        const all = peopleOf(body), wed = all.find(p => p.wed), people = all.filter(p => !p.wed), P = people.length === 1 && !lab ? people[0] : null;
        const out = [], add = o => { const r = {...base(), ...o}; r.date = dateText(r.date); if (r.type === 'mariage' && wed && !r.qui) { r.qui = wed.name; r.lien = 'conjoint'; } if (r.type !== 'personne' || r.qui) out.push(r); return r; };
        if (people.length) { people.forEach(p => { const near = people.length > 1 ? body.slice(p.i, (people.find(x => x.i > p.i) || {i: body.length}).i) : body.slice(p.i); const d = findDates(near)[0]; add({type: 'personne', qui: p.name, lien: p.rel, date: d && nePos(near) >= 0 ? d.raw : d && !dates.some(x => x.i < p.i) ? d.raw : '', lieu: people.length === 1 ? placeOf(near) : '', texte: people.length === 1 ? cap(body) : `${p.name}, ${p.rel}`}); }); if (P && (nePos(body.slice(P.i)) >= 0 || !dates.length)) return out; if (!P && !dates.length) return out; if (P && dates.every(d => d.i > P.i) && !marks.some(m => m.i < P.i)) return out; }
        if (lab && !(lab === 'autre')) { const d = findDates(label[2])[0]; add({type: lab, date: d ? d.raw : '', lieu: placeOf(label[2]) || placeOf('', d ? label[2].slice(d.end) : ''), texte: cap(label[2]), quoi: ''}); return out; }
        const uniq = []; marks.forEach(m => { const l = uniq[uniq.length - 1]; if (!l || l.t !== m.t) uniq.push(m); });
        if (dates.length > 1 && uniq.length > 1) { // « né le … à …, marié le … à … » : un fait par verbe
            const segs = uniq.map((m, i) => ({t: m.t, a: i ? m.i : 0, b: uniq[i + 1] ? uniq[i + 1].i : body.length})), many = segs.map(g => ({...g, d: dates.filter(d => d.i >= g.a && d.i < g.b)}));
            if (many.filter(g => g.d.length).length > 1) { many.forEach(g => { const seg = body.slice(g.a, g.b), last = g.d[g.d.length - 1]; if (!last && !placeOf(seg)) return; add({type: g.t, date: last ? last.raw : '', lieu: placeOf(seg) || (last ? placeOf('', body.slice(last.end, g.b)) : ''), texte: cap(seg.replace(/(?:[\s,;]+(?:et|puis|and|il|elle|est|a|été|fut|se|s’est|s'est|he|she|was|on|dit|que))*[\s,;]*$/iu, ''))}); }); if (out.length) return out; }
        }
        if (!dates.length && !url && !src.cote && !uniq.length) return out;
        if (!dates.length && !url && !src.cote && !src.depot && !(uniq.length && placeOf(body)) && !['signalement', 'decoration', 'metier'].includes(uniq[0]?.t)) return out;
        const last = dates[dates.length - 1], t = uniq[0]?.t || (url && !dates.length ? 'note' : 'autre'), d = uniq[0] ? dates.find(x => x.i > uniq[0].i) || last : last;
        add({type: t, date: t === 'note' ? '' : d ? d.raw : '', lieu: t === 'note' ? '' : placeOf(body) || (d ? placeOf('', body.slice(d.end)) : ''), texte: cap(body)}); return out;
    }
    const cap = s => { s = String(s || '').trim().replace(/^[\s,;:–—-]+/, '').replace(/\s+/g, ' '); return (s[0] || '').toLocaleUpperCase('fr') + s.slice(1, 600); };
    /** la cote, la page, le dépôt et l'adresse écrits dans une phrase ; un titre seulement si on peut le dire honnêtement */
    function readBits(s) { const o = emptySrc(); o.adresse = cleanUrl(s); const t = s.replace(URLRE, ' '), d = DEPOTS.exec(t), c = COTE.exec(t), p = t.match(PAGE); if (d) o.depot = d[0].replace(/[\s,;.]+$/, '').trim(); if (c) o.cote = (c[1] || c[2]).replace(/[\s.]+$/, '').trim(); if (p && (c || d || o.adresse || /\b(?:vue|folio|page|image)\b/i.test(p[0]))) o.page = p[0].trim(); if (o.adresse && !d) { try { o.depot = new URL(o.adresse).hostname.replace(/^www\./, ''); } catch (_) {} } if (!o.titre && (o.cote || o.adresse || o.page)) o.titre = o.adresse ? 'Page citée dans la conversation' : 'Document cité dans la conversation'; return o; }
    /** les personnes de la famille nommées dans une phrase : [{i, name, rel}] */
    function peopleOf(s) {
        const out = [], push = (i, name, rel, wed = false) => { name = name.replace(/[\s.,;'’-]+$/, ''); if (name.split(/\s+/).length < 2 || out.some(o => o.name === name) || name.split(/\s+/).some(w => fold(w).replace(/\.$/, '') in MONTH && w.length > 3)) return; out.push({i, name, rel, wed}); };
        for (const m of s.matchAll(new RegExp(`(?<![\\p{L}])(${RELW})(?:\\s*(?::|,|est|nommée?|s’appelle|s'appelle|de))?\\s+${NAME}`, 'gu'))) { const nm = m[2], r = fold(m[1]); if (/\bde\s+\p{Lu}/u.test(m[0].slice(m[1].length, m[1].length + 5)) && /^(fils|fille|frere|soeur|sœur|epoux|epouse|pere|mere|mari|femme)/.test(r)) { if (/^(fils|fille)/.test(r)) { push(m.index, nm, 'père'); const rest = s.slice(m.index + m[0].length), e = new RegExp(`^[^.;]{0,40}?\\bet\\s+(?:de\\s+)?${NAME}`, 'u').exec(rest); if (e) push(m.index + m[0].length, e[1], 'mère'); } continue; } push(m.index, nm, m[1].toLowerCase().replace('soeur', 'sœur')); }
        for (const m of s.matchAll(new RegExp(`(?<![\\p{L}])(?:[ÉéEe]pous(?:e|a|é)|(?:[Mm]ariée?|[Ss]e marie|[Ss]’est mariée?|[Ss]'est mariée?)(?:[^.;]{0,60}?)\\s(?:avec|à)|[Mm]arried(?:\\s+to)?)\\s+${NAME}`, 'gu'))) push(m.index, m[1], 'conjoint', true);
        return out.sort((a, b) => a.i - b.i);
    }
    const H_RIEN = /sans resultat|rien trouve|negatif|infructueu|pas trouve|introuvable|no results|nothing found|not found/, H_PISTE = /piste|prochain|a faire|suggestion|reste a|a verifier|a chercher|pour aller plus loin|next|recommand|conseil/;
    function fromText(text) {
        const rows = [], left = [], lines = String(text).split('\n'); let who = 'autre', ia = '', ctx = {}, nMe = 0;
        const tables = findTables(lines), inT = i => tables.find(t => i >= t.from && i < t.to);
        for (let i = 0; i < lines.length; i++) {
            const tb = inT(i); if (tb) { if (i === tb.from && who !== 'moi') rows.push(...fromTable(tb)); continue; }
            let l = lines[i].trim(); if (!l || /^(```|---+|===+|\*\*\*+)/.test(l)) continue;
            const sp = speaker(l); if (sp) { who = sp.who; if (sp.name && !ia) ia = sp.name; ctx = {}; l = sp.rest.trim(); if (!l) continue; }
            if (who === 'moi') { nMe++; left.push({text: str(l, 400), why: 'moi'}); continue; }
            const p = plainMd(l).trim(), f = fold(p), head = /^#{1,6}\s/.test(l) || /^\*\*[^*]+\*\*\s*:?$/.test(l) || (/:\s*$/.test(p) && p.length < 90);
            if (head && !findDates(p).length) { ctx = H_RIEN.test(f) ? {k: 'rien'} : H_PISTE.test(f) ? {k: 'piste'} : {}; continue; } if (head) ctx = {};
            if (/^\s*(?:[-*•–]\s*)?(?:sources?|références?|liens?|webographie)\s*:/iu.test(p)) ctx = {};
            for (const s of /^\s*(?:[-*•–▪◦]|\d{1,2}[.)])\s/.test(l) ? [p] : sentences(p)) { const L = s.length < 6 ? [] : factsOf(s, ctx); if (L.length) rows.push(...L); else if (s.length > 5) left.push({text: s.slice(0, 400), why: 'date'}); }
        }
        return {rows, left, ia, who: ia || nMe ? 'ia' : '', tables: tables.length};
    }

    /** la personne dont parle un texte libre : le nom (NOM en capitales) le plus cité, hors « son frère X » ; seulement proposé */
    function guessPerson(text) {
        const s = plainMd(String(text || '').slice(0, 200000)), n = new Map(), kin = new Set(peopleOf(s).map(p => flat(p.name)));
        for (const m of s.matchAll(new RegExp(NAME, 'gu'))) { const w = m[1].replace(/[\s.,;'’-]+$/, '').split(/\s+/); while (w.length > 2 && (typeOf(w[0]) || NOTPLACE.test(w[0]))) w.shift(); let a = w.findIndex(isUp); if (a < 1 || w[a].length < 3) continue; let b = a; while (b + 1 < w.length && isUp(w[b + 1])) b++; let c = a; while (c > 1 && PART.test(w[c - 1])) c--; const name = w.slice(0, b + 1).join(' '), k = flat(name); if (kin.has(k) || /^(archives|registre|base|acte|fonds|serie|ad|am)\b/.test(k)) continue; const o = n.get(k) || {name, n: 0, i: m.index}; o.n++; n.set(k, o); }
        const best = [...n.values()].sort((x, y) => y.n - x.n || x.i - y.i)[0]; return best ? {...splitName(best.name), birth: '', death: ''} : null;
    }
    /** la description à écrire avec un fait : vide quand le texte ne dit que la date, le lieu et le type (« Né le 14 mars 1893 ») */
    function extraText(t) {
        if (!['naissance', 'bapteme', 'mariage', 'deces', 'sepulture', 'residence'].includes(t.type)) return t.texte;
        const has = new Set(flat(`${t.date} ${t.lieu} ${t.type === 'mariage' ? spouseOf(t) : ''} le la les l a au aux en de du des et il elle est s se ne nee naissance naquit bapteme baptise baptisee mariage marie mariee avec epouse epoux conjoint deces decede decedee mort morte meurt inhume inhumee inhumation sepulture enterre enterree residence habite habitait demeure demeurant adresse son sa jour mois an annee vers avant apres entre date lieu acte d`).split(' ')); const d = dateOf(t.date);
        const left = flat(t.texte).split(' ').filter(w => w && !has.has(w) && !(d && (Number(w) === d.d || Number(w) === d.m || Number(w) === d.y || MONTH[w] === d.m))); return left.length ? t.texte : '';
    }
    /** le métier seul : « Maçon à Valombre en 1913 » → « Maçon » (la date et le lieu ont leur case) */
    function jobText(t) {
        const has = new Set(flat(`${t.date} ${t.lieu} le la les l a au aux en de du des vers depuis avant apres entre et jusqu`).split(' ')), w = String(t.texte || '').replace(/^(?:(?:il|elle)\s+(?:est|était|devient|fut)\s+|(?:sa\s+|son\s+)?(?:profession|métier|occupation)\s*:?\s*(?:de\s+)?)/iu, '').split(/\s+/);
        while (w.length > 1 && flat(w[w.length - 1]).split(' ').every(x => has.has(x))) w.pop(); const s = w.join(' ').replace(/[\s,;:.–-]+$/, ''); return s ? cap(s) : t.texte;
    }
    /** la case de la fiche où écrire un fait : {tag | slug, titre, texte} (event_types ; le serveur la vérifie) */
    function eventOf(t) {
        const texte = extraText(t), f = fold(`${t.quoi || ''} ${t.texte} ${t.citation}`), one = {naissance: 'BIRT', bapteme: 'CHR', mariage: 'MARR', deces: 'DEAT', residence: 'RESI'}[t.type];
        if (one) return {tag: one, titre: '', texte}; if (t.type === 'sepulture') return {tag: /\binciner|\bcremat/.test(f) ? 'CREM' : 'BURI', titre: '', texte}; if (t.type === 'metier') return {tag: 'OCCU', titre: '', texte: jobText(t)};
        if (t.type === 'militaire') return /\bprisonnier|\bcaptur|\bstalag|\boflag/.test(f) ? {slug: 'prisonnier-de-guerre', titre: '', texte} : {tag: /\blibere|\bdemobilis|\brenvoye dans ses foyers|\bconge illimite/.test(f) ? 'MIDE' : /\bincorpor|\bengage|\bappele\b|\bmobilis|\barrive au corps/.test(f) ? 'MIIN' : 'MISE', titre: '', texte};
        if (t.type === 'blessure') return {tag: 'EVEN', titre: T('Blessure'), texte}; if (t.type === 'decoration') return {slug: 'decoration', titre: '', texte}; if (t.type === 'signalement') return {tag: 'FACT', titre: T('Signalement'), texte};
        const m = moreOf(t); return m ? {[/^[A-Z]/.test(m[0]) ? 'tag' : 'slug']: m[0], titre: '', texte} : {tag: 'EVEN', titre: t.quoi ? cap(t.quoi) : '', texte};
    }
    /** la personne d'une ligne : nom, sexe s'il est dit, naissance et décès seulement si le texte le dit (« né en… », « mort en… ») */
    const BORN = /\bnee?s?\b|\bnaissance\b|\bnaquit\b|\bborn\b|\bbirth\b|\bgeboren|\bnacid[oa]|\bnat[oa]\b|(?:^|\s)°/, DIED = /\bmorte?s?\b|\bdeced|\bdeces\b|\btuee?s?\b|\bdied\b|\bdeath\b|\bgestorben|\bmuert[oa]|\bmort[oa]\b|†/;
    function personOf(t, name = t.qui) {
        const n = splitName(name), r = relOf(t.lien), s = String(t.texte || ''), f = fold(s), a = f.search(BORN), b = f.search(DIED), D = findDates(s), out = {first: n.first, last: n.last, gender: r?.gender || '', birth: '', death: '', birth_place: '', death_place: '', outside: r?.role === 'autre' ? 1 : 0};
        const after = (i, stop) => { const d = D.find(x => x.i > i && (stop < i || x.i < stop)); return d ? dateText(d.raw) : ''; };
        if (a >= 0) out.birth = after(a, b); if (b >= 0) out.death = after(b, a);
        if (a >= 0 && b < 0) { out.birth ||= t.date; out.birth_place = t.lieu; } else if (b >= 0 && a < 0) { out.death ||= t.date; out.death_place = t.lieu; }
        return out;
    }
    const RELA = {pere: 'parent', mere: 'parent', conjoint: 'spouse', enfant: 'child', fratrie: 'fratrie', autre: 'autre'};
    const relationOf = t => RELA[relOf(t.lien)?.role] || 'autre';
    /** le fait parle de quelqu'un d'autre que la personne de l'arrivage : son nom, sinon '' */
    function aboutOther(t, k) {
        if (t.k !== 'fait' || ['personne', 'mariage'].includes(t.type) || !t.qui) return ''; const q = flat(t.qui); if (!q || /^(il|elle|lui|l ancetre|la personne|le meme|la meme|idem)$/.test(q)) return '';
        if (!k?.name) return t.qui; const w = new Set(flat(k.name).split(' ')); return q.split(' ').every(x => w.has(x)) || sameName(t.qui, k.name) ? '' : t.qui;
    }
    /** le conjoint dit par une ligne « mariage » */
    const spouseOf = t => (t.type !== 'mariage' ? '' : t.qui || peopleOf(`${t.texte}. ${t.citation}`).find(p => p.rel === 'conjoint' || p.wed)?.name || '');

    /* ═════ L'entrée : tout lire ═════ */
    /** → {how: 'json'|'tableau'|'texte'|'', ia, who, date, personne, rows, left, cut} */
    function parse(text) {
        const s = String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[\u200b\u200c\u200d\u2060]/g, '').normalize('NFC').slice(0, MAX.text), none = {how: '', ia: '', who: '', date: '', personne: null, rows: [], left: [], cut: false}; if (!s.trim()) return none;
        const j = findJson(s);
        if (j.blocks.length) { const parts = j.blocks.map(b => fromObject(Array.isArray(b) ? {trouvailles: b} : b)), rows = [], seen = new Set(); parts.forEach(p => p.rows.forEach(r => { const k = JSON.stringify([r.k, r.type, r.qui, r.date, r.lieu, r.texte, r.ou, r.citation]); if (!seen.has(k)) { seen.add(k); rows.push(r); } })); if (rows.length || parts.some(p => p.personne)) return {...none, how: 'json', ia: parts.map(p => p.ia).find(Boolean) || '', who: 'ia', date: parts.map(p => p.date).find(Boolean) || '', personne: parts.map(p => p.personne).find(Boolean) || null, rows: rows.slice(0, MAX.rows), cut: j.cut}; }
        const t = fromText(s); return {...none, personne: t.rows.length ? guessPerson(s) : null, how: t.rows.length ? (t.tables && t.rows.every(r => r.brut && / : /.test(r.brut)) ? 'tableau' : 'texte') : '', ia: t.ia, who: t.who, rows: t.rows.slice(0, MAX.rows), left: t.left};
    }

    /* ═════ Comparer à la fiche ═════ */
    const words = s => new Set(flat(s).split(' ').filter(w => w.length > 2 && !/^(les|des|une|aux|sur|dans|avec|par|pour|son|ses|est|ete|cette|the|and)$/.test(w)));
    const near = (a, b) => { const x = words(a), y = words(b); if (!x.size || !y.size) return 0; let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / Math.min(x.size, y.size); };
    const placeSame = (a, b) => { const x = flat(String(a || '').split(/[,(]/)[0]), y = flat(String(b || '').split(/[,(]/)[0]); if (!x || !y) return null; return x === y || (x.length > 4 && y.includes(x)) || (y.length > 4 && x.includes(y)); };
    const tagMatch = (t, e) => { const want = [...(TAGS[t.type] || [])]; if (t.type === 'autre' || t.type === 'note') { const m = moreOf(t); if (m) want.push(m[0]); } return want.includes(e.tag) || want.includes(e.slug); };
    const moreOf = t => { const f = fold(`${t.quoi || ''} ${t.texte || ''}`); return MORE.find(x => x[2].test(f)) || null; };
    const nameHit = (n, text) => { const w = splitName(n); return !!(w.last && flat(text).includes(flat(w.last))); };
    /** → {s: 'pareil'|'ecart'|'plus'|'nouveau', ev: l'événement de la fiche, champ: 'date'|'lieu', dit: ce que dit la fiche} */
    function compare(t, k) {
        const no = {s: 'nouveau', ev: null}; if (!k || t.k !== 'fait') return no;
        if (t.type === 'personne') {
            const l = (k.links || []).find(x => sameName(t.qui, x.name) && dateLoose(t.date, x.years)); if (l) return {s: 'pareil', ev: null, lien: l};
            const r = relOf(t.lien), p = r && ['pere', 'mere'].includes(r.role) ? (k.links || []).find(x => x.role === 'parent' && x.gender === r.gender) : null; return p ? {s: 'ecart', ev: null, champ: 'parent', lien: p, dit: p.name} : no; // un seul père, une seule mère
        }
        if (aboutOther(t, k)) return no; // le fait d'un autre : comparé à sa fiche à lui, une fois choisie
        if (['note', 'transcription'].includes(t.type)) { const x = (k.notes || []).find(n => flat(n.text || n.body || '').includes(flat(t.texte)) && flat(t.texte).length > 20); if (x) return {s: 'pareil', ev: null}; if (t.type === 'transcription') return no; }
        if (t.type === 'signalement') { const x = near(t.texte, k.physical || ''); return x > 0.85 ? {s: 'pareil', ev: null} : no; }
        const E = (k.events || []).filter(e => tagMatch(t, e)); if (!E.length) return no;
        const look = e => { const d = dateCmp(t.date, e.date), p = placeSame(t.lieu, e.place); return {d, p}; };
        let cand = E; if (t.type === 'mariage') { const w = E.filter(e => e.with && nameHit(e.with, `${t.texte} ${t.qui}`)); cand = w.length ? w : E.filter(e => !e.with || ['same', 'finer', 'coarser'].includes(dateCmp(t.date, e.date)) || !t.date); if (!cand.length) return no; }
        else if (!ONCE.includes(t.type)) { const same = E.find(e => { const {d, p} = look(e); return d !== 'apart' && (d === 'same' || d === 'none' || d === 'coarser') && (p !== false) && (near(t.texte, `${e.text} ${e.label} ${e.place}`) >= 0.6 || (d === 'same' && p === true && near(t.texte, e.text) >= 0.3)); }); return same ? {s: 'pareil', ev: same} : no; }
        const rank = {same: 0, finer: 1, coarser: 2, none: 3, apart: 4}, best = cand.map(e => ({e, ...look(e)})).sort((a, b) => rank[a.d] - rank[b.d] || (b.p === true) - (a.p === true))[0], dit = [best.e.date, best.e.place].filter(Boolean).join(', ');
        if (best.d === 'apart') return {s: 'ecart', ev: best.e, champ: 'date', dit}; if (best.p === false) return {s: 'ecart', ev: best.e, champ: 'lieu', dit};
        if (best.d === 'finer' || (best.d === 'none' && t.date && !best.e.date) || (t.lieu && !best.e.place)) return {s: 'plus', ev: best.e, champ: best.d === 'finer' || !best.e.date ? 'date' : 'lieu', dit: dit || T('rien d’écrit')};
        return {s: 'pareil', ev: best.e, dit};
    }
    function sameName(a, b) { const x = splitName(a), y = splitName(b); if (!x.last || !y.last || flat(x.last) !== flat(y.last)) return false; const f = flat(x.first).split(' ').filter(Boolean), g = flat(y.first).split(' ').filter(Boolean); return !f.length || !g.length ? false : f[0] === g[0] || f.includes(g[0]) || g.includes(f[0]); }
    const dateLoose = (d, years) => { const y = yearOf(d), z = String(years || '').match(/\d{4}/g); return !y || !z || z.some(x => Math.abs(+x - y) <= 1); };
    /** ce qui cloche, dit en clair : à relire avant de cocher */
    function doubts(t, k, now = new Date().getFullYear()) {
        const out = []; if (t.k !== 'fait') return out; const d = dateOf(t.date);
        if (d?.bad) out.push(T('Cette date n’existe pas dans le calendrier.')); if (d && d.y > now) out.push(T('Cette date est dans le futur.'));
        if (d && t.citation) { const c = String(t.citation), y = String(d.y); if (/\d/.test(c) && !c.includes(y) && !new RegExp(`(?:^|\\D)${y.slice(2)}(?:\\D|$)`).test(c) && !d.cal && !d.y2 && !/\ban\s+[ivx\d]/i.test(c)) out.push(T('La phrase recopiée ne contient pas l’année {y}.', {y})); }
        if (t.vu === 'site' && !t.source.adresse) out.push(T('Lu sur un site, mais l’adresse manque : impossible de relire.')); if (t.vu === 'image' && !t.source.cote && !t.source.titre && !t.image) out.push(T('Lu sur une image, mais on ne sait pas laquelle.'));
        if (k && d && !d.mod && t.type !== 'personne') { const b = yearOf((k.events || []).find(e => e.tag === 'BIRT')?.date), m = yearOf((k.events || []).find(e => e.tag === 'DEAT')?.date); if (b && d.y < b && !['naissance', 'image', 'note', 'lieu', 'transcription', 'bapteme'].includes(t.type)) out.push(T('Avant sa naissance ({y}).', {y: b})); if (m && d.y > m && !['deces', 'sepulture', 'image', 'note', 'lieu', 'decoration', 'transcription'].includes(t.type)) out.push(T('Après son décès ({y}).', {y: m})); }
        return out;
    }
    /** une personne peut-être vivante : dit par la réponse, ou née il y a moins de 110 ans sans décès connu */
    function maybeAlive(t, now = new Date().getFullYear()) { if (t.vivant) return true; if (t.type !== 'personne') return false; const y = yearOf(t.date); return !!(y && now - y < 110 && !/\b(mort|morte|deced|deces|died|tue|\+|†)/.test(fold(`${t.texte} ${t.citation}`))); }

    /* ═════ L'état d'une ligne, et où elle ira ═════ */
    const hasSource = t => !!(t.vu && t.vu !== 'deduit' && t.source && (t.source.titre || t.source.cote || t.source.adresse));
    const weak = t => t.k === 'fait' && (t.vu === 'deduit' || !t.vu);
    const kindOf = t => (t.k === 'rien' ? 'rien' : t.k === 'piste' ? 'piste' : weak(t) ? 'doute' : t.type === 'personne' ? 'gens' : t.type === 'image' ? 'image' : 'faits');
    /** [classe, mots] ; t.cmp vient de compare(), t.ress = les fiches qui ressemblent */
    function state(t) {
        if (t.fait) return ['d', T('déjà rangé')]; if (t.k === 'rien') return ['r', T('cherché, rien trouvé')]; if (t.k === 'piste') return ['p', T('piste')]; if (maybeAlive(t)) return ['s', T('🔒 peut-être vivante')];
        if (t.cmp?.s === 'pareil') return ['d', t.type === 'personne' ? T('déjà dans sa famille') : T('déjà sur la fiche')]; if (t.cmp?.s === 'ecart') return ['c', T('⚠ pas pareil')]; if (t.vu === 'deduit') return ['s', T('sans preuve')]; if (!t.vu) return ['s', T('origine à dire')];
        if (t.cmp?.s === 'plus') return ['c', T('plus précis')]; if (t.type === 'personne' && t.ress?.length) return ['p', T('une fiche ressemble')]; return ['n', T('nouveau')];
    }
    const locked = t => !!t.fait || t.cmp?.s === 'pareil';
    /** cochée au départ ? jamais une ligne déjà là, une personne peut-être vivante, une ligne sans preuve, ni ce qui changerait un fait de la fiche */
    function checked(t, S = DEF) { if (locked(t) || maybeAlive(t) || !S.ty[kindOf(t)] || S.co === 'rien') return false; if (t.k !== 'fait') return true; if (t.cmp?.s === 'plus') return false; if (S.co === 'tout') return true; return hasSource(t); }
    /** la réponse proposée quand la fiche dit autre chose, ou qu'une fiche ressemble */
    function choice(t, S = DEF) { if (t.cmp?.champ === 'parent') return 'mine'; if (t.cmp?.s === 'ecart') return S.df === 'mine' ? 'mine' : 'both'; if (t.cmp?.s === 'plus') return S.df === 'mine' ? 'mine' : 'new'; if (t.type === 'personne' && t.k === 'fait') return t.ress?.length ? '' : 'creer'; return ''; }
    /** où ira la ligne : 'rien' · 'piste' · 'fiche' · 'enq' · 'deux' · 'note' · 'panier' (t.dest : choisi à la main ; une ligne sans preuve n'entre sur la fiche que si on le dit) */
    function destOf(t, S = DEF) { if (t.dest) return t.dest; if (t.k === 'rien') return 'rien'; if (t.k === 'piste' || weak(t)) return 'piste'; return S.ou; }

    /** la personne d'à côté dont parle la ligne : {role: 'personne'|'conjoint'|'autre', name, lien} ; null s'il n'y en a pas, ou si c'est déjà un conjoint connu (.lien : sa fiche) */
    function sideOf(t, k) {
        if (t.k !== 'fait') return null; if (t.type === 'personne') return t.qui ? {role: 'personne', name: t.qui, lien: null} : null;
        if (t.type === 'mariage') { const n = spouseOf(t); if (!n) return null; const sp = (k?.links || []).filter(x => x.role === 'conjoint' || /^(époux|épouse|conjoint)/.test(x.rel || '')); return {role: 'conjoint', name: n, lien: sp.find(x => sameName(n, x.name)) || null}; }
        const o = aboutOther(t, k); return o ? {role: 'autre', name: o, lien: (k?.links || []).find(x => sameName(o, x.name)) || null} : null;
    }
    /** ce qu'on demande au serveur pour une ligne cochée (lib/trouvailles.php, trv_file). Choix de l'écran : t.dest, t.choix, t.gens {how: 'fiche'|'creer'|'sans'|'main', id}, t.pid, t.medias */
    function askOf(t, S = DEF, k = null) {
        const a = {go: true, dest: destOf(t, S), titre: t.k === 'fait' ? T(TYPES[t.type][1]) : '', medias: t.medias || []}; if (t.pid) a.pid = t.pid; if (t.k !== 'fait') return a;
        const g = t.gens || {}, side = sideOf(t, k), pick = t.choix || choice(t, S); if (['ecart', 'plus'].includes(t.cmp?.s)) a.choix = pick;
        if (t.type === 'personne') { a.person = personOf(t); a.relation = relationOf(t); if (t.cmp?.champ === 'parent') { if (pick === 'lui') a.rel = t.cmp.lien.id; else { a.dest = 'note'; a.titre = T('Un autre nom : {lien}', {lien: t.lien}); } } else if (g.how === 'fiche') a.rel = g.id; return a; }
        a.event = eventOf(t);
        if (t.type === 'mariage' && side) { if (side.lien) a.rel = side.lien.id; else { a.person = personOf({lien: '', texte: '', date: '', lieu: ''}, side.name); if (g.how === 'fiche') a.rel = g.id; else if (g.how === 'sans') a.seul = true; else a.relneuf = true; } }
        else if (side && g.how !== 'main') { if (g.how === 'fiche') a.pid = g.id; else if (side.lien && g.how !== 'creer') a.pid = side.lien.id; else { a.neuf = true; a.person = personOf({lien: t.lien, texte: '', date: '', lieu: ''}, side.name); if (t.lien) a.relation = relationOf(t); } }
        return a;
    }

    /* ═════ Les images ═════ */
    const bare = n => flat(String(n || '').replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '')).replace(/ /g, '');
    /** [{name, rows: [indices], why: 'nom'|'page'|'cote'|''}] */
    function matchImages(names, rows) {
        return names.map(name => {
            const b = bare(name), nums = (String(name).replace(/\.[a-z0-9]{2,5}$/i, '').match(/\d+/g) || []).map(Number), usable = rows.map((t, i) => [t, i]).filter(([t]) => t.k === 'fait' && !t.fait);
            let L = usable.filter(([t]) => t.image && bare(t.image) === b); if (L.length) return {name, rows: L.map(x => x[1]), why: 'nom'};
            if (b.length >= 6) { L = usable.filter(([t]) => t.image && bare(t.image).length >= 6 && (bare(t.image).includes(b) || b.includes(bare(t.image)))); if (L.length) return {name, rows: L.map(x => x[1]), why: 'nom'}; }
            L = usable.filter(([t]) => t.source.cote && flat(t.source.cote).replace(/ /g, '').length >= 4 && b.includes(flat(t.source.cote).replace(/ /g, ''))); const cote = L.length ? L : null;
            const pages = t => (String(t.source.page || '').match(/\d+/g) || []).slice(0, 1).map(Number); const P = (cote || usable).filter(([t]) => !t.image && pages(t).some(n => nums.includes(n) && (n > 9 || nums.length === 1))); if (P.length) return {name, rows: P.map(x => x[1]), why: 'page'};
            return cote ? {name, rows: cote.map(x => x[1]), why: 'cote'} : {name, rows: [], why: ''};
        });
    }

    /* ═════ ⚖️ Comparer deux réponses ═════ */
    /** A et B : deux .parse() ; → {rows, both, one, against} : une ligne par fait, avec .avis ('deux' | 'seul' | 'contredit'), .par (qui le dit), .autre (la version de l'autre) */
    function cross(A, B, nameA = '', nameB = '') {
        const used = new Set(), out = [], na = nameA || A.ia || 'IA 1', nb = nameB || B.ia || 'IA 2';
        const like = (a, b) => { if (a.k !== b.k) return 0; if (a.k !== 'fait') return near(`${a.texte} ${a.ou}`, `${b.texte} ${b.ou}`) >= 0.7 ? 1 : 0; if (a.type === 'personne' || b.type === 'personne') return a.type === b.type && (sameName(a.qui, b.qui) || flat(a.qui) === flat(b.qui)) ? 1 : 0; if (a.type !== b.type) return 0; const d = dateCmp(a.date, b.date); if (ONCE.includes(a.type)) return d === 'apart' || placeSame(a.lieu, b.lieu) === false ? -1 : 1; if (d === 'apart') return 0; return near(a.texte, b.texte) >= 0.5 || (d === 'same' && a.type !== 'autre') ? 1 : 0; };
        A.rows.forEach(a => { let hit = -1, how = 0; B.rows.forEach((b, j) => { if (used.has(j) || how === 1) return; const l = like(a, b); if (l) { hit = j; how = l; } }); const r = JSON.parse(JSON.stringify(a)); r.par = [na]; if (hit < 0) r.avis = 'seul'; else { used.add(hit); const b = B.rows[hit]; r.autre = JSON.parse(JSON.stringify(b)); r.autre.par = nb; if (how === 1) { r.avis = 'deux'; r.par.push(nb); if (!hasSource(r) && hasSource(b)) { r.vu = b.vu; r.source = {...b.source}; r.citation ||= b.citation; } else if (!r.citation) r.citation = b.citation; if (dateCmp(b.date, r.date) === 'finer' || !r.date) r.date = b.date; r.lieu ||= b.lieu; r.image ||= b.image; } else r.avis = 'contredit'; } out.push(r); if (r.avis === 'contredit') out.push({...JSON.parse(JSON.stringify(B.rows[hit])), avis: 'contredit', par: [nb], autre: {...a, par: na}}); });
        B.rows.forEach((b, j) => { if (!used.has(j)) out.push({...JSON.parse(JSON.stringify(b)), avis: 'seul', par: [nb]}); });
        return {rows: out, both: out.filter(r => r.avis === 'deux').length, one: out.filter(r => r.avis === 'seul').length, against: out.filter(r => r.avis === 'contredit').length / 2};
    }
    const srcText = s => [s?.titre, s?.auteur, s?.depot, s?.cote, s?.page].filter(Boolean).join(', ');
    const links = rows => { const m = new Map(); rows.forEach((t, i) => { const u = t.source?.adresse; if (u) m.set(u, [...(m.get(u) || []), i]); }); return [...m].map(([url, r]) => ({url, rows: r})); };
    /** la marque : celle du réglage, avec l'icône de qui l'a trouvé quand ce n'est pas une IA */
    const markText = (S, who) => { const m = String(S.mk || '').trim() || '🤖 à vérifier'; return who && who !== 'ia' && WHO[who] ? m.replace(/^🤖\s*/u, `${WHO[who][0]} `) : m; };

    /* ═════ L'exemple (tout est inventé) ═════ */
    const REG = {titre: 'Registre matricule, classe 1913, n° 1204', depot: 'Archives départementales', cote: '1 R 2145', page: 'vue 312', adresse: ''};
    const EXAMPLE = {format: 'lcnda-trouvailles', version: 1, ia: 'Claude', date: '2026-12-23', personne: {nom: 'MAZAUD', prenom: 'Léon', naissance: '1893', deces: '1958'}, trouvailles: [
        {type: 'militaire', date: '27 novembre 1913', texte: 'Incorporé au 138e régiment d’infanterie, soldat de 2e classe', vu: 'image', citation: 'Incorporé au 138e rég. d’inf. à compter du 27 novembre 1913. Arrivé au corps et soldat de 2e classe le dit jour.', source: REG, image: 'matricule.jpg'},
        {type: 'naissance', date: '14 mars 1893', lieu: 'Valombre-le-Haut', texte: 'Né le 14 mars 1893', vu: 'image', citation: 'Né le 14 mars 1893 à Valombre-le-Haut', source: REG, image: 'matricule.jpg'},
        {type: 'blessure', date: '9 septembre 1916', texte: 'Blessé au bras gauche par un éclat d’obus', vu: 'image', citation: 'Blessé le 9-9-16, plaie bras gauche par éclat d’obus.', source: REG, image: 'matricule.jpg'},
        {type: 'signalement', texte: '1 m 64, yeux bleus, cheveux châtains', vu: 'image', citation: 'Cheveux châtains, yeux bleus, taille 1 m 64', source: REG, image: 'matricule.jpg'},
        {type: 'residence', date: '1920', lieu: 'Limoges', texte: 'Habite route d’Aixe', vu: 'image', citation: '10 février 1920 : Limoges, route d’Aixe', source: REG, image: 'matricule.jpg'},
        {type: 'personne', qui: 'Marcel MAZAUD', lien: 'frère', date: '1896', lieu: 'Valombre-le-Haut', texte: 'Marcel MAZAUD, son frère, né en 1896', vu: 'site', citation: 'Mazaud Marcel, 1896, fils', source: {titre: 'Recensement de 1901, Valombre-le-Haut', depot: 'Archives départementales', cote: '6 M 88', page: 'vue 14', adresse: 'https://archives.example.org/recensement/14'}},
        {type: 'mariage', date: '8 février 1919', lieu: 'Valombre-le-Haut', texte: 'Marié avec Jeanne DURAND', vu: 'site', citation: '', source: {titre: 'Mariages 1919, n° 4', depot: 'Mairie', cote: '', page: 'acte 4', adresse: ''}},
        {type: 'image', date: 'vers 1913', texte: 'La caserne du régiment, carte postale', vu: 'site', source: {titre: 'Carte postale ancienne', depot: '', cote: '', page: '', adresse: 'https://cartes.example.org/caserne'}, image: 'caserne.jpg'},
        {type: 'decoration', texte: 'Aurait reçu la croix de guerre', vu: 'deduit', source: {}}],
    sans_resultat: [{ou: 'Base des morts pour la France', cherche: 'Léon MAZAUD, né en 1893', periode: '1914-1918'}, {ou: 'Base Léonore (Légion d’honneur)', cherche: 'MAZAUD Léon', periode: ''}],
    pistes: [{texte: 'Lire le journal de son régiment autour du 9 septembre 1916', ou: 'Mémoire des hommes'}, {texte: 'Demander sa fiche de soldat blessé', ou: 'Archives médicales et hospitalières des armées, à Limoges'}]};
    const EXAMPLE_TEXT = `Moi : Retrouve le régiment de Léon MAZAUD, né en 1893.
Claude : Sur le registre que tu m’as envoyé (1 R 2145, vue 312), je lis qu’il est incorporé au 138e régiment d’infanterie le 27 novembre 1913.
Plus bas, il est blessé le 9 septembre 1916 au bras gauche.
Moi : Et après la guerre ?
Claude : En 1920, il habite à Limoges, route d’Aixe. Je suppose qu’il a reçu la croix de guerre, mais je n’ai pas de preuve.
Voici un recensement utile : https://archives.example.org/recensement/14 (Valombre-le-Haut, 1901).`;
    /** la fiche inventée de l'exemple, pour montrer la comparaison */
    const EXAMPLE_KNOWN = {id: 0, name: 'Léon MAZAUD', years: '1893–1958', events: [{id: 1, tag: 'BIRT', slug: 'birth', label: 'Naissance', date: '4 mars 1893', place: 'Valombre-le-Haut', text: ''}, {id: 2, tag: 'MARR', slug: 'marriage', label: 'Mariage', date: '8 février 1919', place: 'Valombre-le-Haut', text: '', with: 'Jeanne DURAND'}, {id: 3, tag: 'DEAT', slug: 'death', label: 'Décès', date: '2 octobre 1958', place: 'Limoges', text: ''}], links: [{rel: 'épouse', name: 'Jeanne DURAND', years: ''}], people: {'marcel mazaud': [{id: 0, name: 'Marcel MAZAUD', years: '1896–1971'}]}};

    return {TYPES, VU, WHO, KINDS, DEF, LANGS, TAGS, ONCE, MORE, MAX, cleanSettings, consigne, resume, parse, findJson, loose, findTables, fromText, factsOf, readSource, sentences, peopleOf, placeOf, findDates, dateOf, dateText, dateCmp, yearOf, splitName, relOf, typeOf, vuOf, cleanUrl, fold, flat, near, sameName, placeSame, moreOf,
        compare, doubts, maybeAlive, hasSource, weak, kindOf, state, locked, checked, choice, destOf, matchImages, cross, srcText, links, markText, guessPerson, extraText, spouseOf, jobText, eventOf, personOf, relationOf, aboutOther, sideOf, askOf, EXAMPLE, EXAMPLE_TEXT, EXAMPLE_KNOWN, str, long};
});
