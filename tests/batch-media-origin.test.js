import test from "node:test";
import assert from "node:assert/strict";
import "../lib/batch-media.js";
const {classifyOrigin}=globalThis.FlowZeroBatchMedia;

test("native Reuse prompt identifies generated media even with an image filename",()=>{
  assert.equal(classifyOrigin({reuse:true,filename:"image.png"}).origin,"generated");
});
test("recognized upload hotbar requires mounted Favorite and More controls",()=>{
  assert.equal(classifyOrigin({hotbar:true,favorite:true,more:true}).origin,"uploaded");
  for(const input of [{},{hotbar:true},{hotbar:true,favorite:true},{favorite:true,more:true}])
    assert.equal(classifyOrigin(input).origin,"unknown");
});
test("filename, generic user-image alt and direct download do not establish origin",()=>{
  assert.equal(classifyOrigin({filename:"uploaded.png",alt:"Ô hiển thị hình ảnh của người dùng",nativeQuality:"original"}).origin,"unknown");
});

test("uploaded images always request original while generated media keeps selected quality",()=>{
  const {downloadQuality}=globalThis.FlowZeroBatchMedia;
  for(const quality of ["1k","2k"]){
    assert.equal(downloadQuality({kind:"image",origin:"uploaded"},quality),"original");
    assert.equal(downloadQuality({kind:"image",origin:"generated"},quality),quality);
    assert.equal(downloadQuality({kind:"image",origin:"unknown"},quality),quality);
  }
  assert.equal(downloadQuality({kind:"image",origin:"generated"},"4k"),"2k");
  assert.equal(downloadQuality({kind:"video",origin:"uploaded"},"2k"),"720p");
});

test("video identity survives poster sizing and playback URL variants on Flow",()=>{
  const {sourceIdentity}=globalThis.FlowZeroBatchMedia;
  const source="https://flow.google.com/asb/ANqvLOVideoIdentity";
  assert.equal(sourceIdentity(source),sourceIdentity(source+"=s512-rw"));
  assert.equal(sourceIdentity(source),sourceIdentity(source+"=mm,37,22"));
  assert.notEqual(sourceIdentity(source),sourceIdentity(source+"Other"));
});

test("quick download choices separate image quality, uploaded original and video",()=>{
  const {quickDownloadOptions}=globalThis.FlowZeroBatchMedia;
  assert.deepEqual(quickDownloadOptions({kind:"image",origin:"generated"}),["1k","2k"]);
  assert.deepEqual(quickDownloadOptions({kind:"image",origin:"generated"},true),["1k","2k"]);
  assert.deepEqual(quickDownloadOptions({kind:"image",origin:"uploaded"},true),["original"]);
  assert.deepEqual(quickDownloadOptions({kind:"video",origin:"generated"},true),["720p"]);
  assert.deepEqual(quickDownloadOptions({kind:"video",origin:"uploaded"}),["720p"]);
});
