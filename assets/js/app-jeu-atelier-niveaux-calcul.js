/* LCNDA — 🛠 Atelier de niveaux : « 🔍 Chercher une solution » avec LE résolveur du jeu (celui du 💡), sans figer la page.
 * Dans un Worker : new Worker('…/app-jeu-atelier-niveaux-calcul.js') puis postMessage({id, part, lv, max, ms, urls}) ; urls : les moteurs
 * déjà chargés par la page (app-jeu-defis-moteur.js, app-jeu-cartons2-moteur.js, app-jeu-cartons3-moteur.js, avec leur ?v=), lus par
 * importScripts. Le bouton ⏹ Arrêter termine le Worker. Sans Worker (vieux navigateur), l'écran appelle run() lui-même, borné à 1,5 s.
 * → {id, path, full, n} : path = la solution (le moins de poussées), full = tout a été exploré (donc path null = impossible, prouvé).
 * Aucun réseau, rien n'est écrit. Node : require('./app-jeu-atelier-niveaux-calcul.js').run(part, lv, opts, engines).
 */
(function (root) {
    'use strict';
    /** le résolveur de la partie : partie 1 soko.search(s, max, ms) ; parties 2 et 3 search(s, {max, ms}) (avec la limite de poussées en partie 2) */
    function run(part, lv, {max = 1500000, ms = 30000} = {}, E) {
        if (part === 1) { const s = E.p1.parse(lv), r = E.p1.search(s, max, ms); return {path: r.path, full: !!r.full, n: r.n || 0}; }
        if (part === 2) { const s = E.p2.parse(lv), r = E.p2.search(s, {max, ms, maxPushes: Number(lv.pushes) || 0}); return {path: r.path, full: !!r.full, n: r.n || 0}; }
        const s = E.p3.parse(lv), r = E.p3.search(s, {max, ms}); return {path: r.path, full: !!r.full, n: r.n || 0};
    }
    const inWorker = typeof importScripts === 'function' && typeof window === 'undefined' && typeof self !== 'undefined';
    if (inWorker) {
        self.onmessage = e => {
            const {id, part, lv, max, ms, urls} = e.data || {};
            try {
                (Array.isArray(urls) ? urls : []).forEach(u => { if (typeof u === 'string' && new URL(u, self.location.href).origin === self.location.origin) importScripts(u); });
                const E = {p1: self.LCNDA_DEFIS?.soko, p2: self.LCNDA_CARTONS2, p3: self.LCNDA_CARTONS3};
                self.postMessage({id, ...run(Number(part), lv, {max, ms}, E)});
            } catch (er) { self.postMessage({id, error: String(er && er.message || er)}); }
        };
        return;
    }
    const API = {run};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_ATELIER_CALC = API;
})(typeof window !== 'undefined' ? window : globalThis);
