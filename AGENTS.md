# AGENTS.md — Yantra Command (Stage 1)

## Identity & Purpose
Yantra Command is the personal Agentic Control Plane and Yantra OS Operational Helm for Sutra Labs.
Stage 1 runs 100% client-side as a Progressive Web App (PWA) backed by browser-local IndexedDB via `src/storage/storageAdapter.ts`.

## Non-Negotiable Guardrails
1. **Zero-CLI Browser Workflow**: Never require local terminal steps for deployment; keep GitHub Actions (`deploy-pages.yml`) and Netlify (`netlify.toml`) green.
2. **Sutra Dhyan Two-Voice Typography**: Strictly **EB Garamond** (prose/headings) and **Space Mono** (telemetry/badges). Never introduce banned default sans-serif fonts.
3. **Five-Pigment Mineral Palette**:
   - Shweta Robe: `#FAF8F3`
   - Vibhuti Ash: `#EFECE4`
   - Rudraksha Brown: `#5C4033`
   - Masi Graphite: `#1C1E21`
   - Vermilion Agni: `#D8522B`
4. **3-Tier Memory Governance**: Threads never silently overwrite Project Memory; all durable decisions pass through the 1-Tap Promotion Gate.
5. **Stage 2 Readiness**: Keep all persistence behind `StorageAdapter` in `src/storage/storageAdapter.ts` so Stage 2 swaps IndexedDB to Cloud Run + Firestore + Drive with zero UI rewrite.
