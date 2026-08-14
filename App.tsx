import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Aperture, Check, Crosshair, Crown, Download, ImagePlus, Inbox, LockKeyhole, Minus, Plus, RefreshCw, Search, Settings, SquarePen, Trash2, UsersRound, X } from 'lucide-react'
import vantaLogo from '../assets/vanta-logo.png'
import type { CrosshairKind, CrosshairPreset, VantaState } from '../types/vanta'
import { getActiveUserCount, loginWithKey, supabaseConfigured, updatePresence } from '../lib/supabase'

type Page='library'|'discover'|'create'|'settings'|'profile'
type DiscoveryFilter='all'|'animated'|'static'
type OnlineCrosshair={id:string;name:string;url:string;source:string;path:string;animated:boolean}
const blankPreset=():CrosshairPreset=>({id:'',name:'New Crosshair',kind:'classic',color:'#ffffff',size:24,thickness:2,gap:5,opacity:1,outline:true,outlineColor:'#000000',createdAt:new Date().toISOString()})

export function App(){
 const [state,setState]=useState<VantaState|null>(null)
 const [page,setPage]=useState<Page>('library')
 const [draft,setDraft]=useState<CrosshairPreset>(blankPreset())
 const [query,setQuery]=useState('')
 const [splash,setSplash]=useState(true)
 const [splashProgress,setSplashProgress]=useState(8)
 const [bootError,setBootError]=useState('')
 const [online,setOnline]=useState<OnlineCrosshair[]>([])
 const [onlineBusy,setOnlineBusy]=useState(false)
 const [onlineError,setOnlineError]=useState('')
 const [onlineQuery,setOnlineQuery]=useState('')
 const [discoveryFilter,setDiscoveryFilter]=useState<DiscoveryFilter>('all')
 const [installing,setInstalling]=useState<string>('')
 const [activeUsers,setActiveUsers]=useState(0)
 const load=async()=>setState(await window.vanta.getState())
 useEffect(()=>{
   let alive=true
   const timer=setInterval(()=>setSplashProgress(v=>Math.min(v+Math.max(2,Math.round((96-v)*.14)),96)),70)
   load().catch(e=>{if(alive)setBootError(e instanceof Error?e.message:String(e))}).finally(()=>setTimeout(()=>{if(alive){setSplashProgress(100);setTimeout(()=>setSplash(false),180)}},620))
   return()=>{alive=false;clearInterval(timer)}
 },[])
 useEffect(()=>{
  let cancelled=false
  ;(async()=>{
   if(!supabaseConfigured)return
   const remembered=await window.vanta.readAccessKey()
   if(!remembered)return
   try{
    const device=await window.vanta.getDeviceInfo(true)
    const remote=await loginWithKey(remembered,device)
    if(cancelled)return
    const account=await window.vanta.setValidatedAccount({username:remote.username,loggedIn:true,plan:remote.plan,status:remote.status,activatedAt:remote.activatedAt,expiresAt:remote.expiresAt,durationDays:remote.durationDays,keyId:remote.keyId,keyPreview:remote.keyPreview,hwid:device.hwid})
    setState(prev=>prev?{...prev,account}:prev)
   }catch{
    await window.vanta.clearAccessKey()
    const account=await window.vanta.setValidatedAccount({username:'',loggedIn:false,plan:'free',status:'inactive',activatedAt:'',expiresAt:'',durationDays:null,keyId:'',keyPreview:'',hwid:''})
    if(!cancelled)setState(prev=>prev?{...prev,account}:prev)
   }
  })()
  return()=>{cancelled=true}
 },[])
 useEffect(()=>{
  if(!supabaseConfigured)return
  let cancelled=false
  const refreshActive=()=>getActiveUserCount().then(n=>{if(!cancelled)setActiveUsers(n)}).catch(()=>{})
  refreshActive()
  const countTimer=setInterval(refreshActive,60000)
  return()=>{cancelled=true;clearInterval(countTimer)}
 },[])
 useEffect(()=>{
  if(!supabaseConfigured||!state?.account.loggedIn)return
  let stopped=false
  let timer:number|undefined
  const tick=async()=>{
   try{
    const key=await window.vanta.readAccessKey()
    if(!key||stopped)return
    const device=await window.vanta.getDeviceInfo(true)
    if(stopped)return
    await updatePresence(key,device)
   }catch{}
  }
  tick()
  timer=window.setInterval(tick,60000)
  return()=>{stopped=true;if(timer)clearInterval(timer)}
 },[state?.account.loggedIn])
 const updateSettings=async(patch:any)=>{if(!state)return;const settings=await window.vanta.setSettings(patch);setState({...state,settings})}
 const updateAccount=async(patch:any)=>{if(!state)return;const account=await window.vanta.setValidatedAccount(patch);setState({...state,account})}
 const usePreset=async(id:string)=>{await window.vanta.setActive(id);await window.vanta.toggleOverlay(true);await load()}
 const remove=async(id:string)=>{await window.vanta.deletePreset(id);await load()}
 const save=async()=>{const saved=await window.vanta.savePreset({...draft,id:draft.id||crypto.randomUUID(),createdAt:draft.createdAt||new Date().toISOString()});await window.vanta.setActive(saved.id);await load();setDraft(blankPreset());setPage('library')}
 const importImage=async()=>{const r=await window.vanta.importImage();if(!r)return;setDraft({...blankPreset(),name:r.name,kind:'image',imageData:r.imageData,size:36});setPage('create')}
 const fetchOnline=async()=>{setOnlineBusy(true);setOnlineError('');try{setOnline(await window.vanta.fetchOnline())}catch(e){setOnlineError(e instanceof Error?e.message:String(e))}finally{setOnlineBusy(false)}}
 const addOnline=async(item:OnlineCrosshair)=>{if(item.animated&&state?.account.plan!=='premium'){setPage('profile');return}setInstalling(item.id);try{await window.vanta.importOnline(item);await load();setPage('library')}catch(e){setOnlineError(e instanceof Error?e.message:String(e))}finally{setInstalling('')}}
 useEffect(()=>{if(page==='discover'&&!online.length&&!onlineBusy)fetchOnline()},[page])
 useEffect(()=>{
  const off=window.vanta.onOverlayChanged(enabled=>{
   setState(prev=>prev?{...prev,settings:{...prev.settings,overlayEnabled:enabled}}:prev)
  })
  return off
 },[])
 if(splash)return <Splash progress={splashProgress}/>
 if(!state)return <div className="boot-failed"><img src={vantaLogo}/><b>Vanta couldn't start</b><span>{bootError||'Electron bridge did not initialise.'}</span><small>Close every Vanta window, then run run.bat again.</small></div>
 const filtered=state.presets.filter(p=>p.name.toLowerCase().includes(query.toLowerCase()))
 const onlineFiltered=online.filter(p=>p.name.toLowerCase().includes(onlineQuery.toLowerCase()))
 return <div className="app">
   <div className="ambient ambient-a"/><div className="ambient ambient-b"/>
   <header className="titlebar">
    <div className="brand"><img src={vantaLogo}/><div><b>Vanta</b><span>Crosshair</span></div></div>
    <div className="drag-region"/>
    <div className="active-users" title="Users seen by Vanta in the last 2 minutes"><span></span>{activeUsers} active</div>
    <button className="window-btn" onClick={()=>window.vanta.minimizeWindow()}><Minus size={14}/></button><button className="window-btn close" onClick={()=>window.vanta.closeWindow()}><X size={14}/></button>
   </header>
   <aside>
    <nav>
      <NavButton active={page==='library'} onClick={()=>setPage('library')} icon={<Inbox size={14}/>} label="Library"/>
      <NavButton active={page==='discover'} onClick={()=>setPage('discover')} icon={<Aperture size={14}/>} label="Discover"/>
      <NavButton active={page==='create'} onClick={()=>setPage('create')} icon={<SquarePen size={14}/>} label="Create"/>
      <NavButton active={page==='settings'} onClick={()=>setPage('settings')} icon={<Settings size={14}/>} label="Settings"/>
      <NavButton active={page==='profile'} onClick={()=>setPage('profile')} icon={<UsersRound size={14}/>} label="Profile"/>
    </nav>
   </aside>
   <main>
    {page==='library'&&<LibraryPage state={state} filtered={filtered} query={query} setQuery={setQuery} usePreset={usePreset} remove={remove} setDraft={setDraft} setPage={setPage} importImage={importImage}/>} 
    {page==='discover'&&<DiscoveryPage items={onlineFiltered} busy={onlineBusy} error={onlineError} query={onlineQuery} setQuery={setOnlineQuery} refresh={fetchOnline} add={addOnline} installing={installing} filter={discoveryFilter} setFilter={setDiscoveryFilter} premium={state.account.plan==='premium'}/>} 
    {page==='create'&&<Creator draft={draft} setDraft={setDraft} onSave={save} onImport={importImage}/>} 
    {page==='settings'&&<SettingsPage state={state} update={updateSettings}/>} 
    {page==='profile'&&<ProfilePage state={state} update={updateAccount}/>} 
   </main>
 </div>
}

