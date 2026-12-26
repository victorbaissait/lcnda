/* LCNDA — ⚖️ Successoral, cinq outils de plus (plus8) : calculs sans écran (window.LCNDA_SUCC_P8 ; aussi require() dans Node).
 * Maquette validée : docs/design/successoral-plus-8.html. Écrans : heritage-successoral-plus8.js ; serveur : lib/successoral_plus8.php ;
 * essai : tests/test-successoral-plus-8.js.
 *  ⏳ pièces trop anciennes (un usage des études, pas une règle de loi : 3 mois par défaut, la durée tapée sur une pièce passe avant) ·
 *  🪪 contrôle d'identité (la fiche ↔ ce que disent les pièces, un choix par écart) · 🚦 prêt pour le notaire (7 cases par héritier,
 *  rien de neuf gardé) · ⚱️ décès le même jour (les dévolutions côte à côte, l'app ne choisit jamais l'ordre) ·
 *  🕶 copie anonymisée (une page sans nom, sans commune, sans date exacte, relue par l'anti-fuite).
 * Règle : l'app range, compare et rappelle ; elle ne décide jamais. Parts et montants : indicatifs.
 */
(function (root, factory) {
    const req = n => (typeof require === 'function' ? require(n) : null);
    const m = factory(root && root.LCNDA_SUCC_CORE ? root.LCNDA_SUCC_CORE : req('./heritage-successoral-core.js'));
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_SUCC_P8 = m;
})(typeof window !== 'undefined' ? window : null, K => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T0 = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(String(s) + 'T12:00:00Z'));
    const dayN = iso => (okDate(iso) ? Math.floor(Date.parse(iso + 'T12:00:00Z') / 864e5) : null);
    const isoOfN = n => new Date(n * 864e5 + 12 * 3600e3).toISOString().slice(0, 10);
    const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    /** le même jour du mois, n mois plus tard (le 31 → le dernier jour du mois) */
    function addMonths(iso, n) {
        if (!okDate(iso)) return '';
        const [y, m, d] = iso.split('-').map(Number), t = y * 12 + (m - 1) + Number(n || 0), Y = Math.floor(t / 12), M = t % 12 + 1;
        const last = new Date(Date.UTC(Y, M, 0)).getUTCDate();
        return `${String(Y).padStart(4, '0')}-${String(M).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
    }
    function monthsBetween(a, b) {
        if (!okDate(a) || !okDate(b)) return null;
        const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
        let n = (y2 - y1) * 12 + (m2 - m1); if (d2 < d1) n--; return n;
    }
    const nameOf = (D, id) => (K && K.name ? K.name(D?.graph?.persons?.[id]) : String(id));
    const HEIR_ROLES = ['heir', 'parent', 'spouse'];
    const heirsOf = R => (R?.rows || []).filter(r => HEIR_ROLES.includes(r.role) && r.share !== '0');

    /* ═════ ⏳ 1. Pièces trop anciennes ═════ */
    /** l'âge en clair : « 17 jours », « 4 mois », « 2 ans » */
    function ageText(from, to, t = T0) {
        const days = dayN(to) - dayN(from); if (!Number.isFinite(days)) return '';
        if (days < 0) return t('pas encore délivrée');
        if (days < 31) return days === 1 ? t('1 jour') : t('{n} jours', {n: days});
        const m = monthsBetween(from, to); if (m < 24) return t('{n} mois', {n: Math.max(1, m)});
        return t('{n} ans', {n: Math.floor(m / 12)});
    }
    /** la date de remise prévue : la prochaine échéance non faite qui parle de « remise » ou de « notaire » */
    function remiseOf(D, today = todayIso()) {
        const l = (D?.deadlines || []).filter(x => !x.done && okDate(x.due) && x.due >= today && /remise|remettre|notaire/i.test(String(x.label || ''))).sort((a, b) => a.due.localeCompare(b.due));
        return l[0]?.due || '';
    }
    /**
     * Chaque pièce en main : sa date de délivrance (📅), sa limite (la durée tapée sur la pièce, sinon la durée générale),
     * son âge, et un état : old (trop ancienne) · soon (le sera dans le mois) · nodate (date non notée) · ok.
     * limit = 0 : seulement les durées tapées pièce par pièce (comme avant).
     */
    function pieceAge(D, P, {limit = 3, nodate = 'review', today = todayIso(), at = 'today', remise = ''} = {}) {
        const ref = at === 'remise' && okDate(remise) ? remise : today;
        const issued = D?.p2?.issued || {};
        const items = [];
        for (const it of P?.list || []) {
            if (it.state !== 'have' || !['N', 'D', 'M', 'V'].includes(it.kind)) continue;
            const i = issued[it.key] || {}, on = okDate(i.on) ? i.on : '';
            const own = Number(i.months) > 0 ? Number(i.months) : 0, months = own || Number(limit) || 0;
            const base = {key: it.key, what: it.what, act: it.act || '', person_id: it.person_id, kind: it.kind, on, months, own: !!own};
            if (!on) { if (nodate !== 'ignore') items.push({...base, status: 'nodate', end: '', age: '', frac: 0}); continue; }
            const end = months ? addMonths(on, months) : '';
            const status = !months ? 'ok' : ref > end ? 'old' : addMonths(end, -1) < ref ? 'soon' : 'ok';
            const days = Math.max(0, dayN(ref) - dayN(on)), span = end ? dayN(end) - dayN(on) : 0;
            items.push({...base, status, end, age: ageText(on, ref), days, frac: span ? Math.min(1.6, days / span) : 0});
        }
        const by = s => items.filter(x => x.status === s);
        return {items, byKey: Object.fromEntries(items.map(x => [x.key, x])), old: by('old'), soon: by('soon'), nodate: by('nodate'), ok: by('ok'), ref, limit: Number(limit) || 0, at: ref === today ? 'today' : 'remise'};
    }
    /** les lignes de plus dans « 📋 Avant de remettre » (à revoir, ou « manque » : réglage ; n'empêche jamais) */
    function ageChecks(A, {level = 'review', t = T0} = {}) {
        const out = [], list = x => x.slice(0, 6).map(i => i.what).join(' ; ');
        if (A.old.length) out.push({key: 'p8_age', level: level === 'miss' ? 'miss' : 'warn', text: t('Copies trop anciennes : {n}', {n: A.old.length}), detail: list(A.old) + (A.limit ? ` (${t('plus de {n} mois', {n: A.limit})})` : ''), go: 'pieces'});
        else if (A.soon.length) out.push({key: 'p8_age', level: 'warn', text: t('Copies bientôt trop anciennes : {n}', {n: A.soon.length}), detail: list(A.soon), go: 'pieces'});
        else out.push({key: 'p8_age', level: 'ok', text: t('Copies d’actes récentes')});
        if (A.nodate.length) out.push({key: 'p8_nodate', level: 'warn', text: t('Date de délivrance non notée : {n}', {n: A.nodate.length}), detail: list(A.nodate), go: 'pieces'});
        return out;
    }

    /* ═════ 🪪 2. Contrôle d'identité ═════ */
    const FIELDS = [['last', SENS('Nom', 'surname')], ['first', 'Prénoms'], ['birth', 'Né le'], ['place', 'Né à'], ['father', 'Père'], ['mother', 'Mère']];
    const REL_KINDS = [['naissance', 'Acte de naissance'], ['mariage', 'Acte de mariage'], ['cni', 'Carte d’identité'], ['passeport', 'Passeport'], ['livret', 'Livret de famille'], ['autre', 'Autre pièce']];
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    /** au plus une lettre de différence (ajoutée, retirée ou changée) */
    function lev1(a, b) {
        if (a === b) return true;
        if (Math.abs(a.length - b.length) > 1) return false;
        let i = 0, j = 0, d = 0;
        while (i < a.length && j < b.length) {
            if (a[i] === b[j]) { i++; j++; continue; }
            if (++d > 1) return false;
            if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
        }
        return d + (a.length - i) + (b.length - j) <= 1;
    }
    const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
    /** le rang d'un mois d'après ses 3 premières lettres (4 pour « juil » : sur 3, juin passerait devant) ; -1 si inconnu */
    const monthIndex = w => MONTHS.findIndex(n => n.startsWith(w.slice(0, w.startsWith('juil') ? 4 : 3)));
    /** une date tapée ou lue → AAAA-MM-JJ (ou AAAA-MM, AAAA) ; '' si rien de compris */
    function parseDate(s) {
        const x = fold(s).replace(/\b1er\b/, '1'); if (!x) return '';
        let m = x.match(/^(\d{4}) (\d{1,2}) (\d{1,2})$/); if (m) return iso3(+m[1], +m[2], +m[3]);
        m = x.match(/^(\d{1,2}) (\d{1,2}) (\d{4})$/); if (m) return iso3(+m[3], +m[2], +m[1]);
        m = x.match(/^(?:le )?(\d{1,2}) ([a-z]+) (\d{4})$/); if (m) { const k = m[2].length >= 3 ? monthIndex(m[2]) : -1; if (k >= 0) return iso3(+m[3], k + 1, +m[1]); }
        m = x.match(/^([a-z]+) (\d{4})$/); if (m) { const k = monthIndex(m[1]); if (k >= 0) return `${m[2]}-${String(k + 1).padStart(2, '0')}`; }
        m = x.match(/^(?:vers |en )?(\d{4})$/); if (m) return m[1];
        return '';
    }
    function iso3(y, m, d) { const s = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return okDate(s) && Number(s.slice(5, 7)) === m && Number(s.slice(8)) === d ? s : ''; }
    const placeMain = s => fold(String(s || '').split(/[,(]/)[0]);
    /** ce que dit la fiche (le graphe du dossier) */
    function ficheOf(D, pid) {
        const p = D?.graph?.persons?.[pid] || {}, par = (D?.graph?.parents || []).filter(l => Number(l.child) === Number(pid)).map(l => D.graph.persons?.[l.parent]).filter(Boolean);
        const fa = par.find(x => x.gender === 'male') || (par.length === 2 && par[1].gender === 'female' ? par[0] : null);
        const mo = par.find(x => x.gender === 'female') || (par.length === 2 && par[0] !== fa ? par.find(x => x !== fa) : null);
        const nm = x => (x ? `${x.first || ''} ${String(x.last || '').toUpperCase()}`.trim() : '');
        return {last: p.last || '', first: p.first || '', birth: p.birth?.date || p.birth?.text || (p.birth?.year ? String(p.birth.year) : ''), place: p.birth?.place || '', father: nm(fa), mother: nm(mo), father_id: fa?.id || 0, mother_id: mo?.id || 0};
    }
    /** deux valeurs d'un même champ : same · near (une lettre) · more (la pièce a des prénoms de plus) · gap ; null si l'une manque */
    function cmpField(f, a, b) {
        if (!String(a ?? '').trim() || !String(b ?? '').trim()) return null;
        if (f === 'birth') {
            const x = parseDate(a) || fold(a), y = parseDate(b) || fold(b);
            if (x === y) return 'same';
            if (/^\d{4}/.test(x) && /^\d{4}/.test(y) && (x.startsWith(y) || y.startsWith(x))) return 'same'; // l'année seule, cohérente
            if (/^\d{4}-\d{2}-\d{2}$/.test(x) && /^\d{4}-\d{2}-\d{2}$/.test(y) && x.slice(0, 4) === y.slice(0, 4) && x.slice(5, 7) === y.slice(8) && x.slice(8) === y.slice(5, 7)) return 'swap';
            return 'gap';
        }
        if (f === 'place') { const x = placeMain(a), y = placeMain(b); return x === y ? 'same' : lev1(x, y) ? 'near' : 'gap'; }
        if (f === 'first') {
            const xs = fold(a).split(' ').filter(Boolean), ys = fold(b).split(' ').filter(Boolean);
            if (xs.join(' ') === ys.join(' ')) return 'same';
            if (xs.every(w => ys.includes(w))) return 'more';
            if (ys.every(w => xs.includes(w))) return 'same'; // la fiche en dit plus : pas un écart de la pièce
            return lev1(xs.join(' '), ys.join(' ')) ? 'near' : 'gap';
        }
        const x = fold(a), y = fold(b);
        return x === y ? 'same' : lev1(x, y) ? 'near' : 'gap';
    }
    /**
     * Le tableau fiche ↔ pièces d'un héritier, et son état.
     * meta = D.p8.ids[pid] = {rel: [{id, src: 'typed'|'q', kind, label, at, last, first, birth, place, father, mother}], choices: {champ: {v: 'same'|'check', note, sig}}, done: {at, sig}, keep: {first: '…'}}
     * opts : src both|typed · oneletter gap|near · done all|now · fresh review|keep
     */
    function identity(D, pid, meta = {}, {src = 'both', oneletter = 'gap', done = 'all', fresh = 'review', t = T0} = {}) {
        const fiche = ficheOf(D, pid);
        const rel = (meta.rel || []).filter(r => src !== 'typed' || r.src !== 'q');
        const rows = FIELDS.map(([f, label]) => {
            const cells = rel.map(r => { const c = cmpField(f, fiche[f], r[f]); return {id: r.id, v: r[f] || '', mark: c}; });
            const vals = [fiche[f], ...rel.map(r => r[f])].filter(v => String(v || '').trim());
            let kind = '';
            for (const c of cells) {
                if (c.mark === 'gap' || c.mark === 'swap') kind = kind === 'gap' ? 'gap' : c.mark;
                else if (c.mark === 'near' && oneletter === 'gap' && kind !== 'gap' && kind !== 'swap') kind = 'one';
            }
            // les pièces entre elles (fiche vide) : deux pièces qui ne disent pas la même chose
            if (!fiche[f] && !kind) for (let i = 1; i < cells.length; i++) { const c = cmpField(f, cells[0].v, cells[i].v); if (c === 'gap' || (c === 'near' && oneletter === 'gap')) kind = c === 'near' ? 'one' : 'gap'; }
            const extra = f === 'first' && cells.some(c => c.mark === 'more') ? [...new Set(cells.filter(c => c.mark === 'more').flatMap(c => fold(c.v).split(' ').filter(w => !fold(fiche.first).split(' ').includes(w)).map(w => String(c.v).split(/[\s,]+/).find(o => fold(o) === w) || w)))] : [];
            const sig = kind ? fold([f, ...vals].join('|')) : '';
            return {f, label: t(label), fiche: fiche[f], cells, kind, sig, extra, values: vals};
        });
        const gaps = rows.filter(r => r.kind);
        const ch = meta.choices || {};
        const choiceOf = r => (ch[r.f] && ch[r.f].sig === r.sig ? ch[r.f] : null);
        const open = gaps.filter(r => !choiceOf(r)), checks = gaps.filter(r => choiceOf(r)?.v === 'check');
        const complete = rows.find(r => r.f === 'first')?.extra.filter(w => !(meta.keep?.first || []).map(fold).includes(fold(w))) || [];
        const sigAll = gaps.map(r => r.sig).sort().join('#');
        const d = meta.done || null;
        const doneOk = !!d && (fresh === 'keep' || d.sig === sigAll || (!d.sig && !sigAll) || gaps.every(r => (d.sig || '').split('#').includes(r.sig)));
        const canDone = done === 'now' || !open.length;
        const state = !rel.length ? 'none' : doneOk ? 'ok' : open.length ? 'gaps' : 'todo';
        return {fiche, rel, rows, gaps, open, checks, complete, sig: sigAll, state, canDone, done: d, choiceOf};
    }
    /** la pastille de 👥 Héritiers : « 🪪 contrôlée », « 🪪 2 écarts », « 🪪 pas encore » */
    function idBadge(I, t = T0) {
        if (I.state === 'ok') return {text: t('🪪 contrôlée'), kind: 'green'};
        if (I.state === 'gaps') return {text: I.open.length === 1 ? t('🪪 1 écart') : t('🪪 {n} écarts', {n: I.open.length}), kind: 'yellow'};
        if (I.state === 'todo') return {text: t('🪪 à valider'), kind: 'yellow'};
        return {text: t('🪪 pas encore'), kind: 'grey'};
    }
    /** les noms et dates proposés par 🔎 la lecture d'une pièce (heritage-successoral-audit.js propose()) → les champs du relevé */
    function prefill(prop, fiche) {
        const out = {last: '', first: '', birth: '', place: '', father: '', mother: ''};
        const split = n => { const m = String(n).match(/^(.*?)\s+([A-ZÉÈÀÂÎÔÛÇ][A-ZÉÈÀÂÎÔÛÇ' -]+)$/); return m ? {first: m[1].trim(), last: m[2].trim()} : {first: '', last: String(n)}; };
        const names = (prop?.names || []).map(split), L = fold(fiche?.last);
        const me = names.find(n => fold(n.last) === L && fiche?.first && fold(n.first).split(' ').includes(fold(fiche.first).split(' ')[0])) || names.find(n => fold(n.last) === L) || names[0];
        if (me) { out.last = me.last; out.first = me.first; }
        const rest = names.filter(n => n !== me);
        const fa = rest.find(n => fold(n.last) === L || lev1(fold(n.last), L)); if (fa) out.father = `${fa.first} ${fa.last}`.trim();
        const mo = rest.find(n => n !== fa); if (mo) out.mother = `${mo.first} ${mo.last}`.trim();
        out.birth = (prop?.dates || [])[0] || ''; out.place = (prop?.places || [])[0] || '';
        return out;
    }

    /* ═════ 🚦 3. Prêt pour le notaire : 7 cases par héritier, tout est lu ═════ */
    const CELLS = [['link', '🔗', 'Lien prouvé'], ['pieces', '📑', 'Pièces reçues'], ['age', '⏳', 'Pièces récentes'], ['id', '🪪', 'Identité'], ['contract', '📝', 'Contrat signé'], ['contact', '📇', 'Coordonnées'], ['option', '✍️', 'Option']];
    /**
     * proof : LCNDA_SUCC_P2.proofLinks() · ages : pieceAge() · idOf(pid) : identity() · option optional|counted · gone grey|hidden
     * → {rows: [{id, name, kin, share, gone, cells: {k: {lvl: ok|warn|miss|opt|na, txt}}, light, warn, miss}], ready, total}
     */
    function ready(D, R, P, {proof = null, ages = null, idOf = () => null, option = 'optional', gone = 'grey', t = T0, fd = s => s} = {}) {
        const ov = D?.overrides || {}, cs = D?.courriers || [], opts = D?.p4?.items?.option || [];
        const rows = [];
        const pool = (R?.rows || []).filter(r => (HEIR_ROLES.includes(r.role) && r.share !== '0') || ov[r.id]?.status === 'renonce' || r.timing === 'ren');
        for (const r of pool) {
            const ren = ov[r.id]?.status === 'renonce' || r.timing === 'ren' || opts.some(x => Number(x.person_id) === r.id && x.choice === 'renonciation');
            const cst = K?.contactOf ? K.contactOf(D, r.id).state : '';
            const lost = cst === 'introuvable';
            const g = ren ? 'ren' : lost ? 'lost' : '';
            if (g && gone === 'hidden') continue;
            const keys = P?.perHeir?.[r.id] || [];
            const cells = {};
            // 🔗 lien prouvé
            const links = (proof?.links || []).filter(x => keys.includes(x.key));
            const none = links.filter(x => x.level === 'none'), one = links.filter(x => x.level === 'one');
            cells.link = !links.length ? {lvl: 'na', txt: '—'} : none.length ? {lvl: 'miss', txt: t('aucune pièce')} : one.length ? {lvl: 'warn', txt: t('1 pièce')} : {lvl: 'ok', txt: t('{n} pièces', {n: Math.min(...links.map(x => x.n))})};
            // 📑 pièces reçues
            const items = (P?.list || []).filter(i => keys.includes(i.key) && i.state !== 'na');
            const miss = items.filter(i => i.state === 'missing'), asked = items.filter(i => i.state === 'asked');
            cells.pieces = !items.length ? {lvl: 'na', txt: '—'} : miss.length ? {lvl: 'miss', txt: t('{n} manquante(s)', {n: miss.length})} : asked.length ? {lvl: 'warn', txt: t('{w} demandé', {w: asked[0].what})} : {lvl: 'ok', txt: ''};
            // ⏳ pièces récentes
            const ag = (ages?.items || []).filter(x => keys.includes(x.key));
            const old = ag.filter(x => x.status === 'old'), soon = ag.filter(x => x.status === 'soon'), nod = ag.filter(x => x.status === 'nodate');
            cells.age = !ag.length ? {lvl: 'na', txt: '—'} : old.length ? {lvl: 'miss', txt: old[0].age} : nod.length ? {lvl: 'warn', txt: t('date ?')} : soon.length ? {lvl: 'warn', txt: fd(soon[0].end)} : {lvl: 'ok', txt: ''};
            // 🪪 identité
            const I = idOf(r.id);
            cells.id = !I ? {lvl: 'na', txt: '—'} : I.state === 'ok' ? {lvl: 'ok', txt: ''} : I.state === 'gaps' ? {lvl: 'warn', txt: I.open.length === 1 ? t('1 écart') : t('{n} écarts', {n: I.open.length})} : {lvl: 'warn', txt: t('pas fait')};
            // 📝 contrat signé (ou refus noté)
            const mine = cs.filter(c => Number(c.person_id) === r.id && c.kind !== 'acte');
            const signed = mine.find(c => c.signe_le), refused = mine.find(c => c.reponse === 'no'), yes = mine.find(c => c.reponse === 'yes');
            cells.contract = signed ? {lvl: 'ok', txt: fd(String(signed.signe_le).slice(0, 10))} : refused ? {lvl: 'ok', txt: t('refus noté')} : {lvl: 'miss', txt: yes ? t('répondu oui') : t('pas signé')};
            // 📇 coordonnées
            const addr = D?.addresses?.[r.id] || D?.addresses?.[String(r.id)];
            cells.contact = lost ? {lvl: 'warn', txt: t('introuvable')} : cst === 'silence' ? {lvl: 'warn', txt: t('ne répond pas')} : addr ? {lvl: 'ok', txt: ''} : {lvl: 'miss', txt: t('aucune adresse')};
            // ✍️ option (facultative par défaut : elle se fait souvent chez le notaire, après la remise)
            const op = opts.find(x => Number(x.person_id) === r.id && x.choice && x.choice !== 'attente');
            cells.option = op ? {lvl: 'ok', txt: t({pure_simple: 'pure et simple', actif_net: 'actif net', renonciation: 'renonciation'}[op.choice] || op.choice)} : option === 'counted' ? {lvl: 'warn', txt: t('pas encore')} : {lvl: 'opt', txt: t('pas encore')};
            const lv = Object.values(cells).map(c => c.lvl);
            const m = lv.filter(x => x === 'miss').length, w = lv.filter(x => x === 'warn').length;
            const light = g ? 'grey' : m ? 'red' : w ? 'yellow' : 'green';
            rows.push({id: r.id, name: r.name, kin: r.kin, share: r.share, depth: r.depth || 0, gone: g, cells, light, miss: m, warn: w,
                label: g === 'ren' ? t('renonce') : g === 'lost' ? t('introuvable') : m ? (m === 1 ? t('1 manque') : t('{n} manques', {n: m})) : w ? t('{n} à revoir', {n: w}) : t('Prête')});
        }
        const live = rows.filter(x => !x.gone);
        return {rows, ready: live.filter(x => x.light === 'green').length, total: live.length};
    }
    /** le résumé gardé pour le tableau des dossiers (colonne 🚦) */
    function readySum(Rd) {
        const live = Rd.rows.filter(x => !x.gone);
        const level = !live.length ? 'none' : live.some(x => x.light === 'red') ? 'red' : live.some(x => x.light === 'yellow') ? 'yellow' : 'green';
        return {ok: Rd.ready, total: Rd.total, level};
    }
    /** les points de plus de « Tout le dossier » : identité à contrôler */
    function idCheck(R, idOf, {t = T0} = {}) {
        const list = heirsOf(R).map(r => ({r, I: idOf(r.id)})).filter(x => x.I && x.I.state !== 'ok');
        if (!list.length) return {key: 'p8_id', level: 'ok', text: t('Identité contrôlée pour chaque héritier'), detail: '', go: 'heirs'};
        return {key: 'p8_id', level: 'warn', text: t('Identité à contrôler : {n}', {n: list.length}), go: 'heirs',
            detail: list.slice(0, 6).map(x => `${x.r.name} (${x.I.state === 'gaps' ? t('{n} écart(s)', {n: x.I.open.length}) : t('pas encore')})`).join(', ')};
    }

    /* ═════ ⚱️ 5. Décès le même jour ═════ */
    /** les personnes du calcul mortes le même jour que le défunt (ou, réglage « partial », même mois ou même année quand une date est incomplète) */
    function sameDay(D, R, {mode = 'exact'} = {}) {
        const dd = D?.death_iso || D?.graph?.persons?.[D?.deceased_id]?.death?.date || ''; if (!dd) return [];
        const ids = new Set((R?.rows || []).map(r => r.id));
        const out = [];
        for (const id of ids) {
            if (id === D.deceased_id) continue;
            const p = D.graph?.persons?.[id], x = p?.death?.date || (p?.death?.year ? String(p.death.year) : ''); if (!x) continue;
            const c = K.cmpDate(x, dd);
            if (c === 0) out.push({id, date: x, exact: true});
            else if (c === null && mode === 'partial') { const a = String(x), b = String(dd), n = Math.min(a.length, b.length); if (a.slice(0, n) === b.slice(0, n)) out.push({id, date: x, exact: false}); }
        }
        return out;
    }
    const perms = a => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p])));
    /**
     * Les colonnes à montrer : un co-mourant → « mort avant » | « mort après » ; plusieurs → un ordre possible par colonne (6 au plus).
     * dec : l'id du défunt ; ids : les co-mourants. → {cols: [{order: [ids], status: {id: 'dead_before'|'dead_after'}}], tooMany}
     */
    function orders(dec, ids, {max = 6} = {}) {
        if (ids.length === 1) return {cols: [{key: 'before', order: [ids[0], dec], status: {[ids[0]]: 'dead_before'}}, {key: 'after', order: [dec, ids[0]], status: {[ids[0]]: 'dead_after'}}], tooMany: false};
        const all = perms([dec, ...ids]);
        if (all.length > max) return {cols: [], tooMany: true};
        return {cols: all.map(o => ({key: o.join('-'), order: o, status: Object.fromEntries(ids.map(id => [id, o.indexOf(id) < o.indexOf(dec) ? 'dead_before' : 'dead_after']))})), tooMany: false};
    }
    /** une colonne : le calcul de 👥 Héritiers avec ces statuts (computeFn(D') → R), plus la cascade des « mort après » si fournie */
    function scenario(computeFn, D, status, {cascade = null} = {}) {
        const ov = JSON.parse(JSON.stringify(D.overrides || {}));
        for (const [id, s] of Object.entries(status)) ov[id] = {...(ov[id] || {}), status: s};
        const R = computeFn({...D, overrides: ov});
        const rows = heirsOf(R).map(r => ({id: r.id, name: r.name, kin: r.kin, share: r.share}));
        const after = Object.entries(status).filter(([, s]) => s === 'dead_after').map(([id]) => Number(id));
        let steps = [];
        if (cascade && after.length) { try { const C = cascade(rows.map(r => ({id: r.id, share: r.share})), {...D, overrides: ov}, after); steps = C?.steps || []; } catch (_) { steps = []; } }
        return {R, rows, steps, error: R?.error || null};
    }
    /** les lignes qui changent d'une colonne à l'autre (en jaune) */
    function diffIds(cols) {
        const ids = new Set(cols.flatMap(c => c.rows.map(r => r.id)));
        return [...ids].filter(id => new Set(cols.map(c => c.rows.find(r => r.id === id)?.share || '0')).size > 1);
    }
    const COMO_CHOICES = [['before', 'mort avant', 'dead_before'], ['after', 'mort après', 'dead_after'], ['unknown', 'ordre inconnu', 'dead_before'], ['none', 'je ne sais pas encore', '']];

    /* ═════ 🕶 4. Copie anonymisée ═════ */
    const DEPTS = {'01': 'Ain', '02': 'Aisne', '03': 'Allier', '04': 'Alpes-de-Haute-Provence', '05': 'Hautes-Alpes', '06': 'Alpes-Maritimes', '07': 'Ardèche', '08': 'Ardennes', '09': 'Ariège', 10: 'Aube', 11: 'Aude', 12: 'Aveyron', 13: 'Bouches-du-Rhône', 14: 'Calvados', 15: 'Cantal', 16: 'Charente', 17: 'Charente-Maritime', 18: 'Cher', 19: 'Corrèze', '2A': 'Corse-du-Sud', '2B': 'Haute-Corse', 21: 'Côte-d’Or', 22: 'Côtes-d’Armor', 23: 'Creuse', 24: 'Dordogne', 25: 'Doubs', 26: 'Drôme', 27: 'Eure', 28: 'Eure-et-Loir', 29: 'Finistère', 30: 'Gard', 31: 'Haute-Garonne', 32: 'Gers', 33: 'Gironde', 34: 'Hérault', 35: 'Ille-et-Vilaine', 36: 'Indre', 37: 'Indre-et-Loire', 38: 'Isère', 39: 'Jura', 40: 'Landes', 41: 'Loir-et-Cher', 42: 'Loire', 43: 'Haute-Loire', 44: 'Loire-Atlantique', 45: 'Loiret', 46: 'Lot', 47: 'Lot-et-Garonne', 48: 'Lozère', 49: 'Maine-et-Loire', 50: 'Manche', 51: 'Marne', 52: 'Haute-Marne', 53: 'Mayenne', 54: 'Meurthe-et-Moselle', 55: 'Meuse', 56: 'Morbihan', 57: 'Moselle', 58: 'Nièvre', 59: 'Nord', 60: 'Oise', 61: 'Orne', 62: 'Pas-de-Calais', 63: 'Puy-de-Dôme', 64: 'Pyrénées-Atlantiques', 65: 'Hautes-Pyrénées', 66: 'Pyrénées-Orientales', 67: 'Bas-Rhin', 68: 'Haut-Rhin', 69: 'Rhône', 70: 'Haute-Saône', 71: 'Saône-et-Loire', 72: 'Sarthe', 73: 'Savoie', 74: 'Haute-Savoie', 75: 'Paris', 76: 'Seine-Maritime', 77: 'Seine-et-Marne', 78: 'Yvelines', 79: 'Deux-Sèvres', 80: 'Somme', 81: 'Tarn', 82: 'Tarn-et-Garonne', 83: 'Var', 84: 'Vaucluse', 85: 'Vendée', 86: 'Vienne', 87: 'Haute-Vienne', 88: 'Vosges', 89: 'Yonne', 90: 'Territoire de Belfort', 91: 'Essonne', 92: 'Hauts-de-Seine', 93: 'Seine-Saint-Denis', 94: 'Val-de-Marne', 95: 'Val-d’Oise', 971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 976: 'Mayotte'};
    const DEPT_BY_NAME = Object.assign(Object.create(null), Object.fromEntries(Object.values(DEPTS).map(n => [fold(n), n])));
    /** le département d'un lieu : la colonne « département » de la base (county) si connue, sinon « (19) », un code postal, ou « Ville, Corrèze » */
    function deptOf(place, county = '') {
        if (county && DEPT_BY_NAME[fold(county)]) return DEPT_BY_NAME[fold(county)];
        if (county && String(county).trim()) return String(county).trim();
        const s = String(place || '');
        let m = s.match(/\((\d{2,3}|2[AB])\)/i) || s.match(/\b(\d{2}|2[AB]|97\d)\d{3}\b/i);
        if (m) { const c = /^97/.test(m[1]) ? m[1] : m[1].toUpperCase().replace(/^0?/, x => x); const k = DEPTS[c] || DEPTS[String(Number(c))] || DEPTS[c.padStart(2, '0')]; if (k) return k; }
        for (const part of s.split(/[,(]/).slice(1)) { const k = DEPT_BY_NAME[fold(part.replace(/\)/g, ''))]; if (k) return k; }
        if (/alg[eé]rie|maroc|tunisie|belgique|suisse|italie|espagne|portugal|allemagne|pologne/i.test(s)) return (s.match(/\(([^)]+)\)/) || [])[1] || '';
        return '';
    }
    const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const label = i => (i < 26 ? LETTERS[i] : LETTERS[Math.floor(i / 26) - 1] + LETTERS[i % 26]);
    /** une date réduite : l'année (conseillé), la décennie, ou exacte */
    function anonDate(iso, mode = 'year', t = T0) {
        const s = String(iso || ''), y = (s.match(/^(\d{4})/) || [])[1]; if (!y) return '';
        if (mode === 'exact') return s;
        if (mode === 'decade') return t('années {d}', {d: y.slice(0, 3) + '0'});
        return y;
    }
    /**
     * La page anonymisée : le défunt, l'arbre (noms remplacés), les héritiers et leurs parts, les pièces (sorte et année), la question.
     * Jamais : notes, journal, échanges, adresses, images, noms de fichiers, notaire, numéro du dossier.
     * opts : names letters|initials · places dept|keep|num|none · dates year|exact|decade · question · depts {lieu: département} · today
     */
    function anonModel(D, R, P, {names = 'letters', places = 'dept', dates = 'year', question = '', depts = {}, today = todayIso(), t = T0} = {}) {
        const persons = D?.graph?.persons || {}, dec = persons[D.deceased_id] || {};
        const heirs = heirsOf(R), confirm = [...(R?.confirm || [])];
        const alias = new Map(), placeNo = new Map();
        heirs.forEach((h, i) => alias.set(h.id, names === 'initials' ? `${String(persons[h.id]?.first || '?')[0] || '?'}. ${String(persons[h.id]?.last || '?')[0] || '?'}.`.toUpperCase() : t('Héritier {l}', {l: label(i)})));
        const pl = s => {
            if (!s) return '';
            if (places === 'none') return '';
            if (places === 'keep') return s;
            if (places === 'num') { if (!placeNo.has(fold(s))) placeNo.set(fold(s), placeNo.size + 1); return t('Commune {n}', {n: placeNo.get(fold(s))}); }
            return depts[s] !== undefined ? depts[s] : deptOf(s);
        };
        const dt = x => anonDate(x?.date || (x?.year ? String(x.year) : ''), dates, t);
        const female = dec.gender === 'female';
        const spouseRow = heirs.find(h => h.role === 'spouse');
        const kids = (R?.rows || []).filter(r => /^(fils|fille|enfant)/i.test(String(r.kin || '')));
        const facts = [female ? t('femme') : dec.gender === 'male' ? t('homme') : '', dt(dec.birth) ? t(female ? 'née en {y}' : 'né en {y}', {y: dt(dec.birth)}) : '', dt(dec.death) || D.death_iso ? t('† en {y}', {y: dt(dec.death) || anonDate(D.death_iso, dates, t)}) : ''].filter(Boolean);
        const where = pl(D.death_place_text || dec.death?.place || '');
        const situ = [spouseRow ? t('Avec un conjoint survivant.') : t('Sans conjoint survivant.'), kids.length ? t('Avec descendants.') : t('Sans descendant.')];
        const rows = heirs.map(h => ({who: alias.get(h.id), kin: h.kin || '', line: h.line === 'p' ? t('branche paternelle') : h.line === 'm' ? t('branche maternelle') : '', share: h.share, born: dt(persons[h.id]?.birth)}));
        // les pièces : sorte et année, sans cote ni service
        const KIND = {N: t('naissance'), M: t('mariage'), D: t('décès'), V: t('divorce')};
        const decP = [], cnt = {}, years = [];
        for (const it of P?.list || []) {
            if (!KIND[it.kind] || it.state === 'na') continue;
            const y = D?.acts?.[it.key]?.year || (it.kind === 'N' ? persons[it.person_id]?.birth?.year : it.kind === 'D' ? persons[it.person_id]?.death?.year : null);
            if (Number(it.person_id) === Number(D.deceased_id) && it.kind !== 'M') decP.push(t(it.kind === 'N' ? 'Naissance du défunt ({y})' : 'Décès du défunt ({y})', {y: y ? anonDate(String(y), dates === 'exact' ? 'year' : dates, t) : '?'}));
            else { cnt[it.kind] = (cnt[it.kind] || 0) + 1; if (y) years.push(Number(y)); }
        }
        const cntTxt = Object.entries(cnt).map(([k, n]) => `${n} ${KIND[k]}${n > 1 ? 's' : ''}`).join(', ');
        const span = years.length ? ` (${anonDate(String(Math.min(...years)), dates === 'exact' ? 'year' : dates, t)} → ${anonDate(String(Math.max(...years)), dates === 'exact' ? 'year' : dates, t)})` : '';
        return {confirm, title: t('Dossier X — demande d’avis'), made: t('Copie anonymisée faite le {d} · noms, lieux et dates modifiés', {d: today}),
            dec: `${t('Le défunt')}${facts.length ? ', ' + facts.join(', ') : ''}${where ? ` (${where})` : ''}. ${situ.join(' ')}`.trim(),
            rows, pieces: [...decP, cntTxt ? t('{list} dans les branches{span}.', {list: cntTxt, span}) : ''].filter(Boolean).join(' · '), question: String(question || '').trim(),
            tree: {dec: `${t('Le défunt')}${dt(dec.death) ? ' · † ' + dt(dec.death) : ''}`, heirs: rows.map(r => `${r.who}${r.born ? ' · ° ' + r.born : ''}`)}};
    }
    function anonTreeSvg(T) {
        const W = 150, H = 34, gap = 14, n = Math.max(1, T.heirs.length), w = Math.max(320, n * (W + gap) + gap), x0 = (w - W) / 2;
        const box = (x, y, txt, dark) => `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${dark ? '#1f2937' : '#e8f1ff'}" stroke="${dark ? '#111' : '#2563eb'}" stroke-width="1.5"/><text x="${x + W / 2}" y="${y + 21}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" fill="${dark ? '#fff' : '#111827'}">${esc(txt.length > 24 ? txt.slice(0, 23) + '…' : txt)}</text>`;
        const hs = T.heirs.map((h, i) => { const x = gap + i * (W + gap) + (w - (n * (W + gap) + gap)) / 2; return `<line x1="${x0 + W / 2}" y1="${10 + H}" x2="${x + W / 2}" y2="90" stroke="#8a93a3" stroke-width="1.3"/>${box(x, 90, h, false)}`; }).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 134" width="100%" style="max-width:${w}px" role="img" aria-label="tree">${hs}${box(x0, 10, T.dec, true)}</svg>`;
    }
    function anonHtml(M, {t = T0, page = true} = {}) {
        const body = `<h1 style="font-size:16pt;margin:0 0 4px">${esc(M.title)}</h1><p style="color:#555;margin:0 0 14px">${esc(M.made)}</p>
            <h2 style="font-size:12pt">${esc(t('Le défunt'))}</h2><p>${esc(M.dec)}</p>
            <h2 style="font-size:12pt">${esc(t('L’arbre'))}</h2>${anonTreeSvg(M.tree)}
            <h2 style="font-size:12pt">${esc(t('Héritiers et parts (indicatif)'))}</h2>${(M.confirm || []).map(c => `<p class="succ-confirm" style="border:1.5px solid currentColor;padding:2mm;font-weight:700">⚖️ ${esc(c)}</p>`).join('')}<table style="border-collapse:collapse;width:100%" border="1" cellpadding="5"><tbody>${M.rows.map(r => `<tr><td>${esc(r.who)}</td><td>${esc([r.kin, r.line].filter(Boolean).join(', '))}</td><td style="text-align:right"><b>${esc(r.share)}</b></td></tr>`).join('')}</tbody></table>
            <h2 style="font-size:12pt">${esc(t('Pièces'))}</h2><p>${esc(M.pieces || '—')}</p>
            ${M.question ? `<h2 style="font-size:12pt">${esc(t('Ma question'))}</h2><p style="white-space:pre-wrap">${esc(M.question)}</p>` : ''}
            <p style="font-size:9pt;color:#555;margin-top:18px">${esc(t('Parts indicatives, à faire vérifier par le notaire. Aucun nom, aucune adresse, aucune image d’acte.'))}</p>`;
        return page ? `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(M.title)}</title><style>body{font:11pt/1.5 Georgia,serif;max-width:760px;margin:24px auto;padding:0 16px;color:#111;background:#fff}td{vertical-align:top}</style></head><body>${body}</body></html>` : body;
    }
    /**
     * Ce que l'anti-fuite cherche : chaque nom et prénom du dossier, chaque commune, chaque cote, le numéro du dossier, le notaire.
     * rare = true : aussi les prénoms (même rares) ; sinon seulement les noms de famille.
     */
    function leakTerms(D, {rare = true} = {}) {
        const terms = [], add = (v, kind) => { const s = String(v || '').trim(); if (s.length >= 3 && !/^\d{1,4}$/.test(s)) terms.push({v: s, kind}); };
        const COMMON = new Set(['les', 'des', 'une', 'pour', 'dans', 'avec', 'sans', 'ses', 'son', 'sur', 'par']);
        for (const p of Object.values(D?.graph?.persons || {})) {
            String(p.last || '').split(/[\s-]+/).forEach(w => add(w, 'name'));
            if (rare) String(p.first || '').split(/[\s,-]+/).forEach(w => add(w, 'first'));
            for (const e of [p.birth, p.death]) if (e?.place) add(String(e.place).split(/[,(]/)[0], 'place');
        }
        for (const a of Object.values(D?.acts || {})) { if (a?.place) add(String(a.place).split(/[,(]/)[0], 'place'); for (const s of a?.sources || []) add(s, 'cote'); }
        add(String(D?.death_place_text || '').split(/[,(]/)[0], 'place');
        add(D?.number, 'number'); add(D?.notary_ref, 'number'); add(D?.notary, 'name'); String(D?.notary || '').split(/\s+/).forEach(w => add(w.replace(/^m[eᵉ]\.?$/i, ''), 'name'));
        const seen = new Set();
        return terms.filter(x => { const k = fold(x.v); if (!k || k.length < 3 || COMMON.has(k) || seen.has(k)) return false; seen.add(k); return true; });
    }
    const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    /** un terme cherché comme un mot entier, sans tenir compte des accents ni des majuscules */
    function findTerms(text, terms, keep = []) {
        const plain = String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const kept = new Set(keep.map(fold));
        return terms.filter(x => !kept.has(fold(x.v)) && new RegExp(`(^|[^a-z0-9])${reEsc(x.v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase())}(?=$|[^a-z0-9])`).test(plain));
    }
    /** remplace dans la question ce que l'anti-fuite a trouvé : (nom), (prénom), (commune), (cote), (numéro) */
    function scrub(text, found, t = T0) {
        let s = String(text || '');
        const W = {name: t('(nom)'), first: t('(prénom)'), place: t('(commune)'), cote: t('(cote)'), number: t('(numéro)')};
        for (const x of [...found].sort((a, b) => b.v.length - a.v.length)) {
            const pat = [...x.v].map(c => { const b = c.normalize('NFD').replace(/[̀-ͯ]/g, ''); return /[a-z]/i.test(b) ? `[${reEsc(b.toLowerCase())}${reEsc(b.toUpperCase())}${reEsc(c)}${reEsc(c.toLowerCase())}${reEsc(c.toUpperCase())}]\\p{M}*` : reEsc(c); }).join('');
            s = s.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${pat}(?=$|[^\\p{L}\\p{N}])`, 'gu'), (m, a) => a + W[x.kind]);
        }
        return s;
    }
    /** les montants d'une question : retirés (conseillé) ou arrondis à un ordre d'idée */
    const AMOUNT = /(\d[\d\s  .,]*\d|\d)\s?(?:€|euros?|eur\b|francs?|f\b)/gi;
    function amounts(text, mode = 'removed', t = T0) {
        return String(text || '').replace(AMOUNT, m => {
            if (mode !== 'rounded') return t('(montant)');
            const n = Number(String(m).replace(/[^\d,.]/g, '').replace(/[.\s](?=\d{3}\b)/g, '').replace(',', '.')); if (!Number.isFinite(n) || !n) return t('(montant)');
            const p = 10 ** Math.max(0, Math.floor(Math.log10(n))); return t('environ {n} €', {n: (Math.round(n / p) * p).toLocaleString('fr-FR')});
        });
    }

    return {addMonths, monthsBetween, ageText, remiseOf, pieceAge, ageChecks, FIELDS, REL_KINDS, fold, lev1, parseDate, ficheOf, cmpField, identity, idBadge, prefill,
        CELLS, ready, readySum, idCheck, sameDay, orders, scenario, diffIds, COMO_CHOICES, DEPTS, deptOf, anonDate, anonModel, anonTreeSvg, anonHtml, leakTerms, findTerms, scrub, amounts, okDate, esc};
});
