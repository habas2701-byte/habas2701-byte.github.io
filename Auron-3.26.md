# Auron 3.26 · Independent learning

## Try it on your phone

Open [Auron](https://habas2701-byte.github.io/) while online. Allow the app to update while idle and reopen it if needed. Type or say **Independent learning**. The resting screen is still the orb.

- **Delivery demo** uses fictional records. The first 36 examples leave a gap between 18 and 19 kg. Seven additional measurements narrow it to 18.6–18.7 kg. Try 18.59 kg and then 18.63 kg. Only the second is inside the remaining gap.
- Save the examples if you want to ask **Predict delivery for 18.63** later. Use **Add outcomes** to append records with the same header. Review the result before choosing **Approve update**. A conflicting import cannot replace the saved version. **Forget** removes the table.
- Ask **When do the clocks change in Amsterdam?** This needs no file or feedback. Auron scans the device’s time-zone data for a change, takes measurements around it and narrows the interval to one minute. It checks 32 other minutes before reporting the change. It can miss changes between daily samples and relies on installed time-zone rules. You can also use an IANA zone such as Europe/London.

## Use your own history

Use a CSV file under 100 KB with one to four input columns and the actual outcome last. Include column names. A history needs unique inputs and a consistent rule. Use 49 or more distinct records for the new history mode, up to 4,096. Keep sensitive information out. Auron cannot verify that your records are authentic. Do not mix guesses, simulated results or changing policies into a real history.

For cutoff and group decisions, Auron first fits 36 examples and reserves the next 12. It compares each subsequent block with the previous draft, records errors and fits again using the real outcomes. It checks the reserved rows once at the end. Any missed check blocks the new candidate. Predictions in a gap are estimates. This check is evidence on the reserved examples, not proof of future accuracy. Repeated updates reuse that same review set.

Earlier saved rules keep their original interpretation. You can add outcomes to an eligible saved decision, or re-import the complete table as a new study. Saved data stays in this browser. Saving requires approval, clearing site data can erase it and predictions never carry out an action. This feature uses local code and no external AI or paid API.

## Evidence and limits

A perfect task requires all 32 future answers correct, including no refusals. The original task set, generator, review rule and scoring code were unchanged. In the fixed test Auron earned **36/64**, with 1,763 of 2,048 individual answers correct. Eight drafts failed review. Of the 56 accepted drafts, 20 missed at least one future input within an uncertain cutoff interval. The target of 58/64 remains unmet.

Four alternative ways to estimate missing cutoffs were tested. In replication, none improved whole-task results while preserving individual accuracy in both groups of 512 and 256 fresh panels. They are excluded from the app. A cutoff between observed measurements can have several values that explain exactly the same examples. Auron needs additional evidence to reliably distinguish them.

### Separate experiment using recorded outcomes

Each panel contains 64 tasks. The comparison uses the original panel, two earlier panels and two new panels. Both app paths received identical data. The previous mode selected up to four additional records. The new mode uses every additional outcome, with a higher data cost. These are simulated independent histories. No test answers entered training.

| Additional records available per task | Previous perfect tasks out of 320 | New perfect tasks out of 320 | New individual answers out of 10,240 |
|---|---:|---:|---:|
| 0 | 190 | 190 | 8,656 |
| 64 | 247 | 252 | 9,514 |
| 256 | 287 | 290 | 9,930 |
| 1,024 | 306 | 312 | 10,139 |

With 1,024 extra outcomes the original panel dropped from 61 to 60 perfect tasks. Earlier comparison panels went from 61 to 62 and 62 to 63. Fresh panels went from 63 to 64 and 59 to 63. These improvements depend on having additional evidence. They do not measure unrestricted learning or general intelligence.
