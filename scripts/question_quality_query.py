#!/usr/bin/env python3
"""Print execute-sql input for a bounded, aggregate-only question quality report.

No network access. Execute the output through the connected PostHog tool only
after its required project/schema checks; question_attempted is newly added.
"""
import argparse
import datetime as dt
import json
from zoneinfo import ZoneInfo

PACIFIC = ZoneInfo('America/Los_Angeles')
UTC = dt.timezone.utc


def build(start=None, end=None, *, days=7, include_today=False, now=None, offset=0):
    now = now or dt.datetime.now(UTC)
    if now.tzinfo is None:
        raise ValueError('now must have a timezone')
    today = now.astimezone(PACIFIC).date()
    end = end or (today if include_today else today - dt.timedelta(days=1))
    start = start or end - dt.timedelta(days=days - 1)
    if days < 1 or start > end or (end - start).days >= 31:
        raise ValueError('Use an ordered range of 1–31 Pacific days')
    if not isinstance(offset, int) or offset < 0:
        raise ValueError('offset must be a nonnegative integer')
    lower = dt.datetime.combine(start, dt.time.min, PACIFIC).astimezone(UTC)
    upper = min(dt.datetime.combine(end + dt.timedelta(days=1), dt.time.min, PACIFIC).astimezone(UTC), now.astimezone(UTC))
    if lower >= upper:
        raise ValueError('The requested range has no elapsed time')
    stamp = lambda value: value.strftime('%Y-%m-%d %H:%M:%S')
    key = 'tuple(person_id, properties.edition)'
    aggregates = [
        ('started_players', "event = 'question_started'"),
        ('finished_players', "event = 'question_completed'"),
        ('gave_up_players', "event = 'question_completed' AND properties.outcome = 'gave_up'"),
        ('choice_first_attempt_players', "event = 'question_attempted' AND properties.attempt_kind = 'choice' AND toInt(properties.attempt_number) = 1"),
        ('choice_first_correct_players', "event = 'question_attempted' AND properties.attempt_kind = 'choice' AND toInt(properties.attempt_number) = 1 AND properties.result = 'correct'"),
        ('choice_second_attempt_players', "event = 'question_attempted' AND properties.attempt_kind = 'choice' AND toInt(properties.attempt_number) = 2"),
        ('board_attempt_players', "event = 'question_attempted' AND properties.attempt_kind = 'board'"),
    ]
    fields = [f"    uniqIf({key}, {condition}) AS {name}" for name, condition in aggregates]
    # Completed-score buckets are deduplicated; a replayed event is not another
    # player's result. Round maximums differ, so retain the exact 0–5 scores.
    fields += [f"    uniqIf({key}, event = 'question_completed' AND toInt(properties.points) = {points}) AS completed_score_{points}"
               for points in range(6)]
    fields += [
        "    countIf(event = 'question_attempted' AND properties.attempt_kind = 'board' AND properties.result = 'correct') AS board_hit_events",
        "    countIf(event = 'question_attempted' AND properties.attempt_kind = 'board' AND properties.result = 'incorrect') AS board_miss_events",
    ]
    metrics = ',\n'.join(fields)
    query = f"""SELECT
    properties.edition AS edition,
    properties.question_style AS game,
    toInt(properties.question_number) AS round_number,
    if(empty(coalesce(properties.content_version, '')), 'legacy', properties.content_version) AS content_version,
{metrics}
FROM events
WHERE timestamp >= toDateTime('{stamp(lower)}', 'UTC')
  AND timestamp < toDateTime('{stamp(upper)}', 'UTC')
  AND properties.$host = 'www.playgofigure.com'
  AND event IN ('question_started', 'question_completed', 'question_attempted')
GROUP BY edition, game, round_number, content_version
ORDER BY edition, game, round_number, content_version
LIMIT 500 OFFSET {offset}"""
    return {
        'query': query,
        'truncate': False,
        'context': 'Noncanonical question-level editorial diagnostic by content version; governed catalog consulted: no match.'
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--start', type=dt.date.fromisoformat, help='First Pacific date')
    parser.add_argument('--end', type=dt.date.fromisoformat, help='Last Pacific date, inclusive')
    parser.add_argument('--days', type=int, default=7)
    parser.add_argument('--include-today', action='store_true', help='Include partial today in the selected number of days')
    parser.add_argument('--offset', type=int, default=0, help='Read the next page if 500 aggregate rows are returned')
    args = parser.parse_args()
    try:
        result = build(args.start, args.end, days=args.days, include_today=args.include_today, offset=args.offset)
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps(result))


if __name__ == '__main__':
    main()
