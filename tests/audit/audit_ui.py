"""Audit indépendant (Claude) : interface, accessibilité (axe-core), mobile, collision nom/sujet.
Usage : python tests/audit/audit_ui.py <dossier_site> <axe.min.js> <dossier_sorties>
Le dossier_site doit contenir un corpus SYNTHÉTIQUE ou la démo (jamais le corpus nominatif)."""
import asyncio, json, sys, subprocess, time, pathlib
from playwright.async_api import async_playwright
site, axe, out = sys.argv[1], pathlib.Path(sys.argv[2]).read_text(), pathlib.Path(sys.argv[3]); out.mkdir(exist_ok=True, parents=True)
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8766", "-d", site], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = "http://localhost:8766/index.html"
async def axe_run(pg, label):
    r = await pg.evaluate(axe + ";axe.run().then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,help:v.help})))")
    print(f"  axe[{label}]:", json.dumps(r, ensure_ascii=False) if r else "aucune violation")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for name, vp in {"desktop": dict(width=1280, height=900), "mobile": dict(width=390, height=844)}.items():
            ctx = await b.new_context(viewport=vp, locale="fr-FR"); pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            await pg.goto(B); await pg.wait_for_selector("#home:not([hidden])"); await pg.screenshot(path=out / f"{name}-accueil.png")
            print(f"[{name}] erreurs console:", errs or "aucune"); await axe_run(pg, f"{name}/accueil")
            ow = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth"); print(f"  débordement horizontal (px): {ow}")
            await pg.goto(B + "#/search/hydrogen"); await pg.wait_for_selector(".card.res"); await pg.screenshot(path=out / f"{name}-resultats.png"); await axe_run(pg, f"{name}/résultats")
            await pg.goto(B + "#/map"); await pg.wait_for_timeout(300); await pg.screenshot(path=out / f"{name}-carte.png"); await axe_run(pg, f"{name}/carte")
            if name == "desktop":
                await pg.goto(B + "#/search/marine"); await pg.wait_for_timeout(300)
                titles = await pg.eval_on_selector_all("#results h2.count", "els=>els.map(e=>e.innerText)")
                first = await pg.eval_on_selector_all("#results .card.res .person, #results .card.res .rname", "els=>els.slice(0,2).map(e=>e.innerText)")
                print("  U3 requête « marine » -> sections:", titles, "| 1res fiches:", first)
                await pg.goto(B + "#/search/marine%20biology"); await pg.wait_for_timeout(300)
                print("  U3b « marine biology » -> sections:", await pg.eval_on_selector_all("#results h2.count", "els=>els.map(e=>e.innerText)"))
                await pg.keyboard.press("Tab"); foc = await pg.evaluate("document.activeElement.outerHTML.slice(0,80)"); print("  premier Tab ->", foc)
            await ctx.close()
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