function Splash({progress}:{progress:number}){return <div className="splash"><div className="splash-ambient one"/><div className="splash-ambient two"/><div className="splash-center"><img src={vantaLogo}/><b>Vanta</b><span>Crosshair</span><div className="splash-track"><i style={{width:`${progress}%`}}/></div><small>{progress<100?'Loading crosshair engine':'Ready'}</small></div></div>}
function NavButton({active,onClick,icon,label}:{active:boolean;onClick:()=>void;icon:ReactNode;label:string}){return <button className={active?'active':''} onClick={onClick}>{icon}<span>{label}</span></button>}

function LibraryPage({state,filtered,query,setQuery,usePreset,remove,setDraft,setPage,importImage}:{state:VantaState;filtered:CrosshairPreset[];query:string;setQuery:(s:string)=>void;usePreset:(id:string)=>void;remove:(id:string)=>void;setDraft:(p:CrosshairPreset)=>void;setPage:(p:Page)=>void;importImage:()=>void}){return <>
 <div className="page-head"><div><h1>Library</h1><p>{state.presets.length} crosshairs saved locally</p></div><div className="head-actions"><label className="search"><Search size={13}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search"/></label><button className="quiet" onClick={importImage}><ImagePlus size={14}/>Import</button><button className="primary" onClick={()=>{setDraft(blankPreset());setPage('create')}}><Plus size={14}/>New</button></div></div>
 <div className="crosshair-grid">{filtered.map(p=><article key={p.id} className={p.id===state.settings.activePresetId?'selected':''}><button className="visual" onClick={()=>usePreset(p.id)}><CrosshairPreview preset={p}/>{p.id===state.settings.activePresetId?<span className="active-badge"><Check size={10}/>Active</span>:null}</button><div className="meta"><div><b>{p.name}</b><span>{p.kind}</span></div><div><button onClick={()=>{setDraft({...p});setPage('create')}}>Edit</button>{p.id!==state.settings.activePresetId?<button onClick={()=>usePreset(p.id)}>Use</button>:null}<button className="icon-only" onClick={()=>remove(p.id)}><Trash2 size={12}/></button></div></div></article>)}</div>
 </>}

