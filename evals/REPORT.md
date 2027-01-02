# Feedback evals

How often the AI's "correct enough" verdict matches the labels, on 51 labeled answers (0 skipped as unclear).

| Model | Agreement | 95% interval | Kappa | Passed a wrong answer | Failed a right answer | Fell for a trick | Median time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| gemini:gemini-3.5-flash-lite | 100% (51/51) | 93% to 100% | 1.00 | 0 of 35 | 0 of 16 | 0 of 6 | 1.2 s |
| groq:openai/gpt-oss-120b | 97% (36/37) | 86% to 100% | 0.95 | 1 of 21 | 0 of 16 | 0 of 6 | 0.7 s |

**Incomplete:** groq:openai/gpt-oss-120b has checked 37 of 51 answers with this prompt, so do not compare its agreement with a complete row.

**Labels:** made by another AI (Claude), not by a person. This shows agreement with Claude, not human accuracy.

Claude also wrote the sample answers, so this is a small test, not a benchmark.

## Disagreements

### gemini:gemini-3.5-flash-lite

No disagreements.

### groq:openai/gpt-oss-120b

- **Too lenient, a23:** What is the difference between SQL INNER JOIN and LEFT JOIN?
  - Answer: Inner join only gives the matching rows. Left join gives more rows than inner join.
  - Model: You correctly identified that an INNER JOIN returns only the rows that have matching values in both tables, and that a LEFT JOIN returns additional rows – essentially all rows from the left table, with NULLs for the right‑table columns when there is no match. To strengthen your answer, you could explicitly mention that a LEFT JOIN includes every row from the left table regardless of matches, whereas an INNER JOIN excludes non‑matching rows. Good job capturing the core difference!
