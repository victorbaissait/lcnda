/**
 * 📤 Partager (Réglages → 📤 Partager) : une page qui explique les 6 façons (📦 Colis : app-colis.js) de montrer sa généalogie et mène à chacune.
 * Elle ne remplace rien : les 5 portes restent où elles sont (👪 Site familial, 📤 Partager avec la famille, 🌐 Mon site web,
 * 🖧 Plusieurs ordinateurs, 🧺 Paniers). Mode consultation et appareils invités : la page explique, sans boutons.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.maintenance = ext.maintenance || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A()?.toast ? A().toast(m, k) : null);
    const S = () => A().state;
    const TAB = 'partager';
    const readOnly = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const tab = t => { S().maintenanceTab = t; A().setModule('maintenance'); };

    function registerTab() {
        const tabs = A()?.defaultMaintenanceTabs;
        if (tabs && !tabs.some(t => t[0] === TAB)) tabs.push([TAB, '14d', '📤 Partager']);
    }
    /* « Chercher un réglage… » et 🧭 Je veux… trouvent la page par ces mots (app-maintenance.js MAINT_KEYWORDS) */
    const addWords = () => { const k = ext.maintKeywords; if (k && !k[TAB]) k[TAB] = 'partager montrer envoyer famille cousins site familial comptes de la famille lien à envoyer partager avec la famille mon site web mon site internet réseau de la maison plusieurs ordinateurs wifi panier envoyer un panier colis lcnda-colis cle usb'; };
    registerTab(); addWords(); document.addEventListener('DOMContentLoaded', () => { registerTab(); addWords(); }, {once: true});
    ext.openPartager = () => tab(TAB);

    /* [clé, icône, nom, pour qui, ce que ça fait, où c'est, ouvrir] */
    const WAYS = [
        ['comptes', '👪', 'Comptes de la famille', 'chacun voit et peut écrire',
            'Chaque cousin a son compte sur le site familial : il regarde l’arbre et propose des ajouts, que tu acceptes ou refuses.',
            'Réglages → 👪 Site familial', () => tab('site_familial')],
        ['lien', '📤', 'Un lien à envoyer', 'on regarde, sans compte',
            'Une copie en lecture seule (un fichier .zip) à envoyer : elle s’ouvre d’un double-clic, sans l’app ni internet. Les vivants restent cachés.',
            'Réglages → Exporter → 📤 Partager avec la famille', () => (ext.openFamilyShare ? ext.openFamilyShare() : tab('export'))],
        ['site', '🌐', 'Mon site web', 'public, sur Internet',
            'Un site à toi, avec ses pages et son modèle, que tout le monde peut lire une fois publié.',
            'Listes → 🛠️ Outils de modification → 🌐 Mon site web', () => (ext.openEditToolTab ? ext.openEditToolTab('website') : ext.shortcuts?.openTarget?.('tool:website'))],
        ['reseau', '📶', 'Réseau de la maison', 'sur une autre machine de la maison',
            'Les autres ordinateurs de la maison ouvrent cette généalogie par le wifi, jamais par internet, en lecture seule.',
            'Réglages → 🖧 Plusieurs ordinateurs', () => (ext.openReseauLocal ? ext.openReseauLocal() : tab('reseau_local'))],
        ['panier', '🧺', 'Envoyer un panier', 'à un compte de l’app',
            'Tu mets des fiches, des photos ou des sources dans un panier, puis tu l’envoies à un compte du site familial.',
            '🧺 Paniers → ⇪ Partager → Envoyer à un compte du site familial', () => (ext.connexions?.openBasketView ? ext.connexions.openBasketView() : A().setModule('paniers'))],
        ['colis', '📦', 'Un colis', 'à quelqu’un qui a l’app',
            'Un recueil, des photos, des vidéos, des textes, un panier… avec les vrais fichiers, dans un ou plusieurs fichiers .lcnda-colis à donner par clé USB ou par mail. Rien ne part par Internet.',
            'Réglages → 📤 Partager → 📦 Colis', () => (ext.colis?.openPage ? ext.colis.openPage() : tab('colis'))],
    ];

    ext.maintenance[TAB] = async () => {
        const ws = A().$('#workspace');
        const ro = readOnly();
        const help = esc(i18n('Six façons de montrer ta généalogie : choisis celle qui convient, le bouton t’y mène. Chacune garde sa place habituelle.'));
        const head = UI().pageHeader ? UI().pageHeader({icon: '📤', title: i18n('Partager'), help}) : `<h2>📤 ${esc(i18n('Partager'))}</h2>`;
        const cards = WAYS.map(([key, icon, name, who, what, where]) => `<article class="pt-card" data-pt-way="${key}">
            <div class="pt-head"><span class="pt-ic" aria-hidden="true">${icon}</span><div><h3>${esc(i18n(name))}</h3><p class="pt-who">${esc(i18n(who))}</p></div></div>
            <p class="pt-what">${esc(i18n(what))}</p>
            <p class="pt-where muted"><small>${esc(i18n(where))}</small></p>
            ${ro && key !== 'colis' ? '' : `<button type="button" class="button secondary pt-go" data-pt-go="${key}">${esc(i18n('↗ Ouvrir'))}</button>`}
        </article>`).join('');
        ws.innerHTML = `<section class="page pt-page" data-pt-page>${head}
            ${ro && UI().notice ? UI().notice('info', i18n('Mode consultation : on peut lire ces explications, mais rien ne se partage depuis cet appareil.')) : ''}
            <div class="pt-grid">${cards}</div></section>`;
        ws.querySelector('[data-pt-page]').addEventListener('click', e => {
            const b = e.target.closest('[data-pt-go]'); if (!b || (ro && b.dataset.ptGo !== 'colis')) return; // 📦 un colis se regarde aussi en consultation
            const w = WAYS.find(x => x[0] === b.dataset.ptGo);
            try { w?.[6](); } catch (err) { toast(err.message, 'error'); }
        });
    };
})();
