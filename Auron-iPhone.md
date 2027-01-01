# Auron Actions on iPhone

Start with **“What’s my first class tomorrow?”** If your school timetable is already in Apple Calendar, the free companion can answer without opening the orb or Calendar. If your school uses a separate app, first add its official calendar subscription to your iPhone if available. Auron sees the latest copy on the phone. School feeds can lag behind the source.

## Already have Auron Actions?

Keep your existing Apple Shortcut. On your iPhone, open [iPhone actions](https://habas2701-byte.github.io/#iphone-actions), tap **Copy companion**, replace the contents of **Auron Actions** in Scriptable and run it. Existing permissions stay as they were. If you want to add tasks, choose **Change access** and allow proposals first. Changing access resets the learning choices.

Run the script again → **App learning**. Choose **All lists · use live examples only** for automatic matching without saved vocabulary. **All lists · also remember verified choices** remembers corrections after you save a task. Both choices include shared and future lists. **Original list · learn picker choices only** lets the action menu adapt without giving access to other lists. **Original list only · forget learning** clears these preferences and learned associations.

| Say to your one Shortcut | What happens |
| --- | --- |
| Discover apps | Count the calendars and reminder lists within scope. The option to speak titles also reveals source names. iOS does not provide an inventory of installed apps here. |
| Smart briefing | Hear today's next timed event, due tasks and whether a deadline falls inside that event. A fixed automation can pass these words instead of morning briefing. |
| Calendar work tomorrow · Read list groceries | Use a connected source by name. Substitute the name of your own calendar or list. |
| Smart task, buy apples | Compare the words with open tasks and writable list names. If uncertain, ask you to choose. Auron checks the destination again after you tap Save. The task has no due time. |
| Add apples to the groceries list | Direct an undated task to a named list. The original list also works without broader discovery. |
| Handle this, hello Alex | Pick a destination. With learning on, the menu ranks actions based on previous choices for greetings, lists, links and other text. |
| Share text, new idea · Share a photo | Pick a compatible app in the system share sheet. You choose the photo and destination. |
| Draft a message, I’m on my way · Draft an email, please check the order | Review an editable draft with no recipient set. Choose a recipient and send it yourself. |
| Save a text file, order samples next week | Choose a destination with the Files picker. |

**From other apps** enable Text under Share Sheet Inputs in the Scriptable script settings. Select up to 240 characters in an app, tap Share and choose Scriptable → Auron Actions. Pick how to use the selection. Shared text is content and cannot issue commands. Auron normalizes whitespace. For text you want to preserve exactly, use your original app.

**Learning and access** work locally. For smart sorting, live examples come from open tasks on uniquely named writable lists. With memory enabled, Scriptable’s Keychain retains up to 48 task words with their list associations. Picker learning counts choices by format even if you later cancel in the destination. It does not record proof of delivery. The picker may need you to unlock the phone or run **Try a command** in Scriptable. Auron cannot silently operate arbitrary screens, read private chats, or install new app permissions. The apps you choose can use their own accounts and networks.

## Install once

1. Open [iPhone actions](https://habas2701-byte.github.io/#iphone-actions) on your iPhone and tap **Copy companion**. If an older version of the orb opens, leave it idle online, reopen it and type **iPhone actions**.
2. Install [Scriptable](https://apps.apple.com/app/id1405459188). Tap **+**, paste, name the new script **Auron Actions** and run it while unlocked. Keep any existing Auron script separate. To update the companion later, replace its code with a fresh copy. Updating the orb alone cannot replace a script in another app.
3. Pick **School calendar only** or enable all calendars for planning. Choose the school calendar, estimated travel minutes including a buffer and an optional Reminders list. Start with **Times and counts only** and **Read only**. Calendar and Reminders permissions belong to Scriptable. Auron filters by your choices. Use only scripts you trust.
4. Run the script again, choose **Try a command**, and enter **morning briefing**. Compare the reply to Calendar. No result may mean the chosen day has no remaining timed classes, the calendar is outdated or the wrong source was selected.

## Speak with the orb closed

In Apple Shortcuts, create a shortcut named **Auron Actions**. Use these actions in order. Select variables with the variable picker, including the output of the If block.

1. **If** Shortcut Input has any value, use **Text** containing Shortcut Input. Under **Otherwise**, add **Dictate Text** in your preferred language. End If. If asked how to handle missing input, choose Continue.
2. **Run Script** from Scriptable. Select **Auron Actions**. Set **Parameter** to **If Result**. Leave **Run in App** off if shown.
3. **Speak Text** with the result from **Run Script**. Pick a downloaded voice matching your language. Run the shortcut once while unlocked.
4. In Settings → Accessibility → Vocal Shortcuts, assign a phrase such as **Hey Auron** to this shortcut. Replace an existing assignment if it already uses that phrase. Wait for the dictation tone before asking. Alternatively, ask Siri to run Auron Actions.

For a **fixed daily briefing** without dictation, use Shortcuts → Automation → Time of Day → Run Immediately. Add Text containing **morning briefing**, then **Run Shortcut** with **Auron Actions** and that text as input. For an even simpler standalone routine use Text → Scriptable Run Script with that Text as Parameter → Speak Text. Keep the device unlocked for the first run. Then test offline and locked. Apple controls whether each step can run while locked. Dictation and Siri may go online. Nearby voices can activate a shortcut and others may hear a reply.

## Try these requests

| Say | What to check |
| --- | --- |
| What’s my first class tomorrow? · Mijn rooster morgen | First timed class or up to three timetable entries, plus departure based on fixed travel minutes. No traffic lookup. |
| What about Friday? · En morgen? | Reuse a recent read request for another day. A weekday means the next occurrence including today. |
| What changed tomorrow? | Compare with the last check for that school day. The first check establishes a baseline. |
| My reminders · Wat moet ik doen? | Due and overdue items on your chosen list. Undated tasks are excluded. |
| Find thirty minutes · Zoek dertig minuten | Check all calendars for a free block between 08:00 and 21:00. |
| Book 25 minutes | Review a proposed focus block in your chosen writable calendar. |
| Remind me 15 minutes before it | Use the first unambiguous event from the last schedule request within 15 minutes. A change to that event stops the request. |
| Remind me to study at 16:30 tomorrow | Review the time, destination and text. Use a 24-hour time or include am or pm. |
| Departure alert tomorrow · Vertrekmelding morgen | Schedule a one-time Scriptable notification for the computed departure. Check again if school times change. Manage departure alerts in the script. |

For changes, run the script → **Change access** → **Allow proposals**. Tap **Save** only after checking each preview. If iOS blocks the preview, look for **Review proposed change** in the script within two minutes. If a save is unverified, check the destination before trying again. A verified item or pending notification does not guarantee audible delivery. Notification settings and Focus still apply. Avoid simultaneous commands.

## Optional apps

For each extra action, put an **If** between **Run Script** and **Speak Text**. Compare the original script result by exact equality to the prompt in the table, including the question mark. Inside the If use **Show Alert** with that prompt and Cancel enabled, then the specified action, then **Stop This Shortcut**. End If. Keep the final Speak Text pointed at the original script result. Without an installed branch Auron can only ask the question.

| Say | Exact result | Apple action to add after confirmation |
| --- | --- | --- |
| Focus timer | Start a 25-minute timer? | Start Timer for 25 minutes |
| Pause music | Pause playback? | Play/Pause set to Pause |
| Resume music | Resume playback? | Play/Pause set to Play |
| Local weather | Check local weather? | Get Current Weather for a chosen city, then Speak Text with Weather Conditions. Needs internet. |

iOS and each app decide which actions are available. These optional branches do not send a completion receipt to Auron.

## What stays where

- The companion has no network code, paid API or ChatGPT dependency. It uses Scriptable’s Keychain for preferences, recent context, timetable fingerprints, approved phrases, optional short misses and recent receipts. Calendar and Reminders can sync through the accounts you choose. Apple Shortcuts and the clipboard are separate from Auron’s storage.
- To teach a read-only phrase, run the script → **Teach or correct a phrase**. Try “campus rundown” for School timetable, then “campus rundown tomorrow”. The script checks variants and older phrases before keeping a lesson. Review and remove lessons individually. Optional suggestions come from recent misses followed by a recognized request. They never authorize changes.
- In the orb, ask **profit audit**. Enter sales, costs and refunds in Profit Engine first. It compares two seven-day windows for each business and currency, flags missing entries and tests a 10% sales drop. It uses your local ledger. It cannot fetch bank or store data.
- **Reset local companion** clears the script’s state. Remove scheduled alerts first if needed. Events, reminders, Shortcuts automations and iOS permissions remain separate. Remove them individually to disconnect.

