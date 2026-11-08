/** Position HUD controls from their measured sizes, never from a game-frame loop. */
export function hudAnchors(headerBottom:number,needsHeight:number,wheelHeight:number){
  const needsTop=Math.ceil(Math.max(0,headerBottom))+6;
  const needsBottom=needsTop+Math.ceil(Math.max(0,needsHeight));
  return {needsTop,needsBottom,wheelBottom:needsBottom+8+Math.ceil(Math.max(0,wheelHeight))};
}

export function watchHudLayout(root:HTMLElement|(()=>HTMLElement|null)){
  let nodes:HTMLElement[]=[];
  let frame=0;
  const update=()=>{
    frame=0;
    const [header,needs,wheel,dock]=nodes;
    if(!header?.isConnected||!needs)return;
    const a=hudAnchors(header.getBoundingClientRect().bottom,needs.offsetHeight,wheel?.offsetHeight??0);
    for(const [key,value] of [
      ['--city-needs-top',a.needsTop],
      ['--city-needs-bottom',a.needsBottom],
      ['--city-wheel-bottom',a.wheelBottom],
      ['--city-dock-width',Math.ceil(dock?.offsetWidth??76)],
      ['--city-dock-height',Math.ceil(dock?.offsetHeight??86)],
    ] as const){
      const css=`${value}px`;
      if(document.documentElement.style.getPropertyValue(key)!==css)
        document.documentElement.style.setProperty(key,css);
    }
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(queue);
  const sync=()=>{
    // Regions are mounted after startup and removed/recreated on map navigation.
    const currentRoot=typeof root==='function'?root():root;
    const header=currentRoot?.querySelector<HTMLElement>('.hud-top')??null;
    const next=header&&currentRoot?[header,...Array.from(currentRoot.querySelectorAll<HTMLElement>('.cn-hud,.wheel-fab,.dock'))]:[];
    // A DOM patch can retain the header but replace a sibling toolbar/wheel.
    // Never keep observing those detached (zero-height) controls after a dialog.
    if(next.length===nodes.length&&next.every((node,i)=>node===nodes[i]))return;
    observer?.disconnect();
    nodes=next;
    nodes.forEach(node=>observer?.observe(node));
    if(header)update();
  };
  window.addEventListener('resize',queue,{passive:true});
  document.fonts?.ready.then(queue);
  return {sync,dispose(){
    observer?.disconnect();
    window.removeEventListener('resize',queue);
    if(frame)cancelAnimationFrame(frame);
  }};
}
