import logging
from fastapi import APIRouter, HTTPException, Query
from typing import Dict, Any, List

from app.core.datahub_client import datahub_client
from app.core.errors import NotFoundError, get_request_id

logger = logging.getLogger("prism.graph")
router = APIRouter()


@router.get("/entities")
async def get_entity_details(urn: str = Query(..., description="DataHub entity URN")):
    if not urn or not urn.startswith("urn:li:"):
        raise NotFoundError(
            message="Invalid URN format. Must start with 'urn:li:'.",
            error_code="INVALID_URN",
            details={"provided_urn": urn},
        )
    details = await datahub_client.get_dataset_details(urn)
    if not details:
        raise NotFoundError(
            message=f"Entity '{urn}' not found on DataHub.",
            error_code="ENTITY_NOT_FOUND",
            details={"urn": urn},
        )
    return details


@router.get("/lineage")
async def get_entity_lineage(urn: str = Query(..., description="DataHub entity URN")):
    if not urn or not urn.startswith("urn:li:"):
        raise NotFoundError(
            message="Invalid URN format. Must start with 'urn:li:'.",
            error_code="INVALID_URN",
        )

    downstream = await datahub_client.get_lineage(urn, direction="DOWNSTREAM")
    upstream = await datahub_client.get_lineage(urn, direction="UPSTREAM")

    nodes = []
    links = []

    target_name = "target_dataset"
    if urn.startswith("urn:li:dataset:("):
        parts = urn.strip("()").split(",")
        target_name = parts[1].strip().strip('"') if len(parts) >= 2 else parts[0].strip().strip('"')
    elif urn.startswith("urn:li:"):
        target_name = urn.split(":")[-1].replace("(", "").replace(")", "")

    nodes.append({
        "id": urn,
        "name": target_name,
        "group": "target",
        "risk_score": 0.3,
    })

    for rel in upstream:
        entity = rel.get("entity") or {}
        ent_urn = entity.get("urn")
        ent_name = entity.get("name", "Upstream Asset")
        if ent_urn:
            nodes.append({"id": ent_urn, "name": ent_name, "group": "upstream", "risk_score": 0.1})
            links.append({"source": ent_urn, "target": urn, "value": 1})

    for rel in downstream:
        entity = rel.get("entity") or {}
        ent_urn = entity.get("urn")
        ent_name = entity.get("name", "Downstream Asset")
        if ent_urn:
            risk = 0.8 if "dashboard" in ent_name.lower() else 0.5
            nodes.append({"id": ent_urn, "name": ent_name, "group": "downstream", "risk_score": risk})
            links.append({"source": urn, "target": ent_urn, "value": 2})

    return {"nodes": nodes, "links": links}
