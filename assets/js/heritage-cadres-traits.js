/* LCNDA — ✏️ Mes traits (🖌 Cadres) : dessiner un trait de cadre à soi, « Vierge » ou « À partir de… » un trait existant.
 * Un trait = une tuile SVG carrée découpée en 9 comme border-image : les 4 coins (« tranche » de côté) et les 4 bandes entre eux, répétées.
 * Ouvert par le bouton « ✏️ Créer mon trait » du groupe « Mes traits » (sélecteur « Style du trait » de heritage-cadres.js).
 * La fenêtre : en haut « Vierge » / « À partir de… » / « ⤒ Importer un fichier… », puis la liste de mes traits (renommer, ⧉ Dupliquer,
 * ⤓ Exporter, 🗑 Supprimer, ✏️ Modifier, Utiliser) avec « ↶ Annuler » (pas de confirmation) ; l'éditeur : une grille, les outils
 * Rectangle / Cercle / Ligne / Tracé, Rempli ou contour, l'épaisseur, la symétrie (aucune, « Miroir aux 4 coins », « Tourner sur les
 * 4 côtés »), la taille de la tuile et la tranche, ↶ Annuler, 🗑 Tout effacer, l'aperçu en direct sur un cadre exemple.
 * Les dessins sont en currentColor (la couleur choisie dans le panneau du cadre) ; enregistrés par ext.cadres.traits.write (le SVG
 * repassé par la liste blanche, 8 Ko au plus ; même règle côté serveur : lib/cadres.php, cadre_traits_clean).
 * API : window.LCNDA_EXT.cadresTraits = {open({color, from, onUse(id), onClose()}), close()}. Essai : tests/test-cadres-traits.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const C = () => ext.cadres;
    const TR = () => ext.cadres.traits;
    const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 20);
    const TOOLS = [['rect', '▭', 'Rectangle'], ['circle', '◯', 'Cercle'], ['line', '╱', 'Ligne'], ['path', '✎', 'Tracé']];
    const SYM = [['', 'Aucune'], ['mirror', 'Miroir aux 4 coins'], ['rotate', 'Tourner sur les 4 côtés']];
    const SIZES = [24, 36, 48, 60, 72];
    const num = x => String(Math.round(x * 100) / 100);
    let dlg = null;

    /** le dedans d'un SVG assaini (sans sa balise <svg …> de tête) */
    const inner = svg => String(svg || '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const wrap = (S, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${body}</svg>`;
    /** une forme avec sa symétrie */
    function withSym(shape, sym, S) {
        if (sym === 'mirror') return `<g>${shape}<g transform="matrix(-1 0 0 1 ${S} 0)">${shape}</g><g transform="matrix(1 0 0 -1 0 ${S})">${shape}</g><g transform="matrix(-1 0 0 -1 ${S} ${S})">${shape}</g></g>`;
        if (sym === 'rotate') { const h = num(S / 2); return `<g>${shape}${[90, 180, 270].map(r => `<g transform="rotate(${r} ${h} ${h})">${shape}</g>`).join('')}</g>`; }
        return shape;
    }
    function download(name, text) {
        try {
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = name;
            document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        } catch (e) { console.error(e); }
    }
    const fileName = nom => `trait-${String(nom || 'trait').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'trait'}.json`;
    /** un fichier importé (un trait exporté, ou un .svg) → un trait validé, avec un nouvel id ; null si refusé */
    function fromFile(text, name) {
        const t = String(text || '').trim();
        if (t.startsWith('{') || t.startsWith('[')) {
            let o = null; try { o = JSON.parse(t); } catch (_) { return null; }
            if (Array.isArray(o)) o = o[0];
            if (!o || typeof o !== 'object') return null;
            return TR().clean({id: uid(), nom: o.nom ?? o.name ?? '', svg: o.svg, tranche: o.tranche});
        }
        if (t.includes('<svg')) return TR().clean({id: uid(), nom: String(name || '').replace(/\.[a-z0-9]+$/i, ''), svg: t});
        return null;
    }

    function open(o = {}) {
        if (dlg) dlg.close();
        const color = o.color || '#080808';
        const el = document.createElement('dialog');
        el.className = 'modal cadre-tr-dlg';
        el.setAttribute('aria-labelledby', 'cadre-tr-title');
        el.setAttribute('data-ui-off', '1');
        document.body.appendChild(el);
        let view = 'home', ed = null, msg = '';
        const hist = []; // ↶ Annuler de la liste (renommer, dupliquer, supprimer, importer)
        const listChange = (next, text) => { hist.push(TR().read()); TR().write(next); msg = text || ''; draw(); };
        const pv = (t, w = 6) => `border:${w}px solid;border-image:${C().traits.css(t, color)}`;
        const fromOptions = () => {
            const D = C().DRAWN, mine = TR().read();
            return `<option value="">${esc(T('— un trait —'))}</option>${C().DRAWN_GROUPS.map(g => `<optgroup label="${esc(T(g.label))}">${D.filter(d => d.group === g.k).map(d => `<option value="${esc(d.k)}"${o.from === d.k ? ' selected' : ''}>${esc(T(d.label))}</option>`).join('')}</optgroup>`).join('')}${mine.length ? `<optgroup label="${esc(T('Mes traits'))}">${mine.map(t => `<option value="perso:${esc(t.id)}"${o.from === 'perso:' + t.id ? ' selected' : ''}>${esc(t.nom)}</option>`).join('')}</optgroup>` : ''}`;
        };
        function home() {
            const list = TR().read();
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Cadre'))}</span><h2 id="cadre-tr-title">✏️ ${esc(T('Mes traits'))}</h2></div><button type="button" class="icon-button" data-tr-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body cadre-tr-home">
                    <p class="muted">${esc(T('Un trait à toi : une tuile carrée dont les 4 coins restent tels quels et les côtés se répètent tout autour du cadre.'))}</p>
                    <div class="cadre-tr-start">
                        <button type="button" class="button small" data-tr-blank>＋ ${esc(T('Vierge'))}</button>
                        <label class="cadre-tr-from"><span>${esc(T('À partir de…'))}</span><select data-tr-from aria-label="${esc(T('À partir de…'))}">${fromOptions()}</select></label>
                        <button type="button" class="button small secondary" data-tr-fromgo>${esc(T('Partir de ce trait'))}</button>
                        <button type="button" class="button small secondary" data-tr-import>${esc(T('⤒ Importer un fichier…'))}</button>
                        <input type="file" accept=".json,.svg,application/json,image/svg+xml" data-tr-file hidden>
                    </div>
                    ${msg ? `<p class="cadre-tr-msg" role="status">${esc(msg)}</p>` : ''}
                    ${list.length ? `<ul class="cadre-tr-list">${list.map(t => `<li data-tr-row="${esc(t.id)}">
                        <i class="cadre-tr-mini" style="${esc(pv(t))}"></i>
                        <input type="text" value="${esc(t.nom)}" maxlength="60" data-tr-name="${esc(t.id)}" aria-label="${esc(T('Nom du trait'))}">
                        <span class="cadre-tr-acts">
                            ${o.onUse ? `<button type="button" class="button small" data-tr-use="${esc(t.id)}">${esc(T('Utiliser'))}</button>` : ''}
                            <button type="button" class="button small secondary" data-tr-edit="${esc(t.id)}">✏️ ${esc(T('Modifier'))}</button>
                            <button type="button" class="icon-button small" data-tr-dup="${esc(t.id)}" title="${esc(T('⧉ Dupliquer'))}" aria-label="${esc(T('⧉ Dupliquer'))}">⧉</button>
                            <button type="button" class="icon-button small" data-tr-export="${esc(t.id)}" title="${esc(T('⤓ Exporter en fichier'))}" aria-label="${esc(T('⤓ Exporter en fichier'))}">⤓</button>
                            <button type="button" class="icon-button small" data-tr-del="${esc(t.id)}" title="${esc(T('🗑 Supprimer'))}" aria-label="${esc(T('🗑 Supprimer'))}">🗑</button>
                        </span></li>`).join('')}</ul>` : `<p class="muted cadre-tr-empty">${esc(T('Tu n’as pas encore de trait à toi.'))}</p>`}
                </div>
                <div class="modal-actions"><button type="button" class="button small secondary" data-tr-undo ${hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><span class="spacer"></span><button type="button" class="button small" data-tr-x>${esc(T('Fermer'))}</button></div>`;
        }
        /* ── l'éditeur ── */
        function startEdit(t, from) {
            const S0 = t ? TR().size(t.svg)[0] : 36;
            ed = {id: t?.id || null, nom: t?.nom || (from ? T('{nm} (à moi)', {nm: from}) : T('Mon trait')), S: S0 || 36, tranche: t?.tranche || 12, fond: t ? inner(t.svg) : '', shapes: [],
                tool: 'rect', fill: true, sw: 2, sym: '', hist: [], draft: ''};
            view = 'edit'; msg = ''; draw();
        }
        const edSvg = () => wrap(ed.S, ed.fond + ed.shapes.join(''));
        const edTrait = () => TR().clean({id: ed.id || 'x', nom: ed.nom, svg: edSvg(), tranche: ed.tranche});
        function grid() {
            const S = ed.S, step = S > 48 ? 2 : 1, out = [];
            for (let i = step; i < S; i += step) out.push(`<line x1="${i}" y1="0" x2="${i}" y2="${S}"/><line x1="0" y1="${i}" x2="${S}" y2="${i}"/>`);
            const a = ed.tranche, b = S - ed.tranche;
            return `<g class="cadre-tr-grid">${out.join('')}</g><g class="cadre-tr-guide"><line x1="${a}" y1="0" x2="${a}" y2="${S}"/><line x1="${b}" y1="0" x2="${b}" y2="${S}"/><line x1="0" y1="${a}" x2="${S}" y2="${a}"/><line x1="0" y1="${b}" x2="${S}" y2="${b}"/></g>`;
        }
        function edit() {
            const t = edTrait(), size = new Blob([edSvg()]).size, S = ed.S;
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Mes traits'))}</span><h2 id="cadre-tr-title">✏️ ${esc(ed.id ? T('Modifier « {nm} »', {nm: ed.nom}) : T('Nouveau trait'))}</h2></div><button type="button" class="icon-button" data-tr-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body cadre-tr-ed">
                    <div class="cadre-tr-canvas">
                        <svg viewBox="0 0 ${S} ${S}" data-tr-canvas role="img" aria-label="${esc(T('La tuile du trait : dessine dedans'))}" style="color:${esc(color)}">${grid()}<g data-tr-art>${ed.fond}${ed.shapes.join('')}</g><g data-tr-draft>${ed.draft}</g></svg>
                        <small class="muted">${esc(T('Les lignes bleues : les coins (gardés tels quels) et les côtés (répétés).'))}</small>
                    </div>
                    <div class="cadre-tr-side">
                        <label class="cadre-tr-f"><span>${esc(T('Nom du trait'))}</span><input type="text" maxlength="60" value="${esc(ed.nom)}" data-tr-nom></label>
                        <div class="cadre-tr-tools" role="group" aria-label="${esc(T('Outil'))}">${TOOLS.map(([k, ic, l]) => `<button type="button" class="button small secondary" data-tr-tool="${k}" aria-pressed="${ed.tool === k}" title="${esc(T(l))}"><span aria-hidden="true">${ic}</span> ${esc(T(l))}</button>`).join('')}</div>
                        <div class="cadre-tr-row">
                            <label><input type="checkbox" data-tr-fill ${ed.fill ? 'checked' : ''} ${ed.tool === 'line' || ed.tool === 'path' ? 'disabled' : ''}> ${esc(T('Rempli'))}</label>
                            <label class="cadre-tr-f is-num"><span>${esc(T('Épaisseur'))}</span><input type="number" min="0.5" max="8" step="0.5" value="${ed.sw}" data-tr-sw></label>
                        </div>
                        <label class="cadre-tr-f"><span>${esc(T('Symétrie'))}</span><select data-tr-sym>${SYM.map(([k, l]) => `<option value="${k}"${ed.sym === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                        <div class="cadre-tr-row">
                            <label class="cadre-tr-f is-num"><span>${esc(T('Taille de la tuile'))}</span><select data-tr-size>${[...new Set([...SIZES, S])].sort((a, b) => a - b).map(v => `<option value="${v}"${v === S ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
                            <label class="cadre-tr-f is-num"><span>${esc(T('Coins (tranche)'))}</span><input type="number" min="1" max="${Math.floor(S / 2)}" step="1" value="${ed.tranche}" data-tr-tranche></label>
                        </div>
                        <div class="cadre-tr-row"><button type="button" class="button small secondary" data-tr-eundo ${ed.hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><button type="button" class="button small secondary" data-tr-clear ${ed.fond || ed.shapes.length ? '' : 'disabled'}>${esc(T('🗑 Tout effacer'))}</button></div>
                        <div class="cadre-tr-pvwrap"><div class="cadre-tr-pv" data-tr-pv style="${t ? esc(pv(t, 10)) : ''}">${esc(T('Aperçu'))}</div></div>
                        <small class="muted" data-tr-kb>${esc(T('{n} Ko sur 8', {n: String(Math.round(size / 102.4) / 10).replace('.', ',')}))}</small>
                    </div>
                </div>
                ${msg ? `<p class="cadre-tr-msg is-err" role="alert">${esc(msg)}</p>` : ''}
                <div class="modal-actions"><button type="button" class="button small secondary" data-tr-back>${esc(T('← Mes traits'))}</button><span class="spacer"></span><button type="button" class="button small secondary" data-tr-save>${esc(T('💾 Enregistrer'))}</button>${o.onUse ? `<button type="button" class="button small" data-tr-saveuse>${esc(T('Enregistrer et utiliser'))}</button>` : ''}</div>`;
        }
        function draw() {
            const focus = document.activeElement && el.contains(document.activeElement) ? [...el.querySelectorAll('button, input, select')].indexOf(document.activeElement) : -1;
            el.innerHTML = view === 'edit' ? edit() : home();
            if (focus >= 0) { const f = el.querySelectorAll('button, input, select')[focus]; try { f?.focus({preventScroll: true}); } catch (_) {} }
        }
        /** l'aperçu et le poids, sans tout redessiner (pendant un tracé, en tapant le nom) */
        function refresh() {
            const art = el.querySelector('[data-tr-art]'); if (art) art.innerHTML = ed.fond + ed.shapes.join('');
            const dr = el.querySelector('[data-tr-draft]'); if (dr) dr.innerHTML = ed.draft;
            const t = edTrait(), p = el.querySelector('[data-tr-pv]'); if (p) p.setAttribute('style', t ? pv(t, 10) : '');
            const kb = el.querySelector('[data-tr-kb]'); if (kb) kb.textContent = T('{n} Ko sur 8', {n: String(Math.round(new Blob([edSvg()]).size / 102.4) / 10).replace('.', ',')});
        }
        const push = () => ed.hist.push({fond: ed.fond, shapes: [...ed.shapes]});
        function save(use) {
            const id = ed.id || uid();
            const t = TR().clean({id, nom: ed.nom, svg: edSvg(), tranche: ed.tranche});
            if (!t) { msg = new Blob([edSvg()]).size > TR().MAX ? T('Le dessin est trop grand (8 Ko au plus) : retire quelques formes.') : T('Ce dessin ne peut pas être gardé.'); draw(); return; }
            const list = TR().read(), i = list.findIndex(x => x.id === id);
            hist.push(list);
            if (i >= 0) list[i] = t; else list.push(t);
            TR().write(list);
            if (use && o.onUse) { try { o.onUse(id); } catch (e) { console.error(e); } el.close(); return; }
            view = 'home'; ed = null; msg = T('Trait « {nm} » enregistré.', {nm: t.nom}); draw();
        }
        /* ── le dessin à la souris (ou au doigt) ── */
        let drag = null;
        const pt = (e, step) => {
            const sv = el.querySelector('[data-tr-canvas]'), r = sv.getBoundingClientRect(), S = ed.S;
            const x = (e.clientX - r.left) / r.width * S, y = (e.clientY - r.top) / r.height * S, q = v => Math.max(0, Math.min(S, Math.round(v / step) * step));
            return [q(x), q(y)];
        };
        const paint = () => (ed.fill && (ed.tool === 'rect' || ed.tool === 'circle') ? 'fill="currentColor"' : `fill="none" stroke="currentColor" stroke-width="${num(ed.sw)}"`);
        function shapeOf(a, b, pts) {
            if (ed.tool === 'rect') { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]); return w && h ? `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" ${paint()}/>` : ''; }
            if (ed.tool === 'circle') { const r = Math.hypot(a[0] - b[0], a[1] - b[1]); return r ? `<circle cx="${num(a[0])}" cy="${num(a[1])}" r="${num(r)}" ${paint()}/>` : ''; }
            if (ed.tool === 'line') return a[0] === b[0] && a[1] === b[1] ? '' : `<line x1="${num(a[0])}" y1="${num(a[1])}" x2="${num(b[0])}" y2="${num(b[1])}" stroke="currentColor" stroke-width="${num(ed.sw)}" stroke-linecap="round"/>`;
            return pts.length > 1 ? `<polyline points="${pts.map(p => p.map(num).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="${num(ed.sw)}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
        }
        el.addEventListener('pointerdown', e => {
            if (view !== 'edit' || !e.target.closest?.('[data-tr-canvas]') || e.button > 0) return;
            e.preventDefault();
            const step = ed.tool === 'path' ? 0.5 : 1, a = pt(e, step);
            drag = {a, b: a, pts: [a], step, id: e.pointerId};
            try { e.target.closest('[data-tr-canvas]').setPointerCapture(e.pointerId); } catch (_) {}
        });
        el.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            const b = pt(e, drag.step); drag.b = b;
            const last = drag.pts[drag.pts.length - 1]; if (ed.tool === 'path' && (last[0] !== b[0] || last[1] !== b[1]) && drag.pts.length < 200) drag.pts.push(b);
            ed.draft = withSym(shapeOf(drag.a, b, drag.pts), ed.sym, ed.S); refresh();
        });
        const end = e => {
            if (!drag || e.pointerId !== drag.id) return;
            const sh = shapeOf(drag.a, drag.b, drag.pts); drag = null; ed.draft = '';
            if (sh) { push(); ed.shapes.push(withSym(sh, ed.sym, ed.S)); draw(); } else refresh();
        };
        el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
        /* ── les boutons ── */
        el.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
            const d = b.dataset;
            if ('trX' in d) { el.close(); return; }
            if ('trBlank' in d) { startEdit(null); return; }
            if ('trFromgo' in d) {
                const k = el.querySelector('[data-tr-from]')?.value; if (!k) { msg = T('Choisis d’abord un trait dans la liste.'); draw(); return; }
                const svg = TR().tile(k), base = TR().isPerso(k) ? TR().get(k) : null, lab = base ? base.nom : T((C().DRAWN.find(x => x.k === k) || {}).label || '');
                if (!svg) return;
                startEdit(null, lab); ed.S = TR().size(svg)[0]; ed.fond = inner(svg); ed.tranche = base ? base.tranche : 12; draw(); return;
            }
            if ('trImport' in d) { el.querySelector('[data-tr-file]')?.click(); return; }
            if ('trUndo' in d) { if (!hist.length) return; TR().write(hist.pop()); msg = T('Annulé.'); draw(); return; }
            if (d.trUse) { try { o.onUse?.(d.trUse); } catch (err) { console.error(err); } el.close(); return; }
            if (d.trEdit) { const t = TR().get(d.trEdit); if (t) startEdit(t); return; }
            if (d.trDup) { const list = TR().read(), t = list.find(x => x.id === d.trDup); if (!t) return; const c = {...t, id: uid(), nom: T('{nm} (copie)', {nm: t.nom})}; list.splice(list.indexOf(t) + 1, 0, c); listChange(list, T('Trait « {nm} » dupliqué.', {nm: t.nom})); return; }
            if (d.trDel) { const list = TR().read(), t = list.find(x => x.id === d.trDel); if (!t) return; listChange(list.filter(x => x !== t), T('Trait « {nm} » supprimé. « ↶ Annuler » le remet.', {nm: t.nom})); return; }
            if (d.trExport) { const t = TR().get(d.trExport); if (t) download(fileName(t.nom), JSON.stringify({format: 'lcnda-cadre-trait', v: 1, nom: t.nom, svg: t.svg, tranche: t.tranche}, null, 1)); return; }
            if (d.trTool) { ed.tool = d.trTool; draw(); return; }
            if ('trEundo' in d) { const h = ed.hist.pop(); if (h) { ed.fond = h.fond; ed.shapes = h.shapes; } draw(); return; }
            if ('trClear' in d) { push(); ed.fond = ''; ed.shapes = []; draw(); return; }
            if ('trBack' in d) { view = 'home'; ed = null; msg = ''; draw(); return; }
            if ('trSave' in d) { save(false); return; }
            if ('trSaveuse' in d) { save(true); }
        });
        el.addEventListener('change', async e => {
            const x = e.target, d = x.dataset || {};
            if (d.trName) { const list = TR().read(), t = list.find(y => y.id === d.trName), v = x.value.trim(); if (!t || !v || v === t.nom) return; const before = t.nom; t.nom = v; listChange(list, T('Trait « {a} » renommé « {b} ».', {a: before, b: TR().clean(t)?.nom || v})); return; }
            if ('trFile' in d) {
                const f = x.files?.[0]; if (!f) return;
                if (f.size > TR().MAX * 4) { msg = T('Ce fichier est trop gros pour un trait.'); draw(); return; }
                const t = fromFile(await f.text(), f.name);
                if (!t) { msg = T('Ce fichier n’est pas un trait (ou son dessin a été refusé).'); draw(); return; }
                const list = TR().read(); if (list.length >= 40) { msg = T('40 traits au plus : supprime-en un d’abord.'); draw(); return; }
                listChange([...list, t], T('Trait « {nm} » importé.', {nm: t.nom})); return;
            }
            if (!ed) return;
            if ('trFill' in d) { ed.fill = x.checked; return; }
            if ('trSw' in d) { const v = Math.round(Number(x.value) * 2) / 2; ed.sw = Number.isFinite(v) ? Math.max(0.5, Math.min(8, v)) : 2; x.value = ed.sw; return; }
            if ('trSym' in d) { ed.sym = x.value; return; }
            if ('trSize' in d) { const v = Number(x.value); if (SIZES.includes(v) || v === ed.S) { ed.S = v; ed.tranche = Math.min(ed.tranche, Math.floor(v / 2)); draw(); } return; }
            if ('trTranche' in d) { const v = Math.round(Number(x.value)); ed.tranche = Number.isFinite(v) ? Math.max(1, Math.min(Math.floor(ed.S / 2), v)) : 12; draw(); }
        });
        el.addEventListener('input', e => { if (ed && e.target.matches('[data-tr-nom]')) { ed.nom = e.target.value; refresh(); } });
        el.addEventListener('keydown', e => {
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches('input[type=text], input[type=number]')) {
                e.preventDefault(); el.querySelector(view === 'edit' ? '[data-tr-eundo]' : '[data-tr-undo]')?.click();
            }
        });
        el.addEventListener('close', () => { el.remove(); if (dlg === el) dlg = null; try { o.onClose?.(); } catch (e) { console.error(e); } });
        dlg = el;
        draw();
        el.showModal();
        return {el, close: () => el.close()};
    }
    ext.cadresTraits = {open, close: () => dlg?.close(), fromFile};
})();
