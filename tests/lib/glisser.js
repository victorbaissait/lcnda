/* Glisser comme une main : on appuie sur la poignée, on bouge un peu, puis on va jusqu'à l'endroit voulu.
 * `dragTo()` et `dragAndDrop()` de Playwright regardent l'endroit d'arrivée avant le premier mouvement : si un message (« Page renommée ·
 * ↶ Annuler », 6 secondes) est posé dessus, ils font défiler la page et lâchent ailleurs. L'app, elle, laisse passer la souris à travers les
 * messages dès que ça bouge (heritage-dnd.js) : c'est ce qui est essayé ici.
 *     await glisser(page, '.ma-poignee', '.autre-ligne', {x: 20, y: 4});   // x, y : dans la ligne d'arrivée (au départ, son milieu) */
module.exports = async (page, de, vers, {x, y, pas = 10} = {}) => {
    const lieu = s => (typeof s === 'string' ? page.locator(s) : s).first();
    const a = lieu(de), b = lieu(vers);
    await a.hover(); // la poignée est visible, et aucun message ne la cache
    const p = await a.boundingBox(), q = await b.boundingBox();
    const X = p.x + p.width / 2, Y = p.y + p.height / 2, U = q.x + (x ?? q.width / 2), V = q.y + (y ?? q.height / 2);
    await page.mouse.move(X, Y); await page.mouse.down();
    await page.mouse.move(X + 3, Y + 3, {steps: 2}); await page.mouse.move(U, V, {steps: pas}); await page.mouse.move(U, V);
    await page.mouse.up();
};
