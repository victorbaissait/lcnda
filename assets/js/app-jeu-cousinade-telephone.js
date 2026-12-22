/* LCNDA — 📱 La page du téléphone pour les jeux de la cousinade (📱 Le quiz de la cousinade, 📖 Le dictionnaire des vieux mots).
 * Servie par la salle de jeu de l'ordinateur (electron/jeu-cousinade-salle.js), sur le réseau de la maison seulement. Elle ne lit
 * RIEN de la généalogie : elle demande l'état de la partie toutes les secondes (GET /etat) et n'envoie que trois choses : entrer
 * (code à 4 chiffres et pseudo), une réponse (un numéro, ou une définition de 150 caractères), quitter.
 * Tout texte venu de l'ordinateur ou d'un autre joueur est posé comme du TEXTE (textContent), jamais comme du HTML.
 * Le jeton du joueur reste dans cet onglet (sessionStorage) et part dans l'en-tête x-jeu-joueur (pas de cookie).
 */
(() => {
    'use strict';
    const I = window.LCNDA_I18N;
    const t = (s, v) => (I ? I.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const root = document.getElementById('jcs');
    const KEY = 'lcnda-jeu-joueur', LETTERS = 'ABCDEFGHIJKL';
    const S = {token: '', id: '', pseudo: '', etat: null, timer: 0, err: '', busy: false, closed: false, draft: '', sentText: '', viewKey: '', stepSeen: 0, fails: 0, vote: -1};
    try { const v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (v && /^[A-Za-z0-9_-]{43}$/.test(v.token)) Object.assign(S, {token: v.token, id: v.id, pseudo: v.pseudo}); } catch (_) { /* navigation privée */ }
    const keep = () => { try { if (S.token) sessionStorage.setItem(KEY, JSON.stringify({token: S.token, id: S.id, pseudo: S.pseudo})); else sessionStorage.removeItem(KEY); } catch (_) { /* ignore */ } };

    /* ═════ un petit outil pour fabriquer la page (texte seulement) ═════ */
    function h(tag, attrs, ...kids) {
        const el = document.createElement(tag);
        Object.entries(attrs || {}).forEach(([k, v]) => {
            if (v === false || v == null) return;
            if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : String(v));
        });
        kids.flat().forEach(k => { if (k == null || k === false) return; el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
        return el;
    }
    const card = (...kids) => h('section', {class: 'jcs-card'}, ...kids);

    /* ═════ l'ordinateur ═════ */
    async function call(path, body) {
        const o = {method: body ? 'POST' : 'GET', headers: {}, cache: 'no-store', credentials: 'omit'};
        if (S.token) o.headers['x-jeu-joueur'] = S.token;
        if (body) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
        const r = await fetch(path, o);
        const j = await r.json().catch(() => ({}));
        return {status: r.status, ok: r.ok, j};
    }
    async function poll() {
        clearTimeout(S.timer);
        if (S.closed) return;
        try {
            const r = await call('/etat');
            S.fails = 0;
            if (r.status === 429) { S.timer = setTimeout(poll, 4000); return; }
            if (!r.ok) throw new Error('etat');
            if (S.token && !r.j.joined) { S.token = ''; S.id = ''; keep(); S.err = t('Tu n’es plus dans la partie : entre de nouveau.'); }
            S.etat = r.j;
        } catch (_) {
            S.fails++;
            if (S.fails >= 6) { S.closed = true; S.etat = null; draw(); return; }
        }
        draw();
        S.timer = setTimeout(poll, S.etat?.joined ? 1000 : 2500);
    }

    /* ═════ entrer ═════ */
    async function join(form) {
        if (S.busy) return;
        S.jcode = form.code.value; S.jpseudo = form.pseudo.value;
        const code = form.code.value.replace(/\D/g, ''), pseudo = form.pseudo.value.trim();
        if (code.length !== 4) { S.err = t('Le code de la partie a 4 chiffres : il est sur l’écran de la salle.'); S.viewKey = ''; draw(); return; }
        if (!pseudo) { S.err = t('Choisis un pseudo.'); S.viewKey = ''; draw(); return; }
        S.busy = true; S.err = '';
        try {
            const r = await call('/rejoindre', {code, pseudo});
            if (r.ok) { Object.assign(S, {token: r.j.token, id: r.j.id, pseudo: r.j.pseudo}); keep(); if (location.hash) history.replaceState(null, '', location.pathname); }
            else S.err = ({code: t('Ce n’est pas le bon code. Regarde l’écran de la salle.'), pause: t('Trop de codes faux : attends {n} min avant de réessayer.', {n: String(Math.ceil((r.j.wait || 300) / 60))}),
                pleine: t('La partie est pleine (30 joueurs).'), adresse: t('Trop de joueurs sur ce téléphone.'), pseudo: t('Choisis un pseudo.'), flood: t('Doucement : attends quelques secondes.')})[r.j.error] || t('La salle ne répond pas.');
        } catch (_) { S.err = t('La salle ne répond pas.'); }
        S.busy = false; S.viewKey = ''; poll();
    }
    async function answer(value) {
        const st = S.etat?.step; if (!st || S.busy) return;
        S.busy = true; S.err = '';
        try {
            const r = await call('/reponse', {step: st.id, value});
            if (!r.ok) S.err = ({temps: t('Trop tard : le temps est écoulé.'), deja: t('Tu as déjà répondu.'), sienne: t('Tu ne peux pas voter pour ta propre définition.'), etape: t('Trop tard : on est passé à la suite.'), valeur: t('Cette réponse n’est pas valable.'), joueur: t('Tu n’es plus dans la partie : entre de nouveau.')})[r.j.error] || t('La salle ne répond pas.');
            else if (st.kind === 'texte') S.sentText = value;
            if (r.status === 401) { S.token = ''; keep(); }
        } catch (_) { S.err = t('La salle ne répond pas.'); }
        S.busy = false; S.viewKey = ''; poll();
    }
    async function leave() {
        try { await call('/quitter', {}); } catch (_) { /* ignore */ }
        S.token = ''; S.id = ''; keep(); S.err = ''; poll();
    }

    /* ═════ l'écran ═════ */
    const head = () => h('header', {class: 'jcs-head'}, h('b', {text: S.etat?.title || t('🎲 La partie de la cousinade')}), S.pseudo && S.token ? h('span', {class: 'jcs-me', text: S.pseudo}) : null);
    const err = () => (S.err ? h('p', {class: 'jcs-err', role: 'alert', text: '⛔ ' + S.err}) : null);
    const timeLeft = st => (st.left ? h('p', {class: 'jcs-time', 'aria-label': t('{n} secondes', {n: String(st.left)}), text: '⏱ ' + st.left}) : null);
    const boardList = b => (b && b.length ? h('ol', {class: 'jcs-board'}, b.map(x => h('li', {}, h('span', {text: x.pseudo}), h('b', {text: String(x.score)})))) : null);

    function joinView() {
        const hash = (location.hash.match(/\d{4}/) || [''])[0];
        const form = h('form', {class: 'jcs-form', novalidate: true, onsubmit: e => { e.preventDefault(); join(form); }},
            h('label', {}, t('Le code de la partie'), h('input', {name: 'code', inputmode: 'numeric', autocomplete: 'off', maxlength: '4', pattern: '[0-9]{4}', value: S.jcode ?? hash, required: true, 'aria-describedby': 'jcs-code-h'})),
            h('small', {id: 'jcs-code-h', class: 'jcs-hint', text: t('4 chiffres, affichés sur l’écran de la salle.')}),
            h('label', {}, t('Ton pseudo'), h('input', {name: 'pseudo', autocomplete: 'nickname', maxlength: '20', required: true, value: S.jpseudo ?? (S.pseudo || '')})),
            err(),
            h('button', {type: 'submit', class: 'jcs-big', disabled: S.busy, text: t('Entrer dans la partie')}));
        return card(h('h1', {text: t('Bienvenue à la cousinade !')}), h('p', {class: 'jcs-lead', text: t('Entre le code de la partie et choisis un pseudo. Rien de ton téléphone n’est gardé : seulement ton pseudo et tes réponses, le temps de la partie.')}), form);
    }
    function stepView() {
        const e = S.etat, st = e.step, me = e.me || {};
        if (st.id !== S.stepSeen) { S.stepSeen = st.id; S.err = ''; S.draft = ''; S.sentText = ''; S.vote = -1; }
        const score = h('p', {class: 'jcs-score', text: t('{n} points', {n: String(me.score || 0)})});
        if (st.kind === 'attente') return [card(h('h1', {text: t('✓ Tu es dans la partie, {name} !', {name: me.pseudo || S.pseudo})}), h('p', {class: 'jcs-lead', text: st.prompt || t('Regarde l’écran de la salle : la partie va commencer.')}), st.sub ? h('p', {class: 'jcs-hint', text: st.sub}) : null, score)];
        if (st.kind === 'choix' || st.kind === 'vote') {
            const done = st.kind === 'choix' ? me.answered : false, mine = me.answered ? me.answer : -1;
            const list = h('div', {class: 'jcs-choices', role: 'group', 'aria-label': st.prompt},
                st.choices.map((c, i) => h('button', {type: 'button', class: `jcs-choice jcs-l${i % 4}${mine === i ? ' is-picked' : ''}`, disabled: done || S.busy || st.own === i, 'aria-pressed': String(mine === i),
                    onclick: () => answer(i)}, h('b', {'aria-hidden': 'true', text: LETTERS[i]}), h('span', {text: c}), st.own === i ? h('small', {text: t('(ta définition)')}) : null)));
            return [card(h('div', {class: 'jcs-top'}, h('span', {class: 'jcs-kind', text: st.kind === 'vote' ? t('🗳 Vote pour la vraie définition') : t('❓ Question')}), timeLeft(st)),
                h('h1', {class: 'jcs-q', text: st.prompt}), st.sub ? h('p', {class: 'jcs-hint', text: st.sub}) : null, list, err(),
                me.answered ? h('p', {class: 'jcs-ok', role: 'status', text: st.kind === 'vote' ? t('✓ Vote envoyé ({l}). Tu peux encore changer d’avis.', {l: LETTERS[mine] || '?'}) : t('✓ Réponse envoyée ({l}). Regarde l’écran !', {l: LETTERS[mine] || '?'})}) : null)];
        }
        if (st.kind === 'texte') {
            const ta = h('textarea', {name: 'def', maxlength: '150', rows: '4', 'aria-label': t('Ta fausse définition'), placeholder: t('Ex : petit pain rond qu’on mangeait le jour des noces')});
            ta.value = S.draft; ta.addEventListener('input', () => { S.draft = ta.value; });
            const form = h('form', {class: 'jcs-form', onsubmit: ev => { ev.preventDefault(); const v = ta.value.trim(); if (v) answer(v); else { S.err = t('Écris une définition.'); S.viewKey = ''; draw(); } }},
                ta, h('button', {type: 'submit', class: 'jcs-big', disabled: S.busy, text: me.answered ? t('Remplacer ma définition') : t('Envoyer ma définition')}));
            return [card(h('div', {class: 'jcs-top'}, h('span', {class: 'jcs-kind', text: t('✍️ Invente une définition')}), timeLeft(st)), h('h1', {class: 'jcs-q jcs-word', text: st.prompt}),
                h('p', {class: 'jcs-hint', text: st.sub || t('Écris une fausse définition qui a l’air vraie : les autres vont voter.')}), form, err(),
                me.answered ? h('p', {class: 'jcs-ok', role: 'status', text: t('✓ Ta définition est envoyée.')}) : null)];
        }
        if (st.kind === 'resultat' || st.kind === 'fin') {
            const f = me.feedback, good = st.answer >= 0 ? st.choices[st.answer] : '';
            const res = f ? h('p', {class: `jcs-res ${f.ok === true ? 'is-ok' : f.ok === false ? 'is-ko' : ''}`, text: f.text || (f.ok === true ? t('✓ Bravo ! +{n}', {n: String(f.pts)}) : f.ok === false ? t('✗ Raté…') : t('+{n}', {n: String(f.pts)}))}) : null;
            return [card(h('span', {class: 'jcs-kind', text: st.kind === 'fin' ? t('🏁 La partie est finie') : t('📣 Le résultat')}), st.prompt ? h('h1', {class: 'jcs-q', text: st.prompt}) : null,
                good ? h('p', {class: 'jcs-good'}, h('b', {text: t('La bonne réponse :')}), ' ', h('span', {text: good})) : null, res,
                h('p', {class: 'jcs-score', text: f && f.rank ? t('{n} points · {r}ᵉ place', {n: String(f.score), r: String(f.rank)}) : t('{n} points', {n: String(me.score || 0)})}),
                st.sub ? h('p', {class: 'jcs-hint', text: st.sub}) : null, boardList(st.board))];
        }
        return [card(h('p', {text: t('Regarde l’écran de la salle.')}))];
    }
    function draw() {
        const focus = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null;
        const key = S.closed ? 'x' : !S.etat ? '-' : !S.etat.joined ? 'j' : `${S.etat.step.id}:${S.etat.step.kind}`;
        if (focus && (focus.tagName === 'TEXTAREA' || focus.tagName === 'INPUT') && key === S.viewKey) { // on n'efface pas ce qu'on est en train d'écrire
            const tm = root.querySelector('.jcs-time'), left = S.etat?.step?.left; if (tm && left) tm.textContent = '⏱ ' + left;
            const e = root.querySelector('.jcs-err'); if (!S.err && e) e.remove();
            return;
        }
        S.viewKey = key;
        const kids = [head()];
        if (S.closed) kids.push(card(h('h1', {text: t('La partie est finie, merci !')}), h('p', {class: 'jcs-lead', text: t('La salle est fermée sur l’ordinateur. Tu peux fermer cette page.')})));
        else if (!S.etat) kids.push(card(h('p', {text: t('Connexion à la salle…')})));
        else if (!S.etat.joined) kids.push(joinView());
        else { kids.push(...stepView()); kids.push(h('p', {class: 'jcs-foot'}, h('button', {type: 'button', class: 'jcs-link', onclick: leave, text: t('Quitter la partie')}))); }
        root.replaceChildren(...kids);
        const first = root.querySelector('input[name=code]:not([value]), input[name=code][value=""]') || (!root.querySelector('input[name=code]')?.value ? null : root.querySelector('input[name=pseudo]'));
        if (first && !focus) first.focus({preventScroll: true});
    }
    draw(); poll();
})();
