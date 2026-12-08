(() => {
  const ICONS={close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m5 12 4 4L19 6"/>',
    select:'<rect x="5" y="5" width="14" height="14" rx="4"/><path d="m9 12 2 2 4-4"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01"/>',
    pause:'<path d="M8 5v14M16 5v14"/>',play:'<path d="m8 5 11 7-11 7Z"/>',
    retry:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>',
    settings:'<path d="m9.5 3-.7 2.2-2 .9-2.1-.5-2 3.4 1.5 1.7-.2 2.3-1.3 1.8 2 3.4 2.2-.4 1.9 1.3.6 2.1h4l.7-2.2 2-.9 2.1.5 2-3.4-1.5-1.7.2-2.3 1.3-1.8-2-3.4-2.2.4-1.9-1.3L13.5 3Z"/><circle cx="12" cy="12" r="3"/>',
    chevron:'<path d="m9 5 7 7-7 7"/>',back:'<path d="m15 5-7 7 7 7"/>',book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21Zm0 0v13M8 7h8M8 11h8"/>',camera:'<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3"/>',wand:'<path d="m4 20 11-11 3 3L7 23zM15 3v3M21 6h-3M19 14l2 2M4 6l2 2"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',pin:'<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z"/>',bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.1 1.4 1.3 2.4h5c.2-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3Z"/>',target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/><circle cx="12" cy="12" r="2"/>',expand:'<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',shrink:'<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',message:'<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8Z"/>',copy:'<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'};
  const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.spark}</svg>`;

  // Native GPU-composited spring segment control. Never animates layout width;
  // transforms translate3d + scale on the compositor thread for zero jank.
  function rubberSegment(onChange){
    const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
    let track=null,buttons=[],thumb=null,geometry=null,selected=0;
    let animations=[],motion=null,snapshot=null,pending=null,gesture=null,abort=null,observer=null,suppressUntil=0;
    const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stop=()=>{for(const animation of animations)animation.cancel();animations=[];motion=null;};
    const shape=frame=>`translate3d(${frame.x.toFixed(2)}px,0,0) scale(${(frame.sx??1).toFixed(4)},${(frame.sy??1).toFixed(4)})`;
    function read(){
      if(!thumb||!geometry)return null;
      const matrix=new DOMMatrixReadOnly(getComputedStyle(thumb).transform);
      return {x:matrix.m41,sx:matrix.m11||1,sy:matrix.m22||1};
    }
    function bounds(pose){
      const w=geometry.baseW*(pose.sx??1),l=pose.x+(geometry.baseW-w)/2;
      return {l,r:l+w,w};
    }
    function paint(frame){if(thumb)thumb.style.transform=shape(frame);}
    function target(index){
      const slot=geometry.slots[index],w=slot.r-slot.l;
      return {x:slot.l+(w-geometry.baseW)/2,sx:w/geometry.baseW,sy:1};
    }
    function springEval(from,to,v0,k,zeta,t){
      const omega=Math.sqrt(k),wd=omega*Math.sqrt(1-zeta*zeta),delta=from-to;
      const decay=Math.exp(-zeta*omega*t),cosT=Math.cos(wd*t),sinT=Math.sin(wd*t);
      const b=(v0+zeta*omega*delta)/wd;
      return [to+decay*(delta*cosT+b*sinT),decay*(v0*cosT-((delta*omega*omega+zeta*omega*v0)/wd)*sinT)];
    }
    function velocityOf(){
      const anim=animations[0];
      if(!motion||!anim||anim.playState!=="running")return 0;
      const frames=motion.frames,at=Number(anim.currentTime||0);
      const i=Math.min(frames.length-2,Math.max(0,Math.floor(at/motion.duration*(frames.length-1))));
      const dt=motion.duration/(frames.length-1)/1000;
      return dt>0?(frames[i+1].x-frames[i].x)/dt:0;
    }
    function play(frames,duration,finalPose){
      stop();paint(finalPose||frames.at(-1));
      if(reduced()||duration<=0)return;
      motion={frames,duration};
      animations=[thumb.animate(frames.map(frame=>({transform:shape(frame)})),{duration,easing:"linear"})];
      const current=animations;
      animations[0].finished.then(()=>{if(animations===current){stop();paint(target(selected));}}).catch(()=>{});
    }
    function travel(from,to,kind="tap",velocity=0){
      const end=target(to);
      if(Math.abs(end.x-from.x)<.25&&Math.abs(end.sx-from.sx)<.002){paint(end);return;}
      const duration=kind==="drag"?380:420,count=36,k=340,zeta=.86;
      const v0=clamp(velocity,-2200,2200),frames=[];
      for(let i=0;i<=count;i++){
        const t=i/count*duration/1000;
        if(i===count){frames.push(end);continue;}
        const [px,vx]=springEval(from.x,end.x,v0,k,zeta,t);
        const [baseSx]=springEval(from.sx??1,end.sx,0,k,.92,t);
        const stretch=Math.min(.065,Math.abs(vx)*.000045);
        frames.push({x:px,sx:baseSx+stretch,sy:1-stretch*.42});
      }
      play(frames,duration,end);
    }
    function clearGesture(){
      const previous=gesture;gesture=null;
      if(track)delete track.dataset.held;
      if(previous)try{previous.button.releasePointerCapture(previous.id);}catch{}
    }
    function choose(index,kind="tap",velocity=0){
      if(!track||buttons[index]?.disabled)return;
      if(index===selected){if(kind==="drag")travel(read()||target(selected),selected,"drag",velocity);return;}
      pending={kind,velocity};onChange(index);
      if(kind==="keyboard")buttons[index]?.focus({preventScroll:true});
    }
    function click(index,event){
      if(performance.now()<suppressUntil){event.preventDefault();return;}
      choose(index);
    }
    function cancel(){
      if(!gesture)return;
      const from=read();clearGesture();
      if(from)travel(from,selected,"drag",0);
    }
    function capture(preserve=true){
      const pose=geometry&&track?.getBoundingClientRect().width>0?read():null;
      const vx=preserve?velocityOf():0;
      let continuation=null;
      if(preserve&&pose&&motion&&animations[0]){
        const progress=clamp(Number(animations[0].currentTime||0)/motion.duration,0,1);
        if(progress<1){
          const startIdx=Math.min(motion.frames.length-2,Math.floor(progress*(motion.frames.length-1)));
          continuation={duration:motion.duration*(1-progress),frames:[pose,...motion.frames.slice(startIdx+1)]};
        }
      }
      snapshot=preserve&&pose?{pose,vx,index:selected,continuation}:null;
      abort?.abort();observer?.disconnect();clearGesture();stop();track=null;
      if(!preserve)pending=null;
    }
    function measure(){
      const box=track.getBoundingClientRect(),width=track.clientWidth,height=track.clientHeight;
      if(!width)return null;
      const slots=buttons.map(button=>{const rect=button.getBoundingClientRect();return {l:rect.left-box.left-track.clientLeft,r:rect.right-box.left-track.clientLeft,w:rect.width,top:rect.top-box.top-track.clientTop,height:rect.height};});
      const baseW=Math.max(1,slots[0]?.w||width/Math.max(1,buttons.length));
      return {width,height,slots,baseW,top:slots[0].top,bottom:height-slots[0].top-slots[0].height};
    }
    function attach(element,index,thumbClass){
      if(!element){snapshot=null;pending=null;return;}
      if(element===track&&thumb?.isConnected){
        buttons=Array.from(track.querySelectorAll("button"));
        track.setAttribute("aria-disabled",String(buttons.every(button=>button.disabled)));
        buttons.forEach((button,i)=>button.tabIndex=i===index?0:-1);
        if(!geometry||Math.abs(track.clientWidth-geometry.width)>.5){
          const nextGeo=measure();
          if(nextGeo){geometry=nextGeo;thumb.style.width=`${geometry.baseW}px`;}
        }
        if(!geometry)return;
        const action=pending;pending=null;const prev=selected;
        if(prev!==index||action){
          const liveVx=velocityOf(),from=read()||target(prev);
          selected=index;
          travel(from,selected,action?.kind||"tap",action?.kind==="drag"?action.velocity:liveVx);
        }else if(!animations.length)paint(target(selected));
        return;
      }
      track=element;buttons=Array.from(track.querySelectorAll("button"));selected=index;
      track.classList.add("rubber-segment");track.setAttribute("aria-disabled",String(buttons.every(button=>button.disabled)));
      buttons.forEach((button,i)=>button.tabIndex=i===selected?0:-1);
      thumb=document.createElement("span");thumb.className=`segment-thumb ${thumbClass}`;thumb.setAttribute("aria-hidden","true");
      // Keep thumb at fixed layout width and transform solely on GPU compositor.
      track.append(thumb);
      geometry=measure();if(!geometry)return;
      thumb.style.width=`${geometry.baseW}px`;
      const action=pending,previous=snapshot;pending=null;snapshot=null;
      if(action&&previous)travel(previous.pose,selected,action.kind,action.kind==="drag"?action.velocity:previous.vx||0);
      else if(previous?.index===selected&&previous.continuation&&!action)play(previous.continuation.frames,previous.continuation.duration,target(selected));
      else paint(target(selected));
      abort=new AbortController();const signal=abort.signal;
      const localX=event=>event.clientX-track.getBoundingClientRect().left-track.clientLeft;
      buttons.forEach((button,i)=>{
        button.addEventListener("pointerdown",event=>{
          if(event.button!==0||button.disabled||gesture)return;
          const x=localX(event),pose=read();
          if(!pose)return;
          const b=bounds(pose);
          if(x<b.l||x>b.r)return;
          stop();paint(pose);
          gesture={id:event.pointerId,button,x0:x,offset:x-b.l,width:b.w,live:false,hist:[[performance.now(),x]]};
          try{button.setPointerCapture(event.pointerId);}catch{}
        },{signal});
        button.addEventListener("keydown",event=>{
          let next=null;
          if(["ArrowRight","ArrowDown"].includes(event.key))next=Math.min(buttons.length-1,selected+1);
          else if(["ArrowLeft","ArrowUp"].includes(event.key))next=Math.max(0,selected-1);
          else if(event.key==="Home")next=0;else if(event.key==="End")next=buttons.length-1;
          if(next===null)return;event.preventDefault();choose(next,"keyboard");
        },{signal});
      });
      track.addEventListener("pointermove",event=>{
        const drag=gesture;if(!drag||event.pointerId!==drag.id)return;
        const x=localX(event),now=performance.now();drag.hist.push([now,x]);drag.hist=drag.hist.filter(([time])=>now-time<=100).slice(-8);
        if(!drag.live&&Math.abs(x-drag.x0)<4)return;
        drag.live=true;track.dataset.held="";event.preventDefault();
        const first=geometry.slots[0].l,last=geometry.slots.at(-1).r,max=last-drag.width,raw=x-drag.offset;
        let l=clamp(raw,first,max),r=l+drag.width;
        const rubber=over=>over*drag.width*.55/(drag.width+.55*Math.abs(over));
        if(!reduced()){if(raw<first)r-=rubber(first-raw);else if(raw>max)l+=rubber(raw-max);}
        const w=Math.max(1,r-l);
        paint({x:l+(w-geometry.baseW)/2,sx:w/geometry.baseW,sy:1});
      },{signal});
      track.addEventListener("pointerup",event=>{
        const drag=gesture;if(!drag||event.pointerId!==drag.id)return;
        const pose=read(),b=pose?bounds(pose):target(selected),now=performance.now(),recent=drag.hist.filter(([time])=>now-time<=100);
        clearGesture();
        if(!drag.live){paint(target(selected));return;}
        event.preventDefault();suppressUntil=performance.now()+350;
        const first=recent[0],last=recent.at(-1),velocity=recent.length>1&&last[0]-first[0]>=8?clamp((last[1]-first[1])/(last[0]-first[0])*1000,-2000,2000):0;
        const decay=1-.1*Math.pow(.05,.75),projected=velocity/1000*decay/(1-decay);
        const center=(b.l+b.r)/2+projected;
        let to=0;geometry.slots.forEach((slot,i)=>{if(Math.abs((slot.l+slot.r)/2-center)<Math.abs((geometry.slots[to].l+geometry.slots[to].r)/2-center))to=i;});
        if(Math.abs(velocity)>110&&to===selected)to=clamp(to+Math.sign(velocity),0,buttons.length-1);
        choose(to,"drag",velocity);
      },{signal});
      for(const event of ["pointercancel","lostpointercapture"])track.addEventListener(event,cancel,{signal});
      observer=new ResizeObserver(()=>{
        const next=measure();if(!next||Math.abs(next.width-geometry.width)<.5&&Math.abs(next.height-geometry.height)<.5)return;
        clearGesture();stop();geometry=next;thumb.style.width=`${geometry.baseW}px`;paint(target(selected));
      });observer.observe(track);
    }
    return {attach,capture,click,destroy(){capture(false);snapshot=null;buttons=[];thumb=null;}};
  }

  // JellyRadio adapted to native Web Animations. Each chip has its own spring;
  // sampling the current pose/velocity keeps quick changes continuous even when
  // the bot rebuilds its DOM for a progress update.
  function jellyRadio(onChange){
    const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
    const transform=pose=>`translateX(${pose.x}px) scale(${pose.sx},${pose.sy})`;
    let group=null,buttons=[],selected=0,pending=false,snapshot=null,observer=null,abort=null,motions=[];
    function poseOf(button){
      const matrix=new DOMMatrixReadOnly(getComputedStyle(button).transform);
      return {x:matrix.m41,sx:matrix.m11,sy:matrix.m22};
    }
    function velocityOf(motion){
      if(!motion||motion.animation.playState!=="running")return {x:0,sx:0,sy:0};
      const at=Number(motion.animation.currentTime||0),i=Math.min(motion.frames.length-2,Math.max(0,Math.floor(at/motion.duration*(motion.frames.length-1))));
      const a=motion.frames[i],b=motion.frames[i+1],dt=motion.duration/(motion.frames.length-1)/1000;
      return {x:(b.x-a.x)/dt,sx:(b.sx-a.sx)/dt,sy:(b.sy-a.sy)/dt};
    }
    function stop(){motions.forEach(motion=>motion.animation.cancel());motions=[];}
    function capture(preserve=true){
      snapshot=preserve&&group?.getBoundingClientRect().width?{selected,poses:buttons.map(poseOf),velocities:buttons.map((_,i)=>velocityOf(motions[i])),
        remaining:Math.max(0,...motions.map(motion=>motion.duration-Number(motion.animation.currentTime||0)))}:null;
      stop();observer?.disconnect();abort?.abort();group=null;buttons=[];
      if(!preserve)pending=false;
    }
    function targets(){
      const push=buttons[selected].offsetWidth*.2/2+6,rtl=getComputedStyle(group).direction==="rtl"?-1:1;
      return buttons.map((_,i)=>({x:Math.sign(i-selected)*rtl*push,sx:i===selected?1.2:.95,sy:i===selected?1.2:.95}));
    }
    function spring(from,to,velocity,k,m,bounce,time){
      const omega=Math.sqrt(k/m),zeta=1-bounce,wd=omega*Math.sqrt(1-zeta*zeta),delta=from-to;
      return to+Math.exp(-zeta*omega*time)*(delta*Math.cos(wd*time)+(velocity+zeta*omega*delta)/wd*Math.sin(wd*time));
    }
    function apply(previous,animate){
      const ends=targets();stop();
      buttons.forEach((button,i)=>{
        const end=ends[i],start=previous?.poses[i]||end,v=previous?.velocities[i]||{x:0,sx:0,sy:0};
        button.style.transform=transform(end);
        if(!animate||reduced())return;
        const far=Math.abs(i-selected),k=580*(1-.12*Math.min(far,3)),inFlight=previous?.remaining>0;
        const delay=inFlight?0:far*.022,duration=inFlight&&!pending?Math.min(1000,Math.max(160,previous.remaining)):1000;
        const count=Math.ceil(duration/16),frames=[];
        for(let frame=0;frame<=count;frame++){
          const time=frame/count*duration/1000;
          frames.push(frame===count?end:{
            x:spring(start.x,end.x,v.x,k,.9,.25,Math.max(0,time-delay)),
            sx:spring(start.sx,end.sx,v.sx,k*1.24,.8,.55,Math.max(0,time-delay)),
            sy:spring(start.sy,end.sy,v.sy,k*.86,.95,.25,Math.max(0,time-delay-.05))});
        }
        const animation=button.animate(frames.map(pose=>({transform:transform(pose)})),{duration,easing:"linear"});
        motions.push({animation,frames,duration});
      });
    }
    function choose(index,instant=false){
      if(!group||!buttons[index]||buttons[index].disabled)return;
      if(index!==selected){pending=!instant;onChange(index);}
      if(instant)buttons[index]?.focus({preventScroll:true});
    }
    function attach(element,index){
      if(!element){snapshot=null;pending=false;return;}
      // A media refresh keeps this group connected. Leave its styles and
      // running spring alone unless the selected quality actually changed.
      if(element===group){
        group.setAttribute("aria-disabled",String(buttons.every(button=>button.disabled)));
        if(index!==selected){
          const previous={poses:buttons.map(poseOf),velocities:buttons.map((_,i)=>velocityOf(motions[i])),
            remaining:Math.max(0,...motions.map(motion=>motion.duration-Number(motion.animation.currentTime||0)))};
          selected=index;buttons.forEach((button,i)=>button.tabIndex=i===selected?0:-1);
          if(group.clientWidth)apply(previous,pending);
        }
        pending=false;return;
      }
      group=element;buttons=Array.from(group.querySelectorAll("button"));selected=index;
      group.classList.add("jelly-radio");group.setAttribute("aria-disabled",String(buttons.every(button=>button.disabled)));
      buttons.forEach((button,i)=>button.tabIndex=i===selected?0:-1);
      const previous=snapshot;snapshot=null;
      if(group.clientWidth)apply(previous,pending||previous?.selected===selected&&previous.remaining>0);pending=false;
      abort=new AbortController();
      buttons.forEach((button,i)=>button.addEventListener("keydown",event=>{
        let next=null;const step=direction=>{
          for(let distance=1;distance<=buttons.length;distance++){const at=(i+direction*distance+buttons.length*2)%buttons.length;if(!buttons[at].disabled)return at;}
          return i;
        };
        if(["ArrowRight","ArrowDown"].includes(event.key))next=step(1);
        else if(["ArrowLeft","ArrowUp"].includes(event.key))next=step(-1);
        else if(event.key==="Home")next=buttons.findIndex(item=>!item.disabled);
        else if(event.key==="End")next=buttons.findLastIndex(item=>!item.disabled);
        else if([" ","Enter"].includes(event.key))next=i;
        if(next===null)return;event.preventDefault();choose(next,true);
      },{signal:abort.signal}));
      let width=group.clientWidth,height=group.clientHeight;
      observer=new ResizeObserver(()=>{
        if(!group?.clientWidth||width===group.clientWidth&&height===group.clientHeight)return;
        width=group.clientWidth;height=group.clientHeight;apply(null,false);
      });observer.observe(group);
    }
    return {attach,capture,click(index,event){choose(index,event.detail===0);},destroy(){capture(false);snapshot=null;}};
  }

  // Shared hover surface, matching Aceternity's layoutId behavior without React.
  function cardHoverEffect(){
    const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
    let grid=null,cards=[],surface=null,move=null,fade=null,timer=null,observer=null,abort=null,active=null,snapshot=null;
    function pose(){
      if(!surface)return null;
      const style=getComputedStyle(surface);
      return {transform:style.transform,width:style.width,height:style.height,opacity:style.opacity};
    }
    function stop(){clearTimeout(timer);timer=null;move?.cancel();fade?.cancel();move=null;fade=null;}
    function geometry(card){
      const container=grid.getBoundingClientRect(),box=card.getBoundingClientRect();
      return {transform:`translate(${box.left-container.left-4}px,${box.top-container.top-4}px)`,width:box.width+8+"px",height:box.height+8+"px"};
    }
    function enter(card){
      if(!grid||!card)return;
      const from=pose(),next=geometry(card),visible=Number(from.opacity)>.001;
      stop();active=card.dataset.kind;Object.assign(surface.style,next,{opacity:"1"});
      if(reduced())return;
      if(visible)move=surface.animate([{transform:from.transform,width:from.width,height:from.height},next],
        {duration:280,easing:"cubic-bezier(.22,1,.36,1)"});
      fade=surface.animate([{opacity:from.opacity},{opacity:1}],{duration:150,easing:"ease"});
    }
    function leave(){
      clearTimeout(timer);
      if(!surface)return;
      if(reduced()){stop();surface.style.opacity="0";active=null;return;}
      // The reference keeps the old surface alive for 200ms before a 150ms
      // fade. A new card entry cancels that exit and reuses the same surface.
      timer=setTimeout(()=>{
        timer=null;if(!surface)return;
        const opacity=getComputedStyle(surface).opacity;fade?.cancel();surface.style.opacity="0";
        fade=surface.animate([{opacity},{opacity:0}],{duration:150,easing:"ease"});active=null;
      },200);
    }
    function capture(preserve=true){
      snapshot=preserve&&grid?{pose:pose(),active}:null;
      stop();observer?.disconnect();abort?.abort();grid=null;cards=[];surface=null;active=null;
    }
    function attach(element){
      grid=element;cards=Array.from(grid.querySelectorAll(".home-card"));
      surface=document.createElement("span");surface.className="home-hover-background";surface.setAttribute("aria-hidden","true");
      surface.style.opacity="0";grid.prepend(surface);
      if(snapshot){Object.assign(surface.style,snapshot.pose);active=snapshot.active;snapshot=null;}
      abort=new AbortController();const signal=abort.signal;
      cards.forEach(card=>{
        // Pointer hover is decorative even on forthcoming tools; disabled
        // buttons remain disabled and never acquire a click handler.
        card.addEventListener("pointerenter",event=>{if(event.pointerType!=="touch")enter(card);},{signal});
        card.addEventListener("pointerleave",()=>{const focused=cards.find(item=>item.matches(":focus-visible"));if(focused)enter(focused);else leave();},{signal});
        card.addEventListener("focus",()=>enter(card),{signal});
        card.addEventListener("blur",()=>leave(),{signal});
      });
      const current=cards.find(card=>card.matches(":hover,:focus-visible"));
      if(current)enter(current);else if(active)leave();
      let width=grid.clientWidth,height=grid.clientHeight;
      observer=new ResizeObserver(()=>{
        if(!grid||width===grid.clientWidth&&height===grid.clientHeight)return;
        width=grid.clientWidth;height=grid.clientHeight;
        const card=cards.find(item=>item.dataset.kind===active);
        if(card){move?.cancel();move=null;Object.assign(surface.style,geometry(card));}
      });observer.observe(grid);
    }
    return {attach,capture,destroy(){capture(false);snapshot=null;}};
  }

  function mount(actions){
    const host=document.createElement("div");host.id="flowzero-bot";
    host.style.cssText="all:initial;position:fixed;inset:0;width:0;height:0;z-index:2147483647;pointer-events:none;color-scheme:dark;font:13px/1.5 -apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI Variable',system-ui,sans-serif;color:#f3f2ef;";
    const root=host.attachShadow({mode:"open"});
    root.innerHTML=`<style>
      :host{--accent:#f3f2ef;--ink:#141518;--mint:#f3f2ef;--text:#f3f2ef;--muted:#9497a0;--soft-muted:#6f737c;--surface:#16171a;--surface-2:#1d1f24;--line:rgba(255,255,255,.08);--line-strong:rgba(255,255,255,.16);--soft:rgba(255,255,255,.04);font:13px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI Variable",system-ui,sans-serif;color:var(--text);color-scheme:dark;-webkit-font-smoothing:antialiased}
      :host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}button,select,input{font:inherit}
      button{display:inline-flex;align-items:center;justify-content:center;gap:7px;color:inherit;cursor:pointer;transition:background .18s,border-color .18s,color .18s,transform .16s cubic-bezier(.22,1,.36,1)}
      button:disabled{opacity:.38;cursor:not-allowed}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
      button svg{display:block;width:16px;height:16px;flex:none;transform-origin:center;transition:transform .24s cubic-bezier(.22,1,.36,1)}button:active:not(:disabled){transform:scale(.985)}
      .edge-handle{all:unset;box-sizing:border-box;position:fixed;right:0;top:50%;z-index:2;height:46px;padding:0 10px;display:inline-flex;align-items:center;border:1px solid rgba(255,255,255,.24);border-right:0;border-radius:14px 0 0 14px;background:linear-gradient(155deg,rgba(255,255,255,.16) 0%,rgba(28,31,38,.60) 40%,rgba(18,20,25,.68) 100%);color:var(--text);backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);box-shadow:-6px 10px 28px rgba(0,0,0,.38),inset 0 1px 1px rgba(255,255,255,.46),inset 1px 0 1px rgba(255,255,255,.18),inset 0 -1px 1px rgba(255,255,255,.08);pointer-events:auto;cursor:grab;touch-action:none;user-select:none;transform-origin:right center;transition:background .18s,border-color .18s,box-shadow .18s}
      .edge-handle[data-side=left]{left:0;right:auto;flex-direction:row-reverse;border-left:0;border-right:1px solid rgba(255,255,255,.24);border-radius:0 14px 14px 0;box-shadow:6px 10px 28px rgba(0,0,0,.38),inset 0 1px 1px rgba(255,255,255,.46),inset -1px 0 1px rgba(255,255,255,.18),inset 0 -1px 1px rgba(255,255,255,.08);transform-origin:left center}
      .edge-handle:hover,.edge-handle:focus-visible{background:linear-gradient(155deg,rgba(255,255,255,.22) 0%,rgba(34,38,46,.66) 40%,rgba(22,24,30,.72) 100%);border-color:rgba(255,255,255,.32)}
      .edge-handle:focus-visible{outline:2px solid var(--accent);outline-offset:-3px}
      .edge-handle.dragging{cursor:grabbing;transition:none}
      .edge-icon{display:grid;place-items:center;flex:none;width:18px;height:18px;color:var(--text)}.edge-icon svg{width:17px;height:17px}
      .edge-label{max-width:0;opacity:0;overflow:hidden;white-space:nowrap;padding-inline:0;font-size:12px;font-weight:600;letter-spacing:-.01em;transition:max-width .22s cubic-bezier(.22,1,.36,1),opacity .16s,padding .22s cubic-bezier(.22,1,.36,1)}
      .edge-handle:not(.dragging):hover .edge-label,.edge-handle:not(.dragging):focus-visible .edge-label{max-width:78px;opacity:1;padding-inline:7px 2px}
      .edge-badge{position:absolute;top:-6px;left:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:999px;display:grid;place-items:center;background:var(--accent);color:var(--ink);border:2px solid var(--surface);font-weight:700;font-size:10px;font-variant-numeric:tabular-nums}
      .edge-handle[data-side=left] .edge-badge{left:auto;right:-6px}
      .edge-pulse{position:absolute;top:6px;left:6px;width:6px;height:6px;border-radius:50%;background:var(--accent);opacity:0;transition:opacity .18s}
      .edge-handle[data-side=left] .edge-pulse{left:auto;right:6px}
      .edge-handle.has-activity .edge-pulse{opacity:1}
      .edge-handle.is-busy .edge-pulse{animation:status-pulse 1.2s ease-in-out infinite}
      .menu,.mini,.liquid-glass,.coach-card{pointer-events:auto;border:1px solid rgba(255,255,255,.22);background:linear-gradient(155deg,rgba(255,255,255,.12) 0%,rgba(28,31,38,.56) 30%,rgba(18,20,25,.66) 100%);box-shadow:0 24px 64px rgba(0,0,0,.46),inset 0 1px 1px rgba(255,255,255,.44),inset 1px 0 1px rgba(255,255,255,.16),inset 0 -1px 2px rgba(255,255,255,.08);backdrop-filter:blur(28px) saturate(1.85) brightness(1.05);-webkit-backdrop-filter:blur(28px) saturate(1.85) brightness(1.05)}
      @supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.menu,.mini,.liquid-glass,.edge-handle,.coach-card{background:linear-gradient(160deg,#2c3038f5,#1c1e24f7 65%)}}
      @media(forced-colors:active){.menu,.mini,.liquid-glass,.edge-handle,.coach-card{background:Canvas;border-color:CanvasText;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}}
      .menu{position:fixed;bottom:20px;right:20px;z-index:3;width:min(400px,calc(100vw - 24px));height:640px;display:flex;flex-direction:column;overflow:hidden;border-radius:26px;padding:24px;transform-origin:center center}
      .menu.is-expanded{border-radius:28px}
      .liquid-stage{position:fixed;inset:0;z-index:2;pointer-events:none}
      .liquid-glass{position:absolute;inset:0;border:0;box-shadow:inset 0 1px 1px rgba(255,255,255,.22);will-change:clip-path}
      .liquid-rim{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 16px 36px rgba(0,0,0,.38))}
      .menu.is-glass-morph{background:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      .menu.is-closing{pointer-events:none}
      .menu>header,.media-heading{cursor:grab;touch-action:none}.menu.moving>header,.menu.moving .media-heading{cursor:grabbing}.menu.is-expanded>header,.menu.is-expanded .media-heading{cursor:default}.menu.is-expanded .drag-grip{display:none}.drag-grip{display:grid;place-items:center;flex:none;width:18px;height:24px;color:var(--soft-muted)}.drag-grip svg{width:14px;height:18px}.menu.moving{user-select:none}
      header{display:flex;align-items:center;gap:8px;margin-bottom:20px;flex:none}.identity{flex:1}h2{margin:0;font-size:10px;letter-spacing:.16em;font-weight:600;text-transform:uppercase;color:#d6d5d0}
      .brandmark{width:24px;height:24px;display:grid;place-items:center;color:var(--text)}.brandmark svg{width:18px;height:18px}
      .icon{position:relative;display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;padding:0;gap:0;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.045);color:#c7c8ce}
      .icon:hover:not(:disabled),.icon:focus-visible,.icon[aria-pressed=true]{background:rgba(255,255,255,.1);border-color:var(--line-strong);color:var(--text)}.icon[data-action=pin][aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--ink)}.icon[data-action=expand][aria-pressed=true]{background:rgba(243,242,239,.18);border-color:var(--line-strong);color:var(--text)}.settings-dot:after,.tips-dot:after{content:'';position:absolute;top:5px;right:5px;width:5px;height:5px;background:var(--accent);border-radius:50%}
      .icon[data-action=settings]:hover svg{transform:rotate(40deg)}.icon.close:hover svg{transform:rotate(90deg) scale(1.06)}.icon[data-action=refresh]:hover svg{transform:rotate(-35deg)}
      .menu-body{flex:1;min-height:0;overflow-x:hidden;overflow-y:auto;scrollbar-gutter:stable;overscroll-behavior:contain}.home-view{scrollbar-gutter:auto}
      h3{font-size:26px;letter-spacing:-.03em;line-height:1.12;margin:0 0 18px;font-weight:600}.home-heading{margin:0 0 10px;font-size:34px;line-height:1.05;letter-spacing:-.04em;white-space:pre-line;font-weight:600}.home-subtitle{margin:0 0 22px;color:var(--muted);font-size:12px;line-height:1.6}
      .home-grid{position:relative;isolation:isolate;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:6px}.home-card{position:relative;z-index:1;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:12px;min-width:0;min-height:94px;padding:16px;border:1px solid var(--line);border-radius:20px;background:rgba(255,255,255,.03);text-align:left}
      .home-card:hover,.home-card:focus-visible{border-color:var(--line-strong)}.home-card:disabled{opacity:1;cursor:default}.home-card[data-kind=download]{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:flex-start;min-height:86px;gap:14px;background:rgba(255,255,255,.065);border-color:var(--line-strong);padding:18px}
      .home-art{display:grid;place-items:center;flex:none;width:30px;height:30px;color:#b4b7bf}.home-art svg{width:21px;height:21px}.home-card[data-kind=download] .home-art{width:44px;height:44px;border-radius:14px;color:var(--ink);background:var(--accent)}.home-copy{min-width:0;display:flex;flex-direction:column;gap:4px}.home-copy strong{font-size:12.5px;font-weight:600;line-height:1.3}.home-copy small{color:var(--muted);font-size:10.5px;line-height:1.4}.home-card[data-kind=download] .home-copy strong{font-size:15px;color:var(--text)}.home-card[data-kind=download] .home-copy small{color:#b6b8bf;font-size:11px}.home-link{margin-left:auto;color:var(--text);opacity:.72}.home-link svg{width:17px;height:17px;transform:rotate(-35deg)}
      .home-hover-background{position:absolute;left:0;top:0;z-index:0;display:block;pointer-events:none;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.06);transform-origin:top left;will-change:transform,width,height,opacity}
      @media(forced-colors:active){.home-hover-background{background:Highlight;border-color:Highlight}}
      .home-card:disabled .home-copy strong,.home-card[data-upcoming=true] .home-copy strong{color:#8f939c}.home-card:disabled .home-art,.home-card[data-upcoming=true] .home-art{color:var(--soft-muted)}.home-card[data-upcoming=true]:hover .home-copy strong,.home-card[data-upcoming=true]:focus-visible .home-copy strong{color:var(--text)}.home-card[data-upcoming=true]:hover .home-art,.home-card[data-upcoming=true]:focus-visible .home-art{color:var(--text)}.home-card:hover .home-art svg{transform:translateY(-2px) scale(1.06)}
      .menu-footnote{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:none;border-top:1px solid var(--line);margin-top:18px;padding:12px 2px 0;font-size:10px;color:var(--soft-muted);letter-spacing:.02em}.menu-footnote>span:first-child{display:flex;align-items:center;gap:6px}.menu-footnote>span:first-child:before{content:'';width:4px;height:4px;border-radius:50%;background:var(--text);opacity:.65}
      .footnote-link{padding:2px 6px;border:0;border-radius:999px;background:none;font-size:10px;font-weight:550;color:#b2b5be;letter-spacing:.01em}.footnote-link:hover,.footnote-link:focus-visible{background:rgba(255,255,255,.07);color:var(--text)}
      .media-heading{display:flex;align-items:center;gap:10px;margin:0 0 18px;flex:none}.media-heading h3{margin:0;font-size:25px}.media-heading button{display:grid;place-items:center;width:32px;height:32px;flex:none;padding:0;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.045);box-shadow:inset 0 1px 0 rgba(255,255,255,.16);color:#d6d6da}.media-heading button:hover{background:rgba(255,255,255,.1);border-color:var(--line-strong)}.media-heading button:hover svg{transform:translateX(-2px)}
      .media-view{display:flex;flex-direction:column;overflow:hidden;scrollbar-gutter:auto}.media-view>.source-tabs,.media-view>.selection-tools,.media-footer{flex:none}.media-view>.media-grid{flex:1;min-height:0;max-height:none;overflow:auto;scrollbar-gutter:stable;overscroll-behavior:contain}
      .menu.is-expanded .home-view,.menu.is-expanded .settings-view,.menu.is-expanded .tips-view{max-width:640px;width:100%;margin-inline:auto}
      .tabs{display:flex;background:rgba(10,12,16,.34);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 3px rgba(0,0,0,.32),0 1px 0 rgba(255,255,255,.05);border-radius:999px;padding:4px;margin-bottom:12px;gap:2px}.tabs button{flex:1;font-size:11px;font-weight:550;border:0;border-radius:999px;min-height:32px;padding:6px 10px;background:none;color:rgba(235,237,242,.62)}.tabs button:hover:not([aria-selected=true]):not(:disabled){color:rgba(243,242,239,.9)}.tabs button[aria-selected=true]{background:rgba(255,255,255,.16);color:var(--text);font-weight:600;text-shadow:0 1px 2px rgba(0,0,0,.25)}.tabs svg{width:14px;height:14px}
      .source-tabs{position:relative;isolation:isolate;gap:0}.source-tabs button{position:relative;z-index:1;flex:1 1 0;min-width:0;transition:color .22s}.source-tabs button[aria-selected=true]{background:none}.source-indicator{background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.11) 55%,rgba(255,255,255,.15));border:1px solid rgba(255,255,255,.26);box-shadow:0 4px 14px rgba(0,0,0,.22),inset 0 1px 1px rgba(255,255,255,.42),inset 0 -1px 1px rgba(255,255,255,.08)}
      .selection-tools,.quality-bar{display:flex;align-items:center;gap:8px}.selection-tools{margin:0 0 10px;min-height:32px}.selection-tools button{border:0;background:none;font-size:10.5px;border-radius:999px;padding:5px 9px;color:#b8bbc2}.selection-tools button:hover:not(:disabled){background:rgba(255,255,255,.07);color:var(--text)}.selection-tools .icon{flex:0 0 30px;width:30px;height:30px;padding:0;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.04)}.count{margin-left:auto;color:var(--text);font-size:10.5px;font-weight:550;font-variant-numeric:tabular-nums;white-space:nowrap}
      .media-grid{display:flex;align-items:flex-start;gap:10px;padding:2px 10px 6px 2px;overflow:auto;margin-bottom:14px}.media-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:10px}.menu.is-expanded .media-grid{gap:12px}.menu.is-expanded .media-col{gap:12px}
      .media-card{position:relative;display:block;width:100%;min-width:0;border:1px solid rgba(255,255,255,.12);border-radius:14px;overflow:hidden;background:rgba(18,20,25,.72);cursor:pointer;transition:border-color .18s,box-shadow .18s}.media-card:hover,.media-card:focus-within{border-color:rgba(255,255,255,.28)}.media-card:has(input:checked){border-color:var(--accent);box-shadow:0 0 0 1.5px var(--accent) inset}.media-card:has(input:disabled):not(:has(input:checked)){cursor:default}.media-card input{position:absolute;top:8px;left:8px;z-index:3;accent-color:var(--accent);width:15px;height:15px;margin:0;cursor:pointer}
      .media-preview{position:relative;width:100%;display:block;background:rgba(14,16,20,.78);color:var(--muted);font-size:10px;overflow:hidden}.media-preview.is-empty{aspect-ratio:4/3;display:grid;place-items:center}.media-preview img{display:block;width:100%;height:auto;max-height:460px;object-fit:contain;transition:transform .22s cubic-bezier(.22,1,.36,1)}.media-card:hover .media-preview img{transform:scale(1.025)}
      .media-card-scrim{position:absolute;inset:auto 0 0 0;height:46px;background:linear-gradient(to top,rgba(8,10,14,.84),rgba(8,10,14,.26) 58%,transparent);pointer-events:none;z-index:1}.media-title{position:absolute;left:8px;right:8px;bottom:6px;z-index:2;display:block;font-size:10px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f3f2ef;text-shadow:0 1px 2px rgba(0,0,0,.55);pointer-events:none}.origin{position:absolute;right:6px;top:6px;z-index:2;background:rgba(14,16,20,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:1px 6px;color:#e5e4e0;font-size:8.5px;pointer-events:none}.media-card[data-origin=unknown] .origin{color:var(--muted)}.media-empty{width:100%;padding:32px 12px;text-align:center;color:var(--muted);font-size:12px}.video-badge{position:absolute;bottom:24px;right:6px;z-index:2;padding:2px 6px;border-radius:999px;background:rgba(14,16,20,.78);border:1px solid rgba(255,255,255,.12);color:var(--text);font-size:9px;font-variant-numeric:tabular-nums;pointer-events:none}
      .menu.is-expanded .media-footer{display:flex;align-items:center;gap:14px}.menu.is-expanded .quality-bar{flex:0 1 320px;margin-bottom:0}.menu.is-expanded .media-footer .primary{flex:1;max-width:320px;margin-left:auto}
      .rubber-segment{position:relative;isolation:isolate;touch-action:pan-y;user-select:none;-webkit-user-select:none}
      .rubber-segment button{position:relative;z-index:1}.rubber-segment button:active:not(:disabled){transform:none}
      .rubber-segment button[aria-selected=true],.rubber-segment button[aria-pressed=true]{cursor:grab}
      .rubber-segment[data-held],.rubber-segment[data-held] button{cursor:grabbing}
      .segment-thumb{position:absolute;left:0;z-index:0;top:4px;bottom:4px;border-radius:999px;pointer-events:none;transform-origin:center;will-change:transform}
      .rubber-segment[aria-disabled=true] .segment-thumb{opacity:.38}
      .media-footer{padding-top:14px;border-top:1px solid var(--line)}.quality-bar{margin-bottom:12px;font-size:11px;color:var(--muted)}.qualities{display:flex;gap:5px;flex:1}.qualities button{flex:1;min-height:33px;padding:6px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.035);font-size:11px;color:#b8bbc2}.qualities button:hover:not(:disabled){background:rgba(255,255,255,.08)}.qualities button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--ink);font-weight:650}
      .qualities.jelly-radio{gap:8px;padding:7px 22px;max-width:360px;user-select:none;-webkit-user-select:none;isolation:isolate;min-width:0}
      .qualities.jelly-radio button{position:relative;flex:1 1 0;min-width:0;padding:0;border:0;background:none;color:inherit;transform-origin:center;touch-action:manipulation;transition:none;will-change:transform}
      .qualities.jelly-radio button>span{display:grid;place-items:center;width:100%;height:32px;padding:0 8px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.035);color:#b8bbc2;font-size:11px;font-weight:550;transition:background .2s,color .2s,border-color .2s,transform .16s}
      .qualities.jelly-radio button:hover:not(:disabled){background:none}.qualities.jelly-radio button:not([aria-pressed=true]):hover:not(:disabled)>span{background:rgba(255,255,255,.08);color:var(--text)}
      .qualities.jelly-radio button[aria-pressed=true]{z-index:1;background:none;border:0;cursor:default}
      .qualities.jelly-radio button[aria-pressed=true]>span{background:var(--accent);border-color:var(--accent);color:var(--ink);font-weight:650}
      .qualities.jelly-radio button:active:not(:disabled)>span{transform:scale(.97)}
      @container(max-height:480px){.qualities.jelly-radio button>span{height:28px}}
      @media(prefers-reduced-motion:reduce){.qualities.jelly-radio button:active:not(:disabled)>span{transform:none}}
      @media(forced-colors:active){.qualities.jelly-radio button>span{background:ButtonFace;color:ButtonText;border-color:ButtonText}.qualities.jelly-radio button[aria-pressed=true]>span{background:Highlight;color:HighlightText;border-color:Highlight}}
      .primary{width:100%;min-height:44px;border:1px solid transparent;background:var(--accent);color:var(--ink);border-radius:999px;padding:11px 18px;font-size:12.5px;font-weight:600;justify-content:flex-start}.primary:hover:not(:disabled){background:#ffffff}.primary:disabled{opacity:.38}.primary svg:last-child{margin-left:auto;width:16px;height:16px}.primary:hover:not(:disabled)>svg:first-child{transform:translateY(2px)}.primary:hover:not(:disabled)>svg:last-child{transform:translateX(2px)}
      .secondary{min-height:36px;padding:8px 16px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.05);font-size:11px;font-weight:550;color:#dedee1}.secondary:hover:not(:disabled){background:rgba(255,255,255,.1);border-color:var(--line-strong)}.description{margin:0 0 18px;color:var(--muted);font-size:12px;line-height:1.65}.settings-view{scrollbar-gutter:auto}.settings-view .media-heading{margin:0 0 8px}.settings-view .description{max-width:30ch;margin:0 0 12px}.folder-target{display:flex;flex-wrap:wrap;align-items:center;gap:12px;border:1px solid var(--line);background:rgba(255,255,255,.04);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);padding:18px;border-radius:20px;margin:14px 0}.folder-target>svg{width:22px;height:22px;color:var(--text);flex:none}.folder-text{flex:1;min-width:0}.folder-text strong,.folder-text small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.folder-text strong{font-size:13px;font-weight:600}.folder-text small{font-size:10.5px;color:var(--muted);margin-top:4px}.folder-target button{width:100%;min-height:36px;padding:8px 14px;font-size:11px;font-weight:550;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.16);border-radius:999px}.folder-target button:hover:not(:disabled){background:rgba(255,255,255,.14);border-color:var(--line-strong)}.folder-notice{font-size:12px;color:#e2ddd4;line-height:1.65;margin:12px 0 20px;overflow-wrap:anywhere}
      .contact-card{display:flex;flex-direction:column;gap:12px;border:1px solid var(--line);background:rgba(255,255,255,.04);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);padding:18px;border-radius:20px;margin:12px 0 14px;transition:border-color .25s,box-shadow .25s}.contact-card.is-highlighted{border-color:var(--line-strong);box-shadow:0 0 0 2px rgba(243,242,239,.14),inset 0 1px 0 rgba(255,255,255,.12)}
      .contact-head{display:flex;align-items:center;gap:10px}.contact-head>svg{width:18px;height:18px;color:var(--text);flex:none}.contact-head strong{font-size:13px;font-weight:600}.contact-ver{margin-left:auto;padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.05);font-size:10px;color:var(--muted);font-variant-numeric:tabular-nums}
      .contact-desc{margin:0;font-size:11.5px;line-height:1.55;color:#b2b5be}.contact-actions{display:flex;flex-wrap:wrap;gap:8px}.contact-actions .tip-btn-main,.contact-actions .secondary{min-height:34px;padding:7px 14px;font-size:11px}.contact-actions .tip-btn-main{flex:1;min-width:140px}
      .contact-links{display:flex;flex-wrap:wrap;gap:6px}.contact-chip-group{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.035);overflow:hidden}.contact-chip-group .contact-chip{border:0;background:none}.contact-chip{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:5px 11px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.035);font-size:10.5px;font-weight:550;color:#cfd1d8}.contact-chip:hover,.contact-chip:focus-visible{background:rgba(255,255,255,.1);border-color:var(--line-strong);color:var(--text)}
      .contact-copy{display:inline-flex;align-items:center;gap:4px;min-height:30px;padding:5px 9px 5px 7px;border:0;border-left:1px solid var(--line);background:none;font-size:10px;color:var(--muted)}.contact-copy svg{width:12px;height:12px}.contact-copy:hover,.contact-copy:focus-visible{background:rgba(255,255,255,.1);color:var(--text)}
      .contact-diag{align-self:flex-start;padding:4px 10px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.03);font-size:10px;color:var(--muted)}.contact-diag svg{width:12px;height:12px}.contact-diag:hover,.contact-diag:focus-visible{background:rgba(255,255,255,.08);color:var(--text)}
      .lang-card{display:flex;flex-direction:column;gap:10px;border:1px solid var(--line);background:rgba(255,255,255,.04);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);padding:16px 18px;border-radius:20px;margin:12px 0}.lang-head{display:flex;align-items:center;gap:10px}.lang-head>svg{width:18px;height:18px;color:var(--text);flex:none}.lang-head strong{font-size:13px;font-weight:600}.lang-desc{margin:0;font-size:11px;line-height:1.5;color:var(--muted)}.lang-pills{display:flex;gap:6px}.lang-pill{flex:1;min-height:32px;padding:6px 10px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.035);font-size:11px;font-weight:550;color:#cfd1d8}.lang-pill:hover,.lang-pill:focus-visible{background:rgba(255,255,255,.1);border-color:var(--line-strong);color:var(--text)}.lang-pill[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--ink);font-weight:650}
      .bot-summary{flex:none;border-top:1px solid var(--line);margin-top:12px;padding-top:12px}.bot-summary:empty{display:none}.bot-summary-line{display:flex;align-items:center;gap:9px;font-size:12px;color:var(--text)}.state-dot{width:6px;height:6px;border-radius:50%;background:var(--accent);flex:none}.bot-summary[data-mood=review] .state-dot{background:#d6d2c8}.bot-summary[data-mood=working] .state-dot,.bot-summary[data-mood=writing] .state-dot{animation:status-pulse 1.2s ease-in-out infinite}.bot-detail{font-size:11px;line-height:1.65;color:#a8aab2;margin:8px 0 0;max-height:60px;overflow:auto;overflow-wrap:anywhere}.progress{height:4px;background:rgba(255,255,255,.08);border-radius:999px;overflow:hidden;margin-top:13px}.progress div{height:100%;border-radius:inherit;background:var(--accent);transition:width .25s}.bot-controls{display:flex;flex-wrap:wrap;gap:7px;margin-top:13px}.bot-controls button{padding:7px 12px;border:1px solid var(--line);background:rgba(255,255,255,.05);border-radius:999px;font-size:10.5px;font-weight:550}.bot-controls button:hover:not(:disabled){background:rgba(255,255,255,.11);border-color:var(--line-strong)}.bot-controls .accent{background:var(--accent);border-color:var(--accent);color:var(--ink)}
      @keyframes status-pulse{50%{opacity:.35;transform:scale(.7)}}
      .mini-liquid{position:fixed;inset:0;z-index:1;pointer-events:none}
      .mini.is-mini-joined,.edge-handle.is-mini-joined{background:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
      .edge-handle.is-mini-joined .edge-label{max-width:0!important;opacity:0!important;padding-inline:0!important}
      .edge-handle.is-mini-joined .edge-pulse{opacity:0!important;animation:none!important}
      .mini{position:fixed;z-index:2;width:min(248px,calc(100vw - 68px));min-height:46px;max-height:min(300px,calc(100vh - 24px));overflow:auto;padding:10px 13px;border-radius:18px;display:flex;flex-direction:column;justify-content:center;overscroll-behavior:contain}.mini .bot-summary{border:0;margin:0;padding:0}.mini .bot-summary-line{font-size:12.5px;font-weight:600;letter-spacing:-.015em;gap:7px}.mini .bot-summary-line>span:not(.state-dot){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mini .bot-detail{font-size:10.5px;line-height:1.45;margin-top:5px;max-height:52px}.mini .progress{height:3px;margin-top:8px}.mini .bot-controls{margin-top:8px;gap:5px}.mini .bot-controls button{padding:5px 10px;font-size:10px;white-space:normal;text-align:left}
      .tips-view{display:flex;flex-direction:column;gap:12px}.tips-view .media-heading{margin:0}
      .tips-meta{display:flex;align-items:center;gap:10px}.tips-bar{flex:1;height:4px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}.tips-bar>div{height:100%;border-radius:inherit;background:var(--accent);transition:width .25s}.tips-count{font-size:10.5px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
      .tips-auto{padding:4px 10px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.04);font-size:10px;color:var(--muted)}.tips-auto[aria-pressed=true]{background:rgba(243,242,239,.14);border-color:var(--line-strong);color:var(--text)}
      .tips-chips{display:flex;flex-wrap:wrap;gap:6px}.tip-chip{position:relative;display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.035);font-size:11px;font-weight:550;color:var(--muted)}.tip-chip:hover{background:rgba(255,255,255,.08);color:var(--text)}.tip-chip[aria-current=true]{background:var(--accent);border-color:var(--accent);color:var(--ink);font-weight:650}.tip-unread-dot{width:5px;height:5px;border-radius:50%;background:var(--accent);flex:none}
      .tip-card{display:flex;flex-direction:column;gap:12px;padding:18px;border:1px solid var(--line);border-radius:20px;background:rgba(255,255,255,.045)}
      .tip-card-eyebrow{display:flex;align-items:center;gap:8px;font-size:10.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;font-weight:600}.tip-card-icon{display:grid;place-items:center;width:24px;height:24px;border-radius:8px;background:rgba(255,255,255,.08);color:var(--text)}.tip-card-icon svg{width:14px;height:14px}.tip-kbd{margin-left:auto;padding:2px 7px;border:1px solid var(--line-strong);border-radius:6px;background:rgba(255,255,255,.05);font:600 10px/1.2 ui-monospace,monospace;color:var(--text);text-transform:none;letter-spacing:0}
      .tip-card h4{margin:0;font-size:16px;font-weight:600;letter-spacing:-.02em;line-height:1.25}.tip-card p{margin:0;font-size:12px;line-height:1.65;color:#c3c5cc}
      .tip-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:4px}.tip-actions .secondary{min-height:32px;padding:6px 12px}.tip-btn-main{min-height:32px;padding:6px 14px;border:0;border-radius:999px;background:var(--accent);color:var(--ink);font-size:11px;font-weight:650}.tip-btn-main:hover{background:#fff}
      .tip-pager{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:4px}.tip-nav{display:flex;align-items:center;gap:4px}.tip-nav .icon{width:30px;height:30px;flex-basis:30px}.tip-pos{min-width:44px;text-align:center;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
      .tip-shortcuts{display:flex;flex-wrap:wrap;gap:6px 12px;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.02);font-size:10.5px;color:var(--muted)}.tip-shortcuts span{display:inline-flex;align-items:center;gap:5px}.tip-shortcuts kbd{padding:1px 5px;border:1px solid var(--line);border-radius:5px;background:rgba(255,255,255,.05);color:var(--text);font:600 9.5px/1.3 ui-monospace,monospace}
      .coach-layer{position:fixed;inset:0;z-index:4;pointer-events:none}
      .coach-ring{position:fixed;border-radius:16px;border:1.5px solid rgba(243,242,239,.82);box-shadow:0 0 0 4px rgba(243,242,239,.14),0 0 24px rgba(243,242,239,.22);pointer-events:none;transition:left .22s,top .22s,width .22s,height .22s}
      .coach-card{position:fixed;width:min(288px,calc(100vw - 24px));padding:15px 16px;border-radius:20px;display:flex;flex-direction:column;gap:9px;animation:coach-in .24s cubic-bezier(.22,1,.36,1)}
      @keyframes coach-in{from{opacity:0;transform:scale(.96) translateY(4px)}to{opacity:1;transform:none}}
      .coach-head{display:flex;align-items:center;gap:7px}.coach-eyebrow{display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:650;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}.coach-eyebrow svg{width:13px;height:13px;color:var(--text)}
      .coach-more-wrap{position:relative;margin-left:auto}.coach-more-btn{width:24px;height:24px;padding:0;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--muted);font-size:13px;line-height:1}.coach-more-btn:hover{background:rgba(255,255,255,.08);color:var(--text)}
      .coach-pop{position:absolute;top:28px;right:0;min-width:154px;padding:5px;border:1px solid var(--line-strong);border-radius:14px;background:rgba(24,26,31,.96);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:0 12px 32px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:2px;z-index:2}.coach-pop[hidden]{display:none}.coach-pop button{justify-content:flex-start;width:100%;padding:7px 10px;border:0;border-radius:9px;background:transparent;font-size:11px;text-align:left;color:var(--text)}.coach-pop button:hover{background:rgba(243,242,239,.94);color:var(--ink)}
      .coach-title{margin:0;font-size:14px;font-weight:600;letter-spacing:-.015em;line-height:1.3}.coach-body{margin:0;font-size:11.5px;line-height:1.55;color:#b8bac2}
      .coach-foot{display:flex;justify-content:flex-end;gap:7px;margin-top:2px}.coach-foot .secondary{min-height:30px;padding:5px 12px;font-size:11px}.coach-foot .tip-btn-main{min-height:30px;padding:5px 13px}
      .menu-body,.media-view>.media-grid,.bot-detail,.mini{scrollbar-width:thin;scrollbar-color:#3a3d45 #141518}.menu-body:hover,.media-view>.media-grid:hover,.bot-detail:hover,.mini:hover{scrollbar-color:#525661 #141518}
      @supports selector(::-webkit-scrollbar){
        .menu-body,.media-view>.media-grid,.bot-detail,.mini,.menu-body:hover,.media-view>.media-grid:hover,.bot-detail:hover,.mini:hover{scrollbar-width:auto;scrollbar-color:auto}
        .menu-body::-webkit-scrollbar,.media-grid::-webkit-scrollbar,.bot-detail::-webkit-scrollbar,.mini::-webkit-scrollbar{width:6px;height:6px}
        .menu-body::-webkit-scrollbar-track,.media-grid::-webkit-scrollbar-track,.bot-detail::-webkit-scrollbar-track,.mini::-webkit-scrollbar-track{background:transparent;border-radius:999px;margin-block:6px}
        .menu-body::-webkit-scrollbar-thumb,.media-grid::-webkit-scrollbar-thumb,.bot-detail::-webkit-scrollbar-thumb,.mini::-webkit-scrollbar-thumb{background:#3a3d45;border:1px solid transparent;background-clip:padding-box;border-radius:999px}
        .menu-body::-webkit-scrollbar-thumb:hover,.media-grid::-webkit-scrollbar-thumb:hover,.bot-detail::-webkit-scrollbar-thumb:hover,.mini::-webkit-scrollbar-thumb:hover{background-color:#525661}
        .menu-body::-webkit-scrollbar-thumb:active,.media-grid::-webkit-scrollbar-thumb:active,.bot-detail::-webkit-scrollbar-thumb:active,.mini::-webkit-scrollbar-thumb:active{background-color:#686d7a}
        .menu-body::-webkit-scrollbar-button,.media-grid::-webkit-scrollbar-button,.bot-detail::-webkit-scrollbar-button,.mini::-webkit-scrollbar-button{display:none;width:0;height:0}
        .menu-body::-webkit-scrollbar-corner,.media-grid::-webkit-scrollbar-corner,.bot-detail::-webkit-scrollbar-corner,.mini::-webkit-scrollbar-corner{background:transparent}
      }
      /* The edge handle can sit at any height along either viewport edge. Adapt to
         the actual panel height, so only thumbnails scroll and the save action stays visible. */
      .menu{container-type:size}
      @container(max-height:480px){
        header{margin-bottom:10px}.menu-footnote{margin-top:8px;padding-top:8px}
        .media-heading{margin-bottom:10px}.media-heading h3{font-size:22px;letter-spacing:-.03em}.media-heading button{width:28px;height:28px}
        .tabs{margin-bottom:8px}.tabs button{min-height:28px;padding-block:5px}
        .selection-tools{min-height:28px;margin-bottom:6px}.selection-tools .icon{flex-basis:28px;width:28px;height:28px}
        .media-grid{margin-bottom:8px}.media-footer{padding-top:8px}.quality-bar{margin-bottom:8px}.qualities button{min-height:28px;padding-block:4px}.primary{min-height:38px;padding-block:8px}
        .home-heading{font-size:28px;letter-spacing:-.035em}.home-subtitle{margin-bottom:14px}.home-card{min-height:84px;padding:12px;gap:8px}.home-card[data-kind=download]{min-height:76px;padding:12px}
      }
      @media(forced-colors:active){.menu-body,.media-view>.media-grid,.bot-detail,.mini{scrollbar-color:auto}.source-indicator{background:Highlight}.source-tabs button[aria-selected=true]{color:HighlightText}.media-card:has(input:checked){border-color:Highlight}.primary{background:ButtonFace;color:ButtonText;border-color:ButtonText}}
      @media(prefers-reduced-motion:reduce){*,*:after{animation:none!important;transition:none!important}button svg{transform:none!important}}
      @media(max-height:580px){.menu{padding:18px}header{margin-bottom:14px}.home-heading{font-size:30px}.home-subtitle{margin-bottom:14px}.home-card{min-height:90px}.menu-footnote{margin-top:10px;padding-top:9px}.media-heading{margin-bottom:12px}.media-heading h3{font-size:24px}}
    </style><div class="liquid-stage" aria-hidden="true" hidden><div class="liquid-glass"></div><svg class="liquid-rim" aria-hidden="true"><defs><linearGradient id="fz-rim-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="rgba(255,255,255,.54)"/><stop offset="48%" stop-color="rgba(255,255,255,.18)"/><stop offset="100%" stop-color="rgba(255,255,255,.34)"/></linearGradient></defs><path class="liquid-rim-path" fill="none" stroke="url(#fz-rim-grad)" stroke-width="1.25" stroke-linejoin="round"/></svg></div><div class="mini-liquid" aria-hidden="true" hidden><div class="liquid-glass mini-glass"></div><svg class="liquid-rim mini-rim" aria-hidden="true"><path class="mini-rim-path" fill="none" stroke="url(#fz-rim-grad)" stroke-width="1.25" stroke-linejoin="round"/></svg></div><section class="menu" role="dialog" aria-label="FlowZero Bot" hidden></section><section class="mini" aria-label="Tiến trình tải" hidden></section><button class="edge-handle" type="button" data-side="right" aria-label="Mở FlowZero (Alt+B)" aria-expanded="false" title="FlowZero · bấm để mở (Alt+B) · kéo để đổi vị trí"><span class="edge-icon" aria-hidden="true">${icon("spark")}</span><span class="edge-label">FlowZero</span><span class="edge-badge" hidden></span><span class="edge-pulse" aria-hidden="true"></span></button><div class="coach-layer" hidden><div class="coach-ring" aria-hidden="true"></div><aside class="coach-card" role="dialog" aria-label="Mẹo FlowZero"></aside></div>`;
    document.body.append(host);
    const edgeHandle=root.querySelector(".edge-handle"),menu=root.querySelector(".menu"),mini=root.querySelector(".mini"),badge=root.querySelector(".edge-badge");
    const liquidStage=root.querySelector(".liquid-stage"),liquidGlass=root.querySelector(".liquid-glass"),liquidRimPath=root.querySelector(".liquid-rim-path");
    const miniLiquid=root.querySelector(".mini-liquid"),miniGlass=root.querySelector(".mini-glass"),miniRimPath=root.querySelector(".mini-rim-path");
    const coachLayer=root.querySelector(".coach-layer"),coachRing=root.querySelector(".coach-ring"),coachCard=root.querySelector(".coach-card");
    const Tips=globalThis.FlowZeroBotTips;
    const Contact=globalThis.FlowZeroBotContact;
    const I18n=globalThis.FlowZeroI18n;
    const t=(key,vars,fb)=>I18n?I18n.t(key,vars):fb;
    mini.setAttribute("aria-label",t("ui.progressAria",null,"Tiến độ lưu media"));
    coachCard.setAttribute("aria-label",t("ui.tipsHeading",null,"Mẹo sử dụng"));
    const sourceSegment=rubberSegment(index=>{const f=["all","generated","uploaded"][index];if(f!=="all")noteTipUsed("sourceFilter",true);actions.setFilter(f);});
    const qualitySegment=jellyRadio(index=>actions.setQuality(["1k","2k"][index]));
    const homeHover=cardHoverEffect();
    let viewAnimation=null,viewSelector="",sizeFlipAnim=null,masonryRaf=0,lastGridCols=0,lastVisibleEntries=[],focusContact=false;
    let expanded=false,menuPosition=null,panelGesture=null,layoutTouched=false,destroyed=false,pointerPoint=null,pinned=false;
    let morphRaf=0,morphState=null,closing=false,pendingFocus=false;
    let tipsState=Tips?Tips.normalizeState(null):null,tipsLoaded=false,tipIndex=0,coach=null,tipTimer=0;
    const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
    const reducedMotion=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
    let state={enabled:true,mode:false,selected:0,quality:"2k",items:[],queueId:null,running:false,paused:false},open=false,tab="home",signature="",drag=null,ignoreClick=false,edge={side:"right",y:null},returnTab="home",content=null,footer=null,previousView="",notice=globalThis.FlowZeroBotStatus.notice;
    const cardCache=new Map();
    function button(text,action,options={}){
      const el=document.createElement("button");el.type="button";el.dataset.action=options.key||text;el.disabled=!!options.disabled;el.className=options.className||"";
      if(options.icon)el.innerHTML=icon(options.icon);
      if(text){const span=document.createElement("span");span.textContent=text;el.append(span);}el.addEventListener("click",action);return el;
    }
    function openExternal(url){
      if(!url||(Contact&&!Contact.isSafeExternalUrl(url)))return;
      window.open(url,"_blank","noopener,noreferrer");
    }
    async function copyText(text){
      if(!text)return false;
      try{await navigator.clipboard.writeText(text);return true;}catch{}
      try{
        const ta=document.createElement("textarea");ta.value=text;ta.style.cssText="position:fixed;opacity:0;pointer-events:none";
        document.body.append(ta);ta.select();const ok=document.execCommand("copy");ta.remove();return ok;
      }catch{return false;}
    }
    function targetPanelBox(){
      const handleY=Number.isFinite(edge.y)?clamp(edge.y,16,Math.max(16,innerHeight-62)):Math.round(innerHeight*.5-23);
      const availableWidth=Math.max(1,innerWidth-24),availableHeight=Math.max(1,innerHeight-24);
      if(expanded){
        const width=clamp(Math.round(innerWidth*.82),Math.min(680,availableWidth),Math.min(1040,availableWidth));
        const height=clamp(Math.round(innerHeight*.84),Math.min(600,availableHeight),Math.min(820,availableHeight));
        return {handleY,width,height,left:Math.round((innerWidth-width)/2),top:Math.round((innerHeight-height)/2)};
      }
      const width=clamp(400,Math.min(368,availableWidth),availableWidth);
      const height=clamp(640,Math.min(580,availableHeight),availableHeight);
      const edgeMargin=innerWidth>=600?46:16;
      const defaultLeft=edge.side==="left"?edgeMargin:innerWidth-width-edgeMargin;
      const defaultTop=clamp(handleY+23-height/2,12,Math.max(12,innerHeight-height-12));
      return {handleY,width,height,left:clamp(menuPosition?.x??defaultLeft,12,Math.max(12,innerWidth-width-12)),top:clamp(menuPosition?.y??defaultTop,12,Math.max(12,innerHeight-height-12))};
    }
    function mediaColCount(panelW=menu.clientWidth||(expanded?Math.round(innerWidth*.82):400)){
      if(!expanded)return 2;
      if(panelW>=820)return 4;
      if(panelW>=560)return 3;
      return 2;
    }
    function place(){
      const box=targetPanelBox();
      edgeHandle.dataset.side=edge.side==="left"?"left":"right";
      edgeHandle.style.top=box.handleY+"px";
      menu.classList.toggle("is-expanded",expanded);
      menu.style.right="auto";menu.style.left=box.left+"px";
      menu.style.width=box.width+"px";
      menu.style.height=box.height+"px";menu.style.maxHeight=box.height+"px";
      menu.style.bottom="auto";menu.style.top=box.top+"px";
      menu.style.transformOrigin="center center";
      if(open&&tab==="media"&&lastVisibleEntries.length&&mediaColCount(box.width)!==lastGridCols)relayoutMediaMasonry();
      const miniWidth=Math.max(140,Math.min(248,innerWidth-68));
      const miniLeft=edge.side==="left"?clamp(44,12,Math.max(12,innerWidth-miniWidth-12)):clamp(innerWidth-44-miniWidth,12,Math.max(12,innerWidth-miniWidth-12));
      const miniHeight=mini.offsetHeight||46;
      const miniTop=clamp(box.handleY+23-miniHeight/2,12,Math.max(12,innerHeight-miniHeight-12));
      mini.style.left=miniLeft+"px";mini.style.right="auto";
      mini.style.top=miniTop+"px";mini.style.bottom="auto";
      syncMiniLiquid();
      placeCoach();
    }
    function persistTips(){
      if(Tips&&tipsState)chrome.storage.local.set({[Tips.STORAGE_KEY]:tipsState}).catch(()=>{});
    }
    function currentUsage(){
      return {pinned,mode:!!state.mode,folderName:state.folderName||""};
    }
    function noteTipUsed(id,silent=false){
      if(!Tips||!tipsState)return;
      const next=Tips.markUsed(tipsState,id);
      if(next===tipsState)return;
      tipsState=next;
      if(coach&&!coach.preview&&coach.id===id){
        tipsState=Tips.markSeen(tipsState,id);
        coach=null;renderCoach();
      }
      persistTips();
      if(!silent){signature="";render();}
    }
    function resolveCoachAnchor(anchors){
      for(const id of anchors||["edge-handle"]){
        let el=null;
        if(id==="edge-handle")el=!edgeHandle.hidden?edgeHandle:null;
        else if(id==="header-pin")el=open?menu.querySelector('header [data-action="pin"]'):null;
        else if(id==="header-settings")el=open?menu.querySelector('header [data-action="settings"]'):null;
        else if(id==="header-select")el=document.getElementById("flowzero-project-select");
        else if(id==="card-download"){
          for(const cand of document.querySelectorAll(".flowzero-main-btn")){
            const r=cand.getBoundingClientRect();
            if(r.width>1&&r.height>1&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth){el=cand;break;}
          }
        }
        if(el&&el.isConnected){const r=el.getBoundingClientRect();if(r.width>1&&r.height>1)return {el,rect:r};}
      }
      if(!edgeHandle.hidden){const r=edgeHandle.getBoundingClientRect();if(r.width>1&&r.height>1)return {el:edgeHandle,rect:r};}
      return null;
    }
    function placeCoach(){
      if(!coach||!state.enabled){coachLayer.hidden=true;return;}
      const found=resolveCoachAnchor(coach.anchors);
      if(!found){coachLayer.hidden=true;return;}
      coachLayer.hidden=false;
      const r=found.rect,pad=4;
      coachRing.style.left=(r.left-pad)+"px";coachRing.style.top=(r.top-pad)+"px";
      coachRing.style.width=(r.width+pad*2)+"px";coachRing.style.height=(r.height+pad*2)+"px";
      coachRing.style.borderRadius=found.el===edgeHandle?(edge.side==="left"?"0 16px 16px 0":"16px 0 0 16px"):"16px";
      const cw=coachCard.offsetWidth||280,ch=coachCard.offsetHeight||140,gap=14;
      const nearTop=r.top<110&&r.right<innerWidth-90;
      let cx,cy;
      if(nearTop){
        cx=clamp(r.left,12,Math.max(12,innerWidth-cw-12));
        cy=clamp(r.bottom+gap,12,Math.max(12,innerHeight-ch-12));
      }else if(r.left>innerWidth/2){
        cx=clamp(r.left-cw-gap,12,Math.max(12,innerWidth-cw-12));
        cy=clamp(r.top+r.height/2-ch/2,12,Math.max(12,innerHeight-ch-12));
      }else{
        cx=clamp(r.right+gap,12,Math.max(12,innerWidth-cw-12));
        cy=clamp(r.top+r.height/2-ch/2,12,Math.max(12,innerHeight-ch-12));
      }
      coachCard.style.left=cx+"px";coachCard.style.top=cy+"px";
    }
    function dismissCoach(markRead=true){
      if(!coach)return;
      const prev=coach;coach=null;
      if(markRead&&Tips&&tipsState){
        if(prev.id==="onboard")tipsState=Tips.markOnboarded(tipsState);
        else if(!prev.preview)tipsState=Tips.markSeen(tipsState,prev.id);
        persistTips();
      }
      renderCoach();signature="";render();
    }
    function runTipAction(action){
      if(!action)return;
      if(action.kind==="pin"){setPinned(true);if(!open)setOpen(true);}
      else if(action.kind==="tab"){tab=action.tab||"media";if(!open)setOpen(true);else{render();place();}}
      else if(action.kind==="settings"){returnTab=tab;tab="settings";if(!open)setOpen(true);else{render();place();}}
      else if(action.kind==="toggleSelectMode"){actions.toggleSelectMode?.();if(open)setOpen(false);}
      else if(action.kind==="tips"){const idx=Tips?Tips.TIPS.findIndex(t=>t.id===action.tipId):-1;if(idx>=0)tipIndex=idx;returnTab=tab==="tips"?returnTab:tab;tab="tips";if(!open)setOpen(true);else{render();place();}}
      else if(action.kind==="close"){if(open)setOpen(false);}
    }
    function showTipCoach(tip,preview=false){
      if(!tip)return;
      const loc=Tips?.localizeTip?Tips.localizeTip(tip):tip;
      const secs=Tips?.getSections?Tips.getSections():Tips?.SECTIONS;
      const sec=secs?.find(s=>s.id===loc.section)?.label||t("ui.tipGenericSection",null,"Mẹo");
      coach={id:loc.id,preview,eyebrow:sec,icon:loc.icon,title:loc.title,body:loc.body,actionLabel:loc.actionLabel,action:loc.action,anchors:loc.anchors};
      renderCoach();placeCoach();
    }
    function showOnboardingCoach(){
      coach={id:"onboard",preview:false,eyebrow:t("coach.onboardEyebrow",null,"Bắt đầu nhanh"),icon:"spark",title:t("coach.onboardTitle",null,"Thanh FlowZero mới"),body:t("coach.onboardBody",null,"Nằm gọn ở mép màn hình — bấm hoặc nhấn Alt+B để mở, kéo dọc mép hoặc kéo sang mép đối diện tùy ý."),actionLabel:t("coach.onboardAction",null,"Xem mẹo"),action:{kind:"tips"},anchors:["edge-handle"]};
      renderCoach();placeCoach();
    }
    function scheduleAutoCoach(){
      clearTimeout(tipTimer);tipTimer=0;
      if(!Tips||!tipsLoaded||!tipsState||!state.enabled||open||coach||state.running||notice?.busy||state.queueId||destroyed)return;
      if(!tipsState.onboarded){
        tipTimer=setTimeout(()=>{tipTimer=0;if(!open&&!coach&&state.enabled&&!state.running&&!notice?.busy&&!state.queueId&&!tipsState.onboarded)showOnboardingCoach();},Tips.ONBOARD_DELAY_MS);
        return;
      }
      if(!tipsState.autoShow)return;
      tipTimer=setTimeout(()=>{
        tipTimer=0;
        if(open||coach||!state.enabled||state.running||notice?.busy||state.queueId||!tipsState.autoShow)return;
        const pick=Tips.pickDailyTip(tipsState,currentUsage());
        if(!pick)return;
        if(tipsState.pinnedTip!==pick.id){tipsState=Tips.pinDailyTip(tipsState,pick.id);persistTips();}
        showTipCoach(pick,false);
      },Tips.INLINE_DELAY_MS);
    }
    function renderCoach(){
      coachCard.replaceChildren();
      if(!coach||!state.enabled){coachLayer.hidden=true;return;}
      const head=document.createElement("div");head.className="coach-head";
      const eye=document.createElement("span");eye.className="coach-eyebrow";eye.innerHTML=icon(coach.icon||"spark");
      const eyeTxt=document.createElement("span");eyeTxt.textContent=coach.eyebrow;eye.append(eyeTxt);head.append(eye);
      const wrap=document.createElement("div");wrap.className="coach-more-wrap";
      const pop=document.createElement("div");pop.className="coach-pop";pop.hidden=true;
      const more=button("···",()=>{pop.hidden=!pop.hidden;},{className:"coach-more-btn",key:"coach-more"});more.setAttribute("aria-label",t("coach.moreAria",null,"Tùy chọn mẹo"));
      pop.append(button(t("coach.viewAll",null,"Xem tất cả mẹo"),()=>{const id=coach.id;dismissCoach(true);runTipAction({kind:"tips",tipId:id==="onboard"?null:id});},{key:"coach-all"}));
      if(coach.id!=="onboard"&&!coach.preview&&tipsState?.autoShow){
        pop.append(button(t("coach.turnOffAuto",null,"Tắt gợi ý tự động"),()=>{tipsState=Tips.setAutoShow(tipsState,false);persistTips();dismissCoach(false);},{key:"coach-off"}));
      }
      wrap.append(more,pop);head.append(wrap);coachCard.append(head);
      const tEl=document.createElement("h4");tEl.className="coach-title";tEl.textContent=coach.title;
      const b=document.createElement("p");b.className="coach-body";b.textContent=coach.body;
      coachCard.append(tEl,b);
      const foot=document.createElement("div");foot.className="coach-foot";
      foot.append(button(t("coach.gotIt",null,"Đã hiểu"),()=>dismissCoach(true),{className:coach.action&&coach.action.kind!=="close"?"secondary":"tip-btn-main",key:"coach-done"}));
      if(coach.action&&coach.action.kind!=="close"){
        foot.append(button(coach.actionLabel,()=>{const act=coach.action;dismissCoach(true);runTipAction(act);},{className:"tip-btn-main",key:"coach-act"}));
      }
      coachCard.append(foot);
      coachLayer.hidden=false;
      placeCoach();
    }
    function syncMiniLiquid(){
      const active=!mini.hidden&&!open&&!morphState&&!edgeHandle.hidden&&state.enabled;
      if(!active){
        miniLiquid.hidden=true;miniGlass.style.clipPath="";miniRimPath.setAttribute("d","");
        mini.classList.remove("is-mini-joined");edgeHandle.classList.remove("is-mini-joined");
        return;
      }
      mini.classList.add("is-mini-joined");edgeHandle.classList.add("is-mini-joined");
      const mRect=mini.getBoundingClientRect(),hRect=handleAnchor();
      if(mRect.width<1||mRect.height<1){
        miniLiquid.hidden=true;miniGlass.style.clipPath="";miniRimPath.setAttribute("d","");
        mini.classList.remove("is-mini-joined");edgeHandle.classList.remove("is-mini-joined");
        return;
      }
      const d=buildLiquidPath({x:mRect.left,y:mRect.top,w:mRect.width,h:mRect.height,r:18},{x:hRect.left,y:hRect.top,w:hRect.width,h:hRect.height,r:15},edge.side,36);
      miniGlass.style.clipPath=`path("${d}")`;
      miniRimPath.setAttribute("d",d);
      miniLiquid.hidden=false;
    }
    function handleAnchor(){
      if(!edgeHandle.hidden){
        const r=edgeHandle.getBoundingClientRect();
        if(r.width>1&&r.height>1)return {left:r.left,top:r.top,width:r.width,height:r.height};
      }
      const handleY=Number.isFinite(edge.y)?clamp(edge.y,16,Math.max(16,innerHeight-62)):Math.round(innerHeight*.5-23);
      const width=38,height=46,left=edge.side==="left"?0:innerWidth-width;
      return {left,top:handleY,width,height};
    }
    function roundedRectPath(x,y,w,h,rL,rR){
      const rl=Math.max(0,Math.min(rL,w/2,h/2)),rr=Math.max(0,Math.min(rR,w/2,h/2));
      const x1=x+w,y1=y+h;
      return `M${(x+rl).toFixed(1)},${y.toFixed(1)} L${(x1-rr).toFixed(1)},${y.toFixed(1)} `
        +(rr?`Q${x1.toFixed(1)},${y.toFixed(1)} ${x1.toFixed(1)},${(y+rr).toFixed(1)} `:`L${x1.toFixed(1)},${y.toFixed(1)} `)
        +`L${x1.toFixed(1)},${(y1-rr).toFixed(1)} `
        +(rr?`Q${x1.toFixed(1)},${y1.toFixed(1)} ${(x1-rr).toFixed(1)},${y1.toFixed(1)} `:`L${x1.toFixed(1)},${y1.toFixed(1)} `)
        +`L${(x+rl).toFixed(1)},${y1.toFixed(1)} `
        +(rl?`Q${x.toFixed(1)},${y1.toFixed(1)} ${x.toFixed(1)},${(y1-rl).toFixed(1)} `:`L${x.toFixed(1)},${y1.toFixed(1)} `)
        +`L${x.toFixed(1)},${(y+rl).toFixed(1)} `
        +(rl?`Q${x.toFixed(1)},${y.toFixed(1)} ${(x+rl).toFixed(1)},${y.toFixed(1)} `:`L${x.toFixed(1)},${y.toFixed(1)} `)
        +"Z";
    }
    function buildLiquidPath(m,h,side,mergeDist=36){
      if(h.w<=1.5)return roundedRectPath(m.x,m.y,m.w,m.h,m.r,m.r);
      const gap=side==="right"?h.x-(m.x+m.w):m.x-(h.x+h.w);
      const hCy=h.y+h.h/2,mCy=m.y+m.h/2;
      if(gap>=mergeDist||Math.abs(hCy-mCy)>m.h/2+h.h/2+mergeDist){
        return roundedRectPath(m.x,m.y,m.w,m.h,m.r,m.r)+" "+roundedRectPath(h.x,h.y,h.w,h.h,side==="right"?h.r:0,side==="left"?h.r:0);
      }
      const u=clamp(1-gap/mergeDist,0,1),s=u*u*(3-2*u);
      const rm=Math.min(m.r,m.w/2,m.h/2),rh=Math.min(h.r,h.w/2,h.h/2);
      const f=v=>v.toFixed(1);
      if(side==="right"){
        if(m.x+m.w>=h.x+h.w-2)return roundedRectPath(m.x,m.y,Math.max(m.w,h.x+h.w-m.x),m.h,m.r,0);
        const xM=m.x+m.w,xH=Math.max(xM+2,Math.min(h.x+rh,h.x+h.w-1)),span=xH-xM;
        const yMTop=clamp(h.y-s*16,m.y+rm,Math.max(m.y+rm,m.y+m.h-rm-4));
        const yMBot=clamp(h.y+h.h+s*16,Math.min(yMTop+4,m.y+m.h-rm),m.y+m.h-rm);
        const waistHalf=h.h*.5*(.14+.72*s);
        const yWaistTop=Math.max(yMTop,Math.min(h.y+h.h*.45,hCy-waistHalf));
        const yWaistBot=Math.min(yMBot,Math.max(h.y+h.h*.55,hCy+waistHalf));
        const cxH=xH-span*.38,hR=h.x+h.w;
        return `M${f(m.x+rm)},${f(m.y)} L${f(xM-rm)},${f(m.y)} Q${f(xM)},${f(m.y)} ${f(xM)},${f(m.y+rm)} L${f(xM)},${f(yMTop)} `
          +`C${f(xM)},${f(yWaistTop)} ${f(cxH)},${f(h.y)} ${f(xH)},${f(h.y)} `
          +`L${f(hR)},${f(h.y)} L${f(hR)},${f(h.y+h.h)} L${f(xH)},${f(h.y+h.h)} `
          +`C${f(cxH)},${f(h.y+h.h)} ${f(xM)},${f(yWaistBot)} ${f(xM)},${f(yMBot)} `
          +`L${f(xM)},${f(m.y+m.h-rm)} Q${f(xM)},${f(m.y+m.h)} ${f(xM-rm)},${f(m.y+m.h)} L${f(m.x+rm)},${f(m.y+m.h)} `
          +`Q${f(m.x)},${f(m.y+m.h)} ${f(m.x)},${f(m.y+m.h-rm)} L${f(m.x)},${f(m.y+rm)} Q${f(m.x)},${f(m.y)} ${f(m.x+rm)},${f(m.y)} Z`;
      }
      if(m.x<=h.x+2)return roundedRectPath(h.x,m.y,Math.max(m.w,m.x+m.w-h.x),m.h,0,m.r);
      const xM=m.x,xH=Math.min(xM-2,Math.max(h.x+h.w-rh,h.x+1)),span=xM-xH;
      const yMTop=clamp(h.y-s*16,m.y+rm,Math.max(m.y+rm,m.y+m.h-rm-4));
      const yMBot=clamp(h.y+h.h+s*16,Math.min(yMTop+4,m.y+m.h-rm),m.y+m.h-rm);
      const waistHalf=h.h*.5*(.14+.72*s);
      const yWaistTop=Math.max(yMTop,Math.min(h.y+h.h*.45,hCy-waistHalf));
      const yWaistBot=Math.min(yMBot,Math.max(h.y+h.h*.55,hCy+waistHalf));
      const cxH=xH+span*.38,hL=h.x;
      return `M${f(xM+rm)},${f(m.y)} L${f(xM+m.w-rm)},${f(m.y)} Q${f(xM+m.w)},${f(m.y)} ${f(xM+m.w)},${f(m.y+rm)} `
        +`L${f(xM+m.w)},${f(m.y+m.h-rm)} Q${f(xM+m.w)},${f(m.y+m.h)} ${f(xM+m.w-rm)},${f(m.y+m.h)} `
        +`L${f(xM+rm)},${f(m.y+m.h)} Q${f(xM)},${f(m.y+m.h)} ${f(xM)},${f(m.y+m.h-rm)} L${f(xM)},${f(yMBot)} `
        +`C${f(xM)},${f(yWaistBot)} ${f(cxH)},${f(h.y+h.h)} ${f(xH)},${f(h.y+h.h)} `
        +`L${f(hL)},${f(h.y+h.h)} L${f(hL)},${f(h.y)} L${f(xH)},${f(h.y)} `
        +`C${f(cxH)},${f(h.y)} ${f(xM)},${f(yWaistTop)} ${f(xM)},${f(yMTop)} `
        +`L${f(xM)},${f(m.y+rm)} Q${f(xM)},${f(m.y)} ${f(xM+rm)},${f(m.y)} Z`;
    }
    function clearMenuChildStyles(){
      for(const el of menu.children){el.style.opacity="";el.style.transform="";}
    }
    function stopPanelMotion(){
      if(morphRaf){cancelAnimationFrame(morphRaf);morphRaf=0;}
      sizeFlipAnim?.cancel();sizeFlipAnim=null;
      morphState=null;closing=false;pendingFocus=false;
      liquidStage.hidden=true;liquidGlass.style.clipPath="";liquidRimPath.setAttribute("d","");
      menu.classList.remove("is-glass-morph","is-closing");
      menu.style.pointerEvents="";
      clearMenuChildStyles();
      syncMiniLiquid();
    }
    function stepMorph(now){
      if(!morphState){morphRaf=0;return;}
      const dt=clamp((now-morphState.last)/1000,.001,.032);
      morphState.last=now;
      const {ch,cfg,hRect,mRect,opening}=morphState,h=dt/2;
      for(const key of ["x","y","w","h","hw"]){
        const c=ch[key],{k,zeta}=cfg[key],d=2*zeta*Math.sqrt(k);
        for(let s=0;s<2;s++){
          const a=-k*(c.v-c.t)-d*c.vel;
          c.vel+=a*h;c.v+=c.vel*h;
        }
      }
      const w=Math.max(24,ch.w.v),he=Math.max(24,ch.h.v);
      const prog=clamp((w-hRect.width)/Math.max(1,mRect.width-hRect.width),0,1);
      if(opening&&prog>.22)ch.hw.t=0;
      const hW=Math.max(0,ch.hw.v);
      const hBox={x:edge.side==="left"?0:innerWidth-hW,y:hRect.top,w:hW,h:hRect.height,r:15};
      const mBox={x:ch.x.v,y:ch.y.v,w,h:he,r:16+10*prog};
      const d=buildLiquidPath(mBox,hBox,edge.side,36);
      liquidGlass.style.clipPath=`path("${d}")`;
      liquidRimPath.setAttribute("d",d);
      const alpha=opening?clamp((prog-.35)/.50,0,1):clamp((prog-.68)/.32,0,1);
      const scale=(.96+.04*alpha).toFixed(4);
      for(const el of menu.children){
        el.style.opacity=alpha.toFixed(3);
        el.style.transform=alpha<.999?`scale(${scale})`:"";
      }
      const done=["x","y","w","h","hw"].every(key=>Math.abs(ch[key].v-ch[key].t)<.5&&Math.abs(ch[key].vel)<3)||now-morphState.started>720;
      if(done){
        morphRaf=0;morphState=null;closing=false;
        liquidStage.hidden=true;liquidGlass.style.clipPath="";liquidRimPath.setAttribute("d","");
        menu.classList.remove("is-glass-morph","is-closing");
        clearMenuChildStyles();
        menu.hidden=!open;
        updateEdgeHandle();
        if(pendingFocus&&!open&&!state.running&&!edgeHandle.hidden)edgeHandle.focus({preventScroll:true});
        pendingFocus=false;
        return;
      }
      morphRaf=requestAnimationFrame(stepMorph);
    }
    function animatePanel(opening,focus=false){
      if(reducedMotion()||!state.enabled){
        stopPanelMotion();
        menu.hidden=!opening;
        edgeHandle.hidden=opening||!state.enabled;
        edgeHandle.setAttribute("aria-hidden",String(opening||!state.enabled));
        if(focus&&!opening&&!state.running&&!edgeHandle.hidden)edgeHandle.focus({preventScroll:true});
        return;
      }
      const hRect=handleAnchor();
      menu.hidden=false;
      const mRect=menu.getBoundingClientRect();
      if(mRect.width<1||mRect.height<1){
        stopPanelMotion();
        menu.hidden=!opening;
        edgeHandle.hidden=opening||!state.enabled;
        edgeHandle.setAttribute("aria-hidden",String(opening||!state.enabled));
        if(focus&&!opening&&!state.running&&!edgeHandle.hidden)edgeHandle.focus({preventScroll:true});
        return;
      }
      const from=morphState?{
        x:morphState.ch.x.v,y:morphState.ch.y.v,w:morphState.ch.w.v,h:morphState.ch.h.v,hw:morphState.ch.hw.v,
        vx:morphState.ch.x.vel,vy:morphState.ch.y.vel,vw:morphState.ch.w.vel,vh:morphState.ch.h.vel,vhw:morphState.ch.hw.vel
      }:opening?{x:hRect.left,y:hRect.top,w:hRect.width,h:hRect.height,hw:hRect.width,vx:0,vy:0,vw:0,vh:0,vhw:0}:{x:mRect.left,y:mRect.top,w:mRect.width,h:mRect.height,hw:0,vx:0,vy:0,vw:0,vh:0,vhw:0};
      const target=opening?{x:mRect.left,y:mRect.top,w:mRect.width,h:mRect.height,hw:hRect.width}:{x:hRect.left,y:hRect.top,w:hRect.width,h:hRect.height,hw:hRect.width};
      const cfg=opening?{x:{k:260,zeta:.76},y:{k:250,zeta:.78},w:{k:280,zeta:.72},h:{k:220,zeta:.74},hw:{k:260,zeta:.90}}:{x:{k:360,zeta:.96},y:{k:350,zeta:.96},w:{k:340,zeta:.96},h:{k:400,zeta:.96},hw:{k:320,zeta:.88}};
      morphState={
        opening,hRect,mRect,cfg,last:performance.now(),started:performance.now(),
        ch:{
          x:{v:from.x,t:target.x,vel:from.vx},
          y:{v:from.y,t:target.y,vel:from.vy},
          w:{v:from.w,t:target.w,vel:from.vw},
          h:{v:from.h,t:target.h,vel:from.vh},
          hw:{v:from.hw,t:target.hw,vel:from.vhw}
        }
      };
      closing=!opening;pendingFocus=!!focus;
      edgeHandle.hidden=true;edgeHandle.setAttribute("aria-hidden","true");
      mini.hidden=true;syncMiniLiquid();
      menu.classList.add("is-glass-morph");
      menu.classList.toggle("is-closing",!opening);
      liquidStage.hidden=false;
      if(!morphRaf)morphRaf=requestAnimationFrame(stepMorph);
    }
    function setExpanded(next){
      const nextExpanded=!!next;
      if(nextExpanded===expanded)return;
      const wasOpen=open&&!menu.hidden;
      const first=wasOpen&&!reducedMotion()?menu.getBoundingClientRect():null;
      endPanelGesture();
      sizeFlipAnim?.cancel();sizeFlipAnim=null;
      expanded=nextExpanded;layoutTouched=true;
      chrome.storage.local.set({flowzero_bot_expanded:expanded}).catch(()=>{});
      noteTipUsed("pinResize",true);
      place();signature="";render();
      if(first){
        const last=menu.getBoundingClientRect();
        if(last.width>1&&last.height>1){
          const dx=(first.left+first.width/2)-(last.left+last.width/2);
          const dy=(first.top+first.height/2)-(last.top+last.height/2);
          const sx=clamp(first.width/last.width,.2,3),sy=clamp(first.height/last.height,.2,3);
          menu.style.transform="";
          sizeFlipAnim=menu.animate(
            [{transform:`translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${sx.toFixed(4)},${sy.toFixed(4)})`},{transform:"none"}],
            {duration:260,easing:"cubic-bezier(.22,1,.36,1)"}
          );
          const anim=sizeFlipAnim;
          anim.finished.then(()=>{if(sizeFlipAnim===anim)sizeFlipAnim=null;}).catch(()=>{});
        }
      }
    }
    function setPinned(next){pinned=!!next;chrome.storage.local.set({flowzero_bot_pinned:pinned}).catch(()=>{});if(pinned)noteTipUsed("pinResize");signature="";render();}
    function setOpen(value,queue=false,focus=false){
      const nextOpen=!!value;
      if(!nextOpen)endPanelGesture();
      if(nextOpen===open&&!closing){menu.hidden=!open;place();render();return;}
      open=nextOpen;
      if(open){
        menu.hidden=false;
        clearTimeout(tipTimer);tipTimer=0;
        if(coach&&!coach.preview)dismissCoach(true);
      }
      edgeHandle.setAttribute("aria-expanded",String(open));
      edgeHandle.setAttribute("aria-label",open?t("ui.toggleCollapse",null,"Thu gọn FlowZero (Alt+B)"):t("ui.toggleOpen",null,"Mở FlowZero (Alt+B)"));
      place();signature="";render();
      animatePanel(open,focus);
      if(!open)scheduleAutoCoach();
      // Moving focus away from Flow can dismiss its native download submenu.
      // While a batch runs, collapsing/expanding only changes presentation.
      if(focus&&open&&!state.running)menu.querySelector(".close")?.focus();
    }
    function render(){
      const focused=root.activeElement?.dataset.action;
      const unread=Tips&&tipsState?Tips.unreadCount(tipsState):0;
      const next=JSON.stringify([state,open,tab,notice,pinned,expanded,tipIndex,unread,tipsState?.autoShow,I18n?.getLocale?.()||"vi",I18n?.getPreference?.()||"auto"]);if(signature===next)return;signature=next;
      const view=tab+":"+(state.originFilter||"all"),scrolls={};
      const oldView=previousView,changedView=!!oldView&&view!==oldView;
      let viewMotion=null;
      if(open&&changedView){
        const [oldTab,oldFilter]=oldView.split(":"),order=["all","generated","uploaded"];
        const direction=oldTab!==tab?(tab==="settings"?1:-1):Math.sign(order.indexOf(state.originFilter||"all")-order.indexOf(oldFilter))||1;
        viewMotion={selector:oldTab!==tab?".menu-body":".media-grid",from:{opacity:.6,transform:`translate3d(${direction*6}px,0,0)`},duration:180};
      }else if(open&&viewAnimation?.playState==="running"){
        const element=menu.querySelector(viewSelector);
        if(element){const style=getComputedStyle(element);viewMotion={selector:viewSelector,from:{opacity:style.opacity,transform:style.transform},
          duration:Math.max(0,viewAnimation.effect.getTiming().duration-Number(viewAnimation.currentTime||0))};}
      }
      viewAnimation?.cancel();viewAnimation=null;
      if(view===previousView)for(const selector of [".menu-body",".media-grid",".rows"])scrolls[selector]=menu.querySelector(selector)?.scrollTop||0;
      previousView=view;
      const reuseMedia=tab==="media"&&content?.isConnected&&content.classList.contains("media-view");
      if(!reuseMedia){if(masonryRaf){cancelAnimationFrame(masonryRaf);masonryRaf=0;}lastVisibleEntries=[];lastGridCols=0;cardCache.clear();sourceSegment.capture(false);qualitySegment.capture(false);}
      homeHover.capture(open&&tab==="home");
      if(!reuseMedia){
      menu.replaceChildren();
      const header=document.createElement("header");header.title=expanded?t("ui.headerExpandedTitle",null,"Menu đang căn giữa Flow"):t("ui.headerDragTitle",null,"Kéo thanh này để di chuyển menu");header.innerHTML=`<span class="brandmark">${icon("spark")}</span><div class="identity"><h2>FlowZero</h2></div><span class="drag-grip" aria-hidden="true"><svg viewBox="0 0 16 20" fill="currentColor"><circle cx="5" cy="5" r="1"/><circle cx="11" cy="5" r="1"/><circle cx="5" cy="10" r="1"/><circle cx="11" cy="10" r="1"/><circle cx="5" cy="15" r="1"/><circle cx="11" cy="15" r="1"/></svg></span>`;
      const tipsBtn=button("",()=>{if(tab==="tips")tab=returnTab;else{returnTab=tab;tab="tips";}render();place();},{className:"icon"+(unread>0?" tips-dot":""),icon:"bulb",key:"tips"});tipsBtn.setAttribute("aria-label",t("ui.tipsAria",null,"Mẹo sử dụng"));tipsBtn.title=t("ui.tipsTitle",null,"Mẹo sử dụng (Alt+H)");tipsBtn.setAttribute("aria-pressed",String(tab==="tips"));header.append(tipsBtn);
      const expandBtn=button("",()=>setExpanded(!expanded),{className:"icon",icon:expanded?"shrink":"expand",key:"expand"});expandBtn.setAttribute("aria-label",expanded?t("ui.shrinkLabel",null,"Thu nhỏ về mặc định"):t("ui.expandLabel",null,"Phóng to căn giữa Flow"));expandBtn.title=expanded?t("ui.shrinkTitle",null,"Thu về cỡ mặc định"):t("ui.expandTitle",null,"Phóng to giữa màn hình");expandBtn.setAttribute("aria-pressed",String(expanded));header.append(expandBtn);
      const pin=button("",()=>setPinned(!pinned),{className:"icon",icon:"pin",key:"pin"});pin.setAttribute("aria-label",pinned?t("ui.unpinAria",null,"Bỏ ghim cửa sổ"):t("ui.pinAria",null,"Ghim cửa sổ"));pin.title=pinned?t("ui.unpinTitle",null,"Bỏ ghim (click ngoài sẽ đóng)"):t("ui.pinTitle",null,"Ghim cửa sổ luôn mở");pin.setAttribute("aria-pressed",String(pinned));header.append(pin);const settings=button("",()=>{if(tab==="settings")tab=returnTab;else{returnTab=tab;tab="settings";}render();place();},{className:"icon"+(state.folderName?"":" settings-dot"),icon:"settings",key:"settings"});
      settings.setAttribute("aria-label",t("ui.settingsAria",null,"Cài đặt bot"));settings.title=t("ui.settingsTitle",null,"Cài đặt");settings.setAttribute("aria-pressed",String(tab==="settings"));header.append(settings);
      const close=button("",()=>setOpen(false),{className:"icon close",icon:"close",key:"close"});close.setAttribute("aria-label",t("ui.closeAria",null,"Thu gọn bot"));header.append(close);menu.append(header);
      footer=null;content=document.createElement("div");content.className="menu-body"+(tab==="media"?" media-view":"");menu.append(content);
      }else{
        const headerEl=menu.querySelector("header");if(headerEl)headerEl.title=expanded?t("ui.headerExpandedTitle",null,"Menu đang căn giữa Flow"):t("ui.headerDragTitle",null,"Kéo thanh này để di chuyển menu");
        const tipsBtn=menu.querySelector('header [data-action="tips"]');if(tipsBtn){tipsBtn.classList.toggle("tips-dot",unread>0);tipsBtn.setAttribute("aria-pressed",String(tab==="tips"));}
        const expandBtn=menu.querySelector('header [data-action="expand"]');if(expandBtn){expandBtn.innerHTML=icon(expanded?"shrink":"expand");expandBtn.setAttribute("aria-pressed",String(expanded));expandBtn.setAttribute("aria-label",expanded?t("ui.shrinkLabel",null,"Thu nhỏ về mặc định"):t("ui.expandLabel",null,"Phóng to căn giữa Flow"));expandBtn.title=expanded?t("ui.shrinkTitle",null,"Thu về cỡ mặc định"):t("ui.expandTitle",null,"Phóng to giữa màn hình");}
        menu.querySelector('header [data-action="settings"]').classList.toggle("settings-dot",!state.folderName);
        const pinBtn=menu.querySelector('header [data-action="pin"]');if(pinBtn){pinBtn.setAttribute("aria-pressed",String(pinned));pinBtn.setAttribute("aria-label",pinned?t("ui.unpinAria",null,"Bỏ ghim cửa sổ"):t("ui.pinAria",null,"Ghim cửa sổ"));pinBtn.title=pinned?t("ui.unpinTitle",null,"Bỏ ghim (click ngoài sẽ đóng)"):t("ui.pinTitle",null,"Ghim cửa sổ luôn mở");}
      }
      if(tab==="tips")renderTips();else if(tab==="settings")renderSettings();else if(tab==="media")renderMedia();else renderHome();
      if(tab==="media"){
        sourceSegment.attach(content.querySelector(".source-tabs"),Math.max(0,["all","generated","uploaded"].indexOf(state.originFilter||"all")),"source-indicator");
        qualitySegment.attach(content.querySelector(".qualities"),Math.max(0,["1k","2k"].indexOf(state.quality)));
      }
      if(tab==="home")homeHover.attach(content.querySelector(".home-grid"));
      if(!reuseMedia){
      const footnote=document.createElement("footer");footnote.className="menu-footnote";
      const platform=document.createElement("span");platform.textContent=t("ui.footnotePlatform",null,"Google Flow · Cục bộ");
      const feedbackBtn=button(t("ui.footnoteFeedback",null,"Góp ý · Liên hệ ↗"),()=>{focusContact=true;if(tab!=="settings")returnTab=tab;tab="settings";render();place();},{className:"footnote-link",key:"contact-link"});
      footnote.append(platform,feedbackBtn);menu.append(footnote);
      }
      updateEdgeHandle();
      for(const [selector,top]of Object.entries(scrolls)){const element=menu.querySelector(selector);if(element)element.scrollTop=top;}
      if(focused)Array.from(menu.querySelectorAll("button")).find(el=>el.dataset.action===focused)?.focus({preventScroll:true});
      if(viewMotion&&viewMotion.duration>0&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
        const element=menu.querySelector(viewMotion.selector);viewSelector=viewMotion.selector;
        if(element)viewAnimation=element.animate([viewMotion.from,{opacity:1,transform:"translate3d(0px,0,0)"}],
          {duration:viewMotion.duration,easing:"cubic-bezier(.22,1,.36,1)"});
      }
    }
    function renderHome(){
      content.classList.add("home-view");
      const title=document.createElement("h3");title.className="home-heading";title.textContent=t("ui.homeTitle",null,"Công cụ\ncủa bạn.");
      const subtitle=document.createElement("p");subtitle.className="home-subtitle";subtitle.textContent=t("ui.homeSubtitle",null,"Chọn một công cụ để bắt đầu.");content.append(title,subtitle);
      const grid=document.createElement("div");grid.className="home-grid";
      const soon=t("ui.comingSoon",null,"Sắp có");
      const features=[
        {kind:"download",title:t("ui.toolBatchTitle",null,"Tải hàng loạt"),subtitle:t("ui.toolBatchSub",null,"Ảnh & video"),icon:"download",action:()=>{tab="media";render();place();}},
        {kind:"auto",title:t("ui.toolAutoTitle",null,"Tự động tạo"),subtitle:soon,icon:"spark",upcoming:true},
        {kind:"prompts",title:t("ui.toolPromptsTitle",null,"Thư viện prompt"),subtitle:soon,icon:"book",upcoming:true},
        {kind:"angles",title:t("ui.toolAnglesTitle",null,"Góc máy"),subtitle:soon,icon:"camera",upcoming:true},
        {kind:"effects",title:t("ui.toolEffectsTitle",null,"Hiệu ứng"),subtitle:soon,icon:"wand",upcoming:true}
      ];
      for(const feature of features){
        const card=document.createElement("button");card.type="button";card.className="home-card";card.dataset.kind=feature.kind;
        if(feature.upcoming)card.dataset.upcoming="true";
        else card.disabled=!feature.action;
        const art=document.createElement("span");art.className="home-art";art.innerHTML=icon(feature.icon);
        const copy=document.createElement("span");copy.className="home-copy";
        const name=document.createElement("strong");name.textContent=feature.title;
        const detail=document.createElement("small");detail.textContent=feature.subtitle;
        copy.append(name,detail);card.append(art,copy);
        if(feature.kind==="download"){const link=document.createElement("span");link.className="home-link";link.setAttribute("aria-hidden","true");link.innerHTML=icon("arrow");card.append(link);}
        if(feature.action)card.addEventListener("click",feature.action);
        else if(feature.upcoming&&Contact){
          card.title=t("ui.upcomingHint",null,"Bấm để đề xuất ưu tiên tính năng này");
          card.addEventListener("click",()=>openExternal(Contact.featureRequestUrl(feature.title)));
        }
        grid.append(card);
      }
      content.append(grid);
    }
    function renderTips(){
      content.classList.add("tips-view");
      const heading=document.createElement("div");heading.className="media-heading";
      const back=button("",()=>{tab=returnTab==="tips"?"home":returnTab;render();place();},{icon:"back",key:"tips-back"});back.setAttribute("aria-label",t("common.back",null,"Quay lại"));
      const title=document.createElement("h3");title.textContent=t("ui.tipsHeading",null,"Mẹo sử dụng");heading.append(back,title);content.append(heading);
      if(!Tips||!tipsState)return;
      const list=Tips.getTips?Tips.getTips():Tips.TIPS,total=list.length;
      const sections=Tips.getSections?Tips.getSections():Tips.SECTIONS;
      tipIndex=clamp(tipIndex,0,Math.max(0,total-1));
      const tip=list[tipIndex];
      if(open&&tip&&!tipsState.seen.includes(tip.id)){
        tipsState=Tips.markSeen(tipsState,tip.id);persistTips();
        const dotBtn=menu.querySelector('header [data-action="tips"]');
        if(dotBtn)dotBtn.classList.toggle("tips-dot",Tips.unreadCount(tipsState)>0);
      }
      const readCount=total-Tips.unreadCount(tipsState);
      const meta=document.createElement("div");meta.className="tips-meta";
      const bar=document.createElement("div");bar.className="tips-bar";
      const fill=document.createElement("div");fill.style.width=Math.round(readCount/total*100)+"%";bar.append(fill);
      const countEl=document.createElement("span");countEl.className="tips-count";countEl.textContent=`${readCount} / ${total}`;
      const autoBtn=button(t("ui.tipsAutoShow",null,"Gợi ý tự động"),()=>{tipsState=Tips.setAutoShow(tipsState,!tipsState.autoShow);persistTips();signature="";render();},{className:"tips-auto",key:"tips-auto"});
      autoBtn.setAttribute("aria-pressed",String(tipsState.autoShow));
      meta.append(bar,countEl,autoBtn);content.append(meta);
      const chips=document.createElement("div");chips.className="tips-chips";
      list.forEach((item,i)=>{
        const chip=button(item.label,()=>{tipIndex=i;render();place();},{className:"tip-chip",key:"tip-chip-"+item.id});
        chip.setAttribute("aria-current",String(i===tipIndex));
        if(!tipsState.seen.includes(item.id)&&i!==tipIndex){const dot=document.createElement("span");dot.className="tip-unread-dot";chip.append(dot);}
        chips.append(chip);
      });
      content.append(chips);
      if(tip){
        const card=document.createElement("div");card.className="tip-card";
        const eye=document.createElement("div");eye.className="tip-card-eyebrow";
        const ic=document.createElement("span");ic.className="tip-card-icon";ic.innerHTML=icon(tip.icon);
        const sec=document.createElement("span");sec.textContent=sections.find(s=>s.id===tip.section)?.label||t("ui.tipGenericSection",null,"Mẹo");
        eye.append(ic,sec);
        if(tip.shortcut){const k=document.createElement("kbd");k.className="tip-kbd";k.textContent=tip.shortcut;eye.append(k);}
        const h=document.createElement("h4");h.textContent=tip.title;
        const p=document.createElement("p");p.textContent=tip.body;
        const acts=document.createElement("div");acts.className="tip-actions";
        acts.append(button(t("ui.tipShowMe",null,"Chỉ vị trí"),()=>{
          const wantsInside=tip.anchors.some(a=>a==="header-pin"||a==="header-settings");
          if(!wantsInside&&open)setOpen(false);
          else if(wantsInside&&!open)setOpen(true);
          requestAnimationFrame(()=>showTipCoach(tip,true));
        },{icon:"target",className:"secondary",key:"tip-show-me"}));
        if(tip.action&&tip.action.kind!=="close"){
          acts.append(button(tip.actionLabel,()=>runTipAction(tip.action),{className:"tip-btn-main",key:"tip-do"}));
        }
        const pager=document.createElement("div");pager.className="tip-pager";
        const nav=document.createElement("div");nav.className="tip-nav";
        const prevBtn=button("",()=>{tipIndex=Math.max(0,tipIndex-1);render();place();},{icon:"back",className:"icon",disabled:tipIndex===0,key:"tip-prev"});prevBtn.setAttribute("aria-label",t("ui.tipPrevAria",null,"Mẹo trước"));
        const pos=document.createElement("span");pos.className="tip-pos";pos.textContent=`${tipIndex+1} / ${total}`;
        const nextBtn=button("",()=>{tipIndex=Math.min(total-1,tipIndex+1);render();place();},{icon:"chevron",className:"icon",disabled:tipIndex>=total-1,key:"tip-next"});nextBtn.setAttribute("aria-label",t("ui.tipNextAria",null,"Mẹo tiếp"));
        nav.append(prevBtn,pos,nextBtn);
        const doneBtn=button(tipIndex>=total-1?t("ui.tipDone",null,"Xong"):t("ui.tipNext",null,"Tiếp"),()=>{if(tipIndex>=total-1){tab=returnTab==="tips"?"home":returnTab;render();place();}else{tipIndex++;render();place();}},{className:"secondary",key:"tip-step"});
        pager.append(nav,doneBtn);
        card.append(eye,h,p,acts,pager);content.append(card);
      }
      const shortcuts=document.createElement("div");shortcuts.className="tip-shortcuts";
      shortcuts.innerHTML=`<span><kbd>Alt+B</kbd> ${t("ui.shortcutOpenClose",null,"mở / đóng")}</span><span><kbd>Alt+H</kbd> ${t("ui.shortcutTips",null,"mẹo")}</span><span><kbd>Esc</kbd> ${t("ui.shortcutCollapse",null,"thu gọn")}</span><span><kbd>←/→</kbd> ${t("ui.shortcutSwitch",null,"chuyển mẹo")}</span>`;
      content.append(shortcuts);
    }
    function relayoutMediaMasonry(targetGrid=content?.querySelector(".media-grid"),entries=lastVisibleEntries){
      if(!targetGrid||!targetGrid.isConnected)return;
      const cols=mediaColCount();lastGridCols=cols;
      if(!entries.length)return;
      const buckets=Array.from({length:cols},()=>[]),heights=new Array(cols).fill(0);
      for(const entry of entries){
        let best=0;
        for(let c=1;c<cols;c++)if(heights[c]<heights[best])best=c;
        buckets[best].push(entry.card);
        heights[best]+=1/clamp(entry.ratio||1.33,.45,2.5)+.08;
      }
      const existing=Array.from(targetGrid.children).filter(el=>el.classList?.contains("media-col"));
      const colEls=[];
      for(let c=0;c<cols;c++){
        const colEl=existing[c]||document.createElement("div");
        colEl.className="media-col";
        colEl.replaceChildren(...buckets[c]);
        colEls.push(colEl);
      }
      targetGrid.replaceChildren(...colEls);
    }
    function scheduleMasonryRelayout(){
      if(masonryRaf)return;
      masonryRaf=requestAnimationFrame(()=>{
        masonryRaf=0;
        if(!destroyed&&tab==="media"&&lastVisibleEntries.length)relayoutMediaMasonry();
      });
    }
    function renderMedia(){
      const sourceLabels={all:t("ui.sourceAll",null,"Tất cả"),generated:t("ui.sourceGenerated",null,"Trong Flow"),uploaded:t("ui.sourceUploaded",null,"Tải lên"),unknown:t("ui.sourceUnknown",null,"Chưa rõ")};
      const filterKeys=["all","generated","uploaded"];
      const items=state.media||[],filter=state.originFilter||"all",visible=items.filter(item=>filter==="all"||item.origin===filter),busy=state.running||!!state.queueId;
      footer=content.querySelector(".media-footer");
      let heading=content.querySelector(".media-heading");
      if(!heading){
        heading=document.createElement("div");heading.className="media-heading";
        const back=button("",()=>{tab="home";render();place();},{icon:"back",key:"media-home"});back.setAttribute("aria-label",t("common.home",null,"Về trang chủ"));
        const title=document.createElement("h3");title.textContent=t("ui.mediaTitle",null,"Tải hàng loạt");heading.append(back,title);
        content.insertBefore(heading,footer);
      }
      let filters=content.querySelector(".source-tabs");
      if(!filters){
        filters=document.createElement("div");filters.className="tabs source-tabs";filters.setAttribute("role","tablist");filters.setAttribute("aria-label",t("ui.sourceTabsAria",null,"Lọc nguồn media"));
        for(const [index,key]of filterKeys.entries()){
          const choice=button(sourceLabels[key],event=>sourceSegment.click(index,event),{disabled:busy,key:"source-"+key});
          choice.setAttribute("role","tab");choice.setAttribute("aria-selected",String(filter===key));filters.append(choice);
        }
        content.insertBefore(filters,footer);
      }else{
        filters.querySelectorAll("button").forEach((choice,index)=>{
          choice.disabled=busy;
          choice.setAttribute("aria-selected",String(filter===filterKeys[index]));
        });
      }
      const tools=document.createElement("div");tools.className="selection-tools";
      tools.append(button(t("ui.selectAll",null,"Chọn tất cả"),actions.selectFiltered,{disabled:busy||!visible.length}),button(t("ui.clearSelection",null,"Bỏ chọn"),actions.clearSelection,{disabled:busy||!state.selected}));
      const count=document.createElement("span");count.className="count";count.textContent=`${state.selected} / 20`;count.setAttribute("aria-live","polite");tools.append(count);
      const refresh=button("",actions.refresh,{className:"icon",icon:"retry",disabled:busy,key:"refresh"});refresh.setAttribute("aria-label",t("ui.refresh",null,"Cập nhật"));refresh.title=t("ui.refreshTitle",null,"Cập nhật danh sách");tools.append(refresh);
      let grid=content.querySelector(".media-grid");
      if(!grid){grid=document.createElement("div");grid.className="media-grid";grid.setAttribute("aria-label",t("ui.mediaListAria",null,"Danh sách media"));content.insertBefore(grid,footer);}
      const liveIds=new Set(items.map(item=>item.id));
      for(const cachedId of cardCache.keys())if(!liveIds.has(cachedId))cardCache.delete(cachedId);
      const entries=[];
      for(const [index,item]of visible.entries()){
        const kindTitle=t(item.kind==="video"?"common.videoTitle":"common.imageTitle",null,item.kind==="video"?"Video":"Ảnh");
        const title=item.label||`${kindTitle} ${index+1}`;
        const thumbUrl=item.thumbnail||"";
        const isVideo=item.kind==="video";
        let cached=cardCache.get(item.id);
        if(!cached){
          const card=document.createElement("label");card.className="media-card";
          const input=document.createElement("input");input.type="checkbox";
          input.addEventListener("change",()=>actions.toggleMedia(item.id));
          const preview=document.createElement("div");preview.className="media-preview";
          const scrim=document.createElement("div");scrim.className="media-card-scrim";
          const origin=document.createElement("span");origin.className="origin";
          const name=document.createElement("span");name.className="media-title";
          card.append(input,preview,scrim,origin,name);
          cached={card,input,preview,origin,name,thumb:null,video:null,img:null,badge:null,ratio:1.33};
          cardCache.set(item.id,cached);
        }
        const {card,input,preview,origin,name}=cached;
        card.dataset.origin=item.origin||"unknown";
        input.checked=item.selected;input.disabled=busy||!item.selected&&state.selected>=20;
        input.setAttribute("aria-label",t("ui.selectCardAria",{title},`Chọn ${title}`));
        if(cached.thumb!==thumbUrl||cached.video!==isVideo){
          cached.thumb=thumbUrl;cached.video=isVideo;
          if(thumbUrl){
            preview.classList.remove("is-empty");
            if(!cached.img){
              const img=document.createElement("img");img.alt="";img.loading="lazy";
              img.addEventListener("load",()=>{
                if(img.naturalWidth>0&&img.naturalHeight>0){
                  const ratio=img.naturalWidth/img.naturalHeight;
                  if(Math.abs((cached.ratio||1.33)-ratio)>.02){cached.ratio=ratio;scheduleMasonryRelayout();}
                }
              });
              img.addEventListener("error",()=>{img.remove();cached.img=null;preview.classList.add("is-empty");preview.textContent=t("ui.noPreview",null,"Chưa có ảnh");});
              cached.img=img;
            }
            if(cached.img.src!==thumbUrl){cached.ratio=1.33;cached.img.src=thumbUrl;}
            else if(cached.img.complete&&cached.img.naturalWidth>0)cached.ratio=cached.img.naturalWidth/cached.img.naturalHeight;
            preview.replaceChildren(cached.img);
          }else{
            cached.img=null;cached.ratio=1.33;
            preview.classList.add("is-empty");preview.textContent=kindTitle;
          }
          if(isVideo){
            if(!cached.badge){const kind=document.createElement("span");kind.className="video-badge";kind.textContent="▶ 720p";cached.badge=kind;}
            preview.append(cached.badge);
          }else if(cached.badge){cached.badge.remove();cached.badge=null;}
        }else if(cached.img?.complete&&cached.img.naturalWidth>0){
          cached.ratio=cached.img.naturalWidth/cached.img.naturalHeight;
        }
        name.textContent=title;name.title=title;
        origin.textContent=item.origin==="generated"?"Flow":sourceLabels[item.origin]||sourceLabels.unknown;
        origin.title=item.originReason||t("origin.unknownReason",null,"Chưa đủ thông tin từ Flow");
        entries.push(cached);
      }
      lastVisibleEntries=entries;
      if(!entries.length){
        lastGridCols=mediaColCount();
        const hint=document.createElement("div");hint.className="media-empty";hint.textContent=items.length?t("ui.emptyGroup",null,"Không có media trong nhóm này."):t("ui.emptyAll",null,"Cuộn Flow rồi bấm Cập nhật.");grid.replaceChildren(hint);
      }else relayoutMediaMasonry(grid,entries);
      // Keep heading, source-tabs, media-grid, and media-footer connected across filter
      // switches so spring animations glide smoothly without re-decoding thumbnails.
      for(const child of Array.from(content.children))if(child!==heading&&child!==filters&&child!==grid&&child!==footer)child.remove();
      content.insertBefore(tools,grid);
      const saveText=state.folderName?(state.folderNeedsPermission?t("ui.grantAndSave",null,"Cấp quyền và lưu"):(state.selected?t("ui.saveWithCount",{count:state.selected},`Lưu ${state.selected} file`):t("ui.savePlain",null,"Lưu"))):t("ui.chooseFolderBtn",null,"Chọn thư mục");
      if(!footer){
      footer=document.createElement("div");footer.className="media-footer";
      const quality=document.createElement("div");quality.className="quality-bar";
      const label=document.createElement("span");label.textContent=t("ui.qualityLabel",null,"Ảnh");quality.append(label);
      const qualities=document.createElement("div");qualities.className="qualities";qualities.setAttribute("role","group");qualities.setAttribute("aria-label",t("ui.qualityGroupAria",null,"Chất lượng ảnh hàng loạt"));
      for(const [index,q]of ["1k","2k"].entries()){const b=button(q.toUpperCase(),event=>qualitySegment.click(index,event),{disabled:busy,key:q});b.setAttribute("aria-pressed",String(state.quality===q));qualities.append(b);}quality.append(qualities);footer.append(quality);
      const save=button(saveText,()=>{if(!state.folderName){returnTab="media";tab="settings";render();place();}else actions.startFolder();},{className:"primary",icon:"download",disabled:!state.selected||busy||state.preparing,key:"Bắt đầu lưu"});save.setAttribute("aria-label",t("ui.startSaveAria",null,"Bắt đầu lưu"));save.insertAdjacentHTML("beforeend",icon("arrow"));footer.append(save);
      content.append(footer);
      }
      footer.querySelector(".quality-bar").hidden=filter==="uploaded";
      for(const button of footer.querySelectorAll(".qualities button")){
        button.disabled=busy;button.setAttribute("aria-pressed",String(state.quality===button.dataset.action));
      }
      const save=footer.querySelector('[data-action="Bắt đầu lưu"]');
      save.disabled=!state.selected||busy||state.preparing;
      save.querySelector("span").textContent=saveText;
    }
    function renderSettings(){
      content.classList.add("settings-view");
      const heading=document.createElement("div");heading.className="media-heading";
      const back=button("",()=>{tab=returnTab==="settings"?"home":returnTab;render();place();},{icon:"back",key:"settings-back"});back.setAttribute("aria-label",t("common.back",null,"Quay lại"));
      const title=document.createElement("h3");title.textContent=t("ui.settingsHeading",null,"Cài đặt");heading.append(back,title);
      const description=document.createElement("p");description.className="description";description.textContent=t("ui.settingsDesc",null,"Chọn nơi lưu ảnh và video của bạn.");content.append(heading,description);renderFolder();
      if(state.folderNotice){const notice=document.createElement("p");notice.className="folder-notice";notice.setAttribute("role","status");notice.textContent=state.folderNotice;content.append(notice);}
      renderLanguageCard();
      renderContact();
    }
    function renderLanguageCard(){
      if(!I18n)return;
      const card=document.createElement("div");card.className="lang-card";
      const head=document.createElement("div");head.className="lang-head";head.innerHTML=icon("globe");
      const hTitle=document.createElement("strong");hTitle.textContent=t("ui.langHeading",null,"Ngôn ngữ");
      head.append(hTitle);card.append(head);
      const desc=document.createElement("p");desc.className="lang-desc";desc.textContent=t("ui.langDesc",null,"Tự động theo trình duyệt hoặc chọn thủ công.");card.append(desc);
      const pills=document.createElement("div");pills.className="lang-pills";pills.setAttribute("role","group");pills.setAttribute("aria-label",t("ui.langHeading",null,"Ngôn ngữ"));
      const pref=I18n.getPreference();
      for(const opt of [
        {id:"auto",label:t("ui.langOptionAuto",null,"Tự động")},
        {id:"vi",label:t("ui.langOptionVi",null,"Tiếng Việt")},
        {id:"en",label:t("ui.langOptionEn",null,"English")}
      ]){
        const btn=button(opt.label,()=>I18n.setPreference(opt.id),{className:"lang-pill",key:"lang-"+opt.id});
        btn.setAttribute("aria-pressed",String(pref===opt.id));
        pills.append(btn);
      }
      card.append(pills);content.append(card);
    }
    function renderContact(){
      if(!Contact)return;
      const card=document.createElement("div");card.className="contact-card";
      if(focusContact){
        card.classList.add("is-highlighted");
        setTimeout(()=>card.classList.remove("is-highlighted"),1600);
        focusContact=false;
        requestAnimationFrame(()=>card.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"nearest"}));
      }
      const head=document.createElement("div");head.className="contact-head";head.innerHTML=icon("message");
      const hTitle=document.createElement("strong");hTitle.textContent=t("ui.contactHeading",null,"Góp ý & Liên hệ");
      const ver=document.createElement("span");ver.className="contact-ver";ver.textContent=`v${Contact.getVersion()}`;
      head.append(hTitle,ver);card.append(head);
      const desc=document.createElement("p");desc.className="contact-desc";desc.textContent=t("ui.contactDesc",null,"Đề xuất tính năng mới, báo lỗi hoặc tham gia cộng đồng Benb Labs.");card.append(desc);
      const primaryRow=document.createElement("div");primaryRow.className="contact-actions";
      primaryRow.append(
        button(t("ui.contactFeatureBtn",null,"Đề xuất tính năng ↗"),()=>openExternal(Contact.featureRequestUrl()),{className:"tip-btn-main",key:"contact-feature"}),
        button(t("ui.contactBugBtn",null,"Báo lỗi ↗"),()=>openExternal(Contact.bugReportUrl()),{className:"secondary",key:"contact-bug"})
      );
      card.append(primaryRow);
      const links=document.createElement("div");links.className="contact-links";
      links.append(
        button("Chrome Web Store ↗",()=>openExternal(Contact.CONFIG.storeUrl),{className:"contact-chip",key:"contact-store"}),
        button("GitHub ↗",()=>openExternal(Contact.CONFIG.repoUrl),{className:"contact-chip",key:"contact-repo"})
      );
      for(const ch of Contact.activeDirectChannels()){
        if(ch.handle){
          const grp=document.createElement("div");grp.className="contact-chip-group";
          const openBtn=button(`${ch.label} ↗`,()=>openExternal(ch.url),{className:"contact-chip",key:`contact-${ch.id}`});
          openBtn.title=ch.handle;
          const cpBtn=button("",async()=>{
            if(await copyText(ch.handle)){
              cpBtn.title=t("ui.copiedTitle",{handle:ch.handle},"Đã chép "+ch.handle);
              const label=cpBtn.querySelector("span");
              if(!label){const s=document.createElement("span");s.textContent="✓";cpBtn.append(s);setTimeout(()=>s.remove(),1500);}
            }
          },{className:"contact-copy",icon:"copy",key:`copy-${ch.id}`});
          cpBtn.setAttribute("aria-label",t("ui.copyLabel",{label:ch.label,handle:ch.handle},`Chép ${ch.label}: ${ch.handle}`));cpBtn.title=t("ui.copyTitle",{handle:ch.handle},`Chép ${ch.handle}`);
          grp.append(openBtn,cpBtn);links.append(grp);
        }else{
          links.append(button(`${ch.label} ↗`,()=>openExternal(ch.url),{className:"contact-chip",key:`contact-${ch.id}`}));
        }
      }
      card.append(links);
      const copyDiagLabel=t("ui.copyDiag",null,"Chép thông tin phiên bản");
      const diagBtn=button(copyDiagLabel,async()=>{
        const ok=await copyText(Contact.diagnosticText());
        if(ok){
          const span=diagBtn.querySelector("span");
          if(span){span.textContent=t("ui.copiedDiag",null,"Đã chép ✓");setTimeout(()=>{if(span.isConnected)span.textContent=copyDiagLabel;},1800);}
        }
      },{className:"contact-diag",icon:"copy",key:"contact-diag"});
      card.append(diagBtn);
      content.append(card);
    }
    function renderFolder(){
      const target=document.createElement("div");target.className="folder-target";target.innerHTML=icon("folder");
      const text=document.createElement("div");text.className="folder-text";
      const name=document.createElement("strong");name.textContent=state.folderName||t("ui.folderUnset",null,"Chưa chọn thư mục");name.title=name.textContent;
      const hint=document.createElement("small");hint.textContent=state.folderNeedsPermission?t("ui.folderNeedsPerm",null,"Cần cấp quyền ghi"):state.folderName?t("ui.folderSavedHint",null,"Thư mục lưu trên máy · Đã ghi nhớ"):t("ui.folderHint",null,"Thư mục lưu trên máy");text.append(name,hint);
      target.append(text,button(state.folderName?t("ui.changeFolderBtn",null,"Đổi thư mục…"):t("ui.chooseFolderEllipsis",null,"Chọn thư mục…"),actions.openFolder,{disabled:state.running||state.preparing}));content.append(target);
      if(state.folderNeedsPermission)content.append(button(t("ui.grantWriteBtn",null,"Cấp quyền lưu"),actions.authorizeFolder,{className:"secondary",disabled:state.running||state.preparing}));
    }
    function renderStatus(target){
      const model=globalThis.FlowZeroBotStatus.derive(state,notice);
      if(!model.active)return;
      const panel=document.createElement("div");panel.className="bot-summary";panel.dataset.status=model.phase;panel.dataset.mood=model.mood;
      panel.setAttribute("role","status");panel.setAttribute("aria-live",open?"polite":"off");
      const line=document.createElement("div");line.className="bot-summary-line";line.innerHTML='<span class="state-dot"></span>';
      const text=document.createElement("span");text.textContent=model.text;line.append(text);panel.append(line);
      if(model.detail){const detail=document.createElement("p");detail.className="bot-detail";detail.textContent=model.detail;detail.title=model.detail;panel.append(detail);}
      if(Number.isFinite(model.percent)){
        const progress=document.createElement("div");progress.className="progress";progress.setAttribute("role","progressbar");progress.setAttribute("aria-label",t("ui.progressAria",null,"Tiến độ lưu media"));progress.setAttribute("aria-valuenow",model.total?model.done:model.percent);progress.setAttribute("aria-valuemax",model.total||100);
        const bar=document.createElement("div");bar.style.width=model.percent+"%";progress.append(bar);panel.append(progress);
      }
      if(state.queueId){
        const controls=document.createElement("div");controls.className="bot-controls";
        if(!state.running&&(!state.folderName||state.folderNeedsPermission))controls.append(button(t("ui.saveFolderBtn",null,"Thư mục lưu"),()=>{returnTab="home";tab="settings";setOpen(true);},{icon:"folder"}));
        if(state.running)controls.append(button(state.pauseRequested?t("ui.stopping",null,"Đang dừng…"):t("ui.stopAfterCurrent",null,"Dừng sau file hiện tại"),actions.pause,{icon:"pause",disabled:state.pauseRequested}));
        if(!state.running&&state.paused&&state.items.some(x=>x.status==="queued"))controls.append(button(t("ui.resumeQueued",null,"Tiếp tục file đang chờ"),actions.resume,{icon:"play",className:"accent"}));
        if(!state.running)controls.append(button(t("ui.closeQueue",null,"Đóng hàng đợi"),actions.closeQueue,{icon:"close"}));
        if(controls.childElementCount)panel.append(controls);
      }
      target.append(panel);
    }
    function updateEdgeHandle(){
      const model=globalThis.FlowZeroBotStatus.derive(state,notice);
      if(!morphState){edgeHandle.hidden=open||!state.enabled;edgeHandle.setAttribute("aria-hidden",String(open||!state.enabled));}
      const wasHidden=mini.hidden,nextMiniHidden=open||!!morphState||!model.active||!state.enabled;
      edgeHandle.classList.toggle("has-activity",nextMiniHidden&&(state.selected>0||model.active));
      edgeHandle.classList.toggle("is-busy",nextMiniHidden&&!!(state.running||notice?.busy));
      host.dataset.state=model.phase;
      mini.hidden=nextMiniHidden;
      mini.replaceChildren();
      if(!mini.hidden){
        renderStatus(mini);
        place();
        if(wasHidden&&!reducedMotion()){
          const shift=edge.side==="left"?-8:8;
          mini.animate([{opacity:0,transform:`translateX(${shift}px)`},{opacity:1,transform:"none"}],{duration:200,easing:"cubic-bezier(.22,1,.36,1)"});
        }
      }else{
        syncMiniLiquid();
      }
      edgeHandle.title=model.active?t("ui.handleTitleActive",{text:model.text},`${model.text} · bấm để mở (Alt+B)`):t("ui.handleTitleIdle",null,"FlowZero · bấm để mở (Alt+B) · kéo để đổi vị trí");
      edgeHandle.setAttribute("aria-label",open?t("ui.toggleCollapse",null,"Thu gọn FlowZero (Alt+B)"):t("ui.toggleOpen",null,"Mở FlowZero (Alt+B)"));
    }
    const unsubscribeLang=I18n?.onChange?.(()=>{
      if(destroyed)return;
      mini.setAttribute("aria-label",t("ui.progressAria",null,"Tiến độ lưu media"));
      coachCard.setAttribute("aria-label",t("ui.tipsHeading",null,"Mẹo sử dụng"));
      if(coach){
        if(coach.id==="onboard")showOnboardingCoach();
        else{const tip=Tips?.getTip?.(coach.id);if(tip)showTipCoach(tip,coach.preview);}
      }
      menu.replaceChildren();footer=null;content=null;cardCache.clear();sourceSegment.capture(false);qualitySegment.capture(false);signature="";
      render();place();
    })||(()=>{});
    const unsubscribe=globalThis.FlowZeroBotStatus.subscribe(value=>{
      const startedSingle=!!value?.busy&&!notice?.busy;
      if(value?.type==="success"&&!state.queueId){if(tab!=="settings")tab="home";returnTab="home";}
      notice=value;
      if(startedSingle&&open){setOpen(false);return;}
      render();place();
    });
    function persistMenuLayout(){
      chrome.storage.local.set({flowzero_bot_menu_position:menuPosition,flowzero_bot_expanded:expanded}).catch(()=>{});
    }
    function startPanelGesture(event){
      if(event.button!==0||!open||expanded||panelGesture)return;
      stopPanelMotion();
      for(const animation of menu.getAnimations())animation.finish();
      const rect=menu.getBoundingClientRect();
      layoutTouched=true;menuPosition={x:rect.left,y:rect.top};
      panelGesture={id:event.pointerId,sx:event.clientX,sy:event.clientY,rect};
      menu.classList.add("moving");
      try{menu.setPointerCapture(event.pointerId);}catch{}
      event.preventDefault();event.stopPropagation();
    }
    function endPanelGesture(event){
      if(!panelGesture||event&&event.pointerId!==panelGesture.id)return;
      const gesture=panelGesture;panelGesture=null;menu.classList.remove("moving");
      try{menu.releasePointerCapture(gesture.id);}catch{}
      noteTipUsed("pinResize");
      persistMenuLayout();
    }
    menu.addEventListener("pointerdown",event=>{
      if(expanded)return;
      const handle=event.target.closest("header,.media-heading");
      if(handle&&menu.contains(handle)&&!event.target.closest("button"))startPanelGesture(event);
    });
    menu.addEventListener("lostpointercapture",endPanelGesture);
    edgeHandle.addEventListener("click",event=>{
      if(ignoreClick){ignoreClick=false;return;}
      setOpen(!open,false,event.detail===0);
    });
    root.addEventListener("pointerdown",event=>{
      if(state.running&&event.composedPath().some(el=>el?.matches?.(".edge-handle,.close,.mini button")))event.preventDefault();
    },true);
    edgeHandle.addEventListener("pointerdown",event=>{
      if(event.button!==0)return;
      const startY=Number.isFinite(edge.y)?edge.y:Math.round(innerHeight*.5-23);
      drag={id:event.pointerId,sx:event.clientX,sy:event.clientY,startY,moved:false};
      try{edgeHandle.setPointerCapture(event.pointerId);}catch{}
    });
    function move(event){
      if(panelGesture){
        if(event.pointerId!==panelGesture.id)return;
        const {rect,sx,sy}=panelGesture,dx=event.clientX-sx,dy=event.clientY-sy;
        menuPosition={x:clamp(rect.left+dx,12,innerWidth-rect.width-12),y:clamp(rect.top+dy,12,innerHeight-rect.height-12)};place();
        return;
      }
      if(!drag||event.pointerId!==drag.id)return;
      const dx=event.clientX-drag.sx,dy=event.clientY-drag.sy;
      if(Math.hypot(dx,dy)>6){drag.moved=true;edgeHandle.classList.add("dragging");}
      if(!drag.moved)return;
      if(open)setOpen(false);
      edge.y=clamp(drag.startY+dy,16,Math.max(16,innerHeight-62));
      edge.side=event.clientX<innerWidth/2?"left":"right";
      place();
    }
    function end(event){
      endPanelGesture(event);
      if(!drag||event&&event.pointerId!==drag.id)return;
      const current=drag;drag=null;edgeHandle.classList.remove("dragging");
      try{edgeHandle.releasePointerCapture(current.id);}catch{}
      if(current.moved){
        ignoreClick=true;setTimeout(()=>{ignoreClick=false;},0);
        noteTipUsed("edgeHandle");
        chrome.storage.local.set({flowzero_bot_edge:edge}).catch(()=>{});
      }
    }
    edgeHandle.addEventListener("pointerup",end);edgeHandle.addEventListener("pointercancel",end);edgeHandle.addEventListener("lostpointercapture",end);
    function outside(event){if(open&&!pinned&&!panelGesture&&!event.composedPath().includes(host))setOpen(false);}
    function key(event){
      if(coach&&event.key==="Escape"){event.stopPropagation();dismissCoach(true);return;}
      if(open&&tab==="tips"&&(event.key==="ArrowLeft"||event.key==="ArrowRight")&&Tips){
        const target=event.composedPath()[0];
        if(!(target instanceof Element&&(target.matches("input,textarea,select")||target.isContentEditable))){
          event.preventDefault();event.stopPropagation();
          tipIndex=clamp(tipIndex+(event.key==="ArrowRight"?1:-1),0,Tips.TIPS.length-1);render();place();return;
        }
      }
      if(open&&event.key==="Escape"){event.stopPropagation();setOpen(false,false,true);}
    }
    function hotkey(event){
      if(!state.enabled||!event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
      const target=event.composedPath()[0];
      if(target instanceof Element&&(target.matches("input,textarea,select")||target.isContentEditable))return;
      const k=event.key.toLowerCase();
      if(k==="b"){event.preventDefault();noteTipUsed("edgeHandle");setOpen(!open,false,true);}
      else if(k==="h"){event.preventDefault();if(!open){returnTab=tab;tab="tips";setOpen(true,false,true);}else if(tab==="tips"){setOpen(false,false,true);}else{returnTab=tab;tab="tips";render();place();}}
    }
    const onFeatureUsed=event=>{if(event?.detail)noteTipUsed(event.detail);};
    window.addEventListener("pointermove",move,{passive:true});window.addEventListener("pointerup",end);window.addEventListener("pointercancel",end);window.addEventListener("resize",place);window.addEventListener("scroll",placeCoach,true);window.addEventListener("keydown",hotkey);window.addEventListener("flowzero:feature-used",onFeatureUsed);document.addEventListener("pointerdown",outside,true);root.addEventListener("keydown",key);
    for(const type of ["pointerdown","pointerup","mousedown","mouseup","click","touchstart"])host.addEventListener(type,event=>event.stopPropagation());
    chrome.storage.local.get(["flowzero_bot_edge","flowzero_bot_expanded","flowzero_bot_menu_position","flowzero_bot_pinned",Tips?Tips.STORAGE_KEY:"flowzero_tips_v1"]).then(data=>{
      if(destroyed)return;
      if(data.flowzero_bot_edge&&(data.flowzero_bot_edge.side==="left"||data.flowzero_bot_edge.side==="right"))edge={side:data.flowzero_bot_edge.side,y:Number.isFinite(data.flowzero_bot_edge.y)?data.flowzero_bot_edge.y:null};
      pinned=data.flowzero_bot_pinned===true;
      if(Tips){tipsState=Tips.normalizeState(data[Tips.STORAGE_KEY]);tipsLoaded=true;}
      if(!layoutTouched){
        if(typeof data.flowzero_bot_expanded==="boolean")expanded=data.flowzero_bot_expanded;
        const point=data.flowzero_bot_menu_position;
        if(Number.isFinite(point?.x)&&Number.isFinite(point?.y))menuPosition=point;
      }
      signature="";render();place();scheduleAutoCoach();
    }).catch(()=>{});
    render();place();
    return {
      update(next){const previousQueue=state.queueId,previousRunning=state.running;state=next;
        const startedDownload=(!!next.queueId&&next.queueId!==previousQueue)||(!!next.running&&!previousRunning);
        if(previousQueue&&!next.queueId&&notice?.type==="success"){if(tab!=="settings")tab="home";returnTab="home";}
        if(next.folderName)noteTipUsed("folderSave");
        if(next.mode)noteTipUsed("pageSelect");
        host.hidden=!state.enabled;
        // Selection count is useful before Start; active progress already lives
        // in the status caption/summary, so never repeat its fraction here.
        badge.hidden=!!state.queueId||!state.selected;badge.textContent=state.queueId?"":state.selected;
        if(!state.enabled){endPanelGesture();stopPanelMotion();clearTimeout(tipTimer);tipTimer=0;coach=null;renderCoach();open=false;menu.hidden=true;edgeHandle.setAttribute("aria-expanded","false");edgeHandle.setAttribute("aria-label",t("ui.toggleOpen",null,"Mở FlowZero (Alt+B)"));}
        else if(startedDownload&&open){setOpen(false);return;}
        render();place();},
      open(){setOpen(true);},openSettings(){returnTab=tab;tab="settings";setOpen(true);},showQueue(){setOpen(true);},
      destroy(){destroyed=true;clearTimeout(tipTimer);tipTimer=0;if(masonryRaf){cancelAnimationFrame(masonryRaf);masonryRaf=0;}endPanelGesture();stopPanelMotion();viewAnimation?.cancel();cardCache.clear();lastVisibleEntries=[];sourceSegment.destroy();qualitySegment.destroy();homeHover.destroy();unsubscribe();unsubscribeLang();window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",end);window.removeEventListener("pointercancel",end);window.removeEventListener("resize",place);window.removeEventListener("scroll",placeCoach,true);window.removeEventListener("keydown",hotkey);window.removeEventListener("flowzero:feature-used",onFeatureUsed);document.removeEventListener("pointerdown",outside,true);host.remove();}
    };
  }
  globalThis.FlowZeroBotUI={mount};
})();
