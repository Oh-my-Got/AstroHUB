// Page-owned enhancement. Cards and grids only render supplied state.
export async function mountFavorites(account=false) {
  const controls=[...document.querySelectorAll<HTMLElement>('[data-favorite-control]')];
  const owner=document.querySelector<HTMLElement>('[data-favorites-owner]');
  const notices=[...document.querySelectorAll<HTMLElement>('[data-favorite-notice]')];
  const say=(text:string)=>notices.forEach(n=>{n.textContent=text;});
  let generation=0;
  let expectedUserId=account?Number(owner?.dataset.userId)||null:null;
  let checking=false;
  const pending=new Set<string>();
  window.addEventListener('pagehide',()=>{generation++;});
  if(!account)window.addEventListener('pageshow',event=>{if(event.persisted)window.location.reload();});
  function login(id:string,add=true) {
    const query=new URLSearchParams({returnTo:location.pathname+location.search+location.hash});
    if(add)query.set('observatoryId',id);
    if(account)owner?.querySelectorAll('.observatory-card').forEach(card=>card.remove());
    location.assign('/account/?'+query+'#account');
  }
  controls.forEach(control=>control.querySelector<HTMLAnchorElement>('[data-favorite-link]')?.addEventListener('click',event=>{
    event.preventDefault();login(control.dataset.id!);
  }));
  function render(control:HTMLElement,saved:boolean) {
    const form=control.querySelector<HTMLFormElement>('form')!;
    const button=form.querySelector('button')!;
    (form.elements.namedItem('action') as HTMLInputElement).value=saved?'remove':'add';
    button.setAttribute('aria-pressed',String(saved));
    button.setAttribute('aria-label',`${saved?'Remove':'Save'} ${control.dataset.name}${saved?' from favorites':' to favorites'}`);
    button.textContent=saved?'♥ Saved':'♡ Save';
  }
  function reloadIdentity() {
    generation++;
    if(account)document.querySelector<HTMLElement>('.account-layout')?.setAttribute('hidden','');
    controls.forEach(c=>{c.querySelector('button')!.disabled=true;});
    location.reload();
  }
  async function revalidate() {
    // An abandoned optimistic operation may already have committed. Fresh SSR is
    // safer than rolling it back into a potentially different account's view.
    if(pending.size){reloadIdentity();return;}
    const epoch=++generation;
    checking=true;
    controls.forEach(c=>{c.querySelector('button')!.disabled=true;});
    try {
      const response=await fetch('/api/favorites/',{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(epoch!==generation)return;
      if(response.status===401){
        if(expectedUserId!==null){reloadIdentity();return;}
        controls.forEach(c=>{c.querySelector<HTMLFormElement>('form')!.hidden=true;});
        checking=false;return;
      }
      if(!response.ok)throw new Error();
      const data=await response.json();
      if(epoch!==generation)return;
      if(!Array.isArray(data.ids)||typeof data.csrf!=='string'||!Number.isSafeInteger(data.userId)||data.userId<1)throw new Error();
      if((account || expectedUserId!==null) && data.userId!==expectedUserId){reloadIdentity();return;}
      expectedUserId=data.userId;
      controls.forEach(control=>{
        const form=control.querySelector<HTMLFormElement>('form')!;
        (form.elements.namedItem('csrf') as HTMLInputElement).value=data.csrf;
        (form.elements.namedItem('expectedUserId') as HTMLInputElement).value=String(data.userId);
        if(!account)render(control,data.ids.includes(Number(control.dataset.id)));
        form.hidden=false;
        form.querySelector('button')!.disabled=false;
      });
      checking=false;
    } catch {if(epoch===generation)say('Favorite status is unavailable. Reload or return to this tab to retry.');}
  }
  window.addEventListener('focus',()=>{if(!document.hidden)void revalidate();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){generation++;checking=true;controls.forEach(c=>{c.querySelector('button')!.disabled=true;});}
    else void revalidate();
  });
  function count() {
    if(!account)return;
    const remaining=owner?.querySelectorAll('.observatory-card:not([hidden])').length??0;
    const label=owner?.querySelector('[data-favorite-count]');
    if(label)label.textContent=`${remaining} saved observatories`;
    const empty=owner?.querySelector<HTMLElement>('[data-favorites-empty]');
    if(empty)empty.hidden=remaining!==0;
  }
  controls.forEach(control=>{
    const form=control.querySelector<HTMLFormElement>('form')!;
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const id=control.dataset.id!;
      if(checking || expectedUserId===null || pending.has(id))return;
      pending.add(id);
      const epoch=generation;
      const body=new URLSearchParams();
      new FormData(form).forEach((value,key)=>{if(typeof value==='string')body.append(key,value);});
      const saved=body.get('action')==='remove';
      const related=controls.filter(c=>c.dataset.id===id);
      const card=account?control.closest<HTMLElement>('.observatory-card'):null;
      const hadFocus=!!card?.contains(document.activeElement);
      let movedFocus:HTMLElement|null=null;
      related.forEach(c=>{render(c,!saved);c.querySelector('button')!.disabled=true;});
      if(card && saved) {
        const cards=[...owner!.querySelectorAll<HTMLElement>('.observatory-card:not([hidden])')];
        const index=cards.indexOf(card);
        card.hidden=true;
        if(hadFocus) {
          movedFocus=(cards[index+1]??cards[index-1])?.querySelector<HTMLElement>('button:not(:disabled)')??document.querySelector<HTMLElement>('#favorites-title');
          movedFocus?.focus();
        }
      }
      count();say('Saving favorites…');
      try {
        const response=await fetch('/api/favorites/',{method:'POST',headers:{Accept:'application/json'},body,signal:AbortSignal.timeout(15000)});
        if(epoch!==generation)return;
        if(response.status===401){generation++;login(id,!saved);return;}
        if(response.status===409){reloadIdentity();return;}
        if(!response.ok || !response.headers.get('Content-Type')?.includes('application/json'))throw new Error();
        const result=await response.json();
        if(epoch!==generation)return;
        if(result.userId!==expectedUserId){reloadIdentity();return;}
        if(result.saved!==!saved)throw new Error();
        if(card && saved)card.remove();
        say(saved?'Removed from favorites.':'Saved to favorites.');
      } catch {
        if(epoch!==generation)return;
        related.forEach(c=>{render(c,saved);c.querySelector('button')!.disabled=false;});
        if(card)card.hidden=false;
        if(hadFocus && document.activeElement===movedFocus)form.querySelector('button')?.focus();
        say('Could not save this change. Restored the list; try again or reload.');
      } finally {
        if(epoch===generation) {
          pending.delete(id);related.forEach(c=>{c.querySelector('button')!.disabled=false;});count();
        }
      }
    });
  });
  if(!account)await revalidate();
}
