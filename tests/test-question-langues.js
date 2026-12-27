'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🌐 « Poser une question » dans d'autres langues (lib/question_i18n.php, lib/question_langues/) :   node tests/test-question-langues.js
 *    QL_LANGS=sv,da : ces langues seulement ; QL_NO_BROWSER=1 : sans la partie navigateur
 *  1. anglais, espagnol, allemand, italien, portugais, polonais, néerlandais : chaque question donne les mêmes fiches,
 *     les mêmes critères et la même réponse que la question française qui lui correspond (au moins 25 par langue) ;
 *  2. la réponse vient dans la langue de l'app (en-tête X-LCNDA-Lang), avec « question lue en … » ;
 *  3. le français ne change pas : lu « français », et la même réponse qu'avant (ask_question_fr) ;
 *  4. « je n'ai pas compris » avec des exemples dans la langue de l'app ; un nom piégé n'est jamais exécuté ;
 *  5. le navigateur (app en anglais, puis en allemand) : l'entrée du menu, l'aide, les exemples traduits, ⌘K reconnaît une question anglaise.
 * Données fictives (les mêmes que tests/test-questions-plus.js).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
if (!phpPath) { console.log('— PHP absent : test sauté'); process.exit(0); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-qlang-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media') };
const XSS = '<img src=x onerror=window.__xss=1>';
let checks = 0, failed = 0;
const t = async (label, fn) => { try { await fn(); checks++; console.log('✓', label); } catch (e) { failed++; console.error('✗', label, '\n  ', e && e.message || e); } };
const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, env, encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) { throw new Error(r.stderr || r.stdout); } return r.stdout; };
const lastJson = s => JSON.parse(String(s).trim().split('\n').pop());

/* ═════ la base fictive ═════ */
php(String.raw`
require 'lib/paths.php';
(new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
require 'lib/bootstrap.php';
$pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,state,country) VALUES(1,'Lille','Nord','Hauts-de-France','France'),(2,'Quimper','Finistère','Bretagne','France'),(3,'Saint-Pierre-des-Corps','Indre-et-Loire','Centre','France'),(4,'Verdun','Meuse','Lorraine','France'),(5,'Combes','Hérault','Occitanie','France'),(6,'Tours','Indre-et-Loire','Centre','France')");
$P = [[1,'Moi','Durand','male','',1],[2,'Jean','Durand','male','boulanger',0],[3,'Marie','Le Gall','female','couturière',0],[4,'Sophie','Durand','female','',0],[5,'Louis','Durand','male','cultivateur',0],
 [6,'Jeanne','Combes','female','',0],[7,'Pierre','Durand','male','soldat',0],[8,'Rose','Mazaud','female','',0],[9,'Petrus','MAZAUD','male','laboureur',0],[10,'Jean-Baptiste','Mazaud','male','laboureur',0],
 [11,'Paul','Mazaud','male','',0],[12,'Yves','Le Gall','male','marin',0],[13,'Anne','Le Gall','female','',0],[14,'François','Combes','male','tisserand',0],[15,'Jeanne','Dubois','female','',0],
 [16,'Jean','Martin','male','',0],[17,'Marguerite','Dupont','female','',0],[18,'Jean','Combes','male','meunier',0],[19,'Catherine','Lefèvre','female','',0],[20,'Hervé','Le Gall','male','',0],
 [21,'Xss','<img src=x onerror=window.__xss=1>','female','meunière',0],[22,'Claude','Martin','male','',0],[23,'Valentin','Valombre','male','boulanger',0],[24,'Lucie','Lacombe','female','',0]];
foreach ($P as [$id,$f,$l,$g,$o,$s]) { $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,occupation,is_start) VALUES(?,?,?,?,?,?)')->execute([$id,$f,$l,$g,$o,$s]); }
$pdo->exec("UPDATE persons SET mort_pour_la_france='yes' WHERE id=7");
$F = [[1,2,3,[1,4],['12 juin 1988',1988,1]],[2,5,6,[2],['3 mai 1955',1955,1]],[3,7,8,[5],['8 février 1925',1925,1]],[4,9,19,[8,10],['10 janvier 1870',1870,3]],[5,10,null,[11],null],
 [6,12,null,[13],null],[7,14,15,[18],['15 brumaire an III',1794,5]],[8,18,null,[6],['1830',1830,5]],[9,16,17,[],['20 avril 1875',1875,6]],[10,20,null,[3,12],null],[11,22,21,[],null],[12,23,24,[],['1781',1781,1]]];
foreach ($F as [$id,$a,$b,$kids,$m]) {
  $pdo->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)')->execute([$id,$a,$b]);
  foreach ($kids as $k) $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES($id,$k)");
  if ($m) $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,place_id) VALUES('family',?,?,?,?,?)")->execute([$id,$t('MARR'),$m[0],$m[1],$m[2]]);
}
$E = [[1,'BIRT','5 juin 1990',1990,1],[2,'BIRT','12 mars 1960',1960,1],[3,'BIRT','5 juin 1962',1962,2],[4,'BIRT','1992',1992,1],[5,'BIRT','2 août 1930',1930,1],[5,'DEAT','10 juin 1944',1944,4],
 [6,'BIRT','1932',1932,5],[7,'BIRT','1er janvier 1900',1900,1],[7,'DEAT','21 février 1916',1916,4],[8,'BIRT','vers 1902',1902,3],[8,'DEAT','1980',1980,6],[9,'BIRT','vers 1850',1850,3],[9,'DEAT','3 mars 1920',1920,3],
 [10,'BIRT','1875',1875,3],[11,'BIRT','1905',1905,6],[12,'BIRT','1965',1965,2],[13,'BIRT','1995',1995,2],[14,'BIRT','1770',1770,5],[14,'DEAT','1840',1840,5],[15,'BIRT','1772',1772,5],[16,'BIRT','1848',1848,6],
 [16,'DEAT','1910',1910,6],[17,'BIRT','1851',1851,6],[18,'BIRT','15 brumaire an III',1794,5],[18,'DEAT','1860',1860,5],[19,'BIRT','1852',1852,6],[9,'RESI','1880',1880,3],[14,'RESI','1800',1800,5],[21,'BIRT','1840',1840,6],
 [23,'BIRT','1755',1755,1],[24,'BIRT','1760',1760,6]];
foreach ($E as [$p,$tag,$d,$y,$pl]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)")->execute([$p,$t($tag),$d,$y,$pl]);
$bid = (int) $pdo->query("SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=18 AND t.gedcom_tag='BIRT'")->fetchColumn();
$pdo->exec("INSERT INTO event_witnesses(event_id,person_id,note) VALUES($bid,16,'parrain')");
echo 'ok';
`);

