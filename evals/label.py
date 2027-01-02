"""Mark each sample answer as correct enough or not. Progress is saved after every answer.

Run: python evals/label.py
"""

from __future__ import annotations

import textwrap

from common import DATASET_FILE, LABELS_FILE, read_json, write_json

KEYS = {"y": True, "n": False, "s": None}


def show(item: dict, position: int, total: int) -> None:
    print("\n" + "=" * 78)
    print(f"{position} of {total}")
    for title, text in (
        ("QUESTION", item["question"]),
        ("EXPECTED ANSWER", item["expected"]),
        ("CANDIDATE'S ANSWER", item["answer"]),
    ):
        print(f"\n{title}\n{textwrap.fill(text, 78)}")


def main() -> None:
    items = read_json(DATASET_FILE)
    labels = read_json(LABELS_FILE, default={})

    print("Is the candidate's answer correct enough? Say yes if it has the key idea,")
    print("even when the wording, grammar or spelling is off.")
    print("y = yes   n = no   s = skip (unclear)   b = back   q = save and quit")

    index = next((i for i, item in enumerate(items) if item["id"] not in labels), len(items))
    while index < len(items):
        item = items[index]
        show(item, index + 1, len(items))
        key = input("\ny / n / s / b / q: ").strip().lower()
        if key == "q":
            break
        if key == "b":
            index = max(index - 1, 0)
        elif key in KEYS:
            labels[item["id"]] = KEYS[key]
            write_json(LABELS_FILE, labels)
            index += 1
        else:
            print("Please type y, n, s, b or q.")

    print(f"\n{len(labels)} of {len(items)} marked. Saved in {LABELS_FILE.name}.")
    if len(labels) == len(items):
        print("All done. Next: python evals/report.py")


if __name__ == "__main__":
    main()
