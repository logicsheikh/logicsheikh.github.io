# Contact worker

Cloudflare Worker that verifies Cloudflare Turnstile tokens for the contact form on `logicsheikh.github.io`.

## Endpoint

- `POST /` (also `POST /contact`) with `application/x-www-form-urlencoded` or `application/json`
- Requires a valid single-use `cf-turnstile-response` token with action `contact` and hostname `logicsheikh.github.io`
- CORS is limited to the origins in `ALLOWED_ORIGINS`

## Setup

1. Create the `TURNSTILE_SECRET` worker secret with the secret belonging to sitekey `0x4AAAAAAHKB98wxjD4G305K`.
2. Deploy with Wrangler 4.109 or later:
   ```sh
   wrangler deploy
   ```
3. Set the resulting `https://<worker>.<subdomain>.workers.dev` URL in `data-endpoint` on the `#contact-form` element in `index.html`.
4. Make sure the Turnstile widget allows `logicsheikh.github.io` (and `localhost` / `127.0.0.1` only for local development).

## Local development

```sh
wrangler dev --env dev
```

`contact-worker/.dev.vars` is ignored by git. Put `TURNSTILE_SECRET=...` there for local testing.

## Tests

```sh
npm test
```
