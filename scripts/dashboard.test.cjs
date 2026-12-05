const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const script=fs.readFileSync('record.js','utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function ui(out, now='2026-12-05T11:25:00Z'){
  const window={};
  const nodes={'#rec-refresh':{},'#rec-status':{},'#rec-body':{innerHTML:''}};
  const owner={querySelector:s=>nodes[s]};
  class FixedDate extends Date{static now(){return Date.parse(now)}}
  const e={window,Date:FixedDate,setTimeout,clearTimeout,AbortController,
    fetch:async(url,opts)=>{assert.match(url,/^data\.json\?t=/);assert.equal(opts.cache,'no-store');if(out instanceof Error)throw out;return {ok:true,json:async()=>out};}};
  vm.runInNewContext(script,e);
  window.zzzRecordMount(owner);
  return {nodes,fail(){out=new Error('offline');}};
}
const f={at:'2026-12-05T12:35:11+08:00', sectionAt:{note:'2026-12-05T12:35:11+08:00'},
  note:{memberLeftSec:3600,refreshSec:{weekly:3600}},stats:{assault:{hardScore:30274}},agents:[],hadal:[],
  assaultPeriods:[{current:true,start:'2026-12-02 04:00',end:'2026-12-18 03:59',has:false}]};
test('snapshot renders timestamp, separate timing, active window, no false zero',async()=>{
  const {nodes}=ui(f);await tick(); const body=nodes['#rec-body'].innerHTML;
  assert.match(body,/\u672c\u671f 2026-12-02/);
  assert.match(body,/\u671f\u5225\u672a\u78ba\u8a8d/);
  assert.match(body,/30,274/);
  assert.match(body,/\u6c92\u6709\u53ef\u6838\u5c0d\u7684\u671f\u9593\u6230\u7e3e/);
  assert.match(body,/\u4f30\u8a08\u5df2\u5230\u671f/);
  assert.match(nodes['#rec-status'].textContent,/\u5feb\u7167\u504f\u820a/);
});
test('expired phase is historical; failed refresh preserves existing snapshot',async()=>{
  const {nodes,fail}=ui(f,'2026-12-18T04:00:00+08:00');await tick();
  const body=nodes['#rec-body'].innerHTML;
  assert.match(body,/\u6b77\u53f2 2026-12-02/);assert.doesNotMatch(body,/\u672c\u671f 2026-12-02/);
  fail();nodes['#rec-refresh'].onclick();await tick();
  assert.equal(nodes['#rec-body'].innerHTML,body);assert.match(nodes['#rec-status'].textContent,/\u4fdd\u7559/);
  assert.equal(nodes['#rec-refresh'].disabled,false);
});
test('malformed payload fails without creating synthetic records',async()=>{
  const {nodes}=ui({at:'never'});await tick();
  assert.equal(nodes['#rec-body'].innerHTML,'');assert.match(nodes['#rec-status'].textContent,/\u5931\u6557/);
});
test('partial sync preserves old verified metadata and does not output identity',async()=>{
  const sync=fs.readFileSync('scripts/sync-data.js','utf8');
  const old={uid:'fixture-id',at:'2026-12-05T01:00:00Z',assaultPeriods:f.assaultPeriods,
    sectionAt:{assaultPeriods:'2026-12-05T01:00:00Z'},agents:[{id:101,weapon:{name:'kept'}}]};
  let output;
  const mockRequire=n=>n==='fs'?{readFileSync:()=>JSON.stringify(old),writeFileSync:(p,c)=>output=JSON.parse(c)}:require(n);
  const payload={note:{vitality:{current:50,max:240}},'avatar/basic':{avatar_list:[{id:101}]}};
  await vm.runInNewContext(sync,{
    require:mockRequire,Date,AbortSignal,URL,console:{log(){}},process:{env:{HOYO_LTUID_V2:'fixture',HOYO_LTOKEN_V2:'fixture',ZZZ_UID:'fixture'},exit:()=>assert.fail('sync exited unexpectedly')},
    fetch:async url=>{const k=new URL(url).pathname.split('/api/zzz/')[1];return {ok:true,json:async()=>({retcode:k in payload?0:-1,data:payload[k]})};},
  });
  assert.equal(output?.uid,undefined);assert.equal(output?.sectionAt?.note,output?.at);
  assert.equal(output?.sectionAt?.assaultPeriods,old.sectionAt.assaultPeriods);
  assert.deepEqual(output?.assaultPeriods,old.assaultPeriods);
  assert.equal(output?.agents?.[0].weapon.name,'kept');
});

