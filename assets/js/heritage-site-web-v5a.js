/* LCNDA — 🌐 Mon site web → « 🌳 Site familial complet » (ajouts v5a ; serveur : lib/website_v5a.php). L'app fabrique un .zip :
 * elle ne met rien en ligne elle-même.
 *  138 une page pour chaque personne qui peut paraître + l'index des noms ; 139 recherche dans le site (index local) ;
 *  140 sitemap.xml, robots.txt (« ne pas indexer » possible), favicon, balises Open Graph ; 141 🔒 verrou par mot de passe
 *  (chiffrement dans le navigateur, dit tel quel : ce qu'il protège et ce qu'il ne protège pas) ; 142 mentions légales (modèle
 *  à remplir, pas un conseil juridique) ; 143 les langues de l'app ; 144 actualités + flux RSS ; 145 QR code du site.
 * Jamais une personne vivante, confidentielle ou peut-être vivante, ni un événement confidentiel : ni page, ni index, ni
 * recherche, ni sitemap, ni RSS, ni Open Graph (règles du serveur). Rien en consultation (kiosque, invités).
 * Réglages du site : site.v5a (enregistrés avec le site) ; réglages perso : clé « genealogie-site-v5a ». Essai : tests/test-outils-v5a.js
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return root.LCNDA_I18N ? root.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const KEY = 'genealogie-site-v5a';
    const pref = () => { try { const o = JSON.parse(root.localStorage?.getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { root.localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'], ['nl', 'Nederlands']];
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d);
    let uidN = 0; const nid = () => 'n' + Date.now().toString(36) + (++uidN).toString(36);

    /* ═════ calculs purs ═════ */
    /** l'adresse du site : http(s), 200 octets au plus, sans espace ni guillemet ; se termine par « / » */
    function siteUrl(u) {
        const s = String(u ?? '').trim(); if (!s) return '';
        if (!/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?(\/[A-Za-z0-9._~%/-]*)?$/i.test(s)) return null;
        const n = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : s.length; return n <= 200 ? s.replace(/\/+$/, '') + '/' : null;
    }
    const DEF = () => ({people: true, search: true, url: '', robots: 'index', sitemap: true, favicon: true, favColor: '#7a2a2a', og: true, ogImage: '', lock: false, rss: true, qr: false, portraits: true,
        legal: {on: false, owner: '', contact: '', host: '', hostAddr: '', extra: ''}, langs: [], news: []});
    /** les réglages tels que le serveur les garde (le serveur revérifie tout) */
    function clean(v) {
        const d = DEF(), o = v && typeof v === 'object' ? v : {};
        const out = {...d, ...Object.fromEntries(Object.entries(o).filter(([k]) => k in d))};
        ['people', 'search', 'sitemap', 'favicon', 'og', 'lock', 'rss', 'qr', 'portraits'].forEach(k => { out[k] = !!out[k]; });
        out.url = siteUrl(out.url) || ''; out.robots = out.robots === 'noindex' ? 'noindex' : 'index'; out.favColor = hex(out.favColor, d.favColor);
        out.ogImage = typeof out.ogImage === 'string' && /^[A-Za-z0-9._%\-/]{1,240}$/.test(out.ogImage) && !out.ogImage.includes('..') ? out.ogImage : '';
        out.legal = {...d.legal, ...(o.legal && typeof o.legal === 'object' ? o.legal : {})}; out.legal.on = !!out.legal.on;
        ['owner', 'contact', 'host', 'hostAddr', 'extra'].forEach(k => { out.legal[k] = String(out.legal[k] ?? '').slice(0, k === 'extra' ? 4000 : 300); });
        out.langs = (Array.isArray(o.langs) ? o.langs : []).filter(l => LANGS.some(([c]) => c === l)).filter((l, i, a) => a.indexOf(l) === i);
        out.news = (Array.isArray(o.news) ? o.news : []).filter(n => n && typeof n === 'object').slice(0, 100).map(n => ({id: /^[a-z0-9-]{1,40}$/.test(n.id || '') ? n.id : nid(), date: /^\d{4}-\d\d-\d\d$/.test(n.date || '') ? n.date : new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), title: String(n.title ?? '').slice(0, 160), text: String(n.text ?? '').slice(0, 6000)}));
        return out;
    }
    /** les cases du QR code (lignes de 0 et 1), envoyées au serveur qui dessine lui-même le SVG */
    function qrRows(url) {
        const u = siteUrl(url); if (!u || !ext.qr?.encode) return null;
        try { return ext.qr.encode(u).modules.map(r => r.map(b => (b ? '1' : '0')).join('')); } catch (_) { return null; }
    }

    /* ═════ l'interface ═════ */
    const CSS = `.sw5 .sw5-sec{border:2px solid var(--ink,#080808);border-radius:0;box-shadow:4px 4px 0 var(--blue,#055dff);padding:12px;margin:0 0 14px;background:var(--panel,#fff);min-width:0}
.sw5 .sw5-sec>h3{margin:0 0 8px;font-size:15px}.sw5 .sw5-f{display:grid;gap:4px;margin:0 0 10px;min-width:0}.sw5 .sw5-f>span{font-weight:600;font-size:13px}
.sw5 .sw5-f input:not([type=checkbox]):not([type=radio]),.sw5 .sw5-f select,.sw5 .sw5-f textarea{width:100%;min-width:0;box-sizing:border-box;border:2px solid var(--ink,#080808);border-radius:0;padding:6px 8px;font:inherit;background:var(--surface,#fff);color:inherit}
.sw5 .sw5-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.sw5 .sw5-row>*{min-width:0}.sw5 .sw5-g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 12px}
.sw5 .sw5-note{font-size:12.5px;color:var(--muted,#6d6d6d);margin:0 0 8px}.sw5 .sw5-honest{border-left:4px solid #c77700;background:rgba(199,119,0,.08);padding:8px 10px;margin:0 0 10px;font-size:13px}
.sw5 .sw5-honest ul{margin:4px 0 0;padding-left:18px}.sw5 .sw5-news{list-style:none;padding:0;margin:0 0 8px;display:grid;gap:8px}.sw5 .sw5-news li{border:2px solid var(--ink,#080808);padding:8px;display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}
.sw5 .sw5-langs{display:flex;flex-wrap:wrap;gap:6px 14px}.sw5 .sw5-out{margin-top:8px;font-size:13px;overflow-wrap:anywhere}.sw5 .sw5-out ul{margin:4px 0;padding-left:18px}
.sw5 .sw5-qr{display:flex;gap:12px;flex-wrap:wrap;align-items:center}.sw5 .sw5-qr .sw5-qrimg{width:132px;height:132px;border:2px solid var(--ink,#080808);background:#fff;display:flex;align-items:center;justify-content:center}.sw5 .sw5-qr .sw5-qrimg svg{width:124px;height:124px}
[data-theme="dark"] .sw5 .sw5-sec,[data-theme="dark"] .sw5 .sw5-news li{border-color:#e6e6e6;background:#1f2228;color:#eee}[data-theme="dark"] .sw5 .sw5-f input:not([type=checkbox]):not([type=radio]),[data-theme="dark"] .sw5 .sw5-f select,[data-theme="dark"] .sw5 .sw5-f textarea{border-color:#e6e6e6;background:#15171b;color:#eee}`;
    const addCss = () => { if (!root.document || document.getElementById('sw5-css')) return; const st = document.createElement('style'); st.id = 'sw5-css'; st.textContent = CSS; document.head.appendChild(st); };
    const roNow = () => !!(root.document && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST));
    const F = (label, html, note = '') => `<label class="sw5-f"><span>${esc(i18n(label))}</span>${html}${note ? `<small class="sw5-note">${esc(i18n(note))}</small>` : ''}</label>`;
    const CB = (name, label, on) => `<label class="checkbox-line"><input type="checkbox" name="${name}"${on ? ' checked' : ''}> ${esc(i18n(label))}</label>`;

    async function postRaw(body) {
        const r = await fetch(new URL('api.php?action=website_v5a', location.href), {method: 'POST', credentials: 'same-origin',
            headers: {'Accept': 'application/json, application/zip', 'Content-Type': 'application/json', 'X-CSRF-Token': A().state.csrf, ...(typeof root.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': root.LCNDA_GENEALOGY} : {})},
            body: JSON.stringify({...body, csrf: A().state.csrf})});
        return r;
    }
    function summaryHtml(s) {
        const v = s?.v5a || {}; const li = [];
        li.push(i18n('{n} pages de personnes ({h} personnes non publiées : vivantes, confidentielles ou peut-être vivantes)', {n: v.people || 0, h: v.hidden || 0}));
        li.push(i18n('{n} pages fabriquées en tout, langues : {l}', {n: v.pages || 0, l: (v.langs || []).join(', ').toUpperCase()}));
        if (v.locked) li.push(i18n('🔒 pages de personnes, index des noms et recherche chiffrés'));
        li.push(v.sitemap ? i18n('sitemap.xml : oui') : i18n('sitemap.xml : non'));
        li.push(v.robots === 'noindex' ? i18n('robots.txt : « ne pas indexer »') : i18n('robots.txt : indexation permise'));
        if (v.news) li.push(i18n('{n} actualités', {n: v.news}) + (v.rss ? ` · ${i18n('flux RSS')}` : ''));
        if (v.qr) li.push(i18n('QR code du site'));
        (v.notes || []).forEach(n => li.push(`⚠️ ${i18n(n)}`));
        return `<ul>${li.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    }

    function open(ed) {
        addCss();
        if (!ed || !ed.site) return;
        if (roNow()) return toast(i18n('Mode consultation : le site ne peut pas être changé ni exporté.'), 'error');
        let v = clean(ed.site.v5a); const P = pref();
        const fav = UI().colorField ? UI().colorField({name: 'favColor', value: v.favColor}) : null;
        const newsHtml = () => v.news.length ? v.news.map((n, i) => `<li data-sw5-n="${i}"><b>${esc(n.date)} · ${esc(n.title || i18n('(sans titre)'))}</b><span class="sw5-note">${esc(n.text.slice(0, 160))}${n.text.length > 160 ? '…' : ''}</span><span class="sw5-row" style="margin:0"><button type="button" class="link-button" data-sw5-nedit>${esc(i18n('Modifier'))}</button><button type="button" class="link-button" data-sw5-ndel>🗑 ${esc(i18n('Supprimer'))}</button></span></li>`).join('') : `<li class="sw5-note">${esc(i18n('Pas encore d’actualité.'))}</li>`;
        const body = `<div class="sw5">
            <p class="sw5-note">${esc(i18n('L’app fabrique un .zip avec ton site et les pages ci-dessous ; elle ne met rien en ligne elle-même. Aucune personne vivante, confidentielle ou peut-être vivante, ni aucun événement confidentiel, n’y figure : ni dans les pages, ni dans l’index des noms, la recherche, le sitemap, le flux RSS ou les balises de partage.'))}</p>
            <section class="sw5-sec"><h3>👪 ${esc(i18n('Pages des personnes et index des noms'))}</h3>${CB('people', 'Une page pour chaque personne qui peut paraître, et l’index des noms (A → Z)', v.people)}${CB('portraits', 'Avec les portraits (seulement si personne de caché n’est sur la photo)', v.portraits)}${CB('search', 'Recherche dans le site (un index fabriqué avec le site, rien n’est demandé à un serveur)', v.search)}</section>
            <section class="sw5-sec"><h3>🔎 ${esc(i18n('Moteurs de recherche et partage'))}</h3>${F('Adresse du site en ligne (https://…)', `<input name="url" maxlength="200" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://famille-mazaud.example" value="${esc(v.url)}">`, 'Sert au sitemap, au flux RSS, aux balises de partage et au QR code.')}
                <div class="sw5-g2">${F('robots.txt', `<select name="robots"><option value="index"${v.robots === 'index' ? ' selected' : ''}>${esc(i18n('Permettre l’indexation'))}</option><option value="noindex"${v.robots === 'noindex' ? ' selected' : ''}>${esc(i18n('Demander à ne pas être indexé'))}</option></select>`, 'Une demande : les moteurs sérieux la suivent, d’autres non.')}<span class="sw5-f"><span>${esc(i18n('Couleur du favicon'))}</span><span data-sw5-fav></span></span></div>
                <div class="sw5-row">${CB('sitemap', 'sitemap.xml', v.sitemap)}${CB('favicon', 'favicon (l’initiale du site)', v.favicon)}${CB('og', 'Balises de partage (Open Graph)', v.og)}</div>
                <div class="sw5-row"><button type="button" class="button small secondary" data-sw5-ogimg>${esc(i18n('🖼 Image de partage…'))}</button><span class="sw5-note" data-sw5-ogname>${esc(v.ogImage || i18n('aucune'))}</span>${v.ogImage ? '' : ''}<button type="button" class="link-button" data-sw5-ogx${v.ogImage ? '' : ' hidden'}>× ${esc(i18n('retirer'))}</button></div></section>
            <section class="sw5-sec"><h3>🔒 ${esc(i18n('Verrou par mot de passe'))}</h3>
                <div class="sw5-honest"><b>${esc(i18n('Ce que le verrou protège, et ce qu’il ne protège pas'))}</b><ul>
                    <li>${esc(i18n('Protégé : le texte des pages de personnes, l’index des noms et l’index de recherche sont chiffrés (AES-256-GCM, clé tirée du mot de passe par PBKDF2-SHA-256, 210 000 tours). Sans le mot de passe, on ne lit pas ces noms, même en ouvrant les fichiers.'))}</li>
                    <li>${esc(i18n('Pas protégé : tes propres pages, les actualités, les mentions légales, les images et le nombre de fichiers. Les portraits ne sont donc pas mis. Les noms des fichiers ne disent rien.'))}</li>
                    <li>${esc(i18n('Un site statique ne peut pas empêcher qu’on copie les fichiers : un mot de passe court se devine en essayant beaucoup de mots de passe. Prends-en un long (une phrase).'))}</li>
                    <li>${esc(i18n('Le mot de passe n’est enregistré nulle part : il est demandé à chaque fabrication. Le visiteur l’écrit une fois par onglet. Il faut une adresse https:// (ou le fichier ouvert sur l’ordinateur).'))}</li></ul></div>
                ${CB('lock', 'Mettre le verrou sur les pages des personnes, l’index des noms et la recherche', v.lock)}</section>
            <section class="sw5-sec"><h3>⚖️ ${esc(i18n('Mentions légales'))}</h3><p class="sw5-honest">${esc(i18n('Un modèle à remplir et à vérifier : ce n’est pas un conseil juridique. Les cases vides restent marquées « à compléter ».'))}</p>
                ${CB('legal', 'Fabriquer la page des mentions légales', v.legal.on)}<div class="sw5-g2">${F('Responsable de la publication', `<input name="owner" maxlength="120" value="${esc(v.legal.owner)}">`)}${F('Contact (adresse électronique)', `<input name="contact" maxlength="200" value="${esc(v.legal.contact)}">`)}
                ${F('Hébergeur', `<input name="host" maxlength="200" value="${esc(v.legal.host)}">`)}${F('Adresse de l’hébergeur', `<input name="hostAddr" maxlength="300" value="${esc(v.legal.hostAddr)}">`)}</div>${F('Texte en plus (facultatif)', `<textarea name="extra" rows="3" maxlength="4000">${esc(v.legal.extra)}</textarea>`)}</section>
            <section class="sw5-sec"><h3>🌍 ${esc(i18n('Langues des pages fabriquées'))}</h3><p class="sw5-note">${esc(i18n('La langue du site (🎨 Styles → réglages) en premier ; les autres dans un dossier à leur nom (en/, de/…). Les noms et les lieux ne sont pas traduits.'))}</p><div class="sw5-langs">${LANGS.map(([c, l]) => `<label class="checkbox-line"><input type="checkbox" name="lang" value="${c}"${v.langs.includes(c) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div></section>
            <section class="sw5-sec"><h3>📰 ${esc(i18n('Actualités'))}</h3><ul class="sw5-news" data-sw5-news>${newsHtml()}</ul>
                <div class="sw5-g2">${F('Date', `<input type="date" name="ndate" value="${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}">`)}${F('Titre', `<input name="ntitle" maxlength="160">`)}</div>${F('Texte', `<textarea name="ntext" rows="3" maxlength="6000"></textarea>`)}
                <div class="sw5-row"><button type="button" class="button small secondary" data-sw5-nadd>${esc(i18n('＋ Ajouter l’actualité'))}</button>${CB('rss', 'Flux RSS (rss.xml)', v.rss)}</div></section>
            <section class="sw5-sec"><h3>▦ ${esc(i18n('QR code du site'))}</h3><div class="sw5-qr"><div class="sw5-qrimg" data-sw5-qrimg></div><div style="flex:1 1 200px;min-width:0">${CB('qr', 'Mettre le QR code de l’adresse en bas des pages fabriquées (qr-site.svg)', v.qr)}<p class="sw5-note" data-sw5-qrinfo></p><button type="button" class="button small secondary" data-sw5-qrlay>${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button></div></div></section>
            <section class="sw5-sec"><h3>⤓ ${esc(i18n('Fabriquer'))}</h3><div class="sw5-g2" data-sw5-pw hidden>${F('Mot de passe du verrou', '<input type="password" name="pw" autocomplete="new-password" maxlength="200">', '8 caractères au moins ; une phrase est mieux.')}${F('Le même, encore une fois', '<input type="password" name="pw2" autocomplete="new-password" maxlength="200">')}</div>
                <div class="sw5-row"><button type="button" class="button small secondary" data-sw5-check>${esc(i18n('🔍 Vérifier ce qui partira'))}</button><button type="button" class="button small" data-sw5-zip>${esc(i18n('⤓ Fabriquer le site (.zip)'))}</button></div><div class="sw5-out" data-sw5-out aria-live="polite"></div></section></div>`;
        const read = f => { const e = f.elements; const out = {...v, people: e.people.checked, portraits: e.portraits.checked, search: e.search.checked, url: siteUrl(e.url.value) ?? v.url, robots: e.robots.value, sitemap: e.sitemap.checked, favicon: e.favicon.checked, favColor: hex(e.favColor?.value, v.favColor), og: e.og.checked,
            lock: e.lock.checked, rss: e.rss.checked, qr: e.qr.checked, legal: {on: e.legal.checked, owner: e.owner.value.trim(), contact: e.contact.value.trim(), host: e.host.value.trim(), hostAddr: e.hostAddr.value.trim(), extra: e.extra.value.trim()},
            langs: [...f.querySelectorAll('[name=lang]:checked')].map(x => x.value)}; return clean(out); };
        /** les réglages vont dans le site (l'historique de l'éditeur, « ↶ Annuler ») */
        const apply = (f, quiet = false) => {
            const u = f.elements.url.value.trim(); if (u && siteUrl(u) === null) { UI().fail?.(f.elements.url, i18n('⛔ Une adresse http:// ou https://, sans espace, de 200 octets au plus.')); return false; }
            const before = ed.site.v5a ? JSON.parse(JSON.stringify(ed.site.v5a)) : undefined; v = read(f);
            if (JSON.stringify(before) === JSON.stringify(v)) return true;
            ed.site.v5a = v; ed.changed(true);
            if (!quiet) ed.undoPart(i18n('Réglages du site familial changés'), () => ed.site.v5a, x => { if (x === undefined) delete ed.site.v5a; else ed.site.v5a = x; ed.changed(true); }, before);
            return true;
        };
        const paintQr = d => { const u = siteUrl(d.querySelector('[name=url]').value), box = d.querySelector('[data-sw5-qrimg]'), info = d.querySelector('[data-sw5-qrinfo]');
            if (!u) { box.innerHTML = ''; info.textContent = i18n('Donne d’abord l’adresse du site (http:// ou https://, 200 octets au plus).'); return; }
            try { box.innerHTML = ext.qr.svg(u, {quiet: 2}).svg; info.textContent = u; } catch (e) { box.innerHTML = ''; info.textContent = e.message; } };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('🌳 Site familial complet'), wide: true, submitLabel: i18n('Enregistrer les réglages'), body,
            onOpen: d => {
                d.classList.add('sw5-dlg'); const f = d.querySelector('form');
                if (fav) d.querySelector('[data-sw5-fav]').appendChild(fav);
                const hasLocked = () => (ed.site.avA?.locked || []).length > 0; // ✨ des pages écrites à la main verrouillées (heritage-site-web-avance.js)
                const pwBox = () => { d.querySelector('[data-sw5-pw]').hidden = !(f.elements.lock.checked && (f.elements.people.checked || hasLocked())); };
                pwBox(); paintQr(d); f.addEventListener('change', () => { pwBox(); paintQr(d); }); f.elements.url.addEventListener('input', () => paintQr(d));
                d.querySelector('[data-sw5-ogimg]').addEventListener('click', async () => { const m = await ext.pickImage?.({eyebrow: i18n('MON SITE WEB'), title: i18n('Image de partage (Open Graph)'), filters: false}); if (!m?.filename) return; v.ogImage = m.filename; d.querySelector('[data-sw5-ogname]').textContent = m.filename; d.querySelector('[data-sw5-ogx]').hidden = false; });
                d.querySelector('[data-sw5-ogx]').addEventListener('click', e => { v.ogImage = ''; d.querySelector('[data-sw5-ogname]').textContent = i18n('aucune'); e.target.hidden = true; });
                const newsBox = d.querySelector('[data-sw5-news]'); let editing = -1;
                d.querySelector('[data-sw5-nadd]').addEventListener('click', () => { const t = f.elements.ntitle.value.trim(), x = f.elements.ntext.value.trim(); if (!t && !x) return UI().fail?.(f.elements.ntitle, i18n('⛔ Un titre ou un texte.'));
                    const n = {id: editing >= 0 ? v.news[editing].id : nid(), date: /^\d{4}-\d\d-\d\d$/.test(f.elements.ndate.value) ? f.elements.ndate.value : new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), title: t.slice(0, 160), text: x.slice(0, 6000)};
                    if (editing >= 0) v.news[editing] = n; else v.news.unshift(n); v.news = v.news.slice(0, 100); editing = -1; d.querySelector('[data-sw5-nadd]').textContent = i18n('＋ Ajouter l’actualité');
                    f.elements.ntitle.value = ''; f.elements.ntext.value = ''; newsBox.innerHTML = newsHtml(); apply(f, true); });
                newsBox.addEventListener('click', e => { const li = e.target.closest('[data-sw5-n]'); if (!li) return; const i = Number(li.dataset.sw5N);
                    if (e.target.closest('[data-sw5-ndel]')) { const old = v.news[i]; v.news.splice(i, 1); newsBox.innerHTML = newsHtml(); apply(f, true);
                        A().undoToast?.(i18n('Actualité supprimée'), {undo: () => { if (ed.closed) throw new Error(i18n('Le site est fermé.')); const cur = newsBox.isConnected ? v : clean(ed.site.v5a), L = cur.news; if (L.some(n => n.id === old.id)) return {already: true}; L.splice(i, 0, old); if (newsBox.isConnected) { newsBox.innerHTML = newsHtml(); apply(f, true); } else { ed.site.v5a = cur; ed.changed(true); } }}); return; }
                    if (e.target.closest('[data-sw5-nedit]')) { const n = v.news[i]; editing = i; f.elements.ndate.value = n.date; f.elements.ntitle.value = n.title; f.elements.ntext.value = n.text; d.querySelector('[data-sw5-nadd]').textContent = i18n('✓ Garder la modification'); f.elements.ntitle.focus(); } });
                d.querySelector('[data-sw5-qrlay]').addEventListener('click', () => { const u = siteUrl(f.elements.url.value); if (!u) return UI().fail?.(f.elements.url, i18n('⛔ Donne d’abord l’adresse du site.')); qrToLayout(u, ed.site.settings?.title || ''); });
                const out = d.querySelector('[data-sw5-out]');
                const ready = async () => { if (!apply(f, true)) return false; if (!await ed.ensureSaved()) { out.textContent = i18n('Enregistre d’abord le site.'); return false; } return true; };
                d.querySelector('[data-sw5-check]').addEventListener('click', async () => { if (!await ready()) return; out.textContent = i18n('Je vérifie…');
                    try { const r = await A().api('website_v5a', {}, {method: 'POST', body: {id: ed.id, mode: 'check'}}); out.innerHTML = summaryHtml(r.summary); ext.siteV5a.lastCheck = r; } catch (e) { out.textContent = e.message; } });
                d.querySelector('[data-sw5-zip]').addEventListener('click', async () => {
                    const lock = f.elements.lock.checked && (f.elements.people.checked || hasLocked()), pw = f.elements.pw.value;
                    if (lock && pw.length < 8) return UI().fail?.(f.elements.pw, i18n('⛔ 8 caractères au moins.'));
                    if (lock && pw !== f.elements.pw2.value) return UI().fail?.(f.elements.pw2, i18n('⛔ Les deux mots de passe ne sont pas les mêmes.'));
                    if (!await ready()) return; out.textContent = i18n('Je fabrique le site…');
                    try {
                        const r = await postRaw({id: ed.id, mode: 'zip', ...(lock ? {password: pw} : {}), ...(v.qr ? {qr_rows: qrRows(v.url) || []} : {})});
                        if (!r.ok || !/zip/.test(r.headers.get('content-type') || '')) { const j = await r.json().catch(() => ({})); throw new Error(j.error || i18n('Le site n’a pas pu être fabriqué.')); }
                        const blob = await r.blob(), name = (/filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '') || [])[1] || 'site-familial.zip';
                        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
                        f.elements.pw.value = ''; f.elements.pw2.value = ''; savePref({lastZip: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)});
                        out.textContent = i18n('Site prêt : {name}. Décompresse-le et ouvre index.html ; c’est toi qui le mets en ligne, si tu le veux.', {name}); toast(i18n('Site familial fabriqué : {name}', {name}), 'success');
                    } catch (e) { out.textContent = e.message; toast(e.message, 'error'); } });
                if (P.lastSec) d.querySelector(`.sw5-sec:nth-of-type(${Number(P.lastSec) || 1})`)?.scrollIntoView({block: 'nearest'});
                d.addEventListener('focusin', e => { const sec = e.target.closest('.sw5-sec'); if (sec) savePref({lastSec: [...d.querySelectorAll('.sw5-sec')].indexOf(sec) + 1}); });
            },
            onSubmit: f => apply(f) ? true : false});
    }
    function qrToLayout(url, title) {
        const K = ext.layoutKit; if (!K?.openEditor || !ext.qr?.svg) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = title || 'QR'; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0), side = Math.min(b.w, b.h) * .6;
        const svg = ext.qr.svg(url, {quiet: 2}).svg;
        pg.items.push(K.shapeItem('frame', {x: b.x + (b.w - side) / 2, y: b.y + 20, w: side, h: side, src: 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('QR code')}));
        pg.items.push(K.textItem({x: b.x, y: b.y + 26 + side, w: b.w, h: 16, html: `${title ? `<p data-ps="ps-subtitle">${esc(title)}</p>` : ''}<p data-ps="ps-caption">${esc(url)}</p>`, name: i18n('Légende')}));
        Promise.resolve(K.openEditor({id: 0, name: String(title || 'QR code').slice(0, 160), doc})).catch(e => toast(e.message, 'error'));
    }

    const api5 = {open, clean, siteUrl, qrRows, KEY, DEF, lastCheck: null};
    ext.siteV5a = api5;
    if (typeof module !== 'undefined' && module.exports) module.exports = api5;
})(typeof window !== 'undefined' ? window : globalThis);
