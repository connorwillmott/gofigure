# Go Figure avatar store review

With Node 24, run this from the repository root. No package install is needed.

```sh
node prototypes/avatar-store/review.cjs
```

Open [the local profile](http://127.0.0.1:8769/) and choose **Visit the avatar store**. Preview a pack, optionally enable Shiny Boost, then open it. Reveal all skips the animation. Equip a card or visit Collection. Use Reset demo to start over. Stop the server with Ctrl+C.

The demo starts with 1,080 synthetic XP. Opening spends the displayed amount once. Lifetime XP and level stay fixed. This origin's localStorage holds the demo balance, collection and equipped avatar. Use a fresh browser profile for a clean run. There is no sign-in, analytics, backend, real purchase or secure reward enforcement.

- `index.html` contains the profile shell. `store.css` and `theme.css` style the new controls.
- `packs.js` adds 42 SVG presets in memory. `store.js` handles inventory, odds, XP and reveals.
- `review.cjs` serves only the demo and the required existing profile CSS and preset renderer from `dist` on loopback. All prototype files stay outside the published directory.

Checked in Chromium at 375, 390 and 1280 px, including opening, Skip, refresh, double taps, equip, reduced motion and inventory depletion. Compared the storefront at both phone widths with the approved local mock. Physical iPhone Safari remains untested.
