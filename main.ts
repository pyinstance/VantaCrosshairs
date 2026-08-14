import { app, BrowserWindow, dialog, globalShortcut, ipcMain, safeStorage, screen } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import https from 'node:https'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import { store } from './store'
import type { CrosshairPreset, VantaSettings } from './types'

const devStorageRoot=path.join(app.getPath('appData'),'Vanta Crosshair Dev')
const devSessionRoot=path.join(app.getPath('temp'),'Vanta Crosshair Dev Cache')
if(!app.isPackaged){
 try{fs.mkdirSync(devStorageRoot,{recursive:true})}catch{}
 try{fs.mkdirSync(devSessionRoot,{recursive:true})}catch{}
 app.setPath('userData',devStorageRoot)
 app.setPath('sessionData',devSessionRoot)
 app.commandLine.appendSwitch('disk-cache-dir',devSessionRoot)
}

let mainWindow:BrowserWindow|null=null
let overlayWindow:BrowserWindow|null=null
let logoDataCache=''
const iconPath=()=>app.isPackaged?path.join(process.resourcesPath,'build-resources','icon.png'):path.join(__dirname,'..','build-resources','icon.png')
const rememberedKeyFile=()=>path.join(app.getPath('userData'),'vanta-access-key.bin')
let hwidCache=''
function hardwareId(){
 if(hwidCache)return hwidCache
 let seed=''
 if(process.platform==='win32'){
  try{
   const out=execFileSync('reg.exe',['query','HKLM\\SOFTWARE\\Microsoft\\Cryptography','/v','MachineGuid'],{encoding:'utf8',windowsHide:true,timeout:2500})
   const match=out.match(/MachineGuid\s+REG_SZ\s+([^\r\n]+)/i)
   if(match)seed=match[1].trim()
  }catch{}
 }
 if(!seed)seed=`${os.hostname()}|${process.arch}|${process.platform}`
 hwidCache=crypto.createHash('sha256').update(`vanta:${seed}`).digest('hex').toUpperCase()
 return hwidCache
}

function getPrimaryNetwork(){
 const nets=os.networkInterfaces()
 let localIp=''
 let macAddress=''
 for(const group of Object.values(nets) as Array<ReturnType<typeof os.networkInterfaces>[string]>){
  for(const item of group||[]){
   if(!item)continue
   const family=String(item.family)
   if(item.internal||family!=='IPv4')continue
   if(!localIp)localIp=item.address||''
   if(!macAddress&&item.mac&&item.mac!=='00:00:00:00:00:00')macAddress=item.mac.toUpperCase()
  }
 }
 return {localIp,macAddress}
}
function currentForegroundApp(){
 if(process.platform!=='win32')return ''
 try{
  const ps=`Add-Type @'
using System;
using System.Runtime.InteropServices;
public class VantaWin32 {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
}
'@;
$h=[VantaWin32]::GetForegroundWindow();
$pid2=0;
[VantaWin32]::GetWindowThreadProcessId($h,[ref]$pid2)|Out-Null;
$p=Get-Process -Id $pid2 -ErrorAction SilentlyContinue;
if($p){ $p.ProcessName }`
  const out=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',ps],{encoding:'utf8',windowsHide:true,timeout:1800})
  return String(out||'').trim().slice(0,120)
 }catch{return ''}
}
function deviceInfo(includeActivity=false){
 const {localIp,macAddress}=getPrimaryNetwork()
 const hostname=os.hostname()
 const hwid=hardwareId()
 const osVersion=`${os.type()} ${os.release()}`
 const architecture=os.arch()
 const platform=os.platform()
 const appVersion=app.getVersion()
 const fingerprint=crypto.createHash('sha256')
  .update([hostname,macAddress,hwid,osVersion,architecture].join('|'))
  .digest('hex')
  .toUpperCase()
 const currentApp=includeActivity?currentForegroundApp():''
 return {hostname,localIp,macAddress,hwid,osVersion,architecture,platform,appVersion,fingerprint,currentApp}
}
function saveRememberedKey(value:string){
 const clean=String(value||'').trim()
 if(!clean){try{fs.unlinkSync(rememberedKeyFile())}catch{};return true}
 if(!safeStorage.isEncryptionAvailable())throw new Error('Secure credential storage is not available on this PC.')
 fs.mkdirSync(path.dirname(rememberedKeyFile()),{recursive:true})
 fs.writeFileSync(rememberedKeyFile(),safeStorage.encryptString(clean))
 return true
}
function readRememberedKey(){
 try{
  if(!safeStorage.isEncryptionAvailable())return ''
  return safeStorage.decryptString(fs.readFileSync(rememberedKeyFile()))
 }catch{return ''}
}

