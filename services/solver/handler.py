"""AWS Lambda handler for the stateless MILAAP OR-Tools solver."""

from __future__ import annotations

import json
import logging
from typing import Any

from solve import solve_seating

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)


def lambda_handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    """Handle direct Lambda or Step Functions invocation with a validated problem payload."""
    problem = event.get("problem", event)
    if isinstance(problem, str):
        problem = json.loads(problem)

    event_id = event.get("event_id", problem.get("event_id", "unknown"))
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
