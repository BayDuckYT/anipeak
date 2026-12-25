# MahoraPeak Desktop

Windows desktop shell for the live MahoraPeak site, with a bundled offline library and chapter reader. The app opens the live site directly; if the site is unreachable, it falls back to the offline home screen.

## Development

```powershell
npm install
npm run desktop:dev
```

## Windows installer

```powershell
npm run desktop:build
```

The installer is written under `src-tauri/target/release/bundle/nsis/`. Building it on Windows requires the Microsoft C++ Build Tools (MSVC linker and Windows SDK) and WebView2. The NSIS bundle uses the current-user install mode.

Offline chapters are stored in the app's OS-managed app-data directory. Downloads are limited to the site's public R2 image host and are capped at 500 MB per chapter.

When the site is unavailable, the offline home screen shows the latest downloaded chapters with local page previews and one-click resume. The offline library supports searching and sorting by recent download, series title, chapter count, or storage size.

The live site security policy must include the Tauri IPC endpoints for the native download button to work. The corresponding `connect-src` additions are in the root site's `index.html` and `public/_headers`; deploy those site changes before using chapter downloads from the hosted site.
