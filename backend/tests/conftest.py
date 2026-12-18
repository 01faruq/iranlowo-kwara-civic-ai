from typing import Any

import pytest

_GOLDEN_EVAL_RESULTS: dict[str, tuple[str, bool]] = {}


def pytest_sessionstart(session: pytest.Session) -> None:
    """Reset Golden Eval result tracking at the start of each pytest session."""
    _ = session
    _GOLDEN_EVAL_RESULTS.clear()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo[Any]) -> Any:
    """Record pass/fail outcome for tests marked with @pytest.mark.golden_eval."""
    outcome = yield
    report: pytest.TestReport = outcome.get_result()
    if report.when != "call":
        return

    marker = item.get_closest_marker("golden_eval")
    if marker is None:
        return

    case_id = str(marker.kwargs.get("case_id", item.nodeid))
    bucket = str(marker.kwargs.get("bucket", "unknown"))
    _GOLDEN_EVAL_RESULTS[case_id] = (bucket, report.passed)


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    """Persist data/eval_summary.json only when all 25 Golden Eval cases ran."""
    _ = (session, exitstatus)
    if len(_GOLDEN_EVAL_RESULTS) != 25:
        return

    from app.config import get_settings
    from app.services.eval_reporter import write_eval_summary

    bucket_counts: dict[str, list[int]] = {}
    total_passed = 0
    for bucket, passed in _GOLDEN_EVAL_RESULTS.values():
        counts = bucket_counts.setdefault(bucket, [0, 0])
        counts[1] += 1
        if passed:
            counts[0] += 1
            total_passed += 1

    buckets = {
        bucket: f"{counts[0]}/{counts[1]}" for bucket, counts in sorted(bucket_counts.items())
    }
    settings = get_settings()
    write_eval_summary(
        settings.eval_summary_path,
        passed=total_passed,
        total=len(_GOLDEN_EVAL_RESULTS),
        buckets=buckets,
    )
