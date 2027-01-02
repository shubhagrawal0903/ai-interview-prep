"""Files and helpers shared by the eval scripts. Standard library only."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

EVALS_DIR = Path(__file__).resolve().parent
ROOT = EVALS_DIR.parent
DATASET_FILE = EVALS_DIR / "dataset.json"
LABELS_FILE = EVALS_DIR / "labels.json"  # Made by a person with label.py
AI_LABELS_FILE = EVALS_DIR / "ai_labels.json"  # Made by Claude, used until labels.json is complete
RESULTS_DIR = EVALS_DIR / "results"
REPORT_FILE = EVALS_DIR / "REPORT.md"
# The same files the app uses, so the evals measure what runs in production
PROMPT_FILE = ROOT / "src" / "lib" / "ai" / "feedbackPrompt.json"
MODELS_FILE = ROOT / "src" / "lib" / "ai" / "models.json"


def read_json(path: Path, default=None):
    if default is not None and not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, data) -> None:
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def build_prompt(template: list[str], item: dict) -> str:
    """Fills in the prompt like src/lib/ai/feedbackRequest.ts does, with each value as a JSON string."""
    values = {
        "question": item["question"],
        "correctAnswer": item["expected"],
        "userAnswer": item["answer"],
    }
    return re.sub(r"\{\{(\w+)\}\}", lambda match: json.dumps(values[match.group(1)], ensure_ascii=False), "\n".join(template))


def fingerprint(config: dict, item: dict) -> str:
    """Changes whenever the rules, the prompt, the schema or the answer changes."""
    request = [config["system"], build_prompt(config["prompt"], item), config["schema"]]
    return hashlib.sha256(json.dumps(request, sort_keys=True).encode()).hexdigest()[:12]
