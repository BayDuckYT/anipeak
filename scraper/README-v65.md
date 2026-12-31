# MahoraPeak Scraper v65

The v65 pipeline is the `npm start` entry point. It reads targets from `url.txt` by default, scrapes one configured source host, checks existing series/chapters, validates pages, and stores images in the configured R2 bucket.

## Safe preview

From the `scraper` folder:

```powershell
npm start -- --dry-run --limit=1
```

Preview mode is the default. It does not upload images or write to Supabase. If credentials are present it reads the matching series and chapters to report what would be new or repaired.

## Apply changes

After reviewing a preview, explicitly enable writes:

```powershell
npm start -- --apply --limit=1
```

Live mode requires `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, and the `R2_*` values listed in `.env.example`. It only handles URLs for `SCRAPER_BASE_URL`; put one series URL per line in `url.txt`. Do not run the legacy recovery scripts for a first production run.

## Controls

- `--limit=1` limits the run to one series.
- `--preview-chapters=5` bounds page-level preview requests.
- Pass explicit series URLs after the flags to override `url.txt`.
- `SCRAPER_DELAY_MS` controls the pause between chapter requests.
- `SCRAPER_PAGE_CONCURRENCY` is clamped to 1–5.
- `SCRAPER_SERIES_CONCURRENCY` controls how many different series are imported at once (clamped to 1–5; defaults to 2).
- `SCRAPER_MIN_PAGES` prevents incomplete/empty chapters from being saved.
- Existing complete chapters are skipped; incomplete chapters are updated only after replacement pages are successfully uploaded.

Keep `.env` local. If a real credential was ever committed or shared, rotate it; adding it to `.gitignore` does not erase Git history.

## MyAnimeList covers

The scraper searches Jikan (an unofficial MyAnimeList API) for a near-exact manga title match. When MAL returns a confident match, it prefers the English title and MAL cover. If MAL is unavailable, it searches Naver Webtoon's official catalog using the source title and listed alternate titles, accepting only an unambiguous near-exact result. Otherwise, it uses a verified artwork override or retains the source cover. Set `SCRAPER_MAL_COVERS=false` to disable the MAL lookup.

## Series detail backgrounds

The scraper looks for a wide series banner in the source page, then checks MyAnimeList manga pictures when a confident MAL match exists. If no wide image is found, it makes a softly blurred, series-specific background from the selected cover so detail pages do not remain blank. It stores a 3840×2160 WebP in R2 in the `series.hero_bg` field used by the site detail page. The output canvas is 4K; actual fine detail depends on the resolution of the original image. Set `SCRAPER_MAL_HERO=false` to skip MAL gallery lookups.

`artwork_overrides.json` can pin a verified official artwork page and English display title for a title when MAL does not contain it or its API is unavailable. Overrides are matched against the normalized exact source title and currently support official WEBTOON listing pages. When an existing series is matched by its source title, its title and slug are updated in place. Use `--artwork-only` with `--apply` to repair a series poster/background without importing chapters.

Jikan is community-run and unofficial, and it can rate-limit or be unavailable. The scraper logs lookup failures and falls back to the source cover/background where possible.

