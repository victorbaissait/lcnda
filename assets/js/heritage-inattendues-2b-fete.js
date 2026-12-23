/* LCNDA — Idées inattendues, suite : « Fêtes et jeux » (15 à 17). Chargé à la demande après heritage-inattendues-2b-terrain.js (ext.I2B).
 *  📽️ L'écran de la cousinade : un seul écran à projeter le jour J, fait des morceaux qui existent — la cousinade (🎉 liste Cousinades :
 *     invités, présence, branches ; lib/cousinade.php), un diaporama des ancêtres (et ✨ Récit d'une vie, heritage-slideshow.js), l'arbre
 *     qui se remplit des présents, 📱 le quiz sur les téléphones (app-jeu-cousinade.js, ouvert par LCNDA_PARTS.openFamilyGame), le livre
 *     d'or (ci-dessous) et les résultats. Sur l'ordinateur principal seulement (la cousinade contient des vivants).
 *  🖊️ Livre d'or de la cousinade : les téléphones écrivent par la salle des jeux de la cousinade (electron/jeu-cousinade-salle.js, étape
 *     « texte », 150 caractères, réseau de la maison seulement, jamais en ligne) — le SEUL chemin par lequel un invité écrit. Rien n'est
 *     gardé avant que tu le relises (✓ Garder / ✗ Écarter) ; puis le livre s'imprime (tresor_items, sorte « cousbook »).
 *  🃏 L'album des cousins : les cousins vivants d'aujourd'hui en vignettes numérotées (album à cases + planche à découper). Seulement pour
 *     le propriétaire, seulement imprimé : ni export, ni copie dans les médias, ni consultation, ni invité.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const I = ext.I2B; if (!I) return;
    const {C, t, esc, xesc, RO, GUEST, pref, setPref, radios, radioVal, adv, colorSlot, mountColors, colorOf, toast, undo, svgData, printSvgs, toLayout, textSvg, safe} = I;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const ownerOnly = (host, T, what) => { host.innerHTML = `${T.empty(t('{what} : seulement sur l’ordinateur principal, hors consultation (on y voit des personnes vivantes).', {what: t(what)}), {icon: '🔒'})}`; };
    /** les cousinades (liste) et le choix gardé */
    async function pickCousinade(T, key) {
        const list = (await T.api('cousinade', {op: 'list'}).catch(() => ({items: []}))).items || [], pr = pref(key);
        const cid = list.some(c => c.id === Number(pr.cid)) ? Number(pr.cid) : list[0]?.id || 0;
        return {list, cid};
    }
    const cousSelect = (list, cid) => `<label class="i2b-field">${esc(t('La cousinade'))}<select name="cid">${list.map(c => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.title || t('Cousinade'))}${c.date_text ? ` · ${esc(c.date_text)}` : ''}</option>`).join('')}</select></label>`;
    const noCous = (host, T) => { host.innerHTML = T.empty(t('Aucune cousinade pour l’instant : crée-la dans la liste Cousinades (Listes → 🎉 Cousinades).'), {icon: '🎉'}); };
    const bookItems = async (T, cid) => (await T.items('cousbook').catch(() => [])).filter(x => Number(x.data?.cid) === Number(cid)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));

    /* ═════════ 📽️ 15. L'écran de la cousinade ═════════ */
    const SCENES = [['diapo', '🎞', 'Diaporama'], ['arbre', '🌳', 'L’arbre des présents'], ['quiz', '📱', 'Le quiz'], ['livre', '🖊️', 'Le livre d’or'], ['resultats', '🏆', 'Résultats']];
    function presentTreeSvg(c, fill, {names = 'none', ink = '#111111', leaf = '#2f8f46', W = 960, H = 540} = {}) {
        const bs = fill.branches, n = Math.max(1, bs.length), cx = W / 2, baseY = H - 40, topY = 120;
        let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="system-ui, sans-serif" role="img"><rect width="${W}" height="${H}" fill="#fffdf6"/>`;
        s += `<path d="M${cx - 18} ${baseY}L${cx - 10} ${topY + 120}L${cx + 10} ${topY + 120}L${cx + 18} ${baseY}Z" fill="#7a5230"/>`;
        s += `<text x="${cx}" y="${H - 14}" text-anchor="middle" font-size="20" font-weight="800" fill="${ink}">${xesc(c.ancestor?.name || c.ancestor_name || c.title || '')}</text>`;
        bs.forEach((b, i) => {
            const a = Math.PI * (0.12 + 0.76 * (n === 1 ? 0.5 : i / (n - 1))), bx = cx - Math.cos(a) * (W * 0.36), by = topY + 40 + Math.abs(Math.cos(a)) * 120 - Math.sin(a) * 60;
            s += `<path d="M${cx} ${topY + 130}Q${(cx + bx) / 2} ${by + 70} ${bx} ${by}" fill="none" stroke="#7a5230" stroke-width="${6 + Math.min(10, b.invited / 3)}" stroke-linecap="round"/>`;
            const R = 22 + Math.min(50, b.invited * 2.2);
            s += `<circle cx="${bx}" cy="${by - 10}" r="${R}" fill="${leaf}" fill-opacity="${0.15 + 0.85 * (b.invited ? b.present / b.invited : 0)}" stroke="${leaf}" stroke-width="2"/>`;
            for (let k = 0; k < Math.min(b.present, 40); k++) { const ang = k * 2.39996, rr = Math.sqrt((k + 0.5) / Math.max(1, Math.min(b.present, 40))) * (R - 6); s += `<circle cx="${(bx + Math.cos(ang) * rr).toFixed(1)}" cy="${(by - 10 + Math.sin(ang) * rr).toFixed(1)}" r="4" fill="#fff" stroke="${leaf}"/>`; }
            s += `<text x="${bx}" y="${by - R - 18}" text-anchor="middle" font-size="16" font-weight="800" fill="${ink}">${xesc(b.name || t('Autres'))}</text><text x="${bx}" y="${by - R - 2}" text-anchor="middle" font-size="14" fill="${ink}">${xesc(t('{p} présents sur {i}', {p: b.present, i: b.invited}))}</text>`;
            if (names === 'first' && b.firsts.length) s += `<text x="${bx}" y="${by + R + 8}" text-anchor="middle" font-size="12" fill="${ink}">${xesc(b.firsts.slice(0, 8).join(', ') + (b.firsts.length > 8 ? '…' : ''))}</text>`;
        });
        s += `<text x="${cx}" y="40" text-anchor="middle" font-size="30" font-weight="900" fill="${ink}">${xesc(t('{p} présents sur {i} invités', {p: fill.present, i: fill.invited}))}</text>`;
        return s + '</svg>';
    }
    async function viewScreen(host, T) {
        if (RO()) return ownerOnly(host, T, 'L’écran de la cousinade');
        const {list, cid: c0} = await pickCousinade(T, 'screen'); if (!list.length) return noCous(host, T);
        const pr = pref('screen'), tr = await T.tree();
        let cid = c0, cous = null, scene = SCENES.some(s => s[0] === pr.scene) ? pr.scene : 'arbre', timer = 0, poll = 0, slide = 0;
        host.innerHTML = `<form class="i2b-panel" data-i2b-scr data-lc-nosubmit>${cousSelect(list, cid)}
              ${radios('auto', [['0', 'Je change d’écran moi-même', '✓ on montre ce qu’on veut quand on veut · ✗ il faut quelqu’un à l’ordinateur'], ['20', 'Les écrans défilent tout seuls (20 s)', '✓ la fête s’anime sans personne · ✗ on ne choisit pas le moment']], String(pr.auto ?? '0'), 'Le défilement')}
              ${adv(`${radios('names', [['none', 'Seulement les nombres', '✓ discret · ✗ moins personnel'], ['first', 'Les prénoms des présents', '✓ chacun se retrouve · ✗ des prénoms de vivants à l’écran (dans la salle seulement)']], pr.names || 'none', 'L’arbre des présents')}
                <div class="i2b-cols">${colorSlot('leaf', 'Couleur des feuilles', '#2f8f46')}${colorSlot('ink', 'Couleur du texte', '#111111')}</div>`)}
            </form>
            <div class="i2b-screen" data-i2b-screen><nav class="i2b-scenes" aria-label="${esc(t('Les écrans'))}">${SCENES.map(([k, ic, l]) => `<button type="button" class="button small secondary" data-i2b-scene="${k}" aria-pressed="${k === scene}">${ic} ${esc(t(l))}</button>`).join('')}<button type="button" class="button small" data-i2b-full>${esc(t('⛶ Projeter (plein écran)'))}</button></nav><div class="i2b-stagebig" data-i2b-big></div></div>`;
        const form = host.querySelector('[data-i2b-scr]'), big = host.querySelector('[data-i2b-big]'), screen = host.querySelector('[data-i2b-screen]');
        mountColors(form, pr);
        const load = async () => { try { cous = await T.api('cousinade', {op: 'get', id: cid}); } catch (err) { cous = null; big.innerHTML = UI().notice ? UI().notice('error', err.message || String(err)) : esc(err.message); } };
        const ancestorsWithPhotos = () => { const a = cous?.ancestor_id; if (!a) return []; const ids = [a, ...(cous.ancestor2_id ? [cous.ancestor2_id] : []), ...T.ancestors(tr, a, 6).map(x => x.id)];
            return ids.map(id => tr.byId.get(id)).filter(p => safe(p)); };
        let lastTree = '';
        const show = async () => {
            if (!cous) return; host.querySelectorAll('[data-i2b-scene]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.i2bScene === scene)));
            const fill = C.branchFill(cous.guests || [], cous.branches || []), ink = colorOf(form, 'ink', '#111111'), leaf = colorOf(form, 'leaf', '#2f8f46');
            if (scene === 'diapo') { const ps = ancestorsWithPhotos(); if (!ps.length) { big.innerHTML = T.empty(t('Aucun ancêtre à montrer.'), {icon: '🎞'}); return; }
                const p = ps[slide % ps.length], story = T.story(tr, p).slice(0, 3).join(' ');
                big.innerHTML = `<div class="i2b-slide">${T.portraitUrl(p) ? `<img src="${esc(T.portraitUrl(p))}" alt="${esc(T.name(p))}">` : '<div class="i2b-noimg">🌳</div>'}<div><h2>${esc(T.name(p))}</h2><p class="i2b-life">${esc(T.life(p))}</p><p>${esc(story)}</p></div></div>
                    <p class="i2b-row"><button type="button" class="button small secondary" data-i2b-story>${esc(t('🎞 Le récit de sa vie en diaporama'))}</button></p>`; return; }
            if (scene === 'arbre') { lastTree = presentTreeSvg(cous, fill, {names: radioVal(form, 'names') || 'none', ink, leaf}); big.innerHTML = `<div class="i2b-svg">${lastTree}</div>`; return; }
            if (scene === 'quiz') { big.innerHTML = `<div class="i2b-center"><h2>📱 ${esc(t('Le quiz de la cousinade sur les téléphones'))}</h2><p>${esc(t('Les questions sont tirées de l’arbre (jamais une personne vivante) ; chacun répond sur son téléphone, sur le wifi de la maison.'))}</p><button type="button" class="button" data-i2b-quiz>${esc(t('▶ Lancer le quiz'))}</button></div>`; return; }
            if (scene === 'livre') { const items = (await bookItems(T, cid)).slice(-12);
                big.innerHTML = items.length ? `<div class="i2b-wall">${items.map(x => `<figure>${x.data?.file ? `<img src="media/${encodeURIComponent(x.data.file)}" alt="">` : ''}<blockquote>${esc(x.body)}</blockquote><figcaption>— ${esc(x.data?.author || '')}</figcaption></figure>`).join('')}</div>`
                    : `<div class="i2b-center"><h2>🖊️ ${esc(t('Le livre d’or'))}</h2><p>${esc(t('Pas encore de mot : ouvre le livre d’or aux téléphones (🖊️ Livre d’or de la cousinade).'))}</p></div>`; return; }
            const max = Math.max(1, ...fill.branches.map(b => b.invited));
            big.innerHTML = `<div class="i2b-results"><h2>🏆 ${esc(t('{p} présents sur {i} invités', {p: fill.present, i: fill.invited}))}</h2><ul>${fill.branches.map(b => `<li><span>${esc(b.name || t('Autres'))}</span><i style="width:${Math.round(100 * b.present / max)}%"></i><b>${b.present} / ${b.invited}</b></li>`).join('')}</ul></div>`;
        };
        const setAuto = () => { clearInterval(timer); const s = Number(radioVal(form, 'auto')) || 0; if (s) timer = setInterval(() => { if (!host.isConnected) { clearInterval(timer); return; } const i = SCENES.findIndex(x => x[0] === scene); scene = SCENES[(i + 1) % SCENES.length][0]; if (scene === 'quiz') scene = SCENES[(i + 2) % SCENES.length][0]; slide++; show(); }, s * 1000); };
        form.addEventListener('change', async e => { if (e.target.name === 'cid') { cid = Number(e.target.value); await load(); }
            setPref('screen', {cid, scene, auto: radioVal(form, 'auto'), names: radioVal(form, 'names'), leaf: colorOf(form, 'leaf', '#2f8f46'), ink: colorOf(form, 'ink', '#111111')}); setAuto(); show(); });
        host.addEventListener('click', async e => {
            const s = e.target.closest('[data-i2b-scene]'); if (s) { scene = s.dataset.i2bScene; setPref('screen', {scene}); show(); return; }
            if (e.target.closest('[data-i2b-full]')) { try { if (document.fullscreenElement) await document.exitFullscreen(); else await screen.requestFullscreen?.(); } catch (_) { /* refusé */ } return; }
            if (e.target.closest('[data-i2b-quiz]')) { if (window.LCNDA_PARTS?.openFamilyGame) await window.LCNDA_PARTS.openFamilyGame('cousquiz'); else toast(t('Les jeux ne sont pas prêts.'), 'error'); return; }
            if (e.target.closest('[data-i2b-story]')) { const ps = ancestorsWithPhotos(), p = ps[slide % ps.length]; if (p && ext.storyThenOpen) ext.storyThenOpen({personId: p.id}); }
        });
        // la présence change pendant la fête (liste Cousinades › Jour J) : relue toutes les 20 s
        poll = setInterval(async () => { if (!host.isConnected) { clearInterval(poll); clearInterval(timer); return; } if (document.hidden) return; await load(); if (scene !== 'diapo') show(); }, 20000);
        await load(); setAuto(); await show();
        T.actions(host, {print: {title: t('L’arbre des présents et les résultats'), run: () => { const fill = C.branchFill(cous?.guests || [], cous?.branches || []); printSvgs(t('L’écran de la cousinade'), [presentTreeSvg(cous || {}, fill, {names: 'none', ink: colorOf(form, 'ink', '#111111'), leaf: colorOf(form, 'leaf', '#2f8f46')})], '.pg svg{width:270mm;height:auto}@page{size:A4 landscape}'); }},
            layout: async () => { const fill = C.branchFill(cous?.guests || [], cous?.branches || []); return T.toLayout(t('L’arbre des présents'), svgData(presentTreeSvg(cous || {}, fill, {names: 'none'})), {w: 297, h: 167}); }});
    }
    I.views['ecran-cousinade'] = viewScreen;

    /* ═════════ 🖊️ 16. Livre d'or de la cousinade ═════════ */
    const salle = () => window.lcnda?.jeuSalle || null;
    async function viewBook(host, T) {
        if (GUEST()) { host.innerHTML = T.empty(t('Sur un appareil invité, rien ne s’écrit ici : le livre d’or s’écrit depuis la page du téléphone (le code à 4 chiffres affiché sur l’écran de la fête).'), {icon: '🖊️'}); return; }
        if (RO()) return ownerOnly(host, T, 'Le livre d’or de la cousinade');
        const {list, cid: c0} = await pickCousinade(T, 'book'); if (!list.length) return noCous(host, T);
        let cid = c0, items = [], pending = [], st = null, stepId = 0, tick = 0, lastBump = 0;
        const seen = new Set();
        host.innerHTML = `<p class="i2b-note">${esc(t('Chacun écrit un mot depuis son téléphone, sur le wifi de la maison (la même salle que le quiz de la cousinade : un code à 4 chiffres). Rien n’est gardé avant que tu le relises. Rien ne part sur Internet.'))}</p>
            <form class="i2b-panel" data-i2b-bk data-lc-nosubmit>${cousSelect(list, cid)}</form>
            <section class="i2b-card"><h3>📱 ${esc(t('Les téléphones'))}</h3><div data-i2b-room></div></section>
            <section class="i2b-card"><h3>🔎 ${esc(t('À relire'))}</h3><div data-i2b-pend></div></section>
            <form class="i2b-panel i2b-grid2" data-i2b-add data-lc-nosubmit><h3 class="i2b-wide">✍️ ${esc(t('Écrire un mot ici'))}</h3><label class="i2b-field">${esc(t('Écrit par'))}<input name="author" maxlength="60"></label><label class="i2b-field">${esc(t('Une photo (facultatif)'))}<input type="file" name="file" accept="image/*"></label><label class="i2b-field i2b-wide">${esc(t('Le mot'))}<textarea name="text" rows="2" maxlength="600"></textarea></label><div class="i2b-row"><button type="submit" class="button">${esc(t('＋ Mettre dans le livre'))}</button></div></form>
            <section class="i2b-card"><h3>📖 ${esc(t('Le livre'))}</h3><div data-i2b-book></div></section>`;
        const room = host.querySelector('[data-i2b-room]'), pend = host.querySelector('[data-i2b-pend]'), bookEl = host.querySelector('[data-i2b-book]');
        const drawBook = async () => { items = await bookItems(T, cid);
            bookEl.innerHTML = items.length ? `<div class="i2b-wall is-book">${items.map(x => `<figure data-i2b-bkid="${x.id}">${x.data?.file ? `<img src="media/${encodeURIComponent(x.data.file)}" alt="">` : ''}<blockquote>${esc(x.body)}</blockquote><figcaption>— ${esc(x.data?.author || '')}</figcaption><button type="button" class="link-button h-tr-noprint" data-i2b-bkdel="${x.id}">${esc(t('Retirer'))}</button></figure>`).join('')}</div>` : T.empty(t('Le livre est encore vide.'), {icon: '📖'}); };
        const drawPend = () => { pend.innerHTML = pending.length ? `<ul class="i2b-list">${pending.map((p, i) => `<li class="i2b-item"><div class="i2b-grow"><q>${esc(p.text)}</q><br><small>— ${esc(p.author)}</small></div><button type="button" class="button small" data-i2b-keep="${i}">${esc(t('✓ Garder'))}</button><button type="button" class="button small secondary" data-i2b-drop="${i}">${esc(t('✗ Écarter'))}</button></li>`).join('')}</ul>` : `<p class="i2b-note">${esc(t('Rien à relire pour l’instant.'))}</p>`; };
        const keep = async (text, author, file = null) => {
            let m = null; if (file) m = await T.upload(file, 'image', t('Livre d’or de la cousinade'), file.name || 'photo.jpg');
            const r = await T.save({kind: 'cousbook', title: `${list.find(c => c.id === cid)?.title || t('Cousinade')} — ${author}`.slice(0, 290), body: text, data: {cid, author, ok: true, media_id: m?.media_id || null, file: m?.filename || ''}});
            await drawBook(); return r?.id;
        };
        const roomStep = () => ({id: ++stepId, kind: 'texte', prompt: t('Un mot pour le livre d’or'), sub: t('Ton prénom est ton pseudo. 150 caractères au plus ; tu peux en écrire plusieurs.'), ends: 0});
        const drawRoom = () => {
            const b = salle();
            if (!b) { room.innerHTML = UI().notice ? UI().notice('info', t('Les téléphones ne peuvent écrire que si l’app installée tourne sur cet ordinateur (pas dans un navigateur). Tu peux écrire les mots ci-dessous.')) : ''; return; }
            room.innerHTML = st?.on ? `<p class="i2b-big">${esc(t('Code : {code}', {code: st.code || ''}))}</p><p><code>${esc(st.url || '')}</code></p><div class="i2b-qr">${ext.qr?.svg ? ext.qr.svg(`${st.url}/#${st.code}`, {quiet: 2}).svg : ''}</div><p>${esc(t('{n} téléphones', {n: (st.players || []).length}))}</p><button type="button" class="button secondary" data-i2b-close>${esc(t('⏹ Fermer la salle'))}</button>`
                : `<button type="button" class="button" data-i2b-open>${esc(t('📱 Ouvrir le livre aux téléphones'))}</button>`;
        };
        const harvest = async () => {
            const b = salle(); if (!b || !host.isConnected) { clearTimeout(tick); return; }
            st = await b.state().catch(() => null);
            if (st?.on) {
                let fresh = 0; const names = new Map((st.players || []).map(p => [p.id, p.pseudo]));
                Object.entries(st.answers || {}).forEach(([pid, a]) => { const k = `${stepId}|${pid}|${a.v}`; if (seen.has(k) || typeof a.v !== 'string') return; seen.add(k); pending.push({text: a.v, author: names.get(pid) || '?'}); fresh++; });
                if (fresh) drawPend();
                if (fresh && Date.now() - lastBump > 4000) { lastBump = Date.now(); await b.step(roomStep()).catch(() => {}); } // une nouvelle page : chacun peut réécrire
            }
            drawRoom(); tick = setTimeout(harvest, 1500);
        };
        host.addEventListener('change', async e => { if (e.target.name === 'cid') { cid = Number(e.target.value); setPref('book', {cid}); await drawBook(); } });
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-i2b-add]'); if (!f) return; e.preventDefault();
            const text = f.elements.text.value.trim(), author = f.elements.author.value.trim();
            if (!author) return T.fail(f.elements.author, t('Ce champ est à remplir.')); if (!text) return T.fail(f.elements.text, t('Ce champ est à remplir.'));
            try { const id = await keep(text, author, f.elements.file.files[0] || null); f.reset(); undo(t('Le mot est dans le livre.'), async () => { if (id) await T.post('tresor_write', {op: 'delete', id}); await drawBook(); }); } catch (err) { toast(err.message || String(err), 'error'); } });
        host.addEventListener('click', async e => {
            const k = e.target.closest('[data-i2b-keep]'); if (k) { const p = pending.splice(Number(k.dataset.i2bKeep), 1)[0]; drawPend(); if (p) { const id = await keep(p.text, p.author); undo(t('Gardé dans le livre.'), async () => { if (id) await T.post('tresor_write', {op: 'delete', id}); pending.push(p); drawPend(); await drawBook(); }); } return; }
            const d = e.target.closest('[data-i2b-drop]'); if (d) { const i = Number(d.dataset.i2bDrop), p = pending.splice(i, 1)[0]; drawPend(); if (p) undo(t('Mot écarté.'), () => { pending.splice(i, 0, p); drawPend(); }); return; }
            const r = e.target.closest('[data-i2b-bkdel]'); if (r) { await T.removeUndo(Number(r.dataset.i2bBkdel), {msg: t('Mot retiré du livre.'), after: drawBook}); return; }
            if (e.target.closest('[data-i2b-open]')) { const b = salle(); if (!b) return; const res = await b.open({kind: 'quiz', title: t('Livre d’or')}).catch(err => ({ok: false, error: err?.message}));
                if (!res?.ok) { toast(res?.error === 'noprivate' ? t('Cet ordinateur n’est branché sur aucun réseau de la maison (wifi ou câble) : les téléphones ne peuvent pas le joindre.') : t('La salle n’a pas pu s’ouvrir : {err}', {err: res?.error || '?'}), 'error'); return; }
                await b.step(roomStep()).catch(() => {}); clearTimeout(tick); harvest(); return; }
            if (e.target.closest('[data-i2b-close]')) { await salle()?.close?.().catch(() => {}); st = null; drawRoom(); }
        });
        drawRoom(); drawPend(); await drawBook();
        if (salle()) { st = await salle().state().catch(() => null); if (st?.on) harvest(); }
        const pages = () => { const W = 210, H = 297, per = 6, out = []; for (let i = 0; i < Math.max(1, items.length); i += per) { let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" font-family="Georgia, serif"><rect width="${W}" height="${H}" fill="#fffdf6"/>`;
            if (!i) s += `<text x="${W / 2}" y="18" text-anchor="middle" font-size="9" font-weight="700">${xesc(t('Le livre d’or de « {name} »', {name: list.find(c => c.id === cid)?.title || t('Cousinade')}))}</text>`;
            items.slice(i, i + per).forEach((x, j) => { const y = 28 + j * 44; const words = String(x.body).split(/\s+/); let line = '', ly = y + 8, body = '';
                words.forEach(w => { if ((line + ' ' + w).length > 70) { body += `<text x="20" y="${ly}" font-size="4.6" font-style="italic">${xesc(line)}</text>`; ly += 6; line = w; } else line = (line + ' ' + w).trim(); });
                body += `<text x="20" y="${ly}" font-size="4.6" font-style="italic">${xesc(line)}</text><text x="${W - 20}" y="${ly + 8}" text-anchor="end" font-size="4">— ${xesc(x.data?.author || '')}</text>`;
                s += `<rect x="14" y="${y}" width="${W - 28}" height="40" fill="none" stroke="#b9852f" stroke-width="0.4"/>${body}`; });
            out.push(s + '</svg>'); } return out; };
        T.actions(host, {print: {title: t('Le livre d’or (aperçu, A4, ⤓ PDF)'), run: () => printSvgs(t('Livre d’or de la cousinade'), pages(), '.pg svg{width:210mm;height:297mm}')}, layout: async () => toLayout(T, t('Livre d’or de la cousinade'), pages()[0])});
    }
    I.views['livre-or-cousinade'] = viewBook;

    /* ═════════ 🃏 17. L'album des cousins ═════════ */
    async function viewAlbum(host, T) {
        if (RO()) return ownerOnly(host, T, 'L’album des cousins');
        const tr = await T.tree(), pr = pref('album'), start = T.start(tr);
        const defAnc = (() => { const g = T.ancestors(tr, start?.id || 0, 2).filter(x => x.gen === 2).map(x => x.id); return Number(pr.anc) && tr.byId.has(Number(pr.anc)) ? Number(pr.anc) : g[0] || start?.id || null; })();
        host.innerHTML = `<p class="i2b-note">${esc(t('Les cousins d’aujourd’hui (les descendants vivants d’un ancêtre commun) en vignettes numérotées : un album à cases à remplir et une planche à découper, pour les échanger. 🔒 Privé : seulement imprimé par toi, jamais exporté ni en ligne.'))}</p>
            <form class="i2b-panel" data-i2b-alb data-lc-nosubmit><div class="i2b-field"><span class="pk-lab">${esc(t('L’ancêtre commun'))}</span>${T.personField('anc', defAnc)}</div>
              ${radios('show', [['photo', 'Avec la photo de la fiche', '✓ on reconnaît tout de suite · ✗ seulement ceux qui ont un portrait'], ['initiales', 'Avec les initiales', '✓ tout le monde a sa vignette · ✗ moins joli']], pr.show || 'photo', 'Les vignettes')}
              ${adv(`<label class="checkbox-line"><input type="checkbox" name="year" ${pr.year ? 'checked' : ''}> ${esc(t('L’année de naissance'))}</label><label class="checkbox-line"><input type="checkbox" name="spouses" ${pr.spouses ? 'checked' : ''}> ${esc(t('Aussi les conjoints'))}</label><div class="i2b-cols">${colorSlot('frame', 'Couleur du cadre', '#055dff')}</div>`)}
            </form><div data-i2b-albout></div>`;
        const form = host.querySelector('[data-i2b-alb]'), out = host.querySelector('[data-i2b-albout]'); mountColors(form, pr);
        let cards = [];
        const draw = () => {
            const anc = Number(form.elements.anc?.value) || defAnc; if (!anc) { out.innerHTML = T.empty(t('Choisis l’ancêtre commun.'), {icon: '🌳'}); return; }
            const kids = [...new Set(tr.kids.get(anc) || [])], branchOf = new Map(); kids.forEach((k, i) => { branchOf.set(k, i); T.descendants(tr, [k], 20).forEach(d => branchOf.set(d.id, i)); });
            let ppl = T.descendants(tr, [anc], 20).map(d => tr.byId.get(d.id)).filter(p => p && p.living && !p.priv);
            if (form.elements.spouses.checked) { const extra = []; ppl.forEach(p => (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (o && o.living && !o.priv && !ppl.includes(o) && !extra.includes(o)) { extra.push(o); if (!branchOf.has(o.id)) branchOf.set(o.id, branchOf.get(p.id)); } })); ppl = [...ppl, ...extra]; }
            ppl.sort((a, b) => (branchOf.get(a.id) ?? 99) - (branchOf.get(b.id) ?? 99) || (a.by || 9999) - (b.by || 9999));
            cards = ppl.map((p, i) => ({n: i + 1, p, branch: branchOf.get(p.id) ?? 0, bname: T.name(tr.byId.get(kids[branchOf.get(p.id)])) || ''}));
            setPref('album', {anc, show: radioVal(form, 'show'), year: form.elements.year.checked, spouses: form.elements.spouses.checked, frame: colorOf(form, 'frame', '#055dff')});
            out.innerHTML = cards.length ? `<p>${esc(t('{n} cousins dans l’album.', {n: cards.length}))}</p><div class="i2b-album">${cards.map(c => `<figure class="i2b-vign"><span class="i2b-num">${c.n}</span>${radioVal(form, 'show') === 'photo' && T.portraitUrl(c.p) ? `<img src="${esc(T.portraitUrl(c.p))}" alt="">` : `<span class="i2b-ini">${esc((c.p.first || '?').charAt(0))}${esc((c.p.last || '').charAt(0))}</span>`}<figcaption><b>${esc(c.p.first || T.name(c.p))}</b>${form.elements.year.checked && c.p.by ? ` <small>${c.p.by}</small>` : ''}<br><small>${esc(c.bname)}</small></figcaption></figure>`).join('')}</div>`
                : T.empty(t('Aucun cousin vivant sous cet ancêtre dans l’arbre.'), {icon: '🃏'});
        };
        const frame = () => colorOf(form, 'frame', '#055dff');
        /** les vignettes sont dessinées avec les portraits recopiés DANS la page (pas de lien) : la planche s'imprime telle quelle */
        const img64 = p => new Promise(res => { const u = T.portraitUrl(p); if (!u || radioVal(form, 'show') !== 'photo') return res(''); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), s = 240; c.width = s; c.height = Math.round(s * 1.25); const g = c.getContext('2d'), r = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight); g.drawImage(im, (c.width - im.naturalWidth * r) / 2, (c.height - im.naturalHeight * r) / 2, im.naturalWidth * r, im.naturalHeight * r); try { res(c.toDataURL('image/jpeg', 0.85)); } catch (_) { res(''); } }; im.onerror = () => res(''); im.src = u; });
        const sheet = async (album) => { const per = album ? 12 : 20, cols = album ? 3 : 4, w = album ? 58 : 44, h = album ? 66 : 55, pages = [], pics = await Promise.all(cards.map(c => (album ? Promise.resolve('') : img64(c.p))));
            for (let i = 0; i < Math.max(1, cards.length); i += per) { let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 210 297" width="210mm" height="297mm" font-family="system-ui, sans-serif"><rect width="210" height="297" fill="#fff"/>`;
                if (!i) s += `<text x="105" y="14" text-anchor="middle" font-size="7" font-weight="800">${xesc(album ? t('L’album des cousins') : t('Les vignettes à découper'))}</text>`;
                const ox = (210 - cols * w) / 2;
                cards.slice(i, i + per).forEach((c, j) => { const x = ox + (j % cols) * w, y = 22 + Math.floor(j / cols) * h;
                    s += `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" fill="none" stroke="${album ? '#999' : frame()}" stroke-width="${album ? 0.4 : 1}" ${album ? 'stroke-dasharray="2 1.5"' : ''}/>`;
                    s += `<text x="${x + 5}" y="${y + 8}" font-size="5" font-weight="900" fill="${frame()}">${c.n}</text>`;
                    if (!album && pics[i + j]) s += `<image x="${x + 6}" y="${y + 9}" width="${w - 12}" height="${h - 24}" preserveAspectRatio="xMidYMid slice" href="${pics[i + j]}"/>`;
                    else if (!album) s += `<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" font-size="12" font-weight="800" fill="#888">${xesc((c.p.first || '?').charAt(0) + (c.p.last || '').charAt(0))}</text>`;
                    s += `<text x="${x + w / 2}" y="${y + h - 9}" text-anchor="middle" font-size="3.6" font-weight="700">${xesc((c.p.first || '').slice(0, 20))}${form.elements.year.checked && c.p.by ? ` (${c.p.by})` : ''}</text><text x="${x + w / 2}" y="${y + h - 4.5}" text-anchor="middle" font-size="2.8" fill="#555">${xesc(c.bname.slice(0, 28))}</text>`; });
                pages.push(s + '</svg>'); }
            return pages; };
        form.addEventListener('change', draw); draw();
        // 🔒 seulement imprimé : ni « ⤓ Exporter », ni « 📁 Ranger dans les médias »
        T.actions(host, {print: [{label: t('📖 L’album à cases'), run: async () => printSvgs(t('L’album des cousins'), await sheet(true), '.pg svg{width:210mm;height:297mm}')}, {label: t('🃏 Les vignettes à découper'), run: async () => printSvgs(t('Les vignettes à découper'), await sheet(false), '.pg svg{width:210mm;height:297mm}')}]});
        // 📐 « Améliorer dans l’atelier de mise en page » : par le ⋯ de l’en-tête (heritage-tresors-t3.js lit page._trLayout), sans bouton « ⤓ Exporter ▾ »
        const pg = host.closest('.h-tr-page'); if (pg) pg._trLayout = async () => toLayout(T, t('L’album des cousins'), (await sheet(true))[0]);
    }
    I.views['album-cousins'] = viewAlbum;
})();
