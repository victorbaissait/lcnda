/* LCNDA — 🧩 Champs des blocs, lot H (champs-plus-5) dans le registre window.LCNDA_FIELDS (heritage-champs-registre.js ; serveur :
 * lib/champs_plus_h.php). Essais : tests/test-champs-plus-h.js. Sans doublon : tout reprend ce qui existait déjà.
 *   🤖 Calculé par l'app (5 calculs en plus, lus avec les lectures de l'app) :
 *      🏛 communic  communicabilité de ses actes (les pastilles 🏛 de heritage-archives-dispo.js, GET ad_person ; délais 75 / 100 / 120 ans du
 *                   Code du patrimoine) et « publication en ligne possible ? » (la règle des exports « pour partager » : vivant, confidentiel,
 *                   ou sans décès et né il y a moins de 100 ans = non)
 *      🔁 implexe   GET implexe (implexe_data, lib/research.php — Graphiques → Implexe)
 *      🧬 consang   coefficient de Wright (GET diagram_lot_a&what=implexe + LCNDA_DIAGPLUS.inbreeding / fraction : 🔁 Boucles d'implexe)
 *      👶 prenom    d'où vient son prénom (GET prenoms_transmis&person= : 👶 Transmission des prénoms, parrain, grand-parent, aîné mort jeune…)
 *      📷 photoages ses photos de la fiche, rangées par date, l'âge sous chacune
 *      🔤 namevars  (lot E) + réglage « codes phonétiques » : la phonétique de 🔎 Tout chercher (LCNDA_RFR.nameKeys) et le Soundex français
 *   Une seule sorte neuve : 🎵 tune — air ou chanson notée en notation ABC simplifiée écrite à la main (aucune bibliothèque) : partition
 *      SVG dessinée ici, ▶ écoute WebAudio, 🖨 imprimer, 📐 atelier de mise en page.
 *   Réglages : 🖼 Un média de l'app → 🔄 recto / verso retournable ; 📚 Une source de la base → ❝ citation rédigée selon un modèle
 *      (les styles de heritage-citations.js / lib/citation_styles.php, ou le modèle de citation de la source).
 *   📦 Tout faits (ajoutés au catalogue ext.toutFaits.TF) : mention marginale, reconnaissance / légitimation, tutelle / conseil de famille,
 *      inscription maritime (reprend le modèle « Marin ou pêcheur »), carrière (reprend le bloc « Métiers » et les mouvements du modèle
 *      « Carrière dans l'administration »).
 * 🔒 Consultation : jamais un vivant ni une fiche confidentielle (calculs vides pour eux, noms masqués par le serveur). */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, obj, arr, parseDate} = F;
    const ext = () => window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const K = () => ext().champsKit || {};
    const ro = () => F.readOnly();
    const num = v => Number(v) || 0;
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const json = (s, d) => { try { return JSON.parse(s); } catch (_) { return d; } };
    const toast = (m, k) => A().toast?.(m, k);
    const nf1 = (n, d = 1) => Number(n).toLocaleString(document.documentElement.lang || 'fr-FR', {maximumFractionDigits: d});
    const link = (url, txt) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(txt)} ↗</a>`;
    const isDead = p => !!p && (p.living_status === 'deceased' || !!p.death_year || !!p.death_date);
    const hiddenP = p => ro() && (!isDead(p) || Number(p?.is_private)); // 🔒 consultation : ni vivant ni fiche confidentielle
    const pname = p => ndName(p || {}, [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim()) || T('Sans nom');
    const none = t => `<p class="bpp-none muted">${esc(T(t))}</p>`;
    const by = p => num(p?.birth_year) || num(parseDate(p?.birth_date)?.y);
    const personBtn = (id, name) => (num(id) > 0 ? `<button type="button" class="table-link" data-bpp-person="${num(id)}">${esc(name)}</button>` : `<b>${esc(name)}</b>`);
    function extend(type, over) { const old = F.get(type); if (!old || old.cph) return; const d = {}; Object.keys(old).forEach(k => { d[k] = old[k]; }); F.register(Object.assign(d, over(old), {cph: true})); }
    /* un morceau rempli plus tard (lecture à la demande), dès qu'il est dans la page */
    const MOUNT = new Map(); let mountTm = 0;
    const runMounts = () => { mountTm = 0; for (const [id, fn] of MOUNT) { const el = document.getElementById(id); if (el) { MOUNT.delete(id); try { fn(el); } catch (e) { console.warn(e); } } } while (MOUNT.size > 300) MOUNT.delete(MOUNT.keys().next().value); };
    const soonMount = () => { if (!mountTm) mountTm = requestAnimationFrame(runMounts); };
    const mount = fn => { const id = `fxh${Math.random().toString(36).slice(2, 10)}`; MOUNT.set(id, fn); setTimeout(soonMount, 0); return id; };
    new MutationObserver(() => { if (MOUNT.size) soonMount(); }).observe(document.documentElement, {childList: true, subtree: true});

    if (!document.getElementById('h-fxh-css')) {
        const st = document.createElement('style'); st.id = 'h-fxh-css';
        st.textContent = `.h-fxh{display:grid;gap:6px;min-width:0}.h-fxh p{margin:0;overflow-wrap:anywhere}.h-fxh ul{margin:0;padding-left:1.3em}.h-fxh li{overflow-wrap:anywhere}
