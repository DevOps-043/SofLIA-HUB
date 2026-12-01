import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launchProjectFixture } from '../project-panel/launch.mjs';

const reports = resolve(process.argv[2] || 'openspec/changes/redesign-task-editor/reports');
let app;
try {
  await mkdir(reports, { recursive: true });
  app = await launchProjectFixture('task-board');
  const { page } = app;
  page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const capture = async name => {
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => undefined))));
    await app.capture(resolve(reports, name));
  };
  const resize = async (width, height) => {
    await app.resize(width, height);
    // Windows ajusta el ancho dos píxeles en la ventana oculta con DPI al 125 %.
    await page.waitForFunction(expected => Math.abs(innerWidth - expected) <= 2, width, { polling: 50 });
  };
  await resize(1440, 1000);
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.getByRole('button', { name: /Diseñar la nueva página/ }).waitFor();
  const boardBefore = await page.getByLabel('Tablero de tareas').boundingBox();
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Nueva tarea', exact: true });
  await dialog.waitFor();
  if (await page.getByLabel('Título de la tarea').evaluate(node => node !== document.activeElement)) throw new Error('El título no recibe el foco inicial.');
  const boardAfter = await page.getByLabel('Tablero de tareas').boundingBox();
  if (boardBefore.y !== boardAfter.y) throw new Error('El editor desplazó el tablero.');
  await page.getByLabel('Título de la tarea').fill('Preparar el lanzamiento del equipo');
  await page.getByLabel('Descripción', { exact: true }).fill('Reunir las referencias de diseño y coordinar la entrega con el equipo.');
  await page.getByLabel('Fecha de inicio', { exact: true }).fill('2026-11-01');
  await page.getByLabel('Fecha límite', { exact: true }).fill('2026-11-10');
  await page.getByRole('combobox', { name: 'Estado', exact: true }).click();
  for (const name of ['Backlog', 'Pendientes', 'Por hacer', 'En curso', 'En revisión', 'Completadas', 'Canceladas']) await page.getByRole('option', { name, exact: true }).waitFor();
  await capture('editor-estados-oscuro.png');
  await page.getByRole('option', { name: 'En curso', exact: true }).click();
  await page.getByRole('button', { name: 'Añadir vínculo', exact: true }).click();
  await page.getByLabel('Nombre del recurso 1').fill('Documento de lanzamiento');
  await page.getByLabel('Enlace del recurso 1').fill('https://example.test/lanzamiento');
  await capture('editor-oscuro.png');
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await capture('editor-claro.png');
  await resize(390, 844);
  await capture('editor-compacto.png');
  const fits = await dialog.evaluate(node => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().right <= innerWidth);
  if (!fits) throw new Error('La ventana desborda horizontalmente.');
  await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' });
  if (await page.getByRole('button', { name: 'Nueva tarea', exact: true }).evaluate(node => node !== document.activeElement)) throw new Error('El cierre no restauró el foco.');
  await resize(1440, 1000);
  await page.getByRole('button', { name: /Diseñar la nueva página/ }).click();
  await page.getByRole('dialog', { name: 'Detalle de tarea' }).waitFor();
  await page.getByLabel('Fecha de inicio', { exact: true }).fill('2026-10-25');
  await page.getByRole('button', { name: 'Guardar tarea', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: /Diseñar la nueva página/ }).click();
  const reopenedDate = page.getByLabel('Fecha de inicio', { exact: true });
  if (await reopenedDate.inputValue() !== '2026-10-25') throw new Error('La fecha guardada no aparece al volver a abrir la tarea.');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click();
  await page.getByLabel('Título de la tarea').fill('Preparar el lanzamiento del equipo');
  await page.getByRole('combobox', { name: 'Estado', exact: true }).click();
  await page.getByRole('option', { name: 'En curso', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar tarea', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('region', { name: 'En curso', exact: true })
    .getByRole('button', { name: /Preparar el lanzamiento del equipo/ }).waitFor();
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Smoke Electron correcto: modal, tablero inmóvil, siete estados, recursos, creación, fecha persistida al editar, Escape, foco, claro/oscuro y vista compacta. Datos simulados.');
} finally { await app?.close(); }
