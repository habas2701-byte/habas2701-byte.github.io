# Auron 3.30 · Hearing and understanding

Open your existing orb online and leave it idle to receive the update. Keep the existing app and its data. If needed, enter “Just talk” and enable the microphone once. The active status is “Listening · Just talk”. Speak English in your usual voice, then pause for the reply. The microphone stops during playback. Say “stop listening” or tap Stop to switch it off.

Try “Can you hear me?”, “What is twelve times five?”, then “Change the second number to three” and “Now divide that by six”. The short arithmetic context expires after a minute. Clock and calculation corrections are limited to local answers. For a useful comparison, try a few different questions at normal speed and again quickly.

## Changes

- The existing offline English recognizer can run a second, limited vocabulary pass for short clock and arithmetic questions. When it uses a different interpretation, Auron states the assumption. The original words remain visible. This second reading cannot authorize a change or supply a search query.
- Common fillers, longer introductions and some corrections and follow-ups are handled locally. Auron can ask for the operation or for a clearer time, name or number.
- If a voice-like sound produces no words, Just talk can ask for a repeat. There is a cooldown to reduce repeated prompts in a noisy room. Simple silence should stay silent. Auron can speak while waiting for a slow search.
- Eight more fixed phrases use the existing offline British voice. If the main voice has not started after 4.5 seconds and a suitable local English voice is available, Auron tries it. This is a fallback timer, not a latency guarantee. A retry control appears on playback failure.

## Boundaries

Speech recognition and rendering use local models. No ChatGPT plan or paid API is needed. The initial download and updates use GitHub Pages. Public web requests can expose search terms. Automatic searches in Just talk are optional. Keep them off if other people are nearby.

Voice can still misunderstand you. Confirm critical details independently. Speech recognition, system volume, microphone permissions and iOS audio suspension all affect what you hear. Keep the web app open and visible. Apple Shortcuts use separate device settings and previously copied scripts need replacing to pick up helper changes.

## Measurements

On the original 48 synthetic English samples, raw exact transcription remained 30/48. Of eight clock samples in that set, the local reader produced seven correct conditional explanations and one request for clarification. These are development results. They cannot establish accuracy for your voice. The acoustic model is unchanged.
