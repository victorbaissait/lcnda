/* LCNDA — 📱 le site EXPORTÉ installable et lisible hors ligne (service worker copié dans le site sous le nom sw.js par
 * lib/website_avance_b.php ; jamais chargé par l'app elle-même). Le cache porte l'empreinte de l'export : un site republié
 * (autre empreinte) remplace l'ancien cache. Seulement les fichiers du site (même origine) ; rien d'autre n'est gardé. */
'use strict';
var VERSION = "__LCNDA_VERSION__";
var FILES = ["__LCNDA_FILES__"];
var CACHE = 'lcnda-site-' + VERSION;
self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(CACHE).then(function (c) {
        return Promise.all(FILES.map(function (f) { return c.add(new Request(f, {cache: 'reload'})).catch(function () { /* un fichier manquant n'empêche pas le reste */ }); }));
    }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
    e.waitUntil(caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k.indexOf('lcnda-site-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
    var r = e.request;
    if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
    e.respondWith(caches.open(CACHE).then(function (c) {
        return c.match(r, {ignoreSearch: true}).then(function (hit) {
            if (hit) return hit;
            return fetch(r).then(function (res) { if (res && res.status === 200 && res.type === 'basic') c.put(r, res.clone()).catch(function () { /* disque plein : la page s'affiche quand même */ }); return res; }) // 206 (morceau de vidéo) : jamais gardé
                .catch(function () { return r.mode === 'navigate' ? c.match('./') : Response.error(); });
        });
    }));
});
