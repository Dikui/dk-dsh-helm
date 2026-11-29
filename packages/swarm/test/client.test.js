import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { renderer } from './renderer.js';

// Small/spec: session-bound live board. Only the clock, document visibility and
// HTTP boundary are faked; tests enter through the registered Helm conversation view.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
const msg = (seq, overrides={}) => ({seq, author:'scout', channel:'main', text:`note-${seq}.`, ...overrides});
const view = (overrides={}) => ({v:1,title:'Hive',seq:3,plan:null,counts:{members:0,active:0,channels:1,messages:0},members:[],channels:[{name:'main'}],messages:[],...overrides});
const snapshot = (etag='etag-a', fields={}) => ({kind:'snapshot',etag,view:view(fields)});
const delta = (etag,baseEtag,firstSeq,fields) => ({kind:'delta',etag,baseEtag,firstSeq,view:view(fields)});
const ok = value => ({ok:true,value});

function harness(t,{hidden=false, ignoresAbort=false, catalog=null}={}) {
  t.mock.timers.enable({apis:['setTimeout']});
  const ui=renderer(), doc=Object.assign(new EventTarget(),{hidden});
  const defs=[], slots=[], disposers=[], calls=[];
  const headerStore={}, navigation=[], events=new Map();
  let pkg, panel, dictionaries, triggerSource, draft;
  const edits=[], notices=[];
  const composer={state:{getSnapshot:()=>draft},focus(){},notify(...args){notices.push(args);}};
  const scope=id=>({id,bail(self,event,value){edits.push({id:self.id,event,value});return true;}});
  const fetch=(url,opts)=>{
    const {resolve,reject,promise}=Promise.withResolvers();
    if(!ignoresAbort && opts.signal) opts.signal.addEventListener('abort',()=>reject(opts.signal.reason),{once:true});
    calls.push({url,body:opts.body?JSON.parse(opts.body):null,opts,resolve,reject});
    return promise;
  };
  vm.runInNewContext(source,{window:{__ModuleLoader__:{load(v){pkg=v;}}},document:doc,fetch,AbortController,setTimeout,clearTimeout});
  assert.equal(pkg.id,'@local/dk-dsh-swarm');
  const mod=pkg.factory(key=>{
    assert.equal(key,'react');return ui.react;
  });
  // Fake the native editor's scoped CAS events, not the Swarm claim.
  mod.apply({locale:{register(_,values){dictionaries=values;return ()=>{};},bind(){return k=>k;}},effect(fn){disposers.push(fn());},
    on(name,fn){events.set(name,fn);return ()=>events.delete(name);},
    uiConversation:{binding:id=>({activate:view=>navigation.push(['activate',id,view])})},
    sidebarRightTabs:{register(def){defs.push(def);return ()=>defs.pop();}},
    remote:{session:{modelCatalog:async()=>catalog??{ok:false,error:{message:'no catalog'}}}},
    conversation:{input:{for:()=>composer}},sessions:{scope},
    inputTriggers:{registerSource(value){triggerSource=value;return ()=>{triggerSource=null;};}},
    slots:{entriesOfSlot:name=>name==='conversation.session.header'?[{store:headerStore}]:[],
      inject(_,fn){disposers.push(fn());},register(spec,Body){slots.push([spec,Body]);return ()=>slots.pop();}}});
  t.after(()=>{ui.close();disposers.reverse().forEach(fn=>fn?.());assert.equal(defs.length,0);assert.equal(slots.length,0);});
  const tree=()=>ui.render(panel);
  function mount(sessionId='root-A') {
    const [spec,Body]=slots[0];
    panel=Body({...spec.inject(sessionId),t:k=>k});
    tree();
  }
  function mountStatus(sessionId='root-A', subagent=null) {
    const entry=slots.find(([spec])=>spec.name==='conversation.session.header.actions');
    assert.ok(entry,'status is in the session header');
    const [spec,Body]=entry;
    assert.equal(spec.store, headerStore, 'selection shares the resident header store');
    const actions={setView:view=>navigation.push(['select',sessionId,view])};
    panel=Body({sessionId,useSession:select=>select({sessionId,subagent}),t:k=>dictionaries.zh[k],...spec.inject(sessionId,actions)});
    tree();
  }
  function mountLaunch({sessionId='root-A',subagent=null,allowed=true,running=false,...state}={}) {
    const [spec,Body]=slots.find(([spec])=>spec.name==='conversation.input.left');
    draft={phase:'plain',draft:'',draftRev:1,attachmentIds:[],occurrences:[],...state};
    panel=ui.react.createElement(Body,{...spec.inject(sessionId),t:k=>k,useAccess:()=>allowed,
      useSession:select=>select({sessionId,subagent,running}),useInput:select=>select(draft)});
    return tree();
  }
  const text=()=>ui.text(tree());
  const click=name=>{
    const button=ui.scan(tree(),e=>e.type==='button'&&ui.text(e)===name)[0];
    assert.ok(button,`missing ${name} button`); assert.ok(!button.props.disabled);
    return button.props.onClick();
  };
  function visible(show){doc.hidden=!show;doc.dispatchEvent(new Event('visibilitychange'));}
  async function tick(ms){t.mock.timers.tick(ms);await flush();}
  async function respond(body,status=200,index=calls.length-1){
    calls[index].resolve({ok:status>=200&&status<300,status,json:async()=>body});await flush();
  }
  const command=(id,name='swarm',kind='success')=>events.get('command/executed')?.(id,name,{kind});
  return {ui,defs,slots,calls,tree,mount,mountStatus,mountLaunch,navigation,command,text,click,visible,tick,respond,
    edits,notices,restore:(id,token)=>triggerSource.matchClaim({sessionId:id},token),
    enter:(id,line)=>triggerSource.matchEnter({sessionId:id},line),scope,reply:value=>respond(ok(value))};
}

