/* LCNDA — 🔗 « Lien web / vidéo » dans les 🧺 Paniers (maquette validée docs/design/paniers-videos-liens.html). Pas un nouvel onglet :
 * une sorte d'élément de plus (kind 'web') dans les paniers qui existent déjà (dossiers, étiquettes, statuts, partage, ↶ Annuler).
 *  - « ＋ Coller un lien » (l'onglet Paniers, la pastille 🧺, « Prendre depuis… » → De l'extérieur) : l'adresse, la plateforme reconnue SANS
 *    réseau (app-paniers-liens-core.js), le moment repris de l'adresse, le titre écrit par soi, le panier (celui ouvert), « Lier à » des
 *    personnes, des lieux, des enquêtes (le menu de choix unique), le statut, les champs à soi ;
 *  - ⚙️ Réglages avancés ▸ « 🔍 Chercher le titre sur la plateforme » : seulement après un clic, par le service officiel sans clé (oEmbed,
 *    POST pn_oembed côté serveur) ; « ⚙️ Champs… » : ajouter, renommer, retirer, ranger, montrer / cacher les champs du formulaire
 *    (réglage genealogie-paniers-liens ; les types de champs sont ceux du moteur des catalogues : LCNDA_ART.ft) ;
 *  - la carte d'un lien : ↗ (navigateur, rel="noopener noreferrer"), plateforme, moments « 03:12 on voit… » (un clic : la vidéo à ce moment ↗),
 *    personnes / lieux / enquêtes liés, champs à soi, « À voir » / « Vu ✓ » ;
 *  - « ▶ Regarder à la suite » : les liens un par un, de vrais liens ↗ (aucune fenêtre ouverte toute seule), « Vu ✓ » et « Suivant » ;
 *  - 🔎 « Ce qui le concerne » (fiche) : les liens reliés à la personne (LCNDA_EXT.dataSources, GET pn_person_web).
 * Jamais de lecteur intégré, d'iframe ni de vignette : le lecteur YouTube est propriétaire et suit qui regarde.
 * Serveur : lib/paniers.php (pn_web_clean, pn_web_edit, pn_oembed, pn_person_web). Essai : tests/test-paniers-liens.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = () => ext.paniersLiensCore;
    const PC = () => ext.paniersCore;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (a, q) => A().api(a, q);
    const post = (op, body = {}) => A().api('cx_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const KEY = 'genealogie-paniers-liens';
    const readJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const ext2 = (href, html, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${html}${/↗/.test(html) ? '' : ' ↗'}</a>`;
    const LINK_ICON = {person: '👤', place: '📍', investigation: '🔎'};

    /* ═════ les champs (réglage) ═════ */
    const fields = () => C().normFields(readJ(KEY, {})?.fields || []);
    const listeners = new Set();
    function saveFields(list, msg) {
        let before = null; try { before = localStorage.getItem(KEY); } catch (_) {}
        writeJ(KEY, {...(readJ(KEY, {}) || {}), fields: C().normFields(list)});
        const redraw = () => { listeners.forEach(fn => { try { fn(); } catch (_) {} }); ext.paniers?.refresh?.(); };
        redraw();
        undoToast(msg, {icon: '🔗', undo: () => { try { if (before == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, before); } catch (_) {} redraw(); }});
    }
    const typeLabel = t => { const x = C().TYPES.find(y => y[0] === t) || C().TYPES[0]; return `${x[1]} ${T(x[2])}`; };

    /** la liste des champs : ↑ ↓, 👁 montrer / cacher, renommer, ✕ retirer (pas les intégrés), ＋ Ajouter un champ */
    function editorHtml() {
        const fs = fields();
        return `<div class="pl-fe" data-pl-fe>
            <p class="pl-pc">${esc(T('✓ tes propres cases dans « Coller un lien » (la chaîne, la qualité, à montrer à…), sur la carte et dans l’export · ✗ un formulaire plus long'))}</p>
            <ol class="pl-fl" data-ord-off data-dnd-off>${fs.map((f, i) => `<li class="pl-fr${f.on ? '' : ' is-off'}" data-pl-fk="${esc(f.key)}">
                <span class="pl-fmv"><button type="button" class="pl-ib" data-pl-fup${i ? '' : ' disabled'} aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="pl-ib" data-pl-fdown${i < fs.length - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre'))}">↓</button></span>
                <label class="pl-fon"><input type="checkbox" data-pl-fon${f.on ? ' checked' : ''}${f.key === 'url' ? ' disabled' : ''}><span class="pn-sr">${esc(T('Montrer ce champ'))}</span></label>
                <input class="pl-flab" data-pl-flab value="${esc(f.builtin ? T(f.label) : f.label)}" maxlength="60" aria-label="${esc(T('Nom du champ'))}">
                <span class="pl-fty">${f.builtin ? `🔒 ${esc(T('intégré'))}` : esc(typeLabel(f.type))}</span>
                ${f.builtin ? '' : `<button type="button" class="pl-ib is-x" data-pl-fdel aria-label="${esc(T('Retirer ce champ'))}" title="${esc(T('Retirer ce champ'))}">×</button>`}</li>`).join('')}</ol>
            <div class="pl-fadd"><label class="pn-f">${esc(T('Nouveau champ'))}<input data-pl-nlab maxlength="60" placeholder="${esc(T('ex. Chaîne, Qualité, À montrer à…'))}"></label>
                <label class="pn-f">${esc(T('Sorte'))}<select data-pl-ntype>${C().TYPES.map(t => `<option value="${t[0]}">${esc(typeLabel(t[0]))}</option>`).join('')}</select></label>
                <label class="pn-f" data-pl-nchw hidden>${esc(T('Les choix, un par ligne'))}<textarea data-pl-nch rows="3"></textarea></label>
                <button type="button" class="button small secondary pn-b is-sec is-sm" data-pl-nadd>＋ ${esc(T('Ajouter un champ'))}</button></div>
            <p class="pn-mini">${esc(T('Les 5 champs intégrés (adresse, titre, moments, panier, lier à) se cachent ou se rangent, mais ne se suppriment pas.'))}</p></div>`;
    }
    function bindEditor(host) {
        const box = () => host.querySelector('[data-pl-fe]');
        const paint = () => { const b = box(); if (b) { b.outerHTML = editorHtml(); } };
        const keyOf = el => el.closest('[data-pl-fk]')?.dataset.plFk;
        const redraw = () => { if (host.isConnected) paint(); else listeners.delete(redraw); };
        listeners.add(redraw);
        host.addEventListener('click', e => {
            const t = e.target.closest('button'); if (!t || !box()?.contains(t)) return;
            const fs = fields(), k = keyOf(t), i = fs.findIndex(f => f.key === k);
            if (t.matches('[data-pl-fup],[data-pl-fdown]') && i >= 0) { const j = i + (t.matches('[data-pl-fup]') ? -1 : 1); if (j < 0 || j >= fs.length) return; [fs[i], fs[j]] = [fs[j], fs[i]]; saveFields(fs, T('Champs rangés')); return; }
            if (t.matches('[data-pl-fdel]') && i >= 0 && !fs[i].builtin) { const lab = fs[i].label; fs.splice(i, 1); saveFields(fs, T('Champ « {n} » retiré', {n: lab})); return; }
            if (t.matches('[data-pl-nadd]')) {
                const lab = box().querySelector('[data-pl-nlab]').value.trim(), type = box().querySelector('[data-pl-ntype]').value;
                if (!lab) { box().querySelector('[data-pl-nlab]').focus(); toast(T('Donne un nom au champ.')); return; }
                if (fs.filter(f => !f.builtin).length >= C().MAX_FIELDS) { toast(T('30 champs au plus.'), 'error'); return; }
                fs.push({label: lab, type, on: true, choices: box().querySelector('[data-pl-nch]').value});
                saveFields(fs, T('Champ « {n} » ajouté', {n: lab}));
            }
        });
        host.addEventListener('change', e => {
            const t = e.target; if (!box()?.contains(t)) return;
            if (t.matches('[data-pl-ntype]')) { box().querySelector('[data-pl-nchw]').hidden = t.value !== 'select'; return; }
            const fs = fields(), i = fs.findIndex(f => f.key === keyOf(t)); if (i < 0) return;
            if (t.matches('[data-pl-fon]')) { fs[i].on = t.checked; saveFields(fs, t.checked ? T('Champ « {n} » montré', {n: fs[i].builtin ? T(fs[i].label) : fs[i].label}) : T('Champ « {n} » caché', {n: fs[i].builtin ? T(fs[i].label) : fs[i].label})); return; }
            if (t.matches('[data-pl-flab]')) { const v = t.value.trim(); if (!v) { t.value = fs[i].label; return; } const was = fs[i].builtin ? T(fs[i].label) : fs[i].label; if (v === was) return; fs[i].label = v; saveFields(fs, T('Champ renommé : « {a} » → « {b} »', {a: was, b: v})); }
        });
    }
    function openFields() {
        if (!ext.openDialog) return;
        ext.openDialog({eyebrow: T('PANIERS'), title: T('⚙️ Les champs de « Coller un lien »'), body: `<div class="pn-dlgc">${editorHtml()}</div>`, submitLabel: T('Fermer'), onSubmit: () => true,
            onOpen: d => { d.classList.add('pn-dlg', 'pl-dlg'); bindEditor(d); }});
    }

    /* ═════ les valeurs des champs à soi (le moteur des catalogues : LCNDA_ART.ft) ═════ */
    const FT = () => window.LCNDA_ART?.ft || null;
    const artField = f => ({key: f.key, label: f.label, type: f.type, on: T('Oui'), choices: f.type === 'select' ? ['', ...(f.choices || [])] : undefined});
    function customEdit(f, v) {
        const ft = FT()?.[f.type];
        if (ft?.edit) {
            const av = f.type === 'person' ? (v?.id ? {pid: Number(v.id), title: v.title || ''} : v?.title ? {pname: v.title} : null) : v;
            try { return ft.edit(artField(f), av); } catch (_) {}
        }
        if (f.type === 'longtext') return `<textarea data-v rows="3">${esc(v ?? '')}</textarea>`;
        if (f.type === 'bool') return `<label class="checkbox-line"><input type="checkbox" data-v${v ? ' checked' : ''}> ${esc(T('Oui'))}</label>`;
        if (f.type === 'select') return `<select data-v><option value=""></option>${(f.choices || []).map(c => `<option${c === v ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
        return `<input data-v value="${esc(f.type === 'person' ? v?.title || '' : v ?? '')}"${f.type === 'url' ? ' type="url" placeholder="https://…"' : f.type === 'number' ? ' inputmode="decimal"' : ''}>`;
    }
    function customGet(f, el) {
        const ft = FT()?.[f.type];
        let v;
        if (ft?.get) { try { v = ft.get(el, artField(f)); } catch (_) { v = undefined; } }
        if (v === undefined) { const i = el.querySelector('[data-v]'); v = !i ? null : i.type === 'checkbox' ? i.checked : i.value; }
        if (f.type === 'bool' && v === false) return null; // « non » : rien à garder
        return C().cleanValue(f, v);
    }
    /** une valeur sur la carte : du texte échappé ; un lien seulement en http(s) */
    function customRead(f, v) {
        if (f.type === 'url') { const u = C().safeUrl(v); return u ? ext2(u, `${esc(v)} ↗`) : esc(v); }
        return esc(C().valueText(f, v, T));
    }

    /* ═════ la carte d'un lien (dans un panier) ═════ */
    const pOf = it => C().pOf(it?.data?.platform || 'web');
    const urlOf = it => C().safeUrl(it?.data?.url || it?.value);
    const shortDay = s => { const d = new Date(String(s || '').replace(' ', 'T') + (String(s || '').includes('Z') ? '' : 'Z')); return Number.isFinite(d.getTime()) ? d.toLocaleDateString(A().state?.lang || 'fr-FR', {day: 'numeric', month: 'short'}) : ''; };
    const momentsHtml = it => { const ms = C().cleanMoments(it?.data?.moments), u = urlOf(it); if (!ms.length || !u) return '';
        return `<div class="pl-mom">⏱ ${ms.map(m => `${ext2(C().urlAt(u, m.s, it.data?.platform), `<b>${esc(C().fmtTime(m.s))}</b>`, 'pl-at')}${m.t ? ` ${esc(m.t)}` : ''}`).join(' · ')}</div>`; };
    function cardHtml(it, {edit = true} = {}) {
        const u = urlOf(it), P = pOf(it), d = it.data || {}, fs = C().customs(fields()).filter(f => f.on && d.fields?.[f.key] != null && d.fields[f.key] !== '');
        const video = C().VIDEO.has(P[0]);
        const chips = [...(d.links || []).map(l => `<span class="pl-chip">${LINK_ICON[l.type] || '🔗'} ${esc(l.label || '#' + l.id)}</span>`),
            ...(d.seen ? [`<span class="pl-chip is-seen">${esc(T('Vu ✓'))}</span>`] : video ? [`<span class="pl-chip is-tosee">${esc(T('À voir'))}</span>`] : [])];
        return `<b class="pl-t">${u ? ext2(u, `${esc(it.title || u)} ↗`) : esc(it.title)}</b>
            <small class="pl-meta">${esc(T(P[2]))}${d.author ? ` · ${esc(d.author)}` : ''}${it.created_at ? ` · ${esc(T('ajouté le {d}', {d: shortDay(it.created_at)}))}` : ''}</small>
            ${momentsHtml(it)}
            ${fs.length ? `<div class="pl-flds">${fs.map(f => `<span><i>${esc(f.label)}</i> ${customRead(f, d.fields[f.key])}</span>`).join('')}</div>` : ''}
            ${chips.length ? `<div class="pl-chips">${chips.join('')}</div>` : ''}
            ${edit && !kiosk() ? `<button type="button" class="pn-b is-ter is-sm pl-edit" data-pl-edit="${Number(it.id)}">✎ ${esc(T('Modifier'))}</button>` : ''}`;
    }

    /* ═════ la fenêtre « ＋ Coller un lien » (ajouter ou modifier) ═════ */
    async function basketsOf(given) {
        if (Array.isArray(given) && given.length) return given;
        const st = ext.paniers?._st; if (st?.baskets?.length) return st.baskets;
        try { return (await api('cx_basket', {})).baskets || []; } catch (_) { return []; }
    }
    const momRow = (m = {s: null, t: ''}) => `<div class="pl-mrow" data-pl-m><input class="pl-ms" data-pl-ms value="${m.s == null ? '' : esc(C().fmtTime(m.s))}" placeholder="03:12" inputmode="numeric" aria-label="${esc(T('Moment (minutes:secondes)'))}"><input data-pl-mx value="${esc(m.t || '')}" maxlength="300" placeholder="${esc(T('on voit…'))}" aria-label="${esc(T('Ce qu’on voit à ce moment'))}"><button type="button" class="pl-ib is-x" data-pl-mdel aria-label="${esc(T('Retirer ce moment'))}">×</button></div>`;
    function formHtml(dr, baskets) {
        const fs = fields(), S = PC()?.STATUSES || [];
        const part = f => {
            if (!f.on) return '';
            const lab = esc(f.builtin ? T(f.label) : f.label);
            if (f.key === 'url') return `<label class="pn-f">${lab}<input name="pl_url" data-pl-url type="url" inputmode="url" required maxlength="2000" placeholder="https://…" value="${esc(dr.url)}" autocomplete="off"></label><div class="pl-found" data-pl-found aria-live="polite"></div>`;
            if (f.key === 'title') return `<label class="pn-f">${lab}<input name="pl_title" data-pl-title maxlength="500" value="${esc(dr.title)}" placeholder="${esc(T('Écris le titre toi-même'))}"></label>`;
            if (f.key === 'moments') return `<fieldset class="pl-moms"><legend>${lab}</legend><div data-pl-moms>${dr.moments.map(momRow).join('')}</div><button type="button" class="pn-b is-ter is-sm" data-pl-madd>＋ ${esc(T('Un moment'))}</button></fieldset>`;
            if (f.key === 'basket') return `<label class="pn-f">${lab}<select name="pl_basket" data-pl-basket>${baskets.filter(b => !b.archived || Number(b.id) === Number(dr.basket)).map(b => `<option value="${Number(b.id)}"${Number(b.id) === Number(dr.basket) ? ' selected' : ''}>${esc((b.path || [b.name]).join(' › '))}</option>`).join('')}</select></label>`;
            if (f.key === 'links') { const P = window.LCNDA_PICKER;
                return `<div class="pn-f pl-links" data-pl-links><span>${lab} <small class="pn-mini">${esc(T('(facultatif)'))}</small></span>${P?.pickerField ? P.pickerField({name: '', hiddenName: false, kind: 'person,place,investigation', multiple: true, allowCreate: false, placeholder: T('Une personne, un lieu, une enquête…'), value: dr.links.map(l => ({id: Number(l.id) || null, title: l.label, kind: l.type}))}) : ''}</div>`; }
            return `<div class="pn-f pl-cf" data-pl-cf="${esc(f.key)}"><span>${lab}</span>${customEdit(f, dr.fields[f.key])}</div>`;
        };
        return `<div class="pl-form" data-pl-form>${fs.map(part).join('')}
            ${dr.isNew && S.length ? `<div class="pn-f"><span>${esc(T('Statut'))}</span><div class="pl-stt" role="group" aria-label="${esc(T('Statut'))}">${S.map(([k, ic, l]) => `<button type="button" class="pl-sb" data-pl-st="${k}" aria-pressed="${dr.status === k}">${ic} ${esc(T(l))}</button>`).join('')}</div></div>` : ''}
            <details class="pl-adv"${dr.advOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                <div class="pl-opt"><button type="button" class="button small secondary pn-b is-sec is-sm" data-pl-oembed>🔍 ${esc(T('Chercher le titre sur la plateforme'))}</button>
                    <p class="pl-pc">${esc(T('✓ le titre exact, sans le recopier · ✗ la plateforme sait qu’on a demandé ce lien (YouTube, Vimeo, PeerTube : leur service officiel, sans clé)'))}</p><p class="pl-omsg" data-pl-omsg aria-live="polite"></p></div>
                <div class="pl-opt"><button type="button" class="button small secondary pn-b is-sec is-sm" data-pl-fields>⚙️ ${esc(T('Champs…'))}</button>
                    <p class="pl-pc">${esc(T('✓ tes propres cases (texte, date, liste de choix, oui/non, lien, personne…) · ✗ un formulaire plus long'))}</p></div></details>
            <p class="pl-priv">${esc(T('✓ rien n’est envoyé à la plateforme : tu écris le titre toi-même. La vidéo s’ouvre dans ton navigateur ↗, jamais dans l’app.'))}</p></div>`;
    }
    /** ce qui est écrit dans la fenêtre → le brouillon (les champs cachés gardent leur valeur) */
    function collect(d, dr) {
        const q = s => d.querySelector(s);
        if (q('[data-pl-url]')) dr.url = q('[data-pl-url]').value.trim();
        if (q('[data-pl-title]')) dr.title = q('[data-pl-title]').value.trim();
        if (q('[data-pl-moms]')) dr.moments = [...d.querySelectorAll('[data-pl-m]')].map(r => ({raw: r.querySelector('[data-pl-ms]').value.trim(), s: C().parseTime(r.querySelector('[data-pl-ms]').value), t: r.querySelector('[data-pl-mx]').value.trim()})).filter(m => m.raw || m.t);
        if (q('[data-pl-basket]')) dr.basket = Number(q('[data-pl-basket]').value);
        const pk = q('[data-pl-links] .pk'); if (pk) { let v = []; try { v = JSON.parse(pk.dataset.pkValue || '[]'); } catch (_) {} dr.links = (Array.isArray(v) ? v : [v]).filter(x => x && (x.id || x.title)).map(x => ({type: ['person', 'place', 'investigation'].includes(x.kind) ? x.kind : 'person', id: Number(x.id) || 0, label: String(x.title || '')})); }
        C().customs(fields()).forEach(f => { const el = d.querySelector(`[data-pl-cf="${CSS.escape(f.key)}"]`); if (el) dr.fields[f.key] = customGet(f, el); });
        const ad = q('details.pl-adv'); dr.advOpen = !!ad?.open;
        return dr;
    }
    function showFound(d, dr) {
        const box = d.querySelector('[data-pl-found]'), inp = d.querySelector('[data-pl-url]'); if (!box || !inp) return;
        const v = inp.value.trim(); if (!v) { box.innerHTML = ''; box.className = 'pl-found'; return; }
        const x = C().detect(v);
        if (!x.ok) { box.className = 'pl-found is-bad'; box.textContent = T('Adresse refusée : seulement un lien qui commence par http:// ou https://.'); return; }
        box.className = 'pl-found';
        box.innerHTML = `${esc(x.icon)} ${esc(T('{p} reconnu', {p: T(x.label)}))}${x.sec != null ? ` · ${esc(T('moment'))} <b>${esc(C().fmtTime(x.sec))}</b> ${esc(T('repris de l’adresse'))}` : ''}`;
        // le moment de l'adresse : une ligne de moment (une fois)
        const host = d.querySelector('[data-pl-moms]');
        if (x.sec != null && host && ![...host.querySelectorAll('[data-pl-ms]')].some(i => C().parseTime(i.value) === x.sec)) { host.insertAdjacentHTML('beforeend', momRow({s: x.sec, t: ''})); }
    }

    /** ouvrir la fenêtre : {basketId, item (modifier), baskets, url, onDone} */
    async function open({basketId = 0, item = null, baskets = null, url = '', onDone = null} = {}) {
        if (kiosk()) { toast(T('Mode consultation : rien ne peut être modifié.')); return null; }
        if (!ext.openDialog || !C()) return null;
        const bs = await basketsOf(baskets);
        const d0 = item?.data || {};
        const dr = {isNew: !item, url: item ? urlOf(item) : url, title: item?.title || '', moments: C().cleanMoments(d0.moments), basket: Number(item?.basket_id || basketId || bs.find(b => !b.archived)?.id || 0),
            links: Array.isArray(d0.links) ? d0.links : [], fields: {...(d0.fields || {})}, status: 'trouve', author: d0.author || '', seen: d0.seen || '', advOpen: false};
        let dlgEl = null, result = null;
        const paint = () => { if (!dlgEl?.isConnected) { listeners.delete(paint); return; } collect(dlgEl, dr); const host = dlgEl.querySelector('[data-pl-host]'); host.innerHTML = formHtml(dr, bs); showFound(dlgEl, dr); };
        await new Promise(res => {
            dlgEl = ext.openDialog({eyebrow: T('PANIERS'), title: item ? T('✎ Modifier le lien') : T('＋ Coller un lien'), submitLabel: item ? T('Enregistrer') : T('Ajouter au panier'),
                body: `<div class="pn-dlgc" data-pl-host>${formHtml(dr, bs)}</div>`,
                onSubmit: async () => { collect(dlgEl, dr); result = await save(dlgEl, dr, item); return result ? true : false; },
                onOpen: d => {
                    d.classList.add('pn-dlg', 'pl-dlg'); d.dataset.plDlg = '';
                    listeners.add(paint);
                    d.addEventListener('input', e => { if (e.target.matches('[data-pl-url]')) showFound(d, dr); });
                    d.addEventListener('paste', e => { if (e.target.matches('[data-pl-url]')) setTimeout(() => showFound(d, dr), 0); });
                    d.addEventListener('click', async e => {
                        const t = e.target.closest('button'); if (!t) return;
                        if (t.matches('[data-pl-madd]')) { d.querySelector('[data-pl-moms]').insertAdjacentHTML('beforeend', momRow()); d.querySelector('[data-pl-m]:last-child [data-pl-ms]')?.focus(); return; }
                        if (t.matches('[data-pl-mdel]')) { t.closest('[data-pl-m]').remove(); return; }
                        if (t.matches('[data-pl-st]')) { dr.status = t.dataset.plSt; d.querySelectorAll('[data-pl-st]').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return; }
                        if (t.matches('[data-pl-fields]')) { openFields(); return; }
                        if (t.matches('[data-pl-oembed]')) { await oembed(d, dr, t); }
                    });
                    showFound(d, dr);
                    d.addEventListener('close', () => { listeners.delete(paint); res(); }, {once: true});
                    setTimeout(() => d.querySelector('[data-pl-url]')?.focus(), 50);
                }});
        });
        if (result) onDone?.(result);
        return result;
    }
    async function oembed(d, dr, btn) {
        const msg = d.querySelector('[data-pl-omsg]'), url = d.querySelector('[data-pl-url]')?.value.trim() || dr.url, x = C().detect(url);
        if (!x.ok) { msg.className = 'pl-omsg is-bad'; msg.textContent = T('Adresse refusée : seulement un lien qui commence par http:// ou https://.'); return; }
        btn.disabled = true; msg.className = 'pl-omsg'; msg.textContent = T('Je demande le titre…');
        try {
            const r = await post('pn_oembed', {url: x.url});
            const ti = d.querySelector('[data-pl-title]'); if (ti) ti.value = r.title; dr.title = r.title; dr.author = r.author || '';
            msg.textContent = T('✓ Titre trouvé sur {p} : « {t} »', {p: r.provider, t: r.title});
        } catch (e) { msg.className = 'pl-omsg is-bad'; msg.textContent = `${e.message || e} — ${T('le formulaire reste utilisable : écris le titre toi-même.')}`; }
        finally { btn.disabled = false; }
    }
    /** ranger : ajouter (basket_add) ou modifier (pn_web_edit, et item_move si le panier change), avec ↶ */
    async function save(d, dr, item) {
        const err = (sel, m) => { const el = d.querySelector(sel); if (el) { el.classList.add('is-invalid'); el.focus(); el.addEventListener('input', () => el.classList.remove('is-invalid'), {once: true}); } toast(m, 'error'); return null; };
        const x = C().detect(dr.url);
        if (!x.ok) return err('[data-pl-url]', T('Adresse refusée : seulement un lien qui commence par http:// ou https://.'));
        const bad = dr.moments.find(m => m.s == null);
        if (bad) return err('[data-pl-ms]', T('Un moment n’est pas compris : écris-le comme 03:12 ou 1:02:10.'));
        const url = x.sec != null ? C().stripMoment(x.url) : x.url;
        const keep = item?.data || {};
        const flds = Object.fromEntries(Object.entries(dr.fields).filter(([, v]) => v != null && v !== ''));
        const data = {url, platform: x.platform, moments: C().cleanMoments(dr.moments), links: dr.links, fields: flds, ...(dr.author ? {author: dr.author} : {}), ...(keep.seen ? {seen: keep.seen} : {})};
        let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
        const title = dr.title || (item ? item.title : `${T(x.label)} — ${host}`);
        const basket = Number(dr.basket) || Number(item?.basket_id) || 0;
        const after = async () => { await ext.paniers?.refresh?.(); ext.connexions?.refresh?.(); A().refreshCxCount?.(); };
        if (!item) {
            const r = await post('basket_add', {basket_id: basket, items: [{kind: 'web', title, value: url, data, origin: {kind: 'web', label: T(x.label), url}}]});
            if (!r.ids?.length) { toast(T('Ce lien est déjà dans ce panier.')); return {ids: [], basket_id: r.basket_id}; }
            const ids = r.ids, bid = Number(r.basket_id || basket);
            if (dr.status && dr.status !== 'trouve') await post('item_set', {id: ids[0], status: dr.status});
            await post('pn_log', {basket_id: bid, label: T('Lien ajouté : « {t} »', {t: title.slice(0, 80)}), undo: {op: 'basket_remove', body: {ids}}});
            await after();
            undoToast(T('Lien ajouté : « {t} »', {t: title.slice(0, 60)}), {icon: '🔗', undo: async () => { await post('basket_remove', {ids}); await after(); }});
            return {ids, basket_id: bid};
        }
        const r = await post('pn_web_edit', {id: item.id, title, data});
        let moved = null;
        if (basket && basket !== Number(item.basket_id)) moved = await post('item_move', {ids: [item.id], basket_id: basket});
        await post('pn_log', {basket_id: Number(item.basket_id), label: T('Lien modifié : « {t} »', {t: title.slice(0, 80)}), undo: {op: 'pn_web_edit', body: r.before}});
        await after();
        undoToast(T('Lien modifié'), {icon: '🔗', undo: async () => { if (moved?.before) await post('item_unmove', {before: moved.before}); await post('pn_web_edit', r.before); await after(); }});
        return {ids: [item.id], basket_id: basket};
    }

    /* ═════ ▶ Regarder à la suite ═════ */
    function watch(items, {basketId = 0, onChange = null} = {}) {
        const q = C().queue(items);
        if (!q.length) { toast(T('Pas de lien à regarder dans ce panier.')); return null; }
        if (!ext.openDialog) return null;
        let i = 0;
        const body = () => {
            const it = q[i]; if (!it) return `<p class="pl-wend">✓ ${esc(T('Fini : tu as fait le tour des {n} liens.', {n: q.length}))}</p>`;
            const u = urlOf(it), P = pOf(it);
            return `<p class="pl-wpos">${esc(T('{i} sur {n}', {i: i + 1, n: q.length}))}</p>
                <div class="pl-wcur"><span class="pl-wico" aria-hidden="true">${esc(P[1])}</span><div><b>${esc(it.title)}</b><small class="pl-meta">${esc(T(P[2]))}${it.data?.seen ? ` · ${esc(T('Vu ✓'))}` : ''}</small>${momentsHtml(it)}</div></div>
                ${ext2(u, `▶ ${esc(T('Ouvrir dans le navigateur'))} ↗`, 'button pl-wopen')}
                <div class="pl-wacts"><button type="button" class="button small secondary pn-b is-sec is-sm" data-pl-wseen${kiosk() || it.data?.seen ? ' disabled' : ''}>${esc(T('Vu ✓'))}</button><button type="button" class="button small pn-b is-pri is-sm" data-pl-wnext>${esc(i < q.length - 1 ? T('Suivant →') : T('Terminer'))}</button></div>
                <ol class="pl-wlist">${q.map((x, k) => `<li class="${k === i ? 'is-cur' : ''}${x.data?.seen ? ' is-seen' : ''}">${esc(x.title)}${x.data?.seen ? ' ✓' : ''}</li>`).join('')}</ol>
                <p class="pl-pc">${esc(T('Les vidéos s’ouvrent dans ton navigateur, une à la fois, seulement quand tu cliques : le lecteur YouTube est propriétaire et suit qui regarde.'))}</p>`;
        };
        return ext.openDialog({eyebrow: T('PANIERS'), title: T('▶ Regarder à la suite'), body: `<div class="pn-dlgc" data-pl-watch>${body()}</div>`, submitLabel: T('Fermer'), onSubmit: () => true,
            onOpen: d => {
                d.classList.add('pn-dlg', 'pl-dlg');
                const host = d.querySelector('[data-pl-watch]'), paint = () => { host.innerHTML = body(); };
                host.addEventListener('click', async e => {
                    const t = e.target.closest('button'); if (!t) return;
                    if (t.matches('[data-pl-wnext]')) { i++; paint(); return; }
                    if (t.matches('[data-pl-wseen]')) {
                        const it = q[i]; t.disabled = true;
                        try {
                            const r = await post('pn_web_edit', {id: it.id, title: it.title, data: {...(it.data || {}), seen: today()}});
                            await post('pn_log', {basket_id: Number(it.basket_id || basketId), label: T('« {t} » : vu', {t: String(it.title).slice(0, 60)}), undo: {op: 'pn_web_edit', body: r.before}});
                            it.data = {...(it.data || {}), seen: today()};
                            undoToast(T('« {t} » : vu ✓', {t: String(it.title).slice(0, 60)}), {icon: '▶', undo: async () => { await post('pn_web_edit', r.before); it.data = r.before.data; paint(); await ext.paniers?.refresh?.(); onChange?.(); }});
                            i++; paint(); await ext.paniers?.refresh?.(); onChange?.();
                        } catch (err) { t.disabled = false; toast(err.message, 'error'); }
                    }
                });
            }});
    }

    /* ═════ 🔎 « Ce qui le concerne » : les liens des paniers reliés à la personne ═════ */
    (ext.dataSources = ext.dataSources || []).push({id: 'pn_liens', icon: '🔗', label: 'Vidéos et liens de mes paniers', group: 'La personne', needs: ['person'], online: false, installed: () => true,
        run: async (ctx, host) => {
            const pid = Number(ctx?.person?.id ?? ctx?.person ?? 0); if (!pid || !host || !C()) return false;
            let r; try { r = await api('pn_person_web', {person_id: pid}); } catch (_) { return false; }
            const its = r?.items || []; if (!its.length) { host.innerHTML = ''; return false; }
            host.innerHTML = `<ul class="pl-person">${its.map(x => { const u = C().safeUrl(x.url), P = C().pOf(x.platform), it = {data: {url: u, platform: x.platform, moments: x.moments}, value: u};
                return `<li>${esc(P[1])} ${u ? ext2(u, `<b>${esc(x.title)}</b> ↗`) : `<b>${esc(x.title)}</b>`} <small class="muted">— ${esc(T(P[2]))} · 🧺 ${esc(x.basket)}${x.seen ? ` · ${esc(T('Vu ✓'))}` : ''}</small>${momentsHtml(it)}</li>`; }).join('')}</ul>`;
            return true;
        }});

    /* ═════ les réglages : Réglages → Panier et connexions (avec ceux de l'onglet Paniers) ═════ */
    const settingsHtml = () => (C() ? `<div class="maintenance-panel pl-settings"><h3>🔗 ${esc(T('Coller un lien : les champs'))}</h3>${editorHtml()}</div>` : '');
    const bindSettings = host => { const p = host.querySelector('.pl-settings'); if (p) bindEditor(p); };

    ext.paniersLiens = {open, watch, cardHtml, fields, saveFields, openFields, editorHtml, bindEditor, settingsHtml, bindSettings,
        exportCols: items => C().exportCols(items, fields(), T)};
})();
