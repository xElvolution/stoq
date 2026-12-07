import asyncio
from playwright.async_api import async_playwright
SITES={"arc":"https://arc.net","linear":"https://linear.app","raycast":"https://www.raycast.com","phantom":"https://phantom.com","backpack":"https://backpack.exchange","kalshi":"https://kalshi.com","robinhood":"https://robinhood.com/us/en/","dia":"https://www.diabrowser.com","raycast-ios":"https://www.raycast.com/ios","arch":"https://www.robinhood.com/us/en/legend/"}
async def one(b,k,u):
    for w,h in [(1280,800),(390,844)]:
        ctx=await b.new_context(viewport={"width":w,"height":h},user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")
        pg=await ctx.new_page()
        try:
            await pg.goto(u,wait_until="domcontentloaded",timeout=45000); await pg.wait_for_timeout(5000)
            await pg.screenshot(path=f"refs/{k}-{w}.png")
            await pg.screenshot(path=f"refs/{k}-{w}-full.png",full_page=True)
            print("ok",k,w)
        except Exception as e: print("fail",k,w,str(e)[:100])
        await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        await asyncio.gather(*[one(b,k,u) for k,u in SITES.items()])
        await b.close()
asyncio.run(main())
