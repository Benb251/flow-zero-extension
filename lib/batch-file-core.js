(() => {
function portableFilename(value, kind = "image") {
  const name = String(value || "flowzero" + (kind === "video" ? ".mp4" : ".png"))
    .replace(/[\x00-\x1f\\/:*?"<>|]/g, "_").replace(/[. ]+$/g, "").slice(0, 180);
  if (!name || /^\.+$/.test(name)) throw new Error("Tên file không hợp lệ");
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? "_" + name : name;
}

// Never truncate an existing file. Calls are serialized by the bot writer.
async function writeUniqueFile(directory, blob, filename) {
  const safe = portableFilename(filename);
  const dot = safe.lastIndexOf(".");
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const extension = dot > 0 ? safe.slice(dot) : "";
  let name, handle;
  for (let i = 0; i < 10000; i++) {
    name = i ? `${stem} (${i})${extension}` : safe;
    try { await directory.getFileHandle(name); }
    catch (error) {
      if (error.name === "TypeMismatchError") continue; // An existing directory also reserves the name.
      if (error.name !== "NotFoundError") throw error;
      handle = await directory.getFileHandle(name, { create: true });
      break;
    }
  }
  if (!handle) throw new Error("Không thể tạo tên file duy nhất");
  let writable;
  try {
    writable = await handle.createWritable();
    if(blob?.[Symbol.asyncIterator]){for await(const chunk of blob)await writable.write(chunk);}
    else await writable.write(blob);
    await writable.close();
    return name;
  } catch (error) {
    try { await writable?.abort(); } catch (_) {}
    // Creation/write may have reached the filesystem; don't silently retry.
    error.uncertain = true;
    throw error;
  }
}

globalThis.FlowZeroBatchFiles={portableFilename,writeUniqueFile};
})();
