/**
 * ✨ Trésors de famille — l'onglet qui réunit les nouveautés pour s'émerveiller, jouer, créer et garder la mémoire.
 * Chaque nouveauté s'inscrit dans ext.tresorFeatures (fichiers heritage-tresors-*.js) :
 *   {key, group, icon, title, desc, render(host, T)}  — host : l'élément où dessiner sa page ; T : les aides communes.
 * Les aides communes (T) : l'arbre en mémoire (lib/tresors.php, tresor_tree), les ancêtres et descendants, les noms, les
 * dates, le choix d'une personne (menu de choix unique), les éléments gardés (tresors / tresor_write), télécharger un fichier.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const LNG = () => window.LCNDA_I18N?.lang || 'fr';
    ext.tresorFeatures = ext.tresorFeatures || [];
    const GROUPS = [['mes', '🪄 Mes trésors'], ['memoire', '🕯️ Garder la mémoire'], ['decouvrir', '🔭 Découvrir'], ['jouer', '🎲 Jouer en famille'], ['creer', '🎨 Créer et fabriquer'], ['lieux', '🗺️ Lieux et voyages'], ['outils', '🧰 Outils malins']];
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

    /* ═════════ Les aides communes ═════════ */
    let treeP = null, treeAt = 0;
    // une écriture (date de naissance changée, lien ajouté, ↶ Annuler…) : l'arbre gardé en mémoire est relu au prochain usage
    // (sinon « 🌌 Le ciel de sa naissance » de la fiche montrait encore l'ancienne date pendant 20 secondes)
    window.addEventListener('lcnda:data-changed', () => { treeP = null; });
    const T = {
        esc, MONTHS, i18n, lang: LNG,
        /** 🌐 une phrase entière par sexe : g(p, 'Il est né.', 'Elle est née.', vars) — les deux textes sont des clés */
        g: (p, m, f, v) => i18n(p?.gender === 'female' ? f : m, v),
        /** 🌐 « 3 ancêtres » : en français comme avant (chiffres bruts, « s » au-delà de 1), sinon plural() de la langue */
        pl: (n, one, many = '') => (LNG() === 'fr' ? `${n} ${n > 1 ? (many || (/[sxz]$/.test(one) ? one : one.replace(/^(\S+)/, '$1s'))) : one}` : A().plural(n, one, many)),
        toast: (...a) => A().toast(...a),
        api: (...a) => A().api(...a),
        post: (action, body) => A().api(action, {}, {method: 'POST', body}),
        /** l'arbre, gardé en mémoire (force : relire) ; index : byId, kids (personne → enfants), fams (personne → couples) */
        async tree(force = false) {
            if (!treeP || force || Date.now() - treeAt > 20000) { treeAt = Date.now(); treeP = A().api('tresor_tree').then(d => {
                const byId = new Map(d.people.map(p => [p.id, p])), kids = new Map(), fams = new Map();
                d.families.forEach(f => { [f.a, f.b].filter(Boolean).forEach(x => { if (!fams.has(x)) fams.set(x, []); fams.get(x).push(f); if (!kids.has(x)) kids.set(x, []); kids.get(x).push(...f.children); }); });
                const evBy = new Map(); d.events.forEach(e => { const k = e.p ? 'p' + e.p : 'f' + e.f; if (!evBy.has(k)) evBy.set(k, []); evBy.get(k).push(e); });
                return {...d, byId, kids, fams, evBy};
            }).catch(err => { treeP = null; throw err; }); }
            return treeP;
        },
        name: p => (p ? p.name || [p.first, p.last].filter(Boolean).join(' ') || i18n('Sans nom') : '?'),
        life: p => (p ? (p.by || p.dy ? `${p.by || '?'} – ${p.dy || (p.living ? '' : '?')}` : '') : ''),
        place: (tr, id) => (id && tr.places[id] ? tr.places[id].name : ''),
        /** « 12 mars 1890 », « 1890 » */
        dateFr: (d, y) => { if (d) { const [yy, m, dd] = d.split('-').map(Number);
            if (LNG() !== 'fr' && window.LCNDA_I18N?.fmtDate) { const x = new Date(2000, (m || 1) - 1, dd || 1); x.setFullYear(yy); return window.LCNDA_I18N.fmtDate(x, {day: 'numeric', month: 'long', year: 'numeric'}); }
            return `${dd === 1 ? '1er' : dd} ${MONTHS[m - 1]} ${yy}`; } return y ? String(y) : ''; },
        /** « le 12 mars 1890 » / « en 1890 » (dans la langue choisie) */
        on: (d, y) => (d ? (LNG() !== 'fr' ? i18n('le {date} (jour)', {date: T.dateFr(d, y)}) : `le ${T.dateFr(d, y)}`) : y ? (LNG() !== 'fr' ? i18n('en {date} (année)', {date: String(y)}) : `en ${y}`) : ''),
        /** « à Tulle » (dans la langue choisie) */
        at: pl => (pl ? (LNG() !== 'fr' ? i18n('à {place} (lieu)', {place: pl}) : `à ${pl}`) : ''),
        /** « 1er mars », « 12 juin » (jour et mois, dans la langue choisie) */
        dayMonth: (m, d) => (LNG() !== 'fr' && window.LCNDA_I18N?.fmtDate ? window.LCNDA_I18N.fmtDate(new Date(2000, m - 1, d), {day: 'numeric', month: 'long'}) : `${d === 1 ? '1er' : d} ${MONTHS[m - 1]}`),
        /** « Jean et Marie » (en français comme avant ; Intl.ListFormat dans une autre langue) */
        and: list => { if (LNG() === 'fr' || list.length < 2) return list.join(' et '); try { return new Intl.ListFormat(window.LCNDA_I18N.locale(), {type: 'conjunction'}).format(list); } catch (_) { return list.join(', '); } },
        /** le nom d'un mois (1–12) dans la langue choisie */
        month: m => (LNG() !== 'fr' && window.LCNDA_I18N?.fmtDate ? window.LCNDA_I18N.fmtDate(new Date(2000, m - 1, 1), {month: 'long'}) : MONTHS[m - 1]),
        /** l'âge à une date (années pleines, ou à l'année près) */
        ageAt(p, d, y) {
            if (!p?.by) return null;
            if (p.bd && d) { const [a, b, c] = p.bd.split('-').map(Number), [x, yy, z] = d.split('-').map(Number); return x - a - (yy < b || (yy === b && z < c) ? 1 : 0); }
            const yr = y || (d ? Number(d.slice(0, 4)) : null); return yr ? yr - p.by : null;
        },
        /** les ancêtres : [{id, gen}] (gen 1 = parents), un ancêtre présent deux fois n'est gardé qu'une fois (au plus proche) */
        ancestors(tr, id, max = 30) {
            const out = [], seen = new Set([id]); let cur = [id];
            for (let g = 1; g <= max && cur.length; g++) { const nx = []; cur.forEach(c => { const p = tr.byId.get(c); [p?.father, p?.mother].filter(Boolean).forEach(a => { if (seen.has(a)) return; seen.add(a); out.push({id: a, gen: g}); nx.push(a); }); }); cur = nx; }
            return out;
        },
        descendants(tr, ids, max = 40) {
            const out = [], seen = new Set(ids); let cur = [...ids];
            for (let g = 1; g <= max && cur.length; g++) { const nx = []; cur.forEach(c => (tr.kids.get(c) || []).forEach(k => { if (seen.has(k)) return; seen.add(k); out.push({id: k, gen: g}); nx.push(k); })); cur = nx; }
            return out;
        },
        /** la personne de départ (racine) : celle marquée « de départ », sinon la première */
        start: tr => (tr.people.find(p => p.start) || tr.people[0] || null),
        /** choisir une personne (le menu de choix unique) → numéro, ou null */
        pickPerson(title = 'Choisir une personne', value = null) {
            return new Promise(res => { let done = false;
                ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n(title), submitLabel: i18n('Choisir'), body: `<div class="form-grid"><div class="span-2"><span class="pk-lab">${i18n('Personne')}</span>${window.LCNDA_PICKER.pickerField({name: 'tr_pp', kind: 'person', value})}</div></div>`,
                    onOpen: d => d.addEventListener('close', () => { if (!done) res(null); }, {once: true}),
                    onSubmit: form => { const id = Number(form.elements.tr_pp?.value) || 0; if (!id) { window.LCNDA_UI?.fail?.(form.elements.tr_pp, i18n('Choisis la personne.')); return false; } done = true; res(id); }}); });
        },
        personField: (name, value = null) => window.LCNDA_PICKER.pickerField({name, kind: 'person', value}),
        items: (kind, personId = 0) => A().api('tresors', {kind, ...(personId ? {person_id: personId} : {})}).then(r => r.items || []),
        save: item => (item?.id || !A().once ? T.post('tresor_write', {op: 'save', item}) : A().once('tresor:' + JSON.stringify(item), () => T.post('tresor_write', {op: 'save', item}))), // double clic : le nouvel élément est gardé une seule fois
        remove: async id => { const r = await T.post('tresor_write', {op: 'delete', id}), tok = (r?.result || r)?.undo; return tok ? {undo: () => T.post('tresor_write', {op: 'restore', undo: tok})} : null; }, undo: true,
        /** R7 : supprimer tout de suite, avec « ↶ Annuler » (l'élément revient tel quel, même numéro) ; mem : un souvenir (« m12 ») */
        async removeUndo(id, {mem = false, label = '', msg = '', after = null} = {}) {
            const action = mem ? 'tresor_memory_write' : 'tresor_write', r = await T.post(action, {op: 'delete', id}), undo = r?.undo || r?.result?.undo;
            await after?.();
            msg = msg || (label ? i18n('« {title} » supprimé.', {title: label}) : i18n('Élément supprimé.'));
            if (undo && A().undoToast) A().undoToast(msg, {undo: async () => { await T.post(action, {op: 'restore', undo}); await after?.(); }}); else A().toast(msg);
        },
        download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
        /** un nombre au hasard qui dépend d'une graine (le même tirage à chaque fois) */
        rng(seed) { let s = (Number(seed) || 1) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; },
        /** quelques phrases sur une vie, tirées de l'arbre (naissance, métier, mariages, enfants, décès) ; .kids = la phrase des enfants */
        story(tr, p) {
            if (!p) return [];
            const g = (m, f, v) => T.g(p, m, f, v), out = [], at = id => (id ? ' ' + T.at(T.place(tr, id)) : '');
            if (p.by) out.push(g('Il est né {when}{where}.', 'Elle est née {when}{where}.', {when: T.on(p.bd, p.by), where: at(p.bplace)}));
            if (p.occ) out.push(g('Il était {occ}.', 'Elle était {occ}.', {occ: p.occ}));
            const shown = o => !!o && !o.living && !o.priv && !o.sh; // 🔒 un conjoint ou un enfant vivant, confidentiel ou à part n'est jamais nommé (ce qui s'imprime aussi)
            (tr.fams.get(p.id) || []).forEach(fa => { const o = tr.byId.get(fa.a === p.id ? fa.b : fa.a); if (shown(o)) out.push(g('Il a épousé {name}{when}{where}.', 'Elle a épousé {name}{when}{where}.', {name: T.name(o), when: fa.my ? ' ' + T.on(fa.md, fa.my) : '', where: at(fa.mplace)})); });
            const kids = [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(Boolean), kl = kids.map(k => k.first || T.name(k)).join(', ');
            if (kids.length && !kids.every(shown)) out.push(out.kids = kids.length === 1 ? g('Il a eu un enfant.', 'Elle a eu un enfant.') : g('Il a eu {n} enfants.', 'Elle a eu {n} enfants.', {n: String(kids.length)})); // 🔒 un enfant à ne pas nommer : le nombre seulement
            else if (kids.length) out.push(out.kids = kids.length === 1 ? g('Il a eu un enfant : {list}.', 'Elle a eu un enfant : {list}.', {list: kl}) : g('Il a eu {n} enfants : {list}.', 'Elle a eu {n} enfants : {list}.', {n: String(kids.length), list: kl}));
            if (p.dy) { const a = T.ageAt(p, p.dd, p.dy); out.push(g('Il est mort {when}{age}{where}.', 'Elle est morte {when}{age}{where}.', {when: T.on(p.dd, p.dy), age: a != null ? i18n(', à {n} ans', {n: String(a)}) : '', where: p.dplace ? ', ' + T.at(T.place(tr, p.dplace)) : ''})); }
            return out;
        },
        /** lire à voix haute (la voix française du système) → une promesse tenue à la fin de la lecture */
        say(text, {rate = 0.95} = {}) {
            return new Promise(res => { const s = window.speechSynthesis; if (!s || !text) return res(false);
                const u = new SpeechSynthesisUtterance(text); const lg = LNG(); u.lang = lg === 'fr' ? 'fr-FR' : (window.LCNDA_I18N?.locale?.() || lg); u.rate = rate; const v = s.getVoices().find(x => x.lang.toLowerCase().startsWith(lg)); if (v) u.voice = v;
                u.onend = () => res(true); u.onerror = () => res(false); s.speak(u); });
        },
        hush: () => { try { window.speechSynthesis?.cancel(); } catch (_) {} },
        /** envoyer un enregistrement (son, vidéo, image) dans les médias → {media_id, filename} */
        async upload(blob, kind, title, name = 'enregistrement.webm') {
            const fd = new FormData(); fd.append('file', blob, name); fd.append('media_id', '0'); fd.append('mode', 'new'); fd.append('kind', kind); fd.append('title', title);
            const r = await fetch('api.php?action=retouch_media', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf || ''}, credentials: 'same-origin'}).then(x => x.json());
            if (!r?.result?.media_id) throw new Error(r?.error || 'envoi impossible'); return r.result;
        },
        open: key => openFeature(key),
        /** 📐 ouvrir une création (image PNG/SVG en data:) dans l'atelier de mise en page, façon InDesign : une page à son format,
         *  l'image dans un cadre modifiable, et un titre en texte (facultatif) ; on y ajoute ensuite ce qu'on veut, et on enregistre */
        async toLayout(name, src, {w = 210, h = 297, title = '', caption = ''} = {}) {
            const K = ext.layoutKit; if (!K?.openEditor) { T.toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
            if (src instanceof Blob) src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(src); });
            if (/^data:image\/svg\+xml;(charset=[^,;]+)?,/.test(src)) src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(decodeURIComponent(src.slice(src.indexOf(',') + 1)))));
            const d = K.defaults(), th = {titleFont: d.titleFont, bodyFont: d.bodyFont, bodySize: d.bodySize, lead: d.lead, accent: d.accent, paper: d.paper}, m = 10;
            const sx = ext.tresorSvgTexts?.(src, w, h); if (sx) src = sx.src; // ✍ les textes simples du dessin : des blocs de texte modifiables (heritage-tresors-t3.js)
            const items = [K.shapeItem('frame', {x: 0, y: 0, w, h, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: 'Image'}), ...(sx ? sx.items : [])];
            if (title) items.push(K.textItem({x: m, y: m, w: w - 2 * m, h: 16, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: 'Titre'}));
            if (caption) items.push(K.textItem({x: m, y: h - m - 10, w: w - 2 * m, h: 10, html: `<p data-ps="ps-caption">${esc(caption)}</p>`, name: 'Légende'}));
            const doc = {type: 'lcnda-mise-en-page', version: 1, title: name,
                page: {w, h, facing: false, margin: {t: m, b: m, i: m, o: m}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [{id: 'cs-em', name: 'Accent', color: 'sw-accent', italic: true}],
                layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
            await K.openEditor({id: 0, name: name.slice(0, 160), doc}); return true;
        },
        /** une image SVG (texte) → une image PNG (Blob), à la largeur voulue (en pixels) */
        svgPng(svg, width = 2000) {
            return new Promise((res, rej) => { const img = new Image(); img.onload = () => { const k = width / (img.naturalWidth || img.width || width), c = document.createElement('canvas'); c.width = Math.round((img.naturalWidth || width) * k); c.height = Math.round((img.naturalHeight || width) * k);
                const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => (b ? res(b) : rej(new Error('image impossible'))), 'image/png'); };
                img.onerror = () => rej(new Error('image impossible')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(String(svg).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')); });
        },
        canvasPng: cv => new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('image impossible'))), 'image/png')),
        /** 🖨 imprimer ce qui est à l'écran dans un élément (sans les boutons) : la fenêtre « Imprimer » de l'app (K13) */
        printNode(title, el, css = '') {
            const c = el.cloneNode(true); c.querySelectorAll('.h-tr-noprint, script, style:not([data-keep])').forEach(x => x.remove());
            c.querySelectorAll('details.trd-grp').forEach(d => { d.open = true; }); // 🎨 les groupes repliés : tout s'imprime
            const dz = ext.tresorDesign?.printParts ? ext.tresorDesign.printParts(el) : {css: ''}; css += dz.css || ''; // 🎨 le design du trésor
            c.querySelectorAll('button').forEach(b => b.replaceWith(document.createTextNode(b.textContent)));
            return ext.tresorPrint(title, `.pg{max-width:190mm;margin:10mm auto;padding:8mm;background:#fff;color:#111;font-family:Georgia,serif;line-height:1.45}.pg ul{list-style:none;padding:0}.pg li{margin:0 0 3mm;break-inside:avoid}.pg small,.h-tr-muted{color:#555}.h-tr-big{font-size:18pt;font-weight:800}.h-tr-ic{margin-right:2mm}.h-tr-pill{display:inline-block;padding:0 2mm;border:1px solid #ccc;border-radius:3mm;font-size:9pt}${css}`, `<main class="pg"><h1>${esc(title)}</h1>${c.innerHTML}</main>`);
        },
        /** ⤓ Exporter ▾ · 🖨 Imprimer · le bouton bleu : toujours au même endroit, à droite de l'en-tête de la page (voir actions plus bas) */
        actions: (host, o) => pageActions(host, o),
        /** K10 : la petite ligne « rien ici » (avec le bouton pour commencer quand c'est possible) */
        empty: (text, o = {}) => A().empty(text, o),
        /** K4 : une date de création ou de modification (« hier à 10 h 22 ») */
        when: (d, o = {}) => (window.LCNDA_UI?.when ? window.LCNDA_UI.when(d, o) : esc(String(d || '').slice(0, 10))),
        /** K1 : l'erreur sous le champ fautif (et le curseur dedans) → false */
        fail: (field, msg) => { if (window.LCNDA_UI?.fail && field) return window.LCNDA_UI.fail(field, msg); A().toast(msg, 'error'); return false; },
        portraitUrl: p => (p?.portrait ? `media/${encodeURIComponent(p.portrait)}` : ''),
        openPerson: id => (A().openPersonById ? A().openPersonById(id) : A().selectPerson ? A().selectPerson(id) : (location.hash = `#personnes/${id}`)),
    };
    ext.tresors = {T, render, open: k => openFeature(k),
        /** 🪄 les trésors à moi viennent d'arriver ou ont changé (heritage-tresors-mes.js) : les dossiers sont refaits, l'accueil redessiné */
        refreshMine: () => { SG = null; redrawHub(); }};

    /* ═════════ Les boutons d'une page : un seul modèle pour les 44 pages ═════════
     * T.actions(host, {primary, exports, media, layout, print, more}) pose, à droite de l'en-tête (K5), dans cet ordre :
     *   le bouton bleu (primary : {label, run, attrs, title}) · « ⤓ Exporter ▾ » · « 🖨 Imprimer » · le reste (more) dans « ⋯ ».
     *   exports : [{icon, label, name, make, run}] — make() rend un Blob, un texte SVG ou {blob, name} : il est téléchargé sous name ;
     *   media : true (copie de la première image exportée) ou {title, make, person, kind} → « 📁 Ranger une copie dans les médias » ;
     *   layout : fonction → « 📐 Ouvrir dans la mise en page » ; print : fonction, {label, run, attrs} ou [{label, run}] (menu « 🖨 Imprimer ▾ »).
     * Rappeler T.actions remplace les boutons de la page (une page qui se redessine). */
    const blobOf = async (x, fallbackName) => {
        let r = await x.make(); if (r == null) return null;
        if (typeof r === 'string') r = new Blob([r], {type: /^\s*<svg/.test(r) ? 'image/svg+xml' : 'text/plain;charset=utf-8'});
        if (r instanceof Blob) r = {blob: r, name: typeof x.name === 'function' ? x.name() : x.name || fallbackName};
        return r;
    };
    async function pageActions(host, o = {}) {
        const page = host?.closest?.('.h-tr-page'), acts = page?.querySelector('.page-header .page-actions'); if (!acts) return null;
        page.querySelectorAll('.page-header [data-tr-act]').forEach(b => b.remove());
        page._trLayout = o.layout || null; // 📐 du ⋯ commun (heritage-tresors-t3.js) : le même que celui du trésor
        const UI = window.LCNDA_UI || {}, toast = (m, k) => A().toast(m, k), title = page.querySelector('.page-header h2')?.textContent.trim() || 'Trésor';
        const btn = (cls, label, attrs = '', tip = '') => { const t = document.createElement('template'); t.innerHTML = `<button type="button" class="${cls}" data-tr-act ${attrs}${tip ? ` title="${esc(tip)}"` : ''}>${esc(label)}</button>`; return t.content.firstElementChild; };
        const safe = fn => async () => { try { await fn(); } catch (err) { toast(err?.message || String(err), 'error'); } };
        const out = [];
        if (o.primary) { const b = btn('button', o.primary.label, o.primary.attrs || '', o.primary.title || ''); if (o.primary.run) b.addEventListener('click', safe(o.primary.run)); out.push(b); }
        const exps = (o.exports || []).filter(Boolean), img = exps.find(x => x.make && x.media !== false);
        const media = o.media === true ? (img ? {make: () => blobOf(img, 'image.png'), title} : null) : o.media || null;
        const download = async x => { if (x.run) return x.run(); const r = await blobOf(x, 'tresor'); if (r) T.download(r.name, r.blob); };
        const toMedia = async () => {
            let r = media.make ? await (media.make.length ? media.make() : media.make()) : null; if (r && !r.blob && r instanceof Blob) r = {blob: r, name: 'tresor.png'}; if (!r?.blob) return;
            let {blob, name} = r; if (/svg/.test(blob.type)) { blob = await T.svgPng(await blob.text()); name = String(name || 'image').replace(/\.svg$/i, '') + '.png'; }
            const kind = media.kind || (/^video/.test(blob.type) ? 'video' : /^audio/.test(blob.type) ? 'audio' : 'image');
            const tt = typeof media.title === 'function' ? media.title() : media.title || title, m = await T.upload(blob, kind, tt, name || 'tresor.png');
            const pid = typeof media.person === 'function' ? media.person() : media.person; if (pid) await T.post('tresor_write', {op: 'link_media', media_id: m.media_id, person_id: pid}).catch(() => {});
            toast(pid ? i18n('Une copie est rangée dans les médias (et sur la fiche) : « {title} ».', {title: tt}) : i18n('Une copie est rangée dans les médias : « {title} ».', {title: tt}), 'success');
        };
        if (exps.length || o.layout || media) {
            const b = btn('button secondary h-tr-export', i18n('⤓ Exporter ▾'), 'data-tr-export aria-haspopup="menu"', i18n('Enregistrer un fichier sur l’ordinateur, ou ranger une copie dans les médias'));
            b.addEventListener('click', () => {
                const items = [...exps.map(x => ({icon: x.icon || '⤓', label: x.label, help: x.help || '', run: safe(() => download(x))})),
                    ...(o.layout ? ['-', {icon: '📐', label: i18n('Ouvrir dans la mise en page'), help: i18n('Pour tout retravailler (textes, cadres, pages)'), run: safe(o.layout)}] : []),
                    ...(media ? ['-', {icon: '📁', label: i18n('Ranger une copie dans les médias'), help: media.help || '', run: safe(toMedia)}] : [])];
                if (UI.menuAt) UI.menuAt(b, items, {title: i18n('⤓ Exporter')}); else items.find(i => i && i.run)?.run();
            });
            out.push(b);
        }
        const prints = [].concat(o.print || []).filter(Boolean).map(p => (typeof p === 'function' ? {run: p} : p));
        if (prints.length === 1) { const p = prints[0], b = btn('button secondary h-tr-print', i18n('🖨 Imprimer'), `data-tr-print ${p.attrs || ''}`, p.title || p.label || i18n('Aperçu, A4 ou A5, ⤓ PDF')); b.addEventListener('click', safe(p.run)); out.push(b); }
        else if (prints.length > 1) { const b = btn('button secondary h-tr-print', i18n('🖨 Imprimer ▾'), 'data-tr-print aria-haspopup="menu"'); b.addEventListener('click', () => UI.menuAt?.(b, prints.map(p => ({icon: '🖨', label: p.label, help: p.help || '', run: safe(p.run)})), {title: i18n('🖨 Imprimer')})); out.push(b); }
        (o.more || []).filter(Boolean).forEach(m => { const b = btn('button secondary', m.label, m.attrs || '', m.title || ''); if (m.run) b.addEventListener('click', safe(m.run)); out.push(b); });
        const star = acts.querySelector(':scope > [data-sc-star]');
        out.forEach(b => (star ? acts.insertBefore(b, star) : acts.appendChild(b)));
        acts.classList.toggle('is-empty', !acts.children.length);
        UI.harmonizePageHeader?.(page.querySelector('.page-header'));
        return out;
    }

    /* ═════════ L'onglet ═════════ */
    let pending = null; // une nouveauté demandée depuis un autre onglet (ext.tresors.open)
    /* Réordonner les trésors : l'ordre et les trésors cachés, retenus sur cet ordinateur */
    const PREF_KEY = 'lcnda-tresors-order';
    const prefs = () => { try { const o = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return {order: Array.isArray(o.order) ? o.order : [], hidden: Array.isArray(o.hidden) ? o.hidden : []}; } catch (_) { return {order: [], hidden: []}; } };
    /** tous les trésors, rangés : par partie (dans l'ordre des parties), puis dans l'ordre choisi (les nouveaux à la fin de leur partie) */
    function ordered() {
        const {order} = prefs(), rank = k => { const i = order.indexOf(k); return i < 0 ? 1e6 : i; };
        const gi = g => { const i = GROUPS.findIndex(x => x[0] === g); return i < 0 ? GROUPS.length : i; };
        return ext.tresorFeatures.map((f, i) => ({f, i})).sort((a, b) => gi(a.f.group) - gi(b.f.group) || rank(a.f.key) - rank(b.f.key) || a.i - b.i).map(x => x.f);
    }
    /* Les dossiers des trésors (« 🕯️ Garder la mémoire », « 🔭 Découvrir »…) : on les renomme, en crée, en efface, et on décide
       ce qui va dedans, comme dans Listes et Réglages (app-sidegroups.js) ; ou bien une seule liste. Les trésors cachés restent cachés. */
    let SG = null;
    const sg = () => {
        if (SG || !window.LCNDA_SIDEGROUPS || !ext.tresorFeatures?.length) return SG;
        const fOf = k => ext.tresorFeatures.find(f => f.key === k);
        SG = window.LCNDA_SIDEGROUPS({name: 'tresors', panelTitle: i18n('Les trésors et leurs dossiers'), key: 'genealogie-tresors-groups', eyebrow: i18n('TRÉSORS'), what: i18n('trésors'), defaultEnabled: true,
            defaults: GROUPS.map(([g, label]) => { const [icon, ...rest] = label.split(' '); return ['g_' + g, icon, rest.join(' '), ordered().filter(f => f.group === g).map(f => f.key)]; }),
            allKeys: () => ext.tresorFeatures.map(f => f.key), label: k => { const f = fOf(k); return f ? `${f.icon} ${i18n(f.title)}` : k; },
            flatOrder: () => ordered().map(f => f.key), flatDefaults: () => ext.tresorFeatures.map(f => f.key),
            setFlatOrder: keys => { try { localStorage.setItem(PREF_KEY, JSON.stringify({...prefs(), order: keys})); } catch (_) {} },
            canHide: true, hidden: () => prefs().hidden, setHidden: keys => { try { localStorage.setItem(PREF_KEY, JSON.stringify({...prefs(), hidden: keys})); } catch (_) {} },
            current: () => ''});
        return SG;
    };
    /** les dossiers à montrer : [[nom avec icône, [trésors]]] */
    function folders() {
        const {hidden} = prefs(), vis = f => f && !hidden.includes(f.key) && !f.hiddenHub, S = sg(); // hiddenHub : un trésor à moi réglé « pas dans ✨ Trésors »
        if (!S) return GROUPS.map(([g, label]) => [label, ordered().filter(f => f.group === g && vis(f)), 'g_' + g]);
        const p = S.prefs(), fOf = k => ext.tresorFeatures.find(f => f.key === k);
        if (!p.enabled) return [['', ordered().filter(vis), '']];
        return p.groups.map(g => [`${g.icon} ${g.label}`, g.items.map(fOf).filter(vis), g.id]);
    }
    function openSettings() {
        const S = sg();
        if (S) { S.openDialog(); const d = [...document.querySelectorAll('dialog.mt-reorder')].pop(); d?.addEventListener('close', () => { if (A().state.module === 'tresors' && A().$('#workspace .h-tr:not(.h-tr-page)')) { A().$('#workspace').innerHTML = hub(); applySearch(); } }); return; }
        openSettingsFlat();
    }
    function openSettingsFlat() {
        const hidden = prefs().hidden, glabel = g => (GROUPS.find(x => x[0] === g)?.[1] || '').replace(/^\S+\s/, '');
        const row = f => ({key: f.key, label: `${f.icon} ${i18n(f.title)} — ${i18n(glabel(f.group))}`, hidden: hidden.includes(f.key)});
        A().openSideReorderDialog({eyebrow: i18n('TRÉSORS'), title: i18n('Réordonner les trésors'), canHide: true, rows: ordered().map(row),
            defaults: ext.tresorFeatures.map(f => ({...row(f), hidden: false})),
            save: rows => {
                if (rows.every(r => r.hidden)) { A().toast(i18n('Garde au moins un trésor affiché.'), 'error'); return false; }
                try { localStorage.setItem(PREF_KEY, JSON.stringify({order: rows.map(r => r.key), hidden: rows.filter(r => r.hidden).map(r => r.key)})); } catch (_) {}
                if (A().state.module === 'tresors' && A().$('#workspace .h-tr:not(.h-tr-page)')) { A().$('#workspace').innerHTML = hub(); applySearch(); }
                A().toast(i18n('Ordre et trésors affichés enregistrés.'));
            }});
    }
    /* ⭐ favoris et 🕘 récents (réglages gardés : genealogie-*), 🔍 chercher un trésor (C1, R13) */
    const FAV_KEY = 'genealogie-tresors-favs', RECENT_KEY = 'genealogie-tresors-recent';
    const lsList = k => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch (_) { return []; } };
    const lsPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const favs = () => lsList(FAV_KEY), recents = () => lsList(RECENT_KEY);
    const fOf = k => ext.tresorFeatures.find(f => f.key === k);
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const isRO = () => document.body.classList.contains('is-kiosk');
    let query = '';
    function toggleFav(key) {
        const l = favs(), on = l.includes(key), f = fOf(key), name = f ? i18n(f.title) : key;
        lsPut(FAV_KEY, on ? l.filter(x => x !== key) : [...l, key]);
        redrawHub();
        A().toast(on ? i18n('« {title} » retiré des favoris.', {title: name}) : i18n('⭐ « {title} » dans les favoris.', {title: name}));
    }
    function hideFeature(key) {
        const before = localStorage.getItem(PREF_KEY), f = fOf(key);
        try { localStorage.setItem(PREF_KEY, JSON.stringify({...prefs(), hidden: [...prefs().hidden, key]})); } catch (_) {}
        redrawHub();
        A().undoToast?.(i18n('« {title} » caché (⚙️ Réglages pour le remontrer).', {title: f ? i18n(f.title) : key}), {undo: () => { try { if (before == null) localStorage.removeItem(PREF_KEY); else localStorage.setItem(PREF_KEY, before); } catch (_) {} redrawHub(); }});
    }
    /** R11 : le menu d'un trésor (⋯ et clic droit) — Ouvrir · ⭐ Favori · — · Cacher */
    function cardMenu(key, anchor, ev = null) {
        const UI = window.LCNDA_UI || {}, f = fOf(key); if (!f) return;
        const on = favs().includes(key);
        const items = [{key: 'open', icon: '↗', label: i18n('Ouvrir'), run: () => openFeature(key)}, {key: 'fav', icon: on ? '☆' : '⭐', label: on ? i18n('Retirer des favoris') : i18n('Mettre en favori'), run: () => toggleFav(key)},
            ...(isRO() || !ext.tresorDesign ? [] : [{key: 'design', icon: '🎨', label: i18n('Design de ce trésor…'), help: i18n('Police, tailles, couleurs, mise en page, forme des blocs'), run: async () => { await openFeature(key); ext.tresorDesign.open(key); }}]),
            ...(isRO() || !ext.tresorPanel ? [] : [{key: 'reglages', icon: '⚙', label: i18n('Réglages de ce trésor…'), help: i18n('La famille montrée, qui, dates, noms, langue, partage'), run: async () => { await openFeature(key); ext.tresorPanel(key); }}]), // ⚙ heritage-tresors-t1-reglages.js
            ...(ext.tresorCardMenuItems || []).flatMap(fn => { try { return fn(key, f, {ro: isRO()}) || []; } catch (err) { console.error(err); return []; } }), // 📌 épingler, 📑 en onglet… (heritage-tresors-t2-accueil.js)
            ...(isRO() || !f.mine || !ext.tresorMesAtelier ? [] : [{key: 'atelier', icon: '✏️', label: i18n('Modifier dans l’atelier'), run: () => ext.tresorMesAtelier.open(f.id)}]),
            ...(isRO() || !ext.tresorMesAtelier ? [] : [{key: 'create-from', icon: '🪄', label: i18n('Créer un trésor à partir de celui-ci'), help: i18n('Une copie à toi, que tu changes morceau par morceau'), run: () => ext.tresorMesAtelier.createFrom(key)}]),
            ...(isRO() ? [] : ['-', {key: 'hide', icon: '🙈', label: i18n('Cacher ce trésor'), danger: true, run: () => hideFeature(key)}]),
            ...(isRO() || !f.mine || !ext.tresorMes?.remove ? [] : [{key: 'delete', icon: '🗑', label: i18n('Supprimer ce trésor'), help: i18n('Avec ↶ Annuler juste après'), danger: true, run: () => ext.tresorMes.remove(f.id, {after: () => redrawHub()})}])];
        const o = {title: `${f.icon} ${i18n(f.title)}`, id: 'tresors:carte'}; // ⚙ un seul réglage pour le menu de toutes les cartes (app-menus.js)
        return ev ? UI.contextMenu?.(ev, items, o) : UI.menuAt?.(anchor, items, o);
    }
    const cardHtml = f => `<div class="h-tr-cell${f.mine ? ' is-mine' : ''}" data-tr-cell="${esc(f.key)}" data-tr-words="${esc(fold(`${i18n(f.title)} ${i18n(f.desc)} ${f.title} ${f.desc} ${f.key}`))}"><button type="button" class="h-tr-card" data-tr-open="${esc(f.key)}"><span class="h-tr-ic" aria-hidden="true">${esc(f.icon)}</span><b>${esc(i18n(f.title))}</b><small>${esc(i18n(f.desc))}</small></button>${f.mine ? `<span class="h-tr-mine-tag">${esc(i18n('À MOI'))}</span>` : ''}<button type="button" class="h-tr-more" data-tr-more="${esc(f.key)}" title="${esc(i18n('Plus d’actions'))}" aria-label="${esc(i18n('Plus d’actions'))}">⋯</button><button type="button" class="h-tr-fav${favs().includes(f.key) ? ' is-on' : ''}" data-tr-fav="${esc(f.key)}" aria-pressed="${favs().includes(f.key)}" title="${esc(favs().includes(f.key) ? i18n('Retirer des favoris') : i18n('Mettre en favori'))}" aria-label="${esc(i18n('Favori'))}">${favs().includes(f.key) ? '★' : '☆'}</button></div>`;
    const chipRow = (cls, label, keys) => { const l = keys.map(fOf).filter(f => f && !prefs().hidden.includes(f.key)); return l.length ? `<div class="h-tr-quick ${cls}"><span class="h-tr-quick-lab">${esc(label)}</span>${l.map(f => `<button type="button" class="h-tr-chip" data-tr-open="${esc(f.key)}" data-tr-chip="${esc(f.key)}"><span aria-hidden="true">${esc(f.icon)}</span> ${esc(i18n(f.title))}</button>`).join('')}</div>` : ''; };
    function hub() {
        const {hidden} = prefs(), nHid = ext.tresorFeatures.filter(f => hidden.includes(f.key)).length;
        const settingsBtn = isRO() ? '' : `<button type="button" class="button secondary" data-tr-settings title="${esc(nHid ? i18n('Les dossiers des trésors (les renommer, en créer, en effacer, choisir ce qui va dedans), l’ordre, ce qui s’affiche (en ce moment : {n})', {n: A().plural(nHid, 'trésor caché')}) : i18n('Les dossiers des trésors (les renommer, en créer, en effacer, choisir ce qui va dedans), l’ordre, ce qui s’affiche'))}">${esc(i18n('⚙️ Réglages'))}${nHid ? ` <span class="h-tr-hid">${nHid}</span>` : ''}</button>`;
        const canCreate = !isRO() && !!ext.tresorMesAtelier;
        const createBtn = canCreate ? `<button type="button" class="button" data-tr-create title="${esc(i18n('Une page vide, ou la copie d’un trésor à changer comme tu veux'))}">${esc(i18n('＋ Créer un trésor'))}</button>` : '';
        const createCard = canCreate ? `<div class="h-tr-cell"><button type="button" class="h-tr-create" data-tr-create><span class="h-tr-ic" aria-hidden="true">＋</span><b>${esc(i18n('Créer un trésor'))}</b><small>${esc(i18n('Une page vide, ou la copie d’un trésor à changer comme tu veux'))}</small></button></div>` : '';
        const manage = canCreate ? ` <button type="button" class="link-button h-tr-manage" data-tr-manage>${esc(i18n('Gérer mes trésors ›'))}</button>` : '';
        const isMes = id => id === 'g_mes';
        return `<section class="page h-tr" data-tr-hub>
            ${window.LCNDA_UI.pageHeader({where: i18n('Trésors'), icon: '✨', title: i18n('Trésors de famille'), help: i18n('Pour s’émerveiller, jouer, créer et garder la mémoire, à partir de ton arbre.'), actions: [createBtn, settingsBtn]})}
            <div class="h-tr-find"><input type="search" data-tr-search placeholder="${esc(i18n('Chercher un trésor…'))}" aria-label="${esc(i18n('Chercher un trésor'))}" value="${esc(query)}" autocomplete="off"><span class="h-tr-find-count muted" data-tr-count aria-live="polite"></span></div>
            <div data-tr-quick>${chipRow('is-fav', i18n('⭐ Favoris'), favs())}${chipRow('is-recent', i18n('🕘 Récents'), recents())}</div>
            ${(fl => (canCreate && !fl.some(x => isMes(x[2])) ? [[GROUPS[0][1], [], 'g_mes'], ...fl] : fl))(folders()).map(([label, fs, gid]) => isMes(gid) ? (fs.length || createCard ? `<div class="h-tr-sec is-mes" data-tr-mes><h2 class="h-tr-group">${esc(i18n(label))}${manage}</h2><div class="h-tr-grid">${createCard}${fs.map(cardHtml).join('')}</div></div>` : '') : !fs.length ? (label ? `<h2 class="h-tr-group">${esc(i18n(label))}</h2>${A().empty(i18n('Dossier vide'), {icon: '📂', hint: i18n('⚙️ Réglages pour y ranger des trésors (ou l’effacer).')})}` : '') : `<div class="h-tr-sec">${label ? `<h2 class="h-tr-group">${esc(i18n(label))}</h2>` : ''}<div class="h-tr-grid">${fs.map(cardHtml).join('')}</div></div>`).join('')}
            <div data-tr-none hidden>${A().empty(i18n('Aucun trésor ne correspond'), {icon: '🔍', hint: i18n('Essaie un autre mot : « lettre », « carte », « jeu »…')})}</div>
        </section>`;
    }
    /** filtre la page d'accueil (titre, phrase, sans accents) ; « N trésors » */
    function applySearch(root = A().$('#workspace [data-tr-hub]')) {
        if (!root) return;
        const words = fold(query).split(/\s+/).filter(Boolean); let n = 0;
        root.querySelectorAll('[data-tr-cell]').forEach(c => { const ok = words.every(w => c.dataset.trWords.includes(w)); c.hidden = !ok; if (ok) n++; });
        root.querySelectorAll('.h-tr-sec').forEach(sec => { sec.hidden = !sec.querySelector('[data-tr-cell]:not([hidden])') && !(sec.matches('.is-mes') && !words.length); }); // « 🪄 Mes trésors » et sa carte « ＋ Créer » restent, sauf pendant une recherche
        const cnt = root.querySelector('[data-tr-count]'); if (cnt) cnt.textContent = words.length ? T.pl(n, i18n('trésor'), i18n('trésors')) : '';
        const none = root.querySelector('[data-tr-none]'); if (none) none.hidden = !words.length || n > 0;
        const quick = root.querySelector('[data-tr-quick]'); if (quick) quick.hidden = !!words.length;
    }
    function redrawHub() {
        const ws = A().$('#workspace'); if (!ws || A().state.module !== 'tresors' || !ws.querySelector('[data-tr-hub]')) return;
        const had = document.activeElement?.matches?.('[data-tr-search]');
        ws.innerHTML = hub(); applySearch();
        if (had) { const i = ws.querySelector('[data-tr-search]'); i?.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (_) {} }
    }
    document.addEventListener('input', e => { const i = e.target.closest?.('[data-tr-search]'); if (!i) return; query = i.value; applySearch(i.closest('[data-tr-hub]')); });
    document.addEventListener('search', e => { const i = e.target.closest?.('[data-tr-search]'); if (!i) return; query = i.value; applySearch(i.closest('[data-tr-hub]')); }, true);
    document.addEventListener('keydown', e => { const i = e.target.closest?.('[data-tr-search]'); if (!i || e.key !== 'Enter') return; const first = i.closest('[data-tr-hub]')?.querySelector('[data-tr-cell]:not([hidden]) [data-tr-open]'); if (first) { e.preventDefault(); first.click(); } });
    document.addEventListener('contextmenu', e => { const c = e.target.closest?.('.h-tr[data-tr-hub] [data-tr-cell], .h-tr[data-tr-hub] [data-tr-chip]'); if (!c || e.shiftKey) return; e.preventDefault(); cardMenu(c.dataset.trCell || c.dataset.trChip, null, e); });
    async function render(token) {
        const ws = A().$('#workspace'); if (!ws) return;
        await ext.tresorMes?.ready?.().catch?.(() => null); // 🪄 mes trésors (leurs cartes) avant de dessiner
        const key = (location.hash.match(/^#tresors\/([\w-]+)/) || [])[1] || pending; pending = null;
        if (key && ext.tresorMes?.handles?.(key) && ext.tresorMesAtelier) return ext.tresorMesAtelier.route(key, !location.hash.startsWith(`#tresors/${key}`));
        if (key && ext.tresorFeatures.some(f => f.key === key)) return openFeature(key, !location.hash.startsWith(`#tresors/${key}`));
        ws.innerHTML = hub(); applySearch(); void token;
    }
    async function openFeature(key, push = true) {
        if (A().state.module !== 'tresors') { pending = key; return A().setModule('tresors'); }
        if (ext.tresorMes?.handles?.(key) && ext.tresorMesAtelier) return ext.tresorMesAtelier.route(key, push);
        if (String(key).startsWith('mt-') && !ext.tresorFeatures.some(x => x.key === key)) await ext.tresorMes?.ready?.(true).catch?.(() => null);
        const f = ext.tresorFeatures.find(x => x.key === key), ws = A().$('#workspace'); if (!f || !ws) return;
        if (push && location.hash !== `#tresors/${key}`) history.pushState(null, '', `#tresors/${key}`);
        lsPut(RECENT_KEY, [key, ...recents().filter(k => k !== key)].slice(0, 6)); // 🕘 récents
        query = ''; // la recherche est vidée en quittant l'accueil
        // K5 : un seul en-tête pour toutes les pages des Trésors — « ← Tous les trésors » (et la liste qui va avec) au-dessus,
        // sur-titre « Trésors · la famille du trésor », l'icône à part du nom, une phrase d'aide ; les boutons à droite (T.actions)
        const fam = i18n(GROUPS.find(g => g[0] === f.group)?.[1].replace(/^\S+\s/, '') || '');
        const back = `<nav class="h-tr-back" aria-label="Trésors"><button type="button" class="link-button" data-tr-home>${i18n('← Tous les trésors')}</button>${(ext.tresorRelated?.[key] || []).map(([l], i) => `<button type="button" class="link-button" data-tr-rel="${esc(key)}:${i}">${esc(l)}</button>`).join('')}</nav>`;
        const head = window.LCNDA_UI.pageHeader({where: fam ? i18n('Trésors · {fam}', {fam}) : i18n('Trésors'), icon: f.icon, title: i18n(f.title), help: esc(i18n(f.desc)), back, cls: 'h-tr-head', attrs: `data-tr-head="${esc(key)}"`,
            // 🎨 toujours dans le ⋯ (data-ph-more), sauf en consultation
            more: isRO() || !ext.tresorDesign ? [] : [`<button type="button" class="button secondary" data-ph-more data-trd-open="${esc(key)}" title="${esc(i18n('Police, tailles, couleurs, mise en page, forme des blocs'))}">${esc(i18n('🎨 Design de ce trésor…'))}</button>`,
                ...(ext.tresorPanel ? [`<button type="button" class="button secondary" data-ph-more data-trp-open="${esc(key)}" title="${esc(i18n('La famille montrée, qui, dates, noms, langue, partage'))}">${esc(i18n('⚙️ Réglages de ce trésor…'))}</button>`] : []),
                ...(ext.tresorPageMore || []).flatMap(fn => { try { return fn(key) || []; } catch (_) { return []; } })]}); // ⚙ heritage-tresors-t1-reglages.js ; 📌 📑 heritage-tresors-t2-accueil.js
        ws.innerHTML = `<section class="page h-tr h-tr-page" data-tr-page="${esc(key)}">${head}<div class="h-tr-body" data-tr-body></div></section>`;
        const host = ws.querySelector('[data-tr-body]');
        ext.tresorDesign?.apply(ws.querySelector('[data-tr-page]')); // 🎨 le design de ce trésor (puis suivi à chaque changement de la page)
        // l'arbre relu à chaque ouverture : les fiches changées ailleurs y sont
        try { await T.tree(true); await f.render(host, T); } catch (err) { host.innerHTML = A().empty(i18n('Impossible d’ouvrir : {err}', {err: err.message || err}), {icon: '⛔'}); console.error(err); }
        ext.tresorPageTools?.(ws.querySelector(`[data-tr-page="${key}"]`), key); // 📐 · 📤 Envoyer vers… · ⤓ Télécharger… dans le ⋯ (heritage-tresors-t3.js)
    }
    document.addEventListener('click', e => {
        const o = e.target.closest('[data-tr-open]'); if (o && o.closest('.h-tr')) { e.preventDefault(); openFeature(o.dataset.trOpen); return; }
        if (e.target.closest('[data-tr-settings]')) { e.preventDefault(); openSettings(); return; }
        if (e.target.closest('[data-tr-create]')) { e.preventDefault(); ext.tresorMesAtelier?.start(); return; } // 🪄 « Par quoi commencer ? »
        if (e.target.closest('[data-tr-manage]')) { e.preventDefault(); openFeature('mes-tresors'); return; }
        const fv = e.target.closest('[data-tr-fav]'); if (fv && fv.closest('.h-tr')) { e.preventDefault(); toggleFav(fv.dataset.trFav); return; }
        const mo = e.target.closest('[data-tr-more]'); if (mo && mo.closest('.h-tr')) { e.preventDefault(); cardMenu(mo.dataset.trMore, mo); return; }
        const rel = e.target.closest('[data-tr-rel]'); if (rel) { e.preventDefault(); const [k, i] = rel.dataset.trRel.split(':'); ext.tresorRelated?.[k]?.[Number(i)]?.[1](); return; }
        const dz = e.target.closest('[data-trd-open]'); if (dz && dz.closest('.h-tr-page')) { e.preventDefault(); ext.tresorDesign?.open(dz.dataset.trdOpen); return; }
        const h = e.target.closest('[data-tr-home]'); if (h) { e.preventDefault(); history.pushState(null, '', '#tresors'); A().$('#workspace').innerHTML = hub(); applySearch(); }
    });
    /* ═════════ Le bloc de la fiche : ✨ Trésors de cette personne ═════════ */
    const KIND_INFO = {letter: ['✉️', 'Lettres', 'lettres'], sense: ['👃', 'Souvenirs des sens', 'sens'], recipe: ['🥘', 'Recettes', 'recettes'], song: ['🎶', 'Chansons', 'chansons'], interview: ['🎙️', 'Entretiens', 'entretien'], candle: ['🕯️', 'Bougies', 'bougie'], passport: ['🛂', 'Passeports', 'passeports'], story: ['📖', 'Récits', ''], stamp: ['📍', 'Tampons', ''], hunt: ['🗝️', 'Chasses au trésor', ''], gazette: ['📰', 'Gazettes', ''], share: ['🔗', 'Partages', ''], reminder: ['⏰', 'Rappels', ''], object_to: ['🎁', 'Objets qui lui iront', 'objets-famille']};
    ext.personBlocks = ext.personBlocks || {};
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'); // consultation, base en lecture seule
    ext.personBlocks.tresors = (index, detail, opts = {}) => {
        const pid = Number(detail?.person?.id); if (!pid || detail.person.kind === 'animal') return '';
        return A().card(index, i18n('✨ Trésors'), '', `<div class="h-tr-block" data-tr-block="${pid}">${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : '<p class="muted">…</p>'}</div>`, 'span-12', readOnly() ? '' : `<button type="button" class="button small secondary" data-tr-open-k="sens">${i18n('＋ Souvenir')}</button> <button type="button" class="button small secondary" data-tr-open-k="lettres">${i18n('＋ Lettre')}</button>`);
    };
    async function fillBlock(detail) {
        const pid = Number(detail?.person?.id), el = document.querySelector(`#workspace [data-tr-block="${pid}"]`); if (!el) return;
        let items = []; try { const [a, b] = await Promise.all([T.items('', pid), T.api('tresor_memories', {person_id: pid}).then(r => r.items || []).catch(() => [])]); items = [...a, ...b]; } catch (_) { el.innerHTML = A().empty(i18n('Les trésors n’ont pas pu être lus.'), {icon: '⚠️'}); return; }
        if (!items.length) { el.innerHTML = A().empty(i18n('Aucun trésor pour l’instant'), {icon: '✨', hint: i18n('Un souvenir (une odeur, un bruit), une recette, une chanson, une lettre pour plus tard, un entretien enregistré… tout se garde dans l’onglet ✨ Trésors.')}); return; }
        const by = new Map(); items.forEach(x => { if (!by.has(x.kind)) by.set(x.kind, []); by.get(x.kind).push(x); });
        el.innerHTML = [...by].map(([k, l]) => { const [ic, label, key] = KIND_INFO[k] || ['✨', k, ''];
            return `<div class="h-tr-bk"><b>${ic} ${esc(i18n(label))}</b> ${l.map(x => `<span class="h-tr-pill">${x.sealed ? i18n('🔒 {title} — s’ouvre le {date}', {title: esc(x.title), date: esc(T.dateFr(x.open_at))}) : esc(x.title)}</span>`).join(' ')}${key ? ` <button type="button" class="h-tr-link" data-tr-open-k="${key}">${i18n('Voir')}</button>` : ''}</div>`; }).join('');
    }
    ext.afterPerson = ext.afterPerson || [];
    ext.afterPerson.push(detail => { fillBlock(detail); });
    document.addEventListener('click', e => { const b = e.target.closest('[data-tr-open-k]'); if (b && !b.closest('.h-tr-page')) { e.preventDefault(); openFeature(b.dataset.trOpenK); } });
})();
