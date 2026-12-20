#!/usr/bin/env python3
"""Prepare World releases or check availability across all public calendars."""

import argparse
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
MANIFEST_PATH = ROOT / "dist" / "content" / "manifest.json"
QUEUE_PATH = ROOT / "content" / "release-queue.json"
STATUS_PATH = ROOT / "content" / "review-status.json"
TIME_ZONE = "America/Los_Angeles"
INITIAL_RUNWAY = 14
DEPLOYMENT_LEAD_DAYS = 1


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def validate_manifest_schedule(manifest):
    schedule = manifest.get("releaseSchedule", [])
    history = manifest.get("releaseHistory", [])
    entries = manifest.get("editions", []) + manifest.get("themeEditions", [])
    available = {item["id"] for item in entries}
    dates = []
    edition_ids = []
    try:
        for item in schedule:
            dates.append(date.fromisoformat(item["date"]))
            edition_ids.append(item["edition"])
    except (KeyError, TypeError, ValueError) as error:
        raise ValueError("A release schedule entry needs a valid date and edition ID.") from error
    if len(dates) != len(set(dates)):
        raise ValueError("Two editions are assigned to the same release date.")
    if len(edition_ids) != len(set(edition_ids)):
        raise ValueError("An edition appears more than once in the release schedule.")
    history_ids = [item.get("edition") for item in history]
    history_dates = [item.get("date") for item in history]
    if any(not isinstance(value, str) for value in history_ids + history_dates):
        raise ValueError("A release history entry needs a date and edition ID.")
    if len(history_ids) != len(set(history_ids)) or set(history_ids) & set(edition_ids):
        raise ValueError("An edition appears more than once in the release history.")
    if any(edition not in available for edition in history_ids):
        raise ValueError("The release history refers to an edition missing from the manifest.")
    if any(edition not in available for edition in edition_ids):
        raise ValueError("The release schedule refers to an edition missing from the manifest.")
    ordered = sorted(dates)
    if ordered and ordered != [ordered[0] + timedelta(days=index) for index in range(len(ordered))]:
        raise ValueError("Release dates must be consecutive so the daily schedule has no gaps.")
    all_dates = [date.fromisoformat(value) for value in history_dates] + dates
    first_assigned = min(all_dates, default=None)
    if first_assigned and manifest.get("releaseStartDate") != first_assigned.isoformat():
        raise ValueError("releaseStartDate must match the first scheduled edition.")


def prepare_release_schedule():
    manifest = read_json(MANIFEST_PATH)
    validate_manifest_schedule(manifest)
    queue = read_json(QUEUE_PATH)
    state = read_json(STATUS_PATH) if STATUS_PATH.exists() else {"games": {}}
    available = {item["id"] for item in manifest.get("editions", []) + manifest.get("themeEditions", [])}
    queue_ids = queue.get("editions", [])
    if len(queue_ids) != len(set(queue_ids)):
        raise ValueError("The approved release queue contains duplicate editions.")
    unknown = [edition for edition in queue_ids if edition not in available]
    if unknown:
        raise ValueError(f"The release queue contains unknown editions: {', '.join(unknown)}")
    for edition in queue_ids:
        status = state.get("games", {}).get(edition, {})
        if not status.get("approved") or ("country-games" not in status.get("completedStyles", []) and status.get("approvalBasis") != "explicit-release-request"):
            raise ValueError(f"{edition} must be played in Country games and approved before scheduling.")

    schedule = manifest.get("releaseSchedule", [])
    history = manifest.get("releaseHistory", [])
    today = datetime.now(ZoneInfo(TIME_ZONE)).date()
    history.extend(item for item in schedule if date.fromisoformat(item["date"]) < today)
    schedule = [item for item in schedule if date.fromisoformat(item["date"]) >= today]
    if not queue_ids:
        raise ValueError("No approved games are waiting in the release queue.")
    existing_ids = {item["edition"] for item in schedule} | {item["edition"] for item in history}
    new_ids = [edition for edition in queue_ids if edition not in existing_ids]
    first_release = today + timedelta(days=DEPLOYMENT_LEAD_DAYS)

    if not manifest.get("releaseStartDate") and len(queue_ids) < INITIAL_RUNWAY:
        raise ValueError(
            f"Approve at least {INITIAL_RUNWAY} games before starting the daily schedule; "
            f"{len(queue_ids)} are currently queued."
        )
    if schedule:
        dated = [date.fromisoformat(item["date"]) for item in schedule]
        last_date = max(dated)
        first_release = max(last_date + timedelta(days=1), today + timedelta(days=1))

    for offset, edition in enumerate(new_ids):
        schedule.append({
            "date": (first_release + timedelta(days=offset)).isoformat(),
            "edition": edition,
        })

    schedule.sort(key=lambda item: item["date"])
    manifest["timeZone"] = TIME_ZONE
    manifest["releaseHistory"] = history
    if not manifest.get("releaseStartDate") and schedule:
        manifest["releaseStartDate"] = schedule[0]["date"]
    manifest["releaseSchedule"] = schedule
    validate_manifest_schedule(manifest)
    write_json(MANIFEST_PATH, manifest)
    return manifest


