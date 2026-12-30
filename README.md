# WorldPulse

WorldPulse is a personal daily world-news briefing. It collects RSS headlines, groups similar reports, summarizes them with a local language model when available, and publishes an interactive 3D Earth dashboard. A GitHub Actions workflow can publish the dashboard and send the briefing to your Telegram chat each morning.

The included edition contains **fictional sample data** for exploring the interface. Generating an edition replaces it with real headlines.

## What you can do

- Drag the globe to rotate it, scroll or use the buttons to zoom, and select a marker to open a story.
- Filter by topic, search headlines and sources, or choose an earlier edition.
- Switch between approximate locations mentioned in headlines and configured publisher headquarters.
- Expand a story to open its original sources.
- Receive a compact Telegram briefing with links and the dashboard URL.

The map uses country-level coordinates from a local lookup. A headline can mention a country without the event happening there, so markers are approximate. Unrecognized places remain unmapped. Publisher headquarters are configured separately and can differ from reporting locations.

## How it works

1. Python fetches the configured RSS feeds and keeps articles from the last 30 hours.
2. It removes duplicate URLs, groups similar headlines, and selects up to ten stories across topics.
3. The local DistilBART model helps select source sentences for the ten highest-ranked stories when available. An optional OpenAI API key takes precedence and lets the model select and edit up to ten stories from 25 candidates. If neither model is available, or a model fails, the pipeline uses feed headlines and descriptions.
4. The pipeline writes a latest edition, a dated archive, and an index for the dashboard. It records selected article IDs in a local state file.
5. React and Three.js render the static dashboard. GitHub Pages hosts the built site.
6. The workflow sends the edition to Telegram after a successful deployment and records delivery status.

Summaries are based on RSS descriptions, which may be incomplete. Ranking and location matching are heuristics. Read the linked reporting for context and verify important claims.

## Run locally

Install Python 3.11 or newer and Node.js 22 with npm. Open a terminal in this project folder.

### Windows PowerShell

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci --prefix dashboard
npm.cmd run dev --prefix dashboard
~~~

Open the local URL printed by Vite. The sample edition works without credentials.

### macOS or Linux

~~~bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci --prefix dashboard
npm run dev --prefix dashboard
~~~

### Generate a real edition

In a second terminal, from the project folder:

~~~powershell
.\.venv\Scripts\python.exe worldpulse.py generate
.\.venv\Scripts\python.exe worldpulse.py preview
~~~

On macOS or Linux, use .venv/bin/python in place of the Windows interpreter path. The generate command contacts the configured RSS sources. The preview command prints the Telegram text without sending anything. Refresh the dashboard to see the new edition.

Generation uses the current UTC date. Running it again on the same UTC date reuses the existing edition so an ordinary retry does not replace the briefing. To regenerate intentionally, first preserve any edition you want to keep, then adjust the corresponding latest edition, archive and state entries. Normal daily operation does not require this.

## Local AI summaries

The GitHub workflow installs the CPU runtime and downloads a pinned, approximately 285 MB DistilBART news summarization model from Hugging Face. It caches the model for later runs. This requires no paid API key. The model helps rank sentences from each feed description, and the published summary retains the original sentence wording. Model downloads or runtime installation can fail, in which case the pipeline falls back to feed descriptions. Review summaries against their linked sources.

For local use, install the optional runtime and download the model from the project folder.

~~~powershell
npm.cmd ci --prefix ai --no-audit --no-fund
.\.venv\Scripts\python.exe local_ai.py
~~~

The model is stored under `models/` and is excluded from Git. Node.js 22 and Python 3.11 are recommended. Generation reuses an existing edition for the same UTC date.

## Optional OpenAI summaries

Set the environment variable OPENAI_API_KEY before running generate. Optionally set OPENAI_MODEL to a compatible chat-completions model. The default is gpt-4o-mini. API usage can incur charges. Check the provider's current pricing and account limits before enabling it.

The model receives headlines and short feed descriptions. The application retains source links from the collected records. AI output is validated for expected story IDs and categories, but factual accuracy still needs human judgment.

Without a key, WorldPulse uses the local model when available and otherwise remains functional in headline mode.

## Set up Telegram

