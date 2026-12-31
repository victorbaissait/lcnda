/* LCNDA — 📧 Ranger un mail reçu (maquette approuvée docs/design/ranger-un-mail.html).
 *  PAS de boîte mail : l'app ne se connecte à aucun compte, ne demande aucun mot de passe de messagerie, n'envoie rien et ne va rien
 *  chercher. On lui DONNE un mail reçu ailleurs ; elle le lit (app-ranger-mail-lire.js) et le range là où il sert.
 *  Les façons de le donner :
 *   - 🖱 le glisser n'importe où dans l'app (un fichier .eml ou .msg ; les zones de dépôt qui existent gardent leur fichier) ;
 *   - 📋 « Coller un mail » (bouton de la page d'accueil, ou Ctrl+V sur la page d'accueil quand le texte copié ressemble à un mail) ;
 *   - 📄 choisir le fichier ; « 📧 Ajouter la réponse reçue » sur un courrier du Registre ; « 📧 Ranger ce mail » dans 👁 Regarder un
 *     fichier et sur un .eml joint à une enquête ; 🧰 Petits outils → « Ranger un mail reçu ».
 *  La fenêtre : ce qui a été trouvé (modifiable, « trouvé »), le texte, les pièces jointes à cocher (petites images de signature
 *  décochées d'office), 🎯 le courrier suivi qui attendait cette réponse (par l'adresse de l'expéditeur et l'objet, et on dit
 *  pourquoi), « Autre… », « 📮 En faire une nouvelle demande suivie », la fiche, « ＋ Mettre dans… » (heritage-connexions.js),
 *  « 📜 En faire la source », 🔒 Confidentiel d'office. Tout ce qui est rangé s'annule (↶).
 *  Le serveur : lib/ranger_mail.php (rm_courriers, rm_thread, rm_counts, rm_write). Le petit tuto « ❔ Comment faire avec ma
 *  messagerie » retient la messagerie choisie : genealogie-ranger-mail (défaut du site possible). Styles : assets/css/ranger-mail.css.
 *  Essai : tests/test-ranger-mail.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const M = () => window.LCNDA_MAIL;
    const T = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : String(s)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => (A().toast ? A().toast(m, k, o) : console.info(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const lang = () => document.documentElement.lang || 'fr-FR';
    const KEY = 'genealogie-ranger-mail';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const setPref = o => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...o})); } catch (_) {} };
    const size = n => (n >= 1048576 ? T('{n} Mo', {n: (n / 1048576).toLocaleString(lang(), {maximumFractionDigits: 1})}) : T('{n} Ko', {n: Math.max(1, Math.round(n / 1024)).toLocaleString(lang())}));
    const pc = (pro, con) => `<small class="ob-pc">✓ ${esc(T(pro))} · ✗ ${esc(T(con))}</small>`;
    const fmtDay = (iso, long = false) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return String(iso || ''); try { return new Date(`${iso}T12:00:00`).toLocaleDateString(lang(), long ? {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'} : {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return iso; } };
    const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const notReady = () => toast(T('La lecture des mails n’est pas encore prête : réessaie dans un instant.'), 'error');
    const csrf = () => A().state?.csrf || '';

    /* ═════ les façons de faire entrer un mail (chacune : ✓ avantage · ✗ inconvénient) ═════ */
    const WAYS = [
        ['🖱', 'Glisser le mail dans l’app', 'un geste, tout est gardé (date exacte, pièces jointes)', 'pas depuis une messagerie dans le navigateur (Gmail, Outlook.com…), et selon la messagerie de l’ordinateur'],
        ['📋', 'Coller le mail', 'marche avec toutes les messageries, même sur le web', 'les pièces jointes ne suivent pas (on les ajoute à côté)'],
        ['📄', 'Le fichier du mail (.eml, .msg)', 'complet, même depuis le web', 'deux clics de plus dans la messagerie'],
    ];

    /* ═════ ❔ Comment faire avec ma messagerie ═════ */
    const CLIENTS = [
        ['gmail', 'Gmail', [['Gmail', '(site web)', '📋 Copier-coller le mail', 'Ouvrir le mail → ⋮ en haut à droite → « Télécharger le message » → déposer le fichier .eml dans l’app']]],
        ['outlook', 'Outlook', [['Outlook', '(site web et nouvel Outlook)', '📋 Copier-coller le mail', 'Ouvrir le mail → ⋯ → « Enregistrer sous » (ou « Télécharger ») → déposer le fichier'],
            ['Outlook', '(ancien, sur Windows)', '🖱 Glisser le mail vers le bureau, puis dans l’app', 'Fichier → Enregistrer sous → fichier .msg → le déposer']]],
        ['apple', 'Apple Mail', [['Apple Mail', '(Mac)', '🖱 Glisser le mail dans l’app', 'Fichier → Enregistrer sous… → format « Source brute » → déposer le fichier']]],
        ['thunderbird', 'Thunderbird', [['Thunderbird', '', '🖱 Glisser le mail dans l’app (ou sur le bureau)', 'Fichier → Enregistrer sous → Fichier → déposer le .eml']]],
        ['phone', 'Téléphone', [['Téléphone', '(iPhone, Android)', '📋 Appui long sur le texte → Tout sélectionner → Copier, puis coller dans l’app', 'Les pièces jointes : les enregistrer sur le téléphone, puis les ajouter à côté']]],
        ['other', 'Autre', [['Autre', '(Orange, Yahoo, La Poste, Free…)', '📋 Copier-coller le mail', 'Chercher « Télécharger », « Enregistrer » ou « Afficher la source » dans le menu du mail ; sinon, ajouter les pièces jointes à côté']]],
    ];
    function tutoHtml(cur) {
        const c = CLIENTS.find(x => x[0] === cur) || CLIENTS[0];
        return `<span class="ob-seg rm-clients" role="radiogroup" aria-label="${esc(T('Ma messagerie'))}">${CLIENTS.map(([k, l]) => `<button type="button" role="radio" data-rm-client="${k}" aria-checked="${k === c[0]}" aria-pressed="${k === c[0]}">${esc(T(l))}</button>`).join('')}</span>
            <div class="rm-tw"><table class="ob-table rm-tuto"><thead><tr><th>${esc(T('Messagerie'))}</th><th>${esc(T('Le plus simple'))}</th><th>${esc(T('Pour tout garder (pièces jointes comprises)'))}</th></tr></thead>
            <tbody>${c[2].map(([n, d, easy, full]) => `<tr><td><b>${esc(T(n))}</b>${d ? ` ${esc(T(d))}` : ''}</td><td>${esc(T(easy))}</td><td>${esc(T(full))}</td></tr>`).join('')}</tbody></table></div>
            <p class="ob-sub">${esc(T('Les noms des menus changent parfois d’une version à l’autre. Partout, le plan B marche : tout sélectionner dans le mail, copier, puis « 📋 Coller un mail ».'))}</p>`;
    }
    function openTuto() {
        const open = ext.openDialog; if (!open) return notReady();
        const cur = prefs().client || 'gmail';
        open({eyebrow: T('📧 MAIL REÇU'), title: `❔ ${T('Comment faire avec ma messagerie')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="ob rm">${WAYS.map(([i, l, p, c]) => `<div class="rm-way"><b>${i} ${esc(T(l))}</b>${pc(p, c)}</div>`).join('')}<div data-rm-tuto>${tutoHtml(cur)}</div>
                <p class="rm-no">✗ ${esc(T('Pas de boîte mail, pas de connexion à ton compte, pas de mot de passe de messagerie, rien n’est envoyé. L’app ne lit que le mail que tu lui donnes, et tout reste sur ton ordinateur.'))}</p></div>`,
            onOpen: d => { d.classList.add('ob-dlg', 'rm-dlg'); d.addEventListener('click', e => { const b = e.target.closest('[data-rm-client]'); if (!b) return; setPref({client: b.dataset.rmClient}); d.querySelector('[data-rm-tuto]').innerHTML = tutoHtml(b.dataset.rmClient); d.querySelector(`[data-rm-client="${b.dataset.rmClient}"]`)?.focus(); }); }});
    }

    /* ═════ lire ce qu'on donne ═════ */
    async function openFile(file, o = {}) {
        if (ro()) return toast(T('En consultation, rien ne s’écrit.'), 'error');
        if (!M()?.parseFile) return notReady();
        let mail; try { mail = await M().parseFile(file); } catch (e) { return toast(T(e.message || String(e)), 'error'); }
        return openRanger(mail, o);
    }
    function openText(text, o = {}) {
        if (ro()) return toast(T('En consultation, rien ne s’écrit.'), 'error');
        if (!M()?.parsePasted) return notReady();
        const t = String(text || '').trim(); if (!t) return toast(T('Rien à lire : colle d’abord le mail.'), 'error');
        return openRanger(M().parsePasted(t.slice(0, M().LIMITS.MAX_TEXT)), o);
    }
    /** 📧 la porte d'entrée : glisser, coller ou choisir le fichier */
    function openStart(o = {}) {
        if (ro()) return toast(T('En consultation, rien ne s’écrit.'), 'error');
        const open = ext.openDialog; if (!open) return notReady();
        let dlg = null;
        const go = fn => { dlg?.close(); fn(); };
        dlg = open({eyebrow: T('📧 MAIL REÇU'), title: `📧 ${T('Ranger un mail reçu')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="ob rm"><p class="ob-sub">${esc(T('Pas de boîte mail : l’app ne se connecte à rien et n’envoie rien. Donne-lui un mail reçu ailleurs : elle en tire la date, l’expéditeur, l’objet et les pièces jointes, et le range là où il sert.'))}</p>
                ${o.courrier ? `<p class="ob-ok">📮 ${esc(T('La réponse à : {o}', {o: o.courrier.objet || ''}))}</p>` : ''}
                <div class="rm-ways">
                <div class="ob-card rm-way"><b>${WAYS[0][0]} ${esc(T(WAYS[0][1]))}</b><small>${esc(T('Depuis Thunderbird ou Apple Mail : on attrape le mail dans la liste et on le lâche ici, ou n’importe où dans l’app.'))}</small>${pc(WAYS[0][2], WAYS[0][3])}<div data-rm-drop></div></div>
                <div class="ob-card rm-way"><b>${WAYS[1][0]} ${esc(T(WAYS[1][1]))}</b><small>${esc(T('Dans la messagerie : tout sélectionner (Ctrl+A), copier (Ctrl+C), puis coller ici (Ctrl+V).'))}</small>${pc(WAYS[1][2], WAYS[1][3])}
                    <textarea rows="5" data-rm-paste aria-label="${esc(T('Le mail collé'))}" placeholder="${esc(T('Colle le mail ici…'))}"></textarea><div class="ob-row"><button type="button" class="button small" data-rm-read>📋 ${esc(T('Lire le mail collé'))}</button></div></div>
                <div class="ob-card rm-way"><b>${WAYS[2][0]} ${esc(T(WAYS[2][1]))}</b><small>${esc(T('Gmail : ⋮ → « Télécharger le message ». Outlook : « Enregistrer sous ». Puis le choisir ici.'))}</small>${pc(WAYS[2][2], WAYS[2][3])}
                    <label class="button small secondary rm-pick">📄 ${esc(T('Choisir le fichier du mail'))}<input type="file" accept=".eml,.msg,.emlx,message/rfc822" data-rm-file hidden></label></div>
                </div>
                <div class="ob-row"><button type="button" class="link-button" data-rm-tuto-open>❔ ${esc(T('Comment faire avec ma messagerie'))}</button></div></div>`,
            onOpen: d => {
                d.classList.add('ob-dlg', 'rm-dlg');
                const UI = window.LCNDA_UI || {};
                const z = UI.dropZone ? UI.dropZone({accept: '.eml,.msg,.emlx', multiple: false, text: T('📧 Lâche le mail ici'), hint: T('Seulement lu sur cet ordinateur ; rien n’est rangé sans ton clic.'), onFiles: ([f]) => f && go(() => openFile(f, o))}) : null;
                if (z) d.querySelector('[data-rm-drop]').appendChild(z);
                d.querySelector('[data-rm-file]').addEventListener('change', e => { const f = e.target.files?.[0]; if (f) go(() => openFile(f, o)); });
                d.querySelector('[data-rm-read]').addEventListener('click', () => { const t = d.querySelector('[data-rm-paste]').value; if (!t.trim()) { toast(T('Rien à lire : colle d’abord le mail.'), 'error'); return; } go(() => openText(t, o)); });
                d.querySelector('[data-rm-tuto-open]').addEventListener('click', openTuto);
                d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); });
            }});
        return dlg;
    }

    /* ═════ 🎯 le courrier suivi qui attendait ce mail ═════ */
    const WEBMAIL = /(^|\.)(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|mac|aol|orange|wanadoo|free|laposte|sfr|neuf|bbox|gmx|protonmail|proton|yandex|mail|web|libertysurf|club-internet|numericable|aliceadsl|tiscali)\.[a-z.]+$/i;
    const STOP = new Set('les des une pour par sur dans avec aux que qui est sont votre vos nos notre mes mon madame monsieur bonjour objet suite demande reponse response the and for your with from re tr fw fwd aw wg mail courrier service'.split(' '));
    const words = s => new Set(fold(s).replace(/\b(re|tr|fw|fwd|aw|wg)\s*:/g, ' ').split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)));
    const domainWords = d => new Set(fold(String(d || '').replace(/\.[a-z]+$/i, '')).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w) && !['www', 'mail', 'courriel', 'contact', 'gouv'].includes(w)));
    /** les courriers du Registre classés du plus au moins ressemblant ; why : les raisons, à dire */
    function matchCourriers(mail, list) {
        const addr = fold(mail.from?.addr), dom = addr.split('@')[1] || '', ownDom = dom && !WEBMAIL.test(dom);
        const subj = words(mail.subject), name = words(mail.from?.name), dw = ownDom ? domainWords(dom) : new Set();
        return (list || []).map(c => {
            let score = 0; const why = [];
            const emails = (c.emails || []).map(fold);
            if (addr && emails.includes(addr)) { score += 60; why.push('l’adresse de l’expéditeur'); }
            else if (ownDom && emails.some(e => e.split('@')[1] === dom)) { score += 40; why.push('le nom de domaine de l’expéditeur'); }
            const dest = words(`${c.destinataire} ${c.organisme === 'autre' ? '' : c.organisme}`);
            const nHit = [...new Set([...name, ...dw])].filter(w => dest.has(w)).length;
            if (nHit && !why.length) { score += Math.min(35, 20 + nHit * 5); why.push('l’expéditeur'); }
            const obj = words(`${c.objet} ${c.person || ''} ${c.event || ''}`);
            const sHit = [...subj].filter(w => obj.has(w)).length;
            if (sHit) { score += Math.min(40, sHit * 10); why.push('l’objet'); }
            if (mail.date?.iso && c.date_envoi && mail.date.iso < c.date_envoi) score -= 30;
            if (c.statut === 'reponse_recue') score -= 15;
            return {c, score, why};
        }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
    }
    const whyText = why => (why.length ? T('trouvé par {w}', {w: why.map(w => T(w)).join(` ${T('et')} `)}) : '');
    const courrierLine = c => [c.objet, c.destinataire, c.date_envoi ? T('envoyée le {d}', {d: fmtDay(c.date_envoi)}) : ''].filter(Boolean).join(' · ');

    /* ═════ la fenêtre « 📧 Ranger un mail » ═════ */
    const STORABLE = /\.(jpe?g|png|gif|webp|avif|tiff?|pdf|docx|odt|xlsx|ods|rtf|md|txt|csv|html|mp3|wav|ogg|flac|m4a|aiff|mp4|mov|webm|zip|7z)$/i;
    const icon = a => (/^image\//.test(a.type) || /\.(jpe?g|png|gif|webp|avif|tiff?)$/i.test(a.name) ? '🖼' : /\.pdf$/i.test(a.name) ? '📄' : /^audio\//.test(a.type) ? '🎧' : /^video\//.test(a.type) ? '🎬' : '📎');
    /** une petite image de signature (logo, réseaux sociaux) : décochée d'office */
    const isSignature = a => /^image\//.test(a.type || '') || /\.(png|gif|jpe?g|webp)$/i.test(a.name) ? (a.inline || a.size < 15 * 1024) : false;

    async function openRanger(mail, o = {}) {
        if (ro()) return toast(T('En consultation, rien ne s’écrit.'), 'error');
        const open = ext.openDialog, PK = window.LCNDA_PICKER; if (!open) return notReady();
        let data = {courriers: [], already: null};
        try { data = await A().api('rm_courriers', mail.messageId ? {message_id: mail.messageId} : {}); } catch (_) {}
        const list = data.courriers || [];
        const ranked = matchCourriers(mail, list.filter(c => !c.fait || c.id === o.courrierId));
        const forced = o.courrierId ? list.find(c => c.id === Number(o.courrierId)) : null;
        const best = forced ? {c: forced, why: [], forced: true} : (ranked[0] && ranked[0].score >= 40 ? ranked[0] : null);
        const atts = (mail.attachments || []).map((a, i) => ({...a, i, ok: STORABLE.test(a.name) && !a.unreadable && a.size > 0, src: false}));
        const st = {courrierId: best ? best.c.id : 0, newC: false, conf: true, putInto: false, atts, extra: []};
        const fromTxt = mail.from ? M().addrText(mail.from) : '';
        const found = v => (v ? ` <span class="rm-found">${esc(T('trouvé'))}</span>` : '');
        const pid0 = Number(best?.c.person_id || 0);
        const otherOpts = () => `<option value="0">${esc(T('— Aucun courrier —'))}</option>${list.map(c => `<option value="${c.id}"${c.id === st.courrierId ? ' selected' : ''}>${esc(courrierLine(c).slice(0, 140))}${c.statut === 'reponse_recue' ? ` (${esc(T('déjà répondu'))})` : ''}</option>`).join('')}`;
        const attHtml = () => {
            const all = [...st.atts, ...st.extra];
            if (!all.length) return `<p class="ob-sub">${esc(T(mail.origin === 'texte' ? 'Les pièces jointes ne suivent pas un copier-coller : ajoute-les ici à côté.' : 'Aucune pièce jointe.'))}</p>`;
            return `<div class="rm-pj">${all.map((a, k) => `<label class="rm-att${a.ok ? '' : ' is-off'}"><input type="checkbox" data-rm-att="${k}"${a.ok && a.on ? ' checked' : ''}${a.ok ? '' : ' disabled'}> ${icon(a)} <span class="rm-att-n">${esc(a.name)}</span> · ${esc(size(a.size))}${a.ok ? '' : ` <small>${esc(T(a.unreadable ? '(pas lisible ici)' : '(ne se range pas dans les médias)'))}</small>`}</label>`).join('')}</div>
                <small class="ob-pc">${esc(T('Pièces cochées → rangées dans les documents, liées au mail. Les petites images de signature sont décochées d’office.'))}</small>`;
        };
        st.atts.forEach(a => { a.on = a.ok && !isSignature(a); });
        const srcHtml = () => {
            const all = [...st.atts, ...st.extra].map((a, k) => ({a, k})).filter(x => x.a.ok && x.a.on);
            if (!all.length) return '';
            const c = list.find(x => x.id === st.courrierId), ev = c?.event ? T('En faire la source de « {e} »', {e: c.event}) : T('En faire la source de la fiche');
            return `<p class="rm-h">${esc(T('Et pour la pièce jointe'))}</p><div class="ob-row">${all.map(({a, k}) => `<button type="button" class="button small secondary" data-rm-src="${k}" aria-pressed="${a.src ? 'true' : 'false'}">📜 ${esc(ev)}${all.length > 1 ? ` : ${esc(a.name)}` : ''}</button>`).join('')}</div>
                <small class="ob-pc">${esc(T('✓ la pièce devient la preuve, citée sur l’acte · ✗ seulement si c’est vraiment un document d’archives'))}</small>`;
        };
        const matchHtml = () => {
            const c = list.find(x => x.id === st.courrierId);
            if (c) return `<div class="rm-match"><b>🎯 ${esc(T(best && best.c.id === c.id && !best.forced ? 'Ça ressemble à la réponse de :' : 'La réponse de :'))}</b><br>📮 ${esc(courrierLine(c))}${best && best.c.id === c.id && best.why.length ? `<br><small class="ob-pc">${esc(whyText(best.why))}</small>` : ''}
                <div class="ob-row"><button type="button" class="button small" aria-pressed="true" data-rm-yes>✓ ${esc(T('Oui, c’est la réponse'))}</button><button type="button" class="button small secondary" data-rm-other>${esc(T('Autre…'))}</button></div>
                <small class="ob-pc">${esc(T('Le courrier passe à « Réponse reçue », la date de réponse est celle du mail, la relance est annulée.'))}</small></div>`;
            return `<div class="rm-match is-none"><b>🎯 ${esc(T('Aucune demande suivie ne ressemble à ce mail.'))}</b>
                <div class="ob-row">${list.length ? `<button type="button" class="button small secondary" data-rm-other>${esc(T('Autre…'))}</button>` : ''}<button type="button" class="button small${st.newC ? '' : ' secondary'}" aria-pressed="${st.newC}" data-rm-new>📮 ${esc(T('En faire une nouvelle demande suivie'))}</button></div>
                ${st.newC ? `<div class="rm-newc"><span class="ob-seg" role="radiogroup" aria-label="${esc(T('Suivi'))}" data-ob-seg="suivi"><button type="button" role="radio" data-v="attente" aria-pressed="${st.suivi !== 'fini'}" aria-checked="${st.suivi !== 'fini'}">⏳ ${esc(T('J’attends encore'))}</button><button type="button" role="radio" data-v="fini" aria-pressed="${st.suivi === 'fini'}" aria-checked="${st.suivi === 'fini'}">✓ ${esc(T('C’est réglé'))}</button></span>
                    ${st.suivi === 'fini' ? pc('la demande est gardée, déjà répondue', 'pas de relance') : pc('une relance est prévue dans 30 jours (🗓 Ma semaine)', 'à fermer quand ce sera fini')}</div>` : `<small class="ob-pc">${esc(T('Ex. un notaire qui répond pour un acte de notoriété. Sinon, le mail est simplement gardé.'))}</small>`}</div>`;
        };
        const visHtml = () => `<p class="rm-h">${esc(T('Visibilité'))}</p><span class="ob-seg" role="radiogroup" aria-label="${esc(T('Visibilité'))}"><button type="button" role="radio" data-rm-conf="1" aria-pressed="${st.conf}" aria-checked="${st.conf}">🔒 ${esc(T('Confidentiel'))}</button><button type="button" role="radio" data-rm-conf="0" aria-pressed="${!st.conf}" aria-checked="${!st.conf}">${esc(T('Normal'))}</button></span>
            ${st.conf ? pc('ne part dans aucun partage, export ni consultation', 'les invités et la consultation ne le voient pas') : pc('le mail suit la fiche partout', 'des adresses et des noms de vivants peuvent partir dans un partage')}
            <small class="ob-pc">${esc(T('Un mail contient des adresses et des noms de vivants : confidentiel d’office, il ne part dans aucun partage ni export.'))}</small>`;
        const dlg = open({eyebrow: T('📧 MAIL REÇU'), title: `📧 ${T('Ranger un mail')}`, wide: true, submitLabel: T('📧 Ranger'),
            body: `<div class="ob rm"><div class="ob-grid2 rm-two"><div class="rm-left">
                ${data.already ? `<p class="ob-warn">⚠ ${esc(T('Ce mail est déjà rangé (le {d}).', {d: fmtDay(window.LCNDA_I18N.jourIci(data.already.created_at))}))}</p>` : ''}
                ${(mail.warnings || []).map(w => `<p class="ob-warn">${esc(T(w))}</p>`).join('')}
                <div class="rm-f">
                    <label for="rm-from">${esc(T('De'))}${found(fromTxt)}</label><input type="text" id="rm-from" name="rm_from" maxlength="400" value="${esc(fromTxt)}">
                    <label for="rm-date">${esc(T('Date'))}${found(mail.date)}</label><span class="ob-row"><input type="date" id="rm-date" name="rm_date" value="${esc(mail.date?.iso || '')}"><input data-ui-time name="rm_time" aria-label="${esc(T('Heure'))}" value="${esc(mail.date?.time || '')}"></span>
                    ${!mail.date && mail.dateRaw ? `<span></span><small class="ob-pc">${esc(T('Lu dans le mail : « {d} »', {d: mail.dateRaw}))}</small>` : ''}
                    <label for="rm-subj">${esc(T('Objet', {ctx: 'subject'}))}${found(mail.subject)}</label><input type="text" id="rm-subj" name="rm_subject" maxlength="500" value="${esc(mail.subject || '')}">
                    ${mail.to ? `<span>${esc(T('Destinataire'))}</span><small class="rm-to">${esc(mail.to)}</small>` : ''}
                </div>
                ${mail.date ? `<small class="ob-pc">${esc(fmtDay(mail.date.iso, true))}${mail.date.time ? `, ${esc(mail.date.time.replace(':', ' h '))}` : ''}</small>` : ''}
                <textarea name="rm_text" rows="9" class="rm-mail" aria-label="${esc(T('Le texte du mail'))}">${esc(mail.text || '')}</textarea>
                ${mail.fromHtml ? `<small class="ob-pc">${esc(T('Ce mail n’avait qu’une version mise en page : seul son texte est gardé.'))}</small>` : ''}
                <div data-rm-atts>${attHtml()}</div>
                <label class="button small secondary rm-pick">📎 ${esc(T('Ajouter des pièces jointes à côté'))}<input type="file" multiple data-rm-more hidden></label>
                </div><div class="rm-right">
                <div data-rm-match>${matchHtml()}</div>
                <select data-rm-select aria-label="${esc(T('Autre courrier suivi'))}" hidden>${otherOpts()}</select>
                <p class="rm-h">${esc(T('Rattacher aussi à'))} <small class="ob-pc rm-inl">${esc(T('(le menu « Mettre dans… » habituel)'))}</small></p>
                ${PK?.pickerField ? PK.pickerField({name: 'person_id', kind: 'person', value: pid0 ? {id: pid0, title: best.c.person, kind: 'person'} : null}) : ''}
                ${ext.connexions?.putInto ? `<div class="ob-row"><button type="button" class="button small secondary" aria-pressed="false" data-rm-put>＋ ${esc(T('Mettre aussi dans… (une enquête, une liste…)'))}</button></div><small class="ob-pc" data-rm-put-say hidden>${esc(T('Le menu « Mettre dans… » s’ouvre juste après le rangement.'))}</small>` : ''}
                <div data-rm-srcs>${srcHtml()}</div>
                <div data-rm-vis>${visHtml()}</div>
                <p><button type="button" class="link-button" data-rm-tuto-open>❔ ${esc(T('Comment faire avec ma messagerie'))}</button></p>
                </div></div></div>`,
            onOpen: d => {
                d.classList.add('ob-dlg', 'rm-dlg');
                d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])')) e.preventDefault(); });
                const paint = (...w) => { if (w.includes('m')) d.querySelector('[data-rm-match]').innerHTML = matchHtml(); if (w.includes('a')) d.querySelector('[data-rm-atts]').innerHTML = attHtml(); if (w.includes('s')) d.querySelector('[data-rm-srcs]').innerHTML = srcHtml(); if (w.includes('v')) d.querySelector('[data-rm-vis]').innerHTML = visHtml(); };
                const sel = d.querySelector('[data-rm-select]');
                d.addEventListener('click', e => {
                    const t = e.target.closest('button'); if (!t || !d.contains(t)) return;
                    if (t.matches('[data-rm-tuto-open]')) return openTuto();
                    if (t.matches('[data-rm-other]')) { sel.hidden = false; sel.focus(); return; }
                    if (t.matches('[data-rm-yes]')) return;
                    if (t.matches('[data-rm-new]')) { st.newC = !st.newC; return paint('m'); }
                    if (t.closest('[data-ob-seg="suivi"]')) { st.suivi = t.dataset.v; return paint('m'); }
                    if (t.matches('[data-rm-conf]')) { st.conf = t.dataset.rmConf === '1'; return paint('v'); }
                    if (t.matches('[data-rm-put]')) { st.putInto = !st.putInto; t.setAttribute('aria-pressed', String(st.putInto)); d.querySelector('[data-rm-put-say]').hidden = !st.putInto; return; }
                    if (t.matches('[data-rm-src]')) { const a = [...st.atts, ...st.extra][Number(t.dataset.rmSrc)]; if (a) { a.src = !a.src; t.setAttribute('aria-pressed', String(a.src)); } }
                });
                sel.addEventListener('change', () => { st.courrierId = Number(sel.value) || 0; if (st.courrierId) st.newC = false; paint('m', 's'); });
                d.addEventListener('change', e => {
                    const cb = e.target.closest('[data-rm-att]'); if (cb) { const a = [...st.atts, ...st.extra][Number(cb.dataset.rmAtt)]; if (a) { a.on = cb.checked; if (!a.on) a.src = false; } return paint('s'); }
                    const more = e.target.closest('[data-rm-more]'); if (more) { [...more.files].slice(0, 20).forEach(f => st.extra.push({name: f.name, type: f.type, size: f.size, file: f, ok: STORABLE.test(f.name) && f.size > 0, on: true, src: false})); more.value = ''; paint('a', 's'); }
                });
            },
            onSubmit: async form => {
                const f = n => form.querySelector(`[name="${n}"]`)?.value ?? '';
                const pid = Number(A().formObject?.(form)?.person_id || f('person_id') || 0);
                const chosen = [...st.atts, ...st.extra].filter(a => a.ok && a.on);
                if (chosen.some(a => a.src) && !pid) { toast(T('Pour en faire une source, choisis d’abord la fiche.'), 'error'); return false; }
                const fromRaw = f('rm_from').trim(), fa = M().parseAddress ? M().parseAddress(fromRaw) : {name: fromRaw, addr: ''};
                const c = list.find(x => x.id === st.courrierId);
                const payload = {from_name: fa.name || '', from_addr: fa.addr || '', to: mail.to || '', date: f('rm_date'), time: f('rm_time'), subject: f('rm_subject').trim(), text: f('rm_text'),
                    message_id: mail.messageId || '', origin: mail.origin || 'texte', file_name: mail.fileName || '', confidential: st.conf ? 1 : 0, person_id: pid || 0,
                    courrier_id: st.courrierId || 0, new_courrier: !st.courrierId && st.newC ? {suivi: st.suivi === 'fini' ? 'fini' : 'attente', relance_jours: 30, destinataire: fa.name || fa.addr || '', objet: f('rm_subject').trim()} : null,
                    attachments: chosen.map(a => ({name: a.name, source: a.src ? 1 : 0, event_id: a.src && c?.event_id ? c.event_id : 0}))};
                const fd = new FormData();
                fd.append('op', 'save'); fd.append('csrf', csrf()); fd.append('data', JSON.stringify(payload));
                chosen.forEach(a => fd.append('files[]', a.file || new Blob([a.bytes], {type: a.type || 'application/octet-stream'}), a.name));
                const r = await fetch('api.php?action=rm_write', {method: 'POST', body: fd, credentials: 'same-origin', headers: {'X-CSRF-Token': csrf(), 'Accept': 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {}), ...(window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? {'X-LCNDA-Lang': window.LCNDA_I18N.lang} : {})}});
                const j = await r.json().catch(() => ({}));
                if (!r.ok || j.error) throw new Error(j.error || T('Le mail n’a pas pu être rangé.'));
                if (A().state) A().state.writeCount = (A().state.writeCount || 0) + 1;
                window.dispatchEvent(new CustomEvent('lcnda:data-changed', {detail: {action: 'rm_write'}}));
                const msg = c ? T('📧 Mail rangé : « {o} » est répondu', {o: c.objet}) : j.new_courrier ? T('📧 Mail rangé, avec une nouvelle demande suivie') : T('📧 Mail rangé');
                (A().undoToast || toast)(msg, {undo: async () => { const u = await A().api('rm_write', {}, {method: 'POST', body: {op: 'undo', id: j.id}}); refresh(); return u; }});
                refresh();
                if (c) ext.connexions?.courrierReplied?.(c.id, {objet: c.objet, destinataire: c.destinataire, recu_le: payload.date});
                if (st.putInto && j.note_id) setTimeout(() => ext.connexions.putInto([{kind: 'note', ref_id: Number(j.note_id), title: `📧 ${payload.subject || T('Mail reçu')}`, value: payload.text.slice(0, 600)}], {}), 60);
                return true;
            }});
        return dlg;
    }
    function refresh() {
        const s = A().state || {};
        if (s.module === 'listes' && s.listType === 'courriers') A().refreshScreen?.();
    }

    /* ═════ 🧵 le fil d'un courrier : lettre envoyée → relance → réponse ═════ */
    async function openThread(courrierId) {
        let t; try { t = await A().api('rm_thread', {courrier_id: courrierId}); } catch (e) { return toast(e.message, 'error'); }
        const c = t.courrier, open = ext.openDialog; if (!open) return notReady();
        const statut = c.statut === 'reponse_recue' ? `✓ ${T('Répondu')}` : c.statut === 'en_attente' ? `⏳ ${T('En attente')}` : `✉️ ${T('Envoyé')}`;
        const cancelled = t.mails.find(m => m.relance_cancelled)?.relance_cancelled || '';
        const steps = [c.date_envoi ? `<li class="rm-step"><b>✉️ ${esc(T('Lettre envoyée'))}</b> <small>${esc(fmtDay(c.date_envoi))}</small></li>` : '',
            cancelled ? `<li class="rm-step"><b>⏰ ${esc(T('Relance prévue'))}</b> <small>${esc(T('{d} → annulée tout seul', {d: fmtDay(cancelled)}))}</small></li>` : (c.relance_date ? `<li class="rm-step"><b>⏰ ${esc(T('Relance prévue'))}</b> <small>${esc(fmtDay(c.relance_date))}</small></li>` : ''),
            ...t.mails.map(m => `<li class="rm-step is-now"><b>📧 ${esc(T('Réponse reçue'))}</b> <small>${esc([fmtDay(m.date), m.from].filter(Boolean).join(' · '))}${m.media.length ? ` · ${esc(T('le mail, et {f}', {f: m.media.map(x => `📄 ${x.name}`).join(', ')}))}` : ''}</small>
                <details><summary>${esc(m.subject || T('Le mail'))}</summary><pre class="rm-pre">${esc(m.text)}</pre></details>${ro() ? '' : `<button type="button" class="button small secondary" data-rm-undo="${m.id}">↶ ${esc(T('Annuler'))}</button>`}</li>`)].join('');
        open({eyebrow: T('📮 COURRIER SUIVI'), title: `📮 ${c.objet || T('Courrier')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="ob rm"><p class="ob-sub">${esc(c.destinataire)}</p><ol class="rm-thread">${steps}</ol><p><span class="rm-statut">${esc(T('Statut : {s}', {s: statut}))}</span>${c.recu_le ? ` <small class="ob-pc rm-inl">${esc(T('réponse reçue le {d}', {d: fmtDay(c.recu_le)}))}</small>` : ''}</p></div>`,
            onOpen: d => { d.classList.add('ob-dlg', 'rm-dlg'); d.addEventListener('click', async e => { const b = e.target.closest('[data-rm-undo]'); if (!b) return;
                b.disabled = true;
                try { await A().api('rm_write', {}, {method: 'POST', body: {op: 'undo', id: Number(b.dataset.rmUndo)}}).then(r => { d.close(); toast([T('↶ Mail retiré : le courrier revient comme avant.'), r.kept ? T('Pièces jointes gardées dans les Documents, car elles servent ailleurs : {n}.', {n: r.kept}) : ''].filter(Boolean).join(' ')); refresh(); }); }
                catch (err) { b.disabled = false; toast(err.message, 'error'); } }); }});
    }

    /* ═════ les branchements ═════ */
    // 📋 Registre de courriers : en haut « 📧 Ranger un mail reçu » ; sur chaque courrier « 📧 Ajouter la réponse reçue » et « 🧵 Le fil »
    ext.afterCourriers = ext.afterCourriers || [];
    ext.afterCourriers.push(async () => {
        if (ro()) return;
        const page = document.querySelector('#workspace .page'); if (!page) return;
        const add = page.querySelector('#add-courrier-item');
        if (add && !page.querySelector('[data-rm-new-mail]')) add.insertAdjacentHTML('beforebegin', `<button type="button" class="button secondary" data-rm-new-mail title="${esc(T('Un mail reçu ailleurs : glisser, coller ou choisir le fichier. Aucune boîte mail.'))}">📧 ${esc(T('Ranger un mail reçu'))}</button> `);
        let counts = {}; try { counts = (await A().api('rm_counts')).counts || {}; } catch (_) {}
        const rows = A().state?.currentListRows || [];
        page.querySelectorAll('[data-edit-courrier-item]').forEach(btn => {
            const id = Number(btn.dataset.editCourrierItem); if (!id || btn.parentElement.querySelector(`[data-rm-reply="${id}"]`)) return;
            const row = rows.find(r => Number(r.id) === id), n = Number(counts[id] || 0);
            const reply = row && Number(row.fait) ? '' : `<button type="button" class="button small secondary" data-rm-reply="${id}">📧 ${esc(T('Ajouter la réponse reçue'))}</button> `;
            btn.insertAdjacentHTML('beforebegin', reply + (n ? `<button type="button" class="button small secondary" data-rm-thread="${id}">🧵 ${esc(T('Le fil ({n})', {n}))}</button> ` : ''));
        });
    });
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-rm-new-mail], [data-rm-reply], [data-rm-thread], [data-rm-paste-home]'); if (!t) return;
        e.preventDefault();
        if (t.matches('[data-rm-thread]')) return openThread(Number(t.dataset.rmThread));
        if (t.matches('[data-rm-reply]')) { const id = Number(t.dataset.rmReply), row = (A().state?.currentListRows || []).find(r => Number(r.id) === id); return openStart({courrierId: id, courrier: row ? {objet: row.objet} : null}); }
        if (t.matches('[data-rm-paste-home]')) return openPasteHome();
        openStart();
    });

    // 🏠 la page d'accueil : « 📋 Coller un mail » à côté de 🖨 Imprimer ; Ctrl+V d'un texte qui ressemble à un mail
    async function openPasteHome() {
        let text = '';
        try { text = navigator.clipboard?.readText ? await navigator.clipboard.readText() : ''; } catch (_) { text = ''; }
        if (text && M()?.looksLikeMail?.(text)) return openText(text);
        return openStart();
    }
    const homeBtn = () => {
        if (ro() || A().state?.module !== 'dashboard') return;
        const p = document.querySelector('#workspace [data-dash-print]'); if (!p || p.closest('.page-header, .page-actions, header')?.querySelector('[data-rm-paste-home]') || p.parentElement.querySelector('[data-rm-paste-home]')) return;
        // après ⤓ Exporter, et « Affiché » d'office : 🖨 Imprimer et ⤓ Exporter gardent leur place sur la barre (app-pages.js n'en montre que deux par défaut ;
        // ce bouton venu en plus ne les pousse pas dans ⋯) ; ⚙ Réorganiser cette barre… peut toujours le ranger ailleurs
        const x = p.parentElement.querySelector(':scope > [data-dash-export]');
        (x || p).insertAdjacentHTML(x ? 'afterend' : 'beforebegin', `<button type="button" class="button secondary" data-rm-paste-home data-bar-def="button" title="${esc(T('Ranger un mail reçu : copie-le dans ta messagerie, puis clique ici (ou Ctrl+V sur cette page)'))}">📋 ${esc(T('Coller un mail'))}</button>`);
    };
    let homeT = 0;
    const watchHome = () => { const ws = document.getElementById('workspace'); if (!ws) return setTimeout(watchHome, 400); new MutationObserver(() => { if (homeT) return; homeT = requestAnimationFrame(() => { homeT = 0; homeBtn(); }); }).observe(ws, {childList: true, subtree: true}); homeBtn(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchHome, {once: true}); else watchHome();
    document.addEventListener('paste', e => {
        if (ro() || A().state?.module !== 'dashboard' || e.defaultPrevented) return;
        const tg = e.target; if (tg?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], dialog[open]') || document.querySelector('dialog[open]')) return;
        const text = e.clipboardData?.getData('text/plain') || '';
        if (!text || !M()?.looksLikeMail?.(text)) return; // prudent : seulement un texte qui a l'air d'un mail (De / Date / Objet…)
        e.preventDefault(); openText(text);
    });

    // 🖱 un mail (.eml, .msg) lâché n'importe où dans l'app ; les zones de dépôt qui existent gardent leurs fichiers
    const MAIL_TYPES = /^(message\/rfc822|application\/vnd\.ms-outlook|application\/x-msg|)$/i;
    const maybeMail = dt => { if (!dt || ![...(dt.types || [])].includes('Files')) return false; const it = [...(dt.items || [])].filter(i => i.kind === 'file'); return !it.length || it.some(i => MAIL_TYPES.test(i.type || '')); };
    let veil = null, veilT = 0;
    const hideVeil = () => { veil?.remove(); veil = null; };
    document.addEventListener('dragover', e => {
        if (e.defaultPrevented || ro() || !maybeMail(e.dataTransfer)) return;
        e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (_) {}
        if (!veil && !document.querySelector('dialog[open]')) { veil = document.createElement('div'); veil.className = 'rm-veil'; veil.setAttribute('aria-hidden', 'true'); veil.innerHTML = `<b>📧 ${esc(T('Lâche le mail : il sera lu, puis rangé si tu le veux'))}</b>`; document.body.appendChild(veil); }
        clearTimeout(veilT); veilT = setTimeout(hideVeil, 400);
    });
    document.addEventListener('drop', e => {
        hideVeil();
        if (e.defaultPrevented || ro()) return;
        const files = [...(e.dataTransfer?.files || [])]; const f = files.find(x => M()?.isMailFile?.(x)); if (!f) return;
        e.preventDefault();
        openFile(f);
    });

    // 🧰 Petits outils → « Ranger un mail reçu » (jamais en consultation ni chez un invité)
    (ext.petitsOutils || (ext.petitsOutils = {_pending: [], add(o) { this._pending.push(o); }})).add({key: 'ranger_mail', group: 'fichiers', icon: '📧', title: 'Ranger un mail reçu', desc: 'Glisser, coller ou choisir un mail : il se range dans l’app, sans boîte mail', open: () => openStart(), ro: true, guest: false, words: 'mail courriel email eml msg outlook gmail thunderbird reponse courrier'});

    ext.rangerMail = {openStart, openFile, openText, openTuto, openThread, matchCourriers};
})();
