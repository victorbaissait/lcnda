/* LCNDA — 📚 Ce qui manquait par rapport aux autres logiciels (docs/design/ce-qui-manque.html), quatre idées :
 *  🔢 Autres numérotations des descendants (Henry, Henry modernisée, Meurgey de Tupigny, Pélissier, Register / NGSQ) :
 *     le choix dans Listes → d'Aboville (le serveur calcule : lib/manques_livres.php, paramètre numbering) et dans le
 *     livre de famille (heritage-book.js). Ici : les noms, les phrases d'explication, ✓ / ✗, et le même calcul (essais).
 *  📑 Tableaux d'ascendance chaînés : Listes → « 📑 Tableaux d'ascendance chaînés » : toute l'ascendance en tableaux
 *     de 4 ou 5 générations, numérotés, « → suite au tableau n », « vient du tableau n », l'index des noms ; impression
 *     et PDF par la fenêtre « Imprimer » commune, 📐 l'atelier de mise en page. Aussi une partie du livre de famille.
 *  👑 Les souches de la base : Listes → « 👑 Les souches » : les ancêtres « racines » (sans parents connus) classés par
 *     nombre de descendants, avec leur période et leur lieu ; reliés au « 🏁 Classement strié » et à « 🪪 La carte
 *     d'identité d'une branche » (Trésors), sans les refaire.
 *  👪 Toute la parenté sur un seul dessin : un diagramme de plus (« ＋ Nouveau diagramme » → Généalogie) : ascendants,
 *     frères et sœurs, oncles et tantes, cousins jusqu'au degré choisi, descendants et alliés (conjoints).
 * Données : l'arbre léger (api tresor_tree) — en mode consultation et pour un appareil invité, le serveur en retire déjà
 * les vivants et les fiches confidentielles. Ce qui s'imprime ou part dans l'atelier masque toujours les vivants
 * (même règle que l'export « Pour partager » : p.sh) ; une fiche confidentielle n'est jamais nommée.
 * Réglages : genealogie-manques-livres (SITE_DEFAULT_KEYS). Rien n'est écrit dans la base.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const T = i18n;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-manques-livres';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const pref = (k, d) => (prefs()[k] ?? d);
    const setPref = (k, v) => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), [k]: v})); } catch (_) { /* navigateur sans stockage : le choix vaut pour la page */ } };
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const pc = (ok, ko) => `<small class="ui-hint ml-pc">✓ ${esc(T(ok))} · ✗ ${esc(T(ko))}</small>`;
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const STYLE = `.ml-num{display:grid;gap:4px;margin:10px 0;max-width:720px}.ml-num select{max-width:100%}
.ml-page .ml-form{display:grid;gap:10px;margin:0 0 14px;max-width:820px}.ml-page .ml-acts{display:flex;flex-wrap:wrap;gap:8px}
.ml-pc{display:block}.ml-adv summary{cursor:pointer;font-weight:700}.ml-adv>label{display:block;margin-top:8px}
.ml-out{min-width:0}.ml-sum{font-weight:700}.ml-tab{margin:0 0 18px;border:2px solid var(--line,#111);background:#fff;box-shadow:4px 4px 0 var(--accent,#055dff);overflow:hidden}
.ml-tab svg{display:block;width:100%;height:auto}.ml-tab figcaption{padding:6px 8px;background:var(--panel,#fff);border-top:2px solid var(--line,#111)}
.ml-index{columns:2 260px;column-gap:20px;font-size:14px}.ml-index>div{break-inside:avoid;margin:0 0 4px}
.ml-souches{list-style:none;margin:0;padding:0;display:grid;gap:8px}.ml-souches li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 10px;align-items:center;border:2px solid var(--line,#111);padding:8px 10px;background:var(--panel,transparent)}
.ml-rank{font-weight:900;font-size:18px;min-width:2ch;text-align:right}.ml-s-main{display:grid;min-width:0}.ml-s-main small,.ml-s-n{color:var(--muted,#5b6270);overflow-wrap:anywhere}.ml-s-main .table-link{text-align:left;overflow-wrap:anywhere}
.ml-s-bar{grid-column:2/3;height:6px;background:color-mix(in srgb,currentColor 12%,transparent)}.ml-s-bar i{display:block;height:100%;background:var(--accent,#055dff)}
@media (max-width:520px){.ml-souches li{grid-template-columns:auto minmax(0,1fr)}.ml-souches li>.button{grid-column:2}}`;
    const css = () => { if (document.getElementById('ml-css') || !document.head) return; const st = document.createElement('style'); st.id = 'ml-css'; st.textContent = STYLE; document.head.appendChild(st); };

    /* ═════════════ 🔢 Les numérotations ═════════════ */
    const NUM = [
        ['daboville', 'd’Aboville (1.2.3)', 'La racine porte 1 ; chaque enfant ajoute son rang après un point : 1.2.3 est le 3e enfant du 2e enfant.', 'Se lit tout seul, même au-delà de 9 enfants', 'Long au bout de quelques générations'],
        ['henry', 'Henry (123)', 'Un chiffre par génération, sans point : 123 est le 3e enfant du 2e enfant. Le 10e enfant s’écrit X, le 11e A, le 12e B…', 'Court ; le plus ancien (1935)', 'Des lettres à deviner au-delà de 9 enfants'],
        ['henry_mod', 'Henry modernisée (1(10))', 'Comme Henry, mais un rang de 10 ou plus s’écrit entre parenthèses : 1(10) est le 10e enfant.', 'Pas de lettre à deviner', 'Des parenthèses dans les grandes fratries'],
        ['meurgey', 'Meurgey de Tupigny (III-4)', 'La génération en chiffres romains, puis un numéro d’ordre dans cette génération : III-4 est la 4e personne de la 3e génération.', 'Très court ; dit tout de suite la génération', 'Ne dit pas qui est l’enfant de qui'],
        ['pelissier', 'Pélissier (1Ab)', 'Comme d’Aboville, avec des lettres : une majuscule pour un garçon, une minuscule pour une fille. 1Ab : la 2e enfant (une fille) du 1er enfant (un garçon).', 'Le sexe se lit dans le numéro', 'Au-delà de 26 enfants, un nombre entre parenthèses'],
        ['register', 'Register / NGSQ (7 · iii)', 'Chaque descendant reçoit un numéro qui se suit, génération après génération ; le chiffre romain dit son rang dans la fratrie ; « + » : il a lui-même des descendants.', 'La présentation des revues américaines (NGSQ)', 'Les numéros changent quand on ajoute quelqu’un']];
    const NUM_KEYS = NUM.map(n => n[0]);
    const numInfo = k => NUM.find(n => n[0] === k) || NUM[0];
    const roman = (n, lower = false) => { if (!(n >= 1 && n <= 3999)) return String(n); let s = ''; for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return lower ? s.toLowerCase() : s; };
    const order = nums => nums.map(String).sort((a, b) => { const ga = a.split('.').length, gb = b.split('.').length; if (ga !== gb) return ga - gb; const ka = a.split('.').map(Number), kb = b.split('.').map(Number); for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i]; return 0; });
    /** le même calcul que numerotation_labels() (lib/manques_livres.php) : {numéro d'Aboville: id} → {numéro d'Aboville: numéro} */
    function labels(positions, system, genders = {}) {
        system = NUM_KEYS.includes(system) ? system : 'daboville';
        const out = {}, ord = order(Object.keys(positions));
        if (system === 'daboville') { ord.forEach(n => { out[n] = n; }); return out; }
        if (['henry', 'henry_mod', 'pelissier'].includes(system)) {
            ord.forEach(n => { const parts = n.split('.').map(Number); let s = String(parts[0]);
                parts.slice(1).forEach((k, i) => {
                    if (system === 'pelissier') { const path = n.split('.').slice(0, i + 2).join('.'), f = genders[positions[path]] === 'female'; s += k >= 1 && k <= 26 ? String.fromCharCode((f ? 96 : 64) + k) : `(${k})`; }
                    else if (k <= 9) s += String(k);
                    else if (system === 'henry_mod') s += `(${k})`;
                    else s += k === 10 ? 'X' : k - 11 < 26 ? String.fromCharCode(65 + k - 11) : `(${k})`;
                });
                out[n] = s; });
            return out;
        }
        if (system === 'meurgey') { const seq = {}; ord.forEach(n => { const g = n.split('.').length; seq[g] = (seq[g] || 0) + 1; out[n] = g === 1 ? 'I' : `${roman(g)}-${seq[g]}`; }); return out; }
        const hasKids = new Set(ord.map(n => n.includes('.') ? n.slice(0, n.lastIndexOf('.')) : null).filter(Boolean));
        ord.forEach((n, i) => { const p = n.lastIndexOf('.'); out[n] = (hasKids.has(n) && p >= 0 ? '+' : '') + (i + 1) + (p >= 0 ? ' · ' + roman(Number(n.slice(p + 1)), true) : ''); });
        return out;
    }
    const currentNum = () => { const v = pref('numbering', 'daboville'); return NUM_KEYS.includes(v) ? v : 'daboville'; };
    const numHint = k => { const n = numInfo(k); return `<small class="ui-hint" data-ml-num-why>${esc(T(n[2]))}</small>${pc(n[3], n[4])}`; };
    /** Listes → d'Aboville : le choix, sous la racine */
    const numSelectHtml = () => { css(); const cur = currentNum(); return `<div class="ml-num" data-ml-num><label>🔢 ${esc(T('Numérotation'))} <select data-ml-numbering>${NUM.map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>${numHint(cur)}</div>`; };
    document.addEventListener('change', e => {
        const s = e.target.closest?.('[data-ml-numbering]'); if (!s) return;
        setPref('numbering', s.value); const box = s.closest('[data-ml-num]'); if (box) { box.querySelectorAll('[data-ml-num-why], .ml-pc').forEach(x => x.remove()); box.insertAdjacentHTML('beforeend', numHint(s.value)); }
        A()?.renderList?.();
    });
    ext.numerotations = {OPTIONS: NUM.map(([k, l]) => [k, l]), INFO: NUM, labels, roman, current: currentNum, selectHtml: numSelectHtml, t: T,
        helpAll: () => NUM.map(n => `${T(n[1])} : ${T(n[2])}`).join(' — ')};

    /* ═════════════ l'arbre léger (api tresor_tree) ═════════════ */
    let treeP = null, treeAt = 0;
    function tree() {
        if (ext.tresors?.T?.tree) return Promise.resolve(ext.tresors.T.tree()).then(idx);
        if (!treeP || Date.now() - treeAt > 30000) { treeAt = Date.now(); treeP = A().api('tresor_tree').then(idx).catch(e => { treeP = null; throw e; }); }
        return treeP;
    }
    function idx(d) {
        if (d._ml) return d;
        const byId = d.byId || new Map(d.people.map(p => [p.id, p])), kids = new Map(), fams = new Map();
        (d.families || []).forEach(f => { [f.a, f.b].filter(Boolean).forEach(x => { if (!fams.has(x)) fams.set(x, []); fams.get(x).push(f); if (!kids.has(x)) kids.set(x, []); (f.children || []).forEach(c => { if (byId.has(c) && !kids.get(x).includes(c)) kids.get(x).push(c); }); }); });
        const by = id => byId.get(id)?.by ?? 99999;
        kids.forEach(list => list.sort((a, b) => by(a) - by(b)));
        d._ml = {byId, kids, fams}; return d;
    }
    const nm = p => (p ? p.name || [p.first, p.last].filter(Boolean).join(' ') || T('Sans nom') : '?');
    const life = p => (p.by || p.dy ? `${p.by || '?'}–${p.dy || (p.living ? '' : '?')}` : '');
    const commune = (tr, id) => { const pl = id && tr.places?.[id]; return pl ? String(pl.name || '').split(',')[0].trim() : ''; };
    const placeOf = (tr, p) => commune(tr, p.bplace) || commune(tr, p.dplace) || commune(tr, ((tr._ml.fams.get(p.id) || []).find(f => f.mplace) || {}).mplace);
    /** ce qui sort de l'ordinateur ou s'imprime : jamais un vivant (déclaré ou probable) ni une fiche confidentielle */
    const masked = p => !!(p && (p.sh || p.living || p.priv));
    const maskName = p => T(p.priv ? 'Fiche confidentielle' : 'Personne vivante');
    const pickHtml = (name, value) => (A()?.pickerField ? A().pickerField({name, kind: 'person', animals: false, value: value || null}) : '');
    const pickVal = (root, name) => Number(root.querySelector(`[name="${name}"]`)?.value) || 0;
    const startId = () => Number(A()?.state?.bootstrap?.startPersonId) || 0;

    /* ═════════════ 📑 Tableaux d'ascendance chaînés ═════════════ */
    /** {Sosa: id} depuis une personne, sur maxGen générations (comme sosa_positions : un ancêtre présent deux fois garde ses deux places) */
    function sosaMap(tr, rootId, maxGen = 12) {
        const B = tr._ml.byId, out = {}; if (!B.get(rootId)) return out;
        let cur = [[rootId, 1]], n = 0;
        for (let g = 1; g <= maxGen && cur.length && n < 200000; g++) {
            const nx = []; cur.forEach(([id, s]) => { out[s] = id; n++; const p = B.get(id); if (g < maxGen) { if (p?.father && B.get(p.father)) nx.push([p.father, 2 * s]); if (p?.mother && B.get(p.mother)) nx.push([p.mother, 2 * s + 1]); } });
            cur = nx;
        }
        return out;
    }
    /** le même découpage que tableaux_chaines_model() (lib/manques_livres.php) */
    function chainModel(sosa, per = 4, maxTables = 400) {
        per = Number(per) === 5 ? 5 : 4;
        const keys = Object.keys(sosa).map(Number).sort((a, b) => a - b), first = new Map(), tables = [], index = new Map(), queue = [[1, null]];
        keys.forEach(s => { if (!first.has(sosa[s])) first.set(sosa[s], s); });
        while (queue.length && tables.length < maxTables) {
            const [root, from] = queue.shift(); if (sosa[root] === undefined) continue;
            const n = tables.length + 1, t = {n, root, from, cells: {}, next: {}, seen: {}};
            for (let g = 0; g < per; g++) for (let j = 0; j < 2 ** g; j++) {
                const s = root * 2 ** g + j; if (sosa[s] === undefined) continue; const pid = sosa[s];
                t.cells[s] = pid; if (!index.has(pid)) index.set(pid, []); index.get(pid).push([n, s]);
                if (first.get(pid) !== s && g > 0) t.seen[s] = first.get(pid);
                if (g === per - 1 && (sosa[2 * s] !== undefined || sosa[2 * s + 1] !== undefined)) { if (t.seen[s]) continue; queue.push([s, {table: n, sosa: s}]); t.next[s] = 0; }
            }
            tables.push(t);
        }
        const byRoot = new Map(tables.map(t => [t.root, t.n]));
        tables.forEach(t => Object.keys(t.next).forEach(s => { if (byRoot.has(Number(s))) t.next[s] = byRoot.get(Number(s)); else delete t.next[s]; }));
        return {tables, index, per, truncated: queue.length > 0};
    }
    const dateLine = (tr, p, k, places) => { const y = k === 'b' ? p.bd || p.by : p.dd || p.dy; const pl = places ? commune(tr, k === 'b' ? p.bplace : p.dplace) : ''; if (!y && !pl) return ''; const d = String(y || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return `${k === 'b' ? '°' : '†'} ${d ? `${Number(d[3])}/${d[2]}/${d[1]}` : y || ''}${pl ? (y ? ', ' : '') + pl : ''}`; };
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const TX = (x, y, s, {size = 12, weight = 400, fill = '#1d1d1f', anchor = 'start'} = {}) => `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" dominant-baseline="middle">${esc(s)}</text>`;
    /** un tableau en SVG (A4 à l'italienne, 1123 × 794) : une colonne par génération, des traits en équerre */
    function tableSvg(t, tr, per, {places = true, accent = '#1f4e79'} = {}) {
        const W = 1123, H = 794, m = 34, top = 64, cw = (W - 2 * m) / per, gap = cw * .12, bw = cw - gap, B = tr._ml.byId;
        let svg = `<rect width="${W}" height="${H}" fill="#ffffff"/>` + TX(m, 30, T('Tableau {n}', {n: t.n}), {size: 22, weight: 800, fill: accent})
            + (t.from ? TX(W - m, 30, T('Vient du tableau {t} (Sosa {s})', {t: t.from.table, s: t.from.sosa}), {size: 13, anchor: 'end', fill: '#444444'}) : TX(W - m, 30, T('Le point de départ'), {size: 13, anchor: 'end', fill: '#444444'}));
        const pos = {};
        for (let g = 0; g < per; g++) {
            const n = 2 ** g, slot = (H - top - 16) / n, bh = Math.min(slot * .84, 96), fs = clamp(Math.min(bh / 4.4, per === 5 ? 11 : 13), 6, 14);
            for (let j = 0; j < n; j++) {
                const s = t.root * n + j, x = m + g * cw, y = top + j * slot + (slot - bh) / 2, pid = t.cells[s];
                pos[s] = [x, y + bh / 2, bh];
                if (pid === undefined) { svg += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(bw)}" height="${r2(bh)}" fill="none" stroke="#9aa3ad" stroke-dasharray="4 3"/>` + TX(x + 6, y + fs * .9, String(s), {size: fs * .8, fill: '#777777'}); continue; }
                const p = B.get(pid), hid = masked(p), name = hid ? maskName(p) : nm(p);
                const lines = hid ? [] : [dateLine(tr, p, 'b', places), dateLine(tr, p, 'd', places)].filter(Boolean);
                svg += `<g${hid ? '' : ` data-dmo-pid="${pid}"`}><title>${esc(`${s} · ${name}${hid ? '' : life(p) ? ' (' + life(p) + ')' : ''}`)}</title><rect x="${r2(x)}" y="${r2(y)}" width="${r2(bw)}" height="${r2(bh)}" fill="${s === t.root ? '#eef4fb' : '#ffffff'}" stroke="${accent}" stroke-width="${s === t.root ? 2 : 1.2}"/>`;
                let ty = y + fs * .95;
                svg += TX(x + 6, ty, String(s), {size: fs * .78, fill: '#555555', weight: 700}); ty += fs * 1.15;
                if (ty < y + bh) { svg += TX(x + 6, ty, cut(name, bw - 12, fs), {size: fs, weight: 700}); ty += fs * 1.15; }
                lines.forEach(l => { if (ty < y + bh - fs * .3) { svg += TX(x + 6, ty, cut(l, bw - 12, fs * .85), {size: fs * .85, fill: '#333333'}); ty += fs * 1.05; } });
                if (t.seen[s] && ty < y + bh) svg += TX(x + 6, ty, cut(T('déjà en Sosa {s}', {s: t.seen[s]}), bw - 12, fs * .8), {size: fs * .8, fill: '#8a5a00'});
                svg += '</g>';
                if (t.next[s]) svg += `<path d="M${r2(x + bw)} ${r2(y + bh / 2)}h${r2(gap * .35)}" stroke="${accent}" stroke-width="1.4"/>` + `<g><rect x="${r2(x + bw - 74)}" y="${r2(y + bh - fs * 1.5)}" width="72" height="${r2(fs * 1.3)}" fill="${accent}"/>${TX(x + bw - 38, y + bh - fs * .85, '→ ' + T('tableau {n}', {n: t.next[s]}), {size: fs * .78, weight: 700, fill: '#ffffff', anchor: 'middle'})}</g>`;
            }
        }
        // les traits : de chaque case vers ses deux parents (colonne suivante)
        let lines = '';
        Object.keys(pos).map(Number).forEach(s => { const a = pos[2 * s], b = pos[2 * s + 1], me = pos[s]; if (!a || !b || !me) return; const x0 = me[0] + bw, xm = x0 + gap / 2, x1 = a[0];
            lines += `<path d="M${r2(x0)} ${r2(me[1])}H${r2(xm)}M${r2(xm)} ${r2(a[1])}V${r2(b[1])}M${r2(xm)} ${r2(a[1])}H${r2(x1)}M${r2(xm)} ${r2(b[1])}H${r2(x1)}" fill="none" stroke="#7a8794" stroke-width="1"/>`; });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc(T('Tableau {n}', {n: t.n}))}">${lines}${svg}</svg>`;
    }
    function indexRows(model, tr) {
        const B = tr._ml.byId, rows = [];
        model.index.forEach((where, pid) => { const p = B.get(pid); if (!p || masked(p)) return; rows.push({sort: `${(p.last || '').toLocaleLowerCase('fr')} ${(p.first || '').toLocaleLowerCase('fr')}`, name: `${(p.last || '').toLocaleUpperCase('fr')} ${p.first || ''}`.trim() || nm(p), life: life(p), where: where.map(([n, s]) => `T${n} (${s})`).join(', ')}); });
        return rows.sort((a, b) => a.sort.localeCompare(b.sort, 'fr'));
    }
    const indexHtml = rows => `<div class="ml-index">${rows.map(r => `<div><b>${esc(r.name)}</b>${r.life ? ` <small>(${esc(r.life)})</small>` : ''} — <span>${esc(r.where)}</span></div>`).join('')}</div>`;

    const TLIST = 'asc_tables', SLIST = 'souches';
    const isHere = (token, list) => token === A()?.state?.workspaceToken && A()?.state?.module === 'listes' && A()?.state?.listType === list;
    const header = (icon, title, help) => (UI().pageHeader ? UI().pageHeader({where: T('Listes'), icon, title: T(title), help: esc(T(help))}) : `<header class="page-header"><h2>${icon} ${esc(T(title))}</h2><p>${esc(T(help))}</p></header>`);
    const seg = (name, items, cur) => (UI().segmented || (() => ''))({label: T(name), items: items.map(([v, l]) => ({on: String(cur) === String(v), html: esc(T(l)), attrs: `data-ml-seg="${name}" data-v="${v}"`}))});
    let lastTables = null;
    async function renderTables(token) {
        const ws = document.getElementById('workspace'); if (!ws || !isHere(token, TLIST)) return; css();
        const root = Number(pref('tablesRoot', 0)) || startId(), per = pref('tablesPer', 4) === 5 ? 5 : 4;
        ws.innerHTML = `<section class="page ml-page" data-ml-page="tables">${header('📑', 'Tableaux d’ascendance chaînés', 'Toute l’ascendance en tableaux de 4 ou 5 générations, numérotés. Au bout d’un tableau, « → tableau n » dit où continue la branche ; chaque tableau dit d’où il vient. Un index des noms à la fin. Pour un classeur, ou le livre de famille (partie « 📑 Tableaux d’ascendance chaînés »).')}
            <div class="ml-form">
              <div><span class="pk-lab">${esc(T('La personne de départ (Sosa 1)'))}</span>${pickHtml('ml_tables_root', root)}</div>
              <div class="ml-field"><span class="pk-lab">${esc(T('Générations par tableau'))}</span>${seg('per', [[4, '4 générations'], [5, '5 générations']], per)}
                ${per === 5 ? pc('Moins de tableaux et de pages', 'Des cases plus petites') : pc('Des cases lisibles, la place pour les lieux', 'Plus de tableaux')}</div>
              <details class="ml-adv"${pref('tablesAdv', false) ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary>
                <label>${esc(T('Remonter jusqu’à'))} <select data-ml-set="tablesMax">${[8, 10, 12, 14, 16, 20].map(g => `<option value="${g}" ${Number(pref('tablesMax', 12)) === g ? 'selected' : ''}>${esc(T('{n} générations', {n: g}))}</option>`).join('')}</select></label>${pc('Toute la grande ascendance', 'Beaucoup de pages au-delà de 12')}
                <label class="checkbox-line"><input type="checkbox" data-ml-set="tablesPlaces" ${pref('tablesPlaces', true) ? 'checked' : ''}> ${esc(T('Les lieux de naissance et de décès'))}</label>${pc('On sait d’où vient chacun', 'Des cases plus chargées')}
                <label class="checkbox-line"><input type="checkbox" data-ml-set="tablesIndex" ${pref('tablesIndex', true) ? 'checked' : ''}> ${esc(T('L’index des noms à la fin'))}</label>${pc('On retrouve vite quelqu’un', 'Une page de plus')}
              </details>
              <div class="ml-acts"><button type="button" class="button" data-ml-print>🖨 ${esc(T('Imprimer ou PDF…'))}</button></div>
              <p class="muted small">${esc(T('Les personnes vivantes et les fiches confidentielles ne sont jamais nommées dans les tableaux : la case dit seulement « Personne vivante ».'))}</p>
            </div>
            <div class="ml-out" data-ml-out>${UI().spinner ? UI().spinner(T('Lecture de ta généalogie…'), {inline: true}) : ''}</div></section>`;
        try {
            const tr = await tree(); if (!isHere(token, TLIST)) return;
            const out = ws.querySelector('[data-ml-out]'), rid = tr._ml.byId.get(root) ? root : (tr.people.find(p => p.start)?.id || 0);
            if (!rid) { out.innerHTML = `<p class="muted">${esc(T('Choisis la personne de départ.'))}</p>`; return; }
            const model = chainModel(sosaMap(tr, rid, Number(pref('tablesMax', 12)) || 12), per), places = pref('tablesPlaces', true) !== false;
            lastTables = {model, tr, places, root: rid};
            const shown = model.tables.slice(0, 40);
            out.innerHTML = `<p class="ml-sum">${esc(T('{n} tableaux pour {p} ancêtres.', {n: model.tables.length, p: model.index.size - 1}))}${model.truncated ? ' ' + esc(T('Les tableaux s’arrêtent à 400 : la suite n’est pas imprimée.')) : ''}</p>
                ${shown.map(t => `<figure class="ml-tab" data-ml-tab="${t.n}">${tableSvg(t, tr, per, {places})}<figcaption><button type="button" class="button small secondary" data-ml-layout="${t.n}">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></figcaption></figure>`).join('')}
                ${model.tables.length > shown.length ? `<p class="muted">${esc(T('Les {n} autres tableaux sont dans l’impression.', {n: model.tables.length - shown.length}))}</p>` : ''}
                ${pref('tablesIndex', true) !== false ? `<h3>🔤 ${esc(T('Index des noms'))}</h3>${indexHtml(indexRows(model, tr))}` : ''}`;
        } catch (e) { const out = ws.querySelector('[data-ml-out]'); if (out) out.innerHTML = `<p class="muted">⚠️ ${esc(e.message || e)}</p>`; }
    }
    function printTables() {
        const L = lastTables; if (!L || !L.model.tables.length) return A()?.toast?.(T('Rien à imprimer.'), 'error');
        const U = UI(), per = L.model.per, title = T('Tableaux d’ascendance de {name}', {name: masked(L.tr._ml.byId.get(L.root)) ? maskName(L.tr._ml.byId.get(L.root)) : nm(L.tr._ml.byId.get(L.root))});
        const pages = L.model.tables.map(t => ({w: 297, h: 210, pad: 6, fit: {html: tableSvg(t, L.tr, per, {places: L.places}), w: 1123, h: 794}}));
        if (pref('tablesIndex', true) !== false) pages.push({w: 210, h: 297, pad: 14, html: `<h2 style="font:700 18px Arial">${esc(T('Index des noms'))}</h2><div style="font:11px Arial;columns:2;column-gap:18px">${indexRows(L.model, L.tr).map(r => `<div style="break-inside:avoid;margin:0 0 3px"><b>${esc(r.name)}</b> ${r.life ? `(${esc(r.life)})` : ''} — ${esc(r.where)}</div>`).join('')}</div>`});
        if (!U.openPrintDialog || !U.printSheets) { const w = window.open('', '_blank'); if (w) w.document.write(pages.map(p => p.fit ? p.fit.html : p.html).join('<hr>')); return; }
        U.openPrintDialog({title, icon: '📑', key: 'tableaux-chaines', sizeLocked: true, photos: false, html: choix => U.printSheets({title, pages, choix})});
    }
    async function tableToLayout(n) {
        const L = lastTables, t = L?.model.tables.find(x => x.n === Number(n)); if (!t) return;
        const V = ext.v2bToLayout; if (!V?.image || !V.svgToCanvas) return A()?.toast?.(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try { const c = await V.svgToCanvas(tableSvg(t, L.tr, L.model.per, {places: L.places}), 1123 * 1.6, 794 * 1.6, '#ffffff'); await V.image({src: c.toDataURL('image/png'), title: T('Tableau {n}', {n: t.n}), caption: t.from ? T('Vient du tableau {t} (Sosa {s})', {t: t.from.table, s: t.from.sosa}) : '', w: 1123, h: 794}); }
        catch (e) { A()?.toast?.(e.message || String(e), 'error'); }
    }

    /* ═════════════ 👑 Les souches de la base ═════════════ */
    /** les ancêtres sans parents connus, avec au moins un enfant, classés par nombre de descendants (chacun compté une fois) */
    function souches(tr, {budget = 25e6} = {}) {
        const {byId, kids} = tr._ml, ids = tr.people.map(p => p.id), slot = new Map(ids.map((id, i) => [id, i])), stamp = new Uint32Array(ids.length);
        let mark = 0, work = 0, partial = false; const out = [];
        for (const p of tr.people) {
            if (p.father || p.mother || p.priv || !(kids.get(p.id) || []).length) continue;
            if (work > budget) { partial = true; break; }
            mark++; let cur = [p.id], n = 0, g = 0, last = p.by || 0; stamp[slot.get(p.id)] = mark;
            while (cur.length) { const nx = []; cur.forEach(id => (kids.get(id) || []).forEach(k => { const i = slot.get(k); if (i === undefined || stamp[i] === mark) return; stamp[i] = mark; nx.push(k); n++; work++; const q = byId.get(k); if (q?.by && q.by > last) last = q.by; })); if (nx.length) g++; cur = nx; }
            out.push({p, n, gens: g + 1, last});
        }
        out.sort((a, b) => b.n - a.n || (a.p.by || 9999) - (b.p.by || 9999));
        return {rows: out, partial};
    }
    async function renderSouches(token) {
        const ws = document.getElementById('workspace'); if (!ws || !isHere(token, SLIST)) return; css();
        const top = Number(pref('souchesTop', 25)) || 25, min = Number(pref('souchesMin', 2)) || 1;
        ws.innerHTML = `<section class="page ml-page" data-ml-page="souches">${header('👑', 'Les souches de la base', 'Les ancêtres « racines » : ceux dont on ne connaît pas les parents. Classés par nombre de descendants dans ta base, avec leur époque et leur lieu. Les grandes lignées sautent aux yeux.')}
            <div class="ml-form"><div class="ml-field"><span class="pk-lab">${esc(T('Combien'))}</span>${seg('top', [[10, '10'], [25, '25'], [50, '50'], [100, '100']], top)}</div>
              <details class="ml-adv"${pref('souchesAdv', false) ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary>
                <label>${esc(T('Au moins'))} <select data-ml-set="souchesMin">${[[1, '1 descendant'], [2, '2 descendants'], [5, '5 descendants'], [10, '10 descendants'], [50, '50 descendants']].map(([v, l]) => `<option value="${v}" ${min === v ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>${pc('Écarte les conjoints venus seuls', 'Cache les petites branches')}
              </details>
              <div class="ml-acts">${kiosk() ? '' : `<button type="button" class="button small secondary" data-ml-striped>🏁 ${esc(T('Voir en classement strié'))}</button>`}<button type="button" class="button small secondary" data-ml-tresor="carte-branche">🪪 ${esc(T('La carte d’identité d’une branche'))}</button></div></div>
            <div class="ml-out" data-ml-out>${UI().spinner ? UI().spinner(T('Lecture de ta généalogie…'), {inline: true}) : ''}</div></section>`;
        try {
            const tr = await tree(); if (!isHere(token, SLIST)) return;
            const res = souches(tr), rows = res.rows.filter(r => r.n >= min), shown = rows.slice(0, top), out = ws.querySelector('[data-ml-out]');
            lastSouches = shown;
            if (!rows.length) { out.innerHTML = `<p class="muted">${esc(T('Aucune souche : ajoute des parents et des enfants à tes fiches.'))}</p>`; return; }
            out.innerHTML = `<p class="ml-sum">${esc(T('{n} souches en tout ; les {k} plus grandes :', {n: rows.length, k: shown.length}))}${res.partial ? ' ' + esc(T('(base très grande : le calcul s’est arrêté avant la fin)')) : ''}</p>
                <ol class="ml-souches">${shown.map((r, i) => { const p = r.p, hid = masked(p) && kiosk(), place = hid ? '' : placeOf(tr, p);
                    return `<li><span class="ml-rank">${i + 1}</span><div class="ml-s-main">${hid ? `<b>${esc(maskName(p))}</b>` : `<button type="button" class="table-link" data-open-person="${p.id}"><b>${esc(nm(p))}</b></button>`}
                        <small>${esc([hid ? '' : life(p), place].filter(Boolean).join(' · ') || T('Sans date ni lieu'))}</small>
                        <span class="ml-s-n">${esc(T('{n} descendants sur {g} générations', {n: r.n, g: r.gens}))}${r.last && p.by ? ` · ${esc(T('de {a} à {b}', {a: p.by, b: r.last}))}` : ''}</span></div>
                        <span class="ml-s-bar" aria-hidden="true"><i style="width:${r2(100 * r.n / shown[0].n)}%"></i></span>
                        ${hid ? '' : `<button type="button" class="button small secondary" data-ml-card="${p.id}" title="${esc(T('La carte d’identité de cette branche (Trésors)'))}">🪪</button>`}</li>`; }).join('')}</ol>`;
        } catch (e) { const out = ws.querySelector('[data-ml-out]'); if (out) out.innerHTML = `<p class="muted">⚠️ ${esc(e.message || e)}</p>`; }
    }
    let lastSouches = [];
    async function openBranchCard(id) {
        if (!ext.tresors?.open) return A()?.toast?.(T('Les Trésors ne sont pas chargés.'), 'error');
        await ext.tresors.open('carte-branche');
        if (!id) return;
        for (let i = 0; i < 40; i++) { const s = document.querySelector('select[name="who"]'); if (s) { if ([...s.options].some(o => Number(o.value) === Number(id))) { s.value = String(id); s.dispatchEvent(new Event('change', {bubbles: true})); } return; } await new Promise(r => setTimeout(r, 100)); }
    }
    function souchesToStriped() {
        const D = ext.diagrammesOnglet; if (!D?.create || !ext.diagramRender?.KINDS?.stripedrank) return A()?.toast?.(T('Les diagrammes ne sont pas chargés.'), 'error');
        const rows = lastSouches.slice(0, 25).filter(r => !masked(r.p)).map(r => ({name: nm(r.p), dates: life(r.p), value: r.n, units: '', right: ''}));
        if (!rows.length) return A()?.toast?.(T('Rien à montrer.'), 'error');
        D.create({spec: {kind: 'stripedrank', o: {title: T('Les souches de la base'), unitLabel: T('descendants')}, rows}, name: T('Les souches de la base')});
    }

    /* ═════════════ branchements : Listes ═════════════ */
    ext.lists = ext.lists || {};
    ext.lists[TLIST] = token => renderTables(token);
    ext.lists[SLIST] = token => renderSouches(token);
    /* les deux listes passent par ext.listHandler (enchaîné), comme 🎙 podcasts : app-listes.js n’a pas à les connaître */
    const handler = () => { const prev = ext.listHandler; if (prev?._ml) return; const h = type => (type === TLIST ? (tok => renderTables(tok)) : type === SLIST ? (tok => renderSouches(tok)) : prev?.(type) || null); h._ml = true; ext.listHandler = h; };
    handler(); document.addEventListener('DOMContentLoaded', () => { handler(); setTimeout(handler, 0); setTimeout(handler, 1500); }, {once: true});
    function addLists() {
        const app = A();
        if (app?.defaultListTypes) {
            if (!app.defaultListTypes.some(x => x[0] === TLIST)) app.defaultListTypes.push([TLIST, '02y', '📑 Tableaux d’ascendance chaînés']);
            if (!app.defaultListTypes.some(x => x[0] === SLIST)) app.defaultListTypes.push([SLIST, '02x', '👑 Les souches de la base']);
        }
        const G = (ext.listGroupDefaults || []).find(g => g[0] === 'g_people');
        if (G) { if (!G[3].includes(TLIST)) G[3].splice(Math.max(0, G[3].indexOf('sosa') + 1), 0, TLIST); if (!G[3].includes(SLIST)) G[3].splice(Math.max(0, G[3].indexOf('daboville') + 1), 0, SLIST); }
    }
    addLists(); document.addEventListener('DOMContentLoaded', addLists, {once: true});
    const rerender = () => { const st = A()?.state; if (!st) return; const tok = ++st.workspaceToken; return st.listType === TLIST ? renderTables(tok) : renderSouches(tok); };
    document.addEventListener('click', e => {
        const pg = e.target.closest?.('[data-ml-page]'); if (!pg) return;
        const sg = e.target.closest('[data-ml-seg]');
        if (sg) { const k = sg.dataset.mlSeg, v = Number(sg.dataset.v); if (k === 'per') setPref('tablesPer', v); if (k === 'top') setPref('souchesTop', v); rerender(); return; }
        if (e.target.closest('[data-ml-print]')) return printTables();
        const lay = e.target.closest('[data-ml-layout]'); if (lay) return tableToLayout(lay.dataset.mlLayout);
        const card = e.target.closest('[data-ml-card]'); if (card) return openBranchCard(Number(card.dataset.mlCard));
        if (e.target.closest('[data-ml-tresor]')) return openBranchCard(0);
        if (e.target.closest('[data-ml-striped]')) return souchesToStriped();
    });
    document.addEventListener('change', e => {
        const pg = e.target.closest?.('[data-ml-page]'); if (!pg) return;
        const s = e.target.closest('[data-ml-set]'); if (s) { setPref(s.dataset.mlSet, s.type === 'checkbox' ? s.checked : Number(s.value)); rerender(); }
    });
    document.addEventListener('toggle', e => { const d = e.target; if (!d?.matches?.('[data-ml-page] details.ml-adv')) return; setPref(d.closest('[data-ml-page]').dataset.mlPage === 'tables' ? 'tablesAdv' : 'souchesAdv', d.open); }, true);
    document.addEventListener('picker-change', e => { if (!e.target.closest?.('[data-ml-page="tables"]')) return; const it = e.detail?.item; if (!it || it.free) return; setPref('tablesRoot', Number(it.id)); rerender(); });

    /* ═════════════ 👪 Toute la parenté sur un seul dessin (diagramme) ═════════════ */
    const KIN = {me: ['La personne', '#e15759'], anc: ['Ascendants', '#4e79a7'], sib: ['Frères et sœurs, descendants', '#59a14f'], col: ['Oncles, tantes, cousins', '#f28e2b'], ally: ['Alliés (conjoints)', '#9aa3ad']};
    const sexOf = v => { const t = String(v ?? '').trim().toLowerCase(); return /^(h|m|homme|male|masculin|♂)/.test(t) ? 'h' : /^(f|femme|female|féminin|♀)/.test(t) ? 'f' : ''; };
    /** le lien, vu de la personne : k = générations jusqu'à l'ancêtre commun, d = générations redescendues */
    function kinWord(k, d) {
        if (d === 0) return k === 1 ? T('Parent') : k === 2 ? T('Grand-parent') : k === 3 ? T('Arrière-grand-parent') : T('Ancêtre ({n} générations)', {n: k});
        if (k === 0) return d === 1 ? T('Enfant') : d === 2 ? T('Petit-enfant') : T('Descendant ({n} générations)', {n: d});
        if (d === k) return k === 1 ? T('Frère ou sœur') : k === 2 ? T('Cousin germain') : k === 3 ? T('Cousin issu de germains') : T('Cousin éloigné ({n} générations)', {n: k});
        if (d === k - 1) return k === 2 ? T('Oncle ou tante') : k === 3 ? T('Grand-oncle ou grand-tante') : T('Oncle ou tante à la mode de Bretagne');
        if (d === k + 1) return k === 1 ? T('Neveu ou nièce') : k === 2 ? T('Enfant de cousin germain') : T('Petit-cousin');
        return T('Parent éloigné');
    }
    /** les lignes du dessin : la personne, ses ascendants sur « up » générations, tous leurs descendants jusqu'à sa génération (+ extra),
     *  ses propres descendants sur « down » générations, et les conjoints de chacun (alliés) */
    function kinRows(tr, rootId, {up = 2, down = 1, extra = 0, spouses = true, alive = '', max = 600} = {}) {
        const {byId, kids, fams} = tr._ml, me = byId.get(rootId); if (!me) return {rows: [], truncated: false};
        const info = new Map(), add = (id, o) => { if (!byId.get(id) || info.has(id)) return false; info.set(id, o); return true; };
        add(me.id, {gen: 0, grp: 'me', rel: T('La personne')});
        // les ascendants, génération par génération
        let cur = [me.id]; const ancs = [];
        for (let k = 1; k <= up && cur.length; k++) { const nx = []; cur.forEach(id => { const p = byId.get(id); [p?.father, p?.mother].forEach(a => { if (a && add(a, {gen: -k, grp: 'anc', rel: kinWord(k, 0)})) { nx.push(a); ancs.push([a, k]); } }); }); cur = nx; }
        // ses descendants
        cur = [me.id];
        for (let d = 1; d <= down && cur.length; d++) { const nx = []; cur.forEach(id => (kids.get(id) || []).forEach(c => { if (add(c, {gen: d, grp: 'sib', rel: kinWord(0, d)})) nx.push(c); })); cur = nx; }
        // les collatéraux : depuis chaque ancêtre (le plus proche d'abord), ses descendants jusqu'à la génération de la personne (+ extra)
        let truncated = false;
        for (const [a, k] of ancs) {
            let c2 = [a];
            for (let d = 1; d <= k + extra && c2.length; d++) { const nx = []; c2.forEach(id => (kids.get(id) || []).forEach(c => { if (info.has(c)) { nx.push(c); return; } if (info.size >= max) { truncated = true; return; } add(c, {gen: d - k, grp: k === 1 ? 'sib' : 'col', rel: kinWord(k, d)}); nx.push(c); })); c2 = nx; }
        }
        // les alliés : les conjoints de chacun (ceux des ascendants sont déjà là)
        if (spouses) [...info.keys()].forEach(id => (fams.get(id) || []).forEach(f => { const o = f.a === id ? f.b : f.a; if (!o || info.has(o)) return; if (info.size >= max) { truncated = true; return; } add(o, {gen: info.get(id).gen, grp: 'ally', rel: T('Conjoint de {name}', {name: masked(byId.get(id)) && alive === 'dead' ? maskName(byId.get(id)) : nm(byId.get(id))})}); }));
        const key = id => 'p' + id, hide = p => alive === 'dead' && masked(p);
        const rows = [...info].map(([id, o]) => { const p = byId.get(id), h = hide(p), sp = (fams.get(id) || []).map(f => (f.a === id ? f.b : f.a)).filter(x => x && info.has(x));
            return {key: key(id), name: h ? maskName(p) : nm(p), gen: o.gen, dates: h ? '' : life(p), rel: o.rel, group: o.grp, sex: p.gender === 'male' ? 'h' : p.gender === 'female' ? 'f' : '',
                fk: p.father && info.has(p.father) ? key(p.father) : '', mk: p.mother && info.has(p.mother) ? key(p.mother) : '', sk: sp.map(key).join(','), ...(h ? {} : {pid: id})}; });
        return {rows, truncated};
    }
    /** le dessin : des blocs posés côte à côte sans se chevaucher, génération par génération (contours) */
    function kinLayout(list, focusKey) {
        const by = new Map(list.map(n => [n.key, n])), kidsOf = new Map();
        list.forEach(n => [n.fk, n.mk].filter(k => k && by.has(k)).forEach(k => { if (!kidsOf.has(k)) kidsOf.set(k, []); if (!kidsOf.get(k).includes(n.key)) kidsOf.get(k).push(n.key); }));
        const GAP = .18, placed = new Set();
        const single = (k, g) => ({items: [{k, x: 0, g}], L: new Map([[g, 0]]), R: new Map([[g, 1]])});
        const shift = (b, dx) => ({items: b.items.map(i => ({...i, x: i.x + dx})), L: new Map([...b.L].map(([g, v]) => [g, v + dx])), R: new Map([...b.R].map(([g, v]) => [g, v + dx]))});
        const merge = (a, b) => { const L = new Map(a.L), R = new Map(a.R); b.L.forEach((v, g) => L.set(g, L.has(g) ? Math.min(L.get(g), v) : v)); b.R.forEach((v, g) => R.set(g, R.has(g) ? Math.max(R.get(g), v) : v)); return {items: [...a.items, ...b.items], L, R}; };
        const need = (a, b) => { let dx = -Infinity; b.L.forEach((v, g) => { if (a.R.has(g)) dx = Math.max(dx, a.R.get(g) + GAP - v); }); return dx; };
        const pack = blocks => blocks.filter(Boolean).reduce((acc, b) => { if (!acc) return b; let dx = need(acc, b); if (dx === -Infinity) dx = Math.max(...acc.R.values()) + GAP - Math.min(...b.L.values()); return merge(acc, shift(b, dx)); }, null);
        const xOf = (b, k) => b.items.find(i => i.k === k)?.x;
        const genOf = k => Number(by.get(k)?.gen) || 0;
        /** une personne, ses conjoints à côté, et ses enfants dessous (tant qu'ils ne sont pas déjà posés) */
        function desc(k, depth = 0) {
            placed.add(k); const n = by.get(k), g = genOf(k);
            const sps = String(n.sk || '').split(',').filter(s => s && by.has(s) && !placed.has(s) && by.get(s).group === 'ally');
            sps.forEach(s => placed.add(s));
            let unit = single(k, g); sps.forEach(s => { unit = merge(unit, shift(single(s, g), Math.max(...unit.R.values()) + GAP * .3)); });
            const ks = depth > 40 ? [] : (kidsOf.get(k) || []).filter(c => !placed.has(c) && genOf(c) === g + 1);
            ks.forEach(c => placed.add(c));
            const row = pack(ks.map(c => { placed.delete(c); return desc(c, depth + 1); }));
            if (!row) return unit;
            const ux = (Math.min(...unit.L.values()) + Math.max(...unit.R.values())) / 2, kx = ks.map(c => xOf(row, c) + .5), mid = (Math.min(...kx) + Math.max(...kx)) / 2;
            return merge(row, shift(unit, mid - ux));
        }
        /** les ascendants d'une personne et leurs collatéraux ; side : « L » la personne à droite de sa fratrie (côté père), « R » à gauche */
        function anc(k, side, self, depth = 0) {
            const n = by.get(k), f = n.fk && by.has(n.fk) && !placed.has(n.fk) ? n.fk : '', m = n.mk && by.has(n.mk) && !placed.has(n.mk) ? n.mk : '';
            if ((!f && !m) || depth > 30) return self;
            if (f) placed.add(f); if (m) placed.add(m);
            const sibs = [...new Set([...(kidsOf.get(f) || []), ...(kidsOf.get(m) || [])])].filter(c => c !== k && !placed.has(c) && genOf(c) === genOf(k));
            sibs.forEach(c => placed.add(c));
            const sibBlocks = sibs.map(c => { placed.delete(c); return desc(c); });
            const rowList = side === 'L' ? [...sibBlocks, self] : side === 'R' ? [self, ...sibBlocks] : (() => { const all = [...sibs.map((c, i) => [c, sibBlocks[i]]), [k, self]]; const yb = c => { const r = by.get(c); const y = parseInt(String(r?.dates || ''), 10); return Number.isFinite(y) ? y : 9999; }; return all.sort((a, b) => yb(a[0]) - yb(b[0])).map(x => x[1]); })();
            const row = pack(rowList);
            const fb = f ? anc(f, 'L', single(f, genOf(f)), depth + 1) : null, mb = m ? anc(m, 'R', single(m, genOf(m)), depth + 1) : null;
            let par = pack([fb, mb]);
            const px = f && m ? (xOf(par, f) + xOf(par, m) + 1) / 2 : (xOf(par, f || m) + .5);
            const kxs = [...new Set([...(kidsOf.get(f) || []), ...(kidsOf.get(m) || [])])].map(c => xOf(row, c)).filter(v => v !== undefined).map(v => v + .5);
            let dx = px - (Math.min(...kxs) + Math.max(...kxs)) / 2;
            if (fb) { const nd = need(shift(fb, 0), shift(row, dx)); if (nd > 0) dx += nd; }
            let out = merge(fb || {items: [], L: new Map(), R: new Map()}, shift(row, dx));
            if (mb) { const mx = xOf(par, m), mbAt = shift(mb, mx - xOf(mb, m)), nd = need(out, mbAt); out = merge(out, nd > 0 ? shift(mbAt, nd) : mbAt); }
            else if (!fb) out = shift(row, dx);
            return out;
        }
        const focus = by.get(focusKey) || list.find(n => Number(n.gen) === 0) || list[0];
        const self = desc(focus.key);
        let all = anc(focus.key, 'C', self);
        // ceux qui restent (liens tapés à la main sans parents dans le tableau) : à droite
        const rest = list.filter(n => !placed.has(n.key) && !all.items.some(i => i.k === n.key));
        rest.forEach(n => { if (placed.has(n.key)) return; all = pack([all, desc(n.key)]); });
        return {items: all.items, kidsOf, by};
    }
    function kinRender(spec, W, fs) {
        const R = ext.diagramRender, o = spec.o || {}, color = (c, d) => (R?.color ? R.color(c, d) : d);
        const src = (Array.isArray(spec.rows) ? spec.rows : []).filter(r => r && typeof r === 'object' && String(r.name || '').trim()).slice(0, 800);
        if (!src.length) return {h: 60, svg: TX(W / 2, 30, T('Ajoute des personnes : la personne (génération 0), ses parents (−1), ses frères et sœurs, cousins…'), {size: fs, anchor: 'middle', fill: '#888888'}), legend: [], desc: ''};
        const names = new Map(); src.forEach((r, i) => { r.key = String(r.key || '') || 'r' + i; if (!names.has(String(r.name).trim())) names.set(String(r.name).trim(), r.key); });
        const ref = (k, n) => (k && src.some(r => r.key === k) ? k : names.get(String(n || '').trim()) || '');
        const list = src.map(r => ({key: r.key, name: String(r.name).trim().slice(0, 80), gen: Math.round(clamp(Number(r.gen) || 0, -12, 12)), dates: String(r.dates || '').slice(0, 30), rel: String(r.rel || '').slice(0, 60), group: KIN[r.group] ? r.group : (Number(r.gen) === 0 ? 'me' : Number(r.gen) < 0 ? 'anc' : 'sib'), sex: sexOf(r.sex), pid: Math.floor(Number(r.pid)) || 0,
            fk: ref(r.fk, r.father), mk: ref(r.mk, r.mother), sk: String(r.sk || '').split(',').concat(String(r.spouse || '').split(',').map(s => names.get(s.trim()) || '')).filter(Boolean).join(',')}));
        list.forEach(n => n.sk.split(',').filter(Boolean).forEach(s => { const m = list.find(x => x.key === s); if (m && !m.sk.split(',').includes(n.key)) m.sk = [m.sk, n.key].filter(Boolean).join(','); }));
        const shown = o.allies === false ? list.filter(n => n.group !== 'ally') : list;
        const lay = kinLayout(shown, (shown.find(n => n.group === 'me') || shown.find(n => n.gen === 0) || shown[0]).key);
        const xs = lay.items.map(i => i.x), minX = Math.min(...xs), units = Math.max(1, Math.max(...xs) + 1 - minX), u = (W - 8) / units;
        const vertical = u < fs * 4.2, bw = u * .86, bh = vertical ? clamp(fs * 9, 60, 150) : clamp(num0(o.boxHeight) || fs * 3.2, fs * 2.2, 90), vgap = clamp(num0(o.gap) || fs * 2.4, 10, 120);
        const gens = [...new Set(lay.items.map(i => i.g))].sort((a, b) => a - b), gy = new Map(gens.map((g, i) => [g, 4 + i * (bh + vgap)]));
        const P = new Map(lay.items.map(i => [i.k, {x: 4 + (i.x - minX) * u, y: gy.get(i.g)}]));
        const col = g => color(o[g + 'Color'], KIN[g][1]);
        let lines = '', boxes = '';
        // les couples : un trait entre les deux ; les enfants : depuis le milieu du couple
        const done = new Set();
        shown.forEach(n => { const a = P.get(n.key); if (!a) return; n.sk.split(',').filter(s => P.has(s)).forEach(s => { const id = [n.key, s].sort().join('|'); if (done.has(id)) return; done.add(id); const b = P.get(s); if (Math.abs(a.y - b.y) > 1) return; const [l, r] = a.x < b.x ? [a, b] : [b, a]; lines += `<path d="M${r2(l.x + bw)} ${r2(l.y + bh * .5)}H${r2(r.x)}" stroke="#7a8794" stroke-width="1.6" fill="none"/>`; }); });
        const fam = new Map(); shown.forEach(n => { if (!P.has(n.key)) return; const ps = [n.fk, n.mk].filter(k => k && P.has(k)); if (!ps.length) return; const id = ps.sort().join('|'); if (!fam.has(id)) fam.set(id, {ps, kids: []}); fam.get(id).kids.push(n.key); });
        fam.forEach(({ps, kids}) => { const pp = ps.map(k => P.get(k)), py = Math.max(...pp.map(p => p.y)) + (ps.length === 2 && Math.abs(pp[0].y - pp[1].y) < 1 ? bh * .5 : bh), px = ps.length === 2 && Math.abs(pp[0].y - pp[1].y) < 1 ? (Math.min(pp[0].x, pp[1].x) + bw + Math.max(pp[0].x, pp[1].x)) / 2 : pp[0].x + bw / 2;
            const kp = kids.map(k => P.get(k)), ky = Math.min(...kp.map(p => p.y)), bar = ky - vgap / 2, xs2 = kp.map(p => p.x + bw / 2);
            lines += `<path d="M${r2(px)} ${r2(py)}V${r2(bar)}M${r2(Math.min(px, ...xs2))} ${r2(bar)}H${r2(Math.max(px, ...xs2))}${kp.map(p => `M${r2(p.x + bw / 2)} ${r2(bar)}V${r2(p.y)}`).join('')}" stroke="#7a8794" stroke-width="1.2" fill="none"/>`; });
        shown.forEach(n => { const p = P.get(n.key); if (!p) return; const c = col(n.group), ink = '#1d1d1f', f2 = vertical ? clamp(Math.min(fs * .82, u * .42), 6, 14) : clamp(Math.min(fs * .88, bh / 3.1), 6, 15);
            const dash = n.group === 'ally' ? ' stroke-dasharray="4 3"' : '', fill = n.group === 'me' ? c : mixW(c, .8);
            boxes += `<g${n.pid ? ` data-dmo-pid="${n.pid}" style="cursor:pointer"` : ''}><title>${esc(`${n.name}${n.dates ? ' (' + n.dates + ')' : ''}${n.rel ? ' — ' + n.rel : ''}`)}</title><rect x="${r2(p.x)}" y="${r2(p.y)}" width="${r2(bw)}" height="${r2(bh)}" rx="${r2(clamp(num0(o.radius ?? 4), 0, 20))}" fill="${fill}" stroke="${c}" stroke-width="${n.group === 'me' ? 2.4 : 1.4}"${dash}/>`;
            const txt = n.group === 'me' ? contrastW(c) : ink;
            if (vertical) { const cx = p.x + bw / 2, cy = p.y + bh / 2; boxes += `<text x="${r2(cx)}" y="${r2(cy)}" font-size="${r2(f2)}" font-weight="700" fill="${txt}" text-anchor="middle" dominant-baseline="middle" transform="rotate(-90 ${r2(cx)} ${r2(cy)})">${esc(cut(n.name + (o.dates !== false && n.dates ? ' ' + n.dates : ''), bh - 8, f2))}</text>`; }
            else { boxes += TX(p.x + bw / 2, p.y + bh * (o.dates !== false && n.dates ? .36 : .5), cut(n.name, bw - 6, f2), {size: f2, weight: 700, anchor: 'middle', fill: txt}); if (o.dates !== false && n.dates) boxes += TX(p.x + bw / 2, p.y + bh * .7, cut(n.dates, bw - 6, f2 * .82), {size: f2 * .82, anchor: 'middle', fill: txt}); }
            boxes += '</g>'; });
        const H = 4 + gens.length * (bh + vgap) - vgap + 6, used = [...new Set(shown.map(n => n.group))];
        return {h: Math.max(H, num0(o.height) || 0), svg: lines + boxes, legend: Object.keys(KIN).filter(g => used.includes(g)).map(g => ({label: KIN[g][0], color: col(g)})),
            desc: T('Toute la parenté : {n} personnes sur {g} générations.', {n: shown.length, g: gens.length})};
    }
    const num0 = v => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
    const hexRgb = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
    const mixW = (c, t) => { const a = hexRgb(c); return a ? '#' + a.map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('') : c; };
    const contrastW = c => { const a = hexRgb(c); return a && (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 150 ? '#1d1d1f' : '#ffffff'; };
    const kinSample = () => {
        const P = (key, name, gen, dates, group, rel, fk = '', mk = '', sk = '', sex = '') => ({key, name, gen, dates, group, rel, fk, mk, sk, sex});
        return {o: {title: T('Toute la parenté de {name}', {name: 'Louise MAZAUD'})}, rows: [
            P('a1', 'Jean MAZAUD', -2, '1850–1921', 'anc', T('Grand-parent'), '', '', 'a2', 'h'), P('a2', 'Rose DURAND', -2, '1853–1930', 'anc', T('Grand-parent'), '', '', 'a1', 'f'),
            P('a3', 'Paul LACOMBE', -2, '1849–1915', 'anc', T('Grand-parent'), '', '', 'a4', 'h'), P('a4', 'Marie VALOMBRE', -2, '1855–1940', 'anc', T('Grand-parent'), '', '', 'a3', 'f'),
            P('u1', 'Henri MAZAUD', -1, '1876–1950', 'col', T('Oncle ou tante'), 'a1', 'a2', 'x1', 'h'), P('x1', 'Jeanne DURAND', -1, '1880–1962', 'ally', T('Alliés (conjoints)'), '', '', 'u1', 'f'),
            P('f', 'Pierre MAZAUD', -1, '1878–1944', 'anc', T('Parent'), 'a1', 'a2', 'm', 'h'), P('m', 'Anne LACOMBE', -1, '1882–1960', 'anc', T('Parent'), 'a3', 'a4', 'f', 'f'),
            P('u2', 'Léon LACOMBE', -1, '1885–1916', 'col', T('Oncle ou tante'), 'a3', 'a4', '', 'h'),
            P('c1', 'Marcel MAZAUD', 0, '1905–1980', 'col', T('Cousin germain'), 'u1', 'x1', '', 'h'), P('c2', 'Lucie MAZAUD', 0, '1908–1990', 'col', T('Cousin germain'), 'u1', 'x1', '', 'f'),
            P('me', 'Louise MAZAUD', 0, '1910–1995', 'me', T('La personne'), 'f', 'm', 'sp', 'f'), P('sp', 'André DURAND', 0, '1906–1978', 'ally', T('Alliés (conjoints)'), '', '', 'me', 'h'),
            P('s1', 'Jacques MAZAUD', 0, '1913–1999', 'sib', T('Frère ou sœur'), 'f', 'm', '', 'h'),
            P('k1', 'Claire DURAND', 1, '1935–2015', 'sib', T('Enfant'), 'sp', 'me', '', 'f'), P('k2', 'Michel DURAND', 1, '1938–2020', 'sib', T('Enfant'), 'sp', 'me', '', 'h')]};
    };
    const KAPP = {
        html: () => `<div class="h-dg-app ml-kin-app"><h4>👪 ${esc(T('Toute la parenté de quelqu’un de mon arbre'))}</h4><p class="muted">${esc(T('Autour de la personne : ses ascendants, ses frères et sœurs, ses oncles et tantes, ses cousins jusqu’au degré choisi, ses descendants et les conjoints de chacun, sur un seul dessin.'))}</p>
            <span class="pk-lab">${esc(T('La personne'))}</span>${pickHtml('ml_kin_root', startId())}
            <label>${esc(T('Jusqu’aux'))} <select data-ml-kin="up"><option value="1">${esc(T('frères et sœurs (les parents)'))}</option><option value="2" selected>${esc(T('cousins germains (les grands-parents)'))}</option><option value="3">${esc(T('cousins issus de germains (arrière-grands-parents)'))}</option><option value="4">${esc(T('cousins issus d’issus de germains'))}</option></select></label>${pc('Les cousins proches tiennent sur une page', 'Plus loin, le dessin devient très grand')}
            <label>${esc(T('Ses descendants'))} <select data-ml-kin="down"><option value="0">${esc(T('Aucun'))}</option><option value="1" selected>${esc(T('Ses enfants'))}</option><option value="2">${esc(T('Enfants et petits-enfants'))}</option><option value="3">${esc(T('Trois générations'))}</option></select></label>
            <label class="checkbox-line"><input type="checkbox" data-ml-kin="spouses" checked> ${esc(T('Les alliés (conjoints)'))}</label>${pc('On voit qui a épousé qui', 'Une case de plus par couple')}
            <details><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary>
              <label class="checkbox-line"><input type="checkbox" data-ml-kin="extra"> ${esc(T('Aussi les enfants des cousins'))}</label>${pc('Toute la génération suivante', 'Beaucoup plus de cases')}
              <label>${esc(T('Personnes'))} <select data-ml-kin="alive"><option value="">${esc(T('Tous (vivants compris)'))}</option><option value="dead">${esc(T('Vivants et fiches confidentielles masqués'))}</option></select></label>${pc('Masqués : le dessin peut sortir de l’ordinateur', 'Les cases des vivants restent sans nom')}
            </details>
            <button type="button" class="button small" data-ml-kin-go>${esc(T('Prendre dans mon arbre'))}</button><p class="muted" data-ml-kin-msg aria-live="polite"></p></div>`,
        bind: (pane, io) => {
            const btn = pane.querySelector('[data-ml-kin-go]'), msg = pane.querySelector('[data-ml-kin-msg]'); if (!btn) return;
            btn.addEventListener('click', async () => {
                btn.disabled = true; if (msg) msg.innerHTML = UI().spinner ? UI().spinner(T('Lecture de ta généalogie…'), {inline: true}) : '';
                try {
                    const tr = await tree(), v = k => pane.querySelector(`[data-ml-kin="${k}"]`), id = pickVal(pane, 'ml_kin_root') || startId() || tr.people.find(p => p.start)?.id;
                    if (!tr._ml.byId.get(id)) throw new Error(T('Choisis la personne.'));
                    const r = kinRows(tr, id, {up: Number(v('up')?.value) || 2, down: Number(v('down')?.value) || 0, extra: v('extra')?.checked ? 1 : 0, spouses: v('spouses')?.checked !== false, alive: v('alive')?.value || ''});
                    if (r.rows.length < 2) throw new Error(T('Pas assez de parents connus pour cette personne.'));
                    const s = io.spec(), p = tr._ml.byId.get(id); s.rows = r.rows; s.o = {...(s.o || {}), title: T('Toute la parenté de {name}', {name: v('alive')?.value === 'dead' && masked(p) ? maskName(p) : nm(p)})}; io.apply(s);
                    if (msg) msg.textContent = r.truncated ? T('{n} personnes prises dans ta base (les 600 premières).', {n: r.rows.length}) : T('{n} personnes prises dans ta base.', {n: r.rows.length});
                } catch (e) { if (msg) msg.textContent = '⚠️ ' + (e.message || e); } finally { btn.disabled = false; }
            });
        },
    };
    function registerKind() {
        const R = ext.diagramRender; if (!R?.KINDS || R.KINDS.kinall) return !!R?.KINDS;
        const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
        R.KINDS.kinall = {icon: '👪', label: 'Toute la parenté (un seul dessin)', group: 'Généalogie', render: kinRender, legend: 'bottom', fromApp: KAPP,
            help: 'Autour d’une personne : ses ascendants, frères et sœurs, oncles et tantes, cousins, descendants et alliés, sur un même dessin. Les parents au-dessus, les enfants dessous, les couples reliés.',
            grids: [{key: 'rows', label: 'Les personnes (génération : 0 = la personne, −1 = parents, 1 = enfants…)', cols: [C('name', 'Nom'), C('gen', 'Génération', 'number'), C('dates', 'Dates'), C('rel', 'Lien'), C('father', 'Père (nom)'), C('mother', 'Mère (nom)'), C('spouse', 'Conjoint (nom)'),
                C('group', 'Groupe', 'select', {choices: [['me', 'La personne'], ['anc', 'Ascendant'], ['sib', 'Frère, sœur, descendant'], ['col', 'Oncle, tante, cousin'], ['ally', 'Allié (conjoint)']]}), C('sex', 'Sexe', 'select', {choices: [['', '?'], ['h', 'Homme'], ['f', 'Femme']]})]}],
            options: [C('dates', 'Les dates dans les cases', 'check', {def: true}), C('allies', 'Les alliés (conjoints)', 'check', {def: true}),
                C('meColor', 'Couleur de la personne', 'color', {def: KIN.me[1]}), C('ancColor', 'Couleur des ascendants', 'color', {def: KIN.anc[1]}), C('sibColor', 'Couleur des frères, sœurs et descendants', 'color', {def: KIN.sib[1]}), C('colColor', 'Couleur des oncles, tantes et cousins', 'color', {def: KIN.col[1]}), C('allyColor', 'Couleur des alliés', 'color', {def: KIN.ally[1]}),
                C('boxHeight', 'Hauteur d’une case', 'range', {unit: 'px', min: 24, max: 90, def: 42}), C('gap', 'Écart entre générations', 'range', {unit: 'px', min: 10, max: 120, def: 32}), C('radius', 'Coins arrondis', 'range', {unit: 'px', min: 0, max: 20, def: 4}), C('height', 'Hauteur au moins', 'number', {unit: 'px', min: 0, max: 3000})],
            sample: kinSample};
        return true;
    }
    if (!registerKind()) { let n = 0; const t = setInterval(() => { if (registerKind() || ++n > 60) clearInterval(t); }, 250); }
    // « Graphique » (heritage-diagram-graphique.js) : des points de départ tout prêts qui règlent les choix de « Depuis l'app »
    const kinPresets = () => { const G = ext.diagramGraphique; if (!G?.PANELS || G.PANELS.kinall) return; const K = k => `[data-ml-kin="${k}"]`;
        G.PANELS.kinall = [
            [T('Jusqu’aux cousins germains, avec ses enfants'), {[K('up')]: '2', [K('down')]: '1', [K('spouses')]: true}],
            [T('Parents, frères et sœurs seulement'), {[K('up')]: '1', [K('down')]: '0', [K('spouses')]: false}],
            [T('Jusqu’aux cousins issus de germains, avec les alliés'), {[K('up')]: '3', [K('down')]: '1', [K('spouses')]: true}],
            [T('Ses descendants sur trois générations, avec les alliés'), {[K('up')]: '1', [K('down')]: '3', [K('spouses')]: true}]]; };
    kinPresets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', kinPresets);

    ext.manquesLivres = {labels, sosaMap, chainModel, tableSvg, souches, kinRows, kinLayout, kinRender, kinWord, idx, NUM}; // pour les essais
})();
