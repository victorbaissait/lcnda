/* LCNDA — 🐾 Animaux de compagnie : la liste (Listes → Animaux de compagnie), la fiche d'un animal (identité, race,
 * identification, éleveur, propriétaires, titres, santé, mesures, vie, photos, recueils), son pedigree sur plusieurs
 * générations avec le taux de consanguinité (méthode de Wright), sa descendance et ses frères et sœurs ;
 * le bloc « Animaux de compagnie » de la fiche d'une personne et le widget du tableau de bord.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const key of ['personBlocks', 'lists', 'dashboard']) ext[key] = ext[key] || {};
    const A = () => window.LCNDA_APP;
    const esc = v => A().escapeHtml(v ?? '');
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const plural = (n, one, many) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : many || one + 's'}`);
    const pl = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${n > 1 ? many : one}`);
    const nl = v => esc(v).replace(/\n/g, '<br>');
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const S = () => A().state;
    // ✍️ les mots accordés avec le sexe de l'animal (M / F ; sans sexe : le réglage « Accord des mots », app-accord.js)
    const accSex = (sex, w, x) => (window.LCNDA_ACCORD?.accord || ((_, t) => t))(sex || 'unknown', w, x === undefined ? {} : {x});
    const PET_ACC = {birth_date: ['Né(e) le', 'Naissance le'], neutered_date: ['Stérilisé(e) le', 'Stérilisation le'], death_date: ['Mort(e) le', 'Mort le']};
    const PET_ACC_BOX = {neutered: 'stérilisé(e)', deceased: 'décédé(e)'};
    // le sexe change dans le formulaire : les mots suivent tout de suite
    document.addEventListener('change', e => { const sel = e.target; if (!sel.matches?.('select[name="sex"]')) return; const form = sel.closest('form'); if (!form || !form.querySelector('[name="neutered_date"]')) return;
        Object.entries(PET_ACC).forEach(([n, [w, x]]) => { const t = form.querySelector(`[name="${n}"]`)?.closest('label')?.firstChild; if (t && t.nodeType === 3) t.textContent = accSex(sel.value, w, x); });
        Object.entries(PET_ACC_BOX).forEach(([n, w]) => { const t = form.querySelector(`input[name="${n}"]`)?.parentElement?.querySelector('span'); if (t) t.textContent = accSex(sel.value, w); }); });
    const fmt = n => Number(n || 0).toLocaleString('fr-FR');
    const isCurrent = token => token === S().workspaceToken && S().module === 'listes' && S().listType === 'pets';
    const personLink = (id, name) => id ? `<button type="button" class="table-link" data-h-person="${Number(id)}">${esc(name || 'Personne')}</button>` : esc(name || '');
    const SPECIES_ICON0 = {chien: '🐕', chat: '🐈', cheval: '🐎', lapin: '🐇', rongeur: '🐹', oiseau: '🐦', poisson: '🐟', reptile: '🐢', ferme: '🐄', sauvage: '🦊', marin: '🐬', abeilles: '🐝', autre: '🐾'};
    const SPECIES0 = {chien: 'Chien', chat: 'Chat', cheval: 'Cheval, poney, âne', lapin: 'Lapin', rongeur: 'Rongeur (cochon d’Inde, hamster…)', oiseau: 'Oiseau', poisson: 'Poisson', reptile: 'Reptile, tortue', ferme: 'Animal de la ferme (vache, chèvre, mouton…)', sauvage: 'Mammifère sauvage (loup, cerf, singe…)', marin: 'Animal marin (dauphin, baleine, phoque…)', abeilles: 'Abeilles (ruche)', autre: 'Autre'};
    /* Réglages des animaux (Réglages → Animaux) : espèces (les siennes, ordre, cachées), parties et champs du formulaire, pour tous ou par espèce */
    const PREFS_KEY = 'genealogie-pet-prefs';
    const EDITOR_SECS = [['pe1', '🪪 Identité'], ['pe2', '🔖 Identification'], ['pe3', '🌳 Parents'], ['pe4', '🏠 Maîtres'], ['pe5', '🏆 Titres'], ['pe6', '🩺 Santé'], ['pe7', '📏 Mesures'], ['pe8', '📅 Vie'], ['pe9', '📖 Histoire'], ['pe10', '📷 Photos']];
    // tous les champs du formulaire, partie par partie, dans l'ordre de l'app (nom et espèce : toujours montrés)
    const FIELDS = [['pe1', 'name', 'Nom'], ['pe1', 'registered_name', 'Nom d’affixe / nom officiel'], ['pe1', 'call_name', 'Appelé'], ['pe1', 'species', 'Espèce'], ['pe1', 'breed', 'Race'], ['pe1', 'variety', 'Variété'], ['pe1', 'sex', 'Sexe'], ['pe1', 'neutered', 'Stérilisation'], ['pe1', 'color', 'Robe, couleur'], ['pe1', 'markings', 'Marques particulières'], ['pe1', 'coat', 'Poil'], ['pe1', 'eyes', 'Yeux'], ['pe1', 'height', SENS('Taille', 'height')], ['pe1', 'weight', 'Poids'], ['pe1', 'birth', 'Naissance (date, lieu)'], ['pe1', 'death', 'Décès (date, lieu, cause, repose)'],
        ['pe2', 'microchip', 'Puce électronique'], ['pe2', 'tattoo', 'Tatouage'], ['pe2', 'passport', 'Passeport'], ['pe2', 'registry', 'Livre des origines'], ['pe2', 'registration', 'N° d’inscription'], ['pe2', 'pedigree_number', 'N° de pedigree'], ['pe2', 'ueln', 'UELN (chevaux)'], ['pe2', 'dna', 'ADN'], ['pe2', 'breeder', 'Éleveur'], ['pe2', 'affix', 'Affixe'], ['pe2', 'breeder_address', 'Adresse de l’élevage'], ['pe2', 'litter', SENS('Portée', 'litter')],
        ['pe3', 'sire_id', 'Père (dans la base)'], ['pe3', 'sire_name', 'Nom du père'], ['pe3', 'sire_registration', 'Inscription du père'], ['pe3', 'dam_id', 'Mère (dans la base)'], ['pe3', 'dam_name', 'Nom de la mère'], ['pe3', 'dam_registration', 'Inscription de la mère'],
        ['pe4', 'owners', 'Ses maîtres (liste)'], ['pe5', 'titles', 'Titres et concours (liste)'],
        ['pe6', 'vet', 'Vétérinaire'], ['pe6', 'insurance', 'Assurance'], ['pe6', 'allergies', 'Allergies'], ['pe6', 'food', 'Alimentation'], ['pe6', 'medical', 'Santé (texte)'], ['pe6', 'vaccines', 'Vaccins et traitements'], ['pe6', 'tests', 'Tests de santé et ADN'],
        ['pe7', 'measures', 'Relevés de poids et taille'], ['pe8', 'events', 'Les moments de sa vie'], ['pe8', 'character', SENS('Caractère', 'temperament')], ['pe8', 'habits', 'Habitudes, jeux'],
        ['pe9', 'story', 'Son histoire'], ['pe9', 'memories', 'Souvenirs'], ['pe9', 'notes', 'Notes'], ['pe9', 'sources', 'Sources'], ['pe10', 'media', 'Photos et documents']];
    const LOCKED = ['name', 'species'];
    const FTYPES = [['text', 'Texte court'], ['textarea', 'Texte long'], ['date', 'Date'], ['number', 'Nombre'], ['check', 'Case oui / non'], ['select', 'Liste de choix']];
    const allSecs = pr => [...EDITOR_SECS, ...pr.customSecs.map(c => [c.k, `${c.icon} ${c.label}`])];
    const allFields = pr => [...FIELDS, ...pr.customFields.map(f => [f.sec, f.k, f.label])];
    const prefsDefault = () => ({species: [], speciesOrder: Object.keys(SPECIES0), speciesHidden: [], customSecs: [], customFields: [], cfg: {'*': {hidden: [], fields: ['ueln']}, cheval: {hidden: [], fields: []}}});
    // un réglage (ordre des parties, parties cachées, champs cachés, ordre des champs) remis d'aplomb
    function cleanCfg(c, pr) {
        const secs = allSecs(pr).map(x => x[0]), fl = allFields(pr), arr = v => Array.isArray(v) ? v : [];
        const order = [...arr(c?.order).filter(k => secs.includes(k)), ...secs.filter(k => !arr(c?.order).includes(k))];
        const forder = {}; secs.forEach(sk => { const keys = fl.filter(x => x[0] === sk).map(x => x[1]), saved = arr(c?.forder?.[sk]).filter(k => keys.includes(k)); forder[sk] = [...saved, ...keys.filter(k => !saved.includes(k))]; });
        return {order, hidden: arr(c?.hidden).filter(k => k !== 'pe1' && secs.includes(k)), fields: arr(c?.fields).filter(k => !LOCKED.includes(k) && fl.some(x => x[1] === k)), forder};
    }
    function petPrefs() {
        let v = null; try { v = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null'); } catch (_) {}
        const d = prefsDefault(); if (!v || typeof v !== 'object') v = d;
        const str = (x, n, def) => String(x ?? def).replace(/[<>"`]/g, '').slice(0, n); // ni balise ni guillemet : ces noms sont écrits tels quels dans la page
        const species = (Array.isArray(v.species) ? v.species : []).filter(x => x && /^my_[a-z0-9_-]{1,30}$/.test(String(x.k))).map(x => ({k: String(x.k), label: str(x.label, 60, 'Espèce'), icon: str(x.icon || '🐾', 4)})).slice(0, 60);
        const customSecs = (Array.isArray(v.customSecs) ? v.customSecs : []).filter(x => x && /^cs_[a-z0-9]{1,30}$/.test(String(x.k))).map(x => ({k: String(x.k), label: str(x.label, 60, 'Catégorie'), icon: str(x.icon || '🗂️', 4)})).slice(0, 30);
        const secKeys = [...EDITOR_SECS.map(x => x[0]), ...customSecs.map(x => x.k)];
        const customFields = (Array.isArray(v.customFields) ? v.customFields : []).filter(x => x && /^cf_[a-z0-9_-]{1,30}$/.test(String(x.k)) && secKeys.includes(x.sec)).map(x => ({k: String(x.k), label: str(x.label, 80, 'Champ'), type: FTYPES.some(t => t[0] === x.type) ? x.type : 'text', options: str(x.options, 600, ''), sec: x.sec})).slice(0, 200);
        const pr = {species, customSecs, customFields};
        const keys = [...Object.keys(SPECIES0), ...species.map(x => x.k)];
        const cfg = {}; Object.entries(v.cfg && typeof v.cfg === 'object' ? v.cfg : d.cfg).forEach(([k, c]) => { if (k === '*' || keys.includes(k)) cfg[k] = cleanCfg(c, pr); }); if (!cfg['*']) cfg['*'] = cleanCfg(d.cfg['*'], pr);
        return {...pr, speciesOrder: [...(Array.isArray(v.speciesOrder) ? v.speciesOrder : []).filter(k => keys.includes(k)), ...keys.filter(k => !(v.speciesOrder || []).includes(k))], speciesHidden: (Array.isArray(v.speciesHidden) ? v.speciesHidden : []).filter(k => keys.includes(k)), cfg};
    }
    const savePetPrefs = pr => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(pr)); } catch (_) { toast('Réglages trop lourds pour être gardés.', 'error'); } refreshSpecies(); };
    // ensembles de réglages enregistrés (Réglages → Animaux → 💾)
    const PRESETS_KEY = 'genealogie-pet-presets';
    const presets = () => { try { const v = JSON.parse(localStorage.getItem(PRESETS_KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && typeof x.name === 'string' && x.prefs && typeof x.prefs === 'object').slice(0, 50) : []; } catch (_) { return []; } };
    const savePresets = list => { try { localStorage.setItem(PRESETS_KEY, JSON.stringify(list.slice(0, 50))); } catch (_) { toast('Ensembles trop lourds pour être gardés.', 'error'); } };
    const SPECIES = {}, SPECIES_ICON = {};
    function refreshSpecies() { const pr = petPrefs(); Object.keys(SPECIES).forEach(k => delete SPECIES[k]); Object.keys(SPECIES_ICON).forEach(k => delete SPECIES_ICON[k]); pr.speciesOrder.forEach(k => { const own = pr.species.find(x => x.k === k); SPECIES[k] = own ? own.label : SPECIES0[k]; SPECIES_ICON[k] = own ? own.icon : SPECIES_ICON0[k]; }); }
    refreshSpecies();
    window.addEventListener('storage', e => { if (e.key === PREFS_KEY) refreshSpecies(); });
    // le nom d'une espèce, même supprimée des réglages (elle compte alors comme « Autre »)
    const speciesLabel = k => SPECIES[k] || (k ? SPECIES0.autre : '');
    ext.speciesLabel = speciesLabel; ext.speciesIcon = k => SPECIES_ICON[k] || '🐾';
    const visibleSpecies = cur => Object.entries(SPECIES).filter(([k]) => !petPrefs().speciesHidden.includes(k) || k === cur);
    const cfgFor = sp => { const pr = petPrefs(); return pr.cfg[sp] || pr.cfg['*']; };

    const SEX = {M: '♂ mâle', F: '♀ femelle'};
    const REGISTRIES = ['LOF (chiens, France)', 'LOOF (chats, France)', 'SIRE / IFCE (chevaux, France)', 'Stud-book', 'FCI', 'Kennel Club', 'AKC', 'TICA', 'FIFe', 'Livre généalogique de la race', 'Autre'];
    const OWNER_ROLES = ['propriétaire', 'co-propriétaire', 'éleveur', 'gardien', 'famille d’accueil', 'autre'];
    const EVENT_KINDS = ['arrivée', 'adoption', 'déménagement', 'exposition', 'concours', 'saillie', 'mise bas / portée', 'naissance des petits', 'stérilisation', 'maladie', 'opération', 'accident', 'perte / fugue', 'retrouvé', 'départ', 'décès', 'souvenir', 'autre'];
    const photoHtml = (m, cls = '') => m ? `<span class="h-pet-photo ${cls}">${A().mediaThumbHtml(m)}</span>` : '';
    const iconOf = sp => SPECIES_ICON[sp] || '🐾';
    const baseMode = () => { try { return ['family', 'breeding', 'both'].includes(localStorage.getItem('genealogie-base-mode')) ? localStorage.getItem('genealogie-base-mode') : 'family'; } catch (_) { return 'family'; } };
    /* L'ancien rangement de la page simple ('genealogie-pet-sections') est repris par les sections des fiches d'animaux (app-sections.js, migratePetLayout) */
    const lifespan = p => [p.birth_date && '° ' + p.birth_date, (p.death_date || p.deceased) && '† ' + (p.death_date || '?')].filter(Boolean).join(' · ');

    /** L'âge (ou l'âge à la mort) d'après des dates jj/mm/aaaa, aaaa-mm-jj ou aaaa */
    const parseDate = s => { const t = String(s || '').trim(); let m; if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) return new Date(+m[1], +m[2] - 1, +m[3]); if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) return new Date(+m[3], +m[2] - 1, +m[1]); if ((m = /(\d{4})/.exec(t))) return new Date(+m[1], 6, 1); return null; };
    function ageOf(d) {
        const b = parseDate(d.birth_date); if (!b) return '';
        const e = d.death_date ? parseDate(d.death_date) : (d.deceased ? null : new Date()); if (!e) return '';
        let months = (e.getFullYear() - b.getFullYear()) * 12 + e.getMonth() - b.getMonth(); if (e.getDate() < b.getDate()) months--;
        if (months < 0) return '';
        const y = Math.floor(months / 12), mo = months % 12;
        return (y ? plural(y, 'an') : '') + (y && mo ? ` ${i18n('et')} ` : '') + (mo || !y ? plural(mo, 'mois', 'mois') : '');
    }

    /* ═════════ Consanguinité (Wright) : F = Σ (½)^(n1+n2+1) × (1 + F_A) sur les ancêtres communs au père et à la mère ═════════ */
    function coi(id, anc) { const contrib = {}; const f = coiOf(id, anc, new Map(), contrib); coi.last = contrib; return f; }
    function coiOf(id, anc, memo, record = null) {
        if (memo.has(id)) return memo.get(id);
        memo.set(id, 0);
        const me = anc[id]; if (!me || !me.sire_id || !me.dam_id) return 0;
        // tous les chemins d'un animal vers ses ancêtres : [ancêtre, longueur, ensemble des animaux traversés]
        const paths = start => { const out = []; const walk = (x, len, seen, depth) => { if (!x || depth > 14) return; const s2 = new Set(seen); s2.add(x); out.push([x, len, s2]); const a = anc[x]; if (!a) return; walk(a.sire_id, len + 1, s2, depth + 1); walk(a.dam_id, len + 1, s2, depth + 1); }; walk(start, 0, new Set(), 0); return out; };
        const ps = paths(me.sire_id), pd = paths(me.dam_id);
        let f = 0;
        for (const [a1, n1, s1] of ps) for (const [a2, n2, s2] of pd) {
            if (a1 !== a2) continue;
            let shared = false; for (const x of s1) if (x !== a1 && s2.has(x)) { shared = true; break; }
            if (shared) continue;
            const c = Math.pow(.5, n1 + n2 + 1) * (1 + coiOf(a1, anc, memo));
            f += c; if (record) record[a1] = (record[a1] || 0) + c;
        }
        memo.set(id, f);
        return f;
    }
    const coiText = f => f === 0 ? '0 %' : (f * 100).toLocaleString('fr-FR', {maximumFractionDigits: f < .01 ? 3 : 2}) + ' %';

    /* ═════════ La liste ═════════ */
    ext.lists.pets = async token => {
        const st = S();
        if (st.hPet && st.hPetView === 'pedigree') return showPedigree(token, st.hPet);
        if (st.hPet) { const id = st.hPet; st.hPet = 0; return openPet(id); } // 🐾 une seule fiche par animal : la fiche complète
        // H10 : la barre commune (🔍 Chercher · Filtrer ▾ Espèce, État · Liste | Fiches · Trier), retenue pour cette liste
        const lbSaved = window.LCNDA_UI?.listBarState?.('listes:pets'); if (lbSaved) { st.hPetQ = lbSaved.q || ''; st.hPetSpecies = lbSaved.f?.species || ''; }
        if (st.hPetSpecies && !SPECIES[st.hPetSpecies]) st.hPetSpecies = '';
        let data; try { data = await api('pets', {q: st.hPetQ || '', species: st.hPetSpecies || ''}); } catch (error) { toast(error.message, 'error'); return; }
        if (!isCurrent(token)) return;
        // H10 : « N animaux · [Liste | Fiches] · Trier : … », retenus pour cette liste
        const UI = window.LCNDA_UI, KEY = 'listes:pets';
        const sort = lbSaved?.sort || (UI?.sortOf ? UI.sortOf(KEY, 'az') : 'az'), view = UI?.viewOf ? UI.viewOf(KEY, 'cards') : 'cards';
        const lifeF = lbSaved?.f?.life || [], all = data.pets || [];
        const rows = UI?.sortItems ? UI.sortItems(all.filter(r => !lifeF.length || lifeF.includes(r.deceased ? 'gone' : 'alive')), sort, {name: r => r.title, date: r => r.updated_at || r.created_at || ''}) : (data.pets || []);
        const alive = rows.filter(r => !r.deceased).length;
        const ro = document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
        const delBtn = r => (ro ? '' : `<button type="button" class="icon-button small danger" data-pet-del="${r.id}" data-pet-name="${esc(r.title)}" title="${i18n('Supprimer {nm}', {nm: esc(r.title)})}" aria-label="${i18n('Supprimer {nm}', {nm: esc(r.title)})}">🗑</button>`);
        const delItem = r => (ro ? '' : `<button type="button" role="menuitem" class="is-danger" data-pet-del="${r.id}" data-pet-name="${esc(r.title)}">🗑 Supprimer</button>`);
        const kind = r => [iconOf(r.species) + ' ' + (r.breed || String(speciesLabel(r.species) || r.species_label || '').split(/[ ,(]/)[0]), r.color].filter(Boolean).join(' · ');
        A().$('#workspace').innerHTML = `<section class="page h-pets"><header class="page-header"><div><span class="eyebrow">LISTES</span><h2>Animaux de compagnie</h2>
            <p>Les animaux de la famille, d’hier et d’aujourd’hui : une fiche pour chacun (photos, race, puce, éleveur, santé, souvenirs, suivi…), reliée à leurs maîtres. Avec leurs parents, on fait le pedigree d’un animal de race, sa descendance et son taux de consanguinité. Un clic ouvre sa fiche, la même que dans Personnes → Animaux.</p></div>
            <div class="page-actions"><label class="h-pet-mode" title="Famille : les animaux à côté des personnes. Élevage : une base d’animaux (la liste de gauche, le compteur et les statistiques partent des animaux). Les deux : tout mêlé.">Type de base <select data-pet-mode>${[['family', '👪 Famille'], ['breeding', '🐾 Élevage'], ['both', '👪🐾 Les deux']].map(([k, l]) => `<option value="${k}" ${baseMode() === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button type="button" class="button secondary" data-pet-prefs title="Espèces, parties et champs du formulaire">⚙️ Réglages</button><button type="button" class="button" data-pet-new>＋ Nouvel animal</button></div></header>
            ${mergedNotice()}<div data-pet-bar></div>
            ${rows.length ? `${view === 'list' && UI?.rowsHtml ? UI.rowsHtml(rows.map(r => ({thumb: r.media?.[0] ? A().mediaThumbHtml(r.media[0]) : `<span class="ui-card-ico">${iconOf(r.species)}</span>`, name: `${r.title}${r.sex ? (r.sex === 'M' ? ' ♂' : ' ♀') : ''}`, open: `data-pet-open="${r.id}"`, cls: r.deceased ? 'is-gone' : '', lines: [r.registered_name && r.registered_name !== r.title ? r.registered_name : '', kind(r), r.owners.length ? r.owners.slice(0, 2).join(', ') : ''], date: lifespan(r) || '', actions: delBtn(r)}))) : UI.cardsHtml(rows.map(r => ({thumb: r.media?.[0] ? A().mediaThumbHtml(r.media[0]) : `<span class="ui-card-ico">${iconOf(r.species)}</span>`, name: `${r.title}${r.sex ? (r.sex === 'M' ? ' ♂' : ' ♀') : ''}`, open: `data-pet-open="${r.id}"`, cls: r.deceased ? 'is-gone' : '', menu: [delItem(r)],
                lines: [[kind(r), r.registered_name && r.registered_name !== r.title ? r.registered_name : ''].filter(Boolean).join(' · '), [lifespan(r) || 'Dates à compléter', r.owners.length ? r.owners.slice(0, 2).join(', ') : ''].filter(Boolean).join(' · ')],
                badges: [r.deceased ? {text: '† Disparu', kind: 'black'} : null, r.offspring ? {text: `${plural(r.offspring, 'petit')}`, kind: 'grey'} : null, r.titles ? {text: `🏆 ${fmt(r.titles)}`, kind: 'yellow'} : null].filter(Boolean)})))}`
                : (st.hPetQ || st.hPetSpecies || lifeF.length ? A().emptyState({icon: '🔍', text: 'Aucun animal ne correspond.'}) : A().emptyState({icon: '🐾', text: 'Aucun animal pour l’instant', hint: 'Son nom, sa photo, ses maîtres… et pour un animal de race, ses parents, pour faire son pedigree.', action: {label: '＋ Nouvel animal', attrs: 'data-pet-new'}}))}</section>`;
        const ws = A().$('#workspace');
        const slot = ws.querySelector('[data-pet-bar]');
        if (slot && UI?.listBar) { const bar = UI.listBar({key: KEY, search: {placeholder: 'Chercher… (nom, race, puce, éleveur, maître)', value: st.hPetQ || ''},
            filters: [{id: 'species', label: 'Espèce', type: 'radio', options: [['', 'Toutes'], ...visibleSpecies(st.hPetSpecies).map(([k, l]) => [k, `${iconOf(k)} ${l.split(/[ ,(]/)[0]}`, `${iconOf(k)} ${l.split(/[ ,(]/)[0]}`])], value: st.hPetSpecies || ''},
                {id: 'life', label: 'État', type: 'check', options: [['alive', 'En vie'], ['gone', 'Disparus']]}],
            view: {dflt: 'cards', what: 'animaux'}, sort: {options: [['recent', 'Les plus récents'], ['old', 'Les plus anciens'], ['az', 'A → Z'], ['za', 'Z → A']], value: sort},
            onChange: b => { st.hPetQ = b.q; st.hPetSpecies = b.filters.species || ''; UI.setSort(KEY, b.sort); ext.lists.pets(++st.workspaceToken); }});
            bar.setCount(`${pl(rows.length, 'animal', 'animaux')}${rows.length ? ` · ${i18n('{n} en vie', {n: alive})}` : ''}`); slot.replaceWith(bar); }
        ws.querySelectorAll('[data-pet-new]').forEach(b => b.addEventListener('click', () => openEditor(null)));
        ws.querySelector('[data-pet-prefs]').addEventListener('click', () => { st.maintenanceTab = 'pet_prefs'; A().setModule('maintenance'); });
        ws.querySelector('[data-pet-mode]').addEventListener('change', e => { try { localStorage.setItem('genealogie-base-mode', e.target.value); } catch (_) {} toast({family: 'Base de famille.', breeding: 'Base d’élevage : la liste de gauche, le compteur et les statistiques partent des animaux.', both: 'Personnes et animaux mêlés.'}[e.target.value]); A().refreshBaseMode?.(); });
        ws.querySelectorAll('[data-pet-open]').forEach(b => b.addEventListener('click', () => openPet(Number(b.dataset.petOpen))));
        ws.querySelectorAll('[data-pet-del]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); b.closest('details')?.removeAttribute('open'); const r = rows.find(x => Number(x.id) === Number(b.dataset.petDel)); trashPet(Number(b.dataset.petDel), b.dataset.petName || 'Cet animal', {person: r ? {id: r.person_id, kind: 'animal', first_name: r.title} : null}); }));
        ws.querySelector('[data-pets-merged-x]')?.addEventListener('click', e => { e.currentTarget.closest('.ui-notice')?.remove(); });
        ext.suivi?.hintInto?.(ws.querySelector('.page')); // 🐾 « l'onglet Suivi est caché » (une fois)
    };
    /** « N animaux ont reçu leur fiche complète » : une seule fois, après la mise à jour (migration 67, réglage genealogie-pets-merged) */
    function mergedNotice() {
        let n = 0; try { n = Number((JSON.parse(localStorage.getItem('genealogie-pets-merged') || 'null') || {}).n) || 0; if (n) localStorage.removeItem('genealogie-pets-merged'); } catch (_) {}
        return n ? `<div class="ui-notice ui-notice-info h-pets-merged" role="status"><span class="ui-notice-ic" aria-hidden="true">ℹ️</span><span>${esc(n > 1 ? i18n('{n} animaux ont reçu leur fiche complète.', {n}) : i18n('1 animal a reçu sa fiche complète.'))} ${i18n('Un animal n’a plus qu’une seule fiche : tout ce que montrait l’ancienne « fiche d’animal » y est, rangé en sections. Rien n’est perdu.')}</span><button type="button" class="icon-button small" data-pets-merged-x aria-label="Fermer">×</button></div>` : '';
    }
    /** les anciens onglets de la page simple → les blocs de la fiche complète (« ↗ Santé » ouvre 🩺 Santé) */
    const TAB_BLOCK = {marks: 'animal_marks', obs: 'animal_obs', health: 'animal_health', group: 'animal_group', map: 'animal_map', pedigree: 'animal_parents'};
    /** 🐾 Fiche animal unique : tous les chemins (liste, #pet/…, menu de choix, tableaux, maisons, recherche, suivi) mènent à la fiche complète.
     *  view = 'pedigree' : la page du pedigree en grand (comme avant) ; tab = un ancien onglet du suivi (marks, obs, health, group, map). */
    async function openPet(id, view = '', tab = '') {
        const st = S(); id = Number(id) || 0; if (!id) return;
        if (view === 'pedigree') { st.hPet = id; st.hPetView = view; st.listType = 'pets'; if (st.module === 'listes') ext.lists.pets(++st.workspaceToken); else A().setModule('listes'); return; }
        let pid = 0, pet = null; const token = st.workspaceToken; // une autre page ouverte pendant l'attente (Recensement, groupe…) passe devant : on ne revient pas en arrière
        try { pet = await api('pet', {id}); pid = Number(pet.person_id) || 0; } catch (error) { toast(error.message, 'error'); return; }
        if (token !== st.workspaceToken) return;
        // sa fiche complète a été supprimée (avant que l'animal parte avec elle) : on demande, on ne la refait plus en silence
        if (!pid) { if (document.body.classList.contains('is-kiosk')) { toast('Cette fiche ne peut pas s’ouvrir en mode consultation.'); return; } orphanPet(id, pet?.title || ''); return; }
        st.hPet = 0; st.hPetView = ''; st.sheetFocus = TAB_BLOCK[tab] || '';
        if (A().openPersonById) A().openPersonById(pid); else { st.currentPersonId = pid; A().setModule('personnes'); }
    }
    ext.openPet = openPet;
    /** un animal resté seul (sa fiche complète a été supprimée avant ce correctif) : « ↺ La rétablir » ou « 🗑 Supprimer l'animal » */
    function orphanPet(id, title) {
        const name = title || 'Cet animal';
        const dlg = ext.openDialog?.({eyebrow: '🐾 FICHE ANIMAL', title: 'Cette fiche a été supprimée', submitLabel: '↺ La rétablir',
            body: `<p data-pet-orphan="${id}">${i18n('La fiche de <b>{name}</b> a été supprimée, mais l’animal était resté dans la liste des animaux, avec son suivi.', {name: esc(name)})}</p><p class="muted">« ↺ La rétablir » refait sa fiche avec ce qu’il a gardé (nom, sexe, dates, parents, suivi). « 🗑 Supprimer l’animal » l’enlève aussi, avec tout son suivi (tu pourras le rétablir depuis le Journal des modifications).</p>`,
            onSubmit: async () => { const r = await api('pet_make_person', {}, {method: 'POST', body: {id}}); const pid = Number(r.result?.person_id) || 0; if (pid) { toast(i18n('La fiche de {name} est rétablie.', {name})); if (A().openPersonById) A().openPersonById(pid); else { S().currentPersonId = pid; A().setModule('personnes'); } } },
            onDelete: async () => { await trashPet(id, name, {ask: false}); },
            onOpen: d => { const b = d.querySelector('[data-h-delete]'); if (b) b.textContent = '🗑 Supprimer l’animal'; }});
        return dlg;
    }
    /** 🗑 Supprimer un animal (liste Animaux, animal resté seul) : avec sa fiche et tout son suivi, comme une fiche de personne ; rétablissable */
    async function trashPet(id, name, {ask = true, person = null} = {}) {
        if (ask) {
            const p = person || {id: 0, kind: 'animal', first_name: name};
            if (A().askDeleteSheet ? !(await A().askDeleteSheet(p)) : !(await A().confirmBox(i18n('Supprimer {name} et tout ce qui s’y rattache (marques, observations, santé, groupe, trajets) ?', {name}), {title: i18n('Supprimer {nm}', {nm: name}), okLabel: i18n('Supprimer définitivement'), danger: true}))) return false;
        }
        try { await api('pet_trash', {}, {method: 'POST', body: {id}}); }
        catch (error) { toast(error.message, 'error'); return false; }
        toast(i18n('« {name} » supprimé, avec son suivi. Pour le rétablir : Réglages → Journal des modifications → « Restaurer ».', {name}));
        const st = S(); if (st.module === 'listes' && st.listType === 'pets') ext.lists.pets(++st.workspaceToken);
        A().loadPeople?.();
        return true;
    }
    ext.trashPet = trashPet;
    // les anciens liens « #pet/612 » (et « #pet/612/sante ») : la fiche complète, sur le bon bloc
    const PET_HASH = /^#!?\/?pet\/(\d+)(?:\/([a-z]+))?/i, TAB_FR = {sante: 'health', marques: 'marks', bagues: 'marks', observations: 'obs', groupe: 'group', carte: 'map', trajets: 'map', pedigree: 'pedigree'};
    function fromHash(e) {
        const h = e?.newURL ? (new URL(e.newURL).hash || '') : (location.hash || ''); const m = PET_HASH.exec(h); if (!m) return;
        const go = (n = 0) => { const st = A()?.state; if (!st?.hasRendered) { if (n < 100) setTimeout(() => go(n + 1), 150); return; } try { history.replaceState(null, '', location.pathname + location.search + '#personnes'); } catch (_) {} const t = String(m[2] || '').toLowerCase(); const tab = TAB_FR[t] || t; tab === 'pedigree' ? openPet(Number(m[1]), 'pedigree') : openPet(Number(m[1]), '', tab); };
        go();
    }
    window.addEventListener('hashchange', fromHash, true); // avant la route de l'app (qui remet « #personnes »)
    if (document.readyState === 'complete') setTimeout(fromHash, 0); else window.addEventListener('load', fromHash);
    // ouvrir la fiche sur le bon bloc (sa section dépliée, ou son onglet)
    ext.afterPerson = ext.afterPerson || [];
    ext.afterPerson.push(() => { const st = S(), k = st.sheetFocus; if (!k) return; st.sheetFocus = ''; setTimeout(() => window.LCNDA_SECTIONS?.revealBlock?.(k), 60); });
    document.addEventListener('click', e => { const g = e.target.closest?.('[data-pet-goto]'); if (!g) return; e.preventDefault(); openPet(Number(g.dataset.petGoto)); });

    /* ═════════ La fiche d'un animal ═════════ */
    const dl = rows => { const h = rows.filter(([, v]) => v).map(([k, v, raw]) => `<div><dt>${esc(k)}</dt><dd>${raw ? v : esc(v)}</dd></div>`).join(''); return h ? `<dl class="h-pet-dl">${h}</dl>` : ''; };
    const table = (cols, rows) => rows.length ? `<div class="data-table-wrap"><table class="data-table h-pet-table"><thead><tr>${cols.map(c => `<th>${esc(c[1])}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(r[c[0]] || '')}${r[c[0]] && typeof c[2] === 'string' ? ` ${esc(c[2])}` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const miniPet = (p, role = '') => p ? `<button type="button" class="h-pet-mini" data-pet-goto="${p.id}">${p.photo ? photoHtml(p.photo, 'is-mini') : `<span class="h-pet-mini-ic">${p.sex === 'F' ? '♀' : p.sex === 'M' ? '♂' : '🐾'}</span>`}<span><strong>${esc(p.title)}</strong>${role ? `<small>${esc(role)}</small>` : ''}<small class="muted">${esc([p.registered_name !== p.title && p.registered_name, p.color, lifespan(p)].filter(Boolean).join(' · '))}</small></span></button>` : '';

    /** Les parties de la fiche d'un animal (identité, origines, pedigree, petits…) : pour sa fiche d'animal et pour les blocs de sa fiche complète */
    function petSections(p) {
        const id = p.id;
        const d = p.data, anc = p.ancestors || {}, people = p.people || {};
        const f = coi(id, anc), contrib = coi.last || {};
        const parentBox = (pid, name, reg, label) => pid && anc[pid] ? miniPet(anc[pid], label) : name ? `<div class="h-pet-mini is-text"><span class="h-pet-mini-ic">${label.startsWith('Père') ? '♂' : '♀'}</span><span><strong>${esc(name)}</strong><small>${esc(label)} · pas encore dans la base</small>${reg ? `<small class="muted">${esc(reg)}</small>` : ''}</span></div>` : `<div class="h-pet-mini is-empty"><span class="h-pet-mini-ic">?</span><span><small>${esc(i18n(label.startsWith('Mère') ? 'Mère inconnue' : 'Père inconnu'))}</small></span></div>`;
        const gp = (pid, which) => { const a = pid && anc[pid]; if (!a) return ''; return `<div class="h-pet-gp">${a.sire_id && anc[a.sire_id] ? miniPet(anc[a.sire_id], i18n('Père de {nm}', {nm: which})) : a.sire_name ? `<div class="h-pet-mini is-text"><span><strong>${esc(a.sire_name)}</strong><small>${i18n('Père de {nm}', {nm: esc(which)})}</small></span></div>` : ''}${a.dam_id && anc[a.dam_id] ? miniPet(anc[a.dam_id], i18n('Mère de {nm}', {nm: which})) : a.dam_name ? `<div class="h-pet-mini is-text"><span><strong>${esc(a.dam_name)}</strong><small>${i18n('Mère de {nm}', {nm: esc(which)})}</small></span></div>` : ''}</div>`; };
        // portées : les petits regroupés par autre parent et date de naissance
        const litters = {};
        for (const k of p.offspring || []) { const other = k.sire_id === id ? k.dam_id : k.sire_id; const key = other + '|' + (k.birth_date || '?'); (litters[key] = litters[key] || {other, date: k.birth_date, kids: []}).kids.push(k); }
        const mates = Object.fromEntries((p.mates || []).map(m => [m.id, m]));
        const full = (p.siblings || []).filter(s => d.sire_id && d.dam_id && s.sire_id === d.sire_id && s.dam_id === d.dam_id), unsure = s => (d.sire_id && s.sire_id === d.sire_id ? !(d.dam_id && s.dam_id) : !(d.sire_id && s.sire_id)), rest = (p.siblings || []).filter(s => !full.includes(s)), half = rest.filter(s => !unsure(s)), maybe = rest.filter(unsure); // l'autre parent n'est pas connu : on ne sait pas si c'est un demi-frère
        const age = ageOf(d);
        const owners = d.owners.map(o => `<li>${o.person_id ? personLink(o.person_id, people[o.person_id]?.name || o.name) : esc(o.name)} <span class="h-pet-role">${esc(o.role || 'propriétaire')}</span>${o.from || o.to ? ` <small class="muted">${esc([o.from && 'depuis ' + o.from, o.to && 'jusqu’à ' + o.to].filter(Boolean).join(' '))}</small>` : ''}${o.note ? ` <small class="muted">— ${esc(o.note)}</small>` : ''}</li>`).join('');
        // les champs à soi (Réglages des animaux) : dans leur partie, ou dans leurs catégories
        const pr = petPrefs(), cus = d.custom || {};
        const customDl = sk => dl(pr.customFields.filter(cf => cf.sec === sk).map(cf => [cf.label, cus[cf.k] || '']));
        const PE = {identity: 'pe1', ident: 'pe2', parents: 'pe3', owners: 'pe4', titles: 'pe5', health: 'pe6', measures: 'pe7', life: 'pe8', story: 'pe9', photos: 'pe10'};
        const out = [], sec = (k, title, body, cls = '') => { const more = PE[k] ? customDl(PE[k]) : ''; body = (body || '') + more; if (body) out.push({k, title, body, cls}); return ''; };
        void `
            ${sec('identity', '🪪 Identité', dl([['Nom', d.name], ['Nom d’affixe / nom officiel', d.registered_name], ['Appelé', d.call_name], ['Espèce', speciesLabel(d.species)], ['Race', d.breed], ['Variété', d.variety], [i18n('Fiche de l’espèce'), ext.especes?.petButton?.(d, id) || '', true], ['Sexe', SEX[d.sex]], ['Stérilisé', d.neutered ? 'oui' + (d.neutered_date ? ' (' + d.neutered_date + ')' : '') : ''],
                ['Robe, couleur', d.color], ['Marques particulières', d.markings], ['Poil', d.coat], ['Yeux', d.eyes], [SENS('Taille', 'height'), d.height], ['Poids', d.weight], ['Naissance', [d.birth_date, d.birth_place && 'à ' + d.birth_place].filter(Boolean).join(' ')], ['Âge', age],
                ['Décès', [d.death_date, d.death_place && 'à ' + d.death_place].filter(Boolean).join(' ')], ['Cause du décès', d.death_cause], ['Repose', d.burial]]) || '<p class="muted">À compléter avec « ✎ Modifier ».</p>')}
            ${sec('ident', '🔖 Identification et origines', dl([['Puce électronique', d.microchip], ['Tatouage', d.tattoo], ['Passeport', d.passport], ['Livre des origines', d.registry], ['N° d’inscription', d.registration], ['N° de pedigree', d.pedigree_number], ['UELN', d.ueln], ['ADN', d.dna],
                ['Éleveur', d.breeder], ['Affixe', d.affix], ['Adresse de l’élevage', d.breeder_address], [SENS('Portée', 'litter'), d.litter]]))}
            ${sec('parents', `🌳 Parents et pedigree <small class="muted">consanguinité : <strong title="Coefficient de Wright, d’après les ancêtres connus">${coiText(f)}</strong></small>`, `<div class="h-pet-parents"><div>${parentBox(d.sire_id, d.sire_name, d.sire_registration, 'Père')}${gp(d.sire_id, 'son père')}</div><div>${parentBox(d.dam_id, d.dam_name, d.dam_registration, 'Mère')}${gp(d.dam_id, 'sa mère')}</div></div>
                ${Object.keys(contrib).length ? `<p class="muted">Ancêtres communs au père et à la mère : ${Object.entries(contrib).sort((a, b) => b[1] - a[1]).map(([aid, c]) => `<button type="button" class="table-link" data-pet-goto="${aid}">${esc(anc[aid]?.title || '#' + aid)}</button> (${coiText(c)})`).join(', ')}.</p>` : ''}
                <button type="button" class="button small secondary" data-pet-pedfor="${id}">⛶ Voir le pedigree en grand</button>`)}
            ${sec('offspring', `${i18n('🐾 Descendance')} <small class="muted">${pl((p.offspring || []).length, 'petit', 'petits')}</small>`, Object.keys(litters).length ? Object.values(litters).map(L => `<div class="h-pet-litter"><h4>${L.date ? i18n('Portée du {dt}', {dt: esc(L.date)}) : i18n('Portée (date inconnue)')} ${L.other ? i18n('avec {nm}', {nm: mates[L.other] ? `<button type="button" class="table-link" data-pet-goto="${L.other}">${esc(mates[L.other].title)}</button>` : '?'}) : ''} <small class="muted">${pl(L.kids.length, 'petit', 'petits')}</small></h4><div class="h-pet-minis">${L.kids.map(k => miniPet(k)).join('')}</div></div>`).join('') : '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">👶</span><span class="empty-line-text">Aucun petit dans la base <small>Sa fiche se crée avec ce parent déjà rempli.</small></span><button type="button" class="button small secondary" data-empty-click="[data-pet-kid]">＋ Un petit</button></p>')}
            ${full.length || rest.length ? sec('siblings', '👥 Frères et sœurs', `${full.length ? `<h4>Mêmes parents</h4><div class="h-pet-minis">${full.map(k => miniPet(k)).join('')}</div>` : ''}${half.length ? `<h4>Demi-frères et demi-sœurs</h4><div class="h-pet-minis">${half.map(k => miniPet(k, k.sire_id === d.sire_id ? 'même père' : 'même mère')).join('')}</div>` : ''}${maybe.length ? `<h4>Un seul parent connu : frères et sœurs, ou demi-frères et demi-sœurs</h4><div class="h-pet-minis">${maybe.map(k => miniPet(k, d.sire_id && k.sire_id === d.sire_id ? 'même père' : 'même mère')).join('')}</div>` : ''}`) : ''}
            ${sec('owners', '🏠 Ses maîtres', owners ? `<ul class="h-pet-owners">${owners}</ul>` : '<p class="muted">Relie l’animal aux fiches de ses maîtres : il apparaîtra sur leur fiche.</p>')}
            ${sec('titles', '🏆 Titres, expositions, concours', table([['date', 'Date'], ['event', 'Exposition / concours'], ['place', 'Lieu'], ['title', 'Titre, qualificatif'], ['result', 'Classement'], ['judge', 'Juge']], d.titles))}
            ${sec('health', '🩺 Santé', `${dl([['Vétérinaire', d.vet], ['Assurance', d.insurance], ['Allergies', d.allergies], ['Alimentation', d.food]])}${d.medical ? `<p>${nl(d.medical)}</p>` : ''}${d.vaccines.length ? `<h4>Vaccins et traitements</h4>${table([['date', 'Date'], ['vaccine', 'Vaccin / traitement'], ['vet', 'Vétérinaire'], ['next', 'Rappel']], d.vaccines)}` : ''}${d.tests.length ? `<h4>Tests de santé et ADN</h4>${table([['date', 'Date'], ['test', 'Test'], ['result', 'Résultat'], ['lab', 'Laboratoire / lecteur']], d.tests)}` : ''}`.replace(/^\s*$/, ''))}
            ${sec('measures', '📏 Poids et taille', table([['date', 'Date'], ['weight', 'Poids'], ['height', SENS('Taille', 'height')], ['note', 'Note']], d.measures) + weightChart(d.measures))}
            ${sec('life', '📅 Sa vie', `${d.events.length ? `<ol class="h-pet-timeline">${d.events.map(e => `<li><span class="h-pet-when">${esc(e.date || '—')}</span><span><strong>${esc(e.kind || '')}</strong> ${esc(e.text)}${e.place ? ` <small class="muted">· ${esc(e.place)}</small>` : ''}${ext.suiviPlus?.lifeNote ? ext.suiviPlus.lifeNote(e, d) : ''}</span></li>`).join('')}</ol>` : ''}${dl([[SENS('Caractère', 'temperament'), d.character], ['Habitudes, jeux', d.habits]])}`)}
            ${sec('story', '📖 Son histoire et nos souvenirs', `${d.story ? `<div class="h-transcription">${nl(d.story)}</div>` : ''}${d.memories ? `<h4>Souvenirs</h4><div class="h-transcription">${nl(d.memories)}</div>` : ''}`)}
            ${sec('notes', '🗒️ Notes et sources', `${d.notes ? `<p>${nl(d.notes)}</p>` : ''}${d.sources ? `<p class="muted">${nl(d.sources)}</p>` : ''}`)}
            ${(p.boards || []).length ? sec('boards', `🧩 Tableaux <small class="muted">${fmt(p.boards.length)}</small>`, `<div class="h-pet-minis">${p.boards.map(bd => `<button type="button" class="h-pet-mini" data-bd-goto-board="${bd.id}"><span class="h-pet-mini-ic">🧩</span><span><strong>${esc(bd.title)}</strong>${(bd.parts || []).length ? `<small>${esc(bd.parts.join(' · '))}</small>` : ''}</span></button>`).join('')}</div>`) : ''}
            ${sec('photos', `📷 Photos et documents <small class="muted">${fmt((p.media || []).length)}</small>`, (p.media || []).length && ext.thumbs ? ext.thumbs('pet-' + id, p.media) : '<p class="muted">Ajoute ses photos, son pedigree papier, son carnet de santé… avec « ✎ Modifier ».</p>', 'is-wide')}
`;
        pr.customSecs.forEach(cs => { const body = customDl(cs.k); if (body) out.push({k: cs.k, title: esc(`${cs.icon} ${cs.label}`), body, cls: ''}); });
        return {out, d, age};
    }
    /* La page simple « fiche d’animal » (showPet) n’existe plus : tout est dans la fiche complète (fiche-sections.html, F7). */
    /** Une petite courbe du poids (si au moins deux mesures chiffrées) */
    function weightChart(rows) {
        const pts = rows.map(r => ({d: parseDate(r.date), w: parseFloat(String(r.weight || '').replace(',', '.'))})).filter(x => x.d && Number.isFinite(x.w)).sort((a, b) => a.d - b.d);
        if (pts.length < 2) return '';
        const W = 520, H = 140, P = 30, t0 = pts[0].d.getTime(), t1 = pts[pts.length - 1].d.getTime() || t0 + 1, w0 = Math.min(...pts.map(p => p.w)), w1 = Math.max(...pts.map(p => p.w)) || w0 + 1;
        const X = t => P + (t - t0) / Math.max(1, t1 - t0) * (W - 2 * P), Y = w => H - P - (w - w0) / Math.max(.001, w1 - w0) * (H - 2 * P);
        return `<svg class="h-pet-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe du poids"><line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="currentColor" stroke-opacity=".25"/><polyline fill="none" stroke="#2a7de1" stroke-width="2.5" points="${pts.map(p => `${X(p.d.getTime()).toFixed(1)},${Y(p.w).toFixed(1)}`).join(' ')}"/>${pts.map(p => `<circle cx="${X(p.d.getTime()).toFixed(1)}" cy="${Y(p.w).toFixed(1)}" r="3.5" fill="#2a7de1"><title>${p.d.toLocaleDateString('fr-FR')} : ${p.w}</title></circle>`).join('')}<text x="${P}" y="${P - 10}" font-size="11" fill="currentColor" opacity=".6">${w1}</text><text x="${P}" y="${H - P + 14}" font-size="11" fill="currentColor" opacity=".6">${w0}</text></svg>`;
    }

    /* ═════════ Le pedigree : n générations, ancêtres communs en couleur ═════════ */
    async function showPedigree(token, id) {
        const st = S(), gens = Math.max(2, Math.min(8, Number(st.hPetGens) || 4));
        let r; try { r = await api('pet_pedigree', {id, gens: Math.max(gens, 8)}); } catch (error) { toast(error.message, 'error'); return; }
        if (!isCurrent(token)) return;
        const anc = r.ancestors || {}, me = anc[id];
        if (!me) { st.hPetView = ''; st.hPet = 0; return openPet(id); }
        const f = coi(id, anc), contrib = coi.last || {};
        // les cases : génération g (1 = parents), position i ; un ancêtre présent plusieurs fois a sa couleur
        const slots = []; const walk = (x, g, i, name, reg) => { if (g > gens) return; slots.push({g, i, p: x && anc[x], name, reg}); const a = x && anc[x]; walk(a?.sire_id || 0, g + 1, i * 2, a?.sire_name || '', ''); walk(a?.dam_id || 0, g + 1, i * 2 + 1, a?.dam_name || '', ''); };
        walk(me.sire_id, 1, 0, me.sire_name, ''); walk(me.dam_id, 1, 1, me.dam_name, '');
        const count = {}; slots.forEach(s => { if (s.p) count[s.p.id] = (count[s.p.id] || 0) + 1; });
        const COLORS = ['#ffe08a', '#b9e6ff', '#ffc9de', '#c8f2c2', '#e3d1ff', '#ffd5b0', '#d0f0ef'];
        const colorOf = {}; Object.keys(count).filter(k => count[k] > 1).forEach((k, n) => { colorOf[k] = COLORS[n % COLORS.length]; });
        const rows = 2 ** gens;
        const cell = s => { const span = rows / 2 ** s.g, row = s.i * span + 1; const p = s.p;
            return `<div class="h-ped-cell g${s.g} ${s.i % 2 ? 'is-dam' : 'is-sire'} ${p ? '' : 'is-empty'}" style="grid-column:${s.g};grid-row:${row} / span ${span};${p && colorOf[p.id] ? `background:${colorOf[p.id]}` : ''}">${p ? `<button type="button" class="h-ped-name" data-pet-goto="${p.id}">${esc(p.title)}</button>${p.registered_name && p.registered_name !== p.title ? `<small class="h-ped-reg">${esc(p.registered_name)}</small>` : ''}${s.g <= 3 ? `<small>${esc([p.color, p.birth_date && '° ' + p.birth_date].filter(Boolean).join(' · '))}</small>` : ''}${p.registration && s.g <= 4 ? `<small class="muted">${esc(p.registration)}</small>` : ''}${p.titles.length && s.g <= 4 ? `<small class="h-ped-titles">🏆 ${esc(p.titles.slice(0, 3).join(', '))}</small>` : ''}`
                : s.name ? `<span class="h-ped-name is-text">${esc(s.name)}</span><small class="muted">pas dans la base</small>` : '<span class="muted">—</span>'}</div>`; };
        A().$('#workspace').innerHTML = `<section class="page h-pedigree"><header class="page-header"><div><span class="eyebrow">PEDIGREE</span><h2>${esc(me.title)}${me.sex ? ` <span class="h-pet-sex is-${me.sex}">${me.sex === 'M' ? '♂' : '♀'}</span>` : ''}</h2>
                <p>${esc([me.registered_name !== me.title && me.registered_name, me.breed, me.color, me.birth_date && i18n((window.LCNDA_ACCORD?.accord || ((_, t) => t))(me.sex || 'unknown', 'né(e) le', {before: 'né le', x: 'naissance le'})) + ' ' + me.birth_date, me.registration].filter(Boolean).join(' · '))}</p>
                <p>${i18n('Consanguinité (Wright, sur les ancêtres connus) : <strong>{x}</strong>', {x: coiText(f)})}${Object.keys(contrib).length ? ` — ${i18n('ancêtres communs :')} ${Object.entries(contrib).sort((a, b) => b[1] - a[1]).map(([aid, c]) => `<span class="h-ped-common" style="background:${colorOf[aid] || '#eee'}">${esc(anc[aid]?.title || '#' + aid)} ${coiText(c)}</span>`).join(' ')}` : ''}</p></div>
                <div class="page-actions"><button type="button" class="button secondary" data-ped-back>← La fiche</button><label class="h-ped-gens">Générations <select data-ped-gens>${[2, 3, 4, 5, 6, 7, 8].map(n => `<option ${n === gens ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button type="button" class="button secondary" data-ped-csv>⤓ ${i18n('Exporter')}</button><button type="button" class="button" data-ped-print>🖨 Imprimer</button></div></header>
            <div class="h-ped-wrap"><div class="h-ped" style="grid-template-columns:repeat(${gens},minmax(${gens > 5 ? 120 : 170}px,1fr));grid-template-rows:repeat(${rows},minmax(${gens > 5 ? 18 : 26}px,auto))">${slots.map(cell).join('')}</div></div>
            <p class="muted">Haut de chaque bloc : côté père ; bas : côté mère. Une couleur = un ancêtre qui revient plusieurs fois. Clique un nom pour ouvrir sa fiche.</p></section>`;
        const ws = A().$('#workspace');
        ws.querySelector('[data-ped-back]').addEventListener('click', () => openPet(id));
        ws.querySelector('[data-ped-gens]').addEventListener('change', e => { st.hPetGens = Number(e.target.value); showPedigree(++st.workspaceToken, id); });
        ws.querySelector('[data-ped-print]').addEventListener('click', () => (window.LCNDA_UI?.printPage ? window.LCNDA_UI.printPage('', {orientation: 'landscape'}) : window.print())); // K13
        ws.querySelector('[data-ped-csv]').addEventListener('click', () => {
            const lab = (g, i) => { let s = ''; let x = i; for (let k = g; k > 0; k--) { s = (x % 2 ? 'M' : 'P') + s; x = Math.floor(x / 2); } return s; };
            const q = v0 => { const v = (A().csvSafe || (x => String(x ?? '')))(v0); return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }; // pas de formule glissée dans un tableur
            if (window.LCNDA_UI?.exportRows) return window.LCNDA_UI.exportRows({title: `Pedigree ${me.title}`, name: `Pedigree ${me.title}`, rows: () => [['Génération', 'Position (P = père, M = mère)', 'Nom', 'Nom officiel', 'Sexe', 'Race', 'Robe', 'Naissance', 'Inscription', 'Titres'], // ⤓ la fenêtre d'export commune
                ...slots.map(s => [s.g, lab(s.g, s.i), s.p?.title || s.name, s.p?.registered_name || '', s.p?.sex || '', s.p?.breed || '', s.p?.color || '', s.p?.birth_date || '', s.p?.registration || '', (s.p?.titles || []).join(', ')])]});
            const csv = '﻿' + [['Génération', 'Position (P = père, M = mère)', 'Nom', 'Nom officiel', 'Sexe', 'Race', 'Robe', 'Naissance', 'Inscription', 'Titres'].join(';'), ...slots.map(s => [s.g, lab(s.g, s.i), s.p?.title || s.name, s.p?.registered_name || '', s.p?.sex || '', s.p?.breed || '', s.p?.color || '', s.p?.birth_date || '', s.p?.registration || '', (s.p?.titles || []).join(', ')].map(q).join(';'))].join('\n');
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = `Pedigree ${me.title}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        });
    }

    /* ═════════ L'éditeur ═════════ */
    const LISTS = {
        owners: {label: SENS('maître', 'owner'), cols: [['person', 'Fiche (ou nom)'], ['role', 'Rôle', OWNER_ROLES], ['from', 'Depuis'], ['to', 'Jusqu’à'], ['note', 'Note']]},
        titles: {label: 'titre', cols: [['date', 'Date'], ['event', 'Exposition, concours'], ['place', 'Lieu'], ['title', 'Titre, qualificatif'], ['result', 'Classement'], ['judge', 'Juge']]},
        vaccines: {label: 'vaccin ou traitement', cols: [['date', 'Date'], ['vaccine', 'Vaccin, traitement'], ['vet', 'Vétérinaire'], ['next', 'Rappel le']]},
        tests: {label: 'test', cols: [['date', 'Date'], ['test', 'Test (hanches, yeux, ADN…)'], ['result', 'Résultat'], ['lab', 'Laboratoire, lecteur']]},
        measures: {label: 'mesure', cols: [['date', 'Date'], ['weight', 'Poids', 'kg'], ['height', SENS('Taille', 'height'), 'cm'], ['note', 'Note']]},
        events: {label: 'moment', cols: [['date', 'Date'], ['kind', 'Quoi', EVENT_KINDS], ['text', 'Ce qui s’est passé'], ['place', 'Lieu']]},
    };
    let rowSeq = 0;
    // 🐣 les champs d'un « moment » posés par la saillie et la mise bas (heritage-suivi-plus.js) : gardés tels quels par le formulaire
    const EV_EXTRA = ['ref', 'mate_id', 'mate', 'gest', 'outcome', 'litter_n', 'remind', 'birth_ref'];
    const petExtra = r => { const x = {}; EV_EXTRA.forEach(k => { if (r[k] !== undefined && r[k] !== '' && r[k] !== null) x[k] = r[k]; }); return Object.keys(x).length ? `<input type="hidden" data-pet-extra value="${esc(JSON.stringify(x))}">` : ''; };
    function rowHtml(list, r = {}) {
        const n = 'r' + (++rowSeq);
        return `<div class="h-pet-row" data-pet-row="${list}">${LISTS[list].cols.map(([k, l, opts]) => k === 'person'
            ? `<div class="h-pet-pf" data-pet-pname="${esc(r.name || '')}"><span class="pk-lab">${esc(l)}</span>${window.LCNDA_PICKER.pickerField({name: 'pp_' + n, kind: 'person', allowFree: true, value: Number(r.person_id) ? Number(r.person_id) : (r.name ? 'txt:' + r.name : null)})}</div>`
            : typeof opts === 'string' ? `<label>${esc(l)}<input data-k="${k}" inputmode="decimal" data-unit="${esc(opts)}" value="${esc(r[k] || '')}"></label>` // K17 : l'unité dans la case
            : opts ? `<label>${esc(l)}<select data-k="${k}">${[...new Set(['', ...opts, r[k] || ''])].map(o => `<option ${o === (r[k] || '') ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`
            : `<label>${esc(l)}<input data-k="${k}" value="${esc(r[k] || '')}"></label>`).join('')}${list === 'events' ? petExtra(r) : ''}<button type="button" class="h-pet-x" data-pet-rowdel title="Retirer" aria-label="Retirer">×</button></div>`;
    }
    const readRows = (form, list) => [...form.querySelectorAll(`[data-pet-row="${list}"]`)].map(row => {
        const o = {}; row.querySelectorAll('[data-k]').forEach(x => { o[x.dataset.k] = x.value.trim(); });
        const ex = row.querySelector('[data-pet-extra]'); if (ex) { try { Object.assign(o, JSON.parse(ex.value)); } catch (_) { /* rien à garder */ } }
        if (list === 'owners') { // menu de choix unique : une fiche (id) ou un nom sans fiche (« txt:… »)
            const raw = row.querySelector('.pk > input[type=hidden]')?.value || '';
            if (raw.startsWith('txt:')) { o.person_id = 0; o.name = raw.slice(4).trim(); } else { o.person_id = Number(raw) || 0; o.name = o.person_id ? (row.querySelector('[data-pet-pname]')?.dataset.petPname || '').trim() : ''; }
        }
        return o;
    });
    // les champs du formulaire, rangés par les réglages (un champ caché garde sa valeur)
    const PF_OF = {birth_date: 'birth', birth_place: 'birth', death_date: 'death', death_place: 'death', death_cause: 'death', burial: 'death', neutered_date: 'neutered'};
    function applyEditorCfg(root, species) {
        const c = cfgFor(species), ed = root.querySelector('.h-pet-editor'), nav = ed?.querySelector('.h-bk-nav'); if (!ed) return;
        c.order.forEach(k => { const sec = ed.querySelector(`:scope > section#${k}`); if (sec) { ed.appendChild(sec); sec.hidden = c.hidden.includes(k); } const a = nav?.querySelector(`[data-pet-jump="${k}"]`); if (a) { nav.appendChild(a); a.hidden = c.hidden.includes(k); } });
        ed.querySelectorAll('[data-pf]').forEach(el => { el.hidden = c.fields.includes(el.dataset.pf); });
        // l'ordre des champs dans chaque partie
        Object.entries(c.forder).forEach(([sk, keys]) => { const sec = ed.querySelector(`:scope > section#${sk}`); if (sec) keys.forEach(fk => sec.querySelectorAll(`[data-pf="${fk}"]`).forEach(el => el.parentNode.appendChild(el))); });
    }
    // un champ à soi dans le formulaire
    function customFieldHtml(cf, d) {
        const v = d.custom?.[cf.k] || '', n = 'cf__' + cf.k;
        if (cf.type === 'textarea') return `<label class="span-2" data-pf="${cf.k}">${esc(cf.label)}<textarea name="${n}" rows="3">${esc(v)}</textarea></label>`;
        if (cf.type === 'check') return `<label class="checkbox-line" data-pf="${cf.k}"><input type="checkbox" name="${n}" ${v ? 'checked' : ''}> <span>${esc(cf.label)}</span></label>`;
        if (cf.type === 'select') { const opts = [...new Set(['', ...cf.options.split(/[;\n]/).map(x => x.trim()).filter(Boolean), v])]; return `<label data-pf="${cf.k}">${esc(cf.label)}<select name="${n}">${opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`; }
        return `<label data-pf="${cf.k}">${esc(cf.label)}<input type="text" name="${n}" value="${esc(v)}" ${cf.type === 'number' ? 'inputmode="decimal"' : ''} placeholder="${cf.type === 'date' ? 'jj/mm/aaaa' : ''}"></label>`;
    }
    async function openEditor(p, done, preset = {}, opts = {}) {
        const d = p?.data || {species: 'chien', owners: [], titles: [], vaccines: [], tests: [], measures: [], events: [], ...preset};
        let all = []; try { all = (await api('pets', {})).pets || []; } catch (_) {}
        const others = all.filter(x => x.id !== p?.id);
        const parentSel = (k, sex) => `<select name="${k}"><option value="">— pas dans la base —</option>${others.filter(x => !x.sex || x.sex === sex || Number(d[k]) === x.id).map(x => `<option value="${x.id}" ${Number(d[k]) === x.id ? 'selected' : ''}>${esc(x.title)}${x.registered_name && x.registered_name !== x.title ? ' — ' + esc(x.registered_name) : ''}${x.breed ? ' (' + esc(x.breed) + ')' : ''}</option>`).join('')}</select>`;
        const f = (name, label, ph = '', type = 'text') => `<label data-pf="${PF_OF[name] || name}">${esc(label)}<input type="${type}" name="${name}" value="${esc(d[name] || '')}" placeholder="${esc(ph)}"></label>`;
        const area = (name, label, rows, ph = '') => `<label class="span-2" data-pf="${PF_OF[name] || name}">${esc(label)}<textarea name="${name}" rows="${rows}" placeholder="${esc(ph)}">${esc(d[name] || '')}</textarea></label>`;
        const pr = petPrefs(), mine = sk => pr.customFields.filter(cf => cf.sec === sk).map(cf => customFieldHtml(cf, d)).join('');
        const onFiche = true; // 🐾 une seule fiche : photos → « Médias », notes → « Notes » de la fiche // a une fiche complète : photos → « Médias », notes → « Notes » de la fiche
        const listBox = list => `<div data-pet-list="${list}">${(d[list] || []).map(r => rowHtml(list, r)).join('')}</div><button type="button" class="button small secondary" data-pet-add="${list}">+ ${esc(LISTS[list].label)}</button>`;
        ext.openDialog({eyebrow: 'ANIMAL', title: p ? p.title : 'Nouvel animal', wide: true, labels: ['pet', p?.labels || []],
            body: `<div class="h-pet-editor">
                <nav class="h-bk-nav">${allSecs(pr).map(([k, l]) => `<a href="#${esc(k)}" data-pet-jump="${esc(k)}">${esc(l)}</a>`).join('')}</nav>
                <section id="pe1"><h3>🪪 Identité</h3>${p ? '' : '<p class="muted">Sa fiche s’ouvre après l’enregistrement, comme celle d’une personne (arbre, événements, photos, sources, suivi…).</p>'}<div class="form-grid">${f('name', 'Nom', 'Médor')}${f('registered_name', 'Nom d’affixe / nom officiel (LOF, LOOF…)', 'Médor du Val de Loire')}${f('call_name', 'Appelé', 'Mémé')}
                    <label data-pf="species">Espèce <select name="species">${visibleSpecies(d.species).map(([k, l]) => `<option value="${k}" ${(SPECIES[d.species] ? d.species : 'autre') === k ? 'selected' : ''}>${iconOf(k)} ${esc(l)}</option>`).join('')}</select></label>${f('breed', 'Race', 'Berger allemand')}${f('variety', 'Variété', 'poil long')}
                    <label data-pf="sex">${i18n('Sexe')} <select name="sex"><option value="">?</option><option value="M" ${d.sex === 'M' ? 'selected' : ''}>♂ mâle</option><option value="F" ${d.sex === 'F' ? 'selected' : ''}>♀ femelle</option></select></label>
                    <label class="checkbox-line" data-pf="neutered"><input type="checkbox" name="neutered" ${d.neutered ? 'checked' : ''}> <span>${esc(accSex(d.sex, PET_ACC_BOX.neutered))}</span></label>${f('neutered_date', accSex(d.sex, ...PET_ACC.neutered_date))}
                    ${f('color', 'Robe, couleur', 'noir et feu')}${f('markings', 'Marques particulières', 'liste blanche, oreille tachée…')}${f('coat', 'Poil', 'court, dur…')}${f('eyes', 'Yeux', 'marron')}${f('height', 'Taille (au garrot)', '62 cm')}${f('weight', 'Poids', '34 kg')}
                    ${f('birth_date', accSex(d.sex, ...PET_ACC.birth_date), '12/04/2015')}${f('birth_place', 'à', 'Tours, chez l’éleveur…')}<label class="checkbox-line" data-pf="death"><input type="checkbox" name="deceased" ${d.deceased ? 'checked' : ''}> <span>${esc(accSex(d.sex, PET_ACC_BOX.deceased))}</span></label>${f('death_date', accSex(d.sex, ...PET_ACC.death_date))}${f('death_place', 'à')}${f('death_cause', 'Cause')}${f('burial', 'Repose (jardin, cimetière animalier, cendres…)')}${mine('pe1')}</div></section>
                <section id="pe2"><h3>🔖 Identification et origines</h3><div class="form-grid">${f('microchip', 'Puce électronique (15 chiffres)', '250268…')}${f('tattoo', 'Tatouage', '2ABC123')}${f('passport', 'Passeport')}
                    <label data-pf="registry">Livre des origines <input name="registry" list="pet-registries" value="${esc(d.registry || '')}"><datalist id="pet-registries">${REGISTRIES.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>${f('registration', 'N° d’inscription', 'LOF 2 BA 12345/0')}${f('pedigree_number', 'N° de pedigree')}${f('ueln', 'UELN (chevaux)')}${f('dna', 'Profil ADN, tests de parenté')}
                    ${f('breeder', 'Éleveur')}${f('affix', 'Affixe (nom de l’élevage)', 'du Val de Loire')}${f('breeder_address', 'Adresse de l’élevage')}${f('litter', 'Portée (n°, lettre de l’année…)', 'portée « M » 2015')}${mine('pe2')}</div></section>
                <section id="pe3"><h3>🌳 Parents</h3><p class="muted">Choisis le père et la mère s’ils ont une fiche (pour le pedigree sur plusieurs générations) ; sinon écris leur nom.</p><div class="form-grid">
                    <label data-pf="sire_id">Père (dans la base) ${parentSel('sire_id', 'M')}</label>${f('sire_name', 'ou son nom', 'Rex des Grands Prés')}${f('sire_registration', 'Son inscription')}
                    <label data-pf="dam_id">Mère (dans la base) ${parentSel('dam_id', 'F')}</label>${f('dam_name', 'ou son nom', 'Flora du Moulin')}${f('dam_registration', 'Son inscription')}${mine('pe3')}</div></section>
                <section id="pe4"><h3>🏠 Ses maîtres</h3><p class="muted">Relie les fiches de la famille : l’animal apparaîtra sur leur fiche (bloc « Animaux de compagnie »).</p><div class="form-grid"><div class="span-2" data-pf="owners">${listBox('owners')}</div>${mine('pe4')}</div></section>
                <section id="pe5"><h3>🏆 Titres, expositions, concours</h3><div class="form-grid"><div class="span-2" data-pf="titles">${listBox('titles')}</div>${mine('pe5')}</div></section>
                <section id="pe6"><h3>🩺 Santé</h3><div class="form-grid">${f('vet', 'Vétérinaire')}${f('insurance', 'Assurance')}${f('allergies', 'Allergies, intolérances')}${f('food', 'Alimentation')}${area('medical', 'Santé : maladies, opérations, traitements', 3)}
                    <div class="span-2" data-pf="vaccines"><h4>Vaccins et traitements</h4>${listBox('vaccines')}</div><div class="span-2" data-pf="tests"><h4>Tests de santé et ADN</h4>${listBox('tests')}</div>${mine('pe6')}</div></section>
                <section id="pe7"><h3>📏 Poids et taille</h3><div class="form-grid"><div class="span-2" data-pf="measures">${listBox('measures')}</div>${mine('pe7')}</div></section>
                <section id="pe8"><h3>📅 Sa vie</h3><div class="form-grid"><div class="span-2" data-pf="events">${listBox('events')}</div>${area('character', SENS('Caractère', 'temperament'), 3, 'joueur, peureux de l’orage…')}${area('habits', 'Habitudes, jeux, tours appris', 3)}${mine('pe8')}</div></section>
                <section id="pe9"><h3>📖 Son histoire et nos souvenirs</h3><div class="form-grid">${area('story', 'Son histoire', 6, 'Comment il est arrivé dans la famille…')}${area('memories', 'Souvenirs, anecdotes', 6)}${onFiche ? '<p class="muted span-2" data-pf="notes">🗒️ Ses notes et ses sources : dans le bloc « Notes » de sa fiche complète.</p>' : area('notes', 'Notes', 3) + area('sources', 'Sources (certificat, pedigree, carnet de santé…)', 2)}${mine('pe9')}</div></section>
                <section id="pe10"><h3>📷 Photos et documents</h3><div class="form-grid"><div class="span-2" data-pf="media">${onFiche ? '<p class="muted">📷 Ses photos et documents (pedigree papier, carnet de santé…) : dans le bloc « Médias » de sa fiche complète.</p>' : (ext.mediaEditorHtml ? ext.mediaEditorHtml('pet', p?.id || 0, p?.media || [], [['', 'Photos', 'image/*,video/*'], ['document', 'Documents (pedigree, carnet, certificat)', 'image/*,application/pdf']]) : '') + (p?.id ? '' : '<p class="muted">Les recueils se relient à l’animal une fois enregistré (en bas de sa fiche).</p>')}</div>${mine('pe10')}</div></section>
                ${pr.customSecs.map(cs => `<section id="${cs.k}"><h3>${esc(cs.icon + ' ' + cs.label)}</h3><div class="form-grid">${mine(cs.k) || '<p class="empty-line span-2"><span class="empty-line-ico" aria-hidden="true">🧩</span><span class="empty-line-text">Pas encore de champ : Réglages → Animaux → « ＋ Champ ».</span></p>'}</div></section>`).join('')}
            </div>`,
            onOpen: dlg => {
                const body = dlg.querySelector('.h-dialog-body') || dlg;
                body.addEventListener('picker-change', e => { const box = e.target.closest('[data-pet-pname]'); if (box) box.dataset.petPname = e.detail.item?.title || ''; });
                applyEditorCfg(body, body.querySelector('[name=species]')?.value || d.species);
                body.querySelector('[name=species]')?.addEventListener('change', e => applyEditorCfg(body, e.target.value));
                if (opts.jump) setTimeout(() => { const sec = dlg.querySelector('#' + opts.jump); if (sec) { sec.hidden = false; sec.scrollIntoView({block: 'start'}); } }, 60);
                body.addEventListener('click', e => {
                    const j = e.target.closest('[data-pet-jump]'); if (j) { e.preventDefault(); dlg.querySelector('#' + j.dataset.petJump)?.scrollIntoView({behavior: 'smooth', block: 'start'}); return; }
                    const add = e.target.closest('[data-pet-add]'); if (add) { const box = body.querySelector(`[data-pet-list="${add.dataset.petAdd}"]`); box.insertAdjacentHTML('beforeend', rowHtml(add.dataset.petAdd)); box.lastElementChild.querySelector('input, select')?.focus(); return; }
                    if (e.target.closest('[data-pet-rowdel]')) e.target.closest('.h-pet-row').remove();
                });
            },
            onSubmit: async form => {
                const val = A().formObject(form), data = {};
                for (const k of ['name', 'registered_name', 'call_name', 'species', 'breed', 'variety', 'sex', 'neutered_date', 'color', 'markings', 'coat', 'eyes', 'height', 'weight', 'birth_date', 'birth_place', 'death_date', 'death_place', 'death_cause', 'burial',
                    'microchip', 'tattoo', 'passport', 'registry', 'registration', 'pedigree_number', 'ueln', 'dna', 'breeder', 'affix', 'breeder_address', 'litter', 'sire_name', 'dam_name', 'sire_registration', 'dam_registration',
                    'vet', 'insurance', 'allergies', 'food', 'medical', 'character', 'habits', 'story', 'memories', 'notes', 'sources']) data[k] = form.elements[k]?.value?.trim?.() ?? (onFiche && (k === 'notes' || k === 'sources') ? d[k] || '' : '');
                // champs à soi : ceux du formulaire, et ceux qu'on a gardés (champ supprimé des réglages)
                data.custom = {...(d.custom || {})};
                pr.customFields.forEach(cf => { const el = form.elements['cf__' + cf.k]; if (!el) return; const v = el.type === 'checkbox' ? (el.checked ? 'oui' : '') : el.value.trim(); if (v) data.custom[cf.k] = v; else delete data.custom[cf.k]; });
                data.taxon_qid = d.taxon_qid || ''; data.taxon_label = d.taxon_label || ''; // 🐾 l'espèce choisie avec « 🐾 L'espèce » (heritage-especes-animales.js) : gardée
                data.neutered = form.elements.neutered.checked; data.deceased = form.elements.deceased.checked;
                data.sire_id = Number(form.elements.sire_id.value) || 0; data.dam_id = Number(form.elements.dam_id.value) || 0;
                for (const list of Object.keys(LISTS)) data[list] = readRows(form, list);
                if (!data.name && !data.registered_name && !data.call_name) return window.LCNDA_UI.fail(form.elements.name, 'Donne au moins un nom à l’animal.');
                const saved = await api('save_pet', {}, {method: 'POST', body: {id: p?.id || 0, data, pending_labels: val.pending_labels, make_person: true}});
                const id = Number(saved.result?.id || saved.id);
                try { await ext.suiviSoins?.afterPetSave?.(id, p?.data || null, data); } catch (_) { /* ⏰ un rappel de soin qui n'a pas pu se faire ne bloque pas l'enregistrement */ }
                if (ext.uploadMediaEditor && !onFiche) await ext.uploadMediaEditor(form, 'pet', id);
                // fiche complète faite à l'instant (case cochée) : ses photos et notes y passent
                toast('Fiche de l’animal enregistrée.');
                const newPid = Number(saved.result?.person_id || saved.person_id);
                if (done) done(); else if (newPid) { if (A().openPersonById) A().openPersonById(newPid); else { S().currentPersonId = newPid; A().setModule('personnes'); } } else openPet(id);
            },
        });
    }
    ext.openPetEditor = openEditor;

    /* ═════════ Réglages → Animaux : espèces, parties et champs du formulaire (pour tous ou par espèce) ═════════ */
    ext.maintenance = ext.maintenance || {};
    ext.maintenance.pet_prefs = async token => {
        const st = S(); let pr = petPrefs(), scope = '*';
        const ws = A().$('#workspace');
        ext.maintenance.pet_prefs.ac?.abort(); const ac = ext.maintenance.pet_prefs.ac = new AbortController(), signal = ac.signal; // une seule écoute, même après plusieurs visites
        const cfgOf = k => pr.cfg[k] || null;
        const draw = () => {
            if (token !== st.workspaceToken) return;
            const own = scope !== '*' && !!cfgOf(scope), c = cleanCfg(cfgOf(scope) || pr.cfg['*'], pr);
            const spRow = k => { const mine = pr.species.find(x => x.k === k); return `<div class="h-pet-lrow" data-sp="${esc(k)}"><input type="checkbox" data-sp-show ${pr.speciesHidden.includes(k) ? '' : 'checked'} title="Proposer cette espèce">${mine ? `<input class="h-pp-icon" data-sp-icon value="${esc(mine.icon)}" readonly title="Choisir une icône" aria-label="Icône"><input data-sp-label value="${esc(mine.label)}" maxlength="60">` : `<span>${esc((SPECIES_ICON0[k] || '🐾') + ' ' + SPECIES0[k])}</span>`}<button type="button" class="h-bt" data-sp-up title="Monter">↑</button><button type="button" class="h-bt" data-sp-down title="Descendre">↓</button>${mine ? '<button type="button" class="h-bt" data-sp-del title="Supprimer cette espèce">🗑</button>' : ''}</div>`; };
            ws.innerHTML = `<section class="page h-pp"><header class="page-header"><div><span class="eyebrow">RÉGLAGES</span><h2>Animaux</h2><p>Les espèces proposées (et les tiennes), l’ordre des parties du formulaire d’un animal, et les champs montrés : pour tous les animaux, ou à part pour une espèce (ex. l’UELN seulement pour les chevaux). Un champ caché garde ce qui y était écrit.</p></div>
                <div class="page-actions"><button type="button" class="button secondary" data-pp-allexport title="Un fichier .json avec les réglages (espèces, catégories, champs, formulaire) et tous les réglages enregistrés">⤓ Tout exporter</button><label class="button secondary" title="Reprendre un fichier « Tout exporter »">⤒ Tout importer<input type="file" accept=".json,application/json" data-pp-allimport hidden></label></div></header>
                <div data-presets-slot="animaux"></div>
                <div class="h-pp-cols"><section class="maintenance-panel"><h3>🐾 Espèces</h3><p class="muted">Coche celles qu’on propose ; range-les avec ↑ ↓.</p><div data-pp-species>${pr.speciesOrder.map(spRow).join('')}</div>
                    <div class="h-pp-add"><input class="h-pp-icon" data-sp-newicon value="🐾" readonly title="Choisir une icône" aria-label="Icône"><input data-sp-newlabel placeholder="Nouvelle espèce (ex. Furet, Alpaga)" maxlength="60"><button type="button" class="button small" data-sp-add>＋ Ajouter</button></div></section>
                <section class="maintenance-panel"><h3>📝 Formulaire « Nouvel animal »</h3>
                    <label>Réglages pour <select data-pp-scope><option value="*" ${scope === '*' ? 'selected' : ''}>tous les animaux</option>${pr.speciesOrder.map(k => { const mine = pr.species.find(x => x.k === k); return `<option value="${esc(k)}" ${scope === k ? 'selected' : ''}>${esc((mine ? mine.icon : SPECIES_ICON0[k] || '🐾') + ' ' + (mine ? mine.label : SPECIES0[k]))}${cfgOf(k) ? ' — réglage propre' : ''}</option>`; }).join('')}</select></label>
                    ${scope !== '*' ? `<label class="ui-toggle"><input type="checkbox" data-pp-own ${own ? 'checked' : ''}><i></i><span>réglage propre à cette espèce (sinon, celui de tous les animaux)</span></label>` : ''}
                    <p class="muted">Coche ce qu’on montre, range avec ↑ ↓ les parties et les champs de chaque partie. Les catégories et les champs ajoutés valent pour tous les animaux (on peut les cacher pour une espèce).</p>
                    <div class="${scope !== '*' && !own ? 'block-editor-off' : ''}" data-pp-cfg ${scope !== '*' && !own ? 'inert' : ''}>${c.order.map(k => { const cs = pr.customSecs.find(x => x.k === k); return `<div class="h-pp-sec" data-sec="${k}"><div class="h-pet-lrow"><input type="checkbox" data-sec-show ${c.hidden.includes(k) ? '' : 'checked'} ${k === 'pe1' ? 'disabled title="L’identité est toujours montrée"' : 'title="Montrer cette partie"'}>${cs ? `<input class="h-pp-icon" data-cs-icon value="${esc(cs.icon)}" readonly title="Choisir une icône" aria-label="Icône"><input data-cs-label value="${esc(cs.label)}" maxlength="60" aria-label="Nom de la catégorie">` : `<strong>${esc(EDITOR_SECS.find(x => x[0] === k)[1])}</strong>`}<button type="button" class="h-bt" data-sec-up title="Monter">↑</button><button type="button" class="h-bt" data-sec-down title="Descendre">↓</button>${cs ? '<button type="button" class="h-bt" data-cs-del title="Supprimer cette catégorie (et ses champs)">🗑</button>' : ''}</div>
                        <div class="h-pp-fields" data-fields>${c.forder[k].map(fk => { const cf = pr.customFields.find(x => x.k === fk), lab = cf ? '' : (FIELDS.find(x => x[1] === fk) || [])[2]; return `<div class="h-pp-frow" data-field-row="${fk}"><input type="checkbox" data-field="${fk}" ${LOCKED.includes(fk) ? 'checked disabled title="Toujours montré"' : c.fields.includes(fk) ? '' : 'checked'} aria-label="Montrer">${cf ? `<input data-cf-label value="${esc(cf.label)}" maxlength="80" aria-label="Nom du champ"><small class="muted">${esc(FTYPES.find(t => t[0] === cf.type)[1])}</small>` : `<span>${esc(lab)}</span>`}<button type="button" class="h-bt" data-f-up title="Monter">↑</button><button type="button" class="h-bt" data-f-down title="Descendre">↓</button>${cf ? '<button type="button" class="h-bt" data-cf-del title="Supprimer ce champ">🗑</button>' : ''}</div>`; }).join('')}</div>
                        <div class="h-pp-addf"><input data-nf-label placeholder="Nouveau champ (ex. Groupe sanguin)" maxlength="80"><select data-nf-type>${FTYPES.map(([t, l]) => `<option value="${t}">${esc(l)}</option>`).join('')}</select><input data-nf-opts placeholder="choix séparés par ;" hidden maxlength="600"><button type="button" class="button small secondary" data-nf-add>＋ Champ</button></div></div>`; }).join('')}
                    <div class="h-pp-add"><input class="h-pp-icon" data-cs-newicon value="🗂️" readonly title="Choisir une icône" aria-label="Icône"><input data-cs-newlabel placeholder="Nouvelle catégorie (ex. Génétique, Dressage)" maxlength="60"><button type="button" class="button small" data-cs-add>＋ Catégorie</button></div></div></section></div></section>`;
            ws.querySelector('[data-presets-slot]')?.replaceWith(frame); frame.refresh();
            ext.suiviPlus?.settingsPanel?.(ws); // 🐾 Suivi : durées de gestation, seuils, catégories de dépenses, choix des visites de ruche
            ext.suiviSoins?.settingsPanel?.(ws); // 🩺 🐣 🏡 soins, reproduction, tous les jours : parties montrées et réglages avancés (heritage-suivi-soins.js)
        };
        // ce qui est à l'écran → pr
        const collect = () => {
            const rows = [...ws.querySelectorAll('[data-sp]')];
            pr.speciesOrder = rows.map(r => r.dataset.sp); pr.speciesHidden = rows.filter(r => !r.querySelector('[data-sp-show]').checked).map(r => r.dataset.sp);
            rows.forEach(r => { const mine = pr.species.find(x => x.k === r.dataset.sp); if (mine) { mine.icon = r.querySelector('[data-sp-icon]').value.trim() || '🐾'; mine.label = r.querySelector('[data-sp-label]').value.trim() || mine.label; } });
            const box = ws.querySelector('[data-pp-cfg]'), ownBox = ws.querySelector('[data-pp-own]');
            if (!box || (scope !== '*' && !ownBox?.checked)) return;
            box.querySelectorAll('[data-sec]').forEach(x => { const cs = pr.customSecs.find(c => c.k === x.dataset.sec); if (cs) { cs.icon = x.querySelector('[data-cs-icon]').value.trim() || '🗂️'; cs.label = x.querySelector('[data-cs-label]').value.trim() || cs.label; } });
            box.querySelectorAll('[data-field-row]').forEach(x => { const cf = pr.customFields.find(c => c.k === x.dataset.fieldRow); if (cf) cf.label = x.querySelector('[data-cf-label]').value.trim() || cf.label; });
            const secs = [...box.querySelectorAll('[data-sec]')];
            pr.cfg[scope] = cleanCfg({order: secs.map(x => x.dataset.sec), hidden: secs.filter(x => !x.querySelector('[data-sec-show]').checked).map(x => x.dataset.sec), fields: [...box.querySelectorAll('[data-field]')].filter(x => !x.checked).map(x => x.dataset.field),
                forder: Object.fromEntries(secs.map(x => [x.dataset.sec, [...x.querySelectorAll('[data-field-row]')].map(f => f.dataset.fieldRow)]))}, pr);
        };
        const today = () => new Date().toLocaleDateString('fr-FR');
        const putPreset = (name, prefs, at = -1) => { const l = presets(), i = l.findIndex(x => x.name === name), it = {name, date: today(), prefs}; if (i >= 0) l[i] = it; else if (at >= 0) l.splice(at, 0, it); else l.push(it); savePresets(l); };
        const frame = window.LCNDA_UI.presetsFrame({id: 'animaux', what: 'les espèces, les catégories et les champs du formulaire', list: presets, quietApply: true,
            apply: async i => { const x = presets()[i]; if (!await A().confirmBox(i18n('Remplacer les réglages actuels par « {name} » ?', {name: x.name}), {title: i18n('Appliquer ces réglages'), okLabel: i18n('Remplacer les réglages')})) return false; savePetPrefs(x.prefs); pr = petPrefs(); savePetPrefs(pr); scope = '*'; draw(); toast(i18n('Réglages « {name} » appliqués.', {name: x.name})); return false; },
            save: name => { collect(); putPreset(name, JSON.parse(JSON.stringify(pr))); },
            replace: i => { collect(); putPreset(presets()[i].name, JSON.parse(JSON.stringify(pr))); },
            rename: (i, name) => { const l = presets(); l[i].name = name; savePresets(l); },
            duplicate: i => { const l = presets(), x = l[i], nm = window.LCNDA_UI.freeName(x.name, l.map(y => y.name)); putPreset(nm, JSON.parse(JSON.stringify(x.prefs)), i + 1); toast(i18n('Copie « {nm} » créée.', {nm: nm})); },
            exportOne: i => { const x = presets()[i]; A().exportSettingFile?.('animaux', x.name, {prefs: x.prefs}); return false; },
            remove: i => { const l = presets(), x = l[i]; A().undoLocalChange(i18n('Réglage « {nm} » supprimé', {nm: x.name}), [PRESETS_KEY], () => { l.splice(i, 1); savePresets(l); }, () => { if (frame.isConnected) frame.refresh(); }); },
            importOne: async () => {
                const got = await A().importSettingFile?.('animaux', {names: presets().map(x => x.name), check: d => d.prefs && typeof d.prefs === 'object' && !Array.isArray(d.prefs)});
                if (!got) return false;
                collect(); // le contenu passe par le même nettoyage que les réglages (petPrefs), sans toucher aux réglages actuels
                let clean = null; const before = localStorage.getItem(PREFS_KEY);
                try { localStorage.setItem(PREFS_KEY, JSON.stringify(got.donnees.prefs)); clean = petPrefs(); } catch (_) {} finally { try { if (before === null) localStorage.removeItem(PREFS_KEY); else localStorage.setItem(PREFS_KEY, before); } catch (_) {} }
                if (!clean) { toast('Ce réglage n’a pas pu être lu.', 'error'); return false; }
                const l = presets(); l.push({name: got.nom.slice(0, 60), date: today(), prefs: clean}); savePresets(l);
                toast(i18n('Réglage « {name} » importé : « Appliquer » pour t’en servir.', {name: got.nom}));
            }});
        draw();
        window.LCNDA_UI?.autoSave?.(ws, {save: () => { if (token !== st.workspaceToken || !ws.querySelector('.h-pp')) return; collect(); savePetPrefs(pr); }, redraw: () => { pr = petPrefs(); draw(); }});
        const download = (name, obj) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], {type: 'application/json'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
        // H7 : une espèce, une catégorie ou un champ supprimé se remet avec « ↶ Annuler » (réglages gardés sur cet ordinateur)
        const undoPrefs = (msg, change) => A().undoLocalChange(msg, [PREFS_KEY], () => { change(); savePetPrefs(pr); draw(); }, () => { pr = petPrefs(); if (token === st.workspaceToken && ws.querySelector('.h-pp')) draw(); });
        ws.addEventListener('click', async e => {
            // une icône : on clique et on choisit (les animaux d'abord pour une espèce)
            const ic = e.target.closest('.h-pp-icon'); if (ic && ext.pickEmoji) { ext.pickEmoji(ic, null, {first: ic.matches('[data-sp-icon],[data-sp-newicon]') ? 'Animaux' : ''}); return; }
            if (e.target.closest('[data-pp-allexport]')) { collect(); download(`reglages-animaux-${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}.json`, {type: 'lcnda-pet-prefs', version: 1, prefs: pr, presets: presets()}); return; }
            const mv = (sel, up) => { const r = e.target.closest(sel); if (!r) return false; if (up && r.previousElementSibling) r.parentNode.insertBefore(r, r.previousElementSibling); if (!up && r.nextElementSibling) r.parentNode.insertBefore(r.nextElementSibling, r); return true; };
            if (e.target.closest('[data-sp-up]')) { mv('[data-sp]', true); return; } if (e.target.closest('[data-sp-down]')) { mv('[data-sp]', false); return; }
            if (e.target.closest('[data-sec-up]')) { mv('[data-sec]', true); return; } if (e.target.closest('[data-sec-down]')) { mv('[data-sec]', false); return; }
            if (e.target.closest('[data-f-up]')) { mv('[data-field-row]', true); return; } if (e.target.closest('[data-f-down]')) { mv('[data-field-row]', false); return; }
            const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
            const nf = e.target.closest('[data-nf-add]'); if (nf) { const row = nf.closest('.h-pp-addf'), sk = nf.closest('[data-sec]').dataset.sec, label = row.querySelector('[data-nf-label]').value.trim(); if (!label) return window.LCNDA_UI.fail(row.querySelector('[data-nf-label]'), 'Écris le nom du champ.');
                const type = row.querySelector('[data-nf-type]').value, options = row.querySelector('[data-nf-opts]').value.trim(); collect(); pr.customFields.push({k: 'cf_' + uid(), label, type, options, sec: sk}); pr.cfg[scope] = cleanCfg(pr.cfg[scope], pr); draw(); toast(i18n('Champ « {nm} » ajouté.', {nm: label})); return; }
            const cfd = e.target.closest('[data-cf-del]'); if (cfd) { const k = cfd.closest('[data-field-row]').dataset.fieldRow; collect(); const nm = pr.customFields.find(x => x.k === k)?.label || ''; undoPrefs(i18n('Champ « {nm} » supprimé', {nm}), () => { pr.customFields = pr.customFields.filter(x => x.k !== k); }); return; } // H7 : ↶ Annuler au lieu de « Es-tu sûr ? »
            if (e.target.closest('[data-cs-add]')) { const label = ws.querySelector('[data-cs-newlabel]').value.trim(); if (!label) return window.LCNDA_UI.fail(ws.querySelector('[data-cs-newlabel]'), 'Écris le nom de la catégorie.'); collect(); pr.customSecs.push({k: 'cs_' + uid(), label, icon: ws.querySelector('[data-cs-newicon]').value.trim() || '🗂️'}); Object.keys(pr.cfg).forEach(k => { pr.cfg[k] = cleanCfg(pr.cfg[k], pr); }); draw(); toast(i18n('Catégorie « {name} » ajoutée : ajoute-lui des champs avec « ＋ Champ ».', {name: label})); return; }
            const csd = e.target.closest('[data-cs-del]'); if (csd) { const k = csd.closest('[data-sec]').dataset.sec; collect(); const nm = pr.customSecs.find(x => x.k === k)?.label || ''; undoPrefs(i18n('Catégorie « {nm} » supprimée', {nm}), () => { pr.customSecs = pr.customSecs.filter(x => x.k !== k); pr.customFields = pr.customFields.filter(x => x.sec !== k); Object.keys(pr.cfg).forEach(c => { pr.cfg[c] = cleanCfg(pr.cfg[c], pr); }); }); return; }
            if (e.target.closest('[data-sp-add]')) { collect(); const label = ws.querySelector('[data-sp-newlabel]').value.trim(); if (!label) return window.LCNDA_UI.fail(ws.querySelector('[data-sp-newlabel]'), 'Écris le nom de l’espèce.'); const k = 'my_' + Date.now().toString(36); pr.species.push({k, label, icon: ws.querySelector('[data-sp-newicon]').value.trim() || '🐾'}); pr.speciesOrder.push(k); draw(); toast(i18n('Espèce « {nm} » ajoutée.', {nm: label})); return; }
            const del = e.target.closest('[data-sp-del]'); if (del) { const k = del.closest('[data-sp]').dataset.sp; collect(); const nm = pr.species.find(x => x.k === k)?.label || ''; undoPrefs(i18n('Espèce « {nm} » supprimée', {nm}), () => { pr.species = pr.species.filter(x => x.k !== k); pr.speciesOrder = pr.speciesOrder.filter(x => x !== k); delete pr.cfg[k]; if (scope === k) scope = '*'; }); return; }
            // K2 : plus de bouton « Enregistrer » : tout est gardé tout de suite (UI.autoSave, plus haut)
        }, {signal});
        ws.addEventListener('change', async e => {
            if (e.target.matches('[data-pp-allimport]')) {
                const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
                let v; try { if (file.size > 2e6) throw new Error(); v = JSON.parse(await file.text()); } catch (_) { v = null; }
                if (v?.type !== 'lcnda-pet-prefs' || !v.prefs || typeof v.prefs !== 'object') { toast('Ce fichier n’est pas un fichier de réglages des animaux.', 'error'); return; }
                const add = (Array.isArray(v.presets) ? v.presets : []).filter(x => x && x.prefs && typeof x.prefs === 'object' && String(x.name || '').trim()).slice(0, 50);
                if (!await A().confirmBox(add.length ? i18n('Remplacer les réglages actuels par ceux du fichier (et ajouter {what}) ?', {what: pl(add.length, 'ensemble', 'ensembles')}) : i18n('Remplacer les réglages actuels par ceux du fichier ?'), {title: i18n('Importer des réglages'), okLabel: i18n('Remplacer les réglages')})) return;
                savePetPrefs(v.prefs); const names = add.map(x => String(x.name).trim().slice(0, 80));
                savePresets([...presets().filter(x => !names.includes(x.name)), ...add.map((x, i) => ({name: names[i], date: String(x.date || '').slice(0, 20), prefs: x.prefs}))]);
                pr = petPrefs(); savePetPrefs(pr); scope = '*'; draw(); toast('Réglages des animaux importés.'); return;
            }
            if (e.target.matches('[data-pp-scope]')) { const next = e.target.value; e.target.value = scope; collect(); scope = next; draw(); return; }
            if (e.target.matches('[data-nf-type]')) { e.target.parentNode.querySelector('[data-nf-opts]').hidden = e.target.value !== 'select'; return; }
            if (e.target.matches('[data-pp-own]')) { if (e.target.checked) pr.cfg[scope] = cleanCfg(pr.cfg['*'], pr); else delete pr.cfg[scope]; draw(); }
        }, {signal});
    };

    /* ═════════ Les blocs propres aux animaux, sur leur fiche complète ═════════ */
    const secCache = new WeakMap();
    const secsOf = a => { if (!secCache.has(a)) secCache.set(a, petSections(a).out); return secCache.get(a); };
    const BLOCKS = {animal_parents: ['parents', 'pe3', '🌳 Pedigree'], animal_offspring: ['offspring', 'pe3', '🐾 Descendance'], animal_siblings: ['siblings', 'pe3', '👥 Frères et sœurs'],
        animal_owners: ['owners', 'pe4', '🏠 Ses maîtres'], animal_titles: ['titles', 'pe5', '🏆 Titres et concours'],
        animal_life: ['life', 'pe8', '📅 Sa vie'], animal_story: ['story', 'pe9', '📖 Son histoire et nos souvenirs']};
    Object.entries(BLOCKS).forEach(([key, [sk, pe, title]]) => {
        ext.personBlocks[key] = (index, detail) => {
            const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a) return '';
            const s0 = secsOf(a).find(x => x.k === sk);
            // « Titres et concours », « Descendance », « Frères et sœurs », « Ses maîtres » vides : pas montrés (comme sur l'ancienne page)
            if (!s0 && ['animal_titles', 'animal_siblings'].includes(key)) return '';
            const head = key === 'animal_parents' ? `🌳 Pedigree <small class="muted">consanguinité : <strong title="Coefficient de Wright, d’après les ancêtres connus">${coiText(coi(a.id, a.ancestors || {}))}</strong></small>` : esc(title);
            const big = key === 'animal_parents' ? `<button type="button" class="button small secondary" data-spl-mating="${a.id}" title="${esc(i18n('Comparer plusieurs partenaires : la consanguinité du futur petit'))}">${esc(i18n('🧬 Simuler un accouplement…'))}</button><button type="button" class="button small secondary" data-pet-pedfor="${a.id}" title="Le pedigree en grand, sur plusieurs générations">⛶ Grand</button>`
                : key === 'animal_life' && ext.suiviPlus?.lifeActions ? ext.suiviPlus.lifeActions(a) : '';
            // le titre peut contenir du HTML déjà échappé (« consanguinité : 0 % ») ; span-12 : largeur réglable comme tout bloc
            return A().card(index, '\u0001', '', s0?.body || '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">Rien pour l’instant.</span></p>', 'span-12', `${big}<button type="button" class="button small secondary" data-pet-editfor="${a.id}" data-pet-jump="${pe}" title="Modifier">✎</button>`).replace('\u0001', head);
        };
    });
    // les catégories à soi (Réglages des animaux), réunies dans un bloc
    ext.personBlocks.animal_custom = (index, detail) => {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a) return '';
        const cs = petPrefs().customSecs; if (!cs.length) return '';
        const parts = cs.map(c => secsOf(a).find(x => x.k === c.k)).filter(Boolean);
        return A().card(index, '🗂️ Mes catégories', '', parts.length ? parts.map(s0 => `<h4>${s0.title}</h4>${s0.body}`).join('') : '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">Rien pour l’instant.</span></p>', 'span-12', `<button type="button" class="button small secondary" data-pet-editfor="${a.id}" data-pet-jump="${cs[0].k}" title="Modifier">✎</button>`);
    };
    // l'identité d'un animal sur sa fiche complète : celle de sa fiche d'animal
    ext.animalIdentityHtml = detail => { const a = detail?.heritage?.animal; if (!a) return ''; return secsOf(a).find(x => x.k === 'identity')?.body || ''; };
    // 🕯 la page souvenir (heritage-suivi-nature.js) : une partie de la fiche d’un animal (« life » : la frise de sa vie, « story » : son histoire)
    ext.petSectionHtml = (pet, k) => (pet ? secsOf(pet).find(x => x.k === k)?.body || '' : '');
    // « Modifier » sur la fiche complète d'un animal : son formulaire d'animal (à la bonne partie)
    ext.editAnimalFiche = async (detail, jump = 'pe1') => {
        try {
            let petId = detail?.heritage?.animal?.id;
            if (!petId) petId = Number((await api('pet_for_person', {}, {method: 'POST', body: {person_id: Number(detail.person.id)}})).result?.id);
            const pet = await api('pet', {id: petId});
            openEditor(pet, () => { S().currentPersonId = Number(detail.person.id); A().setModule('personnes'); }, {}, {jump});
        } catch (error) { toast(error.message, 'error'); }
    };
    // « ＋ Nouvel animal » depuis Personnes / Animaux : le formulaire d'un animal, avec sa fiche complète
    ext.newAnimalFiche = () => openEditor(null, null, {}, {fromFiche: true});

    /* ═════════ Bloc « 🐾 Caractéristiques » de la fiche : le résumé et « identification et origines » réunis (fiche-sections.html, F4–F7) ═════════ */
    ext.personBlocks.animal = (index, detail) => {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal') return '';
        if (!a) return A().card(index, '🐾 Caractéristiques', '', '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🐾</span><span class="empty-line-text">Pas encore de caractéristiques (race, puce, éleveur, pedigree…).</span></p>', 'span-12', `<button type="button" class="button small" data-pet-createfor="${Number(detail.person.id)}">＋ Ses caractéristiques</button>`);
        const d = a.data || {}, anc = a.ancestors || {}, f = coi(a.id, anc), sire = d.sire_id && anc[d.sire_id], dam = d.dam_id && anc[d.dam_id];
        const pr = petPrefs(), cus = d.custom || {};
        const dlA = rows => rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
        // ce qui est vide ne s'affiche pas (un oiseau sauvage n'a ni race, ni puce, ni éleveur)
        const rows = dlA([['Espèce', speciesLabel(d.species)], ['Race', [d.breed, d.variety].filter(Boolean).join(', ')], ['Nom officiel', d.registered_name !== a.title ? d.registered_name : ''], ['Robe', d.color], ['Marques particulières', d.markings], ['Poil', d.coat], ['Yeux', d.eyes],
            [accSex(d.sex, 'Stérilisé(e)', 'Stérilisation'), d.neutered ? 'oui' + (d.neutered_date ? ` (${d.neutered_date})` : '') : ''], ['Puce', d.microchip], ['Tatouage', d.tattoo], ['Passeport', d.passport], ['Livre des origines', [d.registry, d.registration].filter(Boolean).join(' · ')], ['N° de pedigree', d.pedigree_number], ['UELN', d.ueln], ['ADN', d.dna],
            ['Éleveur', [d.breeder, d.affix && i18n('affixe « {nm} »', {nm: d.affix})].filter(Boolean).join(' · ')], ['Adresse de l’élevage', d.breeder_address], [SENS('Portée', 'litter'), d.litter], ['Père', sire ? sire.title : d.sire_name], ['Mère', dam ? dam.title : d.dam_name],
            ['Consanguinité', Object.keys(anc).length > 1 ? coiText(f) : ''], ['Petits', (a.offspring || []).length ? fmt(a.offspring.length) : ''], ['Titres', (d.titles || []).length ? d.titles.map(t => t.title).filter(Boolean).join(', ') : ''],
            ...pr.customFields.filter(cf => cf.sec === 'pe1' || cf.sec === 'pe2').map(cf => [cf.label, cus[cf.k] || ''])]);
        const body = `<div class="h-pet-animalblock">${a.media?.[0] ? photoHtml(a.media[0], 'is-mini') : `<span class="h-pet-hero-ic">${iconOf(d.species)}</span>`}
            <dl class="h-pet-dl">${rows || '<div><dd class="muted">Ses caractéristiques (race, puce, éleveur, santé…) : « ✎ Modifier ».</dd></div>'}</dl></div>${ext.suiviPlus?.pastureLine ? ext.suiviPlus.pastureLine(a.id) : ''}`;
        return A().card(index, `${iconOf(d.species)} ${i18n('Caractéristiques')}`, '', body, 'span-12',
            `<button type="button" class="button small secondary" data-pet-editfor="${a.id}" title="Modifier les caractéristiques">✎</button>`);
    };
    /* ═════════ Bloc « 🩺 Santé » : la santé écrite (vétérinaire, vaccins, tests), le poids et la taille, et le suivi (frise des états, courbe, soins) ═════════ */
    ext.personBlocks.animal_health = (index, detail) => {
        const a = detail.heritage?.animal; if (detail.person?.kind !== 'animal' || !a) return '';
        const secs = secsOf(a), h = secs.find(x => x.k === 'health'), m = secs.find(x => x.k === 'measures');
        const parts = `${h?.body || ''}${m ? `<h4>📏 Poids et taille</h4>${m.body}` : ''}`; // (la partie « Alimentation » reste écrite ici ; 🥕 Ration, juste dessous, peut la convertir)
        const sv = `${ext.suiviPlus?.rationHolder ? ext.suiviPlus.rationHolder(a.id, a.data?.food || '') : ''}${ext.suivi?.healthHolder ? ext.suivi.healthHolder(a.id) : ''}`;
        const care = ext.suiviSoins?.carePart?.(detail) || {html: '', first: false}, main = `${parts ? `<div class="h-pet-health-notes">${parts}</div>` : ''}${sv}`;
        return A().card(index, '🩺 Santé', a.suivi?.health || '', care.first ? care.html + main : main + care.html, 'span-12', `<button type="button" class="button small secondary" data-pet-editfor="${a.id}" data-pet-jump="pe6" title="Modifier la santé">✎</button>`);
    };
    document.addEventListener('click', async e => {
        const cf = e.target.closest?.('[data-pet-createfor]');
        if (cf) { e.preventDefault(); try { const r = await api('pet_for_person', {}, {method: 'POST', body: {person_id: Number(cf.dataset.petCreatefor)}}); const pet = await api('pet', {id: Number(r.result?.id || r.id)}); openEditor(pet, () => A().setModule('personnes')); } catch (error) { toast(error.message, 'error'); } return; }
        const ed = e.target.closest?.('[data-pet-editfor]'), pd = e.target.closest?.('[data-pet-pedfor]');
        if (pd) { e.preventDefault(); openPet(Number(pd.dataset.petPedfor), 'pedigree'); return; }
        if (!ed) return; e.preventDefault();
        try { const pet = await api('pet', {id: Number(ed.dataset.petEditfor)}); openEditor(pet, () => A().setModule('personnes'), {}, {jump: ed.dataset.petJump || ''}); } catch (error) { toast(error.message, 'error'); }
    });

    /* ═════════ Bloc de la fiche d'une personne ═════════ */
    ext.personBlocks.pets = (index, detail) => {
        const list = detail.heritage?.pets || [];
        const pid = Number(detail.person?.id || detail.id || 0);
        return A().card(index, '🐾 Animaux de compagnie', list.length || '', list.length ? `<div class="h-pet-minis">${list.map(p => `<button type="button" class="h-pet-mini" data-pet-goto="${p.id}">${p.photo ? photoHtml(p.photo, 'is-mini') : `<span class="h-pet-mini-ic">🐾</span>`}<span><strong>${esc(p.title)}</strong><small>${esc([String(speciesLabel(p.species_key) || p.species || '').split(/[ ,(]/)[0], p.breed].filter(Boolean).join(' · '))}</small><small class="muted">${esc([p.role !== 'propriétaire' && p.role, lifespan(p), (p.from || p.to) && [p.from && 'depuis ' + p.from, p.to && 'jusqu’à ' + p.to].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>`
            : '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🐾</span><span class="empty-line-text">Aucun animal relié à cette fiche.</span></p>', 'span-12', pid ? `<button type="button" class="button small secondary" data-pet-newfor="${pid}">＋ Un animal</button>` : '');
    };
    document.addEventListener('click', async e => {
        const b = e.target.closest?.('[data-pet-newfor]'); if (!b) return;
        const pid = Number(b.dataset.petNewfor); let name = '';
        try { const d = await api('person', {id: pid}); name = A().personName(d.person); } catch (_) {}
        openEditor(null, () => { A().setModule('personnes'); }, {owners: [{person_id: pid, name, role: 'propriétaire'}]});
    });

    /* ═════════ Widget du tableau de bord ═════════ */
    ext.dashboard.pets_widget = {load: () => api('pets', {}), render: (index, widget, span, data) => {
        const rows = data?.pets || [], alive = rows.filter(r => !r.deceased);
        // anniversaires des 30 prochains jours
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const soon = rows.filter(r => !r.deceased).map(r => { const b = parseDate(r.birth_date); if (!b || !/\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d{1,2}-\d{1,2}/.test(r.birth_date)) return null; const n = new Date(today.getFullYear(), b.getMonth(), b.getDate()); if (n < today) n.setFullYear(n.getFullYear() + 1); const days = Math.round((n - today) / 864e5); return days <= 30 ? {r, days, age: n.getFullYear() - b.getFullYear()} : null; }).filter(Boolean).sort((a, b) => a.days - b.days);
        const shown = (alive.length ? alive : rows).slice(0, 12);
        return A().card(index, 'Animaux de compagnie', rows.length || '', rows.length ? `${soon.length ? `<p class="h-pet-bday">🎂 ${soon.map(s => `<button type="button" class="table-link" data-pet-goto="${s.r.id}">${esc(s.r.title)}</button> ${s.days ? i18n('dans {n} jours', {n: s.days}) : i18n('aujourd’hui')} (${plural(s.age, 'an')})`).join(' · ')}</p>` : ''}
            <div class="h-pet-wgrid">${shown.map(r => `<button type="button" class="h-pet-wcard ${r.deceased ? 'is-gone' : ''}" data-pet-goto="${r.id}">${r.media?.[0] ? A().mediaThumbHtml(r.media[0]) : `<span class="h-pet-icon">${iconOf(r.species)}</span>`}<strong>${esc(r.title)}</strong><small>${esc(r.breed || String(speciesLabel(r.species) || r.species_label || '').split(/[ ,(]/)[0])}</small></button>`).join('')}</div>
            ${alive.length < rows.length ? `<p class="muted">${i18n('{what} dans la liste.', {what: pl(rows.length - alive.length, 'animal disparu', 'animaux disparus')})}</p>` : ''}`
            : '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🐾</span><span class="empty-line-text">Aucun animal. Listes → Animaux de compagnie → « ＋ Nouvel animal ».</span></p>', span, '<button type="button" class="button small secondary" data-pet-all>Tous</button>');
    }};
    document.addEventListener('click', e => { if (e.target.closest?.('[data-pet-all]')) { const st = S(); st.hPet = 0; st.listType = 'pets'; A().setModule('listes'); } });
    ext.petsInternals = {coi, ageOf, parseDate}; // pour les essais
})();
