/* LCNDA — 💬 La bulle des diagrammes et des cartes : un clic (ou le survol, ou Entrée / Espace au clavier) sur une case, une zone, une barre,
 * une part, un point, une bulle ou une ligne montre ce qu'il y a derrière ce chiffre.
 *   - le titre de l'élément et sa valeur ; un texte à soi avec des variables ({zone}, {valeur}, {pourcentage}, {rang}, {total}, {n}, {titre}) ;
 *   - les personnes et les événements comptés (nom, dates, lieu, photo), chacun ouvre sa fiche ; une petite répartition (décennie, siècle, sexe, sorte) ;
 *   - 🧺 dans un panier, ☰ voir en liste, ⧉ copier, 📌 figer en annotation (dans l'éditeur).
 * D'où viennent les données :
 *   data-bl (case de la carte en grille…) : data-bl-t (titre), data-bl-v (nombre), data-bl-vt (nombre écrit), data-bl-rows (lignes du tableau),
 *     data-bl-ids (personnes) ;
 *   sinon un élément qui a une info-bulle <title> (« Étiquette : valeur ») : la ligne du tableau qui porte cette étiquette, ses personnes (ids, ids0…) et sa note.
 *   Les éléments qui ont déjà leur action au clic (liste des personnes d'un point, fenêtre de détail, étape d'un récit…) la gardent.
 * Confidentialité : les personnes sont relues par le serveur (api diagram_bulle) : vivants et fiches confidentielles jamais nommés, en consultation aussi
 * (le propriétaire peut demander les vivants chez lui : « Montrer aussi les vivants », ext.diagramLiving ; jamais un invité ni le mode consultation).
 * La bulle est posée par-dessus la page : elle ne part jamais à l'export (on peut la « figer » en annotation, qui, elle, part).
 * Réglages (⚙️ Personnaliser → « 💬 Bulle ») gardés dans spec.o.bulle ; « ⭐ Bulle par défaut » dans le style par défaut des diagrammes
 * (heritage-diagram-perso.js : cleanStyle garde « bulle »). Cadre : LCNDA_EXT.cadres (editor, apply).
 * API : LCNDA_EXT.diagramBulle = {attach, open, close, clean, settings, DEF, FIELDS, render}. Essai : tests/test-diagram-bulle-gens.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    if (ext.diagramBulle) return;
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
    const nf = (n, d = 0) => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr', {maximumFractionDigits: d});
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));

    /* ═════════ Les réglages ═════════ */
    const FIELDS = [['name', 'Le nom'], ['dates', 'Les dates (naissance – décès)'], ['event', 'L’événement et sa date'], ['place', 'Le lieu'], ['gender', 'Le sexe']];
    const SORTS = [['', 'Dans l’ordre du diagramme'], ['name', 'Par nom (A → Z)'], ['date', 'Par date (les plus anciens d’abord)'], ['date-desc', 'Par date (les plus récents d’abord)']];
    const DATES = [['year', 'L’année (1785)'], ['full', 'La date complète (12 mars 1785)'], ['century', 'Le siècle (XVIIIe s.)']];
    const SPLITS = [['', 'Aucune'], ['decade', 'Par décennie'], ['century', 'Par siècle'], ['sex', 'Par sexe'], ['what', 'Par sorte d’événement']];
    const SIZES = [['s', 'Petite'], ['m', SENS('Moyenne', 'medium')], ['l', 'Grande']];
    const POS = [['near', 'Près de l’élément'], ['right', 'Fixée à droite'], ['bottom', 'Fixée en bas']];
    const OPENS = [['click', 'Au clic'], ['hover', 'Au survol']];
    const DEF = {on: true, open: 'click', fields: ['name', 'dates', 'event', 'place'], max: 8, sort: '', dateFmt: 'year', photo: false, size: 'm', pos: 'near', cadre: null, bg: '', fg: '', accent: '', text: '', split: ''};
    const one = (v, list, d) => (list.some(x => x[0] === v) ? v : d);
    /** des réglages validés (rien qui puisse sortir d'un attribut, des nombres bornés) */
    function clean(b) {
        const s = b && typeof b === 'object' ? b : {}, out = {};
        if (typeof s.on === 'boolean') out.on = s.on;
        if (s.open !== undefined) out.open = one(s.open, OPENS, 'click');
        if (Array.isArray(s.fields)) out.fields = [...new Set(s.fields.filter(f => FIELDS.some(x => x[0] === f)))];
        if (s.max !== undefined && Number.isFinite(num(s.max))) out.max = clamp(Math.round(num(s.max)), 1, 50);
        if (s.sort !== undefined) out.sort = one(s.sort, SORTS, '');
        if (s.dateFmt !== undefined) out.dateFmt = one(s.dateFmt, DATES, 'year');
        if (typeof s.photo === 'boolean') out.photo = s.photo;
        if (s.size !== undefined) out.size = one(s.size, SIZES, 'm');
        if (s.pos !== undefined) out.pos = one(s.pos, POS, 'near');
        if (s.split !== undefined) out.split = one(s.split, SPLITS, '');
        ['bg', 'fg', 'accent'].forEach(k => { if (s[k] !== undefined) out[k] = hexOk(s[k]) ? s[k] : ''; });
        if (typeof s.text === 'string') out.text = s.text.replace(/[<>]/g, '').slice(0, 300);
        if (s.cadre && typeof s.cadre === 'object') { const c = ext.cadres?.clean ? ext.cadres.clean(s.cadre) : null; if (c && !(ext.cadres.isEmpty?.(c))) out.cadre = c; }
        else if (s.cadre === null) out.cadre = null;
        return out;
    }
    const defaultBulle = () => { try { const d = ext.diagramPerso?.getDefault?.(); return d?.v?.bulle ? clean(d.v.bulle) : {}; } catch (_) { return {}; } };
    /** les réglages d'un diagramme : les siens, sinon la bulle par défaut, sinon ceux de départ */
    const settings = spec => ({...DEF, ...defaultBulle(), ...clean(spec?.o?.bulle)});

    /* ═════════ Ce qu'il y a derrière un élément ═════════ */
    const OWN = '[data-dfa-pids],[data-dfa-pid],[data-c2-pids],[data-c2-pid],[data-c2-step],[data-cq-i],.cpr-c,[data-cpr-person],[data-cq-person],[data-cq-trade],[data-cq-crisis-open],.cq-miss,[data-geo-zoom],[data-p9-install],.dg-note,a,button,[data-dgn-h]';
    const tagOf = el => String(el?.tagName || '').toLowerCase();
    const titleOf = el => { const t = [...(el?.children || [])].find(c => tagOf(c) === 'title'); return t ? t.textContent.trim() : ''; };
    /* ── un plan « vu d'en haut » (heritage-diagram-haut.js) : ses morceaux ont un nom (data-pn), pas d'info-bulle ;
          la bulle dit ce que le tableau sait du morceau : ses colonnes remplies, chacune avec son nom ── */
    const PLAN_SKIP = /^(color|lat|lon|x|y|geo|forme|police|taille|pid|ids|photo|img|image)$/;
    const isPlan = svg => svg?.getAttribute?.('data-plat') === '1';
    const PLAN_SUM = /^(n|v|value|kids|docs|evs|deeds|photos|letters|proofs|hours|hab|area)$/; // ce qui s'additionne quand plusieurs lignes parlent du même morceau
    const planWord = s => String(s ?? '').replace(/\s*\([^()]*\)\s*$/, '').trim();
    const planLabel = s => i18n(String(s ?? '')).replace(/\s*[(（:].*$/, '').trim();
    const planIndex = new WeakMap(); // un dessin → ce qui se cherche par son nom (refait à chaque nouveau dessin)
    function planRows(svg, spec) {
        let ix = svg && planIndex.get(svg); if (ix) return ix;
        ix = {first: new Map(), other: new Map(), pairs: new Map(), tas: new Map(), names: []};
        const grids = ext.diagramRender?.KINDS?.[spec?.kind]?.grids, put = (m, k, x) => { if (k) { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); } };
        (Array.isArray(grids) ? grids : []).forEach(g => {
            const cols = (Array.isArray(g?.cols) ? g.cols : []).filter(c => c?.k), text = cols.filter(c => !c.type || c.type === 'text' || c.type === 'place' || c.type === 'person');
            (Array.isArray(spec?.[g?.key]) ? spec[g.key] : []).slice(0, 5000).forEach((row, i) => {
                if (!row || typeof row !== 'object') return;
                text.forEach((c, j) => { const x = {row, i, cols, k: c.k}, brut = String(row[c.k] ?? '').trim(), deux = !j && /^(.+?)\s+:\s+(.+)$/.exec(brut);
                    for (const w of new Set([brut, planWord(brut), ...(deux ? [`${deux[1]}, ${deux[2]}`] : [])])) put(j ? ix.other : ix.first, w, x);
                    if (deux) put(ix.tas, deux[1], {...x, tas: deux[1]}); }); // « Ussel : Laboureurs » : la part « Ussel, Laboureurs », et tout Ussel ensemble
                if (text.length > 1) { const [a, b] = [planWord(row[text[0].k]), planWord(row[text[1].k])]; if (a && b) { put(ix.pairs, `${a}|${b}`, {row, i, cols, k: text[0].k, k2: text[1].k}); put(ix.pairs, `${b}|${a}`, {row, i, cols, k: text[0].k, k2: text[1].k}); } }
            });
        });
        ix.names = [...new Set([...ix.first.keys(), ...ix.tas.keys()])].filter(w => w.length > 1).sort((a, b) => b.length - a.length).slice(0, 1000);
        if (svg) planIndex.set(svg, ix);
        return ix;
    }
    /** un morceau d'un plan → ce que dira la bulle, ou null (un arbre, une rivière, une rue : rien à dire) */
    function planOf(el, spec, svg = el?.closest?.('svg')) {
        const nom = String(el?.dataset?.pn || '').trim(); if (!nom) return null;
        const ix = planRows(svg, spec), at = nom.indexOf(' : '), words = [nom, planWord(nom)];
        if (at > 0) words.push(nom.slice(at + 3).trim(), planWord(nom.slice(at + 3)), nom.slice(0, at).trim());
        let hit = null, title = '', same = null, deux = false;
        const val = (x, k) => String(x.row[k] ?? '').trim();
        // plusieurs lignes du même nom : celle dont une autre case est écrite dans le nom du morceau (« Étienne MAZAUD (1616–1680) »), sinon toutes ensemble
        const no = (/^[\w-]+:(\d+)(?:-|$)/.exec(el.dataset.pc || '') || [])[1] || ''; // « maison:10-etienne-lacombe » : le numéro Sosa sépare deux personnes du même nom
        const dit = x => { const reste = nom.split(planWord(val(x, x.k))).join(' '); return x.cols.filter(c => c.k !== x.k && val(x, c.k).length > 2 && reste.includes(val(x, c.k))).length + (no && val(x, 'sosa') === no ? 9 : 0); };
        const pick = l0 => { const l = l0.filter(x => x.cols === l0[0].cols), pts = l.length > 1 && !l[0].tas ? l.map(dit) : l.map(() => 0), top = Math.max(...pts); same = l.filter((x, i) => pts[i] === top); hit = same[0]; title = hit.tas || val(hit, hit.k); };
        for (const w of words) { const l = ix.first.get(w) || ix.tas.get(w); if (l) { pick(l); break; } }
        if (!hit) for (const w of words) { // « MAZAUD 1850-1900 » : la ligne MAZAUD dont une autre case dit 1850-1900
            const x = ix.names.find(y => w.startsWith(y + ' ')); if (!x) continue; const rest = w.slice(x.length + 1).trim(), l = (ix.first.get(x) || []).filter(y => y.cols.some(c => val(y, c.k) === rest)); if (l.length) { hit = l[0]; same = l; title = w; break; } } // « LACOMBE – MAZAUD » : la ou les lignes qui relient les deux
        if (!hit) for (const w of words) { const two = w.split(/ – | → | et | \/ /); if (two.length !== 2) continue; deux = true; const l = ix.pairs.get(`${two[0].trim()}|${two[1].trim()}`); if (l) { hit = l[0]; same = l; title = w; break; } }
        if (!hit && !deux) { const w = ix.names.find(x => words.some(y => y.length > x.length && y.endsWith(x) && /[\s’']/.test(y[y.length - x.length - 1]))); if (w) pick(ix.first.get(w) || ix.tas.get(w)); }
        if (!hit) for (const w of words) { const l = ix.other.get(w); if (l) { hit = l[0]; same = l.filter(x => x.cols === hit.cols); title = w; break; } }
        if (!hit) return null;
        const {row, cols} = hit, facts = [], all = [...new Set((same || [hit]).map(x => x.row))], many = all.length, count = cols.find(c => c.k === 'n') || cols.find(c => (c.k === 'v' || c.k === 'value') && c.type === 'number');
        const sum = c => all.reduce((a, r) => { const x = num(r[c.k]); return a + (Number.isFinite(x) ? x : String(r[c.k] ?? '').trim() === '' && /\bvide\s*[:=]/.test(String(c.label)) ? 1 : 0); }, 0);
        const suites = row.s0 !== undefined && Array.isArray(spec?.series) ? spec.series.map((x, i) => ({k: `s${i}`, label: x?.name || i18n('Combien')})).slice(0, 8) : []; // un tableau à séries (camembert, barres) : ses nombres sont dans s0, s1…
        const total = suites.length ? suites.reduce((a, c) => a + sum(c), 0) : count ? (many > 1 ? sum(count) : num(row[count.k])) : NaN;
        if (many > 1) { facts.push(['', i18n('{n} lignes', {n: nf(many)})]); [...cols.filter(c => c.type === 'number' && PLAN_SUM.test(c.k)), ...suites].forEach(c => { const s = sum(c); if (s) facts.push([planLabel(c.label), nf(s, 2)]); }); }
        else cols.forEach(c => {
            if (c.k === hit.k || c.k === hit.k2 || PLAN_SKIP.test(c.k) || c.type === 'color' || facts.length >= 8) return;
            const v = String(row[c.k] ?? '').trim(); if (!v) return;
            const t = c.type === 'select' ? i18n(String((c.choices || []).find(x => String(x?.[0]) === v)?.[1] ?? v)) : c.type === 'number' && c.k !== 'year' && c.k !== 'born' && c.k !== 'died' && Number.isFinite(num(v)) ? nf(num(v), 2) : placeName(v).slice(0, 160);
            if (t) facts.push([planLabel(c.label), t]);
        });
        const ids = many > 1 ? [] : idList(row.ids); if (!ids.length && many <= 1 && Number(row.pid) > 0) ids.push(Number(row.pid));
        return {title, valueText: '', value: (count || suites.length) && Number.isFinite(total) ? total : null, multi: many > 1, total: null, pct: null, rank: null, note: '', items: [], ids, facts, row};
    }
    /** l'élément visé (dans le dessin) → {el, mode: 'ex' | 'title' | 'plan', title, d} ou null */
    function targetOf(t, box) {
        const svg = box?.querySelector('svg'); if (!svg || !t || !svg.contains(t) || t === svg) return null;
        const ex = t.closest('[data-bl]'); if (ex && svg.contains(ex)) return {el: ex, mode: 'ex'};
        if (t.closest(OWN)) return null;
        let el = t.closest('rect,path,circle,ellipse,polygon,polyline,line,g,text,use');
        for (let k = 0; el && el !== svg && k < 6; k++, el = el.parentElement) {
            if (el.closest(OWN) || tagOf(el) === 'svg') return null;
            const ti = titleOf(el); if (ti) return {el, mode: 'title', title: ti};
        }
        return isPlan(svg) ? planTarget(t.closest('[data-pc][data-pn]'), box?._blSpec || {}, svg) : null;
    }
    const planTarget = (el, spec, svg) => { const d = el && svg.contains(el) ? planOf(el, spec, svg) : null; return !d ? null : !d.multi && (d.row.s0 !== undefined || (d.row.label !== undefined && d.row.value !== undefined)) ? {el, mode: 'title', title: d.title, row: d.row} : {el, mode: 'plan', title: d.title, d}; };
    const placeName = s => String(s ?? '').replace(/\s+-?\d{1,3}(?:[.,]\d+)?\s*,\s*-?\d{1,3}(?:[.,]\d+)?\s*$/, '').trim();
    const WHAT = {n: 'Naissance', d: 'Décès', m: 'Mariage', r: 'Résidence'};
    const whatOf = r => { const w = String(r?.what ?? '').trim().toLowerCase(); if (WHAT[w]) return w; const tg = String(r?.tag || '').toUpperCase();
        if (/^(BIRT|CHR|BAPM)$/.test(tg)) return 'n'; if (/^(DEAT|BURI|CREM)$/.test(tg)) return 'd'; if (tg === 'MARR') return 'm'; return w ? 'x' : ''; };
    const yearOf = v => { const m = String(v ?? '').match(/-?\d{3,4}/); return m ? Number(m[0]) : null; };
    const idList = v => [...new Set(String(v ?? '').split(',').map(x => Math.floor(Number(x))).filter(x => x > 0 && x < 1e9))].slice(0, 500);
    const rowsOf = spec => (Array.isArray(spec?.rows) ? spec.rows : []).filter(r => r && typeof r === 'object');
    /** « Bretagne — Hommes : 12 (40 %) » → {label, series, value} */
    function splitTitle(t) {
        const s = String(t || ''); const i = s.lastIndexOf(' : ');
        const left = i > 0 ? s.slice(0, i) : s, right = i > 0 ? s.slice(i + 3) : '';
        const [label, series] = left.split(' — ');
        return {label: (label || '').trim(), series: (series || '').trim(), value: right.trim()};
    }
    /** ce que la bulle montre : {title, valueText, value, pct, rank, total, note, items: [{pid, name, date, place, what, year, gender}], ids} */
    function dataOf(tg, spec, box) {
        if (tg.mode === 'plan') return tg.d;
        const svg = box.querySelector('svg'), rows = rowsOf(spec);
        if (tg.mode === 'ex') {
            const el = tg.el, v = num(el.dataset.blV), all = [...svg.querySelectorAll('[data-bl]')].map(x => num(x.dataset.blV)).filter(Number.isFinite);
            const total = all.reduce((a, b) => a + Math.max(0, b), 0);
            const idx = [...new Set(String(el.dataset.blRows || '').split(',').filter(x => /^\d+$/.test(x)).map(Number))].slice(0, 500);
            const items = idx.map(i => spec.rows?.[i]).filter(r => r && typeof r === 'object').map(r => ({pid: Number(r.pid) > 0 ? Number(r.pid) : 0, name: String(r.name ?? r.who ?? '').slice(0, 120), date: String(r.date ?? r.year ?? ''), year: yearOf(r.date ?? r.year), place: placeName(r.place ?? r.label), what: whatOf(r)}));
            const ids = idList(el.dataset.blIds);
            return {title: el.dataset.blT || '', valueText: el.dataset.blVt || (Number.isFinite(v) ? nf(v, 2) : ''), value: v, total, pct: total > 0 && Number.isFinite(v) ? v / total * 100 : null,
                rank: Number.isFinite(v) ? 1 + all.filter(x => x > v).length : null, note: el.dataset.blNote || '', items, ids: ids.length ? ids : [...new Set(items.map(x => x.pid).filter(Boolean))]};
        }
        const key = r => String(r.label ?? r.name ?? r.word ?? r.place ?? '').trim();
        const {label, series, value} = tg.row ? {label: key(tg.row), series: '', value: ''} : splitTitle(tg.title); // un plan vu d'en haut a déjà trouvé sa ligne : « Ussel : Laboureurs » n'est pas « Ussel » qui vaut « Laboureurs »
        const row = tg.row || rows.find(r => key(r) === label) || null, deux = tg.row ? /^(.+?)\s+:\s+(.+)$/.exec(label) : null, lot = deux ? rows.filter(r => key(r).startsWith(`${deux[1]} : `)) : rows; // une part : comptée dans son rond, pas dans tous
        const ser = Array.isArray(spec.series) ? spec.series : [], j = Math.max(0, ser.findIndex(s => String(s?.name || '') === series));
        const v = row ? num(row['s' + j] ?? row.value ?? row.v) : num(value);
        const col = lot.map(r => num(r['s' + j] ?? r.value ?? r.v)).filter(Number.isFinite), total = col.reduce((a, b) => a + Math.max(0, b), 0);
        const ids = row ? idList(row['ids' + j] ?? (j === 0 ? row.ids : '')) : [];
        if (row && !ids.length && Number(row.pid) > 0) ids.push(Number(row.pid));
        return {title: deux ? `${deux[1]} — ${deux[2]}` : series ? `${label} — ${series}` : label || tg.title, valueText: value || (Number.isFinite(v) ? nf(v, 2) : ''), value: v, total: row ? total : null,
            pct: row && total > 0 && Number.isFinite(v) ? v / total * 100 : null, rank: row && Number.isFinite(v) ? 1 + col.filter(x => x > v).length : null,
            note: row ? String(row.note ?? row.comment ?? '').slice(0, 300) : '', items: [], ids};
    }
    /** les personnes relues par le serveur (masquées si vivantes ou confidentielles) */
    const peopleMemo = new Map();
    async function people(ids) {
        if (!ids.length) return new Map();
        const lp = ext.diagramLiving?.() || {}, k = ids.join(',') + (lp.vivants ? '|v' : ''); if (peopleMemo.has(k)) return peopleMemo.get(k); // 👁 « Montrer aussi les vivants » (heritage-diagram-theme-survol.js ; propriétaire seulement, vérifié par le serveur)
        const pr = A().api('diagram_bulle', {ids: ids.join(','), ...lp}).then(r => new Map((r.people || []).map(p => [Number(p.ask), p]))).catch(e => { peopleMemo.delete(k); throw e; });
        peopleMemo.set(k, pr); if (peopleMemo.size > 40) peopleMemo.delete(peopleMemo.keys().next().value);
        return pr;
    }
    /** les lignes de la bulle : les événements du tableau complétés par les fiches, ou les fiches seules */
    async function itemsOf(d) {
        const P = await people(d.ids.length ? d.ids : [...new Set(d.items.map(x => x.pid).filter(Boolean))].slice(0, 500));
        const fromP = (p, base = {}) => p?.hidden ? {pid: 0, hidden: p.hidden, name: i18n(p.name)} : p ? {...base, pid: p.id, name: p.name || base.name, gender: p.gender, photo: p.photo,
            birth: p.birth, death: p.death, year: base.year ?? p.birth?.year ?? null, place: base.place || p.birth?.place || p.death?.place || ''} : base;
        if (d.items.length) return d.items.map(it => (it.pid && P.has(it.pid) ? fromP(P.get(it.pid), it) : it.pid ? {pid: 0, hidden: 'gone', name: i18n('Fiche introuvable')} : it));
        return d.ids.map(id => (P.has(id) ? fromP(P.get(id)) : null)).filter(Boolean);
    }

    /* ═════════ Le dessin de la bulle ═════════ */
    const ROMAN = n => { let s = '', x = n; for (const [a, b] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (x >= a) { s += b; x -= a; } return s; };
    const fmtDate = (v, f) => { const t = String(v ?? '').trim(); if (!t) return ''; const y = yearOf(t); if (f === 'full') return t; if (y === null) return t; if (f === 'century') return i18n('{c}e s.', {c: ROMAN(Math.floor((y - 1) / 100) + 1)}); return String(y); };
    const lifeOf = (it, f) => { const a = fmtDate(it.birth?.date, f), b = fmtDate(it.death?.date, f); return a || b ? `${a ? '° ' + a : ''}${a && b ? ' – ' : ''}${b ? '† ' + b : ''}` : ''; };
    const SEX = {male: '♂', female: '♀'};
    function fieldHtml(f, it, st) {
        if (f === 'name') return `<b class="h-bl-f h-bl-f-name">${esc(it.name || i18n('Sans nom'))}</b>`;
        if (it.hidden) return '';
        if (f === 'dates') { const t = lifeOf(it, st.dateFmt); return t ? `<span class="h-bl-f h-bl-f-dates">${esc(t)}</span>` : ''; }
        if (f === 'event') { const w = it.what && WHAT[it.what] ? i18n(WHAT[it.what]) : ''; const dt = fmtDate(it.date, st.dateFmt); return w || dt ? `<span class="h-bl-f h-bl-f-event">${esc([w, dt].filter(Boolean).join(' '))}</span>` : ''; }
        if (f === 'place') return it.place ? `<span class="h-bl-f h-bl-f-place">${esc(it.place)}</span>` : '';
        if (f === 'gender') return SEX[it.gender] ? `<span class="h-bl-f h-bl-f-gender" aria-label="${esc(it.gender === 'male' ? i18n('Homme') : i18n('Femme'))}">${SEX[it.gender]}</span>` : '';
        return '';
    }
    const sortItems = (list, s) => {
        const vis = list.filter(x => !x.hidden), hid = list.filter(x => x.hidden), y = x => x.year ?? x.birth?.year ?? null;
        if (s === 'name') vis.sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr', {sensitivity: 'base'}));
        else if (s === 'date' || s === 'date-desc') vis.sort((a, b) => ((y(a) ?? 1e9) - (y(b) ?? 1e9)) * (s === 'date' ? 1 : -1) || (s === 'date-desc' && (y(a) === null) - (y(b) === null)));
        return [...vis, ...hid];
    };
    function splitHtml(list, how) {
        if (!how) return '';
        const g = new Map(), add = k => { if (k) g.set(k, (g.get(k) || 0) + 1); };
        list.filter(x => !x.hidden).forEach(x => { const y = x.year ?? x.birth?.year ?? null;
            if (how === 'decade' && y !== null) add(`${Math.floor(y / 10) * 10}`); else if (how === 'century' && y !== null) add(i18n('{c}e s.', {c: ROMAN(Math.floor((y - 1) / 100) + 1)}));
            else if (how === 'sex') add(x.gender === 'male' ? i18n('Hommes') : x.gender === 'female' ? i18n('Femmes') : ''); else if (how === 'what') add(x.what && WHAT[x.what] ? i18n(WHAT[x.what]) : ''); });
        if (!g.size) return '';
        const rows = [...g.entries()].sort((a, b) => (how === 'decade' ? Number(a[0]) - Number(b[0]) : b[1] - a[1])).slice(0, 8), mx = Math.max(...rows.map(r => r[1]));
        return `<div class="h-bl-split" aria-label="${esc(i18n('Répartition'))}">${rows.map(([k, n]) => `<div class="h-bl-sr"><span>${esc(k)}</span><i style="width:${Math.round(n / mx * 100)}%"></i><b>${nf(n)}</b></div>`).join('')}</div>`;
    }
    /** le texte à soi : {zone}, {valeur}, {pourcentage}, {rang}, {total}, {n}, {titre} */
    const fillText = (t, d, n, spec) => String(t || '').replace(/\{(zone|valeur|pourcentage|rang|total|n|titre)\}/g, (m, k) => ({
        zone: d.title, valeur: d.valueText || (d.facts && Number.isFinite(d.value) ? nf(d.value, 2) : ''), pourcentage: d.pct === null || d.pct === undefined ? '—' : `${nf(d.pct, 1)} %`, rang: d.rank ?? '—', total: d.total === null || d.total === undefined ? '—' : nf(d.total, 2),
        n: nf(n), titre: spec?.o?.title || ''}[k] ?? m));
    /** le HTML de la bulle (aussi l'aperçu dans « Personnaliser ») ; items : null = en cours de lecture */
    function render(d, items, st, spec, {editor = false, pinned = false} = {}) {
        const list = items ? sortItems(items, st.sort) : null, shown = list ? list.slice(0, st.max) : [];
        const fields = st.fields.length ? st.fields : ['name'];
        const li = it => { const inner = `${st.photo && !it.hidden ? (it.photo ? `<img class="h-bl-ph" src="${esc(it.photo)}" alt="" loading="lazy">` : '<span class="h-bl-ph h-bl-ph0" aria-hidden="true">👤</span>') : ''}<span class="h-bl-fs">${fields.map(f => fieldHtml(f, it, st)).join('')}</span>`;
            return it.hidden ? `<li class="is-hidden">${inner}</li>` : it.pid ? `<li><button type="button" class="h-bl-it" data-bl-open="${it.pid}" title="${esc(i18n('Ouvrir la fiche'))}">${inner}</button></li>` : `<li><span class="h-bl-it">${inner}</span></li>`; };
        const free = st.text ? `<p class="h-bl-free">${esc(fillText(st.text, d, list ? list.length : 0, spec))}</p>` : '';
        const canTake = !kiosk() && !!ext.connexions?.take && list && list.some(x => x.pid && !x.hidden);
        // 📌 Figer (dans l'éditeur, jamais en consultation) ; déjà figée : « 📌 Figé · Retirer » la retire (↶ pour revenir)
        const pin = !editor || kiosk() ? '' : pinned ? `<button type="button" class="button small secondary is-on" data-bl-unpin aria-pressed="true" title="${esc(i18n('Ce chiffre est figé sur le dessin : un clic retire l’annotation (↶ Annuler pour la remettre)'))}">📌 ${esc(i18n('Figé · Retirer'))}</button>`
            : `<button type="button" class="button small secondary" data-bl-pin title="${esc(i18n('Garder ce chiffre sur le dessin, comme une annotation (il part à l’export)'))}">📌 ${esc(i18n('Figer'))}</button>`;
        return `<div class="h-bl-head"><div class="h-bl-hd"><b class="h-bl-t">${esc(d.title || i18n('Élément'))}</b>${d.valueText !== '' ? `<span class="h-bl-v">${esc(d.valueText)}</span>` : ''}</div><button type="button" class="icon-button small h-bl-x" data-bl-x aria-label="${esc(i18n('Fermer'))}" title="${esc(i18n('Fermer (Échap)'))}">×</button></div>
            ${free}${d.facts?.length ? `<dl class="h-bl-facts">${d.facts.map(([l, v]) => `<dt>${esc(l)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${d.note ? `<p class="h-bl-note">📝 ${esc(d.note)}</p>` : ''}
            ${list === null ? `<p class="h-bl-load muted">${esc(i18n('Lecture…'))}</p>` : list.length ? `<ul class="h-bl-list" data-bl-list>${shown.map(li).join('')}</ul>${list.length > shown.length ? `<p class="h-bl-more muted">${esc(i18n('et {n} de plus…', {n: nf(list.length - shown.length)}))}</p>` : ''}` : ''}
            ${list ? splitHtml(list, st.split) : ''}
            ${list && list.length ? `<div class="h-bl-acts">${canTake ? `<button type="button" class="button small secondary" data-bl-take>🧺 ${esc(i18n('Mettre dans un panier'))}</button>` : ''}${list.some(x => x.pid) && ext.diagramPeopleDialog ? `<button type="button" class="button small secondary" data-bl-list-open>☰ ${esc(i18n('Voir en liste'))}</button>` : ''}<button type="button" class="button small secondary" data-bl-copy>⧉ ${esc(i18n('Copier'))}</button>${pin}</div>`
                : `<div class="h-bl-acts"><button type="button" class="button small secondary" data-bl-copy>⧉ ${esc(i18n('Copier'))}</button>${pin}</div>`}`;
    }
    /** les couleurs, la taille, le cadre */
    function dress(pop, st) {
        pop.classList.remove('h-bl--s', 'h-bl--m', 'h-bl--l'); pop.classList.add('h-bl--' + st.size);
        pop.style.setProperty('--bl-bg', st.bg || ''); pop.style.setProperty('--bl-fg', st.fg || ''); pop.style.setProperty('--bl-ac', st.accent || '');
        ['--bl-bg', '--bl-fg', '--bl-ac'].forEach(k => { if (!pop.style.getPropertyValue(k)) pop.style.removeProperty(k); });
        try { ext.cadres?.apply?.(pop, st.cadre || null); } catch (_) {}
    }

    /* ═════════ Ouvrir, placer, fermer ═════════ */
    let cur = null; // {pop, el, box, d, items, st, spec, api}
    const narrow = () => window.innerWidth <= 480;
    function place(pop, el, st) {
        pop.classList.remove('is-near', 'is-right', 'is-sheet');
        const mode = narrow() || st.pos === 'bottom' ? 'sheet' : st.pos === 'right' ? 'right' : 'near';
        pop.classList.add('is-' + mode);
        pop.style.left = pop.style.top = pop.style.right = pop.style.bottom = '';
        if (mode !== 'near') return;
        const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
        let x = r.right + 10, y = r.top + r.height / 2 - h / 2;
        if (x + w > vw - 8) x = r.left - w - 10;
        if (x < 8) { x = clamp(r.left + r.width / 2 - w / 2, 8, vw - w - 8); y = r.bottom + 10; if (y + h > vh - 8) y = r.top - h - 10; }
        y = clamp(y, 8, Math.max(8, vh - h - 8));
        pop.style.left = `${Math.round(x)}px`; pop.style.top = `${Math.round(y)}px`;
        // dans une fenêtre qui décale ses enfants « fixed » (transform) : on corrige l'écart mesuré
        const got = pop.getBoundingClientRect(), dx = got.left - x, dy = got.top - y;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { pop.style.left = `${Math.round(x - dx)}px`; pop.style.top = `${Math.round(y - dy)}px`; }
    }
    function close({focus = false} = {}) {
        if (!cur) return; const c = cur; cur = null;
        c.pop.remove(); c.el?.classList?.remove('is-bl-on'); c.el?.setAttribute?.('aria-expanded', 'false');
        document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onOutside, true);
        if (focus && c.el?.isConnected) c.el.focus?.({preventScroll: true});
    }
    function onKey(e) {
        if (!cur) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close({focus: true}); }
    }
    function onOutside(e) { if (!cur) return; if (cur.pop.contains(e.target) || e.target.closest?.('.ui-actmenu, .toast, .cx-bpick, dialog.dfa-people')) return; if (targetOf(e.target, cur.box)?.el === cur.el) return; close(); }
    async function open(el, box, {keyboard = false} = {}) {
        const spec = box._blSpec || {}, api = box._blApi || null, st = settings(spec);
        const tg = el.matches?.('[data-bl]') ? {el, mode: 'ex'} : (!titleOf(el) && isPlan(el.closest?.('svg')) && planTarget(el, spec, el.closest('svg'))) || {el, mode: 'title', title: titleOf(el)};
        if (cur && cur.el === el) { close({focus: keyboard}); return null; }
        close();
        const d = dataOf(tg, spec, box), editor = !!api, key = pinKey(el, d), pinned = () => editor && pinIndex(api, key) >= 0;
        const host = box.closest('dialog[open]') || document.body;
        const pop = document.createElement('div'); pop.className = 'h-bl'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'false'); pop.setAttribute('aria-label', d.title || i18n('Détail'));
        pop.tabIndex = -1; pop.dataset.blPop = '1'; pop.setAttribute('data-export-skip', '1');
        dress(pop, st);
        const needList = d.ids.length || d.items.some(x => x.pid);
        pop.innerHTML = render(d, needList ? null : d.items, st, spec, {editor, pinned: pinned()});
        host.appendChild(pop); place(pop, el, st);
        cur = {pop, el, box, d, items: needList ? null : d.items, st, spec, api, key};
        el.classList.add('is-bl-on'); el.setAttribute('aria-expanded', 'true');
        document.addEventListener('keydown', onKey, true); setTimeout(() => { if (cur?.pop === pop) document.addEventListener('pointerdown', onOutside, true); }, 0);
        pop.addEventListener('click', e => onPopClick(e, pop));
        if (keyboard) (pop.querySelector('.h-bl-it, [data-bl-x]') || pop).focus({preventScroll: true});
        if (needList) {
            try { const items = await itemsOf(d); if (cur?.pop !== pop) return pop; cur.items = items; pop.innerHTML = render(d, items, st, spec, {editor, pinned: pinned()}); place(pop, el, st); if (keyboard) (pop.querySelector('.h-bl-it, [data-bl-x]') || pop).focus({preventScroll: true}); }
            catch (err) { if (cur?.pop === pop) { pop.querySelector('.h-bl-load')?.replaceWith(Object.assign(document.createElement('p'), {className: 'h-bl-load muted', textContent: '⚠️ ' + (err.message || err)})); } }
        }
        return pop;
    }
    const lines = c => [`${c.d.title}${c.d.valueText !== '' ? ' : ' + c.d.valueText : ''}`, ...(c.st.text ? [fillText(c.st.text, c.d, (c.items || []).length, c.spec)] : []), ...(c.d.facts || []).map(([l, v]) => (l ? `${l} : ${v}` : v)), ...(c.d.note ? [c.d.note] : []),
        ...sortItems(c.items || [], c.st.sort).map(it => '- ' + [it.name, it.hidden ? '' : lifeOf(it, c.st.dateFmt), it.hidden ? '' : [it.what && WHAT[it.what] ? i18n(WHAT[it.what]) : '', fmtDate(it.date, c.st.dateFmt)].filter(Boolean).join(' '), it.hidden ? '' : it.place].filter(Boolean).join(' · '))];
    async function copyText(t) {
        try { await navigator.clipboard.writeText(t); return true; } catch (_) {
            const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; (cur?.pop || document.body).appendChild(ta); ta.select();
            let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok; }
    }
    function onPopClick(e, pop) {
        const c = cur; if (!c || c.pop !== pop) return;
        const b = e.target.closest('button'); if (!b) return;
        const toast = (m, k) => A()?.toast?.(m, k);
        if (b.hasAttribute('data-bl-x')) return close({focus: true});
        if (b.dataset.blOpen) { const id = Number(b.dataset.blOpen); if (!id) return;
            if (c.box.closest('.h-dg-dlg, dialog[open]')) return toast(i18n('{name} : ferme l’éditeur et clique à nouveau pour ouvrir sa fiche.', {name: b.querySelector('.h-bl-f-name')?.textContent || i18n('Cette personne')}));
            close(); A()?.openPersonById?.(id); return; }
        const vis = (c.items || []).filter(x => x.pid && !x.hidden);
        if (b.hasAttribute('data-bl-take')) { if (kiosk()) return toast(i18n('Mode consultation : rien ne peut être mis de côté.'));
            ext.connexions?.take?.(vis.map(x => ({kind: 'person', ref_id: x.pid, title: x.name, value: lifeOf(x, 'year')})), {anchor: b, ask: 'multi'}); return; }
        if (b.hasAttribute('data-bl-list-open')) { const ids = vis.map(x => x.pid); ext.diagramPeopleDialog?.(ids, c.d.title, !!c.box.closest('.h-dg-dlg, dialog[open]')); return; }
        if (b.hasAttribute('data-bl-copy')) { copyText(lines(c).join('\n')).then(ok => toast(ok ? i18n('✓ Copié.') : i18n('Copie impossible.'), ok ? '' : 'error')); return; }
        if ((b.hasAttribute('data-bl-pin') || b.hasAttribute('data-bl-unpin')) && c.api) {
            if (kiosk()) return toast(i18n('Mode consultation : le diagramme ne peut pas être modifié.'));
            // les annotations du diagramme du moment (le ↶ général de l'éditeur, ⌘Z, a pu le remplacer par une copie)
            const notesNow = () => { const s = c.api.spec(); s.o = s.o || {}; if (!Array.isArray(s.o.notes)) s.o.notes = []; return s.o.notes; };
            const find = (l, n) => { const k = l.indexOf(n); if (k >= 0) return k; const j = JSON.stringify(n); return l.findIndex(x => JSON.stringify(x) === j); };
            const redraw = () => { c.api.changed(); c.api.repaintPerso?.(); };
            const undoToast = (m, undo, redo) => (A()?.undoToast ? A().undoToast(m, {undo, redo}) : toast(m));
            if (b.hasAttribute('data-bl-unpin')) {
                const l = notesNow(), i = pinIndex(c.api, c.key); close(); if (i < 0) return;
                const was = l[i]; l.splice(i, 1); redraw();
                undoToast(i18n('📌 Annotation figée retirée'), () => { const l2 = notesNow(); if (find(l2, was) < 0) l2.splice(Math.min(i, l2.length), 0, was); redraw(); }, () => { const l2 = notesNow(), j = find(l2, was); if (j >= 0) l2.splice(j, 1); redraw(); });
                return;
            }
            const l = notesNow(); if (l.length >= 60) return toast(i18n('60 annotations au plus.'), 'error');
            const text = (c.st.text ? fillText(c.st.text, c.d, (c.items || []).length, c.spec) : `${c.d.title}${c.d.valueText !== '' ? ' : ' + c.d.valueText : c.d.facts?.length ? ' · ' + c.d.facts[0].filter(Boolean).join(' : ') : ''}`).slice(0, 120);
            const n = {t: 'text', text, color: hexOk(c.st.accent) ? c.st.accent : '#1d1d1f', anchor: 'middle', ...pinAt(c, text), pin: c.key};
            l.push(n); close(); redraw();
            undoToast(i18n('📌 Bulle figée en annotation'), () => { const l2 = notesNow(), j = find(l2, n); if (j >= 0) l2.splice(j, 1); redraw(); }, () => { const l2 = notesNow(); if (find(l2, n) < 0) l2.push(n); redraw(); });
        }
    }
    /** 📌 ce qui relie une annotation figée à sa case : le titre de l'élément (« Corrèze (19) », « MAZAUD — Hommes ») */
    const pinKey = (el, d) => String(el?.dataset?.blT ? 'bl:' + el.dataset.blT : 't:' + (d?.title || titleOf(el))).slice(0, 160);
    const pinIndex = (api, key) => { const l = api?.spec?.()?.o?.notes; return Array.isArray(l) ? l.findIndex(n => n && typeof n === 'object' && n.pin === key) : -1; };
    /** où poser le texte figé : centré au-dessus de l'élément (en dessous s'il touche le haut), jamais coupé par un bord du dessin */
    function pinAt(c, text) {
        const svg = c.box.querySelector('svg'), vb = svg?.viewBox?.baseVal, sr = svg?.getBoundingClientRect(), r = c.el.getBoundingClientRect();
        const W = vb?.width || sr?.width || 600, H = vb?.height || sr?.height || 400;
        let box = null; const m = svg?.getScreenCTM?.();
        if (m) { try { const inv = m.inverse(), pt = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(inv); }; const a = pt(r.left, r.top), z = pt(r.right, r.bottom); box = {x0: Math.min(a.x, z.x), y0: Math.min(a.y, z.y), x1: Math.max(a.x, z.x), y1: Math.max(a.y, z.y)}; } catch (_) { box = null; } }
        if (!box) { const kx = sr?.width ? W / sr.width : 1, ky = sr?.height ? H / sr.height : 1; box = {x0: (r.left - (sr?.left || 0)) * kx, y0: (r.top - (sr?.top || 0)) * ky, x1: (r.right - (sr?.left || 0)) * kx, y1: (r.bottom - (sr?.top || 0)) * ky}; }
        const fs = 12 * clamp(num(c.spec?.o?.scale) || 1, .5, 3) * 1.1, tw = [...String(text)].length * fs * .58;
        const x = tw + 8 >= W ? W / 2 : clamp((box.x0 + box.x1) / 2, tw / 2 + 4, W - tw / 2 - 4);
        let y = box.y0 - fs * .35; if (y < fs * 1.2) y = box.y1 + fs * 1.1;
        y = clamp(y, fs * 1.2, H - fs * .3);
        const q = v => Math.round(clamp(v, 0, 1) * 1000) / 1000;
        return {x: q(x / W), y: q(y / H)};
    }

    /* ═════════ Sur un dessin : clic, survol, clavier ═════════ */
    const MAX_FOCUS = 400;
    /** les éléments du dessin qu'on peut viser au clavier (Tab) : un rôle de bouton et un nom */
    function mark(box) {
        const svg = box.querySelector('svg'); if (!svg || settings(box._blSpec).on === false) return;
        const list = [...svg.querySelectorAll('[data-bl]')];
        if (list.length < MAX_FOCUS) svg.querySelectorAll('title').forEach(t => { const el = t.parentElement; if (!el || el === svg || el.closest(OWN) || el.closest('[data-bl]') || list.length >= MAX_FOCUS) return; if (t.textContent.trim()) list.push(el); });
        const plan = new Map(); if (isPlan(svg) && list.length < MAX_FOCUS) { const spec = box._blSpec || {}, vus = new Set(); // un plan : un arrêt par ligne du tableau (la maison, pas son étiquette)
            svg.querySelectorAll('[data-pc][data-pn]').forEach(el => { if (list.length >= MAX_FOCUS || el.closest(OWN) || titleOf(el)) return; const d = planOf(el, spec, svg); if (!d || vus.has(d.row)) return; vus.add(d.row); plan.set(el, d); list.push(el); }); }
        list.slice(0, MAX_FOCUS).forEach(el => {
            if (el.hasAttribute('data-bl-k')) return;
            el.setAttribute('data-bl-k', '1'); el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); el.setAttribute('aria-haspopup', 'dialog'); el.setAttribute('aria-expanded', 'false');
            const d = plan.get(el);
            el.setAttribute('aria-label', d ? [d.title, ...d.facts.slice(0, 4).map(f => f.filter(Boolean).join(' : '))].join(', ') : el.dataset.blT ? `${el.dataset.blT} : ${el.dataset.blVt ?? ''}` : titleOf(el));
        });
    }
    function attach(box, spec, api) {
        if (!box || box.closest?.('.h-dg-mini, .h-dg-gallery')) return;
        box._blSpec = spec || box._blSpec || {}; box._blApi = api ?? box._blApi ?? null;
        if (cur && cur.box === box && !cur.el.isConnected) close();
        mark(box);
        if (box._blBound) return; box._blBound = true;
        let down = null, hoverT = 0, leaveT = 0;
        box.addEventListener('pointerdown', e => { down = {x: e.clientX, y: e.clientY}; }, true);
        box.addEventListener('click', e => {
            const st = settings(box._blSpec); if (st.on === false) return;
            if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return; // un glisser (cadrage d'une carte) : pas une bulle
            const tg = targetOf(e.target, box); if (!tg) return;
            open(tg.el, box);
        });
        box.addEventListener('keydown', e => {
            if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
            const tg = targetOf(e.target, box); if (!tg || tg.el !== e.target) return;
            if (settings(box._blSpec).on === false) return;
            e.preventDefault(); e.stopPropagation(); open(tg.el, box, {keyboard: true});
        });
        box.addEventListener('pointerover', e => {
            const st = settings(box._blSpec); if (st.on === false || st.open !== 'hover' || e.pointerType === 'touch') return;
            const tg = targetOf(e.target, box); clearTimeout(leaveT); if (!tg || cur?.el === tg.el) return;
            clearTimeout(hoverT); hoverT = setTimeout(() => open(tg.el, box), 220);
        });
        box.addEventListener('pointerout', e => {
            const st = settings(box._blSpec); if (st.open !== 'hover') return; clearTimeout(hoverT);
            if (cur?.box === box && !cur.pop.contains(e.relatedTarget)) { leaveT = setTimeout(() => { if (cur?.box === box && !cur.pop.matches(':hover') && !cur.pop.contains(document.activeElement)) close(); }, 350); }
        });
        // le dessin redessiné (lecture ▶ année par année, aperçu) : les éléments retrouvent leur rôle
        let mt = 0; new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(() => { if (box.isConnected) { if (cur?.box === box && !cur.el.isConnected) close(); mark(box); } }, 60); }).observe(box, {childList: true});
    }
    window.addEventListener('resize', () => { if (cur) place(cur.pop, cur.el, cur.st); });

    /* ═════════ ⚙️ Personnaliser → 💬 Bulle ═════════ */
    const SAMPLE = {title: 'Creuse (23)', valueText: '7', value: 7, total: 40, pct: 17.5, rank: 3, note: '', ids: [], items: [
        {pid: 0, name: 'Jean MAZAUD', birth: {date: '12 mars 1785', year: 1785}, death: {date: '1850', year: 1850}, what: 'n', date: '12 mars 1785', year: 1785, place: 'Aubusson', gender: 'male'},
        {pid: 0, name: 'Marie LACOMBE', birth: {date: '1790', year: 1790}, death: {date: '4 mai 1861', year: 1861}, what: 'd', date: '4 mai 1861', year: 1861, place: 'Guéret', gender: 'female'},
        {pid: 0, name: 'Paul DURAND', birth: {date: '1812', year: 1812}, what: 'm', date: '1834', year: 1834, place: 'Aubusson', gender: 'male'},
        {pid: 0, hidden: 'living', name: 'Personne vivante'}]};
    const sel = (attr, list, v) => `<select ${attr}>${list.map(([k, l]) => `<option value="${esc(k)}"${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>`;
    function secHtml(spec) {
        const st = settings(spec), own = !!spec?.o?.bulle, def = defaultBulle();
        const order = [...st.fields, ...FIELDS.map(f => f[0]).filter(k => !st.fields.includes(k))];
        const fl = order.map((k, i) => { const F = FIELDS.find(x => x[0] === k); return `<li class="h-bl-fl" data-bl-fld="${k}"><label class="ui-toggle"><input type="checkbox" data-bl-fon="${k}" ${st.fields.includes(k) ? 'checked' : ''}><i></i>${esc(i18n(F[1]))}</label><span class="h-bl-mv"><button type="button" class="icon-button small" data-bl-up="${k}" aria-label="${esc(i18n('Monter : {f}', {f: i18n(F[1])}))}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="icon-button small" data-bl-down="${k}" aria-label="${esc(i18n('Descendre : {f}', {f: i18n(F[1])}))}" ${i === order.length - 1 ? 'disabled' : ''}>↓</button></span></li>`; }).join('');
        const col = (k, l, d) => `<label class="h-dgp-row"><span>${esc(i18n(l))}</span><input type="color" data-bl-k="${k}" value="${esc(hexOk(st[k]) ? st[k] : d)}"><button type="button" class="link-button" data-bl-reset="${k}" ${st[k] ? '' : 'hidden'}>${esc(i18n('↺ Comme l’app'))}</button></label>`;
        return `<div class="h-bl-cfg" data-bl-cfg>
            <label class="ui-toggle"><input type="checkbox" data-bl-k="on" ${st.on !== false ? 'checked' : ''}><i></i>${esc(i18n('Montrer la bulle sur ce diagramme'))}</label>
            <div class="h-dgp-grid">
                <label class="h-dgp-row"><span>${esc(i18n('Elle s’ouvre'))}</span>${sel('data-bl-k="open"', OPENS, st.open)}</label>
                <label class="h-dgp-row"><span>${esc(i18n('Lignes montrées'))}</span><input type="number" min="1" max="50" step="1" data-bl-k="max" value="${st.max}"></label>
                <label class="h-dgp-row"><span>${esc(i18n('Tri'))}</span>${sel('data-bl-k="sort"', SORTS, st.sort)}</label>
                <label class="h-dgp-row"><span>${esc(i18n('Les dates'))}</span>${sel('data-bl-k="dateFmt"', DATES, st.dateFmt)}</label>
                <label class="ui-toggle"><input type="checkbox" data-bl-k="photo" ${st.photo ? 'checked' : ''}><i></i>${esc(i18n('Avec la photo'))}</label>
                <label class="h-dgp-row"><span>${esc(i18n('Répartition'))}</span>${sel('data-bl-k="split"', SPLITS, st.split)}</label>
                <label class="h-dgp-row"><span>${esc(i18n('Taille'))}</span>${sel('data-bl-k="size"', SIZES, st.size)}</label>
                <label class="h-dgp-row"><span>${esc(i18n('Position'))}</span>${sel('data-bl-k="pos"', POS, st.pos)}</label>
                ${col('bg', 'Fond', '#ffffff')}${col('fg', 'Texte', '#1d1d1f')}${col('accent', 'Couleur du chiffre', '#2f6fdd')}
                <div class="h-dgp-row"><span>${esc(i18n('Cadre'))}</span><button type="button" class="button small secondary" data-bl-cadre>🖌 ${esc(ext.cadres?.label ? ext.cadres.label(st.cadre || {}) : i18n('Cadre…'))}</button></div>
            </div>
            <p class="h-bl-h">${esc(i18n('Ce qu’elle montre, dans cet ordre'))}</p><ul class="h-bl-fls" data-bl-fls>${fl}</ul>
            <label class="h-bl-txt"><span>${esc(i18n('Un texte à toi'))}</span><textarea data-bl-k="text" rows="2" maxlength="300" placeholder="${esc(i18n('{zone} : {valeur} ({pourcentage}), rang {rang}'))}">${esc(st.text)}</textarea></label>
            <p class="ui-hint">${esc(i18n('Variables : {zone}, {valeur}, {pourcentage}, {rang}, {total}, {n} (personnes), {titre}.'))}</p>
            <p class="h-bl-h">${esc(i18n('Aperçu'))}</p><div class="h-bl-prev" data-bl-prev aria-hidden="true"></div>
            <div class="h-dgp-acts"><button type="button" class="button small secondary" data-bl-undo disabled>↶ ${esc(i18n('Annuler'))}</button><button type="button" class="button small secondary" data-bl-def title="${esc(i18n('Les diagrammes sans bulle à eux prennent celle-ci'))}">⭐ ${esc(i18n('Bulle par défaut'))}</button>${own ? `<button type="button" class="link-button" data-bl-mine>${esc(i18n('↺ Revenir à la bulle par défaut'))}</button>` : ''}${Object.keys(def).length ? `<button type="button" class="link-button" data-bl-nodef>${esc(i18n('Plus de bulle par défaut'))}</button>` : ''}</div>
        </div>`;
    }
    function paintPrev(el, spec) {
        const box = el.querySelector('[data-bl-prev]'); if (!box) return;
        const st = settings(spec), pop = document.createElement('div'); pop.className = 'h-bl is-inline'; dress(pop, st);
        pop.innerHTML = render(SAMPLE, SAMPLE.items, st, spec, {editor: false}); pop.querySelectorAll('button').forEach(b => { b.tabIndex = -1; });
        box.replaceChildren(pop);
    }
    function bindSec(el, api, {signal}) {
        const hist = []; let redo = [];
        const spec = () => api.spec();
        const cfg = () => el.querySelector('[data-bl-cfg]');
        const undoBtn = () => { const b = el.querySelector('[data-bl-undo]'); if (b) b.disabled = !hist.length; };
        /** une modification : l'état d'avant gardé pour ↶ Annuler */
        let lastK = '', lastT = 0;
        const edit = (fn, repaint = false, key = '') => { const s = spec(); s.o = s.o || {};
            if (!key || key !== lastK || Date.now() - lastT > 900) { hist.push(clone(s.o.bulle ?? null)); if (hist.length > 60) hist.shift(); } // une frappe ou une couleur qui glisse : un seul ↶
            lastK = key; lastT = Date.now(); redo = [];
            const b = {...settings(s), ...(s.o.bulle || {})}; fn(b); s.o.bulle = clean(b); api.changed(repaint); if (!repaint) { paintPrev(el, s); undoBtn(); } };
        el.addEventListener('input', e => { const t = e.target; if (!cfg()?.contains(t)) return; const k = t.dataset.blK;
            if (k) { if (t.type === 'color') return edit(b => { b[k] = t.value; }, false, k); if (k === 'text') return edit(b => { b.text = t.value; }, false, k); }
        }, {signal});
        el.addEventListener('change', e => { const t = e.target; if (!cfg()?.contains(t)) return; const k = t.dataset.blK;
            if (t.dataset.blFon) { const f = t.dataset.blFon; return edit(b => { const order = [...el.querySelectorAll('[data-bl-fld]')].map(x => x.dataset.blFld); b.fields = order.filter(x => (x === f ? t.checked : b.fields.includes(x))); }); }
            if (!k || t.type === 'color' || k === 'text') return;
            if (t.type === 'checkbox') return edit(b => { b[k] = t.checked; });
            if (k === 'max') return edit(b => { b.max = t.value; }, true);
            return edit(b => { b[k] = t.value; }, false);
        }, {signal});
        el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !cfg()?.contains(b)) return;
            const toast = (m, k) => A()?.toast?.(m, k);
            const mv = b.dataset.blUp || b.dataset.blDown;
            if (mv) { const order = [...el.querySelectorAll('[data-bl-fld]')].map(x => x.dataset.blFld), i = order.indexOf(mv), j = i + (b.dataset.blUp ? -1 : 1); if (i < 0 || j < 0 || j >= order.length) return;
                [order[i], order[j]] = [order[j], order[i]]; return edit(x => { x.fields = order.filter(f => x.fields.includes(f)); }, true); }
            if (b.dataset.blReset) { const k = b.dataset.blReset; return edit(x => { x[k] = ''; }, true); }
            if (b.hasAttribute('data-bl-cadre')) {
                if (!ext.cadres?.editor) return toast(i18n('Les cadres ne sont pas chargés.'), 'error');
                const pv = el.querySelector('[data-bl-prev] .h-bl');
                ext.cadres.editor(b, settings(spec()).cadre || {}, style => edit(x => { x.cadre = style && !ext.cadres.isEmpty?.(style) ? style : null; }), {title: i18n('Cadre de la bulle'), preview: pv ? [pv] : [], allowNone: true, sides: true});
                return;
            }
            if (b.hasAttribute('data-bl-undo')) { if (!hist.length) return; const s = spec(); s.o = s.o || {}; redo.push(clone(s.o.bulle ?? null)); const prev = hist.pop(); if (prev === null) delete s.o.bulle; else s.o.bulle = prev; api.changed(true); return; }
            if (b.hasAttribute('data-bl-mine')) { const s = spec(); hist.push(clone(s.o?.bulle ?? null)); delete s.o.bulle; api.changed(true); return; }
            if (b.hasAttribute('data-bl-def') || b.hasAttribute('data-bl-nodef')) {
                const P = ext.diagramPerso; if (!P?.setDefault) return;
                const before = P.getDefault?.() ? clone(P.getDefault()) : null, bulle = b.hasAttribute('data-bl-def') ? clean({...settings(spec()), ...(spec().o?.bulle || {})}) : undefined;
                const next = before ? {...before, v: {...before.v}} : {id: 'custom', name: i18n('Mon style'), v: {}};
                if (bulle) next.v.bulle = bulle; else delete next.v.bulle;
                P.setDefault(next.v && Object.keys(next.v).length ? next : null);
                const back = () => { P.setDefault(before); api.changed(true); };
                A()?.undoToast ? A().undoToast(bulle ? i18n('⭐ Bulle par défaut de tous les diagrammes') : i18n('Plus de bulle par défaut'), {undo: back, redo: () => { P.setDefault(next.v && Object.keys(next.v).length ? next : null); api.changed(true); }}) : toast(bulle ? i18n('⭐ Bulle par défaut de tous les diagrammes') : i18n('Plus de bulle par défaut'));
                api.changed(true);
            }
        }, {signal});
        // l'aperçu, à chaque dessin du panneau
        const mo = new MutationObserver(() => { if (el.querySelector('[data-bl-prev]:empty')) { paintPrev(el, spec()); undoBtn(); } });
        mo.observe(el, {childList: true, subtree: true}); signal?.addEventListener?.('abort', () => mo.disconnect());
        paintPrev(el, spec()); undoBtn();
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'bulle', title: '💬 ' + i18n('Bulle'), hint: i18n('Ce qui s’ouvre quand on clique sur une case, une barre, une part, un point : les personnes et les événements derrière le chiffre.'), html: secHtml, bind: bindSec});

    ext.diagramBulle = {attach, open: (el, box, o) => open(el, box, o), close, clean, settings, DEF, FIELDS, render, dataOf, targetOf, planOf, fillText, current: () => cur};
    // les dessins posés avant l'arrivée de ce fichier (heritage-diagram-perso.js les a retenus)
    const late = () => document.querySelectorAll('.h-bl-host').forEach(b => { try { attach(b, b._blSpec, b._blApi); } catch (e) { console.error(e); } });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', late); else late();
})();
