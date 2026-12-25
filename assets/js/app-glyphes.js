/* LCNDA — Ω Caractères spéciaux : UNE seule liste de familles pour les trois endroits (maquette docs/design/caracteres-speciaux.html).
 *  Le carré « Ω Caractères spéciaux » de la barre du haut (app-carres-plus.js), la page « Ω Glyphes » du Studio (heritage-studio.js)
 *  et Insertion → Ω Caractères spéciaux du traitement de texte (heritage-traitement-texte-outils.js) lisent tout ici :
 *   - les familles rangées par groupes (Écrire en français, Généalogie et vieux papiers, Langues et alphabets, Chiffres, signes,
 *     dessins, Pour les curieux) : celles d'avant des deux listes (rien n'est retiré, les lettres anciennes « old » calculées depuis
 *     heritage-alphabets-data.js, les tableaux Unicode du Studio) et 8 nouvelles ;
 *   - le nom de chaque signe (au survol, pour la recherche), 🕘 récents, ⭐ favoris, ✏️ familles à soi (partage fichier et code) ;
 *   - le réglage « Simple (comme avant) » (au départ : chaque endroit exactement comme avant) ou « Complet ».
 *  Rangé dans « genealogie-glyphes » (suit la sauvegarde et la base). En consultation 🔒 et sur un appareil invité : on s'en sert,
 *  rien n'est écrit (les récents et le réglage ne vivent que le temps de la page ; créer, importer, favoris : refusés).
 *  Rien n'est envoyé en ligne ; tout ce qui entre (fichier, code) est du texte vérifié, jamais du HTML. */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const KEY = 'genealogie-glyphes', CODE = 'LCNDA-GLYPHES-1:', REC_MAX = 12, FAV_MAX = 60, MINE_MAX = 30, ITEMS_MAX = 200, ITEM_LEN = 24, NAME_LEN = 60, IMPORT_MAX = 20000;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m)) : s));
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
    const sp = s => s.split(' ').filter(Boolean);
    const uniq = l => [...new Set(l.filter(Boolean))];
    const fold = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, "'").trim();
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.log(m));
    const undo = (m, fn) => (A().undoToast ? A().undoToast(m, {undo: fn}) : toast(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const RO_MSG = () => T('Mode consultation : on regarde, on ne change rien.');
    const len = s => [...String(s)].length;
    const isBlank = c => /^[\s\p{Cf}]+$/u.test(c);

    /* ═════════ les listes d'avant, telles quelles (« Simple (comme avant) ») ═════════ */
    const alpha = () => window.LCNDA_ALPHABETS || {languages: [], keyboard: {}};
    /** le traitement de texte et le carré du haut : les 9 familles d'avant (heritage-traitement-texte-outils.js, GLYPHS) */
    const legacyWp = () => {
        const D = alpha();
        const old = [...new Set((D.languages || []).flatMap(l => (l.old || []).map(o => o[0])).filter(c => c && [...c].length <= 2))];
        const kb = k => [...new Set((D.keyboard?.[k] || []).flatMap(g => g.keys || []))];
        const up = l => [...new Set(l.flatMap(c => [c.toLocaleUpperCase(), c]))];
        return [
            ['fr', 'Typographie française', '« » ‹ › “ ” ‘ ’ „ — – ‑ … · • ′ ″ ‰ № § ¶ † ‡ ° ª º ¹ ² ³ ᵉ ʳ ᵈ ˢ ᵐ ⁿ ¿ ¡ \u202F \u00A0'.split(' ')],
            ['genea', 'Généalogie', '° ⚭ ∞ ⚮ ⚯ † ✝ ✞ ⚰ ⚱ ♂ ♀ ⚥ ~ ≈ ? ⁂ ⚔ ✠ ⚜ ✡ ☪ ☦ ⌂ ✉ ☩ ♰ ♱ ⚓ ⚒ ✿ ❀ ☙ ❧ ❦'.split(' ')],
            ['old', 'Lettres et abréviations anciennes', [...new Set([...old, 'ſ', 'ꝑ', 'ꝓ', 'ꝗ', 'ꝯ', 'ꝰ', '⁊', 'ꞇ', 'ȝ', 'þ', 'ð', 'Þ', 'Ð', 'æ', 'Æ', 'œ', 'Œ', '&', 'ꝛ', 'ꝫ', 'ꝭ', 'ꝸ'])]],
            ['acc', 'Lettres accentuées', 'À Â Ä Æ Ç É È Ê Ë Î Ï Ô Ö Œ Ù Û Ü Ÿ à â ä æ ç é è ê ë î ï ô ö œ ù û ü ÿ Á Í Ó Ú Ñ á í ó ú ñ Ã Õ ã õ Å å Ø ø ß Ł ł Ś ś Ź ź Ż ż Č č Š š Ž ž Ř ř Ě ě Ő ő Ű ű'.split(' ')],
            ['greek', 'Grec', up(kb('greek').length ? kb('greek') : 'α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ ς τ υ φ χ ψ ω'.split(' '))],
            ['cyr', 'Cyrillique', up(kb('cyrillic').length ? kb('cyrillic') : 'а б в г д е ё ж з и й к л м н о п р с т у ф х ц ч ш щ ъ ы ь э ю я'.split(' '))],
            ['money', 'Monnaies et chiffres', '€ £ $ ¢ ¥ ₣ ₤ ₶ ½ ⅓ ⅔ ¼ ¾ ⅛ ⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ₀ ₁ ₂ ₃ Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ Ⅶ Ⅷ Ⅸ Ⅹ Ⅺ Ⅻ Ⅼ Ⅽ Ⅾ Ⅿ'.split(' ')],
            ['sym', 'Symboles et flèches', '© ® ™ ✓ ✗ ★ ☆ ✦ ◆ ◇ ■ □ ▲ △ ● ○ ♠ ♣ ♥ ♦ ♪ ☀ ☁ ☎ ✂ ✎ ✍ ☐ ☑ ← ↑ → ↓ ↔ ⇐ ⇒ ⇔ ➔ ↩ ↪'.split(' ')],
            ['math', 'Mathématiques', '± × ÷ − ≠ ≤ ≥ ≈ ≡ ∞ √ ∑ ∏ ∫ ∂ ∆ ∈ ∉ ∩ ∪ ⊂ ∀ ∃ ∅ ¬ ∧ ∨ ∴ ∵ µ π Ω'.split(' ')],
        ];
    };
    /** le Studio : ses familles d'avant et ses tableaux Unicode (heritage-studio.js, RT_GLYPH_SETS) */
    const STUDIO = [
        ['fr', 'Typographie française', '« » ‹ › “ ” ‘ ’ „ ‚ — – ‑ … · • ‧ ′ ″ ‰ № § ¶ † ‡ ° ª º ¹ ² ³ ᵉ ʳ ᵈ ˢ ᵐ ⁿ ¿ ¡ \u202F \u00A0 \u2009 \u00AD'],
        ['genea', 'Généalogie', '° ⚭ ∞ ⚮ ⚯ † ✝ ✞ ⚰ ⚱ ♂ ♀ ⚥ ~ ≈ ? ⁂ ⚔ ✠ ⚜ ✡ ☪ ☦ ⌂ ✉ ☩ ♰ ♱ ⚓ ⚒ ✿ ❀ ☙ ❧ ❦'],
        ['accents', 'Lettres accentuées', 'À Â Ä Æ Ç É È Ê Ë Î Ï Ô Ö Œ Ù Û Ü Ÿ à â ä æ ç é è ê ë î ï ô ö œ ù û ü ÿ Á Í Ó Ú Ñ á í ó ú ñ Ã Õ ã õ Å å Ø ø ß Ł ł Ś ś Ź ź Ż ż Č č Š š Ž ž Ř ř Ě ě Ő ő Ű ű'],
        ['lig', 'Ligatures et formes', 'ﬀ ﬁ ﬂ ﬃ ﬄ ﬅ ﬆ Œ œ Æ æ ſ ꝛ ꝑ ꝓ ꝗ ꝯ ꝰ ⁊ ꞇ ȝ þ ð Þ Ð'],
        ['money', 'Monnaies et chiffres', '€ £ $ ¢ ¥ ₣ ₤ ₶ ₺ ₹ ₽ ½ ⅓ ⅔ ¼ ¾ ⅛ ⅜ ⅝ ⅞ ⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹ ₀ ₁ ₂ ₃ ₄ ₅ ₆ ₇ ₈ ₉ Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ Ⅶ Ⅷ Ⅸ Ⅹ Ⅺ Ⅻ Ⅼ Ⅽ Ⅾ Ⅿ'],
        ['sym', 'Symboles', '© ® ™ ℗ ℠ ✓ ✔ ✗ ✘ ★ ☆ ✦ ✧ ❖ ◆ ◇ ■ □ ▲ △ ● ○ ◉ ♠ ♣ ♥ ♦ ♪ ♫ ☀ ☁ ☂ ☎ ✂ ✎ ✍ ⌘ ⌥ ⇧ ⏎ ⚑ ⚐ ☐ ☑ ☒'],
        ['arrows', 'Flèches', '← ↑ → ↓ ↔ ↕ ↖ ↗ ↘ ↙ ⇐ ⇑ ⇒ ⇓ ⇔ ⇕ ➔ ➜ ➝ ➞ ➟ ➠ ➡ ⟵ ⟶ ⟷ ↩ ↪ ↺ ↻ ⤴ ⤵'],
        ['math', 'Mathématiques', '± × ÷ − ≠ ≤ ≥ ≈ ≡ ∞ √ ∑ ∏ ∫ ∂ ∆ ∇ ∈ ∉ ∩ ∪ ⊂ ⊃ ∀ ∃ ∅ ¬ ∧ ∨ ∴ ∵ ∝ ° ′ ″ ‰ µ π Ω'],
        ['greek', 'Grec', 'Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ ς τ υ φ χ ψ ω'],
    ];
    const UNICODE = [['u:0x00A0:0x00FF', 'Unicode : Latin-1'], ['u:0x0100:0x017F', 'Unicode : Latin étendu A'], ['u:0x0180:0x024F', 'Unicode : Latin étendu B'], ['u:0x0370:0x03FF', 'Unicode : grec'], ['u:0x0400:0x04FF', 'Unicode : cyrillique'],
        ['u:0x0590:0x05FF', 'Unicode : hébreu'], ['u:0x2000:0x206F', 'Unicode : ponctuation'], ['u:0x2070:0x209F', 'Unicode : exposants et indices'], ['u:0x20A0:0x20BF', 'Unicode : monnaies'], ['u:0x2100:0x214F', 'Unicode : symboles de lettres'],
        ['u:0x2150:0x218F', 'Unicode : nombres'], ['u:0x2190:0x21FF', 'Unicode : flèches'], ['u:0x2200:0x22FF', 'Unicode : mathématiques'], ['u:0x2500:0x257F', 'Unicode : traits de tableau'], ['u:0x25A0:0x25FF', 'Unicode : formes géométriques'],
        ['u:0x2600:0x26FF', 'Unicode : symboles divers'], ['u:0x2700:0x27BF', 'Unicode : casseau (dingbats)'], ['u:0xA720:0xA7FF', 'Unicode : latin étendu D (abréviations anciennes)'], ['u:0xFB00:0xFB4F', 'Unicode : ligatures']];
    const unicodeRange = k => { const [, a, b] = k.split(':').map(Number), out = []; for (let i = a; i <= b; i++) { const ch = String.fromCodePoint(i); if (!/\p{Cc}|\p{Cn}|\p{Mn}/u.test(ch)) out.push(ch); } return out; };
    const legacyStudio = () => [...STUDIO.map(([k, l, s]) => [k, l, s.split(' ').filter(Boolean)]), ...UNICODE.map(([k, l]) => [k, l, unicodeRange(k)])];
    const legacy = place => (place === 'studio' ? legacyStudio() : legacyWp());

    /* ═════════ les familles nouvelles ═════════ */
    const SUP = {a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ'};
    const SUP_OF = Object.fromEntries(Object.entries(SUP).map(([k, v]) => [v, k]));
    const EXPO_WORDS = [['Mᵐᵉ', 'Madame'], ['Mˡˡᵉ', 'Mademoiselle'], ['Mᵉ', 'Maître'], ['Sʳ', 'Sieur'], ['Sᵗ', 'Saint'], ['Sᵗᵉ', 'Sainte'], ['Vᵛᵉ', 'Veuve'], ['Mᵍʳ', 'Monseigneur'], ['Dˡˡᵉ', 'Demoiselle'], ['1ᵉʳ', 'premier'], ['1ʳᵉ', 'première'], ['2ᵉ', 'deuxième'], ['Cⁱᵉ', 'Compagnie'], ['nᵒ', 'numéro'], ['Bᵒⁿ', 'Baron'], ['Cᵗᵉ', 'Comte']];
    const SPACES = [['\u202F', 'espace fine insécable (avant ; : ! ? »)'], ['\u00A0', 'espace insécable'], ['\u2009', 'espace fine'], ['\u200A', 'espace ultrafine'], ['\u2002', 'espace demi-cadratin'], ['\u2003', 'espace cadratin'], ['\u2007', 'espace de chiffre'], ['\u00AD', 'tiret conditionnel (césure)'], ['\u2011', 'trait d’union insécable'], ['\u200B', 'espace sans largeur (coupure permise)'], ['\u2060', 'gluon (jamais de coupure)']];
    const SPACE_SHORT = {'\u202F': 'fine insécable', '\u00A0': 'insécable', '\u2009': 'fine', '\u200A': 'ultrafine', '\u2002': 'demi-cadratin', '\u2003': 'cadratin', '\u2007': 'chiffre', '\u00AD': 'césure', '\u200B': 'sans largeur', '\u2060': 'gluon'};
    const ACTE = [['[…]', 'passage manquant ou coupé'], ['[?]', 'mot douteux'], ['[illisible]', 'mot illisible'], ['[sic]', 'écrit ainsi (faute de l’acte)'], ['[rature]', 'mot raturé'], ['[blanc]', 'espace laissé en blanc'], ['⟨', 'début d’un mot restitué'], ['⟩', 'fin d’un mot restitué'], ['‸', 'ajout au-dessus de la ligne'], ['|', 'fin de ligne'], ['‖', 'fin de page'], ['⁂', 'séparation, passage sauté'], ['ꝑ', 'p barré (par)'], ['⁊', 'et (note tironienne)']];
    const POIDS = [['℔', 'livre (poids)'], ['℥', 'once'], ['ʒ', 'drachme (gros)'], ['℈', 'scrupule'], ['₶', 'livre tournois'], ['₣', 'franc'], ['₤', 'livre (monnaie)'], ['£', 'livre sterling'], ['l. s. d.', 'livres, sous, deniers'], ['ˢ', 's en exposant (sou)'], ['ᵈ', 'd en exposant (denier)'], ['½', 'un demi'], ['⅓', 'un tiers'], ['¼', 'un quart'], ['¾', 'trois quarts'], ['⅛', 'un huitième'], ['ᵗ', 't en exposant (toise)']];
    const API = [['ʃ', 'ch (chat)'], ['ʒ', 'j (jour)'], ['ɛ', 'è (mère)'], ['ɔ', 'o ouvert (porte)'], ['ə', 'e muet (le)'], ['ŋ', 'ng (parking)'], ['ɲ', 'gn (agneau)'], ['ʁ', 'r français'], ['ː', 'voyelle longue'], ['ɑ̃', 'an (blanc)'], ['ɛ̃', 'in (vin)'], ['ɔ̃', 'on (bon)'], ['œ̃', 'un (brun)'], ['ø', 'eu fermé (feu)'], ['œ', 'eu ouvert (peur)'], ['ɥ', 'u de huit'], ['ɑ', 'a de pâte'], ['ʎ', 'l mouillé'], ['θ', 'th anglais (think)'], ['ð', 'th anglais (this)'], ['ʔ', 'coup de glotte'], ['ˈ', 'accent tonique'], ['ˌ', 'accent secondaire'], ['.', 'coupure de syllabe']];
    const ARBRE = [['├── ', 'branche (au milieu)'], ['└── ', 'branche (la dernière)'], ['│   ', 'suite de la branche'], ['├', 'embranchement'], ['└', 'coin (dernière branche)'], ['│', 'trait vertical'], ['─', 'trait horizontal'], ['┬', 'T vers le bas'], ['┴', 'T vers le haut'], ['┐', 'coin en haut à droite'], ['┌', 'coin en haut à gauche'], ['┘', 'coin en bas à droite'], ['┼', 'croix de traits'], ['╭', 'coin arrondi en haut'], ['╰', 'coin arrondi en bas'], ['╮', 'coin arrondi à droite'], ['╯', 'coin arrondi en bas à droite'], ['━', 'trait épais'], ['┃', 'trait vertical épais'], ['═', 'trait double'], ['║', 'trait vertical double']];
    /** 🗣 Langues de France et d'Europe : les lettres propres de chaque langue (heritage-alphabets-data.js), et quelques digrammes */
    const LANG_MORE = {br: ["c'h", "C'h", 'ch'], ca: ['l·l', 'L·L'], oc: ['l·l'], co: ['chj', 'Chj', 'ghj', 'Ghj', 'à', 'è', 'ì', 'ò', 'ù', 'À', 'È', 'Ì', 'Ò', 'Ù'], de: ['ẞ']};
    const langs = () => {
        const l = (alpha().languages || []).filter(x => x.script === 'latin' && x.id !== 'en' && x.id !== 'la' && (x.special || []).length).map(x => ({id: x.id, name: x.name, chars: uniq([...(LANG_MORE[x.id] || []), ...(x.special || []).flatMap(c => (/^\p{Ll}$/u.test(c) && c.toLocaleUpperCase() !== c && len(c.toLocaleUpperCase()) === 1 ? [c, c.toLocaleUpperCase()] : [c]))])}));
        if (!l.some(x => x.id === 'co')) l.splice(Math.min(4, l.length), 0, {id: 'co', name: SENS('Corse', 'corsican'), chars: LANG_MORE.co});
        if (!l.length) l.push({id: 'br', name: 'Breton', chars: ["c'h", "C'h", 'ñ', 'Ñ', 'ù', 'Ù', 'ê', 'Ê', 'ü', 'Ü']});
        return l;
    };
    const range = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(String.fromCodePoint(i)); return o; };
    const scripts = () => {
        const D = (alpha().languages || []), of = id => D.find(x => x.id === id);
        const he = of('he'), ar = of('ar');
        return [
            {id: 'he', name: 'Hébreu', chars: uniq([...(he?.alphabet || sp('א ב ג ד ה ו ז ח ט י כ ל מ נ ס ע פ צ ק ר ש ת')), ...(he?.special || sp('ך ם ן ף ץ ׳ ״'))])},
            {id: 'ar', name: 'Arabe', chars: uniq([...(ar?.alphabet || sp('ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي')), ...(ar?.special || sp('ء ة ى أ إ آ ؤ ئ'))])},
            {id: 'hy', name: 'Arménien', chars: [...range(0x0531, 0x0556), ...range(0x0561, 0x0586)]},
            {id: 'ka', name: 'Géorgien', chars: range(0x10D0, 0x10F0)},
        ];
    };

    /* ═════════ le nom des signes (au survol, pour la recherche) ═════════ */
    const NAMES = {
        '«': 'guillemet ouvrant', '»': 'guillemet fermant', '‹': 'guillemet simple ouvrant', '›': 'guillemet simple fermant', '“': 'guillemet anglais ouvrant', '”': 'guillemet anglais fermant', '‘': 'apostrophe ouvrante', '’': 'apostrophe typographique', '„': 'guillemet allemand bas', '‚': 'guillemet simple bas',
        '—': 'tiret long (cadratin)', '–': 'tiret moyen (demi-cadratin)', '‑': 'trait d’union insécable', '…': 'points de suspension', '·': 'point médian', '•': SENS('puce', 'bullet'), '‧': 'point de césure', '′': 'prime (minute, pied)', '″': 'double prime (seconde, pouce)', '‰': 'pour mille', '№': 'numéro', '§': 'paragraphe (article)', '¶': 'pied-de-mouche (alinéa)',
        '†': 'décédé', '‡': 'double croix (renvoi)', '°': 'né', 'ª': 'a en exposant (ordinal)', 'º': 'o en exposant (ordinal)', '¹': 'un en exposant', '²': 'deux en exposant', '³': 'trois en exposant', '¿': 'point d’interrogation renversé', '¡': 'point d’exclamation renversé', '&': 'et commercial (esperluette)',
        '⚭': 'marié', '∞': 'marié (autre signe)', '⚮': 'divorcé', '⚯': 'union libre (séparés)', '✝': 'décédé (croix)', '✞': 'décédé (croix ombrée)', '⚰': 'inhumé', '⚱': 'incinéré (urne)', '♂': 'homme', '♀': 'femme', '⚥': 'sexe inconnu', '~': 'vers', '≈': 'environ', '?': 'incertain',
        '⁂': 'astérisme (séparation)', '⚔': 'mort au combat', '✠': 'croix de Malte (décoration)', '⚜': 'fleur de lys (noblesse)', '⌂': 'domicile', '✉': 'courrier', '⚓': 'marin', '⚒': 'mineur, ouvrier', '✿': 'fleur', '❀': 'fleur (contour)', '☙': 'fleuron (gauche)', '❧': 'fleuron', '❦': 'feuille fleuronnée',
        'ſ': 's long', 'ꝑ': 'p barré (par)', 'ꝓ': 'p à crosse (pro)', 'ꝗ': 'q barré (quod)', 'ꝯ': 'con (abréviation)', 'ꝰ': 'us (abréviation)', '⁊': 'et (note tironienne)', 'ꞇ': 't insulaire', 'ȝ': 'yogh', 'þ': 'thorn', 'Þ': 'thorn (majuscule)', 'ð': 'eth', 'Ð': 'eth (majuscule)',
        'æ': 'a e liés (ex æquo)', 'Æ': 'A E liés', 'œ': 'o e liés (sœur, cœur)', 'Œ': 'O E liés (Œuvre)', 'ꝛ': 'r rond', 'ꝫ': 'et (abréviation)', 'ꝭ': 'is (abréviation)', 'ꝸ': 'um (abréviation)', 'ß': 'eszett (ss allemand)',
        'ﬀ': 'ligature ff', 'ﬁ': 'ligature fi', 'ﬂ': 'ligature fl', 'ﬃ': 'ligature ffi', 'ﬄ': 'ligature ffl', 'ﬅ': 'ligature st longue', 'ﬆ': 'ligature st',
        '€': 'euro', '£': 'livre sterling', '$': 'dollar', '¢': SENS('cent', 'cent'), '¥': 'yen', '₣': 'franc', '₤': 'livre (monnaie)', '₶': 'livre tournois', '₺': 'livre turque', '₹': 'roupie', '₽': 'rouble',
        '½': 'un demi', '⅓': 'un tiers', '⅔': 'deux tiers', '¼': 'un quart', '¾': 'trois quarts', '⅛': 'un huitième', '⅜': 'trois huitièmes', '⅝': 'cinq huitièmes', '⅞': 'sept huitièmes',
        '©': 'copyright', '®': 'marque déposée', '™': 'marque (trade mark)', '℗': 'droits d’un enregistrement', '℠': 'marque de service', '✓': 'coche', '✔': 'coche épaisse', '✗': 'croix (non)', '✘': 'croix épaisse', '★': 'étoile pleine', '☆': 'étoile vide', '✦': 'étoile à quatre branches',
        '◆': 'losange plein', '◇': 'losange vide', '■': 'carré plein', '□': 'carré vide', '▲': 'triangle plein', '△': 'triangle vide', '●': 'rond plein', '○': 'rond vide', '◉': 'rond pointé', '♠': 'pique', '♣': 'trèfle', '♥': 'cœur', '♦': 'carreau', '♪': 'note de musique', '♫': 'notes de musique',
        '☀': 'soleil', '☁': 'nuage', '☂': 'parapluie', '☎': 'téléphone', '✂': 'ciseaux', '✎': 'crayon', '✍': 'main qui écrit', '⌘': 'touche Commande', '⌥': 'touche Option', '⇧': 'touche Maj', '⏎': 'touche Entrée', '⚑': 'drapeau', '⚐': 'drapeau vide', '☐': 'case vide', '☑': 'case cochée', '☒': 'case barrée',
        '←': 'flèche gauche', '↑': 'flèche haut', '→': 'flèche droite', '↓': 'flèche bas', '↔': 'flèche double', '↕': 'flèche haut et bas', '⇐': 'flèche double gauche', '⇒': 'flèche double droite (donc)', '⇔': 'équivalent', '➔': 'flèche épaisse', '↩': 'retour', '↪': 'renvoi', '↺': 'tourner à gauche', '↻': 'tourner à droite',
        '±': 'plus ou moins', '×': 'multiplié par', '÷': 'divisé par', '−': 'moins', '≠': 'différent de', '≤': 'inférieur ou égal', '≥': 'supérieur ou égal', '≡': 'identique', '√': 'racine carrée', '∑': 'somme', '∏': 'produit', '∫': 'intégrale', '∂': 'dérivée partielle', '∆': 'delta (différence)', '∈': 'appartient à', '∉': 'n’appartient pas à',
        '∩': 'intersection', '∪': 'union', '⊂': 'inclus dans', '∀': 'pour tout', '∃': 'il existe', '∅': 'ensemble vide', '¬': 'non', '∧': 'et (logique)', '∨': 'ou (logique)', '∴': 'donc', '∵': 'parce que', 'µ': 'micro', 'π': 'pi', 'Ω': 'oméga (ohm)',
        'Ⅰ': 'un en chiffre romain', 'Ⅱ': 'deux en chiffres romains', 'Ⅲ': 'trois en chiffres romains', 'Ⅳ': 'quatre en chiffres romains', 'Ⅴ': 'cinq en chiffre romain', 'Ⅹ': 'dix en chiffre romain', 'Ⅼ': 'cinquante en chiffre romain', 'Ⅽ': 'cent en chiffre romain', 'Ⅾ': 'cinq cents en chiffre romain', 'Ⅿ': 'mille en chiffre romain',
    };
    [SPACES, ACTE, POIDS, API, ARBRE, EXPO_WORDS].forEach(l => l.forEach(([c, n]) => { if (!NAMES[c]) NAMES[c] = n; }));
    NAMES['ʒ'] = 'drachme (gros) · j (jour)';
    /** le nom d'un signe dans la langue de l'app ('' s'il n'en a pas) */
    const name = c => { c = String(c ?? ''); if (NAMES[c]) return T(NAMES[c]); if (SUP_OF[c]) return T('{c} en exposant', {c: SUP_OF[c]}); return ''; };
    const code = c => (len(c) === 1 ? 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') : '');
    const label = c => { const n = name(c), u = code(c); return n ? (u ? `${n} · ${u}` : n) : (u || c); };

    /* ═════════ les réglages (une clé « genealogie-glyphes ») ═════════ */
    const okItem = s => typeof s === 'string' && len(s) >= 1 && len(s) <= ITEM_LEN && !/[\p{Cc}<>]/u.test(s) && !/javascript:|data:|on\w+\s*=/i.test(s);
    const cleanMine = m => (m && typeof m === 'object' && typeof m.name === 'string' && Array.isArray(m.items) ? {id: /^[a-z0-9]{1,16}$/.test(m.id) ? m.id : Math.random().toString(36).slice(2, 10), name: m.name.replace(/[\p{Cc}<>\u202A-\u202E\u2066-\u2069]/gu, '').slice(0, NAME_LEN) || T('Ma famille'), items: uniq(m.items.filter(okItem)).slice(0, ITEMS_MAX)} : null);
    const clean = o => {
        o = o && typeof o === 'object' ? o : {};
        const arr = (v, n) => (Array.isArray(v) ? uniq(v.filter(okItem)).slice(0, n) : []);
        return {mode: o.mode === 'complet' ? 'complet' : 'simple', rec: arr(o.rec, REC_MAX), fav: arr(o.fav, FAV_MAX), mine: (Array.isArray(o.mine) ? o.mine : []).map(cleanMine).filter(Boolean).slice(0, MINE_MAX),
            hidden: arr(o.hidden, 80), add: arr(o.add, 80), unicode: !!o.unicode, lang: typeof o.lang === 'string' ? o.lang.slice(0, 8) : 'br', alpha: typeof o.alpha === 'string' ? o.alpha.slice(0, 8) : 'he', fam: typeof o.fam === 'string' ? o.fam.slice(0, 40) : 'acte'};
    };
    let mem = null; // en consultation : le temps de la page seulement
    const prefs = () => { if (mem) return clean(mem); try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { return clean({}); } };
    const save = p => { p = clean(p); if (ro()) { mem = p; } else { mem = null; try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) { mem = p; } } window.dispatchEvent(new CustomEvent('lcnda-glyphes')); return p; };
    const patch = o => save({...prefs(), ...o});
    const mode = () => prefs().mode;
    const setMode = m => patch({mode: m === 'complet' ? 'complet' : 'simple'});
    const remember = c => { if (!okItem(c)) return; const p = prefs(); p.rec = [c, ...p.rec.filter(x => x !== c)].slice(0, REC_MAX); if (ro()) { mem = clean(p); return; } save(p); };

    /* ═════════ toutes les familles (mode complet) ═════════ */
    const GROUPS = [['mine', '✏️ Mes familles'], ['fr', 'Écrire en français'], ['genea', 'Généalogie et vieux papiers'], ['lang', 'Langues et alphabets'], ['signs', 'Chiffres, signes, dessins'], ['curious', 'Pour les curieux']];
    const W = legacyWp, S = k => (STUDIO.find(x => x[0] === k)?.[2] || '').split(' ').filter(Boolean), Wk = k => W().find(x => x[0] === k)?.[2] || [];
    const ARROW = new Set(S('arrows'));
    const FAMILIES = [
        {key: 'fr', group: 'fr', label: 'Typographie française', chars: () => uniq([...Wk('fr'), ...S('fr')])},
        {key: 'espaces', group: 'fr', label: '␣ Espaces spéciales', isNew: true, chars: () => SPACES.map(x => x[0])},
        {key: 'expo', group: 'fr', label: 'ᵃ Lettres en exposant', isNew: true, chars: () => [...EXPO_WORDS.map(x => x[0]), ...Object.values(SUP)]},
        {key: 'genea', group: 'genea', label: 'Généalogie', chars: () => uniq([...Wk('genea'), ...S('genea')])},
        {key: 'acte', group: 'genea', label: '✍️ Transcrire un acte', isNew: true, chars: () => ACTE.map(x => x[0])},
        {key: 'old', group: 'genea', label: 'Lettres et abréviations anciennes', chars: () => Wk('old')},
        {key: 'lig', group: 'genea', label: 'Ligatures et formes', chars: () => S('lig')},
        {key: 'poids', group: 'genea', label: '⚖️ Poids, mesures et monnaies d’autrefois', isNew: true, chars: () => POIDS.map(x => x[0])},
        {key: 'acc', group: 'lang', label: 'Lettres accentuées', chars: () => uniq([...Wk('acc'), ...S('accents')])},
        {key: 'langues', group: 'lang', label: '🗣 Langues de France et d’Europe', isNew: true, sub: 'lang', subs: langs},
        {key: 'greek', group: 'lang', label: 'Grec', chars: () => uniq([...Wk('greek'), ...S('greek')])},
        {key: 'cyr', group: 'lang', label: 'Cyrillique', chars: () => Wk('cyr')},
        {key: 'alpha', group: 'lang', label: '🔤 Hébreu · Arabe · Arménien · Géorgien', isNew: true, sub: 'alpha', subs: scripts},
        {key: 'api', group: 'lang', label: '🗨 Prononciation', isNew: true, chars: () => API.map(x => x[0])},
        {key: 'money', group: 'signs', label: 'Monnaies et chiffres', chars: () => uniq([...Wk('money'), ...S('money')])},
        {key: 'math', group: 'signs', label: 'Mathématiques', chars: () => uniq([...Wk('math'), ...S('math')])},
        {key: 'sym', group: 'signs', label: 'Symboles', chars: () => uniq([...S('sym'), ...Wk('sym').filter(c => !ARROW.has(c))])},
        {key: 'arrows', group: 'signs', label: 'Flèches', chars: () => uniq([...S('arrows'), ...Wk('sym').filter(c => ARROW.has(c))])},
        {key: 'arbre', group: 'signs', label: '🌳 Arbre en texte', isNew: true, chars: () => ARBRE.map(x => x[0])},
    ];
    const subOf = (f, p = prefs()) => { const l = f.subs(), want = p[f.sub]; return l.find(x => x.id === want) || l[0]; };
    const charsOf = (key, p = prefs()) => {
        if (key.startsWith('u:')) return unicodeRange(key);
        if (key.startsWith('p:')) return p.mine.find(m => 'p:' + m.id === key)?.items || [];
        const f = FAMILIES.find(x => x.key === key); if (!f) return [];
        return f.subs ? subOf(f, p).chars : f.chars();
    };
    const famLabel = (key, p = prefs()) => { if (key.startsWith('p:')) return '📁 ' + (p.mine.find(m => 'p:' + m.id === key)?.name || ''); const u = UNICODE.find(x => x[0] === key); if (u) return T(u[1]); const f = FAMILIES.find(x => x.key === key); return f ? T(f.label) : key; };
    /** les familles du mode complet : [{key, group, label}] (cochées seulement, sauf all) */
    const families = ({all = false} = {}) => {
        const p = prefs(), hid = new Set(all ? [] : p.hidden);
        const out = [...p.mine.map(m => ({key: 'p:' + m.id, group: 'mine', label: '📁 ' + m.name, mine: true})), ...FAMILIES.map(f => ({key: f.key, group: f.group, label: T(f.label), isNew: !!f.isNew}))];
        if (p.unicode || all) out.push(...UNICODE.map(([k, l]) => ({key: k, group: 'curious', label: T(l)})));
        return out.filter(f => !hid.has(f.key));
    };
    /** la liste d'un endroit en mode simple : celle d'avant, plus les familles ajoutées dans ⚙️ Réglages avancés */
    const sets = place => { const p = prefs(), base = legacy(place), have = new Set(base.map(x => x[0]));
        return [...base, ...p.add.filter(k => !have.has(k) && (k.startsWith('p:') ? p.mine.some(m => 'p:' + m.id === k) : FAMILIES.some(f => f.key === k))).map(k => [k, famLabel(k, p), charsOf(k, p)])]; };
    /** 🔎 chercher par le nom : les signes de toutes les familles (et de mes familles) dont le nom ou le texte contient la recherche */
    const search = (q, {limit = 80} = {}) => {
        q = String(q || '').trim(); if (!q) return [];
        const m = q.match(/^(?:u\+|0x)([0-9a-f]{2,6})$/i); if (m) { const cp = parseInt(m[1], 16); return cp <= 0x10FFFF ? [String.fromCodePoint(cp)] : []; }
        const f = fold(q), p = prefs(), pool = uniq([...p.mine.flatMap(x => x.items), ...FAMILIES.flatMap(x => (x.subs ? x.subs().flatMap(s => s.chars) : x.chars())), ...Object.keys(NAMES), ...Object.values(SUP)]);
        const hit = [], loose = [];
        for (const c of pool) {
            const n = fold(name(c)), nf = fold(NAMES[c] || (SUP_OF[c] ? SUP_OF[c] + ' en exposant' : ''));
            if (c === q || (len(q) > 1 && fold(c) === f)) hit.unshift(c);
            else if (n && (n === f || n.startsWith(f) || nf.startsWith(f) || n.split(/[\s(),·]+/).some(w => w && w.startsWith(f)))) hit.push(c);
            else if ((n && n.includes(f)) || (nf && nf.includes(f)) || (len(c) > 1 && fold(c).includes(f))) loose.push(c);
        }
        return uniq([...hit, ...loose]).slice(0, limit);
    };

    /* ═════════ un bouton de signe : les espaces portent leur nom (avant, elles étaient invisibles) ═════════ */
    const keyHtml = (c, {fav = false, attr = 'data-gl'} = {}) => {
        const blank = isBlank(c), wide = !blank && len(c) > 2, l = label(c);
        const show = blank ? `<small>${esc(T(SPACE_SHORT[c] || name(c) || code(c)))}</small>` : esc(c);
        return `<button type="button" class="lc-gl-k${wide ? ' is-w' : ''}${blank ? ' is-sp' : ''}${fav ? ' is-fav' : ''}" ${attr}="${esc(c)}" title="${esc(l)}" aria-label="${esc(l)}">${show}</button>`;
    };
    const keys = (list, o) => `<div class="lc-gl-keys">${list.map(c => keyHtml(c, o)).join('')}</div>`;

    /* ═════════ partage : un fichier .lcnda-glyphes (JSON) ou un code « LCNDA-GLYPHES-1:… » ═════════ */
    const b64e = s => btoa(unescape(encodeURIComponent(s)));
    const b64d = s => decodeURIComponent(escape(atob(s)));
    const payload = m => ({lcnda: 'glyphes', v: 1, name: m.name, items: m.items});
    const codeOf = m => CODE + b64e(JSON.stringify(payload(m)));
    /** lire un fichier ou un code reçu → {name, items}, ou une erreur claire. Strict : rien d'autre que ces champs, du texte court, jamais de balise. */
    const parseShared = text => {
        text = String(text ?? '').trim(); if (!text) throw new Error(T('Rien à importer.'));
        if (text.length > IMPORT_MAX) throw new Error(T('Trop long pour une famille de signes.'));
        if (text.startsWith(CODE)) { try { text = b64d(text.slice(CODE.length).replace(/\s+/g, '')); } catch (_) { throw new Error(T('Ce code n’est pas une famille de signes LCNDA.')); } }
        let o; try { o = JSON.parse(text); } catch (_) { throw new Error(T('Ce code n’est pas une famille de signes LCNDA.')); }
        if (!o || typeof o !== 'object' || Array.isArray(o) || o.lcnda !== 'glyphes' || o.v !== 1) throw new Error(T('Ce code n’est pas une famille de signes LCNDA.'));
        if (Object.keys(o).some(k => !['lcnda', 'v', 'name', 'items'].includes(k))) throw new Error(T('Refusé : ce fichier contient autre chose que des signes.'));
        if (typeof o.name !== 'string' || !o.name.trim() || len(o.name) > NAME_LEN || /[\p{Cc}<>\u202A-\u202E\u2066-\u2069]/u.test(o.name)) throw new Error(T('Refusé : le nom de la famille n’est pas un texte simple.'));
        if (!Array.isArray(o.items) || !o.items.length || o.items.length > ITEMS_MAX || !o.items.every(okItem)) throw new Error(T('Refusé : ce fichier contient autre chose que des signes.'));
        return {name: o.name.trim(), items: uniq(o.items)};
    };
    const download = (text, file) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
    const copyText = async (text, msg) => { try { await navigator.clipboard.writeText(text); } catch (_) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (__) {} t.remove(); } toast(msg || T('Copié.')); };
    const fileName = n => (String(n).normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'famille') + '.lcnda-glyphes';
    const addMine = got => { const before = prefs(); const id = Math.random().toString(36).slice(2, 10); save({...before, mine: [...before.mine, {id, name: got.name, items: got.items}].slice(0, MINE_MAX)}); return {id, before}; };

    /* ═════════ le panneau complet (récents, favoris, recherche, familles, mes familles, réglages) ═════════ */
    const DESC = {
        simple: ['✓ le carré d’aujourd’hui, une liste et des boutons, rien d’autre', '✗ pas de récents, favoris ni recherche'],
        complet: ['✓ récents, favoris, recherche par nom, toutes les familles, tes familles à toi', '✗ un peu plus chargé'],
    };
    const pc = ([p, c]) => `<span class="lc-gl-p">${esc(T(p))}</span> · <span class="lc-gl-c">${esc(T(c))}</span>`;
    const optionsHtml = (list, cur) => GROUPS.map(([g, gl]) => { const fs = list.filter(f => f.group === g); return fs.length ? `<optgroup label="${esc(T(gl))}">${fs.map(f => `<option value="${esc(f.key)}" ${f.key === cur ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</optgroup>` : ''; }).join('');

    /** ⚙️ Présentation : Simple (comme avant) / Complet, et ⚙️ Réglages avancés. done() : revenir à l'endroit. */
    function settings(host, {done = null} = {}) {
        const paint = () => {
            const p = prefs(), simple = p.mode === 'simple', UI = window.LCNDA_UI;
            const seg = [['simple', 'Simple (comme avant)'], ['complet', 'Complet']];
            const segHtml = UI?.segmented ? UI.segmented({label: T('Présentation'), items: seg.map(([k, l]) => ({on: p.mode === k, attrs: `data-gl-mode="${k}"`, html: esc(T(l))}))})
                : `<span class="segmented" role="group">${seg.map(([k, l]) => `<button type="button" data-gl-mode="${k}" class="${p.mode === k ? 'is-active' : ''}" aria-pressed="${p.mode === k}">${esc(T(l))}</button>`).join('')}</span>`;
            const all = families({all: true});
            const boxes = simple
                ? all.filter(f => (f.isNew || f.mine)).map(f => `<label class="lc-gl-chk"><input type="checkbox" data-gl-add="${esc(f.key)}" ${p.add.includes(f.key) ? 'checked' : ''}> ${esc(f.label)}</label>`).join('')
                : all.filter(f => f.group !== 'curious').map(f => `<label class="lc-gl-chk"><input type="checkbox" data-gl-show="${esc(f.key)}" ${p.hidden.includes(f.key) ? '' : 'checked'}> ${esc(f.label)}</label>`).join('');
            host.innerHTML = `<div class="lc-gl lc-gl-set" data-gl-view="settings">
                <div class="lc-gl-row"><button type="button" class="button small secondary" data-gl-back>${esc(T('← Retour'))}</button><b>${esc(T('Ω Présentation des caractères spéciaux'))}</b></div>
                ${segHtml}
                <p class="lc-gl-pc"><b>${esc(T('Simple (comme avant)'))}</b> : ${pc(DESC.simple)}</p>
                <p class="lc-gl-pc"><b>${esc(T('Complet'))}</b> : ${pc(DESC.complet)}</p>
                <p class="lc-gl-note">${esc(T('Le réglage vaut pour le carré du haut, la palette Ω du Studio et le traitement de texte. Il suit la sauvegarde.'))}</p>
                <details class="lc-gl-adv" data-gl-adv><summary>${esc(T('⚙️ Réglages avancés'))}</summary>
                    <div class="lc-gl-lab">${esc(simple ? T('Familles à ajouter à la liste d’avant') : T('Familles à montrer'))}</div>
                    <div class="lc-gl-chks">${boxes || `<p class="lc-gl-note">—</p>`}</div>
                    ${simple ? '' : `<label class="lc-gl-chk"><input type="checkbox" data-gl-uni ${p.unicode ? 'checked' : ''}> ${esc(T('Montrer les tableaux Unicode (pour les curieux)'))}</label>`}
                    <div class="lc-gl-row"><button type="button" class="button small secondary" data-gl-clear ${p.rec.length ? '' : 'disabled'}>${esc(T('🗑 Vider les récents'))}</button></div>
                </details>
                ${ro() ? `<p class="lc-gl-note">${esc(RO_MSG())} ${esc(T('Le choix vaut jusqu’à la fermeture de la page.'))}</p>` : ''}</div>`;
        };
        paint();
        const adv = () => host.querySelector('[data-gl-adv]')?.open;
        host.onclick = e => {
            if (e.target.closest('[data-gl-back]')) { host.onclick = host.onchange = null; return done ? done() : mount(host, {}); }
            const m = e.target.closest('[data-gl-mode]'); if (m) { const before = mode(); if (before === m.dataset.glMode) return; const open = adv(); setMode(m.dataset.glMode); paint(); if (open) host.querySelector('[data-gl-adv]').open = true; return; }
            if (e.target.closest('[data-gl-clear]')) { const before = prefs().rec; patch({rec: []}); paint(); host.querySelector('[data-gl-adv]').open = true; undo(T('Récents vidés'), () => patch({rec: before})); }
        };
        host.onchange = e => {
            const t = e.target, p = prefs();
            if (t.matches('[data-gl-add]')) { const k = t.dataset.glAdd; patch({add: t.checked ? uniq([...p.add, k]) : p.add.filter(x => x !== k)}); }
            else if (t.matches('[data-gl-show]')) { const k = t.dataset.glShow; patch({hidden: t.checked ? p.hidden.filter(x => x !== k) : uniq([...p.hidden, k])}); }
            else if (t.matches('[data-gl-uni]')) patch({unicode: t.checked});
        };
        host.querySelector('[data-gl-mode].is-active, [data-gl-back]')?.focus?.({preventScroll: true});
    }

    /** le panneau complet. o : {place ('carre' | 'wp' | 'studio'), insert(c), note, font, skip (Set de signes à ne pas montrer), onChange()} */
    function mount(host, o = {}) {
        const opts = {place: 'carre', insert: c => copyText(c, T('« {c} » copié.', {c})), note: '', font: '', skip: null, onChange: null, ...o};
        let q = '', menuFor = '', press = 0, pressed = false;
        const ok = c => !(opts.skip && opts.skip.has(c));
        const curFam = () => { const p = prefs(), list = families(); return list.some(f => f.key === p.fam) ? p.fam : (list.find(f => f.key === 'acte') || list[0])?.key || 'fr'; };
        const body = () => {
            const p = prefs(), fav = new Set(p.fav);
            if (q) { const r = search(q).filter(ok); return `<div class="lc-gl-lab">${esc(T('🔎 Résultats'))}</div>${r.length ? keys(r.slice(0, 60), {}) : `<p class="lc-gl-note">${esc(T('Rien trouvé. Essaie un autre mot (« marié », « tiret », « livre »…) ou le signe lui-même.'))}</p>`}`; }
            const fam = curFam(), f = FAMILIES.find(x => x.key === fam);
            const sub = f?.subs ? `<div class="lc-gl-subs">${(window.LCNDA_UI?.segmented ? window.LCNDA_UI.segmented({label: T(f.label), items: f.subs().map(s => ({on: s.id === subOf(f, p).id, attrs: `data-gl-sub="${esc(s.id)}"`, html: esc(T(s.name))}))}) : '')}</div>` : '';
            const rec = p.rec.filter(ok), favs = p.fav.filter(ok), list = charsOf(fam, p).filter(ok);
            return `${rec.length ? `<div class="lc-gl-lab">${esc(T('🕘 Récents'))}</div>${keys(rec, {})}` : ''}
                ${favs.length ? `<div class="lc-gl-lab">${esc(T('⭐ Favoris'))}</div>${keys(favs, {fav: true})}` : ''}
                <div class="lc-gl-lab">${esc(famLabel(fam, p))}</div>${sub}
                ${list.length ? `<div class="lc-gl-keys">${list.map(c => keyHtml(c, {fav: fav.has(c)})).join('')}</div>` : `<p class="lc-gl-note">${esc(T('Cette famille est vide.'))}</p>`}`;
        };
        const paint = () => {
            const fam = curFam();
            host.innerHTML = `<div class="lc-gl" data-gl-view="full" data-place="${esc(opts.place)}">
                <select class="lc-gl-fam" data-gl-fam aria-label="${esc(T('Famille de signes'))}">${optionsHtml(families(), fam)}</select>
                <input type="search" class="lc-gl-q" data-gl-q placeholder="${esc(T('Chercher un signe : « marié », « tiret long »…'))}" aria-label="${esc(T('Chercher un signe par son nom'))}" value="${esc(q)}" maxlength="40">
                <div class="lc-gl-menu" data-gl-menu hidden></div>
                <div class="lc-gl-body" data-gl-body>${body()}</div>
                <p class="lc-gl-note">${esc(opts.note || T('Clic : tapé dans la case où était le curseur, sinon copié.'))} ${esc(T('Clic droit (ou appui long) : ⭐ favori. Le nom de chaque signe au survol.'))}</p>
                <div class="lc-gl-row"><button type="button" class="button small secondary" data-gl-mine>${esc(T('✏️ Mes familles'))}</button><button type="button" class="button small secondary" data-gl-cfg>${esc(T('⚙️ Présentation'))}</button></div></div>`;
            if (opts.font) host.querySelectorAll('.lc-gl-body').forEach(b => { b.style.fontFamily = opts.font; });
        };
        const repaintBody = () => { const b = host.querySelector('[data-gl-body]'); if (b) b.innerHTML = body(); if (opts.font && b) b.style.fontFamily = opts.font; };
        const menu = c => {
            const m = host.querySelector('[data-gl-menu]'); if (!m) return; menuFor = c; const p = prefs(), isFav = p.fav.includes(c);
            m.innerHTML = `<span class="lc-gl-mk">${isBlank(c) ? '␣' : esc(c)}</span><span class="lc-gl-mn">${esc(label(c))}</span>
                <button type="button" class="button small secondary" data-gl-fav>${esc(isFav ? T('☆ Retirer des favoris') : T('⭐ Mettre en favori'))}</button>
                ${isFav ? `<button type="button" class="button small secondary" data-gl-mv="-1" title="${esc(T('Plus tôt dans les favoris'))}" aria-label="${esc(T('Plus tôt dans les favoris'))}">←</button><button type="button" class="button small secondary" data-gl-mv="1" title="${esc(T('Plus tard dans les favoris'))}" aria-label="${esc(T('Plus tard dans les favoris'))}">→</button>` : ''}
                <button type="button" class="button small secondary" data-gl-copy>${esc(T('⧉ Copier'))}</button>
                <button type="button" class="button small secondary" data-gl-mx aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button>`;
            m.hidden = false;
        };
        const closeMenu = () => { const m = host.querySelector('[data-gl-menu]'); if (m) { m.hidden = true; m.innerHTML = ''; } menuFor = ''; };
        const pick = c => { remember(c); opts.insert(c); const r = host.querySelector('[data-gl-body]'); if (r && !q) { const y = r.scrollTop; repaintBody(); r.scrollTop = y; } };
        paint();
        host.onclick = e => {
            if (pressed) { pressed = false; e.preventDefault(); return; }
            const k = e.target.closest('[data-gl]'); if (k) { pick(k.dataset.gl); return; }
            if (e.target.closest('[data-gl-cfg]')) return settings(host, {done: () => (opts.onChange ? opts.onChange() : (mode() === 'complet' ? mount(host, opts) : (host.innerHTML = '')))});
            if (e.target.closest('[data-gl-mine]')) return mineView(host, {done: () => mount(host, opts)});
            const s = e.target.closest('[data-gl-sub]'); if (s) { const f = FAMILIES.find(x => x.key === curFam()); if (f?.sub) { patch({[f.sub]: s.dataset.glSub}); repaintBody(); } return; }
            if (e.target.closest('[data-gl-mx]')) return closeMenu();
            if (e.target.closest('[data-gl-copy]')) { copyText(menuFor, T('« {c} » copié.', {c: menuFor})); return closeMenu(); }
            if (e.target.closest('[data-gl-fav]')) {
                if (ro()) { toast(RO_MSG()); return closeMenu(); }
                const p = prefs(), c = menuFor, isFav = p.fav.includes(c), before = p.fav;
                patch({fav: isFav ? p.fav.filter(x => x !== c) : [...p.fav, c]}); repaintBody(); closeMenu();
                if (isFav) undo(T('« {c} » retiré des favoris', {c}), () => { patch({fav: before}); if (host.isConnected) repaintBody(); }); else toast(T('⭐ « {c} » dans les favoris.', {c}));
                return;
            }
            const mv = e.target.closest('[data-gl-mv]'); if (mv) { if (ro()) return toast(RO_MSG()); const p = prefs(), l = [...p.fav], i = l.indexOf(menuFor), j = i + Number(mv.dataset.glMv); if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; patch({fav: l}); repaintBody(); return; }
        };
        host.oncontextmenu = e => { const k = e.target.closest('[data-gl]'); if (!k) return; e.preventDefault(); menu(k.dataset.gl); };
        host.onpointerdown = e => { const k = e.target.closest('[data-gl]'); if (!k || e.pointerType === 'mouse') return; clearTimeout(press); press = setTimeout(() => { pressed = true; menu(k.dataset.gl); }, 550); };
        host.onpointerup = host.onpointercancel = host.onpointerleave = () => clearTimeout(press);
        host.onchange = e => { if (e.target.matches('[data-gl-fam]')) { patch({fam: e.target.value}); q = ''; const i = host.querySelector('[data-gl-q]'); if (i) i.value = ''; closeMenu(); repaintBody(); } };
        host.oninput = e => { if (e.target.matches('[data-gl-q]')) { q = e.target.value.trim(); repaintBody(); } };
        return {refresh: paint};
    }

    /** ✏️ Mes familles : la liste, ＋ Nouvelle famille, modifier, ⤓ partager, 🗑 supprimer (↶ Annuler), 📥 Ajouter une famille reçue */
    function mineView(host, {done = null} = {}) {
        const back = () => { host.onclick = host.onchange = host.oninput = host.onkeydown = null; return done ? done() : (host.innerHTML = ''); };
        const head = t => `<div class="lc-gl-row"><button type="button" class="button small secondary" data-gl-back>${esc(T('← Retour'))}</button><b>${esc(t)}</b></div>`;
        let view = 'list', edit = null, shareId = '';
        const paint = () => {
            const p = prefs();
            if (view === 'edit') {
                host.innerHTML = `<div class="lc-gl lc-gl-ed" data-gl-view="edit">${head(edit.id ? T('✎ Modifier la famille') : T('✏️ Nouvelle famille'))}
                    <label class="lc-gl-field">${esc(T('Nom'))}<input type="text" data-gl-name maxlength="${NAME_LEN}" value="${esc(edit.name)}" placeholder="${esc(T('ex. Mes signes des registres de Valombre'))}"></label>
                    <div class="lc-gl-lab">${esc(T('Les signes et les mots'))}</div>
                    <div class="lc-gl-chips">${edit.items.map((c, i) => `<span class="lc-gl-chip"><b title="${esc(label(c))}">${isBlank(c) ? `<small>${esc(T(SPACE_SHORT[c] || name(c) || code(c)))}</small>` : esc(c)}</b><button type="button" data-gl-emv="-1" data-i="${i}" aria-label="${esc(T('Plus tôt'))}" title="${esc(T('Plus tôt'))}" ${i ? '' : 'disabled'}>←</button><button type="button" data-gl-emv="1" data-i="${i}" aria-label="${esc(T('Plus tard'))}" title="${esc(T('Plus tard'))}" ${i < edit.items.length - 1 ? '' : 'disabled'}>→</button><button type="button" data-gl-erm data-i="${i}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}">✕</button></span>`).join('') || `<p class="lc-gl-note">${esc(T('Encore vide : ajoute un signe ou un petit mot.'))}</p>`}</div>
                    <div class="lc-gl-row lc-gl-addrow"><input type="text" data-gl-new maxlength="${ITEM_LEN}" placeholder="${esc(T('Un signe, un petit mot (« feu », « [rature] »), ou un nom à chercher'))}" aria-label="${esc(T('Ajouter un signe ou un mot'))}"><button type="button" class="button small secondary" data-gl-addok>${esc(T('＋ Ajouter'))}</button></div>
                    <div data-gl-sugg></div>
                    <div class="lc-gl-row"><button type="button" class="button small" data-gl-save>${esc(T('Enregistrer'))}</button></div></div>`;
                host.querySelector('[data-gl-name]')?.focus({preventScroll: true});
                return;
            }
            if (view === 'share') {
                const m = p.mine.find(x => x.id === shareId); if (!m) { view = 'list'; return paint(); }
                host.innerHTML = `<div class="lc-gl lc-gl-ed" data-gl-view="share">${head(T('⤓ Partager « {n} »', {n: m.name}))}
                    <p class="lc-gl-note">${esc(T('Un petit fichier à envoyer, ou ce code à copier. Seulement les signes : aucune donnée de l’arbre.'))}</p>
                    <textarea readonly rows="4" class="lc-gl-code" data-gl-code>${esc(codeOf(m))}</textarea>
                    <div class="lc-gl-row"><button type="button" class="button small" data-gl-file>${esc(T('⤓ Fichier .lcnda-glyphes'))}</button><button type="button" class="button small secondary" data-gl-ccopy>${esc(T('⧉ Copier le code'))}</button></div></div>`;
                return;
            }
            if (view === 'import') {
                host.innerHTML = `<div class="lc-gl lc-gl-ed" data-gl-view="import">${head(T('📥 Ajouter une famille reçue'))}
                    <p class="lc-gl-note">${esc(T('Un fichier .lcnda-glyphes, ou un code « LCNDA-GLYPHES-1:… ». Tout est vérifié avant : seulement du texte court, jamais de page ni de script.'))}</p>
                    <label class="lc-gl-field">${esc(T('Le fichier'))}<input type="file" data-gl-ifile accept=".lcnda-glyphes,.json,.txt,application/json,text/plain"></label>
                    <textarea rows="3" class="lc-gl-code" data-gl-icode placeholder="LCNDA-GLYPHES-1:…" aria-label="${esc(T('Code de la famille'))}"></textarea>
                    <div class="lc-gl-row"><button type="button" class="button small" data-gl-iok>${esc(T('📥 Ajouter'))}</button></div></div>`;
                return;
            }
            host.innerHTML = `<div class="lc-gl lc-gl-ed" data-gl-view="mine">${head(T('✏️ Mes familles'))}
                <p class="lc-gl-note">${esc(T('Tes signes et tes petits mots à toi, en un clic : une famille par registre, par langue, par cousin… Elles apparaissent en haut du menu, partout.'))}</p>
                ${p.mine.length ? `<ul class="lc-gl-mlist">${p.mine.map(m => `<li><span><b>📁 ${esc(m.name)}</b> <small>${esc(m.items.slice(0, 8).map(c => (isBlank(c) ? '␣' : c)).join(' '))}${m.items.length > 8 ? ' …' : ''}</small></span><span class="lc-gl-mact"><button type="button" class="button small secondary" data-gl-edit="${esc(m.id)}">${esc(T('✎ Modifier'))}</button><button type="button" class="button small secondary" data-gl-share="${esc(m.id)}">${esc(T('⤓ Partager'))}</button><button type="button" class="button small secondary" data-gl-del="${esc(m.id)}">${esc(T('🗑 Supprimer'))}</button></span></li>`).join('')}</ul>` : `<p class="lc-gl-note">${esc(T('Pas encore de famille à toi.'))}</p>`}
                <div class="lc-gl-row"><button type="button" class="button small" data-gl-newfam>${esc(T('＋ Nouvelle famille'))}</button><button type="button" class="button small secondary" data-gl-imp>${esc(T('📥 Ajouter une famille reçue'))}</button></div>
                <p class="lc-gl-note">${esc(T('Un signe vraiment inventé ne peut pas se taper comme une lettre (il doit exister dans Unicode pour s’écrire partout). Pour une marque ou un paraphe à toi : une petite image, avec l’éditeur de dessin.'))}</p></div>`;
        };
        const sugg = () => { const i = host.querySelector('[data-gl-new]'), s = host.querySelector('[data-gl-sugg]'); if (!i || !s) return; const v = i.value.trim(); const r = v && len(v) > 1 ? search(v, {limit: 24}).filter(c => !edit.items.includes(c)) : []; s.innerHTML = r.length ? `<div class="lc-gl-lab">${esc(T('Trouvés par leur nom (clic : ajouter)'))}</div>${keys(r, {attr: 'data-gl-put'})}` : ''; };
        const addItem = v => { if (!okItem(v)) return toast(T('Un signe ou un petit mot de {n} lettres au plus, sans < ni >.', {n: ITEM_LEN}), 'error'); if (edit.items.length >= ITEMS_MAX) return toast(T('{n} signes au plus par famille.', {n: ITEMS_MAX}), 'error'); if (!edit.items.includes(v)) edit.items.push(v); };
        const keepName = () => { const n = host.querySelector('[data-gl-name]'); if (n && edit) edit.name = n.value; };
        const guard = () => { if (ro()) { toast(RO_MSG()); return true; } return false; };
        paint();
        host.onclick = async e => {
            const t = e.target;
            if (t.closest('[data-gl-back]')) { if (view === 'list') return back(); view = 'list'; edit = null; return paint(); }
            if (t.closest('[data-gl-newfam]')) { if (guard()) return; if (prefs().mine.length >= MINE_MAX) return toast(T('{n} familles au plus.', {n: MINE_MAX}), 'error'); edit = {id: '', name: '', items: []}; view = 'edit'; return paint(); }
            if (t.closest('[data-gl-imp]')) { if (guard()) return; view = 'import'; return paint(); }
            const ed = t.closest('[data-gl-edit]'); if (ed) { if (guard()) return; const m = prefs().mine.find(x => x.id === ed.dataset.glEdit); if (m) { edit = {id: m.id, name: m.name, items: [...m.items]}; view = 'edit'; paint(); } return; }
            const sh = t.closest('[data-gl-share]'); if (sh) { shareId = sh.dataset.glShare; view = 'share'; return paint(); }
            const del = t.closest('[data-gl-del]'); if (del) { if (guard()) return; const before = prefs(), m = before.mine.find(x => x.id === del.dataset.glDel); if (!m) return; save({...before, mine: before.mine.filter(x => x !== m), fav: before.fav, add: before.add.filter(k => k !== 'p:' + m.id)}); paint(); undo(T('Famille « {n} » supprimée', {n: m.name}), () => { save(before); if (host.isConnected && view === 'list') paint(); }); return; }
            // modifier
            const mv = t.closest('[data-gl-emv]'); if (mv) { keepName(); const i = Number(mv.dataset.i), j = i + Number(mv.dataset.glEmv); if (j >= 0 && j < edit.items.length) [edit.items[i], edit.items[j]] = [edit.items[j], edit.items[i]]; return paint(); }
            const rm = t.closest('[data-gl-erm]'); if (rm) { keepName(); edit.items.splice(Number(rm.dataset.i), 1); return paint(); }
            const put = t.closest('[data-gl-put]'); if (put) { keepName(); addItem(put.dataset.glPut); paint(); host.querySelector('[data-gl-new]')?.focus(); return; }
            if (t.closest('[data-gl-addok]')) { keepName(); const i = host.querySelector('[data-gl-new]'), v = i.value.trim() ? i.value.replace(/^\s+|\s+$/g, '') : i.value; if (!v) return; addItem(v); paint(); host.querySelector('[data-gl-new]')?.focus(); return; }
            if (t.closest('[data-gl-save]')) {
                keepName(); const nm = edit.name.replace(/[\p{Cc}<>\u202A-\u202E\u2066-\u2069]/gu, '').trim().slice(0, NAME_LEN);
                if (!nm) { toast(T('Donne un nom à la famille.'), 'error'); host.querySelector('[data-gl-name]')?.focus(); return; }
                if (!edit.items.length) return toast(T('Ajoute au moins un signe ou un mot.'), 'error');
                const before = prefs();
                if (edit.id) { save({...before, mine: before.mine.map(m => (m.id === edit.id ? {id: m.id, name: nm, items: edit.items} : m))}); undo(T('Famille « {n} » modifiée', {n: nm}), () => save(before)); }
                else { const r = addMine({name: nm, items: edit.items}); patch({fam: 'p:' + r.id, add: uniq([...prefs().add, 'p:' + r.id])}); undo(T('Famille « {n} » enregistrée', {n: nm}), () => save(r.before)); }
                view = 'list'; edit = null; return paint();
            }
            // partager
            const m = view === 'share' ? prefs().mine.find(x => x.id === shareId) : null;
            if (m && t.closest('[data-gl-file]')) { download(JSON.stringify(payload(m), null, 1), fileName(m.name)); return toast(T('Fichier prêt : envoie-le à qui tu veux.')); }
            if (m && t.closest('[data-gl-ccopy]')) return copyText(codeOf(m), T('Code copié.'));
            // importer
            if (t.closest('[data-gl-iok]')) {
                if (guard()) return;
                let got; try { got = parseShared(host.querySelector('[data-gl-icode]').value); } catch (err) { return toast(err.message, 'error'); }
                if (prefs().mine.length >= MINE_MAX) return toast(T('{n} familles au plus.', {n: MINE_MAX}), 'error');
                const r = addMine(got); patch({fam: 'p:' + r.id, add: uniq([...prefs().add, 'p:' + r.id])}); view = 'list'; paint();
                undo(T('Famille « {n} » ajoutée', {n: got.name}), () => { save(r.before); if (host.isConnected && view === 'list') paint(); });
            }
        };
        host.oninput = e => { if (e.target.matches('[data-gl-new]')) sugg(); };
        host.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('[data-gl-new]')) { e.preventDefault(); host.querySelector('[data-gl-addok]')?.click(); } };
        host.onchange = async e => {
            if (!e.target.matches('[data-gl-ifile]')) return; const f = e.target.files?.[0]; if (!f) return;
            if (f.size > IMPORT_MAX * 4) { e.target.value = ''; return toast(T('Trop long pour une famille de signes.'), 'error'); }
            const txt = await f.text(); const box = host.querySelector('[data-gl-icode]'); if (box) box.value = txt.slice(0, IMPORT_MAX + 1); host.querySelector('[data-gl-iok]')?.click();
        };
    }

    window.LCNDA_GLYPHES = {KEY, CODE, GROUPS, FAMILIES, UNICODE, NAMES, legacy, legacyWp, legacyStudio, unicodeRange, sets, families, charsOf, famLabel, search, name, label, code, keyHtml,
        short: c => (isBlank(c) ? T(SPACE_SHORT[c] || name(c) || code(c)) : c), prefs, mode, setMode, remember, parseShared, codeOf, okItem, mount, settings, mineView, readOnly: ro, _reset: () => { mem = null; }};
})();
