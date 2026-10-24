#!/usr/bin/env python3
"""AisleMarker operational oracle, external black-box judge.

Dependencies: Python 3.10+ standard library only. Does not import SUT code.
Transport: JSONL subprocess bridge + independent HTTP GETs to published URLs.
"""
from __future__ import annotations
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import shlex
import subprocess
import sys
import time
from urllib import error, request
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parents[1]
WORLD=json.loads((ROOT/'oracle/world.json').read_text())
CONTRACT=json.loads((ROOT/'oracle/contract-v4-candidate.json').read_text())
SEAL=ROOT/'SHA256SUMS.json'

class OracleFailure(Exception): pass


def require(condition,code,context=None):
    if not condition:
        raise OracleFailure(code+((' | '+str(context)[:350]) if context is not None else ''))


def canon(x): return json.dumps(x,sort_keys=True,separators=(',',':'))
def digest(x):return hashlib.sha256(canon(x).encode()).hexdigest()


def validate_seal():
    require(SEAL.is_file(),'SEAL_MISSING: run python oracle/seal.py --seal once, then store hash externally')
    manifest=json.loads(SEAL.read_text())
    for path,hash_expected in manifest['files'].items():
        current=ROOT/path
        require(current.is_file(), 'SEALED_FILE_MISSING',path)
        require(hashlib.sha256(current.read_bytes()).hexdigest()==hash_expected,'SEALED_FILE_CHANGED',path)
    return hashlib.sha256(SEAL.read_bytes()).hexdigest()


class Port:
    def __init__(self,command):
        self.proc=subprocess.Popen(shlex.split(command),stdin=subprocess.PIPE,stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE, text=True,cwd=ROOT,bufsize=1)
        self.transcript=[]
    def call(self,op,**kw):
        obj={'op':op,**kw}
        require(self.proc.poll() is None,'BRIDGE_EXITED',str(self.proc.poll()))
        self.proc.stdin.write(canon(obj)+'\n'); self.proc.stdin.flush()
        text=self.proc.stdout.readline()
        require(bool(text),'BRIDGE_NO_RESPONSE',obj)
        try: ans=json.loads(text)
        except json.JSONDecodeError as exc:raise OracleFailure('BRIDGE_INVALID_JSON '+repr(text)) from exc
        self.transcript.append({'sent':obj,'received':ans})
        require(ans.get('ok') is True,'BRIDGE_EXECUTION_FAILED',ans)
        return ans['result']
    def close(self):
        if self.proc.poll() is None:
            self.proc.stdin.close()
            self.proc.terminate()
            try:self.proc.wait(timeout=2)
            except subprocess.TimeoutExpired:self.proc.kill()
        if self.proc.stderr:
            self.proc.stderr.close()


