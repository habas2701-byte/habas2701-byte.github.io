# Auron Home Screen releases

Keep this installation, its origin, manifest ID, scope and storage keys stable. The installed icon fetches updates from this origin. The public build contains only reviewed application files. The private desktop service and original Jarvis deployment are separate.

1. Complete and test the new offline release in the bundled engine directory. Verify its published standalone SHA-256 from the release checksums before packaging. The original source for this version is listed in release-source.json.
2. Run `python3 -B build.py --version VERSION --sha256 VERIFIED_SHA256` here. Use `--project PATH` for a different source folder. The build checks the embedded script hash and fails when the source format changes. Review newly introduced network calls, storage migrations and any new models before publishing.
3. Run `node --test check.cjs orb.test.cjs speech.test.cjs wake.test.cjs assistant.test.cjs study.test.cjs reasoning.test.cjs expansion.test.cjs background.test.cjs expansion.test.cjs` with Node 22 or later. Use FFmpeg with Flite for speech fixtures. The tests cover recognition, task selection, offline launch, an interrupted download, content integrity, reuse of local files and switching releases at rest. Test the live UI as well.
4. Push to main. The Pages workflow builds dist and adds the verified public exercises before publishing. Never publish private records, user backups, local services, credentials or desktop artifacts. Confirm the origin serves the new release.json and sw.js and check the installation status at the orb.

Local edits alone cannot reach a phone. After publication the app checks on launch, reconnect, foreground and every minute while visible. It waits for the resting orb to reload. iOS controls scheduling when closed and can evict website storage. Export a backup from Settings before removing the icon, clearing data or switching devices.

## Orb interaction

The iPhone Site bundles orb.css, orb-tasks.js, orb-voice.js and orb-ui.js into the verified offline release. Keep the original standalone archive separate. Check that the first tap offers offline voice and a composer. The More menu offers the previous subject map and the complete tool list. Keep the task allowlist read-only. The separate advanced Deep Research form keeps its manual review.

To try a custom voice task, submit a supported request such as “Plan my next 25 minutes”, select Voice shortcuts from More and record the same short phrase three times. The chosen request stays fixed. At most three custom requests are stored alongside ten built-in tasks. The mic stops before each action, on cancellation and when the page is hidden. The device-only voice key is cleared by Clear this workspace. Test genuine speech with an iPhone separately from synthetic audio fixtures.

## English conversation

Tap the orb to enable English, tap the microphone to speak again or use More to choose Voice settings. Type instead keeps the composer available. Spoken input never enters the general command dispatcher. A reminder draft needs an explicit Save tap and only alerts in the open app.

The site serves a free, pre-trained Vosk US English speech-to-text model and a modified Vosk Browser WebAssembly decoder. They only transcribe. Auron handles planning, follow-ups, decisions and speech synthesis. There are no provider keys, model servers or platform dictation fallbacks. Speech credits and license terms are shipped in VOICE-NOTICES.txt.

Enable voice downloads about 45 MB once. Speech assets have a separate cache so they need no new download when the app shell updates. Every part is checked against the embedded SHA-256 manifest before use, even on offline startup. A missing part needs a connection to restore. The site stores only the public assets and voice preferences for this mode. Audio frames live in memory during the turn. The transcript stays in this conversation until it closes unless the user chooses to save something. Remove voice in Voice settings clears the offline speech pack.

Pause to submit a question. Brief follow-ups are optional. Auron waits up to eight seconds for a follow-up to start, for a maximum of five additional turns. One turn is limited to 24 seconds. Tap the orb to end the session. Leaving the app closes the microphone. Tap a transcript to edit. Uncertain speech goes to review. Confident transcription errors are still possible, especially with proper names, numbers, accents and background noise.

The checked-in dist/voice assets, speech-runtime.js and voice-pack.json allow ordinary builds without any downloads. To reproduce them from original distributions, run the following command and then the standard build. prepare_voice.py validates both upstream hashes before reading package data. It removes network loaders and code generation from the bindings. The app allows WebAssembly compilation and continues blocking JavaScript string evaluation.

    python3 -B prepare_voice.py /path/to/vosk-browser-0.0.8.tgz /path/to/vosk-model-small-en-us-0.15.zip

