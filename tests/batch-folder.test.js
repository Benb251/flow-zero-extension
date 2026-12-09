import test from "node:test";
import assert from "node:assert/strict";
import { portableFilename, writeUniqueFile } from "../lib/batch-file-writer.js";
import "../lib/batch-media.js";
import { makeBatch, transition, interruptOnRecovery } from "../lib/batch-state.js";
const media = globalThis.FlowZeroBatchMedia;

function folder(files = new Map(), failOnClose = false) {
  return { files, async getFileHandle(name, options) {
    if (!files.has(name)) {
      if (!options?.create) throw new DOMException("missing", "NotFoundError");
      files.set(name, null);
    }
    return { async createWritable() {
      let pending;
      return { async write(blob) { pending = await blob.text(); },
        async close() { if(failOnClose)throw new Error("disk full");files.set(name, pending); }, async abort() {} };
    } };
  } };
}
test("folder output preserves existing files and uniquifies repeated names", async () => {
  const dir=folder(new Map([["cat.png","original"]]));
  assert.equal(await writeUniqueFile(dir,new Blob(["first"]),"cat.png"),"cat (1).png");
  assert.equal(await writeUniqueFile(dir,new Blob(["second"]),"cat.png"),"cat (2).png");
  assert.equal(dir.files.get("cat.png"),"original");
  assert.equal(dir.files.get("cat (1).png"),"first");
  const get=dir.getFileHandle.bind(dir);
  dir.getFileHandle=async(name,options)=>{
    if(name==="folder.png")throw new DOMException("directory exists","TypeMismatchError");
    return get(name,options);
  };
  assert.equal(await writeUniqueFile(dir,new Blob(["x"]),"folder.png"),"folder (1).png");
});
test("failed close is uncertain; permission failures do not overwrite an existing file", async () => {
  await assert.rejects(writeUniqueFile(folder(new Map(),true),new Blob(["x"]),"x.png"),e=>e.uncertain&&e.message==="disk full");
  const dir={async getFileHandle(){throw new DOMException("denied","NotAllowedError");}};
  await assert.rejects(writeUniqueFile(dir,new Blob(["x"]),"x.png"),{name:"NotAllowedError"});
});

test("streamed output writes chunks in order and marks an interrupted stream uncertain", async () => {
  const chunks=[];let closed=false,aborted=false;
  const dir={async getFileHandle(name,options){
    if(!options?.create)throw new DOMException("missing","NotFoundError");
    return {async createWritable(){return {
      async write(bytes){chunks.push(...bytes);},async close(){closed=true;},async abort(){aborted=true;}
    };}};
  }};
  async function* stream(){yield new Uint8Array([1,2]);yield new Uint8Array([3]);}
  await writeUniqueFile(dir,stream(),"stream.png");
  assert.deepEqual(chunks,[1,2,3]);assert.equal(closed,true);
  closed=false;
  async function* interrupted(){yield new Uint8Array([4]);throw new Error("transport interrupted");}
  await assert.rejects(writeUniqueFile(dir,interrupted(),"broken.png"),error=>error.uncertain);
  assert.equal(closed,false);assert.equal(aborted,true);
});
test("filesystem names neutralize paths, reserved Windows names and trailing dots", () => {
  assert.equal(portableFilename("a/b\\c?.png"),"a_b_c_.png");
  assert.equal(portableFilename("CON.png"),"_CON.png");
  assert.equal(portableFilename("image.png. "),"image.png");
  assert.throws(()=>portableFilename("..."));
});
test("media identity survives signed URL and thumbnail dimension changes", () => {
  assert.equal(media.sourceIdentity("https://lh3.googleusercontent.com/ASB123=w512?token=a"),
    media.sourceIdentity("https://lh3.googleusercontent.com/ASB123=w2048?token=b"));
  assert.notEqual(media.sourceIdentity("https://flow.google.com/media?id=a"),media.sourceIdentity("https://flow.google.com/media?id=b"));
  assert.equal(media.sourceIdentity("blob:https://flow.google.com/temp"),null);
});
test("project identity ignores editor navigation and search, separates different projects", () => {
  assert.equal(media.projectKey("https://flow.google.com/project/abc/edit/123?filter=image"),"https://flow.google.com/project/abc");
  assert.notEqual(media.projectKey("https://flow.google.com/project/abc"),media.projectKey("https://flow.google.com/project/def"));
  assert.equal(media.visible({width:200,height:100,top:1000,bottom:1100,left:0,right:200},800,600),false);
  assert.equal(media.visible({width:40,height:320,top:10,bottom:330,left:10,right:50},800,600),true);
  assert.equal(media.visible({width:320,height:40,top:10,bottom:50,left:10,right:330},800,600),true);
  assert.equal(media.visible({width:20,height:20,top:10,bottom:30,left:10,right:30},800,600),false);
});
test("video result deadline covers ten-minute processing and media acquisition", () => {
  assert.ok(media.resultTimeout("video")>10*60*1000+45000);
  assert.ok(media.resultTimeout("image")>60000+45000);
});
test("interrupted folder write requires review, never an automatic retry", () => {
  let queue=makeBatch("batch","project",[{id:"a",kind:"image",quality:"2k"}]);
  for(const state of ["resolving","native_triggered","intercepted","processing","writing"])queue=transition(queue,"a",state);
  queue=interruptOnRecovery(queue);
  assert.equal(queue.items[0].status,"needs_review");
  assert.throws(()=>transition(queue,"a","queued"));
});