test('opening the session board reads immediately; idle registration never calls the host',async t=>{
  const h=harness(t); assert.equal(h.slots[0][0].name,'conversation.view');assert.equal(h.slots[0][0].id,'helm');
  assert.equal(h.defs.length,0);assert.equal(h.calls.length,0);
  h.mount(); assert.equal(h.calls.length,1);assert.equal(h.calls[0].url,'api/dk-swarm/liveView');
  assert.equal(h.calls[0].opts.method,'POST');assert.equal(h.calls[0].opts.headers['content-type'],'application/json');
  assert.deepEqual(h.calls[0].body,{sessionId:'root-A',cursor:null});assert.match(h.text(),/loading/);assert.doesNotMatch(h.text(),/launchReady/);
  await h.reply(snapshot());assert.match(h.text(),/live.*Hive/);
});

test('all four views render the same live snapshot, filter channels and replay trusted graph edges',async t=>{
  const messages=[msg(2,{author:'lead',text:'first note',targets:['scout']}),msg(5,{channel:'ops',text:'second note',targets:['lead']})];
  const h=harness(t);h.mount();await h.reply(snapshot('v1',{title:'Blue Hive',seq:5,counts:{members:2,active:1,channels:2,messages:2},members:[{name:'scout',role:'worker',status:'paused',unread:1,lastSeq:2}],messages,channels:[{name:'main'},{name:'ops'}],plan:{goal:'Ship it',tasks:[{id:'1',title:'Run test',status:'waiting'}],threads:[]}}));
  assert.match(h.text(),/Blue Hive.*Ship it.*Run test/);
  await h.click('members');assert.match(h.text(),/scout.*paused.*1 unread/);
  await h.click('board');h.ui.scan(h.tree(),e=>e.type==='select')[0].props.onChange({target:{value:'ops'}});
  assert.match(h.text(),/second note/);assert.doesNotMatch(h.text(),/first note/);
  await h.click('graph');const graph=h.ui.scan(h.tree(),e=>typeof e.type==='function'&&e.type.name==='Graph')[0];let replay=h.ui.render(graph);
  assert.equal(h.ui.scan(replay,e=>e.type==='svg').length,1);assert.equal(h.ui.scan(replay,e=>e.type==='li').length,2);
  h.ui.scan(replay,e=>e.type==='input')[0].props.onChange({target:{value:2}});replay=h.ui.render(graph);
  assert.equal(h.ui.scan(replay,e=>e.type==='li').length,1);assert.match(h.ui.text(replay),/lead.*→.*scout/);assert.equal(h.calls.length,1);
});