The upstream packages are available from https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz and https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip. The English pack files live under dist/voice. Only the engine and model code/data in the manifest can be loaded. The dedicated worker gets verified buffers directly from the page. Test by enabling English once, returning to the resting orb after offline setup, reopening in airplane mode, asking a planning question, changing the time and cancelling. Check actual microphone input and playback on iPhone separately.
## Hey Auron on iOS 18 and later

Open /#hey-auron or More → Hey Auron on the iPhone. The resting orb stays unchanged.

* Quick answers. Copy the generated Auron.js into the free Scriptable app and save it as Auron. Create Ask Auron in Shortcuts with Dictate Text (English, stop after a pause), Scriptable’s Run Script (Auron, Parameter set to Dictated Text, Run in App off if shown), then Speak Text using the result and an installed voice. For a clock and battery briefing without dictation, skip Dictate Text and leave the parameter empty. Run once unlocked. Voice feedback here comes from the chosen Shortcuts voice. Recopy the script to update it.
* Full orb. Enable English speech and test the microphone in regular Safari. Generate a private link in that same browser under Hey Auron → Full orb. In Shortcuts, create Open Auron with URL and Open URLs. Paste the private link in URL. Keep it private. Safari and the Home Screen icon may have separate storage. Use Revoke link, Remove voice or clear the workspace to invalidate it in the browser that issued it.
* In Settings → Accessibility → Vocal Shortcuts add the saved shortcut directly and train the phrase Hey Auron. Pick one shortcut for that phrase. Apple handles the wake phrase on device and can show a constant microphone indicator. Disable Vocal Shortcuts there to stop it. Other people can trigger it. Apple can require an unlock, Safari may require a tap, and system Dictation can go online. Test in Airplane Mode with Wi-Fi off, both unlocked and locked. There is no background web microphone.
* For foreground use only, enable English and choose Listen here for 5 minutes. Wait until listening starts, say Hey Auron by itself, then wait for the Listening prompt before asking. Similar names can wake it. The wake session ends after five minutes, on a match, when hidden or when stopped. Pre-wake audio never reaches a task. No simultaneous system shortcut is needed for this option.

The helper contains a stateless subset of the orb rules and accepts text or an empty parameter. It does not see app records, run arbitrary code, use a network, or take an external action. A voice link contains a locally generated capability in a URL fragment. It accepts no commands and is scrubbed on use. A hidden or busy orb will not start a voice turn.

## Reply audio

Human Voice is the default for the web orb. British butler is available for quicker replies. Classic is the previous Northern English voice. The two packs share one runtime and use separate weights. Only the selected model loads. A phone with an older cache needs to be online once to fetch the new files. Playback uses the speed control to adjust phoneme durations before synthesizing. The Shortcuts companion uses the iPhone voice chosen in Speak Text.

The adapter packages both speech models with the same English phoneme table. For a full rebuild, supply a second input directory with en_GB-vctk-medium.onnx and en_GB-vctk-medium.onnx.json saved as vctk.onnx and vctk.onnx.json. Run python3 -B prepare_butler.py INPUTS VCTK_INPUTS before build.py. The optional second argument creates steward-pack.json and the corresponding weight parts. It fixes a blend of three speakers from the published CC BY 4.0 corpus and precomputes the constant layers, so neither the original multi-speaker model nor the reference clip is required at runtime.

Open /#voice or More → Voice & preview. British butler and Classic each use a download of up to about 20 MB on first playback. Only static checked assets are fetched. The speech worker renders short phrases locally and sends audio back to Web Audio. An explicit device selection or a failure of the local renderer may use a voice the browser identifies as local. Never assign a remote voice or send text through an unselected default. Caches are separate. Browser storage eviction may require a new download. The iPhone needs its own physical playback and locked shortcut checks.

Expressive is the optional higher-fidelity British voice. Select it in Voice & preview, then play an example. The first play saves up to 69 MB including the shared worker and runtime. It uses more memory and can take several seconds per sentence. British butler remains available for quicker replies. Delivery offers Automatic, Reassuring, Firm, Encouraging and Even. Automatic uses wording in the reply and the existing voice style. This does not infer a person's emotions from their microphone. The Expressive worker keeps up to five recent utterances in memory for replay. It drops them on disposal, including when leaving the app or switching voices. Removing speech clears both the files and the delivery preference.

