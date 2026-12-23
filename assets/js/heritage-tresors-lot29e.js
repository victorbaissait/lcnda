/**
 * ✨ Trésors — lot 29, groupe E « comprendre leur vie ». Les aides des lots 21 (ext.L21), 26 (ext.L26), 27 (ext.L27b : la page à
 * côté, les pages de texte A4) et 28 (ext.L28b : enfants, conjoints, en vie une année, inventaires, euros d'aujourd'hui) sont reprises
 * telles quelles ; ce que la base donne en plus vient de lib/tresors_lot29e.php (action tresor29e, what=life : signatures au mariage,
 * recensements, enfants placés, réseau, crises de « Épidémies, guerres, hivers terribles »).
 * Ici : 🏛️ Sa place dans la société (métier, signature, biens, comparé au village), 🧭 Le rayon de sa vie (le plus loin, en bulle,
 * comparé aux enfants et petits-enfants), 👨‍👩‍👧‍👦 Sa grande famille à chaque âge, 🌩️ Ce qu'il a traversé (suit « Sujets délicats »),
 * 💔 Veuvage et remariage, 🕯️ Les orphelins de la famille (et qui les a recueillis), 🍼 Les nourrices et les enfants mis en nourrice,
 * 🔨 L'apprentissage (où, le trajet, les compagnons), 🧹 En service (domestiques, maisons, recensements), 🔗 Les mariages entre cousins
 * (dispenses, liens doubles expliqués).
 * Règles : ni vivants ni fiches confidentielles (H.safe, et le serveur les retire) ; les crises ont leur source ↗ ; l'argent d'hier en
 * euros d'aujourd'hui passe par le 🪙 Convertisseur d'autrefois (LCNDA_AUTREFOIS) ; réglages sous « genealogie-tresors-lot29e »
 * (réglages enregistrés) ; couleurs : UI.colorField ; consultation : lecture seule (rien n'est écrit).
 * Essai : tests/test-tresors-lot29e.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = () => ext.L27b, B = () => ext.L28b;
    if (!X) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();
    const fold = s => H().fold(s);

    /* ═════════ Les aides communes (ext.L29e) ═════════ */
    const STYLE = `.h-l29e-chart svg{display:block;width:100%;height:auto;max-width:760px;margin:0 auto}
.h-l29e-tbl{width:100%;border-collapse:collapse;margin:0 0 14px;font-size:14px}.h-l29e-tbl th,.h-l29e-tbl td{border:1px solid var(--line,#ccc);padding:4px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.h-l29e-wrap{overflow-x:auto;max-width:100%}
[data-l29e] .h-l21-src,[data-soc-clues] .h-l21-src,[data-cr-list] .h-l21-src{white-space:normal;overflow-wrap:anywhere}
.h-l29e-legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin:6px 0 12px;font-size:13px}.h-l29e-legend i{display:inline-block;width:12px;height:12px;border:1px solid #111;margin-right:4px;vertical-align:-1px}
.h-l29e-tag{display:inline-block;border:1px solid var(--ink,#111);padding:0 6px;font-size:12px;margin:2px 4px 2px 0}
.h-l29e-big{font-size:20px;font-weight:700;margin:4px 0 10px}
.h-l29e-range{width:100%;max-width:520px}`;
    const css = () => { B().css(); if (document.getElementById('h-l29e-css')) return; const st = document.createElement('style'); st.id = 'h-l29e-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Z = ext.L29e = {css, i18n, esc, N};
    Z.ro = () => B().ro();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot29e », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot29e';
    Z.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Z.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    Z.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l29e-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Z.color = (form, name, def) => X.color(form, name, def);
    Z.setup = (form, key) => {
        const saved = Z.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l29e-color]').forEach(sl => { const n = sl.dataset.l29eColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {...Z.pref(key)}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Z.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l29e); form._l29e = setTimeout(save, 400); });
        return saved;
    };
    const formSig = f => JSON.stringify([...f.elements].map(e => (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value)).concat([...f.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v || '')));
    /** la page à côté (ext.L27b) avec les réglages de ce lot ; draw(form) → {html, blocks, chart, rows, after} */
    Z.page = (host, T, o) => { css(); let sig = null; const draw = form => { sig = formSig(form); return o.draw(form); };
        const pg = Y().page(host, T, {...o, draw, key: ''});
        pg.form.addEventListener('change', e => { if (sig !== null && formSig(pg.form) === sig) e.stopImmediatePropagation(); }, true);
        if (o.key) Z.setup(pg.form, o.key); return pg; };
    /** ce que la base donne en plus (gardé 20 secondes) */
    let lifeP = null, lifeAt = 0;
    Z.life = T => { if (!lifeP || Date.now() - lifeAt > 20000) { lifeAt = Date.now(); lifeP = T.api('tresor29e', {what: 'life'}).catch(() => ({})); } return lifeP; };
    window.addEventListener('lcnda:data-changed', () => { lifeP = null; });
    /** les réglages « ⚙️ Réglages de ce trésor » (sujets délicats, version enfants) */
    Z.prefs = key => { try { return ext.tresorPrefs?.(key) || {}; } catch (_) { return {}; } };
    const safe = p => H().safe(p);
    Z.alive = (p, y) => B().alive(p, y);
    Z.kids = (tr, p) => B().kids(tr, p).filter(safe);
    Z.spouses = (tr, p) => B().spouses(tr, p).filter(x => safe(x.o));
    Z.sibs = (tr, p) => tr.people.filter(q => q.id !== p.id && safe(q) && ((p.father && q.father === p.father) || (p.mother && q.mother === p.mother)));
    Z.parents = (tr, p) => [p.father, p.mother].map(id => tr.byId.get(id)).filter(safe);
    /** les lieux d'une vie : naissance, décès, ses événements et ceux de ses couples → [id] */
    Z.placesOf = (tr, p) => { const s = new Set([p.bplace, p.dplace].filter(Boolean));
        (tr.evBy.get('p' + p.id) || []).forEach(e => { if (e.place) s.add(e.place); });
        (tr.fams.get(p.id) || []).forEach(f => { if (f.mplace) s.add(f.mplace); (tr.evBy.get('f' + f.id) || []).forEach(e => { if (e.place) s.add(e.place); }); });
        return [...s]; };
    /** la fin d'une vie (sans date de décès : 95 ans au plus, jamais après cette année) */
    Z.end = p => (p.dy || Math.min((p.by || yearNow()) + 95, yearNow()));
    /** les fiches qu'on peut choisir : montrables, avec une date */
    Z.list = tr => tr.people.filter(p => safe(p) && p.by);
    Z.first = p => String(p?.first || '').trim().split(/\s+/)[0] || '';
    Z.pick = (T, tr, list, score) => { const st = H().startSafe(T, tr); if (st && list.includes(st) && (!score || score(st) > 0)) return st; if (!score) return list[0];
        return list.slice().sort((a, b) => score(b) - score(a) || a.id - b.id)[0] || list[0]; };
    Z.personSel = (T, list, cur, label = i18n('La personne')) => `<label>${esc(label)}<select name="p">${H().personOptions(T, list, cur.id)}</select></label>`;
    Z.chosen = (tr, form, def) => tr.byId.get(Number(form.elements.p?.value)) || def;
    Z.chartHtml = c => (c ? `<div class="h-l28b-sheet h-l29e-chart" data-l29e-chart><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.w} ${c.h}" role="img" aria-label="${esc(c.label || '')}" font-family="system-ui,sans-serif">${c.inner}</svg></div>` : '');
    /** les pages à imprimer : le dessin (s'il y en a un), puis le texte */
    Z.pages = (pg, title, ink = '#1f2a44') => { const r = pg.last; if (!r) return []; const out = [], x = H().x;
        if (r.chart) { const w = 186, h = Math.min(250, w * r.chart.h / r.chart.w); out.push(H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(title)}</text>${r.sub ? `<text x="105" y="27" text-anchor="middle" font-size="3.8" fill="#555">${x(r.sub)}</text>` : ''}<svg x="12" y="34" width="${w}" height="${H().r(h)}" viewBox="0 0 ${r.chart.w} ${r.chart.h}" font-family="system-ui,sans-serif">${r.chart.inner}</svg>`)); }
        if (r.blocks?.length) out.push(...Y().textPages(title, r.blocks, {ink, sub: r.sub || ''}));
        return out; };
    Z.plain = (r, title) => [title, r?.sub || '', '', ...(r?.blocks || []).map(b => (b.t === 'h' ? `\n${b.s}` : b.s))].join('\n');
    /** les boutons communs : 🖨 aperçu A4, 📐 mise en page, ⤓ texte, tableau, image */
    Z.acts = (host, T, pg, name, title, ink = () => '#1f2a44') => T.actions(host, {
        print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = Z.pages(pg, title(), ink()); if (p.length) H().print(title(), p); }},
        layout: () => B().layout(T, title(), Z.pages(pg, title(), ink())[0]),
        exports: [{icon: '📄', label: i18n('Le texte'), name: name + '.txt', media: false, make: async () => Y().txt(Z.plain(pg.last, title()))},
            {icon: '📊', label: i18n('Tableau (CSV)'), name: name + '.csv', media: false, make: async () => (pg.last?.rows?.length ? X.csv(pg.last.rows) : null)},
            {icon: '🖼', label: i18n('Image PNG (page 1)'), name: name + '.png', make: async () => { const p = Z.pages(pg, title(), ink())[0]; return p ? T.svgPng(p, 2000) : null; }}],
        media: Z.ro() ? null : true});
    const open = id => `<button type="button" class="link-button h-tr-noprint" data-l29e-open="${Number(id)}">${esc(i18n('Voir la fiche'))}</button>`;
    const bindOpen = T => out => out.addEventListener('click', e => { const b = e.target.closest('[data-l29e-open]'); if (b) T.openPerson(Number(b.dataset.l29eOpen)); });
    const card = (inner, attrs = '') => `<div class="h-l28b-card" ${attrs}>${inner}</div>`;
    const age = (p, y) => (p?.by && y ? y - p.by : null);
    const ageTxt = n => (n == null ? '' : i18n('{n} ans', {n: String(n)}));
    const yrs = n => (n === 1 ? i18n('1 an') : i18n('{n} ans', {n: String(n)}));
    const months = (d1, y1, d2, y2) => { if (d1 && d2) { const [a, b] = d1.split('-').map(Number), [c, d] = d2.split('-').map(Number); return (c - a) * 12 + (d - b); } return y1 && y2 ? (y2 - y1) * 12 : null; };
    const delayTxt = m => (m == null ? '?' : m < 12 ? i18n('{n} mois', {n: String(Math.max(0, m))}) : yrs(Math.round(m / 12)));
    const kmTxt = k => i18n('{n} km', {n: String(Math.round(k))});

    /* ═════════ 🏛️ 1. Sa place dans la société ═════════ */
    const LEVELS = [N('Les plus pauvres'), N('Ceux qui louent leurs bras'), N('Les petits paysans et artisans'), N('Le milieu aisé du village'), N('Les notables')];
    const LEVEL_RE = [[0, /mendiant|indigent|sans ressource|pauvre/], [1, /journali|manouvri|brassier|domestique|servante|serviteur|valet|ouvri|berger|bouvier|vacher|garcon de|nourrice|terrassier|manoeuvr|colporteur|chiffonn|porteur|apprenti/],
        [3, /propri\S* cultiv|cultiv\S* propri|laboureur|meunier|aubergiste|cabaretier|marchand|boulanger|boucher|commer|epicier|instituteur|institutrice|entrepreneur|gendarme|garde|huissier|sage-femme|pharmacien|horloger|orfevre|employe|maitre/],
        [4, /notaire|medecin|chirurgien|avocat|bourgeois|negociant|rentier|propri|officier|juge|ingenieur|professeur|banquier|industriel|fabricant|ecuyer|seigneur|noble|percepteur|receveur|directeur/],
        [2, /cultiv|metayer|fermier|vigner|paysan|agricult|tisser|cordonn|macon|forgeron|menuisier|charpent|tailleur|sabotier|couturi|linger|tonnelier|charron|tuilier|potier|scieur|marechal|bucheron|cantonnier|facteur|cheminot|mineur|soldat|artisan|meuni/]];
    Z.level = occ => { const f = fold(occ); if (!f) return null; const hit = LEVEL_RE.find(([, re]) => re.test(f)); return hit ? hit[0] : null; };
    Z.occs = (tr, p, life) => [...new Set([p.occ, ...(tr.evBy.get('p' + p.id) || []).filter(e => e.tag === 'OCCU').map(e => e.what), ...(life.census || []).filter(c => c.p === p.id).map(c => c.occ)].map(s => String(s || '').trim()).filter(Boolean))];
    /** le lieu de sa vie : celui où il y a le plus d'événements, sinon la naissance */
    Z.home = (tr, p) => { const c = new Map(); (tr.evBy.get('p' + p.id) || []).forEach(e => { if (e.place) c.set(e.place, (c.get(e.place) || 0) + 1); }); if (p.bplace) c.set(p.bplace, (c.get(p.bplace) || 0) + 0.5);
        return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null; };
    /** ce que disent les indices → {clues: [{icon, text}], level, base, village: {name, n, by: [5 comptes], rank}} */
    Z.society = (T, tr, p, life, invs) => {
        const clues = [], occs = Z.occs(tr, p, life), lv = occs.map(Z.level).filter(v => v != null), base0 = lv.length ? Math.max(...lv) : null; let base = base0, adj = 0;
        if (occs.length) clues.push({icon: '🛠️', text: i18n('Son métier : {occ} → « {level} ».', {occ: occs.join(', '), level: base0 != null ? i18n(LEVELS[base0]) : i18n('à classer soi-même')})});
        const fa = tr.byId.get(p.father), fl = fa && safe(fa) ? Z.level(fa.occ) : null;
        if (fa && safe(fa) && fa.occ) clues.push({icon: '👨', text: i18n('Son père, {name}, était {occ}.', {name: T.name(fa), occ: fa.occ})});
        if (base == null && fl != null) { base = fl; clues.push({icon: 'ℹ️', text: i18n('Sans métier noté, on part de celui de son père.')}); }
        Z.spouses(tr, p).forEach(({o}) => { const inl = tr.byId.get(o.father); if (inl && safe(inl) && inl.occ) clues.push({icon: '💍', text: i18n('Son beau-père, {name}, était {occ}.', {name: T.name(inl), occ: inl.occ})}); });
        const sg = (life.signed || []).filter(s => s.p === p.id);
        if (sg.length) { const ok = sg.some(s => s.s); adj += ok ? 0.25 : -0.25;
            clues.push({icon: '✍️', text: ok ? T.g(p, 'Il a signé son acte de mariage : il savait au moins écrire son nom.', 'Elle a signé son acte de mariage : elle savait au moins écrire son nom.') : T.g(p, 'Il n’a pas signé son acte de mariage (« ne sait signer »).', 'Elle n’a pas signé son acte de mariage (« ne sait signer »).')}); }
        const inv = invs.find(r => r.person_id === p.id);
        if (inv) { const v = inv.net || inv.total, eu = B().euros(v, inv.currency, inv.year), E = window.LCNDA_AUTREFOIS;
            if (eu != null) adj += eu > 100000 ? 0.5 : eu > 30000 ? 0.25 : eu < 3000 ? -0.25 : 0;
            clues.push({icon: '📜', text: i18n('Son inventaire après décès ({year}) : {sum}{today}.', {year: String(inv.year || inv.date_text || '?'), sum: B().money(v, inv.currency), today: eu != null ? ' ≈ ' + i18n('{x} d’aujourd’hui', {x: E.euroText(eu)}) : ''}), src: E ? [E.SOURCE_URL, E.SOURCE] : null}); }
        const cen = (life.census || []).filter(c => c.p === p.id && (c.employer || /domest|serv/.test(fold(c.pos))));
        cen.forEach(c => clues.push({icon: '🏠', text: i18n('Recensement de {y} : {what}.', {y: String(c.y), what: [c.occ, c.pos, c.employer ? i18n('chez {name}', {name: c.employer}) : ''].filter(Boolean).join(', ')})}));
        const level = base == null ? null : Math.max(0, Math.min(4, Math.round(base + adj)));
        // le village : les fiches de la famille du même lieu, à la même époque (± 40 ans)
        const home = Z.home(tr, p), by = [0, 0, 0, 0, 0]; let n = 0;
        if (home) tr.people.forEach(q => { if (q.id === p.id || !safe(q) || !q.by || !p.by || Math.abs(q.by - p.by) > 40) return; if (!Z.placesOf(tr, q).includes(home)) return; const l = Z.occs(tr, q, life).map(Z.level).filter(v => v != null); if (!l.length) return; by[Math.max(...l)]++; n++; });
        const rank = level != null && n ? Math.round(100 * (by.slice(0, level).reduce((a, b) => a + b, 0) + by[level] / 2) / n) : null;
        return {clues, level, base, village: {name: home ? T.place(tr, home) : '', n, by, rank}};
    };
    const ladder = (s, ink) => { const W = 640, Hh = 300, x = H().x, rows = [];
        for (let k = 4; k >= 0; k--) { const y = 20 + (4 - k) * 54, on = s.level === k;
            rows.push(`<rect x="10" y="${y}" width="${W - 20}" height="46" fill="${on ? ink : '#f4f1ea'}" fill-opacity="${on ? 0.18 : 1}" stroke="#111" stroke-width="${on ? 2.5 : 1}"/>`);
            rows.push(`<text x="22" y="${y + 28}" font-size="15" font-weight="${on ? 700 : 400}" fill="#111">${x(i18n(LEVELS[k]))}</text>`);
            const c = s.village.by[k]; for (let i = 0; i < Math.min(c, 24); i++) rows.push(`<circle cx="${340 + i * 11}" cy="${y + 23}" r="4" fill="#8a8a8a"/>`);
            if (c > 24) rows.push(`<text x="${340 + 24 * 11}" y="${y + 28}" font-size="12">+${c - 24}</text>`);
            if (on) rows.push(`<text x="${W - 22}" y="${y + 30}" text-anchor="end" font-size="22" fill="${ink}">★</text>`); }
        return {w: W, h: Hh, inner: `<rect width="${W}" height="${Hh}" fill="#fff"/>${rows.join('')}`, label: i18n('L’échelle du village')}; };
    async function renderSociety(host, T) {
        css(); const tr = await T.tree(), life = await Z.life(T), invs = ((await B().get(T, 'inventories')).rows || []), list = Z.list(tr);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne datée dans l’arbre.'), {icon: '🏛️'}); return; }
        const def = Z.pick(T, tr, list, p => Z.occs(tr, p, life).length);
        const pg = Z.page(host, T, {key: 'place-societe', intro: `<p class="h-l21-note">${esc(i18n('Une estimation de son rang au village, d’après les indices de la base : son métier (et celui de son père), sa signature au mariage, ses biens (inventaire après décès), les recensements. Puis la comparaison avec les autres fiches de la famille du même lieu, à la même époque. Ce n’est pas un jugement : seulement une piste pour comprendre sa vie.'))}</p>`,
            controls: `${Z.personSel(T, list, def)}${Z.colorSlot('ink', i18n('La couleur'), '#a0711c')}`,
            draw: form => { const p = Z.chosen(tr, form, def), s = Z.society(T, tr, p, life, invs), ink = Z.color(form, 'ink', '#a0711c'), v = s.village;
                const head = s.level != null ? i18n('Estimation : « {level} ».', {level: i18n(LEVELS[s.level])}) : i18n('Pas assez d’indices pour estimer son rang.');
                const vil = v.n ? i18n('À {place}, {n} fiches de la famille de la même époque ont un métier noté : {list}.', {place: v.name, n: String(v.n), list: v.by.map((c, k) => (c ? `${i18n(LEVELS[k])} : ${c}` : '')).filter(Boolean).join(' · ')}) : '';
                const rank = v.rank != null && v.n ? T.g(p, 'Il était mieux placé que {n} % d’entre elles.', 'Elle était mieux placée que {n} % d’entre elles.', {n: String(v.rank)}) : '';
                const chart = s.level != null || v.n ? ladder(s, ink) : null;
                const html = `<p class="h-l29e-big" data-soc-level="${s.level ?? ''}">${esc(T.name(p))} — ${esc(head)}</p>${Z.chartHtml(chart)}
                    ${v.n ? `<p data-soc-village>${esc(vil)} ${esc(rank)}</p>` : `<p class="h-l21-note">${esc(i18n('Aucune autre fiche de la famille au même lieu et à la même époque, avec un métier noté : pas de comparaison possible.'))}</p>`}
                    <div class="h-l28b-cards" data-soc-clues>${s.clues.map(c => card(`<h4>${esc(c.icon)}</h4><div>${esc(c.text)}</div>${c.src ? `<div class="h-l28b-muted">${H().src(c.src[0], c.src[1])}</div>` : ''}`)).join('')}</div>${open(p.id)}`;
                const blocks = [{t: 'h', s: head}, ...s.clues.map(c => ({t: 'p', s: `${c.icon} ${c.text}`})), ...(vil ? [{t: 'p', s: `${vil} ${rank}`}] : []), {t: 'src', s: i18n('Estimation faite d’après la base ; les métiers sont rangés en cinq marches, de « Les plus pauvres » à « Les notables ».')}];
                return {html, blocks, chart, sub: `${T.name(p)} (${T.life(p)})`, rows: [[i18n('Indice'), i18n('Ce qu’il dit')], ...s.clues.map(c => [c.icon, c.text])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'place-dans-la-societe', () => i18n('Sa place dans la société'), () => Z.color(pg.form, 'ink', '#a0711c'));
    }
    F.push({key: 'place-societe', group: 'decouvrir', icon: '🏛️', title: 'Sa place dans la société', desc: 'Son rang au village estimé d’après son métier, sa signature au mariage, ses biens (inventaire) et les recensements, comparé aux autres familles du même lieu et de la même époque.', render: renderSociety});
    ext.tresorRelated['place-societe'] = [[i18n('📜 L’inventaire après décès illustré'), () => ext.tresors.open('inventaire-illustre')]];

    /* ═════════ 🧭 2. Le rayon de sa vie ═════════ */
    /** le plus loin qu'une personne soit allée depuis un point → {km, place, pts: [{ll, km}]} */
    Z.reach = (tr, q, from) => { const pts = Z.placesOf(tr, q).map(id => X.ll(tr, id)).filter(Boolean).map(ll => ({ll, km: X.km(from, ll)}));
        pts.sort((a, b) => b.km - a.km); return {km: pts[0]?.km || 0, place: pts[0]?.ll?.name || '', pts}; };
    Z.cradle = (tr, p) => X.ll(tr, p.bplace) || Z.placesOf(tr, p).map(id => X.ll(tr, id)).find(Boolean) || null;
    const polar = (c, me, others, ink) => { const W = 460, Hh = 460, cx = 230, cy = 230, R = 200, x = H().x, max = Math.max(5, me.km, ...others.map(o => o.r.km)), k = R / max;
        const pos = ll => { const d = X.km(c, ll) * k, a = X.bearing(c, ll) * Math.PI / 180; return [H().r(cx + d * Math.sin(a)), H().r(cy - d * Math.cos(a))]; };
        let s = `<rect width="${W}" height="${Hh}" fill="#eef4fb"/>`;
        [0.25, 0.5, 0.75, 1].forEach(f => { s += `<circle cx="${cx}" cy="${cy}" r="${H().r(R * f)}" fill="none" stroke="#b8c7da" stroke-width="1"/><text x="${cx + 3}" y="${H().r(cy - R * f - 3)}" font-size="10" fill="#555">${x(kmTxt(max * f))}</text>`; });
        s += `<text x="${cx}" y="14" text-anchor="middle" font-size="11" fill="#555">N</text>`;
        others.forEach(o => { s += `<circle cx="${cx}" cy="${cy}" r="${H().r(o.r.km * k)}" fill="none" stroke="#2a7de1" stroke-width="1.4" stroke-dasharray="5 4"/>`; o.r.pts.slice(0, 1).forEach(pt => { const [px, py] = pos(pt.ll); s += `<circle cx="${px}" cy="${py}" r="4" fill="#2a7de1"/>`; }); });
        s += `<circle cx="${cx}" cy="${cy}" r="${H().r(me.km * k)}" fill="${ink}" fill-opacity="0.16" stroke="${ink}" stroke-width="2.5"/>`;
        me.pts.forEach((pt, i) => { const [px, py] = pos(pt.ll); s += `<circle cx="${px}" cy="${py}" r="5" fill="${ink}" stroke="#111"/>${i < 4 ? `<text x="${px + 7}" y="${py - 5}" font-size="12" fill="#111">${x(pt.ll.name)}</text>` : ''}`; });
        s += `<circle cx="${cx}" cy="${cy}" r="6" fill="#111"/><text x="${cx + 8}" y="${cy + 16}" font-size="12" font-weight="700">${x(c.name)}</text>`;
        return {w: W, h: Hh, inner: s, label: i18n('Le rayon de sa vie')}; };
    async function renderReach(host, T) {
        css(); const tr = await T.tree(), list = Z.list(tr).filter(p => Z.cradle(tr, p));
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucun lieu placé sur la carte pour l’instant'), {icon: '🧭', hint: i18n('Donne une position (latitude et longitude) aux lieux de l’arbre : le rayon se calcule tout seul.')}); return; }
        const def = Z.pick(T, tr, list, p => { const c = Z.cradle(tr, p); return Z.reach(tr, p, c).km + Z.kids(tr, p).length; });
        const pg = Z.page(host, T, {key: 'rayon-vie', intro: `<p class="h-l21-note">${esc(i18n('Le plus loin où la vie l’a mené, à vol d’oiseau depuis son lieu de naissance, d’après les lieux de sa fiche (naissance, mariage, résidences, décès…). En pointillés bleus : le rayon de ses enfants et petits-enfants, mesuré depuis le même village.'))}</p>`,
            controls: `${Z.personSel(T, list, def)}<div><span class="pk-lab">${esc(i18n('Comparer avec'))}</span>${H().seg('cmp', [['enfants', i18n('Ses enfants')], ['petits', i18n('Enfants et petits-enfants')], ['aucun', i18n('Personne', {ctx: 'aucun'})]], 'petits')}</div>${Z.colorSlot('ink', i18n('La couleur'), '#c0392b')}`,
            draw: form => { const p = Z.chosen(tr, form, def), c = Z.cradle(tr, p), ink = Z.color(form, 'ink', '#c0392b'), cmp = H().segVal(form, 'cmp') || 'petits', me = Z.reach(tr, p, c);
                const kids = cmp === 'aucun' ? [] : Z.kids(tr, p), small = cmp === 'petits' ? kids.flatMap(k => Z.kids(tr, k)) : [];
                const others = [...kids.map(q => ({q, g: 1})), ...small.map(q => ({q, g: 2}))].map(o => ({...o, r: Z.reach(tr, o.q, c)})).filter(o => o.r.pts.length);
                const head = me.km < 1 ? T.g(p, 'Il a passé toute sa vie connue à {place}.', 'Elle a passé toute sa vie connue à {place}.', {place: c.name}) : T.g(p, 'Le plus loin : {place}, à {km} de {from} ({dir}).', 'Le plus loin : {place}, à {km} de {from} ({dir}).', {place: me.place, km: kmTxt(me.km), from: c.name, dir: X.dir(X.bearing(c, me.pts[0].ll))});
                const lines = others.map(o => `${T.name(o.q)} (${o.g === 1 ? i18n('enfant') : i18n('petit-enfant')}) : ${o.r.km < 1 ? i18n('au village') : `${o.r.place}, ${kmTxt(o.r.km)}`}`);
                const far = others.slice().sort((a, b) => b.r.km - a.r.km)[0], cmpTxt = far && far.r.km > me.km + 1 ? i18n('{name} est allé plus loin : {km}, soit {x} fois plus.', {name: T.name(far.q), km: kmTxt(far.r.km), x: String(me.km >= 1 ? Math.round(far.r.km / me.km * 10) / 10 : '∞')}) : others.length ? i18n('Aucun de ses descendants notés n’est allé plus loin.') : '';
                const chart = polar(c, me, others, ink);
                const html = `<p class="h-l29e-big" data-ray-head>${esc(head)}</p>${Z.chartHtml(chart)}${cmpTxt ? `<p data-ray-cmp>${esc(cmpTxt)}</p>` : ''}
                    <ul class="h-l28b-list" data-ray-places>${me.pts.map(pt => `<li>${esc(pt.ll.name)} — ${esc(kmTxt(pt.km))}</li>`).join('')}</ul>${lines.length ? `<h4>${esc(i18n('Ses descendants'))}</h4><ul class="h-l28b-list" data-ray-others>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${open(p.id)}`;
                return {html, chart, sub: `${T.name(p)} (${T.life(p)})`, blocks: [{t: 'h', s: head}, ...me.pts.map(pt => ({t: 'p', s: `${pt.ll.name} — ${kmTxt(pt.km)}`})), ...(cmpTxt ? [{t: 'p', s: cmpTxt}] : []), ...lines.map(s => ({t: 'p', s}))],
                    rows: [[i18n('Personne'), i18n('Lieu'), i18n('Distance (km)')], [T.name(p), me.place || c.name, String(Math.round(me.km))], ...others.map(o => [T.name(o.q), o.r.place, String(Math.round(o.r.km))])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'rayon-de-sa-vie', () => i18n('Le rayon de sa vie'), () => Z.color(pg.form, 'ink', '#c0392b'));
    }
    F.push({key: 'rayon-vie', group: 'lieux', icon: '🧭', title: 'Le rayon de sa vie', desc: 'Le plus loin où il est allé depuis son village, en bulle sur une carte simple, comparé au rayon de ses enfants et de ses petits-enfants.', render: renderReach});
    ext.tresorRelated['rayon-vie'] = [[i18n('🌳 Ce que dit l’arbre : le rayon des mariages'), () => ext.lotO?.open?.('radius')]];

    /* ═════════ 👨‍👩‍👧‍👦 3. Sa grande famille à chaque âge ═════════ */
    const KIN = [['parents', N('Parents'), '#2a7de1'], ['grands', N('Grands-parents'), '#6b4fbb'], ['oncles', N('Oncles et tantes'), '#8e44ad'], ['freres', N('Frères et sœurs'), '#16a085'], ['cousins', N('Cousins germains'), '#7fb3a8'],
        ['conjoint', N('Conjoint'), '#c0392b'], ['enfants', N('Enfants'), '#e67e22'], ['neveux', N('Neveux et nièces'), '#f1c40f'], ['petits', N('Petits-enfants'), '#d35400']];
    Z.kin = (tr, p) => { const par = Z.parents(tr, p), sib = Z.sibs(tr, p), unc = [...new Set(par.flatMap(q => Z.sibs(tr, q)))], kids = Z.kids(tr, p);
        return {parents: par, grands: [...new Set(par.flatMap(q => Z.parents(tr, q)))], oncles: unc, freres: sib, cousins: [...new Set(unc.flatMap(u => Z.kids(tr, u)))].filter(q => q.id !== p.id && !sib.includes(q)),
            conjoint: Z.spouses(tr, p), enfants: kids, neveux: [...new Set(sib.flatMap(s => Z.kids(tr, s)))], petits: [...new Set(kids.flatMap(k => Z.kids(tr, k)))]}; };
    /** qui vit autour de lui l'année y → {clé: [personnes]} */
    Z.around = (tr, p, kin, y) => { const o = {}; KIN.forEach(([k]) => { o[k] = k === 'conjoint' ? kin.conjoint.filter(({f, o: q}) => Z.alive(q, y) && (f.my ? y >= f.my : y >= Math.min(...[...(tr.kids.get(p.id) || [])].map(id => tr.byId.get(id)?.by || 9999), (p.by || 0) + 25))).map(x => x.o) : kin[k].filter(q => Z.alive(q, y)); }); return o; };
    async function renderAges(host, T) {
        css(); const tr = await T.tree(), list = Z.list(tr);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne datée dans l’arbre.'), {icon: '👨‍👩‍👧‍👦'}); return; }
        const sizeOf = p => { const k = Z.kin(tr, p); return KIN.reduce((n, [c]) => n + k[c].length, 0); };
        const def = Z.pick(T, tr, list, sizeOf);
        const pg = Z.page(host, T, {key: 'famille-chaque-age', intro: `<p class="h-l21-note">${esc(i18n('Année après année, combien de proches vivaient autour de lui : parents, grands-parents, oncles et tantes, frères et sœurs, cousins, conjoint, enfants, neveux, petits-enfants (seulement ceux dont on connaît la naissance). Glisse le curseur pour voir leurs noms à un âge donné.'))}</p>`,
            controls: `${Z.personSel(T, list, def)}<label>${esc(i18n('À l’âge de'))}<input type="range" class="h-l29e-range" name="age" min="0" max="100" value="30" data-nosave></label>`,
            draw: form => { const p = Z.chosen(tr, form, def), kin = Z.kin(tr, p), last = Z.end(p) - p.by, el = form.elements.age;
                if (form._p !== p.id) { form._p = p.id; el.max = String(Math.max(1, last)); if (Number(el.value) > last) el.value = String(Math.min(30, last)); }
                const ages = []; for (let a = 0; a <= last; a++) { const o = Z.around(tr, p, kin, p.by + a); ages.push({a, o, n: KIN.reduce((s, [k]) => s + o[k].length, 0)}); }
                const top = ages.reduce((b, x) => (x.n > b.n ? x : b), ages[0]), at = ages[Math.min(Number(el.value) || 0, ages.length - 1)], W = 640, Hh = 300, bw = Math.max(1, (W - 50) / ages.length), mx = Math.max(1, top.n), x = H().x;
                let s = `<rect width="${W}" height="${Hh}" fill="#fff"/><line x1="40" y1="260" x2="${W - 6}" y2="260" stroke="#111"/>`;
                ages.forEach(({a, o}) => { let yy = 260; KIN.forEach(([k, , col]) => { const h = o[k].length / mx * 230; if (!h) return; yy -= h; s += `<rect x="${H().r(40 + a * bw)}" y="${H().r(yy)}" width="${H().r(Math.max(0.6, bw - 0.6))}" height="${H().r(h)}" fill="${col}"/>`; });
                    if (a % 10 === 0) s += `<text x="${H().r(40 + a * bw)}" y="276" font-size="11" fill="#333">${a}</text>`; });
                s += `<text x="34" y="34" text-anchor="end" font-size="11">${mx}</text><text x="${W - 6}" y="294" text-anchor="end" font-size="11" fill="#555">${x(i18n('âge'))}</text>`;
                s += `<line x1="${H().r(40 + at.a * bw + bw / 2)}" y1="24" x2="${H().r(40 + at.a * bw + bw / 2)}" y2="260" stroke="#111" stroke-dasharray="3 3"/>`;
                const chart = {w: W, h: Hh, inner: s, label: i18n('Sa grande famille à chaque âge')};
                const head = T.g(p, 'Le plus entouré à {n} ans ({y}) : {count} proches en vie.', 'La plus entourée à {n} ans ({y}) : {count} proches en vie.', {n: String(top.a), y: String(p.by + top.a), count: String(top.n)});
                const atTxt = i18n('À {n} ans ({y}) : {count} proches en vie.', {n: String(at.a), y: String(p.by + at.a), count: String(at.n)});
                const grp = o => KIN.filter(([k]) => o[k].length).map(([k, l]) => `${i18n(l)} : ${o[k].map(q => T.name(q)).join(', ')}`);
                const html = `<p class="h-l29e-big" data-age-top>${esc(head)}</p>${Z.chartHtml(chart)}<div class="h-l29e-legend">${KIN.map(([, l, c]) => `<span><i style="background:${c}"></i>${esc(i18n(l))}</span>`).join('')}</div>
                    <h4 data-age-at>${esc(atTxt)}</h4><ul class="h-l28b-list" data-age-names>${grp(at.o).map(l => `<li>${esc(l)}</li>`).join('') || `<li>${esc(i18n('Personne de la famille notée.'))}</li>`}</ul>${open(p.id)}`;
                const marks = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].filter(a => a <= last);
                return {html, chart, sub: `${T.name(p)} (${T.life(p)})`, blocks: [{t: 'h', s: head}, ...marks.flatMap(a => [{t: 'q', s: i18n('À {n} ans ({y}) : {count} proches en vie.', {n: String(a), y: String(p.by + a), count: String(ages[a].n)})}, ...grp(ages[a].o).map(s2 => ({t: 'a', s: s2}))])],
                    rows: [[i18n('Âge'), i18n('Année'), ...KIN.map(([, l]) => i18n(l))], ...ages.map(r => [String(r.a), String(p.by + r.a), ...KIN.map(([k]) => String(r.o[k].length))])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'famille-a-chaque-age', () => i18n('Sa grande famille à chaque âge'));
    }
    F.push({key: 'famille-chaque-age', group: 'decouvrir', icon: '👨‍👩‍👧‍👦', title: 'Sa grande famille à chaque âge', desc: 'Année après année, les parents, grands-parents, frères et sœurs, cousins, enfants, neveux et petits-enfants en vie autour de lui, en un graphique et en noms.', render: renderAges});

    /* ═════════ 🌩️ 4. Ce qu'il a traversé ═════════ */
    const CAT = {'épidémie': ['🦠', '#8e44ad', 'ill'], famine: ['🌾', '#a0711c', ''], hiver: ['❄️', '#2a7de1', ''], guerre: ['⚔️', '#c0392b', 'war'], crise: ['⚠️', '#7f8c8d', '']};
    /** les crises vécues : pendant sa vie, et là où il vivait (ou partout en France) → [{c, a1, a2, age}] */
    Z.crises = (tr, p, crises, P = {}) => { const end = Z.end(p), mine = new Set(Z.placesOf(tr, p)), hideWar = P.wars || P.kids, hideIll = P.ills || P.kids;
        return crises.filter(c => c.to >= p.by && c.from <= end && (c.fr ? (!mine.size || c.places.some(id => mine.has(id))) : c.places.some(id => mine.has(id))))
            .filter(c => !(hideWar && CAT[c.cat]?.[2] === 'war') && !(hideIll && CAT[c.cat]?.[2] === 'ill'))
            .map(c => ({c, a1: Math.max(0, c.from - p.by), a2: Math.min(end, c.to) - p.by})).sort((a, b) => a.c.from - b.c.from); };
    async function renderCrossed(host, T) {
        css(); const tr = await T.tree(), life = await Z.life(T), crises = life.crises || [], list = Z.list(tr);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne datée dans l’arbre.'), {icon: '🌩️'}); return; }
        const P = Z.prefs('ce-qu-il-a-traverse'), def = Z.pick(T, tr, list, p => Z.crises(tr, p, crises, P).length);
        const hidden = [(P.wars || P.kids) && i18n('les guerres'), (P.ills || P.kids) && i18n('les épidémies')].filter(Boolean);
        const pg = Z.page(host, T, {key: 'ce-qu-il-a-traverse', intro: `<p class="h-l21-note">${esc(i18n('Les épidémies, les hivers terribles, les famines, les crises et les guerres de son vivant, là où il vivait (ou dans toute la France), avec son âge à ce moment-là. La liste vient de Listes → « Épidémies, guerres, hivers terribles » (on peut y ajouter celles du village).'))}</p>${hidden.length ? `<p class="h-l21-note" data-cr-hidden>${esc(i18n('Cachés par « ⚙️ Réglages de ce trésor → Sujets délicats » : {list}.', {list: T.and(hidden)}))}</p>` : ''}`,
            controls: Z.personSel(T, list, def),
            draw: form => { const p = Z.chosen(tr, form, def), rows = Z.crises(tr, p, crises, P), end = Z.end(p), span = Math.max(1, end - p.by), W = 640, rowH = 24, Hh = 60 + rows.length * rowH, sx = a => H().r(30 + a / span * (W - 60)), x = H().x;
                let s = `<rect width="${W}" height="${Hh}" fill="#fff"/><rect x="30" y="18" width="${W - 60}" height="10" fill="#111"/>`;
                for (let a = 0; a <= span; a += 10) s += `<text x="${sx(a)}" y="44" text-anchor="middle" font-size="10" fill="#333">${a}</text><line x1="${sx(a)}" y1="28" x2="${sx(a)}" y2="34" stroke="#111"/>`;
                rows.forEach((r, i) => { const [ic, col] = CAT[r.c.cat] || CAT.crise, y = 54 + i * rowH, x1 = sx(r.a1), x2 = Math.max(x1 + 4, sx(Math.max(r.a1, r.a2) + 1));
                    s += `<rect x="${x1}" y="${y}" width="${H().r(x2 - x1)}" height="16" fill="${col}" fill-opacity="0.85"/><text x="${x2 + 4 > W - 200 ? x1 - 4 : x2 + 4}" y="${y + 12}" font-size="11" ${x2 + 4 > W - 200 ? 'text-anchor="end"' : ''}>${x(`${ic} ${r.c.title} (${ageTxt(r.a1)})`)}</text>`; });
                const chart = rows.length ? {w: W, h: Hh, inner: s, label: i18n('Ce qu’il a traversé')} : null, male = p.gender !== 'female';
                const line = r => { const [ic] = CAT[r.c.cat] || CAT.crise, war = r.c.cat === 'guerre' && male && r.a2 >= 18 && r.a1 <= 45;
                    return `${ic} ${r.c.title} (${r.c.from === r.c.to ? r.c.from : `${r.c.from}–${r.c.to}`}) : ${T.g(p, 'il avait {n} ans', 'elle avait {n} ans', {n: String(r.a1)})}${war ? ` — ${i18n('en âge d’être mobilisé')}` : ''}.`; };
                const head = rows.length ? T.g(p, 'Au cours de sa vie, il a traversé {n} crises connues.', 'Au cours de sa vie, elle a traversé {n} crises connues.', {n: String(rows.length)}) : i18n('Aucune crise connue de la liste pendant sa vie, là où il vivait.');
                const html = `<p class="h-l29e-big" data-cr-head>${esc(head)}</p>${Z.chartHtml(chart)}<div class="h-l28b-cards" data-cr-list>${rows.map(r => card(`<h4>${esc(line(r))}</h4><div class="h-l28b-muted">${esc(r.c.desc)}</div>${r.c.url ? `<div>${H().src(r.c.url, r.c.src || r.c.url)}</div>` : r.c.own ? `<div class="h-l28b-muted">${esc(i18n('Ajoutée par toi'))}</div>` : ''}`, `data-cr="${esc(r.c.cat)}"`)).join('')}</div>
                    <p><button type="button" class="link-button h-tr-noprint" data-h-open-list="historical_context">${esc(i18n('🦠 Toutes les crises (Listes)'))}</button></p>${open(p.id)}`;
                return {html, chart, sub: `${T.name(p)} (${T.life(p)})`, blocks: [{t: 'h', s: head}, ...rows.flatMap(r => [{t: 'q', s: line(r)}, {t: 'a', s: r.c.desc}, ...(r.c.url ? [{t: 'src', s: `↗ ${r.c.src || ''} ${r.c.url}`}] : [])])],
                    rows: [[i18n('Crise'), i18n('Début'), i18n('Fin'), i18n('Âge'), i18n('Source')], ...rows.map(r => [r.c.title, String(r.c.from), String(r.c.to), String(r.a1), r.c.url || r.c.src])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'ce-qu-il-a-traverse', () => i18n('Ce qu’il a traversé'));
    }
    F.push({key: 'ce-qu-il-a-traverse', group: 'memoire', icon: '🌩️', title: 'Ce qu’il a traversé', desc: 'Les épidémies, hivers terribles, famines, crises et guerres de son vivant, là où il vivait, avec son âge à chaque fois ; suit le réglage « Sujets délicats ».', render: renderCrossed});

    /* ═════════ 💔 5. Veuvage et remariage ═════════ */
    /** les veuvages d'une personne → [{dead, y, d, age, next, delay, kids, years}] */
    Z.widow = (tr, p) => { const sp = Z.spouses(tr, p).sort((a, b) => (a.f.my || a.o.by || 0) - (b.f.my || b.o.by || 0)), out = [];
        sp.forEach(({f, o}, i) => { if (!o.dy || (p.dy && o.dy > p.dy) || (p.by && o.dy < p.by + 14)) return;
            const next = sp.slice(i + 1).find(x => x.f.my ? x.f.my >= o.dy : (x.o.by || 0) > (f.my || 0)), kids = Z.kids(tr, p).filter(k => [f.a, f.b].includes(k.father) || [f.a, f.b].includes(k.mother)).filter(k => k.by && k.by <= o.dy && o.dy - k.by < 15 && Z.alive(k, o.dy));
            out.push({dead: o, f, y: o.dy, d: o.dd, age: age(p, o.dy), next: next || null, delay: next?.f.my ? months(o.dd, o.dy, next.f.md, next.f.my) : null, kids, years: next ? null : (p.dy ? p.dy - o.dy : null)}); });
        return out; };
    async function renderWidow(host, T) {
        css(); const tr = await T.tree(), list = Z.list(tr), widowed = list.filter(p => Z.widow(tr, p).length);
        if (!widowed.length) { host.innerHTML = T.empty(i18n('Aucun veuvage trouvé dans l’arbre pour l’instant'), {icon: '💔', hint: i18n('Note les dates de décès et les mariages : les veufs, les veuves et leurs remariages apparaîtront ici.')}); return; }
        const def = Z.pick(T, tr, widowed);
        const pg = Z.page(host, T, {key: 'veuvage-remariage', intro: `<p class="h-l21-note">${esc(i18n('Autrefois, perdre son conjoint était fréquent, et l’on se remariait souvent vite : il fallait élever les enfants et faire marcher la ferme ou l’atelier. Une veuve devait attendre 300 jours avant de se remarier (Code civil de 1804) ; un veuf, rien.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Voir'))}</span>${H().seg('mode', [['un', i18n('Une personne')], ['tous', i18n('Toute la famille')]], 'un')}</div>${Z.personSel(T, widowed, def)}`,
            draw: form => { const mode = H().segVal(form, 'mode') || 'un', who = mode === 'tous' ? widowed : [Z.chosen(tr, form, def)];
                form.elements.p.closest('label').hidden = mode === 'tous';
                const items = who.flatMap(p => Z.widow(tr, p).map(w => ({p, ...w})));
                const sent = w => { const p = w.p, base = T.g(p, '{name} devient veuf à {n} ans ({y}), à la mort de {spouse}.', '{name} devient veuve à {n} ans ({y}), à la mort de {spouse}.', {name: T.name(p), n: w.age != null ? String(w.age) : '?', y: String(w.y), spouse: T.name(w.dead)});
                    const k = w.kids.length ? ' ' + i18n('Il reste {n} enfants de moins de 15 ans : {list}.', {n: String(w.kids.length), list: T.and(w.kids.map(c => `${Z.first(c)} (${ageTxt(w.y - c.by)})`))}) : '';
                    const nx = w.next ? ' ' + T.g(p, 'Il se remarie {delay} plus tard avec {spouse}.', 'Elle se remarie {delay} plus tard avec {spouse}.', {delay: delayTxt(w.delay), spouse: T.name(w.next.o)}) : w.years != null ? ' ' + T.g(p, 'Il reste veuf {n}, jusqu’à sa mort.', 'Elle reste veuve {n}, jusqu’à sa mort.', {n: yrs(w.years)}) : '';
                    return base + k + nx; };
                const avg = g => { const d = items.filter(w => w.delay != null && (g === 'f' ? w.p.gender === 'female' : w.p.gender !== 'female')).map(w => w.delay); return d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : null; };
                const am = avg('m'), af = avg('f'), stat = mode === 'tous' ? [am != null ? i18n('Les veufs de la famille se remariaient en moyenne au bout de {d}.', {d: delayTxt(am)}) : '', af != null ? i18n('Les veuves, au bout de {d}.', {d: delayTxt(af)}) : ''].filter(Boolean).join(' ') : '';
                const head = mode === 'tous' ? i18n('{n} veuvages dans la famille.', {n: String(items.length)}) : T.name(who[0]);
                const html = `<p class="h-l29e-big" data-wd-head>${esc(head)}</p>${stat ? `<p data-wd-stat>${esc(stat)}</p>` : ''}<div class="h-l28b-cards" data-wd-list>${items.map(w => card(`<div>${esc(sent(w))}</div>${open(w.p.id)}`, `data-wd="${w.p.id}"`)).join('')}</div>`;
                return {html, sub: head, blocks: [...(stat ? [{t: 'p', s: stat}] : []), ...items.map(w => ({t: 'p', s: sent(w)}))],
                    rows: [[i18n('Personne'), i18n('Conjoint disparu'), i18n('Année'), i18n('Âge'), i18n('Remariage'), i18n('Délai (mois)'), i18n('Enfants de moins de 15 ans')], ...items.map(w => [T.name(w.p), T.name(w.dead), String(w.y), String(w.age ?? ''), w.next ? T.name(w.next.o) : '', String(w.delay ?? ''), String(w.kids.length)])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'veuvage-et-remariage', () => i18n('Veuvage et remariage'));
    }
    F.push({key: 'veuvage-remariage', group: 'memoire', icon: '💔', title: 'Veuvage et remariage', desc: 'Qui est devenu veuf ou veuve, à quel âge, avec combien de jeunes enfants, et combien de temps avant de se remarier ; pour une personne ou toute la famille.', render: renderWidow});
    ext.tresorRelated['veuvage-remariage'] = [[i18n('🌳 Ce que dit l’arbre : le remariage'), () => ext.lotO?.open?.('widow')]];

    /* ═════════ 🕯️ 6. Les orphelins de la famille ═════════ */
    /** les deuils d'un parent avant l'âge max → [{dead, y, kids: [enfant], other}] (un deuil = un parent, ses enfants mineurs) */
    Z.orphans = (tr, max) => { const m = new Map();
        tr.people.forEach(c => { if (!safe(c) || !c.by) return; [c.father, c.mother].map(id => tr.byId.get(id)).filter(q => q && safe(q) && q.dy).forEach(q => { const a = q.dy - c.by; if (a < -1 || a >= max) return;
            if (!m.has(q.id)) m.set(q.id, {dead: q, y: q.dy, kids: [], other: tr.byId.get(q.id === c.father ? c.mother : c.father) || null}); m.get(q.id).kids.push(c); }); });
        return [...m.values()].sort((a, b) => a.y - b.y); };
    /** qui les a recueillis : ce que disent les papiers, puis les pistes */
    Z.takers = (T, tr, o, life) => { const ids = new Set(o.kids.map(k => k.id)), sure = [], maybe = [];
        (life.relations || []).forEach(r => { if (ids.has(r.p) && r.type === 'tuteur') sure.push(i18n('Tuteur ou tutrice de {child} : {name}.', {child: Z.first(tr.byId.get(r.p)), name: r.oname || i18n('une personne de la famille')})); if (r.o && ids.has(r.o) && r.type === 'pupille') sure.push(i18n('Tuteur ou tutrice de {child} : {name}.', {child: Z.first(tr.byId.get(r.o)), name: T.name(tr.byId.get(r.p))})); });
        (life.placements || []).filter(x => ids.has(x.p)).forEach(x => sure.push(`${Z.first(tr.byId.get(x.p))} : ${x.label}${x.inst ? ` (${x.inst})` : ''}${x.place ? ` — ${x.place}` : ''}${x.y1 ? ` (${x.y1})` : ''}.`));
        (life.census || []).filter(c => ids.has(c.p) && c.y >= o.y && c.head && c.y - tr.byId.get(c.p).by < 25).forEach(c => sure.push(i18n('Recensement de {y} : {child} vit chez {head}{pos}.', {y: String(c.y), child: Z.first(tr.byId.get(c.p)), head: c.head, pos: c.pos ? ` (${c.pos})` : ''})));
        const ot = o.other && safe(o.other) && Z.alive(o.other, o.y) ? o.other : null;
        if (ot) { const re = Z.spouses(tr, ot).find(x => x.o.id !== o.dead.id && x.f.my && x.f.my >= o.y);
            maybe.push(T.g(ot, 'Son père, {name}, était encore en vie{re}.', 'Sa mère, {name}, était encore en vie{re}.', {name: T.name(ot), re: re ? ' ' + i18n('et s’est remarié(e) en {y} avec {spouse}', {y: String(re.f.my), spouse: T.name(re.o)}) : ''})); }
        else { const kin = [...new Set(o.kids.flatMap(k => Z.parents(tr, k).flatMap(q => Z.parents(tr, q))))].filter(q => Z.alive(q, o.y)), big = Z.sibs(tr, o.kids[0]).filter(s => !ids.has(s.id) && s.by && o.y - s.by >= 21 && Z.alive(s, o.y)), unc = [...new Set(Z.parents(tr, o.kids[0]).flatMap(q => Z.sibs(tr, q)))].filter(q => Z.alive(q, o.y) && q.by && o.y - q.by >= 21);
            if (kin.length) maybe.push(i18n('Grands-parents encore en vie : {list}.', {list: T.and(kin.map(q => T.name(q)))}));
            if (big.length) maybe.push(i18n('Frères et sœurs déjà grands : {list}.', {list: T.and(big.map(q => T.name(q)))}));
            if (unc.length) maybe.push(i18n('Oncles et tantes : {list}.', {list: T.and(unc.slice(0, 6).map(q => T.name(q)))})); }
        return {sure, maybe, both: !ot}; };
    async function renderOrphans(host, T) {
        css(); const tr = await T.tree(), life = await Z.life(T);
        const pg = Z.page(host, T, {key: 'orphelins-famille', intro: `<p class="h-l21-note">${esc(i18n('Les enfants de la famille qui ont perdu leur père ou leur mère avant d’être grands, et qui les a recueillis : ce que disent les papiers (tutelle, placement, recensement), puis les pistes à vérifier (le parent qui restait, les grands-parents, les aînés, les oncles et tantes).'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Avant l’âge de'))}</span>${H().seg('max', [['15', i18n('15 ans')], ['21', i18n('21 ans (la majorité d’autrefois)')]], '21')}</div>`,
            draw: form => { const max = Number(H().segVal(form, 'max')) || 21, list = Z.orphans(tr, max);
                if (!list.length) return {html: T.empty(i18n('Aucun orphelin trouvé'), {icon: '🕯️', hint: i18n('Il faut les dates de naissance des enfants et les dates de décès des parents.')}), blocks: [], rows: []};
                const sents = list.map(o => { const t = Z.takers(T, tr, o, life), kids = T.and(o.kids.sort((a, b) => a.by - b.by).map(k => `${T.name(k)} (${ageTxt(Math.max(0, o.y - k.by))})`));
                    return {o, t, head: T.g(o.dead, 'En {y}, à la mort de {name}, ses enfants perdent leur père : {kids}.', 'En {y}, à la mort de {name}, ses enfants perdent leur mère : {kids}.', {y: String(o.y), name: T.name(o.dead), kids})}; });
                const n = new Set(list.flatMap(o => o.kids.map(k => k.id))).size, head = i18n('{n} enfants de la famille ont perdu un parent avant {max} ans.', {n: String(n), max: String(max)});
                const html = `<p class="h-l29e-big" data-or-head>${esc(head)}</p><div class="h-l28b-cards" data-or-list>${sents.map(s => card(`<h4>${esc(s.head)}</h4>${s.t.both ? `<div class="h-l29e-tag">${esc(i18n('Orphelins de père et de mère'))}</div>` : ''}
                    ${s.t.sure.length ? `<div><b>${esc(i18n('D’après les papiers :'))}</b><ul class="h-l28b-list">${s.t.sure.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
                    ${s.t.maybe.length ? `<div><b>${esc(i18n('Pistes :'))}</b><ul class="h-l28b-list">${s.t.maybe.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${open(s.o.dead.id)}`, `data-or="${s.o.dead.id}"`)).join('')}</div>`;
                return {html, sub: head, blocks: sents.flatMap(s => [{t: 'q', s: s.head}, ...s.t.sure.map(x => ({t: 'a', s: x})), ...s.t.maybe.map(x => ({t: 'inv', s: x}))]),
                    rows: [[i18n('Année'), i18n('Parent disparu'), i18n('Enfants'), i18n('D’après les papiers :'), i18n('Pistes :')], ...sents.map(s => [String(s.o.y), T.name(s.o.dead), s.o.kids.map(k => T.name(k)).join(', '), s.t.sure.join(' '), s.t.maybe.join(' ')])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'orphelins-de-la-famille', () => i18n('Les orphelins de la famille'));
    }
    F.push({key: 'orphelins-famille', group: 'memoire', icon: '🕯️', title: 'Les orphelins de la famille', desc: 'Les enfants qui ont perdu un parent avant d’être grands, et qui les a recueillis : tutelle, placement, recensement, ou les pistes (parent remarié, grands-parents, aînés, oncles et tantes).', render: renderOrphans});
    ext.tresorRelated['orphelins-famille'] = [[i18n('🌳 Ce que dit l’arbre : orphelins et posthumes'), () => ext.lotO?.open?.('orphans')]];

    /* ═════════ 🍼 7. Les nourrices et les enfants mis en nourrice ═════════ */
    const NURSE = /nourrice|nourricier|nourrisson/;
    Z.nurses = (T, tr, life, P = {}) => { const out = [];
        (life.placements || []).filter(x => x.kind === 'nourrice').forEach(x => { const c = tr.byId.get(x.p); if (!safe(c)) return; const km = x.lat != null && x.olat != null ? X.km({lat: x.olat, lng: x.olon}, {lat: x.lat, lng: x.lon}) : null;
            out.push({kind: 'placed', p: c, y: x.y1, text: i18n('{child} est mis en nourrice{when}{where}{nurse}.', {child: T.name(c), when: x.y1 ? ' ' + T.on(null, x.y1) : '', where: x.place ? ' ' + T.at(x.place) : '', nurse: x.nurse ? ' ' + i18n('chez {name}', {name: x.nurse}) : ''}) + (km != null ? ' ' + i18n('À {km} de chez ses parents.', {km: kmTxt(km)}) : '') + (x.wage ? ' ' + i18n('Salaire : {w}.', {w: x.wage}) : '') + (x.outcome ? ` ${x.outcome}.` : '')}); });
        (life.relations || []).filter(r => r.type === 'nourrice' || r.type === 'nourrisson').forEach(r => { const p = tr.byId.get(r.p); if (!safe(p)) return;
            out.push({kind: 'rel', p, y: r.y1, text: r.type === 'nourrice' ? i18n('{child} a eu pour nourrice {name}{when}.', {child: T.name(p), name: r.oname || '?', when: r.y1 ? ` (${r.y1})` : ''}) : T.g(p, '{name} a été le nourricier de {child}{when}.', '{name} a été la nourrice de {child}{when}.', {name: T.name(p), child: r.oname || '?', when: r.y1 ? ` (${r.y1})` : ''})}); });
        tr.people.filter(p => safe(p) && p.gender === 'female' && NURSE.test(fold(p.occ))).forEach(p => out.push({kind: 'job', p, y: p.by ? p.by + 25 : null, text: i18n('{name} était nourrice : elle allaitait les enfants des autres, souvent des enfants de la ville, contre un salaire.', {name: T.name(p)})}));
        (life.census || []).filter(c => NURSE.test(fold(`${c.pos} ${c.occ}`))).forEach(c => { const p = tr.byId.get(c.p); if (safe(p)) out.push({kind: 'census', p, y: c.y, text: i18n('Recensement de {y} : {name}, « {what} »{head}.', {y: String(c.y), name: T.name(p), what: [c.pos, c.occ].filter(Boolean).join(', '), head: c.head ? ' ' + i18n('chez {name}', {name: c.head}) : ''})}); });
        // les tout-petits morts loin de chez eux : peut-être en nourrice (pas avec « Sujets délicats : enfants morts jeunes »)
        if (!P.kidsDead && !P.kids) tr.people.forEach(p => { if (!safe(p) || !p.by || !p.dy || p.dy - p.by > 2 || out.some(o => o.p.id === p.id)) return; const b = X.ll(tr, p.bplace), d = X.ll(tr, p.dplace); if (!b || !d) return; const km = X.km(b, d); if (km < 5) return;
            out.push({kind: 'maybe', p, y: p.dy, text: i18n('{name}, né à {birth}, est mort tout petit à {death}, à {km} : peut-être en nourrice.', {name: T.name(p), birth: b.name, death: d.name, km: kmTxt(km)})}); });
        return out.sort((a, b) => (a.y || 9999) - (b.y || 9999)); };
    async function renderNurses(host, T) {
        css(); const tr = await T.tree(), life = await Z.life(T), P = Z.prefs('nourrices');
        const pg = Z.page(host, T, {key: 'nourrices', intro: `<p class="h-l21-note">${esc(i18n('Jusqu’au début du XXe siècle, beaucoup d’enfants des villes étaient envoyés à la campagne chez une nourrice, souvent loin, et beaucoup n’en revenaient pas. La loi Roussel (1874) a fini par surveiller ces placements. Ici : les placements notés, les nourrices de la famille, les recensements, et les pistes.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Voir'))}</span>${H().seg('what', [['tout', i18n('Tout')], ['sur', i18n('Seulement ce qui est noté')]], 'tout')}</div>`,
            draw: form => { const all = H().segVal(form, 'what') !== 'sur', list = Z.nurses(T, tr, life, P).filter(x => all || x.kind !== 'maybe');
                if (!list.length) return {html: T.empty(i18n('Aucune nourrice ni enfant en nourrice trouvé'), {icon: '🍼', hint: i18n('Note un placement « Mis en nourrice » sur la fiche de l’enfant (bloc « Enfant placé »), ou une relation « Nourrice » dans son réseau.')}), blocks: [], rows: []};
                const ICON = {placed: '🍼', rel: '🤝', job: '👩', census: '🏠', maybe: '❔'}, head = i18n('{n} traces de nourrices dans la famille.', {n: String(list.length)});
                const html = `<p class="h-l29e-big" data-nu-head>${esc(head)}</p><div class="h-l28b-cards" data-nu-list>${list.map(x => card(`<h4>${ICON[x.kind]} ${esc(x.y ? String(x.y) : '')}</h4><div>${esc(x.text)}</div>${open(x.p.id)}`, `data-nu="${x.kind}"`)).join('')}</div>
                    <p><button type="button" class="link-button h-tr-noprint" data-h-open-list="placements_list">${esc(i18n('👶 Les enfants placés (Listes)'))}</button></p>`;
                return {html, sub: head, blocks: list.map(x => ({t: x.kind === 'maybe' ? 'inv' : 'p', s: `${ICON[x.kind]} ${x.text}`})), rows: [[i18n('Année'), i18n('Personne'), i18n('Ce qu’on sait')], ...list.map(x => [String(x.y || ''), T.name(x.p), x.text])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'nourrices', () => i18n('Les nourrices et les enfants mis en nourrice'));
    }
    F.push({key: 'nourrices', group: 'memoire', icon: '🍼', title: 'Les nourrices et les enfants mis en nourrice', desc: 'Les enfants envoyés en nourrice (où, chez qui, à combien de kilomètres), les femmes de la famille qui étaient nourrices, les recensements, et les pistes à vérifier.', render: renderNurses});

    /* ═════════ 🔨 8. L'apprentissage ═════════ */
    Z.apprentices = (T, tr, life) => { const out = [], add = (p, y, place, trade, master, from) => { if (!safe(p)) return;
            const same = out.find(o => o.p.id === p.id && (!o.y || !y || o.y === y) && (!o.place || !place || o.place === place)); // la même entrée vue deux fois (événement + réseau) : on complète
            if (same) { same.y = same.y || y; same.place = same.place || place; same.trade = same.trade || trade || ''; same.master = same.master || master || ''; return; }
            out.push({p, y, place, trade: trade || '', master: master || '', from}); };
        tr.events.filter(e => e.tag === 'APPR' && e.p).forEach(e => add(tr.byId.get(e.p), e.y, e.place, e.what, '', 'event'));
        (life.relations || []).forEach(r => { if (r.type === 'maitre_apprentissage') add(tr.byId.get(r.p), r.y1, r.place, '', r.oname, 'rel'); if (r.type === 'apprenti' && r.o) add(tr.byId.get(r.o), r.y1, r.place, '', T.name(tr.byId.get(r.p)), 'rel'); });
        (life.census || []).filter(c => /apprenti/.test(fold(`${c.occ} ${c.pos}`))).forEach(c => add(tr.byId.get(c.p), c.y, c.place, c.occ, c.employer || c.head, 'census'));
        tr.people.filter(p => /\bapprenti|compagnon/.test(fold(p.occ)) && !out.some(o => o.p.id === p.id)).forEach(p => add(p, null, null, p.occ, '', 'occ'));
        return out.map(o => { const b = Z.cradle(tr, o.p), at = X.ll(tr, o.place); return {...o, age: age(o.p, o.y), km: b && at ? X.km(b, at) : null, dir: b && at ? X.dir(X.bearing(b, at)) : '', from: b, at: at || (o.place ? {name: T.place(tr, o.place)} : null)}; })
            .sort((a, b) => (a.y || 9999) - (b.y || 9999)); };
    async function renderAppr(host, T) {
        css(); const tr = await T.tree(), life = await Z.life(T), list = Z.apprentices(T, tr, life);
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucun apprentissage noté pour l’instant'), {icon: '🔨', hint: i18n('Ajoute un événement « Apprentissage » (le métier dans le titre, le lieu), ou une relation « Maître d’apprentissage » dans le réseau de la fiche.')}); return; }
        const pg = Z.page(host, T, {key: 'apprentissage', intro: `<p class="h-l21-note">${esc(i18n('Où et à quel âge chacun a appris son métier, chez qui, le trajet depuis la maison, et les autres de la famille passés par le même métier ou la même ville : ses « compagnons ».'))}</p>`,
            controls: Z.colorSlot('ink', i18n('La couleur'), '#2a7de1'),
            draw: form => { const ink = Z.color(form, 'ink', '#2a7de1');
                const sent = o => [T.g(o.p, '{name} entre en apprentissage{when}{age}{where}.', '{name} entre en apprentissage{when}{age}{where}.', {name: T.name(o.p), when: o.y ? ' ' + T.on(null, o.y) : '', age: o.age != null ? ` (${ageTxt(o.age)})` : '', where: o.at?.name ? ' ' + T.at(o.at.name) : ''}),
                    o.trade ? i18n('Métier : {t}.', {t: o.trade}) : '', o.master ? i18n('Chez {name}.', {name: o.master}) : '', o.km != null ? (o.km < 1 ? i18n('Sans quitter son village.') : i18n('Le trajet : {km} {dir} de {from}, à pied ou en voiture à cheval.', {km: kmTxt(o.km), dir: o.dir, from: o.from.name})) : ''].filter(Boolean).join(' ');
                const mates = o => list.filter(q => q !== o && q.p.id !== o.p.id && ((q.trade && o.trade && fold(q.trade).split(/\s+/)[0] === fold(o.trade).split(/\s+/)[0]) || (q.at?.name && q.at.name === o.at?.name))).map(q => T.name(q.p));
                const pts = list.filter(o => o.at?.lat != null).flatMap(o => [{lat: o.at.lat, lng: o.at.lng, label: `${Z.first(o.p)} (${o.at.name})`, color: ink}]), map = H().mapSvg(pts, {w: 600, h: 360});
                const chart = map ? {w: 600, h: 360, inner: map.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''), label: i18n('L’apprentissage')} : null;
                const head = i18n('{n} apprentissages dans la famille.', {n: String(list.length)});
                const html = `<p class="h-l29e-big" data-ap-head>${esc(head)}</p>${Z.chartHtml(chart)}<div class="h-l28b-cards" data-ap-list>${list.map(o => { const m = [...new Set(mates(o))];
                    return card(`<h4>🔨 ${esc(T.name(o.p))}</h4><div>${esc(sent(o))}</div>${m.length ? `<div class="h-l28b-muted" data-ap-mates>${esc(i18n('Ses compagnons dans la famille : {list}.', {list: T.and(m)}))}</div>` : ''}${open(o.p.id)}`, `data-ap="${o.p.id}"`); }).join('')}</div>`;
                return {html, chart, sub: head, blocks: list.flatMap(o => { const m = [...new Set(mates(o))]; return [{t: 'p', s: sent(o)}, ...(m.length ? [{t: 'a', s: i18n('Ses compagnons dans la famille : {list}.', {list: T.and(m)})}] : [])]; }),
                    rows: [[i18n('Personne'), i18n('Année'), i18n('Âge'), i18n('Lieu'), i18n('Métier'), i18n('Maître'), i18n('Distance (km)')], ...list.map(o => [T.name(o.p), String(o.y || ''), String(o.age ?? ''), o.at?.name || '', o.trade, o.master, o.km != null ? String(Math.round(o.km)) : ''])], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'apprentissage', () => i18n('L’apprentissage'), () => Z.color(pg.form, 'ink', '#2a7de1'));
    }
    F.push({key: 'apprentissage', group: 'decouvrir', icon: '🔨', title: 'L’apprentissage', desc: 'Où et à quel âge chacun a appris son métier, chez quel maître, le trajet depuis la maison, et les « compagnons » de la famille passés par le même métier ou la même ville.', render: renderAppr});

    /* ═════════ 🧹 9. En service ═════════ */
    const SERV = /domestique|servante|serviteur|valet|\bbonne\b|cuisinier|cuisiniere|femme de chambre|gouvernante|cocher|palefrenier|garcon de ferme|fille de ferme|chambriere|laquais|majordome|maitre d.hotel|gens de maison|servant|en service/;
    Z.service = (T, tr, life) => { const m = new Map(), add = (p, x) => { if (!safe(p)) return; if (!m.has(p.id)) m.set(p.id, {p, rows: []}); m.get(p.id).rows.push(x); };
        tr.people.filter(p => SERV.test(fold(p.occ))).forEach(p => add(p, {y: null, what: p.occ, house: '', place: ''}));
        tr.events.filter(e => e.tag === 'OCCU' && e.p && SERV.test(fold(e.what))).forEach(e => add(tr.byId.get(e.p), {y: e.y, what: e.what, house: '', place: T.place(tr, e.place)}));
        (life.census || []).filter(c => SERV.test(fold(`${c.occ} ${c.pos}`))).forEach(c => add(tr.byId.get(c.p), {y: c.y, what: [c.occ, c.pos].filter(Boolean).join(', '), house: c.employer || c.head, place: T.place(tr, c.place) || c.addr, census: true}));
        (life.relations || []).forEach(r => { if (r.type === 'maitre' || r.type === 'employeur') { const p = tr.byId.get(r.p); if (safe(p) && (SERV.test(fold(p.occ)) || r.type === 'maitre')) add(p, {y: r.y1, what: r.type === 'maitre' ? i18n('domestique') : '', house: r.oname, place: T.place(tr, r.place)}); } });
        return [...m.values()].map(x => { x.rows = x.rows.filter((r, i, a) => r.y || r.house || !a.some(o => o.y)).sort((a, b) => (a.y || 0) - (b.y || 0)); return x; }).sort((a, b) => (a.p.by || 0) - (b.p.by || 0)); };
    async function renderService(host, T) {
        css(); const tr = await T.tree(), life = await Z.life(T), list = Z.service(T, tr, life);
        if (!list.length) { host.innerHTML = T.empty(i18n('Personne « en service » trouvé pour l’instant'), {icon: '🧹', hint: i18n('Les métiers comme domestique, servante, valet, cuisinière, cocher… sur les fiches ou dans les recensements apparaîtront ici.')}); return; }
        const pg = Z.page(host, T, {key: 'en-service', intro: `<p class="h-l21-note">${esc(i18n('Les domestiques de la famille : servantes, valets, cuisinières, cochers, filles et garçons de ferme. Souvent partis jeunes, logés chez leurs maîtres, ils apparaissent dans les recensements dans la maison des autres.'))}</p>`,
            controls: '',
            draw: () => { const women = list.filter(x => x.p.gender === 'female').length, ages = list.flatMap(x => x.rows.filter(r => r.y && x.p.by).map(r => r.y - x.p.by)), avg = ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null;
                const head = (list.length === 1 ? i18n('Une personne de la famille a été en service.') : i18n('{n} personnes de la famille ont été en service, dont {w} femmes.', {n: String(list.length), w: String(women)})) + (avg != null ? ' ' + i18n('Âge moyen noté : {n} ans.', {n: String(avg)}) : '');
                const line = (x, r) => [r.y ? String(r.y) : '', r.y && x.p.by ? `(${ageTxt(r.y - x.p.by)})` : '', r.what, r.house ? i18n('chez {name}', {name: r.house}) : '', r.place ? T.at(r.place) : '', r.census ? i18n('(recensement)') : ''].filter(Boolean).join(' ');
                const html = `<p class="h-l29e-big" data-sv-head>${esc(head)}</p><div class="h-l28b-cards" data-sv-list>${list.map(x => card(`<h4>🧹 ${esc(T.name(x.p))}</h4><div class="h-l28b-muted">${esc(T.life(x.p))}</div><ul class="h-l28b-list">${x.rows.map(r => `<li>${esc(line(x, r))}</li>`).join('')}</ul>${open(x.p.id)}`, `data-sv="${x.p.id}"`)).join('')}</div>`;
                return {html, sub: head, blocks: list.flatMap(x => [{t: 'q', s: `${T.name(x.p)} (${T.life(x.p)})`}, ...x.rows.map(r => ({t: 'a', s: line(x, r)}))]),
                    rows: [[i18n('Personne'), i18n('Année'), i18n('Métier'), i18n('Maison'), i18n('Lieu')], ...list.flatMap(x => x.rows.map(r => [T.name(x.p), String(r.y || ''), r.what, r.house, r.place]))], after: bindOpen(T)}; }});
        Z.acts(host, T, pg, 'en-service', () => i18n('En service'));
    }
    F.push({key: 'en-service', group: 'decouvrir', icon: '🧹', title: 'En service', desc: 'Les domestiques de la famille (servantes, valets, cuisinières, cochers…) : à quel âge, dans quelles maisons, d’après les fiches, les recensements et le réseau.', render: renderService});
    ext.tresorRelated['en-service'] = [[i18n('🏠 Les recensements (Listes)'), () => { const A = window.LCNDA_APP; A.state.listType = 'census'; A.setModule('listes'); }]];

    /* ═════════ 🔗 10. Les mariages entre cousins ═════════ */
    /** les couples apparentés → [{f, a, b, c: {anc, ga, gb, pathA, pathB}, canon, civil, F, word, disp}] */
    /** F (Wright) des enfants d'un couple : tous les chemins, implexe compris, comme 💞 Consanguinité couple par couple */
    const wright = tr => { const D = window.LCNDA_DIAGPLUS; if (!D?.inbreeding) return x => x.c.anc.length * 0.5 ** (x.c.ga + x.c.gb + 1);
        const G = D.normGraph(Object.fromEntries(tr.people.map(p => [p.id, {p: [p.father, p.mother]}]))), V = 1e11;
        return x => { G.nodes.set(V, {id: V, p: [x.a.id, x.b.id], sp: [], s: ''}); const F = D.inbreeding(G, V, {maxPaths: 3000}).F; G.nodes.delete(V); return F; }; };
    Z.cousinCouples = (T, tr) => { const wF = wright(tr); return tr.families.map(f => ({f, a: tr.byId.get(f.a), b: tr.byId.get(f.b)})).filter(x => safe(x.a) && safe(x.b)).map(x => ({...x, c: Y().common(tr, x.a.id, x.b.id)}))
        .filter(x => x.c && x.c.ga > 0 && x.c.gb > 0).map(x => { const canon = Math.max(x.c.ga, x.c.gb), civil = x.c.ga + x.c.gb;
            const disp = (tr.evBy.get('f' + x.f.id) || []).concat(...[x.a, x.b].map(p => tr.evBy.get('p' + p.id) || [])).find(e => /dispens/.test(fold(`${e.what} ${e.label}`)));
            return {...x, canon, civil, F: wF(x), word: Y().cousinWord(x.c.ga, x.c.gb), disp: disp || null}; }).sort((a, b) => (a.f.my || 9999) - (b.f.my || 9999)); };
    const pathSvg = (T, tr, x, ink) => { const W = 640, colH = 56, n = Math.max(x.c.pathA.length, x.c.pathB.length) + 1, Hh = 40 + (n + 1) * colH, xx = H().x;
        const box = (cx, cy, p, hl) => `<rect x="${cx - 110}" y="${cy - 20}" width="220" height="40" fill="${hl ? ink : '#fff'}" fill-opacity="${hl ? 0.18 : 1}" stroke="#111" stroke-width="${hl ? 2 : 1}"/><text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="12" font-weight="700">${xx(H().wrap(T.name(p), 30)[0])}</text><text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="10" fill="#555">${xx(T.life(p))}</text>`;
        let s = `<rect width="${W}" height="${Hh}" fill="#fff"/>`; const top = 36, anc = x.c.anc.filter(safe);
        s += box(W / 2, top, anc[0] || x.c.anc[0], true); if (anc[1]) s += `<text x="${W / 2}" y="${top + 34}" text-anchor="middle" font-size="11">${xx(i18n('et {name}', {name: T.name(anc[1])}))}</text>`;
        const col = (ids, end, cx) => { let prev = [W / 2, top + 20]; [...ids.map(id => tr.byId.get(id)), end].forEach((p, i) => { const cy = top + (i + 1) * colH + 12; s += `<line x1="${prev[0]}" y1="${prev[1]}" x2="${cx}" y2="${cy - 20}" stroke="#111"/>`; s += box(cx, cy, p, p === end); prev = [cx, cy + 20]; }); };
        col(x.c.pathA, x.a, 160); col(x.c.pathB, x.b, W - 160);
        const ya = top + (x.c.pathA.length + 1) * colH + 12, yb = top + (x.c.pathB.length + 1) * colH + 12;
        s += `<line x1="270" y1="${ya}" x2="${W - 270}" y2="${yb}" stroke="${ink}" stroke-width="3"/><text x="${W / 2}" y="${(ya + yb) / 2 - 6}" text-anchor="middle" font-size="16">💍</text>`;
        return {w: W, h: Hh, inner: s, label: i18n('Les mariages entre cousins')}; };
    async function renderCousins(host, T) {
        css(); const tr = await T.tree(), list = Z.cousinCouples(T, tr);
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucun mariage entre parents trouvé dans l’arbre'), {icon: '🔗', hint: i18n('Quand deux époux ont un ancêtre commun dans l’arbre, ils apparaissent ici avec leur lien de parenté.')}); return; }
        const lab = x => `${T.name(x.a)} & ${T.name(x.b)}${x.f.my ? ` (${x.f.my})` : ''}`;
        const pg = Z.page(host, T, {key: 'mariages-cousins', intro: `<p class="h-l21-note">${esc(i18n('Dans les villages, on se mariait souvent entre parents. Jusqu’au 4e degré (cousins issus d’issus de germains, comptés à la manière de l’Église ; le 3e à partir de 1918), il fallait une dispense de l’évêque, et parfois de Rome. Leurs enfants descendent alors deux fois des mêmes ancêtres : c’est un « lien double » (on dit aussi « implexe »).'))}</p>`,
            controls: `<label>${esc(i18n('Le couple'))}<select name="c">${list.map((x, i) => `<option value="${i}">${esc(lab(x))}</option>`).join('')}</select></label>${Z.colorSlot('ink', i18n('La couleur'), '#8e44ad')}`,
            draw: form => { const x = list[Number(form.elements.c.value)] || list[0], ink = Z.color(form, 'ink', '#8e44ad'), anc = x.c.anc.filter(safe);
                const ancTxt = T.and(anc.map(p => T.name(p))) || i18n('un ancêtre caché');
                const lines = [i18n('{a} et {b} sont {word} : leur ancêtre commun est {anc}.', {a: T.name(x.a), b: T.name(x.b), word: x.word, anc: ancTxt}),
                    i18n('Au compte de l’Église : parents au {n}e degré. Au compte du Code civil : au {m}e degré.', {n: String(x.canon), m: String(x.civil)}),
                    (ext.lotOCore?.dispense?.('consang', x.canon, x.civil, x.f.my)?.needed ?? x.canon <= 4) ? (x.disp ? i18n('Une dispense est notée : {what}.', {what: x.disp.what || x.disp.label}) : i18n('Il leur a fallu une dispense de consanguinité : le dossier est peut-être aux archives du diocèse.')) : i18n('Trop éloignés pour avoir besoin d’une dispense.'),
                    x.c.ga === x.c.gb ? i18n('Leurs enfants descendent deux fois de {anc} : {g} générations plus haut, ils ont {n} ancêtres au lieu de {m}.', {anc: ancTxt, g: String(x.c.ga + 1), n: String(2 ** (x.c.ga + 1) - x.c.anc.length), m: String(2 ** (x.c.ga + 1))}) : i18n('Leurs enfants descendent deux fois de {anc}, par deux chemins de longueurs différentes.', {anc: ancTxt}),
                    i18n('Leur coefficient de consanguinité : {f} (1 chance sur {n} d’avoir hérité deux fois du même gène d’un ancêtre commun).', {f: String(Math.round(x.F * 10000) / 10000), n: String(Math.round(1 / x.F))})];
                const chart = pathSvg(T, tr, x, ink);
                const html = `<p class="h-l29e-big" data-co-head>${esc(i18n('{n} couples apparentés dans l’arbre.', {n: String(list.length)}))}</p>${Z.chartHtml(chart)}<ul class="h-l28b-list" data-co-text>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
                    <table class="h-l29e-tbl" data-co-all><thead><tr><th>${esc(i18n('Le couple'))}</th><th>${esc(i18n('Lien'))}</th><th>${esc(i18n('Degré'))}</th></tr></thead><tbody>${list.map(y => `<tr><td>${esc(lab(y))}</td><td>${esc(y.word)}</td><td>${esc(String(y.canon))}</td></tr>`).join('')}</tbody></table>`;
                return {html, chart, sub: lab(x), blocks: [...lines.map(s => ({t: 'p', s})), {t: 'h', s: i18n('{n} couples apparentés dans l’arbre.', {n: String(list.length)})}, ...list.map(y => ({t: 'a', s: `${lab(y)} — ${y.word} (${y.canon})`}))],
                    rows: [[i18n('Le couple'), i18n('Année'), i18n('Lien'), i18n('Degré (Église)'), i18n('Degré (Code civil)'), i18n('Ancêtres communs')], ...list.map(y => [lab(y), String(y.f.my || ''), y.word, String(y.canon), String(y.civil), y.c.anc.filter(safe).map(p => T.name(p)).join(', ')])]}; }});
        Z.acts(host, T, pg, 'mariages-entre-cousins', () => i18n('Les mariages entre cousins'), () => Z.color(pg.form, 'ink', '#8e44ad'));
    }
    F.push({key: 'mariages-cousins', group: 'decouvrir', icon: '🔗', title: 'Les mariages entre cousins', desc: 'Les époux qui avaient un ancêtre commun : leur lien de parenté dessiné, le degré pour l’Église et pour la loi, la dispense, et le « lien double » de leurs enfants expliqué simplement.', render: renderCousins});
    ext.tresorRelated['mariages-cousins'] = [[i18n('🌳 Ce que dit l’arbre : la dispense'), () => ext.lotO?.open?.('dispense')]];
})();
