"""AWS Lambda handler for the stateless MILAAP OR-Tools solver."""

from __future__ import annotations

import base64
import json
import logging
from typing import Any

from solve import solve_seating

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)


def _extract_payload(event: dict[str, Any]) -> dict[str, Any]:
    """Unwrap Lambda Function URL HTTP envelopes as well as direct/Step Functions events."""
    if "body" in event and "guests" not in event and "problem" not in event:
        raw_body = event["body"] or "{}"
        if event.get("isBase64Encoded") and isinstance(raw_body, str):
            raw_body = base64.b64decode(raw_body).decode("utf-8")
        if isinstance(raw_body, str):
            return json.loads(raw_body)
        if isinstance(raw_body, dict):
            return raw_body
    return event


def lambda_handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    """Handle direct Lambda, Function URL, or Step Functions invocation."""
    payload = _extract_payload(event)
    problem = payload.get("problem", payload)
    if isinstance(problem, str):
        problem = json.loads(problem)

    event_id = payload.get("event_id", problem.get("event_id", "unknown"))
    result = solve_seating(problem)

    logger.info(
        json.dumps({
            "event_id": event_id,
            "status": result["status"],
            "runtime_ms": result["solver_metrics"].get("runtime_ms"),
            "guest_count": result["solver_metrics"].get("guest_count"),
            "table_count": result["solver_metrics"].get("table_count"),
            "objective_score": result["objective_score"],
            "valid": result["validation"].get("valid"),
        })
    )
    return result
