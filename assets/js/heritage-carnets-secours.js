/* LCNDA — 🔒 Sauver les carnets confidentiels si l'ordinateur est perdu : un mot de passe de secours et une feuille à imprimer
 * (maquette validée : docs/design/sauver-les-carnets-confidentiels.html, façon A ; au départ, tous les carnets sont protégés).
 *  - Réglages → 🗓 Sauvegarde automatique : le rappel (« ne s'ouvriraient pas sur un autre ordinateur »), le mot de passe, la feuille,
 *    « Ouvrir mes carnets fermés », et « ⚙️ Réglages avancés ▸ » (quels carnets, changer, nouvelle feuille, s'en souvenir, retirer) ;
 *  - Export, Copie chez un cousin, Sauvegarde vers un autre ordinateur : une ligne ;
 *  - après un import ou une restauration : la fenêtre « Ces carnets sont fermés : tape ton mot de passe de secours ».
 * Chargé à la demande (LCNDA_LAZY, groupe « carnetsSecours ») par l'entrée légère ext.carnetsSecours (app-carnets-vie.js).
 * Serveur : lib/carnets_secours.php (rien n'est gardé ici : ni le mot de passe, ni le code de la feuille). Essais : tests/test-choix-carnets.js
 * (serveur) et tests/test-choix-carnets-ecran.js. 🔒 Jamais en consultation ni pour un invité du réseau. */