/* ═════ les questions : [dans la langue, la même en français] ═════ */
const PAIRS = {
    en: [
        ["Who was born in Lille?", "qui est né à Lille"],
        ["Which ancestors were bakers in Lille?", "quels ancêtres étaient boulangers à Lille"],
        ["children of Petrus Mazaud", "les enfants de Petrus Mazaud"],
        ["Petrus Mazaud's children", "les enfants de Petrus Mazaud"],
        ["How many children did Petrus Mazaud have?", "combien d'enfants a Petrus Mazaud"],
        ["Who died in 1916?", "qui est mort en 1916"],
        ["people born before 1800", "personnes nées avant 1800"],
        ["born between 1850 and 1860", "nés entre 1850 et 1860"],
        ["Who was born around 1850?", "qui est né vers 1850"],
        ["born in the 1850s", "nés dans les années 1850"],
        ["born in the 18th century", "nés au XVIIIe siècle"],
        ["born in the eighteenth century", "nés au XVIIIe siècle"],
        ["women born in Lille", "femmes nées à Lille"],
        ["men born in Lille or Quimper", "les hommes nés à Lille ou à Quimper"],
        ["which ancestors were ploughmen or weavers", "quels ancêtres étaient laboureurs ou tisserands"],
        ["the millers", "les meuniers"],
        ["people without a death date", "les personnes sans date de décès"],
        ["people who are not ancestors", "les personnes qui ne sont pas des ancêtres"],
        ["my ancestors", "mes ancêtres"],
        ["my grandparents", "mes grands-parents"],
        ["my maternal grandparents", "mes grands-parents maternels"],
        ["my first cousins", "mes cousins germains"],
        ["How am I related to Paul Mazaud?", "quel est mon lien avec Paul Mazaud"],
        ["the aunts of Sophie Durand", "les tantes de Sophie Durand"],
        ["Jean Durand's wife", "la femme de Jean Durand"],
        ["Who lived through World War I?", "qui a connu la Grande Guerre"],
        ["Who was killed in the war?", "qui est mort à la guerre"],
        ["Who was born on the same day as me?", "qui est né le même jour que moi"],
        ["How old was Pierre Durand when he died?", "quel âge avait Pierre Durand à sa mort"],
        ["When was Petrus Mazaud born?", "quand est né Petrus Mazaud"],
        ["Where did Pierre Durand die?", "où est mort Pierre Durand"],
        ["Who lived the longest?", "qui a vécu le plus longtemps"],
        ["Who had the most children?", "qui a eu le plus d'enfants"],
        ["the most common first names", "les prénoms les plus fréquents"],
        ["how many people were born in Lille", "combien de personnes sont nées à Lille"],
        ["the living", "les vivants"],
        ["Who was married in 1955?", "qui s'est marié en 1955"],
        ["Who was 20 years old in 1914?", "qui avait 20 ans en 1914"],
        ["Who was twenty in 1914?", "qui avait 20 ans en 1914"],
        ["ancestors without a profession", "les ancêtres sans profession"],
        ["the godfather of Jean Combes", "le parrain de Jean Combes"],
        ["the Durands born in Lille", "les Durand nés à Lille"],
        ["born in Brittany", "nés en Bretagne"],
        ["the oldest ancestor", "quel est l'ancêtre le plus ancien"],
        ["average age at death", "âge moyen au décès"]],
    es: [
        ["¿Quién nació en Lille?", "qui est né à Lille"],
        ["¿Qué antepasados eran panaderos en Lille?", "quels ancêtres étaient boulangers à Lille"],
        ["los hijos de Petrus Mazaud", "les enfants de Petrus Mazaud"],
        ["¿Cuántos hijos tuvo Petrus Mazaud?", "combien d'enfants a Petrus Mazaud"],
        ["¿Quién murió en 1916?", "qui est mort en 1916"],
        ["personas nacidas antes de 1800", "personnes nées avant 1800"],
        ["nacidos entre 1850 y 1860", "nés entre 1850 et 1860"],
        ["¿Quién nació hacia 1850?", "qui est né vers 1850"],
        ["nacidos en los años 1850", "nés dans les années 1850"],
        ["nacidos en el siglo XVIII", "nés au XVIIIe siècle"],
        ["mujeres nacidas en Lille", "femmes nées à Lille"],
        ["hombres nacidos en Lille o en Quimper", "les hommes nés à Lille ou à Quimper"],
        ["¿qué antepasados eran labradores o tejedores?", "quels ancêtres étaient laboureurs ou tisserands"],
        ["los molineros", "les meuniers"],
        ["personas sin fecha de defunción", "les personnes sans date de décès"],
        ["personas que no son antepasados", "les personnes qui ne sont pas des ancêtres"],
        ["mis antepasados", "mes ancêtres"],
        ["mis abuelos", "mes grands-parents"],
        ["mis abuelos maternos", "mes grands-parents maternels"],
        ["mis primos hermanos", "mes cousins germains"],
        ["¿Cuál es mi relación con Paul Mazaud?", "quel est mon lien avec Paul Mazaud"],
        ["las tías de Sophie Durand", "les tantes de Sophie Durand"],
        ["la esposa de Jean Durand", "la femme de Jean Durand"],
        ["¿Quién vivió la Primera Guerra Mundial?", "qui a connu la Grande Guerre"],
        ["¿Quién murió en la guerra?", "qui est mort à la guerre"],
        ["¿Quién nació el mismo día que yo?", "qui est né le même jour que moi"],
        ["¿Qué edad tenía Pierre Durand al morir?", "quel âge avait Pierre Durand à sa mort"],
        ["¿Cuándo nació Petrus Mazaud?", "quand est né Petrus Mazaud"],
        ["¿Dónde murió Pierre Durand?", "où est mort Pierre Durand"],
        ["¿Quién vivió más tiempo?", "qui a vécu le plus longtemps"],
        ["¿Quién tuvo más hijos?", "qui a eu le plus d'enfants"],
        ["los nombres más frecuentes", "les prénoms les plus fréquents"],
        ["¿cuántas personas nacieron en Lille?", "combien de personnes sont nées à Lille"],
        ["¿Quién se casó en 1955?", "qui s'est marié en 1955"],
        ["¿Quién tenía veinte años en 1914?", "qui avait 20 ans en 1914"],
        ["antepasados sin profesión", "les ancêtres sans profession"],
        ["el padrino de Jean Combes", "le parrain de Jean Combes"],
        ["nacidos en Bretaña", "nés en Bretagne"],
        ["el antepasado más antiguo", "quel est l'ancêtre le plus ancien"],
        ["edad media al morir", "âge moyen au décès"],
        ["los vivos", "les vivants"]],
    de: [
        ["Wer wurde in Lille geboren?", "qui est né à Lille"],
        ["Welche Vorfahren waren Bäcker in Lille?", "quels ancêtres étaient boulangers à Lille"],
        ["die Kinder von Petrus Mazaud", "les enfants de Petrus Mazaud"],
        ["Wie viele Kinder hatte Petrus Mazaud?", "combien d'enfants a Petrus Mazaud"],
        ["Wer ist 1916 gestorben?", "qui est mort en 1916"],
        ["Personen, die vor 1800 geboren wurden", "personnes nées avant 1800"],
        ["zwischen 1850 und 1860 geboren", "nés entre 1850 et 1860"],
        ["Wer wurde um 1850 geboren?", "qui est né vers 1850"],
        ["in den 1850er Jahren geboren", "nés dans les années 1850"],
        ["im 18. Jahrhundert geboren", "nés au XVIIIe siècle"],
        ["Frauen, die in Lille geboren sind", "femmes nées à Lille"],
        ["Männer, geboren in Lille oder in Quimper", "les hommes nés à Lille ou à Quimper"],
        ["die Müller", "les meuniers"],
        ["Personen ohne Sterbedatum", "les personnes sans date de décès"],
        ["Personen, die keine Vorfahren sind", "les personnes qui ne sont pas des ancêtres"],
        ["meine Vorfahren", "mes ancêtres"],
        ["meine Großeltern", "mes grands-parents"],
        ["meine Großeltern mütterlicherseits", "mes grands-parents maternels"],
        ["meine Cousins ersten Grades", "mes cousins germains"],
        ["Wie bin ich mit Paul Mazaud verwandt?", "quel est mon lien avec Paul Mazaud"],
        ["die Tanten von Sophie Durand", "les tantes de Sophie Durand"],
        ["die Ehefrau von Jean Durand", "la femme de Jean Durand"],
        ["Wer hat den Ersten Weltkrieg erlebt?", "qui a connu la Grande Guerre"],
        ["Wer ist im Krieg gefallen?", "qui est mort à la guerre"],
        ["Wer ist am selben Tag geboren wie ich?", "qui est né le même jour que moi"],
        ["Wie alt war Pierre Durand bei seinem Tod?", "quel âge avait Pierre Durand à sa mort"],
        ["Wann wurde Petrus Mazaud geboren?", "quand est né Petrus Mazaud"],
        ["Wo ist Pierre Durand gestorben?", "où est mort Pierre Durand"],
        ["Wer hat am längsten gelebt?", "qui a vécu le plus longtemps"],
        ["Wer hatte die meisten Kinder?", "qui a eu le plus d'enfants"],
        ["die häufigsten Vornamen", "les prénoms les plus fréquents"],
        ["Wie viele Personen wurden in Lille geboren?", "combien de personnes sont nées à Lille"],
        ["Wer hat 1955 geheiratet?", "qui s'est marié en 1955"],
        ["Wer war 1914 zwanzig Jahre alt?", "qui avait 20 ans en 1914"],
        ["Vorfahren ohne Beruf", "les ancêtres sans profession"],
        ["der Pate von Jean Combes", "le parrain de Jean Combes"],
        ["in der Bretagne geboren", "nés en Bretagne"],
        ["der älteste Vorfahr", "quel est l'ancêtre le plus ancien"],
        ["durchschnittliches Sterbealter", "âge moyen au décès"],
        ["die Lebenden", "les vivants"],
        ["Jean Durands Ehefrau", "la femme de Jean Durand"]],
    it: [
        ["Chi è nato a Lille?", "qui est né à Lille"],
        ["Quali antenati erano fornai a Lille?", "quels ancêtres étaient boulangers à Lille"],
        ["i figli di Petrus Mazaud", "les enfants de Petrus Mazaud"],
        ["Quanti figli ha avuto Petrus Mazaud?", "combien d'enfants a Petrus Mazaud"],
        ["Chi è morto nel 1916?", "qui est mort en 1916"],
        ["persone nate prima del 1800", "personnes nées avant 1800"],
        ["nati tra il 1850 e il 1860", "nés entre 1850 et 1860"],
        ["Chi è nato verso il 1850?", "qui est né vers 1850"],
        ["nati negli anni 1850", "nés dans les années 1850"],
        ["nati nel XVIII secolo", "nés au XVIIIe siècle"],
        ["nati nel Settecento", "nés au XVIIIe siècle"],
        ["donne nate a Lille", "femmes nées à Lille"],
        ["uomini nati a Lille o a Quimper", "les hommes nés à Lille ou à Quimper"],
        ["quali antenati erano aratori o tessitori?", "quels ancêtres étaient laboureurs ou tisserands"],
        ["i mugnai", "les meuniers"],
        ["persone senza data di morte", "les personnes sans date de décès"],
        ["persone che non sono antenati", "les personnes qui ne sont pas des ancêtres"],
        ["i miei antenati", "mes ancêtres"],
        ["i miei nonni", "mes grands-parents"],
        ["i miei nonni materni", "mes grands-parents maternels"],
        ["i miei cugini di primo grado", "mes cousins germains"],
        ["Qual è il mio legame con Paul Mazaud?", "quel est mon lien avec Paul Mazaud"],
        ["le zie di Sophie Durand", "les tantes de Sophie Durand"],
        ["la moglie di Jean Durand", "la femme de Jean Durand"],
        ["Chi ha vissuto la prima guerra mondiale?", "qui a connu la Grande Guerre"],
        ["Chi è morto in guerra?", "qui est mort à la guerre"],
        ["Chi è nato lo stesso giorno di me?", "qui est né le même jour que moi"],
        ["Quanti anni aveva Pierre Durand alla sua morte?", "quel âge avait Pierre Durand à sa mort"],
        ["Quando è nato Petrus Mazaud?", "quand est né Petrus Mazaud"],
        ["Dove è morto Pierre Durand?", "où est mort Pierre Durand"],
        ["Chi ha vissuto più a lungo?", "qui a vécu le plus longtemps"],
        ["Chi ha avuto più figli?", "qui a eu le plus d'enfants"],
        ["i nomi più frequenti", "les prénoms les plus fréquents"],
        ["quante persone sono nate a Lille?", "combien de personnes sont nées à Lille"],
        ["Chi si è sposato nel 1955?", "qui s'est marié en 1955"],
        ["Chi aveva vent'anni nel 1914?", "qui avait 20 ans en 1914"],
        ["Chi aveva 20 anni nel 1914?", "qui avait 20 ans en 1914"],
        ["antenati senza mestiere", "les ancêtres sans profession"],
        ["il padrino di Jean Combes", "le parrain de Jean Combes"],
        ["nati in Bretagna", "nés en Bretagne"],
        ["l'antenato più antico", "quel est l'ancêtre le plus ancien"],
        ["età media alla morte", "âge moyen au décès"],
        ["i vivi", "les vivants"]],
    pt: [
        ["Quem nasceu em Lille?", "qui est né à Lille"],
        ["Que antepassados eram padeiros em Lille?", "quels ancêtres étaient boulangers à Lille"],
        ["os filhos de Petrus Mazaud", "les enfants de Petrus Mazaud"],
        ["Quantos filhos teve Petrus Mazaud?", "combien d'enfants a Petrus Mazaud"],
        ["Quem morreu em 1916?", "qui est mort en 1916"],
        ["pessoas nascidas antes de 1800", "personnes nées avant 1800"],
        ["nascidos entre 1850 e 1860", "nés entre 1850 et 1860"],
        ["Quem nasceu por volta de 1850?", "qui est né vers 1850"],
        ["nascidos nos anos 1850", "nés dans les années 1850"],
        ["nascidos no século XVIII", "nés au XVIIIe siècle"],
        ["mulheres nascidas em Lille", "femmes nées à Lille"],
        ["homens nascidos em Lille ou em Quimper", "les hommes nés à Lille ou à Quimper"],
        ["que antepassados eram lavradores ou tecelões?", "quels ancêtres étaient laboureurs ou tisserands"],
        ["os moleiros", "les meuniers"],
        ["pessoas sem data de óbito", "les personnes sans date de décès"],
        ["pessoas que não são antepassados", "les personnes qui ne sont pas des ancêtres"],
        ["os meus antepassados", "mes ancêtres"],
        ["os meus avós", "mes grands-parents"],
        ["os meus avós maternos", "mes grands-parents maternels"],
        ["os meus primos direitos", "mes cousins germains"],
        ["Qual é a minha ligação com Paul Mazaud?", "quel est mon lien avec Paul Mazaud"],
        ["as tias de Sophie Durand", "les tantes de Sophie Durand"],
        ["a esposa de Jean Durand", "la femme de Jean Durand"],
        ["Quem viveu a Primeira Guerra Mundial?", "qui a connu la Grande Guerre"],
        ["Quem morreu na guerra?", "qui est mort à la guerre"],
        ["Quem nasceu no mesmo dia que eu?", "qui est né le même jour que moi"],
        ["Que idade tinha Pierre Durand quando morreu?", "quel âge avait Pierre Durand à sa mort"],
        ["Quando nasceu Petrus Mazaud?", "quand est né Petrus Mazaud"],
        ["Onde morreu Pierre Durand?", "où est mort Pierre Durand"],
        ["Quem viveu mais tempo?", "qui a vécu le plus longtemps"],
        ["Quem teve mais filhos?", "qui a eu le plus d'enfants"],
        ["os nomes mais frequentes", "les prénoms les plus fréquents"],
        ["quantas pessoas nasceram em Lille?", "combien de personnes sont nées à Lille"],
        ["Quem se casou em 1955?", "qui s'est marié en 1955"],
        ["Quem tinha vinte anos em 1914?", "qui avait 20 ans en 1914"],
        ["antepassados sem profissão", "les ancêtres sans profession"],
        ["o padrinho de Jean Combes", "le parrain de Jean Combes"],
        ["nascidos na Bretanha", "nés en Bretagne"],
        ["o antepassado mais antigo", "quel est l'ancêtre le plus ancien"],
        ["idade média à morte", "âge moyen au décès"],
        ["os vivos", "les vivants"]],
    pl: [
        ["Kto urodził się w Lille?", "qui est né à Lille"],
        ["Którzy przodkowie byli piekarzami w Lille?", "quels ancêtres étaient boulangers à Lille"],
        ["dzieci Petrusa Mazauda", "les enfants de Petrus Mazaud"],
        ["Ile dzieci miał Petrus Mazaud?", "combien d'enfants a Petrus Mazaud"],
        ["Kto zmarł w 1916 roku?", "qui est mort en 1916"],
        ["osoby urodzone przed 1800", "personnes nées avant 1800"],
        ["urodzeni między 1850 a 1860", "nés entre 1850 et 1860"],
        ["Kto urodził się około 1850 roku?", "qui est né vers 1850"],
        ["urodzeni w latach 1850.", "nés dans les années 1850"],
        ["urodzeni w XVIII wieku", "nés au XVIIIe siècle"],
        ["kobiety urodzone w Lille", "femmes nées à Lille"],
        ["mężczyźni urodzeni w Lille lub w Quimper", "les hommes nés à Lille ou à Quimper"],
        ["którzy przodkowie byli oraczami lub tkaczami?", "quels ancêtres étaient laboureurs ou tisserands"],
        ["młynarze", "les meuniers"],
        ["osoby bez daty śmierci", "les personnes sans date de décès"],
        ["osoby, które nie są moimi przodkami", "les personnes qui ne sont pas des ancêtres"],
        ["moi przodkowie", "mes ancêtres"],
        ["moi dziadkowie", "mes grands-parents"],
        ["moi dziadkowie ze strony matki", "mes grands-parents maternels"],
        ["moi kuzyni pierwszego stopnia", "mes cousins germains"],
        ["Jakie jest moje pokrewieństwo z Paulem Mazaudem?", "quel est mon lien avec Paul Mazaud"],
        ["ciotki Sophie Durand", "les tantes de Sophie Durand"],
        ["żona Jeana Duranda", "la femme de Jean Durand"],
        ["Kto przeżył pierwszą wojnę światową?", "qui a connu la Grande Guerre"],
        ["Kto zginął na wojnie?", "qui est mort à la guerre"],
        ["Kto urodził się tego samego dnia co ja?", "qui est né le même jour que moi"],
        ["Ile lat miał Pierre Durand w chwili śmierci?", "quel âge avait Pierre Durand à sa mort"],
        ["Kiedy urodził się Petrus Mazaud?", "quand est né Petrus Mazaud"],
        ["Gdzie zmarł Pierre Durand?", "où est mort Pierre Durand"],
        ["Kto żył najdłużej?", "qui a vécu le plus longtemps"],
        ["Kto miał najwięcej dzieci?", "qui a eu le plus d'enfants"],
        ["najczęstsze imiona", "les prénoms les plus fréquents"],
        ["ile osób urodziło się w Lille?", "combien de personnes sont nées à Lille"],
        ["Kto wziął ślub w 1955 roku?", "qui s'est marié en 1955"],
        ["Kto miał dwadzieścia lat w 1914 roku?", "qui avait 20 ans en 1914"],
        ["przodkowie bez zawodu", "les ancêtres sans profession"],
        ["ojciec chrzestny Jeana Combesa", "le parrain de Jean Combes"],
        ["urodzeni w Bretanii", "nés en Bretagne"],
        ["najstarszy przodek", "quel est l'ancêtre le plus ancien"],
        ["średni wiek w chwili śmierci", "âge moyen au décès"],
        ["żyjący", "les vivants"]],
    nl: [
        ["Wie is in Lille geboren?", "qui est né à Lille"],
        ["Welke voorouders waren bakkers in Rijsel?", "quels ancêtres étaient boulangers à Lille"],
        ["de kinderen van Petrus Mazaud", "les enfants de Petrus Mazaud"],
        ["Hoeveel kinderen had Petrus Mazaud?", "combien d'enfants a Petrus Mazaud"],
        ["Wie is in 1916 gestorven?", "qui est mort en 1916"],
        ["personen geboren voor 1800", "personnes nées avant 1800"],
        ["geboren tussen 1850 en 1860", "nés entre 1850 et 1860"],
        ["Wie werd rond 1850 geboren?", "qui est né vers 1850"],
        ["geboren in de jaren 1850", "nés dans les années 1850"],
        ["geboren in de 18e eeuw", "nés au XVIIIe siècle"],
        ["vrouwen geboren in Lille", "femmes nées à Lille"],
        ["mannen geboren in Lille of in Quimper", "les hommes nés à Lille ou à Quimper"],
        ["welke voorouders waren landbouwers of wevers?", "quels ancêtres étaient laboureurs ou tisserands"],
        ["de molenaars", "les meuniers"],
        ["personen zonder sterfdatum", "les personnes sans date de décès"],
        ["personen die geen voorouders zijn", "les personnes qui ne sont pas des ancêtres"],
        ["mijn voorouders", "mes ancêtres"],
        ["mijn grootouders", "mes grands-parents"],
        ["mijn grootouders van moederszijde", "mes grands-parents maternels"],
        ["mijn volle neven", "mes cousins germains"],
        ["Hoe ben ik verwant met Paul Mazaud?", "quel est mon lien avec Paul Mazaud"],
        ["de tantes van Sophie Durand", "les tantes de Sophie Durand"],
        ["de echtgenote van Jean Durand", "la femme de Jean Durand"],
        ["Wie heeft de Eerste Wereldoorlog meegemaakt?", "qui a connu la Grande Guerre"],
        ["Wie is gesneuveld?", "qui est mort à la guerre"],
        ["Wie is op dezelfde dag geboren als ik?", "qui est né le même jour que moi"],
        ["Hoe oud was Pierre Durand bij zijn overlijden?", "quel âge avait Pierre Durand à sa mort"],
        ["Wanneer is Petrus Mazaud geboren?", "quand est né Petrus Mazaud"],
        ["Waar is Pierre Durand gestorven?", "où est mort Pierre Durand"],
        ["Wie heeft het langst geleefd?", "qui a vécu le plus longtemps"],
        ["Wie had de meeste kinderen?", "qui a eu le plus d'enfants"],
        ["de meest voorkomende voornamen", "les prénoms les plus fréquents"],
        ["hoeveel personen zijn in Lille geboren?", "combien de personnes sont nées à Lille"],
        ["Wie is in 1955 getrouwd?", "qui s'est marié en 1955"],
        ["Wie was twintig jaar in 1914?", "qui avait 20 ans en 1914"],
        ["voorouders zonder beroep", "les ancêtres sans profession"],
        ["de peter van Jean Combes", "le parrain de Jean Combes"],
        ["mensen geboren in Bretagne", "nés en Bretagne"],
        ["de oudste voorouder", "quel est l'ancêtre le plus ancien"],
        ["gemiddelde leeftijd bij overlijden", "âge moyen au décès"],
        ["de levenden", "les vivants"]],
};
const LANG_NAMES = {en: 'anglais', es: 'espagnol', de: 'allemand', it: 'italien', pt: 'portugais', pl: 'polonais', nl: 'néerlandais'};
/* les langues ajoutées ensuite : tests/donnees/question-langues/<code>.json {name, chip, pairs: [[question, la même en français]…], ui: [question, puce, réponse, ce qui est compris] (motifs), yes: [⌘K]} */
const PACKS = {}, packDir = path.join(__dirname, 'donnees/question-langues');
for (const f of fs.readdirSync(packDir).filter(x => /^[a-z]{2}\.json$/.test(x)).sort()) { const c = f.slice(0, 2), j = JSON.parse(fs.readFileSync(path.join(packDir, f), 'utf8')); PACKS[c] = j; PAIRS[c] = j.pairs; LANG_NAMES[c] = j.name; }
const ONLY = (process.env.QL_LANGS || '').split(',').filter(Boolean);

