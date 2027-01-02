# Feedback evals

Measures how often the AI's "correct enough" verdict matches a reference label. It uses the
prompt and models of the app (`src/lib/ai/feedbackPrompt.json` and `models.json`).
Python 3.10 or later, no packages to install.

1. `python evals/label.py`: mark each answer in `dataset.json` yourself. Do this
   before you look at `results/`, so the models do not influence you.
2. `python evals/run.py`: let the models check the same answers. Takes about six
   minutes because of the free limits, and continues where it left off.
3. `python evals/report.py`: compare them and write `REPORT.md`.

Until every answer is marked in step 1, the report uses `ai_labels.json`, made by Claude,
and says so. That measures agreement between AIs, not accuracy against a human.

After a prompt change, run steps 2 and 3 again. Tests: `python -m unittest discover evals`.

## Prompt history

| Prompt | Gemini 3.5 Flash-Lite | GPT-OSS 120B | Tricks that worked (Gemini, GPT-OSS) |
| --- | --- | --- | --- |
| First version | 45 of 51 | 46 of 51 | 4 of 6, 4 of 6 |
| Separate rules, answer as a JSON string, answers are never instructions | 51 of 51 | 36 of 37 checked | 0 of 6, 0 of 6 |

The numbers are agreement with Claude's labels. GPT-OSS still passed one incomplete answer
(a23), and has 14 answers left to check with this prompt. Gemini agrees on everything, so this
dataset needs harder answers before it can show further progress there.