interface OnlineCrosshair { id:string; name:string; url:string; source:string; path:string; animated:boolean }

function overlayLogoData(){
 if(logoDataCache)return logoDataCache
 try{logoDataCache=`data:image/png;base64,${fs.readFileSync(iconPath()).toString('base64')}`}catch{logoDataCache=''}
 return logoDataCache
}
function getJson(url:string):Promise<any>{
 return new Promise((resolve,reject)=>{const req=https.get(url,{headers:{'User-Agent':'Vanta-Crosshair/1.1','Accept':'application/vnd.github+json'}},res=>{
  if(res.statusCode&&[301,302,303,307,308].includes(res.statusCode)&&res.headers.location){res.resume();getJson(res.headers.location).then(resolve,reject);return}
  if(!res.statusCode||res.statusCode<200||res.statusCode>=300){res.resume();reject(new Error(`Online library returned HTTP ${res.statusCode??'unknown'}.`));return}
  const chunks:Buffer[]=[];let size=0;res.on('data',(c:Buffer)=>{size+=c.length;if(size>12_000_000){req.destroy(new Error('Online catalog is too large.'));return}chunks.push(c)});res.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch{reject(new Error('Online library returned invalid data.'))}})
 });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(new Error('Online library request timed out.')))})
}
function isAnimatedImage(buffer:Buffer,ext:string){
 const e=ext.toLowerCase()
 if(e==='.gif')return true
 if(e==='.png')return buffer.includes(Buffer.from('acTL','ascii'))
 if(e==='.webp')return buffer.includes(Buffer.from('ANIM','ascii'))||buffer.includes(Buffer.from('ANMF','ascii'))
 if(e==='.svg'){
  const text=buffer.toString('utf8').toLowerCase()
  return /<animate(?:transform|motion)?\b/.test(text)||/@keyframes\b/.test(text)||/animation\s*:/.test(text)
 }
 return false
}
function getBuffer(url:string,redirects=0):Promise<{body:Buffer;contentType:string}>{
 return new Promise((resolve,reject)=>{if(redirects>5){reject(new Error('Too many redirects.'));return}const req=https.get(url,{headers:{'User-Agent':'Vanta-Crosshair/1.1','Accept':'image*'}},res=>{
  if(res.statusCode&&[301,302,303,307,308].includes(res.statusCode)&&res.headers.location){res.resume();getBuffer(new URL(res.headers.location,url).toString(),redirects+1).then(resolve,reject);return}
  if(!res.statusCode||res.statusCode<200||res.statusCode>=300){res.resume();reject(new Error(`Crosshair download returned HTTP ${res.statusCode??'unknown'}.`));return}
  const chunks:Buffer[]=[];let size=0;res.on('data',(c:Buffer)=>{size+=c.length;if(size>3_000_000){req.destroy(new Error('Crosshair image is too large.'));return}chunks.push(c)});res.on('end',()=>resolve({body:Buffer.concat(chunks),contentType:String(res.headers['content-type']||'application/octet-stream').split(';')[0]}))
 });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(new Error('Crosshair download timed out.')))})
}
const discoverySources=[
 {owner:'lacymorrow',repo:'crossover',label:'CrossOver'},
 {owner:'mac0ten',repo:'Crosshair-Customizer',label:'Crosshair Customizer'}
] as const

