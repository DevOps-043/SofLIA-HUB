import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launchProjectFixture } from '../project-panel/launch.mjs';
const reports = resolve(process.argv[2] || 'openspec/changes/unify-project-resources-and-chats/reports');
let app;
try {
 await mkdir(reports, { recursive: true });
 app = await launchProjectFixture('project-resources');
 const { page } = app; page.setDefaultTimeout(15000); const errors = []; page.on('pageerror', error => errors.push(error.message));
 const capture = async name => {
  await page.evaluate(() => document.fonts.ready);
  await app.capture(resolve(reports, name));
 };
 await page.getByRole('button', { name: 'Vista previa de Notas del proyecto.md', exact: true }).waitFor();
 const linkDrive = page.getByRole('button', { name: 'Vincular Drive', exact: true });
 await linkDrive.locator('img').evaluate(icon => icon.decode());
 if (await page.getByRole('button', { name: 'Añadir colaborador', exact: true }).count() || await page.getByRole('button', { name: 'Añadir tarea', exact: true }).count()) throw new Error('Persisten las acciones superiores.');
 if (await page.getByRole('textbox').count() !== 2) throw new Error('Archivos debe tener sólo la búsqueda del lateral y Buscar archivos.');
 await capture('proyecto-archivos-claro.png'); await page.evaluate(() => document.documentElement.classList.add('dark')); await capture('proyecto-archivos-oscuro.png');
 await page.getByRole('button', { name: 'Vista previa de Notas del proyecto.md', exact: true }).click(); await page.getByText(/Simplificar el trabajo/).waitFor(); await capture('proyecto-archivo-vista-previa.png'); await page.getByRole('button', { name: 'Cerrar ventana', exact: true }).click();
 await linkDrive.click(); await page.getByRole('button', { name: 'Brief del proyecto.pdf', exact: true }).waitFor();
 await capture('proyecto-selector-drive.png'); await page.getByRole('button', { name: 'Diseño', exact: false }).last().click(); await page.getByRole('button', { name: 'Brief del proyecto.pdf', exact: true }).click(); await page.getByRole('button', { name: 'Vincular archivo', exact: true }).click(); await page.getByRole('dialog').waitFor({ state: 'detached' });
 await page.getByRole('button', { name: 'Páginas web', exact: true }).click(); await page.getByText('Guía de accesibilidad de W3C', { exact: true }).waitFor(); await capture('proyecto-paginas-guardadas.png');
 await page.getByRole('button', { name: 'Abrir navegador', exact: true }).click();
 await page.getByRole('button', { name: 'Guardar página en un proyecto', exact: true }).click();
 const saveDialog = page.getByRole('dialog', { name: 'Guardar página en un proyecto' });
 const destination = saveDialog.getByRole('button', { name: 'Lanzamiento del producto', exact: true });
 await destination.waitFor(); await capture('proyecto-guardar-pagina.png');
 await destination.click(); await saveDialog.getByRole('button', { name: 'Guardar página', exact: true }).click();
 await page.getByRole('button', { name: 'Página guardada en Lanzamiento del producto', pressed: true }).waitFor();
 await saveDialog.waitFor({ state: 'detached' });
 await page.getByRole('button', { name: 'Chats del proyecto', exact: true }).click(); await page.getByRole('heading', { name: 'Chats del proyecto' }).waitFor(); await capture('proyecto-chats.png');
 await page.getByRole('button', { name: 'Archivos', exact: true }).click(); await app.resize(390, 844);
 await page.getByRole('button', { name: 'Menú compacto por el ancho disponible' }).waitFor(); await page.waitForFunction(() => document.querySelector('aside')?.getBoundingClientRect().width < 100); await capture('proyecto-archivos-compacto.png');
 if (!await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) throw new Error('Archivos desborda el viewport.');
 if (errors.length) throw new Error(errors.join('\n'));
 console.log('Smoke Electron correcto: archivos unificados, vista previa, selector Drive, páginas, selección de proyecto, chats y ancho compacto. Datos simulados.');
} finally { await app?.close(); }
