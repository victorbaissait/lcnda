/**
 * ✨ Trésors — lot 22 (1/2). Les aides communes du lot (ext.L22) sont ici, lues par heritage-tresors-lot22b.js ; celles des lots
 * 21 (ext.L21) et 21 ter (ext.L21t) sont reprises telles quelles. Serveur : lib/tresors_lot22.php (api tresor22, lecture seule ;
 * tresor22_write : un surnom ajouté devient un « autre nom » de la fiche, ↶ Annuler).
 * Ici : 🔐 L'escape game de la famille (énigmes en chaîne, à l'écran et à imprimer), 🔖 Le marque-page de la famille,
 * 🏷 Les surnoms de la famille (les « autres noms » de sorte surnom déjà sur les fiches, les noms « dit », la Mémoire familiale),
 * 👯 Jumeaux, homonymes et prénoms en double, 🎂 Le gâteau-arbre de la cousinade.
 * Proches, mais différents (pas refaits) : 🗝️ La chasse au trésor (des cachettes dans la maison, réponse à choisir) ; 🔁 Les prénoms
 * qui sautent une génération (seulement grand-parent → petit-enfant).
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime (H.safe ; les jeux aussi sans les personnes « respect », H.play) ;
 * le gâteau montre les vivants par leur prénom seulement, jamais en consultation (comme le 🎂 calendrier perpétuel) ; les réglages de
 * chaque trésor sont gardés sous « genealogie-tresors-lot22 » (réglages enregistrés) ; couleurs : UI.colorField ; consultation :
 * lecture seule ; rien ne part sur Internet.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes du lot 22 (ext.L22) ═════════ */
    const STYLE = `.h-l22 .h-l21-form>label,.h-l22 .h-l22-colf{display:grid;gap:5px}
.h-l22-colf{font-size:13px;min-width:0}
.h-l22-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l22-card h4{margin:0 0 6px}
.h-l22-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:12px;margin:0 0 14px}
.h-l22-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}
.h-l22-tag{display:inline-block;border:2px solid var(--ink,#111);padding:0 6px;font-size:12px;margin:0 4px 0 0;border-radius:0}
.h-l22-svg{border:2px solid var(--ink,#111);background:#fff;min-width:0;margin:0 0 14px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l22-svg svg{display:block;width:100%;height:auto}
.h-l22-steps{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.h-l22-step{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l22-step.is-open{box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l22-step.is-done{opacity:.85}
.h-l22-step.is-locked{opacity:.55}
.h-l22-step form{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-top:8px}
.h-l22-step form label{display:grid;gap:5px;min-width:0;flex:1 1 160px}
.h-l22-step input{min-width:0;max-width:100%}
.h-l22-warn{border:2px solid var(--ink,#111);background:#fff3c4;color:#111;padding:12px;font-weight:700;margin:0 0 14px}
.h-l22-table{border-collapse:collapse;width:100%;table-layout:fixed}
.h-l22-table td,.h-l22-table th{border:2px solid var(--ink,#111);padding:4px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.h-l22-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.h-l22-chip{font:inherit;font-size:13px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;padding:4px 8px;cursor:pointer;border-radius:0;min-width:0;overflow-wrap:anywhere;text-align:left}
.h-l22-chip[aria-pressed="true"]{background:var(--blue,#2a7de1);color:var(--on-blue,#fff);box-shadow:var(--shadow-small,3px 3px 0 #111)}
.h-l22-chip:disabled{opacity:.45;cursor:default}
:root[data-theme="dark"] .h-l22-warn{background:#4a3c00;color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l22-warn{background:#4a3c00;color:#fff}}`;
    const css = () => { H().injectCss(); ext.L21t?.injectCss?.(); if (document.getElementById('h-l22-css')) return; const st = document.createElement('style'); st.id = 'h-l22-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const X = ext.L22 = {css, N, esc, i18n};
    X.ro = () => H().ro();
    X.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    /** une lecture de lib/tresors_lot22.php */
    X.get = (T, what) => T.api('tresor22', {what});
    /** les réglages de chaque trésor du lot : un seul réglage gardé (« genealogie-tresors-lot22 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot22';
    X.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    X.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    /** une couleur : la place du sélecteur de couleurs de l'app (UI.colorField), posé par X.setup */
    X.colorSlot = (name, label, def) => `<div class="h-l22-colf"><span class="pk-lab">${esc(label)}</span><span data-l22-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    X.color = (form, name, def = '#1f4e9a') => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs, remet les réglages gardés, et les garde à chaque changement */
    X.setup = (form, key) => {
        const saved = X.pref(key), U = window.LCNDA_UI, colors = new Set();
        form.querySelectorAll('[data-l22-color]').forEach(sl => { const n = sl.dataset.l22Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if (sg.querySelector(`[data-v="${window.CSS?.escape ? CSS.escape(String(v)) : String(v)}"]`)) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || el.type === 'file') return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (!el.name || el.type === 'file' || el.type === 'submit' || el.type === 'button') return; o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); X.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l22); form._l22 = setTimeout(save, 400); });
        return saved;
    };
    /** le premier prénom */
    X.first = p => String(p?.first || '').split(/[\s-]/)[0] || '';
    /** les mots comparés sans accents, sans espaces ni tirets */
    X.norm = s => H().fold(s).replace(/[^a-z0-9]/g, '');
    /** un tableau → un fichier CSV (séparateur « ; », pour un tableur) */
    X.csv = rows => new Blob(['﻿' + rows.map(r => r.map(c => `"${String(window.LCNDA_APP?.csvSafe ? window.LCNDA_APP.csvSafe(c ?? '') : (/^[=+\-@\t\r]/.test(String(c ?? '')) ? "'" + (c ?? '') : (c ?? ''))).replace(/"/g, '""')}"`).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
    /** une feuille A4 de cartes : cards = [(x, y) => svg] (w × h mm, cols × rows par page) → [svg] */
    X.sheet = (cards, cols, rows, w, h, gap = 4) => { const pages = [], per = cols * rows, ox = (210 - cols * w - (cols - 1) * gap) / 2, oy = (297 - rows * h - (rows - 1) * gap) / 2;
        for (let i = 0; i < cards.length; i += per) pages.push(H().a4(cards.slice(i, i + per).map((c, k) => c(H().r(ox + (k % cols) * (w + gap)), H().r(oy + Math.floor(k / cols) * (h + gap)))).join(''))); return pages; };

    /* ═════════ 🔐 1. L'escape game de la famille ═════════ */
    /** les énigmes tirées de l'arbre (dates, lieux, prénoms) : [{q, a, num, hint, wrong: [fausses réponses]}] */
    X.riddles = (T, tr, seed, n) => {
        const R = T.rng(seed), pool = H().play ? tr.people.filter(H().play) : [], used = new Set(), out = [];
        const places = [...new Set(pool.map(p => T.place(tr, p.bplace)).filter(Boolean))], firsts = [...new Set(pool.map(X.first).filter(Boolean))];
        const pick = (l, k) => { const o = l.filter(x => X.norm(x) !== X.norm(k)); return [0, 1, 2].map(() => o[Math.floor(R() * o.length)]).filter(Boolean); };
        const gens = [
            p => (p.by ? {q: T.g(p, 'En quelle année est né {name} ?', 'En quelle année est née {name} ?', {name: T.name(p)}), a: String(p.by), num: true, hint: i18n('Entre {a} et {b}.', {a: String(Math.floor(p.by / 10) * 10), b: String(Math.floor(p.by / 10) * 10 + 9)}), wrong: [p.by + 1, p.by - 10, p.by + 20].map(String)} : null),
            p => { const pl = T.place(tr, p.bplace); return pl ? {q: T.g(p, 'Dans quelle commune est né {name}{when} ?', 'Dans quelle commune est née {name}{when} ?', {name: T.name(p), when: p.by ? ' ' + T.on(p.bd, p.by) : ''}), a: pl.split(',')[0].trim(), hint: i18n('Elle commence par « {l} » et a {n} lettres.', {l: pl[0].toUpperCase(), n: String(X.norm(pl.split(',')[0]).length)}), wrong: pick(places, pl)} : null; },
            p => { const m = tr.byId.get(p.mother); return H().play(m) && X.first(m) ? {q: i18n('Quel était le prénom de la mère de {name} ?', {name: T.name(p)}), a: X.first(m), hint: i18n('Il commence par « {l} ».', {l: X.first(m)[0]}), wrong: pick(firsts, X.first(m))} : null; },
            p => { const f = tr.byId.get(p.father); return H().play(f) && X.first(f) ? {q: i18n('Quel était le prénom du père de {name} ?', {name: T.name(p)}), a: X.first(f), hint: i18n('Il commence par « {l} ».', {l: X.first(f)[0]}), wrong: pick(firsts, X.first(f))} : null; },
            p => { const k = [...new Set(tr.kids.get(p.id) || [])].length; return k >= 2 ? {q: i18n('Combien d’enfants a eus {name} ? (un nombre)', {name: T.name(p)}), a: String(k), num: true, hint: i18n('Plus de {n}.', {n: String(k - 1)}), wrong: [k + 1, k - 1, k + 3].filter(x => x > 0).map(String)} : null; },
            p => (p.by && p.dy && p.dy - p.by > 0 ? {q: T.g(p, 'À quel âge est mort {name} ? (un nombre)', 'À quel âge est morte {name} ? (un nombre)', {name: T.name(p)}), a: String(p.dy - p.by), num: true, hint: i18n('Entre {a} et {b} ans.', {a: String(Math.floor((p.dy - p.by) / 10) * 10), b: String(Math.floor((p.dy - p.by) / 10) * 10 + 9)}), wrong: [1, -2, 5].map(d => String(p.dy - p.by + d))} : null),
            p => { const fa = (tr.fams.get(p.id) || []).find(f => f.my && H().play(tr.byId.get(f.a === p.id ? f.b : f.a))); if (!fa) return null; const o = tr.byId.get(fa.a === p.id ? fa.b : fa.a);
                return {q: i18n('En quelle année {a} et {b} se sont-ils mariés ?', {a: T.name(p), b: T.name(o)}), a: String(fa.my), num: true, hint: i18n('Entre {a} et {b}.', {a: String(Math.floor(fa.my / 10) * 10), b: String(Math.floor(fa.my / 10) * 10 + 9)}), wrong: [fa.my + 2, fa.my - 5, fa.my + 11].map(String)}; },
        ];
        const order = pool.map(p => ({p, r: R()})).sort((a, b) => a.r - b.r).map(x => x.p);
        for (let tries = 0; out.length < n && tries < order.length * 2; tries++) {
            const p = order[tries % order.length]; if (used.has(p.id)) continue;
            const g = gens[Math.floor(R() * gens.length)], r = g(p); if (!r || out.some(x => X.norm(x.a) === X.norm(r.a))) continue;
            used.add(p.id); r.wrong = [...new Set((r.wrong || []).filter(w => w && X.norm(w) !== X.norm(r.a)))].slice(0, 2); out.push(r);
        }
        return out;
    };
    async function renderEscape(host, T) {
        css(); const tr = await T.tree(), fam = (T.start(tr)?.last || '').toUpperCase() || 'MAZAUD';
        host.classList.add('h-l22');
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Des énigmes en chaîne sur les vrais ancêtres : chaque bonne réponse ouvre la suivante. À l’écran, ou à imprimer : chaque carte va dans une enveloppe, et la réponse est le mot écrit sur la prochaine enveloppe.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-esc-form data-lc-nosubmit>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="60" value="${esc(i18n('L’escape game de la famille {name}', {name: fam}))}"></label>
                <label>${esc(i18n('Nombre d’énigmes'))}<input type="number" name="n" min="3" max="10" value="5" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Difficulté'))}</span>${H().seg('level', [['facile', i18n('Facile (indice montré)')], ['normal', i18n('Normal (indice sur demande)')], ['difficile', i18n('Difficile (sans indice)')]], 'normal')}</div>
                <label class="h-l21t-wide">${esc(i18n('Le message du coffre, à la fin'))}<input name="final" maxlength="160" value="${esc(i18n('Bravo ! Le goûter est caché dans le buffet de la salle à manger.'))}"></label>
                <label class="checkbox-line"><input type="checkbox" name="decoys" checked> ${esc(i18n('Des fausses enveloppes (à imprimer)'))}</label>
                ${X.colorSlot('ink', i18n('La couleur des cartes'), '#6a1b4d')}<input type="hidden" name="seed" value="${Date.now() % 100000}">
            </form><div data-esc-play></div>`;
        const form = host.querySelector('[data-esc-form]'), play = host.querySelector('[data-esc-play]'); X.setup(form, 'escape');
        let rid = [], solved = 0;
        const opts = () => ({title: form.elements.title.value.trim() || i18n('L’escape game de la famille {name}', {name: fam}), n: Math.max(3, Math.min(10, Number(form.elements.n.value) || 5)), level: H().segVal(form, 'level') || 'normal', final: form.elements.final.value.trim(), seed: Number(form.elements.seed.value) || 1, ink: X.color(form, 'ink', '#6a1b4d')});
        const drawPlay = () => {
            const o = opts();
            if (rid.length < 2) { play.innerHTML = T.empty(i18n('L’arbre ne donne pas encore assez d’énigmes.'), {icon: '🔐', hint: i18n('Il faut des ancêtres disparus avec des dates, des lieux et des parents.')}); return; }
            play.innerHTML = `<h3>🔐 ${esc(o.title)}</h3><ol class="h-l22-steps" data-esc-steps>${rid.map((r, i) => { const st = i < solved ? 'is-done' : i === solved ? 'is-open' : 'is-locked';
                return `<li class="h-l22-step ${st}" data-esc-step="${i}"><b>${i < solved ? '🔓' : '🔒'} ${esc(i18n('Énigme {i} sur {n}', {i: String(i + 1), n: String(rid.length)}))}</b>
                ${i <= solved ? `<p>${esc(r.q)}</p>` : `<p class="h-l21-note">${esc(i18n('Résous l’énigme d’avant pour l’ouvrir.'))}</p>`}
                ${i < solved ? `<p class="h-l21t-ok">✓ ${esc(r.a)}</p>` : ''}
                ${i === solved ? `${o.level === 'facile' ? `<p class="h-l21-note">💡 ${esc(r.hint)}</p>` : ''}<form data-esc-answer><label>${esc(i18n('Ta réponse'))}<input name="a" autocomplete="off" ${r.num ? 'inputmode="numeric"' : ''}></label><button class="button" type="submit">${esc(i18n('🔓 Ouvrir'))}</button>${o.level === 'normal' ? `<button class="button secondary" type="button" data-esc-hint>${esc(i18n('💡 Un indice'))}</button>` : ''}</form><p data-esc-msg aria-live="polite"></p>` : ''}</li>`; }).join('')}
                ${solved >= rid.length ? `<li class="h-l22-step is-open" data-esc-win><b>🔓 ${esc(i18n('Le coffre est ouvert !'))}</b><p class="h-l21-big">${esc(o.final || i18n('Bravo !'))}</p></li>` : ''}</ol>`;
            play.querySelector('[data-esc-answer] input')?.focus({preventScroll: true});
        };
        const build = () => { rid = X.riddles(T, tr, opts().seed, opts().n); solved = 0; drawPlay(); };
        play.addEventListener('submit', e => { const f = e.target.closest('[data-esc-answer]'); if (!f) return; e.preventDefault(); const r = rid[solved], v = f.elements.a.value, msg = play.querySelector('[data-esc-msg]');
            if (!v.trim()) return T.fail(f.elements.a, i18n('Écris ta réponse.'));
            if (X.norm(v) === X.norm(r.a)) { solved++; drawPlay(); T.toast(solved >= rid.length ? i18n('🔓 Le coffre est ouvert !') : i18n('Bonne réponse : l’énigme suivante est ouverte.'), 'success'); }
            else { msg.className = 'h-l21t-ko'; msg.textContent = i18n('Ce n’est pas ça : le cadenas reste fermé.'); f.elements.a.select(); } });
        play.addEventListener('click', e => { if (!e.target.closest('[data-esc-hint]')) return; const msg = play.querySelector('[data-esc-msg]'); msg.className = 'h-l21-note'; msg.textContent = '💡 ' + rid[solved].hint; });
        form.addEventListener('change', e => { if (e.target.name === 'n') build(); else drawPlay(); });
        form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(drawPlay, 0); });
        const pages = () => { const o = opts(), r = H().r, wrap = H().wrap, x = H().x, cards = [];
            const card = (label, lines, foot, kind = 'q') => (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="95" height="88" fill="#fff" stroke="${o.ink}" stroke-width="0.8"/><rect x="${cx}" y="${cy}" width="95" height="14" fill="${kind === 'decoy' ? '#666' : o.ink}"/>
                <text x="${r(cx + 47.5)}" y="${r(cy + 9.3)}" text-anchor="middle" font-size="4.4" font-weight="700" fill="#fff">${x(label)}</text>${H().lines(r(cx + 6), r(cy + 24), lines, kind === 'win' ? 5.2 : 4.3, 1.35, `fill="#111"${kind === 'win' ? ' font-weight="700"' : ''}`)}
                <text x="${r(cx + 47.5)}" y="${r(cy + 83)}" text-anchor="middle" font-size="3" fill="#555">${x(foot)}</text></g>`;
            const env = i => (i === 0 ? i18n('ENVELOPPE DE DÉPART') : i18n('ENVELOPPE « {w} »', {w: rid[i - 1].a.toUpperCase()}));
            rid.forEach((q, i) => cards.push(card(env(i), [...wrap(q.q, 40), '', ...(o.level === 'facile' ? wrap('💡 ' + q.hint, 42) : [])], i18n('Énigme {i} sur {n} · la réponse est écrite sur la prochaine enveloppe', {i: String(i + 1), n: String(rid.length)}))));
            cards.push(card(env(rid.length), ['🔓 ' + i18n('Le coffre est ouvert !'), '', ...wrap(o.final || i18n('Bravo !'), 34)], o.title, 'win'));
            if (form.elements.decoys.checked) rid.forEach(q => q.wrong.forEach(w => cards.push(card(i18n('ENVELOPPE « {w} »', {w: String(w).toUpperCase()}), wrap(i18n('Raté ! Ce n’est pas la bonne réponse. Remets cette carte dans son enveloppe et relis l’énigme.'), 40), o.title, 'decoy'))));
            const order = [cards[0], ...cards.slice(1).map((c, i) => ({c, k: T.rng(o.seed + 3 + i)()})).sort((a, b) => a.k - b.k).map(z => z.c)];
            const master = H().a4(`<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700">${x(o.title)}</text><text x="105" y="30" text-anchor="middle" font-size="4" fill="#555">${x(i18n('La feuille du maître du jeu (à ne pas montrer)'))}</text>
                ${H().lines(18, 42, wrap(i18n('Découpe les cartes, glisse chacune dans une enveloppe et recopie dessus le mot en haut de la carte. Les joueurs ouvrent l’enveloppe de départ ; chaque réponse est le mot écrit sur l’enveloppe suivante.'), 82), 4, 1.4)}
                ${rid.map((q, i) => `<text x="18" y="${70 + i * 15}" font-size="4.2" font-weight="700">${x(`${i + 1}. ${env(i)}`)}</text><text x="24" y="${76 + i * 15}" font-size="3.8">${x(H().wrap(q.q, 70)[0])}${H().wrap(q.q, 70).length > 1 ? '…' : ''}</text><text x="192" y="${76 + i * 15}" text-anchor="end" font-size="3.8" font-weight="700">${x('→ ' + q.a)}</text>`).join('')}`);
            return [master, ...X.sheet(order, 2, 3, 95, 88)]; };
        T.actions(host, {primary: {label: i18n('🎲 D’autres énigmes'), attrs: 'data-esc-new', run: () => { form.elements.seed.value = String(Date.now() % 100000); form.dispatchEvent(new Event('change')); build(); }},
            print: {attrs: 'data-l21-print', title: i18n('Les cartes à mettre dans les enveloppes et la feuille du maître du jeu'), run: () => { if (rid.length) H().print(opts().title, pages()); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: 'escape-game.svg', make: async () => (rid.length ? pages()[1] : null), media: false}]});
        build();
    }
    F.push({key: 'escape-game', group: 'jouer', icon: '🔐', title: 'L’escape game de la famille', desc: 'Des énigmes en chaîne tirées de l’arbre (dates, lieux, prénoms) : chaque bonne réponse ouvre la suivante. À jouer à l’écran ou à imprimer en enveloppes.', render: renderEscape});
    ext.tresorRelated['escape-game'] = [[i18n('🗝️ La chasse au trésor'), () => ext.tresors.open('chasse')]];

    /* ═════════ 🔖 2. Le marque-page de la famille ═════════ */
    async function renderBookmark(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), people = tr.people.filter(H().safe), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Pas encore d’ancêtre disparu à mettre sur le marque-page.'), {icon: '🔖'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une bande à découper (5 × 19 cm), trois par feuille : une lignée de père en père ou de mère en mère, avec les portraits et les dates. Seulement des ancêtres disparus.'))}</p>`,
            controls: `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, people, st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('La lignée'))}</span>${H().seg('line', [['pat', i18n('De père en père')], ['mat', i18n('De mère en mère')], ['mix', i18n('Les deux, en alternance')]], 'pat')}</div>
                <label>${esc(i18n('Générations'))}<input type="number" name="gens" min="2" max="6" value="5" style="width:5em"></label>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="34" value="${esc(i18n('La lignée {name}', {name: (st.last || '').toUpperCase()}))}"></label>
                ${X.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}
                <label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Les portraits'))}</label><label class="checkbox-line"><input type="checkbox" name="hole" checked> ${esc(i18n('Le trou pour le ruban'))}</label>`,
            draw: form => {
                const p0 = tr.byId.get(Number(form.elements.who.value)) || st, line = H().segVal(form, 'line') || 'pat', gens = Math.max(2, Math.min(6, Number(form.elements.gens.value) || 5)), ink = X.color(form, 'ink'), r = H().r, x = H().x;
                const chain = [p0]; for (let g = 1; g < gens; g++) { const cur = chain[chain.length - 1], k = line === 'mix' ? (g % 2 ? 'father' : 'mother') : line === 'mat' ? 'mother' : 'father', nx = tr.byId.get(cur[k]); if (!H().safe(nx)) break; chain.push(nx); }
                const title = form.elements.title.value.trim(), faces = form.elements.faces.checked, step = Math.min(34, 150 / chain.length);
                const strip = ox => { let s = `<rect x="${ox}" y="40" width="52" height="190" fill="#fff" stroke="${ink}" stroke-width="0.8"/><rect x="${r(ox + 2.5)}" y="42.5" width="47" height="185" fill="none" stroke="${ink}" stroke-width="0.3"/>`;
                    if (form.elements.hole.checked) s += `<circle cx="${r(ox + 26)}" cy="47" r="2" fill="none" stroke="#888" stroke-width="0.3"/>`;
                    s += `<text x="${r(ox + 26)}" y="56" text-anchor="middle" font-size="4.4" font-weight="700" fill="${ink}">${x(title)}</text>`;
                    chain.forEach((p, i) => { const y = 62 + i * step, fh = Math.min(step - 9, 20);
                        if (faces && fh > 8) s += H().face(T, p, r(ox + 5), r(y), r(fh * 0.8), r(fh));
                        const tx = faces && fh > 8 ? ox + 7 + fh * 0.8 : ox + 5, w = faces && fh > 8 ? 40 - fh * 0.8 : 42;
                        s += H().lines(r(tx), r(y + 4), H().wrap(T.name(p), Math.max(8, Math.floor(w / 1.9))).slice(0, 2), 3.3, 1.2, 'font-weight="700" fill="#111"') + `<text x="${r(tx)}" y="${r(y + 12)}" font-size="2.9" fill="#555">${x(T.life(p))}</text>`;
                        if (i < chain.length - 1) s += `<text x="${r(ox + 26)}" y="${r(y + step - 1.5)}" text-anchor="middle" font-size="3.2" fill="${ink}">▲</text>`; });
                    s += `<text x="${r(ox + 26)}" y="224" text-anchor="middle" font-size="2.8" fill="${ink}" font-style="italic">${x(T.and([X.first(chain[0]), X.first(chain[chain.length - 1])].filter(Boolean)))}</text>`;
                    return s; };
                return {pages: [H().a4([22, 79, 136].map(strip).join('') + `<text x="105" y="270" text-anchor="middle" font-size="3" fill="#777">${x(i18n('Découpe le long des bords, plastifie, et passe un ruban dans le trou.'))}</text>`)], title: title || i18n('Le marque-page de la famille'), name: 'marque-page'};
            }});
        X.setup(c.form, 'marque-page');
    }
    F.push({key: 'marque-page', group: 'creer', icon: '🔖', title: 'Le marque-page de la famille', desc: 'Une bande à imprimer et à découper : une lignée de père en père ou de mère en mère, avec les portraits et les dates.', render: renderBookmark});

    /* ═════════ 🏷 4. Les surnoms de la famille ═════════ */
    const NICK_SRC = {variant: N('Autre nom sur la fiche'), dit: N('Nom « dit »'), memory: N('Mémoire familiale'), event: N('Événement « Surnom »')};
    async function renderNicknames(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), people = tr.people.filter(H().safe);
        const draw = async () => {
            const rows = ((await X.get(T, 'nicknames').catch(() => null))?.rows || []).filter(r => H().safe(tr.byId.get(r.pid)));
            const by = new Map(); rows.forEach(r => { if (!by.has(r.pid)) by.set(r.pid, []); by.get(r.pid).push(r); });
            const gens = Math.max(2, Math.min(4, Number(X.pref('surnoms').gens) || 3)), st = H().startSafe(T, tr);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les surnoms déjà notés sur les fiches (autres noms de sorte « surnom », noms « dit », Mémoire familiale, événement « Surnom ») et ceux que tu ajoutes ici : ils vont dans les autres noms de la fiche. Seulement les personnes disparues.'))}</p>
                ${X.ro() ? '' : `<form class="h-l21-panel h-l21-form h-tr-noprint" data-nick-form><label>${esc(i18n('Qui'))}<select name="person" required><option value="">${esc(i18n('(personne)'))}</option>${H().personOptions(T, people, null)}</select></label>
                    <label>${esc(i18n('Le surnom'))}<input name="nick" maxlength="80" required placeholder="${esc(i18n('Le Grand Jeannot'))}"></label><label class="h-l21t-wide">${esc(i18n('D’où vient ce surnom ?'))}<textarea name="origin" rows="2" maxlength="600" placeholder="${esc(i18n('Il était le plus grand du village…'))}"></textarea></label><button class="button" type="submit">${esc(i18n('＋ Ajouter le surnom'))}</button></form>`}
                <div data-nick-out>${rows.length ? `<div class="h-l21-panel"><div class="h-l22-row"><h3 style="margin:0">${esc(i18n('L’arbre des surnoms'))}</h3><span class="h-tr-noprint">${H().seg('gens', [['2', i18n('2 générations')], ['3', i18n('3 générations')], ['4', i18n('4 générations')]], String(gens))}</span></div><div class="h-l22-svg" data-nick-tree>${st ? treeSvg(T, tr, st, gens, by) : ''}</div></div>
                    <div class="h-l22-cards" data-nick-list>${[...by].sort((a, b) => (tr.byId.get(a[0]).by || 9999) - (tr.byId.get(b[0]).by || 9999)).map(([pid, l]) => { const p = tr.byId.get(pid);
                        return `<div class="h-l22-card"><h4>${esc(T.name(p))} <small class="h-tr-muted">${esc(T.life(p))}</small></h4>${l.map(r => `<p style="margin:4px 0"><b style="font-size:1.15em">« ${esc(r.nick)} »</b> <span class="h-l22-tag">${esc(i18n(NICK_SRC[r.src] || r.src))}</span>${r.origin ? `<br><small>${esc(r.origin)}</small>` : ''}${r.can_delete && !X.ro() ? ` <button type="button" class="h-tr-link h-tr-noprint" data-nick-del="${r.id}" data-nick-name="${esc(r.nick)}">${esc(i18n('Supprimer'))}</button>` : ''}</p>`).join('')}</div>`; }).join('')}</div>`
                : T.empty(i18n('Aucun surnom pour l’instant'), {icon: '🏷', hint: i18n('« Le Grand Jeannot », « la Mère Lacombe », « Toinou »… ajoute ceux dont tu te souviens.')})}</div>`;
            const out = host.querySelector('[data-nick-out]');
            T.actions(host, {print: rows.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les surnoms de la famille'), out, '.h-l22-cards{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.h-l22-card{border:1px solid #999;padding:3mm;break-inside:avoid}.h-l22-svg svg{width:100%;height:auto}.h-l22-tag{font-size:8pt;color:#555}')} : null,
                exports: rows.length ? [{icon: '⤓', label: i18n('L’arbre des surnoms (SVG)'), name: 'arbre-des-surnoms.svg', make: async () => { const s = out.querySelector('[data-nick-tree] svg'); return H().inline(s ? new XMLSerializer().serializeToString(s) : ''); }, media: false},
                    {icon: '📊', label: i18n('Tableau (CSV)'), name: 'surnoms.csv', make: () => X.csv([[i18n('Personne'), i18n('Le surnom'), i18n('D’où vient ce surnom ?')], ...rows.map(r => [T.name(tr.byId.get(r.pid)), r.nick, r.origin])])}] : []});
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-nick-form]'); if (!f) return; e.preventDefault(); const el = f.elements;
            if (!el.person.value) return T.fail(el.person, i18n('Choisis la personne.')); if (!el.nick.value.trim()) return T.fail(el.nick, i18n('Écris le surnom.'));
            try { await T.post('tresor22_write', {op: 'nick_add', person_id: Number(el.person.value), nick: el.nick.value.trim(), origin: el.origin.value.trim()}); } catch (err) { return T.toast(err.message || String(err), 'error'); }
            window.dispatchEvent(new Event('lcnda:data-changed')); T.toast(i18n('Surnom ajouté aux autres noms de la fiche.'), 'success'); await draw(); });
        host.addEventListener('click', async e => {
            const g = e.target.closest('[data-seg="gens"] [data-v]'); if (g) { X.setPref('surnoms', {gens: g.dataset.v}); await draw(); return; }
            const d = e.target.closest('[data-nick-del]'); if (!d) return;
            const r = await T.post('tresor22_write', {op: 'nick_delete', id: Number(d.dataset.nickDel)}).catch(err => { T.toast(err.message, 'error'); return null; }); if (!r) return; const undo = r.undo || r.result?.undo;
            await draw(); const msg = i18n('« {title} » supprimé.', {title: d.dataset.nickName});
            if (undo && A().undoToast) A().undoToast(msg, {undo: async () => { await T.post('tresor22_write', {op: 'restore', undo}); await draw(); }}); else T.toast(msg); });
        await draw();
    }
    /** un arbre des ancêtres (gens générations) en boîtes, le surnom sous le nom */
    function treeSvg(T, tr, root, gens, by) {
        const W = 900, rowH = 74, Hh = gens * rowH + 20, x = H().x, rows = [];
        for (let g = 0; g < gens; g++) rows.push(Array.from({length: 2 ** g}, () => null));
        rows[0][0] = root; for (let g = 1; g < gens; g++) rows[g - 1].forEach((p, i) => { if (!p) return; const f = tr.byId.get(p.father), m = tr.byId.get(p.mother); rows[g][2 * i] = H().safe(f) ? f : null; rows[g][2 * i + 1] = H().safe(m) ? m : null; });
        let s = '';
        rows.forEach((l, g) => { const n = l.length, w = W / n, y = Hh - 10 - (g + 1) * rowH + 10; l.forEach((p, i) => { if (!p) return; const cx = w * i + w / 2, bw = Math.min(w - 8, 210), nk = (by.get(p.id) || [])[0];
            if (g) { const py = y + rowH, pcx = (W / (n / 2)) * Math.floor(i / 2) + W / n; s += `<line x1="${H().r(cx)}" y1="${y + 56}" x2="${H().r(pcx)}" y2="${py}" stroke="#888" stroke-width="1.5"/>`; }
            const fs = Math.max(9, Math.min(14, bw / 12));
            s += `<rect x="${H().r(cx - bw / 2)}" y="${y}" width="${H().r(bw)}" height="56" fill="${nk ? '#fff6d8' : '#fff'}" stroke="#111" stroke-width="2"/><text x="${H().r(cx)}" y="${y + 20}" text-anchor="middle" font-size="${H().r(fs)}" font-weight="700">${x(Q1(T.name(p), Math.floor(bw / (fs * 0.55))))}</text>
                <text x="${H().r(cx)}" y="${y + 35}" text-anchor="middle" font-size="${H().r(fs * 0.8)}" fill="#555">${x(T.life(p))}</text>${nk ? `<text x="${H().r(cx)}" y="${y + 50}" text-anchor="middle" font-size="${H().r(fs)}" font-style="italic" fill="#b3261e">${x(Q1('« ' + nk.nick + ' »', Math.floor(bw / (fs * 0.5))))}</text>` : ''}`; }); });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" font-family="Georgia,serif" role="img" aria-label="${esc(i18n('L’arbre des surnoms'))}"><rect width="${W}" height="${Hh}" fill="#fff"/>${s}</svg>`;
    }
    const Q1 = (t, max) => (String(t).length > max ? String(t).slice(0, Math.max(3, max - 1)) + '…' : String(t));
    F.push({key: 'surnoms', group: 'memoire', icon: '🏷', title: 'Les surnoms de la famille', desc: 'Qui était appelé comment, et pourquoi : les surnoms des fiches et ceux qu’on ajoute, et l’arbre avec les surnoms.', render: renderNicknames});

    /* ═════════ 👯 5. Jumeaux, homonymes et prénoms en double ═════════ */
    X.doubles = (T, tr) => {
        const pp = tr.people.filter(H().safe), out = [], key = p => `${X.norm(X.first(p))}|${X.norm(p.last)}`;
        const sib = (a, b) => (a.father && a.father === b.father) || (a.mother && a.mother === b.mother);
        const seenTw = new Set();
        pp.forEach(a => { if (!a.bd || seenTw.has(a.id)) return; const tw = pp.filter(b => b.id !== a.id && b.bd === a.bd && sib(a, b)); if (!tw.length) return; [a, ...tw].forEach(z => seenTw.add(z.id)); out.push({kind: 'twins', people: [a, ...tw]}); });
        const groups = new Map(); pp.forEach(p => { if (!X.first(p) || !p.last) return; const k = key(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
        groups.forEach(l => { if (l.length < 2) return; l.sort((a, b) => (a.by || 9999) - (b.by || 9999));
            const reused = l.some((a, i) => l.some((b, j) => j > i && sib(a, b) && a.dy && b.by && b.by >= a.dy - 1));
            out.push({kind: reused ? 'reused' : 'same', people: l}); });
        return out;
    };
    /** ce qui lie deux homonymes : parent, grand-parent, frère ou sœur */
    X.link = (T, tr, a, b) => {
        if (b.father === a.id || b.mother === a.id) return T.g(a, '{a} est le père de {b}.', '{a} est la mère de {b}.', {a: T.name(a), b: T.name(b)});
        const up = T.ancestors(tr, b.id, 6).find(x => x.id === a.id); if (up) return i18n('{a} est un ancêtre de {b} ({n} générations au-dessus).', {a: T.name(a), b: T.name(b), n: String(up.gen)});
        if ((a.father && a.father === b.father) || (a.mother && a.mother === b.mother)) return i18n('{a} et {b} sont frère ou sœur.', {a: T.name(a), b: T.name(b)});
        return i18n('{a} et {b} ne sont pas parents en ligne directe.', {a: T.name(a), b: T.name(b)});
    };
    async function renderDoubles(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), all = X.doubles(T, tr);
        const KIND = {twins: ['👯', N('Jumeaux')], same: ['🪞', N('Homonymes')], reused: ['🔁', N('Prénom repris après un décès')]};
        const cur = () => X.pref('homonymes').kind || 'all';
        const life = (l, w = 760) => { const y0 = Math.floor(Math.min(...l.map(p => p.by || p.dy || 9999)) / 10) * 10, y1 = Math.ceil(Math.max(...l.map(p => p.dy || p.by || 0)) / 10) * 10 + 10;
            if (!(y1 > y0) || y0 > 3000) return ''; const L = 10, sx = (w - 20) / (y1 - y0), Hh = 30 + l.length * 34, x = H().x;
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Hh}" font-family="system-ui,sans-serif" role="img" aria-label="${esc(i18n('Leurs vies côte à côte'))}"><rect width="${w}" height="${Hh}" fill="#fff"/>
                <text x="${L}" y="14" font-size="11" fill="#777">${y0}</text><text x="${w - 10}" y="14" font-size="11" fill="#777" text-anchor="end">${y1}</text>
                ${l.map((p, i) => { const a = p.by || p.dy || y0, b = p.dy || p.by || y0, y = 24 + i * 34, col = ['#1f4e9a', '#b3261e', '#1e6b3a', '#a87b12', '#6a1b4d'][i % 5], par = [tr.byId.get(p.father), tr.byId.get(p.mother)].filter(H().safe).map(X.first);
                    return `<rect x="${H().r(L + (a - y0) * sx)}" y="${y}" width="${H().r(Math.max(6, (b - a) * sx))}" height="12" fill="${col}" stroke="#111"/><text x="${L}" y="${y + 26}" font-size="11.5" fill="#111">${x(`${i + 1}. ${T.life(p)}${p.bplace ? ' · ' + T.at(T.place(tr, p.bplace)) : ''}${par.length ? ' · ' + i18n('enfant de {list}', {list: T.and(par)}) : ''}`)}</text>`; }).join('')}</svg>`; };
        const draw = () => {
            const k = cur(), list = all.filter(g => k === 'all' || g.kind === k), cnt = kk => all.filter(g => g.kind === kk).length;
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les jumeaux (nés le même jour, des mêmes parents), les homonymes (même prénom, même nom) et les prénoms repris après la mort d’un enfant : avec leurs vies côte à côte pour ne plus les confondre.'))}</p>
                <div class="h-l21-panel h-tr-noprint">${H().seg('kind', [['all', i18n('Tous ({n})', {n: String(all.length)})], ...Object.entries(KIND).map(([kk, [ic, l]]) => [kk, `${ic} ${i18n(l)} (${cnt(kk)})`])], k)}</div>
                <div data-dbl-out>${list.length ? `<div class="h-l22-cards" style="grid-template-columns:minmax(0,1fr)">${list.map(g => { const [ic, l] = KIND[g.kind], pts = g.people.map(p => tr.places[p.bplace]).filter(pl => pl && Number.isFinite(pl.lat));
                    return `<div class="h-l22-card" data-dbl="${g.kind}"><h4>${ic} ${esc(T.and(g.people.map(p => T.name(p))))} <span class="h-l22-tag">${esc(i18n(l))}</span></h4>
                        ${g.people.length > 1 && g.kind !== 'twins' ? `<p style="margin:4px 0">${esc(X.link(T, tr, g.people[0], g.people[1]))}</p>` : ''}${g.kind === 'twins' ? `<p style="margin:4px 0">${esc(i18n('Nés le même jour : {date}.', {date: T.dateFr(g.people[0].bd)}))}</p>` : ''}
                        <div class="h-l22-svg">${life(g.people)}</div>${new Set(pts.map(pl => pl.name)).size > 1 ? `<div class="h-l22-svg">${H().mapSvg(g.people.filter(p => tr.places[p.bplace] && Number.isFinite(tr.places[p.bplace].lat)).map((p, i) => ({lat: tr.places[p.bplace].lat, lng: tr.places[p.bplace].lng, label: `${i + 1}. ${X.first(p)} (${p.by || '?'})`})), {w: 600, h: 260})}</div>` : ''}</div>`; }).join('')}</div>`
                    : T.empty(i18n('Rien de ce genre dans l’arbre'), {icon: '👯', hint: i18n('Ni jumeaux, ni homonymes parmi les ancêtres disparus.')})}</div>`;
            const out = host.querySelector('[data-dbl-out]');
            T.actions(host, {print: list.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Jumeaux, homonymes et prénoms en double'), out, '.h-l22-card{border:1px solid #999;padding:3mm;margin:0 0 4mm;break-inside:avoid}.h-l22-svg svg{width:100%;height:auto;max-height:70mm}.h-l22-tag{font-size:8pt;color:#555}')} : null,
                exports: list.length ? [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'homonymes.csv', make: () => X.csv([[i18n('Sorte'), i18n('Personne'), i18n('Naissance'), i18n('Décès'), i18n('Lieu')], ...list.flatMap(g => g.people.map(p => [i18n(KIND[g.kind][1]), T.name(p), p.by || '', p.dy || '', T.place(tr, p.bplace)]))])}] : []});
        };
        host.addEventListener('click', e => { const b = e.target.closest('[data-seg="kind"] [data-v]'); if (!b) return; X.setPref('homonymes', {kind: b.dataset.v}); draw(); });
        draw();
    }
    F.push({key: 'homonymes', group: 'decouvrir', icon: '👯', title: 'Jumeaux, homonymes et prénoms en double', desc: 'Qui portait le même nom que qui : les jumeaux, les homonymes, les prénoms repris, avec leurs vies côte à côte et une petite carte pour les distinguer.', render: renderDoubles});
    ext.tresorRelated.homonymes = [[i18n('🔁 Les prénoms qui sautent une génération'), () => ext.tresors.open('prenoms-sauts')]];

    /* ═════════ 🎂 12. Le gâteau-arbre de la cousinade ═════════ */
    async function renderCake(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), st = T.start(tr);
        const anc = st ? T.ancestors(tr, st.id, 6).map(a => tr.byId.get(a.id)).filter(p => H().safe(p) && (tr.kids.get(p.id) || []).length) : [];
        const roots = anc.length ? anc : tr.people.filter(p => H().safe(p) && (tr.kids.get(p.id) || []).length);
        if (!roots.length) { host.innerHTML = T.empty(i18n('Il faut un ancêtre disparu avec des enfants pour dessiner les branches.'), {icon: '🎂'}); return; }
        const def = anc.find(p => T.ancestors(tr, st.id, 6).find(a => a.id === p.id)?.gen === 2) || roots[0], kiosk = X.kiosk();
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un gabarit à la taille réelle du gâteau : le tronc, une branche par enfant de l’ancêtre, et les prénoms de chaque branche sur les feuilles. À poser sur le gâteau comme pochoir, ou à recopier au glaçage. Imprime à 100 % (taille réelle).'))}</p>`,
            controls: `<label>${esc(i18n('La racine de l’arbre'))}<select name="root">${H().personOptions(T, roots, def.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le gâteau'))}</span>${H().seg('shape', [['r18', i18n('Rond, 18 cm')], ['r20', i18n('Rond, 20 cm')], ['r24', i18n('Rond, 24 cm (paysage)')], ['rect', i18n('Rectangle, 25 × 18 cm')]], 'r20')}</div>
                <div><span class="pk-lab">${esc(i18n('Le dessin'))}</span>${H().seg('mode', [['color', i18n('En couleur')], ['stencil', i18n('Pochoir (traits seulement)')]], 'color')}</div>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="30" value="${esc(i18n('Cousinade {name}', {name: (def.last || '').toUpperCase()}))}"></label>
                <label>${esc(i18n('Générations sous la racine'))}<input type="number" name="gens" min="1" max="5" value="3" style="width:5em"></label>
                ${X.colorSlot('leaf', i18n('Les feuilles'), '#1e6b3a')}${X.colorSlot('trunk', i18n('Le tronc'), '#6d4c41')}
                ${kiosk ? '' : `<label class="checkbox-line"><input type="checkbox" name="living" checked> ${esc(i18n('Les cousins d’aujourd’hui (prénom seulement)'))}</label>`}`,
            draw: form => {
                const root = tr.byId.get(Number(form.elements.root.value)) || def, sh = H().segVal(form, 'shape') || 'r20', stencil = H().segVal(form, 'mode') === 'stencil', gens = Math.max(1, Math.min(5, Number(form.elements.gens.value) || 3));
                const living = !kiosk && !!form.elements.living?.checked, leaf = X.color(form, 'leaf', '#1e6b3a'), trunk = X.color(form, 'trunk', '#6d4c41'), r = H().r, x = H().x;
                const land = sh === 'r24' || sh === 'rect', W = land ? 297 : 210, Hh = land ? 210 : 297, cx = W / 2, cy = Hh / 2 + 4;
                const R = sh === 'r18' ? 90 : sh === 'r20' ? 100 : sh === 'r24' ? 120 : 0, rw = 250, rh = 180;
                const ok = p => p && !p.priv && (!(p.living || p.sh) || living); // vivant déclaré ou probable : le prénom seulement (et pas en consultation)
                const nm = p => X.first(p) || '…';
                const spouse = (tr.fams.get(root.id) || []).map(f => tr.byId.get(f.a === root.id ? f.b : f.a)).find(H().safe);
                const kids = [...new Set(tr.kids.get(root.id) || [])].map(k => tr.byId.get(k)).filter(ok).sort((a, b) => (a.by || 0) - (b.by || 0));
                const down = (p, g) => (g <= 0 ? [] : [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(ok).flatMap(k => [k, ...down(k, g - 1)]));
                const top = cy - (R || rh / 2) + 12, base = R ? cy + R - 14 : cy + rh / 2 - 12, span = R ? R * 0.78 : rw / 2 - 18;
                let s = R ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${stencil ? 'none' : '#fffaf2'}" stroke="#111" stroke-width="0.6" stroke-dasharray="2 1.2"/>` : `<rect x="${r(cx - rw / 2)}" y="${r(cy - rh / 2)}" width="${rw}" height="${rh}" fill="${stencil ? 'none' : '#fffaf2'}" stroke="#111" stroke-width="0.6" stroke-dasharray="2 1.2"/>`;
                const tTop = cy + (base - cy) * 0.15;
                s += `<path d="M${r(cx - 7)},${r(base)} Q${r(cx - 3)},${r((base + tTop) / 2)} ${r(cx - 2)},${r(tTop)} L${r(cx + 2)},${r(tTop)} Q${r(cx + 3)},${r((base + tTop) / 2)} ${r(cx + 7)},${r(base)} Z" fill="${stencil ? 'none' : trunk}" stroke="${stencil ? '#111' : trunk}" stroke-width="0.5"/>`;
                s += `<text x="${cx}" y="${r(base - 3)}" text-anchor="middle" font-size="4.2" font-weight="700" fill="${stencil ? '#111' : '#fff'}" transform="rotate(-90 ${cx} ${r(base - 3)})">${x(T.and([nm(root), spouse ? nm(spouse) : ''].filter(Boolean)))}</text>`;
                kids.forEach((k, i) => { const a = Math.PI * (1.08 + 0.84 * (kids.length < 2 ? 0.5 : i / (kids.length - 1))), ex = cx + Math.cos(a) * span, ey = tTop + Math.sin(a) * (tTop - top) * 1.0, mx = (cx + ex) / 2, my = (tTop + ey) / 2 - 6;
                    s += `<path d="M${cx},${r(tTop)} Q${r(mx)},${r(my)} ${r(ex)},${r(ey)}" fill="none" stroke="${stencil ? '#111' : trunk}" stroke-width="${stencil ? 0.6 : 2.4}" stroke-linecap="round"/>`;
                    const names = down(k, gens - 1).map(nm), shown = names.slice(0, 10), more = names.length - shown.length;
                    shown.forEach((n, j) => { const t = (j + 1) / (shown.length + 1), px = cx + (ex - cx) * (0.35 + t * 0.6) + (j % 2 ? 7 : -7), py = tTop + (ey - tTop) * (0.35 + t * 0.6) - (j % 2 ? 4 : -2);
                        s += `<ellipse cx="${r(px)}" cy="${r(py)}" rx="${r(Math.max(6, n.length * 1.15))}" ry="3.6" fill="${stencil ? 'none' : leaf}" stroke="${stencil ? '#111' : leaf}" stroke-width="0.4"/><text x="${r(px)}" y="${r(py + 1.1)}" text-anchor="middle" font-size="3.1" fill="${stencil ? '#111' : '#fff'}">${x(n)}</text>`; });
                    if (more > 0) s += `<text x="${r(ex)}" y="${r(ey + 9)}" text-anchor="middle" font-size="3" fill="#555">${x(i18n('+ {n} autres', {n: String(more)}))}</text>`;
                    s += `<circle cx="${r(ex)}" cy="${r(ey)}" r="5.5" fill="${stencil ? 'none' : leaf}" stroke="${stencil ? '#111' : '#fff'}" stroke-width="0.6"/><text x="${r(ex)}" y="${r(ey - 7)}" text-anchor="middle" font-size="4" font-weight="700" fill="#111">${x(nm(k))}</text>`; });
                const title = form.elements.title.value.trim();
                if (title) s += `<text x="${cx}" y="${r(R ? cy + R * 0.86 : cy + rh / 2 - 4)}" text-anchor="middle" font-size="5" font-weight="700" fill="#111" font-style="italic">${x(title)}</text>`;
                s += `<text x="${W / 2}" y="${Hh - 5}" text-anchor="middle" font-size="3" fill="#777">${x(i18n('Taille réelle : {size}. Imprime à 100 %, sans « ajuster à la page ».', {size: R ? i18n('{n} cm de diamètre', {n: String(R / 5)}) : '25 × 18 cm'}))}</text>`;
                if (!kids.length) return {empty: T.empty(i18n('Pas d’enfant à montrer sous cette racine.'), {icon: '🎂'})};
                return {pages: [H().a4(s, land)], land, title: title || i18n('Le gâteau-arbre'), name: 'gateau-arbre'};
            }});
        X.setup(c.form, 'gateau-arbre');
    }
    F.push({key: 'gateau-arbre', group: 'creer', icon: '🎂', title: 'Le gâteau-arbre de la cousinade', desc: 'Un gabarit à la taille du gâteau : le tronc, une branche par enfant de l’ancêtre, et les prénoms de chaque branche à poser au glaçage.', render: renderCake});
    ext.tresorRelated['gateau-arbre'] = [[i18n('🎉 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];
})();
