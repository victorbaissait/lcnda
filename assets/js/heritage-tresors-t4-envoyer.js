/* LCNDA — 📤 « Envoyer vers… » : 12 destinations de plus, utiles partout (Trésors, plan « Envoyer / exporter », partie B).
 * S'ajoutent à ext.sendTargets (heritage-envoyer.js) ; le menu ne montre que celles qui savent recevoir ce qu'on envoie.
 * Trois sortes de contenu en plus de celles d'heritage-envoyer.js :
 *   'people' : {people: [{id, name}]} ou {ids}       'places' : {places: [{name, lat, lon, desc}]}       'dates' : {dates: [{date, title, desc}]}
 * Ce qui existait déjà, gardé tel quel (heritage-connexions.js, heritage-enquete-photo.js) : 🧺 panier (cx_basket), 📝 note sur une fiche
 * (cx_note), 🕵️ enquête (cx_investigation), 🧩 tableau d'une enquête (cx_board), 🔎 enquête photo — ici seulement pour les sortes qui leur manquaient.
 * Les nouvelles :
 *   🧺 panier · 🕵️ enquête · 📖 Livre de famille · 🗺 carte : par « 📍 Mettre dans… » (ext.dropTargets + ext.connexions.deliver : ↶ Annuler compris)
 *   📒 une nouvelle fiche thématique · 📌 le tableau de bord (un widget épinglé) · 📊 un diagramme (Tableur → 🎯 Préparer pour… → Diagramme)
 *   📅 l'agenda (.ics, un fichier gardé sur l'ordinateur) · 🎲 un jeu (memory des images, quiz d'un tableau ou de personnes)
 *   🎚️ le Studio son · 🔊 lu à voix haute · 🪄 un de mes trésors · 🗂 garder dans les médias · ⤓ télécharger (ext.downloadMenu, tous les formats)
 * 🔒 Les personnes vivantes (ou vivantes probables) et les fiches confidentielles ne partent jamais (retirées avant l'envoi).
 * Essai : tests/test-tresors-t4.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const CX = () => ext.connexions || null;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const arr = v => (Array.isArray(v) ? v : []);
    const DT = id => (ext.dropTargets || []).find(t => t.id === id && (!t.enabled || t.enabled() !== false));
    const I = () => ext.downloadInternals || {};
    const textOf = html => { const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '$&\n').replace(/<br\s*\/?>/gi, '\n'); return (d.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); };
    const plural = (n, a, b) => (A().plural ? A().plural(n, a, b) : `${n} ${n > 1 ? (b || a + 's') : a}`);

    /* ═════════ 🔒 les personnes : jamais les vivants ni les fiches confidentielles ═════════ */
    async function cleanPeople(d) {
        let list = (arr(d.people).length ? arr(d.people) : arr(d.ids).map(id => ({id}))).filter(x => x && Number(x.id));
        let tr = null; try { tr = await ext.tresors?.T?.tree(); } catch (_) { tr = null; }
        const hid = I().hiddenPerson || (() => false);
        list = list.map(x => { const p = tr?.byId?.get(Number(x.id)); return p ? {...x, name: x.name || ext.tresors.T.name(p), by: x.by ?? p.by, dy: x.dy ?? p.dy, living: x.living || p.living, priv: x.priv || p.priv} : x; })
            .filter(x => !hid(x) && (!tr || tr.byId?.has(Number(x.id))));
        return list;
    }
    /** ce qu'on envoie → des éléments « 📍 Mettre dans… » (heritage-connexions.js) */
    async function items(kind, d, o) {
        const origin = CX()?.screenOrigin?.() || null, label = String(d.name || o.title || T('Envoyé')).slice(0, 200);
        if (kind === 'people') return (await cleanPeople(d)).map(x => ({kind: 'person', ref_id: Number(x.id), title: String(x.name || label).slice(0, 200), value: '', origin}));
        if (kind === 'places') return arr(d.places).map(x => { const pl = I().placesOf?.({places: [x]})?.[0]; return Number(x.id) && !pl ? {kind: 'place', ref_id: Number(x.id), title: String(x.name || label), value: '', origin}
            : pl ? {kind: 'datum', ref_id: 0, title: pl.name || label, value: `${pl.lat.toFixed(5)}, ${pl.lon.toFixed(5)}${pl.desc ? ` — ${pl.desc}` : ''}`.slice(0, 2000), data: {lat: pl.lat, lon: pl.lon}, origin} : null; }).filter(Boolean);
        if (kind === 'dates') return arr(d.dates).map(x => ({kind: 'datum', ref_id: 0, title: String(x.title || x.summary || label).slice(0, 200), value: String(typeof x.date === 'object' ? [x.date.d, x.date.m, x.date.y].filter(Boolean).join('/') : x.date || '') + (x.desc ? ` — ${x.desc}` : ''), origin}));
        if (kind === 'rows') { const rows = arr(d.rows); return [{kind: 'set', ref_id: 0, title: label, value: '', data: {columns: rows[0] || [], rows: rows.slice(1), source: origin?.label || ''}, origin}]; }
        if (kind === 'image' || kind === 'audio' || kind === 'video') return [{kind: 'media', ref_id: Number(d.media?.id) || 0, title: d.media?.title || label, data: {filename: d.media?.filename || ''}, origin}];
        if (kind === 'images') return arr(d.medias).map(m => ({kind: 'media', ref_id: Number(m.id), title: m.title || m.filename, data: {filename: m.filename}, origin}));
        return [{kind: 'text', ref_id: 0, title: label, value: textOf(d.html).slice(0, 20000), origin}];
    }
    const viaDrop = id => async (kind, d, o) => { const t = DT(id); if (!t || !CX()?.deliver) throw new Error(T('Cet outil n’est pas chargé.')); const it = await items(kind, d, o); if (!it.length) throw new Error(T('Rien à envoyer.')); return CX().deliver(t, it, {anchor: o.anchor}); };
    /** un texte simple de ce qu'on envoie (le Livre, une fiche thématique, un trésor) */
    async function plainOf(kind, d) {
        if (kind === 'text') return textOf(d.html);
        if (kind === 'rows') return arr(d.rows).map(r => arr(r).join(' · ')).join('\n');
        if (kind === 'people') return (await cleanPeople(d)).map(x => `• ${x.name || ''}${x.by || x.dy ? ` (${x.by || '?'}–${x.dy || ''})` : ''}`).join('\n');
        if (kind === 'places') return arr(d.places).map(x => `• ${x.name || ''}${x.desc ? ` — ${x.desc}` : ''}`).join('\n');
        if (kind === 'dates') return arr(d.dates).map(x => `• ${typeof x.date === 'object' ? [x.date.d, x.date.m, x.date.y].filter(Boolean).join('/') : x.date || ''} ${x.title || ''}`).join('\n');
        return '';
    }

    /* ═════════ 📒 une nouvelle fiche thématique (comme « ⤓ Exporter → 📤 Fiche thématique », app-fiche-exports.js) ═════════ */
    async function toTopicSheet(kind, d, o) {
        const api = A().api, title = String(d.name || o.title || T('Nouvelle fiche')).slice(0, 200), text = await plainOf(kind, d);
        if (!text.trim()) throw new Error(T('Rien à envoyer.'));
        const res = await api('save_topic_sheet', {}, {method: 'POST', body: {title, subtitle: '', icon: '📒', color: '', blocks: [{id: 'b' + Math.random().toString(36).slice(2, 9), type: 'text', title: '', width: '12', text: text.slice(0, 50000)}]}});
        const id = Number(res?.result?.id || res?.id); if (!id) throw new Error(T('La fiche n’a pas pu être créée.'));
        const S = A().state || {}; S.ficheId = id; A().setModule?.('fiches');
        A().undoToast?.(T('📒 Fiche thématique « {nm} » créée.', {nm: title}), {undo: async () => { await api('delete_topic_sheet', {}, {method: 'POST', body: {id}}); if (S.ficheId === id) { S.ficheId = 0; A().setModule?.('fiches'); } }});
    }

    /* ═════════ 📌 le tableau de bord : un widget épinglé (image, tableau, liste) ; un texte : « Texte libre » (tab_note, existait déjà) ═════════ */
    const PIN = 'pin_outil'; // pas « tr_ » : ce préfixe est celui des widgets des Trésors (tests/tresors-cas-12.js les compte)
    function registerPin() {
        const app = A(); if (!app.defaultDashboardBlocks) return false;
        if (!app.defaultDashboardBlocks.some(x => x[0] === PIN)) app.defaultDashboardBlocks.push([PIN, '📌 Épinglé depuis un outil']);
        if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[PIN] = app.defaultDashboardBlockSpans[PIN] || '6';
        if (app.dashboardWidgetInfo && !app.dashboardWidgetInfo[PIN]) app.dashboardWidgetInfo[PIN] = T('Une image, un tableau ou une liste envoyés depuis un outil (« 📤 Envoyer vers… → 📌 Épingler au tableau de bord »).');
        return true;
    }
    if (!registerPin()) document.addEventListener('DOMContentLoaded', registerPin, {once: true});
    ext.dashboard = ext.dashboard || {};
    ext.dashboard[PIN] = {load: () => Promise.resolve(null), render: (index, widget, span) => {
        const c = widget.config || {}, title = String(c.title || T('📌 Épinglé')).slice(0, 120);
        let body = '';
        if (c.kind === 'image' && c.media?.filename) body = `<figure class="t4-pin-img"><img src="media/${esc(encodeURIComponent(c.media.filename))}" alt="${esc(c.media.title || title)}" loading="lazy">${c.media.title ? `<figcaption>${esc(c.media.title)}</figcaption>` : ''}</figure>`;
        else if (c.kind === 'rows' && arr(c.rows).length) body = `<div class="t4-pin-tbl"><table>${c.rows.map((r, i) => `<tr>${arr(r).map(v => (i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`)).join('')}</tr>`).join('')}</table></div>`;
        else if (c.kind === 'list' && arr(c.lines).length) body = `<ul class="t4-pin-list">${c.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
        return A().card(index, title, '', body || A().empty(T('Rien d’épinglé ici : choisis « 📤 Envoyer vers… → 📌 Épingler au tableau de bord » dans un outil.'), {icon: '📌'}), span);
    }};
    function pin(type, config, title) {
        const app = A(); if (!app.dashboardBlockSettings || !app.dashboardNewWidget || !app.saveDashboardBlockSettings || !app.undoLocalChange) throw new Error(T('Le tableau de bord n’est pas chargé.'));
        registerPin();
        const st = app.state || {}, meta = app.dashboardSpaceDo ? app.dashboardSpaceDo('', () => app.dashboardPages?.()) : app.dashboardPages?.(), page = meta?.pages?.find(x => x.id === meta.defaultPage) || meta?.pages?.[0] || {};
        const doIt = () => { const keep = st.dashboardPage; st.dashboardPage = page.id || keep; try { const s = app.dashboardBlockSettings(); s.widgets.push(app.dashboardNewWidget(type, {width: '6', config})); app.saveDashboardBlockSettings(s); } finally { st.dashboardPage = keep; } };
        app.undoLocalChange(T('📌 « {t} » épinglé au tableau de bord, page « {p} ».', {t: title, p: page.name || T('Vue d’ensemble')}), ['genealogie-dashboard-blocks'], () => (app.dashboardSpaceDo ? app.dashboardSpaceDo('', doIt) : doIt()));
    }
    async function toDashboard(kind, d, o) {
        const title = String(d.name || o.title || T('Épinglé')).slice(0, 120);
        if (kind === 'text') return pin('tab_note', {title, text: textOf(d.html).slice(0, 8000)}, title);
        if (kind === 'image') return pin(PIN, {kind: 'image', title, media: {id: Number(d.media.id), filename: String(d.media.filename), title: String(d.media.title || '')}}, title);
        if (kind === 'images') { const m = arr(d.medias)[0]; if (!m) throw new Error(T('Rien à envoyer.')); return pin(PIN, {kind: 'image', title, media: {id: Number(m.id), filename: String(m.filename), title: String(m.title || '')}}, title); }
        if (kind === 'rows') return pin(PIN, {kind: 'rows', title, rows: arr(d.rows).slice(0, 61).map(r => arr(r).slice(0, 12).map(v => String(v ?? '').slice(0, 200)))}, title);
        const lines = (await plainOf(kind, d)).split('\n').map(l => l.replace(/^•\s*/, '').trim()).filter(Boolean).slice(0, 80);
        if (!lines.length) throw new Error(T('Rien à envoyer.'));
        return pin(PIN, {kind: 'list', title, lines: lines.map(l => l.slice(0, 300))}, title);
    }

    /* ═════════ 📊 un diagramme : le tableau dans le Tableur, puis « 🎯 Préparer pour… → Diagramme » (les colonnes vérifiées) ═════════ */
    async function toDiagram(kind, d, o) {
        const rows = kind === 'rows' ? arr(d.rows) : I().rowsOf?.(d) || [];
        if (rows.length < 2) throw new Error(T('Il faut un tableau d’au moins deux lignes pour un diagramme.'));
        const ed = await ext.openRowsInSheet({name: d.name || o.title || T('Tableau'), rows});
        const prep = ext.tableurCiblesInternals?.prepare;
        if (ed && prep) setTimeout(() => { try { ed.select?.(0, 0); prep(ed, 'diagram'); } catch (_) { toast(T('Dans le Tableur : « 🎯 Préparer pour… » → Diagramme.')); } }, 300);
        else toast(T('Dans le Tableur : « 🎯 Préparer pour… » → Diagramme.'));
    }

    /* ═════════ 📅 l'agenda : un fichier .ics (les dates d'un tableau : la colonne qui a des dates) ═════════ */
    function datesOfRows(rows) {
        const [head = [], ...body] = arr(rows); if (!body.length) return [];
        const isDate = v => /^\s*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.]\d{1,2}[/.]\d{4})\s*$/.test(String(v ?? ''));
        let col = head.findIndex((h, i) => /date|jour|naissance|décès|deces|mariage|when|day/i.test(String(h)) && body.some(r => isDate(r[i])));
        if (col < 0) col = head.findIndex((_, i) => body.filter(r => isDate(r[i])).length >= Math.max(1, body.length / 2));
        if (col < 0) return [];
        const tcol = head.findIndex((_, i) => i !== col && body.some(r => String(r[i] ?? '').trim()));
        return body.filter(r => isDate(r[col])).map(r => ({date: String(r[col]).trim(), title: tcol >= 0 ? String(r[tcol] ?? '') : String(head[col] || ''), desc: head.map((h, i) => (i !== col && i !== tcol && String(r[i] ?? '').trim() ? `${h} : ${r[i]}` : '')).filter(Boolean).join(' · ')}));
    }
    async function toIcs(kind, d, o) {
        const dates = kind === 'dates' ? arr(d.dates) : datesOfRows(d.rows);
        if (!dates.length) throw new Error(T('Aucune date avec un jour précis : rien à mettre dans un agenda.'));
        if (!ext.downloadAs) throw new Error(T('Le téléchargement n’est pas chargé.'));
        await ext.downloadAs({kind: 'dates', name: d.name || o.title || T('Agenda'), dates, yearly: d.yearly}, 'ics', {quiet: true});
        toast(T('📅 Fichier d’agenda téléchargé : ouvre-le pour l’ajouter à ton agenda.'), 'success');
    }

    /* ═════════ 🎲 un jeu : memory des images, quiz d'un tableau ou de personnes ═════════ */
    const shuffle = (a, rnd = Math.random) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    function gameDialog(title, html, bind) {
        const dl = document.createElement('dialog'); dl.className = 'modal t4-game';
        dl.innerHTML = `<div class="modal-head"><div><span class="eyebrow">🎲 ${esc(T('JEU'))}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-t4-x aria-label="${esc(T('Fermer'))}">×</button></div><div class="t4-game-body" data-t4-body>${html}</div>`;
        document.body.appendChild(dl); dl.addEventListener('close', () => dl.remove()); dl.querySelector('[data-t4-x]').addEventListener('click', () => dl.close());
        dl.showModal(); bind(dl.querySelector('[data-t4-body]'), dl); return dl;
    }
    function memory(medias, title) {
        const list = medias.filter(m => m?.filename).slice(0, 8); if (list.length < 2) throw new Error(T('Il faut au moins deux images pour un memory.'));
        const cards = shuffle([...list, ...list].map((m, i) => ({m, k: list.indexOf(m), i})));
        let open = [], found = 0, moves = 0;
        return gameDialog(T('🃏 Memory : {t}', {t: title}), `<p class="muted" data-t4-st>${esc(T('Retourne deux cartes : retrouve les paires.'))}</p><div class="t4-mem">${cards.map((c, i) => `<button type="button" class="t4-card" data-t4-c="${i}" aria-label="${esc(T('Carte {n}', {n: i + 1}))}"><img src="media/${esc(encodeURIComponent(c.m.filename))}" alt="" hidden></button>`).join('')}</div>`, box => {
            box.addEventListener('click', e => { const b = e.target.closest('[data-t4-c]'); if (!b || b.classList.contains('is-up') || open.length >= 2) return;
                b.classList.add('is-up'); b.querySelector('img').hidden = false; open.push(b);
                if (open.length < 2) return; moves++;
                const [x, y] = open, same = cards[x.dataset.t4C].k === cards[y.dataset.t4C].k;
                setTimeout(() => { if (same) { found++; x.classList.add('is-found'); y.classList.add('is-found'); } else [x, y].forEach(c => { c.classList.remove('is-up'); c.querySelector('img').hidden = true; });
                    open = []; box.querySelector('[data-t4-st]').textContent = found === list.length ? T('🎉 Bravo ! Toutes les paires en {n} coups.', {n: moves}) : T('{f} paire(s) sur {n} · {m} coups', {f: found, n: list.length, m: moves}); }, same ? 250 : 900); });
        });
    }
    function quiz(qs, title) {
        if (qs.length < 2) throw new Error(T('Pas assez de questions pour un quiz.'));
        let i = 0, score = 0;
        return gameDialog(T('❓ Quiz : {t}', {t: title}), '', box => {
            const draw = () => { if (i >= qs.length) { box.innerHTML = `<p class="t4-quiz-end">${esc(T('🎉 Fini : {s} bonnes réponses sur {n}.', {s: score, n: qs.length}))}</p><p><button type="button" class="button" data-t4-again>${esc(T('↺ Rejouer'))}</button></p>`; return; }
                const q = qs[i]; box.innerHTML = `<p class="muted">${esc(T('Question {i} sur {n}', {i: i + 1, n: qs.length}))}</p><p class="t4-quiz-q">${esc(q.q)}</p><div class="t4-quiz-a">${q.choices.map((c, k) => `<button type="button" class="button secondary" data-t4-a="${k}">${esc(c)}</button>`).join('')}</div><p class="t4-quiz-fb" data-t4-fb aria-live="polite"></p>`; };
            box.addEventListener('click', e => {
                if (e.target.closest('[data-t4-again]')) { i = 0; score = 0; return draw(); }
                const b = e.target.closest('[data-t4-a]'); if (!b || box.querySelector('.is-good, .is-bad')) return;
                const q = qs[i], ok = q.choices[Number(b.dataset.t4A)] === q.a; if (ok) score++;
                b.classList.add(ok ? 'is-good' : 'is-bad'); box.querySelector('[data-t4-fb]').textContent = ok ? T('✓ Juste !') : T('✗ C’était : {a}', {a: q.a});
                setTimeout(() => { i++; draw(); }, ok ? 700 : 1600);
            });
            draw();
        });
    }
    function quizOfRows(rows) {
        const [head = [], ...body] = arr(rows), b = body.filter(r => String(r[0] ?? '').trim() && String(r[1] ?? '').trim());
        const answers = [...new Set(b.map(r => String(r[1])))]; if (b.length < 2 || answers.length < 2) return [];
        return shuffle(b).slice(0, 10).map(r => ({q: T('{a} : quelle est la réponse pour « {c} » ?', {a: String(r[0]), c: String(head[1] || T('la 2e colonne'))}), a: String(r[1]), choices: shuffle([String(r[1]), ...shuffle(answers.filter(x => x !== String(r[1]))).slice(0, 3)])}));
    }
    async function quizOfPeople(d) {
        const tr = await ext.tresors?.T?.tree(); if (!tr) return [];
        const ppl = (await cleanPeople(d)).map(x => tr.byId.get(Number(x.id))).filter(p => p?.by), years = [...new Set(ppl.map(p => p.by))];
        return shuffle(ppl).slice(0, 10).map(p => { const near = shuffle([...new Set([...years.filter(y => y !== p.by), p.by - 7, p.by + 5, p.by - 13, p.by + 11])].filter(y => y !== p.by)).slice(0, 3);
            return {q: ext.tresors.T.g(p, 'En quelle année est né {name} ?', 'En quelle année est née {name} ?', {name: ext.tresors.T.name(p)}), a: String(p.by), choices: shuffle([p.by, ...near]).map(String)}; });
    }
    async function toGame(kind, d, o) {
        const title = String(d.name || o.title || T('Mon jeu')).slice(0, 80);
        if (kind === 'images') return memory(arr(d.medias), title);
        if (kind === 'rows') { const q = quizOfRows(d.rows); if (!q.length) throw new Error(T('Il faut un tableau à deux colonnes (une question, une réponse) et au moins deux lignes.')); return quiz(q, title); }
        if (kind === 'people') { const q = await quizOfPeople(d); if (q.length < 2) throw new Error(T('Pas assez de personnes avec une année de naissance pour un quiz.')); return quiz(q, title); }
        throw new Error(T('Rien à envoyer.'));
    }

    /* ═════════ 🪄 un de mes trésors : un morceau de plus (texte, image, galerie) ═════════ */
    async function toMine(kind, d, o, anchor) {
        const M = ext.tresorMes; if (!M?.ready) throw new Error(T('« Mes trésors » n’est pas chargé.'));
        await M.ready(); const list = M.list();
        if (!list.length) throw new Error(T('Tu n’as pas encore de trésor à toi : ✨ Trésors → 🪄 Mes trésors → « ＋ Créer mon trésor ».'));
        const it = await new Promise(res => UI().menuAt?.(anchor || document.activeElement || document.body, list.slice(0, 40).map(x => ({icon: x.icon || '🪄', label: x.name, run: () => res(x)})), {title: T('Dans quel trésor ?'), onClose: () => setTimeout(() => res(null), 50)}));
        if (!it) return null;
        const title = String(d.name || o.title || '').slice(0, 120), before = M.clone(it);
        let piece;
        if (kind === 'image') piece = M.newPiece('document', {title, opts: {media: {id: Number(d.media.id), filename: d.media.filename, title: d.media.title || title}}});
        else if (kind === 'images') piece = M.newPiece('gallery', {title, opts: {media: arr(d.medias).slice(0, 40).map(m => ({id: Number(m.id), filename: m.filename, thumbnail: '', title: m.title || ''}))}});
        else { const t = (await plainOf(kind, d)).replace(/[{}]/g, m => (m === '{' ? '(' : ')')); if (!t.trim()) throw new Error(T('Rien à envoyer.')); piece = M.newPiece('text', {title, opts: {text: t.slice(0, 20000)}}); } // pas de { } : ce seraient des variables
        if (!piece) throw new Error(T('Rien à envoyer.'));
        const next = M.clone(it); next.data.pieces = [...arr(next.data.pieces), piece];
        await M.save(next, {label: T('Ajouté par « Envoyer vers… »')}); ext.tresors?.refreshMine?.();
        const note = A().undoToast?.(T('🪄 Ajouté à « {t} ».', {t: it.name}), {undo: async () => { await M.save(before, {label: T('↶ Annulé')}); ext.tresors?.refreshMine?.(); }}), acts = note?.querySelector?.('.ui-toast-acts');
        if (acts) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ui-toast-btn'; b.textContent = T('Ouvrir'); b.addEventListener('click', () => { note.close?.(); ext.tresors?.open?.(M.keyOf(it.id)); }); acts.append(b); }
        return null;
    }

    /* ═════════ 🗂 garder dans les médias (une image, un son, une vidéo y sont rangés avant l'envoi ; un dessin : en PNG) ═════════ */
    async function toMedia(kind, d, o) {
        if (kind === 'svg') { const b = await ext.tresors.T.svgPng(String(d.svg || ''), 2000); const r = await ext.rtUploadCopy(b, {title: d.name || o.title || T('Dessin')}); return toast(T('🗂 Rangé dans les médias : « {t} ».', {t: d.name || o.title || T('Dessin')}), 'success', {action: {label: T('Ouvrir'), run: () => A().openMediaById?.(Number(r.media_id || r.id))}}); }
        const n = kind === 'images' ? arr(d.medias).length : 1;
        toast(T('🗂 Gardé dans les médias ({n}).', {n: plural(n, T('fichier'), T('fichiers'))}), 'success');
    }

    /* ═════════ les destinations ═════════ */
    const ALL = ['image', 'images', 'text', 'rows', 'audio', 'video', 'svg', 'people', 'places', 'dates'];
    const NEW = [
        {key: 'tr-basket', icon: '🧺', label: 'Dans le panier', group: 'Ranger', kinds: ['people', 'places', 'dates'], ready: () => !!CX()?.take && !kiosk(), run: async (k, d, o) => { const it = await items(k, d, o); if (!it.length) throw new Error(T('Rien à envoyer.')); return CX().take(it); }},
        {key: 'tr-investigation', icon: '🕵️', label: 'Dans une enquête (piste ou pièce)…', group: 'Enquête', kinds: ['people', 'places', 'dates'], ready: () => !!DT('investigation') && !kiosk(), run: viaDrop('investigation')},
        {key: 'tr-note', icon: '📝', label: 'Dans une note sur une fiche…', group: 'Ranger', kinds: ['people', 'places', 'dates'], ready: () => !!DT('note') && !kiosk(), run: viaDrop('note')},
        {key: 'tr-topic', icon: '📒', label: 'Dans une nouvelle fiche thématique', group: 'Fiches', kinds: ['text', 'rows', 'people', 'places', 'dates'], ready: () => !!ext.fiches && !!A().api && !kiosk(), run: toTopicSheet},
        {key: 'tr-book', icon: '📖', label: 'Dans le Livre de famille', group: 'Livre de famille', kinds: ['text', 'rows', 'people', 'places', 'dates'], ready: () => !!DT('book') && !kiosk(), run: viaDrop('book')},
        {key: 'tr-map', icon: '🗺', label: 'Sur la carte (calque « 📌 Mis sur la carte »)', group: 'Carte', kinds: ['places', 'rows'], ready: () => !!DT('map') && !kiosk(), run: viaDrop('map')},
        {key: 'tr-dashboard', icon: '📌', label: 'Épingler au tableau de bord', group: 'Tableau de bord', kinds: ['image', 'images', 'text', 'rows', 'people', 'places', 'dates'], ready: () => !!A().dashboardNewWidget && !kiosk(), run: toDashboard},
        {key: 'tr-diagram', icon: '📊', label: 'En diagramme (des chiffres)', group: 'Diagrammes', kinds: ['rows'], ready: () => !!ext.openRowsInSheet, run: toDiagram},
        {key: 'tr-ics', icon: '📅', label: 'Dans mon agenda (fichier .ics)', group: 'Agenda', kinds: ['dates', 'rows'], ready: () => !!A().ics?.build && !!ext.downloadAs, run: toIcs},
        {key: 'tr-game', icon: '🎲', label: 'En jeu (memory ou quiz)', group: 'Jeux', kinds: ['images', 'rows', 'people'], ready: () => true, run: toGame},
        {key: 'tr-audio', icon: '🎚️', label: 'Dans le Studio son', group: 'Studio son', kinds: ['audio'], ready: () => !!ext.openAudioStudio && !kiosk(), run: (k, d) => ext.openAudioStudio({id: Number(d.media.id), filename: d.media.filename, title: d.media.title || ''})},
        {key: 'tr-say', icon: '🔊', label: 'Lu à voix haute', group: 'Studio son', kinds: ['text'], ready: () => 'speechSynthesis' in window && !!ext.tresors?.T?.say,
            run: (k, d) => { const t = textOf(d.html).slice(0, 30000); if (!t) throw new Error(T('Rien à lire.')); ext.tresors.T.hush(); ext.tresors.T.say(t); toast(T('🔊 Lecture à voix haute…'), '', {action: {label: T('⏹ Arrêter'), run: () => ext.tresors.T.hush()}}); }},
        {key: 'tr-mine', icon: '🪄', label: 'Dans un de mes trésors…', group: 'Trésors', kinds: ['image', 'images', 'text', 'rows', 'people', 'places', 'dates'], ready: () => !!ext.tresorMes?.save && !ext.tresorMes.RO?.(), run: (k, d, o) => toMine(k, d, o, o.anchor)},
        {key: 'tr-media', icon: '🗂', label: 'Garder dans les médias', group: 'Médias', kinds: ['image', 'images', 'audio', 'video', 'svg'], ready: () => !!ext.rtUploadCopy && !kiosk(), run: toMedia},
        {key: 'tr-download', icon: '⤓', label: 'Télécharger (tous les formats)…', group: 'Télécharger', kinds: ALL, ready: () => !!ext.downloadMenu,
            run: (k, d, o) => ext.downloadMenu(o.anchor && o.anchor instanceof Element ? o.anchor : document.activeElement || document.body, () => {
                const name = d.name || o.title || '';
                if (k === 'image' || k === 'audio' || k === 'video') return d.blob ? {kind: k === 'image' ? 'image' : 'audio', blob: d.blob, name} : {kind: k === 'image' ? 'image' : 'audio', media: d.media, name};
                if (k === 'images') return {kind: 'image', media: arr(d.medias)[0], name};
                if (k === 'people') return cleanPeople(d).then(people => ({kind: 'people', people, name}));
                return {...d, kind: k, name};
            })},
    ];
    const KIND_TITLE = {people: 'Envoyer les personnes vers…', places: 'Envoyer les lieux vers…', dates: 'Envoyer les dates vers…'};
    function addTargets() {
        const L = ext.sendTargets; if (!Array.isArray(L)) return false;
        NEW.forEach(t => { if (!L.some(x => x.key === t.key)) L.push(t); });
        return true;
    }
    // heritage-envoyer.js (chargé après) pose ext.sendTargets : on s'y ajoute encore quand toute la page est lue
    addTargets(); document.addEventListener('DOMContentLoaded', addTargets, {once: true}); { const w = setInterval(() => { if (addTargets() && document.readyState !== 'loading') clearInterval(w); }, 300); setTimeout(() => clearInterval(w), 30000); }
    ext.sendTargetsT4 = {keys: NEW.map(t => t.key), KIND_TITLE, items, cleanPeople, datesOfRows, quizOfRows}; // pour les essais
})();
