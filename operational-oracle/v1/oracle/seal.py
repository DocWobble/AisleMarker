#!/usr/bin/env python3
"""Seal external oracle assets; keep a copy/hash of SHA256SUMS.json outside the working repository."""
from pathlib import Path
import hashlib
import json
import sys
ROOT=Path(__file__).resolve().parents[1]
FILES=['oracle/world.json','oracle/contract-v4-candidate.json','oracle/runner.py',
       'oracle/seal.py','oracle/verify_host_transcript.py','fixtures/catalog.json','README.md','bridges/BRIDGE_PROTOCOL.md','bridges/reference_bridge.py']
path=ROOT/'SHA256SUMS.json'
if '--seal' in sys.argv:
    missing=[name for name in FILES if not (ROOT/name).is_file()]
    if missing:raise SystemExit('Missing '+repr(missing))
    manifest={'format':'AisleMarker-Oracular-Seal-1.0','files':{
        name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in FILES}}
    path.write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
    print('Sealed',len(FILES),'files; external anchor:',hashlib.sha256(path.read_bytes()).hexdigest())
elif '--verify' in sys.argv:
    from runner import validate_seal
    print('Verified; external anchor:',validate_seal())
else:print('usage: python oracle/seal.py --seal|--verify')
