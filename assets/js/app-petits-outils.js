/* LCNDA — 🧰 Petits outils (maquette approuvée : docs/design/petits-outils.html, partie 1).
 *  Une seule fenêtre qui RASSEMBLE les petits outils, avec 🔍 recherche et ⭐ favoris (ils remontent en tête). Les outils qui existaient
 *  déjà ne bougent pas : la page les montre et y emmène (calculette, convertisseur d'autrefois, doublons d'images, comparer deux photos,
 *  mesurer, scanner, capture d'écran, minuteur, distances, signatures…). Un outil absent de cette installation n'est pas montré
 *  (jamais de lien mort). Les nouveaux : 🎞 Faiseur de GIF, 😂 Mèmes, 🔤 Outils texte (app-petits-outils-*.js), et ceux des autres
 *  fichiers, qui s'inscrivent eux-mêmes :
 *
 *    ext.petitsOutils.add({key, group, icon, title, desc, open(anchor), when?(), ro?, guest?, words?})
 *      group : 'images' (🖼 Images et sons) · 'fichiers' (📁 Fichiers) · 'textes' (🔤 Textes et codes) · 'calculs' (🧮 Calculs et temps)
 *              · autre chose → « 🧰 Autres » ; desc : une ligne ; when() → false : pas montré ; ro: true → pas en consultation 🔒 ;
 *              guest: false → jamais en consultation ni pour un appareil invité ; words : mots en plus pour la recherche.
 *    Un fichier chargé AVANT celui-ci peut préparer la file : (LCNDA_EXT.petitsOutils ||= {_pending: [], add(o) { this._pending.push(o); }}).add({…})
 *    ext.petitsOutils.open({q}) ouvre la fenêtre ; .list() rend les outils montrables ; .isFav(key) / .toggleFav(key).
 *
 *  Entrées : Listes → 🛠️ Outils de modification (« 🧰 Petits outils »), le carré 🧰 de la barre du haut (caché au départ, comme les
 *  autres : Réglages → Apparence → « Boutons en haut à droite »), la recherche rapide ⌘K (outil « petits_outils »), tout élément
 *  [data-petits-outils-open] (valeur = une recherche). Réglage : genealogie-petits-outils {fav: [clés], gif: {…}, meme: {…}, texte: {…}}.
 *  Rien n'est envoyé en ligne. Styles : assets/css/petits-outils.css. Essai : tests/test-petits-outils-a.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const KEY = 'genealogie-petits-outils';
    const readOnly = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    /** les réglages d'un outil (gif, meme, texte…) dans la même clé */
    const getPart = part => { const v = prefs()[part]; return v && typeof v === 'object' ? v : {}; };
    const setPart = (part, val) => { try { const p = prefs(); p[part] = {...(p[part] || {}), ...val}; localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} };
    const favs = () => (Array.isArray(prefs().fav) ? prefs().fav.filter(k => typeof k === 'string') : []);
    const isFav = k => favs().includes(k);
    const toggleFav = k => { try { const p = prefs(), f = favs(); p.fav = f.includes(k) ? f.filter(x => x !== k) : [...f, k].slice(-40); localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} return isFav(k); };

    const GROUPS = [['images', '🖼 Images et sons'], ['fichiers', '📁 Fichiers'], ['textes', '🔤 Textes et codes'], ['calculs', '🧮 Calculs et temps'], ['autres', '🧰 Autres']];
    const REG = [];
    function add(o) {
        if (!o || typeof o.key !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(o.key) || typeof o.open !== 'function') return false;
        const i = REG.findIndex(x => x.key === o.key), item = {group: 'autres', icon: '🧰', title: o.key, desc: '', ...o};
        if (!GROUPS.some(([g]) => g === item.group)) item.group = 'autres';
        if (i >= 0) REG[i] = item; else REG.push(item);
        return true;
    }
    const shown = o => { try { if (o.when && !o.when()) return false; } catch (_) { return false; } if (readOnly() && (o.ro || o.guest === false)) return false; return true; };
    const list = () => REG.filter(shown);

    /* ═════ les outils qui existaient déjà : on les montre, on y emmène (rien n'est recréé) ═════ */
    const C = () => ext.carres;
    /** un carré de la barre du haut (app-carres-plus.js) : son petit panneau, posé sous le carré s'il est affiché, sinon en haut à droite */
    const carre = id => ({when: () => !!C()?.byId?.(id), open: () => { const o = C().byId(id), el = C().elOf?.(id); const anchor = el && el.getClientRects().length ? el : document.getElementById('lc-cr-more') || document.querySelector('.topbar .topbar-meta'); return o.go(anchor, el); }});
    const af = tab => ({when: () => !!ext.autrefois?.open, open: () => ext.autrefois.open({tab})});
    [
        {key: 'calculette', group: 'calculs', icon: '🧮', title: 'Calculette', desc: 'Simple, scientifique, courbes, Sosa, Pâques, pouvoir d’achat', when: () => !!ext.calculator?.open, open: () => ext.calculator.open(), words: 'calcul sosa paques'},
        {key: 'dates', group: 'calculs', icon: '📅', title: 'Convertisseur de dates', desc: 'Calendrier républicain ↔ grégorien, julien, hébraïque, hégirien', ...af('calendrier'), words: 'republicain julien an calendrier'},
        {key: 'monnaies', group: 'calculs', icon: '🪙', title: 'Monnaies et mesures anciennes', desc: 'Livres, sous, deniers en euros d’aujourd’hui ; aune, toise, arpent…', ...af('argent'), words: 'argent livre sou denier aune toise arpent setier mesure'},
        {key: 'calendrier_plus', group: 'calculs', icon: '📆', title: 'Jour de la semaine, écart entre deux dates', desc: 'Âge ↔ naissance, saint du jour, fêtes mobiles, générations', when: () => !!ext.calendarMore && !readOnly(), open: () => { Object.assign(A().state || {}, {maintenanceTab: 'calendar_measures'}); A().persistUiState?.(); return A().setModule?.('maintenance'); }, words: 'jour semaine ecart age paques saint'},
        {key: 'age', group: 'calculs', icon: '🔢', title: 'Âge rapide', desc: 'L’âge entre deux dates, « vers 1870 » compris', ...carre('age')},
        {key: 'distances', group: 'calculs', icon: '🧭', title: 'Distances entre lieux', desc: 'Et le temps de trajet d’autrefois : à pied, à cheval, en diligence', when: () => !!ext.cartesOutils?.openTravel, open: () => ext.cartesOutils.openTravel(), words: 'trajet km route'},
        {key: 'minuteur', group: 'calculs', icon: '⏱', title: 'Minuteur de recherche', desc: '25 min de travail, 5 min de pause', ...carre('minuteur'), words: 'pomodoro temps'},
        {key: 'doublons_images', group: 'images', icon: '👯', title: 'Doublons d’images', desc: 'Les mêmes photos rangées plusieurs fois, même retouchées', when: () => !!ext.openImageDuplicates, open: () => ext.openImageDuplicates(), ro: true, words: 'double photo'},
        {key: 'comparer_photos', group: 'images', icon: '🔍', title: 'Comparer deux photos', desc: 'Côte à côte, rideau, fondu, différences', when: () => !!ext.openPhotoCompare, open: () => ext.openPhotoCompare(), words: 'rideau avant apres'},
        {key: 'mesurer', group: 'images', icon: '📏', title: 'Mesurer sur une image', desc: 'Longueurs et surfaces sur un plan ou une photo', when: () => !!ext.openImageMeasure, open: () => ext.openImageMeasure(), ro: true, words: 'plan cadastre surface'},
        {key: 'capture', group: 'images', icon: '📸', title: 'Capture d’écran', desc: 'Capturer l’écran et le ranger dans les médias', ...carre('capture'), ro: true},
        {key: 'loupe', group: 'images', icon: '🔍', title: 'Loupe d’écran', desc: 'Grossir ce qui est sous la souris', ...carre('loupe'), words: 'zoom agrandir'},
        {key: 'collage', group: 'images', icon: '🖼', title: 'Collage et planche de photos', desc: 'Plusieurs photos sur une même image', when: () => !!ext.openCollage, open: () => ext.openCollage({}), ro: true, words: 'planche mosaique'},
        {key: 'signatures', group: 'images', icon: '✒️', title: 'Signatures et sceaux', desc: 'Redessiner une signature, un sceau, un monogramme', when: () => !!ext.openSeals, open: () => ext.openSeals(), ro: true, words: 'sceau monogramme'},
        {key: 'scanner', group: 'fichiers', icon: '📠', title: 'Scanner de documents', desc: 'Une photo de page → un document droit et net', when: () => !!ext.openDocScanner, open: () => ext.openDocScanner(), ro: true, words: 'scan page redresser'},
        {key: 'revelateur', group: 'fichiers', icon: '🔦', title: 'Révélateur d’acte', desc: 'Faire ressortir une écriture pâle ou effacée', when: () => !!ext.openRevealer, open: () => ext.openRevealer(), ro: true, words: 'encre pale lire'},
        {key: 'mots_anciens', group: 'textes', icon: '📖', title: 'Mots anciens et abréviations', desc: 'Latin des actes, vieux mots, métiers d’autrefois', when: () => !!ext.readingAid?.open, open: () => ext.readingAid.open({}), words: 'latin dictionnaire abreviation'},
        {key: 'caracteres', group: 'textes', icon: 'Ω', title: 'Caractères spéciaux', desc: '⚭ † ° ſ « » … à copier', ...carre('caracteres'), words: 'symbole copier'},
        {key: 'qr_ecran', group: 'textes', icon: '▦', title: 'QR code de l’écran', desc: 'Rouvrir cet écran sur un appareil de la maison', ...carre('qr'), words: 'qr code'},
    ].forEach(add);

    /* ═════ la fenêtre ═════ */
    const card = o => { const fav = isFav(o.key);
        return `<div class="po-tool" data-po-key="${esc(o.key)}"><button type="button" class="po-tool-go" data-po-open="${esc(o.key)}"><span class="po-tool-ico" aria-hidden="true">${esc(o.icon)}</span><b>${esc(T(o.title))}</b><small>${esc(T(o.desc || ''))}</small></button>`
            + `<button type="button" class="po-star${fav ? ' is-on' : ''}" data-po-fav="${esc(o.key)}" aria-pressed="${fav}" aria-label="${esc(fav ? T('Retirer « {t} » des favoris', {t: T(o.title)}) : T('Mettre « {t} » en favori', {t: T(o.title)}))}" title="${esc(fav ? T('Retirer des favoris') : T('Mettre en favori'))}">${fav ? '⭐' : '☆'}</button></div>`; };
    function open({q = ''} = {}) {
        document.querySelector('dialog.po-hub')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal po-hub po-dlg'; dlg.dataset.noFoot = '1'; dlg.setAttribute('aria-labelledby', 'po-hub-h');
        dlg.innerHTML = `<div class="po-head"><h2 id="po-hub-h">🧰 ${esc(T('Petits outils'))}</h2><span class="spacer"></span><button type="button" class="icon-button" data-po-close aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="po-body"><p class="muted po-sub">${esc(T('Tout sous la main : un clic ouvre l’outil là où il est. ⭐ met un outil en tête.'))}</p>
            <input type="search" class="po-search" data-po-q placeholder="${esc(T('🔍 Chercher un outil… (ex. « romain », « gif », « qr »)'))}" aria-label="${esc(T('Chercher un outil'))}">
            <div data-po-list aria-live="polite"></div></div>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), qi = $('[data-po-q]');
        qi.value = q;
        const paint = () => {
            const words = fold(qi.value).split(/\s+/).filter(Boolean), all = list();
            const hit = o => { const hay = fold([T(o.title), T(o.desc || ''), o.title, o.desc, o.words || '', o.key].join(' ')); return words.every(w => hay.includes(w)); };
            const rows = all.filter(hit), fv = rows.filter(o => isFav(o.key));
            let html = fv.length ? `<div class="po-grp">⭐ ${esc(T('Mes favoris'))}</div><div class="po-tools">${fv.map(card).join('')}</div>` : '';
            GROUPS.forEach(([g, l]) => { const r = rows.filter(o => o.group === g && !isFav(o.key)); if (r.length) html += `<div class="po-grp">${esc(T(l))}</div><div class="po-tools">${r.map(card).join('')}</div>`; });
            $('[data-po-list]').innerHTML = html || (A().empty ? A().empty(T('Aucun outil ne correspond à « {q} ».', {q: qi.value})) : `<p class="muted">${esc(T('Aucun outil ne correspond à « {q} ».', {q: qi.value}))}</p>`);
        };
        qi.addEventListener('input', paint);
        dlg.addEventListener('click', async e => {
            if (e.target === dlg || e.target.closest('[data-po-close]')) return dlg.close();
            const f = e.target.closest('[data-po-fav]'); if (f) { const k = f.dataset.poFav, on = toggleFav(k); paint(); dlg.querySelector(`[data-po-fav="${CSS.escape(k)}"]`)?.focus(); toast(on ? T('Mis en favori : il remonte en tête.') : T('Retiré des favoris.')); return; }
            const b = e.target.closest('[data-po-open]'); if (!b) return;
            const o = REG.find(x => x.key === b.dataset.poOpen); if (!o || !shown(o)) return;
            dlg.close();
            try { await o.open(b); } catch (err) { toast(err?.message || String(err), 'error'); }
        });
        dlg.addEventListener('contextmenu', e => { // K14 : clic droit sur un outil → le menu de l'app (ouvrir, favori)
            const t = e.target.closest('.po-tool'); if (!t || !UI().contextMenu) return; e.preventDefault();
            const k = t.dataset.poKey, o = REG.find(x => x.key === k); if (!o) return;
            UI().contextMenu(e, [{key: 'open', icon: '↗', label: T('Ouvrir'), run: () => t.querySelector('[data-po-open]').click()}, {key: 'fav', icon: isFav(k) ? '☆' : '⭐', label: isFav(k) ? T('Retirer des favoris') : T('Mettre en favori'), run: () => { toggleFav(k); paint(); }}], {title: `${o.icon} ${T(o.title)}`, id: 'petits-outils:outil'});
        });
        dlg.addEventListener('close', () => dlg.remove());
        paint(); dlg.showModal(); setTimeout(() => qi.focus(), 20);
        return dlg;
    }

    const prev = ext.petitsOutils;
    ext.petitsOutils = {add, list, open, isFav, toggleFav, getPart, setPart, readOnly, GROUPS, KEY, all: () => REG.slice()};
    [...(Array.isArray(prev?._pending) ? prev._pending : []), ...(Array.isArray(ext.petitsOutilsQueue) ? ext.petitsOutilsQueue : [])].forEach(add); // inscrits avant ce fichier (file _pending, ou ext.petitsOutilsQueue)

    document.addEventListener('click', e => { const b = e.target.closest?.('[data-petits-outils-open]'); if (b) { e.preventDefault(); open({q: b.dataset.petitsOutilsOpen || ''}); } });
    // 🧰 le carré de la barre du haut (app-carres.js), caché au départ comme les autres
    ext.carres?.reg?.({id: 'petits_outils', icon: '🧰', label: 'Petits outils', tip: 'Petits outils : calculette, dates, GIF, mèmes, comparer des textes… avec recherche et ⭐ favoris', group: 'Petits outils', go: () => open()});
})();