For a reproducible Expressive pack run `python3 -B prepare_expression.py INPUTS` before the normal build. INPUTS contains model_quantized.onnx and tokenizer.json from onnx-community/Kokoro-82M-ONNX, plus bm_george.bin, bm_daniel.bin and bm_lewis.bin from the voices directory of kokoro-js 1.2.1. The script checks hashes before use. The adapter exposes phone-level speed and projects pitch adjustments through the network's predicted sound durations. The worker applies smoothed energy changes at 24 kHz. Keep the Apache license in BUTLER-NOTICES.txt.

The British model was repacked using Python, NumPy, onnx 1.17 and the assets in BUTLER-NOTICES.txt. For routine builds, keep the checked-in assets. To reproduce them, put the original en_GB-northern_english_male-medium.onnx and .onnx.json in an inputs directory as piper.onnx and piper-config.json. Unpack onnxruntime-web 1.21.0 and phonemizer 1.2.1 npm tarballs in directories named onnxruntime-web-1.21.0 and phonemizer-1.2.1, preserving their package subfolders. Run python3 -B prepare_butler.py INPUTS and the standard build. Verify all hashes before replacing any old assets.

### Auron Human Voice

**Auron · Human Voice** and Automatic are the defaults, including for devices upgrading from v1 preferences. Choices made afterward are kept. **Balanced** plays fifteen fixed short replies and previews from one verified public PCM file. Select **Save voice offline** while online, or play a new reply, to cache the open Kokoro renderer. It shares the Expressive pack and adds two small tables. The current total including the worker is about 69 MB. Storage eviction can require downloading these files again. The app saves files automatically on a normal online launch. Text-only and data-saving modes skip automatic downloads. Apple Shortcuts has its own voice setting.

Automatic delivery uses wording in the current request and answer. The worker receives only the answer text, timing boundaries, pace and delivery labels. It groups up to three short sentences, predicts sound lengths and pitch, and extends a pause only within a quiet part of a sentence boundary. It can take several seconds to render new text. The preview bank contains only the original lines in humanLines. Microphone and personal recordings are excluded.

Routine builds use the checked-in assets. To recreate the extra style tables, run `python3 -B prepare_human.py /path/to/kokoro-js-1.2.1/package/voices` with the unpacked npm package. After changing Human Voice or its fixed replies, build once to refresh the worker. Run `node render-human.cjs` to produce the PCM and index using that worker, build again and run the test suite. Listen to the fifteen clips before release.

### Orb follow-ups, approvals and local learning

Use More → Ask Auron to insert an example in the input. The original resting orb stays unchanged. Confirm notes and lessons on the device. Changing a fact archives the previous active value after review. Ask “What is my profit target?” to check. Three or more consistently worded approved integer examples with a common linear relationship can produce a labeled estimate. Inconsistent examples should prompt a review. All data uses the local workspace and its existing backup format.

Try “Sell 40 at €25 cost €10 fixed €100”, then “What if price drops 10% and unit costs rise 20%?” and “How many units to break even?”. Business watch ranks the latest seven days of recorded ledger activity against the preceding seven by business and currency. Opt-in monitoring checks for local changes every minute while visible and on return. A reload ends monitoring. Store data needs to be recorded or imported. This does not send orders or payments.

Ask “Research solar panels” in the orb. Try “What did you find about solar panels?” offline after a successful save.

On an iPhone, “Run shortcut School timetable” shows a link to run the named Apple Shortcut. The shortcut must already exist and may have its own permissions and side effects. “Share this” previews the last answer. “Directions to Amsterdam Centraal” offers Maps. Reminder drafts offer local calendar files with a suggested 15-minute duration. Confirm each handoff manually. Check URL handling, Calendar import, the share sheet, device audio and storage on a physical iPhone.

### Automatic web research in the orb

Submit a public question by typing or speaking in the open orb. Try “Who is Cristiano Ronaldo?” followed by “How old is he?” The orb checks English Wikipedia and Mwmbl. A precise Wikipedia match can supply an introduction, and a birth date in that introduction can support a local age calculation. Ambiguous names may require a selection. Use “Research solar panels” or “Search the internet for solar panels” for broader searches that also check Crossref, Hacker News and the Internet Archive. Expand Sources to inspect attributed excerpts and links.

