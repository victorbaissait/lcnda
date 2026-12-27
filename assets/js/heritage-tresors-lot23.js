/**
 * ✨ Trésors — lot 23 (1/2). Les aides communes du lot (ext.L23) sont ici, lues par heritage-tresors-lot23b.js ; celles des lots 21
 * (ext.L21) et 22 (ext.L22) sont reprises telles quelles. Serveur : lib/tresors_lot23.php (api tresor23, lecture seule).
 * Nouveaux ici : 🃏 Le memory des portraits à imprimer (le jeu existait déjà à l'écran, 🎲 Jeux : ici, à l'écran dans le trésor et
 * en cartes à découper), 🎵 La chanson des prénoms (couplets à trous sur des airs anciens du domaine public), 📆 « Une année dans la
 * vie de… », 🍽 Le plan de table des cousins (le plan par branche existait déjà dans la Cousinade, Jour J : ici, les branches
 * mélangées et une table par ancêtre), 🧵 Le motif d'arbre pour le tissu (une tuile qui se répète sans raccord visible),
 * 📍 L'affiche « Nous venons de… », 🂡 Les métiers de la famille en cartes à jouer.
 * Les trésors qui existaient déjà et qu'on améliore (ext.L23.enhance : une partie « ➕ » ajoutée sous la page, l'original ne
 * bouge pas) sont dans heritage-tresors-lot23b.js.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe ; les jeux aussi sans les personnes
 * « respect », H.play) ; le plan de table : les invités sont tapés à la main (jamais lus dans les fiches), gardés sur cet
 * ordinateur, et cachés en consultation ; consultation : lecture seule ; les réglages de chaque trésor sont gardés sous
 * « genealogie-tresors-lot23 » (réglages enregistrés) ; couleurs : UI.colorField ; rien ne part sur Internet ; pas de marques.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21, L22 = () => ext.L22;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes du lot 23 (ext.L23) ═════════ */
    const STYLE = `.h-l23-plus{margin:18px 0 0;padding:12px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l23-plus>h3{margin:0 0 6px}
.h-l23-plus+.h-l23-plus{margin-top:14px}
.h-l23-tools{margin:8px 0}
.h-l23-form{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end;margin:0 0 10px}
.h-l23-form>label{display:grid;gap:5px;font-size:13px;min-width:0;max-width:100%}
.h-l23-form input:not([type=checkbox]),.h-l23-form select,.h-l23-form textarea{max-width:100%;min-width:0}
.h-l23-mem{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(30%,110px),1fr));gap:8px;margin:8px 0}
.h-l23-mem button{aspect-ratio:1/1;border:2px solid var(--ink,#111);background:var(--blue,#2a7de1);color:var(--on-blue,#fff);font:inherit;font-size:13px;cursor:pointer;padding:4px;min-width:0;overflow:hidden;border-radius:0;display:flex;align-items:center;justify-content:center;text-align:center;overflow-wrap:anywhere}
.h-l23-mem button.is-up,.h-l23-mem button.is-ok{background:#fff;color:#111}
.h-l23-mem button.is-ok{box-shadow:inset 0 0 0 4px #1e6b3a}
.h-l23-mem img{width:100%;height:100%;object-fit:cover;display:block}
.h-l23-cw{display:grid;gap:0;max-width:100%;overflow:auto;margin:8px 0}
.h-l23-cw input{width:100%;aspect-ratio:1/1;min-width:0;padding:0;text-align:center;font:700 15px system-ui,sans-serif;text-transform:uppercase;border:1px solid #111;border-radius:0;background:#fff;color:#111}
.h-l23-cw span{display:block;aspect-ratio:1/1;background:var(--ink,#111)}
.h-l23-cw .is-ok{background:#d9f2dc}.h-l23-cw .is-ko{background:#f8d4d0}
.h-l23-cw-cell{position:relative;min-width:0}.h-l23-cw-cell small{position:absolute;left:1px;top:0;font-size:8px;color:#555;pointer-events:none}
.h-l23-pz{display:grid;gap:2px;max-width:min(100%,480px);margin:8px 0;background:var(--ink,#111);border:2px solid var(--ink,#111)}
.h-l23-pz button{aspect-ratio:1/1;border:0;padding:0;cursor:pointer;background-repeat:no-repeat;min-width:0;border-radius:0}
.h-l23-pz button[aria-pressed="true"]{outline:4px solid #2a7de1;outline-offset:-4px}
.h-l23-big{font-size:clamp(18px,4vw,26px);font-weight:800;font-family:Georgia,serif;margin:6px 0}
.h-l23-story p{margin:0 0 8px;line-height:1.5}`;
    const css = () => { L22().css(); if (document.getElementById('h-l23-css')) return; const st = document.createElement('style'); st.id = 'h-l23-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const X = ext.L23 = {css, N, esc, i18n};
    X.ro = () => H().ro();
    X.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    X.get = (T, what) => T.api('tresor23', {what});
    /** les réglages de chaque trésor du lot : un seul réglage gardé (« genealogie-tresors-lot23 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot23';
    X.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    X.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    X.colorSlot = (name, label, def) => `<div class="h-l22-colf"><span class="pk-lab">${esc(label)}</span><span data-l23-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    X.color = (form, name, def = '#1f4e9a') => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés, et les garde à chaque changement ; skip : les champs à ne pas garder */
    X.setup = (form, key, skip = []) => {
        const saved = X.pref(key), U = window.LCNDA_UI, colors = new Set();
        form.querySelectorAll('[data-l23-color]').forEach(sl => { const n = sl.dataset.l23Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            if (skip.includes(n)) return;
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if (sg.querySelector(`[data-v="${window.CSS?.escape ? CSS.escape(String(v)) : String(v)}"]`)) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || el.type === 'file') return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (!el.name || skip.includes(el.name) || el.type === 'file' || el.type === 'submit' || el.type === 'button') return; o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); X.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l23); form._l23 = setTimeout(save, 400); });
        return saved;
    };
    X.first = p => String(p?.first || '').split(/[\s-]/)[0] || '';
    X.short = s => String(s || '').split(',')[0].trim();
    /** les ancêtres qu'on peut imprimer (la personne de départ et ses ancêtres) ; s'il n'y en a pas : toutes les fiches imprimables */
    X.lineage = (T, tr, gens = 12, fn = null) => { const ok = fn || H().safe, l = H().lineage(T, tr, gens, ok); return l.length > 1 ? l : tr.people.filter(ok).map(p => ({p, gen: 0})); };
    /** les villages d'origine (lieux de naissance des ancêtres), du plus fréquent au moins fréquent → [{id, name, lat, lng, people}] */
    X.villages = (T, tr) => { const m = new Map();
        X.lineage(T, tr).forEach(({p}) => { const pl = p.bplace && tr.places[p.bplace]; if (!pl) return; if (!m.has(p.bplace)) m.set(p.bplace, {id: p.bplace, name: X.short(pl.name), full: pl.name, lat: pl.lat, lng: pl.lng, people: []}); m.get(p.bplace).people.push(p); });
        return [...m.values()].sort((a, b) => b.people.length - a.people.length || a.name.localeCompare(b.name, 'fr')); };
    /** des boutons sous une partie (imprimer, exporter…) : [{label, run, attrs}] */
    X.tools = (box, T, items) => { const bar = document.createElement('div'); bar.className = 'h-l22-row h-tr-noprint h-l23-tools';
        items.filter(Boolean).forEach(it => { const b = document.createElement('button'); b.type = 'button'; b.className = it.primary ? 'button' : 'button secondary'; b.textContent = it.label; Object.entries(it.attrs || {}).forEach(([k, v]) => b.setAttribute(k, v));
            b.addEventListener('click', async () => { try { await it.run(); } catch (err) { T.toast(err?.message || String(err), 'error'); } }); bar.appendChild(b); });
        box.appendChild(bar); return bar; };
    X.svgBlob = async svg => new Blob([await H().inline(svg)], {type: 'image/svg+xml'});
    X.txt = s => new Blob([s], {type: 'text/plain;charset=utf-8'});
    /** les métiers rangés en quatre familles (pour les cartes à jouer et les 7 familles) */
    X.TRADES = [['terre', '♣', N('La terre'), /cultiv|labour|agricult|fermier|vigner|jardin|berger|m[ée]tayer|journal|meuni|bouvier|p[âa]tre|bûcheron|bucheron|horticult|maraîch|propri[ée]taire|ménager/i],
        ['main', '♠', N('Les mains habiles'), /forger|menuis|charpent|ma[çc]on|sabot|tailleu|cordonn|tisser|tisseu|charron|tonneli|boulang|bouch|serrur|couvreu|peintre|ébénist|potier|tanneu|maréchal|mécani|ouvri|tourneu|chaudronn|plâtri|vanni/i],
        ['echange', '♦', N('Le commerce'), /march|commer|auberg|n[ée]goci|[ée]pici|cafet|voitur|colport|bouti|h[ôo]tel|vend|meuni|roulier|camionn|transport/i],
        ['service', '♥', N('Au service des autres'), /institu|profess|employ|facteur|gendarm|soldat|militair|chemin|infirm|secr[ée]t|garde|m[ée]decin|sage-femme|nourric|domesti|servant|couturi|lingèr|lavandi|repasseu|clerc|notair|maire|instit|postier|douanier|cuisini/i]];
    X.trade = occ => { const o = String(occ || ''); if (!o.trim()) return null; for (const t of X.TRADES) if (t[3].test(o)) return t[0]; return 'main'; };
    /** une petite carte en millimètres (x, y, w, h), sans fond de carte : les points → svg */
    X.miniMap = (pts, x0, y0, w, h, {color = '#b3261e', labels = 12, font = 3.2} = {}) => {
        const ok = pts.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)); if (!ok.length) return '';
        let [a, b, c, d] = [Math.min(...ok.map(p => p.lat)), Math.max(...ok.map(p => p.lat)), Math.min(...ok.map(p => p.lng)), Math.max(...ok.map(p => p.lng))];
        const pa = Math.max(0.3, (b - a) * 0.15), po = Math.max(0.5, (d - c) * 0.15); a -= pa; b += pa; c -= po; d += po;
        const k = Math.cos(((a + b) / 2) * Math.PI / 180), s = Math.min(w / ((d - c) * k), h / (b - a)), r = H().r;
        const PX = lng => r(x0 + (lng - c) * k * s + (w - (d - c) * k * s) / 2), PY = lat => r(y0 + (b - lat) * s + (h - (b - a) * s) / 2), max = Math.max(...ok.map(p => p.n || 1));
        return ok.map((p, i) => { const rr = r(1.6 + 3.4 * Math.sqrt((p.n || 1) / max)); return `<circle cx="${PX(p.lng)}" cy="${PY(p.lat)}" r="${rr}" fill="${color}" fill-opacity=".8" stroke="#111" stroke-width="0.3"/>${i < labels ? `<text x="${r(PX(p.lng) + rr + 1)}" y="${r(PY(p.lat) + 1.1)}" font-size="${font}" fill="#111">${H().x(p.label || '')}</text>` : ''}`; }).join('');
    };

    /* ═════════ ＋ Améliorer un trésor qui existe déjà : une partie de plus, sous la page (l'original ne bouge pas) ═════════ */
    const ENH = new Map();
    /** enhance(clé, {icon, title, note, render(box, T)}) : ajoutée sous le trésor existant (s'il n'existe pas : rien) */
    X.enhance = (key, o) => {
        const f = F.find(x => x.key === key); if (!f) return false;
        if (!ENH.has(key)) { ENH.set(key, []); const orig = f.render;
            f.render = async (host, T) => {
                css(); host.innerHTML = ''; const top = document.createElement('div'); top.dataset.l23Orig = key; host.appendChild(top);
                await orig(top, T);
                for (const e of ENH.get(key)) { const box = document.createElement('section'); box.className = 'h-l23-plus'; box.dataset.l23Plus = e.id;
                    box.innerHTML = `<h3>${esc(e.icon)} ${esc(i18n(e.title))}</h3>${e.note ? `<p class="h-l21-note">${esc(i18n(e.note))}</p>` : ''}<div data-l23-body></div>`; host.appendChild(box);
                    try { await e.render(box.querySelector('[data-l23-body]'), T); } catch (err) { console.error(err); box.querySelector('[data-l23-body]').innerHTML = T.empty(i18n('Impossible de dessiner : {err}', {err: err.message || err}), {icon: '⛔'}); } }
            }; }
        ENH.get(key).push(o); return true;
    };

    /* ═════════ 🃏 1. Le memory des portraits (à l'écran et à imprimer) ═════════ */
    X.memoryPairs = (T, tr, n, seed) => { const R = T.rng(seed), pool = tr.people.filter(H().play).filter(p => X.first(p) && (p.portrait || p.by));
        const withFace = pool.filter(p => p.portrait), rest = pool.filter(p => !p.portrait), pick = [...withFace, ...rest].map(p => ({p, k: R() + (p.portrait ? 0 : 1)})).sort((a, b) => a.k - b.k).slice(0, n).map(x => x.p);
        return pick; };
    async function renderMemory(host, T, opt = {}) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), L31 = ext.L31; // 🧠 lot 31 : le mode « voix » (les sons du 🎧 mur des voix, ext.L31.voices)
        let voices = null; const loadVoices = async () => { if (!voices) voices = L31 ? await L31.voices(T, tr) : []; return voices; };
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le memory existait déjà à l’écran (🎲 Jeux) : ici, une partie rapide avec les ancêtres disparus, et les cartes à imprimer et découper (le dos aussi).'))}</p>
            <form class="h-l21-panel h-l23-form h-tr-noprint" data-mem-form data-lc-nosubmit><label>${esc(i18n('Nombre de paires'))}<input type="number" name="n" min="3" max="12" value="6" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Les paires'))}</span>${H().seg('kind', [['nom', i18n('Portrait et nom')], ['double', i18n('Deux fois le portrait')], ['annee', i18n('Portrait et année de naissance')], ...(L31 ? [['voix', i18n('La voix et le portrait')]] : [])], opt.kind || 'nom')}</div>
                ${X.colorSlot('back', i18n('Le dos des cartes'), '#1f4e9a')}<input type="hidden" name="seed" value="${Date.now() % 100000}"></form>
            <p data-mem-score aria-live="polite"></p><div class="h-l23-mem" data-mem-grid></div>`;
        const form = host.querySelector('[data-mem-form]'), grid = host.querySelector('[data-mem-grid]'), score = host.querySelector('[data-mem-score]'); X.setup(form, 'memory-portraits', ['seed']);
        if (opt.kind) form.querySelectorAll('[data-seg="kind"] [data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === opt.kind)));
        let cards = [], up = [], moves = 0, found = 0, lock = false, people = [], voiceOf = new Map(), lastPair = '';
        const opts = () => ({n: Math.max(3, Math.min(12, Number(form.elements.n.value) || 6)), kind: H().segVal(form, 'kind') || 'nom', seed: Number(form.elements.seed.value) || 1, back: X.color(form, 'back', '#1f4e9a')});
        const face = (c, big = false) => (c.side === 'voix' ? `<span style="font-size:${big ? 34 : 28}px" aria-hidden="true">🔊</span>` : c.side === 'face' ? (T.portraitUrl(c.p) ? `<img src="${esc(T.portraitUrl(c.p))}" alt="${esc(T.name(c.p))}">` : `<span style="font-size:${big ? 28 : 22}px;font-weight:800">${esc((c.p.first || '?')[0] + (c.p.last || '')[0])}</span>`)
            : c.side === 'annee' ? `<span style="font-size:22px;font-weight:800">${esc(String(c.p.by || '?'))}</span>` : `<span>${esc(T.name(c.p))}</span>`);
        const build = async () => { const o = opts(); L31?.stopClip(); const R = T.rng(o.seed + 7);
            if (o.kind === 'voix') { const vs = (await loadVoices()).map(v => ({v, k: R()})).sort((a, b) => a.k - b.k).slice(0, o.n).map(x => x.v); people = vs.map(v => v.p); voiceOf = new Map(vs.map(v => [v.p.id, v])); }
            else people = X.memoryPairs(T, tr, o.n, o.seed);
            cards = people.flatMap(p => [{p, side: 'face'}, {p, side: o.kind === 'voix' ? 'voix' : o.kind === 'double' ? 'face' : o.kind === 'annee' ? 'annee' : 'nom'}]).map(c => ({...c, k: R()})).sort((a, b) => a.k - b.k).map((c, i) => ({...c, i, ok: false}));
            up = []; moves = 0; found = 0; draw(); };
        const draw = () => { const o = opts();
            if (people.length < 3) { grid.innerHTML = ''; score.innerHTML = o.kind === 'voix' ? T.empty(i18n('Il faut au moins trois voix rattachées à une personne dans le mur des voix.'), {icon: '🧠', hint: i18n('Dans 🎧 Le mur des voix, les entretiens et les sons ajoutés avec une personne.')}) : T.empty(i18n('Il faut au moins trois ancêtres disparus pour jouer.'), {icon: '🃏'}); return; }
            score.textContent = (found === people.length ? i18n('Bravo ! Toutes les paires en {n} coups.', {n: String(moves)}) : i18n('Coups : {n} · paires trouvées : {f} sur {t}', {n: String(moves), f: String(found), t: String(people.length)})) + (lastPair ? ` · ${lastPair}` : '');
            grid.innerHTML = cards.map(c => `<button type="button" data-mem-card="${c.i}" class="${c.ok ? 'is-ok' : up.includes(c.i) ? 'is-up' : ''}" style="${c.ok || up.includes(c.i) ? '' : `background:${o.back}`}" aria-label="${esc(c.ok || up.includes(c.i) ? T.name(c.p) : i18n('Carte retournée'))}">${c.ok || up.includes(c.i) ? face(c) : '✦'}</button>`).join(''); };
        grid.addEventListener('click', e => { const b = e.target.closest('[data-mem-card]'); if (!b || lock) return; const c = cards[Number(b.dataset.memCard)]; if (c.ok || up.includes(c.i)) return;
            up.push(c.i); if (c.side === 'voix') { const v = voiceOf.get(c.p.id); if (v) L31.playClip(v.src, 6); }
            if (up.length === 2) { moves++; const [a, z] = up.map(i => cards[i]);
                if (a.p.id === z.p.id) { a.ok = z.ok = true; found++; up = []; const v = voiceOf.get(a.p.id); lastPair = v ? `🔊 ${T.name(a.p)}${v.year ? ` (${v.year})` : ''} — « ${v.title} »` : ''; draw(); if (found === people.length) T.toast(i18n('Bravo ! Toutes les paires en {n} coups.', {n: String(moves)}), 'success'); return; }
                draw(); lock = true; setTimeout(() => { up = []; lock = false; draw(); }, 900); return; }
            draw(); });
        form.addEventListener('change', build); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(build, 0); });
        const pages = () => { const o = opts(), r = H().r, x = H().x, all = people.flatMap(p => [{p, side: 'face'}, {p, side: o.kind === 'double' ? 'face' : o.kind === 'annee' ? 'annee' : 'nom'}]);
            if (o.kind === 'voix') o.kind = 'nom'; // (une voix ne s'imprime pas : les cartes portrait et nom)
            const card = c => (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="45" height="45" fill="#fff" stroke="#111" stroke-width="0.4"/>${c.side === 'face' ? H().face(T, c.p, r(cx + 3), r(cy + 3), 39, 39)
                : c.side === 'annee' ? `<text x="${r(cx + 22.5)}" y="${r(cy + 27)}" text-anchor="middle" font-size="12" font-weight="700">${x(c.p.by || '?')}</text>` : H().lines(r(cx + 22.5), r(cy + 20), H().wrap(T.name(c.p), 14).slice(0, 3), 4.4, 1.25, 'text-anchor="middle" font-weight="700"')}</g>`;
            const back = () => (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="45" height="45" fill="${o.back}" stroke="#111" stroke-width="0.4"/><text x="${r(cx + 22.5)}" y="${r(cy + 26)}" text-anchor="middle" font-size="10" fill="#fff">✦</text></g>`;
            const fronts = L22().sheet(all.map(card), 4, 5, 45, 45, 3), backs = L22().sheet(all.map(back), 4, 5, 45, 45, 3);
            return fronts.flatMap((f, i) => [f, backs[i]]); };
        T.actions(host, {primary: {label: i18n('🎲 Une autre partie'), attrs: 'data-mem-new', run: () => { form.elements.seed.value = String(Date.now() % 100000); build(); }},
            print: {attrs: 'data-l21-print', title: i18n('Les cartes recto verso, à découper'), run: () => { if (people.length >= 3) H().print(i18n('Le memory des portraits'), pages()); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: 'memory-portraits.svg', make: async () => (people.length >= 3 ? H().inline(pages()[0]) : null), media: false}],
            more: [{label: i18n('🎲 Le memory des Jeux'), run: () => A().setModule('jeu')}]});
        build();
    }
    X.renderMemory = renderMemory; // 🧠 lot 31 : la carte « Le memory des voix » ouvre cette page en mode voix
    F.push({key: 'memory-portraits', group: 'jouer', icon: '🃏', title: 'Le memory des portraits', desc: 'Retrouver les paires : un portrait et son nom, ou son année de naissance. Une partie à l’écran, et les cartes à imprimer.', render: renderMemory});
    ext.tresorRelated['memory-portraits'] = [[i18n('🗺️ Le mémory des lieux'), () => ext.tresors.open('memory-lieux')]];

    /* ═════════ 🎵 2. La chanson des prénoms (couplets à trous) ═════════ */
    const AIRS = {
        lune: [N('Air ancien : « Au clair de la lune »'), N('Au clair de la lune, / Mon ami {p1}, / Né à {v1}, / On pense à toi. / {p2} et {p3} / Chantaient le soir, / Toute la famille / Vient les revoir.')],
        jacques: [N('Air ancien : « Frère Jacques »'), N('{p1}, {p1}, / Dors-tu ? Dors-tu ? / À {v1} on t’appelle, / À {v1} on t’appelle, / {p2}, {p3} ! / {p2}, {p3} !')],
        ronde: [N('Air ancien : « Il était une bergère »'), N('Il était un(e) {m1}, / Et ron et ron, petit patapon, / Il était un(e) {m1}, / Qu’on appelait {p1}, ron, ron, / Qu’on appelait {p1}. / Né(e) à {v1}, ron, ron, / Avec {p2} et {p3}.')]};
    X.song = (T, tr, air, n, seed) => {
        const R = T.rng(seed), pool = X.lineage(T, tr, 12, H().play).map(x => x.p).filter(p => X.first(p)).map(p => ({p, k: R()})).sort((a, b) => a.k - b.k).map(x => x.p);
        const tpl = i18n(AIRS[air]?.[1] || AIRS.lune[1]), verses = [], holes = [];
        for (let v = 0; v < n && pool.length; v++) { const ps = [0, 1, 2].map(k => pool[(v * 3 + k) % pool.length]), v1 = X.short(T.place(tr, ps[0].bplace)) || i18n('au village'), m1 = String(ps[0].occ || '').toLowerCase() || i18n('paysan');
            const vals = {p1: X.first(ps[0]), p2: X.first(ps[1]), p3: X.first(ps[2]), v1, m1};
            verses.push({text: tpl, vals, who: ps}); Object.values(vals).forEach(w => holes.push(w)); }
        return {verses, holes: [...new Set(holes)]};
    };
    async function renderSong(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree();
        if (X.lineage(T, tr, 12, H().play).length < 2) { host.innerHTML = T.empty(i18n('Il faut quelques ancêtres disparus avec un prénom.'), {icon: '🎵'}); return; }
        const fam = (H().startSafe(T, tr)?.last || '').toUpperCase();
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Des couplets nouveaux sur des airs anciens que tout le monde connaît (du domaine public), avec les prénoms, les villages et les métiers des ancêtres. À trous : chacun complète, puis on chante ensemble.'))}</p>`,
            controls: `<label>${esc(i18n('L’air'))}<select name="air">${Object.entries(AIRS).map(([k, [l]]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label>
                <label>${esc(i18n('Couplets'))}<input type="number" name="n" min="1" max="6" value="3" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Les trous'))}</span>${H().seg('mode', [['trous', i18n('À trous (avec la première lettre)')], ['plein', i18n('Complet')]], 'trous')}</div>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('La chanson de la famille {name}', {name: fam || 'MAZAUD'}))}"></label>
                ${X.colorSlot('ink', i18n('La couleur'), '#6a1b4d')}<input type="hidden" name="seed" value="${Date.now() % 100000}">`,
            primary: {label: i18n('🎲 D’autres prénoms'), attrs: 'data-song-new', run: () => { c.form.elements.seed.value = String(Date.now() % 100000); c.redraw(); }},
            draw: form => {
                const air = form.elements.air.value, n = Math.max(1, Math.min(6, Number(form.elements.n.value) || 3)), holes = H().segVal(form, 'mode') !== 'plein', ink = X.color(form, 'ink', '#6a1b4d'), x = H().x;
                const s = X.song(T, tr, air, n, Number(form.elements.seed.value) || 1); if (!s.verses.length) return null;
                const fill = (t, vals) => t.replace(/\{(\w+)\}/g, (m, k) => (vals[k] == null ? m : holes ? `${String(vals[k])[0] || ''}${'_'.repeat(Math.max(4, String(vals[k]).length + 2))}` : vals[k]));
                const title = form.elements.title.value.trim() || i18n('La chanson des prénoms');
                let y = 44, page = `<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(title)}</text><text x="105" y="31" text-anchor="middle" font-size="4" font-style="italic" fill="#555">${x(i18n(AIRS[air]?.[0] || ''))}</text>`; const pages = [];
                s.verses.forEach((v, i) => { const lines = fill(v.text, v.vals).split(' / '), h = lines.length * 6.2 + 10; if (y + h > 280) { pages.push(H().a4(page)); page = ''; y = 22; }
                    page += `<text x="24" y="${y}" font-size="4.4" font-weight="700" fill="${ink}">${x(i18n('Couplet {n}', {n: String(i + 1)}))}</text>${H().lines(30, y + 8, lines, 5, 1.24)}`; y += h + 6; });
                if (holes) { if (y > 250) { pages.push(H().a4(page)); page = ''; y = 22; } page += `<line x1="20" y1="${y}" x2="190" y2="${y}" stroke="#999" stroke-width="0.3" stroke-dasharray="2 1.5"/><text x="105" y="${y + 7}" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Les mots à retrouver (à plier) : {list}', {list: s.holes.join(' · ')}))}</text>`; }
                pages.push(H().a4(page));
                return {pages, title, name: 'chanson-des-prenoms', text: `${title}\n${i18n(AIRS[air]?.[0] || '')}\n\n${s.verses.map((v, i) => `${i18n('Couplet {n}', {n: String(i + 1)})}\n${fill(v.text, v.vals).split(' / ').join('\n')}`).join('\n\n')}${holes ? `\n\n${i18n('Les mots à retrouver (à plier) : {list}', {list: s.holes.join(' · ')})}` : ''}\n`};
            },
            more: [{label: i18n('📄 Les paroles (TXT)'), attrs: 'data-song-txt', run: () => { if (c.last?.text) T.download('chanson-des-prenoms.txt', X.txt(c.last.text)); }}]});
        X.setup(c.form, 'chanson-prenoms', ['seed']);
    }
    F.push({key: 'chanson-prenoms', group: 'creer', icon: '🎵', title: 'La chanson des prénoms', desc: 'Des couplets à trous sur des airs anciens que tout le monde connaît, avec les prénoms, les villages et les métiers des ancêtres : on complète, puis on chante.', render: renderSong});
    ext.tresorRelated['chanson-prenoms'] = [[i18n('🎶 Les chansons de la famille'), () => ext.tresors.open('chansons')]];

    /* ═════════ 📆 3. « Une année dans la vie de… » ═════════ */
    /** les faits datés d'une année autour d'une personne → [{m, text}] (m : le mois, ou 13 si inconnu) */
    X.yearFacts = (T, tr, p, Y) => {
        const out = [], ok = H().safe, mo = d => (d ? Number(d.slice(5, 7)) || 13 : 13), age = T.ageAt(p, null, Y), at = id => (id ? ' ' + T.at(X.short(T.place(tr, id))) : '');
        const add = (m, text) => out.push({m, text});
        if (p.by === Y) add(mo(p.bd), T.g(p, '{name} naît{where}.', '{name} naît{where}.', {name: T.name(p), where: at(p.bplace)}));
        (tr.evBy.get('p' + p.id) || []).filter(e => e.y === Y && !['BIRT', 'DEAT', 'CHR', 'BAPM'].includes(e.tag)).forEach(e => add(mo(e.d), `${e.label}${e.what ? ' : ' + e.what : ''}${at(e.place)}.`));
        (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (f.my === Y && ok(o)) add(mo(f.md), T.g(p, '{name} épouse {other}{where}.', '{name} épouse {other}{where}.', {name: X.first(p), other: T.name(o), where: at(f.mplace)}));
            f.children.map(k => tr.byId.get(k)).filter(ok).forEach(k => { if (k.by === Y) add(mo(k.bd), T.g(k, 'Naissance de son fils {name}{where}.', 'Naissance de sa fille {name}{where}.', {name: T.name(k), where: at(k.bplace)})); if (k.dy === Y) add(mo(k.dd), T.g(k, 'Son fils {name} meurt.', 'Sa fille {name} meurt.', {name: T.name(k)}));
                (tr.fams.get(k.id) || []).forEach(kf => { if (kf.my === Y) { const ko = tr.byId.get(kf.a === k.id ? kf.b : kf.a); if (ok(ko)) add(mo(kf.md), i18n('{name} se marie avec {other}.', {name: X.first(k), other: T.name(ko)})); } }); }); });
        [tr.byId.get(p.father), tr.byId.get(p.mother)].filter(ok).forEach(q => { if (q.dy === Y) add(mo(q.dd), T.g(q, 'Son père, {name}, meurt{where}.', 'Sa mère, {name}, meurt{where}.', {name: T.name(q), where: at(q.dplace)})); });
        const sibs = tr.people.filter(s => s.id !== p.id && ok(s) && ((p.father && s.father === p.father) || (p.mother && s.mother === p.mother)));
        sibs.forEach(s => { if (s.by === Y) add(mo(s.bd), T.g(s, 'Naissance de son frère {name}.', 'Naissance de sa sœur {name}.', {name: X.first(s)})); if (s.dy === Y) add(mo(s.dd), T.g(s, 'Son frère {name} meurt.', 'Sa sœur {name} meurt.', {name: X.first(s)})); });
        if (p.dy === Y) add(mo(p.dd), T.g(p, '{name} meurt{where}, à {n} ans.', '{name} meurt{where}, à {n} ans.', {name: T.name(p), where: at(p.dplace), n: String(age ?? '?')}));
        return out.sort((a, b) => a.m - b.m);
    };
    async function renderYear(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), people = tr.people.filter(p => H().safe(p) && p.by);
        if (!people.length) { host.innerHTML = T.empty(i18n('Il faut un ancêtre disparu avec une date de naissance.'), {icon: '📆'}); return; }
        const pr = X.pref('annee-vie'), st = H().startSafe(T, tr), def = tr.byId.get(Number(pr.who)) && H().safe(tr.byId.get(Number(pr.who))) ? tr.byId.get(Number(pr.who)) : (st && st.by ? st : people[0]);
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le récit d’une année, tiré seulement des faits datés des fiches : son âge, ce qui arrive à ses proches, mois après mois. Seulement des personnes disparues.'))}</p>
            <form class="h-l21-panel h-l23-form h-tr-noprint" data-yr-form data-lc-nosubmit><label>${esc(i18n('Qui'))}<select name="who">${H().personOptions(T, people, def.id)}</select></label><label>${esc(i18n('L’année'))}<select name="year"></select></label></form><div class="h-l23-story" data-yr-out></div>`;
        const form = host.querySelector('[data-yr-form]'), out = host.querySelector('[data-yr-out]'); let text = '';
        const years = p => { const end = p.dy || Math.min(new Date().getFullYear(), p.by + 100), l = []; for (let y = p.by; y <= end; y++) { const n = X.yearFacts(T, tr, p, y).length; if (n) l.push([y, n]); } return l; };
        const fillYears = keep => { const p = tr.byId.get(Number(form.elements.who.value)) || def, l = years(p), best = l.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
            const cur = keep && l.some(([y]) => y === keep) ? keep : best?.[0]; form.elements.year.innerHTML = l.map(([y, n]) => `<option value="${y}" ${y === cur ? 'selected' : ''}>${y} (${n})</option>`).join(''); };
        const draw = () => { const p = tr.byId.get(Number(form.elements.who.value)) || def, Y = Number(form.elements.year.value); X.setPref('annee-vie', {who: p.id, year: Y});
            if (!Y) { out.innerHTML = T.empty(i18n('Aucun fait daté pour cette personne.'), {icon: '📆'}); text = ''; return; }
            const facts = X.yearFacts(T, tr, p, Y), age = T.ageAt(p, null, Y), home = (tr.evBy.get('p' + p.id) || []).filter(e => e.tag === 'RESI' && e.y && e.y <= Y && e.place).pop(), place = home ? X.short(T.place(tr, home.place)) : X.short(T.place(tr, p.bplace));
            const spouse = (tr.fams.get(p.id) || []).filter(f => !f.my || f.my <= Y).map(f => tr.byId.get(f.a === p.id ? f.b : f.a)).find(o => H().safe(o) && (!o.dy || o.dy >= Y));
            const kids = [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(k => H().safe(k) && k.by && k.by <= Y && (!k.dy || k.dy >= Y));
            const intro = [age != null && age >= 0 ? T.g(p, 'En {year}, {name} a {n} ans.', 'En {year}, {name} a {n} ans.', {year: String(Y), name: T.name(p), n: String(age)}) : '',
                place ? T.g(p, 'Il vit sans doute {where}.', 'Elle vit sans doute {where}.', {where: T.at(place)}) : '', p.occ ? T.g(p, 'Il est {occ}.', 'Elle est {occ}.', {occ: p.occ}) : '',
                spouse ? i18n('À ses côtés : {name}.', {name: T.name(spouse)}) : '', kids.length ? i18n('Ses enfants cette année-là : {list}.', {list: T.and(kids.map(k => `${X.first(k)} (${Y - k.by})`))}) : ''].filter(Boolean);
            const months = facts.map(f => `${f.m <= 12 ? T.month(f.m) : i18n('Dans l’année')} — ${f.text}`);
            out.innerHTML = `<div class="h-l21-panel" data-yr-story><h3 class="h-l23-big">${esc(i18n('Une année dans la vie de {name} : {year}', {name: T.name(p), year: String(Y)}))}</h3><p>${esc(intro.join(' '))}</p><ul class="h-l21-list">${months.map(m => `<li>${esc(m)}</li>`).join('')}</ul><p class="h-l21-note">${esc(i18n('Tiré des faits datés des fiches. « Sans doute » : le dernier lieu connu.'))}</p></div>`;
            text = `${i18n('Une année dans la vie de {name} : {year}', {name: T.name(p), year: String(Y)})}\n\n${intro.join(' ')}\n\n${months.map(m => '• ' + m).join('\n')}\n`; };
        form.addEventListener('change', e => { if (e.target.name === 'who') fillYears(); draw(); });
        form.elements.who.value = String(def.id); fillYears(Number(pr.year) || 0); draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const el = out.querySelector('[data-yr-story]'); if (el) T.printNode(i18n('Une année dans la vie de…'), el); }},
            exports: [{icon: '📄', label: i18n('Texte (TXT)'), name: 'une-annee-dans-la-vie.txt', make: () => (text ? X.txt(text) : null)}]});
    }
    F.push({key: 'annee-vie', group: 'decouvrir', icon: '📆', title: '« Une année dans la vie de… »', desc: 'Le récit d’une année d’un ancêtre, mois après mois, tiré des faits datés des fiches : son âge, son village, ce qui arrive à ses proches.', render: renderYear});
    ext.tresorRelated['annee-vie'] = [[i18n('📰 La gazette de l’année'), () => ext.tresors.open('gazette')], [i18n('🎂 À ton âge…'), () => ext.tresors.open('aton-age')]];

    /* ═════════ 🍽 4. Le plan de table des cousins ═════════ */
    /** les invités (« Prénom ; branche » par ligne) → les tables ; mix : les branches mélangées (chaque table en a plusieurs) */
    X.seat = (guests, nTables, mix, seed, R0) => {
        const R = R0 || ((ext.tresors?.T?.rng) ? ext.tresors.T.rng(seed) : Math.random), tables = Array.from({length: Math.max(1, nTables)}, () => []);
        const by = new Map(); guests.forEach(g => { if (!by.has(g.branch)) by.set(g.branch, []); by.get(g.branch).push(g); });
        const groups = [...by.values()].map(l => l.map(g => ({g, k: R()})).sort((a, b) => a.k - b.k).map(x => x.g));
        if (mix) { let t = 0; groups.sort((a, b) => b.length - a.length).forEach(l => l.forEach(g => { tables[t % tables.length].push(g); t++; })); }
        else { const size = Math.ceil(guests.length / tables.length); let t = 0; groups.forEach(l => l.forEach(g => { if (tables[t].length >= size && t < tables.length - 1) t++; tables[t].push(g); })); }
        return tables;
    };
    X.parseGuests = s => String(s || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 300).map(l => { const [n, b] = l.split(/[;|]/); return {name: String(n || '').trim().slice(0, 60), branch: String(b || '').trim().slice(0, 40) || '—'}; }).filter(g => g.name);
    async function renderSeating(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), ro = X.ro();
        const heads = X.lineage(T, tr, 8).map(x => x.p).filter(p => p.by).sort((a, b) => a.by - b.by);
        const pr = X.pref('plan-table'), sample = [i18n('Camille ; branche Jean'), i18n('Hugo ; branche Jean'), i18n('Lina ; branche Louise'), i18n('Noé ; branche Louise'), i18n('Rose ; branche Paul'), i18n('Malo ; branche Paul')].join('\n');
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le plan de table par branche existait déjà dans la Cousinade (Jour J). Ici, on mélange les branches pour que les cousins fassent connaissance, et chaque table porte le nom d’un ancêtre disparu. Les invités sont tapés ici, gardés sur cet ordinateur seulement, jamais lus dans les fiches.'))}</p>
            <form class="h-l21-panel h-l23-form h-tr-noprint" data-pt-form data-lc-nosubmit>
                ${ro ? `<p class="h-l21-note">${esc(i18n('En consultation : seulement les noms des tables.'))}</p>` : `<label style="flex:1 1 260px">${esc(i18n('Les invités (un par ligne : prénom ; branche)'))}<textarea name="guests" rows="7" maxlength="9000">${esc(pr.guests ?? sample)}</textarea></label>`}
                <label>${esc(i18n('Places par table'))}<select name="size">${[6, 8, 10, 12].map(n => `<option ${n === (Number(pr.size) || 8) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Les branches'))}</span>${H().seg('mix', [['1', i18n('Mélangées')], ['0', i18n('Ensemble')]], pr.mix ?? '1')}</div>
                <input type="hidden" name="seed" value="${Number(pr.seed) || 1}"></form><div data-pt-out></div>`;
        const form = host.querySelector('[data-pt-form]'), out = host.querySelector('[data-pt-out]'); let tables = [], names = [];
        const save = () => ro || X.setPref('plan-table', {guests: form.elements.guests.value, size: form.elements.size.value, mix: H().segVal(form, 'mix'), seed: form.elements.seed.value});
        const draw = () => { const guests = ro ? [] : X.parseGuests(form.elements.guests.value), size = Number(form.elements.size.value) || 8, n = Math.max(1, Math.ceil(guests.length / size) || Math.min(6, heads.length || 1));
            tables = X.seat(guests, n, H().segVal(form, 'mix') !== '0', Number(form.elements.seed.value) || 1); names = tables.map((_, i) => heads[i] || null);
            out.innerHTML = `<div class="h-l22-cards" data-pt-tables>${tables.map((t, i) => { const h = names[i];
                return `<div class="h-l22-card" data-pt-table="${i}"><h4>🍽 ${esc(h ? i18n('La table {name}', {name: T.name(h)}) : i18n('Table {n}', {n: String(i + 1)}))}</h4>${h ? `<p class="h-l21-note" style="margin:0 0 6px">${esc(T.life(h))}${h.bplace ? ' · ' + esc(X.short(T.place(tr, h.bplace))) : ''}</p>` : ''}
                    ${t.length ? `<ol style="margin:0;padding-left:20px">${t.map(g => `<li>${esc(g.name)} <span class="h-l22-tag">${esc(g.branch)}</span></li>`).join('')}</ol>` : ''}</div>`; }).join('')}</div>`; save(); };
        const reshuffle = () => { const old = form.elements.seed.value; form.elements.seed.value = String(Date.now() % 100000); draw();
            if (A().undoToast) A().undoToast(i18n('Les places sont mélangées.'), {undo: () => { form.elements.seed.value = old; draw(); }}); };
        form.addEventListener('change', draw); form.addEventListener('input', e => { if (e.target.name === 'guests') { clearTimeout(form._t); form._t = setTimeout(draw, 300); } });
        form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(draw, 0); });
        draw();
        const tents = () => names.filter(Boolean).map(h => (cx, cy) => { const r = H().r, x = H().x, story = T.story(tr, h).slice(0, 2).join(' ');
            return `<g><rect x="${cx}" y="${cy}" width="190" height="130" fill="#fff" stroke="#111" stroke-width="0.4"/><line x1="${cx}" y1="${r(cy + 65)}" x2="${cx + 190}" y2="${r(cy + 65)}" stroke="#999" stroke-width="0.3" stroke-dasharray="2 1.5"/>
                <g transform="rotate(180 ${r(cx + 95)} ${r(cy + 32.5)})"><text x="${r(cx + 95)}" y="${r(cy + 30)}" text-anchor="middle" font-size="9" font-weight="700">${x(T.name(h))}</text><text x="${r(cx + 95)}" y="${r(cy + 40)}" text-anchor="middle" font-size="5" fill="#555">${x(T.life(h))}</text></g>
                ${H().face(T, h, cx + 8, r(cy + 73), 36, 48)}<text x="${cx + 52}" y="${r(cy + 84)}" font-size="9" font-weight="700">${x(T.name(h))}</text><text x="${cx + 52}" y="${r(cy + 93)}" font-size="5" fill="#555">${x(T.life(h))}</text>${H().lines(cx + 52, r(cy + 102), H().wrap(story, 60).slice(0, 4), 3.6, 1.3)}</g>`; });
        T.actions(host, {primary: {label: i18n('🎲 Mélanger'), attrs: 'data-pt-new', run: reshuffle},
            print: [{label: i18n('Le plan des tables'), run: () => T.printNode(i18n('Le plan de table des cousins'), out, '.h-l22-cards{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.h-l22-card{border:1px solid #999;padding:3mm;break-inside:avoid}.h-l22-tag{font-size:8pt;color:#555;border:1px solid #ccc;padding:0 1mm}')},
                {label: i18n('Les chevalets des tables (à plier)'), run: () => { const t = tents(); if (t.length) H().print(i18n('Les chevalets des tables'), L22().sheet(t, 1, 2, 190, 130, 8)); }}],
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'plan-de-table.csv', make: () => L22().csv([[i18n('Table'), i18n('Invité'), i18n('Branche')], ...tables.flatMap((t, i) => t.map(g => [names[i] ? T.name(names[i]) : String(i + 1), g.name, g.branch]))])}]});
    }
    F.push({key: 'plan-table-cousins', group: 'memoire', icon: '🍽', title: 'Le plan de table des cousins', desc: 'Les branches mélangées pour que les cousins fassent connaissance, une table par ancêtre disparu, et les chevalets à plier.', render: renderSeating});
    ext.tresorRelated['plan-table-cousins'] = [[i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];

    /* ═════════ 🧵 5. Le motif d'arbre pour le tissu (une tuile qui se répète) ═════════ */
    X.tile = (o) => { // o : {mm, k, names, ink, bg, tree, font}
        const {mm, k, names, ink, bg} = o, cell = mm / k, r = H().r, x = H().x;
        const tree = (cx, cy, s) => `<g transform="translate(${r(cx)} ${r(cy)}) scale(${r(s)})"><rect x="-0.9" y="1" width="1.8" height="4" fill="${ink}"/><circle cx="0" cy="-1.2" r="3.6" fill="${ink}"/><circle cx="-2.6" cy="0.6" r="2.2" fill="${ink}"/><circle cx="2.6" cy="0.6" r="2.2" fill="${ink}"/></g>`;
        const heart = (cx, cy, s) => `<path transform="translate(${r(cx)} ${r(cy)}) scale(${r(s)})" d="M0,2.4 C-3.6,-0.4 -2.2,-3.2 0,-1.4 C2.2,-3.2 3.6,-0.4 0,2.4Z" fill="${ink}"/>`;
        const sym = o.sym === 'coeur' ? heart : tree, sc = cell / 22;
        let s = `<rect width="${mm}" height="${mm}" fill="${bg}"/>`;
        for (let i = 0; i <= k; i++) for (let j = 0; j <= k; j++) s += sym(i * cell, j * cell, sc); // aux coins des cases : coupés au bord, ils se raccordent avec la tuile voisine
        for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const n = names[(j * k + i) % Math.max(1, names.length)] || ''; if (!n) continue;
            s += `<text x="${r(i * cell + cell / 2)}" y="${r(j * cell + cell / 2 + cell * 0.05)}" text-anchor="middle" font-size="${r(Math.min(cell / 6, (cell * 0.9) / Math.max(4, n.length) * 1.7))}" font-style="italic" fill="${ink}" transform="rotate(${(i + j) % 2 ? -12 : 12} ${r(i * cell + cell / 2)} ${r(j * cell + cell / 2)})">${x(n)}</text>`; }
        return s;
    };
    async function renderFabric(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), firsts = [...new Set(X.lineage(T, tr, 10).map(x => X.first(x.p)).filter(Boolean))];
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Une tuile carrée qui se répète sans raccord visible : à envoyer à un atelier d’impression sur tissu (le fichier de la tuile, à 300 points par pouce), ou à imprimer sur du papier transfert. Les prénoms des ancêtres disparus.'))}</p>`,
            controls: `<label>${esc(i18n('La tuile'))}<select name="mm">${[[60, '6 cm'], [80, '8 cm'], [100, '10 cm'], [150, '15 cm']].map(([v, l]) => `<option value="${v}" ${v === 80 ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                <label>${esc(i18n('Motifs par côté'))}<select name="k">${[2, 3, 4].map(v => `<option ${v === 3 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('sym', [['arbre', i18n('🌳 Petits arbres')], ['coeur', i18n('❤ Petits cœurs')]], 'arbre')}</div>
                <label class="checkbox-line"><input type="checkbox" name="names" checked> ${esc(i18n('Les prénoms des ancêtres'))}</label>
                ${X.colorSlot('ink', i18n('Le motif'), '#1e6b3a')}${X.colorSlot('bg', i18n('Le fond'), '#fbf6ea')}`,
            draw: form => {
                const mm = Number(form.elements.mm.value) || 80, k = Number(form.elements.k.value) || 3, o = {mm, k, names: form.elements.names.checked ? firsts : [], ink: X.color(form, 'ink', '#1e6b3a'), bg: X.color(form, 'bg', '#fbf6ea'), sym: H().segVal(form, 'sym')};
                const t = X.tile(o), tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${mm} ${mm}" width="${mm}mm" height="${mm}mm" font-family="Georgia,serif">${t}</svg>`;
                const id = 'l23tile' + mm + k, pat = (w, h, ox = 0, oy = 0) => `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="${ox}" y="${oy}" width="${mm}" height="${mm}">${t}</pattern></defs><rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="url(#${id})"/>`;
                const sheet = H().a4(pat(210, 297)), preview = H().a4(`${pat(190, 240, 10, 10)}<rect x="10" y="10" width="${mm}" height="${mm}" fill="none" stroke="#b3261e" stroke-width="0.6" stroke-dasharray="2 1.5"/><text x="105" y="262" text-anchor="middle" font-size="4" fill="#555">${H().x(i18n('En rouge : la tuile ({n} cm). Elle se répète dans tous les sens.', {n: String(mm / 10)}))}</text>`);
                return {pages: [preview], printPages: [sheet], title: i18n('Le motif d’arbre pour le tissu'), name: 'motif-tissu', tileSvg, mm};
            },
            more: [{label: i18n('⤓ La tuile seule (SVG)'), attrs: 'data-fab-tile', run: () => { if (c.last?.tileSvg) T.download('tuile-motif.svg', new Blob([c.last.tileSvg], {type: 'image/svg+xml'})); }},
                {label: i18n('⤓ La tuile seule (PNG 300 ppp)'), attrs: 'data-fab-png', run: async () => { if (c.last?.tileSvg) T.download('tuile-motif-300ppp.png', await T.svgPng(c.last.tileSvg, Math.round(c.last.mm / 25.4 * 300))); }}]});
        X.setup(c.form, 'motif-tissu');
    }
    F.push({key: 'motif-tissu', group: 'creer', icon: '🧵', title: 'Le motif d’arbre pour le tissu', desc: 'Une tuile qui se répète sans raccord : de petits arbres et les prénoms des ancêtres, à faire imprimer sur du tissu (fichier à 300 ppp) ou sur papier transfert.', render: renderFabric});
    ext.tresorRelated['motif-tissu'] = [[i18n('🎁 Le papier cadeau de la famille'), () => ext.tresors.open('papier-cadeau')], [i18n('🧵 Le patron de patchwork'), () => ext.tresors.open('patchwork')]];

    /* ═════════ 📍 6. L'affiche « Nous venons de… » ═════════ */
    async function renderOrigins(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), vil = X.villages(T, tr);
        if (!vil.length) { host.innerHTML = T.empty(i18n('Pas encore de lieux de naissance chez les ancêtres disparus.'), {icon: '📍'}); return; }
        const fam = (H().startSafe(T, tr)?.last || '').toUpperCase();
        const c = H().creation(host, T, {one: true, intro: `<p class="h-l21-note">${esc(i18n('Une affiche à encadrer : les villages où sont nés les ancêtres, sur une carte simple (dessinée ici, sans fond de carte), plus le point est gros, plus ils sont nombreux.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('Nous venons de…'))}"></label><label>${esc(i18n('Sous le titre'))}<input name="sub" maxlength="60" value="${esc(i18n('La famille {name}', {name: fam || 'MAZAUD'}))}"></label>
                <label>${esc(i18n('Villages nommés'))}<input type="number" name="n" min="3" max="30" value="12" style="width:5em"></label>
                ${X.colorSlot('ink', i18n('Les points'), '#b3261e')}${X.colorSlot('paper', i18n('Le papier'), '#f6efe0')}`,
            draw: form => {
                const n = Math.max(3, Math.min(30, Number(form.elements.n.value) || 12)), ink = X.color(form, 'ink', '#b3261e'), paper = X.color(form, 'paper', '#f6efe0'), x = H().x;
                const pts = vil.map(v => ({lat: v.lat, lng: v.lng, n: v.people.length, label: v.name}));
                const list = vil.slice(0, n), map = X.miniMap(pts, 22, 62, 166, 150, {color: ink, labels: n, font: 3.4});
                let s = `<rect width="210" height="297" fill="${paper}"/><rect x="10" y="10" width="190" height="277" fill="none" stroke="#111" stroke-width="0.8"/><text x="105" y="36" text-anchor="middle" font-size="15" font-weight="700">${x(form.elements.title.value)}</text><text x="105" y="48" text-anchor="middle" font-size="6" font-style="italic" fill="#555">${x(form.elements.sub.value)}</text>`;
                s += map ? `<rect x="20" y="58" width="170" height="158" fill="#fff" stroke="#111" stroke-width="0.4"/>${map}` : `<text x="105" y="130" text-anchor="middle" font-size="5" fill="#777">${x(i18n('Les lieux n’ont pas encore de coordonnées : seulement la liste.'))}</text>`;
                const col = Math.ceil(list.length / 2); list.forEach((v, i) => { const cx = i < col ? 24 : 112, cy = 228 + (i % col) * Math.min(6.5, 48 / col); s += `<text x="${cx}" y="${H().r(cy)}" font-size="4.2"><tspan font-weight="700">${x(v.name)}</tspan> <tspan fill="#555">· ${x(T.pl(v.people.length, i18n('ancêtre'), i18n('ancêtres')))}</tspan></text>`; });
                return {pages: [H().a4(s)], title: form.elements.title.value || i18n('Nous venons de…'), name: 'nous-venons-de'};
            }});
        X.setup(c.form, 'affiche-origines');
    }
    F.push({key: 'affiche-origines', group: 'lieux', icon: '📍', title: 'L’affiche « Nous venons de… »', desc: 'Une affiche à encadrer : les villages de naissance des ancêtres sur une carte simple, et la liste, du plus fréquent au plus rare.', render: renderOrigins});
    ext.tresorRelated['affiche-origines'] = [[i18n('🌐 Les pays de la famille'), () => ext.tresors.open('pays-famille')]];

    /* ═════════ 🂡 7. Les métiers de la famille en cartes à jouer ═════════ */
    const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    X.tradeDeck = (T, tr) => { const pool = tr.people.filter(H().play).filter(p => p.occ), suits = X.TRADES.map(t => ({key: t[0], sym: t[1], label: t[2], cards: []}));
        pool.sort((a, b) => (a.by || 9999) - (b.by || 9999)).forEach(p => { const s = suits.find(z => z.key === X.trade(p.occ)); if (s && s.cards.length < 13) s.cards.push(p); });
        return suits.filter(s => s.cards.length).flatMap(s => s.cards.map((p, i) => ({p, suit: s, rank: RANKS[i]}))); };
    async function renderTradeCards(host, T) {
        css(); host.classList.add('h-l22'); const tr = await T.tree(), deck = X.tradeDeck(T, tr);
        if (deck.length < 4) { host.innerHTML = T.empty(i18n('Il faut au moins quatre ancêtres disparus avec un métier.'), {icon: '🂡'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un jeu de cartes : quatre couleurs pour quatre familles de métiers (la terre ♣, les mains habiles ♠, le commerce ♦, au service des autres ♥), une carte par ancêtre disparu qui avait un métier, de l’as au roi. Neuf cartes par page, puis le dos et la règle.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre du dos'))}<input name="title" maxlength="30" value="${esc(i18n('Les métiers de la famille'))}"></label><label class="checkbox-line"><input type="checkbox" name="faces" checked> ${esc(i18n('Les portraits'))}</label>${X.colorSlot('back', i18n('Le dos'), '#1f4e9a')}`,
            draw: form => {
                const r = H().r, x = H().x, back = X.color(form, 'back', '#1f4e9a'), faces = form.elements.faces.checked, red = s => (s.sym === '♥' || s.sym === '♦' ? '#b3261e' : '#111');
                const card = d => (cx, cy) => `<g data-trade-card><rect x="${cx}" y="${cy}" width="63" height="88" rx="3" fill="#fff" stroke="#111" stroke-width="0.4"/>
                    <text x="${cx + 4}" y="${cy + 8}" font-size="6" font-weight="700" fill="${red(d.suit)}">${x(d.rank)}</text><text x="${cx + 4}" y="${cy + 14}" font-size="5.4" fill="${red(d.suit)}">${d.suit.sym}</text>
                    <g transform="rotate(180 ${r(cx + 31.5)} ${r(cy + 44)})"><text x="${cx + 4}" y="${cy + 8}" font-size="6" font-weight="700" fill="${red(d.suit)}">${x(d.rank)}</text><text x="${cx + 4}" y="${cy + 14}" font-size="5.4" fill="${red(d.suit)}">${d.suit.sym}</text></g>
                    ${faces ? H().face(T, d.p, r(cx + 16.5), cy + 10, 30, 36) : `<text x="${r(cx + 31.5)}" y="${cy + 36}" text-anchor="middle" font-size="22" fill="${red(d.suit)}">${d.suit.sym}</text>`}
                    ${H().lines(r(cx + 31.5), cy + 54, H().wrap(String(d.p.occ), 22).slice(0, 2), 4.6, 1.2, `text-anchor="middle" font-weight="700" fill="${red(d.suit)}"`)}${H().lines(r(cx + 31.5), cy + 68, H().wrap(T.name(d.p), 26).slice(0, 2), 3.4, 1.2, 'text-anchor="middle"')}
                    <text x="${r(cx + 31.5)}" y="${cy + 80}" text-anchor="middle" font-size="3" fill="#555">${x(T.life(d.p))}</text></g>`;
                const backCard = () => (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="63" height="88" rx="3" fill="${back}" stroke="#111" stroke-width="0.4"/><rect x="${cx + 4}" y="${cy + 4}" width="55" height="80" rx="2" fill="none" stroke="#fff" stroke-width="0.5"/>${H().lines(r(cx + 31.5), cy + 42, H().wrap(form.elements.title.value, 16).slice(0, 3), 5, 1.2, 'text-anchor="middle" font-weight="700" fill="#fff"')}<text x="${r(cx + 31.5)}" y="${cy + 66}" text-anchor="middle" font-size="9" fill="#fff">♣ ♠ ♦ ♥</text></g>`;
                const fronts = L22().sheet(deck.map(card), 3, 3, 63, 88, 3), backs = L22().sheet(deck.map(backCard), 3, 3, 63, 88, 3);
                const rules = H().a4(`<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('La règle : la bataille des métiers'))}</text>${H().lines(20, 40, [
                    i18n('On distribue toutes les cartes, faces cachées. Chacun retourne sa première carte : la plus forte gagne le pli (as, 2… 10, valet, dame, roi).'),
                    i18n('Égalité : bataille ! Chacun pose une carte cachée puis une carte visible ; la plus forte prend tout.'),
                    i18n('Avant de ramasser, on lit à voix haute le métier et le nom de l’ancêtre gagnant.'),
                    i18n('Variante : la famille de métiers. Il faut réunir les quatre premières cartes d’une couleur.'),
                    ...X.TRADES.map(t => `${t[1]} ${i18n(t[2])} : ${deck.filter(d => d.suit.key === t[0]).length}`)].flatMap(l => H().wrap(l, 80).concat([''])), 4.6, 1.4)}`);
                return {pages: [...fronts, ...backs, rules], printPages: [...fronts.flatMap((f, i) => [f, backs[i]]), rules], title: i18n('Les métiers de la famille en cartes à jouer'), name: 'metiers-cartes-a-jouer'};
            }});
        X.setup(c.form, 'metiers-cartes');
    }
    F.push({key: 'metiers-cartes', group: 'jouer', icon: '🂡', title: 'Les métiers de la famille en cartes à jouer', desc: 'Un jeu de cartes à imprimer : quatre couleurs pour quatre familles de métiers, une carte par ancêtre qui avait un métier, et la règle de la bataille.', render: renderTradeCards});
    ext.tresorRelated['metiers-cartes'] = [[i18n('🎭 Les métiers à mimer ou à dessiner'), () => ext.tresors.open('metiers-mimer')], [i18n('🛠️ Les métiers de la lignée'), () => ext.tresors.open('metiers-lignee')]];
})();
