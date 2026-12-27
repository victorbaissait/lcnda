/**
 * ✨ Trésors — lot 29 (groupe F, la recherche), avec les aides des lots 21 (ext.L21), 26 (ext.L26) et 27 (ext.L27b) ; rien ne part sur Internet.
 * Ici : 🌳 Les racines les plus profondes (le plus ancien acte de chaque branche, et l'affiche des racines), 🏛️ Le carnet de visite
 * aux archives (par dépôt : les actes à chercher, les séries, les cotes, ce qui est déjà vu ; d'après « Que manque-t-il ? »),
 * 💬 Le message prêt pour l'entraide (le blocage résumé, à copier sur un forum, sans aucun vivant ; d'après « Murs de brique » et le
 * Journal des recherches, gardé si on veut dans « Demandes d'entraide »), 🏆 Le défi des 5 générations (31 cases, le score, la médaille,
 * les prochaines cases à remplir), 🧩 Le mur des énigmes (les ancêtres introuvables en avis de recherche, avec leurs indices),
 * 📮 « Avez-vous ce document ? » (la liste des papiers de famille recherchés, à envoyer aux cousins), 📖 Le livre des actes (l'acte et sa
 * transcription, en joli livre).
 * Règles : ni vivants ni fiches confidentielles (H.safe ; le serveur filtre aussi : lib/tresors_lot29f.php) ; réglages sous
 * « genealogie-tresors-lot29f » (dans les réglages enregistrés) ; ce qui est tapé à la main (cotes, cases cochées, signature, papiers
 * ajoutés) sous « genealogie-tresors-lot29f-donnees » (cet ordinateur seulement) ; couleurs : UI.colorField ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = ext.L27b, A = () => window.LCNDA_APP;
    if (!X || !Y) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();
    const undoToast = (msg, undo) => { if (A().undoToast) A().undoToast(msg, {undo}); else A().toast(msg); };

    /* ═════════ Les aides communes (ext.L29f) ═════════ */
    const STYLE = `.h-l29f .h-l21-form>label{gap:4px}
.h-l29f-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px;min-width:0}
.h-l29f-list{display:grid;gap:10px;margin:0 0 14px;min-width:0}
.h-l29f-item{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;min-width:0;overflow-wrap:anywhere;display:grid;gap:6px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l29f-item.is-done{opacity:.7}
.h-l29f-item h4{margin:0;font-size:15px}
.h-l29f-item label{display:grid;gap:4px;min-width:0}
.h-l29f-item input:not([type=checkbox]){max-width:100%;min-width:0}
.h-l29f-meta{font-size:13px;color:var(--muted,#555)}
.h-l29f-tag{display:inline-block;border:1px solid var(--ink,#111);padding:0 6px;font-size:12px;background:#fff3c4;color:#111;margin:0 4px 2px 0}
.h-l29f-tag.is-ok{background:#d6f5d6}
.h-l29f-h3{margin:14px 0 8px;font-size:16px}
.h-l29f-grid{display:grid;grid-template-columns:repeat(16,minmax(0,1fr));gap:3px;margin:0 0 12px;min-width:0}
.h-l29f-slot{border:2px solid var(--ink,#111);min-height:34px;display:grid;place-items:center;font-size:11px;font-weight:700;color:#111;min-width:0;overflow:hidden;white-space:nowrap;padding:0 1px;background:#fff}
.h-l29f-slot[data-lv="0"]{border-style:dashed;background:#f2f2f2;color:#777}.h-l29f-slot[data-lv="1"]{background:#ffd7d2}.h-l29f-slot[data-lv="2"]{background:#ffe7b8}.h-l29f-slot[data-lv="3"]{background:#fff3a6}.h-l29f-slot[data-lv="4"]{background:#dff3c8}.h-l29f-slot[data-lv="5"]{background:#9fe0a8}
.h-l29f-score{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin:0 0 12px}
.h-l29f-big{font-size:clamp(28px,7vw,44px);font-weight:800;font-family:Georgia,serif;line-height:1}
.h-l29f-msg{width:100%;min-height:300px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px;line-height:1.5;box-sizing:border-box;max-width:100%}
.h-l29f-check{display:flex;gap:8px;align-items:flex-start;min-width:0}
.h-l29f-check input{margin-top:3px;flex:none}
.h-l29f-hints{margin:0;padding-left:18px;font-size:13px}
.h-l29f-docs{display:grid;gap:4px;flex:1 1 100%;min-width:0}
.h-l29f-docs b{margin-top:6px}
:root[data-theme="dark"] .h-l29f-tag{background:#4a3c00;color:#fff}:root[data-theme="dark"] .h-l29f-tag.is-ok{background:#1e5b2a;color:#fff}
:root[data-theme="dark"] .h-l29f-slot{color:#111}:root[data-theme="dark"] .h-l29f-slot[data-lv="0"]{background:#2b2b2b;color:#bbb}`;
    const css = () => { Y.css(); X.css(); H().injectCss(); if (document.getElementById('h-l29f-css')) return; const st = document.createElement('style'); st.id = 'h-l29f-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const L = ext.L29f = {css, i18n, esc, N};
    const ro = () => X.ro();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot29f », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot29f';
    L.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    L.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    /** ce qui est tapé ou coché à la main (cotes, « vu », signature, papiers ajoutés) : sur cet ordinateur seulement, jamais dans les réglages du site */
    const D_KEY = 'genealogie-tresors-lot29f-donnees';
    L.data = k => { try { const o = JSON.parse(localStorage.getItem(D_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    L.setData = (k, v) => { try { const o = JSON.parse(localStorage.getItem(D_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(D_KEY, JSON.stringify(o)); } catch (_) {} };
    L.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l29f-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    L.color = (form, name, def) => X.color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    L.setup = (form, key) => {
        const saved = L.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l29f-color]').forEach(sl => { const n = sl.dataset.l29fColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { if (ro()) return; const o = {}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); L.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l29f); form._l29f = setTimeout(save, 400); });
        return saved;
    };
    /** une affiche dans l'atelier de mise en page (textes en blocs modifiables) */
    L.layout = async (T, name, svg, land = false) => { if (!svg) return; const s = await H().inline(svg); return T.toLayout(name, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), land ? {w: 297, h: 210} : {}); };
    /** les boutons d'une page de création : 🖨, ⤓ SVG / PNG (et d'autres), 📐 la mise en page, et le reste dans « ⋯ » */
    L.acts = (host, T, c, {extra = [], more = []} = {}) => {
        const name = e => `${H().slug(c.last?.name || c.last?.title || 'tresor')}${e}`;
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages?.length) H().print(c.last.title || '', c.last.printPages || c.last.pages, !!c.last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (c.last?.pages?.[0] ? H().inline(c.last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (c.last?.pages?.[0] ? T.svgPng(await H().inline(c.last.pages[0]), 2400) : null)}, ...extra],
            layout: () => L.layout(T, c.last?.title || '', c.last?.pages?.[0], !!c.last?.land), media: ro() ? null : true, more});
    };
    /** une page de création (aperçu des pages) dont les réglages sont gardés sous la clé du trésor */
    L.creation = (host, T, key, o) => { css(); host.classList.add('h-l24', 'h-l29f'); const c = H().creation(host, T, o); L.setup(c.form, key); L.acts(host, T, c, o); return c; };
    /** ce que lisent ces trésors dans la base (lib/tresors_lot29f.php) */
    L.get = (T, what, params = {}) => T.api('tresor29f', {what, ...params});
    L.copy = async (T, text) => { try { await navigator.clipboard.writeText(text); T.toast(i18n('Copié.'), 'success'); return true; } catch (_) { T.toast(i18n('Copie impossible : sélectionne le texte à la main.'), 'error'); return false; } };
    /** la place dans la lignée : « la personne de départ », « le père », « la grand-mère (côté mère) »… */
    L.rel = (sosa, female) => (sosa === 1 ? i18n('la personne de départ') : Y.rel(sosa, female));
    /** le nom qu'on peut montrer (sinon la place dans la lignée) */
    L.who = (T, p, sosa) => (p && H().safe(p) ? T.name(p) : sosa ? L.rel(sosa, p?.gender === 'female' || sosa % 2 === 1) : i18n('Quelqu’un de la famille'));
    const yrs = (a, b) => (a && b && a !== b ? `${a}–${b}` : String(a || b || ''));
    const pageOf = (inner, land) => H().a4(inner, land);
    const x = s => H().x(s);

    /* ═════════ 🌳 11. Les racines les plus profondes ═════════ */
    const TAG_LABEL = {BIRT: N('naissance'), CHR: N('baptême'), BAPM: N('baptême'), MARR: N('mariage'), DEAT: N('décès'), BURI: N('sépulture'), OCCU: N('métier'), CENS: N('recensement'), RESI: N('domicile')};
    /** une branche par ancêtre à la génération choisie (1 : les 2 parents, 2 : les 4 grands-parents, 3 : les 8 arrière-grands-parents),
     *  et dans chacune le plus ancien acte daté d'un ancêtre qu'on peut montrer → [{sosa, head, best: {y, tag, label, place, p, gen, sosa}, gens, n}] */
    L.roots = (T, tr, depth) => {
        const st = T.start(tr); if (!st) return [];
        const slot = new Map(), walk = (p, g, s) => { if (!p || g > depth) return; if (g === depth) { if (!slot.has(s)) slot.set(s, p); return; } walk(tr.byId.get(p.father), g + 1, 2 * s); walk(tr.byId.get(p.mother), g + 1, 2 * s + 1); };
        walk(st, 0, 1); const out = [];
        for (let s = 2 ** depth; s < 2 ** (depth + 1); s++) {
            const head = slot.get(s) || null; if (!head) { out.push({sosa: s, head: null, best: null, gens: 0, n: 0}); continue; }
            let best = null, gens = 0; const anc = X.tree(T, tr, head, 60);
            anc.forEach(a => { gens = Math.max(gens, a.gen); const p = a.p; if (!H().safe(p)) return;
                const recs = (tr.evBy.get('p' + p.id) || []).filter(e => e.y).map(e => ({y: e.y, tag: e.tag, label: e.label, place: e.place}));
                (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (o && !H().safe(o)) return; (tr.evBy.get('f' + f.id) || []).filter(e => e.y).forEach(e => recs.push({y: e.y, tag: e.tag, label: e.label, place: e.place})); });
                if (p.by) recs.push({y: p.by, tag: 'BIRT', label: '', place: p.bplace});
                recs.forEach(r => { if (!best || r.y < best.y) best = {...r, p, gen: depth + a.gen, sosa: a.sosa - 2 ** a.gen + s * 2 ** a.gen}; }); });
            out.push({sosa: s, head, best, gens: depth + gens, n: anc.length});
        }
        return out;
    };
    const recLabel = r => (TAG_LABEL[r.tag] ? i18n(TAG_LABEL[r.tag]) : r.label ? i18n(r.label) : i18n('un acte'));
    const branchName = (T, b) => (b.head && H().safe(b.head) && b.head.last ? i18n('Branche {name}', {name: b.head.last.toUpperCase()}) : L.rel(b.sosa, b.sosa % 2 === 1));
    async function renderRoots(host, T) {
        css(); const tr = await T.tree(), st = T.start(tr);
        if (!st || !L.roots(T, tr, 1).some(b => b.best)) { host.innerHTML = T.empty(i18n('Il faut une personne de départ et au moins un ancêtre disparu avec une date.'), {icon: '🌳'}); return; }
        const c = L.creation(host, T, 'racines-profondes', {
            intro: `<p class="h-l21-note">${esc(i18n('Jusqu’où remonte chaque branche ? Pour chacune, le plus ancien acte daté de ses ancêtres : plus la racine est longue, plus l’acte est ancien. L’affiche s’imprime, les textes se modifient dans la mise en page.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les branches'))}</span>${H().seg('depth', [['1', i18n('2 : les parents')], ['2', i18n('4 : les grands-parents')], ['3', i18n('8 : les arrière-grands-parents')]], '2')}</div>
                <label style="flex:1 1 220px">${esc(i18n('Le titre'))}<input name="title" maxlength="80" value="${esc(i18n('Nos racines les plus profondes'))}"></label>${L.colorSlot('ink', i18n('La couleur des racines'), '#6b4a2b')}`,
            draw: form => {
                const depth = Number(H().segVal(form, 'depth') || 2), br = L.roots(T, tr, depth), ink = L.color(form, 'ink', '#6b4a2b'), title = form.elements.title.value.trim() || i18n('Nos racines les plus profondes');
                const found = br.filter(b => b.best); if (!found.length) return {pages: []};
                const now = yearNow(), minY = Math.min(...found.map(b => b.best.y)), top = 70, bottom = 186, Yof = y => top + (now - y) / Math.max(1, now - minY) * (bottom - top);
                const n = br.length, w = 297 / n; let s = `<rect x="0" y="0" width="297" height="${top}" fill="#eef6ff"/><rect x="0" y="${top}" width="297" height="${210 - top}" fill="#f6efe2"/>
                    <text x="148.5" y="16" text-anchor="middle" font-size="11" font-weight="800">${x(title)}</text>
                    <rect x="138" y="30" width="21" height="${top - 30}" fill="${ink}"/><ellipse cx="148.5" cy="30" rx="58" ry="16" fill="#3d8b40"/><ellipse cx="120" cy="38" rx="26" ry="11" fill="#4ea852"/><ellipse cx="177" cy="38" rx="26" ry="11" fill="#4ea852"/>
                    <text x="148.5" y="${top - 4}" text-anchor="middle" font-size="4.4" fill="#fff" font-weight="700">${x(String(now))}</text>`;
                for (let y = Math.ceil(minY / 50) * 50; y < now; y += 50) s += `<line x1="4" y1="${H().r(Yof(y))}" x2="293" y2="${H().r(Yof(y))}" stroke="#d8c8a8" stroke-width="0.3" stroke-dasharray="1.5 1.5"/><text x="5" y="${H().r(Yof(y) - 1)}" font-size="3" fill="#8a6b3a">${y}</text>`;
                br.forEach((b, i) => { const cx = w * i + w / 2; if (!b.best) { s += `<text x="${H().r(cx)}" y="${top + 12}" text-anchor="middle" font-size="3.6" fill="#777">${x(i18n('branche à découvrir'))}</text>`; return; }
                    const ey = H().r(Yof(b.best.y)), sw = Math.max(1.2, 6 - depth * 1.3);
                    s += `<path d="M148.5 ${top} C ${H().r(148.5 + (cx - 148.5) * 0.2)} ${top + 25}, ${H().r(cx)} ${H().r(Math.min(ey, top + 30))}, ${H().r(cx)} ${ey}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round"/>`;
                    s += `<circle cx="${H().r(cx)}" cy="${ey}" r="2.6" fill="${ink}"/>`;
                    const tx = H().r(cx), ty = Math.min(ey + 8, 200), fz = depth === 3 ? 3 : 3.8, wr = depth === 3 ? 18 : depth === 2 ? 30 : 50;
                    s += `<text x="${tx}" y="${ty}" text-anchor="middle" font-size="${fz + 2.6}" font-weight="800" fill="${ink}">${b.best.y}</text>`;
                    s += H().lines(tx, ty + fz + 1.6, [...H().wrap(T.name(b.best.p), wr).slice(0, 2), ...H().wrap(`${recLabel(b.best)}${b.best.place && T.place(tr, b.best.place) ? ' · ' + T.place(tr, b.best.place) : ''}`, wr).slice(0, 2)], fz, 1.2, 'text-anchor="middle"');
                    s += `<text x="${tx}" y="${top + 6}" text-anchor="middle" font-size="${fz}" font-weight="700">${x(H().wrap(branchName(T, b), wr)[0])}</text>`; });
                const deepest = found.slice().sort((a, b) => a.best.y - b.best.y)[0];
                s += `<text x="148.5" y="206" text-anchor="middle" font-size="3.6" fill="#5b4630">${x(i18n('La racine la plus profonde : {year}, {name} ({gens} générations).', {year: String(deepest.best.y), name: T.name(deepest.best.p), gens: String(deepest.best.gen)}))}</text>`;
                return {title, name: 'racines-profondes', pages: [pageOf(s, true)], land: true, br};
            },
            after: r => drawList(r.br),
            extra: [{icon: '📊', label: i18n('Les branches (CSV)'), name: 'racines-profondes.csv', media: false, make: async () => X.csv([[i18n('Branche'), i18n('Année'), i18n('Ancêtre'), i18n('Acte'), i18n('Lieu'), i18n('Générations')], ...(c.last?.br || []).filter(b => b.best).map(b => [branchName(T, b), b.best.y, T.name(b.best.p), recLabel(b.best), T.place(tr, b.best.place), b.best.gen])])}],
            more: [{label: i18n('🏛️ Les actes manquants'), run: () => ext.tresors.open('actes-manquants')}]});
        const list = X.more(host, 'racines-profondes');
        function drawList(br) { list.innerHTML = `<div class="h-l26-cards">${br.map(b => `<article class="h-l26-card" data-rp="${b.sosa}"><h4>${esc(branchName(T, b))}</h4>${b.best
            ? `<p class="h-l21-big" style="margin:0">${b.best.y}</p><p>${esc(T.name(b.best.p))} · ${esc(recLabel(b.best))}${b.best.place && T.place(tr, b.best.place) ? ` · ${esc(T.place(tr, b.best.place))}` : ''}</p><p class="h-l26-muted">${esc(i18n('{gens} générations au-dessus de la personne de départ', {gens: String(b.best.gen)}))}</p><button type="button" class="button small secondary h-tr-noprint" data-rp-open="${b.best.p.id}">${esc(i18n('Voir la fiche'))}</button>`
            : `<p class="h-l26-muted">${esc(i18n('Aucun acte daté dans cette branche : elle attend son chercheur.'))}</p>`}</article>`).join('')}</div>`; }
        list.addEventListener('click', e => { const b = e.target.closest('[data-rp-open]'); if (b) T.openPerson(Number(b.dataset.rpOpen)); });
        return c;
    }
    F.push({key: 'racines-profondes', group: 'decouvrir', icon: '🌳', title: 'Les racines les plus profondes', desc: 'Le plus ancien acte de chaque branche (parents, grands-parents ou arrière-grands-parents) : jusqu’où remonte chacune, et l’affiche des racines.', render: renderRoots});
    ext.tresorRelated['racines-profondes'] = [[i18n('🏛️ Les actes manquants'), () => ext.tresors.open('actes-manquants')], [i18n('🏆 Le défi des 5 générations'), () => ext.tresors.open('defi-5-generations')]];

    /* ═════════ 🏛️ 12. Le carnet de visite aux archives ═════════ */
    const GAP_KIND = {birth: N('Acte de naissance ou de baptême'), marriage: N('Acte de mariage'), death: N('Acte de décès ou de sépulture'), parents: N('Les parents (acte de mariage ou de naissance)'), census: N('Recensements'), socface: N('Recensements'), military: N('Registre matricule'), succession: N('Déclaration de succession'), contract: N('Contrat de mariage')};
    const gapKind = k => i18n(GAP_KIND[k] || N('Un acte')); L.gapKind = gapKind; // (aussi pour « 📋 Mettre dans la liste », heritage-tresors-listes-liens.js)
    async function renderArchives(host, T) {
        css(); host.classList.add('h-l24', 'h-l29f'); const tr = await T.tree(), isRo = ro(), pr = L.pref('carnet-archives');
        let gen = ['5', '7', '10'].includes(pr.gen) ? pr.gen : '7', depot = pr.depot || '', show = pr.show === 'all' ? 'all' : 'todo', data = null;
        const book = () => { const d = L.data('carnet'); return {items: d.items && typeof d.items === 'object' ? d.items : {}}; };
        let mine = book(); const keep = () => L.setData('carnet', mine);
        if (ext.tresorLinks?.archives) mine = await ext.tresorLinks.archives.load(mine).catch(() => mine); // 📋 lot 32 : la liste « Planificateur de visite d’archives » est la source (heritage-tresors-listes-liens.js)
        const savePref = () => { if (!isRo) L.setPref('carnet-archives', {gen, depot, show}); };
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Avant d’aller aux archives : pour chaque dépôt, les actes qui manquent à la lignée, la commune, les années et la série où chercher. Note la cote trouvée dans l’inventaire, coche ce qui est vu ; le carnet s’imprime pour la salle de lecture.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-ca-form data-lc-nosubmit><div><span class="pk-lab">${esc(i18n('La lignée sur'))}</span>${H().seg('gen', [['5', i18n('5 générations')], ['7', i18n('7 générations')], ['10', i18n('10 générations')]], gen)}</div>
            <label style="flex:1 1 220px">${esc(i18n('Le dépôt d’archives'))}<select name="depot" data-ca-depot></select></label><div><span class="pk-lab">${esc(i18n('Montrer'))}</span>${H().seg('show', [['todo', i18n('À voir')], ['all', i18n('Tout')]], show)}</div></form>
            <div class="h-l29f-row h-tr-noprint"><button type="button" class="button small secondary" data-ca-gaps>${esc(i18n('🔍 Ouvrir « Que manque-t-il ? »'))}</button><button type="button" class="button small secondary" data-h-open-list="archive_visits">${esc(i18n('🗄️ Le planificateur de visite d’archives'))}</button></div>
            <div data-ca-out></div>`;
        const form = host.querySelector('[data-ca-form]'), out = host.querySelector('[data-ca-out]'), sel = form.elements.depot;
        const rows = () => (data?.items || []).filter(it => it.archive === depot && tr.byId.get(it.person_id) && H().safe(tr.byId.get(it.person_id)));
        const who = it => { const p = tr.byId.get(it.person_id); return p ? T.name(p) : it.name; };
        const draw = () => {
            if (!data?.archives?.length) { out.innerHTML = T.empty(i18n('Rien ne manque à la lignée sur ces générations : bravo !'), {icon: '🏛️'}); return; }
            const list = rows().filter(it => show === 'all' || !mine.items[it.key]?.vu);
            if (!list.length) { out.innerHTML = T.empty(i18n('Tout est vu pour ce dépôt.'), {icon: '✅'}); return; }
            const byPlace = new Map(); list.forEach(it => { const k = it.place || i18n('Commune inconnue'); if (!byPlace.has(k)) byPlace.set(k, []); byPlace.get(k).push(it); });
            out.innerHTML = [...byPlace].map(([pl, its]) => `<h3 class="h-l29f-h3">📍 ${esc(pl)}</h3><div class="h-l29f-list">${its.map(it => { const m = mine.items[it.key] || {};
                return `<article class="h-l29f-item${m.vu ? ' is-done' : ''}" data-ca="${esc(it.key)}"><h4>${esc(gapKind(it.kind))} · ${esc(who(it))}</h4>
                    <div class="h-l29f-meta">${esc(yrs(it.from, it.to))}${it.why ? ' · ' + esc(it.why) : ''}</div>
                    <div>${it.series ? `<span class="h-l29f-tag">${esc(it.series)}</span>` : ''}${it.decennial?.length ? `<span class="h-l29f-tag">${esc(i18n('Tables décennales {list}', {list: it.decennial.join(', ')}))}</span>` : ''}${it.digested ? `<span class="h-l29f-tag is-ok">${esc(i18n('Déjà dans le Journal des recherches'))}</span>` : ''}</div>
                    ${it.detail ? `<div class="h-l29f-meta">${esc(it.detail)}</div>` : ''}
                    ${isRo ? '' : `<div class="h-l29f-row" style="margin:0"><label style="flex:1 1 160px">${esc(i18n('La cote'))}<input data-ca-cote maxlength="80" value="${esc(m.cote || '')}" placeholder="${esc(i18n('ex. 4 E 123'))}"></label><label class="h-l29f-check"><input type="checkbox" data-ca-vu ${m.vu ? 'checked' : ''}> ${esc(i18n('Vu'))}</label></div>`}</article>`; }).join('')}</div>`).join('');
        };
        const load = async () => {
            out.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Les actes à chercher…')) : '';
            try { data = await L.get(T, 'gaps', {gen}); } catch (err) { out.innerHTML = T.empty(err.message || String(err), {icon: '⛔'}); return; }
            const arch = (data.archives || []).filter(a => (data.items || []).some(it => it.archive === a.key && H().safe(tr.byId.get(it.person_id))));
            data.archives = arch; if (!arch.some(a => a.key === depot)) depot = arch[0]?.key || '';
            sel.innerHTML = arch.map(a => `<option value="${esc(a.key)}" ${a.key === depot ? 'selected' : ''}>${esc(a.label)} (${a.count})</option>`).join(''); draw();
        };
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(v => v.setAttribute('aria-pressed', String(v === b)));
            const sg = b.closest('[data-seg]').dataset.seg; if (sg === 'gen') { gen = b.dataset.v; savePref(); load(); } else { show = b.dataset.v; savePref(); draw(); } });
        sel.addEventListener('change', () => { depot = sel.value; savePref(); draw(); });
        host.querySelector('[data-ca-gaps]').addEventListener('click', () => { A().state.researchKind = 'gaps'; A().setModule('recherche'); });
        out.addEventListener('change', e => { if (isRo) return; const art = e.target.closest('[data-ca]'); if (!art) return; const k = art.dataset.ca, m = mine.items[k] = mine.items[k] || {};
            if (e.target.matches('[data-ca-vu]')) { m.vu = e.target.checked; keep(); if (m.vu && show === 'todo') { draw(); undoToast(i18n('Marqué comme vu.'), () => { m.vu = false; keep(); draw(); if (m._id) ext.tresorLinks?.archives?.put(m, {}).catch(() => {}); }); } else art.classList.toggle('is-done', m.vu); }
            if (e.target.matches('[data-ca-cote]')) { m.cote = e.target.value.trim(); keep(); T.toast(i18n('Enregistré.'), 'success'); }
            const it = (data?.items || []).find(x => x.key === k), dep = data?.archives?.find(a => a.key === depot)?.label || depot; // 📋 lot 32 : aussi dans la liste (un ancêtre disparu, jamais un vivant)
            if (it && ext.tresorLinks?.archives) ext.tresorLinks.archives.put(m, {key: k, title: `${gapKind(it.kind)} · ${who(it)}`, place: it.place || '', depot: dep}).then(() => keep()).catch(err => T.toast(err.message || String(err), 'error')); });
        const title = () => { const a = data?.archives?.find(v => v.key === depot); return i18n('Carnet de visite : {depot}', {depot: a?.label || ''}); };
        const printIt = () => { const list = rows(); if (!list.length) return T.toast(i18n('Rien à imprimer pour ce dépôt.'), 'error');
            const byPlace = new Map(); list.forEach(it => { const k = it.place || i18n('Commune inconnue'); if (!byPlace.has(k)) byPlace.set(k, []); byPlace.get(k).push(it); });
            const html = `<main class="pg"><h1>${esc(title())}</h1><p>${esc(i18n('Date de la visite : ____ / ____ / ________'))} · ${esc(i18n('Cote de ma carte de lecteur : ____________'))}</p>
                <p class="tip">${esc(i18n('À emporter : une pièce d’identité, un crayon à papier (pas de stylo en salle de lecture), un appareil photo sans flash, ce carnet.'))}</p>
                ${[...byPlace].map(([pl, its]) => `<h2>📍 ${esc(pl)}</h2><table><thead><tr><th style="width:8mm">✓</th><th>${esc(i18n('Ancêtre'))}</th><th>${esc(i18n('Ce qu’on cherche'))}</th><th>${esc(i18n('Années'))}</th><th>${esc(i18n('Série'))}</th><th>${esc(i18n('Cote'))}</th><th>${esc(i18n('Trouvé ?'))}</th></tr></thead><tbody>
                ${its.map(it => { const m = mine.items[it.key] || {}; return `<tr><td>${m.vu ? '☑' : '☐'}</td><td>${esc(who(it))}</td><td>${esc(gapKind(it.kind))}${it.decennial?.length ? `<br><small>${esc(i18n('Tables décennales {list}', {list: it.decennial.join(', ')}))}</small>` : ''}</td><td>${esc(yrs(it.from, it.to))}</td><td>${esc(it.series)}</td><td>${esc(isRo ? '' : m.cote || '')}</td><td></td></tr>`; }).join('')}</tbody></table>`).join('')}</main>`;
            ext.tresorPrint(title(), '.pg{max-width:190mm;margin:8mm auto;padding:6mm;background:#fff;color:#111;font-family:Georgia,serif}.pg h1{font-size:17pt;margin:0 0 3mm}.pg h2{font-size:12pt;margin:5mm 0 2mm}.tip{border:1px solid #111;padding:2mm 3mm;font-size:9.5pt}table{border-collapse:collapse;width:100%;font-size:9pt}td,th{border:1px solid #111;padding:1.5mm;text-align:left;vertical-align:top}tr{break-inside:avoid}small{color:#555}', html); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le carnet du dépôt choisi (aperçu, ⤓ PDF)'), run: printIt},
            exports: [{icon: '📊', label: i18n('Le carnet (CSV)'), name: 'carnet-archives.csv', media: false, make: async () => X.csv([[i18n('Commune'), i18n('Ancêtre'), i18n('Ce qu’on cherche'), i18n('Années'), i18n('Série'), i18n('Cote'), i18n('Vu')], ...rows().map(it => [it.place, who(it), gapKind(it.kind), yrs(it.from, it.to), it.series, isRo ? '' : mine.items[it.key]?.cote || '', mine.items[it.key]?.vu ? '✓' : ''])])}]});
        await load();
    }
    F.push({key: 'carnet-archives', group: 'outils', icon: '🏛️', title: 'Le carnet de visite aux archives', desc: 'Par dépôt d’archives : les actes qui manquent à la lignée, la commune, les années, la série, la cote à noter et ce qui est déjà vu. Le carnet s’imprime pour la salle de lecture.', render: renderArchives});
    ext.tresorRelated['carnet-archives'] = [[i18n('🤝 Le parrainage de recherche'), () => ext.tresors.open('parrainage-recherche')], [i18n('🧩 Le mur des énigmes'), () => ext.tresors.open('mur-enigmes')]];

    /* ═════════ 💬 13. Le message prêt pour l'entraide ═════════ */
    const WANT = {parents: N('ses parents'), birth: N('sa naissance'), marriage: N('son mariage'), death: N('son décès'), origin: N('l’origine de la famille')};
    const MISSING = {both: N('Père et mère inconnus'), father: N('Père inconnu'), mother: N('Mère inconnue')};
    /** le message (texte brut) : seulement des fiches qu'on peut montrer ; jamais la note du mur ni un indice de la base */
    L.helpText = (T, tr, p, {want = 'parents', fmt = 'forum', tried = []} = {}) => {
        const pl = id => T.place(tr, id), dept = id => { const c = id && tr.places[id]?.county; return c ? ` (${c})` : ''; }, at = id => (pl(id) ? ' ' + T.at(pl(id) + dept(id)) : '');
        const short = fmt === 'court', lines = [], known = [], b = short ? '• ' : '- ';
        lines.push(i18n('Recherche : {what} — {name} ({life})', {what: i18n(WANT[want] || WANT.parents), name: T.name(p), life: T.life(p) || '?'}), '', i18n('Bonjour à toutes et à tous,'), '');
        lines.push(want === 'parents' ? i18n('Je cherche les parents de {name}.', {name: T.name(p)}) : want === 'birth' ? i18n('Je cherche la naissance (date et lieu) de {name}.', {name: T.name(p)})
            : want === 'marriage' ? i18n('Je cherche le mariage de {name}.', {name: T.name(p)}) : want === 'death' ? i18n('Je cherche le décès (date et lieu) de {name}.', {name: T.name(p)}) : i18n('Je cherche d’où venait la famille de {name}.', {name: T.name(p)}), '');
        if (p.by) known.push(T.g(p, 'Né {when}{where}.', 'Née {when}{where}.', {when: T.on(p.bd, p.by), where: at(p.bplace)}));
        if (p.occ) known.push(i18n('Métier : {occ}.', {occ: p.occ}));
        (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a), ok = o && H().safe(o);
            if (f.my || ok) known.push(T.g(p, 'Marié {when}{where}{to}.', 'Mariée {when}{where}{to}.', {when: f.my ? T.on(f.md, f.my) : '', where: at(f.mplace), to: ok ? ' ' + i18n('avec {name} ({life})', {name: T.name(o), life: T.life(o) || '?'}) : ''}).replace(/\s+\./, '.').replace(/\s{2,}/g, ' '));
            const kids = (f.children || []).map(id => tr.byId.get(id)).filter(k => H().safe(k)); if (kids.length) known.push(i18n('Enfants : {list}.', {list: kids.slice(0, 10).map(k => `${T.name(k)}${k.by ? ` (${k.by})` : ''}`).join(', ')})); });
        [['father', N('Père : {name} ({life}).')], ['mother', N('Mère : {name} ({life}).')]].forEach(([k, s]) => { const q = tr.byId.get(p[k]); if (q && H().safe(q)) known.push(i18n(s, {name: T.name(q), life: T.life(q) || '?'})); });
        if (p.dy) known.push(T.g(p, 'Décédé {when}{where}.', 'Décédée {when}{where}.', {when: T.on(p.dd, p.dy), where: at(p.dplace)}));
        lines.push(short ? '📌 ' + i18n('Ce que je sais :') : i18n('Ce que je sais :')); (short ? known.slice(0, 5) : known).forEach(k => lines.push(b + k));
        if (tried.length && !short) { lines.push('', i18n('Ce que j’ai déjà consulté :')); tried.slice(0, 15).forEach(t => lines.push(b + t)); }
        lines.push('', short ? '🙏 ' + i18n('Merci d’avance pour vos pistes !') : i18n('Toute piste (registre, cote, commune voisine, relevé) sera la bienvenue. Merci d’avance pour votre aide !'));
        return lines.join('\n');
    };
    async function renderHelp(host, T) {
        css(); host.classList.add('h-l24', 'h-l29f'); const tr = await T.tree(), isRo = ro(), pr = L.pref('message-entraide');
        let walls = []; try { walls = (await L.get(T, 'walls')).items || []; } catch (_) { walls = []; }
        const wallPeople = walls.map(w => ({w, p: tr.byId.get(w.person_id)})).filter(v => v.p && Y.dead(v.p));
        const others = H().lineage(T, tr, 12).map(v => v.p).filter(p => Y.dead(p) && !wallPeople.some(v => v.p.id === p.id));
        if (!wallPeople.length && !others.length) { host.innerHTML = T.empty(i18n('Il faut un ancêtre disparu dans la lignée de la personne de départ.'), {icon: '💬'}); return; }
        const cur = [...wallPeople.map(v => v.p), ...others].some(p => p.id === Number(pr.pid)) ? Number(pr.pid) : (wallPeople[0]?.p || others[0]).id;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un blocage résumé, prêt à coller sur un forum ou un groupe d’entraide : ce que l’arbre sait, ce qui a déjà été cherché, la question. Aucun vivant, aucune fiche confidentielle, et jamais tes notes personnelles. Relis avant d’envoyer !'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-me-form data-lc-nosubmit><label style="flex:1 1 260px">${esc(i18n('L’ancêtre'))}<select name="pid">${wallPeople.length ? `<optgroup label="${esc(i18n('🧩 Murs de brique'))}">${H().personOptions(T, wallPeople.map(v => v.p), cur)}</optgroup>` : ''}${others.length ? `<optgroup label="${esc(i18n('La lignée'))}">${H().personOptions(T, others, cur)}</optgroup>` : ''}</select></label>
            <div><span class="pk-lab">${esc(i18n('Je cherche'))}</span>${H().seg('want', Object.entries(WANT).map(([k, v]) => [k, i18n(v)]), 'parents')}</div>
            <div><span class="pk-lab">${esc(i18n('Le format'))}</span>${H().seg('fmt', [['forum', i18n('📝 Forum (complet)')], ['court', i18n('📱 Réseau social (court)')]], 'forum')}</div>
            <label class="h-l29f-check"><input type="checkbox" name="tried" checked> ${esc(i18n('Avec ce que j’ai déjà consulté'))}</label></form>
            <div data-me-info></div><label class="h-l21-panel" style="display:grid;gap:4px"><span class="pk-lab">${esc(i18n('Le message (tu peux le retoucher avant de le copier)'))}</span><textarea class="h-l29f-msg" data-me-text data-nosave maxlength="20000"></textarea><span class="h-l29f-meta" data-me-count></span></label>`;
        const form = host.querySelector('[data-me-form]'), ta = host.querySelector('[data-me-text]'), info = host.querySelector('[data-me-info]'); L.setup(form, 'message-entraide');
        form.elements.pid.value = String(cur);
        const memo = new Map(), detail = id => { if (!memo.has(id)) memo.set(id, L.get(T, 'wall', {id}).catch(() => ({tried: [], hints: []}))); return memo.get(id); };
        const person = () => tr.byId.get(Number(form.elements.pid.value));
        const draw = async () => { const p = person(); if (!p || !H().safe(p)) return; const d = await detail(p.id), w = walls.find(v => v.person_id === p.id);
            ta.value = L.helpText(T, tr, p, {want: H().segVal(form, 'want') || 'parents', fmt: H().segVal(form, 'fmt') || 'forum', tried: form.elements.tried.checked ? d.tried || [] : []});
            host.querySelector('[data-me-count]').textContent = i18n('{n} caractères', {n: String(ta.value.length)});
            info.innerHTML = `<div class="h-l29f-item" style="margin:0 0 14px"><h4>${esc(T.name(p))} <span class="h-l26-muted">${esc(T.life(p))}</span></h4>${w ? `<div><span class="h-l29f-tag">${esc(i18n(MISSING[w.missing] || N('Mur de brique')))}</span>${w.searched ? `<span class="h-l29f-tag is-ok">${esc(i18n('{n} recherches au journal', {n: String(w.searched)}))}</span>` : ''}</div>` : ''}
                ${d.hints?.length ? `<div class="h-l29f-meta">${esc(i18n('Des indices dans ta base (à vérifier avant d’en parler) :'))}</div><ul class="h-l29f-hints">${d.hints.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}</div>`; };
        form.addEventListener('change', draw); form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(v => v.setAttribute('aria-pressed', String(v === b))); draw(); });
        ta.addEventListener('input', () => { host.querySelector('[data-me-count]').textContent = i18n('{n} caractères', {n: String(ta.value.length)}); });
        const keepIt = async () => { const p = person(); if (!p) return; const want = H().segVal(form, 'want') || 'parents';
            const r = await T.post('save_help_request', {person_id: p.id, target: want === 'origin' ? 'origin' : want, question: ta.value.split('\n').find(l => /\S/.test(l) && !/^Recherche|^Bonjour/.test(l)) || '', message: ta.value, status: 'draft'});
            const id = r?.id || r?.result?.id; A().notifyDataChanged?.();
            undoToast(i18n('Gardé dans « Demandes d’entraide » (brouillon).'), id ? () => T.post('delete_help_request', {id}) : null); };
        T.actions(host, {primary: {label: i18n('📋 Copier le message'), attrs: 'data-me-copy', run: () => L.copy(T, ta.value)},
            print: {attrs: 'data-l21-print', title: i18n('Le message (aperçu, ⤓ PDF)'), run: () => ext.tresorPrint(i18n('Le message pour l’entraide'), '.pg{max-width:180mm;margin:10mm auto;padding:8mm;background:#fff;color:#111;font-family:Georgia,serif;white-space:pre-wrap;line-height:1.5}', `<main class="pg">${esc(ta.value)}</main>`)},
            exports: [{icon: '📝', label: i18n('Le message (texte)'), name: 'message-entraide.txt', media: false, make: async () => new Blob([ta.value], {type: 'text/plain;charset=utf-8'})}],
            more: [...(isRo ? [] : [{label: i18n('💾 Garder dans « Demandes d’entraide »'), attrs: 'data-me-keep', run: keepIt}]), {label: i18n('🧱 Ouvrir « Je bloque ici »'), run: () => ext.ouChercher?.openPerson?.(Number(form.elements.pid.value), 'murs')}]});
        await draw();
    }
    F.push({key: 'message-entraide', group: 'outils', icon: '💬', title: 'Le message prêt pour l’entraide', desc: 'Le blocage d’un ancêtre résumé, prêt à copier sur un forum ou un groupe d’entraide : ce que l’arbre sait, ce qui a déjà été cherché, la question. Sans aucun vivant.', render: renderHelp});
    ext.tresorRelated['message-entraide'] = [[i18n('🧩 Le mur des énigmes'), () => ext.tresors.open('mur-enigmes')], [i18n('📮 « Avez-vous ce document ? »'), () => ext.tresors.open('avez-vous-ce-document')]];

    /* ═════════ 🏆 14. Le défi des 5 générations ═════════ */
    const CRIT = {found: N('la personne'), birth: N('la date et le lieu de naissance'), death: N('le décès'), occ: N('le métier'), photo: N('une photo')};
    /** les 31 cases (Sosa 1 à 31), ce qui est rempli, et les 15 mariages → {slots, couples, score, max, pct, todo} */
    L.challenge = (T, tr) => {
        const st = T.start(tr), slot = new Map(); if (!st) return null;
        const walk = (p, g, s) => { if (!p || g > 4) return; slot.set(s, p); walk(tr.byId.get(p.father), g + 1, 2 * s); walk(tr.byId.get(p.mother), g + 1, 2 * s + 1); }; walk(st, 0, 1);
        const slots = [], todo = []; let score = 0;
        for (let s = 1; s < 32; s++) {
            const p = slot.get(s) || null, female = p ? p.gender === 'female' : s % 2 === 1 && s > 1;
            const ok = p ? {found: true, birth: !!(p.by && p.bplace), death: !!(p.dy || p.living), occ: !!p.occ, photo: !!p.portrait} : {found: false, birth: false, death: false, occ: false, photo: false};
            const n = Object.values(ok).filter(Boolean).length; score += n; slots.push({sosa: s, p, ok, n, female});
            Object.entries(ok).filter(([, v]) => !v).forEach(([k]) => { if (!p && k !== 'found') return; todo.push({sosa: s, p, k, female, gen: Math.floor(Math.log2(s))}); });
        }
        const couples = []; for (let k = 1; k < 16; k++) { const a = slot.get(2 * k), b = slot.get(2 * k + 1), f = a && b ? (tr.fams.get(a.id) || []).find(v => v.a === b.id || v.b === b.id) : null, ok = !!f?.my; if (ok) score++; couples.push({k, ok, a, b}); if (a && b && !ok) todo.push({sosa: 2 * k, p: a, k: 'marr', q: b, gen: Math.floor(Math.log2(2 * k))}); }
        const max = 31 * 5 + 15; todo.sort((u, v) => u.gen - v.gen || u.sosa - v.sosa);
        return {st, slots, couples, score, max, pct: Math.round(score / max * 100), todo};
    };
    const MEDALS = [[100, '🏆', N('Défi relevé : les 5 générations au complet !')], [90, '🥇', N('Médaille d’or')], [75, '🥈', N('Médaille d’argent')], [50, '🥉', N('Médaille de bronze')], [0, '🌱', N('En route')]];
    const medal = pct => MEDALS.find(m => pct >= m[0]);
    const todoText = (T, t) => { const who = L.who(T, t.p, t.sosa);
        if (t.k === 'found') return i18n('Trouver {rel}', {rel: L.rel(t.sosa, t.female)});
        if (t.k === 'marr') return i18n('Le mariage de {a} et {b}', {a: L.who(T, t.p, t.sosa), b: L.who(T, t.q, t.sosa + 1)});
        return i18n('{who} : {what}', {who, what: i18n(CRIT[t.k])}); };
    async function renderChallenge(host, T) {
        css(); const tr = await T.tree(), ch = L.challenge(T, tr), isRo = ro();
        if (!ch) { host.innerHTML = T.empty(i18n('Choisis d’abord une personne de départ (sa fiche → « Personne de départ »).'), {icon: '🏆'}); return; }
        const prev = L.data('defi'); if (!isRo) { const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); if (prev.day !== today) L.setData('defi', {day: today, score: ch.score, before: prev.score ?? null, best: Math.max(prev.best || 0, ch.score)}); else if (ch.score > (prev.best || 0)) L.setData('defi', {...prev, best: ch.score}); }
        const hist = L.data('defi'), gain = hist.before != null ? ch.score - hist.before : null, md = medal(ch.pct);
        const c = L.creation(host, T, 'defi-5-generations', {
            intro: `<p class="h-l21-note">${esc(i18n('31 cases : toi, tes parents, tes 4 grands-parents, tes 8 arrière-grands-parents et tes 16 arrière-arrière-grands-parents. Chaque case compte 5 points (la personne, la naissance datée et placée, le décès, le métier, une photo), et chaque couple marié 1 point de plus.'))}</p>
                <div class="h-l29f-score h-l21-panel"><span class="h-l29f-big" data-df-pct>${ch.pct} %</span><span style="font-size:34px" aria-hidden="true">${md[1]}</span><span><b>${esc(i18n(md[2]))}</b><br><span class="h-l26-muted" data-df-score>${esc(i18n('{n} points sur {max}', {n: String(ch.score), max: String(ch.max)}))}</span>${gain ? `<br><span class="h-l29f-tag is-ok">${esc(i18n('+{n} points depuis ta dernière visite', {n: String(gain)}))}</span>` : ''}</span></div>
                <div class="h-l29f-grid" data-df-grid>${[4, 3, 2, 1, 0].map(g => ch.slots.filter(s => Math.floor(Math.log2(s.sosa)) === g).map(s => `<div class="h-l29f-slot" data-lv="${s.n}" data-df="${s.sosa}" style="grid-column:span ${16 / 2 ** g}" title="${esc(`${L.who(T, s.p, s.sosa)} · ${s.n}/5`)}">${s.p && H().safe(s.p) && g < 4 ? esc(X.ini(s.p)) : s.p ? (g < 3 ? '✓' : '') : '?'}</div>`).join('')).join('')}</div>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Imprimer'))}</span>${H().seg('what', [['tableau', i18n('📊 Le tableau du défi')], ['diplome', i18n('🎓 Le diplôme')]], 'tableau')}</div>${L.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => { const ink = L.color(form, 'ink', '#1f4e9a'), what = H().segVal(form, 'what') || 'tableau', root = H().safe(ch.st) ? T.name(ch.st) : i18n('Moi');
                if (what === 'diplome') { const s = `<rect x="10" y="10" width="277" height="190" fill="none" stroke="${ink}" stroke-width="2"/><rect x="15" y="15" width="267" height="180" fill="none" stroke="${ink}" stroke-width="0.6"/>
                    <text x="148.5" y="48" text-anchor="middle" font-size="15" font-weight="800" fill="${ink}">${x(i18n('Le défi des 5 générations'))}</text><text x="148.5" y="80" text-anchor="middle" font-size="40">${md[1]}</text>
                    <text x="148.5" y="104" text-anchor="middle" font-size="9" font-weight="700">${x(i18n(md[2]))}</text><text x="148.5" y="122" text-anchor="middle" font-size="7">${x(i18n('{n} points sur {max}', {n: String(ch.score), max: String(ch.max)}))} · ${ch.pct} %</text>
                    <text x="148.5" y="142" text-anchor="middle" font-size="6">${x(i18n('décerné à la famille de {name}, le {date}', {name: root, date: T.dateFr(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))}))}</text>
                    <line x1="190" y1="176" x2="260" y2="176" stroke="#111" stroke-width="0.4"/><text x="225" y="183" text-anchor="middle" font-size="4.5">${x(i18n('Le jury des archives'))}</text>`;
                    return {title: i18n('Le défi des 5 générations'), name: 'diplome-5-generations', pages: [pageOf(s, true)], land: true}; }
                let s = `<text x="148.5" y="14" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">${x(i18n('Le défi des 5 générations'))}</text><text x="148.5" y="21" text-anchor="middle" font-size="4.6">${x(`${ch.pct} % · ${i18n('{n} points sur {max}', {n: String(ch.score), max: String(ch.max)})} · ${md[1]} ${i18n(md[2])}`)}</text>`;
                const col = ['#ffffff', '#ffd7d2', '#ffe7b8', '#fff3a6', '#dff3c8', '#9fe0a8'];
                ch.slots.forEach(sl => { const g = Math.floor(Math.log2(sl.sosa)), i = sl.sosa - 2 ** g, w = 277 / 2 ** g, bx = 10 + i * w, by = 140 - g * 27, bw = w - 1.2;
                    const name = sl.p ? (H().safe(sl.p) ? T.name(sl.p) : L.rel(sl.sosa, sl.female)) : '?', fz = g === 4 ? 2.3 : g === 3 ? 3 : 3.6;
                    s += `<rect x="${H().r(bx)}" y="${by}" width="${H().r(bw)}" height="24" fill="${col[sl.n]}" stroke="#111" stroke-width="0.4" ${sl.p ? '' : 'stroke-dasharray="1.5 1"'}/>`;
                    s += H().lines(H().r(bx + bw / 2), by + 6, H().wrap(name, Math.max(8, Math.floor(bw / (fz * 0.5)))).slice(0, 3), fz, 1.15, 'text-anchor="middle"');
                    s += `<text x="${H().r(bx + bw / 2)}" y="${by + 22}" text-anchor="middle" font-size="${fz}" fill="#555">${sl.n}/5</text>`; });
                s += `<text x="10" y="176" font-size="5" font-weight="700" fill="${ink}">${x(i18n('Les prochaines cases à remplir :'))}</text>`;
                ch.todo.slice(0, 8).forEach((t, k) => { s += `<rect x="${10 + (k % 2) * 140}" y="${180 + Math.floor(k / 2) * 6 - 3}" width="3" height="3" fill="none" stroke="#111" stroke-width="0.3"/><text x="${15 + (k % 2) * 140}" y="${180 + Math.floor(k / 2) * 6}" font-size="3.6">${x(H().wrap(todoText(T, t), 70)[0])}</text>`; });
                return {title: i18n('Le défi des 5 générations'), name: 'defi-5-generations', pages: [pageOf(s, true)], land: true}; },
            more: [{label: i18n('🌳 Les racines les plus profondes'), run: () => ext.tresors.open('racines-profondes')}]});
        const list = X.more(host, 'defi-5-generations');
        list.innerHTML = ch.todo.length ? `<h3 class="h-l29f-h3">${esc(i18n('Les prochaines cases à remplir'))}</h3><div class="h-l29f-list" data-df-todo>${ch.todo.slice(0, 12).map(t => `<div class="h-l29f-item"><span>${esc(todoText(T, t))}</span>${t.p && H().safe(t.p) ? `<button type="button" class="button small secondary h-tr-noprint" data-df-open="${t.p.id}" style="justify-self:start">${esc(i18n('Voir la fiche'))}</button>` : ''}</div>`).join('')}</div>`
            : `<p class="h-l21-big">${esc(i18n('Défi relevé : les 5 générations au complet !'))}</p>`;
        list.addEventListener('click', e => { const b = e.target.closest('[data-df-open]'); if (b) T.openPerson(Number(b.dataset.dfOpen)); });
        return c;
    }
    F.push({key: 'defi-5-generations', group: 'jouer', icon: '🏆', title: 'Le défi des 5 générations', desc: 'Les 31 cases de tes 5 premières générations : ce qui est rempli, le score, la médaille, les prochaines cases à trouver, et le diplôme à imprimer.', render: renderChallenge});
    ext.tresorRelated['defi-5-generations'] = [[i18n('🤝 Le parrainage de recherche'), () => ext.tresors.open('parrainage-recherche')], [i18n('🌳 Les racines les plus profondes'), () => ext.tresors.open('racines-profondes')]];

    /* ═════════ 🧩 15. Le mur des énigmes ═════════ */
    const STATUS = {open: N('À chercher'), progress: N('En cours'), solved: N('Résolu'), abandoned: N('Abandonné')};
    /** ce que l'arbre dit d'un introuvable : de quoi lancer l'enquête (fiches qu'on peut montrer seulement) */
    L.clues = (T, tr, p) => { const out = [], pl = id => T.place(tr, id);
        if (p.by) out.push(i18n('Né(e) vers {y}{where}', {y: String(p.by), where: pl(p.bplace) ? ' ' + T.at(pl(p.bplace)) : ''}));
        if (p.occ) out.push(i18n('Métier : {occ}', {occ: p.occ}));
        (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (o && H().safe(o)) out.push(i18n('Marié(e) à {name}{when}', {name: T.name(o), when: f.my ? ' ' + T.on(f.md, f.my) : ''})); const n = (f.children || []).filter(id => H().safe(tr.byId.get(id))).length; if (n) out.push(i18n('{n} enfant(s) connu(s)', {n: String(n)})); });
        if (p.dy) out.push(i18n('Mort(e) en {y}{where}', {y: String(p.dy), where: pl(p.dplace) ? ' ' + T.at(pl(p.dplace)) : ''}));
        return out; };
    async function renderEnigmas(host, T) {
        css(); const tr = await T.tree(), isRo = ro(); let walls = [];
        try { walls = (await L.get(T, 'walls')).items || []; } catch (err) { host.innerHTML = T.empty(err.message || String(err), {icon: '⛔'}); return; }
        const all = walls.map(w => ({w, p: tr.byId.get(w.person_id)})).filter(v => v.p && H().safe(v.p));
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucun mur de brique dans la lignée : tous les parents sont connus !'), {icon: '🧩'}); return; }
        const pick = form => all.filter(v => H().segVal(form, 'st') === 'all' || ['open', 'progress'].includes(v.w.status));
        const c = L.creation(host, T, 'mur-enigmes', {
            intro: `<p class="h-l21-note">${esc(i18n('Les ancêtres dont on ne trouve pas les parents, en avis de recherche : ce que l’arbre sait d’eux et les indices trouvés dans la base. À afficher au mur pendant la cousinade : quelqu’un saura peut-être !'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les énigmes'))}</span>${H().seg('st', [['open', i18n('À résoudre')], ['all', i18n('Toutes')]], 'open')}</div><div><span class="pk-lab">${esc(i18n('Par page'))}</span>${H().seg('per', [['4', '4'], ['6', '6']], '4')}</div>
                <label style="flex:1 1 220px">${esc(i18n('Le titre'))}<input name="title" maxlength="80" value="${esc(i18n('Le mur des énigmes de la famille'))}"></label>${L.colorSlot('ink', i18n('La couleur'), '#8b1e1e')}`,
            draw: form => { const list = pick(form), ink = L.color(form, 'ink', '#8b1e1e'), per = Number(H().segVal(form, 'per') || 4), title = form.elements.title.value.trim() || i18n('Le mur des énigmes de la famille'), pages = [];
                if (!list.length) return {pages: [], list};
                const cols = per === 6 ? 3 : 2, cw = (277 - (cols - 1) * 6) / cols, chh = 82;
                for (let i = 0; i < list.length; i += per) { let s = `<text x="148.5" y="13" text-anchor="middle" font-size="9" font-weight="800" fill="${ink}">${x(title)}</text>`;
                    list.slice(i, i + per).forEach(({w, p}, k) => { const cx = 10 + (k % cols) * (cw + 6), cy = 22 + Math.floor(k / cols) * (chh + 6), wr = Math.floor(cw / 1.9);
                        s += `<rect x="${H().r(cx)}" y="${cy}" width="${H().r(cw)}" height="${chh}" fill="#fffaf0" stroke="#111" stroke-width="0.6"/><rect x="${H().r(cx)}" y="${cy}" width="${H().r(cw)}" height="10" fill="${ink}"/>`;
                        s += `<text x="${H().r(cx + cw / 2)}" y="${cy + 7}" text-anchor="middle" font-size="5" font-weight="800" fill="#fff" letter-spacing=".6">${x(i18n('ÉNIGME N° {n}', {n: String(i + k + 1)}))}</text>`;
                        s += `<rect x="${H().r(cx + 4)}" y="${cy + 14}" width="16" height="20" fill="#eee" stroke="#111" stroke-width="0.3"/><text x="${H().r(cx + 12)}" y="${cy + 29}" text-anchor="middle" font-size="12" font-weight="800" fill="#999">?</text>`;
                        s += H().lines(H().r(cx + 24), cy + 19, H().wrap(T.name(p), Math.floor(wr * 0.8)).slice(0, 2), 4.6, 1.15, 'font-weight="800"');
                        s += `<text x="${H().r(cx + 24)}" y="${cy + 31}" font-size="3.4" fill="#555">${x(`${T.life(p)} · ${i18n(MISSING[w.missing] || N('Mur de brique'))}`)}</text>`;
                        const lines = [...L.clues(T, tr, p).map(t => '• ' + t), ...w.hints.slice(0, 3).map(t => '🔎 ' + t)].flatMap(t => H().wrap(t, wr)).slice(0, 11);
                        s += H().lines(H().r(cx + 4), cy + 40, lines, 3.2, 1.25);
                        s += `<text x="${H().r(cx + cw - 3)}" y="${cy + chh - 3}" text-anchor="end" font-size="3" fill="#555">${x(i18n(STATUS[w.status] || STATUS.open))}${w.searched ? ' · ' + x(i18n('{n} recherches au journal', {n: String(w.searched)})) : ''}</text>`; });
                    s += `<text x="148.5" y="205" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Vous savez quelque chose ? Écrivez-le sur un papillon et collez-le sur l’énigme !'))}</text>`; pages.push(pageOf(s, true)); }
                return {title, name: 'mur-enigmes', pages, land: true, list}; },
            after: r => drawList(r.list || []),
            more: [{label: i18n('🧱 Ouvrir « Je bloque ici »'), run: () => ext.ouChercher?.openPerson?.(0, 'murs')}, {label: i18n('💬 Le message prêt pour l’entraide'), run: () => ext.tresors.open('message-entraide')}]});
        const box = X.more(host, 'mur-enigmes');
        function drawList(list) { box.innerHTML = `<div class="h-l26-cards">${list.map(({w, p}) => `<article class="h-l26-card" data-en="${p.id}"><h4>❓ ${esc(T.name(p))}</h4><p class="h-l26-muted">${esc(T.life(p))} · ${esc(i18n(MISSING[w.missing] || N('Mur de brique')))} · ${esc(i18n(STATUS[w.status] || STATUS.open))}</p>
            <ul class="h-l29f-hints">${L.clues(T, tr, p).map(t => `<li>${esc(t)}</li>`).join('')}${w.hints.map(t => `<li>🔎 ${esc(t)}</li>`).join('')}</ul>${!isRo && w.note ? `<p class="h-l29f-meta">📝 ${esc(w.note)}</p>` : ''}
            <div class="h-l29f-row h-tr-noprint" style="margin:8px 0 0"><button type="button" class="button small secondary" data-en-open="${p.id}">${esc(i18n('Voir la fiche'))}</button>${isRo ? '' : `<button type="button" class="button small secondary" data-en-wall="${p.id}">${esc(i18n('🧩 Ouvrir Murs de brique'))}</button>`}</div></article>`).join('')}</div>`; }
        box.addEventListener('click', e => { const o = e.target.closest('[data-en-open]'), w = e.target.closest('[data-en-wall]'); if (o) T.openPerson(Number(o.dataset.enOpen)); if (w) ext.ouChercher?.openPerson?.(Number(w.dataset.enWall), 'murs'); });
        return c;
    }
    F.push({key: 'mur-enigmes', group: 'decouvrir', icon: '🧩', title: 'Le mur des énigmes', desc: 'Les ancêtres introuvables en avis de recherche : ce que l’arbre sait d’eux, les indices de la base, l’affiche à mettre au mur pendant la cousinade.', render: renderEnigmas});
    ext.tresorRelated['mur-enigmes'] = [[i18n('💬 Le message prêt pour l’entraide'), () => ext.tresors.open('message-entraide')], [i18n('🖼️ L’affiche « Avez-vous connu… ? »'), () => ext.tresors.open('avez-vous-connu')]];

    /* ═════════ 📮 16. « Avez-vous ce document ? » ═════════ */
    /** les papiers de famille qui manquent pour la lignée (fiches qu'on peut montrer, disparues) → [{key, p, text}] */
    L.wanted = (T, tr, gens) => {
        const st = T.start(tr); if (!st) return []; const L0 = X.tree(T, tr, st, gens).filter(v => Y.dead(v.p)), ids = new Set(L0.map(v => v.p.id)), out = [], seenF = new Set();
        L0.forEach(({p}) => { const nm = T.name(p);
            if (!p.portrait) out.push({key: `photo:${p.id}`, p, text: i18n('une photo de {name}', {name: nm})});
            if (p.gender === 'male' && p.by >= 1850 && p.by <= 1925) out.push({key: `mil:${p.id}`, p, text: i18n('le livret militaire de {name}', {name: nm})});
            if (p.dy >= 1870) out.push({key: `fp:${p.id}`, p, text: i18n('le faire-part de décès de {name} ({y})', {name: nm, y: String(p.dy)})});
            if (p.dy >= 1880) out.push({key: `let:${p.id}`, p, text: i18n('des lettres ou des cartes postales de {name}', {name: nm})});
            (tr.fams.get(p.id) || []).forEach(f => { if (seenF.has(f.id)) return; const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (!o || !ids.has(o.id)) return; seenF.add(f.id); const two = {a: nm, b: T.name(o)};
                if (f.my >= 1877) out.push({key: `livret:${f.id}`, p, text: i18n('le livret de famille de {a} et {b} (mariés en {y})', {...two, y: String(f.my)})});
                if (!(tr.evBy.get('f' + f.id) || []).some(e => ['MARC', 'MARS', 'MARB'].includes(e.tag))) out.push({key: `contrat:${f.id}`, p, text: i18n('le contrat de mariage de {a} et {b}', two)});
                if (f.my >= 1860) out.push({key: `noces:${f.id}`, p, text: i18n('une photo du mariage de {a} et {b}', two)}); }); });
        return out;
    };
    async function renderDocuments(host, T) {
        css(); const tr = await T.tree(), isRo = ro(); let mine = L.data('documents'); mine = {off: Array.isArray(mine.off) ? mine.off : [], extra: String(mine.extra || ''), sign: String(mine.sign || '')}; const keep = () => { if (!isRo) L.setData('documents', mine); };
        if (!T.start(tr) || !L.wanted(T, tr, 4).length) { host.innerHTML = T.empty(i18n('Il faut une personne de départ et des ancêtres disparus dans sa lignée.'), {icon: '📮'}); return; }
        const sur = X.surname(T, tr);
        const c = L.creation(host, T, 'avez-vous-ce-document', {
            intro: `<p class="h-l21-note">${esc(i18n('Une lettre à envoyer aux cousins : la liste des papiers de famille qu’on cherche (photos, livrets, faire-part, contrats, lettres…), à cocher par celui qui les a. Décoche ce qui ne sert pas, ajoute tes propres demandes.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les ancêtres sur'))}</span>${H().seg('gens', [['2', i18n('2 générations')], ['3', i18n('3 générations')], ['4', i18n('4 générations')], ['5', i18n('5 générations')]], '3')}</div>
                <label style="flex:1 1 220px">${esc(i18n('Le titre'))}<input name="title" maxlength="80" value="${esc(i18n('Avez-vous ce document ?'))}"></label>
                ${isRo ? '' : `<label style="flex:1 1 180px">${esc(i18n('Signé'))}<input name="sign" data-nosave maxlength="60" value="${esc(mine.sign)}" placeholder="${esc(i18n('ton prénom'))}"></label>`}${L.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}
                <div class="h-l29f-docs" data-dv-list></div>${isRo ? '' : `<label style="flex:1 1 100%">${esc(i18n('Mes autres demandes (une par ligne)'))}<textarea name="extra" data-nosave rows="3" maxlength="1200">${esc(mine.extra)}</textarea></label>`}`,
            draw: form => { const gens = Number(H().segVal(form, 'gens') || 3), all = L.wanted(T, tr, gens), off = new Set(mine.off), ink = L.color(form, 'ink', '#1f4e9a'), title = form.elements.title.value.trim() || i18n('Avez-vous ce document ?');
                const listEl = form.querySelector('[data-dv-list]'), groups = new Map();
                if (!isRo) { listEl.querySelectorAll('[data-dv]').forEach(cb => { off[cb.checked ? 'delete' : 'add'](cb.dataset.dv); }); mine.off = [...off]; keep(); } all.forEach(d => { if (!groups.has(d.p.id)) groups.set(d.p.id, []); groups.get(d.p.id).push(d); });
                if (listEl.dataset.gens !== String(gens)) { listEl.dataset.gens = String(gens); listEl.innerHTML = `<span class="pk-lab">${esc(i18n('Les papiers recherchés'))}</span>${[...groups].map(([pid, ds]) => `<b>${esc(T.name(tr.byId.get(pid)))}</b>${ds.map(d => `<label class="h-l29f-check"><input type="checkbox" data-nosave data-dv="${esc(d.key)}" ${off.has(d.key) ? '' : 'checked'} ${isRo ? 'disabled' : ''}> ${esc(d.text)}</label>`).join('')}`).join('')}`; }
                const extra = isRo ? [] : String(form.elements.extra?.value || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 20), use = all.filter(d => !off.has(d.key)), sign = isRo ? '' : String(form.elements.sign?.value || '').trim();
                if (!use.length && !extra.length) return {pages: []};
                const items = [...use.map(d => ({t: d.text, g: T.name(d.p)})), ...extra.map(t => ({t, g: i18n('Autres demandes')}))], pages = []; let y = 0, s = '';
                const head = first => `<text x="105" y="22" text-anchor="middle" font-size="12" font-weight="800" fill="${ink}">${x(title)}</text>${first ? H().lines(18, 34, H().wrap(i18n('Chers cousins, je rassemble l’histoire de la famille {name}. Avez-vous chez vous l’un de ces papiers ? Une photo ou un scan suffit : je vous rendrai l’original, promis. Cochez ce que vous avez et renvoyez-moi cette feuille !', {name: sur}), 92), 4.2, 1.35) : ''}`;
                const flush = () => { pages.push(pageOf(s)); s = head(false); y = 34; };
                s = head(true); y = 62; let lastG = '';
                items.forEach(it => { if (y > 262) flush(); if (it.g !== lastG) { lastG = it.g; y += 3; s += `<text x="18" y="${y}" font-size="4.6" font-weight="700" fill="${ink}">${x(it.g)}</text>`; y += 6.5; }
                    const ls = H().wrap(it.t, 82); s += `<rect x="20" y="${y - 3.2}" width="3.6" height="3.6" fill="none" stroke="#111" stroke-width="0.4"/>${H().lines(27, y, ls, 4, 1.3)}`; y += ls.length * 5.2 + 1.5; });
                if (y > 250) flush();
                s += `<text x="18" y="${y + 10}" font-size="4">${x(i18n('Votre nom :'))}</text><line x1="40" y1="${y + 10}" x2="192" y2="${y + 10}" stroke="#111" stroke-width="0.3"/><text x="18" y="${y + 20}" font-size="4">${x(i18n('Un mot :'))}</text><line x1="40" y1="${y + 20}" x2="192" y2="${y + 20}" stroke="#111" stroke-width="0.3"/><line x1="18" y1="${y + 30}" x2="192" y2="${y + 30}" stroke="#111" stroke-width="0.3"/>`;
                if (sign) s += `<text x="192" y="${y + 44}" text-anchor="end" font-size="5" font-style="italic">${x(i18n('Merci ! {name}', {name: sign}))}</text>`;
                pages.push(pageOf(s)); return {title, name: 'avez-vous-ce-document', pages, items, sign}; },
            extra: [{icon: '📝', label: i18n('La liste (texte)'), name: 'avez-vous-ce-document.txt', media: false, make: async () => new Blob([textOf()], {type: 'text/plain;charset=utf-8'})}],
            more: [{label: i18n('📋 Copier la liste'), attrs: 'data-dv-copy', run: () => L.copy(T, textOf())}, {label: i18n('🗂️ Les papiers de famille'), attrs: 'data-h-open-list="family_papers"'}]});
        function textOf() { const r = c.last; if (!r?.items) return ''; let g = ''; const out = [r.title, '', i18n('Chers cousins, je rassemble l’histoire de la famille {name}. Avez-vous chez vous l’un de ces papiers ? Une photo ou un scan suffit : je vous rendrai l’original, promis. Cochez ce que vous avez et renvoyez-moi cette feuille !', {name: sur}), ''];
            r.items.forEach(it => { if (it.g !== g) { g = it.g; out.push('', it.g); } out.push('☐ ' + it.t); }); if (r.sign) out.push('', i18n('Merci ! {name}', {name: r.sign})); return out.join('\n'); }
        c.form.addEventListener('input', e => { if (isRo) return; if (e.target.name === 'extra') { mine.extra = e.target.value; keep(); } if (e.target.name === 'sign') { mine.sign = e.target.value; keep(); } });
        return c;
    }
    F.push({key: 'avez-vous-ce-document', group: 'memoire', icon: '📮', title: '« Avez-vous ce document ? »', desc: 'La lettre aux cousins avec la liste des papiers de famille qu’on cherche (photos, livrets de famille, faire-part, contrats, lettres), à cocher par ceux qui les ont.', render: renderDocuments});
    ext.tresorRelated['avez-vous-ce-document'] = [[i18n('✉️ La lettre à un cousin retrouvé'), () => ext.tresors.open('lettre-cousin')], [i18n('🖼️ L’affiche « Avez-vous connu… ? »'), () => ext.tresors.open('avez-vous-connu')]];

    /* ═════════ 📖 17. Le livre des actes ═════════ */
    const ACT_KIND = {naissance: N('Acte de naissance'), bapteme: N('Acte de baptême'), mariage: N('Acte de mariage'), deces: N('Acte de décès'), sepulture: N('Acte de sépulture'), notarial: N('Acte notarié'), notoriete: N('Acte de notoriété'), recensement: N('Recensement'), militaire: N('Document militaire'), lettre: N('Lettre')};
    async function renderBook(host, T) {
        css(); const tr = await T.tree(); let rows = [];
        try { rows = (await L.get(T, 'acts')).rows || []; } catch (err) { host.innerHTML = T.empty(err.message || String(err), {icon: '⛔'}); return; }
        rows = rows.map(r => ({...r, ppl: r.people.map(id => tr.byId.get(id)).filter(p => p && H().safe(p))})).filter(r => r.ppl.length);
        if (!rows.length) { host.innerHTML = T.empty(i18n('Aucun acte transcrit et relié à un ancêtre pour l’instant'), {icon: '📖', hint: i18n('Listes → « Transcriptions d’actes » : recopie un acte à côté de son image et relie-le à la fiche. Il apparaîtra ici, en livre.'), ...(ro() ? {} : {action: {label: i18n('📜 Les transcriptions d’actes'), attrs: 'data-h-open-list="act_transcriptions_list"'}})}); return; }
        const sur = X.surname(T, tr);
        const c = L.creation(host, T, 'livre-actes', {
            intro: `<p class="h-l21-note">${esc(i18n('Les actes de la famille qui ont une transcription : l’image de l’acte, puis son texte recopié, comme dans un livre. La couverture et le sommaire sont faits pour toi.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('order', [['date', i18n('Par date')], ['name', i18n('Par nom')]], 'date')}</div>
                <label class="h-l29f-check"><input type="checkbox" name="img" checked> ${esc(i18n('Avec l’image de l’acte'))}</label>
                <label style="flex:1 1 220px">${esc(i18n('Le titre'))}<input name="title" maxlength="80" value="${esc(i18n('Le livre des actes de la famille {name}', {name: sur}).trim())}"></label>${L.colorSlot('ink', i18n('La couleur'), '#5a3e1b')}`,
            draw: form => { const ink = L.color(form, 'ink', '#5a3e1b'), img = form.elements.img.checked, title = form.elements.title.value.trim() || i18n('Le livre des actes'), order = H().segVal(form, 'order') || 'date';
                const list = rows.slice().sort((a, b) => (order === 'name' ? T.name(a.ppl[0]).localeCompare(T.name(b.ppl[0]), 'fr') : 0) || (a.year || 9999) - (b.year || 9999) || a.id - b.id).slice(0, 80);
                const kindOf = r => (ACT_KIND[r.kind] ? i18n(ACT_KIND[r.kind]) : r.title || i18n('Un acte')), pages = [], toc = []; let num = 3;
                const foot = n => `<text x="105" y="288" text-anchor="middle" font-size="3.4" fill="#777">${n}</text>`;
                list.forEach(r => { toc.push({r, page: num});
                    const head = `<text x="20" y="22" font-size="6.4" font-weight="800" fill="${ink}">${x(H().wrap(kindOf(r), 50)[0])}</text><text x="20" y="30" font-size="4.2">${x(H().wrap(`${T.and(r.ppl.slice(0, 3).map(p => T.name(p)))}${r.date_text || r.year ? ' · ' + (r.date_text || r.year) : ''}`, 90)[0])}</text>${r.reference || r.series ? `<text x="20" y="36" font-size="3.4" fill="#555">${x(H().wrap(i18n('Cote : {cote}', {cote: [r.series, r.reference].filter(Boolean).join(' · ')}), 100)[0])}</text>` : ''}<line x1="20" y1="40" x2="190" y2="40" stroke="${ink}" stroke-width="0.4"/>`;
                    if (img && r.image) { pages.push(pageOf(`${head}<image href="media/${esc(encodeURIComponent(r.image))}" x="20" y="46" width="170" height="232" preserveAspectRatio="xMidYMid meet"/>${foot(num)}`)); num++; }
                    const ls = H().wrap(r.text, 84); for (let i = 0; i < ls.length || i === 0; i += 44) { pages.push(pageOf(`${head}${i ? `<text x="190" y="36" text-anchor="end" font-size="3.2" fill="#777">${x(i18n('(suite)'))}</text>` : ''}${H().lines(20, 50, ls.slice(i, i + 44), 4, 1.35, 'font-family="Georgia,serif"')}${foot(num)}`)); num++; } });
                const cover = pageOf(`<rect x="12" y="12" width="186" height="273" fill="none" stroke="${ink}" stroke-width="2"/><rect x="17" y="17" width="176" height="263" fill="none" stroke="${ink}" stroke-width="0.5"/>
                    <text x="105" y="110" text-anchor="middle" font-size="30" fill="${ink}">📖</text>${H().lines(105, 140, H().wrap(title, 30).slice(0, 3), 11, 1.25, `text-anchor="middle" font-weight="800" fill="${ink}"`)}
                    <text x="105" y="185" text-anchor="middle" font-size="5">${x(i18n('{n} actes transcrits', {n: String(list.length)}))}</text>`);
                const tocPage = pageOf(`<text x="20" y="26" font-size="9" font-weight="800" fill="${ink}">${x(i18n('Sommaire'))}</text>${toc.slice(0, 40).map((t, k) => `<text x="20" y="${38 + k * 6}" font-size="3.8">${x(H().wrap(`${kindOf(t.r)} · ${T.name(t.r.ppl[0])}${t.r.year ? ' · ' + t.r.year : ''}`, 80)[0])}</text><text x="190" y="${38 + k * 6}" text-anchor="end" font-size="3.8">${t.page}</text>`).join('')}${foot(2)}`);
                return {title, name: 'livre-des-actes', pages: [cover, tocPage, ...pages]}; },
            more: [...(ro() ? [] : [{label: i18n('📜 Les transcriptions d’actes'), attrs: 'data-h-open-list="act_transcriptions_list"'}])]});
        return c;
    }
    F.push({key: 'livre-actes', group: 'memoire', icon: '📖', title: 'Le livre des actes', desc: 'Les actes de la famille qui ont une transcription, réunis en livre : l’image de l’acte, son texte recopié, la couverture et le sommaire.', render: renderBook});
    ext.tresorRelated['livre-actes'] = [[i18n('📜 Les vieux mots des actes'), () => ext.tresors.open('vieux-mots')], [i18n('🔎 L’apprenti archiviste'), () => ext.tresors.open('apprenti-archiviste')]];
})();