test('a reopened board shows this run’s task before any plan; finishing restores the historical goal',async t=>{
  const h=harness(t);h.mount();const plan={goal:'Last goal',tasks:[],threads:[]};
  await h.reply(snapshot('a',{currentTask:'First task'}));assert.match(h.text(),/First task/);
  await h.tick(1500);await h.reply(delta('b','a',null,{currentTask:'Reopened task',plan}));
  assert.match(h.text(),/Reopened task/);assert.doesNotMatch(h.text(),/First task|Last goal/);
  await h.tick(1500);await h.reply(delta('c','b',null,{plan,runStatus:'finished'}));assert.match(h.text(),/Last goal/);assert.doesNotMatch(h.text(),/Reopened task/);
});

test('an empty board polls in 3s; a live board checks its cursor in 1.5s without updating React on unchanged',async t=>{
  const h=harness(t);h.mount();await h.reply({kind:'empty'});assert.match(h.text(),/launchReady/);
  await h.tick(2999);assert.equal(h.calls.length,1);await h.tick(1);assert.equal(h.calls[1].body.cursor,null);
  await h.reply(snapshot());const writes=h.ui.writes;await h.tick(1499);assert.equal(h.calls.length,2);
  await h.tick(1);assert.deepEqual(h.calls[2].body.cursor,{etag:'etag-a',since:3});
  await h.reply({kind:'unchanged',etag:'etag-a'});assert.equal(h.ui.writes,writes);
  await h.tick(1500);await h.reply({kind:'empty'});assert.doesNotMatch(h.text(),/Hive/);assert.match(h.text(),/launchReady/);
  await h.tick(3000);assert.equal(h.calls[4].body.cursor,null);
});

test('without a known board a hidden document sends no reads until it becomes visible',async t=>{
  const h=harness(t,{hidden:true});h.mount();await h.tick(180000);assert.equal(h.calls.length,0);
  h.visible(true);assert.equal(h.calls.length,1);await h.reply({kind:'empty'});
  h.visible(false);await h.tick(180000);assert.equal(h.calls.length,1);h.visible(true);assert.equal(h.calls.length,2);
});

test('hidden probes never advance the cursor or publish; a wake during a probe schedules one fresh visible read',async t=>{
  const h=harness(t);h.mount();await h.reply(snapshot());const writes=h.ui.writes;
  h.visible(false);await h.tick(59999);assert.equal(h.calls.length,1);await h.tick(1);assert.equal(h.calls.length,2);
  await h.reply(snapshot('hidden',{title:'Do not display'}));assert.equal(h.ui.writes,writes);
  await h.tick(60000);h.visible(true);h.visible(true);const ignoredClick=h.click('refresh');assert.equal(h.calls.length,3);
  assert.ok(h.calls[2].opts.signal.aborted);await ignoredClick;await flush();assert.equal(h.calls.length,4);assert.equal(h.ui.writes,writes);
  for(const c of h.calls.slice(1))assert.deepEqual(c.body.cursor,{etag:'etag-a',since:3});
  await h.reply(snapshot('visible',{title:'Back online'}));assert.match(h.text(),/Back online/);
});

test('waking during the initial visible read aborts it and retries immediately with the original cursor',async t=>{
  const h=harness(t);h.mount();h.visible(false);h.visible(true);
  assert.ok(h.calls[0].opts.signal.aborted);assert.equal(h.calls.length,1);await flush();
  assert.equal(h.calls.length,2);assert.equal(h.calls[1].body.cursor,null);
  await h.reply(snapshot('replacement'));assert.match(h.text(),/live.*Hive/);
});

test('a denial on a hidden probe revokes the board and waking cannot restore it implicitly',async t=>{
  const h=harness(t);h.mount();await h.reply(snapshot());h.visible(false);await h.tick(60000);
  await h.respond(null,403);h.visible(true);await h.tick(60000);
  assert.equal(h.calls.length,2);assert.match(h.text(),/unavailable/);assert.doesNotMatch(h.text(),/Hive/);
});

