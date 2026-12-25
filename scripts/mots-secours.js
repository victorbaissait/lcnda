#!/usr/bin/env node
/* 🎲 Fabrique assets/data/mots-secours.json : les mots simples de « Propose-moi 5 mots » (mot de passe de secours des carnets
 * confidentiels, assets/js/heritage-carnets-secours.js). Source : les listes de mots du paquet npm « bip39 » (licence ISC), telles
 * quelles, sauf : les mots avec un accent (difficiles à taper sur un autre clavier) et les mots tristes ou durs, enlevés.
 *
 *   npm pack bip39@3.1.0 && tar -xzf bip39-3.1.0.tgz && node scripts/mots-secours.js package/src/wordlists
 */
'use strict';
const fs = require('fs'), path = require('path');
const LISTES = {fr: 'french', en: 'english', es: 'spanish', it: 'italian', pt: 'portuguese', cs: 'czech'};
const DURS = {
    fr: 'abandon abattre aboyer agresser anarchie angoisse anormal anxieux arme atroce baiser bagarre blesser blessure bombe brutal cadavre cercueil cogner combat couteau crime crier cruel danger demon deuil diable douleur effrayer ennemi enfer esclave fatal fesse fureur furieux fusil gifler grossier haine hostile humilier immonde infect insulte intrus ivresse jaloux laideur maladif massacre menace mensonge meurtre mortel mourir nocif obscur odieux orphelin otage panique pénible pilule pirate piquer poison poignard prison punir racaille ravage revolver ridicule rupture sabre saccager sanglot sanction scandale sinistre sordide souffrir squelette suicide supplice suspect tabac tension terreur terrible tombe torture toxique trahir tragique triste tueur tuer tyran urgence usure venin vengeur viande vicieux victime vilain violence violent virus vodka voleur vomir vulgaire ultime venimeux voyou zombie',
    en: 'abandon abuse accident alcohol anger army arrest assault attack bitter blame bomb bullet cage cannon casino cigar clown coffin crash crime cruel cry curse damage danger deny devil disease divorce dragon drama drip drop dumb dust enemy evil expire exile fade fatal fatigue fault fear fever fight fire fog fury ghost gun guilt hammer harsh hurt injury insane jail jealous junk knife lawsuit lonely mad naive nasty panic pistol poverty prison punch puppy quit rifle riot risk robot rude sad scare sick siege slam smoke sorry spider spit stumble suffer sword theft threat tobacco tragic trap trash trouble ugly unhappy upset vicious victim violin virus vote war weapon weird witness worry zombie',
    es: 'abuso acoso agonía alarma amargo arma asesino ataque ataúd bala basura batalla bomba botella cadena calvo cárcel cerdo cobarde corrupto crimen crisis cruel culpa delito demonio desnudo diablo droga ebrio enemigo enfermo fatal feo fiebre fuga furia golpe grito guerra herida horror hueso inútil ira ladrón llanto loco luto maldad malo matar miedo mudo muerte multa odio pánico pelea pena peor pésimo pistola pobre puñal queja quemar rabia rata robo sangre sucio sufrir susto temor tenso terror tóxico torpe trampa triste tumba veneno venganza vicio víctima viudo',
    it: 'abbaglio agonia allagato alluce andrea annegare assassino assurdo attacco barella bestemmia bomba brutale cadavere cannone carcere cattivo colpa crimine crudele delitto demonio diavolo dolore droga ferita fucile funerale furia furto guerra inferno insulto ladro lama maligno malvagio mafia morte nemico odio odioso omicidio orrendo orrore paura peccato pistola pugnale punire rabbia rapina rissa rovinato sangue sepolto sofferto spada sparo spavento tomba tortura tossico tragedia triste uccidere urlo veleno vendetta violento virus vittima',
    pt: 'abalo abuso acusar agonia agredir alucinar amargo ameaça angustia arma assalto assassino ataque atirar bala batalha bomba briga caixao castigo covarde crime cruel culpa demente demonio detento diabo doente dor droga enterro escravo facada fatal febre feio feroz fuga funeral furia fuzil golpe grito guerra ilegal infame inferno inimigo insulto ladrao luto maldade maligno matar medo morte odiar odio panico pavor pecado perigo pistola podre prisao punhal punir raiva rancor roubo ruina sangue sequestro sofrer suicida sujo tanque temor terror tiro tortura toxico tragico triste tumba vacilo veneno vicio violar vingar virus vomitar',
    cs: 'bomba bolest facka fetka hrob hrozba katastr krev lhostejno mor mrtvola muka mzda nemoc nuda otrava podvod pohreb porucha prasnice rakev smutek strach trest trosky udavit urazka valka vrah zbran zlodej zrada',
};
const src = process.argv[2]; if (!src) { console.error('Où sont les listes ? node scripts/mots-secours.js package/src/wordlists'); process.exit(1); }
const listes = {};
for (const [l, f] of Object.entries(LISTES)) {
    const durs = new Set(DURS[l].split(' '));
    listes[l] = JSON.parse(fs.readFileSync(path.join(src, f + '.json'), 'utf8')).map(m => m.normalize('NFC')).filter(m => /^[a-z]{3,9}$/.test(m) && !durs.has(m)).join(' ');
}
const out = path.join(__dirname, '..', 'assets', 'data', 'mots-secours.json');
fs.writeFileSync(out, JSON.stringify({v: 1, built: '2026-12-25', attr: 'Listes de mots du paquet « bip39 » 3.1.0 (Wei Lu, Daniel Cousens et les contributeurs), sans les mots accentués ni les mots tristes ou durs', licence: 'ISC',
    licence_url: 'https://opensource.org/license/isc-license-txt', url: 'https://www.npmjs.com/package/bip39', listes}) + '\n');
console.log(Object.entries(listes).map(([l, t]) => `${l} ${t.split(' ').length}`).join(' · '), '·', Math.round(fs.statSync(out).size / 1024), 'Ko');
