/* LCNDA — 🧩 Des trouvailles : « 🔗 Sans rien copier ». Deux façons plus automatiques, éteintes au départ, qui mènent au même endroit
 * (« 📬 À vérifier », puis chaque ligne est relue) :
 *   🔗 le lien avec une app d'IA de cet ordinateur (norme MCP) : electron/lien-ia.js, lien-ia.php, lib/trouvailles_lien.php. Elle ne peut
 *      que déposer ; elle lit une fiche seulement si on l'ouvre pour elle, une à la fois, jamais une personne vivante ni confidentielle ;
 *   🔑 « 🔎 Chercher avec l'IA » avec sa propre clé : l'envoi, le prix, les refus et la limite sont ceux de l'IA en ligne
 *      (heritage-ia-en-ligne.js, lib/ia_en_ligne.php, tâche « chercher ») ; la réponse arrive en lignes à vérifier.
 * Chargé avec heritage-trouvailles.js (groupe « trouvailles »). Essai : tests/test-trouvailles.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT, M = ext?.trouvailles; if (!M || M.views.auto) return;
    const {X, T, H, esc, pl, pc, get, post, say, oops} = M, UI = () => window.LCNDA_UI || {}, A = () => window.LCNDA_APP || {};
    const when = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}); };
    const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
    const write = async (op, more = {}) => (await post('trv_lien_ecrire', {op, ...more}));
    let token = '', timer = 0; // le jeton : en mémoire de cette page seulement, jamais rangé

    const KNOW = ['Il faut l’application Claude installée sur ton ordinateur (Windows ou Mac). On ouvre un fichier fourni par LCNDA, une seule fois.', 'Le lien passe par une norme ouverte (MCP) : d’autres apps d’IA la connaissent aussi, même celles qui tournent sur ton ordinateur.', 'Au départ, l’IA peut seulement déposer. Elle ne lit rien dans ta base et n’y range rien elle-même.', 'Si tu veux, tu lui ouvres la fiche d’un ancêtre, une par une. Jamais une personne vivante, jamais une fiche confidentielle.'];
    const talk = () => `<div class="trv-talk"><p class="is-me">${esc(T('Retrouve le régiment de Léon MAZAUD, né en 1893.'))}</p><p>${esc(T('Trouvé sur le registre que tu m’as donné : le 138e d’infanterie, à partir de novembre 1913. Il a été blessé en 1916…'))}</p><p class="is-me">${esc(T('Range tout ça dans LCNDA.'))}</p><p>${esc(T('C’est fait : 7 lignes t’attendent dans « 📬 À vérifier ».'))}</p></div>`;
    const steps = fresh => `<ol class="trv-steps">
        <li><div><b>${esc(T('Garde ton code'))}</b><br>${token ? `<div class="trv-mask"><code class="trv-code1" data-lien-jeton>${esc(token)}</code><button type="button" class="button small" data-tb="copier">${esc(T('📋 Copier'))}</button></div><small class="trv-hint">${esc(T('Il n’est montré qu’une seule fois. Ne le donne à personne. Perdu ? Demande un nouveau code : l’ancien ne marche plus.'))}</small>` : `<span class="trv-hint">${esc(T('Il a été montré une seule fois. Perdu, ou un autre ordinateur ?'))}</span> <button type="button" class="button secondary small" data-tb="neuf">${esc(T('Un nouveau code…'))}</button>`}</div></li>
        <li><div><b>${esc(T('Prends le fichier pour Claude'))}</b><br><button type="button" class="button ${fresh ? '' : 'secondary '}small" data-tb="fichier">${esc(T('⤓ Le fichier lcnda-lien.mcpb'))}</button><small class="trv-hint">${esc(T('Ton code n’est pas dedans : Claude te le demandera.'))}</small></div></li>
        <li><div><b>${esc(T('Ouvre ce fichier'))}</b><br><small class="trv-hint">${esc(T('Double-clique : Claude s’ouvre et propose de l’installer. Sinon, dans les réglages de Claude, cherche « Extensions » et dépose le fichier dedans. Quand il demande « Jeton de LCNDA », colle ton code.'))}</small></div></li>
        <li><div><b>${esc(T('Parle à Claude comme d’habitude'))}</b><br><small class="trv-hint">${esc(T('À la fin, écris : « Range tout ça dans LCNDA. » Laisse LCNDA ouverte : le lien ne parle qu’à l’app ouverte sur cet ordinateur.'))}</small></div></li>
        <li><div><b>${esc(T('Reviens ici'))}</b><br><small class="trv-hint">${esc(T('Tout attend dans « 📬 À vérifier ». Rien n’est sur tes fiches tant que tu n’as pas coché.'))}</small></div></li></ol>
        <details class="trv-how" data-lien-autre><summary>${esc(T('Une autre app d’IA que Claude'))}</summary><p>${esc(T('Si elle connaît la norme MCP, ajoute ce bloc dans ses réglages, avec ton code à la place de COLLE-ICI-LE-JETON :'))}</p><pre class="trv-pre" data-lien-bloc>…</pre><div class="trv-line"><button type="button" class="button secondary small" data-tb="bloc">${esc(T('📋 Copier le bloc'))}</button></div><p class="trv-hint" data-lien-node hidden>${esc(T('Ce bloc se sert de Node : il doit être installé sur l’ordinateur.'))}</p></details>`;
    const VISIT = {allume: () => T('🔗 Lien allumé'), eteint: () => T('Lien éteint'), depose: v => T('📬 {n}', {n: pl(v.n, 'ligne déposée', 'lignes déposées')}), lit: v => T('👁 Fiche lue : {nom}', {nom: v.nom})};

    function lienHtml(s) {
        if (s.motdepasse) return UI().notice('info', esc(T('Cette généalogie a un mot de passe : le lien reste éteint avec elle.')));
        if (!s.on) return `<p>${pc('plus rien à copier, tu parles à Claude comme d’habitude', 'pas depuis un navigateur ni un téléphone, et les images se déposent à part')}</p><div class="trv-line"><button type="button" class="button" data-tb="allumer">${esc(T('🔗 Allumer le lien…'))}</button></div>`;
        const f = s.fiche;
        return `${s.autre ? UI().notice('warn', esc(T('Le lien est allumé pour une autre généalogie. Ouvre une fiche ici pour qu’il serve à celle-ci.'))) : ''}
            <h3>${esc(T('Installer dans Claude'))}</h3>${token ? steps(true) : `<details class="trv-how"><summary>${esc(T('Revoir les étapes'))}</summary>${steps(false)}</details>`}
            <h3>${esc(T('La fiche ouverte pour l’IA'))}</h3>
            ${f ? `<div class="trv-line"><span class="trv-chip">👤 <b>${esc(f.name)}</b>${f.years ? ` <small>${esc(f.years)}</small>` : ''}</span><button type="button" class="button secondary small" data-tb="ouvrir">${esc(T('Changer'))}</button><button type="button" class="button secondary small" data-tb="fermer">${esc(T('✕ Refermer'))}</button></div>
                ${M.check('data-lien-lire', f.lire, esc(T('Elle peut lire cette fiche')), pc('elle sait ce que tu as déjà : elle ne refait pas le travail', 'ce qu’elle lit part chez son fabricant, comme ce que tu lui écris'))}
                <p class="trv-hint">${esc(T('Ce qu’elle dépose va à cette personne. La fiche se referme toute seule : {quand}.', {quand: when(f.fin)}))}</p>`
            : `<p class="trv-hint">${esc(T('Aucune. L’IA peut déposer quand même : tu choisiras la personne en vérifiant.'))}</p><div class="trv-line"><button type="button" class="button secondary small" data-tb="ouvrir">${esc(T('👤 Ouvrir une fiche…'))}</button></div>`}
            <h3>${esc(T('Les dernières visites'))}</h3>${s.visites.length ? `<ul class="trv-list">${s.visites.map(v => `<li><span>${esc((VISIT[v.quoi] || (() => v.quoi))(v))} <small class="trv-d">${esc(when(v.at))}</small></span>${v.quoi === 'depose' && v.lot ? `<button type="button" class="button secondary small" data-tb="voir" data-id="${v.lot}">${esc(T('Vérifier ▸'))}</button>` : ''}</li>`).join('')}</ul>` : `<p class="trv-hint">${esc(T('Aucune pour l’instant.'))}</p>`}
            <div class="trv-line"><button type="button" class="button secondary" data-tb="eteindre">${esc(T('Éteindre le lien'))}</button><small class="trv-hint">${esc(T('Le code ne marche plus du tout ; pour rallumer, il en faudra un nouveau.'))}</small></div>`;
    }
    async function light(b) {
        const r = await write('allumer'); token = r.jeton; await M.views.auto(b); say(T('Le lien est allumé.')); b.querySelector('[data-lien-jeton]')?.scrollIntoView({block: 'center'});
    }
    const before = (b, neuf) => ext.openDialog({eyebrow: T('🔗 Sans rien copier'), title: neuf ? T('Un nouveau code ?') : T('Allumer le lien ?'), submitLabel: neuf ? T('Donner un nouveau code') : T('Allumer'), body: `<div class="trv-dlg">${neuf ? `<p>${esc(T('L’ancien code ne marchera plus : il faudra coller le nouveau dans Claude.'))}</p>` : `<ul>
        <li>${esc(T('L’IA pourra déposer des lignes à vérifier, et rien d’autre : ni changer, ni effacer, ni ranger.'))}</li><li>${esc(T('Elle ne lit une fiche que si tu l’ouvres pour elle, une à la fois, pendant 24 heures au plus.'))}</li><li>⚠️ ${esc(T('Ce qu’elle lit part chez son fabricant (Anthropic pour Claude), comme tout ce que tu lui écris.'))}</li><li>${esc(T('Le lien ne sort pas de cet ordinateur, et ne marche que quand LCNDA est ouverte.'))}</li><li>${esc(T('Chaque visite est notée ici et dans le registre. Tu éteins quand tu veux.'))}</li></ul>`}</div>`, onSubmit: async () => { try { await light(b); } catch (e) { oops(e); return false; } return true; }});

    let pack = null; const bundle = async () => (pack = pack || await get('trv_lien_paquet'));
    const block = p => JSON.stringify({mcpServers: {lcnda: p.commande}}, null, 2);

    /* ═════════ 🔑 avec sa clé ═════════ */
    const LIMITS = 'L’IA répond avec ce qu’elle a appris : depuis l’app, elle n’ouvre aucun site. Elle est utile pour savoir où chercher et quoi lire. Pour une vraie recherche sur Internet, sers-toi de Claude avec le lien ci-dessus, ou colle sa réponse.';
    async function keyHtml() {
        const s = ext.iaEnLigne ? await ext.iaEnLigne.state(true).catch(() => null) : null, on = !!s?.enabled && !s.guest, p = s?.providers?.[s.provider];
        return `<p>${esc(T('Dans le menu ⋯ d’une fiche : « 🔎 Chercher avec l’IA ». Tu écris ta question, tu vois ce qui part et le prix le plus haut, puis tu envoies. Les réponses arrivent déjà en lignes à vérifier.'))}</p><p>${pc('tout se passe dans l’app', 'une clé se paie à l’usage, en plus d’un abonnement ; mêmes avertissements que l’IA en ligne')}</p>${UI().notice('info', esc(T(LIMITS)))}
            ${on ? `<p>${H('L’IA en ligne est allumée : {qui}.', {qui: `<b>${esc([p?.label ? T(p.label) : '', s.model].filter(Boolean).join(' · '))}</b>`})}</p>${M.check('data-cle-voir', M.S().cle, esc(T('Montrer « 🔎 Chercher avec l’IA » dans le menu ⋯ des fiches')))}<div class="trv-line"><button type="button" class="button secondary" data-tb="chercher">${esc(T('🔎 Poser une question…'))}</button><button type="button" class="trv-lk" data-tb="regler">${esc(T('⚙️ Ses réglages'))}</button></div>`
            : `<p>${esc(T('L’IA en ligne est éteinte : c’est le réglage de départ. Il faut une clé, un modèle et une limite de dépense par mois.'))}</p><div class="trv-line"><button type="button" class="button secondary" data-tb="regler">${esc(T('⚙️ Réglages de l’IA en ligne'))}</button></div>`}`;
    }
    /** ce qui ressemble à une adresse, un courriel ou un téléphone ne part jamais : on l'enlève avant (le serveur le refuserait) */
    const strip = t => t.replace(/[\w.+-]+@[\w-]+\.[\w.]{2,}/gu, '…').replace(/(?:\+33\s?|\b0)[1-9](?:[\s.-]?\d{2}){4}\b/gu, '…').replace(/\b\d{1,4}\s*(?:bis|ter)?\s*,?\s+(?=(?:rue|avenue|av\.|boulevard|bd|chemin|all[ée]e|impasse|place|route|quai|cours|square|passage|lotissement|r[ée]sidence|faubourg|sentier|voie)\b)/giu, '').replace(/\b(?:F-)?\d{5}\s+(?=[A-ZÉÈÀ][\p{L}'’ -]{2,})/gu, '');
    const ask = (q, known) => `${known ? `${known.trim()}\n\n` : ''}Ma question : ${q.trim()}

Tu n’as pas accès à Internet ici : tu réponds avec ce que tu as appris. N’affirme rien sur cette personne que tu ne saches vraiment ; ne donne jamais une cote, une adresse de page ou une date au hasard. Ce que tu peux surtout faire : dire où chercher (quelles archives, quelles séries, quelles bases), quoi lire, et ce que l’époque ou le lieu permettent de supposer. Mets tout cela dans « pistes ».

${X.consigne(M.S()).replace('Fais la liste de tout ce que nous avons trouvé dans cette conversation, pour que je la range dans mon logiciel de généalogie.', 'Donne ta réponse sous la forme d’une liste, pour que je la range dans mon logiciel de généalogie.').replace(/\nSi tu peux créer un fichier.*$/, '')}`;
    /** 🔎 Chercher avec l'IA : la question, ce qu'on joint, puis l'envoi de l'IA en ligne (aperçu exact, prix, refus) */
    M.search = async (id = 0) => {
        const s = ext.iaEnLigne ? await ext.iaEnLigne.state(true).catch(() => null) : null; if (!s?.enabled || s.guest) { ext.openDialog({eyebrow: T('🔎 Chercher avec l’IA'), title: T('L’IA en ligne est éteinte'), body: `<div class="trv-dlg"><p>${esc(T('Pour chercher depuis l’app, il faut ta propre clé, un modèle et une limite de dépense par mois. Sans clé, tu peux coller la réponse de n’importe quelle IA : c’est gratuit.'))}</p></div>`, submitLabel: T('⚙️ Réglages de l’IA en ligne'), onSubmit: async () => { ext.assistantIA?.openSettings?.(); return true; }}); return; }
        let p = null; if (id) { try { p = (await get('trv_person', {id})).person; } catch (e) { oops(e); return; } } else { p = await M.pick(T('Sur qui veux-tu chercher ?')); if (!p) return; }
        let r; try { r = await get('trv_share', {id: p.id}); } catch (e) { oops(e); return; } if (!r.ok) { ext.openDialog({eyebrow: T('🔎 Chercher avec l’IA'), title: p.name, body: `<div class="trv-dlg">${UI().notice('warn', esc(r.why === 'private' ? T('Cette fiche est confidentielle : rien n’en sort.') : T('Cette personne est peut-être vivante : rien n’en sort. Si elle est morte, écris son décès sur sa fiche.')))}</div>`, submitLabel: T('Fermer'), onSubmit: async () => true}); return; }
        const known = strip(X.resume(r.known));
        ext.openDialog({eyebrow: T('🔎 Chercher avec l’IA'), title: p.name, wide: true, submitLabel: T('Voir ce qui part et le prix ▸'), body: `<div class="trv-dlg"><label class="trv-in1">${esc(T('Ta question'))}<textarea name="q" rows="3" maxlength="2000" required placeholder="${esc(T('Ex. : où chercher son dossier militaire ? Que faisait un maréchal-ferrant dans ce village en 1850 ?'))}"></textarea></label>${UI().notice('info', esc(T(LIMITS)))}
            <details class="trv-see" open><summary>${esc(T('Ce que tu sais déjà de cette personne'))}</summary>${M.check('name="k"', true, esc(T('Le joindre à la question')), pc('l’IA ne refait pas ce qui est fait', 'relis-le : c’est ce qui part'))}<textarea class="trv-code" name="r" rows="10">${esc(known)}</textarea><p class="trv-hint">${esc(T('Sans personne vivante, sans fiche ni fait confidentiel, sans tes notes, sans adresse.'))}</p></details></div>`,
            onSubmit: async f => {
                const q = f.elements.q.value.trim(); if (q.length < 5) { say(T('Écris d’abord ta question.'), 'error'); f.elements.q.focus(); return false; }
                const text = ask(q, f.elements.k.checked ? f.elements.r.value : ''); setTimeout(() => go(p, text, q), 0); return true;
            }});
    };
    async function go(p, text, q) {
        const r = await ext.iaEnLigne.run({task: 'chercher', text, person_ids: [p.id]}); if (!r) return;
        const n = X.parse(r.text).rows.length; if (!n) { M.show({eyebrow: T('🔎 Chercher avec l’IA'), title: T('La réponse n’a pas la forme attendue'), body: `<p>${esc(T('La voici telle quelle : tu peux la copier, ou la poser dans « ＋ Nouveau » pour que l’app y cherche des dates et des noms.'))}</p><textarea class="trv-code" rows="16" readonly>${esc(r.text)}</textarea>`}); return; }
        M.answer = {text: r.text, person: p.id, name: [r.provider_label, r.model].filter(Boolean).join(', '), q}; ext.rangerTrouve.open('trouvailles', {person: p.id, answer: 1}); if (r.truncated) say(T('La réponse a été coupée : il manque peut-être la fin.'), 'error');
    }

    /* ═════════ la vue ═════════ */
    M.views.auto = async b => {
        clearInterval(timer); const {w, ok, wait} = M.frame(b); wait(); let s; try { s = await get('trv_lien_etat'); } catch (e) { if (ok()) w.innerHTML = UI().notice('error', esc(e.message)); return; } if (!ok()) return; if (!s.on) token = '';
        w.innerHTML = `<section class="trv-card"><h2>${esc(T('🔗 Claude range tout seul'))} <span class="trv-on ${s.on ? 'is-on' : ''}">${esc(s.on ? T('allumé') : T('éteint'))}</span></h2><div class="trv-two"><div data-lien>${lienHtml(s)}</div><div>${talk()}<h3>${esc(T('Ce qu’il faut savoir'))}</h3><ul>${KNOW.map(k => `<li>${esc(T(k))}</li>`).join('')}</ul></div></div></section><section class="trv-card"><h2>${esc(T('🔑 Depuis l’app, avec ta clé'))}</h2><div data-cle>${UI().spinner(T('Ouverture…'))}</div></section>`;
        keyHtml().then(h => { const o = w.querySelector('[data-cle]'); if (o) o.innerHTML = h; });
        const draw = async () => { const n = await get('trv_lien_etat'); if (!ok()) return; const o = w.querySelector('[data-lien]'); if (o) { o.innerHTML = lienHtml(n); fill(); } s = n; };
        const fill = () => w.querySelectorAll('[data-lien-autre]').forEach(d => d.addEventListener('toggle', async () => { if (!d.open) return; try { const p = await bundle(); d.querySelector('[data-lien-bloc]').textContent = block(p); d.querySelector('[data-lien-node]').hidden = p.commande.command !== 'node'; } catch (e) { oops(e); } })); fill();
        // tant que cette vue est ouverte et le lien allumé : les visites et le compteur arrivent tout seuls
        if (s.on) timer = setInterval(async () => { if (!ok()) return clearInterval(timer); if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return; try { const n = await get('trv_lien_etat'); if (ok() && JSON.stringify(n.visites) !== JSON.stringify(s.visites)) { const inside = w.querySelector('[data-lien]')?.contains(document.activeElement); if (!inside) { s = n; w.querySelector('[data-lien]').innerHTML = lienHtml(n); fill(); } M.state(); } } catch (_) { /* l'app se relance : au prochain tour */ } }, 10000);
        w.addEventListener('change', async e => { const x = e.target; try {
            if (x.matches('[data-lien-lire]')) { await write('ouvrir', {person_id: s.fiche.id, lire: x.checked}); await draw(); say(x.checked ? T('L’IA peut lire cette fiche.') : T('L’IA ne peut plus la lire.')); }
            else if (x.matches('[data-cle-voir]')) M.saveS({cle: x.checked}); } catch (err) { oops(err); draw().catch(() => {}); } });
        M.press(w, {allumer: () => { before(b, false); }, neuf: () => { before(b, true); }, voir: (_, id) => M.reopen(id), regler: () => { ext.assistantIA?.openSettings?.(); }, chercher: () => M.search(0),
            copier: async () => say(await M.copy(token) ? T('Copié : colle-le dans Claude quand il demande « Jeton de LCNDA ».') : T('Je n’ai pas pu copier : copie le texte à la main.')),
            bloc: async () => { const p = await bundle(); say(await M.copy(block(p)) ? T('Copié.') : T('Je n’ai pas pu copier : copie le texte à la main.')); },
            fichier: async () => { const p = await bundle(), z = await window.LCNDA_SHEET.makeZip([{name: 'manifest.json', data: JSON.stringify(p.manifest, null, 2)}, {name: 'server/index.js', data: p.index}], 'application/octet-stream'); save(z, p.nom); say(T('Le fichier est dans tes téléchargements : ouvre-le.')); },
            ouvrir: async () => { const p = await M.pick(T('Quelle fiche ouvrir pour l’IA ?')); if (!p) return; await write('ouvrir', {person_id: p.id, lire: false}); await draw(); }, fermer: async () => { await write('fermer'); await draw(); },
            eteindre: async () => { await write('eteindre'); token = ''; await M.views.auto(b); say(T('Le lien est éteint.')); }});
    };
})();