test('switching owner aborts the old request and starts with no board or cursor even if old replies arrive late',async t=>{
  const h=harness(t,{ignoresAbort:true});h.mount('A');await h.reply(snapshot('A',{title:'First board'}));
  await h.tick(1500);h.mount('B');assert.ok(h.calls[1].opts.signal.aborted);
  assert.deepEqual(h.calls[2].body,{sessionId:'B',cursor:null});assert.doesNotMatch(h.text(),/First board/);
  await h.reply(snapshot('B',{title:'Second board'}));const writes=h.ui.writes;
  await h.respond(ok(snapshot('A-late',{title:'Stale board'})),200,1);
  assert.equal(h.ui.writes,writes);assert.match(h.text(),/Second board/);
  await h.tick(1500);assert.deepEqual(h.calls[3].body,{sessionId:'B',cursor:{etag:'B',since:3}});
});

test('closing the board cancels its timer and active read; a late reply or visibility event starts no more work',async t=>{
  const h=harness(t,{ignoresAbort:true});h.mount();h.ui.close();assert.ok(h.calls[0].opts.signal.aborted);
  const writes=h.ui.writes;await h.reply(snapshot());h.visible(false);h.visible(true);await h.tick(120000);
  assert.equal(h.calls.length,1);assert.equal(h.ui.writes,writes);
});

test('stalled fetches time out and release the single flight for automatic retry',async t=>{
  const h=harness(t);h.mount();await h.tick(14999);assert.equal(h.calls.length,1);
  await h.tick(1);assert.ok(h.calls[0].opts.signal.aborted);assert.match(h.text(),/retrying.*timed out/);
  await h.tick(3000);assert.equal(h.calls.length,2);await h.reply(snapshot());assert.match(h.text(),/live.*Hive/);
});

test('temporary failures retain the last board, back off to 60s and can be retried manually',async t=>{
  const h=harness(t);h.mount();await h.reply(snapshot());await h.tick(1500);
  for(const delay of [3000,6000,12000,24000,48000,60000,60000]){
    h.calls.at(-1).reject(new Error('offline'));await flush();assert.match(h.text(),/retrying.*offline.*Hive/);
    const n=h.calls.length;await h.tick(delay-1);assert.equal(h.calls.length,n);await h.tick(1);assert.equal(h.calls.length,n+1);
    assert.deepEqual(h.calls.at(-1).body.cursor,{etag:'etag-a',since:3});
  }
  await h.respond(null,503);const n=h.calls.length;const result=h.click('retry');assert.equal(h.calls.length,n+1);
  await h.reply({kind:'unchanged',etag:'etag-a'});await result;assert.match(h.text(),/live.*Hive/);assert.doesNotMatch(h.text(),/retrying/);
  await h.tick(1500);assert.equal(h.calls.length,n+2);
});

test('access denial or a missing route clears the last view and waits for a manual retry from scratch',async t=>{
  for(const status of [400,401,403,404,200])await t.test(`HTTP ${status}`,async t=>{
    const h=harness(t);h.mount();await h.reply(snapshot());await h.tick(1500);
    await h.respond({ok:false,error:{code:'swarm/forbidden',message:'local only'}},status);
    assert.match(h.text(),/unavailable/);assert.doesNotMatch(h.text(),/Hive|retrying|start/);
    await h.tick(180000);assert.equal(h.calls.length,2);const result=h.click('retry');assert.equal(h.calls[2].body.cursor,null);
    await h.reply(snapshot());await result;assert.match(h.text(),/live.*Hive/);
  });
});

test('a malformed view or transport failure is not presented as an empty board',async t=>{
  for(const [name,body] of Object.entries({missingEnvelope:{},invalidEnvelope:{ok:'yes',value:snapshot()},badTag:ok(snapshot('x'.repeat(257))),logicError:{ok:false,error:{message:'offline'}},nullView:ok(snapshot('v',{plan:0})),
    invalidTask:ok(snapshot('v',{currentTask:{}})),longTask:ok(snapshot('v',{currentTask:'🧭'.repeat(151)})),
    invalidRow:ok(snapshot('v',{messages:[null]})),oversizedView:ok(snapshot('v',{title:'x'.repeat(12000)}))}))await t.test(name,async t=>{
    const h=harness(t);h.mount();await h.respond(body);assert.match(h.text(),/retrying/);assert.doesNotMatch(h.text(),/start|live/);
  });
});

