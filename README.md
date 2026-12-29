# Kaizoku Systems

Kaizoku Systems is a private workspace for manually backtesting XAUUSD (gold), reviewing the Asia → DR/IDR → ZMB setup, and keeping a trade journal. It combines a candle replay chart with strategy checklists and statistics so the trader can review decisions over time.

## What you can do

- Download or import XAUUSD candles, choose a replay start, and step through price action at your own pace.
- Review Asia, DR and IDR ranges, mark levels, and record your own structure, zone, rejection and ZMB observations. The chart starts with fewer range lines; additional lines remain available in Chart indicators.
- Draw levels, trend lines, rectangles, Fibonacci retracements and parallel channels on the replay chart. Edit drawing color, width, line style and fill opacity; drawings and indicator scripts are mirrored to your signed-in workspace database and included in complete backups.
- Use the chart-side drawing toolbar, navigation controls, and FX Replay JavaScript or Pine Script v5/v6 upload and paste. Scripts run in a browser worker against up to 1,500 visible candles; the renderer supports price-chart plots, lines, boxes and labels.
- Plan stops and targets, simulate positions during replay, and record entry, stop, target and exit with the trade.
- Explore win rate, net R, expectancy, drawdown, weekday, month, UTC entry-time, confluence and 10:00 New York open results.
- Read local rule-based pattern summaries from your journal. They use saved records in the browser and do not require a paid AI API key.
- Save replay sessions, chart settings, strategy versions and workspace backups.
- Sign in with Google or an optional password to access the private workspace.

The trader makes the setup and entry decisions. The strategy review provides prompts and candle observations. It does not place live orders or automatically validate the ZMB formula. The indicator renderer is an overlay on the price chart; separate panes, tables, fills and shape markers are not yet supported. PineTS compatibility is partial, and the FX Replay JavaScript adapter implements the indicator, input-default, OHLC/time, trendLine and rectangle APIs used by these indicators. Scripts that use other APIs may need changes.

## License

