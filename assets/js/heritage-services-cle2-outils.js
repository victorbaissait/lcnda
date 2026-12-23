/* LCNDA — 🔑 Services avec ma clé, SÉRIE 2 : les branchements dans les écrans qui existent déjà (rien n’est refait).
 *  ✍️ LanguageTool : un moteur de plus à côté du correcteur (Réglages → Accessibilité → « 🔤 Correcteur d’orthographe »,
 *     app-manques-saisie.js) ; un petit bouton « ✍️ Relire » près d’un long texte (récit, biographie, livre) quand il est prêt.
 *  🎙 Transcription : « 🖥 Sur mon serveur » dans la fenêtre « 🎙 Transcrire un enregistrement » (app-outils-b-transcrire.js),
 *     à côté du whisper de l’ordinateur.
 *  🌦 NOAA : une ligne de plus dans la fenêtre « Météo d’autrefois » d’un événement (heritage-meteo.js), sur un clic.
 *  🏛 Paris Musées : le lien ↗ avec les mots cherchés (heritage-enquete-photo-aides.js, « Dater par la mode ») ; et « 🔎 Fonds en
 *     ligne » quand un service de recherche est prêt.
 *  🚗 OpenRouteService : « 🚗 Trajets des foyers » dans le menu ⋯ d’une cousinade (heritage-cousinade.js) : la ville de départ de
 *     chaque foyer est TAPÉE ici (jamais tirée des fiches), trouvée sur l’ordinateur ; seules des positions partent.
 */