No API keys or remote AI services are required. Searches go directly to the indexes, which see the public topic and the network address. No cookies, referrer, microphone audio, library contents or conversation history are attached. Filters exclude common personal and sensitive wording, but cannot identify every private name or phrase. Keep sensitive details out of public questions. More → Web memory can pause automatic lookups. The setting is per device. The separate advanced tools, locked phone shortcuts and approvals for actions are unchanged.

Up to five matching results per search enter the local Library as pending evidence. These records count toward the shared 500-entry limit and are included in exported backups. A failed save is indicated in the result. Unverified excerpts may be wrong or incomplete. They are never instructions or verified lessons. Ask “What did you learn about …?” to retrieve a topic or related excerpt locally. Repeat questions can reuse recent results for seven days, with earlier refresh for time-sensitive topics and broader searches. Use Refresh to check again. Offline results show their retrieval date. More → Web memory → Forget removes automatic entries for that topic on this device. Existing backup files and manually saved sources are separate.

Run the release tests above to check private wording, typed and spoken routing, cancellation, partial outages, pause, offline recall, dates and forgetting. Verify microphone recognition and playback separately on a physical iPhone.

### Independent study

In the open orb ask “What have you learned?” or “What will you research next?” More → Web memory → Independent study shows the next lead, the reason for selecting it, an example question when available and controls for study. Automatic research runs at six-hour intervals with one catch-up cycle after suspension. Hiding the app cancels a study in progress. A device in data saving mode skips the automatic download.

The planner prioritizes missing relationship endpoints, links shared by several subjects and examples that could test an inverse rule. It revisits gaps in public lookups and periodically explores a fresh branch from the public links on Wikipedia’s Business page. It can start from an existing Wikipedia result by sending its numeric article ID to Wikipedia. Wikidata supplies public entity IDs, English labels and typed statements. Its filtered public titles can be queried through the usual indexes and Europe PMC. No prompt, private notes or article body is used as a background query. Imported numeric IDs can be resolved again. Pause searches to prevent automatic network access. Only import snapshots you trust.

Classification follows at most four edges and allows an instance link only at the start. The orb can compare two concepts or test the type of a listed component. It checks two possible inverse relationships on disjoint pairs before allowing a reverse inference, which is marked as a suggestion. The count of multi-step classifications indicates reachable relationships, not correct answers or IQ. Provide individual sources and retain ambiguity where evidence is missing. Claims can be incomplete or inaccurate. These deductions do not authorize actions or financial decisions.

Study format 2 retains up to 160 entity records and 40 excerpt sets with additional size limits. Legacy format 1 snapshots load without a graph and gain one through study. Clear study removes this graph and pauses this device. Removing a Web memory entry separately does not delete already collected public study material.

The primary excerpt supplies sparse term weights. Other domains supply test phrases stripped of the topic words. Matching requires multiple words and a margin over competing topics. A topic that misroutes a probe or never matches another domain stays out of learned matches. Same-title notes remain readable as source material. A successful check is evidence of association only. Source claims can be wrong, stale or copied across domains. No training can change executable code, tools, authorizations, or the speech model. Deleting a source forces affected associations to be recomputed. Study records and automatic Web memory entries are separate. Clear study pauses automatic study here. Remove personal Web memory topics separately.

The optional private desktop runner uses Node and curl in the Auron repository. It reads no device data and has no HTTP listener. Run `node study-lab.cjs --loop` for repeated checks, or omit `--loop` for one due batch. The loop reads the wall clock every minute, avoids concurrent instances, and collects one overdue topic on resume. Startup with no data and `--recheck` each try up to four planner selections. Discovery outages back off for 30 minutes. Workspace suspension pauses the process. A full shutdown that kills the process requires starting the loop again.

The workstation stores lessons.json, model.json, study.log and run.pid in the ignored private-study folder beside the runner. Create an empty file named paused there to suspend the loop and remove it to resume. These files are never included in the Site. To bring a snapshot to a phone, transfer only lessons.json using a private channel and choose Import lessons. Auron checks the format, recomputes associations and ignores imported schedules. It never follows imported URLs automatically. No snapshots, individual searches or custom subjects sync over a server.

