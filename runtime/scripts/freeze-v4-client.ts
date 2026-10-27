// Immutable client snapshot. Backend/provider source files deliberately are not client inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {toolDefinitions,instructions} from '../src/contracts/v4/tools.ts';

const root=resolve(import.meta.dirname,'../..');
const manifestPath=resolve(root,'docs/v4/freeze/manifest.json');
const args=process.argv.slice(2);
assert.ok(args.length===1&&['--create','--check'].includes(args[0]!), 'Use --create once, or --check');
const sha=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
const digest=(path:string)=>sha(readFileSync(resolve(root,path)));
const roots=['submission/aislemarker','deploy/personal-plugin','docs/v4/contracts'];
function inventory(){
 const result:Record<string,string>={};
 function walk(path:string){
  const stat=lstatSync(path);assert.ok(!stat.isSymbolicLink(),'Symlink in client: '+path);
  if(stat.isDirectory()){for(const name of readdirSync(path).sort())walk(resolve(path,name));return;}
  assert.ok(stat.isFile(),'Non-file client input');
  const name=relative(root,path).replaceAll('\\','/');
  assert.ok(!name.split('/').some(part=>part.startsWith('.env')||part.startsWith('.dev.vars')),'Secret file in client');
  result[name]=digest(name);
 }
 for(const path of roots)walk(resolve(root,path));return result;
}
const files=inventory(),toolsHash=sha(JSON.stringify(toolDefinitions())),instructionsHash=sha(instructions);
const baseline=JSON.parse(readFileSync(resolve(root,'docs/v4/evidence/T08-compiled-worker.json'),'utf8'));
assert.equal(baseline.passed,true);assert.equal(baseline.real_provider_requests,0);
assert.equal(baseline.discovery_sha256,toolsHash,'Actual authenticated discovery differs from current executable exports');
assert.equal(baseline.instructions_sha256,instructionsHash,'Actual authenticated instructions differ');
const archive='dist/aislemarker-v4-development.zip';
const current={contract_version:'4.0.0',tools_sha256:toolsHash,instructions_sha256:instructionsHash,files,
 archive:{path:archive,sha256:digest(archive)},compiled_baseline:{bundle_sha256:baseline.bundle_sha256,report_sha256:digest('docs/v4/evidence/T08-compiled-worker.json')}};
if(args[0]==='--create'){
 assert.ok(!existsSync(manifestPath),'Initial snapshot already exists; never replace it to accommodate a provider');
 const output={...current,source_revision:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
  acceptance:'Snapshot only; independent review and coordinator acceptance are recorded in STATUS.md.',
  provenance:{development_archive:'Deterministic offline build; public endpoint availability not verified.',
   personal_app_binding:'Historical existing app IDs retained; installed v4 client provenance remains UNPROVEN until T14.',
   public_release:'Production v4 availability, live host/human visit, demo, publisher identity, portal scans and approval remain separate gates.'}};
 mkdirSync(dirname(manifestPath),{recursive:true});writeFileSync(manifestPath,JSON.stringify(output,null,2)+'\n');
 console.log('Created initial v4 client snapshot; independent acceptance pending.');
}else{
 const frozen=JSON.parse(readFileSync(manifestPath,'utf8'));
 for(const key of Object.keys(current) as (keyof typeof current)[])assert.deepEqual(frozen[key],current[key],'Frozen client drift: '+key);
 console.log(`Verified ${Object.keys(files).length} frozen files, archive, actual discovery and instructions.`);
}
