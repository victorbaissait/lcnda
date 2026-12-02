/* LCNDA — 📑 Répartir en pages et 👥 les noms de l'acte (Atelier de transcription). Les calculs : heritage-atelier-pages-noms-data.js.
 *
 *  📑 « Répartir en pages » (bloc de page ⋯, menu 📑 des pages, Édition) — un seul texte coupé par « — page 2 — » :
 *     chaque page avec son image et son texte (l'aperçu de ce qui ira dans cette page) ; un passage choisi → « C'est la page X »
 *     (rien de choisi : la suite, depuis le curseur) ; ⠿ glisser le texte d'une page sur une autre (ou ↑ ↓), « ↕ Inverser les pages » ;
 *     « ✂ Couper aux titres de page écrits » (« Page 2 », « --- page 2 --- », « Folio 3 » tapés ou rendus par une lecture) ;
 *     ↶ dans la fenêtre ; « Appliquer » : l'ancien texte dans 🕘 Versions, ↶ Annuler ; zones, personnes et noms suivent leur texte.
 *  👥 Les personnes repérées (« Ce que l'app a trouvé », ⋯ ; le tableau 👥 Personnes et liens) : ✎ Renommer (et, au choix, le nom
 *     remplacé dans le texte : partout ou seulement ici), ⤵ Fusionner avec…, ✂ Séparer, 🗑 Ignorer (pas une personne), 🎭 Rôle… ;
 *     chaque décision gardée avec l'acte (data.noms), ↶ Annuler. Rien en consultation (body.is-kiosk).
 *   ext.txNames.mount(host) → {menuFor, undoIgnore, rename, merge, split, ignore, role}
 *   ext.txRepartir.open(host)
 */