test('delta rows replace metadata and keep exactly the bounded suffix; null firstSeq clears the message window',async t=>{
  const h=harness(t),rows=Array.from({length:30},(_,i)=>msg(i+1));
  h.mount();await h.reply(snapshot('a',{seq:31,messages:rows}));await h.click('board');
  await h.tick(1500);assert.deepEqual(h.calls.at(-1).body.cursor,{etag:'a',since:31}); // control seq 31 is not visible
  await h.reply(delta('b','a',3,{seq:34,title:'Updated',messages:[msg(32),msg(34)]}));
  assert.doesNotMatch(h.text(),/note-[12]\./);assert.match(h.text(),/note-3\..*note-30\..*note-32\..*note-34\./);
  assert.equal(h.ui.scan(h.tree(),e=>e.type==='li').length,30);await h.click('overview');assert.match(h.text(),/Updated/);
  await h.tick(1500);assert.deepEqual(h.calls.at(-1).body.cursor,{etag:'b',since:34});
  await h.reply(delta('c','b',null,{seq:34,messages:[]}));await h.click('board');assert.doesNotMatch(h.text(),/note-/);
});

test('a channel that leaves the displayed window falls back to the all-channels list',async t=>{
  const h=harness(t);h.mount();await h.reply(snapshot('a',{messages:[msg(1,{channel:'extra'})]}));await h.click('board');
  const select=()=>h.ui.scan(h.tree(),e=>e.type==='select')[0];select().props.onChange({target:{value:'extra'}});
  await h.tick(1500);await h.reply(delta('b','a',4,{seq:4,messages:[msg(4)]}));
  assert.equal(select().props.value,'');assert.match(h.text(),/note-4\./);
});

test('an unusable delta is never displayed and triggers one immediate full read',async t=>{
  for(const [name,bad] of Object.entries({wrongBase:delta('b','other',1,{}),oldRow:delta('b','a',1,{messages:[msg(2)]}),
    badFloor:delta('b','a',2,{}),nullWithNew:delta('b','a',null,{seq:4,messages:[msg(4)]}),regressedSeq:delta('b','a',1,{seq:2}),
    malformed:delta('b','a',1,{members:[null]}),wrongUnchanged:{kind:'unchanged',etag:'other'}}))await t.test(name,async t=>{
    const h=harness(t);h.mount();await h.reply(snapshot('a',{messages:[msg(1)]}));const writes=h.ui.writes;
    await h.tick(1500);await h.reply(bad);assert.equal(h.calls.length,3);assert.equal(h.calls[2].body.cursor,null);assert.equal(h.ui.writes,writes);
    await h.reply(snapshot('fresh',{title:'Recovered board'}));assert.match(h.text(),/Recovered board/);
  });
});

test('an invalid response to full recovery backs off without reusing the broken cursor',async t=>{
  const h=harness(t);h.mount();await h.reply(snapshot());await h.tick(1500);
  const bad=delta('x','unknown',null,{});await h.reply(bad);await h.reply(bad);
  assert.equal(h.calls.length,3);assert.match(h.text(),/retrying.*Hive/);
  await h.tick(3000);assert.equal(h.calls[3].body.cursor,null);
});

// Small/spec: the model picker belongs to the host; Helm contributes no switch.
test('Helm leaves the model menu alone and keeps its own conversation view',t=>{
  const h=harness(t);
  assert.equal(h.slots.some(([spec])=>spec.name==='conversation.input.model.options'),false);
  assert.ok(h.slots.some(([spec])=>spec.name==='conversation.view'&&spec.id==='helm'));
});

