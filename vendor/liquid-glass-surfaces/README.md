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
The module follows the site's explicit dark or light theme with a blue accent.
The backdrop samples the same centered wallpaper crop and crossfade as the page.
CSS sets the responsive dimensions. The mount passes them to the native height and tabWidth
options and preserves the active screen on resize. Resolution, frost, optics
and motion use the library defaults.

See [resource credits](website/THIRD_PARTY_NOTICES.txt) and the
[Inter license](website/fonts/Inter-OFL.txt) for the demo assets.
