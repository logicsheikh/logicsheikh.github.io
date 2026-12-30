# logicsheikh.github.io

Personal site of Likhon Sheikh: https://logicsheikh.github.io

## Pages

- `index.html` — home, projects and contact
- `copyright/` — copyright notice and protected photo gallery
- `copyright-policy.html` — ownership, permission and DMCA/takedown policy
- `privacy.html` — privacy policy
- `terms.html` — terms of use
- `404.html` — custom not-found page
- `style.css` — shared styles for every page
- `assets/fonts.css` — self-hosted Manrope font (SIL OFL, license in `assets/fonts/OFL.txt`)
- `robots.txt`, `sitemap.xml`, `llms.txt`, `llm.txt`, `humans.txt`, `security.txt`, `.well-known/security.txt`
- `contact-worker/` — Cloudflare Worker that verifies Turnstile tokens for the contact form
- `contact.js` — contact form and Turnstile widget handling

Every HTML page includes the Google Search Console verification meta tag and the DMCA site verification meta tag. The verification token file for DMCA is `dmca-validation.html`.

## Contact form

The form on `index.html` uses Cloudflare Turnstile (sitekey `0x4AAAAAAHKB98wxjD4G305K`). Deploy `contact-worker/` with Wrangler 4.109 or later, then set `data-endpoint` on `#contact-form` in `index.html` to the deployed worker URL. See `contact-worker/README.md`.

## Adding a photo

Upload a JPG, PNG or WebP file to `copyright/`. The **Protect photos** action then:

1. removes existing metadata, including location
2. writes copyright and contact metadata
3. renames the file to `likhonsheikh-NNN`
4. adds it to the gallery

Only upload photos you own and have permission to publish.
The original upload stays in git history, so turn off camera location tagging.

Photos are all rights reserved. See `copyright/LICENSE.txt` and
`copyright-policy.html`.
