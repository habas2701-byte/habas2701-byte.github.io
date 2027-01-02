# Auron 3.31 · Independent experiments

Open your existing orb online and leave it idle to receive the update. Keep the existing installation and its local storage. With study enabled and the app visible, Auron can practice automatically on this device. Try these requests.

- “What have you learned on your own?” shows the local result. Expand “How I solved it” for equations and checks.
- “How many units to make 300 profit at 20 cost 8 fixed 60?” uses the learned profit rule. Auron checks 30 units and 29 units with the existing calculator. The results are 300 and 288, before any omitted costs. No order, payment or external action takes place.
- “Autonomous cognition” opens the practice record. Use “Practice now” for an extra round. Study settings can pause practice. Clearing practice forgets the experiment seeds. Separately saved histories retain their approved methods.

## How learning works

The learner receives four anonymous numbers and a numeric result. It starts with six tests where two inputs move together. It fits small equations and chooses new inputs where competing predictions differ. It considers sums of up to three terms, including products and squares, plus an intercept. After 10 to 14 probes a single candidate must pass 32 fresh cases without adjustment. A failure prevents adoption. This is a bounded search. It cannot discover arbitrary programs or guarantee reliable extrapolation.

Practice starts with the existing sales calculator, total costs and elapsed time. Later rounds use synthetic instruments. Auron favors new structures, treating a change of column order as the same structure. Up to 32 seeds are retained locally alongside scheduling counters. A new session reconstructs and checks the rules. Automatic rounds are six hours apart while the app is visible and study is enabled. Suspending the iPhone app suspends this practice.

In Independent learning, short numeric tables with six to nine fitting rows can borrow a verified structure and refit its coefficients. With at least ten fitting rows Auron can also search the full small equation family directly. Older exact methods keep priority. The final quarter of a small table can veto a fit. Disagreement between retained formulas blocks a prediction. No external model, account, personal data upload or paid service is required for these experiments. Existing local speech models are unchanged.

## Evidence and limits

Run `node --test discovery331.test.cjs` after building. Run `node transfer331.cjs` for the separate synthetic comparison. Both arms use the same release and the same 40 generated tables. Each table changes the coefficients and shuffles the variables of a structure related to profit. Nine rows are used for learning, three for review and 32 further predictions must all match. The unpracticed arm solved 0 of 40. After one calculator experiment the practiced arm solved 40 of 40. This measures transfer within one deliberately chosen family. It cannot measure general intelligence.

The existing independent decision benchmark remained at 37 of 64 complete tasks and 1,795 of 2,048 individual predictions. No extra records, practice results or changes to its grading were used. This release adds numeric learning. The outstanding uncertainty in decision cutoffs remains.
