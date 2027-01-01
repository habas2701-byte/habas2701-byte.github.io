# Auron 3.23 · Examples

## Try a conversation at the orb

1. Ask **I paid 30 and sell for 75. What’s my margin?** Gross profit is 45 per item. Margin divides that by 75, giving **60%**.
2. Ask **What about markup?** Markup divides the same 45 by 30, giving **150%**.
3. Ask **What if cost was 25?** With the selling price still 75, markup becomes **200%**.
4. Ask **Why?** or open **How I solved it** to review the calculation.

The current scenario lasts up to five minutes after the last calculation. An unrelated question ends it. Check the interpreted inputs and any assumptions before relying on an answer. These are estimates. This feature cannot move money, open other apps or grant permissions.

## Teach a new calculation

Ask for **Examples** and select **Try a lesson**. Eight worked sentences teach the relationship between trays, items per tray and loose items. Twelve trays of six plus four loose should give **76**. Replace the numbers with other values and choose **Check lesson**. You can also paste 8–32 of your own worked examples using the same two or three input roles in the same order. Use plain numbers, one line per example, then `=>` and the numeric answer. Vary each input independently.

Choose **Save lesson on device** to keep one personal lesson in this browser. After saving the sample lesson, ask **Use lesson 13 trays of 5 plus 9 loose**. Expect **74**. Personal lessons need the same phrasing as an example, with different numbers. Personal examples remain in local browser storage until replaced, forgotten or cleared. They are not encrypted separately. Avoid sensitive data. Use **Forget lesson** to remove them. Saving is disabled when independent study is paused.

## How Auron learns

The 64 original built-in questions cover savings, reading plans, capacity, ad return, conversion, gross margin, markup and cash runway. Five examples per topic help train small statistical classifiers for the task and the roles of the numbers. Handwritten vocabulary and checks constrain which questions the classifiers can answer. A separate search tries arithmetic expressions and keeps those that fit. Three reserved questions per topic check the proposed solution. The app can ask for clarification if candidate interpretations conflict. Neither successful checks nor a plausible explanation guarantee a correct answer.

The computation runs locally with no ChatGPT dependency, separate AI service or API fees. Existing optional web research still uses internet sources. This release adds a specialized calculation learner. It cannot infer arbitrary procedures, reproduce a general language model or learn freely from every conversation.

## Research behind the choices

- OpenAI’s [GPT-4 Technical Report](https://arxiv.org/abs/2303.08774) describes next-token pretraining and behavioral post-training. Auron does not have those weights or that training scale.
- [Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165) describes learning patterns from examples in context. Auron searches a limited set of expressions using worked examples.
- [Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) studies demonstrations and ranked feedback. Auron uses original labeled demonstrations and supervised classification. It does not use reinforcement learning from human feedback.
- [Training Verifiers to Solve Math Word Problems](https://arxiv.org/abs/2110.14168) studies checking candidate solutions with a learned verifier. Auron uses deterministic checks against reserved answers.

## Evidence and limits

The development set yielded 30 correct answers and two requests for clarification across 32 questions after tuning. A separate set written after the solver was frozen gave 15 correct answers and one request for clarification on 16 questions. All are within the eight supported topics. These are small developer-written tests, not independent benchmarks. The original task-transfer score is still 36/64. A mobile-sized Chromium check included an offline-only local test server, follow-ups, saving, reloading and forgetting the sample lesson. A physical iPhone has not been tested.

Rebuild the pinned standalone app using the existing workflow, then run `node --test examples323.test.cjs`, `node audit323.cjs` and `node audit323.cjs --fresh`.
