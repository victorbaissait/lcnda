/* LCNDA — 📑 Répartir en pages et 👥 les noms de l'acte (Atelier de transcription) : les calculs, sans fenêtre (pour
 * heritage-atelier-pages-noms.js, heritage-transcribe.js, heritage-atelier-plus3.js, heritage-transcribe-trouve.js et les essais).
 *
 *  📑 Un seul texte coupé par « — page 2 — » (heritage-transcribe-pages.js) : le morceau n° i du texte est la page data.pages[i].
 *   - model(body) : les pages du texte, chacune une suite de morceaux du texte d'origine (ou d'un texte ajouté) ;
 *   - moveText (« C'est la page X » : un passage choisi va dans la page X, à la fin d'une page d'avant, au début d'une page d'après),
 *     movePage (glisser un bloc de texte), reverse (« ↕ Inverser les pages ») ;
 *   - build(m) : le nouveau texte avec ses repères, et remap(r) : où va une zone, une personne, un nom gardé (rien n'est perdu) ;
 *   - sortToOrder : le texte remis dans l'ordre des pages du document (cause du « page 2 suivie de la page 1 » : le texte de l'acte
 *     commencé sur la page 2, ou des pages remises dans un autre ordre, gardait son ordre d'avant et seuls les repères changeaient).
 *
 *  👥 Les décisions sur les personnes repérées (data.noms, gardées avec l'acte) : renommer, fusionner, séparer, ignorer, changer le
 *     rôle. Chaque règle vise des personnes par leur place dans le texte (décalée quand on écrit), sinon par leur nom (même
 *     orthographe ou proche) : quand le texte change et que tout est repéré à nouveau, la décision reste.
 *   - applyRich(rf, rules) (richFind, « Ce que l'app a trouvé »), applyEx(ex, rules) (extractAct, le tableau des personnes) ;
 *   - mapPeople(avant, après) : la personne d'avant → celle d'après (pour garder « écarté », les cases décochées…) ;
 *   - syncKept(people, text, region) : un nom gardé dans l'acte suit son texte quand on le corrige (« LAERAP » → « LACROIX »).
 *   ext.txPN = {...}
 */
