# Auron 3.22 · Transfer

## Try it in the orb

Open Auron online once to receive the update. Let it finish updating while idle. Enter **Transfer demo**. With device storage and Independent study enabled, Auron measures a shape, infers a rule and works out a price from a separate table. The missing quote should be **53**. The steps show the reused rule and the checks. If the triangle is missing, expand the saved skills and choose **Measure next** until you see it.

To reuse the price calculation, choose **Save skill on device** and confirm. Ask **use skill quote with 12, 3, 5**. The order here is height, rate, width. The expected quote is **95**.

## Let Auron learn your own calculation

Open **Transfer lab** and paste a numeric table. Auron accepts comma, tab and semicolon separators. Give it a heading for each column, two to four inputs, and at least six complete examples. Vary inputs independently. Put a question mark in the same result column on each new row. With no question marks, the last column is the result. Select **Check table**. For example, try this separate case.

```csv
items,minutes,total
3,4,15
13,5,70
8,15,128
7,24,175
9,12,117
12,5,65
6,8,?
```

Auron should get **54**. It tests the proposed calculation on the final quarter of complete examples, rounded up. Use varied examples in both parts. If it cannot verify a calculation, provide measurements covering different conditions. Never fill training rows with guesses. Check any real quote independently before using it.

## What runs by itself

While visible, Auron checks whether a measurement round is due every six hours. It rotates through four local browser path experiments. It measures ten inputs, choosing new probes to separate rival calculations, then checks the result against 32 other measurements. It can recheck learned rules when it gets more observations. It can also use learned rules on new columns, combine them with further operations and reuse a chain up to three stages deep. It flags results beyond the fitted range. It can still infer the wrong rule from incomplete examples.

This feature uses on-device arithmetic and browser measurements. It requires no ChatGPT account, external model, API key or paid service. It never sends tables to a server. Generated measurements stay on this device. Saving a personal skill requires confirmation and stores the complete examples in browser storage, excluding unanswered rows. This storage is local to the app and browser profile, without a separate encryption layer. Avoid sensitive data on shared devices. Up to eight personal skills fit alongside the four automatic experiments, subject to storage limits. Expand saved skills to inspect or forget them. Remove dependent skills first. Pause Independent study to stop automatic practice and saving. Clearing browser data also clears these skills.

## How to interpret the experiment

The separate audit uses eight families of numerical rules. Each run has 48 compound tasks and 16 simpler controls. It compares the same solver with and without a learned source skill. Each new table has shuffled inputs, an irrelevant column and six examples. Four examples fit a rule and two can veto it. Each task counts only when all 32 fresh predictions at larger input values are correct. A missing prediction counts against the score.

The compound tasks deliberately require a longer calculation than the baseline solver searches directly. The experiment measures whether Auron can reuse a learned part under that limit. It does not establish open-ended learning, mastery of unfamiliar apps, or general intelligence. The existing hidden-cutoff benchmark is separate and unchanged. Run `node --test transfer322.test.cjs` and `node audit322.cjs 32211` after rebuilding the release to check the behavior.

## Release results

| Test on build fb2311533a0fb051a6b8fdb1 | Without the prior skill | With the prior skill |
| --- | ---: | ---: |
| Development rerun, seeds 32201–32210 | 151/640 | 631/640 |
| Fresh runs, seeds 32211–32220 | 147/640 | 627/640 |

On the fresh runs, the solver with transfer returned 20,122 correct predictions, withheld 358 and returned zero incorrect predictions. The gain came from all 480 compound tasks. Both versions completed the same 147 of 160 simpler controls. The tasks vary parameters and examples within the same eight formula families. The results are specific to this experiment. The separate original benchmark still passes 36 of 64 tasks with no extra observations. Repeating an earlier test while changing its rules would give a misleading comparison.
