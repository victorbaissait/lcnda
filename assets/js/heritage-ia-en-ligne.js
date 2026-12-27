/* LCNDA — 🤖 Une IA en ligne avec ta propre clé (serveur : lib/ia_en_ligne.php ; clé : lib/ia_en_ligne_cle.php → « 🔑 Mes clés » ;
 * style : assets/css/ia-en-ligne.css ; maquette validée : docs/design/services-avec-cle.html, carte « 🤖 » ; essai : tests/test-ia-en-ligne.js).
 * L'IA de l'ordinateur (Ollama, logiciel libre) reste le choix par défaut. Ceci n'ajoute qu'UN CHOIX DE PLUS, là où l'IA locale sert
 * déjà, quand l'IA en ligne est allumée (Réglages → 🤖 IA → ⚙️ Réglages avancés, éteinte au départ) :
 *   🔬 lecture approfondie (Atelier de transcription) · 🌐 traduction complète du latin · 🧾 résumé de l'acte.
 * Avant CHAQUE envoi : une fenêtre (ce qui part exactement, chez qui, combien ; Envoyer / Annuler ; « ne plus demander » pour
 * cette session seulement, en mémoire de la page : rien n'est gardé). Refus sans case pour forcer (vivants, confidentiels, adresses,
 * origines, successions) : décidé par le serveur. Chaque résultat : « 🤖 lu par une IA en ligne, à vérifier ». Invités, consultation,
 * kiosque : rien n'apparaît (le serveur refuse de toute façon).
 * Pour d'autres fichiers : LCNDA_EXT.iaEnLigne = {mountSettings, run, deep, translate, summary, markHtml, state, activate}
 */
