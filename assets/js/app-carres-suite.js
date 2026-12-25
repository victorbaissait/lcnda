/* LCNDA — ▦ Carrés du haut : la suite (maquette approuvée : docs/design/carres-plus.html, cartes 1 à 10).
 *  A · une amélioration : 💾 Sauvegarder maintenant (orange après 7 jours, rouge « ! » après 30, un petit panneau).
 *  B · des raccourcis vers ce qui existe déjà (seul le carré est nouveau ; « → » emmène à l'écran complet) :
 *      🔎 Tout chercher (app-tout-chercher.js) · 👶 Prénom (heritage-prenoms-france.js, saints, tr-prenoms) · 🔤 Alphabets des actes
 *      (heritage-alphabets.js) · ◔ Fiches à compléter (« Que manque-t-il ? », heritage-research-gaps.js) · 📎 Sans source (la liste de
 *      la colonne des personnes) · 📊 Complétude par génération (diagramme « Complétude », heritage-diagram-plus.js) · ⌨ Raccourcis
 *      clavier (la feuille F1) · ▤ Densité (Réglages → Formes et tailles → Densité, le même réglage) · 🎂 Dates à fêter (le carré 🎂 qui existait,
 *      agrandi comme son widget, heritage-dates-feter.js).
 *  Tous cachés au départ (Réglages → Apparence → « Boutons en haut à droite »). Rien n'est envoyé en ligne. En consultation 🔒 et pour
 *  un invité du réseau : lecture seule, jamais un vivant ni une fiche confidentielle (le serveur les écarte déjà).
 *  Le socle : app-carres.js ; la suite : app-carres-suite2.js ; serveur : lib/carres_suite.php ; essai : tests/test-carres-plus.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = ext.carres; if (!C) return;
    const A = () => window.LCNDA_APP || {};
    const {T, esc, fold, toast, undoToast, pop, reg, setBadge, setTip, elOf, readOnly, data, setData, locale} = C;
    const S = () => A().state || {};
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body = {}) => A().api(a, {}, {method: 'POST', body});
    const go = (module, set = {}) => { Object.assign(S(), set); A().persistUiState?.(); return A().setModule?.(module); };
    const openTab = tab => go('maintenance', {maintenanceTab: tab});
    const empty = s => `<p class="lc-cr-empty">${esc(s)}</p>`;
    const loading = () => empty(T('Chargement…'));
    const plural = (n, one, many) => `${new Intl.NumberFormat(locale()).format(Number(n) || 0)} ${T(Number(n) > 1 ? many : one)}`;
    const fmt = n => new Intl.NumberFormat(locale()).format(Number(n) || 0);
    const debounce = (fn, ms = 260) => { let t = 0; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    const openP = id => { C.closePop(false); if (Number(id)) A().openPersonById?.(Number(id)); };
    const bindOpen = el => el.addEventListener('click', e => { const b = e.target.closest('[data-cs-p]'); if (b) openP(b.dataset.csP); });
    const rootId = () => Number(A().sosaRootId?.()) || Number(S().bootstrap?.startPersonId) || 0;
    /** une ligne de personne (jamais « Personne #n » : le nom vient du serveur) */
    const pRow = (r, sub = '') => `<li><button type="button" class="lc-cr-li" data-cs-p="${Number(r.id) || 0}"><b>${esc(r.name)}</b><small>${esc([r.years, sub].filter(Boolean).join(' · '))}</small></button></li>`;
    const tabs = (key, list, cur) => `<div class="lc-cs-tabs" role="tablist">${list.map(([k, l, n]) => `<button type="button" role="tab" data-cs-${key}="${esc(k)}" aria-selected="${k === cur}" class="${k === cur ? 'is-on' : ''}">${esc(l)}${n != null ? ` <b>${fmt(n)}</b>` : ''}</button>`).join('')}</div>`;
    const foot = (label, attr) => `<button type="button" class="link-button" ${attr}>${esc(label)}</button>`;
    /** un carré caché en consultation et pour un invité (« rien à faire pour eux ») */
    const watched = new Set();
    const roWatch = id => {
        const fix = () => { const el = elOf(id); if (el && el.hidden !== readOnly()) { el.hidden = readOnly(); C.scheduleLayout(); } };
        setTimeout(fix, 0); if (watched.has(id)) return; watched.add(id);
        const mo = new MutationObserver(fix); mo.observe(document.body, {attributes: true, attributeFilter: ['class']}); mo.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
    };

    /* ═══════════════════ 💾 1. Sauvegarder maintenant, amélioré ═══════════════════ */
    const DAY = 864e5, ORANGE = 7, RED = 30; // seuils conseillés (maquette, « À décider » : 7 → orange, 30 → rouge)
    let bkSt = null, bkAt = 0;
    const bkStatus = async (fresh = false) => { if (!fresh && bkSt && Date.now() - bkAt < 60000) return bkSt; try { bkSt = await api('autobackup_status'); } catch (_) { bkSt = null; } bkAt = Date.now(); return bkSt; };
    const bkLast = st => { const t = Date.parse(st?.last_ok_time || '') || 0; const v = C.ls.get('genealogie-auto-backup-settings', {}) || {}; return Math.max(t, Number(v.lastRun) || 0); };
    const bkDays = t => (t ? Math.floor((Date.now() - t) / DAY) : Infinity);
    const agoTxt = d => (d === Infinity ? T('jamais') : d <= 0 ? T('aujourd’hui') : d === 1 ? T('hier') : T('il y a {n} jours', {n: d}));
    const longDate = t => new Intl.DateTimeFormat(locale(), {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'}).format(t);
    const sizeTxt = n => { n = Number(n) || 0; return n >= 1073741824 ? `${(n / 1073741824).toFixed(1)} Go` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`; };
    function bkPaint(st) {
        const el = elOf('sauver'); if (!el) return;
        const t = bkLast(st), d = bkDays(t);
        el.classList.toggle('lc-cs-red', d >= RED);
        setTip(el, t ? T('Sauvegarder maintenant — dernière copie {ago} ({d})', {ago: agoTxt(d), d: new Intl.DateTimeFormat(locale(), {dateStyle: 'medium'}).format(t)}) : T('Sauvegarder maintenant (⌘⇧B) — aucune copie pour l’instant'));
        if (d >= RED) setTimeout(() => { const b = el.querySelector('.lc-cr-badge'); if (b) { b.textContent = '!'; b.classList.add('is-alert'); } }, 0);
    }
    const sauver = C.byId('sauver');
    if (sauver) Object.assign(sauver, {pop: true, tip: 'Sauvegarder maintenant : depuis quand, et un bouton (⌘⇧B ; orange après 7 jours, rouge après 30)',
        mount: el => { roWatch('sauver'); bkStatus().then(bkPaint); },
        badge: async () => { const st = await bkStatus(), d = bkDays(bkLast(st)); bkPaint(st); return d >= RED ? {n: 1} : d >= ORANGE ? {n: 1, kind: 'dot'} : 0; },
        go: a => openSauver(a)});
    async function openSauver(anchor) {
        const p = pop(anchor, {title: `💾 ${esc(T('Sauvegarde'))}`, cls: 'lc-cs-sauve', body: loading(),
            foot: `<button type="button" class="button small" data-cs-bk-now>💾 ${esc(T('Sauvegarder maintenant'))}</button>${foot(T('Réglages de la sauvegarde'), 'data-cs-bk-cfg')}`});
        const draw = async (done = null) => {
            const st = await bkStatus(true), t = bkLast(st), d = bkDays(t), since = t ? await api('carres_suite', {w: 'sauve', since: Math.floor(t / 1000)}).catch(() => null) : null;
            const folder = String(st?.folder || '').split(/[\\/]/).filter(Boolean).pop() || '';
            p.set(`<p class="lc-cs-bk-age${d >= RED ? ' is-red' : d >= ORANGE ? ' is-orange' : ''}"><b>${esc(T('Dernière sauvegarde : {ago}', {ago: agoTxt(d)}))}</b></p>
                ${t ? `<p class="lc-cr-note">${esc(longDate(t))}${folder ? ` · ${esc(T('dans « {f} »', {f: folder}))}` : ''}</p>` : ''}
                ${since ? `<p>${esc(T('Depuis : {a}, {b}.', {a: plural(since.persons, 'fiche changée', 'fiches changées'), b: plural(since.media, 'photo ajoutée', 'photos ajoutées')}))}</p>` : ''}
                ${st ? `<label class="lc-cr-check"><input type="checkbox" data-cs-bk-close ${st.settings?.on_close ? 'checked' : ''}> ${esc(T('Sauvegarder aussi à la fermeture de l’app'))}</label>` : ''}
                ${done ? `<p class="lc-cs-ok" role="status">✓ ${esc(T('Sauvegardé · {s}', {s: sizeTxt(done.size)}))}${done.dir && window.lcnda?.openFolder ? ` <button type="button" class="link-button" data-cs-bk-dir>${esc(T('Ouvrir le dossier'))}</button>` : ''}</p>` : ''}`);
            bkPaint(st);
        };
        draw().catch(e => p.set(empty(e.message)));
        p.el.addEventListener('change', async e => {
            const c = e.target.closest('[data-cs-bk-close]'); if (!c) return;
            const on = c.checked;
            try { await post('autobackup_settings', {on_close: on}); undoToast(on ? T('Sauvegarde à la fermeture : allumée') : T('Sauvegarde à la fermeture : éteinte'), async () => { await post('autobackup_settings', {on_close: !on}); if (p.el.isConnected) draw(); }, '💾'); }
            catch (err) { c.checked = !on; toast(err.message, 'error'); }
        });
        p.el.addEventListener('click', async e => {
            if (e.target.closest('[data-cs-bk-cfg]')) { p.close(); openTab('sauvegarde'); return; }
            if (e.target.closest('[data-cs-bk-dir]')) { try { await window.lcnda.openFolder(bkSt?.folder || ''); } catch (_) {} return; }
            const b = e.target.closest('[data-cs-bk-now]'); if (!b) return;
            if (readOnly()) return toast(C.RO_MSG());
            b.disabled = true; b.textContent = T('Sauvegarde en cours…');
            try {
                const r = await post('autobackup_now'), f = (r.files || [])[0];
                if (!r.ok || !f) throw new Error(r.error || T('Sauvegarde impossible.'));
                await draw({size: f.size, dir: r.status?.folder || ''}); C.refreshBadges(true);
            } catch (err) { toast(err.message, 'error'); }
            finally { if (b.isConnected) { b.disabled = false; b.textContent = `💾 ${T('Sauvegarder maintenant')}`; } }
        });
    }

    /* ═══════════════════ 🔎 2. Tout chercher ═══════════════════ */
    const TC_PARTS = [['persons', 'Personnes'], ['sources', 'Sources'], ['investigations', 'Enquêtes'], ['places', 'Lieux']];
    function goTc(q) {
        const TC = ext.toutChercher; C.closePop(false);
        S().researchKind = 'tout'; A().persistUiState?.(); A().setModule?.('recherche');
        if (!TC) return; const st = TC.state?.(); if (st) st.q = q;
        let n = 0; const wait = () => { if (document.querySelector('.tc-page [data-tc-form]')) { TC.run(q); return; } if (++n < 100) setTimeout(wait, 50); }; wait();
    }
    reg({id: 'tout', icon: '🔎', label: 'Tout chercher', tip: 'Tout chercher : une case, les premiers résultats par sortes ; Entrée ouvre l’écran complet (existait déjà)', group: 'Aller vite', pop: true,
        go: a => {
            let cur = 'all', res = [], seq = 0;
            const p = pop(a, {title: `🔎 ${esc(T('Tout chercher'))}`, wide: true, cls: 'lc-cs-tc',
                body: `<input type="search" class="lc-cr-search" data-cs-tc-q placeholder="${esc(T('Un nom, un lieu, une source… (sosa:13 marche aussi)'))}" aria-label="${esc(T('Ce que tu cherches'))}" autofocus><div data-cs-tc-tabs></div><div data-cs-tc-out aria-live="polite"></div>`,
                foot: `<button type="button" class="link-button" data-cs-tc-all>${esc(T('Tout voir →'))}</button><span class="lc-cr-note">${esc(T('Entrée · Échap pour fermer'))}</span>`});
            const q = () => p.el.querySelector('[data-cs-tc-q]').value.trim();
            const draw = () => {
                const groups = res.filter(g => (g.items || []).length);
                p.el.querySelector('[data-cs-tc-tabs]').innerHTML = q() ? tabs('tc', [['all', T('Tout'), null], ...TC_PARTS.map(([k, l]) => [k, T(l), groups.find(g => g.part === k)?.n ?? null])], cur) : '';
                const show = groups.filter(g => cur === 'all' || g.part === cur);
                p.el.querySelector('[data-cs-tc-out]').innerHTML = !q() ? empty(T('Tape ce que tu cherches.')) : !show.length ? empty(T('Rien trouvé pour l’instant.'))
                    : show.map(g => `<p class="lc-cs-grp">${esc(T(TC_PARTS.find(x => x[0] === g.part)?.[1] || g.label || ''))} · ${fmt(g.n)}</p><ul class="lc-cr-list">${g.items.slice(0, cur === 'all' ? 3 : 10).map((it, i) => `<li><button type="button" class="lc-cr-li" data-cs-tc-it="${esc(g.part)}:${i}"><b>${esc(it.t || '')}</b><small>${esc([it.s, it.y].filter(x => x != null && x !== '').join(' · '))}</small></button></li>`).join('')}</ul>`).join('');
                p.place();
            };
            const run = debounce(async () => {
                const my = ++seq, text = q(); if (!text) { res = []; draw(); return; }
                const out = [];
                await Promise.all(TC_PARTS.map(async ([part]) => { try { const r = await api('tout_chercher', {q: text, o: JSON.stringify({parts: [part], accents: 1}), part}); (r.groups || []).forEach(g => { if ((g.items || []).length) out.push({part, label: g.label, n: g.n || g.items.length, items: g.items}); }); } catch (_) {} }));
                if (my !== seq || !p.el.isConnected) return;
                res = TC_PARTS.map(([k]) => { const gs = out.filter(g => g.part === k); return gs.length ? {part: k, n: gs.reduce((s, g) => s + g.n, 0), items: gs.flatMap(g => g.items)} : null; }).filter(Boolean);
                draw();
            }, 300);
            draw();
            p.el.addEventListener('input', e => { if (e.target.matches('[data-cs-tc-q]')) run(); });
            p.el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-cs-tc-q]') && q()) { e.preventDefault(); goTc(q()); } });
            p.el.addEventListener('click', e => {
                const tb = e.target.closest('[data-cs-tc]'); if (tb) { cur = tb.dataset.csTc; draw(); return; }
                if (e.target.closest('[data-cs-tc-all]')) { goTc(q()); return; }
                const it = e.target.closest('[data-cs-tc-it]'); if (!it) return;
                const [part, i] = it.dataset.csTcIt.split(':'), item = res.find(g => g.part === part)?.items[Number(i)];
                C.closePop(false); if (item && ext.toutChercher?.openItem) ext.toutChercher.openItem(item); else goTc(q());
            });
        }});

    /* ═══════════════════ 👶 3. Prénom ═══════════════════ */
    let origins = null;
    const loadOrigins = () => (origins = origins || (ext.L21t?.data ? ext.L21t.data('tr-prenoms.json.gz') : fetch('assets/data/tr-prenoms.json.gz', {credentials: 'same-origin'}).then(async r => {
        if (!r.ok || typeof DecompressionStream === 'undefined') return null; const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f) return JSON.parse(new TextDecoder().decode(buf));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    })).catch(() => null));
    const originOf = (W, name) => { const n = W?.n || {}, k = Object.keys(n).find(x => fold(x) === fold(name)); return k ? String(n[k]).replace(/↑.*$/, '').trim().slice(0, 260) : ''; };
    const mdTxt = md => { const [m, d] = String(md).split('-').map(Number); return m && d ? new Intl.DateTimeFormat(locale(), {day: 'numeric', month: 'short'}).format(new Date(2024, m - 1, d)) : md; };
    const firstOfOpen = () => { const p = S().module === 'personnes' ? S().currentPerson?.person : null; return p && p.living_status !== 'living' ? String(p.first_name || '').split(/[\s-]/)[0] : ''; };
    function openPrenom(anchor, name = '') {
        const p = pop(anchor, {title: `👶 ${esc(T('Prénom'))}`, wide: true, cls: 'lc-cs-prenom',
            body: `<input type="search" class="lc-cr-search" data-cs-pn-q placeholder="${esc(T('Un prénom'))}" aria-label="${esc(T('Un prénom'))}" value="${esc(name || firstOfOpen())}" autofocus><div data-cs-pn-out aria-live="polite"></div>`,
            foot: foot(T('Ouvrir dans Graphiques →'), 'data-cs-pn-graph')});
        let seq = 0;
        const run = debounce(async () => {
            const my = ++seq, v = p.el.querySelector('[data-cs-pn-q]').value.trim(), out = p.el.querySelector('[data-cs-pn-out]');
            if (!v) { out.innerHTML = empty(T('Tape un prénom.')); return; }
            out.innerHTML = loading();
            const [r, W, tr] = await Promise.all([api('carres_suite', {w: 'prenom', name: v}).catch(() => null), loadOrigins(), api('prenoms_transmis', {name: v}).catch(() => null)]);
            if (my !== seq || !p.el.isConnected) return;
            const fetes = (r?.fetes || []).map(f => mdTxt(f.md)), org = originOf(W, v), rows = (tr?.rows || []).filter(x => x.source_name).slice(0, 5);
            out.innerHTML = `<ul class="lc-cr-stats"><li>${esc(T('Fête'))} <b>${esc(fetes[0] || '—')}</b></li><li>${esc(T('Dans la famille'))} <b>${fmt(r?.count)}</b></li></ul>
                ${org ? `<p class="lc-cs-origin">${esc(T('Origine : {o}', {o: org}))}</p>` : ''}
                ${rows.length ? `<p class="lc-cs-grp">${esc(T('D’où il vient'))}</p><ul class="lc-cr-list">${rows.map(x => `<li><button type="button" class="lc-cr-li" data-cs-p="${Number(x.child) || 0}"><span>${esc(x.source_name)}${x.source_year ? ` ${esc(x.source_year)}` : ''} → ${esc(x.child_name)}${x.year ? ` ${esc(x.year)}` : ''}</span><small>${esc(T(x.rel || x.kind || ''))}</small></button></li>`).join('')}</ul>` : ''}`;
            p.place();
        }, 280);
        run(); bindOpen(p.el);
        p.el.addEventListener('input', e => { if (e.target.matches('[data-cs-pn-q]')) run(); });
        p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-pn-graph]')) { p.close(); go('graphiques', {graphMode: 'stats', graphStatsType: 'name_transmission'}); } });
        return p;
    }
    reg({id: 'prenom', icon: '👶', label: 'Prénom', tip: 'Un prénom : sa fête, son origine, combien dans la famille, d’où il vient (existait déjà dans Graphiques)', group: 'Découvrir', pop: true, go: a => openPrenom(a)});

    /* ═══════════════════ 🔤 4. Alphabets des actes ═══════════════════ */
    const OLD_LETTERS = [['ſ', 's long'], ['ꝛ', 'r rond'], ['ꝑ', 'per'], ['ꝯ', 'con'], ['ꝗ', 'quod'], ['⁊', 'et'], ['æ', 'ae'], ['œ', 'oe']];
    reg({id: 'alphabets', icon: '🔤', label: 'Alphabets des actes', tip: 'Alphabets des actes : quelle langue ?, l’alphabet d’une langue, les lettres anciennes (existait déjà dans les Réglages)', group: 'Petits outils', pop: true,
        go: a => {
            const X = ext.alphabets, D = window.LCNDA_ALPHABETS; let cur = 'guess';
            const langs = (D?.languages || []).slice().sort((x, y) => String(x.name).localeCompare(String(y.name), 'fr'));
            const body = () => `${tabs('ab', [['guess', T('Quelle langue ?')], ['lang', T('Une langue')], ['old', T('Lettres anciennes')]], cur)}<div data-cs-ab-out>${
                cur === 'guess' ? `<input type="search" class="lc-cr-search" data-cs-ab-g placeholder="${esc(T('Des lettres ou un mot de l’acte'))}" aria-label="${esc(T('Des lettres ou un mot de l’acte'))}"><div data-cs-ab-gout></div>`
                    : cur === 'lang' ? `<select data-cs-ab-l aria-label="${esc(T('Une langue'))}">${langs.map(l => `<option value="${esc(l.id)}">${esc(T(l.name))}</option>`).join('')}</select><div data-cs-ab-lout class="lc-cs-abl"></div>`
                        : `<ul class="lc-cs-old">${OLD_LETTERS.map(([c, n]) => `<li><b>${esc(c)}</b> = ${esc(T(n))}</li>`).join('')}</ul>`}</div>`;
            const p = pop(a, {title: `🔤 ${esc(T('Alphabets des actes'))}`, wide: true, cls: 'lc-cs-ab', body: X ? body() : empty(T('Pas disponible ici.')), foot: foot(T('Tout ouvrir →'), 'data-cs-ab-all')});
            const fill = () => { const l = p.el.querySelector('[data-cs-ab-l]'); if (l && X) { p.el.querySelector('[data-cs-ab-lout]').innerHTML = X.langHtml(l.value); } p.place(); };
            fill();
            p.el.addEventListener('click', e => {
                const t = e.target.closest('[data-cs-ab]'); if (t) { cur = t.dataset.csAb; p.set(body()); fill(); p.el.querySelector('[data-cs-ab-g], [data-cs-ab-l]')?.focus(); return; }
                if (e.target.closest('[data-cs-ab-all]')) { p.close(); openTab('calendar_measures'); setTimeout(() => document.querySelector('.h-abc-panel, [id^="h-abc"]')?.scrollIntoView({block: 'start'}), 900); }
            });
            p.el.addEventListener('input', e => { if (e.target.matches('[data-cs-ab-g]') && X) { p.el.querySelector('[data-cs-ab-gout]').innerHTML = X.guessHtml(e.target.value); p.place(); } });
            p.el.addEventListener('change', e => { if (e.target.matches('[data-cs-ab-l]')) fill(); });
        }});

    /* ═══════════════════ ◔ 5. Fiches à compléter ═══════════════════ */
    const ESSENTIAL = new Set(['birth', 'marriage', 'death', 'parents']);
    let gapsP = null, gapsAt = 0;
    const gaps = (fresh = false) => { if (!fresh && gapsP && Date.now() - gapsAt < 120000) return gapsP; gapsAt = Date.now(); gapsP = api('research_gaps', {gen: 7, ...(rootId() ? {person: rootId()} : {})}).catch(e => { gapsAt = 0; throw e; }); return gapsP; };
    /** une fiche par personne : le manque le plus important d'abord (le plus près de toi, puis naissance, mariage, décès, parents) */
    const byPerson = r => { const seen = new Map(); (r?.items || []).forEach(it => { if (it.person_id && !seen.has(it.person_id)) seen.set(it.person_id, it); }); return [...seen.values()]; };
    const prio = r => byPerson(r).filter(it => ESSENTIAL.has(it.kind) && it.generation <= 5);
    reg({id: 'completer', icon: '◔', label: 'Fiches à compléter', tip: 'Fiches à compléter : tes ancêtres directs d’abord (« Que manque-t-il ? » ; existait déjà)', group: 'Échéances et alertes', pop: true, ro: true,
        badge: async () => prio(await gaps()).length,
        go: a => { const p = pop(a, {title: `◔ ${esc(T('Fiches à compléter'))}`, wide: true, body: loading(), foot: foot(T('Que manque-t-il ? →'), 'data-cs-gaps')});
            bindOpen(p.el);
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-gaps]')) { p.close(); go('recherche', {researchKind: 'gaps'}); } });
            gaps(true).then(r => { const all = byPerson(r), n = prio(r).length;
                p.el.querySelector('h3').insertAdjacentHTML('beforeend', `<small>${esc(T('{n} prioritaires', {n: fmt(n)}))}</small>`);
                p.set(all.length ? `<ul class="lc-cr-list">${all.slice(0, 8).map(it => pRow({id: it.person_id, name: it.name, years: it.sosa ? `Sosa ${it.sosa}` : ''}, `${T(it.what || '')} ?`)).join('')}</ul><p class="lc-cr-note">${esc(T('Le plus près de toi d’abord · puis ce qui se trouve le plus facilement'))}</p>`
                    : empty(T('Rien ne manque à tes ancêtres directs : bravo !'))); }).catch(e => p.set(empty(e.message))); }});

    /* ═══════════════════ 📎 6. Sans source ═══════════════════ */
    let nsP = null, nsAt = 0;
    const ns = (fresh = false) => { if (!fresh && nsP && Date.now() - nsAt < 120000) return nsP; nsAt = Date.now(); nsP = api('carres_suite', {w: 'sans_source', root: rootId()}).catch(e => { nsAt = 0; throw e; }); return nsP; };
    reg({id: 'sanssource', icon: '📎', label: 'Sans source', tip: 'Sans source : personnes et événements sans aucune source, Sosa d’abord (la liste « Sans source » ; existait déjà)', group: 'Échéances et alertes', pop: true,
        badge: async () => Number((await ns()).persons) || 0,
        go: a => { let cur = 'p';
            const p = pop(a, {title: `📎 ${esc(T('Sans source'))}`, body: loading(), foot: foot(T('Toute la liste →'), 'data-cs-ns-all')});
            bindOpen(p.el);
            const draw = r => p.set(`<ul class="lc-cr-stats"><li><b>${fmt(r.persons)}</b> ${esc(T('personnes'))}</li><li><b>${fmt(r.events)}</b> ${esc(T('événements'))}</li></ul>${tabs('ns', [['p', T('Personnes')], ['e', T('Événements')]], cur)}
                ${(cur === 'p' ? r.top_persons : r.top_events).length ? `<ul class="lc-cr-list">${(cur === 'p' ? r.top_persons : r.top_events).map(x => pRow(x, [x.sosa ? `Sosa ${x.sosa}` : '', T(x.sub || '')].filter(Boolean).join(' · '))).join('')}</ul>` : empty(T('Tout a une source : bravo !'))}`);
            ns(true).then(r => { draw(r); p.el.addEventListener('click', e => { const t = e.target.closest('[data-cs-ns]'); if (t) { cur = t.dataset.csNs; draw(r); } }); }).catch(e => p.set(empty(e.message)));
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-ns-all]')) { p.close(); go('personnes', {peopleFilters: {...(S().peopleFilters || {}), nosource: true}}); } }); }});

    /* ═══════════════════ 📊 7. Complétude par génération ═══════════════════ */
    reg({id: 'completude', icon: '📊', label: 'Complétude par génération', tip: 'Complétude : combien d’ancêtres trouvés par génération (le diagramme « Complétude » ; existait déjà)', group: 'Mon travail', pop: true,
        go: a => { const p = pop(a, {title: `📊 ${esc(T('Complétude'))}`, body: loading(), foot: foot(T('Ouvrir le diagramme →'), 'data-cs-cp-dg')});
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-cp-dg]')) { p.close(); if (ext.openDiagramEditor) ext.openDiagramEditor(null, {kind: 'dplcomp'}); else go('graphiques'); } });
            api('diagram_plus', {what: 'completeness', root: rootId(), gens: 8}).then(r => {
                const rows = (r.rows || []).filter(x => Number(x.gen) >= 2);
                if (r.root_name && !readOnly()) p.el.querySelector('h3').insertAdjacentHTML('beforeend', `<small>${esc(T('depuis {n}', {n: r.root_name}))}</small>`);
                const tot = rows.reduce((s, x) => s + (Number(x.found) || 0), 0), th = rows.reduce((s, x) => s + (Number(x.theo) || 0), 0);
                p.set(rows.length ? `<ul class="lc-cs-bars">${rows.map(x => { const pc = Math.round(Number(x.found) * 100 / (Number(x.theo) || 1)); return `<li><span>G${esc(x.gen)}</span><div class="lc-cr-bar" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(T('Génération {g}', {g: x.gen}))}"><i style="width:${pc}%"></i></div><small>${fmt(x.found)} / ${fmt(x.theo)}</small></li>`; }).join('')}</ul>
                    <p class="lc-cr-note">${esc(T('Total : {a} ancêtres sur {b} ({p} %)', {a: fmt(tot), b: fmt(th), p: th ? Math.round(tot * 100 / th) : 0}))}</p>` : empty(T('Aucun ancêtre trouvé pour l’instant.')));
            }).catch(e => p.set(empty(e.message))); }});

    /* ═══════════════════ ⌨ 8. Raccourcis clavier ═══════════════════ */
    const KEYS_FIRST = ['quick_search', 'undo', 'bookmark', 'backup_now', 'back', 'find', 'new_person', 'help'];
    reg({id: 'raccourcis', icon: '⌨', label: 'Raccourcis clavier', tip: 'Les raccourcis clavier les plus utiles ; « Toute la liste » ouvre la feuille F1 (existait déjà)', group: 'Aller vite', pop: true,
        go: a => { const K = A().shortcutKit;
            const list = (K?.commands?.() || []).map(c => { const k = K.comboOf?.(c.id) || ''; return {id: c.id, l: c.label, k: k && K.comboLabel ? K.comboLabel(k) : k}; }).filter(x => x.k);
            const rows = q => { const f = fold(q); const l = f ? list.filter(x => fold(T(x.l)).includes(f) || fold(x.k).includes(f)) : [...KEYS_FIRST.map(id => list.find(x => x.id === id)).filter(Boolean), ...list].filter((x, i, all) => all.indexOf(x) === i).slice(0, 6);
                return l.length ? `<ul class="lc-cs-keys">${l.slice(0, 30).map(x => `<li><span>${esc(T(x.l))}</span><kbd>${esc(x.k)}</kbd></li>`).join('')}</ul>` : empty(T('Aucun raccourci trouvé.')); };
            const p = pop(a, {title: `⌨ ${esc(T('Raccourcis clavier'))}`, wide: true, body: `<input type="search" class="lc-cr-search" data-cs-k-q placeholder="${esc(T('Chercher un raccourci'))}" aria-label="${esc(T('Chercher un raccourci'))}"><div data-cs-k-out>${rows('')}</div>`, foot: foot(T('Toute la liste (F1) →'), 'data-cs-k-all')});
            p.el.addEventListener('input', e => { if (e.target.matches('[data-cs-k-q]')) { p.el.querySelector('[data-cs-k-out]').innerHTML = rows(e.target.value); p.place(); } });
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-k-all]')) { p.close(); K?.run?.('help'); } }); }});

    /* ═══════════════════ ▤ 9. Densité (le même réglage que A2) ═══════════════════ */
    const DENS = [['aeree', 'Aérée'], ['avant', 'Normale'], ['compacte', 'Compacte']];
    const densCur = () => window.LCNDA_DESIGNS?.read?.().a2?.v || 'avant';
    function densSet(k) {
        const D = window.LCNDA_DESIGNS; if (!D?.read || !D.write) return toast(T('Pas disponible ici.'), 'error');
        const before = D.read(), v = (D.DEFS?.a2?.variants || []).find(x => x.k === k); if (!v) return;
        D.write({...before, a2: {...before.a2, ...v.d, v: k, auto: before.a2?.auto ?? false}});
        undoToast(T('Densité : {d}', {d: T(DENS.find(x => x[0] === k)[1])}), () => { D.write(before); document.querySelectorAll('[data-cs-dn]').forEach(b => b.classList.toggle('is-on', b.dataset.csDn === densCur())); }, '▤');
    }
    reg({id: 'densite', icon: '▤', label: 'Densité', tip: 'Densité : aérée, normale ou compacte (le même réglage que Réglages → Formes et tailles → Densité ; existait déjà)', group: 'Affichage', pop: true,
        go: a => { const prev = readOnly() ? [] : (A().dashboardRecentPeople?.() || []).slice(0, 3);
            const body = () => `<div class="lc-cs-seg" role="group" aria-label="${esc(T('Densité'))}">${DENS.map(([k, l]) => `<button type="button" data-cs-dn="${k}" class="${densCur() === k ? 'is-on' : ''}" aria-pressed="${densCur() === k}">${esc(T(l))}</button>`).join('')}</div>
                ${prev.length ? `<ul class="lc-cr-list lc-cs-dprev">${prev.map(r => `<li class="lc-cr-li is-static"><b>${esc(r.name)}</b><small>${esc(/\d/.test(r.years || '') ? r.years : '')}</small></li>`).join('')}</ul>` : ''}
                <p class="lc-cr-note">${esc(densCur() === 'compacte' ? T('Aperçu · compacte : environ 30 % de lignes en plus') : densCur() === 'aeree' ? T('Aperçu · aérée : plus d’espace, moins de lignes') : T('Aperçu · normale : comme avant'))}</p>`;
            const p = pop(a, {title: `▤ ${esc(T('Densité'))}`, body: body(), foot: foot(T('Réglages → A2 Densité'), 'data-cs-dn-cfg')});
            p.el.addEventListener('click', e => { const b = e.target.closest('[data-cs-dn]'); if (b) { if (b.dataset.csDn !== densCur()) densSet(b.dataset.csDn); p.set(body()); p.el.querySelector(`[data-cs-dn="${densCur()}"]`)?.focus(); return; }
                if (e.target.closest('[data-cs-dn-cfg]')) { p.close(); openTab('design'); setTimeout(() => document.getElementById('lc-a2-host')?.scrollIntoView({block: 'start'}), 900); } }); }});

    /* ═══════════════════ 🎂 10. Dates à fêter (le carré 🎂 qui existait, agrandi) ═══════════════════ */
    const todayIso = () => { const n = new Date(); return new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const dfGet = period => api('dates_feter', {today: todayIso(), period, who: 'all', sosa: 0, round: 0, kinds: 'birth,union,death'});
    const anniv = C.byId('anniv');
    if (anniv) Object.assign(anniv, {label: 'Dates à fêter', tip: 'Dates à fêter : aujourd’hui, cette semaine, ce mois-ci ; « il y a 150 ans » (comme le widget ; existait déjà)',
        badge: async () => (await dfGet('today')).items?.filter(it => !(readOnly() && it.living)).length || 0,
        go: a => { let per = 'today', cur = [];
            const p = pop(a, {title: `🎂 ${esc(T('Dates à fêter'))}`, wide: true, cls: 'lc-cs-df', body: loading(), foot: foot(T('Tout le widget →'), 'data-cs-df-all')});
            const draw = async () => {
                p.set(`${tabs('df', [['today', T('Aujourd’hui')], ['week', T('Semaine')], ['month', T('Mois')]], per)}${loading()}`);
                let r; try { r = await dfGet(per); } catch (e) { p.set(empty(e.message)); return; }
                if (!p.el.isConnected) return;
                const ro = readOnly(), F = window.LCNDA_DATES_FETER;
                const items = cur = (r.items || []).filter(it => !(ro && it.living)).slice(0, 12);
                p.set(`${tabs('df', [['today', T('Aujourd’hui')], ['week', T('Semaine')], ['month', T('Mois')]], per)}${items.length ? `<ul class="lc-cs-dfl">${items.map(it => `<li class="${it.round ? 'is-round' : ''}"><span>${it.round ? '<span aria-hidden="true">🎉</span> ' : ''}${F?.sentence ? F.sentence(it) : esc((it.persons || []).map(x => x.first).join(', '))}</span>${!ro && F?.remind ? `<button type="button" class="lc-cs-bell" data-cs-df-bell="${items.indexOf(it)}" title="${esc(T('Poser un rappel la veille'))}" aria-label="${esc(T('Poser un rappel la veille'))}">🔔</button>` : ''}</li>`).join('')}</ul>` : empty(T('Rien à fêter pour cette période.'))}${ro ? `<p class="lc-cr-note">${esc(T('Les vivants ne sont pas montrés.'))}</p>` : ''}`);
            };
            draw();
            p.el.addEventListener('click', e => {
                const t = e.target.closest('[data-cs-df]'); if (t) { per = t.dataset.csDf; draw(); return; }
                const pb = e.target.closest('[data-df-person]'); if (pb) { openP(pb.dataset.dfPerson); return; }
                const bell = e.target.closest('[data-cs-df-bell]'); if (bell && !readOnly()) { const it = cur[Number(bell.dataset.csDfBell)]; if (it) window.LCNDA_DATES_FETER.remind(it, it.days >= 1 ? 'eve' : 'day'); return; }
                if (e.target.closest('[data-cs-df-all]')) { p.close(); go('dashboard'); }
            }); }});

    /* pour les essais */
    C.suite = {bkStatus, bkDays, ORANGE, RED, densCur, densSet, goTc, openPrenom, prio, byPerson};
})();
