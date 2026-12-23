/* LCNDA — 📊 Diagrammes, onglet « Depuis l'app » : les options communes à tous les types, mêmes champs dans le même ordre :
 *   ce qu'on compte · le groupe de personnes (menu de choix) · la période (dates C4) · le regroupement · les séries ·
 *   le tri · les N premiers (C3) · « Autres » · « Inconnu » · l'unité (nombre, %, moyenne, médiane) · « Tenir à jour ».
 * Chaque type ne montre que ce qui a un sens pour lui. Serveur : lib/diagram_options.php (groupe, période : paramètres dg_*),
 * lib/diagram_appcount.php (« 🧮 Compter dans ma base », api diagram_app_count).
 *  - DGO.html(q, cfg) / DGO.bind(box, {cfg, onChange}) / DGO.read(box) / DGO.check(box) : le bloc d'options ;
 *  - DGO.params(q) : les paramètres d'API ; DGO.extra(spec) : les dg_* du bloc ouvert (ou ceux gardés dans spec.__dg) ;
 *  - DGO.summary(q, cfg) : la phrase au-dessus de l'aperçu ; DGO.post(paires, q) : tri, N premiers, Autres, Inconnu, % ;
 *  - DGO.count(q) → réponse du serveur ; DGO.toSpec(spec, réponse, nom) → le tableau du diagramme ;
 *  - DGO.adopt(panneau, type) : le bloc ajouté au panneau propre d'un type (cartes, frises, familles…).
 * Les diagrammes déjà enregistrés ne changent pas : sans option, rien n'est envoyé de plus.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const PK = () => window.LCNDA_PICKER;
    const R = () => ext.diagramRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const startId = () => Number(A()?.state?.bootstrap?.startPersonId) || 0;
    const FAQ = 'Diagrammes : que veulent dire les options de « Depuis l’app → Graphique » ?';

    /* ─── Les choix ─── */
    const WHAT = [['persons', 'Personnes'], ['births', 'Naissances (ou baptêmes)'], ['baptisms', 'Baptêmes'], ['marriages', 'Mariages'], ['deaths', 'Décès (ou sépultures)'], ['burials', 'Sépultures'],
        ['events', 'Tous les événements'], ['families', 'Familles (couples)'], ['places', 'Lieux'], ['media', 'Médias']];
    const WHAT_SUM = {persons: 'Personnes', births: 'Naissances', baptisms: 'Baptêmes', marriages: 'Mariages', deaths: 'Décès', burials: 'Sépultures', events: 'Événements', families: 'Familles', places: 'Lieux', media: 'Médias'};
    /* ─── Le catalogue « Ce qu'on compte » : le même pour tous les diagrammes, cartes comprises (serveur : DAC_MEASURES de
     * lib/diagram_appcount.php). [clé, nom, groupe, unité (count, sum, avg, median, share), il faut (person, gen, surname, firstname,
     * trade, sector), regroupements (person, event, family, place), où (b naissance, d décès, m mariage, e événement, l lieu de vie)] ─── */
    const MG = [['persons', 'Personnes'], ['events', 'Événements'], ['moves', 'Mouvements'], ['families', 'Familles'], ['ages', 'Âges et chiffres'], ['research', 'Ma recherche'], ['trades', 'Métiers']];
    const MESURES = [
        ['persons', 'Personnes', 'persons', 'count', '', 'person', 'b'], ['p_death', 'Personnes, à leur lieu de décès', 'persons', 'count', '', 'person', 'd'],
        ['p_life', 'Personnes, à leur lieu de vie', 'persons', 'count', '', 'person', 'l'], ['p_men', 'Hommes', 'persons', 'count', '', 'person', 'b'], ['p_women', 'Femmes', 'persons', 'count', '', 'person', 'b'],
        ['p_infant', 'Enfants morts avant 5 ans', 'persons', 'count', '', 'person', 'd'], ['p_cent', 'Centenaires (100 ans et plus)', 'persons', 'count', '', 'person', 'd'],
        ['p_anc', 'Mes ancêtres seulement', 'persons', 'count', 'person', 'person', 'b'], ['p_pat', 'Mes ancêtres côté père', 'persons', 'count', 'person', 'person', 'b'], ['p_mat', 'Mes ancêtres côté mère', 'persons', 'count', 'person', 'person', 'b'],
        ['p_desc', 'Les descendants de…', 'persons', 'count', 'person', 'person', 'b'], ['p_gen', 'Une génération de mes ancêtres', 'persons', 'count', 'gen', 'person', 'b'],
        ['p_surname', 'Un nom de famille', 'persons', 'count', 'surname', 'person', 'b'], ['p_first', 'Un prénom', 'persons', 'count', 'firstname', 'person', 'b'],
        ['births', 'Naissances (ou baptêmes)', 'events', 'count', '', 'person', 'b'], ['baptisms', 'Baptêmes', 'events', 'count', '', 'event', 'e'], ['deaths', 'Décès (ou sépultures)', 'events', 'count', '', 'person', 'd'],
        ['burials', 'Sépultures', 'events', 'count', '', 'event', 'e'], ['marriages', 'Mariages', 'events', 'count', '', 'family', 'm'], ['ev_marc', 'Contrats de mariage', 'events', 'count', '', 'event', 'e'],
        ['ev_div', 'Divorces', 'events', 'count', '', 'event', 'e'], ['ev_resi', 'Résidences', 'events', 'count', '', 'event', 'e'], ['ev_cens', 'Recensements', 'events', 'count', '', 'event', 'e'],
        ['ev_occu', 'Professions (événement métier)', 'events', 'count', '', 'event', 'e'], ['ev_milt', 'Service militaire', 'events', 'count', '', 'event', 'e'], ['ev_emig', 'Émigrations', 'events', 'count', '', 'event', 'e'],
        ['ev_immi', 'Immigrations', 'events', 'count', '', 'event', 'e'], ['ev_natu', 'Naturalisations', 'events', 'count', '', 'event', 'e'], ['ev_will', 'Testaments et successions', 'events', 'count', '', 'event', 'e'],
        ['events', 'Tous les événements', 'events', 'count', '', 'event', 'e'],
        ['mv_dep', 'Départs (né ici, mort ailleurs)', 'moves', 'count', '', 'person', 'b'], ['mv_arr', 'Arrivées (mort ici, né ailleurs)', 'moves', 'count', '', 'person', 'd'],
        ['mv_stay', 'Restés (né et mort au même lieu)', 'moves', 'count', '', 'person', 'b'], ['mv_net', 'Solde : arrivées − départs', 'moves', 'sum', '', 'place', 'l'],
        ['fam_couples', 'Couples mariés ici', 'families', 'count', '', 'family', 'm'], ['families', 'Familles (couples)', 'families', 'count', '', 'family', 'm'],
        ['fam_kids', 'Enfants par couple (moyenne)', 'families', 'avg', '', 'family', 'm'], ['fam_mixed', 'Mariages entre deux villages différents', 'families', 'count', '', 'family', 'm'],
        ['age_death', 'Âge moyen au décès', 'ages', 'avg', '', 'person', 'd'], ['age_death_med', 'Âge médian au décès', 'ages', 'median', '', 'person', 'd'],
        ['age_marr1', 'Âge au premier mariage (moyenne)', 'ages', 'avg', '', 'person', 'm'], ['age_gap', 'Écart d’âge entre époux (moyenne)', 'ages', 'avg', '', 'family', 'm'],
        ['kids_woman', 'Enfants par femme (moyenne)', 'ages', 'avg', '', 'person', 'b'], ['signed', 'Part qui savait signer', 'ages', 'share', '', 'person', 'e'],
        ['r_sources', 'Sources (citations)', 'research', 'count', '', 'person', 'e'], ['r_transcribed', 'Actes transcrits', 'research', 'count', '', 'person', 'e'],
        ['r_media', 'Médias et photos rattachés', 'research', 'count', '', 'person', 'e'], ['r_nosource', 'Personnes sans source', 'research', 'count', '', 'person', 'b'],
        ['r_registers', 'Lieux vus dans « Registres consultés »', 'research', 'count', '', 'place', 'l'], ['r_proof', 'Preuves et hypothèses', 'research', 'count', '', 'person', 'e'],
        ['places', 'Lieux', 'research', 'count', '', 'place', 'l'], ['media', 'Médias', 'research', 'count', '', 'event', 'e'],
        ['tr_sector', 'Métiers d’un secteur', 'trades', 'count', 'sector', 'person', 'e'], ['tr_one', 'Un métier', 'trades', 'count', 'trade', 'person', 'e']];
    const MBY = new Map(MESURES.map(m => [m[0], m]));
    const OLD_WHAT = new Set(['persons', 'births', 'baptisms', 'marriages', 'deaths', 'burials', 'events', 'families', 'places', 'media']); // comptés par l'ancien moteur (sans filtre « vivant »)
    const isMeasure = k => typeof k === 'string' && ((MBY.has(k) && !OLD_WHAT.has(k)) || /^type:\d{1,9}$/.test(k));
    const UNIT_OF = k => (MBY.get(k)?.[3]) || 'count';
    const NEED_OF = k => (MBY.get(k)?.[4]) || '';
    /** les choix qui dépendent de la base (sortes d'événements, noms, prénoms, métiers, secteurs) : lus une fois (api diagram_app_count&meta=1) */
    let META = null, metaP = null;
    const loadMeta = () => META ? Promise.resolve(META) : (metaP ||= Promise.resolve(A()?.api?.('diagram_app_count', {meta: 1})).then(m => { META = m && !m.error ? m : {types: [], surnames: [], firstnames: [], trades: [], sectors: []}; return META; }).catch(() => { metaP = null; return null; }));
    const mLabel = k => { if (MBY.has(k)) return i18n(MBY.get(k)[1]); const t = (META?.types || []).find(x => x.k === k); if (t) return t.label; const sv = savedGet(String(k).replace(/^saved:/, '')); return sv ? sv.name : String(k || ''); };
    /** les mesures rangées par groupe : [[nom du groupe, [[clé, nom]]]] ; units : les unités que le dessin sait montrer ; first : les choix propres au dessin (le conseillé en tête) */
    function mGroups({units = null, first = null, saved = true, only = null} = {}) {
        const ok = m => (!units || units.includes(m[3])) && (!only || only(m));
        const out = [];
        if (first?.length) out.push([i18n('Conseillé pour ce dessin'), first.map(([k, l]) => [k, i18n(l)])]);
        MG.forEach(([g, gl]) => { const items = MESURES.filter(m => m[2] === g && ok(m)).map(m => [m[0], i18n(m[1])]);
            if (g === 'events' && (!units || units.includes('count'))) (META?.types || []).forEach(t => items.splice(items.length - 1, 0, [t.k, `${t.label} ${i18n('(sorte de ma base)')}`]));
            if (items.length) out.push([i18n(gl), items]); });
        const sv = saved ? savedList().filter(x => !units || units.includes(UNIT_OF(x.q?.what))) : [];
        if (sv.length) out.push([i18n('Mes données enregistrées'), sv.map(x => ['saved:' + x.id, '💾 ' + x.name])]);
        return out;
    }
    const groupsHtml = (groups, cur) => groups.map(([g, items]) => `<optgroup label="${esc(g)}">${items.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</optgroup>`).join('');
    const byFor = what => { const m = MBY.get(what); if (!m || !isMeasure(what)) return BY[what] || PERSON_BY;
        return m[5] === 'event' ? ['type', ...PERSON_BY] : m[5] === 'family' ? BY.families : m[5] === 'place' ? ['county', 'commune', 'state', 'country', 'century', 'decade', 'year', 'none'] : PERSON_BY; };
    const sumOf = what => WHAT_SUM[what] || mLabel(what);

    /* ─── 💾 Mes données enregistrées (réglage « genealogie-diagram-mesures », gardé avec les réglages du site) ─── */
    const SKEY = 'genealogie-diagram-mesures';
    const SAVED_KEYS = ['what', 'rules', 'match', 'pop', 'root', 'gens', 'label', 'list', 'search', 'ids', 'from', 'to', 'more', 'cert', 'mval', 'unit', 'value', 'distinct'];
    function savedList() { try { const j = JSON.parse(localStorage.getItem(SKEY) || 'null'); return (Array.isArray(j?.list) ? j.list : []).filter(x => x && x.id && x.name && x.q).slice(0, 80); } catch (_) { return []; } }
    function savedWrite(list) { try { localStorage.setItem(SKEY, JSON.stringify({v: 1, list: list.slice(0, 80)})); return true; } catch (_) { return false; } }
    const savedGet = id => savedList().find(x => x.id === id) || null;
    function savedAdd(name, q) { const n = norm(q), keep = {}; SAVED_KEYS.forEach(k => { if (n[k] !== undefined && n[k] !== DEF[k] && !(Array.isArray(n[k]) && !n[k].length)) keep[k] = n[k]; }); keep.what = n.what;
        const it = {id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name).trim().slice(0, 60), q: keep}; const list = savedList(); list.push(it); savedWrite(list); return it; }
    function savedRename(id, name) { const list = savedList(), it = list.find(x => x.id === id); if (!it) return false; it.name = String(name).trim().slice(0, 60) || it.name; return savedWrite(list); }
    function savedDelete(id, onUndo = null) { const list = savedList(), i = list.findIndex(x => x.id === id); if (i < 0) return null; const [gone] = list.splice(i, 1); savedWrite(list);
        A()?.toast?.(i18n('« {n} » supprimé.', {n: gone.name}), '', {kind: 'undo', action: {label: '↶ ' + i18n('Annuler'), run: () => { const back = savedList(); back.splice(Math.min(i, back.length), 0, gone); savedWrite(back); onUndo?.(); }}});
        return gone; }

    /* ─── Plusieurs données combinées : des séries en plus, et des calculs (A ÷ B, A − B, ‰, %, moyenne mobile, cumul) ─── */
    const OPS = [['div', 'A ÷ B (un taux)'], ['pct', 'Part de A dans B (%)'], ['per1000', 'A ÷ B × 1 000 (‰)'], ['sub', 'A − B (un solde)'], ['add', 'A + B'], ['movavg', 'Moyenne mobile de A (3 valeurs)'], ['cumul', 'Cumul de A']];
    const OP_SIGN = {div: '÷', pct: '÷', per1000: '÷', sub: '−', add: '+'};
    const NO_FIG = 'pas de chiffre';
    const letter = i => String.fromCharCode(65 + i); // A, B, C…
    /** le nom d'une série calculée : « Décès ÷ Naissances », « Décès ÷ Naissances × 1 000 », « Moyenne mobile de Décès » */
    function calcName(c, names) { const a = names[c.a] ?? letter(c.a), b = names[c.b] ?? letter(c.b);
        switch (c.op) { case 'movavg': return i18n('Moyenne mobile de {a}', {a}); case 'cumul': return i18n('Cumul de {a}', {a}); case 'per1000': return `${a} ÷ ${b} × 1 000`; case 'pct': return i18n('Part de {a} dans {b} (%)', {a, b}); default: return `${a} ${OP_SIGN[c.op] || '÷'} ${b}`; } }
    /** les séries (la première, puis chaque donnée en plus) → une ligne par catégorie, une valeur par série (null = « pas de chiffre ») */
    function combine(results, more = [], names = []) {
        const labels = [], seen = new Set();
        results.forEach(r => (r?.rows || []).forEach(x => { if (!seen.has(x.label)) { seen.add(x.label); labels.push(x.label); } }));
        const num = v => (v === null || v === undefined || v === '' ? null : Number(v));
        const timeish = labels.length > 1 && labels.every(l => /^-?\d/.test(l) || /siècle|s\.$/.test(l));
        if (timeish) { const n = l => parseFloat(String(l).replace(/[^\d.-]/g, '')); labels.sort((a, b) => n(a) - n(b) || (/e s\.$/.test(a) && /e s\.$/.test(b) ? 0 : 0)); }
        if (labels.every(l => /e s\.$/.test(l))) { const R = {I: 1, V: 5, X: 10}; const rn = l => { let t = 0, p = 0; [...l.replace(/e s\.$/, '')].reverse().forEach(ch => { const v = R[ch] || 0; t += v < p ? -v : v; p = Math.max(p, v); }); return t; }; labels.sort((a, b) => rn(a) - rn(b)); }
        const cols = []; let bi = 0; // bi : l'indice de la prochaine réponse du serveur
        const base = r => labels.map(l => { const x = (r?.rows || []).find(y => y.label === l); return x ? num(x.value) : 0; });
        cols.push(base(results[bi++]));
        const series = [names[0] || ''];
        more.forEach((m, i) => {
            if (!m.op) { cols.push(base(results[bi++])); series.push(m.label || names[i + 1] || ''); return; }
            const A0 = cols[m.a] || [], B0 = cols[m.b] || [];
            const v = labels.map((_, j) => { const a = A0[j], b = B0[j];
                switch (m.op) {
                    case 'div': case 'pct': case 'per1000': if (a === null || b === null || !b) return null; return Math.round(a / b * (m.op === 'pct' ? 100 : m.op === 'per1000' ? 1000 : 1) * 1000) / 1000;
                    case 'sub': return a === null || b === null ? null : a - b;
                    case 'add': return a === null || b === null ? null : a + b;
                    case 'movavg': { const w = A0.slice(Math.max(0, j - 1), j + 2).filter(x => x !== null); return w.length ? Math.round(w.reduce((t, x) => t + x, 0) / w.length * 100) / 100 : null; }
                    case 'cumul': return A0.slice(0, j + 1).reduce((t, x) => t + (x || 0), 0);
                } return null; });
            cols.push(v); series.push(m.label || calcName(m, series));
        });
        return {rows: labels.map((l, j) => ({label: l, value: cols[0][j], values: cols.map(c => c[j]), nd: cols.map(c => c[j] === null)})), series, multi: true};
    }

    const BY_LABEL = {none: 'Rien (un seul total)', last_name: 'Nom de famille', first_name: 'Prénom', sex: 'Sexe', occupation: 'Métier', generation: 'Génération', commune: 'Commune', county: 'Département', state: 'Région', country: 'Pays',
        century: 'Siècle', decade: 'Décennie', year: 'Année', month: 'Mois', age5: 'Âge (par 5 ans)', age10: 'Âge (par 10 ans)', kids: 'Nombre d’enfants', marr_age5: 'Âge au mariage (par 5 ans)', child_age5: 'Âge au premier enfant (par 5 ans)', unions: 'Nombre d’unions', branch: 'Branche (côté père, côté mère)', living: 'En vie ou décédé', sourced: 'Avec ou sans source', cause: 'Cause du décès', type: 'Sorte d’événement', mtype: 'Sorte de média'};
    const BY_SUM = {none: '', last_name: 'par nom', first_name: 'par prénom', sex: 'par sexe', occupation: 'par métier', generation: 'par génération', commune: 'par commune', county: 'par département', state: 'par région', country: 'par pays',
        century: 'par siècle', decade: 'par décennie', year: 'par année', month: 'par mois', age5: 'par âge (5 ans)', age10: 'par âge (10 ans)', kids: 'par nombre d’enfants', marr_age5: 'par âge au mariage', child_age5: 'par âge au premier enfant', unions: 'par nombre d’unions', branch: 'par branche', living: 'en vie ou décédés', sourced: 'avec ou sans source', cause: 'par cause', type: 'par sorte d’événement', mtype: 'par sorte de média'};
    const PERSON_BY = ['last_name', 'first_name', 'sex', 'occupation', 'generation', 'commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'month', 'age5', 'age10', 'kids', 'marr_age5', 'child_age5', 'unions', 'branch', 'living', 'sourced', 'none'];
    const BY = {persons: PERSON_BY, births: PERSON_BY, baptisms: PERSON_BY, burials: PERSON_BY, deaths: [...PERSON_BY.slice(0, -1), 'cause', 'none'], events: ['type', ...PERSON_BY],
        marriages: ['last_name', 'commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'month', 'kids', 'none'], families: ['last_name', 'commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'month', 'kids', 'none'],
        places: ['county', 'state', 'country', 'none'], media: ['mtype', 'last_name', 'century', 'decade', 'year', 'none']};
    const TIME_BY = ['century', 'decade', 'year', 'month', 'age5', 'age10', 'generation', 'kids', 'marr_age5', 'child_age5', 'unions'];
    const VALUES = {persons: ['age_death', 'age_marriage', 'kids', 'age_first_child'], births: ['age_death', 'age_marriage', 'kids', 'age_first_child'], baptisms: ['age_death', 'kids'], deaths: ['age_death', 'kids'], burials: ['age_death'], events: ['age_death'], marriages: ['age_marriage', 'kids'], families: ['age_marriage', 'kids'], places: [], media: []};
    const VALUE_L = {age_death: 'l’âge au décès', age_marriage: 'l’âge au mariage', kids: 'le nombre d’enfants', age_first_child: 'l’âge au premier enfant'};
    const POP = [['', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['desc', 'Mes descendants'], ['pat', 'Branche paternelle (côté père)'], ['mat', 'Branche maternelle (côté mère)'],
        ['label', 'Une étiquette'], ['list', 'Une de mes listes'], ['search', 'Une recherche dans les noms'], ['people', 'Les personnes que je choisis']];
    const SERIES = [['', 'Une seule série'], ['sex', 'Une série par sexe'], ['century', 'Une série par siècle'], ['branch', 'Une série par branche (côté père / mère)'], ['generation', 'Une série par génération'], ['county', 'Une série par département'], ['country', 'Une série par pays']];
    const SORT = [['', 'Automatique'], ['big', 'Du plus grand au plus petit'], ['small', 'Du plus petit au plus grand'], ['az', 'A → Z'], ['za', 'Z → A'], ['natural', 'Dans l’ordre (temps, âges…)']];
    const SORT_SUM = {big: 'du plus grand au plus petit', small: 'du plus petit au plus grand', az: 'de A à Z', za: 'de Z à A', natural: 'dans l’ordre'};
    const UNIT = [['count', 'Nombre'], ['pct', 'Part en %'], ['avg', 'Moyenne'], ['median', 'Médiane']];
    const HELP = {
        what: 'Ce que chaque barre (ou part) compte : des personnes, des naissances, des mariages, des lieux, des médias…',
        distinct: 'Une personne qui a plusieurs de ces événements dans le même groupe ne compte qu’une fois.',
        rules: 'Pour ne garder que certaines personnes : un métier, un nombre d’enfants, un lieu de naissance, une période, un âge au décès, une étiquette, une génération Sosa… Ajoute autant de critères que tu veux : « tous » les veut tous (ET), « au moins un » se contente d’un seul (OU).',
        pop: 'Les personnes prises en compte : toute ta base, tes ancêtres ou tes descendants, une branche, une étiquette, une de tes listes, une recherche, ou des personnes que tu choisis.',
        root: 'La personne d’où l’on part pour ses ancêtres, ses descendants ou ses branches (elle est comptée avec ses ancêtres et ses descendants).',
        gens: 'Jusqu’à combien de générations on remonte (ou on descend). 0 = toutes.',
        label: 'Seulement les fiches qui portent cette étiquette.',
        list: 'Seulement les personnes d’une de tes listes (Réglages → Mes listes).',
        search: 'Seulement les personnes dont le nom ou le prénom contient ces lettres.',
        people: 'Seulement les personnes que tu choisis ici, une par une.',
        period: 'Seulement ce qui s’est passé entre ces deux dates, écrites comme dans un acte (1789, vers 1850, mai 1900…). Une seule date suffit.',
        period_birth: 'Seulement les personnes nées entre ces deux dates, écrites comme dans un acte (1789, vers 1850, mai 1900…). Une seule date suffit.',
        by: 'Comment on range ce qu’on compte : par nom, par lieu (commune, département, pays), par siècle, décennie ou année, par âge, par génération…',
        series: 'Pour les colonnes empilées, la pyramide, la carte de chaleur… : chaque groupe est coupé en séries (hommes et femmes, ou siècles).',
        sort: 'L’ordre des valeurs. « Automatique » : du plus grand au plus petit, ou dans l’ordre du temps pour les dates et les âges.',
        limit: 'Combien de valeurs garder, les premières après le tri. 0 = toutes.',
        others: 'Les valeurs au-delà des N premières sont additionnées dans une dernière barre « Autres ».',
        empty: 'Montrer aussi ce qui n’est pas renseigné (sans lieu, sans date, sans métier…) sous le nom « Inconnu ».',
        unit: 'Un nombre, une part en %, ou la moyenne (la médiane) d’une valeur : âge au décès, âge au mariage, nombre d’enfants.',
        live: 'Le diagramme se recalcule à chaque affichage : il suit les changements de ta base.',
        more: 'Plusieurs données dans le même dessin : une série chacune (naissances, mariages et décès par décennie…), ou un calcul entre deux séries (un taux A ÷ B, un solde A − B, pour 1 000, une part en %, une moyenne mobile, un cumul).',
        mval: 'La valeur à compter : un nom, un prénom, un métier, un secteur ou le numéro d’une génération (2 = les parents, 3 = les grands-parents…).',
        cert: 'Seulement les faits assez sûrs : prouvés (dossier de preuve, acte cité), ou probables et prouvés.',
        saved: 'Garde ce réglage (ce qu’on compte, critères, groupe, période, données en plus) sous un nom, pour le reprendre dans n’importe quel diagramme, carte comprise.',
    };
    // « 🧮 Compter dans ma base » : des points de départ tout prêts, rangés par rubrique : [id, nom, réglage, rubrique, forme]
    // la forme dit pour quels diagrammes le point de départ a un sens (FITS) : cat = des catégories (noms, lieux, métiers),
    // few = peu de parts (sexe, branche, vivant), time = le temps (siècle, décennie), month = les mois, age = des nombres rangés (âges, enfants, générations), sex2 = hommes et femmes face à face
    const PRESETS = [['custom', '✏️ Sur mesure (critères, ce qu’on compte, regroupé par…)', {}, '', ''],
        ['surnames', 'Noms de famille', {what: 'persons', by: 'last_name'}, 'Personnes', 'cat'], ['firstnames', 'Prénoms', {what: 'persons', by: 'first_name'}, 'Personnes', 'cat'],
        ['firstnames_century', 'Prénoms, par siècle', {what: 'persons', by: 'first_name', series: 'century', limit: 12}, 'Personnes', 'cat'],
        ['sex', 'Femmes et hommes', {what: 'persons', by: 'sex'}, 'Personnes', 'few'], ['living', 'En vie ou décédés', {what: 'persons', by: 'living'}, 'Personnes', 'few'],
        ['age_death', 'Âge au décès (par 5 ans)', {what: 'deaths', by: 'age5', limit: 0}, 'Personnes', 'age'], ['age_death_sex', 'Âge au décès, hommes et femmes', {what: 'deaths', by: 'age10', series: 'sex', limit: 0}, 'Personnes', 'sex2'],
        ['life_century', 'Âge moyen au décès, par siècle de naissance', {what: 'persons', by: 'century', unit: 'avg', value: 'age_death', limit: 0}, 'Personnes', 'time'],
        ['causes', 'Causes de décès', {what: 'deaths', by: 'cause'}, 'Personnes', 'cat'], ['causes_century', 'Causes de décès, par siècle', {what: 'deaths', by: 'cause', series: 'century', limit: 10}, 'Personnes', 'cat'],
        ['marriages_decade', 'Mariages par décennie', {what: 'marriages', by: 'decade', limit: 0}, 'Couples', 'time'], ['marriages_month', 'Mariages par mois', {what: 'marriages', by: 'month', limit: 0}, 'Couples', 'month'],
        ['age_marriage', 'Âge au mariage (par 5 ans)', {what: 'persons', by: 'marr_age5', limit: 0}, 'Couples', 'age'], ['age_marriage_sex', 'Âge au mariage, hommes et femmes', {what: 'persons', by: 'marr_age5', series: 'sex', limit: 0}, 'Couples', 'sex2'],
        ['age_marriage_century', 'Âge moyen au mariage, par siècle de naissance', {what: 'persons', by: 'century', unit: 'avg', value: 'age_marriage', limit: 0}, 'Couples', 'time'],
        ['unions', 'Nombre d’unions par personne', {what: 'persons', by: 'unions', limit: 0}, 'Couples', 'age'],
        ['kids', 'Enfants par famille', {what: 'families', by: 'kids', limit: 0}, 'Enfants', 'age'], ['kids_century', 'Nombre moyen d’enfants par famille, par siècle', {what: 'families', by: 'century', unit: 'avg', value: 'kids', limit: 0}, 'Enfants', 'time'],
        ['age_first_child', 'Âge au premier enfant (par 5 ans)', {what: 'persons', by: 'child_age5', limit: 0}, 'Enfants', 'age'], ['age_first_child_sex', 'Âge au premier enfant, pères et mères', {what: 'persons', by: 'child_age5', series: 'sex', limit: 0}, 'Enfants', 'sex2'],
        ['age_first_child_century', 'Âge moyen au premier enfant, par siècle de naissance', {what: 'persons', by: 'century', unit: 'avg', value: 'age_first_child', limit: 0}, 'Enfants', 'time'],
        ['births_month', 'Naissances par mois', {what: 'births', by: 'month', limit: 0}, 'Enfants', 'month'],
        ['births_place', 'Lieux de naissance (communes)', {what: 'births', by: 'commune'}, 'Lieux', 'cat'], ['births_county', 'Naissances par département', {what: 'births', by: 'county'}, 'Lieux', 'cat'], ['births_country', 'Pays de naissance', {what: 'births', by: 'country'}, 'Lieux', 'cat'],
        ['marriages_place', 'Lieux de mariage', {what: 'marriages', by: 'commune'}, 'Lieux', 'cat'], ['marriages_county_century', 'Mariages par département, par siècle', {what: 'marriages', by: 'county', series: 'century', limit: 12}, 'Lieux', 'cat'],
        ['deaths_place', 'Lieux de décès', {what: 'deaths', by: 'commune'}, 'Lieux', 'cat'], ['deaths_country', 'Pays de décès', {what: 'deaths', by: 'country'}, 'Lieux', 'cat'], ['places_county', 'Lieux par département', {what: 'places', by: 'county'}, 'Lieux', 'cat'],
        ['occupations', 'Métiers', {what: 'persons', by: 'occupation'}, 'Métiers', 'cat'], ['occupations_century', 'Métiers, par siècle', {what: 'persons', by: 'occupation', series: 'century', limit: 12}, 'Métiers', 'cat'],
        ['occupations_sex', 'Métiers des femmes et des hommes', {what: 'persons', by: 'occupation', series: 'sex', limit: 12}, 'Métiers', 'cat'],
        ['occupations_age', 'Âge moyen au décès, par métier', {what: 'persons', by: 'occupation', unit: 'avg', value: 'age_death', limit: 12}, 'Métiers', 'cat'],
        ['births_decade', 'Naissances par décennie', {what: 'births', by: 'decade', limit: 0}, 'Dates', 'time'], ['deaths_decade', 'Décès par décennie', {what: 'deaths', by: 'decade', limit: 0}, 'Dates', 'time'],
        ['deaths_month', 'Décès par mois', {what: 'deaths', by: 'month', limit: 0}, 'Dates', 'month'],
        ['bmd_decade', 'Naissances, mariages et décès, par décennie (3 séries)', {what: 'births', by: 'decade', limit: 0, more: [{what: 'marriages'}, {what: 'deaths'}]}, 'Dates', 'time'],
        ['infant_rate', 'Enfants morts avant 5 ans pour 1 000 naissances, par décennie', {what: 'p_infant', by: 'decade', limit: 0, more: [{what: 'births'}, {op: 'per1000', a: 0, b: 1, label: ''}]}, 'Dates', 'time'],
        ['moves_net', 'Arrivées − départs, par département', {what: 'mv_net', by: 'county'}, 'Lieux', 'cat'], ['events_century', 'Événements par siècle', {what: 'events', by: 'century', limit: 0}, 'Dates', 'time'],
        ['generation', 'Mes ancêtres par génération', {what: 'persons', pop: 'anc', by: 'generation', limit: 0}, 'Ma recherche', 'age'], ['branch', 'Mes ancêtres, côté père et côté mère', {what: 'persons', pop: 'anc', by: 'branch', limit: 0}, 'Ma recherche', 'few'],
        ['sourced', 'Fiches avec ou sans source', {what: 'persons', by: 'sourced', limit: 0}, 'Ma recherche', 'few'], ['sourced_anc', 'Mes ancêtres avec ou sans source', {what: 'persons', pop: 'anc', by: 'sourced', limit: 0}, 'Ma recherche', 'few'],
        ['events_type', 'Événements par sorte', {what: 'events', by: 'type'}, 'Ma recherche', 'cat'],
        ['media_type', 'Médias par sorte', {what: 'media', by: 'mtype'}, 'Médias', 'few'], ['media_decade', 'Médias par décennie', {what: 'media', by: 'decade', limit: 0}, 'Médias', 'time'], ['media_surname', 'Médias par nom de famille', {what: 'media', by: 'last_name'}, 'Médias', 'cat']];
    // les formes qui ont un sens pour chaque diagramme (un type absent d'ici accepte tout)
    const PARTS = ['few', 'cat'];
    const FITS = {pie: PARTS, donut: PARTS, halfdonut: PARTS, waffle: PARTS, funnel: PARTS, parliament: PARTS, pictogram: PARTS, gauge: PARTS, treemap: PARTS, marimekko: PARTS, wordcloud: ['cat'],
        nightingale: [...PARTS, 'month'], radar: [...PARTS, 'month'], line: ['time', 'month', 'age', 'sex2'], area: ['time', 'month', 'age', 'sex2'], stream: ['time', 'month', 'age', 'sex2'], bump: ['time', 'month', 'age'],
        pyramid: ['sex2', 'age'], dumbbell: [...PARTS, 'sex2'], slope: [...PARTS, 'sex2']};
    const fits = (kind, shape) => !shape || !FITS[kind] || FITS[kind].includes(shape);
    // les statistiques de l'app et leur équivalent à compter (pour « Refaire avec Compter dans ma base »)
    const FROM_APPSTAT = {'app:surnames': 'surnames', 'app:firstnames': 'firstnames', 'app:birth_places': 'births_place', 'app:marriage_places': 'marriages_place', 'app:death_places': 'deaths_place',
        'app:birth_countries': 'births_country', 'app:death_countries': 'deaths_country', 'app:sex_distribution': 'sex', 'app:birth_years': 'births_decade', 'app:death_years': 'deaths_decade',
        'app:age_at_death': 'age_death', 'app:death_causes': 'causes', 'app:children_per_family': 'kids'};
    const DEF = {what: 'persons', distinct: false, rules: [], match: 'all', pop: '', root: 0, gens: 0, label: 0, list: 0, search: '', ids: '', from: '', to: '', by: 'last_name', series: '', sort: '', limit: 15, others: true, empty: false, unit: 'count', value: '', live: false, more: [], cert: '', mval: ''};
    const ORDER = ['what', 'distinct', 'pop', 'rules', 'period', 'by', 'series', 'more', 'sort', 'limit', 'others', 'empty', 'unit', 'live'];
    const COUNT_ONLY = ['what', 'distinct', 'rules', 'pop', 'period', 'by', 'series', 'more']; // ce qui demande « Compter dans ma base »

    /** q complet et propre (valeurs connues seulement) */
    function norm(q0 = {}) {
        const q = {...DEF, ...(q0 || {})};
        if (!WHAT.some(([k]) => k === q.what) && !isMeasure(q.what)) q.what = 'persons';
        const byList = byFor(q.what), isM = isMeasure(q.what);
        if (!byList.includes(q.by)) q.by = byList[0];
        if (!POP.some(([k]) => k === q.pop)) q.pop = '';
        if (!SERIES.some(([k]) => k === q.series) || (q.series === 'sex' && ['places', 'media', 'marriages', 'families'].includes(q.what)) || (q.series && q.series === q.by)) q.series = '';
        if (!SORT.some(([k]) => k === q.sort)) q.sort = '';
        if (!UNIT.some(([k]) => k === q.unit)) q.unit = 'count';
        const vals = VALUES[q.what] || [];
        if (isM) { const u = UNIT_OF(q.what); q.unit = u === 'count' || u === 'sum' ? (q.unit === 'pct' && u === 'count' ? 'pct' : 'count') : u; } // une mesure du catalogue garde son unité (une moyenne reste une moyenne)
        else if (['avg', 'median'].includes(q.unit) && !vals.length) q.unit = 'count';
        q.value = !isM && ['avg', 'median'].includes(q.unit) ? (vals.includes(q.value) ? q.value : vals[0]) : '';
        q.cert = ['probable', 'proved'].includes(q.cert) ? q.cert : '';
        q.mval = String(q.mval ?? '').replace(/[\x00-\x1f]/g, '').slice(0, 80);
        // des données en plus (séries) et des calculs : {what, label, color} ou {op, a, b, label, color} (a, b : le numéro de la série, 0 = la première)
        q.more = (Array.isArray(q.more) ? q.more : []).filter(m => m && typeof m === 'object').slice(0, 8).map((m, i) => {
            const label = String(m.label || '').slice(0, 60), color = /^#[0-9a-f]{6}$/i.test(m.color || '') ? m.color : '';
            if (m.op) { const op = OPS.some(([k]) => k === m.op) ? m.op : 'div', a = Math.max(0, Math.min(i, Math.round(Number(m.a)) || 0)), b = Math.max(0, Math.min(i, Math.round(Number(m.b)) || 0)); return {op, a, b, label, color}; }
            return {what: WHAT.some(([k]) => k === m.what) || isMeasure(m.what) ? m.what : 'deaths', label, color};
        });
        q.limit = Math.max(0, Math.min(60, Math.round(Number(q.limit)) || 0));
        q.gens = Math.max(0, Math.min(50, Math.round(Number(q.gens)) || 0)); // borné comme le serveur (lib/diagram_options.php)
        q.root = Number(q.root) || 0; q.label = Number(q.label) || 0; q.list = Number(q.list) || 0;
        q.ids = String(q.ids || '').split(',').map(Number).filter(x => x > 0).slice(0, 500).join(',');
        q.search = String(q.search || '').slice(0, 80); q.from = String(q.from || '').slice(0, 60); q.to = String(q.to || '').slice(0, 60);
        ['distinct', 'others', 'empty', 'live'].forEach(k => { q[k] = !!q[k]; });
        q.rules = (Array.isArray(q.rules) ? q.rules : []).filter(r => r && typeof r === 'object' && /^[a-z_]{2,30}$/.test(String(r.field || ''))).slice(0, 30).map(r => clone(r));
        q.match = q.match === 'any' ? 'any' : 'all';
        return q;
    }
    /** les années d'une date écrite librement (« vers 1850 », « entre 1880 et 1885 », « 7 mai 1925 ») */
    const yearsOf = t => (String(t || '').match(/-?\d{3,4}(?!\d)/g) || []).map(Number).filter(y => y > -3000 && y < 2200);
    const fromYear = t => { const y = yearsOf(t); return y.length ? Math.min(...y) : null; };
    const toYear = t => { const y = yearsOf(t); return y.length ? Math.max(...y) : null; };
    /** le texte d'une période : « entre 1800 et 1900 », « depuis 1800 », « jusqu’en 1900 » */
    function periodText(q, born = false) {
        const f = fromYear(q.from), t = toYear(q.to);
        if (f === null && t === null) return '';
        const a = String(f), b = String(t);
        if (f !== null && t !== null) return f === t ? (born ? i18n('nées en {a}', {a}) : i18n('en {a}', {a, ctx: 'periode'})) : (born ? i18n('nées entre {a} et {b}', {a, b}) : i18n('entre {a} et {b}', {a, b, ctx: 'periode'}));
        return f !== null ? (born ? i18n('nées depuis {a}', {a}) : i18n('depuis {a}', {a, ctx: 'periode'})) : (born ? i18n('nées jusqu’en {b}', {b}) : i18n('jusqu’en {b}', {b, ctx: 'periode'}));
    }
    /** les paramètres communs (groupe, période) pour toutes les données de diagrammes */
    function dgParams(q, {period = true} = {}) {
        const out = {};
        if (q.pop) {
            out.dg_pop = q.pop;
            if (['anc', 'desc', 'pat', 'mat'].includes(q.pop)) { if (q.root) out.dg_root = q.root; if (q.gens) out.dg_gens = q.gens; }
            if (q.pop === 'label') out.dg_label = q.label || '';
            if (q.pop === 'list') out.dg_list = q.list || '';
            if (q.pop === 'search') out.dg_q = q.search;
            if (q.pop === 'people') out.dg_ids = q.ids;
        }
        if (period) { const f = fromYear(q.from), t = toYear(q.to); if (f !== null) out.dg_from = f; if (t !== null) out.dg_to = t; }
        // « ＋ Ajouter un critère » : avec le groupe, pour toutes les données de diagrammes (lib/diagram_options.php → criteria_clean, criteria_person_ids)
        const rules = (Array.isArray(q.rules) ? q.rules : []).filter(r => !ext.criteria?.useful || ext.criteria.useful(r));
        if (rules.length) { out.dg_rules = JSON.stringify(rules); out.dg_match = q.match === 'any' ? 'any' : 'all'; }
        return out;
    }
    function params(q0) {
        const q = norm(q0);
        return {what: q.what, by: q.by, series: q.series, sort: q.sort, limit: q.limit, others: q.others ? 1 : 0, empty: q.empty ? 1 : 0, unit: q.unit, value: q.value, distinct: q.distinct ? 1 : 0, ...dgParams(q),
            ...(q.rules.length ? {rules: JSON.stringify(q.rules), match: q.match} : {}), ...(isMeasure(q.what) && q.mval ? {mval: q.mval} : {}), ...(isMeasure(q.what) && q.cert ? {cert: q.cert} : {})};
    }

    /* ─── Le HTML du bloc ─── */
    const opt = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const lab = (k, text, help = HELP[k]) => `<span class="h-dgo-lab" data-help="${esc(help)}" data-help-faq="${esc(FAQ)}">${esc(text)}</span>`;
    const toggle = (k, text, on, attrs = '') => `<label class="ui-toggle h-dgo-row" data-dgo-row="${k}"><input type="checkbox" data-dgo="${k}" ${on ? 'checked' : ''} ${attrs}><i></i>${lab(k, text)}</label>`;
    const byOptions = q => byFor(q.what).map(k => [k, BY_LABEL[k]]);
    const CERT = [['', 'Tout (même sans preuve)'], ['probable', 'Probable ou prouvé'], ['proved', 'Prouvé seulement']];
    const certOk = w => isMeasure(w) && ['e', 'b', 'd'].includes(MBY.get(w)?.[6] || 'e') && !String(w).startsWith('r_') && !['mv_net'].includes(w);
    const UNIT_L = {avg: 'Moyenne', median: 'Médiane', share: 'Part en % (oui ÷ tous)'};
    const unitsFor = what => { if (isMeasure(what)) { const u = UNIT_OF(what); return u === 'count' ? UNIT.filter(([v]) => v === 'count' || v === 'pct') : u === 'sum' ? [['count', 'Nombre']] : [[u, UNIT_L[u]]]; }
        return UNIT.filter(([v]) => (VALUES[what] || []).length || v === 'count' || v === 'pct'); };
    /** le menu « Ce qu'on compte » : rangé par groupe (cfg.first : les choix propres à un dessin, en tête ; cfg.units : ce que le dessin sait montrer) */
    const whatOptions = (cur, cfg = {}) => groupsHtml(mGroups({first: cfg.first || null, units: cfg.units || null, saved: !cfg.noSaved}), cur);
    const MVAL_PH = {surname: 'Un nom de famille (MAZAUD)', firstname: 'Un prénom (Jean)', trade: 'Un métier (laboureur)', gen: 'Une génération (2 = parents, 3 = grands-parents)', sector: ''};
    const mvalRow = (q, d = '') => { const need = NEED_OF(q.what), show = ['surname', 'firstname', 'trade', 'gen', 'sector'].includes(need);
        const field = need === 'sector' ? `<select data-dgo="mval" ${d}>${opt([['', i18n('Tous les secteurs')], ...(META?.sectors || []).map(x => [x.k, x.label])], q.mval)}</select>`
            : `<input data-dgo="mval" value="${esc(q.mval)}" maxlength="80" ${need === 'gen' ? 'inputmode="numeric"' : ''} list="h-dgo-dl-${esc(need || 'x')}" placeholder="${esc(i18n(MVAL_PH[need] || ''))}" ${d}>`;
        return `<label class="h-dgo-row h-dgo-sub" data-dgo-row="mval" ${show ? '' : 'hidden'}>${lab('mval', 'Quelle valeur')}${field}</label>`; };
    /** les listes de choix des cases « Quelle valeur » (noms, prénoms, métiers de ta base) */
    function datalists() {
        if (typeof document === 'undefined' || !META) return;
        [['surname', META.surnames], ['firstname', META.firstnames], ['trade', META.trades]].forEach(([k, list]) => { const id = 'h-dgo-dl-' + k; let dl = document.getElementById(id);
            if (!dl) { dl = document.createElement('datalist'); dl.id = id; document.body.append(dl); } dl.innerHTML = (list || []).map(v => `<option value="${esc(v)}"></option>`).join(''); });
    }
    const savedRow = () => { const list = savedList();
        return `<div class="h-dgo-row h-dgo-sub h-dgo-saved" data-dgo-row="saved">${lab('saved', '💾 Mes données enregistrées')}<span class="h-dgo-two"><button type="button" class="button small secondary" data-dgo-save>💾 ${esc(i18n('Garder ce réglage…'))}</button>${list.length ? `<select data-dgo-savedpick aria-label="${esc(i18n('Mes données enregistrées'))}"><option value="">${esc(i18n('Choisir…'))}</option>${list.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select><button type="button" class="button small secondary" data-dgo-saveren>✎ ${esc(i18n('Renommer'))}</button><button type="button" class="button small secondary" data-dgo-savedel>🗑 ${esc(i18n('Supprimer'))}</button>` : ''}</span></div>`; };
    /** « ＋ Ajouter une donnée » : une ligne par série en plus (ou par calcul) */
    const moreItem = (m, i, names) => {
        const head = `<span class="h-dgo-more-l">${letter(i + 1)}</span>`, tail = `<input data-dgm-f="label" value="${esc(m.label)}" maxlength="60" placeholder="${esc(i18n('Nom dans la légende (tout seul)'))}" aria-label="${esc(i18n('Nom dans la légende'))}"><input type="color" data-dgm-f="color" value="${esc(m.color || PAL[(i + 1) % PAL.length])}" aria-label="${esc(i18n('Couleur'))}"><button type="button" class="button small secondary" data-dgm-del aria-label="${esc(i18n('Retirer'))}">✕</button>`;
        if (!m.op) return `<div class="h-dgo-more-it" data-dgm-i="${i}">${head}<select data-dgm-f="what" data-i18n-off aria-label="${esc(i18n('Donnée'))}">${groupsHtml(mGroups({saved: false}), m.what)}</select>${tail}</div>`;
        const ser = names.slice(0, i + 1).map((n, j) => [String(j), `${letter(j)} · ${n}`]);
        return `<div class="h-dgo-more-it is-calc" data-dgm-i="${i}">${head}<select data-dgm-f="op" aria-label="${esc(i18n('Calcul'))}">${opt(OPS.map(([k, l]) => [k, i18n(l)]), m.op)}</select><label>A<select data-dgm-f="a">${opt(ser, String(m.a))}</select></label><label ${['movavg', 'cumul'].includes(m.op) ? 'hidden' : ''}>B<select data-dgm-f="b">${opt(ser, String(m.b))}</select></label>${tail}</div>`;
    };
    const PAL = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#b07aa1', '#76b7b2', '#edc948', '#9c755f'];
    const moreNames = q => [sumOf(q.what), ...q.more.map((m, i) => m.label || (m.op ? calcName(m, [sumOf(q.what), ...q.more.slice(0, i).map(x => x.label || (x.op ? '' : sumOf(x.what)))]) : sumOf(m.what)))];
    const moreBlock = q => `<div class="h-dgo-row h-dgo-more" data-dgo-row="more">${lab('more', 'Données en plus (séries, calculs)')}<div class="h-dgo-morelist" data-dgo-morelist>${q.more.map((m, i) => moreItem(m, i, moreNames(q))).join('')}</div>
        <span class="h-dgo-two"><button type="button" class="button small secondary" data-dgo-addmore>＋ ${esc(i18n('Ajouter une donnée'))}</button><button type="button" class="button small secondary" data-dgo-addcalc>＋ ${esc(i18n('Un calcul (A ÷ B, A − B…)'))}</button></span></div>`;
    const multiSeries = kind => { const g = R()?.KINDS?.[kind]?.grids?.[0]; return !!g && g.key === 'rows' && (g.series === true || Number(g.series) >= 2); };

    /* ─── « ＋ Critère » : les mêmes critères que Mes listes et les Distributions (lib/my_lists.php, ext.listRuleRowHtml) ─── */
    let ruleMeta = null, ruleMetaP = null; // types d'événements et étiquettes, pour les lignes de critères
    const loadRuleMeta = () => ruleMeta ? Promise.resolve(ruleMeta) : (ruleMetaP ||= (A().state?.statsRuleMeta ? Promise.resolve(A().state.statsRuleMeta) : A().api('my_lists')).then(m => { ruleMeta = m; return m; }).catch(() => { ruleMetaP = null; return null; }));
    /** le bloc « ＋ Ajouter un critère » : le composant commun (heritage-more.js, ext.criteria), sous « Groupe de personnes » */
    const rulesBlock = q => ext.criteria ? `<div class="h-dgo-row h-dgo-rules" data-dgo-row="rules">${lab('rules', 'Seulement les personnes…')}<div class="h-dgo-rulebox" data-dgo-rules data-rules="${esc(JSON.stringify(q.rules))}">${ext.criteria.html({rules: q.rules, match: q.match}, {addAttrs: 'data-dgo-addrule', matchClass: 'h-dgo-match'})}</div></div>`
        // sans le composant (bac à sable des essais) : les mêmes champs, sans lignes
        : `<div class="h-dgo-row h-dgo-rules" data-dgo-row="rules">${lab('rules', 'Seulement les personnes…')}<div class="h-dgo-rulebox">
        <label class="h-dgo-match" ${q.rules.length > 1 ? '' : 'hidden'}>${i18n('qui ont', {ctx: 'critere'})} <select data-dgo="match">${opt([['all', 'tous ces critères (ET)'], ['any', 'au moins un de ces critères (OU)']], q.match)}</select></label>
        <div class="h-dgo-rulelist" data-dgo-rules data-rules="${esc(JSON.stringify(q.rules))}"></div>
        <label class="h-dgo-addrule">＋ Critère <select data-dgo-addrule><option value="">choisir… (métier, enfants, lieu, période…)</option></select></label></div></div>`;
    /** un critère en clair : « métier « bûcheron » », « ayant 3 enfants », « nés à « Pernay » » */
    function ruleText(r) {
        const v = r.value ? String(r.value) : '';
        const n = x => (x === null || x === undefined || x === '' ? null : Number(x));
        const a = n(r.from), b = n(r.to);
        const sa = String(a), sb = String(b);
        const range = (u = '') => a !== null && b !== null ? (a === b ? (u ? i18n('{a} ans', {a: sa, ctx: 'critere'}) : sa) : (u ? i18n('de {a} à {b} ans', {a: sa, b: sb, ctx: 'critere'}) : i18n('de {a} à {b}', {a: sa, b: sb, ctx: 'critere'}))) : a !== null ? (u ? i18n('au moins {a} ans', {a: sa, ctx: 'critere'}) : i18n('au moins {a}', {a: sa, ctx: 'critere'})) : b !== null ? (u ? i18n('au plus {b} ans', {b: sb, ctx: 'critere'}) : i18n('au plus {b}', {b: sb, ctx: 'critere'})) : '';
        const YRS = {nés: ['nés en {a}', 'nés entre {a} et {b}', 'nés depuis {a}', 'nés jusqu’en {b}'], morts: ['morts en {a}', 'morts entre {a} et {b}', 'morts depuis {a}', 'morts jusqu’en {b}']};
        const years = w => { const k = YRS[w]; return a !== null && b !== null ? (a === b ? i18n(k[0], {a: sa}) : i18n(k[1], {a: sa, b: sb})) : a !== null ? i18n(k[2], {a: sa}) : b !== null ? i18n(k[3], {b: sb}) : ''; };
        const MANY = {enfant: ['ayant {t} enfant', 'ayant {t} enfants'], union: ['ayant {t} union', 'ayant {t} unions'], source: ['ayant {t} source', 'ayant {t} sources']};
        const many = (x, w) => { const t = range(); const m = b ?? a; return t ? i18n(MANY[w][m !== null && m > 1 ? 1 : 0], {t}) : ''; };
        const OR = ` ${i18n('ou', {ctx: 'liste'})} `;
        const types = () => (ruleMeta?.event_types || []).filter(t => (r.values || []).map(Number).includes(Number(t.id))).map(t => String(t.label).toLowerCase()).join(OR);
        let t = '';
        const SECT = Object.fromEntries(ext.criteria?.SECTORS || []);
        if (['filled', 'empty'].includes(r.op)) { const L = String(ext.listRules?.()?.[r.field]?.pe || r.field).replace(/\s*\(.*\)\s*$/, '').replace(/ contient$/, '').toLowerCase();
            t = r.op === 'filled' ? i18n('{champ} renseigné', {champ: L}) : i18n('{champ} vide', {champ: L}); return r.not ? i18n('sauf {x}', {x: t, ctx: 'critere'}) : t; }
        switch (r.field) {
            case 'group': { const sub = (r.rules || []).map(ruleText).filter(Boolean); t = sub.length ? `(${sub.join(r.match === 'any' ? OR : ', ')})` : ''; break; }
            case 'trade_sector': t = r.value && i18n('métier du secteur « {v} »', {v: i18n(SECT[r.value] || r.value)}); break;
            case 'age_first_marriage': t = range(' ans') && i18n('mariés la première fois {r}', {r: range(' ans')}); break;
            case 'marriage_place': t = v && i18n('mariés à « {v} »', {v}); break;
            case 'religion': t = v && i18n('religion « {v} »', {v}); break;
            case 'tout_chercher': t = v && i18n('qui répondent à « {v} » (Tout chercher)', {v}); break; // 🔎 « mon »
            case 'has_source': t = i18n('avec une source'); break;
            case 'lineage': t = r.value === 'mat' ? i18n('côté mère (lignée maternelle)') : i18n('côté père (lignée paternelle)'); break;
            case 'migrant': t = i18n('nés ailleurs que là où ils sont morts'); break;
            case 'signed': t = r.value === 'no' ? i18n('qui n’ont pas signé') : i18n('qui ont signé'); break;
            case 'in_list': t = (ruleMeta?.lists || []).filter(x => (r.values || []).map(Number).includes(Number(x.id))).map(x => x.name).join(OR); t = t && i18n('dans la liste « {v} »', {v: t}); break;
            case 'occupation': t = v && i18n('métier « {v} »', {v}); break;
            case 'last_name': t = v && i18n('nom « {v} »', {v}); break;
            case 'first_name': t = v && i18n('prénom « {v} »', {v}); break;
            case 'children_count': t = many(null, 'enfant'); break;
            case 'unions_count': t = many(null, 'union'); break;
            case 'source_count': t = many(null, 'source'); break;
            case 'place': t = v && i18n('nés à « {v} »', {v}); break;
            case 'death_place': t = v && i18n('morts ou inhumés à « {v} »', {v}); break;
            case 'any_place': t = v && i18n('avec un événement à « {v} »', {v}); break;
            case 'county': t = v && i18n('avec un événement dans « {v} »', {v}); break;
            case 'near_place': t = v && i18n('à moins de {km} km de « {v} »', {km: String(r.km || 20), v}); break;
            case 'gender': t = {female: i18n('femmes', {ctx: 'critere'}), male: i18n('hommes', {ctx: 'critere'}), unknown: i18n('sexe inconnu')}[r.value] || ''; break;
            case 'living': t = {living: i18n('en vie', {ctx: 'critere'}), deceased: i18n('décédés', {ctx: 'critere'}), unknown: i18n('statut à vérifier')}[r.value] || ''; break;
            case 'year': t = years('nés'); break;
            case 'death_year': t = years('morts'); break;
            case 'lifespan': t = range(' ans') && i18n('ayant vécu {r}', {r: range(' ans')}); break;
            case 'age_at': t = range(' ans') && (types() ? i18n('âgés {r} à : {types}', {r: range(' ans'), types: types()}) : i18n('âgés {r}', {r: range(' ans')})); break;
            case 'sosa': t = i18n('mes ancêtres (Sosa)'); break;
            case 'sosa_generation': t = range() && i18n('génération Sosa {r}', {r: range()}); break;
            case 'no_source': t = i18n('sans source', {ctx: 'critere'}); break;
            case 'has_media': t = i18n('avec une photo ou un document'); break;
            case 'no_parents': t = i18n('parents inconnus', {ctx: 'critere'}); break;
            case 'bookmarked': t = i18n('dans mes favoris'); break;
            case 'death_cause': t = v && i18n('cause de décès « {v} »', {v}); break;
            case 'event_type': t = types() && i18n('ayant eu : {types}', {types: types()}); break;
            case 'label': t = (ruleMeta?.labels || []).filter(x => (r.values || []).map(Number).includes(Number(x.id))).map(x => x.name).join(OR); t = t && i18n('étiquette « {v} »', {v: t}); break;
            default: { const L = ext.listRules?.()?.[r.field]?.pe; t = L ? `${L.toLowerCase().replace(/\s*\(lieu contient\)/, '')}${v ? ' « ' + v + ' »' : range() ? ' ' + range() : ''}` : ''; }
        }
        return t ? (r.not ? i18n('sauf {x}', {x: t, ctx: 'critere'}) : t) : '';
    }
    const rulesText = q => q.rules.map(ruleText).filter(Boolean).join(q.match === 'any' ? ` ${i18n('ou', {ctx: 'liste'})} ` : ', ');

    /** cfg : {fields: [...], kind, period: 'event' | 'birth', locked: true (les champs de « Compter » grisés), note} */
    function html(q0, cfg = {}) {
        const q = norm(q0), F = new Set(cfg.fields || ORDER), locked = cfg.locked ? new Set(COUNT_ONLY) : new Set();
        const dis = k => locked.has(k) ? 'disabled' : '';
        const rows = [];
        const P = PK();
        for (const k of ORDER) {
            if (!F.has(k)) continue;
            if (k === 'what') {
                rows.push(`<label class="h-dgo-row" data-dgo-row="what">${lab('what', 'Ce qu’on compte')}<select data-dgo="what" ${dis('what')} data-i18n-off>${whatOptions(q.what, cfg)}</select></label>`);
                rows.push(mvalRow(q, dis('what')));
                rows.push(`<label class="h-dgo-row h-dgo-sub" data-dgo-row="cert" ${certOk(q.what) ? '' : 'hidden'}>${lab('cert', 'Certitude minimale')}<select data-dgo="cert" ${dis('what')}>${opt(CERT, q.cert)}</select></label>`);
                if (!cfg.locked && !cfg.noSaved) rows.push(savedRow());
            }
            if (k === 'more' && !cfg.locked) rows.push(moreBlock(q));
            if (k === 'rules' && !cfg.locked) rows.push(rulesBlock(q)); // sous « Groupe de personnes » (ORDER)
            if (k === 'distinct') rows.push(toggle('distinct', 'Compter chaque personne une seule fois', q.distinct, dis('distinct')).replace('data-dgo-row="distinct"', `data-dgo-row="distinct" ${['baptisms', 'burials', 'events'].includes(q.what) ? '' : 'hidden'}`));
            if (k === 'pop') {
                rows.push(`<label class="h-dgo-row" data-dgo-row="pop">${lab('pop', 'Groupe de personnes')}<select data-dgo="pop" ${dis('pop')}>${opt(POP, q.pop)}</select></label>`);
                const rootish = ['anc', 'desc', 'pat', 'mat'].includes(q.pop);
                rows.push(`<div class="h-dgo-row h-dgo-sub" data-dgo-row="root" ${rootish ? '' : 'hidden'}>${lab('root', 'Personne de départ')}${P?.pickerField ? P.pickerField({name: 'dgo_root', kind: 'person', value: q.root || startId() || null}) : ''}</div>`);
                rows.push(`<label class="h-dgo-row h-dgo-sub" data-dgo-row="gens" ${rootish ? '' : 'hidden'}>${lab('gens', 'Jusqu’à (générations, 0 = toutes)')}<input type="range" data-dgo="gens" min="0" max="50" step="1" value="${q.gens}" data-unit="${i18n('gén.')}" ${dis('pop')}></label>`);
                rows.push(`<div class="h-dgo-row h-dgo-sub" data-dgo-row="label" ${q.pop === 'label' ? '' : 'hidden'}>${lab('label', 'Étiquette')}${P?.pickerField ? P.pickerField({name: 'dgo_label', kind: 'label', value: q.label || null}) : ''}</div>`);
                rows.push(`<div class="h-dgo-row h-dgo-sub" data-dgo-row="list" ${q.pop === 'list' ? '' : 'hidden'}>${lab('list', 'Liste')}${P?.pickerField ? P.pickerField({name: 'dgo_list', kind: 'mylist', value: q.list || null}) : ''}</div>`);
                rows.push(`<label class="h-dgo-row h-dgo-sub" data-dgo-row="search" ${q.pop === 'search' ? '' : 'hidden'}>${lab('search', 'Nom ou prénom qui contient')}<input type="search" data-dgo="search" value="${esc(q.search)}" maxlength="80" placeholder="Chercher… (Martin, Jean)" ${dis('pop')}></label>`);
                rows.push(`<div class="h-dgo-row h-dgo-sub" data-dgo-row="people" ${q.pop === 'people' ? '' : 'hidden'}>${lab('people', 'Personnes')}${P?.pickerField ? P.pickerField({name: 'dgo_ids', kind: 'person', multiple: true, value: q.ids ? q.ids.split(',').map(Number) : []}) : ''}</div>`);
            }
            if (k === 'period') {
                const born = cfg.period === 'birth', h = born ? HELP.period_birth : HELP.period;
                rows.push(`<div class="h-dgo-row h-dgo-period" data-dgo-row="period">${lab('period', born ? 'Nées entre (période)' : 'Période', h)}<span class="h-dgo-two"><label>${i18n('De')}<input data-ui-date="nocal" data-dgo="from" value="${esc(q.from)}" placeholder="1800, vers 1750…" ${dis('period')}></label><label>${i18n('à', {ctx: 'periode'})}<input data-ui-date="nocal" data-dgo="to" value="${esc(q.to)}" placeholder="1900, 1914…" ${dis('period')}></label></span></div>`);
            }
            if (k === 'by') rows.push(`<label class="h-dgo-row" data-dgo-row="by">${lab('by', 'Regrouper par')}<select data-dgo="by" ${dis('by')}>${opt(byOptions(q), q.by)}</select></label>`);
            if (k === 'series') rows.push(`<label class="h-dgo-row" data-dgo-row="series">${lab('series', 'Séries')}<select data-dgo="series" ${dis('series')}>${opt(SERIES.filter(([v]) => !(v === 'sex' && ['places', 'media', 'marriages', 'families'].includes(q.what))), q.series)}</select></label>`);
            if (k === 'sort') rows.push(`<label class="h-dgo-row" data-dgo-row="sort">${lab('sort', 'Trier')}<select data-dgo="sort">${opt(SORT, q.sort)}</select></label>`);
            if (k === 'limit') rows.push(`<label class="h-dgo-row" data-dgo-row="limit">${lab('limit', 'Garder les premiers (0 = tous)')}<input type="range" data-dgo="limit" min="0" max="60" step="1" value="${q.limit}" data-unit="valeurs"></label>`);
            if (k === 'others') rows.push(toggle('others', 'Le reste dans « Autres »', q.others).replace('data-dgo-row="others"', `data-dgo-row="others" ${q.limit > 0 ? '' : 'hidden'}`));
            if (k === 'empty') rows.push(toggle('empty', 'Montrer « Inconnu » (les valeurs vides)', q.empty));
            if (k === 'unit') {
                const units = cfg.locked ? UNIT.filter(([v]) => v === 'count' || v === 'pct') : unitsFor(q.what);
                rows.push(`<label class="h-dgo-row" data-dgo-row="unit">${lab('unit', 'Unité')}<select data-dgo="unit">${opt(units, q.unit)}</select></label>`);
                rows.push(`<label class="h-dgo-row h-dgo-sub" data-dgo-row="value" ${['avg', 'median'].includes(q.unit) && !isMeasure(q.what) ? '' : 'hidden'}>${lab('unit', 'De quoi')}<select data-dgo="value">${opt((VALUES[q.what] || []).map(v => [v, VALUE_L[v].replace(/^l’/, '').replace(/^le /, '')]), q.value)}</select></label>`);
            }
            if (k === 'live') rows.push(toggle('live', '🔄 Tenir à jour (relire les chiffres à chaque affichage)', q.live, cfg.liveAttr || ''));
        }
        return `<fieldset class="h-dgo" data-dgo-box><legend>⚙️ Options</legend>${cfg.note ? `<p class="h-dgo-note ui-notice ui-notice-info"><span class="ui-notice-ico" aria-hidden="true">ℹ️</span><span>${cfg.note}</span></p>` : ''}${rows.join('')}</fieldset>`;
    }

    /** les valeurs du bloc */
    function read(box) {
        const v = k => box.querySelector(`[data-dgo="${k}"]`), hid = n => box.querySelector(`input[name="${n}"]`)?.value || '';
        const q = {...(box._q || DEF)};
        ['what', 'pop', 'by', 'series', 'sort', 'unit', 'value', 'search', 'from', 'to', 'cert', 'mval'].forEach(k => { const el = v(k); if (el) q[k] = el.value; });
        if (box.querySelector('[data-dgo-morelist]')) q.more = clone(box._more || []);
        ['gens', 'limit'].forEach(k => { const el = v(k); if (el) q[k] = Number(el.value) || 0; });
        ['distinct', 'others', 'empty', 'live'].forEach(k => { const el = v(k); if (el) q[k] = el.checked; });
        if (box.querySelector('[data-dgo-row="root"]')) q.root = Number(hid('dgo_root')) || 0;
        if (box.querySelector('[data-dgo-row="label"]')) q.label = Number(hid('dgo_label')) || 0;
        if (box.querySelector('[data-dgo-row="list"]')) q.list = Number(hid('dgo_list')) || 0;
        if (box.querySelector('[data-dgo-row="people"]')) q.ids = hid('dgo_ids');
        if (box.querySelector('[data-dgo-rules]')) { const c = critOf(box); if (c) { const x = c.get(); q.rules = x.rules; q.match = x.match; } else { q.rules = clone(box._rules || rulesOf(box)); q.match = v('match')?.value === 'any' ? 'any' : 'all'; } }
        Object.assign(q, box._names || {});
        return norm(q);
    }
    /** le composant des critères du bloc (ext.criteria), relié à la première lecture */
    const critOf = box => { const h = box.querySelector('[data-dgo-rules]'); if (!h || !ext.criteria) return null; return h.querySelector('[data-crit]')?._crit || ext.criteria.bind(h); };
    const rulesOf = box => { try { const r = JSON.parse(box.querySelector('[data-dgo-rules]')?.dataset.rules || '[]'); return Array.isArray(r) ? r : []; } catch (_) { return []; } };
    /** la période et le groupe sont-ils remplis comme il faut ? (K1 : le champ fautif encadré, la phrase dessous) */
    function check(box) {
        const q = read(box), fail = (sel, m) => { const el = box.querySelector(sel); UI()?.fail ? UI().fail(el, m) : A().toast(m, 'error'); try { el?.focus(); } catch (_) {} return false; };
        for (const k of ['from', 'to']) { const el = box.querySelector(`[data-dgo="${k}"]`); if (el && !el.disabled && el.value.trim() && !yearsOf(el.value).length) return fail(`[data-dgo="${k}"]`, 'Écris une année (ex. 1800, vers 1850).'); }
        if (box.querySelector('[data-dgo="from"]')?.disabled) return true;
        if (q.pop === 'label' && !q.label) return fail('[data-dgo-row="label"] input:not([type=hidden])', 'Choisis une étiquette.');
        if (q.pop === 'list' && !q.list) return fail('[data-dgo-row="list"] input:not([type=hidden])', 'Choisis une de tes listes.');
        if (q.pop === 'search' && q.search.trim().length < 2) return fail('[data-dgo="search"]', 'Écris au moins 2 lettres.');
        if (q.pop === 'people' && !q.ids) return fail('[data-dgo-row="people"] input:not([type=hidden])', 'Choisis au moins une personne.');
        return true;
    }
    /** montre seulement les champs utiles (et remet les menus qui dépendent de « ce qu'on compte ») */
    function refresh(box) {
        const q = read(box), row = k => box.querySelector(`[data-dgo-row="${k}"]`), show = (k, on) => { const r = row(k); if (r) r.hidden = !on; };
        const rootish = ['anc', 'desc', 'pat', 'mat'].includes(q.pop);
        show('root', rootish); show('gens', rootish); ['label', 'list', 'search', 'people'].forEach(k => show(k, q.pop === k));
        show('distinct', ['baptisms', 'burials', 'events'].includes(q.what)); show('others', q.limit > 0); show('value', ['avg', 'median'].includes(q.unit));
        show('value', ['avg', 'median'].includes(q.unit) && !isMeasure(q.what)); show('cert', certOk(q.what));
        const need = NEED_OF(q.what); show('mval', ['surname', 'firstname', 'trade', 'gen', 'sector'].includes(need));
        if (need === 'person') { show('root', true); }
        const mrow = row('mval'); if (mrow && mrow.dataset.need !== need) { mrow.dataset.need = need; const tmp = document.createElement('div'); tmp.innerHTML = mvalRow(q); const nr = tmp.firstElementChild; if (nr) { nr.dataset.need = need; mrow.replaceWith(nr); } }
        const by = box.querySelector('[data-dgo="by"]'), byList = byFor(q.what);
        if (by && by.dataset.what !== q.what) { const cur = by.value; by.innerHTML = opt(byOptions(q), byList.includes(cur) ? cur : byList[0]); by.dataset.what = q.what; }
        const ser = box.querySelector('[data-dgo="series"]');
        if (ser) { const cur = ser.value; ser.innerHTML = opt(SERIES.filter(([v]) => !(v === 'sex' && ['places', 'media', 'marriages', 'families'].includes(q.what))), cur); }
        const unit = box.querySelector('[data-dgo="unit"]');
        if (unit && !box._cfg?.locked) { const cur = unit.value, ok = unitsFor(q.what); unit.innerHTML = opt(ok, ok.some(([v]) => v === cur) ? cur : ok[0][0]); }
        const val = box.querySelector('[data-dgo="value"]'), vl = VALUES[q.what] || [];
        if (val) { const cur = val.value; val.innerHTML = opt(vl.map(v => [v, VALUE_L[v].replace(/^l’/, '').replace(/^le /, '')]), vl.includes(cur) ? cur : vl[0]); }
    }
    /** reprendre un réglage gardé dans le bloc ouvert : ce qu'on compte, critères, groupe, période, données en plus */
    function applyQ(box, q0) {
        const q = norm({...read(box), ...q0}), set = (k, v) => { const el = box.querySelector(`[data-dgo="${k}"]`); if (el) el.value = v; };
        const w = box.querySelector('[data-dgo="what"]'); if (w && ![...w.options].some(o => o.value === q.what)) w.insertAdjacentHTML('beforeend', `<option value="${esc(q.what)}">${esc(mLabel(q.what))}</option>`);
        set('what', q.what); set('pop', q.pop); set('from', q.from); set('to', q.to); set('cert', q.cert); set('search', q.search);
        const b = box.querySelector('[data-dgo="by"]'); if (b) b.dataset.what = '';
        refresh(box); set('mval', q.mval); if (q.unit) set('unit', q.unit);
        if (q.root) { const pk = box.querySelector('input[name="dgo_root"]')?.closest('.pk'); if (pk) try { PK().pickerSet(pk, q.root); } catch (_) {} }
        if (box.querySelector('[data-dgo-rules]')) { const c = critOf(box); if (c) c.set({rules: q.rules, match: q.match}, {silent: true, keepHistory: true}); else box._rules = clone(q.rules); }
        if (box.querySelector('[data-dgo-morelist]')) { box._more = clone(q.more); box._paintMore?.(); }
    }
    /** relie le bloc : chaque changement → onChange(q) */
    function bind(box, {cfg = {}, onChange = null} = {}) {
        if (!box) return;
        box._cfg = cfg; box._names = box._names || {};
        const fire = () => { refresh(box); onChange?.(read(box)); };
        // « ＋ Ajouter un critère » : le composant commun (ext.criteria) ; chaque changement relit le bloc, ↶ défait
        if (box.querySelector('[data-dgo-rules]')) { const c = critOf(box); c?.onChange(() => fire()); if (c) { loadRuleMeta();
            // le compte en direct, croisé avec le groupe de personnes du bloc (« 12 dans ce groupe »)
            c.setGroup?.(() => { const g = dgParams(read(box), {period: false}); delete g.dg_rules; delete g.dg_match; return g.dg_pop ? g : null; });
            box.addEventListener('change', e => { if (e.target.matches('[data-dgo="pop"], [data-dgo="gens"]')) c.recount?.(); });
            box.addEventListener('picker-change', e => { if (!e.target.closest?.('[data-crit]')) c.recount?.(); }); } }
        // « ＋ Ajouter une donnée » et « ＋ Un calcul » : la liste est gardée sur le bloc (box._more)
        const mlist = box.querySelector('[data-dgo-morelist]');
        if (mlist) {
            box._more = clone(box._q?.more || read(box).more || []);
            const paintMore = () => { const q = read(box); mlist.innerHTML = q.more.map((m, i) => moreItem(m, i, moreNames(q))).join(''); };
            box._paintMore = paintMore;
            box.querySelector('[data-dgo-addmore]')?.addEventListener('click', () => { const used = new Set([read(box).what, ...box._more.map(m => m.what)]); const nx = ['deaths', 'marriages', 'births', 'baptisms', 'burials'].find(w => !used.has(w)) || 'deaths';
                box._more.push({what: nx, label: '', color: ''}); paintMore(); fire(); });
            box.querySelector('[data-dgo-addcalc]')?.addEventListener('click', () => { if (!box._more.some(m => !m.op)) box._more.push({what: read(box).what === 'births' ? 'deaths' : 'births', label: '', color: ''}); // un calcul a besoin de deux données
                box._more.push({op: 'div', a: 0, b: box._more.findIndex(m => !m.op) + 1, label: '', color: ''}); paintMore(); fire(); });
            mlist.addEventListener('change', e => { const it = e.target.closest('[data-dgm-i]'), f = e.target.dataset.dgmF; if (!it || !f) return; const m = box._more[Number(it.dataset.dgmI)]; if (!m) return;
                m[f] = ['a', 'b'].includes(f) ? Number(e.target.value) || 0 : e.target.value; if (f !== 'label' && f !== 'color') paintMore(); fire(); });
            mlist.addEventListener('input', e => { const it = e.target.closest('[data-dgm-i]'); if (it && e.target.dataset.dgmF === 'label') { const m = box._more[Number(it.dataset.dgmI)]; if (m) m.label = e.target.value; } });
            mlist.addEventListener('click', e => { const it = e.target.closest('[data-dgm-i]'); if (!it || !e.target.closest('[data-dgm-del]')) return; const i = Number(it.dataset.dgmI); box._more.splice(i, 1);
                box._more.forEach((m, j) => { if (m.op && j >= i) { if (m.a > i) m.a--; else if (m.a === i + 1) m.a = 0; if (m.b > i) m.b--; else if (m.b === i + 1) m.b = 0; } }); paintMore(); fire(); });
        }
        // 💾 Mes données enregistrées : garder, reprendre, renommer, supprimer (↶ Annuler)
        const repaintSaved = () => { const r = box.querySelector('[data-dgo-row="saved"]'); if (r) { const tmp = document.createElement('div'); tmp.innerHTML = savedRow(); r.replaceWith(tmp.firstElementChild); }
            const w = box.querySelector('[data-dgo="what"]'); if (w) { const cur = w.value; w.innerHTML = whatOptions(cur, cfg); w.value = cur; } };
        box.addEventListener('click', async e => {
            const ask = (o) => A()?.askText ? A().askText(o) : Promise.resolve(window.prompt(o.title, o.value || ''));
            if (e.target.closest('[data-dgo-save]')) { const q = read(box); const name = String(await ask({title: i18n('Garder ce réglage'), message: i18n('Un nom pour le reprendre dans n’importe quel diagramme.'), value: summary(q, {fields: ['what', 'rules', 'pop', 'more']}).replace(/\.$/, '').slice(0, 60), okLabel: i18n('💾 Garder')}) || '').trim();
                if (!name) return; savedAdd(name, q); repaintSaved(); A()?.toast?.(i18n('✓ « {n} » gardé.', {n: name})); return; }
            const pick = box.querySelector('[data-dgo-savedpick]'), id = pick?.value || '';
            if (e.target.closest('[data-dgo-saveren]')) { const it = savedGet(id); if (!it) return pick?.focus(); const name = String(await ask({title: i18n('Renommer'), value: it.name, okLabel: i18n('Renommer')}) || '').trim(); if (name) { savedRename(id, name); repaintSaved(); } return; }
            if (e.target.closest('[data-dgo-savedel]')) { if (!savedGet(id)) return pick?.focus(); savedDelete(id, repaintSaved); repaintSaved(); }
        });
        const applySaved = id => { const it = savedGet(id); if (!it) return; applyQ(box, it.q); fire(); };
        box.addEventListener('change', e => { if (e.target.matches('[data-dgo-savedpick]')) { if (e.target.value) applySaved(e.target.value); return; }
            if (e.target.matches('[data-dgo="what"]') && e.target.value.startsWith('saved:')) { applySaved(e.target.value.slice(6)); return; } });
        if (!META) loadMeta().then(() => { if (!box.isConnected) return; datalists(); const w = box.querySelector('[data-dgo="what"]'); if (w && !box._cfg?.locked) { const cur = w.value; w.innerHTML = whatOptions(cur, cfg); w.value = cur; } const r = box.querySelector('[data-dgo-row="mval"]'); if (r) r.dataset.need = '?'; refresh(box); }); else datalists();
        box.addEventListener('change', e => { if (e.target.matches('[data-dgo-addrule], [data-dgo-savedpick], [data-dgm-f]') || e.target.closest('[data-dgo-morelist], [data-crit]')) return; if (e.target.matches('[data-dgo="what"]')) { if (e.target.value.startsWith('saved:')) return; const b = box.querySelector('[data-dgo="by"]'); if (b) b.dataset.what = ''; } fire(); });
        box.addEventListener('input', e => { if (e.target.matches('input[type=range], input[data-ui-date], input[type=search]')) { UI()?.clearFieldError?.(e.target); onChange?.(read(box)); } });
        box.addEventListener('picker-change', e => {
            if (e.target.closest?.('[data-crit]')) return; // la case d'un lieu dans un critère : lue par le composant
            const n = e.detail?.name, it = e.detail?.item, items = e.detail?.items;
            if (n === 'dgo_root') box._names.rootName = it?.title || '';
            if (n === 'dgo_label') box._names.labelName = it?.title || '';
            if (n === 'dgo_list') box._names.listName = it?.title || '';
            if (n === 'dgo_ids') box._names.idsCount = Array.isArray(items) ? items.length : String(e.detail?.value || '').split(',').filter(Boolean).length;
            UI()?.clearFieldError?.(e.target); fire();
        });
        refresh(box);
    }

    /* ─── La phrase du réglage (« Personnes nées entre 1800 et 1900, mes ancêtres, par département, 10 premiers ») ─── */
    function popText(q) {
        const root = q.root && q.root !== startId() && q.rootName ? q.rootName : '';
        const gens = q.gens ? ' ' + (q.gens > 1 ? i18n('({n} générations)', {n: q.gens}) : i18n('({n} génération)', {n: q.gens})) : '';
        switch (q.pop) {
            case 'anc': return (root ? i18n('les ancêtres de {name}', {name: root}) : i18n('mes ancêtres', {ctx: 'critere'})) + gens;
            case 'desc': return (root ? i18n('les descendants de {name}', {name: root}) : i18n('mes descendants', {ctx: 'critere'})) + gens;
            case 'pat': return (root ? i18n('la branche paternelle de {name}', {name: root}) : i18n('ma branche paternelle')) + gens;
            case 'mat': return (root ? i18n('la branche maternelle de {name}', {name: root}) : i18n('ma branche maternelle')) + gens;
            case 'label': return q.labelName ? i18n('l’étiquette « {name} »', {name: q.labelName}) : i18n('une étiquette', {ctx: 'critere'});
            case 'list': return q.listName ? i18n('la liste « {name} »', {name: q.listName}) : i18n('une de mes listes', {ctx: 'critere'});
            case 'search': return q.search ? i18n('les noms qui contiennent « {q} »', {q: q.search}) : i18n('une recherche', {ctx: 'critere'});
            case 'people': { const n = q.idsCount || String(q.ids || '').split(',').filter(Boolean).length; return n > 1 ? i18n('{n} personnes choisies', {n}) : i18n('{n} personne choisie', {n}); }
            default: return i18n('toute ma base');
        }
    }
    function summary(q0, cfg = {}) {
        const q = norm(q0), F = new Set(cfg.fields || ORDER), parts = [];
        if (cfg.locked) {
            parts.push(cfg.source ? i18n(cfg.source) : i18n('Un graphique de l’app'));
        } else if (F.has('what')) {
            const p = periodText(q, q.what === 'persons'), w = WHAT_SUM[q.what] ? i18n(WHAT_SUM[q.what]) : mLabel(q.what) + (q.mval ? ` « ${q.mval} »` : ''), wl = window.LCNDA_I18N?.lang === 'de' ? w : w.toLowerCase();
            const head = ['avg', 'median'].includes(q.unit) && !isMeasure(q.what) ? i18n(q.unit === 'avg' ? 'Moyenne de {value} ({what})' : 'Médiane de {value} ({what})', {value: i18n(VALUE_L[q.value]), what: `${wl}${p ? ' ' + p : ''}`}) : `${w}${p ? ' ' + p : ''}`;
            parts.push(head + (q.distinct && ['baptisms', 'burials', 'events'].includes(q.what) ? ', ' + i18n('chaque personne une fois') : ''));
        } else if (cfg.source) parts.push(i18n(cfg.source));
        const crit = F.has('rules') && !cfg.locked ? rulesText(q) : '';
        if (F.has('pop') && !cfg.locked && !(crit && !q.pop)) parts.push(popText(q));
        if (crit) parts.push(crit);
        if (!F.has('what') && F.has('period') && !cfg.locked) { const p = periodText(q, cfg.period === 'birth'); if (p) parts.push(cfg.period === 'birth' ? i18n('personnes {p}', {p}) : p); }
        if (F.has('by') && !cfg.locked && BY_SUM[q.by]) parts.push(i18n(BY_SUM[q.by]));
        if (F.has('series') && !cfg.locked && q.series) parts.push(q.series === 'sex' ? i18n('une série par sexe') : i18n('une série par siècle'));
        if (F.has('more') && !cfg.locked && q.more.length) parts.push(i18n('avec : {list}', {list: moreNames(q).slice(1).join(', ')}));
        if (isMeasure(q.what) && q.cert) parts.push(q.cert === 'proved' ? i18n('prouvé seulement') : i18n('probable ou prouvé'));
        if (F.has('sort') && q.sort) parts.push(i18n(SORT_SUM[q.sort]));
        if (F.has('limit')) parts.push(q.limit ? i18n(q.limit > 1 ? (q.others ? '{n} premiers et « Autres »' : '{n} premiers') : (q.others ? '{n} premier et « Autres »' : '{n} premier'), {n: q.limit}) : i18n('toutes les valeurs'));
        if (F.has('empty') && q.empty) parts.push(i18n('« Inconnu » montré'));
        if (F.has('unit') && q.unit === 'pct') parts.push(i18n('en %', {ctx: 'unite'}));
        if (F.has('live') && q.live) parts.push(i18n('tenu à jour'));
        const s = parts.filter(Boolean).join(', ');
        const found = Number.isFinite(cfg.found) ? ` — ${A()?.plural ? A().plural(cfg.found, 'personne trouvée', 'personnes trouvées') : cfg.found + ' personnes'}` : '';
        return s ? s.charAt(0).toUpperCase() + s.slice(1) + found + '.' : '';
    }

    /* ─── Des paires [valeur, nombre] déjà comptées (exemples, statistiques de l'app, mes graphiques) ─── */
    const EMPTY_RE = /^(|\(vide\)|\(sans nom\)|inconnu|sans nom|sans prénom|non renseigné|pays non renseigné|naissance sans lieu|décès sans lieu|aucune? .* renseignée?)$/i;
    function post(pairs, q0) {
        const q = norm(q0); let list = (pairs || []).map(([v, n]) => [String(v ?? ''), Number(n) || 0]);
        let others = 0; const oi = list.findIndex(([v]) => v === 'autres'); if (oi >= 0) { others = list[oi][1]; list.splice(oi, 1); } // le « autres » déjà compté par la source : remis à la fin
        if (!q.empty) list = list.filter(([v]) => !EMPTY_RE.test(v.trim()));
        const timeish = list.length > 1 && list.every(([v]) => /^-?\d/.test(v) || /siècle|s\.$/.test(v));
        const sort = q.sort || '';
        const num = v => parseFloat(String(v).replace(/[^\d.-]/g, '')) || 0;
        if (sort === 'big') list.sort((a, b) => b[1] - a[1]); else if (sort === 'small') list.sort((a, b) => a[1] - b[1]);
        else if (sort === 'az') list.sort((a, b) => a[0].localeCompare(b[0], 'fr', {numeric: true})); else if (sort === 'za') list.sort((a, b) => b[0].localeCompare(a[0], 'fr', {numeric: true}));
        else if (sort === 'natural' && timeish) list.sort((a, b) => num(a[0]) - num(b[0]));
        if (q.limit > 0 && list.length > q.limit) { others += list.slice(q.limit).reduce((n, e) => n + e[1], 0); list = list.slice(0, q.limit); }
        if (others && q.others) list.push(['Autres', others]);
        if (q.unit === 'pct') { const tot = list.reduce((n, e) => n + e[1], 0); list = list.map(([v, n]) => [v, tot ? Math.round(n / tot * 1000) / 10 : 0]); }
        return list;
    }
    /** des réglages qui changent quelque chose aux paires (sinon rien n'est gardé : les anciens diagrammes restent tels quels) */
    const postOf = q => { const n = norm(q), out = {}; if (n.sort) out.sort = n.sort; if (n.limit) { out.limit = n.limit; out.others = n.others; } if (n.empty) out.empty = true; if (n.unit === 'pct') out.unit = 'pct'; return Object.keys(out).length ? out : null; };

    /* ─── « 🧮 Compter dans ma base » ─── */
    const mem = new Map();
    function count(q0) {
        const q = norm(q0);
        if (q.more.length) { // plusieurs données : une lecture par donnée (gardée en mémoire), puis les calculs ici
            const base = {...q, more: [], series: '', limit: 0, others: false, sort: q.sort || ''};
            const asks = [count1(base), ...q.more.filter(m => !m.op).map(m => count1({...base, what: m.what, unit: 'count', value: '', mval: m.mval ?? q.mval}))];
            return Promise.all(asks).then(rs => { const c = combine(rs, q.more, moreNames(q));
                return {...rs[0], rows: c.rows, series: c.series, multi: true, colors: [PAL[0], ...q.more.map((m, i) => m.color || PAL[(i + 1) % PAL.length])], counted: rs.reduce((t, r) => t + (Number(r.counted) || 0), 0)}; });
        }
        return count1(q);
    }
    function count1(q0) {
        const p = params(q0), key = JSON.stringify(p) + (ext.criteriaPanelKey?.() || ''), hit = mem.get(key); // + les critères d'un panneau (ajoutés à la demande)
        const used = d => (ext.criteriaMarkUsed ? ext.criteriaMarkUsed(d) : d);
        if (hit && Date.now() - hit.t < 60000) return hit.p.then(used);
        const pr = A().api('diagram_app_count', p).catch(e => { mem.delete(key); throw e; });
        mem.set(key, {t: Date.now(), p: pr}); if (mem.size > 30) mem.delete(mem.keys().next().value);
        return pr.then(used);
    }
    /** la réponse du serveur → le tableau du diagramme (une ou plusieurs séries, selon le type) */
    function toSpec(spec, res, label = '') {
        const s = clone(spec), kind = s.kind, keep = (s.rows || []).reduce((m, r) => { const k = r.label ?? r.name ?? r.word; if (k !== undefined && r.color) m[k] = r.color; return m; }, {});
        const rows = res?.rows || [], names = res?.series || [];
        if (names.length && multiSeries(kind)) {
            s.rows = rows.map(r => { const o = {label: r.label, color: keep[r.label] || ''}; (r.values || []).forEach((v, i) => { o['s' + i] = v === null ? '' : v; if (r.ids_s?.[i]) o['ids' + i] = r.ids_s[i]; }); if (r.nd?.some(Boolean)) o.note = i18n(NO_FIG); return o; });
            const old = s.series || [];
            s.series = names.map((n, i) => ({name: n, ...(res.colors?.[i] ? {color: res.colors[i]} : old[i]?.color ? {color: old[i].color} : n === 'Hommes' ? {color: '#4e79a7'} : n === 'Femmes' ? {color: '#e15759'} : {})}));
            return s;
        }
        // une seule série possible (camembert…) : la dernière donnée de la liste (souvent le calcul)
        const pick = res?.multi ? Math.max(0, names.length - 1) : -1;
        const pairs = rows.map(r => [r.label, pick >= 0 ? (r.values?.[pick] ?? 0) : r.value]).filter(([, v]) => v !== null);
        const out = ext.diagramFillFrom ? ext.diagramFillFrom(s, pairs, label) : s;
        // les personnes derrière chaque barre (un clic ouvre leur liste)
        const idsOf = new Map(rows.filter(r => r.ids).map(r => [String(r.label), r.ids]));
        if (idsOf.size) (out.rows || []).forEach(r => { const k = String(r.label ?? r.name ?? r.word ?? ''); if (idsOf.has(k)) r.ids = idsOf.get(k); });
        // le nom de la série : ce qu'on compte (sauf un nom donné à la main)
        const smp = (() => { try { return R()?.KINDS?.[kind]?.sample?.()?.series?.[0]?.name || ''; } catch (_) { return ''; } })(), cur = out.series?.[0]?.name || '';
        const auto = [...Object.values(WHAT_SUM), ...MESURES.map(m => i18n(m[1]))].flatMap(w => [w, w + ' (%)']).concat(['Moyenne', 'Médiane', 'Nombre', smp]);
        if (out.series && (!cur || auto.includes(cur)) && res?.what) out.series = [{...out.series[0], name: pick >= 0 ? names[pick] : ({pct: sumOf(res.what) + ' (%)', avg: 'Moyenne', median: 'Médiane'}[res.unit] || sumOf(res.what))}, ...out.series.slice(1)];
        if (res?.unit_label && (R()?.KINDS?.[kind]?.options || []).some(o => o.k === 'unit')) out.o = {...(out.o || {}), unit: res.unit_label === '%' ? '%' : ' ' + res.unit_label};
        return out;
    }

    /* ─── Les dg_* du bloc ouvert (pour les données propres à chaque type) ─── */
    let current = null;
    function extra(spec) {
        if (spec && spec.__dg) return {...spec.__dg};
        const box = current?.isConnected ? current : null; if (!box) return {};
        const q = read(box), c = box._cfg || {};
        return dgParams(q, {period: c.period !== 'own'});
    }
    const setCurrent = box => { current = box; };

    /* ─── Les panneaux propres à chaque type : quels réglages communs, et où sont leurs anciens champs ─── */
    const GEO = {go: '[data-dgm-go]', hide: ['[data-dgm-anc]', '.dgm-period'], own: ['[data-dgm-from]', '[data-dgm-to]'], period: 'own', live: '[data-dgm-live]'};
    const C2 = {go: '[data-c2-go]', hide: ['[data-c2="anc"]', '.c2-period'], own: ['[data-c2="from"]', '[data-c2="to"]'], period: 'own'};
    const GN = {go: '[data-gn-go]', hide: ['[data-gn="scope"]', 'gn_root'], period: 'event', more: true}; // more : « ＋ Ajouter une donnée » (moreDates)
    const FAM = {go: '[data-dfa-go]', hide: ['[data-dfa="scope"]', 'dfa_root'], root: 'dfa_root'};
    const CUSTOM = {
        choropleth: GEO, flowmap: GEO, bubblemap: GEO, cartogram: GEO,
        dotmap: C2, hexmap: C2, godnames: C2, causesun: C2,
        calendar: GN, monthrose: GN, spiral: GN,
        fasurvie: {...FAM, period: 'birth'}, fametiers: {...FAM, period: false}, famariages: {...FAM, period: false},
        famois: {...FAM, hide: [...FAM.hide, '.dfa-period'], own: ['[data-dfa="from"]', '[data-dfa="to"]'], period: 'own'},
        crises: {go: '[data-dm-go]', hide: ['.dmo-period'], own: ['[data-dm="from"]', '[data-dm="to"]'], period: 'own', more: true},
        alivepyr: {go: '[data-dm-go]', period: false}, chord: {go: '[data-dm-go]', period: false}, violin: {go: '[data-dm-go]', period: 'birth'},
        // D23–D31 (heritage-diagram-vie.js) : même bouton que D1–D8, leurs propres « Personnes comptées » et personne de départ cachés
        ...Object.fromEntries([['vieenfants', 'birth'], ['viefratries', 'event'], ['viesaisons', 'event'], ['vieveuvage', 'event'], ['viedurees', 'event'], ['vieparents', 'birth'], ['vieavant', 'event'], ['vieecart', 'event']]
            .map(([k, period]) => [k, {go: '[data-dfa-go]', hide: ['[data-dvi="scope"]', 'dvi_root'], root: 'dvi_root', period}])),
    };
    // les types dont « 🌳 Des données de mon arbre » (kind.app) accepte le groupe et la période (lib/diagram_chiffres.php, diagram_adn_chiffres.php)
    const TREE = new Set(['bump', 'stream', 'histogram', 'boxplot', 'dumbbell', 'slope', 'waterfall', 'beeswarm', 'smallmult', 'ridgeline', 'marimekko', 'dotplot', 'nightingale', 'mobility']);
    const treeFields = kind => TREE.has(kind) ? ['pop', 'rules', 'period', 'live'] : [];
    /** les champs communs d'un type à panneau propre (rien = le type n'en a pas l'usage) */
    const customFields = kind => { const c = CUSTOM[kind]; return c ? ['pop', 'rules', ...(c.period ? ['period'] : []), ...(c.more ? ['more'] : [])] : []; };

    /** le bloc ajouté au panneau propre d'un type ; les anciens champs (« Seulement mes ancêtres », années) cachés et tenus à jour */
    /** ce qu'un panneau propre garde dans le diagramme (spec.dgq) : groupe, critères, période — relu à la réouverture */
    const KEEP_Q = ['pop', 'root', 'gens', 'label', 'list', 'search', 'ids', 'from', 'to', 'rules', 'match', 'more'];
    const keepQ = q => { const out = {}; KEEP_Q.forEach(k => { const v = q?.[k]; if (v !== undefined && v !== DEF[k] && !(Array.isArray(v) && !v.length) && v !== '') out[k] = clone(v); }); return out; };
    function adopt(pane, kind, {onChange = null, q: q0 = null} = {}) {
        const c = CUSTOM[kind]; if (!c || !pane) return null;
        const go = pane.querySelector(c.go); if (!go) return null;
        const hideEl = sel => { const el = /^[a-z_]+$/.test(sel) ? pane.querySelector(`input[name="${sel}"]`)?.closest('.pk') : pane.querySelector(sel); if (!el) return null;
            const holder = el.matches('.pk') ? el : el.closest('label') || el; holder.hidden = true; holder.classList.add('h-dgo-legacy');
            if (el.matches('.pk')) { const labEl = el.previousElementSibling; if (labEl?.classList.contains('pk-lab')) { labEl.hidden = true; labEl.classList.add('h-dgo-legacy'); } }
            return el; };
        (c.hide || []).forEach(hideEl);
        const fields = customFields(kind), cfg = {fields, kind, period: c.period};
        const host = document.createElement('div'); host.className = 'h-dgo-host'; host.innerHTML = html({...DEF, limit: 0, ...(q0 && typeof q0 === 'object' ? keepQ(q0) : {})}, cfg);
        go.before(host);
        const box = host.querySelector('[data-dgo-box]');
        if (c.more) host.querySelectorAll('[data-dgo-addcalc]').forEach(b => { b.hidden = true; }); // des dates, pas des nombres par catégorie : pas de calcul ici
        const liveEl = c.live ? pane.querySelector(c.live)?.closest('label') : null; if (liveEl) box.append(liveEl); // « Tenir à jour » en dernier, comme partout
        const sync = () => {
            const q = read(box);
            if (c.own) { const f = fromYear(q.from), t = toYear(q.to); const [a, b] = c.own.map(s => pane.querySelector(s)); if (a) a.value = f === null ? '' : String(f); if (b) b.value = t === null ? '' : String(t); }
            if (c.root) { const legacy = pane.querySelector(`input[name="${c.root}"]`)?.closest('.pk'); if (legacy && q.root) { try { PK().pickerSet(legacy, q.root); } catch (_) {} } }
            onChange?.(q);
        };
        bind(box, {cfg, onChange: sync});
        go.addEventListener('click', e => { current = box; if (!check(box)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); // avant l'écouteur du type
        current = box; sync();
        return box;
    }

    /* ─── ＋ Plusieurs données dans un panneau propre (🗓 calendrier, 🌸 rose des mois, 🌀 spirale, 📉 crises : CUSTOM[…].more) ───
     * Chaque donnée en plus est lue par ses dates (api diagram_app_count&out=dates : [« année-mois-jour », nombre], mois et jour à 00
     * quand ils manquent), avec le groupe, les critères et la période du bloc commun ; le type la dessine à part (sa couleur, sa légende). */
    const datesMem = new Map();
    function dates(what, q0 = {}) {
        const key = String(what || ''), saved = key.startsWith('saved:');
        const p = saved ? {...savedParams(key), out: 'dates'} : {...params({...q0, what: key, more: [], series: '', limit: 0, unit: 'count', value: ''}), out: 'dates'};
        const k = JSON.stringify(p) + (ext.criteriaPanelKey?.() || ''), hit = datesMem.get(k); if (hit) return hit;
        const pr = Promise.resolve(A().api('diagram_app_count', p)).then(r => { if (r?.error) throw new Error(r.error); return r; }).catch(e => { datesMem.delete(k); throw e; });
        datesMem.set(k, pr); if (datesMem.size > 40) datesMem.delete(datesMem.keys().next().value);
        return pr;
    }
    /** les données en plus du bloc ouvert (celui du bouton qu'on vient de cliquer) → [{what, name, color, dates}] ; [] sans donnée en plus */
    async function moreDates(kind, box0 = null) {
        const box = box0 || (current?.isConnected ? current : null); if (!box || !CUSTOM[kind]?.more) return [];
        const q = read(box), seen = new Set();
        const list = (q.more || []).map((m, i) => ({m, i})).filter(x => !x.m.op);
        const got = await Promise.all(list.map(({m}) => dates(m.what, q)));
        return list.map(({m, i}, j) => { let name = String(m.label || sumOf(realWhat(m.what)) || m.what).slice(0, 60); while (seen.has(name)) name += ` (${letter(i + 1)})`; seen.add(name);
            return {what: m.what, name, color: m.color || PAL[(i + 1) % PAL.length], dates: Array.isArray(got[j]?.dates) ? got[j].dates : [], noDate: Number(got[j]?.no_date) || 0}; });
    }
    /** « 1850-05-07 » → {y, m, d} (m, d : 0 quand inconnus) ; null sinon */
    const dateParts = t => { const x = String(t || '').match(/^(-?\d{1,4})-(\d{2})-(\d{2})$/); return x ? {y: Number(x[1]), m: Number(x[2]), d: Number(x[3])} : null; };

    /* ─── 🗺️ Les cartes : le même catalogue dans « Ce qui est compté » (⚙️ Réglages) et le même bloc dans « Depuis l'app » ───
     * Une mesure choisie est lue dans ta base (api diagram_app_count&out=items : chaque chose comptée avec son lieu), gardée en
     * mémoire pour la séance (une lecture par mesure et par filtres), puis mise à la place des lignes de la carte avant le dessin
     * (kind.resolve) : la carte dessine comme d'habitude. Les anciens réglages (births, n, all…) restent ceux de la carte. */
    const itemsMem = new Map();
    const realWhat = k => String(k || '').startsWith('saved:') ? (savedGet(String(k).slice(6))?.q?.what || '') : k;
    const unitOfOpt = k => UNIT_OF(realWhat(k));
    /** les filtres d'une carte : ceux de « Depuis l'app » (spec.mq) puis ceux des réglages (o.mPop, o.mFrom…) */
    function mapFilters(spec) {
        const o = spec?.o || {}, mq = spec?.mq && typeof spec.mq === 'object' ? spec.mq : {}, f = {...mq};
        if (o.mPop !== undefined && o.mPop !== null) f.pop = o.mPop; if (o.mFrom) f.from = String(o.mFrom); if (o.mTo) f.to = String(o.mTo);
        if (o.mCert) f.cert = o.mCert; if (o.mVal) f.mval = String(o.mVal); if (o.mSex) f.msex = o.mSex;
        // 🎯 une carte qui a ses propres années (De l'année… À l'année) : ce sont aussi celles des données de ma base (une seule case « Années »)
        const DS = ext.diagramSource, yk = DS ? (R()?.KINDS?.[spec?.kind]?.options || []).filter(x => DS.role(spec.kind, x.k, x) === 'years' && !DS.migrated(spec.kind, x.k)).map(x => x.k) : [];
        const ownOn = !(yk.includes('period') && o.period !== 'custom'), yo = v => (v === undefined || v === null || v === '' ? null : fromYear(v)); // le croisement des deux (aucun ancien diagramme ne change)
        if (ownOn && yk.includes('from') && yo(o.from) !== null) { const a = fromYear(f.from); f.from = String(a === null ? yo(o.from) : Math.max(a, yo(o.from))); }
        if (ownOn && yk.includes('to') && yo(o.to) !== null) { const b = toYear(f.to), c = toYear(o.to); f.to = String(b === null ? c : Math.min(b, c)); }
        return f;
    }
    /** les choses comptées d'une mesure (ou d'un réglage gardé), avec leur lieu : {items: [[personne, lieu, année, valeur, poids]], places, people} */
    function items(key, f = {}) {
        const sv = String(key || '').startsWith('saved:') ? savedGet(String(key).slice(6)) : null;
        const q = norm({...(sv ? sv.q : {}), ...f, what: sv ? sv.q.what : key, ...(sv ? {mval: f.mval || sv.q.mval || ''} : {})});
        const p = {what: q.what, out: 'items', ...dgParams(q), ...(q.rules.length ? {rules: JSON.stringify(q.rules), match: q.match} : {}), ...(q.mval ? {mval: q.mval} : {}), ...(q.cert ? {cert: q.cert} : {}), ...(['male', 'female'].includes(f.msex) ? {msex: f.msex} : {}), ...(f.months ? {months: 1} : {})};
        const k = JSON.stringify(p) + (ext.criteriaPanelKey?.() || ''), hit = itemsMem.get(k); if (hit) return hit;
        const pr = Promise.resolve(A().api('diagram_app_count', p)).then(r => { if (r?.error) throw new Error(r.error); return r; }).catch(e => { itemsMem.delete(k); throw e; });
        itemsMem.set(k, pr); if (itemsMem.size > 60) itemsMem.delete(itemsMem.keys().next().value);
        return pr;
    }
    const WORD = {b: ['naissance', 'BIRT'], d: ['décès', 'DEAT'], m: ['mariage', 'MARR'], e: ['événement', 'RESI'], l: ['domicile', 'RESI']};
    /** la réponse → des lignes d'événements (lieu, date, sorte, personne) et la position des lieux ; agg : une ligne par lieu (Nombre) */
    function mapRows(r, key, {agg = false} = {}) {
        const fold = ext.diagramCartesPlus2?.H?.fold || (x => String(x).toLowerCase()), P = r?.places || {}, cnt = new Map();
        Object.values(P).forEach(p => cnt.set(fold(p[0]), (cnt.get(fold(p[0])) || 0) + 1));
        const names = new Map(), places = {};
        Object.entries(P).forEach(([id, p]) => { const n = cnt.get(fold(p[0])) > 1 && p[4] ? `${p[0]} (${p[4]})` : p[0]; names.set(Number(id), n); places[fold(n)] = {lat: p[2], lon: p[3], n}; });
        const [word, tag] = WORD[MBY.get(realWhat(key))?.[6] || 'e'] || WORD.e;
        const list = (r?.items || []).filter(x => names.has(Number(x[1])));
        if (agg) { const u = unitOfOpt(key), g = new Map(); list.forEach(([, pl, , v, w]) => { const e = g.get(pl) || {n: 0, v: []}; e.n += Number(w ?? 1); if (v !== null && v !== undefined) e.v.push(Number(v)); g.set(pl, e); });
            return {rows: [...g].map(([pl, e]) => ({label: names.get(Number(pl)), zone: (P[pl] || [])[1] || '', n: String(aggValue(e, u))})), places}; }
        const rows = list.map(([pid, pl, y0, v, w, mo]) => { const y = y0 !== null && y0 !== undefined && mo > 0 && mo <= 12 ? `${y0}-${String(mo).padStart(2, '0')}` : y0, name = r.people?.[pid] || '', sn = (String(name).match(/(\p{Lu}[\p{Lu}'’ -]+)$/u) || ['', ''])[1].trim();
            return {label: names.get(Number(pl)), date: y === null || y === undefined ? '' : String(y), what: word, tag, name, surname: sn, pid: Number(pid) || 0, gen: '', zone: (P[pl] || [])[1] || '', plc: Number(pl), ms: key, ...(v !== null && v !== undefined ? {v: Number(v)} : {}), ...(Number(w ?? 1) !== 1 ? {w: Number(w)} : {})}; });
        return {rows, places};
    }
    /** une valeur par lieu ou par zone selon l'unité : nombre (somme des poids), moyenne, médiane, part en % */
    function aggValue(e, u) {
        if (u === 'avg' || u === 'share') { if (!e.v.length) return 0; const m = e.v.reduce((t, x) => t + x, 0) / e.v.length; return Math.round(m * (u === 'share' ? 100 : 1) * 10) / 10; }
        if (u === 'median') { if (!e.v.length) return 0; const v = [...e.v].sort((a, b) => a - b), n = v.length; return Math.round((n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) * 10) / 10; }
        return e.n;
    }
    /** des points (lignes d'une carte) → une valeur par clé, selon l'unité de la mesure (les cartes qui savent montrer une moyenne) */
    function aggBy(pts, keyOf, unit = 'count') { const g = new Map(); pts.forEach(p => { const k = keyOf(p); if (!k) return; const r = p.r || p, e = g.get(k) || {n: 0, v: []}; e.n += Number(r.w ?? 1); if (r.v !== undefined) e.v.push(Number(r.v)); g.set(k, e); });
        return new Map([...g].map(([k, e]) => [k, aggValue(e, unit)])); }
    const POPM = [['', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['desc', 'Mes descendants'], ['pat', 'Mes ancêtres côté père'], ['mat', 'Mes ancêtres côté mère']];
    const MAP_UNITS = ['count', 'sum', 'avg', 'median', 'share'];
    /** les cartes branchées : [sorte, réglages qui choisissent ce qu'on compte, valeur « tout » de la sorte (null : la carte lit elle-même ms), unités dessinables, forme (rows | agg)] */
    const MAPS = [['beforeafter', ['what'], null, ['count']], ['smallmaps', ['what'], null, ['count']], ['spikemap', ['what'], null, ['count', 'avg', 'median', 'share']], ['ratemap', ['what'], null, ['count']],
        ['bivarmap', ['a', 'b'], null, ['count', 'avg', 'median', 'share']], ['tilegrid', ['what'], null, MAP_UNITS],
        ['contourmap', ['ev'], '', ['count']], ['hotspotmap', ['what'], 'all', ['count']], ['dotdensity', ['mesure'], '', ['count']], ['voronoimap', ['mesure'], '', ['count']],
        ['minichartmap', ['mesure'], '', ['count']], ['animmap', ['mesure'], '', ['count']], ['map3d', ['mesure'], '', MAP_UNITS, 'agg'],
        ['seasonsmap', ['ev'], null, ['count'], 'rows', {months: true}]]; // 🌸 saisons : la date avec le mois (les choses comptées sans mois connu sont laissées de côté par la carte)
    const MAP_CFG = {};
    // les cartes qui dessinent TOUTES les données ajoutées (pas de « Donnée montrée ») : une petite carte, une barre, une couleur par donnée
    const MAP_ALL = new Set(['smallmaps', 'minichartmap', 'dotdensity']);
    const ALL_HINT = {smallmaps: 'Chaque donnée ajoutée a sa petite carte (même cadrage ; échelle commune ou une par carte : Réglages).', minichartmap: 'Chaque donnée ajoutée a sa barre dans chaque petit graphique, avec sa couleur.', dotdensity: 'Chaque donnée ajoutée a sa couleur de points, dans la légende.'};
    const isPicked = v => isMeasure(realWhat(v)) && (isMeasure(v) || String(v).startsWith('saved:'));
    /** brancher une carte : le menu rangé par groupe (ses choix d'avant en tête), les filtres communs, la lecture avant le dessin */
    function wireMap(kind, keys, all, units, shape = 'rows', more = {}) {
        const K = R()?.KINDS?.[kind]; if (!K || K._mesures) return false; K._mesures = true;
        MAP_CFG[kind] = {keys, all, units, shape, months: !!more.months};
        const only = m => !OLD_WHAT.has(m[0]); // les anciens choix de la carte restent les siens (en tête)
        const when = s => keys.some(k => isPicked(s.o?.[k]));
        const opts = Array.isArray(K.options) ? [...K.options] : [];
        keys.forEach(k => {
            let i = opts.findIndex(o => o.k === k), o0 = i >= 0 ? opts[i] : null;
            if (!o0) { o0 = {k, label: 'Ce qui est compté', type: 'select', choices: [['', shape === 'agg' ? 'Les nombres du tableau (conseillé)' : 'Les événements pris (conseillé)']]}; i = opts[0]?.k === 'rec' ? 1 : 0; opts.splice(i, 0, o0); }
            const first = (o0.choices || []).map(([v, l]) => [v, l]);
            const extra = MESURES.filter(m => isMeasure(m[0]) && units.includes(m[3]) && only(m)).map(m => [m[0], m[1]]);
            opts[i] = {...o0, label: o0.label === 'Quels événements' ? 'Ce qui est compté' : o0.label, choices: [...first, ...extra],
                groups: () => mGroups({first, units, only: m => isMeasure(m[0]) && only(m)})};
        });
        const at = Math.max(...keys.map(k => opts.findIndex(o => o.k === k))) + 1;
        opts.splice(at, 0, {k: 'mPop', label: 'Qui (pour les données de ma base)', type: 'select', choices: POPM, when},
            {k: 'mFrom', label: 'De l’année (données de ma base)', type: 'text', def: '1700', when}, {k: 'mTo', label: 'À l’année (données de ma base)', type: 'text', def: '1900', when},
            {k: 'mSex', label: 'Hommes ou femmes', type: 'select', choices: [['', 'Hommes et femmes'], ['male', 'Hommes'], ['female', 'Femmes']], when},
            {k: 'mCert', label: 'Certitude minimale', type: 'select', choices: CERT, when: s => keys.some(k => certOk(realWhat(s.o?.[k])))},
            {k: 'mVal', label: 'Quelle valeur (nom, prénom, métier, génération, secteur)', type: 'text', when: s => keys.some(k => ['surname', 'firstname', 'trade', 'gen', 'sector'].includes(NEED_OF(realWhat(s.o?.[k]))))});
        K.options = opts;
        const r0 = K.resolve;
        K.resolve = async spec => {
            const o = spec?.o || {}, used = [...new Set(keys.map(k => o[k]).filter(isPicked))];
            if (!used.length) return r0 ? r0(spec) : spec;
            const s = {...spec, o: {...o}, places: {...(spec.places || {})}}, f = {...mapFilters(spec), ...(MAP_CFG[kind]?.months ? {months: 1} : {})}; // months : la date avec le mois (🌸 saisons)
            const keepOld = keys.length > 1 && keys.some(k => !isPicked(o[k])); // carte à deux chiffres : un chiffre de la base, l'autre des lignes prises
            s.rows = keepOld ? (Array.isArray(spec.rows) ? [...spec.rows] : []) : []; if (!keepOld) { s.unplaced = []; s.o.__unplaced = 0; }
            try { const got = await Promise.all(used.map(k => items(k, f).then(r => [k, r])));
                got.forEach(([k, r]) => { const m = mapRows(r, k, {agg: shape === 'agg'}); s.rows.push(...m.rows); Object.assign(s.places, m.places); }); }
            catch (e) { s.o.__merr = String(e?.message || e).slice(0, 160); }
            if (all !== null) keys.forEach(k => { if (used.includes(o[k])) s.o[k] = all; });
            s.o.__mesure = Object.fromEntries(keys.filter(k => used.includes(o[k])).map(k => [k, {key: o[k], label: mLabel(o[k]), unit: unitOfOpt(o[k])}]));
            // ＋ plusieurs données, toutes dessinées (▦ une petite carte, ▦ une barre, ⁘ une couleur par donnée) : chaque ligne dit sa donnée (r.ser), spec.series leurs noms et couleurs
            const allM = MAP_ALL.has(kind) && used.length === 1 && keys.length === 1 ? mapMore(spec, used[0]).map((m, i) => ({m, i})).filter(x => !x.m.op) : [];
            if (allM.length) {
                try { const got = await Promise.all(allM.map(({m}) => items(m.what, f).then(r => mapRows(r, m.what, {agg: shape === 'agg'}))));
                    s.rows = s.rows.map(r => ({...r, ser: 0})); got.forEach((g, j) => { s.rows.push(...g.rows.map(r => ({...r, ser: j + 1}))); Object.assign(s.places, g.places); });
                    s.series = [{name: mLabel(used[0])}, ...allM.map(({m, i}) => ({name: String(m.label || mLabel(m.what)).slice(0, 60), color: m.color || PAL[(i + 1) % PAL.length]}))];
                    s.o.__multi = s.series.length; }
                catch (e) { s.o.__merr = String(e?.message || e).slice(0, 160); }
                if (!s.o.title || s.o.title === spec.o?.__mt) s.o.title = (s.series || []).map(x => x.name).join(' · ') || mLabel(used[0]);
                return r0 ? r0(s) : s;
            }
            // ＋ plusieurs données (spec.mq.more) : « Donnée montrée » (o.mShow) — une autre donnée, ou un calcul par lieu (A ÷ B…) montré comme une valeur par lieu
            try { const sh = await moreShown(spec, kind, used, keys, f, shape); if (sh) { s.rows = sh.rows; Object.assign(s.places, sh.places); s.o.__mesure[keys[0]] = sh.mesure; if (!o.title || o.title === spec.o?.__mt) s.o.title = sh.mesure.label; } }
            catch (e) { s.o.__merr = String(e?.message || e).slice(0, 160); }
            if (!s.o.title || s.o.title === spec.o?.__mt) { s.o.title = used.map(mLabel).join(' · '); }
            return r0 ? r0(s) : s;
        };
        // « Depuis l'app » : le même bloc d'options que les autres diagrammes (ce qu'on compte, critères, groupe, période)
        const fa = K.fromApp;
        if (fa?.bind && !fa._mesures) {
            const b0 = fa.bind; fa._mesures = true;
            fa.bind = (box, io) => { b0(box, io); try { const k = io?.spec?.()?.kind || kind; if (MAP_CFG[k]) adoptMap(box, k, io); } catch (_) {} }; // un même panneau peut servir à plusieurs cartes (vague 3)
        }
        return true;
    }
    /** ＋ plusieurs données d'une carte branchée : la liste (spec.mq.more), ses noms (A, B, calculs) et la donnée montrée */
    const mapMore = (spec, main) => (Array.isArray(spec?.mq?.more) && spec.mq.more.length ? norm({what: isMeasure(realWhat(main)) ? realWhat(main) : 'persons', more: spec.mq.more}).more : []);
    const calcOk = kind => (MAP_CFG[kind]?.units || []).includes('avg');
    function mapMoreNames(spec, kind, main) { const m = mapMore(spec, main).filter(x => !x.op || calcOk(kind)); if (!m.length) return []; return moreNames({what: realWhat(main), more: m}).map((n, i) => (i === 0 ? mLabel(main) : n)); }
    async function moreShown(spec, kind, used, keys, f, shape) {
        const o = spec?.o || {}, more = mapMore(spec, used[0]).filter(x => !x.op || calcOk(kind));
        if (!more.length || used.length !== 1 || keys.length !== 1) return null;
        const show = Math.max(0, Math.min(more.length, Math.round(Number(o.mShow)) || 0)); if (!show) return null;
        const m = more[show - 1];
        if (!m.op) { const r = await items(m.what, f), mr = mapRows(r, m.what, {agg: shape === 'agg'}); return {rows: mr.rows, places: mr.places, mesure: {key: m.what, label: m.label || mLabel(m.what), unit: unitOfOpt(m.what)}}; }
        const data = [used[0], ...more.filter(x => !x.op).map(x => x.what)];
        const got = await Promise.all(data.map(k => items(k, f).then(r => mapRows(r, k, {agg: true}))));
        const zoneOf = new Map(got.flatMap(g => g.rows.map(x => [x.label, x.zone]))), places = Object.assign({}, ...got.map(g => g.places));
        const names = mapMoreNames(spec, kind, used[0]), comb = combine(got.map(g => ({rows: g.rows.map(x => ({label: x.label, value: Number(x.n)}))})), more, names);
        const rows = comb.rows.filter(r => r.values[show] !== null && r.values[show] !== undefined).map(r => (shape === 'agg' ? {label: r.label, zone: zoneOf.get(r.label) || '', n: String(r.values[show])}
            : {label: r.label, date: '', what: '', tag: '', name: '', surname: '', pid: 0, gen: '', zone: zoneOf.get(r.label) || '', ms: used[0], v: r.values[show]}));
        return {rows, places, mesure: {key: used[0], label: comb.series[show] || names[show] || '', unit: 'avg'}};
    }
    /** le bloc commun dans le panneau « Depuis l'app » d'une carte : rien ne change tant que « Ce qu'on compte » reste sur le choix de la carte */
    function adoptMap(pane, kind, io) {
        const c = MAP_CFG[kind], go = pane.querySelector('[data-cq-go], [data-c2-go], [data-dgm-go]'); if (!c || !go || pane.querySelector('.h-dgo-host')) return null;
        // les choix propres de la carte (naissances, décès… : ceux qu'elle prenait d'habitude) en tête du menu : ce menu-ci est le seul « Ce qui est compté »
        const kOpt = (R()?.KINDS?.[kind]?.options || []).find(o => o.k === c.keys[0]);
        const own = (kOpt?.choices || []).filter(([v]) => !isMeasure(v) && !String(v).startsWith('saved:')).map(([v, l]) => [String(v ?? ''), l]);
        const first = own.length ? own : [['', 'Ce que cette carte prend d’habitude (conseillé)']];
        const ownVal = v => own.some(([x]) => x === String(v ?? ''));
        // 🎯 « Ce qui est compté » et les années propres de la carte sont dans le bloc en tête de l'onglet (heritage-diagram-source.js) : ici, seulement critères, groupe et période
        const ownYears = (R()?.KINDS?.[kind]?.options || []).some(o => ext.diagramSource?.role(kind, o.k, o) === 'years' && !ext.diagramSource?.migrated(kind, o.k));
        const cfg = {fields: ['what', 'rules', 'pop', ...(ownYears ? [] : ['period']), 'more'], kind, period: 'event', first, units: c.units, noSaved: false};
        const host = document.createElement('div'); host.className = 'h-dgo-host';
        const cur = io?.spec?.()?.o?.[c.keys[0]]; host.innerHTML = html({...DEF, what: isPicked(cur) ? cur : '', ...(io?.spec?.()?.mq || {})}, cfg);
        go.before(host);
        const box = host.querySelector('[data-dgo-box]');
        const w = box.querySelector('[data-dgo="what"]'); if (w && !isPicked(cur)) { const d = cur ?? kOpt?.def; w.value = ownVal(d) ? String(d ?? '') : (own[0]?.[0] ?? ''); }
        if (!calcOk(kind)) host.querySelectorAll('[data-dgo-addcalc]').forEach(b => { b.hidden = true; }); // une carte qui ne compte que des événements : pas de calcul par lieu
        if (MAP_ALL.has(kind)) host.querySelector('[data-dgo-row="more"]')?.insertAdjacentHTML('beforeend', `<p class="ui-hint" data-dgo-allhint>${esc(i18n(ALL_HINT[kind]))}</p>`); // toutes dessinées : pas de « Donnée montrée »
        // « Donnée montrée » : A (la première), B, C… ou un calcul — un bouton pour passer de l'une à l'autre (règle de l'interface)
        const paintShow = () => { host.querySelector('[data-dgo-mshow]')?.remove(); const sp = io?.spec?.() || {}, names = isPicked(cur) && !MAP_ALL.has(kind) ? mapMoreNames(sp, kind, cur) : []; if (names.length < 2) return;
            const l = document.createElement('label'); l.className = 'h-dgo-row'; l.dataset.dgoMshow = '';
            l.innerHTML = `<span class="h-dgo-lab">${esc(i18n('Donnée montrée'))}</span><select data-dgo-mshowsel>${names.map((n, i) => `<option value="${i}" ${Number(sp.o?.mShow || 0) === i ? 'selected' : ''}>${String.fromCharCode(65 + i)} · ${esc(n)}</option>`).join('')}</select>`;
            box.append(l); l.querySelector('select').addEventListener('change', e => { const s = io.spec(); s.o = {...(s.o || {}), mShow: Number(e.target.value) || 0}; (io.set || io.apply)(s); }); };
        paintShow();
        const single = !!(pane.closest?.('.h-dg-pane') || pane).querySelector?.(`[data-dgs-src] [data-opt="${c.keys[0]}"]`); // le menu du bloc 🎯 en tête : pas un deuxième « Ce qui est compté »
        const showRows = () => { const on = isPicked(box.querySelector('[data-dgo="what"]')?.value); if (single) box.querySelectorAll('[data-dgo-row="what"], [data-dgo-row="saved"]').forEach(r => { r.hidden = true; }); ['rules', 'pop', 'period', 'saved'].forEach(k => box.querySelectorAll(`[data-dgo-row="${k}"]`).forEach(r => { if (!on) r.hidden = true; })); };
        // le groupe, les critères et la période suivent tout de suite (gardés dans spec.mq) : plus besoin d'un deuxième « Qui » dans les réglages
        const keepMq = () => { const v = box.querySelector('[data-dgo="what"]')?.value || '';
            if (!isPicked(v)) { const s = io?.spec?.(); if (io?.set && s && !single && ownVal(v) && String(s.o?.[c.keys[0]] ?? kOpt?.def ?? '') !== v) { s.o = {...(s.o || {}), [c.keys[0]]: v}; io.set(s); } return; } // un choix propre de la carte : tout de suite, comme avant dans Réglages
            if (!io?.set) return; const q = read(box), s = io.spec();
            s.mq = {pop: q.pop, root: q.root, gens: q.gens, label: q.label, list: q.list, search: q.search, ids: q.ids, from: q.from, to: q.to, rules: q.rules, match: q.match, cert: q.cert, mval: q.mval, ...(q.more?.length ? {more: q.more} : {})}; if (q.mval) s.o = {...(s.o || {}), mVal: q.mval}; io.set(s); paintShow(); };
        bind(box, {cfg, onChange: () => { showRows(); keepMq(); }}); showRows();
        go.addEventListener('click', e => {
            const v = box.querySelector('[data-dgo="what"]')?.value || ''; if (!isPicked(v)) return; // le choix de la carte : son propre bouton
            e.stopImmediatePropagation(); e.preventDefault();
            if (!check(box)) return;
            const q = read(box), s = io.spec(); s.o = {...(s.o || {})};
            s.o[c.keys[0]] = v; s.mq = {pop: q.pop, root: q.root, gens: q.gens, label: q.label, list: q.list, search: q.search, ids: q.ids, from: q.from, to: q.to, rules: q.rules, match: q.match, cert: q.cert, mval: q.mval, ...(q.more?.length ? {more: q.more} : {})};
            ['mPop', 'mFrom', 'mTo', 'mCert', 'mVal'].forEach(k => delete s.o[k]);
            if (q.mval) s.o.mVal = q.mval;
            s.o.title = mLabel(v); s.o.__mt = s.o.title;
            const msg = pane.querySelector('[data-cq-msg]');
            items(v, mapFilters(s)).then(r => { if (msg) msg.textContent = '✓ ' + i18n('{n} comptés.', {n: String(r.counted ?? (r.items || []).length)}); }).catch(err => { if (msg) msg.textContent = '⚠️ ' + (err.message || err); });
            (io.apply || io.set)(s);
        }, true);
        return box;
    }
    /* ─── Les cartes qui suivent des personnes (➰ flux regroupés, 🚩 drapeaux) : « Qui est compté » = une mesure du catalogue qui compte des
     * personnes (hommes, femmes, mes ancêtres, un nom, un métier, les départs…), avec ses critères, son groupe et sa période. La carte garde
     * ses lignes (une par personne, avec pid) ; avant le dessin, seules les personnes comptées par la mesure restent. ─── */
    const PEOPLE_MAPS = ['flowsmap', 'flagmap'];
    const PEOPLE_CFG = {};
    const personMeasure = m => isMeasure(m[0]) && m[5] === 'person' && m[2] !== 'research' && !['mv_net'].includes(m[0]);
    function wirePeople(kind) {
        const K = R()?.KINDS?.[kind]; if (!K || K._who) return false; K._who = true; PEOPLE_CFG[kind] = true;
        const when = s => isPicked(s.o?.mWho);
        const first = [['', 'Tout le monde (ce que la carte prend d’habitude)']];
        K.options = [...(Array.isArray(K.options) ? K.options : [])];
        const at = Math.max(0, K.options.findIndex(o => o.k === 'mode' || o.k === 'rec') + 1);
        K.options.splice(at, 0, {k: 'mWho', label: 'Qui est compté (données de ma base)', type: 'select', choices: [...first, ...MESURES.filter(personMeasure).map(m => [m[0], m[1]])], groups: () => mGroups({first, units: ['count'], only: personMeasure})},
            {k: 'mPop', label: 'Qui (pour les données de ma base)', type: 'select', choices: POPM, when}, {k: 'mFrom', label: 'De l’année (données de ma base)', type: 'text', def: '', when}, {k: 'mTo', label: 'À l’année (données de ma base)', type: 'text', def: '', when},
            {k: 'mVal', label: 'Quelle valeur (nom, prénom, métier, génération, secteur)', type: 'text', when: s => ['surname', 'firstname', 'trade', 'gen', 'sector'].includes(NEED_OF(realWhat(s.o?.mWho)))});
        const r0 = K.resolve;
        K.resolve = async spec => {
            const o = spec?.o || {}; if (!isPicked(o.mWho)) return r0 ? r0(spec) : spec;
            const s = {...spec, o: {...o}};
            try { const r = await items(o.mWho, mapFilters(spec)), keep = new Set((r.items || []).map(x => Number(x[0])));
                s.rows = (Array.isArray(spec.rows) ? spec.rows : []).filter(x => keep.has(Number(x?.pid)));
                s.o.__who = {key: o.mWho, label: mLabel(o.mWho), n: keep.size}; }
            catch (e) { s.o.__merr = String(e?.message || e).slice(0, 160); }
            return r0 ? r0(s) : s;
        };
        const fa = K.fromApp;
        if (fa?.bind && !fa._who) { const b0 = fa.bind; fa._who = true; fa.bind = (box, io) => { b0(box, io); try { adoptPeople(box, kind, io); } catch (_) {} }; }
        return true;
    }
    /** le bloc commun dans « Depuis l'app » : la mesure (et ses critères, groupe, période) est gardée dans la carte avant que son bouton prenne les lignes */
    function adoptPeople(pane, kind, io) {
        const go = pane.querySelector('[data-cq-go]'); if (!go || pane.querySelector('.h-dgo-host')) return null;
        const first = [['', 'Tout le monde (ce que la carte prend d’habitude)']];
        const cfg = {fields: ['what', 'rules', 'pop', 'period'], kind, period: 'event', first, units: ['count'], noSaved: true, only: personMeasure};
        const host = document.createElement('div'); host.className = 'h-dgo-host';
        const cur = io?.spec?.()?.o?.mWho; host.innerHTML = html({...DEF, what: isPicked(cur) ? cur : '', ...(io?.spec?.()?.mq || {})}, cfg);
        go.before(host);
        const box = host.querySelector('[data-dgo-box]'), w = box.querySelector('[data-dgo="what"]');
        if (w) { w.innerHTML = groupsHtml(mGroups({first, units: ['count'], saved: false, only: personMeasure}), isPicked(cur) ? cur : ''); }
        const single = !!(pane.closest?.('.h-dg-pane') || pane).querySelector?.('[data-dgs-src] [data-opt="mWho"]'); // « Qui est compté » : le bloc 🎯 en tête de l'onglet
        const showRows = () => { const on = isPicked(w?.value); if (single) box.querySelectorAll('[data-dgo-row="what"]').forEach(r => { r.hidden = true; }); ['rules', 'pop', 'period'].forEach(k => box.querySelectorAll(`[data-dgo-row="${k}"]`).forEach(r => { if (!on) r.hidden = true; })); };
        const keepMq = () => { const v = w?.value || ''; if (!isPicked(v) || !io?.set) return; const q = read(box), s = io.spec(); s.o = {...(s.o || {}), mWho: v};
            s.mq = {pop: q.pop, root: q.root, gens: q.gens, label: q.label, list: q.list, search: q.search, ids: q.ids, from: q.from, to: q.to, rules: q.rules, match: q.match, mval: q.mval}; io.set(s); };
        bind(box, {cfg, onChange: () => { showRows(); keepMq(); }}); showRows();
        go.addEventListener('click', e => {
            const v = w?.value || '', s = io.spec(); s.o = {...(s.o || {})};
            if (!isPicked(v)) { if (s.o.mWho) { delete s.o.mWho; (io.set || io.apply)(s); } return; }
            if (!check(box)) { e.stopImmediatePropagation(); e.preventDefault(); return; }
            const q = read(box);
            s.o.mWho = v; s.mq = {pop: q.pop, root: q.root, gens: q.gens, label: q.label, list: q.list, search: q.search, ids: q.ids, from: q.from, to: q.to, rules: q.rules, match: q.match, mval: q.mval};
            ['mPop', 'mFrom', 'mTo', 'mVal'].forEach(k => delete s.o[k]); if (q.mval) s.o.mVal = q.mval;
            (io.set || io.apply)(s); // la carte prend ensuite ses lignes (son bouton), puis seules les personnes comptées restent (kind.resolve)
        }, true);
        return box;
    }
    /* ─── « 🧮 Compter dans ma base » ajouté sous le panneau propre d'un type qui compte (🎯 barres radiales superposées, 🌞 soleil
     * hiérarchique…) : le bloc commun (ce qu'on compte, critères, groupe, période, regroupé par, séries, tri, N premiers, Autres, unité)
     * et un bouton ; toRows(réponse, q) → les lignes du dessin (ou {rows, series}). La réponse : {rows: [{label, value} | {label, values}], series}. ─── */
    const COUNT_FIELDS = ['what', 'distinct', 'rules', 'pop', 'period', 'by', 'series', 'more', 'sort', 'limit', 'others', 'empty', 'unit'];
    function countBlock(pane, kind, io, toRows, {fields = COUNT_FIELDS, after = null, title = ''} = {}) {
        if (!pane || pane.querySelector('[data-dgo-count]')) return null;
        const app = pane.querySelector('.h-dg-app') || pane, cfg = {fields, kind, period: 'event'};
        const det = document.createElement('details'); det.className = 'h-dgo-count'; det.dataset.dgoCount = kind;
        det.innerHTML = `<summary>${esc(i18n('🧮 Ou compter dans ma base (« Ce qu’on compte » : mesures, critères, groupe, période)'))}</summary>${html({...DEF, limit: 15}, cfg)}<button type="button" class="button small" data-dgo-countgo>${esc(i18n('Compter dans ma base'))}</button><p class="muted" data-dgo-countmsg aria-live="polite"></p>`;
        (after && pane.querySelector(after)) ? pane.querySelector(after).after(det) : app.append(det);
        const box = det.querySelector('[data-dgo-box]'), go = det.querySelector('[data-dgo-countgo]'), msg = det.querySelector('[data-dgo-countmsg]');
        bind(box, {cfg});
        go.addEventListener('click', async () => { if (!check(box)) return; current = box; const q = read(box); go.disabled = true; msg.textContent = i18n('Lecture de ta généalogie…');
            try { const res = await count(q); if (res?.error) throw new Error(res.error); const got = toRows(res, q), rows = Array.isArray(got) ? got : got?.rows; if (!rows?.length) throw new Error(i18n('Rien à compter dans ta base.'));
                const sp = io.spec(); sp.rows = rows.slice(0, 3000); if (!Array.isArray(got) && got.series) sp.series = got.series; sp.o = {...(sp.o || {}), title: String(summary(q, {...cfg, source: title})).slice(0, 90) || sp.o?.title}; io.apply(sp); msg.textContent = ''; }
            catch (e) { msg.textContent = '⚠️ ' + (e.message || e); } finally { go.disabled = false; } });
        return box;
    }
    /** la réponse de « Compter dans ma base » → [{label, values: [nombre…]}] et les noms des séries (une seule série : son nom) */
    function countSeries(res) {
        const names = res?.series?.length ? res.series : [res?.what ? (MBY.get(res.what)?.[1] || WHAT_SUM[res.what] || '') : ''];
        const rows = (res?.rows || []).map(r => ({label: String(r.label ?? ''), values: Array.isArray(r.values) ? r.values.map(v => (v === null ? null : Number(v))) : [Number(r.value)]})).filter(r => r.label);
        return {names: names.map(n => i18n(String(n))), rows};
    }
    /** un réglage gardé → les paramètres d'api (sa mesure, ses critères, son groupe, sa période) */
    function savedParams(key) { const sv = savedGet(String(key || '').replace(/^saved:/, '')); if (!sv) return {}; const q = norm(sv.q);
        return {what: q.what, ...dgParams(q), ...(q.rules.length ? {rules: JSON.stringify(q.rules), match: q.match} : {}), ...(q.mval ? {mval: q.mval} : {}), ...(q.cert ? {cert: q.cert} : {})}; }
    function wireMaps() { MAPS.forEach(([k, keys, all, units, shape, more]) => { try { wireMap(k, keys, all, units, shape, more); } catch (_) {} }); PEOPLE_MAPS.forEach(k => { try { wirePeople(k); } catch (_) {} }); return Object.keys(MAP_CFG); }
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', wireMaps);

    ext.diagramAppOpts = {MESURES, MG, OPS, CERT, SKEY, isMeasure, isPicked, mGroups, mLabel, byFor, unitsFor, loadMeta, combine, calcName, savedList, savedAdd, savedRename, savedDelete, savedGet, applyQ,
        items, mapRows, mapFilters, savedParams, groupsHtml, aggBy, aggValue, unitOfOpt, realWhat, wireMap, wireMaps, adoptMap, wirePeople, adoptPeople, personMeasure, countBlock, countSeries, COUNT_FIELDS, PEOPLE_MAPS, PEOPLE_CFG, MAPS, MAP_CFG, NO_FIG, get META() { return META; },
        DEF, ORDER, PRESETS, FITS, fits, ruleText, rulesText, keepQ, FROM_APPSTAT, WHAT, BY, POP, HELP, FAQ, norm, html, bind, read, check, refresh, summary, popText, periodText, params, dgParams, post, postOf, count, toSpec, extra, setCurrent, adopt,
        customFields, treeFields, multiSeries, MAP_ALL, PAL, dates, moreDates, dateParts, yearsOf, fromYear, toYear, CUSTOM, TREE, get current() { return current; }};
})();
