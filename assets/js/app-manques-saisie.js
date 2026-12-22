/* LCNDA — ce qui manquait à la saisie (maquette validée : docs/design/ce-qui-manque.html).
 *
 *  🔤 Correcteur d'orthographe : Réglages → Accessibilité → « Toute l'app », cadre « 🔤 Correcteur d'orthographe » : actif / coupé.
 *     Coupé : la page entière dit spellcheck="false" (hérité par les zones de texte) ; un champ qui le demande lui-même est coupé
 *     quand on y entre. Dans l'app de bureau, Electron souligne avec les dictionnaires libres rangés dans l'app (electron/main.js,
 *     rien n'est téléchargé) ; sur Mac, c'est le correcteur du système ; dans un navigateur, celui du navigateur.
 *     Gardé dans « genealogie-correcteur » (suit la base : SITE_DEFAULT_KEYS, api.php site_defaults_allowed_keys).
 *  ✍️ Phrases du récit : la fenêtre ouverte depuis le bloc 📖 Biographie (ext.bioPhrases.open) — une phrase par sorte d'événement et
 *     par langue, avec des champs {prénom} {date} {lieu}… (GET bio_phrases, POST bio_phrases_save, lib/biographie_langues.php).
 * Essai : tests/test-manques-saisie.js
 */