(() => {
    'use strict';
    const G = typeof window !== 'undefined' ? window : globalThis;
    const ext = G.LCNDA_EXT = G.LCNDA_EXT || {};

    /* ═════════ 📑 les pages ═════════ */
    const MARK = () => /^—[ \t]*[\p{L}.]+[ \t]+\d+[^\n—]*—[ \t]*$/gmu;
    function marks(body) {
        const out = [], rx = MARK(), s = String(body || ''); let m;
        while ((m = rx.exec(s))) { out.push({at: m.index, end: m.index + m[0].length, n: Number((m[0].match(/\d+/) || [0])[0])}); if (!m[0].length) rx.lastIndex++; }
        return out;
    }
    /** les morceaux du texte (comme heritage-transcribe-pages.js) : [{s, e}] */
    function segments(body) {
        const s = String(body || ''), out = []; let from = 0;
        marks(s).forEach(k => { out.push({s: from, e: Math.max(from, k.at - 1)}); from = Math.min(s.length, k.end + 1); });
        out.push({s: from, e: Math.max(from, s.length)});
        return out;
    }
    /** les pages : m.pages[i] = [{s, e} (du texte d'origine) ou {t} (ajouté)] ; n pages au moins */
    function model(body, n = 0) {
        const b = String(body || ''), pages = segments(b).map(sg => (sg.e > sg.s ? [{s: sg.s, e: sg.e}] : []));
        while (pages.length < n) pages.push([]);
        return {body: b, pages};
    }
    const rLen = r => (r.t != null ? r.t.length : r.e - r.s);
    const rText = (m, r) => (r.t != null ? r.t : m.body.slice(r.s, r.e));
    const pageText = (m, i) => (m.pages[i] || []).map(r => rText(m, r)).join('');
    const pageTexts = m => m.pages.map((_, i) => pageText(m, i));
    /** un bord de morceau à la place pos de la page ; rend l'indice du morceau qui commence là */
    function cutAt(runs, pos) {
        let o = 0;
        for (let k = 0; k < runs.length; k++) {
            const r = runs[k], L = rLen(r);
            if (pos === o) return k;
            if (pos < o + L) { const d = pos - o, a = r.t != null ? {t: r.t.slice(0, d)} : {s: r.s, e: r.s + d}, b = r.t != null ? {t: r.t.slice(d)} : {s: r.s + d, e: r.e}; runs.splice(k, 1, a, b); return k + 1; }
            o += L;
        }
        return runs.length;
    }
    /** les blancs au début et à la fin d'une page s'en vont (le texte n'en garde pas entre deux repères) */
    function tidy(m, i) {
        const runs = m.pages[i] || [];
        const lead = () => { while (runs.length) { const r = runs[0], s = rText(m, r), k = s.length - s.replace(/^\s+/, '').length; if (!k) return; if (k >= s.length) { runs.shift(); continue; } if (r.t != null) r.t = r.t.slice(k); else r.s += k; return; } };
        const tail = () => { while (runs.length) { const r = runs[runs.length - 1], s = rText(m, r), k = s.length - s.replace(/\s+$/, '').length; if (!k) return; if (k >= s.length) { runs.pop(); continue; } if (r.t != null) r.t = r.t.slice(0, -k); else r.e -= k; return; } };
        lead(); tail(); m.pages[i] = runs.filter(r => rLen(r) > 0);
    }
    /** le passage [a, b) de la page i (sans les blancs autour) : enlevé, rendu */
    function take(m, i, a, b) {
        const runs = m.pages[i] || [], L = runs.reduce((n, r) => n + rLen(r), 0);
        a = Math.max(0, Math.min(L, a)); b = Math.max(a, Math.min(L, b));
        const ka = cutAt(runs, a), kb = cutAt(runs, b), out = runs.splice(ka, kb - ka);
        return out;
    }
    /** « C'est la page j » : le passage [a, b) de la page i va dans la page j (à la fin d'une page d'avant, au début d'une page d'après) */
    function moveText(m, i, a, b, j) {
        if (i === j || !m.pages[i] || j < 0) return false;
        while (m.pages.length <= j) m.pages.push([]);
        const got = take(m, i, a, b); if (!got.some(r => rText(m, r).trim())) { m.pages[i].splice(cutAt(m.pages[i], a), 0, ...got); return false; }
        const tmp = {body: m.body, pages: [got]}; tidy(tmp, 0);
        const dest = m.pages[j], has = dest.some(r => rText(m, r).trim());
        if (j < i) m.pages[j] = has ? [...dest, {t: '\n'}, ...tmp.pages[0]] : tmp.pages[0];
        else m.pages[j] = has ? [...tmp.pages[0], {t: '\n'}, ...dest] : tmp.pages[0];
        tidy(m, i); tidy(m, j);
        return true;
    }
    /** glisser : le texte de la page from va à la place to (les images ne bougent pas : c'est le texte qui change de page) */
    function movePage(m, from, to) { if (from === to || !m.pages[from] || to < 0 || to >= m.pages.length) return false; const [x] = m.pages.splice(from, 1); m.pages.splice(to, 0, x); return true; }
    /** ↕ Inverser les pages : le texte de la dernière page devient celui de la première, etc. */
    function reverse(m) { m.pages.reverse(); return m.pages.length > 1; }
    /** le texte de toutes les pages, coupé par les repères ; runs : où va chaque morceau du texte d'origine */
    function build(m, markerOf = n => `— page ${n} —`) {
        let body = ''; const runs = [];
        m.pages.forEach((rs, i) => {
            if (i) body += '\n' + markerOf(i + 1) + '\n';
            rs.forEach(r => { if (r.t == null) runs.push({s: r.s, e: r.e, o: body.length}); body += rText(m, r); });
        });
        return {body, runs, remap: r => remap(r, runs, body.length)};
    }
    /** une place {s, e} du texte d'avant → celle du nouveau texte (un passage coupé en deux reste avec son début) */
    function remap(r, runs, len) {
        const at = (x, end) => { let hit = runs.find(q => x >= q.s && (x < q.e || (end && x === q.e)));
            if (!hit && !end) hit = runs.find(q => x === q.e);
            return hit ? {q: hit, v: hit.o + (x - hit.s)} : null; };
        const s0 = Number(r.s) || 0, e0 = Math.max(s0, Number(r.e) || 0);
        let A = at(s0, false);
        if (!A) { const nx = runs.filter(q => q.s >= s0).sort((x, y) => x.s - y.s)[0]; A = nx ? {q: nx, v: nx.o} : {q: null, v: len}; }
        let e = A.v;
        if (e0 > s0) { const B = A.q && e0 <= A.q.e ? {v: A.q.o + (e0 - A.q.s)} : at(e0, true); e = B && B.v >= A.v ? B.v : A.q ? A.q.o + (A.q.e - A.q.s) : A.v; }
        return {...r, s: A.v, e: Math.max(A.v, e)};
    }
    /**
     * Le texte remis dans l'ordre des pages du document. cur : data.pages (les médias des morceaux, dans l'ordre du texte) ;
     * want : les médias dans l'ordre du document. → null (déjà dans l'ordre) ou {body, pages, remap}
     */
    function sortToOrder(body, cur, want, markerOf) {
        const C = (cur || []).map(Number), W = (want || []).map(Number).filter(id => C.includes(id));
        const order = [...W, ...C.filter(id => !W.includes(id))];
        if (order.length < 2 || order.every((id, i) => id === C[i])) return null;
        const m = model(body, C.length);
        const pages = order.map(id => m.pages[C.indexOf(id)] || []);
        const extra = m.pages.slice(C.length); // des repères en trop : leur texte reste à la fin
        m.pages = [...pages, ...extra];
        const b = build(m, markerOf);
        return {body: b.body, pages: order, remap: b.remap};
    }
    /**
     * Les titres de page écrits dans le texte (tapés, collés ou rendus par une lecture) : « Page 2 », « --- page 2 --- », « [p. 2] »,
     * « Folio 3 », « f° 3 : », « — page 2 — » d'une autre langue… une ligne seule. → [{at, end (fin de ligne, retour compris), n}]
     */
    const LOOSE = /^[ \t]*[-—–=_*#\[(<]{0,6}[ \t]*(?:page|pages?|p\.|pg\.?|folio|fol\.|f°|feuillet|seite|pagina|página|strona|blz\.?)[ \t]*(\d{1,3})[ \t]*[-—–=_*#\])>]{0,6}[ \t]*:?[ \t]*$/gimu;
    function headings(text) {
        const s = String(text || ''), out = [], rx = new RegExp(LOOSE.source, 'gimu'); let m;
        while ((m = rx.exec(s))) { const end = Math.min(s.length, m.index + m[0].length + (s[m.index + m[0].length] === '\n' ? 1 : 0)); out.push({at: m.index, end, n: Number(m[1])}); if (!m[0].length) rx.lastIndex++; }
        return out;
    }
    /** ✂ Couper aux titres de page écrits : le texte qui suit « Page 2 » va dans la page 2 (le titre s'en va) → le nombre de titres lus */
    function splitAtHeadings(m) {
        let done = 0;
        for (let i = m.pages.length - 1; i >= 0; i--) {
            const hs = headings(pageText(m, i)).filter(h => h.n >= 1 && h.n <= m.pages.length);
            for (let k = hs.length - 1; k >= 0; k--) {
                const h = hs[k], txt = pageText(m, i), j = h.n - 1, stop = k + 1 < hs.length ? hs[k + 1].at : txt.length;
                take(m, i, h.at, h.end); done++;
                const a = h.at, b = Math.max(a, stop - (h.end - h.at));
                if (j !== i && pageText(m, i).slice(a, b).trim()) moveText(m, i, a, b, j);
                tidy(m, i);
            }
        }
        return done;
    }
    /** les pages dont le texte est vide (pour « ✨ Lire » et l'aperçu) */
    const emptyPages = body => segments(body).map((sg, i) => (String(body).slice(sg.s, sg.e).trim() ? -1 : i)).filter(i => i >= 0);

    /* ═════════ 👥 les noms ═════════ */
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const norm = s => fold(s).replace(/[’']/g, ' ').replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();
    function lev(a, b) {
        if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
        let prev = Array.from({length: b.length + 1}, (_, k) => k);
        for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let k = 1; k <= b.length; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); prev = cur; }
        return prev[b.length];
    }
    /** à quel point deux noms se ressemblent, de 0 à 1 (« Catherine LAERAP » / « Catherine LACROIX » : le prénom compte) */
    function nameSim(a, b) {
        const x = norm(a), y = norm(b); if (!x || !y) return 0; if (x === y) return 1;
        const whole = 1 - lev(x, y) / Math.max(x.length, y.length);
        const wx = x.split(' '), wy = y.split(' ');
        const first = wx.length > 1 && wy.length > 1 && wx[0] === wy[0] ? .25 : 0;
        return Math.min(.99, Math.max(whole, first + (1 - lev(wx.slice(1).join(' '), wy.slice(1).join(' ')) / Math.max(1, wx.slice(1).join(' ').length, wy.slice(1).join(' ').length)) * .55));
    }
    /** prénom et nom d'un nom écrit (« Pierre MAZAUD », « Jean de LA COMBE ») */
    function splitName(name) {
        const w = String(name || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return {given: '', surname: ''};
        let k = w.findIndex((x, i) => i > 0 && /^\p{Lu}[\p{Lu}'’-]+$/u.test(x)); if (k < 0) k = w.length > 1 ? w.length - 1 : 1;
        while (k > 1 && /^(de|du|des|d'|d’|la|le)$/i.test(w[k - 1])) k--;
        return {given: w.slice(0, k).join(' '), surname: w.slice(k).join(' ')};
    }
    // les rôles de « Ce que l'app a trouvé » (et du tableau) ↔ ceux des personnes gardées dans l'acte (data.people)
    const ROLES = ['epoux', 'epouse', 'pere', 'mere', 'sujet', 'defunt', 'conjoint', 'temoin', 'parrain', 'marraine', 'declarant', 'parent', 'autre'];
    const KEPT_ROLE = {epoux: 'conjoint', epouse: 'conjoint', conjoint: 'conjoint', pere: 'parent', mere: 'parent', parent: 'parent', sujet: 'sujet', defunt: 'défunt', temoin: 'témoin', parrain: 'parrain', marraine: 'marraine', declarant: 'déclarant', autre: 'autre'};
    const FROM_KEPT = {conjoint: 'conjoint', 'conjoint défunt': 'conjoint', parent: 'parent', sujet: 'sujet', 'défunt': 'defunt', 'témoin': 'temoin', parrain: 'parrain', marraine: 'marraine', 'déclarant': 'declarant', autre: 'autre'};
    const OPS = ['rename', 'merge', 'split', 'ignore', 'role'];
    const mentionsOf = p => (Array.isArray(p.mentions) && p.mentions.length ? p.mentions : [[p.s, p.e]]).filter(m => Array.isArray(m) && m[1] >= m[0] && m[0] >= 0);
    const overlaps = (p, t) => t.e > t.s && mentionsOf(p).some(([a, b]) => a < t.e && t.s < b);
    const namesOf = p => [p.name, ...(p.variants || [])].filter(Boolean).map(norm);
    /** les personnes que vise une cible {n (nom), s, e} : à sa place dans le texte, sinon du même nom, sinon d'un nom très proche (une seule) */
    function findTarget(list, t, used = new Set()) {
        const free = list.filter(p => !used.has(p) && (p.name || p.unnamed));
        let hit = free.find(p => overlaps(p, t)); if (hit) return hit;
        hit = free.find(p => t.n && namesOf(p).includes(t.n)); if (hit) return hit;
        let best = null, bs = .72; free.forEach(p => { const v = Math.max(0, ...namesOf(p).map(x => nameSim(x, t.n))); if (v > bs) { bs = v; best = p; } });
        return best;
    }
    /** une cible pour une personne repérée (gardée dans data.noms) */
    const targetOf = p => ({n: norm(p.name), s: Math.max(0, Number(p.s) || 0), e: Math.max(0, Number(p.e) || 0)});
    /** une règle propre (ou null) : {op, at: [{n, s, e}], to, role} */
    function cleanRule(r) {
        if (!r || !OPS.includes(r.op)) return null;
        const at = (Array.isArray(r.at) ? r.at : []).slice(0, 12).map(t => ({n: norm(t?.n).slice(0, 160), s: Math.max(0, Math.round(Number(t?.s) || 0)), e: Math.max(0, Math.round(Number(t?.e) || 0))})).map(t => ({...t, e: Math.max(t.s, t.e)})).filter(t => t.n || t.e > t.s);
        if (!at.length || (r.op === 'merge' && at.length < 2)) return null;
        const str = v => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
        const out = {op: r.op, at};
        if (r.op === 'rename' || r.op === 'merge') { out.to = str(r.to); if (r.op === 'rename' && !out.to) return null; }
        if (r.op === 'split') { out.to = (Array.isArray(r.to) ? r.to : []).map(str).filter(Boolean).slice(0, 12); if (out.to.length < 2) return null; }
        if (r.op === 'role') { if (!ROLES.includes(r.role)) return null; out.role = r.role; }
        return out;
    }
    const cleanRules = rules => (Array.isArray(rules) ? rules : []).map(cleanRule).filter(Boolean).slice(-60);
    function setName(p, name) {
        if (!name || name === p.name) return;
        if (p.name && !(p.variants || []).includes(p.name) && Array.isArray(p.variants)) p.variants.push(p.name);
        p.name = name; const sp = splitName(name); p.given = sp.given; p.surname = sp.surname || (sp.given ? '' : name);
        p.byHand = true;
    }
    /**
     * Les règles sur une liste de personnes (richFind : rôle dans fields.role ; extractAct : rôle dans role, liens dans relations).
     * kind : 'rich' | 'ex'. Rend {list, gone (clés retirées), into (clé retirée → clé gardée)}.
     */
    function applyTo(list, rules, kind, {onIgnore} = {}) {
        const gone = new Set(), into = {};
        cleanRules(rules).forEach((r, ri) => {
            const live = list.filter(p => !gone.has(p.key));
            if (r.op === 'merge') {
                const used = new Set(), hits = r.at.map(t => { const p = findTarget(live, t, used); if (p) used.add(p); return p; }).filter(Boolean);
                if (hits.length < 2) return;
                const keep = hits[0];
                hits.slice(1).forEach(o => {
                    keep.mentions = [...mentionsOf(keep), ...mentionsOf(o)].sort((x, y) => x[0] - y[0]);
                    keep.variants = [...new Set([...(keep.variants || []), o.name, ...(o.variants || [])].filter(v => v && v !== keep.name))];
                    if (kind === 'rich') { keep.fields = keep.fields || {}; Object.entries(o.fields || {}).forEach(([k, f]) => { if (!keep.fields[k]) keep.fields[k] = f; }); }
                    else { ['job', 'residence', 'birthYear'].forEach(k => { if (!keep[k] && o[k]) keep[k] = o[k]; }); if (keep.age == null && o.age != null) keep.age = o.age; if ((!keep.role || keep.role === 'autre') && o.role) keep.role = o.role; keep.deceased = !!(keep.deceased || o.deceased); }
                    keep.s = Math.min(keep.s >= 0 ? keep.s : Infinity, o.s >= 0 ? o.s : Infinity); if (!Number.isFinite(keep.s)) keep.s = -1;
                    gone.add(o.key); into[o.key] = keep.key;
                });
                const first = mentionsOf(keep)[0]; if (first) keep.e = first[1];
                if (r.to) setName(keep, r.to); keep.merged = (keep.merged || 1) + hits.length - 1;
                return;
            }
            const p = findTarget(live, r.at[0]); if (!p) return;
            if (r.op === 'ignore') { gone.add(p.key); onIgnore?.(p); return; }
            if (r.op === 'rename') { setName(p, r.to); return; }
            if (r.op === 'role') { if (kind === 'rich') { p.fields = p.fields || {}; p.fields.role = {value: r.role, s: p.s, e: p.e, quote: '', own: true}; } else p.role = r.role; p.roleByHand = true; return; }
            if (r.op === 'split') {
                const ms = mentionsOf(p), n = r.to.length, made = r.to.map((name, k) => {
                    const mine = ms.length >= n ? ms.filter((_, j) => Math.min(j, n - 1) === k) : [ms[0] || [p.s, p.e]];
                    const q = kind === 'rich' ? {...p, fields: k ? {} : {...(p.fields || {})}, variants: []} : {...p, relations: k ? [] : [...(p.relations || [])], role: k ? 'autre' : p.role};
                    q.key = k ? `${p.key}x${ri}_${k}` : p.key; q.mentions = mine; q.s = mine[0][0]; q.e = mine[0][1]; q.name = name; const sp = splitName(name); q.given = sp.given; q.surname = sp.surname; q.byHand = true; q.split = true;
                    return q; });
                list.splice(list.indexOf(p), 1, ...made);
            }
        });
        return {list: list.filter(p => !gone.has(p.key)), gone, into};
    }
    /** « Ce que l'app a trouvé » (richFind) avec les décisions de l'acte ; les personnes ignorées passent dans « Écartés » */
    function applyRich(rf, rules) {
        if (!rf || !Array.isArray(rf.people) || !cleanRules(rules).length) return rf;
        const res = applyTo(rf.people, rules, 'rich', {onIgnore: p => { if (p.name && Array.isArray(rf.rejected) && !rf.rejected.some(x => x.label === p.name)) rf.rejected.push({label: p.name, why: 'user', s: p.s, e: p.e}); }});
        rf.people = res.list;
        (rf.ages || []).forEach(a => { if (res.into[a.owner]) a.owner = res.into[a.owner]; else if (res.gone.has(a.owner)) a.owner = ''; });
        rf.people.forEach(p => { const L = p.fields?.link; if (L?.of && res.into[L.of]) L.of = res.into[L.of]; });
        return rf;
    }
    /** ce que dit l'acte (extractAct, le tableau 👥 et « Ajouter à la généalogie ») avec les décisions de l'acte */
    function applyEx(ex, rules) {
        if (!ex || !Array.isArray(ex.people) || !cleanRules(rules).length) return ex;
        const res = applyTo(ex.people, rules, 'ex');
        const fix = k => (res.into[k] || (res.gone.has(k) ? null : k));
        ex.people = res.list;
        ex.people.forEach(p => { p.relations = (p.relations || []).map(x => ({...x, of: fix(x.of)})).filter(x => x.of && x.of !== p.key); });
        ex.relations = (ex.relations || []).map(x => { const y = {...x}; ['a', 'b', 'child', 'father', 'mother'].forEach(k => { if (y[k]) y[k] = fix(y[k]); }); return y; })
            .filter(x => ['a', 'b', 'child', 'father', 'mother'].every(k => !(k in x) || x[k] !== null) && !(x.a && x.a === x.b));
        return ex;
    }
    /**
     * La personne d'avant → celle d'après, quand tout est repéré à nouveau (pour garder les décisions de « Ce que l'app a trouvé ») :
     * d'abord à la même place dans le texte (et le même rôle), puis du même nom, puis d'un nom proche avec le même rôle.
     */
    function mapPeople(before, after) {
        const out = {}, used = new Set(), role = p => p?.fields?.role?.value || p?.role || '';
        const pass = test => (before || []).forEach(p => { if (out[p.key]) return; const q = (after || []).find(x => !used.has(x.key) && test(p, x)); if (q) { out[p.key] = q.key; used.add(q.key); } });
        pass((p, x) => mentionsOf(p).some(([a, b]) => b > a && overlaps(x, {s: a, e: b})) && (!role(p) || !role(x) || role(p) === role(x)));
        pass((p, x) => !!p.name && norm(p.name) === norm(x.name));
        pass((p, x) => mentionsOf(p).some(([a, b]) => b > a && overlaps(x, {s: a, e: b})));
        pass((p, x) => !!p.name && nameSim(p.name, x.name) >= .6 && role(p) === role(x));
        return out;
    }
    /** les places d'une règle se décalent quand le texte change (fn : la même que pour les personnes gardées) */
    const shiftRules = (rules, fn) => (rules || []).forEach(r => (r.at || []).forEach(t => fn(t)));
    /**
     * Un nom gardé dans l'acte (data.people) suit son texte quand on le corrige : region = [début, fin] de ce qui vient d'être écrit
     * (dans le nouveau texte). Le rôle et la fiche reliée restent. → le nombre de noms changés
     */
    function syncKept(people, text, region) {
        let n = 0; const [a, b] = region || [0, 0];
        (people || []).forEach(p => {
            if (!(p.e > p.s) || a > p.e || b < p.s) return;
            let s = p.s, e = Math.min(text.length, p.e);
            while (s < e && /[\s,.;:()]/.test(text[s])) s++;
            while (e > s && /[\s,.;:()]/.test(text[e - 1])) e--;
            const v = text.slice(s, e).replace(/\s+/g, ' ').trim();
            if (!v || v.length > 80 || /\n/.test(text.slice(s, e)) || !/\p{L}/u.test(v)) return;
            p.s = s; p.e = e; if (v !== p.name) { p.name = v; n++; }
        });
        return n;
    }
    /** les endroits où le nom est écrit tel quel (mot entier) */
    function occurrences(text, name) {
        const s = String(text || ''), w = String(name || '').trim(); if (!w) return [];
        const rx = new RegExp(`(?<![\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![\\p{L}\\d])`, 'gu'), out = []; let m;
        while ((m = rx.exec(s))) out.push([m.index, m.index + m[0].length]);
        return out;
    }
    /** ✂ Séparer : les noms proposés (les façons de l'écrire, sinon « Jean et Marie MARTIN » → deux noms) */
    function splitGuess(p) {
        const forms = [...new Set([p.name, ...(p.variants || [])].filter(Boolean))]; if (forms.length > 1) return forms;
        const w = String(p.name || '').split(/\s+(?:et|ou|&)\s+/i); if (w.length > 1) { const sur = splitName(w[w.length - 1]).surname; return w.map((x, i) => (i < w.length - 1 && sur && !splitName(x).surname ? `${x} ${sur}` : x)); }
        return [p.name || '', ''];
    }

    const api = {marks, segments, model, pageText, pageTexts, take, moveText, movePage, reverse, build, remap, sortToOrder, emptyPages, tidy, headings, splitAtHeadings,
        fold, norm, lev, nameSim, splitName, ROLES, KEPT_ROLE, FROM_KEPT, OPS, cleanRule, cleanRules, findTarget, targetOf, applyRich, applyEx, mapPeople, shiftRules, syncKept, occurrences, splitGuess};
    ext.txPN = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