(() => {
    'use strict';
    const i18n = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); };
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const D = () => ext.txPN;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => !!document.body?.classList.contains('is-kiosk');
    const toast = (m, k) => A()?.toast?.(m, k);
    const undoToast = (msg, o) => (A().undoToast ? A().undoToast(msg, o) : toast(msg));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const ROLE_NAME = {epoux: 'Époux', epouse: 'Épouse', pere: 'Père', mere: 'Mère', sujet: 'Enfant', defunt: 'Défunt', conjoint: 'Conjoint', temoin: 'Témoin', parrain: 'Parrain', marraine: 'Marraine', declarant: 'Déclarant', parent: 'Parent', autre: 'Autre personne'};
    const roleOf = p => p?.fields?.role?.value || p?.role || '';

    /* ═════════ 👥 les noms ═════════ */
    /**
     * host = {t: () => l'acte, area, touch, snapText, putText, versionBefore(label), redetect: () => Promise, list: () => les personnes repérées (richFind)}
     */
    function mount(host) {
        const t = () => host.t();
        const rules = () => { const d = t().data; if (!Array.isArray(d.noms)) d.noms = []; return d.noms; };
        const state = () => ({x: host.snapText(), noms: clone(rules())});
        const subs = new Set(), notify = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
        async function restore(s) { host.putText(s.x); t().data.noms = clone(s.noms); host.touch(); await host.redetect(); notify(); }
        /** un changement : l'état d'avant gardé pour ↶ Annuler (et ↷ Rétablir) */
        async function commit(label, icon, fn) {
            if (ro()) return;
            const was = state();
            try { await fn(); } catch (e) { toast(e.message || String(e), 'error'); return; }
            t().data.noms = D().cleanRules(rules()); host.touch(); await host.redetect(); notify();
            const now = state();
            undoToast(label, {icon, undo: () => restore(was), redo: () => restore(now)});
        }
        const kept = () => t().data.people || [];
        /** les personnes gardées dans l'acte qui sont cette personne repérée (à sa place dans le texte, ou du même nom) */
        const keptOf = p => { const ms = (p.mentions?.length ? p.mentions : [[p.s, p.e]]), names = [p.name, ...(p.variants || [])].filter(Boolean).map(D().norm);
            return kept().filter(q => (q.e > q.s && ms.some(([a, b]) => a < q.e && q.s < b)) || names.includes(D().norm(q.name))); };
        const addRule = r => { const c = D().cleanRule(r); if (c) rules().push(c); };

        /** ✎ Renommer : le nom montré (et gardé), et au choix le texte : partout, seulement ici, ou pas du tout */
        function rename(p) {
            if (ro() || !p) return;
            const text = host.area.value, forms = [...new Set([p.name, ...(p.variants || [])].filter(Boolean))];
            const occ = forms.flatMap(f => D().occurrences(text, f)).sort((a, b) => a[0] - b[0]).filter((m, i, l) => !i || m[0] >= l[i - 1][1]);
            const here = p.s >= 0 && p.e > p.s ? [p.s, p.e] : occ[0];
            ext.openDialog({eyebrow: i18n('PERSONNE REPÉRÉE'), title: `✎ ${i18n('Renommer « {name} »', {name: p.name || i18n('Nom non lu')})}`, submitLabel: i18n('Renommer'),
                body: `<div class="apn-form"><label class="apn-f">${esc(i18n('Nouveau nom'))}<input name="to" type="text" value="${esc(p.name || '')}" maxlength="160" required spellcheck="false" autocomplete="off" data-i18n-off></label>
                    <fieldset class="apn-radios"><legend>${esc(i18n('Dans le texte de l’acte'))}</legend>
                    <label><input type="radio" name="where" value="all" ${occ.length ? 'checked' : 'disabled'}> ${esc(i18n('Remplacer partout ({n})', {n: occ.length}))}</label>
                    <label><input type="radio" name="where" value="one" ${here ? '' : 'disabled'}> ${esc(i18n('Remplacer seulement ici'))}</label>
                    <label><input type="radio" name="where" value="none" ${occ.length ? '' : 'checked'}> ${esc(i18n('Ne pas toucher au texte (le nom lu reste ; l’app montre le nouveau nom)'))}</label></fieldset>
                    <p class="ui-hint">${esc(i18n('Le rôle et la fiche reliée restent. ↶ Annuler remet tout comme avant.'))}</p></div>`,
                onOpen: d => setTimeout(() => { const i = d.querySelector('[name="to"]'); i?.focus(); i?.select(); }, 30),
                onSubmit: f => { const to = String(f.elements.to.value || '').replace(/\s+/g, ' ').trim(), where = f.elements.where.value || 'none';
                    if (!to) return UI().fail?.(f.elements.to, i18n('Écris le nouveau nom.')) ?? false;
                    if (to === p.name) return true;
                    commit(i18n('« {a} » renommé « {b} »', {a: p.name, b: to}), '✎', async () => {
                        const mine = keptOf(p);
                        const spots = where === 'all' ? occ : where === 'one' && here ? [here] : [];
                        if (spots.length) { host.versionBefore?.(`Avant : « ${p.name} » → « ${to} »`);
                            [...spots].sort((a, b) => b[0] - a[0]).forEach(([a, b]) => { host.area.setRangeText(to, a, b, 'end'); host.area.dispatchEvent(new Event('input', {bubbles: true})); }); }
                        if (where !== 'all') addRule({op: 'rename', at: [D().targetOf(p)], to});
                        mine.forEach(q => { q.name = to; });
                    });
                    return true; }});
        }
        /** ⤵ Fusionner avec… : deux personnes ou plus n'en font qu'une (les rôles, les liens et la fiche reliée gardés) */
        function merge(p, list) {
            if (ro() || !p) return;
            const others = (list || []).filter(q => q !== p && q.key !== p.key && q.name);
            if (!others.length) return toast(i18n('Pas d’autre personne repérée dans l’acte.'));
            ext.openDialog({eyebrow: i18n('PERSONNE REPÉRÉE'), title: `⤵ ${i18n('Fusionner « {name} » avec…', {name: p.name})}`, submitLabel: i18n('Fusionner'),
                body: `<div class="apn-form"><fieldset class="apn-checks"><legend>${esc(i18n('La même personne que « {name} »', {name: p.name}))}</legend>
                    ${others.map((q, i) => `<label><input type="checkbox" name="o" value="${i}" ${D().nameSim(q.name, p.name) >= .6 ? 'checked' : ''}> <span data-i18n-off>${esc(q.name)}</span>${roleOf(q) ? ` <small class="muted">${esc(i18n(ROLE_NAME[roleOf(q)] || 'Autre personne'))}</small>` : ''}</label>`).join('')}</fieldset>
                    <label class="apn-f">${esc(i18n('Nom gardé'))}<input name="to" type="text" value="${esc(p.name)}" maxlength="160" spellcheck="false" autocomplete="off" data-i18n-off list="apn-merge-names"></label>
                    <datalist id="apn-merge-names">${[p, ...others].map(q => `<option value="${esc(q.name)}">`).join('')}</datalist>
                    <p class="ui-hint">${esc(i18n('Ses mentions, son rôle, ce que le texte dit d’elle et sa fiche reliée sont regroupés. ↶ Annuler les sépare de nouveau.'))}</p></div>`,
                onSubmit: f => { const pick = [...f.querySelectorAll('[name="o"]:checked')].map(x => others[Number(x.value)]).filter(Boolean);
                    if (!pick.length) { toast(i18n('Coche au moins une autre personne.'), 'error'); return false; }
                    const to = String(f.elements.to.value || '').replace(/\s+/g, ' ').trim() || p.name, all = [p, ...pick];
                    commit(i18n('{n} personnes fusionnées en « {name} »', {n: all.length, name: to}), '⤵', async () => {
                        addRule({op: 'merge', at: all.map(D().targetOf), to});
                        const ks = [...new Set(all.flatMap(keptOf))];
                        if (ks.length) { const keep = ks.find(q => q.person_id) || ks[0]; keep.name = to; keep.role = keep.role || ks.find(q => q.role)?.role || '';
                            t().data.people = kept().filter(q => q === keep || !ks.includes(q)); }
                    });
                    return true; }});
        }
        /** ✂ Séparer : une personne qui en cachait plusieurs (deux façons d'écrire, « Jean et Marie MARTIN »…) */
        function split(p) {
            if (ro() || !p) return;
            ext.openDialog({eyebrow: i18n('PERSONNE REPÉRÉE'), title: `✂ ${i18n('Séparer « {name} »', {name: p.name})}`, submitLabel: i18n('Séparer'),
                body: `<div class="apn-form"><label class="apn-f">${esc(i18n('Un nom par ligne (une personne par ligne)'))}<textarea name="names" rows="4" spellcheck="false" data-i18n-off>${esc(D().splitGuess(p).join('\n'))}</textarea></label>
                    <p class="ui-hint">${esc((p.mentions || []).length > 1 ? i18n('Ses {n} mentions dans le texte sont réparties dans l’ordre.', {n: p.mentions.length}) : i18n('Le rôle et la fiche reliée restent à la première ; les autres sont à relier.'))}</p></div>`,
                onOpen: d => setTimeout(() => d.querySelector('[name="names"]')?.focus(), 30),
                onSubmit: f => { const to = String(f.elements.names.value || '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
                    if (to.length < 2) { toast(i18n('Écris au moins deux noms.'), 'error'); return false; }
                    commit(i18n('« {name} » séparé en {n} personnes', {name: p.name, n: to.length}), '✂', async () => {
                        const merged = rules().findIndex(r => r.op === 'merge' && r.at.some(x => D().findTarget([p], x)));
                        if (merged >= 0 && p.merged) rules().splice(merged, 1); // une fusion faite à la main : elle est défaite
                        else addRule({op: 'split', at: [D().targetOf(p)], to});
                        const ks = keptOf(p); if (ks.length) { const q = ks[0], i = kept().indexOf(q); q.name = to[0];
                            kept().splice(i + 1, 0, ...to.slice(1).map(name => ({name, role: '', person_id: 0, s: q.s, e: q.e}))); }
                    });
                    return true; }});
        }
        /** 🗑 Ignorer : ce n'est pas une personne (dans « Écartés », ↶ Annuler ou « C'est une personne ») */
        function ignore(p) {
            if (ro() || !p) return;
            commit(i18n('« {name} » ignoré : pas une personne', {name: p.name || i18n('Nom non lu')}), '🗑', async () => {
                addRule({op: 'ignore', at: [D().targetOf(p)]});
                const ks = keptOf(p); if (ks.length) t().data.people = kept().filter(q => !ks.includes(q));
            });
        }
        /** « ↶ C'est une personne » (dans Écartés) : la règle « ignorer » s'en va */
        function undoIgnore(label) {
            const n = D().norm(label), i = rules().findIndex(r => r.op === 'ignore' && r.at.some(x => x.n === n)); if (i < 0) return;
            commit(i18n('« {name} » est de nouveau une personne', {name: label}), '👤', async () => { rules().splice(i, 1); });
        }
        /** 🎭 Rôle… : le rôle choisi à la main (gardé quand le texte change) */
        function role(p) {
            if (ro() || !p) return;
            const cur = roleOf(p);
            ext.openDialog({eyebrow: i18n('PERSONNE REPÉRÉE'), title: `🎭 ${i18n('Rôle de « {name} »', {name: p.name || i18n('Nom non lu')})}`, submitLabel: i18n('Choisir'),
                body: `<fieldset class="apn-radios apn-roles"><legend class="sr-only">${esc(i18n('Rôle dans l’acte'))}</legend>${D().ROLES.map(r => `<label><input type="radio" name="role" value="${r}" ${r === cur ? 'checked' : ''}> ${esc(i18n(ROLE_NAME[r]))}</label>`).join('')}</fieldset>`,
                onSubmit: f => { const r = f.elements.role.value; if (!r || r === cur) return true;
                    commit(i18n('Rôle de « {name} » : {role}', {name: p.name, role: i18n(ROLE_NAME[r])}), '🎭', async () => {
                        addRule({op: 'role', at: [D().targetOf(p)], role: r});
                        keptOf(p).forEach(q => { q.role = D().KEPT_ROLE[r] || 'autre'; });
                    });
                    return true; }});
        }
        /** les actions d'une personne repérée, pour un menu ⋯ (list : les autres personnes, pour Fusionner) */
        function menuFor(p, list) {
            if (ro() || !p) return [];
            const named = !!p.name;
            return [{icon: '✎', label: `${i18n('Renommer')}…`, disabled: !named, run: () => rename(p)},
                {icon: '⤵', label: `${i18n('Fusionner avec…')}`, disabled: !named || (list || []).filter(q => q.name && q !== p).length < 1, run: () => merge(p, list)},
                {icon: '✂', label: `${i18n('Séparer')}…`, disabled: !named, run: () => split(p)},
                {icon: '🎭', label: `${i18n('Changer le rôle')}…`, run: () => role(p)},
                {icon: '🗑', label: i18n('Ignorer (pas une personne)'), run: () => ignore(p)}];
        }
        return {menuFor, undoIgnore, rename, merge, split, ignore, role, onChange: f => { subs.add(f); return () => subs.delete(f); }, apply: ex => D().applyEx(ex, rules())};
    }
    ext.txNames = {mount};

    /* ═════════ 📑 Répartir en pages ═════════ */
    /**
     * host = {pages: () => [{pid, name, src}] (dans l'ordre des morceaux du texte), body: () => le texte, marker: n => « — page n — »,
     *         apply: ({body, remap}) => void (le nouveau texte ; remap : où va une place {s, e} du texte d'avant)}
     */
    function openRepartir(host) {
        const P = host.pages(); if (P.length < 2) return toast(i18n('Un seul texte sur plusieurs pages seulement.'));
        const body0 = host.body(), X = D();
        let m = X.model(body0, P.length); m.pages = m.pages.slice(0, Math.max(P.length, m.pages.length));
        const hist = []; let drag = -1, sel = null; // sel = {i, a, b} : le passage choisi (ou le curseur) dans la page i
        const pageName = i => P[i]?.name || i18n('Page {n}', {n: i + 1});
        const lines = s => s.split('\n').filter(l => l.trim()).length;
        const row = (i, txt) => `<li class="apn-row" data-apn-row="${i}">
            <figure class="apn-img">${P[i]?.src ? `<img src="${esc(P[i].src)}" alt="${esc(pageName(i))}" loading="lazy" decoding="async">` : '<span aria-hidden="true">📄</span>'}<figcaption>${esc(pageName(i))}</figcaption></figure>
            <div class="apn-txt${drag === i ? ' is-drag' : ''}" data-apn-txt="${i}">
                <div class="apn-txt-h"><span class="ui-grip apn-grip" draggable="true" data-apn-grip="${i}" title="${esc(i18n('Glisser ce texte sur une autre page'))}" aria-hidden="true">⠿</span>
                    <b>${esc(i18n('Texte de la {page}', {page: pageName(i)}))}</b> <small class="muted">${esc(A()?.plural ? A().plural(lines(txt), 'ligne') : `${lines(txt)} lignes`)}</small>
                    <span class="apn-mv"><button type="button" class="icon-button small" data-apn-up="${i}" ${i ? '' : 'disabled'} title="${esc(i18n('Monter ce texte d’une page'))}" aria-label="${esc(i18n('Monter ce texte d’une page'))}">↑</button><button type="button" class="icon-button small" data-apn-down="${i}" ${i < m.pages.length - 1 ? '' : 'disabled'} title="${esc(i18n('Descendre ce texte d’une page'))}" aria-label="${esc(i18n('Descendre ce texte d’une page'))}">↓</button></span></div>
                <textarea class="apn-ta" readonly rows="${Math.min(10, Math.max(3, txt.split('\n').length))}" data-apn-ta="${i}" aria-label="${esc(i18n('Texte de la {page}', {page: pageName(i)}))}" data-i18n-off>${esc(txt)}</textarea>
                <div class="apn-to" role="group" aria-label="${esc(i18n('Le passage choisi est'))}"><small>${esc(i18n('Le passage choisi (sinon la suite, depuis le curseur) est :'))}</small>
                    ${m.pages.map((_, j) => (j === i ? '' : `<button type="button" class="button small secondary" data-apn-to="${i}:${j}">${esc(i18n('C’est la page {n}', {n: j + 1}))}</button>`)).join('')}</div>
                ${txt.trim() ? '' : `<p class="muted apn-empty">${esc(i18n('Rien pour cette page.'))}</p>`}</div></li>`;
        const html = () => { const T = X.pageTexts(m);
            return `<ol class="apn-rows" data-apn-rows data-dnd-off>${m.pages.map((_, i) => row(i, T[i] || '')).join('')}</ol>
                <details class="apn-all"><summary>${esc(i18n('Tout le texte, avec les repères'))}</summary><pre data-i18n-off>${esc(X.build(m, host.marker).body)}</pre></details>`; };
        const dg = ext.openDialog({eyebrow: i18n('PLUSIEURS PAGES'), title: `📑 ${i18n('Répartir en pages')}`, wide: true, submitLabel: i18n('Appliquer'),
            body: `<div class="apn-bar"><button type="button" class="button small secondary" data-apn-rev>↕ ${esc(i18n('Inverser les pages'))}</button>
                <button type="button" class="button small secondary" data-apn-heads hidden></button>
                <button type="button" class="button small secondary" data-apn-undo disabled>↶ ${esc(i18n('Annuler'))}</button>
                <span class="ui-hint">${esc(i18n('Choisis un passage dans le texte d’une page, puis dis de quelle page il est. Les images ne bougent pas : c’est le texte qui change de page.'))}</span></div>
                <div class="apn-body" data-apn-body></div>`,
            onOpen: d => d.classList.add('apn-dlg'),
            onSubmit: () => { if (!hist.length) return true; const b = X.build(m, host.marker); if (b.body === body0) return true; host.apply({body: b.body, remap: b.remap}); return true; }});
        const box = dg.querySelector('[data-apn-body]'), undoB = dg.querySelector('[data-apn-undo]');
        const headsB = dg.querySelector('[data-apn-heads]');
        const paint = () => { box.innerHTML = html(); undoB.disabled = !hist.length;
            // ✂ des titres de page écrits dans le texte (« Page 2 », « --- page 2 --- », « Folio 3 ») : couper le texte à ces titres
            const n = X.pageTexts(m).reduce((k, txt) => k + X.headings(txt).filter(h => h.n >= 1 && h.n <= m.pages.length).length, 0);
            headsB.hidden = !n; headsB.textContent = `✂ ${i18n('Couper aux titres de page écrits ({n})', {n})}`; headsB.title = i18n('Le texte qui suit « Page 2 » va dans la page 2 (le titre s’en va)'); };
        const change = fn => { const before = clone(m.pages); if (fn() === false) { m.pages = before; return; } hist.push(before); sel = null; paint(); };
        paint();
        box.addEventListener('select', e => { const ta = e.target.closest?.('[data-apn-ta]'); if (ta) sel = {i: Number(ta.dataset.apnTa), a: ta.selectionStart, b: ta.selectionEnd}; }, true);
        ['mouseup', 'keyup', 'touchend', 'focusin'].forEach(ev => box.addEventListener(ev, e => { const ta = e.target.closest?.('[data-apn-ta]'); if (ta) sel = {i: Number(ta.dataset.apnTa), a: ta.selectionStart, b: ta.selectionEnd}; }));
        dg.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            if ('apnRev' in d) return change(() => X.reverse(m));
            if ('apnHeads' in d) return change(() => X.splitAtHeadings(m) > 0);
            if ('apnUndo' in d) { if (hist.length) { m.pages = hist.pop(); paint(); } return; }
            if (d.apnUp) { const i = Number(d.apnUp); return change(() => X.movePage(m, i, i - 1)); }
            if (d.apnDown) { const i = Number(d.apnDown); return change(() => X.movePage(m, i, i + 1)); }
            if (d.apnTo) { const [i, j] = d.apnTo.split(':').map(Number), ta = box.querySelector(`[data-apn-ta="${i}"]`), len = ta?.value.length || 0;
                let a = 0, z = len; if (sel && sel.i === i) { a = Math.min(sel.a, sel.b); z = sel.a === sel.b ? len : Math.max(sel.a, sel.b); }
                if (!ta?.value.slice(a, z).trim()) return toast(i18n('Choisis d’abord un passage dans le texte de cette page.'), 'error');
                return change(() => X.moveText(m, i, a, z, j)); }
        });
        // ⠿ glisser le texte d'une page sur une autre
        box.addEventListener('dragstart', e => { const g = e.target.closest?.('[data-apn-grip]'); if (!g) return; drag = Number(g.dataset.apnGrip); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(drag)); } catch (_) {} g.closest('.apn-txt')?.classList.add('is-drag'); });
        box.addEventListener('dragover', e => { if (drag < 0) return; const r = e.target.closest?.('[data-apn-txt]'); if (!r) return; e.preventDefault(); box.querySelectorAll('.apn-txt.is-over').forEach(x => x.classList.remove('is-over')); r.classList.add('is-over'); });
        box.addEventListener('drop', e => { if (drag < 0) return; const r = e.target.closest?.('[data-apn-txt]'); e.preventDefault(); const from = drag; drag = -1; if (!r) return paint(); const to = Number(r.dataset.apnTxt); if (to === from) return paint(); change(() => X.movePage(m, from, to)); });
        box.addEventListener('dragend', () => { if (drag >= 0) { drag = -1; paint(); } });
        return dg;
    }
    ext.txRepartir = {open: openRepartir};
    // 📑 dans Édition (un seul texte sur plusieurs pages) ; aussi dans le menu ⋯ des pages
    ext.txMenus = ext.txMenus || [];
    ext.txMenus.push((menu, plug) => (menu === 'Édition' && !ro() && plug.repartir?.can() ? [{icon: '📑', label: `${i18n('Répartir en pages')}…`, run: () => plug.repartir.open()}] : []));
})();
