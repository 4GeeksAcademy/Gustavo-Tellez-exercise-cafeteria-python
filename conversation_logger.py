import csv
from datetime import datetime, timezone
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent
LOG_PATH = PROJECT_DIR / "conversation_log.csv"
COLUMNS = ["actor", "message", "tool_call", "timestamp"]


def log_event(actor: str, message: str, tool_call: str = "") -> None:
    file_exists = LOG_PATH.exists()
    with LOG_PATH.open("a+", encoding="utf-8", newline="") as log_file:
        writer = csv.DictWriter(log_file, fieldnames=COLUMNS)
        if not file_exists or LOG_PATH.stat().st_size == 0:
            writer.writeheader()
        writer.writerow({
            "actor": actor,
            "message": message,
            "tool_call": tool_call,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
