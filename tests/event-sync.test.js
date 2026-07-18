import assert from "node:assert/strict";
import test from "node:test";
import { createEventStore } from "../shared/event-store.js";
import { applyRetention, createEventSync, EVENT_RETRY_ALARM } from "../background/event-sync.js";

function storage() { let data = {}; return { async get(){return structuredClone(data);}, async set(next){data={...data,...structuredClone(next)};} }; }
function alarms() { const created=[]; return { created, async create(name, info){created.push({name,...info});}, async clear(){} }; }

test("posts only the canonical payload and marks delivery synced", async () => {
  let currentTime = 1000; const store = createEventStore(storage(), { now:()=>currentTime, createId:()=>"e1" });
  const record = await store.append({ eventType:"craving_logged", site:{normalizedDomain:"x.com"}, reflection:{logNote:"pause"} });
  const requests=[]; const sync=createEventSync({eventStore:store,alarms:alarms(),getWebhookUrl:async()=>"https://example.test/hook",fetchFn:async(...args)=>{requests.push(args);return {ok:true,status:200};},now:()=>currentTime});
  await sync.deliverDue(); const [saved]=await store.list();
  assert.deepEqual(JSON.parse(requests[0][1].body), record.payload);
  assert.equal(saved.delivery.eventStatus,"synced");
});

test("failed delivery keeps identity and schedules the first retry", async () => {
  let currentTime=1000; const store=createEventStore(storage(),{now:()=>currentTime,createId:()=>"e1"}); await store.append({eventType:"craving_logged"}); const alarmApi=alarms();
  const sync=createEventSync({eventStore:store,alarms:alarmApi,getWebhookUrl:async()=>"https://example.test",fetchFn:async()=>{throw new Error("offline");},now:()=>currentTime});
  await sync.deliverDue(); const [saved]=await store.list();
  assert.equal(saved.payload.eventId,"e1"); assert.equal(saved.delivery.attemptCount,1); assert.equal(saved.delivery.nextAttemptAt,301000); assert.equal(alarmApi.created.at(-1).name,EVENT_RETRY_ALARM);
});

test("serializes overlapping delivery passes so an event is posted once", async () => {
  const store=createEventStore(storage(),{now:()=>1000,createId:()=>"e1"});
  await store.append({eventType:"productive_session_logged",session:{mode:"productive"}});
  let releaseFetch;
  const fetchStarted = new Promise((resolve) => { releaseFetch = resolve; });
  let requestCount=0;
  let unblock;
  const blocked = new Promise((resolve) => { unblock = resolve; });
  const sync=createEventSync({eventStore:store,alarms:alarms(),getWebhookUrl:async()=>"https://example.test",fetchFn:async()=>{requestCount += 1; releaseFetch(); await blocked; return {ok:true,status:200};},now:()=>1000});

  const first = sync.deliverDue();
  await fetchStarted;
  const second = sync.deliverDue();
  unblock();
  await Promise.all([first, second]);
  assert.equal(requestCount,1);
});

test("retention discards expired unsynced records and caps synced history", () => {
  const now=40*24*60*60*1000; const unsynced={payload:{timestamp:0},delivery:{eventStatus:"retrying",discardAt:1,lastError:"offline"}};
  const synced=Array.from({length:1002},(_,index)=>({payload:{timestamp:index},delivery:{eventStatus:"synced",syncedAt:now-1000+index}}));
  const kept=applyRetention([unsynced,...synced],now);
  assert.equal(kept.filter((r)=>r.delivery.eventStatus==="synced").length,1000);
  assert.equal(kept.find((r)=>r.delivery.eventStatus==="discarded").delivery.lastError,"offline");
});
