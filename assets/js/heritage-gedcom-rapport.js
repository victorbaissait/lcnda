/* LCNDA — 🔎 Rapports GEDCOM : « Ce qui est perdu » et « Ce qui s'est bien passé ».
 *  - Réglages → Export → « Export GEDCOM configurable » : bouton « 🔎 Vérifier avant d'exporter » (mêmes réglages que le
 *    téléchargement) ; après « Télécharger le GEDCOM », le même rapport s'affiche sous le formulaire. Le fichier est fabriqué
 *    à côté et relu par l'import pour de faux (rien n'est écrit) : dans LCNDA → écrits → dans le fichier → relus.
 *  - Après « Importer un arbre » (app-maintenance.js) : nombres du fichier et repris, balises non reprises avec leurs lignes.
 *  - Chaque rapport se télécharge en .txt.
 * Serveur : lib/gedcom_rapport.php (GET action=gedcom_rapport_export ; stats.report de l'import). API : ext.gedcomImportReport(slot, stats, name).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.afterExport = ext.afterExport || [];
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const num = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(Number(n) || 0) : String(Number(n) || 0));
    const notice = (kind, html) => (UI()?.notice ? UI().notice(kind, html) : `<p class="muted">${html}</p>`);
    const KINDS = {lost: ['⛔', 'Perdu'], privacy: ['🔒', 'Masqué (confidentialité)'], choice: ['⚙️', 'Laissé de côté (tes réglages)'], info: ['ℹ️', 'À savoir']};
    const CATS = {record: 'Enregistrement non repris', lost: 'Non repris', info: 'Information technique, non reprise', kept: 'Gardé tel quel, rendu à l’export GEDCOM'};

    /** télécharge un texte en .txt */
    function saveText(text, name) {
        const url = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}));
        const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
    }
    const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

    // ─── rapport d'export ───
    function exportHtml(r) {
        const ok = !r.problems;
        const head = ok
            ? notice('ok', esc(i18n('Tout s’est bien passé : les nombres sont les mêmes dans LCNDA, dans le fichier et après relecture.')))
            : notice('warn', esc(i18n('{n} écart(s) à regarder : voir les lignes marquées ⚠.', {n: r.problems})));
        const rows = (r.rows || []).map(x => `<tr${x.ok ? '' : ' class="gr-bad"'}><th scope="row">${esc(x.label)}</th><td>${num(x.base)}</td><td>${num(x.written)}</td><td>${num(x.file)}</td><td>${num(x.reread)}</td><td aria-label="${esc(x.ok ? i18n('identique') : i18n('écart'))}">${x.ok ? '✓' : '⚠'}</td></tr>`).join('');
        const struct = (r.structure || []).map(e => `<li>⚠ ${esc(e)}</li>`).join('');
        const unread = (r.unread || []).map(g => `<li>⚠ ${esc(i18n('Écrit mais pas relu : {path} ({n})', {path: g.path, n: g.count}))}</li>`).join('');
        const lost = (r.lost || []).length
            ? `<ul class="gr-list">${r.lost.map(l => `<li class="gr-k-${esc(l.kind)}"><span class="gr-kind">${KINDS[l.kind]?.[0] || '•'} ${esc(i18n(KINDS[l.kind]?.[1] || l.kind))}</span> ${esc(l.label)} : <b>${num(l.count)}</b>${l.examples?.length ? `<br><span class="muted" data-i18n-off>${esc(i18n('exemples'))} : ${esc(l.examples.join(' ; '))}</span>` : ''}</li>`).join('')}</ul>`
            : `<p class="muted">${esc(i18n('Rien n’est perdu.'))}</p>`;
        return `${head}
<h4>${esc(i18n('Ce qui s’est bien passé'))}</h4>
<div class="gr-scroll"><table class="gr-table"><thead><tr><th scope="col">${esc(i18n('Sorte'))}</th><th scope="col">${esc(i18n('Dans LCNDA'))}</th><th scope="col">${esc(i18n('Exportés'))}</th><th scope="col">${esc(i18n('Dans le fichier'))}</th><th scope="col">${esc(i18n('Relus'))}</th><th scope="col"><span class="sr-only">${esc(i18n('État'))}</span></th></tr></thead><tbody>${rows}</tbody></table></div>
${r.persons_masked ? `<p class="muted">${esc(i18n('dont {n} fiche(s) anonyme(s) (vivantes ou confidentielles)', {n: r.persons_masked}))}</p>` : ''}
${struct || unread ? `<ul class="gr-list">${struct}${unread}</ul>` : ''}
<h4>${esc(i18n('Ce qui est perdu ou laissé de côté'))} (GEDCOM ${esc(r.version)})</h4>
${lost}
<div class="page-actions"><button type="button" class="button secondary" data-gr-txt>⤓ ${esc(i18n('Télécharger le rapport (.txt)'))}</button></div>`;
    }

    function formParams(form) {
        const p = {gedcom_version: form.elements.gedcom_version.value, include_living: form.elements.include_living.checked ? '1' : '0', include_media: form.elements.include_media.checked ? '1' : '0',
            include_notes: form.elements.include_notes.checked ? '1' : '0', include_transcriptions: form.elements.include_transcriptions?.checked === false ? '0' : '1', vendor_raw: form.elements.vendor_raw?.checked === false ? '0' : '1', include_sources: form.elements.include_sources.checked ? '1' : '0',
            share: form.elements.share.checked ? '1' : '0', rel_skip: form.elements.share.checked && form.dataset.relSkip === '1' ? '1' : '0',
            health: form.elements.include_health?.checked && !form.querySelector('[data-sante-export]')?.hidden ? '1' : '0', ...(form._critParams?.() || {})}; // « ＋ Ajouter un critère » (heritage-echanges.js)
        // 🔒 mode confidentialité (même réglage que le téléchargement, lu sur la page)
        const priv = document.getElementById('export-privacy-form');
        if (priv?.elements.enabled?.checked) { p.privacy = '1'; const y = String(priv.elements.deathCutoffYear?.value || '').trim(); if (y) p.death_cutoff_year = y; }
        return p;
    }

    async function runExportReport(form, box, after) {
        box.hidden = false;
        box.innerHTML = UI()?.spinner ? UI().spinner(i18n('Vérification du fichier…')) : `${window.LCNDA_UI.spinner(i18n('Vérification du fichier…'))}`;
        try {
            const r = await A().api('gedcom_rapport_export', formParams(form));
            if (!r || r.error) throw new Error(r?.error || i18n('Le rapport n’a pas pu être fait.'));
            box.innerHTML = `<h3>🔎 ${esc(after ? i18n('Rapport de l’export') : i18n('Avant d’exporter : ce que le fichier contiendra'))}</h3>${exportHtml(r)}`;
            box.querySelector('[data-gr-txt]')?.addEventListener('click', () => saveText(r.text || '', `rapport-export-gedcom-${stamp()}.txt`));
        } catch (e) {
            box.innerHTML = notice('error', esc(e.message || String(e)));
        }
    }

    ext.afterExport.push(() => {
        const form = document.getElementById('gedcom-export-form');
        if (!form || form.dataset.grBound) return;
        form.dataset.grBound = '1';
        const actions = form.querySelector('.page-actions');
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'button secondary'; btn.textContent = '🔎 ' + i18n('Vérifier avant d’exporter');
        actions?.appendChild(btn);
        const box = document.createElement('div');
        box.className = 'gr-report'; box.hidden = true; box.setAttribute('aria-live', 'polite');
        form.insertAdjacentElement('afterend', box);
        btn.addEventListener('click', () => runExportReport(form, box, false));
        // après le téléchargement : le rapport de ce qui vient d'être exporté. L'export a raté : rien à rapporter, sa fenêtre dit pourquoi
        form.addEventListener('submit', () => setTimeout(async () => { if (form._fait?.then && !(await form._fait)) box.hidden = true; else runExportReport(form, box, true); }, 300));
    });

    // ─── rapport d'import ───
    function importHtml(rep) {
        const diffs = (rep.rows || []).filter(x => !x.ok).length;
        const lost = (rep.ignored || []).filter(g => g.category !== 'info' && g.category !== 'kept');
        const head = !diffs && !lost.length
            ? notice('ok', esc(i18n('Tout a été repris : les nombres du fichier et de LCNDA sont les mêmes.')))
            : notice('warn', esc(i18n('À regarder : {d} écart(s) de nombres, {n} balise(s) non reprise(s).', {d: diffs, n: lost.reduce((s, g) => s + g.count, 0)})));
        const rows = (rep.rows || []).filter(x => x.file || x.imported).map(x => `<tr${x.ok ? '' : ' class="gr-bad"'}><th scope="row">${esc(x.label)}</th><td>${num(x.file)}</td><td>${num(x.imported)}</td><td>${x.ok ? '✓' : '⚠'}${x.why ? ` <span class="muted">${esc(x.why)}</span>` : ''}</td></tr>`).join('');
        const ign = (rep.ignored || []).map(g => `<li class="gr-k-${g.category === 'info' || g.category === 'kept' ? 'info' : 'lost'}"><span class="gr-kind">${g.category === 'kept' ? '🔁' : g.category === 'info' ? 'ℹ️' : '⛔'} ${esc(i18n(CATS[g.category] || g.category))}</span> <code data-i18n-off>${esc(g.path)}</code> : <b>${num(g.count)}</b>${g.lines?.length ? ` — ${esc(g.lines.length > 1 ? i18n('lignes {list}', {list: g.lines.join(', ')}) : i18n('ligne {n}', {n: g.lines[0]}))}${g.count > g.lines.length ? '…' : ''}` : ''}${g.example ? ` <span class="muted" data-i18n-off>« ${esc(g.example)} »</span>` : ''}</li>`).join('');
        return `${head}
<h4>${esc(i18n('Ce qui s’est bien passé'))}</h4>
<div class="gr-scroll"><table class="gr-table"><thead><tr><th scope="col">${esc(i18n('Sorte'))}</th><th scope="col">${esc(i18n('Dans le fichier'))}</th><th scope="col">${esc(i18n('Repris'))}</th><th scope="col"><span class="sr-only">${esc(i18n('État'))}</span></th></tr></thead><tbody>${rows}</tbody></table></div>
<h4>${esc(i18n('Ce qui n’a pas été repris'))}</h4>
${ign ? `<ul class="gr-list">${ign}</ul>` : `<p class="muted">${esc(i18n('Rien : toutes les balises du fichier ont été lues.'))}</p>`}
<div class="page-actions"><button type="button" class="button secondary" data-gr-txt>⤓ ${esc(i18n('Télécharger le rapport (.txt)'))}</button></div>`;
    }

    /** sous le résumé d'un import d'arbre : le rapport replié (ouvert s'il y a quelque chose à regarder) */
    ext.gedcomImportReport = (slot, st, name) => {
        const rep = st?.report;
        if (!slot || !rep || !Array.isArray(rep.rows)) return;
        const lost = (rep.ignored || []).some(g => g.category !== 'info' && g.category !== 'kept') || rep.rows.some(x => !x.ok);
        slot.innerHTML = `<details class="gr-report"${lost ? ' open' : ''}><summary>🔎 ${esc(i18n('Rapport de l’import (GEDCOM {v})', {v: rep.version || ''}))}</summary>${importHtml(rep)}</details>`;
        slot.querySelector('[data-gr-txt]')?.addEventListener('click', () => saveText(rep.text || '', `rapport-import-${String(name || 'gedcom').replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/\.[^.]+$/, '')}-${stamp()}.txt`));
    };
})();
