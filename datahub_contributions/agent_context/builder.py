import httpx
from typing import Dict, Any, List, Optional

class DatasetAgentContextBuilder:
    """
    Consolidates DataHub dataset schema, ownership, lineage, and assertion history
    into a dense, token-efficient Markdown prompt payload for AI Data Agents.
    """
    def __init__(self, gms_url: str, token: Optional[str] = None):
        self.gms_url = gms_url.rstrip("/")
        self.headers = {"Content-Type": "application/json"}
        if token:
            self.headers["Authorization"] = f"Bearer {token}"

    def get_unified_query(self) -> str:
        """Returns the consolidated GraphQL query pulling schema, ownership, lineage, and assertions."""
        return """
        query getUnifiedAgentContext($urn: String!) {
            dataset(urn: $urn) {
                urn
                name
                platform {
                    name
                }
                schemaMetadata {
                    fields {
                        fieldPath
                        type
                        description
                        nullable
                    }
                }
                ownership {
                    owners {
                        owner {
                            ... on CorpUser {
                                username
                            }
                        }
                        type
                    }
                }
                lineage(input: { direction: DOWNSTREAM, depth: 2 }) {
                    relationships {
                        entity {
                            urn
                            type
                            ... on Dataset {
                                name
                            }
                        }
                    }
                }
                assertions {
                    assertions {
                        urn
                        type
                        info {
                            description
                        }
                    }
                }
            }
        }
        """

    async def fetch_metadata(self, urn: str) -> Dict[str, Any]:
        """Executes the single unified metadata retrieval call."""
        url = f"{self.gms_url}/api/graphql"
        query = self.get_unified_query()
        variables = {"urn": urn}
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(url, json={"query": query, "variables": variables}, headers=self.headers)
            res.raise_for_status()
            return res.json().get("data", {}).get("dataset") or {}

    def format_to_markdown(self, data: Dict[str, Any]) -> str:
        """Converts raw DataHub GraphQL records into a compact Markdown context prompt block."""
        if not data:
            return "Dataset context empty or URN could not be resolved."

        urn = data.get("urn", "Unknown URN")
        name = data.get("name", "Unknown Name")
        platform = data.get("platform", {}).get("name", "Unknown Platform").upper()
        
        # 1. Base details
        md = [
            f"# DATASET CONTEXT CARD: {name}",
            f"- **URN:** `{urn}`",
            f"- **Platform:** {platform}",
            ""
        ]

        # 2. Schema
        md.append("## Schema Columns")
        fields = data.get("schemaMetadata", {}).get("fields", []) if data.get("schemaMetadata") else []
        if fields:
            for f in fields:
                nullable = "NULL" if f.get("nullable") else "NOT NULL"
                desc = f.get("description", "No description")
                md.append(f"- `{f.get('fieldPath')}` ({f.get('type')}) - {nullable} | {desc}")
        else:
            md.append("- No schema columns defined.")
        md.append("")

        # 3. Ownership
        md.append("## Data Owners")
        owners = data.get("ownership", {}).get("owners", []) if data.get("ownership") else []
        if owners:
            owners_list = [f"@{o.get('owner', {}).get('username')} ({o.get('type')})" for o in owners]
            md.append(", ".join(owners_list))
        else:
            md.append("- Unowned resource.")
        md.append("")

        # 4. Lineage Cascades
        md.append("## Downstream Dependencies")
        relationships = data.get("lineage", {}).get("relationships", []) if data.get("lineage") else []
        if relationships:
            for rel in relationships:
                entity = rel.get("entity", {})
                md.append(f"- `{entity.get('name')}` (URN: `{entity.get('urn')}`)")
        else:
            md.append("- No downstream assets tracked in lineage graph.")
        md.append("")

        # 5. Assertions
        md.append("## Data Quality Assertions")
        assertions = data.get("assertions", {}).get("assertions", []) if data.get("assertions") else []
        if assertions:
            for ass in assertions:
                info = ass.get("info", {})
                desc = info.get("description", "Generic quality check")
                md.append(f"- [{ass.get('type')}] URN: `{ass.get('urn')}` | Check: {desc}")
        else:
            md.append("- No active data quality rules registered.")

        return "\n".join(md)

    async def build_prompt_context(self, urn: str) -> str:
        """Retrieves and compiles the complete LLM markdown prompt context block for a dataset URN."""
        try:
            metadata = await self.fetch_metadata(urn)
            return self.format_to_markdown(metadata)
        except Exception as e:
            return f"Error compiling prompt context for dataset URN `{urn}`: {str(e)}"