// Small/spec: the header reads only the owner's status; navigation selects the existing Helm view.
test('an authorized running root displays a localized button that opens its existing Helm tab',async t=>{
  const h=harness(t);h.mountStatus('A');assert.equal(h.text(),'');
  const call=h.calls[0];assert.equal(call.url,'api/dk-swarm/status');assert.equal(call.opts.method,'POST');
  assert.equal(call.opts.headers['content-type'],'application/json');assert.deepEqual(call.body,{sessionId:'A'});
  await h.reply({running:true});await h.click('Swarm 运行中');
  assert.deepEqual(h.navigation,[['activate','A','helm'],['select','A','helm']]);assert.equal(h.calls.length,1);
});

test('a child sends no status requests; an idle root discovers start, then finish leaves the history tab readable',async t=>{
  const h=harness(t);h.mountStatus('child',{address:{}});await h.tick(60000);
  assert.equal(h.text(),'');assert.equal(h.calls.length,0);
  h.mountStatus('A');await h.reply({running:false});assert.equal(h.text(),'');
  await h.tick(10000);assert.equal(h.calls.length,2);await h.reply({running:true});assert.match(h.text(),/Swarm 运行中/);
  await h.tick(3000);await h.reply({running:false,hasBoard:true});await h.click('Swarm 历史');
  assert.deepEqual(h.navigation,[['activate','A','helm'],['select','A','helm']]);
  assert.ok(h.calls.every(call=>call.url==='api/dk-swarm/status'));
  h.mount('A');await h.reply(snapshot('finished',{title:'Finished board'}));assert.match(h.text(),/Finished board/);
});

test('the status reader sleeps in the background and coalesces wakes and renders into a single read',async t=>{
  const h=harness(t,{hidden:true});h.mountStatus('A');await h.tick(60000);assert.equal(h.calls.length,0);
  h.visible(true);h.visible(true);h.mountStatus('A');await h.tick(1000);assert.equal(h.calls.length,1);
  await h.tick(12000);assert.equal(h.calls.length,1);await h.reply({running:true});assert.match(h.text(),/Swarm 运行中/);
  h.visible(true);await h.tick(1000);assert.equal(h.calls.length,1,'duplicate visible events do not bypass the cadence');
  h.visible(false);await h.tick(60000);assert.equal(h.calls.length,1);assert.equal(h.text(),'');
  h.visible(true);assert.equal(h.calls.length,2);h.visible(false);h.visible(true);await flush();
  assert.ok(h.calls[1].opts.signal.aborted);await h.tick(250);assert.equal(h.calls.length,3,'wake after cancellation gets a fresh status');
});

test('owner changes and unmount retire pending status reads even if cancellation is ignored',async t=>{
  const h=harness(t,{ignoresAbort:true});h.mountStatus('A');await h.reply({running:true});await h.tick(3000);
  h.mountStatus('B');assert.equal(h.text(),'');assert.ok(h.calls[1].opts.signal.aborted);
  assert.deepEqual(h.calls[2].body,{sessionId:'B'});await h.respond(ok({running:true}),200,1);assert.equal(h.text(),'');
  const writes=h.ui.writes;h.ui.close();assert.ok(h.calls[2].opts.signal.aborted);
  await h.reply({running:true});h.visible(false);h.visible(true);await h.tick(60000);
  assert.equal(h.ui.writes,writes);assert.equal(h.calls.length,3);
});

test('an owner denial clears the badge without polling or waking again',async t=>{
  const h=harness(t);h.mountStatus('A');await h.reply({running:true});await h.tick(3000);
  await h.respond({ok:false,error:{code:'swarm/forbidden'}},403);assert.equal(h.text(),'');
  h.visible(false);h.visible(true);await h.tick(180000);assert.equal(h.calls.length,2);
});

test('only this root’s successful local Swarm commands expedite status; a burst during a read schedules one follow-up',async t=>{
  const h=harness(t);h.mountStatus('A');await h.reply({running:false});
  h.command('B');h.command('A','other');h.command('A','swarm','error');await h.tick(1000);assert.equal(h.calls.length,1);
  h.command('A');h.command('A');await h.tick(500);assert.equal(h.calls.length,2);
  h.command('A');h.command('A');await h.tick(1000);assert.equal(h.calls.length,2);
  await h.reply({running:true});await h.tick(500);assert.match(h.text(),/Swarm 运行中/);assert.equal(h.calls.length,3);
  await h.reply({running:false});assert.equal(h.text(),'');h.ui.close();h.command('A');await h.tick(60000);assert.equal(h.calls.length,3);
});

