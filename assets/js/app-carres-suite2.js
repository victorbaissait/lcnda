/* LCNDA — ▦ Carrés du haut : la suite (maquette approuvée : docs/design/carres-plus.html, cartes 11 à 18).
 *  C · nouveau : ⏮ Où j'en étais · 📌 Pistes (le carré 📌 qui existait, agrandi) · 🙈 Cacher les vivants à l'écran (flou, sur cet
 *      ordinateur seulement) · 🌙 La lune ce soir · 💬 Une citation de la famille.
 *  D · encore : № Numéro Sosa → personne · 🗑 La corbeille, toutes ensemble · 📛 Prénom du jour.
 *  Tous cachés au départ. Rien n'est envoyé en ligne. En consultation 🔒 et pour un invité : jamais un vivant ni une fiche confidentielle.
 *  🙈 ne change ni les données ni les exports : c'est seulement l'écran (et l'impression) ; l'interrupteur reste sur cet ordinateur. */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = ext.carres; if (!C) return;
    const A = () => window.LCNDA_APP || {};
    const {T, esc, fold, toast, undoToast, pop, reg, setBadge, elOf, readOnly, data, setData, locale} = C;
    const S = () => A().state || {};
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body = {}) => A().api(a, {}, {method: 'POST', body});
    const go = (module, set = {}) => { Object.assign(S(), set); A().persistUiState?.(); return A().setModule?.(module); };
    const empty = s => `<p class="lc-cr-empty">${esc(s)}</p>`;
    const loading = () => empty(T('Chargement…'));
    const fmt = n => new Intl.NumberFormat(locale()).format(Number(n) || 0);
    const openP = id => { C.closePop(false); if (Number(id)) A().openPersonById?.(Number(id)); };
    const bindOpen = el => el.addEventListener('click', e => { const b = e.target.closest('[data-cs-p]'); if (b) openP(b.dataset.csP); });
    const rootId = () => Number(A().sosaRootId?.()) || Number(S().bootstrap?.startPersonId) || 0;
    const tabs = (key, list, cur) => `<div class="lc-cs-tabs" role="tablist">${list.map(([k, l, n]) => `<button type="button" role="tab" data-cs-${key}="${esc(k)}" aria-selected="${k === cur}" class="${k === cur ? 'is-on' : ''}">${esc(l)}${n != null ? ` <b>${fmt(n)}</b>` : ''}</button>`).join('')}</div>`;
    const foot = (label, attr) => `<button type="button" class="link-button" ${attr}>${esc(label)}</button>`;
    const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const wsTitle = () => (document.querySelector('#workspace .page-header h1, #workspace h1, #workspace h2')?.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    const agoTxt = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? T('à l’instant') : m < 60 ? T('il y a {n} min', {n: m}) : m < 1440 ? T('il y a {n} h', {n: Math.round(m / 60)}) : m < 2880 ? T('hier') : T('il y a {n} jours', {n: Math.round(m / 1440)}); };
    const hiddenRO = new Set();
    /** un carré caché en consultation et pour un invité (rien à faire pour eux) */
    function roHide(id) {
        const el = elOf(id); if (!el) return; const h = readOnly(); if (el.hidden !== h) { el.hidden = h; C.scheduleLayout(); }
        if (hiddenRO.has(id)) return; hiddenRO.add(id);
        const mo = new MutationObserver(() => { const e = elOf(id); if (e && e.hidden !== readOnly()) { e.hidden = readOnly(); C.scheduleLayout(); } });
        mo.observe(document.body, {attributes: true, attributeFilter: ['class']}); mo.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
    }

    /* ═══════════════════ ⏮ 11. Où j'en étais ═══════════════════ */
    // le dernier de chaque sorte, dans genealogie-carres-donnees (suit la base, comme le reste des carrés) ; en consultation : à part, et seulement la fiche
    const OU_KINDS = [['enquete', '🔍', 'Enquête'], ['tableau', '🧩', SENS('Tableau', 'board')], ['piste', '📌', 'Piste'], ['fiche', '👤', 'Fiche'], ['atelier', '📚', 'Projet d’atelier'], ['transcription', '✍', 'Transcription']];
    const OU_RO_KEY = 'lcnda-carres-ou-consultation';
    // une fiche vivante ou confidentielle : son nom reste sur cet ordinateur (OU_PRIV_KEY) ; le réglage partagé (lu aussi par la page
    // d'un invité du réseau ou en consultation) ne garde que son numéro, sans nom
    const OU_PRIV_KEY = 'lcnda-carres-ou-prive';
    const ouAll = () => {
        if (readOnly()) return {fiche: lsGet(OU_RO_KEY, null)};
        const all = {...(data().ou || {})}, f = all.fiche;
        if (f && (f.priv || f.living)) { const loc = lsGet(OU_PRIV_KEY, null); all.fiche = loc && Number(loc.id) === Number(f.id) && loc.title ? {...f, title: String(loc.title)} : (f.priv ? null : f); }
        return all;
    };
    // ce que CETTE fenêtre a déjà noté : deux fenêtres ouvertes sur deux fiches différentes se réécrivaient l'une l'autre toutes les 5 s, sans fin
    // (et chaque écriture redessinait les autres fenêtres). On n'écrit que si l'écran d'ici a changé, ou, toutes les 5 min, là où l'on travaille
    const ouMine = {};
    function ouSame(kind, v) {
        const k = `${v.id}|${v.title}|${v.living ? 1 : 0}`, m = ouMine[kind], now = Date.now(); // (une fiche qui devient « vivante » : son nom part tout de suite du réglage partagé)
        if (m && m.k === k && (now - m.at < 300000 || !document.hasFocus())) return true;
        ouMine[kind] = {k, at: now}; return false;
    }
    function ouNote(kind, v) {
        if (!v || !v.title || ouSame(kind, v)) return;
        if (readOnly()) { if (kind === 'fiche' && !v.living) lsSet(OU_RO_KEY, {...v, at: Date.now()}); return; }
        if (kind === 'fiche' && v.living) { const loc = lsGet(OU_PRIV_KEY, null); if (!loc || Number(loc.id) !== Number(v.id) || loc.title !== v.title) lsSet(OU_PRIV_KEY, {id: v.id, title: v.title}); v = {id: v.id, title: '', priv: 1}; }
        const cur = data().ou || {}, old = cur[kind];
        if (kind === 'fiche' && v.priv) { if (old && old.priv && Number(old.id) === Number(v.id) && Date.now() - old.at < 300000) return; setData('ou', {...cur, fiche: {...v, at: Date.now()}}); return; }
        if (old && old.id === v.id && old.title === v.title && Date.now() - old.at < 300000) return; // pas plus d'une écriture toutes les 5 min pour la même chose
        setData('ou', {...cur, [kind]: {...v, at: Date.now()}});
    }
    function ouWatch() {
        const st = S(), mod = st.module;
        const of = !readOnly() && data().ou?.fiche; // une ancienne fiche vivante / confidentielle notée avec son nom : le nom part du réglage partagé
        if (of && of.living && of.title) { lsSet(OU_PRIV_KEY, {id: of.id, title: of.title}); setData('ou', {...data().ou, fiche: {id: of.id, title: '', priv: 1, at: of.at || Date.now()}}); }
        if (mod === 'personnes' && st.currentPerson?.person?.id) { const p = st.currentPerson.person; ouNote('fiche', {id: Number(p.id), title: A().personName ? A().personName(p) : `${p.first_name || ''} ${p.last_name || ''}`.trim(), living: p.living_status === 'living' || Number(p.is_private) === 1}); }
        if (mod !== 'enquetes') return;
        const t = wsTitle();
        if (Number(st.currentBoardId)) ouNote('tableau', {id: Number(st.currentBoardId), title: t || T('Tableau', {ctx: 'enquete'})});
        else if (Number(st.currentInvestigationId) && st.enquetesTab === 'enquetes') ouNote('enquete', {id: Number(st.currentInvestigationId), title: t || T('Enquête')});
        else if (st.enquetesTab === 'atelier' && Number(st.atelier?.project)) ouNote('atelier', {id: Number(st.atelier.project), title: t || T('Projet d’atelier')});
    }
    let ouT = 0; const ouSoon = () => { clearTimeout(ouT); ouT = setTimeout(() => { try { ouWatch(); } catch (_) {} }, 1200); };
    window.addEventListener('hashchange', ouSoon); window.addEventListener('popstate', ouSoon); document.addEventListener('click', ouSoon, true); document.addEventListener('keyup', ouSoon, true);
    setInterval(() => { if (!document.hidden) ouSoon(); }, 5000); // aussi quand l'écran change sans clic (raccourci, lien interne)
    // ✍ l'Atelier de transcription : noté quand il s'ouvre
    const wrapTr = () => { const f = ext.openActTranscriber; if (!f || f._lcOu) return; const w = function (o, ...r) { setTimeout(() => { const t = (document.querySelector('dialog[open] h2, dialog[open] h3, .lc-modal h2')?.textContent || '').trim().slice(0, 80); if (Number(o?.id)) ouNote('transcription', {id: Number(o.id), title: t || T('Transcription')}); }, 900); return f.call(this, o, ...r); }; w._lcOu = true; ext.openActTranscriber = w; };
    setTimeout(wrapTr, 1500); document.addEventListener('click', wrapTr, {capture: true, once: true});
    function ouOpen(kind, v) {
        C.closePop(false);
        if (kind === 'fiche') return openP(v.id);
        if (kind === 'enquete') return go('enquetes', {enquetesTab: 'enquetes', currentInvestigationId: v.id, currentBattueId: 0, currentBoardId: 0, investigationFolderId: 0});
        if (kind === 'tableau') return ext.openBoardById ? ext.openBoardById(v.id) : go('enquetes', {enquetesTab: 'tableaux', currentBoardId: v.id, currentInvestigationId: 0, currentBattueId: 0});
        if (kind === 'piste') return v.board ? (ext.openBoardById ? ext.openBoardById(v.board) : null) : go('enquetes', {enquetesTab: 'enquetes', currentInvestigationId: v.inv, currentBattueId: 0, currentBoardId: 0, investigationFolderId: 0});
        if (kind === 'atelier') return go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, currentBoardId: 0, atelier: {...(S().atelier || {}), project: v.id}});
        if (kind === 'transcription') return ext.openActTranscriber ? ext.openActTranscriber({id: v.id}) : toast(T('L’Atelier de transcription n’est pas chargé.'), 'error');
    }
    reg({id: 'oujenetais', icon: '⏮', label: 'Où j’en étais', tip: 'Où j’en étais : la dernière enquête, le dernier tableau, la dernière piste, fiche, projet d’atelier et transcription', group: 'Mon travail', pop: true,
        go: a => {
            const all = ouAll(), rows = OU_KINDS.filter(([k]) => all[k]?.title && (!readOnly() || k === 'fiche')).sort((x, y) => (all[y[0]].at || 0) - (all[x[0]].at || 0));
            const p = pop(a, {title: `⏮ ${esc(T('Où j’en étais'))}`, body: rows.length ? `<ul class="lc-cr-list">${rows.map(([k, ic, l]) => `<li><button type="button" class="lc-cr-li" data-cs-ou="${k}"><span aria-hidden="true">${ic}</span> <b>${esc(all[k].title)}</b><small>${esc(T(l, k === 'tableau' ? {ctx: 'enquete'} : undefined))} · ${esc(agoTxt(all[k].at || Date.now()))}</small></button></li>`).join('')}</ul>`
                : empty(T('Rien pour l’instant : ouvre une fiche, une enquête ou un tableau, il apparaîtra ici.')),
                foot: rows.length ? foot(T('↻ Reprendre le plus récent'), 'data-cs-ou-last') : ''});
            p.el.addEventListener('click', e => {
                const b = e.target.closest('[data-cs-ou]'); if (b) { ouOpen(b.dataset.csOu, all[b.dataset.csOu]); return; }
                if (e.target.closest('[data-cs-ou-last]') && rows[0]) ouOpen(rows[0][0], all[rows[0][0]]);
            });
        }});

    /* ═══════════════════ 📌 12. Pistes (le carré 📌 qui existait, agrandi) ═══════════════════ */
    let piP = null, piAt = 0;
    const pistes = (fresh = false) => {
        if (!fresh && piP && Date.now() - piAt < 90000) return piP; piAt = Date.now();
        piP = Promise.all([api('enquetes_plus', {op: 'pistes', state: 'todo'}).catch(() => ({pistes: []})), readOnly() ? {items: []} : api('carres_suite', {w: 'pistes_tableaux'}).catch(() => ({items: []}))])
            .then(([e, b]) => [...(e.pistes || []).filter(x => !x.is_done).map(x => ({k: 'enq', id: Number(x.id), text: x.title, where: x.investigation_title, inv: Number(x.investigation_id), status: x.status})),
                ...(b.items || []).map(x => ({k: 'board', id: x.item, text: x.text, where: x.board_title, board: Number(x.board)}))]);
        return piP;
    };
    const pistesSq = C.byId('pistes');
    if (pistesSq) Object.assign(pistesSq, {label: 'Pistes à suivre', tip: 'Mes pistes à suivre : celles des enquêtes et les ❓ des tableaux (Enquêtes → Pistes ; existait déjà)', pop: true,
        badge: async () => (await pistes()).length,
        go: a => { let cur = 'all', list = [];
            const p = pop(a, {title: `📌 ${esc(T('Pistes à suivre'))}`, wide: true, body: loading(), foot: foot(T('Enquêtes → Pistes →'), 'data-cs-pi-all')});
            const draw = () => {
                const show = list.filter(x => cur === 'all' || x.k === cur);
                p.set(`${tabs('pi', [['all', T('Tout'), list.length], ['enq', `🔍 ${T('Enquêtes')}`, list.filter(x => x.k === 'enq').length], ['board', `🧩 ${T('Tableaux')}`, list.filter(x => x.k === 'board').length]], cur)}
                    ${show.length ? `<ul class="lc-cr-list">${show.slice(0, 12).map(x => `<li class="lc-cs-pirow"><button type="button" class="lc-cr-li" data-cs-pi="${list.indexOf(x)}"><b>${esc(x.text)}</b><small>${x.k === 'board' ? '🧩' : '🔍'} ${esc(x.where || '')}</small></button>${x.k === 'enq' && !readOnly() ? `<button type="button" class="lc-cs-mini" data-cs-pi-ok="${list.indexOf(x)}">✓ ${esc(T('Vérifiée'))}</button>` : ''}</li>`).join('')}</ul>` : empty(T('Aucune piste à suivre : tout est vérifié.'))}`);
            };
            pistes(true).then(l => { list = l; draw(); }).catch(e => p.set(empty(e.message)));
            p.el.addEventListener('click', async e => {
                const t = e.target.closest('[data-cs-pi]'); if (t && !t.closest('.lc-cs-tabs')) { const x = list[Number(t.dataset.csPi)]; if (!x) return;
                    ouNote('piste', {id: x.k === 'board' ? 0 : x.id, inv: x.inv || 0, board: x.board || 0, title: x.text}); ouOpen('piste', {inv: x.inv, board: x.board}); return; }
                const tb = e.target.closest('.lc-cs-tabs [data-cs-pi]'); if (tb) { cur = tb.dataset.csPi; draw(); return; }
                const ok = e.target.closest('[data-cs-pi-ok]'); if (ok) { if (readOnly()) return toast(C.RO_MSG());
                    const x = list[Number(ok.dataset.csPiOk)]; if (!x) return; ok.disabled = true;
                    try { await post('enquetes_plus', {op: 'item_status', item_id: x.id, status: 'explored'}); list = list.filter(y => y !== x); draw(); piAt = 0; C.refreshBadges(true);
                        undoToast(T('Piste vérifiée : « {t} »', {t: x.text.slice(0, 60)}), async () => { await post('enquetes_plus', {op: 'item_status', item_id: x.id, status: x.status || 'todo'}); piAt = 0; C.refreshBadges(true); }, '📌');
                    } catch (err) { ok.disabled = false; toast(err.message, 'error'); } return; }
                if (e.target.closest('[data-cs-pi-all]')) { p.close(); go('enquetes', {enquetesTab: 'pistes', currentInvestigationId: 0, currentBoardId: 0}); }
            }); }});

    /* ═══════════════════ 🙈 13. Cacher les vivants à l'écran ═══════════════════ */
    // le flou (conseillé) ; l'interrupteur reste sur CET ordinateur (jamais dans la base ni sur le serveur, pas une clé genealogie-*)
    const HIDE_KEY = 'lcnda-carres-vivants-caches';
    const PSEL = '[data-person-id],[data-open-person],[data-h-person],[data-open-p],[data-pid],[data-cs-p],[data-df-person],[data-open-dashboard-person],[data-tc-person]';
    let living = new Set(), hideOn = !!lsGet(HIDE_KEY, false), mo = null, livingAt = 0, livingTry = 0;
    const pidOf = el => Number(el.dataset.personId || el.dataset.openPerson || el.dataset.hPerson || el.dataset.openP || el.dataset.pid || el.dataset.csP || el.dataset.dfPerson || el.dataset.openDashboardPerson || el.dataset.tcPerson) || 0;
    // tant que la liste des vivants n'est pas arrivée (serveur lent, demande refusée), on ne sait pas qui est vivant : TOUS les noms sont flous, le bandeau « cachés » dit donc vrai tout de suite
    function mark(root = document) {
        if (!hideOn) return;
        const all = !livingAt;
        root.querySelectorAll?.(PSEL).forEach(el => { const on = all || living.has(pidOf(el)); if (el.classList.contains('lc-cs-vivant') !== on) el.classList.toggle('lc-cs-vivant', on); });
        const cp = S().module === 'personnes' ? Number(S().currentPerson?.person?.id) : 0, head = document.querySelector('#workspace .page-header, #workspace .person-header');
        if (head) head.classList.toggle('lc-cs-vivant', !!cp && (all || living.has(cp)));
    }
    async function loadLiving() { if (Date.now() - livingAt < 300000 && living.size) return; try { const r = await api('carres_suite', {w: 'vivants'}); living = new Set((r.ids || []).map(Number)); livingAt = Date.now(); livingTry = 0; } catch (_) { if (hideOn && livingTry++ < 5) setTimeout(applyHide, 3000 * livingTry); } }
    function banner() {
        let b = document.getElementById('lc-cs-hide-banner');
        if (!hideOn) { b?.remove(); return; }
        if (!b) { b = document.createElement('div'); b.id = 'lc-cs-hide-banner'; b.className = 'lc-cs-hide-banner'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
        b.innerHTML = `<span>🙈 ${esc(T('Vivants cachés à l’écran'))}</span><button type="button" data-cs-hide-off>${esc(T('Montrer'))}</button>`;
    }
    async function applyHide() {
        document.documentElement.classList.toggle('lc-cs-hide-living', hideOn);
        const el = elOf('vivants'); if (el) { el.classList.toggle('is-on', hideOn); el.setAttribute('aria-pressed', String(hideOn)); }
        banner();
        if (!hideOn) { mo?.disconnect(); mo = null; document.querySelectorAll('.lc-cs-vivant').forEach(x => x.classList.remove('lc-cs-vivant')); return; }
        mark();
        if (!mo) { let t = 0; mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => mark(), 60); }); mo.observe(document.body, {childList: true, subtree: true}); }
        await loadLiving(); mark();
    }
    function setHide(on, undo = true) {
        hideOn = !!on; lsSet(HIDE_KEY, hideOn); applyHide();
        if (undo) undoToast(hideOn ? T('🙈 Vivants cachés à l’écran.') : T('Vivants de nouveau visibles.'), () => setHide(!on, false), '🙈');
    }
    document.addEventListener('click', e => { if (e.target.closest?.('[data-cs-hide-off]')) setHide(false); });
    if (hideOn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyHide, {once: true}); else setTimeout(applyHide, 0); }
    reg({id: 'vivants', icon: '🙈', label: 'Cacher les vivants à l’écran', tip: 'Cacher les vivants à l’écran : leurs noms flous, le temps de montrer l’écran ou de faire une capture (sur cet ordinateur seulement ; les données et les exports ne changent pas)', group: 'Affichage', mobile: true,
        mount: el => { el.classList.toggle('is-on', hideOn); el.setAttribute('aria-pressed', String(hideOn)); },
        go: () => setHide(!hideOn)});

    /* ═══════════════════ 🌙 14. La lune ce soir ═══════════════════ */
    const MOON_ICON = {new: '🌑', wax1: '🌒', first: '🌓', wax2: '🌔', full: '🌕', wan2: '🌖', last: '🌗', wan1: '🌘'};
    const L = () => window.LCNDA_LUNE;
    const jdOf = dt => L().jd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), dt.getUTCHours() + dt.getUTCMinutes() / 60);
    const phaseName = ph => (ext.lune?.phaseText ? ext.lune.phaseText(ph) : T(ph.name));
    const dateTxt = (y, m, d) => { const dt = new Date(Date.UTC(2000, m - 1, d)); dt.setUTCFullYear(y); return new Intl.DateTimeFormat(locale(), {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(dt); };
    const moonNow = () => { try { return L() ? L().phase(jdOf(new Date())) : null; } catch (_) { return null; } };
    reg({id: 'lune', icon: '🌙', label: 'Phase de la lune', tip: 'La lune ce soir : sa phase, la prochaine pleine lune, la lune d’un jour choisi et celle des grands jours de la famille', group: 'Heure', pop: true,
        mount: el => { const ph = moonNow(); if (ph) el.querySelector('span').textContent = MOON_ICON[ph.key] || '🌙'; },
        go: a => {
            if (!L()) return toast(T('Pas disponible ici.'), 'error');
            const now = new Date(), ph = L().phase(jdOf(now)), nf = L().fromJd(L().nextPhase(jdOf(now), 180));
            const day = (y, m, d) => { const p2 = L().phase(L().jd(y, m, d, 21)); return `${MOON_ICON[p2.key]} ${esc(phaseName(p2))} · ${Math.round(p2.illumination)} %`; };
            const p = pop(a, {title: `${MOON_ICON[ph.key]} ${esc(T('La lune ce soir'))}`, wide: true, cls: 'lc-cs-lune',
                body: `<p class="lc-cs-moon"><span aria-hidden="true">${MOON_ICON[ph.key]}</span> <b>${esc(phaseName(ph))}</b></p>
                    <ul class="lc-cr-stats"><li>${esc(T('Éclairée'))} <b>${Math.round(ph.illumination)} %</b></li><li>${esc(T('Prochaine pleine lune'))} <b>${esc(dateTxt(nf.y, nf.m, nf.d))}</b></li></ul>
                    <label class="lc-cs-field">${esc(T('Un jour choisi'))} <input type="date" data-cs-lu-d min="1000-01-01" max="2999-12-31"></label><p data-cs-lu-out class="lc-cr-note" aria-live="polite"></p>
                    <div data-cs-lu-fam>${loading()}</div>`,
                foot: foot(T('Les éclipses vues par la famille →'), 'data-cs-lu-ecl')});
            bindOpen(p.el);
            p.el.addEventListener('input', e => { if (!e.target.matches('[data-cs-lu-d]')) return; const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.value); p.el.querySelector('[data-cs-lu-out]').innerHTML = m ? day(+m[1], +m[2], +m[3]) : ''; });
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-lu-ecl]')) { p.close(); go('listes', {listType: 'lune_eclipses'}); } });
            api('carres_suite', {w: 'lune'}).then(r => {
                const big = (r.items || []).map(x => ({...x, ph: L().phase(L().jd(x.y, x.m, x.d, 12))})).filter(x => x.ph.key === 'full' || x.ph.key === 'new').slice(0, 6);
                const box = p.el.querySelector('[data-cs-lu-fam]'); if (!box) return;
                box.innerHTML = big.length ? `<p class="lc-cs-grp">${esc(T('Les grands jours de la famille'))}</p><ul class="lc-cr-list">${big.map(x => `<li><button type="button" class="lc-cr-li" data-cs-p="${Number(x.id) || 0}"><span aria-hidden="true">${MOON_ICON[x.ph.key]}</span> <b>${esc(x.names.filter(Boolean).join(' et '))}</b><small>${esc(x.kind === 'union' ? T('mariage') : T('naissance'))} · ${esc(dateTxt(x.y, x.m, x.d))} · ${esc(phaseName(x.ph))}</small></button></li>`).join('')}</ul>` : '';
                p.place();
            }).catch(() => { const box = p.el.querySelector('[data-cs-lu-fam]'); if (box) box.innerHTML = ''; });
        }});

    /* ═══════════════════ 💬 15. Une citation de la famille ═══════════════════ */
    // une par jour ; seulement tes récits, tes lettres transcrites (et, si tu le veux, tes notes) de personnes décédées : jamais un vivant ni une fiche confidentielle
    const CIT_SRC = [['recits', 'Récits et souvenirs'], ['lettres', 'Lettres transcrites'], ['notes', 'Notes des fiches']];
    const citSrc = () => { const v = data().citations; return Array.isArray(v) && v.length ? v : ['recits', 'lettres']; };
    const dayN = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
    reg({id: 'citation', icon: '💬', label: 'Une citation de la famille', tip: 'Une citation de la famille : une phrase par jour, tirée de tes récits et de tes lettres (personnes décédées seulement)', group: 'Découvrir', pop: true,
        go: a => { let items = [], i = 0, cfg = false;
            const p = pop(a, {title: `💬 ${esc(T('Citation de famille'))}`, wide: true, cls: 'lc-cs-cit', body: loading(),
                foot: `<button type="button" class="link-button" data-cs-ci-next>↻ ${esc(T('Une autre'))}</button><button type="button" class="link-button" data-cs-ci-src>↗ ${esc(T('La source'))}</button><button type="button" class="link-button" data-cs-ci-cfg>⚙️ ${esc(T('Où chercher'))}</button>`});
            const draw = () => {
                if (cfg) { const on = citSrc(); p.set(`<p>${esc(T('Où chercher les citations :'))}</p>${CIT_SRC.map(([k, l]) => `<label class="lc-cr-check"><input type="checkbox" data-cs-ci-k="${k}" ${on.includes(k) ? 'checked' : ''} ${readOnly() ? 'disabled' : ''}> ${esc(T(l))}</label>`).join('')}<p class="lc-cr-note">${esc(T('Jamais un vivant ni une fiche confidentielle.'))}</p>`); return; }
                const it = items[i];
                p.set(it ? `<blockquote class="lc-cs-quote">« ${esc(it.text)} »</blockquote><p class="lc-cr-note">— <button type="button" class="link-button" data-cs-p="${Number(it.pid) || 0}">${esc(it.who)}</button>${it.what ? `, ${esc(it.what)}` : ''}${it.year ? ` (${esc(it.year)})` : ''}</p>`
                    : empty(T('Pas encore de citation : écris un récit ou transcris une lettre d’un ancêtre, elle apparaîtra ici.')));
                p.el.querySelector('[data-cs-ci-src]').hidden = !it; p.el.querySelector('[data-cs-ci-next]').hidden = items.length < 2;
            };
            const load = () => api('carres_suite', {w: 'citations', src: citSrc().join(',')}).then(r => { items = r.items || []; i = items.length ? dayN() % items.length : 0; draw(); }).catch(e => p.set(empty(e.message)));
            load(); bindOpen(p.el);
            p.el.addEventListener('change', e => { const c = e.target.closest('[data-cs-ci-k]'); if (!c) return; const before = citSrc(), next = CIT_SRC.map(x => x[0]).filter(k => (k === c.dataset.csCiK ? c.checked : before.includes(k)));
                if (!next.length) { c.checked = true; return; } setData('citations', next); undoToast(T('Où chercher les citations : changé.'), () => { setData('citations', before); if (p.el.isConnected) { cfg = true; draw(); } }, '💬'); });
            p.el.addEventListener('click', e => {
                if (e.target.closest('[data-cs-ci-next]')) { cfg = false; if (items.length > 1) i = (i + 1 + Math.floor(Math.random() * (items.length - 1))) % items.length; draw(); return; }
                if (e.target.closest('[data-cs-ci-cfg]')) { if (cfg) { cfg = false; load(); } else { cfg = true; draw(); } return; }
                if (e.target.closest('[data-cs-ci-src]')) { const it = items[i]; if (!it) return; C.closePop(false);
                    if (it.ref?.type === 'media' && (ext.openDocMedia || A().openMedia)) return ext.openDocMedia ? ext.openDocMedia(it.ref.id) : A().openMedia(it.ref.id);
                    return openP(it.pid); }
            }); }});

    /* ═══════════════════ № 16. Numéro Sosa → personne ═══════════════════ */
    const box = c => (c && c.id ? `<button type="button" class="lc-cr-li" data-cs-p="${c.id}"><b>${esc(c.name)}</b><small>Sosa ${fmt(c.n)}${c.years ? ` · ${esc(c.years)}` : ''}</small></button>` : `<span class="lc-cr-li is-static lc-cs-none"><b>${c?.hidden ? '🔒' : '?'}</b><small>Sosa ${fmt(c?.n)} · ${esc(c?.hidden ? T('confidentiel') : T('pas encore trouvé'))}</small></span>`);
    /** le chemin depuis la personne de départ : « 1 Paul → 3 Jeanne → 6 Louis → 13 ? » (le prénom seulement ; 🔒 pour une fiche cachée) */
    const sosaPath = r => r.path.map(c => `${fmt(c.n)} ${c.id ? String(c.name || '').split(/\s+/)[0] : c.hidden ? '🔒' : '?'}`).join(' → ');
    reg({id: 'sosa', icon: '№', label: 'Numéro Sosa → personne', tip: 'Numéro Sosa → personne : tape un numéro, tu vois qui c’est, son chemin, ses parents', group: 'Aller vite', pop: true, mobile: true,
        go: a => { let seq = 0;
            const p = pop(a, {title: `№ ${esc(T('Numéro Sosa'))}`, wide: true, cls: 'lc-cs-sosa', body: `<input type="number" inputmode="numeric" min="1" max="1048575" class="lc-cr-search" data-cs-so-n placeholder="${esc(T('Un numéro Sosa, par ex. 13'))}" aria-label="${esc(T('Un numéro Sosa'))}" autofocus><div data-cs-so-out aria-live="polite"></div>`});
            bindOpen(p.el);
            const run = async () => {
                const my = ++seq, n = Math.floor(Number(p.el.querySelector('[data-cs-so-n]').value)), out = p.el.querySelector('[data-cs-so-out]');
                if (!(n >= 1)) { out.innerHTML = ''; return; }
                let r; try { r = await api('carres_suite', {w: 'sosa', n, root: rootId()}); } catch (e) { out.innerHTML = empty(e.message); return; }
                if (my !== seq || !p.el.isConnected) return;
                const gen = `<p class="lc-cr-note">${esc(T('Génération {g} · {a} à {b} · {s}', {g: r.gen, a: fmt(r.from), b: fmt(r.to), s: n % 2 ? T('une femme (numéro impair)') : n === 1 ? T('la personne de départ') : T('un homme (numéro pair)')}))}</p>`;
                out.innerHTML = r.found ? `<div class="lc-cs-sohead">${box(r.person)}</div><p class="lc-cs-path">${esc(sosaPath(r))}</p>${gen}
                    <p class="lc-cs-grp">${esc(T('Ses parents'))}</p><div class="lc-cs-pair">${box(r.father)}${box(r.mother)}</div>${r.child ? `<p class="lc-cs-grp">${esc(T('Son enfant (vers toi)'))}</p>${box(r.child)}` : ''}
                    ${r.person.id ? `<p><button type="button" class="button small" data-cs-p="${r.person.id}">${esc(T('Ouvrir la fiche'))}</button></p>` : ''}`
                    : `<p><b>${esc(T('Sosa {n} : pas encore trouvé', {n: fmt(n)}))}</b></p><p class="lc-cs-path">${esc(sosaPath(r))}</p>${gen}${r.known ? `<p class="lc-cs-grp">${esc(T('L’enfant connu le plus proche'))}</p>${box(r.known)}` : ''}`;
                p.place();
            };
            let t = 0; p.el.addEventListener('input', e => { if (e.target.matches('[data-cs-so-n]')) { clearTimeout(t); t = setTimeout(run, 250); } }); }});

    /* ═══════════════════ 🗑 17. La corbeille, toutes ensemble ═══════════════════ */
    // un raccourci vers la corbeille commune (Réglages → 🗑 Corbeille : assets/js/app-corbeille.js, lib/corbeille.php) : même liste,
    // même « ↶ Remettre » (et « ↶ Annuler » qui la rejette) ; pas une deuxième corbeille. Vider pour de bon reste dans chaque partie.
    let trP = null, trAt = 0;
    const trash = (fresh = false) => { if (!fresh && trP && Date.now() - trAt < 120000) return trP; trAt = Date.now(); trP = readOnly() ? Promise.resolve({items: [], kinds: []}) : api('corbeille_list').catch(() => ({items: [], kinds: []})); return trP; };
    const trOpen = o => { C.closePop(false); if (ext.corbeille?.open) ext.corbeille.open(o); else go('maintenance', {maintenanceTab: 'corbeille'}); };
    reg({id: 'corbeille', icon: '🗑', label: 'La corbeille', tip: 'La corbeille, toutes ensemble : ce qui a été jeté depuis moins de 30 jours, ↶ Remettre (la même que Réglages → 🗑 Corbeille)', group: 'Outils', pop: true, ro: true,
        mount: () => roHide('corbeille'),
        badge: async () => ((await trash()).items || []).length,
        go: a => { let cur = 'all', items = [], kinds = [];
            const p = pop(a, {title: `🗑 ${esc(T('La corbeille'))}`, wide: true, cls: 'lc-cs-tr', body: loading(),
                foot: `${foot(T('Toute la corbeille →'), 'data-cs-tr-all')}<span class="lc-cr-note">${esc(T('Gardé 30 jours, puis effacé.'))}</span>`});
            const draw = () => {
                const counts = {}; items.forEach(x => { counts[x.kind] = (counts[x.kind] || 0) + 1; });
                if (cur !== 'all' && !counts[cur]) cur = 'all';
                const show = items.filter(x => cur === 'all' || x.kind === cur);
                p.set(items.length ? `${tabs('tr', [['all', T('Tout'), items.length], ...kinds.filter(k => counts[k.key]).map(k => [k.key, `${k.icon} ${T(k.label)}`, counts[k.key]])], cur)}
                    <ul class="lc-cr-list">${show.slice(0, 30).map(x => `<li class="lc-cs-trrow"><button type="button" class="lc-cr-li" data-cs-tr-go="${items.indexOf(x)}"><b>${esc(x.icon || '🗑')} ${esc(x.title || T(x.what || ''))}</b><small>${esc([T(x.what || ''), x.days ? T('il y a {n} j', {n: x.days}) : T('aujourd’hui'), x.left != null ? T('reste {n} j', {n: x.left}) : ''].filter(Boolean).join(' · '))}</small></button><button type="button" class="lc-cs-mini" data-cs-tr-back="${items.indexOf(x)}">${esc(T('↶ Remettre'))}</button></li>`).join('')}</ul>
                    ${show.length > 30 ? `<p class="lc-cr-note">${esc(T('… et {n} de plus dans la corbeille.', {n: show.length - 30}))}</p>` : ''}`
                    : empty(T('La corbeille est vide.')));
            };
            trash(true).then(r => { items = r.items || []; kinds = r.kinds || []; draw(); });
            p.el.addEventListener('click', async e => {
                const tb = e.target.closest('[data-cs-tr]'); if (tb) { cur = tb.dataset.csTr; draw(); return; }
                if (e.target.closest('[data-cs-tr-all]')) { trOpen(null); return; }
                const gl = e.target.closest('[data-cs-tr-go]'); if (gl) { const x = items[Number(gl.dataset.csTrGo)]; if (x) trOpen({table: x.table, id: x.id}); return; }
                const bk = e.target.closest('[data-cs-tr-back]'); if (!bk) return; if (readOnly()) return toast(C.RO_MSG());
                const x = items[Number(bk.dataset.csTrBack)]; if (!x) return; bk.disabled = true;
                try {
                    const res = await post('corbeille_restore', {table: x.table, id: x.id});
                    items = items.filter(y => y !== x); draw(); trAt = 0; C.refreshBadges(true);
                    undoToast(T('« {x} » est remis à sa place.', {x: x.title || T(x.what || '')}), async () => {
                        await post('corbeille_rejeter', {table: x.table, id: x.id, at: res.at || x.at}); trAt = 0; C.refreshBadges(true);
                        items = [x, ...items].sort((m, n) => String(n.at).localeCompare(String(m.at))); if (p.el.isConnected) draw();
                    }, '↶');
                } catch (err) { bk.disabled = false; toast(err.message, 'error'); }
            }); }});

    /* ═══════════════════ 📛 18. Prénom du jour ═══════════════════ */
    // les personnes qui portent le prénom fêté aujourd'hui (1er ou 2e prénom) ; décédées seulement au départ, « Montrer aussi les vivants » ; jamais en consultation
    reg({id: 'prenomjour', icon: '📛', label: 'Prénom du jour', tip: 'Prénom du jour : le saint fêté aujourd’hui et les personnes de la famille qui portent ce prénom', group: 'Découvrir', pop: true,
        mount: () => roHide('prenomjour'),
        go: a => { let withLiving = false;
            const now = new Date();
            const p = pop(a, {title: `📛 ${esc(T('Prénom du jour'))}`, wide: true, body: loading(), foot: foot(T('👶 Ce prénom dans la famille →'), 'data-cs-pj-pn')});
            bindOpen(p.el); let saint = '';
            const draw = async () => {
                let r; try { r = await api('carres_suite', {w: 'prenom_jour', m: now.getMonth() + 1, d: now.getDate(), living: withLiving ? 1 : 0}); } catch (e) { p.set(empty(e.message)); return; }
                if (!p.el.isConnected) return;
                saint = String((r.saints || [])[0] || '').replace(/^(saint|sainte|st|ste)\s+/i, '').split(/[\s,]/)[0] || '';
                const ppl = r.people || [];
                p.set(`<p><b>${esc(r.day_label || '')}</b>${(r.saints || []).length ? ` · ${esc((r.saints || []).slice(0, 3).join(', '))}` : ''}</p>
                    ${ppl.length ? `<p class="lc-cs-grp">${esc(T('Portent ce prénom ({n})', {n: fmt(r.total ?? ppl.length)}))}</p><ul class="lc-cr-list">${ppl.slice(0, 12).map(x => `<li><button type="button" class="lc-cr-li" data-cs-p="${Number(x.id) || 0}"><b>${esc(x.name)}</b><small>${esc([x.years, x.second ? T('2e prénom') : '', x.living ? T('vivant') : ''].filter(Boolean).join(' · '))}</small></button></li>`).join('')}</ul>` : empty(T('Personne dans la famille ne porte ce prénom.'))}
                    ${!r.kiosk && (r.living_count || withLiving) ? `<label class="lc-cr-check"><input type="checkbox" data-cs-pj-liv ${withLiving ? 'checked' : ''}> ${esc(T('Montrer aussi les vivants ({n})', {n: fmt(r.living_count || 0)}))}</label>` : ''}`);
            };
            draw();
            p.el.addEventListener('change', e => { if (e.target.matches('[data-cs-pj-liv]')) { withLiving = e.target.checked; draw(); } });
            p.el.addEventListener('click', e => { if (e.target.closest('[data-cs-pj-pn]')) { const P = C.suite?.openPrenom; if (P) P(a, saint); } }); }});

    C.suite2 = {setHide, hideOn: () => hideOn, living: () => living, ouAll, ouNote, pistes, trash};
})();
