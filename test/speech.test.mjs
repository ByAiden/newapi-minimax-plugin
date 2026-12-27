import test from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../plugin.js';
const body = {model:'speech-01-hd', text:'汉𠀀，Ω 1😀\n', voice_setting:{voice_id:'voice'}};
const input = (extra={}) => ({body:{kind:'json',value:{...body,...extra}}});
const base = {publicTaskId:'local',baseUrl:'https://api.example',upstream:{kind:'vendor'}};
test('native speech has independent billing identities for all eight official names',()=>{
  for(const series of ['01','02','2.6','2.8']) for(const speed of ['hd','turbo']) {
    const model=`speech-${series}-${speed}`;
    assert.ok(p.SPEECH_MODELS.includes(model));
    assert.ok(p.meta.routes.find(r=>r.path==='/v1/t2a_v2').models.includes(model+'-native'));
    assert.ok(p.meta.usageProfiles.some(r=>r.models.includes(model+'-native') && r.schema.characters));
  }
});
test('native sync reserves Han twice and other code points once, settles actual hex response',()=>{
  const ctx={...base,...p.native.speech(input())};
  assert.equal(ctx.model,body.model+'-native');
  assert.deepEqual(p.extractUsage(ctx),{characters:10});
  const req=p.buildSubmitRequest(ctx);
  assert.equal(req.url,base.baseUrl+'/v1/t2a_v2');
  assert.deepEqual(req.body,{...body,stream:false,output_format:'hex'});
  const reply={data:{audio:'aabb',status:2,subtitle_file:'https://hidden.example'},extra_info:{usage_characters:8,trace_id:'hidden'},trace_id:'hidden'};
  const result=p.parseSubmitResponse(ctx,{body:reply});
  assert.equal(result.immediate.status,'SUCCESS');
  assert.deepEqual(p.extractUsageOnComplete(ctx,result.immediate,result.taskData),{characters:8});
  const out=p.native.speechResult({},{data:result.taskData});
  assert.equal(out.data.audio,'aabb');
  assert.equal(out.extra_info.usage_characters,8);
  assert.doesNotMatch(JSON.stringify(out),/hidden/);
});
test('sync rejects unsafe inputs before reservation and invalid upstream audio before settlement',()=>{
  for(const x of [{model:'other'},{text:[]},{text:' '},{text:'x'.repeat(10000)},{voice_setting:null},{stream:true},{output_format:'url'},{subtitle_enable:true},{callback_url:'x'},{text_file_id:5},{file_id:2}])
    assert.throws(()=>p.native.speech(input(x)));
  const ctx={...base,...p.native.speech(input())};
  assert.throws(()=>p.extractUsage({...ctx,config:{upstreamType:'openai'}}));
  assert.throws(()=>p.buildSubmitRequest({...ctx,model:'music-3.0'}));
  for(const r of [{data:{audio:'abc'}},{data:{audio:'https://hidden.example'}},{data:{audio:'aa'},base_resp:{status_code:5,status_msg:'hidden'}}])
    assert.throws(()=>p.parseSubmitResponse(ctx,{body:r}),/speech/);
});
const long='9123456789012345678', file='9123456789012345679';
const asyncCtx=()=>({...base,...p.native.longSpeech(input())});
test('async submit retains usage privately through polling, including int64 strings',()=>{
  const ctx=asyncCtx();
  assert.equal(p.extractUsage(ctx).characters,10);
  assert.deepEqual(p.buildSubmitRequest(ctx).body,body);
  const parsed=p.parseSubmitResponse(ctx,{body:{task_id:long,file_id:file,task_token:'hidden',usage_characters:7}});
  assert.equal(parsed.taskId,long);
  const pub=p.native.speechCreated({},{task_id:'local',data:parsed.taskData});
  assert.equal(pub.task_id,'local'); assert.equal(pub.usage_characters,7);
  assert.doesNotMatch(JSON.stringify(pub),/912345|hidden/);
  const poll={...base,action:ctx.action,taskId:long,state:parsed.state};
  assert.equal(p.buildQueryRequest(poll).url,base.baseUrl+'/v1/query/t2a_async_query_v2?task_id='+long);
  for(const [status,want] of Object.entries({Processing:'IN_PROGRESS',Expired:'FAILURE',Failed:'FAILURE',Odd:'UNKNOWN'}))
    assert.equal(p.parseTaskResult(poll,{status}).status,want);
  const data={task_id:long,file_id:file,status:'Success'};
  const done=p.parseTaskResult(poll,data);
  assert.equal(done.status,'SUCCESS');
  assert.equal(p.extractUsageOnComplete(poll,{plugin_state:done.state},data).characters,7);
  assert.equal(p.extractUsageOnComplete(poll,done,{...data,usage_characters:6}).characters,6);
  assert.throws(()=>p.parseSubmitResponse(ctx,{body:{task_id:Number(long)}}));
  assert.throws(()=>p.parseTaskResult(poll,{...data,file_id:Number(file)}));
  for(const x of [{callback_url:'x'},{text_file_id:123},{voice_setting:undefined},{text:'汉'.repeat(50001)}]) assert.throws(()=>p.native.longSpeech(input(x)));
  assert.ok(p.native.longSpeech(input({text:'汉'.repeat(50000)})));
});
test('only successful speech tasks expose a gateway archive, never vendor identifiers or links',()=>{
  const data={status:'Success',task_id:long,file_id:file,download_url:'https://hidden.example',base_resp:{status_msg:'hidden'}};
  const view={action:'t2a_async_v2',task_id:'local',status:'SUCCESS',data};
  const ctx={artifacts:{archive:{url:'https://gateway.example/local'}}};
  assert.deepEqual(p.listArtifacts(view),[{key:'archive',type:'file',mimeType:'application/zip'}]);
  const pub=p.native.speechStatus(ctx,view);
  assert.equal(pub.file_id,'local'); assert.equal(pub.status,'Success');
  const out=p.native.legacyFile(ctx,view);
  assert.equal(out.file.download_url,ctx.artifacts.archive.url);
  assert.equal(out.file.filename,'local.zip');
  assert.doesNotMatch(JSON.stringify([pub,out]),/hidden|912345/);
  assert.throws(()=>p.native.legacyFile(ctx,{...view,status:'IN_PROGRESS'}));
  assert.throws(()=>p.native.legacyFile(ctx,{...view,data:{}}));
  assert.throws(()=>p.buildContentRequest({...base,artifactKey:'archive',data,requestBody:{file_id:file}}));
  const outer={...base,upstream:{kind:'new_api'},upstreamTaskId:'middle',artifactKey:'archive',state:{file:'middle'}};
  assert.equal(p.buildContentRequest(outer).url,base.baseUrl+'/v1/tasks/middle/artifacts/archive/content');
  assert.equal(p.buildSubmitRequest({...asyncCtx(),...outer}).url,base.baseUrl+'/'+p.PLUGIN_KEY+'/v1/t2a_async_v2');
  let url;
  globalThis.utils={fetch(req){url=req.url;return {status:200,body:{file:{download_url:'https://cdn.example/out.zip'}}}}};
  try {
    const req=p.buildContentRequest({...base,artifactKey:'archive',state:{file},clientRequest:{file_id:'99'}});
    assert.equal(url,base.baseUrl+'/v1/files/retrieve?file_id='+file);
    assert.deepEqual(req,{url:'https://cdn.example/out.zip',method:'GET',credentialless:true});
  } finally { delete globalThis.utils; }
});
test('host pre-decode model gate accepts official speech names on both submit routes',()=>{
  for(const path of ['/v1/t2a_v2','/v1/t2a_async_v2']) {
    const r=p.meta.routes.find(r=>r.path===path);
    assert.ok(!r.models || p.SPEECH_MODELS.every(m=>r.models.includes(m)));
  }
});
test('poll refuses mismatched tasks and file substitution, permits safe numeric identifiers',()=>{
  const ctx=asyncCtx();
  const parsed=p.parseSubmitResponse(ctx,{body:{task_id:123,file_id:456,usage_characters:4}});
  assert.equal(parsed.taskId,'123');
  const q={taskId:parsed.taskId,state:parsed.state,action:ctx.action};
  assert.throws(()=>p.parseTaskResult(q,{task_id:124,file_id:456,status:'Success'}));
  assert.throws(()=>p.parseTaskResult(q,{task_id:123,file_id:457,status:'Success'}));
  assert.equal(p.parseTaskResult(q,{task_id:123,file_id:456,status:'Success'}).state.file,'456');
  assert.throws(()=>p.parseTaskResult({...q,taskId:'middle',upstream:{kind:'new_api'}},{task_id:'middle',file_id:'other',status:'Success'}));
  assert.equal(p.extractUsageOnComplete(q,{status:'SUCCESS'},undefined),null);
});
test('release metadata omits personal profile links and native prices cannot route to OpenAI speech',()=>{
  assert.equal(p.meta.author.url,undefined);
  assert.throws(()=>p.convertRequest({path:'/v1/audio/speech'},{model:'speech-01-hd-native',body:{model:'speech-01-hd-native',input:'hello'}}),/native/);
});
test('retry temporary business failures and prevent video queries from echoing speech details',()=>{
  const q={action:'t2a_async_v2',taskId:'123'};
  assert.throws(()=>p.parseTaskResult(q,{base_resp:{status_code:1002,status_msg:'hidden'}}),/retry/);
  const v={task_id:'local',status:'SUCCESS',data:{file_id:file,status:'Success',base_resp:{status_msg:'hidden'}}};
  assert.throws(()=>p.native.legacyTaskStatus({artifacts:{archive:{}}},v),/artifact_not_found/);
  assert.throws(()=>p.parseSubmitResponse(asyncCtx(),{body:{task_id:'123',file_id:'456',base_resp:{status_code:1004}}}),/speech/);
  assert.equal(p.extractUsageOnComplete(q,{status:'SUCCESS'},{}),null);
});