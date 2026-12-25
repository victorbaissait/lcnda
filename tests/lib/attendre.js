'use strict';
// Attendre une réponse du serveur dans un essai : attendre(page, fonction, valeur, {timeout, polling}).
// waitForFunction() de Playwright n’attend pas une promesse : une fonction « async » lui paraît vraie tout de suite,
// et l’essai continue trop tôt (il échoue alors sur une machine chargée). Ici la fonction est rejouée jusqu’à une réponse vraie.
module.exports = async function attendre(page, fn, arg = null, {timeout = 10000, polling = 250} = {}) {
    const end = Date.now() + (Number(timeout) || 10000) * Math.max(1, Number(process.env.PW_PATIENT) || 1), step = Number(polling) || 250;
    for (;;) {
        const r = await page.evaluate(fn, arg);
        if (r) return r;
        if (Date.now() > end) throw new Error(`attendre : rien au bout de ${timeout} ms — ${String(fn).replace(/\s+/g, ' ').slice(0, 160)}`);
        await new Promise(ok => setTimeout(ok, step));
    }
};
