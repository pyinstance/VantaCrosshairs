export type CrosshairKind = 'classic' | 'dot' | 'circle' | 'image'
export interface CrosshairPreset {
  id: string
  name: string
  kind: CrosshairKind
  color: string
  size: number
  thickness: number
  gap: number
  opacity: number
  outline: boolean
  outlineColor: string
  imageData?: string
  createdAt: string
}
export interface VantaSettings {
  overlayEnabled: boolean
  activePresetId: string
  offsetX: number
  offsetY: number
  launchAtStartup: boolean
  hideWindowWhenActive: boolean
  overlayHotkey: string
}
export interface VantaAccount {
  username: string
  loggedIn: boolean
  plan: 'free' | 'premium'
  status: 'inactive' | 'active' | 'expired' | 'revoked'
  activatedAt: string
  expiresAt: string
  durationDays: number | null
  keyId: string
  keyPreview: string
  hwid: string
}
export interface VantaState {
  version: string
  presets: CrosshairPreset[]
  settings: VantaSettings
  account: VantaAccount
}
