/* LCNDA — 🗃 Les archives qui parlent, suite de l'écran (groupe « archivesParlent », après heritage-archives-parlent.js).
 *  1. Choisir l'archive qu'on a sous les yeux : cherchable, par familles, celles qui vont à la personne d'abord ; et, depuis un
 *     dépouillement, de qui parle la ligne.
 *  2. La page (Listes → 🗃) : choisir, mes lectures, toute ma base passée en revue (lib/archives_….php, lecture seule).
 *  3. Les modèles de ligne d'un bureau : garder, reprendre, renommer, exporter, importer.
 *  4. Les réglages (Réglages → 🗃) : où, quoi, comment ; quelles archives, leur ordre, leur nom ; leurs réglages, délais et règles ; ↺.
 * Essai : tests/test-archives-parlent.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT, K = window.LCNDA_ARCHIVES_PARLENT, S0 = ext?.archivesParlent, U = ext?.archivesUi; if (!K?.toutes || !U?.live || U.page) return;
    const {T, esc, arr, obj, plural, nb, copie, plat} = K, {liste, nom, R, regler, champ, lignes, btn, toast, undoToast, plis, pli, chaud, exporter, docHtml, uid, titreDe} = U;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER || A();
    const {settings, save, refOf, RO, tag, look} = S0;
    const get = S0.get;
    const vide = (t, i = '🗃') => (A().empty ? A().empty(t, {icon: i}) : `<p class="muted">${esc(t)}</p>`);
    const mots = q => plat(q).replace(/[’']/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);

    /* ═════════ 1. choisir une archive ═════════ */
    const texteDe = d => plat(`${nom(d)} ${T(d.titre)} ${d.titre} ${T(d.aide || '')} ${d.mots || ''} ${T((K.FAMILLES.find(f => f[0] === d.famille) || [])[2] || '')}`);
    const trouver = (l, q) => { const w = mots(q); return w.length ? l.filter(d => { const t = texteDe(d); return w.every(x => t.includes(x)); }) : l; };
    /** ces archives peuvent parler de cette personne : les années de sa vie (et de ses enfants), homme ou femme */
    function vaPour(d, p) {
        if (!p) return true; if (d.sexe && ['male', 'female'].includes(p.gender) && d.sexe !== p.gender) return false; const n = Number(p.naissance?.y) || 0, m = Number(p.deces?.y) || 0, y = arr(d.annees); if (!y.length || (!n && !m)) return true;
        return (n || m - 90) <= y[1] && (m || n + 90) + 40 >= y[0];
    }
    const annees = d => (arr(d.annees).length ? `${d.annees[0]}–${d.annees[1]}` : '');
    const carteDe = (d, {n = 0} = {}) => `<li class="apa-a" data-apa-a="${esc(d.cle)}"><button type="button" class="apa-a-b" data-apa-prend="${esc(d.cle)}"><span class="apa-a-i" aria-hidden="true">${esc(d.ico)}</span><span class="apa-a-t"><b>${esc(nom(d))}</b><small>${esc(T(d.aide || ''))}</small>${annees(d) ? `<small class="muted">${esc(annees(d))}${n ? ` · ${esc(plural(n, 'lecture gardée', 'lectures gardées'))}` : ''}</small>` : ''}</span></button><p class="apa-row apa-a-p">${RO() ? '' : btn(`data-apa-prend="${esc(d.cle)}"`, `✎ ${esc(T('Recopier une ligne'))}`)}${btn(`data-apa-exemple="${esc(d.cle)}"`, `💡 ${esc(T('Exemple'))}`)}</p></li>`;
    /** toutes, par familles ; avec une personne : celles qui lui vont d'abord */
    function parFamilles(l, {p = null, nb: n = {}} = {}) {
        const un = d => carteDe(d, {n: n[d.cle] || 0}), bien = p ? l.filter(d => vaPour(d, p)) : l, autres = p ? l.filter(d => !vaPour(d, p)) : [];
        const fam = K.FAMILLES.map(([k, i, t]) => { const x = bien.filter(d => d.famille === k); return x.length ? `<section class="apa-fam"><h3>${i} ${esc(T(t))}</h3><ul class="apa-as">${x.map(un).join('')}</ul></section>` : ''; }).join('');
        return `${fam}${autres.length ? `<details class="apa-pli"><summary>${esc(T('Pas de son époque ({n})', {n: autres.length}))}</summary><div class="apa-pli-b"><ul class="apa-as">${autres.map(un).join('')}</ul></div></details>` : ''}`;
    }
    async function choisir(o = {}) {
        const l = liste(), cachees = K.toutes().length - l.length, dep = o.digest || null, gens = arr(dep?.people).map(p => ({id: Number(p.person_id || p.id) || 0, n: p.person_name || p.title || p.name || ''})).filter(p => p.id), cherche = arr(dep?.sought).map(p => ({id: Number(p.id) || 0, n: p.title || p.person_name || ''})).filter(p => p.id && !gens.some(g => g.id === p.id)), tous = [...gens, ...cherche].slice(0, 12);
        let who = Number(o.person) || (tous.length === 1 ? tous[0].id : 0), p = null, q = '', d = null; if (!l.length) { toast(T('Toutes les archives sont rangées à part. Remets-en dans les réglages.'), 'error'); return S0.openSettings(); }
        const qui = () => (tous.length > 1 ? `<fieldset class="apa-f"><legend>${esc(T('De qui parle cette ligne ?'))}</legend>${tous.map(x => `<label class="checkbox-line apa-ch"><input type="radio" name="apa-qui" value="${x.id}"${x.id === who ? ' checked' : ''}> <span>${esc(x.n)}</span></label>`).join('')}<label class="checkbox-line apa-ch"><input type="radio" name="apa-qui" value="0"${who ? '' : ' checked'}> <span>${esc(T('Quelqu’un d’autre : je le dirai après'))}</span></label></fieldset>` : '');
        const peindre = () => { const x = trouver(l, q); d.querySelector('[data-apa-l]').innerHTML = nb(x.length ? parFamilles(x, {p}) : vide(T('Aucune archive ne porte ces mots.'), '🔍')); };
        const prendre = (cle, exemple = false) => { d.close(); return U.open({...o, cle, person: who || o.person || 0, exemple}); };
        d = ext.openDialog({eyebrow: T('LES ARCHIVES QUI PARLENT'), title: `🗃 ${T('Quelle archive as-tu sous les yeux ?')}`, wide: true, submitLabel: T('Fermer'), body: `<div class="apa apa-choix"><p class="apa-aide-t">${esc(dep ? T('La cote et l’image du dépouillement sont reprises. Choisis ce que tu lis.') : T('Choisis ce que tu lis : la fenêtre a les bonnes cases, et dit ce que la ligne prouve.'))}</p>${qui()}<div data-apa-q></div><div data-apa-l></div>${cachees > 0 ? `<p class="muted">${esc(plural(cachees, 'archive rangée à part.', 'archives rangées à part.'))} ${btn('data-apa-set=""', esc(T('Régler')), 'table-link')}</p>` : ''}</div>`,
            onSubmit: async () => true, onOpen: x => {
                x.dataset.ownClose = '1'; const s = UI().searchField({placeholder: T('Un mot : succession, tirage au sort, cadastre…'), label: T('Chercher une archive'), onInput: v => { q = v; peindre(); }, delay: 120}); x.querySelector('[data-apa-q]').appendChild(s); d = x; peindre();
                x.addEventListener('click', ev => { const t = ev.target.closest('[data-apa-prend],[data-apa-exemple]'); if (!t) return; ev.preventDefault(); prendre(t.dataset.apaPrend || t.dataset.apaExemple, !!t.dataset.apaExemple); });
                x.addEventListener('change', ev => { if (ev.target.name === 'apa-qui') { who = Number(ev.target.value) || 0; charge(); } });
            }});
        const charge = async () => { p = null; if (who) { try { const r = await get('apa_ctx', {person: who}); p = r.personne || null; } catch (_) {} } if (d?.isConnected) peindre(); }; charge(); return d;
    }

    /* ═════════ 2. la page ═════════ */
    const PARTS = [['choisir', '🗃', 'Choisir une archive'], ['lectures', '📎', 'Mes lectures'], ['revue', '🔎', 'Toute ma base']];
    let part = 'choisir', MES = [], tri = {q: '', cle: '', d: '', n: 40};
    const REV = new Map(); let filtre = {d: '', q: '', cacher: true}, tourne = 0;
    async function page(pg, {part: voulu = '', token} = {}) {
        if (PARTS.some(p => p[0] === voulu)) part = voulu; if (RO() && part === 'revue') part = 'lectures';
        pg.innerHTML = `${UI().pageHeader({title: `🗃 ${T('Les archives qui parlent')}`, help: esc(T('Recopie une ligne : l’app dit ce qu’elle prouve, et où aller ensuite.')), primary: RO() ? '' : btn('data-apa-neuve', `＋ ${esc(T('Une lecture'))}`, 'button'), actions: RO() ? [] : [btn('data-apa-set=""', `⚙️ ${esc(T('Régler'))}`, 'button secondary')]})}
            <div class="apa-tabs" role="tablist" aria-label="${esc(T('Les archives qui parlent'))}">${PARTS.filter(p => !(RO() && p[0] === 'revue')).map(([k, i, t]) => `<button type="button" role="tab" data-apa-p="${k}" aria-selected="${k === part}" class="button small${k === part ? '' : ' secondary'}">${i} ${esc(T(t))}<span data-apa-n="${k}"></span></button>`).join('')}</div><div class="apa apa-corps" style="${look()}" data-apa-corps></div>`;
        const corps = pg.querySelector('[data-apa-corps]'), va = k => { part = k; pg.querySelectorAll('[data-apa-p]').forEach(b => { const on = b.dataset.apaP === k; b.setAttribute('aria-selected', on); b.classList.toggle('secondary', !on); }); const h = document.createElement('div'); h.className = 'apa-onglet'; corps.replaceChildren(h); ({choisir: tabChoisir, lectures: tabLectures, revue: tabRevue})[k](h, relire); };
        const relire = async () => { try { MES = await S0.rows(); } catch (e) { toast(e.message, 'error'); } if (!pg.isConnected) return; const n = pg.querySelector('[data-apa-n="lectures"]'); if (n) n.textContent = MES.length ? ` (${MES.length})` : ''; va(part); };
        pg.addEventListener('click', ev => { const t = ev.target.closest('button'); if (!t) return; const d = t.dataset; if (d.apaP) va(d.apaP); else if (d.apaNeuve !== undefined && t.closest('.page-header, .apa-page') && !t.closest('[data-apa-corps]')) choisir({onSave: relire}); });
        await relire(); return token;
    }
    function tabChoisir(h, relire) {
        const l = liste(), n = {}; MES.forEach(r => { n[r.cle] = (n[r.cle] || 0) + 1; }); const cachees = K.toutes().length - l.length;
        h.innerHTML = `<div data-apa-q class="apa-cherche"></div><div data-apa-l></div>${cachees > 0 ? `<p class="muted">${esc(plural(cachees, 'archive rangée à part.', 'archives rangées à part.'))} ${RO() ? '' : btn('data-apa-set=""', esc(T('Régler')), 'table-link')}</p>` : ''}`;
        let q = ''; const peindre = () => { const x = trouver(l, q); h.querySelector('[data-apa-l]').innerHTML = nb(x.length ? parFamilles(x, {nb: n}) : vide(T('Aucune archive ne porte ces mots.'), '🔍')); };
        h.querySelector('[data-apa-q]').appendChild(UI().searchField({placeholder: T('Un mot : succession, tirage au sort, cadastre…'), label: T('Chercher une archive'), onInput: v => { q = v; peindre(); }, delay: 120})); peindre();
        h.querySelector('[data-apa-l]').addEventListener('click', ev => { const t = ev.target.closest('[data-apa-prend],[data-apa-exemple]'); if (!t) return; const ex = !!t.dataset.apaExemple || RO(); S0.open({cle: t.dataset.apaPrend || t.dataset.apaExemple, exemple: ex, onSave: relire}); });
    }

    /* ── mes lectures ── */
    const degres = r => { const n = {}; S0.conclusions(r).forEach(c => { n[c.d] = (n[c.d] || 0) + 1; }); return n; }, ecrits = r => Object.values(obj(r.etat)).reduce((n, e) => n + Object.keys(obj(e.f)).length, 0);
    const lignesDe = l => l.map(r => ({[T('Archive')]: S0.nomDe(r), [T('Nom')]: r.title || '', [T('Personne')]: r.nom || r.lieu || '', [T('Référence')]: refOf(r.src), [T('Ce qu’elle prouve')]: S0.conclusions(r).map(c => `${T(S0.ST[c.d]?.[1] || '')} : ${c.t}${c.p ? ` (${c.p})` : ''}`).join(' | '), [T('Phrase du rapport')]: obj(r.resume).phrase || '', [T('Enquête')]: r.inv_titre || '', [T('Modifiée le')]: String(r.maj || '').slice(0, 10)}));
    function lecture(r) {
        const m = obj(r.resume), n = degres(r), e = ecrits(r), l = S0.conclusions(r);
        return `<article class="apa-lec" data-apa-one="${r.id}"><header class="apa-one-h"><h4>${esc(S0.icoDe(r))} ${esc(titreDe(r))}</h4>${RO() ? '' : `<span class="apa-row">${btn(`data-apa-ouvre="${r.id}"`, `✎ ${esc(T('Ouvrir'))}`)}${btn(`data-apa-m="${r.id}" aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Plus d’actions'))}"`, '⋯', 'icon-button apa-dots')}</span>`}</header>
            <p class="apa-lec-s">${r.person_id ? btn(`data-apa-fiche="${r.person_id}"`, `👤 ${esc(r.nom)}`, 'table-link') : ''}${r.lieu ? `<span>📍 ${esc(r.lieu)}</span>` : ''}${r.inv && r.inv_titre ? btn(`data-apa-inv="${r.inv}"`, `🕵️ ${esc(r.inv_titre)}`, 'table-link') : ''}${refOf(r.src) ? `<span>📎 ${esc(refOf(r.src))}</span>` : ''}</p>
            ${m.phrase ? `<p>${esc(m.phrase)}</p>` : l[0] ? `<p>${esc(l[0].t)}</p>` : ''}<p class="apa-row">${['sur', 'prob', 'voir', 'att'].filter(k => n[k]).map(k => `<span class="apa-st is-${k}">${S0.ST[k][0]} ${n[k]} ${esc(T(S0.ST[k][1]))}</span>`).join('')}${e ? `<span class="muted">${esc(plural(e, 'chose rangée dans l’arbre', 'choses rangées dans l’arbre'))}</span>` : ''}</p></article>`;
    }
    function tabLectures(h, relire) {
        if (!MES.length) { h.innerHTML = `${vide(T('Aucune lecture encore. Recopie une première ligne : elle restera ici, avec sa cote.'))}${RO() ? '' : `<p class="apa-row is-centre">${btn('data-apa-un', `＋ ${esc(T('Une lecture'))}`, 'button')}</p>`}`; h.querySelector('[data-apa-un]')?.addEventListener('click', () => choisir({onSave: relire})); return; }
        const cles = [...new Set(MES.map(r => r.cle))]; if (tri.cle && !cles.includes(tri.cle)) tri.cle = '';
        h.innerHTML = `<div class="apa-outils2"><div data-apa-q class="apa-cherche"></div><label class="apa-sel"><span>${esc(T('Archive'))}</span><select data-apa-fc><option value="">${esc(T('Toutes'))}</option>${cles.map(c => `<option value="${esc(c)}"${c === tri.cle ? ' selected' : ''}>${esc(nom(K.avoir(c)) || c)}</option>`).join('')}</select></label><label class="apa-sel"><span>${esc(T('Degré'))}</span><select data-apa-fd><option value="">${esc(T('Tous'))}</option>${Object.entries(S0.ST).map(([k, v]) => `<option value="${k}"${k === tri.d ? ' selected' : ''}>${v[0]} ${esc(T(v[1]))}</option>`).join('')}</select></label>${btn('data-apa-ex', `⤓ ${esc(T('Exporter'))}`)}${btn('data-apa-im', `🖨 ${esc(T('Imprimer'))}`)}</div><div data-apa-l class="apa-lecs"></div>`;
        const voir = () => { const w = mots(tri.q); return MES.filter(r => (!tri.cle || r.cle === tri.cle) && (!tri.d || degres(r)[tri.d]) && w.every(x => plat(`${titreDe(r)} ${S0.nomDe(r)} ${r.nom} ${r.mate} ${r.lieu} ${refOf(r.src)} ${obj(r.resume).phrase || ''} ${arr(obj(r.resume).l).map(c => `${c.t} ${c.p}`).join(' ')} ${r.inv_titre}`).includes(x))); };
        const L = h.querySelector('[data-apa-l]'), peindre = () => { const l = voir(); L.innerHTML = nb(l.length ? l.slice(0, tri.n).map(lecture).join('') + (l.length > tri.n ? `<p class="apa-row is-centre">${btn('data-apa-suite', esc(T('Montrer la suite ({n})', {n: l.length - tri.n})))}</p>` : '') : vide(T('Aucune lecture ne correspond.'), '🔍')); };
        h.querySelector('[data-apa-q]').appendChild(UI().searchField({placeholder: T('Un nom, une cote, un mot…'), label: T('Chercher dans mes lectures'), value: tri.q, onInput: v => { tri.q = v; tri.n = 40; peindre(); }}));
        h.addEventListener('change', ev => { if (ev.target.dataset.apaFc !== undefined) tri.cle = ev.target.value; else if (ev.target.dataset.apaFd !== undefined) tri.d = ev.target.value; else return; tri.n = 40; peindre(); });
        h.querySelector('.apa-outils2').addEventListener('click', ev => { const t = ev.target.closest('button'); if (!t) return; if (t.dataset.apaEx !== undefined) exporter(`${T('lectures d’archives')}.csv`, lignesDe(voir())); else if (t.dataset.apaIm !== undefined) chaud(t, async () => { const l = voir().slice(0, 200); await U.prep(l); UI().printDocument?.(docHtml(T('Les archives qui parlent'), l.map((r, i) => U.reportHtml(r, {num: `P${i + 1}`})).join(''))); }); });
        L.addEventListener('click', ev => { const t = ev.target.closest('button'), d = t?.dataset; if (!t) return; if (d.apaSuite !== undefined) { tri.n += 60; peindre(); } else if (d.apaOuvre) S0.open({id: Number(d.apaOuvre), onSave: relire}); else if (d.apaFiche) A().openPersonById?.(Number(d.apaFiche)); else if (d.apaM) U.menuLecture(S0.row(d.apaM), t, {after: relire}); });
        peindre();
    }

    /* ── 🔎 toute ma base passée en revue ── */
    const sansTropLong = d => { const t = JSON.stringify(R(d)); return t.length < 3500 ? t : JSON.stringify(obj(settings().a[d.cle])).slice(0, 5000); };
    const revues = () => liste().filter(d => d.revue);
    async function passer(cles, dire) {
        const moi = ++tourne, l = revues().filter(d => !cles || cles.includes(d.cle));
        for (let i = 0; i < l.length; i++) { const d = l[i]; dire(i, l.length, d); let r; try { r = await get('apa_revue', {cle: d.cle, r: sansTropLong(d)}); } catch (e) { r = {lignes: [], err: e.message}; } if (moi !== tourne) return false; REV.set(d.cle, r); }
        dire(l.length, l.length, null); return true;
    }
    function tabRevue(h) {
        const l = revues(), dejaLu = new Set(MES.map(r => `${r.cle}|${r.person_id}`)), lu = (d, x) => dejaLu.has(`${d.cle}|${x.person_id}`);
        h.innerHTML = `<div class="apa-revue-t"><p>${esc(T('L’app relit toutes tes fiches et te montre ce qu’elles disent déjà, archive par archive. Elle n’écrit rien. Une personne vivante n’y est jamais.'))}</p><p class="apa-row">${btn('data-apa-go1', `▶ ${esc(REV.size ? T('Refaire la revue') : T('Passer toute ma base en revue'))}`, 'button')}<span class="muted" data-apa-dit role="status"></span></p></div><div data-apa-f hidden class="apa-outils2"><div data-apa-q class="apa-cherche"></div><label class="apa-sel"><span>${esc(T('Degré'))}</span><select data-apa-fd><option value="">${esc(T('Tous'))}</option>${Object.entries(S0.ST).map(([k, v]) => `<option value="${k}"${k === filtre.d ? ' selected' : ''}>${v[0]} ${esc(T(v[1]))}</option>`).join('')}</select></label><label class="checkbox-line"><input type="checkbox" data-apa-cacher${filtre.cacher ? ' checked' : ''}> <span>${esc(T('Cacher ce que j’ai déjà recopié'))}</span></label>${btn('data-apa-ex', `⤓ ${esc(T('Exporter'))}`)}${btn('data-apa-im', `🖨 ${esc(T('Imprimer'))}`)}</div><div data-apa-l></div>`;
        const L = h.querySelector('[data-apa-l]'), dit = h.querySelector('[data-apa-dit]'), ouverts = new Set(), N = {};
        const de = d => { const w = mots(filtre.q); return arr(REV.get(d.cle)?.lignes).filter(x => (!filtre.d || x.degre === filtre.d) && !(filtre.cacher && lu(d, x)) && w.every(y => plat(`${x.nom} ${x.annee} ${x.phrase}`).includes(y))); };
        const peindre = () => {
            h.querySelector('[data-apa-f]').hidden = !REV.size; if (!REV.size) { L.innerHTML = ''; return; } const pleins = l.filter(d => REV.has(d.cle)).map(d => [d, de(d), REV.get(d.cle)]), avec = pleins.filter(x => x[1].length || x[2].err), sans = pleins.filter(x => !x[1].length && !x[2].err), tot = avec.reduce((n, x) => n + x[1].length, 0);
            L.innerHTML = nb(`${tot ? `<p class="apa-tot"><b>${esc(plural(tot, 'chose à relire', 'choses à relire'))}</b></p>` : vide(T('Rien à relire avec ces filtres.'), '✓')}${avec.map(([d, x, r]) => { const n = N[d.cle] || 30; return `<details class="apa-pli apa-rv" data-apa-rv="${esc(d.cle)}"${ouverts.has(d.cle) ? ' open' : ''}><summary>${esc(d.ico)} ${esc(T(d.revue.t))} <b>(${x.length}${Number(r.total) > arr(r.lignes).length ? ` ${esc(T('sur {n}', {n: r.total}))}` : ''})</b></summary><div class="apa-pli-b">${d.revue.aide ? `<p class="muted">${esc(T(d.revue.aide))}</p>` : ''}${r.err ? UI().notice('error', r.err) : ''}<ul class="apa-rl2">${x.slice(0, n).map((y, i) => `<li>${tag(y.degre)}<span class="apa-rl-h">${y.person_id ? btn(`data-apa-fiche="${y.person_id}"`, esc(y.nom), 'table-link') : `<b>${esc(y.nom)}</b>`}${y.annee ? ` <time>${esc(y.annee)}</time>` : ''}</span><span class="apa-rl-p">${esc(y.phrase)}</span>${RO() ? '' : btn(`data-apa-lire="${esc(d.cle)}|${arr(r.lignes).indexOf(y)}"`, lu(d, y) ? `✓ ${esc(T('Déjà recopiée'))}` : `🗃 ${esc(T('Ouvrir'))}`)}</li>`).join('')}</ul>${x.length > n ? `<p class="apa-row">${btn(`data-apa-suite="${esc(d.cle)}"`, esc(T('Montrer la suite ({n})', {n: x.length - n})))}</p>` : ''}</div></details>`; }).join('')}${sans.length ? `<p class="muted">✓ ${esc(T('Rien à relire pour : {l}.', {l: sans.map(x => nom(x[0])).join(', ')}))}</p>` : ''}`);
        };
        h.querySelector('[data-apa-q]').appendChild(UI().searchField({placeholder: T('Un nom, une année…'), label: T('Chercher dans la revue'), value: filtre.q, onInput: v => { filtre.q = v; peindre(); }}));
        const lancer = async b => { b.disabled = true; REV.clear(); const ok = await passer(null, (i, n, d) => { if (!dit.isConnected) return; dit.textContent = d ? T('{i} sur {n} : {t}', {i: i + 1, n, t: nom(d)}) : ''; if (i) peindre(); }); if (!b.isConnected) return; b.disabled = false; b.textContent = `▶ ${T('Refaire la revue')}`; if (ok) { const lus = Math.max(0, ...[...REV.values()].map(r => Number(r.lus) || 0)); dit.textContent = lus ? plural(lus, 'fiche relue', 'fiches relues') : ''; peindre(); } };
        const tout = () => l.flatMap(d => de(d).map(x => ({[T('Archive')]: nom(d), [T('Personne')]: x.nom, [T('Année')]: x.annee || '', [T('Degré')]: T(S0.ST[x.degre]?.[1] || ''), [T('Ce que l’app voit')]: x.phrase})));
        h.addEventListener('toggle', ev => { const k = ev.target.dataset?.apaRv; if (k) { if (ev.target.open) ouverts.add(k); else ouverts.delete(k); } }, true);
        h.addEventListener('change', ev => { const d = ev.target.dataset; if (d.apaFd !== undefined) filtre.d = ev.target.value; else if (d.apaCacher !== undefined) filtre.cacher = ev.target.checked; else return; peindre(); });
        h.addEventListener('click', ev => {
            const t = ev.target.closest('button'), d = t?.dataset; if (!t) return; if (d.apaGo1 !== undefined) lancer(t); else if (d.apaSuite) { N[d.apaSuite] = (N[d.apaSuite] || 30) + 100; peindre(); } else if (d.apaFiche) A().openPersonById?.(Number(d.apaFiche));
            else if (d.apaEx !== undefined) exporter(`${T('ma base passée en revue')}.csv`, tout()); else if (d.apaIm !== undefined) UI().printDocument?.(docHtml(T('Toute ma base passée en revue'), l.map(x => { const y = de(x); return y.length ? `<h2>${esc(x.ico)} ${esc(T(x.revue.t))}</h2><table><tbody>${y.slice(0, 500).map(z => `<tr><td><b>${esc(z.nom)}</b></td><td>${esc(z.annee || '')}</td><td>${S0.ST[z.degre]?.[0] || ''} ${esc(z.phrase)}</td></tr>`).join('')}</tbody></table>` : ''; }).join('')));
            else if (d.apaLire) { const [c, i] = d.apaLire.split('|'), x = arr(REV.get(c)?.lignes)[Number(i)], deja = MES.find(r => r.cle === c && r.person_id === x?.person_id); if (!x) return; const fin = async () => { MES = await S0.rows(); MES.forEach(r => dejaLu.add(`${r.cle}|${r.person_id}`)); peindre(); }; S0.open(deja ? {id: deja.id, onSave: fin} : {cle: c, person: x.person_id, mate: Number(obj(x.ouvrir).avec) || 0, v: obj(obj(x.ouvrir).v), onSave: fin}); }
        });
        peindre(); if (!l.length) L.innerHTML = vide(T('Aucune archive gardée ne sait passer toute ta base en revue. Remets-en dans les réglages.'));
    }

    /* ═════════ 3. 📐 les modèles de ligne d'un bureau ═════════ */
    const SRCM = ['arch', 'cote', 'reg', 'url'];
    /** un modèle remis au propre : une archive connue, ses champs, sa cote ; le reste s'en va */
    function propre(m) {
        const o = obj(m), d = K.avoir(o.cle); if (!d || !String(o.nom || '').trim()) return null; const v = K.valeurs(d, obj(o.v), {R: R(d), gens: {}, src: {}}), garde = {}; for (const k of Object.keys(obj(o.v))) if (k in v && /^[a-z][a-z0-9_]{0,23}$/i.test(k)) garde[k] = v[k];
        return {id: /^[a-z0-9]{3,12}$/i.test(String(o.id || '')) ? String(o.id) : uid(), cle: d.cle, nom: String(o.nom).trim().slice(0, 80), v: garde, src: Object.fromEntries(SRCM.map(k => [k, String(obj(o.src)[k] ?? '').slice(0, 300)]).filter(x => x[1]))};
    }
    const modelesDe = cle => settings().modeles.map(propre).filter(m => m && (!cle || m.cle === cle));
    const garderModeles = l => save({modeles: l.map(propre).filter(Boolean).slice(0, 300)});
    function modeles(S, el, done) {
        const l = modelesDe(S.def.cle), prendre = m => { const was = {v: S.v, src: S.src}; S.v = U.ids(S.def, {...S.v, ...copie(m.v)}); S.src = {...S.src, ...m.src}; done(); undoToast(T('Modèle « {t} » repris', {t: m.nom}), {undo: async () => { Object.assign(S, was); done(); }}); };
        const garder = () => { const f = K.champs(S.def, S.v, S.ctx).filter(x => x.k && x.modele), v = Object.fromEntries(f.map(x => [x.k, K.valeur(x, S.v[x.k] ?? x.def)])), propo = [S.src.reg, S.src.cote].filter(Boolean).join(', ');
            ext.openDialog({eyebrow: nom(S.def).toUpperCase().slice(0, 60), title: `📐 ${T('Garder comme modèle')}`, submitLabel: T('Garder'), body: `<label>${esc(T('Nom du modèle'))}<input name="n" maxlength="80" value="${esc(propo)}" placeholder="${esc(T('Ex. Bureau de Villeneuve'))}" autocomplete="off"></label><p class="muted">${esc(f.length ? T('Gardés : le dépôt, la cote, le registre, le lien, et {l}.', {l: f.map(x => T(x.l)).join(', ')}) : T('Gardés : le dépôt, la cote, le registre et le lien.'))}</p>`, onSubmit: async x => { const n = x.elements.n.value.trim(); if (!n) { UI().fail?.(x.elements.n, T('Donne un nom à ce modèle.')); return false; } garderModeles([...settings().modeles, {id: uid(), cle: S.def.cle, nom: n, v, src: S.src}]); toast(T('Modèle gardé : il t’attend dans « 📐 Modèles »')); return true; }}); };
        UI().menuAt(el, [...l.map(m => ({icon: '📐', label: m.nom, help: refOf(m.src), run: () => prendre(m)})), ...(l.length ? ['-'] : []), {icon: '＋', label: T('Garder ma ligne comme modèle…'), help: T('le bureau, la cote, les colonnes'), run: garder}, {icon: '⚙️', label: T('Mes modèles : renommer, exporter, importer'), run: () => ext.openDialog({eyebrow: T('LES ARCHIVES QUI PARLENT'), title: `📐 ${T('Mes modèles de ligne')}`, submitLabel: T('Fermer'), wide: true, body: '<div class="apa" data-apa-md></div>', onSubmit: async () => true, onOpen: x => { x.dataset.ownClose = '1'; listeModeles(x.querySelector('[data-apa-md]')); }})}], {title: T('Modèles de ligne de ce bureau')});
    }
    function listeModeles(h) {
        const peindre = () => { const l = modelesDe(); h.innerHTML = nb(`${l.length ? `<ul class="apa-mds">${l.map(m => { const d = K.avoir(m.cle); return `<li data-apa-mo="${esc(m.id)}"><span aria-hidden="true">${esc(d.ico)}</span><label><span class="sr-only">${esc(T('Nom du modèle'))}</span><input type="text" value="${esc(m.nom)}" maxlength="80" data-apa-mn></label><small class="muted">${esc([nom(d), refOf(m.src)].filter(Boolean).join(' · '))}</small>${btn(`data-apa-mx aria-label="${esc(T('Supprimer'))}" title="${esc(T('Supprimer'))}"`, '🗑', 'icon-button')}</li>`; }).join('')}</ul>` : vide(T('Aucun modèle encore. Dans une lecture : « 📐 Modèles », puis « Garder ma ligne comme modèle ».'), '📐')}<p class="apa-row">${l.length ? btn('data-apa-me', `⤓ ${esc(T('Exporter'))}`) : ''}${btn('data-apa-mi', `⤒ ${esc(T('Importer'))}`)}<input type="file" accept="application/json,.json" hidden data-apa-mf></p>`); };
        h.addEventListener('change', async ev => {
            const t = ev.target; if (t.dataset.apaMn !== undefined) { const id = t.closest('[data-apa-mo]').dataset.apaMo, n = t.value.trim(); if (!n) return peindre(); garderModeles(modelesDe().map(m => (m.id === id ? {...m, nom: n} : m))); return toast(T('Enregistré')); }
            if (t.dataset.apaMf === undefined || !t.files?.[0]) return; let j = null; try { j = JSON.parse(await t.files[0].text()); } catch (_) {} t.value = ''; const recus = arr(Array.isArray(j) ? j : obj(j).modeles).map(propre).filter(Boolean), was = settings().modeles, cle = m => `${m.cle}|${plat(m.nom)}|${JSON.stringify(m.v)}|${JSON.stringify(m.src)}`, ai = new Set(modelesDe().map(cle)), neuf = recus.filter(m => !ai.has(cle(m))).map(m => ({...m, id: uid()}));
            if (!recus.length) return toast(T('Ce fichier ne contient aucun modèle de ligne.'), 'error'); if (!neuf.length) return toast(T('Tu as déjà tous ces modèles.')); garderModeles([...was, ...neuf]); peindre(); undoToast(plural(neuf.length, 'modèle importé', 'modèles importés'), {undo: async () => { save({modeles: was}); peindre(); }});
        });
        h.addEventListener('click', ev => {
            const t = ev.target.closest('button'), d = t?.dataset; if (!t) return; if (d.apaMi !== undefined) return h.querySelector('[data-apa-mf]').click();
            if (d.apaMe !== undefined) { const u = URL.createObjectURL(new Blob([JSON.stringify({app: 'lcnda', sorte: 'archives-modeles', modeles: modelesDe()}, null, 1)], {type: 'application/json'})), a = document.createElement('a'); a.href = u; a.download = 'modeles-de-ligne.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return toast(T('Fichier prêt : {n}', {n: 'modeles-de-ligne.json'})); }
            if (d.apaMx !== undefined) { const was = settings().modeles, id = t.closest('[data-apa-mo]').dataset.apaMo, m = modelesDe().find(x => x.id === id); garderModeles(modelesDe().filter(x => x.id !== id)); peindre(); undoToast(T('Modèle « {t} » supprimé', {t: m?.nom || ''}), {undo: async () => { save({modeles: was}); peindre(); }}); }
        });
        peindre();
    }

    /* ═════════ 4. les réglages ═════════ */
    const change = d => Object.keys(obj(settings().a[d.cle])).length;
    /** les réglages d'une archive, à tenir à jour tout seuls ; quoi : 'soi' (sans ses délais et règles), 'regles', 'tout' */
    function reglagesDe(h, d, quoi = 'tout', apres = null) {
        const ok = f => f.k && (quoi === 'tout' || (quoi === 'regles') === !!f.regle), l = arr(d.reglages).filter(ok), etat = {uid: uid(), ro: false, ouvert: new Set(), v: {}}; const lire = () => { const m = R(d); etat.v = {}; l.forEach(f => { etat.v[f.k] = f.t === 'lignes' ? arr(m[f.k]).map(r => ({...r, id: uid()})) : m[f.k]; }); };
        const un = f => (f.t === 'lignes' ? lignes(etat, f) : champ(etat, f, etat.v[f.k], f.k)), garder = k => { regler(d.cle, k, etat.v[k]); apres?.(); };
        const peindre = () => { const a = l.filter(f => !f.av && !(f.regle && quoi === 'tout')), b = l.filter(f => f.av || (f.regle && quoi === 'tout')); h.innerHTML = nb(l.length ? `${a.length ? `<div class="apa-champs">${a.map(un).join('')}</div>` : ''}${b.length ? (a.length ? pli(etat, 'av', T('⚙️ Réglages avancés'), `<div class="apa-champs">${b.map(un).join('')}</div>`) : `<div class="apa-champs">${b.map(un).join('')}</div>`) : ''}<p class="apa-row">${btn('data-apa-r0', `↺ ${esc(T('Remettre comme au départ'))}`)}</p>` : `<p class="muted">${esc(T('Rien à régler ici.'))}</p>`); };
        plis(etat, h);
        h.addEventListener('input', ev => { const t = ev.target, x = t.dataset; if (!x.apaK) return; ev.stopPropagation(); const [k, rid, c] = x.apaK.split('.'), v = t.type === 'checkbox' && !x.apaV ? t.checked : t.value; if (rid) { const r = arr(etat.v[k]).find(y => y.id === rid); if (r) r[c] = x.apaV ? U.bascule(r[c], t) : v; } else etat.v[k] = x.apaV ? U.bascule(etat.v[k], t) : v; garder(k); });
        h.addEventListener('click', ev => {
            const t = ev.target.closest('button'), x = t?.dataset; if (!t) return;
            if (x.apaR0 !== undefined) { ev.stopPropagation(); const was = settings().a, m = {...obj(was[d.cle])}; l.forEach(f => delete m[f.k]); const a = {...was}; if (Object.keys(m).length) a[d.cle] = m; else delete a[d.cle]; save({a}); lire(); peindre(); apres?.(); return undoToast(T('Réglages remis comme au départ'), {undo: async () => { save({a: was}); lire(); peindre(); apres?.(); }}); }
            if (x.apaAdd) { const f = l.find(y => y.k === x.apaAdd); etat.v[x.apaAdd] = [...arr(etat.v[x.apaAdd]), {...Object.fromEntries(arr(f?.cols).filter(c => c.def !== undefined).map(c => [c.k, copie(c.def)])), id: uid()}]; garder(x.apaAdd); peindre(); const p = h.querySelectorAll(`[data-apa-li^="${CSS.escape(x.apaAdd)}."]`); p[p.length - 1]?.querySelector('input,select,textarea')?.focus(); return; }
            if (x.apaRm === undefined && !x.apaMv) return; const [k, id] = t.closest('[data-apa-li]').dataset.apaLi.split('.'), r = arr(etat.v[k]).slice(), i = r.findIndex(y => y.id === id); if (i < 0) return; const was = etat.v[k]; if (x.apaMv) { const j = i + Number(x.apaMv); if (j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; } else r.splice(i, 1); etat.v[k] = r; garder(k); peindre(); if (!x.apaMv) undoToast(T('Ligne retirée'), {undo: async () => { etat.v[k] = was; garder(k); peindre(); }});
        });
        lire(); peindre(); return {peindre: () => { lire(); peindre(); }};
    }
    /** la même chose dans une fenêtre, sans quitter la lecture ouverte */
    const reglerArchive = (cle, apres = null) => { const d = K.avoir(cle); return d && ext.openDialog({eyebrow: T('LES ARCHIVES QUI PARLENT'), title: `⚙️ ${nom(d)}`, wide: true, submitLabel: T('Fermer'), body: '<div class="apa" data-apa-rd></div>', onSubmit: async () => true, onOpen: x => { x.dataset.ownClose = '1'; reglagesDe(x.querySelector('[data-apa-rd]'), d, 'tout', apres); }}); };
    const RAD = [
        ['ou', 'Où montrer une lecture', [['deux', 'Dans l’enquête et sur la fiche', '✓ tu la retrouves partout · ✗ la fiche s’allonge'], ['enquete', 'Seulement dans l’enquête', '✓ la fiche reste courte · ✗ il faut ouvrir l’enquête pour la voir'], ['fiche', 'Seulement sur la fiche', '✓ tout est sous le nom de la personne · ✗ l’enquête ne montre que la phrase']]],
        ['montrer', 'Quelles conclusions voir', [['tout', 'Toutes, avec leur degré', '✓ les pistes à chercher restent là · ✗ il faut regarder les signes'], ['sur', 'Seulement les sûres', '✓ court et net · ✗ tu ne vois plus ce qui est probable']]],
        ['ecrire', 'Écrire dans l’arbre', [['propose', 'Me demander à chaque fois', '✓ rien n’entre sans ton oui · ✗ une case à cocher de plus'], ['sur', 'Cocher d’avance ce qui est sûr', '✓ un seul clic sur « Enregistrer » range tout, et ↶ défait · ✗ une erreur de copie entre aussi']]],
        ['fermer', 'Fermer une piste', [['propose', 'Me le proposer', '✓ c’est toi qui décides · ✗ un clic de plus'], ['sur', 'La fermer toute seule quand c’est sûr', '✓ le plan de recherche reste à jour · ✗ à rouvrir si tu t’es trompé de ligne'], ['jamais', 'Ne pas en parler', '✓ moins de boutons · ✗ tu risques de chercher pour rien']]],
    ];
    const OUI = [['registre', 'Le registre dessiné, qui se remplit', '✓ tu vois où chaque mot est écrit · ✗ prend de la place'], ['dessin', 'Les petits dessins', '✓ on comprend d’un coup d’œil · ✗ la lecture est plus longue'], ['preuve', 'Ce qui est écrit dans l’archive, sous chaque conclusion', '✓ on relit la preuve · ✗ une ligne de plus'], ['phrase', 'La phrase prête pour le rapport', '✓ à copier telle quelle · ✗ à relire quand même'], ['enplus', 'Les boutons « ＋ En plus »', '✓ d’autres idées sur la même ligne · ✗ plus de boutons'], ['deja', 'Ce que l’app sait déjà faire', '✓ un clic pour y aller · ✗ utile surtout au début'], ['sources', 'D’où viennent les règles', '✓ la loi ou le livre, avec son lien · ✗ une ligne de plus'], ['etroit', 'Un seul côté, même sur un grand écran', '✓ les cases sont plus larges · ✗ il faut descendre pour lire les conclusions']];
    async function reglages(token, cle = '') {
        const w = document.getElementById('workspace'); if (!w) return; const s = settings(), defs = K.toutes(), regles = defs.filter(d => arr(d.reglages).some(f => f.regle));
        const rad = ([k, t, l]) => `<fieldset class="apa-f is-large"><legend>${esc(T(t))}</legend>${l.map(([v, x, p]) => `<label class="checkbox-line apa-ch"><input type="radio" name="apa-${k}" data-apa-c="${k}" value="${v}"${s[k] === v ? ' checked' : ''}> <span>${esc(T(x))}<small>${esc(T(p))}</small></span></label>`).join('')}</fieldset>`;
        w.innerHTML = nb(`<section class="page apa apa-reglages" style="${look()}">${UI().pageHeader({where: T('Réglages · Outils'), title: `🗃 ${T('Les archives qui parlent')}`, help: esc(T('Une ligne recopiée, et l’app dit ce qu’elle prouve : tout se règle ici.')), actions: [btn('data-apa-list=""', `🗃 ${esc(T('Ouvrir la page'))}`, 'button secondary'), btn('data-apa-raz', `↺ ${esc(T('Remettre comme au départ'))}`, 'button secondary')]})}
            <section class="maintenance-panel"><h3>${esc(T('Comment ça marche'))}</h3>${RAD.map(rad).join('')}</section>
            <section class="maintenance-panel"><h3>${esc(T('Ce que montre une lecture'))}</h3><div class="apa-f">${OUI.map(([k, t, p]) => `<label class="checkbox-line apa-ch"><input type="checkbox" data-apa-c="${k}"${s[k] ? ' checked' : ''}> <span>${esc(T(t))}<small>${esc(T(p))}</small></span></label>`).join('')}</div><div class="apa-tail" data-apa-tail></div></section>
            <section class="maintenance-panel"><h3>${esc(T('Mes archives : lesquelles, dans quel ordre, sous quel nom'))}</h3><p class="muted">${esc(T('Une archive décochée ne se propose plus. Tes lectures déjà faites restent.'))}</p><ol class="apa-mes" data-apa-mes data-ord-off></ol></section>
            ${regles.length ? `<section class="maintenance-panel"><h3>⏱ ${esc(T('Délais et règles'))}</h3><p class="muted">${esc(T('Les délais de la loi et les âges que l’app applique. Change-les si ton bureau faisait autrement.'))}</p>${regles.map(d => `<details class="apa-pli" data-apa-rg="${esc(d.cle)}"><summary>${esc(d.ico)} ${esc(nom(d))}</summary><div class="apa-pli-b"></div></details>`).join('')}</section>` : ''}
            <section class="maintenance-panel"><h3>📐 ${esc(T('Modèles de ligne'))}</h3><p class="muted">${esc(T('Le bureau, la cote et les colonnes d’un registre, prêts pour la prochaine ligne. À garder, ou à donner à quelqu’un.'))}</p><div data-apa-md></div></section></section>`);
        const pg = w.querySelector('.apa-reglages'), tail = pg.querySelector('[data-apa-tail]'), mes = pg.querySelector('[data-apa-mes]'), redit = () => { pg.setAttribute('style', look()); };
        tail.appendChild(UI().rangeField({label: T('Taille du texte'), min: 13, max: 20, step: 1, value: s.size, unit: ' px', default: S0.DEF.size})); tail.lastChild.input.addEventListener('input', ev => { save({size: Number(ev.target.value)}); redit(); });
        for (const [k, t] of [['hl', 'Couleur du surligneur'], ['papier', 'Couleur du registre dessiné']]) { const l = document.createElement('div'), c = UI().colorField({value: s[k], allowNone: true}); l.className = 'apa-coul'; l.innerHTML = `<span>${esc(T(t))}</span>`; l.appendChild(c); l.insertAdjacentHTML('beforeend', `<small class="muted">${esc(T('sans couleur : celle de l’app'))}</small>`); c.input.addEventListener('input', () => { save({[k]: c.input.value || ''}); redit(); }); tail.appendChild(l); }
        const ordre = () => liste(true), une = (d, i, l) => `<li data-apa-cle="${esc(d.cle)}"><div class="apa-me"><label class="checkbox-line"><input type="checkbox" data-apa-off${settings().off.includes(d.cle) ? '' : ' checked'} aria-label="${esc(T('Garder « {t} »', {t: nom(d)}))}"> <span aria-hidden="true">${esc(d.ico)}</span></label><label class="apa-me-n"><span class="sr-only">${esc(T('Son nom'))}</span><input type="text" data-apa-nom maxlength="60" value="${esc(settings().noms[d.cle] || '')}" placeholder="${esc(T(d.titre))}"></label>${btn(`data-apa-haut="-1" aria-label="${esc(T('Monter'))}" title="${esc(T('Monter'))}"${i ? '' : ' disabled'}`, '↑', 'icon-button')}${btn(`data-apa-haut="1" aria-label="${esc(T('Descendre'))}" title="${esc(T('Descendre'))}"${i < l.length - 1 ? '' : ' disabled'}`, '↓', 'icon-button')}</div>${arr(d.reglages).some(f => !f.regle) ? `<details class="apa-pli" data-apa-soi="${esc(d.cle)}"><summary>${esc(T('Ses réglages'))}${change(d) ? ` <b>· ${esc(plural(change(d), 'changé', 'changés'))}</b>` : ''}</summary><div class="apa-pli-b"></div></details>` : ''}</li>`;
        const peindreMes = () => { const l = ordre(); mes.innerHTML = nb(l.map(une).join('')); };
        const ouvrir = det => { const b = det.querySelector('.apa-pli-b'); if (b.dataset.ok) return; b.dataset.ok = '1'; reglagesDe(b, K.avoir(det.dataset.apaSoi || det.dataset.apaRg), det.dataset.apaRg ? 'regles' : 'soi'); };
        pg.addEventListener('toggle', ev => { const d = ev.target; if (d.open && (d.dataset?.apaSoi || d.dataset?.apaRg)) ouvrir(d); }, true);
        pg.addEventListener('change', ev => {
            const t = ev.target, d = t.dataset, li = t.closest('[data-apa-cle]'); if (d.apaC) { save({[d.apaC]: t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value}); return; }
            if (!li) return; const c = li.dataset.apaCle; if (d.apaOff !== undefined) save({off: t.checked ? settings().off.filter(x => x !== c) : [...new Set([...settings().off, c])]}); else if (d.apaNom !== undefined) { const n = {...settings().noms}, v = t.value.trim(); if (v) n[c] = v; else delete n[c]; save({noms: n}); }
        });
        pg.addEventListener('click', ev => {
            const t = ev.target.closest('button'), d = t?.dataset; if (!t) return;
            if (d.apaHaut) { const l = ordre().map(x => x.cle), i = l.indexOf(t.closest('[data-apa-cle]').dataset.apaCle), j = i + Number(d.apaHaut); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; save({ordre: l}); peindreMes(); mes.querySelector(`[data-apa-cle="${CSS.escape(l[j])}"] [data-apa-haut="${d.apaHaut}"]`)?.focus(); return; }
            if (d.apaRaz !== undefined) { const was = {...settings()}; save(null); reglages(token); undoToast(T('Réglages remis comme au départ. Tes modèles de ligne sont gardés.'), {undo: async () => { save(was); reglages(token); }}); }
        });
        peindreMes(); listeModeles(pg.querySelector('[data-apa-md]'));
        if (cle && K.avoir(cle)) { pg.querySelectorAll(`[data-apa-soi="${CSS.escape(cle)}"], [data-apa-rg="${CSS.escape(cle)}"]`).forEach(x => { x.open = true; ouvrir(x); }); mes.querySelector(`[data-apa-cle="${CSS.escape(cle)}"]`)?.scrollIntoView({block: 'start'}); }
        return token;
    }

    Object.assign(U, {choisir, page, settings: reglages, modeles, reglerArchive, passer, REV, propre});
})();
