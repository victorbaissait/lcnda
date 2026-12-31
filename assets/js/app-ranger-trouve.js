/* LCNDA — 📚 « Ranger ce qu'on a trouvé » : ce qui reste chargé au démarrage (petit) — l'entrée de Listes (Recherche et organisation),
 * la barre des quatre parties, ⌘K, 🧭 Je veux…, et l'ouverture depuis les autres écrans : LCNDA_EXT.rangerTrouve.open(partie, opts).
 *   🗂 ensemble    : tout donné d'un coup, même mélangé ; l'app trie et mène d'une étape à l'autre (heritage-ranger-ensemble.js) ;
 *   📄 document    : un livre, un rapport, un article (PDF, Word…) lu sur place, ses infos proposées avec la page et la phrase
 *                    (app-document-lu-core.js, heritage-document-lu.js, lib/document_lu.php) ;
 *   📚 registre    : les noms d'un registre relevés par quelqu'un + les photos → un recueil vérifié pas à pas
 *                    (app-registre-entier-core.js, heritage-registre-entier.js, lib/registre_entier.php) ;
 *   🧩 trouvailles : ce qu'une conversation (une IA, un cousin) a trouvé, vérifié ligne par ligne
 *                    (app-trouvailles-core.js, heritage-trouvailles.js, lib/trouvailles.php).
 * Chaque partie est chargée à sa première ouverture : LCNDA_LAZY.load('rangerEnsemble' | 'documentLu' | 'registreEntier' | 'trouvailles') ; elle se
 * présente par LCNDA_EXT.rangerParts.<partie> = {render(box, opts)}. Rien ne part sur Internet ; rien n'est ajouté sans vérification.
 * Maquette validée : docs/design/ranger-ce-que-l-ia-a-trouve.html. Essai : tests/test-ranger-trouve.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const LIST = 'ranger_trouve';
    /** [partie, icône, titre, groupe chargé à la demande, ce qu'on y fait] */
    const PARTS = [
        ['ensemble', '🗂', 'Tout d’un coup', 'rangerEnsemble', 'Donne tout ce que tu as, même mélangé : l’app trie, et te dit quoi faire avec quoi.'],
        ['document', '📄', 'Un document', 'documentLu', 'L’app lit le document et propose seulement ce qui y est écrit, page et phrase à l’appui.'],
        ['registre', '📚', 'Tout un registre', 'registreEntier', 'Un relevé de noms et les photos des pages font un recueil, que tu vérifies pas à pas.'],
        ['trouvailles', '🧩', 'Des trouvailles', 'trouvailles', 'Ce qu’une IA ou un cousin a trouvé arrive ligne par ligne : tu vérifies, c’est rangé.']];
    const partOf = k => PARTS.find(p => p[0] === k) || PARTS[0];
    ext.rangerParts = ext.rangerParts || {};
    const KEY = 'genealogie-ranger-trouve'; // la dernière partie ouverte (sur cet ordinateur)
    const last = () => { try { return partOf(localStorage.getItem(KEY) || '')[0]; } catch (_) { return PARTS[0][0]; } };
    let go = null;

    async function ensure(part) {
        const p = partOf(part); if (ext.rangerParts[p[0]]?.render) return true;
        const ok = window.LCNDA_LAZY?.load ? await window.LCNDA_LAZY.load(p[3]) : false;
        return ok && !!ext.rangerParts[p[0]]?.render;
    }
    /** ouvrir une partie ; opts est donné tel quel à la partie (ex. {media: 12} · {doc: 3} · {person: 8} · {recueil: 5}) */
    function open(part = '', opts = {}) {
        const st = A().state; if (!st) return;
        const k = partOf(part || last())[0]; go = {part: k, opts};
        try { localStorage.setItem(KEY, k); } catch (_) {}
        st.listType = LIST;
        if (st.module === 'listes') { A().renderSidebar?.(); render(++st.workspaceToken); } else A().setModule?.('listes');
    }
    async function render(token) {
        const w = document.getElementById('workspace'); if (!w) return;
        const want = go || {part: last(), opts: {}}; go = null; const p = partOf(want.part);
        const head = UI().pageHeader ? UI().pageHeader({title: '📚 ' + T('Ranger ce qu’on a trouvé'), help: esc(T(p[4]))}) : `<h1>📚 ${esc(T('Ranger ce qu’on a trouvé'))}</h1><p>${esc(T(p[4]))}</p>`;
        /* data-i18n-off : tout ce qui vient de l’app est déjà traduit ici (T) ; ce que dit le document (un prénom « Rose », un nom « Berger ») reste écrit comme il est */
        w.innerHTML = `<section class="page rgx-page" data-rgx-part="${p[0]}">${head}<div class="rgx-tabs" role="tablist" aria-label="${esc(T('Ce que tu as'))}">${PARTS.map(x => `<button type="button" role="tab" class="button${x[0] === p[0] ? '' : ' secondary'}" data-rgx-go="${x[0]}" aria-selected="${x[0] === p[0]}">${x[1]} ${esc(T(x[2]))}</button>`).join('')}</div><div class="rgx-plan" data-rgx-plan role="group" aria-label="${esc(T('Les étapes'))}" hidden></div><div class="rgx-body" data-rgx-body data-i18n-off>${UI().spinner ? UI().spinner(T('Ouverture…')) : ''}</div></section>`;
        ext.rangerEnsemble?.barre?.(w.querySelector('[data-rgx-plan]'), p[0]);
        const stale = () => token !== undefined && token !== A().state?.workspaceToken;
        const ok = await ensure(p[0]); if (stale()) return;
        const box = w.querySelector('[data-rgx-body]'); if (!box) return;
        if (!ok) { box.innerHTML = UI().notice ? UI().notice('error', T('Cet écran n’a pas pu se charger. Recharge la page.')) : esc(T('Cet écran n’a pas pu se charger. Recharge la page.')); return; }
        box.innerHTML = '';
        return ext.rangerParts[p[0]].render(box, want.opts || {}, {token, stale});
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-rgx-go]'); if (b && b.getAttribute('aria-selected') !== 'true') open(b.dataset.rgxGo); });
    /* les autres écrans ouvrent la page par un simple bouton : data-rgx-open="ensemble" (Documents, Sources, Journal, Visites d'archives, Courriers, une enquête, un recueil, une fiche, un dépouillement, un dossier de personnes, un panier…) */
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-rgx-open]'); if (!b || RO()) return; e.preventDefault(); const d = b.closest('dialog[open]'), z = b.dataset; if (d) d.close(); open(z.rgxOpen, {porte: 1, person: Number(z.rgxPerson) || 0, name: z.rgxName || '', inv: Number(z.rgxInv) || 0, recueil: Number(z.rgxRecueil) || 0, title: z.rgxTitle || ''}); });
    /** ctx : d'où l'on vient, pour ranger au bon endroit : {person, name} une fiche · {inv, title} une enquête · {recueil, title} un recueil (ses photos sont déjà là) */
    const porte = (cls = 'button secondary', ctx = {}, ico = false) => (RO() ? '' : `<button type="button" class="${cls}" data-rgx-open="ensemble"${Object.entries(ctx).map(([k, v]) => (v ? ` data-rgx-${k}="${esc(v)}"` : '')).join('')} title="${esc(T('Photos, PDF, page web, tableau : l’app trie, et relie chaque photo à ce qu’on en dit.'))}"${ico ? ` aria-label="${esc(T('Ranger ce qu’on a trouvé'))}"` : ''}>📚${ico ? '' : ` ${esc(T('Ranger ce qu’on a trouvé'))}`}</button>`);
    /** des fichiers de plusieurs sortes, donnés ensemble : des photos et ce qui en parle (la fenêtre d'import le propose alors) */
    const SORTES = [/\.(jpe?g|png|webp|tiff?|heic|heif|bmp|avif)$/i, /\.(pdf|docx|odt|rtf|html?)$/i, /\.(xlsx|xlsm|ods|csv|tsv)$/i];
    const meles = files => !RO() && SORTES.filter(re => [...(files || [])].some(f => re.test(f.name))).length > 1;
    ext.rangerTrouve = {open, ensure, render, PARTS, LIST, RO, porte, meles};

    /* ═════════ Listes ═════════ */
    function register() {
        const L = A().defaultListTypes; if (!Array.isArray(L)) return false;
        if (!L.some(x => x[0] === LIST)) L.push([LIST, '10d', '📚 Ranger ce qu’on a trouvé']);
        const g = (ext.listGroupDefaults || []).find(x => x[0] === 'g_research'); if (g && !g[3].includes(LIST)) g[3].unshift(LIST);
        let f = ext.listHandler; for (let n = 0; f && n < 80; n++, f = f._prev) if (f._rgx) return true;
        const prev = ext.listHandler, h = type => (type === LIST ? (tok => render(tok)) : prev?.(type) || null); h._rgx = true; h._prev = prev; ext.listHandler = h;
        return true;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});
    document.addEventListener('DOMContentLoaded', () => { setTimeout(register, 0); setTimeout(register, 1500); setTimeout(register, 4000); }, {once: true});

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    const WORDS = {ensemble: 'tout ensemble melange combiner photos pdf html page web zip dossier excel plusieurs fichiers trier relier', document: 'document pdf word livre rapport article lire extraire infos phrase page verifier', registre: 'registre recueil releve tableau excel photos noms prisonniers matricule association livre transcription', trouvailles: 'trouvailles ia claude chatgpt cousin conversation coller importer verifier'};
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length || RO()) return [];
        return PARTS.filter(p => w.every(x => fold(`${T(p[2])} ${p[2]} ${WORDS[p[0]]} ${T('Ranger ce qu’on a trouvé')} ranger trouve`).includes(x))).map(p => ({label: `${p[1]} ${T(p[2])}`, hint: T('Listes · Ranger ce qu’on a trouvé'), go: () => open(p[0])}));
    }
    /* 📚 les noms d'un registre relevé : la bonne photo, la zone allumée (lib/registre_entier.php : rgt_search) */
    let sansNoms = 0; // aucun registre dans la base : on ne redemande pas pendant cinq minutes (remis à zéro quand un registre est fabriqué)
    const noms = async q => { if (fold(q).trim().length < 3 || Date.now() < sansNoms) return []; const d = await A().api('rgt_search', {q, max: 6}); if (d.aucun) sansNoms = Date.now() + 3e5; return (d.noms || []).map(n => ({label: '📚 ' + [n.nom, n.prenom].filter(Boolean).join(' '), hint: [n.titre, n.page || (n.num ? T('Page {n}', {n: n.num}) : '')].filter(Boolean).join(' · '), go: () => open('registre', {ligne: n.id})})); };
    ext.rangerTrouve.neuf = () => { sansNoms = 0; };
    ext.quickSearchProviders = ext.quickSearchProviders || []; [provider, noms].forEach(f => { if (!ext.quickSearchProviders.includes(f)) ext.quickSearchProviders.push(f); });
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('rgx_ensemble', 'saisir', '🗂', 'Combiner des photos, un PDF, une page web et un tableau', 'Donne tout d’un coup, même mélangé : l’app dit ce qui va avec quoi, puis relie chaque photo à ce qu’on en dit.', ['Listes', '📚 Ranger ce qu’on a trouvé', '🗂 Tout d’un coup'], {act: ['ajouter', 'importer'], obj: ['document'], ro: false, words: WORDS.ensemble, phrases: ['combiner des photos et un pdf', 'ranger un dossier de fichiers', 'relier un pdf à des photos'], go: () => open('ensemble')}),
        H('rgx_document', 'saisir', '📄', 'Lire un document et ranger ce qui y est écrit', 'Un livre, un rapport, un article (PDF, Word…) : l’app propose chaque info avec sa page et sa phrase, tu vérifies, tu ranges.', ['Listes', '📚 Ranger ce qu’on a trouvé', '📄 Un document'], {act: ['ajouter', 'importer'], obj: ['document'], ro: false, words: WORDS.document, phrases: ['lire un livre', 'extraire les infos d’un document', 'ranger un rapport'], go: () => open('document'), target: 'list:ranger_trouve', module: 'listes'}),
        H('rgx_registre', 'saisir', '📚', 'Faire un recueil avec des photos et un tableau de noms', 'Le relevé d’un registre ou d’un livre, fait par quelqu’un, une association, une IA ou toi : le recueil se fait tout seul, tu vérifies pas à pas.', ['Listes', '📚 Ranger ce qu’on a trouvé', '📚 Tout un registre'], {act: ['ajouter', 'importer'], obj: ['document'], ro: false, words: WORDS.registre, phrases: ['tout un registre', 'photos et tableau', 'recueil tout seul'], go: () => open('registre'), target: 'list:ranger_trouve', module: 'listes'}),
        H('rgx_trouvailles', 'saisir', '🧩', 'Ranger ce qu’une IA ou un cousin a trouvé', 'Colle la réponse : chaque info est vérifiée ligne par ligne avant d’entrer dans l’app.', ['Listes', '📚 Ranger ce qu’on a trouvé', '🧩 Des trouvailles'], {act: ['ajouter', 'importer'], obj: ['personne'], ro: false, words: WORDS.trouvailles, phrases: ['ce que l’ia a trouvé', 'coller une réponse', 'ranger les trouvailles'], go: () => open('trouvailles'), target: 'list:ranger_trouve', module: 'listes'}),
    ]);

    /* ═════════ 🧩 sur la fiche : la marque « 🤖 à vérifier » (api.php : detail.trouvailles) et le menu ⋯ ═════════ */
    (ext.afterPerson = ext.afterPerson || []).push(d => { if (d?.trouvailles?.length && !RO()) ensure('trouvailles').then(ok => { if (ok) ext.trouvailles?.mark?.(d); }); });
    const keyOn = () => { try { return JSON.parse(localStorage.getItem('genealogie-trouvailles') || '{}')?.cle === true; } catch (_) { return false; } };
    const more = f => (ext.personMoreItems = ext.personMoreItems || []).push(d => (Number(d?.person?.id) && d.person.kind !== 'animal' && !RO() ? f(Number(d.person.id)) : null));
    more(id => ({key: 'trouvailles', icon: '🧩', label: T('Ranger des trouvailles…'), run: () => open('trouvailles', {person: id})}));
    more(id => (keyOn() ? {key: 'trouvailles-cle', icon: '🔍', label: T('Chercher avec l’IA…'), run: async () => { if (await ensure('trouvailles')) ext.trouvailles?.search?.(id); }} : null));
})();
