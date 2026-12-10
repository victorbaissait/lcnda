/* LCNDA — 📊 Diagrammes : ⚙️ Personnaliser → « 🔤 Textes autour du dessin » (section en plus, ext.diagramPersoExtra).
 *  La légende des couleurs, la légende des groupes (« ■ Départements de France ■ Provinces de Belgique », carte en grille),
 *  la note (« Un carré par zone… ») et la source (« Source : ta généalogie… ») se règlent chacune : afficher / masquer, texte
 *  (note et source), taille, couleur, police (la liste commune, app-fonts.js), graisse, alignement, taille des carrés de couleur ;
 *  et ensemble : leur place (sous le dessin, au-dessus, à gauche, à droite) et l'espacement.
 *  Gardé dans spec.o.tx (la source : spec.o.source) et dessiné par le rendu commun (heritage-diagrams-render.js : footOf, footSvg) :
 *  donc le même dans l'aperçu, l'export (SVG, PNG, PDF), l'impression, et repris par le Studio d'animation (qui peut le changer par scène).
 *  Les noms et couleurs des groupes se changent dans l'éditeur de la grille (« ✏️ Ma propre grille »).
 *  Essai : tests/test-diagram-textes.js
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = () => ext.diagramRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const kiosk = () => document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const EL = [['title', '🔠', 'Le titre'], ['sub', '🔡', 'Le sous-titre'], ['leg', '🎨', 'La légende des couleurs'], ['grp', '🟦', 'La légende des groupes'], ['note', '📝', 'La note'], ['src', '📚', 'La source']];
    const POS = [['below', 'Sous le dessin'], ['above', 'Au-dessus du dessin'], ['left', 'À gauche du dessin'], ['right', 'À droite du dessin']];
    const WEIGHTS = [['', 'Comme au départ'], ['400', 'Normale'], ['600', 'Demi-grasse'], ['700', 'Grasse'], ['800', 'Très grasse']];
    const ALIGNS = [['', 'À gauche'], ['center', 'Centré'], ['right', 'À droite']];
    // 🔠 le titre : centré au départ (o.titleAlign) ; le sous-titre suit le titre, sauf choix à lui (o.tx.sub.align)
    const ALIGNS_T = [['', 'Centré'], ['left', 'À gauche'], ['right', 'À droite']], ALIGNS_S = [['', 'Comme le titre'], ['center', 'Centré'], ['left', 'À gauche'], ['right', 'À droite']];
    const HEAD = new Set(['title', 'sub']);
    const tx = s => (s.o?.tx && typeof s.o.tx === 'object' && !Array.isArray(s.o.tx) ? s.o.tx : {});
    const cfg = (s, k) => { const c = tx(s)[k]; return c && typeof c === 'object' ? c : {}; };
    const preview = () => document.querySelector('.h-dg-dlg [data-dg-preview] svg') || document.querySelector('[data-dg-preview] svg');
    /** le texte de départ d'un élément (dans l'aperçu) : l'indication du champ « Texte » */
    const shown = cls => { const g = preview()?.querySelector(`.${cls}`); return g ? [...g.querySelectorAll('text')].map(t => t.textContent).join(' ') : ''; };
    const fmtK = v => `× ${Number(v).toLocaleString(document.documentElement.lang || 'fr', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    function has(s, k) {
        if (k === 'leg') return !R()?.KINDS?.[s.kind]?.noLegend;
        if (k === 'grp') return !!cfg(s, 'grp') && (Object.keys(cfg(s, 'grp')).length > 0 || !!preview()?.querySelector('.dg-grpkey, .cq3-grpkey'));
        return true;
    }
    function block(s, [k, ic, label]) {
        const c = cfg(s, k), on = !c.hide && !(k === 'leg' && s.o?.legend === 'none'), mod = Object.keys(c).length > 0 || (k === 'src' && !!s.o?.source) || (k === 'title' && !!s.o?.titleAlign);
        const id = p => `dgtx-${k}-${p}`, range = (p, min, max, st, v) => `<span class="dgtx-rg"><input id="${id(p)}" type="range" min="${min}" max="${max}" step="${st}" value="${v}" data-dgtx="${k}" data-p="${p}"><output>${esc(fmtK(v))}</output></span>`;
        const text = k === 'note' ? c.text || '' : k === 'src' ? s.o?.source || '' : k === 'title' ? s.o?.title || '' : k === 'sub' ? s.o?.subtitle || '' : null, ph = k === 'note' ? shown('dg-fnote:not(.dg-fwarn)') : k === 'src' ? shown('dg-src') : '';
        const aligns = k === 'title' ? ALIGNS_T : k === 'sub' ? ALIGNS_S : ALIGNS, alignV = k === 'title' ? s.o?.titleAlign || '' : c.align || '';
        return `<div class="dgtx-el${on ? '' : ' is-hid'}" data-dgtx-el="${k}"><div class="dgtx-h"><b>${ic} ${esc(i18n(label))}</b>${mod ? `<button type="button" class="link-button" data-dgtx-reset="${k}">${esc(i18n('↺ Remettre comme au départ'))}</button>` : ''}</div>
            ${HEAD.has(k) ? '' : `<label class="ui-toggle"><input type="checkbox" data-dgtx="${k}" data-p="hide" ${on ? 'checked' : ''}><i></i>${esc(i18n('Afficher'))}</label>`}
            ${text !== null ? `<label class="h-dgp-row" for="${id('text')}"><span>${esc(i18n('Texte'))}</span><input id="${id('text')}" type="text" maxlength="${HEAD.has(k) ? 200 : 400}" data-dgtx="${k}" data-p="text" value="${esc(text)}" placeholder="${esc(ph || (k === 'note' ? i18n('Une note sous le dessin') : k === 'title' ? i18n('Le titre du diagramme') : k === 'sub' ? i18n('Une ligne sous le titre') : i18n('Source')))}"></label>` : ''}
            <label class="h-dgp-row" for="${id('size')}"><span>${esc(i18n('Taille'))}</span>${range('size', .5, 3, .05, Number(c.size) || 1)}</label>
            <label class="h-dgp-row" for="${id('color')}"><span>${esc(i18n('Couleur'))}</span><span class="dgtx-col"><input id="${id('color')}" type="color" data-dgtx="${k}" data-p="color" value="${esc(/^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : k === 'grp' ? '#333333' : k === 'leg' || HEAD.has(k) ? '#1d1d1f' : '#555555')}">${c.color ? `<button type="button" class="link-button" data-dgtx-unset="${k}" data-p="color">↺</button>` : `<small class="muted">${esc(i18n('comme au départ'))}</small>`}</span></label>
            <label class="h-dgp-row" for="${id('font')}"><span>${esc(i18n('Police'))}</span><select id="${id('font')}" data-dgtx="${k}" data-p="font">${window.LCNDA_FONTS?.options(c.font || '', {first: i18n('Comme le diagramme')}) || ''}</select></label>
            <label class="h-dgp-row" for="${id('weight')}"><span>${esc(i18n('Graisse'))}</span><select id="${id('weight')}" data-dgtx="${k}" data-p="weight">${WEIGHTS.map(([v, l]) => `<option value="${v}"${String(c.weight || '') === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            ${k !== 'leg' ? `<label class="h-dgp-row" for="${id('align')}"><span>${esc(i18n('Alignement'))}</span><select id="${id('align')}" data-dgtx="${k}" data-p="align">${aligns.map(([v, l]) => `<option value="${v}"${String(alignV) === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>` : ''}
            ${k === 'leg' || k === 'grp' ? `<label class="h-dgp-row" for="${id('sw')}"><span>${esc(i18n('Taille des carrés de couleur'))}</span>${range('sw', .5, 3, .05, Number(c.sw) || 1)}</label>` : ''}</div>`;
    }
    function html(s) {
        const T0 = tx(s), gap = Number.isFinite(Number(T0.gap)) && T0.gap !== '' && T0.gap != null ? Number(T0.gap) : 1, ro = kiosk();
        return `<div class="dgtx" data-dgtx-pane${ro ? ' inert' : ''}>
            <label class="h-dgp-row" for="dgtx-pos"><span>${esc(i18n('Place des groupes, de la note et de la source'))}</span><select id="dgtx-pos" data-dgtx="_" data-p="pos">${POS.map(([v, l]) => `<option value="${v}"${(T0.pos || 'below') === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="h-dgp-row" for="dgtx-gap"><span>${esc(i18n('Espacement'))}</span><span class="dgtx-rg"><input id="dgtx-gap" type="range" min="0" max="3" step=".1" value="${gap}" data-dgtx="_" data-p="gap"><output>${esc(fmtK(gap))}</output></span></label>
            ${EL.filter(e => has(s, e[0])).map(e => block(s, e)).join('')}
            ${Object.keys(T0).length || s.o?.source || s.o?.titleAlign ? `<button type="button" class="button small secondary" data-dgtx-resetall title="${esc(i18n('Tout remettre comme au départ'))}">${esc(i18n('↺ Remettre comme au départ'))}</button>` : ''}</div>`;
    }
    /** un réglage : o.tx[k][p] (la source : o.source) ; une valeur « comme au départ » s'efface */
    function setv(s, k, p, v) {
        s.o = s.o || {}; const T0 = {...tx(s)};
        if (k === '_') { if ((p === 'pos' && (v === 'below' || !v)) || (p === 'gap' && Number(v) === 1)) delete T0[p]; else T0[p] = p === 'gap' ? clamp(Number(v) || 0, 0, 4) : v; }
        else if (k === 'src' && p === 'text') { const t = String(v || '').trim().slice(0, 400); if (t) s.o.source = t; else delete s.o.source; return; }
        else if (HEAD.has(k) && p === 'text') { const key = k === 'title' ? 'title' : 'subtitle', t = String(v || '').slice(0, 200); if (t.trim()) s.o[key] = t; else delete s.o[key]; return; }
        else if (k === 'title' && p === 'align') { if (v === 'left' || v === 'right') s.o.titleAlign = v; else delete s.o.titleAlign; return; }
        else if (k === 'leg' && p === 'hide' && !v && s.o.legend === 'none') { delete s.o.legend; const c = {...(T0.leg || {})}; delete c.hide; if (Object.keys(c).length) T0.leg = c; else delete T0.leg; }
        else {
            const c = {...(T0[k] && typeof T0[k] === 'object' ? T0[k] : {})};
            const dflt = v === '' || v == null || v === false || ((p === 'size' || p === 'sw') && Number(v) === 1);
            if (dflt) delete c[p]; else c[p] = p === 'size' || p === 'sw' ? clamp(Number(v), .3, 6) : p === 'weight' ? Number(v) : p === 'text' ? String(v).trim().slice(0, 400) : v;
            if (p === 'text' && !String(v || '').trim()) delete c.text;
            if (Object.keys(c).length) T0[k] = c; else delete T0[k];
        }
        if (Object.keys(T0).length) s.o.tx = T0; else delete s.o.tx;
    }
    function bind(el, api, sig) {
        const val = t => (t.type === 'checkbox' ? (t.dataset.p === 'hide' ? !t.checked : t.checked) : t.value);
        el.addEventListener('input', e => {
            const t = e.target; if (!t.closest?.('[data-dgtx-pane]') || !t.dataset.dgtx || t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'text') return;
            setv(api.spec(), t.dataset.dgtx, t.dataset.p, val(t)); const o = t.parentElement?.querySelector('output'); if (o) o.textContent = fmtK(t.value);
            api.changed(false);
        }, sig);
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-dgtx-pane]') || !t.dataset.dgtx) return;
            setv(api.spec(), t.dataset.dgtx, t.dataset.p, val(t));
            api.changed(t.type !== 'range' && t.type !== 'color');
        }, sig);
        el.addEventListener('click', e => {
            const b = e.target.closest?.('[data-dgtx-pane] button'); if (!b) return;
            const s = api.spec(); s.o = s.o || {};
            if (b.dataset.dgtxUnset) { setv(s, b.dataset.dgtxUnset, b.dataset.p, ''); return api.changed(); }
            if (b.dataset.dgtxReset) { const k = b.dataset.dgtxReset, T0 = {...tx(s)}; delete T0[k]; if (Object.keys(T0).length) s.o.tx = T0; else delete s.o.tx; if (k === 'src') delete s.o.source; if (k === 'title') delete s.o.titleAlign; return api.changed(); }
            if (b.hasAttribute('data-dgtx-resetall')) { delete s.o.tx; delete s.o.source; delete s.o.titleAlign; return api.changed(); } // le texte du titre et du sous-titre reste
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'dgtx', title: `🔤 ${i18n('Textes autour du dessin')}`,
        hint: i18n('Le titre, le sous-titre, la légende, la légende des groupes, la note et la source : chacun a son texte, sa taille, sa couleur, sa police, son alignement. Gardé avec le diagramme (export, impression, Studio d’animation).'),
        html, bind,
    });
    ext.diagramTextes = {html, setv, EL, POS};
})();
