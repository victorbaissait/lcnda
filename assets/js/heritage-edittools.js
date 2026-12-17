/**
 * 🛠️ Listes → Outils de modification : les projets des éditeurs de l'app, un onglet par outil
 * (🎬 montage vidéo, 🎧 son, 🎚️ retouche des photos, ✒️ dessin vectoriel, 📐 mise en page des livres) : chercher, trier, ouvrir, renommer,
 * supprimer, ou en commencer un nouveau. Chargé après heritage-studio.js, heritage-studio-av.js et heritage-layout.js.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => A().escapeHtml(v ?? '');
    const toast = (...a) => A().toast(...a);
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    // ↶ Annuler au lieu de « Es-tu sûr ? » (H7) : le serveur garde le projet un jour (lib/projets_annuler.php), « restore_project » le remet
    const delUndo = action => async id => { const r = await post(action, {id}), tok = (r?.result || r)?.undo; return tok ? {undo: async () => { const x = await post('restore_project', {undo: tok}); return x?.result || x; }} : null; };
    ext.projectDelUndo = delUndo; // pour les outils ajoutés (arbre décoratif, faire-part, maison, diaporama…)
    /** les fenêtres « 📂 Projets » des outils (montage, son, retouche) : supprimé tout de suite, « ↶ Annuler » / « ↷ Rétablir » (onGone / onBack redessinent) */
    ext.deleteProjectWithUndo = async ({action, id, name, onGone, onBack}) => {
        const del = delUndo(action); let res = await del(id); onGone?.();
        if (res?.undo && A().undoToast) A().undoToast(i18n('Projet « {name} » supprimé', {name}), {undo: async () => { const x = await res.undo(); onBack?.(); return x; }, redo: async () => { res = await del(id); onGone?.(); }});
        else toast(i18n('Projet supprimé.'));
    };
    const TAB_KEY = 'genealogie-edittools-tab', VIEW_KEY = 'genealogie-edittools-view', SORT_KEY = 'genealogie-edittools-sort', STEP = 24;
    const UI = () => window.LCNDA_UI;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const fmtDate = d => window.LCNDA_UI?.when?.(d) || ''; // K4 : HTML <time>, date complète au survol
    const fmtDur = s => { s = Math.round(Number(s) || 0); return s ? (window.LCNDA_UI?.clock?.(s) || `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`) : ''; }; // K17 : « 3:20 », « 1:05:00 »

    /** Chaque outil : comment lire ses projets, les ouvrir, les renommer, les supprimer, en créer un */
    const TOOLS = [
        {key: 'montage', icon: '✂️', label: 'Montage vidéo', what: 'montage',
            load: async () => ((await api('montage_projects')).projects || []).map(p => ({id: p.id, name: p.name, date: p.updated_at, thumb: p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : '<span class="h-et-ico">🎬</span>', info: [A().plural(p.clips, 'morceau', 'morceaux'), A().plural(p.sources, 'rush', 'rushes'), fmtDur(p.duration)].filter(Boolean).join(' · ')})),
            open: (id, again) => ext.openMontageProject?.(id, again),
            create: again => ext.newMontage?.(again),
            rename: async (id, name) => { const r = await api('montage_project', {id}); await post('save_montage_project', {id, name, project: r.project}); },
            remove: delUndo('delete_montage_project'), undo: true, createLabel: '＋ Nouveau montage',
            get extra() { return ext.montageExtraHtml?.() || ''; }, onExtra: (k, again) => ext.montageExtra?.(k, again)}, // 🎞 GIF simple (heritage-gif-simple.js)
        {key: 'audio', icon: '🎧', label: 'Son', what: 'son', subtitle: 'Un seul outil, trois modes : ⚡ Rapide, 🎧 Simple, 🎚️ Studio. Chaque projet garde son mode.',
            load: async () => ((await api('audio_projects')).projects || []).map(p => ({id: p.id, name: p.name, date: p.updated_at, thumb: `<span class="h-et-ico">${p.mode === 'quick' ? '⚡' : p.mode === 'classic' ? '🎧' : '🎚️'}</span>`, info: [p.summary || '', p.media_title || i18n('son importé'), fmtDur(p.duration), p.exists ? '' : i18n('⚠ fichier de travail introuvable')].filter(Boolean).join(' · '), disabled: !p.exists})),
            open: (id, again) => ext.openAudioProject?.(id, again),
            create: again => ext.newAudioProject?.(again),
            rename: (id, name) => post('rename_audio_project', {id, name}),
            remove: delUndo('delete_audio_project'), undo: true, createLabel: '＋ Nouveau projet son',
            get extra() { return `<button type="button" class="button secondary" data-et-x="cassette" title="${esc(i18n('Une vieille cassette ou un dictaphone : souffle, bourdonnement, voix, volume, début et fin, pas à pas'))}">🧭 ${esc(i18n('Sauver une vieille cassette'))}</button><button type="button" class="button secondary" data-et-x="mic" title="${esc(i18n('Une lettre lue, un souvenir raconté : le son entre dans les médias puis s’ouvre dans le Studio son'))}">🎙️ ${esc(i18n('Enregistrer au micro'))}</button><button type="button" class="button secondary" data-et-x="quick" title="${esc(i18n('Un son de la base, nettoyé en deux minutes'))}">⚡ ${esc(i18n('Son rapide…'))}</button>`; },
            onExtra: async (k, again) => { // 🎧 maquette « Studio son » § 10
                if (k === 'mic') return ext.recordNewSound?.(again);
                const o = await ext._av?.pickOther('audio'); if (!o) return;
                const m = o.media ? {...o.media, media_type: 'audio'} : {id: 0, title: o.title || i18n('Son'), media_type: 'audio', src: o.src};
                if (k === 'cassette') return ext.openQuickSound?.(m, {onDone: again, guide: true});
                return ext.openSound?.(m, {onDone: again, mode: 'quick'});
            }},
        {key: 'retouch', icon: '🎚️', label: 'Retouche des photos', what: 'retouche',
            load: async () => ((await api('retouch_projects')).projects || []).map(p => ({id: p.id, name: p.name, date: p.updated_at, thumb: p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : '<span class="h-et-ico">🎚️</span>', info: [p.media_title || p.source, p.exists ? '' : i18n('⚠ photo de départ introuvable')].filter(Boolean).join(' · '), disabled: !p.exists})),
            open: id => ext.openRetouchProject?.(id),
            create: () => ext.pickRetouch?.(),
            rename: (id, name) => post('rename_retouch_project', {id, name}),
            remove: delUndo('delete_retouch_project'), undo: true, createLabel: '＋ Nouvelle retouche', get extra() { return `<button type="button" class="button secondary" data-et-canvas title="${esc(i18n('Une image vide (blanche, transparente ou d’une couleur), à la taille voulue, pour dessiner, écrire ou assembler des calques'))}">⬜ ${esc(i18n('Canevas vide'))}</button><button type="button" class="button secondary" data-et-restore title="${esc(i18n('Une vieille photo abîmée : redresser, couleurs, taches, déchirures, visages, colorisation, pas à pas'))}">🧭 ${esc(i18n('Restaurer une vieille photo'))}</button><button type="button" class="button secondary" data-et-idp title="${esc(i18n('Le portrait de plusieurs fiches recadré au même format (yeux à la même hauteur), puis utilisé comme portrait'))}">🪪 ${esc(i18n('Portraits d’identité'))}</button>`; }},
        {key: 'vector', icon: '✒️', label: 'Dessin vectoriel', what: 'dessin',
            load: async () => ((await api('vector_docs')).docs || []).map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: d.thumb ? `<img src="${esc(d.thumb)}" alt="">` : '<span class="h-et-ico">✒️</span>', info: A().plural(d.objects, 'objet')})),
            open: (id, again) => ext.openVectorEditor?.({id, onSaved: again, onClose: again}),
            create: again => ext.openVectorEditor?.({onSaved: again, onClose: again}),
            rename: (id, name) => post('rename_vector_doc', {id, name}),
            remove: delUndo('delete_vector_doc'), undo: true, createLabel: '＋ Nouveau dessin', get extra() { return `<button type="button" class="button secondary" data-et-vxblason>🛡️ ${esc(i18n('Nouveau blason'))}</button>`; }},
        {key: 'layout', icon: '📐', label: 'Mise en page (livres)', what: 'livre',
            load: async () => ((await api('layout_docs')).docs || []).map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: `<span class="h-et-cover">${ext.layoutCoverHtml?.(d.cover, 44) || '📐'}</span>`, info: [d.is_design ? `🎨 ${i18n('Design')}` : `📖 ${i18n('Livre')}`, A().plural(d.pages, 'page')].join(' · ')})),
            open: (id, again) => ext.openLayoutDoc?.(id, again),
            create: again => ext.newLayoutDoc?.('family', again),
            rename: async (id, name) => { const r = await api('layout_doc', {id}); await post('save_layout_doc', {id, name, is_design: r.is_design, doc: r.doc}); },
            remove: delUndo('delete_layout_doc'), undo: true, createLabel: '＋ Nouveau livre', get extra() { return `<button type="button" class="button secondary" data-et-blank>⬜ ${esc(i18n('Livre vide'))}</button><button type="button" class="button secondary" data-et-studio>↗ ${esc(i18n('Ouvrir l’atelier'))}</button>`; }},
    ];

    // d'autres fichiers ajoutent leur outil (arbre décoratif, transcription, diaporama, plan de maison…) : ext.editToolsExtra.push({key, icon, label, …})
    ext.editToolsExtra = ext.editToolsExtra || [];
    const baseTools = () => [...TOOLS, ...ext.editToolsExtra.filter(t => t.key !== 'house'), ...ext.editToolsExtra.filter(t => t.key === 'house')]; // la maison (plan et 3D) à la fin
    ext.editToolsList = () => baseTools(); // pour le widget « Raccourcis » (heritage-shortcuts.js) : les projets de chaque outil
    // l'ordre des outils et ceux qu'on cache (⚙️ Ranger les outils) ; il en reste toujours au moins un
    // + (maquette outils-ecran) fam : {outil: famille} quand un outil a changé de famille ; hidden peut contenir _recent, _fav, _video
    const ORDER_KEY = 'genealogie-edit-tools-order';
    const OE = () => ext.outilsEcran || null;
    const toolPrefs = () => { try { const v = JSON.parse(localStorage.getItem(ORDER_KEY) || '{}'); return {order: Array.isArray(v?.order) ? v.order : [], hidden: Array.isArray(v?.hidden) ? v.hidden : [], fam: v?.fam && typeof v.fam === 'object' && !Array.isArray(v.fam) ? v.fam : {}, famOrder: Array.isArray(v?.famOrder) ? v.famOrder.filter(k => typeof k === 'string') : []}; } catch (_) { return {order: [], hidden: [], fam: {}, famOrder: []}; } };
    /** les outils de l'écran : ceux des fichiers, et la page 🎬 « Faire une vidéo » (heritage-outils-ecran.js) */
    const screenTools = () => (OE()?.VIDEO_TOOL ? [OE().VIDEO_TOOL, ...baseTools()] : baseTools());
    const orderedTools = () => { const all = screenTools(), p = toolPrefs(); return [...p.order.map(k => all.find(t => t.key === k)).filter(Boolean), ...all.filter(t => !p.order.includes(t.key))]; };
    const allTools = () => { const p = toolPrefs(), list = orderedTools().filter(t => !p.hidden.includes(t.key)); return list.length ? list : orderedTools(); };
    const crossOn = k => !toolPrefs().hidden.includes(k);
    function arrangeTools(onDone) {
        const p = toolPrefs(), O = OE(), disp = O ? O.display() : 'flat';
        const li = t => `<li class="h-pet-lrow" data-k="${esc(t.key)}"><input type="checkbox" ${p.hidden.includes(t.key) ? '' : 'checked'} title="${esc(i18n('Montrer'))}" aria-label="${esc(i18n('Montrer'))}"><span>${t.icon} ${esc(i18n(t.label))}</span><button type="button" class="h-bt" data-up title="${esc(i18n('Monter'))}">↑</button><button type="button" class="h-bt" data-down title="${esc(i18n('Descendre'))}">↓</button></li>`;
        // la liste à ranger : les titres des familles, puis leurs outils (un outil passe d'une famille à l'autre avec ↑ / ↓)
        const famsHtml = O ? O.famList(p).map(f => { const ts = orderedTools().filter(t => O.famOf(t.key, p) === f.key); return f.key === 'other' && !ts.length ? '' : `<li class="h-oe-arr-fam" data-fam="${f.key}"><span>${f.icon} ${esc(i18n(f.label))}</span><button type="button" class="h-bt" data-fup title="${esc(i18n('Monter'))}" aria-label="${esc(i18n('Monter'))} — ${esc(i18n(f.label))}">↑</button><button type="button" class="h-bt" data-fdown title="${esc(i18n('Descendre'))}" aria-label="${esc(i18n('Descendre'))} — ${esc(i18n(f.label))}">↓</button></li>${ts.map(li).join('')}`; }).join('') : orderedTools().map(li).join('');
        ext.openDialog({eyebrow: i18n('OUTILS DE MODIFICATION'), title: `⚙️ ${i18n('Ranger les outils')}`, submitLabel: i18n('Enregistrer'),
            body: `${O ? `<fieldset class="h-oe-f"><legend>${esc(i18n('Comment montrer les onglets ?'))}</legend><label class="checkbox-line"><input type="radio" name="disp" value="fam" ${disp === 'fam' ? 'checked' : ''}> <span><b>${esc(i18n('Par familles'))}</b> : ${esc(i18n('Image, Son et vidéo, Texte et pages…'))}</span></label><label class="checkbox-line"><input type="radio" name="disp" value="flat" ${disp === 'flat' ? 'checked' : ''}> <span><b>${esc(i18n('Tous à plat'))}</b> : ${esc(i18n('comme avant, tous les onglets les uns à côté des autres'))}</span></label></fieldset>
                <p class="h-oe-f"><span>${esc(i18n('Tous les outils'))}</span><span><label class="checkbox-line"><input type="checkbox" name="x_recent" ${crossOn('_recent') ? 'checked' : ''}> 🕘 ${esc(i18n('Récents'))}</label> <label class="checkbox-line"><input type="checkbox" name="x_fav" ${crossOn('_fav') ? 'checked' : ''}> ⭐ ${esc(i18n('Favoris'))}</label></span></p>` : ''}
                <p class="muted">${i18n(O ? 'Range les onglets avec ↑ / ↓ (un outil passe ainsi d’une famille à l’autre) et décoche ceux que tu ne veux pas voir.' : 'Range les onglets avec la poignée ⠿ (ou Alt + ↑ / ↓) et décoche ceux que tu ne veux pas voir.')}</p><ol class="h-pet-layout" data-list>${famsHtml}</ol><button type="button" class="button small secondary" data-reset>↺ ${esc(i18n('Remettre comme au départ'))}</button>`,
            onOpen: dg => dg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const li = b.closest('[data-k]');
                // ↑ / ↓ sur le titre d'une famille : toute la famille (titre + ses outils) passe avant ou après sa voisine
                const fh = b.closest('[data-fam]');
                if (fh && (b.hasAttribute('data-fup') || b.hasAttribute('data-fdown'))) { const block = h => { const out = [h]; let n = h.nextElementSibling; while (n && !n.dataset.fam) { out.push(n); n = n.nextElementSibling; } return out; };
                    const heads = [...fh.parentElement.children].filter(x => x.dataset.fam), i = heads.indexOf(fh);
                    if (b.hasAttribute('data-fup') && i > 0) heads[i - 1].before(...block(fh));
                    else if (b.hasAttribute('data-fdown') && i < heads.length - 1) { const nb = block(heads[i + 1]); nb[nb.length - 1].after(...block(fh)); }
                    b.focus(); return; }
                // ↑ au-dessus du titre de la famille d'avant : l'outil change de famille (la première reste la première)
                if (b.hasAttribute('data-up')) { const prev = li.previousElementSibling; if (prev && !(prev.dataset.fam && !prev.previousElementSibling)) prev.before(li); }
                else if (b.hasAttribute('data-down')) li.nextElementSibling?.after(li);
                else if (b.hasAttribute('data-reset')) { try { localStorage.removeItem(ORDER_KEY); } catch (_) {} O?.setDisplay('fam'); dg.close(); onDone?.(); } }),
            onSubmit: f => { const li = [...f.querySelectorAll('[data-k]')], hidden = li.filter(x => !x.querySelector('input').checked).map(x => x.dataset.k); if (hidden.length >= li.length) return UI()?.fail ? UI().fail(f.querySelector('[data-list]'), i18n('Garde au moins un outil : coche celui que tu veux voir.')) : (toast(i18n('Garde au moins un outil.'), 'error'), false); // K1 : sous la liste, la fenêtre reste ouverte
                const fam = {}; let cur = '';
                [...f.querySelectorAll('[data-list] > li')].forEach(x => { if (x.dataset.fam) cur = x.dataset.fam; else if (O && cur && O.defaultFam(x.dataset.k) !== cur) fam[x.dataset.k] = cur; });
                if (f.elements.x_recent && !f.elements.x_recent.checked) hidden.push('_recent'); if (f.elements.x_fav && !f.elements.x_fav.checked) hidden.push('_fav');
                if (O && f.elements.disp) O.setDisplay(f.elements.disp.value);
                const famOrder = [...f.querySelectorAll('[data-list] > [data-fam]')].map(x => x.dataset.fam);
                try { localStorage.setItem(ORDER_KEY, JSON.stringify({order: li.map(x => x.dataset.k), hidden, ...(Object.keys(fam).length ? {fam} : {}), ...(O && famOrder.length ? {famOrder} : {})})); } catch (_) {} onDone?.(); }});
    }
    ext.arrangeEditTools = arrangeTools;
    /** ouvrir Listes → 🛠️ Outils de modification sur un outil (les raccourcis de la barre du haut) */
    ext.openEditToolTab = key => { try { localStorage.setItem(TAB_KEY, key); } catch (_) {} const S = A().state; S.listType = 'edit_tools'; return A().setModule('listes'); };
    // les cartes des projets (C6) : grande vignette, nom, détails, date, boutons
    const ensureCss = () => { OE()?.ensureCss(); if (document.getElementById('h-et-css')) return; const st = document.createElement('style'); st.id = 'h-et-css'; st.textContent = `
.h-et-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
.h-et-bar .ui-sortbar{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap}
.h-et-cards .ui-card-act .button{min-height:30px}
.h-et-cards .ui-card-thumb .h-et-ico,.h-et-cards .ui-card-thumb .h-et-cover{font-size:46px}
.h-et-page .ui-more{margin:14px auto 0;display:block}
`; document.head.appendChild(st); };
    ext.lists = ext.lists || {};
    const CROSS = ['_recent', '_fav'];
    ext.lists.edit_tools = async token => {
        const S = A().state, ws = A().$('#workspace'), O = OE();
        let tab = (() => { try { return localStorage.getItem(TAB_KEY) || 'montage'; } catch (_) { return 'montage'; } })();
        const tabOk = k => (CROSS.includes(k) ? !!O && crossOn(k) : allTools().some(t => t.key === k));
        if (!tabOk(tab)) tab = allTools().some(t => t.key === 'montage') ? 'montage' : allTools()[0].key;
        let q = '', sort = (() => { try { return localStorage.getItem(SORT_KEY) || 'recent'; } catch (_) { return 'recent'; } })(), rows = [], loading = false, shown = STEP, tagF = '';
        const sel = new Set(); // les projets cochés : « outil:id »
        // « Liste | Fiches » retenu pour chaque outil : {montage: 'list', retouch: 'cards', …}
        const views = () => { try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
        const viewOf = k => (views()[k] === 'cards' ? 'cards' : 'list');
        let view = viewOf(tab);
        if (!['recent', 'old', 'az', 'za'].includes(sort)) sort = 'recent';
        const isCross = () => CROSS.includes(tab);
        const toolOf = k => screenTools().find(t => t.key === k);
        const tool = () => (isCross() ? {key: tab, icon: tab === '_fav' ? '⭐' : '🕘', label: tab === '_fav' ? 'Favoris (tous les outils)' : 'Récents (tous les outils)', what: 'projet', cross: true} : allTools().find(t => t.key === tab) || allTools()[0]);
        const keyOf = r => `${r.tool}:${r.id}`;
        const meta = r => (O ? O.metaOf(r.tool, r.id) : {fav: false, tags: []});
        const visible = () => {
            const n = s => String(s || '').toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');
            const words = n(q).split(/\s+/).filter(Boolean);
            const list = rows.filter(r => words.every(w => n(`${r.name} ${r.info} ${(meta(r).tags || []).join(' ')}`).includes(w)) && (!tagF || (meta(r).tags || []).includes(tagF)));
            const by = {recent: (a, b) => String(b.date).localeCompare(String(a.date)), old: (a, b) => String(a.date).localeCompare(String(b.date)), az: (a, b) => a.name.localeCompare(b.name, 'fr', {sensitivity: 'base'}), za: (a, b) => b.name.localeCompare(a.name, 'fr', {sensitivity: 'base'})}[sort];
            if (tab === '_recent') return list; // déjà dans l'ordre : le dernier ouvert ou modifié en tête
            return list.sort((a, b) => (meta(b).fav ? 1 : 0) - (meta(a).fav ? 1 : 0) || by(a, b)); // ⭐ les favoris en tête de la liste de leur outil
        };
        const tagsHtml = r => (meta(r).tags || []).map(g => `<span class="h-oe-tag" style="--tc:${esc(O.tagColor(g))}">${esc(g)}</span>`).join('');
        const star = r => (O ? `<button type="button" class="h-oe-star${meta(r).fav ? ' is-on' : ''}" data-oe-star aria-pressed="${!!meta(r).fav}" title="${esc(meta(r).fav ? i18n('Retirer des favoris') : i18n('Mettre en favori'))}" aria-label="${esc(meta(r).fav ? i18n('Retirer des favoris') : i18n('Mettre en favori'))}">${meta(r).fav ? '★' : '☆'}</button>` : '');
        const check = r => (O ? `<input type="checkbox" data-oe-sel="${esc(keyOf(r))}" ${sel.has(keyOf(r)) ? 'checked' : ''} aria-label="${esc(i18n('Cocher « {name} »', {name: r.name}))}">` : '');
        const acts = r => `<div class="h-et-act"><button type="button" class="button small" data-et-open="${r.id}" ${r.disabled ? 'disabled' : ''}>${esc(i18n('Ouvrir'))}</button><button type="button" class="icon-button small" data-et-ren="${r.id}" title="${esc(i18n('Renommer'))}" aria-label="${esc(i18n('Renommer'))}">✎</button><button type="button" class="icon-button small" data-et-del="${r.id}" title="${esc(i18n('Supprimer le projet'))}" aria-label="${esc(i18n('Supprimer le projet'))}">🗑</button>${O ? `<button type="button" class="icon-button small" data-oe-more="${r.id}" title="${esc(i18n('Plus d’actions'))}" aria-label="${esc(i18n('Plus d’actions'))}" aria-haspopup="menu" aria-expanded="false">⋯</button>` : ''}</div>`;
        const infoOf = r => [isCross() ? i18n(toolOf(r.tool)?.label || '') : '', r.info].filter(Boolean).join(' · ');
        const drawBatch = () => {
            const b = ws.querySelector('[data-oe-batch]'); if (!b) return;
            b.classList.toggle('is-on', sel.size > 0); b.querySelector('[data-oe-batchn]').textContent = A().plural(sel.size, 'projet coché', 'projets cochés');
        };
        const drawChips = () => {
            const box = ws.querySelector('[data-oe-chips]'); if (!box || !O) return;
            const all = [...new Set([...O.tags().map(x => x.name), ...rows.flatMap(r => meta(r).tags || [])])];
            if (tagF && !all.includes(tagF)) tagF = '';
            box.innerHTML = `<span class="small muted">${esc(i18n('Étiquettes :'))}</span><button type="button" class="h-oe-chip${tagF ? '' : ' is-active'}" data-oe-tagf="">${esc(i18n('Toutes'))}</button>${all.map(g => `<button type="button" class="h-oe-chip${tagF === g ? ' is-active' : ''}" data-oe-tagf="${esc(g)}" style="--tc:${esc(O.tagColor(g))}" aria-pressed="${tagF === g}">${esc(g)}</button>`).join('')}<button type="button" class="h-oe-chip" data-oe-newtag>＋ ${esc(i18n('Nouvelle étiquette'))}</button>`;
        };
        const drawList = () => {
            const box = ws.querySelector('[data-et-list]'); if (!box) return;
            const t = tool(), list = visible(), part = list.slice(0, shown), U = UI();
            const bar = ws.querySelector('.ui-listbar'); if (bar?.setCount) bar.setCount(loading ? '' : (list.length !== rows.length ? i18n('{shown} sur {n}', {shown: A().plural(list.length, 'projet'), n: rows.length}) : A().plural(list.length, 'projet')));
            drawChips(); drawBatch();
            if (loading) { box.innerHTML = U?.skeleton ? U.skeleton(4) : `<div class="loading-block">${i18n('Chargement…')}</div>`; return; }
            box.innerHTML = list.length ? (view === 'cards'
                ? `<div class="h-et-cards">${U.cardsHtml(part.map(r => ({thumb: r.thumb, name: r.name, open: `data-et-open="${r.id}"`, attrs: `data-et-tool="${esc(r.tool)}"`, cls: sel.has(keyOf(r)) ? 'is-sel' : '', disabled: r.disabled, lines: [infoOf(r), O && (meta(r).tags || []).length ? {html: tagsHtml(r)} : ''], when: r.date, whenLabel: i18n('Modifié'), quick: O ? `${star(r)}${check(r)}` : '', menu: [`<button type="button" data-et-ren="${r.id}">✎ ${esc(i18n('Renommer'))}</button>`, ...(O ? [`<button type="button" data-oe-more="${r.id}">⋯ ${esc(i18n('Plus d’actions'))}</button>`] : []), `<button type="button" class="danger" data-et-del="${r.id}">🗑 ${esc(i18n('Supprimer le projet'))}</button>`]})))}</div>`
                : `<div class="data-table-wrap"><table class="data-table h-et-table"><thead><tr>${O ? `<th class="h-oe-ck"><input type="checkbox" data-oe-selall aria-label="${esc(i18n('Tout cocher'))}" ${part.length && part.every(r => sel.has(keyOf(r))) ? 'checked' : ''}></th><th class="h-oe-ck"><span class="sr-only">${esc(i18n('Favori'))}</span></th>` : ''}<th></th><th>${i18n('Nom')}</th><th>${i18n('Détails')}</th><th>${i18n('Modifié')}</th><th></th></tr></thead><tbody>${part.map(r => `<tr data-et-tool="${esc(r.tool)}" class="${sel.has(keyOf(r)) ? 'is-sel' : ''}">${O ? `<td class="h-oe-ck">${check(r)}</td><td class="h-oe-ck">${star(r)}</td>` : ''}<td class="h-et-thumb">${r.thumb}</td><td><button type="button" class="table-link" data-et-open="${r.id}" ${r.disabled ? 'disabled' : ''}>${esc(r.name)}</button>${O ? `<div>${tagsHtml(r)}</div>` : ''}</td><td class="muted">${esc(infoOf(r))}</td><td>${fmtDate(r.date)}</td><td>${acts(r)}</td></tr>`).join('')}</tbody></table></div>`)
                : rows.length ? A().emptyState({icon: '🔎', text: tagF && !q.trim() ? i18n('Aucun projet avec l’étiquette « {q} »', {q: tagF}) : i18n('Aucun projet pour « {q} »', {q: q.trim()}), hint: i18n('Vérifie l’orthographe, ou cherche un autre mot (nom, photo, détails).'), action: {label: `× ${i18n('Vider la recherche')}`, attrs: 'data-et-clear'}})
                    : t.cross ? A().emptyState({icon: t.icon, text: tab === '_fav' ? i18n('Pas encore de favori') : i18n('Pas encore de projet récent'), hint: tab === '_fav' ? i18n('Clique l’étoile ☆ d’un projet : il remonte en haut de la liste de son outil et apparaît ici.') : i18n('Les derniers projets ouverts ou modifiés, tous outils mélangés, s’affichent ici.')})
                    : A().emptyState({icon: t.icon || '🗂️', text: i18n('Aucun projet de {what} pour l’instant', {what: i18n(t.what, {ctx: 'projet'})}), hint: i18n('Commence-en un : il apparaîtra ici, avec les autres, pour le rouvrir plus tard.'), action: {label: i18n(t.createLabel), attrs: 'data-et-new'}});
            if (list.length > shown && U?.moreButton) box.appendChild(U.moreButton({remaining: list.length - shown, step: STEP, onClick: () => { shown += STEP; drawList(); }}));
        };
        const load = async () => {
            loading = true; shown = STEP; drawList();
            const t = tool();
            try {
                if (O) await O.loadMeta();
                if (t.hub) rows = [];
                else if (t.cross) {
                    const all = await O.loadAll(baseTools(), true), op = r => { const m = O.metaOf(r.tool, r.id); return String(m.opened_at || '') > String(r.date || '') ? String(m.opened_at) : String(r.date || ''); };
                    rows = tab === '_fav' ? all.filter(r => O.metaOf(r.tool, r.id).fav) : all.slice().sort((a, b) => op(b).localeCompare(op(a))).slice(0, 30);
                } else rows = ((await t.load()) || []).map(r => ({...r, tool: t.key}));
            } catch (err) { rows = []; toast(err.message, 'error'); }
            [...sel].forEach(k => { if (!rows.some(r => keyOf(r) === k)) sel.delete(k); });
            loading = false; if (token !== S.workspaceToken || S.module !== 'listes') return; drawList();
        };
        const again = () => { if (S.module === 'listes' && S.listType === 'edit_tools') { O?.forgetAll(); load(); } };
        ext.refreshEditTools = () => { if (ws.querySelector('.h-et-page')) again(); };
        const setTab = k => { tab = k; sel.clear(); tagF = ''; try { localStorage.setItem(TAB_KEY, tab); } catch (_) {} drawPage(); };
        /** les onglets : par familles (deux rangées) ou tous à plat (comme avant) */
        const tabsHtml = () => {
            const tools = allTools(), cross = O ? CROSS.filter(crossOn) : [];
            const crossBtn = (k, cls = 'enquetes-tab-btn') => { const c = O.CROSS.find(x => x.key === k); return `<button type="button" class="${tab === k ? 'is-active ' : ''}${cls}" data-et-tab="${k}" title="${esc(i18n(c.title))}"><span class="enquetes-tab-icon" aria-hidden="true">${c.icon}</span><span>${esc(i18n(c.label))}</span></button>`; };
            const toolBtn = x => `<button type="button" class="${x.key === tab ? 'is-active ' : ''}enquetes-tab-btn" data-et-tab="${x.key}"><span class="enquetes-tab-icon" aria-hidden="true">${x.icon}</span><span>${esc(i18n(x.label))}</span></button>`;
            const segDisp = O ? `<div class="h-oe-disp"><span class="small muted">${esc(i18n('Onglets :'))}</span><div class="h-oe-seg" role="group" aria-label="${esc(i18n('Affichage des onglets'))}"><button type="button" class="${O.display() === 'fam' ? 'is-active' : ''}" data-oe-disp="fam" aria-pressed="${O.display() === 'fam'}">${esc(i18n('Par familles'))}</button><button type="button" class="${O.display() === 'flat' ? 'is-active' : ''}" data-oe-disp="flat" aria-pressed="${O.display() === 'flat'}">${esc(i18n('Tous à plat (comme avant)'))}</button></div></div>` : '';
            if (!O || O.display() === 'flat') return `${segDisp}<div class="segmented enquetes-tab-toggle h-et-tabs">${cross.map(k => crossBtn(k)).join('')}${tools.map(toolBtn).join('')}</div>`;
            const p = toolPrefs(), fams = O.famList(p).map(f => ({...f, tools: tools.filter(t => O.famOf(t.key, p) === f.key)})).filter(f => f.tools.length);
            const curFam = isCross() ? tab : (fams.find(f => f.tools.some(t => t.key === tab))?.key || fams[0]?.key);
            // les outils des autres familles restent dans la page (cachés) : un raccourci ou un ancien lien vers un onglet marche toujours
            return `${segDisp}<div class="h-et-fams" role="tablist" aria-label="${esc(i18n('Familles d’outils'))}">${cross.map(k => { const c = O.CROSS.find(x => x.key === k); return `<button type="button" role="tab" class="${curFam === k ? 'is-active' : ''}" data-et-fam="${k}" aria-selected="${curFam === k}" title="${esc(i18n(c.title))}">${c.icon} ${esc(i18n(c.label))}</button>`; }).join('')}${fams.map(f => `<button type="button" role="tab" class="${curFam === f.key ? 'is-active' : ''}" data-et-fam="${f.key}" aria-selected="${curFam === f.key}">${f.icon} ${esc(i18n(f.label))}<span class="h-oe-n">${f.tools.filter(t => !t.hub).length}</span></button>`).join('')}</div>
                <div class="h-et-subtabs">${isCross() ? `<span class="h-oe-hint">${esc(tab === '_fav' ? i18n('Les projets que tu as marqués d’une ⭐, tous outils confondus.') : i18n('Les derniers projets ouverts, tous outils confondus.'))}</span>` : ''}${[...fams].sort((a, b) => (b.key === curFam) - (a.key === curFam)).map(f => f.tools.map(x => `<button type="button" class="${x.key === tab ? 'is-active' : ''}" data-et-tab="${x.key}" ${f.key === curFam && !isCross() ? '' : 'hidden'}>${x.icon} ${esc(i18n(x.label))}</button>`).join('')).join('')}</div>`; // la famille montrée d'abord, les autres (cachées) ensuite
        };
        const drawPage = () => {
            const t = tool(), U = UI();
            sel.clear();
            const sub = t.subtitle ? `<p class="h-oe-sub">${esc(i18n(t.subtitle))}${t.seeAlso ? ` ${t.seeAlso()}` : ''}</p>` : (t.seeAlso ? `<p class="h-oe-sub">${t.seeAlso()}</p>` : '');
            const sonPick = t.key === 'audio' && ext.soundModes ? `<div class="h-oe-sonpick"><span class="small muted">${esc(i18n('Mode qui s’ouvre :'))}</span>${ext.soundModes.seg(ext.soundModes.current(), true).replace('data-oe-sonmode', 'data-oe-sonpick').replace(/data-oe-sonmode/g, 'data-oe-sonpick')}<span class="h-oe-desc" data-oe-sondesc>${esc(i18n(ext.soundModes.SON.find(x => x[0] === ext.soundModes.current())[3]))}</span></div>` : '';
            ws.innerHTML = `<section class="page collection-page h-et-page" data-dnd-off><header class="page-header"><div><span class="eyebrow">${i18n('LISTES')}</span><h2>🛠️ ${i18n('Outils de modification')}</h2><p>${i18n('Les projets des outils de l’app : choisis un outil, puis ouvre, cherche, trie, renomme ou commence un projet.')}</p></div><div class="page-actions"><button type="button" class="button small secondary" data-calculette-open title="${esc(i18n('Une calculette flottante (simple, scientifique, courbes, mesures anciennes, dates des actes), qui reste ouverte au-dessus de l’app'))}">🧮 ${i18n('Calculette')}</button>${ext.petitsOutils ? `<button type="button" class="button small secondary" data-petits-outils-open="" title="${esc(i18n('Tous les petits outils au même endroit : calculette, dates, GIF, mèmes, comparer des textes…'))}">🧰 ${i18n('Petits outils')}</button>` : ''}<button type="button" class="button small secondary" data-et-arrange title="${esc(i18n('L’ordre des outils, et ceux qu’on montre'))}">⚙️ ${i18n('Ranger les outils')}</button>${O && !O.kiosk() ? `<button type="button" class="button small secondary" data-oe-import title="${esc(i18n('Un fichier de projet (.lcnda-projet) enregistré avec « ⤓ Exporter le projet »'))}">⤒ ${esc(i18n('Importer un projet'))}</button>` : ''}</div></header>
                ${O ? `<div class="h-oe-gsearch"><label for="h-oe-gq">🔍 ${esc(i18n('Chercher dans tous mes projets'))}</label><input id="h-oe-gq" type="search" autocomplete="off" placeholder="${esc(i18n('Un nom, un lieu, une photo… (ex. : mazaud)'))}"></div>` : ''}
                ${tabsHtml()}
                ${t.hub ? (t.hubHtml ? t.hubHtml() : O.hubHtml()) : `${sub}${sonPick}<div class="h-et-bar"><span class="spacer"></span>${t.cross ? '' : `<button type="button" class="button" data-et-new>${esc(i18n(t.createLabel))}</button>${t.extra || ''}`}</div>
                <div data-et-sortslot></div>
                ${O ? `<div class="h-oe-chips" data-oe-chips></div><div class="h-oe-batch" data-oe-batch role="toolbar" aria-label="${esc(i18n('Actions sur la sélection'))}"><strong data-oe-batchn></strong><span class="spacer"></span><button type="button" class="button small secondary danger" data-oe-bdel>🗑 ${esc(i18n('Supprimer'))}</button><button type="button" class="button small secondary" data-oe-bexp>⤓ ${esc(i18n('Exporter'))}</button><button type="button" class="button small secondary" data-oe-btag>🏷 ${esc(i18n('Étiqueter'))}</button><button type="button" class="button small secondary" data-oe-bnone>× ${esc(i18n('Tout décocher'))}</button></div>` : ''}
                <div data-et-list></div>`}</section>`;
            ensureCss();
            view = viewOf(tab);
            const gq = ws.querySelector('#h-oe-gq');
            if (gq && O) O.attachGlobalSearch(gq, {tools: () => allTools().filter(x => !x.hub), onTool: k => setTab(k),
                onProject: async (k, pid) => { const x = toolOf(k); if (!x) return; O.opened(k, pid); try { await x.open(Number(pid), again); } catch (e) { toast(e.message, 'error'); } }});
            if (t.hub) { t.onHub?.(ws.querySelector('.h-et-page')); return; } // 🔄 t.onHub : la page d'un onglet sans projets (app-convertir.js)
            const slot = ws.querySelector('[data-et-sortslot]');
            // H10 : la barre commune (🔍 Chercher · Liste | Fiches · Trier), retenue pour chaque outil (« lcnda-listbar:listes:edit_tools:<outil> »)
            const viewOpt = {key: '', value: view, what: i18n('projets'), onChange: v => { view = v; const all = views(); all[tab] = v; try { localStorage.setItem(VIEW_KEY, JSON.stringify(all)); } catch (_) {} drawList(); }};
            const bar = U.listBar({key: `listes:edit_tools:${tab}`, search: {placeholder: i18n('Chercher un projet… (nom, photo, détails)'), value: q}, view: viewOpt,
                sort: tab === '_recent' ? null : {options: [['recent', i18n('Les plus récents')], ['old', i18n('Les plus anciens')], ['az', 'A → Z'], ['za', 'Z → A']], value: sort},
                onChange: b => { q = b.q; if (b.sort && b.sort !== sort) { sort = b.sort; try { localStorage.setItem(SORT_KEY, sort); } catch (_) {} } shown = STEP; drawList(); }});
            q = bar.state.q; if (bar.state.sort) sort = bar.state.sort; view = bar.state.view;
            slot.replaceWith(bar);
            load();
        };
        drawPage();
        /** les projets cochés, en lignes {tool, id, name} */
        const picked = () => rows.filter(r => sel.has(keyOf(r)));
        const rowOf = (b, id) => { const k = b.closest('[data-et-tool]')?.dataset.etTool || tool().key; return rows.find(x => x.id === Number(id) && x.tool === k) || rows.find(x => x.id === Number(id)); };
        /** ⋯ d'un projet : Ouvrir, Renommer, Dupliquer, Étiqueter, Exporter, (passerelles), Supprimer */
        const moreMenu = (b, r) => {
            const t = toolOf(r.tool); if (!t || !UI()?.menuAt) return;
            const whyDup = O.canDup(t), whyExp = O.canExport(t), ro = O.kiosk();
            UI().menuAt(b, [
                {icon: '↗', label: i18n('Ouvrir'), disabled: !!r.disabled, run: () => { O.opened(r.tool, r.id); t.open(r.id, again); }},
                {icon: '✎', label: i18n('Renommer'), disabled: ro, run: () => rename(t, r)},
                {icon: '⧉', label: i18n('Dupliquer'), help: whyDup || i18n('une copie à modifier sans toucher l’original'), disabled: !!whyDup || ro, run: () => dup(t, r)},
                {icon: '🏷', label: i18n('Étiqueter…'), disabled: ro, run: () => O.tagDialog([{tool: r.tool, pid: r.id}], drawList)},
                {icon: '⤓', label: i18n('Exporter le projet'), help: whyExp || i18n('un fichier à réimporter avec « ⤒ Importer un projet »'), disabled: !!whyExp, run: () => O.exportProject(t, r).catch(e => toast(e.message, 'error'))},
                ...(r.tool === 'maps' && ext.mapBridge ? [{icon: '↗', label: i18n('Ouvrir dans Cartes à dessiner'), help: i18n('une copie avec les mêmes lieux ; l’original ne bouge pas'), run: () => ext.mapBridge.toDraw({id: r.id, name: r.name}).catch(e => toast(e.message, 'error'))}] : []),
                ...(r.tool === 'cartelibre' && ext.mapBridge ? [{icon: '↗', label: i18n('Ouvrir dans Carte'), help: i18n('une copie avec les mêmes lieux ; l’original ne bouge pas'), run: () => ext.mapBridge.toMap({id: r.id, name: r.name}).catch(e => toast(e.message, 'error'))}] : []),
                {icon: '🗑', label: i18n('Supprimer le projet'), danger: true, disabled: ro, run: () => del(t, r)},
            ], {title: `« ${r.name} »`, id: 'edittools-projet'});
        };
        async function rename(t, r) { const n = await A().askText({title: i18n('Renommer le projet'), message: i18n('Nouveau nom :'), value: r?.name || '', okLabel: i18n('Renommer')}); if (!n?.trim()) return; await t.rename(r.id, n.trim().slice(0, 160)); toast(i18n('Projet renommé.')); O?.forgetAll(); return load(); }
        async function dup(t, r) {
            try { const x = await O.duplicate(t, r); O.forgetAll(); await load();
                toast(i18n('Copie créée : « {name} ». L’original ne bouge pas.', {name: x?.name || r.name}), '', x?.id ? {action: {label: i18n('↗ Ouvrir'), run: () => t.open(Number(x.id), again)}} : {}); }
            catch (e) { toast(e.message, 'error'); }
        }
        async function del(t, r) { // H7 : l'outil sait remettre son projet (undo: true) → supprimé tout de suite, « ↶ Annuler » puis « ↷ Rétablir » ; sinon la question
            if (!t.undo && !await A().confirmBox(i18n('Les photos, vidéos et sons restent dans les Médias.'), {title: i18n('Supprimer le projet « {name} » ?', {name: r.name}), okLabel: i18n('Supprimer le projet')})) return;
            let res = await t.remove(r.id);
            if (res && typeof res.undo === 'function' && A().undoToast) A().undoToast(i18n('Projet « {name} » supprimé', {name: r.name}), {undo: async () => { const x = await res.undo(); O?.forgetAll(); load(); return x; }, redo: async () => { res = await t.remove(res?.restoredId || r.id); O?.forgetAll(); load(); }});
            else toast(i18n('Projet supprimé.'));
            O?.forgetAll(); return load();
        }
        /** 🗑 les projets cochés : supprimés tout de suite, un seul « ↶ Annuler » qui les remet tous */
        async function delMany(list) {
            const items = list.map(r => ({r, t: toolOf(r.tool)})).filter(x => x.t);
            const noUndo = items.filter(x => !x.t.undo);
            if (noUndo.length && !await A().confirmBox(i18n('{what} ne pourront pas être remis : {names}. Les photos, vidéos et sons restent dans les Médias.', {what: A().plural(noUndo.length, 'projet', 'projets'), names: noUndo.map(x => x.r.name).join(', ')}), {title: i18n('Supprimer {what} ?', {what: A().plural(items.length, 'projet')}), okLabel: i18n('Supprimer')})) return;
            const undos = []; let n = 0;
            for (const {r, t} of items) { try { const res = await t.remove(r.id); n++; if (res && typeof res.undo === 'function') undos.push(res.undo); } catch (e) { toast(`${r.name} : ${e.message}`, 'error'); } }
            sel.clear(); O.forgetAll(); await load();
            const msg = i18n('{what}. Les photos, vidéos et sons restent dans les Médias.', {what: A().plural(n, 'projet supprimé', 'projets supprimés')});
            if (undos.length && A().undoToast) A().undoToast(`🗑 ${msg}`, {undo: async () => { for (const u of undos) { try { await u(); } catch (_) {} } O.forgetAll(); load(); }});
            else toast(msg);
        }
        ws.onclick = async e => {
            const b = e.target.closest('button, input[type=checkbox]'); if (!b || !ws.querySelector('.h-et-page')) return; const d = b.dataset;
            const t = (d.etOpen || d.etRen || d.etDel) && b.closest('[data-et-tool]') ? toolOf(b.closest('[data-et-tool]').dataset.etTool) || tool() : tool();
            try {
                if (b.matches('input[type=checkbox]')) {
                    if (d.oeSel) { if (b.checked) sel.add(d.oeSel); else sel.delete(d.oeSel); b.closest('tr, .ui-card')?.classList.toggle('is-sel', b.checked); return drawBatch(); }
                    if (d.oeSelall !== undefined) { visible().slice(0, shown).forEach(r => (b.checked ? sel.add(keyOf(r)) : sel.delete(keyOf(r)))); return drawList(); }
                    return;
                }
                if (d.etArrange !== undefined) return arrangeTools(() => { if (!tabOk(tab)) tab = allTools()[0].key; drawPage(); });
                if (d.oeDisp) { O.setDisplay(d.oeDisp); return drawPage(); }
                if (d.etFam) { if (CROSS.includes(d.etFam)) return setTab(d.etFam); const p = toolPrefs(), first = allTools().find(x => O.famOf(x.key, p) === d.etFam); return first ? setTab(first.key) : null; }
                if (d.etTab) return setTab(d.etTab);
                if (d.oeHub) return O.hubGo(d.oeHub, again);
                if (d.oeVexport !== undefined) { const o = await ext.videoExportBox({okLabel: i18n('Enregistrer ces réglages')}); if (o) toast(i18n('Réglages de l’export vidéo gardés : ils sont proposés d’office.')); return; }
                if (d.oeImport !== undefined) return O.importProjects(() => again());
                if (d.oeSonpick) { ext.soundModes.set(d.oeSonpick); ws.querySelectorAll('[data-oe-sonpick]').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }); const ds = ws.querySelector('[data-oe-sondesc]'); if (ds) ds.textContent = i18n(ext.soundModes.SON.find(x => x[0] === d.oeSonpick)[3]); return toast(i18n('Mode retenu : {m}. Les anciens boutons ouvrent toujours le même éditeur qu’avant.', {m: ext.soundModes.label(d.oeSonpick)})); }
                if (d.oeTagf !== undefined) { tagF = d.oeTagf; shown = STEP; return drawList(); }
                if (d.oeNewtag !== undefined) return picked().length ? O.tagDialog(picked().map(r => ({tool: r.tool, pid: r.id})), drawList) : O.newTag(drawList);
                if (d.oeStar !== undefined) { const r = rowOf(b, b.closest('tr, .ui-card')?.querySelector('[data-et-open]')?.dataset.etOpen); if (!r) return; await O.setFav([{tool: r.tool, pid: r.id}], !meta(r).fav); if (tab === '_fav') return load(); return drawList(); }
                if (d.oeBnone !== undefined) { sel.clear(); return drawList(); }
                if (d.oeBdel !== undefined) return delMany(picked());
                if (d.oeBexp !== undefined) return O.exportMany(screenTools(), picked());
                if (d.oeBtag !== undefined) return O.tagDialog(picked().map(r => ({tool: r.tool, pid: r.id})), drawList);
                if (d.oeMore) { const r = rowOf(b, d.oeMore); if (r) moreMenu(b, r); return; }
                if (d.etNew !== undefined) return t.create(again);
                if (d.etBlank !== undefined) return ext.newLayoutDoc?.('blank', again);
                if (d.etStudio !== undefined) return ext.openLayoutStudio?.();
                if (d.etCanvas !== undefined) return ext.newBlankCanvas?.();
                if (d.etRestore !== undefined) return ext.openRestore?.();
                if (d.etIdp !== undefined) return ext.openIdPhotoBatch?.();
                if (d.etClear !== undefined) { const i = ws.querySelector('.ui-listbar input[type=search]'); if (i) { i.value = ''; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'})); } q = ''; tagF = ''; shown = STEP; return drawList(); }
                if (d.etVxblason !== undefined) return ext.openVectorEditor?.({coat: {title: i18n('Blason')}, onSaved: again, onClose: again});
                if (d.etX && t.onExtra) return t.onExtra(d.etX, again); // les boutons en plus d'un outil ajouté
                if (d.etOpen) { O?.opened(t.key, Number(d.etOpen)); return t.open(Number(d.etOpen), again); }
                if (d.etRen) return rename(t, rowOf(b, d.etRen));
                if (d.etDel) { const r = rowOf(b, d.etDel); if (!r) return; return del(t, r); }
            } catch (err) { toast(err.message, 'error'); }
        };
        ws.oninput = null; ws.onchange = null;
    };
})();
