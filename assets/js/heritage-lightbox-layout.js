/* LCNDA — 🖼️ La visionneuse d'images réglable (Réglages → « Visionneuse d'images ») :
 *  - la colonne de droite est rangée en rubriques (rattaché à, intitulé, date, calendrier, correspondance, cote, note,
 *    transcription, étiquettes, personnes identifiées…) : on choisit leur ordre et celles qu'on montre ;
 *  - « Calendrier de cette date » (visionneuse, événements, médias) : on choisit les calendriers proposés et leur ordre.
 * Réglages : genealogie-lightbox-sections et genealogie-calendar-choices (gardés avec les autres réglages).
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s); // 🌐 docs/I18N.md
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast(...a);
    const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch (_) { return d; } };
    const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

    // rubriques : [clé, nom, ce qui ouvre la rubrique dans la colonne]
    const SECTIONS = [
        ['attach', 'Rattaché à', '.lightbox-attachment-block'], ['person_photo', 'Photo de la personne', 'label.lightbox-checkbox:has(#lightbox-person-photo)'],
        ['title', 'Intitulé du média', 'label[for="lightbox-title"]'], ['date', 'Date du média', 'label[for="lightbox-date"]'], ['calendar', 'Calendrier de cette date', 'label[for="lightbox-date-calendar"]'],
        ['correspondence', 'Correspondance (lettres, cartes)', '.lightbox-correspondence-fields'], ['nature', 'Nature du média', 'label[for="lightbox-media-subject-type"]'],
        ['docref', 'Cote, registre, lien, pages', 'label[for="lightbox-doc-reference"]'], ['note', 'Note sur le média', 'label[for="lightbox-description"]'],
        ['transcription', 'Transcription (OCR, manuscrit, atelier)', 'label[for="lightbox-transcription"]'], ['labels', 'Étiquettes', '.lightbox-labels-block'],
        ['tags', 'Personnes identifiées', '#lightbox-tags-block'], ['signatures', 'Signatures identifiées', '#lightbox-signatures-block'],
        ['actions', 'Boutons (comparer, tourner, retoucher…)', '.lightbox-actions'], ['help', 'Aide des touches', '.keyboard-help'],
    ];
    const SKEY = 'genealogie-lightbox-sections', CKEY = 'genealogie-calendar-choices';
    const ordered = (all, pref) => { const order = (pref?.order || []).filter(k => all.includes(k)); all.forEach((k, i) => { if (!order.includes(k)) { const prev = all.slice(0, i).reverse().find(x => order.includes(x)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); } }); return order; };

    /* ── la colonne de droite : rangée une fois en rubriques, puis ordonnée ── */
    function wrap() {
        const aside = document.querySelector('#lightbox .lightbox-details'); if (!aside || aside.dataset.lbWrapped) return aside;
        aside.dataset.lbWrapped = '1';
        let cur = null;
        [...aside.children].forEach(el => {
            const s = SECTIONS.find(([, , sel]) => { try { return el.matches(sel); } catch (_) { return false; } });
            if (s) { cur = document.createElement('div'); cur.className = 'lb-sec'; cur.dataset.lbSec = s[0]; el.before(cur); }
            if (cur) cur.appendChild(el);
        });
        return aside;
    }
    function applySections() {
        const aside = wrap(); if (!aside) return;
        const pref = read(SKEY, {}), hidden = pref.hidden || [];
        ordered(SECTIONS.map(s => s[0]), pref).forEach(k => { const box = aside.querySelector(`:scope > [data-lb-sec="${k}"]`); if (box) { aside.appendChild(box); box.classList.toggle('lb-sec-off', hidden.includes(k)); } });
    }

    /* ── les calendriers proposés ── */
    function applyCalendars(root = document) {
        const pref = read(CKEY, null); if (!pref) return;
        root.querySelectorAll('select[name="date_calendar"], #lightbox-date-calendar').forEach(sel => {
            const opts = [...sel.options]; if (!opts.length) return;
            const all = opts.map(o => o.value), order = ordered(all, pref), hidden = pref.hidden || [], val = sel.value;
            order.forEach(v => { const o = opts.find(x => x.value === v); o.hidden = hidden.includes(v) && v !== val && v !== 'gregorian'; sel.appendChild(o); });
        });
    }
    document.addEventListener('focusin', e => { if (e.target.matches?.('select[name="date_calendar"], #lightbox-date-calendar')) applyCalendars(e.target.parentElement || document); });
    document.addEventListener('pointerdown', e => { if (e.target.matches?.('select[name="date_calendar"], #lightbox-date-calendar')) applyCalendars(e.target.parentElement || document); }, true);
    const boot = () => { applySections(); applyCalendars(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0)); else setTimeout(boot, 0);

    /* ── Réglages → Visionneuse d'images ── */
    const rows = (items, pref, fixed = []) => { const hidden = pref?.hidden || []; return ordered(items.map(i => i[0]), pref).map(k => { const it = items.find(i => i[0] === k); return `<div class="lb-row" data-k="${esc(k)}"><span class="lb-move"><button type="button" class="icon-button" data-up title="Monter">↑</button><button type="button" class="icon-button" data-down title="Descendre">↓</button></span><b>${esc(it[1])}</b><label class="lb-vis" title="Afficher"><input type="checkbox" ${hidden.includes(k) ? '' : 'checked'} ${fixed.includes(k) ? 'disabled' : ''}></label></div>`; }).join(''); };
    const collect = list => { const r = [...list.querySelectorAll('.lb-row')]; return {order: r.map(x => x.dataset.k), hidden: r.filter(x => !x.querySelector('input').checked).map(x => x.dataset.k)}; };
    /* ⏯ « Lecteur audio / vidéo : avancer et reculer de » (maquette docs/design/look-navigation-bilan.html : venu de Thème et couleurs › Le reste) :
       même réglage qu’avant (genealogie-design.avSkipSeconds, lu par heritage-av.js), gardé tout de suite, avec « ↶ Annuler » */
    const AV_STEPS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300];
    const avSkip = () => { try { const n = Math.round(Number(JSON.parse(localStorage.getItem('genealogie-design') || '{}')?.avSkipSeconds)); return n >= 1 && n <= 3600 ? n : 15; } catch (_) { return 15; } };
    const durTxt = n => (n < 60 ? i18n('{n} s', {n}) : n % 60 ? i18n('{m} min {s}', {m: Math.floor(n / 60), s: String(n % 60).padStart(2, '0')}) : i18n('{m} min', {m: n / 60}));
    const avRo = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    function avSkipHtml() {
        const cur = avSkip(), steps = AV_STEPS.includes(cur) ? AV_STEPS : [...AV_STEPS, cur].sort((a, b) => a - b);
        return `<section class="maintenance-panel lb-av-skip" id="lb-av-skip"><h3>⏯ ${esc(i18n('Lecteur audio / vidéo'))} <span class="lnv-tag is-mov">${esc(i18n('Déplacé ici'))}</span></h3><p class="muted">${esc(i18n('Les boutons « reculer » et « avancer » du lecteur de sons et de vidéos (fiches, médias, montage) sautent de :'))}</p>
            <label>${esc(i18n('Avancer et reculer de'))} <select data-lb-av-skip ${avRo() ? 'disabled' : ''}>${steps.map(n => `<option value="${n}" ${n === cur ? 'selected' : ''}>${esc(durTxt(n))}</option>`).join('')}</select></label></section>`;
    }
    document.addEventListener('change', e => {
        const sel = e.target.closest?.('[data-lb-av-skip]'); if (!sel || avRo()) return;
        const n = Math.round(Number(sel.value)); if (!(n >= 1 && n <= 3600)) return;
        const write = () => { let d = {}; try { d = JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}; } catch (_) {} d.avSkipSeconds = n; localStorage.setItem('genealogie-design', JSON.stringify(d)); };
        const msg = i18n('Le lecteur avance et recule de {d}.', {d: durTxt(n)});
        if (A().undoLocalChange) A().undoLocalChange(msg, ['genealogie-design'], write, () => { const s2 = document.querySelector('[data-lb-av-skip]'); if (s2) s2.value = String(avSkip()); }); else { write(); toast(msg); }
    });
    ext.maintenance = ext.maintenance || {};
    ext.maintenance.viewer_prefs = async token => {
        const S = A().state; if (token !== S.workspaceToken) return;
        const cals = [...(document.querySelector('#lightbox-date-calendar')?.options || [])].map(o => [o.value, o.textContent]);
        const ws = document.getElementById('workspace');
        ws.innerHTML = `<section class="page"><header class="page-header"><div><span class="eyebrow">RÉGLAGES</span><h2>🖼️ ${esc(i18n('Visionneuse et lecteur'))}</h2><p>${esc(i18n('Ce qu’on voit à droite quand on ouvre une image, dans quel ordre, les calendriers proposés pour une date, et le lecteur de sons et de vidéos.'))}</p></div>
            <div class="page-actions"><button type="button" class="button small secondary" data-lb-export title="Un fichier .json, à garder ou à passer à un autre ordinateur">⤓ Exporter ce réglage</button><button type="button" class="button small secondary" data-lb-import title="Remettre un réglage exporté (fichier .json)">⤒ Importer un réglage</button></div></header>
            <div class="lb-prefs"><section class="maintenance-panel"><h3>Colonne de droite</h3><p class="muted"><span data-help="L’ordre des rubriques à droite de l’image ouverte. Une rubrique cachée garde ce qui y est écrit : elle n’est simplement plus montrée.">↑ ↓ pour ranger ; décoche pour cacher la rubrique.</span></p><div class="order-list" data-lb-list="sec">${rows(SECTIONS, read(SKEY, {}))}</div>
                <div class="page-actions action-zone"><button type="button" class="button small" data-lb-save="sec">Enregistrer</button><button type="button" class="button small secondary" data-lb-reset="sec">↺ Remettre comme au départ</button></div></section>
            <section class="maintenance-panel"><h3>« Calendrier de cette date »</h3><p class="muted">Les calendriers proposés dans la visionneuse, les événements et les médias. Le grégorien reste toujours proposé ; une date déjà notée dans un calendrier caché le garde.</p><div class="order-list" data-lb-list="cal">${rows(cals, read(CKEY, {}), ['gregorian'])}</div>
                <div class="page-actions action-zone"><button type="button" class="button small" data-lb-save="cal">Enregistrer</button><button type="button" class="button small secondary" data-lb-reset="cal">Tous, dans l’ordre d’origine</button></div></section>
            ${avSkipHtml()}</div></section>`;
        ws.querySelector('.page').addEventListener('click', async e => {
            if (e.target.closest('[data-lb-export]')) { // ⤓ {lcnda:'reglage', outil, nom, version, donnees}
                const nom = String(await A().askText({title: 'Exporter ce réglage', message: 'Nom de ce réglage :', value: 'Ma visionneuse', okLabel: 'Exporter'}) ?? '').trim().slice(0, 60); if (!nom) return;
                const slug = nom.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'reglage';
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({lcnda: 'reglage', outil: 'visionneuse', nom, version: 1, donnees: {sections: collect(ws.querySelector('[data-lb-list="sec"]')), calendars: collect(ws.querySelector('[data-lb-list="cal"]'))}}, null, 1)], {type: 'application/json'})); a.download = `lcnda-reglage-visionneuse-${slug}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
                return;
            }
            if (e.target.closest('[data-lb-import]')) {
                const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true; inp.dataset.uiOff = ''; document.body.appendChild(inp);
                inp.addEventListener('change', async () => {
                    const f = inp.files?.[0]; inp.remove(); if (!f) return;
                    let data; try { data = JSON.parse(await f.text()); } catch (_) { toast('Ce fichier n’est pas un réglage LCNDA (il n’est pas lisible).', 'error'); return; }
                    if (data?.lcnda !== 'reglage' || !data.donnees || typeof data.donnees !== 'object') { toast('Ce fichier n’est pas un réglage LCNDA.', 'error'); return; }
                    if (data.outil !== 'visionneuse') { toast(i18n('Ce réglage vient d’un autre outil (« {name} ») : il ne va pas dans la visionneuse.', {name: String(data.outil || '?').slice(0, 40)}), 'error'); return; }
                    const ok = v => v && Array.isArray(v.order) ? {order: v.order.map(String).slice(0, 80), hidden: (Array.isArray(v.hidden) ? v.hidden : []).map(String).slice(0, 80)} : null;
                    const sec = ok(data.donnees.sections), cal = ok(data.donnees.calendars);
                    if (!sec && !cal) { toast('Ce réglage est vide.', 'error'); return; }
                    if (sec) write(SKEY, sec); if (cal) write(CKEY, cal); applySections(); applyCalendars(); ext.maintenance.viewer_prefs(S.workspaceToken); toast(i18n('Réglage « {name} » mis.', {name: String(data.nom || '').slice(0, 60)}));
                });
                inp.click(); return;
            }
            const up = e.target.closest('[data-up],[data-down]'); if (up) { const r = up.closest('.lb-row'); if (up.hasAttribute('data-up')) r.previousElementSibling?.before(r); else r.nextElementSibling?.after(r); return; }
            const sv = e.target.closest('[data-lb-save]'); if (sv) { const k = sv.dataset.lbSave, v = collect(ws.querySelector(`[data-lb-list="${k}"]`)); write(k === 'sec' ? SKEY : CKEY, v); if (k === 'sec') applySections(); else applyCalendars(); toast('Enregistré.'); return; }
            const rs = e.target.closest('[data-lb-reset]'); if (rs) { const k = rs.dataset.lbReset; try { localStorage.removeItem(k === 'sec' ? SKEY : CKEY); } catch (_) {} if (k === 'cal') document.querySelectorAll('select[name="date_calendar"] option, #lightbox-date-calendar option').forEach(o => { o.hidden = false; }); applySections(); ext.maintenance.viewer_prefs(S.workspaceToken); toast('Remis comme au départ.'); }
        });
    };
    ext.lightboxLayout = {applySections, applyCalendars, SECTIONS};
})();
