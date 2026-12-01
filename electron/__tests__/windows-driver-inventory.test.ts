import { expect, it } from 'vitest';
import { projectWindowsDriverInventory } from '../computer-use/windows-driver-inventory';

it('prioriza dispositivos cotejables y conserva sólo versión, producto y datos públicos del equipo', () => {
  const record = { category: 'Display', name: 'Intel Iris Xe', version: '31.0.101.1', provider: 'Intel', inf: 'oem18.inf',
    hardwareIds: ['PCI\\VEN_8086&DEV_A7A0&SUBSYS_12345678&REV_04', 'USB\\VID_1234&PID_5678\\SERIE-FICTICIA'], instanceId: 'SERIE-FICTICIA' };
  const later = Array.from({ length: 64 }, (_, index) => ({ category: 'SYSTEM', name: 'Componente ' + index, version: '1.2.3' }));
  const projected = projectWindowsDriverInventory({ manufacturer: 'OEM', model: 'Modelo', osName: 'Windows 11', drivers: [...later, record, record] });
  expect(projected).toMatchObject({ status: 'detected', model: 'Modelo', truncated: true });
  expect(projected.drivers).toHaveLength(60);
  expect(projected.drivers[0]).toMatchObject({ category: 'DISPLAY', hardwareIds: ['PCI\\VEN_8086&DEV_A7A0&SUBSYS_12345678', 'USB\\VID_1234&PID_5678'] });
  expect(JSON.stringify(projected)).not.toContain('SERIE-FICTICIA');
  expect(projectWindowsDriverInventory({ model: 'Modelo', drivers: null }).status).toBe('partial');
});