test('a hung or malformed poll does not erase the last known history entry',async t=>{
  const h=harness(t);h.mountStatus('A');await h.reply({running:false,hasBoard:true});await h.tick(10000);
  await h.tick(15000);assert.ok(h.calls[1].opts.signal.aborted);assert.match(h.text(),/Swarm 历史/);
  await h.tick(10000);assert.equal(h.calls.length,3);await h.reply({running:'true'});assert.match(h.text(),/Swarm 历史/);
});

// Small/spec: approved next-message launch and run management, through native slots.
test('arming Swarm edits only the chosen composer and never dispatches before Send',async t=>{
  const h=harness(t);
  assert.equal(h.mountLaunch({subagent:{}}),null);
  assert.equal(h.mountLaunch({allowed:false}),null);
  assert.equal(h.mountLaunch({phase:'claimed',claim:{name:'goal'}}).props.disabled,true);
  assert.equal(h.mountLaunch({attachmentIds:['one']}).props.disabled,true);
  const button=h.mountLaunch({sessionId:'A',draft:'  finish the audit',draftRev:7});
  assert.equal(button.props['aria-pressed'],false);
  button.props.onClick();
  assert.equal(h.calls.length,0);
  const [{id,event,value:{claim,span}}]=h.edits;
  assert.equal(id,'A');assert.equal(event,'slash/input-begin-command');
  assert.deepEqual({...span},{start:0,end:0,draftRev:7});
  const armed=h.mountLaunch({sessionId:'A',phase:'claimed',claim,draftRev:8});
  assert.equal(armed.props['aria-pressed'],true);
  armed.props.onClick();
  assert.equal(h.edits[1].event,'slash/input-consume-token');
  assert.deepEqual({...h.edits[1].value.guard.span},{start:0,end:1,draftRev:8});
  assert.equal(h.calls.length,0);
});

test('restored Swarm drafts submit literal task prose only to the current session',async t=>{
  const h=harness(t);
  const pick=h.mountLaunch({sessionId:'old'});pick.props.onClick();
  const token=h.edits[0].value.claim.token.trimEnd();
  h.mountLaunch({sessionId:'new'});
  const restored=await h.restore('new',token);
  const submit=restored.submit('finish this report\nstatus notes',h.scope('new'));
  assert.equal(h.calls[0].url,'api/dk-swarm/launch');
  assert.deepEqual(h.calls[0].body,{sessionId:'new',task:'finish this report\nstatus notes'});
  await h.reply({queued:true});
  assert.equal((await submit).kind,'success');
  assert.equal(await h.enter('new','ordinary follow-up'),undefined);
  assert.equal(await h.enter('new','/swarm status'),undefined);
});

test('typing the internal draft marker neither arms Swarm nor dispatches a task',async t=>{
  const h=harness(t);
  assert.equal(h.mountLaunch({draft:'/swarm-run finish the audit'}).props['aria-pressed'],false);
  await assert.rejects(h.enter('A','/swarm-run finish the audit'),/launchUseButton/);
  assert.equal(h.calls.length,0);
});

test('blank or structured tasks never dispatch; Host refusal settles as a draft-preserving error',async t=>{
  const h=harness(t);
  const claim=await h.restore('A','/swarm-run');
  for(const state of [{attachmentIds:['file']},{occurrences:[{}]}]) {
    h.mountLaunch({sessionId:'A',...state});
    assert.equal((await claim.submit('task',h.scope('A'))).text,'launchTextOnly');
  }
  h.mountLaunch({sessionId:'A'});
  assert.equal((await claim.submit('   ',h.scope('A'))).text,'launchEmpty');
  assert.equal(h.calls.length,0);
  const submit=claim.submit('task',h.scope('A'));
  await h.respond({ok:false,error:{code:'BUSY',message:'root is busy'}},409);
  assert.deepEqual({...await submit},{kind:'error',text:'root is busy'});
});