1. In Telegram, message @BotFather and create a bot with /newbot. Keep the bot token private.
2. Open your new bot and send it a message. A bot cannot start a private conversation with you.
3. Use the Telegram Bot API getUpdates method to find the chat.id for your message. The Telegram Bot API documentation explains the method and response format.
4. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in your local environment, or add them as GitHub repository secrets for automation.
5. Optionally set DASHBOARD_URL for local delivery. The deployed workflow supplies its Pages URL automatically.

After generating a real edition and setting the variables, the following command sends it to the configured chat:

~~~powershell
.\.venv\Scripts\python.exe worldpulse.py deliver
~~~

Messages are split at story boundaries when needed. A completed edition is skipped on a repeat run. If a prior send was interrupted, inspect the chat before using deliver --force, since a retry can duplicate messages.

## Publish with GitHub Actions

1. Create a GitHub repository and push this project's contents, including .github/workflows/daily.yml and dashboard/package-lock.json, to its default branch.
2. In the repository's **Settings → Pages**, choose **GitHub Actions** as the publishing source. Pages availability depends on your plan and repository visibility.
3. In **Settings → Secrets and variables → Actions**, add the repository secrets TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID. Add OPENAI_API_KEY if you want AI summaries. You can optionally add an Actions variable named OPENAI_MODEL.
4. Open **Actions → WorldPulse daily edition → Run workflow** to test the setup. The workflow builds the site, saves the edition and state to the default branch, deploys Pages, and sends Telegram when configured.
5. Open the deployment URL shown in the workflow result. Check the Telegram chat and workflow logs for the first run.

The default cron is 25 2 * * * in UTC, which is 7:55 AM IST. Edit .github/workflows/daily.yml to change it. GitHub may delay or drop scheduled runs, particularly at busy times. A manual run is available. Scheduled workflows run on the default branch, and public repositories can have schedules disabled after 60 days of inactivity.

The workflow commits generated data to the default branch. Repository rules must allow these workflow commits. If a run fails to push or deploy, inspect the run before retrying. A failed deployment leaves the previous published site in place.

**Visibility and cost** — A Pages site is generally public even when its source repository is private. Check your plan and publication settings before publishing personal material. Standard public-repository Actions runners are free, while private-repository usage draws on plan allowances. LLM calls may cost money. Telegram delivery is optional.

## Customize

| File | Purpose |
| --- | --- |
| config/feeds.json | Feed names, URLs, and default topics |
| config/places.json | Country aliases, approximate coordinates, and regions |
| config/publishers.json | Publisher names mapped to headquarters countries |
| dashboard/src/types.ts | Topic labels and colors |
| dashboard/src/style.css | Dashboard appearance and responsive layout |
| .github/workflows/daily.yml | Schedule, build, deployment, and delivery |
| dashboard/public/data/ | Published editions and archive index |
| data/state.json | Generated collection and delivery state |

Add feeds only where their terms permit your intended use. The initial source list has several feeds from the same publishers and does not cover every region equally. Add regional sources to improve coverage. Keep publisher names consistent with the headquarters mapping.

## Tests and production build

~~~powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
npm.cmd run build --prefix dashboard
npm.cmd run preview --prefix dashboard
~~~

The build writes dashboard/dist. On macOS or Linux use the equivalent Python and npm commands shown above. For a custom static host subdirectory, set VITE_BASE_PATH to the path including its trailing slash before building.

## Troubleshooting

- **No new articles:** check feed availability and dates. The collector skips previously selected URLs and keeps the previous edition if it cannot find new articles.
- **Some feeds fail:** the dashboard shows partial coverage. Check the workflow logs and update the feed list if needed.
- **No AI summaries:** check whether the API key and model are configured. API failures fall back to headline mode.
- **No Telegram message:** confirm you have contacted the bot, the chat ID is correct, and both secrets are set. Check the delivery step in Actions.
- **Globe unavailable:** the story list remains usable if WebGL is unavailable. Try a browser with 3D graphics support.
- **Missing or misplaced marker:** locations are matched from headline mentions against config/places.json. Add an alias where appropriate or leave ambiguous locations unmapped.
- **Missed morning update:** inspect the Actions run history and manually trigger the workflow. A completely missed schedule needs an independent monitor for immediate detection.

## Project layout

~~~text
worldpulse.py             Collection, editorial processing, and delivery
config/                   Feeds and geographic lookup tables
dashboard/                React, TypeScript, and Three.js application
dashboard/public/data/    Latest edition and daily archives
tests/                    Offline Python tests
.github/workflows/        Daily automation and Pages deployment
~~~
