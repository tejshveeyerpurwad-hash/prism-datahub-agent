from typing import Dict, Any
from app.agents.state import PrismState

class ExecutiveIntelligenceAgent:
    """
    Executive Intelligence Agent:
    Aggregates findings from observer, cost, governance, and prediction systems
    to build an executive summary of risks, costs, and platform performance.
    """
    async def run(self, state: PrismState) -> Dict[str, Any]:
        print("[Executive Agent] Compiling global executive intelligence reports...")
        
        anomalies = state.get("anomalies", [])
        prediction = state.get("failure_prediction", {})
        risk_level = state.get("risk_level", "LOW")
        risk_assess = state.get("risk_assessment", {})
        
        gov_check = risk_assess.get("governance_check", {})
        cost_check = risk_assess.get("cost_recommendations", {})
        
        savings = cost_check.get("savings", 0.0)
        violations_count = len(gov_check.get("violations", []))
        
        summary_narrative = (
            f"PRISM monitored dataset anomaly: {len(anomalies)} pipeline drift events detected. "
            f"Cascading system failure probability calculated at {prediction.get('failure_probability', 0.0) * 100}%. "
            f"Identified {violations_count} governance/PII policies breached. "
            f"Identified cost optimization opportunity of ${savings}/month."
        )
        
        # Build composite health rating
        health_score = 100
        if risk_level == "CRITICAL":
            health_score = 30
        elif risk_level == "HIGH":
            health_score = 55
        elif risk_level == "MEDIUM":
            health_score = 80
            
        health_score -= (violations_count * 10)
        health_score = max(10, health_score)
        
        executive_report = {
            "overall_health_score": health_score,
            "business_risk_level": risk_level,
            "cost_saving_potential": savings,
            "compliance_breaches": violations_count,
            "executive_summary": summary_narrative
        }
        
        # Merge metrics directly under risk_assessment
        updated_assessment = dict(risk_assess)
        updated_assessment["executive_metrics"] = executive_report
        
        print(f"[Executive Agent] Summary ready. Health Score: {health_score} | Savings: ${savings}")
        return {
            "risk_assessment": updated_assessment
        }

executive_agent = ExecutiveIntelligenceAgent()