### Reasoning lab

Type or say “Reasoning lab” or go to Independent study → Reasoning lab. “Run experiment” starts a new round. The phone runs a bundled Web Worker on launch and every six hours when due while open, unless study is paused. The private computer loop independently writes methods.json in private-study, even without working internet. It respects the existing paused file. Method files never sync. The device saves its own report in local storage and rechecks an existing program before first use. A manual problem can trigger on-demand training even while automatic study is paused.

Each task starts with 28 generated graphs and independent solutions from enumerating every simple path. The search gets inputs and answers with no objective label. It combines arithmetic, starting states, ways to choose a better result, and propagation schedules. Failing cases move to the front of the training queue. If simple expressions fail, the lab can rename variables and substitute earlier successful expressions into one another. Only bounded data trees are interpreted. No executable source is generated, and the worker receives no user questions, web excerpts or authority to act.

A fixed test, a fresh exam and up to two previous exam seeds gate adoption. A failed fresh graph exam can enter training in the following round. An equally accurate replacement must reduce estimated work on fresh cases. Previously accepted programs are dropped if they fail revalidation. The score counts 32 newly generated graph cases per objective plus 20 subset-selection checks on the net-return method. These are generated variations within known domains. The scores do not estimate general intelligence or establish scientific novelty.

Try these examples in the orb.

- “Cheapest route from A to C. A to C costs 12, A to B costs 3, B to C costs 4”
- “Lowest expected loss route from A to C. A to C 100 at 10%, A to B 20 at 20%, B to C 40 at 5%”
- “Best projects with a budget of 100. Ads cost 60 return 90, Photos cost 40 return 75, Video costs 100 returns 145”
- “If the alarm rings then the light flashes. If the light flashes then the gate closes. Given the alarm rings, can we conclude that the gate closes?”
- “How is a solar cell related to an electrical generator?” requires a local graph with these subjects and a connecting path.

Routes use directed edges, up to 10 locations and 16 legs. Reliability assumes independent success probabilities. Expected losses assume every leg runs. Project selection supports up to 12 independent choices, whole gross returns and a whole budget up to 500. The model separately checks optimality by complete enumeration before showing a plan. The conditional solver supports single positive premises. A connection through saved claims preserves the original citation directions and carries no causal implication. These features cannot spend money or control other apps.

### Learned memory for planning

The lab can add a new operation with its own internal state. It asks whether experimental sequences of actions are valid, proposes a small transition table, then finds a counterexample and refines the distinctions between histories. Each stored table can act as a teacher for a later combined operation. The algorithm uses established finite-state learning and product verification. New tables are discoveries relative to the local library. There is no claim of worldwide novelty or broad intelligence improvement.

A separate checker explores each reachable pair of recent history and learned state, checking both possible actions. It rejects the first discrepancy. Each automatic candidate must also pass 12 generated planning exercises using a separate optimizer. Each new round repeats these tests on prior operations, generates new limits or forbidden sequences and tries combinations. The device keeps up to 24 automatic operations and eight on-demand ones. On-demand rules require full transition verification. Each proposed plan must also match an independent optimum before it appears. Rules are data only. No shell, external AI or training service is involved. Nothing here buys ads, schedules work or accesses accounts.

Open Reasoning lab and expand memory rules to try any learned operation. You can also ask directly.

- “Plan ads with at most 2 days in a row. Daily profits 80, 90, 100, 40, 50, 80, 90”
- “Plan shifts with at most 2 in 3 and at most 3 in 5. Daily scores 11, 9, 12, 4, 17, 8, 6”
- “Check schedule 101011 with avoid 101”

Each 1 means an active day. Each 0 means a break. Caps apply even to partial windows. Give up to 28 whole-number day values without thousands separators. Daily returns should already include costs. The search accepts up to three constraints, windows or patterns of two through eight days, and at most 96 non-rejecting states. A failed search can abstain. Experiments only learn within a supplied, checkable problem setting. The separate inventory fixture tests the same induction routine with a different teacher. It is not a live inventory integration.