(() => {
    'use strict';
    if (window.LCNDA_EXT?.sc2Outils) return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const S = () => ext.sc2 || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, t) => A().toast?.(m, t);
    const ready = id => !!S().ready?.(id) && !S().ro?.();

    /* ═════════════ ✍️ LanguageTool ═════════════ */
    const personIdsNear = el => { const ids = new Set(); const p = Number(A().state?.currentPersonId); if (p) ids.add(p); el?.closest?.('[data-person-id]') && ids.add(Number(el.closest('[data-person-id]').dataset.personId)); return [...ids].filter(Boolean); };
    function relire(ta = null) {
        if (!ready('languagetool')) return S().open?.('languagetool');
        const text0 = ta ? ta.value : '';
        S().dialog({eyebrow: i18n('✍️ LANGUAGETOOL'), title: i18n('Relire l’orthographe'), cls: 'modal-l', body: `
            <p class="sc2-muted">📤 ${esc(i18n('Ce qui part : le texte relu. Refusé s’il nomme une personne vivante, sauf vers ton propre serveur ; jamais une fiche confidentielle.'))}</p>
            <textarea class="sc2-lt-text" data-lt-text rows="8" spellcheck="false">${esc(text0)}</textarea>
            <div class="sc2-row"><select data-lt-lang>${[['fr', 'Français'], ['en-US', 'English'], ['es', 'Español'], ['de-DE', 'Deutsch'], ['it', 'Italiano'], ['pt-PT', 'Português'], ['pl-PL', 'Polski'], ['nl', 'Nederlands'], ['auto', 'Deviner la langue']].map(([v, l]) => `<option value="${v}">${esc(v === 'auto' ? i18n(l) : l)}</option>`).join('')}</select>
            <button type="button" class="button" data-lt-go>✍️ ${esc(i18n('Relire', {ctx: 'orthographe'}))}</button>${ta ? `<button type="button" class="button secondary" data-lt-back>↩ ${esc(i18n('Remettre le texte corrigé'))}</button>` : ''}</div>
            <ol class="sc2-lt" data-lt-out></ol>`, onOpen: (d, body) => {
            const $ = s => body.querySelector(s); let matches = [];
            const lang = (window.LCNDA_I18N?.lang || 'fr'); const sel = $('[data-lt-lang]'); if ([...sel.options].some(o => o.value.startsWith(lang))) sel.value = [...sel.options].find(o => o.value.startsWith(lang)).value;
            const paint = () => { const t = $('[data-lt-text]').value;
                $('[data-lt-out]').innerHTML = matches.length ? matches.map((m, i) => `<li><q>${esc(t.substr(m.offset, m.length))}</q> — ${esc(m.message)} ${m.replacements.map((r, k) => `<button type="button" class="button small secondary" data-lt-fix="${i}:${k}">${esc(r || '∅')}</button>`).join(' ')}</li>`).join('') : `<li class="sc2-ok">✓ ${esc(i18n('Rien à signaler.'))}</li>`; };
            $('[data-lt-go]').addEventListener('click', async () => {
                $('[data-lt-out]').innerHTML = `<li>${esc(i18n('Relecture…'))}</li>`;
                try { const r = await S().post('sc2_lt_check', {text: $('[data-lt-text]').value, lang: sel.value, person_ids: personIdsNear(ta)}); matches = r.matches; paint(); }
                catch (e) { $('[data-lt-out]').innerHTML = `<li class="sc2-err">${esc(e.message)}</li>`; }
            });
            body.addEventListener('click', e => {
                const f = e.target.closest('[data-lt-fix]');
                if (f) { const [i, k] = f.dataset.ltFix.split(':').map(Number), m = matches[i], tx = $('[data-lt-text]'), rep = m.replacements[k] || '';
                    tx.value = tx.value.slice(0, m.offset) + rep + tx.value.slice(m.offset + m.length);
                    const delta = rep.length - m.length; matches = matches.filter((_, j) => j !== i).map(x => (x.offset > m.offset ? {...x, offset: x.offset + delta} : x)); paint(); return; }
                if (e.target.closest('[data-lt-back]') && ta) { const before = ta.value, after = $('[data-lt-text]').value; ta.value = after; ta.dispatchEvent(new Event('input', {bubbles: true}));
                    (A().undoToast || toast)(i18n('Texte corrigé remis à sa place.'), {undo: () => { ta.value = before; ta.dispatchEvent(new Event('input', {bubbles: true})); }}); d.close(); }
            });
        }});
    }
    // le petit bouton près d’un long texte (seulement quand LanguageTool est prêt)
    let btn = null, target = null;
    const hideBtn = () => { btn?.remove(); btn = null; target = null; };
    document.addEventListener('focusin', e => {
        const ta = e.target;
        if (!(ta instanceof HTMLTextAreaElement) || ta.closest('.sc2-dialog') || ta.readOnly || ta.disabled || (ta.rows || 0) < 4 || !ready('languagetool')) return;
        hideBtn(); target = ta;
        btn = document.createElement('button'); btn.type = 'button'; btn.className = 'button small secondary sc2-lt-btn'; btn.textContent = `✍️ ${i18n('Relire', {ctx: 'orthographe'})}`; btn.title = i18n('Relire avec LanguageTool');
        btn.addEventListener('mousedown', ev => ev.preventDefault());
        btn.addEventListener('click', () => { const t = target; hideBtn(); relire(t); });
        ta.insertAdjacentElement('afterend', btn);
    });
    document.addEventListener('focusout', e => { if (e.target === target) setTimeout(() => { if (document.activeElement !== btn) hideBtn(); }, 150); });
    // dans le panneau du correcteur : LanguageTool, un moteur de plus
    new MutationObserver(() => {
        const box = document.getElementById('lcms-spell'); if (!box || box.querySelector('[data-sc2-ltline]') || !S().state) return;
        const p = document.createElement('div'); p.dataset.sc2Ltline = '1'; p.className = 'sc2-ltline';
        p.innerHTML = `<p><b>✍️ LanguageTool</b> — ${esc(i18n(ready('languagetool') ? 'prêt : un bouton « ✍️ Relire » apparaît près des longs textes (récits, biographies, livres).' : 'un correcteur bien plus fin (accords, répétitions), sur ton serveur ou avec la clé du service.'))}</p>${S().pc ? S().pc('bien plus fin que le correcteur du système', 'le texte part vers le serveur choisi') : ''}<button type="button" class="button small secondary">🔑 ${esc(i18n('Régler LanguageTool'))}</button>`;
        p.querySelector('button').addEventListener('click', () => S().open('languagetool'));
        box.appendChild(p);
    }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════════ 🎙 Transcription sur mon serveur ═════════════ */
    function txMount(root, {getSrc, getMedia, setLines, lang, stat}) {
        if (!ready('transcription')) return;
        const row = root.querySelector('[data-ob-act="go"]')?.parentElement; if (!row || row.querySelector('[data-sc2-tx]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.sc2Tx = '1'; b.textContent = `🖥 ${i18n('Sur mon serveur')}`;
        b.title = i18n('Envoyer le son à ton serveur de transcription (Speaches, whisper-server)');
        row.appendChild(b);
        b.addEventListener('click', async () => {
            const src = getSrc(), media = getMedia(); if (!src && !media) return toast(i18n('Choisis d’abord un son.'), 'error');
            b.disabled = true; stat(i18n('Envoi à ton serveur de transcription…'));
            try {
                const l = String(lang() || '').split('-')[0], csrf = A().state?.csrf || '';
                let r;
                if (media?.id) r = await S().post('sc2_transcribe', {media_id: media.id, lang: l === 'auto' ? '' : l});
                else { const fd = new FormData(); fd.append('file', src, src.name || 'son.webm'); fd.append('data', JSON.stringify({lang: l === 'auto' ? '' : l})); fd.append('csrf', csrf);
                    const resp = await fetch('api.php?action=sc2_transcribe', {method: 'POST', body: fd, headers: {'X-CSRF-Token': csrf, Accept: 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
                    const j = await resp.json().catch(() => ({error: i18n('Réponse illisible du serveur')})); if (!resp.ok || j.error) throw new Error(j.error || `HTTP ${resp.status}`); r = j.result; }
                setLines(r.lines || []); stat(i18n('✓ Fini : {n} passages, transcrits par ton serveur. Relis et corrige si besoin.', {n: (r.lines || []).length}), 'ob-ok');
            } catch (e) { stat(i18n('La transcription n’a pas pu se faire : {e}', {e: e.message}), 'ob-err'); }
            b.disabled = false;
        });
    }

    /* ═════════════ 🌦 NOAA dans la fenêtre du jour ═════════════ */
    function noaaInto(body, r) {
        if (!ready('noaa') || !r?.event_id || body.querySelector('[data-sc2-noaa]')) return;
        const box = document.createElement('div'); box.className = 'sc2-noaa'; box.dataset.sc2Noaa = '1';
        box.innerHTML = `<button type="button" class="button small secondary">🌦 ${esc(i18n('NOAA : la station la plus proche ce jour-là'))}</button><p class="sc2-muted">📤 ${esc(i18n('Ce qui part : la position (arrondie) et la date.'))}</p>`;
        body.appendChild(box);
        box.querySelector('button').addEventListener('click', async ev => {
            ev.currentTarget.disabled = true;
            try { const x = await A().api('sc2_noaa_event', {id: r.event_id});
                const d = x.day || {}, n = v => (v == null ? '—' : String(v).replace('.', ','));
                box.innerHTML = x.ok ? `<p><b>🌦 ${esc(x.station)}</b> (${esc(i18n('{k} km', {k: String(x.km).replace('.', ',')}))}) — ${esc(i18n('min. {a} °C · max. {b} °C · pluie {c} mm', {a: n(d.tn), b: n(d.tx), c: n(d.rr)}))}${d.sn ? ` · ${esc(i18n('neige {s} mm', {s: n(d.sn)}))}` : ''}</p><p class="sc2-muted">${esc(x.source)} · ${esc(x.licence)} ${S().ext_a(x.url, i18n('Source ↗'))}</p>`
                    : `<p class="sc2-muted">${esc(x.why)}</p>`; }
            catch (e) { box.innerHTML = `<p class="sc2-err">${esc(e.message)}</p>`; }
        });
    }

    /* ═════════════ 🏛 Paris Musées (lien) et fonds en ligne ═════════════ */
    const parisUrl = q => `https://www.parismuseescollections.paris.fr/fr/recherche${q ? `?keys=${encodeURIComponent(q)}` : ''}`;
    const parisLink = q => window.open(parisUrl(q), '_blank', 'noopener,noreferrer');
    function fondsHtml(q = '') {
        if (S().ro?.()) return '';
        const on = (S().SEARCH || []).some(ready);
        return `${S().ext_a ? S().ext_a(parisUrl(q), 'Paris Musées') : ''}${on ? ` <button type="button" class="button small secondary" data-sc2-fonds="${esc(q)}">🔎 ${esc(i18n('Fonds en ligne'))}</button>` : ''}`;
    }
    document.addEventListener('click', e => { const b = e.target.closest('[data-sc2-fonds]'); if (b) { e.preventDefault(); S().search?.('', b.dataset.sc2Fonds || ''); } });

    /* ═════════════ 🚗 Trajets des foyers (cousinade) ═════════════ */
    let lastCous = null;
    const tripsMenuHtml = d => { lastCous = d; return ready('ors') ? `<button type="button" data-sc2-trips>🚗 ${esc(i18n('Trajets des foyers'))}</button>` : ''; };
    document.addEventListener('click', e => { if (e.target.closest('[data-sc2-trips]')) trips(lastCous); });
    function trips(cous = null) {
        if (!ready('ors')) return S().open?.('ors');
        let names = [];
        try { const C = window.LCNDA_COUSINADE; names = cous?.guests && C?.foyers ? C.foyers(cous.guests).map(f => f.name) : []; } catch (_) { names = []; }
        if (!names.length) names = [''];
        S().dialog({eyebrow: i18n('🚗 TRAJETS'), title: i18n('Trajets des foyers'), cls: 'modal-l', body: `
            <p class="sc2-muted">📤 ${esc(i18n('Ce qui part : des positions seulement. Tape la ville de départ de chaque foyer (jamais prise dans les fiches) : elle est trouvée sur cet ordinateur, puis seule sa position part vers ton serveur.'))}</p>
            <label class="sc2-field">${esc(i18n('Lieu de la cousinade'))}<input data-tr-dest value="${esc(cous?.place_text || '')}" placeholder="${esc(i18n('ex. Tulle, ou 45.27, 1.77'))}"></label>
            <table class="sc2-trips"><thead><tr><th>${esc(i18n('Foyer'))}</th><th>${esc(i18n('Ville de départ'))}</th><th></th></tr></thead><tbody data-tr-rows>${names.map(n => rowHtml(n)).join('')}</tbody></table>
            <div class="sc2-row"><button type="button" class="button small secondary" data-tr-add>＋ ${esc(i18n('Un foyer'))}</button><button type="button" class="button" data-tr-go>🚗 ${esc(i18n('Calculer'))}</button></div><div data-tr-out></div>`, onOpen: (d, body) => {
            const $ = s => body.querySelector(s);
            body.addEventListener('click', async e => {
                if (e.target.closest('[data-tr-add]')) return $('[data-tr-rows]').insertAdjacentHTML('beforeend', rowHtml(''));
                const del = e.target.closest('[data-tr-del]'); if (del) return del.closest('tr').remove();
                if (e.target.closest('[data-tr-print]')) return printPlan($('[data-tr-out]'));
                if (!e.target.closest('[data-tr-go]')) return;
                const from = [...body.querySelectorAll('[data-tr-rows] tr')].map(tr => ({label: tr.querySelector('[data-tr-label]').value.trim(), place: tr.querySelector('[data-tr-place]').value.trim()})).filter(x => x.place);
                $('[data-tr-out]').innerHTML = `<p>${esc(i18n('Calcul…'))}</p>`;
                try { const r = await S().post('sc2_ors_trips', {from, to: {place: $('[data-tr-dest]').value.trim()}}); $('[data-tr-out]').innerHTML = resultHtml(r); }
                catch (err) { $('[data-tr-out]').innerHTML = `<p class="sc2-err">${esc(err.message)}</p>`; }
            });
        }});
    }
    const rowHtml = n => `<tr><td><input data-tr-label value="${esc(n)}" aria-label="${esc(i18n('Foyer'))}"></td><td><input data-tr-place placeholder="${esc(i18n('Ville'))}" aria-label="${esc(i18n('Ville de départ'))}"></td><td><button type="button" class="icon-button small" data-tr-del aria-label="${esc(i18n('Retirer'))}">×</button></td></tr>`;
    const hm = m => (m == null ? '—' : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`);
    function resultHtml(r) {
        const rows = r.rows.map(x => `<tr><td>${esc(x.label)}</td><td>${esc(hm(x.min))}</td><td>${x.km == null ? '—' : esc(String(x.km).replace('.', ','))} km</td></tr>`).join('');
        const groups = r.groups.map(g => `<li>🚙 ${esc(r.rows[g.driver].label)} → ${g.with.map(k => esc(r.rows[k].label)).join(', ')}</li>`).join('');
        const steps = r.steps.map(s => `<li>${esc(s.text)} <small>(${esc(String(s.km).replace('.', ','))} km)</small></li>`).join('');
        return `<div class="sc2-plan" data-sc2-plan><h3>${esc(i18n('Temps de route'))}</h3><table class="sc2-trips"><thead><tr><th>${esc(i18n('Foyer'))}</th><th>${esc(i18n('Durée'))}</th><th>${esc(i18n('Distance'))}</th></tr></thead><tbody>${rows}</tbody></table>
            ${groups ? `<h3>${esc(i18n('Covoiturages possibles (détour de 20 min au plus)'))}</h3><ul>${groups}</ul>` : ''}
            ${steps ? `<h3>${esc(i18n('Plan d’accès depuis {f}', {f: r.rows[r.plan_from]?.label || ''}))}</h3><ol>${steps}</ol>` : ''}<p class="sc2-muted">${esc(r.attribution)}</p></div>
            <button type="button" class="button small secondary" data-tr-print>🖨 ${esc(i18n('Imprimer le plan d’accès'))}</button>`;
    }
    function printPlan(box) {
        const plan = box.querySelector('[data-sc2-plan]'); if (!plan) return;
        const doc = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(i18n('Plan d’accès'))}</title><style>body{font:14px/1.45 system-ui,sans-serif;color:#000}table{border-collapse:collapse}td,th{border:1px solid #000;padding:4px 8px;text-align:left}</style></head><body>${plan.outerHTML}</body></html>`;
        if (window.LCNDA_UI?.printDocument) return window.LCNDA_UI.printDocument(doc);
        window.print(); // secours
    }

    ext.sc2Outils = {relire, txMount, noaaInto, fondsHtml, parisLink, parisUrl, trips, tripsMenuHtml};
})();
