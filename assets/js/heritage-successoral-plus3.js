/* LCNDA — ⚖️ Successoral, dix outils de plus : l'onglet « 🧰 Boîte à outils » d'un dossier de succession.
 *  🏦 Comptes et contrats oubliés (liste de contrôle, demandes, liens ↗ Ciclade et Agira : rien n'est envoyé) ·
 *  🌍 Héritiers à l'étranger (pays, apostille, traduction assermentée, consulat ; état) · 🏠 Biens en indivision (quotes-parts,
 *  somme = 1 sinon un avertissement) · 🏚 Succession vacante (étapes, liens ↗ service-public.fr) · 💼 Rentabilité du dossier ·
 *  🗄 Conservation et purge après la clôture (RGPD ; « ↶ Annuler » pendant 15 minutes, jamais de question) ·
 *  ⚱️ Concessions funéraires · 🧾 Dettes et créanciers (total et actif) · 🤝 Désaccords entre héritiers (journal daté, médiation) ·
 *  🧭 Tournée de visites (ordre, impression, plan à la commune d'après la base : aucune adresse envoyée en ligne).
 * Aussi : ⋯ de la page des successions → « 🗄 Dossiers à purger (RGPD) » ; 📁 Dossier → bandeau quand la fin de conservation est passée.
 * Branché sur les outils de plus (LCNDA_EXT.succPlus2 : tabs, tab, after, boardMore) ; réglages dans « Outils du dossier : réglages ».
 * Calculs sans écran : heritage-successoral-plus3-core.js ; serveur : lib/successoral_plus3.php ; essai : tests/test-successoral-plus3.js.
 * Mode consultation et invités : rien (la page des successions n'y est pas montrée ; le serveur refuse tout).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, S = () => window.LCNDA_SUCC_CORE, C2 = () => window.LCNDA_SUCC_P2, C = () => window.LCNDA_SUCC_P3;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SP = ext.succPlus2 = ext.succPlus2 || {};
    const P3 = ext.succPlus3 = ext.succPlus3 || {};
    const H = () => SP.h;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const hidden = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const toast = (...a) => A().toast(...a);
    const get = (op, q) => H().get(op, q), post = b => H().post(b);
    const money = c => (c == null ? '—' : H().money(c));
    const eurIn = c => (c == null || c === '' ? '' : (Number(c) / 100).toFixed(2).replace('.', ','));
    const cents = t => (String(t ?? '').trim() === '' ? null : C2().cents(t));
    const badge = (t, k) => H().badge(t, k);
    const fmtDate = d => (d ? H().fmtDate(d) : '');
    const today = () => H().today();
    const reload = () => H().reload();
    const cfg = () => SP.cfg();
    const ck = (label, attrs, on) => H().ck(label, attrs, on);
    const optL = (list, v) => i18n((list.find(o => o[0] === v) || list[0] || ['', ''])[1]);
    const TAB = ['boite', '🧰 Boîte à outils'];
    const TKEY = 'lcnda-succ-p3-tool';
    const ro = D => !!(D.archived || D.state === 'archive' || D.p3?.keep?.purged_at);
    const heirs = R => (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
    const out = (href, label) => `<a class="sp3-out" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
    let tool = (() => { try { const v = localStorage.getItem(TKEY); return C().TOOLS.some(t => t[0] === v) ? v : 'compte'; } catch (_) { return 'compte'; } })();

    /* ═════ Les champs de chaque outil (une liste de lignes) ═════ */
    const FIELDS = () => {
        const K = C();
        return {
            compte: [{k: 'kind', t: 'select', l: 'Sorte', o: K.ACC_KINDS}, {k: 'org', t: 'text', l: 'Banque, assureur, organisme', req: 1, ph: 'ex. : Banque VALOMBRE, agence de Tulle'}, {k: 'ref', t: 'text', l: 'Référence (n° de compte ou de contrat, si connu)', max: 120},
                {k: 'status', t: 'select', l: 'Où en est la demande', o: K.ACC_STATUS}, {k: 'asked_on', t: 'date', l: 'Demandé le'}, {k: 'answer_on', t: 'date', l: 'Réponse le'}, {k: 'amount_cents', t: 'money', l: 'Montant trouvé (€, facultatif)'}, {k: 'note', t: 'multi', l: 'Note'}],
            etranger: [{k: 'person_id', t: 'heir', l: 'Héritier'}, {k: 'name', t: 'text', l: 'Ou un nom tapé', ph: 'ex. : Claire DURAND'}, {k: 'country', t: 'text', l: 'Pays où il vit', req: 1, max: 100, ph: 'ex. : Canada'},
                {k: 'needs', t: 'checks', l: 'Pièces à obtenir', o: K.ABROAD_PIECES}, {k: 'done', t: 'checks', l: 'Pièces reçues', o: K.ABROAD_PIECES}, {k: 'status', t: 'select', l: 'État', o: K.ABROAD_STATUS}, {k: 'note', t: 'multi', l: 'Note (consulat, traducteur, délais annoncés…)'}],
            bien: [{k: 'label', t: 'text', l: 'Le bien', req: 1, ph: 'ex. : Maison de Naves, 3 rue Basse'}, {k: 'kind', t: 'select', l: 'Sorte', o: K.BIEN_KINDS}, {k: 'value_cents', t: 'money', l: 'Valeur estimée (€, facultatif)'}, {k: 'parts', t: 'parts', l: 'Les indivisaires et leur quote-part'}, {k: 'note', t: 'multi', l: 'Note'}],
            conc: [{k: 'cimetiere', t: 'text', l: 'Cimetière', req: 1, ph: 'ex. : Cimetière de Naves'}, {k: 'emplacement', t: 'text', l: 'Emplacement (carré, allée, n°)', max: 120}, {k: 'titulaire', t: 'text', l: 'Titulaire de la concession'},
                {k: 'ayants', t: 'multi', l: 'Ayants droit (une ligne par personne)'}, {k: 'duree', t: 'select', l: 'Durée', o: K.CONC_DUREE}, {k: 'debut', t: 'date', l: 'Début'}, {k: 'echeance', t: 'date', l: 'Échéance (vide : calculée d’après le début et la durée)'}, {k: 'note', t: 'multi', l: 'Note'}],
            dette: [{k: 'creancier', t: 'text', l: 'Créancier', req: 1, ph: 'ex. : Trésor public, EHPAD, banque'}, {k: 'nature', t: 'text', l: 'Nature de la dette'}, {k: 'amount_cents', t: 'money', l: 'Montant (€)'},
                {k: 'status', t: 'select', l: 'État', o: K.DEBT_STATUS}, {k: 'due', t: 'date', l: 'Échéance'}, {k: 'note', t: 'multi', l: 'Note'}],
            desac: [{k: 'day', t: 'date', l: 'Date', def: today}, {k: 'subject', t: 'text', l: 'Le point de désaccord', req: 1, max: 300, ph: 'ex. : la vente de la maison de Naves'}, {k: 'parties', t: 'text', l: 'Entre qui', max: 300},
                {k: 'step', t: 'select', l: 'Étape', o: K.DISPUTE_STEPS}, {k: 'status', t: 'select', l: 'État', o: K.DISPUTE_STATUS}, {k: 'note', t: 'multi', l: 'Ce qui a été dit ou décidé'}],
            visite: [{k: 'who', t: 'text', l: 'Qui ou quoi', req: 1, ph: 'ex. : Mairie de Naves, M. LACOMBE'}, {k: 'purpose', t: 'text', l: 'Pourquoi', max: 300}, {k: 'address', t: 'multi', l: 'Adresse (tapée par toi)', max: 300, rows: 2},
                {k: 'cp', t: 'text', l: 'Code postal', max: 10}, {k: 'city', t: 'text', l: 'Commune', max: 120}, {k: 'when', t: 'date', l: 'Quand'}, {k: 'done', t: 'bool', l: 'Visite faite'}],
        };
    };
    const TITLES = {compte: ['＋ Une demande', '✎ Modifier la demande'], etranger: ['＋ Un héritier à l’étranger', '✎ Modifier'], bien: ['＋ Un bien en indivision', '✎ Modifier le bien'], conc: ['＋ Une concession', '✎ Modifier la concession'],
        dette: ['＋ Une dette', '✎ Modifier la dette'], desac: ['＋ Un désaccord', '✎ Modifier'], visite: ['＋ Une visite', '✎ Modifier la visite']};

    function fieldHtml(f, v, R) {
        const lab = esc(i18n(f.l)), ph = f.ph ? ` placeholder="${esc(i18n(f.ph))}"` : '';
        switch (f.t) {
            case 'text': return `<label>${lab}<input name="${f.k}" maxlength="${f.max || 200}" value="${esc(v ?? '')}"${f.req ? ' required' : ''}${ph}></label>`;
            case 'multi': return `<label>${lab}<textarea name="${f.k}" rows="${f.rows || 3}" maxlength="${f.max || 1000}"${ph}>${esc(v ?? '')}</textarea></label>`;
            case 'date': return `<label>${lab}<input type="date" name="${f.k}" value="${esc(v ?? (f.def ? f.def() : ''))}"></label>`;
            case 'money': return `<label>${lab}<input name="${f.k}" inputmode="decimal" value="${esc(eurIn(v))}" placeholder="0,00"></label>`;
            case 'select': return `<label>${lab}<select name="${f.k}">${f.o.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>`;
            case 'heir': return `<label>${lab}<select name="${f.k}"><option value="">—</option>${heirs(R).map(h => `<option value="${h.id}"${Number(v) === h.id ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>`;
            case 'bool': return ck(i18n(f.l), `name="${f.k}"`, !!v);
            case 'checks': return `<fieldset class="sp3-checks"><legend>${lab}</legend>${f.o.map(([k, l]) => ck(i18n(l), `data-sp3-ck="${f.k}" value="${esc(k)}"`, (v || []).includes(k))).join('')}</fieldset>`;
            case 'parts': return `<fieldset class="sp3-parts-box"><legend>${lab}</legend><div class="sp3-parts" data-sp3-parts>${(v?.length ? v : [{}, {}]).map(partRow).join('')}</div>
                <div class="succ-acts"><button type="button" class="button small secondary" data-sp3-part-add>＋ ${esc(i18n('Un indivisaire'))}</button>${heirs(R).length ? `<button type="button" class="button small secondary" data-sp3-part-fill>↧ ${esc(i18n('Les parts de la dévolution'))}</button>` : ''}</div>
                <p class="sp3-sum" data-sp3-sum aria-live="polite"></p><p class="ui-hint">${esc(i18n('Une quote-part s’écrit 1/3, 50 % ou 0,25. Ensemble, elles doivent faire 1.'))}</p>
                <datalist id="sp3-heirs">${heirs(R).map(h => `<option value="${esc(h.name)}"></option>`).join('')}</datalist></fieldset>`;
        }
        return '';
    }
    const partRow = p => `<div class="sp3-part"><input data-p="name" list="sp3-heirs" maxlength="200" value="${esc(p.name || '')}" aria-label="${esc(i18n('Indivisaire'))}" placeholder="${esc(i18n('Indivisaire'))}"><input data-p="frac" maxlength="30" value="${esc(p.frac || '')}" aria-label="${esc(i18n('Quote-part'))}" placeholder="1/3" inputmode="decimal"><button type="button" class="icon-button small" data-sp3-part-del aria-label="${esc(i18n('Retirer'))}" title="${esc(i18n('Retirer'))}">✕</button></div>`;
    function readForm(t, f, R) {
        const o = {};
        for (const x of FIELDS()[t]) {
            if (x.t === 'checks') o[x.k] = [...f.querySelectorAll(`[data-sp3-ck="${x.k}"]:checked`)].map(c => c.value);
            else if (x.t === 'bool') o[x.k] = f.querySelector(`[name="${x.k}"]`)?.checked ? 1 : 0;
            else if (x.t === 'money') { const c = cents(f[x.k].value); if (c === null && f[x.k].value.trim()) throw new Error(i18n('Montant incorrect.')); o[x.k] = c; }
            else if (x.t === 'parts') o[x.k] = readParts(f, R);
            else if (x.t === 'heir') o[x.k] = Number(f[x.k].value) || null;
            else o[x.k] = f[x.k]?.value ?? '';
        }
        return o;
    }
    const readParts = (box, R) => [...box.querySelectorAll('.sp3-part')].map(r => { const name = r.querySelector('[data-p=name]').value.trim(), h = heirs(R).find(x => x.name === name); return {name, frac: r.querySelector('[data-p=frac]').value.trim(), person_id: h ? h.id : null}; }).filter(p => p.name || p.frac);
    const sumHtml = parts => {
        const s = C().shareSum(parts);
        if (s.empty) return `<span class="muted">${esc(i18n('Pas encore d’indivisaire.'))}</span>`;
        if (s.ok) return badge(i18n('Total : 1 ✓'), 'green');
        const why = s.bad.length ? i18n('{n} quote(s)-part(s) illisible(s) ou vide(s)', {n: s.bad.length}) : s.missing ? i18n('il manque {f}', {f: s.missing}) : i18n('{f} de trop', {f: s.over});
        return `<span class="sp3-warn">⚠️ ${esc(i18n('Les quotes-parts font {s} : {why}.', {s: s.sum, why}))}</span>`;
    };

    function itemDialog(D, R, t, x = null) {
        const F = FIELDS()[t];
        ext.openDialog({eyebrow: `${(C().TOOLS.find(k => k[0] === t) || [])[1] || '🧰'} ${D.number}`, title: i18n(TITLES[t][x ? 1 : 0]), wide: t === 'bien' || t === 'etranger', submitLabel: i18n('Enregistrer'),
            body: `<div class="succ-form sp3-form">${F.map(f => fieldHtml(f, x ? x[f.k] : (f.t === 'select' ? f.o[0][0] : null), R)).join('')}</div>`,
            onOpen: dlg => {
                const box = dlg.querySelector('[data-sp3-parts]'); if (!box) return;
                const paint = () => { const s = dlg.querySelector('[data-sp3-sum]'); if (s) s.innerHTML = sumHtml(readParts(dlg, R)); };
                paint(); dlg.addEventListener('input', paint);
                dlg.addEventListener('click', e => {
                    if (e.target.closest('[data-sp3-part-add]')) { box.insertAdjacentHTML('beforeend', partRow({})); box.lastElementChild.querySelector('input')?.focus(); paint(); }
                    const del = e.target.closest('[data-sp3-part-del]'); if (del) { del.closest('.sp3-part')?.remove(); paint(); }
                    if (e.target.closest('[data-sp3-part-fill]')) { box.innerHTML = heirs(R).map(h => partRow({name: h.name, frac: h.share})).join(''); paint(); }
                });
            },
            onSubmit: async f => {
                let data; try { data = readForm(t, f, R); } catch (e) { toast(e.message, 'error'); return false; }
                let r; try { r = await post({op: 'p3_item_save', case_id: D.id, tool: t, id: x?.id || 0, data}); } catch (e) { toast(e.message, 'error'); return false; }
                if (x) A().undoToast(i18n('Ligne modifiée'), {undo: async () => { await post({op: 'p3_item_undo_edit', case_id: D.id, tool: t, id: x.id, prev: r.prev}); reload(); }});
                else A().undoToast(i18n('Ligne ajoutée'), {undo: async () => { await post({op: 'p3_item_delete', case_id: D.id, id: r.id}); reload(); }});
                reload();
            }});
    }

    /* ═════ Les cartes de chaque outil ═════ */
    const acts = (D, t, x, extra = '') => (ro(D) ? '' : `<div class="sp3-act">${extra}<button type="button" class="icon-button small" data-sp3-edit="${t}:${x.id}" aria-label="${esc(i18n('✎ Modifier'))}" title="${esc(i18n('✎ Modifier'))}">✎</button><button type="button" class="icon-button small" data-sp3-del="${x.id}" aria-label="${esc(i18n('Supprimer'))}" title="${esc(i18n('Supprimer'))}">🗑</button></div>`);
    const note = x => (x.note ? `<p class="sp3-note">${esc(x.note)}</p>` : '');
    const list = (D, t, items, card, empty) => (items.length ? `<ul class="sp3-list" data-sp3-list="${t}">${items.map(x => `<li class="sp3-card" data-sp3-item="${x.id}">${card(x)}${acts(D, t, x, t === 'visite' ? moveBtns(x, items) : '')}</li>`).join('')}</ul>` : A().empty(i18n(empty), {icon: (C().TOOLS.find(k => k[0] === t) || [])[1]}));
    const addBtn = (D, t) => (ro(D) ? '' : `<button type="button" class="button small" data-sp3-add="${t}">${esc(i18n(TITLES[t][0]))}</button>`);
    const box = (k, title, actions, inner, hint = '') => { const T = C().TOOLS.find(x => x[0] === k); return `<section class="succ-box sp3-box" data-sp3-box="${k}"><div class="succ-box-head"><h3>${T ? T[1] : ''} ${esc(i18n(title || T[2]))}</h3><div class="succ-acts">${actions}</div></div>${inner}${hint ? `<p class="ui-hint">${hint}</p>` : ''}</section>`; };
    const STAT_K = {trouve: 'green', rien: 'grey', demande: 'blue', attente: 'yel', a_chercher: 'grey', termine: 'green', recu: 'blue', en_cours: 'yel', a_faire: 'grey', payee: 'green', contestee: 'red', declaree: 'blue', a_verifier: 'yel', resolu: 'green', apaise: 'blue', ouvert: 'yel'};

    function panelCompte(D) {
        const K = C(), acc = D.p3.accounts || {}, items = D.p3.items.compte || [];
        const check = `<ul class="sp3-checklist">${K.ACCOUNTS.map(([k, l, link]) => `<li>${ck(i18n(l), `data-sp3-acc="${k}"${ro(D) ? ' disabled' : ''}`, !!acc[k])}${acc[k] ? ` <small class="muted">${esc(i18n('vérifié le {d}', {d: fmtDate(acc[k])}))}</small>` : ''}${link ? ` ${out(K.LINKS[link], link === 'ciclade' ? 'Ciclade' : 'Agira')}` : ''}</li>`).join('')}</ul>`;
        const card = x => `<div class="sp3-line"><b data-sp2-name>${esc(x.org)}</b> ${badge(optL(K.ACC_STATUS, x.status), STAT_K[x.status])}</div>
            <div class="sp3-meta">${esc(optL(K.ACC_KINDS, x.kind))}${x.ref ? ` · ${esc(i18n('réf.'))} ${esc(x.ref)}` : ''}${x.asked_on ? ` · ${esc(i18n('demandé le {d}', {d: fmtDate(x.asked_on)}))}` : ''}${x.answer_on ? ` · ${esc(i18n('réponse le {d}', {d: fmtDate(x.answer_on)}))}` : ''}${x.amount_cents != null ? ` · ${esc(money(x.amount_cents))}` : ''}</div>${note(x)}`;
        return box('compte', '', '', `<h4>${esc(i18n('Où chercher'))}</h4>${check}`, esc(i18n('Les liens ↗ ouvrent le site officiel dans ton navigateur : l’app n’envoie rien et ne remplit rien. FICOBA et FICOVIE se demandent par le notaire.')))
            + box('compte', 'Suivi des demandes', addBtn(D, 'compte'), list(D, 'compte', items, card, 'Aucune demande notée.'));
    }
    function panelEtranger(D, R) {
        const K = C(), items = D.p3.items.etranger || [];
        const card = x => { const need = x.needs || [], done = (x.done || []).filter(k => need.includes(k)); const who = x.person_id ? H().nameOf(D, x.person_id) : x.name;
            return `<div class="sp3-line"><b data-sp2-name>${esc(who || '—')}</b> · ${esc(x.country)} ${badge(optL(K.ABROAD_STATUS, x.status), STAT_K[x.status])} ${need.length ? badge(i18n('{a} / {b} pièces', {a: done.length, b: need.length}), done.length === need.length ? 'green' : 'grey') : ''}</div>
                ${need.length ? `<ul class="sp3-chips">${need.map(k => `<li class="${(x.done || []).includes(k) ? 'is-done' : ''}">${(x.done || []).includes(k) ? '✓' : '☐'} ${esc(optL(K.ABROAD_PIECES, k))}</li>`).join('')}</ul>` : ''}${note(x)}`; };
        const extra = x => (x.person_id && !ro(D) ? `<button type="button" class="button small secondary" data-succ-abroad="${x.person_id}">✉️ ${esc(i18n('Lettre dans la langue du pays'))}</button>` : '');
        const body = items.length ? `<ul class="sp3-list" data-sp3-list="etranger">${items.map(x => `<li class="sp3-card" data-sp3-item="${x.id}">${card(x)}${acts(D, 'etranger', x, extra(x))}</li>`).join('')}</ul>` : A().empty(i18n('Aucun héritier à l’étranger noté.'), {icon: '🌍'});
        return box('etranger', '', addBtn(D, 'etranger'), body, esc(i18n('Ce qu’il faut dépend du pays : l’apostille vaut pour les pays de la convention de La Haye, sinon la légalisation par le consulat. Demande au notaire ou au consulat ; l’app ne fait que suivre.')));
    }
    function panelBien(D) {
        const K = C(), items = D.p3.items.bien || [];
        const card = x => `<div class="sp3-line"><b>${esc(x.label)}</b> · ${esc(optL(K.BIEN_KINDS, x.kind))}${x.value_cents != null ? ` · ${esc(money(x.value_cents))}` : ''}</div>
                ${(x.parts || []).length ? `<ul class="sp3-parts-list">${x.parts.map(p => `<li><span data-sp2-name>${esc(p.name || '—')}</span><b>${esc(p.frac || '?')}</b>${x.value_cents != null && C().partValue(x.value_cents, p.frac) != null ? `<small class="muted">${esc(money(C().partValue(x.value_cents, p.frac)))}</small>` : ''}</li>`).join('')}</ul>` : ''}
                <p class="sp3-sumline">${sumHtml(x.parts || [])}</p>${note(x)}`;
        const bad = items.filter(x => !C().shareSum(x.parts || []).ok).length;
        return box('bien', '', addBtn(D, 'bien'), `${bad ? UI().notice('warn', i18n('{n} bien(s) dont les quotes-parts ne font pas 1 : à vérifier.', {n: bad})) : ''}${list(D, 'bien', items, card, 'Aucun bien en indivision noté.')}`,
            esc(i18n('L’app additionne les quotes-parts tapées ; elle ne fait aucun partage et ne calcule aucun droit.')));
    }
    function panelVacante(D) {
        const K = C(), v = D.p3.vac || {}, st = v.steps || {};
        const links = K.VAC_SEARCH.map(q => out(S().lawSearchUrl('sp', q), `Service-public.fr : ${i18n(q)}`)).join(' ');
        return box('vacante', '', '', `<div class="sp3-explain"><p>${esc(i18n('Une succession est dite vacante quand personne ne la réclame : aucun héritier connu, ou tous ont renoncé. Un curateur est alors nommé par le tribunal judiciaire : c’est en général le Domaine (le service de la DGFiP chargé des successions vacantes). Il fait l’inventaire, vend les biens, paie les créanciers, puis rend ses comptes.'))}</p>
                <p>${esc(i18n('Pour un généalogiste successoral : retrouver un héritier peut mettre fin à la vacance. Note ici où en est la procédure.'))}</p></div>
            <ol class="sp3-steps">${K.VAC_STEPS.map(([k, l]) => `<li class="${st[k] ? 'is-done' : ''}">${ck(i18n(l), `data-sp3-vac="${k}"${ro(D) ? ' disabled' : ''}`, !!st[k])}${st[k] ? `<input type="date" value="${esc(st[k])}" data-sp3-vacdate="${k}" aria-label="${esc(i18n('Date'))}"${ro(D) ? ' disabled' : ''}>` : ''}</li>`).join('')}</ol>
            <label class="sp3-wide">${esc(i18n('Note (tribunal, curateur, références)'))}<textarea rows="3" maxlength="2000" data-sp3-vacnote${ro(D) ? ' disabled' : ''}>${esc(v.note || '')}</textarea></label>
            <p class="sp3-links">${links}</p>`, esc(i18n('Les liens ↗ ouvrent la recherche de service-public.fr dans ton navigateur. L’app n’écrit aucun texte de loi et ne calcule aucun délai.')));
    }
    function panelRent(D) {
        const rent = D.p3.rent || {}, set = cfg();
        const comm = (D.p2?.funds || []).filter(f => f.sens === 'commission').reduce((s, f) => s + (Number(f.cents ?? f.amount_cents) || 0), 0);
        const r = C().rentability(D.fees, {rate: set.rent_rate, expected: rent.expected_cents, received: rent.received_cents, commissions: comm});
        const lv = {ok: ['Rentable', 'green'], thin: ['Juste : les honoraires couvrent les frais, pas tout le temps passé', 'yel'], loss: ['À perte : les frais dépassent les honoraires attendus', 'red'], unknown: ['Honoraires attendus à noter', 'grey']}[r.level];
        const tile = (l, v, sub = '') => `<div class="sp3-tile"><span>${esc(i18n(l))}</span><b>${esc(v)}</b>${sub ? `<small class="muted">${esc(sub)}</small>` : ''}</div>`;
        return box('rent', '', '', `<div class="sp3-tiles">${tile('Temps passé', i18n('{h} h {m} min', {h: r.hours, m: r.mins}), i18n('valeur : {v} à {r} € / h', {v: money(r.timeValue), r: set.rent_rate}))}${tile('Frais engagés', money(r.costs))}
                ${tile('Honoraires attendus', r.expected ? money(r.expected) : '—', r.expectedFrom === 'typed' ? i18n('tapés ci-dessous') : i18n('d’après les commissions notées (💶 Fonds)'))}${tile('Reste après les frais', money(r.net))}${tile('Gain par heure passée', r.perHour == null ? '—' : money(r.perHour))}${r.received != null ? tile('Déjà encaissé', money(r.received)) : ''}</div>
            <p class="sp3-verdict">${badge(i18n(lv[0]), lv[1])}</p>
            ${ro(D) ? '' : `<form class="succ-form sp3-rentform" data-sp3-rent><div class="sp3-grid"><label>${esc(i18n('Honoraires ou émoluments attendus (€)'))}<input name="expected" inputmode="decimal" value="${esc(eurIn(rent.expected_cents))}" placeholder="0,00"></label><label>${esc(i18n('Déjà encaissé (€)'))}<input name="received" inputmode="decimal" value="${esc(eurIn(rent.received_cents))}" placeholder="0,00"></label></div>
                <label>${esc(i18n('Note'))}<textarea name="note" rows="2" maxlength="1000">${esc(rent.note || '')}</textarea></label><div class="succ-acts"><button type="submit" class="button small">${esc(i18n('Enregistrer'))}</button></div></form>`}`,
            `${esc(i18n('Le temps et les frais viennent de 💶 Temps et frais. Un repère pour toi : rien n’est facturé ni envoyé.'))} ${H().setLink('rent_rate')}`);
    }
    const UND = 'lcnda-succ-p3-purge';
    const undoTok = id => { try { const o = JSON.parse(sessionStorage.getItem(UND) || '{}')[id]; return o && o.until > Date.now() ? o.token : ''; } catch (_) { return ''; } };
    const setUndoTok = (id, token, minutes) => { try { const o = JSON.parse(sessionStorage.getItem(UND) || '{}'); if (token) o[id] = {token, until: Date.now() + minutes * 6e4}; else delete o[id]; sessionStorage.setItem(UND, JSON.stringify(o)); } catch (_) {} };
    function panelKeep(D) {
        const k = D.p3.keep || {}, closed = ['clos', 'archive'].includes(D.state), tok = undoTok(D.id);
        const state = k.purged_at ? UI().notice('info', i18n('Données de travail purgées le {d}. Le numéro, le titre et le journal du dossier restent.', {d: fmtDate(k.purged_at)}))
            : !closed ? UI().notice('info', i18n('Le compte commence à la clôture du dossier (état « Clos »).'))
            : k.due ? UI().notice('warn', i18n('Fin de conservation passée depuis le {d} : les données de travail peuvent être purgées.', {d: fmtDate(k.until)}))
            : UI().notice('ok', i18n('Clos le {c} : à garder jusqu’au {d}.', {c: fmtDate(k.closed_on), d: fmtDate(k.until)}));
        const form = k.purged_at ? '' : `<form class="succ-form" data-sp3-keep><div class="sp3-grid"><label>${esc(i18n('Durée de conservation après la clôture (ans)'))}<input type="number" name="years" min="1" max="50" value="${esc(k.years_own ? k.years : '')}" placeholder="${esc(String(cfg().keep_years))}"></label>
            <label>${esc(i18n('Date de clôture (vide : d’après le journal)'))}<input type="date" name="closed_on" value="${esc(k.closed_typed || '')}"></label></div><div class="succ-acts"><button type="submit" class="button small secondary">${esc(i18n('Enregistrer'))}</button></div></form>`;
        const purge = !k.purged_at && closed ? `<div class="succ-acts sp3-purge"><button type="button" class="button small ${k.due ? '' : 'secondary'} danger" data-sp3-purge="${D.id}">🧹 ${esc(i18n('Purger les données de travail'))}</button></div>` : '';
        const undo = tok ? `<div class="succ-acts"><button type="button" class="button small" data-sp3-purge-undo="${D.id}">↶ ${esc(i18n('Annuler la purge'))}</button></div>` : '';
        return box('keep', '', `<button type="button" class="button small secondary" data-sp3-purgelist>🗄 ${esc(i18n('Dossiers à purger'))}</button>`, `${state}${form}${purge}${undo}
            <details class="sp3-what"><summary>${esc(i18n('Ce que la purge efface, ce qui reste'))}</summary><ul><li>${esc(i18n('Effacé : la boîte à outils, le suivi des pièces, les échanges, les questionnaires, les vérifications du fichier des décès, la dernière adresse du défunt et les adresses des courriers.'))}</li>
            <li>${esc(i18n('Gardé : le numéro, le titre, le journal du dossier, les factures, et les fiches de la généalogie avec leurs actes.'))}</li><li>${esc(i18n('↶ Annuler reste possible pendant 15 minutes ; ensuite la purge est définitive.'))}</li></ul></details>`,
            `${esc(i18n('Règle du RGPD : ne garder les données personnelles que le temps nécessaire. L’app rappelle la date ; c’est toi qui purges.'))} ${H().setLink('keep_years')}`);
    }
    function panelConc(D) {
        const K = C(), items = D.p3.items.conc || [];
        const card = x => { const e = C().concEnd(x, today());
            const b = {perpetual: badge(i18n('Perpétuelle'), 'green'), unknown: badge(i18n('Échéance inconnue'), 'grey'), past: badge(i18n('Échue depuis le {d}', {d: fmtDate(e.end)}), 'red'), soon: badge(i18n('Échéance le {d}', {d: fmtDate(e.end)}), 'yel'), ok: badge(i18n('Échéance le {d}', {d: fmtDate(e.end)}), 'blue')}[e.state];
            return `<div class="sp3-line"><b>${esc(x.cimetiere)}</b>${x.emplacement ? ` · ${esc(x.emplacement)}` : ''} ${b}</div>
                <div class="sp3-meta">${esc(optL(K.CONC_DUREE, x.duree))}${x.debut ? ` · ${esc(i18n('depuis le {d}', {d: fmtDate(x.debut)}))}` : ''}${e.computed ? ` · <small>${esc(i18n('échéance calculée'))}</small>` : ''}</div>
                ${x.titulaire ? `<div class="sp3-meta">${esc(i18n('Titulaire'))} : <span data-sp2-name>${esc(x.titulaire)}</span></div>` : ''}${x.ayants ? `<div class="sp3-meta">${esc(i18n('Ayants droit'))} : <span class="sp3-pre">${esc(x.ayants)}</span></div>` : ''}${note(x)}`; };
        return box('conc', '', addBtn(D, 'conc'), list(D, 'conc', items, card, 'Aucune concession notée.'), esc(i18n('Le renouvellement se demande à la mairie de la commune du cimetière, en général dans les deux ans après l’échéance.')) + (window.LCNDA_EXT?.gia ? ` <button type="button" class="link-button" data-gia-go="preparer_apres:funeral">🕊️ ${esc(i18n('Mes volontés funéraires'))}</button>` : ''));
    }
    function panelDette(D) {
        const K = C(), items = D.p3.items.dette || [];
        const s = C().debts(items, D.p3.actif, D.p3.items.bien, D.p3.items.compte);
        const card = x => `<div class="sp3-line"><b>${esc(x.creancier)}</b> · ${esc(money(x.amount_cents))} ${badge(optL(K.DEBT_STATUS, x.status), STAT_K[x.status])}</div><div class="sp3-meta">${esc(x.nature)}${x.due ? ` · ${esc(i18n('échéance le {d}', {d: fmtDate(x.due)}))}` : ''}</div>${note(x)}`;
        const sum = `<div class="sp3-tiles"><div class="sp3-tile"><span>${esc(i18n('Restant dû'))}</span><b>${esc(money(s.open))}</b>${s.contested ? `<small class="muted">${esc(i18n('dont contesté : {m}', {m: money(s.contested)}))}</small>` : ''}</div><div class="sp3-tile"><span>${esc(i18n('Déjà payé'))}</span><b>${esc(money(s.paid))}</b></div>
            <div class="sp3-tile"><span>${esc(i18n('Actif connu'))}</span><b>${esc(money(s.actif))}</b><small class="muted">${esc(s.actifTyped ? i18n('tapé') : i18n('estimé : biens + comptes trouvés'))}</small></div><div class="sp3-tile${s.over ? ' is-bad' : ''}"><span>${esc(i18n('Actif − dettes'))}</span><b>${esc(money(s.balance))}</b></div></div>
            ${s.over ? UI().notice('warn', i18n('Les dettes connues dépassent l’actif connu : parles-en au notaire avant toute acceptation (acceptation à concurrence de l’actif net, renonciation). L’app ne décide rien.')) : ''}
            ${ro(D) ? '' : `<form class="sp3-actif" data-sp3-actif><label>${esc(i18n('Actif connu (€, vide : estimé)'))}<input name="actif" inputmode="decimal" value="${esc(eurIn(D.p3.actif))}" placeholder="${esc(eurIn(s.actifGuess))}"></label><button type="submit" class="button small secondary">${esc(i18n('Enregistrer'))}</button></form>`}`;
        return box('dette', '', addBtn(D, 'dette'), sum + list(D, 'dette', items, card, 'Aucune dette notée.'));
    }
    function panelDesac(D) {
        const K = C(), items = [...(D.p3.items.desac || [])].sort((a, b) => String(b.day).localeCompare(String(a.day)) || b.id - a.id);
        const card = x => { const i = K.DISPUTE_STEPS.findIndex(s => s[0] === x.step);
            return `<div class="sp3-line"><b>${esc(fmtDate(x.day) || '—')}</b> · ${esc(x.subject)} ${badge(optL(K.DISPUTE_STATUS, x.status), STAT_K[x.status])}</div>${x.parties ? `<div class="sp3-meta" data-sp2-name>${esc(x.parties)}</div>` : ''}
                <ol class="sp3-track" aria-label="${esc(i18n('Étape'))}">${K.DISPUTE_STEPS.filter(s => s[0] !== 'juge' || x.step === 'juge').map(([k, l], j) => `<li class="${j < i ? 'is-done' : ''}${k === x.step ? ' is-on' : ''}">${esc(i18n(l))}</li>`).join('')}</ol>${note(x)}`; };
        const open = items.filter(x => x.status !== 'resolu').length;
        return box('desac', '', addBtn(D, 'desac'), `${items.length ? `<p>${badge(i18n('{n} en cours', {n: open}), open ? 'yel' : 'green')}</p>` : ''}${list(D, 'desac', items, card, 'Aucun désaccord noté.')}`,
            esc(i18n('Un journal daté des points de désaccord. Le médiateur ou le notaire aide à trouver un accord ; l’app ne prend parti pour personne.')));
    }
    const moveBtns = (x, items) => { const i = items.findIndex(y => y.id === x.id); return `<button type="button" class="icon-button small" data-sp3-move="${x.id}:-1" aria-label="${esc(i18n('Monter'))}" title="${esc(i18n('Monter'))}"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" class="icon-button small" data-sp3-move="${x.id}:1" aria-label="${esc(i18n('Descendre'))}" title="${esc(i18n('Descendre'))}"${i === items.length - 1 ? ' disabled' : ''}>↓</button>`; };
    function panelVisite(D) {
        const items = D.p3.items.visite || [];
        const card = x => `<div class="sp3-line"><span class="sp3-num">${items.indexOf(x) + 1}</span><b data-sp2-name>${esc(x.who)}</b>${x.done ? ` ${badge(i18n('Faite'), 'green')}` : ''}${x.when ? ` ${badge(fmtDate(x.when), 'blue')}` : ''}</div>
            ${x.purpose ? `<div class="sp3-meta">${esc(x.purpose)}</div>` : ''}${x.address || x.city ? `<div class="sp3-meta sp2-addr sp3-pre">${esc([x.address, [x.cp, x.city].filter(Boolean).join(' ')].filter(Boolean).join('\n'))}</div>` : ''}`;
        const mapOn = cfg().tour_map === 'commune';
        return box('visite', '', `${addBtn(D, 'visite')}${items.length ? `<button type="button" class="button small secondary" data-sp3-tour-print>🖨 ${esc(i18n('Imprimer la tournée'))}</button>` : ''}`,
            `${list(D, 'visite', items, card, 'Aucune visite prévue.')}${mapOn && items.length ? `<div class="sp3-map" data-sp3-map>${UI().spinner(i18n('Lecture…'))}</div>` : ''}`,
            `${esc(i18n('Les adresses sont tapées par toi et restent dans l’app. Le plan place chaque commune d’après la base déjà dans l’app : rien n’est envoyé en ligne.'))} ${H().setLink('tour_map')}`);
    }
    async function paintMap(el, D) {
        let r; try { r = await get('p3_tour_map', {case_id: D.id}); } catch (e) { el.innerHTML = UI().notice('error', e.message); return; }
        if (!el.isConnected) return;
        if (!r.points.length) { el.innerHTML = `${window.LCNDA_APP.empty(i18n('Aucune commune de la tournée n’est dans la base de l’app : pas de plan.'))}`; return; }
        const W = 640, Hh = 420, lats = r.points.map(p => p.lat), lons = r.points.map(p => p.lon);
        let [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
        const pad = Math.max(0.05, (b - a) * 0.15, (d - c) * 0.15); a -= pad; b += pad; c -= pad; d += pad;
        const k = Math.cos((a + b) / 2 * Math.PI / 180), s = Math.min(W / ((d - c) * k), Hh / (b - a));
        const X = lon => (lon - c) * k * s + (W - (d - c) * k * s) / 2, Y = lat => (b - lat) * s + (Hh - (b - a) * s) / 2;
        const pts = r.points.map(p => `${X(p.lon).toFixed(1)},${Y(p.lat).toFixed(1)}`).join(' ');
        el.innerHTML = `<svg class="sp2-map sp3-tourmap" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(i18n('Plan de la tournée'))}"><rect width="${W}" height="${Hh}" class="sp2-map-bg"/>
            <polyline points="${pts}" class="sp3-route"/>${r.points.map(p => `<g class="sp2-map-pt"><circle cx="${X(p.lon).toFixed(1)}" cy="${Y(p.lat).toFixed(1)}" r="13"/><text x="${X(p.lon).toFixed(1)}" y="${(Y(p.lat) + 4).toFixed(1)}" text-anchor="middle" class="sp2-map-n">${p.n}</text><text x="${(X(p.lon) + 16).toFixed(1)}" y="${(Y(p.lat) - 12).toFixed(1)}" class="sp2-map-label">${esc(p.city)}</text></g>`).join('')}</svg>
            ${r.off.length ? `<p class="ui-hint">${esc(i18n('Pas sur le plan (commune absente de la base) : {l}', {l: r.off.map(o => `n° ${o.n}${o.city ? ` (${o.city})` : ''}`).join(', ')}))}</p>` : ''}`;
    }
    function printTour(D) {
        const items = D.p3.items.visite || [];
        UI().openPrintDialog({title: i18n('Tournée de visites — dossier {n}', {n: D.number}), key: 'succ-tour', paper: 'A4', photos: false, html: C().tourHtml(items, {title: i18n('Tournée de visites — dossier {n}', {n: D.number}), T: i18n, fmtDate})});
        post({op: 'p3_print', what: 'tour', case_id: D.id}).catch(() => {});
    }

    /* ═════ L'onglet ═════ */
    const counts = D => { const it = D.p3?.items || {}, o = {};
        for (const k of ['compte', 'etranger', 'bien', 'conc', 'dette', 'desac', 'visite']) if ((it[k] || []).length) o[k] = String(it[k].length);
        const vs = Object.keys(D.p3?.vac?.steps || {}).length; if (vs) o.vacante = `${vs} / ${C().VAC_STEPS.length}`;
        if (D.p3?.keep?.due) o.keep = '!';
        if ((it.bien || []).some(b => !C().shareSum(b.parts || []).ok)) o.bien = `${o.bien || ''} ⚠️`;
        return o; };
    function render(body, D, R) {
        if (hidden() || !D) { body.innerHTML = ''; return; }
        if (!D.p3?.items) { body.innerHTML = UI().notice('info', i18n('Boîte à outils indisponible pour ce dossier.')); return; }
        const n = counts(D);
        const nav = `<div class="sp3-nav" role="group" aria-label="${esc(i18n('Outils du dossier'))}">${C().TOOLS.map(([k, ic, l]) => `<button type="button" class="sp3-navbtn${k === tool ? ' is-on' : ''}" data-sp3-tool="${k}" aria-pressed="${k === tool}"><span aria-hidden="true">${ic}</span><span>${esc(i18n(l))}</span>${n[k] ? `<b class="succ-k">${esc(n[k])}</b>` : ''}</button>`).join('')}</div>`;
        const P = {compte: panelCompte, etranger: panelEtranger, bien: panelBien, vacante: panelVacante, rent: panelRent, keep: panelKeep, conc: panelConc, dette: panelDette, desac: panelDesac, visite: panelVisite}[tool] || panelCompte;
        body.innerHTML = `<div class="sp3" data-sp3="${D.id}">${nav}<div class="sp3-panel" data-sp3-panel="${tool}">${ro(D) && tool !== 'keep' ? UI().notice('info', i18n('Dossier archivé ou purgé : lecture seule.')) : ''}${P(D, R)}</div></div>`;
        const m = body.querySelector('[data-sp3-map]'); if (m) paintMap(m, D);
    }
    P3.render = render; P3.FIELDS = FIELDS; P3.tool = () => tool;
    P3.setTool = k => { if (!C().TOOLS.some(t => t[0] === k)) return; tool = k; try { localStorage.setItem(TKEY, k); } catch (_) {} };

    /* ═════ 🗄 Les dossiers à purger (⋯ de la page, et l'outil) ═════ */
    async function purgeListDialog() {
        let r; try { r = await get('p3_purge_list'); } catch (e) { return toast(e.message, 'error'); }
        const due = r.items.filter(x => x.due), later = r.items.filter(x => !x.due);
        const row = x => `<li class="sp3-card"><div class="sp3-line"><button type="button" class="table-link" data-succ-open="${x.id}">${esc(x.number)}</button> · ${esc(x.title)} ${x.due ? badge(i18n('à purger depuis le {d}', {d: fmtDate(x.until)}), 'red') : badge(i18n('à garder jusqu’au {d}', {d: fmtDate(x.until)}), 'grey')}</div>
            ${x.due ? `<div class="sp3-act"><button type="button" class="button small danger" data-sp3-purge="${x.id}">🧹 ${esc(i18n('Purger'))}</button></div>` : ''}</li>`;
        ext.openDialog({eyebrow: '🗄', title: i18n('Conservation des pièces : dossiers clos'), wide: true, submitLabel: i18n('Fermer'),
            body: `${due.length ? `<h4>${esc(i18n('Fin de conservation passée'))}</h4><ul class="sp3-list" data-sp3-due>${due.map(row).join('')}</ul>` : `<p>${badge(i18n('Aucun dossier à purger'), 'green')}</p>`}
                ${later.length ? `<h4>${esc(i18n('À garder encore'))}</h4><ul class="sp3-list">${later.map(row).join('')}</ul>` : ''}
                <p class="ui-hint">${esc(i18n('La date : clôture du dossier + la durée de conservation (réglage, ou celle du dossier). Chaque purge peut être annulée pendant 15 minutes.'))} ${H().setLink('keep_years')}</p>`,
            onOpen: d => d.addEventListener('click', async e => { const b = e.target.closest('[data-sp3-purge]'); if (!b) return; e.stopPropagation(); b.disabled = true; if (await purge(Number(b.dataset.sp3Purge))) b.closest('li')?.remove(); })});
    }
    P3.purgeListDialog = purgeListDialog;
    async function purge(caseId) {
        let r; try { r = await post({op: 'p3_purge', case_id: caseId}); } catch (e) { toast(e.message, 'error'); return false; }
        setUndoTok(caseId, r.token, r.minutes);
        A().undoToast(i18n('Données de travail purgées ({n} lignes). ↶ possible pendant {m} min.', {n: r.count, m: r.minutes}), {undo: async () => { await post({op: 'p3_purge_undo', case_id: caseId, token: r.token}); setUndoTok(caseId, ''); reload(); }});
        reload();
        return true;
    }
    P3.purge = purge;

    /* ═════ Branché sur les outils de plus ═════ */
    const prevTabs = SP.tabs, prevTab = SP.tab, prevAfter = SP.after, prevBoard = SP.boardMore;
    SP.tabs = T0 => { const T1 = prevTabs ? prevTabs(T0) : T0; return T1.some(t => t[0] === TAB[0]) ? T1 : [...T1, TAB]; };
    SP.tab = (k, body, D, R, P_) => (k === TAB[0] ? render(body, D, R) : prevTab?.(k, body, D, R, P_));
    SP.after = (tab, body, D, R, P_) => {
        prevAfter?.(tab, body, D, R, P_);
        if (tab !== 'dossier' || hidden() || !D?.p3?.keep?.due) return;
        body.insertAdjacentHTML('afterbegin', `<div class="sp3-keepband" data-sp3-keepband>${UI().notice('warn', i18n('🗄 Fin de conservation passée le {d} : les données de travail de ce dossier peuvent être purgées (RGPD).', {d: fmtDate(D.p3.keep.until)}))}<button type="button" class="button small secondary" data-sp3-goto="keep">🗄 ${esc(i18n('Voir'))}</button></div>`);
    };
    SP.boardMore = () => [...(prevBoard ? prevBoard() : []), `<button type="button" data-sp3-purgelist>🗄 ${esc(i18n('Dossiers à purger (RGPD)'))}</button>`];

    /* ═════ Les clics et les saisies ═════ */
    const saveMeta = async (D, key, value, msg) => {
        const prev = D.p3?.[key] ?? null;
        let r; try { r = await post({op: 'p3_meta_save', case_id: D.id, key, value}); } catch (e) { toast(e.message, 'error'); reload(); return false; }
        A().undoToast(i18n(msg), {undo: async () => { await post({op: 'p3_meta_save', case_id: D.id, key, value: r.prev ?? (key === 'actif' ? null : {})}); reload(); }});
        void prev; reload(); return true;
    };
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || hidden()) return;
        if (t.closest('[data-sp3-purgelist]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return purgeListDialog(); }
        const D = H()?.cur?.(); if (!D || !t.closest('[data-succ-case]')) return;
        const R = ext.successoral?.currentR?.();
        const tb = t.closest('[data-sp3-tool]'); if (tb) { P3.setTool(tb.dataset.sp3Tool); return reload(); }
        const go = t.closest('[data-sp3-goto]'); if (go) { P3.setTool(go.dataset.sp3Goto); return ext.successoral?.openCase?.(D.id, TAB[0]); }
        if (!D.p3) return;
        const ad = t.closest('[data-sp3-add]'); if (ad) return itemDialog(D, R, ad.dataset.sp3Add);
        const ed = t.closest('[data-sp3-edit]'); if (ed) { const [tk, id] = ed.dataset.sp3Edit.split(':'); const x = (D.p3.items[tk] || []).find(y => y.id === Number(id)); if (x) itemDialog(D, R, tk, x); return; }
        const dl = t.closest('[data-sp3-del]'); if (dl) { const id = Number(dl.dataset.sp3Del); try { await post({op: 'p3_item_delete', case_id: D.id, id}); } catch (err) { return toast(err.message, 'error'); } A().undoToast(i18n('Ligne supprimée'), {undo: async () => { await post({op: 'p3_item_restore', case_id: D.id, id}); reload(); }}); return reload(); }
        const mv = t.closest('[data-sp3-move]'); if (mv) { const [id, dir] = mv.dataset.sp3Move.split(':').map(Number); try { await post({op: 'p3_item_move', case_id: D.id, id, dir}); } catch (err) { return toast(err.message, 'error'); } A().undoToast(i18n('Ordre de la tournée changé'), {undo: async () => { await post({op: 'p3_item_move', case_id: D.id, id, dir: -dir}); reload(); }}); return reload(); }
        if (t.closest('[data-sp3-tour-print]')) return printTour(D);
        const pg = t.closest('[data-sp3-purge]'); if (pg && !t.closest('dialog')) { pg.disabled = true; return purge(Number(pg.dataset.sp3Purge)); }
        const pu = t.closest('[data-sp3-purge-undo]'); if (pu) { const tok = undoTok(D.id); try { await post({op: 'p3_purge_undo', case_id: D.id, token: tok}); } catch (err) { setUndoTok(D.id, ''); toast(err.message, 'error'); return reload(); } setUndoTok(D.id, ''); toast(i18n('↶ Purge annulée : les données de travail sont remises')); return reload(); }
    });
    document.addEventListener('change', e => {
        const t = e.target; if (!t.closest || hidden() || !t.closest('[data-sp3]')) return;
        const D = H().cur(); if (!D?.p3) return;
        const ac = t.closest('[data-sp3-acc]'); if (ac) { const v = {...(D.p3.accounts || {})}; if (ac.checked) v[ac.dataset.sp3Acc] = today(); else delete v[ac.dataset.sp3Acc]; return saveMeta(D, 'accounts', v, ac.checked ? 'Vérification notée' : 'Vérification décochée'); }
        const vs = t.closest('[data-sp3-vac]'), vd = t.closest('[data-sp3-vacdate]'), vn = t.closest('[data-sp3-vacnote]');
        if (vs || vd || vn) {
            const v = {steps: {...(D.p3.vac?.steps || {})}, note: D.p3.vac?.note || ''};
            if (vs) { if (vs.checked) v.steps[vs.dataset.sp3Vac] = today(); else delete v.steps[vs.dataset.sp3Vac]; }
            if (vd && vd.value) v.steps[vd.dataset.sp3Vacdate] = vd.value;
            if (vn) v.note = vn.value;
            return saveMeta(D, 'vac', v, vn ? 'Note enregistrée' : 'Étape notée');
        }
    });
    document.addEventListener('submit', e => {
        const f = e.target; if (!f.closest || !f.closest('[data-sp3]') || hidden()) return;
        e.preventDefault();
        const D = H().cur(); if (!D?.p3) return;
        const money_ = n => { const c = cents(f[n].value); if (c === null && f[n].value.trim()) { toast(i18n('Montant incorrect.'), 'error'); throw new Error('x'); } return c; };
        try {
            if (f.matches('[data-sp3-rent]')) return saveMeta(D, 'rent', {expected_cents: money_('expected'), received_cents: money_('received'), note: f.note.value}, 'Honoraires attendus enregistrés');
            if (f.matches('[data-sp3-actif]')) return saveMeta(D, 'actif', money_('actif'), 'Actif enregistré');
            if (f.matches('[data-sp3-keep]')) return saveMeta(D, 'keep', {years: Number(f.years.value) || 0, closed_on: f.closed_on.value}, 'Durée de conservation enregistrée');
        } catch (_) { /* montant refusé : déjà dit */ }
    });
})();
