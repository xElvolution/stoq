# Waitlist study (2026-12-07)

Real pages captured with headless Chrome at 1280x800 and 390x844 on 2026-12-07 (screens in `docs/refs/`, contact sheets `sheet-desk.png` and `sheet-mob.png`):
arc.net, linear.app, raycast.com, raycast.com/ios, phantom.com, backpack.exchange, kalshi.com, robinhood.com, robinhood.com/legend, diabrowser.com.

## What each one does well

| Site | What works | What we take |
| --- | --- | --- |
| Backpack | The email field and the Sign up button sit IN the hero, above the fold on a 390px phone. Real stats sit straight under it ("$115B+ traded"). | The form is the hero, not a button that leads to a form. Real numbers only, under the form. |
| Robinhood | A thin top banner sells the referral offer before anything else ("Invite friends, get up to..."). The 2014 waitlist that made them famous showed "you are #N, M people behind you" and moved you up per referral. | Position plus "people behind you", and a referral mechanic stated in one line with the exact rule. |
| Raycast | Black, centred, one sentence, one product object. Huge negative space and nothing competing with the line. | One sentence of copy above the fold, centred. The product object here is Stoq's own mesh. |
| Linear | Left-aligned, tight type, small grey subline, the product shown right under the headline. Restraint with colour. | Grey sublines, one accent used rarely, product proof under the fold. |
| Arc | A single sentence, a single button, a quiet texture behind it. | Texture is enough; no stock art. |
| Phantom | A big soft card holding the hero, a chunky pill CTA. | Pill form controls, big tap targets (52px). |
| Kalshi | Live data is the hero: real markets and prices move on the page. | A live strip of real Pyth prices, read from Solana mainnet, not typed in. |
| Dia | Serif art and a single dark pill CTA at the bottom of the phone screen, easy to reach with a thumb. | Thumb-reach CTA on mobile. |

## Where they fall short (and how we beat them)

1. Most stop at "Thanks, you're on the list". No position, no reason to share. We return a live position, people behind you, a referral link, copy and share to X, and the number updates when friends join.
2. Cookie walls cover half the phone screen on Phantom and Robinhood. We set no tracking cookies, so we show no banner. The only cookie is a private status token so you can come back to your place.
3. Counts are vague or rounded marketing numbers. Ours is the real row count, and it is hidden until it is above zero.
4. Referral rules are hidden in terms. Ours is one line: each friend who joins with your link moves you up 10 places, and signups from the same network as you don't count.
5. None show that the product works today. We show live Pyth prices for the same xStocks Stoq lists, and link to the working app on devnet.

## Rules carried into the build

- Stoq's own identity only: Stoq glyph and wordmark, Bricolage Grotesque display, Figtree text, Martian Mono labels, the mesh as the art, white (light) and near black (dark), purple #9945FF used for the q, the live dot and the primary focus only.
- One email field above the fold at 390px. X handle and wallet are optional and folded away.
- Post-signup state replaces the form in place (no page jump), styled as a Stoq receipt, the same receipt language as the main landing.
- Motion: letter rise on the headline, slow mesh rotation, number roll on the position. All of it is off under reduced motion.
