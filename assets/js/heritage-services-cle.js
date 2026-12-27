/* LCNDA — 🔑 Services avec ma clé (maquette VALIDÉE : docs/design/services-avec-cle.html ; les 9 idées cochées, PAS l'IA en ligne).
 * Réglages → « 🔌 Services avec ma clé » : une carte par service — à quoi il sert, ce qui part, sa licence ↗, où obtenir la clé (pas à pas),
 * « 🔑 Mettre la clé » (ouvre « 🔑 Mes clés », le seul endroit des clés, chiffrées : heritage-mes-cles.js), les réglages sans secret
 * (adresse du serveur, identifiant…), « ⚙️ Réglages avancés ▸ » (serveur de mon réseau, personnes vivantes), « 🧪 Tester la clé ».
 * Les mêmes règles pour tous : éteint tant qu'il n'y a pas de clé ; rien sur une personne vivante ou une fiche confidentielle sauf la
 * case de CE service (jamais les confidentielles) ; invités, consultation, kiosque : jamais (ni carte, ni bouton) ; tout part du
 * serveur (lib/services_cle.php), jamais de la page.
 * Les branchements dans l'app : heritage-services-cle-b.js. Ici aussi :
 *  - 📱 le point d'accroche des messages : document.dispatchEvent(new CustomEvent('lcnda:notifier', {detail: {event: 'vol'|'train'|
 *    'backup'|'birthday', anon: 'Le vol suivi a atterri', named: 'Le vol AF 123 des MAZAUD a atterri', person_ids: [12]}}))
 *    ou window.LCNDA_EXT.servicesCle.notify(event, anon, named, ids) — sans nom au départ, les noms seulement si la case est cochée ;
 *  - une fois par jour (page ouverte) : « Anniversaire demain » (ntfy) et l'agenda CalDAV remis à jour.
 * window.LCNDA_EXT.servicesCle = {status, ready, svc, post, notify, srcLine, open, ro, T, esc, link}
 * Textes : assets/i18n/src/services-cle.tsv. Style : assets/css/services-cle.css. Essai : tests/test-services-cle.js. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const link = (u, l) => (/^https:\/\//.test(String(u || '')) ? (UI().extLink ? UI().extLink(u, l) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(l)} ↗</a>`) : esc(l));
    const toast = (m, k) => A().toast?.(m, k);
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const SECONDARY = (() => { try { return !!new URLSearchParams(location.search).get('view') || window.self !== window.top; } catch (_) { return true; } })();
    const TAB = 'services_cle';

    /* ═════════ l'état (jamais une clé : seulement « il y en a une ») ═════════ */
    let st = null, loading = null;
    async function status(force = false) {
        if (ro()) return {services: [], guest: true};
        if (window.GENEALOGY_READY === false) return {services: [], options: {}}; // écran d’installation : pas encore de base à lire
        if (st && !force) return st;
        if (loading && !force) return loading;
        loading = (async () => { try { st = await A().api('svk_status'); } catch (_) { st = st || {services: [], options: {}}; } return st; })();
        try { return await loading; } finally { loading = null; }
    }
    const svc = id => st?.services?.find(s => s.id === id) || null;
    const ready = id => !ro() && (id === 'backup' ? !!svc(st?.options?.backup?.kind === 's3' ? 's3' : 'webdav')?.ready : !!svc(id)?.ready);
    const post = (op, body = {}) => A().api('svk_write', {}, {method: 'POST', body: {op, ...body}});
    const srcLine = s => (s ? `<p class="svk-src"><small>${esc(T('Source'))} : ${link(s.url, s.name)} · ${esc(T('licence'))} ${link(s.licence_url, s.licence)}</small></p>` : '');
    document.addEventListener('lcnda-mes-cles', () => { status(true).then(() => { document.dispatchEvent(new CustomEvent('lcnda-services-cle')); if (onPage()) paint(); }); });

    /** 📱 un message au téléphone (rien si ntfy n'est pas réglé, ou si ce genre de message est décoché) */
    async function notify(event, anon, named = '', personIds = []) {
        if (ro()) return {sent: false};
        try { return await post('notify', {event, anon, named, person_ids: personIds}); } catch (_) { return {sent: false}; }
    }
    document.addEventListener('lcnda:notifier', e => { const d = e.detail || {}; if (d.event && d.anon) notify(d.event, d.anon, d.named || '', d.person_ids || []); });

    /* ═════════ les cartes de la page ═════════ */
    const ORDER = ['geonames', 'mapillary', 'escriptorium', 'libretranslate', 'zotero', 'backup', 'ntfy', 'caldav', 'smtp'];
    const PC = (ok, ko) => `<span class="svk-pc"><span class="svk-ok">✓ ${esc(T(ok))}</span> · <span class="svk-ko">✗ ${esc(T(ko))}</span></span>`;
    const FIELDS = {
        escriptorium: [['url', 'Adresse du serveur', 'url', 'https://escriptorium.exemple.fr'], ['model', 'Numéro du modèle de lecture (voir « 🧪 Tester »)', 'text', '12'], ['project', 'Numéro du projet (si le serveur en demande un)', 'text', ''], ['script', 'Écriture', 'text', 'Latin']],
        libretranslate: [['url', 'Adresse du serveur', 'url', 'https://libretranslate.com']],
        zotero: [['library', 'Bibliothèque', 'select', [['user', 'Ma bibliothèque'], ['group', 'Un groupe']]], ['lib_id', 'Numéro (« Your userID », ou celui du groupe)', 'text', '1234567']],
        backup: [['kind', 'Stockage', 'select', [['webdav', 'WebDAV (Nextcloud…)'], ['s3', 'Compatible S3']]], ['url', 'Adresse WebDAV du dossier', 'url', 'https://nuage.exemple.fr/remote.php/dav/files/moi/LCNDA', 'webdav'], ['user', 'Identifiant', 'text', '', 'webdav'],
            ['s3_endpoint', 'Adresse du service S3', 'url', 'https://s3.exemple.fr', 's3'], ['s3_region', 'Région', 'text', 'us-east-1', 's3'], ['s3_bucket', 'Compartiment', 'text', 'lcnda', 's3'], ['s3_access', 'Identifiant de la clé (access key)', 'text', '', 's3'], ['s3_prefix', 'Dossier dans le compartiment', 'text', 'lcnda', 's3'],
            ['every_hours', 'Au plus une copie toutes les … heures', 'number', '24'], ['keep', 'Copies gardées en ligne', 'number', '5']],
        ntfy: [['server', 'Serveur', 'url', 'https://ntfy.sh'], ['topic', 'Nom du canal (le même dans l’application ntfy du téléphone)', 'text', '']],
        caldav: [['url', 'Adresse CalDAV de l’agenda (un agenda à part, « Famille »)', 'url', 'https://nuage.exemple.fr/remote.php/dav/calendars/moi/famille'], ['user', 'Identifiant', 'text', '']],
        smtp: [['host', 'Serveur d’envoi (SMTP)', 'text', 'smtp.exemple.fr'], ['port', 'Port', 'select', [[587, '587 (STARTTLS)'], [465, '465 (TLS direct)'], [2525, '2525']]], ['security', 'Chiffrement', 'select', [['starttls', 'STARTTLS'], ['tls', 'TLS direct']]],
            ['user', 'Identifiant', 'text', ''], ['from', 'Mon adresse', 'email', ''], ['from_name', 'Mon nom (expéditeur)', 'text', ''], ['per_hour', 'Au plus … courriels par heure', 'number', '60']],
    };
    const CHECKS = {
        backup: [['auto', '☁️ Envoyer une copie chiffrée après la sauvegarde automatique', 'rien à penser', 'la copie part sur Internet (chiffrée)']],
        ntfy: [['ev_vol', '✈️ 🚆 Un vol ou un train suivi est arrivé'], ['ev_backup', '💾 Une sauvegarde a raté'], ['ev_birthday', '🎂 Un anniversaire demain (personnes vivantes, sans nom au départ)']],
        caldav: [['g_birth', '👶 Naissances, baptêmes'], ['g_union', '💍 Mariages'], ['g_death', '✝️ Décès'], ['g_feast', '🎉 Fêtes du prénom'], ['cousinades', '🎉 Cousinades (avec une date précise)']],
    };
    const USER_HOST = ['escriptorium', 'libretranslate', 'backup', 'ntfy', 'caldav', 'smtp'];
    const LIVING = {escriptorium: ['Permettre les actes reliés à une personne vivante', 'lire les actes récents', 'leurs images partent sur le serveur choisi'],
        libretranslate: ['Permettre un texte qui cite une personne vivante', 'traduire les lettres récentes', 'son nom part sur le serveur choisi'],
        caldav: ['Mettre aussi les personnes vivantes', 'les anniversaires des cousins', 'leurs noms et dates vont dans l’agenda en ligne'],
        ntfy: ['Les noms des personnes vivantes aussi', 'des messages plus clairs', 'leurs noms passent par le serveur ntfy']};
    const MISS = {key: 'la clé (dans « 🔑 Mes clés »)', url: 'l’adresse du serveur', model: 'le numéro du modèle', lib_id: 'le numéro de bibliothèque', user: 'l’identifiant', topic: 'le nom du canal', server: 'le serveur',
        host: 'le serveur d’envoi', from: 'ton adresse', s3_endpoint: 'l’adresse S3', s3_bucket: 'le compartiment', s3_access: 'l’identifiant de la clé'};

    function cardOf(id) {
        const o = st.options || {}, opt = o[id] || {};
        const keyId = id === 'backup' ? (opt.kind === 's3' ? 's3' : 'webdav') : id;
        const r = svc(keyId) || {}, r2 = id === 'backup' ? svc('webdav') : r;
        const isReady = ready(id);
        const miss = (r.missing || []).map(m => T(MISS[m] || m)).join(', ');
        const badge = isReady ? `<span class="svk-badge is-on">✓ ${esc(T('Prêt', {ctx: 'ready'}))}</span>` : `<span class="svk-badge">${esc(T('Éteint'))}</span>`;
        const keyBtn = st.mes_cles ? `<button type="button" class="button small secondary" data-mes-cles-open="${esc(keyId)}">🔑 ${esc(T(r.has_key ? 'Changer la clé' : 'Mettre la clé'))}</button>` : `<small class="muted">🔑 ${esc(T('« Mes clés » n’est pas encore là : le service reste éteint.'))}</small>`;
        const field = ([k, label, type, ph, only]) => {
            const v = opt[k] ?? '', hide = only && (opt.kind || 'webdav') !== only ? ' hidden' : '';
            if (type === 'select') return `<label class="svk-f" data-svk-only="${esc(only || '')}"${hide}><span>${esc(T(label))}</span><select data-svk-k="${k}">${ph.map(([val, l]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
            return `<label class="svk-f" data-svk-only="${esc(only || '')}"${hide}><span>${esc(T(label))}</span><input data-svk-k="${k}" type="${type === 'number' ? 'number' : type === 'email' ? 'email' : 'text'}"${type === 'url' ? ' inputmode="url"' : ''} value="${esc(v)}" placeholder="${esc(ph || '')}" autocomplete="off" spellcheck="false"></label>`;
        };
        const check = ([k, label, ok, ko]) => `<label class="checkbox-line svk-c"><input type="checkbox" data-svk-k="${k}"${opt[k] ? ' checked' : ''}> <span>${esc(T(label))}${ok ? `<br>${PC(ok, ko)}` : ''}</span></label>`;
        const adv = [];
        if (USER_HOST.includes(id)) adv.push(check(['private_ok', '🏠 Serveur de mon réseau (adresse privée ; http permis)', 'ton serveur à la maison', 'à cocher seulement si ce serveur est bien le tien']));
        if (LIVING[id]) adv.push(id === 'ntfy' ? check(['names', '👤 Mettre les noms dans les messages', 'tu sais tout de suite de qui il s’agit', 'les noms passent par le serveur ntfy']) + check(['allow_living', ...LIVING[id]]) : check(['allow_living', ...LIVING[id]]));
        const extra = {
            backup: `<p class="svk-note">🔐 ${esc(T('La copie est chiffrée sur cet ordinateur AVANT de partir (AES-256, avec une clé de secours tirée au hasard, rangée dans « 🔑 Mes clés ») : le stockage ne reçoit qu’un fichier illisible. Pour la rouvrir : écran de démarrage → « Importer un fichier », avec la clé de secours. Sans elle, personne ne peut l’ouvrir : note-la sur papier.'))}</p>
                ${opt.last ? `<p>${esc(T('Dernière copie en ligne : {d} · {w}', {d: new Date(opt.last.time * 1000).toLocaleString(), w: opt.last.where}))}</p>` : ''}${opt.last_error ? `<p class="svk-err">⛔ ${esc(opt.last_error.error)}</p>` : ''}
                <div class="svk-acts"><button type="button" class="button small" data-svk-do="backup_now"${isReady ? '' : ' disabled'}>☁️ ${esc(T('Copier maintenant'))}</button><button type="button" class="button small secondary" data-svk-do="backup_secret"${st.mes_cles ? '' : ' disabled'}>🔐 ${esc(T('Voir la clé de secours'))}</button></div>`,
            ntfy: `<p class="svk-warn">⚠️ ${esc(T('Sur le serveur public (ntfy.sh), sans jeton, n’importe qui qui connaît le nom du canal peut lire les messages : prends un nom long et difficile à deviner.'))}</p>
                <div class="svk-acts"><button type="button" class="button small secondary" data-svk-do="topic">🎲 ${esc(T('Un nom de canal au hasard'))}</button></div>`,
            caldav: `${opt.last ? `<p>${esc(T('Dernière mise à jour : {d} ({n} dates)', {d: new Date(opt.last.time * 1000).toLocaleString(), n: String(opt.last.count)}))}</p>` : ''}
                <div class="svk-acts"><button type="button" class="button small" data-svk-do="caldav_sync"${isReady ? '' : ' disabled'}>↻ ${esc(T('Mettre l’agenda à jour maintenant'))}</button></div>
                <p class="muted"><small>${esc(T('Ensuite, une fois par jour quand l’app est ouverte. Les fiches confidentielles n’y vont jamais.'))}</small></p>`,
            smtp: `<p class="muted"><small>${esc(T('Les invitations partent de l’onglet « ✉️ Invitations » de la cousinade : aperçu, un test à toi d’abord, puis l’envoi. Connexion toujours chiffrée.'))}</small></p>`,
            zotero: `<p class="muted"><small>${esc(T('Dans l’Atelier de recherche, à côté de « ⤒ Importer… » : « ↻ Relire ma bibliothèque Zotero ». Seules les nouvelles références arrivent.'))}</small></p>`,
        }[id] || '';
        const reg = r2 || r;
        return `<section class="svk-card${isReady ? ' is-ready' : ''}" data-svk-card="${id}">
            <h3><span aria-hidden="true">${esc(id === 'backup' ? '☁️' : reg.icon)}</span> ${esc(id === 'backup' ? T('Copie de secours chez mon stockage') : T(reg.name))} ${badge}</h3>
            <p>${esc(T(reg.use))}</p>
            <dl class="svk-meta"><dt>${esc(T('Ce qui part'))}</dt><dd>${esc(T(reg.sends))}</dd><dt>${esc(T('Clé'))}</dt><dd>${esc(T(r.key || reg.key))}</dd>
                <dt>${esc(T('Licence'))}</dt><dd>${link(r.licence_url || reg.licence_url, T(r.licence || reg.licence))}</dd>${reg.free ? `<dt>${esc(T('Gratuit'))}</dt><dd>${esc(T(reg.free))}</dd>` : ''}</dl>
            <details class="svk-how"><summary>${esc(T('Où obtenir la clé ? (pas à pas)'))}</summary><p>${esc(T(r.steps || reg.steps))}</p><p>${link(r.get || reg.get, T('La page du service'))}</p></details>
            <div class="svk-key">${keyBtn}${r.has_key ? ` <small class="svk-ok">✓ ${esc(T('clé rangée, chiffrée'))}</small>` : ''}${!isReady && miss ? ` <small class="muted">${esc(T('Il manque : {m}.', {m: miss}))}</small>` : ''}</div>
            ${FIELDS[id] || CHECKS[id] ? `<div class="svk-form">${(FIELDS[id] || []).map(field).join('')}${(CHECKS[id] || []).map(check).join('')}</div>` : ''}
            ${adv.length ? `<details class="svk-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${adv.join('')}</details>` : ''}
            ${extra}
            <div class="svk-acts">${FIELDS[id] || CHECKS[id] || adv.length ? `<button type="button" class="button small" data-svk-save>💾 ${esc(T('Enregistrer'))}</button>` : ''}<button type="button" class="button small secondary" data-svk-test>🧪 ${esc(T('Tester la clé'))}</button></div>
            <p class="svk-msg" data-svk-msg aria-live="polite"></p></section>`;
    }
    const onPage = () => A().state?.module === 'maintenance' && A().state?.maintenanceTab === TAB && !!document.querySelector('[data-svk-page]');
    function paint() {
        const box = document.querySelector('[data-svk-cards]'); if (!box || !st) return;
        box.innerHTML = ORDER.map(cardOf).join('');
    }
    function readCard(card) {
        const out = {};
        card.querySelectorAll('[data-svk-k]').forEach(el => { out[el.dataset.svkK] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value || 0) : el.value.trim(); });
        return out;
    }
    async function onClick(e) {
        const card = e.target.closest('[data-svk-card]'); if (!card || ro()) return;
        const id = card.dataset.svkCard, msg = card.querySelector('[data-svk-msg]'), say = (t, k = '') => { msg.textContent = t; msg.className = 'svk-msg' + (k ? ' is-' + k : ''); };
        if (e.target.closest('[data-svk-save]')) {
            const before = {...(st.options?.[id] || {})}, now = readCard(card);
            try { st = await post('save', {options: {[id]: now}}); paint(); document.dispatchEvent(new CustomEvent('lcnda-services-cle'));
                A().undoToast?.(T('Réglages de « {s} » enregistrés', {s: id === 'backup' ? T('Copie de secours chez mon stockage') : svc(id)?.name || id}), {undo: async () => { st = await post('save', {options: {[id]: before}}); paint(); }});
            } catch (err) { say('⛔ ' + err.message, 'error'); }
            return;
        }
        if (e.target.closest('[data-svk-test]')) {
            say(T('Essai en cours…'));
            const keyId = id === 'backup' ? (st.options?.backup?.kind === 's3' ? 's3' : 'webdav') : id;
            try { const r = await post('test', {id: keyId}); say((r.ok ? '✓ ' : '⛔ ') + (r.message || ''), r.ok ? 'ok' : 'error');
                if (r.models?.length) msg.insertAdjacentHTML('beforeend', `<span class="svk-models">${r.models.map(m => `<code>${m.pk}</code> ${esc(m.name)}${m.job ? ` <small>(${esc(m.job)})</small>` : ''}`).join(' · ')}</span>`);
            } catch (err) { say('⛔ ' + err.message, 'error'); }
            return;
        }
        const d = e.target.closest('[data-svk-do]')?.dataset.svkDo; if (!d) return;
        if (d === 'topic') { const inp = card.querySelector('[data-svk-k="topic"]'); const a = new Uint8Array(12); crypto.getRandomValues(a); inp.value = 'lcnda-' + [...a].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 20); inp.focus(); return; }
        if (d === 'backup_now') { say(T('Copie chiffrée en cours… (cela peut prendre quelques minutes)'));
            try { const r = await post('backup_now'); say('✓ ' + T('Copie chiffrée envoyée : {f} ({w})', {f: r.file, w: r.where}), 'ok'); await status(true); } catch (err) { say('⛔ ' + err.message, 'error'); } return; }
        if (d === 'backup_secret') { try { const r = await post('backup_secret');
            ext.openDialog?.({eyebrow: T('CLÉ DE SECOURS'), title: '🔐 ' + T('Note cette clé sur papier'), submitLabel: T('C’est noté'),
                body: `<p>${esc(T('Sans elle, la copie en ligne ne peut pas être rouverte (même par toi) si cet ordinateur disparaît.'))}</p><p class="svk-secret"><code>${esc(r.secret)}</code></p><p class="muted"><small>${esc(T('Elle reste rangée, chiffrée, dans « 🔑 Mes clés ». Ne l’envoie à personne.'))}</small></p>`, onSubmit: () => true}); } catch (err) { say('⛔ ' + err.message, 'error'); } return; }
        if (d === 'caldav_sync') { say(T('Mise à jour de l’agenda…')); try { let r, n = 0; do { r = await post('caldav_sync'); n++; say(T('{p} dates envoyées, {d} retirées…', {p: String(r.put), d: String(r.deleted)})); } while (r.left > 0 && n < 40);
            say('✓ ' + T('Agenda à jour : {n} dates.', {n: String(r.count)}), 'ok'); } catch (err) { say('⛔ ' + err.message, 'error'); } }
    }
    function onChange(e) {
        const sel = e.target.closest('[data-svk-card="backup"] [data-svk-k="kind"]'); if (!sel) return;
        sel.closest('[data-svk-card]').querySelectorAll('[data-svk-only]').forEach(l => { if (l.dataset.svkOnly) l.hidden = l.dataset.svkOnly !== sel.value; });
    }

    ext.maintenance = ext.maintenance || {};
    const registerTab = () => { const tabs = A()?.defaultMaintenanceTabs; if (tabs && !tabs.some(t => t[0] === TAB)) tabs.push([TAB, '14f', '🔌 Services avec ma clé']); const k = ext.maintKeywords; if (k && !k[TAB]) k[TAB] = 'cle api geonames mapillary escriptorium libretranslate traduire zotero webdav nextcloud s3 ntfy telephone caldav agenda smtp courriel'; };
    registerTab(); document.addEventListener('DOMContentLoaded', registerTab, {once: true});
    ext.maintenance[TAB] = async token => {
        const ws = document.getElementById('workspace'); if (!ws) return;
        if (ro()) { ws.innerHTML = `<section class="page">${UI().notice ? UI().notice('info', esc(T('Invités et mode consultation : aucun service en ligne.'))) : esc(T('Invités et mode consultation : aucun service en ligne.'))}</section>`; return; }
        await status(true);
        if (token && A().state?.workspaceToken && token !== A().state.workspaceToken) return;
        const head = UI().pageHeader ? UI().pageHeader({icon: '🔌', title: T('Services avec ma clé'), help: esc(T('Des services qu’on branche avec sa clé (souvent gratuite). Éteints tant qu’il n’y a pas de clé : l’app marche comme avant sans.'))}) : `<h2>🔌 ${esc(T('Services avec ma clé'))}</h2>`;
        ws.innerHTML = `<section class="page svk-page" data-svk-page>${head}
            <details class="svk-rules"><summary>${esc(T('Les mêmes règles pour tous'))}</summary><ul>
                <li>${esc(T('Les clés sont rangées, chiffrées, dans « 🔑 Mes clés » : jamais dans une sauvegarde, un colis, le site familial ou un export.'))}</li>
                <li>${esc(T('Éteint tant que tu n’as pas mis de clé.'))}</li><li>${esc(T('Chaque service dit ce qui part.'))}</li>
                <li>${esc(T('Rien ne part sur une personne vivante ou une fiche confidentielle, sauf si tu le coches pour ce service (et jamais pour les confidentielles).'))}</li>
                <li>${esc(T('Invités, mode consultation, kiosque : jamais.'))}</li><li>${esc(T('Ce qui vient du service garde sa source et sa licence, avec ↗.'))}</li></ul></details>
            ${st.mes_cles ? `<p><button type="button" class="button secondary" data-mes-cles-open="">🔑 ${esc(T('Ouvrir « Mes clés »'))}</button></p>` : ''}
            <div class="svk-cards" data-svk-cards></div></section>`;
        paint();
        const page = ws.querySelector('[data-svk-page]');
        page.addEventListener('click', onClick); page.addEventListener('change', onChange);
    };
    function open() { const s = A().state; if (!s) return; s.maintenanceTab = TAB; A().setModule?.('maintenance'); }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-svk-open]'); if (!b) return; e.preventDefault(); open(); });

    /* ═════════ une fois par jour (la page principale ouverte, pas un invité) ═════════ */
    async function daily() {
        if (ro() || SECONDARY || !A().state?.csrf) return;
        let last = ''; try { last = sessionStorage.getItem('lcnda-svk-daily') || ''; } catch (_) {}
        const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); if (last === today) return;
        try { sessionStorage.setItem('lcnda-svk-daily', today); } catch (_) {}
        await status();
        const o = st?.options || {};
        if (ready('ntfy') && o.ntfy?.ev_birthday) { try { await post('daily'); } catch (_) {} }
        if (ready('caldav') && (!o.caldav?.last || Date.now() / 1000 - o.caldav.last.time > 20 * 3600)) { try { let r, n = 0; do { r = await post('caldav_sync'); n++; } while (r.left > 0 && n < 40); } catch (_) {} }
    }
    /* ☁️ la sauvegarde automatique note seulement la copie en ligne (« pending ») ; la page l'envoie ensuite, sans bloquer la sauvegarde */
    async function backupDue() {
        if (ro() || SECONDARY || !A().state?.csrf) return;
        try { await status(true); if (st?.options?.backup?.pending && ready('backup')) await post('backup_due'); } catch (_) {}
    }
    const start = () => setTimeout(() => { status().then(() => document.dispatchEvent(new CustomEvent('lcnda-services-cle'))); setTimeout(daily, 20000); setTimeout(backupDue, 45000); setInterval(backupDue, 30 * 60 * 1000); }, 1500);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();

    ext.servicesCle = {status, ready, svc, post, notify, srcLine, open, ro, T, esc, link, get state() { return st; }};
})();