.h-fxh-tbl{border-collapse:collapse;width:100%;font-size:.92em}.h-fxh-tbl th,.h-fxh-tbl td{border:1px solid var(--ink);padding:2px 6px;text-align:left;overflow-wrap:anywhere}.h-fxh-scroll{overflow-x:auto;max-width:100%}
.h-fxh-pill{display:inline-block;border:2px solid var(--ink);padding:0 6px;font-weight:700;overflow-wrap:anywhere}.h-fxh-pill.is-ok{box-shadow:3px 3px 0 var(--blue,#2f6fde)}
.h-fxh-photos{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}.h-fxh-photos li{width:8em;max-width:100%;display:grid;gap:2px;font-size:.88em;text-align:center;overflow-wrap:anywhere}
.h-fxh-photos button{padding:0;border:2px solid var(--ink);background:none;cursor:zoom-in;display:block;width:100%}.h-fxh-photos img{display:block;width:100%;height:6.5em;object-fit:cover}
.h-fxh-tune{margin:0;display:grid;gap:6px;min-width:0;max-width:100%}.h-fxh-tune svg,.h-fxh-score svg{display:block;width:100%;height:auto;max-width:100%;color:var(--ink,#111)}
.h-fxh-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}.h-fxh-tune pre,.h-fxh-help pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-size:.88em}
.h-fxh-abc{width:100%;min-width:0;box-sizing:border-box;font-family:ui-monospace,Menlo,Consolas,monospace}.h-fxh-score{border:2px solid var(--ink);padding:4px;min-height:2em;background:var(--paper,transparent)}
.h-fxh-rv{display:grid;gap:4px;justify-items:start;min-width:0;max-width:100%}.h-fxh-face{display:grid;gap:2px;min-width:0;max-width:100%}.h-fxh-face img{max-width:100%;height:auto}
.h-fxh-face.is-turn{animation:h-fxh-turn .35s ease}@keyframes h-fxh-turn{from{transform:rotateY(90deg)}to{transform:none}}@media (prefers-reduced-motion:reduce){.h-fxh-face.is-turn{animation:none}}
.h-fxh-back{display:grid;gap:4px;margin-top:6px;min-width:0}.h-fxh-back img{max-width:8em;height:auto;border:2px solid var(--ink)}
.h-fxh-cite{margin:4px 0 0;display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;overflow-wrap:anywhere}.h-fxh-cite>span{flex:1 1 14em;min-width:0;font-style:italic}
.h-fxh-codes td:nth-child(n+2){font-family:ui-monospace,Menlo,Consolas,monospace}`;
        document.head.appendChild(st);
    }

    /* ═════════════════════════ 🤖 Calculé par l'app : 5 calculs en plus ═════════════════════════ */
    const CALCS_H = [['communic', '🏛 Ses actes : communicables ? publiables en ligne ?'], ['implexe', '🔁 Son implexe (ancêtres à plusieurs places)'], ['consang', '🧬 Sa consanguinité (coefficient de Wright)'],
        ['prenom', '👶 D’où vient son prénom'], ['photoages', '📷 Ses photos par âge']];
    const LEGI = 'https://www.legifrance.gouv.fr/search/code?tab_selection=code&searchField=ALL&query=L213-2%20code%20du%20patrimoine&page=1&init=true';
    const ACT = {BIRT: 'Naissance', CHR: 'Baptême', BAPM: 'Baptême', MARR: 'Mariage', DEAT: 'Décès', BURI: 'Sépulture'};
    const later = (detail, fn) => { const id = mount(async host => { try { host.innerHTML = await fn(); } catch (e) { host.innerHTML = none('Calcul impossible pour cette fiche.'); } }); return `<div id="${id}">${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`}</div>`; };

    /** 🌍 publication en ligne : la règle des exports « pour partager » (gedcom_share_hidden) — vivant, confidentiel, ou probablement vivant */
    function publishRule(p) {
        if (Number(p?.is_private)) return {ok: false, why: 'Fiche confidentielle : jamais publiée.'};
        if (p?.living_status === 'living') return {ok: false, why: 'Personne vivante : rien en ligne sans son accord.'};
        const y = by(p);
        if (!isDead(p) && (!y || y > new Date().getFullYear() - 100)) return {ok: false, why: 'Pas de décès noté et née il y a moins de 100 ans (ou naissance inconnue) : comptée comme vivante, comme dans les exports pour partager.'};
        return {ok: true, why: 'Personne décédée : sa fiche peut être publiée (arbre en ligne, site, export pour partager). Ses actes de naissance et de mariage de moins de 75 ans restent réservés.'};
    }
    async function communicBody(me) {
        const AD = ext().archivesDispo, pub = publishRule(me), y = by(me), dy = num(me?.death_year) || num(parseDate(me?.death_date)?.y);
        let items = [];
        if (!ro() && AD?.badgeHtml) { try { items = arr((await A().api('ad_person', {id: num(me.id)})).items).filter(st => ACT[st.tag]); } catch (_) { items = []; } }
        const acts = items.length ? `<ul>${items.map(st => { const yy = num(String(st.date || '').match(/\d{4}/)?.[0]), d = st.tag === 'BIRT' || st.tag === 'MARR' ? 75 : 0;
            const rule = d ? (yy ? T('75 ans : communicable à tous en {y}', {y: String(yy + 75)}) : T('75 ans après l’acte')) : T('communicable à tous tout de suite');
            return `<li><b>${esc(T(ACT[st.tag]))}</b>${st.date ? ` ${esc(st.date)}` : ''}${st.place ? ` — ${esc(st.place)}` : ''} ${AD.badgeHtml(st)} <small class="muted">${esc(rule)}</small></li>`; }).join('')}</ul>`
            : `<p class="muted">${esc(T(ro() ? 'Les pastilles des actes ne sont pas montrées en consultation.' : 'Aucun acte de naissance, baptême, mariage, décès ou sépulture dans la fiche.'))}</p>`;
        const other = [T('Dossier médical : 25 ans après le décès (120 ans après la naissance si on ne connaît pas le décès)') + (dy || y ? ` · ${T('en {y}', {y: String(dy ? dy + 25 : y + 120)})}` : ''), T('Documents de justice qui concernent un mineur : 100 ans après leur date'),
            T('Actes notariés, recensements : 75 ans'), T('Documents militaires, vie privée : 50 ans'), T('Actes de décès : tout de suite')];
        return `<div class="h-fxh"><p><span class="h-fxh-pill${pub.ok ? ' is-ok' : ''}">${esc(pub.ok ? T('🌍 Publication en ligne possible') : T('🔒 Pas de publication en ligne'))}</span> <small>${esc(T(pub.why))}</small></p>
            <p><strong>${esc(T('Ses actes aux archives'))}</strong></p>${acts}
            <details><summary>${esc(T('Les autres délais'))}</summary><ul>${other.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
            <p><small class="muted">${esc(T('Code du patrimoine, art. L213-2 : l’app propose, le service d’archives a le dernier mot.'))} ${link(LEGI, 'Légifrance')}</small></p></div>`;
    }
    async function implexeBody(me) {
        const d = await A().api('implexe', {id: num(me.id)}), gens = arr(d.generations).filter(g => g.generation > 1 && g.slots > 0);
        if (!gens.length) return none('Pas encore d’ancêtres dans la base : pas d’implexe à calculer.');
        const rep = arr(d.repeated).filter(r => r.person && !hiddenP(r.person)).slice(0, 8);
        const head = rep.length ? T('Implexe : {p} % — {d} ancêtres différents pour {s} places connues, sur {g} générations.', {p: nf1(d.rate), d: String(num(d.people) - 1), s: String(num(d.slots) - 1), g: String(gens.length)})
            : T('Aucun ancêtre à plusieurs places sur {g} générations : pas d’implexe connu.', {g: String(gens.length)});
        return `<div class="h-fxh"><p><strong>${esc(head)}</strong></p><div class="h-fxh-scroll"><table class="h-fxh-tbl"><thead><tr><th>${esc(T('Génération'))}</th><th>${esc(T('Places possibles'))}</th><th>${esc(T('Places connues'))}</th><th>${esc(T('Personnes différentes'))}</th><th>${esc(T('Implexe'))}</th></tr></thead>
            <tbody>${gens.slice(0, 14).map(g => `<tr><td>${g.generation}</td><td>${g.theoretical == null ? '—' : nf1(g.theoretical, 0)}</td><td>${g.slots}</td><td>${g.people}</td><td>${nf1(g.rate)} %</td></tr>`).join('')}</tbody></table></div>
            ${rep.length ? `<p>${esc(T('À plusieurs places :'))}</p><ul>${rep.map(r => `<li>${personBtn(r.id, pname(r.person))} <small>${esc(T('Sosa {list}', {list: arr(r.sosas).slice(0, 6).join(', ')}))}${num(r.count) > 6 ? ' …' : ''}</small></li>`).join('')}</ul>` : ''}</div>`;
    }
    async function consangBody(me) {
        const P = window.LCNDA_DIAGPLUS; if (!P?.inbreeding || !P.normGraph) return none('Le calcul n’est pas prêt.');
        const pid = num(me.id), r = await A().api('diagram_lot_a', {what: 'implexe', root: pid}), nodes = obj(r.nodes), res = P.inbreeding(P.normGraph(nodes), pid, {maxDepth: 16, maxPaths: 3000});
        if (!res.father || !res.mother) return none('Ses deux parents ne sont pas tous les deux dans la base : pas de calcul.');
        if (!res.loops.length) return none('Pas d’ancêtre commun à ses deux parents dans la base : F = 0 (pas de consanguinité connue).');
        const pure = res.loops.every(l => !l.fa), fr = pure && P.fraction ? P.fraction(res.loops.map(l => l.n1 + l.n2 + 1)).text : '';
        const nm = id => obj(nodes[id]).n || T('Sans nom'), hid = id => /cach/i.test(obj(nodes[id]).n || '');
        const anc = Object.entries(res.byAnc).sort((a, b) => b[1] - a[1]).slice(0, 6);
        return `<div class="h-fxh"><p><strong>${esc(T('Coefficient de consanguinité F = {f}', {f: fr ? `${fr} (${nf1(res.F * 100, 3)} %)` : `${nf1(res.F * 100, 3)} %`}))}</strong></p>
            <p><small>${esc(T('La chance d’avoir reçu deux fois le même gène d’un ancêtre commun à ses deux parents. Repères : enfant de cousins germains 1/16, de cousins issus de germains 1/64.'))}</small></p>
            <p>${esc(T('Chemins entre le père et la mère : {n}. Ancêtres communs :', {n: String(res.loops.length)}))}</p><ul>${anc.map(([id, c]) => `<li>${hid(id) ? esc(nm(id)) : personBtn(id, nm(id))} <small>${esc(nf1(c * 100, 3))} %</small></li>`).join('')}</ul>
            <p><small class="muted">${esc(T('Méthode de Wright, filiations biologiques seulement (comme 🔁 Les boucles d’implexe des diagrammes).'))}</small></p></div>`;
    }
    async function prenomBody(me) {
        const info = await A().api('prenoms_transmis', {person: num(me.id)}), o = info?.origin;
        if (!o) return none('L’app ne trouve pas d’où vient son prénom (parrain, marraine, grand-parent, frère ou sœur mort avant, saint du jour…).');
        const row = x => `<li>${x.kind === 'saint' ? esc(T('saint du jour :')) + ' ' : `${esc(T(String(x.rel || '').replace(/\s*\(.*$/, '')))} `}${personBtn(x.id, x.name)}${x.year ? ` <small>(${esc(String(x.year))})</small>` : ''}
            <br><small>${esc(T(x.rule || ''))}${x.manual ? '' : ` · ${esc(T('indice {n} sur 100', {n: String(x.score)}))}`}</small></li>`;
        const first = String(me.first_name || '').trim().split(/[\s,]+/)[0];
        return `<div class="h-fxh"><p>${esc(T('Son prénom ({first}) vient probablement de :', {first}))}</p><ul>${row(o)}</ul>
            ${arr(info.others).length ? `<details><summary>${esc(T('Autres pistes ({n})', {n: String(arr(info.others).length)}))}</summary><ul>${arr(info.others).slice(0, 5).map(row).join('')}</ul></details>` : ''}
            <p><small class="muted">${esc(T('D’après 👶 Transmission des prénoms : à vérifier dans les actes ; ⋯ sur la fiche pour corriger.'))}</small></p></div>`;
    }
    /** 📷 ses photos (pas les actes scannés), rangées par date, l'âge sous chacune */
    const isPhoto = m => (m.media_type || 'image') === 'image' && (m.filename || m.thumbnail) && (Number(m.is_person_photo) || (!m.document_reference && !m.document_title && !m.transcription && !m.media_subject_type));
    function photoAgesHtml(detail) {
        const me = detail?.person; if (!me) return ''; if (hiddenP(me)) return none('Pas montré en consultation.');
        const b = parseDate(me.birth_date) || (by(me) ? {y: by(me), m: 0, d: 0, approx: true} : null);
        const list = arr(detail.media).filter(isPhoto).map(m => { const d = parseDate(m.date_text) || (num(m.event_year) ? {y: num(m.event_year), m: 0, d: 0, approx: true} : null); return {m, d}; });
        if (!list.length) return none('Aucune photo sur la fiche (Médias → « C’est une photo de la personne »).');
        list.sort((x, y) => (x.d?.y || 9999) - (y.d?.y || 9999) || (x.d?.m || 0) - (y.d?.m || 0) || (x.d?.d || 0) - (y.d?.d || 0));
        const age = d => { if (!d || !b) return ''; let a = d.y - b.y; if (d.m && b.m && (d.m < b.m || (d.m === b.m && d.d && b.d && d.d < b.d))) a--; if (a < 0) return T('date à vérifier (avant sa naissance)');
            return d.approx || b.approx || !d.m || !b.m ? T('vers {n} ans', {n: String(a)}) : a === 0 ? T('moins d’un an') : T('{n} ans', {n: String(a)}); };
        const src = m => (K().mediaSrc ? K().mediaSrc(m.thumbnail || m.filename) : `media/${encodeURIComponent(m.thumbnail || m.filename)}`);
        return `<ul class="h-fxh-photos">${list.slice(0, 60).map(({m, d}) => `<li><button type="button" data-fx-zoom="${esc(m.filename || m.thumbnail)}" data-fx-zoom-id="${num(m.id)}" data-fx-zoom-t="${esc(m.title || '')}" title="${esc(T('🔍 Voir en grand'))}"><img src="${esc(src(m))}" alt="${esc(m.title || T('Photo'))}" loading="lazy"></button>
            <strong>${esc(d ? age(d) || (d.approx ? T('vers {y}', {y: String(d.y)}) : '') : T('sans date'))}</strong><small>${esc([d ? String(d.y) : '', m.title || ''].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`;
    }
    const ASYNC = {communic: communicBody, implexe: implexeBody, consang: consangBody, prenom: prenomBody};

    /* 🔤 14 : les codes phonétiques des variantes du nom (réglage du calcul namevars, lot E) */
    const SDX = {B: 1, P: 1, C: 2, K: 2, Q: 2, D: 3, T: 3, L: 4, M: 5, N: 5, R: 6, G: 7, J: 7, X: 8, Z: 8, S: 8, F: 9, V: 9};
    /** Soundex français (B P = 1, C K Q = 2, D T = 3, L = 4, M N = 5, R = 6, G J = 7, X Z S = 8, F V = 9) : la 1re lettre et 3 chiffres */
    function soundexFr(s) {
        const w = F.fold(s).toUpperCase().replace(/[^A-Z]/g, ''); if (!w) return '';
        let out = w[0], last = SDX[w[0]] || 0;
        for (const ch of w.slice(1)) { const c = SDX[ch] || 0; if (c && c !== last) out += c; if (ch !== 'H' && ch !== 'W') last = c; if (out.length === 4) break; }
        return out.padEnd(4, '0');
    }
    function phonCodes(detail) {
        const me = detail?.person; if (!me || hiddenP(me)) return '';
        const R = window.LCNDA_RFR, names = [];
        [me.last_name, ...arr(detail.variants).filter(v => v.type !== 'misread').map(v => v.last_name)].forEach(n => { n = String(n || '').trim(); if (n && !names.some(x => F.fold(x) === F.fold(n))) names.push(n); });
        if (!names.length) return '';
        const rows = names.map(n => { const k = R?.nameKeys ? R.nameKeys(n) : null; return {n, ph: k?.phon || (R?.phon ? R.phon(n) : ''), sx: soundexFr(k?.bare?.join?.(' ') || n)}; });
        const groups = {}; rows.forEach(r => { if (r.ph) (groups[r.ph] ||= []).push(r.n); });
        const same = Object.values(groups).filter(g => g.length > 1);
        return `<div class="h-fxh"><p><strong>🔊 ${esc(T('Codes phonétiques'))}</strong></p><div class="h-fxh-scroll"><table class="h-fxh-tbl h-fxh-codes"><thead><tr><th>${esc(T('Nom'))}</th><th>${esc(T('Phonétique (🔎 Tout chercher)'))}</th><th>Soundex FR</th></tr></thead>
            <tbody>${rows.map(r => `<tr><td>${esc(r.n)}</td><td>${esc(r.ph || '—')}</td><td>${esc(r.sx || '—')}</td></tr>`).join('')}</tbody></table></div>
            ${same.length ? same.map(g => `<p>${esc(T('Se prononcent pareil : {list}', {list: g.join(', ')}))}</p>`).join('') : ''}
            <p><small class="muted">${esc(T('La phonétique est celle de la recherche de l’app ; le Soundex français sert dans d’autres logiciels et sites.'))} ${link('https://fr.wikipedia.org/wiki/Soundex', 'Soundex (Wikipédia)')}</small></p></div>`;
    }

    function hookBpp() {
        const B = ext().bpp; if (!B || B.cph) return;
        B.cph = true;
        CALCS_H.forEach(c => { if (Array.isArray(B.CALCS) && !B.CALCS.some(x => x[0] === c[0])) B.CALCS.push(c); });
        const orig = B.autoHtml;
        B.autoHtml = (f, b, detail) => {
            const calc = f?.calc;
            if (calc === 'namevars' && f.phon) { const h = orig ? orig(f, b, detail) : ''; const codes = phonCodes(detail); return codes ? h.replace(/<\/div>\s*$/, `${codes}</div>`) : h; }
            if (!ASYNC[calc] && calc !== 'photoages') return orig ? orig(f, b, detail) : '';
            const me = detail?.person; let html;
            if (!me) html = '';
            else if (calc === 'photoages') { try { html = photoAgesHtml(detail); } catch (e) { console.error(e); html = none('Calcul impossible pour cette fiche.'); } }
            else if (hiddenP(me)) html = none('Pas montré en consultation.');
            else html = later(detail, () => ASYNC[calc](me));
            return `<div class="bpp-auto" data-bpp-calc="${esc(calc)}"><span class="section-label">🤖 ${esc(f.label)}</span>${html}</div>`;
        };
    }
    hookBpp(); document.addEventListener('DOMContentLoaded', hookBpp);
    // le réglage « codes phonétiques » : seulement quand le calcul est « Les variantes de son nom »
    extend('auto', old => ({editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) : ''}<label class="checkbox-line span-2" data-fxh-phonrow ${f.calc === 'namevars' ? '' : 'hidden'}><input type="checkbox" data-be="phon" ${f.phon ? 'checked' : ''}> 🔊 ${esc(T('Avec les codes phonétiques (phonétique de Tout chercher, Soundex français)'))}</label>`}));
    document.addEventListener('change', e => { const s = e.target.closest?.('select[data-be="calc"]'); if (!s) return; const r = s.closest('[data-be-i]')?.querySelector('[data-fxh-phonrow]'); if (r) r.hidden = s.value !== 'namevars'; });

    /* ═════════════════════════ 12 🔄 Un média de l'app : recto / verso retournable ═════════════════════════ */
    const mref = v => { const o = obj(v); return num(o.id) > 0 ? o : null; };
    const mimg = (o, cls = '') => (o && o.f ? `<button type="button" class="h-fx-mimg ${cls}" data-fx-zoom="${esc(o.f)}" data-fx-zoom-id="${num(o.id)}" data-fx-zoom-t="${esc(o.t || '')}" title="${esc(T('🔍 Voir en grand'))}"><img src="${esc(K().mediaSrc ? K().mediaSrc(o.f) : `media/${encodeURIComponent(o.f)}`)}" alt="${esc(o.t || '')}" loading="lazy"></button>` : '');
    extend('mediapick', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) : ''}<label class="checkbox-line span-2"><input type="checkbox" data-be="rv" ${f.rv ? 'checked' : ''}> 🔄 ${esc(T('Recto / verso : une 2e image pour le dos (carte postale, photo annotée au dos), retournable'))}</label>`,
        valueEditorHtml: (f, v, c) => {
            const h = old.valueEditorHtml(f, v, c); if (!f.rv || f.slides) return h;
            const b = mref(obj(v).back);
            return `${h}<div class="h-fxh-back" data-fxh-back><span class="pk-lab">${esc(T('Verso (le dos)'))}</span><input type="hidden" name="${c.name}_back" value="${esc(JSON.stringify(b ? {id: num(b.id), f: b.f || '', t: b.t || ''} : {}))}">${K().pickMedia ? K().pickMedia(b?.id, 'image') : ''}<div data-fxh-bprev>${mimg(b)}</div></div>`;
        },
        bind: (box, f, c) => {
            const back = box.querySelector('[data-fxh-back]');
            if (back) back.addEventListener('picker-change', e => { // le verso : jamais le recto (l'écouteur du recto, plus haut, ne l'entend pas)
                e.stopPropagation(); const it = e.detail?.item, h = val(box, `${c.name}_back`); if (!h) return;
                const o = it && it.filename ? {id: num(it.id), f: it.filename, t: it.title || ''} : {}; h.value = JSON.stringify(o); back.querySelector('[data-fxh-bprev]').innerHTML = mimg(o); fire(h);
            });
            old.bind?.(box, f, c);
        },
        readValue: (box, f, c) => {
            const v = old.readValue(box, f, c); if (!f.rv || f.slides || !v || typeof v !== 'object' || Array.isArray(v.items)) return v;
            const b = json(val(box, `${c.name}_back`)?.value || '', {}); return num(b.id) > 0 ? {...v, back: {id: num(b.id)}} : v;
        },
        renderHtml: (f, v, ctx) => {
            const h = old.renderHtml(f, v, ctx), b = mref(obj(v).back); if (!f.rv || f.slides || !b || !h) return h;
            return `<div class="h-fxh-rv" data-fxh-rv><div class="h-fxh-face" data-fxh-face="a">${h}<small>${esc(T('Recto'))}</small></div><div class="h-fxh-face" data-fxh-face="b" hidden>${mimg(b)}<small>${esc(T('Verso'))}</small></div>
                <button type="button" class="button small secondary" data-fxh-turn aria-pressed="false">🔄 ${esc(T('Retourner'))}</button></div>`;
        },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), b = mref(obj(v).back); return b && f.rv ? `${t} (${T('verso : {t}', {t: b.t || b.f || ''})})` : t; },
    }));
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-fxh-turn]'); if (!b) return;
        const w = b.closest('[data-fxh-rv]'), on = b.getAttribute('aria-pressed') !== 'true';
        w.querySelectorAll('[data-fxh-face]').forEach(x => { x.hidden = (x.dataset.fxhFace === 'b') !== on; x.classList.remove('is-turn'); if (!x.hidden) { void x.offsetWidth; x.classList.add('is-turn'); } });
        b.setAttribute('aria-pressed', String(on));
    });

    /* ═════════════════════════ 13 ❝ Une source de la base : la citation rédigée selon un modèle ═════════════════════════ */
    const CITE = [['', 'Non'], ['fr', 'Classique (à la française)'], ['ee', 'Evidence Explained'], ['chicago', 'Chicago'], ['forum', 'Généanet / forum'], ['own', 'Le modèle de citation de la source (sinon Evidence Explained)']];
    extend('sourceref', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) : ''}<label class="span-2">❝ ${esc(T('Citation rédigée selon un modèle'))}<select data-be="cite">${CITE.map(([k, l]) => `<option value="${k}" ${(f.cite || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`,
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx), c = String(obj(v).cite || ''); return c ? `${h}<p class="h-fxh-cite">❝ <span data-fxh-citetext>${esc(c)}</span> <button type="button" class="button small secondary no-print" data-fxh-copy="${esc(c)}">📋 ${esc(T('Copier'))}</button></p>` : h; },
        toText: (f, v, ctx) => String(obj(v).cite || '') || old.toText(f, v, ctx),
    }));
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-fxh-copy]'); if (!b) return;
        const t = b.dataset.fxhCopy || '';
        if (ext().citations?.copy) { ext().citations.copy(t); return; }
        navigator.clipboard?.writeText(t).then(() => toast(T('Citation copiée.'), 'success'), () => toast(T('Copie impossible : sélectionne le texte à la main.'), 'error'));
    });

    /* ═════════════════════════ 6 🎵 Air ou chanson notée (notation ABC simplifiée) ═════════════════════════ */
    const STEP = {C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6}, SEMI = [0, 2, 4, 5, 7, 9, 11];
    const KEYS = {C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7};
    const MINOR = {A: 0, E: 1, B: 2, 'F#': 3, 'C#': 4, 'G#': 5, 'D#': 6, 'A#': 7, D: -1, G: -2, C: -3, F: -4, Bb: -5, Eb: -6, Ab: -7};
    const SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3]; // F C G D A E B · B E A D G C F
    const frac = s => { const m = String(s || '').match(/(\d+)\s*\/\s*(\d+)/); return m && +m[2] ? +m[1] / +m[2] : 0; };
    /** le texte ABC → {title, meter, unit, beat, bpm, fifths, lyrics, ev: [{k: 'n'|'r'|'bar', heads: [{st, oct, acc, shown}], dur, bar}]} */
    function parseAbc(text) {
        const out = {title: '', meter: null, unit: 0, beat: .25, bpm: 0, fifths: 0, lyrics: [], ev: [], bad: 0};
        const body = [];
        String(text || '').split(/\r?\n/).slice(0, 200).forEach(line => {
            const l = line.replace(/%.*$/, '').trimEnd(), h = l.match(/^([A-Za-z]):\s*(.*)$/);
            if (!h) { if (l.trim()) body.push(l); return; }
            const [, k, v] = h;
            if (k === 'T' && !out.title) out.title = v.trim().slice(0, 120);
            else if (k === 'M') { out.meter = /^C\|/.test(v.trim()) ? [2, 2] : /^C/.test(v.trim()) ? [4, 4] : ((m => (m ? [+m[1], +m[2]] : null))(v.match(/(\d+)\s*\/\s*(\d+)/))); }
            else if (k === 'L') out.unit = frac(v) || out.unit;
            else if (k === 'Q') { const m = v.match(/(\d+\s*\/\s*\d+)\s*=\s*(\d+)/); if (m) { out.beat = frac(m[1]) || .25; out.bpm = +m[2]; } else if (/^\s*\d+\s*$/.test(v)) out.bpm = +v; }
            else if (k === 'K') { const m = v.trim().match(/^([A-G][#b]?)\s*(m(?:in(?:or)?)?\b|maj(?:or)?\b)?/); if (m) { const minor = !!m[2] && /^m(in|$|inor)?/.test(m[2]) && !/^maj/.test(m[2]); out.fifths = (minor ? MINOR : KEYS)[m[1]] ?? 0; } }
            else if (k === 'w') out.lyrics.push(v.replace(/[-_*~|]/g, m => (m === '-' ? '-' : m === '~' ? ' ' : '')).replace(/\s*-\s*/g, '').trim());
        });
        if (!out.unit) out.unit = out.meter && out.meter[0] / out.meter[1] < .75 ? 1 / 16 : 1 / 8;
        if (!out.bpm) out.bpm = 120;
        out.bpm = Math.max(20, Math.min(300, out.bpm));
        const keyAcc = st => (out.fifths > 0 ? (SHARPS.slice(0, out.fifths).includes(st) ? 1 : 0) : out.fifths < 0 ? (FLATS.slice(0, -out.fifths).includes(st) ? -1 : 0) : 0);
        let barAcc = {}, tup = 0, tupF = 1, broken = '';
        const s = body.join(' ');
        const len = i => { let j = i, n = ''; while (/\d/.test(s[j] || '')) n += s[j++]; let mul = n ? +n : 1; while (s[j] === '/') { j++; let d = ''; while (/\d/.test(s[j] || '')) d += s[j++]; mul /= d ? +d : 2; } return [mul, j]; };
        const note = i => { // une note : altération, lettre, octave ; → [tête, i]
            let acc = null; while ('^_='.includes(s[i] || '#')) { const c = s[i++]; acc = c === '=' ? 0 : (acc || 0) + (c === '^' ? 1 : -1); }
            const L = s[i]; if (!/[A-Ga-g]/.test(L || '')) return [null, i];
            let oct = L === L.toUpperCase() ? 4 : 5; i++;
            while (s[i] === "'" || s[i] === ',') { oct += s[i] === "'" ? 1 : -1; i++; }
            const st = STEP[L.toUpperCase()], key = `${st}:${oct}`;
            const shown = acc !== null; if (shown) barAcc[key] = acc;
            return [{st, oct: Math.max(1, Math.min(8, oct)), acc: shown ? acc : (key in barAcc ? barAcc[key] : keyAcc(st)), shown, accv: acc}, i];
        };
        const push = e => {
            if (tup > 0) { e.dur *= tupF; tup--; }
            if (broken && out.ev.length) { const p = [...out.ev].reverse().find(x => x.k !== 'bar'); if (p) { const r = broken === '>' ? [1.5, .5] : [.5, 1.5]; p.dur *= r[0]; e.dur *= r[1]; } broken = ''; }
            if (out.ev.length < 2000) out.ev.push(e);
        };
        for (let i = 0; i < s.length;) {
            const c = s[i];
            if (/\s|`|\\/.test(c) || c === ')') { i++; continue; }
            if (c === '"') { const j = s.indexOf('"', i + 1); i = j < 0 ? s.length : j + 1; continue; }
            if (c === '!' || c === '+') { const j = s.indexOf(c, i + 1); i = j < 0 ? s.length : j + 1; continue; }
            if (c === '{') { const j = s.indexOf('}', i + 1); i = j < 0 ? s.length : j + 1; continue; }
            if (c === '(') { if (/\d/.test(s[i + 1] || '')) { const n = +s[i + 1]; tup = n; tupF = n === 2 ? 1.5 : n === 3 ? 2 / 3 : n === 4 ? .75 : (n - 1) / n; i += 2; } else i++; continue; }
            if (c === '>' || c === '<') { broken = c; i++; continue; }
            if (c === '-') { const p = out.ev[out.ev.length - 1]; if (p && p.k === 'n') p.tie = true; i++; continue; }
            if (c === '[' && /[A-Za-z]:/.test(s.slice(i + 1, i + 3))) { const j = s.indexOf(']', i); i = j < 0 ? s.length : j + 1; continue; }
            if ('|:'.includes(c) || (c === '[' && s[i + 1] === '|')) {
                let j = i; while ('|:[]'.includes(s[j] || '#') && j - i < 4) j++; while (/\d/.test(s[j] || '')) j++;
                const t = s.slice(i, j); barAcc = {};
                out.ev.push({k: 'bar', bar: t, end: /:\|/.test(t) || /^:+$/.test(t), start: /\|:/.test(t) || /^::/.test(t), dbl: /\|\||\|\]|\[\|/.test(t)}); i = j; continue;
            }
            if (c === '[') { // un accord : plusieurs notes, une durée
                const heads = []; let j = i + 1;
                while (j < s.length && s[j] !== ']') { const [h, k] = note(j); if (h) { heads.push(h); const [, k2] = len(k); j = k2; } else j++; }
                const [mul, k] = len(j + 1); if (heads.length) push({k: 'n', heads: heads.slice(0, 6), dur: out.unit * mul}); i = k; continue;
            }
            if (c === 'z' || c === 'x') { const [mul, k] = len(i + 1); push({k: 'r', heads: [], dur: out.unit * mul}); i = k; continue; }
            if (c === 'Z') { const [, k] = len(i + 1); i = k; continue; }
            const [h, k] = note(i);
            if (h) { const [mul, k2] = len(k); push({k: 'n', heads: [h], dur: out.unit * mul}); i = k2; continue; }
            out.bad++; i++;
        }
        out.ev = out.ev.filter(e => e.k === 'bar' || (e.dur > 0 && e.dur <= 4));
        return out;
    }
    const midiOf = h => 12 * (h.oct + 1) + SEMI[h.st] + (h.acc || 0);
    /** la partition en SVG (couleur : currentColor — clair, sombre, impression) */
    function abcSvg(text, {W = 720} = {}) {
        const P = parseAbc(text), g = 8, sysH = 13 * g, x0 = 10;
        if (!P.ev.some(e => e.k !== 'bar')) return '';
        const keyW = Math.abs(P.fifths) * 8, headW = 38 + keyW;
        const width = e => (e.k === 'bar' ? 10 : 16 + 30 * Math.sqrt(Math.min(1, e.dur) * 4) / 2 + (e.heads.some(h => h.shown) ? 9 : 0));
        // les mesures, puis les lignes (une mesure trop longue est coupée)
        const systems = [[]]; let x = headW + (P.meter ? 22 : 0);
        const room = () => W - x0 - x;
        const meas = []; let cur = [];
        P.ev.forEach(e => { cur.push(e); if (e.k === 'bar') { meas.push(cur); cur = []; } }); if (cur.length) meas.push(cur);
        meas.forEach(m => { const mw = m.reduce((a, e) => a + width(e), 0); if (mw > room() && systems[systems.length - 1].length) { systems.push([]); x = headW; }
            m.forEach(e => { const w = width(e); if (w > room() && systems[systems.length - 1].length) { systems.push([]); x = headW; } systems[systems.length - 1].push(e); x += w; }); });
        const top = P.title ? 26 : 6, H = top + systems.length * sysH + (P.lyrics.length ? P.lyrics.length * 16 + 6 : 0) + 4;
        let svg = '';
        if (P.title) svg += `<text x="${W / 2}" y="18" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${esc(P.title)}</text>`;
        systems.slice(0, 40).forEach((sys, si) => {
            const y0 = top + si * sysH + 5 * g, yOf = h => y0 + 4 * g - ((h.oct * 7 + h.st) - 30) * g / 2;
            for (let i = 0; i < 5; i++) svg += `<line x1="${x0}" x2="${W - x0}" y1="${y0 + i * g}" y2="${y0 + i * g}" stroke="currentColor" stroke-width="1"/>`;
            svg += `<text x="${x0 + 2}" y="${y0 + 4 * g + 6}" font-size="${6.2 * g}" fill="currentColor" font-family="'Noto Music','Bravura','Segoe UI Symbol','DejaVu Sans',serif">𝄞</text>`;
            const ksteps = P.fifths > 0 ? SHARPS.slice(0, P.fifths) : FLATS.slice(0, -P.fifths), kOct = P.fifths > 0 ? [5, 5, 5, 5, 4, 5, 4] : [4, 5, 4, 5, 4, 5, 4];
            ksteps.forEach((st, i) => { svg += `<text x="${x0 + 34 + i * 8}" y="${yOf({st, oct: kOct[i]}) + 4}" font-size="${1.6 * g}" fill="currentColor">${P.fifths > 0 ? '♯' : '♭'}</text>`; });
            let xx = x0 + headW;
            if (si === 0 && P.meter) { svg += `<text x="${xx}" y="${y0 + 2 * g - 1}" font-size="${2.1 * g}" font-weight="700" fill="currentColor">${P.meter[0]}</text><text x="${xx}" y="${y0 + 4 * g - 1}" font-size="${2.1 * g}" font-weight="700" fill="currentColor">${P.meter[1]}</text>`; xx += 22; }
            const total = sys.reduce((a, e) => a + width(e), 0), stretch = sys === systems[systems.length - 1] ? 1 : Math.max(1, (W - x0 - xx) / Math.max(1, total));
            sys.forEach(e => {
                const w = width(e) * stretch;
                if (e.k === 'bar') { const bx = Math.min(W - x0, xx + 4); svg += `<line x1="${bx}" x2="${bx}" y1="${y0}" y2="${y0 + 4 * g}" stroke="currentColor" stroke-width="${e.dbl ? 3 : 1.2}"/>`;
                    if (e.end) svg += `<circle cx="${bx - 5}" cy="${y0 + 1.5 * g}" r="1.6" fill="currentColor"/><circle cx="${bx - 5}" cy="${y0 + 2.5 * g}" r="1.6" fill="currentColor"/>`;
                    if (e.start) svg += `<circle cx="${bx + 5}" cy="${y0 + 1.5 * g}" r="1.6" fill="currentColor"/><circle cx="${bx + 5}" cy="${y0 + 2.5 * g}" r="1.6" fill="currentColor"/>`;
                    xx += w; return; }
                const acc = e.heads.some(h => h.shown) ? 9 : 0, hx = xx + acc + 6, base = 2 ** Math.floor(Math.log2(e.dur + 1e-9)), dot = Math.abs(e.dur / base - 1.5) < .01;
                if (e.k === 'r') {
                    const cy = y0 + 2 * g;
                    if (base >= 1) svg += `<rect x="${hx - 5}" y="${y0 + g}" width="10" height="${g / 2}" fill="currentColor"/>`;
                    else if (base >= .5) svg += `<rect x="${hx - 5}" y="${y0 + 1.5 * g}" width="10" height="${g / 2}" fill="currentColor"/>`;
                    else if (base >= .25) svg += `<path d="M${hx - 2} ${cy - 10} l5 6 l-5 5 l5 6 q-6 -2 -4 4" fill="none" stroke="currentColor" stroke-width="2"/>`;
                    else { svg += `<circle cx="${hx - 2}" cy="${cy - 4}" r="2.2" fill="currentColor"/><path d="M${hx - 2} ${cy - 3} q4 1 6 -3 l-5 14" fill="none" stroke="currentColor" stroke-width="1.5"/>`; if (base < .125) svg += `<circle cx="${hx - 4}" cy="${cy + 3}" r="2.2" fill="currentColor"/>`; }
                    if (dot) svg += `<circle cx="${hx + 8}" cy="${cy - 2}" r="1.6" fill="currentColor"/>`;
                    xx += w; return;
                }
                const ys = e.heads.map(yOf), open = base >= .5, up = e.heads.reduce((a, h) => a + h.oct * 7 + h.st, 0) / e.heads.length < 34;
                e.heads.forEach((h, i) => {
                    const y = ys[i], d = h.oct * 7 + h.st;
                    for (let L = 28; L >= d; L -= 2) svg += `<line x1="${hx - 9}" x2="${hx + 9}" y1="${y0 + 4 * g - (L - 30) * g / 2}" y2="${y0 + 4 * g - (L - 30) * g / 2}" stroke="currentColor" stroke-width="1"/>`;
                    for (let L = 40; L <= d; L += 2) svg += `<line x1="${hx - 9}" x2="${hx + 9}" y1="${y0 + 4 * g - (L - 30) * g / 2}" y2="${y0 + 4 * g - (L - 30) * g / 2}" stroke="currentColor" stroke-width="1"/>`;
                    svg += `<ellipse cx="${hx}" cy="${y}" rx="${g * .66}" ry="${g * .46}" transform="rotate(-20 ${hx} ${y})" fill="${open ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="${open ? 1.6 : 1}"/>`;
                    if (h.shown) svg += `<text x="${hx - 15}" y="${y + 4}" font-size="${1.5 * g}" fill="currentColor">${h.accv === 0 ? '♮' : h.accv > 0 ? '♯' : '♭'}</text>`;
                    if (dot) svg += `<circle cx="${hx + 9}" cy="${y - (d % 2 === 0 ? g / 2 : 0)}" r="1.6" fill="currentColor"/>`;
                });
                if (base < 1) {
                    const sx = up ? hx + g * .62 : hx - g * .62, yA = up ? Math.max(...ys) : Math.min(...ys), yB = up ? Math.min(...ys) - 3.5 * g : Math.max(...ys) + 3.5 * g;
                    svg += `<line x1="${sx}" x2="${sx}" y1="${yA}" y2="${yB}" stroke="currentColor" stroke-width="1.3"/>`;
                    const flags = base < .125 ? 2 : base < .25 ? 1 : 0;
                    for (let f = 0; f < flags; f++) { const fy = yB + (up ? f * 6 : -f * 6); svg += `<path d="M${sx} ${fy} q7 ${up ? 6 : -6} 5 ${up ? 14 : -14}" fill="none" stroke="currentColor" stroke-width="1.6"/>`; }
                }
                xx += w;
            });
        });
        P.lyrics.forEach((l, i) => { svg += `<text x="${x0}" y="${top + systems.length * sysH + 14 + i * 16}" font-size="12" font-style="italic" fill="currentColor">${esc(l.slice(0, 200))}</text>`; });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(P.title ? T('Partition : {t}', {t: P.title}) : T('Partition'))}">${svg}</svg>`;
    }
    /* ▶ l'écoute (WebAudio, un son doux) : reprises simples |: … :| jouées deux fois */
    let player = null;
    function stopPlay() { if (!player) return; try { player.ctx.close(); } catch (_) {} clearTimeout(player.tm); player.btn?.setAttribute('aria-pressed', 'false'); if (player.btn) player.btn.textContent = `▶ ${T('Écouter')}`; player = null; }
    function play(text, btn) {
        if (player) { const same = player.btn === btn; stopPlay(); if (same) return; }
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { toast(T('Ce navigateur ne sait pas jouer de son.'), 'error'); return; }
        const P = parseAbc(text), seq = []; let from = 0, done = new Set();
        for (let i = 0; i < P.ev.length && seq.length < 4000; i++) { const e = P.ev[i]; if (e.k === 'bar') { if (e.end && !done.has(i)) { done.add(i); i = from - 1; continue; } if (e.start) from = i + 1; continue; } seq.push(e); }
        if (!seq.length) { toast(T('Rien à jouer : écris des notes (C D E F G A B).'), 'error'); return; }
        const ctx = new AC(), sec = d => (d / P.beat) * 60 / P.bpm; let t = ctx.currentTime + .08;
        seq.forEach((e, i) => {
            const len = sec(e.dur);
            if (e.k === 'n' && !(i && seq[i - 1].tie && seq[i - 1].heads?.[0] && midiOf(seq[i - 1].heads[0]) === midiOf(e.heads[0]))) {
                let L = len; for (let j = i; seq[j]?.tie && seq[j + 1]?.k === 'n' && midiOf(seq[j + 1].heads[0]) === midiOf(e.heads[0]); j++) L += sec(seq[j + 1].dur);
                e.heads.forEach(h => { const o = ctx.createOscillator(), gn = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((midiOf(h) - 69) / 12);
                    const v = .22 / e.heads.length; gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(v, t + .02); gn.gain.exponentialRampToValueAtTime(.0001, t + Math.max(.05, L * .95));
                    o.connect(gn).connect(ctx.destination); o.start(t); o.stop(t + L); });
            }
            t += len;
        });
        player = {ctx, btn}; btn?.setAttribute('aria-pressed', 'true'); if (btn) btn.textContent = `■ ${T('Arrêter')}`;
        player.tm = setTimeout(stopPlay, (t - ctx.currentTime) * 1000 + 300);
    }
    const SAMPLE = 'T:Au clair de la lune\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nC C C D | E2 D2 | C E D D | C4 |\nC C C D | E2 D2 | C E D D | C4 |]\nw:Au clair de la lu-ne, mon a-mi Pier-rot';
    const abcOf = v => (typeof v === 'string' ? v : String(obj(v).abc || ''));
    const tuneTitle = abc => parseAbc(abc).title || T('Air noté');
    const HELP = 'C D E F G A B = do ré mi fa sol la si ; c d e… une octave au-dessus (c\' encore une), C, une octave en dessous. A2 = deux fois plus long, A/2 = deux fois plus court, A3/2 = pointé. z = un silence ; | = une barre de mesure ; |: … :| = une reprise ; ^ = dièse, _ = bémol, = = bécarre ; [CEG] = un accord. En-têtes : T: le titre, M: la mesure (3/4), L: la durée de base (1/8), Q: le tempo (1/4=100), K: la tonalité (G, Dm), w: les paroles.';
    F.register({type: 'tune', icon: '🎵', label: 'Air ou chanson notée', help: 'Un air, une berceuse, une chanson de la famille écrits en notes (notation ABC simple) : la partition et l’écoute', cat: 'media', full: true,
        valueEditorHtml: (f, v, c) => `<div class="h-fxh" data-fxh-tuned><textarea class="h-fxh-abc" name="${c.name}" rows="7" maxlength="4000" spellcheck="false" placeholder="${esc('T:…\nK:C\nC D E F | G2 G2 |')}"${c.req}>${esc(abcOf(v))}</textarea>
            <div class="h-fxh-bar"><button type="button" class="button small secondary" data-fxh-sample>📝 ${esc(T('Mettre un exemple'))}</button><button type="button" class="button small secondary" data-fxh-play aria-pressed="false">▶ ${esc(T('Écouter'))}</button></div>
            <div class="h-fxh-score" data-fxh-score aria-live="polite">${abcSvg(abcOf(v))}</div>
            <details class="h-fxh-help"><summary>${esc(T('Comment écrire les notes ?'))}</summary><p>${esc(T(HELP))}</p><p>${link('https://abcnotation.com/wiki/abc:standard:v2.1', T('La notation ABC (norme 2.1)'))}</p></details></div>`,
        bind: (box, f, c) => {
            const ta = val(box, c.name), sc = box.querySelector('[data-fxh-score]'); if (!ta || !sc || ta.dataset.fxhBound) return; ta.dataset.fxhBound = '1';
            let tm = 0; const draw = () => { sc.innerHTML = abcSvg(ta.value) || `<p class="muted">${esc(T('La partition apparaît ici.'))}</p>`; };
            ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 250); });
            box.addEventListener('click', e => {
                if (e.target.closest('[data-fxh-play]')) { play(ta.value, e.target.closest('[data-fxh-play]')); return; }
                if (!e.target.closest('[data-fxh-sample]')) return;
                const before = ta.value; ta.value = SAMPLE; fire(ta); draw();
                if (before.trim()) (A().undoToast ? A().undoToast(T('Exemple mis à la place de tes notes.'), {undo: () => { ta.value = before; fire(ta); draw(); }}) : toast(T('Exemple mis à la place de tes notes.')));
            });
        },
        readValue: (box, f, c) => { const ta = val(box, c.name); if (!ta) return undefined; const a = ta.value.replace(/\r/g, '').trim().slice(0, 4000); return a ? {abc: a} : ''; },
        isEmpty: (f, v) => !abcOf(v).trim(),
        renderHtml: (f, v) => {
            const abc = abcOf(v).trim(); if (!abc) return ''; const svg = abcSvg(abc);
            return `<figure class="h-fxh-tune" data-fxh-tune="${esc(abc)}">${svg || `<p class="muted">${esc(T('Pas de note lisible.'))}</p>`}<figcaption class="h-fxh-bar no-print"><button type="button" class="button small secondary" data-fxh-play aria-pressed="false">▶ ${esc(T('Écouter'))}</button>
                ${svg ? `<button type="button" class="button small secondary" data-fxh-print>🖨 ${esc(T('Imprimer'))}</button>${ro() ? '' : `<button type="button" class="button small secondary" data-fxh-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`}` : ''}</figcaption>
                <details class="no-print"><summary>${esc(T('Les notes écrites (ABC)'))}</summary><pre>${esc(abc)}</pre></details></figure>`;
        },
        toText: (f, v) => { const abc = abcOf(v).trim(); return abc ? `${tuneTitle(abc)} (${T('notation ABC')}) : ${abc.replace(/\s*\n\s*/g, ' / ')}` : ''; }});
    document.addEventListener('click', e => {
        const fig = e.target.closest?.('[data-fxh-tune]'); if (!fig) return;
        const abc = fig.dataset.fxhTune || '';
        if (e.target.closest('[data-fxh-play]')) { play(abc, e.target.closest('[data-fxh-play]')); return; }
        const P = parseAbc(abc), svg = abcSvg(abc).replace(/currentColor/g, '#000'); if (!svg) return;
        if (e.target.closest('[data-fxh-print]')) {
            const html = `<div style="padding:10mm;font-family:Georgia,serif;color:#000">${svg.replace(/width="\d+" height="\d+"/, 'width="100%"')}</div>`;
            if (window.LCNDA_UI?.openPrintDialog) window.LCNDA_UI.openPrintDialog({title: P.title || T('Partition'), key: 'fx-tune', paper: 'A4', photos: false, html}); else toast(T('L’impression n’est pas encore prête.'), 'error');
            return;
        }
        if (!e.target.closest('[data-fxh-layout]') || ro()) return;
        const Kit = ext().layoutKit; if (!Kit?.openEditor) { toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        try { // la partition en image, le titre et les paroles en blocs de texte modifiables
            const th = (Kit.THEMES || [])[0] || {}, doc = Kit.themeDoc(th, ''), bx = Kit.box(doc, 0), src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg.replace(/<text[^>]*font-size="15"[^>]*>.*?<\/text>/, ''))));
            const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/), h = Math.min(bx.h - 40, bx.w * (vb ? +vb[2] / +vb[1] : .4));
            const items = [Kit.textItem({x: bx.x, y: bx.y, w: bx.w, h: 14, html: `<p data-ps="ps-title">${esc(P.title || T('Partition'))}</p>`, name: T('Titre')}),
                Kit.shapeItem('frame', {x: bx.x, y: bx.y + 18, w: bx.w, h, src, srcName: T('Partition'), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, lockRatio: true, name: T('Partition')})];
            if (P.lyrics.length) items.push(Kit.textItem({x: bx.x, y: bx.y + 22 + h, w: bx.w, h: 10 + 6 * P.lyrics.length, html: P.lyrics.map(l => `<p>${esc(l)}</p>`).join(''), name: T('Paroles')}));
            doc.title = P.title || T('Partition'); doc.pages = [{id: Kit.nid('p'), master: 'A', items}];
            Kit.openEditor({id: 0, name: doc.title, doc});
        } catch (err) { toast(err.message || String(err), 'error'); }
    });

    /* ═════════════════════════ 📦 Tout faits en plus (catalogue de heritage-champs-toutfaits.js) ═════════════════════════ */
    const SRC = ['text', 'Source (cote, registre, page)'];
    const MORE_TF = [
        {id: 'margin', icon: '🖋', name: 'Mention marginale', help: 'La mention écrite en marge d’un acte : sorte, date, texte, officier', row: 'Mention',
            sub: [['select', 'Sorte', ['mariage', 'divorce', 'décès', 'reconnaissance', 'légitimation', 'adoption', 'rectification', 'changement de nom', 'nationalité', 'autre']], ['text', 'En marge de l’acte de'], ['date', 'Date de la mention'], ['place', 'Commune'],
                ['longtext', 'Texte de la mention (tel qu’écrit)'], ['text', 'Officier ou autorité'], ['sourceref', 'Source de la base']]},
        {id: 'recognition', icon: '👶', name: 'Reconnaissance, légitimation', help: 'Un enfant reconnu ou légitimé : par qui, quand, dans quel acte', sub: [['select', 'Acte', ['reconnaissance', 'légitimation par mariage', 'légitimation par jugement', 'adoption', 'désaveu', 'autre']],
            ['person', 'Enfant'], ['person', 'Reconnu par'], ['date', 'Date'], ['place', 'Lieu'], ['select', 'Où c’est écrit', ['acte à part', 'acte de naissance', 'acte de mariage des parents', 'mention marginale', 'jugement']], ['text', 'Officier, notaire ou tribunal'], SRC]},
        {id: 'guardian', icon: '🛡️', name: 'Tutelle, conseil de famille', help: 'Tuteur, subrogé tuteur, membres du conseil de famille, décision', sub: [['select', 'Mesure', ['tutelle', 'curatelle', 'émancipation', 'conseil de famille', 'avis de parents', 'autre']],
            ['people', 'Mineurs concernés'], ['person', 'Tuteur ou tutrice'], ['person', 'Subrogé tuteur'], ['text', 'Juge de paix, tribunal'], ['date', 'Date'], ['place', 'Lieu'], ['people', 'Membres du conseil de famille'], ['longtext', 'Décision, comptes de tutelle'], SRC]},
        {id: 'maritime', icon: '⚓', name: 'Inscription maritime', help: 'Quartier, folio, navires, embarquements (le modèle « Marin ou pêcheur »)', from: 'model:marin', row: 'Embarquement',
            add: [['select', 'Inscrit comme', ['mousse', 'novice', 'matelot', 'inscrit provisoire', 'inscrit définitif', 'hors service']], ['text', 'Matricule']]},
        {id: 'career', icon: '📈', name: 'Carrière, postes successifs', help: 'Une ligne par poste : employeur, grade, lieu, du… au…', from: 'app:Métiers', row: 'Poste',
            add: [['text', 'Grade, qualification'], ['select', SENS('Mouvement', 'movement'), ['entrée', 'promotion', 'mutation', 'sanction', 'congé', 'retraite', 'autre']], ['text', 'Salaire (tel qu’écrit)'], SRC]},
    ];
    function addTf() { const TF = ext().toutFaits?.TF; if (!Array.isArray(TF)) return; MORE_TF.forEach(x => { if (!TF.some(y => y.id === x.id)) TF.push(x); }); }
    addTf(); document.addEventListener('DOMContentLoaded', addTf);

    (window.LCNDA_EXT = window.LCNDA_EXT || {}).champsPlusH = {parseAbc, abcSvg, soundexFr, publishRule, photoAgesHtml, MORE_TF}; // pour les essais
})();
