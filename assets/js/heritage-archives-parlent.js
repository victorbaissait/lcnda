/* LCNDA — 🗃 Les archives qui parlent : l'écran (chargé à la demande par app-archives-parlent.js, groupe « archivesParlent »).
 *  1. La fenêtre à deux côtés : à gauche ce qu'on recopie (et le registre dessiné, qui se remplit tout seul), à droite ce que l'app en
 *     déduit, refait à chaque lettre. Au téléphone, l'un sous l'autre. La cote, l'image, la source ; « Voir un exemple ».
 *  2. Une conclusion : son degré, sa preuve, ce qu'elle propose. Ce qui s'écrit dans l'arbre a une case à cocher, puis « Ranger », puis ↶.
 *  3. La lecture vivante, dans un bloc d'enquête ou sur une fiche ; la même, à plat, dans le rapport imprimé.
 *  4. Les gestes : piste, piste fermée, « Regarde là », lettre, recherche sans résultat, panier, autre lecture, aller à un écran.
 * Les lectures elles-mêmes n'ont ni HTML ni route : app-archives-feu.js, -fisc.js, -famille.js, -terre.js (registre LCNDA_ARCHIVES_PARLENT).
 * La page, la revue de toute la base, les réglages et les modèles de ligne : heritage-archives-parlent-b.js.
 *   LCNDA_EXT.archivesUi = {open, live(place, ligne, hôte), prep(lignes), reportHtml(ligne, {num, title}), page, settings, …}
 * Serveur : lib/archives_parlent.php. Essai : tests/test-archives-parlent.js. */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT, K = window.LCNDA_ARCHIVES_PARLENT, S0 = ext?.archivesParlent; if (!K?.toutes || !S0 || ext.archivesUi?.live) return;
    const {T, esc, arr, obj, plural, nb, copie, plat} = K;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER || A();
    const {post, settings, refOf, RO} = S0;
    const get = S0.get;
    const toast = (m, k) => A().toast?.(m, k), undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const btn = (attrs, html, cls = 'button small secondary') => `<button type="button" class="${cls}" ${attrs}>${html}</button>`;
    const uid = () => 'l' + Math.random().toString(36).slice(2, 8), note = (k, m) => (UI().notice ? UI().notice(k, m) : `<p>${esc(m)}</p>`);
    const ECRITS = [...K.ECRIT, 'question', 'hypothese'];

    /* ═════════ les archives gardées, leur ordre, leur nom ═════════ */
    const rang = d => { const i = settings().ordre.indexOf(d.cle); return i < 0 ? 1000 + (Number(d.n) || 99) : i; };
    const liste = (tout = false) => K.toutes().filter(d => tout || !settings().off.includes(d.cle)).sort((a, b) => rang(a) - rang(b));
    const nom = d => settings().noms[d?.cle] || T(d?.titre || '');
    const R = d => K.reglages(d, settings().a[d?.cle]);
    const sansId = v => (Array.isArray(v) ? v.map(x => { if (!x || typeof x !== 'object') return x; const {id, ...r} = x; return r; }) : v);
    /** garde un réglage d'une archive (seulement s'il change du départ) */
    function regler(cle, k, val) {
        const d = K.avoir(cle), f = arr(d?.reglages).find(x => x.k === k); if (!f) return; const a = {...settings().a}, m = {...obj(a[cle])}, v = sansId(K.valeur(f, val));
        if (JSON.stringify(v) === JSON.stringify(sansId(K.valeur(f, f.def)))) delete m[k]; else m[k] = v; if (Object.keys(m).length) a[cle] = m; else delete a[cle]; S0.save({a});
    }

    /* ═════════ une lecture ouverte ═════════ */
    const neuf = (def, o = {}) => ({uid: uid(), def, id: 0, etat: {}, pid: 0, mate: 0, place: 0, terre: null, inv: 0, digest: null, aussi: [], title: '', ou: 'auto', v: {}, src: {}, raw: null, ctxKey: '', ex: false, ticks: new Set(), choix: {}, auto: new Set(), deja: new Map(), plus: new Map(), ouvert: new Set(), ro: false, w: 0, ...o});
    /** chaque ligne d'un tableau a son numéro : il ne change plus tant qu'elle existe */
    function ids(def, v) { for (const f of K.champs(def, v, {R: R(def), personne: null, gens: {}, src: {}})) if (f.t === 'lignes') v[f.k] = arr(v[f.k] ?? f.def).map(x => ({...obj(x), id: /^[a-z0-9]{1,12}$/i.test(String(obj(x).id ?? '')) ? String(x.id) : uid()})); return v; }
    const depart = def => { const v = {}; for (const f of K.champs(def, {}, {R: R(def), personne: null, gens: {}, src: {}})) if (f.k && f.def !== undefined) v[f.k] = copie(f.def); return ids(def, v); };
    const deRow = (r, o = {}) => { const def = K.avoir(r.cle); return def ? neuf(def, {id: r.id, etat: obj(r.etat), pid: r.person_id, mate: r.mate_id, place: r.place_id, inv: r.inv, digest: null, dig: r.digest_id, aussi: arr(r.aussi), title: r.title, ou: r.ou, v: ids(def, {...depart(def), ...copie(obj(r.v))}), src: {...obj(r.src), f: r.f, ft: r.mt}, terre: obj(r.src).terre || null, ...o}) : null; };
    const cites = v => { const o = new Set(); (function go(x) { if (Array.isArray(x)) x.forEach(go); else if (x && typeof x === 'object') { if (Number(x.id) > 0 && x.kind === 'person') o.add(Number(x.id)); Object.values(x).forEach(go); } })(v); return [...o]; };
    /** la fiche, les parents, les conjoints, les enfants, le lieu : relus quand ce qui les demande a changé ; vrai s'il faut redessiner */
    async function contexte(S) {
        if (S.ex) return false;
        const q = {person: S.pid || 0, mate: S.mate || 0, place: S.place || 0, ids: cites(K.valeurs(S.def, S.v, {R: R(S.def)})).join(',')}, k = JSON.stringify(q); if (S.ctxKey === k) return false; S.ctxKey = k;
        if (!q.person && !q.mate && !q.place && !q.ids) { S.raw = {}; return true; }
        try { const r = await get('apa_ctx', q); if (S.ctxKey !== k) return false; S.raw = r; } catch (e) { S.ctxKey = ''; toast(e.message, 'error'); return false; }
        const c = arr(S.raw?.personne?.conjoints); if (arr(S.def.pour).includes('couple') && !S.mate && c.length === 1) { S.mate = c[0].id; S.raw.conjoint = c[0]; S.ctxKey = JSON.stringify({...q, mate: S.mate}); }
        return true;
    }
    const srcDe = S => ({...S.src, dit: S.src.dit || ''});
    const ctxDe = S => (S.ex ? K.contexteExemple(S.def, {R: R(S.def), src: srcDe(S)}) : K.contexte({...obj(S.raw), terre: S.terre, src: srcDe(S), ligne: S.digest, R: R(S.def)}));
    const vivante = S => !S.ex && !!Number(obj(S.raw).vivante);

    /* ═════════ 1. à gauche : ce qu'on recopie ═════════ */
    const RADIO = 6;
    function champ(S, f, val, path, serre = false) {
        const id = `${S.uid}-${path.replace(/[^a-z0-9]+/gi, '_')}`, lab = `<span class="apa-lab">${esc(T(f.l || ''))}</span>`, aide = f.aide ? `<small class="apa-aide">${esc(T(f.aide))}</small>` : '', ro = S.ro ? ' disabled' : '';
        const choix = arr(f.choix).map(x => arr(x)), rad = f.t === 'choix' && !serre && choix.length + (f.vide ? 1 : 0) <= RADIO, large = f.large || rad || ['long', 'cases'].includes(f.t) ? ' is-large' : '', at = `data-apa-k="${esc(path)}" id="${id}"${ro}`, ph = f.ph ? ` placeholder="${esc(T(f.ph))}"` : '';
        const boite = (tag, inner, cls = '') => `<${tag} class="apa-f${large}${cls}" data-apa-f="${esc(path)}">${inner}${aide}</${tag}>`;
        const rond = (type, v, l, p, on) => `<label class="checkbox-line apa-ch"><input type="${type}" ${type === 'radio' ? `name="${id}"` : 'data-apa-v="1"'} data-apa-k="${esc(path)}" value="${esc(v)}"${on ? ' checked' : ''}${ro}> <span>${esc(l)}${p ? `<small>${esc(p)}</small>` : ''}</span></label>`;
        switch (f.t) {
            case 'intertitre': return `<h4 class="apa-int is-large" data-apa-f="${esc(path)}">${esc(T(f.l || ''))}</h4>`;
            case 'long': return boite('label', `${lab}<textarea ${at} rows="${Number(f.rows) || 3}" maxlength="${Number(f.max) || 4000}"${ph}>${esc(val ?? '')}</textarea>`);
            case 'date': return boite('label', `${lab}<input type="text" ${at} value="${esc(val ?? '')}" maxlength="80" autocomplete="off"${ph || ` placeholder="${esc(T('Ex. 28 juin 1824'))}"`}><small class="apa-lu" data-apa-lu="${esc(path)}"></small>`);
            case 'annee': return boite('label', `${lab}<input type="text" inputmode="numeric" maxlength="4" size="5" ${at} value="${esc(val ?? '')}" autocomplete="off"${ph}>`);
            case 'nombre': return boite('label', `${lab}<span class="apa-u"><input type="text" inputmode="decimal" size="7" ${at} value="${esc(val ?? '')}" autocomplete="off"${ph}>${f.unite ? `<i>${esc(T(f.unite))}</i>` : ''}</span>`);
            case 'case': return `<div class="apa-f${f.aide || f.large ? ' is-large' : ''}" data-apa-f="${esc(path)}"><label class="checkbox-line apa-ch"><input type="checkbox" ${at}${val ? ' checked' : ''}> <span>${esc(T(f.l || ''))}${aide}</span></label></div>`;
            case 'cases': return boite('fieldset', `<legend>${esc(T(f.l || ''))}</legend>${choix.map(c => rond('checkbox', c[0], T(c[1]), c[2] ? T(c[2]) : '', arr(val).includes(String(c[0])))).join('')}`);
            case 'choix': {
                const v = K.valeur(f, val);
                if (rad) return boite('fieldset', `<legend>${esc(T(f.l || ''))}</legend>${f.vide ? rond('radio', '', T('Rien d’écrit'), '', v === '') : ''}${choix.map(c => rond('radio', c[0], T(c[1]), c[2] ? T(c[2]) : '', v === String(c[0]))).join('')}`);
                return boite('label', `${lab}<select ${at}>${f.vide ? `<option value="">—</option>` : ''}${choix.map(c => `<option value="${esc(c[0])}"${v === String(c[0]) ? ' selected' : ''}>${esc(T(c[1]))}${c[2] ? ` (${esc(T(c[2]))})` : ''}</option>`).join('')}</select>`);
            }
            case 'personne': case 'commune': { const o = obj(typeof val === 'string' ? {n: val} : val), p = f.t === 'personne'; if (S.ro) return boite('div', `${lab}<b>${esc(o.n || '—')}</b>`);
                return boite('div', `${lab}${P().pickerField({name: path, hiddenName: false, kind: p ? 'person' : 'place', animals: false, inline: true, allowFree: true, placeholder: T(f.ph || (p ? 'Un nom, ou une fiche' : 'Une commune')), value: Number(o.id) ? {id: Number(o.id), title: o.n, kind: p ? 'person' : 'place'} : o.n ? {id: null, title: o.n, free: true, kind: p ? 'person' : 'place'} : null})}`, ' is-pick'); }
            default: return boite('label', `${lab}<input type="text" ${at} value="${esc(val ?? '')}" maxlength="${Number(f.max) || 300}" autocomplete="off"${ph}>`);
        }
    }
    function lignes(S, f) {
        const l = arr(S.v[f.k]), un = (r, i) => `<li class="apa-li" data-apa-li="${esc(f.k)}.${esc(r.id)}"><div class="apa-li-h"><b>${i + 1}</b><span class="spacer"></span>${S.ro ? '' : `${l.length > 1 ? `${btn(`data-apa-mv="-1" aria-label="${esc(T('Monter'))}" title="${esc(T('Monter'))}"${i ? '' : ' disabled'}`, '↑', 'icon-button')}${btn(`data-apa-mv="1" aria-label="${esc(T('Descendre'))}" title="${esc(T('Descendre'))}"${i < l.length - 1 ? '' : ' disabled'}`, '↓', 'icon-button')}` : ''}${l.length > (Number(f.min) || 0) ? btn(`data-apa-rm aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}"`, '×', 'icon-button') : ''}`}</div><div class="apa-champs">${arr(f.cols).map((c, j) => champ(S, c, r[c.k], `${f.k}.${r.id}.${c.k || `t${j}`}`, true)).join('')}</div></li>`;
        return `<section class="apa-f is-large apa-lignes" data-apa-f="${esc(f.k)}">${f.l ? `<h4 class="apa-int">${esc(T(f.l))}</h4>` : ''}${f.aide ? `<small class="apa-aide">${esc(T(f.aide))}</small>` : ''}<ol class="apa-lis">${l.map(un).join('')}</ol>${S.ro || l.length >= (Number(f.max) || 40) ? '' : `<p class="apa-row">${btn(`data-apa-add="${esc(f.k)}"`, esc(T(f.ajout || '＋ Une ligne')))}</p>`}</section>`;
    }
    const champsDe = (S, ctx) => K.champs(S.def, S.v, ctx), cleDe = (f, i) => f.k || `t${i}`;
    /** les champs ont changé de forme (une colonne de plus, une autre liste de choix) : il faut les redessiner */
    const forme = (S, ctx) => JSON.stringify(champsDe(S, ctx).map(f => [f.k, f.t, f.l, f.choix, arr(f.cols).map(c => [c.k, c.t, c.l, c.choix]), f.t === 'lignes' ? arr(S.v[f.k]).map(r => r.id) : 0]));
    function champsHtml(S, ctx) {
        const l = champsDe(S, ctx).map((f, i) => [f, i]), un = ([f, i]) => (f.t === 'lignes' ? lignes(S, f) : champ(S, f, S.v[f.k] ?? f.def, cleDe(f, i))), a = l.filter(x => !x[0].plus), b = l.filter(x => x[0].plus);
        return `<div class="apa-champs">${a.map(un).join('')}</div>${b.length ? pli(S, 'plus', T('Plus de détails'), `<div class="apa-champs">${b.map(un).join('')}</div>`) : ''}`;
    }
    const pli = (S, k, t, html, on = false) => { if (on && !S.vus?.has(k)) S.ouvert.add(k); (S.vus ||= new Set()).add(k); return `<details class="apa-pli" data-apa-d="${k}"${S.ouvert.has(k) ? ' open' : ''}><summary>${esc(t)}</summary><div class="apa-pli-b">${html}</div></details>`; };
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const imageHtml = S => (S.src.f ? `<figure class="apa-img">${btn(`data-apa-voir aria-label="${esc(T('Voir l’image en grand'))}"`, `<img src="${esc(mediaSrc(S.src.f))}" alt="${esc(S.src.ft || T('L’image de la ligne'))}" loading="lazy">`, 'apa-img-b')}</figure>` : '');
    /** 📎 d'où vient la ligne : ce que cite la source, partout où la lecture écrit */
    function preuveHtml(S) {
        const s = S.src, c = (k, l, ph = '', plus = '') => `<label class="apa-f${plus}"><span class="apa-lab">${esc(T(l))}</span><input type="text" data-apa-s="${k}" value="${esc(s[k] ?? '')}" maxlength="${k === 'url' ? 1500 : 300}" autocomplete="off"${ph ? ` placeholder="${esc(T(ph))}"` : ''}${S.ro ? ' disabled' : ''}></label>`;
        return `<section class="apa-preuve-b"><h4 class="apa-int">📎 ${esc(T('D’où vient cette ligne'))}</h4><div class="apa-champs">${c('cote', 'Cote', 'Ex. 3 Q 145')}${c('reg', 'Registre', 'Ex. table des décès', ' is-2')}${c('page', 'Page ou folio')}${c('img', 'Image n°')}</div>${imageHtml(S)}
            ${S.ro ? '' : `<p class="apa-row">${btn('data-apa-img', `🖼 ${esc(S.src.mid ? T('Changer l’image') : T('Choisir l’image'))}`)}${S.src.mid ? btn('data-apa-img0', `× ${esc(T('Retirer l’image'))}`) : ''}</p>`}
            ${pli(S, 'src', T('Le dépôt, le lien, les mots exacts'), `<div class="apa-champs">${c('arch', 'Dépôt', 'Ex. Archives départementales', ' is-large')}${c('url', 'Lien vers l’image en ligne', 'https://…', ' is-large')}<label class="apa-f is-large"><span class="apa-lab">${esc(T('Ce qui est écrit, mot pour mot'))}</span><textarea data-apa-s="dit" rows="3" maxlength="4000"${S.ro ? ' disabled' : ''}>${esc(s.dit ?? '')}</textarea></label></div>`)}</section>`;
    }
    const OU = [['auto', 'Comme dans mes réglages'], ['deux', 'Dans l’enquête et sur la fiche'], ['enquete', 'Seulement dans l’enquête'], ['fiche', 'Seulement sur la fiche']];
    const rangHtml = S => pli(S, 'ou', T('Son nom, où la montrer'), `<div class="apa-champs"><label class="apa-f is-large"><span class="apa-lab">${esc(T('Nom de cette lecture'))}</span><input type="text" data-apa-t value="${esc(S.title)}" maxlength="200" placeholder="${esc(nom(S.def))}" autocomplete="off"></label>
        <fieldset class="apa-f is-large"><legend>${esc(T('Où la montrer'))}</legend>${OU.map(([k, l]) => `<label class="checkbox-line apa-ch"><input type="radio" name="${S.uid}-ou" data-apa-ou value="${k}"${S.ou === k ? ' checked' : ''}> <span>${esc(T(l))}</span></label>`).join('')}</fieldset>
        <div class="apa-f is-large is-pick"><span class="apa-lab">${esc(T('La montrer aussi sur la fiche de'))}</span>${P().pickerField({name: 'aussi', hiddenName: false, kind: 'person', animals: false, multiple: true, inline: true, placeholder: T('Un autre héritier, un témoin…'), value: S.aussi.map(x => ({id: x.id, title: x.n, kind: 'person'}))})}</div></div>`);
    /** de qui, de quoi parle cette ligne : la fiche d'où viennent les dates proposées */
    function quiHtml(S) {
        const p = arr(S.def.pour), raw = obj(S.raw), one = (k, l, kind, v, ph) => `<div class="apa-f is-pick"><span class="apa-lab">${esc(l)}</span>${P().pickerField({name: `@${k}`, hiddenName: false, kind, animals: false, inline: true, placeholder: ph, value: v})}</div>`, val = (id, n, kind) => (id ? {id, title: n || '', kind} : null), out = [];
        if (S.ex) return `<p class="apa-ex">${esc(T('Exemple inventé. Change un mot : tout se recalcule. Rien n’est gardé.'))} ${btn('data-apa-ex0', `↩ ${esc(T('Revenir à ma ligne'))}`)}</p>`;
        if (p.includes('personne') || p.includes('couple') || !p.length) out.push(one('pid', p.includes('couple') && !p.includes('personne') ? T('L’un des deux') : T('De qui parle cette ligne ?'), 'person', val(S.pid, raw.personne?.n || S.pn, 'person'), T('Choisir la personne…')));
        if (p.includes('couple')) out.push(one('mate', T('Son conjoint'), 'person', val(S.mate, raw.conjoint?.n || '', 'person'), T('Choisir le conjoint…')));
        if (p.includes('lieu') || p.includes('terre')) out.push(one('place', T('Quelle commune ?'), 'place', val(S.place, raw.lieu?.propre ? raw.lieu?.n : S.place ? raw.lieu?.n : '', 'place'), T('Choisir la commune…')));
        if (p.includes('terre')) out.push(one('terre', T('Quelle terre ?'), 'parcel', val(Number(S.terre?.id), S.terre?.n, 'parcel'), T('Une parcelle du cadastre…')));
        return `<div class="apa-qui">${out.join('')}</div>${vivante(S) ? note('warning', T('Cette personne est vivante : une lecture d’archive ne se garde que pour une personne décédée.')) : ''}`;
    }

    /* ═════════ 2. à droite : ce que l'app en déduit ═════════ */
    const EVT = {BIRT: 'Naissance', CHR: 'Baptême', BAPM: 'Baptême', DEAT: 'Décès', BURI: 'Inhumation', CREM: 'Crémation', MARR: 'Mariage', MARB: 'Bans', MARC: 'Contrat de mariage', DIV: 'Divorce', RESI: 'Domicile', OCCU: 'Métier', PROP: 'Bien', PROB: 'Succession', WILL: 'Testament', CENS: 'Recensement', EVEN: 'Événement', EDUC: 'Études', IMMI: 'Arrivée', EMIG: 'Départ', _MIL: 'Vie militaire'};
    const LIEN = {parent: 'Son père ou sa mère : {n}', child: 'Son enfant : {n}', spouse: 'Son conjoint : {n}'};
    const DEGRE = {sur: 'etabli', prob: 'probable', voir: 'hypothese', att: 'hypothese'};
    const slug = s => plat(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 26);
    /** la clé d'une action, stable d'une lettre à l'autre : le reçu reste avec elle */
    function clesDe(c) { const seen = new Map(); return c.actions.map(a => { const b = [a.a, a.tag || slug(a.t || a.last || a.lien || a.cle || ''), typeof a.qui === 'string' ? a.qui : typeof a.de === 'string' ? a.de : ''].filter(Boolean).join('-').replace(/[^a-z0-9_-]/gi, '').slice(0, 52) || 'x', n = (seen.get(b) || 0) + 1; seen.set(b, n); return n > 1 ? `${b}-${n}` : b; }); }
    /** de qui parle une action → {id, n, neuf} ; 0 : choisir ou créer la fiche, jamais la personne d'à côté */
    function qui(S, ctx, c, k, a, champK = 'qui') {
        const mien = S.choix[`${c.id}|${k}|${champK}`]; if (mien) return mien; const v = a[champK], de = m => (m && Number(m.id) ? {id: Number(m.id), n: m.n} : {id: 0, n: m?.n || a.n || ''});
        if (v === undefined || v === 'moi') return S.pid ? {id: S.pid, n: ctx.nom} : {id: 0, n: a.n || ''}; if (v === 'pere') return de(ctx.pere); if (v === 'mere') return de(ctx.mere); if (v === 'conjoint') return de(ctx.conjoint || (arr(ctx.personne?.conjoints).length === 1 ? ctx.personne.conjoints[0] : null));
        const n = Number(v) || 0; return n ? {id: n, n: ctx.gens?.[n]?.n || a.n || ''} : {id: 0, n: a.n || ''};
    }
    const lieuDe = a => { const l = a.lieu; return typeof l === 'string' ? {id: 0, n: l} : {id: Number(obj(l).id) || 0, n: String(obj(l).n || '')}; };
    const mdate = d => K.dit?.(K.date(d)) || String(d || '');
    /** la date telle qu'elle sera rangée (« entre 1814 et 1829 »), dite dans la langue de l'écran */
    const dateAff = d => window.LCNDA_I18N?.translateText?.(d) || d;
    function direAction(S, ctx, c, k, a) {
        const w = qui(S, ctx, c, k, a, ['lien', 'personne'].includes(a.a) ? 'de' : 'qui'), l = lieuDe(a).n;
        switch (a.a) {
            case 'evt': { const e = T(EVT[a.tag] || 'Événement'), quoi = a.t && plat(a.t) !== plat(e) ? (a.tag === 'EVEN' || !EVT[a.tag] ? a.t : `${e} (${a.t})`) : e, d = dateAff(String(a.date || '').trim()); return [d && l ? T('{e} : {d}, à {l}', {e: quoi, d, l}) : d ? T('{e} : {d}', {e: quoi, d}) : l ? T('{e}, à {l}', {e: quoi, l}) : quoi, w]; }
            case 'personne': return [T('Créer la fiche de {n}', {n: K.nomAffiche(a) || a.n || '?'}) + (a.lien && w.n ? ` · ${T(LIEN[inverse(a.lien)] || LIEN.child, {n: w.n})}` : ''), null];
            case 'lien': { const b = qui(S, ctx, c, k, a, 'avec'); return [T(LIEN[a.lien] || LIEN.parent, {n: b.n || '?'}), w]; }
            case 'nom': return [T('Autre écriture de son nom : {n}', {n: [a.first, a.last].filter(Boolean).join(' ')}), w];
            case 'question': return [T('Question : {t}', {t: a.t || a.p || ''}), w]; case 'hypothese': return [T('Hypothèse : {t}', {t: a.t || a.p || ''}), w];
            default: return [T('Note : {t}', {t: a.t || a.p || ''}), w];
        }
    }
    const inverse = l => ({parent: 'child', child: 'parent', spouse: 'spouse'}[l] || l);
    const UNIQUE = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'MARR'];
    const dejaCle = (w, a, b) => [w.id, a.tag, a.date, lieuDe(a).n, b?.id || 0].join('|');
    /** ce que la fiche dit déjà : demandé une fois par date proposée */
    function demanderDeja(S) {
        const todo = arr(S.r?.conclusions).flatMap(c => { const ks = clesDe(c); return c.actions.map((a, i) => { if (a.a !== 'evt' || !UNIQUE.includes(a.tag)) return null; const w = qui(S, S.ctx, c, ks[i], a), b = a.avec !== undefined ? qui(S, S.ctx, c, ks[i], a, 'avec') : null, k = dejaCle(w, a, b); return w.id && !S.deja.has(k) ? [k, {qui: w.id, tag: a.tag, date: a.date || '', lieu: lieuDe(a).n, avec: b?.id || 0}] : null; }).filter(Boolean); });
        if (!todo.length || S.ex) return; todo.forEach(([k]) => S.deja.set(k, null));
        clearTimeout(S.tDeja); S.tDeja = setTimeout(async () => { try { const r = await get('apa_deja', {p: JSON.stringify(todo.map(x => x[1]))}); todo.forEach(([k], i) => S.deja.set(k, arr(r.list)[i] || {state: 'new'})); S.peindre?.(); } catch (_) { todo.forEach(([k]) => S.deja.delete(k)); } }, 250);
    }
    /** une chose qui peut s'écrire : une case à cocher, à qui, et ce que la fiche dit déjà */
    function ecrireHtml(S, ctx, c, a, k) {
        const f = obj(obj(S.etat[c.id]).f)[k], cle = `${c.id}|${k}`; if (f) return `<div class="apa-w is-fait"><span>✓ ${esc(f.label || T('Fait'))}</span>${S.ro ? '' : btn(`data-apa-defaire="${esc(cle)}"`, `↶ ${esc(T('Annuler'))}`)}</div>`;
        const [t, w] = direAction(S, ctx, c, k, a), dj = a.a === 'evt' && UNIQUE.includes(a.tag) && w?.id ? S.deja.get(dejaCle(w, a, a.avec !== undefined ? qui(S, ctx, c, k, a, 'avec') : null)) : null;
        if (dj?.state === 'same') return `<div class="apa-w is-fait"><span>✓ ${esc(T('Déjà sur sa fiche'))} · ${esc(t)}</span></div>`; if (S.ro || S.ex) return `<div class="apa-w"><span>＋ ${esc(t)}</span></div>`;
        const b2 = a.a === 'lien' || a.avec !== undefined ? qui(S, ctx, c, k, a, 'avec') : null, manque = (w && !w.id && !w.neuf) || (a.a === 'lien' && b2 && !b2.id && !b2.neuf), on = S.ticks.has(cle) && !manque, conflit = S.choix[`${cle}|conflit`] || 'fiche';
        const pour = (x, ck) => `<span class="apa-pour">${x.id || x.neuf ? `${esc(x.neuf ? T('nouvelle fiche : {n}', {n: x.n || '?'}) : T('sur la fiche de {n}', {n: x.n || '?'}))} ${btn(`data-apa-qui="${esc(cle)}|${ck}"`, esc(T('Changer')), 'table-link')}` : `${esc(x.n ? T('{n} n’a pas de fiche reliée ici.', {n: x.n}) : T('Dis d’abord de qui il s’agit.'))} ${btn(`data-apa-qui="${esc(cle)}|${ck}"`, esc(T('Choisir la fiche')), 'table-link')}${x.n ? ` ${btn(`data-apa-neuve="${esc(cle)}|${ck}"`, `＋ ${esc(T('Créer sa fiche'))}`, 'table-link')}` : ''}`}</span>`;
        return `<div class="apa-w${manque ? ' is-manque' : ''}"><label class="checkbox-line"><input type="checkbox" data-apa-tic="${esc(cle)}"${on ? ' checked' : ''}${manque ? ' disabled' : ''}> <span>${esc(t)}</span></label>${w ? pour(w, ['lien', 'personne'].includes(a.a) ? 'de' : 'qui') : ''}${a.a === 'lien' && b2 && !b2.id ? pour(b2, 'avec') : ''}${dj?.state === 'other' ? `<div class="apa-conflit" role="group" aria-label="${esc(T('Sa fiche dit autre chose'))}"><p>⚠ ${esc(T('Sa fiche dit déjà : {d}.', {d: dj.says}))}</p>${[['fiche', T('Garder sa fiche telle quelle')], ['deux', T('Garder les deux')], ['doc', T('Remplacer par ce que dit l’archive')]].map(([v, l]) => `<label class="checkbox-line"><input type="radio" name="${S.uid}-${esc(cle)}" data-apa-conflit="${esc(cle)}" value="${v}"${conflit === v ? ' checked' : ''}> <span>${esc(l)}</span></label>`).join('')}</div>` : ''}</div>`;
    }
    const GESTE = {piste: ['🧭', 'Ouvrir la piste'], fermer: ['🗑', 'Fermer cette piste'], regarde: ['📚', 'Regarde là'], vu: ['🚫', 'Noter : cherché, rien trouvé'], courrier: ['✉️', 'Préparer la lettre'], lire: ['🗃', 'Lire aussi cette archive'], aller: ['↗', 'Y aller'], copier: ['📋', 'Copier'], moi: ['▸', '']};
    function gesteHtml(S, ctx, c, a, k) {
        const cle = `${c.id}|${k}`, e = obj(S.etat[c.id]), g = GESTE[a.a]; if (!g) return ''; const f = obj(e.f)[k];
        if (a.a === 'fermer') { const j = settings().fermer; if (j === 'jamais') return ''; const on = e.ferme || (j === 'sur' && c.degre === 'sur' && !e.ouvert);
            return on ? `<div class="apa-w is-ferme"><span>🗑 <s>${esc(a.t || '')}</s> · ${esc(T('piste fermée'))}</span>${a.sauf ? `<small>${esc(T('Sauf si {s}', {s: String(a.sauf).replace(/^sauf si\s*/i, '')}))}</small>` : ''}${S.ro || S.ex ? '' : btn(`data-apa-rouvrir="${esc(cle)}"`, `↩ ${esc(T('Rouvrir'))}`)}</div>` : S.ro || S.ex ? '' : btn(`data-apa-go="${esc(cle)}" title="${esc(a.p || '')}"`, `🗑 ${esc(T('Fermer : {t}', {t: a.t || ''}))}`); }
        if (f) return `<span class="apa-w is-fait"><span>✓ ${esc(f.label || T('Fait'))}</span>${S.ro ? '' : btn(`data-apa-defaire="${esc(cle)}"`, `↶ ${esc(T('Annuler'))}`)}</span>`;
        if (S.ro && !['aller', 'copier'].includes(a.a)) return ''; if (S.ex && !['aller', 'copier', 'lire', 'moi'].includes(a.a)) return btn('disabled', `${g[0]} ${esc(a.t || T(g[1]))}`);
        if (a.a === 'lire') { const d = K.avoir(a.cle); return d && K.toutes().includes(d) ? btn(`data-apa-go="${esc(cle)}"`, `${d.ico} ${esc(a.t || nom(d))}`) : ''; } if (a.a === 'aller' && !peutAller(a.aller || a)) return '';
        if (a.a === 'piste' && dansEnquete(S, a.t)) return `<span class="apa-w is-fait"><span>✓ ${esc(T('Piste ouverte'))} : ${esc(a.t)}</span></span>`;
        const l = a.a === 'piste' ? (a.t ? T('Piste : {t}', {t: a.t}) : T(g[1])) : a.t && a.a !== 'regarde' ? a.t : T(g[1]); return btn(`data-apa-go="${esc(cle)}"${a.p ? ` title="${esc(a.p)}"` : ''}`, `${a.i && a.a === 'moi' && typeof a.i === 'string' ? esc(a.i) : g[0]} ${esc(l)}`);
    }
    const dansEnquete = (S, t) => !!t && arr(obj(S.host?.H?.ctx?.()).items).some(i => plat(i.title) === plat(t));
    function carte(S, ctx, c) {
        const e = obj(S.etat[c.id]); if (e.non) return `<article class="apa-c is-non" data-apa-c="${esc(c.id)}"><header><b>${esc(c.titre)}</b><span class="apa-st">${esc(T('Non merci'))}</span></header>${S.ro ? '' : `<p class="apa-row">${btn(`data-apa-oui="${esc(c.id)}"`, `↩ ${esc(T('Reprendre'))}`)}</p>`}</article>`;
        const ks = clesDe(c), W = [], G = []; c.actions.forEach((a, i) => (ECRITS.includes(a.a) ? W.push(ecrireHtml(S, ctx, c, a, ks[i])) : G.push(gesteHtml(S, ctx, c, a, ks[i])))); const g = G.filter(Boolean).join('');
        return `<article class="apa-c is-${c.degre}" data-apa-c="${esc(c.id)}"><header><b>${esc(c.titre)}</b>${S0.tag(c.degre)}</header>${c.phrase ? `<p>${esc(c.phrase)}</p>` : ''}${c.preuve && settings().preuve ? `<p class="apa-pr"><b>${esc(T('Écrit dans l’archive'))}</b> · ${esc(c.preuve)}</p>` : ''}${e.note ? `<p class="apa-note">📝 ${esc(e.note)}</p>` : ''}${W.join('')}${g || !S.ro ? `<div class="apa-row">${g}${S.ro ? '' : btn(`data-apa-plus="${esc(c.id)}" aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Plus d’actions'))}"`, '⋯', 'icon-button apa-dots')}</div>` : ''}</article>`;
    }
    const modeles = m => arr(Array.isArray(m) ? m : [m]).filter(x => x && typeof x === 'object');
    const sur = (fn, d = null) => { try { return fn(); } catch (e) { console.error('archives', e); return d; } };
    const dessinsDe = S => (typeof S.def.dessin === 'function' ? modeles(sur(() => S.def.dessin(K.valeurs(S.def, S.v, S.ctx), S.ctx))) : []);
    const dessinHtml = (S, m, i, cle = 'd') => { const w = Math.max(250, (S.w || 520) - 2), s = K.dessinSvg?.(m, {w, fs: Math.max(12, settings().size - 1)}); return s?.svg ? `<figure class="apa-des">${s.svg}${S.ro ? '' : `<p class="apa-row">${btn(`data-apa-refaire="${cle}${i}"`, `🎨 ${esc(T('Refaire le dessin'))}`)}${btn(`data-apa-page="${cle}${i}"`, `📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}`)}</p>`}</figure>` : ''; };
    const registre = S => (settings().registre && typeof S.def.registre === 'function' ? sur(() => K.registreHtml(S.def.registre(K.valeurs(S.def, S.v, S.ctx), S.ctx)), '') || '' : '');
    const refS = S => refOf(S.src), phraseRef = S => { const r = refS(S); return r ? `${S.r.phrase} (${r}.)` : S.r.phrase; };
    /** le résultat d'un « ＋ En plus » : des lignes, un dessin, des actions, comme une conclusion */
    function plusHtml(S, ctx, k, x) {
        const r = obj(x.r), l = arr(r.lignes).slice(0, 300);
        return `<section class="apa-x" data-apa-x="${esc(k)}"><header class="apa-one-h"><h4>${esc(r.titre || x.t)}</h4>${btn(`data-apa-x0="${esc(k)}" aria-label="${esc(T('Fermer'))}"`, '×', 'icon-button')}</header>${x.wait ? (UI().spinner?.(T('Je cherche…'), {inline: true}) || '') : ''}${x.err ? note('error', x.err) : ''}${r.texte ? `<p>${esc(r.texte)}</p>` : ''}${l.length ? `<ul class="apa-xl">${l.map((y, i) => { const c = {id: `x-${k}-${i}`.slice(0, 39), degre: y.degre && K.DEGRES[y.degre] ? y.degre : 'voir', titre: y.t || '', phrase: y.p || '', preuve: '', actions: arr(y.actions).filter(a => K.ACTIONS.includes(a?.a))}; x.c = x.c || {}; x.c[c.id] = c; const ks = clesDe(c); return `<li><span class="apa-xt">${y.annee ? `<time>${esc(y.annee)}</time> ` : ''}${y.person_id ? btn(`data-apa-fiche="${Number(y.person_id)}"`, esc(y.t || ''), 'table-link') : `<b>${esc(y.t || '')}</b>`}${y.degre ? ` ${S0.tag(y.degre)}` : ''}</span>${y.p ? `<span>${esc(y.p)}</span>` : ''}${c.actions.length ? `<div class="apa-xa">${c.actions.map((a, j) => (ECRITS.includes(a.a) ? ecrireHtml(S, ctx, c, a, ks[j]) : gesteHtml(S, ctx, c, a, ks[j]))).join('')}</div>` : ''}</li>`; }).join('')}</ul>` : !x.wait && !x.err && !r.texte && !modeles(r.dessin).length ? `<p class="muted">${esc(r.vide || T('Rien trouvé.'))}</p>` : ''}${modeles(r.dessin).map((m, i) => dessinHtml(S, m, i, `x${k}|`)).join('')}</section>`;
    }
    const enPlus = S => arr(S.def.enplus).filter(x => x?.k && typeof x.faire === 'function' && (!x.si || sur(() => x.si(K.valeurs(S.def, S.v, S.ctx), S.ctx), false)));
    /** tout ce qui sort de la ligne : la même chose dans la fenêtre et dans un bloc */
    function droite(S, {bloc = false} = {}) {
        const s = settings(), ctx = S.ctx = ctxDe(S), r = S.r = K.lancer(S.def, S.v, ctx), l = r.conclusions.filter(c => s.montrer !== 'sur' || S.toutes || c.degre === 'sur'), caches = r.conclusions.length - l.length; if (r.erreur) console.error('archives', S.def.cle, r.erreur);
        const vals = new Set(r.conclusions.flatMap(c => clesDe(c).map(k => `${c.id}|${k}`))); [...S.ticks].forEach(t => { if (!vals.has(t) && !t.startsWith('x-')) S.ticks.delete(t); });
        if (s.ecrire === 'sur' && !S.id && !S.ex) r.conclusions.filter(c => c.degre === 'sur').forEach(c => { const ks = clesDe(c); c.actions.forEach((a, i) => { const t = `${c.id}|${ks[i]}`; if (!K.ECRIT.includes(a.a) || S.auto.has(t)) return; const w = qui(S, ctx, c, ks[i], a, ['lien', 'personne'].includes(a.a) ? 'de' : 'qui'); if (!w.id) return; const dj = a.a === 'evt' && UNIQUE.includes(a.tag) ? S.deja.get(dejaCle(w, a, a.avec !== undefined ? qui(S, ctx, c, ks[i], a, 'avec') : null)) : {state: 'new'}; if (!dj) return; S.auto.add(t); if (['new', 'fill'].includes(dj.state)) S.ticks.add(t); }); });
        const n = S.ticks.size, pistes = l.filter(c => !obj(S.etat[c.id]).non).flatMap(c => { const ks = clesDe(c); return c.actions.map((a, i) => (a.a === 'piste' && !obj(obj(S.etat[c.id]).f)[ks[i]] && !dansEnquete(S, a.t) ? `${c.id}|${ks[i]}` : '')).filter(Boolean); }), xs = S.ex ? arr(S.def.enplus).filter(x => x?.k && typeof x.faire === 'function') : enPlus(S), peut = new Set(enPlus(S).map(x => x.k)), des = s.dessin ? dessinsDe(S) : [];
        const bar = S.ro || S.ex ? '' : `${n ? `<div class="apa-bar">${btn('data-apa-ranger', `✓ ${esc(T('Ranger ce que j’ai coché ({n})', {n}))}`, 'button small')}</div>` : ''}${pistes.length > 1 ? `<div class="apa-row">${btn('data-apa-pistes', `🧭 ${esc(T('Ouvrir les {n} pistes', {n: pistes.length}))}`)}</div>` : ''}`;
        const src = arr(S.def.sources), dj = arr(S.def.deja);
        demanderDeja(S);
        return nb(`${bloc ? registre(S) : ''}${bloc ? '' : `<h3 class="apa-h">${esc(T('Ce que l’app en déduit'))}</h3>`}<div class="apa-cs">${l.map(c => carte(S, ctx, c)).join('') || `<p class="muted">${esc(T('Recopie la ligne : l’app dit ici ce qu’elle prouve.'))}</p>`}</div>${r.note ? `<p class="apa-n">${esc(r.note)}</p>` : ''}${caches > 0 ? `<p class="muted">${esc(plural(caches, 'conclusion pas sûre est cachée.', 'conclusions pas sûres sont cachées.'))} ${btn('data-apa-toutes', esc(T('Montrer')), 'table-link')}</p>` : ''}${bar}
            ${des.map((m, i) => dessinHtml(S, m, i)).join('')}
            ${r.phrase && s.phrase ? `<div class="apa-phr"><small>${esc(T('La phrase prête pour ton rapport'))}</small><p>${esc(r.phrase)}</p><p class="apa-row">${btn('data-apa-copie', `📋 ${esc(T('Copier avec sa source'))}`)}${S.ro || S.ex ? '' : btn('data-apa-mettre', `📍 ${esc(T('Mettre dans…'))}`)}</p></div>` : ''}
            ${bloc && refS(S) ? `<p class="apa-ref">📎 ${esc(refS(S))}</p>` : ''}${bloc ? imageHtml(S) : ''}
            ${s.enplus && xs.length && !S.ro ? `<div class="apa-ep"><h4 class="apa-int">＋ ${esc(T('En plus'))}</h4><div class="apa-row">${xs.map(x => btn(peut.has(x.k) ? `data-apa-ep="${esc(x.k)}"` : `disabled title="${esc(T('Avec une vraie fiche'))}"`, `${esc(x.i || '＋')} ${esc(T(x.t))}`)).join('')}</div></div>` : ''}${[...S.plus].map(([k, x]) => plusHtml(S, ctx, k, x)).join('')}
            ${s.deja && dj.length && !bloc ? pli(S, 'deja', T('Déjà dans l’app, réutilisé'), `<ul class="apa-ul">${dj.map((x, i) => `<li><b>${esc(T(x.t))}</b>${x.p ? ` : ${esc(T(x.p))}` : ''}${x.aller && peutAller(x.aller, S) ? ` ${btn(`data-apa-deja="${i}"`, `↗ ${esc(T('Ouvrir'))}`, 'table-link')}` : ''}</li>`).join('')}</ul>`) : ''}
            ${s.sources && src.length ? pli(S, 'srcs', T('D’où viennent ces règles'), `<ul class="apa-ul">${src.map(x => `<li>${(t => (x.url && UI().extLink ? UI().extLink(x.url, t) : esc(t)))(T(x.t) + (x.art ? `, ${T(x.art)}` : ''))}${x.sur === false ? ` <small>? ${esc(T('à vérifier'))}</small>` : ''}</li>`).join('')}</ul>`) : ''}`);
    }
    /** 🎛️ Tu règles : les réglages de cette archive, simples puis avancés ; tout se refait aussitôt */
    function reglagesHtml(S) {
        const l = arr(S.def.reglages); if (!l.length) return ''; const m = R(S.def), T0 = {...S, uid: `${S.uid}r`, ro: false}, un = f => (f.t === 'lignes' ? '' : champ(T0, f, m[f.k], `R.${f.k}`)), a = l.filter(f => !f.av && !f.regle), b = l.filter(f => f.av || f.regle), tab = l.some(f => f.t === 'lignes');
        return `${pli(S, 'regl', T('🎛️ Tu règles'), `<div class="apa-champs">${a.map(un).join('')}</div>${b.some(f => f.t !== 'lignes') || tab ? pli(S, 'regla', T('⚙️ Réglages avancés'), `<div class="apa-champs">${b.map(un).join('')}</div>${tab ? `<p class="apa-row">${btn('data-apa-mots', `⚙️ ${esc(T('Mes listes'))}`)}</p>` : ''}`) : ''}<p class="apa-row">${btn('data-apa-r0', `↺ ${esc(T('Remettre comme au départ'))}`)}</p>`)}`;
    }

    /* ═════════ garder ═════════ */
    /** ce que la lecture a dit, gardé avec elle : la fiche, les listes et le plan de recherche le montrent sans rien recalculer */
    function resume(S) {
        const c = S.r?.conclusions || []; return {ico: S.def.ico, nom: nom(S.def), phrase: S.r?.phrase || '', l: c.map(x => ({id: x.id, d: x.degre, t: x.titre, p: x.phrase})), f: c.flatMap(x => x.actions.filter(a => a.a === 'fermer').map(a => ({id: x.id, t: a.t || '', p: a.p || ''}))), o: c.flatMap(x => x.actions.filter(a => a.a === 'piste').map(a => ({id: x.id, t: a.t || '', p: a.p || ''})))};
    }
    async function garder(S, o = {}) {
        S.ctx = ctxDe(S); S.r = K.lancer(S.def, S.v, S.ctx); if (!S.id) for (const x of arr(sur(() => S.def.aussi?.(K.valeurs(S.def, S.v, S.ctx), S.ctx)))) if (x?.id && x.id !== S.pid && !S.aussi.some(y => y.id === x.id)) S.aussi.push({id: x.id, n: x.n || ''}); // la première fois : les autres fiches où cette archive se montre aussi
        const src = {...S.src, ...(S.terre ? {terre: S.terre} : {})}; delete src.f; delete src.ft;
        const etait = S.id, r = await post({op: 'save', ...(S.id ? {id: S.id} : {}), cle: S.def.cle, person_id: S.pid || 0, mate_id: S.mate || 0, place_id: S.place || 0, ...(S.id ? {} : {investigation_id: S.inv || 0, digest_id: Number(S.digest?.id) || 0}), aussi: S.aussi.map(x => x.id), title: S.title.trim(), ou: S.ou, v: K.valeurs(S.def, S.v, S.ctx), src, resume: resume(S)});
        S.id = r.row.id; S.etat = obj(r.row.etat);
        if (settings().fermer === 'sur' && !etait) for (const c of S.r.conclusions) if (c.degre === 'sur' && c.actions.some(a => a.a === 'fermer')) { const e = await post({op: 'etat', id: S.id, c: c.id, ferme: 1}); S.etat = obj(e.row.etat); }
        S.ecrit = true; await o.onSave?.(r.row, nom(S.def)); S0.refill(S.id); return r;
    }
    const trouve = (S, cle) => { const [id, k] = String(cle).split('|'), c = arr(S.r?.conclusions).find(x => x.id === id) || [...S.plus.values()].map(x => obj(x.c)[id]).find(Boolean); if (!c) return null; const i = clesDe(c).indexOf(k); return i < 0 ? null : {c, a: c.actions[i], k}; };
    /** l'action, dite au serveur (lib/ranger_dest.php) */
    function item(S, c, a, k) {
        const ctx = S.ctx, b = {title: a.t || c.titre, text: a.p || c.phrase, quote: S.src.dit || c.preuve || '', degree: DEGRE[c.degre]}, pers = (w, x = {}) => { if (w.id) return {person_id: w.id}; const n = K.nom(w.n || ''); return {person: {first: x.first || n.first || '', last: x.last || n.last || '', gender: x.gender || ''}}; }, rel = w => { const p = pers(w); return p.person_id ? {related_id: p.person_id} : {related: p.person}; };
        const w = qui(S, ctx, c, k, a, ['lien', 'personne'].includes(a.a) ? 'de' : 'qui'), l = lieuDe(a), conflit = S.choix[`${c.id}|${k}|conflit`];
        switch (a.a) {
            case 'evt': return {...b, dest: 'evt', ...pers(w, {gender: a.gender}), event: {tag: a.tag || 'EVEN', date: String(a.date || ''), ...(l.id ? {place_id: l.id} : l.n ? {place: l.n} : {}), text: [a.t && !EVT[a.tag] ? a.t : '', a.p || c.phrase].filter(Boolean).join('. '), ...(a.tag === 'EVEN' || !EVT[a.tag] ? {title: a.t || c.titre} : {})}, ...(a.avec !== undefined ? {...rel(qui(S, ctx, c, k, a, 'avec')), relation: 'spouse'} : {}), ...(conflit ? {conflict: conflit} : {})};
            case 'personne': { const n = K.nom(a.n || ''); return {...b, dest: 'personne', person: {first: a.first || n.first || '', last: a.last || n.last || '', gender: a.gender || '', birth: String(a.birth || ''), death: String(a.death || ''), occupation: a.metier || ''}, ...(a.lien && (w.id || w.neuf) ? {...rel(w), relation: a.lien} : {})}; }
            case 'lien': return {...b, dest: 'lien', ...pers(w), ...rel(qui(S, ctx, c, k, a, 'avec')), relation: a.lien || 'parent'};
            case 'nom': return {...b, dest: 'nom', ...pers(w), variant: {last: a.last || '', first: a.first || ''}, text: a.p || refS(S)};
            default: return {...b, dest: a.a, ...pers(w), ...(S.inv && a.a !== 'note' ? {investigation_id: S.inv} : {})};
        }
    }
    const apres = async S => { S.ecrit = true; if (S.host?.host === 'fiche') await ext.refreshView?.(); };
    const maj = (S, row) => { if (row) S.etat = obj(row.etat); S.deja.clear(); S0.refill(S.id); S.peindre?.(); };
    /** « Ranger ce que j'ai coché » : tout ou rien ; « ↶ Annuler » reprend exactement ce qui a été écrit */
    async function ranger(S, list = null) {
        const l = list || [...S.ticks].map(t => { const x = trouve(S, t); if (!x) return null; const w = S.choix[`${t}|conflit`], dj = x.a.a === 'evt' ? S.deja.get(dejaCle(qui(S, S.ctx, x.c, x.k, x.a), x.a, x.a.avec !== undefined ? qui(S, S.ctx, x.c, x.k, x.a, 'avec') : null)) : null; return dj?.state === 'other' && (!w || w === 'fiche') ? null : {c: x.c.id, k: x.k, it: item(S, x.c, x.a, x.k)}; }).filter(Boolean);
        if (!l.length) { toast(T('Rien à ranger : sa fiche reste comme elle est.')); S.ticks.clear(); S.peindre?.(); return true; }
        if (!S.id) await garder(S, S.o || {}); const r = await post({op: 'do', id: S.id, list: l}); S.ticks.clear(); maj(S, r.row); const n = r.done.length;
        const defaire = async () => { const u = await post({op: 'undo', id: S.id, list: l.map(x => ({c: x.c, k: x.k}))}); maj(S, u.row); if (arr(u.kept).length) toast(T('Gardé : {l}', {l: u.kept.join(' · ')})); await apres(S); };
        undoToast(n === 1 ? T('Rangé : {t}', {t: r.done[0].label || T('fait')}) : T('{n} choses rangées', {n}), {undo: defaire, redo: async () => { await ranger(S, l); }}); await apres(S); return true;
    }
    /** la première piste fermée d'un bloc d'enquête : « 🗑 Ce que j'ai écarté et pourquoi » vient se poser après lui (une seule fois, lib/fisc_deces.php fd_bin_block) */
    function ecarter(S) { const h = S.host; if (h?.host !== 'enquete' || !h.ref || !h.H?.getC || !h.H.saveC) return; const c = h.H.getC(h.ref); if (c && !c.bin && !c.ferme) h.H.saveC(h.ref, x => { x.ferme = 1; }, '', {quiet: true}); }
    async function etat(S, c, o, msg) {
        if (!S.id) await garder(S, S.o || {}); const r = await post({op: 'etat', id: S.id, c, ...o}); maj(S, r.row); if (o.ferme) ecarter(S); const was = obj(r.was), back = Object.fromEntries(Object.keys(o).map(k => [k, was[k] ?? (k === 'note' ? '' : 0)]));
        if (msg) undoToast(msg, {undo: async () => { const u = await post({op: 'etat', id: S.id, c, ...back}); maj(S, u.row); }, redo: async () => { const u = await post({op: 'etat', id: S.id, c, ...o}); maj(S, u.row); }});
    }

    /* ═════════ 4. les gestes ═════════ */
    const kinds = () => ext.diagramRender?.KINDS || {};
    const partie = (m, t) => () => { const st = A().state || {}; if (t) st[`${m}Tab`] = {battues: 'battue'}[t] || t; if (m === 'enquetes') st.currentInvestigationId = 0; return A().openCustomScreen?.(`module:${m}`); };
    /** les outils cités par les lectures, par leur nom ; null : pas dans cette app, donc pas de bouton. true : l'écran change (la fenêtre se ferme) */
    function outil(k, S) {
        const tr = x => (ext.tresors?.open ? [() => ext.tresors.open(x), true] : null), li = x => [() => A().openCustomScreen?.(`list:${x}`), true], conv = ext.autrefois?.open ? [() => ext.autrefois.open(), false] : null, dia = kind => (ext.openDiagramEditor ? [() => ext.openDiagramEditor(null, {...(kind ? {kind} : {}), onClose: () => {}}), false] : null), pid = Number(S?.pid) || 0;
        const L = {transcription: ext.shortcuts?.openTarget ? [() => ext.shortcuts.openTarget('tool:transcription', {}), true] : null, autrefois: conv, monnaies: conv, mesures: conv, silhouettes: kinds().conscripts ? dia('conscripts') : null, diagrammes: dia(''), 'guide-matricule': tr('guide-matricule'), orphelins: tr('orphelins-famille'), veuvage: tr('veuvage-remariage'), echelle: tr('place-societe'), tresors: [partie('tresors'), true],
            dispense: ext.lotO?.open ? [() => ext.lotO.open('dispense'), true] : null, notaires: ext.atelierRegistre?.openNotaires ? [() => ext.atelierRegistre.openNotaires(), false] : null, jumeaux: [partie('enquetes', 'atelier'), true], temoins: li('cited_names'), cotes: li('cotes'), courriers: li('courriers'), regarde: ext.regardeLa?.open ? [() => ext.regardeLa.open({person: pid}), false] : null, ou_chercher: pid && ext.ouChercher?.openPerson ? [() => ext.ouChercher.openPerson(pid), true] : null};
        return L[{'actes-jumeaux': 'jumeaux', 'ou-chercher': 'ou_chercher'}[k] || k] || null;
    }
    const BLOCS = {evenements: 'events', 'parcours-soldat': 'military'};
    const vers = v => { const o = obj(v); return o.outil === 'parcours-soldat' ? {bloc: 'military'} : o.module === 'depouillements' ? {liste: 'depouillements'} : o; };
    /** peut-on y aller ? un écran qui n'existe pas, ou que cette personne ne peut pas ouvrir, ne montre pas de bouton */
    function peutAller(v, S) { const o = vers(v), F = ext.shortcuts?.validTarget, ok = t => !!A().openCustomScreen && (F ? !!F(t) : true); return !!((o.liste && ok(`list:${o.liste}`)) || (o.bloc && Number(o.person || (!S?.ex && S?.pid))) || (o.module && ok(`module:${o.module}`)) || (o.reglage && A().setModule) || (o.lire && K.avoir(o.lire)) || (o.outil && outil(o.outil, S))); }
    async function aller(v, S) {
        const o = vers(v), st = A().state || {}, fermeTout = () => document.querySelectorAll('dialog[open]').forEach(d => d.close());
        if (o.outil) { const f = outil(o.outil, S); if (!f) return toast(T('Cet écran n’est pas dans l’app.'), 'error'); if (f[1]) fermeTout(); return f[0](); }
        if (o.lire) return open({cle: o.lire, v: o.v, person: S?.pid}); fermeTout();
        if (o.liste) return A().openCustomScreen?.(`list:${o.liste}`); if (o.reglage) return A().openCustomScreen?.(`maint:${o.reglage}`);
        if (o.module) return partie(o.module, o.onglet)();
        if (o.bloc) { const id = Number(o.person || S?.pid), k = BLOCS[o.bloc] || o.bloc; if (!id) return; if (st.module !== 'personnes' || Number(st.currentPersonId) !== id) await A().openPersonById?.(id);
            for (let i = 0; i < 40; i++) { const b = document.querySelector(`#workspace [data-pblock="${CSS.escape(k)}"]:not([hidden])`); if (b) { if (!window.LCNDA_SECTIONS?.revealBlock?.(k)) b.scrollIntoView({block: 'start'}); return; } await new Promise(r => setTimeout(r, 100)); } toast(T('Ce bloc n’est pas montré sur cette fiche : « ＋ Ajouter un bloc » le remet.')); }
    }
    const chaud = async (el, fn) => { if (el) el.disabled = true; try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { if (el?.isConnected) el.disabled = false; } };
    /** dans quelle enquête ? la sienne si elle est ouverte là, sinon une au choix ou une nouvelle */
    async function enquete(S, titre) {
        if (S.inv) return S.inv; const C = ext.connexions; if (!C?.chooseInvestigation) return 0; const c = await C.chooseInvestigation({personId: S.pid, title: T('Dans quelle enquête ?'), items: [{}], allowNew: true, all: true, pickItem: false, newTitle: titre || nom(S.def)}); if (!c) return 0;
        if (c.create) { const r = await A().api('save_investigation', {}, {method: 'POST', body: {person_id: S.pid || c.person_id, title: c.title || titre || nom(S.def), status: 'open'}}); return Number((r?.result ?? r)?.id) || 0; } return Number(c.investigation_id) || 0;
    }
    async function pister(S, l, inv) {
        const H = S.host?.H; if (H?.addPiste && inv === S.inv && l.length === 1) { const {a} = l[0]; H.addPiste({kind: 'lead', title: a.t || l[0].c.titre, url: a.url || '', notes: a.p || ''}); S.peindre?.(); return; }
        if (!S.pid && !inv) return toast(T('Choisis d’abord la personne : la piste va sur sa fiche ou dans une enquête.'), 'error');
        await ranger(S, l.map(({c, a, k}) => ({c: c.id, k, it: {dest: 'piste', person_id: S.pid, ...(inv ? {investigation_id: inv} : {}), title: a.t || c.titre, text: a.p || c.phrase, quote: '', degree: DEGRE[c.degre], ...(a.fort ? {priority: 'high'} : {}), ...(a.url ? {ref: {url: a.url}} : {})}})));
    }
    function ouvrirPistes(S, el, l) {
        if (S.inv) return chaud(el, () => pister(S, l, S.inv));
        UI().menuAt(el, [{icon: '🕵️', label: T('Dans une enquête…'), run: () => chaud(null, async () => { const i = await enquete(S, l[0].a.t); if (i) await pister(S, l, i); })}, {icon: '👤', label: T('Dans les pistes de sa fiche'), disabled: !S.pid, run: () => chaud(null, () => pister(S, l, 0))}], {title: l.length > 1 ? T('Ouvrir les {n} pistes', {n: l.length}) : T('Ouvrir la piste')});
    }
    const lettre = (S, x) => ext.openDialog({eyebrow: T('COURRIER'), title: `✉️ ${T('La lettre prête à partir')}`, submitLabel: T('Garder dans le registre de courriers'), body: `<div class="apa apa-champs"><label class="apa-f is-large"><span class="apa-lab">${esc(T('À qui'))}</span><input name="to" maxlength="300" value="${esc(x.a.aqui || '')}"></label><label class="apa-f is-large"><span class="apa-lab">${esc(SENS('Objet', 'subject'))}</span><input name="title" maxlength="300" value="${esc(x.a.objet || x.a.t || '')}"></label>${(window.LCNDA_I18N?.lang || 'fr') === 'fr' ? '' : `<p class="apa-aide-t is-large">ℹ️ ${esc(T('Ce courrier est écrit en français : il part dans une mairie ou un service d’archives en France.'))}</p>`}<label class="apa-f is-large"><span class="apa-lab">${esc(T('La lettre'))}</span><textarea name="text" rows="12" maxlength="6000">${esc(x.a.lettre || '')}</textarea></label><p class="apa-row is-large">${btn('data-apa-cl', `📋 ${esc(T('Copier'))}`)}</p></div>`,
        onOpen: d => d.querySelector('[data-apa-cl]').addEventListener('click', () => copier(d.querySelector('[name="text"]').value)), onSubmit: async f => { await ranger(S, [{c: x.c.id, k: x.k, it: {dest: 'courrier', person_id: S.pid, to: f.elements.to.value, title: f.elements.title.value, text: f.elements.text.value}}]); }});
    async function copier(t) { try { await navigator.clipboard.writeText(t); toast(T('Copié')); } catch (_) { toast(T('La copie n’a pas marché : sélectionne le texte et copie-le.'), 'error'); } }
    const donnee = (S, c) => ({kind: 'datum', title: (c ? c.titre : nom(S.def)).slice(0, 300), value: (c ? c.phrase : phraseRef(S)).slice(0, 4000), data: {source: refS(S)}, origin: {kind: 'person', id: S.pid || 0, person_id: S.pid || 0, label: [nom(S.def), refS(S)].filter(Boolean).join(', ').slice(0, 280)}});
    async function agir(S, x, el) {
        const {c, a, k} = x;
        switch (a.a) {
            case 'piste': return ouvrirPistes(S, el, [x]); case 'copier': return copier(a.p || a.t || `${c.titre}. ${c.phrase}`); case 'courrier': return lettre(S, x);
            case 'fermer': return chaud(el, () => etat(S, c.id, {ferme: 1, ouvert: 0}, T('Piste fermée : {t}', {t: a.t || c.titre})));
            case 'regarde': { const q = [a.q, a.lieu?.n].filter(Boolean).join(' '); return ext.regardeLa?.open?.({person: S.pid || 0, act: a.acte || '', ...(q ? {q} : {}), from: a.y1 || '', to: a.y2 || ''}); }
            case 'lire': return open({cle: a.cle, v: a.v, person: a.personne ?? S.pid, mate: S.mate, place: S.place, inv: S.inv, src: {arch: S.src.arch}}); case 'aller': return aller(a.aller || a, S);
            case 'vu': return chaud(el, async () => { const i = await enquete(S, a.t); if (!i) return; if (!S.id) await garder(S, S.o || {}); const o = {op: 'vu', id: S.id, c: c.id, k, investigation_id: i, repository: a.ou || S.src.arch || '', cote: a.cote || S.src.cote || '', year_from: Number(a.y1) || 0, year_to: Number(a.y2) || 0, note: a.p || c.phrase}, r = await post(o); maj(S, r.row); undoToast(T('Noté dans « 🚫 Recherches sans résultat »'), {undo: async () => { const u = await post({op: 'undo', id: S.id, list: [{c: c.id, k}]}); maj(S, u.row); }, redo: async () => maj(S, (await post(o)).row)}); });
            case 'moi': return chaud(el, async () => { const r = await a.faire?.(K.valeurs(S.def, S.v, S.ctx), S.ctx, apiDe(S)); if (r && typeof r === 'object' && (r.titre || r.lignes || r.texte || r.dessin)) { S.plus.set(k, {t: a.t || c.titre, r}); S.peindre?.(); } });
        }
        return ECRITS.includes(a.a) ? chaud(el, () => ranger(S, [{c: c.id, k, it: item(S, c, a, k)}])) : null;
    }
    async function choisirFiche(S, cle) { const it = await P().openPicker({kind: 'person', title: T('Sur quelle fiche ?'), animals: false}); if (!it || !Number(it.id)) return; S.choix[cle] = {id: Number(it.id), n: it.title || it.name || ''}; S.peindre?.(); }
    function menuCarte(S, el, id) {
        const c = arr(S.r?.conclusions).find(x => x.id === id); if (!c) return; const C = ext.connexions, e = obj(S.etat[id]);
        UI().menuAt(el, [{icon: '📋', label: T('Copier'), run: () => copier(`${c.titre}. ${c.phrase}${refS(S) ? ` (${refS(S)}.)` : ''}`)}, ...(S.ex ? [] : [C?.take ? {icon: '🧺', label: T('Mettre dans le panier'), run: () => C.take([donnee(S, c)], {anchor: el})} : null, C?.putInto ? {icon: '📍', label: T('Mettre dans…'), run: () => C.putInto([donnee(S, c)], {anchor: el})} : null,
            {icon: '📝', label: e.note ? T('Changer ma note') : T('Ajouter une note'), run: () => ext.openDialog({eyebrow: c.titre.toUpperCase().slice(0, 60), title: T('Ma note'), submitLabel: T('Enregistrer'), body: `<label>${esc(T('Ma note sur cette conclusion'))}<textarea name="n" rows="4" maxlength="1000">${esc(e.note || '')}</textarea></label>`, onSubmit: f => etat(S, id, {note: f.elements.n.value}, T('Note gardée'))})}, '-', {icon: '✕', label: T('Non merci'), help: T('la cacher ; tu pourras la reprendre'), run: () => chaud(null, () => etat(S, id, {non: 1}, T('« {t} » mise de côté', {t: c.titre})))}])].filter(Boolean), {title: c.titre});
    }

    /* ── ce que reçoit une lecture dans « ＋ En plus » ── */
    const docHtml = (t, h) => `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(t)}</title><style>@page{size:A4;margin:16mm}body{font:11pt/1.45 Inter,system-ui,sans-serif;color:#111;margin:0}h1{font-size:17pt;margin:0 0 8pt}h2{font-size:13pt;margin:12pt 0 4pt}table{width:100%;border-collapse:collapse}th,td{border:1px solid #111;padding:4pt 6pt;text-align:left;vertical-align:top}svg,img{max-width:100%}${ext.blocsCommuns?.reportCss || ''}</style></head><body><h1>${esc(t)}</h1>${h}</body></html>`;
    async function exporter(fichier, rows) {
        const l = arr(rows), head = l.length && !Array.isArray(l[0]) ? Object.keys(l[0]) : null, tab = head ? [head, ...l.map(x => head.map(h => x[h] ?? ''))] : l, n = String(fichier || 'lecture.csv'), csv = '\ufeff' + tab.map(r => r.map(x => A().csvCell(x)).join(';')).join('\r\n');
        const u = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})), a = document.createElement('a'); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast(T('Fichier prêt : {n}', {n}));
    }
    /** 🎨 le dessin devient un vrai diagramme : ses cases dans un tableau, ses couleurs, « 🎨 Refaire le dessin » */
    async function refaire(S, m, titre = '') {
        await window.LCNDA_LAZY?.load?.('archivesDessin'); const sp = m?.kind ? m : K.specDe?.(m); if (!sp || !ext.openDiagramEditor) return toast(T('Ce dessin ne peut pas devenir un diagramme.'), 'error');
        return ext.openDiagramEditor(null, {spec: copie(sp), name: titre || m.titre || nom(S.def), ...(S.pid ? {link: {type: 'person', id: S.pid}} : {}), onClose: () => {}}); // onClose : par-dessus la lecture ouverte, pas dans un onglet derrière elle
    }
    async function enPage(S, m) {
        await window.LCNDA_LAZY?.load?.('archivesDessin'); const sp = m?.kind ? m : K.specDe?.(m), go = ext.diagramPlus7?.toLayout, DR = ext.diagramRender; if (!sp || !go || !DR?.svg) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const x = {...copie(sp), o: {...sp.o, title: sp.o.title || nom(S.def), source: refOf(S.src)}}; return go(DR.svg({...x, o: {...x.o, title: '', source: ''}}, 900), x);
    }
    function apiDe(S) {
        return {ext, toast, undoToast, get, post: async (a, body) => { const r = await A().api(a, {}, {method: 'POST', body: body || {}}); return r?.result ?? r; }, demander: (q, p = {}) => get('apa_question', {q, p: JSON.stringify(p)}), imprimer: (t, h) => UI().printDocument?.(docHtml(t, h)), diagramme: (m, t) => refaire(S, m, t),
            ouvrir: (cle, v = {}, o = {}) => open({cle, v, person: o.personne ?? S.pid, mate: o.conjoint ?? 0, place: o.lieu ?? S.place, inv: S.inv}), aller: v => aller(v, S), action: a => { const c = {id: 'plus', degre: a.degre || 'voir', titre: a.t || '', phrase: a.p || '', preuve: '', actions: [a]}; return agir(S, {c, a, k: clesDe(c)[0]}, document.activeElement instanceof HTMLButtonElement ? document.activeElement : null); },
            personne: async id => { const r = await get('apa_ctx', {person: id}); return r.personne ? K.contexte(r).personne : null; }, choisir: async (kind, title) => { const it = await P().openPicker({kind, title, animals: false}); return it ? {id: Number(it.id) || 0, n: it.title || it.name || ''} : null; }, exporter,
            reglage: (k, v) => { regler(S.def.cle, k, v); S.peindre?.(true); }, valeurs: o => { const was = copie(S.v); Object.assign(S.v, copie(obj(o))); ids(S.def, S.v); S.peindre?.(true); undoToast(T('Lignes ajoutées à ta lecture'), {undo: async () => { S.v = was; S.peindre?.(true); if (S.bloc) await garder(S); }}); return S.bloc ? garder(S) : null; }};
    }
    async function lancerPlus(S, k) {
        const x = arr(S.def.enplus).find(y => y.k === k); if (!x) return; S.plus.set(k, {t: T(x.t), wait: true}); S.peindre?.(); let r = null, err = '';
        try { r = await x.faire(K.valeurs(S.def, S.v, S.ctx), S.ctx, apiDe(S)); } catch (e) { console.error('archives', e); err = e?.message || T('Cela n’a pas marché. Réessaie.'); }
        if (!r && !err) S.plus.delete(k); else S.plus.set(k, {t: T(x.t), r, err}); S.peindre?.();
    }
    const modeleDe = (S, cle) => { const x = /^x(.+)\|(\d+)$/.exec(cle); return x ? modeles(obj(S.plus.get(x[1])?.r).dessin)[Number(x[2])] : dessinsDe(S)[Number(cle.slice(1))]; };

    /* ═════════ les clics de droite : les mêmes dans la fenêtre et dans un bloc ═════════ */
    function clics(S, ev) {
        const t = ev.target.closest('button'); if (!t || t.disabled) return false; const d = t.dataset;
        if (d.apaGo) { const x = trouve(S, d.apaGo); if (x) agir(S, x, t); return true; } if (d.apaRanger !== undefined) { chaud(t, () => ranger(S)); return true; }
        if (d.apaPistes !== undefined) { ouvrirPistes(S, t, S.r.conclusions.filter(c => !obj(S.etat[c.id]).non).flatMap(c => { const ks = clesDe(c); return c.actions.map((a, i) => (a.a === 'piste' && !obj(obj(S.etat[c.id]).f)[ks[i]] && !dansEnquete(S, a.t) ? {c, a, k: ks[i]} : null)).filter(Boolean); })); return true; }
        if (d.apaDefaire) { const [c, k] = d.apaDefaire.split('|'); chaud(t, async () => { const u = await post({op: 'undo', id: S.id, list: [{c, k}]}); maj(S, u.row); toast(arr(u.kept).length ? T('Gardé : {l}', {l: u.kept.join(' · ')}) : T('Annulé')); await apres(S); }); return true; }
        if (d.apaRouvrir) { chaud(t, () => etat(S, d.apaRouvrir.split('|')[0], {ferme: 0, ouvert: 1}, T('Piste rouverte'))); return true; } if (d.apaOui) { chaud(t, () => etat(S, d.apaOui, {non: 0}, T('Conclusion reprise'))); return true; } if (d.apaPlus) { menuCarte(S, t, d.apaPlus); return true; }
        if (d.apaQui) { choisirFiche(S, d.apaQui); return true; } if (d.apaNeuve) { const p = d.apaNeuve.split('|'), x = trouve(S, `${p[0]}|${p[1]}`); if (x) { S.choix[d.apaNeuve] = {id: 0, n: qui(S, S.ctx, x.c, x.k, x.a, p[2]).n, neuf: true}; S.ticks.add(`${p[0]}|${p[1]}`); S.peindre?.(); } return true; }
        if (d.apaToutes !== undefined) { S.toutes = true; S.peindre?.(); return true; } if (d.apaCopie !== undefined) { copier(phraseRef(S)); return true; } if (d.apaMettre !== undefined) { ext.connexions?.putInto?.([donnee(S)], {anchor: t}); return true; } if (d.apaEp) { lancerPlus(S, d.apaEp); return true; } if (d.apaX0) { S.plus.delete(d.apaX0); S.peindre?.(); return true; }
        if (d.apaFiche) { document.querySelectorAll('dialog[open]').forEach(x => x.close()); A().openPersonById?.(Number(d.apaFiche)); return true; } if (d.apaDeja !== undefined) { aller(arr(S.def.deja)[Number(d.apaDeja)]?.aller, S); return true; } if (d.apaVoir !== undefined) { A().openLightbox?.([{id: Number(S.src.mid) || 0, filename: S.src.f, title: S.src.ft || refS(S), media_type: 'image'}], 0, S.ro); return true; }
        if (d.apaRefaire) { const m = modeleDe(S, d.apaRefaire); if (m) { const g = S.def.diagramme && d.apaRefaire === 'd0' ? sur(() => S.def.diagramme(K.valeurs(S.def, S.v, S.ctx), S.ctx)) : null; chaud(t, () => refaire(S, g || m, m.titre)); } return true; } if (d.apaPage) { const m = modeleDe(S, d.apaPage); if (m) chaud(t, () => enPage(S, m)); return true; }
        return false;
    }
    function coches(S, ev) { const t = ev.target, d = t.dataset || {}; if (d.apaTic) { if (t.checked) S.ticks.add(d.apaTic); else S.ticks.delete(d.apaTic); S.peindre?.(); return true; } if (d.apaConflit) { S.choix[`${d.apaConflit}|conflit`] = t.value; if (t.value === 'fiche') S.ticks.delete(d.apaConflit); else S.ticks.add(d.apaConflit); S.peindre?.(); return true; } return false; }
    /** redessine une partie sans perdre le curseur ni les plis ouverts */
    function poser(el, html) {
        if (!el || el._apa === html) return; el._apa = html; const a = document.activeElement, dedans = a && el.contains(a), sel = dedans ? ['data-apa-k', 'data-apa-s', 'data-apa-tic', 'data-apa-go', 'data-apa-ep', 'data-apa-plus', 'data-apa-conflit'].map(k => (a.hasAttribute(k) ? `[${k}="${CSS.escape(a.getAttribute(k))}"]${a.type === 'radio' || a.dataset.apaV ? `[value="${CSS.escape(a.value)}"]` : ''}` : '')).find(Boolean) : '', pos = dedans && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
        el.innerHTML = html; if (sel) { const b = el.querySelector(sel); if (b) { b.focus({preventScroll: true}); if (pos && b.setSelectionRange) try { b.setSelectionRange(...pos); } catch (_) {} } }
    }
    const plis = (S, root) => root.addEventListener('toggle', ev => { const d = ev.target.dataset?.apaD; if (!d) return; if (ev.target.open) S.ouvert.add(d); else S.ouvert.delete(d); }, true);

    /* ═════════ la fenêtre ═════════ */
    /** ce qu'un dépouillement donne déjà : la cote, la page, l'image, le lien */
    function srcDepot(r) {
        if (!r) return {}; const m = arr(r.media).find(x => String(x.media_type || 'image') === 'image' || /\.(jpe?g|png|webp|gif|avif)$/i.test(String(x.filename || '')));
        const p = arr(r.people).length === 1 ? r.people[0] : null, dit = p ? ['last_name', 'first_name', 'extra_info', 'personal_status', 'age_text', 'household_position', 'occupation', 'birth_place', 'nationality', 'notes'].map(k => String(p[k] || '').trim()).filter(Boolean).join(' · ') : '';
        return {arch: r.archive_service || '', cote: r.archive_reference || '', reg: r.register_title || r.title || '', page: String(r.apa_page || ''), img: r.apa_page ? '' : String(r.page_number || arr(r.pages)[0]?.number || ''), url: r.archive_url || '', mid: Number(m?.id) || 0, f: m?.filename || '', ft: m?.title || '', dit};
    }
    async function open(o = {}) {
        if (o.id) { let r = S0.row(o.id); if (!r) { await S0.rows({ids: o.id}); r = S0.row(o.id); } if (!r) return toast(T('Cette lecture n’existe plus.'), 'error'); const S = deRow(r); return S ? fenetre(S, o) : toast(T('Cette archive n’est pas dans l’app.'), 'error'); }
        if (!o.cle) return ext.archivesUi.choisir(o); const def = K.avoir(o.cle); if (!def || !K.toutes().includes(def)) return toast(T('Cette archive n’est pas dans l’app.'), 'error');
        return fenetre(neuf(def, {pid: Number(o.person) || 0, pn: o.personName || '', mate: Number(o.mate) || 0, place: Number(o.place) || Number(o.digest?.place_id) || 0, inv: Number(o.inv) || 0, digest: o.digest || null, terre: o.terre || null, src: {...srcDepot(o.digest), ...obj(o.src)}, v: ids(def, {...depart(def), ...copie(obj(o.v))}), donne: new Set(Object.keys(obj(o.v)))}), o);
    }
    function fenetre(S, o = {}) {
        S.o = o; const vide = !S.id; let win = null, dlg = null, champsForme = '', tm = 0;
        const outils = () => `<div class="apa-row apa-outils">${S.ex ? '' : btn('data-apa-ex', `💡 ${esc(T('Voir un exemple'))}`)}${S.ex ? '' : btn('data-apa-mod', `📐 ${esc(T('Modèles'))}`)}</div>`;
        const cote = () => { S.ctx = ctxDe(S); const g = win.querySelector('.apa-g'), f = forme(S, S.ctx); poser(g.querySelector('[data-apa-reg]'), registre(S)); if (f !== champsForme) { champsForme = f; const h = g.querySelector('[data-apa-champs]'); h._apa = ''; poser(h, nb(champsHtml(S, S.ctx))); } montrer(S, g); };
        const droit = () => { const h = win.querySelector('.apa-d'); S.w = Math.min(640, (h.clientWidth || 540) - 2); poser(h.querySelector('[data-apa-out]'), droite(S)); const b = dlg.querySelector('.modal-actions [type="submit"]'), n = S.ticks.size; if (b && !S.ex) b.textContent = n ? T('Enregistrer et ranger ({n})', {n}) : T('Enregistrer'); if (b) b.hidden = S.ex || vivante(S); const non = dlg.querySelector('.modal-actions [data-h-close]'); if (non) non.textContent = S.ex ? T('Fermer') : T('Annuler'); const n2 = {}; S.r.conclusions.forEach(c => { n2[c.degre] = (n2[c.degre] || 0) + 1; }); poser(win.querySelector('[data-apa-bref]'), `<span class="apa-row">${Object.keys(K.DEGRES).filter(k => n2[k]).map(k => `<span class="apa-st is-${k}">${K.DEGRES[k][0]} ${n2[k]}</span>`).join('')}</span><span>${esc(T('Ce que l’app en déduit'))} ↓</span>`); };
        S.peindre = (tout = false) => { if (!win?.isConnected) return; if (tout) champsForme = ''; cote(); droit(); if (tout) poser(win.querySelector('[data-apa-rg]'), nb(reglagesHtml(S))); };
        const plein = () => { champsForme = ''; win.querySelector('[data-apa-tete]').innerHTML = nb(quiHtml(S) + outils()); const pb = win.querySelector('[data-apa-pr]'); pb._apa = ''; poser(pb, S.ex ? '' : nb(preuveHtml(S) + rangHtml(S))); S.peindre(true); };
        const relire = () => { cancelAnimationFrame(tm); tm = requestAnimationFrame(() => { if (win.isConnected) { cote(); droit(); } }); };
        const recharger = async (tete = false) => { if (await contexte(S)) { if (!win.isConnected) return; if (vide && !S.rempli) remplir(); if (tete) plein(); else relire(); } };
        /** la fiche propose ce qu'elle sait déjà ; jamais par-dessus ce qui est écrit */
        const remplir = () => { if (typeof S.def.remplir !== 'function') return; const c = ctxDe(S), r = obj(sur(() => S.def.remplir(c), {})), d = depart(S.def); let n = 0; for (const [k, v] of Object.entries(r)) if (v !== '' && v != null && !(Array.isArray(v) && !v.length) && !S.donne?.has(k) && !S.touche?.has(k) && JSON.stringify(sansId(S.v[k])) === JSON.stringify(sansId(d[k]))) { S.v[k] = copie(v); n++; } ids(S.def, S.v); if (n) { S.rempli = true; champsForme = ''; } };
        const exemple = () => { S.vrai = {v: S.v, src: S.src, etat: S.etat, ticks: S.ticks}; S.ex = true; S.ticks = new Set(); S.etat = {}; S.plus.clear(); S.src = {arch: T('Archives départementales'), cote: '', reg: '', img: ''}; const c = ctxDe(S); S.v = ids(S.def, {...depart(S.def), ...copie(obj(sur(() => S.def.exemple(c), {})))}); plein(); };
        const reel = () => { if (!S.vrai) return dlg.close(); Object.assign(S, S.vrai, {ex: false, vrai: null}); S.plus.clear(); plein(); recharger(true); };
        dlg = ext.openDialog({eyebrow: T('LES ARCHIVES QUI PARLENT'), title: `${S.def.ico} ${nom(S.def)}`, wide: true, submitLabel: T('Enregistrer'), body: `<div class="apa apa-win${settings().etroit ? ' is-etroit' : ''}" style="${S0.look()}"><p class="apa-aide-t">${nb(esc(T(S.def.aide || '')))}</p><div data-apa-tete></div><button type="button" class="apa-bref" data-apa-bref></button><div class="apa-2"><section class="apa-g"><div data-apa-reg></div><div data-apa-champs></div><div data-apa-pr></div></section><section class="apa-d"><div data-apa-out></div><div data-apa-rg></div></section></div></div>`,
            ...(S.id ? {onDelete: async () => { await supprimer(S.id, S.title || nom(S.def)); return true; }} : {}),
            onSubmit: async () => { if (S.ex) return false; const n = S.ticks.size; await garder(S, o); if (n) await ranger(S); else toast(T('Lecture gardée')); return true; },
            onOpen: d => {
                win = d.querySelector('.apa-win'); plis(S, win); S.def.plus && win.querySelector('.apa-aide-t').insertAdjacentHTML('afterend', `<p class="apa-pc">${nb(`✓\u00a0${esc(T(S.def.plus))} · ✗\u00a0${esc(T(S.def.moins || ''))}`)}</p>`);
                win.addEventListener('input', ev => {
                    const t = ev.target, x = t.dataset; if (coches(S, ev)) return;
                    if (x.apaK) { const v = x.apaV ? null : t.type === 'checkbox' ? t.checked : t.value; if (x.apaK.startsWith('R.')) { const k = x.apaK.slice(2), f = arr(S.def.reglages).find(y => y.k === k); if (!f) return; regler(S.def.cle, k, x.apaV ? bascule(R(S.def)[k], t) : v); return relire(); } ecrire(S, x.apaK, v, t); (S.touche ||= new Set()).add(x.apaK.split('.')[0]); return relire(); }
                    if (x.apaS) { S.src[x.apaS] = t.value; return relire(); } if (x.apaT !== undefined) S.title = t.value; if (x.apaOu !== undefined) S.ou = t.value;
                });
                win.addEventListener('picker-change', ev => {
                    const {name, item: it} = obj(ev.detail), id = Number(it?.id) || 0, n = it?.title || it?.name || ''; if (!name) return;
                    if (name === 'aussi') { S.aussi = arr(ev.detail.items).map(x => ({id: Number(x.id), n: x.title || x.name || ''})).filter(x => x.id); return; }
                    if (name[0] === '@') { const k = name.slice(1); if (k === 'terre') S.terre = id ? {id, n} : null; else S[k] = id; if (k === 'pid') { S.pn = n; if (id !== Number(S.raw?.personne?.id)) S.mate = 0; } return recharger(true); }
                    ecrire(S, name, {id, n, ...(id && it.kind !== 'place' && ev.target.closest?.('[data-picker]')?.dataset.picker !== 'place' ? {kind: 'person'} : {})}); (S.touche ||= new Set()).add(name.split('.')[0]); relire(); recharger();
                });
                win.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.matches('input:not([type="checkbox"]):not([type="radio"])')) ev.preventDefault(); });
                win.addEventListener('click', async ev => {
                    const t = ev.target.closest('button'); if (!t || t.disabled) return; const x = t.dataset; if (clics(S, ev)) return;
                    if (x.apaAdd) { const f = champsDe(S, S.ctx).find(y => y.k === x.apaAdd), n = obj(typeof f?.neuf === 'function' ? sur(() => f.neuf(K.valeurs(S.def, S.v, S.ctx), S.ctx), {}) : {}); S.v[x.apaAdd] = [...arr(S.v[x.apaAdd]), {...Object.fromEntries(arr(f?.cols).filter(c => c.def !== undefined).map(c => [c.k, copie(c.def)])), ...n, id: uid()}]; cote(); droit(); const l = win.querySelectorAll(`[data-apa-li^="${CSS.escape(x.apaAdd)}."]`); l[l.length - 1]?.querySelector('input,select,textarea')?.focus(); return; }
                    if (x.apaRm !== undefined || x.apaMv) { const [k, id] = t.closest('[data-apa-li]').dataset.apaLi.split('.'), l = arr(S.v[k]).slice(), i = l.findIndex(r => r.id === id); if (i < 0) return; const was = S.v[k]; if (x.apaMv) { const j = i + Number(x.apaMv); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; } else l.splice(i, 1); S.v[k] = l; S.peindre(); if (!x.apaMv) undoToast(T('Ligne retirée'), {undo: async () => { S.v[k] = was; S.peindre(); }}); return; }
                    if (x.apaBref !== undefined) return win.querySelector('.apa-d').scrollIntoView({block: 'start', behavior: 'smooth'}); if (x.apaEx !== undefined) return exemple(); if (x.apaEx0 !== undefined) return reel(); if (x.apaMod !== undefined) return ext.archivesUi.modeles(S, t, () => plein()); if (x.apaMots !== undefined) return ext.archivesUi.reglerArchive(S.def.cle, () => S.peindre(true)); if (x.apaR0 !== undefined) { const was = settings().a; const a = {...was}; delete a[S.def.cle]; S0.save({a}); S.peindre(true); return undoToast(T('Réglages remis comme au départ'), {undo: async () => { S0.save({a: was}); S.peindre(true); }}); }
                    if (x.apaImg !== undefined) { const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return toast(T('Le choix des médias n’est pas disponible.'), 'error'); const it = await pick({types: ['image'], title: T('L’image de la ligne')}); if (it && Number(it.id)) { Object.assign(S.src, {mid: Number(it.id), f: it.filename || it.f || '', ft: it.title || ''}); refaitPreuve(); } return; }
                    if (x.apaImg0 !== undefined) { const was = {...S.src}; Object.assign(S.src, {mid: 0, f: '', ft: ''}); refaitPreuve(); undoToast(T('Image retirée de cette lecture'), {undo: async () => { S.src = was; refaitPreuve(); }}); }
                });
                const refaitPreuve = () => { const pb = win.querySelector('[data-apa-pr]'); pb._apa = ''; poser(pb, nb(preuveHtml(S) + rangHtml(S))); relire(); };
            }});
        dlg.classList.add('apa-dlg'); dlg.addEventListener('close', () => { if (S.ecrit && !S.host) ext.refreshView?.(); });
        if (vide && !S.pid && !S.place) remplir(); plein(); if (o.exemple) { exemple(); S.vrai = null; } else recharger(true); return dlg;
    }
    const bascule = (l, t) => (t.checked ? [...new Set([...arr(l), t.value])] : arr(l).filter(x => x !== t.value));
    function ecrire(S, path, v, t = null) {
        const [k, rid, c] = path.split('.'), pose = (o, key) => { o[key] = t?.dataset.apaV ? bascule(o[key], t) : v; }; if (!rid) return pose(S.v, k); const r = arr(S.v[k]).find(x => x.id === rid); if (r) pose(r, c);
    }
    /** les champs qui ne servent que dans un cas, et ce que l'app a lu d'une date */
    function montrer(S, root) {
        const V = K.valeurs(S.def, S.v, S.ctx), by = new Map(champsDe(S, S.ctx).map((f, i) => [cleDe(f, i), f]));
        root.querySelectorAll('[data-apa-f]').forEach(el => { const [k, rid, c] = el.dataset.apaF.split('.'), f = by.get(k); if (!f) return; let on = true; if (rid) { const col = arr(f.cols).find(x => x.k === c), r = arr(V[k]).find(x => x.id === rid); on = !col?.si || !!sur(() => col.si(obj(r), V, S.ctx), true); } else on = !f.si || !!sur(() => f.si(V, S.ctx), true); if (el.hidden === on) el.hidden = !on; });
        root.querySelectorAll('[data-apa-lu]').forEach(el => { const i = el.parentElement.querySelector('input'), s = String(i?.value || '').trim(), e = s ? K.pasDate(s) : '', d = s && !e ? K.date(s) : null, t = e ? `⚠ ${e}` : d?.label && plat(d.label) !== plat(s) ? `= ${d.label}` : ''; if (el.textContent !== t) el.textContent = t; });
    }
    async function supprimer(id, titre, after = null) {
        await post({op: 'delete', ids: [id]}); const r = S0.row(id), ref = async () => { await after?.(); S0.refill(id); await ext.refreshView?.(); };
        if (A().undoDelete) A().undoDelete({type: 'archive_reading', id, message: T('« {t} » supprimée', {t: titre}), redo: async () => { await post({op: 'delete', ids: [id]}); }, after: ref}); else toast(T('« {t} » supprimée', {t: titre})); if (r) document.querySelectorAll(`[data-apa-one="${id}"]`).forEach(x => { x.hidden = true; }); await ref();
    }

    /* ═════════ 3. la lecture vivante, dans un bloc ═════════ */
    const LIVE = new WeakMap();
    async function live(el, r, host = {}) {
        let S = LIVE.get(el);
        if (S && S.id === r.id) Object.assign(S, (({etat: e, v, src, pid, mate, place, inv, title, aussi, ou}) => ({etat: e, v, src, pid, mate, place, inv, title, aussi, ou}))(deRow(r) || S)); else S = deRow(r);
        if (!S) { el.innerHTML = S0.light(r) + `<p class="muted">${esc(T('Cette archive n’est pas dans l’app : la lecture reste telle qu’elle était.'))}</p>`; return; }
        S.host = host; S.bloc = true; S.ro = !!host.ro || RO(); LIVE.set(el, S); if (host.host === 'enquete') S.inv = S.inv || Number(host.H?.invId?.()) || 0;
        S.peindre = () => { if (!el.isConnected) return; S.w = Math.min(680, (el.clientWidth || 520) - 2); const h = `<div class="apa-l">${droite(S, {bloc: true})}</div>${S.ro ? '' : `<p class="apa-row apa-pied">${btn('data-apa-mod1', `✎ ${esc(T('Modifier la ligne'))}`)}${btn(`data-apa-m aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Plus d’actions'))}"`, '⋯', 'icon-button apa-dots')}</p>`}`; poser(el, h); S0.garde(r.id, host, h); };
        await contexte(S); S.peindre();
        if (!el.dataset.apaLie) lier(el, S, r, host);
        el._apaVif = true; const q = el._apaAttend; el._apaAttend = ''; if (q) el.querySelector(q)?.click(); // un clic donné pendant que la page se refaisait
    }
    function lier(el, S, r, host) {
        el.dataset.apaLie = '1'; plis(S, el); el.addEventListener('input', ev => coches(LIVE.get(el), ev));
        el.addEventListener('click', ev => { const X = LIVE.get(el); if (clics(X, ev)) return; const t = ev.target.closest('button'); if (!t) return; if (t.dataset.apaMod1 !== undefined) open({id: X.id}); else if (t.dataset.apaM !== undefined) menuLecture(S0.row(X.id) || r, t, {host}); });
    }
    /** ⋯ d'une lecture gardée : les mêmes gestes partout */
    function menuLecture(r, el, {host = {}, after = null} = {}) {
        const titre = r.title || S0.nomDe(r) || T(S0.NAME), dansH = host.host === 'enquete';
        UI().menuAt(el, [{icon: '✎', label: T('Modifier la ligne'), run: () => open({id: r.id, onSave: after || undefined})}, {icon: '📋', label: T('Copier la phrase et la source'), run: () => copier([obj(r.resume).phrase, refOf(r.src)].filter(Boolean).join(' — '))}, {icon: '🖨', label: T('Imprimer cette lecture'), run: () => chaud(null, async () => { await prep([r]); UI().printDocument?.(docHtml(titre, reportHtml(r, {title: ' '}))); })},
            dansH ? null : {icon: '🕵️', label: T('Mettre dans une enquête…'), run: () => chaud(null, () => dansUneEnquete(r, after))}, {icon: '⧉', label: T('Repartir de cette ligne'), help: T('une copie, sans ce qui a été rangé'), run: () => chaud(null, async () => { const c = await post({op: 'copy', id: r.id}); await after?.(); open({id: c.row.id, onSave: after || undefined}); })},
            {icon: '⚙️', label: T('Régler cette archive'), run: () => ext.archivesUi.reglerArchive(r.cle, () => S0.refill(r.id))}, dansH ? null : {icon: '🗑', label: T('Supprimer'), danger: true, run: () => chaud(null, () => supprimer(r.id, titre, after))}].filter(Boolean), {title: titre});
    }
    async function dansUneEnquete(r, after) {
        const S = deRow(r) || {inv: 0, pid: r.person_id, def: {titre: titreDe(r)}}; S.inv = 0; const i = await enquete(S, r.title || S0.nomDe(r)); if (!i) return; const o = {op: 'into', id: r.id, investigation_id: i, bloc: r.title || S0.nomDe(r), icon: S0.icoDe(r)}, x = await post(o); if (x.already) return toast(T('Elle est déjà dans cette enquête.')); await S0.rows({ids: r.id}); await after?.(); const ref = async () => { await S0.rows({ids: r.id}); await after?.(); await ext.refreshView?.(); };
        let cur = x; undoToast(T('Dans l’enquête, avec son numéro de pièce'), {undo: async () => { await post({op: 'out', id: r.id, investigation_id: cur.investigation_id, block: cur.block, was: cur.was || 0}); await ref(); }, redo: async () => { cur = await post(o); await ref(); }}); await ext.refreshView?.();
    }
    const titreDe = r => r.title || S0.nomDe(r) || T(S0.NAME);

    /* ═════════ le rapport imprimé ═════════ */
    const CTX = new Map();
    async function prep(rows) { if (RO()) return; await Promise.all(arr(rows).map(async r => { const S = deRow(r, {ro: true}); if (!S) return; await contexte(S); CTX.set(r.id, S); })); }
    /** ce qu'on en a gardé, sans refaire le calcul : en consultation, ou quand l'archive n'est plus dans l'app */
    function bref(r, {num = '', title = ''} = {}) {
        const n = (String(num).match(/\d+/) || [])[0], m = obj(r.resume), st = K.DEGRES, ref = refOf(r.src);
        return nb(`<div class="apa-piece"${n ? ` id="piece-${n}"` : ''}><h3>${num ? `<span class="apa-num">${esc(num)}</span> ` : ''}${title === ' ' ? '' : `${esc(S0.icoDe(r))} ${esc(title || r.title || S0.nomDe(r) || T(S0.NAME))}`}</h3>${S0.conclusions(r).map(c => `<div class="apa-rl"><b>${esc(c.t)}</b> <i>${st[c.d]?.[0] || ''} ${esc(T(st[c.d]?.[1] || ''))}</i>${c.p ? `<br>${esc(c.p)}` : ''}</div>`).join('')}${m.phrase ? `<p>${esc(m.phrase)}</p>` : ''}${ref ? `<p class="apa-rf">${esc(ref)}</p>` : ''}</div>`);
    }
    function reportHtml(r, {num = '', title = ''} = {}) {
        const S = RO() ? null : CTX.get(r.id) || deRow(r, {ro: true}); if (!S) return bref(r, {num, title}); S.ctx = ctxDe(S); S.r = K.lancer(S.def, S.v, S.ctx); const s = settings(), n = (String(num).match(/\d+/) || [])[0], l = S.r.conclusions.filter(c => !obj(S.etat[c.id]).non && (s.montrer !== 'sur' || c.degre === 'sur')), des = s.dessin ? dessinsDe(S) : [], st = K.DEGRES;
        return nb(`<div class="apa-piece"${n ? ` id="piece-${n}"` : ''}><h3>${num ? `<span class="apa-num">${esc(num)}</span> ` : ''}${title === ' ' ? '' : `${esc(S.def.ico)} ${esc(title || r.title || nom(S.def))}`}</h3>${registre(S)}${l.map(c => `<div class="apa-rl"><b>${esc(c.titre)}</b> <i>${st[c.degre][0]} ${esc(T(st[c.degre][1]))}</i>${c.phrase ? `<br>${esc(c.phrase)}` : ''}</div>`).join('')}${des.map(m => { const d = K.dessinSvg(m, {w: 620, fs: 13, papier: true}); return d?.svg ? `<figure>${d.svg}</figure>` : ''; }).join('')}${S.r.phrase ? `<p>${esc(S.r.phrase)}</p>` : ''}${S.src.f ? `<figure><img src="${esc(mediaSrc(S.src.f))}" alt=""></figure>` : ''}${refS(S) ? `<p class="apa-rf">${esc(refS(S))}</p>` : ''}</div>`);
    }

    ext.archivesUi = {open, live, prep, reportHtml, fenetre, neuf, deRow, liste, nom, R, regler, champ, lignes, ids, depart, contexte, ctxDe, droite, menuLecture, supprimer, chaud, copier, exporter, docHtml, aller, peutAller, btn, toast, undoToast, poser, plis, pli, bascule, clesDe, mediaSrc, uid, titreDe, note, srcDepot};
})();
