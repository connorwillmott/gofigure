#!/usr/bin/env python3
"""Run Go Figure's local, play-through editorial review page."""

import json
import os
import re
import sys
import webbrowser
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
MANIFEST_PATH = ROOT / "dist" / "content" / "manifest.json"
STATUS_PATH = CONTENT / "review-status.json"
QUEUE_PATH = CONTENT / "release-queue.json"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from release_schedule import prepare_release_schedule


def load_json(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def save_json(path, value):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def utc_now():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class ReviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def translate_path(self, path):
        # Public assets keep their root URLs while editorial tools stay under /tools/.
        dist = (ROOT / "dist").resolve()
        candidate = (dist / unquote(urlparse(path).path).lstrip("/")).resolve()
        if candidate.is_relative_to(dist) and candidate.exists():
            return str(candidate)
        return super().translate_path(path)

    def send_json(self, status, payload):
        encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self):
        if urlparse(self.path).path == "/api/state":
            manifest = load_json(MANIFEST_PATH, {})
            status = load_json(STATUS_PATH, {"schemaVersion": 1, "games": {}})
            queue = load_json(QUEUE_PATH, {"schemaVersion": 1, "editions": []})
            schedule_entries = manifest.get("releaseHistory", []) + manifest.get("releaseSchedule", [])
            schedule = {item["edition"]: item["date"] for item in schedule_entries}
            edition_ids = [item["id"] for item in manifest.get("editions", []) + manifest.get("themeEditions", [])]
            queue_ids = queue.get("editions", [])
            games = []
            for edition in edition_ids:
                game = status.get("games", {}).get(edition, {})
                games.append({
                    "id": edition,
                    "completedStyles": game.get("completedStyles", []),
                    "approved": bool(game.get("approved")),
                    "approvedAt": game.get("approvedAt"),
                    "queued": edition in queue_ids,
                    "releaseDate": schedule.get(edition),
                })
            self.send_json(200, {
                "games": games,
                "queue": queue_ids,
                "releaseStartDate": manifest.get("releaseStartDate"),
                "timeZone": manifest.get("timeZone", "America/Los_Angeles"),
            })
            return
        super().do_GET()

    def do_POST(self):
        route = urlparse(self.path).path
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 8192:
            self.send_json(400, {"error": "Invalid request size."})
            return
        try:
            body = json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError):
            self.send_json(400, {"error": "Request must be valid JSON."})
            return

        if route == "/api/completed":
            edition = body.get("edition")
            style = body.get("style")
            if style != "country-games" or not self.valid_edition(edition):
                self.send_json(400, {"error": "Unknown edition or question style."})
                return
            state = load_json(STATUS_PATH, {"schemaVersion": 1, "games": {}})
            game = state.setdefault("games", {}).setdefault(edition, {"completedStyles": [], "approved": False})
            if style not in game.setdefault("completedStyles", []):
                game["completedStyles"].append(style)
            game["lastPlayedAt"] = utc_now()
            state["schemaVersion"] = 1
            save_json(STATUS_PATH, state)
            self.send_json(200, {"ok": True, "completedStyles": game["completedStyles"]})
            return

        if route == "/api/approve":
            edition = body.get("edition")
            if not self.valid_edition(edition):
                self.send_json(400, {"error": "Unknown edition."})
                return
            state = load_json(STATUS_PATH, {"schemaVersion": 1, "games": {}})
            game = state.get("games", {}).get(edition, {})
            if "country-games" not in game.get("completedStyles", []):
                self.send_json(409, {"error": "Play all five rounds in Country games before approving this edition."})
                return
            queue = load_json(QUEUE_PATH, {"schemaVersion": 1, "editions": []})
            if edition not in queue["editions"]:
                queue["editions"].append(edition)
            game["approved"] = True
            game["approvedAt"] = utc_now()
            state["schemaVersion"] = 1
            queue["schemaVersion"] = 1
            save_json(STATUS_PATH, state)
            save_json(QUEUE_PATH, queue)
            self.send_json(200, {"ok": True, "queue": queue["editions"]})
            return

        if route == "/api/withdraw":
            edition = body.get("edition")
            if not self.valid_edition(edition):
                self.send_json(400, {"error": "Unknown edition."})
                return
            manifest = load_json(MANIFEST_PATH, {})
            assigned = manifest.get("releaseHistory", []) + manifest.get("releaseSchedule", [])
            if any(item["edition"] == edition for item in assigned):
                self.send_json(409, {"error": "This game already has a release date and cannot be withdrawn here."})
                return
            queue = load_json(QUEUE_PATH, {"schemaVersion": 1, "editions": []})
            if edition not in queue.get("editions", []):
                self.send_json(409, {"error": "This edition is not in the release queue."})
                return
            queue["editions"].remove(edition)
            state = load_json(STATUS_PATH, {"schemaVersion": 1, "games": {}})
            game = state.get("games", {}).get(edition, {})
            game["approved"] = False
            game.pop("approvedAt", None)
            save_json(QUEUE_PATH, queue)
            save_json(STATUS_PATH, state)
            self.send_json(200, {"ok": True, "queue": queue["editions"]})
            return

        if route == "/api/publish":
            try:
                manifest = prepare_release_schedule()
            except (ValueError, KeyError) as error:
                self.send_json(409, {"error": str(error)})
                return
            schedule = manifest["releaseSchedule"]
            self.send_json(200, {
                "ok": True,
                "releaseStartDate": manifest["releaseStartDate"],
                "scheduledCount": len(schedule),
                "lastReleaseDate": schedule[-1]["date"],
            })
            return

        self.send_json(404, {"error": "Unknown review action."})

    @staticmethod
    def valid_edition(edition):
        if not isinstance(edition, str) or not re.fullmatch(r"RF-\d{3}", edition):
            return False
        manifest = load_json(MANIFEST_PATH, {})
        return any(item["id"] == edition for item in manifest.get("editions", []) + manifest.get("themeEditions", []))


def main():
    port = int(os.environ.get("GOFIGURE_REVIEW_PORT", "8765"))
    url = f"http://127.0.0.1:{port}/tools/review/index.html"
    server = ThreadingHTTPServer(("127.0.0.1", port), ReviewHandler)
    print(f"Go Figure review is running at {url}")
    print("Only this computer can connect. Press Ctrl+C to stop.")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nReview server stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