/** pose les questions (app en `ui`) ; rend pour chacune : langue lue, texte français, réponse */
const askAll = (questions, ui = '') => lastJson(php(String.raw`
${ui ? `$_SERVER['HTTP_X_LCNDA_LANG'] = '${ui}';` : ''}
require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'tests/api_functions.php'; $pdo = db(); $o = [];
$cnt = $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn() . '/' . $pdo->query('SELECT COUNT(*) FROM events')->fetchColumn();
foreach (json_decode(base64_decode('${Buffer.from(JSON.stringify(questions)).toString('base64')}'), true) as $q) {
  $tr = question_to_french($pdo, $q, i18n_lang());
  try { $r = ask_question($pdo, $q); $ids = array_map(fn($p) => (int) $p['id'], $r['people'] ?? []); sort($ids);
        $o[] = ['q' => $q, 'lang' => $tr['lang'], 'fr' => $tr['text'], 'qlang' => $r['question_lang'] ?? null, 'a' => (string) ($r['answer'] ?? ''), 'ids' => $ids, 'u' => $r['understood'] ?? [], 'ignored' => $r['ignored'] ?? null]; }
  catch (Throwable $e) { $o[] = ['q' => $q, 'lang' => $tr['lang'], 'fr' => $tr['text'], 'err' => $e->getMessage()]; }
}
$o[] = ['same' => $cnt === ($pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn() . '/' . $pdo->query('SELECT COUNT(*) FROM events')->fetchColumn())];
echo "\n", json_encode($o, JSON_UNESCAPED_UNICODE);`));

