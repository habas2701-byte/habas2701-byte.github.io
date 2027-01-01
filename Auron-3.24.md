# Auron Ultimate · 3.24

## Try it at the orb

Use the installed web app while online to receive the new release. Give the idle orb a moment to update. Check **More options → Local only · Updates**. A downloaded standalone HTML file stays at its original version. Keep your existing app data in place.

* Ask **Find a skill**. Search for **War Room** to compare offers or **Linked facts** to solve a problem. The old **Command guide** and **All abilities** commands open the same finder. Pick a result to open one branch. Tap the orb to close it.
* Try **Sell 40 at €25, cost €10, fixed €100**. Choose **Review offer**. Expect €500 profit before tax, 60% gross margin and 150% markup. The volume test gives €380 profit at 32 sales. Ask **How many sales to earn €800?** for the target of 60. Ask **What if cost was €12.50?** to revise the estimate. These are hypothetical calculations. No transactions take place.
* Ask **Teach a skill** and paste the table below. Choose **Check numeric table**. The missing value is 5. Save only if you want to keep the completed examples on this device. Try **Use skill length with 19 and 6** after saving. The input 19 is outside the fitting range, so check the rule before relying on it.

```csv
a,b,length
1,8,3
2,24,5.0990195135927845
3,15,4.242640687119285
4,12,4
5,15,4.47213595499958
6,24,5.477225575051661
7,8,3.872983346207417
8,29,6.082762530298219
9,25,5.830951894845301
10,27,6.082762530298219
11,4,3.872983346207417
12,18,5.477225575051661
19,6,?
```

The same entry point recognizes worked numeric questions, text transformations, numeric tables and the Business lab weekly CSV format. Each tool validates its own input. Financial records and examples are processed locally. Public internet research still needs a connection and sends the public query to providers.

## What was worth combining?

A comparison covered 23 standalone versions from 2.4 through 3.16 and seven releases from 3.17 through 3.23. Counting distinct line-leading JavaScript declarations found 1,032 of 1,044 older names in the current main script. Five more are separate model packs. The remaining seven names belonged to older installation, sync or command paths. Later releases retained all the scanned names in the current build. Names indicate code overlap. They cannot establish accuracy or verify every historical feature.

| Versions | What survives or works together |
| --- | --- |
| 2.4–2.9 | Early skills, practice and design tools are reachable through task search. |
| 3.0–3.7 | Experiments, induction and algorithm tools share the same finder. |
| 3.8–3.16 | Earlier reasoning, planning, app practice and learning forms can run inside an orb branch. 3.16 remains the verified base. |
| 3.17–3.18 | Formula search, weekly operating figures and text procedures connect to the newer learning workflow. |
| 3.19–3.21 | Conversation, research and optional foreground speech remain available alongside the tools. |
| 3.22–3.23 | Transfer between tables and learning from worked questions share input routing. Learned percentages are checked against the original profit calculation. |

## Did it work?

For numeric tables the newer solver first tries simple rules and saved skills. Only if nothing fits the training rows does the older formula search try more operations, including square roots and logarithms. A failed reserved check ends the attempt. The app cannot pick another rule using the answers it just saw. A saved skill is rebuilt from the examples and checked again before reuse.

| Check | Result | Interpretation |
| --- | --- | --- |
| 20 designed numeric tasks | 8 solved without the extra search, 16 with it | Each task used 12 fitting rows, 4 reserved checks and 12 unseen inputs. A task needed all 12 predictions correct. Both configurations gave zero wrong predictions and abstained on the remaining tasks. The selection deliberately includes the added operations. |
| Original independent learning exam | 36 of 64, unchanged | These tasks involve categorical exceptions and unknown cutoffs. The new arithmetic rules don't address those gaps. |
| Two other independent panels | 36 and 40 of 64 | Different inputs can change a score. Keep the original result separate. |
| Worked-question audit | 15 of 16, one unanswered | New wording within eight supported topics. |

Run `node --test ultimate324.test.cjs` after building to reproduce the numeric comparison, saved-skill reuse and validation checks. The independent exam uses its original separate benchmark archive. The next useful experiment is to test how often a learner can identify a missing observation that would distinguish two possible cutoffs. Use that approach only where further observations are allowed and score it separately.

Browser tests cover a 393 × 852 phone layout and desktop Chromium. Physical iPhone microphone behavior, unrestricted app control, general intelligence and the quality of every historical tool remain unverified. No new AI service, subscription or account is required for these local features.
