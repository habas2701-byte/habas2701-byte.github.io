# Auron · Learn from examples

Open the orb and say or type **Skill lab**. Choose **Example**, then **Learn**. Enter 8 for length and 7 for width. **Predict** should give 56. Change length to 11 and Auron should flag 77 as an estimate outside the fitted range.

### What happens automatically

While Auron is open, visible and study is enabled, it practices six local simulations on startup and about every six hours. Expand **Automatic practice** to see how each skill did on 32 fresh cases. Auron can reuse successful formulas during this session. A result from a simulation does not establish real-world accuracy. An iPhone can suspend the app in the background.

If you already have eight or more different saved answers in the same simple English format, Auron can look for a numerical relationship when you ask a similar question with new numbers. For instance, a set of questions like “pack 2 boxes of 3” with answers like “6 pieces” can support a new estimate. Use whole numbers and consistent wording. Estimates never train the next rule or trigger an action.

### Transfer a skill

1. Save the area example on this device. Replace the training text with the following table and tap **Learn**.

```csv
cartons,packs,units,total
1,2,4,8
2,3,7,42
3,4,2,24
4,1,6,24
5,2,9,90
6,3,5,90
7,4,8,224
8,1,3,24
9,2,6,108
10,3,2,60
11,4,5,220
12,1,4,48
```

2. Check which earlier skill Auron reused. For 3 cartons, 2 packs each and 5 units per pack, expect 30 units. The new skill can combine a previous two-input operation with a third variable, even when columns have changed names or order.
3. Save only tables you want to keep. **Forget** removes a saved table. Later tables are checked again when the panel reopens and may depend on earlier ones.

Use 8–4,096 records, at least eight distinct inputs and one to four input columns. The last column gives the actual result. Use simple English headings. Up to six tables can be stored in this browser. Keep sensitive data out. Clearing this site's storage removes the tables.

The learner fits simple arithmetic formulas, category rules and numeric cutoffs. It reserves the last quarter of the first 48 records to reject mistakes. For numeric formulas, later rows are extra checks. For decisions, it can inspect up to four additional historical outcomes it selects from rows after the first 48. A reserved failure blocks the rule. For financial or operational decisions, check the original records and review the estimate yourself.

### Conversation and research

- Try “I'm stressed about my exam”, “just listen”, then “I only have 5 minutes”. Switch topics and say “back to school” to return. You can also try “Ik ben gestrest over mijn toets” and “advies”. Auron keeps up to four short topic summaries in working memory for up to 15 minutes. “Forget this conversation” clears those summaries. This feature uses local pattern matching and can misread tone.
- Try “deep research solar panels”, “compare sources” and “what about efficiency”. Follow-ups review the excerpts already found. Auron filters repeated text and flags some possible numerical conflicts. Read the original links to check dates, units and context.
- Live web searches send the public topic to external search providers. Avoid personal topics. Source availability and browser permissions can limit results. Local practice and conversation need no model service, paid API or ChatGPT account.
