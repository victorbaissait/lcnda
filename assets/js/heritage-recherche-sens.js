/* LCNDA — 🧠 Chercher par le sens (maquette docs/design/ce-qui-manque.html, « Chercher et voir » ; serveur : lib/recherche_sens.php).
 * Dans Recherche → Tout chercher, une case « 🧠 Par le sens » à côté des autres : désactivée, avec une phrase claire, si Ollama ou le
 * petit modèle manque. Cochée, chaque recherche montre aussi, dans un cadre à part, les notes et les transcriptions qui VEULENT DIRE la
 * même chose (« mort à la guerre » trouve « tombé au champ d'honneur »), avec leur proximité en %. Tout reste sur l'ordinateur.
 * « 🧠 Régler » : le modèle (BGE-M3, MIT, conseillé pour le français ; ⚙️ Réglages avancés ▸ : Nomic Embed Text, Apache-2.0, plus
 * léger, surtout l'anglais), « ⤓ Le télécharger » (seulement sur demande, par Ollama), « ↻ Mettre à jour l'index » et
 * « 🗑 Vider l'index » (↶ Annuler). Tant que la page est ouverte et la case cochée, l'index se complète tout seul, doucement
 * (petits paquets espacés). Branché par app-tout-chercher.js : LCNDA_EXT.sensSearch.optHtml() et .bind(root, getQ).
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body = {}) => api(action, {}, {method: 'POST', body});
    const toast = (m, k) => A().toast?.(m, k);
    const notice = (k, t) => (UI().notice ? UI().notice(k, t) : `<p>${esc(t)}</p>`);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const pc = (plus, minus) => `<span class="tm-pc"><span class="tm-plus">✓ ${esc(plus)}</span> · <span class="tm-minus">✗ ${esc(minus)}</span></span>`;
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    let status = null, on = false, bg = null, root = null, lastQ = '';
    const loadStatus = async (force = false) => {
        if (status && !force) return status;
        try { status = await api('sens_status'); } catch (e) { status = {ready: false, reason: e.message, models: [], total: 0, indexed: 0, left: 0}; }
        return status;
    };

    const optHtml = () => kiosk() ? '' : `<span class="sens-opt" data-sens-opt><label title="${esc(T('Trouve ce qui veut dire la même chose, même avec d’autres mots, dans les notes et les transcriptions.'))}"><input type="checkbox" data-sens-on disabled> ${esc(T('🧠 Par le sens'))}</label>
        <button type="button" class="link-button" data-sens-setup>${esc(T('🧠 Régler'))}</button><span class="sens-why muted" data-sens-why aria-live="polite"></span></span>`;

    function paintOpt() {
        if (!root) return;
        const box = root.querySelector('[data-sens-opt]'); if (!box) return;
        const cb = box.querySelector('[data-sens-on]'), why = box.querySelector('[data-sens-why]');
        cb.disabled = !status?.ready; cb.checked = on && !!status?.ready;
        why.textContent = !status ? '' : !status.ready ? status.reason : status.left > 0 ? T('index : {a} / {b} morceaux', {a: status.indexed, b: status.total}) : '';
    }

    /* l'index se complète tout seul, doucement, tant que la case est cochée et la page ouverte */
    async function background() {
        if (bg) return; bg = true;
        try {
            while (on && status?.ready && status.left > 0 && root?.isConnected && !document.hidden) {
                const r = await post('sens_index_step', {model: status.model, batch: 8});
                status = {...status, left: r.left, indexed: r.total - r.left, total: r.total}; paintOpt();
                if (!r.done) break;
                await sleep(1500);
            }
        } catch (e) { const w = root?.querySelector('[data-sens-why]'); if (w) w.textContent = e.message; }
        finally { bg = null; }
    }

    async function search(q) {
        const box = root?.querySelector('[data-sens-res]'); if (!box) return;
        q = String(q || '').trim(); lastQ = q;
        if (!on || !q) { box.hidden = true; box.innerHTML = ''; return; }
        box.hidden = false;
        box.innerHTML = `<h3>🧠 ${esc(T('Par le sens'))}</h3>${UI().spinner ? UI().spinner(T('Recherche par le sens…')) : esc(T('Recherche par le sens…'))}`;
        try {
            const r = await api('sens_search', {q, limit: 20});
            if (q !== lastQ) return;
            const items = r.results || [];
            box.innerHTML = `<h3>🧠 ${esc(T('Par le sens'))} <small class="muted">${esc(T('{n} textes proches', {n: items.length}))}</small></h3>
                ${status?.left ? `<p class="ui-hint">${esc(T('L’index n’est pas complet ({a} / {b}) : des textes peuvent manquer.', {a: status.indexed, b: status.total}))}</p>` : ''}
                ${items.length ? `<ul class="sens-list">${items.map((it, i) => `<li><button type="button" class="link-button" data-sens-open="${i}">${it.kind === 'note' ? '🗒' : '📜'} <b>${esc(it.title || (it.kind === 'note' ? T('Note') : T('Transcription')))}</b></button>
                    <span class="sens-score" title="${esc(T('Proximité de sens'))}">${Math.round(it.score * 100)} %</span><p>${esc(String(it.snippet || '').slice(0, 220))}${String(it.snippet || '').length > 220 ? '…' : ''}</p></li>`).join('')}</ul>`
                : `<p class="empty-line">🧠 ${esc(T('Rien de proche dans les notes et les transcriptions.'))}</p>`}`;
            box.querySelectorAll('[data-sens-open]').forEach(b => b.addEventListener('click', () => openIt(items[Number(b.dataset.sensOpen)])));
        } catch (e) { box.innerHTML = `<h3>🧠 ${esc(T('Par le sens'))}</h3>${notice('warn', e.message)}`; }
    }
    function openIt(it) {
        const o = ext.toutChercher?.openItem; if (!it || !o) return;
        if (it.kind === 'transcription') return o({k: 'act', id: it.id});
        if (it.entity_type === 'person' && it.entity_id) return o({k: 'person', id: it.entity_id});
        if (it.entity_type === 'investigation' && it.entity_id) return o({k: 'investigation', id: it.entity_id});
        if (it.entity_type === 'source') return o({k: 'source', id: it.entity_id});
        toast(T('Cette note n’est rattachée à aucune fiche.'));
    }

    function bind(r, getQ) {
        root = r; if (kiosk()) return;
        const top = r.querySelector('.tc-top');
        if (top && !r.querySelector('[data-sens-res]')) { const d = document.createElement('div'); d.className = 'tc-box sens-res'; d.dataset.sensRes = ''; d.hidden = true; top.after(d); }
        r.querySelector('[data-tc-form]')?.addEventListener('submit', () => { if (on) search(getQ()); });
        r.addEventListener('change', e => { if (e.target.matches('[data-sens-on]')) { on = e.target.checked; paintOpt(); if (on) { search(getQ()); background(); } else search(''); } });
        r.addEventListener('click', e => { if (e.target.closest('[data-sens-setup]')) { e.preventDefault(); openSetup(); } });
        loadStatus().then(() => { paintOpt(); if (on && lastQ) search(lastQ); });
    }

    /* ═══════════ 🧠 Régler : le modèle, son téléchargement, l'index ═══════════ */
    async function openSetup() {
        await loadStatus(true);
        const st = status, m0 = st.models?.find(m => m.recommended) || st.models?.[0];
        const mRow = m => `<label class="sens-model"><input type="radio" name="sens-model" value="${esc(m.tag)}"${(st.model || m0?.tag) === m.tag ? ' checked' : ''}> <span><b>${esc(m.label)}</b> <small class="muted">${esc(m.tag)} · ${esc(m.license)} · ${esc(m.by)} · ${esc(m.size)}</small>${m.present ? ` <span class="ui-badge is-green">${esc(T('téléchargé'))}</span>` : ''}<br>
            ${m.tag === 'bge-m3' ? pc(T('comprend bien le français et 100 autres langues'), T('1,2 Go à télécharger une fois')) : pc(T('léger, rapide'), T('fait surtout pour l’anglais : moins bon en français'))}</span></label>`;
        const body = `<div class="sens-setup">${st.ready ? notice('ok', T('Prêt : {m}.', {m: st.model})) : notice('info', st.reason)}
            <p>${esc(T('Un petit modèle « de sens », libre, tourne sur ton ordinateur avec Ollama. Il ne lit que les notes et les transcriptions ; rien ne sort de l’ordinateur, sauf son téléchargement (une fois, quand tu le demandes).'))}</p>
            ${m0 ? mRow(m0) : ''}
            <details class="tm-adv"${st.model && st.model !== m0?.tag ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary>${(st.models || []).filter(m => m !== m0).map(mRow).join('')}
                <div class="page-actions"><button type="button" class="button small secondary danger" data-sens-clear>🗑 ${esc(T('Vider l’index'))}</button></div></details>
            <div class="page-actions"><button type="button" class="button" data-sens-pull${st.running ? '' : ' disabled'}>⤓ ${esc(T('Le télécharger'))}</button>
                <button type="button" class="button secondary" data-sens-index${st.ready ? '' : ' disabled'}>↻ ${esc(T('Mettre à jour l’index'))}</button></div>
            <p class="sens-prog" data-sens-prog aria-live="polite">${st.total ? esc(T('Index : {a} / {b} morceaux de texte.', {a: st.indexed, b: st.total})) : esc(T('Aucune note ni transcription à indexer pour l’instant.'))}</p></div>`;
        const onOpen = dl => {
            const prog = dl.querySelector('[data-sens-prog]');
            const model = () => dl.querySelector('[name=sens-model]:checked')?.value || '';
            dl.addEventListener('click', async e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.matches('[data-sens-pull]')) {
                    b.disabled = true;
                    try {
                        const {id} = await post('sens_pull_start', {model: model()});
                        post('sens_pull_run', {id}).catch(() => {}); // dure le temps du téléchargement : on lit l'avancement à côté
                        for (;;) {
                            await sleep(1200); if (!dl.isConnected) return;
                            const j = await api('sens_pull_job', {id});
                            prog.textContent = j.total ? T('Téléchargement : {p} %', {p: Math.round(100 * j.completed / j.total)}) : T('Téléchargement…');
                            if (j.state === 'done') { prog.textContent = T('✓ Modèle téléchargé.'); break; }
                            if (j.state === 'error') throw new Error(j.error || T('Le téléchargement du modèle n’a pas abouti.'));
                        }
                        await loadStatus(true); paintOpt(); dl.querySelector('[data-sens-index]').disabled = !status.ready;
                    } catch (err) { prog.textContent = err.message; } finally { b.disabled = false; }
                }
                if (b.matches('[data-sens-index]')) {
                    b.disabled = true;
                    try {
                        for (;;) {
                            const r = await post('sens_index_step', {model: model(), batch: 16});
                            prog.textContent = T('Index : {a} / {b} morceaux de texte.', {a: r.total - r.left, b: r.total});
                            if (!r.left || !r.done || !dl.isConnected) break;
                        }
                        await loadStatus(true); paintOpt();
                    } catch (err) { prog.textContent = err.message; } finally { b.disabled = false; }
                }
                if (b.matches('[data-sens-clear]')) {
                    let undone = false; // « ↶ Annuler » : l'index n'est vidé qu'après le message
                    const timer = setTimeout(async () => { if (undone) return; try { await post('sens_index_clear', {}); await loadStatus(true); paintOpt(); } catch (err) { toast(err.message, 'error'); } }, 8000);
                    (A().undoToast || toast)(T('🗑 L’index sera vidé (il se refait avec « ↻ Mettre à jour l’index »).'), {icon: '🧠', undo: () => { undone = true; clearTimeout(timer); }});
                    prog.textContent = T('L’index sera vidé dans quelques secondes.');
                }
            });
        };
        ext.openDialog?.({eyebrow: T('RECHERCHE'), title: `🧠 ${T('Chercher par le sens')}`, body, submitLabel: 'Fermer', onOpen, onSubmit: () => true});
    }

    ext.sensSearch = {optHtml, bind, openSetup, search: q => search(q), status: () => status};
})();
