import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { CrosshairPreset, VantaAccount, VantaSettings, VantaState } from './types'

const defaults: CrosshairPreset[] = [
  {id:'vanta-classic',name:'Vanta Classic',kind:'classic',color:'#ffffff',size:24,thickness:2,gap:5,opacity:1,outline:true,outlineColor:'#000000',createdAt:new Date(0).toISOString()},
  {id:'precision-dot',name:'Precision Dot',kind:'dot',color:'#ffffff',size:5,thickness:2,gap:0,opacity:1,outline:true,outlineColor:'#000000',createdAt:new Date(0).toISOString()},
  {id:'open-circle',name:'Open Circle',kind:'circle',color:'#ffffff',size:18,thickness:2,gap:0,opacity:1,outline:true,outlineColor:'#000000',createdAt:new Date(0).toISOString()},
  {id:'compact-cross',name:'Compact Cross',kind:'classic',color:'#58a6ff',size:18,thickness:2,gap:3,opacity:1,outline:true,outlineColor:'#000000',createdAt:new Date(0).toISOString()}
]
const defaultSettings:VantaSettings={overlayEnabled:false,activePresetId:'vanta-classic',offsetX:0,offsetY:0,launchAtStartup:false,hideWindowWhenActive:false,overlayHotkey:'F8'}
const defaultAccount:VantaAccount={username:'',loggedIn:false,plan:'free',status:'inactive',activatedAt:'',expiresAt:'',durationDays:null,keyId:'',keyPreview:'',hwid:''}

function file(){return path.join(app.getPath('userData'),'vanta-crosshair.json')}
function read():VantaState{
  try{
    const parsed=JSON.parse(fs.readFileSync(file(),'utf8')) as Partial<VantaState>
    return {version:app.getVersion(),presets:Array.isArray(parsed.presets)&&parsed.presets.length?parsed.presets:defaults,settings:{...defaultSettings,...parsed.settings},account:{...defaultAccount,...parsed.account}}
  }catch{return{version:app.getVersion(),presets:defaults,settings:defaultSettings,account:defaultAccount}}
}
function write(state:VantaState){fs.mkdirSync(path.dirname(file()),{recursive:true});fs.writeFileSync(file(),JSON.stringify({...state,version:app.getVersion()},null,2))}
export const store={
 get:()=>read(),
 save:(state:VantaState)=>{write(state);return read()},
 settings:(patch:Partial<VantaSettings>)=>{const s=read();s.settings={...s.settings,...patch};write(s);return s.settings},
 account:(patch:Partial<VantaAccount>)=>{const s=read();s.account={...s.account,...patch};write(s);return s.account},
 presets:(presets:CrosshairPreset[])=>{const s=read();s.presets=presets;write(s);return s.presets}
}
