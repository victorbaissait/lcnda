/* LCNDA — 📤 Rendre ses relevés au cercle au format Nimègue v3 (bouton « ⤓ Nimègue v3 » à côté de « ⤓ CSV pour un cercle », en haut
 * d'un dépouillement : heritage-recueil-depouillement2.js). Le serveur rend les actes (GET releves_nimegue, lib/releves_nimegue.php :
 * jamais une personne vivante ni une fiche confidentielle) ; le fichier est écrit ici par LCNDA_IMPORTS.actsToNimegue, avec les
 * colonnes officielles qu'utilise déjà l'import (LAYOUT), en Windows-1252, point-virgule et CRLF : ce que lit ExpoActes.
 * Rien n'est envoyé : le fichier est enregistré sur cet appareil. Textes : assets/i18n/src/manques-lieux.tsv. Essai : tests/test-manques-lieux.js. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast(...a);
    const pc = (pro, con) => `<small class="rn-pc">✓ ${esc(pro)} · ✗ ${esc(con)}</small>`;
    const KIND = {N: 'baptêmes ou naissances', M: 'mariages', D: 'sépultures ou décès', V: 'actes divers'};

    async function dialog(row) {
        const IM = window.LCNDA_IMPORTS;
        if (!IM?.actsToNimegue) return toast(T('Le module des relevés n’est pas chargé.'), 'error');
        let d; try { d = await A().api('releves_nimegue', {id: row.id}); } catch (e) { return toast(e.message, 'error'); }
        if (!d.acts?.length) return toast(T('Aucun acte à rendre : ce dépouillement n’a pas de personnes relevées par acte (ou elles sont toutes vivantes ou confidentielles).'), 'error');
        const kinds = Object.entries(d.kinds || {}).map(([k, n]) => `${n} ${T(KIND[k] || k)}`).join(', ');
        const sk = d.skipped || {};
        ext.openDialog({eyebrow: '📤 Nimègue v3', title: T('Rendre le relevé au cercle (Nimègue v3)'), submitLabel: T('⤓ Enregistrer le fichier Nimègue'),
            body: `<div class="rcdp-dlg rn-dlg"><p>${esc(T('{n} acte(s) : {k}. Le fichier a les colonnes officielles de Nimègue v3, celles que lit ExpoActes : le cercle peut le verser tel quel.', {n: String(d.acts.length), k: kinds}))}</p>
                ${sk.living || sk.private ? `<p class="rcdp-warn">🔒 ${esc(T('Laissées de côté : {a} personne(s) vivante(s) ou peut-être vivante(s), {b} fiche(s) confidentielle(s) ; {c} acte(s) entier(s) dont c’était la personne principale.', {a: String(sk.living || 0), b: String(sk.private || 0), c: String(sk.acts || 0)}))}</p>` : ''}
                <p class="muted">${esc(T('La page ou la vue n’a pas de colonne dans Nimègue : elle va dans les observations.'))}</p>
                <details class="rn-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                    <label class="rcdp-opt is-on"><input type="radio" name="rn_enc" value="cp1252" checked><span><b>${esc(T('Windows-1252 (celui de Nimègue)'))}</b>${pc(T('ce qu’attendent Nimègue et ExpoActes'), T('quelques rares lettres deviennent « ? »'))}</span></label>
                    <label class="rcdp-opt"><input type="radio" name="rn_enc" value="utf8"><span><b>UTF-8</b>${pc(T('garde toutes les lettres'), T('un vieux Nimègue affiche mal les accents'))}</span></label>
                </details>
                <p class="muted">${esc(T('Rien n’est envoyé : le fichier est enregistré sur cet appareil.'))}</p></div>`,
            onOpen: dl => dl.querySelectorAll('[name=rn_enc]').forEach(x => x.addEventListener('change', () => dl.querySelectorAll('.rn-adv .rcdp-opt').forEach(o => o.classList.toggle('is-on', !!o.querySelector('input:checked'))))),
            onSubmit: async form => {
                const utf8 = form.querySelector('[name=rn_enc]:checked')?.value === 'utf8';
                const text = IM.actsToNimegue(d.acts);
                let bytes, replaced = 0;
                if (utf8) bytes = new TextEncoder().encode(text); else ({bytes, replaced} = IM.encodeCp1252(text));
                const name = `${A().safeExportFilename ? A().safeExportFilename(d.name, 'nimegue') : 'nimegue'}.txt`;
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], {type: utf8 ? 'text/plain;charset=utf-8' : 'text/plain;charset=windows-1252'})); a.download = name; a.dataset.rnFile = '1';
                document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                toast(T('⤓ « {f} » enregistré.', {f: name}) + (replaced ? ' ' + T('{n} caractère(s) sans équivalent en Windows-1252 devenu(s) « ? ».', {n: String(replaced)}) : ''));
            }});
    }
    ext.releveNimegue = {dialog};
})();
