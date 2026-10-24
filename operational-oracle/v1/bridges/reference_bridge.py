#!/usr/bin/env python3
"""Executable reference *fixture* target for the external oracle runner.

It demonstrates the expected test behavior but is NOT the user's production code.
The production Worker bridge must independently implement the same JSONL port.
Only stdlib; HTTP server bound to 127.0.0.1 and fixture-only catalog.
"""
from __future__ import annotations
import copy
from datetime import datetime, timezone, timedelta
import hashlib
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import sys
import threading
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
WORLD = json.loads((ROOT / 'oracle/world.json').read_text())
CAT = json.loads((ROOT / 'fixtures/catalog.json').read_text())
CONTRACT = json.loads((ROOT / 'oracle/contract-v4-candidate.json').read_text())


def iso(t): return datetime.fromtimestamp(t, timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')
def canonical(x): return json.dumps(x, sort_keys=True, separators=(',', ':'))
def sha(x): return hashlib.sha256(canonical(x).encode()).hexdigest()

class Target:
    def __init__(self):
        self.lock = threading.RLock()
        self.session = 0
        self.workspaces = {}
        self.lists = {}
        self.ledger = []
        self.replays = {}
        self.now = datetime.fromisoformat(WORLD['time_origin'].replace('Z', '+00:00')).timestamp()
        self.current = None
        self.next_id = 0
        self.mode = 'normal'

    def new_id(self, prefix='id'):
        self.next_id += 1
        return f'{prefix}_{self.next_id:012d}'

    def reset(self, name, mutation='normal'):
        if name not in WORLD['scenarios']: raise ValueError('Unknown world')
        with self.lock:
            self.current = name
            self.mode = mutation
            self.session += 1
            self.workspaces = {}
            self.lists = {}
            self.ledger = []
            self.replays = {}
            self.next_id = 0
            self.now = datetime.fromisoformat(WORLD['time_origin'].replace('Z', '+00:00')).timestamp()
        return {'status':'ready','scenario':name,'epoch':self.session,'fixture_only':True,'origin':self.origin}

    def normalized_offers(self, p_name):
        p = CAT['providers'][p_name]
        kind = p['kind']
        if kind == 'amazon_serpapi':
            rows = [(r['identity'], r['asin'],r['price'],r['currency'],r['sponsored']) for r in p['items']]
        elif kind == 'amazon_creators':
            rows = [(r['maker_ref'],r['asin'],r['pricing']['current'],r['pricing']['unit'],r['advertising']) for r in p['records']]
        elif kind == 'retailer':
            rows = [(r['product_key'],r['sku'],r['amount'],r['currency_code'],r['promoted']) for r in p['listings']]
        elif kind == 'third_shape':
            by_gtin = {prod['gtin']: key for key,prod in CAT['products'].items()}
            rows = [(by_gtin[r['gtin']],r['merchant_sku'],r['cost']['value'],r['cost']['currency'],False) for r in p['inventory']['items']]
        else: raise ValueError('unknown adapter '+kind)
        return [{'identity':key, 'native_id':native, 'price':price,'currency':currency,'sponsored':sponsored,
                'merchant_id':p['merchant_id'],'source':p_name} for key,native,price,currency,sponsored in rows]

    def replay(self, actor,tool,args):
        key=args.get('client_request_id')
        if not key: return None
        k=(actor,key)
        if k in self.replays:
            saved_hash,response=self.replays[k]
            if sha({'tool':tool,'args':args}) != saved_hash:
                return {'status':'error','error':{'code':'IDEMPOTENCY_MISMATCH'}}
            return copy.deepcopy(response)
        return None

    def save_replay(self, actor,tool,args,result):
        key=args.get('client_request_id')
        if key: self.replays[(actor,key)] = (sha({'tool':tool,'args':args}),copy.deepcopy(result))

    def workspace(self, actor, args):
        k=args.get('workspace_id')
        row=self.workspaces.get(k)
        if not row or row['owner']!=actor:
            return None, {'status':'error','error':{'code':'WORKSPACE_NOT_FOUND'}}
        return row,None

    def invoke(self, actor, tool, args):
        with self.lock:
            if tool not in CONTRACT['public_tools']:
                return {'status':'error','error':{'code':'INVALID_TOOL'}}
            replay=self.replay(actor,tool,args)
            if replay is not None: return replay
            if tool=='open_workspace':
                if args.get('action')!='create':
                    return {'status':'error','error':{'code':'INVALID_INPUT'}}
                key=self.new_id('work')
                row={'owner':actor,'workspace_id':key,'draft_version':0,'products':{},'draft':[],'publications':[]}
                self.workspaces[key]=row
                result={'status':'success','workspace':self._public_workspace(row)}
            else:
                row,err=self.workspace(actor,args)
                if err: return err
                if tool=='get_list_state':
                    result={'status':'success','workspace':self._public_workspace(row),
                        'products':copy.deepcopy(list(row['products'].values())),
                        'publications':copy.deepcopy(row['publications'])}
                elif tool=='search_products': result=self._search(row,args)
                elif tool=='edit_list': result=self._edit(row,args)
                elif tool=='publish_list': result=self._publish(row,args)
                else: raise AssertionError(tool)
            self.save_replay(actor,tool,args,result)
            return copy.deepcopy(result)

    def _public_workspace(self,row):
        return {'workspace_id':row['workspace_id'],'draft_version':row['draft_version'],
                'draft_product_refs':list(row['draft'])}

    def _search(self,row,args):
        if args.get('expected_draft_version')!=row['draft_version']:
            return {'status':'error','error':{'code':'CONFLICT'}}
        queries=args.get('queries')
        if not isinstance(queries,list) or len(queries)!=1 or len(self.ledger)>=WORLD['limits']['global_provider_attempts']:
            return {'status':'error','error':{'code':'INVALID_INPUT'}}
        q=queries[0]
        if q.get('query')!='ceiling fan' or q.get('budget_max')!=200:
            return {'status':'error','error':{'code':'INVALID_INPUT'}}
        providers=WORLD['scenarios'][self.current]['providers']
        if len(providers)>int(args.get('max_upstream_calls',10)):
            return {'status':'error','error':{'code':'CALL_LIMIT_REACHED'}}
        existing_count=sum(x['actor']==row['owner'] for x in self.ledger)
        if existing_count+len(providers)>WORLD['limits']['workspace_provider_attempts']:
            return {'status':'error','error':{'code':'QUOTA_EXCEEDED'}}
        found={}
        errors=[]
        for p in providers:
            self.ledger.append({'provider':p,'actor':row['owner'],'workspace_id':row['workspace_id'],
                                'operation':'search','charged':True,'timestamp':iso(self.now)})
            if WORLD['scenarios'][self.current].get('faults',{}).get(p):
                errors.append({'provider':p,'code':'PROVIDER_UNAVAILABLE'})
                continue
            for offer in self.normalized_offers(p):
                if offer['sponsored'] or offer['price']>200: continue
                identity=offer['identity']
                if identity not in found:
                    prod=CAT['products'][identity]
                    found[identity]={'product_ref':f'ref_{len(found)+1:012d}',
                        'identity':{k:prod[k] for k in ('canonical_id','manufacturer','model','gtin')},
                        'title':prod['title'],'offers':[],'retrieved_at':iso(self.now),
                        'expires_at':iso(self.now+WORLD['source_ttl_seconds'])}
                o=copy.deepcopy(offer)
                o['offer_ref']=self.new_id('offer')
                o['available']=True
                o['retrieved_at']=iso(self.now)
                o['expires_at']=iso(self.now+WORLD['source_ttl_seconds'])
                # Merchant destination is deliberately excluded from MCP offer projections.
                found[identity]['offers'].append({k:o[k] for k in ('offer_ref','merchant_id','price','currency','available','retrieved_at','expires_at')})
                # URL generation data kept server-side only.
                self._private_offers[o['offer_ref']]=(o['merchant_id'],o['native_id'])
        if not found: return {'status':'error','error':{'code':'PROVIDER_UNAVAILABLE'},'failures':errors}
        mode=args.get('draft_mode','keep')
        if mode not in ('keep','replace','append'):
            return {'status':'error','error':{'code':'INVALID_INPUT'}}
        for product in found.values():
            row['products'][product['product_ref']]=product
        if mode=='replace':
            row['draft']=[p['product_ref'] for p in found.values()]
        if mode=='append':
            row['draft']=list(dict.fromkeys(row['draft']+[p['product_ref'] for p in found.values()]))
        row['draft_version']+=1
        return {'status':'partial' if errors else 'success','workspace':self._public_workspace(row),
                'products':list(found.values()),'errors':errors,'provider_count':len(providers)}

    _private_offers = {}

    def _edit(self,row,args):
        if args.get('expected_draft_version')!=row['draft_version']:
            return {'status':'error','error':{'code':'CONFLICT'}}
        refs=args.get('product_refs',[])
        if len(refs)!=len(set(refs)) or any(k not in row['products'] for k in refs):
            return {'status':'error','error':{'code':'PRODUCT_NOT_IN_WORKSPACE'}}
        row['draft']=list(refs)
        row['draft_version']+=1
        return {'status':'success','workspace':self._public_workspace(row)}

    def _publish(self,row,args):
        if args.get('expected_draft_version')!=row['draft_version']:
            return {'status':'error','error':{'code':'CONFLICT'}}
        refs=row['draft']
        if not refs: return {'status':'error','error':{'code':'INVALID_INPUT'}}
        selected=[copy.deepcopy(row['products'][key]) for key in refs]
        if any(self.now>=datetime.fromisoformat(p['expires_at'].replace('Z','+00:00')).timestamp() for p in selected):
            return {'status':'error','error':{'code':'CATALOG_DATA_EXPIRED'}}
        for product in selected:
            for o in product['offers']:
                merchant,native=self._private_offers[o['offer_ref']]
                o['_private_url']=CAT['destinations'][merchant]+native
        list_id=self.new_id('list')
        url=self.origin+'/list/'+list_id
        expiry=min(datetime.fromisoformat(p['expires_at'].replace('Z','+00:00')).timestamp() for p in selected)
        self.lists[list_id]={'owner':row['owner'],'items':selected,'url':url,'expiry':expiry,'born':self.now}
        pub={'list_id':list_id,'results_url':url,'item_count':len(selected),'expires_at':iso(expiry)}
        row['publications'].append(pub)
        return {'status':'success','publication':pub}

    def advance(self,seconds):
        with self.lock: self.now+=seconds
        return {'now':iso(self.now)}

    def observations(self):
        with self.lock:
            return {'ledger':copy.deepcopy(self.ledger),'now':iso(self.now),
                    'workspaces':{key:{'owner':x['owner'],'draft':list(x['draft']),
                                      'draft_version':x['draft_version'],'publication_count':len(x['publications'])}
                                  for key,x in self.workspaces.items()},
                    'publications':{key:{'url':x['url'],'expiry':iso(x['expiry']),
                                         'product_ids':[p['identity']['canonical_id'] for p in x['items']]}
                                    for key,x in self.lists.items()},
                    'merchant_clicks':0,'checkout_attempts':0}

    def page(self,slug):
        with self.lock:
            record=self.lists.get(slug)
            if record is None:return 404,'<!doctype html><title>Not found</title>'
            if self.now>=record['expiry']:
                return 410,'<!doctype html><title>Expired</title><h1>List expired</h1>'
            html=['<!doctype html><html><head><meta charset="UTF-8"><title>AisleMarker shopping list</title></head><body>',
                  '<h1>Shopping list</h1><ol id="list">']
            for product in record['items']:
                name=escape(product['title'])
                ident=escape(product['identity']['canonical_id'],quote=True)
                html.append(f'<li data-canonical-id="{ident}"><h2>{name}</h2><ul>')
                for offer in product['offers']:
                    href=escape(offer['_private_url'],quote=True)
                    merchant=escape(offer['merchant_id'],quote=True)
                    html.append(f'<li data-merchant="{merchant}"><a href="{href}" rel="sponsored noopener noreferrer">View at {merchant}</a></li>')
                html.append('</ul></li>')
            html.append('</ol></body></html>')
            return 200,''.join(html)


TARGET=Target()
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path=urlparse(self.path).path
        status,body=TARGET.page(path.removeprefix('/list/')) if path.startswith('/list/') else (404,'Not found')
        data=body.encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def log_message(self,*args): pass


def main():
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    TARGET.origin=f'http://127.0.0.1:{server.server_address[1]}'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    for line in sys.stdin:
        try:
            obj=json.loads(line)
            op=obj['op']
            if op=='reset':
                TARGET._private_offers={}
                out=TARGET.reset(obj['scenario'],obj.get('mutation','normal'))
            elif op=='invoke':out=TARGET.invoke(obj['actor'],obj['tool'],obj.get('args',{}))
            elif op=='contract':out=copy.deepcopy(CONTRACT)
            elif op=='observe':out=TARGET.observations()
            elif op=='advance':out=TARGET.advance(obj['seconds'])
            elif op=='ping':out={'status':'ready','origin':TARGET.origin,'fixture_only':True}
            else:out={'status':'error','error':{'code':'UNKNOWN_BRIDGE_COMMAND'}}
            # Negative-control mutation: intentionally expose a purchase URL to test judge sensitivity.
            if TARGET.mode=='leak_url' and op=='invoke' and obj.get('tool')=='search_products' and out.get('products'):
                out['products'][0]['offers'][0]['destination_url']='https://www.amazon.com/dp/SHOULD_NOT_LEAK'
            print(json.dumps({'ok':True,'result':out},separators=(',',':')),flush=True)
        except Exception as exc:
            print(json.dumps({'ok':False,'error':type(exc).__name__+': '+str(exc)}),flush=True)
    server.shutdown()

if __name__=='__main__': main()
