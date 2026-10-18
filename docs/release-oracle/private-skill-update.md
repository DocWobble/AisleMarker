# Private AisleMarker skill update readback

Plugin Creator readback reports the private USER plugin “AisleMarker Release” at version `1.0.1`, current release `pluginrel_6ad4ee7876a88191bcece60fa3c8e212`. The returned inventory listed and returned content for all 15 files, with no missing or size-limited paths.

The 13 added shopping-skill and reference files match the current repository package byte-for-byte by SHA-256. The saved manifest retains the original name, author, description, App reference and every interface/presentation field; only its version changed from `1.0.0` to `1.0.1`. The App binding parses to the same configuration. Its reported source size was 127 bytes before update and 128 bytes on readback; the prepared archive serialized the same JSON object with a terminal newline. The sanitized JSON inventory omits the backend plugin ID and App ID.

The private App-backed plugin and the public MCP submission package are separate artifacts. This readback verifies saved source only; it does not prove current host runtime behavior. Root separately reported an observed fresh-host factual-metadata search with 94 candidates, zero dispatches, and no `SuspiciousInstructionWarning` in the actual UI. That observation is not a public-portal scan result. No public portal upload, submission, or scan pass is claimed.

The prepared archive used for the update is retained at `/tmp/aislemarker-private-update-plugin_asdk_app_6ad4a8ff7a2881919bd64afac76c4d00-1.0.1.zip`; its SHA-256 is `815973f9db61b713ef0d4c6e9aeed87a454b7e89784bd4e90579201a52f8d1de`. No further update was applied.

Machine-readable paths and SHA-256 values: [private-skill-update.json](private-skill-update.json).
