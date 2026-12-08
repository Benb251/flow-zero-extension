import test from "node:test";
import assert from "node:assert/strict";
import "../lib/bot-status.js";
const {derive}=globalThis.FlowZeroBotStatus;

test("batch work outranks a transient single-file success message",()=>{
  const model=derive({queueId:"q",running:true,items:[{status:"completed"},{status:"writing"}]},{text:"Đã xử lý thành công",type:"success"});
  assert.equal(model.mood,"writing");assert.equal(model.done,1);assert.equal(model.total,2);assert.equal(model.percent,50);
});
test("paused and uncertain files remain actionable bot states",()=>{
  const paused=derive({queueId:"q",paused:true,items:[{status:"queued"}]});
  assert.equal(paused.mood,"paused");
  const failed=derive({queueId:"q",items:[{status:"needs_review",error:"Check folder"}]});
  assert.equal(failed.mood,"review");assert.equal(failed.phase,"needs_review");assert.equal(failed.detail,"Check folder");
});
test("single-file progress, failure and completion have distinct mascot moods",()=>{
  assert.equal(derive({}, {text:"Đang xử lý",busy:true,percent:42}).mood,"working");
  assert.equal(derive({}, {text:"Lỗi",type:"error"}).mood,"review");
  assert.equal(derive({}, {text:"Xong",type:"success"}).mood,"done");
  assert.equal(derive({folderNotice:"Đã lưu đủ 3 file."}).mood,"done");
  assert.equal(derive({}).active,false);
});
