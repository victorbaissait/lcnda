/* LCNDA — 🏡 Vie de famille, la suite (maquette validée docs/design/grandes-idees.html, idées 9, 14, 15) :
 *  🏫 Mode classe (Listes → Créer et raconter) : pour un enseignant, l'arbre d'exemple IMAGINAIRE (MAZAUD, LACOMBE, DURAND,
 *     VALOMBRE), des fiches d'activité par niveau (cycle 2, cycle 3, collège), à imprimer ou à 📐 mettre en page ; les trésors
 *     d'école (🎒 L'exposé pour l'école, 🌱 « Mon premier arbre », 🂡 les métiers en cartes) ; 🧪 la base d'exemple de l'app ;
 *     🎒 le « mode élève » : un écran par-dessus l'app (le reste est inerte, la vraie base n'est jamais montrée), AUCUN réseau
 *     (fetch, XHR, sockets, nouvelles fenêtres coupés), aucune personne réelle à importer ; l'élève rend un fichier (.json) ;
 *     on n'en sort qu'avec le code de l'enseignant (gardé en empreinte SHA-256, sur cet ordinateur seulement, jamais en clair) ou, code oublié,
 *     après 15 minutes d'attente avec un bandeau bien visible. 📥 l'enseignant lit les fichiers rendus.
 *  📊 La famille en chiffres, génération par génération (Graphiques → Statistiques, et Listes) : âge au mariage, au premier enfant,
 *     au décès, nombre d'enfants, distance entre lieux de naissance des parents et des enfants ; comparés, quand l'app les a déjà,
 *     à l'espérance de vie de l'Insee (fichier livré) et aux tables de la Human Mortality Database ouvertes ici — jamais rien de
 *     téléchargé. ⤓ CSV, SVG ; 🖨 ; 📐 atelier. Les vivants : jamais dans l'arbre d'un invité (le serveur les retire).
 *  🎧 Audio-guide de l'arbre (Listes → Personnes et familles) : flèche haut = ses parents, bas = ses enfants, gauche / droite = ses
 *     frères et sœurs, C = son conjoint, Entrée = lire la fiche, Espace = répéter, + / − = vitesse, Échap = se taire ; la voix de
 *     l'ordinateur (speechSynthesis, rien n'est envoyé), et une zone aria-live pour les lecteurs d'écran.
 * Les aides communes : ext.vieFamille (heritage-vie-famille.js). Calculs : app-vie-famille-core.js. Essai : tests/test-grandes-idees-b.js. */
