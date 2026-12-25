/* LCNDA — ⚖️ Successoral, cinq outils de plus (plus8) — maquette docs/design/successoral-plus-8.html.
 *  ⏳ Pièces trop anciennes (📑 Pièces : bandeau, colonne « Délivrée · âge », « Ne montrer qu'elles », « 📮 Redemander » par la
 *     fenêtre existante « Une lettre par service » ; une ligne de plus dans 📋 Avant de remettre)
 *  🪪 Contrôle d'identité (👥 Héritiers : pastille et fenêtre ; 🗂 Suivi : bouton) — reprend ⚠️ Homonyme (heritage-complements.js),
 *     🔎 Lire la pièce (heritage-successoral-audit.js) et les réponses du 📋 questionnaire ; pas de second détecteur d'homonymes
 *  🚦 Prêt pour le notaire (🖨 Pour le notaire : « Par héritier » | « Tout le dossier » ; le feu dans 👥 Héritiers, 🗂 Suivi et
 *     le tableau des dossiers) — rien de neuf gardé, tout est lu
 *  ⚱️ Décès le même jour (👥 Héritiers : bandeau et fenêtre ; raccourci dans 🧮 Succession → 🔮 Et si…) — l'app ne choisit jamais l'ordre
 *  🕶 Copie anonymisée (⋯ d'un dossier, sous 🙈 Écran partagé) — un fichier que tu gardes, relu par l'anti-fuite
 * Calculs sans écran : heritage-successoral-plus8-core.js ; serveur : lib/successoral_plus8.php ; essai : tests/test-successoral-plus-8.js.
 * Rien en mode consultation, chez un invité ni en mode simple. Rien n'est envoyé en ligne. Chaque geste : « ↶ Annuler ».
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, C = () => window.LCNDA_SUCC_P8, C2 = () => window.LCNDA_SUCC_P2, DR = () => window.LCNDA_SUCC_DROIT;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SP = ext.succPlus2 = ext.succPlus2 || {};
    const P8 = ext.succPlus8 = ext.succPlus8 || {};
    const H = () => SP.h;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const hidden = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const toast = (...a) => A().toast(...a);
    const get = (op, q) => H().get(op, q).then(r => (r && r.result !== undefined ? r.result : r)), post = b => H().post(b);
    const reload = () => H().reload();
    const today = () => H().today();
    const fmtDate = s => (s ? H().fmtDate(s) : '');
    const badge = (t, k = 'grey') => (UI()?.badge ? UI().badge(t, k) : `<span class="ui-badge is-${k}">${esc(t)}</span>`);
    const S = () => ext.successoral.S();
    const cfg = () => ({...(C2()?.DEFAULTS || {}), ...(SP.cfg?.() || {})});
    const ro = D => !!(D?.archived || D?.state === 'archive');
    const shut = D => ro(D) || D?.state === 'clos';
    const nameOf = (D, id) => H().nameOf(D, id);
    const draft = {ageOnly: false, heir: 0, heirCase: 0, rtab: 'case'}; // « Tout le dossier » d'abord : le 📋 d'avant reste visible ; les pastilles 🚦 ouvrent « Par héritier » // en mémoire seulement : rien n'est gardé dans le navigateur
    const ICON = {ok: '✓', warn: '⚠️', miss: '⛔', opt: '○', na: '—'};
    const piecesOf = (D, R) => S().pieces(R, D.graph, {acts: D.acts || {}, states: Object.fromEntries(Object.entries(D.pieces || {}).filter(([, p]) => p.state).map(([k, p]) => [k, p.state])), asked: D.asked || {}});
    const layoutBtn = k => (ext.layoutKit?.openEditor ? `<button type="button" class="button small secondary" data-sp8-layout="${k}">${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>` : '');

    /* ═════ Ce qui est calculé (lu, jamais gardé) ═════ */
    const ages = (D, P_) => { const s = cfg(); return C().pieceAge(D, P_, {limit: Number(s.piece_age), nodate: s.piece_nodate, at: s.piece_age_at, remise: C().remiseOf(D, today()), today: today()}); };
    const idOpts = () => { const s = cfg(); return {src: s.id_src, oneletter: s.id_oneletter, done: s.id_done, fresh: s.id_new, t: i18n}; };
    const idOf = D => pid => C().identity(D, pid, D.p8?.ids?.[pid] || D.p8?.ids?.[String(pid)] || {}, idOpts());
    function readyOf(D, R, P_) {
        const s = cfg();
        return C().ready(D, R, P_, {proof: C2().proofLinks(D, R, P_, {min: Number(s.proof_min || 2)}), ages: ages(D, P_), idOf: idOf(D), option: s.ready_option, gone: s.ready_gone, t: i18n, fd: fmtDate});
    }
    /** le résumé du feu, pour le tableau des dossiers (heritage-successoral-dossiers.js afterCompute) */
    P8.readySum = (D, R, P_) => (C() && C2() && R && !R.error && P_ && cfg().ready_board !== 'no' ? C().readySum(readyOf(D, R, P_)) : null);

    /* ═════ ⏳ 1. Pièces trop anciennes : 📑 Pièces ═════ */
    function ageCell(x, D) {
        if (!x) return '<span class="muted">—</span>';
        if (x.status === 'nodate') return `<span class="sp8-age is-nodate">❔ ${esc(i18n('date non notée'))}</span>${shut(D) ? '' : ` <button type="button" class="link-button" data-sp2-issued="${esc(x.key)}">📅 ${esc(i18n('Noter'))}</button>`}`;
        const st = x.status === 'old' ? `⛔ ${i18n('trop ancienne')}` : x.status === 'soon' ? `⚠️ ${i18n('trop ancienne le {d}', {d: fmtDate(x.end)})}` : '✓';
        const bar = x.months ? `<span class="sp8-bar" aria-hidden="true"><i class="is-${x.status}" style="width:${Math.round(Math.min(1, x.frac / 1.6) * 100)}%"></i><b style="left:${Math.round(100 / 1.6)}%"></b></span>` : '';
        return `<span class="sp8-age is-${x.status}"><span>${esc(fmtDate(x.on))}</span>${bar}<small>${esc(x.age)} · ${esc(st)}${x.own ? ` · ${esc(i18n('{n} mois tapés pour cette pièce', {n: x.months}))}` : ''}</small></span>${(x.status === 'old' || x.status === 'soon') && !shut(D) ? ` <button type="button" class="button small secondary" data-sp8-renew="${esc(x.key)}">📮 ${esc(i18n('Redemander'))}</button>` : ''}`;
    }
    function piecesAfter(body, D, R, P_) {
        const Ag = ages(D, P_), table = body.querySelector('table.succ-pieces'); if (!table) return;
        const head = table.querySelector('thead tr'); if (!head || head.querySelector('[data-sp8-agecol]')) return;
        head.children[2]?.insertAdjacentHTML('afterend', `<th data-sp8-agecol>${esc(i18n('Délivrée · âge'))}</th>`);
        table.querySelectorAll('tr.succ-p-group th[colspan]').forEach(th => { th.colSpan = 5; });
        const flagged = new Set([...Ag.old, ...Ag.soon, ...Ag.nodate].map(x => x.key));
        const keep = draft.heir && draft.heirCase === D.id ? new Set(P_.perHeir?.[draft.heir] || []) : null;
        table.querySelectorAll('tr[data-succ-piece]').forEach(tr => {
            const key = tr.dataset.succPiece, x = Ag.byKey[key];
            tr.children[2]?.insertAdjacentHTML('afterend', `<td class="sp8-agetd">${ageCell(x, D)}</td>`);
            if (x?.status === 'old') tr.classList.add('sp8-old');
            if ((draft.ageOnly && !flagged.has(key)) || (keep && !keep.has(key))) tr.hidden = true;
        });
        table.querySelectorAll('tbody').forEach(tb => { const g = tb.querySelector('tr.succ-p-group'); if (g) g.hidden = ![...tb.querySelectorAll('tr[data-succ-piece]')].some(tr => !tr.hidden); });
        const n = {old: Ag.old.length, soon: Ag.soon.length, nodate: Ag.nodate.length}, m = Ag.limit;
        const parts = [];
        if (n.old) parts.push(m ? (n.old === 1 ? i18n('1 copie a plus de {m} mois', {m}) : i18n('{n} copies ont plus de {m} mois', {n: n.old, m})) : i18n('{n} copie(s) ont dépassé la durée tapée', {n: n.old}));
        if (n.soon) parts.push(n.soon === 1 ? i18n('1 le sera avant le {d}', {d: fmtDate(Ag.soon[0].end)}) : i18n('{n} le seront dans le mois', {n: n.soon}));
        if (n.nodate) parts.push(n.nodate === 1 ? i18n('1 n’a pas de date de délivrance') : i18n('{n} n’ont pas de date de délivrance', {n: n.nodate}));
        const renewN = n.old + n.soon, box = body.querySelector('.succ-box');
        let html = '';
        if (keep) html += `<div class="sp8-filter">${esc(i18n('Seulement les pièces de {n}', {n: nameOf(D, draft.heir)}))} <button type="button" class="link-button" data-sp8-unfilter>✕ ${esc(i18n('Tout montrer'))}</button></div>`;
        if (parts.length) html += `<div class="sp8-age-band${n.old ? ' is-bad' : ' is-warn'}" data-sp8-ageband><p>⏳ <b>${esc(parts.join(', '))}.</b> ${esc(i18n('Les notaires demandent en général des copies récentes (c’est un usage, pas une règle de loi : ton notaire peut demander autre chose).'))}</p>
            <div class="sp8-acts">${renewN && !shut(D) && SP.groupDialog ? `<button type="button" class="button small" data-sp8-renew-all>📮 ${esc(n.old && n.soon ? i18n('Redemander les {a} (+{b})', {a: n.old, b: n.soon}) : i18n('Redemander les {a}', {a: renewN}))}</button>` : ''}
            <button type="button" class="button small secondary" data-sp8-ageonly aria-pressed="${draft.ageOnly}">${esc(draft.ageOnly ? i18n('Tout montrer') : i18n('Ne montrer qu’elles'))}</button>
            <button type="button" class="link-button" data-sp2-setlink="piece_age">⚙️ ${esc(m ? i18n('{n} mois', {n: m}) : i18n('jamais'))}</button></div>
            <p class="ui-hint">${esc(i18n('La barre : la longueur = l’âge de la copie ; le trait noir = la limite ({m}, ou la durée tapée pour cette pièce). Âge compté au {d}.', {m: m ? i18n('{n} mois', {n: m}) : i18n('jamais'), d: fmtDate(Ag.ref)}))}</p></div>`;
        if (html) box?.querySelector('.succ-box-head')?.insertAdjacentHTML('afterend', html);
    }
    function renew(D, R, keys) {
        const P_ = piecesOf(D, R); if (!SP.groupDialog || !keys.length) return;
        SP.groupDialog(D, R, P_, {keys});
    }

    /* ═════ 📋 Tout le dossier : les lignes de plus (copies anciennes, date non notée, identité) ═════ */
    const wrapChecklist = () => {
        const o = ext.succOutils; if (!o?.checklist || o._p8) return !!o?._p8; o._p8 = true;
        const ck0 = o.checklist;
        o.checklist = (D, R, P_) => {
            const ckr = ck0(D, R, P_);
            try {
                if (C() && !hidden()) {
                    const more = [...C().ageChecks(ages(D, P_), {level: cfg().piece_age_level, t: i18n}), C().idCheck(R, idOf(D), {t: i18n})];
                    for (const it of more) { ckr.items.push(it); if (it.level === 'ok') ckr.ok++; else if (it.level === 'warn') ckr.warn++; else ckr.miss++; }
                    ckr.total = ckr.items.length; ckr.ready = !ckr.warn && !ckr.miss;
                }
            } catch (_) {}
            return ckr;
        };
        return true;
    };
    if (!wrapChecklist()) document.addEventListener('DOMContentLoaded', wrapChecklist, {once: true});

    /* ═════ 🚦 3. Prêt pour le notaire ═════ */
    const GO = {link: 'data-sp2-proof', pieces: 'data-succ-tab="pieces"', age: 'data-succ-tab="pieces"', id: '', contract: 'data-succ-tab="contacts"', contact: 'data-succ-contact', option: 'data-succ-tab="succ4" data-sp8-p4="option"'};
    const goAttr = (k, row) => (k === 'id' ? `data-sp8-id="${row.id}"` : `${GO[k]}${k === 'pieces' || k === 'age' ? ` data-sp8-heir="${row.id}"` : ''}`);
    const dot = (light, label) => `<span class="sp8-feu is-${light}"><span class="sp8-dot is-${light}" aria-hidden="true"></span>${esc(label)}</span>`;
    function readyTable(Rd, D) {
        const head = C().CELLS.map(([k, ic, l]) => `<th class="sp8-c">${ic}<small>${esc(i18n(l))}${k === 'option' && cfg().ready_option !== 'counted' ? `<br>${esc(i18n('facultatif'))}` : ''}</small></th>`).join('');
        const cell = (k, c, row) => `<td class="sp8-cell is-${c.lvl}">${row.gone || c.lvl === 'na' || shut(D) && k !== 'link' ? `<span>${ICON[c.lvl]} <small>${esc(c.txt)}</small></span>` : `<button type="button" class="sp8-cbtn" ${goAttr(k, row)} title="${esc(i18n(C().CELLS.find(x => x[0] === k)[2]))}">${ICON[c.lvl]} <small>${esc(c.txt)}</small></button>`}</td>`;
        const rows = Rd.rows.map(r => `<tr class="${r.gone ? 'is-gone' : ''}" data-sp8-rrow="${r.id}"><th scope="row" style="--d:${r.depth}">${r.depth ? '↳ ' : ''}${esc(r.name)}<small>${esc(r.kin)} · ${esc(r.share)}</small></th>${C().CELLS.map(([k]) => cell(k, r.cells[k], r)).join('')}<td>${dot(r.light, r.label)}</td></tr>`).join('');
        const cards = Rd.rows.map(r => { const bad = C().CELLS.filter(([k]) => ['warn', 'miss'].includes(r.cells[k].lvl));
            return `<li class="sp8-rcard${r.gone ? ' is-gone' : ''}"><div class="sp8-rcard-h"><b>${esc(r.name)}</b>${dot(r.light, r.label)}</div><div class="sp8-squares" aria-hidden="true">${C().CELLS.map(([k]) => `<i class="is-${r.cells[k].lvl}"></i>`).join('')}</div>
                ${!r.gone && bad.length ? `<ul>${bad.map(([k, ic, l]) => `<li>${ICON[r.cells[k].lvl]} ${esc(i18n(l))}${r.cells[k].txt ? ` : ${esc(r.cells[k].txt)}` : ''} ${shut(D) ? '' : `<button type="button" class="link-button" ${goAttr(k, r)}>${ic} →</button>`}</li>`).join('')}</ul>` : ''}</li>`; }).join('');
        return `<div class="succ-scroll sp8-rtable"><table class="succ-table sp8-ready-t"><thead><tr><th>${esc(i18n('Héritier'))}</th>${head}<th>${esc(i18n('Feu', {ctx: 'status-light'}))}</th></tr></thead><tbody>${rows}</tbody></table></div>
            <p class="ui-hint succ-swipe sp8-rtable">${esc(i18n('↔ Faire glisser le tableau.'))}</p><ul class="sp8-rcards">${cards}</ul>
            <p class="ui-hint">${esc(i18n('Clic sur une case : l’onglet qui la règle. Les 7 carrés : 🔗 📑 ⏳ 🪪 📝 📇 ✍️, dans cet ordre ; un carré en pointillés = facultatif.'))}</p>`;
    }
    function notaryAfter(body, D, R, P_) {
        const det = body.querySelector('details.succ-ck-box'); if (!det || det.dataset.sp8) return;
        det.dataset.sp8 = '1'; det.classList.add('sp8-ready');
        const Rd = readyOf(D, R, P_), ck = det.querySelector('[data-succ-ck]');
        const tab = draft.rtab === 'heirs' ? 'heirs' : 'case';
        det.querySelector('summary').innerHTML = `<b>${esc(i18n('🚦 Prêt pour le notaire'))}</b> <small class="muted">${esc(i18n('{n} prêts sur {m}', {n: Rd.ready, m: Rd.total}))} · ${esc(i18n('ça avertit, ça n’empêche pas'))}</small>`;
        const wrap = document.createElement('div'); wrap.className = 'sp8-rwrap';
        wrap.innerHTML = `<div class="sp8-rbar"><div class="segmented" role="tablist"><button type="button" role="tab" data-sp8-rtab="heirs" aria-selected="${tab === 'heirs'}" class="${tab === 'heirs' ? 'is-active' : ''}">${esc(i18n('Par héritier'))}</button><button type="button" role="tab" data-sp8-rtab="case" aria-selected="${tab === 'case'}" class="${tab === 'case' ? 'is-active' : ''}">${esc(i18n('Tout le dossier'))}</button></div>
            <small class="muted">${esc(i18n('✓ prêt · ⚠️ à revoir · ⛔ manque · ○ facultatif'))}</small><span class="sp8-acts"><button type="button" class="button small secondary" data-sp8-rprint>🖨 ${esc(i18n('Imprimer ou PDF'))}</button>${layoutBtn('ready')}</span></div>
            <div data-sp8-rpane="heirs"${tab === 'heirs' ? '' : ' hidden'}>${Rd.rows.length ? readyTable(Rd, D) : A().empty(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), {icon: '🚦'})}</div><div data-sp8-rpane="case"${tab === 'case' ? '' : ' hidden'}></div>`;
        det.appendChild(wrap);
        if (ck) wrap.querySelector('[data-sp8-rpane="case"]').appendChild(ck);
    }
    const readyWhere = () => cfg().ready_where !== 'notary';
    function readyPrint(D, R, P_) {
        const Rd = readyOf(D, R, P_);
        const html = `<h1 style="font-size:15pt">${esc(i18n('🚦 Prêt pour le notaire'))} — ${esc(D.number)}</h1><p>${esc(i18n('{n} prêts sur {m}', {n: Rd.ready, m: Rd.total}))}</p>${window.LCNDA_SUCC_CORE.confirmBlock(R)}
            <table style="border-collapse:collapse;width:100%;font-size:9.5pt" border="1" cellpadding="4"><thead><tr><th>${esc(i18n('Héritier'))}</th>${C().CELLS.map(([, ic, l]) => `<th>${ic} ${esc(i18n(l))}</th>`).join('')}<th>${esc(i18n('Feu', {ctx: 'status-light'}))}</th></tr></thead>
            <tbody>${Rd.rows.map(r => `<tr${r.gone ? ' style="color:#777"' : ''}><td>${esc(r.name)}<br><small>${esc(r.kin)} · ${esc(r.share)}</small></td>${C().CELLS.map(([k]) => `<td>${ICON[r.cells[k].lvl]} ${esc(r.cells[k].txt)}</td>`).join('')}<td>${esc(r.label)}</td></tr>`).join('')}</tbody></table>`;
        UI().openPrintDialog({title: i18n('Prêt pour le notaire — {n}', {n: D.number}), key: 'succ-p8-ready', paper: 'A4', photos: false, html: `<section data-k-page style="font:10pt/1.4 Georgia,serif">${html}</section>`});
        post({op: 'journal', case_id: D.id, kind: 'pdf', text: i18n('Imprimé : {t}', {t: i18n('🚦 Prêt pour le notaire')})}).catch(() => {});
    }

    /* ═════ 👥 Héritiers : 🪪 et 🚦 sur chaque ligne ; ⚱️ le bandeau du même jour ═════ */
    function heirsAfter(body, D, R, P_) {
        const Rd = readyWhere() ? readyOf(D, R, P_) : null, mk = idOf(D);
        body.querySelectorAll('tr[data-succ-pid]').forEach(tr => {
            const pid = Number(tr.dataset.succPid), td = tr.firstElementChild, row = R.rows.find(r => r.id === pid);
            if (!td || !row || !['heir', 'parent', 'spouse'].includes(row.role) || td.querySelector('.sp8-heir-bits')) return;
            const bits = [];
            if (row.share !== '0') { const b = C().idBadge(mk(pid), i18n); bits.push(`<button type="button" class="sp8-pill is-${b.kind}" data-sp8-id="${pid}">${esc(b.text)}</button>`); }
            const rr = Rd?.rows.find(x => x.id === pid); if (rr) bits.push(`<button type="button" class="sp8-pill" data-sp8-rgo data-succ-tab="notary" title="${esc(i18n('🚦 Prêt pour le notaire'))}">${dot(rr.light, rr.label)}</button>`);
            if (bits.length) td.insertAdjacentHTML('beforeend', `<div class="sp8-heir-bits">${bits.join(' ')}</div>`);
        });
        const same = C().sameDay(D, R, {mode: cfg().como_banner});
        if (!same.length || body.querySelector('[data-sp8-como-band]')) return;
        const como = D.p8?.como || {};
        const lines = same.map(x => { const r = R.rows.find(y => y.id === x.id) || {}, kept = como[x.id] || como[String(x.id)];
            return `<p>⚱️ ${esc(i18n('{n} ({k}) est mort le même jour que le défunt, le {d}.', {n: nameOf(D, x.id), k: r.kin || '—', d: fmtDate(x.date) || x.date}))} ${kept ? `<b>${esc(i18n('Retenu : {c}', {c: i18n(C().COMO_CHOICES.find(c => c[0] === kept.choice)?.[1] || '')}))}</b>${kept.source ? ` <small>· ${esc(kept.source)}</small>` : ''}` : esc(i18n('L’ordre des décès n’est pas connu : son statut est « Inconnu ». Les parts changent selon l’ordre.'))}</p>`; }).join('');
        const band = document.createElement('div'); band.className = 'sp8-como-band'; band.dataset.sp8ComoBand = '';
        band.innerHTML = `${lines}<button type="button" class="button small" data-sp8-como="${same.length === 1 ? same[0].id : 'all'}">${esc(same.length === 1 ? i18n('Voir les deux possibilités') : i18n('Voir les possibilités'))}</button>`;
        body.prepend(band);
    }
    function suiviAfter(body, D, R, P_) {
        const Rd = readyWhere() ? readyOf(D, R, P_) : null;
        body.querySelectorAll('[data-sd-card]').forEach(card => {
            if (card.querySelector('.sp8-card-bits')) return;
            const pid = Number(card.dataset.sdCard), rr = Rd?.rows.find(x => x.id === pid);
            card.insertAdjacentHTML('beforeend', `<div class="sp8-card-bits">${rr ? dot(rr.light, rr.label) : ''}${shut(D) ? '' : `<button type="button" class="button small secondary" data-sp8-id="${pid}">🪪 ${esc(i18n('Contrôler l’identité'))}</button>`}</div>`);
        });
    }
    function succ4After(body, D, R) {
        if (ext.succPlus4?.tool?.() !== 'simu' || body.querySelector('[data-sp8-como-short]')) return;
        const same = C().sameDay(D, R, {mode: cfg().como_banner}); if (!same.length) return;
        body.insertAdjacentHTML('afterbegin', `<div class="sp8-como-band" data-sp8-como-short><p>⚱️ ${esc(i18n('Décès le même jour : {n}. Les deux dévolutions côte à côte, avant de choisir l’ordre.', {n: same.map(x => nameOf(D, x.id)).join(', ')}))}</p><button type="button" class="button small" data-sp8-como="${same.length === 1 ? same[0].id : 'all'}">${esc(i18n('Voir les deux possibilités'))}</button></div>`);
    }

    /* ═════ 🪪 2. La fenêtre « Contrôle d'identité » ═════ */
    const KIND_L = k => i18n((C().REL_KINDS.find(x => x[0] === k) || [k, k === 'questionnaire' ? 'Questionnaire' : 'Autre pièce'])[1]);
    const MARK = {same: '✓', near: '≈', more: '≈', gap: '✕', swap: '✕'};
    function idBody(D, pid, meta, hom, form) {
        const I = C().identity(D, pid, meta, idOpts()), off = shut(D);
        const colHead = r => `<th>${esc(r.src === 'q' ? `📋 ${i18n('Questionnaire')}` : KIND_L(r.kind))}${r.label && r.src !== 'q' && r.label !== KIND_L(r.kind) ? `<small>${esc(r.label)}</small>` : ''}<small>${esc(i18n('relevé le {d}', {d: fmtDate(r.at)}))}</small>${off ? '' : `<button type="button" class="icon-button small" data-sp8-reldel="${esc(r.id)}" aria-label="${esc(i18n('Retirer ce relevé'))}" title="${esc(i18n('Retirer ce relevé'))}">×</button>`}</th>`;
        const table = I.rel.length ? `<div class="succ-scroll"><table class="succ-table sp8-id-t"><thead><tr><th>${esc(i18n('Critère'))}</th><th>${esc(i18n('Fiche'))}</th>${I.rel.map(colHead).join('')}</tr></thead>
            <tbody>${I.rows.map(r => `<tr class="${r.kind ? 'is-gap' : ''}"><th scope="row">${esc(r.label)}</th><td>${esc(r.fiche || '—')}</td>${r.cells.map(c => `<td class="is-${c.mark || 'none'}">${c.mark ? `<b aria-hidden="true">${MARK[c.mark]}</b> ` : ''}${esc(c.v || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="ui-hint succ-swipe">${esc(i18n('↔ Faire glisser le tableau.'))}</p>`
            : A().empty(i18n('Aucune pièce relevée pour l’instant : « ＋ Relever une pièce » et tape ce que dit l’acte ou la carte.'), {icon: '🪪'});
        const srcOf = (r, v) => { const who = []; if (r.fiche && C().cmpField(r.f, r.fiche, v) === 'same') who.push(i18n('fiche')); I.rel.forEach(x => { if (x[r.f] && C().cmpField(r.f, v, x[r.f]) === 'same') who.push(x.src === 'q' ? i18n('réponses au questionnaire') : KIND_L(x.kind).toLowerCase()); }); return who; };
        const gaps = I.gaps.map(r => {
            const ch = I.choiceOf(r), vals = [...new Set(r.values.map(v => String(v)))];
            const hint = r.kind === 'swap' ? i18n('jour et mois inversés ?') : r.kind === 'one' ? i18n('une lettre de différence') : '';
            const open = r.f === 'father' ? I.fiche.father_id : r.f === 'mother' ? I.fiche.mother_id : pid;
            return `<div class="sp8-gap${ch ? ` is-${ch.v}` : ''}" data-sp8-gap="${r.f}" data-sig="${esc(r.sig)}"><p><b>✕ ${esc(r.label)}</b> : ${vals.map(v => `${esc(v)} <small>(${esc(srcOf(r, v).join(', ') || '—')})</small>`).join(' · ')}${hint ? ` <i>${esc(hint)}</i>` : ''}</p>
                ${off ? (ch ? `<p>${esc(ch.v === 'same' ? i18n('✓ C’est bien la même personne') : i18n('⚠️ À vérifier'))}${ch.note ? ` — ${esc(ch.note)}` : ''}</p>` : '') : `<div class="sp8-acts"><button type="button" class="button small${ch?.v === 'same' ? '' : ' secondary'}" data-sp8-choice="same" aria-pressed="${ch?.v === 'same'}">${esc(i18n('✓ C’est bien la même personne'))}</button><button type="button" class="button small${ch?.v === 'check' ? '' : ' secondary'}" data-sp8-choice="check" aria-pressed="${ch?.v === 'check'}">${esc(i18n('⚠️ À vérifier'))}</button>${open ? `<button type="button" class="button small secondary" data-h-person="${open}">✎ ${esc(r.f === 'father' || r.f === 'mother' ? i18n('Ouvrir la fiche de {n}', {n: r.fiche || r.values[0] || ''}) : i18n('Ouvrir la fiche'))}</button>` : ''}</div>
                <label class="sp8-note">${esc(i18n('Note (gardée avec le choix)'))}<input data-sp8-note maxlength="500" value="${esc(ch?.note || '')}"></label>`}</div>`;
        }).join('');
        const first = I.complete.map(w => `<div class="sp8-gap is-more"><p><b>≈ ${esc(i18n('Prénoms'))}</b> : ${esc(i18n('la fiche n’a que « {f} » : à compléter, pas un écart', {f: I.fiche.first || '—'}))}</p>${off ? '' : `<div class="sp8-acts"><button type="button" class="button small secondary" data-sp8-addfirst="${esc(w)}">＋ ${esc(i18n('Ajouter « {w} » sur la fiche', {w}))}</button><button type="button" class="button small secondary" data-sp8-keep="${esc(w)}">${esc(i18n('Laisser'))}</button></div>`}</div>`).join('');
        const homs = (hom || []).map(h => `<div class="ui-notice ui-notice-warn"><span class="ui-notice-ico" aria-hidden="true">⚠️</span><span>${esc(i18n('Homonyme déjà signalé : {n}{b} est aussi dans la base. Retenu le {d} : « ✕ Pas la même personne » (outil ⚠️ Homonyme avant de contacter).', {n: h.name || i18n('Personne confidentielle'), b: h.year || h.place ? `, ° ${[h.year, h.place].filter(Boolean).join(' à ')}` : '', d: fmtDate(h.at)}))} <button type="button" class="link-button" data-h-person="${Number(h.other_id)}">${esc(i18n('Revoir'))}</button></span></div>`).join('');
        const st = I.state === 'ok' ? `<p class="sp8-idok">✓ ${esc(i18n('Identité contrôlée le {d}', {d: fmtDate(I.done?.at)}))}${off ? '' : ` <button type="button" class="link-button" data-sp8-undone>${esc(i18n('Repasser à « à revoir »'))}</button>`}</p>` : '';
        const relForm = form ? relFormHtml(D, pid, I.fiche) : '';
        const acts = off ? '' : `<div class="sp8-acts sp8-idacts">${form ? '' : `<button type="button" class="button small secondary" data-sp8-relnew>＋ ${esc(I.rel.length ? i18n('Relever une autre pièce') : i18n('Relever une pièce'))}</button>`}${I.state !== 'ok' && I.rel.length ? `<button type="button" class="button small" data-sp8-done${I.canDone ? '' : ' disabled'}>${esc(i18n('✓ Identité contrôlée'))}</button>${I.canDone ? '' : ` <small class="muted">${esc(i18n('Choisis d’abord pour chaque écart.'))}</small>`}` : ''}</div>`;
        return `<p class="muted">${esc(i18n('Ce que dit la fiche, à côté de ce que disent les pièces. Rien n’est changé tout seul : tu choisis pour chaque écart.'))}</p>
            <p>${I.rel.length ? `${badge(I.open.length ? (I.open.length === 1 ? i18n('1 écart') : i18n('{n} écarts', {n: I.open.length})) : i18n('aucun écart ouvert'), I.open.length ? 'yellow' : 'green')} ${I.complete.length ? badge(i18n('{n} à compléter', {n: I.complete.length}), 'grey') : ''}` : ''}</p>
            ${st}${table}${gaps}${first}${homs}${relForm}${acts}${I.rel.length ? `<p class="sp8-acts">${layoutBtn('id')}</p>` : ''}<p class="ui-hint">${H().setLink('id_src')}</p>`;
    }
    function relFormHtml(D, pid, fiche) {
        const P_ = (() => { try { return piecesOf(D, ext.successoral.currentR()); } catch (_) { return null; } })();
        const scans = (P_?.perHeir?.[pid] || []).map(k => P_.list.find(i => i.key === k)).filter(it => it && (D.pieces?.[it.key]?.media_id || D.acts?.[it.key]?.media));
        const f = (n, l, v = '', ph = '') => `<label>${esc(l)}<input name="${n}" data-sp8-rf="${n}" value="${esc(v)}" maxlength="160" placeholder="${esc(ph)}"></label>`;
        return `<fieldset class="sp8-relform" data-sp8-relform><legend>${esc(i18n('Ce que dit la pièce'))}</legend>
            <div class="sp8-grid"><label>${esc(i18n('Pièce'))}<select data-sp8-rf="kind">${C().REL_KINDS.map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label>${f('label', i18n('Précision (service, date de la copie)'), '', i18n('ex. SCEC Nantes, 15 août 2026'))}</div>
            ${scans.length ? `<p class="sp8-acts"><select data-sp8-scan aria-label="${esc(i18n('Pièce scannée'))}">${scans.map(it => `<option value="${esc(it.key)}">${esc(it.what)}</option>`).join('')}</select><button type="button" class="button small secondary" data-sp8-ocr>🔎 ${esc(i18n('Lire la pièce'))}</button><small class="muted">${esc(i18n('Pré-rempli par la lecture automatique, à vérifier : corrige ce qui est faux.'))}</small></p>` : ''}
            <div class="sp8-grid">${f('last', i18n('Nom', {ctx: 'surname'}), '', fiche.last)}${f('first', i18n('Prénoms'), '', fiche.first)}${f('birth', i18n('Né le'), '', i18n('ex. 3 juin 1972'))}${f('place', i18n('Né à'))}${f('father', i18n('Père'))}${f('mother', i18n('Mère'))}</div>
            <p class="sp8-parsed" data-sp8-parsed aria-live="polite"></p>
            <div class="sp8-acts"><button type="button" class="button small" data-sp8-relsave>${esc(i18n('Enregistrer le relevé'))}</button><button type="button" class="button small secondary" data-sp8-relcancel>${esc(i18n('Annuler'))}</button></div></fieldset>`;
    }
    async function idDialog(D, pid) {
        let meta = JSON.parse(JSON.stringify(D.p8?.ids?.[pid] || D.p8?.ids?.[String(pid)] || {})), hom = [], form = false, dlg = null;
        const R = ext.successoral.currentR?.(), row = R?.rows?.find(r => r.id === pid);
        const paint = () => { const h = dlg?.querySelector('[data-sp8-idbody]'); if (h) h.innerHTML = idBody(D, pid, meta, hom, form); };
        const setEntry = e => { meta = e && typeof e === 'object' && !Array.isArray(e) ? e : {}; D.p8 = {...(D.p8 || {}), ids: {...(D.p8?.ids || {}), [pid]: meta}}; paint(); reload(); };
        const name = nameOf(D, pid);
        dlg = ext.openDialog({eyebrow: `🪪 ${D.number}`, title: `${i18n('Contrôle d’identité')} · ${name}${row?.kin ? `, ${row.kin}` : ''}`, wide: true, submitLabel: i18n('Fermer'),
            body: `<div data-sp8-idbody>${idBody(D, pid, meta, hom, form)}</div>`, onSubmit: () => true,
            onOpen: d => {
                ext.succHomonym?.attach?.(d, D, {where: 'call', ids: () => [pid]}); // ⚠️ le détecteur existant (heritage-complements.js), pas un second
                d.addEventListener('input', e => { if (e.target.matches?.('[data-sp8-rf="birth"]')) { const x = C().parseDate(e.target.value), o = d.querySelector('[data-sp8-parsed]'); if (o) o.textContent = e.target.value.trim() ? (x ? i18n('✓ Compris : {d}', {d: x.length === 10 ? fmtDate(x) : x}) : i18n('Date pas comprise : elle est gardée telle quelle.')) : ''; } });
                d.addEventListener('change', async e => {
                    const n = e.target.closest?.('[data-sp8-note]'); if (!n) return;
                    const g = n.closest('[data-sp8-gap]'), ch = meta.choices?.[g.dataset.sp8Gap];
                    if (!ch || ch.sig !== g.dataset.sig) return;
                    try { const r = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'choices', field: g.dataset.sp8Gap, value: {...ch, note: n.value}}); meta = r.entry || meta; toast(i18n('Note gardée avec le choix')); } catch (err) { toast(err.message, 'error'); }
                });
                d.addEventListener('click', async e => {
                    const t = e.target;
                    if (t.closest('[data-h-person]')) { setTimeout(() => d.close(), 0); return; }
                    if (t.closest('[data-sp8-relnew]')) { form = true; paint(); d.querySelector('[data-sp8-rf="last"]')?.focus(); return; }
                    if (t.closest('[data-sp8-relcancel]')) { form = false; return paint(); }
                    if (t.closest('[data-sp8-ocr]')) return ocrFill(D, d, pid, t.closest('[data-sp8-ocr]'));
                    if (t.closest('[data-sp8-relsave]')) {
                        const v = k => d.querySelector(`[data-sp8-rf="${k}"]`)?.value.trim() || '';
                        const rel = {kind: v('kind'), label: v('label'), last: v('last'), first: v('first'), birth: v('birth'), place: v('place'), father: v('father'), mother: v('mother'), piece: d.querySelector('[data-sp8-scan]')?.value || ''};
                        let r; try { r = await post({op: 'p8_rel_save', case_id: D.id, person_id: pid, rel}); } catch (err) { return toast(err.message, 'error'); }
                        form = false; setEntry(r.entry);
                        A().undoToast(i18n('Relevé noté : {k}', {k: KIND_L(rel.kind)}), {undo: async () => { const u = await post({op: 'p8_rel_del', case_id: D.id, person_id: pid, id: r.id}); setEntry(u.entry); }});
                        return;
                    }
                    const rd = t.closest('[data-sp8-reldel]'); if (rd) {
                        let r; try { r = await post({op: 'p8_rel_del', case_id: D.id, person_id: pid, id: rd.dataset.sp8Reldel}); } catch (err) { return toast(err.message, 'error'); }
                        setEntry(r.entry);
                        A().undoToast(i18n('Relevé retiré'), {undo: async () => { const u = await post({op: 'p8_rel_restore', case_id: D.id, person_id: pid, rel: r.prev, index: r.index}); setEntry(u.entry); }});
                        return;
                    }
                    const cb = t.closest('[data-sp8-choice]'); if (cb) {
                        const g = cb.closest('[data-sp8-gap]'), f = g.dataset.sp8Gap, note = g.querySelector('[data-sp8-note]')?.value || '';
                        const cur0 = meta.choices?.[f], same = cur0 && cur0.sig === g.dataset.sig && cur0.v === cb.dataset.sp8Choice;
                        let r; try { r = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'choices', field: f, value: same ? null : {v: cb.dataset.sp8Choice, note, sig: g.dataset.sig}}); } catch (err) { return toast(err.message, 'error'); }
                        setEntry(r.entry);
                        A().undoToast(same ? i18n('Choix retiré') : i18n('Choix noté : {c}', {c: cb.dataset.sp8Choice === 'same' ? i18n('✓ C’est bien la même personne') : i18n('⚠️ À vérifier')}), {undo: async () => { const u = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'choices', field: f, value: r.prev}); setEntry(u.entry); }});
                        return;
                    }
                    if (t.closest('[data-sp8-done]') || t.closest('[data-sp8-undone]')) {
                        const on = !!t.closest('[data-sp8-done]'), I = C().identity(D, pid, meta, idOpts());
                        if (on && !I.canDone) return toast(i18n('Choisis d’abord pour chaque écart.'), 'error');
                        let r; try { r = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'done', value: on ? {sig: I.sig} : null}); } catch (err) { return toast(err.message, 'error'); }
                        setEntry(r.entry);
                        A().undoToast(on ? i18n('{n} : identité contrôlée · noté au 🕓 Journal', {n: name}) : i18n('{n} : identité à revoir', {n: name}), {undo: async () => { const u = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'done', value: r.prev, undo: 1}); setEntry(u.entry); }});
                        return;
                    }
                    const kp = t.closest('[data-sp8-keep]'); if (kp) {
                        let r; try { r = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'keep', value: {first: [...(meta.keep?.first || []), kp.dataset.sp8Keep]}}); } catch (err) { return toast(err.message, 'error'); }
                        setEntry(r.entry);
                        A().undoToast(i18n('Fiche laissée telle quelle'), {undo: async () => { const u = await post({op: 'p8_id_set', case_id: D.id, person_id: pid, part: 'keep', value: r.prev}); setEntry(u.entry); }});
                        return;
                    }
                    if (t.closest('[data-sp8-layout="id"]')) return idLayout(D, pid, meta);
                    const af = t.closest('[data-sp8-addfirst]'); if (af) {
                        let r; try { r = await post({op: 'p8_id_addfirst', case_id: D.id, person_id: pid, add: af.dataset.sp8Addfirst}); } catch (err) { return toast(err.message, 'error'); }
                        if (D.graph?.persons?.[pid]) D.graph.persons[pid].first = r.first; paint(); reload();
                        A().undoToast(i18n('Prénom ajouté sur la fiche : {f}', {f: r.first}), {undo: async () => { await post({op: 'p8_id_addfirst', case_id: D.id, person_id: pid, undo: 1, first: r.prev}); if (D.graph?.persons?.[pid]) D.graph.persons[pid].first = r.prev; paint(); reload(); }});
                    }
                });
            }});
        get('p8_identity', {case_id: D.id, person_id: pid}).then(r => { hom = r.homonyms || []; paint(); }).catch(() => {});
    }
    async function ocrFill(D, d, pid, btn) {
        const key = d.querySelector('[data-sp8-scan]')?.value; if (!key) return;
        const pc = D.pieces?.[key] || {}, act = D.acts?.[key] || {};
        let media = []; try { media = (await get('au_piece_media', pc.media_id ? {media_id: pc.media_id} : {event_id: act.event_id || 0})).items || []; } catch (_) {}
        const m = media.find(x => x.filename && /^image/.test(x.media_type || 'image'));
        if (!m) return toast(i18n('Pas d’image de cette pièce dans la base : relie l’acte scanné à l’événement, puis recommence.'), 'error');
        btn.disabled = true; const old = btn.textContent; btn.textContent = i18n('Lecture…');
        let text = '';
        try { const T = await (ext.succOcr ? Promise.resolve(ext.succOcr) : A().loadOcrEngine()); const res = await T.recognize(`media/${encodeURIComponent(m.filename)}`, 'fra'); text = String(res?.data?.text || '').trim(); }
        catch (e) { toast(i18n('La lecture automatique n’a pas marché : {err}', {err: e?.message || e}), 'error'); }
        finally { btn.disabled = false; btn.textContent = old; }
        if (!text || !ext.succAuditPropose) return toast(i18n('Aucun texte lu sur cette image (écriture manuscrite ? essaie l’Atelier de transcription).'), 'error');
        const v = C().prefill(ext.succAuditPropose(text), C().ficheOf(D, pid));
        for (const [k, x] of Object.entries(v)) { const i = d.querySelector(`[data-sp8-rf="${k}"]`); if (i && !i.value && x) i.value = x; }
        d.querySelector('[data-sp8-rf="birth"]')?.dispatchEvent(new Event('input', {bubbles: true}));
        toast(i18n('Lecture automatique : à vérifier, corrige ce qui est faux.'));
    }

    /* ═════ ⚱️ 5. Décès le même jour : les dévolutions côte à côte ═════ */
    const computeFn = D2 => ext.successoral.compute(D2);
    const cascadeFn = (rows, D2, after) => DR()?.cascade ? DR().cascade(rows, D2.graph, {deathDate: D2.death_iso || '', compute: (g, o) => S().compute(g, {deceasedId: o.deceasedId, deathDate: o.deathDate, t: i18n}), after, t: i18n}) : null;
    function comoCols(D, ids) {
        const O = C().orders(D.deceased_id, ids, {max: 6});
        if (O.tooMany) return {tooMany: true, cols: []};
        const cols = O.cols.map(c => ({...c, ...C().scenario(computeFn, D, c.status, {cascade: cascadeFn})}));
        return {tooMany: false, cols, diff: new Set(C().diffIds(cols))};
    }
    function comoTimeline(D, ids) {
        const d = D.death_iso || '', dn = C().okDate(d) ? Date.parse(d + 'T12:00:00Z') : null;
        const near = k => (dn ? fmtDate(new Date(dn + k * 864e5).toISOString().slice(0, 10)) : '');
        return `<div class="sp8-tl" aria-hidden="true"><span class="sp8-tl-side">${esc(near(-1))}</span><div class="sp8-tl-day"><b>${esc(fmtDate(d) || d)} · ${esc(i18n('heure ?'))}</b><div class="sp8-tl-marks"><span>† ${esc(nameOf(D, D.deceased_id))} <small>(${esc(i18n('le défunt'))})</small></span>${ids.map(id => `<span>† ${esc(nameOf(D, id))}</span>`).join('')}</div></div><span class="sp8-tl-side">${esc(near(1))}</span></div>`;
    }
    function comoBody(D, same, pick) {
        const multi = same.length > 1, pairs = cfg().como_multi === 'pairs';
        const ids = multi && (pairs || pick) ? [pick || same[0].id] : same.map(x => x.id);
        let M = comoCols(D, ids);
        const tooMany = M.tooMany;
        if (tooMany) M = {cols: [], diff: new Set()};
        const nm = id => nameOf(D, id), dec = nm(D.deceased_id);
        const colTitle = c => (c.key === 'before' ? i18n('Si {n} est mort avant {d}', {n: nm(ids[0]), d: dec}) : c.key === 'after' ? i18n('Si {n} est mort après {d}', {n: nm(ids[0]), d: dec}) : c.order.map(id => `† ${id === D.deceased_id ? i18n('le défunt') : nm(id)}`).join(' → '));
        const colSub = c => (c.key === 'before' ? i18n('Ses enfants le représentent quand la représentation est admise (comme « ordre inconnu », à vérifier)') : c.key === 'after' ? i18n('Sa part passe dans sa propre succession (🔗 cascade)') : '');
        const rowsHtml = c => c.error ? UI().notice('error', String(c.error)) : `<ul class="sp8-col-l">${c.rows.map(r => { const st = c.steps.find(s => s.from === r.id);
            return `<li class="${M.diff.has(r.id) ? 'is-diff' : ''}"><span><b>${esc(r.name)}</b> <small>${esc(r.kin)}</small></span><b>${esc(st ? i18n('→ sa succession') : r.share)}</b>${st ? `<ul>${st.to.map(x => `<li><span>↳ ${esc(nm(x.id))}</span><b>${esc(x.share)}</b></li>`).join('')}</ul>` : ''}</li>`; }).join('') || `<li class="muted">${esc(i18n('Personne', {ctx: 'aucun'}))}</li>`}</ul>`;
        const law = S().lawUrl ? S().lawUrl('725') : '';
        const choices = C().COMO_CHOICES.filter(c => c[0] !== 'unknown' || cfg().como_unknown !== 'none');
        const target = ids.length === 1 ? ids[0] : (pick || same[0].id), kept = D.p8?.como?.[target] || D.p8?.como?.[String(target)];
        const ovs = D.overrides?.[target]?.status || '';
        const curChoice = kept?.choice || (ovs === 'dead_before' ? 'before' : ovs === 'dead_after' ? 'after' : 'none');
        const label = c => ({before: i18n('{n} est mort avant {d} → Statut retenu « Mort avant le défunt »', {n: nm(target), d: dec}), after: i18n('{n} est mort après {d} → Statut retenu « Mort après le défunt »', {n: nm(target), d: dec}),
            unknown: i18n('On ne peut pas savoir → chacun hérite sans l’autre (art. 725-1, à vérifier) : même calcul que « mort avant » ; noté « ordre inconnu »'), none: i18n('Je ne sais pas encore → « Inconnu », comme aujourd’hui')})[c[0]];
        return `${comoTimeline(D, same.map(x => x.id))}
            <div class="sp8-clear"><h4>${esc(i18n('En clair'))}</h4><p>${esc(i18n('Quand deux personnes qui héritent l’une de l’autre meurent dans un même événement, on cherche l’ordre des décès par tous moyens (heures sur les actes, rapport de gendarmerie, certificat médical). Si on ne peut pas le savoir, chacune hérite sans l’autre ; les enfants de l’une peuvent la représenter quand la représentation est admise.'))}
                ${law ? `<a class="succ-law" href="${esc(law)}" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('C. civ. art. 725-1 (Légifrance)'))}</a> ${badge(i18n('à vérifier sur le texte'), 'yellow')}` : ''}</p>
                <p class="muted">${esc(i18n('Même jour ne veut pas dire même événement : deux décès le même jour à deux endroits différents ne sont pas forcément concernés. C’est à toi (et au notaire) de dire.'))}</p></div>
            ${multi ? `<label class="sp8-pick">${esc(tooMany ? i18n('Trop de cas : choisis d’abord une personne') : i18n('La personne à regarder'))}<select data-sp8-como-pick>${same.map(x => `<option value="${x.id}"${x.id === target ? ' selected' : ''}>${esc(nm(x.id))}</option>`).join('')}</select></label>` : ''}
            ${M.cols.length ? `<div class="sp8-cols">${M.cols.map(c => `<section class="sp8-col"><h4>${esc(colTitle(c))}</h4>${colSub(c) ? `<p class="muted">${esc(colSub(c))}</p>` : ''}${rowsHtml(c)}</section>`).join('')}</div>
                <p class="ui-hint">${esc(i18n('Le calcul de 👥 Héritiers, fait une fois par colonne (Statut retenu « Mort avant » puis « Mort après »), comme 🔮 Et si… Parts indicatives, à vérifier par le notaire. Les lignes jaunes changent d’une colonne à l’autre.'))}</p>` : ''}
            ${shut(D) ? '' : `<fieldset class="sp8-choice" data-sp8-como-for="${target}"><legend>${esc(i18n('Ce que je retiens pour ce dossier'))}</legend>${choices.map(c => `<label class="checkbox-line"><input type="radio" name="como" value="${c[0]}"${c[0] === curChoice ? ' checked' : ''}> ${esc(label(c))}</label>`).join('')}
                <label>${esc(cfg().como_source === 'optional' ? i18n('Source') : i18n('Source (obligatoire pour retenir un ordre)'))}<textarea name="source" rows="2" maxlength="1000" placeholder="${esc(i18n('ex. Rapport de gendarmerie du 15 févr. 2026 : les deux décès constatés sur place, sans heure distincte.'))}">${esc(kept?.source || '')}</textarea></label></fieldset>`}
            <p class="sp8-acts">${layoutBtn('como')}</p>`;
    }
    function comoDialog(D, R, which) {
        const all = C().sameDay(D, R, {mode: cfg().como_banner}); if (!all.length) return;
        let pick = which && which !== 'all' ? Number(which) : 0; if (pick && !all.some(x => x.id === pick)) pick = 0;
        const same = which && which !== 'all' && cfg().como_multi === 'pairs' ? all.filter(x => x.id === pick) : all;
        let dlg = null;
        dlg = ext.openDialog({eyebrow: `⚱️ ${D.number}`, title: i18n('Décès le même jour : les deux dévolutions côte à côte'), wide: true, submitLabel: shut(D) ? i18n('Fermer') : i18n('✓ Retenir'),
            body: `<div data-sp8-comobody>${comoBody(D, same, pick)}</div>`,
            onOpen: d => {
                d.addEventListener('change', e => { if (e.target.matches?.('[data-sp8-como-pick]')) { pick = Number(e.target.value) || 0; d.querySelector('[data-sp8-comobody]').innerHTML = comoBody(D, same, pick); } });
                d.addEventListener('click', e => { if (e.target.closest('[data-sp8-layout="como"]')) comoLayout(D, same, pick); });
            },
            onSubmit: async f => {
                if (shut(D)) return true;
                const fs = f.querySelector('[data-sp8-como-for]'); if (!fs) return true;
                const pid = Number(fs.dataset.sp8ComoFor), choice = f.querySelector('input[name="como"]:checked')?.value || 'none', source = f.querySelector('textarea[name="source"]').value.trim();
                if (choice !== 'none' && !source && cfg().como_source !== 'optional') { toast(i18n('La source est obligatoire pour retenir un ordre (acte, rapport, certificat…).'), 'error'); return false; }
                let r; try { r = await post({op: 'p8_como_set', case_id: D.id, person_id: pid, choice, source}); } catch (err) { toast(err.message, 'error'); return false; }
                const lab = i18n(C().COMO_CHOICES.find(c => c[0] === choice)[1]);
                A().undoToast(i18n('{n} : « {c} » retenu, dévolution recalculée · source au 🕓 Journal', {n: nameOf(D, pid), c: lab}), {undo: async () => { await post({op: 'p8_como_undo', case_id: D.id, person_id: pid, prev: r.prev}); reload(); }});
                reload();
                return true;
            }});
        return dlg;
    }

    /* ═════ 🕶 4. Copie anonymisée ═════ */
    async function anonDialog(D, R) {
        if (!R || R.error) return toast(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), 'error');
        const P_ = piecesOf(D, R);
        const placeNames = [...new Set([D.death_place_text, ...Object.values(D.graph?.persons || {}).flatMap(p => [p.birth?.place, p.death?.place]), ...Object.values(D.acts || {}).map(a => a?.place)].filter(Boolean).map(String))];
        let counties = {}; try { counties = (await get('p8_places', {case_id: D.id, names: placeNames.join('|')})).depts || {}; } catch (_) { counties = {}; }
        const depts = Object.fromEntries(placeNames.map(p => [p, C().deptOf(p, counties[p] || '')]));
        const st = {names: 'letters', places: 'dept', dates: 'year', amounts: 'removed', question: '', keep: []};
        const terms = C().leakTerms(D, {rare: cfg().anon_rare !== 'no'});
        const nT = terms.filter(x => x.kind === 'name' || x.kind === 'first').length, nP = terms.filter(x => x.kind === 'place').length;
        const build = () => {
            const qFound = C().findTerms(st.question, terms, st.keep);
            const q = C().amounts(C().scrub(st.question, qFound, i18n), st.amounts, i18n);
            const M = C().anonModel(D, R, P_, {names: st.names, places: st.places, dates: st.dates, question: q, depts, today: today(), t: i18n});
            // les textes fabriqués eux-mêmes (liens de parenté…) : ce que l'anti-fuite y trouve est remplacé sans demander
            const scan = terms.filter(x => !(x.kind === 'place' && (st.places === 'keep' || Object.values(depts).some(dd => C().fold(dd) === C().fold(x.v)))));
            const fix = s => C().scrub(s, C().findTerms(s, scan, st.keep), i18n);
            M.dec = fix(M.dec); M.pieces = fix(M.pieces); M.rows.forEach(r => { r.kin = fix(r.kin); r.line = fix(r.line); });
            const html = C().anonHtml(M, {t: i18n}), body = C().anonHtml(M, {t: i18n, page: false});
            const left = C().findTerms(html.replace(/<[^>]+>/g, ' '), scan, st.keep);
            return {M, html, body, qFound, left};
        };
        const seg = (k, opts) => `<div class="segmented sp8-seg" role="radiogroup">${opts.map(([v, l]) => `<label class="${st[k] === v ? 'is-active' : ''}"><input type="radio" name="sp8a-${k}" data-sp8-a="${k}" value="${v}"${st[k] === v ? ' checked' : ''}> ${esc(i18n(l))}</label>`).join('')}</div>`;
        const side = () => `<div class="sp8-anon-opts"><h4>${esc(i18n('Ce qui part, et comment'))}</h4>
            <label>${esc(i18n('Les noms'))}</label>${seg('names', [['letters', 'Héritier A, B…'], ['initials', 'Initiales']])}
            <p class="ui-hint">${esc(i18n('Le défunt devient « le défunt » ; les autres sont nommés par leur lien. Jamais un nom, jamais un numéro de fiche.'))}</p>
            <label>${esc(i18n('Les communes'))}</label>${seg('places', [['dept', 'département seulement'], ['keep', 'garder'], ['num', 'Commune 1, 2…'], ['none', 'rien']])}
            <label>${esc(i18n('Les dates exactes'))}</label>${seg('dates', [['year', 'l’année'], ['exact', 'exactes'], ['decade', 'la décennie']])}
            <label>${esc(i18n('Les montants'))}</label>${seg('amounts', [['removed', 'retirés'], ['rounded', 'arrondis (ordre d’idée)']])}
            <ul class="sp8-anon-what"><li>✓ ${esc(i18n('Arbre de dévolution, noms remplacés'))}</li><li>✓ ${esc(i18n('Héritiers, liens, parts (fractions)'))}</li><li>✓ ${esc(i18n('Liste des pièces : sorte et année, sans cote, sans service'))}</li>
                <li>✕ ${esc(i18n('Notes, 🕓 Journal, 📞 Échanges : jamais'))}</li><li>✕ ${esc(i18n('Adresses, téléphones, courriels : jamais'))}</li><li>✕ ${esc(i18n('Images des actes, noms des fichiers : jamais'))}</li><li>✕ ${esc(i18n('Notaire, numéro du dossier, cabinet : jamais (« Dossier X »)'))}</li></ul>
            <label class="sp8-q">${esc(i18n('Ma question au confrère'))}<textarea data-sp8-aq rows="4" maxlength="4000">${esc(st.question)}</textarea></label></div>`;
        const review = B => {
            const q = B.qFound.map(x => `<li>⚠️ ${esc(i18n('« {v} » trouvé dans ta question → remplacé par « {w} ».', {v: x.v, w: C().scrub(x.v, [x], i18n)}))} <button type="button" class="link-button" data-sp8-akeep="${esc(x.v)}">${esc(i18n('Garder quand même'))}</button></li>`).join('');
            const kept = st.keep.length ? `<li>${esc(i18n('Gardé quand même : {l}', {l: st.keep.join(', ')}))} <button type="button" class="link-button" data-sp8-aunkeep>↶ ${esc(i18n('Annuler'))}</button></li>` : '';
            const ok = !B.left.length;
            return `<div class="sp8-leak ${ok ? 'is-ok' : 'is-bad'}" data-sp8-leak="${ok ? 'ok' : 'bad'}"><p>🔍 ${esc(ok ? i18n('Relecture anti-fuite du fichier fabriqué : aucun nom, prénom, commune, cote ou numéro de dossier du dossier n’y figure. ({n} noms et {m} communes cherchés)', {n: nT, m: nP}) : i18n('Relecture anti-fuite : encore dans le fichier : {l}. Change le texte ou un réglage avant d’enregistrer.', {l: B.left.map(x => x.v).join(', ')}))}</p>${q || kept ? `<ul>${q}${kept}</ul>` : ''}</div>`;
        };
        const paint = d => { const B = build(); d.querySelector('[data-sp8-apreview]').innerHTML = B.body; d.querySelector('[data-sp8-areview]').innerHTML = review(B); d.querySelectorAll('[data-sp8-aexp]').forEach(b => { b.disabled = !!B.left.length; }); return B; };
        const both = cfg().anon_format !== 'pdf';
        const note = format => post({op: 'p8_anon_note', case_id: D.id, format, terms: terms.length}).catch(() => {});
        ext.openDialog({eyebrow: '🕶', title: i18n('Copie anonymisée · demander l’avis d’un confrère sans rien dévoiler'), wide: true, submitLabel: both ? i18n('⤓ Enregistrer la page (.html)') : i18n('🖨 Imprimer ou PDF…'),
            body: `<div class="sp8-anon">${side()}<div class="sp8-anon-prev"><h4>${esc(i18n('Aperçu exact'))}</h4><div class="sp8-paper" data-sp8-apreview></div></div></div><div data-sp8-areview></div>
                <p class="sp8-acts">${both ? `<button type="button" class="button small secondary" data-sp8-aexp="pdf">🖨 ${esc(i18n('Imprimer ou PDF…'))}</button>` : ''}${layoutBtn('anon')}</p>
                <p class="ui-hint">${esc(i18n('La page se garde sur l’ordinateur ; c’est toi qui l’envoies. Une ligne est notée au 🕓 Journal et au 📜 Qui a vu quoi, sans le contenu.'))}</p>`,
            onOpen: d => {
                paint(d);
                d.addEventListener('change', e => { const a = e.target.closest?.('[data-sp8-a]'); if (!a) return; st[a.dataset.sp8A] = a.value; d.querySelectorAll(`[data-sp8-a="${a.dataset.sp8A}"]`).forEach(x => x.closest('label').classList.toggle('is-active', x.checked)); paint(d); });
                let tm = 0; d.addEventListener('input', e => { if (!e.target.matches?.('[data-sp8-aq]')) return; st.question = e.target.value; clearTimeout(tm); tm = setTimeout(() => paint(d), 250); });
                d.addEventListener('click', e => {
                    const k = e.target.closest('[data-sp8-akeep]'); if (k) { st.keep.push(k.dataset.sp8Akeep); paint(d); return; }
                    if (e.target.closest('[data-sp8-aunkeep]')) { st.keep = []; paint(d); return; }
                    const x = e.target.closest('[data-sp8-aexp]'); if (x) { const B = paint(d); if (B.left.length) return; UI().openPrintDialog({title: B.M.title, key: 'succ-p8-anon', paper: 'A4', photos: false, html: `<section data-k-page style="font:11pt/1.5 Georgia,serif">${B.body}</section>`}); note('pdf'); return; }
                    if (e.target.closest('[data-sp8-layout="anon"]')) { const B = paint(d); if (B.left.length) return; anonLayout(B.M); note('pdf'); }
                });
            },
            onSubmit: async f => {
                const d = f.closest('dialog'), B = paint(d); if (B.left.length) { toast(i18n('Relecture anti-fuite : il reste des noms ou des lieux dans le fichier.'), 'error'); return false; }
                if (both) { H().dl('dossier-x-demande-avis.html', new Blob([B.html], {type: 'text/html'})); note('html'); toast(i18n('✓ Copie anonymisée enregistrée · ligne au 🕓 Journal et au 📜 Qui a vu quoi (sans le contenu)'), 'success'); }
                else { UI().openPrintDialog({title: B.M.title, key: 'succ-p8-anon', paper: 'A4', photos: false, html: `<section data-k-page style="font:11pt/1.5 Georgia,serif">${B.body}</section>`}); note('pdf'); }
                return true;
            }});
    }

    /* ═════ 📐 L'atelier de mise en page (ext.layoutKit) ═════ */
    /** une image SVG → PNG (le cadre de l'atelier), comme heritage-suivi-plus.js */
    const svgToPng = svg => new Promise((ok, ko) => {
        const img = new Image(), url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
        img.onload = () => { try { const w = img.naturalWidth || 800, h = img.naturalHeight || 300, k = 2, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); } catch (e) { ko(e); } };
        img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('svg')); }; img.src = url;
    });
    /** le visuel → un nouveau livre de l'atelier de mise en page (ext.layoutKit) : texte en styles de paragraphe, image en cadre */
    async function toLayout(title, paras, {svg = ''} = {}) {
        const Kit = ext.layoutKit; if (!Kit?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (Kit.THEMES || [])[0], doc = Kit.themeDoc(th, ''); const master = doc.pages?.[0]?.master || 'A'; doc.title = title; doc.pages = [];
            Kit.baseStyles({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
            let first = {id: Kit.nid('p'), master, items: []}; doc.pages.push(first);
            if (svg) { // le dessin en haut de la première page, le texte coule dessous
                const vb = (svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) || []).slice(1).map(Number), [vw, vh] = vb.length ? vb : [800, 300];
                const fixed = svg.replace(/\swidth="100%"/, ` width="${vw}" height="${vh}"`).replace(/\sstyle="[^"]*"/, '');
                const src = await svgToPng(fixed), b = Kit.box(doc, 0), h = Math.min(b.h * .4, b.w * vh / vw);
                first.items.push(Kit.shapeItem('frame', {x: b.x, y: b.y, w: b.w, h, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: title}));
                first.flowTop = b.y + h + 6;
            }
            document.querySelectorAll('dialog[open]').forEach(x => x.close());
            Kit.flow(doc, paras.map(p => ({...p, html: p.html ?? esc(p.text)})), {first}); delete first.flowTop;
            await Kit.openEditor({id: 0, name: String(title).slice(0, 160), doc});
            toast(i18n('Posé dans un nouveau livre de l’atelier : vérifie, puis enregistre-le.'));
        } catch (e) { toast(e?.message || String(e), 'error'); }
    }
    const P = (ps, text) => ({ps, text});
    function anonLayout(M) {
        toLayout(M.title, [P('ps-chapter', M.title), P('ps-subtitle', M.made), P('ps-head', i18n('Le défunt')), P('ps-body', M.dec), P('ps-head', i18n('Héritiers et parts (indicatif)')), ...(M.confirm || []).map(c => P('ps-body', `⚖️ ${c}`)),
            ...M.rows.map(r => ({ps: 'ps-list', lead: '•', text: `${r.who} — ${[r.kin, r.line].filter(Boolean).join(', ')} : ${r.share}`})), P('ps-head', i18n('Pièces')), P('ps-body', M.pieces || '—'), ...(M.question ? [P('ps-head', i18n('Ma question')), P('ps-body', M.question)] : [])], {svg: C().anonTreeSvg(M.tree)});
    }
    function idLayout(D, pid, meta) {
        const I = C().identity(D, pid, meta, idOpts()), name = nameOf(D, pid);
        toLayout(i18n('Contrôle d’identité') + ' — ' + name, [P('ps-chapter', `🪪 ${i18n('Contrôle d’identité')} — ${name}`), P('ps-subtitle', I.state === 'ok' ? i18n('Identité contrôlée le {d}', {d: fmtDate(I.done?.at)}) : I.open.length === 1 ? i18n('1 écart') : i18n('{n} écarts', {n: I.open.length})),
            ...I.rows.flatMap(r => [P('ps-head', `${r.kind ? '✕ ' : ''}${r.label}`), {ps: 'ps-list', lead: '•', text: `${i18n('Fiche')} : ${r.fiche || '—'}`}, ...r.cells.map((c, i) => ({ps: 'ps-list', lead: MARK[c.mark] || '•', text: `${I.rel[i].src === 'q' ? i18n('Questionnaire') : KIND_L(I.rel[i].kind)} : ${c.v || '—'}`})),
                ...(I.choiceOf(r) ? [P('ps-body', `${I.choiceOf(r).v === 'same' ? i18n('✓ C’est bien la même personne') : i18n('⚠️ À vérifier')}${I.choiceOf(r).note ? ' — ' + I.choiceOf(r).note : ''}`)] : [])])]);
    }
    function readyLayout(D, R, P_) {
        const Rd = readyOf(D, R, P_);
        toLayout(i18n('Prêt pour le notaire — {n}', {n: D.number}), [P('ps-chapter', i18n('🚦 Prêt pour le notaire')), P('ps-subtitle', i18n('{n} prêts sur {m}', {n: Rd.ready, m: Rd.total})), ...(R.confirm || []).map(c => P('ps-body', `⚖️ ${c}`)),
            ...Rd.rows.flatMap(r => [P('ps-head', `${r.name} — ${r.label}`), ...C().CELLS.map(([k, ic, l]) => ({ps: 'ps-list', lead: ICON[r.cells[k].lvl], text: `${ic} ${i18n(l)}${r.cells[k].txt ? ' : ' + r.cells[k].txt : ''}`}))])]);
    }
    function comoLayout(D, same, pick) {
        const R = ext.successoral.currentR(), ids = same.length > 1 && (cfg().como_multi === 'pairs' || pick) ? [pick || same[0].id] : same.map(x => x.id), M = comoCols(D, ids);
        if (M.tooMany) return;
        toLayout(i18n('Décès le même jour — {n}', {n: D.number}), [P('ps-chapter', i18n('Décès le même jour : les deux dévolutions côte à côte')), P('ps-body', i18n('Parts indicatives, à vérifier par le notaire.')),
            ...M.cols.flatMap(c => [P('ps-head', c.key === 'before' ? i18n('Si {n} est mort avant {d}', {n: nameOf(D, ids[0]), d: nameOf(D, D.deceased_id)}) : c.key === 'after' ? i18n('Si {n} est mort après {d}', {n: nameOf(D, ids[0]), d: nameOf(D, D.deceased_id)}) : c.order.map(id => nameOf(D, id)).join(' → ')),
                ...c.rows.map(r => ({ps: 'ps-list', lead: '•', text: `${r.name} (${r.kin}) : ${r.share}`}))])]);
        void R;
    }

    /* ═════ Les branchements (SP.after, ⋯) ═════ */
    const prevAfter = SP.after;
    SP.after = (tab, body, D, R, P_) => {
        prevAfter?.(tab, body, D, R, P_);
        if (!D || hidden() || !C() || !C2() || !R || R.error) return;
        try {
            const p = P_ || piecesOf(D, R);
            if (tab === 'pieces') piecesAfter(body, D, R, p);
            if (tab === 'notary') notaryAfter(body, D, R, p);
            if (tab === 'heirs') heirsAfter(body, D, R, p);
            if (tab === 'suivi' && readyWhere()) suiviAfter(body, D, R, p);
            if (tab === 'succ4') succ4After(body, D, R);
            if (tab !== 'pieces' && draft.heirCase !== D.id) draft.heir = 0;
        } catch (e) { console.error(e); }
    };
    // 🕶 dans ⋯, juste sous « 🙈 Écran partagé » — posé seulement quand on ouvre ⋯ : une ligne de plus dans la barre à chaque
    // affichage la faisait se réordonner (app-barres.js) et retardait le reste de la page (les poignées ⠿ de 🧭 tournée, essai plus3)
    const anonItem = e => {
        const sum = e.target?.closest?.('details.ui-ph-more > summary'); if (!sum || !sum.closest('.succ-page') || hidden() || !C()) return;
        const det = sum.parentElement, menu = det.querySelector(':scope > .ui-ph-menu'); if (!menu || menu.querySelector('[data-sp8-anon]')) return;
        const share = det.parentElement?.querySelector('[data-sp2-share]'); if (!share) return; // seulement l'en-tête d'un dossier
        const html = `<button type="button" class="bar-mi" data-sp8-anon><span class="bar-mi-ico ui-actmenu-ico" aria-hidden="true" data-bar-deco="" data-i18n-off="">🕶</span>${esc(i18n('Copie anonymisée…'))}</button>`;
        if (menu.contains(share)) share.insertAdjacentHTML('afterend', html); else menu.insertAdjacentHTML('afterbegin', html);
    };
    // avant que l'app ne montre le menu ⋯ (souris, doigt ou clavier)
    ['pointerdown', 'click', 'keydown'].forEach(k => document.addEventListener(k, anonItem, true));

    /* ═════ Les clics ═════ */
    // avant le clic de heritage-successoral.js (data-succ-tab) : le filtre « pièces de cet héritier », l'outil ✍️ Options
    document.addEventListener('click', e => {
        const t = e.target; if (!t.closest || hidden()) return;
        const h = t.closest('[data-sp8-heir]'); if (h) { draft.heir = Number(h.dataset.sp8Heir) || 0; draft.heirCase = ext.successoral?.current?.()?.id || 0; draft.ageOnly = false; }
        const p4 = t.closest('[data-sp8-p4]'); if (p4) ext.succPlus4?.setTool?.(p4.dataset.sp8P4);
        if (t.closest('[data-sp8-rgo]')) draft.rtab = 'heirs';
    }, true);
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || hidden() || !C()) return;
        const D = ext.successoral?.current?.(); if (!D || !t.closest('.succ-page, dialog, [data-succ-case]')) return;
        const R = ext.successoral.currentR?.();
        if (t.closest('[data-sp8-anon]')) { t.closest('details')?.removeAttribute('open'); return anonDialog(D, R); }
        if (!R || R.error) return;
        const id = t.closest('[data-sp8-id]'); if (id && !t.closest('[data-sp8-idbody]')) return idDialog(D, Number(id.dataset.sp8Id));
        const cm = t.closest('[data-sp8-como]'); if (cm) return comoDialog(D, R, cm.dataset.sp8Como);
        if (t.closest('[data-sp8-ageonly]')) { draft.ageOnly = !draft.ageOnly; return reload(); }
        if (t.closest('[data-sp8-unfilter]')) { draft.heir = 0; return reload(); }
        const rn = t.closest('[data-sp8-renew]'); if (rn) return renew(D, R, [rn.dataset.sp8Renew]);
        if (t.closest('[data-sp8-renew-all]')) { const Ag = ages(D, piecesOf(D, R)); return renew(D, R, [...Ag.old, ...Ag.soon].map(x => x.key)); }
        const rt = t.closest('[data-sp8-rtab]'); if (rt) {
            draft.rtab = rt.dataset.sp8Rtab; const w = rt.closest('.sp8-rwrap');
            w.querySelectorAll('[data-sp8-rtab]').forEach(b => { const on = b === rt; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            w.querySelectorAll('[data-sp8-rpane]').forEach(p => { p.hidden = p.dataset.sp8Rpane !== draft.rtab; }); return;
        }
        if (t.closest('[data-sp8-rprint]')) return readyPrint(D, R, piecesOf(D, R));
        if (t.closest('[data-sp8-layout="ready"]')) return readyLayout(D, R, piecesOf(D, R));
    });
    P8.idDialog = (D, pid) => idDialog(D, pid); P8.comoDialog = comoDialog; P8.anonDialog = anonDialog; P8.readyOf = readyOf; // (essais)
})();
