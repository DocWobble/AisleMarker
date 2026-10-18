# Listing assets

The listing logo and composer icon were derived deterministically from the first white “A” glyph in [`wordmark.svg`](../../src/aislemarker/web/static/wordmark.svg). The exporter extracts the glyph rectangles whose starting x-coordinate is below 50, preserves their geometry and the existing brand colors, places them on a 96×96 dark-green square, applies the requested `translate(.55 -13.75) scale(1.3)` transform, and reuses the existing 3-unit inset, 12-unit rounded border with 4-unit stroke. Adjacent rectangles are emitted as one compound path to avoid raster hairlines.

Generated package files:

- [`logo.svg`](../../submission/aislemarker/assets/logo.svg): vector source.
- [`logo.png`](../../submission/aislemarker/assets/logo.png): 512×512 PNG, 9,112 bytes, SHA-256 `046b99326b4d8c237c4e5be1670e7b4bc48c74e166afc416ee5f47a0f2e912a1`.
- [`composer.png`](../../submission/aislemarker/assets/composer.png): 64×64 PNG, 1,904 bytes, SHA-256 `643253f8ab2f50a62ace202f081417bc2f76fb5a4ebbbbdea8ab53e271d681d4`.

The package manifest points `logo` and `composerIcon` to the corresponding PNGs. Re-running `python3 scripts/export_listing_icons.py` twice produced identical SHA-256 hashes. PNG format, dimensions, size bounds (5 MiB logo, 10 KiB composer), and manifest-relative path containment were checked locally. This verifies the generated files only; no user visual approval, portal acceptance, deployment, or publisher identity verification is claimed.
