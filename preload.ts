import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('vanta',{
 getState:()=>ipcRenderer.invoke('state:get'),
 setSettings:(next:unknown)=>ipcRenderer.invoke('settings:set',next),
 setAccount:(next:unknown)=>ipcRenderer.invoke('account:set',next),
 setValidatedAccount:(next:unknown)=>ipcRenderer.invoke('account:validated',next),
 saveAccessKey:(key:string)=>ipcRenderer.invoke('credential:save',key),
 readAccessKey:()=>ipcRenderer.invoke('credential:read'),
 clearAccessKey:()=>ipcRenderer.invoke('credential:clear'),
 getHardwareId:()=>ipcRenderer.invoke('device:hwid'),
 getDeviceInfo:(includeActivity=false)=>ipcRenderer.invoke('device:info',includeActivity),
 savePreset:(preset:unknown)=>ipcRenderer.invoke('preset:save',preset),
 deletePreset:(id:string)=>ipcRenderer.invoke('preset:delete',id),
 importImage:()=>ipcRenderer.invoke('preset:importImage'),
 fetchOnline:()=>ipcRenderer.invoke('online:fetch'),
 importOnline:(item:unknown)=>ipcRenderer.invoke('online:import',item),
 setActive:(id:string)=>ipcRenderer.invoke('preset:active',id),
 toggleOverlay:(enabled:boolean)=>ipcRenderer.invoke('overlay:toggle',enabled),
 onOverlayChanged:(callback:(enabled:boolean)=>void)=>{const handler=(_event:unknown,enabled:boolean)=>callback(enabled);ipcRenderer.on('overlay:changed',handler);return()=>ipcRenderer.removeListener('overlay:changed',handler)},
 closeWindow:()=>ipcRenderer.invoke('window:close'),
 minimizeWindow:()=>ipcRenderer.invoke('window:minimize')
})
