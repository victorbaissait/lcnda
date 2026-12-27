/* LCNDA — ⚖️ Dossiers de succession, vingt ajouts (plus7) : l'onglet « 🧷 Compléments » d'un dossier et quatre outils de la page.
 *  Onglet : 🌿 arbre d'un héritier (sa branche seule, sans les montants des autres, imprimable) · 💬 pourquoi j'hérite (le chemin de
 *  parenté dessiné, des noms) · ⏰ relances prêtes (lettre préremplie, champs ✉️ B6) · 📮 lire un accusé de réception (OCR local,
 *  numéro à confirmer) · 📅 échéances en .ics (LCNDA_APP.ics) · 🗒 point d'étape mensuel (sans montants en 🙈 écran partagé) ·
 *  🪪 pièces d'identité (expiration → une échéance) · ⚖️ cas particuliers (adoption, renonciation, indignité, PACS, attribution
 *  préférentielle, Alsace-Moselle ; liens ↗) · 🏛 demandes aux mairies · 💱 anciens francs (↗ Insee) · 🤝 travailler à deux · 🔒 avant de fermer.
 *  Page des successions (⋯) : 📇 carnet d'adresses (commun) · 💸 coût par organisme · 🤝 qui m'envoie des dossiers · 🛡 registre RGPD.
 * Rien n'est envoyé en ligne. Chaque geste : « ↶ Annuler », jamais de question. Montants et parts : indicatifs.
 * Calculs sans écran : heritage-successoral-plus7-core.js ; serveur : lib/successoral_plus7.php ; essai : tests/test-successoral-plus7.js.
 * Mode consultation et invités : rien (la page des successions n'y est pas montrée ; le serveur refuse tout).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, C = () => window.LCNDA_SUCC_P7, C2 = () => window.LCNDA_SUCC_P2, OC = () => window.LCNDA_SUCC_OUTILS;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SP = ext.succPlus2 = ext.succPlus2 || {};
    const P7 = ext.succPlus7 = ext.succPlus7 || {};
    const H = () => SP.h;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const hidden = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const toast = (...a) => A().toast(...a);
    const get = (op, q) => H().get(op, q).then(r => (r && r.result !== undefined ? r.result : r)), post = b => H().post(b);
    const money = c => (c == null ? '—' : H().money(c));
    const reload = () => H().reload();
    const today = () => H().today();
    const fmtDate = s => (s ? H().fmtDate(s) : '');
    const TAB = ['succ7', '🧷 Compléments'];
    const ro = D => !!(D.archived || D.state === 'archive' || D.p3?.keep?.purged_at);
    const heirs = R => (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
    const out = (href, label) => `<a class="sp3-out sp7-out" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
    const INDIC = () => `<p class="sp7-indic">${esc(i18n('Indicatif : un ordre d’idée, à faire vérifier par le notaire.'))}</p>`;
    const masked = () => !!SP.shareOn?.();
    let tool = 'branch'; // l'outil ouvert : en mémoire seulement
    let lastP = null; // les pièces du dossier ouvert (📑, calculées par heritage-successoral.js), pour 🏛
    const draft = {pid: 0, month: '', ocr: null, book: null, merge: null}; // en mémoire seulement : rien n'est gardé dans le navigateur

    const box = (k, inner, actions = '', hint = '') => { const T = C().TOOLS.find(x => x[0] === k); return `<section class="succ-box sp3-box sp7-box" data-sp7-box="${k}"><div class="succ-box-head"><h3>${T[1]} ${esc(i18n(T[2]))}</h3><div class="succ-acts">${actions}</div></div>${inner}${hint ? `<p class="ui-hint">${hint}</p>` : ''}</section>`; };
    const sender = () => { let s = {}; try { s = JSON.parse(localStorage.getItem('genealogie-courriers-lettres') || '{}')?.sender || {}; } catch (_) { s = {}; } return [s.name, s.address].filter(Boolean).join(', ') || SP.cabinet?.()?.name || ''; };
    const senderName = () => { let s = {}; try { s = JSON.parse(localStorage.getItem('genealogie-courriers-lettres') || '{}')?.sender || {}; } catch (_) { s = {}; } return s.name || SP.cabinet?.()?.name || ''; };
    const heirSel = R => { const L = heirs(R); if (!L.some(h => h.id === draft.pid)) draft.pid = L[0]?.id || 0; return `<label class="sp7-field">${esc(i18n('Héritier'))}<select data-sp7-pid>${L.length ? L.map(h => `<option value="${h.id}"${h.id === draft.pid ? ' selected' : ''}>${esc(h.name)}${h.kin ? ` — ${esc(h.kin)}` : ''}</option>`).join('') : `<option value="0">—</option>`}</select></label>`; };
    const printHtml = (D, title, html, key = 'succ-p7') => {
        UI().openPrintDialog({title, key, paper: 'A4', photos: false, html: `<section data-k-page style="font:11pt/1.5 Georgia,serif">${html}</section>`});
        post({op: 'journal', case_id: D.id, kind: 'pdf', text: i18n('Imprimé : {t}', {t: title}).slice(0, 300)}).catch(() => {});
    };
    const actsText = (D, extra = '') => `<div class="succ-acts sp7-acts"><button type="button" class="button small secondary" data-sp7-copy>⧉ ${esc(i18n('Copier'))}</button><button type="button" class="button small secondary" data-sp7-print-text>🖨 ${esc(i18n('Imprimer ou PDF'))}</button>${extra}</div>`;

    /* ═════ 🌿 Arbre d'un héritier ═════ */
    function panelBranch(D, R) {
        const B = draft.pid ? C().branchOf(R, draft.pid) : null;
        const body = !heirs(R).length ? A().empty(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), {icon: '🌿'})
            : !B ? `${heirSel(R)}${UI().notice('info', i18n('Pas de chemin de parenté connu pour cet héritier dans la base.'))}`
            : `<div class="sp7-form">${heirSel(R)}</div>${window.LCNDA_SUCC_CORE.confirmBlock(R)}<div class="sp7-svg" data-sp7-branch>${C().pathSvg(B.steps, {t: i18n, share: B.share, others: B.others})}</div>
                <p class="sp7-mine"><b>${esc(B.name)}</b> — ${esc(B.kin)} · ${esc(i18n('part indicative : {s}', {s: B.share}))}</p>${INDIC()}`;
        return box('branch', body, B ? `<button type="button" class="button small" data-sp7-print-branch>🖨 ${esc(i18n('Imprimer ou PDF'))}</button>` : '',
            esc(i18n('Seulement la branche de cet héritier : le défunt, les liens jusqu’à lui, et les autres héritiers de la même branche sans leurs montants. À donner à l’héritier.')));
    }
    function printBranch(D, R) {
        const B = C().branchOf(R, draft.pid); if (!B) return;
        printHtml(D, i18n('Arbre de {n} — dossier {d}', {n: B.name, d: D.number}), `<h1 style="font-size:15pt">${esc(i18n('Votre branche dans la succession'))}</h1>${window.LCNDA_SUCC_CORE.confirmBlock(R)}<p>${esc(i18n('Dossier {n}', {n: D.number}))} · ${esc(B.name)}</p>
            <div style="max-width:420px">${C().pathSvg(B.steps, {t: i18n, share: B.share, others: B.others})}</div><p>${esc(i18n('Part indicative : {s} de la succession, à confirmer par le notaire.', {s: B.share}))}</p>`);
    }

    /* ═════ 💬 Pourquoi j'hérite ═════ */
    function panelWhy(D, R) {
        const W = draft.pid ? C().whyText(R, draft.pid, {t: i18n}) : null;
        const body = !heirs(R).length ? A().empty(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), {icon: '💬'})
            : !W ? `${heirSel(R)}${UI().notice('info', i18n('Pas de chemin de parenté connu pour cet héritier dans la base.'))}`
            : `<div class="sp7-form">${heirSel(R)}</div><div class="sp7-why" data-sp7-why>${window.LCNDA_SUCC_CORE.confirmBlock(R)}${W.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div><div class="sp7-svg">${C().pathSvg(W.steps, {t: i18n})}</div>${INDIC()}`;
        return box('why', body, W ? `<button type="button" class="button small" data-sp7-print-why>🖨 ${esc(i18n('Imprimer ou PDF'))}</button>` : '',
            esc(i18n('Une explication simple, à remettre à l’héritier : des noms, jamais de numéro de fiche.')));
    }
    function printWhy(D, R) {
        const W = C().whyText(R, draft.pid, {t: i18n}); if (!W) return;
        printHtml(D, i18n('Pourquoi j’hérite — {n}', {n: W.name}), `<h1 style="font-size:15pt">${esc(i18n('Pourquoi vous héritez'))}</h1>${window.LCNDA_SUCC_CORE.confirmBlock(R)}${W.lines.map(l => `<p>${esc(l)}</p>`).join('')}<div style="max-width:420px">${C().pathSvg(W.steps, {t: i18n})}</div>`);
    }

    /* ═════ ⏰ Relances prêtes ═════ */
    function panelRelance(D) {
        const L = C().relancesDue(D, today());
        const item = x => {
            const Lt = C().relanceLetter(D, x, {t: i18n, date: fmtDate(today()), sender: sender(), fmt: fmtDate});
            const who = x.heir ? (D.graph?.persons?.[x.courrier.person_id] ? `${D.graph.persons[x.courrier.person_id].first || ''} ${String(D.graph.persons[x.courrier.person_id].last || '').toLocaleUpperCase('fr')}`.trim() : '') : x.courrier.destinataire;
            return `<li class="sp3-card sp7-relance" data-sp7-relance="${x.courrier.id}" data-sp7-scope><div class="sp3-line"><b>${esc(who || x.courrier.objet || '—')}</b> ${H().badge(i18n('relance prévue le {d} · {n} j de retard', {d: fmtDate(x.courrier.relance_date), n: x.late}), x.late > 14 ? 'red' : 'yellow')}</div>
                <div class="sp3-meta">${esc(x.courrier.objet || '')} · ${esc(i18n('envoyé le {d}', {d: fmtDate(x.courrier.date_envoi)}))}</div>
                <label class="sp7-letter">${esc(i18n('La relance (préremplie)'))}<textarea data-sp7-text rows="12" maxlength="20000" data-i18n-off>${esc(Lt.text)}</textarea></label>
                ${actsText(D, !ro(D) && x.heir && !D.example ? `<button type="button" class="button small" data-sp7-relance-file="${x.courrier.id}">📮 ${esc(i18n('Ranger la relance dans le Registre'))}</button>` : '')}</li>`;
        };
        return box('relance', L.length ? `<p class="sp7-sum">${esc(i18n('Relances à faire : {n}', {n: L.length}))}</p><ul class="sp3-list">${L.map(item).join('')}</ul>` : A().empty(i18n('Aucune relance en retard : rien à faire aujourd’hui.'), {icon: '⏰'}), '',
            esc(i18n('Quand la date de relance d’un courrier est passée sans réponse, la lettre est prête : les champs des ✉️ courriers en série ({civilité}, {nom}, {envoyé_le}…). Relis-la avant de l’envoyer.')));
    }

    /* ═════ 📮 Lire un accusé de réception (OCR local, à confirmer) ═════ */
    let recCache = {at: 0, items: {}};
    async function recItems() { if (Date.now() - recCache.at < 4000) return recCache.items; try { recCache = {at: Date.now(), items: (await get('p2_rec_list')).items || {}}; } catch (_) { recCache = {at: Date.now(), items: {}}; } return recCache.items; }
    function panelAr(D) {
        const cs = (D.courriers || []).slice(0, 60);
        const o = draft.ocr && draft.ocr.caseId === D.id ? draft.ocr : null;
        const prop = o ? `<div class="sp7-ocr" data-sp7-ocr><h4>${esc(i18n('Lu sur l’image — à vérifier'))}</h4>${o.nums.length ? `<div class="sp7-chips">${o.nums.map(n => `<button type="button" class="succ-chip" data-sp7-ocr-pick="${esc(n)}">${esc(C().recPretty(n))}</button>`).join('')}</div>` : `${window.LCNDA_APP.empty(i18n('Aucun numéro de 13 caractères trouvé : tape-le à la main.'))}`}
            <div class="sp7-form"><label class="sp7-field">${esc(i18n('Courrier'))}<select data-sp7-ocr-kid>${cs.map(c => `<option value="${c.id}"${c.id === o.kid ? ' selected' : ''}>${esc(fmtDate(c.date_envoi))} · ${esc(c.objet || c.destinataire || '')}</option>`).join('')}</select></label>
            <label class="sp7-field">${esc(i18n('Numéro du recommandé'))}<input data-sp7-ocr-num maxlength="40" value="${esc(o.nums[0] || '')}" autocomplete="off"></label></div>
            <div class="succ-acts"><button type="button" class="button small" data-sp7-ocr-ok>✓ ${esc(i18n('Confirmer ce numéro'))}</button><button type="button" class="button small secondary" data-sp7-ocr-drop>${esc(i18n('Laisser tomber'))}</button></div>
            <details><summary>${esc(i18n('Le texte lu'))}</summary><pre class="sp7-pre">${esc(o.text.slice(0, 4000))}</pre></details></div>` : '';
        const list = cs.length ? `<div class="succ-scroll"><table class="succ-table sp7-table" data-sp7-ar><thead><tr><th>${esc(i18n('Envoyé'))}</th><th>${esc(i18n('Courrier'))}</th><th>${esc(i18n('Numéro'))}</th><th></th></tr></thead><tbody>${cs.map(c => `<tr data-sp7-ar-row="${c.id}"><td>${esc(fmtDate(c.date_envoi))}</td><td>${esc(c.objet || c.destinataire || '')}</td><td data-sp7-ar-num="${c.id}">…</td><td>${ro(D) ? '' : `<button type="button" class="button small secondary" data-sp7-ar-read="${c.id}" hidden>🔎 ${esc(i18n('Lire l’accusé scanné'))}</button>`}</td></tr>`).join('')}</tbody></table></div>` : A().empty(i18n('Aucun courrier dans ce dossier.'), {icon: '📮'});
        return box('ar', `${prop}${list}${ro(D) || !cs.length ? '' : `<p><label class="button small secondary sp7-file">📁 ${esc(i18n('Choisir une image de l’accusé (reste sur l’ordinateur)'))}<input type="file" accept="image/*" data-sp7-ar-file hidden></label></p>`}`, '',
            esc(i18n('La lecture se fait dans l’app (Tesseract), rien n’est envoyé en ligne. Le numéro proposé est à confirmer : rien n’est écrit sans ton accord.')));
    }
    async function paintAr(body, D) {
        const el = body.querySelector('[data-sp7-ar]'); if (!el) return;
        const items = await recItems(); if (!el.isConnected) return;
        for (const c of D.courriers || []) {
            const r = items[String(c.id)] || {}, cell = el.querySelector(`[data-sp7-ar-num="${c.id}"]`); if (!cell) continue;
            cell.textContent = r.num ? C().recPretty(r.num) : '—';
            const b = el.querySelector(`[data-sp7-ar-read="${c.id}"]`); if (b && (r.ar_media || r.depot_media)) { b.hidden = false; b.dataset.sp7Media = String(r.ar_media || r.depot_media); }
        }
    }
    async function ocrRead(D, src, kid) {
        let text = '';
        try {
            const T = await (ext.succOcr ? Promise.resolve(ext.succOcr) : A().loadOcrEngine());
            const res = await T.recognize(src, 'fra'); text = String(res?.data?.text || '').trim();
        } catch (e) { return toast(i18n('La lecture automatique n’a pas marché : {err}', {err: e?.message || e}), 'error'); }
        if (!text) return toast(i18n('Aucun texte lu sur cette image.'), 'error');
        draft.ocr = {caseId: D.id, kid: kid || D.courriers?.[0]?.id || 0, text, nums: C().recNumbers(text)};
        reload();
    }

    /* ═════ 📅 Échéances et rendez-vous en .ics ═════ */
    function panelIcs(D) {
        const E = C().icsEvents(D, {t: i18n, today: today()});
        const rows = E.slice(0, 40).map(e => `<li><b>${esc(fmtDate(`${e.date.y}-${String(e.date.m).padStart(2, '0')}-${String(e.date.d).padStart(2, '0')}`))}</b> · ${esc(e.summary)}</li>`).join('');
        return box('ics', E.length ? `<p class="sp7-sum">${esc(i18n('Dans le fichier : {n} date(s)', {n: E.length}))}</p><ul class="sp7-ul" data-sp7-ics>${rows}</ul>` : A().empty(i18n('Aucune échéance à venir dans ce dossier.'), {icon: '📅'}),
            E.length ? `<button type="button" class="button small" data-sp7-ics-dl>📅 ${esc(i18n('Télécharger le fichier .ics'))}</button>` : '',
            esc(i18n('Les échéances non faites (déclaration, remise, rendez-vous, pièces d’identité…) et les relances prévues, avec un rappel la veille. Le fichier s’ouvre dans ton agenda ; aucune adresse d’héritier n’y est écrite.')));
    }
    function icsDownload(D) {
        const E = C().icsEvents(D, {t: i18n, today: today()}); if (!E.length) return;
        const ics = A().ics; if (!ics?.build) return toast(i18n('Calendrier indisponible.'), 'error');
        ics.download(`succession-${String(D.number || D.id).replace(/[^\w-]+/g, '-')}.ics`, ics.build(E, {name: i18n('Dossier {n}', {n: D.number})}));
        post({op: 'journal', case_id: D.id, kind: 'export', text: i18n('📅 Échéances exportées au calendrier (.ics) : {n}', {n: E.length})}).catch(() => {});
        toast(i18n('Fichier .ics prêt : {n} date(s).', {n: E.length}), 'success');
    }

    /* ═════ 🗒 Point d'étape mensuel ═════ */
    function panelPoint(D, R) {
        const month = draft.month || today().slice(0, 7);
        const M = C().monthReport(D, R, month, {t: i18n, money, masked: masked(), mask: s => (C2()?.maskAmounts ? C2().maskAmounts(s) : s), fmt: fmtDate, sender: senderName()});
        return box('point', `<div class="sp7-form"><label class="sp7-field">${esc(i18n('Mois'))}<input type="month" data-sp7-month value="${esc(month)}"></label></div>
            ${masked() ? UI().notice('info', i18n('🙈 Écran partagé : le point d’étape est fait sans montants.')) : ''}
            <label class="sp7-letter">${esc(i18n('Le point d’étape (à relire)'))}<textarea data-sp7-text rows="18" maxlength="20000" data-i18n-off data-sp7-point>${esc(M.text)}</textarea></label>${actsText(D)}`, '',
            esc(i18n('Fait d’après le dossier : l’état, les héritiers (en nombre, sans nom ni adresse), les pièces, le journal du mois, les prochaines échéances.')));
    }

    /* ═════ 🪪 Pièces d'identité ═════ */
    function panelIds(D, R) {
        const H_ = heirs(R), ids = D.p7?.ids || {};
        const ST = {ok: ['Valide', 'green'], soon: ['Bientôt expirée', 'yellow'], expired: ['Expirée', 'red'], none: ['Pas notée', 'grey']};
        const rows = H_.map(h => { const x = ids[h.id] || ids[String(h.id)] || null, s = C().idState(x?.expire, today());
            return `<tr data-sp7-id-row="${h.id}"><td><b>${esc(h.name)}</b><br><small class="muted">${esc(h.kin || '')}</small></td>
                <td><select data-sp7-id-kind="${h.id}" aria-label="${esc(i18n('Sorte de pièce'))}"${ro(D) ? ' disabled' : ''}>${C().ID_KINDS.map(([k, l]) => `<option value="${k}"${(x?.kind || 'cni') === k ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></td>
                <td><input type="date" data-sp7-id-exp="${h.id}" data-sp7-name="${esc(h.name)}" value="${esc(x?.expire || '')}" aria-label="${esc(i18n('Expire le'))}"${ro(D) ? ' disabled' : ''}></td>
                <td>${H().badge(i18n(ST[s.state][0]) + (s.days != null && s.state !== 'ok' ? ` (${s.days < 0 ? i18n('depuis {n} j', {n: -s.days}) : i18n('dans {n} j', {n: s.days})})` : ''), ST[s.state][1])}</td></tr>`; }).join('');
        return box('ids', H_.length ? `<div class="succ-scroll"><table class="succ-table sp7-table" data-sp7-ids><thead><tr><th>${esc(i18n('Héritier'))}</th><th>${esc(i18n('Pièce'))}</th><th>${esc(i18n('Expire le'))}</th><th>${esc(i18n('État'))}</th></tr></thead><tbody>${rows}</tbody></table></div>` : A().empty(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), {icon: '🪪'}), '',
            esc(i18n('Seule la date d’expiration est gardée (pas le numéro de la pièce). Une échéance « à faire renouveler » est posée {n} jours avant, dans 🔔 et 📅.', {n: C().ID_WARN})));
    }

    /* ═════ ⚖️ Cas particuliers ═════ */
    function panelCas(D, R) {
        const S = C().special(D, R, {t: i18n}), al = C().alsaceOf(D);
        const sec = s => `<section class="sp7-cas is-${s.level}" data-sp7-cas="${s.key}"><h4>${s.icon} ${esc(s.title)}</h4>${s.lines.map(l => `<p>${esc(l)}</p>`).join('')}
            ${s.check ? `<ul class="sp7-check" data-sp7-alsace-list>${s.check.map(([k, l]) => `<li>☐ ${esc(i18n(l))}</li>`).join('')}</ul>` : ''}<p class="sp7-links">${s.links.map(([u, l]) => out(u, l)).join(' ')}</p></section>`;
        const alsaceSel = `<label class="sp7-field">${esc(i18n('Alsace-Moselle (droit local)'))}<select data-sp7-alsace${ro(D) ? ' disabled' : ''}><option value=""${D.p7?.alsace == null ? ' selected' : ''}>${esc(i18n('Automatique (lieu du décès, adresse)'))}${D.p7?.alsace == null && al.on ? ' · ' + esc(i18n('oui')) : ''}</option><option value="1"${D.p7?.alsace === true ? ' selected' : ''}>${esc(i18n('Oui'))}</option><option value="0"${D.p7?.alsace === false ? ' selected' : ''}>${esc(i18n('Non'))}</option></select></label>`;
        return box('cas', `<div class="sp7-form">${alsaceSel}</div>${S.length ? S.map(sec).join('') : A().empty(i18n('Rien de particulier repéré dans ce dossier.'), {icon: '⚖️'})}${INDIC()}`, '',
            esc(i18n('D’après le dossier : les adoptions, les héritiers notés « renonce » ou « indigne » (👥 Héritiers), un couple sans mariage, une maison ou une exploitation dans l’inventaire, le lieu du décès. Le calcul de la dévolution tient déjà compte de l’adoption, de la renonciation et de l’indignité.')));
    }

    /* ═════ 🏛 Demandes aux mairies (depuis « Pièces à obtenir ») ═════ */
    async function bookItems(force = false) { if (!force && draft.book) return draft.book; try { draft.book = (await get('p7_book')).items || []; } catch (_) { draft.book = []; } return draft.book; }
    function panelMairies(D, R, P_) {
        if (!P_) return box('mairies', A().empty(i18n('Aucune pièce à lister : calcule la dévolution (👥 Héritiers).'), {icon: '🏛'}));
        const groups = C2().groupMissing(D, P_, {scope: SP.cfg?.().group_scope || 'missing', t: i18n});
        const L = C().mairieLetters(D, groups, {t: i18n, book: draft.book || [], sender: sender(), date: fmtDate(today())});
        const card = (g, i) => `<li class="sp3-card sp7-mairie" data-sp7-mairie="${i}" data-sp7-scope><div class="sp3-line"><b>${esc(g.service)}</b> ${H().badge(i18n('{n} acte(s)', {n: g.keys.length}), 'blue')} ${g.fromBook ? H().badge(i18n('adresse du carnet'), 'green') : `<small class="muted">${esc(i18n('adresse : 📇 carnet d’adresses'))}</small>`}</div>
            <label class="sp7-letter">${esc(i18n('La demande (préremplie)'))}<textarea data-sp7-text rows="14" maxlength="20000" data-i18n-off>${esc(g.letter)}</textarea></label>
            ${actsText(D, ro(D) || D.example ? '' : `<button type="button" class="button small" data-sp7-mairie-file="${i}">📮 ${esc(i18n('Ranger dans le Registre'))}</button>`)}</li>`;
        return box('mairies', L.length ? `<ul class="sp3-list">${L.map(card).join('')}</ul>` : A().empty(i18n('Aucune pièce manquante à demander à une mairie.'), {icon: '🏛'}), '',
            esc(i18n('Une demande par mairie, d’après « 🗺 Pièces à obtenir » : la liste des actes, la référence du dossier, le notaire, ton nom. L’adresse vient du 📇 carnet d’adresses quand la mairie y est.')));
    }
    P7.mairieGroups = (D, P_) => C().mairieLetters(D, C2().groupMissing(D, P_, {scope: SP.cfg?.().group_scope || 'missing', t: i18n}), {t: i18n, book: draft.book || []});

    /* ═════ 💱 Anciens francs ═════ */
    function panelFrancs(D) {
        const L = D.p7?.francs || [];
        const row = (x, i) => { const F = C().francs(x.value, x.year);
            return `<tr><td>${esc(x.label || '—')}</td><td class="succ-eur-n">${esc(String(x.value).replace('.', ','))} ${esc(F.old ? i18n('anciens francs') : i18n('francs'))}</td><td>${x.year}</td><td class="succ-eur-n"><b>${F.ok ? esc(money(Math.round(F.eur * 100))) : '—'}</b></td><td>${ro(D) ? '' : `<button type="button" class="icon-button small" data-sp7-franc-del="${i}" aria-label="${esc(i18n('Retirer'))}">×</button>`}</td></tr>`; };
        const form = ro(D) ? '' : `<div class="sp7-form" data-sp7-franc-form><label class="sp7-field">${esc(i18n('Quoi'))}<input data-sp7-f-label maxlength="200" placeholder="${esc(i18n('ex. : vente de la maison de Naves'))}"></label><label class="sp7-field">${esc(i18n('Montant en francs'))}<input data-sp7-f-value inputmode="decimal" maxlength="20" placeholder="12 500"></label><label class="sp7-field">${esc(i18n('Année'))}<input type="number" data-sp7-f-year min="1795" max="2001" placeholder="1950"></label><button type="button" class="button small" data-sp7-franc-add>＋ ${esc(i18n('Ajouter'))}</button></div>`;
        return box('francs', `${form}${L.length ? `<div class="succ-scroll"><table class="succ-table sp7-table" data-sp7-francs><thead><tr><th>${esc(i18n('Quoi'))}</th><th>${esc(i18n('Montant'))}</th><th>${esc(i18n('Année'))}</th><th>${esc(i18n('En euros (valeur nominale)'))}</th><th></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>` : ''}${INDIC()}
            <p>${out(C().LINKS.insee, i18n('Insee : convertisseur franc-euro (érosion monétaire)'))}</p>`, '',
            esc(i18n('Valeur nominale : 100 anciens francs = 1 nouveau franc (1960), puis 6,55957 francs = 1 euro (1999). Pour savoir ce que la somme vaudrait aujourd’hui (pouvoir d’achat), utilise le convertisseur de l’Insee : l’app ne recopie pas ses chiffres.')));
    }

    /* ═════ 🤝 Travailler à deux ═════ */
    function panelShare(D) {
        const N = D.p7?.notes || [];
        const M = draft.merge && draft.merge.caseId === D.id ? draft.merge : null;
        const plan = M ? `<div class="sp7-merge" data-sp7-merge><h4>${esc(i18n('Fichier de {by}', {by: M.plan.by || '?'}))}</h4>${M.plan.sameCase ? '' : UI().notice('warn', i18n('Ce fichier vient du dossier {n} : vérifie que c’est bien la même succession.', {n: M.plan.case.number || '?'}))}
            <p>${esc(i18n('À ajouter : {a} · doublons écartés : {d}', {a: M.plan.nAdd, d: M.plan.nDup}))}</p>
            <ul class="sp7-ul">${M.plan.add.deadlines.map(x => `<li>📅 ${esc(fmtDate(x.due))} · ${esc(x.label)}</li>`).join('')}${M.plan.add.p4.map(x => `<li>🧮 ${esc(x.data.label || x.data.assureur || x.data.name || x.tool)}</li>`).join('')}${M.plan.add.notes.map(x => `<li>📝 ${esc(String(x.text).slice(0, 120))}</li>`).join('')}</ul>
            ${M.plan.nDup ? `<details><summary>${esc(i18n('Doublons (déjà dans le dossier)'))}</summary><ul class="sp7-ul">${M.plan.dup.deadlines.map(x => `<li>📅 ${esc(x.label)}</li>`).join('')}${M.plan.dup.p4.map(x => `<li>🧮 ${esc(x.data.label || x.tool)}</li>`).join('')}${M.plan.dup.notes.map(x => `<li>📝 ${esc(String(x.text).slice(0, 80))}</li>`).join('')}</ul></details>` : ''}
            <div class="succ-acts"><button type="button" class="button small" data-sp7-merge-go${M.plan.nAdd ? '' : ' disabled'}>🤝 ${esc(i18n('Fusionner ({n})', {n: M.plan.nAdd}))}</button><button type="button" class="button small secondary" data-sp7-merge-drop>${esc(i18n('Laisser tomber'))}</button></div></div>` : '';
        const notes = `<h4>${esc(i18n('Notes partagées'))}</h4>${N.length ? `<ul class="sp3-list" data-sp7-notes>${N.map(n => `<li class="sp3-card"><div class="sp3-meta">${esc(fmtDate(window.LCNDA_I18N.jourIci(n.at)))}${n.by ? ` · ${esc(i18n('apporté par {by}', {by: n.by}))}` : ''}</div><p class="sp7-note">${esc(n.text)}</p>${ro(D) ? '' : `<button type="button" class="icon-button small" data-sp7-note-del="${esc(n.id)}" aria-label="${esc(i18n('Retirer'))}">×</button>`}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucune note partagée.'))}`}
            ${ro(D) ? '' : `<label class="sp7-letter">${esc(i18n('Nouvelle note'))}<textarea data-sp7-note rows="3" maxlength="4000"></textarea></label><div class="succ-acts"><button type="button" class="button small secondary" data-sp7-note-add>＋ ${esc(i18n('Ajouter la note'))}</button></div>`}`;
        return box('share', `<div class="sp7-form"><label class="sp7-field">${esc(i18n('Ton nom (écrit sur le fichier)'))}<input data-sp7-by maxlength="120" value="${esc(senderName())}"></label></div>
            <div class="succ-acts"><button type="button" class="button small" data-sp7-export>⤓ ${esc(i18n('Enregistrer le fichier du dossier'))}</button>${ro(D) ? '' : `<label class="button small secondary sp7-file">⤒ ${esc(i18n('Fusionner le fichier d’un collègue…'))}<input type="file" accept=".json,application/json" data-sp7-import hidden></label>`}</div>${plan}${notes}`, '',
            esc(i18n('Le fichier contient les échéances, l’inventaire et les outils 🧮, les notes partagées ; jamais d’adresse de vivant. Il se donne en main propre (clé USB, courriel chiffré) : l’app n’envoie rien. À la fusion, chaque ajout est marqué « apporté par … » et les doublons sont écartés.')));
    }

    /* ═════ 🔒 Avant de fermer ═════ */
    function panelClose(D, R) {
        const L = C().closeList(D, R, today(), {t: i18n});
        const IC = {ok: '✓', warn: '⚠️', miss: '✗'};
        const li = i => { const man = i.key.startsWith('m:'), k = i.key.slice(2);
            return `<li class="is-${i.level}" data-sp7-close-item="${esc(i.key)}"><span class="succ-ck-ic" aria-hidden="true">${IC[i.level]}</span><div class="succ-ck-t">${man ? H().ck(i.text, `data-sp7-close="${esc(k)}"${D.archived ? ' disabled' : ''}`, i.level === 'ok') : `<b>${esc(i.text)}</b>`}${i.detail ? `<small>${esc(i.detail)}</small>` : ''}</div></li>`; };
        const acts = D.archived ? '' : D.state !== 'clos' ? `<button type="button" class="button small" data-succ-state="clos">🔒 ${esc(i18n('Passer à « Clos »'))}</button>`
            : `<button type="button" class="button small" data-succ-archive>🗄 ${esc(i18n('Archiver le dossier'))}</button><button type="button" class="button small secondary" data-succ-archfile>🗄 ${esc(i18n('Archiver dans un fichier et retirer…'))}</button>`;
        return box('close', `<div class="succ-ck" data-sp7-close-list><p class="succ-ck-sum"><b>${esc(i18n('Points prêts : {n} sur {m}', {n: L.ok, m: L.total}))}</b></p><ul class="succ-ck-list">${L.items.map(li).join('')}</ul></div>
            ${L.ready ? '' : UI().notice('warn', i18n('Ça avertit, ça n’empêche pas : tu peux fermer quand même.'))}<div class="succ-acts">${acts}</div>`, '',
            esc(i18n('La liste avant de clore, puis l’archivage habituel (🗄, le même que dans ⋯). Les cases cochées à la main sont gardées dans le dossier.')));
    }

    /* ═════ L'onglet ═════ */
    function render(body, D, R, P_) {
        if (hidden() || !D) { body.innerHTML = ''; return; }
        if (!C()) { body.innerHTML = UI().notice('info', i18n('Onglet indisponible pour ce dossier.')); return; }
        lastP = P_ || null;
        if (!heirs(R).some(h => h.id === draft.pid)) draft.pid = heirs(R)[0]?.id || 0;
        const n = {relance: String(C().relancesDue(D, today()).length || ''), ids: String(Object.values(D.p7?.ids || {}).filter(x => C().idState(x.expire, today()).state !== 'ok').length || ''), cas: String(C().special(D, R, {t: i18n}).length || '')};
        const nav = `<div class="sp3-nav sp7-nav" role="group" aria-label="${esc(i18n('Compléments du dossier'))}">${C().TOOLS.map(([k, ic, l]) => `<button type="button" class="sp3-navbtn${k === tool ? ' is-on' : ''}" data-sp7-tool="${k}" aria-pressed="${k === tool}"><span aria-hidden="true">${ic}</span><span>${esc(i18n(l))}</span>${n[k] ? `<b class="succ-k">${esc(n[k])}</b>` : ''}</button>`).join('')}</div>`;
        const P = {branch: panelBranch, why: panelWhy, relance: panelRelance, ar: panelAr, ics: panelIcs, point: panelPoint, ids: panelIds, cas: panelCas, mairies: panelMairies, francs: panelFrancs, share: panelShare, close: panelClose}[tool] || panelBranch;
        let inner; try { inner = P(D, R, P_); } catch (e) { console.error(e); inner = UI().notice('error', e.message); }
        body.innerHTML = `<div class="sp7" data-sp7="${D.id}">${nav}<div class="sp3-panel sp7-panel" data-sp7-panel="${tool}">${ro(D) ? UI().notice('info', i18n('Dossier archivé ou purgé : lecture seule.')) : ''}${inner}</div></div>`;
        if (tool === 'ar') paintAr(body, D);
        if (tool === 'mairies' && !draft.book) bookItems().then(b => { if (b.length && body.isConnected && tool === 'mairies') reload(); });
    }
    P7.render = render; P7.tool = () => tool;
    P7.setTool = k => { if (C().TOOLS.some(t => t[0] === k)) tool = k; };
    P7.setPid = id => { draft.pid = Number(id) || 0; };

    /* ═════ 📇 Carnet d'adresses (commun à tous les dossiers) ═════ */
    const BOOK_KINDS = [['notaire', '⚖️', 'Notaire'], ['mairie', '🏛', 'Mairie'], ['organisme', '🏢', 'Organisme'], ['archives', '🗄', 'Archives'], ['autre', '📇', 'Autre']];
    const BK = Object.fromEntries(BOOK_KINDS.map(k => [k[0], k]));
    /** l'autocomplétion des adresses du carnet : la liste standard (LCNDA_PICKER.pickerSuggest) */
    P7.bookSuggest = (input, onPick) => {
        const PK = window.LCNDA_PICKER; if (!PK?.pickerSuggest) return null;
        const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const sg = PK.pickerSuggest(input, {ask: () => ({kind: 'book', q: input.value.trim(), min: 1}), onPick: it => onPick?.(it.book),
            fetch: async ask => { const all = await bookItems(); const q = fold(ask.q); const hit = all.filter(b => fold(`${b.name} ${b.address}`).includes(q)).slice(0, 12);
                return {head: i18n('{n} dans le carnet d’adresses', {n: hit.length}), groups: [{key: 'book', label: i18n('📇 Carnet d’adresses'), items: hit.map(b => ({kind: 'book', title: b.name, icon: BK[b.kind]?.[1] || '📇', meta: [i18n(BK[b.kind]?.[2] || ''), String(b.address || '').split('\n').join(', ')].filter(Boolean).join(' · '), book: b}))}]}; }});
        input.addEventListener('input', () => sg.refresh());
        return sg;
    };
    async function bookDialog() {
        await bookItems(true);
        const list = (q = '') => { const f = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); const L = (draft.book || []).filter(b => !q || f(`${b.name} ${b.address}`).includes(f(q)));
            return L.length ? `<ul class="sp3-list">${L.map(b => `<li class="sp3-card" data-sp7-book-item="${b.id}"><div class="sp3-line"><b>${BK[b.kind]?.[1] || '📇'} ${esc(b.name)}</b> <small class="muted">${esc(i18n(BK[b.kind]?.[2] || ''))}</small></div>${b.address ? `<div class="sp3-meta sp7-pre-line">${esc(b.address)}</div>` : ''}${b.email || b.phone ? `<div class="sp3-meta">${esc([b.email, b.phone].filter(Boolean).join(' · '))}</div>` : ''}<div class="succ-acts"><button type="button" class="button small secondary" data-sp7-book-edit="${b.id}">✎ ${esc(i18n('Modifier'))}</button><button type="button" class="button small secondary" data-sp7-book-del="${b.id}">🗑 ${esc(i18n('Retirer'))}</button></div></li>`).join('')}</ul>` : A().empty(i18n('Aucune adresse.'), {icon: '📇'}); };
        const form = (b = {}) => `<fieldset class="sp7-bookform" data-sp7-bookform="${b.id || 0}"><legend>${esc(b.id ? i18n('Modifier l’adresse') : i18n('＋ Nouvelle adresse'))}</legend><div class="sp7-form">
            <label class="sp7-field">${esc(i18n('Sorte'))}<select name="b_kind">${BOOK_KINDS.map(([k, ic, l]) => `<option value="${k}"${(b.kind || 'mairie') === k ? ' selected' : ''}>${ic} ${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="sp7-field">${esc(i18n('Nom'))}<input name="b_name" maxlength="200" value="${esc(b.name || '')}" placeholder="${esc(i18n('ex. : Mairie de Tulle'))}"></label></div>
            <label class="sp7-letter">${esc(i18n('Adresse'))}<textarea name="b_address" rows="3" maxlength="600">${esc(b.address || '')}</textarea></label>
            <div class="sp7-form"><label class="sp7-field">${esc(i18n('Courriel'))}<input name="b_email" type="email" maxlength="200" value="${esc(b.email || '')}"></label><label class="sp7-field">${esc(i18n('Téléphone'))}<input name="b_phone" maxlength="40" value="${esc(b.phone || '')}"></label></div>
            <div class="succ-acts"><button type="button" class="button small" data-sp7-book-save>${esc(i18n('Enregistrer l’adresse'))}</button></div></fieldset>`;
        ext.openDialog({eyebrow: '📇', title: i18n('Carnet d’adresses'), wide: true, submitLabel: i18n('Fermer'),
            body: `<div class="sp7-book" data-sp7-book><p class="muted">${esc(i18n('Notaires, mairies, organismes : un seul carnet pour tous les dossiers. Il sert aux demandes d’actes (🏛) et au coût par organisme (💸).'))}</p>
                <label class="sp7-field">${esc(i18n('Chercher dans le carnet'))}<input data-sp7-book-q maxlength="120" autocomplete="off" placeholder="${esc(i18n('Nom, ville… (1 lettre suffit)'))}"></label>
                <div data-sp7-book-list>${list()}</div><div data-sp7-book-form>${form()}</div></div>`,
            onOpen: d => {
                const q = d.querySelector('[data-sp7-book-q]'), L = d.querySelector('[data-sp7-book-list]'), F = d.querySelector('[data-sp7-book-form]');
                const paint = () => { L.innerHTML = list(q.value.trim()); };
                P7.bookSuggest(q, b => { q.value = b.name; paint(); F.innerHTML = form(b); });
                q.addEventListener('input', paint);
                d.addEventListener('click', async e => {
                    const t = e.target;
                    const ed = t.closest('[data-sp7-book-edit]'); if (ed) { const b = draft.book.find(x => x.id === Number(ed.dataset.sp7BookEdit)); F.innerHTML = form(b); F.querySelector('[name=b_name]').focus(); return; }
                    const del = t.closest('[data-sp7-book-del]'); if (del) {
                        const id = Number(del.dataset.sp7BookDel); try { await post({op: 'p7_book_delete', id}); } catch (err) { return toast(err.message, 'error'); }
                        await bookItems(true); paint();
                        A().undoToast(i18n('Adresse retirée du carnet'), {undo: async () => { await post({op: 'p7_book_restore', id}); await bookItems(true); if (L.isConnected) paint(); }});
                        return;
                    }
                    if (t.closest('[data-sp7-book-save]')) {
                        const fs = F.querySelector('[data-sp7-bookform]'), id = Number(fs.dataset.sp7Bookform) || 0, v = n => fs.querySelector(`[name=${n}]`).value;
                        let r; try { r = await post({op: 'p7_book_save', id, kind: v('b_kind'), name: v('b_name'), address: v('b_address'), email: v('b_email'), phone: v('b_phone')}); } catch (err) { return toast(err.message, 'error'); }
                        await bookItems(true); paint(); F.innerHTML = form();
                        A().undoToast(i18n(id ? 'Adresse modifiée' : 'Adresse ajoutée au carnet'), {undo: async () => { if (r.prev) await post({op: 'p7_book_save', ...r.prev}); else await post({op: 'p7_book_delete', id: r.id}); await bookItems(true); if (L.isConnected) paint(); }});
                    }
                });
            }});
    }
    P7.bookDialog = bookDialog;

    /* ═════ 💸 Coût moyen par organisme · 🤝 Qui m'envoie des dossiers (jamais le dossier d'exemple) ═════ */
    async function costsDialog() {
        let r; try { r = await get('p7_costs'); } catch (e) { return toast(e.message, 'error'); }
        const tb = r.items.length ? `<div class="succ-scroll"><table class="succ-table sp7-table" data-sp7-costs><thead><tr><th>${esc(i18n('Organisme'))}</th><th>${esc(i18n('Frais notés'))}</th><th>${esc(i18n('Demandes'))}</th><th>${esc(i18n('Total'))}</th><th>${esc(i18n('Coût moyen'))}</th></tr></thead><tbody data-i18n-off>${r.items.map(o => `<tr><td>${esc(o.who)}</td><td>${o.fees}</td><td>${o.asks || '—'}</td><td class="succ-eur-n">${esc(money(o.total))}</td><td class="succ-eur-n"><b>${esc(money(o.avg))}</b></td></tr>`).join('')}</tbody></table></div>` : A().empty(i18n('Aucun frais noté dans 💶 Temps et frais.'), {icon: '💸'});
        ext.openDialog({eyebrow: '💸', title: i18n('Coût moyen des demandes par organisme'), wide: true, submitLabel: i18n('Fermer'), body: `<div data-sp7-costs-box>${tb}${INDIC()}<p class="ui-hint">${esc(i18n('D’après les frais notés dans 💶 Temps et frais de chaque dossier : l’organisme est reconnu par son nom (📇 carnet d’adresses, destinataires des demandes d’actes), sinon le début du libellé (« Mairie de Tulle — copie »). Le coût moyen : le total divisé par le nombre de demandes d’actes envoyées. Le dossier d’exemple n’est jamais compté.'))}</p></div>`});
    }
    async function partnersDialog() {
        let r; try { r = await get('p7_partners'); } catch (e) { return toast(e.message, 'error'); }
        const hm = m => `${Math.floor((m || 0) / 60)} h ${String((m || 0) % 60).padStart(2, '0')}`;
        const tb = r.items.length ? `<div class="succ-scroll"><table class="succ-table sp7-table" data-sp7-partners><thead><tr><th>${esc(i18n('Notaire'))}</th><th>${esc(i18n('Dossiers', {ctx: 'files'}))}</th><th>${esc(i18n('En cours'))}</th><th>${esc(i18n('Facturé (HT)'))}</th><th>${esc(i18n('Temps'))}</th><th>${esc(i18n('Dernier dossier'))}</th></tr></thead><tbody data-i18n-off>${r.items.map(o => `<tr><td>${esc(o.who || i18n('Sans notaire noté'))}</td><td>${o.cases}</td><td>${o.open}</td><td class="succ-eur-n">${esc(money(o.ht))}</td><td>${esc(hm(o.minutes))}</td><td>${esc(fmtDate(o.last))}</td></tr>`).join('')}</tbody></table></div>` : A().empty(i18n('Aucun dossier.'), {icon: '🤝'});
        ext.openDialog({eyebrow: '🤝', title: i18n('Qui m’envoie des dossiers'), wide: true, submitLabel: i18n('Fermer'), body: `<div data-sp7-partners-box><div class="sp4-tiles"><div class="sp4-tile"><small>${esc(i18n('Dossiers comptés'))}</small><b>${r.cases}</b></div><div class="sp4-tile"><small>${esc(i18n('Notaires'))}</small><b>${r.items.filter(x => x.who).length}</b></div><div class="sp4-tile"><small>${esc(i18n('Facturé (HT)'))}</small><b>${esc(money(r.ht))}</b></div></div>${tb}<p class="ui-hint">${esc(i18n('Le notaire de chaque dossier (📁 Dossier), le facturé des 🧾 factures, le temps de 💶 Temps et frais. Le dossier d’exemple n’est jamais compté.'))}</p></div>`});
    }
    P7.costsDialog = costsDialog; P7.partnersDialog = partnersDialog;

    /* ═════ 🛡 Registre RGPD des traitements ═════ */
    async function rgpdDialog() {
        let r; try { r = await get('p7_rgpd'); } catch (e) { return toast(e.message, 'error'); }
        let rows = Array.isArray(r.rows) && r.rows.length ? r.rows : C().rgpdDefault({t: i18n, keepYears: SP.cfg?.()?.keep_years || ''});
        const saved = Array.isArray(r.rows);
        const B = C().RGPD_BASES;
        const rowHtml = (x, i) => `<fieldset class="sp7-rgpd" data-sp7-rgpd-row="${i}"><legend>${esc(i18n('Traitement {n}', {n: i + 1}))}</legend>${C().RGPD_FIELDS.map(([k, l]) => k === 'basis'
            ? `<label class="sp7-field">${esc(i18n(l))}<select data-k="${k}">${B.map(([v, lb]) => `<option value="${v}"${x[k] === v ? ' selected' : ''}>${esc(i18n(lb))}</option>`).join('')}</select></label>`
            : `<label class="sp7-letter">${esc(i18n(l))}<textarea data-k="${k}" rows="${k === 'name' ? 1 : 2}" maxlength="${k === 'name' ? 200 : 1000}">${esc(x[k] || '')}</textarea></label>`).join('')}<div class="succ-acts"><button type="button" class="button small secondary" data-sp7-rgpd-del="${i}">🗑 ${esc(i18n('Retirer ce traitement'))}</button></div></fieldset>`;
        const read = d => [...d.querySelectorAll('[data-sp7-rgpd-row]')].map(fs => Object.fromEntries([...fs.querySelectorAll('[data-k]')].map(el => [el.dataset.k, el.value])));
        ext.openDialog({eyebrow: '🛡', title: i18n('Registre RGPD des traitements'), wide: true, submitLabel: i18n('Enregistrer le registre'),
            body: `<div data-sp7-rgpd>${saved ? '' : UI().notice('info', i18n('Un modèle prérempli, à adapter : rien n’est enregistré tant que tu ne cliques pas sur « Enregistrer ».'))}<div data-sp7-rgpd-rows>${rows.map(rowHtml).join('')}</div>
                <div class="succ-acts"><button type="button" class="button small secondary" data-sp7-rgpd-add>＋ ${esc(i18n('Ajouter un traitement'))}</button><button type="button" class="button small secondary" data-sp7-rgpd-csv>⤓ ${esc(i18n('Exporter (CSV)'))}</button><button type="button" class="button small secondary" data-sp7-rgpd-print>🖨 ${esc(i18n('Imprimer ou PDF'))}</button></div>
                <p class="ui-hint">${esc(i18n('Le RGPD demande de tenir un registre des traitements de données personnelles (article 30).'))} ${out(C().LINKS.rgpd30, i18n('CNIL : article 30 du RGPD'))} ${out(C().LINKS.rgpdText, i18n('EUR-Lex : le texte du RGPD'))}</p></div>`,
            onOpen: d => {
                const box_ = d.querySelector('[data-sp7-rgpd-rows]');
                d.addEventListener('click', e => {
                    const t = e.target;
                    if (t.closest('[data-sp7-rgpd-add]')) { rows = [...read(d), {name: '', basis: 'interet'}]; box_.innerHTML = rows.map(rowHtml).join(''); return; }
                    const del = t.closest('[data-sp7-rgpd-del]'); if (del) { rows = read(d).filter((_, i) => i !== Number(del.dataset.sp7RgpdDel)); box_.innerHTML = rows.map(rowHtml).join(''); return; }
                    if (t.closest('[data-sp7-rgpd-csv]')) { H().dl?.('registre-rgpd.csv', new Blob([C().rgpdCsv(read(d), {t: i18n})], {type: 'text/csv;charset=utf-8'})); return; }
                    if (t.closest('[data-sp7-rgpd-print]')) { UI().openPrintDialog({title: i18n('Registre des activités de traitement'), key: 'succ-rgpd', paper: 'A4', photos: false, html: C().rgpdHtml(read(d), {t: i18n})}); }
                });
            },
            onSubmit: async f => {
                const list = read(f);
                let res; try { res = await post({op: 'p7_rgpd_save', rows: list}); } catch (e) { toast(e.message, 'error'); return false; }
                A().undoToast(i18n('Registre RGPD enregistré'), {undo: async () => { await post({op: 'p7_rgpd_save', undo: 1, rows: res.prev ?? null}); }});
            }});
    }
    P7.rgpdDialog = rgpdDialog;

    /* ═════ Branché sur les outils de plus ═════ */
    const prevTabs = SP.tabs, prevTab = SP.tab, prevBoard = SP.boardMore;
    SP.tabs = T0 => { const T1 = prevTabs ? prevTabs(T0) : T0; return T1.some(t => t[0] === TAB[0]) ? T1 : [...T1, TAB]; };
    SP.tab = (k, body, D, R, P_) => (k === TAB[0] ? render(body, D, R, P_) : prevTab?.(k, body, D, R, P_));
    SP.boardMore = () => [...(prevBoard ? prevBoard() : []), `<button type="button" data-sp7-open="book">📇 ${esc(i18n('Carnet d’adresses'))}</button>`, `<button type="button" data-sp7-open="costs">💸 ${esc(i18n('Coût moyen par organisme'))}</button>`,
        `<button type="button" data-sp7-open="partners">🤝 ${esc(i18n('Qui m’envoie des dossiers'))}</button>`, `<button type="button" data-sp7-open="rgpd">🛡 ${esc(i18n('Registre RGPD des traitements'))}</button>`];

    /* ═════ Les clics et les saisies ═════ */
    const textOf = el => el.closest('[data-sp7-scope]')?.querySelector('[data-sp7-text]')?.value ?? el.closest('[data-sp7]')?.querySelector('[data-sp7-text]')?.value ?? '';
    const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.onerror = () => rej(r.error); r.readAsText(f); });
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || hidden()) return;
        const op = t.closest('[data-sp7-open]'); if (op) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return ({book: bookDialog, costs: costsDialog, partners: partnersDialog, rgpd: rgpdDialog})[op.dataset.sp7Open]?.(); }
        if (!t.closest('[data-sp7]')) return;
        const D = H()?.cur?.(); if (!D) return;
        const R = ext.successoral?.currentR?.();
        const tb = t.closest('[data-sp7-tool]'); if (tb) { P7.setTool(tb.dataset.sp7Tool); return reload(); }
        if (t.closest('[data-sp7-copy]')) { try { await navigator.clipboard.writeText(textOf(t)); toast(i18n('Texte copié.'), 'success'); } catch (_) { toast(i18n('Copie impossible dans ce navigateur.'), 'error'); } return; }
        if (t.closest('[data-sp7-print-text]')) return printHtml(D, i18n('Courrier — dossier {n}', {n: D.number}), `<div style="white-space:pre-wrap">${esc(textOf(t))}</div>`);
        if (t.closest('[data-sp7-print-branch]')) return printBranch(D, R);
        if (t.closest('[data-sp7-print-why]')) return printWhy(D, R);
        if (t.closest('[data-sp7-ics-dl]')) return icsDownload(D);
        const rf = t.closest('[data-sp7-relance-file]'); if (rf) {
            const c = (D.courriers || []).find(x => x.id === Number(rf.dataset.sp7RelanceFile)); if (!c) return;
            let r; try { r = await post({op: 'file_letter', case_id: D.id, person_id: c.person_id, kind: 'relance', letter: textOf(t), objet: i18n('Relance du courrier du {d}', {d: fmtDate(c.date_envoi)}), relance_jours: 30}); } catch (err) { return toast(err.message, 'error'); }
            A().undoToast(i18n('Relance rangée dans le Registre de courriers'), {undo: async () => { await post({op: 'unfile_letter', case_id: D.id, courrier_id: r.courrier_id}); reload(); }});
            return reload();
        }
        const mf = t.closest('[data-sp7-mairie-file]'); if (mf) {
            const P_ = lastP;
            const g = (P7.mairieGroups && P_ ? P7.mairieGroups(D, P_) : [])[Number(mf.dataset.sp7MairieFile)]; if (!g) return toast(i18n('Recalcule la dévolution, puis recommence.'), 'error');
            let r; try { r = await post({op: 'p2_group_letters', case_id: D.id, groups: [{service: g.service, keys: g.keys, letter: textOf(t)}], date_envoi: today(), relance_jours: 30}); } catch (err) { return toast(err.message, 'error'); }
            A().undoToast(i18n('Demande rangée dans le Registre de courriers'), {undo: async () => { await post({op: 'p2_group_undo', case_id: D.id, ids: r.ids}); reload(); }});
            return reload();
        }
        const ar = t.closest('[data-sp7-ar-read]'); if (ar) {
            let m = []; try { m = (await get('au_piece_media', {media_id: Number(ar.dataset.sp7Media) || 0})).items || []; } catch (_) {}
            const f = m.find(x => x.filename); if (!f) return toast(i18n('Image de l’accusé introuvable.'), 'error');
            ar.disabled = true; ar.textContent = i18n('Lecture…');
            return ocrRead(D, `media/${encodeURIComponent(f.filename)}`, Number(ar.dataset.sp7ArRead));
        }
        const pk = t.closest('[data-sp7-ocr-pick]'); if (pk) { const i = t.closest('[data-sp7-ocr]').querySelector('[data-sp7-ocr-num]'); i.value = pk.dataset.sp7OcrPick; return; }
        if (t.closest('[data-sp7-ocr-drop]')) { draft.ocr = null; return reload(); }
        if (t.closest('[data-sp7-ocr-ok]')) {
            const w = t.closest('[data-sp7-ocr]'), kid = Number(w.querySelector('[data-sp7-ocr-kid]').value) || 0, num = w.querySelector('[data-sp7-ocr-num]').value.replace(/\s+/g, '').toUpperCase();
            if (!kid || !num) return toast(i18n('Choisis le courrier et le numéro.'), 'error');
            let r; try { r = await post({op: 'p2_rec_set', courrier_id: kid, num}); } catch (err) { return toast(err.message, 'error'); }
            draft.ocr = null; recCache.at = 0;
            A().undoToast(i18n('Numéro du recommandé noté : {n}', {n: C().recPretty(num)}) + (r.num_ok ? '' : ` · ${i18n('format inhabituel')}`), {undo: async () => { await post({op: 'p2_rec_set', courrier_id: kid, num: r.prev?.recommande_num ?? '', undo: 1}); recCache.at = 0; reload(); }});
            return reload();
        }
        if (t.closest('[data-sp7-franc-add]')) {
            const f = t.closest('[data-sp7-franc-form]'), x = {label: f.querySelector('[data-sp7-f-label]').value.trim(), value: f.querySelector('[data-sp7-f-value]').value.trim(), year: Number(f.querySelector('[data-sp7-f-year]').value)};
            const F = C().francs(x.value, x.year); if (!F.ok) return toast(i18n(F.why === 'year' ? 'Année incorrecte : de 1795 à 2001 (le franc).' : 'Montant incorrect.'), 'error');
            return saveFrancs(D, [...(D.p7?.francs || []), {...x, value: String(x.value).replace(/[\s ]/g, '').replace(',', '.')}], i18n('Valeur ajoutée'));
        }
        const fd = t.closest('[data-sp7-franc-del]'); if (fd) return saveFrancs(D, (D.p7?.francs || []).filter((_, i) => i !== Number(fd.dataset.sp7FrancDel)), i18n('Valeur retirée'));
        if (t.closest('[data-sp7-note-add]')) {
            const v = t.closest('[data-sp7]').querySelector('[data-sp7-note]').value.trim(); if (!v) return toast(i18n('Écris la note.'), 'error');
            return saveNotes(D, [...(D.p7?.notes || []), {at: new Date().toISOString().slice(0, 19).replace('T', ' '), text: v, by: t.closest('[data-sp7]').querySelector('[data-sp7-by]')?.value.trim() || ''}], i18n('Note ajoutée'));
        }
        const nd = t.closest('[data-sp7-note-del]'); if (nd) return saveNotes(D, (D.p7?.notes || []).filter(n => n.id !== nd.dataset.sp7NoteDel), i18n('Note retirée'));
        if (t.closest('[data-sp7-export]')) {
            const by = t.closest('[data-sp7]').querySelector('[data-sp7-by]')?.value.trim() || '';
            if (!by) return toast(i18n('Écris ton nom : il est écrit sur le fichier.'), 'error');
            const b = C().bundleOf(D, by);
            H().dl(`dossier-${String(D.number || D.id).replace(/[^\w-]+/g, '-')}-partage.json`, new Blob([JSON.stringify(b, null, 1)], {type: 'application/json'}));
            post({op: 'journal', case_id: D.id, kind: 'export', text: i18n('🤝 Fichier du dossier enregistré pour un travail à deux ({n} éléments)', {n: b.deadlines.length + b.p4.length + b.notes.length})}).catch(() => {});
            return toast(i18n('Fichier enregistré : donne-le en main propre.'), 'success');
        }
        if (t.closest('[data-sp7-merge-drop]')) { draft.merge = null; return reload(); }
        if (t.closest('[data-sp7-merge-go]')) {
            const M = draft.merge; if (!M || M.caseId !== D.id) return;
            let r; try { r = await post({op: 'p7_merge', case_id: D.id, by: M.plan.by || t.closest('[data-sp7]').querySelector('[data-sp7-by]')?.value.trim() || '?', ...M.plan.add}); } catch (err) { return toast(err.message, 'error'); }
            draft.merge = null;
            A().undoToast(i18n('Fusion faite : {a} ajout(s), {d} doublon(s) écarté(s)', {a: r.added, d: r.dup}), {undo: async () => { await post({op: 'p7_merge_undo', case_id: D.id, ids: r.ids}); reload(); }});
            return reload();
        }
    });
    async function saveFrancs(D, items, msg) {
        let r; try { r = await post({op: 'p7_francs_set', case_id: D.id, items}); } catch (err) { return toast(err.message, 'error'); }
        A().undoToast(msg, {undo: async () => { await post({op: 'p7_francs_set', case_id: D.id, items: r.prev}); reload(); }}); reload();
    }
    async function saveNotes(D, notes, msg) {
        let r; try { r = await post({op: 'p7_notes_set', case_id: D.id, notes}); } catch (err) { return toast(err.message, 'error'); }
        A().undoToast(msg, {undo: async () => { await post({op: 'p7_notes_set', case_id: D.id, notes: r.prev}); reload(); }}); reload();
    }
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest || hidden() || !t.closest('[data-sp7]')) return;
        const D = H().cur(); if (!D) return;
        if (t.matches('[data-sp7-pid]')) { draft.pid = Number(t.value) || 0; return reload(); }
        if (t.matches('[data-sp7-month]')) { draft.month = /^\d{4}-\d{2}$/.test(t.value) ? t.value : ''; return reload(); }
        if (t.matches('[data-sp7-id-exp], [data-sp7-id-kind]')) {
            const pid = Number(t.dataset.sp7IdExp || t.dataset.sp7IdKind), row = t.closest('[data-sp7-id-row]');
            const exp = row.querySelector('[data-sp7-id-exp]'), kind = row.querySelector('[data-sp7-id-kind]').value;
            if (t.matches('[data-sp7-id-kind]') && !exp.value) return;
            const entry = exp.value ? {kind, expire: exp.value, name: exp.dataset.sp7Name} : null;
            let r; try { r = await post({op: 'p7_id_set', case_id: D.id, person_id: pid, entry}); } catch (err) { toast(err.message, 'error'); return reload(); }
            A().undoToast(i18n(entry ? 'Pièce d’identité notée, échéance posée' : 'Pièce d’identité retirée'), {undo: async () => { await post({op: 'p7_id_set', case_id: D.id, person_id: pid, entry: r.prev, undo: 1}); reload(); }});
            return reload();
        }
        if (t.matches('[data-sp7-alsace]')) {
            const v = t.value === '' ? null : t.value === '1';
            let r; try { r = await post({op: 'p7_alsace', case_id: D.id, value: v}); } catch (err) { toast(err.message, 'error'); return reload(); }
            A().undoToast(i18n('Alsace-Moselle : réglage noté'), {undo: async () => { await post({op: 'p7_alsace', case_id: D.id, value: r.prev}); reload(); }});
            return reload();
        }
        if (t.matches('[data-sp7-close]')) {
            const key = t.dataset.sp7Close, on = t.checked;
            let r; try { r = await post({op: 'p7_close_tick', case_id: D.id, key, value: on ? today() : ''}); } catch (err) { toast(err.message, 'error'); return reload(); }
            A().undoToast(i18n(on ? 'Coché' : 'Décoché'), {undo: async () => { await post({op: 'p7_close_tick', case_id: D.id, key, value: r.prev}); reload(); }});
            return reload();
        }
        if (t.matches('[data-sp7-ar-file]') && t.files?.[0]) {
            const url = URL.createObjectURL(t.files[0]);
            try { await ocrRead(D, url, 0); } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
            return;
        }
        if (t.matches('[data-sp7-import]') && t.files?.[0]) {
            let b; try { b = JSON.parse(await readFile(t.files[0])); } catch (_) { return toast(i18n('Ce fichier n’est pas un fichier de dossier LCNDA.'), 'error'); }
            const plan = C().mergePlan(D, b); if (!plan.ok) return toast(i18n('Ce fichier n’est pas un fichier de dossier LCNDA.'), 'error');
            draft.merge = {caseId: D.id, plan}; return reload();
        }
    });
})();
