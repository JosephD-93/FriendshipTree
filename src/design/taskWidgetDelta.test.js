import test from "node:test";
import assert from "node:assert/strict";
import {taskDelta,applyTaskDelta} from "./taskWidgetDelta.js";
const a={id:"a",text:"Old task",done:false}, b={id:"b",text:"Widget task",done:false}, c={id:"c",text:"New app task",done:false};
test("unchanged local snapshot does not erase widget additions or completion",()=>{
 const delta=taskDelta([a],[a]);
 assert.deepEqual(applyTaskDelta([{...a,done:true},b],delta),[{...a,done:true},b]);
});
test("local changes during a native read preserve unrelated widget changes",()=>{
 const pending=taskDelta([a],[a,c]);
 assert.deepEqual(applyTaskDelta([{...a,done:true},b],pending),[{...a,done:true},b,c]);
});
test("explicit local edits and removals are identified by stable IDs",()=>{
 const delta=taskDelta([a,b],[{...a,done:true},c]);
 assert.deepEqual(delta,{upserts:[{...a,done:true},c],removals:["b"]});
 assert.deepEqual(applyTaskDelta([a,b],delta),[{...a,done:true},c]);
});

import {readFileSync} from "node:fs";
test("Android task widget uses one scrollable collection instead of height-based pages",()=>{
 const read=path=>readFileSync(new URL("../../android/app/src/main/"+path,import.meta.url),"utf8");
 const java="java/io/github/josephd93/friendshiptree/";
 const provider=read(java+"TaskWidgetProvider.java"),factory=read(java+"TaskWidgetRowsService.java"),layout=read("res/layout/task_widget.xml"),manifest=read("AndroidManifest.xml");
 assert.match(layout,/<ListView android:id="@\+id\/task_widget_rows"/);
 assert.doesNotMatch(layout,/task_widget_more/);
 assert.match(provider,/setRemoteAdapter\(R.id.task_widget_rows,adapter\)/);
 assert.match(provider,/setPendingIntentTemplate\(R.id.task_widget_rows,rowAction\(c,id\)\)/);
 assert.match(provider,/notifyAppWidgetViewDataChanged\(id,R.id.task_widget_rows\)/);
 assert.doesNotMatch(provider,/OPTION_APPWIDGET_MIN_HEIGHT|page\*capacity|ft.task.PAGE/);
 assert.match(factory,/getCount\(\)\{return failed\?1:rows.size\(\);\}/);
 assert.match(factory,/setOnClickFillInIntent\(R.id.task_widget_check,new Intent\(\).putExtra\("taskId",task.optString\("id"\)\)\)/);
 assert.match(factory,/section==0\|\|section==5\?order.reversed\(\):order/);
 assert.match(factory,/!TaskWidgetStore.isLocationActivity\(task\)/);
 assert.match(manifest,/TaskWidgetRowsService" android:exported="false" android:permission="android.permission.BIND_REMOTEVIEWS"/);
});

test("category header is a full tap target and switches without replacing the collection adapter",()=>{const read=path=>readFileSync(new URL("../../android/app/src/main/"+path,import.meta.url),"utf8");const base="java/io/github/josephd93/friendshiptree/";const provider=read(base+"TaskWidgetProvider.java"),factory=read(base+"TaskWidgetRowsService.java"),layout=read("res/layout/task_widget.xml");assert.match(layout,/task_widget_header/);assert.match(provider,/setOnClickPendingIntent\(R.id.task_widget_header,cycle\)/);assert.match(provider,/partiallyUpdateAppWidget\(id,header\)/);assert.match(provider,/setData\(Uri.parse\("ft-task:\/\/rows\/"\+id\)\)/);assert.match(factory,/TaskWidgetProvider.section\(context,widgetId\)/);});