// « J'ai compris » sans la puce de langue, et « boulangers (boulanger) » → « boulanger » (le mot de la question, puis le mot français)
const understood = r => (r.u || []).filter(s => !/^question lue en /.test(s)).map(s => s.replace(/(: )[^:()]+? \(([^()]+)\)(?= ou |$)/g, '$1$2').replace(/ ou [^:()]+? \(([^()]+)\)/g, ' ou $1'));

(async () => {
    /* ── 1. chaque langue : les mêmes fiches, critères et réponses que le français ── */
    for (const [lang, pairs] of Object.entries(PAIRS)) {
        if (ONLY.length && !ONLY.includes(lang)) continue;
        assert.ok(pairs.length >= 25, `au moins 25 questions en ${lang}`);
        const res = askAll(pairs.flat());
        await t(`${lang} : ${pairs.length} questions, les mêmes réponses que la question française`, () => {
            assert.equal(res.pop().same, true, 'une question ne modifie jamais la base');
            const bad = [];
            pairs.forEach((_, i) => {
                const A = res[2 * i], B = res[2 * i + 1];
                const why = [];
                if (A.lang !== lang) why.push(`lue en « ${A.lang} »`);
                if (B.lang !== 'fr') why.push(`le français lu en « ${B.lang} »`);
                if (!!A.err !== !!B.err) why.push(`erreur ${A.err || B.err}`);
                if (!A.err && !B.err) {
                    if (JSON.stringify(A.ids) !== JSON.stringify(B.ids)) why.push(`fiches ${A.ids} ≠ ${B.ids}`);
                    if (JSON.stringify(understood(A)) !== JSON.stringify(understood(B))) why.push(`compris ${JSON.stringify(understood(A))} ≠ ${JSON.stringify(understood(B))}`);
                    if (A.a !== B.a) why.push(`réponse « ${A.a} » ≠ « ${B.a} »`);
                    if (A.qlang !== lang || A.u[0].replace(/^question lue en /, '').split(' / ')[0] !== LANG_NAMES[lang]) why.push(`puce de langue ${A.u[0]}`);
                    if (B.qlang !== undefined && B.qlang !== null) why.push('question_lang sur une question française');
                }
                if (why.length) bad.push(`${A.q} (→ ${A.fr}) : ${why.join(' ; ')}`);
            });
            assert.deepEqual(bad, []);
        });
    }

    /* ── 2. la réponse dans la langue de l'app ── */
    const UI = {
        en: ['children of Petrus Mazaud', /^question read in English$/, /^Petrus MAZAUD: 2 children\.$/, /^children of Petrus MAZAUD/],
        es: ['los hijos de Petrus Mazaud', /^pregunta leída en español$/, /^Petrus MAZAUD: 2 hijos\.$/, /^hijos de Petrus MAZAUD/],
        de: ['die Kinder von Petrus Mazaud', /^Frage gelesen auf Deutsch$/, /^Petrus MAZAUD: 2 Kinder\.$/, /^Kinder von Petrus MAZAUD/],
        it: ['i figli di Petrus Mazaud', /^domanda letta in italiano$/, /^Petrus MAZAUD: 2 figli\.$/, /^figli di Petrus MAZAUD/],
        pt: ['os filhos de Petrus Mazaud', /^pergunta lida em português$/, /^Petrus MAZAUD: 2 filhos\.$/, /^filhos de Petrus MAZAUD/],
        pl: ['dzieci Petrusa Mazauda', /^pytanie odczytane w języku: polski$/, /^Petrus MAZAUD: 2 dzieci\.$/, /^dzieci: Petrus MAZAUD/],
        nl: ['de kinderen van Petrus Mazaud', /^vraag gelezen in het Nederlands$/, /^Petrus MAZAUD: 2 kinderen\.$/, /^kinderen van Petrus MAZAUD/],
    };
    for (const [c, j] of Object.entries(PACKS)) { if (j.ui) UI[c] = [j.ui[0], ...j.ui.slice(1).map(x => new RegExp(x, 'u'))]; }
    for (const [lang, [q, chip, answer, what]] of Object.entries(UI)) {
        if (ONLY.length && !ONLY.includes(lang)) continue;
        await t(`app en ${lang} : « ${q} » répond en ${lang}`, () => {
            const [r] = askAll([q], lang);
            assert.equal(r.lang, lang); assert.ok(!r.err, r.err);
            assert.deepEqual(r.ids, [8, 10]);
            assert.match(r.u[0], chip); assert.match(r.a, answer); assert.match(r.u[1], what);
        });
    }
    await t('app en anglais : une question posée en français répond aussi en anglais (comptes, records, époque, âge)', () => {
        const r = askAll(['qui a vécu le plus longtemps', 'combien de personnes dans la base', 'qui a connu la Grande Guerre', 'quel âge avait Pierre Durand à son décès', 'nés au XVIIIe siècle', 'quel est mon lien avec Paul Mazaud'], 'en');
        assert.match(r[0].a, /lived the longest: 78 years\./);
        assert.match(r[1].a, /^24 person\(s\) in the database\.$/);
        assert.match(r[2].a, /lived through the Great War \(1914-1918\)/);
        assert.match(r[3].a, /^Pierre Durand died aged 16 years\.$/);
        assert.deepEqual(r[4].u, ['born in the 18th century']);
        assert.match(r[5].a, /^Moi Durand is the first cousin 2 generation\(s\) removed of Paul Mazaud\. Common ancestor\(s\): Petrus MAZAUD and Catherine Lefèvre\.$/);
        assert.ok(r.slice(0, 6).every(x => !x.u.some(s => /^question (lue|read)/.test(s))), 'pas de puce de langue pour une question en français');
    });
    await t('app en allemand : siècle, lieu, métier, « je n’ai pas tenu compte de » dans la langue de la question', () => {
        const r = askAll(['Welche Vorfahren waren Bäcker in Lille?', 'im 18. Jahrhundert geboren', 'die Bäcker 1850'], 'de');
        assert.deepEqual(r[0].u, ['Frage gelesen auf Deutsch', 'unter den Vorfahren der Ausgangsperson', 'Ort: Lille', 'Beruf: Bäcker (boulanger)']);
        assert.deepEqual(r[1].u, ['Frage gelesen auf Deutsch', 'geboren im 18. Jahrhundert']);
        assert.deepEqual(r[1].ids, [14, 15, 18, 23, 24]);
        assert.equal(r[2].a, 'Nicht berücksichtigt: „1850“.');
    });

    /* ── 3. le français ne change pas ── */
    const FR = ['les enfants de Pierre Mazaud', 'qui est né vers 1850', 'nés dans les années 1850', 'les morts de 1916', 'mariés en l\'an III', 'les durand nés à lille', 'qui est mort à la guerre',
        'les hommes nés à Lille ou à Quimper', 'quels ancêtres étaient laboureurs ou tisserands', 'les vivants', 'les meunières', 'qui n\'a pas de date de décès', 'mes grands-parents', 'quel est mon lien avec Paul Mazaud',
        'les tantes de Sophie Durand', 'le parrain de Jean Combes', 'les enfans de Petrus Mazaud', 'les boulangés', 'qui a vécu le plus longtemps', 'âge moyen au décès', 'Durand', 'les Le Gall', 'combien de Jean',
        'Quels ancêtres étaient boulangers à Lille avant 1850 ?', 'Les Dupont mariés dans le Nord au XVIIIe siècle', 'Quelles femmes sont nées en Bretagne après 1800 ?', 'les Valombre', 'Lucie Lacombe'];
    await t(`français : ${FR.length} questions lues « français », réponses identiques à avant (ask_question_fr)`, () => {
        const out = lastJson(php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); $o = [];
foreach (json_decode(base64_decode('${Buffer.from(JSON.stringify(FR)).toString('base64')}'), true) as $q) {
  $tr = question_to_french($pdo, $q, 'fr');
  $a = function ($f) use ($pdo, $q) { try { return json_encode($f($pdo, $q), JSON_UNESCAPED_UNICODE); } catch (Throwable $e) { return 'E:' . $e->getMessage(); } };
  $o[] = [$q, $tr['lang'], $tr['text'] === $q, $a('ask_question') === $a('ask_question_fr')];
}
echo "\n", json_encode($o, JSON_UNESCAPED_UNICODE);`));
        assert.deepEqual(out.filter(([, l, same, eq]) => l !== 'fr' || !same || !eq), []);
    });

    await t('français : chaque exemple proposé dans l’app est compris, avec l’apostrophe droite comme avec la courbe', () => {
        const src = fs.readFileSync(path.join(__dirname, '..', 'assets/js/heritage-links.js'), 'utf8');
        const ex = new Function(`${src.match(/const examples = \[.*?\];\n/s)[0]}${src.match(/const examplesMore = \[.*?\]\]\];\n/s)[0]}return [...examples, ...examplesMore.flatMap(([, l]) => l)];`)();
        assert.ok(ex.length >= 20, `${ex.length} exemples`);
        const qs = [...ex, ...FR], curly = q => q.replace(/'/g, '’'), straight = q => q.replace(/’/g, "'"), n = qs.length;
        const r = askAll([...qs.map(straight), ...qs.map(curly)]), bad = [], key = x => JSON.stringify([x.ids, x.a, x.u, x.err]).replace(/’/g, "'");
        for (let i = 0; i < n; i++) {
            if (i < ex.length && /^Je n’ai pas compris/.test(r[n + i].err || '')) bad.push(`exemple pas compris : ${curly(qs[i])}`);
            if (key(r[i]) !== key(r[n + i])) bad.push(`${qs[i]} : ${key(r[i]).slice(0, 160)} ≠ ${key(r[n + i]).slice(0, 160)}`);
        }
        assert.deepEqual(bad, []);
    });

    await t('aide : ses exemples de questions avec une date sont compris dans les 32 langues, et donnent la réponse du français', () => {
        // « Puis-je poser une question avec une date précise ? » (repère 0wvqy06) : « nés le 15 brumaire an II », « morts à 70 ans »…
        const cites = x => [...x.matchAll(/„([^“”]+)[“”]|“([^”]+)”|«([^»]+)»|»([^«]+)«|”([^”]+)”|‘((?:[^’]|’(?=\p{L}))+)’/gu)].map(m => m.slice(1).find(Boolean).trim());
        const id = '0wvqy06', fr = cites(require('../scripts/build-faq-i18n.js').entries().find(e => e.id === id).a), sens = r => JSON.stringify([r.ids, r.err ? 'pas compris' : '', r.ignored || []]), bad = [];
        assert.equal(fr.length, 6); const attendu = askAll(fr).slice(0, 6); assert.deepEqual(attendu.filter(r => r.err), []); assert.ok(attendu[4].ids.length, 'morts à 70 ans');
        for (const f of fs.readdirSync(path.join(__dirname, '../assets/i18n/faq')).filter(x => /^[a-z]{2}\.json$/.test(x))) {
            const c = f.slice(0, 2); if (ONLY.length && !ONLY.includes(c)) continue;
            const qs = cites(JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/i18n/faq', f), 'utf8')).items[id][1]); if (qs.length !== 6) { bad.push(`${c} : ${qs.length} questions`); continue; }
            // la même réponse, posée dans la langue ou en français : les personnes, et la phrase (« … — naissance 15 brumaire an II (5 novembre 1793). »)
            const r = askAll([...qs, ...fr], c); qs.forEach((q, i) => { if (sens(r[i]) !== sens(attendu[i]) || r[i].a !== r[i + 6].a) bad.push(`${c} « ${q} » → ${r[i].err || r[i].a}`); });
        }
        assert.deepEqual(bad, []);
    });

    /* ── 4. pas compris ; nom piégé ── */
    await t('pas compris : le message et ses exemples dans la langue de l’app (en, de) ; en français, comme avant', () => {
        const [en] = askAll(['xyzzy plugh'], 'en'), [de] = askAll(['xyzzy plugh'], 'de'), [fr] = askAll(['xyzzy plugh']);
        assert.match(en.err, /^I didn’t understand the question\. Examples: “Which ancestors were bakers in Lille before 1850\?”/);
        assert.match(de.err, /^Ich habe die Frage nicht verstanden\. Beispiele: „/);
        assert.match(fr.err, /^Je n’ai pas compris la question\. Exemples : « Quels ancêtres étaient boulangers à Lille avant 1850 \? »/);
    });
    await t('nom piégé : lu tel quel (jamais une balise inventée), dans une question anglaise', () => {
        const [r] = askAll([`who is Xss ${XSS}?`], 'en');
        assert.ok(!r.err, r.err);
        assert.ok(!/<(?!img src=x onerror=window\.__xss=1>)[a-z]/i.test(JSON.stringify(r)), 'aucune autre balise');
    });

    /* ── une question d'une des premières langues n'est jamais prise pour une langue ajoutée (déjà vérifié au 1), ni l'inverse : chaque
     *    question d'une langue ajoutée posée dans une app en allemand est lue dans la même langue ── */
    await t('langues ajoutées : la langue lue ne dépend pas de la langue de l’app', () => {
        const bad = [];
        for (const [c, j] of Object.entries(PACKS)) {
            if (ONLY.length && !ONLY.includes(c)) continue;
            const qs = j.pairs.map(x => x[0]); askAll(qs, 'de').slice(0, qs.length).forEach((r, i) => { if (r.lang !== c) bad.push(`${c} : « ${qs[i]} » lue en ${r.lang}`); });
        }
        assert.deepEqual(bad, []);
    });

    /* ── 5. le navigateur ── */
    let pw = null; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    if (process.env.QL_NO_BROWSER) { console.log('— QL_NO_BROWSER : partie navigateur sautée'); }
    else if (!pw) { console.log('— Playwright absent : partie navigateur sautée'); }
    else {
        const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
        const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
        const base = `http://127.0.0.1:${port}/`;
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const browser = await pw.chromium.launch();
        const errors = [];
        const L = {
            en: {item: 'Ask a question', help: /English, español, Deutsch/, ph: 'Which ancestors were bakers in Lille before 1850?', chip: 'question read in English', cmdk: 'the children of Petrus Mazaud', short: /Petrus MAZAUD: 2 children/},
            de: {item: 'Eine Frage stellen', help: /English, español, Deutsch/, ph: 'Welche Vorfahren waren vor 1850 Bäcker in Lille?', chip: 'Frage gelesen auf Deutsch', cmdk: 'die Kinder von Petrus Mazaud', short: /Petrus MAZAUD: 2 Kinder/},
        };
        try {
            for (const [lang, x] of Object.entries(L)) {
                await t(`navigateur, app en ${lang} : menu, aide, exemples, réponse, ⌘K`, async () => {
                    const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
                    try {
                    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('i18n-test-set')) { localStorage.setItem('lcnda-langue', l); sessionStorage.setItem('i18n-test-set', '1'); } localStorage.setItem('genealogie-last-route', '#tableau-de-bord'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
                    const p = await ctx.newPage();
                    p.on('pageerror', e => errors.push(`${lang} : ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) errors.push(`${lang} : ${m.text()}`); });
                    await p.goto(base, {timeout: 90000}); // machine chargée : l'app charge beaucoup de fichiers
                    await p.waitForFunction(l => window.LCNDA_APP?.state && window.LCNDA_EXT?.questionsPlus && window.LCNDA_EXT?.question && window.LCNDA_I18N?.lang === l, lang, {timeout: 30000});
                    // le menu Recherche : « Poser une question » traduit, les six premières langues écrites chacune dans la sienne, et leur nombre (18) ; toutes sur l'écran, plus bas
                    await p.evaluate(() => { const st = window.LCNDA_APP.state; st.researchKind = 'text'; window.LCNDA_APP.setModule('recherche'); });
                    await p.waitForSelector('[data-rk-pick="question"]', {timeout: 20000});
                    const item = await p.locator('[data-rk-pick="question"]').innerText();
                    assert.ok(item.includes(x.item), 'entrée du menu : ' + item);
                    assert.match(item, x.help); assert.match(item, /français, English/); assert.match(item, /\(18\)/);
                    // l'écran : texte d'aide, champ et exemples traduits ; un clic sur un exemple répond dans la langue
                    await p.evaluate(() => { const st = window.LCNDA_APP.state; st.hQuestion = ''; st.researchKind = 'question'; window.LCNDA_APP.setModule('recherche'); });
                    await p.waitForSelector('#h-question-form input[name=q]', {timeout: 20000});
                    assert.equal(await p.getAttribute('#h-question-form input[name=q]', 'placeholder'), x.ph);
                    const ex = await p.locator('[data-h-question-example]').first().getAttribute('data-h-question-example');
                    assert.equal(ex, x.ph, 'premier exemple traduit');
                    assert.match(await p.locator('.h-question').innerText(), /\(français, (English, )?español, (Deutsch, )?italiano, português, polski, Nederlands, română, čeština, slovenščina, magyar, українська, srpski, svenska, norsk, dansk, suomi\)/);
                    await p.locator('[data-h-question-example]').first().click();
                    const until = async (fn, arg, what) => { try { await p.waitForFunction(fn, arg, {timeout: 45000}); } catch (e) { throw new Error(`${what} : ${(await p.evaluate(() => (document.querySelector('#quick-search') || document.querySelector('#h-question-out'))?.innerText || '')).slice(0, 400)}`); } };
                    await until(c => (document.querySelector('#h-question-out')?.textContent || '').includes(c), x.chip, 'réponse à l’exemple'); // textContent : les puces sont en majuscules (CSS)
                    // une question piégée, écrite dans la langue : jamais exécutée
                    await p.fill('#h-question-form input[name=q]', lang === 'en' ? `who is Xss ${XSS}?` : `wer ist Xss ${XSS}?`); await p.press('#h-question-form input[name=q]', 'Enter');
                    await until(() => /Xss/.test(document.querySelector('#h-question-out')?.innerText || ''), null, 'question piégée');
                    await p.waitForTimeout(300);
                    assert.equal(await p.evaluate(() => window.__xss), undefined, 'nom piégé jamais exécuté');
                    assert.equal(await p.locator('#h-question-out img').count(), 0);
                    // ⌘K : une question écrite dans la langue est reconnue, la réponse courte vient dans la langue
                    await p.locator('body').click({position: {x: 5, y: 5}}).catch(() => {});
                    await p.keyboard.press('Control+KeyK');
                    await p.waitForSelector('#quick-search input', {timeout: 10000});
                    assert.equal(await p.evaluate(q => window.LCNDA_EXT.questionsPlus.isQuestion(q), x.cmdk), true, '⌘K : question reconnue');
                    await p.fill('#quick-search input', x.cmdk);
                    await until(re => new RegExp(re).test(document.querySelector('#quick-search')?.innerText || ''), x.short.source, '⌘K réponse courte');
                    await p.keyboard.press('Escape');
                    } finally { await ctx.close(); } // fermé même en cas d'échec : le serveur PHP de test ne sert qu'une page à la fois
                });
            }
            await t('⌘K : les lexiques des 7 langues (vrais et faux positifs)', async () => {
                const ctx = await browser.newContext(); const p = await ctx.newPage();
                try {
                await p.goto(base, {timeout: 90000}); // machine chargée : l'app charge beaucoup de fichiers
                await p.waitForFunction(() => window.LCNDA_EXT?.questionsPlus, null, {timeout: 30000});
                const yes = ['Who was born in Lille before 1850?', 'the children of Petrus Mazaud', 'Wer wurde in Lyon geboren', 'Quali antenati erano fornai', 'los hijos de Juan', 'Kto urodził się w Lille', 'Welke voorouders waren bakkers', 'Quem nasceu em Lyon', 'born in 1850', 'the most common first names'];
                const no = ['Jean Dupont', 'Combes', 'Van Dyke', 'Rue de la Paix', 'Who', 'Lille', 'Mazaud Lacombe'];
                const r = await p.evaluate(([a, b]) => [a.filter(q => !window.LCNDA_EXT.questionsPlus.isQuestion(q)), b.filter(q => window.LCNDA_EXT.questionsPlus.isQuestion(q))], [yes, no]);
                assert.deepEqual(r, [[], []]);
                } finally { await ctx.close(); }
            });
            await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
        } finally { await browser.close(); proc.kill(); }
    }
    fs.rmSync(dir, {recursive: true, force: true});
    console.log(`\n${checks} vérifications réussies${failed ? `, ${failed} en échec` : ''}.`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
