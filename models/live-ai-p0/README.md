# Live GLB P0 fixtures

Static test models for a VRChat GLB loading proof of concept.

Fixed mutable test URL:
https://sechiro.github.io/vrc-posters/models/live-ai-p0/scene.pc.glb

Initial content: `fixtures/F01_cube.glb` (A).
The remaining fixtures are available under `fixtures/`. SHA-256 and byte lengths
are recorded in `fixture-manifest.json`.

- F01_cube: solid cube (A).
- F02_uv: asymmetric shape with labeled UV texture (B).
- F03_bc7: precompressed raw BC7 using EXT_voyage_exporter.
- F03_dds_mips: DX10 DDS/BC7 with nine diagnostic mip levels. Lower levels
  intentionally alternate solid colors; this is not a production mip filter.

For the A -> B -> A cache test, replace only `scene.pc.glb` with the matching
fixture, commit that path, and push. Keep the exact URL unchanged. Observe each
version in the same running VRChat instance before proceeding to the next one.
Do not append runtime cache-busting queries or treat a successful Pages deploy
as proof that a VRChat client fetched the new bytes.

The existing GitHub Pages host returns `Cache-Control: max-age=600` (observed
2026-09-08). No custom no-store headers are configured by this folder. Allow
for deployment/CDN/client caching and record actual propagation times.

This folder contains fixtures only: no AI service, credentials, publisher,
manifest-driven arbitrary URLs, or multiplayer synchronization.