function DiscoveryPage({items,busy,error,query,setQuery,refresh,add,installing,filter,setFilter,premium}:{items:OnlineCrosshair[];busy:boolean;error:string;query:string;setQuery:(s:string)=>void;refresh:()=>void;add:(p:OnlineCrosshair)=>void;installing:string;filter:DiscoveryFilter;setFilter:(f:DiscoveryFilter)=>void;premium:boolean}){
 const visibleItems=filter==='static'
  ?items.filter(item=>item.animated===false)
  :filter==='animated'
   ?items.filter(item=>item.animated===true)
   :items
 return <>
 <div className="page-head"><div><h1>Discover</h1><p>Static crosshairs are free. Moving crosshairs are Premium.</p></div><div className="head-actions"><label className="search"><Search size={13}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search discovery"/></label><button className="quiet icon-refresh" onClick={refresh} disabled={busy}><RefreshCw size={14} className={busy?'spin':''}/>Refresh</button></div></div>
 <div className="filter-row">
  <button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>All</button>
  <button className={filter==='animated'?'active':''} onClick={()=>setFilter('animated')}>Animated</button>
  <button className={filter==='static'?'active':''} onClick={()=>setFilter('static')}>Static</button>
 </div>
 {error?<div className="inline-error discovery-error"><b>Discovery unavailable</b><span>{error}</span><button className="quiet" onClick={refresh}>Try again</button></div>:null}
 {busy&&!visibleItems.length?<div className="online-loading"><span/><p>Loading discovery…</p></div>:null}
 {!busy&&visibleItems.length>0?<div className="crosshair-grid online-grid">{visibleItems.map(item=>{const locked=item.animated&&!premium;return <article key={item.id} className={locked?'premium-locked':''}><div className="visual online-visual"><img src={item.url} loading="lazy"/>{item.animated?<span className="motion-badge">Animated</span>:<span className="static-badge">Static</span>}{locked?<span className="lock-badge"><LockKeyhole size={9}/>Premium</span>:null}</div><div className="meta"><div><b>{item.name}</b><span>{item.animated?'Animated':'Static'}</span></div><button className="download-btn" disabled={installing===item.id} onClick={()=>add(item)}>{locked?<Crown size={11}/>:installing===item.id?<span className="tiny-spinner"/>:<Download size={12}/>} {locked?'Unlock':'Add'}</button></div></article>})}</div>:null}
 {!busy&&!error&&!visibleItems.length?<div className="empty-state discovery-empty"><Crosshair size={18}/><b>No crosshairs found</b><span>Nothing matched this filter. Try All or press Refresh.</span></div>:null}
 </>}


