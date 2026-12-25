/**
 * ✨ Trésors — lot 29 (groupe G : les noms et les lignées). Ce qui existait est repris, pas refait : le dessin des pages A4
 * (ext.L21 : H.creation, H.a4, H.face, H.mapSvg, H.print…), l'arbre des ancêtres numérotés (ext.L26.tree), le nom du lien de parenté
 * (ext.L25.kinTerm, « 🧬 Devine le lien »), les photos de famille montrables et leur recadrage (ext.L21t.photos / crop), le sens des
 * noms de famille déjà gardé par 🌾 Son terroir (Wiktionnaire) ; ce qui manque est lu par lib/tresors_lot29g.php (autres noms
 * notés sur les fiches, graphies, régions et pays des lieux, signatures repérées dans les actes).
 * Ici : 📚 Le livre des noms de la famille, 🧩 Mes origines en parts (calcul sur l'arbre, pas un test ADN), 👩 Les femmes de la
 * lignée, 🔢 Le nombre de tes cousins, 🔗 L'affiche de notre lien, 🏷 Les prénoms d'usage, 🪪 La carte d'identité d'une branche,
 * 🏡 Le berceau du nom, 👀 Les ressemblances (c'est toi qui choisis les photos : rien ne cherche les visages).
 * Règles : ni vivants ni fiches confidentielles nommés dans ce qui s'imprime ou s'exporte (H.safe) — une personne d'aujourd'hui est
 * comptée, jamais nommée, sauf par le nom qu'on tape soi-même ; consultation : lecture seule ; réglages sous
 * « genealogie-tresors-lot29g » (réglages enregistrés) ; les noms tapés et les ressemblances notées restent sur cet ordinateur
 * (« genealogie-tresors-lot29g-donnees », hors des réglages enregistrés) ; couleurs : UI.colorField.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, Y = () => ext.L26, A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const LNG = () => window.LCNDA_I18N?.lang || 'fr';
    const pct = v => `${(Math.round(v * 1000) / 10).toLocaleString(LNG() === 'fr' ? 'fr-FR' : (window.LCNDA_I18N?.locale?.() || 'en'))} %`;

    /* ═════════ Les aides du groupe (ext.L29g) ═════════ */
    const STYLE = `.h-l29g-list{margin:0 0 14px;padding-left:22px;min-width:0;overflow-wrap:anywhere;grid-column:1/-1}
.h-l29g-list>li{margin:0 0 10px}
.h-l29g-cards{list-style:none;padding:0;margin:0 0 14px;display:grid;gap:10px;grid-column:1/-1;min-width:0}
.h-l29g-cards>li{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;min-width:0;overflow-wrap:anywhere;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l29g-cards small,.h-l29g-muted{color:var(--muted,#555)}
.h-l29g-tbl{width:100%;border-collapse:collapse;margin:0 0 14px;grid-column:1/-1;table-layout:fixed}
.h-l29g-tbl th,.h-l29g-tbl td{border:1px solid var(--ink,#111);padding:4px 6px;text-align:left;overflow-wrap:anywhere;vertical-align:top}
.h-l29g-tbl td.n,.h-l29g-tbl th.n{text-align:right;width:22%}
.h-l29g-bar{display:block;height:8px;background:var(--l29g-c,#1f4e9a);margin-top:3px;max-width:100%}
.h-l29g-sig{display:block;max-width:100%;height:auto;max-height:60px;border:1px solid var(--ink,#111);background:#fff;margin-top:6px}
.h-l29g-pairs{display:grid;gap:14px;grid-column:1/-1;min-width:0}
.h-l29g-pair{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0}
.h-l29g-pair .h-l29g-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0}
.h-l29g-pair figure{margin:0;min-width:0}
.h-l29g-pair img{display:block;width:100%;aspect-ratio:30/38;object-fit:cover;border:2px solid #111;background:#eee}
.h-l29g-pair figcaption{font-size:13px;overflow-wrap:anywhere;margin-top:4px}
.h-l29g-pair p{margin:8px 0 0;font-weight:700;overflow-wrap:anywhere}
.h-l29g-row{display:flex;flex-wrap:wrap;gap:8px;align-items:end;min-width:0}
.h-l29g-row>label{display:grid;gap:5px;min-width:0;max-width:100%}
.h-l29g-row select,.h-l29g-row input{max-width:100%}
.h-l29g-big{font-size:clamp(20px,5vw,30px);font-weight:700;margin:0 0 6px;overflow-wrap:anywhere}`;
    const css = () => { H().injectCss(); ext.L24?.css?.(); Y()?.css?.(); if (document.getElementById('h-l29g-css')) return; const st = document.createElement('style'); st.id = 'h-l29g-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const G = ext.L29g = Object.assign(ext.L29g || {}, {css, N, esc, i18n});
    G.kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    G.ro = () => H().ro() || G.kiosk();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot29g », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot29g';
    G.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    G.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    /** ce qu'on tape soi-même (des noms, des ressemblances) : sur cet ordinateur seulement, jamais dans les réglages enregistrés */
    const D_KEY = 'genealogie-tresors-lot29g-donnees';
    G.data = k => { try { const o = JSON.parse(localStorage.getItem(D_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    G.setData = (k, v) => { try { const o = JSON.parse(localStorage.getItem(D_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(D_KEY, JSON.stringify(o)); } catch (_) {} };
    G.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l29g-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    G.color = (form, name, def) => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés, et les garde à chaque changement (jamais les champs data-nosave) */
    G.setup = (form, key) => {
        const saved = G.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l29g-color]').forEach(sl => { const n = sl.dataset.l29gColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); G.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l29g); form._l29g = setTimeout(save, 400); });
        return saved;
    };
    /** des exports en plus dans ⤓ Télécharger (le menu de H.creation) */
    G.extra = (host, T, c, extra) => { const name = e => `${H().slug(c.last?.name || c.last?.title || 'tresor')}${e}`;
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages?.length) H().print(c.last.title || '', c.last.printPages || c.last.pages, !!c.last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (c.last?.pages?.[0] ? H().inline(c.last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (c.last?.pages?.[0] ? T.svgPng(await H().inline(c.last.pages[0]), 2400) : null)}, ...extra],
            media: G.ro() ? null : true}); };
    /** le menu des personnes : à l'écran, toutes celles qu'on peut montrer ici (une personne d'aujourd'hui n'est jamais nommée sur ce qui s'imprime) */
    G.local = p => !!p && !p.priv && !p.mem;
    G.start = (T, tr) => { const s = T.start(tr); return G.kiosk() || !G.local(s) ? H().startSafe(T, tr) : s; };
    G.whoSel = (T, tr, cur, label, name = 'who', list = null) => `<label>${esc(label)}<select name="${name}">${H().personOptions(T, (list || tr.people).filter(G.kiosk() ? H().safe : G.local), cur)}</select></label>`;
    G.who = (form, tr, def, name = 'who') => tr.byId.get(Number(form.elements[name]?.value)) || def;
    /** ce qu'on écrit d'une personne sur ce qui s'imprime : son nom si on peut la montrer, sinon « Une personne d'aujourd'hui » */
    G.shown = (T, p) => (H().safe(p) ? T.name(p) : i18n('Une personne d’aujourd’hui'));
    G.empty = (T, icon) => T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon});
    /** ce que lit lib/tresors_lot29g.php (gardé un moment) */
    let namesP = null, namesAt = 0;
    G.names = (T, fresh = false) => { if (!namesP || fresh || Date.now() - namesAt > 30000) { namesAt = Date.now(); namesP = T.api('tresor29g', {what: 'names'}).catch(() => ({})).then(d => ({variants: d?.variants || [], phon: d?.phon || {}, spell: d?.spell || {}, meaning: d?.meaning || {}, places: d?.places || {}, signatures: d?.signatures || []})); } return namesP; };
    window.addEventListener('lcnda:data-changed', () => { namesP = null; });
    G.fold = s => H().fold(s).replace(/[^a-z]/g, '');
    const uniq = list => [...new Map(list.filter(Boolean).map(p => [p.id, p])).values()];
    const top = (map, n) => [...map].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'fr')).slice(0, n);
    const firstOf = p => String(p?.first || '').trim().split(/\s+/)[0] || '';
    /** un petit plan des lieux posé dans une page A4 (H.mapSvg, sans fond de carte) */
    G.mapIn = (pts, x, y, w, h) => { const s = H().mapSvg(pts, {w: 600, h: Math.round(600 * h / w)}); return s ? s.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `) : ''; };
    G.pts = (tr, counts, color) => [...counts].map(([id, n]) => { const pl = tr.places[id]; return pl && Number.isFinite(pl.lat) && Number.isFinite(pl.lng) ? {lat: pl.lat, lng: pl.lng, label: `${pl.name} (${n})`, color} : null; }).filter(Boolean).slice(0, 14);
    /** une zone d'image recadrée (x, y, w, h en %) → {url, w, h} (data: : reste dans les fichiers téléchargés) */
    const crops = new Map();
    G.cropBox = (src, box, maxW = 600) => { const k = `${src}|${box.x}|${box.y}|${box.w}|${box.h}`; if (!crops.has(k)) crops.set(k, new Promise(res => { const img = new Image(); img.onload = () => {
        const iw = img.naturalWidth, ih = img.naturalHeight, sx = box.x / 100 * iw, sy = box.y / 100 * ih, sw = Math.max(1, box.w / 100 * iw), sh = Math.max(1, box.h / 100 * ih), k2 = Math.min(1, maxW / sw), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(sw * k2)); c.height = Math.max(1, Math.round(sh * k2)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        try { g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height); res({url: c.toDataURL('image/png'), w: c.width, h: c.height}); } catch (_) { res(null); } }; img.onerror = () => res(null); img.src = src; })); return crops.get(k); };
    /** les noms de famille : {key, name, bearers, years, places, variants, try, meaning} (les fiches qu'on peut montrer seulement) */
    G.surnames = (T, tr, D, ids = null) => {
        const by = new Map(), pick = ids ? new Set(ids) : null;
        tr.people.filter(p => H().safe(p) && String(p.last || '').trim()).forEach(p => { const k = G.fold(p.last); if (!k) return; if (!by.has(k)) by.set(k, {key: k, spell: new Map(), bearers: [], places: new Map(), years: [], inSet: false}); const o = by.get(k);
            o.spell.set(p.last.trim(), (o.spell.get(p.last.trim()) || 0) + 1); o.bearers.push(p); if (!pick || pick.has(p.id)) o.inSet = true;
            [p.by, p.dy].filter(Boolean).forEach(y => o.years.push(y)); [p.bplace, p.dplace].filter(Boolean).forEach(id => o.places.set(id, (o.places.get(id) || 0) + 1)); });
        const vBy = new Map(); D.variants.forEach(v => { if (!vBy.has(v.p)) vBy.set(v.p, []); vBy.get(v.p).push(v); });
        const phon = D.phon || {}, byPhon = new Map(); Object.entries(phon).forEach(([n, key]) => { if (!key) return; if (!byPhon.has(key)) byPhon.set(key, new Set()); byPhon.get(key).add(n); });
        return [...by.values()].filter(o => o.inSet).map(o => {
            const name = top(o.spell, 1)[0][0], seen = new Set([o.key]), variants = [];
            const add = n => { const k = G.fold(n); if (!k || seen.has(k)) return; seen.add(k); variants.push(n); };
            [...o.spell.keys()].forEach(add); o.bearers.forEach(p => (vBy.get(p.id) || []).forEach(v => v.last && add(v.last)));
            [...o.spell.keys()].forEach(n => (byPhon.get(phon[n]) || []).forEach(add));
            const tries = [...new Set([...o.spell.keys()].flatMap(n => D.spell[n] || []))].filter(n => !seen.has(G.fold(n))).slice(0, 8);
            const meaning = [...o.spell.keys()].map(n => D.meaning[n]).find(Boolean) || null;
            const ys = o.years.sort((a, b) => a - b);
            return {key: o.key, name, bearers: o.bearers.sort((a, b) => (a.by || 9999) - (b.by || 9999)), from: ys[0] || null, to: ys[ys.length - 1] || null, places: o.places, variants, tries, meaning};
        });
    };

    /* ═════════ 📚 18. Le livre des noms de la famille ═════════ */
    async function renderNamesBook(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = G.start(T, tr), D = await G.names(T);
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = G.empty(T, '📚'); return; }
        const kiosk = G.kiosk();
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Chaque nom de famille de l’arbre, le tien et ceux que les mariages ont apportés : d’où il vient (quand son sens est connu), où ses porteurs sont nés et morts, combien ils sont, de quand à quand, et les autres façons de l’écrire, à essayer dans les tables et les registres.'))}</p>`,
            controls: `${G.whoSel(T, tr, st.id, i18n('L’ascendance de'))}
                <div><span class="pk-lab">${esc(i18n('Quels noms'))}</span>${H().seg('set', [['asc', i18n('Les noms de l’ascendance')], ['all', i18n('Tous les noms de l’arbre')]], 'asc')}</div>
                <div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('sort', [['gen', i18n('Du plus proche au plus lointain')], ['n', i18n('Les plus portés d’abord')], ['abc', i18n('Par ordre alphabétique')]], 'gen')}</div>
                <label class="checkbox-line"><input type="checkbox" name="map" checked> ${esc(i18n('Le plan des lieux'))}</label>
                ${G.colorSlot('accent', i18n('La couleur'), '#7a3e12')}`,
            draw: form => {
                const root = G.who(form, tr, st), set = H().segVal(form, 'set') || 'asc', sort = H().segVal(form, 'sort') || 'gen', accent = G.color(form, 'accent', '#7a3e12'), withMap = form.elements.map.checked;
                const anc = new Map(T.ancestors(tr, root.id, 14).map(a => [a.id, a.gen])); if (H().safe(root)) anc.set(root.id, 0);
                let list = G.surnames(T, tr, D, set === 'asc' ? [...anc.keys()] : null).map(o => { const inl = o.bearers.filter(p => anc.has(p.id)).sort((a, b) => anc.get(a.id) - anc.get(b.id)); return {...o, entry: inl[0] || null, gen: inl[0] ? anc.get(inl[0].id) : 99}; });
                if (!list.length) return {empty: T.empty(i18n('Aucun nom de famille parmi les ancêtres disparus de cette personne.'), {icon: '📚'})};
                list.sort(sort === 'n' ? (a, b) => b.bearers.length - a.bearers.length || a.name.localeCompare(b.name, 'fr') : sort === 'abc' ? (a, b) => a.name.localeCompare(b.name, 'fr') : (a, b) => a.gen - b.gen || b.bearers.length - a.bearers.length);
                list = list.slice(0, 120);
                const r = H().r, x = H().x, pages = [];
                let cover = `<rect x="14" y="14" width="182" height="269" fill="none" stroke="${accent}" stroke-width="1.4"/><text x="105" y="80" text-anchor="middle" font-size="16" font-weight="700" fill="${accent}" font-family="Georgia,serif">${x(i18n('Le livre des noms'))}</text><text x="105" y="94" text-anchor="middle" font-size="7" font-family="Georgia,serif">${x(i18n('de la famille'))}</text>`;
                cover += H().lines(105, 130, H().wrap(list.map(o => o.name.toLocaleUpperCase('fr')).join(' · '), 52).slice(0, 18), 5, 1.6, 'text-anchor="middle" font-family="Georgia,serif"');
                pages.push(H().a4(cover));
                list.forEach(o => {
                    let s = `<rect x="0" y="0" width="210" height="34" fill="${accent}"/><text x="16" y="23" font-size="15" font-weight="700" fill="#fff" font-family="Georgia,serif">${x(o.name.toLocaleUpperCase('fr'))}</text>`, y = 46;
                    const line = (t, size = 4.2, attrs = '') => { const l = H().wrap(t, Math.floor(178 / (size * 0.5))).slice(0, 6); s += H().lines(16, r(y), l, size, 1.35, attrs); y += l.length * size * 1.35 + 2.5; };
                    line(i18n('{n} porteurs du nom dans l’arbre, de {from} à {to}', {n: String(o.bearers.length), from: String(o.from || '?'), to: String(o.to || '?')}), 4.6, 'font-weight="700"');
                    if (o.entry && o.gen > 0) line(i18n('Il entre dans la lignée avec {name} ({life}), à la génération {g}.', {name: T.name(o.entry), life: T.life(o.entry), g: String(o.gen)}));
                    line(o.meaning?.text ? i18n('D’où vient le nom : {text}', {text: o.meaning.text.slice(0, 420)}) : i18n('D’où vient le nom : pas encore cherché (🌾 Son terroir ou le bouton « Chercher le sens »).'), 4, 'fill="#333"');
                    if (o.meaning?.text) line(i18n('Source : Wiktionnaire (CC BY-SA 4.0)'), 3, 'fill="#666"');
                    if (o.variants.length) line(i18n('Écrit aussi : {list}', {list: o.variants.join(', ')}));
                    if (o.tries.length) line(i18n('À essayer dans les tables : {list}', {list: o.tries.join(', ')}), 3.8, 'fill="#333"');
                    const pl = top(o.places, 6).map(([id, n]) => `${T.place(tr, id)} (${n})`);
                    if (pl.length) line(i18n('Les lieux : {list}', {list: pl.join(', ')}));
                    const pts = withMap ? G.pts(tr, o.places, accent) : []; if (pts.length) { s += G.mapIn(pts, 16, r(y), 178, 80); y += 86; }
                    s += `<text x="16" y="${r(y + 4)}" font-size="4.6" font-weight="700" fill="${accent}">${x(i18n('Les porteurs'))}</text>`; y += 10;
                    o.bearers.slice(0, Math.max(4, Math.floor((285 - y) / 5.6))).forEach(p => { s += `<text x="20" y="${r(y)}" font-size="3.9">${x(`${T.name(p)}  ${T.life(p)}`)}</text>`; y += 5.6; });
                    pages.push(H().a4(s));
                });
                return {pages, title: i18n('Le livre des noms de la famille'), name: 'livre-des-noms', list};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ol class="h-l29g-list" data-ln-list>${res.list.map(o => `<li data-ln="${esc(o.key)}"><b>${esc(o.name.toLocaleUpperCase('fr'))}</b> · ${esc(i18n('{n} porteurs du nom dans l’arbre, de {from} à {to}', {n: String(o.bearers.length), from: String(o.from || '?'), to: String(o.to || '?')}))}
                ${o.variants.length ? `<br><small>${esc(i18n('Écrit aussi : {list}', {list: o.variants.join(', ')}))}</small>` : ''}
                ${o.meaning?.text ? `<br><small>${esc(o.meaning.text.slice(0, 220))}${o.meaning.text.length > 220 ? '…' : ''}</small> ${o.meaning.url ? H().src(o.meaning.url, i18n('Wiktionnaire')) : ''}` : kiosk || !o.bearers[0] ? '' : ` <button type="button" class="button small secondary" data-ln-fetch="${o.bearers[0].id}">${esc(i18n('🔤 Chercher le sens (Wiktionnaire, en ligne)'))}</button>`}</li>`).join('')}</ol>`)});
        G.setup(c.form, 'livre-noms');
        (host.querySelector('[data-l21-out]') || host).addEventListener('click', async e => { const b = e.target.closest('[data-ln-fetch]'); if (!b || G.kiosk()) return; b.disabled = true;
            try { const r = await T.api('tr_nom', {id: Number(b.dataset.lnFetch)}); if (!r?.nom?.text) T.toast(i18n('Le Wiktionnaire ne dit rien de ce nom.'), 'info'); } catch (err) { T.toast(String(err.message || err), 'error'); }
            await G.names(T, true).then(d => Object.assign(D, d)); c.redraw(); });
        G.extra(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'livre-des-noms.csv', make: () => Y().csv([[i18n('Nom', {ctx: 'surname'}), i18n('Porteurs'), i18n('De'), i18n('À'), i18n('Écrit aussi'), i18n('Lieux'), i18n('Sens du nom')], ...(c.last?.list || []).map(o => [o.name, o.bearers.length, o.from || '', o.to || '', o.variants.join(', '), top(o.places, 6).map(([id, n]) => `${T.place(tr, id)} (${n})`).join(', '), o.meaning?.text || ''])])}]);
    }
    F.push({key: 'livre-noms', group: 'decouvrir', icon: '📚', title: 'Le livre des noms de la famille', desc: 'Chaque nom de famille de l’ascendance, le tien et ceux des mariages : son sens quand il est connu, ses porteurs, ses lieux sur un plan, de quand à quand, et ses autres façons de l’écrire.', render: renderNamesBook});
    ext.tresorRelated['livre-noms'] = [[i18n('🏡 Le berceau du nom'), () => ext.tresors.open('berceau-nom')], [i18n('👯 Jumeaux, homonymes et prénoms en double'), () => ext.tresors.open('homonymes')]];

    /* ═════════ 🧩 19. Mes origines en parts ═════════ */
    const UNKNOWN = '\u0000?';
    /** la part de chaque lieu dans l'ascendance : chaque parent compte pour la moitié, sur gens générations ; un parent inconnu → « on ne sait pas » */
    G.shares = (tr, root, gens, keyOf) => {
        const all = new Map(), side = [new Map(), new Map()], reached = new Set();
        const add = (k, w, sd) => { all.set(k, (all.get(k) || 0) + w); if (sd != null) side[sd].set(k, (side[sd].get(k) || 0) + w); };
        const walk = (p, w, g, sd) => { if (g) reached.add(p.id); const par = [p.father, p.mother];
            if (g < gens && par.some(Boolean)) { par.forEach((id, i) => { const q = id ? tr.byId.get(id) : null; if (q) walk(q, w / 2, g + 1, g ? sd : i); else add(UNKNOWN, w / 2, g ? sd : i); }); return; }
            add(keyOf(p) || UNKNOWN, w, sd); };
        walk(root, 1, 0, null);
        return {all, father: side[0], mother: side[1], reached: reached.size};
    };
    G.placeKey = (tr, D, level) => p => { if (!H().safe(p)) return ''; const id = p.bplace || p.dplace; if (!id) return ''; const pl = tr.places[id], ex = D.places[id] || {};
        if (level === 'village') return pl?.name || ''; if (level === 'dep') return pl?.county || ''; if (level === 'country') return ex.country || ''; return ex.state || pl?.county || ''; };
    async function renderShares(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = G.start(T, tr), D = await G.names(T);
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = G.empty(T, '🧩'); return; }
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('D’où vient ta famille, en parts : chaque parent compte pour la moitié, chaque grand-parent pour un quart, et ainsi de suite. On prend le lieu de naissance du plus lointain ancêtre connu de chaque branche. C’est un calcul sur l’arbre, pas un test ADN : l’ADN réellement reçu de chaque ancêtre varie beaucoup.'))}</p>`,
            controls: `${G.whoSel(T, tr, st.id, i18n('Les origines de'))}
                <div><span class="pk-lab">${esc(i18n('Le découpage'))}</span>${H().seg('level', [['region', i18n('Les régions')], ['dep', i18n('Les départements')], ['village', i18n('Les villages')], ['country', i18n('Les pays')]], 'region')}</div>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['4', '4'], ['6', '6'], ['8', '8'], ['10', '10']], '8')}</div>
                <label class="checkbox-line"><input type="checkbox" name="unk" checked> ${esc(i18n('Montrer la part inconnue'))}</label>
                ${G.colorSlot('accent', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => {
                const root = G.who(form, tr, st), level = H().segVal(form, 'level') || 'region', gens = Number(H().segVal(form, 'gens')) || 8, accent = G.color(form, 'accent', '#1f4e9a'), unk = form.elements.unk.checked;
                const S = G.shares(tr, root, gens, G.placeKey(tr, D, level));
                let rows = [...S.all].map(([k, v]) => ({k, v, f: S.father.get(k) || 0, m: S.mother.get(k) || 0})).sort((a, b) => (a.k === UNKNOWN) - (b.k === UNKNOWN) || b.v - a.v);
                if (!unk) { const known = rows.filter(o => o.k !== UNKNOWN), tot = known.reduce((s, o) => s + o.v, 0) || 1; rows = known.map(o => ({...o, v: o.v / tot, f: o.f / tot, m: o.m / tot})); }
                if (!rows.some(o => o.k !== UNKNOWN)) return {empty: T.empty(i18n('Aucun lieu de naissance connu chez les ancêtres de cette personne avec ce découpage.'), {icon: '🧩'})};
                const label = k => (k === UNKNOWN ? i18n('On ne sait pas encore') : k), r = H().r, x = H().x;
                const title = H().safe(root) ? i18n('Les origines de {name}', {name: T.name(root)}) : i18n('Mes origines en parts');
                let s = `<text x="105" y="22" text-anchor="middle" font-size="10" font-weight="700" fill="${accent}">${x(H().wrap(title, 44)[0])}</text><text x="105" y="31" text-anchor="middle" font-size="4">${x(i18n('D’après l’arbre, sur {n} générations ({a} ancêtres connus) — pas un test ADN', {n: String(gens), a: String(S.reached)}))}</text>`;
                // la bande des parts
                let bx = 15; rows.forEach((o, i) => { const w = o.v * 180; s += `<rect x="${r(bx)}" y="38" width="${r(w)}" height="12" fill="${o.k === UNKNOWN ? '#bbb' : G.tint(accent, i)}" stroke="#111" stroke-width="0.25"/>`; bx += w; });
                const shown = rows.slice(0, 22); let y = 62;
                s += `<text x="15" y="${y}" font-size="3.6" font-weight="700">${x(i18n('Le lieu'))}</text><text x="120" y="${y}" font-size="3.6" font-weight="700" text-anchor="end">${x(i18n('Part'))}</text><text x="150" y="${y}" font-size="3.6" font-weight="700" text-anchor="end">${x(i18n('Côté du père'))}</text><text x="190" y="${y}" font-size="3.6" font-weight="700" text-anchor="end">${x(i18n('Côté de la mère'))}</text>`; y += 6;
                shown.forEach((o, i) => { s += `<rect x="15" y="${r(y - 3.2)}" width="4" height="4" fill="${o.k === UNKNOWN ? '#bbb' : G.tint(accent, i)}" stroke="#111" stroke-width="0.2"/><text x="21" y="${r(y)}" font-size="4">${x(H().wrap(label(o.k), 40)[0])}</text>
                    <text x="120" y="${r(y)}" font-size="4" font-weight="700" text-anchor="end">${x(pct(o.v))}</text><text x="150" y="${r(y)}" font-size="3.6" text-anchor="end">${x(pct(o.f))}</text><text x="190" y="${r(y)}" font-size="3.6" text-anchor="end">${x(pct(o.m))}</text>
                    <rect x="21" y="${r(y + 1.2)}" width="${r(o.v * 99)}" height="1.6" fill="${o.k === UNKNOWN ? '#bbb' : accent}"/>`; y += 9.5; });
                if (rows.length > shown.length) s += `<text x="15" y="${r(y)}" font-size="3.4" fill="#555">${x(i18n('… et {n} autres lieux', {n: String(rows.length - shown.length)}))}</text>`;
                s += H().lines(15, 280, H().wrap(i18n('Chaque parent compte pour la moitié : la part d’un ancêtre de la 5e génération est de 1/32 (3,1 %). Un parent inconnu laisse sa part « On ne sait pas encore ».'), 110), 3.2, 1.3, 'fill="#555"');
                return {pages: [H().a4(s)], title, name: 'mes-origines-en-parts', rows, label, reached: S.reached, accent};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<table class="h-l29g-tbl" data-op-list style="--l29g-c:${esc(res.accent)}"><thead><tr><th>${esc(i18n('Le lieu'))}</th><th class="n">${esc(i18n('Part'))}</th><th class="n">${esc(i18n('Côté du père'))}</th><th class="n">${esc(i18n('Côté de la mère'))}</th></tr></thead>
                <tbody>${res.rows.map(o => `<tr><td>${esc(res.label(o.k))}<span class="h-l29g-bar" style="width:${Math.round(o.v * 100)}%"></span></td><td class="n"><b>${esc(pct(o.v))}</b></td><td class="n">${esc(pct(o.f))}</td><td class="n">${esc(pct(o.m))}</td></tr>`).join('')}</tbody></table>`)});
        G.setup(c.form, 'origines-parts');
        G.extra(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'mes-origines-en-parts.csv', make: () => Y().csv([[i18n('Le lieu'), i18n('Part'), i18n('Côté du père'), i18n('Côté de la mère')], ...(c.last?.rows || []).map(o => [c.last.label(o.k), pct(o.v), pct(o.f), pct(o.m)])])}]);
    }
    /** une teinte par rang (la couleur choisie, puis des voisines) */
    G.tint = (hex, i) => { const n = parseInt(hex.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255], k = [0, 0.35, 0.6, -0.3, 0.8, 0.15, 0.45, 0.7][i % 8], m = v => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
        const rot = i % 3 === 1 ? [rgb[1], rgb[2], rgb[0]] : i % 3 === 2 ? [rgb[2], rgb[0], rgb[1]] : rgb; return '#' + rot.map(m).map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); };
    F.push({key: 'origines-parts', group: 'lieux', icon: '🧩', title: 'Mes origines en parts', desc: 'La part de chaque région, département, village ou pays dans ton ascendance : chaque parent compte pour moitié, côté du père et côté de la mère. Un calcul sur l’arbre, pas un test ADN.', render: renderShares});
    ext.tresorRelated['origines-parts'] = [[i18n('📍 L’affiche « Nous venons de… »'), () => ext.tresors.open('affiche-origines')], [i18n('🧭 La boussole des origines'), () => ext.tresors.open('boussole-origines')], [i18n('🌐 Les pays de la famille'), () => ext.tresors.open('pays-famille')]];

    /* ═════════ 👩 20. Les femmes de la lignée ═════════ */
    /** les femmes de l'ascendance (ou de mère en mère), avec leur nom de jeune fille, leurs noms d'épouse, leurs métiers, leurs enfants */
    G.women = (T, tr, D, root, set, gens) => {
        let list; if (set === 'meres') { list = []; let p = tr.byId.get(root.mother); let g = 1; while (p && g <= gens) { list.push({p, gen: g}); p = tr.byId.get(p.mother); g++; } }
        else list = Y().tree(T, tr, root, gens).filter(a => a.gen > 0 && a.p.gender === 'female').sort((a, b) => a.gen - b.gen || a.sosa - b.sosa);
        const vBy = new Map(); D.variants.forEach(v => { if (!vBy.has(v.p)) vBy.set(v.p, []); vBy.get(v.p).push(v); });
        const sBy = new Map(); D.signatures.forEach(s => { if (!sBy.has(s.p)) sBy.set(s.p, []); sBy.get(s.p).push(s); });
        return list.filter(a => H().safe(a.p)).map(({p, gen}) => {
            const spouses = (tr.fams.get(p.id) || []).map(f => ({f, o: tr.byId.get(f.a === p.id ? f.b : f.a)})).filter(x => x.o);
            const married = [...new Set([...spouses.map(x => x.o.last).filter(Boolean), ...(vBy.get(p.id) || []).filter(v => v.last && G.fold(v.last) !== G.fold(p.last)).map(v => v.last)])];
            const jobs = [...new Set([p.occ, ...(tr.evBy.get('p' + p.id) || []).filter(e => e.tag === 'OCCU' && e.what).map(e => e.what)].filter(Boolean).map(s => s.trim()))].slice(0, 4);
            const kids = uniq((tr.kids.get(p.id) || []).map(id => tr.byId.get(id))), kb = kids.map(k => k.by).filter(Boolean).sort((a, b) => a - b);
            const wed = spouses.map(x => x.f.my).filter(Boolean).sort((a, b) => a - b)[0];
            return {p, gen, maiden: p.last || '', married, jobs, kids: kids.length, first: kb.length && p.by ? kb[0] - p.by : null, wedAge: wed && p.by ? wed - p.by : null, sigs: (sBy.get(p.id) || []).slice(0, 2)};
        });
    };
    G.womanLines = (T, tr, w) => { const p = w.p, out = [];
        out.push(i18n('Née {last}', {last: w.maiden || '?'}) + (w.married.length ? ' · ' + i18n('épouse {list}', {list: w.married.join(', ')}) : ''));
        if (p.by) out.push(i18n('Née {when}{where}', {when: T.on(p.bd, p.by), where: p.bplace ? ' ' + T.at(T.place(tr, p.bplace)) : ''}));
        out.push(w.jobs.length ? i18n('Métier : {list}', {list: w.jobs.join(', ')}) : i18n('Métier : rien de noté (dans les actes, cherche « sans profession », « ménagère », « couturière »…)'));
        if (w.wedAge != null) out.push(i18n('Mariée à {n} ans', {n: String(w.wedAge)}));
        if (w.kids) out.push(w.first != null ? i18n('{n} enfant(s), le premier à {a} ans', {n: String(w.kids), a: String(w.first)}) : i18n('{n} enfant(s)', {n: String(w.kids)}));
        if (p.dy) { const a = T.ageAt(p, p.dd, p.dy); out.push(i18n('Morte {when}{age}', {when: T.on(p.dd, p.dy), age: a != null ? i18n(', à {n} ans', {n: String(a)}) : ''})); }
        return out; };
    async function renderWomen(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = G.start(T, tr), D = await G.names(T);
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = G.empty(T, '👩'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les femmes de la lignée, souvent oubliées des arbres : leur nom de jeune fille, leurs noms d’épouse, leurs métiers, l’âge du mariage et du premier enfant, et leur signature quand elle a été repérée dans un acte (✍️ dans la visionneuse des médias).'))}</p>`,
            controls: `${G.whoSel(T, tr, st.id, i18n('L’ascendance de'))}
                <div><span class="pk-lab">${esc(i18n('Quelles femmes'))}</span>${H().seg('set', [['toutes', i18n('Toutes les femmes de l’ascendance')], ['meres', i18n('De mère en mère')]], 'toutes')}</div>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['8', '8']], '4')}</div>
                <label class="checkbox-line"><input type="checkbox" name="sig" checked> ${esc(i18n('Les signatures'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Le portrait'))}</label>
                ${G.colorSlot('accent', i18n('La couleur'), '#8a1c5b')}`,
            draw: async form => {
                const root = G.who(form, tr, st), set = H().segVal(form, 'set') || 'toutes', gens = Number(H().segVal(form, 'gens')) || 4, accent = G.color(form, 'accent', '#8a1c5b'), withSig = form.elements.sig.checked, faces = form.elements.faces.checked;
                const list = G.women(T, tr, D, root, set, gens);
                if (!list.length) return {empty: T.empty(i18n('Aucune femme disparue dans l’ascendance de cette personne.'), {icon: '👩'})};
                for (const w of list) w.crops = withSig ? (await Promise.all(w.sigs.map(s => G.cropBox(`media/${encodeURIComponent(s.filename)}`, s)))).filter(Boolean) : [];
                const r = H().r, x = H().x, pages = [], per = 3, Hc = 86;
                const sum = {n: list.length, jobs: list.filter(w => w.jobs.length).length, sigs: list.filter(w => w.sigs.length).length};
                for (let i = 0; i < list.length; i += per) {
                    let s = i ? '' : `<text x="105" y="16" text-anchor="middle" font-size="9" font-weight="700" fill="${accent}" font-family="Georgia,serif">${x(i18n('Les femmes de la lignée'))}</text><text x="105" y="23" text-anchor="middle" font-size="3.8">${x(i18n('{n} femmes · {j} avec un métier noté · {s} avec une signature', {n: String(sum.n), j: String(sum.jobs), s: String(sum.sigs)}))}</text>`;
                    list.slice(i, i + per).forEach((w, k) => { const y0 = 28 + k * (Hc + 4), tx = faces ? 62 : 22;
                        s += `<rect x="12" y="${y0}" width="186" height="${Hc}" fill="#fff" stroke="${accent}" stroke-width="0.6"/><rect x="12" y="${y0}" width="3" height="${Hc}" fill="${accent}"/>`;
                        if (faces) s += H().face(T, w.p, 20, y0 + 8, 36, 46);
                        s += `<text x="${tx}" y="${y0 + 11}" font-size="6" font-weight="700">${x(H().wrap(T.name(w.p), 40)[0])}</text><text x="${tx}" y="${y0 + 17}" font-size="3.8" fill="#555">${x(`${T.life(w.p)} · ${i18n('génération {g}', {g: String(w.gen)})}`)}</text>`;
                        s += H().lines(tx, y0 + 24, G.womanLines(T, tr, w).flatMap(l => H().wrap(l, faces ? 64 : 80)).slice(0, 8), 3.7, 1.4);
                        w.crops.slice(0, 2).forEach((cp, j) => { const hh = 12, ww = Math.min(60, hh * cp.w / cp.h), sx = faces ? 20 + j * 0 : 130; const sy = faces ? y0 + 58 + j * 13 : y0 + 30 + j * 14;
                            s += `<image href="${cp.url}" x="${r(sx)}" y="${r(sy)}" width="${r(Math.min(ww, faces ? 38 : 60))}" height="${hh}" preserveAspectRatio="xMinYMid meet"/>`; });
                    });
                    pages.push(H().a4(s));
                }
                return {pages, title: i18n('Les femmes de la lignée'), name: 'femmes-de-la-lignee', list, sum};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-fl-sum style="grid-column:1/-1">${esc(i18n('{n} femmes · {j} avec un métier noté · {s} avec une signature', {n: String(res.sum.n), j: String(res.sum.jobs), s: String(res.sum.sigs)}))}</p>
                <ul class="h-l29g-cards" data-fl-list>${res.list.map(w => `<li><b>${esc(T.name(w.p))}</b> <small>${esc(T.life(w.p))}</small><br>${G.womanLines(T, tr, w).map(esc).join('<br>')}${w.crops.map(cp => `<img class="h-l29g-sig" data-fl-sig src="${cp.url}" alt="${esc(i18n('Signature de {name}', {name: T.name(w.p)}))}">`).join('')}</li>`).join('')}</ul>`)});
        G.setup(c.form, 'femmes-lignee');
        G.extra(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'femmes-de-la-lignee.csv', make: () => Y().csv([[i18n('Nom', {ctx: 'surname'}), i18n('Génération'), i18n('Nom de jeune fille'), i18n('Noms d’épouse'), i18n('Métiers'), i18n('Enfants'), i18n('Âge au premier enfant')], ...(c.last?.list || []).map(w => [T.name(w.p), w.gen, w.maiden, w.married.join(', '), w.jobs.join(', '), w.kids, w.first ?? ''])])}]);
    }
    F.push({key: 'femmes-lignee', group: 'memoire', icon: '👩', title: 'Les femmes de la lignée', desc: 'Les femmes de l’ascendance ou de mère en mère : nom de jeune fille et noms d’épouse, métiers, âge au mariage et au premier enfant, et leur signature repérée dans les actes.', render: renderWomen});
    ext.tresorRelated['femmes-lignee'] = [[i18n('👤 Le visage de la lignée'), () => ext.tresors.open('visage')]];

    /* ═════════ 🔢 21. Le nombre de tes cousins ═════════ */
    const DEG = [N('Frères et sœurs'), N('Cousins germains'), N('Cousins issus de germains'), N('Cousins issus d’issus de germains'), N('Cousins au 5e rang')];
    const DEG_WHY = [N('les mêmes parents'), N('les mêmes grands-parents'), N('les mêmes arrière-grands-parents'), N('les mêmes arrière-arrière-grands-parents'), N('les mêmes ancêtres de la 5e génération')];
    /** les cousins connus de chaque rang (descendants des ancêtres du rang, à la même distance), et l'estimation */
    G.cousins = (T, tr, root, maxG, kids) => {
        const anc = T.ancestors(tr, root.id, maxG), done = new Set([root.id]), rows = [];
        for (let g = 1; g <= maxG; g++) {
            const tops = anc.filter(a => a.gen === g).map(a => a.id); let cur = tops;
            for (let d = 0; d < g; d++) cur = [...new Set(cur.flatMap(id => tr.kids.get(id) || []))];
            const found = cur.filter(id => !done.has(id)).map(id => tr.byId.get(id)).filter(Boolean); found.forEach(p => done.add(p.id));
            const est = Math.round(2 ** (g - 1) * Math.max(0, kids - 1) * kids ** (g - 1));
            rows.push({g, label: i18n(DEG[g - 1]), why: i18n(DEG_WHY[g - 1]), known: found.length, living: found.filter(p => !H().safe(p)).length, named: found.filter(H().safe), tops: tops.length, est: Math.max(est, found.length)});
        }
        return rows;
    };
    /** le nombre moyen d'enfants par couple dans l'arbre (les familles qui ont au moins un enfant noté) */
    G.avgKids = tr => { const l = tr.families.map(f => f.children.length).filter(n => n > 0); return l.length ? Math.max(2, Math.min(8, Math.round(l.reduce((s, n) => s + n, 0) / l.length * 10) / 10)) : 3; };
    async function renderCousins(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = G.start(T, tr);
        if (!st) { host.innerHTML = G.empty(T, '🔢'); return; }
        const auto = G.avgKids(tr);
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Combien de cousins as-tu ? Ceux que l’arbre connaît déjà, rang par rang, et combien il y en a sans doute en vrai, d’après le nombre moyen d’enfants par couple. Les personnes d’aujourd’hui sont comptées, jamais nommées sur ce qui s’imprime.'))}</p>`,
            controls: `${G.whoSel(T, tr, st.id, i18n('Les cousins de'))}
                <div><span class="pk-lab">${esc(i18n('Enfants par couple (pour l’estimation)'))}</span>${H().seg('kids', [['auto', i18n('Comme dans l’arbre ({n})', {n: String(auto).replace('.', ',')})], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], 'auto')}</div>
                <div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H().seg('max', [['3', i18n('3 rangs')], ['4', i18n('4 rangs')], ['5', i18n('5 rangs')]], '4')}</div>
                ${G.colorSlot('accent', i18n('La couleur'), '#2a7d4f')}`,
            draw: form => {
                const root = G.who(form, tr, st), kv = H().segVal(form, 'kids') || 'auto', kids = kv === 'auto' ? auto : Number(kv), maxG = Number(H().segVal(form, 'max')) || 4, accent = G.color(form, 'accent', '#2a7d4f');
                const rows = G.cousins(T, tr, root, maxG, kids), tot = rows.reduce((s, o) => s + o.known, 0), est = rows.reduce((s, o) => s + o.est, 0), r = H().r, x = H().x;
                const title = H().safe(root) ? i18n('Les cousins de {name}', {name: T.name(root)}) : i18n('Le nombre de tes cousins');
                let s = `<text x="105" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="${accent}">${x(H().wrap(title, 40)[0])}</text><text x="105" y="34" text-anchor="middle" font-size="4.4">${x(i18n('{k} connus dans l’arbre · environ {e} en vrai', {k: String(tot), e: est.toLocaleString(LNG() === 'fr' ? 'fr-FR' : undefined)}))}</text>`;
                const lg = v => Math.log10(v + 1), mx = lg(Math.max(...rows.map(o => o.est), 1)); let y = 50;
                rows.forEach(o => { s += `<text x="15" y="${y}" font-size="5" font-weight="700">${x(o.label)}</text><text x="15" y="${y + 5}" font-size="3.4" fill="#555">${x(i18n('({why})', {why: o.why}))}</text>`;
                    s += `<rect x="15" y="${y + 8}" width="${r(Math.max(0.6, lg(o.est) / mx * 150))}" height="6" fill="#ddd" stroke="#111" stroke-width="0.2"/><rect x="15" y="${y + 8}" width="${r(Math.max(o.known ? 0.8 : 0, lg(o.known) / mx * 150))}" height="6" fill="${accent}"/>`;
                    s += `<text x="170" y="${y + 13}" font-size="4" font-weight="700">${x(i18n('{k} / ~{e}', {k: String(o.known), e: o.est.toLocaleString(LNG() === 'fr' ? 'fr-FR' : undefined)}))}</text>`;
                    if (o.living) s += `<text x="15" y="${y + 19}" font-size="3.2" fill="#555">${x(i18n('dont {n} personne(s) d’aujourd’hui, comptées sans être nommées', {n: String(o.living)}))}</text>`;
                    y += 26; });
                s += H().lines(15, y + 4, H().wrap(i18n('En couleur : les cousins déjà dans l’arbre ; en gris : l’estimation, avec {k} enfants par couple (échelle logarithmique). Chaque rang a deux fois plus d’ancêtres que le précédent, et leurs familles se multiplient à chaque génération.', {k: String(kids).replace('.', ',')}), 104), 3.3, 1.35, 'fill="#555"');
                return {pages: [H().a4(s)], title, name: 'nombre-de-cousins', rows, tot, est, kids};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1"><p class="h-l29g-big" data-nc-total>${esc(i18n('{k} connus dans l’arbre · environ {e} en vrai', {k: String(res.tot), e: res.est.toLocaleString(LNG() === 'fr' ? 'fr-FR' : undefined)}))}</p>
                <table class="h-l29g-tbl" data-nc-rows><thead><tr><th>${esc(i18n('Le rang'))}</th><th class="n">${esc(i18n('Connus'))}</th><th class="n">${esc(i18n('Environ'))}</th></tr></thead><tbody>${res.rows.map(o => `<tr data-nc-g="${o.g}"><td><b>${esc(o.label)}</b><br><small class="h-l29g-muted">${esc(o.why)}</small>${o.named.length ? `<details><summary>${esc(i18n('Les voir ({n})', {n: String(o.named.length)}))}</summary><small>${esc(o.named.slice(0, 60).map(p => T.name(p)).join(', '))}</small></details>` : ''}</td><td class="n">${o.known}${o.living ? `<br><small class="h-l29g-muted">${esc(i18n('dont {n} d’aujourd’hui', {n: String(o.living)}))}</small>` : ''}</td><td class="n">~${esc(o.est.toLocaleString(LNG() === 'fr' ? 'fr-FR' : undefined))}</td></tr>`).join('')}</tbody></table></div>`)});
        G.setup(c.form, 'nombre-cousins');
        G.extra(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'nombre-de-cousins.csv', make: () => Y().csv([[i18n('Le rang'), i18n('Connus'), i18n('Environ')], ...(c.last?.rows || []).map(o => [o.label, o.known, o.est])])}]);
    }
    F.push({key: 'nombre-cousins', group: 'decouvrir', icon: '🔢', title: 'Le nombre de tes cousins', desc: 'Tes frères et sœurs, cousins germains, issus de germains… : combien l’arbre en connaît à chaque rang, et combien il y en a sans doute en vrai, d’après le nombre d’enfants par couple.', render: renderCousins});
    ext.tresorRelated['nombre-cousins'] = [[i18n('🧬 Devine le lien de parenté'), () => ext.tresors.open('devine-lien')], [i18n('🔗 L’affiche de notre lien'), () => ext.tresors.open('affiche-lien')]];

    /* ═════════ 🔗 22. L'affiche de notre lien ═════════ */
    /** le lien entre a et b : les ancêtres communs les plus proches, et les deux chemins (jusqu'à 14 générations) */
    G.kin = (tr, a, b, max = 14) => {
        if (!a || !b || a === b) return null;
        const up = id => { const m = new Map([[id, [id]]]); let cur = [id]; for (let g = 1; g <= max && cur.length; g++) { const nx = []; cur.forEach(c => { const p = tr.byId.get(c); [p?.father, p?.mother].filter(Boolean).forEach(x => { if (m.has(x)) return; m.set(x, [...m.get(c), x]); nx.push(x); }); }); cur = nx; } return m; };
        const A1 = up(a), B1 = up(b); let best = Infinity; const common = [];
        A1.forEach((pa, id) => { const pb = B1.get(id); if (!pb) return; const d = pa.length + pb.length; if (d < best) { best = d; common.length = 0; } if (d === best) common.push({id, pa, pb}); });
        if (!common.length) return null;
        const c0 = common[0], da = c0.pa.length - 1, db = c0.pb.length - 1;
        // les ancêtres communs : ceux qui sont au même rang, en couple (le père et la mère d'un même enfant du chemin)
        const ids = [...new Set(common.map(x => x.id))];
        let half = false; if (da && db) { const ca = tr.byId.get(c0.pa[da - 1]), cb = tr.byId.get(c0.pb[db - 1]); half = ['father', 'mother'].some(k => (ca?.[k] || 0) !== (cb?.[k] || 0)); } // un parent qu’on ne connaît pas ne prouve pas un demi-frère (comme qm_kinship)
        return {anc: c0.id, ancs: ids, pa: c0.pa, pb: c0.pb, da, db, half};
    };
    G.kinName = (k, female) => { const t = ext.L25?.kinTerm ? ext.L25.kinTerm(k, female) : ''; return t || (k.da === 0 || k.db === 0 ? i18n('parent en ligne directe ({n} générations)', {n: String(Math.max(k.da, k.db))}) : i18n('parent au {n}e degré', {n: String(k.da + k.db)})); };
    async function renderLink(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = G.start(T, tr), ro = G.ro();
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = G.empty(T, '🔗'); return; }
        // une autre personne au lien intéressant par défaut : un cousin, sinon un ancêtre
        const anc = T.ancestors(tr, st.id, 4), cand = anc.filter(a => a.gen >= 2).flatMap(a => T.descendants(tr, [a.id], a.gen).filter(d => d.gen === a.gen).map(d => tr.byId.get(d.id))).find(p => p && p.id !== st.id && G.local(p) && !anc.some(a => a.id === p.id) && !(G.kin(tr, st.id, p.id, 2)?.da === 1));
        const defB = cand || tr.byId.get(anc[anc.length - 1]?.id) || st, typed = G.data('affiche-lien');
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Deux personnes de l’arbre, et l’affiche de ce qui les relie : le nom du lien (cousins issus de germains…), les ancêtres communs en haut, et les deux chemins jusqu’à chacun. Une personne d’aujourd’hui n’y est écrite que sous le nom que tu tapes.'))}</p>`,
            controls: `${G.whoSel(T, tr, st.id, i18n('Première personne'), 'a')}${G.whoSel(T, tr, defB.id, i18n('Deuxième personne'), 'b')}
                ${ro ? '' : `<label>${esc(i18n('Le nom écrit pour la première (si elle vit aujourd’hui)'))}<input name="la" data-nosave maxlength="40" value="${esc(typed.la || i18n('Moi'))}"></label>
                <label>${esc(i18n('Le nom écrit pour la deuxième (si elle vit aujourd’hui)'))}<input name="lb" data-nosave maxlength="40" value="${esc(typed.lb || i18n('Toi'))}"></label>`}
                <label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Les portraits'))}</label>
                ${G.colorSlot('accent', i18n('La couleur'), '#1f4e9a')}${G.colorSlot('paper', i18n('Le fond'), '#fffaf0')}`,
            draw: form => {
                const a = G.who(form, tr, st, 'a'), b = G.who(form, tr, defB, 'b'), accent = G.color(form, 'accent', '#1f4e9a'), paper = G.color(form, 'paper', '#fffaf0'), faces = form.elements.faces.checked;
                if (!ro) G.setData('affiche-lien', {la: String(form.elements.la?.value || '').slice(0, 40), lb: String(form.elements.lb?.value || '').slice(0, 40)});
                const k = G.kin(tr, a.id, b.id);
                if (!k) return {empty: T.empty(a.id === b.id ? i18n('Choisis deux personnes différentes.') : i18n('Aucun ancêtre commun trouvé entre ces deux personnes (sur 14 générations).'), {icon: '🔗'})};
                const lab = (p, which) => (H().safe(p) ? T.name(p) : (ro ? '' : String(form.elements[which]?.value || '').trim()) || i18n(which === 'la' ? 'Moi' : 'Toi'));
                const term = G.kinName(k, b.gender === 'female'), la = lab(a, 'la'), lb = lab(b, 'lb'), r = H().r, x = H().x, ancs = k.ancs.map(id => tr.byId.get(id)).filter(Boolean);
                const ancNames = ancs.map(p => (p.id === a.id ? la : p.id === b.id ? lb : G.shown(T, p)));
                let s = `<rect width="297" height="210" fill="${paper}"/><rect x="6" y="6" width="285" height="198" fill="none" stroke="${accent}" stroke-width="1.2"/>`;
                s += `<text x="148.5" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="${accent}" font-family="Georgia,serif">${x(i18n('Notre lien'))}</text><text x="148.5" y="30" text-anchor="middle" font-size="6.5" font-style="italic" font-family="Georgia,serif">${x(H().wrap(i18n('{b} est {term} de {a}', {a: la, b: lb, term}), 90)[0])}</text>`;
                // en haut, les ancêtres communs
                const aw = 58, gap = 8, ax0 = 148.5 - (ancs.length * aw + (ancs.length - 1) * gap) / 2;
                const box = (p, label, bx, by, w, h, strong) => { let o = `<rect x="${r(bx)}" y="${r(by)}" width="${w}" height="${h}" fill="#fff" stroke="${strong ? accent : '#111'}" stroke-width="${strong ? 1 : 0.4}"/>`;
                    const show = faces && H().safe(p) && h >= 14, fw = show ? Math.min(h - 4, 12) : 0; if (show) o += H().face(T, p, r(bx + 2), r(by + 2), fw, h - 4);
                    const tx = bx + (show ? fw + 4 : 3), chars = Math.max(8, Math.floor((w - (show ? fw + 6 : 5)) / 1.9)), nl = H().wrap(label, chars).slice(0, h >= 14 ? 2 : 1);
                    o += H().lines(r(tx), r(by + Math.min(h / 2, 7)), nl, h >= 14 ? 3.6 : 3, 1.15, 'font-weight="700"'); if (H().safe(p) && h >= 12) o += `<text x="${r(tx)}" y="${r(by + h - 2.5)}" font-size="2.8" fill="#555">${x(T.life(p))}</text>`; return o; };
                ancs.forEach((p, i) => { s += box(p, ancNames[i], ax0 + i * (aw + gap), 38, aw, 18, true); });
                // les deux chemins (sans l'ancêtre commun)
                const pa = k.pa.slice(0, -1).reverse(), pb = k.pb.slice(0, -1).reverse(), rows = Math.max(pa.length, pb.length, 1), rh = Math.min(22, (196 - 64) / rows), bh = Math.max(8, rh - 4);
                const col = (path, cx, end, label, y1) => { let o = '', prev = y1; path.forEach((id, i) => { const p = tr.byId.get(id), y = 64 + i * rh, isEnd = id === end; o += `<line x1="${cx}" y1="${r(prev)}" x2="${cx}" y2="${r(y)}" stroke="${accent}" stroke-width="0.8"/>` + box(p, isEnd ? label : G.shown(T, p), cx - 45, y, 90, r(bh), isEnd); prev = y + bh; }); return o; };
                const direct = k.da === 0 || k.db === 0;
                if (direct) { const path = k.da === 0 ? pb : pa, end = k.da === 0 ? b.id : a.id; s += col(path, 148.5, end, k.da === 0 ? lb : la, 56); }
                else { s += `<line x1="148.5" y1="56" x2="148.5" y2="60" stroke="${accent}" stroke-width="0.8"/><line x1="78" y1="60" x2="219" y2="60" stroke="${accent}" stroke-width="0.8"/>`; s += col(pa, 78, a.id, la, 60) + col(pb, 219, b.id, lb, 60); }
                s += `<text x="148.5" y="200" text-anchor="middle" font-size="3.4" fill="#555">${x(i18n('{n} générations d’un côté, {m} de l’autre · au sens du droit civil : parents au {d}e degré', {n: String(k.da), m: String(k.db), d: String(k.da + k.db)}))}</text>`;
                const sentence = i18n('{a} et {b} descendent tous deux de {anc}.', {a: la, b: lb, anc: T.and(ancNames)});
                return {pages: [H().a4(s, true)], land: true, title: i18n('L’affiche de notre lien'), name: 'affiche-de-notre-lien', k, term, sentence, la, lb, ancNames};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div class="h-l29g-cards" style="grid-column:1/-1"><p class="h-l29g-big" data-al-term>${esc(i18n('{b} est {term} de {a}', {a: res.la, b: res.lb, term: res.term}))}</p><p data-al-why>${esc(res.sentence)} ${esc(i18n('{n} générations d’un côté, {m} de l’autre · au sens du droit civil : parents au {d}e degré', {n: String(res.k.da), m: String(res.k.db), d: String(res.k.da + res.k.db)}))}</p></div>`)});
        G.setup(c.form, 'affiche-lien');
        G.extra(host, T, c, []);
    }
    F.push({key: 'affiche-lien', group: 'creer', icon: '🔗', title: 'L’affiche de notre lien', desc: 'Deux personnes, et l’affiche de ce qui les relie : le nom du lien (cousins issus de germains…), les ancêtres communs en haut, et les deux chemins jusqu’à chacun.', render: renderLink});
    ext.tresorRelated['affiche-lien'] = [[i18n('🧬 Le lien de parenté (onglet Recherche)'), () => { const a = A(); if (a.state) a.state.researchKind = 'kinship'; a.setModule?.('recherche'); }], [i18n('💌 La lettre à un cousin retrouvé'), () => ext.tresors.open('lettre-cousin')]];

    /* ═════════ 🏷 23. Les prénoms d'usage ═════════ */
    const VTYPE = {aka: N('dit'), nickname: N('surnom'), usage: N('prénom d’usage'), married: N('nom d’épouse'), birth: N('nom de naissance'), religious: N('nom en religion'), variant: N('autre forme'), corrected: N('ancienne écriture'), merged: N('ancienne écriture')};
    /** les personnes dont le prénom de l'acte n'est sans doute pas celui de la vie : autres prénoms notés, plusieurs prénoms, prénom partagé avec les sœurs ou frères */
    G.usage = (T, tr, D, ids = null) => {
        const pick = ids ? new Set(ids) : null, vBy = new Map(); D.variants.forEach(v => { if (!vBy.has(v.p)) vBy.set(v.p, []); vBy.get(v.p).push(v); });
        const out = [];
        tr.people.filter(p => H().safe(p) && (!pick || pick.has(p.id)) && String(p.first || '').trim()).forEach(p => {
            const given = String(p.first).trim().split(/\s+/), f1 = G.fold(given[0]), sib = uniq([p.father, p.mother].filter(Boolean).flatMap(x => tr.kids.get(x) || []).map(id => tr.byId.get(id))).filter(s => s.id !== p.id && s.gender === p.gender);
            const other = (vBy.get(p.id) || []).filter(v => v.first && G.fold(v.first) !== G.fold(p.first));
            const sameFirst = sib.filter(s => G.fold(firstOf(s)) === f1);
            const reasons = [], also = new Set();
            other.forEach(v => { reasons.push(i18n('Aussi noté « {name} » ({type})', {name: [v.first, v.last].filter(Boolean).join(' '), type: i18n(VTYPE[v.type] || 'autre nom noté')})); also.add(`${v.first} ${p.last || ''}`.trim()); });
            if (given.length > 1) { reasons.push(i18n('Plusieurs prénoms sur l’acte : on l’appelait peut-être {list}.', {list: given.slice(1).join(T.lang() === 'fr' ? ' ou ' : ' / ')})); given.slice(1).forEach(g => also.add(`${g} ${p.last || ''}`.trim())); }
            if (sameFirst.length && given.length > 1) reasons.push(T.g(p, 'Ses frères s’appellent aussi {first} : le prénom de tous les jours était sans doute le suivant.', 'Ses sœurs s’appellent aussi {first} : le prénom de tous les jours était sans doute le suivant.', {first: given[0]}));
            else if (sameFirst.length) reasons.push(T.g(p, 'Un frère porte le même prénom : un enfant mort jeune, ou un deuxième prénom pour les distinguer.', 'Une sœur porte le même prénom : une enfant morte jeune, ou un deuxième prénom pour les distinguer.'));
            if (!reasons.length) return;
            const trap = other.length > 0 || (sameFirst.length > 0) || given.length > 2;
            out.push({p, reasons, also: [...also].slice(0, 6), trap, score: other.length * 3 + sameFirst.length * 2 + (given.length > 1 ? 1 : 0)});
        });
        return out.sort((a, b) => b.score - a.score || (a.p.by || 9999) - (b.p.by || 9999));
    };
    const TIPS = [N('Dans beaucoup de familles, toutes les filles s’appelaient d’abord Marie, et les garçons Jean : le prénom de tous les jours venait ensuite.'), N('Le prénom du parrain ou de la marraine était souvent donné en premier, même si l’enfant portait un autre prénom à la maison.'), N('Les actes de mariage et de décès reprennent parfois le prénom d’usage, pas celui de la naissance : cherche avec les deux.'), N('Les diminutifs (Jeannette, Toinette, Pierrot) et les formes régionales changent d’un acte à l’autre.'), N('Un enfant mort jeune « prête » souvent son prénom au suivant : vérifie les dates avant de fusionner deux fiches.')];
    async function renderUsage(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = G.start(T, tr), D = await G.names(T);
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = G.empty(T, '🏷'); return; }
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Le prénom de l’acte n’est pas toujours celui de la vie : « Marie Jeanne » se faisait appeler Jeanne, et on la cherche en vain sous Marie. Voici les ancêtres où le piège est possible : autres prénoms notés sur la fiche, plusieurs prénoms, prénom partagé avec les frères et sœurs.'))}</p>`,
            controls: `${G.whoSel(T, tr, st.id, i18n('L’ascendance de'))}
                <div><span class="pk-lab">${esc(i18n('Qui'))}</span>${H().seg('set', [['asc', i18n('L’ascendance')], ['all', i18n('Tout l’arbre')]], 'asc')}</div>
                <div><span class="pk-lab">${esc(i18n('Montrer'))}</span>${H().seg('only', [['all', i18n('Tous les cas')], ['trap', i18n('Les vrais pièges seulement')]], 'all')}</div>
                <label class="checkbox-line"><input type="checkbox" name="tips" checked> ${esc(i18n('Les conseils de recherche'))}</label>`,
            draw: form => {
                const root = G.who(form, tr, st), set = H().segVal(form, 'set') || 'asc', only = H().segVal(form, 'only') || 'all';
                const ids = set === 'asc' ? T.ancestors(tr, root.id, 14).map(a => a.id) : null; let list = G.usage(T, tr, D, ids); if (only === 'trap') list = list.filter(o => o.trap);
                if (!list.length) return {empty: T.empty(i18n('Aucun piège de prénom repéré ici.'), {icon: '🏷', hint: i18n('Note les autres prénoms sur les fiches (Identité → autres noms), et ils apparaîtront ici.')})};
                const r = H().r, x = H().x, pages = []; let s = `<text x="105" y="18" text-anchor="middle" font-size="9" font-weight="700">${x(i18n('Les prénoms d’usage'))}</text><text x="105" y="25" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Le prénom de l’acte, et celui de la vie : les pièges de recherche'))}</text>`, y = 34;
                const flush = () => { pages.push(H().a4(s)); s = ''; y = 16; };
                list.forEach(o => { const lines = [...o.reasons.flatMap(t => H().wrap('• ' + t, 98)), ...(o.also.length ? H().wrap(i18n('À chercher aussi sous : {list}', {list: o.also.join(', ')}), 98) : [])];
                    const need = 8 + lines.length * 4.6; if (y + need > 285) flush();
                    s += `<text x="15" y="${r(y + 4)}" font-size="4.6" font-weight="700">${x(`${o.trap ? '⚠ ' : ''}${T.name(o.p)}`)}</text><text x="195" y="${r(y + 4)}" font-size="3.6" text-anchor="end" fill="#555">${x(T.life(o.p))}</text>`;
                    s += H().lines(18, r(y + 9.5), lines, 3.6, 1.28); y += need + 2; s += `<line x1="15" y1="${r(y - 1)}" x2="195" y2="${r(y - 1)}" stroke="#bbb" stroke-width="0.2"/>`; });
                if (form.elements.tips.checked) { const tl = TIPS.flatMap(t => H().wrap('• ' + i18n(t), 96)); if (y + 12 + tl.length * 4.6 > 285) flush(); s += `<rect x="12" y="${r(y + 2)}" width="186" height="${r(10 + tl.length * 4.6)}" fill="#fff6d6" stroke="#111" stroke-width="0.3"/><text x="16" y="${r(y + 8)}" font-size="4.2" font-weight="700">${x(i18n('Les conseils de recherche'))}</text>${H().lines(16, r(y + 13), tl, 3.6, 1.28)}`; }
                flush();
                return {pages, title: i18n('Les prénoms d’usage'), name: 'prenoms-d-usage', list};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ul class="h-l29g-cards" data-pu-list>${res.list.map(o => `<li data-pu="${o.p.id}"><b>${o.trap ? '⚠ ' : ''}${esc(T.name(o.p))}</b> <small>${esc(T.life(o.p))}</small><br>${o.reasons.map(esc).join('<br>')}${o.also.length ? `<br><small>${esc(i18n('À chercher aussi sous : {list}', {list: o.also.join(', ')}))}</small>` : ''}</li>`).join('')}</ul>`)});
        G.setup(c.form, 'prenoms-usage');
        G.extra(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'prenoms-d-usage.csv', make: () => Y().csv([[i18n('Nom', {ctx: 'surname'}), i18n('Dates'), i18n('Pourquoi'), i18n('À chercher aussi sous')], ...(c.last?.list || []).map(o => [T.name(o.p), T.life(o.p), o.reasons.join(' / '), o.also.join(', ')])])}]);
    }
    F.push({key: 'prenoms-usage', group: 'outils', icon: '🏷', title: 'Les prénoms d’usage', desc: '« Marie Jeanne » se faisait appeler Jeanne : les ancêtres dont le prénom de l’acte n’est sans doute pas celui de la vie, le piège pour la recherche, et sous quels prénoms les chercher aussi.', render: renderUsage});
    ext.tresorRelated['prenoms-usage'] = [[i18n('👯 Jumeaux, homonymes et prénoms en double'), () => ext.tresors.open('homonymes')], [i18n('🔁 Les prénoms qui sautent une génération'), () => ext.tresors.open('prenoms-sauts')]];

    /* ═════════ 🪪 24. La carte d'identité d'une branche ═════════ */
    G.branch = (T, tr, head, gens) => {
        const desc = T.descendants(tr, [head.id], gens).map(d => ({p: tr.byId.get(d.id), gen: d.gen})).filter(d => d.p), all = [{p: head, gen: 0}, ...desc], safe = all.filter(d => H().safe(d.p)).map(d => d.p);
        const places = new Map(), firsts = new Map(), jobs = new Map(), names = new Set(); safe.forEach(p => { if (p.bplace) places.set(p.bplace, (places.get(p.bplace) || 0) + 1); const f = firstOf(p); if (f) firsts.set(f, (firsts.get(f) || 0) + 1); if (p.occ) jobs.set(p.occ.trim(), (jobs.get(p.occ.trim()) || 0) + 1); if (p.last) names.add(p.last.trim().toLocaleUpperCase('fr')); });
        const years = safe.flatMap(p => [p.by, p.dy]).filter(Boolean).sort((a, b) => a - b), living = all.filter(d => !H().safe(d.p)).length;
        return {head, total: all.length, living, gens: Math.max(...all.map(d => d.gen)) + 1, cradle: top(places, 1)[0]?.[0] || head.bplace || null, places: places.size, firsts: top(firsts, 3).map(x => x[0]), job: top(jobs, 1)[0]?.[0] || '', names: [...names].slice(0, 6), from: head.by || years[0] || null, to: living ? null : years[years.length - 1] || null};
    };
    async function renderBranchId(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), heads = tr.people.filter(p => H().safe(p) && (tr.kids.get(p.id) || []).length);
        if (!heads.length) { host.innerHTML = G.empty(T, '🪪'); return; }
        const st = G.start(T, tr), def = (st ? T.ancestors(tr, st.id, 3).map(a => tr.byId.get(a.id)).reverse().find(p => p && H().safe(p) && (tr.kids.get(p.id) || []).length) : null) || heads[0];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('La carte d’identité d’une branche, comme une vraie carte (mais de fantaisie) : le nom, l’ancêtre qui l’a fondée, le berceau, combien ils sont, sur combien de générations, les prénoms préférés et le métier le plus fréquent. Recto et verso, à découper et plastifier.'))}</p>`,
            controls: `<label>${esc(i18n('L’ancêtre de la branche'))}<select name="who">${H().personOptions(T, heads, def.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['3', '3'], ['5', '5'], ['8', '8'], ['20', i18n('Toutes')]], '20')}</div>
                <label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Le portrait'))}</label>
                ${G.colorSlot('accent', i18n('La couleur'), '#2b5f8a')}${G.colorSlot('paper', i18n('Le fond'), '#eaf3f8')}`,
            draw: form => {
                const head = tr.byId.get(Number(form.elements.who.value)) || def, gens = Number(H().segVal(form, 'gens')) || 20, accent = G.color(form, 'accent', '#2b5f8a'), paper = G.color(form, 'paper', '#eaf3f8'), faces = form.elements.faces.checked;
                const B = G.branch(T, tr, head, gens), r = H().r, x = H().x, W = 137, Hh = 86, name = (head.last || T.name(head)).toLocaleUpperCase('fr'), cradle = B.cradle ? T.place(tr, B.cradle) : '?';
                const card = (X0, Y0, inner) => `<g transform="translate(${X0} ${Y0})"><rect width="${W}" height="${Hh}" rx="4" fill="${paper}" stroke="#111" stroke-width="0.5"/>${[20, 40, 60].map(yy => `<path d="M4 ${yy} Q ${W / 2} ${yy - 8} ${W - 4} ${yy}" fill="none" stroke="${accent}" stroke-opacity="0.12" stroke-width="0.6"/>`).join('')}<rect width="${W}" height="11" rx="4" fill="${accent}"/><rect y="7" width="${W}" height="4" fill="${accent}"/>${inner}</g>`;
                const row = (lx, ly, label, val, w = 70) => `<text x="${lx}" y="${ly}" font-size="2.6" fill="#555">${x(label)}</text>${H().lines(lx, r(ly + 4.2), H().wrap(val, Math.floor(w / 1.9)).slice(0, 2), 3.6, 1.15, 'font-weight="700"')}`;
                const fx = faces ? 40 : 6;
                let front = `<text x="6" y="7.6" font-size="3.6" font-weight="700" fill="#fff" letter-spacing="0.4">${x(i18n('CARTE D’IDENTITÉ DE BRANCHE'))}</text>`;
                if (faces) front += H().face(T, head, 6, 16, 29, 37);
                front += row(fx, 18, i18n('Nom de la branche'), name, W - fx - 6) + row(fx, 31, i18n('Fondée par'), `${T.name(head)} (${T.life(head)})`, W - fx - 6) + row(fx, 44, i18n('Berceau'), cradle, W - fx - 6) + row(fx, 57, i18n('Depuis'), String(B.from || '?'), 30) + row(fx + 34, 57, i18n('Générations'), String(B.gens), 30);
                const mrz = `<<${i18n('BRANCHE')}<${H().up(name)}<<${B.from || ''}<${H().up(cradle)}`.replace(/\s+/g, '<').padEnd(44, '<').slice(0, 44);
                front += `<text x="6" y="74" font-size="3.4" font-family="ui-monospace,Menlo,Consolas,monospace" letter-spacing="0.3">${x(mrz)}</text><text x="${W - 6}" y="${Hh - 3}" font-size="2.3" text-anchor="end" fill="#555">${x(i18n('Document de fantaisie, sans valeur officielle'))}</text>`;
                let back = `<text x="6" y="7.6" font-size="3.6" font-weight="700" fill="#fff">${x(i18n('LA BRANCHE EN CHIFFRES'))}</text>`;
                back += row(6, 18, i18n('Personnes'), i18n('{n} dans l’arbre, dont {l} d’aujourd’hui', {n: String(B.total), l: String(B.living)}), 60) + row(72, 18, i18n('Lieux de naissance'), String(B.places), 60);
                back += row(6, 32, i18n('Prénoms préférés'), B.firsts.join(', ') || '—', 60) + row(72, 32, i18n('Métier le plus fréquent'), B.job || '—', 60);
                back += row(6, 46, i18n('Noms de la branche'), B.names.join(', ') || name, 125) + row(6, 60, i18n('De… à…'), `${B.from || '?'} – ${B.to || i18n('aujourd’hui')}`, 60);
                back += `<text x="6" y="${Hh - 4}" font-size="2.3" fill="#555">${x(i18n('Les personnes d’aujourd’hui sont comptées, jamais nommées.'))}</text>`;
                const page = H().a4(`<text x="105" y="20" text-anchor="middle" font-size="5" fill="#555">${x(i18n('Recto'))}</text>${card(36.5, 24, front)}<text x="105" y="128" text-anchor="middle" font-size="5" fill="#555">${x(i18n('Verso'))}</text>${card(36.5, 132, back)}<text x="105" y="235" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Découpe les deux faces, colle-les dos à dos, et plastifie.'))}</text>`);
                return {pages: [page], title: i18n('La carte d’identité de la branche {name}', {name}), name: 'carte-identite-branche', B, cradle, bname: name};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ul class="h-l29g-cards" data-cb-sum style="grid-column:1/-1"><li><b>${esc(res.bname)}</b> · ${esc(i18n('Fondée par'))} ${esc(T.name(res.B.head))} · ${esc(i18n('Berceau'))} : ${esc(res.cradle)}<br>${esc(i18n('{n} dans l’arbre, dont {l} d’aujourd’hui', {n: String(res.B.total), l: String(res.B.living)}))} · ${esc(i18n('Générations'))} : ${res.B.gens}<br>${esc(i18n('Prénoms préférés'))} : ${esc(res.B.firsts.join(', ') || '—')} · ${esc(i18n('Métier le plus fréquent'))} : ${esc(res.B.job || '—')}</li></ul>`)});
        G.setup(c.form, 'carte-branche');
        G.extra(host, T, c, []);
    }
    F.push({key: 'carte-branche', group: 'creer', icon: '🪪', title: 'La carte d’identité d’une branche', desc: 'Une carte d’identité de fantaisie pour une branche : le nom, l’ancêtre fondateur, le berceau, combien ils sont et sur combien de générations, les prénoms préférés et le métier le plus fréquent. Recto et verso.', render: renderBranchId});
    ext.tresorRelated['carte-branche'] = [[i18n('🏡 Le berceau du nom'), () => ext.tresors.open('berceau-nom')]];

    /* ═════════ 🏡 25. Le berceau du nom ═════════ */
    /** chaque lieu où des porteurs du nom sont nés, se sont mariés, ont vécu ou sont morts : les années, les porteurs, les générations */
    G.cradle = (T, tr, bearers) => {
        const by = new Map(), ids = new Set(bearers.map(p => p.id)), add = (id, y, p) => { if (!id) return; if (!by.has(id)) by.set(id, {id, ys: [], people: new Set()}); const o = by.get(id); if (y) o.ys.push(y); o.people.add(p.id); };
        bearers.forEach(p => { add(p.bplace, p.by, p); add(p.dplace, p.dy, p); (tr.evBy.get('p' + p.id) || []).forEach(e => { if (e.place) add(e.place, e.y, p); }); (tr.fams.get(p.id) || []).forEach(f => add(f.mplace, f.my, p)); });
        return [...by.values()].map(o => { const ys = o.ys.sort((a, b) => a - b), here = new Set(o.people);
            // les générations : la plus longue suite père (ou mère) → enfant parmi les porteurs du nom attachés à ce lieu
            const depth = id => { const p = tr.byId.get(id), par = [p?.father, p?.mother].filter(x => x && here.has(x) && ids.has(x)); return 1 + (par.length ? Math.max(...par.map(depth)) : 0); };
            return {id: o.id, from: ys[0] || null, to: ys[ys.length - 1] || null, span: ys.length ? ys[ys.length - 1] - ys[0] : 0, n: here.size, gens: Math.max(...[...here].map(depth))}; })
            .sort((a, b) => b.gens - a.gens || b.span - a.span || b.n - a.n);
    };
    async function renderCradle(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr), counts = new Map();
        tr.people.filter(p => H().safe(p) && p.last).forEach(p => { const k = G.fold(p.last); if (!k) return; const o = counts.get(k) || {k, name: p.last.trim(), n: 0}; o.n++; counts.set(k, o); });
        const names = [...counts.values()].filter(o => o.n >= 1).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'fr'));
        if (!st || !names.length) { host.innerHTML = G.empty(T, '🏡'); return; }
        const def = G.fold(st.last) && counts.has(G.fold(st.last)) ? G.fold(st.last) : names[0].k;
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Le village où la lignée d’un nom est restée le plus longtemps : les lieux où ses porteurs sont nés, se sont mariés, ont vécu et sont morts, combien de générations s’y sont suivies, et de quand à quand.'))}</p>`,
            controls: `<label>${esc(i18n('Le nom'))}<select name="nm">${names.slice(0, 300).map(o => `<option value="${esc(o.k)}" ${o.k === def ? 'selected' : ''}>${esc(o.name.toLocaleUpperCase('fr'))} (${o.n})</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Quels porteurs'))}</span>${H().seg('set', [['all', i18n('Tous les porteurs du nom')], ['asc', i18n('Ceux de l’ascendance')]], 'all')}</div>
                ${G.colorSlot('accent', i18n('La couleur'), '#6b4f1d')}`,
            draw: form => {
                const k = form.elements.nm.value || def, set = H().segVal(form, 'set') || 'all', accent = G.color(form, 'accent', '#6b4f1d'), anc = new Set([st.id, ...T.ancestors(tr, T.start(tr)?.id || st.id, 14).map(a => a.id)]);
                const bearers = tr.people.filter(p => H().safe(p) && G.fold(p.last) === k && (set === 'all' || anc.has(p.id))), nm = (counts.get(k)?.name || '').toLocaleUpperCase('fr');
                const list = G.cradle(T, tr, bearers).filter(o => tr.places[o.id]);
                if (!list.length) return {empty: T.empty(i18n('Aucun lieu noté pour les porteurs de ce nom.'), {icon: '🏡'})};
                const best = list[0], bname = T.place(tr, best.id), r = H().r, x = H().x;
                const sentence = best.span ? i18n('La lignée {name} est restée environ {n} ans à {place} ({from}–{to}), sur {g} génération(s), avec {p} porteur(s) du nom.', {name: nm, n: String(best.span), place: bname, from: String(best.from), to: String(best.to), g: String(best.gens), p: String(best.n)})
                    : i18n('Le berceau du nom {name} : {place}, avec {p} porteur(s) du nom.', {name: nm, place: bname, p: String(best.n)});
                let s = `<rect width="210" height="56" fill="${accent}"/><text x="105" y="20" text-anchor="middle" font-size="6" fill="#fff">${x(i18n('Le berceau du nom'))}</text><text x="105" y="34" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="Georgia,serif">${x(nm)}</text><text x="105" y="48" text-anchor="middle" font-size="9" fill="#ffe9a8" font-family="Georgia,serif">${x(H().wrap(bname, 34)[0])}</text>`;
                s += H().lines(15, 66, H().wrap(sentence, 96).slice(0, 3), 4.2, 1.35);
                // la frise des lieux
                const rows = list.slice(0, 10), y0s = rows.flatMap(o => [o.from, o.to]).filter(Boolean), mn = Math.min(...y0s, 9999), mxy = Math.max(...y0s, 0), X = y => 70 + (mxy > mn ? (y - mn) / (mxy - mn) : 0.5) * 120;
                let y = 86; s += `<text x="15" y="${y}" font-size="4.4" font-weight="700" fill="${accent}">${x(i18n('Les lieux du nom, de {a} à {b}', {a: String(mn === 9999 ? '?' : mn), b: String(mxy || '?')}))}</text>`; y += 8;
                rows.forEach((o, i) => { s += `<text x="15" y="${r(y + 3)}" font-size="3.6"${i ? '' : ' font-weight="700"'}>${x(H().wrap(T.place(tr, o.id), 28)[0])}</text>`;
                    if (o.from) s += `<rect x="${r(X(o.from))}" y="${r(y)}" width="${r(Math.max(1.2, X(o.to || o.from) - X(o.from)))}" height="3.6" fill="${i ? '#999' : accent}"/>`;
                    s += `<text x="195" y="${r(y + 3)}" font-size="3" text-anchor="end" fill="#555">${x(i18n('{g} gén. · {p} pers.', {g: String(o.gens), p: String(o.n)}))}</text>`; y += 7; });
                const pts = G.pts(tr, new Map(list.slice(0, 14).map(o => [o.id, o.n])), accent); if (pts.length) s += G.mapIn(pts, 15, r(y + 4), 180, 285 - y - 8);
                return {pages: [H().a4(s)], title: i18n('Le berceau du nom {name}', {name: nm}), name: 'berceau-du-nom', list, sentence, best, bname};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1"><p class="h-l29g-big" data-bn-place>🏡 ${esc(res.bname)}</p><p data-bn-sentence>${esc(res.sentence)}</p>
                <ol class="h-l29g-list" data-bn-list>${res.list.slice(0, 12).map(o => `<li><b>${esc(T.place(tr, o.id))}</b> · ${esc(o.from ? `${o.from}–${o.to}` : '?')} · ${esc(i18n('{g} gén. · {p} pers.', {g: String(o.gens), p: String(o.n)}))}</li>`).join('')}</ol></div>`)});
        G.setup(c.form, 'berceau-nom');
        G.extra(host, T, c, []);
    }
    F.push({key: 'berceau-nom', group: 'lieux', icon: '🏡', title: 'Le berceau du nom', desc: 'Le village où la lignée d’un nom est restée le plus longtemps : combien de générations s’y sont suivies, de quand à quand, et les autres lieux du nom sur une frise et un plan.', render: renderCradle});
    ext.tresorRelated['berceau-nom'] = [[i18n('📚 Le livre des noms de la famille'), () => ext.tresors.open('livre-noms')], [i18n('🌍 Le tour du monde des ancêtres'), () => ext.tresors.open('tour-du-monde')]];

    /* ═════════ 👀 26. Les ressemblances ═════════ */
    const TRAITS = [N('les yeux'), N('le sourire'), N('le regard'), N('le nez'), N('les cheveux'), N('les fossettes'), N('le menton'), N('les sourcils'), N('les mains'), N('l’allure')];
    async function renderLooks(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), ro = G.ro(), photos = (await ext.L21t?.photos?.(T, tr).catch(() => [])) || [];
        const people = tr.people.filter(G.kiosk() ? H().safe : G.local), st = G.start(T, tr);
        if (!st || !people.length) { host.innerHTML = G.empty(T, '👀'); return; }
        const store = () => (Array.isArray(G.data('ressemblances').pairs) ? G.data('ressemblances').pairs : []);
        const save = pairs => G.setData('ressemblances', {pairs});
        const opts = p => { const l = []; if (p && T.portraitUrl(p)) l.push({v: 'portrait', label: i18n('Le portrait'), src: T.portraitUrl(p), box: null});
            if (p && H().safe(p)) photos.filter(m => m.people.includes(p.id)).slice(0, 40).forEach(m => l.push({v: 'm' + m.id, label: m.title || i18n('Une photo'), src: m.src, box: m.faces.find(f => f.p === p.id) || null}));
            return l; };
        const photoSel = (name, p, cur) => { const l = opts(p); return `<select name="${name}" data-nosave>${l.length ? l.map(o => `<option value="${esc(o.v)}" ${o.v === cur ? 'selected' : ''}>${esc(o.label)}</option>`).join('') : `<option value="">${esc(i18n('— aucune photo —'))}</option>`}</select>`; };
        const anc = T.ancestors(tr, st.id, 3).map(a => tr.byId.get(a.id)).find(p => p && opts(p).length) || people.find(p => p.id !== st.id && opts(p).length) || people[0];
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('« Elle a les yeux de sa grand-mère » : choisis toi-même deux photos, dis ce qui se ressemble, et garde-les côte à côte. L’app ne cherche aucun visage : c’est ton œil qui compare. Tout reste sur cet ordinateur.'))}</p>`,
            controls: ro ? `<p class="h-l21-note">${esc(i18n('Consultation : les ressemblances notées sur cet ordinateur, sans rien changer.'))}</p>` : `<div class="h-l29g-row">
                ${G.whoSel(T, tr, st.id, i18n('Qui'), 'a')}<label>${esc(i18n('Sa photo'))}<span data-l29r-ph="pa">${photoSel('pa', st, '')}</span></label></div>
                <div class="h-l29g-row"><label>${esc(i18n('a…'))}<select name="trait" data-nosave>${TRAITS.map(t => `<option value="${esc(t)}">${esc(i18n(t))}</option>`).join('')}</select></label>
                <label>${esc(i18n('Ou tes mots'))}<input name="words" data-nosave maxlength="60" placeholder="${esc(i18n('la même façon de rire'))}"></label></div>
                <div class="h-l29g-row">${G.whoSel(T, tr, anc.id, i18n('de qui'), 'b')}<label>${esc(i18n('Sa photo'))}<span data-l29r-ph="pb">${photoSel('pb', anc, '')}</span></label></div>
                <div class="h-l29g-row"><button type="button" class="button" data-l29r-add>${esc(i18n('＋ Ajouter cette ressemblance'))}</button></div>`,
            draw: async () => {
                const pairs = store().filter(o => tr.byId.get(o.a) && tr.byId.get(o.b) && (!G.kiosk() || (H().safe(tr.byId.get(o.a)) && H().safe(tr.byId.get(o.b)))));
                if (!pairs.length) return {empty: T.empty(i18n('Pas encore de ressemblance notée.'), {icon: '👀', hint: ro ? '' : i18n('Choisis deux personnes, leurs photos, ce qui se ressemble, puis « ＋ Ajouter cette ressemblance ».')})};
                const img = async (p, v) => { const o = opts(p).find(z => z.v === v) || opts(p)[0]; return o ? ext.L21t.crop(o.src, o.box, 300, 380, 1.8) : ''; };
                for (const o of pairs) { const a = tr.byId.get(o.a), b = tr.byId.get(o.b); o.ia = await img(a, o.pa); o.ib = await img(b, o.pb); o.text = G.lookText(T, a, b, o, true); o.screen = G.lookText(T, a, b, o, false); }
                const r = H().r, x = H().x, pages = [];
                for (let i = 0; i < pairs.length; i += 2) { let s = i ? '' : `<text x="105" y="16" text-anchor="middle" font-size="9" font-weight="700" font-family="Georgia,serif">${x(i18n('Les ressemblances'))}</text>`;
                    pairs.slice(i, i + 2).forEach((o, k) => { const y0 = 24 + k * 136, a = tr.byId.get(o.a), b = tr.byId.get(o.b);
                        [[a, o.ia, 30], [b, o.ib, 110]].forEach(([p, u, X0]) => { const show = H().safe(p) && u;
                            s += show ? `<image href="${u}" x="${X0}" y="${y0}" width="70" height="89" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="${X0}" y="${y0}" width="70" height="89" fill="#eee"/><circle cx="${X0 + 35}" cy="${y0 + 34}" r="14" fill="#bbb"/><rect x="${X0 + 15}" y="${y0 + 52}" width="40" height="30" rx="14" fill="#bbb"/>`;
                            s += `<rect x="${X0}" y="${y0}" width="70" height="89" fill="none" stroke="#111" stroke-width="0.6"/><text x="${X0 + 35}" y="${y0 + 96}" text-anchor="middle" font-size="4">${x(H().wrap(G.lookName(T, p, o, p === a ? 'na' : 'nb'), 34)[0])}</text>`; });
                        s += H().lines(105, r(y0 + 108), H().wrap(o.text, 70).slice(0, 2), 5.4, 1.3, 'text-anchor="middle" font-style="italic" font-family="Georgia,serif"'); });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('Les ressemblances'), name: 'ressemblances', pairs};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div class="h-l29g-pairs" data-l29r-list>${res.pairs.map(o => { const a = tr.byId.get(o.a), b = tr.byId.get(o.b); return `<div class="h-l29g-pair" data-l29r="${esc(o.id)}"><div class="h-l29g-two">
                <figure>${o.ia ? `<img src="${o.ia}" alt="">` : '<img alt="">'}<figcaption>${esc(T.name(a))}</figcaption></figure><figure>${o.ib ? `<img src="${o.ib}" alt="">` : '<img alt="">'}<figcaption>${esc(T.name(b))}</figcaption></figure></div>
                <p>${esc(o.screen)}</p>${ro ? '' : `<button type="button" class="button small secondary" data-l29r-del="${esc(o.id)}">${esc(i18n('🗑 Retirer'))}</button>`}</div>`; }).join('')}</div>`)});
        if (!ro) {
            const f = c.form;
            f.addEventListener('change', e => { const w = e.target.name; if (w !== 'a' && w !== 'b') return; const slot = f.querySelector(`[data-l29r-ph="p${w}"]`); if (slot) slot.innerHTML = photoSel('p' + w, tr.byId.get(Number(e.target.value)), ''); });
            // sur le formulaire et la sortie eux-mêmes : l'atelier 📐 peut déplacer le contenu hors de host
            const onClick = e => {
                const add = e.target.closest('[data-l29r-add]'), del = e.target.closest('[data-l29r-del]');
                if (add) { const a = Number(f.elements.a.value), b = Number(f.elements.b.value); if (!a || !b || a === b) { T.fail?.(f.elements.b, i18n('Choisis deux personnes différentes.')); if (!T.fail) T.toast(i18n('Choisis deux personnes différentes.'), 'error'); return; }
                    const words = String(f.elements.words.value || '').trim().slice(0, 60), pairs = store();
                    pairs.push({id: 'r' + Date.now().toString(36), a, b, pa: f.elements.pa?.value || '', pb: f.elements.pb?.value || '', trait: words ? '' : f.elements.trait.value, words});
                    save(pairs); f.elements.words.value = ''; T.toast(i18n('Ressemblance ajoutée.'), 'success'); c.redraw(); return; }
                if (del) { const before = store(), pairs = before.filter(o => o.id !== del.dataset.l29rDel); save(pairs); c.redraw();
                    if (A().undoToast) A().undoToast(i18n('Ressemblance retirée.'), {undo: () => { save(before); c.redraw(); }}); else T.toast(i18n('Ressemblance retirée.')); }
            };
            f.addEventListener('click', onClick); host.querySelector('[data-l21-out]')?.addEventListener('click', onClick);
        }
        G.extra(host, T, c, []);
    }
    /** le nom écrit sous une photo : le nom si on peut la montrer ; sinon (sur ce qui s'imprime) « Une personne d'aujourd'hui » */
    G.lookName = (T, p) => G.shown(T, p);
    /** « Léa a les yeux de Marie LACOMBE » (print : une personne d'aujourd'hui n'est pas nommée) */
    G.lookText = (T, a, b, o, print) => { const na = print ? G.shown(T, a) : T.name(a), nb = print ? G.shown(T, b) : T.name(b);
        return o.words ? i18n('{a} a {trait} de {b}', {a: na, b: nb, trait: o.words}) : i18n('{a} a {trait} de {b}', {a: na, b: nb, trait: i18n(o.trait || TRAITS[0])}); };
    F.push({key: 'ressemblances', group: 'memoire', icon: '👀', title: 'Les ressemblances', desc: '« Elle a les yeux de sa grand-mère » : deux photos choisies par toi, côte à côte, et ce qui se ressemble. Rien ne cherche les visages : c’est ton œil qui compare.', render: renderLooks});
    ext.tresorRelated.ressemblances = [[i18n('🔍 Comparer deux photos (fondu, rideau)'), () => { const a = A(); if (a.state) a.state.comparisonMode = 'images'; a.setModule?.('comparaison'); }], [i18n('👤 Le visage de la lignée'), () => ext.tresors.open('visage')]];
})();
