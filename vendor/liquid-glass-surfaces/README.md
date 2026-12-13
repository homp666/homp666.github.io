# Liquid Glass Surfaces

Vendored from [CNDY1390/liquid-glass-surfaces](https://github.com/CNDY1390/liquid-glass-surfaces/tree/54c614cd24d541c73ecb4592ceee60645fbe4959) at `54c614cd24d541c73ecb4592ceee60645fbe4959`.

The native browser build includes the original JavaScript and CSS from
`src/glass/`. The geometry and both TypeScript entry points were compiled
with Node's `stripTypeScriptTypes` in transform mode. See [LICENSE](LICENSE)
for the Apache 2.0 terms.

[website/glass-demo.js](website/glass-demo.js) adapts the demo mount to
the four portfolio screens. The stage contains a sampling canvas and the
tab host, as in the [live demo](https://glass.cndy.dev/). The site paints
the active screen into that canvas and refreshes it on content changes.
Both wallpapers keep the demo's dark glass theme. The light wallpaper uses
the demo's orange accent (`#ffa056`), frost (0.65) and resolution (1.5).
The dark wallpaper uses blue (`#0A84FF`) and the library defaults.
The backdrop samples the same centered wallpaper crop and crossfade as the page.
CSS sets the responsive dimensions. The mount passes them to the native height and tabWidth
options and preserves the active screen on resize and theme changes.

See [resource credits](website/THIRD_PARTY_NOTICES.txt) and the
[Inter license](website/fonts/Inter-OFL.txt) for the demo assets.
