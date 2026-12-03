/**
 * ✨ Trésors — 🎨 Créer et fabriquer (lot 2) :
 *  - 🛡️ Le blason de la famille : écu, partition, pièce, meubles et émaux (les règles de base de l'héraldique), avec les écus, partitions,
 *    pièces et émaux du Dessin vectoriel (ext.vectorInternals.makeBlason) et les meubles de la bibliothèque de formes (shape-picker.js) ;
 *    enregistré pour un nom dans les Armoiries de l'app (save_coat_of_arms, image PNG jointe) ; PNG, SVG, Dessin vectoriel, 📤 Envoyer vers….
 *    Un blason inventé est toujours marqué « blason de fantaisie » (dans l'app et sur l'image) ; « sourcé » seulement avec sa source.
 *  - 📮 La carte postale ancienne : recto (une photo, ou un lieu de l'arbre et ses images) et verso (correspondance, adresse, timbre, cachet),
 *    avec les rubriques des fiches de cartes postales de Documents (lib/postcards.php : éditeur, numéro, date, cachet, qui écrit, à qui).
 *  - 📣 L'affiche de la réunion de famille : titre, date, lieu, mini-arbre, photos ; PNG, SVG, PDF, Dessin vectoriel, Mise en page.
 *  - 📆 Le calendrier de la famille à imprimer : 12 mois, anniversaires de naissance et de mariage (vivants : le jour et le mois seulement),
 *    une photo par mois quand il y en a une, PDF.
 *  - 🎬 Le petit film de l'ancêtre : un projet du Studio d'animation fait tout seul (ext.tresorLifeFilm), proposé depuis « 🎞 Une vie en
 *    diaporama » (heritage-tresors-memoire.js) pour ne pas faire un doublon ; personnes décédées seulement, sauf si on coche.
 * Mode consultation (body.is-kiosk, LCNDA_GUEST) : rien ne s'écrit (ni enregistrement, ni copie dans les médias, ni film, ni vectoriel).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const V = () => ext.vectorInternals, K = () => ext.boardKit, SP = () => ext.shapePicker, P = () => window.LCNDA_PICKER;
    const uid = () => 'c2' + Math.random().toString(36).slice(2, 9);
    const slug = s => String(s || 'famille').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'famille';
    const locale = () => window.LCNDA_I18N?.locale?.() || 'fr-FR';
    const HAND = '"Segoe Script","Bradley Hand","Brush Script MT","Apple Chancery",cursive';
    const wrap = (t, n) => { const out = []; String(t || '').split('\n').forEach(par => { let cur = ''; par.split(/[ \t]+/).filter(Boolean).forEach(w => { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); out.push(cur); }); return out; };
    /** une image (adresse des médias) → data: (pour qu'elle reste dans le SVG, le PNG et le PDF) ; '' si impossible */
    const dataUrl = async url => { if (!url) return ''; try { const r = await fetch(url); if (!r.ok) return ''; const b = await r.blob(); return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => res(''); fr.readAsDataURL(b); }); } catch (_) { return ''; } };
    const mediaUrl = f => (f ? `media/${encodeURIComponent(f)}` : '');
    /** un SVG → PNG (fond transparent gardé, contrairement à T.svgPng) */
    const pngOf = (svg, width = 1200) => new Promise((res, rej) => { const img = new Image(); img.onload = () => { const k = width / (img.naturalWidth || width), c = document.createElement('canvas'); c.width = Math.round((img.naturalWidth || width) * k); c.height = Math.round((img.naturalHeight || width) * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => (b ? res(b) : rej(new Error(i18n('image impossible')))), 'image/png'); }; img.onerror = () => rej(new Error(i18n('image impossible'))); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const svgData = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    /** 📤 Envoyer vers… (un dessin vectoriel) */
    const sendSvg = (svg, name, anchor) => (ext.sendTo ? ext.sendTo('svg', {svg, name}, {anchor, title: name}) : ext.openVectorEditor?.({svg}));
    const mediaOf = async (T, ids) => { const l = String(ids || '').split(',').map(Number).filter(Boolean); if (!l.length) return []; const r = await T.api('tresor_media', {ids: l.join(',')}).catch(() => ({media: []})); return (r.media || []).filter(m => m.media_type === 'image' || !m.media_type); };

    const CSS = `.h-tr-c2-prev svg{display:block;width:100%;height:auto;margin:auto;box-shadow:var(--shadow-small,4px 4px 0 #2a6de1)}
.h-tr-c2-prev.is-blason svg{max-width:340px;box-shadow:none}
.h-tr-c2-badge{margin:10px 0 4px;padding:6px 10px;border:2px solid var(--ink,#111);border-radius:0;background:var(--card-bg,#fff);font-weight:700;font-size:13px}
.h-tr-c2-badge.is-src{border-style:dashed}
.h-tr-c2-blazon{font-style:italic;margin:4px 0}
.h-tr-c2-warn{margin:6px 0;padding:6px 10px;border:2px solid #b9852f;background:#fff6e2;color:#5a3d08;font-size:13px}
:root[data-theme="dark"] .h-tr-c2-warn{background:#3a2e14;color:#f3dfae}
.h-tr-c2-charges{display:flex;flex-wrap:wrap;gap:4px}
.h-tr-c2-charges button{width:38px;height:38px;padding:4px;border:2px solid var(--ink,#111);border-radius:0;background:var(--card-bg,#fff);color:var(--ink,#111);cursor:pointer}
.h-tr-c2-charges button.is-on{background:#1473e6;color:#fff}
.h-tr-c2-charges svg{width:100%;height:100%;fill:currentColor}
.h-tr-c2-lib .sp-grid{max-height:240px;overflow:auto}
.h-tr-c2-known{margin-top:12px;display:grid;gap:6px}
.h-tr-c2-known > div{padding:8px 10px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);font-size:13px;overflow-wrap:anywhere}
.h-tr-c2-thumbs{display:flex;flex-wrap:wrap;gap:6px}
.h-tr-c2-thumbs button{width:72px;height:54px;padding:0;border:2px solid var(--ink,#111);border-radius:0;background:#ddd center/cover no-repeat;cursor:pointer}
.h-tr-c2-thumbs button.is-on{outline:3px solid #1473e6;outline-offset:1px}
.h-tr-c2-faces{display:grid;gap:14px}
.h-tr-c2-faces figure{margin:0}.h-tr-c2-faces figcaption{font-size:12px;color:var(--muted,#667);margin-top:4px}
.h-tr-c2-months{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.h-tr-c2-month{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:10px 12px;min-width:0;box-shadow:var(--shadow-small,4px 4px 0 #2a6de1)}
.h-tr-c2-month h3{margin:0 0 6px;font-size:16px;text-transform:capitalize}
.h-tr-c2-month .ph{display:block;width:100%;height:110px;object-fit:cover;margin-bottom:6px;border:2px solid var(--ink,#111)}
.h-tr-c2-month table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:11px}
.h-tr-c2-month th{font-weight:700;color:var(--muted,#667);padding:2px 0}
.h-tr-c2-month td{height:22px;text-align:center;vertical-align:top;border:1px solid var(--line-color,#ddd);padding:1px}
.h-tr-c2-month td.has{background:#fff3c4;font-weight:700}
:root[data-theme="dark"] .h-tr-c2-month td.has{background:#4a3d10}
.h-tr-c2-month ul{list-style:none;margin:6px 0 0;padding:0;font-size:12px;display:grid;gap:2px}
.h-tr-c2-month li{overflow-wrap:anywhere}
.h-tr-c2-film p{margin:0 0 8px}`;
    const injectCss = () => { if (document.getElementById('h-tr-c2-css')) return; const s = document.createElement('style'); s.id = 'h-tr-c2-css'; s.textContent = CSS; document.head.appendChild(s); };
    /** envoyer une image dans un ensemble (Armoiries…) : le même chemin que le Dessin vectoriel (upload.php) */
    async function uploadTo(fields, blob, name) {
        const fd = new FormData(); Object.entries(fields).forEach(([k, v]) => fd.append(k, v)); fd.append('csrf', A().state.csrf); fd.append('files[]', new File([blob], name, {type: blob.type || 'image/png'}));
        const res = await fetch('upload.php', {method: 'POST', body: fd}); const j = await res.json().catch(() => ({error: i18n('Réponse illisible du serveur')}));
        if (!res.ok || j.error) throw new Error(j.error || i18n('Envoi impossible')); return j;
    }

    /* ═════════ 🛡️ Le blason de la famille ═════════ */
    const METALS = ['or', 'argent'], COLOURS = ['gueules', 'azur', 'sinople', 'sable', 'pourpre'];
    const kindOf = t => (METALS.includes(t) ? 'm' : COLOURS.includes(t) ? 'c' : '');
    const clash = (a, b) => !!kindOf(a) && kindOf(a) === kindOf(b);
    const RULE_URL = 'https://fr.wikipedia.org/wiki/R%C3%A8gle_de_contrari%C3%A9t%C3%A9_des_couleurs';
    const BL0 = {shield: 'francais', division: 'plein', a: 'azur', b: 'or', ordinary: 'aucune', c: 'or', charge: 'mdi_fleur_de_lis', count: '3', d: 'or', chargeSize: '100'};
    /** les faux pas de la règle des émaux (métal sur métal, couleur sur couleur) */
    function ruleIssues(s) {
        const field = s.division === 'plein' ? [s.a] : [s.a, s.b], out = [];
        if (s.ordinary !== 'aucune' && field.some(f => clash(f, s.c))) out.push(i18n('la pièce sur le champ'));
        if (Number(s.count) > 0 && (s.ordinary === 'aucune' ? field : [s.a]).some(f => clash(f, s.d))) out.push(i18n('les meubles sur le champ'));
        return out;
    }
    /** le dessin complet (écu, devise, mention) en objets du Dessin vectoriel → {doc, blazon} */
    function blasonDoc(s, {name = '', motto = '', sourced = false} = {}) {
        const VI = V(); if (!VI?.makeBlason) return null;
        const W = 400, sw = 300, x0 = (W - sw) / 2, {obj, blazon} = VI.makeBlason(s, {x: x0, y: 24, width: sw}), objs = [obj];
        let y = 24 + sw * 1.2 + 34;
        const text = (t, yy, size, o = {}) => ({id: uid(), type: 'text', name: String(t).slice(0, 30), text: t, x: W / 2, y: yy, size, font: 'Georgia, serif', align: 'middle', fill: o.fill || '#2a2016', sw: 0, ...(o.italic ? {italic: true} : {}), ...(o.bold ? {bold: true} : {})});
        if (motto) { objs.push({id: uid(), type: 'rect', name: i18n('Listel'), x: 40, y: y - 26, w: W - 80, h: 38, r: 4, fill: '#f6efdc', stroke: '#2a2016', sw: 1.5}); objs.push(text(motto.toUpperCase().slice(0, 40), y, 17, {bold: true})); y += 40; }
        if (name) { objs.push(text(i18n('Famille {name}', {name}), y, 22, {bold: true})); y += 26; }
        objs.push(text(sourced ? i18n('Blason sourcé') : i18n('Blason de fantaisie'), y, 14, {italic: true, fill: '#6b5a3a'}));
        return {doc: {w: W, h: y + 18, bg: 'transparent', grid: 0, snap: false, kind: 'blason', blasonOn: true, objs}, blazon};
    }
    async function renderBlason(host, T) {
        injectCss();
        const tr = await T.tree(), st = T.start(tr), counts = new Map();
        tr.people.forEach(p => { const l = String(p.last || '').trim(); if (l) counts.set(l, (counts.get(l) || 0) + 1); });
        const names = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(x => x[0]);
        if (!V()?.makeBlason) { host.innerHTML = T.empty(i18n('Le Dessin vectoriel n’est pas chargé : le blason ne peut pas se dessiner.'), {icon: '🛡️'}); return; }
        const VI = V(), s = {...BL0}, RO = ro();
        let cur = {itemId: 0, coatId: 0};
        const opt = (list, val, ctx) => list.map(([k, l]) => `<option value="${esc(k)}" ${val === k ? 'selected' : ''}>${esc(ctx ? i18n(l, {ctx}) : i18n(l))}</option>`).join('');
        const tSel = (k, label) => `<label>${esc(i18n(label))}<select name="${k}">${opt(VI.TINCTURES, s[k], 'émail')}</select></label>`;
        host.innerHTML = `<div class="h-tr-split"><form class="h-tr-panel" data-bl-form>
            <label>${i18n('Le nom de la famille')}<input name="surname" list="h-tr-c2-names" maxlength="80" value="${esc(st?.last || names[0] || '')}" placeholder="MAZAUD"><datalist id="h-tr-c2-names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
            <label>${i18n('L’écu')}<select name="shield">${opt(VI.ESCUTCHEONS, s.shield)}</select></label>
            <div class="h-tr-row"><label>${i18n('La partition')}<select name="division">${opt(VI.DIVISIONS, s.division)}</select></label>${tSel('a', 'Émail du champ')}<span data-bl-b>${tSel('b', 'Second émail')}</span></div>
            <div class="h-tr-row"><label>${i18n('La pièce honorable')}<select name="ordinary">${opt(VI.ORDINARIES, s.ordinary)}</select></label><span data-bl-c>${tSel('c', 'Émail de la pièce')}</span></div>
            <div><span class="pk-lab">${i18n('Le meuble')}</span><div class="h-tr-c2-charges" data-bl-charges></div>
                <details class="h-tr-c2-lib" data-bl-lib><summary>${i18n('📚 Toute la bibliothèque de formes')}</summary><div data-bl-picker></div></details></div>
            <div class="h-tr-row"><label>${i18n('Nombre')}<select name="count">${[0, 1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${String(s.count) === String(n) ? 'selected' : ''}>${n || esc(i18n('aucun'))}</option>`).join('')}</select></label>${tSel('d', 'Émail des meubles')}<label>${i18n('Taille')}<input type="range" name="chargeSize" min="40" max="160" value="${s.chargeSize}"></label></div>
            <label>${i18n('La devise (facultatif)')}<input name="motto" maxlength="60" placeholder="${esc(i18n('Toujours droit'))}"></label>
            <label class="checkbox-line"><input type="checkbox" name="sourced"> ${i18n('Ce blason est sourcé (armorial, sceau, acte…)')}</label>
            <label data-bl-src hidden>${i18n('La source (titre, cote ou lien)')}<input name="source" maxlength="300" placeholder="${esc(i18n('Armorial général de France, 1696, …'))}"></label>
        </form>
        <div class="h-tr-view"><div class="h-tr-c2-prev is-blason" data-bl-prev></div><p class="h-tr-c2-badge" data-bl-badge></p><p class="h-tr-c2-blazon" data-bl-text data-i18n-off></p><p class="h-tr-c2-warn" data-bl-warn hidden></p>
            <div class="h-tr-c2-known" data-bl-known></div><div class="h-tr-c2-known" data-bl-saved></div></div></div>`;
        const form = host.querySelector('[data-bl-form]'), el = n => form.elements[n], $ = q => host.querySelector(q);
        const meta = () => ({name: el('surname').value.trim(), motto: el('motto').value.trim(), sourced: el('sourced').checked && !!el('source').value.trim(), source: el('source').value.trim()});
        const read = () => { ['shield', 'division', 'a', 'b', 'ordinary', 'c', 'count', 'd', 'chargeSize'].forEach(k => { s[k] = el(k).value; }); };
        const built = () => blasonDoc(s, meta()), svg = () => VI.docSvg(built().doc);
        const chargeBtns = () => { const keys = [...new Set([...VI.CHARGE_KEYS, s.charge])]; $('[data-bl-charges]').innerHTML = keys.map(k => K()?.shapeByKey?.(k)).filter(Boolean).map(sh => `<button type="button" data-bl-charge="${esc(sh.k)}" class="${s.charge === sh.k ? 'is-on' : ''}" title="${esc(i18n(sh.n))}" aria-label="${esc(i18n(sh.n))}" aria-pressed="${s.charge === sh.k}">${K().shapeSvg ? K().shapeSvg(sh, 26) : ''}</button>`).join(''); };
        function paint() {
            read(); const m = meta(), b = built(); if (!b) return;
            $('[data-bl-b]').hidden = s.division === 'plein'; $('[data-bl-c]').hidden = s.ordinary === 'aucune';
            $('[data-bl-prev]').innerHTML = VI.docSvg(b.doc);
            $('[data-bl-text]').textContent = b.blazon;
            const badge = $('[data-bl-badge]'); badge.classList.toggle('is-src', m.sourced);
            badge.textContent = m.sourced ? i18n('📜 Blason sourcé : {src}', {src: m.source}) : i18n('🎭 Blason de fantaisie : composé ici, ce n’est pas un blason historique de la famille.');
            const iss = ruleIssues(s), w = $('[data-bl-warn]'); w.hidden = !iss.length;
            if (iss.length) w.innerHTML = `${esc(i18n('⚠ Règle des émaux : on évite de poser un métal sur un métal (or, argent) ou une couleur sur une couleur (gueules, azur, sinople, sable, pourpre). Ici : {what}.', {what: iss.join(', ')}))} <a href="${RULE_URL}" target="_blank" rel="noopener">${esc(i18n('La règle de contrariété des couleurs'))} ↗</a>`;
            $('[data-bl-src]').hidden = !el('sourced').checked;
        }
        /* les armoiries déjà dans l'app pour ce nom (Listes → Armoiries), et les blasons faits ici */
        async function known() {
            const nm = el('surname').value.trim(), box = $('[data-bl-known]'); if (!nm) { box.innerHTML = ''; return; }
            const coats = (await T.api('coats_of_arms', {q: nm}).catch(() => ({coats: []}))).coats || [];
            const mine = new Set((await T.items('blason').catch(() => [])).map(x => Number(x.data?.coat_id)).filter(Boolean)), other = coats.filter(c => !mine.has(Number(c.id)));
            box.innerHTML = other.length ? `<b>${esc(i18n('Déjà dans les Armoiries de l’app pour « {name} »', {name: nm}))}</b>${other.slice(0, 6).map(c => `<div><b>${esc(c.title)}</b>${c.blazon ? ` — <i>${esc(c.blazon)}</i>` : ''}${c.origin_text ? `<br><small class="h-tr-muted">${esc(c.origin_text)}</small>` : ''}</div>`).join('')}` : '';
        }
        async function savedList() {
            const box = $('[data-bl-saved]'), its = await T.items('blason').catch(() => []);
            box.innerHTML = its.length ? `<b>${esc(i18n('Les blasons faits ici'))}</b>${its.map(x => `<div><b>${esc(x.title)}</b> · <small class="h-tr-muted">${esc(x.data?.sourced ? i18n('sourcé') : i18n('de fantaisie'))}</small> <button type="button" class="h-tr-link" data-bl-load="${x.id}">${esc(i18n('Reprendre'))}</button>${RO ? '' : ` · <button type="button" class="h-tr-link" data-bl-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</div>`).join('')}` : '';
        }
        async function save() {
            const m = meta(); if (!m.name) return T.fail(el('surname'), i18n('Écris le nom de la famille.'));
            if (el('sourced').checked && !m.source) return T.fail(el('source'), i18n('Dis d’où vient ce blason (ou décoche « sourcé »).'));
            const b = built(), title = m.sourced ? i18n('Armes de la famille {name}', {name: m.name}) : i18n('Blason de fantaisie de la famille {name}', {name: m.name});
            const origin = m.sourced ? i18n('Source : {src}', {src: m.source}) : i18n('Blason de fantaisie composé dans ✨ Trésors : ce n’est pas un blason historique.');
            const isNew = !cur.coatId;
            const r = await T.post('save_coat_of_arms', {id: cur.coatId || 0, title, blazon: b.blazon, motto: m.motto, origin_text: origin, notes: ''});
            cur.coatId = Number((r?.result || r)?.id) || cur.coatId;
            if (isNew) await uploadTo({collection_type: 'coat_of_arms', collection_id: cur.coatId, collection_role: ''}, await pngOf(VI.docSvg(b.doc), 800), `blason-${slug(m.name)}.png`).catch(e => T.toast(e.message, 'error'));
            const it = await T.save({id: cur.itemId || undefined, kind: 'blason', title: m.name, body: b.blazon, data: {...s, coat_id: cur.coatId, motto: m.motto, sourced: m.sourced, source: m.source}});
            cur.itemId = Number((it?.result || it)?.id) || cur.itemId;
            await savedList(); await known();
            const msg = i18n('🛡️ « {title} » est rangé dans les Armoiries (Listes → Armoiries).', {title});
            if (isNew && A().undoToast) { const ids = {...cur}; A().undoToast(msg, {undo: async () => { await T.post('delete_coat_of_arms', {id: ids.coatId}).catch(() => {}); await T.post('tresor_write', {op: 'delete', id: ids.itemId}).catch(() => {}); cur = {itemId: 0, coatId: 0}; await savedList(); await known(); }}); }
            else T.toast(msg, 'success');
        }
        /** supprimer un blason fait ici, et ses armoiries ; ↶ Annuler les refait à l'identique (nouvelles armoiries, même image) */
        async function del(id) {
            const x = (await T.items('blason')).find(i => i.id === id); if (!x) return;
            const coat = x.data?.coat_id ? ((await T.api('coats_of_arms', {q: ''}).catch(() => ({coats: []}))).coats || []).find(c => Number(c.id) === Number(x.data.coat_id)) : null;
            if (coat) await T.post('delete_coat_of_arms', {id: coat.id}).catch(() => {});
            if (cur.itemId === id) cur = {itemId: 0, coatId: 0};
            await T.removeUndo(id, {msg: i18n('Blason « {name} » supprimé.', {name: x.title}), after: async () => {
                const back = (await T.items('blason')).find(i => i.id === id);
                if (back && coat && !(await T.api('coats_of_arms', {q: coat.title}).then(r => (r.coats || []).length).catch(() => 0))) {
                    const r = await T.post('save_coat_of_arms', {id: 0, title: coat.title, blazon: coat.blazon, motto: coat.motto, origin_text: coat.origin_text, notes: coat.notes || ''}), nid = Number((r?.result || r)?.id);
                    const d = blasonDoc({...BL0, ...back.data}, {name: back.title, motto: back.data?.motto || '', sourced: !!back.data?.sourced});
                    if (nid && d) await uploadTo({collection_type: 'coat_of_arms', collection_id: nid, collection_role: ''}, await pngOf(VI.docSvg(d.doc), 800), `blason-${slug(back.title)}.png`).catch(() => {});
                    if (nid) await T.save({id: back.id, kind: 'blason', title: back.title, body: back.body, data: {...back.data, coat_id: nid}});
                }
                await savedList(); await known(); }});
        }
        async function load(id) {
            const x = (await T.items('blason')).find(i => i.id === id); if (!x) return;
            Object.keys(BL0).forEach(k => { if (x.data?.[k] != null) s[k] = String(x.data[k]); });
            ['shield', 'division', 'a', 'b', 'ordinary', 'c', 'count', 'd', 'chargeSize'].forEach(k => { el(k).value = s[k]; });
            el('surname').value = x.title; el('motto').value = x.data?.motto || ''; el('sourced').checked = !!x.data?.sourced; el('source').value = x.data?.source || '';
            cur = {itemId: x.id, coatId: Number(x.data?.coat_id) || 0};
            if (s.charge && SP()?.get) await SP().get(s.charge).catch(() => null);
            chargeBtns(); paint(); known();
        }
        form.addEventListener('input', paint); form.addEventListener('change', e => { paint(); if (e.target.name === 'surname') { cur = {itemId: 0, coatId: 0}; known(); } });
        form.addEventListener('submit', e => e.preventDefault());
        host.addEventListener('click', async e => {
            const c = e.target.closest('[data-bl-charge]'); if (c) { s.charge = c.dataset.blCharge; if (Number(el('count').value) === 0) el('count').value = '1'; chargeBtns(); paint(); return; }
            const l = e.target.closest('[data-bl-load]'); if (l) { await load(Number(l.dataset.blLoad)); return; }
            const d = e.target.closest('[data-bl-del]'); if (d && !RO) { await del(Number(d.dataset.blDel)); }
        });
        host.querySelector('[data-bl-lib]').addEventListener('toggle', e => { const box = host.querySelector('[data-bl-picker]'); if (!e.target.open || box.firstChild || !SP()?.mount) return;
            SP().mount(box, {current: s.charge, pageSize: 60, onPick: sh => { s.charge = sh.k; if (Number(el('count').value) === 0) el('count').value = '1'; chargeBtns(); paint(); }}); });
        const fname = () => `blason-${slug(meta().name)}`;
        T.actions(host, {primary: RO ? null : {label: i18n('🛡️ Enregistrer pour la famille'), attrs: 'data-bl-save', run: save},
            exports: [{icon: '🖼', label: i18n('Image PNG (fond transparent)'), name: () => fname() + '.png', make: () => pngOf(svg(), 1200)}, {icon: '✒️', label: i18n('Dessin SVG'), name: () => fname() + '.svg', make: () => svg()}],
            media: RO ? null : {title: () => (meta().sourced ? i18n('Armes de la famille {name}', {name: meta().name}) : i18n('Blason de fantaisie de la famille {name}', {name: meta().name})), make: async () => ({blob: await pngOf(svg(), 1200), name: fname() + '.png'})},
            print: {run: () => ext.tresorPrint(i18n('Blason'), 'section{display:grid;place-items:center;padding:20mm}section svg{width:120mm;height:auto}', `<section>${svg()}</section>`)},
            more: RO ? [] : [{label: i18n('✒️ Dessin vectoriel'), attrs: 'data-bl-vector', title: i18n('Tout retoucher dans le Dessin vectoriel (mode Blason)'), run: () => { const m = meta(); ext.openVectorEditor?.({doc: built().doc, name: i18n('Blason {name}', {name: m.name}), ...(cur.coatId ? {coat: {id: cur.coatId, title: m.name}} : {})}); }},
                {label: i18n('📤 Envoyer vers…'), attrs: 'data-bl-send', run: () => sendSvg(svg(), i18n('Blason {name}', {name: meta().name}), host.closest('.h-tr-page')?.querySelector('[data-bl-send]'))}]});
        if (SP()?.get) await SP().get(s.charge).catch(() => null);
        chargeBtns(); paint(); known(); savedList();
    }
    F.push({key: 'blason', group: 'creer', icon: '🛡️', title: 'Le blason de la famille', desc: 'Composer un blason (écu, partition, émaux, meubles) pour un nom de famille : toujours marqué « de fantaisie » s’il n’est pas sourcé.', render: renderBlason});

    /* ═════════ 📮 La carte postale ancienne ═════════ */
    const PC_W = 1400, PC_H = 900;
    const PC_TONES = {sepia: 'Sépia', nb: 'Noir et blanc', aquarelle: 'Colorisée à la main', couleur: 'Couleurs d’origine'};
    const toneFilter = t => ({sepia: '<filter id="pct"><feColorMatrix type="matrix" values="0.393 0.769 0.189 0 0 0.349 0.686 0.168 0 0 0.272 0.534 0.131 0 0 0 0 0 1 0"/></filter>', nb: '<filter id="pct"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.05"/><feFuncG type="linear" slope="1.05"/><feFuncB type="linear" slope="1.05"/></feComponentTransfer></filter>',
        aquarelle: '<filter id="pct"><feColorMatrix type="saturate" values="0.55"/><feComponentTransfer><feFuncR type="linear" slope="1.08" intercept="0.03"/><feFuncB type="linear" slope="0.9"/></feComponentTransfer></filter>'}[t] || '');
    const PAPER = '#efe4cc', INK = '#3a2c1a';
    function rectoSvg(o) {
        const m = 34, bot = 86, iw = PC_W - 2 * m, ih = PC_H - m - bot, cap = String(o.caption || '').trim();
        const age = `<defs><radialGradient id="pcv" cx="50%" cy="50%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#5a3a10" stop-opacity=".35"/></radialGradient>${toneFilter(o.tone)}</defs>`;
        const pic = o.img ? `<image href="${o.img}" x="${m}" y="${m}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"${o.tone !== 'couleur' ? ' filter="url(#pct)"' : ''}/>`
            : `<rect x="${m}" y="${m}" width="${iw}" height="${ih}" fill="#d9c7a0"/><g text-anchor="middle" font-family="Georgia, serif" fill="${INK}"><text x="${PC_W / 2}" y="${m + ih * 0.36}" font-size="64" font-style="italic">${esc(i18n('Souvenir de'))}</text><text x="${PC_W / 2}" y="${m + ih * 0.62}" font-size="${Math.max(60, Math.min(150, 1800 / Math.max(6, String(o.place || '').length)))}" font-weight="700" letter-spacing="6">${esc(String(o.place || i18n('la famille')).toUpperCase())}</text></g>
                <g fill="none" stroke="${INK}" stroke-width="3"><rect x="${m + 30}" y="${m + 30}" width="${iw - 60}" height="${ih - 60}"/><path d="M${PC_W / 2 - 160} ${m + ih * 0.72} q160 40 320 0"/></g>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PC_W} ${PC_H}" width="${PC_W}" height="${PC_H}">${age}<rect width="${PC_W}" height="${PC_H}" fill="${PAPER}"/>${pic}<rect x="${m}" y="${m}" width="${iw}" height="${ih}" fill="url(#pcv)"/>
            <g font-family="Georgia, serif" fill="${INK}"><text x="${m}" y="${PC_H - bot / 2 + 8}" font-size="30" letter-spacing="2">${esc([o.number ? `${o.number}.` : '', cap].filter(Boolean).join(' '))}</text>${o.publisher ? `<text x="${PC_W - m}" y="${PC_H - bot / 2 + 8}" font-size="20" font-style="italic" text-anchor="end">${esc(o.publisher)}</text>` : ''}</g></svg>`;
    }
    function versoSvg(o, motif = '') {
        const mid = PC_W * 0.55, msg = wrap(o.message, 34).slice(0, 14), addr = [o.to, ...String(o.address || '').split('\n')].map(x => String(x || '').trim()).filter(Boolean).slice(0, 5);
        const sx = PC_W - 70 - 150, sy = 60, perf = [...Array(9)].map((_, i) => `<circle cx="${sx + i * 150 / 8}" cy="${sy}" r="5" fill="${PAPER}"/><circle cx="${sx + i * 150 / 8}" cy="${sy + 180}" r="5" fill="${PAPER}"/>`).join('') + [...Array(11)].map((_, i) => `<circle cx="${sx}" cy="${sy + i * 18}" r="5" fill="${PAPER}"/><circle cx="${sx + 150}" cy="${sy + i * 18}" r="5" fill="${PAPER}"/>`).join('');
        const stamp = `<g><rect x="${sx}" y="${sy}" width="150" height="180" fill="#f8f1e0"/>${perf}<rect x="${sx + 12}" y="${sy + 12}" width="126" height="156" fill="#a8432c"/><g color="#f8e7c8" fill="#f8e7c8">${motif}</g>
            <text x="${sx + 75}" y="${sy + 34}" font-size="16" font-family="Georgia, serif" text-anchor="middle" fill="#f8e7c8" letter-spacing="2">${esc(i18n('POSTES'))}</text><text x="${sx + 75}" y="${sy + 158}" font-size="22" font-family="Georgia, serif" text-anchor="middle" fill="#f8e7c8" font-weight="700">${esc(o.value || '10 c')}</text></g>`;
        const town = String(o.postmark || '').trim().toUpperCase(), pcx = sx - 10, pcy = sy + 150;
        const mark = town || o.date ? `<g fill="none" stroke="#2b2b52" stroke-width="3" opacity=".78"><circle cx="${pcx}" cy="${pcy}" r="78"/><circle cx="${pcx}" cy="${pcy}" r="52"/>${[0, 1, 2, 3].map(i => `<path d="M${pcx + 80} ${pcy - 30 + i * 20} q20 -12 40 0 t40 0 t40 0"/>`).join('')}</g>
            <path id="pcmk" d="M${pcx - 64} ${pcy} a64 64 0 1 1 128 0" fill="none"/><g fill="#2b2b52" opacity=".85" font-family="Georgia, serif" font-weight="700"><text font-size="17" letter-spacing="2" text-anchor="middle"><textPath href="#pcmk" startOffset="50%">${esc(town.slice(0, 22))}</textPath></text><text x="${pcx}" y="${pcy + 8}" font-size="17" text-anchor="middle">${esc(o.date ? o.date.split('-').reverse().map((x, i) => (i === 2 ? x.slice(2) : x)).join('·') : '')}</text></g>` : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PC_W} ${PC_H}" width="${PC_W}" height="${PC_H}"><rect width="${PC_W}" height="${PC_H}" fill="${PAPER}"/>
            <g font-family="Georgia, serif" fill="${INK}"><text x="${PC_W / 2 - 80}" y="84" font-size="54" letter-spacing="10" text-anchor="middle">${esc(i18n('CARTE POSTALE'))}</text><text x="70" y="140" font-size="18" font-style="italic">${esc(i18n('Correspondance'))}</text><text x="${mid + 30}" y="140" font-size="18" font-style="italic">${esc(i18n('Adresse'))}</text>
            ${o.publisher || o.number ? `<text transform="translate(40 ${PC_H - 60}) rotate(-90)" font-size="14">${esc([o.publisher, o.number ? `n° ${o.number}` : ''].filter(Boolean).join(' — '))}</text>` : ''}</g>
            <line x1="${mid}" y1="160" x2="${mid}" y2="${PC_H - 60}" stroke="${INK}" stroke-width="2"/>
            ${[0, 1, 2, 3, 4].map(i => `<line x1="${mid + 30}" y1="${470 + i * 70}" x2="${PC_W - 70}" y2="${470 + i * 70}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="2 6"/>`).join('')}
            <g font-family='${HAND}' fill="#1f2a5a"><g font-size="34">${msg.map((l, i) => `<text x="70" y="${210 + i * 46}">${esc(l)}</text>`).join('')}</g>${o.from ? `<text x="${mid - 40}" y="${Math.min(PC_H - 70, 230 + msg.length * 46)}" font-size="32" text-anchor="end">${esc(o.from)}</text>` : ''}
            <g font-size="34">${addr.map((l, i) => `<text x="${mid + 40}" y="${460 + i * 70}">${esc(l)}</text>`).join('')}</g></g>${stamp}${mark}</svg>`;
    }
    async function renderPostcard(host, T) {
        injectCss();
        const tr = await T.tree(), RO = ro(), st = T.start(tr);
        const firstPlace = (tr.people.find(p => !p.living && p.bplace) || st || {}).bplace || '';
        host.innerHTML = `<div class="h-tr-split"><form class="h-tr-panel" data-pc-form>
            <div><span class="pk-lab">${i18n('Un lieu de l’arbre')}</span>${P().pickerField({name: 'place', kind: 'place', allowCreate: false, value: firstPlace || null})}</div>
            <div data-pc-thumbs></div>
            <div><span class="pk-lab">${i18n('Ou une photo des médias')}</span>${P().mediaField({name: 'photo'})}</div>
            <div class="h-tr-row"><label>${i18n('Les couleurs')}<select name="tone">${Object.entries(PC_TONES).map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label><label>${i18n('N°')}<input name="number" maxlength="8" style="width:5em" placeholder="12"></label></div>
            <label>${i18n('La légende du recto')}<input name="caption" maxlength="80"></label>
            <label>${i18n('L’éditeur (facultatif)')}<input name="publisher" maxlength="60" placeholder="${esc(i18n('Éd. LACOMBE, Tulle'))}"></label>
            <label>${i18n('Le message')}<textarea name="message" rows="5" maxlength="600"></textarea></label>
            <div><span class="pk-lab">${i18n('De la part de (une fiche, ou un nom)')}</span>${P().pickerField({name: 'from', kind: 'person', allowFree: true})}</div>
            <div><span class="pk-lab">${i18n('Pour')}</span>${P().pickerField({name: 'to', kind: 'person', allowFree: true})}</div>
            <label>${i18n('L’adresse')}<textarea name="address" rows="3" maxlength="300" placeholder="${esc(i18n('12, rue des Tilleuls — 19000 Tulle'))}"></textarea></label>
            <div class="h-tr-row"><label>${i18n('Le cachet de la poste (ville)')}<input name="postmark" maxlength="40"></label><label>${i18n('La date')}<input type="date" name="date"></label><label>${i18n('Le timbre')}<input name="value" maxlength="8" style="width:5em" value="10 c"></label></div>
            <p class="h-tr-muted">${i18n('La carte est une création : rien n’est envoyé en ligne. Les rubriques sont celles des fiches de cartes postales de Documents.')}</p>
        </form><div class="h-tr-view h-tr-c2-faces"><figure><div class="h-tr-c2-prev" data-pc-recto></div><figcaption>${i18n('Recto')}</figcaption></figure><figure><div class="h-tr-c2-prev" data-pc-verso></div><figcaption>${i18n('Verso')}</figcaption></figure></div></div>`;
        const form = host.querySelector('[data-pc-form]'), el = n => form.elements[n], $ = q => host.querySelector(q);
        let img = '', placeImgs = [], chosen = 0, motif = '', lastPlace = null;
        const who = v => (/^\d+$/.test(String(v || '')) ? T.name(tr.byId.get(Number(v))) : String(v || '').replace(/^txt:/, ''));
        const placeName = () => tr.places?.[Number(el('place').value)]?.name || '';
        const opts = () => ({img, tone: el('tone').value, caption: el('caption').value, number: el('number').value.trim(), publisher: el('publisher').value.trim(), place: placeName(),
            message: el('message').value, from: who(el('from').value), to: who(el('to').value), address: el('address').value, postmark: el('postmark').value, date: el('date').value, value: el('value').value.trim()});
        const paint = () => { $('[data-pc-recto]').innerHTML = rectoSvg(opts()); $('[data-pc-verso]').innerHTML = versoSvg(opts(), motif); };
        async function loadPlace() {
            const id = Number(el('place').value) || 0, pn = placeName();
            if (id !== lastPlace) { lastPlace = id; if (pn) { el('caption').value = pn.toUpperCase(); el('postmark').value = pn; } if (!el('message').value.trim()) el('message').value = pn ? i18n('Bons baisers de {place} !', {place: pn}) : ''; }
            placeImgs = [];
            if (id) { const [a, b] = await Promise.all([T.api('place_photos', {place_id: id}).catch(() => ({items: []})), T.api('postcards', {place_id: id}).catch(() => ({postcards: []}))]);
                (a.items || []).forEach(x => x.filename && placeImgs.push({file: x.filename, title: x.title || ''}));
                (b.postcards || []).forEach(c => c.recto?.filename && !placeImgs.some(x => x.file === c.recto.filename) && placeImgs.push({file: c.recto.filename, title: c.title}));
            }
            const box = $('[data-pc-thumbs]');
            box.innerHTML = id ? (placeImgs.length ? `<span class="pk-lab">${esc(i18n('Les images de ce lieu (cartes postales, photos anciennes)'))}</span><div class="h-tr-c2-thumbs">${placeImgs.slice(0, 12).map((x, i) => `<button type="button" data-pc-img="${i}" title="${esc(x.title)}" aria-label="${esc(x.title || i18n('Image'))}" style="background-image:url('${esc(mediaUrl(x.file))}')"></button>`).join('')}</div>` : `<p class="h-tr-muted">${esc(i18n('Aucune image de ce lieu dans l’app : le recto dit « Souvenir de… ». Ajoute-en une avec Lieux → Images de lieux, ou choisis une photo.'))}</p>`) : '';
            chosen = -1; if (!el('photo').value) img = '';
        }
        async function loadPhoto() { const m = (await mediaOf(T, el('photo').value))[0]; if (m) { img = await dataUrl(mediaUrl(m.filename)); chosen = -1; host.querySelectorAll('[data-pc-img]').forEach(b => b.classList.remove('is-on')); } else if (chosen < 0) img = ''; }
        form.addEventListener('change', async e => { if (e.target.name === 'place') await loadPlace(); if (e.target.name === 'photo') await loadPhoto(); paint(); });
        form.addEventListener('input', paint); form.addEventListener('submit', e => e.preventDefault());
        host.addEventListener('click', async e => { const b = e.target.closest('[data-pc-img]'); if (!b) return; chosen = Number(b.dataset.pcImg); img = await dataUrl(mediaUrl(placeImgs[chosen]?.file)); host.querySelectorAll('[data-pc-img]').forEach(x => x.classList.toggle('is-on', x === b)); paint(); });
        try { const sh = K()?.shapeByKey?.('mdi_flower') || K()?.shapeByKey?.('mdi_star'); if (sh && SP()?.placed) motif = SP().placed(sh, {size: 70, cx: PC_W - 70 - 75, cy: 60 + 92, color: '#f8e7c8'}); } catch (_) { motif = ''; }
        await loadPlace(); paint();
        const name = () => `carte-postale-${slug(placeName() || 'famille')}`;
        const both = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PC_W} ${PC_H * 2 + 40}" width="${PC_W}" height="${PC_H * 2 + 40}"><rect width="100%" height="100%" fill="#fff"/><image href="${svgData(rectoSvg(opts()))}" width="${PC_W}" height="${PC_H}"/><image href="${svgData(versoSvg(opts(), motif))}" y="${PC_H + 40}" width="${PC_W}" height="${PC_H}"/></svg>`;
        T.actions(host, {exports: [{icon: '🖼', label: i18n('Le recto (PNG)'), name: () => name() + '-recto.png', make: () => T.svgPng(rectoSvg(opts()), 1400)}, {icon: '🖼', label: i18n('Le verso (PNG)'), name: () => name() + '-verso.png', make: () => T.svgPng(versoSvg(opts(), motif), 1400)},
            {icon: '🖼', label: i18n('Recto et verso (PNG)'), name: () => name() + '.png', make: () => T.svgPng(both(), 1400)}],
            media: RO ? null : {title: () => i18n('Carte postale — {place}', {place: placeName() || i18n('famille')}), make: async () => ({blob: await T.svgPng(both(), 1400), name: name() + '.png'})},
            print: {run: () => ext.tresorPrint(i18n('Carte postale'), 'section{display:grid;gap:8mm;place-items:center;padding:10mm}section svg{width:140mm;height:auto;border:1px solid #ccc}', `<section>${rectoSvg(opts())}${versoSvg(opts(), motif)}</section>`)},
            more: RO ? [] : [{label: i18n('📤 Envoyer vers…'), attrs: 'data-pc-send', run: () => sendSvg(rectoSvg(opts()), i18n('Carte postale — {place}', {place: placeName()}), host.closest('.h-tr-page')?.querySelector('[data-pc-send]'))}]});
    }
    F.push({key: 'carte-postale', group: 'creer', icon: '📮', title: 'La carte postale ancienne', desc: 'Une carte postale à l’ancienne d’un lieu de l’arbre ou d’une photo : recto sépia, verso avec le mot, le timbre et le cachet.', render: renderPostcard});

    /* ═════════ 📣 L'affiche de la réunion de famille ═════════ */
    const AF_W = 1240, AF_H = 1754; // A4 à 150 points par pouce
    const AF_THEMES = {champetre: {label: 'Champêtre', bg: '#f6efdc', ink: '#3b2a16', accent: '#5f7f22', flags: ['#c0392b', '#e1a325', '#5f7f22', '#2471a3']}, guinguette: {label: 'Guinguette', bg: '#fff8ee', ink: '#222222', accent: '#c0392b', flags: ['#c0392b', '#ffffff', '#2471a3']},
        moderne: {label: 'Moderne', bg: '#ffffff', ink: '#1d2330', accent: '#2a7de1', flags: []}};
    /** l'aïeul de départ du mini-arbre : parmi les ancêtres (3 générations), celui qui a le plus de descendants */
    function bestRoot(T, tr) {
        const st = T.start(tr); if (!st) return null;
        const c = T.ancestors(tr, st.id, 3).map(a => ({id: a.id, gen: a.gen, n: T.descendants(tr, [a.id]).length})).sort((a, b) => b.n - a.n || a.gen - b.gen);
        return c[0]?.id || st.id;
    }
    const shortName = (T, p) => (!p ? '' : p.living ? `${p.first || ''} ${(p.last || '').slice(0, 1)}.`.trim() : T.name(p));
    function miniTree(T, tr, rootId, x0, y0, w, th) {
        const p = tr.byId.get(rootId); if (!p) return '';
        const fam = (tr.fams.get(p.id) || [])[0], sp = fam ? tr.byId.get(fam.a === p.id ? fam.b : fam.a) : null;
        const kids = [...new Set((tr.fams.get(p.id) || []).flatMap(f => f.children))].map(k => tr.byId.get(k)).filter(k => k && !k.priv).slice(0, 8);
        const box = (q, cx, cy, bw) => { const nm = shortName(T, q), life = q.living ? '' : T.life(q), n = T.descendants(tr, [q.id]).length;
            return `<g><rect x="${cx - bw / 2}" y="${cy - 34}" width="${bw}" height="${life || n ? 76 : 56}" rx="0" fill="#ffffff" stroke="${th.ink}" stroke-width="3"/><text x="${cx}" y="${cy}" font-size="${bw < 150 ? 17 : 22}" text-anchor="middle" font-weight="700" fill="${th.ink}">${esc(nm.length > 18 ? nm.slice(0, 17) + '…' : nm)}</text>${life ? `<text x="${cx}" y="${cy + 24}" font-size="16" text-anchor="middle" fill="${th.ink}">${esc(life)}</text>` : ''}</g>`; };
        const cy = y0 + 50, parts = [];
        const couple = sp && !sp.priv ? [p, sp] : [p];
        couple.forEach((q, i) => parts.push(box(q, x0 + w / 2 + (couple.length > 1 ? (i ? 160 : -160) : 0), cy, 280)));
        if (couple.length > 1) parts.push(`<line x1="${x0 + w / 2 - 20}" y1="${cy}" x2="${x0 + w / 2 + 20}" y2="${cy}" stroke="${th.accent}" stroke-width="4"/>`);
        if (kids.length) { const ky = cy + 190, step = w / kids.length, bw = Math.min(260, step - 14);
            parts.push(`<path d="M${x0 + w / 2} ${cy + 42} V${ky - 80} M${x0 + step / 2} ${ky - 80} H${x0 + w - step / 2}" stroke="${th.ink}" stroke-width="3" fill="none"/>`);
            kids.forEach((k, i) => { const cx = x0 + step / 2 + i * step; parts.push(`<line x1="${cx}" y1="${ky - 80}" x2="${cx}" y2="${ky - 34}" stroke="${th.ink}" stroke-width="3"/>`, box(k, cx, ky, bw)); }); }
        return parts.join('');
    }
    function posterSvg(T, tr, o) {
        const th = AF_THEMES[o.theme] || AF_THEMES.champetre, W = AF_W, H = AF_H, parts = [];
        if (th.flags.length) { parts.push(`<path d="M0 60 Q${W / 2} 200 ${W} 60" fill="none" stroke="${th.ink}" stroke-width="3"/>`); for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16, x = W * t, y = 60 + 280 * t * (1 - t); parts.push(`<path d="M${x - 30} ${y} L${x + 30} ${y} L${x} ${y + 70} Z" fill="${th.flags[i % th.flags.length]}" stroke="${th.ink}" stroke-width="1.5"/>`); } }
        else parts.push(`<rect width="${W}" height="150" fill="${th.accent}"/>`);
        const tl = wrap(o.title, 22).slice(0, 3); let y = 330;
        tl.forEach(l => { parts.push(`<text x="${W / 2}" y="${y}" font-size="88" font-weight="700" text-anchor="middle" fill="${th.ink}">${esc(l)}</text>`); y += 100; });
        if (o.when) { parts.push(`<text x="${W / 2}" y="${y + 10}" font-size="50" text-anchor="middle" fill="${th.accent}" font-weight="700">${esc(o.when)}</text>`); y += 70; }
        if (o.where) { parts.push(`<text x="${W / 2}" y="${y + 10}" font-size="40" text-anchor="middle" fill="${th.ink}">📍 ${esc(o.where)}</text>`); y += 60; }
        const ph = o.photos.slice(0, 4);
        if (ph.length) { const n = ph.length, gw = 230, gap = 40, tot = n * gw + (n - 1) * gap, x0 = (W - tot) / 2, py = y + 40;
            ph.forEach((src, i) => { const x = x0 + i * (gw + gap), rot = [-4, 3, -2, 4][i]; parts.push(`<g transform="rotate(${rot} ${x + gw / 2} ${py + 140})"><rect x="${x - 12}" y="${py - 12}" width="${gw + 24}" height="${gw + 70}" fill="#ffffff" stroke="${th.ink}" stroke-width="2"/><clipPath id="afc${i}"><rect x="${x}" y="${py}" width="${gw}" height="${gw}"/></clipPath><image href="${src}" x="${x}" y="${py}" width="${gw}" height="${gw}" preserveAspectRatio="xMidYMid slice" clip-path="url(#afc${i})"/></g>`); });
            y = py + gw + 110; }
        if (o.root) { parts.push(`<text x="${W / 2}" y="${y + 20}" font-size="30" text-anchor="middle" font-style="italic" fill="${th.ink}">${esc(i18n('Toute la descendance de'))}</text>`); parts.push(miniTree(T, tr, o.root, 80, y + 70, W - 160, th)); y += 400; }
        const msg = wrap(o.message, 48).slice(0, 4); let my = Math.max(y + 30, H - 70 - msg.length * 44 - (o.contact ? 60 : 0));
        msg.forEach(l => { parts.push(`<text x="${W / 2}" y="${my}" font-size="34" text-anchor="middle" fill="${th.ink}">${esc(l)}</text>`); my += 44; });
        if (o.contact) parts.push(`<text x="${W / 2}" y="${Math.min(H - 40, my + 30)}" font-size="30" text-anchor="middle" font-weight="700" fill="${th.accent}">${esc(o.contact)}</text>`);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${th.bg}"/><rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="${th.ink}" stroke-width="4"/><g font-family="Georgia, serif">${parts.join('')}</g></svg>`;
    }
    const whenText = (T, date, hour) => { if (!date) return ''; let wd = ''; try { wd = new Date(date + 'T12:00:00').toLocaleDateString(locale(), {weekday: 'long'}); } catch (_) {} const d = `${wd ? wd.charAt(0).toUpperCase() + wd.slice(1) + ' ' : ''}${T.dateFr(date)}`; return hour ? i18n('{date}, à partir de {hour}', {date: d, hour}) : d; };
    async function renderPoster(host, T) {
        injectCss();
        const tr = await T.tree(), RO = ro(), st = T.start(tr), root = bestRoot(T, tr), rp = tr.byId.get(root), fam = rp?.last || st?.last || '';
        host.innerHTML = `<div class="h-tr-split"><form class="h-tr-panel" data-af-form>
            <label>${i18n('Le titre')}<input name="title" maxlength="80" value="${esc(fam ? i18n('Grande réunion de la famille {name}', {name: fam}) : i18n('Grande réunion de famille'))}"></label>
            <div class="h-tr-row"><label>${i18n('Le jour')}<input type="date" name="date"></label><label>${i18n('L’heure')}<input name="hour" maxlength="20" style="width:7em" placeholder="11 h"></label></div>
            <label>${i18n('Le lieu')}<input name="where" maxlength="80" placeholder="${esc(i18n('Salle des fêtes de Naves'))}"></label>
            <div><span class="pk-lab">${i18n('Le mini-arbre : la descendance de')}</span>${T.personField('root', root)}</div>
            <label class="checkbox-line"><input type="checkbox" name="tree" checked> ${i18n('Montrer le mini-arbre (vivants : le prénom seulement)')}</label>
            <div><span class="pk-lab">${i18n('Les photos (4 au plus)')}</span>${P().mediaField({name: 'photos', multiple: true})}</div>
            <label>${i18n('Le style')}<select name="theme">${Object.entries(AF_THEMES).map(([k, t]) => `<option value="${k}">${esc(i18n(t.label))}</option>`).join('')}</select></label>
            <label>${i18n('Le mot d’invitation')}<textarea name="message" rows="3" maxlength="300">${esc(i18n('Venez nombreux, avec vos photos et vos souvenirs ! Repas partagé.'))}</textarea></label>
            <label>${i18n('Pour répondre')}<input name="contact" maxlength="80" placeholder="${esc(i18n('Réponse à Jeanne VALOMBRE avant le 1er mai'))}"></label>
        </form><div class="h-tr-view"><div class="h-tr-c2-prev" data-af-prev></div></div></div>`;
        const form = host.querySelector('[data-af-form]'), el = n => form.elements[n];
        let photos = [];
        const o = () => ({title: el('title').value, when: whenText(T, el('date').value, el('hour').value.trim()), where: el('where').value.trim(), root: el('tree').checked ? Number(el('root').value) || 0 : 0, photos, theme: el('theme').value, message: el('message').value, contact: el('contact').value.trim()});
        const svg = () => posterSvg(T, tr, o()), paint = () => { host.querySelector('[data-af-prev]').innerHTML = svg(); };
        const loadPhotos = async () => { const ms = (await mediaOf(T, el('photos').value)).slice(0, 4); photos = (await Promise.all(ms.map(m => dataUrl(mediaUrl(m.filename))))).filter(Boolean); };
        form.addEventListener('input', paint); form.addEventListener('change', async e => { if (e.target.name === 'photos') await loadPhotos(); paint(); }); form.addEventListener('submit', e => e.preventDefault());
        paint();
        const name = () => `affiche-${slug(el('title').value)}`;
        T.actions(host, {exports: [{icon: '🖼', label: i18n('Image PNG'), name: () => name() + '.png', make: () => T.svgPng(svg(), 2480)}, {icon: '✒️', label: i18n('Dessin SVG'), name: () => name() + '.svg', make: () => svg()}],
            layout: RO ? null : () => T.toLayout(el('title').value, svgData(svg()), {w: 210, h: 297}),
            media: RO ? null : {title: () => el('title').value, make: async () => ({blob: await T.svgPng(svg(), 2480), name: name() + '.png'})},
            print: {label: i18n('Imprimer ou ⤓ PDF'), run: () => ext.tresorPrint(el('title').value, '@page{size:A4 portrait;margin:0}section{display:grid;place-items:center}section svg{width:200mm;height:auto}', `<section>${svg()}</section>`)},
            more: RO ? [] : [{label: i18n('✒️ Dessin vectoriel'), attrs: 'data-af-vector', title: i18n('Ouvrir l’affiche dans le Dessin vectoriel pour la retoucher'), run: () => ext.openVectorEditor?.({svg: svg()})},
                {label: i18n('📤 Envoyer vers…'), attrs: 'data-af-send', run: () => sendSvg(svg(), el('title').value, host.closest('.h-tr-page')?.querySelector('[data-af-send]'))}]});
    }
    F.push({key: 'affiche-reunion', group: 'creer', icon: '📣', title: 'L’affiche de la réunion de famille', desc: 'Le titre, la date, le lieu, un mini-arbre et des photos : l’affiche à imprimer, en PDF ou à retoucher dans le Dessin vectoriel.', render: renderPoster});

    /* ═════════ 📆 Le calendrier de la famille à imprimer ═════════ */
    /** les anniversaires de l'année, par mois : [[{d, kind: 'b'|'m', text, pid}]] ; vivants : sans l'année ; fiches confidentielles : rien */
    function calEntries(T, tr, {ids = null, marriages = true, dead = true, year = 2027} = {}) {
        const out = Array.from({length: 12}, () => []), leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
        const put = (iso, e) => { const [y, m, d] = String(iso || '').split('-').map(Number); if (!y || !m || !d) return; const dd = m === 2 && d === 29 && !leap ? 28 : d; out[m - 1].push({...e, d: dd, y}); };
        tr.people.forEach(p => { if (p.priv || !p.bd || (ids && !ids.has(p.id)) || (!dead && !p.living)) return;
            put(p.bd, {kind: 'b', pid: p.id, living: !!p.living, text: p.living ? T.name(p) : i18n('{name} ({year})', {name: T.name(p), year: p.bd.slice(0, 4)})}); });
        if (marriages) tr.families.forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (!f.md || (a && a.priv) || (b && b.priv) || (!a && !b)) return;
            if (ids && !(ids.has(f.a) || ids.has(f.b))) return; const living = !!(a?.living || b?.living); if (!dead && !living) return;
            const nm = [a, b].filter(Boolean).map(x => x.first || T.name(x)).join(' & ');
            put(f.md, {kind: 'm', pid: (a && !a.living ? a.id : b?.id) || 0, living, text: living ? nm : i18n('{name} ({year})', {name: nm, year: f.md.slice(0, 4)})}); });
        out.forEach(l => l.sort((x, y) => x.d - y.d || x.kind.localeCompare(y.kind)));
        return out;
    }
    const dowMon = (y, m, d) => { const x = new Date(Date.UTC(2000, m - 1, d)); x.setUTCFullYear(y); return (x.getUTCDay() + 6) % 7; };
    const dim = (y, m) => [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    const dayNames = () => [...Array(7)].map((_, i) => { try { return new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(locale(), {weekday: 'short', timeZone: 'UTC'}).replace('.', ''); } catch (_) { return ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'][i]; } });
    function monthHtml(T, year, m, list, photo, big = false) {
        const by = new Map(); list.forEach(e => { if (!by.has(e.d)) by.set(e.d, []); by.get(e.d).push(e); });
        const first = dowMon(year, m, 1), n = dim(year, m), cells = [...Array(first).fill(''), ...Array.from({length: n}, (_, i) => i + 1)];
        while (cells.length % 7) cells.push('');
        const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
        const icon = e => (e.kind === 'm' ? '💍' : '🎂');
        const cell = d => (d === '' ? '<td></td>' : `<td class="${by.has(d) ? 'has' : ''}"><b>${d}</b>${big && by.has(d) ? by.get(d).map(e => `<div class="ev">${icon(e)} ${esc(e.text)}</div>`).join('') : by.has(d) ? `<br>${by.get(d).map(icon).join('')}` : ''}</td>`);
        return `<section class="h-tr-c2-month" data-cal-m="${m}">${photo ? `<img class="ph" src="${esc(photo)}" alt="">` : ''}<h3>${esc(T.month(m))} ${year}</h3>
            <table><thead><tr>${dayNames().map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(cell).join('')}</tr>`).join('')}</tbody></table>
            ${!big && list.length ? `<ul>${list.map(e => `<li>${e.d} · ${icon(e)} ${esc(e.text)}</li>`).join('')}</ul>` : ''}</section>`;
    }
    async function renderCalendar(host, T) {
        injectCss();
        const tr = await T.tree(), st = T.start(tr), now = new Date(), y0 = now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);
        host.innerHTML = `<form class="h-tr-panel h-tr-row h-tr-noprint" data-cal-form><label>${i18n('L’année')}<select name="year">${[y0 - 1, y0, y0 + 1, y0 + 2].map(y => `<option ${y === y0 ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
            <label>${i18n('Qui')}<select name="scope"><option value="all">${i18n('Tout l’arbre')}</option><option value="branch">${i18n('La famille d’une personne')}</option></select></label>
            <div data-cal-who hidden style="min-width:240px"><span class="pk-lab">${i18n('La personne (ses ancêtres et ses descendants)')}</span>${T.personField('who', st?.id)}</div>
            <label class="checkbox-line"><input type="checkbox" name="marriages" checked> ${i18n('Les mariages')}</label><label class="checkbox-line"><input type="checkbox" name="dead" checked> ${i18n('Les disparus aussi')}</label><label class="checkbox-line"><input type="checkbox" name="photos" checked> ${i18n('Une photo par mois')}</label></form>
            <p class="h-tr-muted" data-cal-sum></p><div class="h-tr-c2-months" data-cal-out></div>`;
        const form = host.querySelector('[data-cal-form]'), el = n => form.elements[n];
        let months = [], year = y0, pics = [];
        const draw = () => {
            year = Number(el('year').value) || y0; host.querySelector('[data-cal-who]').hidden = el('scope').value !== 'branch';
            let ids = null; const wid = Number(el('who').value) || 0;
            if (el('scope').value === 'branch' && wid) ids = new Set([wid, ...T.ancestors(tr, wid).map(a => a.id), ...T.descendants(tr, [wid]).map(a => a.id)]);
            months = calEntries(T, tr, {ids, marriages: el('marriages').checked, dead: el('dead').checked, year});
            const used = new Set();
            pics = months.map(l => { if (!el('photos').checked) return ''; const c = [...l].sort((a, b) => a.living - b.living).map(e => tr.byId.get(e.pid)).find(p => p?.portrait && !used.has(p.portrait)); if (c) { used.add(c.portrait); return T.portraitUrl(c); } return ''; });
            const n = months.reduce((s, l) => s + l.length, 0);
            host.querySelector('[data-cal-sum]').textContent = n ? i18n('{n} anniversaires dans l’année. Pour les personnes vivantes : le jour et le mois seulement, sans l’année de naissance.', {n: String(n)}) : i18n('Aucune date précise (jour et mois) : il faut le jour exact de la naissance ou du mariage sur les fiches.');
            host.querySelector('[data-cal-out]').innerHTML = months.map((l, i) => monthHtml(T, year, i + 1, l, pics[i])).join('');
        };
        form.addEventListener('change', draw); form.addEventListener('submit', e => e.preventDefault());
        draw();
        const print = () => ext.tresorPrint(i18n('Calendrier de la famille {year}', {year: String(year)}), `@page{size:A4 landscape;margin:8mm}.h-tr-c2-month{page-break-after:always;break-after:page;font-family:Georgia,serif;color:#111;display:grid;grid-template-columns:${el('photos').checked ? '90mm 1fr' : '1fr'};grid-template-rows:auto 1fr;gap:4mm 8mm;height:186mm}
            .h-tr-c2-month .ph{grid-row:1/3;width:90mm;height:180mm;object-fit:cover}.h-tr-c2-month h3{margin:0;font-size:26pt;text-transform:capitalize}.h-tr-c2-month table{width:100%;height:100%;border-collapse:collapse;table-layout:fixed}
            .h-tr-c2-month th{font-size:10pt;color:#555;padding:1mm}.h-tr-c2-month td{border:1px solid #999;vertical-align:top;padding:1mm;font-size:8pt}.h-tr-c2-month td b{font-size:11pt}.h-tr-c2-month td.has{background:#fff6d5}.h-tr-c2-month .ev{line-height:1.2;overflow-wrap:anywhere}`,
            months.map((l, i) => monthHtml(T, year, i + 1, l, pics[i], true)).join(''));
        T.actions(host, {print: {label: i18n('Imprimer ou ⤓ PDF'), title: i18n('Douze pages, une par mois (A4 à l’italienne)'), attrs: 'data-cal-print', run: print}});
    }
    F.push({key: 'calendrier-famille', group: 'creer', icon: '📆', title: 'Le calendrier de la famille à imprimer', desc: 'Les douze mois de l’année avec les anniversaires de naissance et de mariage, une photo par mois : un PDF à imprimer et à offrir.', render: renderCalendar});
    ext.tresorRelated = ext.tresorRelated || {};
    ext.tresorRelated['calendrier-famille'] = [[i18n('📜 Le calendrier à feuilleter (Listes)'), () => { A().state.listType = 'genea_calendar'; A().setModule('listes'); }]];
    ext.tresorCalendar = {calEntries};

    /* ═════════ 🎬 Le petit film de l'ancêtre (Studio d'animation) ═════════ */
    const scene = (type, o) => ({id: Math.random().toString(36).slice(2, 9), type, trans: 'fade', transDur: 0.8, captions: [], pics: [], ...o});
    const titleScene = (title, subtitle, dur, extra = {}) => scene('title', {name: String(title).slice(0, 40), dur, title, subtitle, bg: '#141414', color: '#ffffff', align: 'center', size: 1, ...extra});
    const imageScene = (m, text, dur) => scene('image', {name: m.title || i18n('Photo'), dur, media: {id: Number(m.id) || 0, filename: m.filename, title: m.title || ''}, z0: 1, z1: 1.15, x0: 0.5, y0: 0.5, x1: 0.5, y1: 0.5, fit: 'cover', text: text || ''});
    /** les scènes d'une vie : titre, portrait, chaque étape datée (date, lieu, âge), les photos, la carte de ses lieux, fin */
    function filmScenes(T, tr, p, photos, {sec = 5, map = true} = {}) {
        const evs = [...(tr.evBy.get('p' + p.id) || []), ...((tr.fams.get(p.id) || []).flatMap(f => tr.evBy.get('f' + f.id) || []))].filter(e => e.y || e.d).sort((a, b) => (a.d || String(a.y)).localeCompare(b.d || String(b.y)));
        const out = [titleScene(T.name(p), T.life(p), 5)], portrait = photos.find(m => m.filename === p.portrait) || (p.portrait ? {id: 0, filename: p.portrait, title: T.name(p)} : null);
        if (portrait) out.push(imageScene(portrait, T.name(p), sec));
        evs.forEach(e => { const a = T.ageAt(p, e.d, e.y), pl = T.place(tr, e.place);
            out.push(titleScene(e.label || '', [e.what && e.tag === 'OCCU' ? e.what : '', T.on(e.d, e.y), pl ? T.at(pl) : '', a != null && a >= 0 && e.tag !== 'BIRT' ? i18n('à {n} ans', {n: String(a)}) : ''].filter(Boolean).join(' · '), sec, {bg: '#2a2016', color: '#f3e7c9'})); });
        photos.filter(m => m !== portrait && m.filename !== p.portrait).slice(0, 10).forEach(m => out.push(imageScene(m, m.title || '', sec)));
        const located = evs.filter(e => { const x = tr.places?.[e.place]; return x && x.lat != null && x.lng != null; });
        if (map && located.length >= 2) out.push(scene('migrations', {name: i18n('Les lieux de sa vie'), dur: 20, title: i18n('Les lieux de sa vie'), who: 'desc', root: p.id, surname: '', from: p.by || null, to: p.dy || null, colorBy: 'surname', colors: {}, maxKeys: 8, otherColor: '#8a8f99', basemap: 'osmfr', dim: 0.18, tone: '', trails: true, trailStay: false, fadeDead: true, life: 25, dot: 6, shape: 'circle', labels: 'places',
            cam: {mode: 'follow', maxZoom: 3, keys: []}, autoCap: {on: true, kinds: ['depart', 'mariage'], max: 10}, slow: true, ease: 'linear'}));
        out.push(titleScene(i18n('Fin'), i18n('Sources : les fiches de l’arbre'), 4, {trans: 'black'}));
        return out;
    }
    async function makeFilm(T, pid, opts = {}) {
        if (ro()) throw new Error(i18n('En mode consultation, rien ne s’enregistre.'));
        if (!ext.openAnimStudio) throw new Error(i18n('Le Studio d’animation n’est pas chargé.'));
        const tr = await T.tree(), p = tr.byId.get(Number(pid)); if (!p) throw new Error(i18n('Choisis une personne.'));
        const photos = await T.api('tresor_photos', {person_id: p.id}).then(r => r.photos || []).catch(() => []);
        const title = i18n('La vie de {name}', {name: T.name(p)}), scenes = filmScenes(T, tr, p, photos, opts);
        const r = await T.post('save_anim_project', {id: 0, title, data: {v: 1, scenes}}), id = Number((r?.result || r)?.id);
        if (!id) throw new Error(i18n('Le film n’a pas pu être enregistré.'));
        // le Studio s'ouvre en plein écran : le « ↶ Annuler » vient quand on le referme (le film est déjà enregistré, rien ne se perd)
        const msg = i18n('🎬 « {title} » : {n} scènes, rangé dans le Studio d’animation.', {title, n: String(scenes.length)});
        await ext.openAnimStudio({id, onClose: () => { if (A().undoToast) A().undoToast(msg, {undo: () => T.post('delete_anim_project', {id}).catch(() => {})}); else T.toast(msg, 'success'); }});
        return {id, scenes};
    }
    /** la petite fenêtre : la personne (décédée par défaut), le temps par étape, la carte → le film ouvert dans le Studio */
    async function filmDialog(T, pid = 0) {
        if (ro()) return T.toast(i18n('En mode consultation, rien ne s’enregistre.'), 'error');
        const tr = await T.tree(), st = T.start(tr), p0 = tr.byId.get(Number(pid));
        const def = p0 && !p0.living ? p0.id : (T.ancestors(tr, st?.id || 0, 4).map(a => tr.byId.get(a.id)).find(a => a && !a.living && a.by) || tr.people.find(x => !x.living && x.by))?.id || null;
        ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n('🎬 Le petit film de l’ancêtre'), submitLabel: i18n('🎬 Créer et ouvrir dans le Studio'),
            body: `<div class="form-grid h-tr-c2-film"><p class="span-2 muted">${i18n('Un film fait tout seul avec les étapes de sa vie (dates, lieux, âge), son portrait, ses photos et la carte de ses lieux. Tout se retouche ensuite dans le Studio d’animation (musique, voix, textes, export vidéo).')}</p>
                <div class="span-2"><span class="pk-lab">${i18n('La personne')}</span>${T.personField('film_who', def)}</div>
                <label>${i18n('Secondes par étape')}<input type="number" name="sec" min="2" max="20" value="5"></label><label class="checkbox-line"><input type="checkbox" name="map" checked> ${i18n('La carte de ses lieux')}</label>
                <label class="checkbox-line span-2"><input type="checkbox" name="living"> ${i18n('Accepter une personne vivante (le film reste sur cet ordinateur)')}</label></div>`,
            onSubmit: async form => { const p = tr.byId.get(Number(form.elements.film_who.value)); if (!p) return T.fail(form.elements.film_who, i18n('Choisis la personne.'));
                if (p.living && !form.elements.living.checked) return T.fail(form.elements.film_who, i18n('C’est une personne vivante : le film est prévu pour les ancêtres disparus. Coche la case plus bas si tu veux quand même.'));
                try { await makeFilm(T, p.id, {sec: Math.max(2, Math.min(20, Number(form.elements.sec.value) || 5)), map: form.elements.map.checked}); } catch (e) { T.toast(e.message, 'error'); return false; } }});
    }
    ext.tresorLifeFilm = {filmScenes, makeFilm, dialog: filmDialog};
})();
