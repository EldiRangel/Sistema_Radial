import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { test, expect, _electron as electron } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

const require = createRequire(__filename)
const electronPath = require('electron') as string
const loaderShim = join(__dirname, 'electron-loader-shim.cjs')
const userDataDir = mkdtempSync(join(tmpdir(), 'radioflow-e2e-'))

let app: ElectronApplication
let page: Page

test.beforeAll(async () => {
  app = await electron.launch({
    executablePath: electronPath,
    args: ['-r', loaderShim, '.'],
    cwd: process.cwd(),
    env: {
      ...process.env,
      RADIOFLOW_USER_DATA: userDataDir
    }
  })

  page = await app.firstWindow({ timeout: 90_000 })
  page.setDefaultTimeout(45_000)
  await page.waitForLoadState('domcontentloaded', { timeout: 45_000 })
})

test.afterAll(async () => {
  await app?.close().catch(() => {})
  rmSync(userDataDir, { recursive: true, force: true })
})

test('abre en la cabina y navega entre las secciones con datos reales', async () => {
  await expect(page).toHaveTitle('RadioFlow')
  await expect(page.getByRole('heading', { name: 'Cabina de emisión' })).toBeVisible()
  await expect(page.getByText('Apertura Mañana RadioFlow').first()).toBeVisible()

  await page.getByRole('link', { name: /Biblioteca/ }).click()
  await expect(page.getByRole('heading', { name: 'Biblioteca multimedia' })).toBeVisible()
  await expect(page.getByText('Apertura Mañana RadioFlow')).toBeVisible()
  await page.getByLabel('Buscar audios').fill('Promo')
  await expect(page.getByText('Promo Supermercado Central')).toBeVisible()
  await expect(page.getByText('Apertura Mañana RadioFlow')).toHaveCount(0)
  await page.getByLabel('Buscar audios').fill('')
  await page.getByLabel('Filtrar por estado').selectOption('faltante')
  await expect(page.getByText('Promo Fin de Semana')).toBeVisible()
  await page.getByLabel('Filtrar por estado').selectOption('todos')

  await page.getByRole('link', { name: /Parrilla/ }).click()
  await expect(page.getByRole('heading', { name: 'Parrilla', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Lun/ }).click()
  await expect(page.getByText('Amanecer RadioFlow')).toBeVisible()
  await page.getByRole('button', { name: /Mar/ }).click()
  await expect(page.getByText('Tarde Musical')).toBeVisible()

  await page.getByRole('link', { name: /Campañas/ }).click()
  await expect(page.getByRole('heading', { name: 'Campañas y pauta' })).toBeVisible()
  await expect(page.getByText('Supermercado Central - Diciembre')).toBeVisible()

  await page.getByRole('link', { name: /Reportes/ }).click()
  await expect(page.getByRole('heading', { name: 'Reportes', exact: true })).toBeVisible()
  await expect(page.getByText('Bitácora de emisión')).toBeVisible()
  await expect(page.getByText('Luz de Ciudad')).toBeVisible()

  await page.getByRole('link', { name: /Configuración/ }).click()
  await expect(page.getByRole('heading', { name: 'Configuración', exact: true })).toBeVisible()
  await expect(page.getByText('RadioFlow FM')).toBeVisible()
  await expect(page.getByText('SQLite local')).toBeVisible()

  await page.getByRole('link', { name: /Cabina/ }).click()
  await expect(page.getByRole('heading', { name: 'Cabina de emisión' })).toBeVisible()
  await expect(page.getByText(/Biblioteca disponible · \d+ audio/)).toBeVisible()
})

test('abre los editores y guarda la configuración real', async () => {
  await page.getByRole('link', { name: /Configuración/ }).click()
  await page.getByRole('button', { name: 'Editar ajustes' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar ajustes' })).toBeVisible()

  const stationInput = page.getByLabel('Nombre de la emisora')
  await stationInput.fill('RadioFlow E2E')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Configuración guardada en la base de datos.')).toBeVisible()
  await expect(page.getByText('RadioFlow E2E')).toBeVisible()

  await page.getByRole('button', { name: 'Editar ajustes' }).click()
  await page.getByLabel('Nombre de la emisora').fill('RadioFlow FM')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('RadioFlow FM')).toBeVisible()

  await page.getByRole('link', { name: /Biblioteca/ }).click()
  await page.getByRole('button', { name: /Editar Apertura Mañana RadioFlow/ }).click()
  await expect(page.getByRole('dialog', { name: 'Editar audio' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('link', { name: /Parrilla/ }).click()
  await page.getByRole('button', { name: 'Nueva parrilla' }).click()
  await expect(page.getByRole('dialog', { name: 'Nueva parrilla' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('link', { name: /Campañas/ }).click()
  await page.getByRole('button', { name: 'Nueva campaña' }).click()
  await expect(page.getByRole('dialog', { name: 'Nueva campaña' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()
})

test('reproduce, pausa y detiene un elemento de la cola real', async () => {
  await page.getByRole('link', { name: /Cabina/ }).click()
  await page.getByRole('button', { name: 'Reproducir' }).click()
  await expect(page.getByText('Al aire').first()).toBeVisible({ timeout: 30_000 })

  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.getByText('Pausado').first()).toBeVisible()

  await page.getByRole('button', { name: 'Detener' }).click()
  await expect(page.getByText('Detenido').first()).toBeVisible()
})
