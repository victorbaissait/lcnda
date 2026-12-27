/**
 * ✨ Trésors — lot 21 ter (1/4) : 🎨 Créer. Les aides communes du lot 21 ter (ext.L21t) sont ici, lues par lot21ter-b, -c et -d ;
 * celles du lot 21 (ext.L21 : planches A4, aperçu, impression, filtres « vivants / confidentiel ») sont reprises telles quelles.
 * Nouveaux : boules de Noël à portraits, cartes de vœux, BD de l'ancêtre, roman-photo, vitrail de l'arbre (en éventail), perles à
 * repasser, livre photo d'une année, folioscope (une personne qui vieillit), cube photo à plier, arbre en papier découpé, bracelet des
 * générations, le nom en morse, en braille et en alphabet manuel (schémas dessinés pour l'app), diplôme du petit généalogiste, discours
 * de mariage, page hommage d'un défunt.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime (H.safe) ; tout est dessiné dans le navigateur (SVG, canvas),
 * rien ne part sur Internet ; motifs d'hiver neutres (flocons, sapins, guirlandes), aucun symbole religieux ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const H = () => ext.L21;
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;

    /* ═════════ Les aides communes du lot 21 ter (ext.L21t) ═════════ */
    const CSS = `.h-l21t-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,92px),1fr));gap:6px;max-height:260px;overflow:auto;min-width:0;width:100%}
.h-l21t-pick label{display:grid;gap:2px;font-size:11px;border:2px solid var(--ink,#111);padding:3px;background:var(--card-bg,#fff);cursor:pointer;min-width:0;overflow-wrap:anywhere}
.h-l21t-pick img{width:100%;height:64px;object-fit:cover;display:block}
.h-l21t-pick input:checked+img{outline:4px solid var(--blue,#2a7de1)}
.h-l21t-wide{flex:1 1 100%;min-width:0}
.h-l21t-wide textarea{width:100%;box-sizing:border-box}
.h-l21t-play{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:14px;min-width:0;overflow-wrap:anywhere}
.h-l21t-play .h-l21t-q{font-size:clamp(18px,4.5vw,24px);font-weight:700;margin:6px 0 12px}
.h-l21t-btns{display:flex;flex-wrap:wrap;gap:8px}
label+.h-l21t-btns{margin-top:10px}
.h-l21t-btns .button{min-width:0}
.h-l21t-ok{color:#1e6b2f;font-weight:700}.h-l21t-ko{color:#9b1c1c;font-weight:700}
:root[data-theme="dark"] .h-l21t-ok{color:#7fd88f}:root[data-theme="dark"] .h-l21t-ko{color:#ff9b9b}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l21t-ok{color:#7fd88f}:root:not([data-theme="light"]) .h-l21t-ko{color:#ff9b9b}}
.h-l21t-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px}
.h-l21t-canvas{max-width:100%;height:auto;display:block;border:2px solid var(--ink,#111);background:#fff;touch-action:manipulation}
.h-l21t-score{display:flex;flex-wrap:wrap;gap:6px 14px;font-weight:700}
.h-l21t-svgbox{border:2px solid var(--ink,#111);background:#fff;min-width:0}
.h-l21t-svgbox svg{display:block;width:100%;height:auto}
.h-l21t-kept-form{margin-bottom:12px}`;
    const injectCss = () => { H().injectCss(); if (document.getElementById('h-l21t-css')) return; const st = document.createElement('style'); st.id = 'h-l21t-css'; st.textContent = CSS; document.head.appendChild(st); };
    const L = ext.L21t = {N, esc, i18n, ro, kiosk, injectCss};
    /** un fichier de données livré avec l'app (assets/data, compressé ou non), lu une fois ; null s'il manque */
    const cache = {};
    L.data = file => (cache[file] = cache[file] || fetch(`assets/data/${file}`, {credentials: 'same-origin'}).then(async r => {
        if (!r.ok) return null; const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') return null;
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }).catch(() => { delete cache[file]; return null; }));
    /** un lien ↗ vers la recherche de Wikipédia (le bon article, quel que soit son titre exact) */
    L.wps = (q, label) => H().src(`https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`, label || i18n('Wikipédia : {q}', {q}));
    /** les photos de famille (images, pas les documents) où ne paraissent que des personnes qu'on peut montrer (ni vivant ni confidentiel) */
    L.photos = async (T, tr) => {
        const r = await T.api('mode_simple_data').catch(() => null);
        return (r?.media || []).filter(m => m && !m.doc && (m.src || m.thumb) && (m.people || []).length && m.people.every(id => H().safe(tr.byId.get(id))))
            .map(m => ({id: m.id, title: m.title || '', y: m.date?.y || null, src: m.src || m.thumb, thumb: m.thumb || m.src, people: m.people, faces: (m.faces || []).filter(f => H().safe(tr.byId.get(f.p)))}));
    };
    /** une image recadrée (box : x, y, w, h en %) et remplie dans w × h pixels → data: (reste dans les SVG téléchargés) */
    L.crop = (src, box, w, h, pad = 1.8) => new Promise(res => { const img = new Image(); img.onload = () => {
        const iw = img.naturalWidth, ih = img.naturalHeight; let sx = 0, sy = 0, sw = iw, sh = ih;
        if (box && box.w > 0 && box.h > 0) { const cx = (box.x + box.w / 2) / 100 * iw, cy = (box.y + box.h / 2) / 100 * ih; sw = Math.min(iw, box.w / 100 * iw * pad); sh = Math.min(ih, box.h / 100 * ih * pad); sx = Math.max(0, Math.min(iw - sw, cx - sw / 2)); sy = Math.max(0, Math.min(ih - sh, cy - sh / 2)); }
        const k = Math.max(w / sw, h / sh), dw = w / k, dh = h / k; sx += (sw - dw) / 2; sy += (sh - dh) / 2;
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
        try { x.drawImage(img, sx, sy, dw, dh, 0, 0, w, h); res(c.toDataURL('image/jpeg', 0.86)); } catch (_) { res(''); } }; img.onerror = () => res(''); img.src = src; });
    /** ce trésor parle des vivants d'aujourd'hui : rien en mode consultation (ni chez un invité du réseau local) */
    L.noKiosk = (host, T) => { injectCss(); host.innerHTML = T.empty(i18n('Pas en mode consultation : ce trésor parle des vivants d’aujourd’hui.'), {icon: '🔒'}); };
    /** le nombre de jours depuis 1970 (le même tirage toute la journée) */
    L.day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); // le jour change à minuit ici, pas à Londres
    /** des petits motifs d'hiver (SVG) : flocon, sapin ; aucun symbole religieux */
    L.flake = (x, y, s, c = '#fff', w = 0.5) => `<g transform="translate(${H().r(x)} ${H().r(y)})" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none">${[0, 60, 120].map(a => `<g transform="rotate(${a})"><line x1="${-s}" y1="0" x2="${s}" y2="0"/><path d="M${H().r(s * .55)},0 l${H().r(s * .25)},${H().r(-s * .25)} M${H().r(s * .55)},0 l${H().r(s * .25)},${H().r(s * .25)} M${H().r(-s * .55)},0 l${H().r(-s * .25)},${H().r(-s * .25)} M${H().r(-s * .55)},0 l${H().r(-s * .25)},${H().r(s * .25)}"/></g>`).join('')}</g>`;
    L.fir = (x, y, s, c = '#1e6b3a') => { const r = H().r; return `<g><path d="M${r(x)},${r(y - s)} L${r(x + .45 * s)},${r(y - .45 * s)} L${r(x + .25 * s)},${r(y - .45 * s)} L${r(x + .6 * s)},${r(y)} L${r(x - .6 * s)},${r(y)} L${r(x - .25 * s)},${r(y - .45 * s)} L${r(x - .45 * s)},${r(y - .45 * s)} Z" fill="${c}"/><rect x="${r(x - .08 * s)}" y="${r(y)}" width="${r(.16 * s)}" height="${r(.2 * s)}" fill="#6d4c41"/></g>`; };
    /**
     * un trésor « gardé » (tresor_items) : le formulaire (sauf en lecture seule), la liste, « Supprimer » avec ↶ Annuler, et l'impression.
     * cfg : {kind, fields: [{n, l, t: text|date|number|area|person|select, req, ph, max, opts, list, wide}], title(el) → titre, item(x, tr) → html,
     *        sort(a, b), print, empty, icon, intro, hidden (pas en consultation), onSave(data, el) → data en plus}
     */
    L.kept = async (host, T, cfg) => {
        injectCss(); if (cfg.hidden && kiosk()) return L.noKiosk(host, T);
        const tr = await T.tree(), today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), people = tr.people.filter(H().safe);
        const field = f => { const req = f.req ? ' required' : '', ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '', mx = ` maxlength="${f.max || 120}"`;
            const inner = f.t === 'area' ? `<textarea name="${f.n}" rows="${f.rows || 3}"${mx}${req}${ph}></textarea>` : f.t === 'date' ? `<input type="date" name="${f.n}" value="${f.today === false ? '' : today}"${req}>`
                : f.t === 'number' ? `<input type="number" name="${f.n}" min="${f.min ?? 0}" max="${f.mx ?? 9999}" style="width:6.5em"${req}${ph}>` : f.t === 'person' ? `<select name="${f.n}"${req}><option value="">${esc(i18n('(personne)'))}</option>${H().personOptions(T, people, null)}</select>`
                : f.t === 'select' ? `<select name="${f.n}">${f.opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>` : `<input name="${f.n}"${mx}${req}${ph}${f.list ? ` list="l21t-${cfg.kind}-${f.n}"` : ''}>${f.list ? `<datalist id="l21t-${cfg.kind}-${f.n}">${f.list.map(o => `<option>${esc(o)}</option>`).join('')}</datalist>` : ''}`;
            return `<label${f.wide || f.t === 'area' ? ' class="h-l21t-wide"' : ''}>${esc(f.l)}${inner}</label>`; };
        const draw = async () => {
            let items = await T.items(cfg.kind).catch(() => []); if (cfg.sort) items = items.slice().sort(cfg.sort);
            host.innerHTML = `${cfg.intro || ''}${ro() ? '' : `<form class="h-l21-panel h-l21-form h-l21t-kept-form h-tr-noprint" data-kept-form="${cfg.kind}">${cfg.fields.map(field).join('')}<button class="button" type="submit">${esc(cfg.add || i18n('＋ Ajouter'))}</button></form>`}
                ${items.length ? `<div data-kept-list="${cfg.kind}">${cfg.list ? cfg.list(items, tr) : `<ul class="h-l21-list">${items.map(x => `<li data-kept="${x.id}">${cfg.item(x, tr)}${ro() ? '' : ` <button type="button" class="h-tr-link h-tr-noprint" data-kept-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</li>`).join('')}</ul>`}</div>` : T.empty(cfg.empty, {icon: cfg.icon || '✨'})}
                ${cfg.note ? `<p class="h-l21-note">${esc(cfg.note)}</p>` : ''}`;
            const listEl = host.querySelector('[data-kept-list]');
            T.actions(host, {print: items.length ? {attrs: 'data-l21-print', run: () => (cfg.print ? cfg.print(items, tr) : T.printNode(cfg.printTitle, listEl, cfg.printCss || ''))} : null, more: cfg.more || []});
            cfg.after?.(host, items, tr);
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-kept-form]'); if (!f) return; e.preventDefault(); const el = f.elements, data = {};
            for (const x of cfg.fields) { const v = String(el[x.n]?.value ?? '').trim(); if (x.req && !v) return T.fail(el[x.n], i18n('Ce champ est à remplir.')); data[x.n] = x.t === 'number' ? (v === '' ? null : Number(v)) : v; }
            const extra = cfg.onSave ? await cfg.onSave(data, el) : null; if (extra === false) return;
            const pid = Number(cfg.fields.find(x => x.t === 'person' && x.n === 'person') ? data.person : 0) || 0;
            await T.save({kind: cfg.kind, title: cfg.title(data).slice(0, 290), body: String(data[cfg.body] || ''), person_id: pid || null, data: {...data, ...(extra || {})}});
            T.toast(i18n('Gardé.'), 'success'); await draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-kept-del]'); if (d) T.removeUndo(Number(d.dataset.keptDel), {after: draw}); });
        await draw();
    };
    /** quelques lignes d'un texte dans une page A4 (pages suivantes si besoin) → [svg] */
    L.textPages = (title, paras, {size = 4.6, width = 78, sub = ''} = {}) => {
        const lines = []; paras.forEach(p => { H().wrap(p, width).forEach(l => lines.push(l)); lines.push(''); });
        const per = Math.floor(240 / (size * 1.45)), pages = [];
        for (let i = 0; i < Math.max(1, lines.length); i += per) pages.push(H().a4(`${i ? '' : `<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700">${H().x(title)}</text>${sub ? `<text x="105" y="32" text-anchor="middle" font-size="4" fill="#555">${H().x(sub)}</text>` : ''}`}${H().lines(20, i ? 22 : 44, lines.slice(i, i + per), size, 1.45)}<text x="105" y="288" text-anchor="middle" font-size="3.5" fill="#777">${pages.length + 1}</text>`));
        return pages;
    };
    const PAL = [['rouge', '#b3261e'], ['vert', '#1e6b3a'], ['bleu', '#1f4e9a'], ['or', '#a87b12']];
    const palSeg = (cur = 'rouge') => `<div><span class="pk-lab">${esc(i18n('La couleur'))}</span>${H().seg('col', PAL.map(([k]) => [k, i18n({rouge: N('Rouge'), vert: N('Vert'), bleu: N('Bleu'), or: N('Doré')}[k])]), cur)}</div>`;
    L.palSeg = palSeg; L.PAL = PAL;
    const colOf = form => (PAL.find(([k]) => k === H().segVal(form, 'col')) || PAL[0])[1];

    /* ═════════ 🎄 1. Les boules de Noël à portraits ═════════ */
    async function renderBaubles(host, T) {
        injectCss(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une boule de papier par ancêtre : imprime sur du papier épais, découpe les ronds, colle le recto et le verso de part et d’autre d’un fil. Des motifs d’hiver seulement (flocons, sapins), pas de symbole religieux.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H().seg('gen', [['2', i18n('2 générations')], ['3', i18n('3 générations')], ['4', i18n('4 générations')]], '3')}</div>
                <div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('mo', [['flocons', i18n('❄️ Flocons')], ['sapins', i18n('🌲 Sapins')], ['points', i18n('⚪ Points')]], 'flocons')}</div>${palSeg()}
                <label class="checkbox-line"><input type="checkbox" name="verso" checked> ${esc(i18n('Une page de verso (le motif seul)'))}</label>`,
            draw: form => {
                const list = H().lineage(T, tr, Number(H().segVal(form, 'gen')) || 3); if (!list.length) return null;
                const col = colOf(form), mo = H().segVal(form, 'mo'), R = 34, pages = [], backs = [];
                const motif = (cx, cy) => { let s = ''; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, x = cx + Math.cos(a) * (R - 5), y = cy + Math.sin(a) * (R - 5); s += mo === 'sapins' ? L.fir(x, y + 2.5, 5, '#fff') : mo === 'points' ? `<circle cx="${H().r(x)}" cy="${H().r(y)}" r="1.6" fill="#fff"/>` : L.flake(x, y, 2.6, '#fff', 0.4); } return s; };
                const ball = (p, i, cx, cy, back) => `<g data-ball="${p ? p.id : 'v'}"><circle cx="${cx}" cy="${cy}" r="${R + 1.5}" fill="none" stroke="#999" stroke-width="0.3" stroke-dasharray="1.5 1"/><rect x="${cx - 6}" y="${cy - R - 7}" width="12" height="8" fill="#c9a227" stroke="#111" stroke-width="0.4"/><circle cx="${cx}" cy="${cy - R - 4.5}" r="1.4" fill="#fff" stroke="#111" stroke-width="0.3"/>
                    <circle cx="${cx}" cy="${cy}" r="${R}" fill="${col}" stroke="#111" stroke-width="0.6"/>${motif(cx, cy)}
                    ${back ? `<text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="7" fill="#fff" font-style="italic">${H().x(String(new Date().getFullYear()))}</text>` : `<defs><clipPath id="l21t-b${i}"><circle cx="${cx}" cy="${cy - 2}" r="19"/></clipPath><path id="l21t-bt${i}" d="M${cx - 25},${cy + 8} A25,25 0 0,0 ${cx + 25},${cy + 8}"/></defs>
                    <circle cx="${cx}" cy="${cy - 2}" r="19.6" fill="#fff"/>${T.portraitUrl(p) ? `<image href="${esc(T.portraitUrl(p))}" x="${cx - 19}" y="${cy - 21}" width="38" height="38" preserveAspectRatio="xMidYMid slice" clip-path="url(#l21t-b${i})"/>` : `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="15" fill="${col}">${H().x(`${(p.first || '?')[0]}${(p.last || '')[0] || ''}`)}</text>`}
                    <text font-size="4.2" font-weight="700" fill="#fff"><textPath href="#l21t-bt${i}" startOffset="50%" text-anchor="middle">${H().x(`${p.first || ''} ${(p.last || '').toUpperCase()}`.trim())}</textPath></text><text x="${cx}" y="${cy + 30}" text-anchor="middle" font-size="3.4" fill="#fff">${H().x(T.life(p))}</text>`}</g>`;
                for (let i = 0; i < list.length; i += 6) { const chunk = list.slice(i, i + 6);
                    pages.push(H().a4(chunk.map((x, k) => ball(x.p, i + k, 55 + (k % 2) * 100, 55 + Math.floor(k / 2) * 92, false)).join('')));
                    if (form.elements.verso.checked) backs.push(H().a4(chunk.map((x, k) => ball(null, i + k, 155 - (k % 2) * 100, 55 + Math.floor(k / 2) * 92, true)).join(''))); }
                return {pages: [...pages, ...backs], title: i18n('Les boules de Noël de la famille'), name: 'boules-portraits'};
            }});
    }
    F.push({key: 'boules-noel', group: 'creer', icon: '🎄', title: 'Les boules de Noël à portraits', desc: 'Une boule de papier par ancêtre, avec son portrait (ou ses initiales), son nom et ses dates, à découper et à suspendre. Motifs d’hiver neutres.', render: renderBaubles});

    /* ═════════ 💌 2. Les cartes de vœux ═════════ */
    const WISH = [['voeux', N('Meilleurs vœux')], ['annee', N('Bonne année {y}')], ['fetes', N('Joyeuses fêtes')]];
    async function renderWishes(host, T) {
        injectCss(); const tr = await T.tree(), pics = tr.people.filter(p => H().safe(p) && p.portrait), now = new Date(), y0 = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
        const fam = H().surname(T, tr) || 'MAZAUD';
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une feuille A4 en paysage, pliée en deux : la carte au format A5. Le recto, puis l’intérieur (à imprimer au verso, bord court).'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le titre'))}</span>${H().seg('t', WISH.map(([k, l]) => [k, i18n(l, {y: String(y0)})]), 'voeux')}</div>
                <div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('mo', [['neige', i18n('❄️ Flocons')], ['sapins', i18n('🌲 Sapins')], ['guirlande', i18n('〰️ Guirlande')], ['hiver', i18n('🏔️ Paysage d’hiver')]], 'neige')}</div>${palSeg('bleu')}
                <label>${esc(i18n('L’image'))}<select name="pic"><option value="names">${esc(i18n('❄️ Les prénoms de la famille en flocons'))}</option>${pics.map(p => `<option value="${p.id}">${esc(i18n('📷 Portrait de {name}', {name: T.name(p)}))}</option>`).join('')}</select></label>
                <label>${esc(i18n('L’année'))}<input type="number" name="y" value="${y0}" min="1900" max="2200" style="width:6.5em"></label>
                <label class="h-l21t-wide">${esc(i18n('Le message à l’intérieur'))}<textarea name="msg" rows="3" maxlength="400">${esc(i18n('Que cette nouvelle année vous apporte la santé, la joie et de belles retrouvailles en famille.'))}</textarea></label>
                <label>${esc(i18n('Signé'))}<input name="sig" maxlength="60" value="${esc(i18n('La famille {name}', {name: fam}))}"></label>`,
            draw: form => {
                const col = colOf(form), mo = H().segVal(form, 'mo'), y = Number(form.elements.y.value) || y0, t = (WISH.find(([k]) => k === H().segVal(form, 't')) || WISH[0])[1], title = i18n(t, {y: String(y)}), p = tr.byId.get(Number(form.elements.pic.value));
                const X = 148.5; let deco = '';
                if (mo === 'neige') for (let k = 0; k < 26; k++) { const R = T.rng(k * 7 + 3); deco += L.flake(X + 8 + R() * 132, 10 + R() * 190, 2 + R() * 4, col, 0.5); }
                if (mo === 'sapins') for (let k = 0; k < 7; k++) deco += L.fir(X + 14 + k * 20, 196, 14 + (k % 3) * 5, col);
                if (mo === 'guirlande') { deco += `<path d="M${X},18 ${Array.from({length: 8}, (_, k) => `Q${X + 9 + k * 18.5},${k % 2 ? 6 : 32} ${X + 18.5 * (k + 1)},18`).join(' ')}" fill="none" stroke="#2e5e2e" stroke-width="1.2"/>`; for (let k = 0; k < 16; k++) deco += `<circle cx="${H().r(X + 9 + k * 9.2)}" cy="${18 + (k % 2 ? 4 : 7)}" r="2.4" fill="${['#b3261e', '#a87b12', '#1f4e9a', '#1e6b3a'][k % 4]}"/>`; }
                if (mo === 'hiver') deco += `<path d="M${X},170 Q${X + 40},150 ${X + 80},168 T${X + 148.5},162 V210 H${X} Z" fill="#eef4fb" stroke="${col}" stroke-width="0.8"/>${[30, 70, 110].map((x, k) => `<g><rect x="${X + x}" y="${172 - k * 2}" width="18" height="13" fill="#fff" stroke="${col}" stroke-width="0.6"/><path d="M${X + x - 2},${172 - k * 2} L${X + x + 9},${164 - k * 2} L${X + x + 20},${172 - k * 2} Z" fill="${col}"/><rect x="${X + x + 7}" y="${178 - k * 2}" width="4" height="7" fill="${col}"/></g>`).join('')}${L.flake(X + 20, 30, 4, col)}${L.flake(X + 120, 40, 5, col)}`;
                const firsts = [...new Set(tr.people.filter(H().safe).map(q => (q.first || '').split(/[\s-]/)[0]).filter(Boolean))].slice(0, 14);
                const img = p ? `<rect x="${X + 39}" y="58" width="70" height="86" fill="#fff" stroke="#111" stroke-width="0.6"/><image href="${esc(T.portraitUrl(p))}" x="${X + 42}" y="61" width="64" height="80" preserveAspectRatio="xMidYMid slice"/><text x="${X + 74}" y="151" text-anchor="middle" font-size="4">${H().x(T.name(p))}</text>`
                    : firsts.map((f, k) => `<text x="${H().r(X + 74 + Math.cos(k * 2.4) * (12 + k * 3.2))}" y="${H().r(100 + Math.sin(k * 2.4) * (8 + k * 2.6))}" text-anchor="middle" font-size="${6.5 - k * 0.2}" fill="${col}" font-style="italic">${H().x(f)}</text>`).join('') + L.flake(X + 74, 100, 6, col, 0.8);
                const front = H().a4(`<line x1="${X}" y1="0" x2="${X}" y2="210" stroke="#bbb" stroke-width="0.3" stroke-dasharray="2 2"/>${deco}<text x="${X + 74}" y="44" text-anchor="middle" font-size="13" font-weight="700" fill="${col}">${H().x(title)}</text>${img}
                    <text x="${X / 2}" y="190" text-anchor="middle" font-size="3.6" fill="#777">${H().x(i18n('Une carte de la famille {name}', {name: fam}))}</text>`, true);
                const inside = H().a4(`<line x1="${X}" y1="0" x2="${X}" y2="210" stroke="#bbb" stroke-width="0.3" stroke-dasharray="2 2"/>${L.flake(X / 2, 100, 14, col, 0.6)}${H().lines(X + 16, 70, H().wrap(form.elements.msg.value, 38), 6, 1.5, 'font-style="italic"')}<text x="${X + 74}" y="170" text-anchor="middle" font-size="6">${H().x(form.elements.sig.value)}</text>`, true);
                return {pages: [front, inside], land: true, title, name: `carte-voeux-${y}`};
            }});
    }
    F.push({key: 'cartes-voeux', group: 'creer', icon: '💌', title: 'Les cartes de vœux de la famille', desc: 'Une carte à plier, avec un portrait ou les prénoms de la famille en flocons, des motifs d’hiver et ton message : à imprimer recto verso.', render: renderWishes});

    /* ═════════ 💬 3. La BD de l'ancêtre ═════════ */
    /** un petit personnage dessiné (âge : enfant, adulte, vieux ; femme : jupe et fichu, homme : chapeau) */
    const figure = (x, y, s, p, age = 'adult') => { const r = H().r, f = p?.gender === 'female', k = age === 'child' ? 0.62 : age === 'baby' ? 0.4 : 1, S = s * k, skin = '#f1c9a5';
        return `<g stroke="#111" stroke-width="${r(0.35 * k + 0.15)}"><circle cx="${r(x)}" cy="${r(y - S * 1.55)}" r="${r(S * .28)}" fill="${skin}"/>${f ? `<path d="M${r(x - S * .3)},${r(y - S * 1.6)} Q${r(x)},${r(y - S * 2.05)} ${r(x + S * .3)},${r(y - S * 1.6)} Z" fill="#7a2f2f"/><path d="M${r(x - S * .22)},${r(y - S * 1.25)} L${r(x - S * .45)},${r(y - S * .25)} L${r(x + S * .45)},${r(y - S * .25)} L${r(x + S * .22)},${r(y - S * 1.25)} Z" fill="#5a6e9e"/>`
            : `<rect x="${r(x - S * .32)}" y="${r(y - S * 1.92)}" width="${r(S * .64)}" height="${r(S * .1)}" fill="#333"/><rect x="${r(x - S * .2)}" y="${r(y - S * 2.12)}" width="${r(S * .4)}" height="${r(S * .22)}" fill="#333"/><rect x="${r(x - S * .25)}" y="${r(y - S * 1.25)}" width="${r(S * .5)}" height="${r(S * .6)}" fill="#3d5a3d"/>`}
            <line x1="${r(x - S * .12)}" y1="${r(y - S * (f ? .25 : .65))}" x2="${r(x - S * .15)}" y2="${r(y)}"/><line x1="${r(x + S * .12)}" y1="${r(y - S * (f ? .25 : .65))}" x2="${r(x + S * .15)}" y2="${r(y)}"/>${age === 'old' ? `<line x1="${r(x + S * .45)}" y1="${r(y - S * .9)}" x2="${r(x + S * .5)}" y2="${r(y)}" stroke-width="0.8"/>` : ''}</g>`; };
    const SCENE = {
        birth: (x, y, w, h, p) => `<path d="M${x + w * .25},${y + h * .62} a${w * .25},${h * .2} 0 0,0 ${w * .5},0 Z" fill="#d7b98e" stroke="#111" stroke-width="0.4"/><path d="M${x + w * .22},${y + h * .82} q${w * .28},${h * .08} ${w * .56},0" fill="none" stroke="#111" stroke-width="0.6"/><circle cx="${x + w * .42}" cy="${y + h * .58}" r="${h * .06}" fill="#f1c9a5" stroke="#111" stroke-width="0.3"/>`,
        child: (x, y, w, h, p) => `<rect x="${x + w * .62}" y="${y + h * .32}" width="${w * .14}" height="${h * .3}" fill="#fff3c4" stroke="#111" stroke-width="0.3"/><path d="M${x + w * .69},${y + h * .36} q${w * .02},${-h * .06} 0,${-h * .08}" stroke="#e67e22" stroke-width="0.8" fill="none"/>${figure(x + w * .38, y + h * .9, h * .4, p, 'child')}`,
        work: (x, y, w, h, p) => { const o = H().fold(p?.occ); const tool = /cultiv|labour|paysan|ferm|vigner|journal/.test(o) ? `<path d="M${x + w * .7},${y + h * .9} l${w * .02},${-h * .5} m0,0 l${-w * .03},${-h * .05} m${w * .03},${h * .05} l${w * .03},${-h * .05}" stroke="#6d4c41" stroke-width="0.8" fill="none"/>${[0, 1, 2].map(k => `<path d="M${x + w * (.8 + k * .05)},${y + h * .9} q${w * .01},${-h * .2} ${w * .03},${-h * .3}" stroke="#a87b12" stroke-width="0.6" fill="none"/>`).join('')}`
                : /forge|marechal|serrur/.test(o) ? `<path d="M${x + w * .62},${y + h * .7} h${w * .26} v${h * .06} h${-w * .06} v${h * .14} h${-w * .14} v${-h * .14} h${-w * .06} Z" fill="#555" stroke="#111" stroke-width="0.3"/>`
                : /coutur|tailleu|tiss|fil|lingere|repass/.test(o) ? `<rect x="${x + w * .66}" y="${y + h * .58}" width="${w * .12}" height="${h * .18}" fill="#c0392b" stroke="#111" stroke-width="0.3"/><line x1="${x + w * .82}" y1="${y + h * .5}" x2="${x + w * .9}" y2="${y + h * .78}" stroke="#111" stroke-width="0.4"/>`
                : `<rect x="${x + w * .58}" y="${y + h * .68}" width="${w * .34}" height="${h * .06}" fill="#8d6e63" stroke="#111" stroke-width="0.3"/><line x1="${x + w * .62}" y1="${y + h * .74}" x2="${x + w * .62}" y2="${y + h * .9}" stroke="#111" stroke-width="0.4"/><line x1="${x + w * .88}" y1="${y + h * .74}" x2="${x + w * .88}" y2="${y + h * .9}" stroke="#111" stroke-width="0.4"/>`;
            return tool + figure(x + w * .38, y + h * .9, h * .4, p); },
        wedding: (x, y, w, h, p, o) => `<path d="M${x + w * .2},${y + h * .9} V${y + h * .5} Q${x + w * .5},${y + h * .18} ${x + w * .8},${y + h * .5} V${y + h * .9}" fill="none" stroke="#1e6b3a" stroke-width="0.9"/>${[0.25, 0.4, 0.6, 0.75].map(t => `<circle cx="${x + w * t}" cy="${y + h * (0.42 - Math.sin(t * Math.PI) * 0.12)}" r="1.1" fill="#e991a8"/>`).join('')}${figure(x + w * .4, y + h * .9, h * .38, p)}${figure(x + w * .6, y + h * .9, h * .38, o || {gender: p?.gender === 'female' ? 'male' : 'female'})}`,
        family: (x, y, w, h, p) => `${figure(x + w * .3, y + h * .9, h * .4, p)}${figure(x + w * .5, y + h * .9, h * .4, {gender: 'male'}, 'child')}${figure(x + w * .65, y + h * .9, h * .4, {gender: 'female'}, 'child')}${figure(x + w * .78, y + h * .9, h * .4, {gender: 'male'}, 'baby')}`,
        old: (x, y, w, h, p) => `<rect x="${x + w * .58}" y="${y + h * .62}" width="${w * .2}" height="${h * .05}" fill="#8d6e63" stroke="#111" stroke-width="0.3"/><rect x="${x + w * .58}" y="${y + h * .4}" width="${w * .03}" height="${h * .5}" fill="#8d6e63" stroke="#111" stroke-width="0.3"/>${figure(x + w * .4, y + h * .9, h * .4, p, 'old')}`,
    };
    L.figure = figure;
    /** les cases de la BD : [{scene, cap, say}] tirées de la fiche (dates, lieux, métier, mariage, enfants, âge) */
    L.comic = (T, tr, p) => {
        const g = (m, f, v) => T.g(p, m, f, v), out = [], at = T.place(tr, p.bplace);
        out.push({scene: 'birth', cap: p.by ? String(p.by) : '', say: p.by ? (at ? g('Je suis né {when}, à {place} !', 'Je suis née {when}, à {place} !', {when: T.on(p.bd, p.by), place: at}) : g('Je suis né {when} !', 'Je suis née {when} !', {when: T.on(p.bd, p.by)})) : g('Je suis né il y a bien longtemps…', 'Je suis née il y a bien longtemps…')});
        if (p.by && p.by < 1920) out.push({scene: 'child', cap: String(p.by + 8), say: i18n('Pas d’électricité à la maison : le soir, on s’éclaire à la bougie ou à la lampe à pétrole.')});
        if (p.occ) out.push({scene: 'work', cap: p.by ? String(p.by + 20) : '', say: g('Plus tard, je suis devenu {occ}.', 'Plus tard, je suis devenue {occ}.', {occ: p.occ})});
        (tr.fams.get(p.id) || []).slice(0, 1).forEach(fa => { const o = tr.byId.get(fa.a === p.id ? fa.b : fa.a); if (H().safe(o)) out.push({scene: 'wedding', other: o, cap: fa.my ? String(fa.my) : '', say: fa.my ? i18n('{name} et moi, nous nous sommes mariés {when}.', {name: o.first || T.name(o), when: T.on(fa.md, fa.my)}) : i18n('{name} et moi, nous nous sommes mariés.', {name: o.first || T.name(o)})}); });
        const kids = [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(Boolean);
        if (kids.length) { const named = kids.filter(H().safe).map(k => k.first).filter(Boolean); out.push({scene: 'family', cap: '', say: named.length ? i18n('Nous avons eu {n} enfant(s) : {list}.', {n: String(kids.length), list: T.and(named.slice(0, 5))}) : i18n('Nous avons eu {n} enfant(s).', {n: String(kids.length)})}); }
        const age = p.by && p.dy ? p.dy - p.by : null; if (age != null) out.push({scene: 'old', cap: String(p.dy), say: i18n('J’ai vécu jusqu’à {n} ans. Et toi, que feras-tu de ta vie ?', {n: String(age)})});
        return out.slice(0, 6);
    };
    const bubble = (x, y, w, lines, size) => { const h = lines.length * size * 1.3 + 4; return `<path d="M${x},${y} h${w} v${H().r(h)} h${-w * .6} l-4,5 l1,-5 h${-w * .4 + 3} Z" fill="#fff" stroke="#111" stroke-width="0.5"/>${H().lines(x + 2.5, y + size + 1.2, lines, size, 1.3)}`; };
    async function renderComic(host, T) {
        injectCss(); const tr = await T.tree(), list = tr.people.filter(H().safe); if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '💬'}); return; }
        const def = list.filter(p => p.occ && p.by).sort((a, b) => a.by - b.by)[0] || list[0];
        H().creation(host, T, {controls: `<label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label><div><span class="pk-lab">${esc(i18n('Les couleurs'))}</span>${H().seg('c', [['col', i18n('🎨 En couleurs')], ['nb', i18n('🖍️ À colorier')]], 'col')}</div>`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null;
                const cases = L.comic(T, tr, p), W = 88, Hh = 78, title = i18n('La vie de {name} en bande dessinée', {name: T.name(p)});
                let s = `<text x="105" y="16" text-anchor="middle" font-size="8" font-weight="700">${H().x(title)}</text>`;
                cases.forEach((c, i) => { const x = 13 + (i % 2) * (W + 8), y = 24 + Math.floor(i / 2) * (Hh + 8);
                    s += `<g data-case="${c.scene}"><rect x="${x}" y="${y}" width="${W}" height="${Hh}" fill="${['#fdf6e3', '#eef4fb', '#f4efe6'][i % 3]}" stroke="#111" stroke-width="1"/>${SCENE[c.scene](x, y, W, Hh, p, c.other)}${c.cap ? `<rect x="${x}" y="${y}" width="16" height="7" fill="#fff3c4" stroke="#111" stroke-width="0.5"/><text x="${x + 8}" y="${y + 5}" text-anchor="middle" font-size="4" font-weight="700">${H().x(c.cap)}</text>` : ''}${bubble(x + 20, y + 4, W - 24, H().wrap(c.say, 34).slice(0, 4), 3.6)}</g>`; });
                let svg = H().a4(s); if (H().segVal(form, 'c') === 'nb') svg = svg.replace(/fill="#(?!fff"|111"|fff3c4")[0-9a-f]{6}"/gi, 'fill="#fff"');
                return {pages: [svg], title, name: `bd-${p.first || 'ancetre'}`};
            }});
    }
    F.push({key: 'bd-ancetre', group: 'creer', icon: '💬', title: 'La BD de l’ancêtre', desc: 'Sa vie en six cases dessinées, avec des bulles tirées de sa fiche : naissance, enfance, métier, mariage, enfants. En couleurs ou à colorier.', render: renderComic});

    /* ═════════ 📷 4. Le roman-photo ═════════ */
    async function renderPhotoNovel(host, T) {
        injectCss(); const tr = await T.tree(), photos = await L.photos(T, tr);
        if (!photos.length) { host.innerHTML = T.empty(i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '📷', hint: i18n('Rattache des photos aux fiches des personnes disparues (Médias) : elles viendront ici.')}); return; }
        const pick = photos.slice(0, 40);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Choisis jusqu’à six photos, puis écris une bulle par case (une ligne par case). Les photos restent sur cet ordinateur.'))}</p>`,
            controls: `<label class="h-l21t-wide">${esc(i18n('Le titre'))}<input name="title" maxlength="60" value="${esc(i18n('Un dimanche chez les {name}', {name: H().surname(T, tr) || 'MAZAUD'}))}"></label>
                <div class="h-l21t-wide"><span class="pk-lab">${esc(i18n('Les photos (six au plus)'))}</span><div class="h-l21t-pick" data-rp-pick>${pick.map((m, i) => `<label><input type="checkbox" name="ph" value="${m.id}" ${i < 6 ? 'checked' : ''} hidden><img src="${esc(m.thumb)}" alt="" loading="lazy"><span>${esc(m.title || '—')}${m.y ? ` · ${m.y}` : ''}</span></label>`).join('')}</div></div>
                <label class="h-l21t-wide">${esc(i18n('Les bulles (une ligne par case)'))}<textarea name="say" rows="6" maxlength="1200">${esc(pick.slice(0, 6).map((m, i) => [i18n('Tout le monde est là ? Souriez !'), i18n('Attends, je n’ai pas mon chapeau !'), i18n('Et le gâteau, qui l’a apporté ?'), i18n('On en parlera encore dans cent ans…'), i18n('Une dernière pour la route !'), i18n('Fin… ou à suivre ?')][i]).join('\n'))}</textarea></label>`,
            draw: form => {
                const ids = [...form.querySelectorAll('[name=ph]:checked')].map(x => Number(x.value)).slice(0, 6), ms = ids.map(id => pick.find(m => m.id === id)).filter(Boolean); if (!ms.length) return null;
                const says = form.elements.say.value.split('\n'), title = form.elements.title.value.trim() || i18n('Le roman-photo de la famille'), W = 88, Hh = 80;
                const s = `<text x="105" y="16" text-anchor="middle" font-size="9" font-weight="700" font-style="italic">${H().x(title)}</text>` + ms.map((m, i) => { const x = 13 + (i % 2) * (W + 8), y = 24 + Math.floor(i / 2) * (Hh + 8), say = (says[i] || '').trim();
                    return `<g data-rp-case="${m.id}"><rect x="${x}" y="${y}" width="${W}" height="${Hh}" fill="#222"/><image href="${esc(m.src)}" x="${x}" y="${y}" width="${W}" height="${Hh}" preserveAspectRatio="xMidYMid slice"/><rect x="${x}" y="${y}" width="${W}" height="${Hh}" fill="none" stroke="#111" stroke-width="1"/>${say ? bubble(x + 4, y + 4, W - 20, H().wrap(say, 30).slice(0, 3), 3.8) : ''}<rect x="${x}" y="${y + Hh - 7}" width="${W}" height="7" fill="#fff3c4" stroke="#111" stroke-width="0.4"/><text x="${x + 2}" y="${y + Hh - 2.2}" font-size="3.4">${H().x([m.title, m.y].filter(Boolean).join(' · ').slice(0, 52))}</text></g>`; }).join('');
                return {pages: [H().a4(s)], title, name: 'roman-photo'};
            }});
        host.querySelector('[data-rp-pick]')?.addEventListener('change', e => { const all = [...host.querySelectorAll('[name=ph]:checked')]; if (all.length > 6) { e.target.checked = false; T.toast(i18n('Six photos au plus.'), 'error'); } });
    }
    F.push({key: 'roman-photo', group: 'creer', icon: '📷', title: 'Le roman-photo de la famille', desc: 'Six vraies photos de famille en cases, avec des bulles que tu écris : une page A4 à imprimer et à faire circuler.', render: renderPhotoNovel});

    /* ═════════ 🪟 5. Le vitrail de l'arbre (en éventail) ═════════ */
    const GLASS = ['#1f4e9a', '#b3261e', '#1e6b3a', '#a87b12', '#6a1b9a', '#117a65', '#c0392b', '#2471a3'];
    L.sosa = (tr, root, gens) => { const s = {1: root}; for (let k = 1; k < 2 ** (gens + 1); k++) { const p = s[k]; if (!p) continue; const f = tr.byId.get(p.father), m = tr.byId.get(p.mother); if (H().safe(f)) s[2 * k] = f; if (H().safe(m)) s[2 * k + 1] = m; } return s; };
    async function renderGlass(host, T) {
        injectCss(); const tr = await T.tree(), root = H().startSafe(T, tr);
        if (!root) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🪟'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Comme l’imposte vitrée au-dessus d’une porte : un éventail de verres de couleur, une case par ancêtre, sertis de plomb noir. À poser contre une fenêtre (papier calque) ou à colorier.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les générations'))}</span>${H().seg('g', [['3', '3'], ['4', '4'], ['5', '5']], '4')}</div><div><span class="pk-lab">${esc(i18n('Les couleurs'))}</span>${H().seg('c', [['col', i18n('🎨 Verres de couleur')], ['nb', i18n('🖍️ À colorier')]], 'col')}</div>`,
            draw: form => {
                const G = Number(H().segVal(form, 'g')) || 4, nb = H().segVal(form, 'c') === 'nb', s = L.sosa(tr, root, G), cx = 148.5, cy = 190, r0 = 26, ring = (170 - r0) / G, r = H().r; let out = '';
                const pt = (rad, th) => [r(cx + rad * Math.cos(th)), r(cy - rad * Math.sin(th))];
                for (let g = 1; g <= G; g++) { const n = 2 ** g, a = r0 + (g - 1) * ring, b = a + ring;
                    for (let i = 0; i < n; i++) { const t1 = Math.PI - i * Math.PI / n, t2 = Math.PI - (i + 1) * Math.PI / n, p = s[n + i], [x1, y1] = pt(a, t1), [x2, y2] = pt(b, t1), [x3, y3] = pt(b, t2), [x4, y4] = pt(a, t2);
                        const fill = nb ? '#fff' : p ? GLASS[(i * 3 + g) % GLASS.length] : '#d9d4c7';
                        out += `<path d="M${x1},${y1} L${x2},${y2} A${r(b)},${r(b)} 0 0,1 ${x3},${y3} L${x4},${y4} A${r(a)},${r(a)} 0 0,0 ${x1},${y1} Z" fill="${fill}" fill-opacity="${nb ? 1 : 0.85}" stroke="#111" stroke-width="1.6" ${p ? `data-glass="${p.id}"` : ''}/>`;
                        if (!nb && g < G) { const [m1, n1] = pt(a + ring * .5, t1), [m2, n2] = pt(a + ring * .5, t2); out += `<path d="M${m1},${n1} A${r(a + ring * .5)},${r(a + ring * .5)} 0 0,1 ${m2},${n2}" fill="none" stroke="#111" stroke-width="0.5" opacity="0.5"/>`; }
                        if (!p) continue; const tm = (t1 + t2) / 2, deg = tm * 180 / Math.PI, [tx, ty] = pt(a + ring / 2, tm), radial = g >= 3, rot = radial ? (deg > 90 ? 180 - deg : -deg) : 90 - deg, fs = Math.min(4.2, radial ? ring / 9 : (b * Math.PI / n) / 9);
                        out += `<text x="${tx}" y="${ty}" transform="rotate(${r(rot)} ${tx} ${ty})" text-anchor="middle" font-size="${r(fs)}" fill="${nb ? '#111' : '#fff'}" font-weight="700" font-family="system-ui,sans-serif">${H().x(radial ? `${p.first || ''} ${(p.last || '').toUpperCase()}`.trim().slice(0, 24) : p.first || T.name(p))}<tspan x="${tx}" dy="${r(fs * 1.15)}" font-weight="400" font-size="${r(fs * .8)}">${H().x(radial ? T.life(p) : (p.last || '').toUpperCase())}</tspan></text>`; } }
                out += `<path d="M${cx - r0},${cy} A${r0},${r0} 0 0,1 ${cx + r0},${cy} Z" fill="${nb ? '#fff' : '#f4d03f'}" stroke="#111" stroke-width="1.6"/><text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="4.4" font-weight="700">${H().x(root.first || T.name(root))}</text><text x="${cx}" y="${cy - 5}" text-anchor="middle" font-size="3.3">${H().x((root.last || '').toUpperCase())}</text>`;
                const title = i18n('Le vitrail de l’arbre de {name}', {name: T.name(root)});
                return {pages: [H().a4(`<text x="148.5" y="14" text-anchor="middle" font-size="7" font-weight="700">${H().x(title)}</text><rect x="${cx - 172}" y="${cy}" width="344" height="4" fill="#111"/>${out}`, true)], land: true, title, name: 'vitrail-arbre'};
            }});
    }
    F.push({key: 'vitrail-arbre', group: 'creer', icon: '🪟', title: 'Le vitrail de l’arbre', desc: 'Les ancêtres en éventail de verres de couleur sertis de plomb, comme une imposte au-dessus d’une porte : à afficher sur une vitre ou à colorier.', render: renderGlass});

    /* ═════════ 🟠 6. Le modèle de perles à repasser ═════════ */
    const BEADS = [['blanc', '#f5f5f0'], ['noir', '#1a1a1a'], ['gris', '#9a9a9a'], ['rouge', '#c62828'], ['orange', '#ef6c00'], ['jaune', '#f9d71c'], ['vert clair', '#7cb342'], ['vert', '#2e7d32'], ['bleu ciel', '#64b5f6'], ['bleu', '#1565c0'], ['violet', '#6a1b9a'], ['rose', '#f48fb1'], ['marron', '#6d4c41'], ['beige', '#d7b98e'], ['chair', '#f1c9a5']];
    const BEAD_NAMES = {blanc: N('blanc'), noir: N('noir'), gris: N('gris'), rouge: N('rouge'), orange: N('orange'), jaune: N('jaune'), 'vert clair': N('vert clair'), vert: N('vert'), 'bleu ciel': N('bleu ciel'), bleu: N('bleu'), violet: N('violet'), rose: N('rose'), marron: N('marron'), beige: N('beige'), chair: N('chair')};
    /** une police de 5 × 7 points, dessinée pour l'app (A à Z) */
    const FONT57 = 'A01110100011000111111100011000110001B11110100011000111110100011000111110C01110100011000010000100001000101110D11110100011000110001100011000111110E11111100001000011110100001000011111F11111100001000011110100001000010000G01110100011000010111100011000101111H10001100011000111111100011000110001I01110001000010000100001000010001110J00111000100001000010000101001001100K10001100101010011000101001001010001L10000100001000010000100001000011111M10001110111010110101100011000110001N10001100011100110101100111000110001O01110100011000110001100011000101110P11110100011000111110100001000010000Q01110100011000110001101011001001101R11110100011000111110101001001010001S01111100001000001110000010000111110T11111001000010000100001000010000100U10001100011000110001100011000101110V10001100011000110001100010101000100W10001100011000110101101011010101010X10001100010101000100010101000110001Y10001100010101000100001000010000100Z11111000010001000100010001000011111';
    L.glyph = c => { const i = FONT57.indexOf(c); return i < 0 ? null : FONT57.slice(i + 1, i + 36); };
    L.beadGrid = async (T, tr, form, n = 29) => {
        const mode = H().segVal(form, 'm'), g = Array.from({length: n}, () => Array(n).fill(null)), ci = name => BEADS.findIndex(([k]) => k === name);
        if (mode === 'ini') { const txt = H().up(form.elements.txt.value).slice(0, 4) || 'M', sc = Math.max(1, Math.min(3, Math.floor(n / (txt.length * 6)))), w = txt.length * 6 * sc - sc, x0 = Math.floor((n - w) / 2), y0 = Math.floor((n - 7 * sc) / 2), c = ci(form.elements.col.value) >= 0 ? ci(form.elements.col.value) : 9;
            [...txt].forEach((ch, k) => { const gl = L.glyph(ch); if (!gl) return; for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (gl[j * 5 + i] === '1') for (let a = 0; a < sc; a++) for (let b = 0; b < sc; b++) { const X = x0 + (k * 6 + i) * sc + a, Y = y0 + j * sc + b; if (X < n && Y < n) g[Y][X] = c; } }); }
        else if (mode === 'arbre') { const anc = H().lineage(T, tr, 4).length;
            for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 14, y - 11); if (d <= 10.5) g[y][x] = d > 9.4 ? ci('vert') : ci('vert clair'); if (y >= 18 && y <= 26 && x >= 12 && x <= 16) g[y][x] = ci('marron'); if (y >= 27) g[y][x] = ci('vert'); }
            const R = T.rng(77); for (let k = 0; k < Math.min(12, Math.max(3, anc)); k++) { const a = R() * Math.PI * 2, d = 2 + R() * 7; g[Math.round(11 + Math.sin(a) * d)][Math.round(14 + Math.cos(a) * d)] = ci('rouge'); } }
        else { const p = tr.byId.get(Number(form.elements.who?.value)); if (!p?.portrait) return null; const url = await H().dataUrl(T.portraitUrl(p)); if (!url) return null;
            const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; }); if (!img) return null;
            const c = document.createElement('canvas'); c.width = n; c.height = n; const x = c.getContext('2d'), s = Math.min(img.naturalWidth, img.naturalHeight); x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data;
            const rgb = BEADS.map(([, h]) => [1, 3, 5].map(o => parseInt(h.slice(o, o + 2), 16)));
            for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) { const o = (y * n + xx) * 4; let best = 0, bd = 1e9; rgb.forEach((c3, k) => { const dd = (c3[0] - d[o]) ** 2 * 0.3 + (c3[1] - d[o + 1]) ** 2 * 0.59 + (c3[2] - d[o + 2]) ** 2 * 0.11; if (dd < bd) { bd = dd; best = k; } }); g[y][xx] = best; } }
        return g;
    };
    async function renderBeads(host, T) {
        injectCss(); const tr = await T.tree(), pics = tr.people.filter(p => H().safe(p) && p.portrait), st = H().startSafe(T, tr);
        const ini = st ? `${(st.first || '')[0] || ''}${(st.last || '')[0] || ''}` : 'M';
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une plaque carrée de 29 × 29 picots : chaque rond est une perle, avec une lettre pour la reconnaître. Le compte des perles de chaque couleur est en bas de la page. Repasser toujours avec un adulte, sous un papier sulfurisé.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le dessin'))}</span>${H().seg('m', [['ini', i18n('🔤 Les initiales')], ['arbre', i18n('🌳 Un arbre (un fruit par ancêtre)')], ...(pics.length ? [['photo', i18n('📷 Un portrait')]] : [])], 'ini')}</div>
                <label>${esc(i18n('Les lettres (4 au plus)'))}<input name="txt" maxlength="4" size="6" value="${esc(H().up(ini) || 'M')}"></label>
                <label>${esc(i18n('La couleur des lettres'))}<select name="col">${BEADS.map(([k]) => `<option value="${esc(k)}" ${k === 'bleu' ? 'selected' : ''}>${esc(i18n(BEAD_NAMES[k], {ctx: 'couleur'}))}</option>`).join('')}</select></label>
                ${pics.length ? `<label>${esc(i18n('Le portrait'))}<select name="who">${H().personOptions(T, pics, pics[0].id)}</select></label>` : ''}`,
            draw: async form => {
                const g = await L.beadGrid(T, tr, form); if (!g) return null; const n = g.length, cell = 5.4, x0 = (210 - n * cell) / 2, y0 = 26, counts = new Map(), SYM = 'ABCDEFGHIJKLMNOP';
                let s = `<text x="105" y="16" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('Modèle de perles à repasser'))}</text>`;
                g.forEach((row, y) => row.forEach((c, x) => { const cx = H().r(x0 + x * cell + cell / 2), cy = H().r(y0 + y * cell + cell / 2);
                    if (c == null) { s += `<circle cx="${cx}" cy="${cy}" r="0.6" fill="#ccc"/>`; return; } counts.set(c, (counts.get(c) || 0) + 1);
                    s += `<circle cx="${cx}" cy="${cy}" r="${H().r(cell * .44)}" fill="${BEADS[c][1]}" stroke="#555" stroke-width="0.2"/><text x="${cx}" y="${H().r(cy + 1)}" text-anchor="middle" font-size="2.4" fill="${['noir', 'bleu', 'violet', 'marron', 'vert', 'rouge'].includes(BEADS[c][0]) ? '#fff' : '#111'}" font-family="system-ui,sans-serif">${SYM[c]}</text>`; }));
                s += `<rect x="${x0}" y="${y0}" width="${n * cell}" height="${n * cell}" fill="none" stroke="#111" stroke-width="0.6"/>`;
                [...counts].sort((a, b) => b[1] - a[1]).forEach(([c, k], i) => { const x = 20 + (i % 3) * 60, y = y0 + n * cell + 14 + Math.floor(i / 3) * 8; s += `<circle cx="${x}" cy="${y - 1.2}" r="2.6" fill="${BEADS[c][1]}" stroke="#555" stroke-width="0.3"/><text x="${x + 5}" y="${y}" font-size="4" data-bead-count="${BEADS[c][0]}">${H().x(`${SYM[c]} · ${i18n(BEAD_NAMES[BEADS[c][0]], {ctx: 'couleur'})} : ${k}`)}</text>`; });
                return {pages: [H().a4(s)], title: i18n('Modèle de perles à repasser'), name: 'perles-a-repasser', total: [...counts.values()].reduce((a, b) => a + b, 0)};
            }});
    }
    F.push({key: 'perles-repasser', group: 'creer', icon: '🟠', title: 'Le modèle de perles à repasser', desc: 'Les initiales de la famille, un arbre avec un fruit par ancêtre ou un vrai portrait, en perles sur une plaque de 29 × 29, avec le compte de chaque couleur.', render: renderBeads});

    /* ═════════ 📔 7. Le livre photo automatique d'une année ═════════ */
    async function renderYearBook(host, T) {
        injectCss(); const tr = await T.tree(), photos = await L.photos(T, tr);
        const fam = new Map(tr.families.map(f => [f.id, f])), nb = new Map();
        const evs = tr.events.filter(e => e.y && (!e.p || H().safe(tr.byId.get(e.p))) && (!e.f || (() => { const f = fam.get(e.f); return f && [f.a, f.b].every(id => !id || H().safe(tr.byId.get(id))); })()) && ['BIRT', 'MARR', 'DEAT', 'OCCU', 'RESI', 'CHR', 'BAPM', 'BURI', 'EDUC', 'GRAD', 'MILI', 'EMIG', 'IMMI'].includes(e.tag));
        const years = [...new Set([...evs.map(e => e.y), ...photos.map(m => m.y).filter(Boolean)])].sort((a, b) => a - b), score = y => nb.get(y) || 0;
        evs.forEach(e => nb.set(e.y, score(e.y) + 1)); photos.forEach(m => nb.set(m.y, score(m.y) + 3));
        if (!years.length) { host.innerHTML = T.empty(i18n('Pas encore d’année avec des événements datés ou des photos datées.'), {icon: '📔'}); return; }
        const best = years.slice().sort((a, b) => score(b) - score(a))[0];
        H().creation(host, T, {controls: `<label>${esc(i18n('L’année'))}<select name="y">${years.map(y => `<option value="${y}" ${y === best ? 'selected' : ''}>${y} (${score(y)})</option>`).join('')}</select></label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Le livre se fait tout seul : la couverture, ce qui s’est passé dans la famille cette année-là, les photos datées de l’année, et l’âge de chacun.'))}</p>`,
            draw: form => {
                const y = Number(form.elements.y.value), E = evs.filter(e => e.y === y), P = photos.filter(m => m.y === y), title = i18n('Notre année {y}', {y: String(y)}), pages = [];
                const who = e => (e.p ? T.name(tr.byId.get(e.p)) : (() => { const f = tr.families.find(x => x.id === e.f); return f ? [f.a, f.b].map(id => tr.byId.get(id)).filter(Boolean).map(q => q.first || T.name(q)).join(' & ') : ''; })());
                const cover = P[0] ? `<image href="${esc(P[0].src)}" x="30" y="90" width="150" height="120" preserveAspectRatio="xMidYMid slice"/><rect x="30" y="90" width="150" height="120" fill="none" stroke="#111"/>` : L.flake(105, 150, 30, '#a87b12', 1);
                pages.push(H().a4(`<rect x="12" y="12" width="186" height="273" fill="none" stroke="#111" stroke-width="1.2"/><text x="105" y="60" text-anchor="middle" font-size="22" font-weight="700">${y}</text><text x="105" y="74" text-anchor="middle" font-size="7">${H().x(i18n('Le livre photo de la famille {name}', {name: H().surname(T, tr)}))}</text>${cover}<text x="105" y="240" text-anchor="middle" font-size="5" fill="#555">${H().x(i18n('{e} événements · {p} photos', {e: String(E.length), p: String(P.length)}))}</text>`));
                const lines = E.map(e => `${e.d ? T.dateFr(e.d) : y} — ${i18n(e.label || e.tag)} : ${who(e)}${e.place ? ` (${T.place(tr, e.place)})` : ''}`);
                for (let i = 0; i < Math.max(1, lines.length); i += 26) pages.push(H().a4(`<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Ce qui s’est passé en {y}', {y: String(y)}))}</text>${lines.length ? H().lines(18, 40, lines.slice(i, i + 26).flatMap(l => H().wrap(l, 80)), 4.4, 1.9) : `<text x="105" y="60" text-anchor="middle" font-size="5" fill="#555">${H().x(i18n('Aucun événement daté cette année-là (seulement des photos).'))}</text>`}`));
                for (let i = 0; i < P.length; i += 2) pages.push(H().a4(P.slice(i, i + 2).map((m, k) => `<g data-yb-photo="${m.id}"><image href="${esc(m.src)}" x="25" y="${20 + k * 135}" width="160" height="112" preserveAspectRatio="xMidYMid meet"/><text x="105" y="${140 + k * 135}" text-anchor="middle" font-size="5">${H().x(m.title || '')}</text></g>`).join('')));
                const ages = tr.people.filter(p => H().safe(p) && p.by && p.by <= y && (!p.dy || p.dy >= y)).sort((a, b) => a.by - b.by).slice(0, 30).map(p => i18n('{name} : {n} ans', {name: T.name(p), n: String(y - p.by)}));
                if (ages.length) pages.push(H().a4(`<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('L’âge de chacun en {y}', {y: String(y)}))}</text>${H().lines(25, 42, ages, 4.8, 1.75)}`));
                return {pages, title, name: `livre-photo-${y}`};
            }});
    }
    F.push({key: 'livre-photo-annee', group: 'creer', icon: '📔', title: 'Le livre photo automatique d’une année', desc: 'Choisis une année : la couverture, les naissances, mariages et décès, les photos datées et l’âge de chacun se mettent en pages tout seuls.', render: renderYearBook});

    /* ═════════ 🎞️ 8. Le folioscope : une personne qui vieillit ═════════ */
    async function renderFlipbook(host, T) {
        injectCss(); const tr = await T.tree(), photos = await L.photos(T, tr), byP = new Map();
        photos.forEach(m => m.people.forEach(id => { if (!byP.has(id)) byP.set(id, []); byP.get(id).push(m); }));
        tr.people.filter(p => H().safe(p) && p.portrait && !byP.has(p.id)).forEach(p => byP.set(p.id, [{id: 0, title: '', y: null, src: T.portraitUrl(p), people: [p.id], faces: []}]));
        const list = [...byP.keys()].map(id => tr.byId.get(id)).filter(Boolean).sort((a, b) => byP.get(b.id).length - byP.get(a.id).length);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une photo d’une personne disparue.'), {icon: '🎞️', hint: i18n('Encadre son visage sur plusieurs photos (visionneuse des médias) : le folioscope le montre vieillir, d’une photo à l’autre.')}); return; }
        let frames = [];
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Ses photos rangées par date, le visage recadré : imprime, découpe les vignettes, empile-les dans l’ordre et agrafe à gauche. Feuillette vite avec le pouce : on le voit vieillir.'))}</p>`,
            controls: `<label>${esc(i18n('La personne'))}<select name="who">${H().personOptions(T, list, list[0].id)}</select></label><div><span class="pk-lab">${esc(i18n('Vignettes par photo'))}</span>${H().seg('k', [['3', '3'], ['5', '5'], ['8', '8']], '5')}</div>`,
            draw: async form => {
                const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null;
                const ms = (byP.get(p.id) || []).slice().sort((a, b) => (a.y || 9999) - (b.y || 9999)).slice(0, 12), k = Number(H().segVal(form, 'k')) || 5;
                const crops = await Promise.all(ms.map(m => L.crop(m.src, m.faces.find(f => f.p === p.id), 360, 240))); frames = [];
                ms.forEach((m, i) => { if (!crops[i]) return; for (let j = 0; j < k; j++) frames.push({img: crops[i], y: m.y, z: 1 + j * 0.03}); });
                if (!frames.length) return null;
                const pages = [], FW = 85, FH = 56;
                for (let i = 0; i < frames.length; i += 8) pages.push(H().a4(frames.slice(i, i + 8).map((f, j) => { const x = 14 + (j % 2) * (FW + 12), y = 18 + Math.floor(j / 2) * (FH + 12), n = i + j + 1, zw = FW * f.z, zh = FH * f.z;
                    return `<g data-frame="${n}"><rect x="${x}" y="${y}" width="${FW + 14}" height="${FH}" fill="#fff" stroke="#999" stroke-width="0.3" stroke-dasharray="1.5 1"/><rect x="${x}" y="${y}" width="12" height="${FH}" fill="#f1ece0"/><text x="${x + 6}" y="${y + FH / 2}" text-anchor="middle" font-size="5" fill="#8a6b3a" transform="rotate(-90 ${x + 6} ${y + FH / 2})">${n}</text><svg x="${x + 14}" y="${y}" width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}"><image href="${f.img}" x="${H().r((FW - zw) / 2)}" y="${H().r((FH - zh) / 2)}" width="${H().r(zw)}" height="${H().r(zh)}" preserveAspectRatio="xMidYMid slice"/></svg>${f.y ? `<text x="${x + FW + 10}" y="${y + FH - 3}" text-anchor="end" font-size="5" fill="#fff" stroke="#111" stroke-width="0.25" font-weight="700">${f.y}</text>` : ''}</g>`; }).join('')));
                return {pages, title: i18n('Le folioscope de {name}', {name: T.name(p)}), name: `folioscope-${p.first || 'famille'}`};
            },
            after: (r, out) => { if (!frames.length) return; out.insertAdjacentHTML('afterbegin', `<div class="h-l21-sheet" data-flip-anim style="padding:8px;text-align:center"><img alt="" style="max-width:100%;width:360px;aspect-ratio:3/2;object-fit:cover;border:2px solid #111"><div class="h-l21t-btns" style="justify-content:center;margin-top:6px"><button type="button" class="button secondary" data-flip-play>${esc(i18n('▶ Feuilleter à l’écran'))}</button></div></div>`);
                const img = out.querySelector('[data-flip-anim] img'); img.src = frames[0].img;
                out.querySelector('[data-flip-play]').addEventListener('click', () => { let i = 0; clearInterval(out._t); out._t = setInterval(() => { if (!img.isConnected || i >= frames.length) { clearInterval(out._t); return; } img.src = frames[i++].img; }, 110); }); }});
    }
    F.push({key: 'folioscope', group: 'creer', icon: '🎞️', title: 'Le folioscope : le voir vieillir', desc: 'Toutes les photos d’une personne, rangées par date et recadrées sur son visage, en petit livre à feuilleter du pouce : on la voit grandir et vieillir.', render: renderFlipbook});

    /* ═════════ 🎲 9. Le cube photo à plier ═════════ */
    async function renderCube(host, T) {
        injectCss(); const tr = await T.tree(), list = tr.people.filter(H().safe); if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🎲'}); return; }
        const def = H().lineage(T, tr, 4).map(x => x.p); while (def.length < 6 && list[def.length]) def.push(list.find(p => !def.includes(p)) || list[0]);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Six faces, six ancêtres : découpe le contour, plie sur les pointillés, colle les languettes grises. Un cube à poser sur une étagère, ou un dé pour jouer.'))}</p>`,
            controls: [0, 1, 2, 3, 4, 5].map(i => `<label>${esc(i18n('Face {n}', {n: String(i + 1)}))}<select name="f${i}">${H().personOptions(T, list, (def[i] || list[i % list.length]).id)}</select></label>`).join(''),
            draw: form => {
                const S = 45, x0 = 15, y0 = 50, pos = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]], r = H().r;
                const tabs = [[1, 'l'], [1, 't'], [1, 'b'], [3, 't'], [3, 'b'], [4, 't'], [4, 'b']];
                const tab = (fx, fy, side) => { const x = x0 + fx * S, y = y0 + fy * S, d = 8, i = 6;
                    const pts = {t: [[x, y], [x + i, y - d], [x + S - i, y - d], [x + S, y]], b: [[x, y + S], [x + i, y + S + d], [x + S - i, y + S + d], [x + S, y + S]], l: [[x, y], [x - d, y + i], [x - d, y + S - i], [x, y + S]]}[side];
                    return `<path d="M${pts.map(p => p.map(r).join(',')).join(' L')}" fill="#ddd" stroke="#111" stroke-width="0.4"/>`; };
                let s = tabs.map(([k, side]) => tab(pos[k][0], pos[k][1], side)).join('');
                pos.forEach(([fx, fy], i) => { const p = tr.byId.get(Number(form.elements['f' + i].value)), x = x0 + fx * S, y = y0 + fy * S; if (!p) return;
                    s += `<g data-face="${p.id}"><rect x="${x}" y="${y}" width="${S}" height="${S}" fill="#fffdf6" stroke="#111" stroke-width="0.3" stroke-dasharray="2 1.2"/>${H().face(T, p, x + 7.5, y + 4, 30, 28)}<text x="${x + S / 2}" y="${y + 37}" text-anchor="middle" font-size="3.6" font-weight="700">${H().x(T.name(p).slice(0, 26))}</text><text x="${x + S / 2}" y="${y + 42}" text-anchor="middle" font-size="3">${H().x(T.life(p))}</text></g>`; });
                s += `<path d="M${x0 + S},${y0} H${x0 + 2 * S} V${y0 + S} H${x0 + 4 * S} V${y0 + 2 * S} H${x0 + 2 * S} V${y0 + 3 * S} H${x0 + S} V${y0 + 2 * S} H${x0} V${y0 + S} H${x0 + S} Z" fill="none" stroke="#111" stroke-width="0.8"/>`;
                const title = i18n('Le cube photo de la famille');
                return {pages: [H().a4(`<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${H().x(title)}</text><text x="105" y="30" text-anchor="middle" font-size="4" fill="#555">${H().x(i18n('Trait plein : découper · pointillés : plier · gris : coller'))}</text>${s}`)], title, name: 'cube-photo'};
            }});
    }
    F.push({key: 'cube-photo', group: 'creer', icon: '🎲', title: 'Le cube photo à plier', desc: 'Le patron d’un cube à six faces, une par ancêtre (portrait, nom, dates) : découper, plier, coller.', render: renderCube});

    /* ═════════ 🌳 10. L'arbre en papier découpé et plié ═════════ */
    async function renderPaperTree(host, T) {
        injectCss(); const tr = await T.tree(), root = H().startSafe(T, tr); if (!root) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🌳'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Plie la feuille en deux sur les pointillés, découpe le contour à travers les deux épaisseurs, puis déplie : l’arbre apparaît, le côté du père à gauche, celui de la mère à droite.'))}</p>`,
            controls: `<label class="checkbox-line"><input type="checkbox" name="names" checked> ${esc(i18n('Les prénoms sur les feuilles'))}</label>`,
            draw: form => {
                const s = L.sosa(tr, root, 3), r = H().r, cx = 105;
                const LEAVES = [[80, 175, 13], [56, 140, 12], [86, 122, 12], [36, 105, 11], [62, 82, 11], [88, 66, 11], [30, 66, 10]];
                const side = sosaStart => { const ids = [sosaStart, sosaStart * 2, sosaStart * 2 + 1, sosaStart * 4, sosaStart * 4 + 1, sosaStart * 4 + 2, sosaStart * 4 + 3];
                    const shapes = `<path d="M${cx},262 L${cx - 9},262 L${cx - 6},200 L${cx - 30},170 L${cx - 26},166 L${cx - 5},188 L${cx - 4},150 L${cx - 52},115 L${cx - 48},110 L${cx - 4},140 L${cx - 3},100 L${cx - 20},80 L${cx - 16},77 L${cx},92 Z"/>${LEAVES.map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}"/>`).join('')}<rect x="${cx - 60}" y="262" width="60" height="8" rx="3"/>`;
                    const names = form.elements.names.checked ? LEAVES.map(([x, y], i) => { const p = s[ids[i]]; return p ? `<text x="${x}" y="${y}" text-anchor="middle" font-size="3.4" font-weight="700">${H().x(p.first || '')}</text><text x="${x}" y="${r(y + 4)}" text-anchor="middle" font-size="2.6">${H().x((p.last || '').toUpperCase().slice(0, 12))}</text>` : ''; }).join('') : '';
                    return {shapes, names}; };
                const L1 = side(2), R1 = side(3), mirror = g => `<g transform="translate(${2 * cx} 0) scale(-1 1)">${g}</g>`;
                const body = `<g fill="none" stroke="#111" stroke-width="1.6">${L1.shapes}</g><g fill="#eaf4e4" stroke="none">${L1.shapes}</g>`;
                const bodyR = `<g fill="#eaf4e4" stroke="none">${R1.shapes}</g>`;
                const title = i18n('L’arbre en papier de {name}', {name: T.name(root)});
                const svg = H().a4(`<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${H().x(title)}</text><text x="105" y="27" text-anchor="middle" font-size="3.8" fill="#555">${H().x(i18n('1. Plier sur les pointillés · 2. Découper le trait noir (deux épaisseurs) · 3. Déplier'))}</text>${body}${mirror(bodyR)}${L1.names}${R1.names.replace(/x="(\d+(?:\.\d+)?)"/g, (m, v) => `x="${r(2 * cx - Number(v))}"`)}<line x1="${cx}" y1="34" x2="${cx}" y2="285" stroke="#555" stroke-width="0.5" stroke-dasharray="3 2"/><text x="${cx + 2}" y="284" font-size="3" fill="#555">${H().x(i18n('pli'))}</text><text x="${cx}" y="278" text-anchor="middle" font-size="4.4" font-weight="700">${H().x(root.first || '')}</text>`);
                return {pages: [svg], title, name: 'arbre-papier'};
            }});
    }
    F.push({key: 'arbre-papier', group: 'creer', icon: '✂️', title: 'L’arbre en papier découpé', desc: 'Un gabarit à plier en deux et à découper : en dépliant, l’arbre apparaît, avec les prénoms des ancêtres côté père et côté mère sur les feuilles.', render: renderPaperTree});

    /* ═════════ 📿 11. Le bracelet des générations ═════════ */
    async function renderBracelet(host, T) {
        injectCss(); const tr = await T.tree(), root = H().startSafe(T, tr); if (!root) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '📿'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une perle de couleur par ancêtre connu, une couleur par génération, et le nom de la famille en perles-lettres au milieu. Le reste du tour de poignet est fait de perles blanches.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les générations'))}</span>${H().seg('g', [['3', '3'], ['4', '4'], ['5', '5']], '4')}</div><div><span class="pk-lab">${esc(i18n('Les perles'))}</span>${H().seg('mm', [['6', '6 mm'], ['8', '8 mm']], '8')}</div>
                <label>${esc(i18n('Tour de poignet (cm)'))}<input type="number" name="cm" value="16" min="10" max="26" step="0.5" style="width:6em"></label><label>${esc(i18n('Le nom en lettres'))}<input name="name" maxlength="10" size="10" value="${esc(H().up(root.last || 'MAZAUD').slice(0, 10))}"></label>`,
            draw: form => {
                const G = Number(H().segVal(form, 'g')) || 4, mm = Number(H().segVal(form, 'mm')) || 8, total = Math.max(10, Math.round((Number(form.elements.cm.value) || 16) * 10 / mm) + 1);
                const COL = ['#c62828', '#ef6c00', '#f9d71c', '#2e7d32', '#1565c0', '#6a1b9a'], anc = H().lineage(T, tr, G).filter(x => x.gen > 0), word = H().up(form.elements.name.value).slice(0, 10);
                let beads = anc.map(x => ({c: COL[(x.gen - 1) % COL.length], p: x.p, gen: x.gen}));
                const letters = [...word].map(ch => ({letter: ch})); const half = Math.floor(beads.length / 2);
                beads = [...beads.slice(0, half), ...letters, ...beads.slice(half)];
                while (beads.length < total) beads.push({c: '#f5f5f0', spacer: true}); const over = beads.length > total; beads = beads.slice(0, Math.max(total, beads.length));
                let s = `<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('Le bracelet des générations'))}</text>`; const cx = 105, cy = 95, R = 55, r = H().r;
                beads.forEach((b, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / beads.length, x = r(cx + R * Math.cos(a)), y = r(cy + R * Math.sin(a)), br = Math.min(5, Math.PI * R / beads.length * .95);
                    s += b.letter ? `<rect x="${r(x - br)}" y="${r(y - br)}" width="${r(2 * br)}" height="${r(2 * br)}" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${x}" y="${r(y + br * .45)}" text-anchor="middle" font-size="${r(br * 1.2)}" font-weight="700">${b.letter}</text>` : `<circle cx="${x}" cy="${y}" r="${r(br)}" fill="${b.c}" stroke="#555" stroke-width="0.3"/>`; });
                s += `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="4">${H().x(i18n('{n} perles de {mm} mm', {n: String(beads.length), mm: String(mm)}))}</text>`;
                let y = 170; s += `<text x="20" y="${y}" font-size="5" font-weight="700">${H().x(i18n('Une couleur par génération'))}</text>`;
                for (let g = 1; g <= G; g++) { const n = anc.filter(x => x.gen === g).length; y += 8; s += `<circle cx="24" cy="${y - 1.5}" r="2.6" fill="${COL[(g - 1) % COL.length]}" stroke="#555" stroke-width="0.3"/><text x="30" y="${y}" font-size="4.2" data-gen-count="${g}">${H().x(i18n('Génération {g} : {n} perle(s), sur {max} ancêtres possibles', {g: String(g), n: String(n), max: String(2 ** g)}))}</text>`; }
                y += 10; s += `<text x="20" y="${y}" font-size="4.2">${H().x(i18n('{n} perles-lettres « {w} », {s} perles blanches', {n: String(letters.length), w: word, s: String(beads.filter(b => b.spacer).length)}))}</text>`;
                if (over) { y += 8; s += `<text x="20" y="${y}" font-size="4" fill="#9b1c1c">${H().x(i18n('Attention : plus de perles que le tour de poignet ; prends des perles plus petites ou moins de générations.'))}</text>`; }
                y += 10; s += H().lines(20, y, H().wrap(i18n('Enfile les perles dans l’ordre, en partant du haut et en tournant dans le sens des aiguilles d’une montre. Fais un double nœud et laisse deux centimètres de fil élastique de chaque côté.'), 90), 4, 1.5);
                return {pages: [H().a4(s)], title: i18n('Le bracelet des générations'), name: 'bracelet-generations'};
            }});
    }
    F.push({key: 'bracelet-generations', group: 'creer', icon: '📿', title: 'Le bracelet des générations', desc: 'Une perle par ancêtre connu, une couleur par génération, le nom de famille en perles-lettres : le modèle, le nombre de perles et la taille du poignet.', render: renderBracelet});

    /* ═════════ 🔡 12. Le nom en morse, en braille et en alphabet manuel ═════════ */
    const MORSE = {A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..'};
    // braille français : les lettres (points 1 à 6), et les lettres accentuées du braille français
    const BRAILLE = {a: '1', b: '12', c: '14', d: '145', e: '15', f: '124', g: '1245', h: '125', i: '24', j: '245', k: '13', l: '123', m: '134', n: '1345', o: '135', p: '1234', q: '12345', r: '1235', s: '234', t: '2345', u: '136', v: '1236', w: '2456', x: '1346', y: '13456', z: '1356',
        'é': '123456', 'è': '2346', 'à': '12356', 'ç': '12346', 'ù': '23456', 'â': '16', 'ê': '126', 'î': '146', 'ô': '1456', 'û': '156', 'ë': '1246', 'ï': '12456', 'ü': '1256'};
    L.MORSE = MORSE; L.BRAILLE = BRAILLE;
    /** la main de l'alphabet manuel (schéma simplifié) : doigts pouce, index, majeur, annulaire, auriculaire ; u levé, f plié, h crochu, x : à part */
    const HANDS = {A: 'sffff', B: 'cuuuu', C: 'C', D: 'oufff', E: 'chhhh', F: 'ofuuu', G: 'uufff>', H: 'cuuff>', I: 'cfffu', J: 'cfffu~', K: 'uukff', L: 'sufff', M: 'chhhf', N: 'chhff', O: 'O', P: 'uukff_', Q: 'uufff_', R: 'cuxff', S: 'cffff', T: 'tffff', U: 'cuuff', V: 'cuvff', W: 'cuvvf', X: 'chfff', Y: 'sfffu', Z: 'cufff~'};
    L.HANDS = HANDS;
    const hand = (ch, x, y, s = 1) => { const h = HANDS[ch]; if (!h) return ''; const r = H().r, sk = '#f1c9a5', st = 'stroke="#111" stroke-width="0.35"';
        let rot = h.includes('>') ? -90 : h.includes('_') ? 180 : 0, g = '';
        if (h === 'C') g = `<path d="M8,4 A7,8 0 1,0 8,20" fill="none" stroke="${sk}" stroke-width="4.5" stroke-linecap="round"/><path d="M8,4 A7,8 0 1,0 8,20" fill="none" stroke="#111" stroke-width="0.35"/>`;
        else if (h === 'O') g = `<ellipse cx="5" cy="12" rx="6" ry="7" fill="none" stroke="${sk}" stroke-width="4"/><ellipse cx="5" cy="12" rx="6" ry="7" fill="none" ${st}/><rect x="-1" y="18" width="12" height="9" rx="2" fill="${sk}" ${st}/>`;
        else { g = `<rect x="-1" y="13" width="13" height="13" rx="2.5" fill="${sk}" ${st}/>`;
            const fx = [0.5, 3.6, 6.7, 9.8], len = {u: 11, f: 3, h: 6, k: 9, x: 11, v: 11};
            [1, 2, 3, 4].forEach(k => { const c = h[k], X = fx[k - 1]; if (c === 'f') g += `<rect x="${X}" y="10.5" width="2.8" height="4" rx="1.3" fill="${sk}" ${st}/>`;
                else if (c === 'h') g += `<path d="M${X + 1.4},13 V7 Q${X + 1.4},4.5 ${X + 3.5},6" fill="none" stroke="${sk}" stroke-width="2.6" stroke-linecap="round"/><path d="M${X + 1.4},13 V7 Q${X + 1.4},4.5 ${X + 3.5},6" fill="none" stroke="#111" stroke-width="0.3"/>`;
                else { const L2 = len[c] || 11, ang = c === 'v' ? (k === 2 ? -12 : 12) : c === 'k' ? 25 : 0; g += `<rect x="${X}" y="${r(13 - L2)}" width="2.8" height="${L2 + 1}" rx="1.3" fill="${sk}" ${st} transform="rotate(${ang} ${X + 1.4} 13)"/>`; if (c === 'x' && k === 2) g += `<rect x="${X - 1.5}" y="2" width="2.8" height="12" rx="1.3" fill="${sk}" ${st} transform="rotate(-14 ${X} 13)"/>`; } });
            const t = h[0]; g += t === 'u' ? `<rect x="-4" y="8" width="2.8" height="9" rx="1.3" fill="${sk}" ${st} transform="rotate(-20 -2.6 16)"/>` : t === 's' ? `<rect x="-6.5" y="14" width="8" height="2.8" rx="1.3" fill="${sk}" ${st} transform="rotate(-35 0 15)"/>` : t === 'o' ? `<circle cx="2" cy="9" r="2.4" fill="none" stroke="#111" stroke-width="0.4"/><rect x="-2" y="11" width="6" height="2.8" rx="1.3" fill="${sk}" ${st}/>` : t === 't' ? `<rect x="3" y="9.5" width="2.8" height="5" rx="1.3" fill="${sk}" ${st}/>` : `<rect x="0" y="16" width="9" height="2.8" rx="1.3" fill="${sk}" ${st}/>`;
            if (h.includes('~')) g += `<path d="M${ch === 'J' ? '11,4 q2,8 -4,9' : '2,-2 h7 l-7,6 h7'}" fill="none" stroke="#2a7de1" stroke-width="0.7" marker-end="url(#l21t-arr)"/>`; }
        return `<g transform="translate(${x} ${y}) scale(${s}) rotate(${rot} 5.5 13)" data-hand="${ch}">${g}</g>`; };
    async function renderCodes(host, T) {
        injectCss(); const tr = await T.tree(), st = H().startSafe(T, tr);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Le nom écrit de trois façons : en morse (points et traits), en braille français (les points en relief, vus du côté où on les touche) et en alphabet manuel de la langue des signes (schémas simplifiés dessinés pour l’app : la vraie position des doigts, et le mouvement de J et Z, sont sur les planches de référence).'))}</p><p class="h-l21-note">${H().src('https://fr.wikipedia.org/wiki/Code_Morse_international', i18n('Le code Morse international'))} ${H().src('https://fr.wikipedia.org/wiki/Braille_fran%C3%A7ais', i18n('Le braille français'))} ${L.wps('dactylologie langue des signes française', i18n('L’alphabet manuel (dactylologie)'))}</p>`,
            controls: `<label>${esc(i18n('Le nom ou le prénom'))}<input name="txt" maxlength="24" value="${esc((st?.last || 'MAZAUD').toUpperCase())}"></label>`,
            draw: form => {
                const raw = form.elements.txt.value.trim().slice(0, 24) || 'MAZAUD', up = H().up(raw).slice(0, 16), low = [...raw.toLowerCase()].filter(c => BRAILLE[c] || /[a-z]/.test(c.normalize('NFD')[0])).slice(0, 16).join('');
                let s = `<defs><marker id="l21t-arr" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#2a7de1"/></marker></defs><text x="105" y="18" text-anchor="middle" font-size="9" font-weight="700">${H().x(raw)}</text>`;
                s += `<text x="15" y="36" font-size="6" font-weight="700">${H().x(i18n('En morse'))}</text>`; let x = 15, y = 48;
                [...up].forEach(ch => { const code = MORSE[ch]; if (!code) return; const w = [...code].reduce((a, c) => a + (c === '.' ? 3 : 8) + 1.5, 0) + 6; if (x + w > 195) { x = 15; y += 16; }
                    s += `<text x="${x}" y="${y - 5}" font-size="4" fill="#555">${ch}</text>`; [...code].forEach(c => { s += c === '.' ? `<circle cx="${x + 1.5}" cy="${y}" r="1.5" fill="#111"/>` : `<rect x="${x}" y="${y - 1.2}" width="8" height="2.4" fill="#111"/>`; x += (c === '.' ? 3 : 8) + 1.5; }); x += 6; });
                y += 20; s += `<text x="15" y="${y}" font-size="6" font-weight="700">${H().x(i18n('En braille'))}</text>`; y += 8; x = 15;
                [...low].forEach(ch => { const c = BRAILLE[ch] || BRAILLE[ch.normalize('NFD')[0]]; if (!c) return; if (x + 12 > 195) { x = 15; y += 22; }
                    for (let d = 1; d <= 6; d++) { const dx = x + (d > 3 ? 5 : 0), dy = y + ((d - 1) % 3) * 5; s += `<circle cx="${dx + 2}" cy="${dy + 2}" r="${c.includes(String(d)) ? 1.6 : 0.5}" fill="${c.includes(String(d)) ? '#111' : '#bbb'}"/>`; }
                    s += `<text x="${x + 4.5}" y="${y + 18}" text-anchor="middle" font-size="3.6" fill="#555">${H().x(ch)}</text>`; x += 12; });
                y += 32; s += `<text x="15" y="${y}" font-size="6" font-weight="700">${H().x(i18n('En alphabet manuel'))}</text>`; y += 6; x = 15;
                [...up].forEach(ch => { if (x + 22 > 195) { x = 15; y += 42; } s += `<rect x="${x}" y="${y}" width="20" height="36" fill="#fffdf6" stroke="#999" stroke-width="0.3"/>${hand(ch, x + 4.5, y + 3, 1)}<text x="${x + 10}" y="${y + 34}" text-anchor="middle" font-size="4" font-weight="700">${ch}</text>`; x += 22; });
                s += `<text x="105" y="288" text-anchor="middle" font-size="3.2" fill="#555">${H().x(i18n('Schémas simplifiés de la main droite, paume vers celui qui regarde.'))}</text>`;
                return {pages: [H().a4(s)], title: i18n('{name} en morse, en braille et en signes', {name: raw}), name: 'nom-codes'};
            }});
    }
    F.push({key: 'nom-codes', group: 'creer', icon: '🔡', title: 'Le nom en morse, en braille et en signes', desc: 'Le nom de la famille (ou un prénom) en points et traits du morse, en points du braille français et en mains de l’alphabet manuel : une page à afficher ou à reproduire.', render: renderCodes});

    /* ═════════ 🎓 13. Le diplôme du petit généalogiste ═════════ */
    const DIPLO = [N('a trouvé une date dans un vieil acte'), N('a déchiffré une écriture ancienne'), N('a posé des questions à un aîné de la famille'), N('a dessiné l’arbre de la famille'), N('a retrouvé un village des ancêtres sur la carte')];
    async function renderDiploma(host, T) {
        injectCss(); const tr = await T.tree(), anc = H().lineage(T, tr, 30).filter(x => x.gen > 0), oldest = anc.map(x => x.p).filter(p => p.by).sort((a, b) => a.by - b.by)[0], fam = H().surname(T, tr) || 'MAZAUD';
        H().creation(host, T, {controls: `<label>${esc(i18n('Le prénom de l’enfant'))}<input name="kid" maxlength="40" placeholder="Lucie" value="${esc('Lucie')}"></label><label>${esc(i18n('Signé par'))}<input name="by" maxlength="40" value="${esc(i18n('Mamie'))}"></label><label>${esc(i18n('La date'))}<input type="date" name="d" value="${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}"></label>
                <div class="h-l21t-wide"><span class="pk-lab">${esc(i18n('Ce qu’il ou elle a fait'))}</span>${DIPLO.map((k, i) => `<label class="checkbox-line"><input type="checkbox" name="d${i}" ${i < 3 ? 'checked' : ''}> ${esc(i18n(k))}</label>`).join('')}</div>`,
            draw: form => {
                const kid = form.elements.kid.value.trim() || '…', title = i18n('Diplôme du petit généalogiste'), done = DIPLO.filter((k, i) => form.elements['d' + i].checked).map(k => '✓ ' + i18n(k));
                let s = `<rect x="8" y="8" width="281" height="194" fill="#fffdf3" stroke="#1f4e9a" stroke-width="2.4"/><rect x="13" y="13" width="271" height="184" fill="none" stroke="#a87b12" stroke-width="0.8"/>${[[13, 13], [284, 13], [13, 197], [284, 197]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#a87b12" stroke-width="0.8"/><circle cx="${x}" cy="${y}" r="2.5" fill="#1f4e9a"/>`).join('')}
                    <text x="148.5" y="46" text-anchor="middle" font-size="15" font-weight="700" fill="#1f4e9a">${H().x(title)}</text><text x="148.5" y="66" text-anchor="middle" font-size="6">${H().x(i18n('est décerné à'))}</text><text x="148.5" y="86" text-anchor="middle" font-size="16" font-style="italic">${H().x(kid)}</text>
                    ${H().lines(148.5, 102, H().wrap(oldest ? i18n('qui connaît maintenant {n} ancêtres de la famille {fam}, dont le plus ancien est {name}, né(e) en {y}.', {n: String(anc.length), fam, name: T.name(oldest), y: String(oldest.by)}) : i18n('qui a commencé l’arbre de la famille {fam}.', {fam}), 80), 5.5, 1.4, 'text-anchor="middle"')}
                    ${H().lines(60, 130, done, 4.6, 1.5)}<text x="200" y="176" text-anchor="middle" font-size="5">${H().x(i18n('Le {date}', {date: T.dateFr(form.elements.d.value)}))}</text><line x1="170" y1="186" x2="232" y2="186" stroke="#111" stroke-width="0.4"/><text x="200" y="192" text-anchor="middle" font-size="4">${H().x(form.elements.by.value)}</text>
                    <g transform="translate(55 178)"><circle r="13" fill="#a87b12"/><circle r="10" fill="none" stroke="#fff" stroke-width="0.6"/>${L.fir(0, 6, 12, '#fff')}</g>`;
                return {pages: [H().a4(s, true)], land: true, title, name: `diplome-${kid}`};
            }});
    }
    F.push({key: 'diplome-genealogiste', group: 'creer', icon: '🎓', title: 'Le diplôme du petit généalogiste', desc: 'Pour l’enfant qui a cherché avec toi : un vrai diplôme, avec le nombre d’ancêtres trouvés, le plus ancien, et ce qu’il ou elle a fait.', render: renderDiploma});

    /* ═════════ 🥂 14. Le discours de mariage avec l'histoire des deux familles ═════════ */
    L.famStory = (T, tr, p) => {
        if (!p) return []; const anc = [p, ...T.ancestors(tr, p.id, 12).map(a => tr.byId.get(a.id))].filter(H().safe), out = [];
        const oldest = anc.filter(q => q.by).sort((a, b) => a.by - b.by)[0]; if (oldest) out.push(T.g(oldest, 'Le plus ancien que l’on connaisse, {name}, est né en {y}{where}.', 'La plus ancienne que l’on connaisse, {name}, est née en {y}{where}.', {name: T.name(oldest), y: String(oldest.by), where: oldest.bplace ? ' ' + T.at(T.place(tr, oldest.bplace)) : ''}));
        const pl = new Map(); anc.forEach(q => { const n = T.place(tr, q.bplace); if (n) pl.set(n, (pl.get(n) || 0) + 1); }); const top = [...pl].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
        if (top.length) out.push(i18n('C’est une famille de {places}.', {places: T.and(top)}));
        const occ = [...new Set(anc.map(q => q.occ).filter(Boolean))].slice(0, 4); if (occ.length) out.push(i18n('On y a été {list}.', {list: T.and(occ)}));
        const lng = tr.families.filter(f => f.my && [f.a, f.b].every(id => anc.some(q => q.id === id))).map(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); return a?.dy && b?.dy ? {f, a, b, n: Math.min(a.dy, b.dy) - f.my} : null; }).filter(Boolean).sort((x, y) => y.n - x.n)[0];
        if (lng && lng.n >= 20) out.push(i18n('{a} et {b} se sont mariés en {y} et sont restés ensemble {n} ans : un bel exemple à suivre.', {a: lng.a.first, b: lng.b.first, y: String(lng.f.my), n: String(lng.n)}));
        return out;
    };
    async function renderSpeech(host, T) {
        injectCss(); const tr = await T.tree(), list = tr.people.filter(H().safe);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🥂'}); return; }
        const opts = H().personOptions(T, list, H().startSafe(T, tr)?.id);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les prénoms des mariés ne sont pas gardés. Pour chaque famille, choisis un ancêtre : le discours raconte d’où elle vient, puis tu le retouches à ta façon.'))}</p>`,
            controls: `<label>${esc(i18n('Le premier marié'))}<input name="a" maxlength="30" value="${'Margot'}"></label><label>${esc(i18n('Sa famille (un ancêtre)'))}<select name="fa">${opts}</select></label>
                <label>${esc(i18n('Le second marié'))}<input name="b" maxlength="30" value="${esc('Sacha')}"></label><label>${esc(i18n('Sa famille (un ancêtre)'))}<select name="fb">${opts}</select></label>
                <label>${esc(i18n('Qui parle'))}<input name="me" maxlength="40" value="${esc(i18n('le témoin'))}"></label>`,
            one: true,
            draw: form => {
                const a = form.elements.a.value.trim() || 'A', b = form.elements.b.value.trim() || 'B', pa = tr.byId.get(Number(form.elements.fa.value)), pb = tr.byId.get(Number(form.elements.fb.value));
                const sa = L.famStory(T, tr, pa), sb = L.famStory(T, tr, pb), ta = pa?.last ? pa.last.toUpperCase() : '', tb = pb?.last ? pb.last.toUpperCase() : '';
                const placesA = new Set([pa, ...T.ancestors(tr, pa?.id || 0, 12).map(x => tr.byId.get(x.id))].filter(H().safe).map(q => T.place(tr, q.bplace)).filter(Boolean));
                const common = [pb, ...T.ancestors(tr, pb?.id || 0, 12).map(x => tr.byId.get(x.id))].filter(H().safe).map(q => T.place(tr, q.bplace)).filter(n => n && placesA.has(n));
                const paras = [i18n('Chers {a} et {b}, chères familles, chers amis,', {a, b}), i18n('Je suis {me}, et avant de lever nos verres, je voudrais vous raconter d’où vous venez tous les deux.', {me: form.elements.me.value.trim() || i18n('le témoin')}),
                    ...(sa.length ? [i18n('Du côté de {a}, la famille {fam}.', {a, fam: ta}), ...sa] : []), ...(sb.length ? [i18n('Du côté de {b}, la famille {fam}.', {b, fam: tb}), ...sb] : []),
                    common.length ? i18n('Et voilà que vos deux familles se croisaient déjà à {place} : le hasard fait bien les choses.', {place: common[0]}) : i18n('Vos deux familles ne s’étaient jamais croisées : il a fallu vous deux pour les réunir.'),
                    i18n('Aujourd’hui, une nouvelle page s’écrit dans ces deux histoires. Levons nos verres à {a} et {b} !', {a, b})];
                host._speech = paras.join('\n\n');
                return {pages: L.textPages(i18n('Pour le mariage de {a} et {b}', {a, b}), paras, {size: 5.2, width: 70}), title: i18n('Le discours de mariage'), name: 'discours-mariage'};
            },
            after: (r, out) => { out.insertAdjacentHTML('afterbegin', `<div class="h-l21-panel" data-speech><label class="h-l21t-wide" style="display:grid;gap:4px">${esc(i18n('Le texte, à retoucher puis copier'))}<textarea rows="12" data-speech-txt style="width:100%;box-sizing:border-box">${esc(host._speech || '')}</textarea></label><div class="h-l21t-btns"><button type="button" class="button secondary" data-speech-copy>${esc(i18n('📋 Copier le texte'))}</button><button type="button" class="button secondary" data-speech-say>${esc(i18n('▶ Lire à voix haute'))}</button></div></div>`);
                out.querySelector('[data-speech-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(out.querySelector('[data-speech-txt]').value); T.toast(i18n('Copié.'), 'success'); } catch (_) { T.toast(i18n('Copie impossible : sélectionne le texte à la main.'), 'error'); } });
                out.querySelector('[data-speech-say]').addEventListener('click', () => { T.hush(); T.say(out.querySelector('[data-speech-txt]').value); }); }});
    }
    F.push({key: 'discours-mariage', group: 'creer', icon: '🥂', title: 'Le discours de mariage', desc: 'Un discours qui raconte l’histoire des deux familles (lieux, métiers, plus ancien ancêtre, plus long mariage) : à retoucher, copier, lire ou imprimer.', render: renderSpeech});

    /* ═════════ 🕊️ 15. La page hommage d'un défunt ═════════ */
    async function renderTribute(host, T) {
        injectCss(); const tr = await T.tree(), list = tr.people.filter(p => H().safe(p) && p.dy).sort((a, b) => (b.dy || 0) - (a.dy || 0) || String(b.dd).localeCompare(String(a.dd)));
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucune personne disparue avec une date de décès (ni les vivants ni les fiches confidentielles ne sont proposés).'), {icon: '🕊️'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Seulement les personnes disparues dont la fiche n’est ni confidentielle ni cachée au partage ; les plus récentes d’abord. Le mot que tu écris n’est pas gardé : il est imprimé, c’est tout.'))}</p>`,
            controls: `<label>${esc(i18n('La personne'))}<select name="who">${list.map(p => `<option value="${p.id}">${esc(T.name(p))} (${esc(T.life(p))})</option>`).join('')}</select></label>
                <label class="h-l21t-wide">${esc(i18n('Quelques mots de la famille'))}<textarea name="msg" rows="3" maxlength="600" placeholder="${esc(i18n('Ce qu’on gardera de toi…'))}"></textarea></label>`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null;
                const story = T.story(tr, p), msg = form.elements.msg.value.trim();
                const s = `<rect x="15" y="15" width="180" height="267" fill="none" stroke="#555" stroke-width="0.6"/>${H().face(T, p, 70, 30, 70, 84)}<text x="105" y="132" text-anchor="middle" font-size="10" font-weight="700">${H().x(T.name(p))}</text><text x="105" y="142" text-anchor="middle" font-size="6" fill="#555">${H().x(T.life(p))}</text>
                    ${H().lines(28, 160, story.flatMap(l => H().wrap(l, 64)).slice(0, 14), 4.6, 1.5)}${msg ? `<line x1="60" y1="${232}" x2="150" y2="232" stroke="#a87b12" stroke-width="0.5"/>${H().lines(105, 244, H().wrap(msg, 60).slice(0, 6), 5, 1.4, 'text-anchor="middle" font-style="italic"')}` : ''}`;
                return {pages: [H().a4(s)], title: i18n('En souvenir de {name}', {name: T.name(p)}), name: `hommage-${p.first || ''}`};
            }});
    }
    F.push({key: 'hommage', group: 'creer', icon: '🕊️', title: 'La page hommage', desc: 'Pour une personne disparue (jamais une fiche confidentielle ni cachée au partage) : son portrait, ses dates, sa vie racontée par sa fiche et quelques mots de la famille.', render: renderTribute});
    ext.tresorRelated.hommage = [[i18n('🕯️ Allumer une bougie'), () => ext.tresors.open('bougie')]];
})();
