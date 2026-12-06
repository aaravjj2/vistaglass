# Vistaglass — Agentplace Round 09 recovery

Captured from the saved Vistaglass Agentplace project on 2026-12-06. This is a recovery snapshot of the application-specific native Agentplace source, production scripts, dependency manifests and static architectural assets. It is deliberately separate from the standalone `apps/web` implementation. It is not a complete independently runnable export of the Agentplace platform template or an integration into the standalone site.

## Preserved

- Hosted custom React surfaces, viewer, scene, styling, server surface registrations and quote tool, shared domain files, tests and package lockfiles.
- Both 08E and 09 GLB assets, the six 09 renders and six 08E inspection renders, Draco decoder files, existing artwork and film.
- `.vgtools/` Blender modeling, export and rendering scripts and the original Round 09 receipt.
- `RECOVERY-MANIFEST.json` contains Git blob IDs and byte sizes captured from the saved source; transferred binary hashes were matched before assembly.

## Limits

The two editable Blender files reported under `agent-dev-server/node_modules/.vgcache/work/` were absent when recovery was attempted. They are NOT included. The scripts and shipped GLB are preserved, but exact regeneration of the missing master has not been verified. Platform template/vendor code, connection credentials/configuration, dependency directories, checkpoints, build outputs and temporary transfer chunks are not exported. The original receipt describes the Builder's tests and prior render; recovery does not independently reproduce those tests or GPU verification. Do not treat this snapshot as a production deployment or merge it into the standalone application without a deliberate port.

All architectural visuals are conceptual, not surveyed venue photography.
