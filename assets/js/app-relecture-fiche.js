/* LCNDA — 🔎 Relecture d'une fiche : sur la fiche d'une personne, ce qui est PROUVÉ, ce qui est SUPPOSÉ, ce qui MANQUE.
 *  Construit sur l'existant, sans le recopier :
 *   - « Score de complétude » (bloc de la fiche, app.js completionHtml / api.php completion_score) disait déjà « complet /
 *     incomplet / manque », mais par grandes cases et sans dire où corriger : il reçoit ici un lien « 🔎 Relecture de la fiche » ;
 *   - les sources des événements (detail.sources, entity_type « event »), les preuves (detail.evidence), la fiabilité de chaque
 *     fait (fact_confidence : certain, déduit, estimé, douteux), les dates « vers », « avant », « entre »… ;
 *   - ⚖️ « Dossier de preuve… » (heritage-preuve.js) reste l'outil pour peser un lien ; la relecture y renvoie.
 *  ✅ Prouvé : un fait avec au moins une source et une date précise.  🤔 Supposé : un fait sans source, ou à la date
 *  approximative, estimée ou douteuse.  🕳 Manque : pas de naissance, de mariage (avec un conjoint connu), de décès ; pas de
 *  parents ; une date ou un lieu absent ; aucune source ; un long trou dans sa vie (15 ans ou plus, comme « 🕳 Années blanches »).
 *  Chaque ligne a son bouton : il ouvre l'endroit de la fiche où l'on corrige (Modifier l'événement, ＋ Source, ＋ Ajouter un
 *  événement, ＋ Ajouter un parent / un conjoint).
 *  Entrées : le bloc « 🔎 Relecture de la fiche » (rangé comme les autres blocs ; clé « relecture »), « ⋯ → 🔎 Relecture de la
 *  fiche » dans l'en-tête, et le lien dans « Score de complétude ».
 *  Textes : assets/i18n/src/notes-relecture-lieu.tsv. Essais : tests/test-relecture-fiche.js.
 *  API : LCNDA_EXT.relecture = {analyse(detail), html(detail), open(detail)}. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const BLOCK = 'relecture';
    const BIRTH = ['BIRT', 'CHR', 'BAPM'], DEATH = ['DEAT', 'BURI', 'CREM'], MARR = ['MARR', 'MARC', 'MARB', 'MARL', 'MARS', 'ENGA'];
    const APPROX = /\b(vers|env\.?|environ|avant|apr[eè]s|av\.|ap\.|entre|circa|ca\.?|abt|about|bef|before|aft|after|bet|between|est|calc|estim[ée]e?)\b|[~?]/i;
    const GAP = 15; // 🕳 un trou de 15 ans ou plus entre deux faits datés : une seule règle avec le bloc « Années blanches » (heritage-idees36-a.js)

    const tagOf = e => String(e?.gedcom_tag || '').toUpperCase();
    const nameOf = p => (A().personName ? A().personName(p) : [p?.first_name, p?.last_name].filter(Boolean).join(' ')) || T('Personne sans nom');
    const evLabel = e => `${e.type_label || T('Événement')}${e.date_text ? ' · ' + e.date_text : e.year ? ' · ' + e.year : ''}`;

    /** l'analyse : {proven: [], supposed: [], missing: []} ; chaque ligne {icon, text, why, fix: {kind, id}} */
    function analyse(detail) {
        const out = {proven: [], supposed: [], missing: []};
        const p = detail?.person; if (!p?.id) return out;
        const events = Array.isArray(detail.events) ? detail.events : [];
        const sources = Array.isArray(detail.sources) ? detail.sources : [];
        const evidence = Array.isArray(detail.evidence) ? detail.evidence : [];
        const sourced = e => Number(e.source_id) > 0 || sources.some(s => s.entity_type === 'event' && Number(s.entity_id) === Number(e.id)) || evidence.some(x => Number(x.event_id) === Number(e.id) && x.quality && x.quality !== 'unsourced');
        const living = p.living_status === 'living';
        events.forEach(e => {
            const conf = String(e.fact_confidence || 'unknown'), approx = !!e.date_text && APPROX.test(String(e.date_text));
            const why = [];
            if (!sourced(e)) why.push(T('sans source'));
            if (approx) why.push(T('date approximative'));
            if (conf === 'estimated') why.push(T('estimé'));
            if (conf === 'doubt') why.push(T('douteux'));
            if (conf === 'deduced') why.push(T('déduit'));
            if (!why.length) out.proven.push({icon: '✅', text: evLabel(e), why: T('avec une source'), fix: {kind: 'event', id: Number(e.id)}});
            else out.supposed.push({icon: '🤔', text: evLabel(e), why: why.join(', '), fix: sourced(e) ? {kind: 'event', id: Number(e.id)} : {kind: 'source', id: Number(e.id)}});
        });
        const own = events.filter(e => !e.family_id || Number(e.person_id) === Number(p.id));
        const birth = own.find(e => BIRT_OK(e, BIRTH));
        if (!birth) out.missing.push({icon: '🕳', text: T('Pas de naissance ni de baptême'), fix: {kind: 'add'}});
        else {
            if (!birth.date_text && !birth.year) out.missing.push({icon: '📅', text: T('Naissance sans date'), fix: {kind: 'edit', id: Number(birth.id)}});
            if (!birth.place_name && !birth.place_id) out.missing.push({icon: '📍', text: T('Naissance sans lieu'), fix: {kind: 'edit', id: Number(birth.id)}});
        }
        const death = own.find(e => BIRT_OK(e, DEATH));
        const by = Number(birth?.year) || 0, oldEnough = !living && (p.living_status === 'deceased' || (by && by < new Date().getFullYear() - 110));
        if (!death && oldEnough) out.missing.push({icon: '🕳', text: T('Pas de décès ni de sépulture'), fix: {kind: 'add'}});
        else if (death) {
            if (!death.date_text && !death.year) out.missing.push({icon: '📅', text: T('Décès sans date'), fix: {kind: 'edit', id: Number(death.id)}});
            if (!death.place_name && !death.place_id) out.missing.push({icon: '📍', text: T('Décès sans lieu'), fix: {kind: 'edit', id: Number(death.id)}});
        }
        const partners = Array.isArray(detail.partners) ? detail.partners : [];
        const marrs = events.filter(e => BIRT_OK(e, MARR));
        partners.forEach(sp => {
            const has = marrs.some(e => [Number(e.partner1_id), Number(e.partner2_id)].includes(Number(sp.id)));
            if (!has) out.missing.push({icon: '💍', text: T('Pas de mariage avec {nm}', {nm: nameOf(sp)}), fix: {kind: 'add'}});
        });
        const dy = Number(death?.year) || 0, adult = !by || !dy || dy - by >= 16;
        if (!partners.length && adult && !['none', 'none_suspected'].includes(String(p.spouse_status || ''))) out.missing.push({icon: '💍', text: T('Aucun conjoint connu'), fix: {kind: 'relation', id: 'spouse'}});
        const parents = Array.isArray(detail.parents) ? detail.parents : [];
        if (!parents.length) out.missing.push({icon: '👪', text: T('Aucun parent'), fix: {kind: 'relation', id: 'parent'}});
        else if (parents.length === 1) out.missing.push({icon: '👪', text: T('Un seul parent connu ({nm})', {nm: nameOf(parents[0])}), fix: {kind: 'relation', id: 'parent'}});
        if (!sources.length && !evidence.length) out.missing.push({icon: '📚', text: T('Aucune source sur toute la fiche'), fix: {kind: 'addsource'}});
        const years = [...new Set(events.map(e => Number(e.year)).filter(y => y > 0))].sort((a, b) => a - b);
        for (let i = 1; i < years.length; i++) if (years[i] - years[i - 1] >= GAP) out.missing.push({icon: '⏳', text: T('Rien entre {a} et {b} ({n} ans)', {a: String(years[i - 1]), b: String(years[i]), n: years[i] - years[i - 1]}), fix: {kind: 'add'}});
        return out;
    }
    function BIRT_OK(e, list) { return list.includes(tagOf(e)); }

    const FIX_LABEL = {event: 'Modifier', source: '＋ Source', edit: 'Modifier', add: '＋ Ajouter un événement', relation: '＋ Ajouter', addsource: '＋ Source'};
    const fixAttr = f => `data-rl-fix="${esc(f.kind)}" data-rl-id="${esc(f.id ?? '')}"`;
    function lineHtml(it, locked) {
        const lab = it.fix?.kind === 'relation' ? (it.fix.id === 'spouse' ? '＋ Ajouter un conjoint' : '＋ Ajouter un parent') : FIX_LABEL[it.fix?.kind] || '';
        return `<li class="rl-line"><span class="rl-ic" aria-hidden="true">${it.icon}</span><span class="rl-txt"><b>${esc(it.text)}</b>${it.why ? `<small>${esc(it.why)}</small>` : ''}</span>${it.fix && !locked ? `<button type="button" class="button small secondary rl-fix" ${fixAttr(it.fix)}>${esc(T(lab))}</button>` : ''}</li>`;
    }
    function html(detail) {
        const r = analyse(detail), locked = Number(detail?.person?.is_locked) === 1 || document.body.classList.contains('is-kiosk');
        const n = r.proven.length + r.supposed.length, pct = n ? Math.round(r.proven.length / n * 100) : 0;
        const sec = (k, icon, title, help, list, empty) => `<section class="rl-sec is-${k}"><h4><span aria-hidden="true">${icon}</span> ${esc(T(title))} <small>${list.length}</small></h4><p class="ui-hint">${esc(T(help))}</p>
            ${list.length ? `<ul class="rl-list">${list.map(x => lineHtml(x, locked)).join('')}</ul>` : `<p class="rl-none">${esc(T(empty))}</p>`}</section>`;
        return `<div class="rl-box" data-rl-person="${Number(detail?.person?.id) || 0}">
            <div class="rl-sum" role="img" aria-label="${esc(T('{a} prouvés, {b} supposés, {c} manques', {a: r.proven.length, b: r.supposed.length, c: r.missing.length}))}">
                <span class="rl-count is-proven"><b>${r.proven.length}</b> ${esc(T('prouvés'))}</span><span class="rl-count is-supposed"><b>${r.supposed.length}</b> ${esc(T('supposés'))}</span><span class="rl-count is-missing"><b>${r.missing.length}</b> ${esc(T('manques'))}</span>
                <span class="rl-bar" aria-hidden="true"><i style="width:${pct}%"></i></span></div>
            <div class="rl-grid">
                ${sec('proven', '✅', 'Prouvé', 'Un fait avec au moins une source, à la date précise.', r.proven, 'Aucun fait n’a encore de source.')}
                ${sec('supposed', '🤔', 'Supposé', 'Sans source, ou à la date approximative, estimée ou douteuse.', r.supposed, 'Rien de supposé : chaque fait a sa source.')}
                ${sec('missing', '🕳', 'Manque', 'Ce qu’il faudrait encore trouver.', r.missing, 'Rien ne manque d’important.')}
            </div>
            ${proofItem(detail) && !locked ? `<p class="rl-more"><button type="button" class="link-button" data-rl-proof>⚖️ ${esc(T('Peser un lien ou un fait : Dossier de preuve…'))}</button></p>` : ''}</div>`;
    }

    /** ⚖️ « Dossier de preuve… » de la fiche (heritage-preuve.js), s'il est là */
    function proofItem(detail) { return (ext.personMoreItems || []).map(f => { try { return f(detail); } catch (_) { return null; } }).find(x => x && x.key !== 'relecture-fiche' && /⚖/.test(String(x.icon || ''))) || null; }
    /** ouvrir l'endroit de la fiche où l'on corrige (les boutons que la fiche a déjà) */
    function fix(kind, id) {
        const ws = document.getElementById('workspace');
        const sel = {event: `[data-edit-event="${id}"]`, edit: `[data-edit-event="${id}"]`, source: `[data-add-event-source="${id}"]`, add: '[data-add-event-inline]',
            relation: `[data-add-relation="${id}"]`, addsource: '[data-add-source-inline]'}[kind];
        const el = sel && ws?.querySelector(sel);
        if (el) { el.scrollIntoView?.({block: 'center', behavior: 'smooth'}); el.click(); return true; }
        const card = ws?.querySelector(kind === 'relation' ? '.relation-group' : '.event-list, [data-event-id]');
        card?.scrollIntoView?.({block: 'center', behavior: 'smooth'});
        A().toast?.(T('Affiche le bloc « Événements » ou « Famille » de la fiche pour corriger ici.'));
        return false;
    }
    function bindBox(box, after) {
        if (!box || box.dataset.rlBound) return; box.dataset.rlBound = '1';
        box.addEventListener('click', e => {
            const b = e.target.closest('[data-rl-fix]');
            if (b) { e.preventDefault(); after?.(); fix(b.dataset.rlFix, b.dataset.rlId); return; }
            if (e.target.closest('[data-rl-proof]')) { e.preventDefault(); after?.(); proofItem(A().state?.currentPerson)?.run?.(); }
        });
    }
    function open(detail = A().state?.currentPerson) {
        if (!detail?.person?.id || !ext.openDialog) return null;
        const dlg = ext.openDialog({eyebrow: `🔎 ${nameOf(detail.person)}`, title: T('Relecture de la fiche'), wide: true, submitLabel: 'Fermer', onSubmit: () => true, body: html(detail)});
        dlg?.classList.add('rl-dialog');
        bindBox(dlg?.querySelector('.rl-box'), () => dlg.close());
        return dlg;
    }

    /* ═════ le bloc de la fiche (rangé comme les autres : Réglages → Fiches personnes → ordre des blocs) ═════ */
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[BLOCK] = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || !A().card) return '';
        return A().card(index, T('🔎 Relecture de la fiche'), '', html(detail), 'span-12');
    };
    (ext.afterPerson = ext.afterPerson || []).push(() => {
        document.querySelectorAll('#workspace .rl-box').forEach(b => bindBox(b));
        // « Score de complétude » : le lien vers la relecture détaillée
        document.querySelectorAll('#workspace .completion-score').forEach(s => {
            if (s.querySelector('[data-rl-open]')) return;
            s.insertAdjacentHTML('beforeend', `<button type="button" class="link-button rlf-open" data-rl-open>🔎 ${esc(T('Relecture de la fiche'))}</button>`);
        });
    });
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-rl-open]'); if (!b) return; e.preventDefault(); open(); });
    ext.personMoreItems = ext.personMoreItems || [];
    ext.personMoreItems.push(detail => { const p = detail?.person; if (!p?.id || p.kind === 'animal') return null; return {key: 'relecture-fiche', icon: '🔎', label: T('Relecture de la fiche'), run: () => open(detail)}; });

    function register() {
        const app = A(), B = app.defaultPersonBlocks;
        if (Array.isArray(B) && !B.some(b => b[0] === BLOCK)) { const i = B.findIndex(b => b[0] === 'completion'); B.splice(i < 0 ? B.length : i + 1, 0, [BLOCK, '🔎 Relecture de la fiche']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans[BLOCK] ||= '12';
        return Array.isArray(B);
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});

    ext.relecture = {analyse, html, open, fix};
})();
