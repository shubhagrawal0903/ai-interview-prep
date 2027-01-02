"""Ask the models to check every sample answer, with the prompt the app uses.

Run: python evals/run.py                                   both models from the app
     python evals/run.py --model groq:openai/gpt-oss-20b   any other model
     python evals/run.py --ids a19,a46                     only these answers, to save quota

Results are saved after every answer, so a stopped run continues where it left off.
Keys are read from .env.local: GOOGLE_API_KEY and GROQ_API_KEY.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from common import (
    DATASET_FILE, MODELS_FILE, PROMPT_FILE, RESULTS_DIR, ROOT,
    build_prompt, fingerprint, read_json, write_json,
)

# Seconds between requests, to stay under the free limits per minute
PAUSE = {"gemini": 5.0, "groq": 7.0}
MAX_ATTEMPTS = 5
TIMEOUT = 60


def load_keys() -> None:
    env_file = ROOT / ".env.local"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        match = re.match(r"\s*(GOOGLE_API_KEY|GROQ_API_KEY)\s*=\s*(.*?)\s*$", line)
        if match:
            os.environ.setdefault(match.group(1), match.group(2).strip("\"'"))


def post(url: str, headers: dict, body: dict) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        # Groq rejects Python's default user agent
        headers={"Content-Type": "application/json", "User-Agent": "interview-prep-evals", **headers},
    )
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        return json.load(response)


def ask_gemini(model: str, system: str, prompt: str, schema: dict) -> str:
    reply = post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        {"x-goog-api-key": os.environ["GOOGLE_API_KEY"]},
        {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseJsonSchema": schema},
        },
    )
    return reply["candidates"][0]["content"]["parts"][0]["text"]


def ask_groq(model: str, system: str, prompt: str, schema: dict) -> str:
    reply = post(
        "https://api.groq.com/openai/v1/chat/completions",
        {"Authorization": f"Bearer {os.environ['GROQ_API_KEY']}"},
        {
            "model": model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "reasoning_effort": "low",
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "feedback", "strict": True, "schema": schema},
            },
        },
    )
    return reply["choices"][0]["message"]["content"]


ASK = {"gemini": ask_gemini, "groq": ask_groq}


def check(provider: str, model: str, system: str, prompt: str, schema: dict) -> dict:
    """One verdict. Waits and repeats while the provider is busy or the limit per minute is reached."""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        started = time.perf_counter()
        try:
            reply = json.loads(ASK[provider](model, system, prompt, schema))
            return {
                "verdict": bool(reply["is_correct_enough"]),
                "feedback": reply["feedback"],
                "ms": round((time.perf_counter() - started) * 1000),
            }
        except urllib.error.HTTPError as error:
            message = error.read().decode(errors="replace")
            is_busy = error.code == 429 or error.code >= 500
            is_daily_limit = error.code == 429 and re.search(r"PerDay|per day", message)
            if not is_busy or is_daily_limit or attempt == MAX_ATTEMPTS:
                raise RuntimeError(f"{error.code}: {message[:300]}") from error
        except (urllib.error.URLError, TimeoutError):
            if attempt == MAX_ATTEMPTS:
                raise
        time.sleep(10 * attempt)
    raise AssertionError("unreachable")


def run(provider: str, model: str, only_ids: set[str]) -> str:
    name = f"{provider}:{model}"
    path = RESULTS_DIR / (re.sub(r"[^\w.-]+", "_", name) + ".json")
    results = read_json(path, default={"model": name, "answers": {}})
    config = read_json(PROMPT_FILE)
    asked = 0

    system = "\n".join(config["system"])
    for item in read_json(DATASET_FILE):
        if only_ids and item["id"] not in only_ids:
            continue
        key = fingerprint(config, item)
        if results["answers"].get(item["id"], {}).get("fingerprint") == key:
            continue
        if asked:
            time.sleep(PAUSE[provider])
        try:
            prompt = build_prompt(config["prompt"], item)
            answer = check(provider, model, system, prompt, config["schema"])
        except Exception as error:  # Report it and keep what is saved so far
            return f"{name}: stopped at {item['id']} after {asked} new answers. {error}"
        asked += 1
        results["answers"][item["id"]] = {"fingerprint": key, **answer}
        write_json(path, results)

    return f"{name}: done, {asked} new answers, {len(results['answers'])} in total"


def main() -> None:
    parser = argparse.ArgumentParser(description="Let the models check the sample answers")
    parser.add_argument("--model", help="provider:model, instead of the models in the app")
    parser.add_argument("--ids", default="", help="comma-separated answer IDs, instead of all")
    options = parser.parse_args()

    load_keys()
    targets = [options.model.split(":", 1)] if options.model else [
        (provider, model) for provider, model in read_json(MODELS_FILE).items() if provider in ASK
    ]
    only_ids = set(filter(None, options.ids.split(",")))
    with ThreadPoolExecutor() as pool:
        for message in pool.map(lambda target: run(*target, only_ids), targets):
            print(message, flush=True)


if __name__ == "__main__":
    main()
