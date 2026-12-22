# Deployment

The app runs on the server shared with Fitak, behind Fitak's edge Caddy (container `fitak-proxy`), which owns ports 80/443, TLS and every certificate. This repository brings its own stack and its own site block. Nothing in the Fitak repository changes.

```
internet ──443──▶ fitak-proxy (Caddy, Fitak repo)
                    │  imports /srv/edge-sites/*.caddy
                    ▼
            fitak-edge network ──▶ blood-checker:80 (static files, this repo)
```

| File | Role |
| --- | --- |
| `Dockerfile` | Node builds the app, a stock Caddy serves the files. |
| `docker-compose.yml` | One service, `blood-checker`. It publishes no ports and joins the external `fitak-edge` network. Its name must stay unique on that network. |
| `docker/app.Caddyfile` | The app's static server: cache headers and the content security policy. |
| `docker/edge/blood-checker.caddy` | Template for the edge drop-in. |
| `scripts/edge-site.sh` | Fills in `DOMAIN`, writes `/srv/edge-sites/blood-checker.caddy`, validates it inside `fitak-proxy`, then reloads. If validation fails it restores the previous file. |
| `.env` (from `.env.example`) | `DOMAIN`. Only the script reads it. |

There is no database, no secret and nothing to back up: results stay in each user's browser.

## Prerequisites (once)

- The Fitak edge is running. `./devops.sh deploy edge` in the Fitak checkout creates the `fitak-edge` network and `/srv/edge-sites`.
- `/srv/edge-sites` is writable by the deploy user: `sudo chown "$USER": /srv/edge-sites`.
- DNS: an `A` record (and `AAAA` if the server has IPv6) for `DOMAIN` points at the server. The edge gets the certificate on the first request.

## First deploy

Next to the Fitak checkout:

```bash
git clone git@github.com:jace3k/blood-result-checker.git && cd blood-result-checker
cp .env.example .env            # set DOMAIN
docker compose up -d --build    # build and start blood-checker on fitak-edge
scripts/edge-site.sh install    # route DOMAIN through the edge
curl -fsSI https://<DOMAIN>/    # HTTP/2 200
```

Results are stored in the browser per hostname. Changing `DOMAIN` later hides everything people saved under the old one.

## Updates

```bash
git pull && docker compose up -d --build
scripts/edge-site.sh install    # only if the template or .env changed
```

People who have the app open see "A new version is ready" in a banner at the top; the update waits for their tap.

## Taking it down

`scripts/edge-site.sh remove` takes the domain off the edge, `docker compose down` stops the container.

## Logs

```bash
docker compose logs -f blood-checker   # the app
docker logs -f fitak-proxy             # the edge (TLS, routing), shared with Fitak
```