(function (root, factory) {
    const C = factory();
    if (typeof module === 'object' && module.exports) { module.exports = C; return; }
    C.start(root);
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';
    const MOTS_V = 1; // le ?v= de assets/data/mots-secours.json

    /* ═════════ la force d'un mot de passe : ce qu'un voleur essaie en premier compte presque pour rien ═════════ */
    const CONNUS = ['motdepasse', 'mot de passe', 'password', 'passwort', 'contrasena', 'wachtwoord', 'senha', 'haslo', 'azerty', 'qwerty', 'qwertz', 'bonjour', 'soleil', 'doudou', 'loulou', 'chouchou', 'genealogie', 'genealogy', 'famille',
        'family', 'secret', 'journal', 'carnet', 'maman', 'papa', 'france', 'coucou', 'jetaime', 'iloveyou', 'welcome', 'admin', 'letmein', 'sunshine', 'football', 'dragon', 'monkey', 'lcnda'];
    const PETITS = new Set('le la les l de du des d un une et ou au aux a en j m t s n c qu ma ta sa mon ton son the of and in to my is der die das und ein im el los las un una y del al il lo gli di e che o os as um da do no'.split(' '));
    const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const norme = s => String(s ?? '').trim().replace(/\s+/g, ' ').normalize('NFC');
    /** {b: bits, n: 0 (vide) à 4 (très solide), vu: {nom, an, connu, suite}} ; arbre = les noms et prénoms de la généalogie */
    function force(pw, arbre = []) {
        let r = plat(pw), b = 0;
        const vu = {nom: '', connu: '', an: '', suite: false}, ote = (mot, bits) => { b += bits; r = r.split(mot).join(' '); };
        const noms = arbre.map(plat).filter(n => n.length >= 3 && !PETITS.has(n)).sort((x, y) => y.length - x.length);
        for (const n of noms) if (r.includes(n) && (n.length > 3 || new RegExp(`(^|[^\\p{L}])${n}([^\\p{L}]|$)`, 'u').test(r))) { vu.nom = vu.nom || n.toUpperCase(); ote(n, 4); }
        for (const n of CONNUS) if (r.includes(n)) { vu.connu = vu.connu || n; ote(n, 4); }
        r = r.replace(/(1[4-9]|20)\d\d/g, m => { vu.an = vu.an || m; b += 5; return ' '; });
        r = r.replace(/(.)\1{2,}|0123\d*|1234\d*|abcd[a-z]*/g, () => { vu.suite = true; b += 3; return ' '; });
        const mots = [...new Set(r.match(/\p{L}+/gu) || [])];
        for (const m of mots) b += PETITS.has(m) ? 1.5 : m.length > 2 && (/[aeiouy]/.test(m) || /[^a-z]/.test(m)) ? Math.min(11, m.length * 2.6) : m.length * 4.2;
        b += (r.match(/\d/g) || []).length * 3.2 + Math.min(12, (r.match(/[^\p{L}\d\s]/gu) || []).length * 4) + (mots.length > 1 ? 3 : 0) + (/\p{Ll}\p{Lu}/u.test(pw) ? 3 : 0);
        return {b, vu, n: !String(pw ?? '').trim() ? 0 : b < 28 ? 1 : b < 40 ? 2 : b < 52 ? 3 : 4};
    }
    /** le temps pour le deviner, à mille essais par seconde : ['texte'] ou ['ans', n] */
    function duree(b) {
        const s = 2 ** (b - 1) / 1000, an = s / 31557600;
        if (s < 60) return ['moins d’une minute']; if (s < 3600) return ['moins d’une heure']; if (s < 86400) return ['moins d’un jour'];
        if (s < 86400 * 60) return ['quelques jours']; if (an < 1) return ['quelques mois']; if (an < 2) return ['environ un an'];
        return an < 1000 ? ['ans', Number(an.toPrecision(an < 100 ? 1 : 2))] : ['plus de 1 000 ans'];
    }
    /** un nombre au hasard de 0 à n-1, sans en favoriser aucun */
    function hasard(n, crypto = globalThis.crypto) {
        const lim = 4294967296 - (4294967296 % n), a = new Uint32Array(1);
        do crypto.getRandomValues(a); while (a[0] >= lim);
        return a[0] % n;
    }
    /* sans liste de mots dans cette langue : cinq petits mots faciles à dire (deux syllabes), jamais deux fois la même */
    const LAIDS = new Set(['puta', 'puto', 'culo', 'cula', 'kula', 'pula', 'muie', 'pica', 'cona', 'pota', 'fica', 'figa', 'cazo', 'sika', 'kuka', 'fota', 'fode', 'foda', 'mona', 'pene', 'rape', 'nude', 'pedo', 'buta', 'baka', 'jeba', 'jebe', 'sera', 'kusi', 'kusa']);
    function petitMot(tire = hasard) {
        const c = 'bdfgklmnprstvz', v = 'aeiou';
        for (;;) { const m = c[tire(c.length)] + v[tire(v.length)] + c[tire(c.length)] + v[tire(v.length)]; if (m.slice(0, 2) !== m.slice(2) && !LAIDS.has(m)) return m; }
    }
    /** cinq mots différents, tirés au hasard dans la liste (ou inventés si elle manque) */
    function cinqMots(liste = [], tire = hasard) {
        const out = new Set(), bon = Array.isArray(liste) && liste.length >= 1000;
        while (out.size < 5) out.add(bon ? liste[tire(liste.length)] : petitMot(tire));
        return [...out].join(' ');
    }

    /* ═════════ l'écran ═════════ */
    function start(root) {
        const document = root.document, ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
        const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {};
        const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
        const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
        const RO = () => document.body.classList.contains('is-kiosk') || !!root.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
        const lire = (p = {}) => A().api('carnets_secours', p);
        const poste = body => A().api('carnets_secours_write', {}, {method: 'POST', body});
        const toast = (...a) => A().toast?.(...a);
        const plural = (n, un, des) => (A().plural ? A().plural(n, un, des) : `${n} ${n > 1 ? des : un}`);
        const lang = () => root.LCNDA_I18N?.lang || 'fr';
        const liste = a => { if (a.length < 2) return a.join(''); if (lang() === 'fr') return `${a.slice(0, -1).join(', ')} et ${a[a.length - 1]}`; try { return new Intl.ListFormat(root.LCNDA_I18N?.locale?.() || lang(), {type: 'conjunction'}).format(a); } catch (_) { return a.join(', '); } };
        const jour = iso => (iso ? (root.LCNDA_I18N?.fmtDate ? root.LCNDA_I18N.fmtDate(new Date(iso), {day: 'numeric', month: 'long', year: 'numeric'}) : new Date(iso).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'})) : '');
        const CARNETS = new Set(['journal', 'aidant', 'scolaire', 'comptes']);
        let E = null; // le dernier état connu (lib/carnets_secours.php : csec_etat)

        /* ── ce que dit l'état ── */
        const titre = g => T('« {name} »', {name: T(g.name)});
        const reste = g => g.n + g.pj - g.ferme - g.dehors; // ce qui s'ouvre ici et pas ailleurs
        const petit = (g, n = g.n) => (g.k === 'coins' ? plural(n, 'coin secret', 'coins secrets') : g.k === 'valeurs' ? T('la valeur de {n}', {n: plural(n, 'objet', 'objets')}) : titre(g));
        const quantite = g => {
            if (!(g.n + g.pj)) return T('vide');
            const n = g.k === 'journal' ? plural(g.n, 'jour écrit', 'jours écrits') : g.k === 'coins' ? plural(g.n, 'position', 'positions') : g.k === 'valeurs' ? plural(g.n, 'estimation', 'estimations') : g.k === 'apres' ? plural(g.n, 'élément', 'éléments') : plural(g.n, 'ligne', 'lignes');
            return g.pj ? `${n}, ${plural(g.pj, 'pièce jointe', 'pièces jointes')}` : n;
        };
        const bloc = (ton, h3, corps) => `<div class="csec-bloc" data-ton="${ton}">${h3 ? `<h4>${esc(h3)}</h4>` : ''}${corps}</div>`;
        const p = (t, cls = '') => `<p${cls ? ` class="${cls}"` : ''}>${t}</p>`;
        const bouton = (act, t, secondaire = false, plus = '') => `<button type="button" class="button${secondaire ? ' secondary' : ''}" data-csec-go="${act}"${plus}>${esc(t)}</button>`;
        const lien = (act, t) => `<button type="button" class="link-button" data-csec-go="${act}">${esc(t)}</button>`;
        const actes = (...b) => `<div class="csec-actes">${b.filter(Boolean).join('')}</div>`;

        /** le rappel : ce qui ne s'ouvrirait pas ailleurs, ou « c'est en place » ; court = une ligne */
        function rappelHtml(e, court = false) {
            const pas = e.groupes.filter(g => reste(g) > 0 && !(e.actif && !g.ailleurs)), ca = pas.filter(g => CARNETS.has(g.k)), oui = e.groupes.filter(g => g.dehors > 0 && CARNETS.has(g.k));
            const non = e.groupes.filter(g => e.actif && !g.ailleurs && g.n + g.pj > g.ferme);
            if (!e.actif && !pas.length) return '';
            if (!e.actif) {
                const t = ca.length ? `🔒 ${plural(ca.length, 'carnet confidentiel ne s’ouvrirait pas sur un autre ordinateur', 'carnets confidentiels ne s’ouvriraient pas sur un autre ordinateur')}` : `🔒 ${T('Des éléments confidentiels ne s’ouvriraient pas sur un autre ordinateur')}`;
                if (court || tard()) return p(`${esc(t)}. ${lien('choisir', T('Choisir un mot de passe'))}`, 'csec-ligne');
                const autres = ca.length ? pas.filter(g => !CARNETS.has(g.k)) : [];
                return bloc('warn', t, p(esc(T('Dans ta sauvegarde, mais sous clé : {list}.', {list: liste((ca.length ? ca : pas).map(g => petit(g)))})) + (autres.length ? ` ${esc(T('Pareil pour {list}.', {list: liste(autres.map(g => petit(g)))}))}` : '')) + actes(bouton('choisir', T('Choisir un mot de passe de secours')), bouton('tard', T('Plus tard'), true)));
            }
            const t = oui.length ? `✓ ${plural(oui.length, 'carnet confidentiel s’ouvrira sur un autre ordinateur', 'carnets confidentiels s’ouvriront sur un autre ordinateur')}` : `✓ ${T('Mot de passe de secours en place')}`;
            if (court) return p(`${esc(t)}. ${esc(T('Avec ton mot de passe de secours, ou avec ta feuille.'))}`, 'csec-ligne');
            return bloc('ok', t, p(`${esc(T('Avec ton mot de passe de secours, ou avec ta feuille.'))} ${esc(T('Les sauvegardes faites avant lui restent fermées ailleurs.'))}`)
                + (non.length ? p(`🔒 ${esc(T('Fermé ailleurs, à ta demande : {list}.', {list: liste(non.map(titre))}))}`) : '')
                + p(`📄 ${esc(T('Feuille de secours :'))} <b>${esc(e.feuille.imprimee ? T('imprimée') : T('pas encore imprimée'))}</b>`)
                + actes(e.feuille.ici ? bouton('feuille', `🖨 ${T('Imprimer la feuille')}`, !!e.feuille.imprimee) : bouton('feuille-neuve', `📄 ${T('Nouvelle feuille')}`, true), lien('changer', T('Changer le mot de passe')))
                + (e.a_verifier ? `<div class="csec-verif"><p>${esc(T('Te souviens-tu de ton mot de passe de secours ?'))}</p>${actes(bouton('verifier', T('Vérifier'), true))}</div>` : ''));
        }
        /** des carnets fermés venus d'un autre ordinateur */
        function fermesHtml(e) {
            const f = e.groupes.filter(g => g.ferme > 0); if (!f.length) return '';
            return bloc('warn', `🔒 ${T('Des carnets sont fermés sur cet ordinateur')}`, p(`${esc(liste(f.map(titre)))}.`)
                + (e.fermes.mot || e.fermes.feuille ? actes(bouton('ouvrir', T('Ouvrir mes carnets fermés'))) : p(esc(T('Ils viennent d’un autre ordinateur, sans mot de passe de secours : ils ne s’ouvrent que là-bas.'))) + actes(lien('vieux', T('Que faire ?')))));
        }
        function avanceHtml(e) {
            const n = e.groupes.filter(g => g.ailleurs).length, lig = (b, dit, act) => `<div class="csec-lig"><div><b>${esc(b)}</b><small>${esc(dit)}</small></div>${act}</div>`;
            return `<details class="csec-avance"${ouvert ? ' open' : ''}><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div class="csec-dedans">
                <h4>${esc(T('Quels carnets s’ouvriront ailleurs ?'))}</h4><p>${esc(T('Au départ, tout est coché.'))}</p>
                <div class="csec-liste">${e.groupes.map(g => `<label class="csec-car"><input type="checkbox" data-csec-g="${g.k}"${g.ailleurs ? ' checked' : ''}><span><b>${esc(g.icon)} ${esc(T(g.name))}</b><small>${esc(quantite(g))}</small></span><span class="csec-st" data-o="${g.ailleurs ? 1 : 0}">${esc(g.ailleurs ? T('ailleurs aussi') : T('ici seulement'))}</span></label>`).join('')}</div>
                <p>${esc(n === e.groupes.length ? T('Avec le mot de passe ou la feuille, tout s’ouvrira sur un autre ordinateur.') : n ? T('« Ici seulement » : le carnet reste dans la sauvegarde, mais fermé partout ailleurs, même avec le mot de passe.') : T('Plus rien ne s’ouvrirait ailleurs : autant retirer le mot de passe.'))}</p>
                ${e.depuis ? `<p><b>${esc(T('En place depuis le {date}.', {date: jour(e.depuis)}))}</b></p>` : ''}
                ${lig(T('Le changer'), T('Tes anciennes sauvegardes gardent l’ancien.'), bouton('changer', T('Changer'), true))}
                ${lig(T('Refaire la feuille'), T('Un nouveau code. L’ancienne feuille n’ouvre plus les prochaines sauvegardes.'), bouton('feuille-neuve', T('Nouvelle feuille'), true))}
                ${lig(T('Vérifier que je m’en souviens'), T('L’app te le demande, sans rien bloquer.'), `<select data-csec-mois aria-label="${esc(T('Vérifier que je m’en souviens'))}">${[[0, 'Jamais'], [6, 'Tous les 6 mois'], [12, 'Une fois par an']].map(([v, l]) => `<option value="${v}"${Number(e.rappel) === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`)}
                ${lig(T('Le retirer'), T('Les prochaines sauvegardes redeviennent comme au départ : carnets fermés ailleurs.'), bouton('retirer', T('Retirer'), true))}
            </div></details>`;
        }
        let ouvert = false; // « ⚙️ Réglages avancés » reste ouvert quand la page se redessine
        const TARD = 'lcnda-csec-tard'; // « Plus tard » : le rappel devient une ligne (sur cet ordinateur, jusqu'à la fermeture)
        const tard = () => { try { return sessionStorage.getItem(TARD) === '1'; } catch (_) { return false; } };

        /* ── remplir les endroits de la page : <div data-csec="sauvegarde|export|ligne|ferme"> ── */
        function dessine(box, e) {
            const ou = box.dataset.csec;
            box.classList.add('csec');
            box.innerHTML = ou === 'sauvegarde' ? [fermesHtml(e), rappelHtml(e), e.actif ? avanceHtml(e) : ''].join('')
                : ou === 'ferme' ? fermesHtml({...e, groupes: e.groupes.filter(g => !box.dataset.csecG || box.dataset.csecG.split(' ').includes(g.k))})
                : rappelHtml(e, ou === 'ligne');
            box.hidden = !box.innerHTML;
        }
        async function place(racine = document) {
            const boxes = [...racine.querySelectorAll('[data-csec]')]; if (!boxes.length || RO()) return;
            try { E = await lire(); } catch (_) { return; }
            boxes.forEach(b => { if (b.isConnected) dessine(b, E); });
        }
        const redessine = e => { if (e) E = e; document.querySelectorAll('[data-csec]').forEach(b => dessine(b, E)); if (E) suivant(E); };

        /* ── la sauvegarde refaite tout de suite : c'est elle qui portera la clé ── */
        async function sauvegarde() { try { const r = await A().api('autobackup_now', {}, {method: 'POST', body: {}}); return !!r?.ok; } catch (_) { return false; } }
        async function apres(ok, texte) {
            const fait = await sauvegarde(), st = A().state;
            toast(fait ? T(ok) : `${T(texte)} ${T('La sauvegarde n’a pas pu être refaite : fais-en une dès que possible.')}`, 'success');
            if (fait && st?.module === 'maintenance' && st.maintenanceTab === 'sauvegarde') ext.maintenance?.sauvegarde?.(++st.workspaceToken); // « Dernière sauvegarde : à l'instant »
        }

        /* ── le mot de passe ── */
        function avis(f) {
            if (!f.n) return `<b>${esc(T('Le plus simple :'))}</b> ${esc(T('5 mots sans rapport entre eux, ou une petite phrase à toi.'))}`;
            const q = [];
            if (f.vu.nom) q.push(T('un nom de ton arbre ({n})', {n: f.vu.nom})); if (f.vu.an) q.push(T('une année ({n})', {n: f.vu.an}));
            if (f.vu.connu) q.push(T('un mot trop courant')); if (f.vu.suite) q.push(T('une suite trop simple'));
            const [d, n] = duree(f.b), temps = d === 'ans' ? T('environ {n}', {n: plural(n, 'an', 'ans')}) : T(d);
            return `<b>${esc(T(['', 'Trop facile.', 'Moyen.', 'Solide.', 'Très solide.'][f.n]))}</b> ${f.n < 3 ? esc(q.length ? T('C’est ce qu’un voleur essaie en premier : {list}.', {list: liste(q)}) : T('Ajoute un ou deux mots.')) + ' ' : ''}${esc(T('Pour le deviner : {d}', {d: temps}))} <span class="muted">${esc(T('(estimé, à mille essais par seconde)'))}</span>`;
        }
        const champ = (nom, etiquette, plus = '') => `<label class="csec-champ">${esc(etiquette)}<input type="password" name="${nom}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="300" ${plus}></label>`;
        const rate = (el, texte) => { if (UI().fail) UI().fail(el, T(texte)); else { toast(T(texte), 'error'); el.focus(); } return false; };
        function voir(d, oui) {
            const b = d.querySelector('[data-csec-voir]'); if (!b) return;
            d.querySelectorAll('input[name^=mot]').forEach(i => { i.type = oui ? 'text' : 'password'; });
            b.setAttribute('aria-pressed', String(oui)); b.textContent = oui ? `🙈 ${T('Cacher')}` : `👁 ${T('Montrer')}`;
        }
        let motsListe = null; // {fr: 'abaisser abeille …', …}
        async function mots() {
            if (!motsListe) { try { motsListe = (await (await fetch(`assets/data/mots-secours.json?v=${MOTS_V}`)).json()).listes || {}; } catch (_) { motsListe = {}; } }
            return cinqMots(String(motsListe[lang()] || '').split(' '));
        }
        async function choisir({change = !!E?.actif} = {}) {
            if (RO()) return;
            let arbre = [];
            ext.openDialog({eyebrow: T('🔒 Carnets confidentiels'), title: change ? T('Un nouveau mot de passe de secours') : T('Ton mot de passe de secours'), submitLabel: 'Enregistrer', closeLabel: change ? T('Garder l’ancien') : T('Plus tard'),
                body: `<div class="csec csec-form"><p>${esc(change ? T('Choisis le nouveau. L’ancien n’est pas demandé : tes carnets sont déjà ouverts ici.') : T('Il ferme une copie de la clé de tes carnets, rangée dans la sauvegarde. Ici, rien ne change : tes carnets s’ouvrent sans rien taper.'))}</p>
                    ${champ('mot', T('Ton mot de passe de secours'), 'aria-describedby="csec-dit"')}
                    ${actes(`<button type="button" class="button secondary" data-csec-voir aria-pressed="false">👁 ${esc(T('Montrer'))}</button>`, `<button type="button" class="button secondary" data-csec-mots>🎲 ${esc(T('Propose-moi 5 mots'))}</button>`)}
                    <div class="csec-force" data-n="0" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="csec-dit" id="csec-dit" aria-live="polite">${avis(force(''))}</p>
                    ${champ('mot2', T('Le retaper'))}
                    <label class="csec-coche"><input type="checkbox" name="compris"><span>${T('J’ai compris : si je perds le mot de passe <b>et</b> la feuille, personne ne pourra ouvrir ces carnets ailleurs.')}</span></label></div>`,
                onOpen(d) {
                    d.classList.add('csec-dlg');
                    const i = d.querySelector('input[name=mot]'), mesure = () => { const f = force(i.value, arbre); d.querySelector('.csec-force').dataset.n = f.n; d.querySelector('.csec-dit').innerHTML = avis(f); };
                    lire({op: 'noms'}).then(r => { arbre = r.noms || []; if (d.isConnected) mesure(); }).catch(() => {});
                    i.addEventListener('input', mesure);
                    d.querySelector('[data-csec-voir]').addEventListener('click', e => voir(d, e.currentTarget.getAttribute('aria-pressed') !== 'true'));
                    d.querySelector('[data-csec-mots]').addEventListener('click', async () => { const m = await mots(); if (!d.isConnected) return; d.querySelectorAll('input[name^=mot]').forEach(x => { x.value = m; }); voir(d, true); mesure(); });
                },
                async onSubmit(form) {
                    const f = form.elements, a = norme(f.mot.value);
                    if (!a) return rate(f.mot, 'Écris d’abord ton mot de passe.');
                    if (force(a, arbre).n < 3) return rate(f.mot, 'Il est trop facile à deviner. Ajoute un ou deux mots.');
                    if (a !== norme(f.mot2.value)) return rate(f.mot2, 'Les deux mots de passe ne sont pas les mêmes.');
                    if (!f.compris.checked) return rate(f.compris, 'Coche la case : c’est le point le plus important.');
                    const r = await poste({op: 'choisir', mot: a});
                    redessine(r.etat);
                    apres(change ? 'Mot de passe changé, sauvegarde refaite. Les anciennes sauvegardes gardent l’ancien.' : 'Mot de passe de secours enregistré, sauvegarde refaite.', change ? 'Mot de passe changé.' : 'Mot de passe de secours enregistré.');
                    if (!change || r.feuille_changee) setTimeout(() => feuille({neuf: true}), 0);
                }});
        }

        /* ── la feuille à imprimer ── */
        const groupes = c => { const g = String(c).split('-'); return `<span>${esc(g.slice(0, 3).join(' - '))}</span><br><span>${esc(g.slice(3).join(' - '))}</span>`; };
        const feuilleHtml = f => `<header><span>${esc(T('Feuille de secours'))}</span><span>LCNDA</span></header>
            <p>${f.nom ? `${T('Généalogie <b>{name}</b>, le {date}', {name: esc(f.nom), date: esc(jour(f.le))})}` : esc(T('Le {date}', {date: jour(f.le)}))}</p>
            <p>${esc(T('Pour ouvrir mes carnets confidentiels sur un autre ordinateur, si j’ai oublié mon mot de passe.'))}</p>
            <div class="code">${groupes(f.code)}</div>
            <ol><li>${esc(T('Installer LCNDA et importer ma sauvegarde.'))}</li><li>${esc(T('À « Ces carnets sont fermés », choisir « Mot de passe oublié ? ».'))}</li><li>${esc(T('Taper ce code.'))}</li></ol>
            <p><b>${esc(T('À ranger loin de l’ordinateur'))}</b>${esc(T(', avec les papiers importants ou chez quelqu’un de confiance : avec cette feuille et ma sauvegarde, on peut lire mes carnets.'))}</p>`;
        const imprimable = f => `<!doctype html><html lang="${esc(lang())}"><head><meta charset="utf-8"><title>${esc(T('Feuille de secours'))}</title><style>@page{size:A4 portrait;margin:18mm}body{font:13pt/1.45 Arial,Helvetica,sans-serif;color:#111;margin:0}.f{border:1.5pt solid #111;padding:8mm;max-width:150mm}header{display:flex;justify-content:space-between;gap:6mm;font-weight:700;font-size:15pt;border-bottom:1.5pt solid #111;padding-bottom:3mm;margin-bottom:4mm}p{margin:0 0 4mm}ol{margin:0 0 4mm;padding-left:7mm}.code{font:700 21pt/1.6 Consolas,Menlo,"DejaVu Sans Mono",monospace;border:1.5pt solid #111;padding:4mm 2mm;text-align:center;margin:0 0 5mm}.code span{white-space:nowrap}</style></head><body><div class="f">${feuilleHtml(f)}</div></body></html>`;
        async function feuille({neuf = false} = {}) {
            let f; try { f = await poste({op: 'feuille'}); } catch (e) { toast(e.message, 'error'); return; }
            ext.openDialog({eyebrow: T('🔒 Carnets confidentiels'), title: T('Ta feuille de secours'), submitLabel: `🖨 ${T('Imprimer la feuille')}`, closeLabel: neuf ? T('Plus tard') : T('Fermer'),
                body: `<div class="csec">${neuf ? p(`<b>✓ ${esc(T('Ton mot de passe de secours est en place.'))}</b> ${esc(T('Il reste une chose : imprimer ta feuille, au cas où tu l’oublies.'))}`) : ''}<div class="csec-feuille">${feuilleHtml(f)}</div></div>`,
                onOpen: d => d.classList.add('csec-dlg'),
                async onSubmit() {
                    const doc = imprimable(f);
                    if (UI().printDocument) UI().printDocument(doc, {title: T('Feuille de secours'), paper: 'A4', orientation: 'portrait'});
                    const r = await poste({op: 'feuille_ok'}); redessine(r.etat);
                    A().undoToast?.(T('Ta feuille est notée comme imprimée : range-la loin de l’ordinateur.'), {undo: async () => redessine((await poste({op: 'feuille_ok', non: true})).etat)});
                }});
        }
        async function neuve() {
            const ok = await A().confirmBox(T('La feuille déjà imprimée n’ouvrira plus les prochaines sauvegardes : il faudra imprimer la nouvelle et jeter l’ancienne.'), {title: T('Nouvelle feuille'), okLabel: T('Nouvelle feuille')}); if (!ok) return;
            const r = await poste({op: 'feuille_neuve'}); redessine(r.etat);
            apres('Nouvelle feuille prête, sauvegarde refaite : imprime-la et jette l’ancienne.', 'Nouvelle feuille prête : imprime-la et jette l’ancienne.');
            feuille();
        }
        async function retirer() {
            const ok = await A().confirmBox(T('Les prochaines sauvegardes redeviennent comme au départ : carnets fermés ailleurs. Ici, rien ne change.'), {title: T('Retirer le mot de passe de secours'), okLabel: T('Retirer')}); if (!ok) return;
            const r = await poste({op: 'retirer'}); redessine(r.etat); toast(T('Mot de passe de secours retiré.'), 'success');
        }
        /* ── « tu t'en souviens ? » ── */
        const RAPPEL = 'lcnda-csec-rappel'; // la prochaine date où l'app le demande (l'entrée légère la lit au démarrage : aucune demande au serveur avant)
        function suivant(e) { try { if (e.actif && Number(e.rappel) > 0) localStorage.setItem(RAPPEL, String(Date.now() + (e.a_verifier ? 0 : Number(e.rappel) * 30 * 86400000))); else localStorage.removeItem(RAPPEL); } catch (_) { /* stockage plein ou refusé */ } }
        function verifier() {
            ext.openDialog({eyebrow: T('🔒 Carnets confidentiels'), title: T('Te souviens-tu de ton mot de passe de secours ?'), submitLabel: T('Vérifier'), closeLabel: T('Plus tard'),
                body: `<div class="csec csec-form"><p>${esc(T('Rien n’est bloqué : c’est seulement pour t’en assurer.'))}</p>${champ('mot', T('Mot de passe de secours'))}${actes(`<button type="button" class="button secondary" data-csec-voir aria-pressed="false">👁 ${esc(T('Montrer'))}</button>`, `<button type="button" class="link-button" data-csec-oubli>${esc(T('Je l’ai oublié : en choisir un autre'))}</button>`)}</div>`,
                onOpen(d) {
                    d.classList.add('csec-dlg');
                    d.querySelector('[data-csec-voir]').addEventListener('click', e => voir(d, e.currentTarget.getAttribute('aria-pressed') !== 'true'));
                    d.querySelector('[data-csec-oubli]').addEventListener('click', () => { d.close(); choisir({change: true}); });
                },
                async onSubmit(form) {
                    const i = form.elements.mot, a = norme(i.value); if (!a) return rate(i, 'Écris d’abord ton mot de passe.');
                    const r = await poste({op: 'verifier', mot: a}); if (!r.bon) return rate(i, 'Ce n’est pas le bon mot de passe.');
                    redessine(r.etat); toast(T('✓ C’est le bon mot de passe.'), 'success');
                }});
        }

        /* ── l'autre ordinateur : « Ces carnets sont fermés » ── */
        async function ouvrir(depart = 'ferme') {
            if (RO()) return;
            let e; try { e = E = await lire(); } catch (err) { toast(err.message, 'error'); return; }
            if (!e.fermes.n) { toast(T('Aucun carnet fermé ici : tout s’ouvre.'), 'success'); return; }
            let v = {e: depart === 'ferme' && !e.fermes.mot && !e.fermes.feuille ? 'vieux' : depart, n: 0, feuille: false}, avant = e.groupes.filter(g => g.ferme > 0).map(g => g.k), d = null;
            const rangs = () => `<div class="csec-liste">${E.groupes.filter(g => avant.includes(g.k)).map(g => { const o = !g.ferme; return `<div class="csec-car"><span aria-hidden="true">${esc(g.icon)}</span><span><b>${esc(T(g.name))}</b>${o ? `<small>${esc(quantite(g))}</small>` : ''}</span><span class="csec-st" data-o="${o ? 1 : 0}">${esc(o ? T('✓ ouvert') : v.e === 'ouvert' ? T('🔒 reste fermé') : T('🔒 fermé'))}</span></div>`; }).join('')}</div>`;
            const VUES = {
                ferme: () => ['🔒 Ces carnets sont fermés : tape ton mot de passe de secours', rangs() + champ('mot', T('Mot de passe de secours')) + actes(`<button type="button" class="button secondary" data-csec-voir aria-pressed="false">👁 ${esc(T('Montrer'))}</button>`, `<button type="button" class="link-button" data-csec-v="oubli">${esc(T('Mot de passe oublié ?'))}</button>`), true],
                oubli: () => ['Mot de passe oublié : qu’est-ce qu’il te reste ?', `<div class="csec-choix">${[['feuille', '📄 J’ai ma feuille de secours'], ['vieux', '💻 J’ai encore l’ancien ordinateur, et il marche'], ['rien', 'Ni l’un ni l’autre']].map(([k, l]) => `<button type="button" class="button secondary" data-csec-v="${k}">${esc(T(l))}</button>`).join('')}</div>${e.fermes.mot ? `<button type="button" class="link-button" data-csec-v="ferme">${esc(T('← Je m’en souviens, finalement'))}</button>` : ''}`, false],
                feuille: () => ['📄 Tape le code de ta feuille', `<label class="csec-champ">${esc(T('Les 6 groupes de 4 signes'))}<input type="text" name="code" class="csec-code" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60"></label><button type="button" class="link-button" data-csec-v="oubli">${esc(T('← Retour'))}</button>`, true],
                vieux: () => ['💻 Rien n’est perdu, si l’ancien ordinateur marche encore', `<ol><li>${esc(T('Ouvre LCNDA sur l’ancien ordinateur : tes carnets s’y ouvrent sans mot de passe.'))}</li><li>${esc(T('Choisis un nouveau mot de passe de secours : Réglages → Sauvegarde automatique.'))}</li><li>${esc(T('Refais une sauvegarde, puis importe-la ici.'))}</li></ol>${e.fermes.mot || e.fermes.feuille ? `<button type="button" class="link-button" data-csec-v="oubli">${esc(T('← Retour'))}</button>` : ''}`, false],
                rien: () => ['Alors personne ne peut les ouvrir', `<p>${esc(T('Ni l’app, ni un spécialiste : le mot de passe n’est écrit nulle part. C’est ce qui protège tes carnets d’un voleur.'))}</p><p>${esc(T('Ils restent rangés ici, fermés, au cas où tu retrouves le mot de passe ou la feuille.'))} <b>${esc(T('Tout le reste de ta généalogie est là.'))}</b></p><button type="button" class="link-button" data-csec-v="oubli">${esc(T('← Retour'))}</button>`, false],
                ouvert: () => [E.fermes.n ? '✓ Des carnets sont ouverts' : '✓ Tes carnets sont ouverts', `<p>${esc(T('Ils s’ouvriront maintenant tout seuls sur cet ordinateur.'))}</p>${rangs()}${v.feuille ? `<p>${esc(T('Tu as utilisé ta feuille : choisis un nouveau mot de passe de secours pour cet ordinateur.'))}</p>${actes(`<button type="button" class="button secondary" data-csec-choisir>${esc(T('Choisir un mot de passe'))}</button>`)}` : ''}<p>${esc(T('🔑 Tes clés de services, elles, ne s’ouvrent jamais ailleurs : retape-les dans « Mes clés ».'))}</p>`, false]};
            function montre() {
                const [t, corps, saisie] = VUES[v.e]();
                d.querySelector('h2').textContent = T(t); d.querySelector('[data-csec-corps]').innerHTML = corps;
                const b = d.querySelector('.modal-actions [type=submit]'), x = d.querySelector('.modal-actions [data-h-close]'); if (b) b.hidden = !saisie; if (x) x.textContent = v.e === 'ouvert' ? T('Fermer') : T('Plus tard');
                setTimeout(() => d.querySelector('[data-csec-corps] input')?.focus({preventScroll: true}), 0);
            }
            ext.openDialog({eyebrow: T('🔒 Carnets confidentiels'), title: T('Ces carnets sont fermés'), submitLabel: T('Ouvrir mes carnets'), closeLabel: T('Plus tard'), body: '<div class="csec csec-form" data-csec-corps></div>',
                onOpen(x) {
                    d = x; d.classList.add('csec-dlg'); montre();
                    d.addEventListener('click', ev => {
                        const b = ev.target.closest('[data-csec-v]'); if (b) { v = {...v, e: b.dataset.csecV}; montre(); return; }
                        const m = ev.target.closest('[data-csec-voir]'); if (m) { voir(d, m.getAttribute('aria-pressed') !== 'true'); return; }
                        if (ev.target.closest('[data-csec-choisir]')) { d.close(); choisir({change: false}); }
                    });
                    d.addEventListener('close', () => { if (v.e === 'ouvert') { ext.refreshView?.(); return; } toast(T('🔒 Tes carnets restent fermés. Pour les ouvrir quand tu veux : Réglages → Sauvegarde automatique → « Ouvrir mes carnets fermés ».')); });
                },
                async onSubmit(form) {
                    const code = v.e === 'feuille', i = form.elements[code ? 'code' : 'mot'], a = norme(i?.value);
                    if (!a) return rate(i, code ? 'Tape le code de ta feuille.' : 'Écris d’abord ton mot de passe.');
                    const r = await poste(code ? {op: 'ouvrir', code: a} : {op: 'ouvrir', mot: a});
                    if (!r.ouvert) { v.n++; return rate(i, code ? 'Ce code n’ouvre pas ces carnets. Compare-le signe par signe avec la feuille.' : v.n > 2 ? 'Ce n’est pas le bon mot de passe. Rien n’est changé, tu peux réessayer. Tu as imprimé une feuille de secours ? Elle ouvre aussi tes carnets.' : 'Ce n’est pas le bon mot de passe. Rien n’est changé, tu peux réessayer. Vérifie les majuscules et les accents.'); }
                    redessine(r.etat); v = {e: 'ouvert', n: 0, feuille: code}; montre();
                    return false; // la fenêtre reste : elle montre ce qui s'est ouvert
                }});
        }

        /* ── les gestes dans la page ── */
        const FAIRE = {choisir: () => choisir({change: false}), changer: () => choisir({change: true}), feuille: () => feuille(), 'feuille-neuve': neuve, retirer, verifier, ouvrir: () => ouvrir(), vieux: () => ouvrir('vieux'),
            tard() { try { sessionStorage.setItem(TARD, '1'); } catch (_) { /* sans stockage : le rappel reste entier */ } redessine(); }};
        document.addEventListener('click', async e => {
            const b = e.target.closest?.('[data-csec-go]'); if (!b) return; e.preventDefault();
            b.disabled = true; try { await FAIRE[b.dataset.csecGo]?.(); } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; }
        });
        document.addEventListener('toggle', e => { if (e.target.matches?.('.csec-avance')) ouvert = e.target.open; }, true);
        document.addEventListener('change', async e => {
            const g = e.target.closest?.('[data-csec-g]'), m = e.target.closest?.('[data-csec-mois]'); if (!g && !m) return;
            try {
                if (m) { const v = Number(m.value); redessine((await poste({op: 'rappel', mois: v})).etat); toast(v ? T('C’est noté.') : T('L’app ne te le demandera pas.'), 'success'); return; }
                const k = g.dataset.csecG, avant = E.groupes.filter(x => x.ailleurs).map(x => x.k), oui = g.checked, x = E.groupes.find(y => y.k === k);
                const met = async l => { redessine((await poste({op: 'groupes', groupes: l})).etat); document.querySelector(`[data-csec-g="${k}"]`)?.focus({preventScroll: true}); };
                await met(oui ? [...avant, k] : avant.filter(y => y !== k));
                A().undoToast?.(oui ? T('« {name} » s’ouvrira aussi ailleurs.', {name: T(x.name)}) : T('« {name} » : ici seulement.', {name: T(x.name)}), {undo: () => met(avant)});
            } catch (err) { toast(err.message, 'error'); redessine(); }
        });
        ext.carnetsSecoursUI = {place, choisir, feuille, ouvrir, verifier, etat: () => E, feuilleHtml, imprimable};
    }
    return {force, duree, hasard, petitMot, cinqMots, norme, start};
});