(function () {
    'use strict';
    const K = window.LCNDA_VIE_FAMILLE_CORE; if (!K) return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const V = () => ext.vieFamille || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const ws = () => document.getElementById('workspace');
    const btn = (label, attrs = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" ${attrs}>${esc(label)}</button>`;
    const sec = (icon, title, body, attrs = '') => `<section class="vf-sec" ${attrs}><h3>${icon} ${esc(T(title))}</h3>${body}</section>`;
    const today = () => K.isoOf(new Date());
    const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };

    ext.vieFamilleLists = ext.vieFamilleLists || [];
    [['vf_classe', '44c2', '🏫 Mode classe', 'g_create', 'edit_tools'], ['vf_chiffres', '44i2', '📊 La famille en chiffres', 'g_create', 'graphs_list'], ['vf_audio', '44h6', '🎧 Audio-guide de l’arbre', 'g_people', 'vf_toise']]
        .forEach(l => { if (!ext.vieFamilleLists.some(x => x[0] === l[0])) ext.vieFamilleLists.push(l); });
    const R = ext.vieFamilleRender = ext.vieFamilleRender || {};
    V().register?.();
    const open = (key, sub = 0) => (V().open ? V().open(key, sub) : null);

    /* ═════════ 🏫 Mode classe ═════════ */
    const LEVEL_OPTS = [['c2', 'Cycle 2 (CP, CE1, CE2)', 'des questions courtes, à colorier et à relier', 'il faut lire l’arbre avec eux'], ['c3', 'Cycle 3 (CM1, CM2, 6e)', 'calculs d’âge, carte, frise', 'demande une carte de France imprimée'], ['col', 'Collège (5e, 4e, 3e)', 'lire un acte, des moyennes, la vie privée', 'des textes plus longs']];
    const exampleSvg = () => {
        const tr = K.exampleTree(), rows = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11], [12, 13], [14, 15], [16, 17]], bw = 150, bh = 42, W = 4 * (bw + 14) + 20, H = rows.length * 70 + 20, I = K.indexTree(tr);
        const pos = new Map(); rows.forEach((r, i) => r.forEach((id, j) => pos.set(id, {x: 10 + j * (bw + 14) + (4 - r.length) * (bw + 14) / 2, y: 10 + i * 70})));
        let s = ''; tr.families.forEach(f => { const a = pos.get(f.a), b = pos.get(f.b); if (a && b) s += `<line x1="${a.x + bw / 2}" y1="${a.y + bh / 2}" x2="${b.x + bw / 2}" y2="${b.y + bh / 2}" stroke="#c2410c" stroke-width="2"/>`; f.children.forEach(c => { const k = pos.get(c); if (a && b && k) s += `<path d="M${(a.x + b.x) / 2 + bw / 2} ${a.y + bh / 2} V${k.y - 10} H${k.x + bw / 2} V${k.y}" fill="none" stroke="#111" stroke-width="1.2"/>`; }); });
        pos.forEach((p, id) => { const x = I.byId.get(id); s += `<g transform="translate(${p.x} ${p.y})"><rect width="${bw}" height="${bh}" fill="${x.gender === 'female' ? '#e8f5e9' : '#e8efff'}" stroke="#111" stroke-width="1.5"/><text x="8" y="17" font-size="12" font-weight="700">${esc(x.name)}</text><text x="8" y="33" font-size="11" fill="#333">${esc([x.by, x.dy].filter(Boolean).join('–') || x.by)} · ${esc(x.occ)}</text></g>`; });
        return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(T('L’arbre d’exemple : une famille imaginaire'))}"><title>${esc(T('L’arbre d’exemple : une famille imaginaire'))}</title>${s}</svg>`;
    };
    const sheetHtml = (sh, withLines = true) => `<h1>${esc(T(sh.title))}</h1><p><i>${esc(T(sh.goal))}</i></p><p>${esc(T('Nom :'))} ____________________ ${esc(T('Classe :'))} ________</p>${exampleSvg()}<ol>${sh.q.map(q => `<li><p>${esc(T(q))}</p>${withLines ? '<p>______________________________________________</p><p>______________________________________________</p>' : ''}</li>`).join('')}</ol><p><small>${esc(T('Famille imaginaire : toute ressemblance avec des personnes réelles serait une coïncidence.'))}</small></p>`;
    R.vf_classe = async () => {
        const w = ws(); if (!w) return; const P = V().prefs ? V().prefs() : {}, lv = P.classeLevel || 'c3';
        w.innerHTML = `<section class="page vf-page">${V().pageHead ? V().pageHead('Mode classe', '🏫', 'Pour un enseignant : un arbre d’exemple imaginaire, des fiches d’activité par niveau, et un mode élève sans personne réelle, sans réseau, sans rien qui sorte de l’ordinateur. Les élèves rendent un fichier.') : ''}
            <div class="vf-grid">
            ${sec('🌳', 'L’arbre d’exemple (imaginaire)', `<div class="vf-chart">${exampleSvg()}</div><p class="ui-hint">${esc(T('Les familles MAZAUD, LACOMBE, DURAND et VALOMBRE sont inventées : aucune donnée de ta généalogie n’est utilisée.'))}</p><div class="vf-acts">${btn(`🖨 ${T('Imprimer l’arbre')}`, 'data-vfc-print-tree')}${V().layoutBtn ? V().layoutBtn('data-vfc-layout-tree') : ''}${ext.premierLancement?.openExample && !RO() ? btn(`🧪 ${T('Ouvrir la base d’exemple de l’app')}`, 'data-vfc-example') : ''}</div>`)}
            ${sec('📝', 'Fiches d’activité', `<div><span class="pk-lab">${esc(T('Le niveau'))}</span>${V().radios ? V().radios('vfc-level', LEVEL_OPTS, lv) : ''}</div><ul class="vf-list" data-vfc-sheets>${sheetsList(lv)}</ul>`)}
            ${sec('🎒', 'Le mode élève', `<p>${esc(T('Un écran par-dessus l’app : l’arbre d’exemple, les questions du niveau choisi, et « ma famille imaginaire ». Pas de réseau, aucune personne réelle, rien d’autre de l’app. L’élève rend un fichier ; on en sort avec ton code.'))}</p>
                <form class="vf-form" data-vfc-start data-lc-nosubmit><label>${esc(T('Ton code d’enseignant (4 caractères au moins)'))}<span class="vf-pw"><input type="password" name="code" minlength="4" maxlength="60" autocomplete="new-password"><button type="button" class="icon-button" data-vfc-show aria-pressed="false" aria-label="${esc(T('Montrer le code'))}" title="${esc(T('Montrer le code'))}">👁</button></span></label>${btn(`▶ ${T('Passer en mode élève')}`, 'data-vfc-go', '')}</form>
                <p class="ui-hint">${esc(T('Note bien ce code. Si tu l’oublies : « Code oublié ? » laisse sortir après 15 minutes d’attente, avec un bandeau que toute la classe voit.'))}</p>
                <p class="ui-hint">${esc(T('Le code n’est pas gardé en clair : seulement son empreinte, sur cet ordinateur.'))}</p>`)}
            ${sec('📥', 'Les fichiers rendus', `<label class="vf-file">${esc(T('📥 Lire les fichiers des élèves'))}<input type="file" accept=".json,application/json" multiple data-vfc-read></label><p class="ui-hint">${esc(T('Lus sur cet ordinateur seulement : rien n’est gardé ni envoyé.'))}</p><div data-vfc-out></div>`)}
            ${sec('🎒', 'Aussi dans les Trésors', `<div class="vf-acts vf-col">${btn(`🎒 ${T('L’exposé pour l’école')}`, 'data-vf-tresor="expose-ecole"')}${btn(`🌱 ${T('« Mon premier arbre » pour les tout-petits')}`, 'data-vf-tresor="premier-arbre"')}${btn(`🂡 ${T('Les métiers de la famille en cartes à jouer')}`, 'data-vf-tresor="metiers-cartes"')}</div>`)}
            </div></section>`;
    };
    const sheetsList = lv => (K.SHEETS[lv] || []).map(sh => `<li><b>${esc(T(sh.title))}</b> <small class="muted">${esc(T(sh.goal))}</small><span class="vf-acts">${btn(`🖨 ${T('Imprimer')}`, `data-vfc-sheet="${sh.id}"`)}${btn('📐', `data-vfc-sheet-layout="${sh.id}" aria-label="${esc(T('Améliorer dans l’atelier de mise en page'))}"`)}</span></li>`).join('');
    const sheetOf = id => Object.values(K.SHEETS).flat().find(s => s.id === id);

    /* 🎒 le mode élève : un écran par-dessus tout, le reste inerte, aucun réseau */
    const ELEVE = 'lcnda-classe-eleve', DRAFT = 'lcnda-classe-eleve-brouillon';
    const ls = {get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }, del: k => { try { localStorage.removeItem(k); } catch (_) {} }};
    let saved = null;
    function netOff() {
        if (saved) return;
        saved = {fetch: window.fetch, open: window.open, xo: XMLHttpRequest.prototype.open, xs: XMLHttpRequest.prototype.send, beacon: navigator.sendBeacon, WS: window.WebSocket, ES: window.EventSource};
        const no = () => { throw new Error(T('Mode élève : pas de réseau.')); };
        window.fetch = () => Promise.reject(new Error(T('Mode élève : pas de réseau.')));
        window.open = () => null;
        XMLHttpRequest.prototype.open = no; XMLHttpRequest.prototype.send = no;
        try { navigator.sendBeacon = () => false; } catch (_) {}
        try { window.WebSocket = function () { no(); }; window.EventSource = function () { no(); }; } catch (_) {}
        window.LCNDA_CLASSE_ELEVE = true;
    }
    function netOn() {
        if (!saved) return;
        window.fetch = saved.fetch; window.open = saved.open; XMLHttpRequest.prototype.open = saved.xo; XMLHttpRequest.prototype.send = saved.xs;
        try { navigator.sendBeacon = saved.beacon; } catch (_) {} try { window.WebSocket = saved.WS; window.EventSource = saved.ES; } catch (_) {}
        saved = null; window.LCNDA_CLASSE_ELEVE = false;
    }
    let guardObs = null, waitTimer = null;
    const keyGuard = e => { const ov = document.getElementById('vf-eleve'); if (ov && !ov.contains(e.target)) { e.stopImmediatePropagation(); e.preventDefault(); } else if (ov && (e.metaKey || e.ctrlKey) && /^[kpfo]$/i.test(e.key)) { e.stopImmediatePropagation(); } };
    function eleveOn() {
        const st = ls.get(ELEVE, null); if (!st?.on || document.getElementById('vf-eleve')) return;
        netOff();
        [...document.body.children].forEach(el => { if (el.id !== 'vf-eleve' && !el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.dataset.vfInert = '1'; } });
        document.querySelectorAll('dialog[open]').forEach(d => d.close());
        const ov = document.createElement('div'); ov.id = 'vf-eleve'; ov.className = 'vf-eleve'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', T('Mode élève'));
        document.body.appendChild(ov); document.body.classList.add('vf-eleve-on');
        window.addEventListener('keydown', keyGuard, true);
        guardObs = new MutationObserver(() => { document.querySelectorAll('dialog[open]').forEach(d => { if (!ov.contains(d)) d.close(); }); [...document.body.children].forEach(el => { if (el !== ov && !el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.dataset.vfInert = '1'; } }); });
        guardObs.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['open']});
        drawEleve(ov, st.level || 'c3');
    }
    function eleveOff() {
        guardObs?.disconnect(); guardObs = null; window.removeEventListener('keydown', keyGuard, true); clearInterval(waitTimer); waitTimer = null;
        document.getElementById('vf-eleve')?.remove(); document.body.classList.remove('vf-eleve-on');
        document.querySelectorAll('[data-vf-inert]').forEach(el => { el.removeAttribute('inert'); delete el.dataset.vfInert; });
        netOn(); ls.del(ELEVE);
    }
    /* « Code oublié ? » : 15 minutes avec l'app ouverte (comptées seconde par seconde : changer l'heure de l'ordinateur n'y fait rien ; l'app fermée, le
     * compte s'arrête), un bandeau rouge tout en haut pendant ce temps ; ensuite on sort sans code. Sans cela, un code oublié fermerait l'app pour toujours. */
    const WAIT = 900;
    function drawWait(ov) {
        clearInterval(waitTimer); waitTimer = null; ov.querySelector('[data-vfe-wait]')?.remove();
        const st = ls.get(ELEVE, null); if (!st?.on || !Number.isFinite(st.waited)) return;
        const box = document.createElement('div'); box.className = 'vf-wait'; box.dataset.vfeWait = '';
        const clock = () => { const s = Math.max(0, Math.ceil(WAIT - st.waited)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
        const fill = () => { box.innerHTML = st.waited >= WAIT ? `<b role="status">🔓 ${esc(T('15 minutes sont passées : on peut sortir sans le code.'))}</b>${btn(T('Sortir'), 'data-vfe-free', '')}`
            : `<b role="status">⏳ ${esc(T('Quelqu’un demande à sortir sans le code.'))}</b><span>${esc(T('Possible dans'))} <span data-vfe-left>${clock()}</span></span>${btn(T('Annuler'), 'data-vfe-waitx')}`; };
        fill(); ov.prepend(box); if (st.waited >= WAIT) return;
        let last = performance.now();
        waitTimer = setInterval(() => { const now = performance.now(); st.waited += Math.min(5, (now - last) / 1000); last = now; ls.set(ELEVE, st);
            if (st.waited >= WAIT) { clearInterval(waitTimer); waitTimer = null; fill(); } else { const l = box.querySelector('[data-vfe-left]'); if (l) l.textContent = clock(); } }, 1000);
    }
    const leave = () => { eleveOff(); toast(T('Mode élève terminé.'), 'success'); };
    function drawEleve(ov, lv) {
        const dr = ls.get(DRAFT, {}) || {}, sheets = K.SHEETS[lv] || [], inv = Array.isArray(dr.invented) && dr.invented.length ? dr.invented : [{role: T('moi'), first: '', last: '', year: ''}, {role: T('mon père ou ma mère'), first: '', last: '', year: ''}, {role: T('mon autre parent'), first: '', last: '', year: ''}];
        ov.innerHTML = `<div class="vf-eleve-in"><header class="vf-head"><h2>🎒 ${esc(T('Mode élève'))}</h2><p class="muted">${esc(T('Pas de réseau, aucune personne réelle : seulement la famille imaginaire et tes réponses.'))}</p></header>
            <div class="vf-2"><label>${esc(T('Ton prénom'))}<input name="name" maxlength="80" value="${esc(dr.name || '')}" data-vfe></label><label>${esc(T('Ta classe'))}<input name="klass" maxlength="40" value="${esc(dr.klass || '')}" data-vfe></label></div>
            <section class="vf-sec"><h3>🌳 ${esc(T('L’arbre d’exemple (imaginaire)'))}</h3><div class="vf-chart">${exampleSvg()}</div></section>
            ${sheets.map(sh => `<section class="vf-sec"><h3>📝 ${esc(T(sh.title))}</h3><p class="muted">${esc(T(sh.goal))}</p>${sh.q.map((q, i) => `<label class="vf-q">${esc(T(q))}<textarea rows="2" maxlength="2000" data-vfe-a="${sh.id}:${i}">${esc(dr.answers?.[`${sh.id}:${i}`] || '')}</textarea></label>`).join('')}</section>`).join('')}
            <section class="vf-sec"><h3>✏️ ${esc(T('Ma famille imaginaire'))}</h3><p class="ui-hint">${esc(T('Invente des personnes : n’écris pas les vrais noms de ta famille.'))}</p>
                <div data-vfe-inv>${inv.map((p, i) => `<div class="vf-3" data-vfe-row="${i}"><input maxlength="40" value="${esc(p.role)}" data-k="role" aria-label="${esc(T('Rôle'))}"><input maxlength="60" value="${esc(p.first)}" data-k="first" aria-label="${esc(T('Prénom'))}" placeholder="${esc(T('Prénom'))}"><input maxlength="4" inputmode="numeric" value="${esc(p.year ?? '')}" data-k="year" aria-label="${esc(T('Année'))}" placeholder="${esc(T('Année'))}"></div>`).join('')}</div>${btn(`＋ ${T('Une personne')}`, 'data-vfe-add')}</section>
            <div class="vf-acts">${btn(`📤 ${T('Rendre mon travail')}`, 'data-vfe-give', '')}</div>
            <details class="vf-adv"><summary>🔒 ${esc(T('Fin du mode élève (code de l’enseignant)'))} ▸</summary><div class="vf-inline"><input type="password" data-vfe-code maxlength="60" aria-label="${esc(T('Code de l’enseignant'))}" autocomplete="off">${btn(T('Sortir'), 'data-vfe-exit')}<button type="button" class="h-tr-link" data-vfe-forgot>${esc(T('Code oublié ?'))}</button></div><p class="vf-err" data-vfe-err aria-live="polite"></p></details></div>`;
        drawWait(ov);
        const collect = () => { const o = {name: ov.querySelector('[name=name]').value, klass: ov.querySelector('[name=klass]').value, answers: {}, invented: []};
            ov.querySelectorAll('[data-vfe-a]').forEach(t => { if (t.value.trim()) o.answers[t.dataset.vfeA] = t.value; });
            ov.querySelectorAll('[data-vfe-row]').forEach(r => { const g = k => r.querySelector(`[data-k=${k}]`)?.value || ''; o.invented.push({role: g('role'), first: g('first'), year: g('year')}); }); return o; };
        ov.addEventListener('input', () => ls.set(DRAFT, collect()));
        ov.addEventListener('click', async e => {
            const t = e.target;
            if (t.closest('[data-vfe-add]')) { const box = ov.querySelector('[data-vfe-inv]'), n = box.children.length; if (n >= 40) return; box.insertAdjacentHTML('beforeend', `<div class="vf-3" data-vfe-row="${n}"><input maxlength="40" data-k="role" aria-label="${esc(T('Rôle'))}"><input maxlength="60" data-k="first" aria-label="${esc(T('Prénom'))}" placeholder="${esc(T('Prénom'))}"><input maxlength="4" inputmode="numeric" data-k="year" aria-label="${esc(T('Année'))}" placeholder="${esc(T('Année'))}"></div>`); return; }
            if (t.closest('[data-vfe-give]')) { const o = collect(), f = K.studentFile({...o, today: today()}); const safe = (f.name || 'eleve').normalize('NFD').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'eleve'; download(`classe-${safe}-${f.date}.json`, JSON.stringify(f, null, 1), 'application/json'); return; }
            if (t.closest('[data-vfe-exit]')) { const code = ov.querySelector('[data-vfe-code]').value, ref = ls.get(ELEVE, null)?.hash || (V().prefs ? V().prefs() : {}).classeHash || ''; // (classeHash : l'ancienne place) ; plus aucun code gardé : rien à demander
                if (ref && await K.hashCode(code) !== ref) { ov.querySelector('[data-vfe-err]').textContent = T('Ce n’est pas le bon code.'); return; } return leave(); }
            if (t.closest('[data-vfe-forgot]')) { const st = ls.get(ELEVE, null); if (st?.on && !Number.isFinite(st.waited)) { st.waited = 0; ls.set(ELEVE, st); } drawWait(ov); ov.scrollTop = 0; return; }
            if (t.closest('[data-vfe-waitx]')) { const st = ls.get(ELEVE, null); if (st) { delete st.waited; ls.set(ELEVE, st); } return drawWait(ov); }
            if (t.closest('[data-vfe-free]')) { if (ls.get(ELEVE, null)?.waited >= WAIT) return leave(); return; }
        });
    }
    ext.vieFamilleClasse = {on: eleveOn, off: eleveOff, exampleSvg, active: () => !!document.getElementById('vf-eleve')};
    if (ls.get(ELEVE, null)?.on) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', eleveOn, {once: true}); else eleveOn(); }

    /* ═════════ 📊 La famille en chiffres, génération par génération ═════════ */
    const MODES = [['up', 'Ses ancêtres (Sosa)', 'les générations du passé, une par une', 'seulement la lignée directe'], ['down', 'Ses descendants', 'toute la descendance, y compris les branches', 'les vivants comptent pour l’âge au mariage (jamais montrés à un invité)']];
    async function chiffres(host, token, inGraph) {
        const P = V().prefs ? V().prefs() : {}, mode = P.chiffresMode === 'down' ? 'down' : 'up';
        host.innerHTML = `<section class="page vf-page" data-vf-chiffres>${V().pageHead ? V().pageHead('La famille en chiffres, génération par génération', '📊', 'Âge moyen au mariage, au premier enfant, au décès, nombre d’enfants, distance entre lieux de naissance : génération par génération, comparés aux chiffres déjà dans l’app.') : ''}<div data-vf-body>${UI().spinner ? UI().spinner(T('Calcul…')) : ''}</div></section>`;
        let tr; try { tr = await V().treeP(); } catch (e) { const b = host.querySelector('[data-vf-body]'); if (b) b.innerHTML = esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const I = K.indexTree(tr), wanted = Number(P.chiffresRoot) || Number(A().sosaRootId?.()) || (tr.people.find(p => p.start) || tr.people[0])?.id || 0;
        const rootId = I.byId.has(wanted) ? wanted : (tr.people.find(p => p.start) || tr.people[0])?.id || 0;
        const rows = rootId ? K.generations(tr, rootId, {mode}) : [];
        let ev = null; try { const r = await A().api('insee_ev_dep', {code: '75'}); if (r?.installed && Array.isArray(r.france)) { ev = {}; r.france.forEach(([y, f, h]) => { if (f != null && h != null) ev[y] = (Number(f) + Number(h)) / 2; }); } } catch (_) { ev = null; }
        const hmd = (ext.telechC?.tables?.() || []).find(t => t.db === 'hmd' && t.sex === 'T') || (ext.telechC?.tables?.() || []).find(t => t.db === 'hmd');
        const hmdE0 = hmd ? Object.fromEntries(Object.entries(hmd.years || {}).map(([y, v]) => [y, v?.e0])) : null;
        const f1 = v => (v == null ? '—' : String(v).replace('.', ','));
        const ref = r => { const out = []; const y = r.born; const a = ev ? K.refAt(ev, y) : null, b = hmdE0 ? K.refAt(hmdE0, y) : null;
            if (a) out.push(T('Insee : {v} ans ({y})', {v: f1(Math.round(a.v * 10) / 10), y: String(a.year)})); if (b && b.v) out.push(T('HMD : {v} ans ({y})', {v: f1(Math.round(b.v * 10) / 10), y: String(b.year)})); return out.join(' · ') || '—'; };
        const chart = chiffresSvg(rows);
        const HEADS = ['Génération', 'Nés vers', 'Personnes', 'Âge au mariage (hommes)', 'Âge au mariage (femmes)', 'Âge au premier enfant', 'Âge au décès', 'Enfants par personne', 'Distance parents → enfants', 'Espérance de vie à la naissance, France'].map(h => T(h));
        const desc = describe(rows);
        const body = host.querySelector('[data-vf-body]'); if (!body) return; // page quittée pendant la lecture
        body.innerHTML = `<div class="vf-grid">
            ${sec('⚙️', 'Depuis qui ?', `<div><span class="pk-lab">${esc(T('La personne de départ'))}</span>${V().picker ? V().picker('vfn-root', rootId || null) : ''}</div><div><span class="pk-lab">${esc(T('Les générations'))}</span>${V().radios ? V().radios('vfn-mode', MODES, mode) : ''}</div>`)}
            ${sec('📈', 'Les âges, génération par génération', rows.length ? `<div class="vf-chart">${chart}</div><p class="vf-desc" data-vf-desc>${esc(desc)}</p><div class="vf-acts">${btn(`⤓ ${T('Tableau (CSV)')}`, 'data-vfn-csv')}${btn(`⤓ ${T('Dessin (SVG)')}`, 'data-vfn-svg')}${btn(`🖨 ${T('Imprimer')}`, 'data-vfn-print')}${V().layoutBtn ? V().layoutBtn('data-vfn-layout') : ''}</div>` : `<p class="muted">${esc(T('Pas assez de dates : il faut des naissances, des mariages et des décès datés.'))}</p>`)}
            </div>
            ${rows.length ? `<div class="vf-table-wrap"><table class="vf-table is-stack"><thead><tr>${HEADS.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
                <tbody>${rows.map(r => { const c = [r.gen, r.born ?? '—', r.n, f1(r.marriageM), f1(r.marriageF), f1(r.firstChild), f1(r.death), f1(r.kids), r.km == null ? '—' : T('{n} km', {n: String(r.km)}), ref(r)]; return `<tr>${c.map((v, i) => `<td data-l="${esc(HEADS[i])}">${esc(v)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
                <p class="ui-hint">${esc(ev || hmdE0 ? T('Comparaison : l’espérance de vie de l’Insee (depuis 1975, fichier livré avec l’app) et la table de la Human Mortality Database ouverte ici. Rien n’est téléchargé.') : T('Pour comparer : l’espérance de vie de l’Insee (Données → Insee) ou une table de la Human Mortality Database (Réglages → 📊 La vie en chiffres). Rien n’est téléchargé ici.'))} ${esc(T('L’espérance de vie à la naissance n’est pas l’âge moyen au décès des adultes : elle compte aussi les enfants morts jeunes.'))}</p>` : ''}`;
        host._vfn = {rows, chart, desc, root: rootId, inGraph};
    }
    function chiffresSvg(rows) {
        const W = 680, H = 340, L = 46, B = 42, S = [['marriageM', '#055dff', 'Mariage (hommes)'], ['marriageF', '#7c3aed', 'Mariage (femmes)'], ['firstChild', '#15803d', 'Premier enfant'], ['death', '#b91c1c', 'Décès']];
        const vals = rows.flatMap(r => S.map(s => r[s[0]]).filter(v => v != null)); if (!vals.length) return '';
        const n = rows.length, x = i => L + (n === 1 ? (W - L - 20) / 2 : i * (W - L - 20) / (n - 1)), top = Math.ceil(Math.max(...vals) / 10) * 10 + 5, y = v => H - B - (v / top) * (H - B - 26);
        let s = ''; for (let v = 0; v <= top; v += 10) s += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".14"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="currentColor">${v}</text>`;
        rows.forEach((r, i) => { s += `<text x="${x(i)}" y="${H - B + 15}" font-size="11" text-anchor="middle" fill="currentColor">${esc(T('G{n}', {n: String(r.gen)}))}</text>${r.born ? `<text x="${x(i)}" y="${H - B + 29}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".7">${r.born}</text>` : ''}`; });
        S.forEach(([k, c]) => { const pts = rows.map((r, i) => (r[k] != null ? [x(i), y(r[k])] : null)).filter(Boolean); if (!pts.length) return; s += `<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${c}"/>`).join('')}`; });
        s += S.map(([, c, l], i) => `<g transform="translate(${L + i * 150} 8)"><rect width="12" height="12" fill="${c}"/><text x="16" y="10" font-size="11" fill="currentColor">${esc(T(l))}</text></g>`).join('');
        return `<svg class="vf-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(T('Les âges, génération par génération'))}"><title>${esc(T('Les âges, génération par génération'))}</title><desc>${esc(describe(rows))}</desc>${s}</svg>`;
    }
    /** la phrase qui décrit le dessin (♿, comme les diagrammes : heritage-diagram-description.js quand il sait la faire) */
    function describe(rows) {
        const own = (() => { try { return ext.diagramDescribe?.auto?.({kind: 'lines', title: T('Âge au décès par génération'), rows: rows.filter(r => r.death != null).map(r => ({label: T('G{n}', {n: String(r.gen)}), value: r.death}))}, {len: 'short'}) || ''; } catch (_) { return ''; } })();
        const d = rows.filter(r => r.death != null), m = rows.filter(r => r.marriageF != null || r.marriageM != null);
        const parts = [];
        if (d.length >= 2) parts.push(T('Âge moyen au décès : {a} ans à la génération {g1}, {b} ans à la génération {g2}.', {a: String(d[d.length - 1].death).replace('.', ','), g1: String(d[d.length - 1].gen), b: String(d[0].death).replace('.', ','), g2: String(d[0].gen)}));
        if (m.length >= 2) { const v = r => r.marriageF ?? r.marriageM; parts.push(T('Âge au mariage : {a} ans à la génération {g1}, {b} ans à la génération {g2}.', {a: String(v(m[m.length - 1])).replace('.', ','), g1: String(m[m.length - 1].gen), b: String(v(m[0])).replace('.', ','), g2: String(m[0].gen)})); }
        return parts.join(' ') || own || T('{n} générations calculées.', {n: String(rows.length)});
    }
    R.vf_chiffres = token => chiffres(ws(), token, false);
    ext.graphStats = ext.graphStats || {};
    ext.graphStats.family_generations = token => chiffres(ws(), token, true);
    const addStat = () => { const list = A().defaultGraphStatsItems; if (!list) return false; if (!list.some(x => x[0] === 'family_generations')) list.push(['family_generations', 'La famille en chiffres, génération par génération']); return true; };
    if (!addStat()) document.addEventListener('DOMContentLoaded', addStat, {once: true});
    const rerender = host => { const st = A().state; host._vfn?.inGraph ? ext.graphStats.family_generations(st ? ++st.workspaceToken : undefined) : R.vf_chiffres(st ? ++st.workspaceToken : undefined); };

    /* ═════════ 🎧 Audio-guide de l'arbre ═════════ */
    const SPEEDS = [['0.8', 'Lente', 'pour bien comprendre chaque nom', 'plus long à écouter'], ['1', 'Normale', 'la vitesse de l’ordinateur', '—'], ['1.3', 'Rapide', 'pour qui a l’habitude', 'les noms rares passent vite']];
    let G = null;
    R.vf_audio = async token => {
        const w = ws(); if (!w) return; const P = V().prefs ? V().prefs() : {}, rate = ['0.8', '1', '1.3'].includes(String(P.audioRate)) ? String(P.audioRate) : '1';
        w.innerHTML = `<section class="page vf-page" data-vf-audio>${V().pageHead ? V().pageHead('Audio-guide de l’arbre', '🎧', 'L’arbre se parcourt à la voix et au clavier, avec la voix de l’ordinateur : rien n’est envoyé. Pour les malvoyants et les grands-parents.') : ''}<div data-vf-body>${UI().spinner ? UI().spinner(T('Lecture de l’arbre…')) : ''}</div></section>`;
        let tr; try { tr = await V().treeP(); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const I = K.indexTree(tr), want = Number(P.audioLast) || Number(A().sosaRootId?.()) || (tr.people.find(p => p.start) || tr.people[0])?.id || 0;
        const start = I.byId.has(want) ? want : (tr.people.find(p => p.start) || tr.people[0])?.id || 0;
        const tts = !!window.speechSynthesis;
        w.querySelector('[data-vf-body]').innerHTML = `<div class="vf-grid">
            ${sec('⚙️', 'Réglages', `<div><span class="pk-lab">${esc(T('Commencer par'))}</span>${V().picker ? V().picker('vfa-start', start || null) : ''}</div><div><span class="pk-lab">${esc(T('Vitesse de la voix'))}</span>${V().radios ? V().radios('vfa-rate', SPEEDS, rate) : ''}</div>
                <label class="checkbox-line"><input type="checkbox" data-vfa-voice${P.audioVoice === false || !tts ? '' : ' checked'}${tts ? '' : ' disabled'}> ${esc(T('Lire à voix haute (voix de l’ordinateur)'))}</label>${tts ? '' : `<p class="ui-hint">${esc(T('Ce navigateur n’a pas de voix : le texte reste lu par le lecteur d’écran.'))}</p>`}`)}
            ${sec('⌨️', 'Les touches', `<ul class="vf-keys"><li><kbd>↑</kbd> ${esc(T('ses parents'))}</li><li><kbd>↓</kbd> ${esc(T('ses enfants'))}</li><li><kbd>←</kbd> <kbd>→</kbd> ${esc(T('ses frères et sœurs'))}</li><li><kbd>C</kbd> ${esc(T('son conjoint'))}</li><li><kbd>${esc(T('Entrée'))}</kbd> ${esc(T('lire la fiche'))}</li><li><kbd>${esc(T('Espace'))}</kbd> ${esc(T('répéter'))}</li><li><kbd>+</kbd> <kbd>−</kbd> ${esc(T('vitesse'))}</li><li><kbd>${esc(T('Échap'))}</kbd> ${esc(T('se taire'))}</li></ul>`)}
            </div>
            <div class="vf-guide" tabindex="0" role="application" aria-roledescription="${esc(T('audio-guide'))}" aria-label="${esc(T('Audio-guide de l’arbre : utilise les flèches'))}" aria-describedby="vfa-live" data-vfa-guide>
                <div class="vf-guide-card" data-vfa-card></div>
                <div class="vf-guide-pad" role="group" aria-label="${esc(T('Se déplacer'))}">${btn(`↑ ${T('Parents')}`, 'data-vfa-key="up"')}${btn(`← ${T('Frère ou sœur avant')}`, 'data-vfa-key="left"')}${btn(`→ ${T('Frère ou sœur après')}`, 'data-vfa-key="right"')}${btn(`↓ ${T('Enfants')}`, 'data-vfa-key="down"')}${btn(`💞 ${T('Conjoint')}`, 'data-vfa-key="spouse"')}${btn(`🔊 ${T('Lire la fiche')}`, 'data-vfa-key="read"')}</div>
                <p id="vfa-live" class="vf-live" aria-live="polite" data-vfa-live></p></div>`;
        G = {tr, I, id: start, rate: Number(rate), voice: P.audioVoice !== false && tts, last: ''};
        show(start, false);
    };
    const placeName = id => (G?.tr?.places?.[id] || G?.tr?.places?.[String(id)])?.name || '';
    function say(text) {
        if (!G) return; G.last = text;
        const live = document.querySelector('[data-vfa-live]'); if (live) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
        if (!G.voice || !window.speechSynthesis) return;
        const TT = ext.tresors?.T;
        if (TT?.say) { TT.hush(); TT.say(text, {rate: G.rate}); return; } // 🔊 la même voix que « Lire à voix haute » des Trésors
        try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = G.rate; u.lang = 'fr-FR'; speechSynthesis.speak(u); } catch (_) {}
    }
    function show(id, speak = true) {
        if (!G || !G.I.byId.has(id)) return; G.id = id; V().setPref?.('audioLast', id);
        const p = G.I.byId.get(id), card = document.querySelector('[data-vfa-card]');
        if (card) card.innerHTML = `<p class="vf-big">${esc(p.name || T('Sans nom'))}</p><p class="muted">${esc([p.by, p.dy].filter(Boolean).join(' – '))}${p.occ ? ` · ${esc(p.occ)}` : ''}</p><p class="muted">${esc(T('{p} parents · {e} enfants · {f} frères et sœurs', {p: String(G.I.parents(id).length), e: String(G.I.kids(id).length), f: String(G.I.siblings(id).length)}))}</p>`;
        const text = K.guideText(G.tr, id, T, {placeName});
        if (speak) say(text); else { G.last = text; const live = document.querySelector('[data-vfa-live]'); if (live) live.textContent = text; }
    }
    function move(key) {
        if (!G) return;
        if (key === 'read') { const p = G.I.byId.get(G.id), TT = ext.tresors?.T; const story = TT?.story ? (() => { try { const tr2 = {...G.tr, byId: G.I.byId, fams: new Map(), kids: new Map(), places: G.tr.places}; G.tr.families.forEach(f => [f.a, f.b].filter(Boolean).forEach(x => { if (!tr2.fams.has(x)) tr2.fams.set(x, []); tr2.fams.get(x).push(f); if (!tr2.kids.has(x)) tr2.kids.set(x, []); tr2.kids.get(x).push(...f.children); })); return TT.story(tr2, p).join(' '); } catch (_) { return ''; } })() : '';
            return say(`${p.name || T('Sans nom')}. ${story || K.guideText(G.tr, G.id, T, {placeName})}`); }
        const to = K.guideMove(G.tr, G.id, key);
        if (to == null) return say({up: T('Pas de parent connu.'), down: T('Pas d’enfant connu.'), left: T('Pas de frère ou sœur avant.'), right: T('Pas de frère ou sœur après.'), spouse: T('Pas de conjoint connu.')}[key] || '');
        show(to);
    }
    document.addEventListener('keydown', e => {
        const g = e.target.closest?.('[data-vfa-guide]'); if (!g || !G || e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
        const map = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', c: 'spouse', C: 'spouse', Enter: 'read'};
        if (map[e.key]) { e.preventDefault(); return move(map[e.key]); }
        if (e.key === ' ') { e.preventDefault(); return say(G.last); }
        if (e.key === 'Escape') { e.preventDefault(); try { ext.tresors?.T?.hush?.() || window.speechSynthesis?.cancel(); } catch (_) {} return; }
        if (e.key === '+' || e.key === '-' || e.key === '−') { e.preventDefault(); G.rate = Math.max(0.5, Math.min(2, Math.round((G.rate + (e.key === '+' ? 0.1 : -0.1)) * 10) / 10)); return say(T('Vitesse {n}', {n: String(G.rate).replace('.', ',')})); }
    });

    /* ═════════ Les clics, les changements ═════════ */
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest?.('#workspace .vf-page')) return;
        const q = s => t.closest(s), w = ws();
        try {
            if (q('[data-vfa-key]')) return move(q('[data-vfa-key]').dataset.vfaKey);
            if (q('[data-vfc-print-tree]')) return V().printHtml(T('L’arbre d’exemple (imaginaire)'), `<h1>${esc(T('L’arbre d’exemple (imaginaire)'))}</h1>${exampleSvg()}`);
            if (q('[data-vfc-layout-tree]')) return V().toLayout(T('L’arbre d’exemple (imaginaire)'), exampleSvg());
            if (q('[data-vfc-example]')) return ext.premierLancement?.openExample?.(q('[data-vfc-example]'));
            if (q('[data-vfc-sheet]')) { const sh = sheetOf(q('[data-vfc-sheet]').dataset.vfcSheet); return sh && V().printHtml(T(sh.title), sheetHtml(sh), 'ol li{margin:0 0 4mm}'); }
            if (q('[data-vfc-sheet-layout]')) { const sh = sheetOf(q('[data-vfc-sheet-layout]').dataset.vfcSheetLayout); return sh && V().toLayout(T(sh.title), exampleSvg(), sh.q.map(x => T(x))); }
            if (q('[data-vfc-go]')) { const f = w.querySelector('[data-vfc-start]'), code = f.elements.code.value; if (code.length < 4) return UI().fail ? UI().fail(f.elements.code, T('Choisis un code d’au moins 4 caractères.')) : toast(T('Choisis un code d’au moins 4 caractères.'), 'error');
                const hash = await K.hashCode(code), lv = w.querySelector('[name=vfc-level]:checked')?.value || 'c3'; ls.set(ELEVE, {on: true, level: lv, hash}); V().setPref?.('classeHash', undefined); f.elements.code.value = ''; return eleveOn(); } // l'empreinte reste sur cet ordinateur : ni dans la base, ni dans une sauvegarde, ni dans un fichier de réglages
            if (q('[data-vfc-show]')) { const b = q('[data-vfc-show]'), i = b.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', String(on)); return i.focus(); }
            const n = w?.querySelector('[data-vf-chiffres]')?.parentElement;
            if (n?._vfn) {
                const N = n._vfn, name = `famille-en-chiffres-${today()}`;
                if (q('[data-vfn-csv]')) return download(`${name}.csv`, '\ufeff' + K.csv(N.rows, [['gen', T('Génération')], ['born', T('Nés vers')], ['n', T('Personnes')], ['marriageM', T('Âge au mariage (hommes)')], ['marriageF', T('Âge au mariage (femmes)')], ['firstChild', T('Âge au premier enfant')], ['death', T('Âge au décès')], ['kids', T('Enfants par personne')], ['km', T('Distance parents → enfants')]]), 'text/csv;charset=utf-8');
                if (q('[data-vfn-svg]')) return download(`${name}.svg`, N.chart, 'image/svg+xml');
                if (q('[data-vfn-print]')) return V().printHtml(T('La famille en chiffres, génération par génération'), `<h1>${esc(T('La famille en chiffres, génération par génération'))}</h1>${N.chart}<p>${esc(N.desc)}</p>`);
                if (q('[data-vfn-layout]')) return V().toLayout(T('La famille en chiffres, génération par génération'), N.chart, [N.desc]);
            }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest?.('#workspace .vf-page')) return; const w = ws();
        try {
            if (t.matches('[name=vfc-level]')) { V().setPref?.('classeLevel', t.value); const ul = w.querySelector('[data-vfc-sheets]'); if (ul) ul.innerHTML = sheetsList(t.value); return; }
            if (t.matches('[data-vfc-read]') && t.files?.length) {
                const out = []; for (const f of [...t.files].slice(0, 60)) { const o = K.readStudentFile(await f.text()); out.push(o ? o : {bad: f.name}); }
                w.querySelector('[data-vfc-out]').innerHTML = out.map(o => (o.bad ? `<p class="vf-err">${esc(T('Fichier illisible : {f}', {f: o.bad}))}</p>` : `<details class="vf-adv"><summary><b>${esc(o.name || T('Sans nom'))}</b> ${esc(o.klass)} · ${esc(T('{n} réponses', {n: String(Object.keys(o.answers).length)}))}</summary><ul class="vf-list">${Object.entries(o.answers).map(([k, v]) => { const [sid, i] = k.split(':'), sh = sheetOf(sid); return `<li><small class="muted">${esc(sh ? T(sh.q[Number(i)] || '') : k)}</small><p class="vf-text">${esc(v)}</p></li>`; }).join('')}</ul>${o.invented.filter(p => p.first).length ? `<p class="muted">${esc(T('Famille imaginaire : {list}', {list: o.invented.filter(p => p.first).map(p => `${p.first}${p.year ? ` (${p.year})` : ''}`).join(', ')}))}</p>` : ''}</details>`)).join('');
                return;
            }
            if (t.matches('[name=vfn-mode]')) { V().setPref?.('chiffresMode', t.value); return rerender(w); }
            if (t.matches('[data-vfa-voice]') && G) { G.voice = t.checked; V().setPref?.('audioVoice', t.checked); if (!t.checked) { try { window.speechSynthesis?.cancel(); } catch (_) {} } return; }
            if (t.matches('[name=vfa-rate]') && G) { G.rate = Number(t.value) || 1; V().setPref?.('audioRate', t.value); return say(T('Vitesse {n}', {n: String(G.rate).replace('.', ',')})); }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });
    document.addEventListener('picker-change', e => {
        const pk = e.target.closest?.('#workspace .vf-page .pk'); if (!pk) return;
        const name = pk.querySelector('input[type=hidden]')?.name || '', v = Number(pk.querySelector('input[type=hidden]')?.value) || 0; if (!v) return;
        if (name === 'vfn-root') { V().setPref?.('chiffresRoot', v); rerender(ws()); }
        if (name === 'vfa-start' && G) show(v);
    });

    /* 🧭 Je veux… et ⌘K */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
    const W = {vf_classe: 'classe ecole enseignant professeur eleve eleves fiches activite pedagogie cycle college exemple', vf_chiffres: 'chiffres statistiques generation moyenne age mariage deces enfants distance insee esperance de vie', vf_audio: 'audio guide voix lire ecouter malvoyant aveugle clavier fleches synthese vocale accessibilite'};
    const L = [['vf_classe', '🏫 Mode classe'], ['vf_chiffres', '📊 La famille en chiffres'], ['vf_audio', '🎧 Audio-guide de l’arbre']];
    const provider = q => { const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return []; return L.filter(([k, l]) => w.every(x => fold(`${l} ${W[k]}`).includes(x))).map(([k, l]) => ({label: T(l), hint: T('Listes · Vie de famille'), go: () => open(k)})); };
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('vf_classe', 'imprimer', '🏫', 'Utiliser l’app en classe', 'Un arbre d’exemple imaginaire, des fiches par niveau, un mode élève sans réseau ni personne réelle.', ['Listes', '🛠️ Créer et raconter', '🏫 Mode classe'], {act: ['faire', 'imprimer', 'apprendre'], obj: ['arbre'], words: W.vf_classe, phrases: ['mode classe', 'pour mes eleves', 'fiche d activite'], go: () => open('vf_classe'), target: 'list:vf_classe', module: 'listes', ro: true}),
        H('vf_chiffres', 'montrer', '📊', 'Voir la famille en chiffres, génération par génération', 'Âge au mariage, au premier enfant, au décès, enfants, distances : par génération, comparés à l’Insee.', ['Graphiques', 'Statistiques', '📊 La famille en chiffres'], {act: ['voir', 'calculer'], obj: ['diagramme', 'famille'], words: W.vf_chiffres, phrases: ['age moyen au mariage', 'statistiques par generation', 'famille en chiffres'], go: () => open('vf_chiffres'), target: 'list:vf_chiffres', module: 'listes', ro: true}),
        H('vf_audio', 'montrer', '🎧', 'Parcourir l’arbre à la voix', 'Les flèches du clavier et la voix de l’ordinateur : parents, enfants, frères et sœurs.', ['Listes', '👥 Personnes et familles', '🎧 Audio-guide de l’arbre'], {act: ['voir', 'lire'], obj: ['arbre'], words: W.vf_audio, phrases: ['audio guide', 'lire l arbre a voix haute', 'arbre pour malvoyant'], go: () => open('vf_audio'), target: 'list:vf_audio', module: 'listes', ro: true})]);
})();
