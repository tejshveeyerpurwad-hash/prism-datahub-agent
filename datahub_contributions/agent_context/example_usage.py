import asyncio
from builder import DatasetAgentContextBuilder

async def main():
    # 1. Initialize context builder pointed to DataHub GMS
    # In a real environment, load from environment variables
    gms_url = "http://localhost:8080"
    gms_token = "optional-datahub-access-token"
    
    print(f"Initializing DatasetAgentContextBuilder on GMS: {gms_url}...")
    builder = DatasetAgentContextBuilder(gms_url=gms_url, token=gms_token)
    
    # Target dataset URN to trace context for
    target_urn = "urn:li:dataset:(urn:li:dataPlatform:snowflake,db.public.orders,PROD)"
    
    print(f"Compiling prompt context block for URN: {target_urn}...")
    
    # 2. Build prompt block (uses mock fallback if no live DataHub is connected)
    try:
        # For demonstration, we format a mock response since we don't have a live connection
        mock_response = {
            "urn": target_urn,
            "name": "db.public.orders",
            "platform": {"name": "snowflake"},
            "schemaMetadata": {
                "fields": [
                    {"fieldPath": "order_id", "type": "STRING", "description": "Unique key", "nullable": False},
                    {"fieldPath": "amount", "type": "NUMBER", "description": "Transaction total", "nullable": True}
                ]
            },
            "ownership": {
                "owners": [
                    {"owner": {"username": "tejas_p"}, "type": "TECHNICAL_OWNER"}
                ]
            },
            "lineage": {
                "relationships": [
                    {"entity": {"urn": "urn:li:dataset:(snowflake,db.analytics.dashboard)", "name": "db.analytics.dashboard"}}
                ]
            },
            "assertions": {
                "assertions": [
                    {"urn": "urn:li:assertion:freshness_check", "type": "FRESHNESS", "info": {"description": "Assert updated in last 24h"}}
                ]
            }
        }
        
        prompt_block = builder.format_to_markdown(mock_response)
        
        print("\n=== GENERATED AGENT SYSTEM CONTEXT (LLM PROMPT OPTIMIZED) ===")
        print(prompt_block)
        print("============================================================\n")
        
        print("Success! This block can be directly appended to agent system prompts.")
        
    except Exception as e:
        print(f"Error executing context builder script: {e}")

if __name__ == "__main__":
    asyncio.run(main())
