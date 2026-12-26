# hompkit

Apps for Windows and Android TV. Created by [homp666](https://github.com/homp666).

[Visit hompkit](https://homp666.github.io/)

Serve the repository root over HTTP for a local preview. The [Apps catalog](https://homp666.github.io/#apps) links to individual pages for [HompCord](https://homp666.github.io/hompcord.html) and Flow TV Launcher.

Settings save language, theme and seasonal effects on this device. Midnight is the default blue theme. Sapphire uses violet waves and lavender accents.

Snow uses [snow-fx](https://github.com/Alphaproject1998/snow-fx) under its [MIT license](./vendor/snow-fx/LICENSE).

Navigation and filters use [Liquid Glass Surfaces](./vendor/liquid-glass-surfaces/README.md).

The mobile More button and menu use GlassButton and GlassPopover from [lore-glass](https://github.com/Simonstorms/lore-glass/tree/a53b95c656d0af05996079827ddf0f8a1c4fc7a3). Settings uses GlassSurface behind its native form. The scoped styles in `vendor/lore-glass/home.css` supply the components' layout. See [licenses](./vendor/lore-glass/LICENSES.txt).

To rebuild, use the linked checkout as `lore-glass` with React and React DOM 19.3.1, @base-ui/react 1.9.0, clsx 2.1.1 and tailwind-merge 3.7.0 installed in the module search path. Refresh the license file if dependencies change.

```sh
esbuild vendor/lore-glass/mount.jsx --alias:@=./lore-glass/src --jsx=automatic --bundle --format=esm --minify --legal-comments=none --outfile=vendor/lore-glass/glass.js
```

Press Ctrl+K or Cmd+K to search. Spotlight uses [liquid-glass-react](https://github.com/rdev/liquid-glass-react). The browser bundle is built from `vendor/spotlight/mount.jsx` with liquid-glass-react 1.1.1, React and React DOM 19.3.1. See [licenses](./vendor/spotlight/LICENSES.txt).

```sh
esbuild vendor/spotlight/mount.jsx --bundle --format=esm --minify --legal-comments=none --outfile=vendor/spotlight/glass.js
```

Donation marks come from [TON media assets](https://www.ton.org/media) for Gram and [Cryptocurrency Icons](https://github.com/spothq/cryptocurrency-icons) for BNB and USDT.