test('a lost launch response keeps the draft and never automatically resends the task',async t=>{
  const h=harness(t);
  h.mountLaunch({sessionId:'A'});
  const claim=await h.restore('A','/swarm-run');
  const submit=claim.submit('task',h.scope('A'));
  h.calls[0].reject(Error('connection lost'));
  assert.equal((await submit).kind,'error');
  await h.tick(60000);
  assert.equal(h.calls.length,1);
});

test('finish confirms the selected run, reports partial failure, and keeps the completed board',async t=>{
  const h=harness(t);h.mount('A');
  const current={runStatus:'running',runNumber:3,currentTask:'Audit'};
  await h.reply(snapshot('queued',{...current,queued:true}));
  assert.match(h.text(),/queued/);assert.doesNotMatch(h.text(),/followUp/);
  await h.click('finish');await h.click('cancel');assert.equal(h.calls.length,1);
  await h.click('finish');
  const dialog=h.ui.scan(h.tree(),el=>el.type==='dialog')[0];
  assert.ok(dialog.props['aria-labelledby']);
  assert.equal(h.ui.scan(dialog,el=>el.type==='button')[0].props.autoFocus,true);
  const confirmFinish=()=>h.ui.scan(h.tree(),el=>el.type==='dialog')[0].children
    .flatMap(el=>h.ui.scan(el,node=>node.type==='button'&&h.ui.text(node)==='finish'))[0].props.onClick();
  const pending=confirmFinish();
  assert.equal(h.calls[1].url,'api/dk-swarm/finish');
  assert.deepEqual(h.calls[1].body,{sessionId:'A',runNumber:3});
  assert.match(h.text(),/finishing/);
  await h.respond(ok({failedCount:1,failed:['worker still active']}),200,1);await pending;
  assert.match(h.text(),/finishPartial.*worker still active/);
  await h.reply(snapshot('running',current));assert.match(h.text(),/followUp/);
  await h.click('finish');const retry=confirmFinish();
  const finishIndex=h.calls.length-1;
  await h.respond(ok({failedCount:0,failed:[]}),200,finishIndex);await retry;
  await h.reply(snapshot('finished',{runStatus:'finished',runNumber:3,title:'Audited board'}));
  assert.match(h.text(),/Audited board.*finished/);
  assert.equal(h.ui.scan(h.tree(),el=>el.type==='button'&&h.ui.text(el)==='finish').length,0);
});

test('model candidates save the catalog model id, not its display name',async t=>{
  const catalog={ok:true,value:{groups:[{id:'deepseek',name:'DeepSeek',models:[
    {id:'deepseek-v4.1-flash',name:'DeepSeek V4.1 Flash'},
  ]}]}};
  const h=harness(t,{catalog});
  h.mount();await h.reply(snapshot());
  await h.click('options');
  const page=h.ui.scan(h.tree(),e=>typeof e.type==='function'&&e.type.name==='ModelOptionsPage')[0];
  assert.ok(page,'the candidates page is mounted');
  h.ui.render(page);await flush();
  assert.equal(h.calls[1].url,'api/dk-swarm/model-options');
  await h.reply({options:[]});await flush();
  const pageText=()=>h.ui.text(h.ui.render(page));
  assert.match(pageText(),/DeepSeek V4\.1 Flash/);
  const box=h.ui.scan(h.ui.render(page),e=>e.type==='input'&&e.props.type==='checkbox')[0];
  assert.ok(box,'catalog row checkbox exists');
  box.props.onChange();
  assert.doesNotMatch(pageText(),/unavailableSaved/);
  const save=h.ui.scan(h.ui.render(page),e=>e.type==='button'&&h.ui.text(e)==='save')[0];
  assert.ok(save);assert.equal(save.props.disabled,false);
  save.props.onClick();
  const call=h.calls[h.calls.length-1];
  assert.equal(call.url,'api/dk-swarm/model-options');
  assert.equal(call.opts.method,'POST');
  assert.deepEqual(call.body,{options:[{provider:'deepseek',model:'deepseek-v4.1-flash'}]});
  await h.reply({options:[{provider:'deepseek',model:'deepseek-v4.1-flash'}]});await flush();
  assert.doesNotMatch(pageText(),/unavailableSaved/);
});
