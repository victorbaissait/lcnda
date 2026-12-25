/* LCNDA — 📚 « Regarde là » : les écrans, chargés à la demande (heritage-regarde-la.js → ensure()).
 *   • sous un acte qui manque : « Regarde là : … », « ou là : … », le reste plié ; pour chaque registre, pourquoi celui-là, puis
 *     ＋ À ses pistes (○ à voir · 🚫 vu, rien · ✓ trouvé), ⓘ Lire cette cote, ⧉ Copier la cote, ↗ FranceArchives, ⋯ (enquête, note, retirer) ;
 *   • 📚 la fenêtre « Chercher dans les inventaires » : toute la liste (mot, département, années, sortes, papiers W), « L'ajouter pour… »,
 *     « ＋ Ajouter le mien », ce que la liste couvre ;
 *   • 📋 Listes → « 📚 Registres à consulter » : Chercher · Les pistes (par service, par ancêtre, par acte ; ⧉, 🗄 visite) · Ce que la liste couvre ;
 *   • la fiche d'un lieu, la petite fenêtre « Lire une cote », la page des Réglages.
 * Les calculs : app-inventaires-core.js ; les lettres : app-cotes-core.js ; le tuto : heritage-regarde-la-b.js ; le serveur : lib/regarde_la.php.
 * La liste est lue une fois, dans le navigateur (assets/data/ri-*.json.gz). Rien ne part sur Internet, sauf un lien ↗ que l'on ouvre.
 * Personne vivante, ou peut-être : rien. Consultation : lecture seule. Essai : tests/test-regarde-la.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, RL = ext.regardeLa, M = window.LCNDA_INVENTAIRES, C = window.LCNDA_COTES;
    if (!RL || !M || !C) return;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, I = () => window.LCNDA_I18N;
    const T = (s, v) => (I() ? I().t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = RL.RO, S = () => RL.settings(), LANG = () => I()?.lang || 'fr';
    const fmt = n => Number(n || 0).toLocaleString(LANG() === 'fr' ? 'fr-FR' : LANG());
    const plural = (n, un, des) => (A().plural ? A().plural(n, un, des) : `${fmt(n)} ${n > 1 ? des : un}`);
    const get = async (a, q) => { const r = await A().api(a, q); return r?.result || r; };
    const post = async body => { const r = await A().api('rla_write', {}, {method: 'POST', body}); return r?.result || r; };
    const oops = e => A().toast?.(e?.message || T('Ça n’a pas marché. Essaie encore.'), 'error');
    const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { oops(e); return null; } };
    const caps = t => T(t).toLocaleUpperCase(LANG()); // le petit titre au-dessus du titre d'une fenêtre : traduit, puis en capitales
    const cut = (t, n = 150) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
    const parts = c => String(c || '').split(/\s*;\s*/).filter(Boolean);
    const cote0 = c => (parts(c)[0] || '').trim(), cote1 = c => { const l = parts(c); return l.length > 1 ? l[0] + ' …' : l[0] || ''; };
    const FA = 'https://francearchives.gouv.fr/fr/search?q=';
    const LISTS = [['départements', 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-departementales-sur-francearchives'], ['communes', 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-communales-sur-francearchives']];

    /* ═════════ la liste (lue une fois) ═════════ */
    let X = null, ready = null, compte = null, counting = null;
    const mine = m => Object.assign(new Error(m), {clear: 1}); // une phrase à montrer telle quelle
    async function gz(name) {
        const r = await fetch(`assets/data/${name}.json.gz?v=1`); if (!r.ok) throw mine(T('La liste des inventaires n’est pas là. Mets l’app à jour, elle reviendra.'));
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw mine(T('Ce navigateur ne sait pas ouvrir ces fichiers.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const pause = () => new Promise(r => setTimeout(r, 0));
    function load() {
        ready = ready || (async () => { const b = await gz('ri-communes'); await pause(); const a = await gz('ri-inventaires'); await pause(); X = M.make(a, b); return X; })().catch(e => { ready = null; throw e; });
        return ready;
    }
    /** pour chaque sous-série : dans combien de départements de la liste elle veut bien dire ça (calculé une fois, quand on en a besoin) */
    function counts() {
        counting = counting || (async () => { const x = await load(); await new Promise(r => (window.requestIdleCallback ? window.requestIdleCallback(r, {timeout: 900}) : setTimeout(r, 60))); compte = C.compte(x, M.fold); return compte; })().catch(e => { counting = null; throw e; });
        return counting;
    }

    /* ═════════ une ligne de la liste ═════════ */
    const h32 = (s, h) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
    /** le nom stable d'un inventaire : il ne dépend pas de sa place dans la liste */
    const refOf = x => `${x.src}${x.dep}-${h32(`${x.cote}|${M.fold(x.title)}`, 0x811c9dc5)}${h32(`${x.dates}|${x.title}|${x.cote}`, 0x9747b28c)}`;
    const serviceOf = x => (X && x.src === 'C' && X.at(x.ins) ? T('Archives de {commune}', {commune: X.at(x.ins).name}) : X && x.src === 'D' ? T('Archives départementales, {d}', {d: X.depName(x.dep)}) : x.service || '');
    const norm = x => ({...x, ref: refOf(x)});
    /** une piste gardée, sous la même forme */
    const ofLead = r => ({ref: r.ref || 'M' + r.id, src: r.ref ? r.ref[0] : 'M', k: '', title: r.title, cote: r.cote, dates: r.dates, dep: r.dep, ins: r.ins, url: r.url, service: r.service, lead: r});

    /* ═════════ où est ce lieu : la commune de la liste, sinon sa position ═════════ */
    const WHERE = new Map(), bare = s => M.fold(s).replace(/^(le|la|les|l) /, '');
    const depByName = n => { const f = M.fold(n); return f && X ? Object.keys(DEPS()).find(d => M.fold(DEPS()[d]) === f) || '' : ''; };
    let depsMemo = null; const DEPS = () => depsMemo || (depsMemo = Object.fromEntries([...new Set(X.deps.concat(GONE))].map(d => [d, X.depName(d)])));
    const GONE = ['09', '12', '2A', '2B', '41', '46', '50', '60', '61', '64', '72', '82', '972', '973'];
    function resolve(it) {
        const key = [it.place, it.dep, it.lat, it.lon, it.insee || ''].join('|'); if (WHERE.has(key)) return WHERE.get(key);
        let r = null, name = String(it.place || '').split(/[,(]/)[0].trim(); const big = /^(paris|lyon|marseille)\b(?=.*\d)/i.exec(M.fold(name)); if (big) name = big[1];
        const far = c => (it.lat == null || it.lon == null ? 0 : X.kmOf(it.lat, it.lon, c.lat, c.lon));
        const own = it.insee && X.at(it.insee);
        if (own) r = {ins: own.ins, dep: own.dep};
        else if (name) {
            const same = X.towns(name, 60, it.dep || '').filter(c => bare(c.name) === bare(name)).sort((a, b) => far(a) - far(b));
            if (same.length && (it.dep || same.length === 1 || it.lat != null) && far(same[0]) < 60 && (it.dep || it.lat != null)) r = {ins: same[0].ins, dep: same[0].dep};
        }
        if (!r && it.lat != null && it.lon != null && it.dep) r = {lat: it.lat, lon: it.lon, dep: it.dep}; // une ancienne commune, un hameau : par sa position
        if (WHERE.size > 3000) WHERE.clear(); WHERE.set(key, r); return r;
    }

    /* ═════════ les pistes gardées (lues par paquets, tenues à jour ici) ═════════ */
    const BOOK = new Map(), want = new Set(); let asking = null;
    async function read(ids) {
        const r = await get('rla_list', {ids: ids.join(',')}), quiet = new Set((r.quiet || []).map(Number)), who = new Map((r.people || []).map(p => [Number(p.id), p])), at = Date.now();
        ids.forEach(id => BOOK.set(id, {at, rows: [], quiet: quiet.has(id) || !who.has(id), who: who.get(id) || null}));
        (r.rows || []).forEach(x => BOOK.get(x.person_id)?.rows.push(x));
    }
    /** {rows, quiet, who} d'une personne ; « quiet » : rien ne se montre pour elle */
    function book(pid, fresh = false) {
        pid = Number(pid); const c = BOOK.get(pid); if (c && !fresh && Date.now() - c.at < 60000) return Promise.resolve(c);
        want.add(pid);
        asking = asking || pause().then(async () => {
            asking = null; const ids = new Set(want); want.clear();
            for (const it of RL.REG.values()) { if (ids.size >= 400) break; if (it.person && !BOOK.has(it.person)) ids.add(it.person); }
            await read([...ids]);
        });
        return asking.then(() => BOOK.get(pid) || null);
    }
    const put = row => { const b = BOOK.get(row.person_id); if (!b) return; const i = b.rows.findIndex(x => x.id === row.id); if (i < 0) b.rows.push(row); else b.rows[i] = row; };
    const drop = (pid, id) => { const b = BOOK.get(pid); if (b) b.rows = b.rows.filter(x => x.id !== id); };
    const nameOf = pid => { const w = BOOK.get(Number(pid))?.who; return w ? (A().personName ? A().personName(w) : `${w.first_name} ${w.last_name}`.trim()) : ''; };
    /** redessine ce qui parle de cette personne, sans perdre la place du clavier */
    function redraw(pid) {
        const f = document.activeElement, li = f?.closest?.('.rla-lieu'), host = f?.closest?.('.rla-host');
        document.querySelectorAll('.rla-host').forEach(h => { if (h._rla?.draw && (!pid || h._rla.all || h._rla.person === pid)) h._rla.draw(); });
        if (!li || !host || f.isConnected) return;
        const l = [...host.querySelectorAll('.rla-lieu')].find(x => x.dataset.rlaRef === li.dataset.rlaRef); if (!l) return;
        ([...l.querySelectorAll('[data-rla-b]')].find(b => b.dataset.rlaB === f.dataset.rlaB && b.dataset.rlaV === f.dataset.rlaV) || l.querySelector('[data-rla-b="state"]') || l.querySelector('[data-rla-b]'))?.focus({preventScroll: true});
    }

    /* ═════════ les textes d'une ligne ═════════ */
    const STATES = [['todo', '○', 'À voir'], ['none', '🚫', 'Vu, rien'], ['found', '✓', 'Trouvé']];
    const WHY = {commune: ['ok', '✓ sa commune'], seat: ['ok', '✓ chef-lieu du canton, à {km} km'], near: ['', 'à {place}, {km} km'], dep: ['', 'tout le département'], covers: ['ok', '✓ couvre ces années'], partly: ['no', 'une partie de ces années'],
        undated: ['no', 'sans dates dans la liste'], recent: ['no', 'papiers récents (W)'], nocote: ['no', 'cote absente de la liste'], name: ['no', 'même nom, pas forcément ta famille'], foundling: ['', 'si c’est un enfant trouvé'], patient: ['', 'en cas de mort à l’hôpital']};
    /** d'habitude : la série, ce qu'elle garde, le mot à chercher sur FranceArchives */
    const USUAL = {birth: ['E', 'les registres de l’état civil et des paroisses', 'naissance'], parents: ['E', 'les registres, les notaires et la justice de paix', 'parents'], marriage: ['E', 'les registres de l’état civil et des paroisses', 'mariage'], contract: ['E', 'les notaires', 'notaire'],
        military: ['1 R', 'le recrutement', 'recrutement'], census: ['6 M', 'les listes de recensement', 'recensement'], death: ['E', 'les registres de l’état civil et des paroisses', 'décès'], succession: ['3 Q', 'l’enregistrement', 'succession'],
        /* les autres sujets : le sens des séries vient du règlement (assets/js/app-cotes-core.js), le mot est celui à taper */
        children: ['E', 'les registres de l’état civil et des paroisses', 'naissance'], divorce: ['3 U', 'les tribunaux de première instance', 'divorce'], guardian: ['4 U', 'les justices de paix', 'tutelle'], foundling: ['3 X', 'l’assistance', 'enfants assistés'], family: ['E', 'les familles et les seigneuries d’avant 1790', 'seigneurie'],
        land: ['3 P', 'le cadastre', 'cadastre'], sales: ['4 Q', 'les hypothèques', 'hypothèques'], will: ['E', 'les notaires', 'testament'], national: ['1 Q', 'les biens nationaux', 'biens nationaux'],
        job: ['10 M', 'le travail', 'métier'], school: ['1 T', 'l’enseignement', 'école'], vote: ['3 M', 'les élections', 'électeurs'], passport: ['4 M', 'la police et les passeports', 'passeport'], church: ['V', 'les cultes', 'clergé'], hospital: ['X', 'l’assistance et les hôpitaux', 'hospice'],
        war: ['R', 'l’armée et les guerres', 'guerre'], trial: ['U', 'la justice', 'tribunal'], town: ['E dépôt', 'les papiers des communes', 'délibérations']};
    const btn = (k, label, o = {}) => `<button type="button" class="button small${o.main ? '' : ' secondary'}" data-rla-b="${k}"${o.v !== undefined ? ` data-rla-v="${esc(o.v)}"` : ''}${o.title ? ` title="${esc(o.title)}"` : ''}${o.label ? ` aria-label="${esc(o.label)}"` : ''}${o.open !== undefined ? ` aria-expanded="${!!o.open}"` : ''}>${label}</button>`;
    const day = d => { const x = new Date(`${d}T12:00:00`); return Number.isNaN(x.getTime()) ? '' : window.LCNDA_I18N.fmtDate(x, {day: 'numeric', month: 'long', year: 'numeric'}); };
    const yearsOf = r => (r.want_from && r.want_to && r.want_from !== r.want_to ? T('de {a} à {b}', {a: r.want_from, b: r.want_to}) : r.want_from ? T('vers {y}', {y: r.want_from}) : '');
    const actName = a => RL.sujet(a).name, actIcon = a => RL.sujet(a).icon;
    const segState = (lead, st) => `<span class="segmented rla-st" role="group" aria-label="${esc(T('Où en es-tu ?'))}">${STATES.map(([k, i, l]) => `<button type="button" class="${st === k ? 'is-active' : ''}" aria-pressed="${st === k}" data-rla-b="state" data-rla-v="${k}">${i} ${esc(T(l))}</button>`).join('')}</span>`;
    function lineHtml(x, o = {}) {
        const s = S(), l = x.lead, ico = M.KINDS[x.k]?.[0] || (l ? actIcon(l.act) : '📁'), full = x.title.length > 150, many = parts(x.cote).length > 1, svc = serviceOf(x);
        const link = x.url || (x.src === 'M' ? '' : FA + encodeURIComponent(x.title.slice(0, 120)));
        const note = l ? [l.state !== 'todo' && l.seen_at ? T(l.state === 'found' ? 'Trouvé le {d}' : 'Vu le {d}, rien', {d: day(l.seen_at)}) : '', l.neg_id ? T('noté dans « Recherches sans résultat »') : ''].filter(Boolean).join(' · ') : '';
        return `<li class="rla-lieu${o.first ? ' is-first' : ''}${l ? ' is-' + l.state : ''}" data-rla-ref="${esc(x.ref)}">${o.word ? `<span class="rla-mot" data-i18n-off>${esc(o.word)}</span>` : ''}${o.head || ''}
            <b class="rla-t" data-i18n-off${full ? ` title="${esc(x.title)}"` : ''}>${ico} ${esc(cut(x.title))}</b>
            <div class="rla-cd" data-i18n-off>${x.cote ? `<span class="rla-cote"${many ? ` title="${esc(x.cote)}"` : ''}>${esc(cote1(x.cote))}</span>` : ''}<span>${esc(x.dates || T('sans dates'))}</span>${svc ? `<span>${esc(svc)}</span>` : ''}</div>
            ${x.why && s.why ? `<ul class="rla-pq">${x.why.filter(w => WHY[w[0]]).map(([c, v]) => `<li${WHY[c][0] ? ` class="is-${WHY[c][0]}"` : ''}>${esc(T(WHY[c][1], v))}</li>`).join('')}</ul>` : ''}
            ${l?.note ? `<p class="rla-note" data-i18n-off>✎ ${esc(l.note)}</p>` : ''}${note ? `<p class="rla-seen">${esc(note)}</p>` : ''}
            <div class="rla-bt">${RO() ? (l ? `<span class="rla-ro">${STATES.find(z => z[0] === l.state)?.[1]} ${esc(T(STATES.find(z => z[0] === l.state)?.[2]))}</span>` : '') : l ? segState(l, l.state) : btn('add', o.anyone ? `＋ ${esc(T('Pour un ancêtre…'))}` : `＋ ${esc(T('À ses pistes'))}`, {main: true, title: T('Le garder pour ne pas l’oublier : à voir, vu, trouvé')})}
                ${x.cote && s.read ? btn('read', `ⓘ ${esc(T('Lire cette cote'))}`, {open: !!o.open}) : ''}${x.cote && s.copy ? btn('copy', `⧉ ${esc(T('Copier la cote'))}`) : ''}${link && (s.fa || x.url) ? UI().extLink(link, x.url ? T('Ouvrir') : 'FranceArchives', {cls: 'button small secondary', title: x.url ? '' : T('Chercher ce titre sur FranceArchives (Internet)')}) : ''}${RO() ? '' : btn('more', '⋯', {label: T('Plus d’actions')})}</div>
            ${l?.state === 'found' && !RO() ? `<p class="rla-hint">${esc(T('Ajoute maintenant l’acte sur sa fiche : il ne manquera plus.'))}${o.go ? ` <button type="button" class="table-link" data-h-person="${Number(l.person_id)}">${esc(T('Ouvrir sa fiche'))}</button>` : ''} ${ext.rangerTrouve?.porte?.('button small secondary', {person: l.person_id}) || ''}</p>` : ''}
            ${l?.state === 'none' && !l.neg_id && !RO() && s.neg !== 'no' && canAsk() ? `<p class="rla-hint">${btn('neg', `🚫 ${esc(T('Le noter dans une enquête'))}`, {title: T('Dans « Recherches sans résultat » : pour ne pas refaire la même recherche')})}</p>` : ''}
            <div class="rla-here" data-rla-here>${o.here || ''}</div></li>`;
    }
    const canAsk = () => !!ext.connexions && ext.connexions.enabled?.() !== false && !RO();

    /* ═════════ « Regarde là », sous un acte qui manque ═════════ */
    const pick = (v, d) => (v === '' || v == null || !Number.isFinite(Number(v)) ? d : Number(v));
    /** ce que le moteur répond pour cet acte, avec les réglages ; null : le lieu n'est pas reconnu */
    function lookFor(it, big = false) {
        const P = X && resolve(it); if (!P) return null;
        const s = S(), a = s.acts[it.act] || {}, pad = /^(birth|marriage|death)$/.test(it.act) ? pick(a.margin, s.margin) : 0, last = it.last ?? BOOK.get(it.person)?.who?.last_name ?? '';
        return X.look({kind: it.act, ...P, from: it.from ? it.from - pad : 0, to: it.to ? it.to + pad : 0, name: last}, {km: pick(a.km, s.km), max: big ? 30 : pick(a.max, s.max), each: big ? 12 : s.each, w: !!s.w, strict: !!s.strict, name: !!s.name, communes: !!s.communes, off: s.off, order: s.tri === 'moi' && s.order.length ? s.order : null});
    }
    const skin = (el, s = S()) => { el.style.setProperty('--rla-size', s.size + 'px'); if (s.color) el.style.setProperty('--rla-tag', s.color); else el.style.removeProperty('--rla-tag'); };
    const emptyLine = (it, r) => {
        const [ser, what, word] = USUAL[it.act] || USUAL.birth, c = compte?.[ser], P = X.at(resolve(it)?.ins), town = P?.name || String(it.place || '').split(/[,(]/)[0].trim();
        if (!compte) counts().then(() => redraw(it.person)).catch(() => {});
        return `<li class="rla-lieu is-empty"><b>${esc(r.known ? T('Rien dans la liste pour cette commune et ces années') : T('Pas dans la liste : {d}', {d: X.depName(r.dep)}))}</b>
            <p>${esc(T('D’habitude, c’est en série {s} : {quoi}.', {s: '\u0001', quoi: T(what)})).replace('\u0001', `<span class="rla-cote">${ser}</span>`)}${c ? ' ' + esc(T('C’est le cas dans {a} départements sur {b}.', {a: c[0], b: c[1]})) : ''}</p>
            <div class="rla-bt">${UI().extLink(FA + encodeURIComponent(`${word} ${town}`), T('Chercher sur FranceArchives'), {cls: 'button small secondary'})}</div></li>`;
    };
    function drawAct(el, it) {
        const s = S(), st = el._rla, a = s.acts[it.act] || {}, first = it.web ? 0 : pick(a.show, s.show), r = lookFor(it, st.step > 1); skin(el, s);
        if (!r || !s.on) { el.innerHTML = ''; el.hidden = true; return; }
        el.hidden = false;
        const leads = (BOOK.get(it.person)?.rows || []).filter(x => x.act === it.act), of = new Map(leads.map(x => [x.ref || 'M' + x.id, x]));
        const L = r.items.map(norm).map(x => (of.has(x.ref) ? {...x, lead: of.get(x.ref)} : x)), shown = st.step ? L : L.slice(0, first), here = new Set(shown.map(x => x.ref));
        const kept = leads.filter(x => !here.has(x.ref || 'M' + x.id)).map(ofLead), rest = Math.max(0, r.total - r.items.length) + r.items.reduce((n, x) => n + (x.more || 0), 0), hidden = L.length - shown.length;
        const w1 = s.first || T('Regarde là'), w2 = s.next || T('ou là'), opt = (x, o) => ({...o, open: st.open.has(x.ref), here: st.open.get(x.ref) || ''});
        st.rows = new Map([...kept, ...shown].map(x => [x.ref, x]));
        const more = [];
        if (hidden > 0) more.push(btn('step', first || shown.length ? `＋ ${esc(hidden > 1 ? T('Voir {n} autres endroits', {n: hidden}) : T('Voir un autre endroit'))}` : `📚 ${esc(w1)} (${esc(plural(L.length, 'endroit', 'endroits'))})`, {v: 1, open: false}));
        else if (rest > 0 && st.step < 2 && L.length) more.push(btn('step', `＋ ${esc(T('Voir d’autres inventaires du même genre'))}`, {v: 2, open: false}));
        if (st.step && (L.length > first || st.step > 1)) more.push(btn('step', `▴ ${esc(T('Montrer moins'))}`, {v: 0, open: true}));
        const lines = kept.map(x => lineHtml(x, opt(x, {word: x.src === 'M' ? T('ajouté par toi') : T('dans ses pistes')}))).join('') + shown.map((x, i) => lineHtml(x, opt(x, {word: i ? w2 : w1, first: !i}))).join('') + (!L.length && !kept.length ? emptyLine(it, r) : '');
        el.innerHTML = `<div class="rla">${lines ? `<ul class="rla-li">${lines}</ul>` : ''}${more.length ? `<div class="rla-more">${more.join('')}</div>` : ''}</div>`;
    }
    const listFails = e => { console.warn('[regarde-la]', e); return UI().notice ? UI().notice('warn', esc(e?.clear ? e.message : T('La liste ne s’ouvre pas dans ce navigateur. Essaie avec un navigateur récent.'))) : ''; };
    /** remplit une place (heritage-regarde-la.js : slot, leads) */
    async function fill(el, it) {
        el.classList.add('rla-host');
        let b = null; try { b = await book(it.person); } catch (e) { console.warn('[regarde-la]', e); }
        if (!b || b.quiet) { el.innerHTML = ''; el.hidden = true; return; }
        if (it.type === 'leads') { el._rla = {person: it.person, act: '', open: new Map(), rows: new Map(), draw: () => drawLeads(el, it.person)}; return el._rla.draw(); }
        if (!X) { el.innerHTML = UI().spinner ? UI().spinner(T('Lecture de la liste…'), {inline: true}) : ''; try { await load(); } catch (e) { const said = document.querySelector('.rla-host.is-fail'); el.innerHTML = said ? '' : listFails(e); el.hidden = !!said; el.classList.add('is-fail'); return; } } // (dit une fois, pas sous chaque acte)
        el._rla = {person: it.person, act: it.act, from: it.from, to: it.to, step: 0, open: new Map(), rows: new Map(), draw: () => drawAct(el, it)};
        el._rla.draw();
    }
    /** avant d'imprimer : les places pas encore vues, si tout est déjà lu (sinon elles restent vides) */
    function fillAll(list, reg) {
        if (!X) return; let n = 0;
        list.forEach(el => { const it = reg.get(el.dataset.rlaSlot), b = it && BOOK.get(it.person); if (el._rla || !b || b.quiet || n > 300) return; n++; el.classList.add('rla-host');
            el._rla = {person: it.person, act: it.act || '', from: it.from, to: it.to, step: 0, open: new Map(), rows: new Map(), draw: () => (it.type === 'leads' ? drawLeads(el, it.person) : drawAct(el, it))}; el._rla.draw(); });
    }

    /* ═════════ 🧭 ses pistes ═════════ */
    const serviceName = r => serviceOf(ofLead(r)) || T('Service pas noté');
    const services = rows => { const m = new Map(); rows.forEach(r => { const k = serviceName(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return m; };
    function drawLeads(el, pid) {
        const rows = (BOOK.get(pid)?.rows || []), st = el._rla; skin(el); el.hidden = !rows.length; if (!rows.length) { el.innerHTML = ''; return; }
        st.rows = new Map(rows.map(r => { const x = ofLead(r); return [x.ref + '@' + r.act, {...x, ref: x.ref + '@' + r.act}]; }));
        el.innerHTML = `<section class="rla-pis"><header><h4>🧭 ${esc(T('Ses pistes'))} <small>${rows.length}</small></h4><div class="rla-bt">${btn('copyall', `⧉ ${esc(T('Copier'))}`)}${RO() || !ext.visitPrepare || !rows.some(r => r.state === 'todo') ? '' : btn('visit', `🗄 ${esc(T('Préparer une visite'))}`)}</div></header>
            <ul class="rla-short">${[...st.rows.values()].map(x => { const l = x.lead, z = STATES.find(q => q[0] === l.state); return `<li class="rla-lieu is-${l.state}" data-rla-ref="${esc(x.ref)}"><span><b>${actIcon(l.act)} ${esc(actName(l.act))}</b> <span data-i18n-off>${esc(cut(x.title, 90))}</span>${x.cote ? ` <span class="rla-cote" data-i18n-off>${esc(cote1(x.cote))}</span>` : ''}</span><span class="rla-bt">${RO() ? `<span class="rla-ro">${z[1]} ${esc(T(z[2]))}</span>` : btn('cycle', `${z[1]} ${esc(T(z[2]))}`, {title: T('Changer : à voir, vu rien, trouvé')}) + btn('remove', `✕ ${esc(T('Retirer'))}`)}</span></li>`; }).join('')}</ul></section>`;
    }
    const textOf = (rows, names = false) => rows.map(r => [names ? nameOf(r.person_id) : '', actName(r.act), r.title, cote1(r.cote), r.dates, serviceOf(ofLead(r)), T(STATES.find(z => z[0] === r.state)?.[2] || '')].filter(Boolean).join(' · ')).join('\n');
    /** 🗄 la visite : un service à la fois, les registres encore à voir */
    function visit(rows, anchor) {
        const by = [...services(rows.filter(r => r.state === 'todo'))]; if (!by.length) return A().toast?.(T('Tout est déjà vu.'));
        const go = ([label, l]) => ext.visitPrepare({rla: 1, archive: {label, department: X?.depName(l[0].dep) || '', key: l[0].dep, code: l[0].dep}, kinds: Object.fromEntries([...new Set([...RL.ACTS, ...l.map(r => r.act)])].map(a => [a, [actIcon(a), actName(a)]])), years: yearsY, items: l.map(r => ({kind: r.act, name: nameOf(r.person_id), place: '', person_id: r.person_id, from: r.want_from, to: r.want_to, what: actName(r.act), where: [{series: r.cote || r.title, detail: r.title}]}))});
        if (by.length === 1 || !anchor || !UI().menuAt) return go(by[0]);
        UI().menuAt(anchor, by.map(g => ({icon: '🗄', label: g[0], help: plural(g[1].length, 'registre', 'registres'), run: () => go(g)})), {title: T('Quel service visites-tu ?'), id: 'rla-visite'});
    }
    const yearsY = it => (it.from && it.to && it.from !== it.to ? `${it.from}-${it.to}` : it.from || it.to ? String(it.from || it.to) : '');

    /* ═════════ les gestes ═════════ */
    /** pour qui, et pour quel acte ? (quand on part de la liste ou d'un lieu) */
    const askWho = (ctx = {}) => new Promise(res => {
        const P = window.LCNDA_PICKER || A().picker; if (!P?.pickerField || !ext.openDialog) return res(null); let ok = null;
        const d = ext.openDialog({eyebrow: caps('📚 Regarde là'), title: T('Pour quel ancêtre ?'), submitLabel: T('＋ L’ajouter'), closeLabel: T('Annuler'),
            body: `<div class="form-grid"><div class="span-2"><span class="pk-lab">${esc(T('Ancêtre'))}</span>${P.pickerField({name: 'person_id', kind: 'person', allowCreate: false, animals: false, value: ctx.person || null})}</div>
                <label class="span-2">${esc(T('Ce registre peut donner'))}${actSelect('name="act"', ctx.act || 'birth')}</label></div><p class="ui-hint">${esc(T('Une personne encore en vie ne peut pas être choisie : rien n’est gardé pour elle.'))}</p>`,
            onSubmit: async f => { const person = Number(f.querySelector('[name=person_id]')?.value) || 0; if (!person) { A().toast?.(T('Choisis d’abord une personne.'), 'error'); return false; } const b = await book(person).catch(() => null); if (!b || b.quiet) { A().toast?.(T('Cette personne est peut-être encore en vie : rien n’est gardé pour elle.'), 'error'); return false; } ok = {person, act: f.querySelector('[name=act]').value}; return true; }});
        d.addEventListener('close', () => res(ok), {once: true});
    });
    /* la liste des sujets : les huit actes, puis sa famille, ses biens, sa vie, et les siens (« ＋ Un sujet à toi… ») */
    const actOption = (a, v) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}${RL.own(a) ? ' data-i18n-off' : ''}>${actIcon(a)} ${esc(actName(a))}</option>`;
    const actOptions = v => { const mine = S().mine.concat(RL.own(v) && !S().mine.includes(v) ? [v] : []);
        return `<optgroup label="${esc(T('Les actes'))}">${RL.ACTS.map(a => actOption(a, v)).join('')}</optgroup>${RL.MORE.map(([g, l]) => `<optgroup label="${esc(T(g))}">${Object.keys(l).map(a => actOption(a, v)).join('')}</optgroup>`).join('')}<optgroup label="${esc(T('Autre chose'))}">${mine.map(a => actOption(a, v)).join('')}${actOption('other', v)}<option value="+">＋ ${esc(T('Un sujet à toi…'))}</option></optgroup>`; };
    const actSelect = (attrs, v) => `<select ${attrs} data-rla-sujets data-prev="${esc(v)}">${actOptions(v)}</select>`;
    /** « ＋ Un sujet à toi… » : un nom écrit à la main, gardé dans la liste (réglages) */
    function ownSubject(sel) {
        sel.value = sel.dataset.prev || 'birth'; if (!ext.openDialog) return;
        ext.openDialog({eyebrow: caps('📚 Regarde là'), title: T('Un sujet à toi'), submitLabel: T('Ajouter'), body: `<label>${esc(T('Ce que tu cherches'))}<input name="sujet" maxlength="60" autocomplete="off" required placeholder="${esc(T('Une médaille, un moulin, un naufrage…'))}"></label><p class="form-help">${esc(T('Il s’ajoute à la liste, sous « Autre chose ». Tu peux le retirer dans les réglages.'))}</p>`,
            onSubmit: f => { const a = RL.own('~' + f.querySelector('[name=sujet]').value); if (!a) { f.querySelector('[name=sujet]').focus(); return false; }
                if (!S().mine.includes(a)) RL.save({mine: [...S().mine, a]}); if (!sel.isConnected) return true;
                sel.innerHTML = actOptions(a); sel.value = a; sel.dispatchEvent(new Event('input', {bubbles: true})); sel.dispatchEvent(new Event('change', {bubbles: true})); return true; }});
    }
    document.addEventListener('change', e => { const t = e.target; if (!t.matches?.('select[data-rla-sujets]')) return; if (t.value === '+') { e.stopPropagation(); ownSubject(t); } else t.dataset.prev = t.value; }, true);
    /** où et quand chercher ce sujet pour un ancêtre : ce qui lui manque, sinon les lieux et les années de sa fiche (les lieux les plus cités d'abord) */
    async function lifeOf(pid, act) {
        const m = (await RL.missing(pid).catch(() => [])).filter(x => RL.actOf(x.kind) === act && x.archive?.france !== false && (x.place || x.lat != null));
        if (m.length) return m.map(x => ({place: String(x.place || ''), dep: x.archive?.code || '', lat: x.lat == null ? null : Number(x.lat), lon: x.lon == null ? null : Number(x.lon), from: Number(x.from) || 0, to: Number(x.to) || 0}));
        const d = await A().api('person', {id: pid}), p = d.person || {}, by = new Map(), y = k => Number(p[k]) || 0, b = y('birth_year') || y('bapt_year'), z = y('death_year') || y('buri_year');
        let from = b || (z ? z - 90 : 0), to = z || (b ? b + 90 : 0);
        if (b && act === 'children') { from = b + 15; to = Math.min(to, b + 65); } else if (b && act === 'foundling') to = Math.min(to, b + 21); else if (b && act === 'school') { from = b + 4; to = Math.min(to, b + 25); }
        for (const e of d.events || []) { if (!e.place_name || (e.country && !/^(france|fr)$/.test(M.fold(e.country)))) continue; const k = M.fold(e.place_name + ' ' + (e.county || '')), o = by.get(k) || by.set(k, {n: 0, place: e.place_name, dep: depByName(e.county), lat: e.latitude == null ? null : Number(e.latitude), lon: e.longitude == null ? null : Number(e.longitude), from, to}).get(k); o.n++; }
        return [...by.values()].filter(x => resolve(x)).sort((a, b) => b.n - a.n).slice(0, 12);
    }
    async function add(ctx, x, state = 'todo') {
        let person = ctx.person, act = ctx.act; if (!person || !act) { const w = await askWho(ctx); if (!w) return null; ({person, act} = w); }
        const r = await post({op: 'add', person_id: person, act, ref: x.src === 'M' ? '' : x.ref, title: x.title, cote: x.cote, dates: x.dates, service: serviceOf(x), dep: x.dep, ins: x.ins, url: x.url || '', note: x.note || '', want_from: ctx.from || 0, want_to: ctx.to || 0, state});
        if (!BOOK.has(person)) await book(person); put(r.row); redraw(person);
        if (r.already) A().toast?.(T('Déjà dans ses pistes.')); else if (state === 'todo') A().undoToast?.(T('Ajouté aux pistes de {p}, pour : {acte}.', {p: nameOf(person), acte: actName(act).toLowerCase()}), {undo: async () => { await post({op: 'remove', ids: [r.row.id]}); drop(person, r.row.id); redraw(person); }});
        return r.row;
    }
    async function remove(row) {
        const r = await post({op: 'remove', ids: [row.id]}); drop(row.person_id, row.id); redraw(row.person_id);
        A().undoToast?.(T('Piste retirée.'), {undo: async () => { await post({op: 'restore', rows: r.rows}); await book(row.person_id, true); redraw(row.person_id); }});
    }
    async function setState(row, state) {
        if (row.state === state) return; const before = {...row};
        let r = (await post({op: 'state', id: row.id, state})).row, inq = null, off = null;
        if (r.neg_id) { off = await post({op: 'negative_undo', id: row.id}); r = {...r, neg_id: 0}; } // ce n'est plus « vu, rien » : l'enquête ne le dit plus
        put(r);
        if (state === 'none' && S().neg === 'auto' && canAsk()) { // une enquête ouverte ? on l'y note aussi
            try { const l = ((await get('cx_person_investigations', {person_id: row.person_id})).investigations || []).find(i => i.status === 'open'); if (l) { const n = await post({op: 'negative', id: row.id, investigation_id: l.id}); r = {...r, neg_id: n.neg_id}; inq = l; put(r); } } catch (_) {}
        }
        redraw(row.person_id);
        const msg = inq ? T('🚫 Vu, rien : gardé, et noté dans l’enquête « {t} ».', {t: inq.title}) : T({todo: '○ À voir : gardé dans ses pistes.', none: '🚫 Vu, rien : gardé, tu n’y reviendras pas pour rien.', found: '✓ Trouvé : bravo !'}[state]);
        A().undoToast?.(off?.kept ? `${msg} ${T('Dans l’enquête, la recherche reste : tu l’as complétée.')}` : msg, {undo: async () => {
            if (inq) await post({op: 'negative_undo', id: row.id});
            await post({op: 'state', id: row.id, state: before.state, seen_at: before.seen_at}); if (off?.investigation_id && !off.kept) await post({op: 'negative', id: row.id, investigation_id: off.investigation_id});
            await book(row.person_id, true); redraw(row.person_id); }});
    }
    /** 🚫 « vu, rien » dans « Recherches sans résultat » d'une enquête choisie (ou nouvelle) */
    async function negative(row) {
        const where = await ext.connexions.leadTarget(row.person_id, T('Recherches pour {p}', {p: nameOf(row.person_id)}), T('Dans quelle enquête ?')); if (where === null) return;
        let id = Number(where.investigation_id) || 0, made = 0;
        if (!id && !where.new_investigation) id = Number(((await get('cx_person_investigations', {person_id: row.person_id})).investigations || []).find(i => i.status === 'open')?.id) || 0;
        if (!id) { const r = await A().api('save_investigation', {}, {method: 'POST', body: {person_id: row.person_id, title: where.new_title || T('Recherches pour {p}', {p: nameOf(row.person_id)}), status: 'open'}}); id = made = Number((r?.result || r)?.id) || 0; }
        const n = await post({op: 'negative', id: row.id, investigation_id: id}); put({...row, neg_id: n.neg_id}); redraw(row.person_id);
        A().undoToast?.(T('🚫 Noté dans « Recherches sans résultat ».'), {undo: async () => { await post({op: 'negative_undo', id: row.id}); if (made) await A().api('delete_investigation', {}, {method: 'POST', body: {id: made}}); put({...row, neg_id: 0}); redraw(row.person_id); }});
    }
    /** 🕵️ une piste d'enquête : le registre, sa cote et pourquoi */
    async function inquiry(ctx, x) {
        let person = x.lead?.person_id || ctx.person, act = x.lead?.act || ctx.act; if (!person || !act) { const w = await askWho(ctx); if (!w) return; ({person, act} = w); }
        if (!BOOK.has(person)) await book(person);
        const title = [actName(act), nameOf(person), cote0(x.cote) || cut(x.title, 60)].filter(Boolean).join(' · ').slice(0, 200), where = await ext.connexions.leadTarget(person, T('Regarde là : {p}', {p: nameOf(person)})); if (where === null) return;
        const notes = [x.title, [x.cote, x.dates].filter(Boolean).join(' · '), serviceOf(x), (x.why || []).map(([c, v]) => T(WHY[c]?.[1] || '', v)).filter(Boolean).join(' · '), T('Proposé par « Regarde là », d’après la liste officielle des inventaires. À vérifier.')].filter(Boolean).join('\n');
        const r0 = await A().api('ou_chercher_piste', {}, {method: 'POST', body: {person_id: person, title, url: x.url || (x.src === 'M' ? '' : FA + encodeURIComponent(x.title.slice(0, 120))), notes, ...where}}), r = r0?.result || r0;
        A().undoToast?.(T('🕵️ « {w} » : piste ajoutée à l’enquête', {w: title}), {undo: async () => {
            const P = (a, body) => A().api(a, {}, {method: 'POST', body});
            if (r.link_id) await P('cx_write', {op: 'item_link_remove', ids: [r.link_id]}); if (r.item_id) await P('delete_investigation_item', {id: r.item_id}); if (r.created && r.investigation_id) await P('delete_investigation', {id: r.investigation_id}); }});
    }
    function noteForm(li, row) {
        const h = li.querySelector('[data-rla-here]'), shut = () => { h.innerHTML = ''; li.querySelector('[data-rla-b="more"]')?.focus({preventScroll: true}); };
        h.innerHTML = `<div class="rla-noteform"><label>${esc(T('Note'))}<textarea rows="3" maxlength="2000">${esc(row.note)}</textarea></label><div class="rla-bt"><button type="button" class="button small" data-rla-ok>${esc(T('Enregistrer'))}</button><button type="button" class="button small secondary" data-rla-x>${esc(T('Annuler'))}</button></div></div>`;
        const t = h.querySelector('textarea'); t.focus(); h.querySelector('[data-rla-x]').addEventListener('click', shut);
        h.querySelector('[data-rla-ok]').addEventListener('click', guard(async () => {
            const r = await post({op: 'edit', id: row.id, note: t.value}); put(r.row); redraw(row.person_id);
            A().undoToast?.(T('Note enregistrée.'), {undo: async () => { put((await post({op: 'edit', id: row.id, note: r.before.note || ''})).row); redraw(row.person_id); }}); }));
    }
    const copy = async (t, msg) => { const ok = await UI().colors?.copyText?.(t); A().toast?.(ok === false ? T('Le navigateur a refusé la copie.') : msg, ok === false ? 'error' : 'success'); };
    async function run(b) {
        const host = b.closest('.rla-host'), ctx = host?._rla; if (!ctx) return; const li = b.closest('.rla-lieu'), k = b.dataset.rlaB, x = li && ctx.rows?.get(li.dataset.rlaRef), lead = x?.lead;
        if (k === 'step') { ctx.step = Number(b.dataset.rlaV); ctx.draw(); (host.querySelector('.rla-more button') || host.querySelector('button'))?.focus({preventScroll: true}); return; }
        if (k === 'copyall') return copy(textOf([...ctx.rows.values()].map(y => y.lead).filter(Boolean), !!ctx.all), T('Les pistes sont copiées.'));
        if (k === 'visit') return visit([...ctx.rows.values()].map(y => y.lead).filter(Boolean), b);
        if (!x) return;
        if (k === 'add') return add(ctx, x);
        if (k === 'state') return setState(lead, b.dataset.rlaV);
        if (k === 'cycle') return setState(lead, STATES[(STATES.findIndex(z => z[0] === lead.state) + 1) % 3][0]);
        if (k === 'remove') return remove(lead);
        if (k === 'neg') return negative(lead);
        if (k === 'copy') return copy(cote0(x.cote), T('Cote copiée : {c}', {c: cote0(x.cote)}));
        if (k === 'read') {
            const h = li.querySelector('[data-rla-here]'), on = ctx.open.has(x.ref); b.setAttribute('aria-expanded', String(!on));
            if (on) { ctx.open.delete(x.ref); h.innerHTML = ''; return; }
            h.innerHTML = UI().spinner ? UI().spinner(T('Je lis la cote…'), {inline: true}) : ''; await counts(); const html = deco(cote0(x.cote), {dep: x.dep, ou: x.src === 'C' ? 'com' : x.src === 'D' ? 'dep' : '', all: x.cote, self: x.title});
            ctx.open.set(x.ref, html); (li.isConnected ? h : [...host.querySelectorAll('.rla-lieu')].find(y => y.dataset.rlaRef === x.ref)?.querySelector('[data-rla-here]') || h).innerHTML = html; return;
        }
        if (k === 'more') {
            const it = [];
            if (!lead) it.push({icon: '🚫', label: T('Vu, rien'), help: T('Tu l’as déjà lu : il n’y a rien'), run: guard(async () => { const r = await add(ctx, x); if (r) await setState(r, 'none'); })}, {icon: '✓', label: T('Trouvé'), run: guard(async () => { const r = await add(ctx, x); if (r) await setState(r, 'found'); })});
            if (S().inquiry && canAsk()) it.push({icon: '🕵️', label: T('En faire une piste d’enquête'), help: T('Tu choisis dans quelle enquête'), run: guard(() => inquiry(ctx, x))});
            if (lead) it.push({icon: '✎', label: T('Écrire une note'), run: () => noteForm([...host.querySelectorAll('.rla-lieu')].find(y => y.dataset.rlaRef === li.dataset.rlaRef) || li, lead)}, '-', {icon: '✕', label: T('Retirer de ses pistes'), danger: true, run: guard(() => remove(lead))});
            it.push('-', {icon: '⚙️', label: T('Régler « Regarde là »'), run: () => RL.openSettings()}); UI().menuAt?.(b, it, {title: cut(x.title, 60), id: 'rla-ligne'});
        }
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-rla-b]'); if (!b) return; e.preventDefault(); if (b.dataset.busy) return; b.dataset.busy = '1'; guard(run)(b).finally(() => { delete b.dataset.busy; }); });
    window.addEventListener('lcnda:regarde-la-settings', () => redraw(0));

    /* ═════════ ⓘ lire une cote ═════════ */
    const SURE = {regle: ['ok', '✓ règle commune'], liste: ['ok', '✓ dans la liste'], mot: ['ok', '✓ mot courant'], souvent: ['often', '≈ le plus souvent'], varie: ['no', '↔ change selon l’endroit'], piege: ['no', '⚠ attention'], doute: ['no', '? à vérifier']};
    /** un modèle ({variables}) traduit puis rempli ; {t} est lui-même un texte à traduire */
    const say = (t, v = {}) => esc(T(t)).replace(/\{(\w+)\}/g, (m, k) => esc(k === 't' ? T(v.t) : v[k] ?? ''));
    /** les petits numéros des sources ; dans le tuto, ils y mènent */
    const marks = (l, link) => (l?.length ? `<sup class="rla-sup">${l.map(n => (link ? `<button type="button" data-rla-src="${n}" title="${esc(T(C.SOURCES[n][0]))}" aria-label="${esc(T('Source {n}', {n}))}">${n}</button>` : `<span title="${esc(T(C.SOURCES[n][0]))}">${n}</span>`)).join(' ')}</sup>` : '');
    const srcLine = n => { const s = C.SOURCES[n]; return `<li data-rla-num="${n}"><b>${n}</b><span>${s[3] ? UI().extLink(s[3], T(s[0])) : `<b>${esc(T(s[0]))}</b>`}<small>${esc([s[1], s[2]].filter(Boolean).map(z => T(z)).join(' · '))}</small>${s[4] ? `<small>${esc(T(s[4]))}</small>` : ''}</span></li>`; };
    function deco(txt, o = {}) {
        const r = C.decode(txt, {ou: o.ou || '', dep: o.dep || '', compte}), all = [...r.parts, ...r.fin], dep = r.dep || o.dep, h = X && r.ou === 'dep' && dep ? X.holder(r.cote || txt, dep).slice(0, 1) : [], src = [...new Set(all.flatMap(p => p.src || []))].sort((a, b) => a - b), L = parts(o.all);
        if (!all.length) return `<p class="rla-hint">${esc(T('Tape une cote, par exemple « 3 E 12 ».'))}</p>`;
        const mine = S().tuto?.moi?.[`${dep || ''}|${r.key || ''}`];
        return `${mine ? `<p class="rla-mine"><b>${esc(T('Ta note :'))}</b> <span data-i18n-off>${esc(mine)}</span></p>` : ''}<div class="rla-deco">${all.map(p => (p.s ? `<div><kbd data-i18n-off>${esc(p.s)}</kbd><span>${say(p.t, p.v)}${marks(p.src, o.tuto)}<br><i class="is-${SURE[p.sur][0]}">${esc(T(SURE[p.sur][1]))}</i></span></div>` : `<div class="is-alone">${say(p.t, p.v)}</div>`)).join('')}
            ${h.length && h[0].title !== o.self ? `<div class="is-alone">📚 ${esc(T('Dans la liste de ce département : {t} · {c} · {d}', {t: h[0].title, c: h[0].cote, d: h[0].dates || T('sans dates')}))}</div>` : ''}${L.length > 1 ? `<div class="is-alone">${esc(T('Toutes les cotes de cet inventaire : {l}', {l: L.join(' ; ')}))}</div>` : ''}</div>
            ${o.tuto || !src.length ? '' : `<details class="rla-adv rla-from"><summary>${esc(T('D’où ça vient'))}</summary><ul class="rla-src">${src.map(srcLine).join('')}</ul><p><button type="button" class="button small secondary" data-rla-tuto>🧭 ${esc(T('Toutes les lettres, pas à pas'))}</button></p></details>`}`;
    }
    const OU = [['', 'Je ne sais pas'], ['dep', 'Archives départementales'], ['com', 'Archives d’une commune'], ['hop', 'Archives d’un hôpital'], ['an', 'Archives nationales']];
    const depOptions = (v, any) => `<option value="">${esc(T(any))}</option>${Object.keys(DEPS()).sort((a, b) => a.localeCompare(b, 'fr', {numeric: true})).filter(d => any !== 'Tous les départements' || !GONE.includes(d)).map(d => `<option value="${d}"${d === v ? ' selected' : ''} data-i18n-off>${d} ${esc(X.depName(d))}</option>`).join('')}`;
    async function lire(cote = '', o = {}) {
        if (!ext.openDialog) return null; const st = {q: cote, ou: o.ou || (o.src === 'C' ? 'com' : o.src === 'D' ? 'dep' : ''), dep: o.dep || ''};
        const d = ext.openDialog({eyebrow: caps('🏛 Archives'), title: T('ⓘ Lire une cote'), submitLabel: T('Fermer'), onSubmit: () => true, body: `<div class="rla-lire">${UI().spinner ? UI().spinner(T('Lecture de la liste…')) : ''}</div>`}), box = d.querySelector('.rla-lire');
        try { await counts(); } catch (e) { box.innerHTML = listFails(e); return d; }
        box.innerHTML = `<div class="form-grid"><label class="span-2">${esc(T('La cote'))}<input type="text" name="q" maxlength="200" autocomplete="off" placeholder="3 E 12, 4 Q 2/114, GG 5…" value="${esc(st.q)}" data-i18n-off></label>
            <label>${esc(T('Elle vient de'))}<select name="ou">${OU.map(([k, l]) => `<option value="${k}"${k === st.ou ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label><label>${esc(T('Département'))}<select name="dep">${depOptions(st.dep, 'Je ne sais pas')}</select></label></div><div data-rla-out aria-live="polite"></div>`;
        const out = box.querySelector('[data-rla-out]'), draw = () => { out.innerHTML = deco(box.querySelector('[name=q]').value.slice(0, 200), {ou: box.querySelector('[name=ou]').value, dep: box.querySelector('[name=dep]').value}); };
        box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); }); // elle ne ferme pas la fenêtre
        box.addEventListener('input', draw); draw(); box.querySelector('[name=q]').focus(); return d;
    }

    /* ═════════ 📚 chercher dans toute la liste ═════════ */
    const last = {q: '', dep: '', from: '', to: '', k: [], w: 0}; // la dernière recherche, le temps de la séance
    const sourceLine = () => `<p class="muted rla-source">${esc(T('Listes officielles, d’après FranceArchives, Licence Ouverte 2.0 (version du 27 août 2025 pour les départements) :'))} ${LISTS.map(([l, u]) => UI().extLink(u, T(l))).join(' · ')}</p>`;
    const LIMITS = 'La liste couvre 87 départements sur 101, certains très peu. Et elle dit où chercher, pas que ton ancêtre y est.';
    function coverHtml() {
        const c = X.coverage().sort((a, b) => b.n - a.n), mx = c[0].n;
        return `<p>${esc(T(LIMITS))}</p><p>${esc(T('Absents : Ariège, Aveyron, Loir-et-Cher, Lot, Manche, Oise, Orne, Pyrénées-Atlantiques, Sarthe, Tarn-et-Garonne, les deux Corse, Martinique et Guyane. L’app donne alors la série habituelle et le lien.'))}</p><p>${esc(T('Pourquoi absents ? La liste officielle ne contient que les inventaires que les services d’archives départementales ont fournis à FranceArchives (version du 27 août 2025), et elle n’en a aucun pour eux. Leurs archives ont quand même leur propre site.'))}</p><p>${esc(T('Essai sur 1 500 communes et années au hasard : elle trouve au moins une ligne environ 6 fois sur 10, et 4 fois sur 10 pour les recensements.'))}</p>
            <div class="rla-cou" tabindex="0" role="region" aria-label="${esc(T('Nombre d’inventaires par département'))}"><table><thead><tr><th scope="col">${esc(T('Département'))}</th><th scope="col">${esc(T('Inventaires', {ctx: 'finding-aids'}))}</th><th scope="col"><span class="rla-sr">${esc(T('Barre'))}</span></th></tr></thead><tbody data-i18n-off>${c.map(x => `<tr><td>${x.dep} ${esc(x.name)}</td><td>${fmt(x.n)}</td><td><s style="width:${Math.max(1, x.n / mx * 100).toFixed(1)}%"></s></td></tr>`).join('')}</tbody></table></div>`;
    }
    /** où il a vécu, d'après ce qui lui manque : le département et la commune, pour ne pas partir de rien */
    async function startOf(pid) {
        const l = (await RL.missing(pid).catch(() => [])).filter(x => x.archive?.france !== false), it = l.find(x => x.place && (x.archive?.code || x.lat != null)); if (!it) return {act: RL.actOf(l[0]?.kind) || ''};
        const P = resolve({place: it.place, dep: it.archive?.code || '', lat: it.lat, lon: it.lon}), t = P?.ins ? X.at(P.ins) : null, dep = P?.dep || it.archive?.code || '', q = t && X.search({q: t.name, dep, limit: 1}).total ? t.name : '';
        return {act: RL.actOf(it.kind), dep: X.deps.includes(dep) ? dep : '', q, from: 0, to: 0};
    }
    /** l'écran de recherche, dans la fenêtre ou dans Listes ; o = {person, act, q, dep, ins, from, to} */
    async function renderSearch(host, o = {}) {
        host.classList.add('rla-host', 'rla-search'); host.innerHTML = UI().spinner ? UI().spinner(T('Lecture de la liste…')) : '';
        try { await load(); } catch (e) { host.innerHTML = listFails(e); return; }
        const g = {...last, person: Number(o.person) || 0, act: RL.known(o.act) ? o.act : '', ins: X.at(o.ins)?.ins || '', page: 1};
        let quiet = false;
        if (g.person) { const b = await book(g.person).catch(() => null); if (!b || b.quiet) { quiet = true; g.person = 0; } }
        for (const k of ['q', 'dep', 'from', 'to']) if (o[k] !== undefined) g[k] = String(o[k] || ''); if (o.k) g.k = [].concat(o.k); if (o.w !== undefined) g.w = o.w ? 1 : 0;
        if (g.person && o.q === undefined && o.dep === undefined && !g.ins) { const s = await startOf(g.person); Object.assign(g, {q: s.q || '', dep: s.dep || '', from: o.from ? g.from : '', to: o.to ? g.to : '', k: o.k ? g.k : []}); g.act = g.act || s.act; }
        if (g.ins) g.dep = X.at(g.ins).dep; if (g.dep && !X.deps.includes(g.dep)) g.dep = '';
        if (!host.isConnected) return;
        const st = host._rla = {person: g.person, act: g.act || 'birth', from: 0, to: 0, open: new Map(), rows: new Map(), draw: () => draw()};
        host.innerHTML = `${quiet ? UI().notice('info', esc(T('Peut-être encore en vie : l’app ne montre rien pour cette personne, et ne garde aucune piste.'))) : ''}
            ${RO() ? '' : `<div class="rla-for" data-rla-for></div><details class="rla-adv rla-there" data-rla-there hidden><summary>📚 <span></span></summary><div></div></details>`}
            <div class="rla-f rla-crit"><label class="rla-w">${esc(T('Un mot, une commune, une cote'))}<input type="search" data-rla-g="q" maxlength="200" autocomplete="off" placeholder="${esc(T('notaire Langres, 3 Q, hospice…'))}"></label><label>${esc(T('Département'))}<select data-rla-g="dep">${depOptions(g.dep, 'Tous les départements')}</select></label>
                <label>${esc(T('Années, de'))}<input type="number" min="0" max="2100" inputmode="numeric" data-rla-g="from"></label><label>${esc(T('à'))}<input type="number" min="0" max="2100" inputmode="numeric" data-rla-g="to"></label></div>
            <p class="rla-chip" data-rla-ins hidden></p>
            <details class="rla-adv" data-rla-kinds><summary>${esc(T('Choisir les sortes de papiers'))} <small></small></summary><div class="rla-puces">${Object.entries(M.KINDS).map(([k, v]) => `<label title="${esc(T(v[1]))}"><input type="checkbox" data-rla-k="${k}"${g.k.includes(k) ? ' checked' : ''}> ${v[0]} ${esc(T(v[2]))}</label>`).join('')}</div>
                <label class="ui-toggle"><input type="checkbox" data-rla-g="w"${g.w ? ' checked' : ''}><i></i><span>${esc(T('Montrer aussi les papiers d’après 1940 (série W)'))}</span></label></details>
            <p class="rla-tot"><b data-rla-tot role="status"></b> <button type="button" class="link-button" data-rla-clear hidden>${esc(T('Tout effacer'))}</button></p><ul class="rla-li rla-res" data-rla-res></ul><p data-rla-suite></p>
            ${RO() ? '' : `<details class="rla-adv" data-rla-mine><summary>${esc(T('Un inventaire que la liste n’a pas ?'))}</summary><div class="rla-f"><label class="rla-w">${esc(T('Titre'))}<input name="title" maxlength="400" placeholder="${esc(T('Registre des baptêmes, exemplaire de la paroisse'))}"></label><label>${esc(T('Cote'))}<input name="cote" maxlength="300"></label><label>${esc(T('Années'))}<input name="dates" maxlength="120" placeholder="1792-1802"></label>
                <label>${esc(T('Où il est gardé'))}<input name="service" maxlength="200" placeholder="${esc(T('Mairie, paroisse, archives…'))}"></label><label>${esc(T('Son lien, s’il y en a un'))}<input name="url" type="url" maxlength="1000" placeholder="https://…" inputmode="url"></label><p class="rla-w"><button type="button" class="button" data-rla-addmine>＋ ${esc(T('Ajouter le mien'))}</button></p></div></details>`}
            <details class="rla-adv" data-rla-cover><summary>${esc(T('Ce que la liste couvre, département par département'))}</summary><div></div></details>${sourceLine()}`;
        const q = s => host.querySelector(s), G = k => q(`[data-rla-g="${k}"]`);
        ['q', 'from', 'to'].forEach(k => { G(k).value = g[k] || ''; });
        const whoBar = () => { const h = q('[data-rla-for]'); if (!h) return; st.person = g.person;
            h.innerHTML = `<span class="rla-lab">${esc(T('L’ajouter pour'))}</span><button type="button" class="button small secondary" data-rla-who>👤 <span data-i18n-off>${esc(g.person ? nameOf(g.person) : T('Choisir un ancêtre…'))}</span></button>${g.person ? `<button type="button" class="icon-button small" data-rla-who0 aria-label="${esc(T('Ne plus choisir d’ancêtre'))}">✕</button>` : ''}${actSelect(`data-rla-act aria-label="${esc(T('Pour quel acte ?'))}"`, st.act)}${kindsOf(st.act).length ? `<button type="button" class="button small secondary" data-rla-only aria-pressed="false" title="${esc(kindsOf(st.act).map(k => T(M.KINDS[k][1])).join(' · '))}">🔍 ${esc(T('Ces papiers seulement'))}</button>` : ''}`; there(); };
        /* les papiers qui parlent de ce sujet, et 📚 où regarder pour lui, d'après la fiche de cet ancêtre */
        const kindsOf = a => (M.NEEDS[a] || []).filter(x => !x[2]).map(x => x[0]), sameKinds = () => { const k = kindsOf(st.act); return k.length > 0 && k.length === g.k.length && k.every(x => g.k.includes(x)); };
        async function there(show) {
            const box = q('[data-rla-there]'); if (!box) return; box.hidden = !(g.person && USUAL[st.act]); if (box.hidden) return; if (show) box.open = true;
            box.querySelector('summary span').textContent = T('Regarde là pour : {acte}', {acte: actName(st.act).toLowerCase()}); if (!box.open) return;
            const el = box.lastElementChild, key = g.person + '|' + st.act; if (el.dataset.for === key) return; el.dataset.for = key; el.innerHTML = UI().spinner ? UI().spinner(T('Lecture de la fiche…'), {inline: true}) : '';
            const L = await lifeOf(g.person, st.act).catch(() => []), it = i => ({...L[i], person: g.person, act: st.act}); if (el.dataset.for !== key || !el.isConnected) return;
            if (!L.length) { el.innerHTML = `<p class="muted">${esc(T('Sa fiche n’a pas encore de commune française : ajoute un lieu de naissance, de mariage ou de décès.'))}</p>`; return; }
            const say = x => [x.place, x.from && x.to && x.from !== x.to ? `${x.from}-${x.to}` : x.from || x.to || ''].filter(Boolean).join(' · ');
            el.innerHTML = `<p class="rla-ou"><span>${esc(T('D’après sa fiche :'))}</span> ${L.length > 1 ? `<select data-rla-ou aria-label="${esc(T('Lieu'))}" data-i18n-off>${L.map((x, i) => `<option value="${i}">${esc(say(x))}</option>`).join('')}</select>` : `<b data-i18n-off>${esc(say(L[0]))}</b>`}</p><div></div>`;
            const put = i => { const h = document.createElement('div'); el.lastElementChild.replaceWith(h); return fill(h, it(i)); };
            el.querySelector('select')?.addEventListener('change', e => { e.stopPropagation(); put(Number(e.target.value)); }); await put(0);
        }
        const params = () => ({q: g.q, dep: g.dep, ins: g.ins, k: g.k, from: Number(g.from) || 0, to: Number(g.to) || 0, w: g.w ? undefined : false});
        function draw() {
            skin(host); Object.assign(last, {q: g.q, dep: g.dep, from: g.from, to: g.to, k: g.k, w: g.w}); st.from = Number(g.from) || 0; st.to = Number(g.to) || 0; // les années tapées sont celles qu'il cherche : gardées avec la piste
            const r = X.search({...params(), limit: g.page * 10}), of = new Map((BOOK.get(g.person)?.rows || []).filter(x => x.act === st.act && x.ref).map(x => [x.ref, x]));
            const L = r.rows.map(norm).map(x => (of.has(x.ref) ? {...x, lead: of.get(x.ref)} : x)); st.rows = new Map(L.map(x => [x.ref, x]));
            const only = q('[data-rla-only]'); if (only) { only.setAttribute('aria-pressed', String(sameKinds())); only.classList.toggle('is-active', sameKinds()); }
            const any = !!(g.q || g.dep || g.ins || g.from || g.to || g.k.length); q('[data-rla-tot]').textContent = plural(r.total, 'inventaire', 'inventaires') + (any || g.w ? '' : ' ' + T('(sans les papiers d’après 1940)')); q('[data-rla-clear]').hidden = !(any || g.w);
            q('[data-rla-res]').innerHTML = L.map(x => lineHtml(x, {anyone: !g.person, open: st.open.has(x.ref), here: st.open.get(x.ref) || ''})).join('') || `<li class="rla-lieu is-empty"><b>${esc(T('Rien avec ces mots'))}</b><p>${esc(T('Essaie un seul mot : « notaire », « hospice », une commune, ou une cote comme « 3 Q ».'))}</p></li>`;
            q('[data-rla-suite]').innerHTML = r.total > L.length ? `<button type="button" class="button secondary" data-rla-next>＋ ${esc(T('Voir la suite'))}</button>` : '';
            q('[data-rla-kinds] summary small').textContent = g.k.length ? `(${g.k.length})` : '';
            const c = q('[data-rla-ins]'), t = g.ins && X.at(g.ins); c.hidden = !t; c.innerHTML = t ? `<span>📍 <span data-i18n-off>${esc(t.name)}</span></span><button type="button" class="link-button" data-rla-ins0>${esc(T('Chercher partout'))}</button>` : '';
        }
        const tick = () => host.querySelectorAll('[data-rla-k]').forEach(c => { c.checked = g.k.includes(c.dataset.rlaK); });
        let tm = 0; const later = ms => { clearTimeout(tm); tm = setTimeout(() => { if (host.isConnected) draw(); }, ms); };
        host.oninput = e => {
            const t = e.target, k = t.dataset.rlaG;
            if (t.dataset.rlaK) { g.k = t.checked ? [...g.k, t.dataset.rlaK] : g.k.filter(x => x !== t.dataset.rlaK); g.page = 1; return later(0); }
            if (t.matches('[data-rla-act]')) { if (t.value === '+') return; const only = sameKinds(); st.act = t.value; if (only) { g.k = kindsOf(st.act); g.page = 1; tick(); } whoBar(); there(true); draw(); return q('[data-rla-act]')?.focus({preventScroll: true}); }
            if (!k) return; g[k] = k === 'w' ? (t.checked ? 1 : 0) : t.value.slice(0, 200); if (k === 'dep') g.ins = ''; g.page = 1; later(k === 'q' ? 170 : k === 'dep' || k === 'w' ? 0 : 250);
        };
        const choose = guard(async () => { const P = window.LCNDA_PICKER || A().picker; if (!P?.openPicker) return; const it = await P.openPicker({kind: 'person', title: T('Pour quel ancêtre ?'), allowCreate: false}); if (!it || !(Number(it.id) > 0)) return;
            const b = await book(Number(it.id)); if (!b || b.quiet) { A().toast?.(T('Cette personne est peut-être encore en vie : rien n’est gardé pour elle.'), 'error'); return; } g.person = Number(it.id); whoBar(); draw(); });
        host.onclick = e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-rla-only]')) { g.k = sameKinds() ? [] : kindsOf(st.act); g.page = 1; tick(); draw(); }
            else if (b.matches('[data-rla-next]')) { const n = st.rows.size; g.page++; draw(); host.querySelectorAll('[data-rla-res] > .rla-lieu')[n]?.querySelector('button')?.focus({preventScroll: true}); }
            else if (b.matches('[data-rla-who]')) choose(); else if (b.matches('[data-rla-who0]')) { g.person = 0; whoBar(); draw(); q('[data-rla-who]')?.focus(); }
            else if (b.matches('[data-rla-ins0]')) { g.ins = ''; draw(); G('q').focus(); }
            else if (b.matches('[data-rla-clear]')) { Object.assign(g, {q: '', dep: '', ins: '', from: '', to: '', k: [], w: 0, page: 1}); ['q', 'dep', 'from', 'to'].forEach(k => { G(k).value = ''; }); G('w').checked = false; host.querySelectorAll('[data-rla-k]').forEach(c => { c.checked = false; }); draw(); G('q').focus(); }
        };
        q('[data-rla-there]')?.addEventListener('toggle', () => there());
        q('[data-rla-cover]').addEventListener('toggle', e => { const z = e.currentTarget.querySelector('div'); if (e.currentTarget.open && !z.firstChild) z.innerHTML = coverHtml(); });
        const mine = q('[data-rla-mine]'), field = n => mine.querySelector(`[name="${n}"]`), FIELDS = ['title', 'cote', 'dates', 'service', 'url'];
        const addMine = guard(async () => {
            const v = Object.fromEntries(FIELDS.map(n => [n, field(n).value.trim()])); if (!v.title) { field('title').focus(); A().toast?.(T('Écris au moins son titre.'), 'error'); return; }
            if (v.url && !/^https?:\/\/\S+$/i.test(v.url)) { field('url').focus(); A().toast?.(T('Adresse Internet invalide : elle commence par https://'), 'error'); return; }
            const r = await add({person: g.person, act: g.person ? st.act : ''}, {src: 'M', ...v, dep: '', ins: ''}); if (r) { FIELDS.forEach(n => { field(n).value = ''; }); field('title').focus(); }
        });
        q('[data-rla-addmine]')?.addEventListener('click', addMine);
        // « Entrée » cherche ou ajoute ; elle ne ferme pas la fenêtre
        host.onkeydown = e => { if (e.key !== 'Enter' || !e.target.matches('input:not([type=checkbox]):not([type=radio])')) return; e.preventDefault(); if (mine?.contains(e.target)) addMine(); else { g.page = 1; later(0); } };
        whoBar(); draw(); counts().catch(() => {});
    }
    function open(o = {}) {
        if (!ext.openDialog) return null;
        const d = ext.openDialog({eyebrow: caps('🏛 Archives'), title: T('📚 Chercher dans les inventaires'), wide: true, submitLabel: T('Fermer'), onSubmit: () => true, body: `<p class="muted">${esc(T('59 449 inventaires de départements et de communes, avec leur cote. Ce que tu trouves s’ajoute à ce qui manque à un ancêtre.'))}</p><div data-rla-win></div>`});
        d.classList.add('rla-dialog'); renderSearch(d.querySelector('[data-rla-win]'), o).then(() => { if (matchMedia('(min-width: 700px)').matches) d.querySelector('[data-rla-g="q"]')?.focus(); }); return d;
    }

    /* ═════════ 📋 Listes → 📚 Registres à consulter ═════════ */
    const PARTS = [['chercher', '🔍', 'Chercher'], ['pistes', '🧭', 'Les pistes'], ['liste', '🗺', 'Ce que la liste couvre']];
    let tab = '';
    async function page(pg, o = {}) {
        if (o.part) tab = o.part; const cur = PARTS.find(p => p[0] === tab) || PARTS[0]; tab = cur[0];
        pg.innerHTML = `${UI().pageHeader({title: `📚 ${T('Registres à consulter')}`, help: esc(T('La liste officielle des inventaires d’archives : quel registre ouvrir, et sa cote. Elle dit où chercher, pas que ton ancêtre y est.')), actions: [`<button type="button" class="button secondary" data-rla-tuto>🧭 ${esc(T('Pas à pas'))}</button>`, `<button type="button" class="button secondary" data-rla-set>⚙️ ${esc(T('Régler'))}</button>`]})}
            <div class="rla-tabs" role="tablist" aria-label="${esc(T('Registres à consulter'))}">${PARTS.map(p => `<button type="button" role="tab" class="button${p[0] === tab ? '' : ' secondary'}" aria-selected="${p[0] === tab}" data-rla-part="${p[0]}">${p[1]} ${esc(T(p[2]))}</button>`).join('')}</div><div data-rla-body></div>`;
        pg.querySelectorAll('[data-rla-part]').forEach(b => b.addEventListener('click', () => { if (b.dataset.rlaPart !== tab) page(pg, {part: b.dataset.rlaPart}).then(() => pg.querySelector(`[data-rla-part="${tab}"]`)?.focus()); }));
        const body = pg.querySelector('[data-rla-body]');
        if (tab === 'pistes') return allLeads(body);
        if (tab === 'liste') { body.innerHTML = UI().spinner ? UI().spinner(T('Lecture de la liste…')) : ''; try { await load(); body.innerHTML = `<section class="maintenance-panel full-width rla-all">${coverHtml()}${sourceLine()}</section>`; } catch (e) { body.innerHTML = listFails(e); } return; }
        const sec = document.createElement('section'); sec.className = 'maintenance-panel full-width'; body.appendChild(sec); return renderSearch(sec, {});
    }
    /** toutes les pistes, de tous les ancêtres */
    async function allLeads(host) {
        host.classList.add('rla-host'); host.innerHTML = UI().spinner ? UI().spinner(T('Chargement…')) : '';
        let d; try { [d] = await Promise.all([get('rla_list', {all: 1}), load().catch(() => null)]); } catch (e) { host.innerHTML = UI().notice('error', esc(e.message)); return; }
        const at = Date.now(), who = new Map((d.people || []).map(p => [Number(p.id), p])); who.forEach((p, id) => BOOK.set(id, {at, rows: [], quiet: false, who: p})); (d.rows || []).forEach(r => BOOK.get(r.person_id)?.rows.push(r));
        const g = {state: '', q: ''}, all = () => [...who.keys()].flatMap(id => BOOK.get(id)?.rows || []);
        const st = host._rla = {all: true, person: 0, act: '', open: new Map(), rows: new Map(), draw: () => draw()};
        function draw() {
            skin(host); const rows = all(), n = Object.fromEntries(STATES.map(z => [z[0], rows.filter(r => r.state === z[0]).length])), by = S().group;
            if (!rows.length) { host.innerHTML = `<section class="maintenance-panel full-width">${A().empty ? A().empty(T('Aucune piste pour l’instant')) : ''}<p>${esc(T('Dans « 🔍 Que manque-t-il ? » ou sur la fiche d’un ancêtre, touche « ＋ À ses pistes » sous un registre : il arrive ici, rangé par service d’archives.'))}</p></section>`; return; }
            const f = M.fold(g.q), vis = rows.filter(r => (!g.state || r.state === g.state) && (!f || M.fold([nameOf(r.person_id), r.title, r.cote, serviceName(r), r.note, actName(r.act)].join(' ')).includes(f))), keyOf = r => (by === 'person' ? nameOf(r.person_id) : by === 'act' ? actName(r.act) : serviceName(r)), G = new Map();
            vis.forEach(r => { const k = keyOf(r); if (!G.has(k)) G.set(k, []); G.get(k).push(r); }); st.rows = new Map();
            const had = document.activeElement?.matches?.('[data-rla-lq]') ? document.activeElement.selectionStart : null;
            host.innerHTML = `<section class="maintenance-panel full-width"><div class="rla-bar">${UI().segmented({label: T('Montrer'), cls: 'rla-fs', items: [['', T('Toutes'), rows.length], ...STATES.map(z => [z[0], `${z[1]} ${T(z[2])}`, n[z[0]]])].map(([k, l, c]) => ({on: g.state === k, attrs: `data-rla-fst="${k}"`, html: `${esc(l)} <small>${c}</small>`}))})}
                <label>${esc(T('Ranger par'))}<select data-rla-by>${[['service', 'Service d’archives'], ['person', 'Ancêtre'], ['act', 'Acte cherché']].map(([k, l]) => `<option value="${k}"${k === by ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label><label>${esc(T('Filtrer'))}<input type="search" data-rla-lq value="${esc(g.q)}" placeholder="${esc(T('Un nom, un titre, une cote'))}"></label></div>
                ${[...G].sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([k, l], i) => `<section class="rla-group" data-rla-id="${i}"><header><h3 data-i18n-off>${by === 'service' ? '🏛 ' : ''}${esc(k)} <small>${esc(plural(l.length, 'registre', 'registres'))}</small></h3><div class="rla-bt"><button type="button" class="button small secondary" data-rla-gc="${i}">⧉ ${esc(T('Copier'))}</button>${!RO() && ext.visitPrepare && l.some(r => r.state === 'todo') ? `<button type="button" class="button small secondary" data-rla-gv="${i}">🗄 ${esc(T('Préparer une visite'))}</button>` : ''}</div></header>
                    <ul class="rla-li">${l.sort((a, b) => a.cote.localeCompare(b.cote, 'fr', {numeric: true})).map(r => { const x = {...ofLead(r), ref: String(r.id)}; st.rows.set(x.ref, x); return lineHtml(x, {go: true, open: st.open.has(x.ref), here: st.open.get(x.ref) || '', head: `<span class="rla-who"><button type="button" class="table-link" data-h-person="${Number(r.person_id)}" data-i18n-off>${esc(nameOf(r.person_id))}</button> <span>${RL.LABEL[r.act]?.[0]} ${esc(actName(r.act))}${yearsOf(r) ? ` · ${esc(yearsOf(r))}` : ''}</span></span>`}); }).join('')}</ul></section>`).join('') || (A().empty ? A().empty(T('Aucune piste avec ces filtres')) : '')}</section>`;
            const lists = [...G].sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(x => x[1]); host._lists = lists;
            if (had != null) { const i = host.querySelector('[data-rla-lq]'); i.focus(); i.setSelectionRange(had, had); }
        }
        host.oninput = e => { if (e.target.matches('[data-rla-lq]')) { g.q = e.target.value; clearTimeout(host._tm); host._tm = setTimeout(draw, 160); } if (e.target.matches('[data-rla-by]')) { RL.save({group: e.target.value}); host.querySelector('[data-rla-by]')?.focus(); } };
        host.onclick = e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.rlaFst !== undefined) { g.state = b.dataset.rlaFst; draw(); host.querySelector(`[data-rla-fst="${g.state}"]`)?.focus(); }
            else if (b.dataset.rlaGc !== undefined) copy(textOf(host._lists[Number(b.dataset.rlaGc)], true), T('Les pistes sont copiées.'));
            else if (b.dataset.rlaGv !== undefined) visit(host._lists[Number(b.dataset.rlaGv)], b); };
        draw();
    }

    /* ═════════ la fiche d'un lieu ═════════ */
    async function place(host, pl, ctx = {}) {
        if (pl.country && !/^(france|fr|fra)$/i.test(String(pl.country).trim())) return false;
        try { await load(); } catch (e) { return false; }
        const ins = String(pl.insee || pl.admin4_code || '').trim(), dep = (/^(\d{2,3}|2[AB])$/i.test(pl.admin2_code || '') ? String(pl.admin2_code).toUpperCase() : '') || depByName(pl.county) || depByName(String(pl.name || '').split(',').slice(1).map(s => s.trim()).find(s => depByName(s)) || '') || (/\((\d{2,3}|2[ABab])\)/.exec(pl.name || '')?.[1] || '').toUpperCase();
        const P = resolve({place: pl.name, dep, lat: pl.latitude ?? pl.lat ?? null, lon: pl.longitude ?? pl.lon ?? null, insee: /^\d[\dAB]\d{3}$/.test(ins) ? ins : ''}), t = P?.ins && X.at(P.ins); if (!t) return false;
        const s = S(), W = s.w ? undefined : false, rank = Object.keys(M.KINDS), of = i => X.search({ins: i, dep: X.at(i).dep, w: W, limit: 3000}), r = of(t.ins), seat = t.seat && t.seat !== t.ins ? of(t.seat).total : 0; if (!r.total && !seat) return false;
        const g = {k: '', n: 4}, rows = r.rows.map(norm).sort((a, b) => rank.indexOf(a.k) - rank.indexOf(b.k) || (a.from || 9999) - (b.from || 9999)), kinds = [...new Set(rows.map(x => x.k))], box = document.createElement('div'); host.innerHTML = ''; host.appendChild(box); box.className = 'rla-host rla-place'; ctx.count?.(r.total || '');
        const st = box._rla = {person: 0, act: '', open: new Map(), rows: new Map(), draw: () => draw()};
        function draw() {
            skin(box); const l = rows.filter(x => !g.k || x.k === g.k), v = l.slice(0, g.n); st.rows = new Map(v.map(x => [x.ref, x]));
            box.innerHTML = `<p>${esc(r.total ? T('{n} dans la liste officielle pour {lieu}.', {n: plural(r.total, 'inventaire', 'inventaires'), lieu: t.name}) : T('Aucun inventaire dans la liste officielle pour {lieu}.', {lieu: t.name}))}${seat ? ' ' + esc(T('Son canton d’avant 2015 : {c}, où l’on trouve souvent ses notaires et l’enregistrement.', {c: t.seatName})) : ''}</p>
                ${kinds.length > 1 ? `<div class="rla-puces">${[['', '📚', T('Tout'), rows.length], ...kinds.map(k => [k, M.KINDS[k][0], T(M.KINDS[k][2]), rows.filter(x => x.k === k).length])].map(([k, i, n, c]) => `<button type="button" class="button small${g.k === k ? '' : ' secondary'}" aria-pressed="${g.k === k}" data-rla-pk="${k}">${i} ${esc(n)} <small>${c}</small></button>`).join('')}</div>` : ''}
                ${v.length ? `<ul class="rla-li">${v.map(x => lineHtml(x, {anyone: true, open: st.open.has(x.ref), here: st.open.get(x.ref) || ''})).join('')}</ul>` : ''}
                <div class="rla-bt rla-foot">${l.length > v.length ? `<button type="button" class="button small secondary" data-rla-pn>＋ ${esc(T('Voir la suite'))} (${l.length - v.length})</button>` : ''}<button type="button" class="button small secondary" data-rla-po="${t.ins}">🔍 ${esc(T('Chercher dans toute la liste'))}</button>${seat ? `<button type="button" class="button small secondary" data-rla-po="${t.seat}">📍 ${esc(T('Voir son canton : {c}', {c: t.seatName}))} <small>${seat}</small></button>` : ''}</div>`;
        }
        box.onclick = e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.rlaPk !== undefined) { g.k = b.dataset.rlaPk; g.n = 4; draw(); box.querySelector(`[data-rla-pk="${g.k}"]`)?.focus(); } else if (b.dataset.rlaPn !== undefined) { const n = st.rows.size; g.n += 10; draw(); box.querySelectorAll('.rla-lieu')[n]?.querySelector('button')?.focus({preventScroll: true}); } else if (b.dataset.rlaPo) open({ins: b.dataset.rlaPo, q: ''}); };
        draw(); return true;
    }

    /** ranger une liste (↑ ↓, ou la poignée ⠿ de l'app qui les presse) : la ligne bouge sur place, sans rien redessiner ; sinon la poignée s'arrête à la première marche */
    function moveLi(b, up) {
        const li = b.closest('li'), o = up ? li?.previousElementSibling : li?.nextElementSibling; if (!o) return false; if (up) o.before(li); else o.after(li);
        const A1 = '[data-rla-up], [data-tu-up]', A2 = '[data-rla-down], [data-tu-down]', l = [...li.parentElement.children]; l.forEach((x, i) => { const u = x.querySelector(A1), d = x.querySelector(A2); if (u) u.disabled = !i; if (d) d.disabled = i === l.length - 1; });
        (b.disabled ? li.querySelector(up ? A2 : A1) : b)?.focus({preventScroll: true}); return true;
    }

    /* ═════════ ⚙️ Réglages → 📚 Regarde là ═════════ */
    async function settings(token) {
        const ws = document.getElementById('workspace'), stale = () => token !== undefined && token !== A().state?.workspaceToken; if (!ws || stale()) return;
        const ro = RO(), s = S(), tog = (k, l, sub = '') => `<label class="ui-toggle"><input type="checkbox" data-rla-s="${k}"${S()[k] ? ' checked' : ''}${ro ? ' disabled' : ''}><i></i><span>${esc(T(l))}${sub ? `<small class="muted"> — ${esc(T(sub))}</small>` : ''}</span></label>`;
        const how = () => { const n = S().show; return n === 0 ? '0' : n === 1 ? '1' : n >= S().max ? 'all' : '2'; };
        const radio = (v, l, sub) => `<label class="rla-ra"><input type="radio" name="rla-show" value="${v}"${how() === v ? ' checked' : ''}${ro ? ' disabled' : ''}><span>${esc(T(l))}<small>${esc(T(sub))}</small></span></label>`;
        ws.innerHTML = `<section class="page rla-settings">${UI().pageHeader({where: T('Réglages · Outils'), title: `📚 ${T('Regarde là')}`, help: esc(T('Sous chaque acte qui manque : les registres à consulter, leur cote, et pourquoi. Tout est lu sur ton ordinateur.')), actions: [`<button type="button" class="button secondary" data-rla-tuto>🧭 ${esc(T('Pas à pas'))}</button>`, ro ? '' : `<button type="button" class="button secondary" data-rla-raz>↺ ${esc(T('Remettre comme au départ'))}</button>`].filter(Boolean)})}
            <div class="rla-two"><div>
            <section class="maintenance-panel"><h3>${esc(T('Où le montrer'))}</h3>${tog('on', 'Montrer « Regarde là »')}<div class="rla-sub">${tog('gaps', '🔍 Que manque-t-il ?')}${tog('fiche', 'La fiche d’une personne décédée')}${tog('lieu', 'La fiche d’un lieu')}${tog('ouc', '🌍 Où chercher ?')}${tog('visite', '🗄 Préparer une visite', 'ajoute les cotes gardées dans ses pistes')}</div></section>
            <section class="maintenance-panel"><h3>${esc(T('Sous chaque acte'))}</h3>${radio('2', 'Les deux premiers, le reste plié', '« Regarde là », puis « ou là » : clair, et la page reste courte')}${radio('1', 'Le meilleur, le reste plié', 'plus court ; les autres en un clic')}${radio('all', 'Tout montrer', 'rien à ouvrir ; la page est plus longue')}${radio('0', 'Seulement un bouton', 'rien ne s’affiche avant ton clic')}<div class="rla-ranges" data-rla-r1></div><p class="muted">${esc(T('Pour les hypothèques et l’armée, l’app va toujours jusqu’à 90 km.'))}</p></section>
            <section class="maintenance-panel"><h3>${esc(T('Tes sujets'))}</h3><p class="muted">${esc(T('Ils s’ajoutent à la liste « L’ajouter pour ».'))}</p><div class="rla-mine" data-rla-mes></div></section>
            <details class="maintenance-panel"><summary><b>⚙️ ${esc(T('Réglages avancés'))}</b></summary>
                <label>${esc(T('Dans quel ordre'))}<select data-rla-s="tri"${ro ? ' disabled' : ''}><option value="auto"${s.tri === 'auto' ? ' selected' : ''}>${esc(T('Le plus utile d’abord, selon l’acte'))}</option><option value="moi"${s.tri === 'moi' ? ' selected' : ''}>${esc(T('Mon ordre à moi'))}</option></select></label><ul class="rla-sortes" data-rla-sortes></ul>
                <div class="rla-ranges" data-rla-r2></div>
                <h4>${esc(T('Ce qu’il prend'))}</h4>${tog('communes', 'Prendre aussi les archives des communes', 'plus près de lui ; les cotes ne suivent pas les mêmes lettres')}${tog('name', 'Prendre les papiers de familles qui portent son nom', 'une bonne surprise parfois ; pas forcément ta famille')}${tog('strict', 'Seulement s’il couvre toutes ces années', 'plus sûr ; en oublie quand les dates manquent')}${tog('w', 'Prendre aussi les papiers d’après 1940 (série W)', 'souvent pas encore ouverts à tous')}
                <h4>${esc(T('Sur chaque ligne'))}</h4>${tog('why', 'Écrire pourquoi il est proposé')}${tog('read', 'Bouton « Lire cette cote »')}${tog('copy', 'Bouton « Copier la cote »')}${tog('fa', 'Lien « FranceArchives »')}${tog('inquiry', '« En faire une piste d’enquête », dans ⋯')}
                <label>${esc(T('Quand c’est « vu, rien »'))}<select data-rla-s="neg"${ro ? ' disabled' : ''}>${[['auto', 'Le noter aussi dans son enquête ouverte, s’il y en a une'], ['ask', 'Me proposer de le noter dans une enquête'], ['no', 'Le garder seulement dans ses pistes']].map(([v, l]) => `<option value="${v}"${s.neg === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <h4>${esc(T('Acte par acte'))}</h4><p class="muted">${esc(T('Une case vide suit les réglages du haut.'))}</p><div class="data-table-wrap"><table class="data-table rla-acts" data-cols-off><thead><tr><th>${esc(T('Acte'))}</th><th>${esc(T('Le montrer'))}</th><th>${esc(T('D’emblée'))}</th><th>${esc(T('Au plus'))}</th><th>${esc(T('Distance (km)'))}</th><th>${esc(T('Marge (ans)'))}</th></tr></thead><tbody data-rla-acts></tbody></table></div>
                <h4>${esc(T('Les mots et le style'))}</h4><div class="rla-f"><label>${esc(T('Mot du premier'))}<input data-rla-s="first" maxlength="40" placeholder="${esc(T('Regarde là'))}" value="${esc(s.first)}"${ro ? ' disabled' : ''}></label><label>${esc(T('Mot des suivants'))}<input data-rla-s="next" maxlength="40" placeholder="${esc(T('ou là'))}" value="${esc(s.next)}"${ro ? ' disabled' : ''}></label><div><span class="rla-lab">${esc(T('Couleur du premier mot'))}</span><span data-rla-col></span></div></div><div class="rla-ranges" data-rla-r3></div></details>
            <section class="maintenance-panel"><h3>${esc(T('Ce que la liste couvre'))}</h3><div data-rla-cov>${UI().spinner ? UI().spinner(T('Lecture de la liste…'), {inline: true}) : ''}</div></section></div>
            <aside class="maintenance-panel rla-apercu"><h3>${esc(T('Aperçu'))}</h3><p class="muted">${esc(T('L’ancêtre est inventé. Les inventaires et les cotes sont vrais.'))}</p><div data-rla-demo></div></aside></div></section>`;
        const root = ws.querySelector('.rla-settings'), q = z => root.querySelector(z);
        const set = patch => RL.save(patch), again = () => { if (root.isConnected) settings(); }; // « Annuler » après avoir changé d'écran : les réglages reviennent, l'écran reste
        const range = (at, k, label, min, max, unit, step = 1) => { const f = UI().rangeField({label: T(label), min, max, step, value: S()[k], unit, default: RL.DEF[k]}); if (ro) f.input.disabled = true; f.input.dataset.rlaRange = k; f.input.addEventListener('input', () => { set({[k]: Number(f.input.value)}); }); q(at).appendChild(f); };
        range('[data-rla-r1]', 'max', 'Combien d’endroits au plus', 1, 12, ''); range('[data-rla-r1]', 'km', 'Jusqu’à quelle distance', 0, 80, 'km', 5); range('[data-rla-r1]', 'margin', 'Marge avant et après l’année', 0, 10, T('ans'));
        range('[data-rla-r2]', 'each', 'Par sorte de papier', 1, 6, ''); range('[data-rla-r3]', 'size', 'Taille du texte', 13, 20, 'px');
        const col = UI().colorField({value: s.color || '#055dff', compact: true}); if (!ro) { q('[data-rla-col]').appendChild(col); col.input.addEventListener('change', () => set({color: col.value === '#055dff' ? '' : col.value})); }
        const sortes = () => { const z = S(), o = [...z.order.filter(k => M.KINDS[k]), ...Object.keys(M.KINDS).filter(k => !z.order.includes(k))], mine = z.tri === 'moi'; q('[data-rla-sortes]').innerHTML = o.map((k, i) => `<li><label><input type="checkbox" data-rla-off="${k}"${z.off.includes(k) ? '' : ' checked'}${ro ? ' disabled' : ''}> ${M.KINDS[k][0]} ${esc(T(M.KINDS[k][1]))}</label>${mine && !ro ? `<button type="button" class="icon-button small" data-rla-up="${k}"${i ? '' : ' disabled'} aria-label="${esc(T('Monter : {x}', {x: T(M.KINDS[k][1])}))}">↑</button><button type="button" class="icon-button small" data-rla-down="${k}"${i < o.length - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre : {x}', {x: T(M.KINDS[k][1])}))}">↓</button>` : ''}</li>`).join(''); return o; };
        const acts = () => { const z = S().acts, num = (a, k, l, mx) => `<td><input type="number" min="0" max="${mx}" inputmode="numeric" data-rla-a="${a}" data-rla-ak="${k}" value="${esc(z[a]?.[k] ?? '')}" aria-label="${esc(`${actName(a)} : ${T(l)}`)}"${ro ? ' disabled' : ''}></td>`; q('[data-rla-acts]').innerHTML = RL.ACTS.map(a => `<tr><td>${RL.LABEL[a][0]} ${esc(actName(a))}</td><td><input type="checkbox" data-rla-a="${a}" data-rla-ak="on"${z[a]?.on === 0 ? '' : ' checked'} aria-label="${esc(actName(a))}"${ro ? ' disabled' : ''}></td>${num(a, 'show', 'D’emblée', 12)}${num(a, 'max', 'Au plus', 12)}${num(a, 'km', 'Distance (km)', 80)}${/^(birth|marriage|death)$/.test(a) ? num(a, 'margin', 'Marge (ans)', 10) : '<td>—</td>'}</tr>`).join(''); };
        const mes = () => { const l = S().mine; q('[data-rla-mes]').innerHTML = l.map(a => `<span class="rla-moi"><span data-i18n-off>${esc(a.slice(1))}</span>${ro ? '' : `<button type="button" class="icon-button small" data-rla-moins="${esc(a)}" aria-label="${esc(T('Retirer « {name} »', {name: a.slice(1)}))}">✕</button>`}</span>`).join('') + (ro ? (l.length ? '' : window.LCNDA_APP.empty(T('Aucun pour l’instant.'))) : `<span class="rla-moi-new"><input data-rla-moi maxlength="60" placeholder="${esc(T('Une médaille, un moulin, un naufrage…'))}" aria-label="${esc(T('Un sujet à toi'))}"><button type="button" class="button small secondary" data-rla-plus>＋ ${esc(T('Ajouter'))}</button></span>`); };
        const plus = () => { const f = q('[data-rla-moi]'), a = RL.own('~' + f.value); if (!a) return f.focus(); if (!S().mine.includes(a)) set({mine: [...S().mine, a]}); mes(); q('[data-rla-moi]').focus(); };
        root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-rla-moi]')) { e.preventDefault(); plus(); } });
        sortes(); acts(); mes();
        root.addEventListener('change', e => {
            const t = e.target, k = t.dataset.rlaS;
            if (t.name === 'rla-show') { const v = t.value === 'all' ? 12 : Number(t.value); return set({show: v}); }
            if (t.dataset.rlaOff) { const off = S().off.filter(x => x !== t.dataset.rlaOff); if (!t.checked) off.push(t.dataset.rlaOff); return set({off}); }
            if (t.dataset.rlaA) { const a = t.dataset.rlaA, z = JSON.parse(JSON.stringify(S().acts)), o = z[a] = z[a] || {}, kk = t.dataset.rlaAk; if (kk === 'on') { if (t.checked) delete o.on; else o.on = 0; } else if (t.value === '') delete o[kk]; else { t.value = Math.min(Number(t.max), Math.max(kk === 'max' ? 1 : 0, Math.round(Number(t.value) || 0))); o[kk] = Number(t.value); } if (!Object.keys(o).length) delete z[a]; return set({acts: z}); }
            if (!k) return; set({[k]: t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value.trim()}); if (k === 'tri') { sortes(); }
        });
        root.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-rla-plus]')) return plus();
            if (b.dataset.rlaMoins) { const a = b.dataset.rlaMoins, was = S().mine; set({mine: was.filter(x => x !== a)}); mes(); A().undoToast?.(T('Sujet retiré de la liste.'), {undo: () => { set({mine: was}); if (root.isConnected) mes(); }}); return; }
            if (b.dataset.rlaUp || b.dataset.rlaDown) { if (moveLi(b, !!b.dataset.rlaUp)) set({order: [...q('[data-rla-sortes]').querySelectorAll('[data-rla-off]')].map(x => x.dataset.rlaOff)}); return; }
            if (b.dataset.rlaRaz !== undefined) { const before = JSON.stringify(S()), tuto = S().tuto; RL.save(null); if (Object.keys(tuto).length) RL.save({tuto}); again(); A().undoToast?.(T('Les réglages sont comme au départ.'), {undo: () => { RL.save(JSON.parse(before)); if (document.querySelector('.rla-settings')) settings(); }}); }
        });
        try { await load(); } catch (e) { q('[data-rla-cov]').innerHTML = listFails(e); return; }
        if (stale() || !root.isConnected) return;
        q('[data-rla-cov]').innerHTML = coverHtml() + sourceLine();
        // l'aperçu : un ancêtre inventé à Arc-en-Barrois (Haute-Marne), comme dans la maquette ; rien ne s'y enregistre
        q('[data-rla-demo]').innerHTML = [['marriage', 1831, 1831], ['succession', 1872, 1873], ['census', 1836, 1872]].map(([a, x, y]) => `<section class="rla-gap"><header><h4>${RL.LABEL[a][0]} ${esc(actName(a))}</h4><span>Arc-en-Barrois · ${x === y ? x : `${x}-${y}`}</span></header><div class="rla-host rla-demo" data-rla-d="${a}|${x}|${y}"></div></section>`).join('');
        root.querySelectorAll('[data-rla-d]').forEach(el => { const [a, x, y] = el.dataset.rlaD.split('|'), it = {act: a, person: -1, last: 'MAZAUD', from: Number(x), to: Number(y), place: 'Arc-en-Barrois', dep: '52', lat: null, lon: null}; el._rla = {demo: 1, person: -1, act: a, step: 0, open: new Map(), rows: new Map(), draw: () => { drawAct(el, it); el.querySelectorAll('[data-rla-b="add"], [data-rla-b="more"]').forEach(b => { b.disabled = true; }); const z = S().acts[a]?.on === 0; if (z || !S().on) { el.hidden = false; el.innerHTML = `<p class="muted">${esc(T('Pas montré.'))}</p>`; } }}; el._rla.draw(); });
    }

    ext.regardeUi = {fill, fillAll, open, page, place, settings, lire, tuto: o => ext.regardeTuto?.open(o), deco, marks, srcLine, say, counts, load, resolve, lookFor, depOptions, copy, lineHtml, norm, refOf, book, moveLi, caps, SURE, GONE, FA, LIMITS, sourceLine, get X() { return X; }, get compte() { return compte; }}; // (pas d'Object.assign ici : il copierait la valeur d'un « get », donc rien)
})();
