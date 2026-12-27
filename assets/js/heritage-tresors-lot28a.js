/**
 * ✨ Trésors — lot 28 (A : les aînés, l'accessibilité). Avec les aides des lots 21 (ext.L21), 26 (ext.L26), 27 (ext.L27 : les notes
 * des fiches, lib/tresors_lot27.php) et le mur des voix (ext.L21b.voiceSources). Rien ne part sur Internet ; la voix qui lit est
 * celle du navigateur (speechSynthesis), les sons sont ceux déjà rangés dans l'app.
 * Ici : 🗂 les cartes de souvenirs pour les aînés, 🔠 le livret en gros caractères, 🌙 les histoires du soir à écouter,
 * 🧸 l'imagier des tout-petits, 🗣 « Qui parle ? » (les voix du mur des voix), 💍 le carnet des anniversaires de mariage.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) — une personne d'aujourd'hui choisie
 * comme point de départ n'y est jamais nommée, seulement le lien (« Ta grand-mère ») ; consultation : lecture seule ; les réglages
 * de chaque trésor sont gardés sous « genealogie-tresors-lot28a » (dans les réglages enregistrés) ; couleurs : UI.colorField.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, Y = () => ext.L26, Z = () => ext.L27, A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes (ext.L28a) ═════════ */
    const STYLE = `.h-l28-list{margin:0 0 14px;padding-left:22px;min-width:0;overflow-wrap:anywhere}
.h-l28-list li{margin:0 0 6px}
.h-l28-say{margin-left:6px}
.h-l28-night{border:2px solid #111;background:#0f1d3a;color:#f4f1e8;padding:16px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);margin:0 0 14px;min-width:0;overflow-wrap:anywhere;font-family:Georgia,serif;font-size:clamp(18px,4.6vw,24px);line-height:1.55;background-image:radial-gradient(#fff 1px,transparent 1.5px),radial-gradient(#ffe9a8 1px,transparent 1.5px);background-size:90px 70px,140px 110px;background-position:10px 8px,60px 40px}
.h-l28-night h3{margin:0 0 8px;font-size:1.1em;color:#ffe9a8}
.h-l28-night [data-hs-s]{transition:background .2s}
.h-l28-night [data-hs-s].is-on{background:#ffe9a8;color:#111}
.h-l28-big{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:12px;margin:0 0 14px}
.h-l28-tile{border:2px solid #111;background:var(--l28-bg,#fff3c4);color:#111;font:inherit;padding:10px;display:grid;justify-items:center;gap:8px;cursor:pointer;min-width:0;border-radius:0;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l28-tile img,.h-l28-tile .h-l28-ini{width:min(100%,120px);aspect-ratio:1;object-fit:cover;border:2px solid #111;border-radius:50%;display:grid;place-items:center;font-size:36px;background:#f1ece0;color:#8a6b3a}
.h-l28-tile b{font-size:20px;font-family:Verdana,Arial,sans-serif;overflow-wrap:anywhere;text-align:center}
.h-l28-tile.is-on{outline:4px solid #2a7de1}
.h-l28-game{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);margin:0 0 14px;min-width:0;display:grid;gap:12px}
.h-l28-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,160px),1fr));gap:10px}
.h-l28-choice{border:2px solid #111;background:var(--card-bg,#fff);color:inherit;font:inherit;padding:10px;display:grid;justify-items:center;gap:6px;cursor:pointer;min-width:0;border-radius:0;overflow-wrap:anywhere;text-align:center}
.h-l28-choice.is-good{background:#c8f0c8;color:#111}
.h-l28-choice.is-bad{background:#ffd0d0;color:#111}
.h-l28-play{font-size:22px;padding:14px 18px}
.h-l28-row{display:flex;flex-wrap:wrap;gap:8px;align-items:end;min-width:0}
.h-l28-row>label{display:grid;gap:5px;min-width:0;max-width:100%}
.h-l28-row select{max-width:100%}
.h-l28-noces{list-style:none;padding:0;margin:0 0 14px;display:grid;gap:10px}
.h-l28-noces>li{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:10px 12px;min-width:0;overflow-wrap:anywhere;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l28-noces small{color:var(--muted,#555)}
.h-l28-names{columns:2 150px;margin:0 0 14px;padding-left:22px}`;
    const css = () => { Z()?.css?.(); H().injectCss(); if (document.getElementById('h-l28a-css')) return; const st = document.createElement('style'); st.id = 'h-l28a-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Q = ext.L28a = Object.assign(ext.L28a || {}, {css, N, esc, i18n});
    Q.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    Q.ro = () => H().ro();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot28a », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot28a';
    Q.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Q.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    Q.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l28-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Q.color = (form, name, def) => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés, et les garde à chaque changement (jamais les champs data-nosave) */
    Q.setup = (form, key) => {
        const saved = Q.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !['file', 'submit', 'button'].includes(el.type);
        form.querySelectorAll('[data-l28-color]').forEach(sl => { const n = sl.dataset.l28Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Q.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l28); form._l28 = setTimeout(save, 400); });
        return saved;
    };
    /** les boutons d'une page de création (🖨 Imprimer, ⤓ SVG, PNG), avec un bouton bleu et des exports en plus */
    Q.acts = (host, T, c, {primary = null, extra = []} = {}) => {
        const name = e => `${H().slug(c.last?.name || c.last?.title || 'tresor')}${e}`;
        T.actions(host, {primary, print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages?.length) H().print(c.last.title || '', c.last.printPages || c.last.pages, !!c.last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (c.last?.pages?.[0] ? H().inline(c.last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (c.last?.pages?.[0] ? T.svgPng(await H().inline(c.last.pages[0]), 2400) : null)}, ...extra],
            media: Q.ro() ? null : true});
    };
    /** le menu des personnes : toutes (à l'écran seulement : une personne d'aujourd'hui n'est jamais nommée sur ce qui s'imprime), ou seulement celles qu'on peut montrer en consultation */
    Q.local = p => !!p && !p.priv && !p.mem;
    Q.start = (T, tr) => { const s = T.start(tr); return Q.kiosk() || !Q.local(s) ? H().startSafe(T, tr) : s; };
    Q.whoSel = (T, tr, cur, label) => { const list = tr.people.filter(Q.kiosk() ? H().safe : Q.local); return `<label>${esc(label)}<select name="who">${H().personOptions(T, list, cur)}</select></label>`; };
    Q.who = (form, tr, def) => tr.byId.get(Number(form.elements.who?.value)) || def;
    /** les ancêtres d'une personne : Map(id → génération) */
    Q.anc = (T, tr, root) => new Map(T.ancestors(tr, root.id, 12).map(a => [a.id, a.gen]));
    const uniq = list => [...new Map(list.filter(Boolean).map(p => [p.id, p])).values()];
    Q.spouses = (tr, p) => (tr.fams.get(p.id) || []).map(f => tr.byId.get(f.a === p.id ? f.b : f.a)).filter(Boolean);
    Q.siblings = (tr, p) => uniq([p.father, p.mother].filter(Boolean).flatMap(x => tr.kids.get(x) || []).map(id => tr.byId.get(id))).filter(s => s.id !== p.id);
    Q.children = (tr, p) => uniq((tr.kids.get(p.id) || []).map(id => tr.byId.get(id)));
    /** le lien d'une personne vue depuis root : {you: « Ta grand-mère », word: « Mamie »} (ou null) */
    Q.rel = (T, tr, root, p, anc = Q.anc(T, tr, root)) => {
        if (!root || !p || root.id === p.id) return null; const g = anc.get(p.id);
        if (g === 1) return {you: T.g(p, 'Ton père', 'Ta mère'), word: T.g(p, 'Papa', 'Maman')};
        if (g === 2) return {you: T.g(p, 'Ton grand-père', 'Ta grand-mère'), word: T.g(p, 'Papi', 'Mamie')};
        if (g === 3) return {you: T.g(p, 'Ton arrière-grand-père', 'Ton arrière-grand-mère'), word: T.g(p, 'Arrière-grand-père', 'Arrière-grand-mère')};
        if (g >= 4) return {you: i18n('Ton ancêtre'), word: i18n('Ancêtre')};
        if (Q.spouses(tr, root).some(s => s.id === p.id)) return {you: T.g(p, 'Ton mari', 'Ta femme'), word: T.g(p, 'Mari', 'Femme')};
        if (Q.siblings(tr, root).some(s => s.id === p.id)) return {you: T.g(p, 'Ton frère', 'Ta sœur'), word: T.g(p, 'Frère', 'Sœur')};
        if (Q.children(tr, root).some(s => s.id === p.id)) return {you: T.g(p, 'Ton fils', 'Ta fille'), word: T.g(p, 'Fils', 'Fille')};
        if (Q.children(tr, root).some(c => Q.children(tr, c).some(s => s.id === p.id))) return {you: T.g(p, 'Ton petit-fils', 'Ta petite-fille'), word: T.g(p, 'Petit-fils', 'Petite-fille')};
        if ([root.father, root.mother].filter(Boolean).some(x => Q.siblings(tr, tr.byId.get(x) || {id: 0}).some(s => s.id === p.id))) return {you: T.g(p, 'Ton oncle', 'Ta tante'), word: T.g(p, 'Tonton', 'Tata')};
        return null;
    };
    /** la phrase de naissance, simple : « Né le 12 mars 1890 à Treignac. » */
    Q.born = (T, tr, p) => (p.by ? T.g(p, 'Né {when}{where}.', 'Née {when}{where}.', {when: T.on(p.bd, p.by), where: p.bplace ? ' ' + T.at(T.place(tr, p.bplace)) : ''}) : '');
    /** la première note de la fiche (les disparus non confidentiels seulement, lib/tresors_lot27.php) */
    Q.notes = T => (Z()?.anecdotes ? Z().anecdotes(T) : Promise.resolve(new Map()));
    Q.empty = (T, icon) => T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon});
    /** une valeur de 1 à n qui ne change pas d'un dessin à l'autre */
    Q.pick = (list, seed) => list[Math.floor(T0().rng(seed * 7919 + 13)() * list.length) % list.length];
    const T0 = () => ext.tresors.T;
    /** lire à voix haute (la voix du navigateur), en signalant qu'elle manque */
    Q.say = (T, text, o) => { if (!window.speechSynthesis) { T.toast(i18n('La lecture à voix haute n’est pas disponible sur cet ordinateur.'), 'error'); return Promise.resolve(false); } T.hush(); return T.say(text, o); };

    /* ═════════ 🗂 1. Les cartes de souvenirs pour les aînés ═════════ */
    const MEM_Q = [N('Que te rappelle ce visage ?'), N('Quelle chanson chantait-on à la maison ?'), N('Quel plat préparait-on pour les fêtes ?'), N('Où passait-on l’été ?'), N('Quel est ton plus beau souvenir de cette personne ?'), N('Quel métier faisait-on autour de toi ?')];
    Q.memQuestion = (T, tr, p) => { const opts = MEM_Q.map(q => i18n(q));
        if (p.occ) opts.push(T.g(p, 'Te souviens-tu de son métier ? Il était {occ}.', 'Te souviens-tu de son métier ? Elle était {occ}.', {occ: p.occ}));
        if (p.bplace) opts.push(i18n('As-tu déjà vu {place}, son village ?', {place: T.place(tr, p.bplace)}));
        return Q.pick(opts, p.id); };
    /** les personnes des cartes : la famille proche (parents, grands-parents, conjoint, frères et sœurs, enfants, oncles et tantes) ou la lignée */
    Q.memPeople = (T, tr, root, who) => {
        const anc = Q.anc(T, tr, root); let list;
        if (who === 'lignee') list = T.ancestors(tr, root.id, 5).map(a => tr.byId.get(a.id));
        else list = [...T.ancestors(tr, root.id, 2).map(a => tr.byId.get(a.id)), ...Q.spouses(tr, root), ...Q.siblings(tr, root), ...Q.children(tr, root), ...[root.father, root.mother].filter(Boolean).flatMap(x => Q.siblings(tr, tr.byId.get(x) || {id: 0}))];
        return uniq(list).filter(H().safe).map(p => ({p, rel: Q.rel(T, tr, root, p, anc)}));
    };
    async function renderMemoryCards(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = Q.start(T, tr);
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = Q.empty(T, '🗂'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('De grandes cartes pour feuilleter les souvenirs avec un aîné : un grand portrait, le nom écrit gros, le lien (« Ta mère »), une phrase simple et une question pour lancer la conversation. Les personnes d’aujourd’hui n’y sont pas ; la personne choisie n’est jamais nommée, seulement le lien.'))}</p>`,
            controls: `${Q.whoSel(T, tr, st.id, i18n('Pour (l’aîné)'))}
                <div><span class="pk-lab">${esc(i18n('Qui sur les cartes'))}</span>${H().seg('set', [['proche', i18n('La famille proche')], ['lignee', i18n('La lignée (5 générations)')]], 'proche')}</div>
                <div><span class="pk-lab">${esc(i18n('Cartes par page'))}</span>${H().seg('size', [['2', i18n('2 (très grandes)')], ['4', i18n('4 (grandes)')]], '2')}</div>
                <label class="checkbox-line"><input type="checkbox" name="rel" checked> ${esc(i18n('Écrire le lien (« Ta mère »)'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="ask" checked> ${esc(i18n('Une question pour parler'))}</label>
                ${Q.colorSlot('accent', i18n('La couleur'), '#1f4e9a')}${Q.colorSlot('paper', i18n('Le fond'), '#fffaf0')}`,
            draw: form => {
                const root = Q.who(form, tr, st), set = H().segVal(form, 'set') || 'proche', cards = Q.memPeople(T, tr, root, set), withRel = form.elements.rel.checked, ask = form.elements.ask.checked;
                if (!cards.length) return {empty: T.empty(i18n('Personne à montrer pour cette personne : essaie « La lignée », ou une autre personne.'), {icon: '🗂'})};
                const accent = Q.color(form, 'accent', '#1f4e9a'), paper = Q.color(form, 'paper', '#fffaf0'), big = H().segVal(form, 'size') !== '4', r = H().r, x = H().x, sans = 'font-family="Verdana,Arial,sans-serif"';
                const one = ({p, rel}, X0, Y0, W, Hh) => { const q = ask ? Q.memQuestion(T, tr, p) : '';
                    let s = `<rect x="${r(X0)}" y="${r(Y0)}" width="${r(W)}" height="${r(Hh)}" fill="${paper}" stroke="#111" stroke-width="0.4" stroke-dasharray="2 1.2"/><rect x="${r(X0 + 3)}" y="${r(Y0 + 3)}" width="${r(W - 6)}" height="${r(Hh - 6)}" fill="none" stroke="${accent}" stroke-width="1.2"/>`;
                    if (big) { // 190 × 135 : le portrait à gauche, le texte à droite
                        s += H().face(T, p, r(X0 + 10), r(Y0 + 12), 70, 88); const tx = X0 + 88, ch = 17; let y = Y0 + 22;
                        if (withRel && rel) { s += `<text x="${r(tx)}" y="${r(y)}" font-size="7" font-style="italic" fill="${accent}" ${sans}>${x(rel.you)}</text>`; y += 12; }
                        const nm = H().wrap(T.name(p), ch).slice(0, 3); s += H().lines(r(tx), r(y), nm, 9.5, 1.15, `font-weight="700" ${sans}`); y += nm.length * 11 + 2;
                        s += `<text x="${r(tx)}" y="${r(y)}" font-size="6.5" ${sans}>${x(T.life(p))}</text>`; y += 9;
                        const bl = H().wrap(Q.born(T, tr, p), 26).slice(0, 3); s += H().lines(r(tx), r(y), bl, 5, 1.25, `fill="#333" ${sans}`);
                        if (q) { const ql = H().wrap(q, 52).slice(0, 2); s += `<rect x="${r(X0 + 10)}" y="${r(Y0 + Hh - 30)}" width="${r(W - 20)}" height="20" fill="#fff" stroke="${accent}" stroke-width="0.6"/>${H().lines(r(X0 + W / 2), r(Y0 + Hh - 22 + (ql.length > 1 ? -2 : 1)), ql, 5.2, 1.25, `text-anchor="middle" font-style="italic" fill="${accent}" ${sans}`)}`; }
                    } else { // 95 × 138 : le portrait en haut, le texte dessous
                        s += H().face(T, p, r(X0 + W / 2 - 26), r(Y0 + 9), 52, 62); let y = Y0 + 80;
                        if (withRel && rel) { s += `<text x="${r(X0 + W / 2)}" y="${r(y)}" text-anchor="middle" font-size="5" font-style="italic" fill="${accent}" ${sans}>${x(rel.you)}</text>`; y += 8; }
                        const nm = H().wrap(T.name(p), 16).slice(0, 2); s += H().lines(r(X0 + W / 2), r(y), nm, 6.5, 1.15, `text-anchor="middle" font-weight="700" ${sans}`); y += nm.length * 7.5 + 1;
                        s += `<text x="${r(X0 + W / 2)}" y="${r(y)}" text-anchor="middle" font-size="4.6" ${sans}>${x(T.life(p))}</text>`; y += 7;
                        if (q) s += H().lines(r(X0 + W / 2), r(y + 2), H().wrap(q, 30).slice(0, 3), 4, 1.3, `text-anchor="middle" font-style="italic" fill="${accent}" ${sans}`);
                    }
                    return s; };
                const pages = [], per = big ? 2 : 4;
                for (let i = 0; i < cards.length; i += per) { let s = '';
                    cards.slice(i, i + per).forEach((cd, k) => { s += big ? one(cd, 10, 10 + k * 142, 190, 135) : one(cd, 8 + (k % 2) * 99, 8 + Math.floor(k / 2) * 142, 95, 138); });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('Les cartes de souvenirs'), name: 'cartes-souvenirs', cards, root};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ol class="h-l28-list" data-cs-list style="grid-column:1/-1">${res.cards.map((cd, i) => `<li><b>${esc(T.name(cd.p))}</b>${cd.rel ? ` — ${esc(cd.rel.you)}` : ''} <span class="h-l26-muted">${esc(T.life(cd.p))}</span><button type="button" class="button small secondary h-l28-say" data-cs-say="${i}" aria-label="${esc(i18n('Lire la carte à voix haute'))}">🔊</button></li>`).join('')}</ol>`)});
        Q.setup(c.form, 'cartes-souvenirs');
        host.addEventListener('click', e => { const b = e.target.closest('[data-cs-say]'); if (!b) return; const cd = c.last?.cards?.[Number(b.dataset.csSay)]; if (!cd) return;
            Q.say(T, [cd.rel ? i18n('Voici {name}, {rel}.', {name: T.name(cd.p), rel: cd.rel.you.toLowerCase()}) : i18n('Voici {name}.', {name: T.name(cd.p)}), Q.born(T, tr, cd.p), Q.memQuestion(T, tr, cd.p)].filter(Boolean).join(' '), {rate: 0.85}); });
        Q.acts(host, T, c);
    }
    F.push({key: 'cartes-souvenirs', group: 'memoire', icon: '🗂', title: 'Les cartes de souvenirs pour les aînés', desc: 'De grandes cartes à feuilleter avec un aîné : le portrait, le nom écrit gros, le lien (« Ta mère »), une phrase simple et une question pour parler.', render: renderMemoryCards});
    ext.tresorRelated['cartes-souvenirs'] = [[i18n('💌 La boîte à mots doux pour les aînés'), () => ext.tresors.open('mots-doux')], [i18n('🔠 Le livret en gros caractères'), () => ext.tresors.open('livret-gros-caracteres')]];

    /* ═════════ 🔠 2. Le livret en gros caractères ═════════ */
    const BG = {blanc: '#ffffff', creme: '#fff8e7', jaune: '#fff6b3'};
    /** les pages d'un livret en gros caractères : le texte coupé selon la taille, la suite sur la page d'après */
    Q.bigBook = (T, tr, people, {pt = 20, bg = '#ffffff', faces = true, title = '', sub = '', notes = new Map()} = {}) => {
        const r = H().r, x = H().x, mm = pt * 0.3528, lh = mm * 1.45, ch = Math.max(14, Math.floor(174 / (mm * 0.56))), font = 'font-family="Verdana,Arial,sans-serif"', pages = [];
        const page = (inner, n) => H().a4(`<rect width="210" height="297" fill="${bg}"/>${inner}<text x="105" y="290" text-anchor="middle" font-size="${r(Math.max(4, mm * 0.75))}" fill="#111" ${font}>— ${n} —</text>`, false);
        let cover = `<rect x="12" y="12" width="186" height="273" fill="none" stroke="#111" stroke-width="1.6"/>`;
        cover += H().lines(105, 90, H().wrap(title, Math.floor(170 / (mm * 1.9 * 0.56))).slice(0, 4), r(mm * 1.9), 1.2, `text-anchor="middle" font-weight="700" ${font}`);
        cover += H().lines(105, 150, H().wrap(sub, ch).slice(0, 4), r(mm), 1.3, `text-anchor="middle" ${font}`);
        pages.push(page(cover, 1));
        people.forEach(p => {
            const name = T.name(p), paras = [...T.story(tr, p)], note = notes.get(p.id); if (note) paras.push(i18n('Une note de sa fiche : {note}', {note: note.slice(0, 600)}));
            let s = '', y = 26;
            const nl = H().wrap(name, Math.floor(174 / (mm * 1.4 * 0.56))).slice(0, 3);
            if (faces) { s += H().face(T, p, 18, 18, 52, 64); s += H().lines(76, 18 + mm * 1.4, H().wrap(name, Math.floor(116 / (mm * 1.4 * 0.56))).slice(0, 4), r(mm * 1.4), 1.15, `font-weight="700" ${font}`); s += `<text x="76" y="${r(82 - 4)}" font-size="${r(mm)}" ${font}>${x(T.life(p))}</text>`; y = 82 + lh * 1.2; }
            else { s += H().lines(18, r(y + mm), nl, r(mm * 1.4), 1.15, `font-weight="700" ${font}`); y += nl.length * mm * 1.6 + mm * 0.5; s += `<text x="18" y="${r(y + mm)}" font-size="${r(mm)}" ${font}>${x(T.life(p))}</text>`; y += lh * 2; }
            paras.forEach(par => { H().wrap(par, ch).forEach(line => {
                if (y + lh > 278) { pages.push(page(s, pages.length + 1)); s = `<text x="18" y="${r(18 + mm)}" font-size="${r(mm * 0.8)}" font-style="italic" fill="#333" ${font}>${x(i18n('{name} (suite)', {name}))}</text>`; y = 22 + lh * 1.4; }
                s += `<text x="18" y="${r(y + mm)}" font-size="${r(mm)}" fill="#111" ${font}>${x(line)}</text>`; y += lh; }); y += lh * 0.45; });
            pages.push(page(s, pages.length + 1));
        });
        return pages;
    };
    async function renderBigBook(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = Q.empty(T, '🔠'); return; }
        const notes = await Q.notes(T), ro = Q.ro();
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un livret à lire sans lunettes : une page par ancêtre, le texte en très gros caractères, sans empattements, noir sur un fond clair. Choisis la taille : la suite passe toute seule sur la page d’après.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], '3')}</div>
                <div><span class="pk-lab">${esc(i18n('La taille du texte'))}</span>${H().seg('pt', [['16', i18n('16 points')], ['20', i18n('20 points')], ['24', i18n('24 points')], ['28', i18n('28 points')]], '20')}</div>
                <div><span class="pk-lab">${esc(i18n('Le fond'))}</span>${H().seg('bg', [['blanc', i18n('Blanc')], ['creme', i18n('Crème')], ['jaune', i18n('Jaune pâle')]], 'creme')}</div>
                <label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Le portrait'))}</label>
                ${ro ? '' : `<label style="flex:1 1 220px">${esc(i18n('Le titre'))}<input name="title" maxlength="80" value="${esc(i18n('Notre famille'))}"></label>`}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Number(H().segVal(form, 'gens')) || 3, pt = Number(H().segVal(form, 'pt')) || 20;
                const people = Y().tree(T, tr, root, gens - 1).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => a.p).filter(H().safe);
                if (!people.length) return null;
                const title = (ro ? '' : String(form.elements.title?.value || '').trim()) || i18n('Notre famille');
                const pages = Q.bigBook(T, tr, people, {pt, bg: BG[H().segVal(form, 'bg')] || BG.creme, faces: form.elements.faces.checked, title, sub: i18n('Livret en gros caractères · {n} personnes', {n: String(people.length)}), notes});
                return {pages, title, name: 'livret-gros-caracteres', people, pt};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-lg-sum style="grid-column:1/-1">${esc(i18n('{p} pages · {n} personnes · texte de {pt} points (environ {mm} mm de haut)', {p: String(res.pages.length), n: String(res.people.length), pt: String(res.pt), mm: String(Math.round(res.pt * 0.3528 * 0.72 * 10) / 10).replace('.', ',')}))}</p>`)});
        Q.setup(c.form, 'livret-gros-caracteres');
        Q.acts(host, T, c);
    }
    F.push({key: 'livret-gros-caracteres', group: 'memoire', icon: '🔠', title: 'Le livret en gros caractères', desc: 'L’histoire des ancêtres à lire sans lunettes : une page par personne, le texte en très gros caractères (16 à 28 points), noir sur fond clair.', render: renderBigBook});
    ext.tresorRelated['livret-gros-caracteres'] = [[i18n('🗂 Les cartes de souvenirs pour les aînés'), () => ext.tresors.open('cartes-souvenirs')]];

    /* ═════════ 🌙 3. Les histoires du soir à écouter ═════════ */
    /** l'histoire racontée : pour les petits (le livre « Il était une fois… »), ou pour les grands (sa vie, et la note de sa fiche) */
    Q.nightStory = (T, tr, p, kind, notes, lullaby = true) => {
        const first = p.first || T.name(p);
        const s = kind === 'petits' ? [...H().kidStory(T, tr, p)] : [i18n('Ce soir, je vais te raconter l’histoire de {name}.', {name: T.name(p)}), ...T.story(tr, p), ...(notes?.get(p.id) ? [i18n('On raconte aussi ceci : {note}', {note: notes.get(p.id).slice(0, 400)})] : []), T.g(p, 'C’est un peu grâce à lui que nous sommes là.', 'C’est un peu grâce à elle que nous sommes là.')];
        if (lullaby) s.push(i18n('Et maintenant, ferme les yeux, et pense à {first}. Bonne nuit.', {first}));
        return s.filter(Boolean);
    };
    async function renderNight(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), list = tr.people.filter(H().safe), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = Q.empty(T, '🌙'); return; }
        const notes = await Q.notes(T), def = T.ancestors(tr, T.start(tr)?.id || 0, 3).map(a => tr.byId.get(a.id)).find(H().safe) || st;
        let reading = 0;
        const stop = () => { reading++; T.hush(); host.querySelectorAll('[data-hs-s].is-on').forEach(x => x.classList.remove('is-on')); const b = host.querySelector('[data-hs-stop]'); if (b) b.disabled = true; };
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une vraie histoire de la famille, lue à voix haute par l’ordinateur, phrase après phrase, avec le texte qui s’allume. Pour les petits (« Il était une fois… ») ou pour les grands. La voix est celle de l’ordinateur : rien ne part sur Internet.'))}</p>`,
            controls: `<label>${esc(i18n('L’ancêtre de l’histoire'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Pour'))}</span>${H().seg('kind', [['petits', i18n('Les petits')], ['grands', i18n('Les grands')]], 'petits')}</div>
                <div><span class="pk-lab">${esc(i18n('La voix'))}</span>${H().seg('rate', [['0.75', i18n('Très lente')], ['0.85', i18n('Lente')], ['1', i18n('Normale')]], '0.85')}</div>
                <div><span class="pk-lab">${esc(i18n('Histoires à la suite'))}</span>${H().seg('n', [['1', '1'], ['3', '3']], '1')}</div>
                <label class="checkbox-line"><input type="checkbox" name="lull" checked> ${esc(i18n('« Bonne nuit » à la fin'))}</label>`,
            draw: form => {
                stop(); const p = tr.byId.get(Number(form.elements.who.value)) || def, kind = H().segVal(form, 'kind') || 'petits', n = Number(H().segVal(form, 'n')) || 1;
                const others = list.filter(q => q.id !== p.id).sort((a, b) => (a.by || 9999) - (b.by || 9999)), cast = [p, ...others.slice(0, n - 1)];
                const stories = cast.map(q => ({p: q, s: Q.nightStory(T, tr, q, kind, notes, form.elements.lull.checked)}));
                const r = H().r, x = H().x, pages = [];
                stories.forEach(({p: q, s}) => { let y = 62, body = '';
                    const head = `<rect x="0" y="0" width="210" height="44" fill="#0f1d3a"/><circle cx="182" cy="20" r="10" fill="#ffe9a8"/><circle cx="187" cy="16" r="9" fill="#0f1d3a"/>${[[20, 12], [44, 28], [70, 10], [100, 30], [128, 14], [156, 34]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="0.9" fill="#fff"/>`).join('')}<text x="16" y="30" font-size="9" font-weight="700" fill="#ffe9a8">${x(H().wrap(i18n('L’histoire de {first}', {first: q.first || T.name(q)}), 30)[0])}</text>`;
                    let cur = head;
                    s.forEach(t => { H().wrap(t, 46).forEach(line => { if (y > 280) { pages.push(H().a4(cur + body)); cur = ''; body = ''; y = 24; } body += `<text x="18" y="${r(y)}" font-size="6.2" fill="#111">${x(line)}</text>`; y += 8.6; }); y += 4; });
                    pages.push(H().a4(cur + body)); });
                return {pages, title: i18n('Les histoires du soir'), name: 'histoires-du-soir', stories, rate: Number(H().segVal(form, 'rate')) || 0.85};
            },
            after: (res, out) => { let k = 0; out.insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1" data-hs-box>${res.stories.map(({p, s}) => `<article class="h-l28-night"><h3>🌙 ${esc(i18n('L’histoire de {first}', {first: p.first || T.name(p)}))}</h3>${s.map(t => `<span data-hs-s="${k++}">${esc(t)}</span> `).join('')}</article>`).join('')}
                <div class="h-l28-row h-tr-noprint"><button type="button" class="button secondary" data-hs-stop disabled>${esc(i18n('⏹ Arrêter la lecture'))}</button></div></div>`); }});
        Q.setup(c.form, 'histoires-soir');
        const play = async () => {
            const res = c.last; if (!res?.stories) return; if (!window.speechSynthesis) { T.toast(i18n('La lecture à voix haute n’est pas disponible sur cet ordinateur.'), 'error'); return; }
            stop(); const me = reading, sents = [...host.querySelectorAll('[data-hs-s]')], b = host.querySelector('[data-hs-stop]'); if (b) b.disabled = false;
            for (const el of sents) { if (me !== reading || !host.isConnected) return; sents.forEach(x => x.classList.toggle('is-on', x === el)); el.scrollIntoView?.({block: 'nearest', behavior: 'smooth'});
                await T.say(el.textContent, {rate: res.rate}); if (me !== reading) return; await new Promise(r => setTimeout(r, 650)); }
            if (me === reading) stop(); };
        host.addEventListener('click', e => { if (e.target.closest('[data-hs-stop]')) stop(); });
        Q.acts(host, T, c, {primary: {label: i18n('▶ Écouter l’histoire'), attrs: 'data-hs-play', run: play}});
        // on quitte la page : la voix se tait
        const watch = setInterval(() => { if (!host.isConnected) { clearInterval(watch); stop(); } }, 1500);
    }
    F.push({key: 'histoires-soir', group: 'memoire', icon: '🌙', title: 'Les histoires du soir à écouter', desc: 'Une vraie histoire de la famille lue à voix haute par l’ordinateur, phrase après phrase, pour les petits ou pour les grands. Et « bonne nuit » à la fin.', render: renderNight});
    ext.tresorRelated['histoires-soir'] = [[i18n('🧸 Le livre « Il était une fois… »'), () => ext.tresors.open('livre-enfants')], [i18n('🧸 L’imagier des tout-petits'), () => ext.tresors.open('imagier')]];

    /* ═════════ 🧸 4. L'imagier des tout-petits ═════════ */
    const PASTEL = ['#ffe5ec', '#e0f4ff', '#e8f8e0', '#fff3c4', '#efe5ff', '#ffe9d6'];
    Q.imagierPeople = (T, tr, root) => { const anc = Q.anc(T, tr, root);
        const list = uniq([...T.ancestors(tr, root.id, 5).map(a => tr.byId.get(a.id)), ...Q.siblings(tr, root), ...[root.father, root.mother].filter(Boolean).flatMap(x => Q.siblings(tr, tr.byId.get(x) || {id: 0}))]).filter(H().safe);
        return list.map(p => ({p, rel: Q.rel(T, tr, root, p, anc), g: anc.get(p.id) || 9})).sort((a, b) => a.g - b.g); };
    Q.imagierWord = (T, it, mode) => { const first = String(it.p.first || '').split(/[\s-]/)[0] || T.name(it.p), w = it.rel?.word || '';
        return mode === 'prenom' || !w ? first : mode === 'lien' ? w : `${w} ${first}`; };
    async function renderImagier(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = Q.start(T, tr);
        if (!st || !tr.people.some(H().safe)) { host.innerHTML = Q.empty(T, '🧸'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un imagier comme ceux des tout-petits : une grande photo ronde, un seul mot écrit gros (« Mamie Rose »). À l’écran, touche une image : l’ordinateur dit le mot. À imprimer en pages carrées, à coller sur du carton. Les personnes d’aujourd’hui n’y sont pas.'))}</p>`,
            controls: `${Q.whoSel(T, tr, st.id, i18n('Pour (l’enfant)'))}
                <div><span class="pk-lab">${esc(i18n('Le mot sous l’image'))}</span>${H().seg('word', [['both', i18n('Le lien et le prénom')], ['lien', i18n('Le lien')], ['prenom', i18n('Le prénom')]], 'both')}</div>
                <div><span class="pk-lab">${esc(i18n('Pages par feuille'))}</span>${H().seg('n', [['2', i18n('2 carrés de 14 cm')], ['1', i18n('1 carré de 19 cm')]], '2')}</div>
                <label class="checkbox-line"><input type="checkbox" name="caps"> ${esc(i18n('En capitales'))}</label>`,
            draw: form => {
                const root = Q.who(form, tr, st), items = Q.imagierPeople(T, tr, root), mode = H().segVal(form, 'word') || 'both', two = H().segVal(form, 'n') !== '1', caps = form.elements.caps.checked;
                if (!items.length) return {empty: T.empty(i18n('Aucun ancêtre disparu à montrer pour cette personne.'), {icon: '🧸'})};
                const r = H().r, x = H().x, S = two ? 140 : 190, font = 'font-family="Verdana,Arial,sans-serif"';
                const word = it => { const w = Q.imagierWord(T, it, mode); return caps ? w.toLocaleUpperCase() : w; };
                const square = (inner, X0, Y0, bg) => `<rect x="${r(X0)}" y="${r(Y0)}" width="${S}" height="${S}" fill="${bg}" stroke="#111" stroke-width="0.35" stroke-dasharray="2 1.2"/><g transform="translate(${r(X0)} ${r(Y0)}) scale(${r(S / 140)})">${inner}</g>`;
                const face = it => { const w = word(it), fs = w.length > 16 ? 10 : w.length > 11 ? 12.5 : 15; return `${Z().disc(T, it.p, 70, 58, 44, '#111')}<circle cx="70" cy="58" r="44" fill="none" stroke="#111" stroke-width="2"/>${H().lines(70, 122, H().wrap(w, 18).slice(0, 2), fs, 1.05, `text-anchor="middle" font-weight="700" fill="#222" ${font}`)}`; };
                const cover = `<text x="70" y="38" text-anchor="middle" font-size="12" font-weight="700" ${font}>${x(i18n('Mon imagier'))}</text><text x="70" y="52" text-anchor="middle" font-size="8" ${font}>${x(i18n('de la famille'))}</text>${items.slice(0, 3).map((it, k) => Z().disc(T, it.p, 34 + k * 36, 88, 15, '#111')).join('')}<text x="70" y="126" text-anchor="middle" font-size="5" fill="#555" ${font}>${x(i18n('{n} images', {n: String(items.length)}))}</text>`;
                const sq = [cover, ...items.map(face)], bgs = sq.map((_, i) => PASTEL[i % PASTEL.length]), pages = [];
                if (two) for (let i = 0; i < sq.length; i += 2) pages.push(H().a4(sq.slice(i, i + 2).map((s, k) => square(s, 35, 6 + k * 145, bgs[i + k])).join('')));
                else sq.forEach((s, i) => pages.push(H().a4(square(s, 10, 53, bgs[i]))));
                return {pages, title: i18n('L’imagier de la famille'), name: 'imagier', items: items.map(it => ({...it, w: word(it)}))};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div class="h-l28-big" data-im-grid style="grid-column:1/-1">${res.items.map((it, i) => { const u = T.portraitUrl(it.p); return `<button type="button" class="h-l28-tile" data-im-say="${i}" style="--l28-bg:${PASTEL[(i + 1) % PASTEL.length]}">${u ? `<img src="${esc(u)}" alt="">` : window.LCNDA_UI?.avatar ? window.LCNDA_UI.avatar({id: it.p.id, first_name: it.p.first, last_name: it.p.last, gender: it.p.gender, name: it.p.name}, 88, {noSosa: true}) : `<span class="h-l28-ini">${esc(`${(it.p.first || '?')[0]}${(it.p.last || '')[0] || ''}`)}</span>`}<b>${esc(it.w)}</b></button>`; }).join('')}</div>`)});
        Q.setup(c.form, 'imagier');
        host.addEventListener('click', e => { const b = e.target.closest('[data-im-say]'); if (!b) return; const it = c.last?.items?.[Number(b.dataset.imSay)]; if (!it) return;
            host.querySelectorAll('.h-l28-tile.is-on').forEach(x => x.classList.remove('is-on')); b.classList.add('is-on'); Q.say(T, it.w, {rate: 0.8}); });
        Q.acts(host, T, c);
    }
    F.push({key: 'imagier', group: 'creer', icon: '🧸', title: 'L’imagier des tout-petits', desc: 'Une grande photo ronde et un seul mot écrit gros (« Mamie Rose ») : à toucher à l’écran pour l’entendre, ou à imprimer en pages carrées à coller sur du carton.', render: renderImagier});
    ext.tresorRelated.imagier = [[i18n('🌱 « Mon premier arbre » pour les tout-petits'), () => ext.tresors.open('premier-arbre')], [i18n('🌙 Les histoires du soir à écouter'), () => ext.tresors.open('histoires-soir')]];

    /* ═════════ 🗣 13. Qui parle ? (les voix du mur des voix) ═════════ */
    const shuffle = (arr, rnd = Math.random) => arr.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    Q.voices = async (T, tr) => { const B = ext.L21b; if (!B?.voiceSources) return {known: [], unknown: []}; const {list} = await B.voiceSources(T);
        return {known: list.filter(v => v.person_id && tr.byId.get(v.person_id)), unknown: list.filter(v => !v.person_id && v.id)}; };
    /** les réponses proposées : la bonne, puis d'autres voix, puis d'autres personnes de l'arbre (avec un portrait d'abord) */
    Q.choices = (tr, voice, known, n, rnd = Math.random) => {
        const good = tr.byId.get(voice.person_id), seen = new Set([good.id]), out = [good];
        const add = list => shuffle(list, rnd).forEach(p => { if (out.length < n && p && !seen.has(p.id)) { seen.add(p.id); out.push(p); } });
        const pool = tr.people.filter(Q.local); add(known.map(v => tr.byId.get(v.person_id))); add(pool.filter(p => p.portrait && p.gender === good.gender)); add(pool.filter(p => p.portrait)); add(pool.filter(p => p.gender === good.gender)); add(pool);
        return shuffle(out, rnd); };
    async function renderWhoSpeaks(host, T) {
        css(); const tr = await T.tree(), ro = Q.ro(), U = window.LCNDA_UI;
        const av = p => (U?.avatar ? U.avatar({id: p.id, first_name: p.first, last_name: p.last, gender: p.gender, photo: T.portraitUrl(p), name: p.name}, 88, {noSosa: true}) : '');
        let {known, unknown} = await Q.voices(T, tr), game = null, audio = null, stopT = 0;
        const prefs = Q.pref('qui-parle'), opt = {n: prefs.n || '5', len: prefs.len || '8', k: prefs.k || '4'};
        const hush = () => { clearTimeout(stopT); if (audio) { audio.pause(); audio = null; } };
        const setup = () => `<form class="h-l21-panel h-l21-form h-tr-noprint" data-qp-opts data-lc-nosubmit>
                <div><span class="pk-lab">${esc(i18n('Questions'))}</span>${H().seg('n', [['5', '5'], ['10', '10']], opt.n)}</div>
                <div><span class="pk-lab">${esc(i18n('L’extrait'))}</span>${H().seg('len', [['5', i18n('5 secondes')], ['8', i18n('8 secondes')], ['15', i18n('15 secondes')]], opt.len)}</div>
                <div><span class="pk-lab">${esc(i18n('Réponses proposées'))}</span>${H().seg('k', [['3', '3'], ['4', '4'], ['6', '6']], opt.k)}</div></form>`;
        const tag = () => (ro || !unknown.length ? '' : `<details class="h-l21-panel h-tr-noprint" data-qp-tag ${known.length ? '' : 'open'}><summary>${esc(i18n('🏷 Dire qui parle dans les autres enregistrements ({n})', {n: String(unknown.length)}))}</summary>
                ${unknown.map(v => `<div class="h-l28-row" data-qp-un="${v.id}" style="margin:8px 0"><label>${esc(i18n('Qui parle dans « {title} » ?', {title: v.title}))}<select data-qp-who><option value="">${esc(i18n('— choisir —'))}</option>${H().personOptions(T, tr.people.filter(Q.kiosk() ? H().safe : Q.local), 0)}</select></label><button type="button" class="button small" data-qp-save>${esc(i18n('Enregistrer'))}</button></div>`).join('')}</details>`);
        const draw = () => {
            hush();
            if (!known.length) { host.innerHTML = `${T.empty(i18n('Aucune voix dont on sait qui parle'), {icon: '🗣', hint: i18n('Le jeu prend les enregistrements du mur des voix (🎧) dont on sait qui parle : les entretiens guidés, et les sons auxquels tu as donné un nom.')})}${tag()}<p><button type="button" class="button secondary" data-qp-wall>${esc(i18n('🎧 Ouvrir le mur des voix'))}</button></p>`;
                T.actions(host, {}); return; }
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('On écoute un petit bout d’un enregistrement du mur des voix, et on devine qui parle. Les sons restent sur cet ordinateur.'))}</p>${setup()}${tag()}<div data-qp-game></div>`;
            const of = host.querySelector('[data-qp-opts]'); of.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); opt[b.parentElement.dataset.seg] = b.dataset.v; Q.setPref('qui-parle', {...opt}); start(); });
            T.actions(host, {primary: {label: i18n('🔁 Nouvelle partie'), attrs: 'data-qp-new', run: start}});
            start();
        };
        const start = () => { const rounds = Number(opt.n) || 5, pool = shuffle(known); game = {i: 0, score: 0, rounds: Array.from({length: rounds}, (_, k) => pool[k % pool.length]).map(v => ({v, ch: Q.choices(tr, v, known, Number(opt.k) || 4)}))}; round(); };
        const round = () => { hush(); const g = host.querySelector('[data-qp-game]'); if (!g || !game) return;
            if (game.i >= game.rounds.length) { g.innerHTML = `<div class="h-l28-game" data-qp-end><p class="h-l21-big">${esc(i18n('Bravo ! {n} bonnes réponses sur {t}', {n: String(game.score), t: String(game.rounds.length)}))}</p><p><button type="button" class="button" data-qp-again>${esc(i18n('🔁 Rejouer'))}</button></p></div>`; return; }
            const rd = game.rounds[game.i];
            g.innerHTML = `<div class="h-l28-game"><div class="h-l28-row"><b data-qp-score>${esc(i18n('Question {i} sur {t} · score : {s}', {i: String(game.i + 1), t: String(game.rounds.length), s: String(game.score)}))}</b></div>
                <div><button type="button" class="button h-l28-play" data-qp-play>${esc(i18n('▶ Écouter'))}</button></div>
                <div class="h-l28-choices" data-qp-choices>${rd.ch.map(p => `<button type="button" class="h-l28-choice" data-qp-pick="${p.id}">${av(p)}<b>${esc(T.name(p))}</b><small>${esc(T.life(p))}</small></button>`).join('')}</div><p data-qp-said class="h-l21-note" aria-live="polite"></p></div>`; };
        const play = () => { const rd = game?.rounds[game.i]; if (!rd) return; hush(); const len = Number(opt.len) || 8;
            audio = new Audio(`media/${encodeURIComponent(rd.v.m.filename)}`); const a = audio;
            const go = () => { const d = Number.isFinite(a.duration) ? a.duration : 0; if (d > len + 1) a.currentTime = Math.random() * (d - len); a.play().catch(() => {}); stopT = setTimeout(() => a.pause(), len * 1000); };
            if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, {once: true}); a.load?.(); };
        host.addEventListener('click', async e => {
            if (e.target.closest('[data-qp-wall]')) return ext.tresors.open('mur-des-voix');
            if (e.target.closest('[data-qp-play]')) return play();
            if (e.target.closest('[data-qp-again]')) return start();
            const pk = e.target.closest('[data-qp-pick]'); if (pk && game && !pk.parentElement.dataset.done) { const rd = game.rounds[game.i], ok = Number(pk.dataset.qpPick) === rd.v.person_id; pk.parentElement.dataset.done = '1';
                if (ok) game.score++; pk.classList.add(ok ? 'is-good' : 'is-bad'); host.querySelector(`[data-qp-pick="${rd.v.person_id}"]`)?.classList.add('is-good');
                const said = host.querySelector('[data-qp-said]'); said.textContent = `${ok ? i18n('✅ Bien joué !') : i18n('❌ Non : c’était {name}.', {name: T.name(tr.byId.get(rd.v.person_id))})} ${i18n('L’enregistrement : « {title} »', {title: rd.v.title})}`;
                said.insertAdjacentHTML('beforeend', ` <button type="button" class="button small" data-qp-next>${esc(game.i + 1 < game.rounds.length ? i18n('Question suivante →') : i18n('Voir le score'))}</button>`); return; }
            if (e.target.closest('[data-qp-next]')) { game.i++; return round(); }
            const sv = e.target.closest('[data-qp-save]'); if (sv) { const row = sv.closest('[data-qp-un]'), sel = row.querySelector('[data-qp-who]'), pid = Number(sel.value), v = unknown.find(x => x.id === Number(row.dataset.qpUn));
                if (!pid) return T.fail(sel, i18n('Choisis qui parle.')); if (!v) return;
                await T.save({id: v.id, kind: 'voices', title: v.title, person_id: pid, data: {media_id: v.m.id}}); T.toast(i18n('C’est noté : la voix entre dans le jeu.'), 'success');
                ({known, unknown} = await Q.voices(T, tr)); draw(); }
        });
        const watch = setInterval(() => { if (!host.isConnected) { clearInterval(watch); hush(); } }, 1500);
        draw();
    }
    F.push({key: 'qui-parle', group: 'jouer', icon: '🗣', title: 'Qui parle ?', desc: 'Un petit bout d’un enregistrement du mur des voix, et quatre portraits : à qui est cette voix ? Le score, et le titre de l’enregistrement à la fin de chaque question.', render: renderWhoSpeaks});
    ext.tresorRelated['qui-parle'] = [[i18n('🎧 Le mur des voix'), () => ext.tresors.open('mur-des-voix')]];

    /* ═════════ 💍 23. Le carnet des anniversaires de mariage ═════════ */
    Q.NOCES = [[1, N('noces de coton')], [2, N('noces de cuir')], [3, N('noces de froment')], [4, N('noces de cire')], [5, N('noces de bois')], [7, N('noces de laine')], [10, N('noces d’étain')], [12, N('noces de soie')], [15, N('noces de cristal')], [20, N('noces de porcelaine')],
        [25, N('noces d’argent')], [30, N('noces de perle')], [35, N('noces de rubis')], [40, N('noces d’émeraude')], [45, N('noces de vermeil')], [50, N('noces d’or')], [55, N('noces d’orchidée')], [60, N('noces de diamant')], [65, N('noces de palissandre')], [70, N('noces de platine')], [75, N('noces d’albâtre')], [80, N('noces de chêne')]];
    Q.BIG = new Set([25, 50, 60, 70]);
    /** les couples mariés qu'on peut montrer, avec les noces fêtées ensemble et le prochain grand anniversaire de leur mariage */
    Q.weddings = (T, tr, now = new Date()) => {
        const yNow = now.getFullYear(), today = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
        return tr.families.filter(f => f.my && f.a && f.b && H().safe(tr.byId.get(f.a)) && H().safe(tr.byId.get(f.b))).map(f => {
            const a = tr.byId.get(f.a), b = tr.byId.get(f.b), together = a.dy && b.dy ? Math.min(a.dy, b.dy) - f.my : null;
            const reached = together != null ? Q.NOCES.filter(([n]) => n <= together).map(([n, l]) => ({n, label: i18n(l), y: f.my + n, big: Q.BIG.has(n)})) : [];
            let next = null; for (let n = 25; n < 1000; n += 25) { const y = f.my + n, iso = f.md ? `${y}${f.md.slice(4)}` : null; if (y > yNow || (y === yNow && iso && iso >= today)) { next = {n, y, iso}; break; } }
            return {f, a, b, together, reached, next};
        }).sort((x, y) => (x.f.md || String(x.f.my)).localeCompare(y.f.md || String(y.f.my)));
    };
    Q.wedLine = (T, tr, w) => i18n('Mariés {when}{where}', {when: T.on(w.f.md, w.f.my), where: w.f.mplace ? ' ' + T.at(T.place(tr, w.f.mplace)) : ''});
    Q.togetherLine = w => (w.together != null ? (w.together > 0 ? i18n('Ensemble {n} ans', {n: String(w.together)}) : i18n('Moins d’un an ensemble')) : i18n('Combien d’années ensemble : on ne sait pas'));
    Q.nextLine = (T, w) => (w.next ? i18n('À venir : les {n} ans de leur mariage, {when}', {n: String(w.next.n), when: w.next.iso ? T.on(w.next.iso, w.next.y) : T.on(null, w.next.y)}) : '');
    Q.reachedLine = w => { const big = w.reached.filter(r => r.big), list = big.length ? big : w.reached.slice(-1); return list.length ? i18n('Ils ont pu fêter : {list}', {list: list.map(r => `${r.label} (${r.y})`).join(', ')}) : ''; };
    async function renderNoces(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), all = Q.weddings(T, tr);
        if (!all.length) { host.innerHTML = `${T.empty(i18n('Aucun mariage daté entre deux ancêtres disparus.'), {icon: '💍'})}<p class="h-l21-note">${esc(i18n('Les noces des couples d’aujourd’hui sont dans le widget 🎂 Dates à fêter du tableau de bord.'))}</p>`; return; }
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Chaque mariage de l’arbre : la date, le lieu, combien d’années ensemble, les noces qu’ils ont pu fêter (d’argent, d’or, de diamant…) et le prochain grand anniversaire de leur mariage. Les noces des couples d’aujourd’hui restent dans le widget 🎂 Dates à fêter du tableau de bord.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('sort', [['date', i18n('Par date de mariage')], ['next', i18n('Le prochain anniversaire d’abord')], ['long', i18n('Les plus longs d’abord')]], 'date')}</div>
                <label class="checkbox-line"><input type="checkbox" name="gold"> ${esc(i18n('Seulement les noces d’or et plus'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="names" checked> ${esc(i18n('La page des noms des noces'))}</label>
                ${Q.colorSlot('accent', i18n('La couleur'), '#8a1c3b')}`,
            draw: form => {
                const sort = H().segVal(form, 'sort') || 'date', accent = Q.color(form, 'accent', '#8a1c3b');
                let list = all.filter(w => !form.elements.gold.checked || (w.together || 0) >= 50);
                if (sort === 'next') list = list.slice().sort((a, b) => (a.next?.iso || String(a.next?.y)).localeCompare(b.next?.iso || String(b.next?.y)));
                if (sort === 'long') list = list.slice().sort((a, b) => (b.together ?? -1) - (a.together ?? -1));
                if (!list.length) return {empty: T.empty(i18n('Aucun couple n’a fêté ses noces d’or dans l’arbre.'), {icon: '💍'})};
                const r = H().r, x = H().x, pages = [], per = 6, H0 = 42;
                const ring = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="5.5" fill="none" stroke="${accent}" stroke-width="1.4"/><circle cx="${cx + 5}" cy="${cy}" r="5.5" fill="none" stroke="#c9a227" stroke-width="1.4"/>`;
                for (let i = 0; i < list.length; i += per) {
                    let s = i ? '' : `<text x="105" y="22" text-anchor="middle" font-size="9" font-weight="700" fill="${accent}">${x(i18n('Le carnet des anniversaires de mariage'))}</text>`;
                    list.slice(i, i + per).forEach((w, k) => { const y0 = 32 + k * H0;
                        s += `<rect x="15" y="${y0}" width="180" height="${H0 - 4}" fill="#fff" stroke="${accent}" stroke-width="0.5"/>${ring(25, y0 + 12)}`;
                        s += `<text x="40" y="${y0 + 9}" font-size="5" font-weight="700">${x(H().wrap(T.and([T.name(w.a), T.name(w.b)]), 60)[0])}</text>`;
                        s += `<text x="40" y="${y0 + 15}" font-size="3.6" fill="#333">${x(H().wrap(Q.wedLine(T, tr, w), 80)[0])}</text><text x="40" y="${y0 + 20.5}" font-size="3.6" fill="#333">${x(Q.togetherLine(w))}</text>`;
                        s += H().lines(40, y0 + 26, H().wrap(Q.reachedLine(w), 82).slice(0, 2), 3.4, 1.3, `fill="${accent}"`);
                        if (w.next) s += `<text x="40" y="${y0 + 35}" font-size="3.4" font-style="italic" fill="#555">${x(Q.nextLine(T, w))}</text>`; });
                    pages.push(H().a4(s)); }
                if (form.elements.names.checked) { let s = `<text x="105" y="26" text-anchor="middle" font-size="8" font-weight="700" fill="${accent}">${x(i18n('Le nom des noces, année après année'))}</text>`;
                    Q.NOCES.forEach(([n, l], k) => { const col = k < 11 ? 0 : 1, row = k % 11, cx = 30 + col * 90, cy = 48 + row * 20; s += `<text x="${cx}" y="${cy}" font-size="5" font-weight="700" fill="${Q.BIG.has(n) ? accent : '#111'}">${x(i18n('{n} ans', {n: String(n)}))}</text><text x="${cx + 22}" y="${cy}" font-size="5">${x(i18n(l))}</text>`; });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('Le carnet des anniversaires de mariage'), name: 'carnet-des-noces', list};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ul class="h-l28-noces" data-nc-list>${res.list.map(w => `<li><b>💍 ${esc(T.and([T.name(w.a), T.name(w.b)]))}</b><br>${esc(Q.wedLine(T, tr, w))} · ${esc(Q.togetherLine(w))}${w.reached.length ? `<br>${esc(i18n('Noces fêtées ensemble : {list}', {list: w.reached.map(r => `${r.label} (${r.y})`).join(', ')}))}` : ''}${w.next ? `<br><small>${esc(Q.nextLine(T, w))}</small>` : ''}</li>`).join('')}</ul>
                <details class="h-l21-panel"><summary>${esc(i18n('Le nom des noces, année après année'))}</summary><ol class="h-l28-names" data-nc-names>${Q.NOCES.map(([n, l]) => `<li value="${n}">${Q.BIG.has(n) ? `<b>${esc(i18n(l))}</b>` : esc(i18n(l))}</li>`).join('')}</ol></details>`)});
        Q.setup(c.form, 'noces-carnet');
        Q.acts(host, T, c, {extra: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'carnet-des-noces.csv', make: () => Y().csv([[i18n('Couple'), i18n('Mariage'), i18n('Années ensemble'), i18n('Noces fêtées'), i18n('À venir')], ...(c.last?.list || []).map(w => [T.and([T.name(w.a), T.name(w.b)]), w.f.md || w.f.my, w.together ?? '', w.reached.map(r => `${r.label} (${r.y})`).join(', '), w.next ? `${w.next.n} (${w.next.iso || w.next.y})` : ''])])}]});
    }
    F.push({key: 'noces-carnet', group: 'memoire', icon: '💍', title: 'Le carnet des anniversaires de mariage', desc: 'Chaque mariage de l’arbre : les années ensemble, les noces fêtées (d’argent, d’or, de diamant…) avec leurs noms traditionnels, et le prochain grand anniversaire.', render: renderNoces});
    ext.tresorRelated['noces-carnet'] = [[i18n('🎉 Les anniversaires ronds à venir'), () => ext.tresors.open('anniversaires-ronds')], [i18n('🎂 Les dates à fêter (tableau de bord)'), () => A().setModule?.('dashboard')]];
})();
