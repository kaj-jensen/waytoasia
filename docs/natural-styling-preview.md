# Retired natural-theme pilot

The light-navigation and olive-accent pilot was retired on 17 December 2026. All localized homepages, the Thailand destination hub and Northern Table, Southern Sea now use the shared site palette, navigation, serif display typography and footer from `BaseLayout` and `global.css`.

Homepage layout rules live in `src/styles/home.css` under `.home-page`; they do not redefine the design tokens or the shared header and footer. The original homepage photography and existing video controls remain in `NatureHero`.

The prior pilot remains available in Git history. Do not restore the `natural` layout prop or its alternate theme stylesheet when editing these pages.
