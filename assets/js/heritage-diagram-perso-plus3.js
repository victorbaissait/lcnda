/* LCNDA — 📊 Diagrammes : « ⚙️ Personnaliser +++ », vingt réglages de plus (sections ajoutées par ext.diagramPersoExtra).
 *  Tout est gardé DANS le diagramme (spec.o.p3), repris par les styles enregistrés (heritage-diagram-perso.js : STYLE_KEYS contient « p3 »,
 *  nettoyé par cleanStyle ci-dessous : sans ce qui ne vaut que pour ces chiffres-là) et dessiné par le rendu commun : aperçu, export, impression.
 *   🧑 Portrait de l'ancêtre au bout de sa barre (une catégorie = une personne : r.pid, ou une seule personne derrière la barre) : photo
 *      principale ; dans le dessin (donc l'export), seulement pour une personne décédée et pas confidentielle ; un vivant n'a que ses
 *      initiales (sa photo est posée sur l'aperçu de l'éditeur seulement, jamais en mode consultation).
 *   🚩 Petits drapeaux (pays, dessinés ici) et 🛡 armoiries (la couleur du champ, d'après le blasonnement de l'armorial livré :
 *      cc_place, sans réseau) à côté des noms de lieux.
 *   ↕ Catégories rangées à la main (glisser, ou ↑ ↓), ✎ renommées (clic sur le nom dans l'aperçu), 🙈 cachées (clic dans la légende) :
 *      o.p3.order, o.p3.ren, o.p3.hide, o.p3.col — par le nom d'origine, donc gardé quand les chiffres sont relus.
 *   🖨 Prêt pour l'imprimeur : fond perdu de 3 mm et traits de coupe (export PNG, PDF, impression).
 *   👁 Aperçu « comme le voit un daltonien » (protanopie, deutéranopie, tritanopie) : un filtre SVG sur l'aperçu seulement.
 *   📽 Pour projeter : gros textes, noir sur blanc, traits épais. 🌱 Barres qui poussent à l'ouverture (jamais dans un export ;
 *      « Réduire les animations » et prefers-reduced-motion respectés).
 *   🔗 Diagrammes liés : posés ensemble (tableau de bord, page), un clic sur une valeur filtre les autres (« ✕ Retirer le filtre »).
 *   🕰 Années en calendrier républicain (1792-1805), 🔥 bandes des guerres et crises (« Le monde autour », assets/data/monde-autour.json,
 *      CC BY-SA, chaque bande ↗ vers sa source), 📈 repère national (assets/data/moyennes-france.json : INED, INSEE…, ↗ sourcé).
 *   ◆ Forme des points (rond, carré, triangle, étoile, losange) selon le groupe d'un nuage de points (colonne « Groupe »).
 *   ✍ Titre écrit tout seul d'après la source et les années (« Naissances en Corrèze, 1800-1900 »), modifiable.
 *   🖱 Clic droit sur l'aperçu : cette barre (couleur, étiquette, cacher), cette légende (place), ce titre (taille).
 *   🌄 Fond en dégradé ou en image (une photo de l'app ou un fichier, réduite et gardée dans le diagramme ; opacité).
 *   🗺 Frontières lissées sur les cartes (Douglas-Peucker, trois niveaux). 🪙 Livres, sous, deniers ou mesures anciennes sur l'axe
 *      (LCNDA_AUTREFOIS : les convertisseurs « Montants et mesures »). 🔍 Avant / après d'un réglage : « ✓ Garder » / « ↶ Revenir ».
 * Branchement : ext.diagramRender.p3 = {tick, cart, point, shapeKey} (colonnes, barres, courbes, nuage de points),
 * R.prepare (ordre, noms, cachées, couleurs, titre, projection, filtre lié), R.overlay (crises, repère national), R.finish (républicain,
 * frontières, fond, fond perdu) ; ext.diagramPerso.afterDraw (aperçu de l'éditeur) et .mount (diagrammes posés).
 * Sans spec.o.p3, le dessin ne change pas. Textes : assets/i18n/src/diagrammes-perso-plus3.tsv. Test : tests/test-diagram-perso-plus3.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const I = () => root.LCNDA_I18N;
    const i18n = (s, v) => (I() ? I().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = () => ext.diagramRender;
    const A = () => root.LCNDA_APP;
    const UI = () => root.LCNDA_UI;
    const hasDom = typeof document !== 'undefined' && !!document.createElement && typeof document.querySelectorAll === 'function';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : NaN; const t = String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.'); return t === '' ? NaN : Number(t); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round(v * 100) / 100;
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const fmt = (n, d = 2) => Number(n || 0).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
    const kiosk = () => hasDom && !!(document.body?.classList?.contains('is-kiosk') || document.documentElement?.classList?.contains('base-readonly'));
    const calm = () => hasDom && (document.documentElement?.classList?.contains('a11y-calm') || document.documentElement?.classList?.contains('a11y-reduce-motion') || !!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    const p3Of = o => (o?.p3 && typeof o.p3 === 'object' && !Array.isArray(o.p3) ? o.p3 : {});
    const textW = (s, fs) => (R()?.textW ? R().textW(s, fs) : String(s ?? '').length * fs * .55);
    const kindOf = s => String(s?.kind || '');
    const kindDef = s => R()?.KINDS?.[kindOf(s)] || null;
    const rowsOf = s => (Array.isArray(s?.rows) ? s.rows.filter(r => r && typeof r === 'object') : []);
    const ROMAN = n => { let s = '', x = n; [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, r]) => { while (x >= v) { s += r; x -= v; } }); return s; };
    let seq = 0;

    const CART = new Set(['columns', 'bars', 'stacked', 'stacked100', 'line', 'area']);
    const BARK = new Set(['columns', 'bars']);
    const isMap = s => kindDef(s)?.group === 'Cartes';

    /* ═════════ 🔔 ce qui arrive plus tard (portraits, blasons, listes) : on redessine ═════════ */
    const waiters = new Set();
    let pingT = 0;
    const ping = () => { clearTimeout(pingT); pingT = setTimeout(() => { [...waiters].forEach(f => { try { f(); } catch (e) { console.error(e); } }); }, 60); };
    const getJson = url => (typeof fetch === 'function' ? fetch(url, {credentials: 'same-origin'}).then(r => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null));
    const lazy = (url, pick) => { const st = {v: null, p: null}; const f = () => { if (st.v) return st.v; if (!st.p) st.p = getJson(url).then(d => { st.v = pick(d) || null; if (st.v) ping(); return st.v; }); return null; }; f.set = d => { st.v = pick(d) || null; }; return f; };
    /** 🔥 les crises du « Monde autour » (livré avec l'app) : [{from, to, title, cat, scope, src, url}] */
    const crisesData = lazy('assets/data/monde-autour.json', d => (Array.isArray(d?.events) ? d.events.filter(e => e && e.crisis).map(e => ({from: Number(e.from), to: Number(e.to) || Number(e.from), title: String(e.title || ''), cat: String(e.cat || ''), scope: String(e.scope || ''), src: String(e.src || ''), url: /^https:\/\//.test(e.url || '') ? String(e.url) : ''})).filter(e => Number.isFinite(e.from)) : null));
    /** 📈 les moyennes françaises (livrées, sourcées) */
    const refData = lazy('assets/data/moyennes-france.json', d => (Array.isArray(d?.indicators) ? d : null));
    const REF_KEYS = [['age_marriage', 'Âge moyen au premier mariage'], ['children', 'Enfants par couple'], ['infant', 'Mortalité infantile (‰)'], ['life', 'Espérance de vie à la naissance'], ['sign', 'Savoir signer son acte de mariage (%)'], ['farm', 'Part des métiers de la terre (%)']];

    /* ═════════ Nettoyage ═════════ */
    const str = (v, n = 120) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
    const SHAPES = ['circle', 'square', 'triangle', 'star', 'diamond'];
    const SHAPE_L = {circle: 'Rond', square: 'Carré', triangle: 'Triangle', star: 'Étoile', diamond: 'Losange'};
    const DATA_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
    function clean(v) {
        const p = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, out = {};
        ['portrait', 'placeIc', 'trim', 'proj', 'grow', 'link', 'rep', 'shapes', 'autoT'].forEach(k => { if (p[k] === true) out[k] = true; });
        const list = a => (Array.isArray(a) ? [...new Set(a.map(x => str(x)).filter(Boolean))].slice(0, 200) : []);
        const map = (m, f) => { const r = {}; if (m && typeof m === 'object' && !Array.isArray(m)) Object.entries(m).slice(0, 200).forEach(([k, x]) => { const kk = str(k), vv = f(x); if (kk && vv) r[kk] = vv; }); return r; };
        const ord = list(p.order); if (ord.length) out.order = ord;
        const hid = list(p.hide); if (hid.length) out.hide = hid;
        const ren = map(p.ren, x => str(x)); if (Object.keys(ren).length) out.ren = ren;
        const col = map(p.col, x => (hexOk(x) ? String(x).toLowerCase() : '')); if (Object.keys(col).length) out.col = col;
        const sh = map(p.shapeOf, x => (SHAPES.includes(x) ? x : '')); if (Object.keys(sh).length) out.shapeOf = sh;
        if (['france', 'all'].includes(p.crises)) out.crises = p.crises;
        if (p.ref && typeof p.ref === 'object' && REF_KEYS.some(([k]) => k === p.ref.ind)) out.ref = {ind: p.ref.ind, sex: ['h', 'f'].includes(p.ref.sex) ? p.ref.sex : 'all'};
        const sm = Math.round(num(p.smooth)); if (sm >= 1 && sm <= 3) out.smooth = sm;
        const bg = p.bg; if (bg && typeof bg === 'object') {
            if (bg.t === 'grad') { const g = {t: 'grad', dir: ['v', 'h', 'r'].includes(bg.dir) ? bg.dir : 'v'}; if (hexOk(bg.c1)) g.c1 = bg.c1.toLowerCase(); if (hexOk(bg.c2)) g.c2 = bg.c2.toLowerCase(); out.bg = g; }
            else if (bg.t === 'img') { out.bg = {t: 'img', op: Number.isFinite(num(bg.op)) ? clamp(Math.round(num(bg.op)), 5, 100) : 35}; if (typeof bg.data === 'string' && bg.data.length < 600000 && DATA_RE.test(bg.data)) { out.bg.data = bg.data; if (str(bg.name, 80)) out.bg.name = str(bg.name, 80); } }
        }
        const u = p.unit; if (u && typeof u === 'object') {
            if (u.k === 'lsd') out.unit = {k: 'lsd', base: ['l', 's', 'd'].includes(u.base) ? u.base : 'l'};
            else if (u.k === 'meas') out.unit = {k: 'meas', reg: str(u.reg, 40) || 'paris', u: str(u.u, 40), ...(u.metric ? {metric: true} : {})};
        }
        return out;
    }
    /** pour un style enregistré : seulement l'allure (ni l'ordre, ni les noms, ni l'image de fond, propres à ces chiffres-là) */
    const DATA_KEYS = ['order', 'hide', 'ren', 'col', 'shapeOf'];
    /** ce qui reste au diagramme quand on lui applique un style (heritage-diagram-perso.js, applyStyle) */
    function dataPart(v) { const c = clean(v), out = {}; [...DATA_KEYS, 'autoT'].forEach(k => { if (c[k] !== undefined) out[k] = c[k]; }); if (c.bg?.t === 'img') out.bg = c.bg; return out; }
    function cleanStyle(v) { const c = clean(v); DATA_KEYS.forEach(k => { delete c[k]; }); if (c.bg?.t === 'img') delete c.bg; delete c.autoT; return c; }

    /* ═════════ ↕ Catégories : cachées, rangées, colorées, renommées ; titre ; projection ; filtre lié (R.prepare) ═════════ */
    const labelOf = r => String(r?.label ?? '');
    /** les noms qu'on peut ranger, renommer, cacher : les lignes (et les séries quand il y en a plusieurs) */
    function names(spec) {
        const rows = rowsOf(spec).map(labelOf).filter(Boolean), ser = Array.isArray(spec?.series) && spec.series.length > 1 ? spec.series.map((s, j) => String(s?.name || `Série ${j + 1}`)) : [];
        return {rows: [...new Set(rows)], series: ser};
    }
    function apply(spec) {
        const p = p3Of(spec?.o), f = spec?.o?.__p3f;
        if ((!Object.keys(p).length && !f) || spec?.o?.__p3done) return spec; // __p3done : déjà fait (un petit multiple redessiné à part)
        const s = {...spec, o: {...(spec.o || {}), __p3done: true}};
        let rows = rowsOf(s).map(r => ({...r}));
        // 🔗 un filtre posé par un diagramme lié (passager, jamais enregistré)
        if (f) { const k = rows.filter(r => labelOf(r) === f); if (k.length) rows = k; delete s.o.__p3f; }
        const hide = new Set(p.hide || []);
        if (hide.size) {
            const ser = Array.isArray(s.series) ? s.series : [];
            const keepJ = ser.map((x, j) => j).filter(j => !hide.has(String(ser[j]?.name || `Série ${j + 1}`)));
            if (ser.length > 1 && keepJ.length && keepJ.length < ser.length) { // une série cachée : les colonnes s0, s1… renumérotées
                s.series = keepJ.map(j => ser[j]);
                rows = rows.map(r => { const n = {...r}; Object.keys(n).forEach(k => { if (/^(s|ids)\d+$/.test(k)) delete n[k]; }); keepJ.forEach((j, jj) => { if (('s' + j) in r) n['s' + jj] = r['s' + j]; if (('ids' + j) in r) n['ids' + jj] = r['ids' + j]; }); return n; });
            }
            const left = rows.filter(r => !hide.has(labelOf(r))); if (left.length) rows = left;
        }
        if (p.order?.length) { const at = new Map(p.order.map((l, i) => [l, i])); rows = rows.map((r, i) => [r, i]).sort((a, b) => (at.get(labelOf(a[0])) ?? 1e6 + a[1]) - (at.get(labelOf(b[0])) ?? 1e6 + b[1])).map(x => x[0]); }
        if (p.col) { rows.forEach(r => { const c = p.col[labelOf(r)]; if (c) r.color = c; }); if (Array.isArray(s.series)) s.series = s.series.map(x => (p.col[x?.name] ? {...x, color: p.col[x.name]} : x)); }
        if (p.ren) { rows.forEach(r => { const n = p.ren[labelOf(r)]; if (n) r.label = n; }); if (Array.isArray(s.series)) s.series = s.series.map(x => (p.ren[x?.name] ? {...x, name: p.ren[x.name]} : x)); }
        if (Array.isArray(spec.rows)) s.rows = rows;
        if (p.autoT) { const t = autoTitle(spec); if (t) s.o.title = t; }
        if (p.proj) { // 📽 pour projeter : gros textes, noir sur blanc, traits épais, quadrillage marqué
            s.o.fontScale = Math.max(1.5, (num(s.o.fontScale) || num(s.o.scale) || 1) * 1.5);
            s.o.fg = '#000000'; if (s.o.bg !== 'transparent' && !p.bg) { s.o.bg = ''; delete s.o.bgColor; }
            s.o.lineW = Math.max(num(s.o.lineW) || 2.5, 4.5); s.o.grid = 'strong';
        }
        return s;
    }

    /* ═════════ ✍ Le titre écrit tout seul ═════════ */
    const cap = t => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
    function autoTitle(spec) {
        const s = spec || {}; let S = {};
        try { S = ext.diagramSource?.summary?.(s) || {}; } catch (_) { S = {}; }
        const ser = Array.isArray(s.series) ? s.series : [];
        let what = String(S.what || s.live?.label || (ser.length === 1 ? ser[0]?.name || '' : '') || '').trim();
        if (!what || /^(valeur|nombre|série 1)$/i.test(what)) what = String(s.o?.yLabel || '').trim() || what;
        if (!what) what = i18n(kindDef(s)?.label || 'Diagramme');
        const who = String(S.who || '').trim(), useWho = who && !/^tout|^toute|^ma base/i.test(fold(who));
        let years = String(S.years || '').replace('–', '-');
        if (!years) { const ys = rowsOf(s).map(r => (String(r.label ?? '').match(/^\s*(\d{3,4})\b/) || [])[1]).filter(Boolean).map(Number); if (ys.length >= 2 && ys.length === rowsOf(s).length) years = `${Math.min(...ys)}-${Math.max(...ys)}`; }
        let t = cap(what.replace(/^(le |la |les )?nombre (de |d’|d')/i, ''));
        if (useWho) t += /^(en|à|au|aux|dans|de|du|des|sur|chez)\s/i.test(who) ? ' ' + who : ' — ' + who;
        if (years) t += ', ' + years;
        return t.slice(0, 140);
    }

    /* ═════════ 🪙 L'axe en livres, sous, deniers ou en mesures anciennes ═════════ */
    const AF = () => root.LCNDA_AUTREFOIS;
    /** 12,525 livres → « 12 l 10 s 6 d » (1 livre = 20 sous = 240 deniers) */
    function lsdShort(den) {
        den = Math.round(Number(den) || 0); const neg = den < 0; den = Math.abs(den);
        const l = Math.floor(den / 240), so = Math.floor((den % 240) / 12), d = den % 12;
        const t = [l ? `${fmt(l, 0)} l` : '', so ? `${so} s` : '', d ? `${d} d` : ''].filter(Boolean).join(' ') || '0';
        return (neg ? '− ' : '') + t;
    }
    const unitsOf = reg => { try { const r = (AF()?.regions?.() || []).find(x => x.id === reg) || (AF()?.regions?.() || [])[0]; return r ? r.units : []; } catch (_) { return []; } };
    function tick(spec, v, pct) {
        const u = p3Of(spec?.o).unit; if (!u || pct || !Number.isFinite(v)) return null;
        if (u.k === 'lsd') return lsdShort(v * (u.base === 'd' ? 1 : u.base === 's' ? 12 : 240));
        if (u.k === 'meas') { const un = unitsOf(u.reg).find(x => x.id === u.u); if (!un) return null;
            const short = String(un.label).replace(/\s*\(.*$/, '').split(' ')[0];
            let t = `${fmt(v)} ${short}`; if (u.metric && v && AF()?.metricText) t += ` ≈ ${String(AF().metricText(v * un.value, un.kind)).replace(/\s*\(.*$/, '')}`; return t; }
        return null;
    }

    /* ═════════ 🧑 Portraits (board_people, puis la photo réduite ici) ═════════ */
    const PEOPLE = new Map(); // pid → {name, living, private, portrait, data?} | 'wait'
    let peopleQ = new Set(), peopleT = 0;
    const pidOf = r => { const n = Math.floor(Number(r?.pid)); if (n > 0) return n; const ids = String(r?.ids0 ?? r?.ids ?? '').split(',').map(x => Math.floor(Number(x))).filter(x => x > 0); return ids.length === 1 ? ids[0] : 0; };
    const mediaUrl = f => 'media/' + String(f).split('/').map(encodeURIComponent).join('/');
    function shrink(src, max, mime = 'image/jpeg', q = .82, square = false) {
        return new Promise((ok, ko) => { const img = new Image(); img.onload = () => { try {
            const w = img.naturalWidth || 1, h = img.naturalHeight || 1, c = document.createElement('canvas');
            if (square) { const s = Math.min(w, h); c.width = c.height = max; c.getContext('2d').drawImage(img, (w - s) / 2, (h - s) / 3, s, s, 0, 0, max, max); }
            else { const k = Math.min(1, max / Math.max(w, h)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); }
            ok(c.toDataURL(mime, q)); } catch (e) { ko(e); } }; img.onerror = () => ko(new Error(i18n('Image illisible.'))); img.src = src; });
    }
    const exportable = P => P && P.living === 'deceased' && !P.private; // jamais un vivant (ni « peut-être vivant »), jamais une fiche confidentielle
    function askPeople(ids) {
        ids.forEach(id => { if (!PEOPLE.has(id)) { PEOPLE.set(id, 'wait'); peopleQ.add(id); } });
        if (!peopleQ.size || !hasDom || !A()?.api) return;
        clearTimeout(peopleT); peopleT = setTimeout(async () => {
            const list = [...peopleQ].slice(0, 400); peopleQ = new Set();
            let d = null; try { d = await A().api('board_people', {ids: list.join(',')}); } catch (_) { d = null; }
            const ppl = d?.people || {};
            await Promise.all(list.map(async id => { const P = ppl[id] || ppl[String(id)]; if (!P) { PEOPLE.set(id, {name: '', none: true}); return; }
                const e = {name: String(P.name || ''), living: String(P.living || ''), private: !!P.private, portrait: String(P.portrait || '')};
                if (e.portrait && exportable(e)) { try { e.data = await shrink(mediaUrl(e.portrait), 96, 'image/jpeg', .82, true); } catch (_) {} }
                PEOPLE.set(id, e); }));
            ping();
        }, 30);
    }
    const initials = n => String(n || '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';

    /* ═════════ 🚩 Drapeaux (bandes, dessinés ici) et 🛡 armoiries (couleur du champ, d'après le blasonnement livré) ═════════ */
    const FLAGS = {france: ['v', '#002395', '#ffffff', '#ed2939'], belgique: ['v', '#000000', '#fdda24', '#ef3340'], italie: ['v', '#009246', '#ffffff', '#ce2b37'], irlande: ['v', '#169b62', '#ffffff', '#ff883e'],
        allemagne: ['h', '#000000', '#dd0000', '#ffce00'], 'pays-bas': ['h', '#ae1c28', '#ffffff', '#21468b'], luxembourg: ['h', '#ed2939', '#ffffff', '#00a1de'], autriche: ['h', '#ed2939', '#ffffff', '#ed2939'],
        pologne: ['h', '#ffffff', '#dc143c'], russie: ['h', '#ffffff', '#0039a6', '#d52b1e'], hongrie: ['h', '#ce2939', '#ffffff', '#477050'], roumanie: ['v', '#002b7f', '#fcd116', '#ce1126'],
        espagne: ['h', '#aa151b', '#f1bf00', '#f1bf00', '#aa151b'], bulgarie: ['h', '#ffffff', '#00966e', '#d62612'], lituanie: ['h', '#fdb913', '#006a44', '#c1272d'], estonie: ['h', '#0072ce', '#000000', '#ffffff'],
        ukraine: ['h', '#0057b7', '#ffd700'], monaco: ['h', '#ce1126', '#ffffff'], 'cote d\'ivoire': ['v', '#f77f00', '#ffffff', '#009e60'], mali: ['v', '#14b53a', '#fcd116', '#ce1126'],
        guinee: ['v', '#ce1126', '#fcd116', '#009460'], nigeria: ['v', '#008751', '#ffffff', '#008751'], tchad: ['v', '#002664', '#fecb00', '#c60c30'], armenie: ['h', '#d90012', '#0033a0', '#f2a800'], gabon: ['h', '#009e60', '#fcd116', '#3a75c4']};
    const ARMS = new Map(); // nom → {tint, blazon, url} | 'wait' | null
    const TINCT = {azur: '#2a5caa', gueules: '#c8102e', sinople: '#2e8b3e', sable: '#1d1d1f', pourpre: '#7a3b8f', hermine: '#f4f4f4', vair: '#9fb4d8', argent: '#eeeeee', or: '#e3b505'};
    const tintOf = blazon => { const m = fold(blazon).match(/\b(azur|gueules|sinople|sable|pourpre|hermine|vair|argent|or)\b/); return m ? TINCT[m[1]] : ''; };
    function askArms(labels) {
        if (!hasDom || !A()?.api) return;
        labels.slice(0, 40).forEach(l => { const k = fold(l); if (!k || ARMS.has(k) || FLAGS[k] || /^\d/.test(k)) return; ARMS.set(k, 'wait');
            A().api('cc_place', {name: l}).then(d => { const a = d?.arms; ARMS.set(k, a && a.blazon ? {tint: tintOf(a.blazon) || '#9aa3ad', blazon: String(a.blazon).slice(0, 300), commune: String(a.commune || l), url: /^https:\/\//.test(a.blazon_url || '') ? a.blazon_url : ''} : null); if (a) ping(); })
                .catch(() => ARMS.set(k, null)); });
    }
    function flagSvg(k, x, y, s) {
        const f = FLAGS[k]; if (!f) return '';
        const w = s * 1.5, h = s, cols = f.slice(1), n = cols.length; let out = '';
        cols.forEach((c, i) => { out += f[0] === 'v' ? `<rect x="${r2(x + w * i / n)}" y="${r2(y)}" width="${r2(w / n + .2)}" height="${r2(h)}" fill="${c}"/>` : `<rect x="${r2(x)}" y="${r2(y + h * i / n)}" width="${r2(w)}" height="${r2(h / n + .2)}" fill="${c}"/>`; });
        return `<g class="dgp3-flag">${out}<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="none" stroke="#1d1d1f" stroke-opacity=".45" stroke-width=".6"/></g>`;
    }
    const shieldD = (x, y, s) => `M${r2(x)} ${r2(y)}h${r2(s)}v${r2(s * .55)}q0 ${r2(s * .45)} ${r2(-s / 2)} ${r2(s * .6)}q${r2(-s / 2)} ${r2(-s * .15)} ${r2(-s / 2)} ${r2(-s * .6)}z`;
    /** l'icône d'un lieu (drapeau ou blason) posée à (x, y), de hauteur s ; largeur rendue */
    function placeIcon(label, x, y, s) {
        const k = fold(label);
        if (FLAGS[k]) return {svg: flagSvg(k, x, y, s * .8), w: s * 1.2};
        const a = ARMS.get(k); if (!a || a === 'wait') return null;
        const tip = `<title>${esc(i18n('Armoiries de {c}', {c: a.commune}))} : ${esc(a.blazon)} — ${esc(i18n('blasonnement : Wikipédia, CC BY-SA 4.0'))}</title>`;
        return {svg: `<path class="dgp3-arms" d="${shieldD(x, y, s * .8)}" fill="${a.tint}" stroke="#1d1d1f" stroke-width=".8">${tip}</path>`, w: s * .8};
    }

    /** 🧑 + 🚩 : ce qui se pose sur les colonnes et barres (heritage-diagrams-render.js, cartesian) */
    function cart(spec, c) {
        const p = p3Of(spec?.o); let out = '';
        if (p.portrait && BARK.has(c.mode) && c.bars?.length) {
            const want = [...new Set(c.bars.map(b => pidOf(c.rows[b.i])).filter(Boolean))]; askPeople(want);
            c.bars.forEach(b => {
                const pid = pidOf(c.rows[b.i]), P = PEOPLE.get(pid); if (!pid || !P || P === 'wait' || P.none) return;
                const thick = c.horiz ? b.h : b.w, len = c.horiz ? b.w : b.h, s = Math.min(thick * .92, c.fs * 2.6); if (s < 8) return;
                // au bout de la barre : dedans si elle est assez longue, sinon juste après
                const inside = len > s * 1.3, cx = c.horiz ? (inside ? b.end[0] - s / 2 - 2 : b.end[0] + s / 2 + 2) : b.end[0], cy = c.horiz ? b.end[1] : (inside ? b.end[1] + s / 2 + 2 : b.end[1] - s / 2 - c.fs * 1.3);
                const id = 'dgp3p' + (++seq), tip = `<title>${esc(P.name)}</title>`;
                if (P.data && exportable(P)) out += `<g class="dgp3-por">${tip}<clipPath id="${id}"><circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(s / 2)}"/></clipPath><image href="${P.data}" x="${r2(cx - s / 2)}" y="${r2(cy - s / 2)}" width="${r2(s)}" height="${r2(s)}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/><circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(s / 2)}" fill="none" stroke="#ffffff" stroke-width="1.5"/></g>`;
                else out += `<g class="dgp3-ini" data-dgp3-pid="${pid}">${tip}<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(s / 2)}" fill="#e8eaed" stroke="#ffffff" stroke-width="1.5"/><text x="${r2(cx)}" y="${r2(cy)}" font-size="${r2(s * .38)}" text-anchor="middle" dominant-baseline="central" font-weight="700" fill="#000000">${esc(initials(P.name))}</text></g>`;
            });
        }
        if (p.placeIc && c.cats?.length) {
            askArms(c.cats.map(x => x.label));
            const s = c.fs * .95;
            c.cats.forEach((cat, i) => { if (cat.off) return;
                let x, y; const tw = textW(cat.label, c.fs * (c.horiz ? 1 : .9));
                if (c.horiz) { x = c.x0 - 6 - Math.min(tw, c.catLab - 8) - s * 1.4; y = c.y0 + c.band * (i + .5) - s * .45; }
                else if (c.rot) { x = c.x0 + c.band * (i + .5) - s * .6; y = c.y0 + c.h - s - 3; }
                else { x = c.x0 + c.band * (i + .5) - Math.min(tw, c.band) / 2 - s * 1.35; y = c.y0 + c.h + c.fs - s * .45; }
                const ic = placeIcon(cat.label, x, y, s); if (ic) out += ic.svg; });
        }
        return out;
    }

    /* ═════════ ◆ La forme des points d'un nuage, selon le groupe ═════════ */
    const groupsOf = pts => { const g = [...new Set((pts || []).map(q => q.g).filter(Boolean))]; return g.length ? {by: 'g', list: g} : {by: 'color', list: [...new Set((pts || []).map(q => q.color))]}; };
    const shapeFor = (spec, key, list) => { const m = p3Of(spec?.o).shapeOf || {}; return SHAPES.includes(m[key]) ? m[key] : SHAPES[Math.max(0, list.indexOf(key)) % SHAPES.length]; };
    function shapeEl(sh, cx, cy, r, attrs) {
        const P = pts => `<polygon points="${pts.map(([a, b]) => `${r2(cx + a)},${r2(cy + b)}`).join(' ')}"${attrs}`;
        if (sh === 'square') return `<rect x="${r2(cx - r * .88)}" y="${r2(cy - r * .88)}" width="${r2(r * 1.76)}" height="${r2(r * 1.76)}"${attrs}`;
        if (sh === 'triangle') return P([[0, -r * 1.15], [r * 1.05, r * .8], [-r * 1.05, r * .8]]);
        if (sh === 'diamond') return P([[0, -r * 1.25], [r * 1.05, 0], [0, r * 1.25], [-r * 1.05, 0]]);
        if (sh === 'star') { const q = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .55 : r * 1.3; q.push([rr * Math.cos(a), rr * Math.sin(a)]); } return P(q); }
        return `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"${attrs}`;
    }
    function point(spec, q, cx, cy, r, tip, pts) {
        if (!p3Of(spec?.o).shapes) return null;
        const G = groupsOf(pts), key = G.by === 'g' ? q.g : q.color, sh = shapeFor(spec, key, G.list);
        return shapeEl(sh, cx, cy, Math.max(4, r), ` class="dgp3-pt" fill="${q.color}" fill-opacity=".75" stroke="${q.color}" stroke-width="1.2">${tip}</${sh === 'square' ? 'rect' : sh === 'circle' ? 'circle' : 'polygon'}>`);
    }
    function shapeKey(spec, pts, box) {
        if (!p3Of(spec?.o).shapes) return '';
        const G = groupsOf(pts); if (G.by !== 'g' || !G.list.length) return '';
        const fs = box.fs * .8, rr = fs * .4; let x = box.x + 6, y = fs * .9, out = '';
        G.list.slice(0, 10).forEach(g => { const w = rr * 2 + 6 + textW(g, fs) + fs; if (x + w > box.x + box.w && x > box.x + 6) { x = box.x + 6; y += fs * 1.5; }
            out += shapeEl(shapeFor(spec, g, G.list), x + rr, y, rr, ` fill="#ffffff" stroke="currentColor" stroke-width="1.3"/>`) + `<text x="${r2(x + rr * 2 + 5)}" y="${r2(y)}" font-size="${r2(fs)}" dominant-baseline="middle" fill="currentColor">${esc(g)}</text>`; x += w; });
        return `<g class="dgp3-shapekey">${out}</g>`;
    }

    /* ═════════ 🔥 Crises et 📈 repère national, sur un axe de temps (R.overlay) ═════════ */
    /** l'abscisse d'une année : points [[année, x]…] (colonnes datées) ou {from, to} linéaire */
    function xOf(time, y) {
        if (!time) return null;
        if (Array.isArray(time.points) && time.points.length >= 2) { const P = time.points, n = P.length;
            if (y <= P[0][0]) { const d = (P[1][1] - P[0][1]) / ((P[1][0] - P[0][0]) || 1); return Math.max(time.x0, P[0][1] + (y - P[0][0]) * d); }
            if (y >= P[n - 1][0]) { const d = (P[n - 1][1] - P[n - 2][1]) / ((P[n - 1][0] - P[n - 2][0]) || 1); return Math.min(time.x0 + time.w, P[n - 1][1] + (y - P[n - 1][0]) * d); }
            for (let i = 1; i < n; i++) if (y <= P[i][0]) { const k = (y - P[i - 1][0]) / ((P[i][0] - P[i - 1][0]) || 1); return P[i - 1][1] + k * (P[i][1] - P[i - 1][1]); } }
        if (Number.isFinite(time.from) && Number.isFinite(time.to) && time.to > time.from) return time.x0 + (clamp(y, time.from, time.to) - time.from) / (time.to - time.from) * time.w;
        return null;
    }
    const spanOf = t => (Array.isArray(t?.points) && t.points.length ? [t.points[0][0], t.points[t.points.length - 1][0]] : [t?.from, t?.to]);
    const CRISIS_C = {guerre: '#8c2d19', 'épidémie': '#6a3d9a', famine: '#b15928', hiver: '#1f78b4', crise: '#555555'};
    function crisesSvg(spec, ctx) {
        const how = p3Of(spec?.o).crises, t = ctx?.time; if (!how || !t) return '';
        const list = crisesData(); if (!list) return '';
        const [a, b] = spanOf(t); if (!Number.isFinite(a) || !Number.isFinite(b)) return '';
        const fs = ctx.fs || 12; let out = '', lane = 0; const ends = [];
        list.filter(c => c.to >= a && c.from <= b && (how === 'all' || c.scope === 'France')).slice(0, 30).forEach(c => {
            const x1 = xOf(t, Math.max(a, c.from)), x2 = xOf(t, Math.min(b, c.to + 1)); if (x1 === null || x2 === null) return;
            const w = Math.max(3, x2 - x1), col = CRISIS_C[c.cat] || CRISIS_C.crise;
            lane = ends.findIndex(e => e < x1); if (lane < 0) { lane = ends.length; } ends[lane] = x1 + textW(c.title + ' ↗', fs * .7) + 6;
            const ly = t.y0 + fs * .8 + (lane % 3) * fs * .95, lab = `${c.title} ↗`;
            out += `<rect class="dgp3-crisis" x="${r2(x1)}" y="${r2(t.y0)}" width="${r2(w)}" height="${r2(t.h)}" fill="${col}" fill-opacity=".13" style="mix-blend-mode:multiply"><title>${esc(c.title)} (${c.from}${c.to !== c.from ? '–' + c.to : ''}) — ${esc(c.src)}</title></rect>`;
            const txt = `<text x="${r2(x1 + 2)}" y="${r2(ly)}" font-size="${r2(fs * .7)}" fill="${col}" font-weight="600">${esc(lab)}</text>`;
            out += c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer"><title>↗ ${esc(c.url)}</title>${txt}</a>` : txt;
        });
        return out ? `<g class="dgp3-crises">${out}<text x="${r2(t.x0 + t.w)}" y="${r2(t.y0 + t.h - 3)}" font-size="${r2(fs * .62)}" text-anchor="end" fill="#666">${esc(i18n('Crises : « Le monde autour » (Wikipédia et autres, CC BY-SA 4.0)'))}</text></g>` : '';
    }
    function refSvg(spec, ctx) {
        const rf = p3Of(spec?.o).ref, t = ctx?.time, ax = ctx?.axis; if (!rf || !t || !ax || ax.dir !== 'y') return '';
        const D = refData(); if (!D) return '';
        const ind = D.indicators.find(x => x.key === rf.ind); if (!ind) return '';
        const [a, b] = spanOf(t), Y = v => (ax.log ? null : ax.y0 + ax.h - (v - ax.lo) / ((ax.hi - ax.lo) || 1) * ax.h); if (ax.log) return '';
        const fs = ctx.fs || 12; let out = ''; const used = new Set();
        ind.rows.forEach(r => { const v = r[rf.sex] || r.all || (rf.sex === 'all' && r.h && r.f ? [Math.min(r.h[0], r.f[0]), Math.max(r.h[1], r.f[1])] : null); if (!Array.isArray(v) || r.to < a || r.from > b) return;
            const x1 = xOf(t, Math.max(a, r.from)), x2 = xOf(t, Math.min(b, r.to)); if (x1 === null || x2 === null) return;
            const lo = Math.min(v[0], v[1]), hi = Math.max(v[0], v[1]), y1 = Y(hi), y2 = Y(lo); if (y1 === null || y2 > ax.y0 + ax.h + 1 || y1 < ax.y0 - 1) return;
            const mid = Y((lo + hi) / 2), w = Math.max(6, x2 - x1), xs = x2 - x1 < 6 ? x1 - 3 : x1; used.add(r.source);
            out += `<rect x="${r2(xs)}" y="${r2(Math.min(y1, y2))}" width="${r2(w)}" height="${r2(Math.max(1.5, Math.abs(y2 - y1)))}" fill="#333" fill-opacity=".12"/><line x1="${r2(xs)}" y1="${r2(mid)}" x2="${r2(xs + w)}" y2="${r2(mid)}" stroke="#333" stroke-width="2" stroke-dasharray="6 3"><title>${esc(i18n('France ({l}) : {v} — {src}', {l: r.label, v: lo === hi ? fmt(lo) : `${fmt(lo)}–${fmt(hi)}`, src: D.sources?.[r.source]?.label || ''}))}</title></line>`; });
        if (!out) return '';
        const srcs = [...used].map(k => D.sources?.[k]).filter(Boolean), s0 = srcs[0];
        const cap0 = `${i18n('Repère France')} : ${i18n(ind.label)}${rf.sex === 'h' ? ' (' + i18n('hommes') + ')' : rf.sex === 'f' ? ' (' + i18n('femmes') + ')' : ''} — ${String(s0?.label || '').split(/[,«(]/)[0].trim()}${srcs.length > 1 ? ' …' : ''} ↗`;
        const txt = `<text x="${r2(t.x0 + 4)}" y="${r2(ax.y0 + fs * .7)}" font-size="${r2(fs * .7)}" fill="#333" font-weight="600">${esc(cap0)}</text>`;
        return `<g class="dgp3-ref">${out}${s0?.url && /^https:\/\//.test(s0.url) ? `<a href="${esc(s0.url)}" target="_blank" rel="noopener noreferrer"><title>↗ ${esc(s0.url)}</title>${txt}</a>` : txt}</g>`;
    }
    function overlay(spec, ctx) { const p = p3Of(spec?.o); if (!p.crises && !p.ref) return ''; return crisesSvg(spec, ctx) + refSvg(spec, ctx); }

    /* ═════════ R.finish : républicain, frontières, fond, puis fond perdu ═════════ */
    /** 1794 → « 1794 · an II » (l'an qui couvre la plus grande partie de l'année ; le calendrier va du 22 septembre 1792 au 31 décembre 1805) */
    const repLabel = y => (y >= 1792 && y <= 1805 ? `${y} · an ${ROMAN(Math.max(1, y - 1792))}` : null);
    function republican(svg) {
        if (!/>\s*(179[2-9]|180[0-5])\s*</.test(svg)) return svg; // la période ne s'y prête pas : rien ne change
        return svg.replace(/(<text\b([^>]*)>)\s*(1[78]\d\d)\s*(<\/text>)/g, (all, open, attrs, yy, close) => {
            if (/class="[^"]*dg-val|font-weight="[6-9]00"/.test(attrs)) return all;
            const t = repLabel(Number(yy)); return t ? open + esc(t) + close : all; });
    }
    /** Douglas-Peucker sur un tracé « Mx yLx y…Z » (les fonds de carte) ; tol en unités du dessin */
    function dp(pts, tol) {
        if (pts.length < 4) return pts;
        const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
        while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
            for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
            if (mi > 0 && md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
        return pts.filter((_, i) => keep[i]);
    }
    function smoothPath(d, tol) {
        if (!/^[ML\d\s.,Z-]+$/.test(d)) return d;
        return d.split(/(?=M)/).map(sub => { const closed = /Z\s*$/.test(sub), pts = [...sub.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map(m => [Number(m[1]), Number(m[2])]);
            if (pts.length < 6) return sub; const k = dp(pts, tol); if (k.length < (closed ? 3 : 2)) return sub;
            return 'M' + k.map(q => `${r2(q[0])} ${r2(q[1])}`).join('L') + (closed ? 'Z' : ''); }).join('');
    }
    const TOL = [0, .7, 1.6, 3.2];
    function smoothMap(svg, level) {
        const tol = TOL[level] || 0; if (!tol) return svg;
        return svg.replace(/<path\b([^>]*?)\sd="([^"]{40,})"/g, (all, attrs, d) => { const nd = smoothPath(d, tol); return nd === d ? all : `<path${attrs}${/stroke-linejoin=/.test(attrs) ? '' : ' stroke-linejoin="round"'} d="${nd}"`; });
    }
    const HEAD_RE = /^<svg\b[^>]*>/;
    function background(svg, bg) {
        if (!bg) return svg;
        let defs = '', fill = '';
        if (bg.t === 'grad') { const id = 'dgp3bg' + (++seq), c1 = hexOk(bg.c1) ? bg.c1 : '#fdf8ee', c2 = hexOk(bg.c2) ? bg.c2 : '#dbe8ff';
            defs = bg.dir === 'r' ? `<radialGradient id="${id}" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>` : `<linearGradient id="${id}" x1="0" y1="0" x2="${bg.dir === 'h' ? 1 : 0}" y2="${bg.dir === 'h' ? 0 : 1}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
            fill = `url(#${id})`; }
        const img = bg.t === 'img' && DATA_RE.test(bg.data || '') ? `<image class="dgp3-bgimg" href="${bg.data}" x="0" y="0" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" opacity="${r2(clamp(num(bg.op), 5, 100) / 100)}"/>` : '';
        const rect = fill ? `<rect class="dg-bg" width="100%" height="100%" fill="${fill}"/>` : '';
        let out = svg;
        if (/<rect class="dg-bg"[^>]*\/>/.test(out)) out = out.replace(/<rect class="dg-bg"[^>]*\/>/, m => (rect || m) + img);
        else out = out.replace(HEAD_RE, m => m + (rect || `<rect class="dg-bg" width="100%" height="100%" fill="#ffffff"/>`) + img);
        return defs ? out.replace(HEAD_RE, m => `${m}<defs>${defs}</defs>`) : out;
    }
    /** 🖨 fond perdu (3 mm) et traits de coupe (5 mm, hors du fond perdu) : à 96 points par pouce, 1 mm = 3,78 unités */
    const MM = 96 / 25.4, BLEED = 3 * MM, MARK = 5 * MM, GAP = 1 * MM;
    function trim(svg, full = false) {
        const m = svg.match(/^<svg\b[^>]*\sviewBox="0 0 ([\d.]+) ([\d.]+)"[^>]*>/); if (!m) return svg;
        const W = Number(m[1]), H = Number(m[2]), o = BLEED + GAP + MARK, b = BLEED;
        let head = m[0].replace(/viewBox="[^"]*"/, `viewBox="${r2(-o)} ${r2(-o)} ${r2(W + 2 * o)} ${r2(H + 2 * o)}"`).replace(/\swidth="[\d.]+"/, ` width="${r2(W + 2 * o)}"`).replace(/\sheight="[\d.]+"/, ` height="${r2(H + 2 * o)}"`);
        head = head.replace(/\sclass="/, ' class="dgp3-trim ') ; if (!/class="/.test(head)) head = head.replace(/^<svg\b/, '<svg class="dgp3-trim"');
        let body = svg.slice(m[0].length);
        const box = `x="${r2(-b)}" y="${r2(-b)}" width="${r2(W + 2 * b)}" height="${r2(H + 2 * b)}"`;
        body = body.replace(/<(rect|image)\b([^>]*?)\swidth="100%" height="100%"/g, (all, tag, attrs) => `<${tag}${attrs.replace(/\s[xy]="0"/g, '')} ${box}`);
        // 🛰 un paysage jusqu'au bord : il est agrandi de 3 mm de chaque côté, pour que l'image continue sous la coupe
        if (full) { const k = Math.max((W + 2 * b) / W, (H + 2 * b) / H), id = `dgp3cut${Math.round(W)}x${Math.round(H)}`; body = `<defs><clipPath id="${id}"><rect ${box}/></clipPath></defs><g clip-path="url(#${id})"><g transform="translate(${r2(W / 2 * (1 - k))} ${r2(H / 2 * (1 - k))}) scale(${Math.round(k * 1e5) / 1e5})">${body.replace(/<\/svg>\s*$/, '')}</g></g></svg>`; }
        const L = (x1, y1, x2, y2) => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="#000000" stroke-width=".5"/>`;
        const s = b + GAP, e = b + GAP + MARK;
        const marks = [[0, 0, -1, -1], [W, 0, 1, -1], [0, H, -1, 1], [W, H, 1, 1]].map(([x, y, dx, dy]) => L(x + dx * s, y, x + dx * e, y) + L(x, y + dy * s, x, y + dy * e)).join('');
        return `${head}<rect class="dgp3-paper" x="${r2(-o)}" y="${r2(-o)}" width="${r2(W + 2 * o)}" height="${r2(H + 2 * o)}" fill="#ffffff"/>${body.replace(/<\/svg>\s*$/, '')}<g class="dgp3-marks">${marks}</g></svg>`;
    }
    function finishEarly(svg, spec) {
        const p = p3Of(spec?.o); if (typeof svg !== 'string' || !Object.keys(p).length) return svg;
        let out = svg;
        if (p.rep) out = republican(out);
        if (p.smooth && isMap(spec)) out = smoothMap(out, p.smooth);
        if (p.bg) out = background(out, p.bg);
        return out;
    }
    const finishLate = (svg, spec) => (typeof svg === 'string' && p3Of(spec?.o).trim ? trim(svg, !!R()?.isBleed?.(spec)) : svg);

    /* ═════════ 👁 Daltonisme (aperçu seulement) ═════════ */
    // matrices de Machado, Oliveira et Fernandes (2009), sévérité 1
    const CVD = {protan: '0.152 1.053 -0.205 0 0 0.115 0.786 0.099 0 0 -0.004 -0.048 1.052 0 0 0 0 0 1 0', deutan: '0.367 0.861 -0.228 0 0 0.280 0.673 0.047 0 0 -0.012 0.043 0.969 0 0 0 0 0 1 0', tritan: '1.256 -0.077 -0.179 0 0 -0.078 0.931 0.148 0 0 0.005 0.691 0.304 0 0 0 0 0 1 0'};
    const CVD_L = [['', 'Vue normale'], ['protan', 'Protanopie (rouge mal vu)'], ['deutan', 'Deutéranopie (vert mal vu)'], ['tritan', 'Tritanopie (bleu mal vu)']];
    function cvdDefs() {
        if (!hasDom || document.getElementById('dgp3-cvd-defs')) return;
        const d = document.createElement('div'); d.id = 'dgp3-cvd-defs'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        d.innerHTML = `<svg width="0" height="0" focusable="false">${Object.entries(CVD).map(([k, m]) => `<filter id="dgp3-cvd-${k}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${m}"/></filter>`).join('')}</svg>`;
        document.body.appendChild(d);
    }
    const cvdState = new WeakMap(); // éditeur → filtre choisi (pas enregistré : un aperçu)

    /* ═════════ 🌱 Barres qui poussent (sur la page seulement, jamais dans un fichier) ═════════ */
    function grow(box, spec) {
        if (!hasDom || !box || !p3Of(spec?.o).grow || calm()) return;
        const svg = box.querySelector?.('svg'); if (!svg || svg.classList.contains('dgp3-grown')) return;
        svg.classList.add('dgp3-grown', 'dgp3-grow', kindOf(spec) === 'bars' ? 'dgp3-grow-h' : 'dgp3-grow-v');
        setTimeout(() => svg.classList.remove('dgp3-grow'), 1600);
    }

    /* ═════════ 🖱 L'aperçu de l'éditeur : renommer, cacher, clic droit, portraits des vivants, avant / après ═════════ */
    /** un élément du dessin → le nom d'origine de sa catégorie (son <title> : « nom — série : valeur ») */
    function catOfEl(el, shown) {
        const t = el?.querySelector?.(':scope > title')?.textContent || ''; if (!t) return null;
        const p = p3Of(shown?.o), N = names(shown), disp = l => p.ren?.[l] || l;
        let best = null; [...N.rows.map(l => ['row', l]), ...N.series.map(l => ['ser', l])].forEach(([k, l]) => { const d = disp(l); if ((t === d || t.startsWith(d + ' ') || t.startsWith(d + ' :') || t.startsWith(d + ' —')) && (!best || d.length > disp(best.l).length)) best = {k, l}; });
        if (best?.k === 'row' && N.series.length) { const m = t.match(/ — (.+?) :/); const s = m && N.series.find(l => disp(l) === m[1]); if (s) return {k: 'row', l: best.l, ser: s}; }
        return best;
    }
    const isLegendText = el => { const prev = el.previousElementSibling; return !!prev && ((prev.tagName === 'rect' && prev.getAttribute('rx') === '2') || prev.tagName === 'line') && !el.classList.contains('dg-ft'); };
    function setP3(api, fn, msg) {
        if (kiosk()) return; const s = api.spec(); s.o = s.o || {}; const before = clone(s.o.p3 ?? null);
        const p = clone(p3Of(s.o)); fn(p); const c = clean(p); if (Object.keys(c).length) s.o.p3 = c; else delete s.o.p3; const after = clone(s.o.p3 ?? null);
        api.changed(); api.repaintPerso?.();
        const put = v => { const sp = api.spec(); sp.o = sp.o || {}; if (v) sp.o.p3 = clone(v); else delete sp.o.p3; api.changed(); api.repaintPerso?.(); };
        if (msg) { if (A()?.undoToast) A().undoToast(msg, {undo: () => put(before), redo: () => put(after)}); else A()?.toast?.(msg); }
    }
    async function rename(api, orig) {
        const p = p3Of(api.spec().o), cur = p.ren?.[orig] || orig;
        let t = null; try { t = await A()?.askText?.({title: i18n('Renommer « {n} »', {n: cur}), message: i18n('Le nom écrit sur le diagramme (vide : le nom d’origine)'), value: cur, okLabel: i18n('Renommer')}); } catch (_) { t = null; }
        if (t === null || t === undefined || t === false) return;
        const v = String(t).trim().slice(0, 120);
        setP3(api, q => { q.ren = q.ren || {}; if (!v || v === orig) delete q.ren[orig]; else q.ren[orig] = v; }, i18n('« {a} » s’appelle maintenant « {b} »', {a: orig, b: v || orig}));
    }
    const toggleHide = (api, orig) => { const on = (p3Of(api.spec().o).hide || []).includes(orig);
        setP3(api, q => { const h = new Set(q.hide || []); if (on) h.delete(orig); else h.add(orig); q.hide = [...h]; }, i18n(on ? '« {n} » se voit de nouveau' : '« {n} » est caché', {n: orig})); };
    function quickMenu(ev, api, shown, svg) {
        const U = UI(); if (!U?.contextMenu || kiosk()) return false;
        const el = ev.target, o = api.spec().o || {};
        const mark = el.closest?.('rect, path, circle, polygon, g.dgp2-picto');
        const cat = mark && !mark.closest('.dg-note, .dg-legend') ? catOfEl(mark, shown) : null;
        if (cat) { const key = cat.ser || cat.l;
            U.contextMenu(ev, [
                {icon: '🎨', label: i18n('Couleur…'), help: i18n('de « {n} »', {n: key}), run: () => { const cur = p3Of(api.spec().o).col?.[key] || mark.getAttribute('fill') || '#4e79a7';
                    if (U.openColorBox) U.openColorBox(mark, {get: () => (hexOk(cur) ? cur : '#4e79a7'), set: (v, final) => { if (!final || !hexOk(v)) return; setP3(api, q => { q.col = q.col || {}; q.col[key] = v.toLowerCase(); }, i18n('Couleur de « {n} » changée', {n: key})); }}); }},
                {icon: '🏷', label: i18n('Étiquette…'), help: i18n('renommer « {n} »', {n: cat.l}), run: () => rename(api, cat.l)},
                {icon: '🙈', label: i18n('Cacher'), help: i18n('« {n} » ; ↶ pour revenir', {n: cat.l}), run: () => toggleHide(api, cat.l)}], {title: p3Of(o).ren?.[cat.l] || cat.l});
            return true; }
        const lt = el.closest?.('text') || (el.tagName === 'rect' && el.getAttribute('rx') === '2' ? el.nextElementSibling : null);
        const leg = lt && lt.tagName === 'text' && isLegendText(lt) ? lt : el.closest?.('.dg-legend');
        if (leg) { const set = v => { const s = api.spec(), before = s.o?.legend; s.o = s.o || {}; if (v) s.o.legend = v; else delete s.o.legend; api.changed(); api.repaintPerso?.();
                A()?.undoToast?.(i18n('Légende déplacée'), {undo: () => { const s2 = api.spec(); if (before === undefined) delete s2.o.legend; else s2.o.legend = before; api.changed(); }, redo: () => set(v)}); };
            U.contextMenu(ev, [['bottom', '⬇', 'En bas'], ['top', '⬆', 'En haut'], ['right', '➡', 'À droite'], ['none', '🚫', 'Aucune']].map(([v, ic, l]) => ({icon: ic, label: i18n(l), help: o.legend === v ? i18n('maintenant') : '', run: () => set(v)})), {title: i18n('Place de la légende')});
            return true; }
        const tt = el.closest?.('text'), title = String(o.title || '').trim() || (p3Of(o).autoT ? autoTitle(shown) : '');
        if (tt && title && tt.textContent.trim() === title) {
            const size = k => { const s = api.spec(); s.o = s.o || {}; const tx = s.o.tx = {...(s.o.tx || {})}, t0 = {...(tx.title || {})}, before = clone(s.o.tx);
                if (k) t0.size = r2(clamp((num(t0.size) || 1) * k, .4, 4)); else delete t0.size; tx.title = t0; api.changed(); api.repaintPerso?.();
                A()?.undoToast?.(i18n('Taille du titre changée'), {undo: () => { const s2 = api.spec(); s2.o.tx = before; if (!before) delete s2.o.tx; api.changed(); }, redo: () => size(k)}); };
            U.contextMenu(ev, [{icon: '＋', label: i18n('Plus grand'), run: () => size(1.2)}, {icon: '－', label: i18n('Plus petit'), run: () => size(1 / 1.2)}, {icon: '↺', label: i18n('Taille normale'), run: () => size(0)}], {title: i18n('Taille du titre')});
            return true; }
        return false;
    }
    /** les photos des vivants, sur l'aperçu seulement (jamais dans le fichier exporté, jamais en mode consultation) */
    function livingPhotos(svg) {
        if (kiosk()) return;
        svg.querySelectorAll('.dgp3-ini[data-dgp3-pid]').forEach(g => { const P = PEOPLE.get(Number(g.dataset.dgp3Pid)); if (!P || P === 'wait' || !P.portrait || P.private) return;
            const c = g.querySelector('circle'); if (!c) return; const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'), r = +c.getAttribute('r'), NS = 'http://www.w3.org/2000/svg', id = 'dgp3lv' + (++seq);
            const cp = document.createElementNS(NS, 'clipPath'); cp.id = id; const cc = document.createElementNS(NS, 'circle'); ['cx', 'cy', 'r'].forEach(k => cc.setAttribute(k, c.getAttribute(k))); cp.appendChild(cc);
            const im = document.createElementNS(NS, 'image'); im.setAttribute('href', mediaUrl(P.portrait)); im.setAttribute('x', cx - r); im.setAttribute('y', cy - r); im.setAttribute('width', 2 * r); im.setAttribute('height', 2 * r); im.setAttribute('clip-path', `url(#${id})`); im.setAttribute('preserveAspectRatio', 'xMidYMid slice');
            g.appendChild(cp); g.appendChild(im); g.classList.add('dgp3-live'); });
    }
    const cmpState = new WeakMap(); // éditeur → {on, before}
    const dlgOf = el => el?.closest?.('.h-dg-dlg') || el?.closest?.('dialog') || null;
    function toolbar(prev, api, shown) {
        const host = prev.parentElement; if (!host) return; host.querySelector(':scope > [data-dgp3-bar]')?.remove(); host.querySelector(':scope > [data-dgp3-cmp]')?.remove();
        const dlg = dlgOf(prev), cv = (dlg && cvdState.get(dlg)) || '', p = p3Of(api.spec().o), hid = p.hide || [], cmp = dlg ? cmpState.get(dlg) : null;
        const b = document.createElement('div'); b.className = 'dgp3-bar'; b.dataset.dgp3Bar = '1';
        b.innerHTML = `<label class="dgp3-cvd"><span>${esc(i18n('👁 Aperçu'))}</span><select data-dgp3-cvd aria-label="${esc(i18n('Comme le voit un daltonien'))}">${CVD_L.map(([k, l]) => `<option value="${k}"${k === cv ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            ${hid.length ? `<span class="dgp3-hid"><span>${esc(i18n('🙈 Cachées :'))}</span>${hid.map(h => `<button type="button" class="link-button" data-dgp3-unhide="${esc(h)}" title="${esc(i18n('La montrer de nouveau'))}"${kiosk() ? ' disabled' : ''}>${esc(p.ren?.[h] || h)} ✕</button>`).join('')}</span>` : ''}`;
        prev.after(b);
        b.addEventListener('change', e => { const t = e.target; if (!t.matches('[data-dgp3-cvd]')) return; if (dlg) cvdState.set(dlg, t.value); applyCvd(prev, t.value); });
        b.addEventListener('click', e => { const u = e.target.closest('[data-dgp3-unhide]'); if (u) toggleHide(api, u.dataset.dgp3Unhide); });
        applyCvd(prev, cv);
        // 🔍 avant / après : le dessin d'avant le réglage, à côté ; « ✓ Garder » ou « ↶ Revenir »
        if (cmp?.on && cmp.before && JSON.stringify(cmp.before) !== JSON.stringify(api.spec().o || {})) {
            const c = document.createElement('div'); c.className = 'dgp3-cmp'; c.dataset.dgp3Cmp = '1';
            let before = ''; try { before = R().svg({...shown, o: clone(cmp.before)}); } catch (_) { before = ''; }
            c.innerHTML = `<p class="dgp3-cmp-h"><b>${esc(i18n('Avant'))}</b> · ${esc(i18n('le dessin au-dessus montre l’après'))}</p><div class="dgp3-cmp-svg">${before}</div>
                <p class="dgp3-cmp-acts"><button type="button" class="button small" data-dgp3-keep>${esc(i18n('✓ Garder'))}</button><button type="button" class="button small secondary" data-dgp3-back>${esc(i18n('↶ Revenir'))}</button></p>`;
            b.after(c);
            c.addEventListener('click', e => { if (e.target.closest('[data-dgp3-keep]')) { cmp.before = null; c.remove(); }
                else if (e.target.closest('[data-dgp3-back]')) { const s = api.spec(); s.o = clone(cmp.before); cmp.before = null; c.remove(); api.changed(); api.repaintPerso?.(); A()?.toast?.(i18n('Réglage d’avant remis.')); } });
        }
    }
    function applyCvd(prev, k) { cvdDefs(); const svg = prev.querySelector('svg'); if (svg) svg.style.filter = CVD[k] ? `url(#dgp3-cvd-${k})` : ''; }
    function afterDraw(prev, shown, api) {
        if (!hasDom || !prev || !api) return;
        const svg = prev.querySelector('svg'); if (!svg) return;
        const sp = shown || api.spec(), p = p3Of(api.spec().o);
        // un portrait, un blason, une liste arrivés : l'aperçu est redessiné
        if (!api.__p3w) { api.__p3w = true; const f = () => { if (prev.isConnected) api.redraw?.(); else waiters.delete(f); }; waiters.forEach(w => { if (w.el && !w.el.isConnected) waiters.delete(w); }); f.el = prev; waiters.add(f); } // (un éditeur fermé ne reste pas en mémoire)
        livingPhotos(svg);
        grow(prev, api.spec());
        toolbar(prev, api, sp);
        if (kiosk()) return;
        // ✎ un nom de catégorie : clic pour le renommer ; 🙈 la légende : clic pour cacher (la liste « Cachées » sous l'aperçu les remet)
        const N = names(sp), disp = l => p.ren?.[l] || l, byDisp = new Map([...N.rows, ...N.series].map(l => [disp(l), l]));
        svg.querySelectorAll('text').forEach(t => { if (t.closest('.dg-note, a')) return; const orig = byDisp.get(t.textContent.trim()); if (!orig) return;
            const leg = isLegendText(t); t.classList.add(leg ? 'dgp3-hidable' : 'dgp3-renamable'); t.setAttribute('tabindex', '0'); t.setAttribute('role', 'button');
            t.dataset.dgp3Name = orig; const tip = document.createElementNS('http://www.w3.org/2000/svg', 'title'); tip.textContent = i18n(leg ? 'Clic : cacher « {n} » (↶ pour revenir)' : 'Clic : renommer « {n} »', {n: disp(orig)}); t.appendChild(tip);
            const sw = leg ? t.previousElementSibling : null; if (sw) { sw.classList.add('dgp3-hidable'); sw.dataset.dgp3Name = orig; } });
        if (svg.__p3) return; svg.__p3 = true;
        const act = el => { const t = el.closest?.('[data-dgp3-name]'); if (!t) return false; if (t.classList.contains('dgp3-hidable')) toggleHide(api, t.dataset.dgp3Name); else rename(api, t.dataset.dgp3Name); return true; };
        svg.addEventListener('click', e => { if (e.target.closest?.('.dg-note')) return; if (act(e.target)) { e.preventDefault(); e.stopPropagation(); } });
        svg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && act(e.target)) e.preventDefault(); });
        svg.addEventListener('contextmenu', e => { if (e.shiftKey || e.target.closest?.('.dg-note')) return; if (quickMenu(e, api, sp, svg)) { e.preventDefault(); e.stopPropagation(); } });
    }

    /* ═════════ 🔗 Diagrammes liés (posés : tableau de bord, page, fiche) ═════════ */
    const linked = new Set();
    const scopeOf = box => box.closest?.('[data-dash], .dash, .dashboard, .page, main, #workspace') || document.body;
    function draw(box, spec) { try { box.innerHTML = R().svg(spec); } catch (e) { console.error(e); } }
    function filterOthers(src, label) {
        const sc = scopeOf(src);
        [...linked].forEach(L => { if (!L.box.isConnected) { linked.delete(L); return; } if (scopeOf(L.box) !== sc) return;
            L.host?.querySelector(':scope > [data-dgp3-filt]')?.remove();
            if (!label) { L.box.__p3cur = ''; if (L.cur) { L.cur = ''; draw(L.box, L.spec); } return; } // ✕ : tous ceux de la page reviennent
            if (L.box === src) { note(L, i18n('Filtre « {v} » posé sur les autres diagrammes', {v: label})); return; }
            const has = rowsOf(L.spec).some(r => labelOf(r) === label);
            L.cur = has ? label : ''; draw(L.box, has ? {...L.spec, o: {...(L.spec.o || {}), __p3f: label}} : L.spec);
            note(L, has ? i18n('Filtré sur « {v} »', {v: label}) : i18n('Pas de « {v} » ici', {v: label})); });
    }
    function note(L, msg) {
        const n = document.createElement('p'); n.className = 'dgp3-filt'; n.dataset.dgp3Filt = '1';
        n.innerHTML = `<span>🔗 ${esc(msg)}</span><button type="button" class="link-button" data-dgp3-unfilt>${esc(i18n('✕ Retirer le filtre'))}</button>`;
        n.querySelector('button').addEventListener('click', () => filterOthers(L.box, ''));
        L.box.after(n);
    }
    function mountLink(box, spec) {
        if (!hasDom || !box || !p3Of(spec?.o).link) return;
        const L = {box, spec, host: box.parentElement, cur: ''}; [...linked].forEach(x => { if (x.box === box) linked.delete(x); }); linked.add(L);
        box.classList.add('dgp3-linked'); if (box.__p3l) return; box.__p3l = true;
        box.addEventListener('click', e => { const m = e.target.closest?.('rect, path, circle, polygon'); if (!m) return; const c = catOfEl(m, spec); if (!c || c.k !== 'row') return;
            e.preventDefault(); e.stopPropagation(); const cur = box.__p3cur === c.l ? '' : c.l; filterOthers(box, cur); box.__p3cur = cur; }, true);
    }

    /** un diagramme posé (page, tableau de bord, fiche) : photos des vivants à l'écran, barres qui poussent, liens ; redessiné quand un portrait arrive */
    function posed(box, spec) {
        const sv = box.querySelector?.('svg'); if (sv && !kiosk()) livingPhotos(sv);
        grow(box, spec); mountLink(box, spec);
        const p = p3Of(spec.o); box.__p3spec = spec;
        if ((p.portrait || p.placeIc || p.crises || p.ref) && !box.__p3w) { box.__p3w = true;
            const f = () => { if (!box.isConnected) { waiters.delete(f); return; } const L = [...linked].find(x => x.box === box); draw(box, L?.cur ? {...box.__p3spec, o: {...box.__p3spec.o, __p3f: L.cur}} : box.__p3spec); const s2 = box.querySelector('svg'); if (s2 && !kiosk()) livingPhotos(s2); };
            waiters.forEach(w => { if (w.el && !w.el.isConnected) waiters.delete(w); }); f.el = box; waiters.add(f); }
    }

    /* ═════════ ⚙️ Les sections ═════════ */
    const ro = () => (kiosk() ? ' disabled' : '');
    const sel = (attr, list, v) => `<select ${attr}${ro()}>${list.map(([k, l, ctx]) => `<option value="${esc(k)}"${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(i18n(l, ctx ? {ctx} : undefined))}</option>`).join('')}</select>`;
    const row = (label, ctl) => `<label class="h-dgp-row"><span>${esc(i18n(label))}</span>${ctl}</label>`;
    const rowDiv = (label, ctl) => `<div class="h-dgp-row"><span>${esc(i18n(label))}</span>${ctl}</div>`;
    const tog = (path, on, label) => `<label class="ui-toggle"><input type="checkbox" data-dgp3="${path}"${on ? ' checked' : ''}${ro()}><i></i>${esc(i18n(label))}</label>`;
    const hint = t => `<p class="ui-hint">${esc(i18n(t))}</p>`;
    const cf = (path, v, label) => `<span class="dgp3-cf" data-dgp3-cf="${path}" data-v="${esc(hexOk(v) ? v : '')}" aria-label="${esc(i18n(label))}"></span>`;
    const pane = body => `<div class="dgpp dgp3" data-dgp3-pane>${body}</div>`;

    function peopleHtml(s) { const p = p3Of(s.o);
        return pane(`${BARK.has(kindOf(s)) ? tog('portrait', !!p.portrait, 'Portrait de l’ancêtre au bout de sa barre') + hint('Quand une barre est une personne. Dans les fichiers exportés : seulement les personnes décédées (un vivant garde ses initiales).') : ''}
            ${tog('placeIc', !!p.placeIc, 'Petit drapeau ou blason à côté des noms de lieux')}${hint('Drapeaux des pays ; pour une commune, la couleur du champ de ses armoiries (armorial livré avec l’app).')}`); }
    function catsHtml(s) {
        const p = p3Of(s.o), N = names(s), all = [...N.rows, ...N.series.map(x => x)], at = new Map((p.order || []).map((l, i) => [l, i]));
        const list = N.rows.map((l, i) => [l, i]).sort((a, b) => (at.get(a[0]) ?? 1e6 + a[1]) - (at.get(b[0]) ?? 1e6 + b[1])).map(x => x[0]);
        if (!all.length) return pane(`${window.LCNDA_APP.empty(i18n('Pas encore de catégories : ajoute des lignes dans l’onglet Données.'))}`);
        const li = (l, kind) => { const h = (p.hide || []).includes(l), shown = p.ren?.[l] || l;
            return `<li class="dgp3-cat${h ? ' is-hidden' : ''}" data-dgp3-cat="${esc(l)}" data-k="${kind}"${kind === 'row' && !kiosk() ? ' draggable="true"' : ''}>${kind === 'row' ? `<span class="dgp3-grip" aria-hidden="true">⠿</span>` : '<span class="dgp3-grip" aria-hidden="true">▪</span>'}<span class="dgp3-cname" title="${esc(l)}">${esc(shown)}${shown !== l ? ` <small>(${esc(l)})</small>` : ''}</span>
                <span class="dgp3-cacts">${kind === 'row' ? `<button type="button" class="icon-button small" data-dgp3-up title="${esc(i18n('Monter'))}" aria-label="${esc(i18n('Monter'))}"${ro()}>↑</button><button type="button" class="icon-button small" data-dgp3-down title="${esc(i18n('Descendre'))}" aria-label="${esc(i18n('Descendre'))}"${ro()}>↓</button>` : ''}<button type="button" class="icon-button small" data-dgp3-ren title="${esc(i18n('Renommer'))}" aria-label="${esc(i18n('Renommer'))}"${ro()}>✎</button><button type="button" class="icon-button small" data-dgp3-hide aria-pressed="${h}" title="${esc(i18n(h ? 'Montrer' : 'Cacher'))}" aria-label="${esc(i18n(h ? 'Montrer' : 'Cacher'))}"${ro()}>${h ? '🙈' : '👁'}</button></span></li>`; };
        return pane(`<ol class="dgp3-cats" data-dgp3-cats>${list.map(l => li(l, 'row')).join('')}</ol>${N.series.length ? `<p class="dgp3-sub">${esc(i18n('Séries'))}</p><ol class="dgp3-cats">${N.series.map(l => li(l, 'ser')).join('')}</ol>` : ''}
            <p class="dgp3-acts">${p.order?.length ? `<button type="button" class="button small secondary" data-dgp3-reorder${ro()}>${esc(i18n('↺ Ordre d’origine'))}</button>` : ''}${Object.keys(p.ren || {}).length ? `<button type="button" class="button small secondary" data-dgp3-noren${ro()}>${esc(i18n('↺ Noms d’origine'))}</button>` : ''}</p>
            ${hint('Glisse une ligne pour la ranger (ou ↑ ↓). Sur l’aperçu : clic sur un nom pour le renommer, clic dans la légende pour cacher, clic droit sur une barre, la légende ou le titre pour les réglages rapides.')}`); }
    function printHtml(s) { const p = p3Of(s.o);
        return pane(`${tog('trim', !!p.trim, 'Prêt pour l’imprimeur : fond perdu de 3 mm et traits de coupe')}${hint('Pour un imprimeur : l’image (PNG, PDF, impression) a 3 mm de fond en plus tout autour et les traits où couper.')}
            ${tog('proj', !!p.proj, 'Pour projeter : gros textes et fort contraste')}${tog('grow', !!p.grow, 'Barres qui poussent à l’ouverture')}${hint('Sur l’écran seulement (jamais dans un fichier) ; rien ne bouge si « Réduire les animations » est demandé.')}`); }
    function linkHtml(s) { const p = p3Of(s.o);
        return pane(`${tog('link', !!p.link, 'Lier ce diagramme aux autres de la même page')}${hint('Dans un tableau de bord ou une page où plusieurs diagrammes liés sont posés : un clic sur une valeur filtre les autres ; « ✕ Retirer le filtre » les remet.')}`); }
    function timeHtml(s) { const p = p3Of(s.o), rf = p.ref || {};
        return pane(`${tog('rep', !!p.rep, 'Années aussi en calendrier républicain (an I…)')}${hint('Seulement pour les années 1792 à 1805 : l’an qui couvre la plus grande partie de l’année.')}
            ${row('Guerres et crises derrière l’axe', sel('data-dgp3="crises"', [['', 'Aucune'], ['france', 'Celles de toute la France'], ['all', 'Toutes (aussi les crises locales)']], p.crises))}
            ${row('Repère national', sel('data-dgp3="ref.ind"', [['', 'Aucun'], ...REF_KEYS], rf.ind))}
            ${rf.ind ? row('Pour', sel('data-dgp3="ref.sex"', [['all', 'Tout le monde'], ['h', 'Les hommes'], ['f', 'Les femmes']], rf.sex || 'all')) : ''}
            ${hint('Sur un axe d’années. Les crises viennent du « Monde autour », le repère des moyennes françaises livrées avec l’app (INED, INSEE) : chacun ↗ vers sa source.')}`); }
    function shapesHtml(s) { const p = p3Of(s.o), pts = rowsOf(s).map((r, i) => ({g: String(r.group ?? '').trim(), color: r.color || String(i)})), G = groupsOf(pts);
        return pane(`${tog('shapes', !!p.shapes, 'Une forme de point par groupe')}
            ${p.shapes && G.by === 'g' ? G.list.slice(0, 12).map(g => row(g, sel(`data-dgp3="shapeOf.${encodeURIComponent(g).replace(/\./g, '%2E')}"`, SHAPES.map(k => [k, SHAPE_L[k]]), shapeFor(s, g, G.list)))).join('') : ''}
            ${hint('Le groupe : la colonne « Groupe (forme des points) » de l’onglet Données ; sans groupe, la couleur de chaque point.')}`); }
    function titleHtml(s) { const p = p3Of(s.o), t = autoTitle(s);
        return pane(`<p class="dgp3-sug">« ${esc(t)} »</p><p class="dgp3-acts"><button type="button" class="button small secondary" data-dgp3-title${ro()}>${esc(i18n('✍ Mettre ce titre'))}</button></p>
            ${tog('autoT', !!p.autoT, 'Le tenir à jour tout seul (quand la source ou les années changent)')}${hint('Écrit d’après la source et les années choisies ; « Mettre ce titre » le pose dans le Titre, où tu peux le retoucher.')}`); }
    function bgHtml(s) { const bg = p3Of(s.o).bg || {};
        return pane(`${row('Fond', sel('data-dgp3="bg.t"', [['', 'Comme le style'], ['grad', 'Dégradé'], ['img', 'Image']], bg.t))}
            ${bg.t === 'grad' ? `${row('Sens', sel('data-dgp3="bg.dir"', [['v', 'Vertical'], ['h', 'Horizontal'], ['r', 'Rond (du centre vers les bords)']], bg.dir || 'v'))}${rowDiv('Première couleur', cf('bg.c1', bg.c1 || '#fdf8ee', 'Première couleur'))}${rowDiv('Deuxième couleur', cf('bg.c2', bg.c2 || '#dbe8ff', 'Deuxième couleur'))}` : ''}
            ${bg.t === 'img' ? `<p class="dgp3-acts"><button type="button" class="button small secondary" data-dgp3-bgapp${ro()}>${esc(i18n('🖼 Une photo de l’app'))}</button><label class="button small secondary dgpp-file">${esc(i18n('📁 Un fichier'))}<input type="file" accept="image/png,image/jpeg,image/webp" data-dgp3-bgfile hidden${ro()}></label></p>
                ${bg.data ? `<p class="muted">${esc(bg.name || i18n('Image choisie'))}</p>${row('Opacité', `<input type="range" min="5" max="100" step="5" value="${esc(bg.op ?? 35)}" data-dgp3="bg.op" data-unit="%"${ro()}>`)}` : ''}
                ${hint('L’image est réduite et gardée dans le diagramme (elle part avec l’export).')}` : ''}`); }
    function smoothHtml(s) { const v = p3Of(s.o).smooth || 0;
        return pane(`${row('Lisser les frontières', `<input type="range" min="0" max="3" step="1" value="${esc(v)}" data-dgp3="smooth" data-unit=""${ro()}>`)}<p class="muted" data-dgp3-smoothl>${esc(i18n(['Comme le fond de carte', 'Un peu lissées', 'Lissées', 'Très lissées (plus léger à exporter)'][v]))}</p>`); }
    function unitHtml(s) { const u = p3Of(s.o).unit || {}, regs = (() => { try { return AF()?.regions?.() || []; } catch (_) { return []; } })();
        return pane(`${row('Valeurs de l’axe', sel('data-dgp3="unit.k"', [['', 'Nombres (comme avant)'], ['lsd', 'Livres, sous, deniers'], ...(regs.length ? [['meas', 'Mesures anciennes']] : [])], u.k))}
            ${u.k === 'lsd' ? row('Mes chiffres sont en', sel('data-dgp3="unit.base"', [['l', 'Livres', 'monnaie'], ['s', 'Sous'], ['d', 'Deniers']], u.base || 'l')) + hint('1 livre = 20 sous = 240 deniers.') : ''}
            ${u.k === 'meas' ? `${row('Région', sel('data-dgp3="unit.reg"', regs.map(r => [r.id, r.label]), u.reg || 'paris'))}${row('Mes chiffres sont en', sel('data-dgp3="unit.u"', [['', '—'], ...unitsOf(u.reg || 'paris').map(x => [x.id, x.label])], u.u))}${tog('unit.metric', !!u.metric, 'Avec l’équivalent en mètres, ares ou litres')}` : ''}
            ${hint('Les mêmes calculs que « Montants et mesures » (le convertisseur d’autrefois).')}`); }
    function cmpHtml(s, el) { const on = !!(el && cmpState.get(dlgOf(el))?.on);
        return pane(`<label class="ui-toggle"><input type="checkbox" data-dgp3-cmpon${on ? ' checked' : ''}${ro()}><i></i>${esc(i18n('Montrer avant / après chaque réglage'))}</label>${hint('Le dessin d’avant s’affiche sous l’aperçu : « ✓ Garder » ou « ↶ Revenir ».')}`); }

    /* ─── écrire un réglage : o.p3.a.b = v ─── */
    function setPath(s, path, v) {
        s.o = s.o || {}; const p = clone(p3Of(s.o)), keys = path.split('.').map(k => { try { return decodeURIComponent(k); } catch (_) { return k; } });
        let cur = p; for (let i = 0; i < keys.length - 1; i++) { if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {}; cur = cur[keys[i]]; }
        const last = keys[keys.length - 1];
        if (v === '' || v === null || v === undefined || v === false) delete cur[last]; else cur[last] = v;
        if (keys[0] === 'unit' && last === 'k') { const k = cur.k; Object.keys(cur).forEach(x => { if (x !== 'k') delete cur[x]; }); if (!k) delete p.unit; }
        if (keys[0] === 'ref' && last === 'ind' && !v) delete p.ref;
        if (keys[0] === 'bg' && last === 't' && !v) delete p.bg;
        const c = clean(p);
        if (Object.keys(c).length) s.o.p3 = c; else delete s.o.p3;
    }
    const NUMERIC = new Set(['smooth', 'bg.op']);

    function bind(el, api, sig) {
        if (el._dgp3Bound) return; el._dgp3Bound = true; sig?.signal?.addEventListener?.('abort', () => { el._dgp3Bound = false; mo?.disconnect?.(); });
        const mount = () => { el.querySelectorAll?.('[data-dgp3-cf]').forEach(ph => { const path = ph.dataset.dgp3Cf, v = ph.dataset.v || '', U = UI();
            let f; if (U?.colorField) { f = U.colorField({value: v || '#ffffff', compact: true}); f.input.dataset.dgp3 = path; f.input.dataset.dgp3Color = '1'; if (kiosk()) f.querySelectorAll?.('button').forEach(b => { b.disabled = true; }); }
            else { f = document.createElement('input'); f.type = 'color'; f.value = v || '#ffffff'; f.dataset.dgp3 = path; f.dataset.dgp3Color = '1'; }
            f.setAttribute?.('aria-label', ph.getAttribute('aria-label') || ''); ph.replaceWith(f); }); };
        let mo = null; try { mo = new MutationObserver(() => mount()); mo.observe(el, {childList: true, subtree: true}); } catch (_) {}
        mount();
        // 🔍 avant / après : l'état d'avant le premier changement fait dans ⚙️ Personnaliser
        const st = () => { const d = dlgOf(el); if (!d) return null; let c = cmpState.get(d); if (!c) { c = {on: false, before: null}; cmpState.set(d, c); } return c; };
        const remember = e => { const c = st(); if (!c?.on || c.before || kiosk()) return; if (e.target?.closest?.('[data-dgp3-cmpon], [data-dgp2-versions], [data-dgp2-snap], summary')) return; if (e.type === 'click' && !e.target?.closest?.('button')) return; try { c.before = clone(api.spec().o || {}); } catch (_) {} };
        ['input', 'change', 'click'].forEach(t => el.addEventListener(t, remember, {...(sig || {}), capture: true}));
        const val = t => { if (t.type === 'checkbox') return t.checked || ''; const p = t.dataset.dgp3; if (NUMERIC.has(p)) return t.value === '' ? '' : Number(t.value); return t.value; };
        el.addEventListener('input', e => { const t = e.target; if (!t?.dataset?.dgp3 || kiosk()) return; if (t.type === 'range' || t.dataset.dgp3Color) { setPath(api.spec(), t.dataset.dgp3, val(t)); api.changed(false);
            if (t.dataset.dgp3 === 'smooth') { const m = el.querySelector('[data-dgp3-smoothl]'); if (m) m.textContent = i18n(['Comme le fond de carte', 'Un peu lissées', 'Lissées', 'Très lissées (plus léger à exporter)'][Number(t.value)] || ''); } } }, sig);
        el.addEventListener('change', e => {
            const t = e.target; if (kiosk()) return;
            if (t?.hasAttribute?.('data-dgp3-cmpon')) { const c = st(); if (c) { c.on = t.checked; c.before = null; } return; }
            if (t?.dataset?.dgp3) { setPath(api.spec(), t.dataset.dgp3, val(t)); return api.changed(t.tagName === 'SELECT' || t.type === 'checkbox'); }
            if (t?.hasAttribute?.('data-dgp3-bgfile') && t.files?.[0]) { const f = t.files[0]; t.value = ''; if (!/^image\//.test(f.type)) return A()?.toast?.(i18n('Choisis une image PNG, JPEG ou WebP.'), 'error');
                const url = URL.createObjectURL(f); bgFrom(url, f.name).finally(() => URL.revokeObjectURL(url)); }
        }, sig);
        const bgFrom = async (src, name) => { try { const data = await shrink(src, 1200, 'image/jpeg', .72);
            const s = api.spec(), before = clone(s.o?.p3 ?? null); setPath(s, 'bg', {t: 'img', data, op: p3Of(s.o).bg?.op ?? 35, name: String(name || '').slice(0, 80)}); api.changed();
            const after = clone(api.spec().o?.p3 ?? null), put = v => { const sp = api.spec(); if (v) sp.o.p3 = clone(v); else delete sp.o.p3; api.changed(); };
            A()?.undoToast ? A().undoToast(i18n('Image de fond posée'), {undo: () => put(before), redo: () => put(after)}) : A()?.toast?.(i18n('Image de fond posée')); }
            catch (err) { A()?.toast?.(err?.message || i18n('Image illisible.'), 'error'); } };
        // ↕ glisser une catégorie
        let dragL = null;
        el.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-dgp3-cat][draggable]'); if (!li || kiosk()) return; dragL = li.dataset.dgp3Cat; li.classList.add('is-drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragL); } catch (_) {} }, sig);
        el.addEventListener('dragover', e => { if (dragL === null) return; const li = e.target.closest?.('[data-dgp3-cat][draggable]'); if (!li) return; e.preventDefault(); el.querySelectorAll('.dgp3-cat.is-over').forEach(x => x.classList.remove('is-over')); li.classList.add('is-over'); }, sig);
        el.addEventListener('dragend', () => { dragL = null; el.querySelectorAll('.dgp3-cat.is-drag, .dgp3-cat.is-over').forEach(x => x.classList.remove('is-drag', 'is-over')); }, sig);
        el.addEventListener('drop', e => { const li = e.target.closest?.('[data-dgp3-cat][draggable]'); if (dragL === null || !li) return; e.preventDefault(); const from = dragL; dragL = null; moveTo(from, li.dataset.dgp3Cat); }, sig);
        const curOrder = () => [...el.querySelectorAll('[data-dgp3-cats] [data-dgp3-cat]')].map(x => x.dataset.dgp3Cat);
        const moveTo = (from, to) => { const l = curOrder(), i = l.indexOf(from), j = l.indexOf(to); if (i < 0 || j < 0 || i === j) return; l.splice(i, 1); l.splice(j, 0, from); reorder(l); };
        const reorder = l => { const k = api.spec(); const before = clone(k.o?.p3 ?? null); setPath(k, 'order', l); api.changed();
            const after = clone(api.spec().o?.p3 ?? null), put = v => { const sp = api.spec(); if (v) sp.o.p3 = clone(v); else delete sp.o.p3; api.changed(); };
            A()?.undoToast?.(i18n('Catégories rangées'), {undo: () => put(before), redo: () => put(after)}); };
        el.addEventListener('click', async e => {
            const b = e.target.closest?.('button'); if (!b || !el.contains(b) || !b.closest('[data-dgp3-pane]') || kiosk()) return;
            const s = api.spec(); s.o = s.o || {}; const li = b.closest('[data-dgp3-cat]'), name = li?.dataset.dgp3Cat;
            const full = {...api, changed: () => api.changed(), repaintPerso: () => api.changed()};
            if (b.hasAttribute('data-dgp3-up') || b.hasAttribute('data-dgp3-down')) { const l = curOrder(), i = l.indexOf(name), j = i + (b.hasAttribute('data-dgp3-up') ? -1 : 1); if (i < 0 || j < 0 || j >= l.length) return; l.splice(i, 1); l.splice(j, 0, name); return reorder(l); }
            if (b.hasAttribute('data-dgp3-ren')) return rename(full, name);
            if (b.hasAttribute('data-dgp3-hide')) return toggleHide(full, name);
            if (b.hasAttribute('data-dgp3-reorder')) return setP3(full, q => { delete q.order; }, i18n('Ordre d’origine remis'));
            if (b.hasAttribute('data-dgp3-noren')) return setP3(full, q => { delete q.ren; }, i18n('Noms d’origine remis'));
            if (b.hasAttribute('data-dgp3-title')) { const t = autoTitle(s), before = s.o.title; s.o.title = t; api.changed();
                const put = v => { const sp = api.spec(); if (v === undefined) delete sp.o.title; else sp.o.title = v; api.changed(); };
                return A()?.undoToast ? A().undoToast(i18n('Titre « {t} » posé', {t}), {undo: () => put(before), redo: () => put(t)}) : A()?.toast?.(i18n('Titre « {t} » posé', {t})); }
            if (b.hasAttribute('data-dgp3-bgapp')) { const P = root.LCNDA_PICKER;
                const m0 = P?.openMediaPicker ? await P.openMediaPicker({types: ['image'], title: i18n('Une image pour le fond')}) : null, m = Array.isArray(m0) ? m0[0] : m0; if (!m) return;
                const src = m.filename ? mediaUrl(m.filename) : m.thumb || ''; if (!src) return A()?.toast?.(i18n('Image illisible.'), 'error');
                return bgFrom(src, m.title || m.filename || ''); }
        }, sig);
    }

    const SECTIONS = [
        {id: 'p3-people', title: '🧑 ' + i18n('Portraits, drapeaux et blasons'), when: s => CART.has(kindOf(s)), html: peopleHtml},
        {id: 'p3-cats', title: '↕ ' + i18n('Catégories : ordre, noms, cachées'), when: s => names(s).rows.length > 0, html: catsHtml},
        {id: 'p3-print', title: '🖨 ' + i18n('Imprimeur, projection, animation'), html: printHtml},
        {id: 'p3-link', title: '🔗 ' + i18n('Diagrammes liés'), when: s => rowsOf(s).some(r => 'label' in r), html: linkHtml},
        {id: 'p3-time', title: '🕰 ' + i18n('Temps : républicain, crises, repère national'), html: timeHtml},
        {id: 'p3-shapes', title: '◆ ' + i18n('Forme des points'), when: s => kindOf(s) === 'scatter', html: shapesHtml},
        {id: 'p3-title', title: '✍ ' + i18n('Titre écrit tout seul'), html: titleHtml},
        {id: 'p3-bg', title: '🌄 ' + i18n('Fond : dégradé ou image'), html: bgHtml},
        {id: 'p3-smooth', title: '🗺 ' + i18n('Frontières lissées'), when: isMap, html: smoothHtml},
        {id: 'p3-unit', title: '🪙 ' + i18n('Monnaies et mesures anciennes'), when: s => CART.has(kindOf(s)), html: unitHtml},
        {id: 'p3-cmp', title: '🔍 ' + i18n('Avant / après'), hint: i18n('Pour essayer un réglage sans le perdre.'), html: s => cmpHtml(s, lastPane)},
    ];
    let lastPane = null;
    // bind() est posé sur toutes les sections (certaines ne se montrent pas pour une sorte) : sans effet la deuxième fois sur le même panneau
    SECTIONS.forEach(x => (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({...x, bind: (el, api, sig) => { lastPane = el; bind(el, api, sig); }}));

    /* ═════════ Branchement ═════════ */
    const HOOK = {tick, cart, point, shapeKey};
    function install() {
        const DR = R(); if (!DR) return false;
        DR.p3 = HOOK;
        if (!DR.__p3) { DR.__p3 = true;
            const fin = typeof DR.finish === 'function' ? DR.finish : null;
            DR.finish = (svg, spec) => { let a = svg; if (!api.off) { try { a = finishEarly(a, spec); } catch (e) { console.error(e); a = svg; } } a = fin ? fin(a, spec) : a; if (!api.off) { try { a = finishLate(a, spec); } catch (e) { console.error(e); } } return a; };
        }
        if (typeof DR.prepare !== 'function' || !DR.prepare.__p3) { const pre = typeof DR.prepare === 'function' ? DR.prepare : null;
            DR.prepare = function (s, kind, W) { let s1 = s; if (!api.off) { try { s1 = apply(s); } catch (e) { console.error(e); s1 = s; } } const r = pre ? pre.call(this, s1, kind, W) : null; return r || (s1 !== s ? {spec: s1, kind} : null); };
            DR.prepare.__p3 = true; }
        if (typeof DR.overlay !== 'function' || !DR.overlay.__p3) { const ov = typeof DR.overlay === 'function' ? DR.overlay : null;
            DR.overlay = function (spec, ctx) { let a = ov ? ov.call(this, spec, ctx) || '' : ''; if (!api.off && spec?.o?.p3) { try { a = overlay(spec, ctx) + a; } catch (e) { console.error(e); } } return a; };
            DR.overlay.__p3 = true; }
        const P = ext.diagramPerso;
        if (P && !P.__p3) { P.__p3 = true;
            const ad = P.afterDraw, mt = P.mount;
            if (ad) P.afterDraw = function (prev, s, a) { const r = ad.call(this, prev, s, a); try { afterDraw(prev, s, a); } catch (e) { console.error(e); } return r; };
            if (mt) P.mount = function (box, spec) { const r = mt.call(this, box, spec); try { if (box && spec?.o?.p3) posed(box, spec); } catch (e) { console.error(e); } return r; }; }
        return true;
    }
    if (!install() && hasDom) document.addEventListener('DOMContentLoaded', install);
    const api = ext.diagramPerso3 = {off: false, clean, cleanStyle, dataPart, apply, autoTitle, tick, lsdShort, cart, point, shapeKey, overlay, crisesSvg, refSvg, xOf, republican, repLabel, smoothPath, smoothMap, dp,
        background, trim, finishEarly, finishLate, setPath, names, catOfEl, afterDraw, grow, mountLink, filterOthers, linked, quickMenu, rename, toggleHide, setP3, placeIcon, tintOf, flagSvg,
        pidOf, exportable, PEOPLE, ARMS, FLAGS, CVD, SHAPES, SECTIONS, install, cmpState, cvdState, posed, _data: {crises: crisesData, ref: refData}, ping, waiters};
})();
