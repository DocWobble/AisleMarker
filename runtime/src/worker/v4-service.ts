import type { Env } from './index';
import { CatalogEngine } from '../core/catalog-engine';
import { CoreStore } from '../core/store';
import { DAY,settings } from '../core/model';
import { configuredProviders } from '../providers/configured';
import { Access } from './access';
import { LegacyAdmissionCore,oauthAssociation } from './legacy-admission';
import { V4ToolAdapter } from './v4-tools';

/** HTTP supplies only a validated OAuth subject and parsed host correlation metadata. */
export async function v4Service(env:Env,subject:string,hostSession?:string,caller='local') {
 const config=settings({apiKey:env.SERPAPI_API_KEY,associatesTag:env.AMAZON_ASSOCIATES_TAG,
  liveRequests:env.LIVE_REQUESTS==='true',dailyCap:Number(env.DAILY_CAP??'2'),monthlyCap:Number(env.MONTHLY_CAP??'2'),
  lifetimeCap:Number(env.LIFETIME_CAP??env.MONTHLY_CAP??'2'),workspaceCap:Number(env.WORKSPACE_CAP??'10'),ttlMs:DAY});
 const registry=configuredProviders(env),engine=new CatalogEngine(new CoreStore(env.DB),registry,config);
 const signer=new Access(engine,env.SESSION_SECRET),association=await oauthAssociation(signer,subject,hostSession);
 const admission=new LegacyAdmissionCore(engine,association,registry.registrations.flatMap(r=>[...r.secrets]));
 const access=new Access(admission,env.SESSION_SECRET,caller,true,{namespace:'v4',role:'oauth',principal:subject});
 return {service:new V4ToolAdapter(engine,access,association.budgetOwnerScope),association,access};
}
