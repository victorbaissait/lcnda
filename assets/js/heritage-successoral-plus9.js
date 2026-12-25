/* LCNDA — ⚖️ Successoral, la suite (plus9) — maquette docs/design/succession-suite.html (22 idées), rangées dans les onglets existants :
 *  🖨 Pour le notaire : « 📎 Documents de plus » — 📜 attestation des héritiers pour la banque · 🇪🇺 certificat successoral européen
 *     (pièces, brouillon) · 🔎 attestation de recherches infructueuses · 🗂 bordereau de pièces numéroté · 🧾 rapport de fin de mission ;
 *     🔔 parts changées depuis la remise (📌 figer la version remise)
 *  👥 Héritiers : 🧪 contrôles des dates · 🔁 déjà rencontré dans un ancien dossier · 🧩 reprendre une branche déjà prouvée ·
 *     🌳 qui sort, qui entre · 📈 combien d'héritiers attendre ; sur la ligne d'un « 🔎 Introuvable » : 🔎 attestation, 🕵️ enquête
 *  ⚖️ Droit et parts : 📥 lire l'acte de notoriété (sur l'ordinateur) et préremplir la comparaison qui existe déjà
 *  🧮 Succession → ✍️ Options : 🕰 prescription de l'option (10 ans, art. 780)
 *  ✉️ Héritiers contactés : ⏳ délai de rétractation (14 jours) · 🏠 un seul courrier par foyer ; ✉️ les lettres : 🙊 rien de révélé
 *  📞 Échanges : 📞 fiche d'appel préparée · 🗂 Suivi : ⚠️ les héritiers très âgés d'abord · 🕓 Journal : 🗓 frise du dossier
 *  🧭 Aides : 🕯 démarches après un décès (aussi dans ⋯ de la page des dossiers) · 👪 expliquer la succession à la famille
 * Calculs sans écran : heritage-successoral-plus9-core.js ; serveur : lib/successoral_plus9.php ; essai : tests/test-succ-suite.js.
 * Rien en mode consultation, chez un invité ni en mode simple. Rien n'est envoyé en ligne (la lecture d'un acte se fait ici).
 * Chaque geste : « ↶ Annuler » ; jamais de question du navigateur.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, C = () => window.LCNDA_SUCC_P9, K = () => window.LCNDA_SUCC_CORE, P4 = () => window.LCNDA_SUCC_P4, P8 = () => window.LCNDA_SUCC_P8;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SP = ext.succPlus2 = ext.succPlus2 || {};
    const P9 = ext.succPlus9 = ext.succPlus9 || {};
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
    const ro = D => !!(D?.archived || D?.state === 'archive');
    const shut = D => ro(D) || D?.state === 'clos';
    const nameOf = (D, id) => H().nameOf(D, id);
    const heirs = R => (R?.rows || []).filter(r => ['heir', 'parent', 'spouse'].includes(r.role) && r.share !== '0');
    const out = (href, label) => `<a class="sp9-out" href="${esc(href)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`;
    const p9 = D => D?.p9 || {};
    const piecesOf = (D, R) => K().pieces(R, D.graph, {acts: D.acts || {}, states: Object.fromEntries(Object.entries(D.pieces || {}).filter(([, p]) => p.state).map(([k, p]) => [k, p.state])), asked: D.asked || {}});
    const draft = {ov: null, famAmounts: 'none', famTotal: '', resNeg: 'all', bordAll: 'have', missionTime: 'show', bankAddr: 'write', oldMode: 'top', expWide: 'wide', stepsMem: {}, notoRows: null}; // en mémoire seulement
    /** les choix : des boîtes radio empilées, « ✓ avantage · ✗ inconvénient » */
    const radios = (name, opts, val) => `<div class="sp9-radios" role="radiogroup">${opts.map(([v, l, pro, con]) => `<label class="${String(v) === String(val) ? 'is-on' : ''}"><input type="radio" name="${esc(name)}" value="${esc(v)}" data-sp9-radio="${esc(name)}"${String(v) === String(val) ? ' checked' : ''}><span><b>${esc(i18n(l))}</b>${pro || con ? `<small class="sp9-pc">${pro ? `✓ ${esc(i18n(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(i18n(con))}` : ''}</small>` : ''}</span></label>`).join('')}</div>`;
    const adv = inner => `<details class="sp9-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>${inner}</details>`;
    const pc = (pro, con) => `<p class="sp9-pcl"><span>✓ ${esc(i18n(pro))}</span> <span>✗ ${esc(i18n(con))}</span></p>`;
    const box = (k, title, inner, {open = false, sum = '', cls = ''} = {}) => `<details class="succ-box sp9-box${cls ? ' ' + cls : ''}" data-sp9-box="${k}"${open ? ' open' : ''}><summary class="sp9-sum"><b>${esc(title)}</b>${sum ? ` <span class="sp9-sumx">${sum}</span>` : ''}</summary><div class="sp9-in">${inner}</div></details>`;
    const layoutBtn = k => (ext.layoutKit?.openEditor ? `<button type="button" class="button small secondary" data-sp9-layout="${k}">${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>` : '');
    const printHtml = (D, title, html, key = 'succ-p9') => {
        UI().openPrintDialog({title, key, paper: 'A4', photos: false, html: `<section data-k-page style="font:11pt/1.5 Georgia,serif">${html}</section>`});
        if (D?.id) post({op: 'journal', case_id: D.id, kind: 'pdf', text: i18n('Imprimé : {t}', {t: title}).slice(0, 300)}).catch(() => {});
    };
    /** une partie de la clé « p9 » ; ↶ remet la valeur d'avant */
    async function setP9(D, part, value, msg) {
        let r; try { r = await post({op: 'p9_set', case_id: D.id, part, value}); } catch (e) { toast(e.message, 'error'); return null; }
        A().undoToast(msg, {undo: async () => { await post({op: 'p9_set', case_id: D.id, part, value: r.prev ?? null, undo: 1}); reload(); }});
        reload(); return r;
    }
    const dlRow = (D, due, label) => ({op: 'deadline_save', case_id: D.id, due, label: String(label).slice(0, 300), kind: 'autre'});
    async function addDeadline(D, due, label) {
        let r; try { r = await post(dlRow(D, due, label)); } catch (e) { return toast(e.message, 'error'); }
        A().undoToast(i18n('Échéance ajoutée : {d}', {d: fmtDate(due)}), {undo: async () => { await post({op: 'deadline_delete', case_id: D.id, id: r.id}); reload(); }});
        reload();
    }

    /* ═════ 📐 L'atelier de mise en page (ext.layoutKit) — comme heritage-successoral-plus8.js ═════ */
    const svgToPng = svg => new Promise((ok, ko) => {
        const img = new Image(), url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
        img.onload = () => { try { const w = img.naturalWidth || 800, h = img.naturalHeight || 300, k = 2, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); } catch (e) { ko(e); } };
        img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('svg')); }; img.src = url;
    });
    async function toLayout(title, paras, {svg = ''} = {}) {
        const Kit = ext.layoutKit; if (!Kit?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (Kit.THEMES || [])[0], doc = Kit.themeDoc(th, ''); const master = doc.pages?.[0]?.master || 'A'; doc.title = title; doc.pages = [];
            Kit.baseStyles({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
            const first = {id: Kit.nid('p'), master, items: []}; doc.pages.push(first);
            if (svg) {
                const vb = (svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) || []).slice(1).map(Number), [vw, vh] = vb.length ? vb : [800, 300];
                const src = await svgToPng(svg.replace(/\swidth="100%"/, ` width="${vw}" height="${vh}"`).replace(/\sstyle="[^"]*"/, '')), b = Kit.box(doc, 0), h = Math.min(b.h * .45, b.w * vh / vw);
                first.items.push(Kit.shapeItem('frame', {x: b.x, y: b.y, w: b.w, h, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: title}));
                first.flowTop = b.y + h + 6;
            }
            document.querySelectorAll('dialog[open]').forEach(x => x.close());
            Kit.flow(doc, paras.map(p => ({...p, html: p.html ?? esc(p.text)})), {first}); delete first.flowTop;
            await Kit.openEditor({id: 0, name: String(title).slice(0, 160), doc});
            toast(i18n('Posé dans un nouveau livre de l’atelier : vérifie, puis enregistre-le.'));
        } catch (e) { toast(e?.message || String(e), 'error'); }
    }
    const PL = (ps, text) => ({ps, text});

    /* ═════════════ 🖨 Pour le notaire : 📎 Documents de plus, 🔔 parts changées ═════════════ */
    function notaryAfter(body, D, R, P_) {
        if (body.querySelector('[data-sp9-docs]')) return;
        const st = p9(D).remise, names = Object.fromEntries(heirs(R).map(h => [h.id, h.name]));
        let band = '';
        if (st) {
            const df = C().remiseDiff(st, R, names, i18n);
            band = df.n ? `<div class="sp9-band is-warn" data-sp9-remise-band><p>🔔 <b>${esc(df.n === 1 ? i18n('1 part a changé depuis le {d}', {d: fmtDate(st.at)}) : i18n('{n} parts ont changé depuis le {d}', {n: df.n, d: fmtDate(st.at)}))}</b> ${esc(i18n('(la version remise au notaire)'))}</p><ul>${df.lines.map(l => `<li class="is-${l.kind}">${esc(l.text)}</li>`).join('')}</ul>
                ${shut(D) ? '' : `<div class="sp9-acts"><button type="button" class="button small" data-sp9-remise>📌 ${esc(i18n('Figer la nouvelle version'))}</button></div>`}</div>`
                : `<p class="sp9-ok" data-sp9-remise-band>🔔 ${esc(i18n('Version remise le {d} : aucune part n’a changé depuis.', {d: fmtDate(st.at)}))}</p>`;
        }
        const lost = heirs(R).filter(h => K().contactOf(D, h.id).state === 'introuvable');
        const btn = (k, label) => `<button type="button" class="button small secondary" data-sp9-doc="${k}">${esc(label)}</button>`;
        const el = document.createElement('div'); el.dataset.sp9Docs = '';
        el.innerHTML = `${band}${box('docs', i18n('📎 Documents de plus'), `<div class="sp9-acts">${btn('bank', i18n('📜 Attestation des héritiers pour la banque'))}${btn('cse', i18n('🇪🇺 Certificat successoral européen'))}${btn('bord', i18n('🗂 Bordereau de pièces'))}${btn('mission', i18n('🧾 Rapport de fin de mission'))}${btn('research', i18n('🔎 Attestation de recherches infructueuses'))}${shut(D) ? '' : `<button type="button" class="button small" data-sp9-remise>📌 ${esc(st ? i18n('Figer la nouvelle version') : i18n('Figer la version remise au notaire'))}</button>`}</div>
            <p class="ui-hint">${esc(i18n('Des documents à relire, remplis depuis le dossier. Rien n’est envoyé : tu imprimes ou tu enregistres en PDF.'))}${lost.length ? ' ' + esc(i18n('Introuvables : {n}.', {n: lost.map(h => h.name).join(', ')})) : ''}</p>`, {open: true})}`;
        body.prepend(el);
    }
    /* 📜 1. */
    function bankDialog(D, R) {
        const st = {bank: '', addr: draft.bankAddr};
        const M = () => { const m = C().bankModel(D, R, {t: i18n, bank: st.bank}); if (st.addr === 'blank') m.heirs.forEach(h => { h.addr = ''; }); return m; };
        const paint = d => { const m = M(); d.querySelector('[data-sp9-bank-text]').value = C().bankText(m, {t: i18n, date: fmtDate(today())}); d.querySelector('[data-sp9-bank-miss]').hidden = !(st.addr === 'write' && m.missing); };
        const m0 = M();
        ext.openDialog({eyebrow: '📜', title: i18n('Attestation des héritiers pour la banque (petites successions)'), wide: true, submitLabel: i18n('🖨 Imprimer ou PDF'),
            body: `<div class="sp9-dlg" data-sp9-bank>${pc('évite un acte de notoriété pour les petits montants', 'seulement en France, et le plafond peut changer')}
                <p>${esc(i18n('Plafond : {c}.', {c: m0.ceiling}))} ${out(C().LINKS.cmf312, i18n('Code monétaire et financier, art. L312-1-4'))} ${out(C().LINKS.spBank, i18n('service-public.gouv.fr'))}</p>
                <label class="sp9-field">${esc(i18n('Banque'))}<input data-sp9-bank-name maxlength="160" placeholder="${esc(i18n('ex. : la banque du défunt'))}"></label>
                <p class="sp9-warn" data-sp9-bank-miss hidden>⚠️ ${esc(i18n('Adresse inconnue pour {n} héritier(s) : la ligne reste à compléter à la main.', {n: m0.missing}))}</p>
                <h4>${esc(i18n('Pièces à joindre'))}</h4><ul class="sp9-ck">${m0.pieces.map(p => `<li>☐ ${esc(p)}</li>`).join('')}</ul>
                <label class="sp9-field">${esc(i18n('L’attestation (modifiable)'))}<textarea data-sp9-bank-text rows="14" maxlength="20000" data-i18n-off></textarea></label>
                ${adv(`<h4>${esc(i18n('Adresses des héritiers'))}</h4>${radios('sp9-bank-addr', [['write', 'Les écrire (conseillé)', 'la banque les demande', 'une adresse fausse se voit'], ['blank', 'Les laisser en blanc', 'chacun écrit la sienne', 'plus long à remplir']], st.addr)}`)}
                <p class="ui-hint">${esc(i18n('Un modèle à relire : vérifie le plafond et les conditions sur la page officielle avant de le faire signer.'))}</p></div>`,
            onOpen: d => {
                paint(d);
                d.querySelector('[data-sp9-bank-name]').addEventListener('input', e => { st.bank = e.target.value; paint(d); });
                d.addEventListener('change', e => { if (e.target.matches('[data-sp9-radio="sp9-bank-addr"]')) { st.addr = draft.bankAddr = e.target.value; markRadios(d); paint(d); } });
            },
            onSubmit: f => { printHtml(D, i18n('Attestation des héritiers — {n}', {n: D.number}), `<div style="white-space:pre-wrap">${esc(f.querySelector('[data-sp9-bank-text]').value)}</div>`, 'succ-p9-bank'); return true; }});
    }
    const markRadios = d => d.querySelectorAll('.sp9-radios label').forEach(l => l.classList.toggle('is-on', !!l.querySelector('input')?.checked));
    /* 🇪🇺 2. */
    function cseDialog(D, R) {
        const M = C().cseModel(D, R, {t: i18n, droit: D.options?.droit || {}});
        const html = `<h1 style="font-size:15pt">${esc(i18n('Certificat successoral européen — brouillon'))}</h1><p>${esc(i18n('Dossier {n}. Brouillon à remettre au notaire : c’est lui qui délivre le certificat.', {n: D.number}))}</p>
            <table style="border-collapse:collapse;width:100%" border="1" cellpadding="5"><tbody>${M.sections.map(s => `<tr><th style="text-align:left;width:34%">${esc(s.label)}</th><td>${esc(s.value)}</td></tr>`).join('')}</tbody></table>
            <h2 style="font-size:12pt">${esc(i18n('Pièces à réunir'))}</h2><ul>${M.pieces.map(p => `<li>☐ ${esc(p)}</li>`).join('')}</ul>`;
        ext.openDialog({eyebrow: '🇪🇺', title: i18n('Certificat successoral européen : pièces et brouillon'), wide: true, submitLabel: i18n('🖨 Imprimer ou PDF'),
            body: `<div class="sp9-dlg" data-sp9-cse>${pc('dossiers transfrontaliers mieux préparés', 'un brouillon : c’est le notaire qui délivre le certificat')}
                ${M.abroad ? '' : UI().notice('info', i18n('Aucun lien avec l’étranger n’est noté dans ⚖️ Droit et parts (résidence, nationalité, biens) : le certificat ne sert peut-être pas ici.'))}
                <p>${out(C().LINKS.reg650, i18n('EUR-Lex : règlement (UE) 650/2012'))} ${out(C().LINKS.reg1329, i18n('EUR-Lex : les formulaires (règlement 1329/2014)'))}</p>
                <div class="sp9-paper">${html}</div></div>`,
            onSubmit: () => { printHtml(D, i18n('Certificat successoral européen — {n}', {n: D.number}), html, 'succ-p9-cse'); return true; }});
    }
    /* 🔎 3. */
    async function researchDialog(D, R, pid0 = 0) {
        const L = heirs(R); if (!L.length) return toast(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), 'error');
        const lost = L.filter(h => K().contactOf(D, h.id).state === 'introuvable');
        let pid = pid0 || lost[0]?.id || L[0].id, rows = [];
        const load = async () => { try { rows = (await get('p2_research', {case_id: D.id, person_id: pid})).rows || []; } catch (_) { rows = []; } };
        await load();
        const html = () => {
            const M = C().researchModel(D, pid, rows, {t: i18n, today: today(), negOnly: draft.resNeg === 'neg'});
            return `<h1 style="font-size:15pt">${esc(M.title)}</h1><p>${esc(M.lead)}</p>${M.born ? `<p>${esc(i18n('Né(e) : {b}', {b: M.born}))}</p>` : ''}
                ${M.rows.length ? `<table style="border-collapse:collapse;width:100%" border="1" cellpadding="4"><thead><tr><th>${esc(i18n('Date'))}</th><th>${esc(i18n('Service, commune, cote'))}</th><th>${esc(i18n('Recherche'))}</th><th>${esc(i18n('Réponse'))}</th></tr></thead><tbody>${M.rows.map(r => `<tr><td>${esc(fmtDate(r.date))}</td><td>${esc(r.where)}</td><td>${esc(r.what)}</td><td>${esc(r.result || '—')}</td></tr>`).join('')}</tbody></table>` : `<p><i>${esc(i18n('Aucune recherche notée pour l’instant (🕵️ Recherches, 📞 Échanges, fichier des décès).'))}</i></p>`}
                <p>${esc(i18n('Fait le {d}, pour servir et valoir ce que de droit.', {d: fmtDate(M.today)}))}</p><p style="font-size:9pt;color:#555">${esc(i18n('Ce document ne remplace pas une décision de justice (présomption ou déclaration d’absence).'))}</p>`;
        };
        ext.openDialog({eyebrow: '🔎', title: i18n('Attestation de recherches infructueuses'), wide: true, submitLabel: i18n('🖨 Imprimer ou PDF'),
            body: `<div class="sp9-dlg" data-sp9-research>${pc('prouve le sérieux des recherches', 'ne remplace pas une décision de justice (absence)')}
                <label class="sp9-field">${esc(i18n('Héritier'))}<select data-sp9-rpid>${L.map(h => `<option value="${h.id}"${h.id === pid ? ' selected' : ''}>${esc(h.name)}${lost.includes(h) ? ` — ${esc(i18n('🔎 Introuvable'))}` : ''}</option>`).join('')}</select></label>
                <div class="sp9-paper" data-sp9-rprev>${html()}</div>
                ${adv(radios('sp9-res-neg', [['all', 'Toutes les recherches (conseillé)', 'on voit tout ce qui a été tenté', 'plus long'], ['neg', 'Seulement celles sans résultat', 'plus court', 'moins complet']], draft.resNeg))}
                <p>${out(C().LINKS.civ112, i18n('Code civil, art. 112 (présomption d’absence)'))}</p></div>`,
            onOpen: d => {
                const paint = () => { d.querySelector('[data-sp9-rprev]').innerHTML = html(); };
                d.addEventListener('change', async e => {
                    if (e.target.matches('[data-sp9-rpid]')) { pid = Number(e.target.value); await load(); paint(); }
                    if (e.target.matches('[data-sp9-radio="sp9-res-neg"]')) { draft.resNeg = e.target.value; markRadios(d); paint(); }
                });
            },
            onSubmit: () => { printHtml(D, i18n('Attestation de recherches — {n}', {n: nameOf(D, pid)}), html(), 'succ-p9-research'); return true; }});
    }
    /* 🗂 4. */
    function bordDialog(D, R, P_) {
        const html = () => {
            const B = C().bordereau(D, P_, {only: draft.bordAll}), late = C().bordereauLate(p9(D).bord, C().bordereau(D, P_));
            const rows = B.rows.map(r => `<tr><td><b>${esc(r.ref)}</b></td><td>${esc(r.what)}${r.act ? ` <small>(${esc(r.act)})</small>` : ''}</td><td>${esc(r.issued ? fmtDate(r.issued) : '—')}</td>${draft.bordAll === 'all' ? `<td>${esc(i18n({have: 'reçue', asked: 'demandée', missing: 'à obtenir', na: '—'}[r.state] || r.state))}</td>` : ''}</tr>`).join('');
            const refs = heirs(R).map(h => `<li>${esc(h.name)} → ${esc(B.refsOf(h.id).join(', ') || '—')}</li>`).join('');
            return {late, html: `<h1 style="font-size:15pt">${esc(i18n('Bordereau de pièces'))} — ${esc(D.number)}</h1><p>${esc(i18n('Pièces remises le {d}. Même numérotation que le tableau de dévolution (P1, P2…).', {d: fmtDate(today())}))}</p>
                <table style="border-collapse:collapse;width:100%" border="1" cellpadding="4"><thead><tr><th>N°</th><th>${esc(i18n('Pièce'))}</th><th>${esc(i18n('Délivrée le'))}</th>${draft.bordAll === 'all' ? `<th>${esc(i18n('État'))}</th>` : ''}</tr></thead><tbody>${rows || `<tr><td colspan="4">${esc(i18n('Aucune pièce en main.'))}</td></tr>`}</tbody></table>
                <h2 style="font-size:12pt">${esc(i18n('Renvois : chaque héritier et ses pièces'))}</h2><ul>${refs}</ul>`};
        };
        const st = p9(D).bord;
        ext.openDialog({eyebrow: '🗂', title: i18n('Bordereau de pièces numéroté'), wide: true, submitLabel: i18n('🖨 Imprimer ou PDF'),
            body: `<div class="sp9-dlg" data-sp9-bord>${pc('le notaire retrouve chaque preuve tout de suite', 'à refaire si on ajoute une pièce après la remise')}
                <div data-sp9-bord-late></div><div class="sp9-paper" data-sp9-bprev></div>
                ${shut(D) ? '' : `<div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-bord-done>✓ ${esc(i18n('Noter comme remis aujourd’hui'))}</button></div>`}
                ${st ? `<p class="ui-hint">${esc(i18n('Dernier bordereau remis le {d} : {n} pièce(s).', {d: fmtDate(st.at), n: st.keys.length}))}</p>` : ''}
                ${adv(radios('sp9-bord-all', [['have', 'Les pièces en main (conseillé)', 'le bordereau de ce qui est remis', 'les pièces attendues n’y sont pas'], ['all', 'Toutes, avec leur état', 'on voit ce qui manque', 'ce n’est plus un bordereau de remise']], draft.bordAll))}</div>`,
            onOpen: d => {
                const paint = () => { const X = html(); d.querySelector('[data-sp9-bprev]').innerHTML = X.html; d.querySelector('[data-sp9-bord-late]').innerHTML = X.late.length ? `<p class="sp9-warn" data-sp9-bord-latep>⚠️ ${esc(i18n('{n} pièce(s) ajoutée(s) depuis le dernier bordereau : à refaire ({l}).', {n: X.late.length, l: X.late.map(r => r.ref).join(', ')}))}</p>` : ''; };
                paint();
                d.addEventListener('change', e => { if (e.target.matches('[data-sp9-radio="sp9-bord-all"]')) { draft.bordAll = e.target.value; markRadios(d); paint(); } });
                d.querySelector('[data-sp9-bord-done]')?.addEventListener('click', () => { d.close(); setP9(D, 'bord', {at: today(), keys: C().bordereau(D, P_).rows.map(r => r.key)}, i18n('Bordereau noté comme remis')); });
            },
            onSubmit: () => { printHtml(D, i18n('Bordereau de pièces — {n}', {n: D.number}), html().html, 'succ-p9-bord'); return true; }});
    }
    /* 🧾 6. */
    async function missionDialog(D, R, P_) {
        const research = {};
        for (const h of heirs(R).filter(x => K().contactOf(D, x.id).state === 'introuvable').slice(0, 20)) { try { research[h.id] = (await get('p2_research', {case_id: D.id, person_id: h.id})).rows || []; } catch (_) {} }
        const html = () => {
            const M = C().missionModel(D, R, P_, {t: i18n, research, today: today()});
            return `<h1 style="font-size:15pt">${esc(M.title)} — ${esc(M.number)}</h1><p>${esc(i18n('Le {d}', {d: fmtDate(M.today)}))}</p>
                <h2 style="font-size:12pt">${esc(i18n('La question'))}</h2><p>${esc(M.question)}</p>
                <h2 style="font-size:12pt">${esc(i18n('Les héritiers trouvés'))}</h2>${window.LCNDA_SUCC_CORE.confirmBlock(R)}<ul>${M.heirs.map(h => `<li>${esc(h.name)} — ${esc(h.kin)} · ${esc(h.share)}${h.lost ? ` · ${esc(i18n('introuvable à ce jour'))}` : ''}</li>`).join('') || `<li>—</li>`}</ul>
                <h2 style="font-size:12pt">${esc(i18n('Les pièces'))}</h2><p>${esc(i18n('{a} pièce(s) en main sur {b}.', {a: M.pieces.have, b: M.pieces.total}))}</p>
                <h2 style="font-size:12pt">${esc(i18n('Les recherches sans résultat'))}</h2>${M.neg.length ? `<ul>${M.neg.map(r => `<li>${esc(fmtDate(r.date))} · ${esc(r.who)} · ${esc(r.where)} — ${esc(r.result || r.what)}</li>`).join('')}</ul>` : `<p>—</p>`}
                ${draft.missionTime === 'show' ? `<h2 style="font-size:12pt">${esc(i18n('Le temps passé'))}</h2><p>${esc(M.time)}</p>` : ''}
                <p style="font-size:9pt;color:#555">${esc(i18n('Parts indicatives, à faire vérifier par le notaire.'))}</p>`;
        };
        ext.openDialog({eyebrow: '🧾', title: i18n('Rapport de fin de mission'), wide: true, submitLabel: i18n('🖨 Imprimer ou PDF'),
            body: `<div class="sp9-dlg" data-sp9-mission>${pc('un dossier qui se clôt proprement', 'un document de plus à relire')}<div class="sp9-paper" data-sp9-mprev>${html()}</div>
                ${adv(`<h4>${esc(i18n('Le temps passé'))}</h4>${radios('sp9-mission-time', [['show', 'Le montrer (conseillé)', 'le client voit le travail fait', 'un chiffre à expliquer'], ['hide', 'Ne pas le montrer', 'plus court', 'le travail se voit moins']], draft.missionTime)}`)}</div>`,
            onOpen: d => d.addEventListener('change', e => { if (e.target.matches('[data-sp9-radio="sp9-mission-time"]')) { draft.missionTime = e.target.value; markRadios(d); d.querySelector('[data-sp9-mprev]').innerHTML = html(); } }),
            onSubmit: () => { printHtml(D, i18n('Rapport de fin de mission — {n}', {n: D.number}), html(), 'succ-p9-mission'); return true; }});
    }
    function remiseFreeze(D, R) {
        const names = Object.fromEntries(heirs(R).map(h => [h.id, h.name]));
        if (!heirs(R).length) return toast(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), 'error');
        return setP9(D, 'remise', {at: today(), ...C().remiseOf(R, names)}, i18n('Version remise au notaire figée le {d}', {d: fmtDate(today())}));
    }

    /* ═════════════ 👥 Héritiers ═════════════ */
    function heirsAfter(body, D, R, P_) {
        if (body.querySelector('[data-sp9-heirs]')) return;
        const wrap = document.createElement('div'); wrap.dataset.sp9Heirs = '';
        // 🧪 10. les contrôles de dates
        const ok = p9(D).dates_ok || {}, alerts = C().dateChecks(D, R, {t: i18n}).filter(a => !ok[a.key]);
        let html = alerts.length ? `<div class="sp9-band is-${alerts.some(a => a.kind === 'bad') ? 'bad' : 'warn'}" data-sp9-dates><p>🧪 <b>${esc(i18n('Contrôles des dates : {n} point(s) à étudier avant de se fier au calcul', {n: alerts.length}))}</b></p>
            <ul>${alerts.map(a => `<li data-sp9-alert="${esc(a.key)}">${esc(a.text)} ${out(a.link, a.art)} ${shut(D) ? '' : `<button type="button" class="link-button" data-sp9-alert-ok="${esc(a.key)}">✓ ${esc(i18n('C’est vérifié'))}</button>`}</li>`).join('')}</ul></div>` : '';
        // 🌳 22. qui sort, qui entre
        const ovLast = draft.ov && draft.ov.caseId === D.id ? draft.ov : null;
        const ovList = Object.entries(D.overrides || {}).filter(([, o]) => ['renonce', 'dead_before', 'dead_after', 'indigne'].includes(o?.status)).map(([id, o]) => ({pid: Number(id), status: o.status, prev: ''}));
        const pick = ovLast && ['renonce', 'dead_before', 'dead_after', 'indigne'].includes(ovLast.status) ? ovLast : ovList[0];
        if (pick && P4()?.simulate) {
            const ov0 = JSON.parse(JSON.stringify(D.overrides || {})); if (ov0[pick.pid]) ov0[pick.pid] = {...ov0[pick.pid], status: pick.prev || ''};
            const before = {...D, overrides: ov0};
            const S = P4().simulate(x => ext.successoral.compute(x), before, pick.pid, pick.status);
            const O = C().outIn(S, pick.pid, pick.status, {t: i18n});
            const verb = {renonce: 'renonce', dead_before: 'est mort avant le défunt', dead_after: 'est mort après le défunt', indigne: 'est indigne'}[pick.status];
            html += box('outin', i18n('🌳 Qui sort, qui entre'), `<p data-sp9-outin-head><b>${esc(i18n('Quand {n} {v} :', {n: nameOf(D, pick.pid), v: i18n(verb)}))}</b> ${esc(O.law.text)} — ${out(O.law.url, i18n('Code civil, {a}', {a: O.law.art}))}</p>
                ${ovList.length > 1 ? `<label class="sp9-field">${esc(i18n('Le cas'))}<select data-sp9-outin>${ovList.map(x => `<option value="${x.pid}"${x.pid === pick.pid ? ' selected' : ''}>${esc(nameOf(D, x.pid))}</option>`).join('')}</select></label>` : ''}
                <div class="sp9-svg" data-sp9-outin-svg>${C().outInSvg(D, pick.pid, O, {t: i18n})}</div>
                <p class="ui-hint">${esc(i18n('En rouge, qui sort ; en vert, qui entre à sa place ; en jaune, une part qui change. Seulement pour le cas qu’on vient de changer.'))}</p>
                <div class="sp9-acts">${layoutBtn('outin')}</div>`, {open: !!ovLast});
            P9._outin = {D, pid: pick.pid, O};
        }
        // 📈 12. combien d'héritiers attendre
        const E = C().expectHeirs(D, R, {wide: draft.expWide === 'wide'});
        const lineL = {p: i18n('côté paternel'), m: i18n('côté maternel'), '': i18n('dans la famille')};
        const gaps = E.branches.filter(b => b.gaps);
        html += box('expect', i18n('📈 Combien d’héritiers attendre ?'), `${pc('on sait où concentrer l’effort et chiffrer un devis', 'une estimation, jamais une certitude')}
            ${gaps.length ? `<ul class="sp9-exp">${gaps.map(b => `<li><b>${esc(lineL[b.line])}</b> : ${esc(i18n('encore {a} à {b} héritiers probables', {a: b.low, b: b.high}))} <small class="muted">${esc(i18n('({g} génération(s) manquante(s) ; {k} héritier(s) déjà connu(s))', {g: b.gaps, k: b.known}))}</small></li>`).join('')}</ul>`
                : `<p>${esc(i18n('Aucune génération manquante repérée : pas d’autre héritier attendu d’après la base.'))}</p>`}
            <p class="ui-hint">${esc(i18n('D’après la taille moyenne des fratries déjà connues ({m} enfants, {f} familles) et les générations qui manquent.', {m: String(E.fratrie).replace('.', ','), f: E.families}))}</p>
            ${adv(radios('sp9-exp-wide', [['wide', 'Une fourchette large (conseillé)', 'moins de surprises', 'une fourchette plus vague'], ['tight', 'Une fourchette serrée', 'un chiffre plus net', 'se trompe plus souvent']], draft.expWide))}`, {sum: gaps.length ? badge(i18n('{a} à {b}', {a: E.total.low, b: E.total.high}), 'yellow') : ''});
        // 🧩 14. reprendre une branche (le choix de l'héritier)
        if (!shut(D)) html += box('branch', i18n('🧩 Reprendre une branche déjà prouvée'), `${pc('des semaines gagnées sur une famille déjà connue', 'les pièces trop anciennes restent à redemander')}
            <div class="sp9-row"><label class="sp9-field">${esc(i18n('Héritier'))}<select data-sp9-branch-pid>${heirs(R).map(h => `<option value="${h.id}">${esc(h.name)}</option>`).join('')}</select></label><button type="button" class="button small" data-sp9-branch-find>🔍 ${esc(i18n('Chercher dans les autres dossiers'))}</button></div>
            <p class="ui-hint">${esc(i18n('Les pièces en main d’un autre dossier, pour les mêmes actes, sont recopiées ici avec leur date de délivrance : ⏳ dit lesquelles redemander.'))}</p>`);
        wrap.innerHTML = html + '<div data-sp9-seen></div>';
        body.prepend(wrap);
        // 🔎 3. et 🕵️ 15. sur la ligne d'un introuvable
        body.querySelectorAll('tr[data-succ-pid][data-succ-cstate="introuvable"]').forEach(tr => {
            const td = tr.firstElementChild, pid = Number(tr.dataset.succPid); if (!td || td.querySelector('.sp9-lost')) return;
            const e = p9(D).enq?.[pid] || p9(D).enq?.[String(pid)];
            td.insertAdjacentHTML('beforeend', `<div class="sp9-lost"><button type="button" class="link-button" data-sp9-research="${pid}">🔎 ${esc(i18n('Attestation'))}</button>${shut(D) ? '' : ` <button type="button" class="link-button" data-sp9-enq="${pid}">🕵️ ${esc(e ? i18n('L’enquête') : i18n('Ouvrir une enquête'))}</button>`}</div>`);
        });
        // 🔁 13. déjà rencontré (lu après coup : le dossier s'affiche sans attendre)
        get('p9_seen', {case_id: D.id}).then(r => {
            const items = r?.items || [], el = wrap.querySelector('[data-sp9-seen]'); if (!items.length || !el?.isConnected) return;
            el.innerHTML = `<div class="sp9-band is-info" data-sp9-seenband><p>🔁 <b>${esc(i18n('Déjà rencontré dans un ancien dossier'))}</b></p><ul>${items.map(x => `<li>${esc(x.proved ? i18n('{n} : déjà prouvé(e) dans le dossier {d} ({y})', {n: x.name, d: x.title || x.number, y: x.year}) : i18n('{n} : déjà dans le dossier {d} ({y})', {n: x.name, d: x.title || x.number, y: x.year}))}
                <button type="button" class="table-link" data-succ-open="${x.case_id}">${esc(i18n('Ouvrir'))}</button>${x.proved && !shut(D) ? ` <button type="button" class="link-button" data-sp9-branch="${x.person_id}" data-sp9-from="${x.case_id}">🧩 ${esc(i18n('Reprendre la branche'))}</button>` : ''}</li>`).join('')}</ul>
                <p class="ui-hint">${esc(i18n('Les dossiers clos ou archivés. Un dossier archivé dans un fichier et retiré : rouvre d’abord son archive (.lcnda-succ.zip).'))}</p></div>`;
        }).catch(() => {});
    }
    /* 🧩 14. la fenêtre : un autre dossier, ses pièces, leur date */
    async function branchDialog(D, R, P_, pid, from = 0) {
        const keys = P_?.perHeir?.[pid] || []; if (!keys.length) return toast(i18n('Pas de pièce à prouver pour cet héritier.'), 'error');
        let r; try { r = await get('p9_branch_src', {case_id: D.id, keys: keys.join('|')}); } catch (e) { return toast(e.message, 'error'); }
        const items = (r.items || []).filter(x => !from || x.case_id === Number(from));
        const have = new Set(Object.entries(D.pieces || {}).filter(([, p]) => p.state === 'have').map(([k]) => k));
        const what = Object.fromEntries((P_.list || []).map(p => [p.key, p.what]));
        const lim = Number(SP.cfg?.()?.piece_age) || 3;
        const ageTxt = on => { if (!on) return `<span class="sp9-warn">${esc(i18n('date de délivrance non notée'))}</span>`; const old = P8()?.addMonths && P8().addMonths(on, lim) < today(); return `${esc(i18n('délivrée le {d}', {d: fmtDate(on)}))}${old ? ` · <b class="sp9-bad">⏳ ${esc(i18n('trop ancienne : à redemander'))}</b>` : ''}`; };
        if (!items.length) return toast(i18n('Aucun autre dossier n’a ces pièces en main.'), 'info');
        let sel = items[0].case_id;
        const list = () => { const it = items.find(x => x.case_id === sel); return `<ul class="sp9-ck">${it.keys.map(k => `<li>${have.has(k.key) ? '✓' : '＋'} ${esc(what[k.key] || k.key)} — ${ageTxt(k.issued_on)}${have.has(k.key) ? ` <small class="muted">${esc(i18n('déjà en main ici'))}</small>` : ''}</li>`).join('')}</ul>`; };
        ext.openDialog({eyebrow: '🧩', title: i18n('Reprendre la branche de {n}', {n: nameOf(D, pid)}), wide: true, submitLabel: i18n('🧩 Reprendre les pièces'),
            body: `<div class="sp9-dlg" data-sp9-branchdlg>${radios('sp9-branch-from', items.map(x => [x.case_id, `${x.title || x.number} (${x.year})`, i18n('{n} pièce(s)', {n: x.keys.length}), x.state === 'archive' ? 'dossier archivé' : '']), sel)}
                <div data-sp9-branch-list>${list()}</div><p class="ui-hint">${esc(i18n('La filiation est déjà commune (les fiches de la base). Ici, seules les pièces sont reprises, avec leur date de délivrance ; une pièce déjà en main ici ne change pas.'))}</p></div>`,
            onOpen: d => d.addEventListener('change', e => { if (e.target.matches('[data-sp9-radio="sp9-branch-from"]')) { sel = Number(e.target.value); markRadios(d); d.querySelector('[data-sp9-branch-list]').innerHTML = list(); } }),
            onSubmit: async () => {
                const it = items.find(x => x.case_id === sel);
                let res; try { res = await post({op: 'p9_branch_copy', case_id: D.id, from: sel, keys: it.keys.map(k => k.key)}); } catch (e) { toast(e.message, 'error'); return false; }
                A().undoToast(i18n('{n} pièce(s) reprise(s) du dossier {d}', {n: res.copied, d: it.number}), {undo: async () => { await post({op: 'p9_branch_undo', case_id: D.id, prev: res.prev}); reload(); }});
                reload(); return true;
            }});
    }
    /* 🕵️ 15. une enquête préparée pour un introuvable */
    async function enqDialog(D, R, pid) {
        const linked = p9(D).enq?.[pid] || p9(D).enq?.[String(pid)];
        const goEnq = id => { const S = A().state; S.enquetesTab = 'enquetes'; S.currentInvestigationId = Number(id); S.investigationFolderId = 0; A().persistUiState?.(); A().setModule('enquetes'); };
        const name = nameOf(D, pid), p = D.graph?.persons?.[pid] || {};
        if (linked) {
            return ext.openDialog({eyebrow: '🕵️', title: i18n('L’enquête pour {n}', {n: name}), submitLabel: i18n('Ouvrir l’enquête'),
                body: `<div class="sp9-dlg" data-sp9-enqlinked><p>${esc(i18n('Une enquête est déjà reliée à cet héritier.'))}</p><div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-battue="${pid}">🎯 ${esc(i18n('Préparer une Battue'))}</button></div></div>`,
                onOpen: d => d.querySelector('[data-sp9-battue]').addEventListener('click', () => { d.close(); battue(pid, name); }),
                onSubmit: () => { goEnq(linked); return true; }});
        }
        let rows = []; try { rows = (await get('p2_research', {case_id: D.id, person_id: pid})).rows || []; } catch (_) {}
        const c = K().contactOf(D, pid), addr = (D.addresses?.[pid]?.lines || []).join(', ');
        const known = [p.birth?.date || p.birth?.year ? i18n('Né(e) : {d}{p}', {d: p.birth?.date || p.birth?.year, p: p.birth?.place ? ', ' + p.birth.place : ''}) : '', addr ? i18n('Dernière adresse connue : {a}', {a: addr}) : '',
            c.at ? i18n('Noté introuvable le {d}', {d: fmtDate(c.at)}) : '', ...rows.slice(0, 8).map(r => `${fmtDate(r.date)} · ${r.where} — ${r.result || r.what}`)].filter(Boolean).join('\n');
        const LEADS = ['Acte de naissance : mentions en marge (mariage, décès)', 'Fichier des décès (INSEE)', 'Listes électorales de la dernière commune connue', 'Voisins, mairie de la dernière adresse', 'Registres matricules (hommes)', 'Archives notariales (successions de ses parents)'];
        ext.openDialog({eyebrow: '🕵️', title: i18n('Ouvrir une enquête pour {n}', {n: name}), wide: true, submitLabel: i18n('Créer l’enquête'),
            body: `<div class="sp9-dlg" data-sp9-enqdlg>${pc('toute la boîte à outils de recherche, sans ressaisie', 'une enquête de plus à suivre')}
                <label class="sp9-field">${esc(i18n('Titre'))}<input name="title" maxlength="300" value="${esc(i18n('Retrouver {n} (dossier {d})', {n: name, d: D.number}))}"></label>
                <label class="sp9-field">${esc(i18n('La question'))}<textarea name="question" rows="2" maxlength="2000">${esc(i18n('Où vit aujourd’hui {n} ? Est-il ou elle encore en vie ?', {n: name}))}</textarea></label>
                <label class="sp9-field">${esc(i18n('Dernières traces connues'))}<textarea name="known" rows="6" maxlength="8000" data-i18n-off>${esc(known)}</textarea></label>
                <h4>${esc(i18n('Pistes'))}</h4>${LEADS.map((l, i) => `<label class="checkbox-line"><input type="checkbox" name="lead" value="${i}" checked> ${esc(i18n(l))}</label>`).join('')}
                <p class="ui-hint">${esc(i18n('L’app ne cherche rien en ligne sur une personne vivante : les pistes sont pour toi.'))}</p></div>`,
            onSubmit: async f => {
                const q = n => f.querySelector(`[name=${n}]`).value;
                const body = {person_id: pid, title: q('title').trim() || name, question: q('question'), known_facts: q('known'), documents: '', status: 'open'};
                let id; try { const r = await A().api('save_investigation', {}, {method: 'POST', body}); id = Number((r.result || r).id); } catch (e) { toast(e.message, 'error'); return false; }
                for (const cb of f.querySelectorAll('[name=lead]:checked')) { try { await A().api('add_investigation_item', {}, {method: 'POST', body: {investigation_id: id, kind: 'lead', title: i18n(LEADS[Number(cb.value)]), status: 'to_explore', url: ''}}); } catch (_) {} }
                const prev = {...(p9(D).enq || {})};
                try { await post({op: 'p9_set', case_id: D.id, part: 'enq', value: {...prev, [pid]: id}}); } catch (_) {}
                A().undoToast(i18n('Enquête créée et reliée au dossier'), {undo: async () => { await A().api('delete_investigation', {}, {method: 'POST', body: {id}}); await post({op: 'p9_set', case_id: D.id, part: 'enq', value: Object.keys(prev).length ? prev : null, undo: 1}); reload(); }});
                reload(); return true;
            }});
    }
    const battue = (pid, name) => { if (A().openBattueDialog) A().openBattueDialog(null, [{person_id: pid, person_name: name, role: 'primary'}]); else toast(i18n('La Battue n’est pas disponible ici.'), 'error'); };

    /* ═════════════ ⚖️ Droit et parts : 📥 lire l'acte de notoriété ═════════════ */
    const notoFilled = new Set();
    function droitAfter(body, D) {
        const sec = body.querySelector('[data-bloc-key="notoriete"]'); if (!sec || sec.querySelector('[data-sp9-noto]')) return;
        const v = p9(D).noto;
        sec.querySelector('h3')?.insertAdjacentHTML('afterend', `<div class="sp9-acts" data-sp9-noto>${shut(D) ? '' : `<button type="button" class="button small" data-sp9-noto-open>📥 ${esc(i18n('Préremplir depuis l’acte (lu sur l’ordinateur)'))}</button>`}${v ? `<small class="muted">${esc(i18n('{n} ligne(s) validée(s) le {d}', {n: v.lines.length, d: fmtDate(v.at)}))}</small>` : ''}</div>`);
        const ta = sec.querySelector('[data-sd-noto]');
        if (v && ta && !ta.value.trim() && !notoFilled.has(D.id)) { notoFilled.add(D.id); ta.value = C().notoText(v.lines); ta.dispatchEvent(new Event('change', {bubbles: true})); }
    }
    function notoDialog(D, R) {
        let rows = null;
        const table = () => (rows ? (rows.length ? `<div class="succ-scroll"><table class="succ-table sp9-noto-t"><thead><tr><th>✓</th><th>${esc(i18n('Héritier lu'))}</th><th>${esc(i18n('Part lue'))}</th></tr></thead><tbody>${rows.map((x, i) => `<tr><td><input type="checkbox" data-sp9-nk="${i}" checked aria-label="${esc(i18n('Garder cette ligne'))}"></td><td><input data-sp9-nn="${i}" value="${esc(x.name)}" maxlength="160"></td><td><input data-sp9-ns="${i}" value="${esc(x.share)}" maxlength="20" size="7"></td></tr>`).join('')}</tbody></table></div>`
            : `<p class="sp9-warn">${esc(i18n('Aucune ligne « nom + part » trouvée : corrige le texte ou tape les lignes dans la comparaison.'))}</p>`) : '');
        ext.openDialog({eyebrow: '📥', title: i18n('Préremplir les héritiers depuis l’acte de notoriété'), wide: true, submitLabel: i18n('✓ Valider les lignes cochées'),
            body: `<div class="sp9-dlg" data-sp9-notodlg>${pc('moins de saisie', 'la lecture se trompe parfois : chaque ligne est à valider')}
                <p><label class="button small secondary sp9-file">📁 ${esc(i18n('Choisir une image de l’acte (reste sur l’ordinateur)'))}<input type="file" accept="image/*" data-sp9-noto-file hidden></label> <span data-sp9-noto-busy class="muted"></span></p>
                <label class="sp9-field">${esc(i18n('Ou colle le texte de l’acte'))}<textarea data-sp9-noto-text rows="6" maxlength="40000" data-i18n-off></textarea></label>
                <div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-noto-parse>🔎 ${esc(i18n('Proposer les héritiers'))}</button></div>
                <div data-sp9-noto-rows></div><p class="ui-hint">${esc(i18n('La lecture se fait dans l’app (Tesseract) : rien n’est envoyé. Les lignes validées vont dans « 📄 Comparer avec l’acte de notoriété ».'))}</p></div>`,
            onOpen: d => {
                const paint = () => { rows = C().notoLines(d.querySelector('[data-sp9-noto-text]').value); d.querySelector('[data-sp9-noto-rows]').innerHTML = table(); };
                d.querySelector('[data-sp9-noto-parse]').addEventListener('click', paint);
                d.querySelector('[data-sp9-noto-file]').addEventListener('change', async e => {
                    const f = e.target.files?.[0]; if (!f) return; const busy = d.querySelector('[data-sp9-noto-busy]'); busy.textContent = i18n('Lecture…');
                    const url = URL.createObjectURL(f);
                    try { const T = await (ext.succOcr ? Promise.resolve(ext.succOcr) : A().loadOcrEngine()); const res = await T.recognize(url, 'fra'); d.querySelector('[data-sp9-noto-text]').value = String(res?.data?.text || ''); busy.textContent = ''; paint(); }
                    catch (err) { busy.textContent = ''; toast(i18n('La lecture automatique n’a pas marché : {err}', {err: err?.message || err}), 'error'); }
                    finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
                });
            },
            onSubmit: async f => {
                if (!rows) { toast(i18n('Propose d’abord les héritiers.'), 'error'); return false; }
                const lines = rows.map((x, i) => ({keep: f.querySelector(`[data-sp9-nk="${i}"]`)?.checked, name: f.querySelector(`[data-sp9-nn="${i}"]`)?.value.trim(), share: f.querySelector(`[data-sp9-ns="${i}"]`)?.value.trim()})).filter(x => x.keep && x.name && x.share).map(({name, share}) => ({name, share}));
                if (!lines.length) { toast(i18n('Coche au moins une ligne.'), 'error'); return false; }
                const r = await setP9(D, 'noto', {lines}, i18n('{n} ligne(s) de l’acte validée(s)', {n: lines.length})); if (!r) return false;
                notoFilled.delete(D.id);
                const ta = document.querySelector('[data-sd-noto]'); if (ta) { ta.value = C().notoText(lines); ta.dispatchEvent(new Event('change', {bubbles: true})); notoFilled.add(D.id); }
                return true;
            }});
    }

    /* ═════════════ 🧮 Succession → ✍️ Options : 🕰 prescription (10 ans) ═════════════ */
    function succ4After(body, D, R) {
        if (ext.succPlus4?.tool?.() !== 'option' || body.querySelector('[data-sp9-presc]')) return;
        const L = C().prescription(D, R, {today: today()});
        const st = {done: ['green', 'option faite'], past: ['red', 'délai passé'], soon: ['yellow', 'moins d’un an'], ok: ['grey', ''], nodate: ['grey', 'date du décès inconnue']};
        const li = x => `<li class="sp3-card"><div class="sp3-line"><b>${esc(x.name)}</b> ${x.state === 'nodate' ? badge(i18n('date du décès inconnue'), 'grey') : `${badge(i18n('jusqu’au {d}', {d: fmtDate(x.end)}), st[x.state][0])}${st[x.state][1] && x.state !== 'nodate' ? ' ' + badge(i18n(st[x.state][1]), st[x.state][0]) : ''}`}${x.sommation ? ` <small class="sp9-warn">${esc(i18n('sommation notée : la date change'))}</small>` : ''}</div>
            ${x.state !== 'nodate' && !x.done && !shut(D) ? `<div class="sp3-act"><button type="button" class="button small secondary" data-sp9-presc-dl="${x.id}">🔔 ${esc(i18n('Ajouter l’échéance'))}</button></div>` : ''}</li>`;
        body.insertAdjacentHTML('beforeend', box('presc', i18n('🕰 Prescription de l’option (10 ans)'), `${pc('aucune échéance oubliée', 'des cas particuliers (sommation) changent la date')}
            <p>${esc(i18n('Chaque héritier a 10 ans après le décès pour accepter ou renoncer ; passé ce délai, il est réputé renonçant.'))} ${out(C().LINKS.civ780, i18n('Code civil, art. 780'))} ${out(C().LINKS.civ771, i18n('art. 771 (la sommation)'))} <small class="muted">${esc(i18n('à vérifier'))}</small></p>
            <ul class="sp3-list" data-sp9-presc>${L.map(li).join('')}</ul>`, {open: true}));
    }

    /* ═════════════ ✉️ Héritiers contactés : ⏳ rétractation, 🏠 foyers ═════════════ */
    function contactsAfter(body, D, R) {
        if (body.querySelector('[data-sp9-contacts]')) return;
        const wrap = document.createElement('div'); wrap.dataset.sp9Contacts = '';
        const signed = (D.courriers || []).filter(c => c.signe_le && c.person_id);
        const mode = c => p9(D).retract?.[c.id] || p9(D).retract?.[String(c.id)] || 'hors';
        const MODES = C().RETRACT_MODES;
        const card = c => {
            const m = mode(c), x = C().retract(c.signe_le, m, today());
            return `<li class="sp3-card" data-sp9-retract="${c.id}"><div class="sp3-line"><b>${esc(nameOf(D, c.person_id))}</b> ${esc(i18n('signé le {d}', {d: fmtDate(c.signe_le)}))} ${x.applies ? badge(x.open ? i18n('rétractation possible jusqu’au {d}', {d: fmtDate(x.end)}) : i18n('délai fini le {d}', {d: fmtDate(x.end)}), x.open ? 'yellow' : 'green') : badge(i18n('pas de délai à suivre'), 'grey')}</div>
                ${x.applies && x.open ? `<p class="sp9-warn">⏳ ${esc(i18n('Ne pas commencer avant le {d}.', {d: fmtDate(x.start)}))}</p>` : ''}
                ${shut(D) ? '' : `${radios(`sp9-rt-${c.id}`, MODES.map(([v, l, p, k]) => [v, l, p, k]), m)}${x.applies && x.open ? `<div class="sp3-act"><button type="button" class="button small secondary" data-sp9-rt-dl="${c.id}">🔔 ${esc(i18n('Ajouter un rappel'))}</button></div>` : ''}`}</li>`;
        };
        let html = box('retract', i18n('⏳ Délai de rétractation de 14 jours'), `${pc('évite un contrat contesté', 'à vérifier au cas par cas (contrat fait au cabinet ou à distance)')}
            <p>${out(C().LINKS.conso221, i18n('Code de la consommation, art. L221-18'))} <small class="muted">${esc(i18n('à vérifier'))}</small></p>
            ${signed.length ? `<ul class="sp3-list">${signed.map(card).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucun contrat signé pour l’instant : la date « Signé le » ci-dessus le fait apparaître ici.'))}`}`, {open: signed.some(c => C().retract(c.signe_le, mode(c), today()).open)});
        const H_ = C().households(D, heirs(R).map(h => h.id));
        html += box('foyer', i18n('🏠 Un seul courrier par foyer'), `${pc('moins d’envois et de frais', 'certains préfèrent une lettre chacun')}
            ${H_.length ? `<ul class="sp3-list">${H_.map((g, i) => `<li class="sp3-card"><div class="sp3-line"><b>${esc(g.ids.map(id => nameOf(D, id)).join(' · '))}</b></div><div class="sp3-meta">${esc(g.lines.join(', '))}</div>${shut(D) ? '' : `<div class="sp3-act"><button type="button" class="button small" data-sp9-foyer="${i}">✉️ ${esc(i18n('Un courrier commun'))}</button></div>`}</li>`).join('')}</ul>`
                : `${window.LCNDA_APP.empty(i18n('Aucun héritier à la même adresse.'))}`}`, {sum: H_.length ? badge(String(H_.length), 'blue') : ''});
        html += `<div class="sp9-acts">${shut(D) ? '' : `<button type="button" class="button small secondary" data-sp9-call>📞 ${esc(i18n('Fiche d’appel'))}</button>`}</div>`;
        wrap.innerHTML = html; P9._foyers = H_;
        body.appendChild(wrap);
    }
    const civ = p => (p?.gender === 'female' ? i18n('Madame') : p?.gender === 'male' ? i18n('Monsieur') : '');
    function foyerDialog(D, R, g) {
        const P = D.graph?.persons || {}, to = g.ids.map(id => `${civ(P[id])} ${nameOf(D, id)}`.trim()).join(i18n(' et '));
        const txt = [i18n('Madame, Monsieur,'), i18n('Généalogiste successoral, je suis chargé(e) par une étude notariale de retrouver les héritiers d’une personne décédée. Mes recherches me laissent penser que vous pourriez faire partie de sa famille.'),
            i18n('Pour le vérifier, pourriez-vous me confirmer votre date et votre lieu de naissance, ainsi que les noms de vos parents ? Vous pouvez me répondre par courrier, par téléphone ou par courriel.'), i18n('Cette démarche ne vous engage à rien.')].join('\n\n');
        let pass = false;
        ext.openDialog({eyebrow: '🏠', title: i18n('Un courrier commun : {n}', {n: to}), wide: true, submitLabel: i18n('Ranger dans le Registre (un suivi par héritier)'),
            body: `<div class="sp9-dlg" data-sp9-foyerdlg><p class="sp9-addr">${esc(to)}<br>${g.lines.map(esc).join('<br>')}</p>
                <label class="sp9-field">${esc(i18n('La lettre'))}<textarea name="letter" rows="12" maxlength="20000" data-i18n-off>${esc(txt)}</textarea></label><div data-sp9-reveal></div>
                <div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-foyer-print>🖨 ${esc(i18n('Imprimer ou PDF'))}</button></div>
                <p class="ui-hint">${esc(i18n('Une seule lettre dans l’enveloppe ; dans le Registre, un courrier par héritier (chacun garde son suivi et sa relance).'))}</p></div>`,
            onOpen: d => d.querySelector('[data-sp9-foyer-print]').addEventListener('click', () => printHtml(D, i18n('Courrier commun — {n}', {n: to}), `<p style="text-align:right">${esc(to)}<br>${g.lines.map(esc).join('<br>')}</p><div style="white-space:pre-wrap">${esc(d.querySelector('[name=letter]').value)}</div>`, 'courrier')),
            onSubmit: async f => {
                const letter = f.querySelector('[name=letter]').value;
                const unsigned = g.ids.filter(id => !C().signedIds(D).has(id));
                const found = unsigned.length ? C().revealCheck(letter, C().revealTerms(D, P[unsigned[0]])) : [];
                if (found.length && !pass) { f.querySelector('[data-sp9-reveal]').innerHTML = revealBox(found, unsigned.map(id => nameOf(D, id))); f.querySelector('[data-sp9-reveal-go]').addEventListener('click', () => { pass = true; f.requestSubmit(); }); return false; }
                let r; try { r = await post({op: 'file_letters', case_id: D.id, kind: 'contact', objet: i18n('Premier contact (courrier commun)'), date_envoi: today(), relance_jours: 30, letters: g.ids.map(id => ({person_id: id, letter, recipient_address: (D.addresses?.[id]?.lines || []).join('\n'), recipient_email: D.addresses?.[id]?.email || ''}))}); } catch (e) { toast(e.message, 'error'); return false; }
                A().undoToast(i18n('{n} courriers rangés (une seule lettre envoyée)', {n: (r.ids || []).length}), {undo: async () => { await post({op: 'unfile_letters', case_id: D.id, ids: r.ids}); reload(); }});
                reload(); return true;
            }});
    }

    /* ═════════════ 🙊 9. Rien de révélé avant signature (les lettres aux héritiers) ═════════════ */
    const KIND_W = {name: 'nom du défunt', place: 'commune', amount: 'montant'};
    const revealBox = (found, who) => `<div class="sp9-band is-bad" data-sp9-revealbox><p>🙊 <b>${esc(i18n('Avant signature, la lettre ne doit rien révéler.'))}</b> ${esc(i18n('Pour : {n}.', {n: who.join(', ')}))}</p>
        <ul>${found.map(x => `<li>« ${esc(x.v)} » <small>(${esc(i18n(KIND_W[x.kind] || x.kind))})</small></li>`).join('')}</ul><p class="sp9-pcl"><span>✓ ${esc(i18n('protège le secret de la révélation'))}</span> <span>✗ ${esc(i18n('peut signaler un mot anodin (on passe outre en un clic)'))}</span></p>
        <div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-reveal-go>${esc(i18n('Passer outre et continuer'))}</button></div></div>`;
    /** la fenêtre ✉️ des lettres (heritage-successoral.js : d._succSerial) : avant de ranger, imprimer ou écrire */
    function revealGate(e) {
        const d = e.target.closest?.('dialog'); const X = d?._succSerial; if (!X || hidden() || d._sp9pass) return;
        const D = ext.successoral?.current?.(); if (!D) return;
        const signed = C().signedIds(D), list = (X.chosen() || []).filter(r => !signed.has(Number(r.id)));
        const hits = []; const who = [];
        for (const r of list) { const f = C().revealCheck(X.textOf(r), C().revealTerms(D, D.graph?.persons?.[r.id])); if (f.length) { who.push(r.name); f.forEach(x => { if (!hits.some(h => h.v === x.v)) hits.push(x); }); } }
        if (!hits.length) return;
        e.preventDefault(); e.stopImmediatePropagation();
        const slot = d.querySelector('[data-sp9-reveal]') || (() => { const s = document.createElement('div'); s.dataset.sp9Reveal = ''; d.querySelector('.h-dialog-body')?.prepend(s); return s; })();
        slot.innerHTML = revealBox(hits, who); slot.scrollIntoView?.({block: 'nearest'});
        const trigger = e.type === 'submit' ? () => d.querySelector('form')?.requestSubmit() : (() => { const b = e.target.closest('[data-out]'); return () => b?.click(); })();
        slot.querySelector('[data-sp9-reveal-go]').addEventListener('click', () => { d._sp9pass = true; slot.innerHTML = ''; trigger(); setTimeout(() => { d._sp9pass = false; }, 0); });
    }
    document.addEventListener('submit', revealGate, true);
    document.addEventListener('click', e => { if (e.target.closest?.('dialog [data-out]')) revealGate(e); }, true);

    /* ═════════════ 📞 18. Fiche d'appel préparée ═════════════ */
    function callDialog(D, R, pid0 = 0) {
        const L = heirs(R); if (!L.length) return toast(i18n('Calcule d’abord la dévolution (👥 Héritiers).'), 'error');
        let pid = pid0 || L[0].id;
        const sheet = () => { const S = C().callSheet(D, pid, {t: i18n, signed: C().signedIds(D).has(pid)});
            return `${S.phone ? `<p>📞 <b>${esc(S.phone)}</b></p>` : ''}<div class="sp9-call"><section><h4>✓ ${esc(i18n('Ce qu’on peut dire'))}</h4><ul>${S.say.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
                <section class="${S.signed ? '' : 'is-never'}"><h4>🙊 ${esc(S.signed ? i18n('Après signature') : i18n('Ce qu’on ne dit pas avant signature'))}</h4><ul>${S.never.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
                <section><h4>❓ ${esc(i18n('Les questions à poser'))}</h4>${S.ask.map((x, i) => `<label class="checkbox-line"><input type="checkbox" data-sp9-ask="${i}"> ${esc(x)}</label>`).join('')}</section></div>`; };
        ext.openDialog({eyebrow: '📞', title: i18n('Fiche d’appel préparée'), wide: true, submitLabel: i18n('Ranger la note dans 📞 Échanges'),
            body: `<div class="sp9-dlg" data-sp9-calldlg>${pc('des appels plus sûrs et plus courts', 'à adapter à sa façon de parler')}
                <label class="sp9-field">${esc(i18n('Héritier'))}<select data-sp9-call-pid>${L.map(h => `<option value="${h.id}"${h.id === pid ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
                <div data-sp9-sheet>${sheet()}</div>
                <label class="sp9-field">${esc(i18n('Notes de l’appel'))}<textarea name="notes" rows="5" maxlength="4000"></textarea></label>
                <label class="sp9-field">${esc(i18n('Durée (minutes)'))}<input type="number" name="minutes" min="0" max="1440"></label></div>`,
            onOpen: d => d.querySelector('[data-sp9-call-pid]').addEventListener('change', e => { pid = Number(e.target.value); d.querySelector('[data-sp9-sheet]').innerHTML = sheet(); }),
            onSubmit: async f => {
                const asked = [...f.querySelectorAll('[data-sp9-ask]:checked')].map(c => c.closest('label').textContent.trim());
                const summary = [f.querySelector('[name=notes]').value.trim(), asked.length ? `${i18n('Questions posées')} : ${asked.join(' ; ')}` : ''].filter(Boolean).join('\n');
                if (!summary) { toast(i18n('Écris la note de l’appel.'), 'error'); return false; }
                const d0 = new Date(), at = `${today()} ${String(d0.getHours()).padStart(2, '0')}:${String(d0.getMinutes()).padStart(2, '0')}`;
                let r; try { r = await post({op: 'p2_call_save', case_id: D.id, at, person_id: pid, means: 'phone', summary, minutes: Number(f.querySelector('[name=minutes]').value) || 0}); } catch (e) { toast(e.message, 'error'); return false; }
                A().undoToast(i18n('Note de l’appel rangée dans 📞 Échanges'), {undo: async () => { await post({op: 'p2_call_delete', case_id: D.id, id: r.id}); reload(); }});
                reload(); return true;
            }});
    }
    function callsAfter(body, D) {
        if (shut(D) || body.querySelector('[data-sp9-call]')) return;
        const b = body.querySelector('[data-sp2-call-new]'); if (b) b.insertAdjacentHTML('afterend', `<button type="button" class="button small secondary" data-sp9-call>📞 ${esc(i18n('Fiche d’appel'))}</button>`);
    }

    /* ═════════════ 🗂 Suivi : ⚠️ 16. les très âgés d'abord ═════════════ */
    function suiviApply(body, D) {
        const kb = body.querySelector('[data-sd-kanban]'); if (!kb || kb.dataset.sp9) return; kb.dataset.sp9 = '1';
        const ids = [...kb.querySelectorAll('[data-sd-card]')].map(c => Number(c.dataset.sdCard));
        const old = C().oldHeirs(D, ids, {age: 85, today: today()}); if (!old.length) { body.querySelector('[data-sp9-old]')?.remove(); return; }
        const by = new Map(old.map(x => [x.id, x]));
        kb.querySelectorAll('[data-sd-col]').forEach(col => {
            const cards = [...col.querySelectorAll(':scope > [data-sd-card]')];
            cards.forEach(c => { const x = by.get(Number(c.dataset.sdCard)); if (x && !c.querySelector('.sp9-age')) { c.classList.add('sp9-oldcard'); c.querySelector('b')?.insertAdjacentHTML('afterend', ` <span class="sp9-age">⚠️ ${esc(i18n('{n} ans', {n: x.age}))}</span>`); } });
            if (draft.oldMode === 'top') { const h = col.querySelector(':scope > h4'); cards.filter(c => by.has(Number(c.dataset.sdCard))).sort((a, b) => by.get(Number(b.dataset.sdCard)).age - by.get(Number(a.dataset.sdCard)).age).reverse().forEach(c => h ? h.after(c) : col.prepend(c)); }
        });
        if (!body.querySelector('[data-sp9-old]')) {
            const el = document.createElement('div'); el.dataset.sp9Old = ''; el.className = 'sp9-band is-warn';
            el.innerHTML = `<p>⚠️ <b>${esc(i18n('{n} héritier(s) de plus de 85 ans', {n: old.length}))}</b> ${esc(i18n('— s’il décède avant la signature, c’est un dossier lié de plus.'))}</p>${pc('moins de successions en cascade', 'l’âge seul ne dit pas l’urgence')}
                ${adv(radios('sp9-old-mode', [['top', 'Les remonter en tête (conseillé)', 'on les voit d’abord', 'l’ordre habituel change'], ['mark', 'Seulement les signaler', 'l’ordre ne change pas', 'plus facile à manquer']], draft.oldMode))}`;
            kb.before(el);
        }
    }
    function suiviAfter(body, D) {
        suiviApply(body, D);
        if (body._sp9obs) return;
        try { body._sp9obs = new MutationObserver(() => { const cur = ext.successoral?.current?.(); if (cur && body.isConnected) suiviApply(body, cur); }); body._sp9obs.observe(body, {childList: true}); } catch (_) {}
    }

    /* ═════════════ 🕓 Journal : 🗓 21. la frise du dossier ═════════════ */
    function journalAfter(body, D) {
        if (body.querySelector('[data-sp9-frise]')) return;
        const ev = C().friseEvents(D, {t: i18n, today: today()}); if (!ev.length) return;
        const late = ev.filter(e => e.late).length;
        body.insertAdjacentHTML('afterbegin', `<div data-sp9-frise>${box('frise', i18n('🗓 Frise du dossier'), `${pc('le dossier raconté en une image', 'moins détaillé que le journal')}
            <div class="sp9-svg sp9-frise" data-sp9-frise-svg>${C().friseSvg(ev, {t: i18n, today: today()})}</div>
            <p class="sp9-legend"><span><i style="background:#111827"></i>${esc(i18n('décès'))}</span><span><i style="background:#055dff"></i>${esc(i18n('mandat'))}</span><span><i style="background:#7c3aed"></i>${esc(i18n('révélation'))}</span><span><i style="background:#1f9d4c"></i>${esc(i18n('signature'))}</span><span><i style="background:#0e7490"></i>${esc(i18n('pièce reçue'))}</span><span><i style="background:#b45309"></i>${esc(i18n('remise'))}</span><span><i style="background:#d1302f"></i>${esc(i18n('en retard'))}</span></p>
            <div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-frise-print>🖨 ${esc(i18n('Imprimer ou PDF'))}</button>${layoutBtn('frise')}</div>`, {open: true, sum: late ? badge(i18n('{n} en retard', {n: late}), 'red') : ''})}</div>`);
    }

    /* ═════════════ 🧭 Aides : 🕯 19. démarches · 👪 20. la famille ═════════════ */
    function stepsHtml(ticks, {disabled = false} = {}) {
        const S = C().STEPS, n = S.filter(s => ticks[s[0]]).length;
        return `<p class="sp9-prog"><b>${esc(i18n('{n} sur {m} faites', {n, m: S.length}))}</b> <progress max="${S.length}" value="${n}"></progress></p>
            ${C().STEP_GROUPS.map(([g, ic, l]) => `<h4>${ic} ${esc(i18n(l))}</h4><ul class="sp9-steps">${S.filter(s => s[1] === g).map(s => `<li class="${ticks[s[0]] ? 'is-done' : ''}"><label class="checkbox-line"><input type="checkbox" data-sp9-step="${s[0]}"${ticks[s[0]] ? ' checked' : ''}${disabled ? ' disabled' : ''}> ${esc(i18n(s[2]))}</label>${ticks[s[0]] ? ` <small class="muted">${esc(fmtDate(ticks[s[0]]))}</small>` : ''} ${out(C().stepUrl(s[0]), i18n('service-public.gouv.fr'))}</li>`).join('')}</ul>`).join('')}
            <p class="ui-hint">${esc(i18n('Les démarches changent : chaque ligne renvoie à la page officielle. Rien n’est envoyé, c’est une liste à cocher.'))}</p>`;
    }
    function aidesAfter(body, D, R) {
        if (body.querySelector('[data-sp9-aides]')) return;
        const el = document.createElement('div'); el.dataset.sp9Aides = '';
        el.innerHTML = `${box('steps', i18n('🕯 Démarches après un décès'), `${pc('utile à tout le monde, pas qu’aux généalogistes', 'les démarches changent : chaque ligne renvoie à la page officielle')}<div data-sp9-steps>${stepsHtml(p9(D).steps || {}, {disabled: shut(D)})}</div>
            <div class="sp9-acts"><button type="button" class="button small secondary" data-sp9-steps-print>🖨 ${esc(i18n('Imprimer ou PDF'))}</button></div>`)}
            ${box('family', i18n('👪 Expliquer la succession à la famille'), `${pc('moins d’incompréhension et de disputes', 'à relire avant de la donner')}<p>${esc(i18n('Une page simple pour les proches : qui hérite, pourquoi, quelle part, en mots simples et avec le petit arbre. Sans montants, sauf si on les coche.'))}</p>
            <div class="sp9-acts"><button type="button" class="button small" data-sp9-family>👪 ${esc(i18n('Préparer la page'))}</button></div>`)}`;
        body.appendChild(el);
    }
    function familyHtml(D, R) {
        const M = C().familyModel(D, R, {t: i18n, amounts: draft.famAmounts === 'with', total: Number(String(draft.famTotal).replace(/\s/g, '').replace(',', '.')) || 0});
        const tree = ext.successoral?.treeSvg ? ext.successoral.treeSvg(D, R) : '';
        return {M, tree, html: `<h1 style="font-size:16pt">${esc(i18n('La succession de {d}, expliquée simplement', {d: D.deceased || ''}))}</h1>${M.lines.map(l => `<p>${esc(l)}</p>`).join('')}
            ${window.LCNDA_SUCC_CORE.confirmBlock(R)}<h2 style="font-size:12pt">${esc(i18n('Qui hérite'))}</h2><table style="border-collapse:collapse;width:100%" border="1" cellpadding="5"><tbody>${M.rows.map(r => `<tr><td><b>${esc(r.name)}</b><br><small>${esc(r.kin)}</small></td><td>${esc(r.why)}</td><td style="text-align:right"><b>${esc(r.share)}</b>${r.amount != null ? `<br>${esc(H().money(r.amount * 100))}` : ''}</td></tr>`).join('')}</tbody></table>
            ${tree ? `<h2 style="font-size:12pt">${esc(i18n('Le petit arbre'))}</h2><div style="max-width:100%;overflow:hidden">${tree}</div>` : ''}<p style="font-size:9pt;color:#555">${esc(M.note)}</p>`};
    }
    function familyDialog(D, R) {
        ext.openDialog({eyebrow: '👪', title: i18n('Expliquer la succession à la famille'), wide: true, submitLabel: i18n('🖨 Imprimer ou PDF'),
            body: `<div class="sp9-dlg" data-sp9-familydlg><h4>${esc(i18n('Les montants'))}</h4>${radios('sp9-fam-amounts', [['none', 'Sans montant (conseillé)', 'moins de disputes', 'chacun ne voit que sa part'], ['with', 'Avec les montants', 'plus concret', 'un chiffre provisoire peut fâcher']], draft.famAmounts)}
                <label class="sp9-field" data-sp9-fam-total${draft.famAmounts === 'with' ? '' : ' hidden'}>${esc(i18n('Actif net estimé (€, jamais gardé)'))}<input inputmode="decimal" data-sp9-fam-tot value="${esc(draft.famTotal)}" maxlength="20"></label>
                <div class="sp9-paper" data-sp9-fprev>${familyHtml(D, R).html}</div><div class="sp9-acts">${layoutBtn('family')}</div>
                <p class="ui-hint">${esc(i18n('Montre les personnes vivantes : à ne donner qu’aux proches concernés. Relis-la avant de la donner.'))}</p></div>`,
            onOpen: d => {
                const paint = () => { d.querySelector('[data-sp9-fprev]').innerHTML = familyHtml(D, R).html; };
                d.addEventListener('change', e => { if (e.target.matches('[data-sp9-radio="sp9-fam-amounts"]')) { draft.famAmounts = e.target.value; markRadios(d); d.querySelector('[data-sp9-fam-total]').hidden = draft.famAmounts !== 'with'; paint(); } });
                d.querySelector('[data-sp9-fam-tot]').addEventListener('input', e => { draft.famTotal = e.target.value; paint(); });
            },
            onSubmit: () => { printHtml(D, i18n('La succession expliquée — {n}', {n: D.number}), familyHtml(D, R).html, 'succ-p9-family'); return true; }});
    }
    function stepsBoardDialog() {
        ext.openDialog({eyebrow: '🕯', title: i18n('Démarches après un décès'), wide: true, submitLabel: i18n('Fermer'), onSubmit: () => true,
            body: `<div class="sp9-dlg" data-sp9-stepsboard>${pc('utile à tout le monde, pas qu’aux généalogistes', 'les démarches changent : chaque ligne renvoie à la page officielle')}<div data-sp9-steps>${stepsHtml(draft.stepsMem)}</div>
                <p class="ui-hint">${esc(i18n('Sans dossier, les cases cochées ne sont pas gardées. Dans un dossier (🧭 Aides), elles le sont.'))}</p></div>`,
            onOpen: d => d.addEventListener('change', e => { const s = e.target.closest('[data-sp9-step]'); if (!s) return; if (s.checked) draft.stepsMem[s.dataset.sp9Step] = today(); else delete draft.stepsMem[s.dataset.sp9Step]; d.querySelector('[data-sp9-steps]').innerHTML = stepsHtml(draft.stepsMem); })});
    }

    /* ═════════════ Les branchements ═════════════ */
    const prevAfter = SP.after, prevBoard = SP.boardMore;
    SP.after = (tab, body, D, R, P_) => {
        prevAfter?.(tab, body, D, R, P_);
        if (!D || hidden() || !C() || !R || R.error) return;
        try {
            if (tab === 'notary') notaryAfter(body, D, R, P_ || piecesOf(D, R));
            if (tab === 'heirs') heirsAfter(body, D, R, P_ || piecesOf(D, R));
            if (tab === 'droit') droitAfter(body, D);
            if (tab === 'succ4') succ4After(body, D, R);
            if (tab === 'contacts') contactsAfter(body, D, R);
            if (tab === 'calls') callsAfter(body, D);
            if (tab === 'suivi') suiviAfter(body, D);
            if (tab === 'journal') journalAfter(body, D);
            if (tab === 'succ6') aidesAfter(body, D, R);
        } catch (e) { console.error(e); }
    };
    SP.boardMore = () => [...(prevBoard ? prevBoard() : []), `<button type="button" data-sp9-steps-board>🕯 ${esc(i18n('Démarches après un décès'))}</button>`];

    // ce qu'on vient de changer dans 👥 Héritiers (le statut retenu) : pour 🌳 qui sort, qui entre
    document.addEventListener('change', e => {
        const t = e.target; if (!t.matches?.('[data-succ-ov]') || hidden()) return;
        const D = ext.successoral?.current?.(); if (!D) return;
        const pid = Number(t.dataset.succOv); draft.ov = {caseId: D.id, pid, status: t.value, prev: D.overrides?.[pid]?.status || ''};
    }, true);
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest || hidden()) return;
        const D = ext.successoral?.current?.(); if (!D || !t.closest('.succ-page')) return;
        const R = ext.successoral.currentR?.();
        if (t.matches('[data-sp9-radio^="sp9-rt-"]')) { const cid = t.dataset.sp9Radio.slice(7); return setP9(D, 'retract', {...(p9(D).retract || {}), [cid]: t.value}, i18n('Lieu de signature noté')); }
        if (t.matches('[data-sp9-radio="sp9-exp-wide"]')) { draft.expWide = t.value; return reload(); }
        if (t.matches('[data-sp9-radio="sp9-old-mode"]')) { draft.oldMode = t.value; return reload(); }
        if (t.matches('[data-sp9-outin]')) { draft.ov = {caseId: D.id, pid: Number(t.value), status: D.overrides?.[t.value]?.status || '', prev: ''}; return reload(); }
        const s = t.closest('[data-sp9-step]'); if (s && t.closest('[data-sp9-aides]')) { const v = {...(p9(D).steps || {})}; if (s.checked) v[s.dataset.sp9Step] = today(); else delete v[s.dataset.sp9Step]; return setP9(D, 'steps', Object.keys(v).length ? v : null, s.checked ? i18n('Démarche cochée') : i18n('Démarche décochée')); }
        void R;
    });
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || hidden() || !C()) return;
        if (t.closest('[data-sp9-steps-board]')) { e.preventDefault(); t.closest('details')?.removeAttribute('open'); return stepsBoardDialog(); }
        const D = ext.successoral?.current?.(); if (!D || !t.closest('.succ-page, dialog')) return;
        const R = ext.successoral.currentR?.(); if (!R || R.error) return;
        const P_ = () => piecesOf(D, R);
        const doc = t.closest('[data-sp9-doc]'); if (doc) return ({bank: () => bankDialog(D, R), cse: () => cseDialog(D, R), bord: () => bordDialog(D, R, P_()), mission: () => missionDialog(D, R, P_()), research: () => researchDialog(D, R)})[doc.dataset.sp9Doc]?.();
        if (t.closest('[data-sp9-remise]')) return remiseFreeze(D, R);
        const ao = t.closest('[data-sp9-alert-ok]'); if (ao) return setP9(D, 'dates_ok', {...(p9(D).dates_ok || {}), [ao.dataset.sp9AlertOk]: today()}, i18n('Alerte levée'));
        const rs = t.closest('[data-sp9-research]'); if (rs) return researchDialog(D, R, Number(rs.dataset.sp9Research));
        const eq = t.closest('[data-sp9-enq]'); if (eq) return enqDialog(D, R, Number(eq.dataset.sp9Enq));
        const br = t.closest('[data-sp9-branch]'); if (br) return branchDialog(D, R, P_(), Number(br.dataset.sp9Branch), Number(br.dataset.sp9From) || 0);
        if (t.closest('[data-sp9-branch-find]')) { const pid = Number(t.closest('[data-sp9-box]').querySelector('[data-sp9-branch-pid]').value); return branchDialog(D, R, P_(), pid); }
        if (t.closest('[data-sp9-noto-open]')) return notoDialog(D, R);
        const pdl = t.closest('[data-sp9-presc-dl]'); if (pdl) { const x = C().prescription(D, R, {today: today()}).find(y => y.id === Number(pdl.dataset.sp9PrescDl)); if (x?.end) return addDeadline(D, x.end, i18n('Fin du délai d’option (10 ans) : {n}', {n: x.name})); return; }
        const rdl = t.closest('[data-sp9-rt-dl]'); if (rdl) { const c = (D.courriers || []).find(x => x.id === Number(rdl.dataset.sp9RtDl)); const x = c && C().retract(c.signe_le, p9(D).retract?.[c.id] || 'hors', today()); if (x?.applies) return addDeadline(D, x.end, i18n('Fin du délai de rétractation : {n}', {n: nameOf(D, c.person_id)})); return; }
        const fy = t.closest('[data-sp9-foyer]'); if (fy) { const g = (P9._foyers || [])[Number(fy.dataset.sp9Foyer)]; if (g) return foyerDialog(D, R, g); return; }
        if (t.closest('[data-sp9-call]')) return callDialog(D, R);
        if (t.closest('[data-sp9-frise-print]')) return printHtml(D, i18n('Frise du dossier — {n}', {n: D.number}), C().friseSvg(C().friseEvents(D, {t: i18n, today: today()}), {t: i18n, today: today()}), 'succ-p9-frise');
        if (t.closest('[data-sp9-steps-print]')) return printHtml(D, i18n('Démarches après un décès — {n}', {n: D.number}), `<h1 style="font-size:15pt">${esc(i18n('Démarches après un décès'))}</h1>${C().STEPS.map(s => `<p>${(p9(D).steps || {})[s[0]] ? '☑' : '☐'} ${esc(i18n(s[2]))}</p>`).join('')}`, 'succ-p9-steps');
        if (t.closest('[data-sp9-family]')) return familyDialog(D, R);
        const ly = t.closest('[data-sp9-layout]'); if (ly) {
            const k = ly.dataset.sp9Layout;
            if (k === 'frise') { const ev = C().friseEvents(D, {t: i18n, today: today()}); return toLayout(i18n('Frise du dossier — {n}', {n: D.number}), [PL('ps-chapter', i18n('🗓 Frise du dossier')), ...ev.map(x => ({ps: 'ps-list', lead: '•', text: `${fmtDate(x.date)} — ${x.label}`}))], {svg: C().friseSvg(ev, {t: i18n, today: today()})}); }
            if (k === 'outin' && P9._outin) { const {pid, O} = P9._outin; return toLayout(i18n('Qui sort, qui entre — {n}', {n: D.number}), [PL('ps-chapter', i18n('🌳 Qui sort, qui entre')), PL('ps-body', `${O.law.text} (${O.law.art})`), ...O.out.map(r => ({ps: 'ps-list', lead: '−', text: r.name})), ...O.in.map(r => ({ps: 'ps-list', lead: '＋', text: `${r.name} : ${r.after}`})), ...O.changed.map(r => ({ps: 'ps-list', lead: '≠', text: `${r.name} : ${r.before} → ${r.after}`}))], {svg: C().outInSvg(D, pid, O, {t: i18n})}); }
            if (k === 'family') { const F = familyHtml(D, R); return toLayout(i18n('La succession expliquée — {n}', {n: D.number}), [PL('ps-chapter', i18n('La succession de {d}, expliquée simplement', {d: D.deceased || ''})), ...F.M.lines.map(l => PL('ps-body', l)), PL('ps-head', i18n('Qui hérite')), ...F.M.rows.map(r => ({ps: 'ps-list', lead: '•', text: `${r.name} (${r.kin}) — ${r.why} : ${r.share}`})), PL('ps-body', F.M.note)], {svg: F.tree}); }
        }
    });
    P9.dialogs = {bankDialog, cseDialog, researchDialog, bordDialog, missionDialog, notoDialog, branchDialog, enqDialog, callDialog, familyDialog, foyerDialog, stepsBoardDialog}; // (essais)
})();