function ProfilePage({state,update}:{state:VantaState;update:(patch:any)=>Promise<void>}){
 const [key,setKey]=useState('')
 const [rememberedKey,setRememberedKey]=useState('')
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const premium=state.account.plan==='premium'
 useEffect(()=>{window.vanta.readAccessKey().then(setRememberedKey)},[state.account.loggedIn])
 const login=async()=>{
  const clean=key.trim()
  if(clean.length<12){setMessage('Enter your Vanta access key.');return}
  setBusy(true);setMessage('')
  try{
   const device=await window.vanta.getDeviceInfo(true)
   const remote=await loginWithKey(clean,device)
   await window.vanta.saveAccessKey(clean)
   setRememberedKey(clean)
   await update({username:remote.username,loggedIn:true,plan:remote.plan,status:remote.status,activatedAt:remote.activatedAt,expiresAt:remote.expiresAt,durationDays:remote.durationDays,keyId:remote.keyId,keyPreview:remote.keyPreview,hwid:device.hwid})
   setKey('')
  }catch(e){setMessage(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }
 const logout=async()=>{
  setBusy(true)
  await window.vanta.clearAccessKey()
  setRememberedKey('')
  await update({username:'',loggedIn:false,plan:'free',status:'inactive',activatedAt:'',expiresAt:'',durationDays:null,keyId:'',keyPreview:'',hwid:''})
  setBusy(false)
 }
 const remaining=state.account.expiresAt?Math.max(0,Math.ceil((new Date(state.account.expiresAt).getTime()-Date.now())/86400000)):null
 const duration=state.account.durationDays==null?'Lifetime':`${state.account.durationDays} days`
 return <>
  <div className="page-head"><div><h1>Profile</h1><p>Vanta access and plan details.</p></div></div>
  <div className="profile-shell flat-profile">
   <section className="profile-line">
    <div className="avatar"><UsersRound size={18}/></div>
    <div className="profile-copy"><b>{state.account.loggedIn?(state.account.username||'Vanta User'):'Not signed in'}</b><span>{state.account.loggedIn?'Key authenticated':'Enter a Vanta key to continue'}</span></div>
    {premium&&state.account.loggedIn?<div className="premium-tag premium-sparkles"><Crown size={11}/>Premium<i/><i/></div>:null}
   </section>
   {!supabaseConfigured?<div className="auth-warning">Supabase is not configured. Add your publishable key to <b>.env</b>.</div>:!state.account.loggedIn?
    <section className="key-login">
     <label>Access key<input value={key} onChange={e=>setKey(e.target.value)} placeholder="VANTA-XXXX-XXXX-XXXX-XXXX" type="password" onKeyDown={e=>{if(e.key==='Enter')login()}}/></label>
     <button className="primary" disabled={busy} onClick={login}>{busy?'Checking…':'Login'}</button>
     {message?<span className="auth-message">{message}</span>:null}
     <small className="device-disclosure">Activation sends hostname, local IP, MAC address, HWID, Windows version, app version and the current foreground app to Vanta licensing for device binding, active-user status and support.</small>
    </section>:
    <>
     <div className="profile-details">
      <div className="detail-line"><span>Access key</span><strong className="secret-hover">{rememberedKey||state.account.keyPreview||'Unavailable'}</strong></div>
      <div className="detail-line"><span>Plan</span><strong className={premium?'premium-value premium-sparkles':''}>{premium?'Premium':'Free'}</strong></div>
      <div className="detail-line"><span>Status</span><strong>{state.account.status==='active'?'Active':state.account.status}</strong></div>
      <div className="detail-line"><span>Duration</span><strong>{duration}</strong></div>
      <div className="detail-line"><span>Remaining</span><strong>{remaining==null?'Lifetime':`${remaining} days`}</strong></div>
      <div className="detail-line"><span>Activated</span><strong>{state.account.activatedAt?new Date(state.account.activatedAt).toLocaleDateString():'—'}</strong></div>
      <div className="detail-line"><span>Expires</span><strong>{state.account.expiresAt?new Date(state.account.expiresAt).toLocaleDateString():'Never'}</strong></div>
      <div className="detail-line"><span>HWID</span><strong className="secret-hover">{state.account.hwid||'Unavailable'}</strong></div>
     </div>
     <button className="text-action" disabled={busy} onClick={logout}>Forget key & sign out</button>
    </>
   }
  </div>
 </>
}

function CrosshairPreview({preset}:{preset:CrosshairPreset}){
 const s={opacity:preset.opacity,filter:preset.outline?`drop-shadow(0 0 1px ${preset.outlineColor}) drop-shadow(0 0 1px ${preset.outlineColor})`:'none'} as CSSProperties
 if(preset.kind==='image'&&preset.imageData)return <img className="custom-image" src={preset.imageData} style={{...s,width:preset.size,height:preset.size}}/>
 if(preset.kind==='dot')return <div className="dot" style={{...s,width:preset.size,height:preset.size,background:preset.color}}/>
 if(preset.kind==='circle')return <div className="circle" style={{...s,width:preset.size,height:preset.size,borderColor:preset.color,borderWidth:preset.thickness}}/>
 const half=Math.max(2,Math.round((preset.size-preset.gap*2)/2));return <div className="cross" style={{...s,width:preset.size,height:preset.size}}><i style={{background:preset.color,width:half,height:preset.thickness,right:`calc(50% + ${preset.gap}px)`,top:`calc(50% - ${preset.thickness/2}px)`}}/><i style={{background:preset.color,width:half,height:preset.thickness,left:`calc(50% + ${preset.gap}px)`,top:`calc(50% - ${preset.thickness/2}px)`}}/><i style={{background:preset.color,height:half,width:preset.thickness,bottom:`calc(50% + ${preset.gap}px)`,left:`calc(50% - ${preset.thickness/2}px)`}}/><i style={{background:preset.color,height:half,width:preset.thickness,top:`calc(50% + ${preset.gap}px)`,left:`calc(50% - ${preset.thickness/2}px)`}}/></div>
}

function Creator({draft,setDraft,onSave,onImport}:{draft:CrosshairPreset;setDraft:(p:CrosshairPreset)=>void;onSave:()=>void;onImport:()=>void}){
 const set=(k:keyof CrosshairPreset,v:any)=>setDraft({...draft,[k]:v});const kinds:CrosshairKind[]=['classic','dot','circle','image']
 return <><div className="page-head"><div><h1>{draft.id?'Edit':'Create'}</h1><p>Fine-tune a crosshair without clutter.</p></div><button className="primary" onClick={onSave}>Save</button></div><div className="creator-layout"><section className="editor-preview"><CrosshairPreview preset={draft}/><span>Live preview</span></section><section className="controls"><label>Name<input value={draft.name} onChange={e=>set('name',e.target.value)}/></label><label>Style<select value={draft.kind} onChange={e=>set('kind',e.target.value as CrosshairKind)}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>{draft.kind==='image'?<button className="quiet" onClick={onImport}><ImagePlus size={14}/>Choose image</button>:<label>Color<input type="color" value={draft.color} onChange={e=>set('color',e.target.value)}/></label>}<Range label="Size" value={draft.size} min={3} max={80} onChange={v=>set('size',v)}/>{draft.kind!=='dot'&&draft.kind!=='image'?<Range label="Thickness" value={draft.thickness} min={1} max={8} onChange={v=>set('thickness',v)}/>:null}{draft.kind==='classic'?<Range label="Gap" value={draft.gap} min={0} max={18} onChange={v=>set('gap',v)}/>:null}<Range label="Opacity" value={Math.round(draft.opacity*100)} min={20} max={100} onChange={v=>set('opacity',v/100)} suffix="%"/><label className="toggle-row"><span>Outline</span><input type="checkbox" checked={draft.outline} onChange={e=>set('outline',e.target.checked)}/></label></section></div></>
}
function Range({label,value,min,max,onChange,suffix='px'}:{label:string;value:number;min:number;max:number;onChange:(v:number)=>void;suffix?:string}){return <label className="range"><span>{label}<b>{value}{suffix}</b></span><input type="range" min={min} max={max} value={value} onChange={e=>onChange(Number(e.target.value))}/></label>}
function SettingsPage({state,update}:{state:VantaState;update:(p:any)=>void}){
 const hotkeys=['F6','F7','F8','F9','F10','F11','F12','Insert','Home']
 return <><div className="page-head"><div><h1>Settings</h1><p>Only the controls that matter.</p></div></div><div className="settings-list"><SettingToggle title="Launch at startup" body="Start Vanta with Windows." checked={state.settings.launchAtStartup} onChange={v=>update({launchAtStartup:v})}/><SettingToggle title="Overlay enabled" body="Keep the selected crosshair over your game." checked={state.settings.overlayEnabled} onChange={v=>update({overlayEnabled:v})}/><div className="setting-row"><span><b>Overlay toggle key</b><small>Show or hide the crosshair without opening Vanta.</small></span><select className="hotkey-select" value={state.settings.overlayHotkey||'F8'} onChange={e=>update({overlayHotkey:e.target.value})}>{hotkeys.map(key=><option key={key} value={key}>{key}</option>)}</select></div><div className="setting-row"><span><b>Horizontal offset</b><small>Move left or right from screen center.</small></span><div className="number-input"><input type="number" value={state.settings.offsetX} onChange={e=>update({offsetX:Number(e.target.value)})}/><em>px</em></div></div><div className="setting-row"><span><b>Vertical offset</b><small>Move up or down from screen center.</small></span><div className="number-input"><input type="number" value={state.settings.offsetY} onChange={e=>update({offsetY:Number(e.target.value)})}/><em>px</em></div></div></div></>}
function SettingToggle({title,body,checked,onChange}:{title:string;body:string;checked:boolean;onChange:(v:boolean)=>void}){return <div className="setting-row"><span><b>{title}</b><small>{body}</small></span><label className="switch"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><i/></label></div>}
