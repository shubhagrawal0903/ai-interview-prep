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
