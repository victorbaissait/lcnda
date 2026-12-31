/* 📄 Un dossier entièrement inventé, pour « Qui est qui » et « Tout sur… » : la même personne écrite de plusieurs façons, sa famille, une homonyme, l'auteure, un roi, l'auteur d'un livre, des noms qui se ressemblent.
 *   nodes : pour le lecteur, sans navigateur ; html : la page que l'app ouvre. */
'use strict';
const H = (lvl, text) => ({t: 'h', lvl, text}), P = text => ({t: 'p', text}), LI = text => ({t: 'li', text}), T = (...rows) => ({t: 'table', rows});
const nodes = [
    H(1, 'Rose Grandval et l’atelier de la Halle'), P('Version 2. Rédigé par Louise Montredon.'),
    H(2, '1. Les faits, un par un'),
    T(['Fait', 'Ce qu’on sait', 'Degré', 'Preuve'],
        ['Naissance', '4 février 1843', 'Établi', 'Acte n° 11'], ['Mariage', '9 mai 1866, Montval, avec Paul Delvaux', 'Établi', 'Acte n° 8'], ['Métier', 'dentellière, puis marchande de fil', 'Établi', 'Acte n° 8'], ['Mère', 'Anne Lacombe, sage-femme', 'Établi', 'Acte n° 11'],
        ['Domicile', 'rue de la Halle, à Mérillon', 'Établi', 'Acte n° 14'], ['Signature', 'jamais écrit', 'Établi', ''], ['Décès', '22 novembre 1901, lieu inconnu', 'Probable', 'Liste de 1902'], ['Religion', 'on ne sait pas', 'Inconnu', '']),
    H(2, '2. Date par date'),
    T(['Date', 'Ce qui se passe', 'Preuve'],
        ['4 févr. 1843', 'Naissance de Rose Grandval', 'Acte n° 11'], ['9 mai 1866', 'Mariage de Rose Grandval avec Paul Delvaux', 'Acte n° 8'], ['3 mars 1868', 'Mariage de Marthe Boisredon avec Léon Rochebrune', 'Acte n° 14'], ['1871', 'Rose Grandval ouvre sa boutique de fil', 'Acte n° 20'], ['14 juillet 1890', 'Mort de Marthe Boisredon', 'Acte n° 31']),
    H(2, '3. Ses enfants'),
    T(['Enfant', 'Né(e) le', 'Métier', 'Marié(e) à', 'Mort(e)'],
        ['Jeanne', '12 mars 1851', 'modiste', 'Victor Estivaux, horloger, 3 juin 1890', '8 janvier 1931'], ['Henri', '30 août 1869', 'relieur', 'Berthe Aubazat', 'après 1911']),
    H(2, '4. Les amies de l’atelier'), P('Paul Delvaux et son frère Adrien Delvaux portent le fil à l’atelier.'),
    T(['Nom dans les actes', 'Son vrai nom', 'Née', 'Métier'],
        ['Marthe Boisredon, Boiredon', 'Martha Boisredhon', 'vers 1842, à Valombre', 'dentellière'], ['Anne Kessel', 'Anna Kesselle', '1845', 'brodeuse']),
    H(2, '5. Deux noms qui se ressemblent'), P('Odette Fontbonne arrive à l’atelier en 1868. Trois ans plus tard, on y lit le nom d’Odette Fontbone.'), P('Lucie Belcastel et Lucie Malemort travaillent à la même table.'), P('La Halle est bâtie sous Louis XV. D’après Agathe Nespouls, l’atelier ouvre en 1862.'),
    H(2, '6. Des homonymes'), P('Une autre Rose Grandval, née en 1839 à Montval, tient une auberge : ne pas confondre.'), P('Rose Grandvaux, lingère à Mérillon, n’est pas Rose Grandval. Rose Grandvaux est née le 3 mai 1845.'),
    H(2, '7. Les livres'), LI('Agathe Nespouls, Les dentelles de la Halle, Mérillon, 1912.'), LI('Denise Varetz, Le fil et l’aiguille, Montval, 1934.')];
const e = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${e(nodes[0].text)}</title>${nodes.map(n => (n.t === 'h' ? `<h${n.lvl}>${e(n.text)}</h${n.lvl}>` : n.t === 'table' ? `<table>${n.rows.map((r, i) => `<tr>${r.map(c => (i ? `<td>${e(c)}</td>` : `<th>${e(c)}</th>`)).join('')}</tr>`).join('')}</table>` : `<${n.t}>${e(n.text)}</${n.t}>`)).join('\n')}</html>`;
module.exports = {nodes, html};