(() => {
    'use strict';
    const KEY = 'genealogie-correcteur';
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const lsGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));

    /* ═════════ 🔤 Correcteur d'orthographe ═════════ */
    const isOn = () => lsGet(KEY, 'on') !== 'off';
    function apply() {
        const root = document.documentElement; if (!root) return;
        if (isOn()) {
            root.removeAttribute('spellcheck');
            document.querySelectorAll('[data-lc-sc-off]').forEach(el => { el.setAttribute('spellcheck', el.dataset.lcScOff); delete el.dataset.lcScOff; });
        } else root.setAttribute('spellcheck', 'false');
    }
    // coupé : un champ qui demande lui-même le correcteur (spellcheck="true") est coupé quand on y entre
    document.addEventListener('focusin', e => {
        if (isOn()) return;
        const t = e.target; if (!t || !t.getAttribute) return;
        const v = t.getAttribute('spellcheck'); if (v === null || v === 'false') return;
        t.dataset.lcScOff = v; t.setAttribute('spellcheck', 'false');
    }, true);
    addEventListener('storage', e => { if (e.key === KEY) { apply(); refreshPanel(); } });

    const desktop = () => !!window.lcnda; // le pont de l'app de bureau (electron/preload.js)
    const mac = () => /Mac/i.test(navigator.platform || navigator.userAgent || '');
    function panelHtml() {
        const on = isOn();
        const where = desktop() ? (mac() ? T('Sur Mac, l’app se sert du correcteur du système (Réglages du Mac → Clavier).') : T('L’app de bureau se sert des dictionnaires libres rangés avec elle (français, anglais, espagnol, allemand, italien, portugais, polonais, néerlandais) : rien n’est téléchargé.'))
            : T('Dans un navigateur, c’est le correcteur du navigateur qui souligne (ses réglages de langue).');
        const opt = (v, title, pro) => `<label class="lcms-opt"><input type="radio" name="lcms_sc" value="${v}"${(on ? 'on' : 'off') === v ? ' checked' : ''}><span><b>${esc(title)}</b><span class="lcms-pro">${esc(pro)}</span></span></label>`;
        return `<section class="maintenance-panel a11y-sec lcms-set" id="lcms-spell"><h3>🔤 ${esc(T('Correcteur d’orthographe'))}</h3>
            <p class="muted">${esc(T('Les mots mal écrits soulignés en rouge dans les notes, les transcriptions et le traitement de texte. Un clic droit sur un mot souligné propose la bonne orthographe.'))}</p>
            <div class="lcms-opts" role="radiogroup" aria-label="${esc(T('Correcteur d’orthographe'))}">
                ${opt('on', T('Actif', {ctx: 'correcteur'}), T('✓ les fautes de frappe se voient tout de suite · ✗ les vieux mots et les noms propres sont parfois soulignés à tort.'))}
                ${opt('off', T('Coupé', {ctx: 'correcteur'}), T('✓ rien de souligné, même les vieux mots des actes · ✗ les fautes passent inaperçues.'))}</div>
            <details class="lcms-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>
                <p class="lcms-note">${esc(where)}</p>
                <p class="lcms-note">${esc(T('Les langues : celle de l’app, et toujours le français. « Ajouter au dictionnaire » (clic droit) garde un mot sur cet ordinateur.'))}</p></details></section>`;
    }
    function refreshPanel() { const box = document.getElementById('lcms-spell'); if (box) box.querySelectorAll('[name="lcms_sc"]').forEach(r => { r.checked = r.value === (isOn() ? 'on' : 'off'); }); }
    function set(v) {
        const before = lsGet(KEY, 'on'); if (before === v) return;
        lsSet(KEY, v); apply(); refreshPanel();
        undoToast(v === 'off' ? T('Correcteur d’orthographe coupé.') : T('Correcteur d’orthographe actif.'), {undo: () => { lsSet(KEY, before); apply(); refreshPanel(); }, redo: () => { lsSet(KEY, v); apply(); refreshPanel(); }});
    }
    function mount() {
        const page = document.querySelector('#workspace .a11y-page'); if (!page || page.querySelector('#lcms-spell')) return;
        if (!page.querySelector(':scope > .a11y-sec')) return; // onglets « 🧓 Mode simple », « 🎞 Mouvement » : pas ici
        const after = page.querySelector('#a11y-text') || [...page.querySelectorAll(':scope > .a11y-sec')].pop();
        after.insertAdjacentHTML('afterend', panelHtml());
        const box = page.querySelector('#lcms-spell');
        box.addEventListener('change', e => { if (e.target.matches('[name="lcms_sc"]')) { e.stopPropagation(); set(e.target.value); } });
        UI().scan?.(box);
    }
    const wrap = () => {
        ext.maintenance = ext.maintenance || {};
        const orig = ext.maintenance.accessibilite; if (!orig || orig.__lcms) return !!orig;
        const w = async (...a) => { const r = await orig(...a); try { mount(); } catch (e) { console.error(e); } return r; };
        w.__lcms = true; ext.maintenance.accessibilite = w; return true;
    };

    /* ═════════ ✍️ Phrases du récit ═════════ */
    const api = (...a) => A().api(...a);
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r?.result ?? r ?? {}; };
    // les exemples de la note, avec les champs de la langue choisie (lib/biographie_langues.php)
    const EX = {fr: ['[, à {âge} ans]', '{Il}', '{baptisé|baptisée|baptisé(e)}'], en: ['[, aged {age}]', '{He}', '{son|daughter|child}'], es: ['[, a los {age} años]', '{He}', '{hijo|hija|hijo/a}'],
        de: ['[, im Alter von {age} Jahren]', '{He}', '{Sohn|Tochter|Kind}'], it: ['[, a {age} anni]', '{He}', '{figlio|figlia|figlio/a}'], pt: ['[, aos {age} anos]', '{He}', '{filho|filha|filho/a}'],
        pl: ['[, w wieku {age} lat]', '{He}', '{syn|córka|dziecko}'], nl: ['[, op {age}-jarige leeftijd]', '{He}', '{zoon|dochter|kind}']};
    const exOf = l => { const e = EX[l] || EX.fr; return {ex: e[0], c1: '{Date}', c2: e[1], g: e[2]}; };
    async function openPhrases(lang = 'fr', after) {
        if (!ext.openDialog) return toast(T('La fenêtre n’est pas encore prête.'), 'error');
        const RO = document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
        let d;
        try { d = await api('bio_phrases', {lang}); } catch (e) { return toast(e.message, 'error'); }
        const row = k => `<div class="lcms-ph" data-ph-key="${esc(k.key)}"><label class="lcms-ph-l" for="lcms-ph-${esc(k.key.replace(':', '-'))}">${esc(k.label)}</label>
            <textarea id="lcms-ph-${esc(k.key.replace(':', '-'))}" rows="2" maxlength="600" data-ph-tpl placeholder="${esc(k.default)}"${RO ? ' readonly' : ''}>${esc(k.own)}</textarea>
            <span class="lcms-ph-st">${k.own ? `<span class="lcms-mine">${esc(T('Ta phrase'))}</span>` : `<span class="muted">${esc(T('Phrase de l’app'))}</span>`}${k.own && !RO ? ` <button type="button" class="link-button" data-ph-reset>↺ ${esc(T('Remettre celle de l’app'))}</button>` : ''}</span></div>`;
        const main = d.keys.filter(k => k.group === 'main'), mine = d.keys.filter(k => k.group === 'mine'), other = d.keys.filter(k => k.group === 'other');
        const body = () => `<div class="lcms-phrases">
            <label class="lcms-lang">🌐 ${esc(T('Langue du récit'))} <select data-ph-lang>${d.langs.map(l => `<option value="${l.code}"${l.code === d.lang ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
            <p class="muted">${esc(T('Écris la phrase de chaque sorte d’événement. Laisse vide pour garder celle de l’app (en gris).'))}</p>
            <p class="lcms-pro">${esc(T('✓ les types d’événements à toi ont enfin une vraie phrase · ✗ une phrase mal tournée se voit dans tous les récits : « ↺ » remet celle de l’app.'))}</p>
            <p class="lcms-fields">${esc(T('Les champs :'))} ${d.fields.map(f => `<code>${esc(f)}</code>`).join(' ')}</p>
            ${main.map(row).join('')}
            ${mine.length ? `<h4>${esc(T('Tes types d’événements'))}</h4>${mine.map(row).join('')}` : ''}
            <details class="lcms-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>
                <p class="lcms-note">${esc(T('Entre crochets, un morceau qui disparaît quand un de ses champs est vide : « {ex} ». Un champ qui commence par une majuscule ({c1}, {c2}) donne une majuscule. Masculin, féminin, inconnu : {g}.', exOf(d.lang)))}</p>
                ${other.length ? `<h4>${esc(T('Les autres types d’événements'))}</h4>${other.map(row).join('')}` : ''}</details></div>`;
        const save = async (box, key, tpl, quiet) => {
            try {
                const r = await post('bio_phrases_save', {lang: d.lang, key, template: tpl});
                const k = d.keys.find(x => x.key === key); if (k) k.own = r.template || '';
                const rowEl = box.querySelector(`[data-ph-key="${CSS.escape(key)}"]`); if (rowEl) rowEl.outerHTML = row(k);
                after?.();
                if (!quiet) undoToast(tpl ? T('Phrase du récit gardée.') : T('Phrase de l’app remise.'), {undo: () => save(box, key, r.prev || '', true)});
            } catch (e) { toast(e.message, 'error'); }
        };
        ext.openDialog({eyebrow: T('BIOGRAPHIE'), title: '✍️ ' + T('Phrases du récit'), wide: true, submitLabel: T('Fermer'), body: body(),
            onOpen: dlg => {
                const box = () => dlg.querySelector('.lcms-phrases');
                dlg.addEventListener('change', async e => {
                    if (e.target.matches('[data-ph-lang]')) { try { d = await api('bio_phrases', {lang: e.target.value}); box().outerHTML = body(); } catch (err) { toast(err.message, 'error'); } return; }
                    if (e.target.matches('[data-ph-tpl]') && !RO) { const k = e.target.closest('[data-ph-key]').dataset.phKey; await save(box(), k, e.target.value.trim()); }
                });
                dlg.addEventListener('click', e => { const b = e.target.closest('[data-ph-reset]'); if (!b) return; e.preventDefault(); save(box(), b.closest('[data-ph-key]').dataset.phKey, ''); });
            },
            onSubmit: () => true});
    }
    ext.bioPhrases = {open: openPhrases};
    ext.correcteur = {isOn, set, apply, key: KEY};

    const boot = () => { apply(); if (!wrap()) setTimeout(wrap, 0); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once: true}); else boot();
})();
