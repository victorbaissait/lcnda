/**
 * 📚 Recueil ↔ 📑 Dépouillements, la suite (serveur : lib/recueil_depouillement2.php ; style : assets/css/recueil-depouillement.css).
 * Une page de recueil sans numéro imprimé se nomme par son repère ou « vue N » (sa place) : jamais un numéro inventé.
 *  22 📦 un dépouillement (et les photos de ses vues de recueil) dans un colis : registre ext.colis ; vivants seulement avec accord, confidentiel jamais ;
 *  23 ditto : la ligne nouvelle reprend le nom, le lieu de naissance, la nationalité de la ligne d'avant (heritage-depouillements.js, addTo) ;
 *  24 les valeurs déjà relevées (prénoms, noms, métiers, rues, lieux) proposées en tapant ;
 *  25 🔍 loupe sur la photo qui suit la ligne qu'on remplit, avec une règle horizontale (rien d'animé si « moins d'animations ») ;
 *  26 ⌨ Entrée = ligne suivante, Page↓/Page↑ = vue suivante/précédente (jamais dans un texte long ni quand une fenêtre est ouverte) ;
 *  27 vues sautées (« vue 23 : rien de relevé, oubli ? ») · 28 vérifier avant « fini » (jamais bloquant) · 29 lignes sur la photo / relevées ;
 *  30 👪 les fiches d'un foyer (chaque personne cochée une par une, ↶ Annuler retire tout) · 31 ❝ citation sur les fiches reliées ;
 *  32 🗺 les rues du recensement (seulement des points déjà dans l'app) · 33 ✍ qui a relevé la page, et quand (nom du profil de cet appareil) ;
 *  34 ⤓ CSV pour un cercle généalogique (sans vivants ni fiches confidentielles ; rien n'est envoyé).
 * Mode consultation / invité / base en lecture seule : on regarde seulement.
 *   ext.recueilDepouillement2.headTools(host, row, o) · pageTools(body, o) · tableTools(box, o) · touched(id, page) · repeatCols(isTable)
 * Essai : tests/test-recueil-depouillement2.js.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : m)));
    const esc = v => A().escapeHtml(v ?? '');
    const get = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const toast = (...a) => A().toast(...a);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const vueName = (num, label) => (String(label || '').trim() || T('vue {n}', {n: String(num)}));
    const vueOf = (v, page) => (v ? vueName(v.num, v.label) : T('page {p}', {p: String(page)}));
    const LS = k => { try { return JSON.parse(localStorage.getItem('lcnda-rcdp2') || '{}')[k]; } catch (_) { return undefined; } };
    const setLS = (k, v) => { try { const o = JSON.parse(localStorage.getItem('lcnda-rcdp2') || '{}'); o[k] = v; localStorage.setItem('lcnda-rcdp2', JSON.stringify(o)); } catch (_) {} };
    const proCon = (y, n) => `<small class="rcdp2-pc"><span>✓ ${esc(y)}</span> · <span>✗ ${esc(n)}</span></small>`;
    const owner = () => { try { const d = A().readDesignSettings?.() || {}; return [d.ownerFirst, d.ownerLast].map(x => String(x || '').trim()).filter(Boolean).join(' '); } catch (_) { return ''; } };
    const when = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

    /* ═════════ 23 · ditto : ce que la ligne nouvelle reprend de la ligne d'avant ═════════ */
    const REPEAT = {census: ['last_name', 'birth_place', 'nationality'], table: ['personal_status', 'extra_info']};
    const repeatCols = isTable => (LS('ditto') === false ? [] : (isTable ? REPEAT.table : REPEAT.census));

    /* ═════════ 24 · valeurs déjà relevées ═════════ */
    const SUG = new Map();
    const suggest = id => { if (!SUG.has(id)) SUG.set(id, get('rcdp_suggest', {id}).catch(() => ({}))); return SUG.get(id); };
    async function tableTools(box, o) {
        if (!box || !o?.r) return;
        const r = o.r;
        // les fiches d'un foyer (30) : un bouton sur la ligne du foyer
        if (!o.locked && !ro()) box.querySelectorAll('tr[data-dp-hh] .h-dp-hhtools').forEach(tools => {
            if (tools.querySelector('[data-rcdp2-hh]')) return;
            const uid = tools.closest('tr[data-dp-hh]').dataset.dpHh;
            tools.insertAdjacentHTML('afterbegin', `<button type="button" class="h-dp-mini" data-rcdp2-hh title="${esc(T('Créer les fiches de ce foyer (père, mère, enfants), avec la source'))}">👪 ${esc(T('Fiches'))}</button>`);
            tools.querySelector('[data-rcdp2-hh]').addEventListener('click', () => hhDialog(r, (o.members?.(uid) || []).filter(x => x.id), o.reload));
        });
        // 23 : une valeur reprise de la ligne d'avant est en gris clair jusqu'à ce qu'on la touche
        box.querySelectorAll('tr[data-dp-i] input.is-ditto').forEach(inp => { inp.addEventListener('input', () => inp.classList.remove('is-ditto'), {once: true}); inp.addEventListener('focus', () => { if (inp.classList.contains('is-ditto')) inp.select(); }); });
        if (o.locked || ro()) return;
        const s = await suggest(r.id);
        if (!box.isConnected) return;
        const local = col => (r.people || []).map(x => String(x[col] || '').trim()).filter(Boolean);
        const lists = {first_name: local('first_name'), last_name: local('last_name'), occupation: local('occupation'), birth_place: local('birth_place'), street: []};
        Object.keys(lists).forEach(k => { lists[k] = [...new Set([...lists[k], ...(s[k] || [])])].slice(0, 400); });
        box.querySelectorAll('datalist[data-rcdp2-dl]').forEach(x => x.remove());
        const streetsOld = [...(box.querySelectorAll('#h-dp-streets option'))].map(x => x.value);
        lists.street = [...new Set([...streetsOld, ...(s.street || [])])];
        box.insertAdjacentHTML('afterbegin', Object.entries(lists).map(([k, vs]) => `<datalist id="rcdp2-dl-${k}" data-rcdp2-dl>${vs.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`).join(''));
        ['first_name', 'last_name', 'occupation', 'birth_place'].forEach(k => box.querySelectorAll(`tr[data-dp-i] input[data-dp-k="${k}"]`).forEach(i => { i.setAttribute('list', `rcdp2-dl-${k}`); i.autocomplete = 'off'; }));
        box.querySelectorAll('input[data-dp-ha="street"]').forEach(i => i.setAttribute('list', 'rcdp2-dl-street'));
    }

    /* ═════════ 33 · qui a relevé la page ═════════ */
    const TOUCH = new Map();
    function touched(id, page) {
        if (ro() || !id) return;
        const k = `${id}|${page}`, now = Date.now();
        if (TOUCH.get(k) > now - 120000) return;
        TOUCH.set(k, now);
        post('rcdp_meta', {archive_digest_id: id, page_number: String(page), who: owner()}).then(() => { CHK.delete(id); }).catch(() => {});
    }

    /* ═════════ 25 · 26 · 29 · 33 · une page du dépouillement ═════════ */
    const CHK = new Map();
    const checks = (id, fresh) => { if (fresh || !CHK.has(id)) CHK.set(id, get('rcdp_checks', {id}).catch(() => ({problems: [], skipped: [], meta: {}, counts: {}, vues: {}}))); return CHK.get(id); };
    const KEYS = [['Entrée', 'la ligne suivante (le même foyer, ou une ligne nouvelle)'], ['Page↓ / Page↑', 'la vue suivante / précédente'], ['← / →', 'la photo suivante de la page'], ['Alt + ← / →', 'la page suivante / précédente']];
    const keysHelp = () => `<details class="rcdp2-keys"><summary title="${esc(T('Raccourcis clavier'))}" aria-label="${esc(T('Raccourcis clavier'))}">⌨</summary><div class="rcdp2-pop"><b>${esc(T('Raccourcis clavier'))}</b><ul data-k-off>${KEYS.map(([k, l]) => `<li><kbd>${esc(T(k))}</kbd> ${esc(T(l))}</li>`).join('')}</ul><small class="muted">${esc(T('Pas dans un texte long, ni quand une fenêtre est ouverte.'))}</small></div></details>`;

    async function pageTools(body, o) {
        if (!body || !o?.r || !o.p) return;
        const r = o.r, p = o.p, page = String(p.number);
        // ⌨ et 🔍 dans la barre de la page
        const bar = body.querySelector('.h-rc-pagebar');
        if (bar && !bar.querySelector('.rcdp2-tools')) {
            bar.insertAdjacentHTML('beforeend', `<span class="rcdp2-tools">${o.img ? `<button type="button" class="button small secondary" data-rcdp2-loupe aria-pressed="${LS('loupe') ? 'true' : 'false'}" title="${esc(T('Loupe sur la photo, qui suit la ligne que tu remplis'))}">🔍 ${esc(T('Loupe'))}</button>` : ''}${keysHelp()}</span>`);
        }
        // 📏 lignes sur la photo · ✍ relevée par
        const head = body.querySelector('.h-dp-peoplehead');
        let line = body.querySelector('[data-rcdp2-line]');
        if (head && !line) { head.insertAdjacentHTML('afterend', '<div class="rcdp2-line" data-rcdp2-line></div>'); line = body.querySelector('[data-rcdp2-line]'); }
        const c = await checks(r.id);
        if (!body.isConnected) return;
        const meta = (c.meta || {})[page] || {};
        const relevees = () => (r.people || []).filter(x => String(x.page_number || '').trim() === page).length;
        const st = {n: meta.line_count ?? null};
        const paintCount = () => {
            const box = line?.querySelector('[data-rcdp2-cnt]'); if (!box) return;
            const n = st.n, k = relevees();
            box.className = 'rcdp2-cnt' + (n != null && n !== k ? ' is-warn' : n != null ? ' is-ok' : '');
            box.textContent = n == null ? T('{b} relevées', {b: String(k)}) : `${T('{a} lignes sur la photo, {b} relevées', {a: String(n), b: String(k)})}${n === k ? ' ✓' : n > k ? ` · ${T('il en manque {n} ?', {n: String(n - k)})}` : ` · ${T('{n} de trop ?', {n: String(k - n)})}`}`;
        };
        if (line) {
            line.innerHTML = `${ro() ? '' : `<label class="rcdp2-lc">📏 ${esc(T('Lignes sur la photo'))} <input type="number" min="0" max="500" inputmode="numeric" data-rcdp2-lc value="${esc(st.n ?? '')}" placeholder="?"></label>`}
                <span data-rcdp2-cnt></span>${meta.done_at ? `<small class="muted rcdp2-who">✍ ${esc(meta.done_by ? T('Relevée par {w}, le {d}', {w: meta.done_by, d: when(meta.done_at)}) : T('Relevée le {d}', {d: when(meta.done_at)}))}</small>` : ''}`;
            paintCount();
            let t = 0;
            line.querySelector('[data-rcdp2-lc]')?.addEventListener('input', e => {
                const v = e.target.value.trim(); st.n = v === '' ? null : Math.max(0, Number(v) || 0); paintCount(); loupe.paint();
                clearTimeout(t); t = setTimeout(() => post('rcdp_meta', {archive_digest_id: r.id, page_number: page, line_count: v}).then(() => CHK.delete(r.id)).catch(err => toast(err.message, 'error')), 600);
            });
            body.querySelector('[data-dp-table]')?.addEventListener('input', () => setTimeout(paintCount, 800));
        }
        // 28 : la page marquée « Dépouillée » → ce qu'il faut regarder sur cette page (jamais bloquant)
        body.querySelector('[data-dp-pf="status"]')?.addEventListener('change', async e => {
            if (e.target.value !== 'checked') return;
            const cc = await checks(r.id, true), list = (cc.problems || []).filter(x => x.page === page);
            const box = body.querySelector('[data-dp-saved]'); if (!box || !list.length) return;
            box.insertAdjacentHTML('afterend', `<div class="rcdp-warn rcdp2-chk" data-rcdp2-pchk>⚠ ${esc(T('À regarder sur cette page (rien n’est bloqué) :'))}<ul class="rcdp-ul">${list.map(x => `<li>${esc(probText(x))}</li>`).join('')}</ul></div>`);
        });
        // 🔍 la loupe
        const loupe = makeLoupe(body, o, () => st.n);
        bar?.querySelector('[data-rcdp2-loupe]')?.addEventListener('click', e => { const on = !LS('loupe'); setLS('loupe', on); e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false'); loupe.toggle(on); });
        loupe.toggle(!!LS('loupe'));
    }

    /** 🔍 la loupe : une bande agrandie de la photo, à la hauteur de la ligne qu'on remplit, et une règle sur la photo */
    function makeLoupe(body, o, lineCount) {
        const img = o.img, fig = img?.closest('figure'), wrap = body.querySelector('.h-rc-stage-wrap');
        const cur = {i: 0, n: 0, col: 0, cols: 1, on: false};
        let ruler = null, box = null, adv = null;
        const cfg = () => ({top: Number(LS('top') ?? 6), bottom: Number(LS('bottom') ?? 96), zoom: Number(LS('zoom') ?? 2.5)});
        const rows = () => [...body.querySelectorAll('[data-dp-table] tr[data-dp-i]')];
        const paint = () => {
            if (!cur.on || !img || !ruler || !box || !img.naturalWidth) return;
            const c = cfg(), n = Math.max(1, lineCount() || Math.max(rows().length, 20));
            const f = (c.top + (Math.min(cur.i, n - 1) + 0.5) / n * (c.bottom - c.top)) / 100;
            ruler.style.top = `${img.offsetTop + f * img.offsetHeight}px`; ruler.style.left = `${img.offsetLeft}px`; ruler.style.width = `${img.offsetWidth}px`;
            const W = box.clientWidth || 300, H = box.clientHeight || 90, bw = W * c.zoom, bh = bw * img.naturalHeight / img.naturalWidth;
            const fx = cur.cols > 1 ? (cur.col + 0.5) / cur.cols : 0.5;
            box.style.backgroundImage = `url("${img.src.replace(/"/g, '%22')}")`;
            box.style.backgroundSize = `${bw}px ${bh}px`;
            box.style.backgroundPosition = `${Math.min(0, Math.max(W - bw, W / 2 - fx * bw))}px ${Math.min(0, Math.max(H - bh, H / 2 - f * bh))}px`;
            box.querySelector('[data-rcdp2-lno]').textContent = T('ligne {i} sur {n}', {i: String(Math.min(cur.i, n - 1) + 1), n: String(n)});
        };
        const follow = e => {
            if (!body.isConnected) return document.removeEventListener('focusin', follow);
            const tr = e.target.closest?.('[data-dp-table] tr[data-dp-i]');
            const ln = e.target.closest?.('.h-dp-line');
            if (tr) { cur.i = rows().indexOf(tr); const cells = [...tr.querySelectorAll('input[data-dp-k]')]; cur.col = Math.max(0, cells.indexOf(e.target)); cur.cols = cells.length || 1; }
            else if (ln) { const all = [...body.querySelectorAll('.h-dp-line')]; cur.i = all.indexOf(ln); cur.col = 0; cur.cols = 1; }
            else return;
            paint();
        };
        const toggle = on => {
            cur.on = !!on && !!img;
            body.classList.toggle('rcdp2-loupe-on', cur.on);
            if (!cur.on) { ruler?.remove(); box?.remove(); adv?.remove(); ruler = box = adv = null; document.removeEventListener('focusin', follow); return; }
            if (!ruler) { fig.insertAdjacentHTML('beforeend', '<div class="rcdp2-ruler" aria-hidden="true"></div>'); ruler = fig.querySelector('.rcdp2-ruler'); }
            if (!box) {
                wrap.insertAdjacentHTML('beforeend', `<div class="rcdp2-loupe" role="img" aria-label="${esc(T('Loupe : la ligne que tu remplis'))}"><small data-rcdp2-lno></small></div>
                    <details class="rcdp2-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                        <div class="rcdp2-advgrid"><label>${esc(T('Première ligne à (% de la hauteur)'))}<input type="number" min="0" max="90" data-rcdp2-cfg="top" value="${cfg().top}"></label>
                        <label>${esc(T('Dernière ligne à (% de la hauteur)'))}<input type="number" min="10" max="100" data-rcdp2-cfg="bottom" value="${cfg().bottom}"></label>
                        <label>${esc(T('Grossissement'))}<input type="number" min="1.2" max="6" step="0.1" data-rcdp2-cfg="zoom" value="${cfg().zoom}"></label></div>
                        ${proCon(T('aucune ligne sautée : la règle suit la ligne du tableau'), T('la loupe cache un peu de la page'))}
                        <label class="checkbox-line"><input type="checkbox" data-rcdp2-ditto ${LS('ditto') === false ? '' : 'checked'}> ${esc(T('Une ligne nouvelle reprend le nom, le lieu de naissance et la nationalité de la ligne d’avant'))}</label>
                        ${proCon(T('on ne tape que ce qui change'), T('vérifie ce qui est repris (en gris clair)'))}</details>`);
                box = wrap.querySelector('.rcdp2-loupe'); adv = wrap.querySelector('.rcdp2-adv');
                adv.querySelectorAll('[data-rcdp2-cfg]').forEach(i => i.addEventListener('input', () => { const v = Number(i.value); if (Number.isFinite(v)) { setLS(i.dataset.rcdp2Cfg, v); paint(); } }));
                adv.querySelector('[data-rcdp2-ditto]').addEventListener('change', e => setLS('ditto', e.target.checked));
            }
            document.removeEventListener('focusin', follow); document.addEventListener('focusin', follow);
            if (img.complete) paint(); else img.addEventListener('load', paint, {once: true});
        };
        return {toggle, paint};
    }

    /* ═════════ 27 · 28 · 22 · 31 · 32 · 34 · la tête du dépouillement ═════════ */
    const PROB = {name: 'personne sans nom complet', age: 'âge impossible', head: 'foyer sans chef'};
    function probText(x) {
        const where = vueOf(x.vue, x.page);
        if (x.kind === 'head') return T('{v} : foyer {k} sans chef de ménage', {v: where, k: x.detail ? T('n° {k}', {k: x.detail}) : T('sans n°')});
        if (x.kind === 'age') return T('{v} : {n}, âge « {a} » impossible', {v: where, n: x.hidden ? T('Personne confidentielle') : (x.name || T('Sans nom')), a: x.detail || '?'});
        return T('{v} : {n}, il manque {w}', {v: where, n: x.hidden ? T('Personne confidentielle') : (x.name || T('Sans nom')), w: x.detail === 'first' ? T('le prénom') : T('le nom')});
    }
    async function headTools(host, row, o = {}) {
        if (!host || !row) return;
        const c = await checks(row.id, true);
        if (!host.isConnected) return;
        const sk = c.skipped || [];
        host.innerHTML = `<div class="rcdp2-head">
            <div class="rcdp-actions">
                <button type="button" class="button small secondary" data-rcdp2-check>✓ ${esc(T('Vérifier avant « fini »'))}${(c.problems || []).length ? ` <span class="rcdp2-badge">${(c.problems || []).length}</span>` : ''}</button>
                <button type="button" class="button small secondary" data-rcdp2-streets>🗺 ${esc(T('Les rues'))}</button>
                ${ro() ? '' : `<button type="button" class="button small secondary" data-rcdp2-cite>❝ ${esc(T('Citer sur les fiches reliées'))}</button>
                <button type="button" class="button small secondary" data-rcdp2-csv>⤓ ${esc(T('CSV pour un cercle'))}</button>
                ${ext.releveNimegue ? `<button type="button" class="button small secondary" data-rcdp2-nim title="${esc(T('Le format des relevés des cercles (ExpoActes)'))}">⤓ Nimègue v3</button>` : ''}
                <button type="button" class="button small secondary" data-rcdp2-colis>📦 ${esc(T('Mettre dans un colis'))}</button>`}
            </div>
            ${sk.length ? `<div class="rcdp2-skip" role="status"><b>⚠ ${esc(T('Vues sans rien de relevé entre deux vues relevées :'))}</b><ul class="rcdp-ul">${sk.map(x => `<li data-rcdp2-sk="${esc(x.page)}"><button type="button" class="link-button" data-open-depouillement="${row.id}" data-depouillement-page="${esc(x.page)}">${esc(T('{v} : rien de relevé, oubli ?', {v: vueOf(x.vue, x.page)}))} ↗</button>${ro() ? '' : ` <button type="button" class="rcdp-x" data-rcdp2-skok="${esc(x.page)}" title="${esc(T('C’est normal : ne plus le signaler'))}" aria-label="${esc(T('C’est normal : ne plus le signaler'))}">✕</button>`}</li>`).join('')}</ul></div>` : ''}</div>`;
        host.querySelector('[data-rcdp2-check]').addEventListener('click', () => checkDialog(row, c));
        host.querySelector('[data-rcdp2-streets]').addEventListener('click', () => streetsDialog({id: row.id}, o.title || ''));
        host.querySelector('[data-rcdp2-cite]')?.addEventListener('click', () => citeDialog(row, o.reload));
        host.querySelector('[data-rcdp2-csv]')?.addEventListener('click', () => csvDialog(row));
        host.querySelector('[data-rcdp2-nim]')?.addEventListener('click', () => ext.releveNimegue?.dialog(row)); // 📤 heritage-releves-nimegue.js
        host.querySelector('[data-rcdp2-colis]')?.addEventListener('click', () => colisDialog(row.id));
        host.querySelectorAll('[data-rcdp2-skok]').forEach(b => b.addEventListener('click', async () => {
            const page = b.dataset.rcdp2Skok;
            let res; try { res = await post('rcdp_meta', {archive_digest_id: row.id, page_number: page, skip_ok: 1}); } catch (e) { return toast(e.message, 'error'); }
            CHK.delete(row.id); headTools(host, row, o);
            undoToast(T('{v} : ce n’est plus signalé.', {v: vueOf((c.vues || {})[page], page)}), {undo: async () => { await post('rcdp_meta_undo', {undo: res.undo}); CHK.delete(row.id); headTools(host, row, o); }});
        }));
    }
    function checkDialog(row, c) {
        const list = c.problems || [], sk = c.skipped || [];
        ext.openDialog({eyebrow: '✓', title: T('Vérifier avant de dire « fini »'), submitLabel: T('Fermer'), onSubmit: () => true,
            body: `<div class="rcdp-dlg"><p class="muted">${esc(T('Ce qu’il vaut mieux regarder. Rien n’est bloqué : tu peux dire « fini » quand tu veux.'))}</p>
                ${list.length || sk.length ? `<ul class="rcdp-ul rcdp2-chklist">${list.map(x => `<li><b>${esc(T(PROB[x.kind] || x.kind))}</b> · <button type="button" class="link-button" data-open-depouillement="${row.id}" data-depouillement-page="${esc(x.page)}">${esc(probText(x))} ↗</button></li>`).join('')}
                    ${sk.map(x => `<li><b>${esc(T('vue sautée ?'))}</b> · <button type="button" class="link-button" data-open-depouillement="${row.id}" data-depouillement-page="${esc(x.page)}">${esc(T('{v} : rien de relevé, oubli ?', {v: vueOf(x.vue, x.page)}))} ↗</button></li>`).join('')}</ul>`
                : `<p>✓ ${esc(T('Rien à signaler : pas d’âge impossible, pas de foyer sans chef, pas de personne sans nom, pas de vue sautée.'))}</p>`}</div>`,
            onOpen: dl => dl.querySelectorAll('[data-open-depouillement]').forEach(b => b.addEventListener('click', () => dl.close()))});
    }

    /* ─── ❝ 31 ─── */
    async function citeDialog(row, reload) {
        let pv; try { pv = await get('rcdp_cite_preview', {id: row.id}); } catch (e) { return toast(e.message, 'error'); }
        if (!pv.linked) return toast(T('Aucune personne relevée n’est encore reliée à une fiche.'));
        ext.openDialog({eyebrow: '❝', title: T('Citer ce dépouillement sur les fiches reliées'), submitLabel: T('Citer'),
            body: `<div class="rcdp-dlg"><p>${esc(T('Chaque fiche reliée reçoit la citation :'))}</p><p class="rcdp2-cite">❝ ${esc(pv.text)} ↗</p>
                <p class="muted">${esc(T('{n} fiche(s) reliée(s). Une fiche qui a déjà cette citation ne la reçoit pas deux fois.', {n: String(pv.linked)}))}</p>
                ${proCon(T('la source est sur chaque fiche, avec la cote et la vue'), T('une citation de plus par fiche'))}</div>`,
            onSubmit: async () => {
                const res = await post('rcdp_cite', {archive_digest_id: row.id});
                await reload?.();
                undoToast(T('❝ Citation ajoutée sur {n} fiche(s).', {n: String(res.added)}), {undo: async () => { await post('rcdp_cite_undo', {undo: res.undo}); await reload?.(); }});
            }});
    }

    /* ─── ⤓ 34 ─── */
    async function csvDialog(row) {
        let d; try { d = await get('rcdp_csv', {id: row.id}); } catch (e) { return toast(e.message, 'error'); }
        ext.openDialog({eyebrow: '⤓ CSV', title: T('Le relevé en CSV, pour un cercle généalogique'), submitLabel: T('⤓ Enregistrer le CSV'),
            body: `<div class="rcdp-dlg"><p>${esc(T('{n} ligne(s), une par personne relevée : commune, année, cote, page, vue, foyer, adresse, nom, prénom, âge, métier…', {n: String(d.rows.length)}))}</p>
                ${d.skipped.living || d.skipped.private ? `<p class="rcdp-warn">🔒 ${esc(T('Laissées de côté : {a} personne(s) vivante(s) ou peut-être vivante(s), {b} fiche(s) confidentielle(s).', {a: String(d.skipped.living), b: String(d.skipped.private)}))}</p>` : ''}
                <label class="rcdp-opt is-on"><input type="radio" name="sep" value=";" checked><span><b>${esc(T('Point-virgule (;)'))}</b>${proCon(T('s’ouvre tel quel dans un tableur en français'), T('certains sites attendent la virgule'))}</span></label>
                <label class="rcdp-opt"><input type="radio" name="sep" value=","><span><b>${esc(T('Virgule (,)'))}</b>${proCon(T('le format le plus répandu'), T('un tableur en français peut tout mettre dans une colonne'))}</span></label>
                <p class="muted">${esc(T('Rien n’est envoyé : le fichier est enregistré sur cet appareil.'))}</p></div>`,
            onOpen: dl => dl.querySelectorAll('[name=sep]').forEach(x => x.addEventListener('change', () => dl.querySelectorAll('.rcdp-opt').forEach(o => o.classList.toggle('is-on', !!o.querySelector('input:checked'))))),
            onSubmit: async form => {
                const sep = form.querySelector('[name=sep]:checked')?.value || ';';
                const cell = v => (A().csvCell ? A().csvCell(v, {sep}) : `"${String(v ?? '').replace(/"/g, '""')}"`);
                const text = '\ufeff' + [d.head.map(h => T(h)), ...d.rows].map(rr => rr.map(cell).join(sep)).join('\r\n');
                const name = `${A().safeExportFilename ? A().safeExportFilename(d.name, 'releve') : 'releve'}.csv`;
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8'})); a.download = name; a.dataset.rcdp2Csv = '1';
                document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                toast(T('⤓ « {f} » enregistré.', {f: name}));
            }});
    }

    /* ─── 🗺 32 : les rues (aucun appel extérieur : un petit plan dessiné avec les points déjà connus) ─── */
    async function streetsDialog(q, title) {
        let d; try { d = await get('rcdp_streets', q); } catch (e) { return toast(e.message, 'error'); }
        const placed = (d.streets || []).filter(s => s.lat != null);
        let plan = '';
        if (placed.length) {
            const la = placed.map(s => s.lat), lo = placed.map(s => s.lon), k = Math.cos(((Math.min(...la) + Math.max(...la)) / 2) * Math.PI / 180);
            const x0 = Math.min(...lo), x1 = Math.max(...lo), y0 = Math.min(...la), y1 = Math.max(...la), sx = (x1 - x0) * k || 1e-4, sy = (y1 - y0) || 1e-4, sc = Math.min(300 / sx, 200 / sy);
            const max = Math.max(...placed.map(s => s.households));
            plan = `<svg class="rcdp2-plan" viewBox="-60 -30 420 260" role="img" aria-label="${esc(T('Les rues placées, d’après les points déjà dans l’app'))}">${placed.map(s => { const x = (s.lon - x0) * k * sc, y = 200 - (s.lat - y0) * sc, rr = 4 + 10 * Math.sqrt(s.households / max);
                return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}"/><text x="${(x + rr + 3).toFixed(1)}" y="${(y + 4).toFixed(1)}">${esc(s.name)} (${s.households})</text></g>`; }).join('')}</svg>`;
        }
        ext.openDialog({eyebrow: '🗺', title: title ? T('Les rues : {t}', {t: title}) : T('Les rues des recensements'), wide: true, submitLabel: T('Fermer'), onSubmit: () => true,
            body: `<div class="rcdp-dlg">${(d.streets || []).length ? `${plan || `<p class="muted">${esc(T('Aucune rue n’a encore de point dans l’app : voici la liste. Les points se posent dans 🗺️ Plan du recensement (rien n’est cherché sur Internet).'))}</p>`}
                <ul class="rcdp-ul rcdp2-streets">${d.streets.map(s => `<li>${s.lat != null ? '📍' : '·'} <b>${esc(s.name)}</b> <small class="muted">${esc(T('{n} foyer(s)', {n: String(s.households)}))}${s.lat == null ? ' · ' + esc(T('pas de point')) : ''}</small> <button type="button" class="link-button" data-open-depouillement="${s.digest_id}" data-depouillement-page="${esc(s.page)}">↗</button></li>`).join('')}</ul>
                <p class="muted">${esc(T('{a} rue(s) sur {b} placée(s), avec les points déjà dans l’app (plan des adresses, adresses lues en local, tracés).', {a: String(d.placed), b: String(d.streets.length)}))}</p>`
                : `<p class="muted">${esc(T('Pas encore d’adresse relevée.'))}</p>`}</div>`,
            onOpen: dl => dl.querySelectorAll('[data-open-depouillement]').forEach(b => b.addEventListener('click', () => dl.close()))});
    }
    // la fiche d'un village : « 🗺 Les rues des recensements » sous la ligne des recueils et dépouillements
    new MutationObserver(() => {
        const box = document.querySelector('#workspace .rcdp-village:not([data-rcdp2])');
        if (!box) return;
        box.dataset.rcdp2 = '1';
        const village = box.closest('.h-village'), pli = village?.querySelector('[data-pli-host]');
        const placeId = Number(pli?.dataset.pliPlace) || 0, name = pli?.dataset.pliName || '';
        if (!placeId && !name) return;
        box.insertAdjacentHTML('beforeend', `<p class="rcdp-actions"><button type="button" class="button small secondary" data-rcdp2-vstreets>🗺 ${esc(T('Les rues des recensements'))}</button></p>`);
        box.querySelector('[data-rcdp2-vstreets]').addEventListener('click', () => streetsDialog({place_id: placeId, name}, name));
    }).observe(document.documentElement, {childList: true, subtree: true});

    /* ─── 👪 30 : les fiches d'un foyer ─── */
    const guessRole = x => { const p = String(x.household_position || '').toLowerCase();
        if (/fils|fille|enfant|son|daughter|child/.test(p)) return 'child';
        if (/épouse|epouse|femme|mère|mere|veuve|wife|mother/.test(p)) return 'mother';
        if (/chef|mari|époux|epoux|père|pere|head|husband|father/.test(p)) return 'father';
        return 'alone'; };
    const guessGender = (x, role) => { const p = String(x.household_position || '').toLowerCase();
        if (/fille|épouse|epouse|femme|mère|mere|veuve|daughter|wife|mother/.test(p) || role === 'mother') return 'female';
        if (/fils|mari|époux|epoux|père|pere|son|husband|father/.test(p) || role === 'father') return 'male';
        return 'unknown'; };
    function hhDialog(r, members, reload) {
        if (!members.length) return toast(T('Ce foyer n’a encore personne d’enregistré.'));
        const ROLES = [['father', 'Père'], ['mother', 'Mère'], ['child', 'Enfant'], ['alone', 'Sans lien']];
        ext.openDialog({eyebrow: '👪', title: T('Créer les fiches de ce foyer'), submitLabel: T('Créer les fiches cochées'), wide: true,
            body: `<div class="rcdp-dlg"><p class="muted">${esc(T('Coche chaque personne dont tu veux la fiche : rien n’est créé sans ta coche. Les liens (père, mère, enfants) sont proposés d’après la place dans le foyer.'))}</p>
                <div class="rcdp2-hh">${members.map((x, i) => { const role = guessRole(x), g = guessGender(x, role);
                    return `<div class="rcdp2-hhp" data-rcdp2-p="${i}"><label class="checkbox-line"><input type="checkbox" data-rcdp2-on> <b>${esc([x.first_name, x.last_name].filter(Boolean).join(' ') || T('Sans nom'))}</b> <small class="muted">${esc([x.household_position, x.age_text && T('{n} ans', {n: x.age_text}), x.occupation].filter(Boolean).join(' · '))}</small></label>
                        ${x.person_id ? `<small class="muted">${esc(T('déjà une fiche : elle sert pour les liens, rien n’est créé'))}</small>` : ''}
                        <span class="rcdp2-hhsel"><select data-rcdp2-role aria-label="${esc(T('Lien'))}">${ROLES.map(([k, l]) => `<option value="${k}" ${k === role ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
                        <select data-rcdp2-g aria-label="${esc(T('Sexe'))}">${[['male', 'Homme'], ['female', 'Femme'], ['unknown', 'Je ne sais pas']].map(([k, l]) => `<option value="${k}" ${k === g ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></span></div>`; }).join('')}</div>
                <label class="checkbox-line"><input type="checkbox" name="cite" checked> ❝ ${esc(T('Mettre la source sur chaque fiche (le dépouillement, la cote, la vue)'))}</label>
                ${proCon(T('les fiches et les liens d’un coup, avec la source'), T('vérifie les liens proposés : la place dans le foyer ne dit pas tout'))}</div>`,
            onSubmit: async form => {
                const people = [...form.querySelectorAll('[data-rcdp2-p]')].filter(el => el.querySelector('[data-rcdp2-on]').checked).map(el => { const x = members[Number(el.dataset.rcdp2P)]; return {id: x.id, role: el.querySelector('[data-rcdp2-role]').value, gender: el.querySelector('[data-rcdp2-g]').value}; });
                if (!people.length) return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(form.querySelector('[data-rcdp2-on]'), T('Coche au moins une personne.')) : (toast(T('Coche au moins une personne.'), 'error'), false);
                const res = await post('rcdp_hh_fiches', {archive_digest_id: r.id, people, cite: form.querySelector('[name=cite]').checked ? 1 : 0});
                SUG.delete(r.id); CHK.delete(r.id);
                await reload?.();
                undoToast(T('👪 {n} fiche(s) créée(s), {k} reliée(s).', {n: String(res.created), k: String(res.linked)}), {undo: async () => { await post('rcdp_hh_undo', {undo: res.undo}); await reload?.(); }});
            }});
    }

    /* ─── 📦 22 : un dépouillement dans un colis ─── */
    async function colisDialog(id) {
        if (ro()) return;
        if (!ext.colis?.add) return toast(T('Les colis ne sont pas prêts.'), 'error');
        let d; try { d = await get('rcdp_colis_people', {id}); } catch (e) { return toast(e.message, 'error'); }
        const go = consent => ext.colis.add('depouillement', consent.length ? `${id}~${consent.join('.')}` : String(id), {title: d.title});
        if (!d.living.length) { go([]); return; }
        ext.openDialog({eyebrow: '📦', title: T('Des personnes vivantes dans ce dépouillement'), submitLabel: T('Continuer'), wide: true,
            body: `<div class="rcdp-dlg"><p class="rcdp-warn">⚠️ ${esc(T('Une personne vivante ne part qu’avec son accord. Une fois donné, un colis ne se reprend pas. Les fiches confidentielles ne partent jamais ({n} ici).', {n: String(d.private)}))}</p>
                <ul class="rcdp-ul rcdp2-liv">${d.living.map(p => `<li><b>${esc(p.name || T('Sans nom'))}</b> <small class="muted">${esc(p.sure ? T('vivante') : T('peut-être vivante (relevée il y a moins de 100 ans)'))}</small>
                    <label class="checkbox-line"><input type="checkbox" data-rcdp2-ok="${p.id}"> ${esc(T('Elle/Il est d’accord, je l’envoie'))}</label></li>`).join('')}</ul>
                ${proCon(T('le relevé part complet pour ceux qui sont d’accord'), T('demande l’accord avant : sans coche, la personne reste ici'))}</div>`,
            onSubmit: form => { go([...form.querySelectorAll('[data-rcdp2-ok]:checked')].map(x => Number(x.dataset.rcdp2Ok))); }});
    }
    function installColis() {
        const C = ext.colis; if (!C?.register) return false;
        C.register({type: 'depouillement', icon: '📑', label: 'Dépouillements', words: 'depouillement releve recensement registre',
            list: async () => ((await get('rcdp_digests')).digests || []).map(x => ({id: x.id, title: x.title, sub: x.place || ''})),
            async exportItem(id) { // « 12~5.7 » : le dépouillement 12, avec l'accord de 5 et 7 (personnes vivantes)
                const [did, ok = ''] = String(id).split('~');
                const r = await get('rcdp_colis_export', {id: Number(did), consent: ok.split('.').filter(Boolean).join(',')});
                return {title: r.title, icon: '📑', media: r.media || [], data: r.data};
            },
            async importItem(data, ctx) {
                const r = await post('rcdp_colis_import', {data, map: ctx.map || {}, from: ctx.from || ''});
                const nid = Number(r.id || 0);
                return {ref: nid, undo: nid ? () => post('rcdp_colis_undo', {id: nid}) : null};
            },
            removeItem: id => (Number(id) ? post('rcdp_colis_undo', {id: Number(id)}) : null)});
        return true;
    }
    if (!installColis()) document.addEventListener('DOMContentLoaded', () => { if (!installColis()) setTimeout(installColis, 500); }, {once: true});

    ext.recueilDepouillement2 = {headTools, pageTools, tableTools, touched, repeatCols, streetsDialog, colisDialog, hhDialog, csvDialog, citeDialog, checks: id => checks(id, true)};
})();
