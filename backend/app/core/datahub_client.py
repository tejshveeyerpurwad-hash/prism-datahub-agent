import logging
import httpx
from typing import Dict, Any, List, Optional
from app.config import settings

logger = logging.getLogger("prism.datahub")

class DataHubClient:
    """Enterprise DataHub client wrapper for reading and writing entity metadata."""
    def __init__(self):
        self.gms_url = settings.DATAHUB_GMS_URL
        self.token = settings.DATAHUB_GMS_TOKEN
        self.headers = {"Content-Type": "application/json"}
        if self.token:
            self.headers["Authorization"] = f"Bearer {self.token}"
        
        self.is_mock = not self.token or self.gms_url == "http://localhost:8080"
        if self.is_mock:
            logger.warning("DataHubClient running in MOCK mode. Set DATAHUB_GMS_TOKEN for real DataHub integration.")

    async def execute_graphql(self, query: str, variables: Dict[str, Any]) -> Dict[str, Any]:
        """Executes a GraphQL query against the DataHub GMS API."""
        if self.is_mock:
            return self._get_mock_graphql_response(query, variables)

        url = f"{self.gms_url}/api/graphql"
        async with httpx.AsyncClient(timeout=15.0) as client:
            try:
                response = await client.post(url, json={"query": query, "variables": variables}, headers=self.headers)
                response.raise_for_status()
                return response.json()
            except Exception as e:
                logger.error("DataHub GMS connection failed: %s", e)
                raise RuntimeError(f"DataHub GMS unavailable at {self.gms_url}: {e}") from e

    async def get_dataset_details(self, urn: str) -> Dict[str, Any]:
        """Fetches the schema, properties, tags, and terms for a dataset URN."""
        query = """
        query getDataset($urn: String!) {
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
                properties {
                    customProperties {
                        key
                        value
                    }
                }
                ownership {
                    owners {
                        owner {
                            ... on CorpUser {
                                username
                                info {
                                    email
                                }
                            }
                        }
                        type
                    }
                }
            }
        }
        """
        res = await self.execute_graphql(query, {"urn": urn})
        return res.get("data", {}).get("dataset") or {}

    async def get_lineage(self, urn: str, direction: str = "DOWNSTREAM") -> List[Dict[str, Any]]:
        """Fetches upstream or downstream relationships of a dataset URN."""
        query = """
        query getLineage($urn: String!, $direction: LineageDirection!) {
            entity(urn: $urn) {
                ... on Dataset {
                    lineage(input: { direction: $direction, depth: 3 }) {
                        relationships {
                            type
                            entity {
                                urn
                                type
                                ... on Dataset {
                                    name
                                    platform {
                                        name
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        """
        # LineageDirection enum in DataHub GraphQL is UPSTREAM or DOWNSTREAM
        direction_val = "UPSTREAM" if direction.upper() == "UPSTREAM" else "DOWNSTREAM"
        res = await self.execute_graphql(query, {"urn": urn, "direction": direction_val})
        entity = res.get("data", {}).get("entity") or {}
        lineage = entity.get("lineage") or {}
        return lineage.get("relationships") or []

    async def write_dataset_properties(self, urn: str, properties: Dict[str, str]) -> bool:
        """Writes custom metadata properties back into DataHub for a specific entity."""
        if self.is_mock:
            print(f"[Mock DataHub Write] URN: {urn} | Properties: {properties}")
            return True

        # DataHub GraphQL mutation to add/update custom properties
        mutation = """
        mutation updateDatasetProperties($urn: String!, $properties: [StringMapEntryInput!]!) {
            updateDatasetProperties(input: { urn: $urn, properties: $properties }) {
                urn
            }
        }
        """
        formatted_props = [{"key": k, "value": v} for k, v in properties.items()]
        res = await self.execute_graphql(mutation, {"urn": urn, "properties": formatted_props})
        return "errors" not in res

    async def add_tag_to_dataset(self, urn: str, tag_name: str) -> bool:
        """Adds a security/governance tag to a DataHub URN."""
        if self.is_mock:
            print(f"[Mock DataHub Write] Tag '{tag_name}' added to {urn}")
            return True

        mutation = """
        mutation addTags($urn: String!, $tagUrn: String!) {
            addTags(input: { resourceUrn: $urn, tagUrns: [$tagUrn] }) {
                urn
            }
        }
        """
        tag_urn = f"urn:li:tag:{tag_name}"
        res = await self.execute_graphql(mutation, {"urn": urn, "tagUrn": tag_urn})
        return "errors" not in res

    def _get_mock_graphql_response(self, query: str, variables: Dict[str, Any]) -> Dict[str, Any]:
        """Provides simulated data modeling an active enterprise data warehouse schema."""
        urn = variables.get("urn", "urn:li:dataset:(urn:li:dataPlatform:snowflake,db.public.orders,PROD)")
        
        # Determine dataset name from URN
        dataset_name = "db.public.orders"
        platform = "snowflake"
        if "snowflake" in urn:
            dataset_name = urn.split(",")[-2] if "," in urn else "db.public.orders"
            platform = "snowflake"
        elif "postgres" in urn:
            dataset_name = "app.users"
            platform = "postgres"

        if "getDataset" in query:
            return {
                "data": {
                    "dataset": {
                        "urn": urn,
                        "name": dataset_name,
                        "platform": {"name": platform},
                        "schemaMetadata": {
                            "fields": [
                                {"fieldPath": "order_id", "type": "STRING", "description": "Unique order identifier", "nullable": False},
                                {"fieldPath": "customer_id", "type": "STRING", "description": "Foreign key to customer profile", "nullable": False},
                                {"fieldPath": "amount", "type": "NUMBER", "description": "Total checkout value", "nullable": True},
                                {"fieldPath": "status", "type": "STRING", "description": "Order processing status", "nullable": False},
                                {"fieldPath": "created_at", "type": "DATETIME", "description": "Checkout timestamp", "nullable": False}
                            ]
                        },
                        "properties": {
                            "customProperties": [
                                {"key": "env", "value": "production"},
                                {"key": "team", "value": "billing-analytics"}
                            ]
                        },
                        "ownership": {
                            "owners": [
                                {
                                    "owner": {
                                        "username": "tejas_p",
                                        "info": {"email": "tejas@prism.io"}
                                    },
                                    "type": "TECHNICAL_OWNER"
                                }
                            ]
                        }
                    }
                }
            }
        
        if "getLineage" in query:
            direction = variables.get("direction", "DOWNSTREAM")
            if direction == "DOWNSTREAM":
                return {
                    "data": {
                        "entity": {
                            "lineage": {
                                "relationships": [
                                    {
                                        "type": "Downstream",
                                        "entity": {
                                            "urn": "urn:li:dataset:(urn:li:dataPlatform:snowflake,db.analytics.daily_sales_fact,PROD)",
                                            "type": "DATASET",
                                            "name": "db.analytics.daily_sales_fact",
                                            "platform": {"name": "snowflake"}
                                        }
                                    },
                                    {
                                        "type": "Downstream",
                                        "entity": {
                                            "urn": "urn:li:dataset:(urn:li:dataPlatform:snowflake,db.analytics.executive_rev_dashboard,PROD)",
                                            "type": "DATASET",
                                            "name": "db.analytics.executive_rev_dashboard",
                                            "platform": {"name": "snowflake"}
                                        }
                                    }
                                ]
                            }
                        }
                    }
                }
            else:
                # UPSTREAM
                return {
                    "data": {
                        "entity": {
                            "lineage": {
                                "relationships": [
                                    {
                                        "type": "Upstream",
                                        "entity": {
                                            "urn": "urn:li:dataset:(urn:li:dataPlatform:postgres,app.orders_raw,PROD)",
                                            "type": "DATASET",
                                            "name": "app.orders_raw",
                                            "platform": {"name": "postgres"}
                                        }
                                    }
                                ]
                            }
                        }
                    }
                }

        return {"data": {}}

datahub_client = DataHubClient()
