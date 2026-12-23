/* LCNDA — ⚖️ Dossiers de succession, quatorze ajouts : l'onglet « 🧮 Succession » d'un dossier, et trois outils du cabinet.
 *  Onglet : 🧾 Inventaire (actif, passif, actif net → part de chacun en euros, avec le rapport des donations) · 🏡 Biens immobiliers
 *  (références cadastrales, ↗ cadastre de l'app) · 🛡 Assurances-vie (à part de la succession ; ↗ CGI art. 990 I et 757 B) ·
 *  🎁 Donations antérieures (rapportables ou non) · ✍️ Options des héritiers (↗ C. civ. art. 771) · 🧒 Mineurs et protégés
 *  (liste de contrôle) · 🔮 Et si… (le moteur de dévolution existant ; rien n'est gardé avant « Appliquer », puis ↶) ·
 *  📄 Brouillon 2705 (rubriques, à recopier ; ↗ impots.gouv.fr) · 📅 Rendez-vous (les 📞 Échanges, 🔔 un rappel de l'app) ·
 *  🗺 Pièces à obtenir (par mairie ou archives, petit plan, 📮 une lettre par service).
 *  🕓 Journal : la frise des échanges. Page des successions (⋯) : 📋 Modèles de dossier · 📊 Rentabilité · 📅 Rapport annuel.
 *  ＋ Ouvrir un dossier : le choix d'un modèle (étapes datées). Chaque geste : « ↶ Annuler », jamais de question.
 * Calculs sans écran : heritage-successoral-plus4-core.js ; serveur : lib/successoral_plus4.php ; essai : tests/test-successoral-plus4.js.
 * Mode consultation et invités : rien (la page des successions n'y est pas montrée ; le serveur refuse tout).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, C = () => window.LCNDA_SUCC_P4, C2 = () => window.LCNDA_SUCC_P2;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SP = ext.succPlus2 = ext.succPlus2 || {};
    const P4 = ext.succPlus4 = ext.succPlus4 || {};
    const H = () => SP.h;
    const OUT = () => ext.succOutils || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const hidden = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const toast = (...a) => A().toast(...a);
    const get = (op, q) => H().get(op, q).then(r => (r && r.result !== undefined ? r.result : r)), post = b => H().post(b);
    const money = c => (c == null ? '—' : H().money(c));
    const eurIn = c => (c == null || c === '' ? '' : (Number(c) / 100).toFixed(2).replace('.', ','));
    const cents = t => (String(t ?? '').trim() === '' ? null : C2().cents(t));
    const badge = (t, k) => H().badge(t, k);
    const fmtDate = d => (d ? H().fmtDate(d) : '');
    const today = () => H().today();
    const reload = () => H().reload();
    const ck = (label, attrs, on) => H().ck(label, attrs, on);
    const optL = (list, v) => i18n((list.find(o => o[0] === v) || list[0] || ['', ''])[1]);
    const TAB = ['succ4', '🧮 Succession'];
    const ro = D => !!(D.archived || D.state === 'archive' || D.p3?.keep?.purged_at);
    const heirs = R => (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
    const out = (href, label) => `<a class="sp3-out" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
    const nameOf = (D, id) => (id ? H().nameOf(D, id) : '');
    let tool = 'inv'; // l'outil ouvert : en mémoire seulement
    const sim = {caseId: 0, pid: 0, status: 'renonce'}; // 🔮 l'hypothèse en cours : rien n'est gardé
    let nextTpl = ''; // 📋 le modèle choisi dans « Modèles de dossier », proposé dans ＋ Ouvrir un dossier

    /* ═════ Les champs de chaque liste ═════ */
    const FIELDS = () => {
        const K = C();
        return {
            actif: [{k: 'kind', t: 'select', l: 'Sorte', o: K.INV_KINDS}, {k: 'label', t: 'text', l: 'Libellé', req: 1, ph: 'ex. : Livret A, véhicule, facture des pompes funèbres'}, {k: 'org', t: 'text', l: 'Banque, créancier ou organisme'},
                {k: 'amount_cents', t: 'money', l: 'Montant (€)'}, {k: 'proof', t: 'text', l: 'Justificatif (relevé, facture, estimation)'}, {k: 'note', t: 'multi', l: 'Note'}],
            immo: [{k: 'label', t: 'text', l: 'Le bien', req: 1, ph: 'ex. : Maison de Naves'}, {k: 'nature', t: 'select', l: 'Nature', o: K.IMMO_NATURE}, {k: 'commune', t: 'text', l: 'Commune', max: 120},
                {k: 'cp', t: 'text', l: 'Code postal', max: 10}, {k: 'section', t: 'text', l: 'Section cadastrale', max: 3, ph: 'AB'}, {k: 'numero', t: 'text', l: 'N° de parcelle', max: 5, ph: '123'},
                {k: 'value_cents', t: 'money', l: 'Valeur (€)'}, {k: 'to', t: 'parts', l: 'Qui le reçoit (quote-part)'}, {k: 'note', t: 'multi', l: 'Note'}],
            av: [{k: 'assureur', t: 'text', l: 'Assureur', req: 1, ph: 'ex. : Assurances VALOMBRE'}, {k: 'contrat', t: 'text', l: 'N° du contrat', max: 120}, {k: 'souscrit', t: 'date', l: 'Souscrit le'},
                {k: 'primes_avant', t: 'money', l: 'Primes versées avant 70 ans (€)'}, {k: 'primes_apres', t: 'money', l: 'Primes versées après 70 ans (€)'}, {k: 'capital', t: 'money', l: 'Capital versé (€)'},
                {k: 'benef', t: 'parts', l: 'Bénéficiaires et leur part'}, {k: 'status', t: 'select', l: 'État', o: K.AV_STATUS}, {k: 'note', t: 'multi', l: 'Note'}],
            don: [{k: 'day', t: 'date', l: 'Date de la donation'}, {k: 'person_id', t: 'heir', l: 'Donataire (héritier)'}, {k: 'donee', t: 'text', l: 'Ou un nom tapé', ph: 'ex. : Paul LACOMBE'},
                {k: 'kind', t: 'select', l: 'Sorte', o: K.DON_KINDS}, {k: 'value_then', t: 'money', l: 'Valeur au jour de la donation (€)'}, {k: 'value_now', t: 'money', l: 'Valeur réévaluée (tapée par toi, €)'},
                {k: 'rapportable', t: 'select', l: 'Rapport à la succession', o: K.DON_RAPPORT}, {k: 'note', t: 'multi', l: 'Note'}],
            option: [{k: 'person_id', t: 'heir', l: 'Héritier'}, {k: 'name', t: 'text', l: 'Ou un nom tapé'}, {k: 'choice', t: 'select', l: 'Option', o: K.OPTIONS}, {k: 'day', t: 'date', l: 'Date de l’option'},
                {k: 'sommation', t: 'date', l: 'Sommé d’opter le (si c’est le cas)'}, {k: 'note', t: 'multi', l: 'Note'}],
            protect: [{k: 'person_id', t: 'heir', l: 'Héritier'}, {k: 'name', t: 'text', l: 'Ou un nom tapé'}, {k: 'mesure', t: 'select', l: 'Mesure', o: K.MESURES}, {k: 'rep', t: 'text', l: 'Représentant (tuteur, curateur, parent…)'},
                {k: 'juge', t: 'text', l: 'Juge des tutelles (tribunal)'}, {k: 'note', t: 'multi', l: 'Note'}],
        };
    };
    const TITLES = {actif: ['＋ Une ligne d’inventaire', '✎ Modifier la ligne'], immo: ['＋ Un bien immobilier', '✎ Modifier le bien'], av: ['＋ Un contrat d’assurance-vie', '✎ Modifier le contrat'],
        don: ['＋ Une donation', '✎ Modifier la donation'], option: ['＋ Noter une option', '✎ Modifier l’option'], protect: ['＋ Un héritier protégé', '✎ Modifier']};
    const TOOL_OF = {actif: 'inv', immo: 'immo', av: 'av', don: 'don', option: 'option', protect: 'protect'};

    function fieldHtml(f, v, R) {
        const lab = esc(i18n(f.l)), ph = f.ph ? ` placeholder="${esc(i18n(f.ph))}"` : '';
        switch (f.t) {
            case 'text': return `<label>${lab}<input name="${f.k}" maxlength="${f.max || 200}" value="${esc(v ?? '')}"${f.req ? ' required' : ''}${ph}></label>`;
            case 'multi': return `<label>${lab}<textarea name="${f.k}" rows="2" maxlength="1000">${esc(v ?? '')}</textarea></label>`;
            case 'date': return `<label>${lab}<input type="date" name="${f.k}" value="${esc(v ?? '')}"></label>`;
            case 'money': return `<label>${lab}<input name="${f.k}" inputmode="decimal" value="${esc(eurIn(v))}" placeholder="0,00"></label>`;
            case 'select': return `<label>${lab}<select name="${f.k}">${f.o.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>`;
            case 'heir': return `<label>${lab}<select name="${f.k}"><option value="">—</option>${heirs(R).map(h => `<option value="${h.id}"${Number(v) === h.id ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>`;
            case 'parts': return `<fieldset class="sp3-parts-box"><legend>${lab}</legend><div class="sp3-parts" data-sp4-parts>${(v?.length ? v : [{}]).map(partRow).join('')}</div>
                <div class="succ-acts"><button type="button" class="button small secondary" data-sp4-part-add>＋ ${esc(i18n('Une personne'))}</button>${heirs(R).length ? `<button type="button" class="button small secondary" data-sp4-part-fill>↧ ${esc(i18n('Les parts de la dévolution'))}</button>` : ''}</div>
                <p class="sp3-sum" data-sp4-sum aria-live="polite"></p><datalist id="sp4-heirs">${heirs(R).map(h => `<option value="${esc(h.name)}"></option>`).join('')}</datalist></fieldset>`;
        }
        return '';
    }
    const partRow = p => `<div class="sp3-part"><input data-p="name" list="sp4-heirs" maxlength="200" value="${esc(p.name || '')}" aria-label="${esc(i18n('Nom'))}" placeholder="${esc(i18n('Nom'))}"><input data-p="frac" maxlength="30" value="${esc(p.frac || '')}" aria-label="${esc(i18n('Quote-part'))}" placeholder="1/2" inputmode="decimal"><button type="button" class="icon-button small" data-sp4-part-del aria-label="${esc(i18n('Retirer'))}" title="${esc(i18n('Retirer'))}">✕</button></div>`;
    const readParts = (box, R) => [...box.querySelectorAll('.sp3-part')].map(r => { const name = r.querySelector('[data-p=name]').value.trim(), h = heirs(R).find(x => x.name === name); return {name, frac: r.querySelector('[data-p=frac]').value.trim(), person_id: h ? h.id : null}; }).filter(p => p.name || p.frac);
    function readForm(t, f, R) {
        const o = {};
        for (const x of FIELDS()[t]) {
            if (x.t === 'money') { const c = cents(f[x.k].value); if (c === null && f[x.k].value.trim()) throw new Error(i18n('Montant incorrect.')); o[x.k] = c; }
            else if (x.t === 'parts') o[x.k] = readParts(f, R);
            else if (x.t === 'heir') o[x.k] = Number(f[x.k].value) || null;
            else o[x.k] = f[x.k]?.value ?? '';
        }
        return o;
    }
    const sumHtml = parts => { const s = window.LCNDA_SUCC_P3.shareSum(parts); if (s.empty) return ''; return s.ok ? badge(i18n('Total : 1 ✓'), 'green') : `<span class="sp3-warn">⚠️ ${esc(i18n('Les quotes-parts font {s} (pas 1).', {s: s.sum}))}</span>`; };

    function itemDialog(D, R, t, x = null, preset = {}) {
        const F = FIELDS()[t], base = x || preset;
        ext.openDialog({eyebrow: `🧮 ${D.number}`, title: i18n(TITLES[t][x ? 1 : 0]), wide: ['av', 'immo'].includes(t), submitLabel: i18n('Enregistrer'),
            body: `<div class="succ-form sp3-form sp4-form">${F.map(f => fieldHtml(f, base[f.k] ?? (f.t === 'select' ? f.o[0][0] : null), R)).join('')}</div>`,
            onOpen: dlg => {
                const box = dlg.querySelector('[data-sp4-parts]'); if (!box) return;
                const paint = () => { const s = dlg.querySelector('[data-sp4-sum]'); if (s) s.innerHTML = sumHtml(readParts(dlg, R)); };
                paint(); dlg.addEventListener('input', paint);
                dlg.addEventListener('click', e => {
                    if (e.target.closest('[data-sp4-part-add]')) { box.insertAdjacentHTML('beforeend', partRow({})); paint(); }
                    const del = e.target.closest('[data-sp4-part-del]'); if (del) { del.closest('.sp3-part')?.remove(); paint(); }
                    if (e.target.closest('[data-sp4-part-fill]')) { box.innerHTML = heirs(R).map(h => partRow({name: h.name, frac: h.share})).join(''); paint(); }
                });
            },
            onSubmit: async f => {
                let data; try { data = readForm(t, f, R); } catch (e) { toast(e.message, 'error'); return false; }
                if (t === 'protect' && x) data.done = x.done || [];
                let r; try { r = await post({op: 'p4_item_save', case_id: D.id, tool: t, id: x?.id || 0, data}); } catch (e) { toast(e.message, 'error'); return false; }
                if (x) A().undoToast(i18n('Ligne modifiée'), {undo: async () => { await post({op: 'p4_item_undo_edit', case_id: D.id, tool: t, id: x.id, prev: r.prev}); reload(); }});
                else A().undoToast(i18n('Ligne ajoutée'), {undo: async () => { await post({op: 'p4_item_delete', case_id: D.id, id: r.id}); reload(); }});
                reload();
            }});
    }

    /* ═════ Les morceaux communs ═════ */
    const acts = (D, t, x, extra = '') => (ro(D) ? extra ? `<div class="sp3-act">${extra}</div>` : '' : `<div class="sp3-act">${extra}<button type="button" class="icon-button small" data-sp4-edit="${t}:${x.id}" aria-label="${esc(i18n('✎ Modifier'))}" title="${esc(i18n('✎ Modifier'))}">✎</button><button type="button" class="icon-button small" data-sp4-del="${x.id}" aria-label="${esc(i18n('Supprimer'))}" title="${esc(i18n('Supprimer'))}">🗑</button></div>`);
    const note = x => (x.note ? `<p class="sp3-note">${esc(x.note)}</p>` : '');
    const list = (D, t, items, card, empty, extra) => (items.length ? `<ul class="sp3-list" data-sp4-list="${t}">${items.map(x => `<li class="sp3-card" data-sp4-item="${x.id}">${card(x)}${acts(D, t, x, extra ? extra(x) : '')}</li>`).join('')}</ul>` : A().empty(i18n(empty), {icon: '🧮'}));
    const addBtn = (D, t, label) => (ro(D) ? '' : `<button type="button" class="button small" data-sp4-add="${t}">${esc(i18n(label || TITLES[t][0]))}</button>`);
    const box = (k, title, actions, inner, hint = '') => { const T = C().TOOLS.find(x => x[0] === k); return `<section class="succ-box sp3-box sp4-box" data-sp4-box="${k}"><div class="succ-box-head"><h3>${T ? T[1] : ''} ${esc(i18n(title || T[2]))}</h3><div class="succ-acts">${actions}</div></div>${inner}${hint ? `<p class="ui-hint">${hint}</p>` : ''}</section>`; };
    const tiles = list_ => `<div class="sp4-tiles">${list_.map(([l, v, k]) => `<div class="sp4-tile${k ? ` is-${k}` : ''}"><small>${esc(i18n(l))}</small><b>${esc(v)}</b></div>`).join('')}</div>`;
    const partsTxt = parts => (parts || []).map(p => `${p.name}${p.frac ? ` (${p.frac})` : ''}`).join(', ');
    const whoOf = (D, x) => (x.person_id ? nameOf(D, x.person_id) : '') || x.name || x.donee || '?';
    const SRC = {inv: '', immo: '🏡', p3bien: '🧰', p3compte: '🧰', p3dette: '🧰'};

    /* ═════ 🧾 Inventaire ═════ */
    function panelInv(D, R) {
        const K = C(), it = D.p4.items, inv = K.inventory(it, D.p3?.items || {});
        const own = it.actif || [];
        const row = l => { const x = l.src === 'inv' ? own.find(y => y.id === l.id) : null;
            return `<tr class="${l.side === 'passif' ? 'is-passif' : ''}"><td data-label="${esc(i18n('Libellé'))}">${SRC[l.src] ? `<span title="${esc(i18n(l.src === 'immo' ? 'Biens immobiliers' : 'Repris de la 🧰 Boîte à outils'))}">${SRC[l.src]}</span> ` : ''}${esc(l.label)}</td><td data-label="${esc(i18n('Sorte'))}">${esc(l.kind === 'immo' ? i18n('Immeuble') : optL(K.INV_KINDS, l.kind))}</td>
                <td data-label="${esc(i18n('Montant'))}" class="succ-eur-n">${l.side === 'passif' ? '− ' : ''}${esc(money(l.cents))}</td><td>${x && !ro(D) ? `<button type="button" class="icon-button small" data-sp4-edit="actif:${x.id}" aria-label="${esc(i18n('✎ Modifier'))}">✎</button><button type="button" class="icon-button small" data-sp4-del="${x.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button>` : ''}</td></tr>`; };
        const table = inv.any ? `<div class="succ-scroll"><table class="succ-table sp4-table" data-sp4-inv><thead><tr><th>${esc(i18n('Libellé'))}</th><th>${esc(i18n('Sorte'))}</th><th>${esc(i18n('Montant'))}</th><th></th></tr></thead><tbody>${inv.lines.map(row).join('')}</tbody></table></div>` : A().empty(i18n('Aucun bien, compte ou dette noté. Les biens et dettes de la 🧰 Boîte à outils viennent ici tout seuls.'), {icon: '🧾'});
        const P = K.partage(R?.rows || [], inv.net, it.don || []);
        const part = inv.any && heirs(R).length ? `<h4>${esc(i18n('Part de chacun en euros'))}</h4><div class="succ-scroll"><table class="succ-table sp4-table" data-sp4-partage><thead><tr><th>${esc(i18n('Héritier'))}</th><th>${esc(i18n('Part'))}</th><th>${esc(i18n('Dans la masse'))}</th><th>${esc(i18n('Donations rapportées'))}</th><th>${esc(i18n('Reçoit'))}</th></tr></thead>
            <tbody>${P.lines.map(l => `<tr><td data-label="${esc(i18n('Héritier'))}"><b>${esc(l.name)}</b></td><td data-label="${esc(i18n('Part'))}">${esc(l.share)}</td><td data-label="${esc(i18n('Dans la masse'))}" class="succ-eur-n">${esc(money(l.theo))}</td><td data-label="${esc(i18n('Donations rapportées'))}" class="succ-eur-n">${l.rapport ? `− ${esc(money(l.rapport))}` : '—'}</td><td data-label="${esc(i18n('Reçoit'))}" class="succ-eur-n"><b>${esc(money(l.recoit))}</b>${l.over ? ` <span class="sp3-warn">⚠️</span>` : ''}</td></tr>`).join('')}</tbody></table></div>
            <p class="ui-hint">${esc(i18n('Masse à partager = actif net {n} + donations rapportables {r} = {m}. Les parts viennent de la dévolution du dossier (👥 Héritiers). Hors droits de succession : à faire vérifier par le notaire.', {n: money(P.net), r: money(P.rapport), m: money(P.masse)}))} ${out(K.LINKS.civ843, i18n('Légifrance : C. civ. art. 843 (rapport des libéralités, recherche)'))}</p>
            <button type="button" class="button small secondary" data-sp4-euros>💶 ${esc(i18n('Voir dans 👥 Héritiers, en euros'))}</button>` : '';
        return box('inv', i18n('Inventaire de l’actif et du passif'), addBtn(D, 'actif'),
            `${tiles([['Total de l’actif', money(inv.actif)], ['Total du passif', money(inv.passif)], ['Actif net', money(inv.net), inv.net < 0 ? 'bad' : 'ok']])}${table}${part}`,
            esc(i18n('Les assurances-vie ne sont pas comptées ici : elles sont hors succession (🛡).')));
    }
    /* ═════ 🏡 Biens immobiliers ═════ */
    function panelImmo(D) {
        const K = C(), items = D.p4.items.immo || [], parcels = D.p4.parcels || {};
        const card = x => `<div class="sp3-line"><b>${esc(x.label)}</b> ${badge(optL(K.IMMO_NATURE, x.nature), 'grey')}${x.value_cents != null ? ` ${badge(money(x.value_cents), 'blue')}` : ''}</div>
            <div class="sp3-meta">${esc([x.commune && `${x.cp ? x.cp + ' ' : ''}${x.commune}`, (x.section || x.numero) && `${i18n('cadastre')} ${x.section || '?'} ${x.numero || '?'}`].filter(Boolean).join(' · ') || i18n('Références cadastrales à noter'))}</div>
            ${x.to?.length ? `<div class="sp3-meta">➜ ${esc(partsTxt(x.to))} ${sumHtml(x.to)}</div>` : ''}${note(x)}`;
        const cad = x => (parcels[x.id] ? `<button type="button" class="button small secondary" data-sp4-cad="${parcels[x.id]}">🗺 ${esc(i18n('Au cadastre'))}</button>` : ext.cadastre && !ro(D) ? `<button type="button" class="button small secondary" data-sp4-cad-new="${x.id}" title="${esc(i18n('Noter la parcelle dans le cadastre de l’app'))}">＋ 🗺</button>` : '');
        return box('immo', '', addBtn(D, 'immo'), list(D, 'immo', items, card, 'Aucun bien immobilier noté.', cad),
            esc(i18n('Une parcelle déjà notée dans 🗺 Cadastre (même section, même numéro, même commune) est reliée toute seule. Les valeurs entrent dans l’inventaire.')));
    }
    /* ═════ 🛡 Assurances-vie ═════ */
    function panelAv(D) {
        const K = C(), S = K.assurances(D.p4.items.av || []);
        const card = x => { const c = S.rows.find(y => y.id === x.id) || x;
            return `<div class="sp3-line"><b>${esc(x.assureur)}</b>${x.contrat ? ` · ${esc(x.contrat)}` : ''} ${badge(optL(K.AV_STATUS, x.status), x.status === 'verse' ? 'green' : x.status === 'declare' ? 'blue' : 'yel')}</div>
            <div class="sp3-meta">${esc(i18n('Capital {c} · primes avant 70 ans {a} · après 70 ans {b}', {c: money(x.capital), a: money(x.primes_avant), b: money(x.primes_apres)}))}</div>
            ${(c.parts || []).length ? `<div class="sp3-meta">${c.parts.map(p => `${esc(p.name)} ${esc(p.frac)}${p.cents != null ? ` : ${esc(money(p.cents))}` : ''}`).join(' · ')} ${sumHtml(x.benef)}</div>` : ''}${note(x)}`; };
        const rule = `<div class="sp4-law">${UI().notice('info', i18n('Hors succession : le capital va aux bénéficiaires désignés, il n’entre ni dans l’actif ni dans le partage. Sa fiscalité dépend surtout de l’âge de l’assuré au versement des primes (avant ou après 70 ans) : abattements et taux sont dans le Code général des impôts, à vérifier sur la source officielle. L’app ne calcule pas l’impôt.'))}
            <p>${out(K.LINKS.cgi990I, i18n('Légifrance : CGI art. 990 I (primes avant 70 ans, recherche)'))} ${out(K.LINKS.cgi757B, i18n('Légifrance : CGI art. 757 B (primes après 70 ans, recherche)'))}</p></div>`;
        return box('av', '', addBtn(D, 'av'), `${rule}${S.rows.length ? tiles([['Capital', money(S.capital)], ['Primes avant 70 ans', money(S.avant)], ['Primes après 70 ans', money(S.apres)]]) : ''}${list(D, 'av', D.p4.items.av || [], card, 'Aucun contrat noté.')}`);
    }
    /* ═════ 🎁 Donations ═════ */
    function panelDon(D) {
        const K = C(), items = D.p4.items.don || [];
        const rap = items.filter(d => d.rapportable === 'oui').reduce((s, d) => s + K.donValue(d), 0);
        const card = x => `<div class="sp3-line"><b>${esc(whoOf(D, x))}</b> ${badge(optL(K.DON_RAPPORT, x.rapportable), x.rapportable === 'oui' ? 'blue' : x.rapportable === 'non' ? 'grey' : 'yel')}</div>
            <div class="sp3-meta">${esc([x.day && fmtDate(x.day), optL(K.DON_KINDS, x.kind), x.value_then != null && i18n('valeur alors {v}', {v: money(x.value_then)}), x.value_now != null && i18n('réévaluée {v}', {v: money(x.value_now)})].filter(Boolean).join(' · '))}</div>${note(x)}`;
        return box('don', '', addBtn(D, 'don'), `${items.length ? tiles([['Rapportables (valeur retenue)', money(rap)], ['Donations notées', String(items.length)]]) : ''}${list(D, 'don', items, card, 'Aucune donation antérieure notée.')}`,
            `${esc(i18n('Une donation rapportable s’ajoute à la masse à partager puis se déduit de la part du donataire (🧾 Inventaire). La valeur retenue est la valeur réévaluée si tu l’as tapée. Elles sont aussi reprises dans ⚖️ Droit et parts.'))} ${out(K.LINKS.civ843, i18n('Légifrance : C. civ. art. 843 (recherche)'))}`);
    }
    /* ═════ ✍️ Options des héritiers ═════ */
    function panelOption(D, R) {
        const K = C(), items = D.p4.items.option || [], hs = heirs(R), t0 = today();
        const dl = x => { const d = K.optionDeadline(x, D.death_iso, t0);
            if (d.state === 'done') return badge(optL(K.OPTIONS, x.choice), x.choice === 'renonciation' ? 'red' : 'green');
            if (d.state === 'sommation') return `${badge(i18n('Sommé : choix attendu avant le {d}', {d: fmtDate(d.end)}), d.days < 0 ? 'red' : 'yel')} <small class="muted">${esc(d.days < 0 ? i18n('délai passé') : i18n('{n} j restants', {n: d.days}))}</small>`;
            if (d.state === 'wait') return `${badge(i18n('Sommation possible à partir du {d}', {d: fmtDate(d.from)}), 'grey')} <small class="muted">${esc(d.days > 0 ? i18n('dans {n} j', {n: d.days}) : i18n('dès maintenant'))}</small>`;
            return `<small class="muted">${esc(i18n('Date du décès inconnue : délai non calculé'))}</small>`; };
        const rowOf = (name, x, pid) => `<li class="sp3-card" ${x ? `data-sp4-item="${x.id}"` : ''}><div class="sp3-line"><b>${esc(name)}</b> ${x ? dl(x) : badge(i18n('Pas encore d’option'), 'grey')}</div>
            ${x?.day ? `<div class="sp3-meta">${esc(i18n('Option du {d}', {d: fmtDate(x.day)}))}${x.sommation ? ` · ${esc(i18n('sommé le {d}', {d: fmtDate(x.sommation)}))}` : ''}</div>` : x?.sommation ? `<div class="sp3-meta">${esc(i18n('sommé le {d}', {d: fmtDate(x.sommation)}))}</div>` : ''}${x ? note(x) : ''}
            ${x ? acts(D, 'option', x) : ro(D) ? '' : `<div class="sp3-act"><button type="button" class="button small secondary" data-sp4-opt-new="${pid}">✍️ ${esc(i18n('Noter'))}</button></div>`}</li>`;
        const seen = new Set();
        const rows = hs.map(h => { const x = items.find(y => Number(y.person_id) === h.id); if (x) seen.add(x.id); return rowOf(h.name, x, h.id); });
        items.filter(x => !seen.has(x.id)).forEach(x => rows.push(rowOf(whoOf(D, x), x, 0)));
        return box('option', '', addBtn(D, 'option'), rows.length ? `<ul class="sp3-list" data-sp4-list="option">${rows.join('')}</ul>` : A().empty(i18n('Aucun héritier : calcule la dévolution (👥 Héritiers).'), {icon: '✍️'}),
            `${esc(i18n('Un héritier ne peut pas être forcé de choisir avant 4 mois après le décès ; ensuite il peut être sommé d’opter, puis a 2 mois pour le faire. Rappel à vérifier sur le texte :'))} ${out(K.LINKS.civ771, i18n('Légifrance : C. civ. art. 771 (recherche)'))} ${out(K.LINKS.civ772, i18n('Légifrance : C. civ. art. 772 (recherche, à vérifier)'))}`);
    }
    /* ═════ 🧒 Mineurs et protégés ═════ */
    function panelProtect(D) {
        const K = C(), items = D.p4.items.protect || [];
        const card = x => `<div class="sp3-line"><b>${esc(whoOf(D, x))}</b> ${badge(optL(K.MESURES, x.mesure), 'violet')}</div>
            <div class="sp3-meta">${esc([x.rep && i18n('représenté par {r}', {r: x.rep}), x.juge && i18n('juge : {j}', {j: x.juge})].filter(Boolean).join(' · '))}</div>
            <ul class="sp3-checklist">${K.protectSteps(x.mesure).map(([k, l]) => `<li>${ck(i18n(l), `data-sp4-step="${x.id}:${k}"${ro(D) ? ' disabled' : ''}`, (x.done || []).includes(k))}</li>`).join('')}</ul>${note(x)}`;
        return box('protect', '', addBtn(D, 'protect'), list(D, 'protect', items, card, 'Aucun héritier mineur ou protégé noté.'),
            `${esc(i18n('Les démarches en plus dépendent de la mesure : une aide, à vérifier avec le notaire et le juge.'))} ${out(K.LINKS.civ507, i18n('Légifrance : C. civ. art. 507-1 (recherche, à vérifier)'))}`);
    }
    /* ═════ 🔮 Et si… ═════ */
    function panelSimu(D, R) {
        const hs = heirs(R);
        if (sim.caseId !== D.id) { sim.caseId = D.id; sim.pid = hs[0]?.id || 0; sim.status = 'renonce'; }
        if (!hs.some(h => h.id === sim.pid)) sim.pid = hs[0]?.id || 0;
        if (!sim.pid) return box('simu', '', '', A().empty(i18n('Aucun héritier : calcule la dévolution (👥 Héritiers).'), {icon: '🔮'}));
        const S = C().simulate(x => ext.successoral.compute(x), D, sim.pid, sim.status);
        const CH = {in: ['＋', 'green'], out: ['−', 'red'], changed: ['≠', 'yel'], same: ['=', 'grey']};
        const form = `<div class="sp4-simform"><label>${esc(i18n('Si'))}<select data-sp4-sim-pid>${hs.map(h => `<option value="${h.id}"${h.id === sim.pid ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
            <label>${esc(i18n('…'))}<select data-sp4-sim-st><option value="renonce"${sim.status === 'renonce' ? ' selected' : ''}>${esc(i18n('renonce à la succession'))}</option><option value="dead_before"${sim.status === 'dead_before' ? ' selected' : ''}>${esc(i18n('était mort avant le défunt'))}</option></select></label></div>`;
        const table = S.error ? UI().notice('error', S.error) : `<div class="succ-scroll"><table class="succ-table sp4-table" data-sp4-sim><thead><tr><th>${esc(i18n('Héritier'))}</th><th>${esc(i18n('Avant'))}</th><th>${esc(i18n('Après'))}</th><th></th></tr></thead>
            <tbody>${S.rows.map(r => `<tr class="is-${r.change}"><td data-label="${esc(i18n('Héritier'))}"><b>${esc(r.name)}</b> <small class="muted">${esc(r.kin || '')}</small></td><td data-label="${esc(i18n('Avant'))}">${esc(r.before)}</td><td data-label="${esc(i18n('Après'))}"><b>${esc(r.after)}</b></td><td>${badge(CH[r.change][0], CH[r.change][1])}</td></tr>`).join('')}</tbody></table></div>`;
        return box('simu', i18n('Et si…'), !ro(D) && S.changed && !S.error ? `<button type="button" class="button small" data-sp4-sim-apply>✓ ${esc(i18n('Appliquer au dossier'))}</button>` : '',
            `${form}${UI().notice('info', i18n('Simulation : rien n’est changé dans le dossier tant que tu ne cliques pas sur « Appliquer ». Le calcul est celui de 👥 Héritiers.'))}${table}`);
    }
    /* ═════ 📄 Brouillon 2705 ═════ */
    function panelF2705(D, R) {
        const K = C(), F = K.form2705(D, R, {t: i18n, money});
        return box('f2705', i18n('Brouillon de la déclaration de succession (2705)'), `<button type="button" class="button small secondary" data-sp4-2705-copy>⤓ ${esc(i18n('Copier'))}</button><button type="button" class="button small secondary" data-sp4-2705-print>🖨 ${esc(i18n('Imprimer'))}</button>`,
            `${UI().notice('warn', i18n('Brouillon, à vérifier sur le formulaire officiel : les rubriques ont des noms simplifiés, sans numéro de cadre ni de ligne. Recopie à la main sur le formulaire.'))}
            <p>${out(K.LINKS.f2705, i18n('impots.gouv.fr : formulaire 2705 (adresse à vérifier)'))}</p>
            <div data-sp4-2705>${F.rows.map(s => `<h4>${esc(s.title)}</h4><div class="succ-scroll"><table class="succ-table sp4-table sp4-2705"><tbody>${s.lines.map(l => `<tr><td>${esc(l[0])}</td><td class="succ-eur-n">${esc(l[1])}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`);
    }
    /* ═════ 📅 Rendez-vous (les 📞 Échanges) ═════ */
    const MEANS = {phone: '📞', mail: '✉️', visit: '🚪', post: '📮', other: '💬'};
    function panelRdv(D, R) {
        const calls = D.p2?.calls || [], hs = heirs(R);
        const callLi = c => `<li class="sp3-card"><div class="sp3-line"><span aria-hidden="true">${MEANS[c.means] || '💬'}</span> <b>${esc(fmtDate(String(c.at).slice(0, 10)))}</b> ${esc(c.summary || '')}</div>${c.next ? `<div class="sp3-meta">➜ ${esc(c.next)}</div>` : ''}
            ${ro(D) ? '' : `<div class="sp3-act"><button type="button" class="icon-button small" data-sp2-call-edit="${c.id}" aria-label="${esc(i18n('✎ Modifier'))}" title="${esc(i18n('✎ Modifier'))}">✎</button><button type="button" class="icon-button small" data-sp4-remind="${c.id}" aria-label="${esc(i18n('🔔 Un rappel'))}" title="${esc(i18n('🔔 Un rappel'))}">🔔</button></div>`}</li>`;
        const groups = hs.map(h => ({name: h.name, pid: h.id, calls: calls.filter(c => Number(c.person_id) === h.id)}));
        const others = calls.filter(c => !hs.some(h => h.id === Number(c.person_id)));
        const html = groups.map(g => `<div class="sp4-rdv"><div class="sp3-line"><b>${esc(g.name)}</b> ${badge(i18n('{n} échange(s)', {n: g.calls.length}), g.calls.length ? 'blue' : 'grey')}${ro(D) ? '' : ` <button type="button" class="button small secondary" data-sp2-call-for="${g.pid}">📞 ${esc(i18n('Noter un échange'))}</button>`}</div>${g.calls.length ? `<ul class="sp3-list">${g.calls.map(callLi).join('')}</ul>` : ''}</div>`).join('')
            + (others.length ? `<div class="sp4-rdv"><div class="sp3-line"><b>${esc(i18n('Autres échanges'))}</b></div><ul class="sp3-list">${others.map(callLi).join('')}</ul></div>` : '');
        return box('rdv', '', ro(D) ? '' : `<button type="button" class="button small" data-sp2-call-new>＋ ${esc(i18n('Noter un échange'))}</button>`, html || A().empty(i18n('Aucun échange noté.'), {icon: '📅'}),
            esc(i18n('Les mêmes échanges que 📞 Échanges, rangés par héritier ; ils sont aussi sur la frise du 🕓 Journal. 🔔 ajoute un rappel dans les rappels de l’app (sans nom d’héritier).')));
    }
    /* ═════ 🗺 Pièces à obtenir ═════ */
    function panelPieces(D, R, P_) {
        if (!P_) return box('pieces', '', '', A().empty(i18n('Aucune pièce à lister : calcule la dévolution (👥 Héritiers).'), {icon: '🗺'}));
        const G = C().piecesByPlace(C2().groupMissing(D, P_, {scope: SP.cfg?.().group_scope || 'missing', t: i18n}), D.acts || {});
        const W = {mairie: ['🏛', 'Mairies (actes de moins de 75 ans, en général)'], archives: ['🗄', 'Archives départementales (actes anciens, à vérifier)'], unknown: ['❔', 'Lieu à préciser']};
        const html = ['mairie', 'archives', 'unknown'].map(w => { const gs = G.filter(g => g.where === w); if (!gs.length) return '';
            return `<h4>${W[w][0]} ${esc(i18n(W[w][1]))}</h4><ul class="sp3-list">${gs.map(g => `<li class="sp3-card"><div class="sp3-line"><b>${esc(g.city || g.service)}</b> ${badge(i18n('{n} pièce(s)', {n: g.count}), 'blue')}</div><div class="sp3-meta">${g.items.map(i => esc(i.what)).join(' · ')}</div></li>`).join('')}</ul>`; }).join('');
        return box('pieces', '', !ro(D) && G.length ? `<button type="button" class="button small" data-sp2-group>📮 ${esc(i18n('Une lettre par service ({n})', {n: G.length}))}</button>` : '',
            G.length ? `${html}<div class="sp3-map" data-sp4-map>${UI().spinner(i18n('Lecture…'))}</div>` : A().empty(i18n('Aucune pièce manquante.'), {icon: '🗺'}),
            esc(i18n('Le plan place chaque commune d’après la base déjà dans l’app : rien n’est envoyé en ligne. Une lettre par service passe par les courriers groupés (📮), rangés dans le Registre.')));
    }
    async function paintMap(el, D, cities) {
        let r; try { r = await get('p4_places', {case_id: D.id, cities: cities.join('|')}); } catch (e) { el.innerHTML = UI().notice('error', e.message); return; }
        if (!el.isConnected) return;
        if (!r.points.length) { el.innerHTML = `${window.LCNDA_APP.empty(i18n('Aucune de ces communes n’est dans la base de l’app : pas de plan.'))}`; return; }
        const W = 640, Hh = 360, lats = r.points.map(p => p.lat), lons = r.points.map(p => p.lon);
        let [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
        const pad = Math.max(0.05, (b - a) * 0.15, (d - c) * 0.15); a -= pad; b += pad; c -= pad; d += pad;
        const k = Math.cos((a + b) / 2 * Math.PI / 180), s = Math.min(W / ((d - c) * k), Hh / (b - a));
        const X = lon => (lon - c) * k * s + (W - (d - c) * k * s) / 2, Y = lat => (b - lat) * s + (Hh - (b - a) * s) / 2;
        el.innerHTML = `<svg class="sp2-map sp4-map" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(i18n('Plan des pièces à obtenir'))}"><rect width="${W}" height="${Hh}" class="sp2-map-bg"/>${r.points.map((p, i) => `<g class="sp2-map-pt"><circle cx="${X(p.lon).toFixed(1)}" cy="${Y(p.lat).toFixed(1)}" r="11"/><text x="${X(p.lon).toFixed(1)}" y="${(Y(p.lat) + 4).toFixed(1)}" text-anchor="middle" class="sp2-map-n">${i + 1}</text><text x="${(X(p.lon) + 14).toFixed(1)}" y="${(Y(p.lat) - 10).toFixed(1)}" class="sp2-map-label">${esc(p.city)}</text></g>`).join('')}</svg>
            ${r.off.length ? `<p class="ui-hint">${esc(i18n('Pas sur le plan (commune absente de la base) : {l}', {l: r.off.join(', ')}))}</p>` : ''}`;
    }

    /* ═════ L'onglet ═════ */
    const counts = (D, R) => { const it = D.p4?.items || {}, o = {};
        for (const [k, t] of [['inv', 'actif'], ['immo', 'immo'], ['av', 'av'], ['don', 'don'], ['option', 'option'], ['protect', 'protect']]) if ((it[t] || []).length) o[k] = String(it[t].length);
        if ((D.p2?.calls || []).length) o.rdv = String(D.p2.calls.length);
        return o; };
    const TPL_BAR = D => (ro(D) ? '' : `<div class="sp4-tplbar"><label>${esc(i18n('📋 Modèle de dossier'))}<select data-sp4-tpl-pick><option value="">—</option>${C().TEMPLATES.map(t => `<option value="${t.key}"${D.p4.tpl === t.key ? ' selected' : ''}>${t.icon} ${esc(i18n(t.label))}</option>`).join('')}</select></label><button type="button" class="button small secondary" data-sp4-tpl-apply>${esc(i18n('Ajouter ses étapes'))}</button></div>`);
    function render(body, D, R, P_) {
        if (hidden() || !D) { body.innerHTML = ''; return; }
        if (!D.p4?.items) { body.innerHTML = UI().notice('info', i18n('Onglet indisponible pour ce dossier.')); return; }
        const n = counts(D, R);
        const nav = `<div class="sp3-nav sp4-nav" role="group" aria-label="${esc(i18n('Outils de la succession'))}">${C().TOOLS.map(([k, ic, l]) => `<button type="button" class="sp3-navbtn${k === tool ? ' is-on' : ''}" data-sp4-tool="${k}" aria-pressed="${k === tool}"><span aria-hidden="true">${ic}</span><span>${esc(i18n(l))}</span>${n[k] ? `<b class="succ-k">${esc(n[k])}</b>` : ''}</button>`).join('')}</div>`;
        const P = {inv: panelInv, immo: panelImmo, av: panelAv, don: panelDon, option: panelOption, protect: panelProtect, simu: panelSimu, f2705: panelF2705, rdv: panelRdv, pieces: panelPieces}[tool] || panelInv;
        let inner; try { inner = P(D, R, P_); } catch (e) { console.error(e); inner = UI().notice('error', e.message); }
        body.innerHTML = `<div class="sp4" data-sp4="${D.id}">${nav}${tool === 'inv' ? TPL_BAR(D) : ''}<div class="sp3-panel sp4-panel" data-sp4-panel="${tool}">${ro(D) ? UI().notice('info', i18n('Dossier archivé ou purgé : lecture seule.')) : ''}${inner}</div></div>`;
        const m = body.querySelector('[data-sp4-map]');
        if (m && P_) { const cities = C().piecesByPlace(C2().groupMissing(D, P_, {scope: SP.cfg?.().group_scope || 'missing', t: i18n}), D.acts || {}).map(g => g.city).filter(Boolean); paintMap(m, D, cities); }
    }
    P4.render = render; P4.tool = () => tool;
    P4.setTool = k => { if (C().TOOLS.some(t => t[0] === k)) tool = k; };
    /** 🧾 l'actif net de l'inventaire, en texte pour 📊 Part de chacun en euros (heritage-successoral-outils.js) */
    P4.netText = D => { if (!D?.p4?.items) return ''; const inv = C().inventory(D.p4.items, D.p3?.items || {}); return inv.any && inv.net > 0 ? eurIn(inv.net) : ''; };
    /** ⚖️ Droit et parts (heritage-successoral-droit.js) : l'actif net et les donations, repris une fois */
    P4.droitPrefill = D => { if (!D?.p4?.items) return {}; const o = {}, inv = C().inventory(D.p4.items, D.p3?.items || {}); if (inv.any && inv.net > 0) o.net = String(Math.round(inv.net / 100)); const dn = C().droitDonations(D.p4.items.don); if (dn.length) o.donations = dn; return o; };

    /* ═════ 🕓 Journal : la frise des échanges ═════ */
    function timelineHtml(D) {
        const calls = [...(D.p2?.calls || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)));
        if (!calls.length) return '';
        return `<section class="succ-box sp4-timeline" data-sp4-timeline><div class="succ-box-head"><h3>📅 ${esc(i18n('Frise des échanges avec les héritiers'))}</h3></div><ol class="sp4-tl">${calls.map(c => `<li><span class="sp4-tl-d">${esc(fmtDate(String(c.at).slice(0, 10)))}</span><span class="sp4-tl-dot" aria-hidden="true">${MEANS[c.means] || '💬'}</span><span><b>${esc(c.person_id ? nameOf(D, c.person_id) : c.who || '')}</b> ${esc(c.summary || '')}${c.next ? `<br><small class="muted">➜ ${esc(c.next)}</small>` : ''}</span></li>`).join('')}</ol></section>`;
    }

    /* ═════ 📋 Modèles de dossier ═════ */
    const tplLabel = k => i18n((C().TEMPLATES.find(t => t.key === k) || {}).label || '');
    const prevExtra = ext.succCaseDialogExtra;
    ext.succCaseDialogExtra = () => `${typeof prevExtra === 'function' ? prevExtra() || '' : ''}<fieldset class="sp4-tplpick"><legend>${esc(i18n('📋 Modèle de dossier'))}</legend>${[['', '—', 'Aucun : un dossier vide'], ...C().TEMPLATES.map(t => [t.key, t.icon, t.label])].map(([k, ic, l]) => `<label class="sp4-tplopt"><input type="radio" name="p4_tpl" value="${k}"${k === nextTpl ? ' checked' : ''}> ${ic} ${esc(i18n(l))}</label>`).join('')}</fieldset>`;
    ext.succCaseSubmit = async (form, id) => {
        const k = form.querySelector('[name=p4_tpl]:checked')?.value || ''; nextTpl = '';
        if (!k || !id) return null;
        try { await post({op: 'p4_tpl_apply', case_id: id, tpl: k}); } catch (e) { toast(e.message, 'error'); return null; }
        return tplLabel(k);
    };
    function tplDialog() {
        ext.openDialog({eyebrow: '📋', title: i18n('Modèles de dossier'), wide: true, submitLabel: i18n('Fermer'),
            body: `<p class="muted">${esc(i18n('Choisis un modèle : la fenêtre « Ouvrir un dossier » s’ouvre avec lui, et ses étapes sont ajoutées aux échéances, datées depuis l’ouverture.'))}</p><div class="sp4-tpls">${C().TEMPLATES.map(t => `<section class="sp4-tpl"><h4>${t.icon} ${esc(i18n(t.label))}</h4><p class="muted">${esc(i18n(t.hint))}</p><ol>${t.steps.map(([d, l]) => `<li>${esc(i18n(l))} <small class="muted">${esc(i18n('J+{n}', {n: d}))}</small></li>`).join('')}</ol><button type="button" class="button small" data-sp4-tpl-new="${t.key}">＋ ${esc(i18n('Ouvrir un dossier avec ce modèle'))}</button></section>`).join('')}</div>`,
            onOpen: dlg => dlg.addEventListener('click', e => { const b = e.target.closest('[data-sp4-tpl-new]'); if (!b) return; e.stopPropagation(); nextTpl = b.dataset.sp4TplNew; dlg.close(); setTimeout(() => ext.successoral?.newCase?.(), 30); })});
    }
    P4.tplDialog = tplDialog;

    /* ═════ 📊 Rentabilité (tous les dossiers) ═════ */
    const hmTxt = m => C().hm(m);
    function yearSel(years, val, attr, all = true) { return `<label class="sp4-year">${esc(i18n('Année'))}<select ${attr}>${all ? `<option value=""${!val ? ' selected' : ''}>${esc(i18n('Toutes'))}</option>` : ''}${(years || []).map(y => `<option value="${esc(y)}"${String(y) === String(val) ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></label>`; }
    async function dashDialog(year = '') {
        let r; try { r = await get('p4_dashboard', {year}); } catch (e) { return toast(e.message, 'error'); }
        const body = rr => `${yearSel(rr.years, rr.year, 'data-sp4-dash-year')}${tiles([['Temps passé', hmTxt(rr.total.minutes)], ['Facturé HT', money(rr.total.ht)], ['Frais', money(rr.total.costs)], ['Par heure (HT)', rr.total.minutes ? money(Math.round(rr.total.ht / (rr.total.minutes / 60))) : '—']])}
            <h4>${esc(i18n('Par mois : facturé HT'))}</h4>${rr.months.length ? C().barsSvg(rr.months.map(m => ({k: m.month, v: Math.max(0, m.ht)})), {aria: i18n('Facturé HT par mois'), fmt: v => money(v)}) : A().empty(i18n('Rien de facturé ni de temps noté.'), {icon: '📊'})}
            ${rr.months.length ? `<div class="succ-scroll"><table class="succ-table sp4-table" data-sp4-months><thead><tr><th>${esc(i18n('Mois'))}</th><th>${esc(i18n('Temps'))}</th><th>${esc(i18n('Facturé HT'))}</th></tr></thead><tbody>${rr.months.map(m => `<tr><td>${esc(m.month)}</td><td>${esc(hmTxt(m.minutes))}</td><td class="succ-eur-n">${esc(money(m.ht))}</td></tr>`).join('')}</tbody></table></div>` : ''}
            <h4>${esc(i18n('Par dossier'))}</h4>${rr.cases.length ? `<div class="succ-scroll"><table class="succ-table sp4-table" data-sp4-dash><thead><tr><th>${esc(i18n('Dossier', {ctx: 'affaire'}))}</th><th>${esc(i18n('Temps'))}</th><th>${esc(i18n('Frais'))}</th><th>${esc(i18n('Facturé HT'))}</th><th>${esc(i18n('Par heure'))}</th></tr></thead><tbody>${rr.cases.map(c => `<tr><td><button type="button" class="table-link" data-succ-open="${c.id}">${esc(c.number)}</button> <small class="muted">${esc(c.title)}</small></td><td>${esc(hmTxt(c.minutes))}</td><td class="succ-eur-n">${esc(money(c.costs))}</td><td class="succ-eur-n">${esc(money(c.ht))}</td><td class="succ-eur-n">${c.minutes ? esc(money(Math.round(c.ht / (c.minutes / 60)))) : '—'}</td></tr>`).join('')}</tbody></table></div>` : A().empty(i18n('Aucun dossier avec du temps ou une facture.'), {icon: '📊'})}
            <p class="ui-hint">${esc(i18n('Temps : 💶 Temps et frais de chaque dossier. Facturé : les factures émises (🧾), reliées au dossier par son numéro.'))}</p>`;
        ext.openDialog({eyebrow: '📊', title: i18n('Rentabilité des dossiers'), wide: true, submitLabel: i18n('Fermer'), body: `<div data-sp4-dash-body>${body(r)}</div>`,
            onOpen: dlg => dlg.addEventListener('change', async e => { const s = e.target.closest('[data-sp4-dash-year]'); if (!s) return; let rr; try { rr = await get('p4_dashboard', {year: s.value}); } catch (err) { return toast(err.message, 'error'); } dlg.querySelector('[data-sp4-dash-body]').innerHTML = body(rr); })});
    }
    P4.dashDialog = dashDialog;
    /* ═════ 📅 Rapport annuel ═════ */
    async function reportDialog(year = '') {
        let r; try { r = await get('p4_report', {year}); } catch (e) { return toast(e.message, 'error'); }
        let cur = r;
        const body = rr => `${yearSel(rr.years, rr.year, 'data-sp4-rep-year', false)}${tiles([['Dossiers ouverts', String(rr.opened)], ['Dossiers clos ou remis', String(rr.closed)], ['Héritiers trouvés', String(rr.heirs)], ['Facturé HT', money(rr.ht)], ['Temps passé', hmTxt(rr.minutes)], ['Durée moyenne', rr.avg_days == null ? '—' : i18n('{n} jours', {n: rr.avg_days})]])}
            ${C().barsSvg(rr.months.map(m => ({k: m.month, v: m.opened + m.closed})), {aria: i18n('Dossiers ouverts et clos par mois'), h: 120})}
            <div class="succ-acts"><button type="button" class="button small" data-sp4-rep-print>🖨 ${esc(i18n('Imprimer ou PDF'))}</button><button type="button" class="button small secondary" data-sp4-rep-csv>${esc(i18n('⤓ Exporter en CSV'))}</button></div>`;
        ext.openDialog({eyebrow: '📅', title: i18n('Rapport annuel du cabinet'), wide: true, submitLabel: i18n('Fermer'), body: `<div data-sp4-rep-body>${body(r)}</div>`,
            onOpen: dlg => {
                dlg.addEventListener('change', async e => { const s = e.target.closest('[data-sp4-rep-year]'); if (!s) return; try { cur = await get('p4_report', {year: s.value}); } catch (err) { return toast(err.message, 'error'); } dlg.querySelector('[data-sp4-rep-body]').innerHTML = body(cur); });
                dlg.addEventListener('click', e => {
                    if (e.target.closest('[data-sp4-rep-csv]')) { e.stopPropagation(); H().dl(`rapport-annuel-${cur.year}.csv`, new Blob([C().reportCsv(cur, {t: i18n})], {type: 'text/csv;charset=utf-8'})); post({op: 'p4_print', what: 'reportcsv'}).catch(() => {}); return toast(i18n('CSV préparé.'), 'success'); }
                    if (e.target.closest('[data-sp4-rep-print]')) { e.stopPropagation(); UI().openPrintDialog({title: i18n('Rapport annuel {y}', {y: cur.year}), key: 'succ-rapport', paper: 'A4', photos: false, html: C().reportHtml(cur, {t: i18n, money})}); post({op: 'p4_print', what: 'report'}).catch(() => {}); }
                });
            }});
    }
    P4.reportDialog = reportDialog;

    /* ═════ Branché sur les outils de plus ═════ */
    const prevTabs = SP.tabs, prevTab = SP.tab, prevAfter = SP.after, prevBoard = SP.boardMore;
    SP.tabs = T0 => { const T1 = prevTabs ? prevTabs(T0) : T0; return T1.some(t => t[0] === TAB[0]) ? T1 : [...T1, TAB]; };
    SP.tab = (k, body, D, R, P_) => (k === TAB[0] ? render(body, D, R, P_) : prevTab?.(k, body, D, R, P_));
    SP.after = (tab, body, D, R, P_) => {
        prevAfter?.(tab, body, D, R, P_);
        if (tab !== 'journal' || hidden() || !D) return;
        const h = timelineHtml(D); if (h) body.insertAdjacentHTML('afterbegin', h);
    };
    SP.boardMore = () => [...(prevBoard ? prevBoard() : []), `<button type="button" data-sp4-tpls>📋 ${esc(i18n('Modèles de dossier'))}</button>`, `<button type="button" data-sp4-dash-open>📊 ${esc(i18n('Rentabilité des dossiers'))}</button>`, `<button type="button" data-sp4-report-open>📅 ${esc(i18n('Rapport annuel'))}</button>`];

    /* ═════ Les clics et les saisies ═════ */
    async function remindDialog(D, c) {
        const due = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
        ext.openDialog({eyebrow: `📅 ${D.number}`, title: i18n('🔔 Un rappel'), submitLabel: i18n('Ajouter le rappel'),
            body: `<div class="succ-form"><label>${esc(i18n('Quoi'))}<input name="what" maxlength="200" value="${esc(c.next || '')}" placeholder="${esc(i18n('ex. : rappeler pour le contrat'))}"></label><label>${esc(i18n('Le'))}<input type="date" name="due" value="${due}" required></label><p class="ui-hint">${esc(i18n('Le rappel porte le n° du dossier, jamais le nom de l’héritier.'))}</p></div>`,
            onSubmit: async f => {
                let r; try { r = await post({op: 'p4_remind', case_id: D.id, due: f.due.value, what: f.what.value}); } catch (e) { toast(e.message, 'error'); return false; }
                A().undoToast(i18n('Rappel ajouté : {t}', {t: r.title}), {undo: async () => { await post({op: 'p4_remind_undo', case_id: D.id, id: r.id}); }});
            }});
    }
    async function delItem(D, id) {
        try { await post({op: 'p4_item_delete', case_id: D.id, id}); } catch (e) { return toast(e.message, 'error'); }
        A().undoToast(i18n('Ligne supprimée'), {undo: async () => { await post({op: 'p4_item_restore', case_id: D.id, id}); reload(); }}); reload();
    }
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || hidden()) return;
        if (t.closest('[data-sp4-tpls]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return tplDialog(); }
        if (t.closest('[data-sp4-dash-open]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return dashDialog(); }
        if (t.closest('[data-sp4-report-open]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return reportDialog(); }
        const D = H()?.cur?.(); if (!D || !t.closest('[data-sp4]')) return;
        const R = ext.successoral?.currentR?.();
        const tb = t.closest('[data-sp4-tool]'); if (tb) { P4.setTool(tb.dataset.sp4Tool); return reload(); }
        if (!D.p4) return;
        const ad = t.closest('[data-sp4-add]'); if (ad) return itemDialog(D, R, ad.dataset.sp4Add);
        const on = t.closest('[data-sp4-opt-new]'); if (on) return itemDialog(D, R, 'option', null, {person_id: Number(on.dataset.sp4OptNew), day: today()});
        const ed = t.closest('[data-sp4-edit]'); if (ed) { const [tk, id] = ed.dataset.sp4Edit.split(':'); const x = (D.p4.items[tk] || []).find(y => y.id === Number(id)); if (x) itemDialog(D, R, tk, x); return; }
        const dl = t.closest('[data-sp4-del]'); if (dl) return delItem(D, Number(dl.dataset.sp4Del));
        const cd = t.closest('[data-sp4-cad]'); if (cd) return ext.cadastre?.open?.(Number(cd.dataset.sp4Cad), {dialog: true});
        if (t.closest('[data-sp4-cad-new]')) return ext.cadastre?.edit?.(null, D.deceased_id ? {person: {id: D.deceased_id, title: D.deceased}} : {});
        if (t.closest('[data-sp4-euros]')) { const n = P4.netText(D); if (!n) return toast(i18n('L’actif net doit être positif.'), 'error'); OUT().setEuroText?.(D.id, n); OUT().setEuroMode?.('eur'); return ext.successoral?.openCase?.(D.id, 'heirs'); }
        const rm = t.closest('[data-sp4-remind]'); if (rm) { const c = (D.p2?.calls || []).find(x => x.id === Number(rm.dataset.sp4Remind)); if (c) remindDialog(D, c); return; }
        if (t.closest('[data-sp4-sim-apply]')) {
            const pid = sim.pid, status = sim.status;
            let r; try { r = await post({op: 'override', case_id: D.id, person_id: pid, field: 'status', value: status}); } catch (err) { return toast(err.message, 'error'); }
            A().undoToast(i18n('{name} : hypothèse appliquée, dévolution recalculée', {name: nameOf(D, pid)}), {undo: async () => { await post({op: 'override', case_id: D.id, person_id: pid, field: 'status', value: r.prev ?? ''}); reload(); }});
            return reload();
        }
        if (t.closest('[data-sp4-tpl-apply]')) {
            const k = t.closest('[data-sp4]').querySelector('[data-sp4-tpl-pick]')?.value; if (!k) return toast(i18n('Choisis un modèle.'), 'error');
            let r; try { r = await post({op: 'p4_tpl_apply', case_id: D.id, tpl: k}); } catch (err) { return toast(err.message, 'error'); }
            A().undoToast(i18n('Modèle « {m} » : {n} étape(s) ajoutée(s) aux échéances', {m: tplLabel(k), n: r.ids.length}), {undo: async () => { await post({op: 'p4_tpl_undo', case_id: D.id, ids: r.ids, prev_options: r.prev_options}); reload(); }});
            return reload();
        }
        if (t.closest('[data-sp4-2705-copy]')) { const F = C().form2705(D, R, {t: i18n, money}); try { await navigator.clipboard.writeText(`${i18n('Brouillon, à vérifier sur le formulaire officiel')}\n\n${C().form2705Text(F)}`); toast(i18n('Brouillon copié.'), 'success'); } catch (_) { toast(i18n('Copie impossible dans ce navigateur.'), 'error'); } return; }
        if (t.closest('[data-sp4-2705-print]')) { const el = t.closest('[data-sp4]').querySelector('[data-sp4-2705]'); UI().openPrintDialog({title: i18n('Brouillon 2705 — dossier {n}', {n: D.number}), key: 'succ-2705', paper: 'A4', photos: false, html: `<section data-k-page style="font:10pt Arial,sans-serif"><p style="border:1.5px solid #000;padding:2mm;font-weight:700">⚠ ${esc(i18n('Brouillon, à vérifier sur le formulaire officiel'))}</p><h1 style="font-size:14pt">${esc(i18n('Brouillon 2705 — dossier {n}', {n: D.number}))}</h1>${el ? el.innerHTML : ''}</section>`}); post({op: 'p4_print', what: '2705', case_id: D.id}).catch(() => {}); }
    });
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest || hidden() || !t.closest('[data-sp4]')) return;
        const D = H().cur(); if (!D?.p4) return;
        if (t.matches('[data-sp4-sim-pid]')) { sim.pid = Number(t.value); return reload(); }
        if (t.matches('[data-sp4-sim-st]')) { sim.status = t.value === 'dead_before' ? 'dead_before' : 'renonce'; return reload(); }
        const st = t.closest('[data-sp4-step]');
        if (st) {
            const [id, k] = st.dataset.sp4Step.split(':'); const x = (D.p4.items.protect || []).find(y => y.id === Number(id)); if (!x) return;
            const done = new Set(x.done || []); if (st.checked) done.add(k); else done.delete(k);
            const {id: _i, pos: _p, updated_at: _u, ...data} = x; data.done = [...done];
            let r; try { r = await post({op: 'p4_item_save', case_id: D.id, tool: 'protect', id: x.id, data}); } catch (err) { toast(err.message, 'error'); return reload(); }
            A().undoToast(i18n(st.checked ? 'Étape cochée' : 'Étape décochée'), {undo: async () => { await post({op: 'p4_item_undo_edit', case_id: D.id, tool: 'protect', id: x.id, prev: r.prev}); reload(); }});
            return reload();
        }
    });
    void TOOL_OF;
})();
