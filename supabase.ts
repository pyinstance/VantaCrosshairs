export type VantaPlan = 'free' | 'premium'

export interface DeviceInfo {
  hostname: string
  localIp: string
  macAddress: string
  hwid: string
  osVersion: string
  architecture: string
  platform: string
  appVersion: string
  fingerprint: string
  currentApp: string
}

export interface KeySession {
  keyId: string
  username: string
  plan: VantaPlan
  status: 'active' | 'expired' | 'revoked'
  activatedAt: string
  expiresAt: string
  durationDays: number | null
  keyPreview: string
}

const url = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '')
export const supabaseConfigured = Boolean(url && anonKey)

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!supabaseConfigured) throw new Error('Supabase is not configured. Add the project URL and publishable key to .env.')
  const response = await fetch(`${url}${path}`, init)
  const text = await response.text()
  let body: any = null
  try { body = text ? JSON.parse(text) : null } catch { body = text }
  if (!response.ok) throw new Error(body?.message || body?.error_description || body?.error || `Request failed (${response.status})`)
  return body as T
}

export async function loginWithKey(key: string, device: DeviceInfo): Promise<KeySession> {
  const rows = await api<any[]>('/rest/v1/rpc/redeem_vanta_key', {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_key: key.trim(),
      p_hwid: device.hwid,
      p_device: {
        hostname: device.hostname,
        local_ip: device.localIp,
        mac_address: device.macAddress,
        os_version: device.osVersion,
        architecture: device.architecture,
        platform: device.platform,
        app_version: device.appVersion,
        fingerprint: device.fingerprint,
        current_app: device.currentApp || '',
      },
    }),
  })
  const row = Array.isArray(rows) ? rows[0] : rows
  if (!row) throw new Error('Invalid Vanta key.')
  return {
    keyId: String(row.key_id || ''),
    username: String(row.username || 'Vanta User'),
    plan: row.plan === 'premium' ? 'premium' : 'free',
    status: row.status === 'revoked' ? 'revoked' : row.status === 'expired' ? 'expired' : 'active',
    activatedAt: String(row.activated_at || ''),
    expiresAt: String(row.expires_at || ''),
    durationDays: row.duration_days == null ? null : Number(row.duration_days),
    keyPreview: String(row.key_preview || ''),
  }
}

export async function updatePresence(key: string, device: DeviceInfo): Promise<void> {
  await api('/rest/v1/rpc/update_vanta_presence', {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_key: key.trim(),
      p_hwid: device.hwid,
      p_device: {
        hostname: device.hostname,
        local_ip: device.localIp,
        mac_address: device.macAddress,
        os_version: device.osVersion,
        architecture: device.architecture,
        platform: device.platform,
        app_version: device.appVersion,
        fingerprint: device.fingerprint,
        current_app: device.currentApp || '',
      },
    }),
  })
}

export async function getActiveUserCount(): Promise<number> {
  const body = await api<any>('/rest/v1/rpc/get_vanta_active_user_count', {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })
  const value = Array.isArray(body) ? body[0] : body
  return Number(value || 0)
}
