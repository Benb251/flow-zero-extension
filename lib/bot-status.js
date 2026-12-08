// One status channel for single downloads, video progress and folder batches.
(() => {
  const t = (key, fb) => globalThis.FlowZeroI18n?.t(key) || fb;
  let notice=null,timer=null;
  const listeners=new Set();
  function emit(){for(const listener of listeners)listener(notice);}
  function report(value){
    clearTimeout(timer);
    notice={text:String(value.text||""),type:value.type||"info",busy:!!value.busy,
      percent:Number.isFinite(value.percent)?Math.max(0,Math.min(100,value.percent)):null};
    emit();
    if(!notice.busy)
      timer=setTimeout(()=>{notice=null;emit();},Math.max(5000,value.duration||0));
  }
  function derive(state,notice){
    const items=state.items||[],done=items.filter(item=>item.status==="completed").length;
    if(state.queueId&&items.length){
      const active=items.find(item=>["resolving","native_triggered","processing","writing","download_started"].includes(item.status));
      const issue=items.find(item=>item.status==="needs_review")||items.find(item=>item.status==="failed")||items.find(item=>item.status==="skipped");
      const phase=state.running?active?.status||"processing":issue?.status||"paused";
      const text=state.running?(phase==="writing"?t("status.saving","Đang lưu"):t("status.processing","Đang xử lý")):issue?t("status.needsAttention","Có file cần xử lý"):t("status.paused","Đã tạm dừng");
      return {phase,mood:state.running?phase==="writing"?"writing":"working":issue?"review":"paused",
        text:`${text} · ${done}/${items.length}`,detail:state.folderNotice||(!state.running?issue?.error:active?.label)||"",
        percent:done/items.length*100,done,total:items.length,active:true};
    }
    if(state.folderNotice)return {phase:/^(Đã |Saved |Restored |Skipped )/i.test(state.folderNotice)?"completed":"notice",
      mood:/^(Đã |Saved |Restored |Skipped )/i.test(state.folderNotice)?"done":"review",text:state.folderNotice,active:true};
    if(notice?.text)return {phase:notice.busy?"processing":notice.type,mood:notice.busy?"working":notice.type==="success"?"done":["error","warning"].includes(notice.type)?"review":"idle",
      text:notice.text,percent:notice.percent,active:true};
    return {phase:"idle",mood:"idle",text:t("status.ready","Sẵn sàng"),active:false};
  }
  function reset(){clearTimeout(timer);notice=null;emit();}
  globalThis.FlowZeroBotStatus={report,derive,reset,get notice(){return notice;},subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
})();
