import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const readWindows = promisify(execFile);
const DEVICE_CLASSES = ['DISPLAY', 'NET', 'MEDIA', 'BLUETOOTH', 'CAMERA', 'IMAGE', 'SCSIADAPTER', 'HDC', 'SYSTEM', 'USB', 'SENSOR', 'BIOMETRIC'];
const MAX_DRIVERS = 60;
const PRODUCT_ID = /^(?:PCI\\VEN_[\dA-F]{4}&DEV_[\dA-F]{4}(?:&SUBSYS_[\dA-F]{8})?|USB\\VID_[\dA-F]{4}&PID_[\dA-F]{4})/i;

// Los identificadores de instancia enlazan los dispositivos presentes con
// sus controladores dentro de Windows y se quedan en la consulta local.
const INVENTORY_QUERY = String.raw`
  $ErrorActionPreference = 'Stop'
  [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  $system = $null
  $os = $null
  $releaseLabel = $null
  $drivers = $null
  try { $system = Get-CimInstance Win32_ComputerSystem -Property Manufacturer,Model } catch {}
  try { $os = Get-CimInstance Win32_OperatingSystem -Property Caption,Version,BuildNumber } catch {}
  try { $releaseLabel = Get-ItemPropertyValue 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -Name DisplayVersion } catch {}
  try {
    $present = @{}
    Get-CimInstance Win32_PnPEntity -Filter 'Present = TRUE' -Property PNPDeviceID,HardwareID | ForEach-Object {
      if ($_.PNPDeviceID) { $present[$_.PNPDeviceID] = @($_.HardwareID | Select-Object -First 4) }
    }
    $drivers = @(
      Get-CimInstance Win32_PnPSignedDriver -Property DeviceID,DeviceName,DeviceClass,DriverVersion,DriverProviderName,InfName |
        Where-Object { $_.DeviceID -and $present.ContainsKey($_.DeviceID) } |
        ForEach-Object {
          [pscustomobject]@{ name = $_.DeviceName; category = $_.DeviceClass; version = $_.DriverVersion;
            provider = $_.DriverProviderName; inf = $_.InfName; hardwareIds = $present[$_.DeviceID] }
        }
    )
  } catch {}
  [pscustomobject]@{ manufacturer = $system.Manufacturer; model = $system.Model; osName = $os.Caption;
    osVersion = $os.Version; build = $os.BuildNumber; releaseLabel = $releaseLabel; drivers = $drivers } | ConvertTo-Json -Depth 4 -Compress
`;

/** Proyecta sólo campos usados para cotejar paquetes. */
export function projectWindowsDriverInventory(raw: Record<string, unknown>) {
  const drivers = new Map<string, { name: string; category: string; version: string; provider: string; inf: string; hardwareIds: string[] }>();
  const records = Array.isArray(raw.drivers) ? raw.drivers as Array<Record<string, unknown>> : [];
  for (const item of records) {
    if (!item || typeof item !== 'object') continue;
    const category = clean(item.category).toUpperCase();
    const name = clean(item.name);
    const version = clean(item.version);
    if (!DEVICE_CLASSES.includes(category) || !name || !version) continue;
    const provider = clean(item.provider);
    const inf = clean(item.inf);
    const hardwareIds = [...new Set((Array.isArray(item.hardwareIds) ? item.hardwareIds : [])
      .map(value => clean(value).match(PRODUCT_ID)?.[0]?.toUpperCase()).filter((id): id is string => Boolean(id)))];
    const key = JSON.stringify([category, name, version, provider, inf, hardwareIds]);
    drivers.set(key, { name, category, version, provider, inf, hardwareIds });
  }
  const manufacturer = clean(raw.manufacturer);
  const model = clean(raw.model);
  const osName = clean(raw.osName);
  const status = !model && !drivers.size ? 'unavailable' : manufacturer && model && osName && drivers.size ? 'detected' : 'partial';
  return {
    status, manufacturer, model, osName, osVersion: clean(raw.osVersion), build: clean(raw.build), releaseLabel: clean(raw.releaseLabel),
    drivers: [...drivers.values()].sort((a, b) => DEVICE_CLASSES.indexOf(a.category) - DEVICE_CLASSES.indexOf(b.category)).slice(0, MAX_DRIVERS),
    truncated: drivers.size > MAX_DRIVERS,
  };
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, 160) : '';
}

export async function readWindowsDriverInventory() {
  if (process.platform !== 'win32') return { status: 'unsupported' };
  try {
    const powerShell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const { stdout } = await readWindows(powerShell, [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(INVENTORY_QUERY, 'utf16le').toString('base64'),
    ], { windowsHide: true, timeout: 12_000, maxBuffer: 512 * 1024, encoding: 'utf8' });
    return projectWindowsDriverInventory(JSON.parse(stdout));
  } catch {
    return { status: 'unavailable' };
  }
}
