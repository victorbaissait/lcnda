/* LCNDA — 🔦 Battue, ce qui s'ajoute (maquette docs/design/battue-ajouts.html, sections 📅 Les années, 🔎 Quand on trouve, ⏱ Le suivi,
 * 🤝 Avec les autres). Serveur : lib/battue_plus.php (actions bplus_…). Style : assets/css/battue-plus.css. Essai : tests/test-battue-plus.js
 *  📅 la grille des années de chaque commune : faite / à faire / registres perdus, calculée depuis les annotations (période) + les coches
 *     à la main (clic : faite → perdue → à faire → comme calculé, ↶) ; la période recherchée est surlignée ;
 *  🕳 l'état « Registres perdus (lacune) » (api.php) : années et cause ; compte comme fait, avec la mention ;
 *  📚 tables décennales d'abord : après 1792, une pastille par décennie (« rien dans la table » couvre 10 ans ; « trouvé » propose
 *     d'annoter le registre de l'année) ; la fenêtre d'annotation le rappelle aussi ;
 *  🎯 « Trouvé ! » sur une annotation : la piste (enquête liée), l'événement et la source sur la fiche de la personne principale (les
 *     fenêtres de l'app, préremplies), les images jointes à l'événement, puis fermer la battue avec un récapitulatif ;
 *  👥 homonymes rencontrés (liste de la battue) ; 🚫 « déjà parcouru » dans la fenêtre d'annotation (autres battues, enquêtes) ;
 *  ⏱ temps passé par battue et par commune ; 📈 prévision de fin (rythme des 30 derniers jours) ;
 *  📱 mode archives sur téléphone ; 🤝 partager des communes par un colis (et fusion à l'arrivée) ; 📣 annonce avec la carte ;
 *  🏛 préparer la visite aux archives (la fenêtre « 🗄 Préparer une visite » de heritage-complements-2.js, la battue reliée).
 * Invités, consultation, kiosque : on regarde, rien ne s'enregistre (aucun bouton qui écrit).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const S = () => A().state || {};
    const ro = () => !!window.LCNDA_GUEST || !!document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const get = (a, q = {}) => A().api(a, q);
    const write = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const post = (op, body = {}) => write('bplus_write', {op, ...body});
    const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const DONE = ['found', 'not_found', 'homonym_rejected', 'homonym_verify', 'doubt_review', 'incomplete'], LOST = ['nonexistent', 'missing'];
    const isDone = s => s === 'done' || s === 'lost';
    const TD_FIRST = 1793, TD_LAST = 1952;
    const detail = () => S().currentBattueDetail || null;
    const reload = () => { if (S().module === 'enquetes' && S().currentBattueId) return A().refreshScreen?.(); };
    const yearsOf = s => { const y = (String(s || '').match(/(?<!\d)(1\d{3}|20\d{2})(?!\d)/g) || []).map(Number); return y.length ? [Math.min(...y), Math.max(...y)] : null; };
    const hm = sec => { sec = Math.max(0, Math.round(Number(sec) || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60; return h ? i18n('{h} h {m}', {h, m: String(m).padStart(2, '0')}) : i18n('{m} min', {m}); };
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const frDate = d => { try { return new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };
    const pc = (pro, con) => `<p class="bp-pc"><span class="bp-ok">✓ ${esc(pro)}</span> · <span class="bp-ko">✗ ${esc(con)}</span></p>`;
    const typeText = t => i18n(detail()?.target_types?.[t] || t || '');

    /* ═════════ petite fenêtre commune ═════════ */
    function dlg({eyebrow = 'BATTUE', title = '', body = '', wide = false, cls = '', buttons = [['', i18n('Fermer'), 'secondary']], onClick = null, onOpen = null}) {
        const d = document.createElement('dialog'); d.className = `modal h-modal bp-dlg ${cls}${wide ? ' h-modal-wide' : ''}`;
        d.innerHTML = `<form method="dialog" class="h-dialog-form" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button class="icon-button" type="button" data-bp-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-dialog-body" data-bp-body>${body}</div><div class="modal-actions"><span class="spacer"></span>${buttons.map(([k, l, c]) => `<button type="button" class="button ${esc(c || '')}" data-bp-b="${esc(k)}">${esc(l)}</button>`).join('')}</div></form>`;
        document.body.appendChild(d);
        d.addEventListener('close', () => d.remove());
        d.querySelector('[data-bp-x]').addEventListener('click', () => d.close());
        d.querySelector('form').addEventListener('submit', e => e.preventDefault());
        d.querySelector('.modal-actions').addEventListener('click', async e => {
            const b = e.target.closest('[data-bp-b]'); if (!b) return;
            if (!b.dataset.bpB) { d.close(); return; }
            b.disabled = true;
            try { if (!onClick || (await onClick(b.dataset.bpB, d)) !== false) d.close(); } catch (err) { toast(err.message || String(err), 'error'); } finally { b.disabled = false; }
        });
        onOpen?.(d); d.showModal(); return d;
    }

    /* ═════════ l'état gardé par le serveur (lu à chaque ouverture de la battue) ═════════ */
    const T0 = {at: Date.now()};
    let PS = {id: 0, st: null, at: 0}, loading = null;
    async function loadState(id, force = false) {
        if (!force && PS.id === id && PS.st) return PS.st;
        if (loading && loading.id === id && !force) return loading.p;
        const p = get('bplus_state', {battue_id: id}).then(st => { PS = {id, st, at: Date.now()}; T0.at = Date.now(); return st; }).finally(() => { loading = null; });
        loading = {id, p}; return p;
    }
    const st = () => (PS.id === Number(detail()?.battue?.id) ? PS.st : null);

    /* ═════════ 📅 la grille des années ═════════ */
    function lostRanges(text) {
        const out = []; String(text || '').split(/[,;]/).forEach(part => { const y = yearsOf(part); if (y) out.push(y); });
        return out;
    }
    /** l'état de chaque année d'une commune : {state: done|lost|todo, why: annotation|td|lost|manual} */
    function yearMap(commune) {
        const m = new Map(), s = st() || {}, set = (y, v) => { const cur = m.get(y); if (!cur || (cur.state !== 'done' && v.state === 'done') || v.why === 'manual') m.set(y, v); };
        (commune.items || []).forEach(it => {
            const y = yearsOf(it.period); if (!y || y[1] - y[0] > 120) return;
            const status = it.status || 'todo', td = it.record_type === 'tables_decennales';
            const state = DONE.includes(status) ? 'done' : LOST.includes(status) ? 'lost' : null; if (!state) return;
            for (let k = y[0]; k <= y[1]; k++) set(k, {state, why: td ? 'td' : 'annotation'});
        });
        const lost = s.lost?.[commune.insee_code]; if (lost) lostRanges(lost.years).forEach(([a, b]) => { for (let k = a; k <= Math.min(b, a + 200); k++) set(k, {state: 'lost', why: 'lost'}); });
        Object.entries(s.marks?.[commune.insee_code] || {}).forEach(([y, mark]) => set(Number(y), {state: mark, why: 'manual'}));
        return m;
    }
    function gridRange(communes) {
        const p = st()?.period || {};
        if (p.grid_from && p.grid_to && p.grid_to >= p.grid_from) return [p.grid_from, Math.min(p.grid_to, p.grid_from + 250)];
        let lo = p.from ? p.from - 10 : Infinity, hi = p.to ? p.to + 10 : -Infinity;
        (communes || []).forEach(c => (c.items || []).forEach(it => { const y = yearsOf(it.period); if (y && y[1] - y[0] <= 120) { lo = Math.min(lo, y[0]); hi = Math.max(hi, y[1]); } }));
        if (!isFinite(lo) || !isFinite(hi)) { lo = 1780; hi = 1830; }
        if (hi - lo > 250) hi = lo + 250;
        return [lo, hi];
    }
    const STATE_WORD = {done: 'faite', lost: 'registres perdus', todo: 'à faire'};
    const WHY_WORD = {annotation: 'd’après une annotation', td: 'par la table décennale', lost: 'registres perdus notés', manual: 'cochée à la main'};
    function tdDecades(lo, hi) {
        const out = []; for (let a = TD_FIRST; a <= TD_LAST; a += 10) { const b = a + 9; if (b >= lo && a <= hi) out.push([a, b]); } return out;
    }
    function tdItemFor(commune, a, b) { return (commune.items || []).find(it => it.record_type === 'tables_decennales' && (() => { const y = yearsOf(it.period); return y && y[0] <= a && y[1] >= b; })()); }
    function friseHtml(commune) {
        const [lo, hi] = gridRange(detail()?.communes), map = yearMap(commune), p = st()?.period || {}, can = !ro();
        let cells = '';
        for (let y = lo; y <= hi; y++) {
            const v = map.get(y), cls = v ? `is-${v.state}` : '', sought = p.from && y >= p.from && y <= (p.to || p.from);
            const tip = `${y} · ${i18n(v ? STATE_WORD[v.state] : 'à faire')}${v ? ` (${i18n(WHY_WORD[v.why])})` : ''}${sought ? ` · ${i18n('période recherchée')}` : ''}`;
            cells += `${y % 10 === 0 || y === lo ? `<span class="bp-dec" aria-hidden="true">${y}</span>` : ''}<button type="button" class="bp-y ${cls}${sought ? ' is-sought' : ''}${v?.why === 'manual' ? ' is-manual' : ''}" data-bp-y="${y}" title="${esc(tip)}" aria-label="${esc(tip)}"${can ? '' : ' disabled'}></button>`;
        }
        const tds = tdDecades(lo, hi).map(([a, b]) => {
            const it = tdItemFor(commune, a, b), stt = it ? (it.status === 'found' ? 'found' : DONE.includes(it.status) ? 'done' : LOST.includes(it.status) ? 'lost' : 'todo') : '';
            const word = {found: i18n('trouvé dans la table'), done: i18n('rien dans la table'), lost: i18n('table perdue'), todo: i18n('à chercher'), '': i18n('pas encore regardée')}[stt];
            return `<button type="button" class="bp-td is-${stt || 'none'}" data-bp-td="${a}-${b}" title="${esc(i18n('Table décennale {a}–{b} : {w}', {a, b, w: word}))}"${can ? '' : ' disabled'}>📚 ${a}–${String(b).slice(2)}</button>`;
        }).join('');
        const done = [...map.values()].filter(v => v.state === 'done').length, lost = [...map.values()].filter(v => v.state === 'lost').length;
        return `<div class="bp-frise" role="group" aria-label="${esc(i18n('Années de {name}', {name: commune.name}))}">${cells}</div>
            ${tds ? `<div class="bp-tds"><span class="bp-tds-lab">${esc(i18n('Tables décennales d’abord :'))}</span>${tds}</div>` : ''}
            <p class="bp-frise-sum muted">${esc(i18n('{done} années faites, {lost} perdues, de {lo} à {hi}', {done, lost, lo, hi}))}</p>`;
    }
    function legendHtml() {
        return `<span class="bp-legend"><i class="bp-y is-done"></i>${esc(i18n('faite'))} <i class="bp-y"></i>${esc(i18n('à faire'))} <i class="bp-y is-lost"></i>${esc(i18n('perdue'))} <i class="bp-y is-sought"></i>${esc(i18n('période recherchée'))}</span>`;
    }
    async function toggleYear(insee, y) {
        if (ro()) return;
        const s = st(); if (!s) return;
        const cur = s.marks?.[insee]?.[y] || '', next = {'': 'done', done: 'lost', lost: 'todo', todo: ''}[cur];
        const bid = detail().battue.id;
        try {
            const r = await post('years_put', {battue_id: bid, insee_code: insee, marks: {[y]: next}});
            await loadState(bid, true); paintCommune(insee);
            const prev = r.before?.[y] ?? '';
            undoToast(i18n('Année {y} : {w}', {y, w: i18n(next ? STATE_WORD[next] : 'comme calculée')}), {undo: async () => { await post('years_put', {battue_id: bid, insee_code: insee, marks: {[y]: prev}}); await loadState(bid, true); paintCommune(insee); }});
        } catch (e) { toast(e.message, 'error'); }
    }
    /** 📚 une décennie de tables décennales : rien dedans (10 ans faits d'un coup) ou trouvé (puis le registre de l'année) */
    function tdDialog(insee, a, b) {
        const c = commune(insee); if (!c || ro()) return;
        const it = tdItemFor(c, a, b), bid = detail().battue.id;
        dlg({title: `📚 ${i18n('Table décennale {a}–{b}', {a, b})} · ${c.name}`,
            body: `<p>${esc(i18n('La table décennale donne en une fois dix ans de naissances, mariages et décès. Regarde-la d’abord, puis seulement les registres utiles.'))}</p>
                ${pc(i18n('beaucoup plus rapide'), i18n('une table peut être incomplète : la commune reste « Pas terminé » tant que tu n’as pas vu les registres utiles'))}
                <label>${esc(i18n('Cote (facultatif)'))}<input name="cote" value="${esc(it?.register || '')}" autocomplete="off"></label>
                <label>${esc(i18n('Année trouvée dans la table (si trouvé)'))}<input name="year" type="number" min="${a}" max="${b}" inputmode="numeric"></label>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['none', i18n('Rien dans la table'), 'secondary'], ['found', i18n('Trouvé dans la table'), '']],
            onClick: async (k, d) => {
                const f = d.querySelector('form'), status = k === 'found' ? 'found' : 'not_found', year = Number(f.year.value) || 0;
                const body = {id: it?.id || '', battue_id: bid, insee_code: insee, alias_id: it?.alias_id || '', record_type: 'tables_decennales', period: `${a}-${b}`, register: f.cote.value.trim(), title: it?.title || '',
                    status, note: it?.note || (year ? i18n('Trouvé dans la table : {y}', {y: year}) : ''), url: it?.url || '', archive_digest_ids: (it?.archive_digests || []).map(x => x.id).join(',')};
                const r = await write('save_battue_search_item', body), nid = Number(r?.id || it?.id);
                undoToast(i18n('Table décennale {a}–{b} notée', {a, b}), {undo: async () => { if (it) await write('save_battue_search_item', {...body, status: it.status, register: it.register || '', note: it.note || ''}); else await write('delete_battue_search_item', {id: nid}); await reload(); }});
                await reload();
                if (status === 'found' && year) { // puis le registre de l'année : la fenêtre d'annotation, préremplie
                    const cc = commune(insee); if (!cc) return;
                    A().openBattueSearchDialog?.(bid, cc, null);
                    const form = document.getElementById('battue-search-form');
                    if (form) { const tt = detail().battue.target_type; if (tt && tt !== 'tables_decennales' && form.elements.record_type.querySelector(`option[value="${tt}"]`)) form.elements.record_type.value = tt; form.elements.period.value = String(year); form.elements.period.dispatchEvent(new Event('input', {bubbles: true})); }
                }
            }});
    }
    /** la période recherchée (surlignée) et l'étendue de la grille */
    function periodDialog() {
        const s = st(), d0 = detail(); if (!s || !d0 || ro()) return;
        const p = s.period || {}, [lo, hi] = gridRange(d0.communes), bid = d0.battue.id;
        dlg({title: `📅 ${i18n('Période recherchée')}`,
            body: `<p class="muted">${esc(i18n('Les années recherchées sont surlignées dans la grille de chaque commune.'))}</p>
                <div class="bp-grid2"><label>${esc(i18n('De'))}<input name="from" type="number" min="1000" max="2100" value="${esc(p.from || '')}" inputmode="numeric"></label><label>${esc(i18n('À'))}<input name="to" type="number" min="1000" max="2100" value="${esc(p.to || '')}" inputmode="numeric"></label></div>
                <details class="bp-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary><p class="muted">${esc(i18n('La grille montre d’office la période à 10 ans près et les années des annotations.'))}</p>
                <div class="bp-grid2"><label>${esc(i18n('Grille de'))}<input name="grid_from" type="number" min="1000" max="2100" value="${esc(p.grid_from || '')}" placeholder="${lo}"></label><label>${esc(i18n('à'))}<input name="grid_to" type="number" min="1000" max="2100" value="${esc(p.grid_to || '')}" placeholder="${hi}"></label></div></details>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['ok', i18n('Enregistrer'), '']],
            onClick: async (k, d) => {
                const f = d.querySelector('form'), v = n => Number(f[n].value) || 0;
                const r = await post('period', {battue_id: bid, from: v('from'), to: v('to') || v('from'), grid_from: v('grid_from'), grid_to: v('grid_to')});
                await loadState(bid, true); paintAll();
                undoToast(i18n('Période enregistrée'), {undo: async () => { const b = r.before || {from: 0, to: 0, grid_from: 0, grid_to: 0}; await post('period', {battue_id: bid, ...b}); await loadState(bid, true); paintAll(); }});
            }});
    }

    /* ═════════ 🕳 registres perdus ═════════ */
    function lostDialog(insee) {
        const c = commune(insee); if (!c || ro()) return;
        const cur = st()?.lost?.[insee] || {years: '', cause: ''}, bid = detail().battue.id;
        dlg({title: `🕳 ${i18n('Registres perdus')} · ${c.name}`,
            body: `<p>${esc(i18n('Des registres ont disparu (incendie, guerre, perte) : la commune compte comme faite, avec la mention.'))}</p>${pc(i18n('la vérité sur la recherche'), i18n('il faudra peut-être chercher ailleurs (doubles du greffe, notaires)'))}
                <label>${esc(i18n('Années perdues'))}<input name="years" value="${esc(cur.years)}" placeholder="${esc(i18n('Ex. 1793-1802, 1815'))}" autocomplete="off"></label>
                <label>${esc(i18n('Cause'))}<input name="cause" value="${esc(cur.cause)}" placeholder="${esc(i18n('Ex. incendie de la mairie en 1871'))}" autocomplete="off"></label>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['ok', i18n('Enregistrer'), '']],
            onClick: async (k, d) => {
                const f = d.querySelector('form');
                const r = await post('lost', {battue_id: bid, insee_code: insee, years: f.years.value.trim(), cause: f.cause.value.trim()});
                const wasStatus = c.commune_status || 'not_started';
                if (wasStatus !== 'lost') await write('save_battue_commune_status', {battue_id: bid, insee_code: insee, status: 'lost'});
                await loadState(bid, true);
                undoToast(i18n('Registres perdus notés'), {undo: async () => { await post('lost', {battue_id: bid, insee_code: insee, ...r.before}); if (wasStatus !== 'lost') await write('save_battue_commune_status', {battue_id: bid, insee_code: insee, status: wasStatus}); await loadState(bid, true); await reload(); }});
                await reload();
            }});
    }

    /* ═════════ ⏱ le temps passé ═════════ */
    let tick = 0;
    function timeOf(insee) { const s = st(); if (!s) return {elapsed: 0, running: false}; if (!insee) return {elapsed: s.time?.elapsed || 0, running: !!s.time?.running}; return s.time?.communes?.[insee] || {elapsed: 0, running: false}; }
    const liveSec = t => t.elapsed + (t.running ? (Date.now() - T0.at) / 1000 : 0);
    function chronoBtn(insee) {
        const t = timeOf(insee), lab = insee ? i18n('Temps passé sur cette commune') : i18n('Temps passé sur la battue (communes comprises)');
        return `<button type="button" class="button small secondary bp-chrono${t.running ? ' is-running' : ''}" data-bp-chrono="${esc(insee)}" title="${esc(ro() ? lab : `${lab} · ${i18n(t.running ? 'arrêter' : SENS('lancer', 'start'))}`)}"${ro() ? ' disabled' : ''}>${t.running ? '⏸' : '⏱'} <span data-bp-chrono-t>${esc(hm(liveSec(t)))}</span></button>`;
    }
    function paintChronos() {
        document.querySelectorAll('[data-bp-chrono]').forEach(b => { const t = b.dataset.bpChrono ? timeOf(b.dataset.bpChrono) : timeOf(''); const x = b.querySelector('[data-bp-chrono-t]'); if (x) x.textContent = hm(liveSec(t)); b.classList.toggle('is-running', !!t.running); b.firstChild.textContent = t.running ? '⏸' : '⏱'; });
    }
    async function toggleChrono(insee) {
        if (ro()) return;
        const bid = detail()?.battue?.id; if (!bid) return;
        const s = st(), running = s?.time?.running, mine = insee ? running === insee : running === '*';
        try {
            await post('chrono', {battue_id: bid, insee_code: insee, what: mine ? 'stop' : 'start'});
            await loadState(bid, true); T0.at = Date.now(); paintChronos();
            toast(mine ? i18n('⏱ Temps gardé : {t}.', {t: hm(timeOf(insee).elapsed)}) : i18n('⏱ Chronomètre lancé.'));
        } catch (e) { toast(e.message, 'error'); }
    }
    async function resetChrono() {
        const bid = detail()?.battue?.id, before = timeOf('').elapsed; if (!bid || ro()) return;
        const s = st(); const own = Math.max(0, before - Object.values(s?.time?.communes || {}).reduce((n, t) => n + (t.elapsed || 0), 0));
        await post('chrono', {battue_id: bid, insee_code: '', what: 'reset'}); await loadState(bid, true); paintChronos();
        undoToast(i18n('Temps de la battue remis à zéro (les communes gardent le leur)'), {undo: async () => { await post('chrono', {battue_id: bid, insee_code: '', what: 'set', seconds: Math.round(own)}); await loadState(bid, true); paintChronos(); }});
    }

    /* ═════════ 📈 la prévision de fin ═════════ */
    function forecastText() {
        const s = st(), d0 = detail(); if (!s || !d0) return '';
        const n = Number(s.recent_done) || 0; if (n < 3) return '';
        const first = s.first_done ? (Date.now() - new Date(s.first_done.replace(' ', 'T') + 'Z').getTime()) / 86400000 : 30;
        const days = Math.max(7, Math.min(30, first)), rate = n / days; if (!(rate > 0)) return '';
        const left = lvl => (d0.communes || []).filter(c => (lvl == null || Number(c.level) === lvl) && !isDone(c.commune_status || 'not_started')).length;
        const levels = [...new Set((d0.communes || []).map(c => Number(c.level)))].sort((a, b) => a - b);
        const lvl = levels.find(l => left(l) > 0); if (lvl == null) return '';
        const when = k => frDate(new Date(Date.now() + Math.ceil(k / rate) * 86400000 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10));
        const all = left(null), one = left(lvl);
        return `📈 ${i18n('Au rythme actuel ({n} communes en 30 jours), le niveau {l} sera fini vers le {d}.', {n, l: lvl, d: when(one)})}${all > one ? ` ${i18n('Toute la battue : vers le {d}.', {d: when(all)})}` : ''}`;
    }

    /* ═════════ la barre de la battue et chaque commune ═════════ */
    const commune = insee => (detail()?.communes || []).find(c => String(c.insee_code) === String(insee));
    function barHtml() {
        const s = st() || {}, can = !ro(), homs = (s.homonyms || []).length, f = forecastText();
        const btn = (attr, label, title) => `<button type="button" class="button small secondary" ${attr} title="${esc(title)}">${label}</button>`;
        return `<section class="bp-bar" data-bp-bar><div class="bp-bar-row">${chronoBtn('')}${can ? `<button type="button" class="icon-button bp-reset" data-bp-reset title="${esc(i18n('Remettre le temps de la battue à zéro'))}" aria-label="${esc(i18n('Remettre le temps de la battue à zéro'))}">↺</button>` : ''}
            <span class="bp-forecast" data-bp-forecast>${esc(f)}</span></div>
            <div class="bp-bar-acts">${can ? btn('data-bp-mobile', `📱 ${esc(i18n('Mode archives'))}`, i18n('Écran simple à gros boutons, pour la salle de lecture')) : ''}
            ${btn('data-bp-period', `📅 ${esc(i18n('Période recherchée'))}`, i18n('Les années surlignées dans la grille'))}
            ${btn('data-bp-homs', `👥 ${esc(i18n('Homonymes'))}${homs ? ` (${homs})` : ''}`, i18n('Les autres personnes du même nom trouvées en chemin'))}
            ${btn('data-bp-visit', `🏛 ${esc(i18n('Préparer la visite aux archives'))}`, i18n('Les registres à voir sur place, par dépôt et par cote'))}
            ${can ? btn('data-bp-annonce', `📣 ${esc(i18n('Préparer une annonce'))}`, i18n('Une annonce à poster toi-même, avec la carte des communes faites')) : ''}
            ${can ? btn('data-bp-share', `📤 ${esc(i18n('Partager des communes'))}`, i18n('Confier des communes à un cousin, par un colis')) : ''}</div></section>`;
    }
    function communeHtml(c) {
        const s = st() || {}, lost = s.lost?.[c.insee_code], homs = (s.homonyms || []).filter(h => h.insee_code === c.insee_code).length, can = !ro();
        const open = (c.items || []).length || Object.keys(s.marks?.[c.insee_code] || {}).length || c.commune_status === 'lost';
        return `<div class="bp-com" data-bp-com="${esc(c.insee_code)}">
            ${c.commune_status === 'lost' ? `<p class="bp-lost">🕳 <b>${esc(i18n('Registres perdus'))}</b>${lost?.years ? ` : ${esc(lost.years)}` : ''}${lost?.cause ? ` · ${esc(lost.cause)}` : ''} <small class="muted">${esc(i18n('(compte comme fait)'))}</small>${can ? ` <button type="button" class="table-link" data-bp-lost="${esc(c.insee_code)}">✎ ${esc(i18n('Années et cause'))}</button>` : ''}</p>` : ''}
            <details class="bp-years"${open ? ' open' : ''}><summary>📅 ${esc(i18n('Années'))} ${legendHtml()}</summary>${friseHtml(c)}</details>
            <div class="bp-com-acts">${chronoBtn(c.insee_code)}${can ? `<button type="button" class="button small secondary" data-bp-hom-add="${esc(c.insee_code)}">👥 ${esc(i18n('＋ Homonyme'))}</button>` : ''}${homs ? `<button type="button" class="table-link" data-bp-homs>${esc(i18n('{n} homonymes notés ici', {n: homs}))}</button>` : ''}</div></div>`;
    }
    function paintCommune(insee) {
        const box = document.querySelector(`[data-bp-com="${CSS.escape(String(insee))}"]`), c = commune(insee);
        if (box && c) { const open = box.querySelector('details')?.open; box.outerHTML = communeHtml(c); if (open != null) { const nb = document.querySelector(`[data-bp-com="${CSS.escape(String(insee))}"] details`); if (nb) nb.open = open; } }
    }
    function paintAll() {
        const page = document.querySelector('.battue-detail'); if (!page) return;
        page.querySelector('[data-bp-bar]')?.remove(); page.querySelectorAll('[data-bp-com]').forEach(x => x.remove()); page.querySelectorAll('[data-bp-found]').forEach(x => x.remove());
        delete page.dataset.bpDone; decorate();
    }
    const fresh = new WeakSet(); // les pages de battue dont l'état a été relu
    function decorateBattue(page) {
        const d0 = detail(); if (!d0?.battue) return;
        const id = Number(d0.battue.id);
        const again = page.dataset.bpDone === String(id) && page.querySelector('[data-bp-bar]'); // déjà posé : seulement les cartes refaites par l'app
        if (!again && (PS.id !== id || !PS.st)) { page.dataset.bpDone = 'wait'; fresh.add(page); loadState(id, true).then(() => { delete page.dataset.bpDone; decorate(); }).catch(() => { page.dataset.bpDone = 'err'; }); return; }
        page.dataset.bpDone = String(id);
        if (!again && !fresh.has(page)) { fresh.add(page); loadState(id, true).then(() => { if (page.isConnected) paintAll(); }).catch(() => {}); } // la page refaite : l'état relu une fois
        const anchor = page.querySelector('[data-battue-progress]') || page.querySelector('.battue-map-panel');
        if (anchor && !page.querySelector('[data-bp-bar]')) anchor.insertAdjacentHTML('afterend', barHtml());
        page.querySelectorAll('[data-battue-commune-card]').forEach(card => { if (card.querySelector('[data-bp-com]')) return; const c = commune(card.dataset.battueCommuneCard); if (c) card.insertAdjacentHTML('beforeend', communeHtml(c)); });
        if (!ro()) page.querySelectorAll('.battue-item').forEach(row => {
            const e = row.querySelector('[data-edit-battue-item]'); if (!e || row.querySelector('[data-bp-found]')) return;
            row.querySelector('.page-actions')?.insertAdjacentHTML('afterbegin', `<button type="button" class="button small bp-found" data-bp-found="${esc(e.dataset.editBattueItem)}" title="${esc(i18n('La piste, l’événement et la source sur la fiche, l’image jointe ; puis fermer la battue'))}">🎯 ${esc(i18n('Trouvé !'))}</button>`);
        });
        if (again) return;
        clearInterval(tick); tick = setInterval(() => { if (!document.querySelector('[data-bp-chrono]')) { clearInterval(tick); return; } if (st()?.time?.running) paintChronos(); }, 15000);
    }
    function onPageClick(e) {
        const t = e.target; if (!t.closest) return;
        const page = t.closest('.battue-detail'); if (!page) return;
        let b;
        if ((b = t.closest('[data-bp-y]'))) { const card = b.closest('[data-bp-com]'); return toggleYear(card.dataset.bpCom, Number(b.dataset.bpY)); }
        if ((b = t.closest('[data-bp-td]'))) { const [a, z] = b.dataset.bpTd.split('-').map(Number); return tdDialog(b.closest('[data-bp-com]').dataset.bpCom, a, z); }
        if ((b = t.closest('[data-bp-chrono]'))) return toggleChrono(b.dataset.bpChrono);
        if (t.closest('[data-bp-reset]')) return resetChrono().catch(err => toast(err.message, 'error'));
        if ((b = t.closest('[data-bp-lost]'))) return lostDialog(b.dataset.bpLost);
        if (t.closest('[data-bp-period]')) return periodDialog();
        if (t.closest('[data-bp-homs]')) return homonymsDialog();
        if ((b = t.closest('[data-bp-hom-add]'))) return homonymForm(null, b.dataset.bpHomAdd);
        if ((b = t.closest('[data-bp-found]'))) return foundWizard(Number(b.dataset.bpFound));
        if (t.closest('[data-bp-mobile]')) return mobileMode();
        if (t.closest('[data-bp-visit]')) return visitDialog();
        if (t.closest('[data-bp-annonce]')) return annonceDialog();
        if (t.closest('[data-bp-share]')) return shareDialog();
    }
    // 🕳 l'état « Registres perdus » choisi dans la liste de la commune : ses années et sa cause
    function onStatusChange(e) {
        const sel = e.target.closest?.('[data-battue-commune-status]'); if (!sel || ro()) return;
        if (sel.value === 'lost') setTimeout(() => { const bid = detail()?.battue?.id; if (bid) loadState(bid, true).then(() => { lostDialog(sel.dataset.battueCommuneStatus); paintCommune(sel.dataset.battueCommuneStatus); }); }, 300);
        else setTimeout(() => { const bid = detail()?.battue?.id; if (bid) loadState(bid, true).then(() => { paintCommune(sel.dataset.battueCommuneStatus); const f = document.querySelector('[data-bp-forecast]'); if (f) f.textContent = forecastText(); }); }, 300);
    }

    /* ═════════ 🚫 déjà parcouru (et 📚 la table décennale d'abord) dans la fenêtre d'annotation ═════════ */
    let seenTok = 0;
    function seenHtml(m) {
        const st0 = detail()?.statuses || {};
        return `<p>⚠️ <b>${esc(i18n('Déjà parcouru :'))}</b></p><ul>${m.slice(0, 6).map(x => `<li>${x.kind === 'battue'
            ? esc(i18n('{period} {register} : battue « {title} » ({status}, le {d})', {period: x.period || '', register: x.register || '', title: x.title, status: st0[x.status] || x.status, d: frDate(x.date)}))
            : esc(i18n('{register} ({period}) : enquête « {title} », rien trouvé le {d}', {register: x.register, period: x.period || i18n('années non notées'), title: x.title || '?', d: frDate(x.date)}))}</li>`).join('')}</ul>`;
    }
    async function seenCheck(form) {
        const box = form.querySelector('[data-bp-seen]'), tdBox = form.querySelector('[data-bp-tdhint]'); if (!box) return;
        const q = {battue_id: form.elements.battue_id.value, insee_code: form.elements.insee_code.value, record_type: form.elements.record_type.value, period: form.elements.period.value, register: form.elements.register.value, except: form.elements.id.value || 0};
        // 📚 après 1792 : la table décennale de la décennie, si elle n'est pas encore notée
        const y = yearsOf(q.period), c = commune(q.insee_code);
        if (tdBox) {
            const dec = y && y[0] >= TD_FIRST && y[0] <= TD_LAST + 9 && ['naissance', 'mariage', 'deces'].includes(q.record_type) ? TD_FIRST + Math.floor((y[0] - TD_FIRST) / 10) * 10 : 0;
            const has = dec && c && tdItemFor(c, dec, dec + 9);
            tdBox.hidden = !dec || !!has || ro();
            if (dec && !has) tdBox.innerHTML = `📚 ${esc(i18n('La table décennale {a}–{b} n’est pas encore notée : commence par elle (dix ans d’un coup).', {a: dec, b: dec + 9}))} <button type="button" class="button small secondary" data-bp-td-use="${dec}">${esc(i18n('Annoter la table décennale'))}</button>`;
        }
        if (!q.insee_code || (!q.period.trim() && !q.register.trim())) { box.hidden = true; return; }
        const tok = ++seenTok; let r;
        try { r = await get('bplus_seen', q); } catch (_) { return; }
        if (tok !== seenTok) return;
        const m = r.matches || []; box.hidden = !m.length; box.innerHTML = m.length ? seenHtml(m) : '';
    }
    function hookSearchForm() {
        const form = document.getElementById('battue-search-form'); if (!form || form.dataset.bpHooked) return;
        form.dataset.bpHooked = '1';
        const acts = form.querySelector('.modal-actions');
        (acts || form).insertAdjacentHTML(acts ? 'beforebegin' : 'beforeend', '<div class="bp-tdhint" data-bp-tdhint hidden></div><div class="bp-seen" data-bp-seen hidden></div>');
        let tm = 0; const later = () => { clearTimeout(tm); tm = setTimeout(() => seenCheck(form), 250); };
        ['record_type', 'period', 'register'].forEach(n => { const el = form.elements[n]; el?.addEventListener('input', later); el?.addEventListener('change', later); });
        form.addEventListener('click', e => {
            const b = e.target.closest('[data-bp-td-use]'); if (!b) return;
            const a = Number(b.dataset.bpTdUse); form.elements.record_type.value = 'tables_decennales'; form.elements.period.value = `${a}-${a + 9}`; later();
        });
        const dialog = form.closest('dialog');
        if (dialog) new MutationObserver(() => { if (dialog.open) { form.querySelector('[data-bp-seen]').hidden = true; later(); } }).observe(dialog, {attributes: true, attributeFilter: ['open']});
    }

    /* ═════════ 👥 homonymes rencontrés ═════════ */
    function homonymsDialog() {
        const d0 = detail(), s = st(); if (!d0 || !s) return;
        const list = s.homonyms || [], can = !ro();
        const name = insee => commune(insee)?.name || '';
        dlg({title: `👥 ${i18n('Homonymes rencontrés')}`, wide: true,
            body: `<p class="muted">${esc(i18n('Les autres personnes du même nom trouvées en chemin (« un autre Jean MAZAUD, né en 1782 à … ») : notées une fois, on ne refait pas le travail.'))}</p>
                ${list.length ? `<div class="bp-tw"><table class="bp-table"><thead><tr><th>${esc(i18n('Nom'))}</th><th>${esc(i18n('Date'))}</th><th>${esc(i18n('Lieu'))}</th><th>${esc(i18n('Cote'))}</th><th>${esc(i18n('Note'))}</th>${can ? '<th></th>' : ''}</tr></thead><tbody>
                ${list.map(h => `<tr><td><b>${esc(h.name)}</b></td><td>${esc(h.date_text)}</td><td>${esc(h.place || name(h.insee_code))}</td><td>${esc(h.cote)}</td><td>${esc(h.note)}</td>${can ? `<td class="bp-nowrap"><button type="button" class="icon-button" data-bp-hom-edit="${h.id}" aria-label="${esc(i18n('Modifier'))}" title="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button" data-bp-hom-del="${h.id}" aria-label="${esc(i18n('Supprimer'))}" title="${esc(i18n('Supprimer'))}">🗑</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`
                : `${window.LCNDA_APP.empty(i18n('Aucun homonyme noté pour l’instant.'))}`}`,
            buttons: can ? [['', i18n('Fermer'), 'secondary'], ['add', i18n('＋ Homonyme'), '']] : [['', i18n('Fermer'), 'secondary']],
            onOpen: d => d.addEventListener('click', async e => {
                const ed = e.target.closest('[data-bp-hom-edit]'), del = e.target.closest('[data-bp-hom-del]');
                if (ed) { d.close(); homonymForm(list.find(h => h.id === Number(ed.dataset.bpHomEdit))); }
                if (del) {
                    const bid = d0.battue.id;
                    try { const r = await post('homonym_delete', {id: Number(del.dataset.bpHomDel)}); await loadState(bid, true); d.close(); paintAll(); homonymsDialog();
                        undoToast(i18n('Homonyme retiré'), {undo: async () => { await post('homonym_restore', {row: r.row}); await loadState(bid, true); paintAll(); }}); } catch (err) { toast(err.message, 'error'); }
                }
            }),
            onClick: k => { if (k === 'add') homonymForm(null); }});
    }
    function homonymForm(h = null, insee = '') {
        const d0 = detail(); if (!d0 || ro()) return;
        const bid = d0.battue.id, comm = d0.communes || [], sel = h?.insee_code || insee;
        dlg({title: `👥 ${h ? i18n('Modifier l’homonyme') : i18n('Un homonyme rencontré')}`,
            body: `<label>${esc(i18n('Nom et prénom'))}<input name="name" required value="${esc(h?.name || '')}" placeholder="${esc(i18n('Ex. Jean MAZAUD'))}" autocomplete="off"></label>
                <div class="bp-grid2"><label>${esc(i18n('Date'))}<input name="date_text" value="${esc(h?.date_text || '')}" placeholder="${esc(i18n('Ex. né en 1782'))}" autocomplete="off"></label><label>${esc(i18n('Cote'))}<input name="cote" value="${esc(h?.cote || '')}" autocomplete="off"></label></div>
                <label>${esc(i18n('Commune'))}<select name="insee"><option value="">—</option>${comm.map(c => `<option value="${esc(c.insee_code)}"${c.insee_code === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
                <label>${esc(i18n('Lieu précis (facultatif)'))}<input name="place" value="${esc(h?.place || '')}" autocomplete="off"></label>
                <label>${esc(i18n('Note'))}<textarea name="note" rows="2">${esc(h?.note || '')}</textarea></label>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['ok', i18n('Enregistrer'), '']],
            onClick: async (k, d) => {
                const f = d.querySelector('form'); if (!f.name.value.trim()) { if (UI().fail) UI().fail(f.name, i18n('Écris au moins le nom.')); else toast(i18n('Écris au moins le nom.'), 'error'); return false; }
                const r = await post('homonym_save', {battue_id: bid, id: h?.id || 0, name: f.name.value.trim(), date_text: f.date_text.value.trim(), cote: f.cote.value.trim(), insee_code: f.insee.value, place: f.place.value.trim(), note: f.note.value.trim()});
                await loadState(bid, true); paintAll();
                if (!h) undoToast(i18n('Homonyme noté'), {undo: async () => { await post('homonym_delete', {id: r.id}); await loadState(bid, true); paintAll(); }}); else toast(i18n('Homonyme modifié.'));
            }});
    }

    /* ═════════ 🎯 « Trouvé ! » ═════════ */
    const TAGS = {naissance: ['BIRT'], bapteme: ['BAPM', 'CHR'], mariage: ['MARR'], deces: ['DEAT', 'BURI'], recensement: ['CENS']};
    function findItem(id) { for (const c of detail()?.communes || []) { const it = (c.items || []).find(x => Number(x.id) === Number(id)); if (it) return [c, it]; } return [null, null]; }
    async function waitFor(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise(r => setTimeout(r, 150)); } return null; }
    /** ouvre une fenêtre existante de l'app et dit, à sa fermeture, si elle a été validée */
    function watchDialog(dialogId, formId) {
        return new Promise(res => {
            const d = document.getElementById(dialogId), f = document.getElementById(formId); if (!d || !f) { res(false); return; }
            let sent = false; const onSub = () => { sent = true; };
            f.addEventListener('submit', onSub, {capture: true, once: true});
            const obs = new MutationObserver(() => { if (!d.open) { obs.disconnect(); f.removeEventListener('submit', onSub, {capture: true}); setTimeout(() => res(sent), 400); } });
            obs.observe(d, {attributes: true, attributeFilter: ['open']});
        });
    }
    async function openPerson(pid) {
        if (Number(S().currentPerson?.person?.id) === pid) return S().currentPerson;
        A().openPersonById?.(pid);
        return waitFor(() => (Number(S().currentPerson?.person?.id) === pid ? S().currentPerson : null), 12000);
    }
    async function foundWizard(itemId) {
        if (ro()) return;
        const d0 = detail(); const [c, it] = findItem(itemId); if (!d0 || !it) return;
        const bid = d0.battue.id, title0 = d0.battue.title;
        const what = `${typeText(it.record_type)}${it.period ? ` ${it.period}` : ''}`;
        const invs = d0.linked_investigations || [], persons = d0.linked_persons || [];
        const main = persons.find(p => p.role === 'primary') || persons[0] || null;
        const media = it.media || [];
        // l'annotation passe à « Trouvé » (↶)
        if (it.status !== 'found') {
            const body = {id: it.id, battue_id: bid, insee_code: it.insee_code, alias_id: it.alias_id || '', record_type: it.record_type, period: it.period || '', register: it.register || '', title: it.title || '', status: 'found', note: it.note || '', url: it.url || '', archive_digest_ids: (it.archive_digests || []).map(x => x.id).join(',')};
            try { await write('save_battue_search_item', body); undoToast(i18n('Annotation marquée « Trouvé »'), {undo: async () => { await write('save_battue_search_item', {...body, status: it.status}); await reload(); }}); } catch (e) { return toast(e.message, 'error'); }
        }
        const done = {piste: false, event: false, source: false, close: false};
        let eventId = 0;
        const s0 = st() || {}, communesDone = (d0.communes || []).filter(x => (x.commune_status || 'not_started') !== 'not_started').length;
        const regs = (d0.communes || []).flatMap(x => x.items || []).filter(x => (x.status || 'todo') !== 'todo').length + (it.status === 'todo' ? 1 : 0);
        const recap = i18n('🎯 Trouvé le {d} : {what} à {commune}{cote}. Battue : {n} communes parcourues sur {all}, {r} registres, temps passé {t}.', {d: frDate(today()), what, commune: c.name, cote: it.register ? ` (${it.register})` : '', n: communesDone, all: (d0.communes || []).length, r: regs, t: hm(s0.time?.elapsed || 0)});
        const piste = {title: i18n('Trouvé : {what} à {commune}', {what, commune: c.name}), notes: [it.register ? i18n('Cote : {c}', {c: it.register}) : '', it.note || '', i18n('Battue « {t} »', {t: title0})].filter(Boolean).join('\n'), url: it.url || ''};
        const step = (k, n, label, help, btn, off = '') => `<li class="bp-step${done[k] ? ' is-done' : ''}" data-bp-step="${k}"><span class="bp-step-n">${done[k] ? '✓' : n}</span><div><b>${esc(label)}</b><small class="muted">${esc(off || help)}</small></div>${off ? '' : `<button type="button" class="button small${done[k] ? ' secondary' : ''}" data-bp-go="${k}">${esc(btn)}</button>`}</li>`;
        const body = () => `<p>${esc(i18n('{what} à {commune} : la battue devient une preuve. Chaque étape ouvre la fenêtre habituelle, déjà remplie : tu relis et tu valides.', {what, commune: c.name}))}</p>
            <ol class="bp-steps">
            ${step('piste', 1, i18n('La piste dans l’enquête'), invs.length ? i18n('Enquête « {t} »', {t: invs[0].title}) : '', i18n('Créer la piste…'), invs.length ? '' : i18n('Aucune enquête liée à cette battue.'))}
            ${step('event', 2, i18n('L’événement sur la fiche'), main ? i18n('Sur la fiche de {name}{img}', {name: main.person_name, img: media.length ? ` · ${i18n('{n} images jointes', {n: media.length})}` : ''}) : '', i18n('Créer l’événement…'), main ? '' : i18n('Aucune personne liée à cette battue (✎ Modifier la battue pour en ajouter une).'))}
            ${step('source', 3, i18n('La source'), main ? i18n('Le registre, sa cote et son lien') : '', i18n('Créer la source…'), main ? '' : i18n('Il faut une personne liée.'))}
            ${step('close', 4, i18n('Fermer la battue'), i18n('Avec ce récapitulatif dans ses notes :'), i18n('Fermer la battue'))}
            </ol><textarea class="bp-recap" data-bp-recap rows="3" aria-label="${esc(i18n('Récapitulatif'))}">${esc(recap)}</textarea>`;
        const paint = d => { const box = d.querySelector('[data-bp-body]'), keep = d.querySelector('[data-bp-recap]')?.value; box.innerHTML = body(); if (keep != null) box.querySelector('[data-bp-recap]').value = keep; };
        dlg({eyebrow: '🎯', title: i18n('Trouvé !'), wide: true, body: body(), cls: 'bp-found-dlg',
            buttons: [['back', i18n('↩ Revenir à la battue'), 'secondary'], ['', i18n('Fermer'), '']],
            onClick: async k => { if (k === 'back') backToBattue(bid); },
            onOpen: d => d.addEventListener('click', async e => {
                const g = e.target.closest('[data-bp-go]'); if (!g) return;
                const k = g.dataset.bpGo; g.disabled = true;
                try {
                    if (k === 'piste' && invs.length) {
                        A().openInvestigationItemDialog(invs[0].investigation_id);
                        const f = document.getElementById('investigation-item-form');
                        if (f) { f.elements.kind.value = 'source'; f.elements.title.value = piste.title; f.elements.url.value = piste.url; f.elements.notes.value = piste.notes; if (f.elements.status) f.elements.status.value = 'explored'; }
                        done.piste = await watchDialog('investigation-item-dialog', 'investigation-item-form');
                    }
                    if ((k === 'event' || k === 'source') && main) {
                        const det = await openPerson(Number(main.person_id)); if (!det) throw new Error(i18n('La fiche ne s’ouvre pas.'));
                        if (k === 'event') {
                            const before = Math.max(0, ...(det.events || []).map(x => Number(x.id) || 0));
                            A().openEventDialog(det);
                            const f = document.getElementById('event-form'), tags = TAGS[it.record_type] || [];
                            const type = (S().bootstrap?.eventTypes || []).find(x => tags.includes(x.gedcom_tag) && f.elements.event_type_id.querySelector(`option[value="${x.id}"]`));
                            if (type) { f.elements.event_type_id.value = String(type.id); f.elements.event_type_id.dispatchEvent(new Event('change', {bubbles: true})); }
                            const y = yearsOf(it.period); if (y && y[0] === y[1]) f.elements.date_text.value = String(y[0]);
                            if (f.elements.extra_info) f.elements.extra_info.value = [c.name, it.register ? i18n('cote {c}', {c: it.register}) : ''].filter(Boolean).join(' · ');
                            done.event = await watchDialog('event-dialog', 'event-form');
                            if (done.event) {
                                const ev = await waitFor(() => (S().currentPerson?.events || []).filter(x => Number(x.id) > before).sort((a, b) => b.id - a.id)[0], 8000);
                                eventId = Number(ev?.id || 0);
                                if (eventId && media.length) { const r = await post('found_attach', {item_id: it.id, event_id: eventId}); if (r.link_ids?.length) undoToast(i18n('{n} images jointes à l’événement', {n: r.link_ids.length}), {undo: () => post('links_remove', {ids: r.link_ids})}); }
                            }
                        } else {
                            A().openSourceDialog(Number(main.person_id), null, eventId);
                            const f = document.getElementById('source-form');
                            if (f) { f.elements.title.value = i18n('Registre : {what}, {commune}', {what, commune: c.name}); if (it.url) f.elements.url.value = it.url; if (f.elements.page) f.elements.page.value = it.register || ''; if (f.elements.note) f.elements.note.value = i18n('Trouvé par la battue « {t} »', {t: title0}); }
                            done.source = await watchDialog('source-dialog', 'source-form');
                        }
                    }
                    if (k === 'close') {
                        const recapText = d.querySelector('[data-bp-recap]').value.trim();
                        const r = await post('close', {battue_id: bid, recap: recapText}); done.close = true;
                        undoToast(i18n('Battue fermée'), {undo: async () => { await post('close_undo', {battue_id: bid, ...r.before}); await reload(); }});
                        await reload();
                    }
                } catch (err) { toast(err.message, 'error'); }
                if (d.open) paint(d);
            })});
    }
    function backToBattue(bid) { Object.assign(S(), {enquetesTab: 'battue', currentBattueId: bid, currentInvestigationId: 0}); A().persistUiState?.(); A().setModule?.('enquetes'); }

    /* ═════════ 📱 mode archives (téléphone) ═════════ */
    function mobileMode(startInsee = '') {
        const d0 = detail(); if (!d0 || ro()) return;
        const bid = d0.battue.id, communes = (d0.communes || []).slice();
        const CS = d0.commune_statuses || {}, TT = d0.target_types || {}, ICON = {not_started: '⚪', unfinished: '🟠', done: '🟢', doubt: '🟡', lost: '🕳'};
        let cur = startInsee || (communes.find(c => (c.commune_status || 'not_started') === 'unfinished') || communes[0])?.insee_code || '', last = null, changed = false;
        const c = () => communes.find(x => x.insee_code === cur);
        const html = () => { const cc = c(); if (!cc) return `<p>${esc(i18n('Aucune commune.'))}</p>`; const stt = cc.commune_status || 'not_started';
            return `<div class="bp-m-com"><button type="button" class="bp-m-nav" data-bp-m-prev aria-label="${esc(i18n('Commune précédente'))}">◀</button><select class="bp-m-sel" data-bp-m-com aria-label="${esc(i18n('Commune'))}">${communes.map(x => `<option value="${esc(x.insee_code)}"${x.insee_code === cur ? ' selected' : ''}>${ICON[x.commune_status || 'not_started'] || ''} ${esc(x.name)} · ${esc(i18n('niv. {n}', {n: x.level}))}</option>`).join('')}</select><button type="button" class="bp-m-nav" data-bp-m-next aria-label="${esc(i18n('Commune suivante'))}">▶</button></div>
            <h3 class="bp-m-h">${esc(i18n('État'))}</h3><div class="bp-m-states">${Object.entries(CS).map(([k, l]) => `<button type="button" class="bp-m-big${k === stt ? ' is-on' : ''}" data-bp-m-st="${esc(k)}">${ICON[k] || ''} ${esc(i18n(l))}</button>`).join('')}</div>
            <h3 class="bp-m-h">${esc(i18n('＋ Annotation'))}</h3>
            <label class="bp-m-lab">${esc(i18n('Registre'))}<select name="m_type">${Object.entries(TT).map(([k, l]) => `<option value="${esc(k)}"${k === (last?.record_type || d0.battue.target_type) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <div class="bp-grid2"><label class="bp-m-lab">${esc(i18n('Année ou période'))}<input name="m_period" inputmode="numeric" autocomplete="off" placeholder="1790-1795"></label><label class="bp-m-lab">${esc(i18n('Cote'))}<input name="m_cote" autocomplete="off" value="${esc(last?.register || '')}"></label></div>
            <div class="bp-seen" data-bp-m-seen hidden></div>
            <div class="bp-m-res">${[['not_found', '∅', 'Rien trouvé'], ['found', '🎯', 'Trouvé'], ['doubt_review', '❓', 'Doute'], ['todo', '⏳', 'À chercher']].map(([k, ic, l]) => `<button type="button" class="bp-m-big" data-bp-m-save="${k}">${ic} ${esc(i18n(l))}</button>`).join('')}</div>
            <label class="bp-m-big bp-m-photo${last ? '' : ' is-off'}"><input type="file" accept="image/*" capture="environment" data-bp-m-photo hidden>📷 ${esc(last ? i18n('Photo de la page (annotation {p})', {p: last.period || typeText(last.record_type)}) : i18n('Photo de la page'))}</label>
            <p class="muted bp-m-last" data-bp-m-last>${last ? esc(i18n('✓ Dernière annotation : {w}', {w: `${typeText(last.record_type)} ${last.period || ''}`.trim()})) : esc(i18n('La photo se joint à la dernière annotation enregistrée.'))}</p>`; };
        dlg({eyebrow: '📱', title: i18n('Mode archives'), cls: 'bp-mobile', body: `<div data-bp-m>${html()}</div>`, buttons: [['', i18n('Terminé'), '']],
            onOpen: d => {
                const box = d.querySelector('[data-bp-m]'), redraw = () => { box.innerHTML = html(); };
                d.addEventListener('close', () => { if (changed) reload(); });
                const seen = async () => { const f = d.querySelector('form'); const q = {battue_id: bid, insee_code: cur, record_type: f.m_type.value, period: f.m_period.value, register: f.m_cote.value, except: 0}; const w = d.querySelector('[data-bp-m-seen]'); if (!w || (!q.period && !q.register)) { if (w) w.hidden = true; return; } try { const r = await get('bplus_seen', q); w.hidden = !(r.matches || []).length; w.innerHTML = (r.matches || []).length ? seenHtml(r.matches) : ''; } catch (_) {} };
                let tm = 0; d.addEventListener('input', e => { if (e.target.name === 'm_period' || e.target.name === 'm_cote') { clearTimeout(tm); tm = setTimeout(seen, 300); } });
                d.addEventListener('change', async e => {
                    if (e.target.matches('[data-bp-m-com]')) { cur = e.target.value; last = null; redraw(); }
                    if (e.target.matches('[data-bp-m-photo]')) {
                        const file = e.target.files?.[0]; if (!file) return;
                        try {
                            let target = last;
                            if (!target) { const f = d.querySelector('form'); const r = await write('save_battue_search_item', {battue_id: bid, insee_code: cur, record_type: f.m_type.value, period: f.m_period.value.trim(), register: f.m_cote.value.trim(), status: 'todo'}); target = last = {id: Number(r.id), record_type: f.m_type.value, period: f.m_period.value.trim(), register: f.m_cote.value.trim()}; }
                            const imp = A().importMediaFile || window.LCNDA_PICKER?.importMediaFile; if (!imp) throw new Error(i18n('L’import des images n’est pas disponible.'));
                            const m = await imp(file, ['image']);
                            const r = await post('item_media', {item_id: target.id, media_id: m.id}); changed = true;
                            undoToast(i18n('📷 Photo jointe à l’annotation'), {undo: () => post('links_remove', {ids: [r.link_id]})});
                        } catch (err) { toast(err.message, 'error'); }
                        e.target.value = '';
                    }
                });
                d.addEventListener('click', async e => {
                    const b = e.target.closest('button'); if (!b || !box.contains(b)) return;
                    const i = communes.findIndex(x => x.insee_code === cur);
                    if (b.matches('[data-bp-m-prev]') && i > 0) { cur = communes[i - 1].insee_code; last = null; redraw(); }
                    if (b.matches('[data-bp-m-next]') && i < communes.length - 1) { cur = communes[i + 1].insee_code; last = null; redraw(); }
                    if (b.matches('[data-bp-m-st]')) {
                        const cc = c(), was = cc.commune_status || 'not_started', to = b.dataset.bpMSt; if (was === to) return;
                        try { await write('save_battue_commune_status', {battue_id: bid, insee_code: cur, status: to}); cc.commune_status = to; changed = true; redraw();
                            undoToast(i18n('{c} : {s}', {c: cc.name, s: i18n(CS[to] || to)}), {undo: async () => { await write('save_battue_commune_status', {battue_id: bid, insee_code: cc.insee_code, status: was}); cc.commune_status = was; if (d.open) redraw(); }});
                            if (to === 'lost') lostDialog(cur);
                        } catch (err) { toast(err.message, 'error'); }
                    }
                    if (b.matches('[data-bp-m-save]')) {
                        const f = d.querySelector('form'), body = {battue_id: bid, insee_code: cur, record_type: f.m_type.value, period: f.m_period.value.trim(), register: f.m_cote.value.trim(), status: b.dataset.bpMSave};
                        if (!body.period && !body.register) { toast(i18n('Note au moins l’année ou la cote.'), 'error'); f.m_period.focus(); return; }
                        b.disabled = true;
                        try { const r = await write('save_battue_search_item', body); last = {id: Number(r.id), ...body}; changed = true;
                            const cc = c(); if ((cc.commune_status || 'not_started') === 'not_started') { await write('save_battue_commune_status', {battue_id: bid, insee_code: cur, status: 'unfinished'}); cc.commune_status = 'unfinished'; }
                            redraw(); undoToast(i18n('Annotation enregistrée'), {undo: async () => { await write('delete_battue_search_item', {id: last.id}); last = null; if (d.open) redraw(); }});
                        } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; }
                    }
                });
            }});
    }

    /* ═════════ 🏛 préparer la visite aux archives ═════════ */
    async function visitDialog() {
        const d0 = detail(); if (!d0) return;
        const bid = d0.battue.id; let r; try { r = await get('bplus_visit', {battue_id: bid}); } catch (e) { return toast(e.message, 'error'); }
        const can = !ro() && !!ext.visitPrepare;
        const line = it => `<li><b>${esc(it.cote || i18n('cote à trouver'))}</b> · ${esc(it.commune)} · ${esc(i18n(it.type))}${it.period ? ` · ${esc(it.period)}` : ''}${it.url ? ` · ${UI().extLink ? UI().extLink(A().safeUrl ? A().safeUrl(it.url) : it.url, i18n('en ligne'), {cls: 'table-link'}) : ''}` : ''}</li>`;
        const body = `<p>${esc(i18n('Les registres de la battue qui restent à voir, rangés par dépôt et par cote. Ce qui est déjà en ligne est mis à part : à regarder de chez soi.'))}</p>
            ${r.groups.length ? r.groups.map((g, i) => `<section class="bp-visit"><h3>🏛 ${esc(g.depot)} <small class="muted">${esc(i18n('{n} registres', {n: g.items.length}))}${g.items.some(x => x.guessed) ? ` · ${esc(i18n('dépôt deviné d’après la commune'))}` : ''}</small></h3><ul>${g.items.map(line).join('')}</ul>
                ${can ? `<button type="button" class="button small" data-bp-visit-go="${i}">🗄 ${esc(i18n('Préparer la visite à ce dépôt'))}</button>` : ''}</section>`).join('') : `<p class="muted">${esc(i18n('Rien à voir sur place : aucune annotation « À chercher » ou « pas en ligne ».'))}</p>`}
            ${r.online.length ? `<details class="bp-visit-online"><summary>💻 ${esc(i18n('Déjà en ligne ({n})', {n: r.online.length}))}</summary><ul>${r.online.map(line).join('')}</ul></details>` : ''}
            ${can ? pc(i18n('la visite garde la battue comme source et part sur le téléphone'), i18n('les cotes manquantes sont à trouver avant d’y aller')) : ''}`;
        dlg({title: `🏛 ${i18n('Préparer la visite aux archives')}`, wide: true, body, buttons: [['print', i18n('🖨 Imprimer la liste'), 'secondary'], ['', i18n('Fermer'), '']],
            onClick: k => { if (k === 'print') { UI().openPrintDialog?.({title: d0.battue.title, key: 'bp-visite', html: `<section data-k-page><h2>${esc(d0.battue.title)}</h2>${r.groups.map(g => `<h3>${esc(g.depot)}</h3><ul>${g.items.map(line).join('')}</ul>`).join('')}</section>`}); return false; } },
            onOpen: d => d.addEventListener('click', e => {
                const b = e.target.closest('[data-bp-visit-go]'); if (!b) return;
                const g = r.groups[Number(b.dataset.bpVisitGo)]; d.close();
                const before = S().archiveVisitFocus;
                ext.visitPrepare({archive: {label: g.depot, department: (g.items[0]?.insee_code || '').slice(0, 2)}, kinds: {battue: ['🔦', i18n('Battue')]}, years: it => it.period || '',
                    items: g.items.map(it => ({kind: 'battue', what: it.type, name: `${i18n(it.type)} · ${it.commune}`, place: it.commune, period: it.period, where: [{series: it.cote, detail: it.period}]}))});
                // la visite créée (Listes → Visites d'archives) : la battue y est reliée
                waitFor(() => { const v = S().archiveVisitFocus; return v && v !== before ? v : null; }, 600000).then(vid => { if (vid) write('save_archive_visit_links', {visit_id: vid, battue_ids: [bid], investigation_ids: [], label_ids: []}).catch(() => {}); });
            })});
    }

    /* ═════════ 🗺 la carte des communes en image (annonce) ═════════ */
    const FILL = {not_started: '#ffffff', unfinished: '#f0a050', done: '#3fa35f', doubt: '#e6c84a', lost: '#8a8f98'};
    function mapSvg(title) {
        const cs = detail()?.communes || [], W = 1000, H = 700, top = 70, bottom = 90;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        cs.forEach(c => { x0 = Math.min(x0, +c.min_lon); y0 = Math.min(y0, +c.min_lat); x1 = Math.max(x1, +c.max_lon); y1 = Math.max(y1, +c.max_lat); });
        if (!isFinite(x0)) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
        const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180), sx = (W - 40) / Math.max(1e-6, (x1 - x0) * k), sy = (H - top - bottom) / Math.max(1e-6, y1 - y0), s = Math.min(sx, sy);
        const ox = (W - (x1 - x0) * k * s) / 2, oy = top + (H - top - bottom - (y1 - y0) * s) / 2;
        const pt = p => `${(ox + (p[0] - x0) * k * s).toFixed(1)} ${(oy + (y1 - p[1]) * s).toFixed(1)}`;
        const rings = g => (!g ? [] : g.type === 'Polygon' ? [g.coordinates?.[0]] : g.type === 'MultiPolygon' ? (g.coordinates || []).map(p => p?.[0]) : []).filter(r => Array.isArray(r) && r.length > 2);
        const paths = cs.map(c => rings(c.geometry).map(r => `<path d="M${r.map(pt).join(' L')} Z" fill="${FILL[c.commune_status || 'not_started'] || '#fff'}" stroke="#222" stroke-width="1"/>`).join('')).join('');
        const legend = Object.entries(FILL).map(([kk, col], i) => `<rect x="${20 + i * 195}" y="${H - 50}" width="22" height="22" fill="${col}" stroke="#222"/><text x="${50 + i * 195}" y="${H - 33}" font-size="17" font-family="Arial" fill="#111">${esc(i18n((detail()?.commune_statuses || {})[kk] || kk))}</text>`).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fffdf7"/><text x="20" y="42" font-size="26" font-weight="bold" font-family="Arial" fill="#111">${esc(title)}</text>${paths}${legend}</svg>`;
    }
    function svgToCanvas(svg) {
        return new Promise((res, rej) => { const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'); cv.width = img.naturalWidth || 1000; cv.height = img.naturalHeight || 700; cv.getContext('2d').drawImage(img, 0, 0); res(cv); }; img.onerror = () => rej(new Error(i18n('L’image de la carte n’a pas pu être faite.'))); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    }
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000); };
    const fileName = s => (A().safeExportFilename ? A().safeExportFilename(s, 'battue') : fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'battue');

    /* ═════════ 📣 annonce ═════════ */
    async function annonceDialog() {
        const d0 = detail(); if (!d0 || ro()) return;
        let p; try { p = await get('bplus_annonce', {battue_id: d0.battue.id}); } catch (e) { return toast(e.message, 'error'); }
        const core = ext.annonce?.core || null;
        const byLevel = {}; (p.done || []).forEach(x => { const c = commune(x.insee_code); const l = c ? Number(c.level) : 0; (byLevel[l] = byLevel[l] || []).push(x.name + (x.status === 'lost' ? ` (${i18n('registres perdus')})` : x.status === 'doubt' ? ' (?)' : '')); });
        const known = Object.keys(byLevel).sort((a, b) => a - b).map(l => i18n('Niveau {l} : {list}', {l, list: byLevel[l].join(', ')})).join('\n');
        const draft = {title: p.title, text: i18n('Je cherche : {what}, autour de {start}. J’ai déjà parcouru {r} registres ; voici les communes faites, pour que personne ne les refasse.', {what: p.target, start: p.start, r: p.registers}), known, sought: i18n('Un acte dans une commune voisine, ou un indice (mention marginale, témoin, parrain).'), reply: ''};
        const scrub = s => { let t = String(s || ''); (p.hidden_names || []).forEach(n => { t = core?.scrubText ? core.scrubText(t, [n], i18n('une personne de la famille')) : t; }); return t; };
        const view = f => ({title: scrub(f.a_title.value), text: scrub(f.a_text.value), known: f.a_known.value.split('\n').map(x => scrub(x.trim())).filter(Boolean), sought: f.a_sought.value.split('\n').map(x => scrub(x.trim())).filter(Boolean), reply: scrub(f.a_reply.value)});
        const fmtOut = (v, k) => (core?.fmt?.[k] ? core.fmt[k](v) : [v.title, '', v.text, '', ...v.known, '', ...v.sought, v.reply ? `\n${v.reply}` : ''].join('\n').trim());
        let cv = null, fmtK = 'text', warned = false;
        dlg({eyebrow: '📣', title: i18n('Préparer une annonce'), wide: true, cls: 'bp-ann',
            body: `<p class="bp-never">⛔ ${esc(i18n('L’app ne publie nulle part : tu copies le texte et tu télécharges la carte, puis tu postes toi-même (forum, groupe d’entraide).'))}</p>
                <label>${esc(i18n('Titre'))}<input name="a_title" value="${esc(draft.title)}"></label>
                <label>${esc(i18n('Texte'))}<textarea name="a_text" rows="3">${esc(draft.text)}</textarea></label>
                <label>${esc(i18n('Communes déjà faites'))}<textarea name="a_known" rows="4">${esc(draft.known)}</textarea></label>
                <label>${esc(i18n('Ce que l’on cherche'))}<textarea name="a_sought" rows="2">${esc(draft.sought)}</textarea></label>
                <label>${esc(i18n('Comment te répondre'))}<input name="a_reply" placeholder="${esc(i18n('Ex. message privé sur le forum'))}"></label>
                <div class="segmented bp-fmt" role="group" aria-label="${esc(i18n('Format'))}">${[['text', 'Texte simple'], ['md', 'Markdown'], ['bb', 'BBCode']].map(([k, l]) => `<button type="button" data-bp-fmt="${k}" class="${k === 'text' ? 'is-active' : ''}" aria-pressed="${k === 'text'}">${esc(i18n(l))}</button>`).join('')}</div>
                <textarea class="bp-ann-out" data-bp-out rows="8" readonly aria-label="${esc(i18n('Texte à coller'))}"></textarea>
                <div class="bp-warn" data-bp-warn hidden></div>
                <div class="bp-row"><button type="button" class="button" data-bp-copy>📋 ${esc(i18n('Copier'))}</button></div>
                <h3>🗺 ${esc(i18n('La carte des communes faites'))}</h3><div class="bp-ann-map"><canvas data-bp-cv width="1000" height="700" role="img" aria-label="${esc(i18n('Carte des communes faites'))}"></canvas></div>
                <div class="bp-row"><button type="button" class="button" data-bp-png>⤓ ${esc(i18n('Télécharger la carte (PNG)'))}</button><button type="button" class="button secondary" data-bp-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>`,
            buttons: [['', i18n('Fermer'), '']],
            onOpen: d => {
                const f = d.querySelector('form'), out = d.querySelector('[data-bp-out]'), warn = d.querySelector('[data-bp-warn]');
                const render = () => {
                    const v = view(f); out.value = fmtOut(v, fmtK); warned = false;
                    const sc = core?.scan ? core.scan(out.value) : {}, hits = [...(sc.phone || []), ...(sc.email || []), ...(sc.addr || [])];
                    warn.hidden = !hits.length; warn.innerHTML = hits.length ? `⚠️ ${esc(i18n('Le texte contient un téléphone, un courriel ou une adresse : {list}. Vérifie avant de le poster.', {list: hits.slice(0, 4).join(' · ')}))}` : '';
                };
                d.addEventListener('input', render); render();
                d.querySelectorAll('[data-bp-fmt]').forEach(b => b.addEventListener('click', () => { fmtK = b.dataset.bpFmt; d.querySelectorAll('[data-bp-fmt]').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }); render(); }));
                d.querySelector('[data-bp-copy]').addEventListener('click', async () => {
                    if (!warn.hidden && !warned) { warned = true; toast(i18n('Relis l’avertissement, puis clique encore pour copier.'), 'error'); return; }
                    try { await navigator.clipboard.writeText(out.value); toast(i18n('Texte copié : colle-le où tu veux le poster.')); } catch (_) { out.select(); toast(i18n('Sélectionné : copie-le avec Ctrl+C.')); }
                });
                const title = () => scrub(f.a_title.value) || d0.battue.title;
                svgToCanvas(mapSvg(title())).then(c2 => { cv = c2; d.querySelector('[data-bp-cv]').getContext('2d').drawImage(c2, 0, 0); }).catch(e => toast(e.message, 'error'));
                d.querySelector('[data-bp-png]').addEventListener('click', async () => { const c2 = await svgToCanvas(mapSvg(title())); c2.toBlob(b => b && download(b, `${fileName(title())}-carte.png`), 'image/png'); });
                d.querySelector('[data-bp-layout]').addEventListener('click', async () => { const c2 = await svgToCanvas(mapSvg(title())); ext.v2bToLayout?.image ? ext.v2bToLayout.image({src: c2.toDataURL('image/png'), title: title(), caption: i18n('Communes déjà faites'), w: c2.width, h: c2.height}) : toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); });
            }});
    }

    /* ═════════ 🤝 partager des communes (colis) ═════════ */
    function sideOf(c, start) {
        const dx = (Number(c.centroid_lon) - Number(start.centroid_lon)) * Math.cos(Number(start.centroid_lat) * Math.PI / 180), dy = Number(c.centroid_lat) - Number(start.centroid_lat);
        if (!isFinite(dx) || !isFinite(dy) || (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9)) return '';
        return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : (dy > 0 ? 'N' : 'S');
    }
    function shareDialog() {
        const d0 = detail(); if (!d0 || ro()) return;
        if (!ext.colis?.add) return toast(i18n('Les colis ne sont pas prêts.'), 'error');
        const cs = d0.communes || [], start = cs.find(c => c.insee_code === d0.battue.start_insee_code) || {centroid_lat: d0.battue.centroid_lat, centroid_lon: d0.battue.centroid_lon};
        const levels = [...new Set(cs.map(c => Number(c.level)))].sort((a, b) => a - b), picked = new Set();
        const SIDES = [['N', 'Nord'], ['E', 'Est'], ['S', 'Sud'], ['W', 'Ouest']];
        dlg({eyebrow: '🤝', title: i18n('Partager des communes avec un cousin'), wide: true,
            body: `<p>${esc(i18n('Choisis des communes : elles partent dans un colis, avec leurs annotations et leurs états. Il les complète et te renvoie un colis ; à l’ouverture, ses annotations s’ajoutent aux tiennes sans rien écraser.'))}</p>
                ${pc(i18n('on va plus vite à plusieurs'), i18n('il faut fusionner au retour'))}
                <p class="bp-pk-lab">${esc(i18n('Par niveau'))}</p><div class="bp-chips">${levels.map(l => `<button type="button" class="bp-chip" data-bp-lvl="${l}">${esc(i18n('Niveau {n}', {n: l}))} <small>${cs.filter(c => Number(c.level) === l).length}</small></button>`).join('')}</div>
                <p class="bp-pk-lab">${esc(i18n('Par côté (depuis la commune de départ)'))}</p><div class="bp-chips">${SIDES.map(([k, l]) => `<button type="button" class="bp-chip" data-bp-side="${k}">${esc(i18n(l))}</button>`).join('')}<button type="button" class="bp-chip" data-bp-none>${esc(i18n('Tout décocher'))}</button></div>
                <details class="bp-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary><label class="checkbox-line"><input type="checkbox" data-bp-only-todo> ${esc(i18n('Seulement les communes pas commencées'))}</label>${pc(i18n('il ne refait pas ce que tu as fait'), i18n('il ne voit pas tes notes sur les autres'))}</details>
                <p class="bp-pk-lab">${esc(i18n('La liste'))} <b data-bp-count></b></p><div class="bp-clist">${cs.map(c => `<label class="checkbox-line"><input type="checkbox" data-bp-c="${esc(c.insee_code)}"> ${esc(c.name)} <small class="muted">${esc(i18n('niv. {n}', {n: c.level}))} · ${esc(i18n((d0.commune_statuses || {})[c.commune_status || 'not_started'] || ''))}</small></label>`).join('')}</div>
                <p class="muted">🛡 ${esc(i18n('Aucune donnée de personne vivante : ni les personnes liées, ni leurs noms (remplacés), ni leurs photos.'))}</p>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['go', i18n('📦 Préparer le colis'), '']],
            onOpen: d => {
                const only = () => d.querySelector('[data-bp-only-todo]').checked;
                const sync = () => { d.querySelectorAll('[data-bp-c]').forEach(x => { x.checked = picked.has(x.dataset.bpC); }); d.querySelector('[data-bp-count]').textContent = i18n('({n} choisies)', {n: picked.size}); };
                const add = list => { list.filter(c => !only() || (c.commune_status || 'not_started') === 'not_started').forEach(c => picked.add(c.insee_code)); sync(); };
                d.addEventListener('click', e => {
                    const b = e.target.closest('button'); if (!b) return;
                    if (b.dataset.bpLvl != null) add(cs.filter(c => Number(c.level) === Number(b.dataset.bpLvl)));
                    if (b.dataset.bpSide) add(cs.filter(c => sideOf(c, start) === b.dataset.bpSide));
                    if (b.matches('[data-bp-none]')) { picked.clear(); sync(); }
                });
                d.addEventListener('change', e => { const x = e.target.closest('[data-bp-c]'); if (x) { x.checked ? picked.add(x.dataset.bpC) : picked.delete(x.dataset.bpC); sync(); } });
                sync();
            },
            onClick: async k => {
                if (k !== 'go') return;
                if (!picked.size) { toast(i18n('Choisis au moins une commune.'), 'error'); return false; }
                const codes = [...picked];
                ext.colis.add('battue', `${d0.battue.id}~${codes.join('.')}`, {title: i18n('{t} ({n} communes)', {t: d0.battue.title, n: codes.length})});
            }});
    }
    /** à l'ouverture d'un colis : l'aperçu des différences, puis la fusion (rien n'est écrasé ; ↶ par le colis) */
    function mergeFlow(data, ctx) {
        return new Promise(async (resolve, reject) => {
            let plan; try { plan = await post('merge_preview', {data, map: ctx.map || {}, from: ctx.from || ''}); } catch (e) { reject(e); return; }
            const CS = {not_started: 'Pas commencé', unfinished: 'Pas terminé', done: 'Terminé', doubt: 'Exploré avec doute', lost: 'Registres perdus (lacune)'};
            const w = k => i18n(CS[k] || k);
            let settled = false;
            const d = dlg({eyebrow: '📦 🔦', title: i18n('Communes reçues : l’aperçu'), wide: true,
                body: `<p>${plan.target ? esc(i18n('Elles s’ajoutent à ta battue « {t} ». Rien de ce que tu as noté n’est écrasé.', {t: plan.target.title})) : esc(i18n('Tu n’as pas cette battue : une nouvelle battue sera créée.'))}</p>
                    <ul class="bp-merge-sum"><li>${esc(i18n('{n} annotations nouvelles', {n: plan.new_count || 0}))}</li><li>${esc(i18n('{n} déjà là (pas reprises)', {n: plan.same_items || 0}))}</li><li>${esc(i18n('{n} états de commune ajoutés', {n: (plan.states || []).length}))}</li><li>${esc(i18n('{n} années cochées, {l} registres perdus, {h} homonymes', {n: plan.years || 0, l: plan.lost || 0, h: plan.homonyms || 0}))}</li></ul>
                    ${(plan.conflicts || []).length ? `<h3>⚖️ ${esc(i18n('Différences (on garde le tien)'))}</h3><ul>${plan.conflicts.map(x => `<li><b>${esc(x.commune)}</b> : ${esc(i18n('ici « {a} », reçu « {b} »', {a: w(x.here), b: w(x.there)}))}</li>`).join('')}</ul>` : ''}
                    ${(plan.states || []).length ? `<details><summary>${esc(i18n('États ajoutés'))}</summary><ul>${plan.states.map(x => `<li>${esc(x.commune)} : ${esc(w(x.to))}</li>`).join('')}</ul></details>` : ''}
                    ${(plan.new_items || []).length ? `<details open><summary>${esc(i18n('Annotations nouvelles'))}</summary><ul>${plan.new_items.slice(0, 80).map(x => `<li>${esc(x.commune)} · ${esc(i18n(x.type))}${x.period ? ` ${esc(x.period)}` : ''}${x.register ? ` · ${esc(x.register)}` : ''} · ${esc(i18n(x.status))}</li>`).join('')}</ul></details>` : ''}
                    ${(plan.unknown || []).length ? `<p class="bp-warn">⚠️ ${esc(i18n('Communes inconnues ici (pays à ajouter ?) : {list}', {list: plan.unknown.slice(0, 10).join(', ')}))}</p>` : ''}`,
                buttons: [['skip', i18n('Ne pas fusionner'), 'secondary'], ['go', i18n('Fusionner'), '']],
                onClick: async k => {
                    if (k === 'skip') { settled = true; resolve({ref: ''}); return; }
                    const r = await post('merge', {data, map: ctx.map || {}, from: ctx.from || ''});
                    settled = true; resolve({ref: r.battue_id, undo: () => post('merge_undo', {battue_id: r.battue_id, undo: r.undo})});
                }});
            d.addEventListener('close', () => { if (!settled) resolve({ref: ''}); });
        });
    }
    function installColis() {
        const C = ext.colis; if (!C?.register) return false;
        C.register({type: 'battue', icon: '🔦', label: 'Battues (communes partagées)', words: 'battue communes registres cousin partager',
            list: async () => ((await get('battues', {status: 'all'})).battues || []).map(b => ({id: String(b.id), title: b.title, sub: b.start_name || ''})),
            async exportItem(id) {
                const [bid, codes = ''] = String(id).split('~');
                return get('bplus_colis_export', {battue_id: Number(bid), communes: codes ? codes.split('.').join(',') : '*'});
            },
            importItem: (data, ctx) => mergeFlow(data, ctx)});
        return true;
    }
    if (!installColis()) document.addEventListener('DOMContentLoaded', () => { if (!installColis()) setTimeout(installColis, 800); }, {once: true});

    /* ═════════ où se poser ═════════ */
    let pending = 0;
    function decorate() {
        pending = 0;
        hookSearchForm();
        if (S().module !== 'enquetes') return;
        const page = document.querySelector('#workspace .battue-detail'); if (page) decorateBattue(page);
    }
    const later = () => { if (!pending) pending = requestAnimationFrame(decorate); };
    function start() {
        const w = document.getElementById('workspace'); if (!w) return setTimeout(start, 300);
        new MutationObserver(later).observe(w, {childList: true, subtree: true});
        w.addEventListener('click', onPageClick);
        document.addEventListener('change', onStatusChange);
        later();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    ext.battuePlus = {yearMap, gridRange, forecastText, mobileMode, visitDialog, annonceDialog, shareDialog, homonymsDialog, foundWizard, mergeFlow, mapSvg, _state: () => PS};
})();
