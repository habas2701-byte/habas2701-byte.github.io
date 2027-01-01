# Auron

[Open Auron](https://habas2701-byte.github.io/) · [Scheduled runs](https://github.com/habas2701-byte/habas2701-byte.github.io/actions)

A local-first iPhone web app. Speech recognition, speech synthesis, notes, financial tools and the reasoning lab run on your device. Internet research contacts public sources. No ChatGPT account, AI service or API key is needed. The speech packs include third-party models, with terms in the voice notices.

## Move an existing iPhone installation

1. From the **old icon** open **More → Settings and backup → Export backup**. Save the JSON privately in Files. Keep the old app and backup.
2. Open the link above in Safari. Tap **Share → Add to Home Screen**, then open the new icon. Safari and the Home Screen app can have separate storage.
3. In the new app, open **Settings and backup → Restore from a Genesis JSON file**. Choose the saved file. Check the preview and select **Replace workspace** only on the fresh installation.
4. Redownload English speech and use **Save voice offline** in playback settings. Permit the microphone if desired. Set up any voice shortcuts for the new site. Old links, voice patterns, download caches, separate study files, settings and the reasoning lab history are outside the ordinary workspace backup.
5. Check your notes and totals, ask “Independent study” and look for the public round number. Wait for **Offline ready** under Installation & updates. Test a launch in airplane mode, then reconnect. Keep a separate backup because iOS can reclaim website data.

## Learning and updates

A standard GitHub Actions runner builds and tests the app on changes to main, on manual runs and about every six hours at 02:27, 08:27, 14:27 and 20:27 UTC. It collects structured public facts from Wikidata using Wikipedia for discovery, tests planning methods and saves a bounded public checkpoint. No phone uploads or private study files enter the workflow. When a knowledge source is down, previous facts remain. The phone verifies planning tables, validates facts and uses its own reasoning code. Factual claims can be wrong.

The app retrieves new rounds on launch or resume and periodically while visible and online. App releases wait for the resting orb. Personal learning runs only while the device allows it. The scheduler cannot use phone apps, messages, credentials, microphone or private records. Keep private backups out of this public repository and don't host untrusted projects on the same origin. Public source providers can see search terms. The host can see normal requests for static files.

Under **Actions → Auron learning and updates**, check the latest run or use **Run workflow**. Schedules are best effort and GitHub can delay, skip or disable them, including after prolonged repository inactivity. Re-enable a disabled workflow there. Pause on the phone to stop local downloads. Disable the workflow to stop scheduled publishing. This project targets free public Pages and standard public runners. No paid runners or billing setup are required. Service terms and quotas can change.

## Build or recover

Use a dedicated HTTPS origin at its root. With Python 3, Node 24 and curl, run the following in a fresh copy. FFmpeg with Flite supports the full voice test suite.

```sh
python3 -B build.py --version 3.16 --sha256 608663d017fab5aedccda49c99a2a9e7afcc3396af4fb9fa8496244181c496be
node --test check.cjs reasoning.test.cjs expansion.test.cjs study.test.cjs background.test.cjs
node background.cjs
cp public-round.json dist/background.json
```

Serve only dist. Remove the generated dist/background.json before rebuilding. See [RELEASE.md](RELEASE.md) for additional tests. For a new release, pull the latest checkpoint before pushing code. Only publish reviewed code changes. A public round changes exercises and facts, never the app source. The optional private desktop study loop is separate from the public schedule.
