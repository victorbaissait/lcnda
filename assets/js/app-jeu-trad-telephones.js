/* LCNDA — 📱 Chacun sur son téléphone, pour tous les jeux traditionnels (app-jeu-trad.js).
 * La salle est celle de la cousinade (electron/jeu-cousinade-salle.js : réseau de la maison seulement, code à 4 chiffres, aucun accès à la
 * généalogie) ; elle s'ouvre depuis l'app de l'ordinateur. L'écran envoie, à chaque coup, l'image du plateau et, pour le joueur dont c'est le
 * tour, les points qu'il peut toucher ; le téléphone ne renvoie qu'un de ces points (ou une direction et une force). À main cachée
 * (jeux de cartes), chacun reçoit sa propre image.
 * window.LCNDA_JEUX_TELEPHONES = {open(o) → {send(), close(), leave()} | null}
 *   o : {g (la partie), api, box (où écrire), title, size() → [L, H] du plateau, seats() → joueurs qui sont des personnes, name(i), color(i), ask(i) → ce que ce joueur peut toucher ou null,
 *        answer(i, {id} | {aim: {a, f}}), status() → {text, note}, lines(i) → [textes pour lui seul], picture(i | null) → canvas, secret, changed() quand un téléphone entre ou sort, closed()}
 */
