/* LCNDA — 💡 36 idées, lot « b » (2/3) : 📋 Listes (maquette docs/design/idees-par-onglet.html, choix conseillés du « À décider »).
 *  13 ⚖️ Comparer deux listes : deux listes de personnes côte à côte (Personnes telle qu'affichée, toutes, 💾 filtres enregistrés,
 *     ancêtres Sosa, chacune de « Mes listes ») ; la même fenêtre à 3 colonnes que « ⇄ Comparer » des Paniers ; 🧺 mettre une colonne dans un panier ;
 *  14 🏖 Tout décaler (Rappels) : « Je pars… » du … au … : chaque rappel de la période est décalé de la durée de l'absence (les écarts restent), ↶ ;
 *  15 ✍️ Une signature au fil de la vie (Signatures) : toutes les signatures d'une personne, rangées par date, avec son âge ;
 *     une signature qui ne ressemble pas aux autres (comparaison simple des images) ou datée hors de sa vie est signalée ;
 *  16 💶 Ce que coûte un ancêtre (Budget de recherche) : le budget de chaque année divisé par les pièces ajoutées et par les ancêtres ajoutés
 *     (Journal des modifications), et la part de chaque sorte de dépense.
 * Serveur : lib/idees36_b.php. Rien ne part sur Internet ; en consultation : rien ne s'écrit, ni vivant ni fiche confidentielle.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const plural = (n, w) => (A().plural ? A().plural(n, w) : `${n} ${w}`);
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const KEY = 'genealogie-idees36b';
    const readJ = (k, d = {}) => { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return o && typeof o === 'object' ? o : d; } catch (_) { return d; } };
    const pref = () => readJ(KEY), savePref = p => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...p})); } catch (_) { /* navigation privée */ } };
    const ws = () => document.getElementById('workspace');
    const lang = () => document.documentElement.lang || 'fr';
    const money = v => { try { return Number(v).toLocaleString(lang(), {style: 'currency', currency: 'EUR'}); } catch (_) { return `${Number(v).toFixed(2)} €`; } };
    const dlg = (o) => ext.idees36bDlg(o);

    /* ═════════ 13 ⚖️ Comparer deux listes ═════════ */
    const personName = r => (A().personName ? A().personName(r) : [r.first_name, r.last_name].filter(Boolean).join(' ')) || r.name || '';
    async function sources() {
        const out = [['cur', i18n('Personnes, telle qu’affichée')], ['all', i18n('Toutes les personnes')]];
        (readJ('genealogie-list-saved-filters').persons || []).forEach(f => out.push(['saved:' + f.name, `💾 ${f.name}`]));
        const root = Number(localStorage.getItem('genealogie-sosa-root')) || 0; if (root) out.push(['sosa:' + root, i18n('Mes ancêtres (Sosa)')]);
        try { ((await api('my_lists')).lists || []).forEach(l => out.push(['mylist:' + l.id, `📋 ${l.name || l.title || ''}`])); } catch (_) { /* Mes listes indisponible */ }
        return out;
    }
    /** les paramètres de la liste Personnes pour une recherche et des filtres (comme la barre H10 de Listes) */
    function personParams(st) {
        const f = st?.f || st?.filters || {}, P = {type: 'persons', limit: 150};
        if (st?.q) P.q = st.q; const g = f.gender || []; if (g.length) P.gender = [].concat(g).join(',');
        const bp = f.birth_place; if (bp && typeof bp === 'object' && bp.id) P.birth_place_id = bp.id; else if (bp) P.birth_place = typeof bp === 'object' ? bp.title || '' : bp;
        if (f.label?.id) P.label_id = f.label.id; if (f.reliability === 'review') P.reliability = 'review';
        return P;
    }
    async function setOf(src) {
        if (/^(mylist|sosa):\d+$/.test(src)) return (await api('i36b_set', {src})).people || [];
        let P = {type: 'persons', limit: 150};
        if (src === 'cur') { P = personParams(readJ('lcnda-listbar:listes:persons')); const C = ext.criteria, cv = S().listPersonsCrit; if (C?.params && cv) { const cp = C.params(cv, 'c_'); if (cp.c_rules) P.crit = JSON.stringify({match: cp.c_match, rules: JSON.parse(cp.c_rules)}); } }
        else if (src.startsWith('saved:')) { const it = (readJ('genealogie-list-saved-filters').persons || []).find(x => x.name === src.slice(6)); P = personParams(it || {}); }
        const out = [];
        for (let off = 0; off < 3000; off += 150) { const r = await api('list', {...P, offset: off}); (r.rows || []).forEach(x => out.push({id: Number(x.id), name: personName(x)})); if (!r.hasMore) break; }
        return out;
    }
    async function openCompare() {
        const src = await sources(), p = pref().cmp || {};
        const opts = v => src.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
        const col = (h, l, k) => `<div class="i36b-cmpc"><b>${esc(h)} (${l.length})</b><ul>${l.slice(0, 400).map(x => `<li><button type="button" class="table-link" data-i36b-open="${x.id}" data-i18n-off>${esc(x.name)}</button></li>`).join('') || '<li class="muted">—</li>'}</ul>${l.length && !kiosk() && ext.connexions?.take ? `<button type="button" class="button small secondary" data-i36b-basket="${k}">🧺 ${esc(i18n('Mettre les {n} dans un panier', {n: l.length}))}</button>` : ''}</div>`;
        let last = null;
        const run = async d => {
            const f = d.querySelector('form'), a = f.elements.a.value, b = f.elements.b.value, box = d.querySelector('[data-i36b-cmp]');
            savePref({cmp: {a, b}}); box.innerHTML = UI().spinner ? UI().spinner(i18n('Comparaison…')) : esc(i18n('Comparaison…'));
            try {
                const [la, lb] = await Promise.all([setOf(a), setOf(b)]), ib = new Set(lb.map(x => x.id)), ia = new Set(la.map(x => x.id));
                const by = (x, y) => x.name.localeCompare(y.name, lang(), {sensitivity: 'base'});
                last = {onlyA: la.filter(x => !ib.has(x.id)).sort(by), both: la.filter(x => ib.has(x.id)).sort(by), onlyB: lb.filter(x => !ia.has(x.id)).sort(by)};
                const na = src.find(x => x[0] === a)?.[1] || 'A', nb = src.find(x => x[0] === b)?.[1] || 'B';
                box.innerHTML = `<div class="i36b-cmp">${col(i18n('Seulement dans A'), last.onlyA, 'onlyA')}${col(i18n('Dans les deux'), last.both, 'both')}${col(i18n('Seulement dans B'), last.onlyB, 'onlyB')}</div><p class="muted"><small>A : <span data-i18n-off>${esc(na)}</span> · B : <span data-i18n-off>${esc(nb)}</span></small></p>`;
            } catch (e) { box.innerHTML = `<p class="empty-line">${esc(e.message)}</p>`; }
        };
        dlg({eyebrow: i18n('LISTES'), title: `⚖️ ${i18n('Comparer deux listes')}`, wide: true,
            body: `<div class="i36b-grid"><label>A<select name="a">${opts(p.a || 'cur')}</select></label><label>B<select name="b">${opts(p.b || src[2]?.[0] || 'all')}</select></label></div><div data-i36b-cmp></div>`,
            onOpen: d => { d.querySelector('form').addEventListener('change', () => run(d)); run(d);
                d.querySelector('[data-i36b-cmp]').addEventListener('click', e => {
                    const o = e.target.closest('[data-i36b-open]'); if (o) { S().currentPersonId = Number(o.dataset.i36bOpen); d.close(); A().setModule?.('personnes'); return; }
                    const k = e.target.closest('[data-i36b-basket]'); if (k && last) { const l = last[k.dataset.i36bBasket] || []; ext.connexions.take(l.map(x => ({kind: 'person', ref_id: x.id, title: x.name, value: '', origin: {label: i18n('⚖️ Comparer deux listes')}})), {anchor: k, ask: 'multi'}); }
                }); }});
    }

    /* ═════════ 14 🏖 Tout décaler ═════════ */
    const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const dayDiff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
    const short = s => { try { return new Date(s + 'T12:00:00').toLocaleDateString(lang(), {day: 'numeric', month: 'short', year: 'numeric'}); } catch (_) { return s; } };
    const addDays = (s, n) => iso(new Date(Date.parse(s + 'T12:00:00') + n * 864e5));
    function openAway() {
        const p = pref().away || {}, from0 = iso(new Date()), to0 = addDays(from0, Math.max(1, Number(p.len) || 21) - 1);
        let rows = [];
        const paint = async d => {
            const f = d.querySelector('form'), from = f.elements.from.value, to = f.elements.to.value, box = d.querySelector('[data-i36b-away]'), btn = d.querySelector('[data-i36b-b="go"]');
            if (!from || !to || to < from) { box.innerHTML = `<p class="muted">${esc(i18n('Choisis le jour du départ et celui du retour.'))}</p>`; btn.disabled = true; return; }
            const days = dayDiff(from, to) + 1;
            try { rows = (await api('i36b_reminders', {from, to})).rows || []; } catch (e) { box.innerHTML = `<p class="empty-line">${esc(e.message)}</p>`; return; }
            btn.disabled = !rows.length; btn.textContent = i18n('Décaler les {n}', {n: rows.length});
            box.innerHTML = rows.length ? `<p>${esc(i18n('{n} pendant ton absence. Ils seront décalés de {d} : ils reviennent à ton retour, dans le même ordre.', {n: plural(rows.length, 'rappel'), d: plural(days, 'jour')}))}</p>
                <ul class="i36b-away">${rows.map(r => `<li><span data-i18n-off>${esc(r.title || i18n('Rappel'))}</span><span>${esc(short(r.due))} → <b>${esc(short(addDays(r.due, days)))}</b></span></li>`).join('')}</ul>`
                : `<p class="muted">${esc(i18n('Aucun rappel ne tombe pendant ton absence.'))}</p>`;
        };
        dlg({eyebrow: i18n('RAPPELS'), title: `🏖 ${i18n('Je pars…')}`, body: `<div class="i36b-grid"><label>${esc(i18n('du'))}<input type="date" name="from" value="${from0}"></label><label>${esc(i18n('au'))}<input type="date" name="to" value="${to0}"></label></div><div data-i36b-away></div>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['go', i18n('Décaler'), '']],
            onOpen: d => { d.querySelector('form').addEventListener('change', () => paint(d)); paint(d); },
            onClick: async (k, d) => {
                const f = d.querySelector('form'), from = f.elements.from.value, to = f.elements.to.value, days = dayDiff(from, to) + 1;
                savePref({away: {len: days}});
                const r = await post('i36b_shift', {from, to, days});
                await A().refreshScreen?.();
                undoToast(i18n('{n} décalés de {d}', {n: plural(r.changed.length, 'rappel'), d: plural(days, 'jour')}), {undo: async () => { await post('i36b_shift_undo', {changed: r.changed}); await A().refreshScreen?.(); }});
            }});
    }

    /* ═════════ 15 ✍️ Une signature au fil de la vie ═════════ */
    const src = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const loadImg = u => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
    /** la signature découpée dans son image (x, y, w, h en %) sur une toile */
    function crop(im, s, H = 90) {
        const sx = im.naturalWidth * s.x / 100, sy = im.naturalHeight * s.y / 100, sw = Math.max(1, im.naturalWidth * s.w / 100), sh = Math.max(1, im.naturalHeight * s.h / 100);
        const c = document.createElement('canvas'); c.height = H; c.width = Math.max(20, Math.round(H * sw / sh)); c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height); return c;
    }
    /** une empreinte simple (16 × 8, plus clair / plus foncé que la moyenne) : sert seulement à signaler celle qui diffère des autres */
    function hash(c) {
        const t = document.createElement('canvas'); t.width = 16; t.height = 8; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 16, 8);
        const d = g.getImageData(0, 0, 16, 8).data, v = []; for (let i = 0; i < d.length; i += 4) v.push(d[i] + d[i + 1] + d[i + 2]);
        const m = v.reduce((a, b) => a + b, 0) / v.length; return v.map(x => (x < m ? 1 : 0));
    }
    const dist = (a, b) => a.reduce((t, x, i) => t + (x !== b[i] ? 1 : 0), 0);
    async function openSignLife(pid) {
        let r; try { r = await api('i36b_sigs', {person_id: pid}); } catch (e) { toast(e.message, 'error'); return; }
        if (!r.person) { toast(i18n('Mode consultation : cette fiche n’est pas montrée.'), 'error'); return; }
        const p = r.person, sigs = r.sigs || [];
        const ims = await Promise.all(sigs.map(s => loadImg(src(s.filename))));
        const cuts = sigs.map((s, i) => (ims[i] ? crop(ims[i], s) : null));
        const hs = cuts.map(c => { try { return c ? hash(c) : null; } catch (_) { return null; } });
        const odd = new Set();
        if (hs.filter(Boolean).length >= 3) hs.forEach((h, i) => { if (!h) return; const ds = hs.filter((x, j) => x && j !== i).map(x => dist(h, x)).sort((a, b) => a - b), med = ds[Math.floor(ds.length / 2)];
            const others = hs.filter((x, j) => x && j !== i), om = others.map((x, j) => others.filter((y, k) => k !== j).map(y => dist(x, y)).sort((a, b) => a - b)).map(l => l[Math.floor(l.length / 2)] ?? 0), base = om.reduce((a, b) => a + b, 0) / Math.max(1, om.length);
            if (med > base * 1.6 && med >= 40) odd.add(i); });
        const warn = (s, i) => { const w = []; if (odd.has(i)) w.push(i18n('ne ressemble pas aux autres')); if (s.year && p.birth && s.year < p.birth + 8) w.push(i18n('avant ses 8 ans')); if (s.year && p.death && s.year > p.death) w.push(i18n('après son décès')); return w; };
        const cards = sigs.map((s, i) => { const w = warn(s, i), age = s.year && p.birth ? s.year - p.birth : null;
            return `<figure class="i36b-sig${w.length ? ' is-odd' : ''}">${cuts[i] ? `<img src="${cuts[i].toDataURL('image/png')}" alt="${esc(i18n('Signature'))}">` : `<span class="muted">${esc(i18n('image introuvable'))}</span>`}
                <figcaption><b>${esc(s.year || i18n('sans date'))}</b>${age != null ? ` · ${esc(plural(age, 'an'))}` : ''}<small data-i18n-off>${esc(s.document_title || s.title || '')}</small>${w.length ? `<small class="i36b-warn">⚠ ${esc(w.join(' · '))}</small>` : ''}</figcaption></figure>`; }).join('');
        const anyOdd = sigs.some((s, i) => warn(s, i).length);
        const strip = () => { const ok = cuts.filter(Boolean); if (!ok.length) return null; const W = ok.reduce((t, c) => t + c.width + 30, 30), c = document.createElement('canvas'); c.width = W; c.height = 150; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, 150);
            let x = 30; sigs.forEach((s, i) => { if (!cuts[i]) return; g.drawImage(cuts[i], x, 14); g.fillStyle = '#111'; g.font = '16px Arial'; g.fillText(String(s.year || '?'), x, 130); x += cuts[i].width + 30; }); return c; };
        dlg({eyebrow: i18n('SIGNATURES'), title: `✍️ ${i18n('{name} : sa signature au fil de la vie', {name: p.name})}`, wide: true,
            body: sigs.length ? `<div class="i36b-sigs">${cards}</div>${anyOdd ? `<p class="i36b-warn">⚠ ${esc(i18n('Une signature qui ne ressemble pas aux autres, ou datée hors de sa vie : un homonyme ? Vérifie de tes yeux (la comparaison des images est simple).'))}</p>` : ''}`
                : `<p class="empty-line">${esc(i18n('Aucune signature relevée pour cette personne. Dans un média : « ✍ Signature » sur la visionneuse.'))}</p>`,
            buttons: sigs.length ? [['layout', `📐 ${i18n('Améliorer dans l’atelier de mise en page')}`, 'secondary'], ['print', `🖨 ${i18n('Imprimer')}`, 'secondary'], ['', i18n('Fermer'), '']] : [['', i18n('Fermer'), '']],
            onClick: async k => {
                const c = strip(); if (!c) return false;
                if (k === 'print') { UI().printDocument?.(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(i18n('{name} : sa signature au fil de la vie', {name: p.name}))}</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial,sans-serif}img{max-width:100%}</style></head><body><h1>✍️ ${esc(p.name)}</h1><img src="${c.toDataURL('image/png')}" alt=""></body></html>`); return false; }
                if (k === 'layout') { const T = ext.tresors?.T; if (!T?.toLayout) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; } await T.toLayout(i18n('{name} : sa signature au fil de la vie', {name: p.name}), c.toDataURL('image/png'), {w: 297, h: 210, title: p.name}); }
            }});
    }
    async function pickSignPerson() {
        const rows = S().currentListRows || [], seen = new Map(); rows.forEach(r => { if (r.person_id && !seen.has(r.person_id)) seen.set(Number(r.person_id), r.person_name || ''); });
        if (seen.size === 1) return openSignLife([...seen.keys()][0]);
        dlg({eyebrow: i18n('SIGNATURES'), title: `✍️ ${i18n('Une signature au fil de la vie')}`,
            body: seen.size ? `<label>${esc(i18n('Personne'))}<select name="p">${[...seen].sort((a, b) => a[1].localeCompare(b[1], lang())).map(([id, n]) => `<option value="${id}" data-i18n-off>${esc(n)}</option>`).join('')}</select></label>` : `<p class="empty-line">${esc(i18n('Aucune signature dans cette liste.'))}</p>`,
            buttons: seen.size ? [['', i18n('Annuler'), 'secondary'], ['go', i18n('Voir ses signatures'), '']] : [['', i18n('Fermer'), '']],
            onClick: (k, d) => { const v = Number(d.querySelector('[name=p]')?.value); if (v) setTimeout(() => openSignLife(v), 0); }});
    }

    /* ═════════ 16 💶 Ce que coûte un ancêtre ═════════ */
    const CATS = () => Object.fromEntries((A().budgetCategories || []).map(([k, l]) => [k, l]));
    async function decorateBudget(page) {
        if (page.querySelector('[data-i36b-budget]')) return;
        const box = document.createElement('details'); box.className = 'i36b-budget'; box.dataset.i36bBudget = ''; box.open = !!pref().budgetOpen; box.hidden = true;
        (page.querySelector('#research-budget-form') || page.querySelector('.page-actions'))?.after(box);
        let r; try { r = await api('i36b_budget_cost', {root: Number(localStorage.getItem('genealogie-sosa-root')) || 0}); } catch (_) { return; }
        const ys = (r.years || []).filter(y => y.spent > 0); if (!box.isConnected || !ys.length) return;
        const per = (a, b) => (b ? money(a / b) : '—'), tot = Object.values(r.categories || {}).reduce((a, b) => a + b, 0), cats = CATS();
        const who = r.ancestors ? i18n('Ancêtres ajoutés') : i18n('Fiches ajoutées'), last = ys[ys.length - 1];
        box.hidden = false;
        box.innerHTML = `<summary>💶 ${esc(i18n('Ce que coûte un ancêtre'))} <small class="muted">${esc(i18n('en {y} : {v} par pièce ajoutée', {y: last.year, v: per(last.spent, last.acts)}))}</small></summary>
            <div class="i36b-scroll"><table class="i36b-table"><thead><tr><th>${esc(i18n('Année'))}</th><th>${esc(i18n('Dépensé'))}</th><th>${esc(i18n('Pièces ajoutées'))}</th><th>${esc(i18n('€ / pièce'))}</th><th>${esc(who)}</th><th>${esc(i18n('€ / ancêtre'))}</th></tr></thead>
            <tbody>${ys.map(y => `<tr><td>${y.year}</td><td>${esc(money(y.spent))}</td><td>${y.acts}</td><td>${esc(per(y.spent, y.acts))}</td><td>${y.people}</td><td>${esc(per(y.spent, y.people))}</td></tr>`).join('')}</tbody></table></div>
            ${tot ? `<p>${esc(i18n('Par sorte'))} : ${Object.entries(r.categories).filter(([, v]) => v > 0).map(([k, v]) => `${esc(i18n(cats[k] || k))} ${Math.round(v / tot * 100)} %`).join(' · ')}</p>` : ''}
            <p class="muted"><small>${esc(i18n('Pièces ajoutées : médias et sources créés cette année-là ; {w} : d’après le Journal des modifications. Une indication pour voir quelles dépenses valent le coup.', {w: who}))}</small></p>`;
        box.addEventListener('toggle', () => savePref({budgetOpen: box.open}));
    }

    /* ═════════ où se poser ═════════ */
    function addBtn(page, attr, html, run) {
        const bar = page.querySelector('.ui-ph-actions') || page.querySelector('.page-actions'); if (!bar || page.querySelector(`[${attr}]`)) return;
        bar.insertAdjacentHTML('beforeend', `<button type="button" class="button small secondary" ${attr}>${html}</button>`);
        page.querySelector(`[${attr}]`).addEventListener('click', run);
    }
    let pending = 0;
    function decorate() {
        pending = 0; const st = S(), w = ws(); if (!w || st.module !== 'listes') return;
        const page = w.querySelector('section.page'); if (!page) return;
        const t = st.listType;
        if (['persons', 'sosa', 'daboville'].includes(t)) addBtn(page, 'data-i36b-cmp-open', `⚖️ ${esc(i18n('Comparer deux listes'))}`, openCompare);
        if (t === 'reminders' && !kiosk() && page.querySelector('#add-standalone-reminder') && !page.querySelector('[data-i36b-away-open]')) {
            page.querySelector('#add-standalone-reminder').insertAdjacentHTML('afterend', `<button type="button" class="button secondary" data-i36b-away-open title="${esc(i18n('Tous les rappels de la période reportés d’un coup'))}">🏖 ${esc(i18n('Je pars…'))}</button>`);
            page.querySelector('[data-i36b-away-open]').addEventListener('click', openAway);
        }
        if (t === 'signatures') addBtn(page, 'data-i36b-sign-open', `✍️ ${esc(i18n('Une signature au fil de la vie'))}`, pickSignPerson);
        if (t === 'research_budget') decorateBudget(page);
    }
    const later = () => { if (!pending) pending = requestAnimationFrame(decorate); };
    function start() { const w = ws(); if (!w) return setTimeout(start, 300); new MutationObserver(later).observe(w, {childList: true, subtree: true}); later(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    ext.idees36b = {...(ext.idees36b || {}), openCompare, setOf, openAway, openSignLife, decorateBudget};
})();
