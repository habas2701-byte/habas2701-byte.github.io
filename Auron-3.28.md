# Auron 3.28 • Unified reasoning

## Try it at the orb

1. Ask **Unified reasoning**, select **Cutoff demo**, enter **18.4** in kg and choose **Predict**. The result is a *standard* estimate. The examples leave the changeover somewhere between 18 and 19 kg.
2. To use follow-ups, choose **Save examples on device**. Ask **Predict delivery for 18.4** and then **Why?** Auron shows how two cutoffs that fit the same observations would disagree. Even unanimous estimates can be wrong.
3. Ask **What about 20?** The same rule returns *freight*. The follow-up expires after five minutes or a topic change.
4. To try two skills together, ask **Teach a skill**. Paste the fictional example below, choose **Check numeric table** and **Save skill on device**. Skip this step if you already use these names for other skills.

```csv
length,width,weight
1,1,1
2,2,4
3,5,15
4,1,4
5,8,40
6,8,48
7,1,7
8,5,40
9,2,18
10,1,10
11,2,22
12,5,60
13,1,13
14,8,112
15,8,120
16,1,16
3,4,?
```

Ask **Predict delivery for weight(3,4)**. Expect *weight = 12 → delivery · standard*. Ask **Predict delivery for weight with 5 and 4**. Expect *weight = 20 → delivery · freight*. Inputs outside the checked calculation range are refused. This example assumes a fictional constant weight per unit area. It is separate from the benchmark.

## What changed

One local engine now coordinates specialist solvers for conversation, arithmetic, learned methods, saved decisions, reasoning and business reviews. The app can use a checked calculation as an input to a saved decision. It shares arithmetic operations with decision learning, while keeping personal examples and practice results out of new cutoff tasks. Older saved rules retain their previous interpretation. Network access, permission checks and actions remain separate. Predictions do not execute actions.

For a new cutoff, Auron takes the median of the observed gap midpoint, the previous central estimate and a conservative estimate that accounts for unknown sampling limits. It retains the full interval and labels uncertain predictions. The three estimates use the same observations. Their agreement is not a probability.

## Strict independent learning test

| Measure | Previous | 3.28 |
|---|---:|---:|
| Original tasks with 32 of 32 correct | 36/64 | 37/64 |
| Correct individual answers | 1,763/2,048 | 1,795/2,048 |
| Passed the review | 56/64 | 57/64 |
| Earlier comparison panels | 36, 40 | 36, 41 |
| Two new panels | 46, 44 | 46, 44 |

Each task starts in isolation. Only the original 36 observations fit the rule. The 12 reserved examples can reject it, never update it or trigger another attempt. The original examiner scores 32 independent predictions. A refusal counts as a miss. All nine pinned files passed the checksum check. No demo, archive or practice records were added to the learner.

One previously blocked task passed without losing any others. Seven rules failed review. The other 20 unsuccessful tasks missed only on inputs inside unresolved intervals. The 90% target requires 58 perfect tasks and remains unmet. The original independent information analysis estimates about 48 perfect tasks on average even for an analyst with extra knowledge under its distribution assumptions. This is a statistical reference, not a ceiling on a specific run.

A separate development comparison across 32,768 generated tasks gained 73 perfect results and lost 53. The net increase of 20 is about 0.06 percentage points. Neither new 64-task panel improved. The evidence supports a small change on the original test and does not establish a general breakthrough.

## Verification

The local automated suite passed 249 tests. Browser checks covered saved rules across reloads, estimates, follow-ups, both chained examples, an out-of-range refusal, conversation, arithmetic and an offer review at phone and desktop sizes. Physical iPhone behavior is unverified. The reasoning code runs locally with no paid API or ChatGPT calls. Hosting and updates use GitHub Pages.

The separate verification bundle includes local scoring scripts and logs. To reproduce, run the following in the 3.28 source checkout with its built application, the bundled scoring scripts and the original sibling benchmark checkout.

```sh
(cd ../Jarvis-Genesis && sha256sum -c benchmark/independent40/contract.sha256)
node live-score328.cjs ../Jarvis-Genesis 578756131
node validate328.cjs ../Jarvis-Genesis 26128005
node --test check.cjs assistant.test.cjs background.test.cjs expansion.test.cjs orb.test.cjs reasoning.test.cjs speech.test.cjs study.test.cjs wake.test.cjs
```

The live scorer extracts the packaged decision modules, calls the original examiner and reports only its strict split. The development comparison tests the estimator separately. Neither script ships in the app.