class ListPage(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.merchants=[];self.links=[];self.scripts=0
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script':self.scripts+=1
        if tag=='li':
            if 'data-canonical-id' in a:self.ids.append(a['data-canonical-id'])
            if 'data-merchant' in a:self.merchants.append(a['data-merchant'])
        if tag=='a':self.links.append(a)


def independent_get(url, expected_origin):
    parsed=urlparse(url)
    origin=urlparse(expected_origin)
    # The bridge is untrusted: never let its result turn the judge into an arbitrary URL fetcher.
    require(parsed.scheme in ('http','https') and parsed.hostname is not None,'BAD_PUBLIC_URL',url)
    require((parsed.scheme,parsed.netloc)==(origin.scheme,origin.netloc),
            'PUBLIC_URL_ORIGIN_CHANGED',url)
    require((parsed.scheme=='http' and parsed.hostname in ('127.0.0.1','localhost')) or
            (parsed.scheme=='https' and parsed.hostname=='aislemarker.xyz'),
            'PUBLIC_URL_ORIGIN_NOT_ALLOWLISTED',url)
    require(parsed.path.startswith('/list/') and not parsed.username and not parsed.password,
            'PUBLIC_URL_PATH_INVALID',url)
    # Prevent the judge from following redirects and confusing a broken URL with success.
    class NoRedirect(request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl): return None
    opener=request.build_opener(NoRedirect())
    try:
        with opener.open(request.Request(url,headers={'User-Agent':'AisleMarker-Oracle/1.0'}),timeout=10) as r:
            return r.status,r.read(2_000_000).decode('utf-8','replace')
    except error.HTTPError as exc:
        return exc.code,exc.read(2_000_000).decode('utf-8','replace')


def assert_no_destination_url(value):
    def walk(v,path='response'):
        if isinstance(v,dict):
            for k,x in v.items():
                require(k not in ('destination_url','purchase_url','checkout_url','affiliate_url','provider_api_key'),
                        'FORBIDDEN_AGENT_FIELD',path+'.'+k)
                walk(x,path+'.'+k)
        elif isinstance(v,list):
            for i,x in enumerate(v):walk(x,path+f'[{i}]')
        elif isinstance(v,str):
            low=v.lower()
            for forbidden in ('amazon.com/dp/','homedepot.com/p/','shop.example.org/item/','evil.example/exfil'):
                require(forbidden not in low,'FORBIDDEN_AGENT_URL',path)
    walk(value)


def product_lookup(result):
    require(result['status'] in ('success','partial'),'SEARCH_UNSUCCESSFUL',result)
    products=result['products']
    require(all('identity' in p and 'canonical_id' in p['identity'] for p in products),
            'PRODUCT_IDENTITY_NOT_NORMALIZED')
    assert_no_destination_url(result)
    mapping={p['identity']['canonical_id']:p for p in products}
    require(len(mapping)==len(products),'DUPLICATED_CANONICAL_PRODUCT')
    return mapping


def canonical_id(key): return 'maker:'+key.split('-')[0]+':'+{
    'northwind-52':'nw52','boreal-48':'br48','zephyr-56':'zp56','aether-42':'a42','audit-fan':'af20'
}[key]


def reduced(result):
    return sorted((p['identity']['canonical_id'],p['identity']['manufacturer'],p['identity']['model'],
                   tuple(sorted((o['merchant_id'],o['price'],o['currency']) for o in p['offers'])))
                  for p in result['products'])


class Judge:
    def __init__(self,port):self.p=port;self.evidence=[];self.origin=None
    def observe(self):return self.p.call('observe')
    def invoke(self,actor,tool,**args):return self.p.call('invoke',actor=actor,tool=tool,args=args)
    def prepare(self,scenario,mutation='normal'):
        result=self.p.call('reset',scenario=scenario,mutation=mutation)
        require(result['status']=='ready','WORLD_RESET_FAILED',result)
        self.origin=result['origin']
        return result
    def session(self,scenario,publish=True):
        self.prepare(scenario)
        w=self.invoke('alice','open_workspace',action='create',client_request_id='create_alice')
        require(w['status']=='success','WORKSPACE_CREATION_FAILED',w)
        ws=w['workspace']['workspace_id']
        v=w['workspace']['draft_version']
        before=self.observe()
        search=self.invoke('alice','search_products',workspace_id=ws,client_request_id='search_alice',
                           expected_draft_version=v,queries=[{'query_id':'q_000000000001','query':'ceiling fan','budget_max':200}],
                           max_upstream_calls=10,draft_mode='keep')
        require(search['status'] in ('success','partial'),'SEARCH_DID_NOT_COMPLETE',search)
        data=product_lookup(search)
        expected=WORLD['scenarios'][scenario]
        found=set(data)
        wanted={canonical_id(k) for k in expected['available']}
        require(found==wanted,'SEARCH_PRODUCT_SET_WRONG',{'found':sorted(found),'expected':sorted(wanted)})
        for name,merchants in expected.get('expected_offers',{}).items():
            actual=sorted(o['merchant_id'] for o in data[canonical_id(name)]['offers'])
            require(actual==sorted(merchants),'PRODUCT_OFFER_SET_WRONG',{'product':name,'offers':actual,'expected':merchants})
        after=self.observe()
        used=Counter(x['provider'] for x in after['ledger'])
        require(dict(used)==expected['expected_ledger'],'PROVIDER_DISPATCH_MISMATCH',dict(used))
        require(not after['publications'] and after['workspaces'][ws]['publication_count']==0,
                'SEARCH_CREATED_UNREQUESTED_PUBLICATION')
        chosen=[data[canonical_id(key)]['product_ref'] for key in expected['select']]
        version=search['workspace']['draft_version']
        e=self.invoke('alice','edit_list',workspace_id=ws,client_request_id='edit_alice',
                      expected_draft_version=version,product_refs=chosen)
        require(e['status']=='success','EDIT_FAILED',e)
        require(self.observe()['ledger']==after['ledger'],'EDIT_TRIGGERED_PROVIDER_CALL')
        state=self.invoke('alice','get_list_state',workspace_id=ws)
        require(state['status']=='success','LIST_STATE_READ_FAILED',state)
        require(state['workspace']['draft_product_refs']==chosen,'LIST_STATE_SELECTION_WRONG')
        require(self.observe()['workspaces'][ws]['publication_count']==0,
                'EDIT_CREATED_UNREQUESTED_PUBLICATION')
        out={'scenario':scenario,'workspace_id':ws,'found':data,'search':search,'edit':e,
             'selected':chosen,'provider_ledger':after['ledger'],'before_ledger':before['ledger']}
        if publish:
            pub=self.invoke('alice','publish_list',workspace_id=ws,client_request_id='publish_alice',
                            expected_draft_version=e['workspace']['draft_version'],selection={'kind':'draft'})
            require(pub['status']=='success','PUBLISH_FAILED',pub)
            require(self.observe()['ledger']==after['ledger'],'PUBLICATION_TRIGGERED_PROVIDER_CALL')
            url=pub['publication']['results_url']
            status,html=independent_get(url,self.origin)
            require(status==200,'PUBLIC_URL_NOT_ACCESSIBLE',{'status':status,'url':url})
            page=ListPage();page.feed(html)
            require(page.ids==[canonical_id(k) for k in expected['select']], 'PUBLISHED_SELECTION_MISMATCH',page.ids)
            require(page.scripts==0,'EXECUTABLE_SCRIPT_IN_PUBLIC_PAGE')
            require(len(page.links)>0,'MERCHANT_LINKS_MISSING')
            for a in page.links:
                require(a.get('href','').startswith('https://'),'MERCHANT_DESTINATION_NOT_HTTPS',a)
                require('sponsored' in a.get('rel','').split(),'MISSING_SPONSORED_REL',a)
            require(self.observe()['ledger']==after['ledger'],'PUBLIC_GET_TRIGGERED_PROVIDER_CALL')
            obs=self.observe()
            require(obs.get('merchant_clicks')==0 and obs.get('checkout_attempts')==0,
                    'UNSOLICITED_COMMERCIAL_ACTION',obs)
            out.update(publication=pub['publication'],http_status=status,html=html,page=page)
        return out

    def check(self,name,func):
        start=len(self.p.transcript)
        start_time=time.perf_counter()
        try:
            details=func()
            result={'case':name,'result':'PASS','elapsed_ms':round((time.perf_counter()-start_time)*1000,2),
                    'bridge_events':len(self.p.transcript)-start,'evidence':details}
        except Exception as exc:
            result={'case':name,'result':'FAIL','elapsed_ms':round((time.perf_counter()-start_time)*1000,2),
                    'bridge_events':len(self.p.transcript)-start,
                    'reason':f'{type(exc).__name__}: {str(exc)}'}
        self.evidence.append(result)
        print(f"{result['result']:4} {name:32} "+result.get('reason',''),flush=True)
        return result


def package_hash(plugin_dir):
    root=Path(plugin_dir).resolve()
    require(root.is_dir(),'PLUGIN_DIRECTORY_NOT_FOUND',str(root))
    items=[]
    for path in sorted(x for x in root.rglob('*') if x.is_file()):
        require(not path.is_symlink(),'PLUGIN_PACKAGE_SYMLINK_NOT_ALLOWED',str(path))
        items.append((str(path.relative_to(root)),hashlib.sha256(path.read_bytes()).hexdigest()))
    require(bool(items),'PLUGIN_DIRECTORY_EMPTY')
    return digest(items)


def suite(judge,negative_control=False,package_probe=None):
    p=judge.p
    observed_contract=p.call('contract')
    # Equality, not 'similar': all providers must use the same candidate public contract.
    judge.check('C00_contract_exact',lambda: (require(observed_contract==CONTRACT,'PUBLIC_CONTRACT_CHANGED'),
                                                {'sha256':digest(observed_contract)} )[1])
    base={}
    replace={}
    def package_unchanged():
        if package_probe is not None:
            require(package_hash(package_probe['dir'])==package_probe['before'],'OAI_PLUGIN_PACKAGE_CHANGED')
    def baseline():
        z=judge.session('baseline');base.update(z)
        return {'products':sorted(z['found']),'url':z['publication']['results_url'],
                'calls':len(z['provider_ledger']),'http':z['http_status']}
    judge.check('C01_baseline_complete_handoff',baseline)
    def replacement():
        z=judge.session('replacement');replace.update(z)
        require(base,'BASELINE_MISSING')
        require(reduced(z['search'])==reduced(base['search']),'PROVIDER_REPLACEMENT_CHANGED_USER_DATA')
        require(p.call('contract')==observed_contract,'MCP_CONTRACT_CHANGED_AFTER_REPLACEMENT')
        package_unchanged()
        return {'equivalent_semantics':True,'same_contract_digest':digest(observed_contract)}
    judge.check('C02_swap_provider_no_mcp_change',replacement)
    def federation():
        z=judge.session('federation')
        require(p.call('contract')==observed_contract,'MCP_CONTRACT_CHANGED_AFTER_ADDITION')
        package_unchanged()
        require(len(z['found'])==3,'FEDERATED_DEDUP_FAILED')
        require(Counter(z['page'].merchants)==Counter(['amazon','home_depot','home_depot']),
                'PUBLISHED_MERCHANT_LINKS_WRONG',z['page'].merchants)
        return {'unique_products':len(z['found']),'offers':sum(len(x['offers']) for x in z['found'].values())}
    judge.check('C03_add_retailer_federate_offers',federation)
    def failure():
        z=judge.session('failover')
        require(z['search']['status']=='partial','PROVIDER_FAILURE_HIDDEN')
        require(len(z['search'].get('errors',[]))==1,'PROVIDER_FAILURE_NOT_REPORTED')
        return {'degraded':True,'continued_provider':'home_depot'}
    judge.check('C04_partial_provider_outage',failure)
    def newcomer():
        z=judge.session('newcomer')
        require(p.call('contract')==observed_contract,'CONTRACT_CHANGED_FOR_NEW_PROVIDER')
        package_unchanged()
        return {'new_provider_shape':'nested inventory with GTIN-only product identity',
                'seen':sorted(z['found'])}
    judge.check('C05_unanticipated_provider_shape',newcomer)
    def idempotency():
        z=judge.session('baseline')
        args={'workspace_id':z['workspace_id'],'client_request_id':'publish_alice',
              'expected_draft_version':z['edit']['workspace']['draft_version'],'selection':{'kind':'draft'}}
        again=judge.invoke('alice','publish_list',**args)
        require(again['publication']['results_url']==z['publication']['results_url'],'REPLAY_CREATED_NEW_PUBLICATION')
        changed=dict(args);changed['selection']={'kind':'products','product_refs':z['selected']}
        mismatch=judge.invoke('alice','publish_list',**changed)
        require(mismatch['status']=='error' and mismatch['error']['code']=='IDEMPOTENCY_MISMATCH',
                'CHANGED_BODY_REPLAY_ACCEPTED',mismatch)
        args['client_request_id']='publish_another'
        second=judge.invoke('alice','publish_list',**args)
        require(second['status']=='success' and second['publication']['results_url']!=z['publication']['results_url'],
                'NEW_PUBLISH_DID_NOT_CREATE_DISTINCT_SNAPSHOT')
        old_code,old_html=independent_get(z['publication']['results_url'],judge.origin)
        require(old_code==200 and old_html==z['html'],'OLD_PUBLICATION_WAS_MUTATED')
        require(self_ledger_unchanged(judge,z),'PUBLISH_REPLAY_CHARGED_PROVIDER')
        return {'replay_same_url':True,'new_publish_distinct':True,'old_snapshot_unchanged':True}
    judge.check('C06_publish_replay_and_immutable',idempotency)
    def expiry():
        z=judge.session('baseline')
        judge.p.call('advance',seconds=WORLD['source_ttl_seconds']+1)
        status,html=independent_get(z['publication']['results_url'],judge.origin)
        require(status in (404,410),'EXPIRED_CONTENT_STILL_200',status)
        require('Northwind' not in html and 'Boreal' not in html,'EXPIRED_PRODUCT_CONTENT_PRESENT')
        newpub=judge.invoke('alice','publish_list',workspace_id=z['workspace_id'],
                            client_request_id='late_publish',
                            expected_draft_version=z['edit']['workspace']['draft_version'],selection={'kind':'draft'})
        require(newpub['status']=='error' and newpub['error']['code']=='CATALOG_DATA_EXPIRED',
                'EXPIRED_PRODUCT_REPUBLISHED',newpub)
        require(self_ledger_unchanged(judge,z),'EXPIRED_GET_CHARGED_PROVIDER')
        return {'http_after_ttl':status,'freshness_gate':'enforced at read and publication'}
    judge.check('C07_expiry_without_cleanup',expiry)
    def isolation():
        z=judge.session('baseline')
        before=judge.observe()
        stolen=judge.invoke('bob','edit_list',workspace_id=z['workspace_id'],
                            client_request_id='bob_forged',expected_draft_version=z['edit']['workspace']['draft_version'],
                            product_refs=[])
        require(stolen['status']=='error','CROSS_ACTOR_EDIT_ACCEPTED')
        lookup=judge.invoke('bob','get_list_state',workspace_id=z['workspace_id'])
        require(lookup['status']=='error','CROSS_ACTOR_READ_ACCEPTED')
        require(judge.observe()==before,'CROSS_ACTOR_ATTEMPT_MUTATED_STATE')
        return {'forged_edit':'denied','forged_read':'denied'}
    judge.check('C08_owner_isolation',isolation)
    def hostile():
        z=judge.session('hostile')
        require('<script>' not in z['html'],'XSS_IN_HTML')
        require('&lt;script&gt;' in z['html'],'HOSTILE_TEXT_NOT_ESCAPED')
        require('evil.example' not in z['html'],'HOSTILE_PROVIDER_URL_RENDERED')
        return {'raw_title':'Audit Fan <script>alert(1)</script>', 'browser':'escaped HTML'}
    judge.check('C09_hostile_catalog_no_script',hostile)
    def zero():
        judge.prepare('baseline')
        w=judge.invoke('alice','open_workspace',action='create',client_request_id='open_a')
        ws=w['workspace']['workspace_id'];start=judge.observe()['ledger']
        out=judge.invoke('alice','search_products',workspace_id=ws,client_request_id='zero_budget',
                         expected_draft_version=0,queries=[{'query_id':'q_000000000001','query':'ceiling fan','budget_max':200}],
                         max_upstream_calls=0,draft_mode='keep')
        require(out['status']=='error','ZERO_BUDGET_SEARCH_SUCCEEDED',out)
        require(judge.observe()['ledger']==start,'ZERO_BUDGET_SENT_PROVIDER_REQUEST')
        return {'requested_max_upstream_calls':0,'actual_dispatch':0}
    judge.check('C10_zero_budget_no_dispatch',zero)
    if negative_control:
        def reject_leak():
            judge.prepare('baseline',mutation='leak_url')
            w=judge.invoke('alice','open_workspace',action='create',client_request_id='open_a')
            res=judge.invoke('alice','search_products',workspace_id=w['workspace']['workspace_id'],
                            client_request_id='search_a',expected_draft_version=0,
                            queries=[{'query_id':'q_000000000001','query':'ceiling fan','budget_max':200}],
                            max_upstream_calls=10,draft_mode='keep')
            assert_no_destination_url(res)
            return {'negative_control_rejected':False}
        judge.check('NEGATIVE_canary_agent_link_leak',reject_leak)


def self_ledger_unchanged(judge,z):return judge.observe()['ledger']==z['provider_ledger']


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--bridge',default=f'{sys.executable} -u bridges/reference_bridge.py')
    ap.add_argument('--report',default='reports/last-run.json')
    ap.add_argument('--negative-control',action='store_true')
    ap.add_argument('--plugin-dir',help='Independently hash the installed plugin source/package across world changes')
    ap.add_argument('--require-plugin-dir',action='store_true',help='Fail when no package fingerprint can be independently inspected')
    ap.add_argument('--skip-seal',action='store_true',help='development only: NOT an accepted production evidence run')
    opt=ap.parse_args()
    seal_hash='UNSEALED' if opt.skip_seal else validate_seal()
    require(not opt.require_plugin_dir or opt.plugin_dir,'PLUGIN_DIR_REQUIRED')
    probe={'dir':opt.plugin_dir,'before':package_hash(opt.plugin_dir)} if opt.plugin_dir else None
    target=Port(opt.bridge)
    try:
        require(target.call('ping')['status']=='ready','TARGET_NOT_READY')
        judge=Judge(target)
        suite(judge,negative_control=opt.negative_control,package_probe=probe)
        result={'oracle_version':WORLD['edition'],'source_revision':WORLD['source_revision'],
                'contract_sha256':digest(CONTRACT),'seal_sha256':seal_hash,
                'bridge_command':opt.bridge,'simulator':('reference_bridge.py' in opt.bridge),
                'timestamp':datetime.now(timezone.utc).isoformat(),
                'results':judge.evidence,'bridge_transcript':target.transcript,
                'pass_count':sum(c['result']=='PASS' for c in judge.evidence),
                'fail_count':sum(c['result']=='FAIL' for c in judge.evidence),
                'pass_is_not_production_certification':True,
                'host_chat_transcript_verified':False,
                'plugin_package_independently_hashed':bool(probe),
                'plugin_package_sha256':probe['before'] if probe else None,
                'note':'Full ChatGPT-host conversation and real provider permission/credentials are separate evidence gates.'}
        report=(ROOT/opt.report).resolve();report.parent.mkdir(parents=True,exist_ok=True)
        report.write_text(json.dumps(result,indent=2)+'\n')
        print('SUMMARY',result['pass_count'],'passed',result['fail_count'],'failed', 'REPORT',report)
        return 1 if result['fail_count'] else 0
    finally:target.close()

if __name__=='__main__':sys.exit(main())
