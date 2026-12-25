/* LCNDA — ⚖️ Dossiers de succession, six aides de plus : l'onglet « 🧭 Aides » d'un dossier, et deux outils de la page des successions.
 *  Onglet : 🔍 Autres héritiers possibles ? (les trous de l'arbre, cochés « vérifié », ↶) · 👵 Valeur de l'usufruit (barème de
 *  l'art. 669 du CGI ↗ Légifrance, indicatif ; repris dans 👥 Héritiers en euros) · 🌐 Courriers en langue étrangère (sept langues,
 *  les champs des ✉️ courriers en série) · 📝 Procuration et attestation sur l'honneur (↗ le formulaire officiel de renonciation,
 *  jamais copié). Page des successions (⋯) : ⏱ Délais moyens (tous les vrais dossiers) · 🎓 Dossier d'exemple (famille VALOMBRE,
 *  fictive, marqué « Exemple », supprimable ; jamais dans les rapports ni les statistiques).
 * Rien n'est envoyé en ligne. Chaque geste : « ↶ Annuler », jamais de question.
 * Calculs sans écran : heritage-successoral-plus6-core.js ; serveur : lib/successoral_plus6.php ; essai : tests/test-successoral-plus6.js.
 * Mode consultation et invités : rien (la page des successions n'y est pas montrée ; le serveur refuse tout).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, C = () => window.LCNDA_SUCC_P6, C2 = () => window.LCNDA_SUCC_P2, OC = () => window.LCNDA_SUCC_OUTILS;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SP = ext.succPlus2 = ext.succPlus2 || {};
    const P6 = ext.succPlus6 = ext.succPlus6 || {};
    const H = () => SP.h;
    const OUT = () => ext.succOutils || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const hidden = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const toast = (...a) => A().toast(...a);
    const get = (op, q) => H().get(op, q).then(r => (r && r.result !== undefined ? r.result : r)), post = b => H().post(b);
    const money = c => (c == null ? '—' : H().money(c));
    const reload = () => H().reload();
    const today = () => H().today();
    const TAB = ['succ6', '🧭 Aides'];
    const ro = D => !!(D.archived || D.state === 'archive' || D.p3?.keep?.purged_at);
    const heirs = R => (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
    const out = (href, label) => `<a class="sp3-out" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
    const INDIC = () => `<p class="sp6-indic">${esc(i18n('Indicatif : un ordre d’idée, à faire vérifier par le notaire.'))}</p>`;
    let tool = 'gaps'; // l'outil ouvert : en mémoire seulement
    const draft = {lang: 'en', model: 'procuration', pid: 0, value: ''}; // en mémoire seulement : rien n'est gardé

    const box = (k, inner, actions = '', hint = '') => { const T = C().TOOLS.find(x => x[0] === k); return `<section class="succ-box sp3-box sp6-box" data-sp6-box="${k}"><div class="succ-box-head"><h3>${T[1]} ${esc(i18n(T[2]))}</h3><div class="succ-acts">${actions}</div></div>${inner}${hint ? `<p class="ui-hint">${hint}</p>` : ''}</section>`; };
    /** l'expéditeur des ✉️ courriers en série (Courriers : « Expéditeur »), sinon 🏢 Mon cabinet */
    const sender = () => { let s = {}; try { s = JSON.parse(localStorage.getItem('genealogie-courriers-lettres') || '{}')?.sender || {}; } catch (_) { s = {}; } return [s.name, s.address].filter(Boolean).join(', ') || SP.cabinet?.()?.name || ''; };
    const valuesFor = (D, row) => OC().letterValues(D, row, {t: i18n, date: H().fmtDate(today()), sender: sender()});

    /* ═════ 🔍 Autres héritiers possibles ? ═════ */
    function panelGaps(D) {
        const G = C().gaps(D, {t: i18n}), K = Object.fromEntries(C().GAP_KINDS.map(k => [k[0], k]));
        const open = G.filter(g => !g.checked).length;
        const item = g => `<li class="sp3-card sp6-gap${g.checked ? ' is-done' : ''}" data-sp6-gap-item="${esc(g.key)}"><div><b>${K[g.kind][1]} ${esc(i18n(K[g.kind][2]))}</b> · ${esc(g.name)}<p class="sp3-note">${esc(g.text)}</p>${g.checked ? `<small class="muted">${esc(i18n('Vérifié le {d}', {d: H().fmtDate(g.checked)}))}</small>` : ''}</div>
            <div class="sp3-act">${H().ck(i18n('Vérifié'), `data-sp6-gap="${esc(g.key)}" data-sp6-label="${esc(`${i18n(K[g.kind][2])} · ${g.name}`)}"${ro(D) ? ' disabled' : ''}`, !!g.checked)}</div></li>`;
        const body = G.length ? `<p class="sp6-sum" aria-live="polite">${esc(i18n('Pistes à vérifier : {n} sur {m}', {n: open, m: G.length}))}</p><ul class="sp3-list" data-sp6-gaps>${G.map(item).join('')}</ul>`
            : A().empty(i18n(D.deceased_id ? 'Aucun trou repéré dans l’arbre du défunt.' : 'Choisis d’abord le défunt du dossier.'), {icon: '🔍'});
        return box('gaps', body, '', esc(i18n('D’après l’arbre de la base : mariages sans enfant connu, frères et sœurs sans décès connu, remariages, enfants morts sans descendance vérifiée, parents dont la fratrie n’a pas été cherchée. Coche « Vérifié » quand c’est fait.')));
    }

    /* ═════ 👵 Valeur de l'usufruit ═════ */
    function panelUsu(D, R) {
        const K = C(), U = K.usufructuary(D, R), u = U && U.age != null ? K.usufruct(U.age) : null;
        const who = U?.name ? `<p>${esc(i18n('Usufruitier : {name}', {name: U.name}))}${U.auto && U.age != null ? ` — ${esc(i18n('{n} ans au décès, d’après sa fiche', {n: U.age}))}${U.exact ? '' : ` <small class="muted">(${esc(i18n('année seule : à préciser'))})</small>`}` : ''}</p>` : `<p class="muted">${esc(i18n('Pas de conjoint dans la dévolution : tape l’âge de l’usufruitier.'))}</p>`;
        const age = `<label class="sp6-age">${esc(i18n('Âge de l’usufruitier (tapé à la main)'))}<input type="number" min="0" max="120" inputmode="numeric" data-sp6-age value="${esc(D.p6?.usu_age ?? '')}" placeholder="${esc(U?.auto && U.age != null ? String(U.age) : '')}"${ro(D) ? ' disabled' : ''}></label>`;
        const rows = K.BAREME_ROWS.map((r, i) => `<tr class="${u && u.row === i ? 'is-on' : ''}"><td>${esc(r.to == null ? i18n('{a} ans et plus', {a: r.from}) : r.from ? i18n('De {a} à {b} ans', {a: r.from, b: r.to}) : i18n('Moins de {a} ans', {a: r.to + 1}))}</td><td class="succ-eur-n">${r.usu} %</td><td class="succ-eur-n">${r.nue} %</td></tr>`).join('');
        const table = `<div class="succ-scroll"><table class="succ-table sp6-table" data-sp6-bareme><thead><tr><th>${esc(i18n('Âge de l’usufruitier'))}</th><th>${esc(i18n('Usufruit'))}</th><th>${esc(i18n('Nue-propriété'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
        const v = draft.value || ext.succPlus4?.netText?.(D) || '';
        const calc = `<label class="sp6-val">${esc(i18n('Valeur en pleine propriété (€)'))}<input data-sp6-value inputmode="decimal" maxlength="40" value="${esc(v)}" placeholder="187 450,00"></label><div data-sp6-usu-out>${usuOut(D, R, v)}</div>`;
        return box('usu', `${who}${age}${u ? `<p class="sp6-big" data-sp6-pct>${esc(i18n('Usufruit {u} % · nue-propriété {n} %', {u: u.usu, n: u.nue}))}</p>` : ''}${table}${calc}${INDIC()}
            <div class="succ-acts">${OUT().setEuroText ? `<button type="button" class="button small secondary" data-sp6-euros>💶 ${esc(i18n('Voir dans 👥 Héritiers, en euros'))}</button>` : ''}${out(K.LINKS.cgi669, i18n('Légifrance : CGI art. 669 (barème de l’usufruit)'))}</div>`, '',
            esc(i18n('Barème fiscal de l’usufruit viager : la valeur dépend de l’âge de l’usufruitier au jour du décès. Pour un usufruit à durée fixe, le calcul est différent : demande au notaire.')));
    }
    function usuOut(D, R, text) {
        const K = C(), U = K.usufructuary(D, R); if (!U || U.age == null) return '';
        const c = String(text || '').trim() ? C2().cents(text) : null; if (c == null || c <= 0) return '';
        const E = K.usuEuros(R, c, U.age); if (!E) return '';
        return `<div class="succ-scroll"><table class="succ-table sp6-table" data-sp6-usu><thead><tr><th>${esc(i18n('Qui'))}</th><th>${esc(i18n('Ce qu’il reçoit'))}</th><th>${esc(i18n('Valeur (indicative)'))}</th></tr></thead><tbody>
            <tr><td><b>${esc(U.name || i18n('Usufruitier'))}</b></td><td>${esc(i18n('Usufruit ({p} %)', {p: E.pct}))}</td><td class="succ-eur-n">${esc(money(E.usu.cents))}</td></tr>
            ${E.lines.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${esc(i18n('Nue-propriété'))}</td><td class="succ-eur-n">${esc(money(l.cents))}</td></tr>`).join('')}</tbody>
            <tfoot><tr><th colspan="2">${esc(i18n('Total'))}</th><td class="succ-eur-n"><b>${esc(money(E.total))}</b></td></tr></tfoot></table></div>`;
    }
    /** 💶 👥 Héritiers en euros (heritage-successoral-outils.js) : si le conjoint prend l'usufruit de tout, la valeur selon le barème */
    P6.usuEuros = (D, R, cents) => {
        if (!C() || !D || !R) return '';
        const U = C().usufructuary(D, R); if (!U || U.age == null) return '';
        const E = C().usuEuros(R, cents, U.age); if (!E) return '';
        return `<section class="sp6-usu-eur" data-sp6-usu-eur><h4 class="succ-eur-hyp">${esc(i18n('Si le conjoint choisit l’usufruit de la totalité : {name}, {n} ans → usufruit {p} %', {name: U.name || '', n: U.age, p: E.pct}))}</h4>
            <div class="succ-scroll"><table class="succ-table succ-eur"><tbody><tr><td><b>${esc(U.name)}</b></td><td>${esc(i18n('Usufruit'))}</td><td class="succ-eur-n">${esc(money(E.usu.cents))}</td></tr>${E.lines.map(l => `<tr><td><b>${esc(l.name)}</b></td><td>${esc(i18n('Nue-propriété'))}</td><td class="succ-eur-n">${esc(money(l.cents))}</td></tr>`).join('')}</tbody></table></div>
            <p class="ui-hint">${esc(i18n('Indicatif : barème de l’art. 669 du CGI (usufruit viager), à faire vérifier par le notaire.'))} ${out(C().LINKS.cgi669, i18n('Légifrance : CGI art. 669 (barème de l’usufruit)'))}</p></section>`;
    };

    /* ═════ 🌐 Courriers en langue étrangère · 📝 Procuration et attestation ═════ */
    const heirSel = R => { const H_ = heirs(R); if (!H_.some(h => h.id === draft.pid)) draft.pid = H_[0]?.id || 0; return `<label>${esc(i18n('Héritier'))}<select data-sp6-pid>${H_.length ? H_.map(h => `<option value="${h.id}"${h.id === draft.pid ? ' selected' : ''}>${esc(h.name)}</option>`).join('') : `<option value="0">—</option>`}</select></label>`; };
    const rowOf = R => heirs(R).find(h => h.id === draft.pid) || {id: 0, kin: ''};
    function letterOf(D, R, kind) {
        const row = rowOf(R), v = valuesFor(D, row), g = D.graph?.persons?.[row.id]?.gender || '';
        return kind === 'lang' ? C().foreignLetter(draft.lang, v, g, today()) : C().modelLetter(draft.model, v);
    }
    const emptyNote = L => (L.empty.length ? `<p class="ui-hint" data-sp6-empty>${esc(i18n('Champs vides : {l}', {l: L.empty.map(f => `{${f}}`).join(', ')}))}</p>` : '');
    const letterActs = (D, kind) => `<div class="succ-acts"><button type="button" class="button small secondary" data-sp6-copy>⧉ ${esc(i18n('Copier'))}</button><button type="button" class="button small secondary" data-sp6-print>🖨 ${esc(i18n('Imprimer ou PDF'))}</button>${ro(D) ? '' : `<button type="button" class="button small secondary" data-sp6-keep="${kind}">＋ ${esc(i18n('Garder comme modèle à moi'))}</button>${kind === 'lang' && draft.pid && !D.example ? `<button type="button" class="button small" data-sp6-file>📮 ${esc(i18n('Ranger dans le Registre de courriers'))}</button>` : ''}`}</div>`;
    function panelLang(D, R) {
        const L = letterOf(D, R, 'lang');
        return box('lang', `<div class="sp6-form">${heirSel(R)}<label>${esc(i18n('Langue de la lettre'))}<select data-sp6-lang>${C().LANGS.map(([k, l]) => `<option value="${k}"${k === draft.lang ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
            <label class="sp6-letter">${esc(i18n('La lettre (dans la langue de l’héritier)'))}<textarea data-sp6-text rows="16" maxlength="20000" data-i18n-off>${esc(L.text)}</textarea></label>${emptyNote(L)}${letterActs(D, 'lang')}`, '',
            esc(i18n('Les champs des ✉️ courriers en série ({civilité}, {prénom}, {nom}, {adresse}, {dossier}, {notaire}, {date}, {expéditeur}) ; jamais le nom du défunt. Relis la lettre : la traduction n’est pas vérifiée.')));
    }
    function panelModels(D, R) {
        const L = letterOf(D, R, 'models');
        return box('models', `<div class="sp6-form">${heirSel(R)}<label>${esc(i18n('Modèle'))}<select data-sp6-model>${C().MODELS.map(m => `<option value="${m.key}"${m.key === draft.model ? ' selected' : ''}>${m.icon} ${esc(i18n(m.label))}</option>`).join('')}</select></label></div>
            <label class="sp6-letter">${esc(i18n('Le texte'))}<textarea data-sp6-text rows="16" maxlength="20000" data-i18n-off>${esc(L.text)}</textarea></label>${emptyNote(L)}${letterActs(D, 'models')}
            <div class="sp6-renonce"><h4>${esc(i18n('Renoncer à la succession'))}</h4><p>${esc(i18n('La renonciation se fait avec le formulaire officiel, à remplir par l’héritier : l’app n’en garde pas de copie.'))}</p><p>${out(C().LINKS.renonciation, i18n('Service-public : formulaire de renonciation à une succession'))}</p></div>`, '',
            esc(i18n('Modèles à relire et à adapter : ils ne remplacent pas l’avis du notaire.')));
    }

    /* ═════ L'onglet ═════ */
    function render(body, D, R) {
        if (hidden() || !D) { body.innerHTML = ''; return; }
        if (!C()) { body.innerHTML = UI().notice('info', i18n('Onglet indisponible pour ce dossier.')); return; }
        const n = {gaps: String(C().gaps(D).filter(g => !g.checked).length || '')};
        const nav = `<div class="sp3-nav sp6-nav" role="group" aria-label="${esc(i18n('Aides du dossier'))}">${C().TOOLS.map(([k, ic, l]) => `<button type="button" class="sp3-navbtn${k === tool ? ' is-on' : ''}" data-sp6-tool="${k}" aria-pressed="${k === tool}"><span aria-hidden="true">${ic}</span><span>${esc(i18n(l))}</span>${n[k] ? `<b class="succ-k">${esc(n[k])}</b>` : ''}</button>`).join('')}</div>`;
        const P = {gaps: panelGaps, usu: panelUsu, lang: panelLang, models: panelModels}[tool] || panelGaps;
        let inner; try { inner = P(D, R); } catch (e) { console.error(e); inner = UI().notice('error', e.message); }
        body.innerHTML = `<div class="sp6" data-sp6="${D.id}">${nav}<div class="sp3-panel sp6-panel" data-sp6-panel="${tool}">${ro(D) ? UI().notice('info', i18n('Dossier archivé ou purgé : lecture seule.')) : ''}${inner}</div></div>`;
    }
    P6.render = render; P6.tool = () => tool;
    P6.setTool = k => { if (C().TOOLS.some(t => t[0] === k)) tool = k; };

    /* ═════ 🎓 Le dossier d'exemple ═════ */
    const exampleBanner = () => `<div class="sp6-example" data-sp6-example role="note"><b>🎓 ${esc(i18n('Exemple'))}</b><span>${esc(i18n('Dossier fictif (famille VALOMBRE) pour apprendre : aucune fiche de ta généalogie, jamais compté dans les rapports ni les statistiques.'))}</span><button type="button" class="button small secondary" data-sp6-example-del>🗑 ${esc(i18n('Supprimer l’exemple'))}</button></div>`;
    async function openExample() {
        let r; try { r = await post({op: 'p6_example_open'}); } catch (e) { return toast(e.message, 'error'); }
        if (r.created) A().undoToast(i18n('Dossier d’exemple ouvert'), {undo: async () => { await post({op: 'delete', id: r.id}); ext.successoral?.openCase?.(0); }});
        ext.successoral?.openCase?.(r.id, TAB[0]);
    }
    P6.openExample = openExample;
    async function delExample(D) {
        try { await post({op: 'delete', id: D.id}); } catch (e) { return toast(e.message, 'error'); }
        A().undoToast(i18n('Dossier d’exemple supprimé'), {undo: async () => { await post({op: 'restore', id: D.id}); ext.successoral?.openCase?.(D.id, TAB[0]); }});
        ext.successoral?.openCase?.(0);
    }

    /* ═════ ⏱ Délais moyens (tous les vrais dossiers) ═════ */
    const STEP_L = {ouvert: 'Ouvert', recherche: 'En recherche', trouves: 'Héritiers trouvés', remis: 'Remis au notaire', clos: 'Clos'};
    const bar = (v, max) => `<span class="sp6-bar" aria-hidden="true"><i style="width:${C().barPct(v, max)}%"></i></span>`;
    const days = n => (n == null ? '—' : i18n('{n} jours', {n}));
    async function delaysDialog() {
        let r; try { r = await get('p6_delays'); } catch (e) { return toast(e.message, 'error'); }
        const maxS = Math.max(0, ...r.steps.map(s => s.avg)), maxO = Math.max(0, ...r.orgs.map(o => o.avg || 0)), h = r.heirs;
        const tiles = [['Dossiers comptés', String(r.cases)], ['Héritiers contactés', String(h.contacted)], ['Taux de réponse', h.rate == null ? '—' : `${h.rate} %`], ['Contrats signés', String(h.signed)], ['Délai moyen de signature', days(h.sign_days)]];
        const body = `<div class="sp4-tiles sp6-tiles">${tiles.map(([l, v]) => `<div class="sp4-tile"><small>${esc(i18n(l))}</small><b>${esc(v)}</b></div>`).join('')}</div>
            <h4>${esc(i18n('Durée moyenne par étape'))}</h4>${r.steps.length ? `<div class="succ-scroll"><table class="succ-table sp6-table" data-sp6-steps><thead><tr><th>${esc(i18n('Étape'))}</th><th>${esc(i18n('Dossiers', {ctx: 'files'}))}</th><th>${esc(i18n('Moyenne'))}</th><th></th></tr></thead><tbody>${r.steps.map(s => `<tr><td>${esc(i18n(STEP_L[s.from]))} → ${esc(i18n(STEP_L[s.to]))}</td><td>${s.n}</td><td>${esc(days(s.avg))}</td><td class="sp6-barcell">${bar(s.avg, maxS)}</td></tr>`).join('')}</tbody></table></div>` : A().empty(i18n('Pas encore de changement d’état noté au journal.'), {icon: '⏱'})}
            <h4>${esc(i18n('Délai de réponse par organisme'))}</h4>${r.orgs.length ? `<div class="succ-scroll"><table class="succ-table sp6-table" data-sp6-orgs><thead><tr><th>${esc(i18n('Organisme'))}</th><th>${esc(i18n('Demandes'))}</th><th>${esc(i18n('Sans réponse'))}</th><th>${esc(i18n('Moyenne'))}</th><th></th></tr></thead><tbody data-i18n-off>${r.orgs.map(o => `<tr><td>${esc(o.who)}</td><td>${o.n}</td><td>${o.pending}</td><td>${esc(days(o.avg))}</td><td class="sp6-barcell">${bar(o.avg || 0, maxO)}</td></tr>`).join('')}</tbody></table></div>` : A().empty(i18n('Pas encore de demande d’acte rangée dans le Registre.'), {icon: '⏳'})}
            <p class="ui-hint">${esc(i18n('D’après ce qui est déjà noté : le journal des dossiers (changements d’état), les courriers aux héritiers (réponse, contrat signé) et les demandes d’actes du Registre. Le dossier d’exemple n’est jamais compté.'))}</p>`;
        ext.openDialog({eyebrow: '⏱', title: i18n('Délais moyens'), wide: true, submitLabel: i18n('Fermer'), body: `<div class="sp6-delays" data-sp6-delays>${body}</div>`});
    }
    P6.delaysDialog = delaysDialog;

    /* ═════ Branché sur les outils de plus ═════ */
    const prevTabs = SP.tabs, prevTab = SP.tab, prevAfter = SP.after, prevBoard = SP.boardMore;
    SP.tabs = T0 => { const T1 = prevTabs ? prevTabs(T0) : T0; return T1.some(t => t[0] === TAB[0]) ? T1 : [...T1, TAB]; };
    SP.tab = (k, body, D, R, P_) => (k === TAB[0] ? render(body, D, R) : prevTab?.(k, body, D, R, P_));
    SP.after = (tab, body, D, R, P_) => {
        prevAfter?.(tab, body, D, R, P_);
        if (hidden() || !D?.example || body.querySelector('[data-sp6-example]')) return;
        body.insertAdjacentHTML('afterbegin', exampleBanner());
    };
    SP.boardMore = () => [...(prevBoard ? prevBoard() : []), `<button type="button" data-sp6-delays-open>⏱ ${esc(i18n('Délais moyens'))}</button>`, `<button type="button" data-sp6-example-open>🎓 ${esc(i18n('Dossier d’exemple (pour apprendre)'))}</button>`];

    /* ═════ Les clics et les saisies ═════ */
    const textOf = el => el.closest('[data-sp6]')?.querySelector('[data-sp6-text]')?.value || '';
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || hidden()) return;
        if (t.closest('[data-sp6-delays-open]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return delaysDialog(); }
        if (t.closest('[data-sp6-example-open]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return openExample(); }
        const D = H()?.cur?.(); if (!D) return;
        if (t.closest('[data-sp6-example-del]')) { e.preventDefault(); return delExample(D); }
        if (!t.closest('[data-sp6]')) return;
        const R = ext.successoral?.currentR?.();
        const tb = t.closest('[data-sp6-tool]'); if (tb) { P6.setTool(tb.dataset.sp6Tool); return reload(); }
        if (t.closest('[data-sp6-euros]')) {
            const v = t.closest('[data-sp6]').querySelector('[data-sp6-value]')?.value || ''; if (!v.trim()) return toast(i18n('Tape la valeur en euros.'), 'error');
            OUT().setEuroText?.(D.id, v); OUT().setEuroMode?.('eur'); return ext.successoral?.openCase?.(D.id, 'heirs');
        }
        if (t.closest('[data-sp6-copy]')) { try { await navigator.clipboard.writeText(textOf(t)); toast(i18n('Texte copié.'), 'success'); } catch (_) { toast(i18n('Copie impossible dans ce navigateur.'), 'error'); } return; }
        if (t.closest('[data-sp6-print]')) {
            UI().openPrintDialog({title: i18n('Courrier — dossier {n}', {n: D.number}), key: 'courrier', paper: 'A4', photos: false, html: `<section data-k-page style="font:11pt/1.5 Georgia,serif;white-space:pre-wrap">${esc(textOf(t))}</section>`});
            return post({op: 'journal', case_id: D.id, kind: 'pdf', text: i18n('Courrier imprimé (🧭 Aides)')}).catch(() => {});
        }
        const kp = t.closest('[data-sp6-keep]');
        if (kp) {
            const lang = kp.dataset.sp6Keep === 'lang', m = C().MODELS.find(x => x.key === draft.model);
            const name = lang ? i18n('Lettre à un héritier — {l}', {l: (C().LANGS.find(x => x[0] === draft.lang) || [])[1] || draft.lang}) : i18n(m.label);
            let r; try { r = await post({op: 'tpl_save', name, kind: lang ? 'contact' : 'autre', body: lang ? C().foreignTemplate(draft.lang) : m.body}); } catch (err) { return toast(err.message, 'error'); }
            return A().undoToast(i18n('Modèle « {m} » gardé dans ✉️ Courriers en série', {m: name}), {undo: async () => { await post({op: 'tpl_delete', id: r.id}); }});
        }
        if (t.closest('[data-sp6-file]')) {
            const row = rowOf(R); if (!row.id) return;
            let r; try { r = await post({op: 'file_letter', case_id: D.id, person_id: row.id, kind: 'etranger', letter: textOf(t), objet: i18n('Lettre à un héritier ({l}) : {name}', {l: draft.lang, name: row.name}), relance_jours: 60}); } catch (err) { return toast(err.message, 'error'); }
            A().undoToast(i18n('Courrier rangé dans le Registre de courriers'), {undo: async () => { await post({op: 'unfile_letter', case_id: D.id, courrier_id: r.courrier_id}); reload(); }});
            return reload();
        }
    });
    document.addEventListener('input', e => {
        const t = e.target; if (!t.matches?.('[data-sp6-value]') || hidden()) return;
        const D = H()?.cur?.(), R = ext.successoral?.currentR?.(); if (!D) return;
        draft.value = t.value; const o = t.closest('[data-sp6]')?.querySelector('[data-sp6-usu-out]'); if (o) o.innerHTML = usuOut(D, R, t.value);
    });
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest || hidden() || !t.closest('[data-sp6]')) return;
        const D = H().cur(); if (!D) return;
        if (t.matches('[data-sp6-pid]')) { draft.pid = Number(t.value) || 0; return reload(); }
        if (t.matches('[data-sp6-lang]')) { draft.lang = t.value; return reload(); }
        if (t.matches('[data-sp6-model]')) { draft.model = t.value; return reload(); }
        if (t.matches('[data-sp6-gap]')) {
            const key = t.dataset.sp6Gap, on = t.checked;
            let r; try { r = await post({op: 'p6_gap_set', case_id: D.id, key, value: on ? today() : '', label: t.dataset.sp6Label || ''}); } catch (err) { toast(err.message, 'error'); return reload(); }
            A().undoToast(i18n(on ? 'Piste vérifiée' : 'Piste à revoir'), {undo: async () => { await post({op: 'p6_gap_set', case_id: D.id, key, value: r.prev, undo: 1}); reload(); }});
            return reload();
        }
        if (t.matches('[data-sp6-age]')) {
            const v = t.value.trim();
            let r; try { r = await post({op: 'p6_meta_save', case_id: D.id, key: 'usu_age', value: v === '' ? null : v}); } catch (err) { toast(err.message, 'error'); return reload(); }
            A().undoToast(i18n(v === '' ? 'Âge repris des fiches' : 'Âge de l’usufruitier noté'), {undo: async () => { await post({op: 'p6_meta_save', case_id: D.id, key: 'usu_age', value: r.prev}); reload(); }});
            return reload();
        }
    });
})();