# Checked against the public game definitions in test_release_schedule.py.
CALENDARS = {
    "World": "content/manifest.json",
    "Pop Culture": "pop/schedule.json",
    "History": "history/schedule.json",
    "Nature & Science": "nature/schedule.json",
    "NFL": "nfl/schedule.json",
    "MLB": "mlb/schedule.json",
}


def available_dates(calendar_path, today):
    """Count a date only when its game and any required sports picker exist."""
    calendar = read_json(calendar_path)
    world = calendar_path.name == "manifest.json"
    if world:
        entries = calendar.get("editions", []) + calendar.get("themeEditions", [])
        files = {entry["id"]: entry["file"] for entry in entries}
    seen, available = set(), set()
    folder = calendar_path.parent
    for row in calendar["releaseSchedule" if world else "releases"]:
        day = date.fromisoformat(row["date"])
        if day in seen or day.isoformat() != row["date"]:
            raise ValueError(f"Invalid or duplicate date in {calendar_path.name} on {day}")
        seen.add(day)
        if day < today:
            continue
        edition = row["id"] if folder.name in ("nfl", "mlb") else row["edition"]
        file = files.get(edition) if world else row.get("file")
        if not file or not (folder / file).is_file():
            continue
        payload = read_json(folder / file)
        # Older NFL files have no id. Their schedule supplies the identity.
        if folder.name != "nfl" and payload.get("id") != edition:
            continue
        if folder.name in ("nfl", "mlb"):
            if isinstance(payload.get('guessNames'), list) and payload['guessNames']:
                available.add(day)
                continue
            picker = payload.get("playerCatalog")
            if folder.name == "nfl":
                picker = "teams.json" if payload.get("entity") == "team" else picker or "players.json"
            if not picker or not (folder / picker).is_file():
                continue
        available.add(day)
    return available


def first_gap(today, calendars, required):
    # Count each date separately. A category can return after a one-day gap.
    day = today
    while sum(day in dates for dates in calendars) >= required:
        day += timedelta(days=1)
    return day


def runway_report(calendars, today, warning_days):
    rows = []
    for name, dates in calendars.items():
        gap = first_gap(today, [dates], 1)
        days = (gap - today).days
        through = gap - timedelta(days=1) if days else "—"
        rows.append((days, name, through, gap))
    low = min(rows)[0] < warning_days
    lines = [f"Go Figure daily schedule for {today} Pacific, including today.", "",
             "| Category | Days left | Covered through | First gap |",
             "| --- | ---: | --- | --- |"]
    for days, name, through, gap in sorted(rows):
        lines.append(f"| {name} | {days} | {through} | {gap} |")
    lines.append("")
    for count in (6, 4):
        gap = first_gap(today, calendars.values(), count)
        lines.append(f"- The first day with fewer than {count} games is {gap}.")
    if low:
        lines.extend(["", f"Below {warning_days} days — " +
                      ", ".join(name for days, name, _, _ in sorted(rows) if days < warning_days) + ".",
                      "Check for missing game files and schedule reviewed editions for the gaps."])
    return low, "\n".join(lines)


def check_release_runway(warning_days=14, github_output=None):
    today = datetime.now(ZoneInfo(TIME_ZONE)).date()
    calendars = {name: available_dates(ROOT / "dist" / path, today)
                 for name, path in CALENDARS.items()}
    low, report = runway_report(calendars, today, warning_days)
    print(report)
    if github_output:
        # The daily reminder treats short coverage as data, never a command error.
        with github_output.open("a", encoding="utf-8") as output:
            print(f"low={str(low).lower()}", file=output)
        return 0
    validate_manifest_schedule(read_json(MANIFEST_PATH))
    return int(low)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("prepare", help="Assign approved games to daily release dates")
    check = subparsers.add_parser("check", help="Check how many daily editions remain scheduled")
    check.add_argument("--warning-days", type=int, default=14)
    check.add_argument("--github-output", type=Path, help="Write reminder status to a GitHub Actions output file")
    args = parser.parse_args()
    if args.command == "prepare":
        manifest = prepare_release_schedule()
        print(f"Prepared {len(manifest['releaseSchedule'])} daily releases, starting {manifest['releaseStartDate']}.")
    else:
        raise SystemExit(check_release_runway(args.warning_days, args.github_output))


if __name__ == "__main__":
    main()
