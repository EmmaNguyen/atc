# Agent Trust Console

A local demo for the Veea hackathon track that is now wired to the real data shapes from [`veeainc/lobstertrap`](https://github.com/veeainc/lobstertrap).

## What this demo actually uses from Lobster Trap

- Lobster Trap policy files in Lobster Trap's real YAML structure:
  - `policy-packs/hipaa.yaml`
  - `policy-packs/soc2.yaml`
- Lobster Trap `_lobstertrap` response metadata:
  - request-level `declared_intent`, `declared_paths`, `agent_id`
  - ingress and egress `detected` metadata
  - `request_id`, `verdict`, `mismatches`, and phase `action`
- Lobster Trap-style audit log rows:
  - `request_id`
  - `direction`
  - `action`
  - `matched_rule`
  - `metadata`
  - `declared`
  - `mismatches`

The local UI normalizes those Lobster Trap artifacts into sessions, top rules, evidence tags, exports, and audit notes.

## Run the local UI

Prereqs: Node.js + npm

1. Install dependencies:
   - `cd web && npm install`
2. Start the app:
   - `./scripts/run-local-demo.sh`
3. Open:
   - `http://localhost:3000`
   - `http://localhost:3000/demo`
   - `http://localhost:3000/sessions`

The demo page generates sample payloads that use real Lobster Trap-shaped `_lobstertrap` responses and Lobster Trap-style audit log entries.

## Repo scope

This repository intentionally tracks only the source code for the landing page + interactive demo UI (plus starter policy packs and the local run script). Generated artifacts (video/PDF), runtime output, and caches are gitignored.

## Connect the real `veeainc/lobstertrap`

The official repo documents Lobster Trap as an OpenAI-compatible reverse proxy started with `./lobstertrap serve`, with a local dashboard at `http://localhost:8080/_lobstertrap/`, support for `_lobstertrap` metadata in requests and responses, and JSONL audit logging.

Typical flow:

1. Clone and build Lobster Trap:
   - `git clone https://github.com/veeainc/lobstertrap.git`
   - `cd lobstertrap`
   - `make build`
2. Start it with one of the included demo policies:
   - `./lobstertrap serve --policy /absolute/path/to/policy-packs/hipaa.yaml --audit-log /absolute/path/to/data/lobstertrap.jsonl`
3. Send your agent traffic to Lobster Trap instead of the model backend.
4. Forward Lobster Trap artifacts into this UI:
   - `_lobstertrap` responses -> `POST http://localhost:3000/api/events`
   - Lobster Trap audit log rows -> `POST http://localhost:3000/api/events`

## Accepted ingest shapes

### 1. Raw app events

```json
{
  "events": [
    {
      "session_id": "demo_123",
      "agent_id": "health-intake-agent",
      "action": "DENY"
    }
  ]
}
```

### 2. Lobster Trap responses

```json
{
  "lobstertrap_responses": [
    {
      "_lobstertrap": {
        "request_id": "req-1",
        "verdict": "ALLOW",
        "ingress": {
          "declared": {
            "declared_intent": "file_io",
            "declared_paths": ["/tmp/agent_workspace/intake-note.md"],
            "agent_id": "health-intake-agent"
          },
          "detected": {
            "intent_category": "file_io",
            "risk_score": 0.1,
            "target_paths": ["/tmp/agent_workspace/intake-note.md"]
          },
          "mismatches": [],
          "action": "ALLOW"
        }
      }
    }
  ],
  "policy_pack": "healthcare-demo",
  "policy_version": "v1.0"
}
```

### 3. Lobster Trap audit logs

```json
{
  "lobstertrap_audit_logs": [
    {
      "request_id": "req-1",
      "direction": "ingress",
      "action": "DENY",
      "matched_rule": "soc2_secrets_deny",
      "declared": {
        "agent_id": "health-intake-agent"
      },
      "metadata": {
        "intent_category": "credential_access",
        "risk_score": 0.97,
        "contains_credentials": true,
        "contains_sensitive_paths": true,
        "target_paths": [".env"]
      },
      "mismatches": ["undeclared sensitive path access"]
    }
  ]
}
```

## Current limitation

The local store is still in-memory, so this is a UI and integration demo rather than a durable compliance archive. The next step would be wiring the same Lobster Trap adapter into the persistent Go or SQLite-backed service.