Kaizoku Systems is distributed under the GNU Affero General Public License v3.0 (AGPL-3.0). This free license applies to the complete app source. Pine execution uses PineTS by LuxAlgo under AGPL-3.0; its license is available in the app under Chart indicators → Pine scripts and at [`public/licenses/PINETS-LICENSE.txt`](public/licenses/PINETS-LICENSE.txt). See the [PineTS source and documentation](https://github.com/LuxAlgo/PineTS). PineTS is not affiliated with or endorsed by TradingView.

## How it was built

| Component | Technology | Role |
| --- | --- | --- |
| Web application | Next.js 16, React, TypeScript | Pages, sign-in, server routes and deployment |
| Chart | TradingView Lightweight Charts | Local candlesticks, drawing tools and navigation |
| Pine runtime | PineTS by LuxAlgo, in a Web Worker | Runs supported Pine v5/v6 scripts against local replay candles |
| Workspace interface | HTML, CSS, browser JavaScript | Replay controls, checklists, journal and analytics |
| Storage | PostgreSQL on Neon | Production candles, trades, chart drawings, indicator scripts, account preferences and saved sessions |
| Local development | SQLite | Optional database when no development `DATABASE_URL` is set |
| Authentication | Google OAuth, signed cookies | Owner sign-in and private API access |
| Hosting | Vercel | Runs the Next.js application from the GitHub repository |

The browser loads the authenticated workspace and requests candles from Next.js API routes. Those routes read and write PostgreSQL in production. Historical downloads are saved in the database, and the replay reveals candles as you advance. The first signed-in load copies existing `kaizoku-*` browser settings, drawings and scripts into that user's database record; subsequent edits sync automatically. Strategy reviews and journal entries are stored separately from the market data.

### Inviting friends

Google sign-in is restricted to `GOOGLE_ALLOWED_EMAIL` and the optional comma-separated `FRIEND_EMAILS` allowlist. Add invited addresses as Vercel server-side environment variables and redeploy. Each Google identity gets a private namespace for trades, journal records, settings and backups. Friends can use the shared candle history, but only the owner can import candle data. Password sign-in remains the owner's workspace. Existing owner records and candle history are kept in place.

To check isolation, start the app with `SESSION_SECRET`, `GOOGLE_ALLOWED_EMAIL` and at least two test addresses in `FRIEND_EMAILS`, then run `npm run test:isolation` against that development server. It creates uniquely named temporary records and removes them afterward. Do not point this check at production.

The supplied interactive preview is [available here](https://kaizoku-systems-krin.vercel.app). The visual direction uses a deep navy workspace, warm gold highlights, compact trading panels, and responsive layouts. The analytics screen uses inline SVG charts and derives its figures from your saved journal trades.

## Getting started

Use Node.js 22 and npm. Clone the repository, then run the following from its root.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

On PowerShell, use `Copy-Item .env.example .env.local` for the copy step. Configure `SESSION_SECRET` and either Google sign-in or `APP_PASSWORD` in `.env.local` before signing in. See the authentication instructions below. Open `http://localhost:3000`.

For local SQLite, remove the example `DATABASE_URL` value or leave it empty. For a production-style local database, replace it with a valid PostgreSQL connection string. Run `npm run build` to check the production build.

## Manual backtesting workflow

1. Open **Gold replay → Download Dukascopy history**.
2. Choose **EV Trading Labs · free Dukascopy-derived M5** and select a closed-year date range. Keep the tab open while candles are saved.
3. Select **M5 candles**, choose a UTC replay start, and click **Load start**.
4. Use **Step forward** or **Play**. Review the Asia break, DR/IDR close, structure, pullback and rejection yourself.
5. Save a strategy review or record a trade. Open **Analytics** to review the journal statistics.

The free source is a third-party aggregation of Dukascopy ticks. Its current year requires a provider account, and M5 bars do not reveal the order of price movements within each candle. See **Data and replay** for source limitations and optional imports.

## Hosting

1. Import this GitHub repository into Vercel as a Next.js project. Use Node.js 22.
2. Add **Neon Postgres** from the Vercel Marketplace and connect it to the project. Set `DATABASE_URL` to the pooled connection string if the integration has not supplied it.
3. In Vercel Environment Variables, set `SESSION_SECRET` to a random secret of at least 32 characters. Configure Google sign-in below or set `APP_PASSWORD` to a unique password of at least 16 characters for password login. Set variables for each environment you use, then redeploy.
4. Open the deployment and sign in. Tables are created on first database access. The app refuses to use local SQLite in production.

Generate a random secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Keep all credentials out of Git. Preview environments should use a separate Neon branch and their own secrets.

The login is designed for one owner. Sessions use signed, HttpOnly, SameSite cookies and a seven-day expiry. Mutation routes check the request origin, and password login attempts are rate limited in the database. Rotate `SESSION_SECRET` to invalidate existing sessions. Google sign-in can replace the password fallback by leaving `APP_PASSWORD` empty. A multi-user service would require per-user data ownership and authorization.

## Google sign-in

1. In Google Cloud Console, configure the OAuth consent screen and create an OAuth client of type **Web application**. For a testing app, add your Google account as a test user.
2. Add the exact authorized redirect URI `https://YOUR-VERCEL-DOMAIN/api/auth/google/callback`. For local development, add `http://localhost:3000/api/auth/google/callback` as well.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` and `GOOGLE_ALLOWED_EMAIL` in Vercel Environment Variables. The redirect URI must match the registered URI. Set `GOOGLE_ALLOWED_EMAIL` to your Google account email and keep `SESSION_SECRET` configured.
4. Redeploy and select **Continue with Google**. The first verified sign-in registers the owner by Google's stable subject ID. Later sign-ins must match that ID and the configured email.

For local testing, put the same variables in `.env.local` and use the localhost redirect URI. Never commit the client secret. Existing workspace data remains private to the owner. Changing the owner requires an intentional update to the `google_accounts` record as well as the allowlist.

## Local development

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Set the two authentication variables in `.env.local`. Leave `DATABASE_URL` unset for the development-only SQLite database, or set a Neon connection string to use Postgres locally. Open http://localhost:3000. Run `npm run build` to check the production build. Production runtime requires Postgres.

## Import your existing Replay Companion data

The repository contains no personal database, screenshots or credentials. To migrate the original local workspace, export it with Python 3. Stop the old app first if you want a fixed snapshot.

```bash
python scripts/export-local.py --source "/path/to/replay-companion"
```

This writes `.local-import/workspace.ndjson`, which is ignored by Git. To import into the development database, run

```bash
npm run db:import -- .local-import/workspace.ndjson
```

For Neon, set `DATABASE_URL` in your local `.env.local` to the intended database and explicitly confirm the import

```bash
npm run db:import -- .local-import/workspace.ndjson --yes
```

Matching IDs and candle timestamps are updated. Back up the target first. The Workspace storage download produces the same NDJSON format and can be imported with the same command. Keep exports private. Neon backups and retention depend on your plan.

## Data and replay

Postgres stores candles, download status, journal entries and screenshots, strategy reviews, layouts, settings, sessions, test runs, drawings and indicator scripts. Screenshots are stored in the trade data for this personal workspace. New uploads are limited to 2 MB. For larger collections, move images to private object storage.

Historical downloads run one day at a time while the browser remains open. Provider availability and terms apply. Cached days are skipped. Pine scripts, their outputs, and uploaded JavaScript indicators are stored in the signed-in user's workspace database. Indicator scripts and strategy logic are served only after sign-in.

### Free closed-year XAUUSD M5 downloads

Choose **EV Trading Labs · free Dukascopy-derived M5** in the download panel. The provider lists closed-year M5 files without registration at [its data catalogue](https://evtradelabs.com/data). The app downloads the public yearly gzip files, selects bid OHLCV candles within the requested UTC dates, and saves missing bars in batches. No AWS account or card is required for this source. The current year and M1 require a provider account and are not supported by this integration.

The provider describes the data as aggregated from Dukascopy ticks. It is a third-party dataset and may differ from Dukascopy's own candles. The provider describes it as educational data and gives no accuracy guarantee. Review its terms before redistribution. Existing M5 candles are preserved, so importing into a mixed dataset can combine sources. Vercel and Neon usage limits still apply.

### Optional Dukascopy S3 downloads

Dukascopy documents a [Requester Pays S3 archive](https://wiki.dukascopy.com/en/development/data-export/). Access requires an AWS account and can incur AWS request and data-transfer charges. This option is disabled until credentials are configured and requires explicit charge consent for each download. It has not been verified against a live AWS account.

Create a dedicated AWS IAM user or role with read-only access to `arn:aws:s3:::cfg-public-proper-wallaby/XAUUSD/*` (`s3:GetObject`). `s3:ListBucket` on the bucket may also be needed to distinguish missing dates from access denial. Review AWS billing and set a budget alert before downloading years of data. Use the least-privileged credentials available.

Set these **server-side** Vercel Production environment variables and redeploy. Never commit or share their values.

```text
DUKASCOPY_AWS_ACCESS_KEY_ID
DUKASCOPY_AWS_SECRET_ACCESS_KEY
DUKASCOPY_AWS_SESSION_TOKEN   (only for temporary credentials)
```

In Gold replay, open **Download Dukascopy history**, choose **Dukascopy S3 · AWS Requester Pays**, acknowledge the charges, and start with one weekday. S3 daily ticks are aggregated into bid OHLC candles. Volume is the sum of the recorded bid volumes and is not exchange-traded gold volume. Check sample prices and dates before using a large range. Temporary credentials expire and must be refreshed. Actual availability depends on AWS permissions and the archive contents.

## Project structure

- `app/` — Next.js pages and authenticated route handlers
- `lib/` — authentication, database, history import and export
- `src/workspace.html` and `src/legacy/` — preserved replay interface and chart engine
- `scripts/` — data migration and verification utilities

The original Replay Companion remains separate. `scripts/sync-legacy.mjs` can refresh the preserved interface from it, applying the hosted history and branding adaptations.
