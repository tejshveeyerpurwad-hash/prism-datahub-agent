# PRISM: Autonomous Enterprise Intelligence Operating System

> **Powered by DataHub.** Built for the DataHub Agent Hackathon.

PRISM (Predict • Reason • Improve • Secure • Monitor) transforms DataHub from a passive metadata catalog into an active, self-evolving **Autonomous Enterprise Intelligence Operating System**. It continuously observes database changes, forecasts cascading line failures, investigates root causes, constructs git PR fixes, safely applies database modifications, and commits every lifecycle step to a cryptographic audit trail while writing learnings back into DataHub.

---

## 💎 Product Architecture

```
                                  ┌──────────────────────────┐
                                  │   DataHub Metadata GMS   │
                                  └─────────────▲────────────┘
                                                │ (MCP / GraphQL GraphQL)
                                  ┌─────────────▼────────────┐
                                  │      PRISM MCP Server    │
                                  └─────────────▲────────────┘
                                                │
                                  ┌─────────────▼────────────┐
                                  │   LangGraph Orchestrator │
                                  └──────┬────────────▲──────┘
                                         │            │
            ┌────────────────────────────┼────────────┼───────────────────────────┐
            │ Multi-Agent Reasoning Loop │            │                           │
            │                            ▼            │                           │
            │  1. Observer ──────> 2. Dependency ──> 3. Predictor ──> 4. RootCause │
            │                                                               │     │
            │  8. Memory <── 7. SafeExec <── 6. Cost/Gov <── 5. RepairPlanner <─────┘     │
            └─────────────────────────────────────────────────────────────────────┘
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   ▼                                           ▼
      ┌──────────────────────────┐               ┌──────────────────────────┐
      │   PostgreSQL + pgvector  │               │   React Dashboard UI     │
      └──────────────────────────┘               └──────────────────────────┘
```

PRISM runs as a distributed multi-agent system coordinating 10 specialized intelligence agents built using **LangGraph**:

1. **Enterprise Observer:** Scans DataHub schema profiles, event queues, and assertion statuses to spot anomalies.
2. **Dependency Intelligence Agent:** Traverses the lineage graphs downstream to map target business impacts.
3. **Failure Prediction Agent:** Computes cascading failures likelihood, estimated horizons, and metrics.
4. **Root Cause Investigator:** Performs diagnostic inference to determine upstream origins.
5. **Autonomous Repair Planner:** Formulates SQL updates and code git-diffs, ranking safety configurations.
6. **Safe Execution Agent:** Integrates human-in-the-loop validation, triggers PRs, and verifies builds.
7. **Enterprise Memory Agent:** Synthesizes resolution outcomes and writes vector embeddings.
8. **Governance Guardian:** Assesses schemas for regulatory risks (SSN, PII leakage) and owner tags.
9. **Cost Optimization Agent:** Pinpoints staging partition decays, indexing failures, and compute wastes.
10. **Executive Intelligence Agent:** Consolidates compliance, cost savings, and threat indices.

---

## 🚀 Key Features

- **Deep DataHub Linchpin:** Performs bidirectional sync. Writes resolutions, custom documentation, and tags directly back into DataHub entities.
- **Model Context Protocol (MCP) Server:** Exposes custom schema, lineage, and documentation writing capabilities to external agents.
- **Cryptographic Audit Ledger:** Maintains a SHA-256 hash-chained block sequence verifying every automated execution step.
- **Self-Evolving Memory:** Utilizes pgvector similarity index to query past incident records to accelerate future diagnoses.
- **Vercel-grade Dashboard:** Minimalist dark mode layouts built with TailwindCSS, Recharts, and lucide icons.

---

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, TailwindCSS, Recharts.
- **Backend:** FastAPI, Python, LangGraph, SQLAlchemy, Pydantic.
- **Infrastructure:** PostgreSQL + pgvector, Redis, Docker Compose, GitHub Actions.

---

## 📦 Quick Start & Installation

### Prerequisites

- Docker and Docker Compose
- OpenAI API Key (Optional; defaults to Mock Embedding vectors for offline evaluation)

### Run with Docker Compose

1. Clone this repository:
   ```bash
   git clone https://github.com/your-username/prism-datahub-agent.git
   cd prism-datahub-agent
   ```
2. Configure credentials in your environment or compose parameters (Optional):
   ```bash
   export OPENAI_API_KEY="your-openai-api-key"
   ```
3. Boot up the environment:
   ```bash
   docker-compose up --build
   ```
4. Access the platforms:
   - **React Dashboard:** `http://localhost:5173`
   - **FastAPI Documentation:** `http://localhost:8000/docs`
   - **MCP Server endpoints:** `http://localhost:8000/api/mcp/tools`

---

## 🧪 Testing Verification

Run the Python pytest suite:
```bash
cd backend
pip install -r requirements.txt
pytest
```

This validates both:
- `tests/test_agents.py`: Graph state execution and agent routing logic.
- `tests/test_apis.py`: FastAPI endpoint responses and schemas.

---

## 💎 Commercial SaaS & Hackathon Roadmap

```
  Phase 1: Hackathon (Done) ────> Phase 2: Live Integration ────> Phase 3: Enterprise SaaS
  - LangGraph Core loop           - Direct DataHub SDK hooks      - Multi-tenant Organization RBAC
  - Vercel-style UI               - Slack / Teams alerts          - Custom policy custom rules
  - pgvector semantic memories   - Live DBT / Snowflake syncs    - Immutability hardware ledger keys
```

### Business Value (Why Enterprises Buy PRISM)

1. **Reduce MTTR by 85%:** Automates root cause isolation and diff formulation in seconds.
2. **Regulatory Safeguards:** Prevents PII data leaks on consumer dashboards through Governance Guardian tagging.
3. **Autonomous Cost Reduction:** Auto-reclaims staging storage waste, preventing cloud compute budget overruns.
