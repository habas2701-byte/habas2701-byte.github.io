# Auron Ultimate 3.25

## Try a new skill

Ask **Reasoning lab** and expand **Calculation practice** to see verified methods. Local practice runs at most once in six hours automatically while Auron is visible and study is enabled. You can run it on demand. No personal examples are needed for practice. Each of the eight simulations returns a value for an input Auron chooses. Auron compares candidate calculations and requires 32 separate checks before it keeps one. Training is limited to the built-in operations and simulations.

Ask **Teach a skill** and paste the following fictional shipping table. Choose **Check numeric table**. The expected answer is **40**. Auron can reuse its packing rule, work out that 75 units require 10 containers of capacity 8, then multiply by a rate of 4. Saving is optional. If you save, ask **Calculate shipping for rate 4, quantity 75 and capacity 8**. Those names come from the column headings. Use **Transfer lab** to manage saved examples.

```csv
quantity,capacity,rate,shipping
18,2,2,18
55,7,15,120
92,12,11,88
16,4,7,28
53,9,3,18
90,14,16,112
14,6,12,36
51,11,8,40
88,3,4,120
12,8,17,34
49,13,13,52
86,5,9,162
10,10,5,5
47,2,18,432
84,7,14,168
8,12,10,10
45,4,6,72
82,9,2,20
6,14,15,15
43,6,11,88
80,11,7,56
4,3,3,6
41,8,16,96
78,13,12,72
75,8,4,?
```

For labeled records, keep the target in the last column. Auron can now separate different limits for different groups or look for a limit on a calculated value. When a new combined rule has a gap, Auron explains which observation could reduce the uncertainty. The results are suggestions only. No orders, payments or messages are sent.

## What changed in testing

| Check | Earlier result | 3.25 |
| --- | ---: | ---: |
| 20 familiar two-input formulas | 16 | 20 |
| 32 calculation questions | 30 | 32 |
| 16 additional paraphrases | 15 | 16 |
| Original independent learning benchmark | 36/64 | 36/64 |
| Two other independent panels | 36/64 and 40/64 | 36/64 and 40/64 |

The first three checks were available during development. One old unit test expected an unanswered reading question. It now requires the correct answer of 15 days. A separate ambiguous question still requires clarification. The independent exam kept the same examples, scoring, training split and requirement for all 32 predictions per task. The updated test adapter passes the new strategy into the compiled learner. No reference labels, benchmark code or external AI service enter the app.

## What automatic practice contributed

The new test uses 16 known families of calculations, three input orders and five randomized sets of numbers. It includes operations added during development. Each task gives Auron 18 fitting examples, 6 reserved checks and 32 fresh predictions. A single wrong prediction fails a task, as does leaving any answer blank. The same examples go to each version.

| Test seed | Earlier search | New search before practice | After practice |
| --- | ---: | ---: | ---: |
| 2782234444 | 10 | 13 | 43 |
| 2193608488 | 11 | 14 | 46 |
| 2214686631 | 12 | 15 | 46 |
| 3176807921 | 11 | 14 | 46 |
| 333590486 | 12 | 15 | 47 |
| Total out of 240 | 56 | 71 | 228 |

After practice, 12 tasks were unresolved and none contained a wrong prediction. These are repeated variations within 16 known families. The results measure transfer of supported calculations to new inputs. They do not establish human-level judgment, universal learning, real-world profitability or a general intelligence score.

Run `node audit325.cjs 2782234444` from the project directory to repeat one set. Omit the seed for new numbers. Run `node audit323.cjs` and `node audit323.cjs --fresh` after building to check the two sets of questions.

## Limits

Auron cannot infer an exact cutoff from observations that leave multiple cutoffs possible. The original 36/64 remains the main unresolved result. Local practice cannot run while iOS has suspended the app. A browser test at 393 × 852 checks the phone layout, saved skill replay and behavior in a simulated session. Physical iPhone audio and real app permissions remain unverified. Open the hosted app online and return to the idle orb for updates. Check **More options → Local only · Updates** for the installed version.
