import pytest
from builder import DatasetAgentContextBuilder

def test_graphql_query_structure():
    """Verifies that the compiled GraphQL query contains all required metadata selection blocks."""
    builder = DatasetAgentContextBuilder("http://localhost:8080")
    query = builder.get_unified_query()
    
    assert "schemaMetadata" in query
    assert "ownership" in query
    assert "lineage" in query
    assert "assertions" in query

def test_markdown_formatting():
    """Validates the translation of mock DataHub GraphQL responses into correct markdown outputs."""
    builder = DatasetAgentContextBuilder("http://localhost:8080")
    
    mock_dataset_response = {
        "urn": "urn:li:dataset:(snowflake,db.public.orders,PROD)",
        "name": "db.public.orders",
        "platform": {"name": "snowflake"},
        "schemaMetadata": {
            "fields": [
                {"fieldPath": "order_id", "type": "STRING", "description": "Unique key", "nullable": False}
            ]
        },
        "ownership": {
            "owners": [
                {"owner": {"username": "tejas_p"}, "type": "TECHNICAL_OWNER"}
            ]
        },
        "lineage": {
            "relationships": [
                {"entity": {"urn": "urn:li:dataset:(snowflake,db.public.dashboard)", "name": "db.public.dashboard"}}
            ]
        },
        "assertions": {
            "assertions": [
                {"urn": "urn:li:assertion:123", "type": "FRESHNESS", "info": {"description": "Check freshness"}}
            ]
        }
    }
    
    markdown_output = builder.format_to_markdown(mock_dataset_response)
    
    assert "# DATASET CONTEXT CARD: db.public.orders" in markdown_output
    assert "- **URN:** `urn:li:dataset:(snowflake,db.public.orders,PROD)`" in markdown_output
    assert "- **Platform:** SNOWFLAKE" in markdown_output
    
    assert "## Schema Columns" in markdown_output
    assert "`order_id` (STRING)" in markdown_output
    
    assert "## Data Owners" in markdown_output
    assert "@tejas_p (TECHNICAL_OWNER)" in markdown_output
    
    assert "## Downstream Dependencies" in markdown_output
    assert "`db.public.dashboard`" in markdown_output
    
    assert "## Data Quality Assertions" in markdown_output
    assert "[FRESHNESS] URN: `urn:li:assertion:123`" in markdown_output

def test_formatting_with_empty_dataset():
    """Verifies that empty GraphQL payload outputs default safe strings instead of breaking."""
    builder = DatasetAgentContextBuilder("http://localhost:8080")
    output = builder.format_to_markdown({})
    assert "Dataset context empty" in output
