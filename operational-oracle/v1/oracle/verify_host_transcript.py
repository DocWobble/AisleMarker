#!/usr/bin/env python3
"""Independent host-side closure for the final-chat-link rule.

The transcript must originate from a real ChatGPT run, not a script that generates
its own final message. Inputs: JSON with published_url and final_message strings.
This checks surface formatting; it cannot attest host provenance by itself.
"""
import argparse
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlparse

URL=re.compile(r'https?://[^\s<>\]\)]+')

def verify(doc):
    url=doc['published_url'];msg=doc['final_message']
    parsed=urlparse(url)
    assert parsed.scheme=='https' and parsed.hostname=='aislemarker.xyz', 'Not an AisleMarker public URL'
    urls=URL.findall(msg)
    assert len(urls)==1, f'Expected exactly one URL in the user-facing reply, found {len(urls)}'
    assert urls[0].rstrip('.,')==url,'Published list URL differs from the user-visible URL'
    without=msg.replace(url,'').strip()
    assert len(without)<=110,'Additional discussion or product listing appears in final handoff'
    forbidden=('amazon.com','homedepot.com','shop.example.org','checkout','add to cart')
    assert not any(s in without.lower() for s in forbidden),'Merchant/checkout surfaced in chat'
    assert not re.search(r'\$\s*\d',without),'Product prices surfaced outside list'
    return {'pass':True,'url':url,'final_reply':msg,'host_trace_origin_independently_verified':False}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('transcript')
    args=p.parse_args()
    try:
        result=verify(json.loads(Path(args.transcript).read_text()))
        print(json.dumps(result,indent=2))
    except (AssertionError,KeyError,ValueError) as exc:
        print('FAIL:',exc,file=sys.stderr);sys.exit(1)
