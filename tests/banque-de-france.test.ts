import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BDF_LISTING,BDF_SITE,bdfDetailUrl,bdfNeedsDetail,parseBdfDetail,parseBdfListingPage,scrapeBanqueDeFrance} from '../scripts/scrapers/banque-de-france';

const now='2026-12-30T00:00:00.000Z';
const path=(city:string,slug='poste_JR100001')=>`/job/${city}/${slug}`;
const listing=(total:number,jobs:unknown[])=>({total,jobPostings:jobs});
const item=(title:string,externalPath:string,locationsText:string,id='JR100001')=>({title,externalPath,locationsText,postedOn:'Posted Today',bulletFields:[id,'Métier','CDD']});
const detail=(title:string,location:string,additionalLocations?:string[])=>{
  const jobPostingInfo:Record<string,unknown>={title,location,jobDescription:'<p><b>Ville :</b> Bayonne</p><p>Mission publiée par la Banque de France.</p>',jobReqId:'JR100001',externalUrl:`https://bdf.wd103.myworkdayjobs.com/recrutement-banque-de-france${path(location.replace(/\s+/g,'-'))}`};
  if(additionalLocations)jobPostingInfo.additionalLocations=additionalLocations;
  return {jobPostingInfo};
};

test('Banque de France listing parses Workday jobs and rejects malformed or duplicate paths',()=>{
  const page=parseBdfListingPage(listing(2,[item('Agent administratif (H/F)',path('BAYONNE'),'BAYONNE'),item('Chargé de mission',path('PARIS','mission_JR100002'),'PARIS','JR100002')]));
  assert.equal(page.total,2);assert.equal(page.jobs.length,2);
  assert.deepEqual(page.jobs[0],{title:'Agent administratif (H/F)',externalPath:path('BAYONNE'),location:'BAYONNE',requisitionId:'JR100001'});
  assert.deepEqual(parseBdfListingPage(listing(0,[])),{total:0,jobs:[]});
  assert.throws(()=>parseBdfListingPage(listing(1,[item('Offre', 'https://example.org/job/BAYONNE/x_JR1','BAYONNE')])),/Unexpected Banque de France job URL/);
  assert.throws(()=>parseBdfListingPage(listing(2,[item('A',path('BAYONNE'),'BAYONNE'),item('B',path('BAYONNE'),'BAYONNE')])),/repeats/);
  assert.throws(()=>parseBdfListingPage({total:1,jobPostings:[{title:'A',externalPath:path('BAYONNE')}]}));
});

test('Banque de France prefilter checks local communes, multi-location labels and excludes other cities',()=>{
  assert.equal(bdfNeedsDetail('BAYONNE'),true);
  assert.equal(bdfNeedsDetail('Bayonne, France'),true);
  assert.equal(bdfNeedsDetail('2 Locations'),true);
  assert.equal(bdfNeedsDetail('2 sites'),true);
  assert.equal(bdfNeedsDetail('Bayonne / Pau'),true);
  assert.equal(bdfNeedsDetail('PARIS'),false);
  assert.equal(bdfNeedsDetail('LIMOGES'),false);
  assert.equal(bdfNeedsDetail('AUTORITE CONTROLE PRUDENTIEL ET DE RESOLUTION'),false);
  assert.equal(bdfDetailUrl(path('BAYONNE')),`https://bdf.wd103.myworkdayjobs.com/wday/cxs/bdf/recrutement-banque-de-france${path('BAYONNE')}`);
  assert.throws(()=>bdfDetailUrl('/refreshFacet/x'),/Unexpected Banque de France job URL/);
});

test('Banque de France detail keeps only unambiguous Iparralde workplaces and never invents a deadline',()=>{
  const base={title:'Agent administratif (H/F)',externalPath:path('BAYONNE'),location:'BAYONNE',requisitionId:'JR100001'};
  const call=parseBdfDetail(detail('Agent administratif (H/F)','BAYONNE'),base,now);
  assert.ok(call);
  assert.equal(call.organization,'Banque de France');assert.equal(call.location,'Bayonne');assert.equal(call.province,'Lapurdi');
  assert.equal(call.deadline,null);assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.sourceId,'banque-de-france');assert.equal(call.sourceUrl,`${BDF_SITE}${path('BAYONNE')}`);
  assert.match(call.description,/Mission publiée par la Banque de France/);
  assert.equal(parseBdfDetail(detail('Agent administratif (H/F)','BAYONNE'),base,now)?.id,call.id);
  assert.equal(parseBdfDetail(detail('Agent administratif (H/F)','BAYONNE',['BAYONNE']),base,now)?.location,'Bayonne');
  assert.equal(parseBdfDetail(detail('Agent administratif (H/F)','LIMOGES'),base,now),null);
  assert.equal(parseBdfDetail(detail('Agent administratif (H/F)','BAYONNE',['PAU']),base,now),null);
  assert.equal(parseBdfDetail(detail('Agent administratif (H/F)','BAYONNE',['BIARRITZ']),base,now),null);
  assert.throws(()=>parseBdfDetail(detail('Autre titre','BAYONNE'),base,now),/title mismatch/);
  assert.throws(()=>parseBdfDetail({jobPostingInfo:{...detail('Agent administratif (H/F)','BAYONNE').jobPostingInfo,externalUrl:'https://example.org/job/BAYONNE/x'}},base,now),/Unexpected Banque de France job URL/);
});

test('Banque de France scraper paginates the official listing and fetches only candidate details',async()=>{
  const first=listing(3,[item('Agent administratif (H/F)',path('BAYONNE'),'BAYONNE'),item('Chargé de mission',path('PARIS','mission_JR100002'),'PARIS','JR100002')]);
  const second=listing(0,[item('Contrôleur',path('LIMOGES','controleur_JR100003'),'LIMOGES','JR100003')]);
  const posts:unknown[]=[];const detailUrls:string[]=[];
  const client={
    postJson:async(url:string,value:unknown)=>{assert.equal(url,BDF_LISTING);posts.push(value);return posts.length===1?first:second;},
    json:async(url:string)=>{detailUrls.push(url);return detail('Agent administratif (H/F)','BAYONNE');},
  };
  const calls=await scrapeBanqueDeFrance(client,now,()=>{assert.fail('unexpected warning');});
  assert.equal(calls.length,1);assert.equal(calls[0].location,'Bayonne');
  assert.deepEqual(posts.map(value=>(value as {offset:number}).offset),[0,20]);
  assert.deepEqual(detailUrls,[`https://bdf.wd103.myworkdayjobs.com/wday/cxs/bdf/recrutement-banque-de-france${path('BAYONNE')}`]);
  assert.equal((await scrapeBanqueDeFrance({postJson:async()=>listing(0,[]),json:async()=>{assert.fail('no detail expected');}},now,()=>{})).length,0);
});
