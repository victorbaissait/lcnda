/* LCNDA — 🏷 Les cotes d'archives : la fiche d'une cote, son menu, et la liste « 🏷 Cotes » (Listes → Médias et documents).
 * Serveur : lib/cotes.php (table archive_cotes ; GET enquetes_plus&op=cote_get | cotes_list | cotes_known ; POST cote_save | cote_restore
 * | cote_merge | cote_merge_undo). Une cote remplie une fois est reconnue partout, quelle que soit son écriture (« GR 2 C 14 », « GR2C14 »,
 * « gr 2 c 14 ») : la page d'une enquête (texte, documents, champs des pistes) la montre en vert, avec son nom.
 * Le menu d'une cote : ✎ Fiche de la cote…, 📚 la source, 📚 le recueil, ↗ son lien, 📋 copier, 🧺 Mettre dans un panier (LCNDA_EXT.connexions),
 * 📎 Insérer / joindre… (LCNDA_EXT.insertInfo), 🧭 En faire une piste. Tout se défait avec « ↶ Annuler » ; mode consultation : lecture seule.
 * API : LCNDA_EXT.cotes = {menu(btn, cote, hit, {piste, after}), openRecord(cote, {after}), known(), mark(root), key(texte), forget()}.
 * Essai : tests/test-enquete-blocs.js (🏷). */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.lists = ext.lists || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q});
    const post = (op, body = {}) => A().api('enquetes_plus', {}, {method: 'POST', body: {op, ...body}}).then(r => (r && r.result !== undefined ? r.result : r));
    const key = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 60);
    const STATES = [['todo', '⏳', 'À consulter'], ['seen', '👁', 'Consulté'], ['ordered', '📮', 'Commandé'], ['received', '📬', 'Reçu'], ['none', '🚫', 'Rien trouvé']];
    const TYPES = [['etat_civil', 'État civil'], ['paroissial', 'Registre paroissial'], ['notarial', 'Acte notarié'], ['recensement', 'Recensement'], ['militaire', 'Militaire'], ['cadastre', 'Cadastre'], ['judiciaire', 'Justice'],
        ['hospitalier', 'Hôpital, assistance'], ['presse', 'Presse'], ['correspondance', 'Correspondance'], ['plan', 'Plan, carte'], ['photo', 'Photographie'], ['autre', 'Autre']];
    const TRACK = /^(utm_[a-z_]*|fbclid|gclid|gclsrc|dclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|mkt_tok|srsltid)$/i;
    const cleanUrl = u => { try { const x = new URL(String(u).trim()); if (!/^https?:$/.test(x.protocol)) return ''; [...x.searchParams.keys()].forEach(k => { if (TRACK.test(k)) x.searchParams.delete(k); }); let s = x.toString(); if (!x.search && s.endsWith('?')) s = s.slice(0, -1); return s; } catch (_) { return ''; } };
    const extLink = (u, label) => (UI().extLink ? UI().extLink(u, label) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label || u)}</a>`);
    const nameOf = hit => hit?.record?.title || hit?.source?.title || hit?.recueil?.title || '';

    /* ═════════ les cotes connues : reconnues dans le texte, quelle que soit leur écriture ═════════ */
    let knownP = null, knownAt = 0;
    function known() { if (!knownP || Date.now() - knownAt > 60000) { knownAt = Date.now(); knownP = get('cotes_known').then(r => r.known || {}).catch(() => ({})); } return knownP; }
    const forget = () => { knownP = null; };
    const flex = k => [...k].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s.\\-/]*');
    /** dans root, les écritures d'une cote connue qui ne sont pas encore des 🏷 deviennent des 🏷 (le texte reste le même) */
    async function mark(root) {
        if (!root) return 0;
        const k = Object.keys(await known()).filter(x => x.length >= 3).sort((a, b) => b.length - a.length).slice(0, 1500);
        if (!k.length || !root.isConnected) return 0;
        const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${k.map(flex).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
        const skip = 'button, a, input, textarea, select, option, script, style, [contenteditable], .enq-cote, .enq-blk-tools, .enq-orgbar, .page-header, .enq-editor, .enq-pop';
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => (n.nodeValue.trim().length >= 3 && !n.parentElement?.closest(skip) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)});
        const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
        let n = 0;
        nodes.forEach(node => {
            const t = node.nodeValue; re.lastIndex = 0; if (!re.test(t)) return; re.lastIndex = 0;
            const frag = document.createDocumentFragment(); let at = 0, m;
            while ((m = re.exec(t))) {
                if (m.index > at) frag.appendChild(document.createTextNode(t.slice(at, m.index)));
                const b = document.createElement('button'); b.type = 'button'; b.className = 'enq-cote'; b.dataset.enqCote = m[0].replace(/\s+/g, ' ').trim(); b.textContent = `🏷 ${b.dataset.enqCote}`; b.title = T('Cote d’archives : clique pour la retrouver ou la chercher');
                frag.appendChild(b); at = m.index + m[0].length; n++;
            }
            if (at < t.length) frag.appendChild(document.createTextNode(t.slice(at)));
            node.replaceWith(frag);
        });
        return n;
    }

    /* ═════════ le menu d'une cote ═════════ */
    function basketItem(cote, hit) {
        const name = nameOf(hit), r = hit?.record;
        return {kind: hit?.source ? 'source' : 'text', ref_id: hit?.source?.id || 0, title: `🏷 ${cote}${name ? ` — ${name}` : ''}`,
            value: [cote, name, hit?.service?.name, r?.url].filter(Boolean).join(' · '), ...(r?.url ? {url: r.url} : {})};
    }
    /** btn : la puce ; hit : ce que la base sait (fiche, source, service, recueil) ; o.piste() : en faire une piste ; o.after() : après une fiche enregistrée */
    function menu(btn, cote, hit, o = {}) {
        const name = nameOf(hit), ro = kiosk(), items = [], rec = hit?.record;
        items.push({icon: rec ? '🏷' : '✎', label: rec ? T('Ouvrir la fiche de la cote') : T('Fiche de la cote…'), run: () => openRecord(cote, {after: o.after})});
        if (hit?.source) items.push({icon: '📚', label: T('Ouvrir la source « {t} »', {t: String(hit.source.title).slice(0, 60)}), run: () => openSource(hit.source.id)});
        const rc = rec?.recueil_id ? {id: rec.recueil_id, title: rec.recueil} : hit?.recueil;
        if (rc?.id) items.push({icon: '📚', label: T('Ouvrir le recueil « {t} »', {t: String(rc.title || '').slice(0, 60)}), run: () => (ext.openRecueil ? ext.openRecueil(rc.id) : null)});
        if (hit?.service) items.push({icon: '🏛', label: T('Dépôt : {n}', {n: hit.service.name}), run: () => { const s = A().state; s.listType = 'archive_services'; A().setModule?.('listes'); }});
        if (rec?.url) items.push({icon: '↗', label: T('Ouvrir son lien (dans le navigateur)'), run: () => window.open(rec.url, '_blank', 'noopener')});
        if (!hit) items.push({icon: '🔎', label: T('Chercher cette cote sur FranceArchives (dans le navigateur)'), run: () => window.open(`https://francearchives.gouv.fr/fr/search?q=${encodeURIComponent(cote)}`, '_blank', 'noopener')});
        items.push('-', {icon: '📋', label: T('Copier la cote'), run: async () => { try { await navigator.clipboard.writeText(cote); toast(T('Cote copiée.')); } catch (_) { toast(cote); } }});
        if (!ro && ext.connexions?.take) items.push({icon: '🧺', label: T('Mettre dans un panier'), run: () => ext.connexions.take([basketItem(cote, hit)], {anchor: btn})});
        if (!ro && ext.insertInfo?.insertBlock) items.push({icon: '📎', label: T('Insérer / joindre…'), run: () => { const it = basketItem(cote, hit); ext.insertInfo.insertBlock({text: it.value || cote, html: `<b>${esc(cote)}</b>${name ? ` — ${esc(name)}` : ''}`, items: [it], title: cote}, {anchor: btn}); }});
        if (!ro && o.piste) items.push({icon: '🧭', label: T('En faire une piste'), run: o.piste});
        UI().menuAt?.(btn, items, {title: `${T('Cote {c}', {c: cote})} · ${name || (hit ? T('dans ta base') : T('pas encore dans ta base'))}`});
    }
    function openSource(id) { const s = A().state; s.listType = 'sources_list'; s.currentSourceId = Number(id); if (ext.openSource) return ext.openSource(Number(id)); A().setModule?.('listes'); }

    /* ═════════ ✎ la fiche d'une cote ═════════ */
    async function openRecord(cote, {id = 0, after = null} = {}) {
        let d; try { d = await get('cote_get', id ? {id} : {cote}); } catch (error) { return toast(error.message, 'error'); }
        const r = d.record || {cote, title: '', series: '', url: '', dates: '', description: '', doc_type: '', note: '', consulted_on: '', state: '', links: []};
        if (!d.record && d.carriers?.source) { r.source_id = d.carriers.source.id; r.source = d.carriers.source.title; }
        if (!d.record && d.carriers?.recueil) { r.recueil_id = d.carriers.recueil.id; r.recueil = d.carriers.recueil.title; }
        const ro = kiosk(), P = window.LCNDA_PICKER, dis = ro ? ' disabled' : '';
        const ids = k => (r.links || []).filter(l => l.kind === k).map(l => l.id);
        const pick = (name, kind, value, multiple = false) => (P?.pickerField ? P.pickerField({name, kind, multiple, value}) : '');
        let recueils = []; try { recueils = (await A().api('recueils')).recueils || []; } catch (_) {}
        const dlg = document.createElement('dialog'); dlg.className = 'modal enq-perso-dlg enq-cote-dlg';
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('COTE D’ARCHIVES'))}</span><h2>🏷 ${esc(r.cote)}${r.title ? ` · ${esc(r.title)}` : ''}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="enq-dlg-body"><fieldset class="enq-cote-f"${dis}><div class="form-grid">
                <label>${esc(T('Cote'))}<input name="cote" maxlength="80" required value="${esc(r.cote)}"><small class="muted">${esc(T('Reconnue aussi écrite autrement : majuscules, espaces, points.'))}</small></label>
                <label>${esc(T('Nom'))}<input name="title" maxlength="300" value="${esc(r.title)}" placeholder="${esc(T('Ex. Registre matricule, classe 1890'))}"></label>
                <div><span class="pk-lab">${esc(T('Dépôt (service d’archives)'))}</span>${pick('cote_service', 'archive_service', r.archive_service_id ? {id: r.archive_service_id, title: r.service || '', kind: 'archive_service'} : null)}</div>
                <label>${esc(T('Fonds, série, sous-série'))}<input name="series" maxlength="200" value="${esc(r.series)}" placeholder="${esc(T('Ex. Série R — Affaires militaires'))}"></label>
                <label class="span-2">${esc(T('Lien'))}<input name="url" type="url" maxlength="1000" value="${esc(r.url)}" placeholder="https://…">${r.url ? `<small>${extLink(r.url)}</small>` : ''}</label>
                <label>${esc(T('Dates couvertes'))}<input name="dates" maxlength="120" value="${esc(r.dates)}" placeholder="1867–1921"></label>
                <label>${esc(T('Sorte de document'))}<select name="doc_type"><option value="">—</option>${TYPES.map(([k, l]) => `<option value="${k}"${r.doc_type === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <label class="span-2">${esc(T('Description'))}<textarea name="description" rows="3" maxlength="8000">${esc(r.description)}</textarea></label>
                <label>${esc(T('Consulté le'))}<input name="consulted_on" type="date" value="${esc(r.consulted_on)}"></label>
                <label>${esc(T('État'))}<select name="state"><option value="">—</option>${STATES.map(([k, ic, l]) => `<option value="${k}"${r.state === k ? ' selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select></label>
                <div class="span-2"><span class="pk-lab">${esc(T('Personnes'))}</span>${pick('cote_persons', 'person', ids('person'), true)}</div>
                <div><span class="pk-lab">${esc(T('Lieux'))}</span>${pick('cote_places', 'place', ids('place'), true)}</div>
                <div><span class="pk-lab">${esc(T('Événements'))}</span>${pick('cote_events', 'event', ids('event'), true)}</div>
                <div><span class="pk-lab">${esc(T('Médias joints'))}</span>${pick('cote_media', 'media', ids('media'), true)}</div>
                <div><span class="pk-lab">${esc(T('Source de la base'))}</span>${pick('cote_source', 'source', r.source_id ? {id: r.source_id, title: r.source || '', kind: 'source'} : null)}</div>
                <label>${esc(T('Recueil'))}<select name="recueil_id"><option value="">—</option>${recueils.map(x => `<option value="${Number(x.id)}"${Number(r.recueil_id) === Number(x.id) ? ' selected' : ''}>${esc(x.title)}${x.reference ? ` (${esc(x.reference)})` : ''}</option>`).join('')}</select></label>
                <label class="span-2">${esc(T('Note'))}<textarea name="note" rows="2" maxlength="8000">${esc(r.note)}</textarea></label>
            </div></fieldset>${r.aliases?.length ? `<p class="muted"><small>${esc(T('Aussi écrite : {l}', {l: r.aliases.join(', ')}))}</small></p>` : ''}</div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T(ro ? 'Fermer' : 'Annuler'))}</button>${ro ? '' : `<button type="submit" class="button" data-ok>${esc(T('Enregistrer'))}</button>`}</div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) dlg.close(); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); if (ro) return;
            const f = ev.target, v = n => String(f.elements[n]?.value ?? '').trim(), many = n => String(f.elements[n]?.value ?? '').split(',').map(Number).filter(Boolean);
            if (key(v('cote')).length < 2) { UI().fail ? UI().fail(f.elements.cote, T('Écris la cote.')) : toast(T('Écris la cote.'), 'error'); return; }
            const url = v('url');
            if (url && !cleanUrl(url)) { UI().fail ? UI().fail(f.elements.url, T('Une adresse qui commence par http:// ou https://')) : toast(T('Une adresse qui commence par http:// ou https://'), 'error'); return; }
            const body = {id: d.record?.id || 0, cote: v('cote'), title: v('title'), archive_service_id: Number(f.elements.cote_service?.value) || 0, series: v('series'), url: url ? cleanUrl(url) : '', dates: v('dates'),
                doc_type: v('doc_type'), description: v('description'), consulted_on: v('consulted_on'), state: v('state'), note: v('note'), source_id: Number(f.elements.cote_source?.value) || 0, recueil_id: Number(v('recueil_id')) || 0,
                links: [...many('cote_persons').map(id => ({kind: 'person', id})), ...many('cote_places').map(id => ({kind: 'place', id})), ...many('cote_events').map(id => ({kind: 'event', id})), ...many('cote_media').map(id => ({kind: 'media', id}))]};
            let res; try { res = await post('cote_save', body); } catch (error) { toast(error.message, 'error'); return; }
            dlg.close(); forget();
            const redo = async () => { await post('cote_save', {...body, id: res.id}); forget(); await after?.(); };
            undoToast(res.before ? T('Fiche de la cote « {c} » enregistrée', {c: body.cote}) : T('Cote « {c} » ajoutée à ta base', {c: body.cote}), {undo: async () => { await post('cote_restore', {id: res.id, before: res.before}); forget(); await after?.(); }, redo});
            await after?.();
        });
        dlg.showModal();
        return dlg;
    }

    /* ═════════ 🏷 la liste « Cotes » (Listes → Médias et documents) ═════════ */
    const LIST = 'cotes';
    function addList() { const app = A(); if (app?.defaultListTypes && !app.defaultListTypes.some(x => x[0] === LIST)) app.defaultListTypes.push([LIST, '04f1', '🏷 Cotes']); }
    addList(); document.addEventListener('DOMContentLoaded', addList, {once: true});
    const isHere = token => token === A().state?.workspaceToken && A().state?.module === 'listes' && A().state?.listType === LIST;
    const usesN = r => r.uses.enquetes.length + r.uses.pistes.length + r.uses.sources.length + r.uses.recueils.length;
    async function renderList(token) {
        const ws = document.getElementById('workspace'); if (!ws || !isHere(token)) return;
        const ro = kiosk();
        ws.innerHTML = `<section class="page ct-page" data-ct-page>${UI().pageHeader ? UI().pageHeader({title: T('🏷 Cotes'), where: T('Listes · Médias et documents'),
            help: esc(T('Toutes les cotes d’archives de ta base : leurs fiches, celles des sources et des recueils, et celles écrites dans les enquêtes et les pistes.')),
            primary: ro ? '' : `<button type="button" class="button" data-ct-new>＋ ${esc(T('Nouvelle cote'))}</button>`, actions: [`<button type="button" class="button secondary" data-ct-export>⤓ ${esc(T('Exporter'))}</button>`]}) : `<h2>🏷 ${esc(T('Cotes'))}</h2>`}
            <div data-ct-bar></div><div data-ct-list>${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</div></section>`;
        const root = ws.querySelector('[data-ct-page]');
        let D = null; try { D = await get('cotes_list'); } catch (error) { root.querySelector('[data-ct-list]').innerHTML = UI().notice ? UI().notice('error', error.message) : esc(error.message); return; }
        if (!isHere(token)) return;
        const rows = D.rows || [], svcs = [...new Set(rows.map(r => r.service).filter(Boolean))].sort();
        const bar = UI().listBar({key: 'listes:cotes', search: {placeholder: T('Chercher… (cote, nom, dépôt)')},
            filters: [{id: 'depot', label: T('Dépôt'), type: 'select', options: [['', T('Tous')], ...svcs.map(s => [s, s])]},
                {id: 'state', label: T('État'), type: 'select', options: [['', T('Tous')], ...STATES.map(([k, ic, l]) => [k, `${ic} ${T(l)}`])]},
                {id: 'nofiche', label: T('Sans fiche'), type: 'check', options: [['1', T('Seulement les cotes sans fiche')]]}],
            sort: {options: [['cote', T('Cote')], ['name', T('Nom')], ['uses', T('Les plus utilisées')], ['seen', T('Consultées récemment')]], value: 'cote'}, count: true,
            onChange: () => paint()});
        root.querySelector('[data-ct-bar]').appendChild(bar);
        const visible = () => {
            const st = bar.state, f = st.filters || {}, q = String(st.q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), qk = key(q);
            const no = [].concat(f.nofiche || []).includes('1') || f.nofiche === true || f.nofiche === '1';
            let l = rows.filter(r => (!f.depot || r.service === f.depot) && (!f.state || r.state === f.state) && (!no || !r.record)
                && (!q || `${r.cote} ${r.title} ${r.service} ${r.series} ${r.spellings.join(' ')}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q) || (qk.length >= 2 && r.key.includes(qk))));
            const s = st.sort || 'cote';
            l = l.slice().sort((a, b) => (s === 'name' ? (a.title || '~').localeCompare(b.title || '~', 'fr') : s === 'uses' ? usesN(b) - usesN(a) : s === 'seen' ? String(b.consulted_on).localeCompare(String(a.consulted_on)) : 0) || String(a.cote).localeCompare(String(b.cote), 'fr', {numeric: true}));
            return l;
        };
        const usesHtml = r => {
            const u = r.uses, b = [];
            if (u.enquetes.length) b.push(`<button type="button" class="table-link" data-ct-uses="enquetes:${esc(r.key)}">🕵️ ${u.enquetes.length}</button>`);
            if (u.pistes.length) b.push(`<button type="button" class="table-link" data-ct-uses="pistes:${esc(r.key)}">🧭 ${u.pistes.length}</button>`);
            if (u.sources.length) b.push(`<button type="button" class="table-link" data-ct-uses="sources:${esc(r.key)}">📚 ${u.sources.length}</button>`);
            if (u.recueils.length) b.push(`<button type="button" class="table-link" data-ct-uses="recueils:${esc(r.key)}">📖 ${u.recueils.length}</button>`);
            return b.join(' ') || '—';
        };
        const stateTxt = s => { const x = STATES.find(y => y[0] === s); return x ? `${x[1]} ${esc(T(x[2]))}` : ''; };
        const typeTxt = s => esc(T(TYPES.find(y => y[0] === s)?.[1] || ''));
        function paint() {
            const l = visible(); bar.setCount?.(l.length);
            root.querySelector('[data-ct-list]').innerHTML = l.length ? `<div class="data-table-wrap"><table class="data-table ct-table"><thead><tr><th>${esc(T('Cote'))}</th><th>${esc(T('Nom'))}</th><th>${esc(T('Dépôt'))}</th><th>${esc(T('Fonds, série'))}</th><th>${esc(T('Dates'))}</th><th>${esc(T('Sorte'))}</th><th>${esc(T('État'))}</th><th>${esc(T('Utilisée dans'))}</th><th>${esc(T('Consulté le'))}</th><th>${esc(T('Lien'))}</th><th></th></tr></thead><tbody>${l.map(r => `<tr data-ct-row="${esc(r.key)}" class="${r.record ? '' : 'is-nofiche'}" tabindex="0"><td><b>🏷 ${esc(r.cote)}</b>${r.spellings.length > 1 ? `<br><small class="muted">${esc(r.spellings.filter(s => s !== r.cote).join(', '))}</small>` : ''}</td><td>${r.record ? esc(r.title) : `${r.title ? esc(r.title) + '<br>' : ''}<span class="ui-badge">${esc(T('non renseignée'))}</span>`}</td><td>${esc(r.service)}</td><td>${esc(r.series)}</td><td>${esc(r.dates)}</td><td>${typeTxt(r.doc_type)}</td><td>${stateTxt(r.state)}</td><td>${usesHtml(r)}</td><td>${r.consulted_on ? esc(A().frDate ? A().frDate(r.consulted_on) : r.consulted_on) : ''}</td><td>${r.url ? extLink(r.url, T('lien')) : ''}</td><td class="ct-acts">${ro ? '' : `${r.record ? '' : `<button type="button" class="button small secondary" data-ct-fill="${esc(r.key)}">✎ ${esc(T('Compléter'))}</button>`}<button type="button" class="icon-button small" data-ct-more="${esc(r.key)}" aria-label="${esc(T('Plus d’actions (⋯)'))}" title="${esc(T('Plus d’actions (⋯)'))}">⋯</button>`}</td></tr>`).join('')}</tbody></table></div>`
                : (A().empty ? A().empty(T('Aucune cote pour l’instant : elles apparaissent dès qu’une source, un recueil, une enquête ou une piste en porte une.')) : '');
        }
        paint();
        const rowOf = k => rows.find(r => r.key === k);
        const reload = () => { forget(); if (isHere(token)) renderList(token); };
        root.addEventListener('click', ev => {
            const t = ev.target;
            if (t.closest('[data-ct-new]')) return openRecord('', {after: reload});
            if (t.closest('[data-ct-export]')) return exportCsv(visible(), t.closest('button'));
            const u = t.closest('[data-ct-uses]'); if (u) { const [kind, k] = u.dataset.ctUses.split(/:(.*)/); return usesMenu(u, kind, rowOf(k)); }
            const fill = t.closest('[data-ct-fill]'); if (fill) { const r = rowOf(fill.dataset.ctFill); return openRecord(r.cote, {after: reload}); }
            const more = t.closest('[data-ct-more]'); if (more) return rowMenu(more, rowOf(more.dataset.ctMore), rows, reload);
            if (t.closest('a, button, input, select')) return;
            const tr = t.closest('[data-ct-row]'); if (tr) { const r = rowOf(tr.dataset.ctRow); return r.record ? openRecord(r.cote, {id: r.record, after: reload}) : openRecord(r.cote, {after: reload}); }
        });
        root.addEventListener('keydown', ev => { const tr = ev.target.closest?.('[data-ct-row]'); if (tr && ev.key === 'Enter' && ev.target === tr) tr.click(); });
    }
    function usesMenu(btn, kind, r) {
        if (!r) return;
        const go = {enquetes: x => () => ext.openInvestigation?.(x.id), pistes: x => () => ext.openInvestigation?.(x.investigation_id), sources: x => () => openSource(x.id), recueils: x => () => ext.openRecueil?.(x.id)}[kind];
        UI().menuAt?.(btn, r.uses[kind].map(x => ({icon: {enquetes: '🕵️', pistes: '🧭', sources: '📚', recueils: '📖'}[kind], label: kind === 'pistes' ? `${x.title} — ${x.investigation}` : x.title || '#' + x.id, run: go(x)})), {title: `🏷 ${r.cote}`});
    }
    function rowMenu(btn, r, rows, reload) {
        if (!r) return;
        const items = [{icon: '✎', label: r.record ? T('Ouvrir la fiche de la cote') : T('Compléter'), run: () => openRecord(r.cote, {id: r.record || 0, after: reload})}];
        if (ext.connexions?.take) items.push({icon: '🧺', label: T('Mettre dans un panier'), run: () => ext.connexions.take([basketItem(r.cote, r.record ? {record: {title: r.title, url: r.url}} : null)], {anchor: btn})});
        // ⇄ fusionner : deux écritures de la même cote (l'une devient une « autre écriture » de l'autre, qui a ou prend une fiche)
        const others = rows.filter(x => x.key !== r.key);
        if (others.length) items.push('-', {icon: '⇄', label: T('Fusionner avec une autre écriture…'), run: () => setTimeout(() => UI().menuAt?.(btn, others.slice(0, 60).map(x => ({icon: x.record ? '🏷' : '·', label: `${x.cote}${x.title ? ' — ' + x.title : ''}`, run: () => merge(r, x, reload)})), {title: T('« {c} » est la même cote que…', {c: r.cote})}), 0)}); // (après la fermeture du premier menu)
        UI().menuAt?.(btn, items, {title: `🏷 ${r.cote}`});
    }
    /** a et b : deux lignes de la liste ; celle qui a une fiche la garde (sinon une fiche est faite pour b) ; ↶ Annuler */
    async function merge(a, b, reload) {
        try {
            let into = b.record ? b : a.record ? a : b, from = into === b ? a : b, made = null;
            if (!into.record) { const res = await post('cote_save', {cote: into.cote, title: into.title || from.title || ''}); into = {...into, record: res.id}; made = res; }
            const res = await post('cote_merge', {into_id: into.record, ...(from.record ? {from_id: from.record} : {from_cote: from.cote})});
            forget(); reload();
            undoToast(T('« {a} » et « {b} » : la même cote', {a: from.cote, b: into.cote}), {undo: async () => { await post('cote_merge_undo', {before_into: res.before_into, before_from: res.before_from}); if (made) await post('cote_restore', {id: made.id, before: null}); forget(); reload(); }});
        } catch (error) { toast(error.message, 'error'); }
    }
    function exportCsv(rows, anchor) {
        const head = [T('Cote'), T('Nom'), T('Dépôt'), T('Fonds, série'), T('Dates'), T('Sorte'), T('État'), T('Enquêtes'), T('Pistes'), T('Sources'), T('Recueils'), T('Consulté le'), T('Lien')];
        const data = [head, ...rows.map(r => [r.cote, r.title, r.service, r.series, r.dates, T(TYPES.find(y => y[0] === r.doc_type)?.[1] || ''), T(STATES.find(y => y[0] === r.state)?.[2] || ''), r.uses.enquetes.length, r.uses.pistes.length, r.uses.sources.length, r.uses.recueils.length, r.consulted_on, r.url])];
        const SH = window.LCNDA_SHEET;
        const csv = SH?.toCSV ? SH.toCSV(data, {sep: ';'}) : '﻿' + data.map(l => l.map(c => { let s = String(c ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n');
        const save = name => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
        if (kiosk()) return toast(T('Mode consultation : rien ne peut être exporté.'));
        if (UI().openExportDialog) return UI().openExportDialog({title: T('Exporter les cotes'), defaultName: 'cotes', quality: false, formats: [{id: 'csv', label: T('📊 Tableau CSV'), hint: T('pour un tableur'), ext: 'csv', run: async o => save(o.filename || 'cotes.csv')}]});
        save('cotes.csv');
    }
    ext.lists[LIST] = token => renderList(token);
    ext.cotes = {menu, openRecord, known, mark, key, forget, STATES, TYPES};
})();
