# hompkit

Apps for Windows and Android TV. Created by [homp666](https://github.com/homp666).

[Visit hompkit](https://homp666.github.io/)

Serve the repository root over HTTP for a local preview. The [Apps catalog](https://homp666.github.io/#apps) links to individual pages for [HompCord](https://homp666.github.io/hompcord.html) and Flow TV Launcher.

Settings save language, theme and seasonal effects on this device. Midnight is the default blue theme. Sapphire uses violet waves and lavender accents.

Snow uses [snow-fx](https://github.com/Alphaproject1998/snow-fx) under its [MIT license](./vendor/snow-fx/LICENSE).

Navigation and filters use [Liquid Glass Surfaces](./vendor/liquid-glass-surfaces/README.md).

Press Ctrl+K or Cmd+K to search. Settings, the mobile menu and Spotlight share [liquid-glass-react](https://github.com/rdev/liquid-glass-react). Navigation uses the WebGL lens with a translucent backing. Touchscreen update filters and the navigation fallback use DOM rendering with the original spring engine. The browser bundle is built from `vendor/spotlight/mount.jsx` with liquid-glass-react 1.1.1, React and React DOM 19.3.1. See [licenses](./vendor/spotlight/LICENSES.txt).

```sh
esbuild vendor/spotlight/mount.jsx --bundle --format=esm --minify --legal-comments=none --outfile=vendor/spotlight/glass.js
```

Donation marks come from [TON media assets](https://www.ton.org/media) for Gram and [Cryptocurrency Icons](https://github.com/spothq/cryptocurrency-icons) for BNB and USDT.
