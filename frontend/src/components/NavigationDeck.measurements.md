# Navigation measurement record — V0.5

Measured 2026-10-07 in local Chrome, English (the only supported locale), system-ui and
Arial fallback, guest/Profile/unknown, with bold current-state widths and the actual 24px SVGs.
Density uses the navigation-query content box, after outer inline padding/safe areas; no
internal query padding is added twice. The query has a 90rem max-width and is centred.

User approved these measured values on 2026-10-07 after implementation and acceptance checks passed.
See docs/DECISIONS.md ADR-022 and docs/V0_5_SHELL.md.

| Composition | Transition | Previous state comfortable width | Margin | Threshold |
| --- | --- | ---: | ---: | ---: |
| wide | D0 → D1 gaps | 754.91px | ≥16px | 48.25rem (772px) |
| wide | D1 → D2 padding | 730.91px | ≥16px | 46.75rem (748px) |
| wide | D2 → D3 brand icon | 690.91px | ≥16px | 44.25rem (708px) |
| wide | D3 → D4 account icon | 557.44px | ≥16px | 36rem (576px) |
| wide | D4 → D5 emergency | 421.44px | ≥16px | 27.5rem (440px) |
| wide | D5 → structural reflow | 391.78px | ≥16px | 25.5rem (408px) |
| portrait | D0 → D1 gaps | 981.67px | ≥16px | 62.5rem (1000px) |
| portrait | D1 → D2 padding | 965.67px | ≥16px | 61.5rem (984px) |
| portrait | D2 → D3 brand icon | 925.67px | ≥16px | 59rem (944px) |
| portrait | D3 → D4 account icon | 352px: Profile still fits one label line, stacked icon | 16px | 23rem (368px) |
| portrait | D4 → D5 emergency | 288px: primary labels fit ≤3 lines at 16px | 16px | 19rem (304px) |
| portrait | D5 → structural reflow | 288px: 51.2px slots before further narrowing | 0px; protective target floor | 18rem (288px) |

Wide uses C + 2×max(L,R) + 2G, plus the margin; outer padding is already excluded.
Portrait D0–D2 uses 5×max(slot width) + 4G, plus margin. After D3, text is intentionally
allowed to wrap; D4 prevents Profile from breaking within its label, and D5 prevents a fourth
primary-label line. Primary links remain visible. The full 16px text remains at typical
375px/390px portrait widths; D5 is reserved for the 320px reflow edge.

D0 item/region gap 0.75/1.5rem; D1 0.5/1rem. D0–D1 inline padding 0.75rem; D2+ 0.5rem.
D0–D4 font-size 1rem; D5 0.875rem. Targets always ≥44×44 CSS px. Thresholds are rem literals;
there are no viewport-width density breakpoints or runtime size measurements.

Approved height fallback: max-height 36rem (576px at the standard initial font size).
The severe 320px/200%-text fixture grows the portrait deck to 380px. Reserving a 128px main row plus up to 44px on the deck safe edge gives 552px;
576px includes a further 24px protective margin. The other vertical inset belongs inside
main and is counted once, rather than added to the deck. Tested insets are top44/bottom34. This conservative fallback also covers keyboard-reduced viewports.
At/below it, main has overflow:visible and document scroll owns the page. At larger heights,
the viewport grid/main is the single scroll root. Top/bottom placement still follows aspect ratio.

Developer measurement commands, from frontend/ with Astro dev running:

~~~powershell
# Use an installed Playwright, or point NODE_PATH at Codex's bundled Node packages.
$env:NODE_PATH = '<Node packages path returned by load_workspace_dependencies>'
$env:SHELL_BROWSER = 'chrome'
node scripts/measure-navigation.mjs
~~~

Raw measurement JSON and browser screenshots are generated in ignored test-results/.
