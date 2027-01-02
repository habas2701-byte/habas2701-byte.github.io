# Auron 3.29 • Conversation foundations

Open the existing Auron orb online and leave it at rest for the update. No new account or paid API is required. Do not delete the icon or clear local storage. Previously copied iPhone helper scripts are independent copies. The new clock and basic arithmetic rules are included when exporting a new helper.

## Try it

- “What is 3:00 in AM or PM?” On a 24-hour clock 03:00 is 3 AM. 3 PM is 15:00. Try “What about 16?”
- “What is twenty four times seven?” The answer is 168, computed locally.
- “How many minutes from 23:30 to 1:15?” The answer is 105 assuming the next day.
- “I made 300 revenue and spent 180. What is my profit?” Assuming all costs for that period are included, the result should be 120. For a table of actual business records use Business lab and check totals against your records.

## What changed

Spoken and typed questions share a local check for clock formats, numeric roles, basic money calculations, duration and capacity. The app asks for clarification on conflicting readings and can speak review, permission and failed-search prompts. Existing permissions still apply. Four short fixed replies were rendered offline with the current voice. Just talk can retry some unclear speech. It does not listen while answering or when the app is closed.

## Limits

The English decoder is still imperfect. On a development sample of 48 synthetic utterances, both releases got 30 raw transcripts exactly right. The number of inexact transcripts that bypassed review fell from 16 to 8. Four of 16 additional fast synthetic utterances were transcribed exactly. These are small diagnostic sets, not measurements on a physical phone. Review important values before using them. Web sources can fail. Device settings can block audio.

All 254 local software tests passed. The original strict learning benchmark remains 37/64. This release adds no records to that benchmark and does not change its scoring.