(() => {
    'use strict';
    const S = () => window.LCNDA_JEUX_SALLE;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const photo = cv => { let d = cv.toDataURL('image/webp', .84); if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', .84); return d; };

    async function open(o) {
        const {api, box, g} = o, Z = S();
        if (!Z || !Z.B()) { box.innerHTML = Z ? Z.noBridge(api) : ''; return null; }
        const seatOf = new Map(); // identifiant du téléphone → joueur
        let step = 0, off = false, timer = 0, picSig = '', handled = 0, big = true, last = null, busy = false, again = false;
        const free = () => { const used = new Set(seatOf.values()); return o.seats().filter(i => !used.has(i)); };
        /** un téléphone entre : la place qui porte son pseudo, sinon la première libre */
        function place(st) {
            let ch = false; const ids = new Set((st?.players || []).map(p => p.id));
            for (const id of [...seatOf.keys()]) if (!ids.has(id)) { seatOf.delete(id); ch = true; }
            const some = seatOf.size;
            for (const p of st?.players || []) { if (seatOf.has(p.id)) continue; const f = free(); if (!f.length) continue; const same = f.find(i => fold(o.name(i)) === fold(p.pseudo)); seatOf.set(p.id, same ?? f[0]); ch = true; }
            if (seatOf.size > some && !free().length) big = false; // toutes les places ont leur téléphone : le grand code se range
            return ch;
        }
        const room = Z.salle(g, 'plateau', st => {
            if (off) return;
            if (!st?.on) { const why = st?.closedReason; if (last?.on) { off = true; box.innerHTML = `<div class="jt-box jt-phones"><p>📱 ${esc(why === 'inactive' || why === 'duree' ? T('La salle des téléphones s’est fermée toute seule après un long moment sans jouer.') : T('La salle des téléphones est fermée.'))}</p></div>`; o.closed?.(); } last = st; return; }
            const ch = place(st), sig = JSON.stringify([st.players?.map(p => [p.id, p.connected]), [...seatOf], big]); last = st;
            if (ch || sig !== box.dataset.sig) { box.dataset.sig = sig; draw(st); if (ch) { o.changed?.(); picSig = ''; send(); } }
            if (st.step?.id === step && step !== handled) for (const [id, a] of Object.entries(st.answers || {})) {
                const i = seatOf.get(id); if (i == null || !a?.v) continue; handled = step;
                o.answer(i, a.v.id != null ? {id: String(a.v.id)} : {aim: {a: Number(a.v.a), f: Number(a.v.f)}}); send(); break;
            }
        });
        const r = await room.ensure(); if (off) return null;
        if (!r?.ok) { box.innerHTML = api.notice('error', Z.salleErr(r)); return null; }

        function draw(st) {
            const ps = st?.players || [], seats = o.seats();
            box.innerHTML = `<div class="jt-box jt-phones"><h4>📱 ${esc(T('Chacun sur son téléphone'))}</h4>
                ${big ? Z.joinHtml(st, true) : Z.joinHtml(st, false)}
                ${ps.length ? `<ul class="jt-seats">${ps.map(p => `<li class="${p.connected ? '' : 'is-away'}"><label><span>📱 <b data-i18n-off>${esc(p.pseudo)}</b></span><select data-jt-seat="${esc(p.id)}" aria-label="${esc(T('La place de {name}', {name: p.pseudo}))}"><option value="">${esc(T('regarde seulement'))}</option>${seats.map(i => `<option value="${i}"${seatOf.get(p.id) === i ? ' selected' : ''}>${esc(T('joue pour {name}', {name: o.name(i)}))}</option>`).join('')}</select></label><button type="button" class="icon-button small" data-jt-kick="${esc(p.id)}" aria-label="${esc(T('Retirer {name} de la partie', {name: p.pseudo}))}">✕</button></li>`).join('')}</ul>` : `<p class="muted jf-small">${esc(T('Personne pour l’instant. Les pseudos s’affichent ici dès qu’un téléphone entre.'))}</p>`}
                <p class="muted jf-small">${esc(T('On peut jouer en même temps sur cet écran : une place sans téléphone se joue ici.'))}</p>
                <div class="jt-acts"><button type="button" class="button small secondary" data-jt-big>${esc(big ? T('Réduire le code') : T('Montrer le code en grand'))}</button><button type="button" class="button small secondary" data-jt-off>${esc(T('Fermer la salle des téléphones'))}</button></div></div>`;
        }
        box.addEventListener('change', e => { const s = e.target.closest('[data-jt-seat]'); if (!s) return; const id = s.dataset.jtSeat, i = s.value === '' ? null : Number(s.value); for (const [k, v] of [...seatOf]) if (i != null && v === i) seatOf.delete(k); if (i == null) seatOf.delete(id); else seatOf.set(id, i); picSig = ''; box.dataset.sig = ''; draw(last); send(); }, {signal: api.signal});
        box.addEventListener('click', e => { if (e.target.closest('[data-jt-big]')) { big = !big; draw(last); } else if (e.target.closest('[data-jt-off]')) { me.close(); o.closed?.(); box.innerHTML = ''; } else { const k = e.target.closest('[data-jt-kick]'); if (k) { seatOf.delete(k.dataset.jtKick); room.kick(k.dataset.jtKick); } } }, {signal: api.signal});

        /** la nouvelle étape : l'image (ou une par joueur, à main cachée), puis ce que chacun peut toucher */
        async function push() {
            if (off || !last?.on) return; if (busy) { again = true; return; } busy = true; again = false;
            try {
                const b = Z.B(), st = o.status(), ids = [...seatOf], seats = {}; const [W, H] = o.size();
                if (ids.length) {
                    if (o.secret) for (const [id, i] of ids) await b.picture(id, photo(o.picture(i))); else await b.picture('', photo(o.picture(null)));
                    for (const [id, i] of ids) { const a = o.ask(i); seats[id] = {turn: !!a, name: o.name(i), color: o.color?.(i) || '', lines: o.lines?.(i) || [], pts: (a?.pts || []).map(p => [p.x, p.y, p.w, p.h, p.label, String(p.id)]), btns: (a?.btns || []).map(x => [String(x.id), x.label]), aim: a?.aim || null}; }
                }
                const r = await room.step({id: step + 1, kind: ids.length ? 'plateau' : 'attente', prompt: ids.length ? st.text : T('Tu es dans la salle. Choisis ta place sur l’écran de l’ordinateur.'), sub: st.note || '', W, H, seats}); if (r?.ok) step = r.id;
            } catch (e) { console.error(e); }
            busy = false; if (again) push();
        }
        function send() { clearTimeout(timer); timer = setTimeout(push, 90); }
        const me = {send, /** ce joueur a-t-il son téléphone ? */ has: i => [...seatOf.values()].includes(i), close() { off = true; clearTimeout(timer); room.close(); }, leave() { off = true; clearTimeout(timer); room.detach(); }};
        last = room.st; place(last); draw(last); send();
        return me;
    }
    window.LCNDA_JEUX_TELEPHONES = {open};
})();
