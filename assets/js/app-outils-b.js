/* LCNDA — 🧰 Petits outils, lot B (maquette approuvée docs/design/petits-outils.html, partie 4 : « les outils qui manquent vraiment »).
 *  Ce fichier : le socle commun (ext.outilsB) et l'inscription des 7 outils dans la page 🧰 Petits outils (app-petits-outils.js,
 *  par sa file « _pending » si elle n'est pas encore là), puis trois outils :
 *   🔢 Numéros de généalogie — Sosa ↔ d'Aboville de la même personne (les numéros que l'app calcule déjà : genealogie-sosa-map et
 *      genealogie-daboville-map, ou une racine d'Aboville prise le temps du calcul, par l'appel « daboville_map » qui ne fait que lire) ;
 *      chiffres romains ↔ arabes (avec les formes des actes : « iiij », « vj », « iiijxx ») ; mois abrégés « 7bre, 8bre, 9bre, Xbre »
 *      → le mois (la même règle que l'aide à la lecture, app-aide-lecture.js, et la date entière par LCNDA_APP.freeDateToIso).
 *      L'onglet 🔢 Sosa de la Calculette reste où il est (bouton pour y aller).
 *   🎨 Palette d'une image — 5 à 10 couleurs (k-moyennes sur l'ordinateur), hex / RVB / TSL, ⧉ copier, « Utiliser dans mes couleurs »
 *      (les couleurs récentes du sélecteur commun : UI.rememberColor → genealogie-recent-colors), ⤓ nuancier PNG, 📐 atelier.
 *   ⏳ Compte à rebours — durée libre, plusieurs à la fois, nommés, sonnerie douce fabriquée (WebAudio, aucun fichier), continue quand
 *      on change d'écran et après un rechargement de la page (sessionStorage, le temps de la session) ; « jusqu'à une date » reprend
 *      le widget de bureau ⏳ (heritage-desk-widgets.js : ext.deskWidgets.toIso / openDialog('countdown')). Le minuteur 25 / 5 reste.
 *  Les autres : app-outils-b-qr.js (▦ créer, 📷 lire), app-outils-b-regarder.js (👁), app-outils-b-transcrire.js (🎙).
 *  Règle : chaque choix a sa ligne « ✓ avantage · ✗ inconvénient » ; réglages fins sous « ⚙️ Réglages avancés ▸ », fermés au départ.
 *  Rien n'est envoyé en ligne ; rien n'est rangé sans un clic. Réglages : genealogie-outils-b (défaut du site possible).
 *  Styles : assets/css/outils-b.css. Essai : tests/test-outils-b.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : String(s)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const KEY = 'genealogie-outils-b';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const pref = (part, d = {}) => { const v = prefs()[part]; return v && typeof v === 'object' ? {...d, ...v} : {...d}; };
    const setPref = (part, val) => { try { const p = prefs(); p[part] = {...(p[part] || {}), ...val}; localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} };
    const num = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr-FR');
    const size = n => (n >= 1048576 ? T('{n} Mo', {n: (n / 1048576).toLocaleString('fr-FR', {maximumFractionDigits: 1})}) : T('{n} Ko', {n: Math.max(1, Math.round(n / 1024)).toLocaleString('fr-FR')}));

    /* ═════ morceaux communs ═════ */
    /** la ligne « ✓ avantage · ✗ inconvénient » d'un choix */
    const pc = (pro, con) => `<small class="ob-pc">✓ ${esc(T(pro))} · ✗ ${esc(T(con))}</small>`;
    /** « ⚙️ Réglages avancés ▸ », fermé au départ */
    const adv = inner => `<details class="ob-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} <span class="ob-car" aria-hidden="true">▸</span></summary>${inner}</details>`;
    /** un choix en boutons (role=radio) : items [[valeur, libellé, titre]] */
    const seg = (name, items, cur, label) => `<span class="ob-seg" role="radiogroup" aria-label="${esc(T(label || ''))}" data-ob-seg="${esc(name)}">${items.map(([v, l, tip]) => `<button type="button" role="radio" aria-checked="${String(v) === String(cur)}" aria-pressed="${String(v) === String(cur)}" data-v="${esc(v)}"${tip ? ` title="${esc(T(tip))}"` : ''}>${esc(T(l))}</button>`).join('')}</span>`;
    const segVal = (root, name) => root.querySelector(`[data-ob-seg="${name}"] [aria-pressed="true"]`)?.dataset.v ?? '';
    function bindSegs(root, onChange) {
        root.addEventListener('click', e => { const b = e.target.closest('[data-ob-seg] button'); if (!b || !root.contains(b)) return;
            b.parentElement.querySelectorAll('button').forEach(x => { const on = x === b; x.setAttribute('aria-pressed', String(on)); x.setAttribute('aria-checked', String(on)); });
            onChange?.(b.parentElement.dataset.obSeg, b.dataset.v); });
        root.addEventListener('keydown', e => { const b = e.target.closest?.('[data-ob-seg] button'); if (!b || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault();
            const all = [...b.parentElement.querySelectorAll('button')], n = all[(all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; n.focus(); n.click(); });
    }
    /** la fenêtre d'un outil (même allure que les autres) ; Entrée dans un champ ne la ferme pas */
    function dialog({title, body, onOpen, cls = ''}) {
        const open = ext.openDialog;
        if (!open) { toast(T('Cet outil n’est pas encore prêt : réessaie dans un instant.'), 'error'); return null; }
        return open({eyebrow: T('🧰 PETITS OUTILS'), title, wide: true, submitLabel: 'Fermer', body: `<div class="ob ${cls}">${body}</div>`, onSubmit: () => true,
            onOpen: d => { d.classList.add('ob-dlg'); d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox]):not([type=radio]), select')) e.preventDefault(); }); onOpen?.(d, d.querySelector('.ob')); }});
    }
    function download(blob, name) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    }
    const safeName = n => (A().safeExportFilename ? A().safeExportFilename(n, 'outil') : String(n || 'outil').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'outil');
    async function copy(text, what = '') {
        let ok = false;
        try { await navigator.clipboard.writeText(String(text)); ok = true; } catch (_) {
            const ta = document.createElement('textarea'); ta.value = String(text); ta.style.cssText = 'position:fixed;left:-9999px;top:0'; (document.querySelector('dialog[open]:last-of-type') || document.body).appendChild(ta); ta.select();
            try { ok = document.execCommand('copy'); } catch (_) {} ta.remove();
        }
        toast(ok ? T('⧉ Copié : {what}', {what: what || String(text).slice(0, 60)}) : T('Copie impossible : sélectionne le texte et copie-le à la main.'), ok ? 'success' : 'error');
        return ok;
    }
    /** la personne de départ proposée : la fiche ouverte, sinon le Sosa 1 */
    const defaultPerson = () => { const s = A().state || {}; return Number(s.currentPersonId) || Number(A().sosaRootId?.()) || 0; };
    /** demande une fiche (choix unique), puis fn(personId) */
    function askPerson({title, okLabel, run}) {
        const PK = window.LCNDA_PICKER;
        if (!PK?.pickerField || !ext.openDialog) { toast(T('Le choix d’une fiche n’est pas disponible ici.'), 'error'); return; }
        const pid = defaultPerson(), name = pid ? (A().state?.people || []).find(p => Number(p.id) === pid) : null;
        ext.openDialog({eyebrow: T('🧰 PETITS OUTILS'), title, submitLabel: okLabel,
            body: `<div class="ob"><label class="ob-lab">${esc(T('Sur la fiche de'))}</label>${PK.pickerField({name: 'person_id', kind: 'person', value: pid ? {id: pid, title: name ? (A().personName?.(name) || '') : '', kind: 'person'} : null})}</div>`,
            onSubmit: async form => { const id = Number(A().formObject?.(form)?.person_id || form.querySelector('[name=person_id]')?.value || 0); if (!id) { toast(T('Choisis d’abord une fiche.'), 'error'); return false; } await run(id); }});
    }
    /** 📝 garder un texte en note sur une fiche (↶ Annuler) */
    function saveNote({title, body}) {
        if (ro()) return toast(T('En consultation, rien ne s’écrit.'), 'error');
        askPerson({title: `📝 ${T('Garder en note')}`, okLabel: T('Ajouter la note'), run: async pid => {
            const r = await A().api('add_note', {}, {method: 'POST', body: {person_id: pid, title: String(title || '').slice(0, 480), body: String(body || '').slice(0, 199000)}});
            const id = Number(r?.result?.id ?? r?.id ?? 0);
            (A().undoToast || toast)(T('Note ajoutée à la fiche'), id ? {undo: () => A().api('delete_note', {}, {method: 'POST', body: {id}})} : {});
        }});
    }
    /** ＋ un fichier dans mes médias : image, son, vidéo (sans fiche) ; PDF : sur une fiche */
    async function addToMedia(file) {
        if (ro()) return toast(T('En consultation, rien ne s’écrit.'), 'error');
        const PK = window.LCNDA_PICKER || window.LCNDA_MEDIA_PICKER;
        if (/^(image|audio|video)\//.test(file.type) && PK?.importMediaFile) {
            try { const it = await PK.importMediaFile(file, ['image', 'audio', 'video']); const id = Number(it?.id || 0);
                (A().undoToast || toast)(T('« {name} » est dans tes médias.', {name: file.name}), id ? {undo: () => A().api('delete_media', {}, {method: 'POST', body: {media_id: id}})} : {});
            } catch (e) { toast(e.message, 'error'); }
            return;
        }
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
            askPerson({title: `＋ ${T('Ajouter à mes documents')}`, okLabel: T('Ajouter'), run: async pid => {
                const fd = new FormData(); fd.append('person_id', String(pid)); fd.append('title', file.name.replace(/\.[^.]+$/, '')); fd.append('csrf', A().state?.csrf || ''); fd.append('files[]', file, file.name);
                const r = await fetch('upload.php', {method: 'POST', body: fd}), j = await r.json().catch(() => ({}));
                if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible.'));
                const id = Number(j.media?.[0]?.id || 0);
                (A().undoToast || toast)(T('« {name} » est dans tes médias.', {name: file.name}), id ? {undo: () => A().api('delete_media', {}, {method: 'POST', body: {media_id: id}})} : {});
            }});
            return;
        }
        toast(T('Seuls les images, les sons, les vidéos et les PDF entrent dans les médias.'), 'error');
    }
    /** une zone « glisse ou choisis un fichier » qui ne range rien */
    function dropZone({accept = '', text, onFiles}) {
        const z = UI().dropZone ? UI().dropZone({accept, multiple: false, text, hint: T('Rien n’entre dans l’app : le fichier est seulement lu sur cet ordinateur.'), onFiles}) : null;
        if (z) return z;
        const l = document.createElement('label'); l.className = 'ob-card'; l.innerHTML = `<input type="file"${accept ? ` accept="${esc(accept)}"` : ''}> ${esc(text || T('Choisis un fichier'))}`;
        l.querySelector('input').addEventListener('change', e => { const f = [...e.target.files]; if (f.length) onFiles(f); }); return l;
    }
    /** contraste WCAG entre deux couleurs #rrggbb */
    const lum = h => { const c = [1, 3, 5].map(i => parseInt(String(h).slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const toLayout = async ({canvas, title}) => {
        const L = ext.v2bToLayout; if (!L?.image) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        document.querySelectorAll('dialog.ob-dlg[open]').forEach(d => d.close());
        await L.image({src: canvas.toDataURL('image/png'), title, caption: '', w: canvas.width, h: canvas.height});
    };
    const layoutBtn = attr => `<button type="button" class="button small secondary" ${attr}>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`;

    ext.outilsB = Object.assign(ext.outilsB || {}, {T, esc, A, UI, toast, ro, pref, setPref, num, size, pc, adv, seg, segVal, bindSegs, dialog, download, safeName, copy, saveNote, addToMedia, askPerson, dropZone, contrast, toLayout, layoutBtn, KEY});

    /* ═════ 🔢 Numéros de généalogie ═════ */
    const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    const toRoman = n => { n = Math.floor(Number(n)); if (!(n >= 1 && n <= 3999)) return ''; let out = ''; for (const [v, r] of ROMAN) while (n >= v) { out += r; n -= v; } return out; };
    /** « XIV », « mdcclxviii », et les formes des actes : j final (« iiij » = 4, « vj » = 6), « iiijxx » = quatre-vingts (4 × 20) */
    function fromRoman(raw) {
        let s = String(raw || '').trim().toUpperCase().replace(/[\s.]/g, '');
        if (!s || !/^[IVXLCDMJ]+$/.test(s.replace(/XX$/, ''))) return null;
        const hadJ = /J/.test(s);
        s = s.replace(/J/g, 'I');
        const val = t => { const m = {I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000}; let total = 0, prev = 0; for (let i = t.length - 1; i >= 0; i--) { const n = m[t[i]]; if (!n) return null; total += n < prev ? -n : n; prev = Math.max(prev, n); } return total; };
        const n = val(s); if (!n) return null;
        if (toRoman(n) === s) return {n, old: hadJ, canonical: true}; // LXXX = 80, XXX = 30 : l'écriture normale passe d'abord
        // « iiijxx » = 4 × 20 : un petit nombre (1 à 19) suivi de « xx », qui ne s'écrit pas ainsi en chiffres romains modernes
        const vingt = /^([IVX]+)XX$/.exec(s), k = vingt ? val(vingt[1]) : 0;
        if (k >= 1 && k <= 19) return {n: k * 20, old: true};
        return {n, old: hadJ, canonical: false};
    }
    /** les mois abrégés des registres : chiffre (ou X) + la fin du mot */
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const ABBR = [['7bre', 9], ['7ᵇʳᵉ', 9], ['7embre', 9], ['7tembre', 9], ['7br', 9], ['8bre', 10], ['8ᵇʳᵉ', 10], ['8obre', 10], ['8tobre', 10], ['8br', 10], ['9bre', 11], ['9ᵇʳᵉ', 11], ['9embre', 11], ['9br', 11], ['xbre', 12], ['xᵇʳᵉ', 12], ['10bre', 12], ['xembre', 12], ['10embre', 12], ['xbr', 12], ['10br', 12],
        ['7bris', 9], ['8bris', 10], ['9bris', 11], ['xbris', 12], ['10bris', 12]]; // 7bris… : le latin des actes (septembris, octobris…)
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    function readMonths(raw) {
        const s = String(raw || ''), found = [];
        const re = /(^|[^0-9a-zà-ÿ])((?:7|8|9|10|x)(?:ᵇʳᵉ|bris|bre|br|embre|tembre|obre|tobre)\.?)(?=$|[^a-zà-ÿ])/gi;
        let m; while ((m = re.exec(s))) { const w = m[2].toLowerCase().replace(/\.$/, ''), hit = ABBR.find(([a]) => a === w); if (hit) found.push({word: m[2], month: hit[1]}); }
        const expanded = s.replace(re, (all, pre, w) => { const hit = ABBR.find(([a]) => a === w.toLowerCase().replace(/\.$/, '')); return hit ? pre + MONTHS[hit[1] - 1] : all; });
        let iso = ''; try { iso = A().freeDateToIso?.(expanded.replace(/^\s*(le\s+)?(\d{1,2})(?:e|ème|eme)\b/i, '$1$2')) || ''; } catch (_) {}
        return {found, expanded, iso, pretty: iso && A().isoToFreeDate ? A().isoToFreeDate(iso) : ''};
    }
    ext.outilsB.numeros = {toRoman, fromRoman, readMonths};

    const sosaMap = () => { try { return A().sosaMap?.() || JSON.parse(localStorage.getItem('genealogie-sosa-map') || '{}'); } catch (_) { return {}; } };
    const dabMap = () => { try { return JSON.parse(localStorage.getItem('genealogie-daboville-map') || '{}') || {}; } catch (_) { return {}; } };
    const nameOf = id => (A().personNameSlot ? A().personNameSlot(id) : esc(T('cette personne')));
    function openNumeros({tab = 'sosa'} = {}) {
        const sosaOk = Object.keys(sosaMap()).length > 0;
        const body = `<p class="ob-sub">${esc(T('Passer d’un numéro à l’autre. Les numéros Sosa et d’Aboville sont ceux que l’app a déjà calculés.'))}</p>
            ${seg('tab', [['sosa', 'Sosa ↔ d’Aboville'], ['roman', 'Chiffres romains'], ['mois', '7bre, 8bre… → mois']], tab, 'Que convertir ?')}
            <section class="ob-card" data-ob-p="sosa">
                <div class="ob-grid2"><div><label class="ob-lab" for="ob-sn">${esc(T('Numéro Sosa'))}</label><input type="number" id="ob-sn" min="1" step="1" data-ob-in="sosa" inputmode="numeric" placeholder="12">${pc('Sosa : les ancêtres, le père = 2 × N, la mère = 2 × N + 1', 'ne dit rien des frères et sœurs')}</div>
                <div><label class="ob-lab" for="ob-dn">${esc(T('Numéro d’Aboville'))}</label><input type="text" id="ob-dn" data-ob-in="dab" placeholder="1.2.3" spellcheck="false">${pc('d’Aboville : les descendants, 1.2 = 2e enfant de 1', 'dépend de l’ordre des naissances')}</div></div>
                <div class="ob-out" data-ob-out="sosa" aria-live="polite"></div>
                ${sosaOk ? '' : `<p class="ob-warn">${esc(T('Choisis d’abord la personne de départ (Sosa 1) dans l’app : les numéros Sosa viendront avec.'))}</p>`}
                <div class="ob-row"><button type="button" class="button small secondary" data-ob-act="calc">🧮 ${esc(T('L’onglet Sosa de la Calculette (père, mère, génération)'))}</button></div>
            </section>
            <section class="ob-card" data-ob-p="roman" hidden>
                <label class="ob-lab" for="ob-rn">${esc(T('Un nombre ou des chiffres romains'))}</label><input type="text" id="ob-rn" data-ob-in="roman" placeholder="MDCCLXVIII · 1768 · iiijxx" spellcheck="false">
                ${pc('Les formes des actes sont comprises : « iiij » = 4, « vj » = 6, « iiijxx » = 80', 'de 1 à 3 999 seulement')}
                <div class="ob-out" data-ob-out="roman" aria-live="polite"></div>
            </section>
            <section class="ob-card" data-ob-p="mois" hidden>
                <label class="ob-lab" for="ob-mn">${esc(T('Une date ou un mot d’un acte'))}</label><input type="text" id="ob-mn" data-ob-in="mois" placeholder="${esc(T('le 3 7bre 1768'))}" spellcheck="false">
                <div class="ob-out" data-ob-out="mois" aria-live="polite"></div>
                <table class="ob-table"><tbody>${[['7bre, 7ᵇʳᵉ, 7embre', 9], ['8bre, 8ᵇʳᵉ, 8obre', 10], ['9bre, 9ᵇʳᵉ, 9embre', 11], ['Xbre, 10bre, Xembre', 12]].map(([a, m]) => `<tr><td class="ob-mono">${esc(a)}</td><td>${esc(T(MONTHS[m - 1]))}</td></tr>`).join('')}</tbody></table>
                <p class="ob-pc">${esc(T('7, 8, 9 et 10 : le 7e, 8e, 9e et 10e mois de l’ancien calendrier romain, qui commençait en mars.'))}</p>
            </section>`;
        dialog({title: `🔢 ${T('Numéros de généalogie')}`, body, onOpen: (d, root) => {
            const show = t => root.querySelectorAll('[data-ob-p]').forEach(p => { p.hidden = p.dataset.obP !== t; });
            bindSegs(root, (n, v) => { if (n === 'tab') { show(v); root.querySelector(`[data-ob-p="${v}"] input`)?.focus(); } });
            show(tab);
            let tmpRoot = 0, tmpMap = null;
            const out = k => root.querySelector(`[data-ob-out="${k}"]`);
            const sosaOf = id => Number(sosaMap()[String(id)] || 0);
            const dabOf = id => String((tmpMap || dabMap())[String(id)] || '');
            const idBySosa = n => Number(Object.entries(sosaMap()).find(([, s]) => Number(s) === n)?.[0] || 0);
            const idByDab = s => Number(Object.entries(tmpMap || dabMap()).find(([, x]) => String(x) === s)?.[0] || 0);
            const rootLine = () => { const rid = tmpRoot || Number(localStorage.getItem('genealogie-daboville-root')) || 0; return rid ? `<p class="ob-pc">${esc(T('Racine d’Aboville (n° 1) :'))} ${nameOf(rid)}${tmpRoot ? ` · <em>${esc(T('le temps de ce calcul, rien n’est changé'))}</em>` : ''}</p>` : ''; };
            const paintSosa = (from) => {
                const o = out('sosa'), sIn = root.querySelector('[data-ob-in="sosa"]'), dIn = root.querySelector('[data-ob-in="dab"]');
                const hasDab = Object.keys(tmpMap || dabMap()).length > 0;
                let id = 0;
                if (from === 'sosa') { const n = Math.floor(Number(sIn.value)); if (!(n >= 1)) { o.innerHTML = ''; return; } id = idBySosa(n);
                    if (!id) { o.innerHTML = `<p class="ob-warn">${esc(T('Personne n’a le numéro Sosa {n} dans ta généalogie.', {n}))} ${esc(T('Génération {g}.', {g: n.toString(2).length}))}</p>`; return; }
                    const dn = dabOf(id); dIn.value = dn;
                    o.innerHTML = `<p class="ob-big">${nameOf(id)}</p><p>${esc(T('Sosa {n}', {n}))} → ${dn ? `<b class="ob-mono">${esc(T('d’Aboville {d}', {d: dn}))}</b>` : esc(hasDab ? T('pas de numéro d’Aboville : ce n’est pas un descendant de la racine') : T('pas encore de numérotation d’Aboville'))}</p>${rootLine()}`;
                } else { const s = dIn.value.trim().replace(/\s+/g, ''); if (!s) { o.innerHTML = ''; return; } id = idByDab(s);
                    if (!id) { o.innerHTML = `<p class="ob-warn">${esc(hasDab ? T('Personne n’a le numéro d’Aboville {d}.', {d: s}) : T('Pas encore de numérotation d’Aboville.'))}</p>${rootLine()}`; return; }
                    const sn = sosaOf(id); sIn.value = sn || '';
                    o.innerHTML = `<p class="ob-big">${nameOf(id)}</p><p>${esc(T('d’Aboville {d}', {d: s}))} → ${sn ? `<b class="ob-mono">${esc(T('Sosa {n}', {n: sn}))}</b>` : esc(T('pas de numéro Sosa : ce n’est pas un ancêtre de la personne de départ'))}</p>${rootLine()}`;
                }
                if (!hasDab || (from === 'sosa' && !dabOf(id))) o.insertAdjacentHTML('beforeend', `<div class="ob-row"><button type="button" class="button small" data-ob-act="dabroot" data-id="${id}">🌳 ${esc(T('Compter depuis l’ancêtre le plus haut de cette lignée'))}</button></div>${pc('Le numéro d’Aboville de la personne, vu depuis son ancêtre le plus lointain', 'seulement le temps du calcul : la racine de la liste ne change pas')}`);
            };
            root.addEventListener('input', e => { const k = e.target.dataset?.obIn; if (k === 'sosa' || k === 'dab') paintSosa(k); if (k === 'roman') paintRoman(); if (k === 'mois') paintMois(); });
            root.addEventListener('click', async e => {
                const b = e.target.closest('[data-ob-act]'); if (!b) return;
                if (b.dataset.obAct === 'calc') { d.close(); if (ext.calculator?.open) ext.calculator.open({mode: 'sosa'}); return; }
                if (b.dataset.obAct === 'dabroot') { // la plus haute lignée paternelle connue de cette personne dans la carte Sosa : 2^k × n
                    const id = Number(b.dataset.id), n = sosaOf(id); let topN = n; const ids = new Set(Object.values(sosaMap()).map(Number)); while (ids.has(topN * 2)) topN *= 2;
                    const top = idBySosa(topN) || id;
                    b.disabled = true;
                    try { const r = await A().api('daboville_map', {root_id: top}); tmpRoot = Number(r.root_id) || 0; tmpMap = r.map || {}; paintSosa(root.querySelector('[data-ob-in="sosa"]').value ? 'sosa' : 'dab'); }
                    catch (err) { toast(err.message, 'error'); b.disabled = false; }
                }
            });
            const paintRoman = () => {
                const v = root.querySelector('[data-ob-in="roman"]').value.trim(), o = out('roman'); if (!v) { o.innerHTML = ''; return; }
                if (/^\d+$/.test(v)) { const r = toRoman(Number(v)); o.innerHTML = r ? `<p class="ob-big ob-mono">${esc(r)}</p><p class="ob-pc">${esc(T('En minuscules, comme dans les actes : {r}', {r: r.toLowerCase().replace(/i$/, 'j')}))}</p>` : `<p class="ob-warn">${esc(T('De 1 à 3 999 seulement.'))}</p>`; return; }
                const r = fromRoman(v); o.innerHTML = r ? `<p class="ob-big">${esc(num(r.n))}</p>${r.old ? `<p class="ob-pc">${esc(T('Forme ancienne : le dernier i s’écrit j ; « xx » après un nombre = fois vingt.'))}</p>` : r.canonical === false ? `<p class="ob-pc">${esc(T('Écriture moderne : {r}', {r: toRoman(r.n)}))}</p>` : ''}` : `<p class="ob-warn">${esc(T('Je ne reconnais pas ce nombre.'))}</p>`;
            };
            const paintMois = () => {
                const v = root.querySelector('[data-ob-in="mois"]').value, o = out('mois'); if (!v.trim()) { o.innerHTML = ''; return; }
                const r = readMonths(v);
                o.innerHTML = r.found.length ? `<p class="ob-big">${esc(r.pretty || r.expanded)}</p>${r.found.map(f => `<p class="ob-pc"><span class="ob-mono">${esc(f.word)}</span> = ${esc(T(MONTHS[f.month - 1]))}</p>`).join('')}` : `<p class="ob-warn">${esc(T('Aucun mois abrégé ici (7bre, 8bre, 9bre, Xbre…).'))}</p>`;
            };
        }});
    }

    /* ═════ 🎨 Palette d'une image ═════ */
    /** k-moyennes sur les pixels (image réduite), départ par « k-means++ » à graine fixe : le même résultat à chaque fois */
    function palette(data, k = 6) {
        const px = []; for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 127) px.push([data[i], data[i + 1], data[i + 2]]);
        if (!px.length) return [];
        let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
        const c = [px[Math.floor(rnd() * px.length)].slice()];
        while (c.length < k) { const dist = px.map(p => Math.min(...c.map(x => d2(p, x)))), tot = dist.reduce((a, b) => a + b, 0); if (!tot) break; let r = rnd() * tot, i = 0; while ((r -= dist[i]) > 0 && i < dist.length - 1) i++; c.push(px[i].slice()); }
        let cnt = [];
        for (let it = 0; it < 12; it++) {
            const sum = c.map(() => [0, 0, 0]); cnt = c.map(() => 0);
            px.forEach(p => { let b = 0, bd = Infinity; c.forEach((x, j) => { const dd = d2(p, x); if (dd < bd) { bd = dd; b = j; } }); sum[b][0] += p[0]; sum[b][1] += p[1]; sum[b][2] += p[2]; cnt[b]++; });
            c.forEach((x, j) => { if (cnt[j]) { x[0] = sum[j][0] / cnt[j]; x[1] = sum[j][1] / cnt[j]; x[2] = sum[j][2] / cnt[j]; } });
        }
        const hex = x => '#' + x.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
        return c.map((x, j) => ({hex: hex(x), rgb: x.map(Math.round), share: cnt[j] / px.length})).filter(x => x.share > 0).sort((a, b) => b.share - a.share);
    }
    const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
        if (mx !== mn) { const dd = mx - mn; s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60; }
        return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]; };
    ext.outilsB.palette = palette;
    function openPalette() {
        const st = pref('palette', {n: 6});
        const body = `<p class="ob-sub">${esc(T('Les couleurs principales d’une photo, pour un livre, un site ou un arbre aux couleurs de la famille. Tout se calcule sur cet ordinateur.'))}</p>
            <div data-ob-drop></div>
            <div class="ob-row"><label class="ob-lab" for="ob-pn">${esc(T('Nombre de couleurs'))}</label><input type="number" id="ob-pn" min="5" max="10" value="${Math.min(10, Math.max(5, Number(st.n) || 6))}" data-ob-pn style="width:5em"></div>
            ${adv(`<p class="ob-lab">${esc(T('Précision du calcul'))}</p>${seg('prec', [['160', 'Rapide'], ['320', 'Précise']], st.prec || '160', 'Précision du calcul')}${pc('Rapide : la photo est réduite à 160 points de côté', 'Précise est plus lente sur un vieil ordinateur')}`)}
            <div data-ob-res></div>`;
        dialog({title: `🎨 ${T('Palette d’une image')}`, body, onOpen: (d, root) => {
            let img = null, cols = [], name = 'palette';
            bindSegs(root, (n, v) => { if (n === 'prec') { setPref('palette', {prec: v}); run(); } });
            root.querySelector('[data-ob-drop]').appendChild(dropZone({accept: 'image/*', text: T('🖼 Glisse ici une photo ou choisis-la sur l’ordinateur'), onFiles: async ([f]) => {
                if (!/^image\//.test(f.type)) return toast(T('Il faut une image.'), 'error');
                name = f.name.replace(/\.[^.]+$/, ''); img = new Image(); img.src = URL.createObjectURL(f);
                try { await img.decode(); } catch (_) { return toast(T('Cette image ne s’ouvre pas dans ce navigateur.'), 'error'); }
                run();
            }}));
            const run = () => {
                if (!img) return;
                const n = Math.min(10, Math.max(5, Number(root.querySelector('[data-ob-pn]').value) || 6)), side = Number(segVal(root, 'prec')) || 160; setPref('palette', {n});
                const sc = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * sc)); cv.height = Math.max(1, Math.round(img.naturalHeight * sc));
                const cx = cv.getContext('2d', {willReadFrequently: true}); cx.drawImage(img, 0, 0, cv.width, cv.height);
                cols = palette(cx.getImageData(0, 0, cv.width, cv.height).data, n);
                const res = root.querySelector('[data-ob-res]');
                res.innerHTML = `<div class="ob-grid2"><img class="ob-pal-img" alt="${esc(T('La photo'))}" src="${esc(img.src)}"><div class="ob-sw" role="list">${cols.map((c, i) => { const [h, s, l] = hsl(c.rgb); return `<div class="ob-swi" role="listitem" data-i="${i}"><div class="ob-swc" style="background:${c.hex}"></div><div class="ob-swt"><b class="ob-mono">${c.hex}</b><span class="ob-mono">RVB ${c.rgb.join(', ')}</span><span class="ob-mono">TSL ${h}°, ${s} %, ${l} %</span><span>${Math.round(c.share * 100)} %</span><button type="button" class="button small secondary" data-ob-copy="${i}" aria-label="${esc(T('Copier {c}', {c: c.hex}))}">⧉ ${esc(T('Copier'))}</button></div></div>`; }).join('')}</div></div>
                    <div class="ob-row"><button type="button" class="button small" data-ob-act="mine">🎨 ${esc(T('Utiliser dans mes couleurs'))}</button><button type="button" class="button small secondary" data-ob-act="all">⧉ ${esc(T('Copier toutes'))}</button><button type="button" class="button small secondary" data-ob-act="png">⤓ ${esc(T('Nuancier PNG'))}</button>${layoutBtn('data-ob-act="layout"')}</div>
                    <p class="ob-pc">${esc(T('« Mes couleurs » : elles arrivent en tête des couleurs récentes de chaque sélecteur de couleur de l’app.'))}</p>`;
            };
            root.querySelector('[data-ob-pn]').addEventListener('change', run);
            const card = () => { const W = 900, H = 360, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, W, H);
                const iw = 300, ih = 300, sc = Math.min(iw / img.naturalWidth, ih / img.naturalHeight); cx.drawImage(img, 30 + (iw - img.naturalWidth * sc) / 2, 30 + (ih - img.naturalHeight * sc) / 2, img.naturalWidth * sc, img.naturalHeight * sc);
                const x0 = 360, w = (W - x0 - 30) / cols.length; cols.forEach((c, i) => { cx.fillStyle = c.hex; cx.fillRect(x0 + i * w, 30, w - 6, 240); cx.fillStyle = '#111111'; cx.font = 'bold 15px system-ui, sans-serif'; cx.save(); cx.translate(x0 + i * w + 4, 300); cx.fillText(c.hex, 0, 0); cx.restore(); });
                cx.strokeStyle = '#111111'; cx.lineWidth = 3; cx.strokeRect(1.5, 1.5, W - 3, H - 3); return cv; };
            root.addEventListener('click', async e => {
                const cb = e.target.closest('[data-ob-copy]'); if (cb) { const c = cols[Number(cb.dataset.obCopy)]; if (c) copy(c.hex, c.hex); return; }
                const b = e.target.closest('[data-ob-act]'); if (!b || !cols.length) return;
                const act = b.dataset.obAct;
                if (act === 'all') copy(cols.map(c => c.hex).join(' '), T('{n} couleurs', {n: cols.length}));
                if (act === 'mine') { let before = null; try { before = localStorage.getItem('genealogie-recent-colors'); } catch (_) {} // remis tel quel par ↶ Annuler
                if (!UI().rememberColor) return toast(T('Le sélecteur de couleur de l’app n’est pas là.'), 'error');
                    [...cols].reverse().forEach(c => UI().rememberColor(c.hex));
                    (A().undoToast || toast)(T('{n} couleurs ajoutées à mes couleurs', {n: cols.length}), {undo: () => { try { if (before === null) localStorage.removeItem('genealogie-recent-colors'); else localStorage.setItem('genealogie-recent-colors', before); } catch (_) {} }}); }
                if (act === 'png') { const cv = card(); cv.toBlob(bl => bl && download(bl, `${safeName(name)}-palette.png`), 'image/png'); }
                if (act === 'layout') toLayout({canvas: card(), title: T('Palette de « {n} »', {n: name})});
            });
        }});
    }

    /* ═════ ⏳ Compte à rebours ═════ */
    const RB = 'lcnda-outils-rebours'; // le temps de la session (sessionStorage) : survit au changement d'écran et au rechargement
    const rbRead = () => { try { const v = JSON.parse(sessionStorage.getItem(RB) || '[]'); return Array.isArray(v) ? v.filter(x => x && typeof x.id === 'string') : []; } catch (_) { return []; } };
    const rbWrite = list => { try { sessionStorage.setItem(RB, JSON.stringify(list.slice(0, 20))); } catch (_) {} rbTick(); };
    const leftOf = t => Math.max(0, t.paused ? t.left : t.end - Date.now());
    const hms = ms => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m)) + ':' + String(x).padStart(2, '0'); };
    let actx = null;
    /** une sonnerie douce : trois notes rondes (sinus), qui montent puis s'éteignent ; volume réglable ; aucun fichier */
    function chime(vol = 0.25, sound = 'douce') {
        if (sound === 'aucune') return;
        try {
            actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
            const notes = sound === 'cloche' ? [880, 1318.5] : [523.25, 659.25, 783.99], gap = sound === 'cloche' ? 0.6 : 0.32;
            [0, 1].forEach(rep => notes.forEach((f, i) => { const t0 = actx.currentTime + rep * 1.4 + i * gap, o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
                g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (sound === 'cloche' ? 1.6 : 0.9)); o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 1.7); }));
        } catch (_) {}
    }
    ext.outilsB.chime = chime;
    let rbTimer = 0, pill = null;
    function rbTick() {
        const list = rbRead(); let changed = false;
        list.forEach(t => { if (!t.paused && !t.rang && t.end <= Date.now()) { t.rang = true; changed = true; const p = pref('rebours', {vol: 0.25, sound: 'douce'}); chime(Number(p.vol) || 0.25, p.sound);
            toast(`⏳ ${T('« {name} » : c’est l’heure !', {name: t.name || T('Compte à rebours')})}`, 'success');
            try { if (window.Notification && Notification.permission === 'granted') new Notification('LCNDA', {body: t.name || T('Compte à rebours')}); } catch (_) {} } });
        if (changed) try { sessionStorage.setItem(RB, JSON.stringify(list)); } catch (_) {}
        const running = list.filter(t => !t.paused && !t.rang);
        // la pastille en bas à droite : le prochain, où qu'on soit dans l'app (clic → la fenêtre)
        if (running.length && !document.querySelector('dialog.ob-rb[open]')) {
            if (!pill) { pill = document.createElement('button'); pill.type = 'button'; pill.className = 'ob-pill'; pill.addEventListener('click', () => openRebours()); document.body.appendChild(pill); }
            const next = running.sort((a, b) => a.end - b.end)[0]; pill.textContent = `⏳ ${hms(leftOf(next))} · ${next.name || T('Compte à rebours')}${running.length > 1 ? ` (+${running.length - 1})` : ''}`; pill.setAttribute('aria-label', T('Comptes à rebours en cours : ouvrir'));
        } else if (pill) { pill.remove(); pill = null; }
        document.querySelectorAll('dialog.ob-rb[open] [data-ob-tid]').forEach(li => { const t = list.find(x => x.id === li.dataset.obTid); if (!t) return; li.querySelector('.ob-left').textContent = t.rang ? '0:00' : hms(leftOf(t)); li.classList.toggle('is-done', !!t.rang); const bar = li.querySelector('.ob-bar i'); if (bar) bar.style.width = `${t.total ? Math.round(100 * (1 - leftOf(t) / t.total)) : 100}%`; });
        clearTimeout(rbTimer); if (running.length) rbTimer = setTimeout(rbTick, 1000 - (Date.now() % 1000) + 5);
    }
    function addTimer(name, ms) { const list = rbRead(); list.push({id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: String(name || '').slice(0, 60), total: ms, end: Date.now() + ms, left: ms, paused: false, rang: false}); rbWrite(list); }
    ext.outilsB.rebours = {read: rbRead, add: addTimer, tick: rbTick};
    function openRebours() {
        const p = pref('rebours', {vol: 0.25, sound: 'douce'});
        const quick = [[1, '1 min'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min'], [60, '1 h']];
        const body = `<p class="ob-sub">${esc(T('Une durée libre, plusieurs à la fois, chacun avec son nom. Ils continuent si tu changes d’écran ; une sonnerie douce prévient à la fin.'))}</p>
            <div class="ob-card"><div class="ob-row"><label class="ob-lab" for="ob-rbn">${esc(T('Nom'))}</label><input type="text" id="ob-rbn" maxlength="60" data-ob-rbn placeholder="${esc(T('ex. Pause, Archives ferment, Four'))}"></div>
                <div class="ob-row" role="group" aria-label="${esc(T('Durée'))}"><input type="number" min="0" max="99" value="0" data-ob-h aria-label="${esc(T('Heures'))}" style="width:4.2em"> h <input type="number" min="0" max="59" value="10" data-ob-m aria-label="${esc(T('Minutes'))}" style="width:4.2em"> min <input type="number" min="0" max="59" value="0" data-ob-s aria-label="${esc(T('Secondes'))}" style="width:4.2em"> s
                <button type="button" class="button small" data-ob-act="go">▶ ${esc(T('Démarrer'))}</button></div>
                <div class="ob-row">${quick.map(([m, l]) => `<button type="button" class="button small secondary" data-ob-quick="${m}">${esc(l)}</button>`).join('')}</div></div>
            <ul class="ob-timers" data-ob-list aria-live="off"></ul>
            <div class="ob-card"><p class="ob-lab">${esc(T('Sonnerie'))}</p>${seg('sound', [['douce', '🔔 Douce'], ['cloche', '🛎 Cloche'], ['aucune', '🔕 Sans son']], p.sound, 'Sonnerie')}
                ${pc('Douce : trois notes rondes, pas d’alarme stridente', 'on peut ne pas l’entendre si le son de l’ordinateur est bas')}
                <div class="ob-row"><button type="button" class="button small secondary" data-ob-act="test">▶ ${esc(T('Écouter'))}</button></div>
                ${adv(`<label class="ob-lab" for="ob-vol">${esc(T('Volume'))}</label><input type="range" id="ob-vol" min="0.05" max="0.8" step="0.05" value="${Number(p.vol) || 0.25}" data-ob-vol>
                    <p class="ob-lab">${esc(T('Jusqu’à une date (des jours)'))}</p><p class="ob-pc">${esc(T('Pour « encore 12 jours avant la cousinade », c’est le widget ⏳ du bureau.'))}</p>
                    <div class="ob-row"><input type="text" data-ob-date placeholder="${esc(T('14 juillet 2027'))}" aria-label="${esc(T('Date'))}"><span data-ob-days></span><button type="button" class="button small secondary" data-ob-act="desk"${ext.deskWidgets?.openDialog ? '' : ' hidden'}>🪟 ${esc(T('Mettre sur le bureau'))}</button></div>`)}</div>`;
        const d = dialog({title: `⏳ ${T('Compte à rebours')}`, body, cls: 'ob-rb-in', onOpen: (dl, root) => {
            dl.classList.add('ob-rb');
            const paint = () => { const list = rbRead(); root.querySelector('[data-ob-list]').innerHTML = list.map(t => `<li class="ob-timer${t.rang ? ' is-done' : ''}" data-ob-tid="${esc(t.id)}"><div><div class="ob-name">${esc(t.name || T('Compte à rebours'))}</div><div class="ob-left" role="timer">${t.rang ? '0:00' : hms(leftOf(t))}</div></div>
                <div class="ob-row">${t.rang ? '' : `<button type="button" class="button small secondary" data-ob-t="pause" aria-label="${esc(t.paused ? T('Reprendre') : T('Pause'))}">${t.paused ? '▶' : '⏸'}</button>`}<button type="button" class="button small secondary" data-ob-t="reset" aria-label="${esc(T('Recommencer'))}" title="${esc(T('Recommencer'))}">↺</button><button type="button" class="button small secondary" data-ob-t="del" aria-label="${esc(T('Supprimer'))}" title="${esc(T('Supprimer'))}">✕</button></div>
                <div class="ob-bar" aria-hidden="true"><i style="width:${t.total ? Math.round(100 * (1 - leftOf(t) / t.total)) : 100}%"></i></div></li>`).join('') || `<li class="ob-pc">${esc(T('Aucun compte à rebours pour l’instant.'))}</li>`; rbTick(); };
            bindSegs(root, (n, v) => { if (n === 'sound') { setPref('rebours', {sound: v}); chime(Number(root.querySelector('[data-ob-vol]')?.value) || 0.25, v); } });
            const start = ms => { if (!(ms > 0)) return toast(T('Choisis une durée.'), 'error'); const n = root.querySelector('[data-ob-rbn]'); addTimer(n.value.trim() || T('Compte à rebours'), ms); n.value = ''; paint(); try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch (_) {} };
            root.addEventListener('click', e => {
                const q = e.target.closest('[data-ob-quick]'); if (q) return start(Number(q.dataset.obQuick) * 60000);
                const a = e.target.closest('[data-ob-act]');
                if (a?.dataset.obAct === 'go') { const v = s => Math.max(0, Number(root.querySelector(`[data-ob-${s}]`).value) || 0); return start(((v('h') * 60 + v('m')) * 60 + v('s')) * 1000); }
                if (a?.dataset.obAct === 'test') return chime(Number(root.querySelector('[data-ob-vol]')?.value) || 0.25, segVal(root, 'sound'));
                if (a?.dataset.obAct === 'desk') { dl.close(); return ext.deskWidgets?.openDialog?.('countdown'); }
                const b = e.target.closest('[data-ob-t]'); if (!b) return;
                const id = b.closest('[data-ob-tid]').dataset.obTid, list = rbRead(), t = list.find(x => x.id === id); if (!t) return;
                if (b.dataset.obT === 'pause') { if (t.paused) { t.end = Date.now() + t.left; t.paused = false; } else { t.left = leftOf(t); t.paused = true; } }
                if (b.dataset.obT === 'reset') Object.assign(t, {end: Date.now() + t.total, left: t.total, paused: false, rang: false});
                if (b.dataset.obT === 'del') { const i = list.indexOf(t); list.splice(i, 1); rbWrite(list); paint();
                    (A().undoToast || toast)(T('« {name} » supprimé', {name: t.name || T('Compte à rebours')}), {undo: () => { const l = rbRead(); l.splice(i, 0, t); rbWrite(l); if (dl.open) paint(); }}); return; }
                rbWrite(list); paint();
            });
            root.addEventListener('change', e => { if (e.target.matches('[data-ob-vol]')) setPref('rebours', {vol: Number(e.target.value)}); });
            root.addEventListener('input', e => { if (!e.target.matches('[data-ob-date]')) return; const iso = ext.deskWidgets?.toIso?.(e.target.value) || A().freeDateToIso?.(e.target.value) || ''; const out = root.querySelector('[data-ob-days]');
                if (!iso) { out.textContent = ''; return; } const [y, m, dd] = iso.split('-').map(Number), days = Math.round((new Date(y, m - 1, dd) - new Date(new Date().toDateString())) / 86400000);
                out.textContent = days > 0 ? T('encore {n} jours', {n: days}) : days === 0 ? T('c’est aujourd’hui') : T('il y a {n} jours', {n: -days}); });
            dl.addEventListener('close', () => setTimeout(rbTick, 50));
            paint();
        }});
        return d;
    }
    // au chargement : les comptes à rebours de la session reprennent (sonnerie comprise)
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', rbTick, {once: true}); else setTimeout(rbTick, 0);

    /* ═════ l'inscription dans 🧰 Petits outils (app-petits-outils.js ; file _pending s'il n'est pas encore chargé) ═════ */
    const call = (name, ...a) => () => { const f = ext.outilsB?.[name]; if (typeof f !== 'function') { toast(T('Cet outil n’est pas encore prêt : réessaie dans un instant.'), 'error'); return null; } return f(...a); };
    Object.assign(ext.outilsB, {openNumeros, openPalette, openRebours});
    const TOOLS = [
        {key: 'regarder', group: 'fichiers', icon: '👁', title: 'Regarder un fichier', desc: 'Ouvrir un fichier reçu sans l’importer', open: call('openRegarder'), words: 'voir ouvrir lire docx pdf tableur ged zip visionneuse apercu'},
        {key: 'qr', group: 'textes', icon: '▦', title: 'QR code', desc: 'Pour n’importe quel texte ou lien', open: call('openQr'), words: 'qr code lien imprimer'},
        {key: 'lire_qr', group: 'textes', icon: '📷', title: 'Lire un QR / code-barres', desc: 'Avec la caméra ou une photo', open: call('openLireQr'), words: 'scanner camera code barre qr lire'},
        {key: 'numeros', group: 'textes', icon: '🔢', title: 'Numéros de généalogie', desc: 'Sosa ↔ d’Aboville, chiffres romains, 7bre → septembre', open: () => openNumeros(), words: 'sosa aboville romain chiffres mois 7bre xbre septembre'},
        {key: 'palette', group: 'images', icon: '🎨', title: 'Palette d’une image', desc: 'Les couleurs d’une photo, pour un livre ou un site', open: () => openPalette(), words: 'couleur couleurs nuancier'},
        {key: 'rebours', group: 'calculs', icon: '⏳', title: 'Compte à rebours', desc: 'Durée libre, plusieurs à la fois, sonnerie douce', open: () => openRebours(), words: 'minuteur timer chrono sonnerie'},
        {key: 'transcrire', group: 'images', icon: '🎙', title: 'Transcrire un enregistrement', desc: 'Un son → du texte, sans Internet', open: call('openTranscrire'), words: 'whisper dictee interview texte son voix'},
    ];
    const hub = ext.petitsOutils || (ext.petitsOutils = {_pending: [], add(o) { this._pending.push(o); }});
    TOOLS.forEach(o => hub.add(o));
})();