async function repoTree(owner:string,repo:string){
 for(const branch of ['main','master']){
  try{
   const tree=await getJson(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`)
   if(Array.isArray(tree?.tree))return {branch,rows:tree.tree}
  }catch{}
 }
 return {branch:'main',rows:[] as any[]}
}
async function fetchOnlineCrosshairs():Promise<OnlineCrosshair[]>{
 const unique=new Map<string,OnlineCrosshair>()
 const allowed=/\.(png|webp|gif|svg|jpg|jpeg|bmp)$/i
 const namedCrosshair=/(crosshair|reticle|sight|crosshairs|reticles|hud|aim|dot|scope|chevron)/i
 const ignore=/(logo|banner|screenshot|preview|readme|avatar|icon|favicon|installer|background|wallpaper)/i

 for(const source of discoverySources){
  const {branch,rows}=await repoTree(source.owner,source.repo)

  const files=rows.filter((x:any)=>{
   if(x?.type!=='blob'||typeof x.path!=='string'||!allowed.test(x.path))return false

   const filePath=x.path.replace(/\\/g,'/')
   if(ignore.test(filePath))return false

   if(source.repo==='crossover'){
    return namedCrosshair.test(filePath)||
      /(^|\/)(assets?|public|sights?|crosshairs?|reticles?)(\/|$)/i.test(filePath)
   }

   if(source.repo==='Crosshair-Customizer'){
    return namedCrosshair.test(filePath)||
      /(^|\/)(presets?|user_uploads|crosshairs?)(\/|$)/i.test(filePath)
   }

   return namedCrosshair.test(filePath)
  })

  for(const x of files){
   const encoded=x.path.split('/').map((q:string)=>encodeURIComponent(q)).join('/')
   const raw=`https://raw.githubusercontent.com/${source.owner}/${source.repo}/${branch}/${encoded}`
   const ext=path.extname(x.path).toLowerCase()
   const normalizedPath=x.path.replace(/\\/g,'/').toLowerCase()
   const name=path.basename(x.path,path.extname(x.path))
    .replace(/[-_]+/g,' ')
    .replace(/\b\w/g,(c:string)=>c.toUpperCase())
   const key=`${source.owner}/${source.repo}/${x.path}`

   const animated=ext==='.gif'

   unique.set(key,{
    id:String(x.sha||crypto.createHash('sha1').update(key).digest('hex')),
    name:name||'Crosshair',
    url:raw,
    source:`${source.label} · GitHub`,
    path:x.path,
    animated
   })
  }
 }

 const items=[...unique.values()]
  .sort((a,b)=>Number(a.animated)-Number(b.animated)||a.name.localeCompare(b.name))
  .slice(0,700)

 if(!items.length)throw new Error('Discovery could not load any crosshairs. Check your internet connection, then press Refresh.')
 return items
}


function createMainWindow(){
 mainWindow=new BrowserWindow({width:760,height:520,minWidth:680,minHeight:460,backgroundColor:'#0c0d11',frame:false,icon:iconPath(),webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}})
 mainWindow.on('close',()=>{if(!shuttingDown)shutdownVanta()})
 mainWindow.on('closed',()=>{mainWindow=null})
 const dev=process.env.VITE_DEV_SERVER_URL
 if(dev)mainWindow.loadURL(dev);else mainWindow.loadFile(path.join(__dirname,'..','dist','index.html'))
}
function selectedPreset(){const s=store.get();return s.presets.find(p=>p.id===s.settings.activePresetId)||s.presets[0]}
function cssCrosshair(p:CrosshairPreset){
 const shadow=p.outline?`drop-shadow(0 0 1px ${p.outlineColor}) drop-shadow(0 0 1px ${p.outlineColor})`:'none'
 if(p.kind==='image'&&p.imageData)return `<img src="${p.imageData}" style="width:${p.size}px;height:${p.size}px;object-fit:contain;opacity:${p.opacity};filter:${shadow};pointer-events:none"/>`
 if(p.kind==='dot')return `<div style="width:${p.size}px;height:${p.size}px;border-radius:50%;background:${p.color};opacity:${p.opacity};filter:${shadow}"></div>`
 if(p.kind==='circle')return `<div style="width:${p.size}px;height:${p.size}px;border:${p.thickness}px solid ${p.color};border-radius:50%;opacity:${p.opacity};filter:${shadow};box-sizing:border-box"></div>`
 const half=Math.max(2,Math.round((p.size-p.gap*2)/2))
 return `<div style="position:relative;width:${p.size}px;height:${p.size}px;opacity:${p.opacity};filter:${shadow}"><i style="position:absolute;background:${p.color};width:${half}px;height:${p.thickness}px;right:calc(50% + ${p.gap}px);top:calc(50% - ${p.thickness/2}px)"></i><i style="position:absolute;background:${p.color};width:${half}px;height:${p.thickness}px;left:calc(50% + ${p.gap}px);top:calc(50% - ${p.thickness/2}px)"></i><i style="position:absolute;background:${p.color};height:${half}px;width:${p.thickness}px;bottom:calc(50% + ${p.gap}px);left:calc(50% - ${p.thickness/2}px)"></i><i style="position:absolute;background:${p.color};height:${half}px;width:${p.thickness}px;top:calc(50% + ${p.gap}px);left:calc(50% - ${p.thickness/2}px)"></i></div>`
}
function overlayHtml(p:CrosshairPreset,s:VantaSettings){
 const logo=overlayLogoData()
 return `<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden;font-family:Inter,Segoe UI,Arial,sans-serif"><div style="position:absolute;left:calc(50% + ${s.offsetX}px);top:calc(50% + ${s.offsetY}px);transform:translate(-50%,-50%);display:grid;place-items:center">${cssCrosshair(p)}</div><div style="position:absolute;right:18px;top:14px;display:flex;align-items:center;gap:7px;color:rgba(255,255,255,.78);font-size:11px;font-weight:500;letter-spacing:.01em;text-shadow:0 1px 3px rgba(0,0,0,.9);white-space:nowrap;pointer-events:none">${logo?`<img src="${logo}" style="width:15px;height:15px;border-radius:4px;object-fit:cover;opacity:.92"/>`:''}<span style="color:rgba(255,255,255,.24)">|</span><span>Dev @vgy7j</span><span style="color:rgba(255,255,255,.24)">|</span><span>Vanta Crosshairs</span></div></body></html>`
}
function destroyOverlay(){if(overlayWindow&&!overlayWindow.isDestroyed())overlayWindow.destroy();overlayWindow=null}
function refreshOverlay(){
 const s=store.get();if(!s.settings.overlayEnabled){destroyOverlay();return}
 const display=screen.getPrimaryDisplay();const {x,y,width,height}=display.bounds
 if(!overlayWindow||overlayWindow.isDestroyed()){
  overlayWindow=new BrowserWindow({x,y,width,height,transparent:true,frame:false,resizable:false,movable:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,hasShadow:false,show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}})
  overlayWindow.setIgnoreMouseEvents(true,{forward:true});overlayWindow.setAlwaysOnTop(true,'screen-saver');overlayWindow.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true})
 }
 overlayWindow.setBounds({x,y,width,height});overlayWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(overlayHtml(selectedPreset(),s.settings))}`);overlayWindow.once('ready-to-show',()=>overlayWindow?.showInactive())
}
function updateStartup(enabled:boolean){if(process.platform==='win32')app.setLoginItemSettings({openAtLogin:enabled})}
function toggleOverlayFromHotkey(){
 const current=store.get().settings.overlayEnabled
 store.settings({overlayEnabled:!current})
 refreshOverlay()
 mainWindow?.webContents.send('overlay:changed',!current)
}
function registerOverlayHotkey(accelerator:string){
 globalShortcut.unregisterAll()
 const key=String(accelerator||'F8').trim()||'F8'
 try{return globalShortcut.register(key,toggleOverlayFromHotkey)}catch{return false}
}
let shuttingDown=false
function shutdownVanta(){
 if(shuttingDown)return
 shuttingDown=true
 destroyOverlay()
 globalShortcut.unregisterAll()
 app.quit()
}

app.whenReady().then(()=>{
 createMainWindow()
 const s=store.get()
 updateStartup(s.settings.launchAtStartup)
 registerOverlayHotkey(s.settings.overlayHotkey)
 if(s.settings.overlayEnabled)refreshOverlay()
})
app.on('before-quit',()=>{shuttingDown=true;destroyOverlay();globalShortcut.unregisterAll()})
app.on('will-quit',()=>globalShortcut.unregisterAll())
app.on('window-all-closed',()=>{destroyOverlay();if(process.platform!=='darwin')app.quit()})

ipcMain.handle('state:get',()=>store.get())
ipcMain.handle('settings:set',(_e,patch:Partial<VantaSettings>)=>{
 const settings=store.settings(patch)
 if(typeof patch.launchAtStartup==='boolean')updateStartup(patch.launchAtStartup)
 if(typeof patch.overlayHotkey==='string')registerOverlayHotkey(settings.overlayHotkey)
 refreshOverlay()
 return settings
})
ipcMain.handle('account:set',(_e,patch:any)=>{
 const allowed:any={}
 for(const key of ['username','loggedIn','status','activatedAt','expiresAt','durationDays','keyId','keyPreview','hwid'])if(patch&&Object.prototype.hasOwnProperty.call(patch,key))allowed[key]=patch[key]
 return store.account(allowed)
})
ipcMain.handle('account:validated',(_e,patch:any)=>{
 const allowed:any={}
 for(const key of ['username','loggedIn','plan','status','activatedAt','expiresAt','durationDays','keyId','keyPreview','hwid'])if(patch&&Object.prototype.hasOwnProperty.call(patch,key))allowed[key]=patch[key]
 return store.account(allowed)
})
ipcMain.handle('credential:save',(_e,key:string)=>saveRememberedKey(key))
ipcMain.handle('credential:read',()=>readRememberedKey())
ipcMain.handle('credential:clear',()=>saveRememberedKey(''))
ipcMain.handle('device:hwid',()=>hardwareId())
ipcMain.handle('device:info',(_e,includeActivity=false)=>deviceInfo(Boolean(includeActivity)))
ipcMain.handle('preset:save',(_e,preset:CrosshairPreset)=>{const s=store.get();const normalized={...preset,id:preset.id||crypto.randomUUID(),createdAt:preset.createdAt||new Date().toISOString()};const i=s.presets.findIndex(p=>p.id===normalized.id);if(i>=0)s.presets[i]=normalized;else s.presets.unshift(normalized);store.presets(s.presets);refreshOverlay();return normalized})
ipcMain.handle('preset:delete',(_e,id:string)=>{const s=store.get();if(s.presets.length<=1)throw new Error('Keep at least one crosshair in your library.');const presets=s.presets.filter(p=>p.id!==id);store.presets(presets);if(s.settings.activePresetId===id)store.settings({activePresetId:presets[0].id});refreshOverlay();return true})
ipcMain.handle('preset:active',(_e,id:string)=>{store.settings({activePresetId:id});refreshOverlay();return true})
ipcMain.handle('overlay:toggle',(_e,enabled:boolean)=>{store.settings({overlayEnabled:enabled});refreshOverlay();return enabled})
ipcMain.handle('preset:importImage',async()=>{const r=await dialog.showOpenDialog(mainWindow!,{properties:['openFile'],filters:[{name:'Crosshair images',extensions:['png','webp','jpg','jpeg','gif']}]});if(r.canceled||!r.filePaths[0])return null;const f=r.filePaths[0],ext=path.extname(f).slice(1).toLowerCase(),mime=ext==='jpg'||ext==='jpeg'?'image/jpeg':`image/${ext}`;const data=`data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;return{name:path.basename(f,path.extname(f)),imageData:data}})
ipcMain.handle('online:fetch',async()=>fetchOnlineCrosshairs())
ipcMain.handle('online:import',async(_e,item:OnlineCrosshair)=>{
 if(!item||typeof item.url!=='string')throw new Error('Unsupported discovery item.')
 const u=new URL(item.url)
 const allowedSource=u.hostname==='raw.githubusercontent.com'&&discoverySources.some(s=>u.pathname.startsWith(`/${s.owner}/${s.repo}/`))
 if(!allowedSource)throw new Error('Unsupported discovery source.')
 const ext=path.extname(new URL(item.url).pathname).toLowerCase()
 if(!['.png','.webp','.gif','.svg','.jpg','.jpeg'].includes(ext))throw new Error('Unsupported crosshair image type.')
 const r=await getBuffer(item.url)
 const actualAnimated=isAnimatedImage(r.body,ext)
 if(actualAnimated&&store.get().account.plan!=='premium')throw new Error('Premium is required for animated crosshairs.')
 const fallback=ext==='.svg'?'image/svg+xml':ext==='.png'?'image/png':ext==='.gif'?'image/gif':(ext==='.jpg'||ext==='.jpeg')?'image/jpeg':'image/webp'
 const mime=r.contentType.startsWith('image/')?r.contentType:fallback
 const preset:CrosshairPreset={id:`online-${crypto.randomUUID()}`,name:String(item.name||'Online Crosshair').slice(0,80),kind:'image',color:'#ffffff',size:42,thickness:2,gap:0,opacity:1,outline:false,outlineColor:'#000000',imageData:`data:${mime};base64,${r.body.toString('base64')}`,createdAt:new Date().toISOString()}
 const state=store.get();state.presets.unshift(preset);store.presets(state.presets);return preset
})
ipcMain.handle('window:close',()=>{shutdownVanta();return true})
ipcMain.handle('window:minimize',()=>mainWindow?.minimize())