(function (root) {
    'use strict';
    const T = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x]));
        return root.LCNDA_I18N ? root.LCNDA_I18N.t(s, w) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const A = () => root.LCNDA_APP || {};
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const get = (a, q) => A().api(a, q);
    const post = (a, b) => A().api(a, {}, {method: 'POST', body: b}).then(r => (r && r.result !== undefined ? r.result : r));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const notice = (k, html) => `<div class="ui-notice ui-notice-${k}" role="${k === 'error' ? 'alert' : 'status'}"><span class="ui-notice-ico" aria-hidden="true">${{info: 'ℹ️', warn: '⚠️', error: '⛔', ok: '✅'}[k] || 'ℹ️'}</span><span>${html}</span></div>`;
    const link = (url, label) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : '';
    const money = (v, cur) => `${Number(v || 0).toLocaleString(document.documentElement.lang || 'fr', {minimumFractionDigits: 2, maximumFractionDigits: 4})} ${cur || 'USD'}`;
    const TASK = {lire: '🔬 Lecture approfondie', traduire: '🌐 Traduction complète', resumer: '🧾 Résumé', modeles: '↻ Liste des modèles', traduire_page: '🌍 Traduction d’une page du site', chercher: '🔍 Chercher avec l’IA'};
    const PC = { // ✓ avantage · ✗ inconvénient, pour chaque fournisseur
        claude: ['très bon pour lire les écritures anciennes et les images', 'entreprise américaine, service propriétaire'],
        chatgpt: ['très répandu, beaucoup de modèles', 'entreprise américaine, service propriétaire'],
        mistral: ['entreprise française, calcul en Europe par défaut', 'service propriétaire ; les règles dépendent de ton offre'],
        compatible: ['ton serveur, tes règles (vLLM, LM Studio sur un autre ordinateur…)', 'à installer et entretenir toi-même']};

    let ST = null, STP = null, noAskSession = false; // « ne plus demander » : pour cette page seulement (jamais rangé)
    async function state(fresh = false) {
        if (ST && !fresh) return ST;
        if (!STP || fresh) STP = get('iael_get').then(r => { ST = r; return r; }, () => { ST = {guest: true, enabled: false}; return ST; }).finally(() => { STP = null; });
        return STP;
    }
    const usable = s => s && !s.guest && s.enabled;

    /** les avertissements de la maquette, mot pour mot (écran d'activation, réglages) */
    const warningsHtml = (s, pid) => { const id = pid || s?.provider, p = s?.providers?.[id] || {};
        return `<ul class="iael-warn">
            <li>⚠️ <b>${esc(T('Propriétaire :'))}</b> ${esc(T('ce n’est pas un logiciel libre, contrairement au reste de l’app'))}</li>
            <li>⚠️ <b>${esc(T('Tes documents partent chez une entreprise'))}</b>${esc(T(', à l’étranger, et sont gardés selon ses conditions'))}${p.links?.length ? ` : ${p.links.map(([l, u]) => link(u, T(l))).join(' · ')}` : ''}</li>
            <li>⚠️ <b>${esc(T('Ça coûte de l’argent'))}</b> ${esc(T(': prix estimé montré avant chaque envoi, et limite de dépense par mois (éteint quand elle est atteinte)'))}</li>
            <li>⚠️ <b>${esc(T('L’IA peut se tromper'))}</b> ${esc(T(': le résultat est marqué « 🤖 lu par une IA en ligne, à vérifier », jamais rangé comme une source ni comme une preuve'))}</li>
            <li>⚠️ <b>${esc(T('Jamais'))}</b> ${esc(T('une personne vivante ou confidentielle, une adresse, un dossier d’origines ou de succession : refusé, sans case pour forcer'))}</li>
            ${id === 'chatgpt' || id === 'mistral' ? `<li>⚠️ ${esc(T('Un mineur ne s’en sert qu’avec l’accord d’un parent.'))}</li>` : ''}
            <li>${esc(T('Une fenêtre avant chaque envoi : ce qui part (aperçu), chez qui, combien, avec « Envoyer » et « Annuler » ; « ne plus demander » seulement pour la session'))}</li>
            <li>${esc(T('Éteint au départ ; dans les réglages avancés ; un journal « ce qui est parti, quand, chez qui, combien » ; invités, consultation, kiosque : jamais'))}</li></ul>`; };
    const rulesHtml = p => p ? `<dl class="iael-rules"><dt>${esc(T('Où'))}</dt><dd>${esc(T(p.where))}</dd><dt>${esc(T('Conservation'))}</dt><dd>${esc(T(p.retention))}</dd><dt>${esc(T('Entraînement'))}</dt><dd>${esc(T(p.training))}</dd></dl>` : '';

    /** « 🤖 lu par une IA en ligne, à vérifier » (sur chaque résultat) */
    function markHtml(r = {}) {
        return `<span class="iael-mark" data-iael-mark>🤖 ${esc(T('lu par une IA en ligne, à vérifier'))}</span>${r.provider_label ? ` <small class="muted">${esc([r.provider_label, r.model, r.cost != null ? (r.estimated ? '≤ ' : '') + money(r.cost, r.currency) : ''].filter(Boolean).join(' · '))}</small>` : ''}`;
    }
    const markText = r => `🤖 ${T('lu par une IA en ligne, à vérifier')} (${[r.provider_label, r.model].filter(Boolean).join(', ')})`;

    /* ═════════ l'envoi : préparer (serveur) → fenêtre → envoyer ═════════ */

    function refusedDialog(reason) {
        ext.openDialog?.({eyebrow: T('IA EN LIGNE'), title: `⛔ ${T('Envoi refusé')}`, body: `${notice('error', esc(reason))}<p class="ui-hint">${esc(T('Cette règle ne se contourne pas. L’IA de ton ordinateur (Ollama) peut lire ce document sans qu’il quitte l’ordinateur.'))}</p>`,
            submitLabel: T('Fermer'), onSubmit: () => true});
    }
    function preflight(p) {
        return new Promise(resolve => {
            let sent = false;
            const img = p.preview.image, e = p.estimate;
            const body = `<div class="iael-pre">
                <section><h4>📮 ${esc(T('Chez qui'))}</h4><p><b>${esc(T(p.provider_label))}</b>${p.company ? ` · ${esc(p.company)}` : ''} · <code>${esc(p.host)}</code> · ${esc(T('modèle'))} <code>${esc(p.model)}</code></p>
                    ${rulesHtml(p)}${p.links?.length ? `<p class="iael-links">${p.links.map(([l, u]) => link(u, T(l))).join(' · ')}</p>` : ''}</section>
                <section><h4>📤 ${esc(T('Ce qui part, exactement'))}</h4>
                    ${img ? `<figure class="iael-img"><img src="${esc(img.data_url)}" alt="${esc(T('L’image envoyée'))}"><figcaption>${esc(T('Image : {w} × {h} px, {k} Ko', {w: img.w, h: img.h, k: img.kb}))}</figcaption></figure>` : ''}
                    <pre class="iael-text" tabindex="0">${esc(p.preview.text)}</pre>
                    <small class="muted">${esc(T('Rien d’autre ne part (ni ta base, ni tes fiches, ni ton nom). Ta clé part dans l’en-tête, jamais dans le texte.'))}</small></section>
                <section><h4>💶 ${esc(T('Combien'))}</h4><p><b>${esc(T('Au plus {x}', {x: money(e.cost_max, e.currency)}))}</b> <small class="muted">${esc(T('≈ {i} jetons lus, {o} jetons écrits au plus', {i: e.in_tokens, o: e.out_max}))}</small></p>
                    <p class="muted">${esc(T('Ce mois : {s} sur {l}', {s: money(p.month.spent, e.currency), l: money(p.month.limit, e.currency)}))} · ${esc(T('tarif de ton tableau{d}', {d: e.read_on ? ' ' + T('(lu le {d})', {d: window.LCNDA_I18N?.fmtDate(e.read_on, {day: 'numeric', month: 'long', year: 'numeric'}) || e.read_on}) : ''}))} ${link(e.price_url, T('à vérifier'))}</p></section>
                ${notice('warn', `<b>${esc(T('Service propriétaire, payant ; le document quitte l’ordinateur.'))}</b> ${esc(T('Le résultat sera marqué « 🤖 lu par une IA en ligne, à vérifier ».'))}`)}
                <label class="checkbox-line"><input type="checkbox" data-iael-noask> ${esc(T('Ne plus demander pendant cette session'))} <small class="muted">${esc(T('jusqu’à ce que la page soit rechargée ; les refus et la limite restent'))}</small></label></div>`;
            const dlg = ext.openDialog({eyebrow: T('AVANT L’ENVOI'), title: `🤖 ${T('Envoyer à une IA en ligne ?')}`, wide: true, body, submitLabel: T('Envoyer'), closeLabel: T('Annuler'),
                onSubmit: f => { sent = true; if (f.querySelector('[data-iael-noask]')?.checked) noAskSession = true; resolve(true); return true; }});
            dlg?.classList.add('iael-dlg');
            dlg?.addEventListener('close', () => { if (!sent) resolve(false); });
            if (!dlg) resolve(false);
        });
    }
    /**
     * run({task: 'lire'|'traduire'|'resumer', image_b64?, text?, lang?, context?, consigne?, act_id?, media_id?, person_ids?, scope?, kind?, date?, place?})
     * → le résultat {text, summary?, provider_label, model, cost, mark…} ou null (refusé, annulé, erreur montrée)
     */
    async function run(payload) {
        const s = await state(true);
        if (!usable(s)) { toast(T('L’IA en ligne est éteinte (Réglages → 🤖 IA → ⚙️ Réglages avancés).'), 'error'); return null; }
        let p; try { p = await post('iael_prepare', payload); } catch (e) { toast(e.message, 'error'); return null; }
        if (p.refused) { refusedDialog(p.reason); return null; }
        if (!noAskSession && !(await preflight(p))) { post('iael_cancel', {prep_id: p.prep_id}).catch(() => {}); toast(T('Annulé : rien n’est parti.')); return null; }
        try { const r = await post('iael_send', {prep_id: p.prep_id}); ST = null; if (r.truncated && payload.task !== 'lire') toast(T('Le texte a été coupé (longueur maximale atteinte).'), 'error'); return r; }
        catch (e) { toast(e.message, 'error'); ST = null; return null; }
    }

    /* ═════════ les choix de plus, là où l'IA de l'ordinateur sert déjà ═════════ */

    /** le bloc « 🤖 Ou : avec l'IA en ligne » ; '' si éteinte ou invité */
    function altBlock(s, label, btn) {
        const p = s.providers?.[s.provider] || {};
        return `<div class="iael-alt" data-iael-alt><p><b>🤖 ${esc(T(label))}</b> <small class="muted">${esc([T(p.label || ''), s.model].filter(Boolean).join(' · '))}</small> <span class="ui-badge is-yellow">${esc(T('propriétaire · payant'))}</span></p>
            ${s.ready ? `<button type="button" class="button small secondary" data-iael-go>🤖 ${esc(T(btn))}</button> <small class="muted">${esc(T('une fenêtre montre ce qui part, chez qui et combien, avant l’envoi'))}</small>`
            : notice('warn', `${esc(T('Pas prêt : ouvre Réglages → 🤖 IA → ⚙️ Réglages avancés (clé, modèle, tarif, limite).'))}`)}
            <div data-iael-out></div></div>`;
    }
    const busy = (b, on) => { if (!b) return; if (on) { b.dataset.old = b.innerHTML; b.disabled = true; b.textContent = `⏳ ${T('Envoi en cours…')}`; } else { b.disabled = false; if (b.dataset.old) b.innerHTML = b.dataset.old; } };

    /** 🔬 dans la fenêtre « Lecture approfondie » (assets/js/heritage-transcribe-acte.js, openDeep) */
    async function deep(box, o = {}) {
        if (!box || o.setupOnly || o.all || !o.getImage) return;
        const s = await state(); if (!usable(s) || !box.isConnected || box.querySelector('[data-iael-alt]')) return;
        box.insertAdjacentHTML('beforeend', altBlock(s, 'Ou : lire avec l’IA en ligne', 'Lire avec l’IA en ligne…'));
        const host = box.querySelector('[data-iael-alt]');
        host.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-iael-go]')) {
                let img; try { img = await o.getImage(ext.txActe?.imageMode?.() || 'auto'); } catch (err) { return toast(err.message, 'error'); }
                let ctx = null; try { ctx = o.context ? await o.context() : null; } catch (_) { ctx = null; }
                busy(b, true);
                const r = await run({task: 'lire', image_b64: img, lang: o.lang || 'fra', act_id: o.actId || 0, media_id: o.mediaId || 0, person_ids: o.personIds || [], ...(ctx ? {context: ctx} : {}), ...(ext.txConsigne?.text?.() ? {consigne: ext.txConsigne.text()} : {})});
                busy(b, false); if (!r || !host.isConnected) return;
                o.onReading?.(r.text, `🤖 ${T('IA en ligne')} · ${r.provider_label} · ${r.model}`, {img: ext.txActe?.imageMode?.() || 'auto', hints: ctx?.hints?.length || 0});
                const keep = o.existing ? `<button type="button" class="button small" data-iael-keep="replace">⇄ ${esc(T('Remplacer le texte'))}</button><button type="button" class="button small secondary" data-iael-keep="append">＋ ${esc(T('Ajouter à la suite'))}</button>`
                    : `<button type="button" class="button small" data-iael-keep="append">✓ ${esc(T('Garder ce texte (à relire)'))}</button>`;
                host.querySelector('[data-iael-out]').innerHTML = `<p>${markHtml(r)}</p>${r.truncated ? notice('warn', esc(T('Le texte a été coupé (longueur maximale atteinte).'))) : ''}<textarea data-iael-text spellcheck="false" rows="8">${esc(r.text)}</textarea><div class="iael-row">${keep}</div>`;
                return;
            }
            if (b.dataset.iaelKeep) { const v = host.querySelector('[data-iael-text]')?.value || ''; if (!v.trim()) return; o.onKeep?.(v, 'iael', b.dataset.iaelKeep); toast(T('Texte gardé : 🤖 lu par une IA en ligne, à vérifier.')); box.closest('dialog')?.close(); }
        });
    }

    /** 🌐 sous « Niveau 2 · traduction complète » (assets/js/plus-famille-latin.js) ; onText(texte marqué) remplit le niveau 2 */
    async function translate(sec, o = {}) {
        if (!sec) return; const s = await state(); if (!usable(s) || !sec.isConnected || sec.querySelector('[data-iael-alt]')) return;
        sec.insertAdjacentHTML('beforeend', altBlock(s, 'Ou : traduire avec l’IA en ligne', 'Traduire avec l’IA en ligne…'));
        const host = sec.querySelector('[data-iael-alt]');
        host.querySelector('[data-iael-go]')?.addEventListener('click', async e => {
            const b = e.currentTarget, text = typeof o.text === 'function' ? o.text() : o.text || '';
            if (!String(text).trim()) return toast(T('Il n’y a pas encore de texte.'), 'error');
            busy(b, true); const r = await run({task: 'traduire', text, act_id: o.actId || 0, media_id: o.mediaId || 0, person_ids: o.personIds || []}); busy(b, false);
            if (!r || !host.isConnected) return;
            host.querySelector('[data-iael-out]').innerHTML = `<p>${markHtml(r)}</p>`;
            o.onText?.(`${markText(r)}\n${r.text}`, r);
        });
    }

    /** 🧾 dans la fenêtre « Résumé de l'acte » (assets/js/heritage-atelier-plus2.js) ; onFill({who, what, when, where}, libellé) */
    async function summary(dg, o = {}) {
        const at = dg?.querySelector('.ap2-sum-ai'); if (!at) return;
        const s = await state(); if (!usable(s) || !dg.isConnected || dg.querySelector('[data-iael-alt]')) return;
        at.insertAdjacentHTML('afterend', altBlock(s, 'Ou : proposer avec l’IA en ligne', 'Proposer avec l’IA en ligne…'));
        const host = dg.querySelector('[data-iael-alt]');
        host.querySelector('[data-iael-go]')?.addEventListener('click', async e => {
            const b = e.currentTarget, text = typeof o.text === 'function' ? o.text() : o.text || '';
            if (!String(text).trim()) return toast(T('Le texte est vide : lis ou écris d’abord l’acte.'), 'error');
            busy(b, true); const r = await run({task: 'resumer', text, kind: o.kind || '', date: o.date || '', place: o.place || '', act_id: o.actId || 0, media_id: o.mediaId || 0, person_ids: o.personIds || []}); busy(b, false);
            if (!r || !host.isConnected) return;
            host.querySelector('[data-iael-out]').innerHTML = `<p>${markHtml(r)}</p>`;
            o.onFill?.(r.summary || {}, `🤖 ${T('IA en ligne, à vérifier')} · ${r.provider_label} · ${r.model}`);
        });
    }

    /* ═════════ Réglages → 🤖 IA : le panneau, l'écran d'activation, le journal ═════════ */

    function activate(host) {
        const s = ST, p = s?.providers?.[s.provider];
        if (!(Number(s?.limit) > 0)) return toast(T('Mets d’abord une limite de dépense par mois.'), 'error');
        ext.openDialog({eyebrow: T('IA EN LIGNE'), title: `🤖 ${T('Allumer l’IA en ligne ?')}`, wide: true, submitLabel: T('Allumer'),
            body: `<div class="iael-act"><p>${esc(T('Avant d’allumer, lis tout : c’est le seul service de l’app qui envoie tes documents à une entreprise, contre de l’argent.'))}</p>
                ${warningsHtml(s)}<h4>${esc(T(p?.label || ''))}</h4>${rulesHtml(p)}
                <p>${esc(T('Limite de dépense : {l} par mois ; au-delà, l’IA en ligne se coupe toute seule.', {l: money(s.limit, s.currency)}))}</p>
                <p class="ui-hint">${esc(T('Conseil : l’IA de ton ordinateur (Ollama, gratuite, rien ne part) reste le choix par défaut partout.'))}</p>
                <label class="checkbox-line iael-ack"><input type="checkbox" data-iael-ack required> <b>${esc(T('J’ai compris'))}</b></label></div>`,
            onSubmit: async f => {
                if (!f.querySelector('[data-iael-ack]').checked) { toast(T('Coche d’abord « J’ai compris ».'), 'error'); return false; }
                const r = await post('iael_save', {enabled: true, ack: true}); ST = r; drawSettings(host);
                A().undoToast?.(T('IA en ligne allumée.'), {icon: '🤖', undo: async () => { ST = await post('iael_save', {enabled: false}); drawSettings(host); }});
                return true;
            }});
    }

    function priceRow(r, i, s) {
        const opts = Object.entries(s.providers).map(([k, p]) => `<option value="${esc(k)}"${k === r.provider ? ' selected' : ''}>${esc(T(p.label))}</option>`).join('');
        return `<tr data-iael-prow="${i}"><td><select data-f="provider" aria-label="${esc(T('Fournisseur'))}">${opts}</select></td><td><input data-f="model" value="${esc(r.model)}" aria-label="${esc(T('Modèle', {ctx: 'model'}))}" data-i18n-off></td>
            <td><input data-f="in" type="number" min="0" step="0.01" value="${esc(r.in ?? '')}" aria-label="${esc(T('Prix lu, par million de jetons'))}"></td><td><input data-f="out" type="number" min="0" step="0.01" value="${esc(r.out ?? '')}" aria-label="${esc(T('Prix écrit, par million de jetons'))}"></td>
            <td><input data-f="img" type="number" min="0" step="1" value="${esc(r.img ?? '')}" aria-label="${esc(T('Jetons par image, au plus'))}"></td><td><input data-f="read_on" type="date" value="${esc(r.read_on || '')}" aria-label="${esc(T('Lu le'))}"><input data-f="url" type="hidden" value="${esc(r.url || '')}"></td>
            <td>${link(r.url || s.providers[r.provider]?.pricing, T('à vérifier'))} <button type="button" class="icon-button" data-iael-pdel="${i}" title="${esc(T('Retirer la ligne'))}" aria-label="${esc(T('Retirer la ligne'))}">🗑</button></td></tr>`;
    }

    function drawSettings(host) {
        const s = ST; if (!host || !s) return;
        if (s.guest) { host.innerHTML = `<h3>🤖 ${esc(T('IA en ligne'))}</h3><p class="muted">${esc(T('Invités, mode consultation, kiosque : jamais d’IA en ligne.'))}</p>`; return; }
        const p = s.providers[s.provider], cur = s.currency || 'USD', m = s.month || {};
        const provRadios = Object.entries(s.providers).map(([k, x]) => `<label class="iael-prov"><input type="radio" name="iael_provider" value="${esc(k)}"${k === s.provider ? ' checked' : ''}> <b>${esc(T(x.label))}</b>${x.host ? ` <code>${esc(x.host)}</code>` : ''}
            <span class="pc"><span class="ok">✓ ${esc(T(PC[k][0]))}</span> · <span class="ko">✗ ${esc(T(PC[k][1]))}</span></span>
            ${k === 'compatible' ? '' : `<small class="muted">🔑 ${esc(x.has_key ? T('clé présente dans « Mes clés »') : T('pas de clé'))}${x.key_url ? ' · ' + link(x.key_url, T('obtenir une clé développeur')) : ''}</small>`}</label>`).join('');
        const models = p.models || [];
        const keyLine = s.key_store ? (p.has_key || s.provider === 'compatible' ? `✓ ${esc(T('Clé trouvée dans « 🔑 Mes clés »'))}` : `${esc(T('Aucune clé pour ce service.'))}`)
            : esc(T('« 🔑 Mes clés » (le coffre chiffré unique des clés) n’est pas encore là : l’IA en ligne attend ta clé.'));
        const journal = (s.journal || []).slice(0, 60);
        host.innerHTML = `<h3>🤖 ${esc(T('IA en ligne avec ta propre clé'))} <span class="ui-badge ${s.enabled ? 'is-green' : ''}">${esc(s.enabled ? T('allumée') : T('éteinte'))}</span></h3>
            <p>${esc(T('Plus forte que l’IA de ton ordinateur pour lire un acte difficile ou résumer. Au choix : Claude, ChatGPT, Mistral, ou ton propre serveur. L’IA de ton ordinateur (Ollama, logiciel libre) reste le choix par défaut.'))}</p>
            <p class="pc"><span class="ok">✓ ${esc(T('plus fort pour les écritures difficiles'))}</span> · <span class="ko">✗ ${esc(T('propriétaire, payant, et tes documents quittent l’ordinateur'))}</span></p>
            ${s.enabled ? `<p>${esc(T('{p} · modèle {m} · ce mois : {s} sur {l}', {p: T(p.label), m: s.model, s: money(m.spent, cur), l: money(m.limit, cur)}))}</p>${s.ready ? '' : notice('warn', esc(T('Pas prêt : vérifie la clé, le modèle, le tarif et la limite ci-dessous.')))}<div class="iael-row"><button type="button" class="button small secondary" data-iael-off>⏻ ${esc(T('Éteindre'))}</button></div>` : ''}
            <details class="iael-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                <div class="iael-why"><b>⚠️ ${esc(T('Les avertissements'))}</b>${warningsHtml(s)}</div>
                <p class="iael-meta"><b>${esc(T('Clé :'))}</b> ${esc(T('une clé « développeur » payée à l’usage (un abonnement Claude Pro ou ChatGPT Plus ne suffit pas)'))} · <b>${esc(T('Licence :'))}</b> ${esc(T('services propriétaires'))}</p>
                <p class="iael-meta"><b>${esc(T('Ce qui part :'))}</b> ${esc(T('le texte ou l’image que tu envoies, et rien d’autre'))}</p>
                <fieldset class="iael-f"><legend>${esc(T('Fournisseur'))}</legend>${provRadios}</fieldset>
                <div class="iael-f"><label>${esc(T('Modèle', {ctx: 'model'}))} <input data-iael="model" list="iael-models" value="${esc(s.model)}" data-i18n-off></label><datalist id="iael-models">${models.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
                    <button type="button" class="button small secondary" data-iael-models>↻ ${esc(T('Lister les modèles du service'))}</button><small class="muted">${esc(T('seule ta clé part (aucun document)'))}</small></div>
                ${s.provider === 'compatible' ? `<div class="iael-f"><label>${esc(T('Adresse de ton serveur'))} <input data-iael="base_url" type="url" placeholder="https://mon-serveur.example" value="${esc(s.base_url)}"></label>
                    <label class="checkbox-line"><input type="checkbox" data-iael="private_net"${s.private_net ? ' checked' : ''}> ${esc(T('Serveur de mon réseau'))} <span class="pc"><span class="ok">✓ ${esc(T('un serveur de la maison (192.168…) est permis'))}</span> · <span class="ko">✗ ${esc(T('à cocher seulement si c’est bien le tien'))}</span></span></label></div>` : ''}
                <div class="iael-f"><label>${esc(T('Limite de dépense par mois (obligatoire)'))} <input data-iael="limit" type="number" min="0" step="0.5" value="${esc(s.limit || '')}" required></label>
                    <label>${esc(T('Monnaie'))} <input data-iael="currency" maxlength="3" size="4" value="${esc(cur)}"></label></div>
                <p class="iael-meta">🔑 ${keyLine} ${ext.mesCles?.open ? `<button type="button" class="button small secondary" data-iael-keys>🔑 ${esc(T('Mes clés'))}</button>` : ''}</p>
                <div class="iael-f"><b>${esc(T('Ses règles'))}</b>${rulesHtml(p)}${p.links?.length ? `<p class="iael-links">${p.links.map(([l, u]) => link(u, T(l))).join(' · ')}</p>` : ''}</div>
                <h4>💶 ${esc(T('Tarifs (par million de jetons)'))}</h4><p class="ui-hint">${esc(T('Les prix changent : ce tableau est le tien. Prérempli avec les pages officielles (date de lecture) ; vérifie-les ↗ et corrige-les.'))}</p>
                <div class="cplus-scroll iael-scroll"><table class="data-table iael-prices"><thead><tr><th>${esc(T('Fournisseur'))}</th><th>${esc(T('Modèle', {ctx: 'model'}))}</th><th>${esc(T('Lu'))}</th><th>${esc(T('Écrit'))}</th><th>${esc(T('Jetons par image'))}</th><th>${esc(T('Lu le'))}</th><th></th></tr></thead>
                    <tbody>${(s.prices || []).map((r, i) => priceRow(r, i, s)).join('')}</tbody></table></div>
                <div class="iael-row"><button type="button" class="button small secondary" data-iael-padd>＋ ${esc(T('Ajouter une ligne'))}</button><button type="button" class="button small" data-iael-save>${esc(T('Enregistrer'))}</button>
                    ${s.enabled ? '' : `<button type="button" class="button small" data-iael-on>🤖 ${esc(T('Allumer l’IA en ligne…'))}</button>`}</div>
                <h4>🧾 ${esc(T('Journal : ce qui est parti, quand, chez qui, combien'))}</h4><p class="ui-hint">${esc(T('Sans le contenu. Gardé sur cet ordinateur (jamais dans la base, les sauvegardes ni les exports).'))}</p>
                ${journal.length ? `<div class="cplus-scroll iael-scroll"><table class="data-table iael-journal"><thead><tr><th>${esc(T('Quand'))}</th><th>${esc(T('Chez qui'))}</th><th>${esc(T('Quoi'))}</th><th>${esc(T('Jetons'))}</th><th>${esc(T('Combien'))}</th></tr></thead><tbody>
                    ${journal.map(r => `<tr><td>${esc(new Date(r.at).toLocaleString(document.documentElement.lang || 'fr'))}</td><td>${esc(r.host)}${r.model ? ` <small class="muted">${esc(r.model)}</small>` : ''}</td><td>${esc(T(TASK[r.task] || r.task))}${r.ok ? '' : ` <small class="muted">⛔ ${esc(r.code || '')}</small>`}</td><td>${esc(r.in || 0)} / ${esc(r.out || 0)}</td><td>${esc((r.estimated ? '≤ ' : '') + money(r.cost, cur))}</td></tr>`).join('')}</tbody></table></div>`
                    : `<p class="muted">${esc(T('Rien n’est parti.'))}</p>`}
            </details>`;
    }
    function collect(host) {
        const v = k => host.querySelector(`[data-iael="${k}"]`);
        const prices = [...host.querySelectorAll('[data-iael-prow]')].map(tr => Object.fromEntries([...tr.querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value])));
        const o = {provider: host.querySelector('[name="iael_provider"]:checked')?.value || ST.provider, model: v('model')?.value.trim() || '', limit: v('limit')?.value || 0, currency: v('currency')?.value || 'USD', prices};
        if (v('base_url')) { o.base_url = v('base_url').value.trim(); o.private_net = !!v('private_net')?.checked; }
        return o;
    }
    async function mountSettings(host) {
        if (!host) return;
        host.innerHTML = root.LCNDA_UI?.spinner ? root.LCNDA_UI.spinner(T('Chargement…')) : '…';
        await state(true); drawSettings(host);
        if (host.dataset.iaelOn) return; host.dataset.iaelOn = '1';
        host.addEventListener('change', async e => {
            if (e.target.name !== 'iael_provider') return;
            const before = {...ST}; const pid = e.target.value, models = ST.providers[pid]?.models || [];
            try { ST = await post('iael_save', {provider: pid, model: models[0] || ''}); drawSettings(host); host.querySelector('details.iael-adv').open = true;
                A().undoToast?.(T('Fournisseur : {p}', {p: T(ST.providers[pid].label)}), {icon: '🤖', undo: async () => { ST = await post('iael_save', {provider: before.provider, model: before.model}); drawSettings(host); }}); }
            catch (err) { toast(err.message, 'error'); }
        });
        host.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            const reopen = () => { const d = host.querySelector('details.iael-adv'); if (d) d.open = true; };
            try {
                if (b.matches('[data-iael-on]')) return activate(host);
                if (b.matches('[data-iael-keys]')) return ext.mesCles?.open?.({focus: ST.providers[ST.provider]?.service || ''});
                if (b.matches('[data-iael-off]')) { ST = await post('iael_save', {enabled: false}); drawSettings(host);
                    A().undoToast?.(T('IA en ligne éteinte.'), {icon: '🤖', undo: async () => { ST = await post('iael_save', {enabled: true, ack: true}); drawSettings(host); }}); return; }
                if (b.matches('[data-iael-save]')) { const before = {...ST}; ST = await post('iael_save', collect(host)); drawSettings(host); reopen();
                    A().undoToast?.(T('Réglage de l’IA en ligne enregistré.'), {icon: '🤖', undo: async () => { if (before) { ST = await post('iael_save', {provider: before.provider, model: before.model, limit: before.limit, currency: before.currency, prices: before.prices, ...(before.provider === 'compatible' ? {base_url: before.base_url, private_net: before.private_net} : {})}); drawSettings(host); reopen(); } }}); return; }
                if (b.matches('[data-iael-padd]')) { ST.prices = [...collect(host).prices, {provider: ST.provider, model: host.querySelector('[data-iael="model"]')?.value || '', in: '', out: '', img: '', read_on: '', url: ST.providers[ST.provider]?.pricing || ''}]; drawSettings(host); reopen(); return; }
                if (b.dataset.iaelPdel != null) { const all = collect(host).prices, i = Number(b.dataset.iaelPdel), gone = all[i]; ST.prices = all.filter((_, j) => j !== i); drawSettings(host); reopen();
                    A().undoToast?.(T('Ligne retirée (pas encore enregistrée).'), {undo: () => { ST.prices.splice(i, 0, gone); drawSettings(host); reopen(); }}); return; }
                if (b.matches('[data-iael-models]')) { busy(b, true); const r = await post('iael_models', {provider: ST.provider}); ST = await state(true); drawSettings(host); reopen(); toast(T('{n} modèles trouvés.', {n: r.models.length})); }
            } catch (err) { busy(b, false); toast(err.message, 'error'); }
        });
    }

    ext.iaEnLigne = {mountSettings, run, deep, translate, summary, markHtml, markText, state, activate: () => activate(null)};
})(window);
