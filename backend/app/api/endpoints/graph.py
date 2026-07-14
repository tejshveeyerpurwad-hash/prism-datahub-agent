from fastapi import APIRouter, HTTPException, Query
from typing import Dict, Any, List
from app.core.datahub_client import datahub_client

router = APIRouter()

@router.get("/entities")
async def get_entity_details(urn: str = Query(..., description="DataHub entity URN")):
    """Fetches schemas, owners, and parameters for a designated DataHub dataset URN."""
    details = await datahub_client.get_dataset_details(urn)
    if not details:
        raise HTTPException(status_code=404, detail="Entity not found on DataHub")
    return details

@router.get("/lineage")
async def get_entity_lineage(urn: str = Query(..., description="DataHub entity URN")):
    """Traces lineage relationships upstream/downstream and returns nodes for rendering."""
    downstream = await datahub_client.get_lineage(urn, direction="DOWNSTREAM")
    upstream = await datahub_client.get_lineage(urn, direction="UPSTREAM")
    
    # Format nodes and links for react-force-graph or similar lineage UI engines
    nodes = []
    links = []
    
    # 1. Primary selected node
    nodes.append({
        "id": urn,
        "name": urn.split(",")[-2] if "," in urn else "target_dataset",
        "group": "target",
        "risk_score": 0.3 # default baseline
    })
    
    # 2. Map Upstream
    for rel in upstream:
        entity = rel.get("entity") or {}
        ent_urn = entity.get("urn")
        ent_name = entity.get("name", "Upstream Asset")
        
        nodes.append({
            "id": ent_urn,
            "name": ent_name,
            "group": "upstream",
            "risk_score": 0.1
        })
        links.append({
            "source": ent_urn,
            "target": urn,
            "value": 1
        })
        
    # 3. Map Downstream
    for rel in downstream:
        entity = rel.get("entity") or {}
        ent_urn = entity.get("urn")
        ent_name = entity.get("name", "Downstream Asset")
        
        nodes.append({
            "id": ent_urn,
            "name": ent_name,
            "group": "downstream",
            "risk_score": 0.8 if "dashboard" in ent_name.lower() else 0.5
        })
        links.append({
            "source": urn,
            "target": ent_urn,
            "value": 2
        })
        
    return {
        "nodes": nodes,
        "links": links
    }
