# Phone size screenshots of the web export. Usage: python3 tools/shots.py BASE OUTDIR route[,route] [seen|fresh] [scrolls]
import sys, asyncio
from playwright.async_api import async_playwright
BASE, OUT, routes = sys.argv[1], sys.argv[2], sys.argv[3].split(",")
mode = sys.argv[4] if len(sys.argv) > 4 else "seen"
scrolls = int(sys.argv[5]) if len(sys.argv) > 5 else 1
W = int(sys.argv[6]) if len(sys.argv) > 6 else 390
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        ctx = await b.new_context(viewport={"width": W, "height": 844}, device_scale_factor=2, color_scheme="dark")
        if mode == "seen":
            await ctx.add_init_script("try{localStorage.setItem('stoq:onboarding:seen','1')}catch(e){}")
        for r in routes:
            pg = await ctx.new_page()
            errs = []
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            try: await pg.goto(BASE + r, wait_until="networkidle", timeout=90000)
            except Exception as e: print("warn", r, e)
            await pg.wait_for_timeout(3500)
            name = (r.strip("/").replace("/", "_") or "home") + ("" if W == 390 else f"-{W}")
            for i in range(scrolls):
                await pg.screenshot(path=f"{OUT}/{name}-{i}.png")
                await pg.mouse.move(W/2, 400)
                await pg.mouse.wheel(0, 700)
                await pg.wait_for_timeout(900)
            for e in errs[:5]: print("ERR", r, e[:300])
            await pg.close()
        await b.close()
asyncio.run(main())
