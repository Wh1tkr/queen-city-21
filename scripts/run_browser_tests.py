"""Run one CI browser shard after checking that the shards cover discovery exactly."""

import argparse
from collections import Counter
import os
from pathlib import Path
import sys
import unittest


TESTS = Path(__file__).resolve().parents[1] / "tests"
GROUPS = {
    "worlds": ("test_cinematic_table", "test_table_studio", "test_load_speed"),
    "core": (
        "test_table", "test_daily", "test_trilux", "test_count_plays", "test_round_collection",
        "test_viewport", "test_offline", "test_sound", "test_now_playing", "test_ios_bridge",
        "test_journey_integration", "test_home_lounge", "test_training", "test_club", "test_weekly",
    ),
    "shared": (
        "test_table_chat", "test_shared_rounds", "test_multiplayer_relay", "test_coach_shared", "test_table_service",
    ),
    "session": ("test_session_safety",),
}


def cases(suite):
    for test in suite:
        if isinstance(test, unittest.TestSuite):
            yield from cases(test)
        else:
            yield test


def validated_suites():
    modules = [module for group in GROUPS.values() for module in group]
    files = {
        ".".join(path.relative_to(TESTS).with_suffix("").parts)
        for path in TESTS.rglob("test*.py")
    }
    duplicates = sorted(module for module, count in Counter(modules).items() if count > 1)
    missing, extra = sorted(files - set(modules)), sorted(set(modules) - files)
    if duplicates or missing or extra:
        raise RuntimeError(
            "Update GROUPS in scripts/run_browser_tests.py: "
            f"unassigned modules={missing}, missing files={extra}, duplicate assignments={duplicates}"
        )

    sys.path.insert(0, str(TESTS))
    loader = unittest.TestLoader()
    discovered = loader.discover(str(TESTS))
    suites = {
        name: loader.loadTestsFromNames(sorted(group)) for name, group in GROUPS.items()
    }
    if loader.errors:
        raise RuntimeError("Browser test import failed:\n" + "\n".join(loader.errors))
    expected = Counter(test.id() for test in cases(discovered))
    assigned = Counter(test.id() for suite in suites.values() for test in cases(suite))
    if expected != assigned:
        raise RuntimeError(
            f"Shard coverage differs from discovery: missing={dict(expected - assigned)}, "
            f"extra={dict(assigned - expected)}"
        )
    counts = ", ".join(f"{name}={suite.countTestCases()}" for name, suite in suites.items())
    print(f"Validated {sum(expected.values())} discovered browser tests: {counts}.", flush=True)
    return suites


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("group", nargs="?", choices=GROUPS)
    parser.add_argument("--check", action="store_true", help="validate inventory without running tests")
    args = parser.parse_args()
    if not args.check and not args.group:
        parser.error("choose a group, or use --check to validate inventory only")
    if not args.check and args.group == "shared" and not os.environ.get("QC21_SERVICE", "").strip():
        parser.error("the shared shard requires QC21_SERVICE so its real service test cannot be skipped")
    try:
        suites = validated_suites()
    except RuntimeError as error:
        print(error, file=sys.stderr)
        return 2
    if args.check:
        return 0
    result = unittest.TextTestRunner(verbosity=2).run(suites[args.group])
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
