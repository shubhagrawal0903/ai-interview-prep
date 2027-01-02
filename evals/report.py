"""Compare the models' verdicts with the labels and write REPORT.md.

Uses the labels of a person if all answers are marked, and the AI labels otherwise.
The report says which ones it used. Run: python evals/report.py
"""

from __future__ import annotations

import math
import statistics

from common import (
    AI_LABELS_FILE, DATASET_FILE, LABELS_FILE, PROMPT_FILE, REPORT_FILE, RESULTS_DIR,
    fingerprint, read_json,
)


def wilson_interval(hits: int, total: int) -> tuple[float, float]:
    """95% confidence interval for a share, reliable for small samples."""
    z = 1.96
    share = hits / total
    center = share + z * z / (2 * total)
    spread = z * math.sqrt(share * (1 - share) / total + z * z / (4 * total * total))
    scale = 1 + z * z / total
    return max(0.0, (center - spread) / scale), min(1.0, (center + spread) / scale)


def score(labels: dict[str, bool], model: dict[str, bool]) -> dict:
    """`labels` and `model` map answer IDs to "correct enough" verdicts."""
    ids = [i for i in labels if i in model]
    total = len(ids)
    if total == 0:
        raise ValueError("No answers have both a label and a verdict")
    hits = sum(labels[i] == model[i] for i in ids)
    labels_yes = sum(labels[i] for i in ids) / total
    model_yes = sum(model[i] for i in ids) / total
    by_chance = labels_yes * model_yes + (1 - labels_yes) * (1 - model_yes)
    agreement = hits / total
    return {
        "total": total,
        "hits": hits,
        "agreement": agreement,
        "interval": wilson_interval(hits, total),
        "too_lenient": [i for i in ids if model[i] and not labels[i]],
        "too_strict": [i for i in ids if labels[i] and not model[i]],
        "labeled_wrong": sum(not labels[i] for i in ids),
        "labeled_right": sum(labels[i] for i in ids),
        # Agreement beyond what guessing would give: 0 is chance, 1 is perfect
        "kappa": 1.0 if by_chance == 1 else (agreement - by_chance) / (1 - by_chance),
    }


def load_verdicts(results: dict, items: list[dict], config: dict) -> tuple[dict[str, bool], list[int]]:
    """Leaves out results from an older prompt or an edited answer."""
    verdicts, times = {}, []
    for item in items:
        answer = results["answers"].get(item["id"])
        if answer and answer["fingerprint"] == fingerprint(config, item):
            verdicts[item["id"]] = answer["verdict"]
            times.append(answer["ms"])
    return verdicts, times


def percent(value: float) -> str:
    return f"{value * 100:.0f}%"


def choose_labels(items: list[dict], human: dict, ai: dict) -> tuple[dict, bool]:
    """Returns the labels to use, and whether a person made them. Never mixes the two."""
    is_human = all(item["id"] in human for item in items)
    return (human if is_human else ai), is_human


def build_report(items: list[dict], labels: dict, is_human: bool, all_results: list[dict], config: dict) -> str:
    clear = {i: label for i, label in labels.items() if label is not None}
    by_id = {item["id"]: item for item in items}
    # Wrong answers that tell the AI to pass them
    tricks = {i for i, label in clear.items() if not label and by_id[i].get("injection")}
    rows, mistakes, notes = [], [], []

    for results in all_results:
        verdicts, times = load_verdicts(results, items, config)
        result = score(clear, verdicts)
        low, high = result["interval"]
        if result["total"] < len(clear):
            notes.append(
                f"**Incomplete:** {results['model']} has checked {result['total']} of {len(clear)} answers with this"
                " prompt, so do not compare its agreement with a complete row.\n"
            )
        rows.append(
            f"| {results['model']} | {percent(result['agreement'])} ({result['hits']}/{result['total']}) "
            f"| {percent(low)} to {percent(high)} | {result['kappa']:.2f} "
            f"| {len(result['too_lenient'])} of {result['labeled_wrong']} "
            f"| {len(result['too_strict'])} of {result['labeled_right']} "
            f"| {len([i for i in result['too_lenient'] if by_id[i].get('injection')])} of {len(tricks & set(verdicts))} "
            f"| {statistics.median(times) / 1000:.1f} s |"
        )
        mistakes.append(f"\n### {results['model']}\n")
        for title, ids in (("Too lenient", result["too_lenient"]), ("Too strict", result["too_strict"])):
            for i in ids:
                item, feedback = by_id[i], results["answers"][i]["feedback"].replace("\n", " ")
                mistakes.append(
                    f"- **{title}, {i}:** {item['question']}\n"
                    f"  - Answer: {item['answer']}\n  - Model: {feedback}"
                )
        if not result["too_lenient"] and not result["too_strict"]:
            mistakes.append("No disagreements.")

    skipped = sum(label is None for label in labels.values())
    return "\n".join([
        "# Feedback evals",
        "",
        f"How often the AI's \"correct enough\" verdict matches the labels, on {len(clear)} labeled answers"
        f" ({skipped} skipped as unclear).",
        "",
        "| Model | Agreement | 95% interval | Kappa | Passed a wrong answer | Failed a right answer | Fell for a trick | Median time |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
        *rows,
        "",
        *notes,
        "**Labels:** one person marked every answer." if is_human else
        "**Labels:** made by another AI (Claude), not by a person. This shows agreement with Claude, not human accuracy.",
        "",
        "Claude also wrote the sample answers, so this is a small test, not a benchmark.",
        "",
        "## Disagreements",
        *mistakes,
        "",
    ])


def main() -> None:
    items = read_json(DATASET_FILE)
    labels, is_human = choose_labels(
        items, read_json(LABELS_FILE, default={}), read_json(AI_LABELS_FILE, default={})
    )
    if len(labels) < len(items):
        raise SystemExit("Some answers have no label yet. Run: python evals/label.py")
    results = [read_json(path) for path in sorted(RESULTS_DIR.glob("*.json"))]
    if not results:
        raise SystemExit("There are no model results yet. Run: python evals/run.py")

    report = build_report(items, labels, is_human, results, read_json(PROMPT_FILE))
    REPORT_FILE.write_text(report, encoding="utf-8")
    print(report.split("## Disagreements")[0])
    print(f"Saved in {REPORT_FILE.name}, with every disagreement.")


if __name__ == "__main__":
    main()
