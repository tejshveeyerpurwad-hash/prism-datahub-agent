from fastapi import APIRouter, HTTPException, Body
from typing import Dict, Any, List
from app.core.datahub_client import datahub_client

router = APIRouter()

# Define tools following the Model Context Protocol specifications
MCP_TOOLS = [
    {
        "name": "get_dataset_schema",
        "description": "Retrieves the database schema fields, field type declarations, and nullability flags from DataHub for a designated dataset URN.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "urn": {"type": "string", "description": "DataHub dataset URN"}
            },
            "required": ["urn"]
        }
    },
    {
        "name": "get_dataset_lineage",
        "description": "Traces downstream and upstream relationships in DataHub to identify cascading impact dependencies.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "urn": {"type": "string", "description": "DataHub dataset URN"},
                "direction": {"type": "string", "enum": ["UPSTREAM", "DOWNSTREAM"], "default": "DOWNSTREAM"}
            },
            "required": ["urn"]
        }
    },
    {
        "name": "write_dataset_documentation",
        "description": "Writes custom documentation properties and metadata tags back into DataHub for a specific entity.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "urn": {"type": "string", "description": "DataHub dataset URN"},
                "properties": {"type": "object", "description": "Key-value dictionary containing metadata properties to commit"}
            },
            "required": ["urn", "properties"]
        }
    }
]

@router.get("/tools")
def list_mcp_tools():
    """Lists all tools available on the PRISM MCP Server."""
    return {"tools": MCP_TOOLS}

@router.post("/tools/call")
async def call_mcp_tool(
    name: str = Body(..., embed=True),
    arguments: Dict[str, Any] = Body(..., embed=True)
):
    """Executes an MCP tool and returns the response conforming to JSON-RPC specs."""
    if name == "get_dataset_schema":
        urn = arguments.get("urn")
        if not urn:
            raise HTTPException(status_code=400, detail="Missing required argument 'urn'")
        schema_details = await datahub_client.get_dataset_details(urn)
        return {
            "content": [
                {
                    "type": "text",
                    "text": f"Schema details for URN: {urn}\nFields: {schema_details.get('schemaMetadata', {}).get('fields', [])}"
                }
            ]
        }
        
    elif name == "get_dataset_lineage":
        urn = arguments.get("urn")
        direction = arguments.get("direction", "DOWNSTREAM")
        if not urn:
            raise HTTPException(status_code=400, detail="Missing required argument 'urn'")
        lineage_rels = await datahub_client.get_lineage(urn, direction=direction)
        return {
            "content": [
                {
                    "type": "text",
                    "text": f"Lineage direction {direction} for URN: {urn}\nRelationships: {lineage_rels}"
                }
            ]
        }
        
    elif name == "write_dataset_documentation":
        urn = arguments.get("urn")
        properties = arguments.get("properties")
        if not urn or not properties:
            raise HTTPException(status_code=400, detail="Missing URN or properties dictionary")
        ok = await datahub_client.write_dataset_properties(urn, properties)
        return {
            "content": [
                {
                    "type": "text",
                    "text": f"Documentation write operation status: {'SUCCESS' if ok else 'FAILURE'}"
                }
            ]
        }
        
    else:
        raise HTTPException(status_code=404, detail=f"MCP Tool '{name}' not found.")
