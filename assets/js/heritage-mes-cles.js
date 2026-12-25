/* LCNDA — 🔑 Mes clés (maquette validée : docs/design/suivi-vols-trains.html, section 3). Avancé, éteint au départ.
 * LE seul endroit des clés personnelles : jetons des imports (Discogs, TMDb), Europeana et xeno-canto (Sons et enfance), NARA,
 * un fond de carte avec sa clé, une source de vols qui en demanderait une. Réglages → Cartes → Fonds de cartes →
 * « ⚙️ Réglages avancés ▸ » → « 🔑 Mes clés » (aussi : 🔑 Clés des imports, Sons et enfance, ✈️ 🚆 Qui arrive quand ?).
 *
 * La page ne voit JAMAIS une clé : elle l'envoie une fois au serveur (champ masqué), qui la garde chiffrée (lib/mes_cles.php ;
 * trousseau du système dans l'app de bureau) et ne rend que « •••• ab12 ». Les tuiles d'un fond avec clé passent par le relais
 * api.php?action=mes_cles_tile (la clé est ajoutée côté serveur) : seulement dans les images de l'app ; une carte exportée, le site
 * web familial, un colis reprennent un fond libre. Invités, consultation, kiosque : rien de tout cela.
 * Le registre des services (SERVICES ci-dessous, et MESCLES_SERVICES dans lib/mes_cles.php) : un service de plus = une ligne de chaque.
 * Anciennes copies en clair (localStorage « genealogie-artist-keys », « genealogie-lot9-cles ») : envoyées au serveur au démarrage,
 * puis effacées de ce navigateur.
 *   window.LCNDA_EXT.mesCles = {load, has, items, open, openFond, migrate, ready}
 * Essai : tests/test-vols-trains-cles.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const tr = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const api = (a, q = {}, o) => A().api(a, q, o);
    const post = body => api('mes_cles_write', {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const link = (u, l) => (UI().extLink ? UI().extLink(u, l) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(l)}</a>`);

    /** les services à clé : à quoi ça sert, où obtenir la clé (même liste que MESCLES_SERVICES, lib/mes_cles.php) */
    const SERVICES = [
        ['discogs', '💿', 'Discogs', 'Imports de discographies : chercher un artiste par son nom.', 'Sur le site : Paramètres → Développeurs → « Générer un jeton ».', 'https://www.discogs.com/settings/developers'],
        ['tmdb', '🎬', 'TMDb', 'Imports de filmographies, avec les affiches.', 'Sur le site : Paramètres → API (la clé v3, 32 caractères).', 'https://www.themoviedb.org/settings/api'],
        ['europeana', '💌', 'Europeana', 'Sons et enfance : lettres de 14-18, photos anciennes et sons.', 'Sur le site : demander une clé d’API (gratuite).', 'https://www.europeana.eu/en/apis'],
        ['xenocanto', '🐦', 'xeno-canto', 'Sons et enfance : le chant des oiseaux.', 'Sur le site : ton compte, la clé d’API (gratuite).', 'https://xeno-canto.org/account'],
        ['nara', '🗄', 'NARA', 'Archives des États-Unis : chercher dans leur catalogue.', 'Par courriel à Catalog_API@nara.gov (gratuit).', ''],
        ['adsblol', '✈️', 'adsb.lol', 'Suivi des vols : sans clé, 500 demandes par jour. Une clé gratuite en donne plus.', 'Sur adsb.lol/mmb : crée ta clé. Nom de l’en-tête : x-api-key.', 'https://www.adsb.lol/mmb'],
        // 🔑 Services avec ma clé (heritage-services-cle.js ; les réglages sans secret : Réglages → 🔌 Services avec ma clé)
        ['geonames', '🌍', 'GeoNames', 'Les lieux du monde entier : position, région, anciens noms. Part : le nom du lieu.', 'Crée un compte sur geonames.org, puis active « Free Web Services » : ton nom d’utilisateur est la clé.', 'https://www.geonames.org/login'],
        ['mapillary', '📷', 'Mapillary', 'Les photos de la rue près d’un lieu ou d’une maison. Part : une position.', 'Il faut avoir 16 ans ou plus. Mapillary → Developers → enregistre une application : copie le « Client Token » (MLY|…).', 'https://www.mapillary.com/dashboard/developers'],
        ['escriptorium', '✍️', 'eScriptorium', 'Lire l’écriture sur un serveur. Part : les images des actes choisis.', 'Sur le serveur : ton nom → Profil → « API key ».', 'https://gitlab.com/scripta/escriptorium'],
        ['libretranslate', '🌐', 'LibreTranslate', 'Traduire une lettre. Part : le texte à traduire.', 'Serveur public : une clé payante sur portal.libretranslate.com ; ton serveur : gratuit, sans clé.', 'https://portal.libretranslate.com'],
        ['zotero', '📚', 'Zotero', 'Relire ma bibliothèque Zotero. Rien ne part.', 'zotero.org → Settings → Feeds/API → « Create new private key » (lecture seule).', 'https://www.zotero.org/settings/keys'],
        ['zotero_write', '📤', 'Zotero (écriture)', 'Atelier de recherche : renvoyer les nouvelles références vers ta bibliothèque Zotero. Part : les références choisies, seulement sur ton clic.', 'zotero.org → Settings → Feeds/API → « Create new private key » : coche « Allow library access » ET « Allow write access ».', 'https://www.zotero.org/settings/keys'],
        ['webdav', '☁️', 'WebDAV', 'La copie de secours chez ton stockage (Nextcloud…), chiffrée avant de partir.', 'Nextcloud : Paramètres → Sécurité → « Créer un mot de passe d’application ».', 'https://docs.nextcloud.com/server/latest/user_manual/fr/session_management.html'],
        ['s3', '🪣', 'S3', 'La copie de secours chez un stockage compatible S3, chiffrée avant de partir.', 'Chez ton hébergeur : une clé limitée à un seul compartiment (la clé secrète).', ''],
        ['ntfy', '📱', 'ntfy', 'Un message sur ton téléphone. Part : le texte, sans nom au départ.', 'Facultatif sur le serveur public ; ton serveur : Compte → « Jetons d’accès ».', 'https://docs.ntfy.sh/'],
        ['caldav', '📅', 'CalDAV', 'Mon agenda synchronisé. Part : les dates choisies.', 'Un mot de passe d’application de ton agenda.', ''],
        ['smtp', '✉️', 'SMTP', 'Envoyer les invitations de la cousinade par ta boîte.', 'Réglages de sécurité de ta messagerie : « mot de passe d’application ».', ''],
        // 🤖 IA en ligne avec ta propre clé (heritage-ia-en-ligne.js ; réglage : Réglages → 🤖 IA → ⚙️ Réglages avancés)
        ['ia-claude', '🤖', 'Claude (Anthropic)', 'IA en ligne : lire un acte difficile, traduire, résumer. Part : le texte ou l’image, après ta confirmation. Service propriétaire, payant.', 'Une clé « développeur » payée à l’usage (un abonnement Claude Pro ne suffit pas) : Console → API Keys.', 'https://platform.claude.com/settings/keys'],
        ['ia-chatgpt', '🤖', 'ChatGPT (OpenAI)', 'IA en ligne : lire un acte difficile, traduire, résumer. Part : le texte ou l’image, après ta confirmation. Service propriétaire, payant.', 'Une clé « développeur » payée à l’usage (un abonnement ChatGPT Plus ne suffit pas) : Platform → API keys.', 'https://platform.openai.com/api-keys'],
        ['ia-mistral', '🤖', 'Mistral AI', 'IA en ligne : lire un acte difficile, traduire, résumer. Part : le texte ou l’image, après ta confirmation. Service propriétaire, payant.', 'Console Mistral → API Keys (clé payée à l’usage).', 'https://console.mistral.ai/api-keys'],
        ['ia-compatible', '🤖', 'Serveur d’IA compatible', 'IA en ligne sur ton propre serveur (vLLM, LM Studio…). Part : le texte ou l’image, après ta confirmation.', 'La clé que ton serveur demande (souvent aucune).', ''],
        // 🔑 Services avec ma clé, série 2 (heritage-services-cle2.js ; réglages sans secret : Réglages → 🔑 Services avec ma clé, série 2)
        ['paperless', '📄', 'Paperless-ngx', 'Mes papiers scannés lus (OCR) et rangés. Part : les scans choisis, vers ton serveur.', 'Dans Paperless : ton nom → « Mon profil » → « Jeton d’API ».', 'https://docs.paperless-ngx.com/api/'],
        ['immich', '🖼', 'Immich', 'Prendre des photos dans mes albums de famille. Rien ne part.', 'Paramètres du compte → « Clés API » : une clé en lecture seule.', 'https://immich.app/docs/api/'],
        ['transcription', '🎙', 'Transcription sur mon serveur', 'Transcrire les longues interviews sur ton serveur (Speaches, whisper-server). Part : les sons choisis.', 'La clé de ton serveur (variable API_KEY de Speaches), si tu en as mis une.', 'https://github.com/speaches-ai/speaches'],
        ['ors', '🚗', 'OpenRouteService', 'Trajets de la cousinade sur ton serveur ORS. Part : des positions.', 'La clé de ton serveur ORS (souvent aucune).', 'https://giscience.github.io/openrouteservice/'],
        ['languagetool', '✍️', 'LanguageTool', 'Relire l’orthographe des récits. Part : le texte relu.', 'Service payant : ta page de compte → « API » ; écris courriel:clé. Ton serveur : sans clé.', 'https://languagetool.org/proofreading-api'],
        ['dpla', '🇺🇸', 'DPLA', 'Bibliothèques des États-Unis : journaux, photos, documents. Part : les mots cherchés.', 'Demande la clé gratuite avec ton courriel (page « API Basics »).', 'https://pro.dp.la/developers/api-basics'],
        ['smithsonian', '🏺', 'Smithsonian', 'Objets et photos libres (CC0) pour illustrer une époque. Part : les mots cherchés.', 'Une clé gratuite api.data.gov, reçue par courriel.', 'https://api.data.gov/signup/'],
        ['openverse', '🖼', 'Openverse', 'Images libres de partout. Marche sans clé ; avec, plus de recherches. Part : les mots cherchés.', 'Inscris une application, puis écris client_id:client_secret.', 'https://api.openverse.org/v1/#tag/auth'],
        ['bhl', '🌿', 'Biodiversity Heritage Library', 'Livres anciens de botanique et d’agriculture. Part : les mots cherchés.', 'Crée un compte, puis la page « getapikey ».', 'https://www.biodiversitylibrary.org/getapikey'],
        // 📤 Mon site web → 📤 Publier : WebDAV et SFTP (heritage-site-web.js, lib/website_publish.php)
        ['site-webdav', '🗄️', 'Site web : WebDAV', 'Mon site web → 📤 Publier vers ton stockage WebDAV ou le NAS de la maison. Part : les fichiers du site.', 'Un mot de passe d’application de ton stockage (Nextcloud : Paramètres → Sécurité).', ''],
        ['site-sftp', '🗝️', 'Site web : clé SFTP', 'Mon site web → 📤 Publier chez ton hébergeur par SFTP avec une clé. Part : les fichiers du site.', 'Ta clé privée (« -----BEGIN OPENSSH PRIVATE KEY----- … »), sans phrase de passe ; sa clé publique doit être chez l’hébergeur.', ''],
        ['copie-chiffree', '🔐', 'Clé de secours de la copie en ligne', 'Fabriquée par l’app pour chiffrer la copie de secours : note-la sur papier.', 'Rien à faire : l’app la crée à la première copie.', ''],
    ];
    const SV = id => SERVICES.find(s => s[0] === id);

    let state = {loaded: false, ro: false, protection: 'file', items: []}, loading = null;
    const items = () => state.items;
    const has = service => state.items.some(x => x.service === service && x.id === 's_' + service && x.readable);
    async function load(force = false) {
        if (window.GENEALOGY_READY === false || (state.loaded && !force)) return state; // écran d’installation : pas encore de base à lire
        if (loading && !force) return loading;
        loading = (async () => {
            try { const r = await api('mes_cles'); state = {loaded: true, ro: !!r.ro, protection: r.protection || 'file', items: Array.isArray(r.items) ? r.items : []}; }
            catch (_) { state = {...state, loaded: true}; }
            registerFonds(); document.dispatchEvent(new CustomEvent('lcnda-mes-cles'));
            return state;
        })();
        try { return await loading; } finally { loading = null; }
    }

    /* ═════ les fonds avec clé : dans tous les menus de fonds, tuiles par le relais ═════ */
    const fondKey = id => 'k_' + id;
    function registerFonds() {
        ext.mapBackgrounds = ext.mapBackgrounds || {}; ext.tileCategories = ext.tileCategories || [];
        Object.keys(ext.mapBackgrounds).filter(k => /^k_f_/.test(k)).forEach(k => delete ext.mapBackgrounds[k]);
        const fonds = ro() ? [] : state.items.filter(x => x.service === 'fond');
        fonds.forEach(f => { ext.mapBackgrounds[fondKey(f.id)] = {label: f.label, keyed: true, attribution: f.attribution, url: (z, x, y) => `api.php?action=mes_cles_tile&id=${encodeURIComponent(f.id)}&z=${z}&x=${x}&y=${y}&v=${encodeURIComponent(f.v || '')}`}; });
        const i = ext.tileCategories.findIndex(c => c.id === 'mes-cles');
        if (i >= 0) ext.tileCategories.splice(i, 1);
        if (fonds.length) ext.tileCategories.push({id: 'mes-cles', label: tr('🔑 Mes fonds avec clé'), items: fonds.map(f => [fondKey(f.id), f.label])});
    }

    /* ═════ les anciennes copies en clair → chiffrées, puis effacées ═════ */
    const readJ = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (_) { return null; } };
    async function migrate() {
        if (ro()) return;
        const a = readJ('genealogie-artist-keys'), b = readJ('genealogie-lot9-cles'), list = [];
        if (a?.discogs) list.push({service: 'discogs', key: String(a.discogs)}); if (a?.tmdb) list.push({service: 'tmdb', key: String(a.tmdb)});
        if (b?.eu) list.push({service: 'europeana', key: String(b.eu)}); if (b?.xc) list.push({service: 'xenocanto', key: String(b.xc)});
        const drop = () => { try { localStorage.removeItem('genealogie-artist-keys'); localStorage.removeItem('genealogie-lot9-cles'); } catch (_) {} };
        if (!list.length) { if (a || b) drop(); return; }
        try { await post({op: 'migrate', items: list}); drop(); await load(true); } catch (_) { /* on réessaiera au prochain démarrage */ }
    }

    /* ═════ l'écran « 🔑 Mes clés » ═════ */
    const protText = () => (state.protection === 'keychain'
        ? tr('🔐 Gardées chiffrées sur cet ordinateur, avec le trousseau du système.')
        : tr('🔐 Gardées chiffrées dans la base, avec une clé locale rangée à part (dans le dossier des données, jamais dans une sauvegarde de la base).'));
    function listHtml(focus) {
        const fonds = state.items.filter(x => x.service === 'fond');
        const svcRow = s => { const it = state.items.find(x => x.id === 's_' + s[0]);
            return `<li class="mck-row${focus === s[0] ? ' is-focus' : ''}" data-mck-svc="${esc(s[0])}"><span class="mck-ic" aria-hidden="true">${s[1]}</span><span class="mck-tx"><b>${esc(s[2])}</b><small>${esc(tr(s[3]))}</small>
                <small class="muted">${esc(tr(s[4]))}${s[5] ? ' ' + link(s[5], tr('↗ page du site')) : ''}</small>
                ${it ? `<small>${it.readable ? `✓ ${esc(tr('Clé enregistrée'))} <code>${esc(it.hint)}</code>` : `⚠️ ${esc(tr('Clé illisible ici (base venue d’un autre ordinateur) : retape-la.'))}`}</small>` : ''}</span>
                <span class="mck-acts"><button type="button" class="button small secondary" data-mck-set="${esc(s[0])}">${it ? '✎ ' + esc(tr('Changer')) : '＋ ' + esc(tr('Ajouter'))}</button>${it ? `<button type="button" class="button small secondary danger" data-mck-forget="${esc(it.id)}">🗑 ${esc(tr('Oublier la clé'))}</button>` : ''}</span></li>`; };
        return `<p class="muted">${esc(tr('Pour qui achète ou obtient gratuitement une clé. Tapée ici, dans l’app, jamais dans un message. Elle n’est jamais affichée en entier ensuite.'))}</p>
            <p class="mck-prot">${esc(protText())}</p>
            <h3>🗺 ${esc(tr('Fonds de carte avec ma clé'))}</h3>
            ${fonds.length ? `<ul class="mck-list">${fonds.map(f => `<li class="mck-row"><span class="mck-ic" aria-hidden="true">🗺</span><span class="mck-tx"><b>${esc(f.label)}</b><small class="muted">${esc(f.url_tpl)}</small><small>${esc(f.attribution)}</small>
                <small>${f.readable ? `✓ <code>${esc(f.hint)}</code>` : `⚠️ ${esc(tr('Clé illisible ici : retape-la.'))}`}</small></span>
                <span class="mck-acts"><button type="button" class="button small secondary" data-mck-fond="${esc(f.id)}">✎ ${esc(tr('Changer'))}</button><button type="button" class="button small secondary danger" data-mck-forget="${esc(f.id)}">🗑 ${esc(tr('Oublier la clé'))}</button></span></li>`).join('')}</ul>` : ''}
            <p><button type="button" class="button" data-mck-fond="">🔑 ${esc(tr('Ajouter un fond avec ma clé'))}</button></p>
            <p class="muted">${esc(tr('Une carte exportée, le site web familial ou un colis reprennent un fond libre à la place (et le disent). Invités, mode consultation et kiosque ne voient jamais ces fonds.'))}</p>
            <h3>🔌 ${esc(tr('Services qui demandent une clé'))}</h3>
            <ul class="mck-list">${SERVICES.map(svcRow).join('')}</ul>`;
    }
    let dlg = null;
    async function open(o = {}) {
        const focus = typeof o === 'string' ? o : String(o?.focus || ''); // open('dpla') ou open({focus: 'dpla'})
        if (ro()) return toast(tr('Mode consultation : rien ne peut être modifié.'));
        await load(true);
        if (dlg?.isConnected) dlg.close();
        dlg = ext.openDialog({eyebrow: tr('RÉGLAGES AVANCÉS'), title: `🔑 ${tr('Mes clés')}`, wide: true, submitLabel: tr('Fermer'), onSubmit: () => true,
            body: `<div class="mck" data-mck>${listHtml(focus)}</div>`,
            onOpen: d => { d.classList.add('mck-dlg'); d.addEventListener('click', onClick); if (focus) setTimeout(() => d.querySelector(`[data-mck-svc="${focus}"]`)?.scrollIntoView({block: 'center'}), 60); }});
    }
    const repaint = () => { const box = dlg?.querySelector('[data-mck]'); if (box) box.innerHTML = listHtml(''); };
    async function forget(id) {
        const it = state.items.find(x => x.id === id);
        try { await post({op: 'forget', id}); } catch (e) { toast(e.message, 'error'); return; }
        await load(true); repaint();
        A().undoToast?.(tr('Clé oubliée : « {n} »', {n: it?.label || ''}), {undo: async () => { await post({op: 'restore', id}); await load(true); repaint(); }});
    }
    function onClick(e) {
        const f = e.target.closest('[data-mck-forget]'); if (f) { forget(f.dataset.mckForget); return; }
        const s = e.target.closest('[data-mck-set]'); if (s) { openService(s.dataset.mckSet); return; }
        const g = e.target.closest('[data-mck-fond]'); if (g) { openFond(g.dataset.mckFond || ''); }
    }
    const keyField = (name, label, have) => `<label>${esc(label)}<input type="password" name="${name}" autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="400" placeholder="${esc(have ? tr('Laisser vide : garder la clé enregistrée') : '')}"></label>
        <p class="ui-hint">${esc(tr('Tapée ici, dans l’app, jamais dans un message.'))}</p>`;
    function openService(id) {
        const s = SV(id); if (!s) return;
        const it = state.items.find(x => x.id === 's_' + id);
        ext.openDialog({eyebrow: tr('🔑 MES CLÉS'), title: `${s[1]} ${s[2]}`, submitLabel: tr('Enregistrer'),
            body: `<p>${esc(tr(s[3]))}</p><p class="muted">${esc(tr(s[4]))}${s[5] ? ' ' + link(s[5], tr('↗ page du site')) : ''}</p>
                ${id === 'site-sftp' ? `<label>${esc(tr('La clé privée (jamais affichée ensuite)'))}<textarea name="key" rows="6" autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="8000" class="mck-secret" placeholder="${esc(it ? tr('Laisser vide : garder la clé enregistrée') : '-----BEGIN OPENSSH PRIVATE KEY-----')}"></textarea></label>` : keyField('key', tr('La clé (cachée)'), !!it)}${id === 'adsblol' ? `<label>${esc(tr('Nom de l’en-tête où va la clé'))}<input name="header_name" maxlength="40" value="${esc(it?.header_name || 'x-api-key')}" placeholder="x-api-key"></label>` : ''}`,
            onSubmit: async form => {
                try { await post({op: 'save', service: id, key: form.elements.key.value, header_name: form.elements.header_name?.value || ''}); }
                catch (e) { UI().fail ? UI().fail(form.elements.key, e.message) : toast(e.message, 'error'); return false; }
                form.elements.key.value = '';
                await load(true); repaint();
                if (it) toast(tr('Clé enregistrée : {n}', {n: s[2]}), 'success');
                else A().undoToast?.(tr('Clé enregistrée : {n}', {n: s[2]}), {undo: async () => { await post({op: 'forget', id: 's_' + id}); await load(true); repaint(); }});
                return true;
            }});
    }
    const GUIDE = ['Crée un compte chez le fournisseur (gratuit ou payant) et lis ses conditions : un usage personnel est-il permis ? faut-il citer la source ?',
        'Dans ta page de compte, copie ta clé (parfois appelée « jeton », « token » ou « API key »).',
        'Cherche l’adresse des tuiles « XYZ » (souvent écrite pour Leaflet ou QGIS) : elle ressemble à https://…/{z}/{x}/{y}.png?key=…',
        'Colle-la ici en remplaçant ta clé par {cle} ; colle la clé dans le champ caché.',
        'Copie l’attribution qu’il demande (ex. « © le fournisseur, © contributeurs OpenStreetMap »).',
        '👁 Essayer : une tuile de la France s’affiche si tout va bien.'];
    function openFond(id = '') {
        if (ro()) return;
        const f = id ? state.items.find(x => x.id === id) : null;
        ext.openDialog({eyebrow: tr('🔑 MES CLÉS'), title: `🔑 ${tr('Un fond de carte avec ma clé')}`, wide: true, submitLabel: f ? tr('Enregistrer') : tr('Ajouter'),
            body: `<div class="mck-form">
                <label>${esc(tr('Nom'))}<input name="label" maxlength="80" value="${esc(f?.label || '')}" placeholder="${esc(tr('ex. Satellite (ma clé)'))}"></label>
                <label>${esc(tr('L’adresse des tuiles, avec {cle} à la place de la clé'))}<input name="url_tpl" maxlength="600" value="${esc(f?.url_tpl || '')}" placeholder="https://tuiles.exemple.org/{z}/{x}/{y}.png?key={cle}" spellcheck="false"></label>
                ${keyField('key', tr('La clé (cachée, jamais affichée en entier ensuite)'), !!f)}
                <label>${esc(tr('L’attribution demandée par le fournisseur (obligatoire)'))}<input name="attribution" maxlength="300" value="${esc(f?.attribution || '')}" placeholder="${esc(tr('© le fournisseur, © contributeurs OpenStreetMap'))}"></label>
                <label class="checkbox-line"><input type="checkbox" name="rights"${f ? ' checked' : ''}> ${esc(tr('J’ai le droit d’utiliser ce fond selon les conditions du fournisseur'))}</label>
                <details class="mck-adv"><summary>⚙️ ${esc(tr('Réglages avancés'))} ▸</summary><label>${esc(tr('La clé va dans un en-tête (rare) : son nom'))}<input name="header_name" maxlength="40" value="${esc(f?.header_name || '')}" placeholder="X-Api-Key"></label>
                    <p class="ui-hint">${esc(tr('✓ l’adresse n’a plus besoin de {cle} · ✗ peu de fournisseurs le permettent'))}</p></details>
                <div class="mck-try"><button type="button" class="button secondary" data-mck-try>👁 ${esc(tr('Essayer'))}</button><span data-mck-msg class="muted" aria-live="polite"></span><img data-mck-img alt="" hidden></div>
                <details class="mck-guide"><summary>📖 ${esc(tr('Pas à pas, pour les fournisseurs courants'))}</summary><ol>${GUIDE.map(g => `<li>${esc(tr(g))}</li>`).join('')}</ol></details></div>`,
            onOpen: d => d.querySelector('[data-mck-try]').addEventListener('click', async () => {
                const v = n => d.querySelector(`[name=${n}]`)?.value || '', msg = d.querySelector('[data-mck-msg]'), img = d.querySelector('[data-mck-img]');
                msg.textContent = tr('Chargement d’une tuile…'); img.hidden = true;
                try { const r = await post({op: 'try', url_tpl: v('url_tpl'), key: v('key'), header_name: v('header_name'), id: f?.id || ''});
                    if (r.ok && /^data:image\/(png|jpeg);base64,/.test(r.image)) { img.src = r.image; img.hidden = false; msg.textContent = '✓ ' + tr('La tuile s’affiche.'); } else msg.textContent = '⛔ ' + (r.message || tr('Aucune tuile.')); }
                catch (e) { msg.textContent = '⛔ ' + e.message; }
            }),
            onSubmit: async form => {
                const v = n => form.elements[n]?.value || '';
                try { const r = await post({op: 'save', service: 'fond', id: f?.id || '', label: v('label'), url_tpl: v('url_tpl'), key: v('key'), attribution: v('attribution'), header_name: v('header_name'), rights: form.elements.rights.checked ? 1 : 0});
                    form.elements.key.value = '';
                    await load(true); repaint(); A().renderDesignTools?.();
                    if (f) toast(tr('Fond « {n} » enregistré', {n: v('label') || f.label}), 'success');
                    else A().undoToast?.(tr('Fond « {n} » ajouté', {n: v('label') || tr('Mon fond avec clé')}), {undo: async () => { await post({op: 'forget', id: r.id}); await load(true); repaint(); }});
                } catch (e) { toast(e.message, 'error'); return false; }
                return true;
            }});
    }

    ext.mesCles = {load, has, items, open, openFond, migrate, get ready() { return state.loaded; }, get protection() { return state.protection; }, SERVICES};
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-mes-cles-open]'); if (!b) return; e.preventDefault(); open({focus: b.dataset.mesClesOpen || ''}); });
    const start = () => { if (!A().api) return; load().then(migrate); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 300), {once: true}); else setTimeout(start, 300);
    if (!document.getElementById('mck-css')) { const st = document.createElement('style'); st.id = 'mck-css'; st.textContent = `
.mck-list{list-style:none;padding:0;margin:8px 0;display:grid;gap:6px}.mck-row{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:start;border:2px solid var(--ink,#111);padding:8px;background:var(--panel,#fff)}
.mck-row.is-focus{box-shadow:4px 4px 0 var(--accent,#2f5dff)}.mck-ic{font-size:1.3em}.mck-tx{display:grid;gap:2px;min-width:0}.mck-tx small{overflow-wrap:anywhere}.mck-acts{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
.mck-prot{border-left:4px solid var(--accent,#2f5dff);padding:4px 8px}.mck-form{display:grid;gap:8px}.mck-form label{display:grid;gap:4px}.mck-try{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.mck-try img{width:128px;height:128px;border:2px solid var(--ink,#111)}.mck code{font-size:.9em}
@media (max-width:560px){.mck-row{grid-template-columns:auto 1fr}.mck-acts{grid-column:1/-1;justify-content:flex-start}}
`; document.head.appendChild(st); }
})();
